using System;
using System.Collections.Generic;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.U2D;
using UnityEngine;
using UnityEngine.U2D;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Local-only size-reduction pass (2026-12-18, Mark's order): ASTC 6x6 for every
    /// _Project texture on Android, sane max-size caps, Vorbis quality/load-type pass,
    /// IL2CPP stripping High + OptimizeSize codegen, strip unused mesh components,
    /// and a splash-only downscaled hero copy. Every change is logged RB_SIZE.
    /// </summary>
    public static class SizePassSetup
    {
        static readonly HashSet<string> KeepBig = new HashSet<string>
        {
            "RB_VP_Hero", "RB_VP_TownBackdrop",
            "Baron_body", "Baron_body_normal", "Baron_body_mask"
        };

        public static void ApplySizePass()
        {
            int texChanged = 0, texCapped = 0;
            foreach (var guid in AssetDatabase.FindAssets("t:Texture2D", new[] { "Assets/_Project" }))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                var imp = AssetImporter.GetAtPath(path) as TextureImporter;
                if (imp == null) continue;
                var s = imp.GetPlatformTextureSettings("Android");
                bool dirty = false;
                if (!s.overridden || s.format != TextureImporterFormat.ASTC_6x6)
                {
                    s.overridden = true;
                    s.format = TextureImporterFormat.ASTC_6x6;
                    s.compressionQuality = 100;
                    dirty = true;
                }
                string file = System.IO.Path.GetFileNameWithoutExtension(path);
                bool smallCharTex = (path.Contains("/Cast282/Textures/") || path.Contains("/Characters/Incoming/"))
                    && !KeepBig.Contains(file);
                int cap = smallCharTex ? 512 : 1024;
                if (s.maxTextureSize > cap && !KeepBig.Contains(file))
                {
                    s.maxTextureSize = cap;
                    dirty = true;
                    texCapped++;
                }
                if (dirty)
                {
                    imp.SetPlatformTextureSettings(s);
                    imp.SaveAndReimport();
                    texChanged++;
                }
            }
            Debug.Log($"RB_SIZE textures changed={texChanged} capped={texCapped}");

            int audChanged = 0;
            foreach (var guid in AssetDatabase.FindAssets("t:AudioClip", new[] { "Assets/_Project" }))
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                var imp = AssetImporter.GetAtPath(path) as AudioImporter;
                if (imp == null) continue;
                string n = System.IO.Path.GetFileName(path);
                bool isMusic = n.Contains("MUS") || n.Contains("Loop") || n.Contains("Amb");
                var st = imp.defaultSampleSettings;
                st.compressionFormat = AudioCompressionFormat.Vorbis;
                st.quality = isMusic ? 0.6f : 0.5f;
                st.loadType = isMusic ? AudioClipLoadType.Streaming : AudioClipLoadType.CompressedInMemory;
                imp.defaultSampleSettings = st;
                imp.SaveAndReimport();
                audChanged++;
            }
            Debug.Log($"RB_SIZE audio changed={audChanged}");

            PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.Android, ManagedStrippingLevel.High);
            PlayerSettings.stripUnusedMeshComponents = true;
            PlayerSettings.SetIl2CppCodeGeneration(NamedBuildTarget.Android, UnityEditor.Build.Il2CppCodeGeneration.OptimizeSize);
            Debug.Log("RB_SIZE stripping=" + PlayerSettings.GetManagedStrippingLevel(NamedBuildTarget.Android)
                + " stripUnusedMeshComponents=" + PlayerSettings.stripUnusedMeshComponents
                + " codegen=" + PlayerSettings.GetIl2CppCodeGeneration(NamedBuildTarget.Android));
            var apis = PlayerSettings.GetGraphicsAPIs(BuildTarget.Android);
            Debug.Log("RB_SIZE graphicsAPIs=" + string.Join(",", apis) + " (kept: Vulkan primary, GLES3 fallback)");

            // Splash: point androidSplashScreen at the splash-only 1080x1440 hero copy.
            string splashPath = "Assets/_Project/Art/VisualPass/RB_VP_Splash.png";
            AssetDatabase.ImportAsset(splashPath, ImportAssetOptions.ForceUpdate);
            var splashTex = AssetDatabase.LoadAssetAtPath<Texture2D>(splashPath);
            if (splashTex == null) { Debug.LogError("RB_SIZE splash texture failed to import"); EditorApplication.Exit(1); }
            var so = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]);
            var prop = so.FindProperty("androidSplashScreen");
            if (prop != null) prop.objectReferenceValue = splashTex;
            so.ApplyModifiedPropertiesWithoutUndo();
            Debug.Log("RB_SIZE splash set to " + splashPath);
            AssetDatabase.SaveAssets();
        }

        /// <summary>Prunes dead legacy 2D puppet sprites/prefabs from Proto2Atlas and ArtCatalog,
        /// and strips duplicate _LOD1 / _Store_Assembled GLBs from rival fixture arrays.</summary>
        [MenuItem("Retail Baron/Prune Unused Build Assets")]
        public static void PruneUnusedBuildAssets()
        {
            var cat = AssetDatabase.LoadAssetAtPath<RetailBaron.Data.ArtCatalog>("Assets/_Project/Data/ArtCatalog.asset");
            if (cat == null) { Debug.LogError("RB_PRUNE ArtCatalog.asset missing"); return; }

            // 1. Strip _LOD1 duplicates and whole-room _Store_Assembled scenes from rival aisle fixtures.
            int rivalRemoved = 0;
            if (cat.rivals != null)
            {
                foreach (var r in cat.rivals)
                {
                    if (r == null || r.fixtures == null) continue;
                    var clean = new List<GameObject>();
                    foreach (var f in r.fixtures)
                    {
                        if (f == null) continue;
                        string n = f.name;
                        if (n.EndsWith("_LOD1", StringComparison.OrdinalIgnoreCase)
                            || n.IndexOf("Store_Assembled", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            rivalRemoved++;
                            continue;
                        }
                        clean.Add(f);
                    }
                    r.fixtures = clean.ToArray();
                }
            }

            // 2. Clear dead legacy 2D/GLB prefab slots superseded by UseLowPoly + Cast282.
            // Keeps all live UI/icon sprites, floor/wall textures, decor prefabs (minus retired DrinksFridge),
            // rival art, Baron portraits, fonts, and SoundBank intact.
            cat.gondolaPerDepartment = new GameObject[0];
            cat.register = null;
            cat.floorTilePerTier = new GameObject[0];
            cat.baron = null;
            cat.baronHi = null;
            cat.baronAges = new GameObject[0];
            cat.baronShopkeeper = null;
            cat.shoppers = new GameObject[0];
            cat.cashier = null;
            cat.stocker = null;
            cat.p2Cars = new GameObject[0];
            cat.p2Storefront = null;
            cat.products = new RetailBaron.Data.ArtCatalog.ProductArt[0];
            if (cat.decor != null)
            {
                var liveDecor = new List<GameObject>();
                foreach (var d in cat.decor)
                    if (d != null && !d.name.Contains("DrinksFridge")) liveDecor.Add(d);
                cat.decor = liveDecor.ToArray();
            }
            EditorUtility.SetDirty(cat);

            // 3. Rebuild Proto2Atlas packables with ONLY deduplicated live sprites under Art/Proto2
            // referenced by ArtCatalog (drops 715 entries / 401 sprites / 19 pages -> ~55 icons / 1-2 pages).
            string atlasPath = "Assets/_Project/Art/Proto2/Proto2Atlas.spriteatlas";
            var atlas = AssetDatabase.LoadAssetAtPath<SpriteAtlas>(atlasPath);
            int beforePack = 0, afterPack = 0;
            if (atlas != null)
            {
                var oldPack = atlas.GetPackables();
                beforePack = oldPack != null ? oldPack.Length : 0;
                if (oldPack != null && oldPack.Length > 0) atlas.Remove(oldPack);

                var keep = new List<UnityEngine.Object>();
                var seen = new HashSet<string>();
                void KeepSprite(Sprite sp)
                {
                    if (sp == null) return;
                    string p = AssetDatabase.GetAssetPath(sp);
                    if (string.IsNullOrEmpty(p) || !p.StartsWith("Assets/_Project/Art/Proto2/", StringComparison.OrdinalIgnoreCase)) return;
                    // Skip giant full-screen splash/menu boards from the icon atlas so the atlas stays tiny.
                    if (p.IndexOf("splash_art", StringComparison.OrdinalIgnoreCase) >= 0
                        || p.IndexOf("menu_art", StringComparison.OrdinalIgnoreCase) >= 0) return;
                    string key = p + ":" + sp.name;
                    if (seen.Add(key)) keep.Add(sp);
                }

                KeepSprite(cat.vpHero); KeepSprite(cat.vpPanel); KeepSprite(cat.vpButton);
                KeepSprite(cat.vpHeader); KeepSprite(cat.vpRug);
                KeepSprite(cat.vp2Header); KeepSprite(cat.vp2ButtonMaroon);
                KeepSprite(cat.vp2Card); KeepSprite(cat.vp2Divider);
                KeepSprite(cat.p22Carpet); KeepSprite(cat.p22Hedge); KeepSprite(cat.p22Neighbour);
                KeepSprite(cat.p23CheckoutIcon); KeepSprite(cat.dockStaffIcon); KeepSprite(cat.dockShopIcon);
                if (cat.p22DockIcons != null) foreach (var s in cat.p22DockIcons) KeepSprite(s);
                if (cat.p22ProductIcons != null) foreach (var s in cat.p22ProductIcons) KeepSprite(s);
                if (cat.p23FixtureIcons != null) foreach (var s in cat.p23FixtureIcons) KeepSprite(s);
                if (cat.p23DecorIcons != null) foreach (var s in cat.p23DecorIcons) KeepSprite(s);

                if (keep.Count > 0) atlas.Add(keep.ToArray());
                afterPack = keep.Count;
                EditorUtility.SetDirty(atlas);
                SpriteAtlasUtility.PackAtlases(new[] { atlas }, BuildTarget.Android);
            }

            AssetDatabase.SaveAssets();
            Debug.Log($"RB_PRUNE rivalRemoved={rivalRemoved} atlasPackables={beforePack}->{afterPack}");
        }
    }
}
