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
    /// RB-2.8.2 Phase 2 proof frames + integration assertions:
    ///   beta_10 expansion preview (gold outline + pads, East Wing)
    ///   beta_11 expanded interior (East Wing + Back Hall built, shelf in wing)
    ///   beta_12 exterior zoomed all the way out (facade + sign + parking)
    ///   beta_13 front-wall cutaway mid-fade
    /// Same boot/snap technique as Frames281CaptureTests. Output:
    /// proof/proof-frames-2.8.2-beta (continuing the beta numbering).
    /// </summary>
    public class Expansion282CaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            "workspace/retail-baron-2.8/proof/proof-frames-2.8.2-beta");

        IEnumerator Boot()
        {
            Directory.CreateDirectory(Dir);
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(1.5f);
            _loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            _view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            _hud = UnityEngine.Object.FindFirstObjectByType<GameHud>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_view); Assert.IsNotNull(_hud);
        }

        IEnumerator WaitUntil(Func<bool> cond, float seconds, string what)
        {
            float waited = 0f;
            while (!cond())
            {
                if (waited >= seconds) Assert.Fail("timed out waiting for " + what);
                yield return new WaitForSecondsRealtime(0.25f);
                waited += 0.25f;
            }
        }

        [UnityTest]
        public IEnumerator ExpansionPhase2Frames()
        {
            yield return Boot();
            yield return WaitUntil(() =>
            {
                var go = GameObject.Find("Play");
                return go != null && go.activeInHierarchy;
            }, 20f, "title PLAY");
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            GameObject.Find("Play").GetComponent<Button>().onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);

            // Stage a trading starter store through sim verbs.
            Sim.Cash = 20000;
            Assert.IsTrue(Sim.TryBuyRegister(out var why), why);
            bool tillPlaced = false;
            for (int cx = 0; cx < LayoutGrid.Width && !tillPlaced; cx++)
                for (int cz = 0; cz < LayoutGrid.Height && !tillPlaced; cz++)
                    tillPlaced = Sim.TryPlaceCheckout(cx, cz, 0, out why);
            Assert.IsTrue(tillPlaced, "checkout placed: " + why);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.ProduceTable, out why), why);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.Fridge, out why), why);
            Assert.IsTrue(Sim.QuickLayout(), "starter layout");
            int apples = Sim.E.products.FindIndex(p => p.id == "apples");
            foreach (var sh in Sim.Shelves)
                if (sh.Product == null) Sim.AssignProduct(sh, apples, out _);
            Assert.IsTrue(Sim.TryOrderWarehouse(Sim.E.products[apples]), "stock order");
            for (int i = 0; i < 220; i++) Sim.Tick(0.1f);
            foreach (var sh in Sim.Shelves) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore(), Sim.OpenBlockReason());
            _view.RefreshLayoutVisuals();
            yield return new WaitForSecondsRealtime(0.8f);

            // Pads stand at the edge for the next parcel each direction.
            Assert.IsNotNull(GameObject.Find("SectionPad_WestNook"), "west pad");
            Assert.IsNotNull(GameObject.Find("SectionPad_BackHall"), "back pad");
            Assert.IsNotNull(GameObject.Find("SectionPad_EastWing"), "east pad");
            Assert.IsNull(GameObject.Find("SectionPad_EastWingII"), "east II pad waits for east I");

            // ---- beta_10: preview the East Wing, zoomed out a touch so the
            // gold strip + pads read. Facade should be fading in at 0.7.
            _hud.EnterLayout();
            var tab5 = GameObject.Find("Tab5");
            if (tab5 != null) tab5.GetComponent<Button>().onClick.Invoke(); // Walls & Floor: parcel cards
            _view.SetSectionPreview(SectionId.EastWing);
            _view.SetCameraView(new Vector2(2.4f, -0.6f), 0.6f);
            yield return new WaitForSecondsRealtime(1.0f);
            Assert.IsNotNull(GameObject.Find("SectionPreview"), "preview outline up");
            Snap("beta_10_expansion_preview");

            // Buy East Wing + Back Hall through the sim verb the tray uses;
            // the view rebuilds on the new footprint with the build moment.
            Assert.IsTrue(Sim.TryBuySection(SectionId.EastWing, out why), why);
            yield return new WaitForSecondsRealtime(0.4f);
            Assert.IsTrue(Sim.TryBuySection(SectionId.BackHall, out why), why);
            yield return new WaitForSecondsRealtime(1.4f); // build moment settles
            Assert.IsNull(GameObject.Find("SectionPad_EastWing"), "bought pad gone");
            Assert.IsNotNull(GameObject.Find("SectionPad_EastWingII"), "next east pad appears");

            // A shelf placed deep in the new wing proves immediate placeability.
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.ProduceTable, out why), why);
            var wingShelf = Sim.Shelves[Sim.Shelves.Count - 1];
            Assert.IsTrue(Sim.TryPlaceShelf(wingShelf,
                LayoutGrid.CellX(6.5f), LayoutGrid.CellZ(-2f), 0, out why), why);
            Sim.AssignProduct(wingShelf, apples, out _);
            _view.RefreshLayoutVisuals();
            // Stock everything a little so the interior reads alive.
            foreach (var sh in Sim.Shelves) Sim.RestockShelf(sh);
            for (int i = 0; i < 40; i++) Sim.Tick(0.25f);
            yield return new WaitForSecondsRealtime(0.8f);

            // ---- beta_11: expanded interior at gameplay zoom (facade gone).
            _view.SetCameraView(new Vector2(1.0f, -0.4f), 0.95f);
            yield return new WaitForSecondsRealtime(1.0f);
            Assert.Less(_view.FrontWallAlphaNow, 0.05f, "facade gone at gameplay zoom");
            Snap("beta_11_expanded_interior");

            _view.SetLayoutMode(false); // exterior frames without the build tray
            yield return new WaitForSecondsRealtime(0.6f);
            // ---- beta_12: zoomed ALL the way out — facade, sign, sidewalk,
            // parking bays and street read as a real shop.
            _view.SetCameraView(new Vector2(0.8f, 1.6f), CameraMath.MinZoom);
            yield return new WaitForSecondsRealtime(1.4f);
            Assert.Greater(_view.FrontWallAlphaNow, 0.95f, "facade solid zoomed out");
            var front = GameObject.Find("FrontGroup");
            Assert.IsNotNull(front, "front group present");
            Assert.IsTrue(front.activeInHierarchy, "front group visible zoomed out");
            Snap("beta_12_exterior_zoomed_out");

            // ---- beta_13: mid-fade cutaway.
            _view.SetCameraView(new Vector2(0.8f, 0.8f), 0.75f);
            yield return new WaitForSecondsRealtime(1.4f);
            float alpha = _view.FrontWallAlphaNow;
            Assert.Greater(alpha, 0.15f, "mid-fade alpha above gone");
            Assert.Less(alpha, 0.85f, "mid-fade alpha below solid");
            Snap("beta_13_cutaway_midfade");

            // Exterior view forces the shopfront solid at any zoom.
            _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(1.2f);
            Assert.Greater(_view.FrontWallAlphaNow, 0.95f, "exterior view facade solid");
            Snap("beta_14_exterior_view");
            _view.ToggleExteriorView();
            SaveService.Delete();
            Debug.Log("RB282_PHASE2_FRAMES done");
        }

        void Snap(string name)
        {
            var cam = _view != null ? _view.cam : Camera.main;
            Assert.IsNotNull(cam, "no camera for " + name);
            foreach (var c in UnityEngine.Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
            {
                if (c.renderMode == RenderMode.WorldSpace) continue;
                c.renderMode = RenderMode.ScreenSpaceCamera;
                c.worldCamera = cam;
                c.planeDistance = 2;
            }
            Canvas.ForceUpdateCanvases();
            const int W = 810, H = 1440;
            var rt = new RenderTexture(W, H, 24);
            var prev = cam.targetTexture;
            float prevAspect = cam.aspect;
            cam.aspect = (float)W / H;
            cam.targetTexture = rt;
            cam.Render();
            cam.aspect = prevAspect;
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
