using RetailBaron.Data;
using RetailBaron.Simulation;
using UnityEditor;
using UnityEngine;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// 2026-12-17 revamp one-click setup: company/version branding, the Baron app icon
    /// (Android adaptive + legacy + default) and splash logo from the WO-01 brand art,
    /// and a sanity pass that fills the pricing fields on the shipped Economy asset
    /// (assets serialized before pricing existed would otherwise carry zeros).
    /// </summary>
    public static class RevampSetup
    {
        const string BrandDir = "Assets/_Project/Art/Drive/WO-01_Baron_Brand";

        [MenuItem("Retail Baron/4. Revamp setup (branding, icon, economy)")]
        public static void ApplyAll()
        {
            PlayerSettings.companyName = "Genesis Entertainment";
            PlayerSettings.productName = "Retail Baron";
            PlayerSettings.bundleVersion = "1.1";
            PlayerSettings.Android.bundleVersionCode = 2;
            PlayerSettings.Android.forceInternetPermission = false;
            PlayerSettings.Android.forceSDCardPermission = false;
            // Unity 6.3 has no managed setter for this; write the serialized field directly.
            var psSo = PlayerSettingsSO();
            var cmm = psSo.FindProperty("useCustomMainManifest");
            if (cmm != null) { cmm.boolValue = true; psSo.ApplyModifiedPropertiesWithoutUndo(); } // Assets/Plugins/Android/AndroidManifest.xml (offline: strips INTERNET)
            else Debug.LogError("RB_REVAMP useCustomMainManifest property not found");
            Debug.Log("RB_REVAMP company=" + PlayerSettings.companyName + " version=" + PlayerSettings.bundleVersion + " code=" + PlayerSettings.Android.bundleVersionCode);

            ApplyIcons();
            ApplySplash();
            FixEconomy();
            AssetDatabase.SaveAssets();
        }

        static Texture2D Tex(string name) => AssetDatabase.LoadAssetAtPath<Texture2D>(BrandDir + "/" + name);

        static SerializedObject PlayerSettingsSO() =>
            new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]);

        // Unity 6.3 removed the old PlatformIconKind API surface this was written against, so the
        // icons are written through the serialized PlayerSettings instead: Android entries with
        // m_Kind 2 are adaptive icons (foreground + background), m_Kind 1 is the legacy icon.
        static void ApplyIcons()
        {
            var fg = Tex("RB_UI_AppIcon_AndroidAdaptive_Foreground_432.png");
            var bg = Tex("RB_UI_AppIcon_AndroidAdaptive_Background_432.png");
            var full = Tex("RB_UI_AppIcon_1024.png");
            if (fg == null || bg == null || full == null)
            {
                Debug.LogError("RB_REVAMP icon art missing (fg/bg/1024) — icons not changed");
                return;
            }
            var so = PlayerSettingsSO();
            var platforms = so.FindProperty("m_BuildTargetPlatformIcons");
            int adaptive = 0, legacy = 0;
            for (int i = 0; i < platforms.arraySize; i++)
            {
                var el = platforms.GetArrayElementAtIndex(i);
                if (el.FindPropertyRelative("m_BuildTarget").stringValue != "Android") continue;
                var icons = el.FindPropertyRelative("m_Icons");
                for (int j = 0; j < icons.arraySize; j++)
                {
                    var icon = icons.GetArrayElementAtIndex(j);
                    int kind = icon.FindPropertyRelative("m_Kind").intValue;
                    var texs = icon.FindPropertyRelative("m_Textures");
                    if (kind == 2)
                    {
                        // Unity serializes adaptive layers as [background, foreground] — verified
                        // against the first revamp APK, where fg/bg came out swapped on device.
                        texs.arraySize = 2;
                        texs.GetArrayElementAtIndex(0).objectReferenceValue = bg;
                        texs.GetArrayElementAtIndex(1).objectReferenceValue = fg;
                        adaptive++;
                    }
                    else
                    {
                        texs.arraySize = 1;
                        texs.GetArrayElementAtIndex(0).objectReferenceValue = full;
                        legacy++;
                    }
                }
            }
            so.ApplyModifiedPropertiesWithoutUndo();
            Debug.Log($"RB_REVAMP icons set: {adaptive} adaptive entries, {legacy} legacy entries");
        }

        static void ApplySplash()
        {
            string path = BrandDir + "/RB_UI_BaronPortrait_Welcome.png";
            var importer = AssetImporter.GetAtPath(path) as TextureImporter;
            if (importer != null && importer.textureType != TextureImporterType.Sprite)
            {
                importer.textureType = TextureImporterType.Sprite;
                importer.SaveAndReimport();
            }
            var sprite = AssetDatabase.LoadAssetAtPath<Sprite>(path);
            var tex = Tex("RB_UI_BaronPortrait_Welcome.png");
            if (sprite == null || tex == null) { Debug.LogError("RB_REVAMP splash portrait did not import"); return; }
            var so = PlayerSettingsSO();
            var logos = so.FindProperty("m_SplashScreenLogos");
            logos.arraySize = 1;
            var el = logos.GetArrayElementAtIndex(0);
            var logoProp = el.FindPropertyRelative("m_Logo");
            var durProp = el.FindPropertyRelative("m_Duration");
            if (logoProp != null) logoProp.objectReferenceValue = sprite;
            if (durProp != null) durProp.floatValue = 2f;
            var androidSplash = so.FindProperty("androidSplashScreen");
            if (androidSplash != null) androidSplash.objectReferenceValue = tex;
            so.ApplyModifiedPropertiesWithoutUndo();
            Debug.Log("RB_REVAMP splash logo + Android splash set to Baron portrait");
        }

        static void FixEconomy()
        {
            var asset = AssetDatabase.LoadAssetAtPath<EconomyAsset>("Assets/_Project/Data/Economy.asset");
            if (asset == null) { Debug.LogError("RB_REVAMP Economy.asset not found"); return; }
            var e = asset.economy;
            if (e.priceStep <= 0 || e.priceElasticity <= 0 || e.priceMaxMult <= 1f)
            {
                var d = EconomyDefaults.Create();
                e.priceStep = d.priceStep; e.priceMinMult = d.priceMinMult; e.priceMaxMult = d.priceMaxMult;
                e.priceElasticity = d.priceElasticity; e.priceDemandFloor = d.priceDemandFloor; e.priceDemandCeil = d.priceDemandCeil;
                EditorUtility.SetDirty(asset);
                Debug.Log("RB_REVAMP Economy.asset pricing fields were empty — filled from defaults");
            }
            else Debug.Log($"RB_REVAMP Economy.asset pricing ok (step {e.priceStep}, band {e.priceMinMult}..{e.priceMaxMult}, elasticity {e.priceElasticity})");
        }
    }
}
