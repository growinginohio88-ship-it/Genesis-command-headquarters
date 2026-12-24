using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-U06: GPT G04 progression on the canonical line — cross-shopping
    /// (variety → bigger baskets), the Rank 5 megastore step (16-fixture floor, fourth
    /// basket item, full-line Superstore state) and specialization deepening through
    /// the one shared sim. All acceptance is these Unity tests, not GPT's Python models.</summary>
    public class ProgressionTests
    {
        static Economy E => EconomyDefaults.Create();

        static StoreSimulation Store(int tier, int seed = 90)
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(seed));
            s.Tier = tier;
            s.Layout.Grid.SetTier(s.TierDef.floorSize);
            s.HighestRankBonused = tier;
            s.Cash = 100000;
            return s;
        }

        /// <summary>Create a fixture, assign its goods and put stock on it.</summary>
        static Shelf StockedShelf(StoreSimulation s, FixtureKind kind, string productId, int units = 3)
        {
            var sh = s.CreateFixtureShelf(kind);
            int idx = s.E.products.FindIndex(p => p.id == productId);
            Assert.IsTrue(s.AssignProduct(sh, idx, out var why), why);
            sh.Placed = true;
            sh.AddStock(units, StoreSimulation.RoundMoney(units * sh.Product.unitCost));
            return sh;
        }

        // One stocked fixture per canonical department, in department order.
        static readonly (FixtureKind kind, string product)[] AllDepartments =
        {
            (FixtureKind.ProduceTable, "apples"),   // Fresh Market
            (FixtureKind.OpenShelf, "cereal"),      // Pantry & Drinks
            (FixtureKind.BakeryCase, "bread"),      // Bakery
            (FixtureKind.OpenShelf, "honey"),       // Baron's Reserve
            (FixtureKind.ElectronicsRack, "headphones"), // Electronics
            (FixtureKind.AutoRack, "oil"),          // Auto Parts
            (FixtureKind.GardenBench, "seedlings"), // Garden
            (FixtureKind.Fridge, "frostpeas"), // Frozen Foods (RB-2.8.1: Fridge Case, Freezer retired)
            // RB-2.8: the expansion departments a Rank 5 store has unlocked.
            (FixtureKind.OpenShelf, "x28_toyblocks"), // Toys & Games (Rank 3)
            (FixtureKind.GardenBench, "x28_dogkibble"), // Pets (Rank 4) — pet goods live on the bench
            (FixtureKind.OpenShelf, "x28_nappies"),   // Baby & Kids (Rank 3)
            (FixtureKind.OpenShelf, "x28_shampoo"),   // Health & Beauty (Rank 4)
            (FixtureKind.GardenBench, "x28_yogamat"),   // Sports & Outdoors (Rank 5)
            (FixtureKind.OpenShelf, "x28_candleset"),    // Home & Kitchen (Rank 5)
        };

        /// <summary>Stock <paramref name="count"/> more departments, starting at index
        /// <paramref name="from"/> in department order (calls accumulate).</summary>
        static void StockDepartments(StoreSimulation s, int from, int count)
        {
            for (int i = from; i < from + count; i++) StockedShelf(s, AllDepartments[i].kind, AllDepartments[i].product);
        }

        [Test]
        public void StockedDepartmentsCountDistinctStockedDepartmentsOnly()
        {
            var s = Store(3);
            StockedShelf(s, FixtureKind.ProduceTable, "apples");
            StockedShelf(s, FixtureKind.ProduceTable, "greens"); // same department
            Assert.AreEqual(1, s.StockedDepartmentCount, "two Fresh Market shelves are one department");
            var cereal = StockedShelf(s, FixtureKind.OpenShelf, "cereal");
            Assert.AreEqual(2, s.StockedDepartmentCount);
            var bread = StockedShelf(s, FixtureKind.BakeryCase, "bread");
            Assert.AreEqual(3, s.StockedDepartmentCount);
            bread.Stock = 0;
            Assert.AreEqual(2, s.StockedDepartmentCount, "an empty fixture is not variety a shopper can buy");
            bread.Stock = 3;
            cereal.Placed = false;
            Assert.AreEqual(2, s.StockedDepartmentCount, "a tray fixture does not count either");
        }

        [Test]
        public void CrossShopBonusFollowsTheGptCurve()
        {
            // Tier 5 so every department is legally stockable; the Rank gate itself is
            // asserted at the end by dropping the same store back to Tier 2.
            var s = Store(5);
            StockDepartments(s, 0, 2);
            Assert.AreEqual(0f, s.CrossShopBonus, "two departments: the baseline, no bonus");
            StockDepartments(s, 2, 1); // 3 total
            Assert.AreEqual(0.05f, s.CrossShopBonus, 1e-6f);
            StockDepartments(s, 3, 2); // 5 total
            Assert.AreEqual(0.15f, s.CrossShopBonus, 1e-6f);
            StockDepartments(s, 5, 2); // all 7
            Assert.AreEqual(0.20f, s.CrossShopBonus, 1e-6f, "capped at +20 points");
            s.Tier = 2;
            Assert.AreEqual(0f, s.CrossShopBonus, "no cross-shopping before Rank 3, however wide the store");
        }

        [Test]
        public void BasketCapacityOpensTheFourthItemOnlyAtRank5WithVariety()
        {
            var wide = Store(4);
            StockDepartments(wide, 0, 7);
            Assert.AreEqual(3, wide.BasketCapacity, "Rank 4 keeps the tier basket even at full variety");
            var mega = Store(5);
            StockDepartments(mega, 0, 3);
            Assert.AreEqual(3, mega.BasketCapacity, "Rank 5 alone is not enough — variety is required");
            StockDepartments(mega, 3, 1); // 4 departments
            Assert.AreEqual(4, mega.BasketCapacity, "Rank 5 + 4 stocked departments: the megastore basket");
        }

        [Test]
        public void BasketChanceIsReputationPlusVariety()
        {
            var s = Store(3);
            s.Rep = 0;
            StockDepartments(s, 0, 2);
            Assert.AreEqual(0.45 * 0.8, s.BasketChance, 1e-6, "Rep 0, no variety: the floor of the Rep scale");
            StockDepartments(s, 2, 1); // 3 departments -> +0.05
            Assert.AreEqual(0.45 * 0.8 + 0.05, s.BasketChance, 1e-6, "variety adds flat points, never a multiplier");
            s.Rep = 50;
            Assert.AreEqual(0.45 * 1.0 + 0.05, s.BasketChance, 1e-6);
        }

        [Test]
        public void VarietyNeverShrinksTheBasket()
        {
            var s = Store(5);
            s.Rep = 60;
            double lastChance = -1;
            int lastCapacity = -1;
            for (int n = 1; n <= AllDepartments.Length; n++)
            {
                StockDepartments(s, n - 1, 1);
                Assert.GreaterOrEqual(s.BasketChance, lastChance, "variety cannot reduce the basket chance");
                Assert.GreaterOrEqual(s.BasketCapacity, lastCapacity, "variety cannot reduce the basket capacity");
                lastChance = s.BasketChance;
                lastCapacity = s.BasketCapacity;
            }
        }

        [Test]
        public void TierFiveFloorExtensionRaisesOnlyTheTopTier()
        {
            // RB-W5 explained update: the ladder now runs to Rank 8 — the Rank 5
            // step this test was written for is unchanged (16), and the W5 floor
            // extension steps add 20 at Rank 6 and 24 at Ranks 7–8.
            var expected = new[] { 3, 6, 9, 12, 16, 20, 24, 24 };
            for (int tier = 1; tier <= 8; tier++)
                Assert.AreEqual(expected[tier - 1], Store(tier).MaxShelvesNow, "tier " + tier);
        }

        [Test]
        public void FlagshipSuperstoreStateTracksFullLineStocking()
        {
            // RB-2.8 explained update: "full line" means every department the
            // store's rank has unlocked — 14 of the 16 at Rank 5 (Books & Media
            // and Luxury Boutique are still locked). The state tracks that set.
            var s = Store(5);
            StockDepartments(s, 0, 13);
            Assert.IsFalse(s.IsSuperstore, "one unlocked department short is not a superstore");
            var last = StockedShelf(s, AllDepartments[13].kind, AllDepartments[13].product);
            Assert.IsTrue(s.IsSuperstore);
            last.Stock = 0;
            Assert.IsFalse(s.IsSuperstore, "a department that has sold out is not stocked");
            var lower = Store(4);
            StockDepartments(lower, 0, 8);
            StockDepartments(lower, 8, 4); // Toys, Pets, Baby, Health — all Rank 4 unlocks
            Assert.AreEqual(lower.UnlockedDepartmentCount, lower.StockedDepartmentCount, "the Rank 4 store IS full-line for its rank");
            Assert.IsFalse(lower.IsSuperstore, "full-line below Rank 5 is a wide store, not a superstore");
        }

        [Test]
        public void SuperstoreBranchOpensFullLineAndCountsInGrowth()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(91));
            s.Tier = 5;
            s.Layout.Grid.SetTier(s.TierDef.floorSize);
            s.HighestRankBonused = 5;
            s.Cash = 1000000;
            var company = new Company();
            int superstore = Array.FindIndex(Company.Formats.ToArray(), f => f.Name == "Superstore");
            double quote = company.Quote(s, superstore);
            Assert.IsFalse(double.IsInfinity(quote), "the Superstore format quotes at flagship Rank 5");
            Assert.IsTrue(company.TryOpen(s, superstore, quote));
            var branch = company.Branches[0];
            Assert.AreEqual(5, branch.Tier);
            Assert.AreEqual(branch.UnlockedDepartmentCount, branch.StockedDepartmentCount,
                "the Superstore starter stocks every department its rank unlocks (RB-2.8: the classic eight plus the six Rank-5 expansion departments; its frozen goods price under Fresh Market — the pre-existing slot mapping)");
            Assert.IsTrue(branch.IsSuperstore);
            Assert.GreaterOrEqual(company.Growth(s).fullLineStores, 1, "the growth report counts the full-line branch");
        }

        [Test]
        public void BranchesDeepenThroughTheSameSimRules()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(92));
            s.Tier = 5;
            s.Layout.Grid.SetTier(s.TierDef.floorSize);
            s.HighestRankBonused = 5;
            s.Cash = 1000000;
            var company = new Company();
            int deptStore = Array.FindIndex(Company.Formats.ToArray(), f => f.Name == "Department store");
            Assert.IsTrue(company.TryOpen(s, deptStore));
            var branch = company.Branches[0];
            Assert.AreEqual(3, branch.StockedDepartmentCount, "the Department store starter spans three departments");
            Assert.AreEqual(0.05f, branch.CrossShopBonus, 1e-6f, "branch variety earns the same cross-shop bonus — one system");
            int bakery = Array.FindIndex(Company.Formats.ToArray(), f => f.Name == "Bakery");
            Assert.IsTrue(company.TryOpen(s, bakery));
            var specialist = company.Branches[1];
            Assert.AreEqual(1, specialist.StockedDepartmentCount);
            Assert.AreEqual(0f, specialist.CrossShopBonus, "a specialist store keeps the baseline basket rules");
        }

        [Test]
        public void OfflineEstimateSharesTheLiveBasketModel()
        {
            var s = Store(5);
            s.Rep = 50;
            s.Upg[UpgradeId.Cashier] = 1;
            StockDepartments(s, 0, 4); // apples, cereal, bread, honey
            // Known quantities at list prices, Rep 50, 4 stocked departments at Rank 5:
            // margins 5 + 14 + 19 + 32 = 70 -> avg 17.5; BasketChance = .45 * 1.0 + .10 = .55;
            // BasketCapacity = 4 -> expected items = 1 + .55 + .55^2 + .55^3 = 2.018875;
            // throughput is scan-bound: 1 cashier / 3.0 s scan = 1/3 customers per second.
            double expected = (1.0 / 3.0) * 2.018875 * 17.5;
            Assert.AreEqual(expected, s.AutomatedProfitPerSec(), 0.05,
                "offline earnings are priced with the same basket the store actually spawns");
        }
    }
}
