using System;
using System.Collections;
using System.IO;
using System.Reflection;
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
    /// Prototype 2.1 proof renderer (2026-12-19). Drives the stacked build through:
    /// the title screen (RB-2.8.1: loading lives on the title — Mark's
    /// playtest killed the splash + start-card double prompt), the blank
    /// sandbox setup (fixture tray,
    /// goods picker), a stocked store, 8-heading rotation sheets for the Baron and a
    /// shopper, a tracked walk sequence (two-segment knees), the tall-aspect top bar,
    /// build mode and the exterior — asserting exactly ONE live Baron throughout.
    /// Output dir: RB_PROOF_DIR (default ~/workspace/retail-baron/proto21-renders).
    /// Run under xvfb-run with a real graphics device (NO -nographics).
    /// </summary>
    public class Proto21CaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/proto21-renders");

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

        [UnityTest]
        public IEnumerator SplashAndMenuProof()
        {
            SaveService.Delete();
            yield return Boot(0f);
            // RB-2.8.1 (Mark's 2.8 playtest: old splash, stretched play
            // button, then a SECOND play prompt): there is no splash screen
            // and no start card any more. The title is the one screen from
            // first frame — honest loading in the PLAY slot, then PLAY in
            // that same slot once boot is done, HUD hidden behind it.
            Assert.IsNull(GameObject.Find("Splash21"), "the splash screen is gone by design (title carries loading)");
            Assert.IsNull(GameObject.Find("StartCard"), "the tap-to-enter start card is gone by design");
            var menu = GameObject.Find("Menu21");
            Assert.IsNotNull(menu, "the title screen is up from the first frame");
            Assert.AreEqual(1, BaronRegistry.LiveCount, "exactly one Baron exists behind the title");
            // PLAY is inactive until boot-ready: wait for it, bounded, and
            // never invoke an inactive button.
            Button play = null;
            for (int tries = 0; tries < 80 && play == null; tries++)
            {
                foreach (var b in menu.GetComponentsInChildren<Button>(true))
                    if (b.name == "Play" && b.gameObject.activeInHierarchy) play = b;
                if (play == null) yield return new WaitForSecondsRealtime(0.25f);
            }
            Assert.IsNotNull(play, "PLAY appears in the loading slot once boot is done");
            yield return SnapFrozen("p21_menu", 1080, 2400);
            play.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.6f);
            Assert.IsNull(GameObject.Find("Menu21"), "PLAY dismisses the title — one prompt, then the game");
            yield return SnapFrozen("p21_after_play", 1080, 2400);
            SaveService.Delete();
            Debug.Log("RB_P21_PROOF title done");
        }

        [UnityTest]
        public IEnumerator StackedStoreProof()
        {
            SaveService.Delete();
            yield return Boot();
            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            yield return DismissChrome();

            // ---- the blank canvas: nothing but a floor and the fixture tray ----
            // RB-2.8.1 (Mark: "even the cash register should be purchased"):
            // no shelves, no register, no decor — the opening starts at
            // BuyRegister and the checklist prompt says so.
            Assert.AreEqual(0, Sim.Shelves.Count, "new game starts blank");
            Assert.IsFalse(Sim.HasRegister, "even the cash register must be purchased");
            Assert.AreEqual(OpeningStep.BuyRegister, OpeningFlow.StepFor(Sim));
            _hud.EnterLayout();
            yield return new WaitForSecondsRealtime(0.8f);
            yield return SnapFrozen("p21_setup_tray", 810, 1440);

            Sim.Cash = 5000;
            Sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            BuyAssign(FixtureKind.ProduceTable, "apples");
            BuyAssign(FixtureKind.Fridge, "berries");
            if (Sim.Tier < 2) Sim.Tier = 2; // RB-2.6 acceptance fix: Frozen Foods (freezer goods) unlocks at Tier 2
            BuyAssign(FixtureKind.Fridge, "icecream");
            Assert.IsTrue(Sim.QuickLayout(), "starter fixtures should find legal spots");
            yield return new WaitForSecondsRealtime(0.8f);
            yield return SnapFrozen("p21_setup_goods", 810, 1440);
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore(), "setup complete: the store opens");
            Assert.IsTrue(Sim.SetupDone);
            _view.SetLayoutMode(false);
            _view.ResetCameraView();

            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(6f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(2.5f);

            Assert.AreEqual(1, BaronRegistry.LiveCount, "exactly one Baron in the open store");
            yield return SnapFrozen("p21_main", 810, 1440);
            yield return SnapFrozen("p21_topbar_tall", 1080, 2400);

            // Entrance: the Baron at his till.
            var bp = _view.Baron.transform.position;
            _view.SetCameraView(new Vector2(bp.x, bp.z), 1.5f);
            yield return new WaitForSecondsRealtime(0.6f);
            yield return SnapFrozen("p21_entrance", 810, 1440);

            // A stocked department, close.
            foreach (var sh in Sim.Shelves)
                if (sh.Placed && sh.Assigned)
                {
                    _view.SetCameraView(new Vector2(sh.Position.x, sh.Position.z), 1.7f);
                    break;
                }
            yield return new WaitForSecondsRealtime(0.6f);
            yield return SnapFrozen("p21_department", 810, 1440);

            // ---- rotation proof: Baron + one shopper at 8 headings ----
            yield return RotationSheet();
            // ---- walk proof: tracked sequence ----
            yield return WalkSequence();

            // ---- build mode + goods picker ----
            _view.ResetCameraView();
            Sim.BeginPlacement(); // lifts every fixture back to the tray, by design
            _hud.EnterLayout();
            Assert.IsTrue(Sim.QuickLayout(), "quick layout re-places the fixtures for the picker proof");
            Shelf placed = null;
            foreach (var sh in Sim.Shelves) if (sh.Placed) { placed = sh; break; }
            Assert.IsNotNull(placed);
            typeof(StoreView).GetProperty("SelectedShelf").SetValue(_view, placed);
            yield return new WaitForSecondsRealtime(0.9f);
            yield return SnapFrozen("p21_picker", 810, 1440);
            _view.BeginPlaceShelf(placed);
            yield return new WaitForSecondsRealtime(0.9f);
            yield return SnapFrozen("p21_build", 810, 1440);
            Sim.QuickLayout();
            Sim.TryOpenStore();
            _view.SetLayoutMode(false);

            // ---- exterior: stacked cars, storefront, the one Baron inside ----
            Sim.Upg[UpgradeId.Marketing] = 8;
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(4f);
            _loop.timeScale = 1f;
            if (!_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            Assert.AreEqual(1, BaronRegistry.LiveCount, "exactly one Baron with the exterior up");
            yield return SnapFrozen("p21_exterior", 810, 1440);
            _view.ToggleExteriorView();

            // ---- perf note: slice + renderer census ----
            int slices = 0, stacks = 0;
            foreach (var ss in UnityEngine.Object.FindObjectsByType<SliceStack>(FindObjectsSortMode.None))
            { stacks++; slices += ss.SliceCount; }
            int renderers = UnityEngine.Object.FindObjectsByType<Renderer>(FindObjectsSortMode.None).Length;
            Debug.Log($"RB_P21_PERF sliceStacks={stacks} slices={slices} renderers={renderers}");
            SaveService.Delete();
            Debug.Log("RB_P21_PROOF store frames captured to " + Dir);
        }

        void BuyAssign(FixtureKind kind, string productId)
        {
            Assert.IsTrue(Sim.TryBuyFixture(kind, out var why), "buy " + kind + ": " + why);
            var shelf = Sim.Shelves[Sim.Shelves.Count - 1];
            int idx = Sim.E.products.FindIndex(p => p.id == productId);
            Assert.GreaterOrEqual(idx, 0, productId);
            Assert.IsTrue(Sim.AssignProduct(shelf, idx, out var awhy), $"assign {productId} to {kind}: " + awhy);
        }

        IEnumerator RotationSheet()
        {
            // The Baron at his till.
            var baron = _view.Baron.transform;
            _view.SetCameraView(new Vector2(baron.position.x, baron.position.z), 1.45f);
            float[] headings = { 0, 45, 90, 135, 180, 225, 270, 315 };
            foreach (var h in headings)
            {
                baron.localRotation = Quaternion.Euler(0, h, 0);
                yield return new WaitForSecondsRealtime(0.15f);
                yield return SnapFrozen($"p21_rot_baron_{h:000}", 540, 960);
            }
            baron.localRotation = Quaternion.identity;

            // A shopper, driven by its sim heading exactly as in play.
            Customer walker = null;
            _loop.timeScale = 3f;
            for (int tries = 0; tries < 40 && walker == null; tries++)
            {
                foreach (var c in Sim.Customers) if (c.Phase == CustomerPhase.Walk) { walker = c; break; }
                if (walker == null) yield return new WaitForSecondsRealtime(0.25f);
            }
            _loop.timeScale = 1f;
            Assert.IsNotNull(walker, "rotation proof needs a shopper");
            var wt = _view.CustomerTransform(walker);
            Assert.IsNotNull(wt);
            _view.SetCameraView(new Vector2(wt.position.x, wt.position.z), 1.45f);
            foreach (var h in headings)
            {
                walker.Heading = h;
                yield return new WaitForSecondsRealtime(0.15f);
                var p = wt.position;
                _view.SetCameraView(new Vector2(p.x, p.z), 1.45f);
                yield return SnapFrozen($"p21_rot_shop_{h:000}", 540, 960);
            }
        }

        IEnumerator WalkSequence()
        {
            _loop.timeScale = 3f;
            Customer walker = null;
            for (int tries = 0; tries < 40 && walker == null; tries++)
            {
                foreach (var c in Sim.Customers)
                    if (c.Phase == CustomerPhase.Walk) { walker = c; break; }
                if (walker == null) yield return new WaitForSecondsRealtime(0.25f);
            }
            _loop.timeScale = 1f;
            Assert.IsNotNull(walker, "walk proof needs a walking customer");
            for (int i = 0; i < 12; i++)
            {
                var wt = _view.CustomerTransform(walker);
                if (wt != null) _view.SetCameraView(new Vector2(wt.position.x, wt.position.z), 1.35f);
                yield return new WaitForSecondsRealtime(0.05f);
                yield return SnapFrozen($"p21_seq_walk_{i:00}", 540, 960);
                yield return new WaitForSecondsRealtime(0.083f);
            }
        }

        // RB-2.8.1: no StartCard to dismiss — the title's PLAY (inactive
        // until boot-ready) is the only gate. Poll for it, bounded.
        IEnumerator DismissChrome()
        {
            var menu = GameObject.Find("Menu21");
            if (menu == null) yield break;
            Button play = null;
            for (int tries = 0; tries < 80 && play == null; tries++)
            {
                foreach (var mb in menu.GetComponentsInChildren<Button>(true))
                    if (mb.name == "Play" && mb.gameObject.activeInHierarchy) play = mb;
                if (play == null) yield return new WaitForSecondsRealtime(0.25f);
            }
            Assert.IsNotNull(play, "title PLAY becomes active once boot is done");
            play.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.4f);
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
            Debug.Log($"RB_P21_PROOF {name} mean={mean:0.0} sd={sd:0.0} -> {path}");
            Assert.Greater(sd, 4.0, "frame looks FLAT/BLANK: " + name);
        }
    }
}
