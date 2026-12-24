using System.Collections;
using System.Reflection;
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
    /// Retail Baron 2.7 UI revamp (workstream 4) — live-HUD proofs: the five-door
    /// kid bar exists with badges (#7/#8), the top bar and goal lane do not overlap
    /// by real rect math (#2/#3), Layout mode exposes a working Restock control for
    /// an assigned shelf and the first restock clears the open gate without leaving
    /// Build mode (#20), and the title's entry is one big gold button (#17/#18,
    /// superseded by 2.8.1 — see the title test).
    /// </summary>
    public class UiRevamp27PlayModeTests
    {
        GameLoop _loop;
        StoreView _view;
        GameHud _hud;
        StoreSimulation Sim => _loop.Sim;

        IEnumerator Boot(float wait = 3.6f)
        {
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(wait); // splash (2.2 s + fade) is gone
            _loop = Object.FindFirstObjectByType<GameLoop>();
            _view = Object.FindFirstObjectByType<StoreView>();
            _hud = Object.FindFirstObjectByType<GameHud>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_view); Assert.IsNotNull(_hud);
        }

        static RectTransform FindRt(Component root, string name)
        {
            foreach (var rt in root.GetComponentsInChildren<RectTransform>(true))
                if (rt.name == name) return rt;
            return null;
        }

        static UiButton FindButton(Component root, string name)
        {
            foreach (var b in root.GetComponentsInChildren<UiButton>(true))
                if (b.name == name) return b;
            return null;
        }

        // RB-2.8.1 title entry, shared by the tests below: PLAY is inactive
        // while boot progress runs in its slot, so poll (bounded) for it to
        // go live, tap it, and prove the one prompt is gone and the sim is
        // ungated. Never invoke an inactive button — that would enter the
        // game through a door the player cannot see yet.
        IEnumerator EnterGame()
        {
            UiButton play = null;
            for (int tries = 0; tries < 80 && play == null; tries++)
            {
                var candidate = FindButton(_hud, "Play");
                if (candidate != null && candidate.gameObject.activeInHierarchy) play = candidate;
                else yield return new WaitForSecondsRealtime(0.25f);
            }
            Assert.IsNotNull(play, "title PLAY never became active (boot never finished?)");
            play.onClick.Invoke();
            yield return null;
            Assert.IsNull(GameObject.Find("Menu21"), "PLAY dismisses the title — one prompt, then the game");
            Assert.IsFalse(_loop.TitleGate, "entering ungates the sim");
        }

        static Rect ScreenRect(RectTransform rt)
        {
            var corners = new Vector3[4];
            rt.GetWorldCorners(corners);
            Vector2 min = new Vector2(float.MaxValue, float.MaxValue), max = new Vector2(float.MinValue, float.MinValue);
            foreach (var c in corners)
            {
                var sp = RectTransformUtility.WorldToScreenPoint(null, c);
                min = Vector2.Min(min, sp); max = Vector2.Max(max, sp);
            }
            return new Rect(min, max - min);
        }

        [UnityTest]
        public IEnumerator KidBarHasFiveLabelledDoorsWithBadges()
        {
            SaveService.Delete();
            yield return Boot();

            // RB-2.8.1 (Mark's playtest): the title is one opaque screen and
            // the HUD/dock stays inactive behind it — no HUD bleed. The doors
            // exist from build time, so existence alone proves nothing; pin
            // them hidden while the title is up, then visible in game.
            Assert.IsNotNull(GameObject.Find("Menu21"), "title is up at boot");
            Assert.IsTrue(_loop.TitleGate, "sim is gated behind the title");
            foreach (var label in HudLayout27.DockLabels)
            {
                var btn = FindButton(_hud, "Dock27_" + label);
                Assert.IsNotNull(btn, "missing dock door " + label);
                Assert.IsFalse(btn.gameObject.activeInHierarchy,
                    label + " door bleeds through the title");
            }

            yield return EnterGame();

            // A fresh blank-canvas store is closed, so it lives in Build
            // (Layout) mode, where the tray — not the dock — owns the bottom
            // lane. Stage the opening the way a player reaches it (register
            // first, shelf placed/stocked, doors open) and leave Build, so
            // the dock assertions run in the state the dock is for.
            Sim.Cash = 5000;
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.CashRegister, out var regWhy),
                "buy register: " + regWhy);
            Assert.IsTrue(Sim.TryBuyFixture(FixtureKind.ProduceTable, out var shelfWhy),
                "buy produce table: " + shelfWhy);
            Assert.IsTrue(Sim.QuickLayout(), "fixtures placed");
            var shelf = Sim.Shelves[Sim.Shelves.Count - 1];
            Assert.IsTrue(Sim.AssignProduct(shelf, 0, out var assignWhy),
                "assign apples: " + assignWhy);
            Assert.Greater(Sim.RestockShelf(shelf), 0, "shelf stocked for opening");
            Assert.IsTrue(Sim.TryOpenStore(), "store opens: " + Sim.OpenBlockReason());
            _view.SetLayoutMode(false);

            // The HUD re-activates the dock on its next update; poll bounded
            // instead of assuming a frame count.
            var buildDoor = FindButton(_hud, "Dock27_BUILD");
            for (int tries = 0; tries < 20 && !buildDoor.gameObject.activeInHierarchy; tries++)
                yield return new WaitForSecondsRealtime(0.25f);

            foreach (var label in HudLayout27.DockLabels)
            {
                var btn = FindButton(_hud, "Dock27_" + label);
                Assert.IsNotNull(btn, "missing dock door " + label);
                Assert.IsTrue(btn.gameObject.activeInHierarchy, label + " door is not visible");
                Assert.AreEqual(label, btn.Title.text, label + " door carries its word");
                Assert.IsNotNull(FindRt(btn, "Badge27"), label + " door has no badge slot");
                var rt = (RectTransform)btn.transform;
                Assert.GreaterOrEqual(rt.rect.height, 120f, label + " door is a big touch target");
            }
        }

        [UnityTest]
        public IEnumerator TopBarAndGoalLaneDoNotOverlap()
        {
            SaveService.Delete();
            yield return Boot();
            string[] topNames = { "BaronFrame", "Cash", "RankChip27", "Rep", "Settings" };
            var rects = new Rect[topNames.Length];
            for (int i = 0; i < topNames.Length; i++)
            {
                var rt = FindRt(_hud, topNames[i]);
                Assert.IsNotNull(rt, "top bar element missing: " + topNames[i]);
                rects[i] = ScreenRect(rt);
            }
            for (int i = 0; i < rects.Length; i++)
                for (int j = i + 1; j < rects.Length; j++)
                    Assert.IsFalse(rects[i].Overlaps(rects[j]), $"top bar: {topNames[i]} overlaps {topNames[j]}");

            var goal = FindRt(_hud, "Goal");
            Assert.IsNotNull(goal, "goal card missing");
            var goalRect = ScreenRect(goal);
            Assert.LessOrEqual(goalRect.yMax, rects[0].yMin + 1f,
                "the goal pill's top edge stays below the Baron medallion's bottom edge");
        }

        // RB-2.8.1 contract (Mark's 2.8 playtest supersedes the 2.7 teal
        // START): loading and title are ONE opaque screen, the single entry
        // button is gold and says ▶ PLAY (▶ CONTINUE for a returning store),
        // there is no second play prompt after it, and the HUD/dock stays
        // hidden behind the title with the sim gated until PLAY is tapped.
        [UnityTest]
        public IEnumerator TitlePlayIsOneBigGoldButtonWithHudHidden()
        {
            SaveService.Delete();
            // Boot short: the title menu must still be up for this one.
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(0.5f);
            _loop = Object.FindFirstObjectByType<GameLoop>();
            _hud = Object.FindFirstObjectByType<GameHud>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_hud);

            var menu = GameObject.Find("Menu21");
            Assert.IsNotNull(menu, "the one title screen is up at boot");
            Assert.IsNull(GameObject.Find("Splash21"), "no splash screen — the title carries loading");
            Assert.IsNull(GameObject.Find("StartCard"), "no second play prompt stacked on the title");
            Assert.IsTrue(_loop.TitleGate, "sim is gated while the title is up");

            // HUD hidden behind the title: the Safe root (top bar + dock)
            // stays inactive, so nothing can bleed through the opaque title.
            var safe = FindRt(_hud, "Safe");
            Assert.IsNotNull(safe, "HUD Safe root missing");
            Assert.IsFalse(safe.gameObject.activeInHierarchy, "HUD bleeds through the title");
            foreach (var label in HudLayout27.DockLabels)
            {
                var door = FindButton(_hud, "Dock27_" + label);
                Assert.IsNotNull(door, "missing dock door " + label);
                Assert.IsFalse(door.gameObject.activeInHierarchy,
                    label + " door bleeds through the title");
            }

            // Exactly one entry button on the title. PLAY starts inactive
            // while boot progress occupies its slot; poll (bounded) for it
            // to replace the bar in that same slot.
            UiButton play = null;
            for (int tries = 0; tries < 80 && play == null; tries++)
            {
                var candidate = FindButton(_hud, "Play");
                if (candidate != null && candidate.gameObject.activeInHierarchy) play = candidate;
                else yield return new WaitForSecondsRealtime(0.25f);
            }
            Assert.IsNotNull(play, "title PLAY never became active (boot never finished?)");
            int entryButtons = 0, liveTitleButtons = 0;
            foreach (var b in menu.GetComponentsInChildren<UiButton>(true))
            {
                if (b.name == "Play") entryButtons++;
                if (b.gameObject.activeInHierarchy) liveTitleButtons++;
            }
            Assert.AreEqual(1, entryButtons, "exactly one entry button on the title");
            Assert.AreEqual(1, liveTitleButtons,
                "PLAY is the only live button on a fresh title (no second prompt)");

            string playLabel = play.Title.text;
            Assert.IsTrue(playLabel.Contains("\u25B6"), "the one entry button carries the ▶ mark: " + playLabel);
            Assert.IsTrue(playLabel.Contains("PLAY") || playLabel.Contains("CONTINUE"),
                "the one entry button says PLAY/CONTINUE: " + playLabel);
            Assert.IsFalse(playLabel.Contains("START"), "the retired teal START playLabel is gone: " + playLabel);
            var rt = (RectTransform)play.transform;
            Assert.GreaterOrEqual(rt.sizeDelta.x, 600f, "PLAY is ~70% of the reference width");
            Assert.GreaterOrEqual(rt.sizeDelta.y, 150f, "PLAY is a big thumb target (≥72dp class)");
            yield return null; // one frame of UiButton.Update applies the face colour
            var face = play.Face.color;
            // GoldDeep, brightened only by the highlight pulse (a lerp
            // toward white): red over green over blue, never teal (g > r).
            Assert.Greater(face.r, face.g, "PLAY wears gold, not teal");
            Assert.Greater(face.g, face.b, "PLAY wears gold, not teal");
            Assert.GreaterOrEqual(face.r, Palette.GoldDeep.r - 0.01f, "PLAY face is GoldDeep-based");
            Assert.GreaterOrEqual(face.g, Palette.GoldDeep.g - 0.01f, "PLAY face is GoldDeep-based");
            Assert.GreaterOrEqual(face.b, Palette.GoldDeep.b - 0.01f, "PLAY face is GoldDeep-based");

            // One tap enters the game directly: title down, HUD up, sim
            // ungated, and no second prompt waiting behind it.
            play.onClick.Invoke();
            yield return null;
            Assert.IsNull(GameObject.Find("Menu21"), "PLAY dismisses the title");
            Assert.IsNull(GameObject.Find("StartCard"), "no second play prompt after PLAY");
            Assert.IsFalse(play.gameObject.activeInHierarchy, "entry button is gone once in game");
            Assert.IsTrue(safe.gameObject.activeInHierarchy, "HUD comes up once in game");
            Assert.IsFalse(_loop.TitleGate, "entering ungates the sim");
        }

        [UnityTest]
        public IEnumerator LayoutModePickerRestockCompletesTheOpenGate()
        {
            SaveService.Delete();
            yield return Boot();
            // Enter through the title's PLAY (auto-resume: the one save loads itself).
            var play = FindButton(_hud, "Play");
            Assert.IsNotNull(play);
            play.onClick.Invoke();
            yield return null;

            _hud.EnterLayout();
            Assert.IsTrue(_view.LayoutMode, "Build mode is on");

            var s = Sim;
            s.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[s.Shelves.Count - 1];
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(s.AssignProduct(shelf, 0, out _), "apples fit a produce table");
            Assert.IsNotNull(s.OpenBlockReason(), "gate shut: nothing stocked yet");
            Assert.AreEqual(0, shelf.Stock);

            // The Build tray itself carries a Restock action.
            var trayRestock = FindButton(_hud, "Restock");
            Assert.IsNotNull(trayRestock, "Build tray has no Restock button");

            // Open the shelf's picker (the shelf sheet) the way selection does.
            var open = typeof(GameHud).GetMethod("OpenPicker21", BindingFlags.NonPublic | BindingFlags.Instance);
            Assert.IsNotNull(open);
            open.Invoke(_hud, new object[] { shelf, false });
            yield return null;

            var pickerRestock = FindButton(_hud, "PickerRestock");
            Assert.IsNotNull(pickerRestock, "Layout mode exposes no Restock control for an assigned shelf");
            Assert.IsTrue(pickerRestock.gameObject.activeInHierarchy, "picker Restock is not visible");
            Assert.IsTrue(pickerRestock.interactable, "picker Restock should be live: assigned, placed, cash in hand");
            pickerRestock.onClick.Invoke();
            yield return null;

            Assert.Greater(shelf.Stock, 0, "the picker's Restock button filled the shelf in Build mode");
            Assert.IsNull(s.OpenBlockReason(), "the first restock cleared the open gate without leaving Build mode");
            Assert.IsTrue(_view.LayoutMode, "still in Build mode — Done/Open is now reachable");
        }
    }
}
