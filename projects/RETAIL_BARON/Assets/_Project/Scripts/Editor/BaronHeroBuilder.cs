using System;
using System.Collections.Generic;
using System.IO;
using RetailBaron.Characters;
using UnityEditor;
using UnityEngine;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Retail Baron 2.8.4 — Icon-faithful 3D Baron Hero mesh & prefab builder.
    /// Replaces all crude 2.8.2 primitive prop tubes/coffins with bespoke,
    /// surface-conformed, Mixamo-skinned geometry closely matching the main menu
    /// prototype (Retail_Baron_App_Icon_1024_rgba.png):
    ///   - Sculpted friendly smiling face + Eye_Blink_L/R blendshapes + arm-skin
    ///     strip (zero elbow poke-through) + refined gentleman hand scale (0.82x)
    ///   - Full sculpted dark-chestnut side-parted hair + swept front locks +
    ///     flush tapered sideburns + sculpted arched expressive eyebrows
    ///   - ONE continuous lush curled handlebar moustache (zero center split)
    ///   - Snug tilted delicate gold monocle centered on left iris + graceful chain
    ///   - Higher jauntily-seated flared imperial-maroon top hat with curled
    ///     Victorian saddle brim & wide satin-gold ribbon with folded bow
    ///   - Bespoke athletic V-tapered OPEN imperial-maroon tailcoat with sharp
    ///     notched lapels, continuous thin gold piping, cutaway skirts & twin tails,
    ///     horizontal folded white pocket square in welt pocket, upright 3D
    ///     crowned shopping-cart gold lapel pin, tailored tapered sleeves with
    ///     gold cuff bands/buttons & white shirt cuffs
    ///   - Fitted Baron Cream waistcoat nestled inside the open coat (deep V-neck,
    ///     placket, twin bottom points, 3 neat gold buttons, fine watch chain)
    ///   - Crisp white spread-collar dress shirt + voluminous dimpled bright-red
    ///     silk Windsor necktie tucking into the waistcoat
    ///   - Slim-tailored dress trousers with gold side-seam piping & sleek Oxford shoes
    /// </summary>
    public static class BaronHeroBuilder
    {
        const string MeshDir = "Assets/_Project/Characters/Cast282/BaronMeshes";
        const string MatDir = "Assets/_Project/Characters/Materials";

        // ------------------------------------------------------------------ Mesh Builder
        class SkinnedBuilder
        {
            public readonly List<Vector3> Verts = new List<Vector3>();
            public readonly List<Vector2> Uvs = new List<Vector2>();
            public readonly List<int> Tris = new List<int>();
            public readonly List<BoneWeight> Weights = new List<BoneWeight>();

            public int V(Vector3 p, BoneWeight bw, Vector2 uv = default)
            {
                Verts.Add(p);
                Weights.Add(bw);
                Uvs.Add(uv);
                return Verts.Count - 1;
            }

            public void Tri(int a, int b, int c, Vector3 outwardHint)
            {
                Vector3 n = Vector3.Cross(Verts[b] - Verts[a], Verts[c] - Verts[a]);
                if (Vector3.Dot(n, outwardHint) < 0f) { int tmp = b; b = c; c = tmp; }
                Tris.Add(a); Tris.Add(b); Tris.Add(c);
            }

            public void Quad(int a, int b, int c, int d, Vector3 outwardHint)
            {
                Tri(a, b, c, outwardHint);
                Tri(a, c, d, outwardHint);
            }

            public void Ellipsoid(Vector3 center, Vector3 radii, Quaternion rot, BoneWeight bw, int seg = 16, int rings = 10)
            {
                int[,] grid = new int[rings + 1, seg];
                for (int i = 0; i <= rings; i++)
                {
                    float phi = Mathf.PI * i / rings;
                    float sp = Mathf.Sin(phi), cp = Mathf.Cos(phi);
                    for (int j = 0; j < seg; j++)
                    {
                        float th = Mathf.PI * 2f * j / seg;
                        var local = new Vector3(radii.x * sp * Mathf.Cos(th), radii.y * cp, radii.z * sp * Mathf.Sin(th));
                        grid[i, j] = V(center + rot * local, bw, new Vector2((float)j / seg, (float)i / rings));
                    }
                }
                for (int i = 0; i < rings; i++)
                    for (int j = 0; j < seg; j++)
                    {
                        int j1 = (j + 1) % seg;
                        int a = grid[i, j], b = grid[i, j1], c = grid[i + 1, j1], d = grid[i + 1, j];
                        Vector3 mid = (Verts[a] + Verts[b] + Verts[c] + Verts[d]) * 0.25f;
                        Quad(a, b, c, d, mid - center);
                    }
            }

            public void Tube(IList<Vector3> pts, IList<float> radii, Func<Vector3, BoneWeight> wFn,
                int seg = 12, bool capStart = true, bool capEnd = true, float flatX = 1f, float flatY = 1f,
                float fluteAmp = 0f, int fluteCount = 0, bool closedLoop = false)
            {
                int n = pts.Count;
                if (n < 2) return;
                var rows = new int[n, seg];
                var centers = new Vector3[n];
                Vector3 prevN1 = Vector3.zero;

                for (int i = 0; i < n; i++)
                {
                    Vector3 p = pts[i];
                    centers[i] = p;
                    Vector3 tang;
                    if (closedLoop)
                        tang = (pts[(i + 1) % n] - pts[(i - 1 + n) % n]).normalized;
                    else if (i == 0)
                        tang = (pts[1] - pts[0]).normalized;
                    else if (i == n - 1)
                        tang = (pts[n - 1] - pts[n - 2]).normalized;
                    else
                        tang = (pts[i + 1] - pts[i - 1]).normalized;
                    if (tang.sqrMagnitude < 1e-8f) tang = Vector3.up;

                    // Parallel-transport frame so tubes never twist unexpectedly
                    Vector3 n1;
                    if (i == 0 || prevN1.sqrMagnitude < 1e-6f)
                    {
                        Vector3 refV = Mathf.Abs(tang.z) < 0.88f ? Vector3.forward : Vector3.up;
                        n1 = Vector3.Cross(tang, refV).normalized;
                    }
                    else
                    {
                        n1 = (prevN1 - tang * Vector3.Dot(prevN1, tang)).normalized;
                        if (n1.sqrMagnitude < 1e-6f)
                        {
                            Vector3 refV = Mathf.Abs(tang.z) < 0.88f ? Vector3.forward : Vector3.up;
                            n1 = Vector3.Cross(tang, refV).normalized;
                        }
                    }
                    Vector3 n2 = Vector3.Cross(tang, n1).normalized;
                    prevN1 = n1;

                    float r = radii[Mathf.Min(i, radii.Count - 1)];
                    for (int j = 0; j < seg; j++)
                    {
                        float th = Mathf.PI * 2f * j / seg;
                        float fl = fluteCount > 0 ? (1f + fluteAmp * Mathf.Cos(th * fluteCount)) : 1f;
                        Vector3 off = n1 * (Mathf.Cos(th) * r * flatX * fl) + n2 * (Mathf.Sin(th) * r * flatY * fl);
                        Vector3 q = p + off;
                        rows[i, j] = V(q, wFn(q), new Vector2((float)j / seg, (float)i / Mathf.Max(1, n - 1)));
                    }
                }

                int segEnd = closedLoop ? n : n - 1;
                for (int i = 0; i < segEnd; i++)
                {
                    int i1 = (i + 1) % n;
                    Vector3 cMid = (centers[i] + centers[i1]) * 0.5f;
                    for (int j = 0; j < seg; j++)
                    {
                        int j1 = (j + 1) % seg;
                        int a = rows[i, j], b = rows[i, j1], c = rows[i1, j1], d = rows[i1, j];
                        Vector3 fMid = (Verts[a] + Verts[b] + Verts[c] + Verts[d]) * 0.25f;
                        Quad(a, b, c, d, fMid - cMid);
                    }
                }

                if (!closedLoop && capStart)
                {
                    Vector3 dir = (pts[0] - pts[1]).normalized;
                    int cIdx = V(pts[0], wFn(pts[0]), Vector2.zero);
                    for (int j = 0; j < seg; j++)
                        Tri(cIdx, rows[0, j], rows[0, (j + 1) % seg], dir);
                }
                if (!closedLoop && capEnd)
                {
                    Vector3 dir = (pts[n - 1] - pts[n - 2]).normalized;
                    int cIdx = V(pts[n - 1], wFn(pts[n - 1]), Vector2.one);
                    for (int j = 0; j < seg; j++)
                        Tri(cIdx, rows[n - 1, j], rows[n - 1, (j + 1) % seg], dir);
                }
            }

            public void Torus(Vector3 center, float major, float minor, Quaternion rot,
                Func<Vector3, BoneWeight> wFn, int seg = 32, int mseg = 10)
            {
                int[,] grid = new int[seg, mseg];
                for (int i = 0; i < seg; i++)
                {
                    float th = Mathf.PI * 2f * i / seg;
                    float ct = Mathf.Cos(th), st = Mathf.Sin(th);
                    for (int j = 0; j < mseg; j++)
                    {
                        float ph = Mathf.PI * 2f * j / mseg;
                        float r = major + minor * Mathf.Cos(ph);
                        var local = new Vector3(r * ct, r * st, minor * Mathf.Sin(ph));
                        Vector3 wp = center + rot * local;
                        grid[i, j] = V(wp, wFn(wp), new Vector2((float)i / seg, (float)j / mseg));
                    }
                }
                for (int i = 0; i < seg; i++)
                {
                    int i1 = (i + 1) % seg;
                    float thMid = Mathf.PI * 2f * (i + 0.5f) / seg;
                    Vector3 tubeCenter = center + rot * new Vector3(major * Mathf.Cos(thMid), major * Mathf.Sin(thMid), 0f);
                    for (int j = 0; j < mseg; j++)
                    {
                        int j1 = (j + 1) % mseg;
                        int a = grid[i, j], b = grid[i1, j], c = grid[i1, j1], d = grid[i, j1];
                        Vector3 fMid = (Verts[a] + Verts[b] + Verts[c] + Verts[d]) * 0.25f;
                        Quad(a, b, c, d, fMid - tubeCenter);
                    }
                }
            }

            /// <summary>Solid curved panel from a 2D grid of points with front/back faces and closed rim.</summary>
            public void SolidGrid(Vector3[,] pts, Func<Vector3, BoneWeight> wFn, float thickness, Vector3[,] outwardNormals = null)
            {
                int R = pts.GetLength(0), C = pts.GetLength(1);
                var fr = new int[R, C];
                var bk = new int[R, C];
                var nrm = new Vector3[R, C];
                for (int i = 0; i < R; i++)
                    for (int j = 0; j < C; j++)
                    {
                        Vector3 n;
                        if (outwardNormals != null)
                        {
                            n = outwardNormals[i, j].normalized;
                        }
                        else
                        {
                            Vector3 dR = pts[Mathf.Min(i + 1, R - 1), j] - pts[Mathf.Max(i - 1, 0), j];
                            Vector3 dC = pts[i, Mathf.Min(j + 1, C - 1)] - pts[i, Mathf.Max(j - 1, 0)];
                            n = Vector3.Cross(dC, dR).normalized;
                            if (n.sqrMagnitude < 1e-6f) n = Vector3.forward;
                        }
                        nrm[i, j] = n;
                        Vector2 uv = new Vector2((float)j / Mathf.Max(1, C - 1), (float)i / Mathf.Max(1, R - 1));
                        fr[i, j] = V(pts[i, j], wFn(pts[i, j]), uv);
                        Vector3 bp = pts[i, j] - n * thickness;
                        bk[i, j] = V(bp, wFn(bp), uv);
                    }
                for (int i = 0; i < R - 1; i++)
                    for (int j = 0; j < C - 1; j++)
                    {
                        Vector3 fn = (nrm[i, j] + nrm[i + 1, j] + nrm[i, j + 1] + nrm[i + 1, j + 1]).normalized;
                        Quad(fr[i, j], fr[i, j + 1], fr[i + 1, j + 1], fr[i + 1, j], fn);
                        Quad(bk[i, j], bk[i + 1, j], bk[i + 1, j + 1], bk[i, j + 1], -fn);
                    }
                // Perimeter stitch
                void Stitch(int r0, int c0, int r1, int c1, Vector3 edgeHint)
                {
                    Quad(fr[r0, c0], bk[r0, c0], bk[r1, c1], fr[r1, c1], edgeHint);
                }
                for (int j = 0; j < C - 1; j++)
                {
                    Vector3 up = (pts[0, j] - pts[1, j]).normalized;
                    Stitch(0, j, 0, j + 1, up);
                    Vector3 dn = (pts[R - 1, j] - pts[R - 2, j]).normalized;
                    Stitch(R - 1, j + 1, R - 1, j, dn);
                }
                for (int i = 0; i < R - 1; i++)
                {
                    Vector3 lf = (pts[i, 0] - pts[i, 1]).normalized;
                    Stitch(i + 1, 0, i, 0, lf);
                    Vector3 rt = (pts[i, C - 1] - pts[i, C - 2]).normalized;
                    Stitch(i, C - 1, i + 1, C - 1, rt);
                }
            }

            public Mesh BuildMesh(string name, Matrix4x4[] bindposes)
            {
                var mesh = new Mesh { name = name };
                if (Verts.Count > 65000) mesh.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
                mesh.SetVertices(Verts);
                mesh.SetUVs(0, Uvs);
                mesh.SetTriangles(Tris, 0);
                mesh.boneWeights = Weights.ToArray();
                mesh.bindposes = bindposes;
                mesh.RecalculateNormals();
                mesh.RecalculateTangents();
                mesh.RecalculateBounds();
                return mesh;
            }
        }

        // ------------------------------------------------------------------ Head Surface Raycaster
        class HeadSurfaceSampler
        {
            struct TriData { public Vector3 a, b, c, n; }
            readonly List<TriData> _tris = new List<TriData>();

            public HeadSurfaceSampler(SkinnedMeshRenderer bodySmr, Transform root)
            {
                // Bake live T-pose skinned vertices into root space so face/skull
                // projection matches the exact rendered surface to 0.01mm!
                var baked = new Mesh();
                bodySmr.BakeMesh(baked, true);
                var verts = baked.vertices;
                var tris = baked.triangles;
                var l2r = root.worldToLocalMatrix * bodySmr.transform.localToWorldMatrix;
                for (int i = 0; i < tris.Length; i += 3)
                {
                    Vector3 a = l2r.MultiplyPoint3x4(verts[tris[i]]);
                    Vector3 b = l2r.MultiplyPoint3x4(verts[tris[i + 1]]);
                    Vector3 c = l2r.MultiplyPoint3x4(verts[tris[i + 2]]);
                    if (Mathf.Max(a.y, Mathf.Max(b.y, c.y)) < 1.49f) continue;
                    Vector3 n = Vector3.Cross(b - a, c - a);
                    if (n.sqrMagnitude < 1e-12f) continue;
                    _tris.Add(new TriData { a = a, b = b, c = c, n = n.normalized });
                }
                UnityEngine.Object.DestroyImmediate(baked);
                Debug.Log($"[BaronHeroBuilder] HeadSurfaceSampler indexed {_tris.Count} baked T-pose head tris.");
            }

            static bool RayTri(Vector3 orig, Vector3 dir, Vector3 a, Vector3 b, Vector3 c, out float t)
            {
                t = 0f;
                Vector3 e1 = b - a, e2 = c - a;
                Vector3 h = Vector3.Cross(dir, e2);
                float det = Vector3.Dot(e1, h);
                if (Mathf.Abs(det) < 1e-8f) return false;
                float inv = 1f / det;
                Vector3 s = orig - a;
                float u = inv * Vector3.Dot(s, h);
                if (u < -0.001f || u > 1.001f) return false;
                Vector3 q = Vector3.Cross(s, e1);
                float v = inv * Vector3.Dot(dir, q);
                if (v < -0.001f || u + v > 1.001f) return false;
                t = inv * Vector3.Dot(e2, q);
                return t > 0f;
            }

            public bool SampleFront(float x, float y, out Vector3 hitPos, out Vector3 hitNormal)
            {
                Vector3 orig = new Vector3(x, y, 0.30f);
                Vector3 dir = Vector3.back;
                float bestT = float.MaxValue;
                Vector3 bestN = Vector3.forward;
                for (int i = 0; i < _tris.Count; i++)
                {
                    var tr = _tris[i];
                    if (RayTri(orig, dir, tr.a, tr.b, tr.c, out float t) && t < bestT)
                    {
                        bestT = t;
                        bestN = tr.n.z >= 0f ? tr.n : -tr.n;
                    }
                }
                if (bestT < float.MaxValue)
                {
                    hitPos = orig + dir * bestT;
                    hitNormal = bestN;
                    return true;
                }
                hitPos = new Vector3(x, y, 0.095f);
                hitNormal = Vector3.forward;
                return false;
            }

            public bool SampleRadial(Vector3 center, Vector3 dir, out Vector3 hitPos, out Vector3 hitNormal)
            {
                dir = dir.normalized;
                Vector3 orig = center + dir * 0.30f;
                Vector3 rayDir = -dir;
                float bestT = float.MaxValue;
                Vector3 bestN = dir;
                for (int i = 0; i < _tris.Count; i++)
                {
                    var tr = _tris[i];
                    if (RayTri(orig, rayDir, tr.a, tr.b, tr.c, out float t) && t < bestT)
                    {
                        bestT = t;
                        bestN = Vector3.Dot(tr.n, dir) >= 0f ? tr.n : -tr.n;
                    }
                }
                if (bestT < float.MaxValue)
                {
                    hitPos = orig + rayDir * bestT;
                    hitNormal = bestN;
                    return true;
                }
                hitPos = center + dir * 0.088f;
                hitNormal = dir;
                return false;
            }
        }

        // ------------------------------------------------------------------ Bone Weights Helper
        class BoneRig
        {
            public readonly Transform[] Bones;
            public readonly Matrix4x4[] Bindposes;
            public readonly Transform RootBone;
            readonly Dictionary<string, int> _idx = new Dictionary<string, int>();

            public BoneRig(SkinnedMeshRenderer templateSmr, Transform root)
            {
                Bones = templateSmr.bones;
                RootBone = templateSmr.rootBone;
                Bindposes = new Matrix4x4[Bones.Length];
                var rootL2W = root.localToWorldMatrix;
                for (int i = 0; i < Bones.Length; i++)
                {
                    Bindposes[i] = Bones[i].worldToLocalMatrix * rootL2W;
                    string shortName = Bones[i].name;
                    int colon = shortName.IndexOf(':');
                    if (colon >= 0) shortName = shortName.Substring(colon + 1);
                    _idx[shortName] = i;
                }
            }

            public int Idx(string bone) => _idx.TryGetValue(bone, out int i) ? i : 0;

            public BoneWeight One(string bone) => new BoneWeight { boneIndex0 = Idx(bone), weight0 = 1f };

            public BoneWeight Mix(params (string bone, float w)[] pairs)
            {
                // Keep top 4 positive weights, normalized
                var list = new List<(int idx, float w)>(pairs.Length);
                foreach (var p in pairs)
                    if (p.w > 0.0005f) list.Add((Idx(p.bone), p.w));
                list.Sort((a, b) => b.w.CompareTo(a.w));
                float sum = 0f;
                int cnt = Mathf.Min(4, list.Count);
                for (int i = 0; i < cnt; i++) sum += list[i].w;
                if (sum <= 1e-6f) return One("Hips");
                var bw = new BoneWeight();
                if (cnt > 0) { bw.boneIndex0 = list[0].idx; bw.weight0 = list[0].w / sum; }
                if (cnt > 1) { bw.boneIndex1 = list[1].idx; bw.weight1 = list[1].w / sum; }
                if (cnt > 2) { bw.boneIndex2 = list[2].idx; bw.weight2 = list[2].w / sum; }
                if (cnt > 3) { bw.boneIndex3 = list[3].idx; bw.weight3 = list[3].w / sum; }
                return bw;
            }

            public BoneWeight BlendY(float y, (float y, string bone)[] stops)
            {
                if (y <= stops[0].y) return One(stops[0].bone);
                if (y >= stops[stops.Length - 1].y) return One(stops[stops.Length - 1].bone);
                for (int i = 0; i < stops.Length - 1; i++)
                {
                    if (y >= stops[i].y && y <= stops[i + 1].y)
                    {
                        float t = (y - stops[i].y) / Mathf.Max(1e-5f, stops[i + 1].y - stops[i].y);
                        t = t * t * (3f - 2f * t); // smoothstep for silky spine/leg bends
                        return Mix((stops[i].bone, 1f - t), (stops[i + 1].bone, t));
                    }
                }
                return One(stops[stops.Length - 1].bone);
            }

            static readonly (float y, string bone)[] TorsoStops =
            {
                (0.95f, "Hips"), (1.095f, "Spine"), (1.215f, "Spine1"),
                (1.350f, "Spine2"), (1.495f, "Neck")
            };

            public BoneWeight Torso(Vector3 p) => BlendY(p.y, TorsoStops);

            public BoneWeight Leg(Vector3 p, bool isLeft)
            {
                string side = isLeft ? "Left" : "Right";
                return BlendY(p.y, new[]
                {
                    (0.115f, side + "Foot"), (0.20f, side + "Leg"),
                    (0.45f, side + "Leg"), (0.57f, side + "UpLeg"),
                    (0.92f, side + "UpLeg"), (1.01f, "Hips")
                });
            }

            public BoneWeight Sleeve(Vector3 p, bool isLeft)
            {
                string side = isLeft ? "Left" : "Right";
                float ax = Mathf.Abs(p.x);
                // Seamless shoulder -> upper arm -> 7-ring elbow -> forearm -> cuff blend
                if (ax < 0.21f)
                {
                    float t = Mathf.Clamp01((ax - 0.145f) / 0.065f);
                    return Mix(("Spine2", 0.50f * (1f - t)), (side + "Shoulder", 0.35f), (side + "Arm", 0.15f + 0.50f * t));
                }
                if (ax < 0.36f)
                {
                    float t = Mathf.Clamp01((ax - 0.21f) / 0.15f);
                    return Mix((side + "Shoulder", 0.30f * (1f - t)), (side + "Arm", 0.70f + 0.30f * t));
                }
                if (ax < 0.54f)
                {
                    // Wide smooth elbow bend window centered at LeftForeArm/RightForeArm = 0.464
                    float t = Mathf.Clamp01((ax - 0.38f) / 0.16f);
                    t = t * t * (3f - 2f * t);
                    return Mix((side + "Arm", 1f - t), (side + "ForeArm", t));
                }
                if (ax < 0.68f)
                {
                    float t = Mathf.Clamp01((ax - 0.635f) / 0.055f);
                    return Mix((side + "ForeArm", 1f - 0.18f * t), (side + "Hand", 0.18f * t));
                }
                return One(side + "ForeArm");
            }
        }

        // ------------------------------------------------------------------ Shared Torso Profile
        // Athletic V-tapered bespoke gentleman silhouette (NO 0.196m barrel!)
        // Returns (rx, rz, cz) of the tailored coat inner surface at height y.
        static void CoatTorsoSection(float y, out float rx, out float rz, out float cz)
        {
            // Measured Brian bone spine: Neck=(0,1.498,-0.052), Spine2=(0,1.347,-0.036),
            // Spine1=(0,1.213,-0.021), Spine=(0,1.096,-0.008), Hips=(0,0.995,+0.003)
            (float y, float rx, float rz, float cz)[] k =
            {
                (0.945f, 0.160f, 0.114f,  0.002f),
                (1.030f, 0.155f, 0.111f,  0.004f),
                (1.135f, 0.145f, 0.105f,  0.004f), // nipped trim gentleman waist!
                (1.245f, 0.163f, 0.113f, -0.002f),
                (1.350f, 0.183f, 0.118f, -0.012f), // tailored athletic chest
                (1.435f, 0.194f, 0.110f, -0.025f), // broad smooth structured shoulders
                (1.474f, 0.178f, 0.100f, -0.032f), // smooth shoulder slope into collar
                (1.506f, 0.082f, 0.076f, -0.026f), // snug collar base around neck (zero back gap!)
            };
            if (y <= k[0].y) { rx = k[0].rx; rz = k[0].rz; cz = k[0].cz; return; }
            int last = k.Length - 1;
            if (y >= k[last].y) { rx = k[last].rx; rz = k[last].rz; cz = k[last].cz; return; }
            for (int i = 0; i < last; i++)
            {
                if (y >= k[i].y && y <= k[i + 1].y)
                {
                    float t = (y - k[i].y) / (k[i + 1].y - k[i].y);
                    t = t * t * (3f - 2f * t);
                    rx = Mathf.Lerp(k[i].rx, k[i + 1].rx, t);
                    rz = Mathf.Lerp(k[i].rz, k[i + 1].rz, t);
                    cz = Mathf.Lerp(k[i].cz, k[i + 1].cz, t);
                    return;
                }
            }
            rx = k[last].rx; rz = k[last].rz; cz = k[last].cz;
        }

        // Front opening half-angle (radians from +Z toward ±X) of the OPEN maroon tailcoat
        static float CoatOpenAngle(float y)
        {
            if (y >= 1.485f) return 0.42f;
            if (y >= 1.38f) return Mathf.Lerp(0.56f, 0.42f, (y - 1.38f) / 0.105f);
            if (y >= 1.15f) return Mathf.Lerp(0.46f, 0.56f, (y - 1.15f) / 0.23f);
            if (y >= 1.03f) return Mathf.Lerp(0.68f, 0.46f, (y - 1.03f) / 0.12f);
            // Cutaway sweep back toward the tails below y=1.03
            return Mathf.Lerp(1.22f, 0.68f, Mathf.Clamp01((y - 0.94f) / 0.09f));
        }

        static Vector3 TorsoPoint(float y, float angleFromFront, float radialExtra = 0f)
        {
            CoatTorsoSection(y, out float rx, out float rz, out float cz);
            return new Vector3((rx + radialExtra) * Mathf.Sin(angleFromFront), y, cz + (rz + radialExtra) * Mathf.Cos(angleFromFront));
        }

        // ------------------------------------------------------------------ Asset Persistence
        static Mesh SaveMeshAsset(Mesh mesh, string assetName)
        {
            Directory.CreateDirectory(MeshDir);
            string path = MeshDir + "/" + assetName + ".asset";
            // Always recreate cleanly: EditorUtility.CopySerialized corrupts Mesh
            // vertex/submesh buffers whenever vertex counts change between iterations!
            if (AssetDatabase.LoadAssetAtPath<Mesh>(path) != null)
                AssetDatabase.DeleteAsset(path);
            AssetDatabase.CreateAsset(mesh, path);
            EditorUtility.SetDirty(mesh);
            return mesh;
        }

        static Material GetOrCreatePropMat(string propShortName)
        {
            Directory.CreateDirectory(MatDir);
            string name = "Brian_" + propShortName + "_URP";
            string path = MatDir + "/" + name + ".mat";
            var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (mat == null)
            {
                var shader = Shader.Find(BaronHeroMaterials.ShaderName) ?? Shader.Find("Universal Render Pipeline/Lit");
                mat = new Material(shader) { name = name };
                AssetDatabase.CreateAsset(mat, path);
            }
            BaronHeroMaterials.ApplyProp(mat, propShortName);
            return mat;
        }

        static SkinnedMeshRenderer AttachPart(GameObject root, string goName, Mesh mesh, BoneRig rig, Material mat)
        {
            var go = new GameObject(goName);
            go.transform.SetParent(root.transform, false);
            var smr = go.AddComponent<SkinnedMeshRenderer>();
            smr.sharedMesh = mesh;
            smr.bones = rig.Bones;
            smr.rootBone = rig.RootBone;
            smr.sharedMaterial = mat;
            // Convert mesh bounds from root space into rootBone (Hips) local space so
            // Unity's frustum culler NEVER culls head/hat/hair/chest meshes in close-up!
            Bounds b = mesh.bounds;
            Vector3 localCenter = rig.RootBone != null
                ? rig.RootBone.InverseTransformPoint(root.transform.TransformPoint(b.center))
                : b.center;
            smr.localBounds = new Bounds(localCenter, b.size + Vector3.one * 0.35f);
            smr.updateWhenOffscreen = true; // Baron is the single hero — never pop/cull parts on camera zoom
            return smr;
        }

        // ------------------------------------------------------------------ Body Sculpt + Arm Strip + Blink Shapes
        static Mesh SculptBodyMesh(SkinnedMeshRenderer bodySmr, Transform root, string assetName, bool addBlinkShapes)
        {
            var srcMesh = bodySmr.sharedMesh;
            var mesh = UnityEngine.Object.Instantiate(srcMesh);
            mesh.name = assetName;
            var verts = mesh.vertices;
            var tris = mesh.triangles;

            // Compute mapping between mesh-local space and root T-pose space so
            // all facial sculpt & arm-strip coordinates operate in true Y-up +Z-forward metres!
            var l2r = root.worldToLocalMatrix * bodySmr.transform.localToWorldMatrix;
            var r2l = l2r.inverse;

            // 1. Sculpt Brian's face into a warm, joyful Baron smile matching the main menu icon
            for (int i = 0; i < verts.Length; i++)
            {
                Vector3 p = l2r.MultiplyPoint3x4(verts[i]);
                if (p.y < 1.52f || p.z < 0.03f) continue;

                float ax = Mathf.Abs(p.x);
                float sx = Mathf.Sign(p.x);

                // Warm joyful mouth-corner smile lift (mouth corners at ±0.025, y=1.582, z=0.100)
                float dCorner = Vector3.Distance(new Vector3(ax, p.y, p.z), new Vector3(0.025f, 1.584f, 0.100f));
                float wCorner = Mathf.Exp(-(dCorner * dCorner) / (0.018f * 0.018f));
                p.y += wCorner * 0.0085f;
                p.x += sx * wCorner * 0.0040f;
                p.z -= wCorner * 0.0042f;

                // Subtle cheerful smiling lip curve (upper lip soft arch, lower lip happy smile curve)
                if (ax < 0.030f && p.y > 1.564f && p.y < 1.596f && p.z > 0.085f)
                {
                    float wCenter = Mathf.Exp(-(ax * ax) / (0.018f * 0.018f));
                    if (p.y >= 1.585f)
                    {
                        float wu = Mathf.Exp(-Mathf.Pow((p.y - 1.589f) / 0.006f, 2f));
                        p.y += wCenter * wu * 0.0022f;
                    }
                    else
                    {
                        float wl = Mathf.Exp(-Mathf.Pow((p.y - 1.576f) / 0.008f, 2f));
                        p.y -= wCenter * wl * 0.0032f;
                    }
                }

                // Warm smiling cheek apples (lifted warmly as he smiles!)
                float dCheek = Vector3.Distance(new Vector3(ax, p.y, p.z), new Vector3(0.044f, 1.608f, 0.092f));
                float wCheek = Mathf.Exp(-(dCheek * dCheek) / (0.025f * 0.025f));
                p.y += wCheek * 0.0035f;
                p.z += wCheek * 0.0035f;
                p.x += sx * wCheek * 0.0020f;

                // Bright alert warm eyes (+2.4mm upper eyelid open lift for cheerful icon expression!)
                float dLid = Vector3.Distance(new Vector3(ax, p.y, p.z), new Vector3(0.032f, 1.656f, 0.090f));
                float wLid = Mathf.Exp(-(dLid * dLid) / (0.011f * 0.011f));
                p.y += wLid * 0.0024f;

                // Gentle friendly chin refinement (clean young Baron jawline)
                float dChin = Vector3.Distance(new Vector3(ax, p.y, p.z), new Vector3(0.0f, 1.548f, 0.100f));
                float wChin = Mathf.Exp(-(dChin * dChin) / (0.020f * 0.020f));
                p.z += wChin * 0.0022f;

                verts[i] = r2l.MultiplyPoint3x4(p);
            }
            mesh.vertices = verts;

            // 2. Strip hidden arm/forearm skin triangles (0.185 < |x| < 0.678, y > 1.24) and upper-back stub
            var keptTris = new List<int>(tris.Length);
            for (int i = 0; i < tris.Length; i += 3)
            {
                Vector3 cen = l2r.MultiplyPoint3x4((verts[tris[i]] + verts[tris[i + 1]] + verts[tris[i + 2]]) / 3f);
                float ax = Mathf.Abs(cen.x);
                bool hiddenArm = ax > 0.185f && ax < 0.678f && cen.y > 1.24f;
                bool hiddenBody = cen.y < 1.455f && ax < 0.25f;
                bool hiddenBackNeck = cen.y < 1.500f && cen.z < -0.062f;
                bool hiddenTrap = cen.y < 1.512f && ax > 0.064f && ax < 0.185f;
                if (hiddenArm || hiddenBody || hiddenBackNeck || hiddenTrap) continue;
                keptTris.Add(tris[i]);
                keptTris.Add(tris[i + 1]);
                keptTris.Add(tris[i + 2]);
            }
            mesh.SetTriangles(keptTris, 0);

            mesh.RecalculateNormals();
            mesh.RecalculateTangents();
            mesh.RecalculateBounds();

            // 3. Real eyelid blink blendshapes for CharacterLifeLayer (computed in root space, converted to mesh space)!
            if (addBlinkShapes)
            {
                var dvL = new Vector3[verts.Length];
                var dvR = new Vector3[verts.Length];
                var zeros = new Vector3[verts.Length];
                for (int i = 0; i < verts.Length; i++)
                {
                    Vector3 p = l2r.MultiplyPoint3x4(verts[i]);
                    if (p.z < 0.070f || p.y < 1.646f || p.y > 1.668f) continue;
                    if (p.x < -0.012f && p.x > -0.052f)
                    {
                        float wx = Mathf.Exp(-Mathf.Pow((p.x + 0.032f) / 0.013f, 2f));
                        float wy = Mathf.Exp(-Mathf.Pow((p.y - 1.656f) / 0.0075f, 2f));
                        dvL[i] = r2l.MultiplyVector(new Vector3(0f, -0.0115f * wx * wy, 0.0015f * wx * wy));
                    }
                    else if (p.x > 0.012f && p.x < 0.052f)
                    {
                        float wx = Mathf.Exp(-Mathf.Pow((p.x - 0.032f) / 0.013f, 2f));
                        float wy = Mathf.Exp(-Mathf.Pow((p.y - 1.656f) / 0.0075f, 2f));
                        dvR[i] = r2l.MultiplyVector(new Vector3(0f, -0.0115f * wx * wy, 0.0015f * wx * wy));
                    }
                }
                mesh.AddBlendShapeFrame("Eye_Blink_L", 100f, dvL, zeros, zeros);
                mesh.AddBlendShapeFrame("Eye_Blink_R", 100f, dvR, zeros, zeros);
            }

            return SaveMeshAsset(mesh, assetName);
        }

        // ------------------------------------------------------------------ Head: Hair + Brows + Moustache
        static Mesh BuildHairAndFacialHair(BoneRig rig, HeadSurfaceSampler surf, bool hiRes)
        {
            var b = new SkinnedBuilder();
            var headW = rig.One("Head");
            Func<Vector3, BoneWeight> headFn = _ => headW;

            // --- 1. FULL SCULPTED SIDE-PARTED HAIR CAP COVERING CROWN, TEMPLES, SIDEBURNS & FULL BACK NAPE! ---
            Vector3 headCenter = new Vector3(0f, 1.662f, -0.006f);
            int rings = hiRes ? 22 : 12;
            int segs = hiRes ? 48 : 26;

            float HairlineY(float az)
            {
                float a = Mathf.Abs(az);
                // Front forehead hairline: parted near his left temple (az = -0.45), gently sweeping toward right temple
                if (a < 0.88f)
                {
                    float sidePartLift = 0.010f * Mathf.Exp(-Mathf.Pow((az + 0.44f) / 0.28f, 2f));
                    float sweepDip = -0.008f * Mathf.Exp(-Mathf.Pow((az - 0.42f) / 0.34f, 2f));
                    float templeCurve = -0.018f * Mathf.Pow(a / 0.88f, 2.2f);
                    return 1.704f + sidePartLift + sweepDip + templeCurve;
                }
                // Temple / sideburn drop cleanly in front of the ear (a = 0.88 .. 1.32)
                if (a < 1.32f)
                {
                    float t = (a - 0.88f) / 0.44f;
                    float sbDip = Mathf.Sin(t * Mathf.PI);
                    return Mathf.Lerp(1.686f, 1.668f, t) - 0.044f * sbDip;
                }
                // Ear arch cutout (a = 1.32 .. 1.78): neatly curves OVER the top of both ears
                if (a < 1.78f)
                {
                    float t = (a - 1.32f) / 0.46f;
                    float earArch = Mathf.Sin(t * Mathf.PI);
                    return Mathf.Lerp(1.668f, 1.630f, t) + 0.014f * earArch;
                }
                // Full plush back-of-head hair sweeping smoothly down behind ears to the nape (y=1.578)!
                float tb = (a - 1.78f) / (Mathf.PI - 1.78f);
                return Mathf.Lerp(1.630f, 1.578f, tb * tb * (3f - 2f * tb));
            }

            var grid = new int[rings + 1, segs];
            for (int j = 0; j < segs; j++)
            {
                float az = -Mathf.PI + Mathf.PI * 2f * j / segs;
                float lowY = HairlineY(az);
                float phiMax = Mathf.Acos(Mathf.Clamp((lowY - headCenter.y) / 0.102f, -0.94f, 0.82f));
                phiMax = Mathf.Clamp(phiMax, 0.40f, 2.55f);

                for (int i = 0; i <= rings; i++)
                {
                    float u = (float)i / rings;
                    float phi = Mathf.Lerp(0.04f, phiMax, u);
                    Vector3 dir = new Vector3(Mathf.Sin(phi) * Mathf.Sin(az), Mathf.Cos(phi), Mathf.Sin(phi) * Mathf.Cos(az));
                    surf.SampleRadial(headCenter, dir, out Vector3 sPos, out _);

                    // Lush sculpted hair shell conforming tightly over Brian's TRUE baked skull!
                    float edgeTaper = Mathf.Sin(Mathf.Clamp01((1f - u) / 0.22f) * Mathf.PI * 0.5f);
                    float frontWave = 0.0045f * Mathf.Exp(-Mathf.Pow(az / 0.90f, 2f));
                    float backPlush = 0.0055f * Mathf.Clamp01((Mathf.Abs(az) - 1.4f) / 1.0f);
                    float subtleFlute = 0.0022f * Mathf.Sin(az * 10f + u * 4f) * edgeTaper;
                    float thick = (0.0110f + frontWave + backPlush + subtleFlute) * Mathf.Lerp(0.22f, 1.0f, edgeTaper);
                    if (i == rings) thick = -0.0010f; // tucks cleanly into skin at hairline with zero gap!

                    Vector3 wp = sPos + dir * thick;
                    grid[i, j] = b.V(wp, headW, new Vector2((float)j / segs, u));
                }
            }
            for (int i = 0; i < rings; i++)
                for (int j = 0; j < segs; j++)
                {
                    int j1 = (j + 1) % segs;
                    int a = grid[i, j], c0 = grid[i, j1], c1 = grid[i + 1, j1], d = grid[i + 1, j];
                    Vector3 mid = (b.Verts[a] + b.Verts[c0] + b.Verts[c1] + b.Verts[d]) * 0.25f;
                    b.Quad(a, c0, c1, d, mid - headCenter);
                }

            // --- 2. SLEEK GROOMED SWEPT FOREHEAD & TEMPLE WAVES (NESTED FLUSH INTO HAIR CAP!) ---
            var lockDefs = new (float x0, float y0, float x1, float y1, float x2, float y2, float x3, float y3, float rMax)[]
            {
                // Sleek side-parted front wave sweeping right across forehead under the hat brim
                (-0.044f, 1.718f, -0.008f, 1.713f,  0.028f, 1.708f,  0.062f, 1.696f, 0.0095f),
                // Upper lush wave tucking cleanly under front hat brim
                (-0.050f, 1.728f, -0.006f, 1.724f,  0.036f, 1.718f,  0.070f, 1.705f, 0.0105f),
                // Left temple wave sweeping cleanly around above left ear
                (-0.042f, 1.718f, -0.064f, 1.708f, -0.076f, 1.690f, -0.080f, 1.664f, 0.0095f),
                // Right temple wave sweeping cleanly around above right ear
                ( 0.044f, 1.714f,  0.066f, 1.702f,  0.078f, 1.684f,  0.081f, 1.658f, 0.0095f),
            };
            int lockSamples = hiRes ? 13 : 8;
            foreach (var ld in lockDefs)
            {
                var pts = new List<Vector3>(lockSamples);
                var rads = new List<float>(lockSamples);
                for (int k = 0; k < lockSamples; k++)
                {
                    float t = (float)k / (lockSamples - 1);
                    float u = 1f - t;
                    float x = u * u * u * ld.x0 + 3 * u * u * t * ld.x1 + 3 * u * t * t * ld.x2 + t * t * t * ld.x3;
                    float y = u * u * u * ld.y0 + 3 * u * u * t * ld.y1 + 3 * u * t * t * ld.y2 + t * t * t * ld.y3;
                    float estZ = Mathf.Sqrt(Mathf.Max(0.0001f, 0.095f * 0.095f - x * x));
                    Vector3 dir = (new Vector3(x, y, estZ) - headCenter).normalized;
                    surf.SampleRadial(headCenter, dir, out Vector3 sp, out _);
                    float taper = Mathf.Sin(Mathf.Pow(t, 0.75f) * Mathf.PI);
                    float r = Mathf.Lerp(ld.rMax * 0.28f, ld.rMax, taper);
                    // Nested smoothly inside the hair cap (+0.007m offset so zero banana protrusion in side profile!)
                    pts.Add(sp + dir * (0.0065f + r * 0.45f));
                    rads.Add(r);
                }
                b.Tube(pts, rads, headFn, seg: hiRes ? 10 : 7, flatX: 1.0f, flatY: 0.65f, fluteAmp: 0.06f, fluteCount: 3);
            }

            // --- 3. SCULPTED EXPRESSIVE FRIENDLY ARCHED EYEBROWS (100% FLUSH ON BAKED BROW RIDGE!) ---
            for (int s = -1; s <= 1; s += 2)
            {
                float lift = s < 0 ? 0.0024f : 0.0006f; // subtle charismatic raise above monocle
                int nPts = hiRes ? 11 : 7;
                var pts = new List<Vector3>(nPts);
                var rads = new List<float>(nPts);
                for (int k = 0; k < nPts; k++)
                {
                    float t = (float)k / (nPts - 1); // 0 = inner brow, 1 = outer tail
                    float x = s * Mathf.Lerp(0.014f, 0.055f, t);
                    // Natural gentle friendly brow curve matching the icon (NOT an exaggerated semicircular loop!)
                    float arch = Mathf.Sin(Mathf.Pow(t, 0.80f) * Mathf.PI);
                    float y = 1.6715f + lift + 0.0065f * arch - 0.0030f * t * t;
                    surf.SampleFront(x, y, out Vector3 sp, out Vector3 sn);
                    float r = Mathf.Lerp(0.0046f, 0.0019f, Mathf.Pow(t, 1.35f)) * (0.76f + 0.30f * Mathf.Sin(Mathf.Clamp01(t * 1.12f) * Mathf.PI));
                    r = Mathf.Max(r, 0.0016f);
                    // Seated directly INTO the brow ridge (half embedded so ZERO gap from side profile!)
                    pts.Add(sp + sn * (r * 0.15f));
                    rads.Add(r);
                }
                b.Tube(pts, rads, headFn, seg: hiRes ? 10 : 6, flatX: 1.0f, flatY: 0.52f);
            }

            // --- 4. ONE SINGLE CONTINUOUS LUSH ICON-ACCURATE HANDLEBAR MOUSTACHE (FLUSH ON UPPER LIP!) ---
            // Classic graceful horizontal Baron handlebar sweep with neat tight upward-curled tips (matching main menu icon!)
            int mHalf = hiRes ? 18 : 11;
            int mTotal = mHalf * 2 + 1;
            var mPts = new List<Vector3>(mTotal);
            var mRads = new List<float>(mTotal);

            for (int k = 0; k < mTotal; k++)
            {
                float sParam = ((float)k / (mTotal - 1)) * 2f - 1f; // -1 .. 0 .. +1
                float a = Mathf.Abs(sParam);
                float sgn = sParam < 0f ? -1f : 1f;

                float x, y, z;
                if (a <= 0.68f)
                {
                    float u = a / 0.68f;
                    x = sgn * Mathf.Lerp(0.0f, 0.054f, u);
                    // Sits right under the nose on upper lip, sweeping gently downward around smile corners
                    y = 1.5990f - 0.0075f * Mathf.Sin(u * Mathf.PI * 0.72f);
                    surf.SampleFront(x, y, out Vector3 sp, out _);
                    // Seated snugly right onto upper lip & cheeks (+3.5mm so ZERO forward snout protrusion in profile!)
                    z = sp.z + Mathf.Lerp(0.0032f, 0.0055f, u * u);
                }
                else
                {
                    // Sleek, neat, iconic dapper upward curl tip (graceful horizontal sweep, NOT giant vertical hooks!)
                    float u = (a - 0.68f) / 0.32f;
                    float curlAng = u * Mathf.PI * 0.92f;
                    float baseX = 0.054f, baseY = 1.5932f;
                    surf.SampleFront(sgn * 0.052f, baseY, out Vector3 edgeHit, out _);
                    float baseZ = edgeHit.z + 0.0055f;
                    x = sgn * (baseX + 0.0155f * Mathf.Sin(curlAng * 0.74f) - 0.0040f * Mathf.Pow(u, 2.3f));
                    y = baseY + 0.0135f * (1f - Mathf.Cos(curlAng * 0.72f));
                    z = baseZ - 0.0045f * u;
                }

                // Plump sculpted handlebar silhouette: lush center bridge -> full cheek sweep -> fine tapered curled tip
                float bodyThickness;
                if (a < 0.24f)
                {
                    float u = a / 0.24f;
                    bodyThickness = Mathf.Lerp(0.0068f, 0.0092f, u * u * (3f - 2f * u));
                }
                else if (a < 0.68f)
                {
                    float u = (a - 0.24f) / 0.44f;
                    bodyThickness = Mathf.Lerp(0.0092f, 0.0064f, u);
                }
                else
                {
                    float u = (a - 0.68f) / 0.32f;
                    bodyThickness = Mathf.Lerp(0.0064f, 0.0018f, Mathf.Pow(u, 0.85f));
                }

                mPts.Add(new Vector3(x, y, z));
                mRads.Add(bodyThickness);
            }
            b.Tube(mPts, mRads, headFn, seg: hiRes ? 14 : 9, flatX: 1.0f, flatY: 0.70f, fluteAmp: 0.06f, fluteCount: 4);

            return SaveMeshAsset(b.BuildMesh(hiRes ? "BaronHair_LOD0" : "BaronHair_LOD1", rig.Bindposes),
                hiRes ? "BaronHair_LOD0" : "BaronHair_LOD1");
        }

        // ------------------------------------------------------------------ Head: Icon Flared Top Hat & Satin Ribbon Bow
        static (Mesh hat, Mesh band) BuildTopHat(BoneRig rig, int lod)
        {
            int seg = lod == 0 ? 44 : (lod == 1 ? 26 : 16);
            var headW = rig.One("Head");

            // Jaunty higher seat matching main menu icon: clears forehead & swept hair cleanly!
            Vector3 hatOrigin = new Vector3(0f, 1.724f, -0.005f);
            Quaternion hatRot = Quaternion.Euler(-7.5f, 0f, 2.5f); // pitched slightly back + subtle dapper tilt
            const float ex = 0.94f, ez = 1.07f; // tailored elliptical head fit

            Vector3 HatPt(float r, float h, float th, float brimCurlAmt)
            {
                // Victorian saddle brim curl: dips gently front/back (th=0,PI along Z), curls UP on sides (th=±PI/2 along X)
                float curlY = brimCurlAmt * (-Mathf.Cos(2f * th)); // th=0 -> +Z (cos2th=+1 => dips), th=PI/2 -> +X (cos2th=-1 => lifts!)
                var local = new Vector3(r * ex * Mathf.Sin(th), h + curlY, r * ez * Mathf.Cos(th));
                return hatOrigin + hatRot * local;
            }

            // --- HAT FELT CROWN + CURLED SADDLE BRIM ---
            var hatB = new SkinnedBuilder();
            // Profile: (radius, localHeight, brimCurlY) from underside brim -> rolled edge -> upper brim -> flared bell crown -> soft dome top
            var prof = new (float r, float h, float curl)[]
            {
                (0.088f, -0.005f, 0.000f),
                (0.114f, -0.005f, 0.005f),
                (0.138f, -0.003f, 0.013f),
                (0.150f,  0.001f, 0.018f), // rolled outer brim underside
                (0.153f,  0.006f, 0.020f), // outer rolled lip
                (0.148f,  0.011f, 0.018f), // rolled upper edge
                (0.132f,  0.009f, 0.011f),
                (0.106f,  0.007f, 0.003f),
                (0.095f,  0.009f, 0.000f), // crown base
                (0.093f,  0.044f, 0.000f), // subtle bell-crown waist
                (0.098f,  0.098f, 0.000f), // rising flare
                (0.106f,  0.150f, 0.000f),
                (0.112f,  0.184f, 0.000f), // iconic flared top rim!
                (0.109f,  0.194f, 0.000f), // soft beveled crown shoulder
                (0.094f,  0.198f, 0.000f),
                (0.055f,  0.200f, 0.000f),
                (0.002f,  0.201f, 0.000f), // center crown top
            };

            var rows = new int[prof.Length, seg];
            for (int i = 0; i < prof.Length; i++)
            {
                for (int j = 0; j < seg; j++)
                {
                    float th = Mathf.PI * 2f * j / seg;
                    Vector3 wp = HatPt(prof[i].r, prof[i].h, th, prof[i].curl);
                    rows[i, j] = hatB.V(wp, headW, new Vector2((float)j / seg, (float)i / (prof.Length - 1)));
                }
            }
            Vector3 hatInterior = hatOrigin + hatRot * new Vector3(0f, 0.075f, 0f);
            for (int i = 0; i < prof.Length - 1; i++)
            {
                bool isUnderBrim = i < 3;
                bool isTopBrim = i >= 4 && i < 8;
                bool isTopDome = i >= 13;
                for (int j = 0; j < seg; j++)
                {
                    int j1 = (j + 1) % seg;
                    int a = rows[i, j], c0 = rows[i, j1], c1 = rows[i + 1, j1], d = rows[i + 1, j];
                    Vector3 mid = (hatB.Verts[a] + hatB.Verts[c0] + hatB.Verts[c1] + hatB.Verts[d]) * 0.25f;
                    Vector3 hint;
                    if (isUnderBrim) hint = hatRot * Vector3.down;
                    else if (isTopBrim) hint = hatRot * Vector3.up;
                    else if (isTopDome) hint = hatRot * Vector3.up;
                    else hint = mid - hatInterior;
                    hatB.Quad(a, c0, c1, d, hint);
                }
            }
            var hatMesh = SaveMeshAsset(hatB.BuildMesh($"BaronHat_LOD{lod}", rig.Bindposes), $"BaronHat_LOD{lod}");

            // --- WIDE SATIN-GOLD HATBAND + SCULPTED FOLDED RIBBON BOW ---
            if (lod >= 2) return (hatMesh, null);
            var bandB = new SkinnedBuilder();
            var bProf = new (float r, float h)[]
            {
                (0.0955f, 0.008f),
                (0.0982f, 0.011f),
                (0.0972f, 0.028f),
                (0.0974f, 0.046f),
                (0.0942f, 0.049f),
            };
            var bRows = new int[bProf.Length, seg];
            for (int i = 0; i < bProf.Length; i++)
                for (int j = 0; j < seg; j++)
                {
                    float th = Mathf.PI * 2f * j / seg;
                    bRows[i, j] = bandB.V(HatPt(bProf[i].r, bProf[i].h, th, 0f), headW,
                        new Vector2((float)j / seg, (float)i / (bProf.Length - 1)));
                }
            for (int i = 0; i < bProf.Length - 1; i++)
                for (int j = 0; j < seg; j++)
                {
                    int j1 = (j + 1) % seg;
                    int a = bRows[i, j], c0 = bRows[i, j1], c1 = bRows[i + 1, j1], d = bRows[i + 1, j];
                    Vector3 mid = (bandB.Verts[a] + bandB.Verts[c0] + bandB.Verts[c1] + bandB.Verts[d]) * 0.25f;
                    bandB.Quad(a, c0, c1, d, mid - (hatOrigin + hatRot * new Vector3(0f, 0.028f, 0f)));
                }

            // Sleek tailored flat-pleated satin ribbon bow on front-left of hatband (matches main menu icon!)
            float bowTh = -0.58f; // front-left side matching icon
            var bowGrid = new Vector3[3, 7];
            var bowN = new Vector3[3, 7];
            float[] bowOffsets = { -0.34f, -0.22f, -0.07f, 0f, 0.07f, 0.22f, 0.34f };
            float[] bowHeights = { 0.019f, 0.017f, 0.013f, 0.0195f, 0.013f, 0.017f, 0.019f };
            float[] bowRadii   = { 0.0985f, 0.1012f, 0.0992f, 0.1028f, 0.0992f, 0.1012f, 0.0985f };
            for (int c = 0; c < 7; c++)
            {
                float th = bowTh + bowOffsets[c];
                float hh = bowHeights[c];
                float rr = bowRadii[c];
                bowGrid[0, c] = HatPt(rr, 0.028f + hh, th, 0f);
                bowGrid[1, c] = HatPt(rr + 0.0012f, 0.028f, th, 0f);
                bowGrid[2, c] = HatPt(rr, 0.028f - hh, th, 0f);
                Vector3 on = (hatRot * new Vector3(Mathf.Sin(th), 0f, Mathf.Cos(th))).normalized;
                bowN[0, c] = on; bowN[1, c] = on; bowN[2, c] = on;
            }
            bandB.SolidGrid(bowGrid, _ => headW, 0.0040f, bowN);

            var bandMesh = SaveMeshAsset(bandB.BuildMesh($"BaronHatBand_LOD{lod}", rig.Bindposes), $"BaronHatBand_LOD{lod}");
            return (hatMesh, bandMesh);
        }

        // ------------------------------------------------------------------ Head: Snug Gold Monocle + Graceful Chain
        static (Mesh frame, Mesh glass) BuildMonocle(BoneRig rig, bool hiRes)
        {
            var headW = rig.One("Head");
            Func<Vector3, BoneWeight> headFn = _ => headW;

            // Exact measured left eye socket: (-0.0325, 1.6515, 0.0970)
            // Tilted -15° around Y to follow cheek/eye-socket curve snugly!
            Vector3 mCenter = new Vector3(-0.0325f, 1.6510f, 0.0968f);
            Quaternion mRot = Quaternion.Euler(4f, -15f, 0f);
            const float rimR = 0.0178f; // snug 3.56 cm diameter (replaces giant 5.4 cm saucer!)

            var fb = new SkinnedBuilder();
            // Refined delicate gold rim + subtle inner lip ring
            fb.Torus(mCenter, rimR, 0.0020f, mRot, headFn, seg: hiRes ? 36 : 22, mseg: hiRes ? 10 : 6);
            if (hiRes)
                fb.Torus(mCenter + mRot * new Vector3(0f, 0f, -0.0010f), rimR - 0.0010f, 0.0012f, mRot, headFn, seg: 28, mseg: 6);

            // Tiny outer-temple lug ring at 4-o'clock outer edge (toward -X)
            Vector3 lugPos = mCenter + mRot * new Vector3(-(rimR + 0.0026f), -0.0038f, 0.000f);
            fb.Ellipsoid(lugPos, new Vector3(0.0030f, 0.0034f, 0.0026f), mRot, headW, 10, 6);

            // Graceful delicate catenary gold chain hugging the cheek/jaw curve cleanly behind left coat collar
            Vector3 p0 = lugPos + new Vector3(0f, -0.0015f, -0.001f);
            Vector3 p1 = new Vector3(-0.058f, 1.602f, 0.068f);
            Vector3 p2 = new Vector3(-0.068f, 1.542f, 0.044f);
            Vector3 p3 = new Vector3(-0.072f, 1.484f, 0.040f); // tucks neatly right behind his left collar edge!
            int cSteps = hiRes ? 22 : 12;
            var cPts = new List<Vector3>(cSteps);
            var cRads = new List<float>(cSteps);
            for (int i = 0; i < cSteps; i++)
            {
                float t = (float)i / (cSteps - 1);
                float u = 1f - t;
                Vector3 q = u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
                cPts.Add(q);
                cRads.Add(0.00105f); // dainty jeweler's fine gold chain (NOT a thick yellow skewer!)
            }
            Func<Vector3, BoneWeight> chainW = p => rig.BlendY(p.y, new[]
            {
                (1.46f, "Spine2"), (1.515f, "Neck"), (1.585f, "Head")
            });
            fb.Tube(cPts, cRads, chainW, seg: hiRes ? 8 : 6, fluteAmp: 0.14f, fluteCount: 2);

            if (hiRes)
            {
                for (int i = 1; i < cSteps - 1; i += 2)
                    fb.Ellipsoid(cPts[i], new Vector3(0.00145f, 0.0017f, 0.00145f), Quaternion.identity, chainW(cPts[i]), 6, 4);
            }
            var frameMesh = SaveMeshAsset(fb.BuildMesh(hiRes ? "BaronMonocle_LOD0" : "BaronMonocle_LOD1", rig.Bindposes),
                hiRes ? "BaronMonocle_LOD0" : "BaronMonocle_LOD1");

            // Curved delicate glass lens (LOD0 only)
            Mesh glassMesh = null;
            if (hiRes)
            {
                var gb = new SkinnedBuilder();
                gb.Ellipsoid(mCenter + mRot * new Vector3(0f, 0f, 0.0005f),
                    new Vector3(rimR - 0.0008f, rimR - 0.0008f, 0.0022f), mRot, headW, 24, 6);
                glassMesh = SaveMeshAsset(gb.BuildMesh("BaronMonocleGlass_LOD0", rig.Bindposes), "BaronMonocleGlass_LOD0");
            }
            return (frameMesh, glassMesh);
        }

        // ------------------------------------------------------------------ Shirt + Spread Collar + White Cuffs
        static Mesh BuildShirt(BoneRig rig, bool hiRes)
        {
            var b = new SkinnedBuilder();

            // 1. Crisp anatomical neck collar band + flat-angled spread collar flaps framing the Windsor tie knot!
            int seg = hiRes ? 28 : 16;
            var collarProf = new (float y, float rx, float rz, float cz)[]
            {
                (1.462f, 0.070f, 0.070f, -0.024f),
                (1.498f, 0.064f, 0.064f, -0.022f),
                (1.524f, 0.062f, 0.062f, -0.020f),
            };
            var cRows = new int[collarProf.Length, seg];
            for (int i = 0; i < collarProf.Length; i++)
            {
                var cp = collarProf[i];
                for (int j = 0; j < seg; j++)
                {
                    float th = Mathf.PI * 2f * j / seg;
                    Vector3 wp = new Vector3(cp.rx * Mathf.Sin(th), cp.y, cp.cz + cp.rz * Mathf.Cos(th));
                    cRows[i, j] = b.V(wp, rig.BlendY(cp.y, new[] { (1.46f, "Spine2"), (1.515f, "Neck") }),
                        new Vector2((float)j / seg, (float)i / 2f));
                }
            }
            for (int i = 0; i < collarProf.Length - 1; i++)
                for (int j = 0; j < seg; j++)
                {
                    int j1 = (j + 1) % seg;
                    int a = cRows[i, j], c0 = cRows[i, j1], c1 = cRows[i + 1, j1], d = cRows[i + 1, j];
                    Vector3 mid = (b.Verts[a] + b.Verts[c0] + b.Verts[c1] + b.Verts[d]) * 0.25f;
                    b.Quad(a, c0, c1, d, mid - new Vector3(0f, mid.y, -0.022f));
                }

            // Crisp flat-angled spread shirt collar flaps framing the red Windsor tie knot cleanly (no blocky ridges!)
            for (int s = -1; s <= 1; s += 2)
            {
                var wing = new Vector3[3, 4];
                var nrm = new Vector3[3, 4];
                for (int c = 0; c < 4; c++)
                {
                    float u = c / 3f; // 0 = front corner next to tie knot, 1 = side of collar under coat
                    float ang = s * Mathf.Lerp(0.24f, 0.96f, u);
                    // Smooth collar roll hugging the neckband cleanly
                    Vector3 top = new Vector3(0.064f * Mathf.Sin(ang), Mathf.Lerp(1.512f, 1.506f, u), -0.020f + 0.066f * Mathf.Cos(ang));
                    // Flat smooth shirt collar blade sloping cleanly onto upper shirt front
                    Vector3 midP = TorsoPoint(Mathf.Lerp(1.488f, 1.494f, u), ang * 1.05f, -0.008f);
                    // Crisp pointed dress-shirt collar tip resting flush over shirt chest beside tie knot!
                    Vector3 bot = TorsoPoint(Mathf.Lerp(1.454f, 1.476f, u), s * Mathf.Lerp(0.36f, 0.88f, u), -0.005f);
                    wing[0, c] = top; wing[1, c] = midP; wing[2, c] = bot;
                    Vector3 outN = new Vector3(Mathf.Sin(ang) * 0.5f, 0.25f, Mathf.Cos(ang)).normalized;
                    nrm[0, c] = outN; nrm[1, c] = outN; nrm[2, c] = outN;
                }
                b.SolidGrid(wing, p => rig.BlendY(p.y, new[] { (1.45f, "Spine2"), (1.515f, "Neck") }), 0.0035f, nrm);
            }

            // 2. Crisp white dress-shirt chest V-panel (behind red tie & inside waistcoat V-opening)
            int sR = 5, sC = 7;
            var chest = new Vector3[sR, sC];
            var chestN = new Vector3[sR, sC];
            for (int r = 0; r < sR; r++)
            {
                float v = (float)r / (sR - 1); // 0 = top (1.495) .. 1 = bottom (1.23)
                float y = Mathf.Lerp(1.495f, 1.230f, v);
                float halfAng = Mathf.Lerp(0.68f, 0.44f, v);
                for (int c = 0; c < sC; c++)
                {
                    float u = (float)c / (sC - 1) * 2f - 1f;
                    float ang = u * halfAng;
                    chest[r, c] = TorsoPoint(y, ang, -0.0085f); // cleanly recessed inside waistcoat, clear of collar seam!
                    chestN[r, c] = new Vector3(Mathf.Sin(ang), 0.10f, Mathf.Cos(ang)).normalized;
                }
            }
            b.SolidGrid(chest, rig.Torso, 0.006f, chestN);

            // 3. Crisp white dress-shirt wrist cuffs peeking cleanly past maroon cuffs onto gloved hands!
            for (int s = -1; s <= 1; s += 2)
            {
                bool isLeft = s < 0;
                var cuffPts = new List<Vector3>
                {
                    new Vector3(s * 0.642f, 1.4331f, -0.0525f),
                    new Vector3(s * 0.672f, 1.4331f, -0.0525f),
                    new Vector3(s * 0.692f, 1.4331f, -0.0525f),
                };
                var cuffR = new List<float> { 0.0365f, 0.0352f, 0.0325f };
                b.Tube(cuffPts, cuffR, p => rig.Sleeve(p, isLeft), seg: hiRes ? 18 : 12);
            }

            return SaveMeshAsset(b.BuildMesh(hiRes ? "BaronShirt_LOD0" : "BaronShirt_LOD1", rig.Bindposes),
                hiRes ? "BaronShirt_LOD0" : "BaronShirt_LOD1");
        }

        // ------------------------------------------------------------------ Voluminous Bright-Red Silk Necktie
        static Mesh BuildTie(BoneRig rig, bool hiRes)
        {
            var b = new SkinnedBuilder();

            // 1. Sculpted dimpled Windsor knot nestled snugly between the white spread collar points!
            int kR = 4, kC = 5;
            var knot = new Vector3[kR, kC];
            var knotN = new Vector3[kR, kC];
            float[] ky = { 1.494f, 1.482f, 1.468f, 1.454f };
            float[] kw = { 0.0205f, 0.0190f, 0.0155f, 0.0125f };
            for (int r = 0; r < kR; r++)
                for (int c = 0; c < kC; c++)
                {
                    float u = (float)c / (kC - 1) * 2f - 1f;
                    Vector3 baseP = TorsoPoint(ky[r], 0f, -0.002f);
                    float pillow = 0.010f * (1f - u * u) - (r == 2 ? 0.0025f * (1f - u * u) : 0f);
                    knot[r, c] = new Vector3(u * kw[r], ky[r], baseP.z + pillow);
                    knotN[r, c] = new Vector3(u * 0.35f, 0.1f, 1f).normalized;
                }
            b.SolidGrid(knot, p => rig.BlendY(p.y, new[] { (1.45f, "Spine2"), (1.50f, "Neck") }), 0.012f, knotN);

            // 2. Flowing tailored silk tie blade (seamless under knot, full silk drape tucking INTO waistcoat V-neck!)
            int tR = hiRes ? 9 : 5, tC = 5;
            var blade = new Vector3[tR, tC];
            var bladeN = new Vector3[tR, tC];
            for (int r = 0; r < tR; r++)
            {
                float v = (float)r / (tR - 1); // 0 = inside bottom of knot (1.468) .. 1 = tucked into waistcoat (1.235)
                float y = Mathf.Lerp(1.468f, 1.235f, v);
                float halfW = Mathf.Lerp(0.0125f, 0.0265f, Mathf.Sin(Mathf.Min(1f, v * 1.15f) * Mathf.PI * 0.5f));
                if (v > 0.85f) halfW *= Mathf.Lerp(1f, 0.72f, (v - 0.85f) / 0.15f);
                float radExtra = v < 0.72f ? -0.0045f : Mathf.Lerp(-0.0045f, -0.0135f, (v - 0.72f) / 0.28f);
                for (int c = 0; c < tC; c++)
                {
                    float u = (float)c / (tC - 1) * 2f - 1f;
                    CoatTorsoSection(y, out float rx, out float rz, out float cz);
                    float ang = (u * halfW) / Mathf.Max(rx, 0.05f);
                    Vector3 baseP = TorsoPoint(y, ang, radExtra);
                    float dimple = (1f - u * u) * (0.0055f - 0.0035f * Mathf.Exp(-v * 7f));
                    baseP.z += dimple;
                    blade[r, c] = baseP;
                    bladeN[r, c] = new Vector3(u * 0.25f, 0.05f, 1f).normalized;
                }
            }
            b.SolidGrid(blade, rig.Torso, 0.0055f, bladeN);

            return SaveMeshAsset(b.BuildMesh(hiRes ? "BaronTie_LOD0" : "BaronTie_LOD1", rig.Bindposes),
                hiRes ? "BaronTie_LOD0" : "BaronTie_LOD1");
        }

        // ------------------------------------------------------------------ Fitted Baron Cream Waistcoat (NOT a coffin!)
        static Mesh BuildWaistcoat(BoneRig rig, bool hiRes)
        {
            var b = new SkinnedBuilder();

            // Two sculpted tailored waistcoat fronts (Left & Right) meeting at a clean center placket seam
            // with a crisp deep V-neck above y=1.265 and classic twin angled bottom vest points at y=0.995!
            int rows = hiRes ? 12 : 7;
            int cols = hiRes ? 8 : 5;

            for (int s = -1; s <= 1; s += 2)
            {
                var grid = new Vector3[rows, cols];
                var nrm = new Vector3[rows, cols];
                for (int r = 0; r < rows; r++)
                {
                    float v = (float)r / (rows - 1); // 0 = top shoulder/collar .. 1 = angled bottom vest hem
                    for (int c = 0; c < cols; c++)
                    {
                        float u = (float)c / (cols - 1); // 0 = inner front edge (V-neck / center placket), 1 = outer side tucked inside coat
                        // Inner edge height runs from V-point (1.268) down to bottom notch (1.032)
                        // Outer side runs from upper shoulder/chest (1.448) down to side waist (1.038)
                        float topY = Mathf.Lerp(1.268f, 1.448f, Mathf.Pow(u, 0.85f));
                        // Classic symmetric twin angled gentleman waistcoat points: crisp inverted V notch at u=0 (1.036),
                        // dipping cleanly to sharp vest points at u=0.28 (1.004), sweeping smoothly to u=1 (1.044)
                        float botY = u < 0.28f
                            ? Mathf.Lerp(1.036f, 1.004f, u / 0.28f)
                            : Mathf.Lerp(1.004f, 1.044f, (u - 0.28f) / 0.72f);

                        float y = Mathf.Lerp(topY, botY, v);

                        // Inner edge angle: crisp V-opening above y=1.268; clean symmetric center button line below
                        float innerAng;
                        if (y > 1.268f)
                        {
                            float tv = Mathf.Clamp01((y - 1.268f) / 0.180f);
                            innerAng = s * Mathf.Lerp(0.002f, 0.44f, tv);
                        }
                        else
                        {
                            innerAng = s * 0.001f;
                        }
                        float outerAng = s * 0.88f; // tucks generously INSIDE the open maroon tailcoat!
                        float ang = Mathf.Lerp(innerAng, outerAng, u);

                        float placketRaise = (y <= 1.270f && u < 0.16f && s > 0) ? 0.0018f * (1f - u / 0.16f) : 0f;
                        Vector3 p = TorsoPoint(y, ang, -0.0050f + placketRaise);
                        grid[r, c] = p;
                        nrm[r, c] = new Vector3(Mathf.Sin(ang), 0.04f, Mathf.Cos(ang)).normalized;
                    }
                }
                b.SolidGrid(grid, rig.Torso, 0.0055f, nrm);
            }

            return SaveMeshAsset(b.BuildMesh(hiRes ? "BaronWaistcoat_LOD0" : "BaronWaistcoat_LOD1", rig.Bindposes),
                hiRes ? "BaronWaistcoat_LOD0" : "BaronWaistcoat_LOD1");
        }

        // ------------------------------------------------------------------ Bespoke Open Tailcoat + Sleeves + Tails
        static Mesh BuildTailcoat(BoneRig rig, int lod)
        {
            var b = new SkinnedBuilder();
            bool hiRes = lod == 0;

            // --- 1. OPEN-FRONT ATHLETIC V-TAPERED TAILCOAT SHELL (WITH REAL INNER FACING THICKNESS!) ---
            float[] ys = lod == 0
                ? new[] { 1.505f, 1.472f, 1.430f, 1.380f, 1.320f, 1.255f, 1.190f, 1.135f, 1.075f, 1.015f, 0.960f }
                : new[] { 1.505f, 1.440f, 1.350f, 1.240f, 1.135f, 1.035f, 0.960f };
            int arcSegs = lod == 0 ? 34 : (lod == 1 ? 22 : 14);

            var grid = new Vector3[ys.Length, arcSegs + 1];
            var nrm = new Vector3[ys.Length, arcSegs + 1];
            for (int r = 0; r < ys.Length; r++)
            {
                float y = ys[r];
                float openA = CoatOpenAngle(y);
                // Sweep from RIGHT front edge (+openA) around right side (+PI/2), across back (+PI), around left side (3PI/2), to LEFT front edge (2PI - openA)
                float startA = openA;
                float endA = Mathf.PI * 2f - openA;
                for (int c = 0; c <= arcSegs; c++)
                {
                    float u = (float)c / arcSegs;
                    float ang = Mathf.Lerp(startA, endA, u);
                    // Subtle structured shoulder lift on upper outer corners for sharp bespoke silhouette
                    float shLift = (y > 1.40f && y < 1.48f) ? 0.008f * Mathf.Pow(Mathf.Abs(Mathf.Sin(ang)), 3f) : 0f;
                    Vector3 p = TorsoPoint(y, ang, 0.002f + shLift);
                    grid[r, c] = p;
                    nrm[r, c] = new Vector3(Mathf.Sin(ang), y > 1.46f ? 0.35f : 0f, Mathf.Cos(ang)).normalized;
                }
            }
            // Solid 9mm tailored coat cloth with crisp rolled front opening edge!
            b.SolidGrid(grid, rig.Torso, 0.009f, nrm);

            // --- 2. FLOWING TWIN BACK COAT-TAILS WITH CRISP CENTER BACK VENT ---
            int tR = hiRes ? 7 : 4, tC = hiRes ? 6 : 4;
            for (int s = -1; s <= 1; s += 2)
            {
                var tail = new Vector3[tR, tC];
                var tNrm = new Vector3[tR, tC];
                for (int r = 0; r < tR; r++)
                {
                    float v = (float)r / (tR - 1); // 0 = waist join (y=1.01) .. 1 = graceful rounded tail hem (y=0.61)
                    float yBase = Mathf.Lerp(1.015f, 0.625f, v);
                    float flare = 0.022f * v * v; // gentle graceful flare as tails hang behind knees
                    for (int c = 0; c < tC; c++)
                    {
                        float u = (float)c / (tC - 1); // 0 = center vent edge, 1 = outer side curve
                        // Rounded classic tailcoat hem corner at the bottom
                        float hemRound = (v > 0.72f) ? 0.032f * Mathf.Pow((v - 0.72f) / 0.28f, 1.4f) * (u * u * 0.75f + (1f - u) * (1f - u) * 0.35f) : 0f;
                        float y = yBase + hemRound;
                        // Angle measured from straight back (PI): leaves crisp 1.4cm center vent gap between tails!
                        float ventGap = Mathf.Lerp(0.05f, 0.09f, v);
                        float outerSpan = Mathf.Lerp(1.18f, 0.78f, v);
                        float ang = Mathf.PI - s * Mathf.Lerp(ventGap, outerSpan, u);
                        CoatTorsoSection(Mathf.Max(y, 0.96f), out float rx, out float rz, out float cz);
                        float rX = rx * Mathf.Lerp(1.00f, 0.96f, v) + flare * 0.5f;
                        float rZ = rz + flare * 1.6f;
                        tail[r, c] = new Vector3(rX * Mathf.Sin(ang), y, cz + rZ * Mathf.Cos(ang));
                        tNrm[r, c] = new Vector3(Mathf.Sin(ang), -0.06f, Mathf.Cos(ang)).normalized;
                    }
                }
                b.SolidGrid(tail, p => rig.BlendY(p.y, new[] { (0.60f, "Hips"), (0.98f, "Hips"), (1.06f, "Spine") }), 0.008f, tNrm);
            }

            // --- 3. SEAMLESS STRUCTURED SHOULDER CAPS & TAILORED TAPERED SLEEVES (NO BALLOON TUBES, NO ARMPIT GAP!) ---
            int slSeg = lod == 0 ? 22 : (lod == 1 ? 14 : 10);
            for (int s = -1; s <= 1; s += 2)
            {
                bool isLeft = s < 0;
                string side = isLeft ? "Left" : "Right";

                // Seamless structured shoulder cap smoothly tucked into coat shoulder slope (ZERO step or bump!)
                b.Ellipsoid(new Vector3(s * 0.164f, 1.430f, -0.044f), new Vector3(0.066f, 0.052f, 0.057f),
                    Quaternion.identity,
                    rig.Mix(("Spine2", 0.46f), (side + "Shoulder", 0.32f), (side + "Arm", 0.22f)),
                    seg: hiRes ? 18 : 12, rings: hiRes ? 12 : 8);

                // Dense 13-ring tailored sleeve along Brian's exact arm bone axis (y=1.4331, z=-0.0525)
                // 7 rings clustered across elbow (0.39..0.53) for silky folding with zero skin poke-through!
                var slX = new[] { 0.158f, 0.215f, 0.280f, 0.345f, 0.400f, 0.432f, 0.464f, 0.496f, 0.530f, 0.575f, 0.620f, 0.656f, 0.666f };
                var slR = new[] { 0.058f, 0.056f, 0.053f, 0.050f, 0.049f, 0.050f, 0.051f, 0.049f, 0.046f, 0.044f, 0.042f, 0.042f, 0.041f };
                var pts = new List<Vector3>(slX.Length);
                var rads = new List<float>(slX.Length);
                for (int i = 0; i < slX.Length; i++)
                {
                    float zCenter = Mathf.Lerp(-0.042f, -0.0525f, Mathf.Clamp01((slX[i] - 0.16f) / 0.12f));
                    pts.Add(new Vector3(s * slX[i], 1.4331f, zCenter));
                    rads.Add(slR[i]);
                }
                b.Tube(pts, rads, p => rig.Sleeve(p, isLeft), seg: slSeg, capStart: true, capEnd: true);
            }

            return SaveMeshAsset(b.BuildMesh($"BaronCoat_LOD{lod}", rig.Bindposes), $"BaronCoat_LOD{lod}");
        }

        // ------------------------------------------------------------------ Sharp Notched/Peaked Lapels + Collar (Icon Silhouette!)
        static Mesh BuildLapels(BoneRig rig, bool hiRes)
        {
            var b = new SkinnedBuilder();

            // Wrap-around tailored coat back collar resting FLUSH over upper back & shoulders behind white shirt collar
            int colSeg = hiRes ? 22 : 12;
            var backCol = new Vector3[3, colSeg + 1];
            var backN = new Vector3[3, colSeg + 1];
            for (int c = 0; c <= colSeg; c++)
            {
                float u = (float)c / colSeg;
                float ang = Mathf.Lerp(0.52f, Mathf.PI * 2f - 0.52f, u);
                // Sinks generously into upper coat back & wraps tightly up behind shirt collar (zero side/back gap!)
                Vector3 bot = new Vector3(0.145f * Mathf.Sin(ang), 1.448f, -0.030f + 0.105f * Mathf.Cos(ang));
                Vector3 mid = new Vector3(0.088f * Mathf.Sin(ang), 1.490f, -0.024f + 0.078f * Mathf.Cos(ang));
                Vector3 top = new Vector3(0.070f * Mathf.Sin(ang), 1.515f, -0.022f + 0.070f * Mathf.Cos(ang));
                backCol[0, c] = top; backCol[1, c] = mid; backCol[2, c] = bot;
                Vector3 on = new Vector3(Mathf.Sin(ang), 0.28f, Mathf.Cos(ang)).normalized;
                backN[0, c] = on; backN[1, c] = on; backN[2, c] = on;
            }
            b.SolidGrid(backCol, p => rig.BlendY(p.y, new[] { (1.45f, "Spine2"), (1.515f, "Neck") }), 0.010f, backN);

            // Sculpted horizontal maroon breast welt pocket lip right under the left white pocket square!
            float[] wAng = { -0.80f, -0.92f, -1.04f, -1.18f };
            var welt = new Vector3[2, wAng.Length];
            var wNrm = new Vector3[2, wAng.Length];
            for (int c = 0; c < wAng.Length; c++)
            {
                float a = wAng[c];
                welt[0, c] = TorsoPoint(1.298f, a, 0.0105f);
                welt[1, c] = TorsoPoint(1.290f, a, 0.0095f);
                Vector3 on = new Vector3(Mathf.Sin(a), 0.10f, Mathf.Cos(a)).normalized;
                wNrm[0, c] = on; wNrm[1, c] = on;
            }
            b.SolidGrid(welt, rig.Torso, 0.005f, wNrm);

            // Sharp iconic notched/peaked lapels matching Retail_Baron_App_Icon_1024_rgba.png!
            // Each lapel follows the open coat roll-line on the inside, and steps out to a crisp
            // upper collar-notch -> sharp outer lapel peak -> tapered sweep to waist button line!
            for (int s = -1; s <= 1; s += 2)
            {
                // (y, innerAng, outerAng, liftExtra) — crisp classic Baron notched-peaked lapel silhouette!
                var stops = new (float y, float inA, float outA, float extra)[]
                {
                    (1.495f, 0.42f, 0.54f, 0.005f), // collar roll at neck
                    (1.448f, 0.48f, 0.69f, 0.006f), // upper collar leaf
                    (1.415f, 0.51f, 0.59f, 0.006f), // CRISP NOTCH INDENT!
                    (1.376f, 0.53f, 0.86f, 0.009f), // SHARP DAPPER LAPEL PEAK!
                    (1.310f, 0.51f, 0.77f, 0.008f), // broad chest lapel face (holds crowned cart pin on left!)
                    (1.225f, 0.48f, 0.64f, 0.007f), // graceful taper toward waist
                    (1.138f, 0.46f, 0.53f, 0.006f), // merges cleanly into front cutaway edge at waist!
                };
                int cols = 4;
                var lap = new Vector3[stops.Length, cols];
                var lNrm = new Vector3[stops.Length, cols];
                for (int r = 0; r < stops.Length; r++)
                {
                    var st = stops[r];
                    for (int c = 0; c < cols; c++)
                    {
                        float u = (float)c / (cols - 1);
                        float ang = s * Mathf.Lerp(st.inA, st.outA, u);
                        // Slight folded cushion fullness in mid-lapel
                        float cushion = 0.0025f * Mathf.Sin(u * Mathf.PI);
                        lap[r, c] = TorsoPoint(st.y, ang, st.extra + cushion);
                        lNrm[r, c] = new Vector3(Mathf.Sin(ang), 0.08f, Mathf.Cos(ang)).normalized;
                    }
                }
                b.SolidGrid(lap, rig.Torso, 0.0065f, lNrm);
            }

            return SaveMeshAsset(b.BuildMesh(hiRes ? "BaronLapels_LOD0" : "BaronLapels_LOD1", rig.Bindposes),
                hiRes ? "BaronLapels_LOD0" : "BaronLapels_LOD1");
        }

        // ------------------------------------------------------------------ Continuous Fine Gold Piping, Buttons, Watch Chain & Crowned Cart Pin!
        static Mesh BuildGoldTrim(BoneRig rig, bool hiRes)
        {
            var b = new SkinnedBuilder();
            int pSeg = hiRes ? 10 : 6;
            const float pipeR = 0.0038f; // refined sleek gold satin piping (replaces bulky floating bars!)

            // --- 1. ONE CONTINUOUS UNBROKEN GOLD PIPING: COLLAR -> NOTCH -> LAPEL PEAK -> WAIST -> CUTAWAY HEM ---
            for (int s = -1; s <= 1; s += 2)
            {
                var lapelEdge = new List<Vector3>
                {
                    TorsoPoint(1.500f, s * 0.56f, 0.008f),
                    TorsoPoint(1.450f, s * 0.70f, 0.009f),
                    TorsoPoint(1.415f, s * 0.60f, 0.009f), // crisp notch corner!
                    TorsoPoint(1.376f, s * 0.87f, 0.012f), // sharp outer lapel peak!
                    TorsoPoint(1.310f, s * 0.78f, 0.011f),
                    TorsoPoint(1.225f, s * 0.65f, 0.010f),
                    TorsoPoint(1.138f, s * 0.50f, 0.008f), // smoothly merges into front cutaway roll!
                    TorsoPoint(1.072f, s * 0.56f, 0.006f),
                    TorsoPoint(1.012f, s * 0.76f, 0.005f),
                    TorsoPoint(0.958f, s * 1.18f, 0.005f),
                };
                var pipeRads = new List<float>(lapelEdge.Count);
                for (int i = 0; i < lapelEdge.Count; i++) pipeRads.Add(pipeR);
                b.Tube(lapelEdge, pipeRads, rig.Torso, seg: pSeg);

                // Tailcoat back hem gold piping
                var tailHem = new List<Vector3>();
                for (int k = 0; k <= 6; k++)
                {
                    float u = k / 6f;
                    float ang = Mathf.PI - s * Mathf.Lerp(0.09f, 0.78f, u);
                    float y = 0.628f + 0.030f * (u * u * 0.75f + (1f - u) * (1f - u) * 0.35f);
                    CoatTorsoSection(0.96f, out float rx, out float rz, out float cz);
                    tailHem.Add(new Vector3((rx * 0.96f + 0.014f) * Mathf.Sin(ang), y, cz + (rz + 0.039f) * Mathf.Cos(ang)));
                }
                b.Tube(tailHem, new[] { pipeR, pipeR, pipeR, pipeR, pipeR, pipeR, pipeR },
                    p => rig.One("Hips"), seg: pSeg);

                // Sleeve wrist gold cuff band + 2 crisp small gold cuff buttons (matches main menu icon!)
                bool isLeft = s < 0;
                Vector3 cuffC = new Vector3(s * 0.648f, 1.4331f, -0.0525f);
                Quaternion cuffRot = Quaternion.Euler(0f, 90f, 0f);
                b.Torus(cuffC, 0.0422f, 0.0036f, cuffRot, p => rig.Sleeve(p, isLeft), seg: hiRes ? 22 : 12, mseg: 6);
                for (int bi = 0; bi < 2; bi++)
                {
                    Vector3 bp = new Vector3(s * (0.614f + bi * 0.022f), 1.4331f, -0.0525f - 0.043f);
                    b.Ellipsoid(bp, new Vector3(0.0062f, 0.0062f, 0.0042f), Quaternion.identity,
                        rig.Sleeve(bp, isLeft), seg: 10, rings: 6);
                }
            }

            // Back neck collar gold piping edge seated FLUSH on top rim of maroon coat collar
            var backNeck = new List<Vector3>();
            for (int k = 0; k <= 12; k++)
            {
                float u = k / 12f;
                float ang = Mathf.Lerp(0.54f, Mathf.PI * 2f - 0.54f, u);
                backNeck.Add(new Vector3(0.072f * Mathf.Sin(ang), 1.515f, -0.022f + 0.072f * Mathf.Cos(ang)));
            }
            var bnRads = new List<float>(backNeck.Count);
            for (int i = 0; i < backNeck.Count; i++) bnRads.Add(pipeR * 0.85f);
            b.Tube(backNeck, bnRads, p => rig.BlendY(p.y, new[] { (1.46f, "Spine2"), (1.515f, "Neck") }), seg: pSeg);

            // --- 2. THREE NEAT SMALL WAISTCOAT GOLD BUTTONS (ALIGNED DOWN CENTER PLACKET!) ---
            foreach (float by in new[] { 1.225f, 1.155f, 1.088f })
            {
                Vector3 bp = TorsoPoint(by, 0.0f, -0.0015f);
                b.Ellipsoid(bp, new Vector3(0.0075f, 0.0075f, 0.0045f), Quaternion.identity, rig.Torso(bp), 12, 8);
            }

            // --- 3. DELICATE DRAPED GOLD POCKET-WATCH CHAIN ACROSS LOWER WAISTCOAT ---
            var wcPts = new List<Vector3>();
            int wcN = hiRes ? 13 : 7;
            for (int k = 0; k < wcN; k++)
            {
                float u = (float)k / (wcN - 1);
                float ang = Mathf.Lerp(0.0f, -0.45f, u); // center button -> his left waistcoat pocket
                float y = Mathf.Lerp(1.152f, 1.124f, u) - 0.020f * Mathf.Sin(u * Mathf.PI);
                wcPts.Add(TorsoPoint(y, ang, -0.0010f));
            }
            var wcR = new List<float>(wcN);
            for (int k = 0; k < wcN; k++) wcR.Add(0.0026f);
            b.Tube(wcPts, wcR, rig.Torso, seg: 6, fluteAmp: 0.16f, fluteCount: 2);

            // --- 4. CRISP UPRIGHT 3D CROWNED SHOPPING-CART LAPEL PIN ON BARON'S LEFT LAPEL! ---
            // Mounted flush, upright, and cleanly readable on left lapel (-X side, matching main menu icon!)
            float pinY = 1.340f;
            float pinAng = -0.66f; // solidly centered on left lapel face!
            Vector3 pinCenter = TorsoPoint(pinY, pinAng, 0.0125f);
            Quaternion pinRot = Quaternion.Euler(-4f, pinAng * Mathf.Rad2Deg, 0f);
            var pinW = rig.Torso(pinCenter);
            Func<Vector3, BoneWeight> pinFn = _ => pinW;
            Vector3 P(float lx, float ly, float lz = 0f) => pinCenter + pinRot * new Vector3(lx, ly, lz);

            const float cr = 0.0018f; // crisp miniature gold wire gauge
            // Tapered shopping-cart basket outline (handle on right/inner side, basket angling smoothly left)
            b.Tube(new[] {
                P( 0.018f,  0.009f), P( 0.012f,  0.006f), // angled push handle
                P( 0.009f, -0.009f), P(-0.014f, -0.009f), // bottom rail
                P(-0.018f,  0.005f), P( 0.012f,  0.006f), // front & top rim closed
            }, new[] { cr, cr, cr, cr, cr, cr }, pinFn, seg: 6);
            // Mid horizontal bar + 2 crisp vertical basket struts
            b.Tube(new[] { P(-0.016f, -0.002f), P(0.010f, -0.002f) }, new[] { cr * 0.8f, cr * 0.8f }, pinFn, seg: 6);
            b.Tube(new[] { P(-0.006f, -0.009f), P(-0.008f, 0.005f) }, new[] { cr * 0.8f, cr * 0.8f }, pinFn, seg: 6);
            b.Tube(new[] { P( 0.002f, -0.009f), P( 0.002f, 0.006f) }, new[] { cr * 0.8f, cr * 0.8f }, pinFn, seg: 6);
            // Two neat miniature wheels
            b.Ellipsoid(P(-0.009f, -0.0135f), new Vector3(0.0032f, 0.0032f, 0.0024f), pinRot, pinW, 8, 6);
            b.Ellipsoid(P( 0.006f, -0.0135f), new Vector3(0.0032f, 0.0032f, 0.0024f), pinRot, pinW, 8, 6);
            // Royal 3-point Baron Crown perched right atop the shopping cart!
            b.Tube(new[] { P(-0.011f, 0.009f), P(0.008f, 0.009f) }, new[] { cr * 1.05f, cr * 1.05f }, pinFn, seg: 6);
            foreach (var (tx, ty) in new[] { (-0.010f, 0.0185f), (-0.0015f, 0.0215f), (0.007f, 0.0185f) })
            {
                b.Tube(new[] { P(tx * 0.85f, 0.009f), P(tx, ty) }, new[] { cr * 1.1f, cr * 0.55f }, pinFn, seg: 6);
                b.Ellipsoid(P(tx, ty + 0.0012f), new Vector3(0.0020f, 0.0020f, 0.0018f), pinRot, pinW, 6, 4);
            }

            // --- 5. FINE GOLD SIDE-SEAM STRIPE FLUSH ON SLIMMED DRESS TROUSERS ---
            for (int s = -1; s <= 1; s += 2)
            {
                bool isLeft = s < 0;
                // Matches exact legSec outer seam (|cx| + rx + 0.0005) from under coat cutaway down to ankle!
                var legStripe = new List<Vector3>
                {
                    new Vector3(s * 0.156f, 0.880f,  0.000f),
                    new Vector3(s * 0.166f, 0.720f, -0.003f),
                    new Vector3(s * 0.162f, 0.511f, -0.007f),
                    new Vector3(s * 0.158f, 0.320f, -0.017f),
                    new Vector3(s * 0.152f, 0.160f, -0.023f),
                    new Vector3(s * 0.150f, 0.116f, -0.024f),
                };
                b.Tube(legStripe, new[] { 0.0030f, 0.0032f, 0.0032f, 0.0032f, 0.0032f, 0.0030f },
                    p => rig.Leg(p, isLeft), seg: 6);
            }

            return SaveMeshAsset(b.BuildMesh(hiRes ? "BaronGold_LOD0" : "BaronGold_LOD1", rig.Bindposes),
                hiRes ? "BaronGold_LOD0" : "BaronGold_LOD1");
        }

        // ------------------------------------------------------------------ Horizontal Folded White Pocket Square (Icon Accurate!)
        static Mesh BuildPocketSquare(BoneRig rig, bool hiRes)
        {
            var b = new SkinnedBuilder();
            // Horizontal folded double-peak white linen pocket square on Baron's LEFT breast chest
            // Right outside/below the left lapel peak (matching Retail_Baron_App_Icon_1024_rgba.png!)
            float[] angs = { -0.82f, -0.92f, -1.00f, -1.08f, -1.17f };
            float[] peakY = { 1.298f, 1.318f, 1.307f, 1.315f, 1.298f }; // crisp iconic twin folded peaks!
            var sq = new Vector3[2, angs.Length];
            var nrm = new Vector3[2, angs.Length];
            for (int c = 0; c < angs.Length; c++)
            {
                float a = angs[c];
                sq[0, c] = TorsoPoint(peakY[c], a, 0.0072f);
                sq[1, c] = TorsoPoint(1.292f, a, 0.0058f);
                Vector3 on = new Vector3(Mathf.Sin(a), 0.15f, Mathf.Cos(a)).normalized;
                nrm[0, c] = on; nrm[1, c] = on;
            }
            b.SolidGrid(sq, rig.Torso, 0.0038f, nrm);

            return SaveMeshAsset(b.BuildMesh(hiRes ? "BaronPocketSquare_LOD0" : "BaronPocketSquare_LOD1", rig.Bindposes),
                hiRes ? "BaronPocketSquare_LOD0" : "BaronPocketSquare_LOD1");
        }

        // ------------------------------------------------------------------ Tailored Slim Dress Trousers
        static Mesh BuildPants(BoneRig rig, int lod)
        {
            var b = new SkinnedBuilder();
            int seg = lod == 0 ? 28 : (lod == 1 ? 18 : 12);

            // Tailored pelvis/seat block smoothly tucked cleanly INSIDE waistcoat & cutaway coat (no hip corners poking out!)
            var seat = new (float y, float rx, float rz, float cz)[]
            {
                (0.875f, 0.144f, 0.098f, 0.000f),
                (0.950f, 0.146f, 0.102f, 0.002f),
                (1.030f, 0.138f, 0.098f, 0.003f),
            };
            var sRows = new int[seat.Length, seg];
            for (int i = 0; i < seat.Length; i++)
                for (int j = 0; j < seg; j++)
                {
                    float th = Mathf.PI * 2f * j / seg;
                    Vector3 wp = new Vector3(seat[i].rx * Mathf.Sin(th), seat[i].y, seat[i].cz + seat[i].rz * Mathf.Cos(th));
                    sRows[i, j] = b.V(wp, rig.Torso(wp), new Vector2((float)j / seg, (float)i / 2f));
                }
            for (int i = 0; i < seat.Length - 1; i++)
                for (int j = 0; j < seg; j++)
                {
                    int j1 = (j + 1) % seg;
                    int a = sRows[i, j], c0 = sRows[i, j1], c1 = sRows[i + 1, j1], d = sRows[i + 1, j];
                    Vector3 mid = (b.Verts[a] + b.Verts[c0] + b.Verts[c1] + b.Verts[d]) * 0.25f;
                    b.Quad(a, c0, c1, d, mid - new Vector3(0f, mid.y, 0.002f));
                }

            // Slim-tailored dress trouser legs centered right on Brian's exact leg bones!
            // UpLeg (±0.098, 0.939, -0.001) -> Leg (±0.098, 0.511, -0.006) -> Foot (±0.098, 0.117, -0.027)
            for (int s = -1; s <= 1; s += 2)
            {
                bool isLeft = s < 0;
                var legSec = new (float y, float rx, float rz, float cx, float cz)[]
                {
                    (0.112f, 0.052f, 0.056f, s * 0.098f, -0.024f), // crisp trouser hem break over Oxford shoe
                    (0.160f, 0.054f, 0.057f, s * 0.098f, -0.023f),
                    (0.320f, 0.060f, 0.062f, s * 0.098f, -0.017f),
                    (0.511f, 0.064f, 0.066f, s * 0.098f, -0.007f), // knee
                    (0.720f, 0.072f, 0.076f, s * 0.094f, -0.003f), // thigh
                    (0.880f, 0.074f, 0.080f, s * 0.082f,  0.000f), // smooth hip blend (outer=0.156)
                    (0.975f, 0.066f, 0.074f, s * 0.068f,  0.002f), // tapers cleanly INSIDE seat/coat (outer=0.134!)
                };
                var lRows = new int[legSec.Length, seg];
                for (int i = 0; i < legSec.Length; i++)
                {
                    var ls = legSec[i];
                    for (int j = 0; j < seg; j++)
                    {
                        float th = Mathf.PI * 2f * j / seg;
                        // Subtle tailored front press-crease pinch along +Z (th=0)!
                        float crease = 0.0035f * Mathf.Pow(Mathf.Max(0f, Mathf.Cos(th)), 8f);
                        Vector3 wp = new Vector3(ls.cx + ls.rx * Mathf.Sin(th), ls.y, ls.cz + (ls.rz + crease) * Mathf.Cos(th));
                        lRows[i, j] = b.V(wp, rig.Leg(wp, isLeft), new Vector2((float)j / seg, (float)i / (legSec.Length - 1)));
                    }
                }
                for (int i = 0; i < legSec.Length - 1; i++)
                {
                    Vector3 cMid = new Vector3((legSec[i].cx + legSec[i + 1].cx) * 0.5f,
                        (legSec[i].y + legSec[i + 1].y) * 0.5f, (legSec[i].cz + legSec[i + 1].cz) * 0.5f);
                    for (int j = 0; j < seg; j++)
                    {
                        int j1 = (j + 1) % seg;
                        int a = lRows[i, j], c0 = lRows[i, j1], c1 = lRows[i + 1, j1], d = lRows[i + 1, j];
                        Vector3 mid = (b.Verts[a] + b.Verts[c0] + b.Verts[c1] + b.Verts[d]) * 0.25f;
                        b.Quad(a, c0, c1, d, mid - cMid);
                    }
                }
            }

            return SaveMeshAsset(b.BuildMesh($"BaronPants_LOD{lod}", rig.Bindposes), $"BaronPants_LOD{lod}");
        }

        // ------------------------------------------------------------------ Sleek Polished Oxford Dress Shoes + Socks
        static (Mesh shoes, Mesh socks) BuildShoesAndSocks(BoneRig rig, bool hiRes)
        {
            var sb = new SkinnedBuilder();
            var sockB = new SkinnedBuilder();

            for (int s = -1; s <= 1; s += 2)
            {
                bool isLeft = s < 0;
                string side = isLeft ? "Left" : "Right";
                var footW = rig.One(side + "Foot");
                Func<Vector3, BoneWeight> footFn = p =>
                    p.z > 0.11f ? rig.Mix((side + "Foot", 0.45f), (side + "ToeBase", 0.55f)) : footW;

                // Cream dress sock ankle collar
                sockB.Tube(new[] { new Vector3(s * 0.098f, 0.052f, -0.025f), new Vector3(s * 0.098f, 0.130f, -0.025f) },
                    new[] { 0.042f, 0.043f }, _ => footW, seg: hiRes ? 16 : 10);

                // Sleek sculpted Oxford dress shoe profile (almond dress toe, arch instep, neat heel!)
                // Runs from back heel (z=-0.080) -> ankle -> instep -> refined almond toe (z=+0.215)
                var shoeSec = new (float z, float cx, float cy, float rx, float ry)[]
                {
                    (-0.076f, s * 0.098f, 0.036f, 0.032f, 0.032f), // heel counter back
                    (-0.045f, s * 0.098f, 0.044f, 0.044f, 0.042f), // ankle collar
                    ( 0.015f, s * 0.105f, 0.048f, 0.047f, 0.044f), // instep arch
                    ( 0.085f, s * 0.114f, 0.036f, 0.048f, 0.033f), // vamp / ball of foot
                    ( 0.155f, s * 0.123f, 0.026f, 0.041f, 0.024f), // tapered toe box
                    ( 0.205f, s * 0.130f, 0.019f, 0.024f, 0.016f), // sleek almond toe tip
                };
                int seg = hiRes ? 20 : 12;
                var rows = new int[shoeSec.Length, seg];
                for (int i = 0; i < shoeSec.Length; i++)
                {
                    var sc = shoeSec[i];
                    for (int j = 0; j < seg; j++)
                    {
                        float th = Mathf.PI * 2f * j / seg;
                        float dy = sc.ry * Mathf.Sin(th);
                        // Flatten bottom sole cleanly at y = 0.002!
                        float y = Mathf.Max(0.002f, sc.cy + dy);
                        Vector3 wp = new Vector3(sc.cx + sc.rx * Mathf.Cos(th), y, sc.z);
                        rows[i, j] = sb.V(wp, footFn(wp), new Vector2((float)j / seg, (float)i / (shoeSec.Length - 1)));
                    }
                }
                for (int i = 0; i < shoeSec.Length - 1; i++)
                {
                    Vector3 cMid = new Vector3((shoeSec[i].cx + shoeSec[i + 1].cx) * 0.5f,
                        (shoeSec[i].cy + shoeSec[i + 1].cy) * 0.5f, (shoeSec[i].z + shoeSec[i + 1].z) * 0.5f);
                    for (int j = 0; j < seg; j++)
                    {
                        int j1 = (j + 1) % seg;
                        int a = rows[i, j], c0 = rows[i, j1], c1 = rows[i + 1, j1], d = rows[i + 1, j];
                        Vector3 mid = (sb.Verts[a] + sb.Verts[c0] + sb.Verts[c1] + sb.Verts[d]) * 0.25f;
                        sb.Quad(a, c0, c1, d, mid - cMid);
                    }
                }
                // Cap toe tip & heel back cleanly
                int backC = sb.V(new Vector3(s * 0.098f, 0.036f, -0.082f), footW);
                int frontC = sb.V(new Vector3(s * 0.132f, 0.017f, 0.214f), footFn(new Vector3(s * 0.132f, 0.017f, 0.214f)));
                for (int j = 0; j < seg; j++)
                {
                    int j1 = (j + 1) % seg;
                    sb.Tri(backC, rows[0, j], rows[0, j1], Vector3.back);
                    sb.Tri(frontC, rows[shoeSec.Length - 1, j], rows[shoeSec.Length - 1, j1], Vector3.forward);
                }
            }

            string suf = hiRes ? "LOD0" : "LOD1";
            return (
                SaveMeshAsset(sb.BuildMesh($"BaronShoes_{suf}", rig.Bindposes), $"BaronShoes_{suf}"),
                SaveMeshAsset(sockB.BuildMesh($"BaronSocks_{suf}", rig.Bindposes), $"BaronSocks_{suf}")
            );
        }

        // ------------------------------------------------------------------ Master Entry Point
        /// <summary>Transforms an instantiated Brian root into the complete 2.8.4 Icon-Faithful Baron Hero.</summary>
        public static void ApplyToBaronRoot(GameObject root, Material bodyMat, Material lashesMat)
        {
            root.transform.position = Vector3.zero;
            root.transform.rotation = Quaternion.identity;
            root.transform.localScale = Vector3.one;

            // Locate Brian's body LOD0/1/2 SMRs as bone/mesh templates before removing old 2.8.2 props
            SkinnedMeshRenderer body0 = null, body1 = null, body2 = null, lashes0 = null;
            var toRemove = new List<GameObject>();
            foreach (var smr in root.GetComponentsInChildren<SkinnedMeshRenderer>(true))
            {
                string n = smr.name;
                if (n == "Ch01_Body_LOD0") body0 = smr;
                else if (n == "Ch01_Body_LOD1") body1 = smr;
                else if (n == "Ch01_Body_LOD2") body2 = smr;
                else if (n.Contains("Eyelashes")) lashes0 = smr;
                else toRemove.Add(smr.gameObject); // strip ALL old crude 2.8.2 Baron* prop meshes!
            }
            foreach (var go in toRemove)
                UnityEngine.Object.DestroyImmediate(go);

            // Also strip any stray non-skinned prop GameObjects under head bone
            foreach (var tr in root.GetComponentsInChildren<Transform>(true))
                if (tr != null && tr.name == "BaronHairSweep")
                    UnityEngine.Object.DestroyImmediate(tr.gameObject);

            if (body0 == null)
            {
                Debug.LogError("[BaronHeroBuilder] Ch01_Body_LOD0 missing on Brian.fbx!");
                return;
            }

            // Build rig lookup from Brian's live T-pose skeleton BEFORE any proportional scale tweaks!
            var rig = new BoneRig(body0, root.transform);

            // 1. Clone & sculpt Brian's body LODs (warm smile + arm strip + real blink blendshapes!)
            var sculptedBody0 = SculptBodyMesh(body0, root.transform, "BaronBody_LOD0", addBlinkShapes: true);
            body0.sharedMesh = sculptedBody0;
            body0.sharedMaterial = bodyMat;
            body0.updateWhenOffscreen = true;
            if (body1 != null)
            {
                body1.sharedMesh = SculptBodyMesh(body1, root.transform, "BaronBody_LOD1", addBlinkShapes: true);
                body1.sharedMaterial = bodyMat;
                body1.updateWhenOffscreen = true;
            }
            if (body2 != null)
            {
                body2.sharedMesh = SculptBodyMesh(body2, root.transform, "BaronBody_LOD2", addBlinkShapes: false);
                body2.sharedMaterial = bodyMat;
                body2.updateWhenOffscreen = true;
            }
            if (lashes0 != null)
            {
                lashes0.sharedMaterial = lashesMat;
                lashes0.updateWhenOffscreen = true;
            }

            // Build head surface sampler directly from the LIVE BAKED T-pose sculpted face!
            var surf = new HeadSurfaceSampler(body0, root.transform);

            // 2. Hero materials (matched to main menu icon Retail_Baron_App_Icon_1024_rgba.png!)
            var matCoat    = GetOrCreatePropMat("PropCandyDeep");
            var matLapels  = GetOrCreatePropMat("PropLapels");
            var matHat     = GetOrCreatePropMat("PropHatFelt");
            var matGold    = GetOrCreatePropMat("PropGold");
            var matVest    = GetOrCreatePropMat("PropBrocade");
            var matShirt   = GetOrCreatePropMat("PropWhite");
            var matTie     = GetOrCreatePropMat("PropTie");
            var matHair    = GetOrCreatePropMat("PropHair");
            var matGlass   = GetOrCreatePropMat("PropGlass");
            var matPants   = GetOrCreatePropMat("PropPantsRed");
            var matShoes   = GetOrCreatePropMat("PropShoeLeather");
            var matSocks   = GetOrCreatePropMat("PropCream");

            // 3. Build & attach all 2.8.4 sculpted & tailored Baron Hero meshes (LOD0 + LOD1 + LOD2)
            AttachPart(root, "BaronHair_LOD0", BuildHairAndFacialHair(rig, surf, true), rig, matHair);
            AttachPart(root, "BaronHair_LOD1", BuildHairAndFacialHair(rig, surf, false), rig, matHair);

            var (hat0, band0) = BuildTopHat(rig, 0);
            var (hat1, band1) = BuildTopHat(rig, 1);
            var (hat2, _)     = BuildTopHat(rig, 2);
            AttachPart(root, "BaronHat_LOD0", hat0, rig, matHat);
            AttachPart(root, "BaronHat_LOD1", hat1, rig, matHat);
            AttachPart(root, "BaronHat_LOD2", hat2, rig, matHat);
            AttachPart(root, "BaronHatBand_LOD0", band0, rig, matGold);
            AttachPart(root, "BaronHatBand_LOD1", band1, rig, matGold);

            var (mono0, glass0) = BuildMonocle(rig, true);
            var (mono1, _)      = BuildMonocle(rig, false);
            AttachPart(root, "BaronMonocle_LOD0", mono0, rig, matGold);
            AttachPart(root, "BaronMonocle_LOD1", mono1, rig, matGold);
            AttachPart(root, "BaronMonocleGlass_LOD0", glass0, rig, matGlass);

            AttachPart(root, "BaronShirt_LOD0", BuildShirt(rig, true), rig, matShirt);
            AttachPart(root, "BaronShirt_LOD1", BuildShirt(rig, false), rig, matShirt);

            AttachPart(root, "BaronTie_LOD0", BuildTie(rig, true), rig, matTie);
            AttachPart(root, "BaronTie_LOD1", BuildTie(rig, false), rig, matTie);

            AttachPart(root, "BaronWaistcoat_LOD0", BuildWaistcoat(rig, true), rig, matVest);
            AttachPart(root, "BaronWaistcoat_LOD1", BuildWaistcoat(rig, false), rig, matVest);

            AttachPart(root, "BaronCoat_LOD0", BuildTailcoat(rig, 0), rig, matCoat);
            AttachPart(root, "BaronCoat_LOD1", BuildTailcoat(rig, 1), rig, matCoat);
            AttachPart(root, "BaronCoat_LOD2", BuildTailcoat(rig, 2), rig, matCoat);

            AttachPart(root, "BaronLapels_LOD0", BuildLapels(rig, true), rig, matLapels);
            AttachPart(root, "BaronLapels_LOD1", BuildLapels(rig, false), rig, matLapels);

            AttachPart(root, "BaronGold_LOD0", BuildGoldTrim(rig, true), rig, matGold);
            AttachPart(root, "BaronGold_LOD1", BuildGoldTrim(rig, false), rig, matGold);

            AttachPart(root, "BaronPocketSquare_LOD0", BuildPocketSquare(rig, true), rig, matShirt);
            AttachPart(root, "BaronPocketSquare_LOD1", BuildPocketSquare(rig, false), rig, matShirt);

            AttachPart(root, "BaronPants_LOD0", BuildPants(rig, 0), rig, matPants);
            AttachPart(root, "BaronPants_LOD1", BuildPants(rig, 1), rig, matPants);
            AttachPart(root, "BaronPants_LOD2", BuildPants(rig, 2), rig, matPants);

            var (shoes0, socks0) = BuildShoesAndSocks(rig, true);
            var (shoes1, socks1) = BuildShoesAndSocks(rig, false);
            AttachPart(root, "BaronShoes_LOD0", shoes0, rig, matShoes);
            AttachPart(root, "BaronShoes_LOD1", shoes1, rig, matShoes);
            AttachPart(root, "BaronSocks_LOD0", socks0, rig, matSocks);
            AttachPart(root, "BaronSocks_LOD1", socks1, rig, matSocks);

            // 4. Refined friendly hero proportions:
            //    - Subtle 1.05x Head scale (friendly icon readability, scales head/hair/hat/monocle/moustache in lockstep!)
            //    - Refined 0.82x LeftHand/RightHand scale (fixes M8 Review "oversized hands" cleanly around wrist pivot!)
            foreach (var tr in root.GetComponentsInChildren<Transform>(true))
            {
                if (tr.name == "mixamorig:Head")
                    tr.localScale = new Vector3(1.05f, 1.05f, 1.05f);
                else if (tr.name == "mixamorig:LeftHand" || tr.name == "mixamorig:RightHand")
                    tr.localScale = new Vector3(0.82f, 0.82f, 0.82f);
            }

            Debug.Log("[BaronHeroBuilder] 2.8.4 Icon-Faithful Baron Hero meshes built & attached!");
        }

        /// <summary>Fast batchmode entry point: reimports Baron 2048 textures and rebuilds ONLY Baron.prefab for rapid visual iteration.</summary>
        public static void RebuildBaronOnly()
        {
            foreach (var tex in new[] { "Baron_body.png", "Baron_body_normal.png", "Baron_body_mask.png" })
                AssetDatabase.ImportAsset("Assets/_Project/Characters/Cast282/Textures/" + tex, ImportAssetOptions.ForceUpdate);

            string fbxPath = CharacterPipeline.Cast282Folder + "/Brian.fbx";
            var model = AssetDatabase.LoadAssetAtPath<GameObject>(fbxPath);
            if (model == null) { Debug.LogError("[BaronHeroBuilder] missing " + fbxPath); return; }

            var root = (GameObject)PrefabUtility.InstantiatePrefab(model);
            root.name = "Baron";

            var avatarAsset = AssetDatabase.LoadAssetAtPath<Avatar>(CharacterPipeline.Cast282Folder + "/Avatars/Brian.asset");
            var controller = AssetDatabase.LoadAssetAtPath<RuntimeAnimatorController>(CharacterPipeline.ControllerPath);
            var animator = root.GetComponentInChildren<Animator>() ?? root.AddComponent<Animator>();
            animator.avatar = avatarAsset;
            animator.runtimeAnimatorController = controller;
            animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
            animator.applyRootMotion = false;
            if (root.GetComponent<CharacterLifeLayer>() == null) root.AddComponent<CharacterLifeLayer>();
            if (root.GetComponent<CharacterAnimatorDriver>() == null) root.AddComponent<CharacterAnimatorDriver>();

            var bodyMat = AssetDatabase.LoadAssetAtPath<Material>(CharacterPipeline.Cast282Folder + "/Materials/Baron_body.mat");
            var hairMat = AssetDatabase.LoadAssetAtPath<Material>(CharacterPipeline.Cast282Folder + "/Materials/Baron_hair.mat");
            var hairTex = AssetDatabase.LoadAssetAtPath<Texture2D>(
                CharacterPipeline.IncomingFolder + "/Textures/Mixamo/Brian_Ch01_hair_Diffuse.png");
            BaronHeroMaterials.ApplyBody(bodyMat);
            BaronHeroMaterials.ApplyLashes(hairMat, hairTex);

            ApplyToBaronRoot(root, bodyMat, hairMat);
            CharacterLodSetup.Apply(root);
            var report = CharacterLodSetup.Measure(root);

            string prefabPath = "Assets/_Project/Resources/Cast282/Baron.prefab";
            PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
            UnityEngine.Object.DestroyImmediate(root);
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log($"[BaronHeroBuilder] RebuildBaronOnly DONE: {report}");
        }
    }
}
