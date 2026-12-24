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
    /// Baron hero pass frames (2.8.2 polish iteration 3, Part A).
    /// Sanity/delivery evidence: close front, three-quarter, full body,
    /// greeting, in-store greeting. Bright warm stage, phone aspect.
    /// </summary>
    public class BaronHeroCaptureTests
    {
        static string Dir => Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            "workspace/retail-baron-2.8/proof/proof-frames-2.8.2-beta");

        readonly List<GameObject> _spawned = new List<GameObject>();
        Camera _stageCam;
        GameLoop _loop;
        StoreView _view;
        StoreSimulation Sim => _loop.Sim;

        void Stage()
        {
            Directory.CreateDirectory(Dir);
            for (int si = 0; si < SceneManager.sceneCount; si++)
                foreach (var rootGo in SceneManager.GetSceneAt(si).GetRootGameObjects())
                    rootGo.SetActive(false);
            var stageScene = SceneManager.CreateScene("HeroAuditStage_" + Guid.NewGuid().ToString("N"));
            SceneManager.SetActiveScene(stageScene);
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.transform.position = new Vector3(0f, -0.01f, 0f);
            floor.transform.localScale = new Vector3(2f, 1f, 2f);
            var floorMat = new Material(Shader.Find("Universal Render Pipeline/Lit"));
            floorMat.SetColor("_BaseColor", new Color(0.84f, 0.70f, 0.52f));
            floorMat.SetFloat("_Smoothness", 0.3f);
            floor.GetComponent<MeshRenderer>().sharedMaterial = floorMat;
            _spawned.Add(floor);
            var back = GameObject.CreatePrimitive(PrimitiveType.Cube);
            back.transform.position = new Vector3(0f, 3f, -3.6f);
            back.transform.localScale = new Vector3(14f, 7f, 0.2f);
            var wallMat = new Material(Shader.Find("Unlit/Color"));
            wallMat.color = new Color(0.99f, 0.94f, 0.85f);
            back.GetComponent<MeshRenderer>().sharedMaterial = wallMat;
            _spawned.Add(back);
            var lightGo = new GameObject("HeroStageSun");
            var dl = lightGo.AddComponent<Light>();
            dl.type = LightType.Directional;
            dl.intensity = 1.35f;
            dl.color = new Color(1f, 0.95f, 0.88f);
            dl.shadows = LightShadows.Soft;
            lightGo.transform.rotation = Quaternion.Euler(42f, -24f, 0f);
            _spawned.Add(lightGo);
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.70f, 0.66f, 0.60f);
            RenderSettings.ambientEquatorColor = new Color(0.62f, 0.56f, 0.48f);
            RenderSettings.ambientGroundColor = new Color(0.54f, 0.46f, 0.38f);
            var camGo = new GameObject("HeroStageCam");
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
            var cam = _stageCam != null ? _stageCam : Camera.main;
            cam.transform.position = camPos;
            cam.transform.LookAt(lookAt);
            yield return new WaitForSecondsRealtime(0.45f);
            cam.Render(); // warmup: first manual render had stale light data
            yield return null;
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
        public IEnumerator BaronHeroFrames()
        {
            Stage();
            Spawn("Baron", "baron", 0, Vector3.zero, "HappyIdle", 0.3f);
            yield return StageSnap("beta_01_baron_close_front",
                new Vector3(0.10f, 1.62f, 1.55f), new Vector3(0f, 1.42f, 0f));
            Spawn("Baron", "baron", 0, Vector3.zero, "Wave", 0.45f, -26f);
            yield return StageSnap("beta_02_baron_threequarter",
                new Vector3(0.85f, 1.62f, 2.35f), new Vector3(0f, 1.30f, 0f));
            Spawn("Baron", "baron", 0, Vector3.zero, "Greeting", 0.4f, 14f);
            yield return StageSnap("beta_03_baron_full",
                new Vector3(0.55f, 1.52f, 3.7f), new Vector3(0f, 0.94f, 0f));
            Spawn("Baron", "baron", 0, new Vector3(0f, 0f, -0.33f), "Wave", 0.45f);
            Spawn("SophieA", "customer", 4, new Vector3(-0.92f, 0f, 0.62f), "BagWalk", 0.35f, 155f);
            Spawn("RemyB", "customer", 17, new Vector3(0.92f, 0f, 0.62f), "Walk", 0.35f, -155f);
            Spawn("MeganC", "customer", 30, new Vector3(-1.62f, 0f, -0.05f), "HappyIdle", 0.3f, 118f);
            Spawn("LeonardA", "customer", 43, new Vector3(1.62f, 0f, -0.05f), "Talk", 0.3f, -118f);
            yield return StageSnap("beta_04_baron_greeting",
                new Vector3(0f, 1.95f, 5.4f), new Vector3(0f, 1.02f, 0f));

            // Extreme elbow bend close-up (wave arm): skin-patch check.
            Spawn("Baron", "baron", 0, Vector3.zero, "Wave", 0.45f);
            yield return StageSnap("beta_06_baron_elbow_wave_close",
                new Vector3(0.85f, 1.66f, 1.25f), new Vector3(0.38f, 1.44f, 0f));
            // Back view: coat tails + hat from behind.
            Spawn("Baron", "baron", 0, Vector3.zero, "HappyIdle", 0.3f, 180f);
            yield return StageSnap("beta_07_baron_back_tails",
                new Vector3(0.55f, 1.52f, 3.7f), new Vector3(0f, 0.94f, 0f));
            foreach (var g in _spawned) if (g != null) UnityEngine.Object.Destroy(g);
            _spawned.Clear();

            // In-store greeting through real gameplay.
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
            // Title context as the player first sees it (hero Baron in
            // world + portrait stage), before PLAY.
            _view.EnsurePortrait28();
            yield return new WaitForSecondsRealtime(0.8f);
            if (_view.cam != null) SnapCam(_view.cam, "beta_08_title");
            var portrait = _view.BaronPortraitTexture28 as RenderTexture;
            if (portrait != null)
            {
                RenderTexture.active = portrait;
                var ptex = new Texture2D(portrait.width, portrait.height,
                    TextureFormat.RGB24, false);
                ptex.ReadPixels(new Rect(0, 0, portrait.width, portrait.height), 0, 0);
                ptex.Apply();
                RenderTexture.active = null;
                File.WriteAllBytes(Path.Combine(Dir, "beta_09_portrait_stage.png"),
                    ptex.EncodeToPNG());
                UnityEngine.Object.Destroy(ptex);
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
            Assert.IsTrue(Sim.TryOpenStore(), "open store");
            _view.SetLayoutMode(false);
            _view.ResetCameraView();
            _loop.timeScale = 20f;
            for (int i = 0; i < 6; i++) Sim.SpawnShopperNow();
            yield return new WaitForSecondsRealtime(1.2f);
            _loop.timeScale = 1f;
            yield return new WaitForSecondsRealtime(0.8f);
            // Frame the Baron at the entrance, greeting.
            var baronPos = _view.BaronEntrancePos();
            if (canvas != null) canvas.enabled = false;
            _view.CameraLocked = true;
            _view.cam.transform.position = baronPos + new Vector3(1.4f, 1.9f, 4.6f);
            _view.cam.transform.LookAt(baronPos + new Vector3(0f, 1.0f, 0f));
            yield return new WaitForSecondsRealtime(0.6f);
            SnapCam(_view.cam, "beta_05_baron_instore_greeting");
            SaveService.Delete();
            Debug.Log("BARON_HERO_FRAMES done -> " + Dir);
        }

        [UnityTest]
        public IEnumerator BaronCloseUpAuditFast()
        {
            Stage();
            // 1. Ultra-tight head/face/hat/monocle/moustache/hair close-up (HappyIdle)
            Spawn("Baron", "baron", 0, Vector3.zero, "HappyIdle", 0.3f, -6f);
            yield return StageSnap("audit_01_face_closeup",
                new Vector3(0.06f, 1.66f, 0.92f), new Vector3(0f, 1.64f, 0f));
            // 2. Exact Delivery282 09_baron_hero_closeup angle + Wave pose!
            Spawn("Baron", "baron", 0, Vector3.zero, "Wave", 0.45f, -14f);
            yield return StageSnap("audit_02_wave_closeup",
                new Vector3(0.55f, 1.66f, 2.15f), new Vector3(0f, 1.28f, 0f));
            // 3. Chest tailoring close-up (lapels, piping, cart pin, pocket square, waistcoat, tie)
            Spawn("Baron", "baron", 0, Vector3.zero, "HappyIdle", 0.3f, 8f);
            yield return StageSnap("audit_03_chest_tailoring",
                new Vector3(-0.18f, 1.38f, 1.15f), new Vector3(0f, 1.28f, 0f));
            // 4. 70-deg profile view (verify zero floating moustache/brows/monocle/hair/hat)
            Spawn("Baron", "baron", 0, Vector3.zero, "HappyIdle", 0.3f, -68f);
            yield return StageSnap("audit_04_profile_side",
                new Vector3(0.05f, 1.64f, 1.05f), new Vector3(0f, 1.62f, 0f));
            // 5. Full body front + full body back (trousers, shoes, coat tails, hair nape)
            Spawn("Baron", "baron", 0, Vector3.zero, "Greeting", 0.4f, 12f);
            yield return StageSnap("audit_05_full_front",
                new Vector3(0.35f, 1.42f, 3.35f), new Vector3(0f, 0.96f, 0f));
            Spawn("Baron", "baron", 0, Vector3.zero, "HappyIdle", 0.3f, 172f);
            yield return StageSnap("audit_06_full_back",
                new Vector3(0.25f, 1.46f, 3.20f), new Vector3(0f, 0.98f, 0f));
            foreach (var g in _spawned) if (g != null) UnityEngine.Object.Destroy(g);
            _spawned.Clear();
            Debug.Log("BARON_AUDIT_FAST done -> " + Dir);
        }

        void SnapCam(Camera cam, string name)
        {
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
            Assert.Greater(varSum / Math.Max(1, n), 100, name + " frame flat/black");
            UnityEngine.Object.Destroy(tex);
        }
    }
}
