using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using RetailBaron.UI;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// Prototype 2.3 proof renderer (2026-12-19) — Posterity Polish. Same scenes
    /// as the 2.2 suite (so before/after frames line up): menu, stocked tier-1
    /// store, the three build-tray tabs (medallion cards now), the goods picker,
    /// tier-4 interior + exteriors at tier 1 and 4 — plus TIGHT cast framing
    /// (max zoom, the 2.2 close-ups were loose): the Baron at 8 headings and
    /// front/side/back close views of the Baron, Shopper 7 (knee-seam polish)
    /// and the cashier (profile knee step). Output: RB_PROOF_DIR (default
    /// ~/workspace/retail-baron/proto23-renders). Run under xvfb-run.
    /// </summary>
    public class Proto23CaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/proto23-renders");

        IEnumerator Boot(float wait = 2f)
        {
            Directory.CreateDirectory(Dir);
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(wait);
            _loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            _view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            _hud = UnityEngine.Object.FindFirstObjectByType<GameHud>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_view); Assert.IsNotNull(_hud);
            var canvas = UnityEngine.Object.FindFirstObjectByType<Canvas>();
            if (canvas != null && _view.cam != null)
            {
                canvas.renderMode = RenderMode.ScreenSpaceCamera;
                canvas.worldCamera = _view.cam;
                canvas.planeDistance = 2;
            }
        }

        void DismissChrome()
        {
            var sc = GameObject.Find("StartCard");
            if (sc != null)
            {
                var b = sc.GetComponent<Button>();
                if (b != null) b.onClick.Invoke();
                sc.SetActive(false);
            }
            var menu = GameObject.Find("Menu21");
            if (menu != null)
            {
                foreach (var mb in menu.GetComponentsInChildren<Button>(true))
                    if (mb.name == "Play") mb.onClick.Invoke();
                menu.SetActive(false);
            }
        }

        IEnumerator DismissModals()
        {
            for (int tries = 0; tries < 6; tries++)
            {
                Button hit = null;
                foreach (var b in UnityEngine.Object.FindObjectsByType<Button>(FindObjectsSortMode.None))
                {
                    if (!b.gameObject.activeInHierarchy) continue;
                    var t = b.GetComponentInChildren<Text>(true);
                    if (t != null && t.text == "Splendid") { hit = b; break; }
                }
                if (hit == null) yield break;
                hit.onClick.Invoke();
                yield return new WaitForSecondsRealtime(0.4f);
            }
        }

        void BuyAssign(FixtureKind kind, string productId)
        {
            Assert.IsTrue(Sim.TryBuyFixture(kind, out var why), "buy " + kind + ": " + why);
            var shelf = Sim.Shelves[Sim.Shelves.Count - 1];
            int idx = Sim.E.products.FindIndex(p => p.id == productId);
            Assert.GreaterOrEqual(idx, 0, productId);
            Assert.IsTrue(Sim.AssignProduct(shelf, idx, out var awhy), $"assign {productId} to {kind}: " + awhy);
        }

        IEnumerator StockedStore()
        {
            SaveService.Delete();
            yield return Boot(0.5f);
            yield return new WaitForSecondsRealtime(3.4f);
            yield return SnapFrozen("p23_menu", 1080, 2400);

            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            DismissChrome();

            Sim.Cash = 9000;
            Sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            BuyAssign(FixtureKind.ProduceTable, "apples");
            BuyAssign(FixtureKind.Fridge, "berries");
            if (Sim.Tier < 2) Sim.Tier = 2; // RB-2.6 acceptance fix: Frozen Foods (freezer goods) unlocks at Tier 2
            BuyAssign(FixtureKind.Fridge, "icecream");
            Assert.IsTrue(Sim.QuickLayout(), "fixtures placed");
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore(), "store opens");
            _view.SetLayoutMode(false);
            _view.ResetCameraView();
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(5f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(2f);
            Assert.AreEqual(1, BaronRegistry.LiveCount, "exactly one Baron");
        }

        [UnityTest]
        public IEnumerator PosterityStoreProof()
        {
            yield return StockedStore();
            yield return SnapFrozen("p23_main_t1", 810, 1440);

            // ---- exterior, tier 1: the new portrait framing ----
            _view.ResetCameraView();
            if (!_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            yield return SnapFrozen("p23_exterior_t1", 810, 1440);
            _view.ToggleExteriorView();

            // ---- build tray: all three tabs wear medallions now ----
            Sim.BeginPlacement();
            _hud.EnterLayout();
            yield return new WaitForSecondsRealtime(0.9f);
            yield return SnapFrozen("p23_tray_fixtures", 810, 1440);
            yield return ClickTrayTab("Tab1");
            yield return SnapFrozen("p23_tray_decor", 810, 1440);
            yield return ClickTrayTab("Tab2");
            yield return SnapFrozen("p23_tray_walls", 810, 1440);
            yield return ClickTrayTab("Tab0");

            // ---- picker over a placed shelf ----
            Assert.IsTrue(Sim.QuickLayout(), "quick layout for the picker proof");
            Shelf placed = null;
            foreach (var sh in Sim.Shelves) if (sh.Placed) { placed = sh; break; }
            Assert.IsNotNull(placed);
            typeof(StoreView).GetProperty("SelectedShelf").SetValue(_view, placed);
            yield return new WaitForSecondsRealtime(0.9f);
            yield return SnapFrozen("p23_picker", 810, 1440);
            _view.SetLayoutMode(false);

            // ---- grow to tier 4 ----
            Sim.Cash = 99999;
            for (int i = 0; i < 3; i++)
            {
                if (!Sim.TryExpand()) { Debug.Log("RB_P23 expand stopped at tier " + Sim.Tier); break; }
                yield return new WaitForSecondsRealtime(1.2f);
            }
            yield return DismissModals();
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            _view.ResetCameraView();
            yield return new WaitForSecondsRealtime(1f);
            yield return SnapFrozen("p23_main_t4", 810, 1440);
            if (!_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            yield return SnapFrozen("p23_exterior_t4", 810, 1440);
            _view.ToggleExteriorView();

            SaveService.Delete();
            Debug.Log("RB_P23_PROOF store frames captured to " + Dir);
        }

        IEnumerator ClickTrayTab(string name)
        {
            var tray = GameObject.Find("BuildTray");
            Assert.IsNotNull(tray, "build tray present");
            Button hit = null;
            foreach (var b in tray.GetComponentsInChildren<Button>(true))
                if (b.name == name) { hit = b; break; }
            Assert.IsNotNull(hit, "tray tab " + name);
            hit.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.6f);
        }

        [UnityTest]
        public IEnumerator TightCastProof()
        {
#if UNITY_EDITOR
            SaveService.Delete();
            yield return Boot();
            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            DismissChrome();
            Sim.Cash = 5000;
            Sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            BuyAssign(FixtureKind.ProduceTable, "apples");
            BuyAssign(FixtureKind.Fridge, "berries");
            if (Sim.Tier < 2) Sim.Tier = 2; // RB-2.6 acceptance fix: Frozen Foods (freezer goods) unlocks at Tier 2
            BuyAssign(FixtureKind.Fridge, "icecream");
            Assert.IsTrue(Sim.QuickLayout());
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore());
            _view.SetLayoutMode(false);
            yield return new WaitForSecondsRealtime(0.8f);

            // The Baron at 8 headings, TIGHT, staged at the floor centre: the
            // pan/zoom rig cannot frame a person closely (2.2's loose close-ups),
            // so the proof camera locks the rig (the same CameraLocked TownView
            // uses) and stands at conversational distance INSIDE the store.
            // Heading convention (camera due south of the figure): 180 faces the
            // camera (front), 90/270 are profiles, 0 faces away (back). The live
            // Baron's facing is sim-driven, so the series uses his prefab.
            float cz = Sim.Layout.Grid.FloorCentreZ;
            var stage = new Vector3(0.4f, 0f, cz);
            var baronPf = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>(
                "Assets/_Project/Art/Proto2/Prefabs/PF_baron_young.prefab");
            Assert.IsNotNull(baronPf, "baron prefab");
            var baronGo = UnityEngine.Object.Instantiate(baronPf);
            baronGo.transform.position = stage;
            float[] headings = { 0, 45, 90, 135, 180, 225, 270, 315 };
            foreach (var h in headings)
            {
                baronGo.transform.rotation = Quaternion.Euler(0, h, 0);
                yield return new WaitForSecondsRealtime(0.6f);
                PoseCloseCamera(stage);
                yield return SnapFrozen($"p23_rot_baron_{h:000}", 540, 960);
            }
            UnityEngine.Object.Destroy(baronGo);
            _view.CameraLocked = false;

            // Close views: Baron (all three), Shopper 7 (knee seam), cashier (profile).
            yield return CloseView("baron_young", "baron", stage);
            yield return CloseView("shopper7", "shopper7", stage);
            yield return CloseView("cashier", "cashier", stage, sideOnly: true);
            SaveService.Delete();
            Debug.Log("RB_P23_PROOF tight cast frames captured");
#endif
            yield break;
        }

        // Stand the proof camera at conversational distance from a figure and
        // lock the store rig so nothing re-frames mid-shot.
        void PoseCloseCamera(Vector3 figurePos)
        {
            _view.CameraLocked = true;
            var cam = _view.cam;
            cam.transform.position = figurePos + new Vector3(0f, 1.9f, -3.6f);
            cam.transform.LookAt(figurePos + new Vector3(0f, 0.85f, 0f));
        }

        IEnumerator CloseView(string id, string tag, Vector3 stage, bool sideOnly = false)
        {
            var pf = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>(
                "Assets/_Project/Art/Proto2/Prefabs/PF_" + id + ".prefab");
            Assert.IsNotNull(pf, "prefab " + id);
            var go = UnityEngine.Object.Instantiate(pf);
            go.transform.position = stage;
            // Camera due south: front = facing the camera (180), back = away (0).
            var views = sideOnly
                ? new[] { ("side", 90f) }
                : new[] { ("front", 180f), ("side", 90f), ("back", 0f) };
            foreach (var (viewName, heading) in views)
            {
                go.transform.rotation = Quaternion.Euler(0, heading, 0);
                yield return new WaitForSecondsRealtime(0.6f);
                PoseCloseCamera(stage);
                yield return SnapFrozen($"p23_cast_{tag}_{viewName}", 540, 960);
            }
            UnityEngine.Object.Destroy(go);
            _view.CameraLocked = false;
            yield return new WaitForSecondsRealtime(0.2f);
        }

        IEnumerator SnapFrozen(string name, int w, int h)
        {
            float prevLoop = _loop.timeScale;
            float prevTime = Time.timeScale;
            _loop.timeScale = 0f;
            Time.timeScale = 0f;
            yield return null;
            Snap(name, w, h);
            _loop.timeScale = prevLoop;
            Time.timeScale = prevTime;
        }

        void Snap(string name, int W, int H)
        {
            var cam = _view != null ? _view.cam : Camera.main;
            Assert.IsNotNull(cam, "no camera for " + name);
            var rt = new RenderTexture(W, H, 24);
            var prev = cam.targetTexture;
            cam.targetTexture = rt;
            cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(W, H, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, W, H), 0, 0);
            tex.Apply();
            cam.targetTexture = prev;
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
            Debug.Log($"RB_P23_PROOF {name} mean={mean:0.0} sd={sd:0.0} -> {path}");
            Assert.Greater(sd, 4.0, "frame looks FLAT/BLANK: " + name);
        }
    }
}
