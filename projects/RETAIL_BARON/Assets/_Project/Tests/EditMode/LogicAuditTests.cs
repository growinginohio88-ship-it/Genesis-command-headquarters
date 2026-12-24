using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-2.7 LOGIC AUDIT (workstream 3, 2026-12-20): Mark's issues #20
    /// (produce restock fails silently / FTUE dead end), #11 (fixture unlock
    /// dependencies) and #12 (shelf product lock removed — return-to-warehouse
    /// swap), plus the #19 systems sweep fixes (RestockCostAll pricing ready
    /// warehouse goods, unassigned fixtures counting as a placed department in
    /// the Reputation drift).</summary>
    public class LogicAuditTests
    {
        static Economy E => EconomyDefaults.Create();

        static int Idx(Economy e, string id) => e.products.FindIndex(p => p.id == id);

        // ------------------------------------------------------------- #20 restock reasons
        [Test]
        public void ProduceRestockSucceedsThroughTheReasonApi()
        {
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(71));
            s.BeginPlacement();
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(s.AssignProduct(shelf, Idx(e, "apples"), out _), "Crisp Apples on the Produce Table");
            var result = s.TryRestockShelf(shelf, out var reason);
            Assert.IsTrue(result.Success, reason);
            Assert.AreEqual(StoreSimulation.RestockOutcome.Restocked, result.Outcome);
            Assert.AreEqual(shelf.MaxStock, result.Units, "produce restock fills the table to capacity");
            Assert.AreEqual(shelf.MaxStock, shelf.Stock);
            Assert.IsNull(reason, "a full success carries no refusal reason");
        }

        [Test]
        public void RestockUnassignedFixtureReportsNoProductAssigned()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(72));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout(), "placed first (RB-2.7.1): the refusal under test is the unassigned one");
            var result = s.TryRestockShelf(shelf, out var reason);
            Assert.IsFalse(result.Success);
            Assert.AreEqual(0, result.Units);
            Assert.AreEqual(StoreSimulation.RestockOutcome.NoProductAssigned, result.Outcome);
            Assert.IsTrue(reason != null && reason.Contains("stocks first"), "the reason tells the player to choose goods: " + reason);
            Assert.AreEqual(0, s.RestockShelf(shelf), "the legacy int API still returns 0 for the same shelf");
        }

        [Test]
        public void RestockWithEmptyWarehouseAndNoCashReportsNoGoodsAvailable()
        {
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(73));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout(), "placed first (RB-2.7.1): the refusal under test is the empty warehouse");
            Assert.IsTrue(s.AssignProduct(shelf, Idx(e, "apples"), out _));
            s.Cash = 0; // nothing to buy with, and the warehouse holds no apples
            Assert.AreEqual(0, s.Warehouse.Ready("apples"));
            var result = s.TryRestockShelf(shelf, out var reason);
            Assert.IsFalse(result.Success);
            Assert.AreEqual(StoreSimulation.RestockOutcome.NoGoodsAvailable, result.Outcome);
            Assert.IsTrue(reason != null && reason.Contains("warehouse"), "the reason names the empty warehouse: " + reason);
            Assert.IsTrue(reason.Contains("cash"), "and the cash shortfall: " + reason);
            Assert.AreEqual(0, shelf.Stock);
        }

        [Test]
        public void RestockFullShelfReportsAlreadyFull()
        {
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(74));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout(), "placed first (RB-2.7.1): stocking a tray fixture is refused by Mark's ruling");
            Assert.IsTrue(s.AssignProduct(shelf, Idx(e, "apples"), out _));
            Assert.Greater(s.RestockShelf(shelf), 0);
            Assert.AreEqual(shelf.MaxStock, shelf.Stock);
            double cash = s.Cash;
            var result = s.TryRestockShelf(shelf, out var reason);
            Assert.IsFalse(result.Success);
            Assert.AreEqual(StoreSimulation.RestockOutcome.ShelfAlreadyFull, result.Outcome);
            Assert.IsTrue(reason != null && reason.Contains("already full"), reason);
            Assert.AreEqual(cash, s.Cash, 0.001, "a full-shelf tap never charges");
        }

        [Test]
        public void RestockWorksWithDoorsClosedSoTheFtueCanComplete()
        {
            // The FTUE dead end (#20): OpenBlockReason demands a stocked fixture
            // BEFORE the store may open, so the sim must restock while StoreOpen
            // is false (Layout/Build mode). This is the sim-side half of the fix;
            // the picker/tray button that calls it is the UI team's hook.
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(75));
            s.BeginPlacement();
            Assert.IsFalse(s.StoreOpen);
            // RB-2.8.1: register first in the one opening order, so the
            // remaining open-gate reason is the restock step under test.
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.CashRegister, out _));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(s.AssignProduct(shelf, Idx(e, "apples"), out _));
            Assert.IsFalse(s.TryOpenStore(), "still blocked: nothing stocked yet");
            // RB-2.8.1 wording: the blank-canvas opening order names this
            // step "Order stock" (goods arrive on the warehouse closet's
            // back shelf, then are carried over) — the pre-2.8.1 "Restock"
            // label is gone. The behaviour under test is unchanged: the
            // restock itself must succeed with the doors closed, below.
            Assert.IsTrue(s.OpenBlockReason().Contains("Order stock"), s.OpenBlockReason());
            var result = s.TryRestockShelf(shelf, out var reason);
            Assert.IsTrue(result.Success, "restock must work with the doors closed: " + reason);
            Assert.IsFalse(s.StoreOpen, "restocking does not itself open the store");
            Assert.IsTrue(s.TryOpenStore(), "the FTUE restock step is now satisfiable and the store opens");
        }

        [Test]
        public void RestockDrawsWarehouseGoodsBeforeBuying()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(76));
            s.Cash = 10000;
            var shelf = s.Shelves[0]; // apples
            Assert.IsTrue(s.TryOrderWarehouse(shelf.Product));
            for (int i = 0; i < 200; i++) s.Tick(0.1f); // Standard delivery: 12 s
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready("apples"));
            shelf.Stock = 0; shelf.StockCost = 0;
            double cash = s.Cash;
            var result = s.TryRestockShelf(shelf, out _);
            Assert.IsTrue(result.Success);
            Assert.AreEqual(shelf.MaxStock, result.Units);
            Assert.AreEqual(cash, s.Cash, 0.001, "warehouse goods were already paid for — no second charge");
        }

        // ------------------------------------------------------------- #11 unlock dependencies
        [Test]
        public void TierOnePlayerCannotBuyBakeryCase()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(77));
            Assert.AreEqual(1, s.Tier);
            double cash = s.Cash;
            int shelves = s.Shelves.Count;
            Assert.IsFalse(s.TryBuyFixture(FixtureKind.BakeryCase, out var why),
                "bread, pastry and cake are all Tier-3 Bakery goods — the case can stock nothing yet");
            Assert.IsTrue(why != null && why.Contains("Bakery"), "the refusal names the department: " + why);
            Assert.IsTrue(why.Contains("Tier 3"), "and its tier: " + why);
            Assert.AreEqual(cash, s.Cash, 0.001, "a refused fixture never charges");
            Assert.AreEqual(shelves, s.Shelves.Count, "and never creates the shelf");
        }

        [Test]
        public void TierOnePlayerCanBuyFixtureWithAnUnlockedProduct()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(78));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out var why), why);
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out why), why);
            Assert.Greater(s.CompatibleProducts(FixtureKind.ProduceTable).Count, 0);
        }

        [Test]
        public void FreezerUnlocksWithFrozenFoodsNotItsHomeRow()
        {
            // RB-2.8.1 (Mark's blank-canvas ruling): the Freezer Case is
            // retired — it refuses at every tier and names its replacement.
            // Frozen goods themselves still route to Frozen Foods (Tier 2)
            // and stock in a Fridge Case. (The live economy, with
            // CatalogExpansion applied as GameLoop does at boot.)
            var e = E;
            CatalogExpansion.Apply(e);
            var s = StoreSimulation.NewGame(e, new SystemRandom(79));
            Assert.IsFalse(s.TryBuyFixture(FixtureKind.Freezer, out var why), "the freezer is retired, not locked");
            Assert.IsTrue(why != null && why.Contains("retired") && why.Contains("Fridge"), why);
            s.Tier = 2;
            Assert.IsFalse(s.TryBuyFixture(FixtureKind.Freezer, out why), "retired at Tier 2 too");
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out why), why);
            int peas = e.products.FindIndex(x => x.id == "frostpeas");
            Assert.AreEqual("Frozen Foods", e.departments[s.DeptIndexOfProduct(e.products[peas])].name);
        }

        [Test]
        public void BakeryCaseBecomesBuyableWhenBakeryUnlocks()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(80));
            s.Tier = 3;
            s.Cash = 10000;
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.BakeryCase, out var why), why);
            Assert.IsNull(s.FixtureLockedReason(FixtureKind.BakeryCase));
        }

        // ------------------------------------------------------------- #12 return-to-warehouse swap
        [Test]
        public void SwapReturnsStockToWarehouseAndConservesGoods()
        {
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(81));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout(), "placed first (RB-2.7.1) so the fridge can be stocked for the swap");
            Assert.IsTrue(s.AssignProduct(shelf, Idx(e, "berries"), out _));
            s.RestockShelf(shelf);
            int shelfUnits = shelf.Stock;
            double shelfCost = shelf.StockCost;
            double cash = s.Cash;
            int totalBefore = shelf.Stock + s.Warehouse.Ready("berries") + s.Warehouse.Incoming("berries");
            Assert.IsTrue(s.AssignProduct(shelf, Idx(e, "apples"), out var why), why);
            int totalAfter = shelf.Stock + s.Warehouse.Ready("berries") + s.Warehouse.Incoming("berries");
            Assert.AreEqual(totalBefore, totalAfter, "goods are conserved across the swap — nothing vanishes");
            Assert.AreEqual(shelfUnits, s.Warehouse.Ready("berries"), "every old unit is back in the warehouse, ready now");
            Assert.AreEqual(shelfCost, s.Warehouse.Value, 0.001, "at its exact invoice value");
            Assert.AreEqual(cash, s.Cash, 0.001, "the swap charges nothing");
            Assert.AreEqual(0, shelf.Stock);
            Assert.AreEqual(0, shelf.StockCost, 0.001);
        }

        [Test]
        public void SwapToLockedOrWrongFixtureProductIsRefusedAndMovesNothing()
        {
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(82));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout(), "placed first (RB-2.7.1) so the fridge can be stocked for the swap");
            Assert.IsTrue(s.AssignProduct(shelf, Idx(e, "berries"), out _));
            s.RestockShelf(shelf);
            int stocked = shelf.Stock;
            // Ice cream does not fit a fridge: the swap is refused BEFORE any
            // stock moves, so the berries stay exactly where they were.
            Assert.IsFalse(s.AssignProduct(shelf, Idx(e, "icecream"), out _));
            Assert.AreEqual(Idx(e, "berries"), shelf.ProductIdx);
            Assert.AreEqual(stocked, shelf.Stock);
            Assert.AreEqual(0, s.Warehouse.Ready("berries"), "a refused swap returns nothing");
        }

        [Test]
        public void SwappedBackGoodsRestockTheNextShelfFree()
        {
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(83));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out _));
            var first = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout(), "placed first (RB-2.7.1) so the fridge can be stocked before the swap");
            Assert.IsTrue(s.AssignProduct(first, Idx(e, "berries"), out _));
            s.RestockShelf(first);
            int units = first.Stock;
            Assert.IsTrue(s.AssignProduct(first, Idx(e, "apples"), out _));
            // A second fridge assigned berries draws the returned lot, free.
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out var why), why);
            var second = s.Shelves[1];
            second.Placed = true; // warehouse transfers require a placed fixture
            Assert.IsTrue(s.AssignProduct(second, Idx(e, "berries"), out _));
            double cash = s.Cash;
            var result = s.TryRestockShelf(second, out var reason);
            Assert.IsTrue(result.Success, reason);
            Assert.AreEqual(Math.Min(units, second.MaxStock), result.Units);
            Assert.AreEqual(cash, s.Cash, 0.001, "returned goods restock free — they were already paid for");
        }

        // ------------------------------------------------------------- #19 sweep
        [Test]
        public void RestockCostAllIgnoresReadyWarehouseGoods()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(84));
            s.Cash = 10000;
            var apples = s.Shelves[0];
            var greens = s.Shelves[1];
            Assert.IsTrue(s.TryOrderWarehouse(apples.Product));
            for (int i = 0; i < 200; i++) s.Tick(0.1f);
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready("apples"));
            apples.Stock = 0; apples.StockCost = 0;
            greens.Stock = 0; greens.StockCost = 0;
            // Apples: fully covered by the ready batch (12 ready >= cap) => $0.
            // Greens: nothing in the warehouse => full list cost of the missing units.
            int expected = greens.MaxStock * greens.Product.unitCost;
            Assert.AreEqual(expected, s.RestockCostAll,
                "the dock label must not price goods the warehouse will supply free");
        }

        [Test]
        public void UnassignedFixtureDoesNotCountAsAPlacedDepartment()
        {
            // Pre-fix, RepDrift read DeptIndexOfShelf on every placed shelf and
            // DeptIndexOfProduct(null) fell back to department 0 — an unassigned
            // fixture silently counted as a placed Fresh Market department.
            // Observable seam: StockedDepartmentCount already required Assigned;
            // this pins that an unassigned placed fixture contributes no
            // department anywhere and never throws in the derived readers.
            var s = StoreSimulation.NewGame(E, new SystemRandom(85));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(shelf.Placed && !shelf.Assigned);
            Assert.AreEqual(0, s.StockedDepartmentCount);
            Assert.DoesNotThrow(() => { var _ = s.RepDriftPerSec; });
            Assert.DoesNotThrow(() => { var _ = Bottleneck.Evaluate(s); });
        }
    }
}
