using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-U04: the consolidated ledger, supplier quotes and shared warehouse.</summary>
    public class FinanceTests
    {
        static Economy E => EconomyDefaults.Create();

        static bool IsWholeCents(double v) => Math.Abs(v - StoreSimulation.RoundMoney(v)) < 1e-9;

        [Test]
        public void LedgerAccruesBillsInWholeCentsAtThePublishedRates()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(41));
            s.Cash = 100000;
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.TryBuyUpgrade(UpgradeId.Stocker);
            // One real minute of open-store time = 30 business minutes = half a billable hour.
            for (int i = 0; i < 600; i++) s.Tick(0.1f);
            var o = s.Operations;
            Assert.AreEqual(0.5 * OperatingLedger.CashierHourly + 0.5 * OperatingLedger.StockerHourly, o.Wages, 0.011, "one cashier + one stocker for half a billable hour");
            Assert.AreEqual(0.5 * OperatingLedger.RentRate(1), o.Rent, 0.011);
            Assert.AreEqual(0.5 * OperatingLedger.UtilityRate(1), o.Utilities, 0.011);
            Assert.IsTrue(IsWholeCents(o.Wages) && IsWholeCents(o.Rent) && IsWholeCents(o.Utilities) && IsWholeCents(o.BillsPaid), "ledger money is always whole cents");
            Assert.AreEqual(0, o.Due, 0.011, "a rich store pays its bills as they accrue");
            Assert.Greater(o.BillsPaid, 0);
            Assert.AreEqual(o.Wages + o.Rent + o.Utilities, o.BillsPaid, 0.011, "every accrued cent was paid from the till");
        }

        [Test]
        public void BillPaymentKeepsTheRecoveryFloatAndLeavesTheRestDue()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(42));
            s.Cash = 100000;
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.StoreOpen = false; // stop further accrual while we stage the wallet
            s.Operations.Wages = 100; // a staged unpaid bill
            s.Cash = 50;
            for (int i = 0; i < 10; i++) s.Tick(0.1f);
            Assert.AreEqual(OperatingLedger.RecoveryFloat, s.Cash, 0.001, "auto-payment never drains the last $10");
            Assert.AreEqual(60, s.Operations.Due, 0.001, "the unpaid remainder stays on the books, not forgiven");
        }

        [Test]
        public void CommittedCashGatesAutomaticRestockButNeverManualRestock()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(43));
            s.Cash = 2000;
            s.SetCashReserve(5000); // the whole wallet is spoken for
            Assert.AreEqual(0, s.AutoSpendableCash);
            s.Shelves[0].Stock = 0;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Stocker)); // manual purchase: allowed despite the reserve
            for (int i = 0; i < 200; i++) s.Tick(0.1f);
            Assert.AreEqual(0, s.Shelves[0].Stock, "the stocker must not spend committed cash");
            int got = s.RestockShelf(s.Shelves[0]); // the player's own tap: allowed
            Assert.Greater(got, 0, "manual restock is never blocked by the reserve");
            Assert.Greater(s.Shelves[0].Stock, 0);
        }

        [Test]
        public void ManualPurchaseWarnsWhenItDipsIntoTheReserveButStillGoesThrough()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(44));
            s.Cash = 300;
            s.SetCashReserve(300);
            string warning = null;
            s.OnSpendWarning += w => warning = w;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Cashier), "the purchase itself is allowed");
            Assert.IsNotNull(warning, "spending the cushion must say so");
            Assert.AreEqual(1, s.Upg[UpgradeId.Cashier]);
        }

        [Test]
        public void SupplierQuotesCompareWholeInvoices()
        {
            var standard = SupplierQuotes.Best(120, 12, false);
            Assert.AreEqual(SupplierKind.Standard, standard.Supplier);
            Assert.AreEqual(120, standard.Total);
            var compared = SupplierQuotes.Best(120, 12, true);
            Assert.AreEqual(SupplierKind.Bulk, compared.Supplier, "12 units at $120 list: Bulk (12% off + $4.50) beats Regional (5% off + $2)");
            Assert.AreEqual(110.10, compared.Total, 0.001);
            var small = SupplierQuotes.Best(20, 2, true);
            Assert.AreEqual(SupplierKind.Standard, small.Supplier, "freight makes the discount suppliers lose on a tiny order");
            var affordable = SupplierQuotes.Affordable(10, 12, 115, true);
            Assert.AreEqual(12, affordable.Units, "the bulk invoice fits a $115 budget even though list price is $120");
            Assert.AreEqual(0, SupplierQuotes.Affordable(10, 12, 5, true).Units, "nothing affordable, no order");
        }

        [Test]
        public void RestockWithComparisonPaysTheInvoiceAndBasesStockOnIt()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(45));
            s.CompareSuppliers = true;
            var shelf = s.Shelves[0];
            shelf.Stock = 0; shelf.StockCost = 0;
            shelf.MaxStock = 20; // a deep shelf: the bulk minimum is in play
            s.Cash = 10000;
            double before = s.Cash;
            int got = s.RestockShelf(shelf);
            var expected = SupplierQuotes.Best(20.0 * shelf.Product.unitCost, 20, true);
            Assert.AreEqual(20, got);
            Assert.AreEqual(expected.Total, before - s.Cash, 0.001, "the till paid the winning invoice, not list price");
            Assert.AreEqual(expected.Total, shelf.StockCost, 0.001, "the shelf's cost basis is the invoice actually paid");
            Assert.AreEqual(expected.Total, s.Operations.StockPurchases, 0.001);
            Assert.Less(expected.Total, 20.0 * shelf.Product.unitCost, "comparison saved money on a bulk-size restock");
        }

        [Test]
        public void WarehouseOrderArrivesAndRestockDrawsItBeforeBuying()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(46));
            s.Cash = 10000;
            var product = s.Shelves[0].Product;
            Assert.IsTrue(s.TryOrderWarehouse(product));
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Incoming(product.id));
            Assert.AreEqual(0, s.Warehouse.Ready(product.id), "nothing is usable before the delivery lands");
            double paid = s.Operations.StockPurchases;
            Assert.Greater(paid, 0);
            for (int i = 0; i < 200; i++) s.Tick(0.1f); // Standard delivery: 12 s
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready(product.id), "the batch arrived");
            s.Shelves[0].Stock = 0; s.Shelves[0].StockCost = 0;
            double cashBefore = s.Cash;
            int got = s.RestockShelf(s.Shelves[0]);
            Assert.Greater(got, 0);
            Assert.AreEqual(cashBefore, s.Cash, 0.001, "warehouse transfers never charge the till twice");
            Assert.AreEqual(paid, s.Operations.StockPurchases, 0.001, "and never record a second purchase");
            Assert.AreEqual(Shelf.CostForUnits(paid, WarehouseState.BatchSize, got), s.Shelves[0].StockCost, 0.001, "the goods keep the cost they were ordered at");
            Assert.AreEqual(WarehouseState.BatchSize - got, s.Warehouse.Ready(product.id), "the rest of the batch stays in the warehouse");
        }

        [Test]
        public void WarehouseCapacityCountsIncomingLots()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(47));
            s.Cash = 1e6;
            var product = s.Shelves[0].Product;
            // RB-W2 explained change: NEW games start at warehouse Tier 1 (24 units), so
            // this test first upgrades to Tier 3 — the tier whose capacity is the old
            // flat 96 this test was written against. The capacity-counts-incoming
            // behaviour under test is unchanged.
            Assert.IsTrue(s.TryUpgradeWarehouse());
            Assert.IsTrue(s.TryUpgradeWarehouse());
            Assert.AreEqual(96, s.Warehouse.Capacity);
            int batches = s.Warehouse.Capacity / WarehouseState.BatchSize;
            for (int i = 0; i < batches; i++) Assert.IsTrue(s.TryOrderWarehouse(product), $"batch {i + 1} fits");
            Assert.AreEqual(s.Warehouse.Capacity, s.Warehouse.Used);
            Assert.IsFalse(s.TryOrderWarehouse(product), "a full warehouse (including incoming) refuses more");
        }

        [Test]
        public void WarehouseOrdersRespectTheReserve()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(48));
            s.Cash = 100;
            s.SetCashReserve(100);
            Assert.IsFalse(s.TryOrderWarehouse(s.Shelves[0].Product), "advance orders are discretionary: the cushion is protected");
            Assert.AreEqual(0, s.Warehouse.Used);
        }

        [Test]
        public void V3SaveMigratesToV4WithEmptyFinanceAndUntouchedProgress()
        {
            Assert.AreEqual(5, SaveData.CurrentVersion);
            var data = new SaveData
            {
                version = 3,
                cash = 777, tier = 2, rep = 80,
                upgrades = null, shelfStocks = null, ownedRivalIds = null, ownedRivalLevels = null,
            };
            var s = data.Restore(E);
            Assert.AreEqual(777, s.Cash);
            Assert.AreEqual(2, s.Tier);
            Assert.IsNotNull(s.Operations);
            Assert.AreEqual(0, s.Operations.Sales);
            Assert.AreEqual(0, s.Operations.Due);
            Assert.AreEqual(0, s.Warehouse.Used);
            Assert.IsFalse(s.CompareSuppliers);
            Assert.AreEqual(777, s.AutoSpendableCash, 0.001, "a migrated game owes nothing and reserved nothing");
            // ...and the migrated game re-saves as v4 without complaint.
            var again = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(SaveData.CurrentVersion, again.version);
            Assert.IsNotNull(again.operations);
        }

        [Test]
        public void FinanceStateSurvivesASaveRoundTrip()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(49));
            s.Cash = 5000;
            s.CompareSuppliers = true;
            s.SetCashReserve(100);
            s.Operations.RecordSale(500, 200);
            s.Operations.RecordTownIncome(42);
            Assert.IsTrue(s.TryOrderWarehouse(s.Shelves[0].Product));
            s.Shelves[0].StockCost = 123.45;
            var data = SaveData.From(s, DateTime.UtcNow);
            var r = data.Restore(E);
            Assert.IsTrue(r.CompareSuppliers);
            Assert.AreEqual(100, r.Operations.Reserve);
            Assert.AreEqual(500, r.Operations.Sales);
            Assert.AreEqual(200, r.Operations.CostOfGoodsSold);
            Assert.AreEqual(42, r.Operations.TownIncome);
            Assert.AreEqual(WarehouseState.BatchSize, r.Warehouse.Used);
            Assert.AreEqual(123.45, r.Shelves[0].StockCost, 0.001);
            Assert.AreEqual(s.Cash, r.Cash, 0.001);
        }

        [Test]
        public void CheckoutBooksTheSaleAndItsRealCost()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(50));
            s.Shelves[0].StockCost = 40; // staged: the full shelf cost $40 to fill
            for (int i = 0; i < 300 && s.Queue.Count == 0; i++) s.Tick(0.1f);
            Assert.Greater(s.Queue.Count, 0);
            for (int i = 0; i < 50; i++) s.Tick(0.1f);
            Assert.IsTrue(s.ManualScan());
            Assert.Greater(s.Operations.Sales, 0, "the sale is on the books");
            Assert.Greater(s.Operations.CostOfGoodsSold, 0, "at the cost the goods actually carried");
            Assert.Less(s.Operations.CostOfGoodsSold, 40);
            Assert.AreEqual(s.Operations.Sales - s.Operations.CostOfGoodsSold, s.Operations.GrossProfit, 0.001);
        }
    }
}
