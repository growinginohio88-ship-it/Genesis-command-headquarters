using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    public class SimulationTests
    {
        static Economy E => EconomyDefaults.Create();

        [Test]
        public void DefaultsMatchPrototype()
        {
            var e = E;
            Assert.AreEqual(5, e.tiers.Count);
            Assert.AreEqual(4, e.departments.Count);
            Assert.AreEqual(12, e.products.Count);
            Assert.AreEqual(12, e.shelfSlots.Count);
            Assert.AreEqual(5, e.upgrades.Count);
            Assert.AreEqual(26, e.goals.Count);
            Assert.AreEqual(3, e.rivals.Count);
            Assert.AreEqual(28000, e.tiers[4].expandCost);
        }

        [Test]
        public void NewGameStartsWithTwoFullShelves()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(1));
            Assert.AreEqual(2, s.Shelves.Count);
            Assert.AreEqual(E.startingCash, s.Cash);
            Assert.IsTrue(s.Shelves.TrueForAll(x => x.Stock == x.MaxStock));
        }

        [Test]
        public void CustomersArriveQueueAndPayWhenScanned()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(2));
            for (int i = 0; i < 300 && s.Queue.Count == 0; i++) s.Tick(0.1f);
            Assert.Greater(s.Queue.Count, 0, "a shopper should reach the line within 30 s");
            for (int i = 0; i < 50; i++) s.Tick(0.1f); // let them settle into the queue
            double before = s.Cash;
            Assert.IsTrue(s.ManualScan());
            Assert.Greater(s.Cash, before);
            Assert.AreEqual(1, s.Served);
            Assert.Greater(s.Combo, 1f);
        }

        [Test]
        public void UnservedShoppersWalkOutAndCostReputation()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(3));
            for (int i = 0; i < 1200; i++) s.Tick(0.1f); // 2 minutes, nobody at the till
            Assert.Greater(s.Stats.Walkouts, 0);
            Assert.Less(s.Rep, E.startingRep);
        }

        [Test]
        public void CashierScansTheLineAutomatically()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(4));
            s.Cash = 1000;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Cashier));
            for (int i = 0; i < 1200; i++) s.Tick(0.1f);
            Assert.Greater(s.Served, 5);
        }

        [Test]
        public void StockerRefillsLowShelves()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(5));
            s.Cash = 5000;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Stocker));
            s.Shelves[0].Stock = 0;
            for (int i = 0; i < 100; i++) s.Tick(0.1f);
            Assert.Greater(s.Shelves[0].Stock, 0);
        }

        [Test]
        public void CostsFollowTheirCurves()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(6));
            Assert.AreEqual(55, s.AddShelfCost);
            Assert.AreEqual(220, s.UpgradeCost(UpgradeId.Cashier));
            Assert.AreEqual(750, s.ExpandCost);
            s.Cash = 100000;
            s.TryBuyUpgrade(UpgradeId.Cashier);
            Assert.AreEqual((int)Math.Round(220 * 3.2), s.UpgradeCost(UpgradeId.Cashier));
        }

        [Test]
        public void ExpandingIsCappedAtTheLastTier()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(7));
            s.Cash = 1e9;
            for (int i = 0; i < 10; i++) s.TryExpand();
            Assert.AreEqual(5, s.Tier);
            Assert.IsFalse(s.TryExpand());
        }

        [Test]
        public void SaveRoundTripKeepsProgress()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(8));
            s.Cash = 50000;
            s.TryExpand(); s.TryAddShelf(); s.TryBuyUpgrade(UpgradeId.Stocker); s.TryBuyUpgrade(UpgradeId.Premium);
            s.TryBuyout(E.rivals[0]);
            var data = SaveData.From(s, DateTime.UtcNow);
            var r = data.Restore(E);
            Assert.AreEqual(s.Cash, r.Cash);
            Assert.AreEqual(s.Tier, r.Tier);
            Assert.AreEqual(s.Shelves.Count, r.Shelves.Count);
            Assert.AreEqual(1, r.Stockers.Count);
            Assert.AreEqual(1, r.Upg[UpgradeId.Premium]);
            Assert.IsTrue(r.Owns(E.rivals[0]));
        }

        [Test]
        public void OldOrPartialSaveWithMissingArraysRestoresStarterShelves()
        {
            var data = new SaveData { upgrades = null, shelfStocks = null, ownedRivalIds = null, ownedRivalLevels = null, rep = 150 };
            var s = data.Restore(E);
            Assert.AreEqual(2, s.Shelves.Count);
            Assert.AreEqual(100, s.Rep);
            Assert.AreEqual(0, s.Stockers.Count);
        }

        [Test]
        public void SaveRestoreRejectsUnknownRivalsAndClampsLevels()
        {
            var data = new SaveData { ownedRivalIds = new[] { E.rivals[0].id, "removed" }, ownedRivalLevels = new[] { 999, 3 } };
            var s = data.Restore(E);
            Assert.AreEqual(1, s.OwnedRivals.Count);
            Assert.AreEqual(E.rivalMaxLevel, s.OwnedRivals[E.rivals[0].id]);
        }

        [Test]
        public void ManualScanRejectsCustomerOutsideQueue()
        {
            var s = StoreSimulation.NewGame(E);
            var fake = new Customer { Phase = CustomerPhase.Queued, BagValue = 999 };
            Assert.IsFalse(s.ManualScan(fake));
            Assert.AreEqual(E.startingCash, s.Cash);
        }

        [Test]
        public void InvalidOfflineDurationDoesNotCreateEarnings()
        {
            var s = StoreSimulation.NewGame(E);
            Assert.AreEqual(0, s.ComputeOffline(double.NaN).Total);
            Assert.AreEqual(0, s.ComputeOffline(-3600).Total);
        }

        [Test]
        public void OfflineEarningsNeedACashierAndAreCapped()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(9));
            Assert.AreEqual(0, s.ComputeOffline(3600).Total);
            s.Cash = 10000;
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.TryBuyUpgrade(UpgradeId.Stocker);
            var twoHours = s.ComputeOffline(E.maxOfflineMins * 60 + 3600).Total; // just past the offline cap
            var tenHours = s.ComputeOffline(10 * 3600).Total;
            Assert.Greater(twoHours, 0);
            Assert.AreEqual(twoHours, tenHours, "offline time is capped at maxOfflineMins");
        }

        [Test]
        public void RestockAllFillsEmptiestShelvesFirstWhenCashIsShort()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(21));
            s.Shelves[0].Stock = 0;
            s.Shelves[1].Stock = s.Shelves[1].MaxStock - 1;
            int unit0 = s.Shelves[0].Product.unitCost;
            s.Cash = unit0 * 2;                       // enough for two units, not the whole store
            Assert.IsTrue(s.CanRestockAny);
            Assert.IsTrue(s.TryRestockAll(), "a short wallet still restocks what it can");
            Assert.AreEqual(2, s.Shelves[0].Stock, "the empty shelf is served first");
            Assert.Less(s.Cash, unit0);
            s.Cash = 0;
            Assert.IsFalse(s.CanRestockAny);
            Assert.IsFalse(s.TryRestockAll());
        }

        [Test]
        public void EmptyInsolventStoreCanRecoverButCannotStockpileFreeSamples()
        {
            var s = StoreSimulation.NewGame(E);
            foreach (var shelf in s.Shelves) shelf.Stock = 0;
            s.Cash = 0;
            Assert.IsTrue(s.CanEmergencyRestock);
            Assert.IsTrue(s.CanRestockAny);
            Assert.IsTrue(s.TryRestockAll());
            Assert.AreEqual(1, s.Shelves.Sum(x => x.Stock));
            Assert.IsFalse(s.CanEmergencyRestock);
            Assert.IsFalse(s.TryRestockAll());
            Assert.AreEqual(0, s.Cash);
        }

        [Test]
        public void OfflineAutomationCannotSellStockItCannotAfford()
        {
            var s = StoreSimulation.NewGame(E);
            s.Cash = 10000;
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.TryBuyUpgrade(UpgradeId.Stocker);
            foreach (var shelf in s.Shelves) shelf.Stock = 0;
            s.Cash = 0;
            Assert.AreEqual(0, s.ComputeOffline(3600).StoreProfit);
        }

        [Test]
        public void ShortOfflineTripWithoutStockerOnlySellsSomeStock()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(22));
            s.Cash = 10000;
            s.TryBuyUpgrade(UpgradeId.Cashier);
            int before = s.Shelves.Sum(x => x.Stock);
            var r = s.ComputeOffline(75);
            Assert.IsTrue(r.EmptiesShelves);
            Assert.IsFalse(r.ShelvesRanDry, "75 seconds can't sell the whole store");
            s.CollectOffline(r);
            int after = s.Shelves.Sum(x => x.Stock);
            Assert.Less(after, before);
            Assert.Greater(after, 0, "a short trip leaves stock on the shelves");

            var longTrip = s.ComputeOffline(4 * 3600);
            Assert.IsTrue(longTrip.ShelvesRanDry);
            s.CollectOffline(longTrip);
            Assert.AreEqual(0, s.Shelves.Sum(x => x.Stock));
        }

        [Test]
        public void OwnedRivalsPayPassiveIncome()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(10));
            s.Cash = 5000;
            Assert.IsTrue(s.TryBuyout(E.rivals[0]));
            double before = s.Earned;
            for (int i = 0; i < 600; i++) s.Tick(0.1f);
            Assert.GreaterOrEqual(s.Earned - before, 250, "Voltage pays $260/min at level 1");
        }

        [Test]
        public void FranchiseResetsStoreButKeepsPrestige()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(11));
            s.Tier = 5; s.GoalIdx = E.goals.Count; s.OwnedRivals["voltage"] = 2;
            var f = s.OpenFranchise();
            Assert.NotNull(f);
            Assert.AreEqual(1, f.Franchises);
            Assert.AreEqual(1, f.Tier);
            Assert.AreEqual(E.startingCash + E.franchise.cashBonus, f.Cash);
            Assert.AreEqual(2, f.OwnedRivals["voltage"]);
            Assert.AreEqual((int)Math.Round(9 * 1.25), f.PriceOf(E.products[0]));
        }

        [Test]
        public void RoutesNeverCutThroughShelfRows()
        {
            var route = StoreLayout.BuildRoute(new Vec2(-3.6f, 5f), new Vec2(2.4f, -4.7f));
            foreach (var p in route)
            {
                bool onLane = Array.IndexOf(StoreLayout.Lanes, p.x) >= 0;
                bool inCorridorOrFront = p.z >= StoreLayout.FrontZ - 0.01f || Math.Abs(p.z - (-4.7f)) < 0.01f;
                Assert.IsTrue(onLane || inCorridorOrFront, $"waypoint {p} is inside a shelf row");
            }
        }
    }
}
