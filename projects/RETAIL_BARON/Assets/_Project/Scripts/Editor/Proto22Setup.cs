using System;
using System.Collections.Generic;
using System.IO;
using System.Text.RegularExpressions;
using RetailBaron.Data;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEditor;
using UnityEditor.U2D;
using UnityEngine;
using UnityEngine.U2D;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Prototype 2.2 setup (2026-12-19) — the Refinement (GPT work order RB-A02..A06):
    /// - RB-A04: genuine side + back view art for all 15 characters, sliced with the
    ///   same group rects/pivots as the front art (pivots solved in front-figure
    ///   space by proto22-staging/process22.py, carried in views.json), imported
    ///   with the house POT-pad + ASTC discipline and wired into every puppet
    ///   prefab's SliceStacks (sprFront/sprSide/sprBack + far-leg flag).
    /// - RB-A02: the softened warm floor texture; RB-A03: illustrated product
    ///   thumbnails + shelf unit prefabs; RB-A05: dock medallion icons;
    ///   RB-A06: sidewalk/grass textures + carpet/hedge/lamp/neighbour sprites.
    /// - Fills the ArtCatalog 2.2 slots, pins URP Lit/Unlit alongside the stack
    ///   shader, sets v2.2 / versionCode 7. Idempotent.
    /// </summary>
    public static class Proto22Setup
    {
        const string Staging = "/home/hatch/workspace/retail-baron/proto22-staging/sprites";
        const string Dir = "Assets/_Project/Art/Proto2";
        const string PrefabDir = Dir + "/Prefabs";
        const string SubDir = Dir + "/Sub22";
        const string DataDir = "Assets/_Project/Data";

        static readonly string[] CharIds =
        {
            "baron_young", "baron_middle", "baron_elder", "baron_shopkeeper", "cashier",
            "shopper1", "shopper2", "shopper3", "shopper4", "shopper5",
            "shopper6", "shopper7", "shopper8", "shopper9", "shopper10",
        };

        static readonly string[] ProductIds =
        {
            "apples", "greens", "berries", "soda", "cereal", "pasta",
            "bread", "pastry", "cake", "honey", "nectar", "cheese",
            "headphones", "phone", "speaker", "tire", "battery", "oil",
            "seedlings", "tools", "blooms", "icecream", "frostpeas",
        };

        static readonly Dictionary<string, string> GroupToPart = new Dictionary<string, string>
        {
            { "Head", "head" }, { "Torso", "torso" }, { "ArmL", "armL" }, { "ArmR", "armR" },
            { "LegL", "thighL" }, { "LegR", "thighR" }, { "ShinL", "shinL" }, { "ShinR", "shinR" },
            { "LegBoth", "skirt" }, { "Legs", "legs" },
        };

        [MenuItem("Retail Baron/8. Prototype 2.2 setup (refinement, v2.2)")]
        public static void ApplyAll()
        {
            Directory.CreateDirectory(Path.Combine(Application.dataPath, "_Project/Art/Proto2/Sub22"));
            _pivots = LoadViewPivots();
            CopyAndImportViews();
            CopyAndImportAssets();
            AssetDatabase.Refresh();
            BuildAtlas();
            PatchPuppets();
            BuildProductUnits();
            FillCatalog();
            Branding();
            PinShaders();
            AssetDatabase.SaveAssets();
            Debug.Log("RB_P22_SETUP done");
        }

        // ------------------------------------------------------------------ helpers
        static int NextPot(int v) { int p = 1; while (p < v) p <<= 1; return p; }

        static Vector2Int PngSize(string path)
        {
            var b = File.ReadAllBytes(path);
            int w = (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19];
            int h = (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23];
            return new Vector2Int(w, h);
        }

        static readonly Dictionary<string, Vector2Int> ArtSizes = new Dictionary<string, Vector2Int>();
        static readonly HashSet<string> PaddedFiles = new HashSet<string>();
        static readonly List<string> SpriteFiles = new List<string>();

        /// <summary>Copies a staging PNG into the project, POT-padding (image pinned
        /// to the TOP of the canvas, exactly like the 2.0/2.1 runs) when needed.</summary>
        static void CopyPadded(string stagingFile, string destName)
        {
            string src = Path.Combine(Staging, stagingFile);
            if (!File.Exists(src)) { Debug.LogError("RB_P22 missing staging " + src); return; }
            var size = PngSize(src);
            ArtSizes[destName] = size;
            string dest = Path.Combine(Application.dataPath, "_Project/Art/Proto2", destName);
            int wp = NextPot(size.x), hp = NextPot(size.y);
            if (wp == size.x && hp == size.y)
            {
                File.Copy(src, dest, true);
                return;
            }
            var tex = new Texture2D(2, 2, TextureFormat.RGBA32, false);
            tex.LoadImage(File.ReadAllBytes(src));
            var canvas = new Texture2D(wp, hp, TextureFormat.RGBA32, false);
            canvas.SetPixels32(new Color32[wp * hp]);
            canvas.SetPixels(0, hp - size.y, size.x, size.y, tex.GetPixels());
            canvas.Apply();
            File.WriteAllBytes(dest, canvas.EncodeToPNG());
            UnityEngine.Object.DestroyImmediate(tex);
            UnityEngine.Object.DestroyImmediate(canvas);
            PaddedFiles.Add(destName);
        }

        static Vector2 PaddedPivot(string file, Vector2 pivot)
        {
            if (!PaddedFiles.Contains(file) || !ArtSizes.TryGetValue(file, out var a)) return pivot;
            int wp = NextPot(a.x), hp = NextPot(a.y);
            return new Vector2(pivot.x * a.x / wp, (1f - (float)a.y / hp) + pivot.y * a.y / hp);
        }

        static void SetImporter(string file, TextureImporterType type, int maxSize, Vector2? pivot = null,
            TextureWrapMode wrap = TextureWrapMode.Clamp)
        {
            string path = Dir + "/" + file;
            // Files were copied moments ago; force them into the database first.
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceSynchronousImport);
            var imp = AssetImporter.GetAtPath(path) as TextureImporter;
            if (imp == null) { Debug.LogError("RB_P22 missing " + path); return; }
            if (type == TextureImporterType.Sprite && !SpriteFiles.Contains(file)) SpriteFiles.Add(file);
            imp.textureType = type;
            imp.maxTextureSize = maxSize;
            imp.mipmapEnabled = true;
            imp.alphaIsTransparency = true;
            imp.wrapMode = wrap;
            if (type == TextureImporterType.Sprite)
            {
                imp.spritePixelsPerUnit = 100f;
                imp.spriteImportMode = SpriteImportMode.Single;
                var tset = new TextureImporterSettings();
                imp.ReadTextureSettings(tset);
                tset.spriteMeshType = SpriteMeshType.FullRect;
                tset.spriteAlignment = (int)SpriteAlignment.Custom;
                imp.SetTextureSettings(tset);
                if (pivot.HasValue) imp.spritePivot = PaddedPivot(file, pivot.Value);
            }
            imp.SaveAndReimport();
            var s = imp.GetPlatformTextureSettings("Android");
            s.overridden = true;
            s.format = TextureImporterFormat.ASTC_6x6;
            s.maxTextureSize = maxSize;
            s.compressionQuality = 100;
            imp.SetPlatformTextureSettings(s);
            imp.SaveAndReimport();
        }

        static Sprite Spr(string file) => AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + file);
        static Texture2D Tex(string file) => AssetDatabase.LoadAssetAtPath<Texture2D>(Dir + "/" + file);

        // ------------------------------------------------------------------ RB-A04 views
        static Dictionary<string, Vector2> _pivots = new Dictionary<string, Vector2>();

        static Dictionary<string, Vector2> LoadViewPivots()
        {
            // pivots.txt: one "name x y" line per view part (emitted alongside
            // views.json by process22.py — flat text, no JSON parsing surprises).
            var map = new Dictionary<string, Vector2>();
            string path = Path.GetFullPath(Path.Combine(Staging, "pivots.txt"));
            if (!File.Exists(path)) { Debug.LogError("RB_P22 pivots.txt missing at " + path); return map; }
            var inv = System.Globalization.CultureInfo.InvariantCulture;
            foreach (var line in File.ReadAllLines(path))
            {
                var parts = line.Split(' ');
                if (parts.Length == 3)
                    map[parts[0]] = new Vector2(float.Parse(parts[1], inv), float.Parse(parts[2], inv));
            }
            Debug.Log("RB_P22 view pivots loaded=" + map.Count);
            return map;
        }

        static void CopyAndImportViews()
        {
            int n = 0;
            foreach (var f in Directory.GetFiles(Staging, "*.png"))
            {
                string name = Path.GetFileName(f);
                // View parts are the only staging files carrying a _back_/_side_ infix.
                if (!name.Contains("_back_") && !name.Contains("_side_")) continue;
                string key = Path.GetFileNameWithoutExtension(name);
                if (!_pivots.TryGetValue(key, out var pivot)) { Debug.LogError("RB_P22 no pivot for " + key); continue; }
                CopyPadded(name, name);
                SetImporter(name, TextureImporterType.Sprite, 1024, pivot);
                n++;
            }
            Debug.Log("RB_P22 view sprites imported=" + n);
        }

        // ------------------------------------------------------------------ other 2.2 assets
        static void CopyAndImportAssets()
        {
            // Product thumbnails + dock medallions (already 256px POT squares).
            foreach (var id in ProductIds) ImportPlainSprite($"prod_{id}.png", 256, new Vector2(0.5f, 0.5f));
            ImportPlainSprite("prod_muffin.png", 256, new Vector2(0.5f, 0.5f));
            foreach (var n in new[] { "build", "restock", "upgrades", "expand", "more" })
                ImportPlainSprite($"icon_{n}.png", 256, new Vector2(0.5f, 0.5f));
            // Tiling textures.
            ImportPlainTexture("env_floor_soft.png", 1024, TextureWrapMode.Mirror);
            ImportPlainTexture("env_sidewalk.png", 512, TextureWrapMode.Repeat);
            ImportPlainTexture("env_grass.png", 512, TextureWrapMode.Repeat);
            // Standing / flat dressing art (exact-content sprites are cut in FillCatalog).
            CopyPadded("env_carpet.png", "env_carpet.png");
            SetImporter("env_carpet.png", TextureImporterType.Sprite, 2048, new Vector2(0.5f, 0.5f));
            foreach (var f in new[] { "decor_hedge.png", "decor_lamp.png", "decor_neighbour.png" })
            {
                CopyPadded(f, f);
                SetImporter(f, TextureImporterType.Sprite, 2048, new Vector2(0.5f, 0f));
            }
        }

        static void ImportPlainSprite(string file, int maxSize, Vector2 pivot)
        {
            string src = Path.Combine(Staging, file);
            if (!File.Exists(src)) { Debug.LogError("RB_P22 missing staging " + src); return; }
            ArtSizes[file] = PngSize(src);
            File.Copy(src, Path.Combine(Application.dataPath, "_Project/Art/Proto2", file), true);
            SetImporter(file, TextureImporterType.Sprite, maxSize, pivot);
        }

        static void ImportPlainTexture(string file, int maxSize, TextureWrapMode wrap)
        {
            string src = Path.Combine(Staging, file);
            if (!File.Exists(src)) { Debug.LogError("RB_P22 missing staging " + src); return; }
            File.Copy(src, Path.Combine(Application.dataPath, "_Project/Art/Proto2", file), true);
            SetImporter(file, TextureImporterType.Default, maxSize, null, wrap);
        }

        static void BuildAtlas()
        {
            string atlasPath = Dir + "/Proto2Atlas.spriteatlas";
            var atlas = AssetDatabase.LoadAssetAtPath<SpriteAtlas>(atlasPath);
            if (atlas == null) { Debug.LogError("RB_P22 atlas missing"); return; }
            var objs = new List<UnityEngine.Object>();
            foreach (var f in SpriteFiles)
            {
                var s = AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + f);
                if (s != null) objs.Add(s);
            }
            if (objs.Count > 0) atlas.Add(objs.ToArray());
            AssetDatabase.SaveAssets();
            Debug.Log("RB_P22 atlas added=" + objs.Count);
        }

        // ------------------------------------------------------------------ puppet patch
        static void PatchPuppets()
        {
            var jobs = new List<(string prefab, string chars)>();
            foreach (var id in CharIds) jobs.Add(("PF_" + id, id));
            jobs.Add(("PF_stocker", "shopper5"));
            int patched = 0, stacksSeen = 0;
            foreach (var (prefab, chars) in jobs)
            {
                string path = PrefabDir + "/" + prefab + ".prefab";
                var root = PrefabUtility.LoadPrefabContents(path);
                if (root == null) { Debug.LogError("RB_P22 prefab missing " + path); continue; }
                foreach (var stack in root.GetComponentsInChildren<SliceStack>(true))
                {
                    stacksSeen++;
                    string part = null;
                    var t = stack.transform;
                    while (t != null && part == null)
                    {
                        if (GroupToPart.TryGetValue(t.name, out var p)) part = p;
                        t = t.parent;
                    }
                    if (part == null) continue;
                    if (stack.slices != null && stack.slices.Length > 0 && stack.slices[0] != null)
                    {
                        var sr = stack.slices[0].GetComponent<SpriteRenderer>();
                        if (sr != null) stack.sprFront = sr.sprite;
                    }
                    stack.sprSide = Spr($"{chars}_side_{part}.png");
                    stack.sprBack = Spr($"{chars}_back_{part}.png");
                    stack.farSide = part == "thighR" || part == "shinR";
                    if (stack.sprSide != null && stack.sprBack != null) patched++;
                }
                PrefabUtility.SaveAsPrefabAsset(root, path);
                PrefabUtility.UnloadPrefabContents(root);
            }
            Debug.Log($"RB_P22 puppets patched stacks={patched}/{stacksSeen}");
        }

        // ------------------------------------------------------------------ RB-A03 units
        static void BuildProductUnits()
        {
            var econ = EconomyDefaults.Create();
            var colors = new Dictionary<string, Color>();
            foreach (var p in econ.products)
                if (ColorUtility.TryParseHtmlString(p.colorHex, out var c)) colors[p.id] = c;
            var shader = Shader.Find("Universal Render Pipeline/Unlit");
            foreach (var id in ProductIds)
            {
                var icon = Spr($"prod_{id}.png");
                if (icon == null) { Debug.LogError("RB_P22 unit icon missing " + id); continue; }
                string matPath = SubDir + "/PRD_" + id + "_Mat.mat";
                var mat = AssetDatabase.LoadAssetAtPath<Material>(matPath);
                if (mat == null)
                {
                    mat = new Material(shader) { name = "PRD_" + id + "_Mat" };
                    AssetDatabase.CreateAsset(mat, matPath);
                }
                mat.mainTexture = icon.texture;
                mat.SetFloat("_Surface", 1f);
                mat.SetOverrideTag("RenderType", "Transparent");
                mat.renderQueue = 3000;
                mat.SetInt("_ZWrite", 0);
                EditorUtility.SetDirty(mat);

                var root = new GameObject("PRD_" + id);
                var box = GameObject.CreatePrimitive(PrimitiveType.Cube);
                box.name = "Pack";
                box.transform.SetParent(root.transform, false);
                box.transform.localPosition = new Vector3(0f, 0.12f, -0.045f);
                box.transform.localScale = new Vector3(0.27f, 0.24f, 0.09f);
                var bmr = box.GetComponent<MeshRenderer>();
                bmr.sharedMaterial = UnitBaseMaterial(colors.TryGetValue(id, out var col) ? col : Color.white, id);
                UnityEngine.Object.DestroyImmediate(box.GetComponent<Collider>());
                var quad = GameObject.CreatePrimitive(PrimitiveType.Quad);
                quad.name = "Face";
                quad.transform.SetParent(root.transform, false);
                quad.transform.localPosition = new Vector3(0f, 0.13f, 0.006f);
                quad.transform.localScale = new Vector3(0.30f, 0.30f, 1f);
                quad.GetComponent<MeshRenderer>().sharedMaterial = mat;
                UnityEngine.Object.DestroyImmediate(quad.GetComponent<Collider>());
                // The same art on the back face: shelves are seen from both sides
                // of the aisle, and a bare pack back reads as a blank block.
                var quadB = GameObject.CreatePrimitive(PrimitiveType.Quad);
                quadB.name = "FaceBack";
                quadB.transform.SetParent(root.transform, false);
                quadB.transform.localPosition = new Vector3(0f, 0.13f, -0.096f);
                quadB.transform.localRotation = Quaternion.Euler(0, 180, 0);
                quadB.transform.localScale = new Vector3(0.30f, 0.30f, 1f);
                quadB.GetComponent<MeshRenderer>().sharedMaterial = mat;
                UnityEngine.Object.DestroyImmediate(quadB.GetComponent<Collider>());
                PrefabUtility.SaveAsPrefabAsset(root, PrefabDir + "/PRD_" + id + ".prefab");
                UnityEngine.Object.DestroyImmediate(root);
            }
            Debug.Log("RB_P22 product units built=" + ProductIds.Length);
        }

        static readonly Dictionary<string, Material> _baseMats = new Dictionary<string, Material>();
        static Material UnitBaseMaterial(Color color, string id)
        {
            if (_baseMats.TryGetValue(id, out var m)) return m;
            string path = SubDir + "/PRD_" + id + "_Base.mat";
            m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(Shader.Find("Universal Render Pipeline/Lit")) { name = "PRD_" + id + "_Base" };
                AssetDatabase.CreateAsset(m, path);
            }
            m.color = Color.Lerp(color, Color.white, 0.12f);
            EditorUtility.SetDirty(m);
            _baseMats[id] = m;
            return m;
        }

        // ------------------------------------------------------------------ catalog
        static Sprite ExactSprite(string file, Vector2 pivot)
        {
            var full = Spr(file);
            if (full == null) return null;
            var art = ArtSizes[file];
            int hp = NextPot(art.y);
            var rect = new Rect(0, hp - art.y, art.x, art.y);
            var s = Sprite.Create(full.texture, rect, pivot, 100f);
            s.name = Path.GetFileNameWithoutExtension(file) + "_exact";
            string path = SubDir + "/" + s.name + ".asset";
            var old = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            if (old != null) { EditorUtility.CopySerialized(s, old); UnityEngine.Object.DestroyImmediate(s); return old; }
            AssetDatabase.CreateAsset(s, path);
            return s;
        }

        static void FillCatalog()
        {
            var cat = AssetDatabase.LoadAssetAtPath<ArtCatalog>(DataDir + "/ArtCatalog.asset");
            if (cat == null) { Debug.LogError("RB_P22 ArtCatalog missing"); return; }
            cat.p22FloorTex = Tex("env_floor_soft.png");
            cat.p22SidewalkTex = Tex("env_sidewalk.png");
            cat.p22GrassTex = Tex("env_grass.png");
            cat.p22Carpet = ExactSprite("env_carpet.png", new Vector2(0.5f, 0.5f));
            cat.p22Hedge = ExactSprite("decor_hedge.png", new Vector2(0.5f, 0f));
            cat.p22Lamp = ExactSprite("decor_lamp.png", new Vector2(0.5f, 0f));
            cat.p22Neighbour = ExactSprite("decor_neighbour.png", new Vector2(0.5f, 0f));
            cat.p22DockIcons = new[]
            {
                Spr("icon_build.png"), Spr("icon_restock.png"), Spr("icon_upgrades.png"),
                Spr("icon_expand.png"), Spr("icon_more.png"),
            };
            // POLISH #1 (D5): the 2.7 kid dock's STAFF/SHOP doors have their own
            // icons — the person medallion and the storefront — NOT the 2.2
            // array's upgrades/expand slots above (kept for the legacy dock).
            cat.dockStaffIcon = Spr("icon_staff.png");
            cat.dockShopIcon = Spr("icon_shop.png");
            var icons = new List<Sprite>();
            foreach (var id in ProductIds) icons.Add(Spr($"prod_{id}.png"));
            cat.p22ProductIcons = icons.ToArray();
            cat.p22ProductIconIds = ProductIds;
            // Shelf units: merge the illustrated units into the product art table.
            var table = new List<ArtCatalog.ProductArt>(cat.products ?? new ArtCatalog.ProductArt[0]);
            foreach (var id in ProductIds)
            {
                var pf = AssetDatabase.LoadAssetAtPath<GameObject>(PrefabDir + "/PRD_" + id + ".prefab");
                if (pf == null) continue;
                var row = table.Find(r => r != null && r.productId == id);
                if (row == null) { row = new ArtCatalog.ProductArt { productId = id }; table.Add(row); }
                row.prefab = pf;
            }
            cat.products = table.ToArray();
            EditorUtility.SetDirty(cat);
            Debug.Log("RB_P22 catalog filled (floor=" + (cat.p22FloorTex != null)
                + ", icons=" + cat.p22ProductIcons.Length + ", dock=" + cat.p22DockIcons.Length
                + ", neighbour=" + (cat.p22Neighbour != null) + ")");
        }

        static void Branding()
        {
            PlayerSettings.bundleVersion = "2.2";
            PlayerSettings.Android.bundleVersionCode = 7;
            Debug.Log("RB_P22 branding: v2.2 / code 7");
        }

        /// <summary>Pink-screen hygiene: every shader the game finds at runtime is in
        /// Always Included Shaders AND held by a keeper material under Resources.</summary>
        static void PinShaders()
        {
            string keeperDir = "Assets/_Project/Resources/ShaderKeepers";
            Directory.CreateDirectory(Path.Combine(Application.dataPath, "_Project/Resources/ShaderKeepers"));
            var gs = AssetDatabase.LoadAssetAtPath<UnityEngine.Object>("ProjectSettings/GraphicsSettings.asset");
            var so = new SerializedObject(gs);
            var arr = so.FindProperty("m_AlwaysIncludedShaders");
            foreach (var name in new[] { "RB/StackedSprite", "Universal Render Pipeline/Lit", "Universal Render Pipeline/Unlit", "Universal Render Pipeline/Simple Lit" })
            {
                var shader = Shader.Find(name);
                if (shader == null) { Debug.LogError("RB_P22 shader not found: " + name); continue; }
                string keeperPath = keeperDir + "/Keeper_" + name.Replace("/", "_") + ".mat";
                var keeper = AssetDatabase.LoadAssetAtPath<Material>(keeperPath);
                if (keeper == null)
                {
                    keeper = new Material(shader) { name = "Keeper_" + name };
                    AssetDatabase.CreateAsset(keeper, keeperPath);
                }
                else if (keeper.shader != shader) keeper.shader = shader;
                bool found = false;
                for (int i = 0; i < arr.arraySize; i++)
                    if (arr.GetArrayElementAtIndex(i).objectReferenceValue == shader) { found = true; break; }
                if (!found)
                {
                    arr.InsertArrayElementAtIndex(arr.arraySize);
                    arr.GetArrayElementAtIndex(arr.arraySize - 1).objectReferenceValue = shader;
                }
            }
            so.ApplyModifiedProperties();
            Debug.Log("RB_P22 shaders pinned");
        }
    }
}
