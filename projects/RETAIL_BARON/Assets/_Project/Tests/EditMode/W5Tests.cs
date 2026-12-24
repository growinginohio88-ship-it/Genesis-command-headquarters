using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-W5: Ranks 6–8 — the tier ladder extended from 5 to 8 with a
    /// concrete unlock on every rank (branch slot 5 + the floor extension at
    /// Rank 6, floor completion + Superstore+ at Rank 7, the third guard +
    /// logistics mastery + the Empire title at Rank 8), branch slots gated by
    /// rank (ownership never gated), the goal chain reaching Rank 8, and a
    /// Tier 5 v4 save advancing into the new ladder. Schema stays v4.</summary>
    public class W5Tests
    {
        static Economy E => EconomyDefaults.Create();

        static StoreSimulation Store(int tier, int seed = 501, double cash = 100000)
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(seed));
            s.Tier = tier;
            s.Layout.Grid.SetTier(s.TierDef.floorSize);
            s.HighestRankBonused = tier;
            s.Cash = cash;
            return s;
        }

        static Shelf StockedShelf(StoreSimulation s, FixtureKind kind, string productId, bool placed = true)
        {
            var sh = s.CreateFixtureShelf(kind);
            int idx = s.E.products.FindIndex(p => p.id == productId);
            Assert.IsTrue(s.AssignProduct(sh, idx, out var why), why);
            sh.Placed = placed;
            sh.AddStock(3, StoreSimulation.RoundMoney(3 * sh.Product.unitCost));
            return sh;
        }

        static readonly (FixtureKind kind, string product)[] AllDepartments =
        {
            (FixtureKind.ProduceTable, "apples"), (FixtureKind.OpenShelf, "cereal"),
            (FixtureKind.BakeryCase, "bread"), (FixtureKind.OpenShelf, "honey"),
            (FixtureKind.ElectronicsRack, "headphones"), (FixtureKind.AutoRack, "oil"),
            (FixtureKind.GardenBench, "seedlings"), (FixtureKind.Fridge, "frostpeas"),
        };

        // ---------------------------------------------------------- the ladder
        [Test]
        public void TierLadderHasEightEntriesOnTheExistingCurves()
        {
            var e = E;
            Assert.AreEqual(8, e.tiers.Count);
            Assert.AreEqual(new[] { 3, 6, 9, 12, 16, 20, 24, 24 }, e.tiers.Select(t => t.maxShelves).ToArray(), "fixture caps: W5 steps at Rank 6 (20) and Rank 7 (24)");
            Assert.AreEqual(new[] { 11f, 12.5f, 14f, 15.5f, 17f, 18.5f, 20f, 21.5f }, e.tiers.Select(t => t.floorSize).ToArray(), "floor grows +1.5 per tier, as every step before");
            Assert.AreEqual(new[] { 750, 2800, 9500, 28000, 75000, 180000, 400000 }, e.tiers.Skip(1).Select(t => t.expandCost).ToArray(), "cost to REACH each rank from 2 up: the ratio keeps declining (x3.73, x3.39, x2.95, x2.68, x2.40, x2.22)");
            Assert.AreEqual(new[] { 6, 8, 11, 14, 17, 20, 23, 26 }, e.tiers.Select(t => t.maxCustomers).ToArray());
            for (int i = 1; i < e.tiers.Count; i++)
                Assert.Less(e.tiers[i].spawnInterval, e.tiers[i - 1].spawnInterval, "every rank quickens arrivals");
            Assert.AreEqual(8, e.maxItemsPerCustomer.Length, "one basket entry per tier — Tier 8 must not index past the array");
            Assert.AreEqual(new[] { 1, 2, 2, 3, 3, 4, 4, 5 }, e.maxItemsPerCustomer);
            Assert.AreEqual(7, e.rankBonuses.Count, "a rank-up bonus for every rank from 2 to 8");
            Assert.AreEqual(new[] { 150, 400, 900, 2000, 4500, 9000, 18000 }, e.rankBonuses.Select(b => b.cash).ToArray());
            foreach (var b in e.rankBonuses) Assert.IsTrue(e.decor.Exists(d => d.id == b.freeDecorId), "gift decor exists: " + b.freeDecorId);
        }

        [Test]
        public void SerializedEconomyAssetMatchesDefaults()
        {
            var asset = UnityEditor.AssetDatabase.LoadAssetAtPath<RetailBaron.Data.EconomyAsset>("Assets/_Project/Data/Economy.asset");
            Assert.NotNull(asset, "the shipped Economy.asset loads");
            var a = asset.economy; var d = E;
            Assert.AreEqual(d.tiers.Count, a.tiers.Count, "asset tier count");
            for (int i = 0; i < d.tiers.Count; i++)
            {
                Assert.AreEqual(d.tiers[i].name, a.tiers[i].name, "tier " + (i + 1) + " name");
                Assert.AreEqual(d.tiers[i].floorSize, a.tiers[i].floorSize, "tier " + (i + 1) + " floor");
                Assert.AreEqual(d.tiers[i].maxShelves, a.tiers[i].maxShelves, "tier " + (i + 1) + " shelves");
                Assert.AreEqual(d.tiers[i].spawnInterval, a.tiers[i].spawnInterval, 1e-4f, "tier " + (i + 1) + " spawn");
                Assert.AreEqual(d.tiers[i].maxCustomers, a.tiers[i].maxCustomers, "tier " + (i + 1) + " customers");
                Assert.AreEqual(d.tiers[i].expandCost, a.tiers[i].expandCost, "tier " + (i + 1) + " expand cost");
            }
            Assert.AreEqual(d.goals.Count, a.goals.Count, "asset goal count");
            for (int i = 0; i < d.goals.Count; i++)
            {
                Assert.AreEqual(d.goals[i].text, a.goals[i].text, "goal " + i + " text");
                Assert.AreEqual(d.goals[i].type, a.goals[i].type, "goal " + i + " type");
                Assert.AreEqual(d.goals[i].target, a.goals[i].target, "goal " + i + " target");
                Assert.AreEqual(d.goals[i].reward, a.goals[i].reward, "goal " + i + " reward");
            }
            Assert.AreEqual(d.shelfSlots.Count, a.shelfSlots.Count, "asset slot count");
            Assert.AreEqual(d.shelfRows.Length, a.shelfRows.Length, "asset shelf rows");
            Assert.AreEqual(d.maxItemsPerCustomer, a.maxItemsPerCustomer, "asset basket ladder");
            Assert.AreEqual(d.rankBonuses.Count, a.rankBonuses.Count, "asset rank bonuses");
            for (int i = 0; i < d.rankBonuses.Count; i++)
            {
                Assert.AreEqual(d.rankBonuses[i].cash, a.rankBonuses[i].cash, "bonus " + i);
                Assert.AreEqual(d.rankBonuses[i].freeDecorId, a.rankBonuses[i].freeDecorId, "bonus gift " + i);
            }
        }

        // ---------------------------------------------------------- branch slots
        [Test]
        public void BranchSlotsUnlockOnePerRank()
        {
            Assert.AreEqual(new[] { 0, 1, 2, 3, 4, 5, 5, 5 },
                Enumerable.Range(1, 8).Select(r => Company.BranchSlotsForRank(r)).ToArray(),
                "slot 1 at Rank 2, then one per rank to 5 at Rank 6");
            Assert.AreEqual(5, Company.MaxBranches, "the hard cap is five branches");
        }

        [Test]
        public void BranchOpeningsAreGatedByRankSlots()
        {
            var company = new Company();
            var s = Store(2, 502, 1e8);
            Assert.IsTrue(company.TryOpen(s, 0), "slot 1 at Rank 2");
            Assert.IsFalse(company.TryOpen(s, 0), "slot 2 waits for Rank 3");
            s.Tier = 3; s.Layout.Grid.SetTier(s.TierDef.floorSize);
            Assert.IsTrue(company.TryOpen(s, 0), "slot 2 at Rank 3");
            s.Tier = 6; s.Layout.Grid.SetTier(s.TierDef.floorSize);
            Assert.IsTrue(company.TryOpen(s, 0));
            Assert.IsTrue(company.TryOpen(s, 0));
            Assert.IsTrue(company.TryOpen(s, 0), "slot 5 at Rank 6");
            Assert.AreEqual(5, company.BranchCount);
            Assert.IsFalse(company.TryOpen(s, 0), "no sixth slot at any rank");
            Assert.AreEqual(5, s.BranchCount, "the flagship's goal mirror tracks openings");
        }

        [Test]
        public void LegacyCompanyKeepsThreeBranchesBelowTheirSlotRank()
        {
            // Build a company with 3 branches (legal at Rank 4), save it, then
            // restore the root at Rank 2 — where only ONE slot would open today.
            var company = new Company();
            var s = Store(4, 503, 1e8);
            Assert.IsTrue(company.TryOpen(s, 0));
            Assert.IsTrue(company.TryOpen(s, 1));
            Assert.IsTrue(company.TryOpen(s, 2));
            var root = SaveData.From(s, DateTime.UtcNow);
            root.branches = company.Snapshot(s, DateTime.UtcNow);
            root.tier = 2; // the damaged/legacy case: rank below the branch count's slot rank
            var restored = root.Restore(E);
            var company2 = Company.Restore(restored, root.branches);
            Assert.AreEqual(3, company2.BranchCount, "ownership is never gated: all three branches survive the load");
            Assert.AreEqual(3, restored.BranchCount);
            Assert.IsFalse(company2.TryOpen(restored, 0), "but OPENING a new one waits for the rank's slots");
        }

        // ---------------------------------------------------------- floor extension
        [Test]
        public void FloorCapsGrowAtRanks6And7()
        {
            Assert.AreEqual(16, Store(5).MaxShelvesNow);
            Assert.AreEqual(20, Store(6).MaxShelvesNow, "Rank 6: floor extension step 1");
            Assert.AreEqual(24, Store(7).MaxShelvesNow, "Rank 7: floor extension step 2");
            Assert.AreEqual(24, Store(8).MaxShelvesNow, "Rank 8: the floor stays 24 — its unlocks are guards/logistics/title");
        }

        [Test]
        public void TwentyFourFixturesActuallyFitOnTheRank7Floor()
        {
            var s = Store(7, 504, 1e8);
            // Place fixtures the way a player (and QuickLayout's fallback) does:
            // scan every anchor and rotation for the first legal spot. The
            // classic start already stands 2 shelves; fill the floor to the cap.
            while (s.PlacedFixtureCount < 24)
            {
                var shelf = s.CreateFixtureShelf(FixtureKind.OpenShelf);
                bool placed = false;
                for (int rot = 0; rot < 4 && !placed; rot++)
                    for (int cx = 0; cx < LayoutGrid.Width && !placed; cx++)
                        for (int cz = 0; cz < LayoutGrid.Height && !placed; cz++)
                            placed = s.TryPlaceShelf(shelf, cx, cz, rot, out _);
                Assert.IsTrue(placed, "fixture " + s.PlacedFixtureCount + " of 24 found a legal spot on the Rank 7 floor");
            }
            Assert.AreEqual(24, s.PlacedFixtureCount);
            Assert.IsNull(s.ValidateLayout(), "the full 24-fixture layout is reachable end to end");
        }

        // ---------------------------------------------------------- Rank 7 / 8 states
        [Test]
        public void SuperstorePlusNeedsRank7FullLineAndTwentyFixtures()
        {
            var s = Store(7, 505);
            foreach (var (kind, product) in AllDepartments) StockedShelf(s, kind, product);
            // RB-2.8: full line at Rank 7 also means every expansion department
            // (Rank 7 unlocks the last of them, Luxury Boutique).
            foreach (var p in new[] { "x28_toyblocks", "x28_nappies", "x28_shampoo", "x28_candleset", "x28_novel", "x28_silkscarf" })
                StockedShelf(s, FixtureKind.OpenShelf, p);
            foreach (var p in new[] { "x28_dogkibble", "x28_yogamat" }) // pet and sports goods live on the bench
                StockedShelf(s, FixtureKind.GardenBench, p);
            Assert.AreEqual(s.UnlockedDepartmentCount, s.StockedDepartmentCount);
            for (int n = s.Shelves.Count; n < 19; n++) StockedShelf(s, FixtureKind.OpenShelf, "cereal");
            Assert.AreEqual(19, s.PlacedFixtureCount);
            Assert.IsTrue(s.IsSuperstore);
            Assert.IsFalse(s.IsSuperstorePlus, "19 fixtures placed: not yet Superstore+");
            StockedShelf(s, FixtureKind.OpenShelf, "cereal");
            Assert.AreEqual(20, s.PlacedFixtureCount);
            Assert.IsTrue(s.IsSuperstorePlus, "Rank 7 + every department + 20 fixtures placed");
            var tray = StockedShelf(s, FixtureKind.OpenShelf, "cereal", placed: false);
            Assert.IsTrue(s.IsSuperstorePlus, "a tray fixture changes nothing either way");
            tray.Placed = true;
            s.Tier = 6; s.Layout.Grid.SetTier(s.TierDef.floorSize);
            Assert.IsFalse(s.IsSuperstorePlus, "the same store at Rank 6 is a Superstore, not Superstore+");
        }

        [Test]
        public void Rank8OpensThirdGuardAndFasterWarehouseDeliveries()
        {
            var s = Store(7, 506, 1e6);
            Assert.AreEqual(2, s.MaxGuardsNow);
            Assert.IsTrue(s.TryHireGuard());
            Assert.IsTrue(s.TryHireGuard());
            Assert.IsFalse(s.TryHireGuard(), "the third guard waits for Rank 8");
            s.Tier = 8; s.Layout.Grid.SetTier(s.TierDef.floorSize);
            Assert.AreEqual(3, s.MaxGuardsNow);
            Assert.IsTrue(s.TryHireGuard(), "Rank 8: the third guard joins");
            Assert.AreEqual(3, s.GuardCount);
            Assert.AreEqual("Empire", s.CompanyTitle, "the Rank 8 company title");
            Assert.IsNull(Store(7).CompanyTitle, "no title below Rank 8");

            // Logistics mastery: a Rank 8 flagship's orders ship x0.85 further,
            // on top of the warehouse Tier 4 x0.6.
            var fast = Store(8, 507, 1e6);
            fast.Warehouse.Level = WarehouseState.MaxLevel;
            var product = fast.Shelves[0].Product;
            Assert.AreEqual(WarehouseState.TopTierDeliveryMult * StoreSimulation.LogisticsDeliveryMult, fast.WarehouseDeliveryFactor, 1e-4f);
            Assert.IsTrue(fast.TryOrderWarehouse(product));
            Assert.AreEqual(WarehouseState.DeliverySeconds(SupplierKind.Standard) * 0.6f * 0.85f, fast.Warehouse.NextArrival(product.id), 0.01f,
                "12 s Standard -> 6.12 s at warehouse Tier 4 + Rank 8");
            var plain = Store(7, 508, 1e6);
            plain.Warehouse.Level = WarehouseState.MaxLevel;
            var product2 = plain.Shelves[0].Product;
            Assert.IsTrue(plain.TryOrderWarehouse(product2));
            Assert.AreEqual(WarehouseState.DeliverySeconds(SupplierKind.Standard) * 0.6f, plain.Warehouse.NextArrival(product2.id), 0.01f,
                "Rank 7 gets the warehouse multiplier only");
        }

        [Test]
        public void Rank8GuardCountSurvivesASaveRoundTrip()
        {
            var s = Store(8, 509, 1e6);
            Assert.IsTrue(s.TryHireGuard() && s.TryHireGuard() && s.TryHireGuard());
            var restored = SaveData.From(s, DateTime.UtcNow).Restore(E);
            Assert.AreEqual(8, restored.Tier);
            Assert.AreEqual(3, restored.GuardCount, "the v4 guard clamp is rank-aware: the third guard is not clipped on load");
        }

        // ---------------------------------------------------------- goals + saves
        [Test]
        public void GoalChainReachesRank8()
        {
            var e = E;
            Assert.AreEqual(38, e.goals.Count, "26 original + 12 W5 goals");
            var last = e.goals[e.goals.Count - 1];
            Assert.AreEqual(GoalType.Tier, last.type);
            Assert.AreEqual(8, last.target, "the chain ends at Rank 8");
            Assert.IsTrue(e.goals.Any(g => g.type == GoalType.Branches && g.target == 5), "the chain asks for all five branch slots");
            Assert.IsTrue(e.goals.Any(g => g.type == GoalType.Departments && g.target == e.departments.Count), "the chain asks for every department stocked");
            Assert.IsTrue(e.goals.Any(g => g.type == GoalType.Shelves && g.target == 24), "the chain asks for the full 24-fixture floor");
            // The new goal types read live values.
            var s = Store(7, 510);
            s.BranchCount = 3;
            Assert.AreEqual(3, s.GoalValue(new GoalDef { type = GoalType.Branches, target = 5 }), 1e-9);
            foreach (var (kind, product) in AllDepartments) StockedShelf(s, kind, product);
            Assert.AreEqual(8, s.GoalValue(new GoalDef { type = GoalType.Departments, target = 8 }), 1e-9);
        }

        [Test]
        public void Tier5SaveLoadsIntoTheEightTierLadderAndAdvancesToRank6()
        {
            var s = Store(5, 511, 0);
            s.Cash = 12345;
            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(5, SaveData.CurrentVersion, "schema stays v4 — the ladder growth is data, not schema");
            var restored = data.Restore(E);
            Assert.AreEqual(5, restored.Tier, "a v4 Tier 5 save loads unchanged");
            Assert.AreEqual(12345, restored.Cash, 0.001);
            restored.Cash = 1e6;
            int rankUps = 0; int bonusSeen = 0;
            restored.OnRankUp += (tier, cash, decor) => { rankUps++; bonusSeen = cash; };
            Assert.IsTrue(restored.TryExpand(), "and it can advance into the new ladder");
            Assert.AreEqual(6, restored.Tier);
            Assert.AreEqual(1, rankUps);
            Assert.AreEqual(4500, bonusSeen, "the Rank 6 bonus pays from the extended bonus table");
            Assert.AreEqual(1e6 - 75000 + 4500, restored.Cash, 0.001, "the Rank 6 expansion cost is the new tier's price");
        }
    }
}
