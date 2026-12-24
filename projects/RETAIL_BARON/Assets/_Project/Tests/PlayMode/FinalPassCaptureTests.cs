using System;
using System.Collections;
using System.IO;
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
    /// FINAL-2.5 — proof suite for the pre-2.5 pass. Captures the relit floor
    /// (compare w6_store_t1, the pre-relight frame), the manager on his rounds
    /// with the warehouse closet behind him (RB-2.8.1: Mark's little closet
    /// with a back shelf replaced the open stockroom dressing), the closet
    /// at two warehouse tiers,
    /// the tidiness pill in the HUD, and the Rank 6/7 floors in their new
    /// tier tints — every frame magenta- and flatness-checked like the W6
    /// suite. Also asserts the pass's wiring in the real scene: the Manager
    /// figure exists only after the hire, the closet's shelf-unit count
    /// follows the warehouse tier and its visible crates follow the real
    /// ready stock, the Tidy pill's word follows Cleanliness,
    /// and the SoundBank's thiefCaught slot carries the real clip.
    /// </summary>
    public class FinalPassCaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR25")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/final-pass-renders");

        IEnumerator Boot(float wait = 2f)
        {
            Directory.CreateDirectory(Dir);
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(wait);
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

        // RB-2.8.1: no StartCard is built any more; the title's PLAY
        // (inactive until boot-ready) is the only gate. Poll, bounded.
        IEnumerator DismissChrome()
        {
            Assert.IsNull(GameObject.Find("StartCard"), "start card retired by design");
            var menu = GameObject.Find("Menu21");
            if (menu == null) yield break;
            Button play = null;
            for (int tries = 0; tries < 80 && play == null; tries++)
            {
                foreach (var mb in menu.GetComponentsInChildren<Button>(true))
                    if (mb.name == "Play" && mb.gameObject.activeInHierarchy) play = mb;
                if (play == null) yield return new WaitForSecondsRealtime(0.25f);
            }
            Assert.IsNotNull(play, "title PLAY becomes active once boot is done");
            play.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.4f);
        }

        IEnumerator DismissModals()
        {
            for (int tries = 0; tries < 8; tries++)
            {
                Button hit = null;
                foreach (var b in UnityEngine.Object.FindObjectsByType<Button>(FindObjectsSortMode.None))
                {
                    if (!b.gameObject.activeInHierarchy) continue;
                    var t = b.GetComponentInChildren<Text>(true);
                    if (t != null && t.text == "Splendid") { hit = b; break; }
                }
                if (hit == null) yield break;
                hit.onClick.Invoke();
                yield return new WaitForSecondsRealtime(0.4f);
            }
        }

        void BuyAssign(FixtureKind kind, string productId)
        {
            Assert.IsTrue(Sim.TryBuyFixture(kind, out var why), "buy " + kind + ": " + why);
            var shelf = Sim.Shelves[Sim.Shelves.Count - 1];
            int idx = Sim.E.products.FindIndex(p => p.id == productId);
            Assert.GreaterOrEqual(idx, 0, productId);
            Assert.IsTrue(Sim.AssignProduct(shelf, idx, out var awhy), $"assign {productId} to {kind}: " + awhy);
        }

        static int CountNamed(GameObject root, string name)
        {
            if (root == null) return 0;
            int n = 0;
            foreach (var t in root.GetComponentsInChildren<Transform>(true))
                if (t.name == name) n++;
            return n;
        }

        // RB-2.8.1 closet crates are pooled and toggled: only the ACTIVE
        // ones are on the shelf, and their count is the warehouse's real
        // visible stock (WarehouseState.VisibleCrateCount).
        static int CountActiveNamed(GameObject root, string name)
        {
            if (root == null) return 0;
            int n = 0;
            foreach (var t in root.GetComponentsInChildren<Transform>(true))
                if (t.name == name && t.gameObject.activeInHierarchy) n++;
            return n;
        }

        [UnityTest]
        public IEnumerator FinalPassCapture()
        {
            SaveService.Delete();
            yield return Boot(0.5f);
            yield return new WaitForSecondsRealtime(2.5f);

            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            yield return DismissChrome();

            // ---- stocked store: the relit floor + the T1 (warehouse) stockroom ----
            // RB-2.6 acceptance fix: freezer goods now live in the Frozen Foods
            // department (Tier 2), so the stocked-store setup starts at Tier 2;
            // the warehouse is still T1, which is what the stockroom checks pin.
            Sim.Tier = 2;
            Sim.Cash = 9000;
            Sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            BuyAssign(FixtureKind.ProduceTable, "apples");
            BuyAssign(FixtureKind.Fridge, "berries");
            BuyAssign(FixtureKind.Fridge, "icecream");
            Assert.IsTrue(Sim.QuickLayout(), "fixtures placed");
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore(), "store opens");
            _view.SetLayoutMode(false);
            _view.ResetCameraView();
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(3f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(1.2f);
            yield return SnapFrozen("f25_store_t1_relit", 810, 1440);

            // The warehouse closet at T1 (RB-2.8.1, Mark: "warehouse starts
            // as a little closet with a back shelf where purchased goods
            // arrive"): ONE back-shelf unit, no racks, and the crates on
            // it are the actual ready stock — not fixed dressing.
            yield return new WaitForSecondsRealtime(0.6f); // closet goods refresh beat
            var stockroom = GameObject.Find("Stockroom");
            Assert.IsNotNull(stockroom, "the warehouse closet exists (RB-2.8.1)");
            Assert.AreEqual(1, CountNamed(stockroom, "ClosetShelfUnit"), "T1 closet = one back-shelf unit");
            Assert.AreEqual(0, CountNamed(stockroom, "StockRackPost"), "the old stockroom racks are gone");
            Assert.AreEqual(Sim.Warehouse.VisibleCrateCount, CountActiveNamed(stockroom, "StockCrate"),
                "active closet crates = Warehouse.VisibleCrateCount (real ready stock)");

            // No manager figure before the hire.
            Assert.IsNull(GameObject.Find("Manager"), "no manager figure before he is hired");

            // ---- the tidiness pill follows Cleanliness ----
            var tidy = GameObject.Find("Tidy");
            Assert.IsNotNull(tidy, "the Tidy pill exists in the HUD (FINAL-2.5 VFX-1)");
            var tidyLabel = tidy.transform.Find("Label")?.GetComponent<Text>(); // the first Text in the pill is its icon
            Assert.IsNotNull(tidyLabel);
            Sim.Cleanliness = 95f;
            yield return new WaitForSecondsRealtime(0.4f);
            StringAssert.StartsWith("Tidy", tidyLabel.text, "a tidy store reads Tidy");
            Sim.Cleanliness = 15f;
            yield return new WaitForSecondsRealtime(0.4f);
            StringAssert.StartsWith("Dirty", tidyLabel.text, "a filthy store reads Dirty");
            Sim.Cleanliness = 90f;

            // ---- warehouse T3: the closet widens and gains its second shelf ----
            Sim.Cash = 100000;
            Assert.IsTrue(Sim.TryUpgradeWarehouse(), "warehouse to T2");
            Assert.IsTrue(Sim.TryUpgradeWarehouse(), "warehouse to T3");
            yield return new WaitForSecondsRealtime(1.2f); // the dress-key rebuild beat
            stockroom = GameObject.Find("Stockroom");
            Assert.IsNotNull(stockroom);
            Assert.AreEqual(2, CountNamed(stockroom, "ClosetShelfUnit"), "T3 closet = two back-shelf units");
            Assert.AreEqual(0, CountNamed(stockroom, "StockRackPost"), "no racks at any tier — it is a closet now");
            Assert.AreEqual(Sim.Warehouse.VisibleCrateCount, CountActiveNamed(stockroom, "StockCrate"),
                "active closet crates still track the real ready stock at T3");

            // ---- Rank 3 + the manager: he appears and walks his rounds ----
            while (Sim.Tier < 3)
            {
                Assert.IsTrue(Sim.TryExpand(), "expand toward rank 3");
                yield return new WaitForSecondsRealtime(0.8f);
                yield return DismissModals();
            }
            Assert.IsTrue(Sim.TryHireManager(), "manager hires at rank 3");
            yield return new WaitForSecondsRealtime(1.2f);
            var manager = GameObject.Find("Manager");
            Assert.IsNotNull(manager, "the manager figure stands in the store after the hire (FINAL-2.5 VFX-3)");
            Assert.IsNotNull(GameObject.Find("Ledger"), "the manager carries his ledger");
            var firstPos = manager.transform.position;
            float maxDist = 0f;
            for (int i = 0; i < 8; i++)
            {
                yield return new WaitForSecondsRealtime(0.5f);
                var p = manager.transform.position;
                maxDist = Mathf.Max(maxDist, Vector3.Distance(firstPos, p));
            }
            Assert.Greater(maxDist, 0.3f, "the manager walks his rounds — he is not a statue");
            _view.ResetCameraView();
            yield return new WaitForSecondsRealtime(0.8f);
            yield return SnapFrozen("f25_store_manager", 810, 1440);

            // ---- the real thiefCaught clip is in the bank ----
            var audio = UnityEngine.Object.FindFirstObjectByType<AudioDirector>();
            Assert.IsNotNull(audio);
            Assert.IsNotNull(audio.bank, "the audio director has its bank");
            Assert.IsNotNull(audio.bank.thiefCaught, "thiefCaught carries a real clip now (FINAL-2.5 SFX-1)");
            StringAssert.Contains("ThiefCaught", audio.bank.thiefCaught.name);
            Assert.Greater(audio.bank.thiefCaught.length, 0.3f, "the catch sting has real duration");

            // ---- Ranks 6 and 7 in their tier tints ----
            Sim.Cash = 5000000;
            for (int target = 6; target <= 7; target++)
            {
                while (Sim.Tier < target)
                {
                    Assert.IsTrue(Sim.TryExpand(), "expand toward rank " + target);
                    yield return new WaitForSecondsRealtime(0.8f);
                    yield return DismissModals();
                }
                foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
                _view.ResetCameraView();
                yield return new WaitForSecondsRealtime(1f);
                yield return SnapFrozen("f25_store_t" + target, 810, 1440);
            }

            SaveService.Delete();
            Debug.Log("RB_FINAL25 frames captured to " + Dir);
        }

        IEnumerator SnapFrozen(string name, int w, int h)
        {
            float prevLoop = _loop.timeScale;
            float prevTime = Time.timeScale;
            _loop.timeScale = 0f;
            Time.timeScale = 0f;
            yield return null;
            Snap(name, w, h);
            _loop.timeScale = prevLoop;
            Time.timeScale = prevTime;
        }

        void Snap(string name, int W, int H)
        {
            var cam = _view != null ? _view.cam : Camera.main;
            Assert.IsNotNull(cam, "no camera for " + name);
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
            int magenta = 0;
            foreach (var p in px)
                if (p.r > 240 && p.g < 40 && p.b > 240) magenta++;
            long sum = 0; int n = 0;
            for (int i = 0; i < px.Length; i += 977) { sum += px[i].r + px[i].g + px[i].b; n++; }
            double mean = sum / (double)(n * 3);
            double varSum = 0;
            for (int i = 0; i < px.Length; i += 977) { double d = (px[i].r + px[i].g + px[i].b) / 3.0 - mean; varSum += d * d; }
            double sd = Math.Sqrt(varSum / n);
            UnityEngine.Object.DestroyImmediate(tex);
            Debug.Log($"RB_FINAL25 {name} mean={mean:0.0} sd={sd:0.0} magenta={magenta} -> {path}");
            Assert.AreEqual(0, magenta, "error-magenta pixels in " + name);
            Assert.Greater(sd, 4.0, "frame looks FLAT/BLANK: " + name);
        }
    }
}
