using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-W2: warehouse tiers (upgradeable stockroom, legacy migration at the
    /// old 96 capacity, top-tier delivery speed) and money trends (one-shift period
    /// buckets on the ONE ledger, delta direction/goodness semantics).
    /// Philosophy (Mark): punishments minimum, rewards high — upgrades are never
    /// blocked by committed cash, and no existing player loses warehouse space.</summary>
    public class W2Tests
    {
        static Economy E => EconomyDefaults.Create();

        // ---------------------------------------------------------- warehouse tiers

        [Test]
        public void TierCapacitiesAndCostsMatchTheW2Ladder()
        {
            Assert.AreEqual(24, WarehouseState.CapacityFor(1));
            Assert.AreEqual(48, WarehouseState.CapacityFor(2));
            Assert.AreEqual(96, WarehouseState.CapacityFor(3));
            Assert.AreEqual(160, WarehouseState.CapacityFor(4));
            Assert.AreEqual("Stockroom", WarehouseState.NameFor(1));
            Assert.AreEqual(150, WarehouseState.UpgradeCostFrom(1), 0.001);
            Assert.AreEqual(400, WarehouseState.UpgradeCostFrom(2), 0.001);
            Assert.AreEqual(900, WarehouseState.UpgradeCostFrom(3), 0.001);
            Assert.AreEqual(0, WarehouseState.UpgradeCostFrom(4), 0.001, "no tier above the top");
            Assert.AreEqual(3, WarehouseState.LevelForCapacity(96), "the old flat capacity maps to Tier 3");
            Assert.AreEqual(1, WarehouseState.LevelForCapacity(24));
            Assert.AreEqual(4, WarehouseState.LevelForCapacity(97));
        }

        [Test]
        public void NewGameStartsAtTier1With24Units()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(301));
            Assert.AreEqual(1, s.Warehouse.Level);
            Assert.AreEqual("Stockroom", s.Warehouse.TierName);
            Assert.AreEqual(24, s.Warehouse.Capacity);
            Assert.AreEqual(24, s.Warehouse.Free);
        }

        [Test]
        public void LegacySaveWithoutWarehouseLevelRestoresAtTier3Capacity()
        {
            // A pre-W2 v4 save: warehouseLevel is absent, so JsonUtility leaves the
            // sentinel 0 — exactly what this hand-built data models.
            var data = new SaveData
            {
                version = 4,
                cash = 500, tier = 1, rep = 60,
                warehouseLevel = 0,
                warehouseLots = new WarehouseLot[0],
                operations = new OperatingLedger(),
            };
            var s = data.Restore(E);
            Assert.AreEqual(3, s.Warehouse.Level, "legacy saves keep the space they were written with");
            Assert.AreEqual(96, s.Warehouse.Capacity);
            // ...and re-saving persists the restored tier explicitly.
            var again = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(3, again.warehouseLevel);
        }

        [Test]
        public void WarehouseTierSurvivesASaveRoundTrip()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(302));
            s.Cash = 5000;
            Assert.IsTrue(s.TryUpgradeWarehouse());
            var r = SaveData.From(s, DateTime.UtcNow).Restore(E);
            Assert.AreEqual(2, r.Warehouse.Level);
            Assert.AreEqual(48, r.Warehouse.Capacity);
        }

        [Test]
        public void UpgradeChargesCashAndRaisesCapacity()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(303));
            s.Cash = 1000;
            Assert.IsTrue(s.TryUpgradeWarehouse());
            Assert.AreEqual(850, s.Cash, 0.001, "Tier 2 costs $150");
            Assert.AreEqual(2, s.Warehouse.Level);
            Assert.AreEqual(48, s.Warehouse.Capacity);
            Assert.IsTrue(s.TryUpgradeWarehouse());
            Assert.AreEqual(450, s.Cash, 0.001, "Tier 3 costs $400");
            Assert.AreEqual(96, s.Warehouse.Capacity);
            Assert.IsFalse(s.TryUpgradeWarehouse(), "Tier 4 costs $900 — not enough cash");
            s.Cash = 900;
            Assert.IsTrue(s.TryUpgradeWarehouse());
            Assert.AreEqual(160, s.Warehouse.Capacity);
            Assert.IsFalse(s.TryUpgradeWarehouse(), "already at the top tier");
        }

        [Test]
        public void UpgradeIsNeverBlockedByCommittedCashButWarns()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(304));
            s.Cash = 200;
            s.SetCashReserve(200); // the whole wallet is committed
            Assert.AreEqual(0, s.AutoSpendableCash);
            string warning = null;
            s.OnSpendWarning += w => warning = w;
            Assert.IsTrue(s.TryUpgradeWarehouse(), "a manual purchase is never blocked by the reserve");
            Assert.IsNotNull(warning, "dipping into committed cash must warn");
            Assert.AreEqual(50, s.Cash, 0.001);
            Assert.AreEqual(2, s.Warehouse.Level);
        }

        [Test]
        public void Tier1CapacityStillBlocksOverOrdering()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(305));
            s.Cash = 1e6;
            var product = s.Shelves[0].Product;
            Assert.IsTrue(s.TryOrderWarehouse(product));
            Assert.IsTrue(s.TryOrderWarehouse(product), "two batches exactly fill the 24-unit stockroom");
            Assert.AreEqual(24, s.Warehouse.Used);
            Assert.IsFalse(s.TryOrderWarehouse(product), "capacity counts incoming lots: a third batch does not fit");
        }

        [Test]
        public void TopTierDeliversNewOrdersSixtyPercentAsSlow()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(306));
            s.Cash = 1e6;
            s.Warehouse.Level = WarehouseState.MaxLevel;
            var product = s.Shelves[0].Product;
            Assert.IsTrue(s.TryOrderWarehouse(product));
            float eta = s.Warehouse.NextArrival(product.id);
            Assert.AreEqual(WarehouseState.DeliverySeconds(SupplierKind.Standard) * WarehouseState.TopTierDeliveryMult, eta, 0.01f,
                "a Standard 12 s delivery lands in 7.2 s at Tier 4");
            // A lower tier pays full delivery time.
            var s2 = StoreSimulation.NewGameClassic(E, new SystemRandom(307));
            s2.Cash = 1e6;
            var product2 = s2.Shelves[0].Product; // each sim owns its Economy instance: use its own product
            Assert.IsTrue(s2.TryOrderWarehouse(product2));
            Assert.AreEqual(WarehouseState.DeliverySeconds(SupplierKind.Standard), s2.Warehouse.NextArrival(product2.id), 0.01f);
        }

        // ---------------------------------------------------------- money trends

        [Test]
        public void BucketRecordsRevenueCostsProfitAndClosingCashInCents()
        {
            var o = new OperatingLedger();
            o.RecordSale(200, 80);        // revenue +200, COGS 80
            o.RecordTownIncome(50);       // revenue +50
            o.RecordPurchase(30);         // stock purchases 30
            o.Wages = 20;                 // expense incurred, whether paid or not
            o.RecordPayment(20);          // bills paid 20
            // One shift = 8 billable hours = 16 real minutes at 30 business-min/real-min.
            o.AdvancePeriod(960, 1234.56);
            Assert.AreEqual(1, o.Periods.Length);
            var b = o.Periods[0];
            Assert.AreEqual(250, b.Revenue, 0.001, "sales + Town income");
            Assert.AreEqual(100, b.Costs, 0.001, "COGS + accrued wages; inventory is not deducted twice");
            Assert.AreEqual(150, b.Profit, 0.001, "revenue - costs");
            Assert.AreEqual(1234.56, b.ClosingCash, 0.001);
            // The next period starts from a clean baseline.
            Assert.AreEqual(0, o.CurrentRevenue, 0.001);
            Assert.AreEqual(0, o.CurrentCosts, 0.001);
            o.RecordSale(10, 4);
            var cur = o.CurrentPeriod(1240);
            Assert.AreEqual(10, cur.Revenue, 0.001);
            Assert.AreEqual(4, cur.Costs, 0.001);
            Assert.AreEqual(6, cur.Profit, 0.001);
        }

        [Test]
        public void PartialShiftDoesNotCloseABucket()
        {
            var o = new OperatingLedger();
            o.RecordSale(100, 40);
            o.AdvancePeriod(480, 500); // half a shift
            Assert.AreEqual(0, o.Periods.Length);
            Assert.AreEqual(100, o.CurrentRevenue, 0.001);
            o.AdvancePeriod(480, 550); // the second half closes it
            Assert.AreEqual(1, o.Periods.Length);
            Assert.AreEqual(550, o.Periods[0].ClosingCash, 0.001);
        }

        [Test]
        public void OnlyTheLastSevenClosedPeriodsAreKept()
        {
            var o = new OperatingLedger();
            for (int i = 0; i < 9; i++) { o.RecordSale(10 + i, 0); o.AdvancePeriod(960, 100 + i); }
            Assert.AreEqual(OperatingLedger.MaxClosedPeriods, o.Periods.Length);
            Assert.AreEqual(7, o.Periods.Length);
            Assert.AreEqual(12, o.Periods[0].Revenue, 0.001, "the two oldest buckets rolled off");
            Assert.AreSame(o.Periods[o.Periods.Length - 1], o.PreviousPeriod);
        }

        [Test]
        public void PeriodHistorySurvivesTheLedgerCopyUsedForSaving()
        {
            var o = new OperatingLedger();
            o.RecordSale(90, 30);
            o.AdvancePeriod(960, 777);
            var copy = o.Copy();
            Assert.AreEqual(1, copy.Periods.Length);
            Assert.AreEqual(90, copy.Periods[0].Revenue, 0.001);
            Assert.AreEqual(60, copy.Periods[0].Profit, 0.001);
            Assert.AreEqual(777, copy.Periods[0].ClosingCash, 0.001);
        }

        [Test]
        public void OpenStoreTickingClosesAShiftBucket()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(308));
            s.Cash = 100000;
            for (int i = 0; i < 9600; i++) s.Tick(0.1f); // 960 s = one full shift
            Assert.AreEqual(1, s.Operations.Periods.Length, "one shift of open-store flagship time closes exactly one bucket");
            Assert.AreEqual(s.Operations.Periods[0].ClosingCash, s.Cash, 0.001, "the bucket closed on the till at shift end (no spend after the close in the same tick)");
        }

        // ---------------------------------------------------------- delta semantics

        [Test]
        public void DeltaGoodnessFollowsTheMoney()
        {
            // Revenue / profit / cash: up is good, down is bad.
            Assert.AreEqual(1, LedgerTrends.Goodness(120, 100, false));
            Assert.AreEqual(-1, LedgerTrends.Goodness(80, 100, false));
            // Costs: DOWN is good, up is bad.
            Assert.AreEqual(1, LedgerTrends.Goodness(80, 100, true), "costs falling is good for the business");
            Assert.AreEqual(-1, LedgerTrends.Goodness(120, 100, true));
            // Unchanged is neutral either way.
            Assert.AreEqual(0, LedgerTrends.Goodness(100, 100, false));
            Assert.AreEqual(0, LedgerTrends.Goodness(100, 100, true));
        }

        [Test]
        public void DeltaArrowsMatchTheChange()
        {
            Assert.AreEqual("▲", LedgerTrends.Arrow(101, 100));
            Assert.AreEqual("▼", LedgerTrends.Arrow(99, 100));
            Assert.AreEqual("—", LedgerTrends.Arrow(100, 100));
        }
    }
}
