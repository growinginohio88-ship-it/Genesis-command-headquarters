using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.2 Phase 2 — selectable expansion parcels, exterior hooks and
    /// the front-wall cutaway math. Purchase / insufficient funds /
    /// prerequisites, footprint-placement-pathing after expansion, save
    /// round-trip (incl. pre-Phase-2 saves loading at current size), economy
    /// sanity, and the fade states.
    /// </summary>
    public class Expansion282Tests
    {
        static StoreSimulation Fresh(double cash = 100000)
        {
            var s = StoreSimulation.NewGame(EconomyDefaults.Create(), new SystemRandom(282));
            s.Cash = cash;
            return s;
        }

        // ------------------------------------------------------------ purchase rules
        [Test]
        public void BuySectionExtendsFootprintAndCapsImmediately()
        {
            var s = Fresh();
            var before = s.Footprint;
            int fixtures = s.MaxShelvesNow, customers = s.MaxCustomersNow;
            Assert.IsTrue(s.TryBuySection(SectionId.EastWing, out var why), why);
            Assert.AreEqual(before.MaxX + 3f, s.Footprint.MaxX, 0.001f, "east edge +3 m");
            Assert.AreEqual(before.MinX, s.Footprint.MinX, 0.001f);
            Assert.AreEqual(before.MinZ, s.Footprint.MinZ, 0.001f);
            Assert.AreEqual(before.MaxZ, s.Footprint.MaxZ, 0.001f, "front/street line never moves");
            Assert.AreEqual(fixtures + 2, s.MaxShelvesNow);
            Assert.AreEqual(customers + 2, s.MaxCustomersNow);
            Assert.AreEqual(100000 - 900, s.Cash, 0.001);
            // The grid itself agrees — placement reads the same rectangle.
            Assert.AreEqual(s.Footprint.MaxX, s.Layout.Grid.FloorRect.MaxX, 0.001f);
        }

        [Test]
        public void InsufficientFundsAndPrerequisitesArePlainReasons()
        {
            var poor = Fresh(100);
            Assert.IsFalse(poor.TryBuySection(SectionId.WestNook, out var why));
            StringAssert.Contains("Not enough cash", why);
            Assert.AreEqual(100, poor.Cash, 0.001, "no charge on refusal");
            Assert.AreEqual(0, poor.SectionsOwned);

            var s = Fresh();
            Assert.IsFalse(s.TryBuySection(SectionId.EastWingII, out why));
            StringAssert.Contains("East Wing", why, "prerequisite named");
            Assert.IsTrue(s.TryBuySection(SectionId.EastWing, out why), why);
            Assert.IsFalse(s.TryBuySection(SectionId.EastWing, out why));
            StringAssert.Contains("already yours", why);
            Assert.IsTrue(s.TryBuySection(SectionId.EastWingII, out why), why);
            Assert.AreEqual(11.5f, s.Footprint.MaxX, 0.001f);
        }

        [Test]
        public void EveryParcelDirectionExtendsItsOwnEdge()
        {
            var s = Fresh();
            var b = s.Footprint;
            Assert.IsTrue(s.TryBuySection(SectionId.WestNook, out _));
            Assert.AreEqual(-8.5f, s.Footprint.MinX, 0.001f);
            Assert.IsTrue(s.TryBuySection(SectionId.BackHall, out _));
            Assert.AreEqual(-9.75f, s.Footprint.MinZ, 0.001f);
            Assert.AreEqual(b.MaxZ, s.Footprint.MaxZ, 0.001f, "front line fixed");
            Assert.AreEqual(4, s.SectionFixtureBonus);
            Assert.AreEqual(4, s.SectionCustomerBonus);
        }

        [Test]
        public void PreviewGainMatchesTheRealGain()
        {
            var s = Fresh();
            foreach (var id in new[] { SectionId.WestNook, SectionId.BackHall, SectionId.EastWing })
            {
                float areaBefore = s.Footprint.Area;
                var (gain, strip, unlocks) = s.SectionPreview(id);
                Assert.Greater(gain, 20f, id + " is a real strip of floor at starter size");
                Assert.AreEqual(gain, strip.Area, 0.01f, "outline strip = gained area");
                StringAssert.Contains("fixture slots", unlocks);
                Assert.IsTrue(s.TryBuySection(id, out _));
                Assert.AreEqual(areaBefore + gain, s.Footprint.Area, 0.01f);
            }
        }

        [Test]
        public void RankGrowthNeverShrinksAnExpandedStore()
        {
            var s = Fresh();
            Assert.IsTrue(s.TryBuySection(SectionId.WestNook, out _));
            Assert.IsTrue(s.TryBuySection(SectionId.BackHall, out _));
            var expanded = s.Footprint;
            // Rank up through the ladder: footprint edges only move outward.
            for (int i = 0; i < 4; i++)
            {
                Assert.IsTrue(s.TryExpand(), "rank " + (s.Tier + 1));
                Assert.LessOrEqual(s.Footprint.MinX, expanded.MinX + 0.001f);
                Assert.LessOrEqual(s.Footprint.MinZ, expanded.MinZ + 0.001f);
                Assert.GreaterOrEqual(s.Footprint.MaxX, expanded.MaxX - 0.001f);
                expanded = s.Footprint;
            }
        }

        // ------------------------------------------------------------ placement + pathing
        [Test]
        public void NewFloorIsImmediatelyPlaceableAndPathable()
        {
            var s = StoreSimulation.NewGameClassic(EconomyDefaults.Create(), new SystemRandom(283));
            s.Cash = 100000;
            // A cell deep in the not-yet-owned east plot is off-floor today...
            int ax = LayoutGrid.CellX(6.5f), az = LayoutGrid.CellZ(-2f);
            var probe = s.Shelves[0];
            Assert.IsNotNull(s.ShelfPlacementReason(probe, ax, az, 0), "east plot not owned yet");
            // ...and legal the beat the East Wing is bought.
            Assert.IsTrue(s.TryBuySection(SectionId.EastWing, out var why), why);
            Assert.IsNull(s.ShelfPlacementReason(probe, ax, az, 0),
                "immediately placeable after purchase");
            Assert.IsTrue(s.TryPlaceShelf(probe, ax, az, 0, out why), why);
            // BFS routes a walker from the door to the new wing's stand cell.
            var door = s.Layout.DoorPos(s.TierDef);
            var stand = s.StandPos(probe);
            var route = s.Layout.Route(s.BlockedGrid(), door, stand);
            Assert.IsNotEmpty(route, "path into the expanded wing exists");
            var end = route[route.Count - 1];
            Assert.Less(Vec2.Distance(end, stand), 1.5f, "route ends at the shelf stand");
            // Collision bounds cover the wing too.
            var bounds = Collision2D.FloorBounds(s.Footprint);
            Assert.Greater(bounds.MaxX, 8f);
            Assert.IsTrue(Collision2D.IsFree(new Vec2(7.5f, -4f), Collision2D.BaronRadius,
                new System.Collections.Generic.List<Aabb>(), bounds));
        }

        [Test]
        public void ExpansionNeverStrandsPlacedFixtures()
        {
            var s = StoreSimulation.NewGameClassic(EconomyDefaults.Create(), new SystemRandom(284));
            s.Cash = 100000;
            var placed = new System.Collections.Generic.List<(Shelf sh, int x, int z, int r)>();
            foreach (var sh in s.Shelves) if (sh.Placed) placed.Add((sh, sh.GridX, sh.GridZ, sh.Rot));
            Assert.IsNotEmpty(placed);
            foreach (var id in new[] { SectionId.WestNook, SectionId.BackHall, SectionId.EastWing,
                                       SectionId.EastWingII, SectionId.GrandEastHall })
                Assert.IsTrue(s.TryBuySection(id, out var why), why);
            foreach (var (sh, x, z, r) in placed)
            {
                Assert.IsTrue(sh.Placed, "fixture still placed");
                Assert.AreEqual(x, sh.GridX); Assert.AreEqual(z, sh.GridZ); Assert.AreEqual(r, sh.Rot);
                Assert.IsTrue(s.Layout.Grid.InFloor(x, z), "its cells are still on the floor");
            }
        }

        // ------------------------------------------------------------ save round-trip
        [Test]
        public void SectionsPersistThroughSaveRoundTrip()
        {
            var s = Fresh();
            Assert.IsTrue(s.TryBuySection(SectionId.BackHall, out _));
            Assert.IsTrue(s.TryBuySection(SectionId.EastWing, out _));
            s.Sandbox.ParkingTier = 2; s.Sandbox.SignTier = 3;
            var restored = SaveData.From(s, DateTime.UtcNow).Restore(s.E);
            Assert.AreEqual(s.Sandbox.SectionsMask, restored.Sandbox.SectionsMask);
            Assert.AreEqual(s.Footprint.MaxX, restored.Footprint.MaxX, 0.001f);
            Assert.AreEqual(s.Footprint.MinZ, restored.Footprint.MinZ, 0.001f);
            Assert.AreEqual(s.MaxShelvesNow, restored.MaxShelvesNow);
            Assert.AreEqual(2, restored.Sandbox.ParkingTier);
            Assert.AreEqual(3, restored.Sandbox.SignTier);
            // And the restored grid really has the bigger floor.
            Assert.IsTrue(restored.Layout.Grid.InFloor(LayoutGrid.CellX(7f), LayoutGrid.CellZ(-2f)));
        }

        [Test]
        public void PrePhase2SaveLoadsAtCurrentSize()
        {
            // A save with no Phase 2 fields (mask absent = 0) restores the
            // exact base footprint — no phantom expansion, no shrink.
            var s = Fresh();
            var save = SaveData.From(s, DateTime.UtcNow);
            save.sandbox.SectionsMask = 0; save.sandbox.ParkingTier = 0; save.sandbox.SignTier = 0;
            var restored = save.Restore(s.E);
            var baseRect = ExpansionSections.BaseRect(restored.EffectiveFloorSize);
            Assert.AreEqual(baseRect.MinX, restored.Footprint.MinX, 0.001f);
            Assert.AreEqual(baseRect.MaxX, restored.Footprint.MaxX, 0.001f);
            Assert.AreEqual(baseRect.MinZ, restored.Footprint.MinZ, 0.001f);
            Assert.AreEqual(baseRect.MaxZ, restored.Footprint.MaxZ, 0.001f);
            // A damaged mask is sanitised, not trusted.
            save.sandbox.SectionsMask = ~0;
            var healed = save.Restore(s.E);
            Assert.AreEqual(ExpansionSections.Count, healed.SectionsOwned);
        }

        // ------------------------------------------------------------ economy sanity
        [Test]
        public void SectionCostsSitSensiblyInTheEconomy()
        {
            var e = EconomyDefaults.Create();
            Assert.AreEqual(260, e.startingCash);
            int first = ExpansionSections.Def(SectionId.WestNook).cost;
            Assert.Greater(first, e.startingCash,
                "first parcel is not buyable from starting cash — a few good days first");
            Assert.Less(first, e.tiers[1].expandCost,
                "but it lands before the first rank-up ($750)");
            // Monotone ladder, aspirational top, all below the final rank.
            int prev = 0;
            foreach (var d in ExpansionSections.Defs)
            {
                Assert.Greater(d.cost, prev, d.name);
                prev = d.cost;
            }
            Assert.Greater(ExpansionSections.Def(SectionId.GrandEastHall).cost, e.tiers[3].expandCost);
            Assert.Less(ExpansionSections.Def(SectionId.GrandEastHall).cost, e.tiers[4].expandCost);
        }

        // ------------------------------------------------------------ front-wall cutaway
        [Test]
        public void FrontWallFadeStates()
        {
            // Zoomed all the way out: facade solid. Gameplay zoom: gone.
            Assert.AreEqual(1f, CameraMath.FrontWallAlpha(CameraMath.MinZoom, false), 0.001f);
            Assert.AreEqual(1f, CameraMath.FrontWallAlpha(CameraMath.FrontWallFullZoom, false), 0.001f);
            Assert.AreEqual(0f, CameraMath.FrontWallAlpha(1f, false), 0.001f);
            Assert.AreEqual(0f, CameraMath.FrontWallAlpha(CameraMath.MaxZoom, false), 0.001f);
            // Exterior view always shows the shopfront.
            Assert.AreEqual(1f, CameraMath.FrontWallAlpha(1f, true), 0.001f);
            // Mid-fade is strictly between, and the curve is monotone (no popping).
            float prev = 1f;
            for (float z = CameraMath.MinZoom; z <= CameraMath.MaxZoom; z += 0.02f)
            {
                float a = CameraMath.FrontWallAlpha(z, false);
                Assert.LessOrEqual(a, prev + 0.0001f, "monotone at zoom " + z);
                Assert.GreaterOrEqual(a, 0f); Assert.LessOrEqual(a, 1f);
                prev = a;
            }
            float mid = CameraMath.FrontWallAlpha(
                (CameraMath.FrontWallFullZoom + CameraMath.FrontWallGoneZoom) / 2f, false);
            Assert.AreEqual(0.5f, mid, 0.01f);
        }

        // ------------------------------------------------------------ hooks
        [Test]
        public void ExteriorAndLightingHooksReadTheFootprint()
        {
            Assert.AreEqual(6, ExteriorHooks.BayCountForTier(0));
            Assert.AreEqual(8, ExteriorHooks.BayCountForTier(1));
            Assert.AreEqual(11, ExteriorHooks.BayCountForTier(2));
            Assert.AreEqual(14, ExteriorHooks.BayCountForTier(3));
            Assert.AreEqual(14, ExteriorHooks.BayCountForTier(99), "clamped");
            Assert.AreEqual(SignTiers.TierForMarketing(0), ExteriorHooks.EffectiveSignTier(0, 0));
            Assert.AreEqual(2, ExteriorHooks.EffectiveSignTier(3, 0), "explicit tier wins");

            var s = Fresh();
            var small = s.LightingAnchorsNow();
            Assert.IsNotEmpty(small);
            foreach (var p in small) Assert.IsTrue(s.Footprint.Contains(p.x, p.z, 0.5f));
            Assert.IsTrue(s.TryBuySection(SectionId.EastWing, out _));
            var big = s.LightingAnchorsNow();
            Assert.Greater(big.Count, small.Count, "anchors grow with the footprint");
            foreach (var p in big) Assert.IsTrue(s.Footprint.Contains(p.x, p.z, 0.5f));
            Assert.IsNotEmpty(ExpansionSections.ExteriorLampAnchors(s.Footprint));
        }
    }
}
