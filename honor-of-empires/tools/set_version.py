#!/usr/bin/env python3
"""Set android:versionCode / android:versionName in an app bundle's compiled (proto) AndroidManifest.xml.
usage: set_version.py MANIFEST [--code N] [--name S]   (no options: print current values)
Walks the raw protobuf wire format: finds the XmlAttribute whose name is versionCode/versionName,
rewrites its string value and compiled item, and re-encodes the lengths of every enclosing message."""
import sys

def varint(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1; r |= (c & 0x7f) << s; s += 7
        if not c & 0x80: return r, i

def enc_varint(n):
    out = bytearray()
    while True:
        c = n & 0x7f; n >>= 7
        if n: out.append(c | 0x80)
        else: out.append(c); return bytes(out)

def fields(b):
    """[(field_no, wire_type, start_of_key, payload_start, payload_end)]"""
    out, i = [], 0
    while i < len(b):
        k0 = i; key, i = varint(b, i); f, w = key >> 3, key & 7
        if w == 0: _, j = varint(b, i); out.append((f, w, k0, i, j)); i = j
        elif w == 2: n, j = varint(b, i); out.append((f, w, k0, j, j + n)); i = j + n
        elif w == 1: out.append((f, w, k0, i, i + 8)); i += 8
        elif w == 5: out.append((f, w, k0, i, i + 4)); i += 4
        else: raise ValueError('wire type %d' % w)
    return out

def is_msg(b):
    try: fields(b); return True
    except Exception: return False

def ld(f, payload): return enc_varint((f << 3) | 2) + enc_varint(len(payload)) + payload

def find_attr(b, name):
    """Return the path [(field_index_at_level, ...)] down to the XmlAttribute named `name`."""
    for idx, (f, w, k0, s, e) in enumerate(fields(b)):
        if w != 2: continue
        sub = b[s:e]
        if name.encode() not in sub: continue
        # Is this sub-message itself the attribute? (field 2 == name)
        if is_msg(sub):
            fs = fields(sub)
            if any(ff == 2 and ww == 2 and sub[ss:ee] == name.encode() for ff, ww, _, ss, ee in fs) and any(ff == 1 and sub[ss:ee].startswith(b'http://schemas.android.com') for ff, ww, _, ss, ee in fs):
                return [idx]
            p = find_attr(sub, name)
            if p is not None: return [idx] + p
    return None

def get_path(b, path):
    for idx in path:
        f, w, k0, s, e = fields(b)[idx]; b = b[s:e]
    return b

def replace_path(b, path, new_leaf):
    if not path: return new_leaf
    fs = fields(b); f, w, k0, s, e = fs[path[0]]
    inner = replace_path(b[s:e], path[1:], new_leaf)
    return b[:k0] + ld(f, inner) + b[e:]

def ints_in(b, depth=0):
    """All varint leaves inside a (possibly nested) message, as (path, value)."""
    out = []
    for idx, (f, w, k0, s, e) in enumerate(fields(b)):
        if w == 0: out.append(([idx], varint(b, s)[0], f))
        elif w == 2 and depth < 4 and e > s and is_msg(b[s:e]):
            out += [([idx] + p, v, ff) for p, v, ff in ints_in(b[s:e], depth + 1)]
    return out

def describe(attr):
    d = {}
    for f, w, k0, s, e in fields(attr):
        if f == 3: d['value'] = attr[s:e].decode()
        if f == 6: d['compiled_ints'] = [v for _, v, _ in ints_in(attr[s:e])]
    return d

def set_attr(b, name, value_str, int_value=None):
    path = find_attr(b, name)
    if path is None: raise SystemExit('attribute %s not found' % name)
    attr = get_path(b, path)
    new, i = bytearray(), 0
    for f, w, k0, s, e in fields(attr):
        if f == 3: new += ld(3, value_str.encode())
        elif f == 6 and int_value is not None:
            item = attr[s:e]; old = int(describe(attr)['value'])
            for p, v, ff in ints_in(item):
                if v == old:
                    # replace that varint leaf
                    def rep(m, pp):
                        fs = fields(m); f2, w2, k2, s2, e2 = fs[pp[0]]
                        if len(pp) == 1: return m[:k2] + enc_varint((f2 << 3) | 0) + enc_varint(int_value) + m[e2:]
                        return m[:k2] + ld(f2, rep(m[s2:e2], pp[1:])) + m[e2:]
                    item = rep(item, p); break
            else: raise SystemExit('compiled value of %s not found' % name)
            new += ld(6, item)
        else: new += attr[k0:e]
    return replace_path(b, path, bytes(new))

if __name__ == '__main__':
    p = sys.argv[1]; b = open(p, 'rb').read()
    args = sys.argv[2:]
    if not args:
        for n in ('versionCode', 'versionName'): print(n, describe(get_path(b, find_attr(b, n))))
        sys.exit()
    code = int(args[args.index('--code') + 1]) if '--code' in args else None
    name = args[args.index('--name') + 1] if '--name' in args else None
    if code is not None: b = set_attr(b, 'versionCode', str(code), code)
    if name is not None: b = set_attr(b, 'versionName', name)
    open(p, 'wb').write(b)
    for n in ('versionCode', 'versionName'): print('now', n, describe(get_path(b, find_attr(b, n))))
