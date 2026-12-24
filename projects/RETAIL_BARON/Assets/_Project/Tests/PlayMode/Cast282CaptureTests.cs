using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using NUnit.Framework;
using RetailBaron.Characters;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// 2.8.2 cast approval frames (Mark: Option 2+3, "polished MUCH
    /// better", variant system proof). Stage frames on a bright warm
    /// backdrop + real store frames through gameplay. No APK until
    /// Mark approves these.
    /// </summary>
    public class Cast282CaptureTests
    {
        static string Dir => Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            "workspace/retail-baron-2.8/proof/proof-frames-2.8.2-cast-polish2");

        readonly List<GameObject> _spawned = new List<GameObject>();
        Camera _stageCam;
        GameLoop _loop;
        StoreView _view;
        StoreSimulation Sim => _loop.Sim;

        static Material Flat(Color c)
        {
            var m = new Material(Shader.Find("Universal Render Pipeline/Lit"));
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", 0.35f);
            return m;
        }

        void Stage()
        {
            Directory.CreateDirectory(Dir);
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.transform.position = new Vector3(0f, -0.01f, 0f);
            floor.transform.localScale = new Vector3(2f, 1f, 2f);
            var floorMat = new Material(Shader.Find("Unlit/Color"));
            floorMat.color = new Color(0.82f, 0.68f, 0.50f);
            floor.GetComponent<MeshRenderer>().sharedMaterial = floorMat;
            _spawned.Add(floor);
            var back = GameObject.CreatePrimitive(PrimitiveType.Cube);
            back.transform.position = new Vector3(0f, 3f, -3.6f);
            back.transform.localScale = new Vector3(14f, 7f, 0.2f);
            var wallMat = new Material(Shader.Find("Unlit/Color"));
            wallMat.color = new Color(0.99f, 0.94f, 0.85f);
            back.GetComponent<MeshRenderer>().sharedMaterial = wallMat;
            _spawned.Add(back);
            var stripe = GameObject.CreatePrimitive(PrimitiveType.Cube);
            stripe.transform.position = new Vector3(0f, 2.85f, -3.48f);
            stripe.transform.localScale = new Vector3(14f, 0.10f, 0.05f);
            stripe.GetComponent<MeshRenderer>().sharedMaterial =
                Flat(new Color(0.757f, 0.153f, 0.176f));
            _spawned.Add(stripe);
            var lightGo = new GameObject("Cast282Light");
            var dl = lightGo.AddComponent<Light>();
            dl.type = LightType.Directional;
            dl.intensity = 1.5f;
            dl.color = new Color(1f, 0.96f, 0.90f);
            dl.shadows = LightShadows.None;
            lightGo.transform.rotation = Quaternion.Euler(42f, -24f, 0f);
            _spawned.Add(lightGo);
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.66f, 0.63f, 0.58f);
            RenderSettings.ambientEquatorColor = new Color(0.60f, 0.55f, 0.48f);
            RenderSettings.ambientGroundColor = new Color(0.54f, 0.47f, 0.39f);
            var camGo = new GameObject("Cast282Cam");
            _stageCam = camGo.AddComponent<Camera>();
            _stageCam.fieldOfView = 44f;
            _stageCam.clearFlags = CameraClearFlags.SolidColor;
            _stageCam.backgroundColor = new Color(0.98f, 0.93f, 0.84f);
            _spawned.Add(camGo);
        }

        GameObject Spawn(string variant, string role, int seed, Vector3 pos,
            string state, float t, float yaw = 0f)
        {
            var go = Cast282.Spawn(variant, role, seed);
            Assert.IsNotNull(go, "cast prefab " + variant);
            go.transform.position = pos;
            go.transform.rotation = Quaternion.Euler(0f, yaw, 0f);
            var animator = go.GetComponentInChildren<Animator>();
            Assert.IsTrue(animator.isHuman && animator.avatar.isValid,
                variant + " humanoid avatar");
            var driver = go.GetComponent<CharacterAnimatorDriver>();
            if (driver != null) driver.enabled = false;
            animator.Play(state, 0, t);
            animator.speed = 0f;
            _spawned.Add(go);
            return go;
        }

        IEnumerator StageSnap(string name, Vector3 camPos, Vector3 lookAt)
        {
            foreach (var c in UnityEngine.Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
                c.gameObject.SetActive(false);
            var view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            var cam = view != null && view.cam != null ? view.cam : _stageCam;
            if (view != null) view.CameraLocked = true;
            cam.transform.position = camPos;
            cam.transform.LookAt(lookAt);
            yield return new WaitForSecondsRealtime(0.45f);
            SnapCam(cam, name);
            foreach (var g in _spawned.ToArray())
                if (g != null && g.GetComponent<Cast282Figure>() != null)
                {
                    UnityEngine.Object.Destroy(g);
                    _spawned.Remove(g);
                }
            yield return null;
        }

        [UnityTest]
        public IEnumerator Cast282Frames()
        {
            Stage();
            // 01 Baron front close-up: face, hat seat, monocle, tie
            Spawn("Baron", "baron", 0, new Vector3(0f, 0f, 0f), "HappyIdle", 0.3f);
            yield return StageSnap("polish2_01_baron_front",
                new Vector3(0.12f, 1.60f, 1.95f), new Vector3(0f, 1.36f, 0f));
            // 02 Baron three-quarter, greeting wave
            Spawn("Baron", "baron", 0, new Vector3(0f, 0f, 0f), "Wave", 0.45f, -26f);
            yield return StageSnap("polish2_02_baron_threequarter",
                new Vector3(0.85f, 1.62f, 2.35f), new Vector3(0f, 1.30f, 0f));
            // 03 Baron full body: tails, gloves, shoes, proportions
            Spawn("Baron", "baron", 0, new Vector3(0f, 0f, 0f), "Greeting", 0.4f, 14f);
            yield return StageSnap("polish2_03_baron_full",
                new Vector3(0.55f, 1.52f, 3.7f), new Vector3(0f, 0.94f, 0f));
            // 03b Baron back: coat tails, red trousers, gold stripe
            Spawn("Baron", "baron", 0, new Vector3(0f, 0f, 0f), "Idle", 0.3f, 168f);
            yield return StageSnap("polish2_03b_baron_back",
                new Vector3(0.45f, 1.55f, 3.5f), new Vector3(0f, 0.95f, 0f));
            // 03c Baron walking: trousers/tails in motion, no clipping
            Spawn("Baron", "baron", 0, new Vector3(0f, 0f, 0f), "HappyWalk", 0.32f, -18f);
            yield return StageSnap("polish2_03c_baron_walk",
                new Vector3(0.75f, 1.45f, 3.4f), new Vector3(0f, 0.92f, 0f));
            // 04 Baron greeting customers
            Spawn("Baron", "baron", 0, new Vector3(0f, 0f, -0.33f), "Wave", 0.45f);
            Spawn("SophieA", "customer", 4, new Vector3(-0.92f, 0f, 0.62f), "BagWalk", 0.35f, 155f);
            Spawn("RemyB", "customer", 17, new Vector3(0.92f, 0f, 0.62f), "Walk", 0.35f, -155f);
            Spawn("MeganC", "customer", 30, new Vector3(-1.62f, 0f, -0.05f), "HappyIdle", 0.3f, 118f);
            Spawn("LeonardA", "customer", 43, new Vector3(1.62f, 0f, -0.05f), "Talk", 0.3f, -118f);
            yield return StageSnap("polish2_04_baron_greeting",
                new Vector3(0f, 1.95f, 5.4f), new Vector3(0f, 1.02f, 0f));
            // 05 staff lineup, closer: aprons/badges/piping/helmet band
            string[] staff = { "MeganCashier", "PeteStocker", "AdamCashier",
                               "LouiseManager", "MarthaManager", "AdamGuard" };
            string[] staffStates = { "Scan", "CarryIdle", "Idle", "Greeting", "Talk", "LookAround" };
            string[] staffRoles = { "cashier", "stocker", "cashier", "manager", "manager", "guard" };
            for (int i = 0; i < staff.Length; i++)
                Spawn(staff[i], staffRoles[i], i * 3 + 1,
                    new Vector3((i - 2.5f) * 0.58f, 0f, (i % 2) * -0.30f + 0.2f),
                    staffStates[i], 0.4f);
            yield return StageSnap("polish2_05_staff_lineup",
                new Vector3(0f, 1.74f, 7.9f), new Vector3(0f, 1.02f, 0f));
            // 06 hats/accessories audit: top hat, helmet, cap, sun hat,
            // glasses, shoulder bag — all seated, head-bone parented
            Spawn("Baron", "baron", 0, new Vector3(-1.65f, 0f, 0.2f), "Idle", 0.3f);
            Spawn("PeteStocker", "stocker", 1, new Vector3(-0.99f, 0f, 0.2f), "Idle", 0.3f);
            Spawn("SophieB", "customer", 11, new Vector3(-0.33f, 0f, 0.2f), "HappyIdle", 0.3f);
            Spawn("MeganC", "customer", 22, new Vector3(0.33f, 0f, 0.2f), "Idle", 0.3f);
            Spawn("RemyB", "customer", 33, new Vector3(0.99f, 0f, 0.2f), "Talk", 0.3f);
            Spawn("LeonardC", "customer", 44, new Vector3(1.65f, 0f, 0.2f), "Walk", 0.3f);
            yield return StageSnap("polish2_06_hats_accessories",
                new Vector3(0f, 1.74f, 8.8f), new Vector3(0f, 1.05f, 0.2f));
            // 07 same-base variants side by side (Sophie x4)
            string[] sophies = { "SophieA", "SophieB", "SophieC", "SophieD" };
            string[] sophieStates = { "HappyIdle", "Walk", "Idle", "Bored" };
            int[] sophieSeeds = { 4, 17, 30, 43 };
            for (int i = 0; i < 4; i++)
                Spawn(sophies[i], "customer", sophieSeeds[i],
                    new Vector3((i - 1.5f) * 0.85f, 0f, 0.3f),
                    sophieStates[i], 0.4f);
            yield return StageSnap("polish2_07_sophie_variants",
                new Vector3(0f, 1.65f, 7.6f), new Vector3(0f, 1.0f, 0.3f));

            foreach (var g in _spawned) if (g != null) UnityEngine.Object.Destroy(g);
            _spawned.Clear();

            // ---- store frames through real gameplay
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(1.5f);
            _loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            _view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_view);
            var canvas = UnityEngine.Object.FindFirstObjectByType<Canvas>();
            if (canvas != null && _view.cam != null)
            {
                canvas.renderMode = RenderMode.ScreenSpaceCamera;
                canvas.worldCamera = _view.cam;
                canvas.planeDistance = 2;
            }
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            float waited = 0f;
            Button play = null;
            while (play == null && waited < 20f)
            {
                var go = GameObject.Find("Play");
                if (go != null && go.activeInHierarchy) play = go.GetComponent<Button>();
                if (play == null) { yield return new WaitForSecondsRealtime(0.25f); waited += 0.25f; }
            }
            Assert.IsNotNull(play, "title PLAY");
            play.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);
            // opening setup via sim APIs (register, shelves, stock, cashier, stocker, manager, guard)
            Sim.Cash = 20000;
            Assert.IsTrue(Sim.TryBuyRegister(out var regWhy), "buy register: " + regWhy);
            Assert.IsTrue(Sim.TryPlaceCheckout(Sim.CheckoutGridX, Sim.CheckoutGridZ,
                Sim.CheckoutRot, out var placeWhy), "place register: " + placeWhy);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.ProduceTable, out var ptWhy), ptWhy);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.Fridge, out var frWhy), frWhy);
            Assert.IsTrue(Sim.QuickLayout(), "quick layout");
            foreach (var sh in Sim.Shelves)
                if (sh.Placed && sh.Product == null)
                    Sim.AssignProduct(sh, Sim.E.products.FindIndex(p => p.id == "apples"), out _);
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            Sim.TryBuyUpgrade(UpgradeId.Stocker);
            Assert.IsTrue(Sim.TryOpenStore(), "open store");
            _view.SetLayoutMode(false);
            _view.ResetCameraView();
            _view.SetCameraView(Vector2.zero, 1.15f);
            _loop.timeScale = 20f;
            for (int i = 0; i < 8; i++) Sim.SpawnShopperNow();
            yield return new WaitForSecondsRealtime(1.2f);
            _loop.timeScale = 1f;
            yield return new WaitForSecondsRealtime(1.0f);
            Assert.GreaterOrEqual(Sim.Customers.Count, 3, "crowd in store");
            SnapCam(_view.cam, "polish2_08_store_crowd");
            // queue/register close
            var regPos = Sim.CheckoutPos;
            var regFront = LayoutGrid.FrontDir(Sim.CheckoutRot);
            var regPerp = LayoutGrid.PerpDir(Sim.CheckoutRot);
            if (canvas != null) canvas.enabled = false;
            _view.CameraLocked = true;
            _view.cam.transform.position = new Vector3(
                regPos.x + regFront.x * 5.2f + regPerp.x * 3.4f, 3.4f,
                regPos.z + regFront.z * 5.2f + regPerp.z * 3.4f);
            _view.cam.transform.LookAt(new Vector3(regPos.x, 0.8f, regPos.z));
            yield return new WaitForSecondsRealtime(0.6f);
            SnapCam(_view.cam, "polish2_09_queue_register");
            // stocker / shelf aisle
            Shelf shelf = null;
            foreach (var sh in Sim.Shelves) if (sh.Placed) { shelf = sh; break; }
            if (shelf != null)
            {
                var f = LayoutGrid.FrontDir(shelf.Rot);
                _view.cam.transform.position = new Vector3(
                    shelf.Position.x + f.x * 6.5f, 4.2f, shelf.Position.z + f.z * 6.5f);
                _view.cam.transform.LookAt(new Vector3(shelf.Position.x, 0.9f, shelf.Position.z));
                yield return new WaitForSecondsRealtime(0.6f);
                SnapCam(_view.cam, "polish2_10_shelf_aisle");
            }
            SaveService.Delete();
            Debug.Log("CAST282_POLISH2_FRAMES done -> " + Dir);
        }

        void SnapCam(Camera cam, string name)
        {
            Assert.IsNotNull(cam, "no camera for " + name);
            if (_view != null && cam == _view.cam)
            {
                foreach (var c in UnityEngine.Object.FindObjectsByType<Canvas>(FindObjectsSortMode.None))
                {
                    if (!c.gameObject.activeInHierarchy) continue;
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
            Assert.Greater(varSum / Math.Max(1, n), 100, name + " frame flat/black");
            UnityEngine.Object.Destroy(tex);
        }
    }
}
