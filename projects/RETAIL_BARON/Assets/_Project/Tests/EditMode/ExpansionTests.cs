using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    public class ExpansionTests
    {
        static StoreSimulation Store(int tier = 3, int seed = 410)
        {
            var s = StoreSimulation.NewGameClassic(EconomyDefaults.Create(), new SystemRandom(seed));
            s.Tier = tier; s.HighestRankBonused = tier;
            s.Layout.Grid.SetTier(s.TierDef.floorSize); s.Cash = 1000000;
            return s;
        }

        static Customer Pick(StoreSimulation s, bool thief = false)
        {
            s.StoreOpen = false;
            var c = thief ? s.SpawnThiefNow() : s.SpawnShopperNow();
            Assert.IsNotNull(c);
            for (int i = 0; i < 3000 && c.Items == 0; i++) s.Tick(.1f);
            Assert.Greater(c.Items, 0);
            return c;
        }

        [Test]
        public void ProfitCountsConsumedStockAndAccruedBillsExactlyOnce()
        {
            var ledger = new OperatingLedger();
            ledger.RecordPurchase(10); ledger.RecordSale(15, 10);
            Assert.AreEqual(5, ledger.CurrentProfit);
            ledger.Wages = 2; ledger.RecordPayment(1);
            Assert.AreEqual(3, ledger.CurrentProfit, "unpaid wages are an expense too");
            ledger.RecordStockLoss(1);
            Assert.AreEqual(2, ledger.CurrentProfit);
        }

        [Test]
        public void SavePreservesUnpaidGoodsWithoutChangingTheRunningStore()
        {
            var s = Store(); var c = Pick(s);
            double expected = s.InventoryCost + c.BagCost;
            double live = s.InventoryCost;
            var save = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(live, s.InventoryCost);
            var restored = save.Restore(s.E);
            Assert.AreEqual(expected, restored.InventoryCost, .001);
            var second = SaveData.From(restored, DateTime.UtcNow).Restore(s.E);
            Assert.AreEqual(expected, second.InventoryCost, .001, "recovery cannot duplicate on repeated reloads");
            Assert.AreEqual(0, restored.Operations.Sales);
        }

        [Test]
        public void PaidBasketsDoNotReturnOnReload()
        {
            var s = Store(); var c = Pick(s);
            for (int i = 0; i < 3000 && c.Phase != CustomerPhase.Queued; i++) s.Tick(.1f);
            Assert.IsTrue(s.ManualScan(c));
            double expected = s.InventoryCost;
            Assert.AreEqual(expected, SaveData.From(s, DateTime.UtcNow).Restore(s.E).InventoryCost, .001);
        }

        [Test]
        public void ThiefGoodsSurviveAFullShelfAndFullWarehouse()
        {
            var s = Store(); var thief = Pick(s, true);
            double stolen = thief.BagCost;
            foreach (var shelf in s.Shelves) s.RestockShelf(shelf);
            var product = s.Shelves[0].Product;
            Assert.IsTrue(s.TryOrderWarehouse(product)); Assert.IsTrue(s.TryOrderWarehouse(product));
            double before = s.InventoryCost;
            Assert.IsTrue(s.TryCatchThief(thief));
            Assert.AreEqual(before + stolen, s.InventoryCost, .001);
            Assert.AreEqual(s.InventoryCost, SaveData.From(s, DateTime.UtcNow).Restore(s.E).InventoryCost, .001);
        }

        [Test]
        public void RestingStaffDoNotWorkOrEarnWagesAndKeepTheirExperience()
        {
            var s = Store(); s.TryBuyUpgrade(UpgradeId.Cashier); s.SyncStaff();
            var member = s.MemberOf(StaffRole.Cashier, 0); member.xp = 7;
            Assert.IsTrue(s.SetStaffDuty(member, false));
            for (int i = 0; i < 600; i++) s.Tick(.1f);
            Assert.AreEqual(0, s.Operations.Wages);
            Assert.AreEqual(7, member.xp);
            var restored = SaveData.From(s, DateTime.UtcNow).Restore(s.E);
            Assert.IsTrue(restored.MemberOf(StaffRole.Cashier, 0).offDuty);
            Assert.IsTrue(restored.SetStaffDuty(restored.MemberOf(StaffRole.Cashier, 0), true));
            restored.Tick(10);
            Assert.Greater(restored.Operations.Wages, 0);
        }

        [Test]
        public void DismissalUpdatesCountsAndCannotDismissTwice()
        {
            var s = Store(); s.TryBuyUpgrade(UpgradeId.Stocker); s.SyncStaff();
            var worker = s.MemberOf(StaffRole.Stocker, 0);
            Assert.IsTrue(s.DismissStaff(worker)); Assert.IsFalse(s.DismissStaff(worker));
            Assert.AreEqual(0, s.Stockers.Count); Assert.AreEqual(0, s.Upg[UpgradeId.Stocker]);
            Assert.AreEqual(0, SaveData.From(s, DateTime.UtcNow).Restore(s.E).Stockers.Count);
        }

        [Test]
        public void ProductOverrideAffectsTillDemandAndReputationThenResets()
        {
            var s = Store(); var product = s.Shelves[0].Product;
            int original = s.PriceOf(product); float demand = s.FootfallDemand; float rep = s.RepDriftPerSec;
            Assert.IsTrue(s.SetProductPrice(product, 1.5f));
            Assert.Greater(s.PriceOf(product), original); Assert.Less(s.FootfallDemand, demand); Assert.Less(s.RepDriftPerSec, rep);
            var restored = SaveData.From(s, DateTime.UtcNow).Restore(s.E);
            Assert.AreEqual(s.PriceOf(product), restored.PriceOf(product));
            restored.ResetProductPrice(product); Assert.AreEqual(original, restored.PriceOf(product));
        }

        [Test]
        public void AuctionRefundAndWinnerSettlementAreExactlyOnce()
        {
            var s = Store(8); var rival = s.E.rivals[0]; double before = s.Cash;
            Assert.IsTrue(s.BidForRival(rival, s.NextAuctionBid(rival)));
            s.Tick(16); Assert.IsFalse(s.AuctionFor(rival).playerLeading);
            s.Tick(46); Assert.IsFalse(s.Owns(rival));
            Assert.AreEqual(before, s.Cash + s.Operations.BillsPaid, .02, "losing escrow is returned; normal bills still apply");
            Assert.IsTrue(s.BidForRival(rival, s.NextAuctionBid(rival)));
            s.Tick(51);
            double bid = s.NextAuctionBid(rival);
            Assert.IsTrue(s.BidForRival(rival, bid));
            var saved = SaveData.From(s, DateTime.UtcNow).Restore(s.E);
            saved.Tick(11); Assert.IsTrue(saved.Owns(rival));
            Assert.AreEqual(bid, saved.Operations.AcquisitionSpend, .001);
            saved.Tick(11); Assert.AreEqual(bid, saved.Operations.AcquisitionSpend, .001);
        }

        [Test]
        public void StaleAuctionQuoteDoesNotChargeTheWallet()
        {
            var s = Store(8); var rival = s.E.rivals[0]; double cash = s.Cash;
            Assert.IsFalse(s.BidForRival(rival, s.NextAuctionBid(rival) + 1));
            Assert.AreEqual(cash, s.Cash); Assert.AreEqual(0, s.Auctions.Count);
        }

        [Test]
        public void MilestonesPersistAcrossSavesAndCannotPayTwice()
        {
            var s = Store(); var company = new Company(); Assert.IsTrue(company.TryOpen(s));
            s.ClaimGrowthMilestones(company); double paid = s.Cash;
            s.ClaimGrowthMilestones(company); Assert.AreEqual(paid, s.Cash);
            var data = SaveData.From(s, DateTime.UtcNow); data.branches = company.Snapshot(s, DateTime.UtcNow);
            var restored = data.Restore(s.E); var restoredCompany = Company.Restore(restored, data.branches);
            restored.ClaimGrowthMilestones(restoredCompany); Assert.AreEqual(paid, restored.Cash);
        }

        [Test]
        public void ExtraTillPlacementIsValidatedAndSaved()
        {
            var s = Store(); Assert.IsTrue(s.TryBuyTill(out var why), why);
            Assert.AreEqual(2, s.TillCount);
            var p = s.ExtraTills[0]; int x = p.x, z = p.z;
            Assert.IsFalse(s.TryArrangeTill(1, s.CheckoutGridX, s.CheckoutGridZ, 0, out _));
            Assert.AreEqual(x, p.x); Assert.AreEqual(z, p.z);
            var restored = SaveData.From(s, DateTime.UtcNow).Restore(s.E);
            Assert.AreEqual(2, restored.TillCount); Assert.AreEqual(x, restored.ExtraTills[0].x);
        }

        [Test]
        public void FrozenCatalogIsAppendOnlyAndBelongsToItsOwnDepartment()
        {
            var e = EconomyDefaults.Create(); var s = new StoreSimulation(e);
            Assert.AreEqual("icecream", e.products[21].id); Assert.AreEqual("frostpeas", e.products[22].id);
            // RB-2.8.1: frozen goods fit a Fridge Case now (Freezer retired)
            // but still belong to the Frozen Foods department.
            foreach (var product in e.products.Where(p => p.id == "icecream" || p.id == "frostpeas" || p.id == "frozenpizza" || p.id == "frozenberries"))
            {
                Assert.AreEqual(FixtureKind.Fridge, product.fixtures, product.id);
                Assert.AreEqual("Frozen Foods", e.departments[s.DeptIndexOfProduct(product)].name);
            }
            int count = e.products.Count; CatalogExpansion.Apply(e); Assert.AreEqual(count, e.products.Count);
        }

        [Test]
        public void OfflineBillsAccrueOnceAndClosedStoresPayNoNewBills()
        {
            var s = Store(); s.TryBuyUpgrade(UpgradeId.Cashier);
            var receipt = s.ComputeOffline(120); Assert.Greater(receipt.Expenses.Total, 0);
            s.CollectOffline(receipt); double bills = s.Operations.AccruedExpenses, cash = s.Cash;
            s.CollectOffline(receipt); Assert.AreEqual(bills, s.Operations.AccruedExpenses); Assert.AreEqual(cash, s.Cash);
            s.StoreOpen = false; Assert.AreEqual(0, s.ComputeOffline(120).Expenses.Total);
        }

        [Test]
        public void BranchSpendingAndGuardHiringUseOneWallet()
        {
            var s = Store(); var company = new Company(); Assert.IsTrue(company.TryOpen(s));
            var branch = company.Branches[0]; company.RefreshActive(s, branch);
            double before = s.Cash; Assert.IsTrue(branch.TryHireGuard()); company.PublishActive(s, branch);
            Assert.AreEqual(before - StoreSimulation.GuardHireCost, s.Cash, .001);
            company.RefreshActive(s, branch); Assert.AreEqual(s.Cash, branch.Cash);
            Assert.AreSame(s.Operations, branch.Operations);
        }

        [Test]
        public void V4TrendMigrationKeepsLifetimeMoneyAndDebt()
        {
            var data = SaveData.From(Store(), DateTime.UtcNow);
            data.version = 4; data.operations.RecordSale(15, 10); data.operations.RecordPurchase(10);
            data.operations.Wages = 7; data.operations.PeriodBaseCosts = 20;
            data.operations.Periods = new[] { new OperatingLedger.PeriodBucket { Revenue = 15, Costs = 20, Profit = -5 } };
            var restored = data.Restore(EconomyDefaults.Create());
            Assert.AreEqual(15, restored.Operations.Sales); Assert.AreEqual(10, restored.Operations.CostOfGoodsSold);
            Assert.AreEqual(7, restored.Operations.Due); Assert.AreEqual(0, restored.Operations.Periods.Length);
            Assert.AreEqual(0, restored.Operations.CurrentProfit);
        }

        [Test]
        public void RestingWorkersDoNotAffectDutyEfficiency()
        {
            var s = Store(); s.TryBuyUpgrade(UpgradeId.Cashier); s.TryBuyUpgrade(UpgradeId.Cashier);
            var resting = s.MemberOf(StaffRole.Cashier, 0); var working = s.MemberOf(StaffRole.Cashier, 1);
            resting.speed = resting.skill = 30; working.speed = working.skill = 100;
            s.SetStaffDuty(resting, false);
            Assert.AreEqual(1.25f, s.StaffEfficiency(StaffRole.Cashier), .001f);
        }

        [Test]
        public void OldRowSevenShelvesKeepFrozenGoodsAndApples()
        {
            var old = new SaveData { version = 4, tier = 7, cash = 1000, proto21 = true,
                shelfFixtures = new[] { (int)FixtureKind.OpenShelf, (int)FixtureKind.OpenShelf, (int)FixtureKind.OpenShelf },
                shelfProducts = new[] { 21, 22, 0 }, shelfSlotIdx = new[] { 21, 22, 23 }, shelfStocks = new[] { 3, 4, 5 },
                deptPrices = new[] { .85f, 1f, 1f, 1f, 1f, 1f, 1f } };
            var restored = old.Restore(EconomyDefaults.Create());
            Assert.AreEqual(new[] { "icecream", "frostpeas", "apples" }, restored.Shelves.Select(s => s.Product?.id).ToArray());
            Assert.AreEqual(new[] { 3, 4, 5 }, restored.Shelves.Select(s => s.Stock).ToArray());
            Assert.AreEqual(FixtureKind.Fridge, restored.Shelves[0].Fixture, "RB-2.8.1: the retired Freezer converts to a Fridge Case, goods kept");
            Assert.AreEqual(FixtureKind.ProduceTable, restored.Shelves[2].Fixture);
            Assert.AreEqual(.85f, restored.DeptPriceMult[7], .001f, "frozen goods keep their former Fresh Market price");
        }

        [Test]
        public void SecondCashierServesAtTheSecondPhysicalTill()
        {
            var s = Store(); Assert.IsTrue(s.TryBuyTill(out var reason), reason);
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Cashier)); Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Cashier));
            s.StoreOpen = false;
            for (int i = 0; i < 6; i++) s.SpawnShopperNow();
            bool servedThere = false;
            for (int i = 0; i < 3000 && !servedThere; i++)
            {
                s.Tick(.05f);
                var customer = s.CashierJobs[1].Customer;
                if (customer != null && customer.Phase == CustomerPhase.Scanning)
                { Assert.AreEqual(1, customer.TillIndex); Assert.Less(Vec2.Distance(customer.Position, s.TillFront(1)), .1f); servedThere = true; }
            }
            Assert.IsTrue(servedThere, "a second cashier must really serve at the extra counter");
        }

        [Test]
        public void OfflineSalesUseActualPricesAndActualDiscountedStockCosts()
        {
            var s = Store(); s.TryBuyUpgrade(UpgradeId.Cashier);
            foreach (var shelf in s.Shelves) shelf.StockCost = StoreSimulation.RoundMoney(shelf.StockCost / 2);
            double cost = s.InventoryCost, sales = s.Shelves.Sum(sh => (double)sh.Stock * s.PriceOf(sh.Product));
            double before = s.Cash;
            var receipt = s.ComputeOffline(3600); Assert.IsTrue(receipt.ShelvesRanDry);
            s.CollectOffline(receipt);
            Assert.AreEqual(sales, s.Operations.Sales, .001); Assert.AreEqual(cost, s.Operations.CostOfGoodsSold, .001);
            Assert.AreEqual(before + sales - receipt.BillsPaid, s.Cash, .001);
            Assert.AreEqual(sales - cost, receipt.StoreProfit, .001);
        }

        [Test]
        public void AuctionEscrowRemainsPartOfCompanyValue()
        {
            var s = Store(8); var company = new Company();
            double before = RegionalMarket.Standings(s, company).Single(x => x.Player).Value;
            var rival = s.E.rivals[0]; Assert.IsTrue(s.BidForRival(rival, s.NextAuctionBid(rival)));
            Assert.AreEqual(before, RegionalMarket.Standings(s, company).Single(x => x.Player).Value);
        }

        [Test]
        public void CompanyShiftClosesAfterAllStoresHaveTraded()
        {
            var s = Store(); s.GoalIdx = s.E.goals.Count;
            var company = new Company(); Assert.IsTrue(company.TryOpen(s));
            s.Operations.PeriodHours = OperatingLedger.ShiftHours - OperatingLedger.BillableHours(.1);
            s.Tick(.1f); company.Tick(s, .1f);
            Assert.IsNotNull(s.Operations.PreviousPeriod);
            Assert.AreEqual(s.Cash, s.Operations.PreviousPeriod.ClosingCash, .001);
            Assert.AreEqual(0, s.Operations.CurrentCosts, .001, "the boundary tick's branch bills belong to the completed shift");
        }
    }
}
