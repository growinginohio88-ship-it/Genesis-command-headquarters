using System;
using System.Collections.Generic;
using System.IO;
using RetailBaron.Data;
using RetailBaron.Store;
using UnityEditor;
using UnityEditor.U2D;
using UnityEngine;
using UnityEngine.U2D;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Prototype 2.0 setup (2026-12-19): imports the staged flat-2D sprite set into
    /// Assets/_Project/Art/Proto2 with ASTC compression and per-part pivots, builds the
    /// puppet prefabs (part hierarchies the PuppetRig animates), the flat fixture /
    /// decor / car prefabs, fills the ArtCatalog's Prototype 2.0 slots (flat2D on), and
    /// sets v2.0 / versionCode 4 branding. Idempotent — safe to run repeatedly.
    ///
    /// Part layout maths mirror proto2-staging/process_sprites.py exactly: every part
    /// PNG is an untrimmed crop of the trimmed figure at known fraction rects (some
    /// parts were uniformly downscaled to max_h 560 on save, which the per-part scale
    /// below absorbs). Pivots: head bottom-centre, torso top-centre, arms top-inner
    /// (shoulder), legs top at the split edge (hip).
    ///
    /// Staged-art note: the exterior sheet's file names came back shuffled — car_red.png
    /// is a potted topiary, tree_pot.png is the gold sedan, car_blue.png is the red
    /// hatchback, car_gold.png is the blue pickup. The wiring below uses the IMAGES.
    /// </summary>
    public static class Proto2Setup
    {
        const string Staging = "/home/hatch/workspace/retail-baron/proto2-staging/sprites";
        const string Dir = "Assets/_Project/Art/Proto2";
        const string PrefabDir = Dir + "/Prefabs";
        const string DataDir = "Assets/_Project/Data";

        struct CharCfg
        {
            public string id, spritePrefix;
            public float figW, figH, neck, hip, legsTop, armY0, armY1, split, worldH;
            public bool fullArms, singleLegs, isBaron, withPose;
        }

        static CharCfg Baron(string id, float w, float h, float split) => new CharCfg
        {
            id = id, spritePrefix = id, figW = w, figH = h, neck = 0.335f, hip = 0.80f, legsTop = 0.76f,
            armY0 = 0.30f, armY1 = 0.66f, split = split, worldH = 1.58f, fullArms = true, isBaron = true,
        };
        static CharCfg Shopper(string id, float w, float h, float split, float hip = 0.66f, float lt = 0.615f, bool single = false) => new CharCfg
        {
            id = id, spritePrefix = id, figW = w, figH = h, neck = 0.215f, hip = hip, legsTop = lt,
            split = split, worldH = Mathf.Clamp(h / 1016f * 1.78f, 1.2f, 1.78f), singleLegs = single,
        };

        static readonly CharCfg[] Chars =
        {
            Baron("baron_young", 397, 1016, 0.43325f),
            Baron("baron_middle", 479, 1021, 0.46138f),
            Baron("baron_elder", 518, 1022, 0.49035f),
            new CharCfg { id = "baron_shopkeeper", spritePrefix = "baron_shopkeeper", figW = 453, figH = 1031,
                neck = 0.30f, hip = 0.82f, legsTop = 0.79f, armY0 = 0.28f, armY1 = 0.66f, split = 0.48344f,
                worldH = 1.58f, fullArms = true, isBaron = true },
            new CharCfg { id = "cashier", spritePrefix = "cashier", figW = 587, figH = 1951,
                neck = 0.235f, hip = 0.62f, legsTop = 0.60f, armY0 = 0.22f, armY1 = 0.58f, split = 0.48041f,
                worldH = 1.70f, fullArms = true },
            Shopper("shopper1", 380, 834, 0.37895f),
            Shopper("shopper2", 405, 941, 0.56049f),
            Shopper("shopper3", 401, 901, 0.49875f, hip: 0.845f, lt: 0.825f, single: true),
            Shopper("shopper4", 407, 920, 0.37838f),
            Shopper("shopper5", 396, 881, 0.37879f),
            Shopper("shopper6", 438, 976, 0.37899f),
            Shopper("shopper7", 351, 683, 0.37892f, hip: 0.79f, lt: 0.765f),
            Shopper("shopper8", 537, 907, 0.39106f),
        };

        [MenuItem("Retail Baron/6. Prototype 2.0 setup (flat 2D, v2.0)")]
        public static void ApplyAll()
        {
            SpriteFiles.Clear();
            CopySprites();
            AssetDatabase.Refresh(); // copied files must be imported before their importers exist
            ImportAll();
            AssetDatabase.Refresh();
            BuildAtlas();
            BuildPrefabs();
            FillCatalog();
            Branding();
            AssetDatabase.SaveAssets();
            Debug.Log("RB_P2_SETUP done");
        }

        // ------------------------------------------------------------------ import
        // Art sizes (unpadded) per file name, read from the staging PNG headers. All
        // scale/pivot maths use these; the textures on disk are POT-padded (below).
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
            Directory.CreateDirectory(Path.Combine(Application.dataPath, "_Project/Art/Proto2"));
            Directory.CreateDirectory(Path.Combine(Application.dataPath, "_Project/Art/Proto2/Prefabs"));
            ArtSizes.Clear();
            PaddedFiles.Clear();
            int n = 0, padded = 0;
            foreach (var f in Directory.GetFiles(Staging, "*.png"))
            {
                string name = Path.GetFileName(f);
                var size = PngSize(f);
                ArtSizes[name] = size;
                string dest = Path.Combine(Application.dataPath, "_Project/Art/Proto2", name);
                // NPOT discipline (size-pass lesson, 2026-12-18): Unity ships NPOT textures
                // UNCOMPRESSED even with an ASTC override. Every sprite is padded to
                // power-of-two with transparent pixels on the right + image bottom (art
                // stays anchored top-left; pivots/borders are converted in SetImporter).
                // Default-type textures are exempt: portraits keep their exact HUD framing
                // (small, few), floor_tex is already POT, wall_band was resampled to POT.
                bool pad = !name.EndsWith("_portrait.png") && name != "floor_tex.png" && name != "wall_band.png";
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
            Debug.Log($"RB_P2 copied sprites={n} potPadded={padded}");
        }

        /// <summary>Converts an art-space pivot (fractions of the unpadded art) into the
        /// padded texture's UV space. Identity when the file was not padded.</summary>
        static Vector2 PaddedPivot(string file, Vector2 pivot)
        {
            if (!PaddedFiles.Contains(file) || !ArtSizes.TryGetValue(file, out var a)) return pivot;
            int wp = NextPot(a.x), hp = NextPot(a.y);
            return new Vector2(pivot.x * a.x / wp, (1f - (float)a.y / hp) + pivot.y * a.y / hp);
        }

        static void SetImporter(string file, TextureImporterType type, int maxSize, Vector2? pivot = null,
            Vector4? border = null, bool repeat = false)
        {
            string path = Dir + "/" + file;
            var imp = AssetImporter.GetAtPath(path) as TextureImporter;
            if (imp == null) { Debug.LogError("RB_P2 missing " + path); return; }
            if (type == TextureImporterType.Sprite && !SpriteFiles.Contains(file)) SpriteFiles.Add(file);
            imp.textureType = type;
            imp.maxTextureSize = maxSize;
            imp.mipmapEnabled = true;
            imp.alphaIsTransparency = true;
            imp.wrapMode = repeat ? TextureWrapMode.Repeat : TextureWrapMode.Clamp;
            if (type == TextureImporterType.Sprite)
            {
                imp.spritePixelsPerUnit = 100f;
                // CRITICAL: spritePivot is ignored unless the alignment is Custom, and a
                // multi-mode import hands back a centre-pivot default sprite. The first
                // proof run shipped centre pivots everywhere (heads at torso height,
                // shelves sunk into the floor) because both were left at defaults.
                imp.spriteImportMode = SpriteImportMode.Single;
                // FullRect geometry only: Tight mesh generation on alpha islands is the
                // prime suspect for the native sprite-batcher segfault that appeared
                // when these imports moved from Multiple/default to Single/Custom —
                // and rectangular geometry is what flat cutout puppets want anyway.
                var tset = new TextureImporterSettings();
                imp.ReadTextureSettings(tset);
                tset.spriteMeshType = SpriteMeshType.FullRect;
                tset.spriteAlignment = (int)SpriteAlignment.Custom;
                imp.SetTextureSettings(tset);
                if (pivot.HasValue) imp.spritePivot = PaddedPivot(file, pivot.Value);
                if (border.HasValue)
                {
                    var b = border.Value;
                    // Only a padded file needs its borders shifted (pad sits right +
                    // image-bottom). Inflating borders on an unpadded texture can push
                    // them past the texture size and degenerate the 9-slice geometry.
                    if (PaddedFiles.Contains(file) && ArtSizes.TryGetValue(file, out var a))
                        b = new Vector4(b.x, b.y + (NextPot(a.y) - a.y), b.z + (NextPot(a.x) - a.x), b.w);
                    imp.spriteBorder = b;
                }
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

        // ------------------------------------------------------------------ atlas
        // Every Proto2 sprite ships in ONE SpriteAtlas: the whole flat game batches
        // against a single texture (draw calls + one ASTC-compressed page set instead
        // of 100+ individual textures). Capture-tooling note for future runs: proof
        // renders must run under a real graphics device (xvfb-run, no -nographics) —
        // Unity's -nographics stub segfaults in the dynamic sprite batcher
        // (RenderDynamicBatchSprite) on sprite-heavy scenes; that cost a long
        // bisect before it was pinned down. The atlas is NOT the fix for that; the
        // graphics device is.
        static void BuildAtlas()
        {
            string atlasPath = Dir + "/Proto2Atlas.spriteatlas";
            var atlas = AssetDatabase.LoadAssetAtPath<SpriteAtlas>(atlasPath);
            if (atlas == null)
            {
                atlas = new SpriteAtlas();
                AssetDatabase.CreateAsset(atlas, atlasPath);
            }
            var existing = atlas.GetPackables();
            if (existing != null && existing.Length > 0) atlas.Remove(existing);
            var objs = new List<UnityEngine.Object>();
            foreach (var f in SpriteFiles)
            {
                var s = AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + f);
                if (s != null) objs.Add(s);
                else Debug.LogError("RB_P2 atlas: sprite not found " + f);
            }
            atlas.Add(objs.ToArray());
            var pack = atlas.GetPackingSettings();
            pack.enableRotation = false;
            pack.enableTightPacking = false;
            pack.padding = 4;
            pack.blockOffset = 1;
            atlas.SetPackingSettings(pack);
            var ts = atlas.GetTextureSettings();
            ts.filterMode = FilterMode.Bilinear;
            ts.generateMipMaps = true;
            ts.readable = false;
            atlas.SetTextureSettings(ts);
            var plat = atlas.GetPlatformSettings("Android");
            plat.overridden = true;
            plat.format = TextureImporterFormat.ASTC_6x6;
            plat.maxTextureSize = 2048;
            plat.textureCompression = TextureImporterCompression.CompressedHQ;
            atlas.SetPlatformSettings(plat);
            EditorSettings.spritePackerMode = SpritePackerMode.AlwaysOnAtlas;
            AssetDatabase.SaveAssets();
            Debug.Log("RB_P2 atlas packables=" + objs.Count);
        }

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
                default: return (0, 0, 1, 1);
            }
        }

        static (Vector2 pivot, Vector2 point) PivotFor(CharCfg c, string part)
        {
            // pivot: UV inside the part crop; point: the same joint in figure fractions (x, y-from-top)
            switch (part)
            {
                case "head": return (new Vector2(0.5f, 0f), new Vector2(0.5f, c.neck + 0.035f));
                case "torso":
                    var r = RectFor(c, "torso");
                    return (new Vector2((0.5f - r.x0) / (r.x1 - r.x0), 1f), new Vector2(0.5f, c.neck - 0.02f));
                case "armL": return (new Vector2(0.90f, 0.97f), new Vector2(0.27f, c.armY0 + 0.03f * (c.armY1 - c.armY0)));
                case "armR": return (new Vector2(0.10f, 0.97f), new Vector2(0.73f, c.armY0 + 0.03f * (c.armY1 - c.armY0)));
                case "legL": return (new Vector2((c.split - 0.02f) / (c.split + 0.03f), 0.98f), new Vector2(c.split - 0.02f, c.legsTop + 0.005f));
                case "legR": return (new Vector2(0.05f / (1.03f - c.split), 0.98f), new Vector2(c.split + 0.02f, c.legsTop + 0.005f));
                case "legBoth": return (new Vector2(0.5f, 0.98f), new Vector2(0.5f, c.legsTop + 0.005f));
                default: return (new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f));
            }
        }

        static void ImportAll()
        {
            foreach (var c in Chars)
            {
                var parts = new List<string> { "head", "torso" };
                if (c.fullArms) { parts.Add("armL"); parts.Add("armR"); }
                if (c.singleLegs) parts.Add("legBoth"); else { parts.Add("legL"); parts.Add("legR"); }
                foreach (var p in parts)
                    SetImporter($"{c.spritePrefix}_{p}.png", TextureImporterType.Sprite, 1024, PivotFor(c, p).pivot);
                SetImporter($"{c.spritePrefix}_portrait.png", TextureImporterType.Default, 512);
            }
            // Whole-pose Baron sprites (young): hero + puppet pose swaps.
            SetImporter("baron_young_wave.png", TextureImporterType.Sprite, 1024, new Vector2(0.5f, 0f));
            SetImporter("baron_young_hattip.png", TextureImporterType.Sprite, 1024, new Vector2(0.5f, 0f));
            // Fixtures / decor / exterior: pivot bottom-centre.
            foreach (var f in new[]
            {
                "shelf_produce", "shelf_bakery", "shelf_dairy", "shelf_pantry", "shelf_electronics",
                "shelf_auto", "shelf_garden", "checkout", "decor_plant", "decor_lamp", "decor_bench",
                "decor_banner", "decor_fountain", "decor_clock", "storefront",
                "car_red", "car_blue", "car_gold", "tree_pot",
            })
                SetImporter(f + ".png", TextureImporterType.Sprite, 1024, new Vector2(0.5f, 0f));
            SetImporter("rug.png", TextureImporterType.Sprite, 1024, new Vector2(0.5f, 0.5f));
            // Environment textures.
            SetImporter("floor_tex.png", TextureImporterType.Default, 1024, repeat: true);
            SetImporter("wall_band.png", TextureImporterType.Default, 2048, repeat: true);
            // UI kit (PIL-drawn, 9-slice borders in px).
            SetImporter("ui_panel.png", TextureImporterType.Sprite, 1024, border: new Vector4(110, 110, 110, 110));
            SetImporter("ui_card.png", TextureImporterType.Sprite, 1024, border: new Vector4(110, 110, 110, 110));
            SetImporter("ui_button_maroon.png", TextureImporterType.Sprite, 1024, border: new Vector4(170, 60, 170, 60));
            SetImporter("ui_button_gold.png", TextureImporterType.Sprite, 1024, border: new Vector4(170, 60, 170, 60));
            SetImporter("ui_pill.png", TextureImporterType.Sprite, 1024, border: new Vector4(190, 50, 190, 50));
            SetImporter("ui_header.png", TextureImporterType.Sprite, 2048, border: new Vector4(230, 30, 230, 30));
            SetImporter("ui_divider.png", TextureImporterType.Sprite, 2048, border: new Vector4(320, 8, 320, 8));
            // Icons + helpers.
            foreach (var f in new[]
            {
                "icon_coin", "icon_gem", "icon_star", "icon_crown", "icon_cart", "icon_hammer",
                "icon_gear", "icon_gift", "icon_clipboard", "icon_shop", "icon_heart", "icon_bolt",
                "blob_shadow", "patience_green", "patience_yellow", "patience_red",
            })
                SetImporter(f + ".png", TextureImporterType.Sprite, 512, new Vector2(0.5f, 0.5f));
        }

        static Sprite Spr(string file) => AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + file);
        static Texture2D Tex(string file) => AssetDatabase.LoadAssetAtPath<Texture2D>(Dir + "/" + file);

        // ------------------------------------------------------------------ prefabs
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
            var sr = AddSprite(root, "Shadow", blob, -5);
            sr.transform.localPosition = new Vector3(0f, 0.02f, 0f);
            sr.transform.localRotation = Quaternion.Euler(-90f, 0f, 0f);
            float native = blob.rect.width / 100f;
            sr.transform.localScale = new Vector3(worldW * 1.15f / native, worldW * 0.55f / native, 1f);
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

            Transform MkPart(string part, string goName, int order)
            {
                var sprite = Spr($"{c.spritePrefix}_{part}.png");
                if (sprite == null) { Debug.LogError("RB_P2 puppet missing sprite " + c.spritePrefix + "_" + part); return null; }
                var r = RectFor(c, part);
                var (_, point) = PivotFor(c, part);
                var sr = AddSprite(body.transform, goName, sprite, order);
                float partWorldH = (r.y1 - r.y0) * c.worldH;
                float artH = ArtSizes.TryGetValue($"{c.spritePrefix}_{part}.png", out var asz) ? asz.y : sprite.rect.height;
                float scale = partWorldH / (artH / 100f);
                sr.transform.localScale = Vector3.one * scale;
                sr.transform.localPosition = new Vector3((point.x - 0.5f) * worldW, (1f - point.y) * c.worldH, 0f);
                return sr.transform;
            }

            var rig = root.AddComponent<PuppetRig>();
            rig.visual = visual.transform;
            rig.body = body.transform;
            rig.isBaron = c.isBaron;
            if (c.singleLegs) { rig.legBoth = MkPart("legBoth", "LegBoth", 1); }
            else { rig.legL = MkPart("legL", "LegL", 1); rig.legR = MkPart("legR", "LegR", 1); }
            rig.torso = MkPart("torso", "Torso", 2);
            if (c.fullArms) { rig.armL = MkPart("armL", "ArmL", 3); rig.armR = MkPart("armR", "ArmR", 3); }
            rig.head = MkPart("head", "Head", 4);
            if (c.id == "baron_young")
            {
                var poseSr = AddSprite(body.transform, "Pose", Spr("baron_young_wave.png"), 6);
                float poseArtH = ArtSizes.TryGetValue("baron_young_wave.png", out var pasz) ? pasz.y : poseSr.sprite.rect.height;
                float ps = c.worldH / (poseArtH / 100f);
                poseSr.transform.localScale = Vector3.one * ps;
                poseSr.enabled = false;
                rig.poseRenderer = poseSr;
                rig.poseWave = Spr("baron_young_wave.png");
                rig.poseHatTip = Spr("baron_young_hattip.png");
            }
            return SavePrefab(root, prefabName);
        }

        static GameObject BuildFixture(string spriteFile, string prefabName, float targetH = 0f, float targetW = 0f, bool billboard = true)
        {
            var sprite = Spr(spriteFile);
            if (sprite == null) { Debug.LogError("RB_P2 fixture missing " + spriteFile); return null; }
            var root = new GameObject(prefabName);
            var visual = new GameObject("Visual");
            visual.transform.SetParent(root.transform, false);
            if (billboard) visual.AddComponent<FaceCameraYaw>();
            var sr = AddSprite(visual.transform, "Sprite", sprite, 0);
            float artH = ArtSizes.TryGetValue(spriteFile, out var fsz) ? fsz.y : sprite.rect.height;
            float artW = ArtSizes.TryGetValue(spriteFile, out var fsz2) ? fsz2.x : sprite.rect.width;
            float scale = targetH > 0f ? targetH / (artH / 100f) : targetW / (artW / 100f);
            sr.transform.localScale = Vector3.one * scale;
            return SavePrefab(root, prefabName);
        }

        static readonly Dictionary<string, GameObject> Built = new Dictionary<string, GameObject>();

        static void BuildPrefabs()
        {
            Built.Clear();
            foreach (var c in Chars) Built[c.id] = BuildPuppet(c, "PF_" + c.id);
            // The stocker reuses shopper5's parts in his own prefab (staff label + box prop
            // come from StoreView, as in v1.2).
            var stockerCfg = Array.Find(Chars, x => x.id == "shopper5");
            Built["stocker"] = BuildPuppet(stockerCfg, "PF_stocker");

            Built["shelf_produce"] = BuildFixture("shelf_produce.png", "PF_ShelfProduce", targetH: 1.52f);
            Built["shelf_bakery"] = BuildFixture("shelf_bakery.png", "PF_ShelfBakery", targetH: 1.52f);
            Built["shelf_dairy"] = BuildFixture("shelf_dairy.png", "PF_ShelfDairy", targetH: 1.52f);
            Built["shelf_pantry"] = BuildFixture("shelf_pantry.png", "PF_ShelfPantry", targetH: 1.52f);
            Built["shelf_electronics"] = BuildFixture("shelf_electronics.png", "PF_ShelfElectronics", targetH: 1.52f);
            Built["shelf_auto"] = BuildFixture("shelf_auto.png", "PF_ShelfAuto", targetH: 1.52f);
            Built["shelf_garden"] = BuildFixture("shelf_garden.png", "PF_ShelfGarden", targetH: 1.52f);
            Built["checkout"] = BuildFixture("checkout.png", "PF_Checkout", targetW: 1.9f);

            Built["decor_plant"] = BuildFixture("decor_plant.png", "DecorPlantRound", targetH: 1.3f);
            Built["decor_plant_tall"] = BuildFixture("car_red.png", "DecorPlantTall", targetH: 1.55f); // topiary image (see header note)
            Built["decor_plant_flower"] = BuildFixture("decor_plant.png", "DecorPlantFlowering", targetH: 1.15f);
            Built["decor_bench"] = BuildFixture("decor_bench.png", "DecorBench", targetW: 1.35f);
            Built["decor_lamp"] = BuildFixture("decor_lamp.png", "DecorWallLamp", targetH: 1.5f);
            // RB-2.8.1: DecorDrinksFridge flat decor retired (Mark) — not built.
            Built["decor_fountain"] = BuildFixture("decor_fountain.png", "DecorFountain", targetW: 1.5f);
            Built["decor_clock"] = BuildFixture("decor_clock.png", "DecorClock", targetH: 1.1f);
            // The Baron's Standee: his own waving figure, life-size.
            Built["decor_standee"] = BuildFixture("baron_young_wave.png", "DecorPromoStandee", targetH: 1.75f);

            // Cars — content, not file names: tree_pot.png = gold sedan, car_blue.png =
            // red hatchback, car_gold.png = blue pickup.
            Built["car_sedan"] = BuildFixture("tree_pot.png", "PF_CarSedan", targetW: 1.85f);
            Built["car_hatch"] = BuildFixture("car_blue.png", "PF_CarHatch", targetW: 1.6f);
            Built["car_truck"] = BuildFixture("car_gold.png", "PF_CarTruck", targetW: 2.0f);

            Built["cart"] = BuildFixture("icon_cart.png", "PF_CartProp", targetW: 0.36f);
            Built["patience_green"] = BuildFixture("patience_green.png", "PF_PatienceGreen", targetW: 0.34f);
            Built["patience_yellow"] = BuildFixture("patience_yellow.png", "PF_PatienceYellow", targetW: 0.34f);
            Built["patience_red"] = BuildFixture("patience_red.png", "PF_PatienceRed", targetW: 0.34f);
            Debug.Log("RB_P2 prefabs built=" + Built.Count);
        }

        // ------------------------------------------------------------------ catalog + branding
        static void FillCatalog()
        {
            var cat = AssetDatabase.LoadAssetAtPath<ArtCatalog>(DataDir + "/ArtCatalog.asset");
            if (cat == null) { Debug.LogError("RB_P2 ArtCatalog.asset missing"); return; }
            cat.flat2D = true;
            cat.shoppers = new[]
            {
                Built["shopper1"], Built["shopper2"], Built["shopper3"], Built["shopper4"],
                Built["shopper5"], Built["shopper6"], Built["shopper7"], Built["shopper8"],
            };
            cat.baron = Built["baron_young"];
            cat.baronHi = Built["baron_young"];
            cat.baronAges = new[] { Built["baron_young"], Built["baron_middle"], Built["baron_elder"] };
            cat.baronShopkeeper = Built["baron_shopkeeper"];
            cat.cashier = Built["cashier"];
            cat.stocker = Built["stocker"];
            // Gondolas by department row: 0 Fresh, 1 Pantry, 2 Bakery, 3 Baron's Reserve
            // (the chilled dairy cabinet reads as the reserve cellar), 4 Electronics,
            // 5 Auto Parts, 6 Garden.
            cat.gondolaPerDepartment = new[]
            {
                Built["shelf_produce"], Built["shelf_pantry"], Built["shelf_bakery"], Built["shelf_dairy"],
                Built["shelf_electronics"], Built["shelf_auto"], Built["shelf_garden"],
            };
            cat.register = Built["checkout"];
            cat.decor = new[]
            {
                Built["decor_plant"], Built["decor_plant_tall"], Built["decor_plant_flower"],
                Built["decor_bench"], Built["decor_lamp"],
                Built["decor_fountain"], Built["decor_clock"], Built["decor_standee"],
            };
            cat.basketProp = Built["cart"];
            cat.paperBagProp = null;   // shoppers' baskets are baked into their puppet art
            cat.handbagProp = null;
            cat.patienceGreen = Built["patience_green"];
            cat.patienceYellow = Built["patience_yellow"];
            cat.patienceRed = Built["patience_red"];
            cat.vpFloorTex = Tex("floor_tex.png");
            cat.vpWallTex = Tex("wall_band.png");
            cat.vpRug = Spr("rug.png");
            cat.vpHero = Spr("baron_young_wave.png");
            cat.vpPanel = Spr("ui_panel.png");
            cat.vpButton = Spr("ui_button_gold.png");
            cat.vpHeader = Spr("ui_header.png");
            cat.vp2Header = Spr("ui_header.png");
            cat.vp2ButtonMaroon = Spr("ui_button_maroon.png");
            cat.vp2Card = Spr("ui_card.png");
            cat.vp2Divider = Spr("ui_divider.png");
            cat.baronWelcome = Tex("baron_young_portrait.png");
            cat.baronDelighted = Tex("baron_young_portrait.png");
            cat.baronThinking = Tex("baron_young_portrait.png");
            cat.baronWorried = Tex("baron_young_portrait.png");
            cat.baronTipping = Tex("baron_young_hattip.png");
            cat.baronAgePortraits = new[]
            {
                Tex("baron_young_portrait.png"), Tex("baron_middle_portrait.png"), Tex("baron_elder_portrait.png"),
            };
            cat.p2Cars = new[] { Built["car_sedan"], Built["car_hatch"], Built["car_truck"] };
            cat.p2Storefront = Spr("storefront.png");
            cat.shelfFrontZ = 0.10f; // units sit close to the flat shelf face
            EditorUtility.SetDirty(cat);
            Debug.Log("RB_P2 catalog filled (flat2D=" + cat.flat2D + ", shoppers=" + cat.shoppers.Length + ")");
        }

        static void Branding()
        {
            PlayerSettings.bundleVersion = "2.0";
            PlayerSettings.Android.bundleVersionCode = 4;
            Debug.Log("RB_P2 branding: v2.0 / code 4");
        }
    }
}
