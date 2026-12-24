using System;
using System.Collections;
using System.IO;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Data;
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
    /// RB-2.8.2 Phase 4 proof frames + integration assertions:
    ///   beta_20 store unlit (neutral, exactly the pre-lighting store)
    ///   beta_21 same camera: pendants + chandelier + sconces hung
    ///   beta_22 Build → Lights cards (cost / Rep / footfall plain)
    ///   beta_23 polished fixture kinds + department medallions
    ///   beta_24 exterior: 3D cars nose-in, crowned lamp posts, lit windows
    /// Same boot/snap technique as Phase3CaptureTests.
    /// </summary>
    public class Phase4CaptureTests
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

        int CountNamed(string name)
        {
            int n = 0;
            foreach (var go in UnityEngine.Object.FindObjectsByType<GameObject>(FindObjectsSortMode.None))
                if (go.name == name && go.activeInHierarchy) n++;
            return n;
        }

        int EnabledPointLights()
        {
            int n = 0;
            foreach (var l in UnityEngine.Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
                if (l.type == LightType.Point && l.enabled && l.gameObject.activeInHierarchy
                    && l.gameObject.name.StartsWith("BaronPointLight")) n++;
            return n;
        }

        void BuyAndPlace(LightKind kind, int anchor)
        {
            Assert.IsTrue(Sim.TryBuyLight(kind, out var why), kind + ": " + why);
            var f = Sim.Lights[Sim.Lights.Count - 1];
            Assert.IsTrue(Sim.TryPlaceLight(f, anchor, out why), kind + " place: " + why);
        }

        [UnityTest]
        public IEnumerator Phase4Frames()
        {
            yield return Boot();
            yield return WaitUntil(() =>
            {
                var go = GameObject.Find("Play");
                return go != null && go.activeInHierarchy;
            }, 20f, "title PLAY");
            // Title carries the shipped version.
            bool sawVersion = false;
            foreach (var t in UnityEngine.Object.FindObjectsByType<Text>(FindObjectsSortMode.None))
                if (t.text != null && t.text.Contains("v" + Application.version)) sawVersion = true;
            Assert.IsTrue(sawVersion, "title shows the app version");
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            GameObject.Find("Play").GetComponent<Button>().onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);

            // Stage a trading store through sim verbs.
            Sim.Cash = 60000;
            Sim.Tier = 6; // staging: department fixtures open for the frames
            Assert.IsTrue(Sim.TryBuyRegister(out var why), why);
            bool tillPlaced = false;
            for (int cx = 0; cx < LayoutGrid.Width && !tillPlaced; cx++)
                for (int cz = 0; cz < LayoutGrid.Height && !tillPlaced; cz++)
                    tillPlaced = Sim.TryPlaceCheckout(cx, cz, 0, out why);
            Assert.IsTrue(tillPlaced, "checkout placed: " + why);
            foreach (var kind in new[] { FixtureKind.ProduceTable, FixtureKind.BakeryCase,
                                         FixtureKind.ElectronicsRack, FixtureKind.AutoRack,
                                         FixtureKind.GardenBench, FixtureKind.Fridge })
                Assert.IsTrue(Sim.TryBuyFixture(kind, out why), why);
            // Spread the fixture kinds across the floor so each reads in
            // the frames (QuickLayout stacks them in one column).
            var spots = new[] { (4, 6), (7, 6), (10, 6), (4, 10), (7, 10), (10, 10) };
            for (int i = 0; i < Sim.Shelves.Count && i < spots.Length; i++)
            {
                bool placedShelf = false;
                for (int dx = 0; dx < 3 && !placedShelf; dx++)
                    for (int dz = 0; dz < 3 && !placedShelf; dz++)
                        placedShelf = Sim.TryPlaceShelf(Sim.Shelves[i],
                            spots[i].Item1 + dx, spots[i].Item2 + dz, 0, out why);
                Assert.IsTrue(placedShelf, "fixture spread: " + why);
            }
            int apples = Sim.E.products.FindIndex(p => p.id == "apples");
            foreach (var sh in Sim.Shelves)
                if (sh.Product == null) Sim.AssignProduct(sh, apples, out _);
            Assert.IsTrue(Sim.TryOrderWarehouse(Sim.E.products[apples]), "stock order");
            for (int i = 0; i < 220; i++) Sim.Tick(0.1f);
            foreach (var sh in Sim.Shelves) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore(), Sim.OpenBlockReason());
            _view.RefreshLayoutVisuals();
            _view.SetLayoutMode(false);
            yield return new WaitForSecondsRealtime(0.8f);

            // ---- beta_20: unlit store, neutral contract.
            Assert.AreEqual(0, Sim.PlacedLightCount);
            Assert.AreEqual(50, Sim.Sandbox.LightingLevel, "unlit = neutral 50");
            Assert.AreEqual(1f, Sim.DemandNow().LightingFactor, 0.001f, "unlit demand neutral");
            _view.SetCameraView(new Vector2(0f, -0.2f), 0.9f);
            yield return new WaitForSecondsRealtime(1.2f);
            Snap("beta_20_store_unlit");

            // ---- beta_21: same camera, lit. Chandelier centre, pendants
            // around, sconces on the back wall, lamp posts crowned.
            var anchors = Sim.LightAnchorsFor(LightKind.Pendant);
            int centre = 0; float bestD = float.MaxValue;
            for (int i = 0; i < anchors.Count; i++)
            {
                float d = (anchors[i].x - Sim.Footprint.CentreX) * (anchors[i].x - Sim.Footprint.CentreX)
                        + (anchors[i].z - Sim.Footprint.CentreZ) * (anchors[i].z - Sim.Footprint.CentreZ);
                if (d < bestD) { bestD = d; centre = i; }
            }
            BuyAndPlace(LightKind.Chandelier, centre);
            for (int i = 0; i < anchors.Count; i++)
            {
                if (i == centre) continue;
                BuyAndPlace(LightKind.Pendant, i);
            }
            var sconceAnchors = Sim.LightAnchorsFor(LightKind.Sconce);
            for (int i = 0; i < sconceAnchors.Count && i < 8; i += 2)
                BuyAndPlace(LightKind.Sconce, i);
            var lampAnchors = Sim.LightAnchorsFor(LightKind.StreetLamp);
            for (int i = 0; i < lampAnchors.Count; i++)
                BuyAndPlace(LightKind.StreetLamp, i);
            _view.RefreshLightingViews();
            yield return new WaitForSecondsRealtime(1.2f);
            Assert.Greater(Sim.LightingCoverage01, 0.9f, "floor grandly lit");
            Assert.Greater(Sim.Sandbox.LightingLevel, 75, "level well above neutral");
            Assert.Greater(Sim.DemandNow().LightingFactor, 1.02f, "footfall term lifted");
            Assert.Greater(Sim.LightingRepRating, 6, "Rep rating plain");
            Assert.Greater(CountNamed("Light_Pendant"), 0, "pendant views");
            Assert.Greater(CountNamed("Light_Chandelier"), 0, "chandelier view");
            Assert.Greater(CountNamed("Light_Sconce"), 0, "sconce views");
            Assert.Greater(CountNamed("Light_StreetLamp"), 0, "lamp upgrades");
            Assert.Greater(CountNamed("LightPool"), 0, "fake light pools");
            Assert.LessOrEqual(EnabledPointLights(), 6, "realtime lights capped for mobile");
            Assert.Greater(EnabledPointLights(), 0, "some realtime light");
            var demandText = GameObject.Find("Demand").GetComponentInChildren<Text>();
            StringAssert.Contains("Light", demandText.text, "demand pill shows lighting: " + demandText.text);
            Snap("beta_21_store_lit_pendants_chandelier");

            // ---- beta_22: Build → Lights cards.
            _view.SetLayoutMode(true);
            yield return new WaitForSecondsRealtime(0.5f);
            var lightsTab = GameObject.Find("Tab5");
            Assert.IsNotNull(lightsTab, "Lights tab present");
            lightsTab.GetComponent<Button>().onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);
            bool sawPendantCard = false, sawChandelierCard = false, sawSummary = false;
            foreach (var t in UnityEngine.Object.FindObjectsByType<Text>(FindObjectsSortMode.None))
            {
                if (t.text == null || !t.gameObject.activeInHierarchy) continue;
                if (t.text.Contains("Baron Pendant")) sawPendantCard = true;
                if (t.text.Contains("Grand Chandelier")) sawChandelierCard = true;
                if (t.text.Contains("Store Lighting")) sawSummary = true;
            }
            Assert.IsTrue(sawPendantCard && sawChandelierCard && sawSummary,
                "light cards + summary visible");
            Snap("beta_22_build_lights_cards");
            _view.SetLayoutMode(false);
            yield return new WaitForSecondsRealtime(0.5f);

            // ---- beta_23: polished fixture kinds read as departments.
            Assert.Greater(CountNamed("ProduceValance"), 0, "produce dressing");
            Assert.Greater(CountNamed("BakeryCaseGlass"), 0, "bakery case dressing");
            Assert.Greater(CountNamed("ElectronicsGlow"), 0, "electronics dressing");
            Assert.Greater(CountNamed("TyreStack"), 0, "auto dressing");
            Assert.Greater(CountNamed("PlanterBox"), 0, "garden dressing");
            // Department medallions are dedicated, not aliases.
            var bakery = Phase4Art.FixtureIcon(FixtureKind.BakeryCounter);
            var vending = Phase4Art.FixtureIcon(FixtureKind.DrinksVending);
            var dairy = Phase4Art.FixtureIcon(FixtureKind.DairyCase);
            var household = Phase4Art.FixtureIcon(FixtureKind.HouseholdShelf);
            Assert.IsNotNull(bakery); Assert.IsNotNull(vending);
            Assert.IsNotNull(dairy); Assert.IsNotNull(household);
            Assert.AreNotSame(vending, dairy, "vending/dairy medallions distinct");
            _view.SetCameraView(new Vector2(0.6f, -1.6f), 1.35f);
            yield return new WaitForSecondsRealtime(1.0f);
            Snap("beta_23_polished_furniture");

            // ---- beta_24: exterior — 3D cars nose-in, crowned lamps.
            for (int i = 0; i < 30 && Sim.OccupiedBays < Sim.ParkingBayCount; i++)
                Sim.SpawnShopperNow();
            _view.SetCameraView(new Vector2(0f, 2.8f), CameraMath.MinZoom);
            _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(3.2f);
            Assert.GreaterOrEqual(CountNamed("Car"), 4, "cars in bays");
            Assert.Greater(CountNamed("CarBody"), 0, "3D car bodies, not sprites");
            Assert.Greater(CountNamed("WheelHub"), 0, "car wheels");
            Assert.Greater(CountNamed("LampCrownGlobe"), 0, "crowned lamp posts");
            Assert.Greater(CountNamed("WindowShelfLine"), 0, "lit shop windows");
            Snap("beta_24_exterior_cars_lamps");
            _view.ToggleExteriorView();

            SaveService.Delete();
            Debug.Log("RB282_PHASE4_FRAMES done");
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
