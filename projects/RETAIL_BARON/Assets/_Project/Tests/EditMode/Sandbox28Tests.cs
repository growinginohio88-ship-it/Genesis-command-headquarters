using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8 — the sandbox workstream: §6's variables implemented (#14), the
    /// carry-gear tiers and Helper Glove (#10 remainder), floor-tile expansion
    /// (#13), the warehouse-overflow resolution (#12) and the save migration
    /// that keeps every pre-2.8 save playing exactly as it did.
    /// </summary>
    public class Sandbox28Tests
    {
        static Economy E => EconomyDefaults.Create();

        // ------------------------------------------------------------ catalog (#14 #5/#6)
        [Test]
        public void CatalogReachesTheSandboxTargets()
        {
            var e = E;
            Assert.GreaterOrEqual(e.departments.Count, CatalogExpansion28.TargetDepartments, "16 departments");
            Assert.GreaterOrEqual(e.products.Count, CatalogExpansion28.TargetProducts, "160+ products");
            Assert.AreEqual("Frozen Foods", e.departments[7].name, "Frozen Foods keeps index 7 (append-only)");
            Assert.AreEqual("apples", e.products[0].id, "existing product indices untouched");
            // Idempotent: a second Apply changes nothing.
            int p = e.products.Count, d = e.departments.Count;
            CatalogExpansion.Apply(e);
            Assert.AreEqual(p, e.products.Count); Assert.AreEqual(d, e.departments.Count);
        }

        [Test]
        public void NewProductsKnowTheirDepartmentAndUnlockByTier()
        {
            var e = E;
            var s = new StoreSimulation(e, new SystemRandom(281));
            var toys = e.products.First(p => p.id == "x28_toyblocks");
            int dept = s.DeptIndexOfProduct(toys);
            Assert.AreEqual("Toys & Games", e.departments[dept].name);
            Assert.AreEqual(e.departments[dept].tier, 3);
            s.Tier = 1;
            Assert.IsFalse(s.CompatibleProducts(FixtureKind.OpenShelf).Contains(e.products.IndexOf(toys)),
                "tier-3 goods stay locked at tier 1");
            s.Tier = 3;
            Assert.IsTrue(s.CompatibleProducts(FixtureKind.OpenShelf).Contains(e.products.IndexOf(toys)),
                "and unlock with their department");
        }

        // ------------------------------------------------------------ sign / day / aid (#14)
        [Test]
        public void SignSizeAndStylePullMoreFootfall()
        {
            var s = new StoreSimulation(E, new SystemRandom(282));
            float plain = s.SpawnInterval;
            s.Sandbox.SignSize = 3; s.Sandbox.SignStyle = 5;
            Assert.Less(s.SpawnInterval, plain, "a bigger, grander sign shortens the spawn interval");
            Assert.AreEqual(1.21f, s.Sandbox.SignTrafficMult, 0.001f);
        }

        [Test]
        public void CarryAidBendsBasketCapacity()
        {
            var s = new StoreSimulation(E, new SystemRandom(283));
            int carts = s.BasketCapacity;
            s.Sandbox.CarryAid = 0;
            Assert.AreEqual(System.Math.Max(1, carts - 1), s.BasketCapacity, "baskets carry one less");
            s.Sandbox.CarryAid = 2;
            Assert.AreEqual(carts + 1, s.BasketCapacity, "carts AND baskets carry one more");
        }

        [Test]
        public void PromotionCutsTheRealTillPrice()
        {
            var e = E;
            var s = new StoreSimulation(e, new SystemRandom(284));
            var p = e.products[0];
            int list = s.PriceOf(p);
            s.Sandbox.SetPromo(p.id, 25);
            Assert.AreEqual((int)System.Math.Round(list * 0.75), s.PriceOf(p), "25% sticker = 25% off at the till");
            s.Sandbox.SetPromo(p.id, 0);
            Assert.AreEqual(list, s.PriceOf(p), "sticker removed, price restored");
            s.Sandbox.SetPromo(p.id, 33);
            Assert.AreEqual(0, s.Sandbox.PromoFor(p.id), "only the designed sticker steps exist");
        }

        [Test]
        public void PremiumFixtureStyleAddsCapacityAtAssignment()
        {
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(285));
            s.Cash = 100000; s.Tier = 4;
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.OpenShelf, out _));
            var shelf = s.Shelves[s.Shelves.Count - 1];
            shelf.Placed = true;
            int dept = s.DeptIndexOfProduct(e.products[4]); // cereal, Pantry & Drinks
            int capBefore = -1, capAfter = -1;
            Assert.IsTrue(s.AssignProduct(shelf, 4, out _));
            capBefore = shelf.MaxStock;
            s.Sandbox.FixtureStyle[s.DeptIndexOfProduct(e.products[5])] = 1; // pasta dept = same dept
            Assert.IsTrue(s.AssignProduct(shelf, 5, out _));
            capAfter = shelf.MaxStock;
            Assert.AreEqual(capBefore + 2, capAfter, "Premium shelves hold +2");
            Assert.AreEqual(dept, s.DeptIndexOfShelf(shelf));
        }

        // ------------------------------------------------------------ helper toggles + manager targets (#14 #11/#13)
        [Test]
        public void PlayerReservedDepartmentIsUntouchedByHelpers()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(286));
            s.Cash = 100000;
            var shelf = s.Shelves[0];
            int dept = s.DeptIndexOfShelf(shelf);
            s.Sandbox.HelperDept[dept] = false;
            Assert.IsFalse(s.Sandbox.HelperRestocksDept(dept));
            string reason;
            Assert.IsFalse(s.HelperGloveRestock(shelf, out reason), "the glove honours the reservation too");
            Assert.IsTrue(reason.Contains("I do it"));
        }

        [Test]
        public void AutoOrderTargetsGivePerDepartmentThresholds()
        {
            var sb = new SandboxSettings();
            sb.EnsureDeptArrays(4);
            sb.AutoTarget[0] = 0; sb.AutoTarget[1] = 1; sb.AutoTarget[2] = 2;
            Assert.AreEqual(0.35f, sb.AutoThresholdFor(0, 0.5f), 0.001f);
            Assert.AreEqual(0.5f, sb.AutoThresholdFor(1, 0.5f), 0.001f);
            Assert.AreEqual(0.85f, sb.AutoThresholdFor(2, 0.5f), 0.001f);
            Assert.AreEqual(0.5f, sb.AutoThresholdFor(3, 0.5f), 0.001f, "default is Plenty");
        }

        // ------------------------------------------------------------ carry gear + glove (#10)
        [Test]
        public void CarryGearTiersRaiseTheClaimCapacity()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(287));
            s.Cash = 10000; s.Warehouse.Level = 4; // room for three full boxes
            var shelf = s.Shelves[0]; var product = shelf.Product;
            Assert.IsTrue(s.TryOrderWarehouse(product));
            Assert.IsTrue(s.TryOrderWarehouse(product));
            Assert.IsTrue(s.TryOrderWarehouse(product));
            for (int i = 0; i < 200; i++) s.Tick(0.1f);
            Assert.AreEqual(36, s.Warehouse.Ready(product.id));
            shelf.Stock = 0; shelf.StockCost = 0;

            var carry = new BaronCarry();
            Assert.AreEqual(12, s.BaronClaimBox(carry, product), "hands carry one box");
            s.BaronDropBox(carry);
            Assert.IsTrue(s.TryBuyCarryGear(out _));
            Assert.AreEqual(24, s.BaronClaimBox(carry, product), "the Hand Truck carries two boxes");
            s.BaronDropBox(carry);
            Assert.IsTrue(s.TryBuyCarryGear(out _));
            Assert.AreEqual(36, s.BaronClaimBox(carry, product), "the Trolley carries three boxes");
            Assert.IsFalse(s.TryBuyCarryGear(out string reason), "no fourth tier");
            Assert.IsTrue(reason.Contains("best carry gear"));
            // Conservation still holds at trolley scale.
            int stocked = s.BaronStockBox(carry, shelf);
            Assert.AreEqual(shelf.MaxStock, stocked);
            Assert.AreEqual(36 - stocked, s.Warehouse.Ready(product.id));
        }

        [Test]
        public void HelperGloveNeedsAStockerOnDuty()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(288));
            var shelf = s.Shelves[0];
            Assert.IsFalse(s.HelperGloveRestock(shelf, out string reason));
            Assert.IsTrue(reason.Contains("Hire a Helper"));
            s.Cash = 100000;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Stocker), "hire a stocker");
            for (int i = 0; i < 30; i++) s.Tick(0.1f); // the stocker clocks in
            Assert.IsTrue(s.HelperGloveRestock(shelf, out _));
            Assert.AreSame(shelf, s.GlovePriorityShelf);
        }

        // ------------------------------------------------------------ floor tiles (#13)
        [Test]
        public void FloorTilesGrowTheEffectiveFloorAndPersist()
        {
            var e = E;
            var s = new StoreSimulation(e, new SystemRandom(289));
            s.Cash = 100000;
            float before = s.EffectiveFloorSize;
            Assert.IsTrue(s.TryBuyFloorTile(out _));
            Assert.AreEqual(before + 0.5f, s.EffectiveFloorSize, 0.001f);
            Assert.AreEqual(s.EffectiveFloorSize, s.Layout.Grid.FloorSize, 0.001f, "the grid follows at once");
            var d = SaveData.From(s, System.DateTime.UtcNow);
            var restored = d.Restore(e, new SystemRandom(289));
            Assert.AreEqual(1, restored.Sandbox.FloorTiles);
            Assert.AreEqual(s.EffectiveFloorSize, restored.EffectiveFloorSize, 0.001f);
        }

        // ------------------------------------------------------------ daily objectives (#14 #26)
        [Test]
        public void DailyObjectivesGenerateDeterministicallyAndPayOut()
        {
            var s = new StoreSimulation(E, new SystemRandom(290));
            s.Cash = 500;
            s.EnsureDailyObjectives("2026-12-21");
            Assert.AreEqual(3, s.DailyObjectives.Objectives.Count);
            var first = s.DailyObjectives.Objectives[0];
            var again = new DailyObjectivesState();
            again.EnsureFor("2026-12-21", 0, 0);
            Assert.AreEqual(first.target, again.Objectives[0].target, "same date, same set");
            var serve = s.DailyObjectives.Objectives[0];
            Assert.IsFalse(s.ClaimDailyObjective(0), "cannot claim before serving anyone");
            // Serve the target by simulating the counter (Served is internal-set
            // through play; use the state the sim itself exposes via a fresh set
            // whose baseline sits below the current count instead).
            var s2 = new StoreSimulation(E, new SystemRandom(291));
            s2.DailyObjectives.EnsureFor("2026-12-21", -1000, -100000); // baselines far below: targets already met
            double cashBefore = s2.Cash;
            Assert.IsTrue(s2.ClaimDailyObjective(0));
            Assert.Greater(s2.Cash, cashBefore, "the reward lands");
            Assert.IsFalse(s2.ClaimDailyObjective(0), "and only once");
            s2.EnsureDailyObjectives("2026-12-22");
            Assert.AreEqual("2026-12-22", s2.DailyObjectives.DayKey, "a new day rolls the set over");
        }

        // ------------------------------------------------------------ warehouse overflow (#12)
        [Test]
        public void ShelfSwapReturnsCanOverflowButOrdersCannot()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(292));
            s.Cash = 100000;
            // Fill the warehouse to capacity with orders of one product.
            var p = s.Shelves[0].Product;
            while (s.Warehouse.Free >= WarehouseState.BatchSize) Assert.IsTrue(s.TryOrderWarehouse(p));
            int cap = s.Warehouse.Capacity;
            Assert.AreEqual(cap, s.Warehouse.Used);
            Assert.AreEqual(0, s.Warehouse.OverflowUnits);
            // A shelf swap returns owned goods: they are never discarded, so
            // Used rises above capacity and the excess is named as overflow.
            var shelf = s.Shelves.First(x => x.Product != null && x.Stock > 0 && x.Product.id != p.id);
            int returned = shelf.Stock;
            int otherIdx = e.products.FindIndex(x => x.id != shelf.Product.id && x.id != p.id && StoreSimulation.ProductFits(x, shelf.Fixture)
                && e.departments[s.DeptIndexOfProduct(x)].tier <= s.Tier);
            Assert.GreaterOrEqual(otherIdx, 0);
            double costBefore = shelf.StockCost;
            double valueBefore = s.Warehouse.Value;
            Assert.IsTrue(s.AssignProduct(shelf, otherIdx, out _), "the swap itself is allowed");
            Assert.AreEqual(cap + returned, s.Warehouse.Used, "units conserved exactly");
            Assert.AreEqual(returned, s.Warehouse.OverflowUnits, "the excess is the returned goods");
            Assert.IsTrue(s.Warehouse.IsOverCapacity);
            Assert.AreEqual(0, s.Warehouse.Free, "and no new order fits until they are stocked");
            Assert.IsFalse(s.TryOrderWarehouse(p), "orders respect Free even in overflow");
            Assert.AreEqual(valueBefore + costBefore, s.Warehouse.Value, 0.01, "cost conserved exactly");
        }

        // ------------------------------------------------------------ sell a fixture (#13)
        [Test]
        public void SellingAFixtureRefundsHalfAndConservesGoods()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(295));
            s.Cash = 1000;
            var shelf = s.Shelves[0];
            int unitsBefore = shelf.Stock + s.Warehouse.Used;
            double cashBefore = s.Cash;
            int refund = s.FixtureDefOf(shelf.Fixture).cost / 2;
            Assert.IsTrue(s.TrySellFixture(shelf, out _));
            Assert.IsFalse(s.Shelves.Contains(shelf), "the fixture is gone");
            Assert.AreEqual(cashBefore + refund, s.Cash, 0.01, "half the list price comes back");
            Assert.AreEqual(unitsBefore, s.Warehouse.Used, "every stocked unit lands in the warehouse");
            Assert.IsFalse(s.TrySellFixture(shelf, out string why), "and it cannot be sold twice");
            Assert.IsTrue(why.Length > 0);
        }

        // ------------------------------------------------------------ migration
        [Test]
        public void Pre28SaveRestoresWithClassicSandboxBehaviour()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(293));
            s.Cash = 777;
            var d = SaveData.From(s, System.DateTime.UtcNow);
            d.sandbox = null;           // a pre-2.8 save has no sandbox fields at all
            d.dailyObjectives = null;
            string json = JsonUtility.ToJson(d);
            var back = JsonUtility.FromJson<SaveData>(json);
            var restored = back.Restore(e, new SystemRandom(293));
            Assert.AreEqual(1f, restored.Sandbox.SignTrafficMult, 0.001f, "plain sign");
            Assert.AreEqual(1, restored.Sandbox.CarryAid, "carts, as it always was");
            Assert.AreEqual(1, restored.Sandbox.DayLength, "standard day");
            Assert.AreEqual(0, restored.Sandbox.CarryGear, "bare hands");
            Assert.AreEqual(0, restored.Sandbox.FloorTiles, "no tiles");
            Assert.AreEqual(12, restored.BaronCarryCapacity, "one box per carry");
            Assert.AreEqual(8, restored.Sandbox.OfflineCapHours, "the standing 8h cap");
            Assert.AreEqual(777, restored.Cash, 0.01, "and the game itself is untouched");
        }

        [Test]
        public void SandboxRoundTripsThroughSave()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(294));
            s.Sandbox.SignSize = 3; s.Sandbox.SignStyle = 5; s.Sandbox.SignColor = 4;
            s.Sandbox.MusicChoice = 2; s.Sandbox.DayLength = 0; s.Sandbox.CarryAid = 2;
            s.Sandbox.CarryGear = 2; s.Sandbox.FloorTiles = 3; s.Sandbox.UniformColor = 3;
            s.Sandbox.SetPromo(e.products[0].id, 50);
            s.Sandbox.HelperDept[0] = false;
            var restored = SaveData.From(s, System.DateTime.UtcNow).Restore(e, new SystemRandom(294));
            Assert.AreEqual(3, restored.Sandbox.SignSize);
            Assert.AreEqual(5, restored.Sandbox.SignStyle);
            Assert.AreEqual(2, restored.Sandbox.MusicChoice);
            Assert.AreEqual(0, restored.Sandbox.DayLength);
            Assert.AreEqual(2, restored.Sandbox.CarryAid);
            Assert.AreEqual(2, restored.Sandbox.CarryGear);
            Assert.AreEqual(3, restored.Sandbox.FloorTiles);
            Assert.AreEqual(50, restored.Sandbox.PromoFor(e.products[0].id));
            Assert.IsFalse(restored.Sandbox.HelperDept[0]);
        }
    }
}
