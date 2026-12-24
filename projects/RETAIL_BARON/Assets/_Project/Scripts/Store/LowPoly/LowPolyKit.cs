using System.Collections.Generic;
using UnityEngine;

namespace RetailBaron.Store.LowPoly
{
    /// <summary>
    /// Procedural mesh kit (no external assets), two families:
    ///  * the original flat-shaded fixture shapes (inset boxes, prisms, low-segment
    ///    cylinders/spheres — shelves, checkout, products keep that crisp look), and
    ///  * the 2.8.1 SMOOTH character shapes (lathe profiles, ellipsoids, tapered
    ///    tubes, capsules, tori, arc tubes, rounded boxes) with shared vertices and
    ///    averaged normals, so people read as rounded, shaded forms — Mark's bar:
    ///    "as realistic as we can get while making sense", Baron Deco house style.
    /// Meshes are cached by shape key (unit shapes are single shared meshes scaled
    /// by transform). Parts carry NO colliders (view roots own the tap colliders).
    /// </summary>
    public static class LowPolyKit
    {
        // ---------------------------------------------------------------- mesh builder
        class Builder
        {
            public readonly List<Vector3> V = new List<Vector3>();
            public readonly List<int> T = new List<int>();

            public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d)
            {
                int i = V.Count;
                V.Add(a); V.Add(b); V.Add(c); V.Add(d);
                T.Add(i); T.Add(i + 1); T.Add(i + 2);
                T.Add(i); T.Add(i + 2); T.Add(i + 3);
            }

            public void Tri(Vector3 a, Vector3 b, Vector3 c)
            {
                int i = V.Count;
                V.Add(a); V.Add(b); V.Add(c);
                T.Add(i); T.Add(i + 1); T.Add(i + 2);
            }

            public Mesh Build(string name)
            {
                var m = new Mesh { name = name };
                m.SetVertices(V);
                m.SetTriangles(T, 0);
                m.RecalculateNormals(); // split verts per face => flat shading
                m.RecalculateBounds();
                return m;
            }
        }

        static readonly Dictionary<string, Mesh> _meshes = new Dictionary<string, Mesh>();
        static string Key(string kind, params float[] dims)
        {
            var sb = new System.Text.StringBuilder(kind);
            foreach (var d in dims) sb.Append('_').Append(Mathf.RoundToInt(d * 1000f));
            return sb.ToString();
        }

