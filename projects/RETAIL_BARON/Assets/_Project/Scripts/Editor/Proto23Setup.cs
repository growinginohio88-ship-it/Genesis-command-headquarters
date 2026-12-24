using System.Collections.Generic;
using System.IO;
using RetailBaron.Data;
using UnityEditor;
using UnityEditor.U2D;
using UnityEngine;
using UnityEngine.U2D;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Prototype 2.3 setup (2026-12-19) — Posterity Polish:
    /// - RB-A05 completed: 17 illustrated tray medallions (8 fixtures, 8 decor,
    ///   the till) imported with the house POT + ASTC discipline and wired into
    ///   the ArtCatalog p23 slots.
    /// - Flat product thumbnails: the 2.3 set replaces the 2.2 files IN PLACE
    ///   (same paths, same dimensions, importer settings and GUIDs untouched),
    ///   so the picker cards and PRD shelf units pick them up with no rewiring.
    /// - Floor + grass textures replaced in place (deeper warm checker, muted
    ///   lawn) — same paths/settings.
    /// - RB-A04 polish: knee-seam feathering on Shopper 7's thigh parts (all
    ///   three views, parity preserved) and the cashier's profile thighs,
    ///   replaced in place.
    /// - Branding v2.3 / versionCode 8; shaders re-pinned. Idempotent.
    /// </summary>
    public static class Proto23Setup
    {
        const string Staging = "/home/hatch/workspace/retail-baron/proto23-staging/sprites";
        const string Dir = "Assets/_Project/Art/Proto2";
        const string DataDir = "Assets/_Project/Data";

        static readonly string[] ProductIds =
        {
            "apples", "greens", "berries", "soda", "cereal", "pasta",
            "bread", "pastry", "cake", "honey", "nectar", "cheese",
            "headphones", "phone", "speaker", "tire", "battery", "oil",
            "seedlings", "tools", "blooms", "icecream", "frostpeas", "muffin",
        };

        // tray file stem -> FixtureKind name (the ArtCatalog lookup key)
        static readonly (string file, string kind)[] FixtureIcons =
        {
            ("tray_producetable", "ProduceTable"), ("tray_openshelf", "OpenShelf"),
            ("tray_fridge", "Fridge"), ("tray_freezer", "Freezer"),
            ("tray_bakerycase", "BakeryCase"), ("tray_electronicsrack", "ElectronicsRack"),
            ("tray_autorack", "AutoRack"), ("tray_gardenbench", "GardenBench"),
        };

        static readonly string[] DecorIds =
        {
            "plant_round", "plant_tall", "plant_flower", "bench",
            "standee", "rug", "banner", "sconce",
        };

        static readonly string[] InPlaceFiles =
        {
            "env_floor_soft.png", "env_grass.png",
            "shopper7_thighL.png", "shopper7_thighR.png",
            "shopper7_side_thighL.png", "shopper7_side_thighR.png",
            "shopper7_back_thighL.png", "shopper7_back_thighR.png",
            "cashier_side_thighL.png", "cashier_side_thighR.png",
        };

        [MenuItem("Retail Baron/9. Prototype 2.3 setup (posterity polish, v2.3)")]
        public static void ApplyAll()
        {
            ReplaceInPlace();
            ImportTrayIcons();
            AssetDatabase.Refresh();
            BuildAtlas();
            FillCatalog();
            Branding();
            PinShaders();
            AssetDatabase.SaveAssets();
            Debug.Log("RB_P23_SETUP done");
        }

        // ------------------------------------------------------------ in-place art
        /// <summary>Overwrite a project art file with its 2.3 staging version and
        /// force a reimport. The .meta (pivot, wrap, format, GUID) is untouched,
        /// so every existing reference sees the new pixels and nothing else moves.</summary>
        static void ReplaceOne(string file)
        {
            string src = Path.Combine(Staging, file);
            if (!File.Exists(src)) { Debug.LogError("RB_P23 missing staging " + src); return; }
            string dest = Path.Combine(Application.dataPath, "_Project/Art/Proto2", file);
            File.Copy(src, dest, true);
            AssetDatabase.ImportAsset(Dir + "/" + file, ImportAssetOptions.ForceSynchronousImport);
        }

        static void ReplaceInPlace()
        {
            foreach (var id in ProductIds) ReplaceOne($"prod_{id}.png");
            foreach (var f in InPlaceFiles) ReplaceOne(f);
            Debug.Log("RB_P23 in-place art replaced: " + (ProductIds.Length + InPlaceFiles.Length));
        }

        // ------------------------------------------------------------ tray icons
        static readonly List<string> SpriteFiles = new List<string>();

        static void ImportTrayIcons()
        {
            foreach (var (file, _) in FixtureIcons) ImportTraySprite(file + ".png");
            foreach (var id in DecorIds) ImportTraySprite($"tray_decor_{id}.png");
            ImportTraySprite("tray_checkout.png");
        }

        static void ImportTraySprite(string file)
        {
            string src = Path.Combine(Staging, file);
            if (!File.Exists(src)) { Debug.LogError("RB_P23 missing staging " + src); return; }
            File.Copy(src, Path.Combine(Application.dataPath, "_Project/Art/Proto2", file), true);
            string path = Dir + "/" + file;
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceSynchronousImport);
            var imp = AssetImporter.GetAtPath(path) as TextureImporter;
            if (imp == null) { Debug.LogError("RB_P23 missing " + path); return; }
            imp.textureType = TextureImporterType.Sprite;
            imp.maxTextureSize = 256;
            imp.mipmapEnabled = true;
            imp.alphaIsTransparency = true;
            imp.wrapMode = TextureWrapMode.Clamp;
            imp.spritePixelsPerUnit = 100f;
            imp.spriteImportMode = SpriteImportMode.Single;
            var tset = new TextureImporterSettings();
            imp.ReadTextureSettings(tset);
            tset.spriteMeshType = SpriteMeshType.FullRect;
            tset.spriteAlignment = (int)SpriteAlignment.Custom;
            imp.SetTextureSettings(tset);
            imp.spritePivot = new Vector2(0.5f, 0.5f);
            imp.SaveAndReimport();
            var s = imp.GetPlatformTextureSettings("Android");
            s.overridden = true;
            s.format = TextureImporterFormat.ASTC_6x6;
            s.maxTextureSize = 256;
            s.compressionQuality = 100;
            imp.SetPlatformTextureSettings(s);
            imp.SaveAndReimport();
            if (!SpriteFiles.Contains(file)) SpriteFiles.Add(file);
        }

        static void BuildAtlas()
        {
            string atlasPath = Dir + "/Proto2Atlas.spriteatlas";
            var atlas = AssetDatabase.LoadAssetAtPath<SpriteAtlas>(atlasPath);
            if (atlas == null) { Debug.LogError("RB_P23 atlas missing"); return; }
            var objs = new List<Object>();
            foreach (var f in SpriteFiles)
            {
                var s = AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + f);
                if (s != null) objs.Add(s);
            }
            if (objs.Count > 0) atlas.Add(objs.ToArray());
            AssetDatabase.SaveAssets();
            Debug.Log("RB_P23 atlas added=" + objs.Count);
        }

        static Sprite Spr(string file) => AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + file);

        static void FillCatalog()
        {
            var cat = AssetDatabase.LoadAssetAtPath<ArtCatalog>(DataDir + "/ArtCatalog.asset");
            if (cat == null) { Debug.LogError("RB_P23 ArtCatalog missing"); return; }
            var fixIcons = new List<Sprite>(); var fixIds = new List<string>();
            foreach (var (file, kind) in FixtureIcons)
            {
                var s = Spr(file + ".png");
                if (s == null) { Debug.LogError("RB_P23 fixture icon missing " + file); continue; }
                fixIcons.Add(s); fixIds.Add(kind);
            }
            cat.p23FixtureIcons = fixIcons.ToArray();
            cat.p23FixtureIconIds = fixIds.ToArray();
            var decIcons = new List<Sprite>(); var decIds = new List<string>();
            foreach (var id in DecorIds)
            {
                var s = Spr($"tray_decor_{id}.png");
                if (s == null) { Debug.LogError("RB_P23 decor icon missing " + id); continue; }
                decIcons.Add(s); decIds.Add(id);
            }
            cat.p23DecorIcons = decIcons.ToArray();
            cat.p23DecorIconIds = decIds.ToArray();
            cat.p23CheckoutIcon = Spr("tray_checkout.png");
            EditorUtility.SetDirty(cat);
            Debug.Log($"RB_P23 catalog filled (fixtures={fixIcons.Count}, decor={decIcons.Count}, checkout={(cat.p23CheckoutIcon != null)})");
        }

        static void Branding()
        {
            PlayerSettings.bundleVersion = "2.3";
            PlayerSettings.Android.bundleVersionCode = 8;
            Debug.Log("RB_P23 branding: v2.3 / code 8");
        }

        /// <summary>Pink-screen hygiene: every shader the game finds at runtime is in
        /// Always Included Shaders AND held by a keeper material under Resources.</summary>
        static void PinShaders()
        {
            string keeperDir = "Assets/_Project/Resources/ShaderKeepers";
            Directory.CreateDirectory(Path.Combine(Application.dataPath, "_Project/Resources/ShaderKeepers"));
            var gs = AssetDatabase.LoadAssetAtPath<Object>("ProjectSettings/GraphicsSettings.asset");
            var so = new SerializedObject(gs);
            var arr = so.FindProperty("m_AlwaysIncludedShaders");
            foreach (var name in new[] { "RB/StackedSprite", "Universal Render Pipeline/Lit", "Universal Render Pipeline/Unlit", "Universal Render Pipeline/Simple Lit" })
            {
                var shader = Shader.Find(name);
                if (shader == null) { Debug.LogError("RB_P23 shader not found: " + name); continue; }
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
            Debug.Log("RB_P23 shaders pinned");
        }
    }
}
