using System.Collections.Generic;
using RetailBaron.Data;
using RetailBaron.Simulation;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Visual Pass one-click setup (2026-12-17): imports the generated imperial art with the
    /// right types/compression, fills the ArtCatalog's Visual Pass slots (incl. the new Baron
    /// portraits and the outlined high-detail Baron), fills the shipped Economy asset's
    /// decor/rank/rep data, sets v1.2 branding + hero splash + maroon/gold icon, and grades
    /// the Store scene (URP Volume: saturation/contrast/vignette + warm fog/clear colour).
    /// Idempotent — safe to run repeatedly.
    /// </summary>
    public static class VisualPassSetup
    {
        const string Dir = "Assets/_Project/Art/VisualPass";
        const string DataDir = "Assets/_Project/Data";

        [MenuItem("Retail Baron/5. Visual Pass setup (art, economy, grade, v1.2)")]
        public static void ApplyAll()
        {
            ImportArt();
            FillCatalog();
            FillEconomy();
            Branding();
            GradeScene();
            AssetDatabase.SaveAssets();
            Debug.Log("RB_VP_SETUP done");
        }

        static void SetImporter(string file, TextureImporterType type, int maxSize, bool alpha = false,
            TextureImporterFormat fmt = TextureImporterFormat.ASTC_6x6, Vector4 border = default, bool repeat = false)
        {
            string path = Dir + "/" + file;
            var imp = AssetImporter.GetAtPath(path) as TextureImporter;
            if (imp == null) { Debug.LogError("RB_VP_SETUP missing art " + path); return; }
            imp.textureType = type;
            imp.maxTextureSize = maxSize;
            imp.mipmapEnabled = true;
            imp.alphaIsTransparency = alpha;
            imp.wrapMode = repeat ? TextureWrapMode.Repeat : TextureWrapMode.Clamp;
            if (type == TextureImporterType.Sprite) imp.spriteBorder = border;
            imp.SaveAndReimport();
            // Unity 6.3 dropped TextureImporter.GetPlatformSettings; write the Android
            // platform-settings entry through the serialized importer instead.
            var so = new SerializedObject(imp);
            var arr = so.FindProperty("m_PlatformSettings");
            SerializedProperty entry = null;
            for (int i = 0; i < arr.arraySize; i++)
            {
                var el = arr.GetArrayElementAtIndex(i);
                if (el.FindPropertyRelative("m_BuildTarget").stringValue == "Android") { entry = el; break; }
            }
            if (entry == null)
            {
                arr.arraySize++;
                entry = arr.GetArrayElementAtIndex(arr.arraySize - 1);
                entry.FindPropertyRelative("m_BuildTarget").stringValue = "Android";
            }
            entry.FindPropertyRelative("m_Overridden").boolValue = true;
            entry.FindPropertyRelative("m_MaxTextureSize").intValue = maxSize;
            entry.FindPropertyRelative("m_TextureFormat").intValue = (int)fmt;
            entry.FindPropertyRelative("m_CompressionQuality").intValue = 100;
            so.ApplyModifiedPropertiesWithoutUndo();
            imp.SaveAndReimport();
        }

        static void ImportArt()
        {
            SetImporter("RB_VP_Hero.png", TextureImporterType.Sprite, 2048);
            foreach (var m in new[] { "Welcome", "Delighted", "Thinking", "Worried" })
                SetImporter("RB_VP_Portrait_" + m + ".png", TextureImporterType.Default, 1024);
            SetImporter("RB_VP_Panel.png", TextureImporterType.Sprite, 1024, border: new Vector4(120, 120, 120, 120));
            SetImporter("RB_VP_Button.png", TextureImporterType.Sprite, 512, alpha: true, border: new Vector4(100, 60, 100, 60));
            SetImporter("RB_VP_Header.png", TextureImporterType.Sprite, 1024, alpha: true);
            SetImporter("RB_VP_Crest.png", TextureImporterType.Sprite, 1024, alpha: true);
            SetImporter("RB_VP_Rug.png", TextureImporterType.Sprite, 1024, alpha: true);
            SetImporter("RB_VP_TownBackdrop.png", TextureImporterType.Sprite, 2048);
            SetImporter("RB_VP_Floor.png", TextureImporterType.Default, 1024, repeat: true);
            SetImporter("RB_VP_Wall.png", TextureImporterType.Default, 1024, repeat: true);
            foreach (var s in new[] { "FreshMarket", "PantryDrinks", "Bakery", "BaronsReserve", "Voltage", "PageQuill", "Bloom" })
                SetImporter("RB_VP_Sign_" + s + ".png", TextureImporterType.Sprite, 1024, alpha: true);
            SetImporter("RB_VP_Icon.png", TextureImporterType.Default, 1024);
            SetImporter("RB_VP2_Header.png", TextureImporterType.Sprite, 1536, alpha: true);
            SetImporter("RB_VP2_ButtonMaroon.png", TextureImporterType.Sprite, 1024, alpha: true, border: new Vector4(150, 90, 150, 90));
            SetImporter("RB_VP2_Card.png", TextureImporterType.Sprite, 1024, alpha: true, border: new Vector4(90, 110, 90, 90));
            SetImporter("RB_VP2_Divider.png", TextureImporterType.Sprite, 1536, border: new Vector4(300, 40, 300, 40));
            SetImporter("RB_VP_Portrait_Tipping.png", TextureImporterType.Default, 1024);
            SetImporter("RB_VP_Tex_Wood.png", TextureImporterType.Default, 1024, repeat: true);
            SetImporter("RB_VP_Tex_Asphalt.png", TextureImporterType.Default, 1024, repeat: true);
            SetImporter("RB_VP_Tex_Pegboard.png", TextureImporterType.Default, 1024, repeat: true);
            SetImporter("RB_VP_IconBG.png", TextureImporterType.Default, 512);
            // Floor/wall need anisotropy for glancing angles.
            foreach (var f in new[] { "RB_VP_Floor.png", "RB_VP_Wall.png" })
            {
                var imp = AssetImporter.GetAtPath(Dir + "/" + f) as TextureImporter;
                if (imp != null) { imp.anisoLevel = 4; imp.SaveAndReimport(); }
            }
            AssetDatabase.Refresh();
        }

        static Sprite Spr(string file) => AssetDatabase.LoadAssetAtPath<Sprite>(Dir + "/" + file);
        static Texture2D Tex(string file) => AssetDatabase.LoadAssetAtPath<Texture2D>(Dir + "/" + file);

        static void FillCatalog()
        {
            var cat = AssetDatabase.LoadAssetAtPath<ArtCatalog>(DataDir + "/ArtCatalog.asset");
            if (cat == null) { Debug.LogError("RB_VP_SETUP ArtCatalog.asset missing"); return; }
            cat.vpHero = Spr("RB_VP_Hero.png");
            cat.vpPanel = Spr("RB_VP_Panel.png");
            cat.vpButton = Spr("RB_VP_Button.png");
            cat.vpHeader = Spr("RB_VP_Header.png");
            cat.vpCrest = Spr("RB_VP_Crest.png");
            cat.vpRug = Spr("RB_VP_Rug.png");
            cat.vpTownBackdrop = Spr("RB_VP_TownBackdrop.png");
            cat.vp2Header = Spr("RB_VP2_Header.png");
            cat.baronTipping = Tex("RB_VP_Portrait_Tipping.png");
            cat.vpWoodTex = Tex("RB_VP_Tex_Wood.png");
            cat.vpAsphaltTex = Tex("RB_VP_Tex_Asphalt.png");
            cat.vpPegboardTex = Tex("RB_VP_Tex_Pegboard.png");
            cat.vp2ButtonMaroon = Spr("RB_VP2_ButtonMaroon.png");
            cat.vp2Card = Spr("RB_VP2_Card.png");
            cat.vp2Divider = Spr("RB_VP2_Divider.png");
            cat.vpFloorTex = Tex("RB_VP_Floor.png");
            cat.vpWallTex = Tex("RB_VP_Wall.png");
            cat.vpDeptSigns = new[]
            {
                Spr("RB_VP_Sign_FreshMarket.png"), Spr("RB_VP_Sign_PantryDrinks.png"),
                Spr("RB_VP_Sign_Bakery.png"), Spr("RB_VP_Sign_BaronsReserve.png"),
            };
            cat.vpRivalSigns = new[]
            {
                Spr("RB_VP_Sign_Voltage.png"), Spr("RB_VP_Sign_PageQuill.png"), Spr("RB_VP_Sign_Bloom.png"),
            };
            // New imperial portraits replace the WO-01 set in the same slots.
            cat.baronWelcome = Tex("RB_VP_Portrait_Welcome.png");
            cat.baronDelighted = Tex("RB_VP_Portrait_Delighted.png");
            cat.baronThinking = Tex("RB_VP_Portrait_Thinking.png");
            cat.baronWorried = Tex("RB_VP_Portrait_Worried.png");
            // Highest-detail Baron for the in-store figure.
            foreach (var guid in AssetDatabase.FindAssets("RB_CHR_Baron_Outlined", new[] { "Assets/_Project/Art" }))
            {
                var go = AssetDatabase.LoadAssetAtPath<GameObject>(AssetDatabase.GUIDToAssetPath(guid));
                if (go != null) { cat.baronHi = go; break; }
            }
            EditorUtility.SetDirty(cat);
            Debug.Log("RB_VP_SETUP catalog filled (hero=" + (cat.vpHero != null) + ", signs=" + cat.vpDeptSigns.Length
                + ", baronHi=" + (cat.baronHi != null) + ", floor=" + (cat.vpFloorTex != null) + ")");
        }

        static void FillEconomy()
        {
            var asset = AssetDatabase.LoadAssetAtPath<EconomyAsset>(DataDir + "/Economy.asset");
            if (asset == null) { Debug.LogError("RB_VP_SETUP Economy.asset missing"); return; }
            var e = asset.economy;
            var d = EconomyDefaults.Create();
            bool dirty = false;
            if (e.decor == null || e.decor.Count == 0) { e.decor = new List<DecorDef>(d.decor); dirty = true; }
            // Expansion sync: departments/products/slots/campaigns are data — when the
            // defaults grow, the shipped asset grows with them (single source of truth).
            if (e.departments.Count != d.departments.Count || e.products.Count != d.products.Count
                || e.shelfSlots.Count != d.shelfSlots.Count || e.campaigns == null || e.campaigns.Count != d.campaigns.Count)
            {
                e.departments = new List<DepartmentDef>(d.departments);
                e.products = new List<ProductDef>(d.products);
                e.shelfSlots = new List<ShelfSlotDef>(d.shelfSlots);
                e.campaigns = new List<CampaignDef>(d.campaigns);
                e.shelfRows = d.shelfRows;
                dirty = true;
            }
            if (e.rankBonuses == null || e.rankBonuses.Count == 0) { e.rankBonuses = new List<RankBonusDef>(d.rankBonuses); dirty = true; }
            if (e.rep == null) { e.rep = d.rep; dirty = true; }
            // Sync upgrade descriptions so shop cards state the visible effect.
            foreach (var u in e.upgrades)
            {
                var du = d.upgrades.Find(x => x.id == u.id);
                if (du != null && du.desc != u.desc) { u.desc = du.desc; dirty = true; }
            }
            if (dirty) EditorUtility.SetDirty(asset);
            Debug.Log($"RB_VP_SETUP economy: decor={e.decor.Count}, rankBonuses={e.rankBonuses.Count}, rep={(e.rep != null)}");
        }

        static SerializedObject PlayerSettingsSO() =>
            new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/ProjectSettings.asset")[0]);

        static void Branding()
        {
            PlayerSettings.bundleVersion = "1.2";
            PlayerSettings.Android.bundleVersionCode = 3;
            var hero = Spr("RB_VP_Hero.png");
            var heroTex = Tex("RB_VP_Hero.png");
            var icon = Tex("RB_VP_Icon.png");
            var iconBg = Tex("RB_VP_IconBG.png");
            var so = PlayerSettingsSO();
            if (hero != null)
            {
                var logos = so.FindProperty("m_SplashScreenLogos");
                logos.arraySize = 1;
                var el = logos.GetArrayElementAtIndex(0);
                var logoProp = el.FindPropertyRelative("m_Logo");
                var durProp = el.FindPropertyRelative("m_Duration");
                if (logoProp != null) logoProp.objectReferenceValue = hero;
                if (durProp != null) durProp.floatValue = 2f;
                var androidSplash = so.FindProperty("androidSplashScreen");
                if (androidSplash != null && heroTex != null) androidSplash.objectReferenceValue = heroTex;
            }
            if (icon != null && iconBg != null)
            {
                var platforms = so.FindProperty("m_BuildTargetPlatformIcons");
                for (int i = 0; i < platforms.arraySize; i++)
                {
                    var el = platforms.GetArrayElementAtIndex(i);
                    if (el.FindPropertyRelative("m_BuildTarget").stringValue != "Android") continue;
                    var icons = el.FindPropertyRelative("m_Icons");
                    for (int j = 0; j < icons.arraySize; j++)
                    {
                        var entry = icons.GetArrayElementAtIndex(j);
                        int kind = entry.FindPropertyRelative("m_Kind").intValue;
                        var texs = entry.FindPropertyRelative("m_Textures");
                        if (kind == 2) { texs.arraySize = 2; texs.GetArrayElementAtIndex(0).objectReferenceValue = iconBg; texs.GetArrayElementAtIndex(1).objectReferenceValue = icon; }
                        else { texs.arraySize = 1; texs.GetArrayElementAtIndex(0).objectReferenceValue = icon; }
                    }
                }
            }
            so.ApplyModifiedPropertiesWithoutUndo();
            Debug.Log("RB_VP_SETUP branding: v1.2/code 3, splash=hero, icon set");
        }

        static void GradeScene()
        {
            var scene = EditorSceneManager.OpenScene("Assets/_Project/Scenes/Store.unity");
            var cam = Camera.main;
            if (cam != null) cam.backgroundColor = new Color32(0x2A, 0x0E, 0x16, 0xFF); // warm imperial dark
            // Tame the December lighting for the bright imperial floor: softer key, warmer ambient.
            foreach (var l in Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
                if (l.type == LightType.Directional) l.intensity = 1.15f;
            RenderSettings.ambientSkyColor = new Color32(0xCF, 0xC4, 0xB0, 0xFF);
            RenderSettings.ambientEquatorColor = new Color(0.45f, 0.42f, 0.40f);
            RenderSettings.fog = true;
            RenderSettings.fogColor = new Color32(0x3A, 0x1A, 0x12, 0xFF);
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogStartDistance = 34f;
            RenderSettings.fogEndDistance = 85f;

            var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>("Assets/_Project/Settings/VP_Grade.asset");
            if (profile == null)
            {
                profile = ScriptableObject.CreateInstance<VolumeProfile>();
                AssetDatabase.CreateAsset(profile, "Assets/_Project/Settings/VP_Grade.asset");
            }
            if (!profile.TryGet(out ColorAdjustments ca)) ca = profile.Add<ColorAdjustments>(true);
            ca.active = true;
            ca.saturation.Override(12f);
            ca.contrast.Override(10f);
            ca.postExposure.Override(0f);
            if (!profile.TryGet(out Vignette vg)) vg = profile.Add<Vignette>(true);
            vg.active = true;
            vg.intensity.Override(0.3f);
            vg.smoothness.Override(0.65f);
            EditorUtility.SetDirty(profile);

            var existing = Object.FindFirstObjectByType<Volume>();
            if (existing == null)
            {
                var go = new GameObject("Grade Volume");
                var vol = go.AddComponent<Volume>();
                vol.isGlobal = true;
                vol.priority = 10;
                vol.sharedProfile = profile;
            }
            else existing.sharedProfile = profile;
            EditorSceneManager.SaveScene(scene);
            Debug.Log("RB_VP_SETUP scene graded (volume + warm fog/clear)");
        }
    }
}
