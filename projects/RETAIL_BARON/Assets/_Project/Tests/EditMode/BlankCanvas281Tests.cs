using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.1 — Mark's blank-canvas ruling (2.8 playtest): "No, no items
    /// that dont work or are there for show. That thing didnt even work
    /// [flat freezer]. No decorations to start. Its a blank canvas, even the
    /// cash register should be purchased so they can put it where they want."
    /// These tests pin: the empty new-game floor, the register as a
    /// purchasable/placeable/sellable fixture, the one opening order
    /// (register → shelf → goods → order → carry → open), the retired
    /// Freezer, and old-save safety.
    /// </summary>
    public class BlankCanvas281Tests
    {
        static Economy E => EconomyDefaults.Create();

        [Test]
        public void NewGameIsABlankCanvas()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(281));
            Assert.AreEqual(0, s.Shelves.Count, "no pre-placed shelves");
            Assert.AreEqual(0, s.PlacedDecor.Count, "no pre-placed decorations");
            Assert.AreEqual(0, s.OwnedDecor.Count, "no decorations in the tray either");
            Assert.IsFalse(s.HasRegister, "even the cash register must be purchased");
            Assert.IsFalse(s.RegisterPlaced);
            Assert.IsFalse(s.StoreOpen, "doors closed until the player opens");
            Assert.IsFalse(s.SetupDone);
            Assert.AreEqual(0, s.Warehouse.ReadyUnits, "warehouse closet starts empty");
            Assert.AreEqual(OpeningStep.BuyRegister, OpeningFlow.StepFor(s));
            Assert.IsTrue(s.OpenBlockReason().Contains("cash register"), s.OpenBlockReason());
            Assert.IsTrue(s.CheckoutBlockReason().Contains("cash register"), s.CheckoutBlockReason());
        }

        [Test]
        public void StartingCashCoversTheEssentialsWithHeadroom()
        {
            // Essentials: register $60 + cheapest shelf $55 (Produce Table) +
            // first warehouse batch of apples (12 x $4 = $48) = $163.
            var e = E;
            int register = e.fixtures.Find(f => f.kind == FixtureKind.CashRegister).cost;
            int shelf = e.fixtures.Where(f => f.kind != FixtureKind.CashRegister).Min(f => f.cost);
            int batch = WarehouseState.BatchSize * e.products.Find(p => p.id == "apples").unitCost;
            Assert.AreEqual(60, register);
            Assert.AreEqual(163, register + shelf + batch, "the essentials arithmetic");
            Assert.AreEqual(260, e.startingCash, "old $200 stake + the $60 register the player now buys");
            Assert.GreaterOrEqual(e.startingCash - (register + shelf + batch), 90,
                "headroom: a second fixture and its first stock still fit");
        }

        [Test]
        public void OpeningFlowTeachesOneOrderEndToEnd()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(282));
            var seen = new System.Collections.Generic.List<OpeningStep> { OpeningFlow.StepFor(s) };

            Assert.IsTrue(s.TryBuyFixture(FixtureKind.CashRegister, out var why), why);
            Assert.AreEqual(0, s.Shelves.Count, "the register is not a shelf");
            seen.Add(OpeningFlow.StepFor(s)); // PlaceRegister

            var (ax, az) = LayoutGrid.AnchorForCentre(StoreLayout.RegisterPos, 0);
            Assert.IsTrue(s.TryPlaceCheckout(ax, az, 0, out why), why);
            seen.Add(OpeningFlow.StepFor(s)); // PlaceShelf

            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out why), why);
            Assert.AreEqual(OpeningStep.PlaceShelf, OpeningFlow.StepFor(s),
                "a bought shelf still needs placing (Mark's #19: placed before restocked)");
            Assert.IsTrue(s.QuickLayout());
            seen.Add(OpeningFlow.StepFor(s)); // ChooseGoods

            var shelf = s.Shelves[0];
            int apples = s.E.products.FindIndex(p => p.id == "apples");
            Assert.IsTrue(s.AssignProduct(shelf, apples, out why), why);
            seen.Add(OpeningFlow.StepFor(s)); // OrderStock
            Assert.IsFalse(s.TryOpenStore(), "nothing stocked yet");
            Assert.IsTrue(s.OpenBlockReason().Contains("Order stock"), s.OpenBlockReason());

            Assert.IsTrue(s.TryOrderWarehouse(s.E.products[apples]), "first stock order placed");
            seen.Add(OpeningFlow.StepFor(s)); // CarryToShelf (in transit)
            for (int i = 0; i < 200; i++) s.Tick(0.1f); // Standard delivery: 12 s
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready("apples"),
                "the order arrives on the warehouse closet's back shelf");
            Assert.AreEqual(OpeningStep.CarryToShelf, OpeningFlow.StepFor(s));
            Assert.IsTrue(s.OpenBlockReason().Contains("Carry stock"), s.OpenBlockReason());

            double cashBeforeCarry = s.Cash;
            Assert.Greater(s.RestockShelf(shelf), 0, "carry warehouse stock to the shelf");
            Assert.AreEqual(cashBeforeCarry, s.Cash, 0.001, "carrying already-paid stock is free");
            seen.Add(OpeningFlow.StepFor(s)); // OpenStore

            Assert.IsNull(s.OpenBlockReason());
            Assert.IsTrue(s.TryOpenStore());
            seen.Add(OpeningFlow.StepFor(s)); // Done

            Assert.AreEqual(new[]
            {
                OpeningStep.BuyRegister, OpeningStep.PlaceRegister, OpeningStep.PlaceShelf,
                OpeningStep.ChooseGoods, OpeningStep.OrderStock, OpeningStep.CarryToShelf,
                OpeningStep.OpenStore, OpeningStep.Done,
            }, seen.ToArray(), "one coherent order, register first");
        }

        [Test]
        public void CheckoutWorksWithAPlacedRegisterAndIsBlockedWithoutOne()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(283));
            s.TryBuyFixture(FixtureKind.ProduceTable, out _);
            s.QuickLayout();
            var shelf = s.Shelves[0];
            s.AssignProduct(shelf, s.E.products.FindIndex(p => p.id == "apples"), out _);
            s.RestockShelf(shelf);

            // Stocked shelf, no register: cannot open, and the reason speaks.
            Assert.IsFalse(s.TryOpenStore());
            Assert.IsTrue(s.OpenBlockReason().Contains("cash register"), s.OpenBlockReason());
            // Even forced open, nobody spawns into a store with nowhere to pay.
            s.StoreOpen = true;
            Assert.IsNull(s.SpawnShopperNow(), "no register, no shoppers — never a silent stall");
            Assert.IsFalse(s.ManualScan());
            Assert.IsNotNull(s.CheckoutBlockReason());
            s.StoreOpen = false;

            // Buy + place the register (QuickLayout places an owned one) and
            // the same store trades: shoppers queue and pay at it.
            Assert.IsTrue(s.TryBuyRegister(out var why), why);
            Assert.IsFalse(s.TryOpenStore(), "bought but not placed yet");
            Assert.IsTrue(s.OpenBlockReason().Contains("Place your cash register"), s.OpenBlockReason());
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(s.RegisterPlaced);
            Assert.IsTrue(s.TryOpenStore());
            // Queue membership starts when the shopper SETS OFF for the till
            // (Phase Walk); ManualScan rightly refuses until they have
            // arrived and are Queued at the placed register — wait for that,
            // as RevampTests.FtueStartsAtScanWhenFirstCustomerQueues does.
            for (int i = 0; i < 600 && !s.Queue.Any(q => q.Phase == CustomerPhase.Queued); i++) s.Tick(0.1f);
            Assert.IsTrue(s.Queue.Any(q => q.Phase == CustomerPhase.Queued),
                "a shopper reaches the register line and stands at the till");
            double before = s.Cash;
            Assert.IsTrue(s.ManualScan(), "scan at the placed register");
            Assert.Greater(s.Cash, before);
            Assert.AreEqual(1, s.Served);
        }

        [Test]
        public void RegisterMovesRotatesAndSellsLikeAFixture()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(284));
            Assert.IsFalse(s.TryPlaceCheckout(0, 0, 0, out var why), "cannot place what you have not bought");
            Assert.IsTrue(why.Contains("Buy a cash register"), why);
            Assert.IsTrue(s.TryBuyRegister(out why), why);
            Assert.IsFalse(s.TryBuyRegister(out why), "one first register; extra tills are the Rank-2 upgrade");
            var (ax, az) = LayoutGrid.AnchorForCentre(StoreLayout.RegisterPos, 0);
            Assert.IsTrue(s.TryPlaceCheckout(ax, az, 0, out why), why);
            // Move through the existing checkout placement flow (the spot
            // VisualPassTests proves legal), and rotate in place: rotation
            // either commits or refuses with a reason, never silently.
            var (bx, bz) = LayoutGrid.AnchorForCentre(new Vec2(-2.2f, 2.85f), 0);
            Assert.IsTrue(s.TryPlaceCheckout(bx, bz, 0, out why), why);
            Assert.AreEqual(bx, s.CheckoutGridX);
            if (!s.TryPlaceCheckout(bx, bz, 1, out why))
                Assert.IsFalse(string.IsNullOrEmpty(why), "a refused rotation says why");
            // Sell: half list price back, store closes, prompts return.
            double before = s.Cash;
            Assert.IsTrue(s.TrySellRegister(out why), why);
            Assert.AreEqual(before + StoreSimulation.CashRegisterPrice / 2, s.Cash, 0.001);
            Assert.IsFalse(s.HasRegister);
            Assert.IsFalse(s.StoreOpen);
            Assert.AreEqual(OpeningStep.BuyRegister, OpeningFlow.StepFor(s));
        }

        [Test]
        public void QuickLayoutNeverConjuresARegister()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(285));
            s.TryBuyFixture(FixtureKind.ProduceTable, out _);
            Assert.IsTrue(s.QuickLayout(), "shelf layout is valid on its own");
            Assert.IsFalse(s.HasRegister, "automation places what you bought; it does not buy for you");
            Assert.IsFalse(s.TryOpenStore(), "but the store still cannot open without a register");
        }

        [Test]
        public void FreezerIsRetiredAndFrozenGoodsLiveInTheFridge()
        {
            var e = E;
            Assert.IsFalse(e.fixtures.Exists(f => f.kind == FixtureKind.Freezer),
                "the flat freezer is gone from the catalog");
            Assert.IsTrue(e.fixtures.Exists(f => f.kind == FixtureKind.CashRegister),
                "the register is in the catalog instead");
            var s = StoreSimulation.NewGame(e, new SystemRandom(286));
            s.Tier = 2; s.Cash = 10000;
            Assert.IsFalse(s.TryBuyFixture(FixtureKind.Freezer, out var why));
            Assert.IsTrue(why.Contains("retired"), why);
            foreach (string id in new[] { "icecream", "frostpeas", "frozenpizza", "frozenberries" })
            {
                var p = e.products.Find(x => x.id == id);
                Assert.IsNotNull(p, id);
                Assert.IsTrue(StoreSimulation.ProductFits(p, FixtureKind.Fridge), id + " stocks in a Fridge Case");
                Assert.AreEqual("Frozen Foods", e.departments[s.DeptIndexOfProduct(p)].name,
                    id + " still belongs to Frozen Foods, so department goals hold");
            }
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out why), why);
            var fridge = s.Shelves[s.Shelves.Count - 1];
            Assert.IsTrue(s.AssignProduct(fridge, e.products.FindIndex(p => p.id == "icecream"), out why), why);
        }

        [Test]
        public void EveryEarlyCatalogFixtureFunctionsAndDecorWaitsForOpening()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(287));
            foreach (var def in s.E.fixtures)
            {
                if (def.kind == FixtureKind.CashRegister)
                {
                    Assert.IsNull(s.FixtureLockedReason(def.kind), "the register is never locked");
                    continue;
                }
                // A fixture is either stockable right now or honestly locked
                // with the department that unlocks it — never show-only.
                bool stockable = s.CompatibleProducts(def.kind).Count > 0;
                Assert.IsTrue(stockable || s.FixtureLockedReason(def.kind) != null,
                    def.name + " must function or say why it is locked");
            }
            // No decorations to start: locked until the store first opens.
            Assert.IsFalse(s.TryBuyDecor("plant_round"));
            Assert.IsTrue(s.DecorPurchaseBlockReason("plant_round").Contains("once your store is open"));
            s.SetupDone = true; s.Cash = 10000;
            Assert.IsTrue(s.TryBuyDecor("plant_round"), "decor unlocks after opening (it functions: Rep support)");
        }

        [Test]
        public void Pre281SaveKeepsItsFreeRegisterFixturesAndCash()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(288));
            s.Cash = 4321;
            var data = SaveData.From(s, DateTime.UtcNow);
            data.registerState = -1; // a save written before the register was purchasable
            var back = data.Restore(E, new SystemRandom(288));
            Assert.IsTrue(back.HasRegister, "old saves grandfather the pre-placed register");
            Assert.IsTrue(back.RegisterPlaced);
            Assert.AreEqual(4321, back.Cash, 0.001);
            Assert.AreEqual(s.Shelves.Count, back.Shelves.Count);
            Assert.IsTrue(back.StoreOpen);
        }

        [Test]
        public void SaveContainingAFreezerLoadsAsAFridge()
        {
            var e = E;
            int peas = e.products.FindIndex(p => p.id == "frostpeas");
            var data = new SaveData
            {
                version = 5, tier = 2, cash = 500, proto21 = true, setupDone = true, storeOpen = true,
                shelfFixtures = new[] { (int)FixtureKind.Freezer },
                shelfProducts = new[] { peas },
                shelfSlotIdx = new[] { -1 },
                shelfStocks = new[] { 4 },
                shelfGridX = new[] { 2 }, shelfGridZ = new[] { 2 },
                shelfRot = new[] { 0 }, shelfPlaced = new[] { true },
                registerState = -1,
            };
            var back = data.Restore(e, new SystemRandom(289));
            Assert.AreEqual(1, back.Shelves.Count, "the fixture is converted, not dropped");
            Assert.AreEqual(FixtureKind.Fridge, back.Shelves[0].Fixture);
            Assert.AreEqual(peas, back.Shelves[0].ProductIdx, "its goods survive");
            Assert.AreEqual(4, back.Shelves[0].Stock, "its stock survives");
            Assert.AreEqual(500, back.Cash, 0.001);
        }

        [Test]
        public void BlankCanvasSaveRoundTripsRegisterState()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(290));
            var back = SaveData.From(s, DateTime.UtcNow).Restore(E);
            Assert.IsFalse(back.HasRegister, "not bought yet survives the round trip");
            Assert.IsFalse(back.StoreOpen);
            Assert.AreEqual(OpeningStep.BuyRegister, OpeningFlow.StepFor(back));

            Assert.IsTrue(s.TryBuyRegister(out _));
            back = SaveData.From(s, DateTime.UtcNow).Restore(E);
            Assert.IsTrue(back.HasRegister);
            Assert.IsFalse(back.RegisterPlaced, "bought-but-unplaced survives the round trip");
            Assert.AreEqual(OpeningStep.PlaceRegister, OpeningFlow.StepFor(back));
        }
    }
}
