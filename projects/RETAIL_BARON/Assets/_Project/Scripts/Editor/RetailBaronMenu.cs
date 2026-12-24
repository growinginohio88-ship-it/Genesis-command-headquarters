using System.IO;
using RetailBaron.Core;
using RetailBaron.Data;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store;
using RetailBaron.UI;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace RetailBaron.EditorTools
{
    /// <summary>One-click setup so the greybox slice runs right after cloning.</summary>
    public static class RetailBaronMenu
    {
        const string DataDir = "Assets/_Project/Data";
        const string SceneDir = "Assets/_Project/Scenes";

        [MenuItem("Retail Baron/1. Create Economy and Art Catalog assets")]
        public static void CreateAssets()
        {
            Directory.CreateDirectory(DataDir);
            CreateIfMissing<EconomyAsset>(DataDir + "/Economy.asset");
            var cat = CreateIfMissing<ArtCatalog>(DataDir + "/ArtCatalog.asset");
            var bank = CreateIfMissing<SoundBank>(DataDir + "/SoundBank.asset");
            if (cat.sounds == null) { cat.sounds = bank; EditorUtility.SetDirty(cat); }
            EnsureUrpAsset();
            AssetDatabase.SaveAssets();
        }

        /// <summary>Creates and assigns a URP pipeline asset if the project has none (the Universal 3D template normally does this).</summary>
        static void EnsureUrpAsset()
        {
            if (GraphicsSettings.defaultRenderPipeline != null) return;
            const string dir = "Assets/_Project/Settings";
            Directory.CreateDirectory(dir);
            // The project ships RetailBaron_URP.asset (assigned in Graphics and Quality settings); reuse it rather than making a second one.
            var shipped = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(dir + "/RetailBaron_URP.asset");
            if (shipped != null) { AssignUrp(shipped); return; }
            var rendererData = AssetDatabase.LoadAssetAtPath<UniversalRendererData>(dir + "/URP_Renderer.asset");
            if (rendererData == null)
            {
                rendererData = ScriptableObject.CreateInstance<UniversalRendererData>();
                AssetDatabase.CreateAsset(rendererData, dir + "/URP_Renderer.asset");
            }
            var urp = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(dir + "/URP_Mobile.asset");
            if (urp == null)
            {
                urp = UniversalRenderPipelineAsset.Create(rendererData);
                AssetDatabase.CreateAsset(urp, dir + "/URP_Mobile.asset");
            }
            AssignUrp(urp);
        }

        static void AssignUrp(UniversalRenderPipelineAsset urp)
        {
            GraphicsSettings.defaultRenderPipeline = urp;
            int previousLevel = QualitySettings.GetQualityLevel();
            for (int i = 0; i < QualitySettings.names.Length; i++)
            {
                QualitySettings.SetQualityLevel(i, false);
                QualitySettings.renderPipeline = urp;
            }
            QualitySettings.SetQualityLevel(previousLevel, false);
            Debug.Log("Retail Baron: assigned URP pipeline asset " + AssetDatabase.GetAssetPath(urp));
        }

        static T CreateIfMissing<T>(string path) where T : ScriptableObject
        {
            var existing = AssetDatabase.LoadAssetAtPath<T>(path);
            if (existing != null) return existing;
            var a = ScriptableObject.CreateInstance<T>();
            AssetDatabase.CreateAsset(a, path);
            return a;
        }

        [MenuItem("Retail Baron/2. Build greybox Store scene")]
        public static void BuildStoreScene()
        {
            CreateAssets();
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
            var cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color32(0x0B, 0x11, 0x20, 0xFF); // ink navy from the master palette
            cam.fieldOfView = 38;
            camGo.transform.position = new Vector3(0, 14, 14);
            camGo.transform.LookAt(Vector3.zero);

            var sun = new GameObject("Key Light").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.color = new Color32(0xFF, 0xF6, 0xE5, 0xFF); // warm key, per the handoff brief
            sun.intensity = 1.35f;
            sun.shadows = LightShadows.Soft;
            sun.shadowStrength = 0.7f;
            sun.transform.rotation = Quaternion.Euler(50, -30, 0);
            // Subtle depth fog in the brand ink-navy; the camera sits ~20 units out, so this
            // only softens the far edge of the floor (mobile-cheap, no post-processing).
            RenderSettings.fog = true;
            RenderSettings.fogColor = new Color32(0x0B, 0x11, 0x20, 0xFF);
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogStartDistance = 30f;
            RenderSettings.fogEndDistance = 75f;
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color32(0xE0, 0xF2, 0xFE, 0xFF);
            RenderSettings.ambientEquatorColor = new Color(0.6f, 0.62f, 0.68f);
            RenderSettings.ambientGroundColor = new Color32(0x47, 0x55, 0x69, 0xFF);

            var gameGo = new GameObject("Game");
            var loop = gameGo.AddComponent<GameLoop>();
            loop.economyAsset = AssetDatabase.LoadAssetAtPath<EconomyAsset>(DataDir + "/Economy.asset");
            var view = gameGo.AddComponent<StoreView>();
            view.game = loop;
            view.cam = cam;
            view.art = AssetDatabase.LoadAssetAtPath<ArtCatalog>(DataDir + "/ArtCatalog.asset");
            var art = view.art;
            var town = new GameObject("Town").AddComponent<TownView>();
            town.game = loop; town.store = view; town.art = art;
            var juice = new GameObject("Juice").AddComponent<JuiceDirector>();
            juice.game = loop; juice.store = view;
            var audio = new GameObject("Audio").AddComponent<AudioDirector>();
            audio.bank = art != null ? art.sounds : null;
            camGo.AddComponent<AudioListener>();
            var hud = new GameObject("HUD").AddComponent<GameHud>();
            hud.game = loop; hud.store = view; hud.town = town; hud.art = art;

            Directory.CreateDirectory(SceneDir);
            string path = SceneDir + "/Store.unity";
            EditorSceneManager.SaveScene(scene, path);
            var scenes = EditorBuildSettings.scenes;
            bool listed = false;
            foreach (var s in scenes) if (s.path == path) listed = true;
            if (!listed)
            {
                var list = new System.Collections.Generic.List<EditorBuildSettingsScene>(scenes) { new EditorBuildSettingsScene(path, true) };
                EditorBuildSettings.scenes = list.ToArray();
            }
            Debug.Log("Retail Baron: Store scene built at " + path + ". Press Play.");
        }

        static int _found;

        static GameObject Find(string name)
        {
            foreach (var guid in AssetDatabase.FindAssets(name + " t:GameObject", new[] { "Assets/_Project/Art" }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                if (Path.GetFileNameWithoutExtension(path) == name) return AssetDatabase.LoadAssetAtPath<GameObject>(path);
            }
            return null;
        }

        static GameObject Take(string name)
        {
            var g = Find(name);
            if (g != null) _found++; else Debug.Log("Art not found yet: " + name);
            return g;
        }

        /// <summary>Links the audio team's clips by the names in the SFX column of the juice spec. Empty slots play synth placeholders.</summary>
        static void FillSounds(SoundBank b)
        {
            // One clip per name; the package ships .ogg and .m4a copies of the same sounds, prefer .ogg.
            var byName = new System.Collections.Generic.Dictionary<string, string>();
            foreach (var guid in AssetDatabase.FindAssets("t:AudioClip", new[] { "Assets/_Project" }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                var n = Path.GetFileNameWithoutExtension(path);
                if (!byName.ContainsKey(n) || path.EndsWith(".ogg")) byName[n] = path;
            }
            var clips = new System.Collections.Generic.List<AudioClip>();
            foreach (var path in byName.Values) { var c = AssetDatabase.LoadAssetAtPath<AudioClip>(path); if (c != null) clips.Add(c); }
            clips.Sort((x, y) => string.CompareOrdinal(x.name, y.name));
            b.coinDrop = All(clips, "CoinDrop");
            b.scanBeep = All(clips, "ScanBeep");
            b.registerDrawer = One(clips, "RegisterDrawer");
            b.restockThud = One(clips, "RestockThud");
            b.uiError = One(clips, "UI_Error", "Error");
            b.walkoutGrumble = One(clips, "Walkout", "Grumble");
            b.stingGoal = One(clips, "Sting_Goal");
            b.stingTierUp = One(clips, "Sting_TierUp");
            b.stingBuyout = One(clips, "Sting_Buyout");
            b.stingFranchise = One(clips, "Sting_Franchise");
            b.doorChime = One(clips, "DoorChime");
            b.uiPurchase = One(clips, "UI_Purchase", "Purchase");
            b.uiTap = One(clips, "UI_Tap", "UI_Click", "Tap");
            b.rushHourLoop = One(clips, "RushHour");
            b.music = One(clips, "Music", "Theme", "BGM");
            EditorUtility.SetDirty(b);
            Debug.Log($"Retail Baron: Sound Bank linked from {clips.Count} clips. Empty slots use placeholders.");
        }

        static AudioClip One(System.Collections.Generic.List<AudioClip> clips, params string[] keys)
        {
            foreach (var k in keys) foreach (var c in clips) if (c.name.IndexOf(k, System.StringComparison.OrdinalIgnoreCase) >= 0) return c;
            return null;
        }

        static AudioClip[] All(System.Collections.Generic.List<AudioClip> clips, string key) =>
            clips.FindAll(c => c.name.IndexOf(key, System.StringComparison.OrdinalIgnoreCase) >= 0).ToArray();

        static string[] RivalPrefixes(string id)
        {
            switch (id)
            {
                case "voltage": return new[] { "RB_RIV_VE_", "RB_RIV_Voltage" };
                case "pagequill": return new[] { "RB_RIV_PQ_", "RB_RIV_PageQuill" };
                case "bloom": return new[] { "RB_RIV_BS_", "RB_RIV_BloomStem" };
            }
            return new[] { "RB_RIV_" + id };
        }

        /// <summary>Every model under Art/ whose file name starts with the prefix, one per name.</summary>
        static System.Collections.Generic.List<GameObject> FindAllStartingWith(string prefix)
        {
            var list = new System.Collections.Generic.List<GameObject>();
            var seen = new System.Collections.Generic.HashSet<string>();
            foreach (var guid in AssetDatabase.FindAssets(prefix + " t:GameObject", new[] { "Assets/_Project/Art" }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                var n = Path.GetFileNameWithoutExtension(path);
                if (!n.StartsWith(prefix) || n.Contains("Outlined")
                    || n.EndsWith("_LOD1", System.StringComparison.OrdinalIgnoreCase)
                    || n.IndexOf("Store_Assembled", System.StringComparison.OrdinalIgnoreCase) >= 0
                    || !seen.Add(n)) continue;
                list.Add(AssetDatabase.LoadAssetAtPath<GameObject>(path));
            }
            list.Sort((a, b) => string.CompareOrdinal(a.name, b.name));
            return list;
        }

        static readonly string[] KitPartTags = { "_Body", "_Bottom", "_Hair", "_Acc", "_Face", "_Top", "_Shoe", "_Prop" };

        static bool IsKitPart(string name)
        {
            foreach (var t in KitPartTags) if (name.Contains(t)) return true;
            return false;
        }

        [MenuItem("Retail Baron/3. Auto-fill Art Catalog from imported art")]
        public static void AutoFillArtCatalog()
        {
            CreateAssets();
            var cat = AssetDatabase.LoadAssetAtPath<ArtCatalog>(DataDir + "/ArtCatalog.asset");
            var econ = AssetDatabase.LoadAssetAtPath<EconomyAsset>(DataDir + "/Economy.asset");
            var e = econ != null ? econ.economy : EconomyDefaults.Create();

            _found = 0;

            var products = new System.Collections.Generic.List<ArtCatalog.ProductArt>();
            foreach (var p in e.products)
                products.Add(new ArtCatalog.ProductArt { productId = p.id, prefab = Take("RB_PRD_" + ArtCatalog.PascalKey(p.name)) });
            cat.products = products.ToArray();

            cat.gondolaPerDepartment = new GameObject[e.departments.Count];
            foreach (var d in e.departments)
                if (d.row >= 0 && d.row < cat.gondolaPerDepartment.Length)
                    cat.gondolaPerDepartment[d.row] = Take("RB_ENV_Gondola_" + ArtCatalog.PascalKey(d.name));

            cat.floorTilePerTier = new GameObject[e.tiers.Count];
            for (int t = 1; t <= e.tiers.Count; t++) cat.floorTilePerTier[t - 1] = Take("RB_ENV_FloorTier" + t);

            cat.register = Take("RB_ENV_CheckoutLane");
            cat.lowStockMarker = Take("RB_ENV_MarkerLowStock");
            cat.patienceGreen = Take("RB_ENV_PatienceBubbleGreen");
            cat.patienceYellow = Take("RB_ENV_PatienceBubbleYellow");
            cat.patienceRed = Take("RB_ENV_PatienceBubbleRed");
            cat.baron = Take("RB_CHR_Baron");
            cat.cashier = Take("RB_CHR_Cashier_Variant1");
            cat.stocker = Take("RB_CHR_Stocker_Variant1");
            cat.basketProp = Find("RB_CHR_PropBasketFull");
            cat.paperBagProp = Find("RB_CHR_PropPaperBag");
            cat.handbagProp = Find("RB_CHR_Shopper_AccHandbag");
            cat.baronWelcome = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/_Project/Art/Drive/WO-01_Baron_Brand/RB_UI_BaronPortrait_Welcome.png");
            cat.baronDelighted = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/_Project/Art/Drive/WO-01_Baron_Brand/RB_UI_BaronPortrait_Delighted.png");
            cat.baronThinking = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/_Project/Art/Drive/WO-01_Baron_Brand/RB_UI_BaronPortrait_Thinking.png");
            cat.baronWorried = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/_Project/Art/Drive/WO-01_Baron_Brand/RB_UI_BaronPortrait_Worried.png");

            // Dressing: department signs, decals, entrance, decor
            int depts = e.departments.Count;
            cat.deptSign = new GameObject[depts]; cat.deptSignLocked = new GameObject[depts]; cat.floorDecal = new GameObject[depts];
            foreach (var d in e.departments)
            {
                if (d.row < 0 || d.row >= depts) continue;
                string key = ArtCatalog.PascalKey(d.name);
                cat.deptSign[d.row] = Take("RB_ENV_DeptSign_" + key);
                cat.deptSignLocked[d.row] = Find("RB_ENV_DeptSign_" + key + "Locked");
                cat.floorDecal[d.row] = Find("RB_ENV_FloorDecal_" + key);
            }
            cat.entranceFrame = Take("RB_ENV_EntranceFrame");
            cat.entranceDoorL = Find("RB_ENV_EntranceDoorL");
            cat.entranceDoorR = Find("RB_ENV_EntranceDoorR");
            cat.decor = FindAllStartingWith("RB_ENV_Decor").ToArray();

            // Town: rival art by prefix (WO-06 Voltage, WO-07 Page & Quill and Bloom & Stem, plus legacy aliases)
            var rivals = new System.Collections.Generic.List<ArtCatalog.RivalArt>();
            foreach (var r in e.rivals)
            {
                var ra = new ArtCatalog.RivalArt { rivalId = r.id };
                var fixtures = new System.Collections.Generic.List<GameObject>();
                foreach (var prefix in RivalPrefixes(r.id))
                    foreach (var go in FindAllStartingWith(prefix))
                    {
                        string n = go.name;
                        if (n.Contains("Outlined") || IsKitPart(n)) continue;
                        if (n.Contains("Counter") || n.Contains("CheckoutDesk")) { if (ra.counter == null) ra.counter = go; }
                        else if (n.Contains("Storefront")) { if (ra.storefront == null) ra.storefront = go; }
                        // No dedicated storefront models exist in the art delivery; a rival's
                        // sign is its storefront dressing, shown over the entrance banner.
                        else if (n.Contains("Sign")) { if (ra.storefront == null) ra.storefront = go; }
                        else if (n.Contains("Wall") || n.Contains("Nook") || n.Contains("Floor")) continue;
                        else if (!fixtures.Exists(f => f.name == n)) fixtures.Add(go);
                    }
                ra.fixtures = fixtures.ToArray();
                if (ra.counter != null) _found++;
                _found += fixtures.Count;
                rivals.Add(ra);
            }
            cat.rivals = rivals.ToArray();

            cat.displayFont = AssetDatabase.LoadAssetAtPath<Font>("Assets/_Project/Art/Fonts/Baloo2.ttf");
            cat.bodyFont = AssetDatabase.LoadAssetAtPath<Font>("Assets/_Project/Art/Fonts/Nunito.ttf");
            if (cat.sounds == null) cat.sounds = AssetDatabase.LoadAssetAtPath<SoundBank>(DataDir + "/SoundBank.asset");
            if (cat.sounds != null) FillSounds(cat.sounds);

            var shoppers = new System.Collections.Generic.List<GameObject>();
            var seen = new System.Collections.Generic.HashSet<string>();
            foreach (var guid in AssetDatabase.FindAssets("RB_CHR_Shopper t:GameObject", new[] { "Assets/_Project/Art" }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                var n = Path.GetFileNameWithoutExtension(path);
                // Whole shoppers only; the modular kit parts (Body/Bottom/Hair/Acc/Face) need assembling first.
                if (IsKitPart(n)) continue;
                // Shoppers use the plain mesh; the ink-outlined LOD0 versions are kept for close-ups and the Baron.
                if (n.Contains("Outlined")) continue;
                if (seen.Contains(n)) continue; // the same file can exist in Art/ and Art/Drive/
                seen.Add(n);
                shoppers.Add(AssetDatabase.LoadAssetAtPath<GameObject>(path));
            }
            cat.shoppers = shoppers.ToArray();

            EditorUtility.SetDirty(cat);
            AssetDatabase.SaveAssets();
            Debug.Log($"Retail Baron: Art Catalog filled ({_found} pieces found, {shoppers.Count} whole shoppers). Empty slots stay greybox.");
        }

        [MenuItem("Retail Baron/Run pacing bot (console)")]
        public static void RunPacingBot()
        {
            var e = EconomyDefaults.Create();
            var econ = AssetDatabase.LoadAssetAtPath<EconomyAsset>(DataDir + "/Economy.asset");
            if (econ != null) e = econ.economy;
            foreach (var p in new[] { PlaytestBot.Active, PlaytestBot.Casual })
            {
                var r = PlaytestBot.Run(e, p, 45, 1);
                Debug.Log($"[{p.Name}] chain: {(r.ChainMinutes.HasValue ? r.ChainMinutes.Value.ToString("0.0") + " min" : "did not finish")}, walkouts {r.Walkouts}, sold out {r.Soldouts}, rushes {r.Rushes}");
            }
        }

        [MenuItem("Retail Baron/Delete local save")]
        public static void DeleteSave() { SaveService.Delete(); Debug.Log("Retail Baron: save deleted."); }
    }
}
