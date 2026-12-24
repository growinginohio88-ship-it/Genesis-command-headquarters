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
    /// RB-2.8 proof frames: the new surfaces at phone size — live title menu,
    /// build rail, Sandbox sheet, open store, marquee storefront sign,
    /// tutorial ghost, fixture popup. Same RenderTexture technique as
    /// ProofCaptureTests; every frame is variance-checked.
    /// Output: RB_PROOF_DIR (default ~/workspace/retail-baron/revamp-2.8/proof-frames-2.8).
    /// </summary>
    public class Frames28CaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/revamp-2.8/proof-frames-2.8");

        IEnumerator Boot()
        {
            Directory.CreateDirectory(Dir);
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(2.5f);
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

        Button FindButton(string goName)
        {
            var go = GameObject.Find(goName);
            return go != null ? go.GetComponent<Button>() : null;
        }

        Button FindButtonByText(string fragment)
        {
            foreach (var b in UnityEngine.Object.FindObjectsByType<Button>(FindObjectsSortMode.None))
            {
                if (!b.gameObject.activeInHierarchy) continue;
                var t = b.GetComponentInChildren<Text>();
                if (t != null && t.text.Contains(fragment)) return b;
            }
            return null;
        }

        // RB-2.8.1: the title carries loading and PLAY is inactive until
        // boot-ready — poll for the active button, bounded, instead of
        // invoking whatever GameObject.Find happens to surface.
        IEnumerator WaitForPlay()
        {
            for (int tries = 0; tries < 80; tries++)
            {
                var play = FindButton("Play");
                if (play != null && play.gameObject.activeInHierarchy) yield break;
                yield return new WaitForSecondsRealtime(0.25f);
            }
            Assert.Fail("title PLAY never became active (boot never finished?)");
        }

        [UnityTest]
        public IEnumerator Frames28()
        {
            yield return Boot();
            yield return WaitForPlay(); // title loading done, PLAY in its slot
            Snap("rb28_menu");

            // Into the store the fresh-game way: Play, then layout (closed store).
            var play = FindButton("Play");
            Assert.IsNotNull(play, "menu Play button");
            play.onClick.Invoke();
            yield return new WaitForSecondsRealtime(1.2f);
            var cold = FindButton("Tab1"); // the rail's Cold tab (BuildLayoutBar)
            Assert.IsNotNull(cold, "build rail Cold tab");
            cold.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.6f);
            Snap("rb28_build_rail");

            // Set the store up and open it. RB-2.8.1 blank canvas: the
            // register is bought first and QuickLayout places the owned
            // register with the shelves — verified step by step so a
            // staging failure names itself instead of a bare TryOpenStore.
            Assert.IsFalse(Sim.HasRegister, "blank canvas: no register until bought");
            Sim.Cash = 5000;
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.CashRegister, out var regWhy), "buy register: " + regWhy);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.ProduceTable, out var ptWhy), "buy produce table: " + ptWhy);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.Fridge, out var frWhy), "buy fridge: " + frWhy);
            Assert.IsTrue(Sim.QuickLayout(), "quick layout places register + shelves");
            Assert.IsTrue(Sim.RegisterPlaced, "QuickLayout places the bought register");
            foreach (var sh in Sim.Shelves)
            {
                var compat = Sim.CompatibleProducts(sh.Fixture);
                Assert.Greater(compat.Count, 0, "compatible goods for " + sh.Fixture);
                Assert.IsTrue(Sim.AssignProduct(sh, compat[0], out var asWhy), "assign goods: " + asWhy);
                Assert.Greater(Sim.RestockShelf(sh), 0, "shelf stocked before opening");
            }
            Sim.FtueStep = FtueTracker.DoneStep;
            Assert.IsNull(Sim.OpenBlockReason(), "nothing blocks opening");
            Assert.IsTrue(Sim.TryOpenStore(), "store opens for frames");
            _view.SetLayoutMode(false);
            _view.ResetCameraView();
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(5f);
            _loop.timeScale = 1f;
            yield return new WaitForSecondsRealtime(1f);
            Snap("rb28_store_open");

            // Sandbox sheet through the real player path: MORE, then the row.
            var more = FindButtonByText("MORE");
            Assert.IsNotNull(more, "MORE nav button");
            more.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.7f);
            // MORE rows carry their title as a Label and an "Open" button on
            // the same card: find the card by its label, click its button.
            Button row = null;
            foreach (var t in UnityEngine.Object.FindObjectsByType<Text>(FindObjectsSortMode.None))
            {
                // The exact row title — the What's New row's sub also says "Sandbox".
                if (!t.gameObject.activeInHierarchy || !t.text.StartsWith("Sandbox —")) continue;
                var card = t.transform.parent;
                if (card != null) row = card.GetComponentInChildren<Button>();
                if (row != null) break;
            }
            Assert.IsNotNull(row, "Sandbox row in MORE");
            row.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.7f);
            Snap("rb28_sandbox_sheet");
            var close = FindButtonByText("Close");
            Assert.IsNotNull(close, "sheet Close button");
            close.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.5f);

            // Marquee sign on the storefront.
            Sim.Sandbox.SignStyle = 5; Sim.Sandbox.SignSize = 3; Sim.Sandbox.SignColor = 2;
            if (!_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            Snap("rb28_exterior_sign");
            if (_view.ExteriorView) _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(0.8f);

            // Long-press popup on the first placed shelf (the handler the
            // camera's long-press fires, invoked directly), in Build mode —
            // the popup's home ground.
            _hud.EnterLayout();
            yield return new WaitForSecondsRealtime(0.6f);
            // The FTUE/coach cards from the open-store phase share the popup's
            // band in this staged shot; in real play they never coexist (the
            // long-press only fires in Layout mode). Hide them for the frame.
            foreach (var go in UnityEngine.Object.FindObjectsByType<GameObject>(FindObjectsSortMode.None))
                if (go.name == "FTUE" || go.name == "TutCard27") go.SetActive(false);
            var shelf = Sim.Shelves.Count > 0 ? Sim.Shelves[0] : null;
            Assert.IsNotNull(shelf, "a placed shelf for the popup");
            var hf = BindingFlags.NonPublic | BindingFlags.Instance;
            typeof(GameHud).GetMethod("OnShelfLongPressed28", hf).Invoke(_hud, new object[] { shelf });
            yield return new WaitForSecondsRealtime(0.6f);
            Snap("rb28_fixture_popup");
            typeof(GameHud).GetMethod("HideLongPress28", hf).Invoke(_hud, null);

            // Tutorial ghost: fresh game, tour running; entering Build mode
            // completes step 0, so the ghost cast appears for step 1.
            _loop.ResetGame();
            _hud.StartTutorial27();
            _hud.EnterLayout();
            yield return new WaitForSecondsRealtime(1.2f);
            Snap("rb28_tutorial_ghost");
            SaveService.Delete();
            Debug.Log("RB28_FRAMES done");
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
            File.WriteAllBytes(Path.Combine(Dir, name + ".png"), tex.EncodeToPNG());
            var px = tex.GetPixels32();
            long sum = 0; int n = 0;
            for (int i = 0; i < px.Length; i += 977) { sum += px[i].r + px[i].g + px[i].b; n++; }
            long mean = sum / Math.Max(1, n);
            long varSum = 0;
            for (int i = 0; i < px.Length; i += 977) { long d = (px[i].r + px[i].g + px[i].b) - mean; varSum += d * d; }
            Assert.Greater(varSum / Math.Max(1, n), 100, name + " frame looks flat/black");
            UnityEngine.Object.Destroy(tex);
        }
    }
}
