using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.7 (workstream 5, #10) — the playable-Baron carry loop's conservation
    /// invariants. The accounting contract (see BaronCarry): the box is a CLAIM
    /// on ready warehouse goods. Pick-up and drop move no goods and no cash;
    /// stocking moves goods warehouse → shelf through the warehouse's own
    /// transfer internals, so the physical total for a product —
    /// Warehouse.Ready + Σ shelf Stock — is constant across the WHOLE loop,
    /// the claim never exceeds ready goods or box capacity, a stock never
    /// exceeds the claim or the shelf's space, and the loop never buys
    /// (cash and the ledger's purchase total are untouched throughout, unlike
    /// TryRestockShelf whose cash fallback is deliberately not used here).
    /// Because goods only ever move at the stock moment, a save taken
    /// mid-carry (which snapshots warehouse + shelves only) loses nothing.
    /// </summary>
    public class BaronCarryTests
    {
        static Economy E => EconomyDefaults.Create();

        /// <summary>A classic game with one batch of the first shelf's product
        /// delivered and ready in the warehouse, and that shelf emptied.</summary>
        static (StoreSimulation s, Shelf shelf, ProductDef product) StockedWarehouse(int seed = 61)
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(seed));
            s.Cash = 10000;
            var shelf = s.Shelves[0];
            var product = shelf.Product;
            Assert.IsTrue(s.TryOrderWarehouse(product), "batch order placed");
            for (int i = 0; i < 200; i++) s.Tick(0.1f); // Standard delivery: 12 s
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready(product.id), "batch arrived");
            shelf.Stock = 0; shelf.StockCost = 0;
            return (s, shelf, product);
        }

        static int PhysicalTotal(StoreSimulation s, string productId)
        {
            int total = s.Warehouse.Ready(productId);
            foreach (var sh in s.Shelves) if (sh.Product != null && sh.Product.id == productId) total += sh.Stock;
            return total;
        }

        [Test]
        public void ClaimAndDropMoveNoGoodsAndNoCash()
        {
            var (s, shelf, product) = StockedWarehouse();
            int totalBefore = PhysicalTotal(s, product.id);
            double cashBefore = s.Cash, purchasesBefore = s.Operations.StockPurchases;
            var carry = new BaronCarry();

            int claimed = s.BaronClaimBox(carry, product);
            Assert.AreEqual(WarehouseState.BatchSize, claimed, "one box = one batch");
            Assert.IsTrue(carry.Carrying);
            Assert.AreEqual(totalBefore, PhysicalTotal(s, product.id), "claiming moves no goods");
            Assert.AreEqual(cashBefore, s.Cash, 0.001, "claiming spends nothing");

            s.BaronDropBox(carry);
            Assert.IsFalse(carry.Carrying);
            Assert.AreEqual(0, carry.Units);
            Assert.AreEqual(totalBefore, PhysicalTotal(s, product.id), "dropping moves no goods — nothing can vanish mid-carry");
            Assert.AreEqual(cashBefore, s.Cash, 0.001);
            Assert.AreEqual(purchasesBefore, s.Operations.StockPurchases, 0.001, "the Baron loop never records a purchase");
        }

        [Test]
        public void StockMovesGoodsWarehouseToShelfConservingTotals()
        {
            var (s, shelf, product) = StockedWarehouse();
            var carry = new BaronCarry();
            Assert.Greater(s.BaronClaimBox(carry, product), 0);
            int totalBefore = PhysicalTotal(s, product.id);
            double cashBefore = s.Cash;
            int restockEvents = 0, restockUnits = 0;
            s.OnRestock += (sh, units, cost) => { restockEvents++; restockUnits = units; };

            int stocked = s.BaronStockBox(carry, shelf);
            Assert.AreEqual(shelf.MaxStock, stocked, "the emptied shelf fills to its cap (6 < one 12-unit box)");
            Assert.AreEqual(stocked, shelf.Stock, "shelf gained exactly the stocked units");
            Assert.AreEqual(WarehouseState.BatchSize - stocked, s.Warehouse.Ready(product.id), "warehouse lost exactly the stocked units");
            Assert.AreEqual(totalBefore, PhysicalTotal(s, product.id), "goods were moved, never created");
            Assert.AreEqual(cashBefore, s.Cash, 0.001, "stocking a carried box never charges the till");
            Assert.Greater(shelf.StockCost, 0, "the stock keeps its real invoice cost from the warehouse lots");
            Assert.AreEqual(WarehouseState.BatchSize - stocked, carry.Units, "the rest of the box stays in his hands");
            Assert.AreEqual(1, restockEvents, "OnRestock fired once — juice/FTUE ride the same event as any restock");
            Assert.AreEqual(stocked, restockUnits);
        }

        [Test]
        public void StockIsLimitedByShelfSpaceAndShrinksTheClaim()
        {
            var (s, shelf, product) = StockedWarehouse();
            shelf.Stock = shelf.MaxStock - 3; // only 3 units of room
            var carry = new BaronCarry();
            Assert.AreEqual(WarehouseState.BatchSize, s.BaronClaimBox(carry, product));
            int totalBefore = PhysicalTotal(s, product.id);

            int stocked = s.BaronStockBox(carry, shelf);
            Assert.AreEqual(3, stocked, "only the shelf's space is stocked");
            Assert.AreEqual(shelf.MaxStock, shelf.Stock);
            Assert.AreEqual(WarehouseState.BatchSize - 3, carry.Units, "the rest of the box stays claimed");
            Assert.AreEqual(totalBefore, PhysicalTotal(s, product.id), "totals conserved on a partial stock");
        }

        [Test]
        public void StockRefusesWrongUnplacedAndFullShelves()
        {
            var (s, shelf, product) = StockedWarehouse();
            var carry = new BaronCarry();
            Assert.Greater(s.BaronClaimBox(carry, product), 0);
            int totalBefore = PhysicalTotal(s, product.id);

            Shelf other = null;
            foreach (var sh in s.Shelves) if (sh != shelf && sh.Product != null && sh.Product.id != product.id) other = sh;
            if (other != null)
                Assert.AreEqual(0, s.BaronStockBox(carry, other), "a box only stocks the shelf that sells its product");

            shelf.Stock = shelf.MaxStock;
            Assert.AreEqual(0, s.BaronStockBox(carry, shelf), "a full shelf takes nothing");
            shelf.Stock = 0;
            shelf.Placed = false;
            Assert.AreEqual(0, s.BaronStockBox(carry, shelf), "a tray shelf takes nothing");
            shelf.Placed = true;

            Assert.AreEqual(totalBefore, PhysicalTotal(s, product.id), "refusals move nothing");
            Assert.AreEqual(WarehouseState.BatchSize, carry.Units, "and the claim survives them intact");
        }

        [Test]
        public void ClaimNeedsAPlacedShelfAndReadyGoods()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(62));
            var carry = new BaronCarry();
            var unstocked = s.E.products.Find(p => s.Shelves.TrueForAll(sh => sh.Product != p));
            Assert.IsNotNull(unstocked);
            Assert.AreEqual(0, s.BaronClaimBox(carry, unstocked), "no placed shelf sells it — nowhere to carry it to");

            var product = s.Shelves[0].Product;
            Assert.AreEqual(0, s.Warehouse.Ready(product.id), "nothing ordered yet");
            Assert.AreEqual(0, s.BaronClaimBox(carry, product), "no ready goods — no box");
            Assert.IsFalse(carry.Carrying);
        }

        [Test]
        public void DefaultBoxIsTheEmptiestShelfsProduct()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(63));
            s.Cash = 100000;
            // Order a batch of every stocked product and let them all arrive.
            var products = new System.Collections.Generic.List<ProductDef>();
            foreach (var sh in s.Shelves) if (sh.Product != null && !products.Contains(sh.Product)) products.Add(sh.Product);
            Assert.Greater(products.Count, 1, "classic game stocks several products");
            foreach (var p in products) Assert.IsTrue(s.TryOrderWarehouse(p), "ordered " + p.id);
            for (int i = 0; i < 200; i++) s.Tick(0.1f);
            foreach (var p in products) Assert.Greater(s.Warehouse.Ready(p.id), 0, p.id + " ready");

            // Make exactly one shelf the emptiest: the last product's shelf at 0,
            // every other shelf full.
            Shelf emptiest = null;
            foreach (var sh in s.Shelves)
            {
                if (sh.Product == products[products.Count - 1] && emptiest == null) { emptiest = sh; sh.Stock = 0; }
                else if (sh.Product != null) sh.Stock = sh.MaxStock;
            }
            Assert.IsNotNull(emptiest);
            Assert.AreSame(products[products.Count - 1], s.BaronDefaultCarryProduct(),
                "the default box is the emptiest shelf's product");
            var carryable = s.BaronCarryProducts();
            foreach (var p in products) Assert.Contains(p, carryable, "every stocked+ready product is pickable");
        }

        // ------------------------------------------------- POLISH #1 (D2): the claim is not a reservation
        [Test]
        public void StockerDrainShrinksClaimAndBaronStocksOnlyWhatIsLeft()
        {
            // (a) The race Review #1 found: the Baron claims a full box, then
            // staff automation (the same TryRestockShelf path a stocker's
            // restock runs) takes part of the claimed product first. The claim
            // must shrink to the real remainder — the Baron stocks exactly
            // what is left, never the phantom full box.
            var (s, shelf, product) = StockedWarehouse();
            var carry = new BaronCarry();
            Assert.AreEqual(WarehouseState.BatchSize, s.BaronClaimBox(carry, product));

            // Staff get there first: the shelf is restocked from the warehouse.
            var staff = s.TryRestockShelf(shelf, out _);
            Assert.IsTrue(staff.Success, "staff restock runs underneath the Baron loop");
            Assert.AreEqual(WarehouseState.BatchSize - shelf.MaxStock, s.Warehouse.Ready(product.id),
                "the warehouse lost the staff-filled units");
            Assert.AreEqual(WarehouseState.BatchSize, carry.Units,
                "the claim itself is untouched until it is revalidated — it is not a reservation");

            // The shelf sells out; the Baron arrives to stock his box.
            shelf.Stock = 0; shelf.StockCost = 0;
            int totalBefore = PhysicalTotal(s, product.id);
            double cashBefore = s.Cash;
            int stocked = s.BaronStockBox(carry, shelf);
            Assert.AreEqual(WarehouseState.BatchSize - shelf.MaxStock, stocked,
                "he stocks only the units that are actually still ready");
            Assert.AreEqual(stocked, shelf.Stock);
            Assert.AreEqual(0, s.Warehouse.Ready(product.id));
            Assert.IsFalse(carry.Carrying, "the shrunken claim was fully stocked — hands empty");
            Assert.AreEqual(totalBefore, PhysicalTotal(s, product.id), "totals conserved through the race");
            Assert.AreEqual(cashBefore, s.Cash, 0.001, "and the Baron loop still never buys");
        }

        [Test]
        public void ClaimClearsWhenStaffDrainEveryReadyUnit()
        {
            // (a, total drain): every claimed unit is taken by staff restocks
            // before the Baron stocks. Revalidation clears the claim outright —
            // no phantom ×N survives for the carry bar to display.
            var (s, shelf, product) = StockedWarehouse();
            var carry = new BaronCarry();
            Assert.AreEqual(WarehouseState.BatchSize, s.BaronClaimBox(carry, product));

            Assert.IsTrue(s.TryRestockShelf(shelf, out _).Success); // staff fill #1: ready 12 → 6
            shelf.Stock = 0; shelf.StockCost = 0;                    // it sells
            Assert.IsTrue(s.TryRestockShelf(shelf, out _).Success); // staff fill #2: ready 6 → 0
            Assert.AreEqual(0, s.Warehouse.Ready(product.id), "every claimed unit is gone");

            Assert.AreEqual(0, s.BaronRevalidateClaim(carry), "revalidation reports nothing left to claim");
            Assert.IsFalse(carry.Carrying, "the claim cleared instead of going stale");
            Assert.IsNull(carry.ProductId);
            Assert.AreEqual(0, s.BaronStockBox(carry, shelf), "and a stock attempt with empty hands stocks nothing");
        }

        [Test]
        public void TargetShelfFilledByAutomationRevalidatesButKeepsRealClaim()
        {
            // (b) The target shelf is filled by automation before the Baron
            // arrives: BaronStockBox's want <= 0 must not strand a STALE claim.
            // The claim revalidates to the goods that actually remain ready —
            // shrunk, not cleared (the goods exist; this shelf is just full).
            var (s, shelf, product) = StockedWarehouse();
            var carry = new BaronCarry();
            Assert.AreEqual(WarehouseState.BatchSize, s.BaronClaimBox(carry, product));

            Assert.IsTrue(s.TryRestockShelf(shelf, out _).Success, "automation fills the target shelf first");
            Assert.AreEqual(shelf.MaxStock, shelf.Stock);
            int readyBefore = s.Warehouse.Ready(product.id);
            Assert.Greater(readyBefore, 0, "some claimed goods are still ready");

            int stocked = s.BaronStockBox(carry, shelf);
            Assert.AreEqual(0, stocked, "a full shelf takes nothing");
            Assert.AreEqual(readyBefore, s.Warehouse.Ready(product.id), "the refused stock moved no goods");
            Assert.AreEqual(shelf.MaxStock, shelf.Stock);
            Assert.IsTrue(carry.Carrying, "the claim survives — its goods are real");
            Assert.AreEqual(readyBefore, carry.Units, "but it shrank to the real ready count, not the stale claim");
        }

        [Test]
        public void OneBoxOneProductAndCapacity()
        {
            var carry = new BaronCarry();
            Assert.AreEqual(BaronCarry.BoxCapacity, carry.Claim("bread", 999), "a claim is capped at one box");
            Assert.AreEqual(0, carry.Claim("milk", 4), "hands full — a second product is refused");
            Assert.AreEqual(BaronCarry.BoxCapacity, carry.Units);
            Assert.AreEqual(5, carry.Release(5));
            Assert.AreEqual(BaronCarry.BoxCapacity - 5, carry.Units);
            carry.Clear();
            Assert.IsFalse(carry.Carrying);
            Assert.AreEqual(4, carry.Claim("milk", 4), "empty hands can claim again");
        }
    }
}
