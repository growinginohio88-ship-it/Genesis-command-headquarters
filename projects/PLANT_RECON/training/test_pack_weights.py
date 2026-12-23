import unittest
import flatbuffers
import numpy as np
from pack_weights import pack, restore, schema


class PackTest(unittest.TestCase):
    def test_constants_and_corruption(self):
        x = np.linspace(-2, 2, 4096, dtype="<f2")
        m = schema.ModelT()
        m.version = 3
        g, t, b = schema.SubGraphT(), schema.TensorT(), schema.BufferT()
        t.type, t.buffer = schema.TensorType.FLOAT16, 1
        b.data = x.view('u1')
        g.tensors = [t]
        m.subgraphs, m.buffers = [g], [schema.BufferT(), b]
        builder = flatbuffers.Builder(0)
        builder.Finish(m.Pack(builder), file_identifier=b"TFL3")
        raw = bytes(builder.Output())
        blob = pack(raw)
        self.assertLess(len(blob), len(raw))
        restored = restore(blob)
        y = schema.Model.GetRootAsModel(restored, 0).Buffers(1).DataAsNumpy().view("<f2")
        np.testing.assert_allclose(x, y, rtol=.008, atol=1e-6)
        self.assertEqual(pack(restored), blob)
        with self.assertRaises(ValueError):
            restore(blob[:-1])
