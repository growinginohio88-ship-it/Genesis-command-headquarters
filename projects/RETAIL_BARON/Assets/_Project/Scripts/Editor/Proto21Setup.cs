using System;
using System.Collections.Generic;
using System.IO;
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
    /// Prototype 2.1 setup (2026-12-19): the sprite-stacking conversion.
    /// - Imports the 2.1 staging art (fridge/freezer fixtures, flat floor/wall,
    ///   splash + menu boards, shoppers 9-10, and knee-split leg parts for every
    ///   character) with the house POT-pad + ASTC 6x6 discipline.
    /// - Rebuilds every puppet prefab as a SLICE-STACK rig: each part is three
    ///   stacked sprite slices, legs are two-segment (thigh + knee + shin).
    /// - Rebuilds shelf/checkout/car/fridge/freezer prefabs as stacked-slice
    ///   MESHES (6 bands, RB/StackedSprite shader — pinned + keeper material).
    /// - Fills the ArtCatalog 2.1 slots, syncs the Economy asset (fixtures,
    ///   frozen products, sandbox starting cash), sets v2.1 / versionCode 6.
    /// Idempotent — safe to run repeatedly.
    /// </summary>
    public static class Proto21Setup
    {
        const string Staging = "/home/hatch/workspace/retail-baron/proto21-staging/sprites";
        const string Staging2 = "/home/hatch/workspace/retail-baron/proto2-staging/sprites";
        const string Dir = "Assets/_Project/Art/Proto2";
        const string PrefabDir = Dir + "/Prefabs";
        const string SubDir = Dir + "/Sub21";
        const string DataDir = "Assets/_Project/Data";

        struct CharCfg
        {
            public string id, spritePrefix;
            public float figW, figH, neck, hip, legsTop, armY0, armY1, split, worldH, knee;
            public bool fullArms, singleLegs, isBaron, withPose;
        }

        static CharCfg Baron(string id, float w, float h, float split) => new CharCfg
        {
            id = id, spritePrefix = id, figW = w, figH = h, neck = 0.335f, hip = 0.80f, legsTop = 0.76f,
            armY0 = 0.30f, armY1 = 0.66f, split = split, worldH = 1.58f, knee = 0.885f, fullArms = true, isBaron = true,
        };
        static CharCfg Shopper(string id, float w, float h, float split, float worldH, float hip = 0.66f, float lt = 0.615f,
            bool single = false, float neck = 0.215f, float knee = 0.815f) => new CharCfg
        {
            id = id, spritePrefix = id, figW = w, figH = h, neck = neck, hip = hip, legsTop = lt,
            split = split, worldH = worldH, singleLegs = single, knee = knee,
        };

        static readonly CharCfg[] Chars =
        {
            Baron("baron_young", 397, 1016, 0.43325f),
            Baron("baron_middle", 479, 1021, 0.46138f),
            Baron("baron_elder", 518, 1022, 0.49035f),
            new CharCfg { id = "baron_shopkeeper", spritePrefix = "baron_shopkeeper", figW = 453, figH = 1031,
                neck = 0.30f, hip = 0.82f, legsTop = 0.79f, armY0 = 0.28f, armY1 = 0.66f, split = 0.48344f,
                worldH = 1.58f, knee = 0.895f, fullArms = true, isBaron = true },
            new CharCfg { id = "cashier", spritePrefix = "cashier", figW = 587, figH = 1951,
                neck = 0.235f, hip = 0.62f, legsTop = 0.60f, armY0 = 0.22f, armY1 = 0.58f, split = 0.48041f,
                worldH = 1.70f, knee = 0.80f, fullArms = true },
            Shopper("shopper1", 380, 834, 0.37895f, 1.461f),
            Shopper("shopper2", 405, 941, 0.56049f, 1.649f),
            Shopper("shopper3", 401, 901, 0.49875f, 1.578f, hip: 0.845f, lt: 0.825f, single: true, knee: 0.93f),
            Shopper("shopper4", 407, 920, 0.37838f, 1.612f),
            Shopper("shopper5", 396, 881, 0.37879f, 1.543f),
            Shopper("shopper6", 438, 976, 0.37899f, 1.710f),
            Shopper("shopper7", 351, 683, 0.37892f, 1.200f, hip: 0.79f, lt: 0.765f, knee: 0.885f),
            Shopper("shopper8", 537, 907, 0.39106f, 1.589f),
            Shopper("shopper9", 795, 1917, 0.37987f, 1.66f, hip: 0.49f, lt: 0.465f, neck: 0.225f, knee: 0.715f),
            Shopper("shopper10", 680, 1892, 0.5f, 1.52f, hip: 0.445f, lt: 0.435f, single: true, neck: 0.21f, knee: 0.80f),
        };

        [MenuItem("Retail Baron/7. Prototype 2.1 setup (stacking, v2.1)")]
        public static void ApplyAll()
        {
            SpriteFiles.Clear();
            CopySprites();
            AssetDatabase.Refresh();
            ImportAll();
            AssetDatabase.Refresh();
            BuildAtlas();
            BuildPrefabs();
            FillCatalog();
            FillEconomy();
            Branding();
            PinStackShader();
            AssetDatabase.SaveAssets();
            Debug.Log("RB_P21_SETUP done");
        }

        // ------------------------------------------------------------------ copy + import
        static readonly Dictionary<string, Vector2Int> ArtSizes = new Dictionary<string, Vector2Int>();
        static readonly HashSet<string> PaddedFiles = new HashSet<string>();
        static readonly List<string> SpriteFiles = new List<string>();

        static int NextPot(int v) { int p = 1; while (p < v) p <<= 1; return p; }

        static Vector2Int PngSize(string path)
        {
            var b = File.ReadAllBytes(path);
            int w = (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19];
            int h = (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23];
            return new Vector2Int(w, h);
        }

        static void CopySprites()
        {
            Directory.CreateDirectory(Path.Combine(Application.dataPath, "_Project/Art/Proto2/Sub21"));
            ArtSizes.Clear();
            PaddedFiles.Clear();
            int n = 0, padded = 0;
            foreach (var f in Directory.GetFiles(Staging, "*.png"))
            {
                string name = Path.GetFileName(f);
                var size = PngSize(f);
                ArtSizes[name] = size;
                string dest = Path.Combine(Application.dataPath, "_Project/Art/Proto2", name);
                bool pad = !name.EndsWith("_portrait.png") && name != "env_floor.png" && name != "env_wall.png";
                int wp = NextPot(size.x), hp = NextPot(size.y);
                if (!pad || (wp == size.x && hp == size.y))
                {
                    File.Copy(f, dest, true);
                }
                else
                {
                    var tex = new Texture2D(2, 2, TextureFormat.RGBA32, false);
                    tex.LoadImage(File.ReadAllBytes(f));
                    var canvas = new Texture2D(wp, hp, TextureFormat.RGBA32, false);
                    canvas.SetPixels32(new Color32[wp * hp]);
                    canvas.SetPixels(0, hp - size.y, size.x, size.y, tex.GetPixels());
                    canvas.Apply();
                    File.WriteAllBytes(dest, canvas.EncodeToPNG());
                    UnityEngine.Object.DestroyImmediate(tex);
                    UnityEngine.Object.DestroyImmediate(canvas);
                    PaddedFiles.Add(name);
                    padded++;
                }
                n++;
            }
            Debug.Log($"RB_P21 copied sprites={n} potPadded={padded}");
        }

        static Vector2 PaddedPivot(string file, Vector2 pivot)
        {
            if (!PaddedFiles.Contains(file) || !ArtSizes.TryGetValue(file, out var a)) return pivot;
            int wp = NextPot(a.x), hp = NextPot(a.y);
            return new Vector2(pivot.x * a.x / wp, (1f - (float)a.y / hp) + pivot.y * a.y / hp);
        }

        static void SetImporter(string file, TextureImporterType type, int maxSize, Vector2? pivot = null,
            bool mirror = false)
        {
            string path = Dir + "/" + file;
            var imp = AssetImporter.GetAtPath(path) as TextureImporter;
            if (imp == null) { Debug.LogError("RB_P21 missing " + path); return; }
            if (type == TextureImporterType.Sprite && !SpriteFiles.Contains(file)) SpriteFiles.Add(file);
            imp.textureType = type;
            imp.maxTextureSize = maxSize;
            imp.mipmapEnabled = true;
            imp.alphaIsTransparency = true;
            imp.wrapMode = mirror ? TextureWrapMode.Mirror : TextureWrapMode.Clamp;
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

        // ------------------------------------------------------------------ part maths
        static (float x0, float y0, float x1, float y1) RectFor(CharCfg c, string part)
        {
            switch (part)
            {
                case "head": return (0f, 0f, 1f, c.neck + 0.035f);
                case "torso": return c.fullArms ? (0.16f, c.neck - 0.02f, 0.84f, c.hip) : (0f, c.neck - 0.02f, 1f, c.hip);
                case "armL": return (0f, c.armY0, 0.30f, c.armY1);
                case "armR": return (0.70f, c.armY0, 1f, c.armY1);
                case "legL": return (0f, c.legsTop, c.split + 0.03f, 1f);
                case "legR": return (c.split - 0.03f, c.legsTop, 1f, 1f);
                case "legBoth": return (0f, c.legsTop, 1f, 1f);
                case "thighL": return (0f, c.legsTop, c.split + 0.03f, c.knee);
                case "shinL": return (0f, c.knee, c.split + 0.03f, 1f);
                case "thighR": return (c.split - 0.03f, c.legsTop, 1f, c.knee);
                case "shinR": return (c.split - 0.03f, c.knee, 1f, 1f);
                case "skirt": return (0f, c.legsTop, 1f, c.knee);
                case "legs": return (0f, c.knee, 1f, 1f);
                default: return (0, 0, 1, 1);
            }
        }

        static (Vector2 pivot, Vector2 point) PivotFor(CharCfg c, string part)
        {
            switch (part)
            {
                case "head": return (new Vector2(0.5f, 0f), new Vector2(0.5f, c.neck + 0.035f));
                case "torso":
                    var r = RectFor(c, "torso");
                    return (new Vector2((0.5f - r.x0) / (r.x1 - r.x0), 1f), new Vector2(0.5f, c.neck - 0.02f));
                case "armL": return (new Vector2(0.90f, 0.97f), new Vector2(0.27f, c.armY0 + 0.03f * (c.armY1 - c.armY0)));
                case "armR": return (new Vector2(0.10f, 0.97f), new Vector2(0.73f, c.armY0 + 0.03f * (c.armY1 - c.armY0)));
                case "legL": case "thighL": return (new Vector2((c.split - 0.02f) / (c.split + 0.03f), 0.98f), new Vector2(c.split - 0.02f, c.legsTop + 0.005f));
                case "legR": case "thighR": return (new Vector2(0.05f / (1.03f - c.split), 0.98f), new Vector2(c.split + 0.02f, c.legsTop + 0.005f));
                case "legBoth": case "skirt": return (new Vector2(0.5f, 0.98f), new Vector2(0.5f, c.legsTop + 0.005f));
                case "shinL": return (new Vector2((c.split - 0.02f) / (c.split + 0.03f), 0.98f), new Vector2(c.split - 0.02f, c.knee));
                case "shinR": return (new Vector2(0.05f / (1.03f - c.split), 0.98f), new Vector2(c.split + 0.02f, c.knee));
                case "legs": return (new Vector2(0.5f, 0.98f), new Vector2(0.5f, c.knee));
                default: return (new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f));
            }
        }

        static void ImportAll()
        {
            foreach (var c in Chars)
            {
                var parts = new List<string> { "head", "torso" };
                if (c.fullArms) { parts.Add("armL"); parts.Add("armR"); }
                if (c.singleLegs) { parts.Add("skirt"); parts.Add("legs"); }
                else { parts.Add("thighL"); parts.Add("shinL"); parts.Add("thighR"); parts.Add("shinR"); }
                foreach (var p in parts)
                {
                    string f = $"{c.spritePrefix}_{p}.png";
                    // Only files this run staged get (re)imported; the 2.0 parts of the
                    // existing cast keep their proven importer settings.
                    if (File.Exists(Path.Combine(Staging, f)))
                        SetImporter(f, TextureImporterType.Sprite, 1024, PivotFor(c, p).pivot);
                }
                if (c.id == "shopper9" || c.id == "shopper10")
                    SetImporter($"{c.spritePrefix}_portrait.png", TextureImporterType.Default, 512);
            }
            // Fixtures: bottom-centre pivot (stacked meshes are built from these).
            SetImporter("fixture_fridge.png", TextureImporterType.Sprite, 1024, new Vector2(0.5f, 0f));
            SetImporter("fixture_freezer.png", TextureImporterType.Sprite, 1024, new Vector2(0.5f, 0f));
            // Environment: flat textures, mirror-wrapped so they tile seamlessly.
            SetImporter("env_floor.png", TextureImporterType.Default, 1024, mirror: true);
            SetImporter("env_wall.png", TextureImporterType.Default, 2048, mirror: true);
            // Boards: imported as sprites; the catalog gets exact-rect sub-sprites.
            SetImporter("splash_art.png", TextureImporterType.Sprite, 2048, new Vector2(0.5f, 0.5f));
            SetImporter("menu_art.png", TextureImporterType.Sprite, 2048, new Vector2(0.5f, 0.5f));
        }

        static void BuildAtlas()
        {
            string atlasPath = Dir + "/Proto2Atlas.spriteatlas";
            var atlas = AssetDatabase.LoadAssetAtPath<SpriteAtlas>(atlasPath);
            if (atlas == null) { Debug.LogError("RB_P21 atlas missing — run Proto2 setup first"); return; }
            var objs = new List<UnityEngine.Object>();
            foreach (var f in SpriteFiles)
            {
                var s = AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + f);
                if (s != null) objs.Add(s);
            }
            if (objs.Count > 0) atlas.Add(objs.ToArray());
            AssetDatabase.SaveAssets();
            Debug.Log("RB_P21 atlas added=" + objs.Count);
        }

        static Sprite Spr(string file) => AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + file);
        static Texture2D Tex(string file) => AssetDatabase.LoadAssetAtPath<Texture2D>(Dir + "/" + file);

        // ------------------------------------------------------------------ prefabs
        static readonly Dictionary<string, GameObject> Built = new Dictionary<string, GameObject>();

        static GameObject SavePrefab(GameObject go, string name)
        {
            string path = PrefabDir + "/" + name + ".prefab";
            var saved = PrefabUtility.SaveAsPrefabAsset(go, path);
            UnityEngine.Object.DestroyImmediate(go);
            return saved;
        }

        static SpriteRenderer AddSprite(Transform parent, string name, Sprite sprite, int order)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var sr = go.AddComponent<SpriteRenderer>();
            sr.sprite = sprite;
            sr.sortingOrder = order;
            return sr;
        }

        static void AddShadow(Transform root, float worldW)
        {
            var blob = Spr("blob_shadow.png");
            if (blob == null) return;
            var sr = AddSprite(root, "Shadow", blob, -50);
            sr.transform.localPosition = new Vector3(0f, 0.02f, 0f);
            sr.transform.localRotation = Quaternion.Euler(-90f, 0f, 0f);
            float native = blob.rect.width / 100f;
            sr.transform.localScale = new Vector3(worldW * 1.15f / native, worldW * 0.55f / native, 1f);
        }

        /// <summary>One puppet part as a slice stack: a pivot group holding SLICES copies
        /// of the part sprite (the rig shears/steps them at runtime). Returns the group.</summary>
        static Transform MkStackPart(CharCfg c, Transform body, string part, string goName, int order)
        {
            var sprite = Spr($"{c.spritePrefix}_{part}.png");
            if (sprite == null) { Debug.LogError("RB_P21 puppet missing sprite " + c.spritePrefix + "_" + part); return null; }
            var r = RectFor(c, part);
            var (_, point) = PivotFor(c, part);
            float worldW = c.worldH * c.figW / c.figH;
            float partWorldH = (r.y1 - r.y0) * c.worldH;
            float artH = ArtSizes.TryGetValue($"{c.spritePrefix}_{part}.png", out var asz)
                ? asz.y
                : (Proto2ArtSize($"{c.spritePrefix}_{part}.png")?.y ?? sprite.rect.height);
            float scale = partWorldH / (artH / 100f);

            var group = new GameObject(goName);
            group.transform.SetParent(body, false);
            group.transform.localPosition = new Vector3((point.x - 0.5f) * worldW, (1f - point.y) * c.worldH, 0f);
            group.transform.localScale = Vector3.one * scale;

            const int SLICES = 3;
            var stack = group.AddComponent<SliceStack>();
            stack.unitScale = scale;
            stack.stepY = 0.016f;
            var slices = new Transform[SLICES];
            var heights = new float[SLICES];
            float pivotWorldH = (1f - point.y) * c.worldH;
            for (int i = 0; i < SLICES; i++)
            {
                var sr = AddSprite(group.transform, "Slice" + i, sprite, order * 10 + i);
                slices[i] = sr.transform;
                heights[i] = pivotWorldH + i * 0.016f;
            }
            stack.slices = slices;
            stack.sliceHeights = heights;
            return group.transform;
        }

        static Vector2Int? Proto2ArtSize(string file)
        {
            string p = Path.Combine(Staging2, file);
            if (!File.Exists(p)) return null;
            return PngSize(p);
        }

        /// <summary>A two-segment leg: thigh stack at the hip pivot, knee group hinged at
        /// the knee point, shin stack inside the knee group.</summary>
        static (Transform hip, Transform knee) MkLeg(CharCfg c, Transform body, string side, int order)
        {
            var hip = MkStackPart(c, body, "thigh" + side, "Leg" + side, order);
            if (hip == null) return (null, null);
            var kneeGo = new GameObject("Knee" + side);
            kneeGo.transform.SetParent(hip, false);
            // Knee point relative to the hip pivot, in thigh-sprite units (pre-scale):
            // straight down the figure by (knee - legsTop) of figure height.
            float dropUnits = (c.knee - c.legsTop) * c.figH / 100f;
            // The thigh group is scaled; convert the world drop into local units.
            var thighStack = hip.GetComponent<SliceStack>();
            float scale = thighStack != null ? thighStack.unitScale : 1f;
            float worldDrop = (c.knee - c.legsTop) * c.worldH;
            kneeGo.transform.localPosition = new Vector3(0f, -worldDrop / scale, 0f);
            var shin = MkStackPartIn(c, kneeGo.transform, "shin" + side, "Shin" + side, order);
            return (hip, kneeGo.transform);
        }

        /// <summary>Like MkStackPart but the group sits at the parent origin (knee group).</summary>
        static Transform MkStackPartIn(CharCfg c, Transform parent, string part, string goName, int order)
        {
            var sprite = Spr($"{c.spritePrefix}_{part}.png");
            if (sprite == null) { Debug.LogError("RB_P21 puppet missing sprite " + c.spritePrefix + "_" + part); return null; }
            var r = RectFor(c, part);
            float partWorldH = (r.y1 - r.y0) * c.worldH;
            float artH = ArtSizes.TryGetValue($"{c.spritePrefix}_{part}.png", out var asz)
                ? asz.y
                : (Proto2ArtSize($"{c.spritePrefix}_{part}.png")?.y ?? sprite.rect.height);
            float scale = partWorldH / (artH / 100f);
            var group = new GameObject(goName);
            group.transform.SetParent(parent, false);
            group.transform.localScale = Vector3.one * scale;
            const int SLICES = 3;
            var stack = group.AddComponent<SliceStack>();
            stack.unitScale = scale;
            stack.stepY = 0.016f;
            var slices = new Transform[SLICES];
            var heights = new float[SLICES];
            float pivotWorldH = (1f - RectFor(c, part).y0) * c.worldH;
            for (int i = 0; i < SLICES; i++)
            {
                var sr = AddSprite(group.transform, "Slice" + i, sprite, order * 10 + i);
                slices[i] = sr.transform;
                heights[i] = pivotWorldH + i * 0.016f;
            }
            stack.slices = slices;
            stack.sliceHeights = heights;
            return group.transform;
        }

        static GameObject BuildPuppet(CharCfg c, string prefabName)
        {
            float worldW = c.worldH * c.figW / c.figH;
            var root = new GameObject(prefabName);
            AddShadow(root.transform, worldW);
            var visual = new GameObject("Visual");
            visual.transform.SetParent(root.transform, false);
            visual.AddComponent<FaceCameraYaw>();
            var body = new GameObject("Body");
            body.transform.SetParent(visual.transform, false);
            var bodyT = body.transform;

            var rig = root.AddComponent<PuppetRig>();
            rig.visual = visual.transform;
            rig.body = bodyT;
            rig.isBaron = c.isBaron;
            if (c.singleLegs)
            {
                rig.legBoth = MkStackPart(c, bodyT, "skirt", "LegBoth", 1);
                if (rig.legBoth != null)
                {
                    var kneeGo = new GameObject("KneeBoth");
                    kneeGo.transform.SetParent(rig.legBoth, false);
                    var st = rig.legBoth.GetComponent<SliceStack>();
                    float scale = st != null ? st.unitScale : 1f;
                    kneeGo.transform.localPosition = new Vector3(0f, -(c.knee - c.legsTop) * c.worldH / scale, 0f);
                    MkStackPartIn(c, kneeGo.transform, "legs", "Legs", 1);
                    rig.kneeBoth = kneeGo.transform;
                }
            }
            else
            {
                var (hipL, kneeL) = MkLeg(c, bodyT, "L", 1);
                var (hipR, kneeR) = MkLeg(c, bodyT, "R", 1);
                rig.legL = hipL; rig.kneeL = kneeL;
                rig.legR = hipR; rig.kneeR = kneeR;
            }
            rig.torso = MkStackPart(c, bodyT, "torso", "Torso", 2);
            if (c.fullArms) { rig.armL = MkStackPart(c, bodyT, "armL", "ArmL", 3); rig.armR = MkStackPart(c, bodyT, "armR", "ArmR", 3); }
            rig.head = MkStackPart(c, bodyT, "head", "Head", 4);
            if (c.isBaron) root.AddComponent<BaronMarker>();
            // FIX #6 (2.7 workstream 2): the whole-pose wave/hat-tip overlay was wired
            // ONLY for baron_young, so baron_middle / baron_elder / baron_shopkeeper
            // waved with the raw arm BEHIND the head stack. Wire the overlay for EVERY
            // Baron config whose pose art exists (today only baron_young ships wave /
            // hat-tip sprites — the others are covered by PuppetRig.SetWaveArmFront,
            // which lifts the waving arm above the head in sorting order; if pose art
            // for the other ages is ever staged, this wiring picks it up by name).
            if (c.isBaron)
            {
                var wave = Spr(c.id + "_wave.png");
                var tip = Spr(c.id + "_hattip.png");
                if (wave != null || tip != null)
                {
                    var poseSr = AddSprite(bodyT, "Pose", wave ?? tip, 60);
                    float poseArtH = Proto2ArtSize(c.id + (wave != null ? "_wave.png" : "_hattip.png"))?.y ?? poseSr.sprite.rect.height;
                    float ps = c.worldH / (poseArtH / 100f);
                    poseSr.transform.localScale = Vector3.one * ps;
                    poseSr.enabled = false;
                    rig.poseRenderer = poseSr;
                    rig.poseWave = wave;
                    rig.poseHatTip = tip;
                }
            }
            return SavePrefab(root, prefabName);
        }

        // ---------------------------------------------------------- stacked fixtures
        static Shader StackShader => Shader.Find("RB/StackedSprite");

        /// <summary>Builds a fixture as ONE mesh of 6 horizontal slice bands (each band
        /// stepped up + sideways), rendered with the pinned RB/StackedSprite shader and
        /// sheared at runtime by StackShear. The mesh spans exactly the sprite's image
        /// region (padding excluded), pivoting where the sprite pivots.</summary>
        static GameObject BuildStackedFixture(string spriteFile, string prefabName, float targetH = 0f, float targetW = 0f)
        {
            var sprite = Spr(spriteFile);
            if (sprite == null) { Debug.LogError("RB_P21 fixture missing " + spriteFile); return null; }
            var tex = Tex(spriteFile);
            var art = ArtSizes.TryGetValue(spriteFile, out var a21) ? a21
                : (Proto2ArtSize(spriteFile) ?? new Vector2Int((int)sprite.rect.width, (int)sprite.rect.height));
            int wp = NextPot(art.x), hp = NextPot(art.y);
            // Image region inside the (possibly padded) texture, texture-space y-up.
            var img = new Rect(0, hp - art.y, art.x, art.y);
            var pivot = sprite.pivot; // px, relative to the full-texture rect (0,0,wp,hp)

            const int BANDS = 6;
            var verts = new List<Vector3>();
            var uvs = new List<Vector2>();
            var tris = new List<int>();
            float bandH = img.height / BANDS;
            for (int i = 0; i < BANDS; i++)
            {
                float y0 = img.y + i * bandH, y1 = y0 + bandH;
                float sx = i * 0.45f, sy = i * 0.35f; // px steps -> cm-scale in geometry
                int b = verts.Count;
                verts.Add(new Vector3((img.x - pivot.x + sx) / 100f, (y0 - pivot.y + sy) / 100f, 0f));
                verts.Add(new Vector3((img.xMax - pivot.x + sx) / 100f, (y0 - pivot.y + sy) / 100f, 0f));
                verts.Add(new Vector3((img.x - pivot.x + sx) / 100f, (y1 - pivot.y + sy) / 100f, 0f));
                verts.Add(new Vector3((img.xMax - pivot.x + sx) / 100f, (y1 - pivot.y + sy) / 100f, 0f));
                uvs.Add(new Vector2(img.x / tex.width, y0 / tex.height));
                uvs.Add(new Vector2(img.xMax / tex.width, y0 / tex.height));
                uvs.Add(new Vector2(img.x / tex.width, y1 / tex.height));
                uvs.Add(new Vector2(img.xMax / tex.width, y1 / tex.height));
                tris.AddRange(new[] { b, b + 2, b + 1, b + 1, b + 2, b + 3 });
            }
            var mesh = new Mesh { name = prefabName + "_Stack" };
            mesh.SetVertices(verts);
            mesh.SetUVs(0, uvs);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateBounds();
            string meshPath = SubDir + "/" + prefabName + "_Stack.asset";
            var oldMesh = AssetDatabase.LoadAssetAtPath<Mesh>(meshPath);
            if (oldMesh != null) { oldMesh.Clear(); EditorUtility.CopySerialized(mesh, oldMesh); UnityEngine.Object.DestroyImmediate(mesh); mesh = oldMesh; }
            else AssetDatabase.CreateAsset(mesh, meshPath);

            var mat = new Material(StackShader) { name = prefabName + "_StackMat" };
            mat.SetTexture("_MainTex", tex);
            string matPath = SubDir + "/" + prefabName + "_StackMat.mat";
            var oldMat = AssetDatabase.LoadAssetAtPath<Material>(matPath);
            if (oldMat != null) { EditorUtility.CopySerialized(mat, oldMat); UnityEngine.Object.DestroyImmediate(mat); mat = oldMat; }
            else AssetDatabase.CreateAsset(mat, matPath);

            var root = new GameObject(prefabName);
            var visual = new GameObject("Visual");
            visual.transform.SetParent(root.transform, false);
            visual.AddComponent<FaceCameraYaw>();
            var mg = new GameObject("Stack");
            mg.transform.SetParent(visual.transform, false);
            var mf = mg.AddComponent<MeshFilter>();
            mf.sharedMesh = mesh;
            var mr = mg.AddComponent<MeshRenderer>();
            mr.sharedMaterial = mat;
            mr.sortingOrder = 0;
            var shear = visual.AddComponent<StackShear>();
            shear.meshRenderer = mr;
            float scale = targetH > 0f ? targetH / (art.y / 100f) : targetW / (art.x / 100f);
            mg.transform.localScale = Vector3.one * scale;
            return SavePrefab(root, prefabName);
        }

        static void BuildPrefabs()
        {
            Built.Clear();
            foreach (var c in Chars) Built[c.id] = BuildPuppet(c, "PF_" + c.id);
            var stockerCfg = Array.Find(Chars, x => x.id == "shopper5");
            Built["stocker"] = BuildPuppet(stockerCfg, "PF_stocker");

            Built["shelf_produce"] = BuildStackedFixture("shelf_produce.png", "PF_ShelfProduce", targetH: 1.52f);
            Built["shelf_bakery"] = BuildStackedFixture("shelf_bakery.png", "PF_ShelfBakery", targetH: 1.52f);
            Built["shelf_dairy"] = BuildStackedFixture("shelf_dairy.png", "PF_ShelfDairy", targetH: 1.52f);
            Built["shelf_pantry"] = BuildStackedFixture("shelf_pantry.png", "PF_ShelfPantry", targetH: 1.52f);
            Built["shelf_electronics"] = BuildStackedFixture("shelf_electronics.png", "PF_ShelfElectronics", targetH: 1.52f);
            Built["shelf_auto"] = BuildStackedFixture("shelf_auto.png", "PF_ShelfAuto", targetH: 1.52f);
            Built["shelf_garden"] = BuildStackedFixture("shelf_garden.png", "PF_ShelfGarden", targetH: 1.52f);
            Built["checkout"] = BuildStackedFixture("checkout.png", "PF_Checkout", targetW: 1.9f);
            // RB-2.8.1: PF_FixtureFridge/PF_FixtureFreezer flat stacked art
            // retired (Mark) — no longer built or catalogued.
            Built["car_sedan"] = BuildStackedFixture("tree_pot.png", "PF_CarSedan", targetW: 1.85f);
            Built["car_hatch"] = BuildStackedFixture("car_blue.png", "PF_CarHatch", targetW: 1.6f);
            Built["car_truck"] = BuildStackedFixture("car_gold.png", "PF_CarTruck", targetW: 2.0f);
            // The retired Baron standee becomes a golden crown sign (single-Baron rule).
            Built["decor_standee"] = BuildStackedFixture("icon_crown.png", "DecorPromoStandee", targetH: 1.35f);
            Debug.Log("RB_P21 prefabs built=" + Built.Count);
        }

        // ------------------------------------------------------------------ catalog + economy
        static Sprite ExactBoardSprite(string file)
        {
            // The boards were POT-padded on copy; the catalog sprite must cover exactly
            // the art (1152x2048) so the UI can draw it full-bleed.
            var full = Spr(file);
            if (full == null) return null;
            var art = ArtSizes[file];
            int hp = NextPot(art.y);
            var rect = new Rect(0, hp - art.y, art.x, art.y);
            var s = Sprite.Create(full.texture, rect, new Vector2(0.5f, 0.5f), 100f);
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
            if (cat == null) { Debug.LogError("RB_P21 ArtCatalog missing"); return; }
            cat.p2FloorTex = Tex("env_floor.png");
            cat.p2WallTex = Tex("env_wall.png");
            cat.p2Splash = ExactBoardSprite("splash_art.png");
            cat.p2Menu = ExactBoardSprite("menu_art.png");
            // Shoppers 9 + 10 join the cycle.
            var shoppers = new List<GameObject>(cat.shoppers ?? new GameObject[0]);
            foreach (var id in new[] { "shopper9", "shopper10" })
                if (Built.TryGetValue(id, out var pf) && !shoppers.Contains(pf)) shoppers.Add(pf);
            cat.shoppers = shoppers.ToArray();
            EditorUtility.SetDirty(cat);
            Debug.Log("RB_P21 catalog filled (floor=" + (cat.p2FloorTex != null)
                + ", splash=" + (cat.p2Splash != null) + ", shoppers=" + cat.shoppers.Length + ")");
        }

        static void FillEconomy()
        {
            var asset = AssetDatabase.LoadAssetAtPath<EconomyAsset>(DataDir + "/Economy.asset");
            if (asset == null) { Debug.LogError("RB_P21 Economy.asset missing"); return; }
            var e = asset.economy;
            var d = EconomyDefaults.Create();
            // 2.1 data sync: fixtures, the frozen products, product->fixture tags and the
            // sandbox starting cash all live in code defaults — the asset follows.
            e.fixtures = new List<FixtureDef>(d.fixtures);
            e.products = new List<ProductDef>(d.products);
            e.departments = new List<DepartmentDef>(d.departments);
            e.shelfSlots = new List<ShelfSlotDef>(d.shelfSlots);
            e.startingCash = d.startingCash;
            e.decor = new List<DecorDef>(d.decor);
            EditorUtility.SetDirty(asset);
            Debug.Log("RB_P21 economy synced (fixtures=" + e.fixtures.Count + ", products=" + e.products.Count + ", cash=" + e.startingCash + ")");
        }

        static void Branding()
        {
            PlayerSettings.bundleVersion = "2.1";
            PlayerSettings.Android.bundleVersionCode = 6;
            PlayerSettings.SplashScreen.backgroundColor = new Color(0.36f, 0.08f, 0.13f, 1f); // imperial maroon
            Debug.Log("RB_P21 branding: v2.1 / code 6");
        }

        /// <summary>Pink-screen hygiene: the stacked-sprite shader is BOTH in Always
        /// Included Shaders AND held by a keeper material under Resources.</summary>
        static void PinStackShader()
        {
            var shader = StackShader;
            if (shader == null) { Debug.LogError("RB_P21 shader RB/StackedSprite not found"); return; }
            string keeperDir = "Assets/_Project/Resources/ShaderKeepers";
            var keeperPath = keeperDir + "/Keeper_Stacked.mat";
            var keeper = AssetDatabase.LoadAssetAtPath<Material>(keeperPath);
            if (keeper == null)
            {
                keeper = new Material(shader) { name = "Keeper_Stacked" };
                AssetDatabase.CreateAsset(keeper, keeperPath);
            }
            else if (keeper.shader != shader) keeper.shader = shader;

            var gs = AssetDatabase.LoadAssetAtPath<UnityEngine.Object>("ProjectSettings/GraphicsSettings.asset");
            var so = new SerializedObject(gs);
            var arr = so.FindProperty("m_AlwaysIncludedShaders");
            bool found = false;
            for (int i = 0; i < arr.arraySize; i++)
                if (arr.GetArrayElementAtIndex(i).objectReferenceValue == shader) { found = true; break; }
            if (!found)
            {
                arr.InsertArrayElementAtIndex(arr.arraySize);
                arr.GetArrayElementAtIndex(arr.arraySize - 1).objectReferenceValue = shader;
                so.ApplyModifiedProperties();
            }
            Debug.Log("RB_P21 shader pinned (keeper + always-included=" + (!found || true) + ")");
        }
    }
}
