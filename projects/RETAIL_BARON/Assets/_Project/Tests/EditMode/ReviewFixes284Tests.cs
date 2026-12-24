using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Tests
{
    /// <summary>Regressions for the 2.8.4 review: each test is one defect a player could hit.</summary>
    public class ReviewFixes284Tests
    {
        static StoreSimulation Store(int tier = 1, double cash = 1e6, int seed = 7)
        {
            var s = StoreSimulation.NewGameClassic(EconomyDefaults.Create(), new SystemRandom(seed));
            s.Tier = tier; s.HighestRankBonused = tier; s.RefreshGridFloor(); s.Cash = cash;
            return s;
        }

        static SaveData Json(SaveData d) => JsonUtility.FromJson<SaveData>(JsonUtility.ToJson(d));
        static StoreSimulation Reload(StoreSimulation s) => Json(SaveData.From(s, DateTime.UtcNow)).Restore(EconomyDefaults.Create(), new SystemRandom(1));

        // ------------------------------------------------------------ floor + stockroom
        [Test] public void EveryRankUpGrowsTheFloor([Values(2, 3, 4, 5, 6, 7, 8)] int tier) =>
            Assert.Greater(Store(tier).Footprint.Area, Store(tier - 1).Footprint.Area);

        [Test] public void EveryFloorTileAddsPlaceableFloor([Values(1, 2, 3, 4, 5, 6, 7, 8)] int tier)
        {
            var s = Store(tier);
            int Cells() { int n = 0; for (int x = LayoutGrid.MinCellX; x < LayoutGrid.Width; x++) for (int z = LayoutGrid.MinCellZ; z < LayoutGrid.Height; z++) if (s.Layout.Grid.InFloor(x, z)) n++; return n; }
            int first = Cells(), bought = 0;
            for (float before = s.EffectiveFloorSize; s.TryBuyFloorTile(out _); before = s.EffectiveFloorSize, bought++)
                Assert.AreEqual(before + 0.5f, s.EffectiveFloorSize, 0.001f, "tile " + (bought + 1));
            Assert.AreEqual(StoreSimulation.MaxFloorTiles, bought);
            // The grid really holds that floor: no edge is clipped by the grid's own bounds.
            var r = s.Footprint;
            Assert.IsTrue(LayoutGrid.InGrid(LayoutGrid.CellX(r.MinX), LayoutGrid.CellZ(r.MinZ)));
            Assert.IsTrue(LayoutGrid.InGrid(LayoutGrid.CellX(r.MaxX), LayoutGrid.CellZ(r.MaxZ)));
            Assert.Greater(Cells(), first);
        }

        [Test] public void TheStockroomCanBeWalkedToAtEveryRank([Values(1, 2, 3, 4, 5, 6, 7, 8)] int tier, [Values(0, 5, 12)] int tiles)
        {
            var s = Store(tier); s.Sandbox.FloorTiles = tiles; s.RefreshGridFloor();
            float fs = s.TierDef.floorSize; var stand = WarehouseState.ClosetStandPoint(fs); var door = s.Layout.DoorPos(s.TierDef);
            Assert.IsTrue(s.Footprint.Contains(stand.x, stand.z), "the pickup stand is on the shop floor");
            Assert.Greater(door.z, s.Footprint.MaxZ, "shoppers arrive outside the front wall");
            var route = s.Layout.Route(s.BlockedGrid(), door, stand);
            Assert.IsTrue(route.Count > 0 && WarehouseState.ClosetContains(s.Warehouse.Level, fs, route[route.Count - 1]));
        }

        [Test] public void FixturesOnTheNewLandSurviveAReload()
        {
            var s = Store(8);
            var sh = s.Shelves[0]; bool placed = false;
            for (int x = LayoutGrid.MinCellX; x < 0 && !placed; x++)
                for (int z = 0; z < LayoutGrid.Height && !placed; z++) placed = s.TryPlaceShelf(sh, x, z, 0, out _);
            Assert.IsTrue(placed && sh.GridX < 0, "a shelf stands west of the old grid");
            var r = Reload(s).Shelves[0];
            Assert.AreEqual((sh.GridX, sh.GridZ, true), (r.GridX, r.GridZ, r.Placed));
        }

        // ------------------------------------------------------------ selling a fixture
        [Test] public void SellingTheShelfAShopperIsHeadingToIsHarmless([NUnit.Framework.Range(1, 20)] int seed)
        {
            var s = Store(4, 1e6, seed);
            s.TryBuyUpgrade(UpgradeId.Stocker);
            var c = s.SpawnShopperNow(); Assert.IsNotNull(c);
            for (int i = 0; i < seed * 5; i++) s.Tick(0.05f); // walking, picking or queueing by now
            foreach (var sh in s.Shelves.ToList()) Assert.IsTrue(s.TrySellFixture(sh, out _));
            Assert.DoesNotThrow(() => { for (int i = 0; i < 1200; i++) s.Tick(0.05f); });
            Assert.IsFalse(s.Customers.Contains(c), "the shopper moves on");
        }

        // ------------------------------------------------------------ save / load
        [Test] public void PremiumShelvesKeepTheirRoomAndGoodsOnReload()
        {
            var s = Store(8);
            for (int d = 0; d < s.E.departments.Count; d++) s.SetFixtureStyle(d, 1);
            foreach (var kind in new[] { FixtureKind.ProduceTable, FixtureKind.OpenShelf, FixtureKind.BakeryCase, FixtureKind.ElectronicsRack, FixtureKind.AutoRack, FixtureKind.GardenBench })
            {
                var sh = s.CreateFixtureShelf(kind);
                Assert.IsTrue(s.AssignProduct(sh, sh.Slot.productIdx, out var why), why);
                sh.AddStock(sh.MaxStock, 10);
            }
            var r = Reload(s);
            CollectionAssert.AreEqual(s.Shelves.Select(x => (x.MaxStock, x.Stock)), r.Shelves.Select(x => (x.MaxStock, x.Stock)));
        }

        [Test] public void ShelfStyleChangesStandingShelvesAndLosesNoGoods()
        {
            var s = Store(8); var sh = s.Shelves[0]; int dept = s.DeptIndexOfShelf(sh), cap = sh.MaxStock;
            s.SetFixtureStyle(dept, 1);
            Assert.AreEqual(cap + 2, sh.MaxStock);
            sh.AddStock(sh.MaxStock - sh.Stock, 4);
            double cost = s.InventoryCost; int ready = s.Warehouse.Ready(sh.Product.id);
            s.SetFixtureStyle(dept, 0);
            Assert.AreEqual((cap, cap), (sh.MaxStock, sh.Stock));
            Assert.AreEqual(ready + 2, s.Warehouse.Ready(sh.Product.id));
            Assert.AreEqual(cost, s.InventoryCost, 0.001);
        }

        [Test] public void AnExtraTillBehindAShelfSurvivesReload()
        {
            var s = Store(4); s.Upg[UpgradeId.Cashier] = 2;
            Assert.IsTrue(s.TryBuyTill(out var why), why);
            // Stand a shelf in the extra till's queue band, which Build allows.
            var sh = s.Shelves[0]; bool inBand = false; var t = s.ExtraTills[0];
            for (int x = LayoutGrid.MinCellX; x < LayoutGrid.Width && !inBand; x++)
                for (int z = LayoutGrid.MinCellZ; z < LayoutGrid.Height && !inBand; z++)
                {
                    if (!s.TryPlaceShelf(sh, x, z, 0, out _)) continue;
                    var copy = s.ExtraTills[0]; s.ExtraTills.Clear();
                    inBand = s.CheckoutPlacementReason(copy.x, copy.z, copy.rotation) != null;
                    s.ExtraTills.Add(copy);
                }
            Assert.IsTrue(inBand, "found the layout the old loader rejected");
            var r = Reload(s);
            Assert.AreEqual(1, r.ExtraTills.Count);
            Assert.AreEqual((t.x, t.z, t.rotation), (r.ExtraTills[0].x, r.ExtraTills[0].z, r.ExtraTills[0].rotation));
        }

        [Test] public void AnExtraTillWithNoRoomLeftIsRefunded()
        {
            var s = Store(4); s.Upg[UpgradeId.Cashier] = 2;
            Assert.IsTrue(s.TryBuyTill(out _));
            var d = Json(SaveData.From(s, DateTime.UtcNow)); d.extraTills[0].x = -500;
            var moved = d.Restore(EconomyDefaults.Create());
            Assert.AreEqual(1, moved.ExtraTills.Count, "a bad spot moves the till, it does not delete it");
            Assert.AreEqual(d.cash, moved.Cash, 0.001);
        }

        [Test] public void WallDecorFollowsTheWallOutAndSurvivesReload()
        {
            var s = Store(3); var def = s.E.decor.First(x => x.wall);
            s.GrantDecor(def.id);
            var d = new PlacedDecor { DecorId = def.id, GridX = LayoutGrid.CellX(s.Footprint.MaxX - 0.6f), GridZ = LayoutGrid.CellZ(0f), Wall = true };
            Assert.IsTrue(s.TryPlaceDecor(d, out var why), why);
            var old = Json(SaveData.From(s, DateTime.UtcNow)); // hung on the Rank 3 wall
            for (int i = 0; i < 5; i++)
            {
                Assert.IsTrue(s.TryExpand());
                Assert.IsNull(s.DecorPlacementReason(d), "still on a wall at rank " + s.Tier);
                Assert.AreEqual(1, Reload(s).PlacedDecor.Count);
            }
            old.tier = 8;
            Assert.AreEqual(1, old.Restore(EconomyDefaults.Create()).PlacedDecor.Count, "an older save's piece re-hangs instead of dropping to the tray");
        }

        [Test] public void FloorDecorBesideALaterShelfStaysPutOnReload()
        {
            var s = Store(5); var def = s.E.decor.First(x => !x.wall && x.id != "rug"); s.GrantDecor(def.id);
            var sh = s.Shelves[0];
            // The decoration goes down first, then a shelf whose standing room it takes half of.
            foreach (var (x, z) in s.Layout.Grid.FloorCells().ToList())
            {
                var d = new PlacedDecor { DecorId = def.id, GridX = x, GridZ = z };
                if (!s.TryPlaceDecor(d, out _)) continue;
                if (s.TryPlaceShelf(sh, x, z - 1, 0, out _))
                {
                    var r = Reload(s);
                    Assert.AreEqual(1, r.PlacedDecor.Count);
                    Assert.AreEqual((x, z), (r.PlacedDecor[0].GridX, r.PlacedDecor[0].GridZ));
                    return;
                }
                s.UnplaceDecor(d);
            }
            Assert.Fail("no such layout found");
        }

        [Test] public void NoTillPlacementLeavesTheFirstTillCutOff([Values(0, 1, 2, 3)] int rot)
        {
            var s = Store(4); Assert.IsNull(s.ValidateLayout()); int accepted = 0;
            foreach (var (x, z) in s.Layout.Grid.FloorCells().ToList())
                if (s.TryPlaceCheckout(x, z, rot, out _)) { accepted++; Assert.IsNull(s.ValidateLayout(), $"first till at {x},{z} rot {rot}"); }
            Assert.Greater(accepted, 0, "the rule still leaves somewhere to put it");
            Assert.IsTrue(s.TryBuyTill(out var why), why); accepted = 0;
            foreach (var (x, z) in s.Layout.Grid.FloorCells().ToList())
                if (s.TryArrangeTill(1, x, z, rot, out _)) { accepted++; Assert.IsNull(s.ValidateLayout(), $"extra till at {x},{z} rot {rot}"); }
            Assert.Greater(accepted, 0);
        }

        [Test] public void AnOldSaveWithACutOffTillKeepsItsDecorations()
        {
            var s = Store(4); var def = s.E.decor.First(x => !x.wall && x.id != "rug"); s.GrantDecor(def.id);
            var spot = s.Layout.Grid.FloorCells().First(c => s.TryPlaceDecor(new PlacedDecor { DecorId = def.id, GridX = c.Item1, GridZ = c.Item2 }, out _));
            // Earlier versions let the till be put down facing the wall.
            s.CheckoutGridX = s.Layout.Grid.FloorCells().Max(c => c.Item1) - 1; s.CheckoutGridZ = s.Layout.Grid.FloorCells().Min(c => c.Item2); s.CheckoutRot = 2;
            s.SyncCheckout(); Assert.IsNotNull(s.ValidateLayout());
            var r = Reload(s);
            Assert.AreEqual(1, r.PlacedDecor.Count);
            Assert.AreEqual(spot, (r.PlacedDecor[0].GridX, r.PlacedDecor[0].GridZ));
        }

        [Test] public void AGrowingStockroomNeverSwallowsAFixture()
        {
            var s = Store(4); s.Warehouse.Level = 1; s.RefreshGridFloor(); var sh = s.Shelves[0];
            // Stand the shelf as close to the stockroom's corner as Build allows.
            s.Layout.Grid.FloorCells().OrderBy(c => c.Item1 + c.Item2).First(c => s.TryPlaceShelf(sh, c.Item1, c.Item2, 0, out _));
            int stock = sh.Stock;
            while (s.TryUpgradeWarehouse()) { }
            Assert.AreEqual(WarehouseState.MaxLevel, s.Warehouse.Level);
            Assert.IsTrue(sh.Placed); Assert.AreEqual(stock, sh.Stock);
            Assert.IsNull(s.ShelfPlacementReason(sh, sh.GridX, sh.GridZ, sh.Rot));
            Assert.IsNull(s.ValidateLayout());
        }

        // ------------------------------------------------------------ company, franchise, offline
        [Test] public void FranchiseKeepsBranchCountNameAndPreferencesButNothingBought()
        {
            var s = Store(8, 1e7); var co = new Company();
            Assert.IsTrue(co.TryOpen(s, 0)); Assert.IsTrue(co.TryOpen(s, 0));
            s.GoalIdx = s.E.goals.Count; s.StoreName = "Test Store";
            s.Sandbox.OfflineCapIdx = 0; s.Sandbox.MusicChoice = 2; s.Sandbox.WallColor = 3; s.Sandbox.FloorTiles = 4; s.Sandbox.CarryGear = 2;
            var n = s.OpenFranchise();
            Assert.AreEqual((2, "Test Store", 0, 2, 3), (n.BranchCount, n.StoreName, n.Sandbox.OfflineCapIdx, n.Sandbox.MusicChoice, n.Sandbox.WallColor));
            Assert.AreEqual((0, 0), (n.Sandbox.FloorTiles, n.Sandbox.CarryGear));
        }

        [Test] public void TownBusinessesPayOfflineWhileTheStoreIsClosed()
        {
            var s = Store(8); Assert.IsTrue(s.TryBuyout(s.E.rivals[0]));
            double open = s.ComputeOffline(3600).RivalProfit;
            s.StoreOpen = false;
            var o = s.ComputeOffline(3600);
            Assert.Greater(o.RivalProfit, 0); Assert.AreEqual(open, o.RivalProfit); Assert.AreEqual(0, o.StoreProfit);
            double cash = s.Cash; s.CollectOffline(o);
            Assert.AreEqual(cash + o.RivalProfit, s.Cash, 0.01);
        }

        [Test] public void SupplierChoiceMadeOnABranchVisitSticks()
        {
            var s = Store(4); var co = new Company(); Assert.IsTrue(co.TryOpen(s, 0)); var b = co.Branches[0];
            co.RefreshActive(s, b); b.CompareSuppliers = !s.CompareSuppliers; bool want = b.CompareSuppliers;
            co.PublishActive(s, b); s.Tick(0.05f); co.Tick(s, 0.05f); co.RefreshActive(s, b);
            Assert.AreEqual((want, want), (b.CompareSuppliers, s.CompareSuppliers));
        }

        [Test] public void ABranchWithoutARegisterStaysClosedAfterReload()
        {
            var s = Store(4); var co = new Company(); Assert.IsTrue(co.TryOpen(s, 0)); Assert.IsTrue(co.TryOpen(s, 0));
            Assert.IsTrue(co.Branches[0].TrySellRegister(out _));
            var d = SaveData.From(s, DateTime.UtcNow); d.branches = co.Snapshot(s, DateTime.UtcNow); d = Json(d);
            var c2 = Company.Restore(d.Restore(EconomyDefaults.Create()), d.branches);
            Assert.AreEqual((false, true), (c2.Branches[0].StoreOpen, c2.Branches[1].StoreOpen));
        }
    }
}
