using NUnit.Framework;
using RetailBaron.Simulation;
using RetailBaron.UI;

namespace RetailBaron.Tests
{
    /// <summary>
    /// Retail Baron 2.7 UI revamp (workstream 4): the reserved-lane layout math
    /// (#2/#3 — the top bar cannot overlap, the goal pill owns its lane, the notice
    /// stack is cumulative), the restock reason channel (#20 — a restock never
    /// fails silently, and the Build-mode first restock is completable), the
    /// five-door kid bar (#7/#8) and the starter tour's six-word rule (#21).
    /// </summary>
    public class UiRevamp27Tests
    {
        static Economy E => EconomyDefaults.Create();

        // ------------------------------------------------------------- #2 top bar
        [Test]
        public void TopBarRectsNeverOverlapAtAnyWidth()
        {
            foreach (float width in new[] { 640f, 720f, 1080f, 1440f })
            {
                var r = HudLayout27.TopBarRects(width);
                Assert.AreEqual(5, r.Length, "medallion, cash, rank, reputation, settings");
                for (int i = 0; i < r.Length; i++)
                {
                    Assert.GreaterOrEqual(r[i].X, HudLayout27.Margin - 0.5f, $"width {width} slot {i} starts inside the margin");
                    Assert.LessOrEqual(r[i].X + r[i].W, width - HudLayout27.Margin + 0.5f, $"width {width} slot {i} ends inside the margin");
                    for (int j = i + 1; j < r.Length; j++)
                        Assert.IsFalse(HudLayout27.Overlaps(r[i], r[j]), $"width {width}: slots {i} and {j} overlap");
                }
            }
        }

        [Test]
        public void GoalLaneIsStructurallyBelowTheTopBar()
        {
            // The medallion's bottom edge stays above the goal lane's top edge:
            // the goal pill can never cover the Baron's portrait (#2/#3).
            var medallion = HudLayout27.TopBarRects(1080f)[0];
            float medallionBottom = medallion.Y - medallion.H;
            Assert.Less(HudLayout27.GoalLaneTop, medallionBottom, "goal lane starts below the medallion");
            Assert.AreEqual(-(HudLayout27.TopBarHeight + HudLayout27.LaneGap), HudLayout27.GoalLaneTop, 0.01f);
        }

        // ------------------------------------------------------------- #3 notice stack
        [Test]
        public void NoticeStackNeverSharesABand()
        {
            for (int mask = 0; mask < 16; mask++)
            {
                var slots = HudLayout27.NoticeStack(true, (mask & 1) != 0, (mask & 2) != 0, (mask & 4) != 0);
                Assert.AreEqual(HudLayout27.GoalLaneBottom - HudLayout27.LaneGap, slots[0].Top, 0.01f,
                    "the stack starts directly under the goal lane");
                for (int i = 1; i < slots.Count; i++)
                {
                    float prevBottom = slots[i - 1].Top - slots[i - 1].Height;
                    Assert.Less(slots[i].Top, prevBottom, $"mask {mask}: slot {i} begins below slot {i - 1}");
                    Assert.GreaterOrEqual(prevBottom - slots[i].Top, HudLayout27.LaneGap - 0.01f, "slots keep their gap");
                }
            }
        }

        [Test]
        public void LogoPlateKeepsNativeAspect()
        {
            var wide = HudLayout27.LogoPlateSize(1080, 1500, 1.5f);
            Assert.AreEqual(1.5f, wide.x / wide.y, 0.01f, "wide plate is not stretched");
            Assert.LessOrEqual(wide.x, 1080); Assert.LessOrEqual(wide.y, 1500);
            var tall = HudLayout27.LogoPlateSize(1080, 1500, 0.5f);
            Assert.AreEqual(0.5f, tall.x / tall.y, 0.01f, "tall plate is not stretched");
            Assert.AreEqual(1500f, tall.y, 0.01f, "tall plate fills the height and letterboxes the width");
        }

