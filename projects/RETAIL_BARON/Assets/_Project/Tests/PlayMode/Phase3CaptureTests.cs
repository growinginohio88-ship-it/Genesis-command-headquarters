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
    /// RB-2.8.2 Phase 3 proof frames + integration assertions:
    ///   beta_15 full lot, cars parked, a car turning away, LOT FULL pill
    ///   beta_16 grand parking lot + Grand Baron Marquee sign (exterior)
    ///   beta_17 visual messes + janitor with mop and bucket
    ///   beta_18 department fixtures (bakery counter, drinks vending,
    ///           dairy case, household shelf) stocked
    ///   beta_19 HUD demand drivers (tap the demand pill)
    /// Same boot/snap technique as Expansion282CaptureTests.
    /// </summary>
    public class Phase3CaptureTests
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

        [UnityTest]
        public IEnumerator Phase3Frames()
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

            // Stage a trading store through sim verbs.
            Sim.Cash = 60000;
            Assert.IsTrue(Sim.TryBuyRegister(out var why), why);
            bool tillPlaced = false;
            for (int cx = 0; cx < LayoutGrid.Width && !tillPlaced; cx++)
                for (int cz = 0; cz < LayoutGrid.Height && !tillPlaced; cz++)
                    tillPlaced = Sim.TryPlaceCheckout(cx, cz, 0, out why);
            Assert.IsTrue(tillPlaced, "checkout placed: " + why);
            foreach (var kind in new[] { FixtureKind.ProduceTable, FixtureKind.ProduceTable, FixtureKind.Fridge })
                Assert.IsTrue(Sim.TryBuyFixture(kind, out why), why);
            Assert.IsTrue(Sim.QuickLayout(), "starter layout");
            int apples = Sim.E.products.FindIndex(p => p.id == "apples");
            foreach (var sh in Sim.Shelves)
                if (sh.Product == null) Sim.AssignProduct(sh, apples, out _);
            Assert.IsTrue(Sim.TryOrderWarehouse(Sim.E.products[apples]), "stock order");
            for (int i = 0; i < 220; i++) Sim.Tick(0.1f);
            foreach (var sh in Sim.Shelves) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore(), Sim.OpenBlockReason());
            _view.RefreshLayoutVisuals();
            _view.SetLayoutMode(false); // frames without the build tray
            yield return new WaitForSecondsRealtime(0.8f);

            // ---- beta_15: fill every bay, then arrivals turn away.
            for (int i = 0; i < 30 && Sim.OccupiedBays < Sim.ParkingBayCount; i++)
                Sim.SpawnShopperNow(); // live arrivals may already hold bays
            Assert.AreEqual(Sim.ParkingBayCount, Sim.OccupiedBays, "every bay holds a car party");
            for (int i = 0; i < 60 && Sim.CarsTurnedAway == 0; i++) Sim.AttemptArrival();
            Assert.Greater(Sim.CarsTurnedAway, 0, "full lot turned a car away");
            _view.SetCameraView(new Vector2(0f, 2.8f), CameraMath.MinZoom);
            yield return new WaitForSecondsRealtime(2.6f); // cars drive in, turn-away plays
            Assert.GreaterOrEqual(CountNamed("Car"), 6, "parked cars visible in bays");
            var demand = GameObject.Find("Demand");
            Assert.IsNotNull(demand, "demand pill present");
            var demandText = demand.GetComponentInChildren<Text>();
            Assert.IsNotNull(demandText);
            StringAssert.Contains("LOT FULL", demandText.text, "pill says the lot is full: " + demandText.text);
            Snap("beta_15_full_lot_turnaway");

            // ---- beta_16: grand lot + grand marquee.
            Assert.IsTrue(Sim.TryBuyParkingTier(out why), why);
            Assert.IsTrue(Sim.TryBuyParkingTier(out why), why);
            Assert.IsTrue(Sim.TryBuyParkingTier(out why), why);
            Assert.AreEqual(14, Sim.ParkingBayCount);
            Assert.IsTrue(Sim.TryBuySignTier(out why), why);
            Assert.IsTrue(Sim.TryBuySignTier(out why), why);
            Assert.IsTrue(Sim.TryBuySignTier(out why), why);
            Assert.AreEqual(3, Sim.SignTierNow);
            _view.SetCameraView(new Vector2(0f, 2.8f), CameraMath.MinZoom);
            _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(7.0f); // toast queue clears
            Assert.Greater(CountNamed("LotDecoDiamond"), 0, "grand lot Deco paving");
            Assert.Greater(CountNamed("MarqueeBulb"), 0, "marquee bulbs");
            Assert.Greater(CountNamed("GoldBayStop"), 0, "gold wheel stops");
            Snap("beta_16_grand_lot_marquee");
            _view.ToggleExteriorView();
            yield return new WaitForSecondsRealtime(0.6f);

            // ---- beta_17: messes + janitor.
            Assert.IsTrue(Sim.TryHireJanitor(out why), why);
            var fp = Sim.Footprint;
            Assert.IsNotNull(Sim.SpawnMess(new Vec2(fp.CentreX - 2.2f, fp.CentreZ + 0.9f), MessKind.Spill));
            Assert.IsNotNull(Sim.SpawnMess(new Vec2(fp.CentreX + 0.4f, fp.CentreZ - 0.4f), MessKind.DroppedGoods));
            Assert.IsNotNull(Sim.SpawnMess(new Vec2(fp.CentreX + 1.8f, fp.CentreZ + 1.0f), MessKind.Trash));
            Assert.IsNotNull(Sim.SpawnMess(new Vec2(fp.CentreX - 0.6f, fp.CentreZ - 1.4f), MessKind.Puddle));
            _view.SetCameraView(new Vector2(0f, -0.2f), 0.95f);
            yield return new WaitForSecondsRealtime(1.4f);
            Assert.IsNotNull(GameObject.Find("Mess_Spill"), "spill visible");
            Assert.IsNotNull(GameObject.Find("Mess_DroppedGoods"), "dropped goods visible");
            Assert.IsNotNull(GameObject.Find("Mess_Trash"), "trash visible");
            Assert.IsNotNull(GameObject.Find("Mess_Puddle"), "puddle visible");
            Assert.IsNotNull(GameObject.Find("Janitor0_Root"), "janitor figure present");
            Assert.IsNotNull(GameObject.Find("MopBucket"), "mop and bucket present");
            Snap("beta_17_messes_janitor");

            // ---- beta_18: department fixtures stocked.
            Sim.Tier = 6; // staging: departments open for the frame
            Assert.IsTrue(Sim.TryBuySection(SectionId.WestNook, out why), why);
            var deptFixtures = new[]
            {
                (FixtureKind.BakeryCounter, "cinnamonswirl"),
                (FixtureKind.DrinksVending, "crowncola"),
                (FixtureKind.DairyCase, "farmmilk"),
                (FixtureKind.HouseholdShelf, (string)null),
            };
            int deptSlot = 0;
            foreach (var (kind, productId) in deptFixtures)
            {
                Assert.IsTrue(Sim.TryBuyFixture(kind, out why), kind + ": " + why);
                var shelf = Sim.Shelves[Sim.Shelves.Count - 1];
                // Spread the four department fixtures across the floor so
                // each reads in the frame (classic slots stack them).
                bool placedDept = false;
                for (int k = 0; k < LayoutGrid.Width && !placedDept; k++)
                {
                    int cx = (2 + deptSlot * 5 + k) % LayoutGrid.Width;
                    for (int cz = LayoutGrid.Height - 6; cz >= 3 && !placedDept; cz--)
                        placedDept = Sim.TryPlaceShelf(shelf, cx, cz, 0, out why);
                }
                Assert.IsTrue(placedDept, kind + " placed: " + why);
                deptSlot++;
                string pid = productId;
                if (pid == null)
                {
                    var home = Sim.E.products.Find(p => (p.fixtures & FixtureKind.HouseholdShelf) != 0);
                    Assert.IsNotNull(home, "household goods exist");
                    pid = home.id;
                }
                int idx = Sim.E.products.FindIndex(p => p.id == pid);
                Assert.IsTrue(Sim.AssignProduct(shelf, idx, out why), pid + ": " + why);
            }
            foreach (var sh in Sim.Shelves) Sim.RestockShelf(sh);
            _view.RefreshLayoutVisuals();
            _view.SetCameraView(new Vector2(-0.4f, 0.4f), 0.8f);
            yield return new WaitForSecondsRealtime(1.4f);
            Assert.IsNotNull(GameObject.Find("BakeryDome"), "bakery counter dome");
            Assert.IsNotNull(GameObject.Find("VendingCabinet"), "drinks vending cabinet");
            Assert.IsNotNull(GameObject.Find("DairyGlass"), "dairy case glass");
            Assert.IsNotNull(GameObject.Find("HouseholdHeader"), "household shelf header");
            Snap("beta_18_departments");

            // ---- beta_19: demand drivers explain (tap the pill).
            var pillBtn = GameObject.Find("Demand").GetComponent<Button>();
            Assert.IsNotNull(pillBtn, "demand pill tappable");
            pillBtn.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);
            Snap("beta_19_hud_demand_drivers");

            SaveService.Delete();
            Debug.Log("RB282_PHASE3_FRAMES done");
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
