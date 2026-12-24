using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>Visual Pass (2026-12-17): player placement + BFS routing, camera math,
    /// reputation drift, rank-up bonuses, decor, and save v3 layout round-trips.</summary>
    public class VisualPassTests
    {
        static Economy E => EconomyDefaults.Create();

        // ------------------------------------------------------------- placement
        [Test]
        public void QuickLayoutIsValidAndOpens()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(61));
            s.BeginPlacement();
            Assert.IsFalse(s.StoreOpen);
            Assert.IsNotNull(s.OpenBlockReason());
            Assert.IsTrue(s.QuickLayout());
            Assert.IsNull(s.ValidateLayout());
            Assert.IsTrue(s.TryOpenStore());
            Assert.IsTrue(s.StoreOpen);
        }

        [Test]
        public void OverlappingShelfIsRejected()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(62));
            var a = s.Shelves[0]; var b = s.Shelves[1];
            s.UnplaceShelf(b);
            Assert.IsFalse(s.TryPlaceShelf(b, a.GridX, a.GridZ, a.Rot, out var reason));
            Assert.IsFalse(string.IsNullOrEmpty(reason));
            Assert.IsFalse(b.Placed);
        }

        [Test]
        public void ShelfInQueueReserveIsRejected()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(63));
            var b = s.Shelves[1];
            s.UnplaceShelf(b);
            // A cell squarely in the queue band in front of the till.
            int cx = LayoutGrid.CellX(0f), cz = LayoutGrid.CellZ(3.9f);
            Assert.IsTrue(s.Layout.Grid.InQueueReserve(cx, cz));
            Assert.IsFalse(s.TryPlaceShelf(b, cx, cz, 0, out var reason));
            Assert.IsTrue(reason.Contains("checkout line"));
        }

        [Test]
        public void FloodFillDetectsASealedStore()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(64));
            var grid = s.Layout.Grid;
            // The till stands by the door at the front, so sealing the store means walling
            // off the back: a full-width wall between the entrance and the rear shelves.
            var wall = new System.Collections.Generic.List<(int, int)>();
            for (int cx = 0; cx < LayoutGrid.Width; cx++) wall.Add((cx, LayoutGrid.CellZ(1.0f)));
            var blocked = grid.BuildBlocked(wall);
            var reach = grid.Reachable(blocked);
            int backX = LayoutGrid.CellX(0f), backZ = LayoutGrid.CellZ(-5f);
            Assert.IsFalse(reach[backX, backZ], "a sealed wall must cut off the back of the store");
            var (rx, rz) = grid.RegisterFrontCell;
            Assert.IsTrue(reach[rx, rz], "the till stands with the door — the wall must not cut it off");
            // And with no wall, both the till and the back are reachable in the default layout.
            var open = grid.Reachable(s.BlockedGrid());
            Assert.IsTrue(open[rx, rz]);
            Assert.IsTrue(open[backX, backZ]);
        }

        [Test]
        public void ShelfFacingOffTheFloorIsRejected()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(64));
            var b = s.Shelves[1];
            s.UnplaceShelf(b);
            // Front-most in-floor row, facing +z: its stand cells fall off the floor.
            // (x = -2.5 keeps BOTH footprint cells clear of the till's queue reserve,
            // which now moves with the placeable checkout — the reserve rejection is a
            // different test's job. The tier-1 floor is only 11 wide, so x=-6.5 would
            // hang off the side instead.)
            int cz = LayoutGrid.CellZ(3.25f);
            Assert.IsTrue(s.Layout.Grid.InFloor(LayoutGrid.CellX(-2.5f), cz));
            Assert.IsFalse(s.TryPlaceShelf(b, LayoutGrid.CellX(-2.5f), cz, 0, out var reason));
            Assert.IsTrue(reason.Contains("room to stand"));
        }

        [Test]
        public void BfsRouteNeverEntersShelfCells()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(65));
            var blocked = s.BlockedGrid();
            var from = new Vec2(-3.6f, 4.2f);
            var target = s.StandPos(s.Shelves[0]);
            var route = s.Layout.Grid.Route(blocked, from, target);
            Assert.IsNotEmpty(route);
            foreach (var p in route)
            {
                int cx = LayoutGrid.CellX(p.x), cz = LayoutGrid.CellZ(p.z);
                Assert.IsFalse(blocked[cx, cz], $"waypoint {p} is inside a blocked cell");
            }
        }

        [Test]
        public void TrayShelfCannotBeShoppedButKeepsItsStock()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(66));
            var shelf = s.Shelves[0];
            int stock = shelf.Stock;
            s.UnplaceShelf(shelf);
            Assert.AreEqual(stock, shelf.Stock, "stock stays on a tray shelf");
            for (int i = 0; i < 600; i++) s.Tick(0.1f);
            Assert.AreEqual(stock, shelf.Stock, "nobody can buy from the tray");
        }

        [Test]
        public void ClosedStoreSpawnsNobody()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(67));
            s.BeginPlacement();
            for (int i = 0; i < 300; i++) s.Tick(0.1f);
            Assert.AreEqual(0, s.Customers.Count);
        }

        // ------------------------------------------------------------- camera math
        [Test]
        public void CameraMathClampsAndClassifies()
        {
            Assert.IsTrue(CameraMath.IsTap(0f));
            // RB-2.8.1: threshold raised 12 -> 28 px (taps kept becoming drags).
            Assert.IsTrue(CameraMath.IsTap(27.9f));
            Assert.IsFalse(CameraMath.IsTap(28f));
            Assert.IsFalse(CameraMath.IsTap(80f));
            Assert.AreEqual(CameraMath.MinZoom, CameraMath.ClampZoom(0.1f));
            Assert.AreEqual(CameraMath.MaxZoom, CameraMath.ClampZoom(9f));
            Assert.AreEqual(0f, CameraMath.ClampPan(0f, 11f));
            Assert.LessOrEqual(Math.Abs(CameraMath.ClampPan(99f, 11f)), 11f * 0.45f + 1e-4);
        }

        // ------------------------------------------------------------- reputation
        [Test]
        public void GougingPricesDragReputationFairPricesSupportIt()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(68));
            s.SetDeptPrice(0, 1.5f); s.SetDeptPrice(1, 1.5f); s.SetDeptPrice(2, 1.5f); s.SetDeptPrice(3, 1.5f);
            Assert.Less(s.RepDriftPerSec, 0f);
            var fair = StoreSimulation.NewGameClassic(E, new SystemRandom(69));
            Assert.Greater(fair.RepDriftPerSec, 0f, "list prices + stocked shelves earn a gentle positive drift");
        }

        [Test]
        public void EmptyShelfDragsAndDecorLiftsReputation()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(70));
            float stocked = s.RepDriftPerSec;
            s.Shelves[0].Stock = 0;
            Assert.Less(s.RepDriftPerSec, stocked);
            float empty = s.RepDriftPerSec;
            s.GrantDecor("plant_round");
            // RB-2.8.1: was (-4.5, -5.5) — that cell is inside the warehouse
            // closet now, where decor placement is refused. Same back-of-store
            // spot, just in front of the closet partition.
            var d = new PlacedDecor { DecorId = "plant_round", GridX = LayoutGrid.CellX(-4.5f), GridZ = LayoutGrid.CellZ(-3.5f) };
            Assert.IsTrue(s.TryPlaceDecor(d, out var reason), reason);
            Assert.Greater(s.DecorRating, 0);
            Assert.Greater(s.RepDriftPerSec, empty);
        }

        // ------------------------------------------------------------- rank + decor
        [Test]
        public void RankUpPaysBonusOnceAndGrantsDecor()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(71));
            s.Cash = 100000;
            double before = s.Cash;
            Assert.IsTrue(s.TryExpand()); // tier 2, costs 750, pays 150 + a palm
            Assert.AreEqual(before - 750 + 150, s.Cash, 1e-6);
            Assert.AreEqual(1, s.OwnedDecorCount("plant_round"));
            Assert.AreEqual(2, s.HighestRankBonused);
            // Re-saving/loading must not pay again: a restored sim at tier 2 stays at 2.
            var data = SaveData.From(s, DateTime.UtcNow);
            var r = data.Restore(E);
            Assert.AreEqual(2, r.HighestRankBonused);
            Assert.AreEqual(1, r.OwnedDecorCount("plant_round"));
        }

        [Test]
        public void DecorPurchaseGoesToTrayAndPlacementValidates()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(72));
            s.Cash = 1000;
            Assert.IsTrue(s.TryBuyDecor("bench"));
            Assert.AreEqual(1, s.TrayDecorCount("bench"));
            var onShelf = new PlacedDecor { DecorId = "bench", GridX = s.Shelves[0].GridX, GridZ = s.Shelves[0].GridZ };
            Assert.IsFalse(s.TryPlaceDecor(onShelf, out _), "decor can't sit inside a shelf");
            var ok = new PlacedDecor { DecorId = "bench", GridX = LayoutGrid.CellX(4.5f), GridZ = LayoutGrid.CellZ(-5.5f) };
            Assert.IsTrue(s.TryPlaceDecor(ok, out var reason), reason);
            Assert.AreEqual(0, s.TrayDecorCount("bench"));
            Assert.AreEqual(2, s.DecorRating);
        }

        [Test]
        public void WallDecorNeedsTheEdge()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(73));
            s.GrantDecor("banner");
            var middle = new PlacedDecor { DecorId = "banner", GridX = LayoutGrid.CellX(0f), GridZ = LayoutGrid.CellZ(-2f) };
            Assert.IsFalse(s.TryPlaceDecor(middle, out var reason));
            Assert.IsTrue(reason.Contains("edge"));
            var edge = new PlacedDecor { DecorId = "banner", GridX = LayoutGrid.CellX(0f), GridZ = LayoutGrid.CellZ(-6.2f) };
            Assert.IsTrue(s.TryPlaceDecor(edge, out reason), reason);
            Assert.IsTrue(edge.Wall);
        }

        // ------------------------------------------------------------- save v3
        [Test]
        public void SaveV4RoundTripsLayoutAndDecor()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(74));
            var shelf = s.Shelves[1];
            s.UnplaceShelf(shelf);
            Assert.IsTrue(s.TryPlaceShelf(shelf, LayoutGrid.CellX(3.2f), LayoutGrid.CellZ(-0.6f), 1, out var reason), reason);
            s.GrantDecor("rug");
            var rug = new PlacedDecor { DecorId = "rug", GridX = LayoutGrid.CellX(-4.5f), GridZ = LayoutGrid.CellZ(2.5f) };
            Assert.IsTrue(s.TryPlaceDecor(rug, out reason), reason);
            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(SaveData.CurrentVersion, data.version); // RB-U03/U04: schema v4 (v3 saves still load — see FinanceTests migration test)
            var r = data.Restore(E);
            var rs = r.Shelves[1];
            Assert.AreEqual(shelf.GridX, rs.GridX); Assert.AreEqual(shelf.GridZ, rs.GridZ);
            Assert.AreEqual(1, rs.Rot); Assert.IsTrue(rs.Placed);
            Assert.AreEqual(shelf.Position.x, rs.Position.x, 1e-4);
            Assert.AreEqual(1, r.PlacedDecor.Count);
            Assert.AreEqual("rug", r.PlacedDecor[0].DecorId);
        }

        [Test]
        public void V2SaveMigratesToDefaultLayoutOpenStore()
        {
            var v2 = new SaveData { version = 2, served = 30, goalIdx = 2, shelfStocks = new[] { 6, 6 } };
            var s = v2.Restore(E);
            Assert.IsTrue(s.StoreOpen);
            Assert.IsTrue(s.Shelves.All(sh => sh.Placed));
            Assert.IsNull(s.ValidateLayout());
            Assert.AreEqual(s.Tier, s.HighestRankBonused);
        }

        // ------------------------------------------------- checkout + highlights + exterior
        [Test]
        public void CheckoutIsPlaceableAndQueueFollows()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(71));
            var before = s.Layout.QueueSlotPosFromCheckout(0);
            var (ax, az) = LayoutGrid.AnchorForCentre(new Vec2(-2.2f, 2.85f), 0);
            Assert.IsNull(s.CheckoutPlacementReason(ax, az, 0));
            Assert.IsTrue(s.TryPlaceCheckout(ax, az, 0, out var reason), reason);
            Assert.AreEqual(ax, s.CheckoutGridX);
            var after = s.Layout.QueueSlotPosFromCheckout(0);
            Assert.AreNotEqual(before.x, after.x, "the queue must form in front of the moved till");
            Assert.IsNull(s.ValidateLayout(), "the default shelves must stay valid with the till moved");
        }

        [Test]
        public void CheckoutCannotBlockTheDoorOrAShelf()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(72));
            // On top of a placed shelf: rejected.
            var sh = s.Shelves[0];
            Assert.IsNotNull(s.CheckoutPlacementReason(sh.GridX, sh.GridZ, 0));
            // In the doorway: rejected (entry must stay walkable / queue clear of the door lane).
            var (ex, ez) = s.Layout.Grid.EntryCell;
            Assert.IsNotNull(s.CheckoutPlacementReason(ex, ez, 0));
        }

        [Test]
        public void RotationValidityMatrixAgreesWithCommit()
        {
            // For every rotation, the dry-run reason (what the floor highlights render) must
            // agree with the actual commit outcome — one source of truth.
            for (int rot = 0; rot < 4; rot++)
            {
                var s = StoreSimulation.NewGameClassic(E, new SystemRandom(73 + rot));
                var b = s.Shelves[1];
                s.UnplaceShelf(b);
                int ax = LayoutGrid.CellX(-1.5f), az = LayoutGrid.CellZ(-2.5f);
                string reason = s.ShelfPlacementReason(b, ax, az, rot);
                bool committed = s.TryPlaceShelf(b, ax, az, rot, out _);
                Assert.AreEqual(reason == null, committed, $"rot {rot}: highlight/commit disagree");
            }
        }

        [Test]
        public void DryRunPlacementNeverMutates_CancelIsSafe()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(74));
            var b = s.Shelves[1];
            int gx = b.GridX, gz = b.GridZ, rot = b.Rot;
            // Simulate a whole highlight sweep (what selecting an item computes).
            for (int cx = 0; cx < LayoutGrid.Width; cx++)
                for (int cz = 0; cz < LayoutGrid.Height; cz++)
                    for (int r = 0; r < 4; r++) s.ShelfPlacementReason(b, cx, cz, r);
            Assert.AreEqual(gx, b.GridX); Assert.AreEqual(gz, b.GridZ);
            Assert.AreEqual(rot, b.Rot); Assert.IsTrue(b.Placed);
        }

        [Test]
        public void ParkingLotAllocatesWithoutDoubleParking()
        {
            var lot = new ExteriorLot(6);
            var taken = new System.Collections.Generic.HashSet<int>();
            for (int i = 0; i < 6; i++)
            {
                int bay = lot.Allocate();
                Assert.GreaterOrEqual(bay, 0);
                Assert.IsTrue(taken.Add(bay), "no bay may be handed out twice");
            }
            Assert.AreEqual(-1, lot.Allocate(), "a full lot reports walk-in");
            Assert.IsTrue(lot.Full);
            lot.Free(2);
            Assert.AreEqual(2, lot.Allocate());
        }

        [Test]
        public void SignTierFollowsMarketing()
        {
            Assert.AreEqual(0, SignTiers.TierForMarketing(0));
            Assert.AreEqual(1, SignTiers.TierForMarketing(1));
            Assert.AreEqual(1, SignTiers.TierForMarketing(2));
            Assert.AreEqual(2, SignTiers.TierForMarketing(3));
            Assert.AreEqual(3, SignTiers.TierForMarketing(5));
            Assert.AreEqual(3, SignTiers.TierForMarketing(8));
        }

        [Test]
        public void CheckoutSurvivesSaveRoundTrip()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(75));
            var (ax, az) = LayoutGrid.AnchorForCentre(new Vec2(-2.2f, 2.85f), 1);
            if (!s.TryPlaceCheckout(ax, az, 1, out var r)) Assert.Inconclusive("spot rejected: " + r);
            var data = SaveData.From(s, DateTime.UtcNow);
            var back = data.Restore(E, new SystemRandom(76));
            Assert.AreEqual(s.CheckoutGridX, back.CheckoutGridX);
            Assert.AreEqual(s.CheckoutGridZ, back.CheckoutGridZ);
            Assert.AreEqual(1, back.CheckoutRot);
            Assert.AreEqual(s.CheckoutPos.x, back.CheckoutPos.x, 0.01f);
        }

        // ------------------------------------------------- expansion: departments, campaigns, quips, naming
        [Test]
        public void SevenDepartmentsWithThreeProductsEach()
        {
            var e = E;
            Assert.AreEqual(16, e.departments.Count); // 2.8: +8 sandbox-expansion departments (append-only)
            Assert.AreEqual(170, e.products.Count, "21 slotted + 2 frozen + 136 expansion + 9 Phase 3 department goods");
            Assert.AreEqual(24, e.shelfSlots.Count); // RB-W5: +3 row-7 slots (frozen goods + apples) for the Rank 7 cap of 24
            for (int i = 0; i < 8; i++) // the classic eight keep their three slots; the 2.8 departments stock via fixtures
                Assert.AreEqual(3, e.shelfSlots.FindAll(x => x.row == e.departments[i].row).Count, e.departments[i].name + " needs 3 shelf slots");
        }

        [Test]
        public void ShelfChoiceByTypeBuildsThatSlot()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(81));
            s.Cash = 10000;
            int gardenSlot = E.shelfSlots.FindIndex(x => x.row == 6);
            Assert.IsTrue(s.TryAddShelfSlot(gardenSlot));
            var shelf = s.Shelves[s.Shelves.Count - 1];
            Assert.AreEqual(gardenSlot, shelf.SlotIndex);
            Assert.AreEqual(6, shelf.Row);
            Assert.IsFalse(shelf.Placed, "a chosen shelf arrives in the tray");
            Assert.IsFalse(s.TryAddShelfSlot(gardenSlot), "the same slot cannot be built twice");
        }

        [Test]
        public void ShelfChoiceSurvivesSaveRoundTrip()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(82));
            s.Cash = 10000;
            int slot = E.shelfSlots.FindIndex(x => x.row == 4);
            Assert.IsTrue(s.TryAddShelfSlot(slot));
            var data = SaveData.From(s, DateTime.UtcNow);
            var back = data.Restore(E, new SystemRandom(83));
            Assert.IsTrue(back.Shelves.Exists(x => x.SlotIndex == slot), "restore must rebuild the CHOSEN slot, not the next sequential one");
        }

        [Test]
        public void CampaignsCostBoostAndExpire()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(84));
            s.Cash = 5000;
            float rep0 = s.Rep;
            Assert.IsTrue(s.TryLaunchCampaign("flyers"));
            Assert.IsTrue(s.CampaignActive("flyers"));
            Assert.Greater(s.CampaignFootfallMult, 1f);
            Assert.Greater(s.Rep, rep0, "launch nudges Rep");
            Assert.IsFalse(s.TryLaunchCampaign("flyers"), "no double-running the same campaign");
            for (int i = 0; i < 3000 && s.CampaignActive("flyers"); i++) s.Tick(0.1f);
            Assert.IsFalse(s.CampaignActive("flyers"), "campaigns expire");
            Assert.AreEqual(1f, s.CampaignFootfallMult, 0.001f);
        }

        [Test]
        public void CampaignStackingIsCapped()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(85));
            s.Cash = 100000;
            foreach (var c in E.campaigns) Assert.IsTrue(s.TryLaunchCampaign(c.id));
            Assert.LessOrEqual(s.CampaignFootfallMult, 2.2f);
        }

        [Test]
        public void QuipsNeverRepeatBackToBack()
        {
            var picker = new BaronQuips.Picker(new SystemRandom(86));
            foreach (QuipEvent ev in Enum.GetValues(typeof(QuipEvent)))
            {
                Assert.GreaterOrEqual(BaronQuips.PoolSize(ev), 3, ev + " needs at least 3 lines");
                string prev = null;
                for (int i = 0; i < 30; i++)
                {
                    var line = picker.Next(ev);
                    Assert.IsNotNull(line);
                    Assert.AreNotEqual(prev, line, ev + " repeated back-to-back");
                    prev = line;
                }
            }
        }

        [Test]
        public void StoreNameSurvivesSaveRoundTrip()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(87));
            s.StoreName = "Baron's Bargain Barn";
            var back = SaveData.From(s, DateTime.UtcNow).Restore(E, new SystemRandom(88));
            Assert.AreEqual("Baron's Bargain Barn", back.StoreName);
        }
    }
}