        // ------------------------------------------------------------- #7/#8 kid bar
        [Test]
        public void KidBarIsFiveDoorsWithKidWords()
        {
            Assert.AreEqual(new[] { "BUILD", "STOCK", "STAFF", "SHOP", "MORE" }, HudLayout27.DockLabels);
            foreach (var label in HudLayout27.DockLabels)
                Assert.LessOrEqual(HudLayout27.WordCount(label), 1, "one word per door");
        }

        // ------------------------------------------------------------- #21 tour wording
        [Test]
        public void TutorialCaptionsAreSixWordsOrFewer()
        {
            Assert.AreEqual(6, HudLayout27.TutorialCaptions.Length, "place → pick → fill → open → first sale, plus the welcome beat");
            foreach (var caption in HudLayout27.TutorialCaptions)
                Assert.LessOrEqual(HudLayout27.WordCount(caption), 6, $"caption too wordy: {caption}");
        }

        // ------------------------------------------------------------- #20 restock path
        [Test]
        public void RestockReasonNamesEveryDeadEnd()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(71));
            s.BeginPlacement();
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];

            // In the tray: place first.
            Assert.IsTrue(HudLayout27.RestockReason(s, shelf).Contains("Place the shelf"));
            Assert.IsFalse(HudLayout27.CanRestock(s, shelf));

            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(shelf.Placed);
            // Placed but unassigned: choose goods first.
            Assert.IsTrue(HudLayout27.RestockReason(s, shelf).Contains("Choose goods"));
            Assert.IsFalse(HudLayout27.CanRestock(s, shelf));

            // Assigned and empty with cash in hand: restockable, no reason to refuse.
            Assert.IsTrue(s.AssignProduct(shelf, 0, out _));
            Assert.IsNull(HudLayout27.RestockReason(s, shelf));
            Assert.IsTrue(HudLayout27.CanRestock(s, shelf));

            // Full: says so, kindly.
            shelf.Stock = shelf.MaxStock;
            Assert.IsTrue(HudLayout27.RestockReason(s, shelf).Contains("Already full"));
            Assert.IsFalse(HudLayout27.CanRestock(s, shelf));

            // Broke: names the shortfall.
            var broke = StoreSimulation.NewGameClassic(E, new SystemRandom(72));
            var bs = broke.Shelves[0];
            bs.Stock = 0;
            broke.Cash = 0;
            Assert.IsFalse(HudLayout27.CanRestock(broke, bs));
            Assert.IsTrue(HudLayout27.RestockReason(broke, bs).Contains("Need"));
        }

        [Test]
        public void UiPredictionAgreesWithTheSimsReasonApi()
        {
            // The executed UI path prefers StoreSimulation.TryRestockShelf's own
            // reason; HudLayout27 is its predictive twin. They must agree on the
            // cases a player can hit, or buttons would promise what taps deny.
            var s = StoreSimulation.NewGame(E, new SystemRandom(74));
            s.BeginPlacement();
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(s.AssignProduct(shelf, 0, out _));

            Assert.IsTrue(HudLayout27.CanRestock(s, shelf), "UI predicts: restockable");
            var ok = s.TryRestockShelf(shelf, out var okReason);
            Assert.IsTrue(ok.Success, "sim agrees: " + okReason);
            Assert.Greater(ok.Units, 0);

            Assert.IsFalse(HudLayout27.CanRestock(s, shelf), "UI predicts: full now");
            var full = s.TryRestockShelf(shelf, out var fullReason);
            Assert.IsFalse(full.Success);
            Assert.AreEqual(StoreSimulation.RestockOutcome.ShelfAlreadyFull, full.Outcome);
            Assert.IsNotNull(fullReason, "the sim names the reason the UI toasts");

            var broke = StoreSimulation.NewGameClassic(E, new SystemRandom(75));
            var bs = broke.Shelves[0];
            bs.Stock = 0; broke.Cash = 0;
            Assert.IsFalse(HudLayout27.CanRestock(broke, bs), "UI predicts: can't afford");
            var no = broke.TryRestockShelf(bs, out var noReason);
            Assert.IsFalse(no.Success);
            Assert.AreEqual(StoreSimulation.RestockOutcome.NoGoodsAvailable, no.Outcome);
            Assert.IsNotNull(noReason);
        }

        // ------------------------------------------------- POLISH #1 (D5): dock icons
        [Test]
        public void DockIcons27GiveStaffAndShopTheirOwnPictures()
        {
            var cat = UnityEditor.AssetDatabase.LoadAssetAtPath<RetailBaron.Data.ArtCatalog>(
                "Assets/_Project/Data/ArtCatalog.asset");
            Assert.IsNotNull(cat, "ArtCatalog asset");
            // STAFF = the person medallion, SHOP = the storefront — NOT the 2.2
            // array's upgrades (slot 2) / expand (slot 3) pictures the old
            // indexing showed.
            Assert.IsNotNull(cat.DockIcon27(2), "STAFF door has an icon");
            Assert.IsNotNull(cat.DockIcon27(3), "SHOP door has an icon");
            Assert.AreSame(cat.dockStaffIcon, cat.DockIcon27(2));
            Assert.AreSame(cat.dockShopIcon, cat.DockIcon27(3));
            Assert.AreNotSame(cat.DockIcon(2), cat.DockIcon27(2), "STAFF no longer shows the upgrades chart");
            Assert.AreNotSame(cat.DockIcon(3), cat.DockIcon27(3), "SHOP no longer shows the expand arrows");
            Assert.AreNotSame(cat.DockIcon27(2), cat.DockIcon27(3), "STAFF and SHOP are different pictures");
            // The doors whose 2.2 pictures were already right keep them.
            Assert.AreSame(cat.DockIcon(0), cat.DockIcon27(0), "BUILD keeps the build icon");
            Assert.AreSame(cat.DockIcon(1), cat.DockIcon27(1), "STOCK keeps the restock icon");
            Assert.AreSame(cat.DockIcon(4), cat.DockIcon27(4), "MORE keeps the more icon");
        }

        // -------------------------------------- POLISH #2 (R2-1/R2-2): top-bar TEXT fit
        [Test]
        public void TopBarTextFitsItsSolvedRects()
        {
            // Review #2's generalised finding: the five RECTS never overlap,
            // but the TEXT inside them could overflow (Settings wrapped to
            // "Setti/ngs"; the rank name spilled past its chip at the old
            // 17px floor; the Rep dot drew over the Rep label). Pin the fit
            // invariant with HudLayout27's conservative width model (0.55
            // em/char vs Baloo 2's measured 0.40–0.49 for these strings):
            // at each element's best-fit FLOOR, its longest shipped string
            // must fit the usable width of its solved rect. (Production
            // width is always the 1080 reference — the CanvasScaler matches
            // width — so 1080 is pinned for every element; Settings, rank
            // and Rep are also pinned at a narrower 900 solve.)
            foreach (float width in new[] { 1080f, 900f })
            {
                var r = HudLayout27.TopBarRects(width);
                // Slot 4 — Settings: one line, no wrap (R2-1).
                Assert.IsTrue(HudLayout27.FitsOneLine(HudLayout27.SettingsText,
                        r[4].W - HudLayout27.SettingsInset, HudLayout27.SettingsFloor),
                    $"width {width}: 'Settings' must fit its slot at the best-fit floor");
                // Slot 3 — Rep: one line in the width left beside the face dot (R2-2ii).
                Assert.IsTrue(HudLayout27.FitsOneLine(HudLayout27.LongestRepText,
                        r[3].W - HudLayout27.RepInset, HudLayout27.RepFloor),
                    $"width {width}: longest Rep text must fit beside the face dot");
                // Slot 2 — rank chip: the longest rank text wraps INSIDE the
                // chip at the floor — line count × line height fits the
                // chip's height, and no single word exceeds the line (R2-2i).
                string rank = HudLayout27.LongestRankText(E);
                float rankUsable = r[2].W - HudLayout27.RankInset;
                int lines = HudLayout27.WrappedLineCount(rank, rankUsable, HudLayout27.RankFloor);
                Assert.LessOrEqual(lines * HudLayout27.RankFloor * HudLayout27.RankLineHeight, r[2].H - 12f,
                    $"width {width}: longest rank text wraps to {lines} lines inside the chip");
                foreach (var word in rank.Split(' '))
                    Assert.IsTrue(HudLayout27.FitsOneLine(word, rankUsable, HudLayout27.RankFloor),
                        $"width {width}: rank word '{word}' alone must fit the chip width");
            }
            // Slot 1 — cash at the production width (its coin inset makes
            // the narrow solve a different problem; the scaler pins 1080).
            var r1080 = HudLayout27.TopBarRects(1080f);
            Assert.IsTrue(HudLayout27.FitsOneLine(HudLayout27.LongestCashText,
                    r1080[1].W - HudLayout27.CashInset, HudLayout27.CashFloor),
                "longest cash text must fit its pill at the best-fit floor");
            // The tier-5 name from the coordinator's frame, without the
            // franchise suffix, fits the chip on TWO lines at the floor.
            string tier5 = "\u265A " + E.tiers[4].name;
            Assert.LessOrEqual(HudLayout27.WrappedLineCount(tier5, r1080[2].W - HudLayout27.RankInset, HudLayout27.RankFloor), 2,
                "tier-5 rank name wraps to at most two lines in its chip");
        }

        [Test]
        public void DockIcon27NullDedicatedSpriteFallsBackToLettersNotOldIcons()
        {
            // POLISH #2 (D5 latent): if a catalog rebuild ever leaves the
            // dedicated STAFF/SHOP sprites null, DockIcon27 must return null
            // (→ DockButton27 draws the ST/SH letter labels), NOT the 2.2
            // array's upgrades/expand pictures.
            var cat = UnityEngine.ScriptableObject.CreateInstance<RetailBaron.Data.ArtCatalog>();
            try
            {
                var tex = new UnityEngine.Texture2D(4, 4);
                var sentinel = UnityEngine.Sprite.Create(tex,
                    new UnityEngine.Rect(0, 0, 4, 4), new UnityEngine.Vector2(0.5f, 0.5f));
                cat.p22DockIcons = new[] { sentinel, sentinel, sentinel, sentinel, sentinel };
                cat.dockStaffIcon = null;
                cat.dockShopIcon = null;
                Assert.IsNull(cat.DockIcon27(2), "STAFF with a null dedicated sprite → letter fallback");
                Assert.IsNull(cat.DockIcon27(3), "SHOP with a null dedicated sprite → letter fallback");
                Assert.AreSame(sentinel, cat.DockIcon27(0), "BUILD still uses its (correct) 2.2 slot");
                Assert.AreSame(sentinel, cat.DockIcon27(4), "MORE still uses its (correct) 2.2 slot");
                UnityEngine.Object.DestroyImmediate(sentinel);
                UnityEngine.Object.DestroyImmediate(tex);
            }
            finally { UnityEngine.Object.DestroyImmediate(cat); }
        }

        [Test]
        public void DockFallbackLabelsNeverCollide()
        {
            // The letter fallback only shows if an icon is ever missing — but
            // if it does, no two doors may share a label (the old STAFF="T" /
            // SHOP="C" told a kid nothing).
            var seen = new System.Collections.Generic.HashSet<string>();
            foreach (var letter in HudLayout27.DockLetters)
                Assert.IsTrue(seen.Add(letter), "duplicate dock fallback label: " + letter);
            Assert.AreEqual(HudLayout27.DockLabels.Length, HudLayout27.DockLetters.Length,
                "one fallback label per door");
        }

        // -------------------------------------- POLISH #1 (D7): prediction == sim, suppliers + tray
        [Test]
        public void CanRestockAgreesWithSimUnderSupplierComparison()
        {
            // Sweep cash levels with supplier comparison ON and OFF: the
            // predictive twin (CanRestock, no spend) must agree with the sim's
            // executed restock on an identically-built twin sim.
            foreach (bool compare in new[] { false, true })
            {
                foreach (double cash in new[] { 0.0, 3.0, 17.0, 40.0, 96.0, 400.0 })
                {
                    StoreSimulation Build(int seed)
                    {
                        var sim = StoreSimulation.NewGameClassic(E, new SystemRandom(seed));
                        sim.CompareSuppliers = compare;
                        sim.Cash = cash;
                        sim.Shelves[0].Stock = 0; sim.Shelves[0].StockCost = 0;
                        return sim;
                    }
                    var predict = Build(91);
                    var execute = Build(91);
                    bool uiSays = HudLayout27.CanRestock(predict, predict.Shelves[0]);
                    var result = execute.TryRestockShelf(execute.Shelves[0], out _);
                    Assert.AreEqual(result.Success, uiSays,
                        $"compare={compare} cash={cash}: UI prediction must match the sim");
                }
            }
        }

        // RB-2.7.1 — the D7 unplaced-shelf contradiction is RESOLVED by
        // Mark's ruling (2026-12-21): "A shelf must be placed first — fix
        // the sim to match the wording." The tests below pin the NEW
        // requirement (they replace the old pin, under which the sim would
        // purchase stock onto a tray fixture): restocking an unplaced
        // fixture is refused with the "place the shelf first" reason, and
        // the refusal moves no stock and no cash, on every entry point.

        [Test]
        public void SimRefusesRestockOfUnplacedFixtureAndMovesNothing()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(97));
            s.BeginPlacement();
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsFalse(shelf.Placed, "a bought fixture starts in the tray");
            int apples = E.products.FindIndex(p => p.id == "apples");
            Assert.IsTrue(s.AssignProduct(shelf, apples, out _), "assignment on a tray fixture is fine — restock is what is gated");
            // Seed the warehouse with ready apples so the refusal must block
            // the free TRANSFER path as well as the cash purchase path.
            s.Cash = 10000;
            Assert.IsTrue(s.TryOrderWarehouse(shelf.Product));
            for (int i = 0; i < 200; i++) s.Tick(0.1f);
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready("apples"));
            double cash = s.Cash;

            var result = s.TryRestockShelf(shelf, out var reason);
            Assert.IsFalse(result.Success, "Mark's ruling: no restocking a tray fixture");
            Assert.AreEqual(0, result.Units);
            Assert.AreEqual(StoreSimulation.RestockOutcome.NotPlaced, result.Outcome);
            Assert.AreEqual("Place the shelf on the floor first, then restock it", reason,
                "the sim's reason is the UI's wording, word for word");
            Assert.AreEqual(HudLayout27.RestockReason(s, shelf), reason, "predictive twin and sim tell the same story now");
            Assert.IsFalse(HudLayout27.CanRestock(s, shelf));
            Assert.AreEqual(0, shelf.Stock, "no stock moved onto the tray fixture");
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready("apples"), "no warehouse transfer happened");
            Assert.AreEqual(cash, s.Cash, 0.001, "no cash was spent");

            Assert.AreEqual(0, s.RestockShelf(shelf), "the legacy int API refuses the same shelf");
            Assert.AreEqual(cash, s.Cash, 0.001, "and still spends nothing");

            // Placement is the ONLY gate: once on the floor, the same call
            // restocks (drawing the ready warehouse goods first).
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(shelf.Placed);
            var placed = s.TryRestockShelf(shelf, out var placedReason);
            Assert.IsTrue(placed.Success, placedReason);
            Assert.Greater(shelf.Stock, 0);
        }

        [Test]
        public void RestockAllNeverStocksAnUnplacedFixture()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(98));
            s.Cash = 10000;
            var placed = s.Shelves[0];
            placed.Stock = 0; placed.StockCost = 0;
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var tray = s.Shelves[s.Shelves.Count - 1];
            Assert.IsFalse(tray.Placed);
            int apples = E.products.FindIndex(p => p.id == "apples");
            Assert.IsTrue(s.AssignProduct(tray, apples, out _));
            double cash = s.Cash;

            Assert.IsTrue(s.TryRestockAll(), "the placed shelf still restocks");
            Assert.Greater(placed.Stock, 0);
            Assert.AreEqual(0, tray.Stock, "Restock All leaves tray fixtures empty — placement first");
            Assert.Less(s.Cash, cash, "cash went to the placed shelf's restock only");
        }

        [Test]
        public void BuildModeFirstRestockCompletesTheOpenGate()
        {
            // The #20 soft-lock, end to end at the level the UI calls: in the
            // sandbox opening (the Build-mode state), the exact call the picker's
            // and tray's Restock buttons make fills the shelf and clears the gate
            // that keeps Done/Open disabled — without leaving Build mode.
            var s = StoreSimulation.NewGame(E, new SystemRandom(73));
            s.BeginPlacement();
            // RB-2.8.1: register first in the one opening order.
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.CashRegister, out _));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(s.AssignProduct(shelf, 0, out _), "apples fit a produce table");
            Assert.IsNotNull(s.OpenBlockReason(), "the gate is shut while the shelf is empty");
            Assert.IsFalse(s.TryOpenStore());

            int units = s.RestockShelf(shelf); // == GameHud.RestockShelfWithFeedback27's call
            Assert.Greater(units, 0);
            Assert.IsNull(s.OpenBlockReason(), "one restock in Build mode clears the gate");
            Assert.IsTrue(s.TryOpenStore());
            Assert.IsTrue(s.SetupDone);
        }

        // ------------------------------------------------- 2.8.1 title flow
        // Mark's playtest: splash -> loading -> START was two play prompts,
        // and the START button was two overlapping shapes. The title now
        // carries loading and PLAY replaces the bar in the same slot; these
        // pin the rules that keep it one honest prompt.
        [Test]
        public void LoadDisplayNeverRunsAheadOfBoot()
        {
            Assert.AreEqual(0f, HudLayout27.LoadDisplay(0f, 0f, 1f), 0.001f);
            Assert.LessOrEqual(HudLayout27.LoadDisplay(0f, 0.55f, 10f), 0.55f, "bar cannot pass the real fraction");
            Assert.AreEqual(0.55f, HudLayout27.LoadDisplay(0.9f, 0.55f, 0.016f), 0.001f, "shown clamps down to truth");
            float shown = 0f;
            for (int i = 0; i < 120; i++) shown = HudLayout27.LoadDisplay(shown, 1f, 1f / 60f);
            Assert.AreEqual(1f, shown, 0.001f, "bar catches up promptly once boot is done");
        }

        [Test]
        public void TitleReadyNeedsBootDoneAndBarCaughtUp()
        {
            Assert.IsFalse(HudLayout27.TitleReady(false, 1f), "no PLAY before boot finishes");
            Assert.IsFalse(HudLayout27.TitleReady(true, 0.5f), "no PLAY while the bar still lags");
            Assert.IsTrue(HudLayout27.TitleReady(true, 1f));
        }

        [Test]
        public void ButtonTrimAndTypeFollowFaceLuminance()
        {
            // Gold PLAY face: burgundy trim + burgundy type. Burgundy dock
            // doors: brass trim + cream type. (2.8.1 one-silhouette buttons.)
            Assert.AreEqual(Palette.BurgundyDeep, UiButton.RimFor(Palette.GoldDeep));
            Assert.AreEqual(Palette.BurgundyDeep, UiButton.TitleFor(Palette.GoldDeep));
            Assert.AreEqual(Palette.Brass, UiButton.RimFor(Palette.BurgundyBright));
            Assert.AreEqual(Palette.Cream, UiButton.TitleFor(Palette.BurgundyBright));
        }
    }
}
