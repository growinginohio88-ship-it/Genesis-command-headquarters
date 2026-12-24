using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using RetailBaron.Store.LowPoly;
using RetailBaron.UI;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// RB-2.8.1 proof frames — the coordinator's visual QA gate for Mark's
    /// 2.8 playtest fix pass. One fresh game, staged in play order through
    /// the real UI where the surface is the subject (title PLAY, the build
    /// tray's Cash Register card) and through sim APIs elsewhere:
    ///   01 title (fresh) · 02 blank-canvas start (empty floor + closet) ·
    ///   03 build menu with the register card · 04 closet with stock after
    ///   the order arrives · 05 placed register, close three-quarter ·
    ///   06 fridge case stocked, front (the flat Freezer is retired) ·
    ///   07 shelf sign from two camera angles (fixed-mount check: Mark —
    ///   no banners that rotate as the player moves) · 08 crowd in the
    ///   open store · 09 dock/HUD in game · 10 character lineup (Baron
    ///   ages/outfits + staff + shoppers, staged like CharacterCapture28).
    /// Same Snap technique as Frames28CaptureTests (810x1440 RenderTexture,
    /// variance assertion — a flat/black frame fails loudly).
    /// Output: RB_PROOF_DIR (default
    /// ~/workspace/retail-baron-2.8/proof/proof-frames-2.8.1).
    /// </summary>
    public class Frames281CaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        Canvas _canvas;
        StoreSimulation Sim => _loop.Sim;
        readonly List<GameObject> _spawned = new List<GameObject>();

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                "workspace/retail-baron-2.8/proof/proof-frames-2.8.1");

        IEnumerator Boot()
        {
            Directory.CreateDirectory(Dir);
            SaveService.Delete(); // fresh game: the blank canvas is the subject
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(1.5f);
            _loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            _view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            _hud = UnityEngine.Object.FindFirstObjectByType<GameHud>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_view); Assert.IsNotNull(_hud);
            _canvas = UnityEngine.Object.FindFirstObjectByType<Canvas>();
            if (_canvas != null && _view.cam != null)
            {
                _canvas.renderMode = RenderMode.ScreenSpaceCamera;
                _canvas.worldCamera = _view.cam;
                _canvas.planeDistance = 2;
            }
        }

        // Bounded realtime poll: generous for a loaded CI box, never a hang.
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

        Button FindButton(string goName)
        {
            var go = GameObject.Find(goName);
            return go != null ? go.GetComponent<Button>() : null;
        }

        Text FindActiveText(string fragment)
        {
            foreach (var t in UnityEngine.Object.FindObjectsByType<Text>(FindObjectsSortMode.None))
                if (t.gameObject.activeInHierarchy && t.text.Contains(fragment)) return t;
            return null;
        }

        static int CountNamed(GameObject root, string name, bool activeOnly)
        {
            if (root == null) return 0;
            int n = 0;
            foreach (var tr in root.GetComponentsInChildren<Transform>(true))
                if (tr.name == name && (!activeOnly || tr.gameObject.activeInHierarchy)) n++;
            return n;
        }

        IEnumerator WaitForToastClear(float maxSeconds)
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

        // World close-ups: HUD off, rig locked, camera placed by hand — the
        // composition is the subject, not the player's pan/zoom.
        IEnumerator ManualCam(Vector3 pos, Vector3 lookAt)
        {
            if (_canvas != null) _canvas.enabled = false;
            _view.CameraLocked = true;
            _view.cam.transform.position = pos;
            _view.cam.transform.LookAt(lookAt);
            yield return new WaitForSecondsRealtime(0.4f);
        }

        IEnumerator RestoreCam()
        {
            if (_canvas != null) _canvas.enabled = true;
            _view.CameraLocked = false;
            _view.ResetCameraView();
            _view.SetCameraView(Vector2.zero, 1f);
            yield return new WaitForSecondsRealtime(0.4f);
        }

        [UnityTest]
        public IEnumerator Frames281()
        {
            yield return Boot();

            // ---- 01: the title, fresh. Loading lives here now; PLAY is
            // inactive until boot is honestly done, so wait for it.
            Assert.IsNull(GameObject.Find("Splash21"), "no splash screen — the title carries loading");
            Assert.IsNull(GameObject.Find("StartCard"), "no second play prompt");
            yield return WaitUntil(() =>
            {
                var p = FindButton("Play");
                return p != null && p.gameObject.activeInHierarchy;
            }, 20f, "title PLAY to become active");
            Snap("rb281_01_title_fresh");

            // The starter tour has its own proof frame (Frames28); here the
            // blank floor must read blank, ghost cast included, so the tour
            // is marked done before entering. The setup checklist (driven
            // by SetupDone, not FtueStep) still teaches the opening.
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            FindButton("Play").onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);
            Assert.IsNull(GameObject.Find("Menu21"), "PLAY dismisses the title");

            // ---- 02: blank-canvas start. Nothing bought, nothing placed:
            // empty floor, the little warehouse closet, checklist prompt
            // naming the register first.
            Assert.AreEqual(0, Sim.Shelves.Count, "blank canvas: no shelves");
            Assert.IsFalse(Sim.HasRegister, "blank canvas: even the register is purchased");
            Assert.AreEqual(0, Sim.PlacedDecor.Count, "blank canvas: no decorations to start");
            Assert.AreEqual(OpeningStep.BuyRegister, OpeningFlow.StepFor(Sim));
            yield return WaitUntil(() => _view.LayoutMode, 5f, "closed store to enter Build");
            var setupCard = GameObject.Find("SetupCard");
            Assert.IsNotNull(setupCard, "setup checklist is up on the blank canvas");
            var prompt = setupCard.transform.Find("Prompt")?.GetComponent<Text>();
            Assert.IsNotNull(prompt, "checklist prompt label");
            Assert.AreEqual(OpeningFlow.PromptFor(Sim), prompt.text,
                "checklist renders OpeningFlow.PromptFor verbatim");
            // 2.8.1 QA restage: at pan 0 the closet (back-left, x<0 = screen
            // right from this camera) sat cropped behind the setup card.
            // Pan toward it and widen: sign/doorway land below the card
            // (projected sign centre ~62% x, ~35% y; card ends ~26% y),
            // blank floor still fills the lower frame.
            _view.SetCameraView(new Vector2(-2.4f, -2.8f), 0.75f);
            yield return new WaitForSecondsRealtime(0.7f); // tray slide settles
            Snap("rb281_02_blank_canvas");
            _view.SetCameraView(Vector2.zero, 0.8f); // restore for the tray frame
            yield return new WaitForSecondsRealtime(0.4f);
            Assert.IsNull(GameObject.Find("RegisterGroup"),
                "no register model on the blank floor before it is bought");
            var stockroom = GameObject.Find("Stockroom");
            Assert.IsNotNull(stockroom, "the warehouse closet stands in the corner");
            Assert.AreEqual(1, CountNamed(stockroom, "ClosetShelfUnit", false), "T1 closet: one back-shelf unit");
            Assert.AreEqual(0, CountNamed(stockroom, "StockCrate", true), "closet shelf starts empty");

            // ---- 03: build menu with the register card. Entering Build
            // with the register step pending steers the tray to Checkout,
            // where the card leads: "Where shoppers pay · $60", Buy state.
            yield return WaitUntil(() => FindActiveText("Cash Register") != null, 5f, "register card in the tray");
            Assert.IsNotNull(FindActiveText("Where shoppers pay · $60"), "register card price line");
            yield return new WaitForSecondsRealtime(0.4f);
            Snap("rb281_03_build_register_card");

            // Buy it through the card, like a player; placement ghost follows.
            var cardTitle = FindActiveText("Cash Register");
            Button buy = null;
            foreach (var b in cardTitle.transform.parent.GetComponentsInChildren<Button>(true))
            {
                var bt = b.GetComponentInChildren<Text>(true);
                if (bt != null && bt.text == "Buy") buy = b;
            }
            Assert.IsNotNull(buy, "register card Buy button");
            buy.onClick.Invoke();
            yield return WaitUntil(() => Sim.HasRegister, 5f, "register purchase");
            Assert.IsFalse(Sim.RegisterPlaced, "bought register arrives unplaced, like a fixture");
            Assert.IsTrue(_view.GhostCheckout, "buying drops straight into placement");
            yield return new WaitForSecondsRealtime(0.5f);
            _view.ConfirmGhost(); // the tap that sets it down (classic spot)
            yield return WaitUntil(() => Sim.RegisterPlaced, 5f, "register placement");

            // ---- stock the opening: shelf + goods + a real warehouse order
            // that arrives on the closet's back shelf.
            Sim.Cash = 5000;
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.ProduceTable, out var ptWhy), "buy produce table: " + ptWhy);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.Fridge, out var frWhy), "buy fridge: " + frWhy);
            Assert.IsTrue(Sim.QuickLayout(), "shelves placed around the register");
            Shelf produce = null, fridge = null;
            foreach (var sh in Sim.Shelves)
            {
                if (sh.Fixture == FixtureKind.ProduceTable) produce = sh;
                if (sh.Fixture == FixtureKind.Fridge) fridge = sh;
            }
            Assert.IsNotNull(produce); Assert.IsNotNull(fridge);
            int apples = Sim.E.products.FindIndex(p => p.id == "apples");
            int berries = Sim.E.products.FindIndex(p => p.id == "berries");
            Assert.GreaterOrEqual(apples, 0); Assert.GreaterOrEqual(berries, 0);
            Assert.IsTrue(Sim.AssignProduct(produce, apples, out var aWhy), "assign apples: " + aWhy);
            Assert.IsTrue(Sim.AssignProduct(fridge, berries, out var bWhy), "assign berries: " + bWhy);
            Assert.IsTrue(Sim.TryOrderWarehouse(Sim.E.products[apples]), "first stock order placed");
            for (int i = 0; i < 220; i++) Sim.Tick(0.1f); // delivery lands (12 s standard)
            Assert.GreaterOrEqual(Sim.Warehouse.Ready("apples"), WarehouseState.BatchSize,
                "the order arrives on the closet's back shelf");
            Assert.Greater(Sim.Warehouse.VisibleCrateCount, 0, "closet crates show the arrived stock");
            yield return new WaitForSecondsRealtime(0.7f); // closet goods refresh
            stockroom = GameObject.Find("Stockroom");
            Assert.AreEqual(Sim.Warehouse.VisibleCrateCount, CountNamed(stockroom, "StockCrate", true),
                "active closet crates = the real ready stock");

            // ---- 04: the closet with stock, three-quarter over its front
            // partition so the back shelf and crates read.
            yield return WaitForToastClear(10f);
            float size = Sim.EffectiveFloorSize;
            var shelfC = WarehouseState.ClosetPoint(size, WarehouseState.ClosetShelfCentreU, 0.35f);
            var doorC = WarehouseState.ClosetPoint(size, WarehouseState.ClosetDoorCentreU,
                WarehouseState.ClosetDepthFor(Sim.Warehouse.Level));
            // 2.8.1 QA restage: higher and further back than the first
            // capture (which cropped the STOCKROOM sign and let the front
            // partition dominate). Projected at 810x1440: sign spans
            // x 28-83%, back shelf x 22-73%, crates centre, doorway bottom
            // ~55% x / 70% y — all four in frame, upper crates visible
            // over the partition, lower centre crates through the doorway.
            yield return ManualCam(
                new Vector3(shelfC.x + 0.9f, 2.9f, doorC.z + 1.6f),
                new Vector3(shelfC.x, 0.95f, shelfC.z + 0.7f));
            Snap("rb281_04_closet_stock");
            yield return RestoreCam();

            // Carry the arrived stock to the shelf (free — already paid),
            // fill the fridge, and the opening is complete.
            Assert.Greater(Sim.RestockShelf(produce), 0, "carry closet stock to the produce table");
            Assert.Greater(Sim.RestockShelf(fridge), 0, "fridge stocked");
            Assert.IsNull(Sim.OpenBlockReason(), "nothing blocks opening now");

            // ---- 05: the placed register, close three-quarter from its
            // queue side — a real counter with a till, not a flat banner.
            var regPos = Sim.CheckoutPos;
            var regFront = LayoutGrid.FrontDir(Sim.CheckoutRot);
            var regPerp = LayoutGrid.PerpDir(Sim.CheckoutRot);
            yield return ManualCam(
                new Vector3(regPos.x + regFront.x * 3.4f + regPerp.x * 2.2f, 2.3f,
                            regPos.z + regFront.z * 3.4f + regPerp.z * 2.2f),
                new Vector3(regPos.x, 0.75f, regPos.z));
            Snap("rb281_05_register_close");
            Assert.IsNotNull(GameObject.Find("RegisterGroup"), "placed register model stands on the floor");
            yield return RestoreCam();

            // ---- 06: the fridge case stocked, square from the front. The
            // flat Freezer that "didnt even work" is retired; frozen and
            // chilled goods live in this case now.
            var frFront = LayoutGrid.FrontDir(fridge.Rot);
            yield return ManualCam(
                new Vector3(fridge.Position.x + frFront.x * 3.6f, 1.7f,
                            fridge.Position.z + frFront.z * 3.6f),
                new Vector3(fridge.Position.x, 0.95f, fridge.Position.z));
            Snap("rb281_06_fridge_front");
            yield return RestoreCam();

            // ---- 07: the shelf (department) sign from two angles. Fixed
            // mount: its world rotation/position must not track the camera
            // (Mark: no images or banners that move as you move around).
            Transform sign = null;
            float best = float.MaxValue;
            foreach (var tr in UnityEngine.Object.FindObjectsByType<Transform>(FindObjectsSortMode.None))
            {
                if (tr.name != "DeptSign" && tr.name != "DeptSignBoard") continue;
                float d = Vector3.Distance(tr.position,
                    new Vector3(produce.Position.x, tr.position.y, produce.Position.z));
                if (d < best) { best = d; sign = tr; }
            }
            Assert.IsNotNull(sign, "department sign over the produce shelf");
            Assert.Less(best, 1.6f, "the found sign belongs to the produce shelf");
            var signRot = sign.rotation;
            var signPos = sign.position;
            var pFront = LayoutGrid.FrontDir(produce.Rot);
            var pPerp = LayoutGrid.PerpDir(produce.Rot);
            yield return ManualCam(
                new Vector3(produce.Position.x + pFront.x * 3.2f - pPerp.x * 2.4f, 2.6f,
                            produce.Position.z + pFront.z * 3.2f - pPerp.z * 2.4f),
                new Vector3(produce.Position.x, 1.9f, produce.Position.z));
            Snap("rb281_07_shelf_sign_angle_a");
            yield return ManualCam(
                new Vector3(produce.Position.x + pFront.x * 2.6f + pPerp.x * 2.4f, 3.2f,
                            produce.Position.z + pFront.z * 2.6f + pPerp.z * 2.4f),
                new Vector3(produce.Position.x, 1.9f, produce.Position.z));
            Snap("rb281_07_shelf_sign_angle_b");
            Assert.Less(Quaternion.Angle(signRot, sign.rotation), 0.5f,
                "shelf sign does not billboard — rotation is camera-independent");
            Assert.Less(Vector3.Distance(signPos, sign.position), 0.01f,
                "shelf sign does not drift with the camera");
            yield return RestoreCam();

            // ---- 08: open the store and let a crowd in.
            Assert.IsTrue(Sim.TryOpenStore(), "the blank canvas opens");
            Sim.TryBuyUpgrade(UpgradeId.Cashier); // the line keeps moving for the crowd frame
            _view.SetLayoutMode(false);
            _view.ResetCameraView();
            _view.SetCameraView(Vector2.zero, 1.15f);
            _loop.timeScale = 25f;
            // Stage the crowd deterministically: organic spawn timing at
            // starting Rep made this frame flaky (walkouts before the fifth
            // arrival). SpawnShopperNow is the same entry the sim uses.
            for (int i = 0; i < 6 && Sim.Customers.Count < 6; i++) Sim.SpawnShopperNow();
            yield return WaitUntil(() => Sim.Customers.Count >= 5, 10f, "a crowd in the open store");
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(0.7f); // shoppers walk in at 25x (longer and they have checked out and left)
            _loop.timeScale = 1f;
            yield return new WaitForSecondsRealtime(0.8f); // settle mid-shop
            Assert.GreaterOrEqual(Sim.Customers.Count, 3, "crowd still in store at capture");
            Snap("rb281_08_crowd_open_store");

            // ---- 09: dock + HUD in game, wide enough to read both bands.
            _view.SetCameraView(Vector2.zero, 0.8f);
            yield return new WaitForSecondsRealtime(0.8f);
            foreach (var label in new[] { "BUILD", "STOCK", "STAFF", "SHOP", "MORE" })
                Assert.IsNotNull(FindActiveText(label), "dock door " + label);
            Snap("rb281_09_dock_hud");

            // ---- 10: character lineup on the CharacterCapture28 stage
            // (own camera, backdrop, figures facing camera): Baron ages and
            // outfits at the back, staff + thief mid, shoppers front.
            yield return CharacterLineup();

            SaveService.Delete();
            Debug.Log("RB281_FRAMES done -> " + Dir);
        }

        IEnumerator CharacterLineup()
        {
            // 2.8.1 QA restage: three wide rows in a portrait frame forced
            // the camera so far back the figures were tiny against a huge
            // backdrop (fitting ~6 m of row width in 9:16 means ~10.7 m of
            // frame height). Now a 4x4 Baron Deco riser stage: rows narrow
            // (front spacing tighter, perspective-equalised), each back row
            // raised 0.45 m so faces separate, camera closer and lower.
            // Projected at 810x1440: hats ~26% from top, front feet ~76%,
            // faces at ~32/36/43/51% — figures fill the frame height.
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.transform.position = new Vector3(60f, -0.01f, 38.8f);
            floor.transform.localScale = new Vector3(1.4f, 1f, 1.1f);
            floor.GetComponent<MeshRenderer>().sharedMaterial = LowPolyPalette.Mat(LowPolyPalette.CreamShade);
            _spawned.Add(floor);
            var back = GameObject.CreatePrimitive(PrimitiveType.Cube);
            back.transform.position = new Vector3(60f, 2.6f, 35.3f);
            back.transform.localScale = new Vector3(10f, 6f, 0.2f);
            back.GetComponent<MeshRenderer>().sharedMaterial = LowPolyPalette.MaroonMat;
            _spawned.Add(back);
            // Riser platforms (candy steps, gold front trim) under the
            // three raised rows; the front row stands on the floor.
            float[] rowZ = { 36.6f, 38.0f, 39.4f, 40.8f };
            float[] rowY = { 1.35f, 0.90f, 0.45f, 0f };
            for (int r = 0; r < 3; r++)
            {
                var step = GameObject.CreatePrimitive(PrimitiveType.Cube);
                step.transform.position = new Vector3(60f, rowY[r] / 2f, rowZ[r]);
                step.transform.localScale = new Vector3(4.7f, rowY[r], 1.35f);
                step.GetComponent<MeshRenderer>().sharedMaterial = LowPolyPalette.MaroonMat;
                _spawned.Add(step);
                var trim = GameObject.CreatePrimitive(PrimitiveType.Cube);
                trim.transform.position = new Vector3(60f, rowY[r] - 0.03f, rowZ[r] + 0.68f);
                trim.transform.localScale = new Vector3(4.7f, 0.06f, 0.04f);
                trim.GetComponent<MeshRenderer>().sharedMaterial = LowPolyPalette.GoldMat;
                _spawned.Add(trim);
            }
            var lightGo = new GameObject("RB281Light");
            var dl = lightGo.AddComponent<Light>();
            dl.type = LightType.Directional;
            dl.intensity = 1.6f;
            lightGo.transform.rotation = Quaternion.Euler(38f, -18f, 0f);
            _spawned.Add(lightGo);
            RenderSettings.ambientLight = new Color(0.55f, 0.52f, 0.5f);
            var camGo = new GameObject("RB281Cam");
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = 48f;
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 100f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.16f, 0.05f, 0.08f);
            cam.transform.position = new Vector3(60f, 2.0f, 47.0f);
            cam.transform.LookAt(new Vector3(60f, 1.3f, 38.7f));
            _spawned.Add(camGo);

            // Column x per row: back rows spread wider, front row tighter,
            // so all four rows occupy the same screen width.
            float X(int row, int col)
            {
                float spacing = row == 0 ? 1.08f : row == 1 ? 1.02f : row == 2 ? 0.97f : 0.92f;
                return 60f + (col - 1.5f) * spacing;
            }
            GameObject Spawn(GameObject go, int row, int col, FigurePose pose)
            {
                go.transform.position = new Vector3(X(row, col), rowY[row], rowZ[row]);
                var fig = go.GetComponent<LowPolyFigure>();
                if (fig != null) fig.SetPose(pose);
                _spawned.Add(go);
                return go;
            }

            // Back row: the Baron — three ages in Classic + Shopkeeper.
            Spawn(BaronModel.Build(0, BaronOutfit.Classic), 0, 0, FigurePose.Wave);
            Spawn(BaronModel.Build(1, BaronOutfit.Classic), 0, 1, FigurePose.Idle);
            Spawn(BaronModel.Build(2, BaronOutfit.Classic), 0, 2, FigurePose.Wave);
            Spawn(BaronModel.Build(0, BaronOutfit.Shopkeeper), 0, 3, FigurePose.HatTip);
            // Row 2: Ceremonial + Winter Market Barons, manager, guard.
            Spawn(BaronModel.Build(1, BaronOutfit.Ceremonial), 1, 0, FigurePose.Point);
            Spawn(BaronModel.Build(2, BaronOutfit.WinterMarket), 1, 1, FigurePose.Wave);
            Spawn(ShopperModel.BuildManager(0), 1, 2, FigurePose.Point);
            Spawn(ShopperModel.BuildGuard(1), 1, 3, FigurePose.Idle);
            // Row 3: staff — cashier, stocker — the thief, the BigSpender.
            Spawn(ShopperModel.BuildStaff(0, 1), 2, 0, FigurePose.Idle);
            Spawn(ShopperModel.BuildStocker(2, 7), 2, 1, FigurePose.Carry); // live stocker build, not the cashier's BuildStaff
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Regular, true, 2, 4), 2, 2, FigurePose.Idle);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.BigSpender, false, 1, 2), 2, 3, FigurePose.Wave);
            // Front row: shoppers — archetypes + a cart pusher.
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Regular, false, 0, 5), 3, 0, FigurePose.Idle);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Browser, false, 1, 6), 3, 1, FigurePose.Point);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Family, false, 0, 3), 3, 2, FigurePose.Idle);
            Spawn(ShopperModel.Build(1, 8), 3, 3, FigurePose.PushCart);

            yield return new WaitForSecondsRealtime(0.5f); // poses settle
            SnapCam(cam, "rb281_10_character_lineup");

            foreach (var g in _spawned) if (g != null) UnityEngine.Object.Destroy(g);
            _spawned.Clear();
        }

        void Snap(string name) => SnapCam(_view != null ? _view.cam : Camera.main, name);

        // Frames28CaptureTests.Snap technique, verbatim: 810x1440 through a
        // RenderTexture, variance-checked so a flat/black frame fails.
        void SnapCam(Camera cam, string name)
        {
            Assert.IsNotNull(cam, "no camera for " + name);
            // GameHud forces ScreenSpaceOverlay at build; re-assert camera
            // canvas at snap time or UI never reaches the RenderTexture.
            if (cam == (_view != null ? _view.cam : null))
            {
                foreach (var c in UnityEngine.Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
                {
                    if (c.renderMode == RenderMode.WorldSpace) continue;
                    c.renderMode = RenderMode.ScreenSpaceCamera;
                    c.worldCamera = cam;
                    c.planeDistance = 2;
                }
                Canvas.ForceUpdateCanvases();
            }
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
