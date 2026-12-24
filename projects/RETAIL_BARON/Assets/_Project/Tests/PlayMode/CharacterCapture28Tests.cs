using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using RetailBaron.Store.LowPoly;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// Revamp 2.8 workstream 1 (CHARACTERS) — proof frames + shipped-path wiring.
    /// Frames are rendered through a dedicated camera + RenderTexture at phone
    /// portrait size (810×1440) with the ProofCaptureTests variance assertion
    /// (a flat/blank frame fails loudly), and saved to RB_W1_DIR (default
    /// ~/workspace/retail-baron/revamp-2.8/w1_frames):
    ///   Baron Young/Middle/Elder (Classic), Shopkeeper (hat-tip), Ceremonial,
    ///   Elder Winter Market, a face zoom, a mixed shopper crowd, the archetype
    ///   lineup (Regular / BigSpender / Thief / Browser / Family) and the staff
    ///   line (cashier / stocker / manager / guard).
    /// The second test boots the real Store scene and proves the shipped wiring:
    /// a spawned thief wears the HOODED archetype build (not a tint wash) and a
    /// hired manager gets his floating MANAGER role label (R2-9).
    /// </summary>
    public class CharacterCapture28Tests
    {
        static string Dir => Environment.GetEnvironmentVariable("RB_W1_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/revamp-2.8/w1_frames");

        readonly System.Collections.Generic.List<GameObject> _spawned = new System.Collections.Generic.List<GameObject>();
        Camera _cam;

        GameObject Spawn(GameObject go, Vector3 pos)
        {
            go.transform.position = pos;
            _spawned.Add(go);
            return go;
        }

        void Stage()
        {
            // Backdrop + floor in palette materials, far from the store floor.
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.transform.position = new Vector3(60f, -0.01f, 40f);
            floor.transform.localScale = new Vector3(4f, 1f, 2f);
            floor.GetComponent<MeshRenderer>().sharedMaterial = LowPolyPalette.Mat(LowPolyPalette.CreamShade);
            _spawned.Add(floor);
            var back = GameObject.CreatePrimitive(PrimitiveType.Plane);
            back.transform.position = new Vector3(60f, 3f, 43.5f);
            back.transform.rotation = Quaternion.Euler(0f, 180f, 0f);
            back.transform.localScale = new Vector3(4f, 1f, 1.2f);
            back.GetComponent<MeshRenderer>().sharedMaterial = LowPolyPalette.MaroonMat;
            _spawned.Add(back);
            var lightGo = new GameObject("W1Light");
            var dl = lightGo.AddComponent<Light>();
            dl.type = LightType.Directional;
            dl.intensity = 1.6f;
            lightGo.transform.rotation = Quaternion.Euler(38f, -18f, 0f);
            _spawned.Add(lightGo);
            RenderSettings.ambientLight = new Color(0.55f, 0.52f, 0.5f);
            var camGo = new GameObject("W1Cam");
            _cam = camGo.AddComponent<Camera>();
            _cam.fieldOfView = 40f;
            _cam.nearClipPlane = 0.1f;
            _cam.farClipPlane = 100f;
            _cam.clearFlags = CameraClearFlags.SolidColor;
            _cam.backgroundColor = new Color(0.16f, 0.05f, 0.08f);
            _spawned.Add(camGo);
        }

        void Snap(string name, Vector3 camPos, Vector3 lookAt, float fov = 40f)
        {
            _cam.fieldOfView = fov;
            _cam.transform.position = camPos;
            _cam.transform.LookAt(lookAt);
            const int W = 810, H = 1440;
            var rt = new RenderTexture(W, H, 24);
            var prev = _cam.targetTexture;
            _cam.targetTexture = rt;
            _cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(W, H, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, W, H), 0, 0);
            tex.Apply();
            _cam.targetTexture = prev;
            RenderTexture.active = null;
            rt.Release();
            string path = Path.Combine(Dir, name + ".png");
            File.WriteAllBytes(path, tex.EncodeToPNG());
            var px = tex.GetPixels32();
            long sum = 0; int n = 0;
            for (int i = 0; i < px.Length; i += 977) { sum += px[i].r + px[i].g + px[i].b; n++; }
            double mean = sum / (double)(n * 3);
            double varSum = 0;
            for (int i = 0; i < px.Length; i += 977) { double d = (px[i].r + px[i].g + px[i].b) / 3.0 - mean; varSum += d * d; }
            double sd = Math.Sqrt(varSum / n);
            UnityEngine.Object.DestroyImmediate(tex);
            Debug.Log($"RB_W1 {name} mean={mean:0.0} sd={sd:0.0} -> {path}");
            Assert.Greater(sd, 4.0, "frame looks FLAT/BLANK: " + name);
        }

        static void Pose(GameObject go, FigurePose pose)
        {
            var fig = go.GetComponent<LowPolyFigure>();
            if (fig != null) fig.SetPose(pose);
        }

        [UnityTest]
        public IEnumerator CharacterProofFrames()
        {
            Directory.CreateDirectory(Dir);
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(1.5f);
            Stage();
            var A = new Vector3(56.6f, 0f, 40f); // slot anchors, 1.7 m apart (x=60 stage, clear of the store)
            Vector3 Slot(int i) => A + new Vector3(i * 1.7f, 0f, 0f);

            // --- the Baron: three ages in Classic, waving (arm in front) ---
            var young = Spawn(BaronModel.Build(0, BaronOutfit.Classic), Slot(0));
            var middle = Spawn(BaronModel.Build(1, BaronOutfit.Classic), Slot(1));
            var elder = Spawn(BaronModel.Build(2, BaronOutfit.Classic), Slot(2));
            foreach (var b in new[] { young, middle, elder }) Pose(b, FigurePose.Wave);
            yield return null;
            Snap("w1_baron_young_classic", Slot(0) + new Vector3(0f, 1.05f, 3.1f), Slot(0) + new Vector3(0f, 0.95f, 0f));
            Snap("w1_baron_middle_classic", Slot(1) + new Vector3(0f, 1.05f, 3.1f), Slot(1) + new Vector3(0f, 0.95f, 0f));
            Snap("w1_baron_elder_classic", Slot(2) + new Vector3(0f, 1.05f, 3.1f), Slot(2) + new Vector3(0f, 0.95f, 0f));
            // Face zoom: moustache + brows readable under zoom. (Polish #3:
            // at 1.05 m the camera sat inside the hat brim and the moustache
            // read as a slab — pulled back to frame hat, face and shoulders.)
            Snap("w1_baron_face_zoom", Slot(0) + new Vector3(0.1f, 1.5f, 1.9f), Slot(0) + new Vector3(0f, 1.32f, 0f));

            // --- outfits: Shopkeeper hat-tips, Ceremonial points, Elder Winter carries cocoa ---
            var shop = Spawn(BaronModel.Build(0, BaronOutfit.Shopkeeper), Slot(3));
            var cere = Spawn(BaronModel.Build(0, BaronOutfit.Ceremonial), Slot(4));
            var winter = Spawn(BaronModel.Build(2, BaronOutfit.WinterMarket), Slot(5));
            Pose(shop, FigurePose.HatTip);
            Pose(cere, FigurePose.Point);
            Pose(winter, FigurePose.Wave);
            yield return null;
            Snap("w1_baron_young_shopkeeper", Slot(3) + new Vector3(0f, 1.05f, 3.1f), Slot(3) + new Vector3(0f, 0.95f, 0f));
            Snap("w1_baron_young_ceremonial", Slot(4) + new Vector3(0f, 1.05f, 3.1f), Slot(4) + new Vector3(0f, 0.95f, 0f));
            Snap("w1_baron_elder_winter", Slot(5) + new Vector3(0f, 1.05f, 3.1f), Slot(5) + new Vector3(0f, 0.95f, 0f));

            // --- the crowd: mixed variants/palettes at phone size (wide shot) ---
            for (int i = 0; i < 6; i++)
            {
                var s = Spawn(ShopperModel.Build(i % 3, i * 3 + 1), new Vector3(56.4f + i * 1.45f, 0f, 37.5f));
                Pose(s, i % 2 == 0 ? FigurePose.PushCart : FigurePose.Idle);
            }
            yield return null;
            Snap("w1_shopper_crowd", new Vector3(60f, 1.7f, 50.5f), new Vector3(60f, 0.85f, 37.5f), 55f);

            // --- archetypes: Regular / BigSpender / Thief / Browser / Family ---
            var reg = Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Regular, false, 0, 5), new Vector3(58.3f, 0f, 35f));
            var spender = Spawn(ShopperModel.BuildArchetype(ShopperArchetype.BigSpender, false, 1, 2), new Vector3(60f, 0f, 35f));
            var thief = Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Regular, true, 2, 4), new Vector3(61.7f, 0f, 35f));
            Pose(spender, FigurePose.Wave);
            yield return null;
            Snap("w1_archetypes", new Vector3(60f, 1.3f, 45.2f), new Vector3(60f, 0.85f, 35f));
            var browser = Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Browser, false, 1, 6), new Vector3(59.2f, 0f, 35f));
            var family = Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Family, false, 0, 3), new Vector3(60.9f, 0f, 35f));
            Pose(browser, FigurePose.Point);
            yield return null;
            Snap("w1_archetypes_pair", new Vector3(60f, 1.25f, 42.2f), new Vector3(60f, 0.8f, 35f));

            // --- staff line: cashier / stocker / manager / guard ---
            var cashier = Spawn(ShopperModel.BuildStaff(0, 1), new Vector3(57.6f, 0f, 32.5f));
            var stocker = Spawn(ShopperModel.BuildStocker(2, 7), new Vector3(59.2f, 0f, 32.5f)); // live stocker build, not the cashier's BuildStaff
            var mgr = Spawn(ShopperModel.BuildManager(0), new Vector3(60.8f, 0f, 32.5f));
            var guard = Spawn(ShopperModel.BuildGuard(1), new Vector3(62.4f, 0f, 32.5f));
            Pose(stocker, FigurePose.Carry);
            yield return null;
            Snap("w1_staff_line", new Vector3(60f, 1.4f, 43f), new Vector3(60f, 0.85f, 32.5f), 50f);

            foreach (var g in _spawned) if (g != null) UnityEngine.Object.Destroy(g);
            _spawned.Clear();
            Debug.Log("RB_W1 all frames captured to " + Dir);
        }

        [UnityTest]
        public IEnumerator StoreThiefIsHoodedBuildAndManagerKeepsHisLabel()
        {
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(2.5f);
            var loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            var view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            Assert.IsNotNull(loop); Assert.IsNotNull(view);
            loop.ResetGame();
            var sim = loop.Sim;
            sim.FtueStep = FtueTracker.DoneStep;
            sim.Cash = 999999;
            sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            sim.TryBuyFixture(FixtureKind.ProduceTable, out _);
            sim.TryBuyFixture(FixtureKind.Fridge, out _);
            sim.QuickLayout();
            foreach (var sh in sim.Shelves)
            {
                var compat = sim.CompatibleProducts(sh.Fixture);
                if (compat.Count > 0) sim.AssignProduct(sh, compat[0], out _);
                sim.RestockShelf(sh);
            }
            Assert.IsTrue(sim.TryOpenStore());
            yield return new WaitForSecondsRealtime(0.5f);

            // The shipped thief is the hooded archetype BUILD (geometry), not a wash.
            var thief = sim.SpawnThiefNow();
            Assert.IsNotNull(thief);
            yield return new WaitForSecondsRealtime(0.5f);
            var t = view.CustomerTransform(thief);
            Assert.IsNotNull(t, "thief has a figure in the store view");
            bool hooded = false, masked = false;
            foreach (var tr in t.GetComponentsInChildren<Transform>(true))
            {
                if (tr.name == "ThiefHood") hooded = true;
                if (tr.name == "ThiefMask") masked = true;
            }
            Assert.IsTrue(hooded, "the in-store thief wears the built hood (ThiefHood geometry)");
            Assert.IsTrue(masked, "the in-store thief wears the built mask band (ThiefMask geometry)");
            Assert.IsTrue(sim.TryCatchThief(thief));

            // R2-9: the low-poly manager keeps his floating MANAGER role label.
            while (sim.Tier < 3 && sim.TryExpand()) { }
            Assert.GreaterOrEqual(sim.Tier, 3, "manager unlock tier reached");
            Assert.IsTrue(sim.TryHireManager(), "manager hired");
            yield return new WaitForSecondsRealtime(1.2f);
            GameObject label = null;
            foreach (var tr in UnityEngine.Object.FindObjectsByType<Transform>(FindObjectsSortMode.None))
                if (tr.name == "RoleLabel_MANAGER") { label = tr.gameObject; break; }
            Assert.IsNotNull(label, "R2-9: the low-poly manager carries his floating MANAGER role label");
            SaveService.Delete();
        }
    }
}
