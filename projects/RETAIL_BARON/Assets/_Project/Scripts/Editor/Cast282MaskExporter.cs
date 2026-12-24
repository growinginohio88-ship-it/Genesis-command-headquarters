using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using UnityEditor;
using UnityEngine;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Exports garment-class UV polygon masks (toolchain/cast282_masks/<Name>_polys.json)
    /// directly from the imported Incoming/<Name>.fbx meshes so cast282_repaint.py can
    /// run without Blender. Matches cast282_blender.py's classify() and coordinate rules.
    /// </summary>
    public static class Cast282MaskExporter
    {
        static readonly string[] Cast = { "Brian", "Louise", "Martha", "Pete", "Megan", "Adam", "Sophie", "Remy", "Leonard" };

        static string Classify(string meshName)
        {
            string n = meshName.ToLowerInvariant();
            foreach (var key in new[] { "eyelash", "hair", "beard", "helmet", "vest", "collar", "socks", "eyes" })
                if (n.Contains(key)) return key;
            if (n.Contains("shirt") || n.Contains("suit") || n.Contains("hoodie") || n.Contains("sweater") || n.Contains("tops") || n.Contains("cloth"))
                return "top";
            if (n.Contains("pants") || n.Contains("bottoms")) return "bottom";
            if (n.Contains("sneaker") || n.Contains("heels") || n.Contains("boots") || n.Contains("shoes")) return "shoes";
            return "body";
        }

        public static void ExportAll()
        {
            string projRoot = Path.GetFullPath(Path.Combine(Application.dataPath, ".."));
            string maskDir = Path.GetFullPath(Path.Combine(projRoot, "..", "toolchain", "cast282_masks"));
            Directory.CreateDirectory(maskDir);

            string[] classes = {
                "body", "top", "bottom", "shoes", "vest", "helmet", "collar",
                "socks", "front", "apron", "trim", "hands", "cheeks", "lips",
                "brows", "eyes", "skin", "arms"
            };

            foreach (var name in Cast)
            {
                string fbxPath = $"Assets/_Project/Characters/Incoming/{name}.fbx";
                var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(fbxPath);
                if (prefab == null) { Debug.LogError("[MaskExporter] Missing " + fbxPath); continue; }
                var inst = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
                inst.transform.position = Vector3.zero;
                inst.transform.rotation = Quaternion.identity;
                inst.transform.localScale = Vector3.one;

                var polys = new Dictionary<string, List<float[]>>();
                foreach (var c in classes) polys[c] = new List<float[]>();

                foreach (var smr in inst.GetComponentsInChildren<SkinnedMeshRenderer>(true))
                {
                    string cls = Classify(smr.name);
                    if (!polys.ContainsKey(cls)) continue;
                    // For Brian, cast282_blender drops bottom/top/shoes before rasterize_masks
                    if (name == "Brian" && (cls == "bottom" || cls == "top" || cls == "shoes")) continue;

                    var baked = new Mesh();
                    smr.BakeMesh(baked, true);
                    var verts = baked.vertices;
                    var uvs = baked.uv;
                    var tris = baked.triangles;
                    var l2w = smr.transform.localToWorldMatrix;

                    if (uvs != null && uvs.Length == verts.Length)
                    {
                        for (int i = 0; i < tris.Length; i += 3)
                        {
                            int a = tris[i], b = tris[i + 1], c = tris[i + 2];
                            Vector3 wa = l2w.MultiplyPoint3x4(verts[a]);
                            Vector3 wb = l2w.MultiplyPoint3x4(verts[b]);
                            Vector3 wc = l2w.MultiplyPoint3x4(verts[c]);
                            Vector3 uCen = (wa + wb + wc) / 3f;
                            // Unity Y-up, faces +Z -> Blender Z-up, faces -Y
                            float bx = -uCen.x;
                            float by = -uCen.z;
                            float bz = uCen.y;

                            var triUv = new float[] { uvs[a].x, uvs[a].y, uvs[b].x, uvs[b].y, uvs[c].x, uvs[c].y };
                            string use = cls;
                            if (name == "Sophie" && cls == "top")
                                use = bz > 0.98f ? "top" : "bottom";
                            polys[use].Add(triUv);

                            if (cls == "body")
                            {
                                if (Mathf.Abs(bx) > 0.675f && bz > 1.30f) polys["hands"].Add(triUv);
                                if (Mathf.Abs(bx) > 0.20f && Mathf.Abs(bx) < 0.675f && bz > 1.30f) polys["arms"].Add(triUv);
                                if (by < -0.085f && bz > 1.575f && bz < 1.645f && Mathf.Abs(bx) > 0.030f && Mathf.Abs(bx) < 0.080f) polys["cheeks"].Add(triUv);
                                if (by < -0.105f && bz > 1.560f && bz < 1.592f && Mathf.Abs(bx) < 0.032f) polys["lips"].Add(triUv);
                                if (by < -0.095f && bz > 1.664f && bz < 1.692f && Mathf.Abs(bx) > 0.008f && Mathf.Abs(bx) < 0.068f) polys["brows"].Add(triUv);
                                if (by < -0.100f && bz > 1.632f && bz < 1.662f && Mathf.Abs(bx) > 0.010f && Mathf.Abs(bx) < 0.060f) polys["eyes"].Add(triUv);
                                if (bz > 1.50f) polys["skin"].Add(triUv);
                            }
                            if (use == "top" && by < -0.07f)
                            {
                                if (bz > 0.90f && bz < 1.45f)
                                {
                                    if (Mathf.Abs(bx) < 0.085f) polys["front"].Add(triUv);
                                    else if (Mathf.Abs(bx) < 0.11f) polys["trim"].Add(triUv);
                                }
                                if (Mathf.Abs(bx) < 0.145f && bz > 0.74f && bz < 1.20f) polys["apron"].Add(triUv);
                            }
                        }
                    }
                    UnityEngine.Object.DestroyImmediate(baked);
                }

                // Write JSON
                var sb = new StringBuilder(256 * 1024);
                sb.Append('{');
                bool firstKey = true;
                var inv = CultureInfo.InvariantCulture;
                foreach (var kv in polys)
                {
                    if (!firstKey) sb.Append(',');
                    firstKey = false;
                    sb.Append('"').Append(kv.Key).Append("\":[");
                    for (int i = 0; i < kv.Value.Count; i++)
                    {
                        if (i > 0) sb.Append(',');
                        var t = kv.Value[i];
                        sb.Append("[[")
                          .Append(t[0].ToString("F4", inv)).Append(',').Append(t[1].ToString("F4", inv)).Append("],[")
                          .Append(t[2].ToString("F4", inv)).Append(',').Append(t[3].ToString("F4", inv)).Append("],[")
                          .Append(t[4].ToString("F4", inv)).Append(',').Append(t[5].ToString("F4", inv)).Append("]]");
                    }
                    sb.Append(']');
                }
                sb.Append('}');
                string outFile = Path.Combine(maskDir, name + "_polys.json");
                File.WriteAllText(outFile, sb.ToString());
                Debug.Log($"[MaskExporter] Wrote {outFile} (body={polys["body"].Count}, top={polys["top"].Count}, skin={polys["skin"].Count}, cheeks={polys["cheeks"].Count})");
                UnityEngine.Object.DestroyImmediate(inst);
            }
            Debug.Log("[MaskExporter] ALL DONE");
        }
    }
}
