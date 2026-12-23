"""Research transport format. Restore to an ordinary FP16 LiteRT file before inference."""
import hashlib
import struct
import numpy as np
from ai_edge_litert import schema_py_generated as schema


def pack(raw):
    model = schema.Model.GetRootAsModel(raw, 0)
    ids = set()
    for i in range(model.SubgraphsLength()):
        graph = model.Subgraphs(i)
        for j in range(graph.TensorsLength()):
            tensor = graph.Tensors(j)
            if tensor.Type() == schema.TensorType.FLOAT16:
                ids.add(tensor.Buffer())
    spans = []
    base = np.frombuffer(raw, dtype=np.uint8).ctypes.data
    for i in ids:
        buf = model.Buffers(i)
        if buf.Offset() > 1 and buf.Size() >= 4096 and buf.Size() % 4 == 0:
            # Large LiteRT files can use external buffers after the FlatBuffer.
            spans.append((int(buf.Offset()), int(buf.Size())))
        elif buf.DataLength() >= 4096 and buf.DataLength() % 4 == 0:
            data = buf.DataAsNumpy()
            if not np.shares_memory(data, np.frombuffer(raw, dtype=np.uint8)):
                raise ValueError("schema returned copied data")
            spans.append((data.ctypes.data - base, data.nbytes))
    if not spans:
        raise ValueError("no eligible FP16 constants")
    result = bytearray(struct.pack("<4sII", b"PR12", len(raw), len(spans)))
    pos = 0
    for start, size in sorted(spans):
        if start < pos or start + size > len(raw):
            raise ValueError("invalid constant offsets")
        result.extend(struct.pack("<II", start - pos, size))
        result.extend(raw[pos:start])
        # Keep sign, five exponent bits and six mantissa bits. Round ties to even.
        x = np.frombuffer(raw, dtype="<u2", offset=start, count=size // 2)
        if not np.isfinite(x.view("<f2")).all():
            raise ValueError("nonfinite weights")
        q = (x + 7 + ((x >> 4) & 1)) >> 4
        if np.any((q & 0x7c0) == 0x7c0):
            raise ValueError("weight overflow")
        a, b = q[::2], q[1::2]
        result.extend(np.column_stack((a, (a >> 8) | (b << 4), b >> 4)).astype('u1').tobytes())
        pos = start + size
    result.extend(raw[pos:])
    return hashlib.sha256(result).digest() + result


def restore(blob):
    data = memoryview(blob)[32:]
    if hashlib.sha256(data).digest() != blob[:32]:
        raise ValueError("damaged archive")
    magic, total, count = struct.unpack_from("<4sII", data)
    if magic != b"PR12" or total > 150_000_000 or count > 10000:
        raise ValueError("invalid archive")
    out = bytearray()
    pos = 12
    for _ in range(count):
        gap, size = struct.unpack_from("<II", data, pos)
        pos += 8
        if size % 4 or len(out) + gap + size > total:
            raise ValueError("bad span")
        out.extend(data[pos:pos+gap])
        pos += gap
        n = size * 3 // 4
        a, b, c = np.frombuffer(data, dtype="u1", count=n, offset=pos).reshape(-1, 3).astype("<u2").T
        out.extend(np.column_stack(((a << 4) | ((b & 15) << 12), (b & 240) | (c << 8))).astype("<u2").tobytes())
        pos += n
    out.extend(data[pos:])
    if len(out) != total or out[4:8] != b"TFL3":
        raise ValueError("invalid restored model")
    return bytes(out)
