using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.1 integration A — the wiring hooks between the blank-canvas,
    /// warehouse-closet and movement workstreams, pinned at the pure layer:
    /// the closet footprint is occupied ground for placement and blocked
    /// ground for routing (except its doorway column), the rug does not
    /// block routing, route destinations clamp to walkable ground, and the
    /// bottleneck advisor names a missing/unplaced register before anything
    /// else. Tier-1 geometry: 11 m floor, closet x[-5.5,-2.5] z[-6.75,-4.75]
    /// = grid cells cx 3..5, cz 4..6, doorway column cx 4, pickup stand
    /// (-4, -5.5) in cell (4,5).
    /// </summary>
    public class Integration281Tests
    {
        static Economy E => EconomyDefaults.Create();

        [Test]
        public void ClosetFootprintRefusesFixtureDecorTillAndGuardPost()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(2811));

            Assert.IsFalse(s.TryPlaceShelf(s.Shelves[1], 3, 5, 0, out var shelfReason));
            Assert.IsTrue(shelfReason.Contains("warehouse closet"), shelfReason);
            Assert.IsTrue(s.ShelfPlacementReason(s.Shelves[1], 4, 6, 0).Contains("warehouse closet"),
                "the doorway column is not buildable either");

            s.GrantDecor("plant_round");
            var plant = new PlacedDecor { DecorId = "plant_round", GridX = 4, GridZ = 5 };
            Assert.IsFalse(s.TryPlaceDecor(plant, out var decorReason));
            Assert.IsTrue(decorReason.Contains("warehouse closet"), decorReason);

            // Wall pieces never consulted OccupiedCells — they are refused too.
            s.GrantDecor("banner");
            var banner = new PlacedDecor { DecorId = "banner", GridX = 3, GridZ = 4, Wall = true };
            Assert.IsFalse(s.TryPlaceDecor(banner, out var bannerReason));
            Assert.IsTrue(bannerReason.Contains("warehouse closet"), bannerReason);
            Assert.IsTrue(s.DecorPlacementReason(banner).Contains("warehouse closet"));

            Assert.IsTrue(s.CheckoutPlacementReason(3, 5, 0).Contains("warehouse closet"));
            Assert.IsTrue(s.GuardPlacementReason(4, 5).Contains("warehouse closet"));
        }

        [Test]
        public void BlockedGridSealsClosetExceptDoorwayColumn()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(2812));
            var blocked = s.BlockedGrid();
            // Partition/interior cells either side of the doorway are blocked.
            Assert.IsTrue(blocked[3, 5] && blocked[5, 5], "closet interior sides blocked");
            Assert.IsTrue(blocked[3, 6] && blocked[5, 6], "front partition row blocked");
            Assert.IsTrue(blocked[3, 4] && blocked[5, 4], "back shelf row blocked");
            // The doorway column stays walkable: doorway cell and pickup stand.
            Assert.IsFalse(blocked[4, 6], "doorway cell walkable");
            Assert.IsFalse(blocked[4, 5], "pickup stand cell walkable");

            // BFS from the entrance to the pickup stand goes through the
            // doorway column and never enters a blocked cell.
            var stand = WarehouseState.ClosetStandPoint(11f);
            var route = s.Layout.Route(blocked, new Vec2(-3.6f, 4.2f), stand);
            Assert.IsNotEmpty(route, "the pickup stand is reachable through the doorway");
            bool throughDoorway = false;
            foreach (var p in route)
            {
                int cx = LayoutGrid.CellX(p.x), cz = LayoutGrid.CellZ(p.z);
                Assert.IsFalse(blocked[cx, cz], $"waypoint {p} is inside a blocked cell");
                if (cx == 4 && cz == 6) throughDoorway = true;
                if (cz <= 6) Assert.AreEqual(4, cx, $"waypoint {p} entered the closet outside the doorway column");
            }
            Assert.IsTrue(throughDoorway, "route passes through the doorway cell");
            Assert.AreEqual(stand.x, route[route.Count - 1].x, 0.001f);
            Assert.AreEqual(stand.z, route[route.Count - 1].z, 0.001f);
        }

        [Test]
        public void WarehouseUpgradeGrowsTheBlockedCloset()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(2813));
            Assert.IsFalse(s.BlockedGrid()[6, 5], "tier-1 closet ends at cx 5");
            s.Cash = 10000;
            Assert.IsTrue(s.TryUpgradeWarehouse());
            Assert.IsTrue(s.BlockedGrid()[6, 5], "the wider closet blocks cx 6 too (cache invalidated)");
            Assert.IsFalse(s.BlockedGrid()[4, 5], "doorway column unchanged by the upgrade");
        }

        [Test]
        public void RugDoesNotBlockRoutingButStillReservesItsCell()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(2814));
            s.GrantDecor("rug");
            int rx = LayoutGrid.CellX(4.5f), rz = LayoutGrid.CellZ(-5.5f);
            var rug = new PlacedDecor { DecorId = "rug", GridX = rx, GridZ = rz };
            Assert.IsTrue(s.TryPlaceDecor(rug, out var reason), reason);
            Assert.IsFalse(s.BlockedGrid()[rx, rz], "customers walk over a rug, not around it");
            // Placement still reserves the cell: no shelf on top of the rug.
            Assert.IsFalse(s.TryPlaceShelf(s.Shelves[1], rx - 1, rz, 0, out _),
                "a fixture may not stand on the rug's cell");
        }

        [Test]
        public void RouteDestinationClampsToWalkableGround()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(2815));
            var blocked = s.BlockedGrid();
            var insideShelf = s.Shelves[0].Position; // centre of a blocked footprint
            Assert.IsTrue(blocked[LayoutGrid.CellX(insideShelf.x), LayoutGrid.CellZ(insideShelf.z)],
                "precondition: the target cell really is blocked");
            var route = s.Layout.Route(blocked, new Vec2(-3.6f, 4.2f), insideShelf);
            Assert.IsNotEmpty(route);
            var end = route[route.Count - 1];
            Assert.IsFalse(blocked[LayoutGrid.CellX(end.x), LayoutGrid.CellZ(end.z)],
                "the route ends on walkable ground, not inside the shelf");
            Assert.Greater(Vec2.Distance(end, insideShelf), 0.5f,
                "the exact in-fixture point is not the destination");
        }

        [Test]
        public void BottleneckNamesTheRegisterBeforeAnythingElse()
        {
            // Blank canvas: no register at all.
            var s = StoreSimulation.NewGame(E, new SystemRandom(2816));
            var r = Bottleneck.Evaluate(s);
            Assert.AreEqual(s.CheckoutBlockReason(), r.Label);
            Assert.IsFalse(r.Ok, "a missing register never reads as running smoothly");

            // Bought but unplaced: still the register, verbatim.
            Assert.IsTrue(s.TryBuyRegister(out var why), why);
            r = Bottleneck.Evaluate(s);
            Assert.AreEqual(s.CheckoutBlockReason(), r.Label);
            Assert.IsTrue(r.Label.Contains("Place your cash register"), r.Label);

            // Sold mid-game with an empty shelf also screaming: register wins.
            var classic = StoreSimulation.NewGameClassic(E, new SystemRandom(2817));
            classic.Shelves[0].Stock = 0;
            Assert.IsTrue(classic.TrySellRegister(out why), why);
            r = Bottleneck.Evaluate(classic);
            Assert.AreEqual(classic.CheckoutBlockReason(), r.Label);
            Assert.IsFalse(r.Ok);
        }

        [Test]
        public void RegisterBannerClearsImmediatelyWhenRegisterPlaced()
        {
            // Regression: the HUD anti-flicker hold kept the stale
            // "No cash register" banner over a placed register.
            var s = StoreSimulation.NewGame(E, new SystemRandom(2818));
            var blocked = Bottleneck.Evaluate(s);
            Assert.IsTrue(blocked.Urgent, "missing register is urgent");
            Assert.IsTrue(s.TryBuyRegister(out var why), why);
            Assert.IsTrue(Bottleneck.Evaluate(s).Urgent, "unplaced register is urgent");
            Assert.IsTrue(s.TryPlaceCheckout(s.CheckoutGridX, s.CheckoutGridZ,
                s.CheckoutRot, out why), why);
            var clear = Bottleneck.Evaluate(s);
            Assert.IsFalse(clear.Urgent);
            Assert.IsFalse(clear.Label.Contains("cash register"), clear.Label);
            Assert.IsTrue(Bottleneck.SwitchImmediately(true, clear),
                "clearing a checkout block bypasses the anti-flicker hold");
            Assert.IsTrue(Bottleneck.SwitchImmediately(false, blocked),
                "a checkout block appearing bypasses the hold too");
            Assert.IsFalse(Bottleneck.SwitchImmediately(false, clear),
                "ordinary bottleneck churn still waits out the hold");
        }
    }
}
