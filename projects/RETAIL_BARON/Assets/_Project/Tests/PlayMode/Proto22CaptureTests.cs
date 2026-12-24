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
    /// Prototype 2.2 proof renderer (2026-12-19) — the Refinement. Captures: the menu,
    /// a stocked tier-1 store (soft floor, dock medallions, shelf units with product
    /// art), the goods picker (illustrated thumbnails), tier-4 interior (runner
    /// carpet) and exteriors at tier 1 and tier 4 (pavement, lawn, hedges, lamps,
    /// neighbours), plus rotation proof: the pilot pair at 8 headings and the whole
    /// cast in front / side / back line-ups. Output: RB_PROOF_DIR (default
    /// ~/workspace/retail-baron/proto22-renders). Run under xvfb-run (no -nographics).
    /// </summary>
    public class Proto22CaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/proto22-renders");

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

        /// <summary>Rank-up celebrations pop a modal over the store; proof frames
        /// dismiss any visible modal (its gold "Splendid" button) before snapping.</summary>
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

        [UnityTest]
        public IEnumerator RefinementStoreProof()
        {
            SaveService.Delete();
            yield return Boot(0.5f);
            yield return new WaitForSecondsRealtime(3.4f); // let the splash fade
            yield return SnapFrozen("p22_menu", 1080, 2400);

            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            DismissChrome();

            Sim.Cash = 9000;
            // Tier-1-legal assignments only (cereal/headphones unlock with their
            // departments at tier 2/3 — they appear in the tier-4 picker instead).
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
            yield return SnapFrozen("p22_main_t1", 810, 1440);

            // A stocked shelf close-up: illustrated units on the boards.
            foreach (var sh in Sim.Shelves)
                if (sh.Placed && sh.Assigned && sh.Product != null && sh.Product.id == "apples")
                {
                    _view.SetCameraView(new Vector2(sh.Position.x, sh.Position.z), 1.6f);
                    break;
                }
            yield return new WaitForSecondsRealtime(0.6f);
            yield return SnapFrozen("p22_units", 810, 1440);

            // ---- exterior, tier 1: pavement, lawn, hedges ----
            _view.ResetCameraView();
            if (!_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            yield return SnapFrozen("p22_exterior_t1", 810, 1440);
            _view.ToggleExteriorView();

            // ---- grow to tier 4: runner carpet inside, lamps + neighbours out ----
            Sim.Cash = 99999;
            for (int i = 0; i < 3; i++)
            {
                if (!Sim.TryExpand()) { Debug.Log("RB_P22 expand stopped at tier " + Sim.Tier); break; }
                yield return new WaitForSecondsRealtime(1.2f);
            }
            Debug.Log("RB_P22 tier now " + Sim.Tier);
            yield return DismissModals();
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            _view.ResetCameraView();
            yield return new WaitForSecondsRealtime(1f);
            yield return SnapFrozen("p22_main_t4", 810, 1440);
            if (!_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            yield return SnapFrozen("p22_exterior_t4", 810, 1440);
            _view.ToggleExteriorView();

            // ---- picker: illustrated thumbnails on the cards ----
            yield return DismissModals();
            Sim.BeginPlacement();
            _hud.EnterLayout();
            Assert.IsTrue(Sim.QuickLayout(), "quick layout for the picker proof");
            Shelf placed = null;
            foreach (var sh in Sim.Shelves) if (sh.Placed) { placed = sh; break; }
            Assert.IsNotNull(placed);
            typeof(StoreView).GetProperty("SelectedShelf").SetValue(_view, placed);
            yield return new WaitForSecondsRealtime(0.9f);
            yield return SnapFrozen("p22_picker", 810, 1440);

            SaveService.Delete();
            Debug.Log("RB_P22_PROOF store frames captured to " + Dir);
        }

        [UnityTest]
        public IEnumerator RotationProof()
        {
            SaveService.Delete();
            yield return Boot();
            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            DismissChrome();
            Sim.Cash = 5000;
            // Mirror the proven 2.1 store conditions (every bought fixture assigned
            // and stocked, cashier hired, trade flowing) before rotating anyone.
            Sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            BuyAssign(FixtureKind.ProduceTable, "apples");
            BuyAssign(FixtureKind.Fridge, "berries");
            if (Sim.Tier < 2) Sim.Tier = 2; // RB-2.6 acceptance fix: Frozen Foods (freezer goods) unlocks at Tier 2
            BuyAssign(FixtureKind.Fridge, "icecream");
            Assert.IsTrue(Sim.QuickLayout());
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore());
            _view.SetLayoutMode(false);
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(5f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(1.5f);

            // Pilot pair at 8 headings (the Baron at his till + a walking shopper).
            var baron = _view.Baron.transform;
            _view.SetCameraView(new Vector2(baron.position.x, baron.position.z), 1.45f);
            float[] headings = { 0, 45, 90, 135, 180, 225, 270, 315 };
            foreach (var h in headings)
            {
                baron.localRotation = Quaternion.Euler(0, h, 0);
                yield return new WaitForSecondsRealtime(0.35f);
                yield return SnapFrozen($"p22_rot_baron_{h:000}", 540, 960);
            }
            baron.localRotation = Quaternion.identity;

            _loop.timeScale = 3f;
            Customer walker = null;
            for (int tries = 0; tries < 40 && walker == null; tries++)
            {
                foreach (var c in Sim.Customers) if (c.Phase == CustomerPhase.Walk) { walker = c; break; }
                if (walker == null) yield return new WaitForSecondsRealtime(0.25f);
            }
            _loop.timeScale = 1f;
            Assert.IsNotNull(walker, "rotation proof needs a shopper");
            var wt = _view.CustomerTransform(walker);
            Assert.IsNotNull(wt);
            foreach (var h in headings)
            {
                walker.Heading = h;
                yield return new WaitForSecondsRealtime(0.35f);
                var p = wt.position;
                _view.SetCameraView(new Vector2(p.x, p.z), 1.45f);
                yield return SnapFrozen($"p22_rot_shop_{h:000}", 540, 960);
            }
            SaveService.Delete();
            Debug.Log("RB_P22_PROOF rotation sheets captured");
        }

        [UnityTest]
        public IEnumerator FullCastLineup()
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
            // An open store (normal dock, no build tray) is the clean stage.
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

            string[] ids =
            {
                "baron_young", "baron_middle", "baron_elder", "baron_shopkeeper", "cashier",
                "shopper1", "shopper2", "shopper3", "shopper4", "shopper5",
                "shopper6", "shopper7", "shopper8", "shopper9", "shopper10",
            };
            foreach (var id in ids)
            {
                var pf = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>(
                    "Assets/_Project/Art/Proto2/Prefabs/PF_" + id + ".prefab");
                Assert.IsNotNull(pf, "prefab " + id);
                var go = UnityEngine.Object.Instantiate(pf);
                go.transform.position = new Vector3(0.4f, 0f, 2.0f);
                _view.SetCameraView(new Vector2(0.4f, 2.0f), 1.30f);
                foreach (var (viewName, heading) in new[] { ("front", 0f), ("side", 90f), ("back", 180f) })
                {
                    go.transform.rotation = Quaternion.Euler(0, heading, 0);
                    yield return new WaitForSecondsRealtime(0.45f);
                    yield return SnapFrozen($"p22_cast_{id}_{viewName}", 540, 960);
                }
                UnityEngine.Object.Destroy(go);
                yield return new WaitForSecondsRealtime(0.2f);
            }
            SaveService.Delete();
            Debug.Log("RB_P22_PROOF cast close-ups captured");
#endif
            yield break;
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
            Debug.Log($"RB_P22_PROOF {name} mean={mean:0.0} sd={sd:0.0} -> {path}");
            Assert.Greater(sd, 4.0, "frame looks FLAT/BLANK: " + name);
        }
    }
}
