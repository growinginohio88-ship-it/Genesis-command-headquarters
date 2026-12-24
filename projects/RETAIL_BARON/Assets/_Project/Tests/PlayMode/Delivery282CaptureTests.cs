using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using NUnit.Framework;
using RetailBaron.Characters;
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
    /// RB-2.8.2 BETA delivery screenshot set (Mark: "a screenshot of the
    /// game in full action, build mode, etc"). One staged mid-game store,
    /// real systems running: title, busy trading floor, build mode with a
    /// placement ghost, exterior zoomed all the way out, expansion
    /// preview + expanded store, lighting before/after, Baron hero.
    /// Output: proof/proof-frames-2.8.2-delivery (810x1440 phone aspect).
    /// </summary>
    public class Delivery282CaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            "workspace/retail-baron-2.8/proof/proof-frames-2.8.2-delivery");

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

        void BuyAndPlaceLight(LightKind kind, int anchor)
        {
            Assert.IsTrue(Sim.TryBuyLight(kind, out var why), kind + ": " + why);
            var f = Sim.Lights[Sim.Lights.Count - 1];
            Assert.IsTrue(Sim.TryPlaceLight(f, anchor, out why), kind + " place: " + why);
        }

        [UnityTest]
        public IEnumerator DeliveryFrames()
        {
            Directory.CreateDirectory(Dir);

            // ---- 09: Baron hero close-up on a clean isolated bright stage
            // (hide any leftover objects from earlier PlayMode tests in the session).
            for (int si = 0; si < SceneManager.sceneCount; si++)
                foreach (var rootGo in SceneManager.GetSceneAt(si).GetRootGameObjects())
                    rootGo.SetActive(false);
            var stageScene = SceneManager.CreateScene("DeliveryBaronStage_" + Guid.NewGuid().ToString("N"));
            SceneManager.SetActiveScene(stageScene);
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.70f, 0.66f, 0.60f);
            RenderSettings.ambientEquatorColor = new Color(0.62f, 0.56f, 0.48f);
            RenderSettings.ambientGroundColor = new Color(0.54f, 0.46f, 0.38f);
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.transform.position = new Vector3(0f, -0.01f, 0f);
            floor.transform.localScale = new Vector3(2f, 1f, 2f);
            var floorMat = new Material(Shader.Find("Universal Render Pipeline/Lit"));
            floorMat.SetColor("_BaseColor", new Color(0.84f, 0.70f, 0.52f));
            floor.GetComponent<MeshRenderer>().sharedMaterial = floorMat;
            var back = GameObject.CreatePrimitive(PrimitiveType.Cube);
            back.transform.position = new Vector3(0f, 3f, -3.6f);
            back.transform.localScale = new Vector3(14f, 7f, 0.2f);
            var wallMat = new Material(Shader.Find("Unlit/Color"));
            wallMat.color = new Color(0.99f, 0.94f, 0.85f);
            back.GetComponent<MeshRenderer>().sharedMaterial = wallMat;
            var lightGo = new GameObject("DeliveryStageSun");
            var dl = lightGo.AddComponent<Light>();
            dl.type = LightType.Directional;
            dl.intensity = 1.35f;
            dl.color = new Color(1f, 0.95f, 0.88f);
            lightGo.transform.rotation = Quaternion.Euler(42f, -24f, 0f);
            var camGo = new GameObject("DeliveryStageCam");
            var stageCam = camGo.AddComponent<Camera>();
            stageCam.fieldOfView = 44f;
            stageCam.clearFlags = CameraClearFlags.SolidColor;
            stageCam.backgroundColor = new Color(0.98f, 0.93f, 0.84f);
            var baron = Cast282.Spawn("Baron", "baron", 0);
            Assert.IsNotNull(baron, "hero Baron prefab");
            baron.transform.position = Vector3.zero;
            baron.transform.rotation = Quaternion.Euler(0f, -14f, 0f);
            var animator = baron.GetComponentInChildren<Animator>();
            var driver = baron.GetComponent<CharacterAnimatorDriver>();
            if (driver != null) driver.enabled = false;
            animator.Play("Wave", 0, 0.45f);
            animator.speed = 0f;
            stageCam.transform.position = new Vector3(0.55f, 1.66f, 2.15f);
            stageCam.transform.LookAt(new Vector3(0f, 1.28f, 0f));
            yield return new WaitForSecondsRealtime(0.6f);
            stageCam.Render();
            yield return null;
            SnapCam(stageCam, "09_baron_hero_closeup", false);

            // ---- Boot the real store; title first.
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(1.5f);
            _loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            _view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            _hud = UnityEngine.Object.FindFirstObjectByType<GameHud>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_view); Assert.IsNotNull(_hud);
            yield return WaitUntil(() =>
            {
                var go = GameObject.Find("Play");
                return go != null && go.activeInHierarchy;
            }, 20f, "title PLAY");
            yield return new WaitForSecondsRealtime(1.0f);
            Snap("01_title");
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            GameObject.Find("Play").GetComponent<Button>().onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);

            // ---- Stage a believable mid-game store through sim verbs.
            Sim.Cash = 80000;
            Sim.Tier = 6;
            Assert.IsTrue(Sim.TryBuyRegister(out var why), why);
            bool tillPlaced = false;
            for (int cx = 0; cx < LayoutGrid.Width && !tillPlaced; cx++)
                for (int cz = 0; cz < LayoutGrid.Height && !tillPlaced; cz++)
                    tillPlaced = Sim.TryPlaceCheckout(cx, cz, 0, out why);
            Assert.IsTrue(tillPlaced, "checkout placed: " + why);
            var kinds = new[]
            {
                FixtureKind.ProduceTable, FixtureKind.BakeryCase,
                FixtureKind.Fridge, FixtureKind.ElectronicsRack,
                FixtureKind.GardenBench, FixtureKind.DairyCase,
                FixtureKind.HouseholdShelf, FixtureKind.DrinksVending,
            };
            var spots = new[] { (3, 5), (6, 5), (9, 5), (12, 5),
                                (3, 9), (6, 9), (9, 9), (12, 9) };
            for (int i = 0; i < kinds.Length; i++)
            {
                Assert.IsTrue(Sim.TryBuyFixture(kinds[i], out why), kinds[i] + ": " + why);
                var shelf = Sim.Shelves[Sim.Shelves.Count - 1];
                bool placed = false;
                for (int dx = 0; dx < 3 && !placed; dx++)
                    for (int dz = 0; dz < 3 && !placed; dz++)
                        placed = Sim.TryPlaceShelf(shelf,
                            spots[i].Item1 + dx, spots[i].Item2 + dz, 0, out why);
                Assert.IsTrue(placed, kinds[i] + " spread: " + why);
                int idx = Sim.E.products.FindIndex(p => (p.fixtures & kinds[i]) != 0);
                if (idx < 0) idx = Sim.E.products.FindIndex(p => p.id == "apples");
                Assert.IsTrue(Sim.AssignProduct(shelf, idx, out why),
                    kinds[i] + " product: " + why);
                Sim.TryOrderWarehouse(Sim.E.products[idx]);
            }
            for (int i = 0; i < 300; i++) Sim.Tick(0.1f);
            foreach (var sh in Sim.Shelves) Sim.RestockShelf(sh);
            // Staff: cashier at the till, two stockers, a janitor.
            Assert.IsTrue(Sim.TryBuyUpgrade(UpgradeId.Cashier), "hire cashier");
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            Assert.IsTrue(Sim.TryBuyUpgrade(UpgradeId.Stocker), "hire stocker 1");
            Assert.IsTrue(Sim.TryBuyUpgrade(UpgradeId.Stocker), "hire stocker 2");
            Assert.IsTrue(Sim.TryHireJanitor(out why), "hire janitor: " + why);
            Assert.IsTrue(Sim.TryOpenStore(), Sim.OpenBlockReason());
            _view.RefreshLayoutVisuals();
            _view.SetLayoutMode(false);
            for (int i = 0; i < 10; i++) Sim.SpawnShopperNow();
            yield return new WaitForSecondsRealtime(4.0f);

            // ---- 07: lighting before (unlit, neutral).
            _view.SetCameraView(new Vector2(0f, -0.2f), 0.85f);
            for (int i = 0; i < 12; i++) { Sim.ManualScan(); yield return new WaitForSecondsRealtime(0.5f); }
            Assert.AreEqual(0, Sim.PlacedLightCount);
            Snap("07_lighting_before_unlit");

            // ---- 08: same camera, lit (chandelier + pendants + sconces).
            var anchors = Sim.LightAnchorsFor(LightKind.Pendant);
            int centre = 0; float bestD = float.MaxValue;
            for (int i = 0; i < anchors.Count; i++)
            {
                float d = (anchors[i].x - Sim.Footprint.CentreX) * (anchors[i].x - Sim.Footprint.CentreX)
                        + (anchors[i].z - Sim.Footprint.CentreZ) * (anchors[i].z - Sim.Footprint.CentreZ);
                if (d < bestD) { bestD = d; centre = i; }
            }
            BuyAndPlaceLight(LightKind.Chandelier, centre);
            for (int i = 0; i < anchors.Count; i++)
            {
                if (i == centre) continue;
                BuyAndPlaceLight(LightKind.Pendant, i);
            }
            var sconces = Sim.LightAnchorsFor(LightKind.Sconce);
            for (int i = 0; i < sconces.Count && i < 8; i += 2)
                BuyAndPlaceLight(LightKind.Sconce, i);
            var lamps = Sim.LightAnchorsFor(LightKind.StreetLamp);
            for (int i = 0; i < lamps.Count; i++)
                BuyAndPlaceLight(LightKind.StreetLamp, i);
            _view.RefreshLightingViews();
            yield return new WaitForSecondsRealtime(2.0f);
            Assert.Greater(Sim.LightingCoverage01, 0.9f, "floor grandly lit");
            Snap("08_lighting_after_lit");

            // ---- 05: expansion selection preview (Build → Walls).
            _hud.EnterLayout();
            yield return new WaitForSecondsRealtime(0.6f);
            var wallsTab = GameObject.Find("Tab6");
            Assert.IsNotNull(wallsTab, "Walls tab present");
            wallsTab.GetComponent<Button>().onClick.Invoke();
            // Tier 6 base floor already covers BackHall; preview EastWingII (+42 m² real gain strip)
            // so the glowing translucent gold expansion footprint, finials and plaque shine in 05.
            _view.SetSectionPreview(SectionId.EastWingII);
            _view.SetCameraView(new Vector2(4.6f, -1.2f), 0.48f);
            yield return new WaitForSecondsRealtime(1.4f);
            var previewGo = GameObject.Find("SectionPreview");
            Assert.IsNotNull(previewGo, "preview outline up");
            Assert.Greater(previewGo.transform.childCount, 0, "preview outline has visible 3D geometry");
            Snap("05_expansion_preview");

            // Buy East Wing + Back Hall; furnish the wing.
            Assert.IsTrue(Sim.TryBuySection(SectionId.EastWing, out why), why);
            yield return new WaitForSecondsRealtime(0.5f);
            Assert.IsTrue(Sim.TryBuySection(SectionId.BackHall, out why), why);
            yield return new WaitForSecondsRealtime(1.4f);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.BakeryCounter, out why), why);
            var wingShelf = Sim.Shelves[Sim.Shelves.Count - 1];
            Assert.IsTrue(Sim.TryPlaceShelf(wingShelf,
                LayoutGrid.CellX(6.5f), LayoutGrid.CellZ(-2f), 0, out why), why);
            int swirl = Sim.E.products.FindIndex(p => p.id == "cinnamonswirl");
            if (swirl >= 0) Sim.AssignProduct(wingShelf, swirl, out _);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.ProduceTable, out why), why);
            var wingShelf2 = Sim.Shelves[Sim.Shelves.Count - 1];
            bool placed2 = false;
            for (int dx = 0; dx < 4 && !placed2; dx++)
                for (int dz = 0; dz < 4 && !placed2; dz++)
                    placed2 = Sim.TryPlaceShelf(wingShelf2,
                        LayoutGrid.CellX(6.5f) + dx, LayoutGrid.CellZ(1.5f) + dz, 0, out why);
            Assert.IsTrue(placed2, "wing produce placed: " + why);
            int apples = Sim.E.products.FindIndex(p => p.id == "apples");
            Sim.AssignProduct(wingShelf2, apples, out _);
            foreach (var sh in Sim.Shelves) Sim.RestockShelf(sh);
            _view.RefreshLayoutVisuals();
            _view.SetLayoutMode(false);
            yield return new WaitForSecondsRealtime(0.8f);

            // ---- 06: expanded store at gameplay zoom.
            _view.SetCameraView(new Vector2(1.2f, -0.4f), 0.8f);
            yield return new WaitForSecondsRealtime(1.4f);
            Snap("06_expanded_store");

            // ---- 02: full action. Bigger lot + sign, crowd in, messes
            // down, real trading while the frame settles.
            Assert.IsTrue(Sim.TryBuyParkingTier(out why), why);
            Assert.IsTrue(Sim.TryBuyParkingTier(out why), why);
            Assert.IsTrue(Sim.TryBuyParkingTier(out why), why);
            Assert.IsTrue(Sim.TryBuySignTier(out why), why);
            Assert.IsTrue(Sim.TryBuySignTier(out why), why);
            Assert.IsTrue(Sim.TryBuySignTier(out why), why);
            var fp = Sim.Footprint;
            Sim.SpawnMess(new Vec2(fp.CentreX - 2.2f, fp.CentreZ + 0.9f), MessKind.Spill);
            Sim.SpawnMess(new Vec2(fp.CentreX + 0.6f, fp.CentreZ - 0.6f), MessKind.DroppedGoods);
            Sim.SpawnMess(new Vec2(fp.CentreX + 2.0f, fp.CentreZ + 1.2f), MessKind.Trash);
            for (int i = 0; i < 12; i++) Sim.SpawnShopperNow();
            for (int i = 0; i < 14; i++) { Sim.ManualScan(); yield return new WaitForSecondsRealtime(0.5f); }
            foreach (var sh in Sim.Shelves) Sim.RestockShelf(sh);
            for (int i = 0; i < 6; i++) Sim.SpawnShopperNow();
            for (int i = 0; i < 10; i++) { Sim.ManualScan(); yield return new WaitForSecondsRealtime(0.5f); }
            Debug.Log("RB282_DELIVERY crowd customers=" + Sim.Customers.Count
                + " queue=" + Sim.Queue.Count + " bays=" + Sim.OccupiedBays
                + "/" + Sim.ParkingBayCount + " messes=" + Sim.Messes.Count);
            Assert.GreaterOrEqual(Sim.Customers.Count, 8, "busy floor");
            _view.SetCameraView(new Vector2(0.4f, 0.1f), 0.85f);
            for (int i = 0; i < 10; i++) { Sim.ManualScan(); yield return new WaitForSecondsRealtime(0.5f); } // toasts clear, line moves
            Snap("02_full_action_busy_store");

            // ---- 03: build mode, Lights cards + placement ghost preview.
            _hud.EnterLayout();
            yield return new WaitForSecondsRealtime(0.6f);
            var lightsTab = GameObject.Find("Tab5");
            Assert.IsNotNull(lightsTab, "Lights tab present");
            lightsTab.GetComponent<Button>().onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.6f);
            // Every ceiling anchor already holds a light, so pick a placed
            // pendant up: the ghost + anchor discs are the placement preview.
            var trayLight = Sim.Lights.Find(l => l.Kind == LightKind.Pendant && l.placed);
            Assert.IsNotNull(trayLight, "placed pendant to pick up");
            _view.BeginPlaceLight(trayLight);
            _view.SetCameraView(new Vector2(0.4f, -0.2f), 0.8f);
            yield return new WaitForSecondsRealtime(1.4f);
            Assert.IsTrue(_view.GhostActive, "placement preview ghost up");
            Snap("03_build_mode_lights_placement");
            _view.CancelGhost();
            _view.SetLayoutMode(false);
            yield return new WaitForSecondsRealtime(0.8f);

            // ---- 04: exterior zoomed all the way out.
            for (int i = 0; i < 12; i++) Sim.SpawnShopperNow();
            _view.SetCameraView(new Vector2(0.8f, 1.2f), CameraMath.MinZoom);
            _view.ToggleExteriorView();
            for (int i = 0; i < 18; i++) { Sim.ManualScan(); yield return new WaitForSecondsRealtime(0.5f); }
            Assert.Greater(_view.FrontWallAlphaNow, 0.95f, "facade solid zoomed out");
            Assert.GreaterOrEqual(CountNamed("Car"), 4, "cars in the lot");
            Snap("04_exterior_zoomed_out");
            _view.ToggleExteriorView();

            SaveService.Delete();
            Debug.Log("RB282_DELIVERY_FRAMES done");
        }

        void Snap(string name)
        {
            var cam = _view != null ? _view.cam : Camera.main;
            Assert.IsNotNull(cam, "no camera for " + name);
            SnapCam(cam, name, true);
        }

        void SnapCam(Camera cam, string name, bool hud)
        {
            if (hud)
                foreach (var c in UnityEngine.Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
                {
                    if (c.renderMode == RenderMode.WorldSpace) continue;
                    c.renderMode = RenderMode.ScreenSpaceCamera;
                    c.worldCamera = cam;
                    c.planeDistance = 2;
                }
            Canvas.ForceUpdateCanvases();
            const int W = 1080, H = 1920;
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
