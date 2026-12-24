using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.1 — warehouse as a closet (Mark's 2.8 playtest: "The warehouse
    /// should start as a little closet with a shelf in the back where you get
    /// the goods that are purchased for the business"). Pins the pure half of
    /// the workstream: the closet geometry the view builds and collision
    /// wires against (WarehouseState's closet section), the stock→crates
    /// mapping the back shelf shows, and that the sim underneath — capacity,
    /// overflow refusal, save schema v5 — is exactly as it was. The room
    /// itself is view-only and derived from Level + floor size; nothing here
    /// is persisted.
    /// </summary>
    public class WarehouseCloset281Tests
    {
        static Economy E => EconomyDefaults.Create();
        const float Tier1Floor = 11f; // EconomyDefaults tier 1

        static bool InAnyWall(int level, float floorSize, Vec2 p)
        {
            foreach (var (_, min, max) in WarehouseState.ClosetWalls(level, floorSize))
                if (p.x >= min.x && p.x <= max.x && p.z >= min.z && p.z <= max.z) return true;
            return false;
        }

        // ---------------------------------------------------------- geometry

        [Test]
        public void Tier1ClosetIsALittleRoomWithOneBackShelf()
        {
            Assert.AreEqual(3.0f, WarehouseState.ClosetWidthFor(1), 0.001f);
            Assert.AreEqual(2.0f, WarehouseState.ClosetDepthFor(1), 0.001f);
            Assert.AreEqual(1, WarehouseState.ShelfUnitsFor(1), "one shelf unit at game start");
            Assert.AreEqual(16, WarehouseState.CrateSlotsFor(1));
            // Back-left corner of the tier-1 store.
            var origin = WarehouseState.ClosetOrigin(Tier1Floor);
            Assert.AreEqual(-5.5f, origin.x, 0.001f);
            Assert.AreEqual(-6.75f, origin.z, 0.001f);
            // Pickup stand: inside the room, in front of the back shelf,
            // centred on the doorway so the walk-in is a straight line.
            var stand = WarehouseState.ClosetStandPoint(Tier1Floor);
            Assert.AreEqual(-4.0f, stand.x, 0.001f);
            Assert.AreEqual(-5.5f, stand.z, 0.001f);
            Assert.IsTrue(WarehouseState.ClosetContains(1, Tier1Floor, stand), "the stand is inside the closet");
            var doorOut = WarehouseState.ClosetDoorOutsidePoint(1, Tier1Floor);
            Assert.AreEqual(stand.x, doorOut.x, 0.001f, "doorway, stand and shelf share one centre line");
            Assert.IsFalse(WarehouseState.ClosetContains(1, Tier1Floor, doorOut), "the approach point is outside the room");
        }

        [Test]
        public void DoorwayIsTheOnlyWayInAndTheStandIsNeverInsideAWall()
        {
            for (int level = 1; level <= WarehouseState.MaxLevel; level++)
            {
                float d = WarehouseState.ClosetDepthFor(level);
                float w = WarehouseState.ClosetWidthFor(level);
                var stand = WarehouseState.ClosetStandPoint(Tier1Floor);
                Assert.IsFalse(InAnyWall(level, Tier1Floor, stand), $"level {level}: stand clear of walls/shelf");
                // The doorway centre line, from outside to the stand, crosses no wall.
                for (float v = d + 0.55f; v >= WarehouseState.ClosetStandV; v -= 0.1f)
                {
                    var p = WarehouseState.ClosetPoint(Tier1Floor, WarehouseState.ClosetDoorCentreU, v);
                    Assert.IsFalse(InAnyWall(level, Tier1Floor, p), $"level {level}: doorway path clear at v={v:0.0}");
                }
                // The front partition either side of the doorway is solid.
                Assert.IsTrue(InAnyWall(level, Tier1Floor, WarehouseState.ClosetPoint(Tier1Floor, 0.4f, d)),
                    $"level {level}: front-left partition solid");
                Assert.IsTrue(InAnyWall(level, Tier1Floor, WarehouseState.ClosetPoint(Tier1Floor, w - 0.4f, d)),
                    $"level {level}: front-right partition solid");
                // The right partition is solid; the back shelf footprint is solid.
                Assert.IsTrue(InAnyWall(level, Tier1Floor, WarehouseState.ClosetPoint(Tier1Floor, w, d / 2f)),
                    $"level {level}: right partition solid");
                Assert.IsTrue(InAnyWall(level, Tier1Floor, WarehouseState.ClosetPoint(Tier1Floor, WarehouseState.ClosetShelfCentreU, 0.3f)),
                    $"level {level}: back shelf footprint solid");
            }
        }

        [Test]
        public void UpgradesGrowTheRoomButNeverMoveTheDoorwayShelfOrStand()
        {
            float prevW = 0, prevD = 0;
            int prevUnits = 0, prevSlots = 0;
            for (int level = 1; level <= WarehouseState.MaxLevel; level++)
            {
                Assert.GreaterOrEqual(WarehouseState.ClosetWidthFor(level), prevW, "width never shrinks");
                Assert.GreaterOrEqual(WarehouseState.ClosetDepthFor(level), prevD, "depth never shrinks");
                Assert.GreaterOrEqual(WarehouseState.ShelfUnitsFor(level), prevUnits);
                Assert.GreaterOrEqual(WarehouseState.CrateSlotsFor(level), prevSlots);
                prevW = WarehouseState.ClosetWidthFor(level);
                prevD = WarehouseState.ClosetDepthFor(level);
                prevUnits = WarehouseState.ShelfUnitsFor(level);
                prevSlots = WarehouseState.CrateSlotsFor(level);
                // The learned loop is invariant: same stand at every tier.
                var stand = WarehouseState.ClosetStandPoint(Tier1Floor);
                Assert.AreEqual(-4.0f, stand.x, 0.001f);
                Assert.AreEqual(-5.5f, stand.z, 0.001f);
            }
            Assert.AreEqual(2, WarehouseState.ShelfUnitsFor(3), "the second shelf arrives with the Warehouse tier");
            Assert.AreEqual(2, WarehouseState.ShelfUnitsFor(4));
        }

        // ---------------------------------------------------------- stock → crates

        [Test]
        public void ShelfCratesReflectReadyStockAtEveryTier()
        {
            // Empty warehouse, empty shelf — at every tier.
            for (int level = 1; level <= WarehouseState.MaxLevel; level++)
                Assert.AreEqual(0, WarehouseState.VisibleCrates(0, level), $"level {level} empty");
            // One purchased batch (12) at Tier 1 fills half the back shelf.
            Assert.AreEqual(8, WarehouseState.VisibleCrates(WarehouseState.BatchSize, 1));
            // Full warehouse, full shelf; recovered-goods overflow clamps at full.
            for (int level = 1; level <= WarehouseState.MaxLevel; level++)
            {
                int slots = WarehouseState.CrateSlotsFor(level);
                Assert.AreEqual(slots, WarehouseState.VisibleCrates(WarehouseState.CapacityFor(level), level),
                    $"level {level} full");
                Assert.AreEqual(slots, WarehouseState.VisibleCrates(WarehouseState.CapacityFor(level) + 50, level),
                    $"level {level} overflow clamps");
                Assert.AreEqual(1, WarehouseState.VisibleCrates(1, level), $"level {level}: any goods show");
                // Monotonic: more ready stock never shows fewer crates.
                int prev = 0;
                for (int ready = 0; ready <= WarehouseState.CapacityFor(level); ready++)
                {
                    int n = WarehouseState.VisibleCrates(ready, level);
                    Assert.GreaterOrEqual(n, prev, $"level {level} ready {ready}");
                    prev = n;
                }
            }
            // In-transit staging: one pale crate per incoming batch, capped.
            Assert.AreEqual(0, WarehouseState.IncomingCrates(0));
            Assert.AreEqual(1, WarehouseState.IncomingCrates(WarehouseState.BatchSize));
            Assert.AreEqual(2, WarehouseState.IncomingCrates(WarehouseState.BatchSize + 1));
            Assert.AreEqual(4, WarehouseState.IncomingCrates(10000));
        }

        [Test]
        public void PurchasedGoodsArriveOnTheClosetShelfAndLeaveWhenStocked()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(281));
            s.Cash = 10000;
            var shelf = s.Shelves[0];
            var product = shelf.Product;
            Assert.AreEqual(0, s.Warehouse.VisibleCrateCount, "game start: the closet shelf is empty");
            Assert.AreEqual(0, s.Warehouse.IncomingCrateCount);

            Assert.IsTrue(s.TryOrderWarehouse(product), "batch ordered for the business");
            Assert.AreEqual(0, s.Warehouse.VisibleCrateCount, "in transit is not on the shelf yet");
            Assert.AreEqual(1, s.Warehouse.IncomingCrateCount, "one batch staged by the doorway");

            for (int i = 0; i < 200; i++) s.Tick(0.1f); // Standard delivery: 12 s
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready(product.id), "goods arrived");
            Assert.AreEqual(8, s.Warehouse.VisibleCrateCount, "the back shelf now shows the batch");
            Assert.AreEqual(0, s.Warehouse.IncomingCrateCount, "staging cleared on arrival");
            var breakdown = s.Warehouse.ReadyBreakdown();
            Assert.AreEqual(1, breakdown.Count);
            Assert.AreEqual(product.id, breakdown[0].productId, "crate labels name the real goods");
            Assert.AreEqual(WarehouseState.BatchSize, breakdown[0].units);

            // Stocking the shop shelf draws the closet down by exactly what moved.
            shelf.Stock = 0; shelf.StockCost = 0;
            int moved = s.RestockShelf(shelf);
            Assert.AreEqual(shelf.MaxStock, moved);
            Assert.AreEqual(WarehouseState.BatchSize - moved, s.Warehouse.ReadyUnits);
            Assert.AreEqual(WarehouseState.VisibleCrates(s.Warehouse.ReadyUnits, 1),
                s.Warehouse.VisibleCrateCount, "crates follow the remaining stock");
        }

        [Test]
        public void CapacityAndOverflowRulesAreUnchangedByTheCloset()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(282));
            s.Cash = 1e6;
            var product = s.Shelves[0].Product;
            Assert.IsTrue(s.TryOrderWarehouse(product));
            Assert.IsTrue(s.TryOrderWarehouse(product), "two batches exactly fill the 24-unit closet");
            Assert.IsFalse(s.TryOrderWarehouse(product), "a third batch still does not fit");
            Assert.AreEqual(24, s.Warehouse.Used);
            Assert.AreEqual(0, s.Warehouse.Free);
            Assert.IsFalse(s.Warehouse.IsOverCapacity);
            for (int i = 0; i < 200; i++) s.Tick(0.1f);
            Assert.AreEqual(16, s.Warehouse.VisibleCrateCount, "a full closet shows a full shelf");
        }

        [Test]
        public void SaveRoundTripIsUnaffectedSchemaStaysV5()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(283));
            s.Cash = 10000;
            var product = s.Shelves[0].Product;
            Assert.IsTrue(s.TryOrderWarehouse(product));
            for (int i = 0; i < 200; i++) s.Tick(0.1f);
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready(product.id));
            Assert.AreEqual(8, s.Warehouse.VisibleCrateCount);

            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(5, data.version, "no save format change for the closet");
            // The classic store is OPEN while the delivery lands, so a
            // shopper may be holding unpaid units of this product at save
            // time (seed 283: exactly one). SaveData snapshots in-bag goods
            // as pendingReturns and Restore returns them to the warehouse —
            // deliberately, so a reload neither erases inventory nor
            // duplicates a sale. The round trip therefore conserves units
            // rather than reproducing the ready count exactly: restored
            // ready = ready at save + in-bag units returned.
            int returned = 0;
            foreach (var lot in data.pendingReturns)
                if (lot.productId == product.id) returned += lot.units;
            var r = data.Restore(E);
            Assert.AreEqual(1, r.Warehouse.Level);
            Assert.AreEqual(WarehouseState.BatchSize + returned, r.Warehouse.Ready(product.id),
                "warehouse goods survive, plus any in-bag units handed back");
            Assert.AreEqual(s.Shelves[0].Stock, r.Shelves[0].Stock,
                "shelf stock is neither duplicated nor lost");
            Assert.AreEqual(WarehouseState.VisibleCrates(r.Warehouse.ReadyUnits, 1),
                r.Warehouse.VisibleCrateCount, "the restored closet shows the same shelf");
        }
    }
}
