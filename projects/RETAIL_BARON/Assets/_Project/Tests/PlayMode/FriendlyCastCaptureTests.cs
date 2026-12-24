using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using RetailBaron.Store.LowPoly;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// Friendly-cast proof frames for Mark's approval (no APK until he
    /// approves the style). Mark on 2.8.1: "those faces are freaky. Scary.
    /// Kids will hate it. Lets try and get the proportions right at least.
    /// That art style is horrific." Redesign: ~5.6-5.9 heads tall, soft
    /// simple faces, arms to mid-thigh, bright warm presentation (the dark
    /// maroon void made 2.8.1 look scarier).
    ///   01 lineup · 02 Baron close-up · 03 customers close · 04 staff ·
    ///   05 crowd in the actual store at gameplay distance.
    /// Output: RB_PROOF_DIR (default
    /// ~/workspace/retail-baron-2.8/proof/proof-frames-friendly).
    /// </summary>
    public class FriendlyCastCaptureTests
    {
        readonly List<GameObject> _spawned = new List<GameObject>();
        Camera _cam;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                "workspace/retail-baron-2.8/proof/proof-frames-friendly");

        void Stage()
        {
            Directory.CreateDirectory(Dir);
            foreach (var l in UnityEngine.Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
                l.enabled = false;
            // Bright warm stage: cream floor, soft peach-cream backdrop with
            // a candy-red valance band, warm key light + bright ambient.
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.transform.position = new Vector3(0f, -0.01f, 0f);
            floor.transform.localScale = new Vector3(2f, 1f, 2f);
            floor.GetComponent<MeshRenderer>().sharedMaterial =
                LowPolyPalette.Mat(new Color(0.88f, 0.76f, 0.58f));
            _spawned.Add(floor);
            var back = GameObject.CreatePrimitive(PrimitiveType.Cube);
            back.transform.position = new Vector3(0f, 2.4f, -2.2f);
            back.transform.localScale = new Vector3(12f, 6f, 0.2f);
            back.GetComponent<MeshRenderer>().sharedMaterial =
                LowPolyPalette.Mat(new Color(0.99f, 0.93f, 0.82f));
            _spawned.Add(back);
            var valance = GameObject.CreatePrimitive(PrimitiveType.Cube);
            valance.transform.position = new Vector3(0f, 3.55f, -2.05f);
            valance.transform.localScale = new Vector3(12f, 0.55f, 0.12f);
            valance.GetComponent<MeshRenderer>().sharedMaterial =
                LowPolyPalette.Mat(new Color(0.82f, 0.20f, 0.20f));
            _spawned.Add(valance);
            var trim = GameObject.CreatePrimitive(PrimitiveType.Cube);
            trim.transform.position = new Vector3(0f, 3.24f, -2.05f);
            trim.transform.localScale = new Vector3(12f, 0.07f, 0.12f);
            trim.GetComponent<MeshRenderer>().sharedMaterial = LowPolyPalette.GoldMat;
            _spawned.Add(trim);

            var lightGo = new GameObject("FriendlyLight");
            var dl = lightGo.AddComponent<Light>();
            dl.type = LightType.Directional;
            dl.intensity = 1.35f;
            dl.shadows = LightShadows.None;
            dl.color = new Color(1f, 0.96f, 0.90f);
            lightGo.transform.rotation = Quaternion.Euler(30f, -24f, 0f);
            _spawned.Add(lightGo);
            var fillGo = new GameObject("FriendlyFill");
            var fill = fillGo.AddComponent<Light>();
            fill.type = LightType.Directional;
            fill.intensity = 0.85f;
            fill.shadows = LightShadows.None;
            fill.color = new Color(1f, 0.92f, 0.85f);
            fillGo.transform.rotation = Quaternion.Euler(8f, 20f, 0f);
            _spawned.Add(fillGo);
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.85f, 0.82f, 0.76f);
            RenderSettings.ambientEquatorColor = new Color(0.78f, 0.72f, 0.64f);
            RenderSettings.ambientGroundColor = new Color(0.70f, 0.62f, 0.52f);
            RenderSettings.fog = false;

            var camGo = new GameObject("FriendlyCam");
            _cam = camGo.AddComponent<Camera>();
            _cam.fieldOfView = 46f;
            _cam.nearClipPlane = 0.1f;
            _cam.farClipPlane = 100f;
            _cam.clearFlags = CameraClearFlags.SolidColor;
            _cam.backgroundColor = new Color(0.99f, 0.93f, 0.82f);
            _spawned.Add(camGo);
        }

        GameObject Spawn(GameObject go, float x, float y, float z, FigurePose pose)
        {
            go.transform.position = new Vector3(x, y, z);
            var fig = go.GetComponent<LowPolyFigure>();
            if (fig != null) fig.SetPose(pose);
            _spawned.Add(go);
            return go;
        }

        void ClearCast()
        {
            // Keep stage/camera (first 7 spawned), drop the figures.
            for (int i = _spawned.Count - 1; i >= 7; i--)
            {
                if (_spawned[i] != null) UnityEngine.Object.Destroy(_spawned[i]);
                _spawned.RemoveAt(i);
            }
        }

        void Cam(float x, float y, float z, float lx, float ly, float lz)
        {
            _cam.transform.position = new Vector3(x, y, z);
            _cam.transform.LookAt(new Vector3(lx, ly, lz));
        }

        [UnityTest]
        public IEnumerator FriendlyCastFrames()
        {
            Stage();

            // ---- 01 lineup: Baron ages back (riser), staff mid, shoppers front
            var riser = GameObject.CreatePrimitive(PrimitiveType.Cube);
            riser.transform.position = new Vector3(0f, 0.21f, -1.45f);
            riser.transform.localScale = new Vector3(4.4f, 0.42f, 1.0f);
            riser.GetComponent<MeshRenderer>().sharedMaterial =
                LowPolyPalette.Mat(new Color(0.93f, 0.82f, 0.64f));
            _spawned.Insert(7, riser);
            Spawn(BaronModel.Build(0, BaronOutfit.Classic), -1.17f, 0.42f, -1.45f, FigurePose.Wave);
            Spawn(BaronModel.Build(1, BaronOutfit.Classic), -0.39f, 0.42f, -1.45f, FigurePose.Idle);
            Spawn(BaronModel.Build(2, BaronOutfit.Classic), 0.39f, 0.42f, -1.45f, FigurePose.HatTip);
            Spawn(BaronModel.Build(0, BaronOutfit.Shopkeeper), 1.17f, 0.42f, -1.45f, FigurePose.Idle);
            Spawn(ShopperModel.BuildCashier(0, 1), -1.17f, 0f, -0.45f, FigurePose.Handoff);
            Spawn(ShopperModel.BuildStocker(2, 7), -0.39f, 0f, -0.45f, FigurePose.Carry);
            Spawn(ShopperModel.BuildManager(0), 0.39f, 0f, -0.45f, FigurePose.Point);
            Spawn(ShopperModel.BuildGuard(1), 1.17f, 0f, -0.45f, FigurePose.Idle);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Regular, false, 0, 5), -1.17f, 0f, 0.65f, FigurePose.Idle);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Browser, false, 1, 6), -0.39f, 0f, 0.65f, FigurePose.Point);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Family, false, 1, 3), 0.30f, 0f, 0.65f, FigurePose.Idle);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.BigSpender, false, 2, 2), 1.17f, 0f, 0.65f, FigurePose.Wave);
            Cam(0f, 2.05f, 7.6f, 0f, 0.98f, 0f);
            yield return new WaitForSecondsRealtime(0.5f);
            Snap(_cam, "friendly_01_lineup");
            ClearCast();

            // ---- 02 Baron close-up (waist up, three-quarter)
            Spawn(BaronModel.Build(1, BaronOutfit.Classic), 0f, 0f, 0f, FigurePose.HatTip);
            Cam(0.95f, 1.50f, 2.7f, 0f, 1.08f, 0f);
            yield return new WaitForSecondsRealtime(0.5f);
            Snap(_cam, "friendly_02_baron_closeup");
            ClearCast();

            // ---- 03 customers close (three faces, varied)
            Spawn(ShopperModel.Build(0, 5), -0.62f, 0f, 0f, FigurePose.Idle);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Browser, false, 1, 6), 0f, 0f, 0.12f, FigurePose.Idle);
            Spawn(ShopperModel.BuildArchetype(ShopperArchetype.Family, false, 1, 3), 0.62f, 0f, 0f, FigurePose.Idle);
            Cam(0f, 1.40f, 3.5f, 0f, 0.95f, 0f);
            yield return new WaitForSecondsRealtime(0.5f);
            Snap(_cam, "friendly_03_customers_close");
            ClearCast();

            // ---- 04 staff
            Spawn(ShopperModel.BuildCashier(1, 2), -0.84f, 0f, 0f, FigurePose.Handoff);
            Spawn(ShopperModel.BuildStocker(0, 4), -0.28f, 0f, 0.1f, FigurePose.Carry);
            Spawn(ShopperModel.BuildManager(1), 0.28f, 0f, 0f, FigurePose.Point);
            Spawn(ShopperModel.BuildGuard(0), 0.84f, 0f, 0.1f, FigurePose.Idle);
            Cam(0f, 1.48f, 4.7f, 0f, 0.88f, 0f);
            yield return new WaitForSecondsRealtime(0.5f);
            Snap(_cam, "friendly_04_staff");
            ClearCast();

            // ---- 05 crowd in the actual store at gameplay distance
            foreach (var g in _spawned) if (g != null) UnityEngine.Object.Destroy(g);
            _spawned.Clear();
            yield return CrowdInStore();

            Debug.Log("FRIENDLY_FRAMES done -> " + Dir);
        }

        IEnumerator CrowdInStore()
        {
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(1.5f);
            var loop = UnityEngine.Object.FindFirstObjectByType<GameLoop>();
            var view = UnityEngine.Object.FindFirstObjectByType<StoreView>();
            Assert.IsNotNull(loop); Assert.IsNotNull(view);
            var sim = loop.Sim;
            sim.FtueStep = FtueTracker.DoneStep;
            sim.CameraCoachShown = true;
            sim.CashierCoachShown = true;
            Button play = null;
            foreach (var b in UnityEngine.Object.FindObjectsByType<Button>(FindObjectsSortMode.None))
                if (b.name == "Play" && b.gameObject.activeInHierarchy) play = b;
            Assert.IsNotNull(play, "title PLAY");
            play.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);

            sim.Cash = 5000;
            Assert.IsTrue(sim.TryBuyRegister(out var rWhy), "buy register: " + rWhy);
            Assert.IsTrue(sim.TryBuyFixture(FixtureKind.ProduceTable, out var ptWhy), "produce: " + ptWhy);
            Assert.IsTrue(sim.TryBuyFixture(FixtureKind.Fridge, out var frWhy), "fridge: " + frWhy);
            Assert.IsTrue(sim.QuickLayout(), "quick layout");
            Assert.IsTrue(sim.RegisterPlaced, "register placed by QuickLayout");
            int apples = sim.E.products.FindIndex(x => x.id == "apples");
            int berries = sim.E.products.FindIndex(x => x.id == "berries");
            foreach (var sh in sim.Shelves)
            {
                if (!sh.Placed) continue;
                if (sh.Fixture == FixtureKind.Fridge && berries >= 0)
                    sim.AssignProduct(sh, berries, out _);
                else if (apples >= 0)
                    sim.AssignProduct(sh, apples, out _);
                sim.RestockShelf(sh);
            }
            Assert.IsNull(sim.OpenBlockReason(), "nothing blocks opening");
            Assert.IsTrue(sim.TryOpenStore(), "open store");
            sim.TryBuyUpgrade(UpgradeId.Cashier);
            view.SetLayoutMode(false);
            view.ResetCameraView();
            view.SetCameraView(Vector2.zero, 1.15f);
            loop.timeScale = 25f;
            for (int i = 0; i < 6 && sim.Customers.Count < 6; i++) sim.SpawnShopperNow();
            float waited = 0f;
            while (sim.Customers.Count < 5 && waited < 10f)
            {
                yield return new WaitForSecondsRealtime(0.25f);
                waited += 0.25f;
            }
            foreach (var sh in sim.Shelves) if (sh.Placed) sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(0.7f);
            loop.timeScale = 1f;
            yield return new WaitForSecondsRealtime(0.8f);
            Assert.GreaterOrEqual(sim.Customers.Count, 3, "crowd in store at capture");
            Snap(view.cam, "friendly_05_crowd_store");
            SaveService.Delete();
        }

        void Snap(Camera cam, string name)
        {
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
