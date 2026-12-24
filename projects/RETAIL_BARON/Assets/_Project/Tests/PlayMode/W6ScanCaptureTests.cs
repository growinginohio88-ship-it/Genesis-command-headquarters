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
    /// RB-W6 — the W-series quality scan's capture suite. Produces the scan's
    /// fresh frames (menu, stocked Tier 1 store, the W-series sheets — Finances
    /// with a closed shift so the trends rows compare against a real previous
    /// period, Company with a live branch, Upgrades scrolled to the staff
    /// cards, Decor scrolled to the collections — the Town, and the store at
    /// Ranks 6, 7 and 8, with a hired guard on patrol) into RB_PROOF_DIR
    /// (default ~/workspace/retail-baron/w6-scan-renders). EVERY frame is
    /// pixel-checked for Unity's error magenta (the TownSignTests thresholds)
    /// and for flatness. The run also proves the W6 cleanliness fix in the
    /// real scene: at Cleanliness 0 the dressed floor's material wears the
    /// grime tint; at 100 it is white again.
    /// </summary>
    public class W6ScanCaptureTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        static string Dir => Environment.GetEnvironmentVariable("RB_PROOF_DIR")
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "workspace/retail-baron/w6-scan-renders");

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

        void DismissChrome()
        {
            var sc = GameObject.Find("StartCard");
            if (sc != null)
            {
                var b = sc.GetComponent<Button>();
                if (b != null) b.onClick.Invoke();
                sc.SetActive(false);
            }
            var menu = GameObject.Find("Menu21");
            if (menu != null)
            {
                foreach (var mb in menu.GetComponentsInChildren<Button>(true))
                    if (mb.name == "Play") mb.onClick.Invoke();
                menu.SetActive(false);
            }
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

        IEnumerator ClickNamed(string name)
        {
            Button hit = null;
            foreach (var b in UnityEngine.Object.FindObjectsByType<Button>(FindObjectsSortMode.None))
                if (b.gameObject.activeInHierarchy && b.name == name) { hit = b; break; }
            Assert.IsNotNull(hit, "button " + name);
            hit.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);
        }

        // The More sheet's rows are cards titled by a "T" label with a "Go" button.
        IEnumerator ClickMoreRow(string titlePrefix)
        {
            Button hit = null;
            foreach (var b in UnityEngine.Object.FindObjectsByType<Button>(FindObjectsSortMode.None))
            {
                if (!b.gameObject.activeInHierarchy || b.name != "Go") continue;
                var card = b.transform.parent;
                while (card != null && card.GetComponentInChildren<Text>(true) == null) card = card.parent;
                if (card == null) continue;
                foreach (var t in card.GetComponentsInChildren<Text>(true))
                    if (t.name == "T" && t.text.StartsWith(titlePrefix)) { hit = b; break; }
                if (hit != null) break;
            }
            Assert.IsNotNull(hit, "More row " + titlePrefix);
            hit.onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.9f);
        }

        void ScrollSheet(float normalized)
        {
            foreach (var sr in UnityEngine.Object.FindObjectsByType<ScrollRect>(FindObjectsSortMode.None))
                if (sr.gameObject.activeInHierarchy) { sr.verticalNormalizedPosition = normalized; return; }
        }

        IEnumerator OpenSheetViaMore(string titlePrefix)
        {
            // 2.7 UI revamp (#7/#8): the old Dock_* buttons were replaced by the
            // five kid-readable doors named Dock27_* — same More sheet behind it.
            yield return ClickNamed("Dock27_MORE");
            yield return ClickMoreRow(titlePrefix);
        }

        IEnumerator CloseSheet()
        {
            yield return ClickNamed("Close");
        }

        [UnityTest]
        public IEnumerator W6ScanCapture()
        {
            SaveService.Delete();
            yield return Boot(0.5f);
            yield return new WaitForSecondsRealtime(3.4f);
            yield return SnapFrozen("w6_menu", 810, 1440);

            _loop.ResetGame();
            Sim.FtueStep = FtueTracker.DoneStep;
            Sim.CameraCoachShown = true;
            Sim.CashierCoachShown = true;
            yield return new WaitForSecondsRealtime(1f);
            DismissChrome();

            // ---- stocked Tier 1 store ----
            Sim.Cash = 9000;
            Sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            BuyAssign(FixtureKind.ProduceTable, "apples");
            BuyAssign(FixtureKind.Fridge, "berries");
            if (Sim.Tier < 2) Sim.Tier = 2; // RB-2.6 acceptance fix: Frozen Foods (freezer goods) unlocks at Tier 2
            BuyAssign(FixtureKind.Fridge, "icecream");
            Assert.IsTrue(Sim.QuickLayout(), "fixtures placed");
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            Assert.IsTrue(Sim.TryOpenStore(), "store opens");
            _view.SetLayoutMode(false);
            _view.ResetCameraView();
            Sim.TryBuyUpgrade(UpgradeId.Cashier);
            _loop.timeScale = 25f;
            yield return new WaitForSecondsRealtime(4f);
            _loop.timeScale = 1f;
            foreach (var sh in Sim.Shelves) if (sh.Placed) Sim.RestockShelf(sh);
            yield return new WaitForSecondsRealtime(1.5f);
            yield return SnapFrozen("w6_store_t1", 810, 1440);

            // ---- Finances: close one shift first so the W2 trends rows have a
            // real previous period to compare against (not the first-shift text).
            Sim.Operations.AdvancePeriod(1000, Sim.Cash);
            yield return OpenSheetViaMore("Finances");
            ScrollSheet(1f);
            yield return new WaitForSecondsRealtime(0.5f);
            yield return SnapFrozen("w6_sheet_finances_top", 810, 1440);
            ScrollSheet(0f);
            yield return new WaitForSecondsRealtime(0.5f);
            yield return SnapFrozen("w6_sheet_finances_bottom", 810, 1440);
            yield return CloseSheet();

            // ---- Decor: the W1 collections cards sit under the intro card ----
            yield return OpenSheetViaMore("Decorations");
            ScrollSheet(1f);
            yield return new WaitForSecondsRealtime(0.5f);
            yield return SnapFrozen("w6_sheet_decor_collections", 810, 1440);
            yield return CloseSheet();

            // ---- Staff sheet scrolled to the bottom: the W3/W4 staff cards ----
            // 2.7 UI revamp (#7/#8): staff cards moved from the old Upgrades dock
            // sheet to their own STAFF door (Dock27_STAFF) — same cards.
            yield return ClickNamed("Dock27_STAFF");
            ScrollSheet(0f);
            yield return new WaitForSecondsRealtime(0.5f);
            yield return SnapFrozen("w6_sheet_staff", 810, 1440);
            yield return CloseSheet();

            // ---- Town ----
            var town = UnityEngine.Object.FindFirstObjectByType<TownView>();
            Assert.IsNotNull(town);
            town.Visit(Sim.E.rivals[0]);
            yield return new WaitForSecondsRealtime(1.6f);
            Assert.IsTrue(town.Visiting);
            yield return SnapFrozen("w6_town", 810, 1440);
            town.Return();
            yield return new WaitForSecondsRealtime(1.2f);

            // ---- Ranks 6, 7, 8 ----
            Sim.Cash = 5000000;
            for (int target = 6; target <= 8; target++)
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
                yield return SnapFrozen("w6_store_t" + target, 810, 1440);
            }

            // ---- Rank 8 company: a live branch, a manager, a guard ----
            double quote = _loop.Company.Quote(Sim, 0);
            Assert.IsTrue(_loop.Company.TryOpen(Sim, 0, quote), "branch opens at rank 8");
            Assert.IsTrue(Sim.TryHireManager(), "manager hires at rank 8");
            Assert.IsTrue(Sim.TryHireGuard(), "guard hires at rank 8");
            yield return new WaitForSecondsRealtime(1.5f);
            yield return SnapFrozen("w6_store_t8_team", 810, 1440);

            yield return OpenSheetViaMore("Your Company");
            ScrollSheet(1f);
            yield return new WaitForSecondsRealtime(0.5f);
            yield return SnapFrozen("w6_sheet_company", 810, 1440);
            yield return CloseSheet();

            // ---- W6 cleanliness fix, proven in the real scene ----
            // The dressed floor is the renderer wearing the Visual Pass floor
            // material (VP_floor*); other objects named "Floor" exist (the
            // greybox base under it), so find it by its material.
            Renderer floorRenderer = null;
            foreach (var r in UnityEngine.Object.FindObjectsByType<Renderer>(FindObjectsSortMode.None))
                if (r.sharedMaterial != null && r.sharedMaterial.name.StartsWith("VP_floor")) { floorRenderer = r; break; }
            Assert.IsNotNull(floorRenderer, "the dressed floor (VP_floor material) exists");
            // FINAL-2.5 relight proof: the dressed floor renders on the Unlit
            // shader now (deep-scan B1 — the Lit key-light wash is gone at the
            // source, not tinted over).
            StringAssert.Contains("Unlit", floorRenderer.sharedMaterial.shader.name,
                "FINAL-2.5: the dressed floor must render Unlit");
            Sim.Cleanliness = 0f;
            yield return new WaitForSecondsRealtime(1.2f); // two tint refresh beats
            // NB: read sharedMaterial — the .material getter would clone the
            // material and freeze the clone at its first-read colour.
            var dirty = floorRenderer.sharedMaterial.color;
            Debug.Log($"RB_W6 floor tint at Cleanliness 0: {dirty}");
            Assert.Less(dirty.r, 0.72f, "a filthy store's floor must visibly darken (W6 tint)");
            yield return SnapFrozen("w6_store_t8_dirty", 810, 1440);
            Sim.Cleanliness = 100f;
            yield return new WaitForSecondsRealtime(1.2f);
            var clean = floorRenderer.sharedMaterial.color;
            Debug.Log($"RB_W6 floor tint at Cleanliness 100: {clean}");
            // FINAL-2.5 (GFX-3): at Rank 8 the dressed tint is the tier tint,
            // not white — the pre-2.5 assertion of >0.95 assumed the old
            // all-ranks-white base. The intent is unchanged (a tidy store is
            // back to its dressed tint, a dirty one is darker), so the check
            // now compares against FloorTintForTier itself.
            var dressed = StoreView.FloorTintForTier(Sim.TierDef.floorColorHex, Sim.Tier);
            Assert.AreEqual(dressed.r, clean.r, 0.02f, "a tidy Rank 8 floor wears its bronze tier tint");
            Assert.AreEqual(dressed.g, clean.g, 0.02f, "a tidy Rank 8 floor wears its bronze tier tint");
            Assert.AreEqual(dressed.b, clean.b, 0.02f, "a tidy Rank 8 floor wears its bronze tier tint");
            Assert.Less(dirty.r, clean.r * 0.8f, "grime must visibly darken the dressed tint");
            yield return SnapFrozen("w6_store_t8_clean", 810, 1440);

            SaveService.Delete();
            Debug.Log("RB_W6_SCAN frames captured to " + Dir);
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
            Debug.Log($"RB_W6_SCAN {name} mean={mean:0.0} sd={sd:0.0} magenta={magenta} -> {path}");
            Assert.AreEqual(0, magenta, "error-magenta pixels in " + name);
            Assert.Greater(sd, 4.0, "frame looks FLAT/BLANK: " + name);
        }
    }
}