        /// <summary>A box whose top and bottom faces are inset — the bevelled Style 1 look
        /// (spec: "beveled edges, inset faces"). inset is a fraction of the smaller of w/d.</summary>
        public static Mesh InsetBox(float w, float h, float d, float inset = 0.16f)
        {
            string key = Key("ib", w, h, d, inset);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            float hw = w / 2f, hh = h / 2f, hd = d / 2f;
            float ib = Mathf.Min(w, d) * inset;
            var b = new Builder();
            // three rings: bottom (inset), middle (full), top (inset)
            Vector3[] bot = { new Vector3(-hw + ib, -hh, -hd + ib), new Vector3(hw - ib, -hh, -hd + ib), new Vector3(hw - ib, -hh, hd - ib), new Vector3(-hw + ib, -hh, hd - ib) };
            Vector3[] mid = { new Vector3(-hw, 0f, -hd), new Vector3(hw, 0f, -hd), new Vector3(hw, 0f, hd), new Vector3(-hw, 0f, hd) };
            Vector3[] top = { new Vector3(-hw + ib, hh, -hd + ib), new Vector3(hw - ib, hh, -hd + ib), new Vector3(hw - ib, hh, hd - ib), new Vector3(-hw + ib, hh, hd - ib) };
            b.Quad(bot[3], bot[2], bot[1], bot[0]);                       // bottom
            b.Quad(top[0], top[1], top[2], top[3]);                       // top
            for (int s = 0; s < 4; s++)
            {
                int n = (s + 1) % 4;
                b.Quad(mid[n], mid[s], bot[s], bot[n]);                   // lower band
                b.Quad(top[n], top[s], mid[s], mid[n]);                   // upper band
            }
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        /// <summary>A plain flat-shaded box (thin trims, boards, glyphs).</summary>
        public static Mesh Box(float w, float h, float d)
        {
            string key = Key("bx", w, h, d);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            float hw = w / 2f, hh = h / 2f, hd = d / 2f;
            var b = new Builder();
            var c = new[]
            {
                new Vector3(-hw, -hh, -hd), new Vector3(hw, -hh, -hd), new Vector3(hw, -hh, hd), new Vector3(-hw, -hh, hd),
                new Vector3(-hw, hh, -hd), new Vector3(hw, hh, -hd), new Vector3(hw, hh, hd), new Vector3(-hw, hh, hd),
            };
            b.Quad(c[3], c[2], c[1], c[0]); b.Quad(c[4], c[5], c[6], c[7]);
            b.Quad(c[1], c[2], c[6], c[5]); b.Quad(c[2], c[3], c[7], c[6]);
            b.Quad(c[3], c[0], c[4], c[7]); b.Quad(c[0], c[1], c[5], c[4]);
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        /// <summary>Low-segment cylinder (flat shaded). rTop may be 0 for a cone.</summary>
        public static Mesh Cylinder(float rTop, float rBottom, float h, int sides = 8)
        {
            string key = Key("cy", rTop, rBottom, h, sides);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            var b = new Builder();
            float hh = h / 2f;
            var top = new Vector3[sides]; var bot = new Vector3[sides];
            for (int i = 0; i < sides; i++)
            {
                float a = i / (float)sides * Mathf.PI * 2f;
                top[i] = new Vector3(Mathf.Sin(a) * rTop, hh, Mathf.Cos(a) * rTop);
                bot[i] = new Vector3(Mathf.Sin(a) * rBottom, -hh, Mathf.Cos(a) * rBottom);
            }
            for (int i = 0; i < sides; i++)
            {
                int n = (i + 1) % sides;
                b.Quad(bot[n], bot[i], top[i], top[n]);
                if (rTop > 0.001f) b.Tri(new Vector3(0, hh, 0), top[i], top[n]);
                if (rBottom > 0.001f) b.Tri(new Vector3(0, -hh, 0), bot[n], bot[i]);
            }
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        /// <summary>Triangular prism: a gable cross-section (width x height) extruded along depth.</summary>
        public static Mesh Prism(float w, float h, float d)
        {
            string key = Key("pr", w, h, d);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            float hw = w / 2f, hd = d / 2f;
            var b = new Builder();
            var f = new[] { new Vector3(-hw, 0, hd), new Vector3(hw, 0, hd), new Vector3(0, h, hd) };
            var bk = new[] { new Vector3(-hw, 0, -hd), new Vector3(hw, 0, -hd), new Vector3(0, h, -hd) };
            b.Tri(f[0], f[1], f[2]);
            b.Tri(bk[1], bk[0], bk[2]);
            b.Quad(bk[0], f[0], f[1], bk[1]);       // base
            b.Quad(f[0], bk[0], bk[2], f[2]);       // left slope
            b.Quad(bk[1], f[1], f[2], bk[2]);       // right slope
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        /// <summary>Low-poly sphere (6x5 segments, flat shaded) — produce, heads' hair, loaf base.</summary>
        public static Mesh Sphere(float r, int wSeg = 6, int hSeg = 5)
        {
            string key = Key("sp", r, wSeg, hSeg);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            var b = new Builder();
            var rings = new Vector3[hSeg + 1][];
            for (int j = 0; j <= hSeg; j++)
            {
                float phi = j / (float)hSeg * Mathf.PI;
                rings[j] = new Vector3[wSeg];
                for (int i = 0; i < wSeg; i++)
                {
                    float th = i / (float)wSeg * Mathf.PI * 2f;
                    rings[j][i] = new Vector3(Mathf.Sin(phi) * Mathf.Sin(th), Mathf.Cos(phi), Mathf.Sin(phi) * Mathf.Cos(th)) * r;
                }
            }
            for (int j = 0; j < hSeg; j++)
                for (int i = 0; i < wSeg; i++)
                {
                    int n = (i + 1) % wSeg;
                    if (j == 0) b.Tri(rings[0][i], rings[1][n], rings[1][i]);
                    else if (j == hSeg - 1) b.Tri(rings[j][i], rings[j][n], rings[hSeg][i]);
                    else b.Quad(rings[j][i], rings[j][n], rings[j + 1][n], rings[j + 1][i]);
                }
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        // ---------------------------------------------------------------- part spawning
        /// <summary>One mesh part under a parent. No collider, shared mesh + shared material.</summary>
        public static GameObject Part(Transform parent, string name, Mesh mesh, Material mat,
            Vector3 pos, Vector3 scale = default, Vector3 euler = default)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            if (scale != default) go.transform.localScale = scale;
            if (euler != default) go.transform.localRotation = Quaternion.Euler(euler);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            go.AddComponent<MeshRenderer>().sharedMaterial = mat;
            return go;
        }

        public static GameObject BoxPart(Transform parent, string name, Material mat, Vector3 pos, Vector3 size, Vector3 euler = default)
            => Part(parent, name, Box(size.x, size.y, size.z), mat, pos, default, euler);

        public static GameObject InsetBoxPart(Transform parent, string name, Material mat, Vector3 pos, Vector3 size, float inset = 0.16f, Vector3 euler = default)
            => Part(parent, name, InsetBox(size.x, size.y, size.z, inset), mat, pos, default, euler);

        public static GameObject CylPart(Transform parent, string name, Material mat, Vector3 pos, float rTop, float rBottom, float h, int sides = 8, Vector3 euler = default)
            => Part(parent, name, Cylinder(rTop, rBottom, h, sides), mat, pos, default, euler);

        /// <summary>The crowned-cart crest as real geometry (spec motif): a gold cart —
        /// rounded basket, crown of three spikes above it, two ring wheels. Used on
        /// the Baron's hat band + chest, shelf end-caps and the checkout front.</summary>
        public static GameObject CrownedCart(Transform parent, string name, Vector3 pos, float scale, Material mat)
        {
            var g = new GameObject(name);
            g.transform.SetParent(parent, false);
            g.transform.localPosition = pos;
            g.transform.localScale = Vector3.one * scale;
            // RB-2.8.1 tri trim (Baron hero budget + checkout prop budget):
            // the badge is a few centimetres across wherever it rides (hat,
            // chest, apron, counter crest, shelf end-cap), so its handle,
            // crown spikes and cart wheels run fewer segments than a hero
            // form would — 692 -> 500 tris per badge, same silhouette/read.
            EllipsoidPart(g.transform, "CartBasket", mat, new Vector3(0f, 0.10f, 0f), new Vector3(0.36f, 0.21f, 0.07f));
            CapsulePart(g.transform, "CartHandle", mat, new Vector3(-0.23f, 0.17f, 0f), 0.022f, 0.14f, new Vector3(0f, 0f, 90f), 8);
            EllipsoidPart(g.transform, "CrownBand", mat, new Vector3(0f, 0.27f, 0f), new Vector3(0.31f, 0.07f, 0.07f));
            foreach (float sx in new[] { -0.11f, 0f, 0.11f })
                Part(g.transform, "CrownSpike", Tube(0.004f, 0.038f, 0.11f, 6), mat, new Vector3(sx, 0.35f, 0f));
            foreach (float sx in new[] { -0.11f, 0.11f })
                TorusPart(g.transform, "CartWheel", mat, new Vector3(sx, -0.04f, 0f), 0.045f, 0.018f,
                    default, default, 8, 4);
            return g;
        }

        // ================================================================ smooth shapes (2.8.1)
        // Shared-vertex indexed meshes: RecalculateNormals averages across faces,
        // so every form below shades smooth — no flat facets on people.
        class SmoothBuilder
        {
            public readonly List<Vector3> V = new List<Vector3>();
            public readonly List<int> T = new List<int>();
            public int Add(Vector3 v) { V.Add(v); return V.Count - 1; }
            public void Tri(int a, int b, int c) { T.Add(a); T.Add(b); T.Add(c); }
            public void Quad(int a, int b, int c, int d) { Tri(a, b, c); Tri(a, c, d); }
            public Mesh Build(string name)
            {
                var m = new Mesh { name = name };
                m.SetVertices(V);
                m.SetTriangles(T, 0);
                m.RecalculateNormals(); // shared verts => smooth shading
                m.RecalculateBounds();
                return m;
            }
        }

        static string KeyF(string kind, System.Collections.Generic.IEnumerable<float> dims)
        {
            var sb = new System.Text.StringBuilder(kind);
            foreach (var d in dims) sb.Append('_').Append(Mathf.RoundToInt(d * 1000f));
            return sb.ToString();
        }

        /// <summary>Revolve a profile (x = radius, y = height) around Y. The workhorse
        /// for heads (jaw/cheek/cranium), torsos (chest/waist/hips), hats, skirts.
        /// depthScale &lt; 1 makes the cross-section elliptical (a torso is wider than
        /// deep). Profile should start/end near r=0 to close, or tuck into a neighbour.</summary>
        public static Mesh Lathe(Vector2[] profile, int sides = 20, float depthScale = 1f)
        {
            var dims = new List<float> { sides, depthScale };
            foreach (var p in profile) { dims.Add(p.x); dims.Add(p.y); }
            string key = KeyF("la", dims);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            var b = new SmoothBuilder();
            var ring = new int[profile.Length][];
            for (int j = 0; j < profile.Length; j++)
            {
                ring[j] = new int[sides];
                for (int i = 0; i < sides; i++)
                {
                    float a = i / (float)sides * Mathf.PI * 2f;
                    ring[j][i] = b.Add(new Vector3(
                        Mathf.Sin(a) * profile[j].x, profile[j].y,
                        Mathf.Cos(a) * profile[j].x * depthScale));
                }
            }
            for (int j = 0; j + 1 < profile.Length; j++)
                for (int i = 0; i < sides; i++)
                {
                    int n = (i + 1) % sides;
                    b.Quad(ring[j][n], ring[j][i], ring[j + 1][i], ring[j + 1][n]);
                }
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        public static GameObject LathePart(Transform parent, string name, Material mat, Vector3 pos,
            Vector2[] profile, int sides = 20, float depthScale = 1f, Vector3 scale = default, Vector3 euler = default)
            => Part(parent, name, Lathe(profile, sides, depthScale), mat, pos, scale, euler);

        /// <summary>Tapered tube along Y (origin centre) with softly rounded ends —
        /// upper arms, forearms, thighs, shins, necks, tie blades, moustache halves.</summary>
        public static Mesh Tube(float rTop, float rBottom, float length, int sides = 12)
        {
            string key = Key("tu", rTop, rBottom, length, sides);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            float h = length / 2f;
            float e = Mathf.Min(0.35f * length, Mathf.Max(rTop, rBottom) * 0.9f);
            var profile = new[]
            {
                new Vector2(0.001f, -h),
                new Vector2(rBottom * 0.78f, -h + e * 0.45f),
                new Vector2(rBottom, -h + e),
                new Vector2(rTop, h - e),
                new Vector2(rTop * 0.78f, h - e * 0.45f),
                new Vector2(0.001f, h),
            };
            var mesh = Lathe(profile, sides);
            _meshes[key] = mesh;
            return mesh;
        }

        public static GameObject TubePart(Transform parent, string name, Material mat, Vector3 pos,
            float rTop, float rBottom, float length, int sides = 12, Vector3 euler = default)
            => Part(parent, name, Tube(rTop, rBottom, length, sides), mat, pos, default, euler);

        /// <summary>Capsule along Y; length is the TOTAL height including the round caps.
        /// Brows, fingers, straps, trim piping, scarf fringe.</summary>
        public static Mesh Capsule(float r, float length, int sides = 10)
        {
            string key = Key("ca", r, length, sides);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            float h = Mathf.Max(length / 2f, r);
            float cy = h - r; // cap centres
            var pts = new List<Vector2> { new Vector2(0.001f, -h) };
            for (int i = 1; i <= 2; i++)
            {
                float a = i / 2f * Mathf.PI / 2f;
                pts.Add(new Vector2(Mathf.Sin(a) * r, -cy - Mathf.Cos(a) * r));
            }
            for (int i = 1; i <= 2; i++)
            {
                float a = i / 2f * Mathf.PI / 2f;
                pts.Add(new Vector2(Mathf.Cos(a) * r, cy + Mathf.Sin(a) * r));
            }
            pts.Add(new Vector2(0.001f, h));
            var mesh = Lathe(pts.ToArray(), sides);
            _meshes[key] = mesh;
            return mesh;
        }

        public static GameObject CapsulePart(Transform parent, string name, Material mat, Vector3 pos,
            float r, float length, Vector3 euler = default, int sides = 10)
            => Part(parent, name, Capsule(r, length, sides), mat, pos, default, euler);

        /// <summary>Unit sphere (diameter 1), smooth. Scaled by transform it becomes
        /// every ellipsoid on the cast — one shared mesh for all of them.</summary>
        public static Mesh UnitSphere(bool hi = false)
        {
            string key = hi ? "us_hi" : "us_lo";
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            int wSeg = hi ? 20 : 7, hSeg = hi ? 14 : 5;
            var b = new SmoothBuilder();
            int top = b.Add(new Vector3(0f, 0.5f, 0f));
            int bot = b.Add(new Vector3(0f, -0.5f, 0f));
            var ring = new int[hSeg - 1][];
            for (int j = 1; j < hSeg; j++)
            {
                float phi = j / (float)hSeg * Mathf.PI;
                ring[j - 1] = new int[wSeg];
                for (int i = 0; i < wSeg; i++)
                {
                    float th = i / (float)wSeg * Mathf.PI * 2f;
                    ring[j - 1][i] = b.Add(new Vector3(
                        Mathf.Sin(phi) * Mathf.Sin(th), Mathf.Cos(phi),
                        Mathf.Sin(phi) * Mathf.Cos(th)) * 0.5f);
                }
            }
            for (int i = 0; i < wSeg; i++)
            {
                int n = (i + 1) % wSeg;
                b.Tri(top, ring[0][n], ring[0][i]);
                b.Tri(bot, ring[hSeg - 2][i], ring[hSeg - 2][n]);
            }
            for (int j = 0; j + 1 < hSeg - 1; j++)
                for (int i = 0; i < wSeg; i++)
                {
                    int n = (i + 1) % wSeg;
                    b.Quad(ring[j][i], ring[j][n], ring[j + 1][n], ring[j + 1][i]);
                }
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        /// <summary>Ellipsoid of the given full size (diameter per axis), smooth.</summary>
        public static GameObject EllipsoidPart(Transform parent, string name, Material mat, Vector3 pos,
            Vector3 size, Vector3 euler = default, bool hi = false)
            => Part(parent, name, UnitSphere(hi), mat, pos, size, euler);

        /// <summary>Unit rounded box (superellipsoid, 1×1×1): flat-ish faces, soft
        /// edges — aprons, lapels, shirt fronts, shoes, satchels, ledgers, tails.</summary>
        public static Mesh UnitRoundedBox()
        {
            const string key = "urb";
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            int wSeg = 11, hSeg = 8;
            const float e = 0.38f; // exponent: lower = boxier, 1 = sphere
            var b = new SmoothBuilder();
            System.Func<Vector3, Vector3> shape = d => new Vector3(
                Mathf.Sign(d.x) * Mathf.Pow(Mathf.Abs(d.x), e),
                Mathf.Sign(d.y) * Mathf.Pow(Mathf.Abs(d.y), e),
                Mathf.Sign(d.z) * Mathf.Pow(Mathf.Abs(d.z), e)) * 0.5f;
            int top = b.Add(shape(Vector3.up));
            int bot = b.Add(shape(Vector3.down));
            var ring = new int[hSeg - 1][];
            for (int j = 1; j < hSeg; j++)
            {
                float phi = j / (float)hSeg * Mathf.PI;
                ring[j - 1] = new int[wSeg];
                for (int i = 0; i < wSeg; i++)
                {
                    float th = i / (float)wSeg * Mathf.PI * 2f;
                    ring[j - 1][i] = b.Add(shape(new Vector3(
                        Mathf.Sin(phi) * Mathf.Sin(th), Mathf.Cos(phi),
                        Mathf.Sin(phi) * Mathf.Cos(th))));
                }
            }
            for (int i = 0; i < wSeg; i++)
            {
                int n = (i + 1) % wSeg;
                b.Tri(top, ring[0][n], ring[0][i]);
                b.Tri(bot, ring[hSeg - 2][i], ring[hSeg - 2][n]);
            }
            for (int j = 0; j + 1 < hSeg - 1; j++)
                for (int i = 0; i < wSeg; i++)
                {
                    int n = (i + 1) % wSeg;
                    b.Quad(ring[j][i], ring[j][n], ring[j + 1][n], ring[j + 1][i]);
                }
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        public static GameObject RoundedBoxPart(Transform parent, string name, Material mat, Vector3 pos,
            Vector3 size, Vector3 euler = default)
            => Part(parent, name, UnitRoundedBox(), mat, pos, size, euler);

        /// <summary>Torus in the XY plane (ring facing +Z): monocle, spectacle frames,
        /// collars (rotated flat + scaled elliptical), belts, mug handles, wheels.</summary>
        public static Mesh Torus(float ringR, float tubeR, int major = 12, int minor = 5)
        {
            string key = Key("to", ringR, tubeR, major, minor);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            var b = new SmoothBuilder();
            var grid = new int[major][];
            for (int i = 0; i < major; i++)
            {
                float a = i / (float)major * Mathf.PI * 2f;
                var c = new Vector3(Mathf.Cos(a) * ringR, Mathf.Sin(a) * ringR, 0f);
                grid[i] = new int[minor];
                for (int j = 0; j < minor; j++)
                {
                    float t = j / (float)minor * Mathf.PI * 2f;
                    var off = new Vector3(Mathf.Cos(a) * Mathf.Cos(t), Mathf.Sin(a) * Mathf.Cos(t), Mathf.Sin(t)) * tubeR;
                    grid[i][j] = b.Add(c + off);
                }
            }
            for (int i = 0; i < major; i++)
            {
                int ni = (i + 1) % major;
                for (int j = 0; j < minor; j++)
                {
                    int nj = (j + 1) % minor;
                    b.Quad(grid[i][j], grid[i][nj], grid[ni][nj], grid[ni][j]);
                }
            }
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        public static GameObject TorusPart(Transform parent, string name, Material mat, Vector3 pos,
            float ringR, float tubeR, Vector3 scale = default, Vector3 euler = default,
            int major = 12, int minor = 5)
            => Part(parent, name, Torus(ringR, tubeR, major, minor), mat, pos, scale, euler);

        /// <summary>Tube swept along a circular arc in the XY plane, tapering to both
        /// ends: smiles, gold chains, hood rims, deco sunburst arcs.</summary>
        public static Mesh ArcTube(float arcR, float tubeR, float startDeg, float endDeg, int segs = 9, int sides = 6)
        {
            string key = Key("at", arcR, tubeR, startDeg, endDeg, segs, sides);
            if (_meshes.TryGetValue(key, out var cached)) return cached;
            var b = new SmoothBuilder();
            var ring = new int[segs + 1][];
            for (int s = 0; s <= segs; s++)
            {
                float a = Mathf.Deg2Rad * Mathf.Lerp(startDeg, endDeg, s / (float)segs);
                var c = new Vector3(Mathf.Cos(a) * arcR, Mathf.Sin(a) * arcR, 0f);
                float taper = 0.35f + 0.65f * Mathf.Sin(Mathf.PI * s / segs);
                ring[s] = new int[sides];
                for (int i = 0; i < sides; i++)
                {
                    float t = i / (float)sides * Mathf.PI * 2f;
                    var off = new Vector3(Mathf.Cos(a) * Mathf.Cos(t), Mathf.Sin(a) * Mathf.Cos(t), Mathf.Sin(t)) * (tubeR * taper);
                    ring[s][i] = b.Add(c + off);
                }
            }
            for (int s = 0; s < segs; s++)
                for (int i = 0; i < sides; i++)
                {
                    int n = (i + 1) % sides;
                    b.Quad(ring[s][i], ring[s][n], ring[s + 1][n], ring[s + 1][i]);
                }
            var mesh = b.Build(key);
            _meshes[key] = mesh;
            return mesh;
        }

        public static GameObject ArcPart(Transform parent, string name, Material mat, Vector3 pos,
            float arcR, float tubeR, float startDeg, float endDeg, Vector3 euler = default)
            => Part(parent, name, ArcTube(arcR, tubeR, startDeg, endDeg), mat, pos, default, euler);

        // ================================================================ anatomy (shared by Baron + shoppers)
        /// <summary>Head profile (friendly redesign, Mark: "faces are freaky…
        /// get the proportions right"): round and soft — full cheeks, small
        /// rounded chin, no long jaw. Origin at head centre; 0.224 wide ×
        /// 0.27 tall, so a 1.50 m shopper is ~5.6 heads and the 1.58 m Baron
        /// ~5.9 heads (was ~4.4 heads in 2.8.1 — the uncanny toy look).</summary>
        public static readonly Vector2[] HeadProfile =
        {
            new Vector2(0.001f, -0.135f), new Vector2(0.052f, -0.128f),
            new Vector2(0.088f, -0.105f), new Vector2(0.104f, -0.065f),
            new Vector2(0.110f, -0.015f), new Vector2(0.112f, 0.035f),
            new Vector2(0.106f, 0.082f), new Vector2(0.088f, 0.115f),
            new Vector2(0.052f, 0.132f), new Vector2(0.001f, 0.138f),
        };

        /// <summary>Torso profile: hips → waist → chest → shoulder slope → neck.
        /// Origin at the hip line (y=0), 0.62 tall, max radius 0.175 (was
        /// 0.205 — barrel chest + huge shoulder caps read as a nutcracker),
        /// elliptical (depthScale ~0.68).</summary>
        public static readonly Vector2[] TorsoProfile =
        {
            new Vector2(0.025f, -0.028f), new Vector2(0.128f, -0.010f),
            new Vector2(0.160f, 0.040f), new Vector2(0.154f, 0.120f),
            new Vector2(0.136f, 0.220f), new Vector2(0.144f, 0.325f),
            new Vector2(0.166f, 0.425f), new Vector2(0.175f, 0.490f),
            new Vector2(0.152f, 0.552f), new Vector2(0.092f, 0.592f),
            new Vector2(0.042f, 0.612f), new Vector2(0.001f, 0.618f),
        };

        /// <summary>A friendly, kid-safe face on a head whose centre is the
        /// parent origin (head 0.224 wide × 0.27 tall). Soft and simple by
        /// design — Mark on 2.8.1: "those faces are freaky. Scary. Kids will
        /// hate it." So: small warm almond eyes (dark iris fills most of the
        /// eye, tiny cream rim, one highlight — never big white staring
        /// orbs), short gentle brows high above the eyes, a small button
        /// nose, rosy cheek blush, a small closed smile, small ears tucked
        /// close. No teeth, no eyeliner, no gaunt cheeks.</summary>
        public static void FaceParts(Transform head, Material skin, Material hair, Material cheek, bool smile = true)
        {
            var cream = LowPolyPalette.Mat(new Color(0.99f, 0.96f, 0.90f));
            var iris = LowPolyPalette.Mat(new Color(0.23f, 0.13f, 0.09f)); // warm brown, never black holes
            foreach (float sx in new[] { -1f, 1f })
            {
                // Eye: small almond, mostly iris, sitting ON the cheek curve.
                EllipsoidPart(head, "EyeWhite", cream, new Vector3(sx * 0.042f, 0.028f, 0.102f),
                    new Vector3(0.031f, 0.027f, 0.018f));
                EllipsoidPart(head, "Eye", iris, new Vector3(sx * 0.042f, 0.028f, 0.110f),
                    new Vector3(0.026f, 0.027f, 0.016f));
                EllipsoidPart(head, "EyeGlint", LowPolyPalette.WhiteMat,
                    new Vector3(sx * 0.042f - 0.005f, 0.036f, 0.117f),
                    new Vector3(0.007f, 0.007f, 0.005f));
                // Brow: short, thin, high and nearly level — a soft arc, not a slash.
                CapsulePart(head, "Brow", LowPolyPalette.Mat(new Color(0.42f, 0.30f, 0.22f)),
                    new Vector3(sx * 0.044f, 0.076f, 0.102f),
                    0.0042f, 0.040f, new Vector3(0f, sx * -14f, 90f + sx * 6f), 8);
                // Rosy blush, flattened into the cheek.
                EllipsoidPart(head, "Cheek", cheek, new Vector3(sx * 0.068f, -0.032f, 0.084f),
                    new Vector3(0.038f, 0.025f, 0.020f));
                // Small ear tucked against the head.
                EllipsoidPart(head, "Ear", skin, new Vector3(sx * 0.108f, -0.008f, 0f),
                    new Vector3(0.026f, 0.050f, 0.040f));
            }
            // Button nose: one small soft bump, no bridge wedge.
            EllipsoidPart(head, "Nose", skin, new Vector3(0f, -0.016f, 0.106f),
                new Vector3(0.024f, 0.028f, 0.026f));
            if (smile)
                ArcPart(head, "Smile", LowPolyPalette.Mat(new Color(0.62f, 0.36f, 0.30f)),
                    new Vector3(0f, -0.046f, 0.107f), 0.022f, 0.0045f, 215f, 325f, new Vector3(-10f, 0f, 0f));
            foreach (var r in head.GetComponentsInChildren<MeshRenderer>())
                r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        }

        /// <summary>A soft mitten-ish hand: rounded palm, three short finger
        /// capsules with a slight curl, angled thumb. Origin at the wrist,
        /// fingers -Y; wrist-to-fingertip ~0.12 (was ~0.16 — claw hands).</summary>
        public static GameObject HandPart(Transform parent, string name, Material mat, Vector3 pos, float side)
        {
            var g = new GameObject(name);
            g.transform.SetParent(parent, false);
            g.transform.localPosition = pos;
            var t = g.transform;
            EllipsoidPart(t, name + "Palm", mat, new Vector3(0f, -0.036f, 0f),
                new Vector3(0.058f, 0.076f, 0.034f));
            foreach (float fx in new[] { -0.020f, 0f, 0.020f })
                CapsulePart(t, name + "Finger", mat, new Vector3(fx, -0.086f, 0.004f),
                    0.0125f, 0.056f, new Vector3(-12f, 0f, fx * 140f), 8);
            CapsulePart(t, name + "Thumb", mat, new Vector3(-side * 0.033f, -0.046f, 0.010f),
                0.013f, 0.054f, new Vector3(-16f, 0f, side * 36f), 8);
            return g;
        }

        /// <summary>Two-segment arm on a shoulder pivot: small shoulder cap,
        /// tapered upper arm, elbow pivot, tapered forearm, cuff, hand.
        /// Upper 0.235 + forearm 0.215 + hand ~0.12: from a 1.10 m shoulder
        /// the fingertips land ~0.54 m, mid-thigh — human proportion (2.8.1
        /// arms reached the knees). Hangs along -Y; LowPolyFigure drives it.</summary>
        public static Transform MakeArm(Transform body, string name, float side, Vector3 shoulder,
            Material sleeve, Material forearm, Material cuff, Material hand, string handName,
            out Transform elbow, float r = 0.060f)
        {
            const float upper = 0.235f, fore = 0.215f;
            var pivot = new GameObject(name);
            pivot.transform.SetParent(body, false);
            pivot.transform.localPosition = shoulder;
            var pt = pivot.transform;
            EllipsoidPart(pt, "Shoulder", sleeve, new Vector3(side * 0.008f, -0.020f, 0f),
                new Vector3(0.098f, 0.110f, 0.106f));
            TubePart(pt, "UpperArm", sleeve, new Vector3(0f, -upper / 2f, 0f),
                r * 1.08f, r * 0.82f, upper + 0.04f, 9);
            var ep = new GameObject(name + "Elbow");
            ep.transform.SetParent(pt, false);
            ep.transform.localPosition = new Vector3(0f, -upper, 0f);
            elbow = ep.transform;
            EllipsoidPart(elbow, "ElbowCap", forearm, Vector3.zero,
                new Vector3(0.080f, 0.080f, 0.080f));
            TubePart(elbow, "Forearm", forearm, new Vector3(0f, -fore / 2f, 0f),
                r * 0.84f, r * 0.66f, fore + 0.03f, 9);
            TubePart(elbow, "Cuff", cuff, new Vector3(0f, -fore + 0.024f, 0f),
                r * 0.86f, r * 0.80f, 0.052f, 9);
            HandPart(elbow, handName, hand, new Vector3(0f, -fore - 0.010f, 0f), side);
            return pt;
        }

        /// <summary>Two-segment leg on a hip pivot: tapered thigh, knee pivot,
        /// tapered shin, rounded shoe. Thigh 0.315 + shin 0.305: ankle lands
        /// 0.62 below the hip, sole bottom exactly hip-0.70, so builders put
        /// hipY at 0.70 (shopper) / 0.72 (Baron, root-scaled) for sole at 0.
        /// Longer legs + smaller head is what fixes the head-count.</summary>
        public static Transform MakeLeg(Transform body, string name, float x, float hipY,
            Material thigh, Material shin, Material shoe, out Transform knee,
            float thighR = 0.076f, float shinR = 0.055f)
        {
            const float thighLen = 0.315f, shinLen = 0.305f;
            var pivot = new GameObject(name);
            pivot.transform.SetParent(body, false);
            pivot.transform.localPosition = new Vector3(x, hipY, 0f);
            var pt = pivot.transform;
            TubePart(pt, "Thigh", thigh, new Vector3(0f, -thighLen / 2f + 0.02f, 0f),
                thighR * 1.10f, thighR * 0.80f, thighLen + 0.05f, 9);
            var kp = new GameObject(name + "Knee");
            kp.transform.SetParent(pt, false);
            kp.transform.localPosition = new Vector3(0f, -thighLen, 0f);
            knee = kp.transform;
            TubePart(knee, "Shin", shin, new Vector3(0f, -shinLen / 2f, 0f),
                shinR, shinR * 0.74f, shinLen + 0.03f, 9);
            // Shoe: rounded body + toe cap + sole, toe forward (+Z), human-sized.
            var st = new GameObject("Shoe");
            st.transform.SetParent(knee, false);
            st.transform.localPosition = new Vector3(0f, -shinLen, 0f);
            EllipsoidPart(st.transform, "ShoeBody", shoe, new Vector3(0f, -0.034f, 0.032f),
                new Vector3(0.090f, 0.068f, 0.205f));
            EllipsoidPart(st.transform, "ShoeToe", shoe, new Vector3(0f, -0.042f, 0.118f),
                new Vector3(0.084f, 0.054f, 0.078f));
            EllipsoidPart(st.transform, "ShoeSole", LowPolyPalette.Mat(new Color(0.16f, 0.10f, 0.07f)),
                new Vector3(0f, -0.062f, 0.036f), new Vector3(0.096f, 0.026f, 0.218f));
            return pt;
        }

        /// <summary>Total triangle count under a root (budget checks / tests).</summary>
        public static int TriangleCount(GameObject root)
        {
            int n = 0;
            foreach (var mf in root.GetComponentsInChildren<MeshFilter>(true))
                if (mf.sharedMesh != null) n += mf.sharedMesh.triangles.Length / 3;
            return n;
        }

        /// <summary>Total vertex count under a root (variant-difference checks / tests).</summary>
        public static int VertexCount(GameObject root)
        {
            int n = 0;
            foreach (var mf in root.GetComponentsInChildren<MeshFilter>(true))
                if (mf.sharedMesh != null) n += mf.sharedMesh.vertexCount;
            return n;
        }
    }
}
