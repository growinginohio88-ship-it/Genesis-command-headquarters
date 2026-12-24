using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Feel;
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
    /// Visual Pass proof renderer (2026-12-17). Drives the running game through scripted
    /// states and captures the camera through a RenderTexture + ReadPixels — no dependence on
    /// presented frames, so it works headless with software GL. The HUD canvas is temporarily
    /// switched to ScreenSpaceCamera so UI appears in captures. Every frame is
    /// variance-checked: a flat/black frame fails the test loudly.
    /// Output dir: RB_PROOF_DIR (default ~/workspace/retail-baron/visual-pass-renders).
    /// Run: -runTests -testPlatform PlayMode -testFilter RetailBaron.Tests.PlayMode.ProofCaptureTests
    /// </summary>
    public class ProofCaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        JuiceDirector _juice;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/visual-pass-renders");

        [UnityTest]
        public IEnumerator VisualPassProofFrames()
        {
            Directory.CreateDirectory(Dir);
            SaveService.Delete(); // no stale save: keeps the Welcome Back modal out of proof frames
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(2f);
            _loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            _view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            _hud = UnityEngine.Object.FindFirstObjectByType<GameHud>();
            _juice = UnityEngine.Object.FindFirstObjectByType<JuiceDirector>();
            Assert.IsNotNull(_loop, "GameLoop not found");
            Assert.IsNotNull(_view, "StoreView not found");
            var canvas = UnityEngine.Object.FindFirstObjectByType<Canvas>();
            if (canvas != null && _view.cam != null)
            {
                canvas.renderMode = RenderMode.ScreenSpaceCamera;
                canvas.worldCamera = _view.cam;
                canvas.planeDistance = 2; // in FRONT of the store, or the 3D scene occludes card middles
            }

            // RB-2.8.1: no StartCard is built any more (Mark's double-prompt
            // ruling) — capture the title itself, PLAY active once boot is
            // done, then enter through it like a player.
            Assert.IsNull(GameObject.Find("StartCard"), "start card retired by design");
            yield return WaitForPlay();
            Snap("f03_title");
            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep; // proof frames are about the store, not the tutorial
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            yield return DismissTitle();
            // Prototype 2.1: a fresh game is a blank store — run the sandbox opening
            // (buy fixtures, place, assign goods, stock) before opening the doors.
            Sim.Cash = 5000;
            Sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            Sim.TryBuyFixture(FixtureKind.ProduceTable, out _);
            Sim.TryBuyFixture(FixtureKind.Fridge, out _);
            Sim.QuickLayout();
            foreach (var sh in Sim.Shelves)
            {
                var compat = Sim.CompatibleProducts(sh.Fixture);
                if (compat.Count > 0) Sim.AssignProduct(sh, compat[0], out _);
                Sim.RestockShelf(sh);
            }
            Assert.IsTrue(Sim.TryOpenStore(), "proof: store should open after the sandbox setup");
            _view.ResetCameraView();
            yield return new WaitForSecondsRealtime(1.2f);
            Snap("f01_store_wide");

            Sim.Cash = 5000;
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(6f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(2.5f); // fresh shoppers mid-shop, shelves full
            Snap("f02_store_shoppers");

            _view.SetCameraView(new Vector2(4.4f, 0.6f), 1.6f);
            yield return new WaitForSecondsRealtime(1.2f);
            Snap("f04_baron_closeup");

            _view.ResetCameraView();
            Sim.BeginPlacement();
            _hud.EnterLayout();
            _view.BeginPlaceShelf(Sim.Shelves[1]);
            yield return new WaitForSecondsRealtime(1f);
            Snap("f05_layout_mode");

            var s = Sim.Shelves;
            // RB-2.8.1: (-4.4,-4.4) is inside the warehouse closet now; one row forward is legal floor.
            Sim.TryPlaceShelf(s[0], LayoutGrid.CellX(-4.4f), LayoutGrid.CellZ(-3.4f), 0, out _);
            if (s.Count > 1) Sim.TryPlaceShelf(s[1], LayoutGrid.CellX(-1.9f), LayoutGrid.CellZ(-4.4f), 1, out _);
            for (int i = 2; i < s.Count; i++) Sim.TryPlaceShelf(s[i], s[i].GridX, s[i].GridZ, s[i].Rot, out _);
            Sim.TryOpenStore();
            _view.SetLayoutMode(false);
            _view.RefreshLayoutVisuals();
            yield return new WaitForSecondsRealtime(1.2f);
            Snap("f06_layout_nondefault");

            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            _view.SetCameraView(new Vector2(-2.4f, -3.4f), 1.7f);
            yield return new WaitForSecondsRealtime(1f);
            Snap("f07_zoom_in");
            _view.SetCameraView(Vector2.zero, 0.55f);
            yield return new WaitForSecondsRealtime(1f);
            Snap("f08_zoom_out");

            // Use the proven f01/f02 framing for the pair (two Cycle-1 attempts at
            // a custom target framed empty floor; the reset view shows shelves,
            // register and the back wall where the Marketing banner appears).
            _view.ResetCameraView();
            Sim.Upg[UpgradeId.Marketing] = 0;
            Sim.Upg[UpgradeId.Premium] = 0;
            yield return new WaitForSecondsRealtime(1.2f);
            Snap("f09_upgrade_before");
            Sim.Upg[UpgradeId.Marketing] = 4;
            Sim.Upg[UpgradeId.Premium] = 2;
            yield return new WaitForSecondsRealtime(1.5f);
            Snap("f10_upgrade_after");

            _juice?.CelebrateAtBaron(46);
            if (_view.Register != null) _juice?.BurstAt(_view.Register.position + Vector3.up * 1.4f, new Color(0.95f, 0.8f, 0.3f), 22);
            yield return new WaitForSecondsRealtime(0.35f);
            Snap("f11_vfx_action");

            // Rank pair uses ONE camera (Cycle-1: differing zooms made the
            // tier1/tier5 comparison meaningless).
            _view.SetCameraView(Vector2.zero, 0.62f);
            yield return new WaitForSecondsRealtime(1f);
            Snap("f12_rank_tier1");

            DismissModal();
            Sim.Cash = 999999;
            while (Sim.Tier < 5 && Sim.TryExpand()) { }
            DismissModal();
            _view.SetCameraView(Vector2.zero, 0.62f);
            yield return new WaitForSecondsRealtime(1.5f);
            Snap("f13_rank_tier5");

            _view.ResetCameraView();
            Sim.GrantDecor("plant_round"); Sim.GrantDecor("bench"); Sim.GrantDecor("rug"); Sim.GrantDecor("banner"); Sim.GrantDecor("standee");
            TryDecor("plant_round", -4.4f, -5.4f);
            TryDecor("bench", 4.4f, -5.4f);
            TryDecor("rug", -3.4f, 2.6f);
            TryDecor("standee", -2.2f, 3.6f);
            float backZ = Sim.Layout.Grid.FloorCentreZ - Sim.Layout.Grid.FloorSize / 2f + 0.6f;
            TryDecor("banner", 0.5f, backZ);
            _view.RefreshLayoutVisuals();
            DismissModal();
            yield return WaitForToastClear(12f); // queued rank-up toasts must drain out of frame
            DismissModal();
            Snap("f14_decorated");

            // f15: shelf variety — one shelf per department ROW (all seven), built by
            // slot so the expansion departments are actually in the lineup (sequential
            // TryAddShelf never reaches slots 12+), lined up across the back of the hall.
            Sim.Cash = 999999;
            var rowsHave = new System.Collections.Generic.HashSet<int>();
            foreach (var sh in Sim.Shelves) rowsHave.Add(sh.Row);
            for (int row = 0; row < 7; row++)
            {
                if (rowsHave.Contains(row)) continue;
                for (int i = 0; i < Sim.E.shelfSlots.Count; i++)
                    if (Sim.E.shelfSlots[i].row == row && Sim.TryAddShelfSlot(i)) { rowsHave.Add(row); break; }
            }
            _view.RefreshLayoutVisuals();
            var byRow = new System.Collections.Generic.SortedDictionary<int, Shelf>();
            foreach (var sh in Sim.Shelves) if (!byRow.ContainsKey(sh.Row)) byRow[sh.Row] = sh;
            int vi = 0;
            foreach (var kv in byRow)
            {
                float wx = -7.2f + vi * 2.4f;
                var (ax, az) = (LayoutGrid.CellX(wx - 0.5f), LayoutGrid.CellZ(-4.9f));
                if (!Sim.TryPlaceShelf(kv.Value, ax, az, 0, out var vr)) Debug.LogWarning("RB_PROOF f15 place " + kv.Value.Product.id + ": " + vr);
                Sim.RestockShelf(kv.Value);
                vi++;
            }
            _view.RefreshLayoutVisuals();
            _view.SetCameraView(new Vector2(0f, -3.6f), 0.85f);
            yield return WaitForToastClear(8f);
            yield return new WaitForSecondsRealtime(0.6f);
            Snap("f15_shelf_variety");

            // f16: the exterior — parking lot, cars, storefront and the marquee sign (Marketing 8).
            // Restock + restore Rep first: the accelerated phases above sell the store
            // dry and crater Rep, and an empty store spawns no cars (first f16 attempt).
            Sim.Upg[UpgradeId.Marketing] = 8;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            _view.RefreshLayoutVisuals();
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(5f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            // Restore Rep AFTER the accelerated phase (Cycle-1 fix: setting it
            // before the 25x phase let walkouts crater it back to 0 by capture).
            Sim.Rep = 74f;
            yield return new WaitForSecondsRealtime(2.5f); // cars drive in and park
            if (!_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            Snap("f16_exterior");
            _view.ToggleExteriorView();

            SaveService.Delete();
            Debug.Log("RB_PROOF all frames captured to " + Dir);
        }

        /// <summary>Poll until the HUD toast queue has drained (rank-up celebrations
        /// queue up during the scripted tier climb and linger across frames).</summary>
        System.Collections.IEnumerator WaitForToastClear(float maxSeconds)
        {
            float waited = 0f;
            while (waited < maxSeconds)
            {
                var toast = GameObject.Find("Toast");
                if (toast == null || !toast.activeInHierarchy) yield break;
                yield return new WaitForSecondsRealtime(0.25f);
                waited += 0.25f;
            }
        }

        void TryDecor(string id, float wx, float wz)
        {
            var d = new PlacedDecor { DecorId = id, GridX = LayoutGrid.CellX(wx), GridZ = LayoutGrid.CellZ(wz) };
            if (!Sim.TryPlaceDecor(d, out var reason)) Debug.LogWarning("RB_PROOF decor " + id + ": " + reason);
        }

        // The title's PLAY is inactive until boot-ready; poll, bounded,
        // and never invoke an inactive button.
        System.Collections.IEnumerator WaitForPlay()
        {
            var menu = GameObject.Find("Menu21");
            Assert.IsNotNull(menu, "title screen up at boot");
            for (int tries = 0; tries < 80; tries++)
            {
                foreach (var b in menu.GetComponentsInChildren<Button>(true))
                    if (b.name == "Play" && b.gameObject.activeInHierarchy) yield break;
                yield return new WaitForSecondsRealtime(0.25f);
            }
            Assert.Fail("title PLAY never became active (boot never finished?)");
        }

        System.Collections.IEnumerator DismissTitle()
        {
            var menu = GameObject.Find("Menu21");
            if (menu == null) yield break;
            yield return WaitForPlay();
            foreach (var mb in menu.GetComponentsInChildren<Button>(true))
                if (mb.name == "Play" && mb.gameObject.activeInHierarchy) mb.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.4f);
            Assert.IsNull(GameObject.Find("Menu21"), "PLAY dismisses the title");
        }

        void DismissModal()
        {
            // Rank-up modals fire during the expansion steps; clear them before captures.
            var modal = GameObject.Find("Modal");
            if (modal == null || !modal.activeInHierarchy) return;
            foreach (var b in modal.GetComponentsInChildren<Button>(true))
                if (b.gameObject.activeInHierarchy) b.onClick.Invoke();
            modal.SetActive(false);
        }

        void Snap(string name)
        {
            var cam = _view != null ? _view.cam : Camera.main;
            Assert.IsNotNull(cam, "no camera for " + name);
            const int W = 810, H = 1440;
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
            Debug.Log($"RB_PROOF {name} mean={mean:0.0} sd={sd:0.0} -> {path}");
            Assert.Greater(sd, 4.0, "frame looks FLAT/BLANK: " + name);
        }
    }
}
