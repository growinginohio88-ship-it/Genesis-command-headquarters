using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-U03: the consolidated company — multi-store ownership on one wallet,
    /// one ledger, one warehouse, on the Muse franchise foundation.</summary>
    public class CompanyTests
    {
        static Economy E => EconomyDefaults.Create();

        static StoreSimulation Flagship(int tier = 2, double cash = 100000)
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(60));
            s.Tier = tier;
            s.Layout.Grid.SetTier(s.TierDef.floorSize);
            s.HighestRankBonused = tier;
            s.Cash = cash;
            return s;
        }

        [Test]
        public void BranchOpeningIsGatedByFlagshipTier()
        {
            var company = new Company();
            var young = Flagship(tier: 1);
            Assert.IsTrue(double.IsPositiveInfinity(company.Quote(young, 0)), "no quote before the unlock tier");
            Assert.IsFalse(company.TryOpen(young, 0));
            Assert.AreEqual(0, company.BranchCount);
            var s = Flagship(tier: 2);
            Assert.IsFalse(double.IsPositiveInfinity(company.Quote(s, 0)));
            Assert.IsTrue(company.TryOpen(s, 0));
            Assert.AreEqual(1, company.BranchCount);
        }

        [Test]
        public void OpeningChargesTheVerifiedQuoteOnceAndStaffsTheBranch()
        {
            var company = new Company();
            var s = Flagship();
            double quote = company.Quote(s, 0);
            double before = s.Cash;
            Assert.IsFalse(company.TryOpen(s, 0, quote + 1), "a stale quote charges nothing");
            Assert.AreEqual(before, s.Cash);
            Assert.AreEqual(0, company.BranchCount);
            Assert.IsTrue(company.TryOpen(s, 0, quote));
            Assert.AreEqual(before - quote, s.Cash, 0.001, "exactly one opening invoice left the till");
            var b = company.Branches[0];
            Assert.AreEqual(2, b.Shelves.Count);
            Assert.IsTrue(b.Shelves.All(x => x.Placed && x.Assigned && x.Stock > 0), "the branch opens stocked");
            Assert.AreEqual(1, b.Upg[UpgradeId.Cashier]);
            Assert.AreEqual(1, b.Upg[UpgradeId.Stocker]);
            Assert.AreEqual(1, b.Stockers.Count);
            Assert.IsTrue(b.StoreOpen);
            Assert.AreEqual(E.goals.Count, b.GoalIdx, "branches never re-earn the flagship's goal rewards");
            Assert.Greater(s.Operations.StockPurchases, 0, "the opening stock is on the company books");
        }

        [Test]
        public void BranchCapIsThree()
        {
            // RB-W5 explained update: the flat cap of 3 is now rank-gated slots
            // (slot N opens at Rank N+1, five slots by Rank 6). This test's
            // Rank 5 flagship therefore holds FOUR slots: three openings behave
            // exactly as before, a fourth now opens, and the fifth is refused
            // until Rank 6. Slot-by-slot gating is pinned in W5Tests.
            var company = new Company();
            var s = Flagship(tier: 5, cash: 1e7);
            Assert.IsTrue(company.TryOpen(s, 0));
            Assert.IsTrue(company.TryOpen(s, 1));
            Assert.IsTrue(company.TryOpen(s, 2));
            Assert.AreEqual(3, company.BranchCount);
            Assert.IsTrue(company.TryOpen(s, 3), "RB-W5: the fourth slot is open at Rank 5");
            Assert.AreEqual(4, company.BranchCount);
            Assert.IsFalse(company.TryOpen(s, 4), "the fifth slot waits for Rank 6");
            Assert.AreEqual(5, company.Count, "flagship + four branches");
        }

        [Test]
        public void BranchesTradeAgainstOneSharedWalletLedgerAndWarehouse()
        {
            var company = new Company();
            var s = Flagship();
            Assert.IsTrue(company.TryOpen(s, 0));
            var b = company.Branches[0];
            for (int i = 0; i < 900 && b.Served == 0; i++) company.Tick(s, 0.1f);
            Assert.Greater(b.Served, 0, "the branch serves its own customers headlessly");
            Assert.IsTrue(ReferenceEquals(s.Operations, b.Operations), "one ledger");
            Assert.IsTrue(ReferenceEquals(s.Warehouse, b.Warehouse), "one warehouse");
            Assert.Greater(s.Operations.Sales, 0, "branch sales land in the company books");
            Assert.AreEqual(0, b.OwnedRivals.Count, "Town belongs to the flagship alone");
        }

        [Test]
        public void BranchExpansionCostsExactlyTheTierPriceAndPaysNoRankBonus()
        {
            var company = new Company();
            var s = Flagship();
            Assert.IsTrue(company.TryOpen(s, 0));
            var b = company.Branches[0];
            Assert.AreEqual(1, b.Tier);
            Assert.IsFalse(company.TryExpandBranch(s, b, 2), "a stale expected tier is refused");
            double before = s.Cash;
            int cost = b.ExpandCost;
            Assert.IsTrue(company.TryExpandBranch(s, b, 1));
            Assert.AreEqual(2, b.Tier);
            Assert.AreEqual(before - cost, s.Cash, 0.001, "no rank-up gift rides along with branch growth");
        }

        [Test]
        public void BranchFixturePurchaseIsOneVerifiedInvoice()
        {
            var company = new Company();
            var s = Flagship();
            Assert.IsTrue(company.TryOpen(s, 1)); // Grocery: produce + pantry + freezer
            var b = company.Branches[0];
            int cereal = E.products.FindIndex(p => p.id == "cereal");
            double quote = company.BranchFixtureQuote(b, FixtureKind.OpenShelf, cereal);
            double cashBefore = s.Cash;
            double purchasesBefore = s.Operations.StockPurchases;
            int shelvesBefore = b.Shelves.Count;
            Assert.IsFalse(company.TryAddBranchFixture(s, b, FixtureKind.OpenShelf, cereal, quote + 5, out _), "a stale price charges nothing");
            Assert.AreEqual(cashBefore, s.Cash);
            Assert.AreEqual(shelvesBefore, b.Shelves.Count);
            Assert.IsTrue(company.TryAddBranchFixture(s, b, FixtureKind.OpenShelf, cereal, quote, out var reason), reason);
            Assert.AreEqual(shelvesBefore + 1, b.Shelves.Count);
            var shelf = b.Shelves[b.Shelves.Count - 1];
            Assert.IsTrue(shelf.Placed && shelf.Assigned);
            Assert.AreEqual(shelf.MaxStock, shelf.Stock, "the fixture arrives stocked");
            Assert.AreEqual(cashBefore - quote, s.Cash, 0.001, "one combined invoice: fixture + opening stock");
            Assert.AreEqual(shelf.MaxStock * shelf.Product.unitCost, s.Operations.StockPurchases - purchasesBefore, 0.001, "only the stock portion books as a stock purchase");
        }

        [Test]
        public void BranchRestockRespectsTheSharedReserve()
        {
            var company = new Company();
            var s = Flagship();
            Assert.IsTrue(company.TryOpen(s, 0));
            var b = company.Branches[0];
            foreach (var shelf in b.Shelves) { shelf.Stock = 0; shelf.StockCost = 0; }
            s.SetCashReserve(1e6);
            Assert.IsFalse(company.TryRestock(s, b), "the branch manager must not spend committed cash");
            Assert.IsTrue(b.Shelves.All(x => x.Stock == 0));
            s.SetCashReserve(0);
            Assert.IsTrue(company.TryRestock(s, b));
            Assert.IsTrue(b.Shelves.Any(x => x.Stock > 0));
        }

        [Test]
        public void WarehouseOrdersRouteToProductsStockedOnlyAtABranch()
        {
            var company = new Company();
            var s = Flagship(tier: 3);
            Assert.IsTrue(company.TryOpen(s, 2)); // Bakery
            var bread = s.E.products.Find(p => p.id == "bread"); // the sim's own economy instance: products are compared by reference
            Assert.IsFalse(s.TryOrderWarehouse(bread), "the flagship does not stock bread");
            Assert.IsTrue(company.TryOrder(s, bread), "the company orders what any of its stores stocks");
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Incoming("bread"));
        }

        [Test]
        public void CompanyGrowthCountsStoresAndDepartments()
        {
            var company = new Company();
            var s = Flagship();
            Assert.IsTrue(company.TryOpen(s, 1)); // Grocery
            var g = company.Growth(s);
            Assert.AreEqual(2, g.openStores);
            Assert.AreEqual(3, g.stockedDepartments, "Fresh Market, Pantry and Frozen Foods");
        }

        [Test]
        public void OfflineSettlementIncludesBranchesExactlyOnce()
        {
            var company = new Company();
            var s = Flagship();
            Assert.IsTrue(company.TryOpen(s, 0));
            var receipt = s.ComputeOffline(3600); // the flagship itself has no cashier: it earns nothing
            double before = s.Cash;
            company.SettleOffline(s, receipt);
            Assert.AreEqual(1, receipt.BranchStores);
            Assert.Greater(receipt.BranchCashChange, 0, "the staffed branch kept trading");
            Assert.AreEqual(before + receipt.BranchCashChange, s.Cash, 0.001);
            double settled = s.Cash;
            company.SettleOffline(s, receipt);
            Assert.AreEqual(settled, s.Cash, 0.001, "a receipt settles once, never twice");
        }

        [Test]
        public void CompanySurvivesASaveRoundTripWithoutDuplicatingTheTreasury()
        {
            var company = new Company();
            var s = Flagship();
            Assert.IsTrue(company.TryOpen(s, 1));
            var b = company.Branches[0];
            var root = SaveData.From(s, DateTime.UtcNow);
            root.branches = company.Snapshot(s, DateTime.UtcNow);
            Assert.AreEqual(1, root.branches.Length);
            Assert.AreEqual(0, root.branches[0].cash, "branch snapshots carry no second wallet");
            Assert.IsNull(root.branches[0].operations, "and no second ledger");
            var restored = root.Restore(E);
            var company2 = Company.Restore(restored, root.branches);
            Assert.AreEqual(1, company2.BranchCount);
            var b2 = company2.Branches[0];
            Assert.AreEqual(b.Tier, b2.Tier);
            Assert.AreEqual(b.Shelves.Count, b2.Shelves.Count);
            Assert.AreEqual(1, b2.Upg[UpgradeId.Cashier]);
            Assert.AreEqual(1, b2.Stockers.Count);
            Assert.IsTrue(b2.Shelves.All(x => x.Stock > 0), "the branch reopens stocked");
            Assert.IsTrue(ReferenceEquals(restored.Operations, b2.Operations), "restored branches attach to the flagship's books");
            Assert.AreEqual(0, b2.OwnedRivals.Count);
            Assert.AreEqual(restored.Cash, s.Cash, 0.001, "the one wallet is the root's");
        }
    }
}
