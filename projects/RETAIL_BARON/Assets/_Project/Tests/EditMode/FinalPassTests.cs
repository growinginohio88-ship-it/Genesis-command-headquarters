using NUnit.Framework;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;

namespace RetailBaron.Tests
{
    /// <summary>FINAL-2.5 — the pre-2.5 pass: derived-value caching (W6 scan
    /// SM-1) and the per-tier floor tint (scan GFX-3). The caching tests pin
    /// the two halves of the contract: repeated reads do NOT recompute (the
    /// allocation win), and every kind of change the values depend on DOES
    /// invalidate (zero behaviour change — values match what the uncached
    /// formulas produced, cross-checked against the long-standing suites that
    /// assert the same numbers elsewhere).</summary>
    public class FinalPassTests
    {
        static Economy E => EconomyDefaults.Create();

        static StoreSimulation Store(int tier = 3, int seed = 41)
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(seed));
            s.Tier = tier;
            s.Layout.Grid.SetTier(s.TierDef.floorSize);
            s.HighestRankBonused = tier;
            s.Cash = 100000;
            return s;
        }

        static Shelf StockedShelf(StoreSimulation s, FixtureKind kind, string productId, int units = 3)
        {
            var sh = s.CreateFixtureShelf(kind);
            int idx = s.E.products.FindIndex(p => p.id == productId);
            Assert.IsTrue(s.AssignProduct(sh, idx, out var why), why);
            sh.Placed = true;
            sh.AddStock(units, StoreSimulation.RoundMoney(units * sh.Product.unitCost));
            return sh;
        }

        // ---------------------------------------------------------- caching (SM-1)
        [Test]
        public void DerivedValuesComputeOnceAcrossRepeatedReads()
        {
            var s = Store();
            StockedShelf(s, FixtureKind.ProduceTable, "apples");
            StockedShelf(s, FixtureKind.OpenShelf, "cereal");

            // First reads compute each value once.
            Assert.AreEqual(2, s.StockedDepartmentCount);
            float footfall = s.FootfallDemand;
            float drift = s.RepDriftPerSec;
            float support = s.CollectionRepSupport;
            int computed = s.DerivedComputations;
            Assert.Greater(computed, 0, "the first reads must actually compute");

            // Repeated reads — the per-tick pattern (spawn checks, sheet
            // refreshes, reputation ticks) — recompute nothing and agree.
            for (int i = 0; i < 25; i++)
            {
                Assert.AreEqual(2, s.StockedDepartmentCount);
                Assert.AreEqual(footfall, s.FootfallDemand);
                Assert.AreEqual(drift, s.RepDriftPerSec);
                Assert.AreEqual(support, s.CollectionRepSupport);
            }
            Assert.AreEqual(computed, s.DerivedComputations,
                "25 rounds of repeated reads must not recompute any derived value");
        }

        [Test]
        public void DerivedCacheInvalidatesOnStockPlacementAndPriceChanges()
        {
            var s = Store();
            var apples = StockedShelf(s, FixtureKind.ProduceTable, "apples");
            var bread = StockedShelf(s, FixtureKind.BakeryCase, "bread");
            Assert.AreEqual(2, s.StockedDepartmentCount);
            int computed = s.DerivedComputations;

            // A direct field write — the pattern tests and save code use —
            // invalidates through the Shelf setter, no sim call involved.
            bread.Stock = 0;
            Assert.AreEqual(1, s.StockedDepartmentCount, "an emptied shelf's department stops counting");
            Assert.Greater(s.DerivedComputations, computed);
            computed = s.DerivedComputations;

            // Lifting a shelf to the tray invalidates too.
            bread.Stock = 3;
            Assert.AreEqual(2, s.StockedDepartmentCount);
            bread.Placed = false;
            Assert.AreEqual(1, s.StockedDepartmentCount);
            Assert.Greater(s.DerivedComputations, computed);
            computed = s.DerivedComputations;

            // A price change moves footfall demand (demand falls as prices rise)
            // and the cached value follows on the next read.
            float before = s.FootfallDemand;
            int dept = s.DeptIndexOfShelf(apples);
            s.SetDeptPrice(dept, 2.0f);
            Assert.Less(s.FootfallDemand, before, "dearer prices must cost footfall demand");
            Assert.Greater(s.DerivedComputations, computed);
        }

        [Test]
        public void DerivedCacheInvalidatesOnDecorPlacement()
        {
            var s = Store();
            Assert.AreEqual(0f, s.CollectionRepSupport, 1e-6f);
            int computed = s.DerivedComputations;

            // Place one Welcoming Shop piece (a round plant): its share of the
            // collection support appears on the next read, cache notwithstanding.
            // (First-fit placement, the DecorCollectionTests pattern — a fixed
            // cell can sit outside a given tier's floor.)
            s.GrantDecor("plant_round");
            PlacedDecor d = null;
            for (int x = 0; x < 30 && d == null; x++)
                for (int z = 0; z < 30 && d == null; z++)
                {
                    var cand = new PlacedDecor { DecorId = "plant_round", GridX = x, GridZ = z };
                    if (s.DecorPlacementReason(cand) == null && s.TryPlaceDecor(cand, out _)) d = cand;
                }
            Assert.IsNotNull(d, "a legal cell for the plant exists");
            Assert.Greater(s.CollectionRepSupport, 0f);
            Assert.AreEqual(StoreSimulation.CollectionRepPerSec / 3f, s.CollectionRepSupport, 1e-6f);
            Assert.Greater(s.DerivedComputations, computed);

            // And lifting it takes the share away again.
            s.UnplaceDecor(d);
            Assert.AreEqual(0f, s.CollectionRepSupport, 1e-6f);
        }

        [Test]
        public void CachedDriftStillTracksCleanlinessLive()
        {
            // Cleanliness is deliberately NOT part of the cached drift (it
            // changes continuously): the total drift must still answer to it
            // immediately, with no other change in between.
            var s = Store();
            StockedShelf(s, FixtureKind.ProduceTable, "apples");
            s.Cleanliness = 100f;
            float tidy = s.RepDriftPerSec;
            int computed = s.DerivedComputations;
            s.Cleanliness = 0f;
            float filthy = s.RepDriftPerSec;
            Assert.Less(filthy, tidy, "a filthy store's reputation drift must be worse, cache or no cache");
            Assert.AreEqual(computed, s.DerivedComputations,
                "the cleanliness term is added live — it must not force a recompute of the cached part");
        }

        // ---------------------------------------------------------- floor tint (GFX-3)
        static void AssertColor(Color c, float r, float g, float b)
        {
            Assert.AreEqual(r, c.r, 0.002f, "red channel");
            Assert.AreEqual(g, c.g, 0.002f, "green channel");
            Assert.AreEqual(b, c.b, 0.002f, "blue channel");
        }

        [Test]
        public void FloorTintKeepsTheApprovedLookThroughRankFive()
        {
            // Ranks 1–5 shipped and approved with a white dressed tint; the
            // per-tier data only starts speaking at Rank 6.
            AssertColor(StoreView.FloorTintForTier("#2b3a52", 1), 1f, 1f, 1f);
            AssertColor(StoreView.FloorTintForTier("#3d3550", 5), 1f, 1f, 1f);
            AssertColor(StoreView.FloorTintForTier(null, 8), 1f, 1f, 1f);
            AssertColor(StoreView.FloorTintForTier("not-a-colour", 8), 1f, 1f, 1f);
        }

        [Test]
        public void FloorTintBlendsEachTopRankColourHalfwayToWhite()
        {
            // The blend keeps the checker art readable: hue from the tier's
            // long-dormant floorColorHex, brightness from the white halfway.
            AssertColor(StoreView.FloorTintForTier("#463a63", 6), 0.637f, 0.614f, 0.694f); // Grand Imperial Exchange violet
            AssertColor(StoreView.FloorTintForTier("#5c3a4a", 7), 0.680f, 0.614f, 0.645f); // Crown Retail Palace plum
            AssertColor(StoreView.FloorTintForTier("#6b4423", 8), 0.710f, 0.633f, 0.569f); // Heart of the Empire bronze
        }

        [Test]
        public void FloorTintsMakeTheTopRanksVisuallyDistinct()
        {
            var t6 = StoreView.FloorTintForTier("#463a63", 6);
            var t7 = StoreView.FloorTintForTier("#5c3a4a", 7);
            var t8 = StoreView.FloorTintForTier("#6b4423", 8);
            Assert.Greater(Vector4.Distance(new Vector4(t6.r, t6.g, t6.b, 0), new Vector4(t7.r, t7.g, t7.b, 0)), 0.05f, "rank 6 vs 7");
            Assert.Greater(Vector4.Distance(new Vector4(t7.r, t7.g, t7.b, 0), new Vector4(t8.r, t8.g, t8.b, 0)), 0.05f, "rank 7 vs 8");
            Assert.Greater(Vector4.Distance(new Vector4(t6.r, t6.g, t6.b, 0), new Vector4(t8.r, t8.g, t8.b, 0)), 0.05f, "rank 6 vs 8");
            // None of them is white (the pre-2.5 sameness) and none is dark
            // enough to bury the checker (every channel stays above 0.55).
            foreach (var t in new[] { t6, t7, t8 })
            {
                Assert.Less(t.r + t.g + t.b, 2.95f, "a top-rank tint must actually tint");
                Assert.GreaterOrEqual(Mathf.Min(t.r, Mathf.Min(t.g, t.b)), 0.55f, "the checker must stay readable");
            }
        }
    }
}
