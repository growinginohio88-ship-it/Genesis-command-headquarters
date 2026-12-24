using System;
using System.Collections;
using System.IO;
using System.Reflection;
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
    /// Prototype 2.0 proof renderer (2026-12-19). Same harness as the Visual Pass proof
    /// (RenderTexture + ReadPixels, HUD canvas switched to ScreenSpaceCamera, flat-frame
    /// variance assertions), driving the flat-2D build through: main screen, shop panel,
    /// build mode, exterior, a shopper walk-cycle frame sequence, a Baron wave + hat-tip
    /// sequence, and the rank-up age-transition celebration sequence.
    /// Output dir: RB_PROOF_DIR (default ~/workspace/retail-baron/proto2-renders).
    /// Run: -runTests -testPlatform PlayMode -testFilter RetailBaron.Tests.PlayMode.Proto2CaptureTests
    /// </summary>
    public class Proto2CaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        JuiceDirector _juice;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/proto2-renders");

        [UnityTest]
        public IEnumerator Proto2ProofFrames()
        {
            Directory.CreateDirectory(Dir);
            SaveService.Delete();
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
                canvas.planeDistance = 2;
            }

            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            yield return DismissTitle();
            // Prototype 2.1: a fresh game is a blank store — run the sandbox opening
            // (buy fixtures, place, assign goods, stock) before opening the doors.
            Sim.Cash = 5000;
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.CashRegister, out var regWhy),
                "proof: buy register: " + regWhy); // RB-2.8.1: register first (blank canvas)
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.ProduceTable, out var ptWhy),
                "proof: buy produce table: " + ptWhy);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.Fridge, out var frWhy),
                "proof: buy fridge: " + frWhy);
            Assert.IsTrue(Sim.QuickLayout(), "proof: fixtures placed");
            // RB-2.8.1 spawn gating: no placed register (or nothing stocked)
            // means SpawnCustomer returns null — pin the staging, don't
            // discover it 20 s later as a missing walker.
            Assert.IsTrue(Sim.RegisterPlaced, "proof: register placed by QuickLayout");
            foreach (var sh in Sim.Shelves)
            {
                var compat = Sim.CompatibleProducts(sh.Fixture);
                if (compat.Count > 0) Sim.AssignProduct(sh, compat[0], out _);
                Sim.RestockShelf(sh);
            }
            Assert.IsTrue(Sim.Shelves.Exists(sh => sh.Placed && sh.Stock > 0),
                "proof: a placed shelf is stocked, so shoppers can spawn");
            Assert.IsTrue(Sim.TryOpenStore(),
                "proof: store should open after the sandbox setup: " + Sim.OpenBlockReason());
            _view.ResetCameraView();

            Sim.Cash = 5000;
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(6f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(2.5f);
            yield return SnapFrozen("p2_main");

            // ---- walk-cycle sequence: 12 frames over ~1 s, camera TRACKING a
            // shopper who is actually walking (the first capture framed an empty
            // aisle — a fixed camera proves nothing about walk cycles) ----
            // Stage the walker deterministically (same technique as
            // Frames281's crowd): organic spawn timing after the 25x run
            // made this sequence wait on luck — and behind the 2.8.1 title
            // gate it never arrived at all. Restock first so the spawn
            // gate (placed register + stocked shelf) is provably open,
            // then SpawnShopperNow — the same entry the sim's spawn timer
            // uses — puts a shopper at the door already in Walk phase.
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Customer walker = Sim.SpawnShopperNow();
            if (walker != null && walker.Phase != CustomerPhase.Walk) walker = null;
            // Fallback only: the store was at MaxCustomersNow (spawn
            // refused) or the fresh shopper had no route — take any
            // shopper already walking, with a short bounded poll.
            _loop.timeScale = 3f;
            for (int tries = 0; tries < 40 && walker == null; tries++)
            {
                foreach (var c in Sim.Customers)
                    if (c.Phase == CustomerPhase.Walk) { walker = c; break; }
                if (walker == null)
                {
                    var spawned = Sim.SpawnShopperNow();
                    if (spawned != null && spawned.Phase == CustomerPhase.Walk) walker = spawned;
                    else yield return new WaitForSecondsRealtime(0.25f);
                }
            }
            _loop.timeScale = 1f;
            Assert.IsNotNull(walker,
                "proof: no walking customer for the walk sequence " +
                $"(customers={Sim.Customers.Count}, registerPlaced={Sim.RegisterPlaced}, " +
                $"storeOpen={Sim.StoreOpen}, titleGate={_loop.TitleGate})");
            for (int i = 0; i < 12; i++)
            {
                var wt = _view.CustomerTransform(walker);
                if (wt != null) _view.SetCameraView(new Vector2(wt.position.x, wt.position.z), 1.35f);
                yield return new WaitForSecondsRealtime(0.05f);
                yield return SnapFrozen($"p2_seq_walk_{i:00}");
                yield return new WaitForSecondsRealtime(0.083f);
            }

            // ---- Baron sequence: wave, then the signature hat-tip ----
            _view.SetCameraView(new Vector2(4.4f, 0.6f), 1.6f);
            yield return new WaitForSecondsRealtime(0.8f);
            // REQUIREMENT CHANGE (2.7, Mark's #4/#15): the puppet cast was rejected
            // and replaced by Style 1 true low-poly 3D — the Baron is now driven by
            // LowPolyFigure, not PuppetRig. This proof keeps its purpose (Baron
            // present, waves for the camera) against the new rig; the hat-tip
            // one-shot has no low-poly equivalent yet, so the wave pose is held
            // for those frames instead.
            var rig = _view.Baron != null ? _view.Baron.GetComponent<RetailBaron.Store.LowPoly.LowPolyFigure>() : null;
            var castBaron = _view.Baron != null
                ? _view.Baron.GetComponentInChildren<RetailBaron.Characters.Cast282Figure>() : null;
            Assert.IsTrue(rig != null || castBaron != null,
                "proof: Baron has neither LowPolyFigure nor 2.8.2 cast figure");
            if (rig != null) rig.SetPose(RetailBaron.Store.LowPoly.FigurePose.Wave, 1.6f);
            else _view.Baron.Play("Wave");
            for (int i = 0; i < 8; i++)
            {
                yield return SnapFrozen($"p2_seq_baron_wave_{i:00}");
                yield return new WaitForSecondsRealtime(0.09f);
            }
            if (rig != null) rig.SetPose(RetailBaron.Store.LowPoly.FigurePose.Wave, 1.6f); else _view.Baron.Play("Wave");
            for (int i = 0; i < 8; i++)
            {
                yield return SnapFrozen($"p2_seq_baron_tip_{i:00}");
                yield return new WaitForSecondsRealtime(0.09f);
            }
            yield return SnapFrozen("p2_baron_closeup");

            // ---- shop panel (the Upgrades sheet) ----
            _view.ResetCameraView();
            ToggleSheet("Upgrades");
            yield return new WaitForSecondsRealtime(1f);
            yield return SnapFrozen("p2_shop");
            ToggleSheet("Upgrades");

            // ---- build mode: tray + ghost + grid ----
            Sim.BeginPlacement();
            _hud.EnterLayout();
            _view.BeginPlaceShelf(Sim.Shelves[1]);
            yield return new WaitForSecondsRealtime(1f);
            yield return SnapFrozen("p2_build");
            var s = Sim.Shelves;
            // RB-2.8.1: (-4.4,-4.4) is inside the warehouse closet now; one row forward is legal floor.
            Sim.TryPlaceShelf(s[0], LayoutGrid.CellX(-4.4f), LayoutGrid.CellZ(-3.4f), 0, out _);
            if (s.Count > 1) Sim.TryPlaceShelf(s[1], LayoutGrid.CellX(-1.9f), LayoutGrid.CellZ(-4.4f), 1, out _);
            for (int i = 2; i < s.Count; i++) Sim.TryPlaceShelf(s[i], s[i].GridX, s[i].GridZ, s[i].Rot, out _);
            Sim.TryOpenStore();
            _view.SetLayoutMode(false);
            _view.RefreshLayoutVisuals();
            yield return new WaitForSecondsRealtime(1f);

            // ---- rank-up age transition: climb tier 3 -> 4 (rank 3 -> 4 crosses
            // Young -> Middle Age); capture the celebration as a sequence ----
            DismissModal();
            Sim.Cash = 999999;
            while (Sim.Tier < 3 && Sim.TryExpand()) DismissModal();
            yield return new WaitForSecondsRealtime(0.8f);
            DismissModal();
            Assert.IsTrue(Sim.TryExpand(), "proof: expand to tier 4 should succeed");
            for (int i = 0; i < 12; i++)
            {
                yield return SnapFrozen($"p2_seq_rank_{i:00}");
                yield return new WaitForSecondsRealtime(0.083f);
            }
            yield return SnapFrozen("p2_rankup");
            DismissModal();

            // ---- exterior: lot, flat cars, storefront + name ----
            Sim.Upg[UpgradeId.Marketing] = 8;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            _view.RefreshLayoutVisuals();
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(5f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Sim.Rep = 74f;
            yield return new WaitForSecondsRealtime(2.5f);
            if (!_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            yield return SnapFrozen("p2_exterior");
            _view.ToggleExteriorView();

            SaveService.Delete();
            Debug.Log("RB_P2_PROOF all frames captured to " + Dir);
        }

        void ToggleSheet(string kindName)
        {
            // GameHud.Toggle(SheetKind) is private; the proof drives it by reflection,
            // exactly as a tap on the dock button would.
            var t = typeof(GameHud);
            var enumType = t.GetNestedType("SheetKind", BindingFlags.NonPublic);
            var m = t.GetMethod("Toggle", BindingFlags.NonPublic | BindingFlags.Instance);
            if (enumType == null || m == null) { Debug.LogWarning("RB_P2 ToggleSheet: HUD API not found"); return; }
            m.Invoke(_hud, new[] { Enum.Parse(enumType, kindName) });
        }

        // RB-2.8.1: the StartCard tap-to-enter prompt is retired — the
        // title (Menu21) is the one screen, and its gold PLAY is inactive
        // while boot progress runs in its slot. The old dismissal keyed
        // off GameObject.Find("StartCard") and returned early when it was
        // null, so the title never came down, GameLoop.TitleGate held the
        // sim for the whole proof, and no customer ever spawned. Enter
        // the way a player does: poll (bounded) for PLAY to go live, tap
        // it, and prove the title is down and the sim ungated.
        IEnumerator DismissTitle()
        {
            var menu = GameObject.Find("Menu21");
            Assert.IsNotNull(menu, "proof: title screen up at boot");
            Button play = null;
            for (int tries = 0; tries < 80 && play == null; tries++)
            {
                foreach (var b in menu.GetComponentsInChildren<Button>(true))
                    if (b.name == "Play" && b.gameObject.activeInHierarchy) play = b;
                if (play == null) yield return new WaitForSecondsRealtime(0.25f);
            }
            Assert.IsNotNull(play, "proof: title PLAY never became active (boot never finished?)");
            play.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.4f);
            Assert.IsNull(GameObject.Find("Menu21"), "proof: PLAY dismisses the title");
            Assert.IsFalse(_loop.TitleGate, "proof: entering ungates the sim");
        }

        void DismissModal()
        {
            var modal = GameObject.Find("Modal");
            if (modal == null || !modal.activeInHierarchy) return;
            foreach (var b in modal.GetComponentsInChildren<Button>(true))
                if (b.gameObject.activeInHierarchy) b.onClick.Invoke();
            modal.SetActive(false);
        }

        // CAPTURE ENVIRONMENT: run these tests under a real graphics device
        // (xvfb-run, NO -nographics). Unity's -nographics stub segfaults in the
        // dynamic sprite batcher on sprite-heavy scenes — that was the "sprite
        // batcher crash" that ate a long bisect; content, imports and atlases were
        // all innocent. Freezing both time scales for the render additionally
        // keeps figures from spawning/despawning mid-capture; motion between
        // sequence frames still advances while unfrozen.
        IEnumerator SnapFrozen(string name)
        {
            float prevLoop = _loop.timeScale;
            float prevTime = Time.timeScale;
            _loop.timeScale = 0f;
            Time.timeScale = 0f;
            yield return null;
            Snap(name);
            _loop.timeScale = prevLoop;
            Time.timeScale = prevTime;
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
            Debug.Log($"RB_P2_PROOF {name} mean={mean:0.0} sd={sd:0.0} -> {path}");
            Assert.Greater(sd, 4.0, "frame looks FLAT/BLANK: " + name);
        }
    }
}
