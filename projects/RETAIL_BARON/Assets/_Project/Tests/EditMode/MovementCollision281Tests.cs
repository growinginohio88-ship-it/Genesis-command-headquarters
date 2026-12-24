using System;
using System.Collections.Generic;
using NUnit.Framework;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using Collision2D = RetailBaron.Simulation.Collision2D;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.1 (movement + collision) — Mark's 2.8 playtest: "I can walk
    /// through walls, movement is so difficult its almost pointless."
    ///
    /// These tests pin the fix at the pure-logic layer (Collision2D) plus one
    /// integration walk that mirrors the real per-frame loop: StepBaronRoute
    /// stepping (3.0 m/s, waypoint pop) with ResolveCircle after every step,
    /// over a route produced exactly the way the game produces it
    /// (StoreLayout.Route → Collision2D.PrepareRoute with true BFS).
    /// Acceptance: movement into a wall/fixture leaves the Baron outside it,
    /// sliding around a fixture corner works (no sticking), bounds clamp,
    /// destinations inside fixtures / beyond walls end at the face, an
    /// unreachable destination yields no route at all (never a walk-through),
    /// and the camera follow has a dead zone instead of re-centring.
    /// </summary>
    public class MovementCollision281Tests
    {
        static Economy E => EconomyDefaults.Create();
        const float R = Collision2D.BaronRadius;

        // A shelf unit at the origin, visual size (1.92 x 0.68), in an 11 m store.
        static List<Aabb> ShelfSolid() => new List<Aabb> { Aabb.FromCentre(new Vec2(0, 0), 0.96f, 0.34f) };
        static Aabb Bounds11 => Collision2D.FloorBounds(11f);

        static void AssertFree(Vec2 p, float radius, IReadOnlyList<Aabb> solids, Aabb bounds, string what)
        {
            Assert.IsTrue(Collision2D.IsFree(p, radius, solids, bounds),
                $"{what}: {p} is inside a solid or outside the walls");
        }

        /// <summary>Mirror of the live loop: step toward the route head at
        /// Baron speed, pop waypoints on arrival, resolve collision after
        /// every step. Returns the final position; asserts the body is never
        /// inside a solid or outside the bounds on any frame.</summary>
        static Vec2 WalkRoute(Vec2 start, List<Vec2> route, IReadOnlyList<Aabb> solids, Aabb bounds)
        {
            var pos = Collision2D.ResolveCircle(start, R, solids, bounds);
            var pts = new List<Vec2>(route);
            float dt = 1f / 60f;
            for (int frame = 0; frame < 60 * 30 && pts.Count > 0; frame++)
            {
                var goal = pts[0];
                var delta = goal - pos;
                float dist = delta.Length;
                float step = 3.0f * dt; // BaronWalkSpeed (RB-2.8.1: up from 2.6)
                if (dist <= Math.Max(0.09f, step)) { pos = goal; pts.RemoveAt(0); }
                else pos += delta * (step / dist);
                pos = Collision2D.ResolveCircle(pos, R, solids, bounds);
                AssertFree(pos, R, solids, bounds, $"frame {frame}");
            }
            Assert.IsEmpty(pts, "route never completed (stuck?)");
            return pos;
        }

        // ------------------------------------------------------------ walls & bounds
        [Test]
        public void MoveIntoWallStopsAtWallMinusRadius()
        {
            var bounds = Bounds11;
            var p = Collision2D.MoveCircle(new Vec2(5.0f, 0f), new Vec2(2f, 0f), R, null, bounds);
            Assert.AreEqual(bounds.MaxX - R, p.x, 0.001f);
            AssertFree(p, R, null, bounds, "pressed to east wall");
        }

        [Test]
        public void BoundsClampOnAllFourSides()
        {
            var bounds = Bounds11;
            foreach (var outside in new[]
                     {
                         new Vec2(99, 0), new Vec2(-99, 0), new Vec2(0, 99), new Vec2(0, -99),
                         new Vec2(99, 99), new Vec2(-99, -99),
                     })
            {
                var p = Collision2D.ResolveCircle(outside, R, null, bounds);
                AssertFree(p, R, null, bounds, $"clamped from {outside}");
            }
        }

        [Test]
        public void FloorBoundsMatchStoreGeometry()
        {
            // 11 m floor: x in [-5.5, 5.5], centre z = -11/4 + 1.5 = -1.25,
            // so z in [-6.75, 4.25], each shrunk by the wall margin.
            var b = Bounds11;
            Assert.AreEqual(-5.5f + Collision2D.WallMargin, b.MinX, 0.001f);
            Assert.AreEqual(5.5f - Collision2D.WallMargin, b.MaxX, 0.001f);
            Assert.AreEqual(-6.75f + Collision2D.WallMargin, b.MinZ, 0.001f);
            Assert.AreEqual(4.25f - Collision2D.WallMargin, b.MaxZ, 0.001f);
        }

        // ------------------------------------------------------------ fixtures & sliding
        [Test]
        public void MoveIntoFixtureLeavesBodyOutsideIt()
        {
            var solids = ShelfSolid();
            // Head-on into the front face from the stand side.
            var p = Collision2D.MoveCircle(new Vec2(0, 1.2f), new Vec2(0, -2f), R, solids, Bounds11);
            Assert.AreEqual(0.34f + R, p.z, 0.001f, "stopped one radius off the shelf face");
            AssertFree(p, R, solids, Bounds11, "against shelf face");
        }

        [Test]
        public void DiagonalPushSlidesAlongFixtureFace()
        {
            var solids = ShelfSolid();
            var p = new Vec2(-0.8f, 0.34f + R); // already touching the front face
            for (int i = 0; i < 30; i++)
                p = Collision2D.MoveCircle(p, new Vec2(0.04f, -0.04f), R, solids, Bounds11);
            Assert.Greater(p.x, 0.3f, "tangential travel kept while pressing into the face (no sticking)");
            Assert.AreEqual(0.34f + R, p.z, 0.01f, "normal axis held at the face");
            AssertFree(p, R, solids, Bounds11, "after slide");
        }

        [Test]
        public void SlidingAroundFixtureCornerWorks()
        {
            var solids = ShelfSolid();
            var p = new Vec2(-1.6f, 0.9f);
            for (int i = 0; i < 200; i++)
            {
                p = Collision2D.MoveCircle(p, new Vec2(0.04f, -0.04f), R, solids, Bounds11);
                Assert.GreaterOrEqual(solids[0].DistanceTo(p), R - 0.001f, $"step {i}: inside the shelf");
            }
            Assert.Greater(p.x, 1.3f, "rounded the east corner");
            Assert.Less(p.z, 0.34f, "descended past the front-face plane after the corner");
        }

        [Test]
        public void ResolvePushesCentreOutOfFixtureThroughNearestFace()
        {
            var solids = ShelfSolid();
            var p = Collision2D.ResolveCircle(new Vec2(0.2f, 0.1f), R, solids, Bounds11);
            AssertFree(p, R, solids, Bounds11, "pushed out of shelf");
            Assert.AreEqual(R, solids[0].DistanceTo(p), 0.01f, "lands one radius off the nearest face");
        }

        [Test]
        public void SegmentClearRespectsBodyRadius()
        {
            var solids = ShelfSolid();
            Assert.IsFalse(Collision2D.SegmentClear(new Vec2(-2, 0), new Vec2(2, 0), R, solids, Bounds11),
                "straight through the shelf");
            Assert.IsTrue(Collision2D.SegmentClear(new Vec2(-2, 0.34f + R + 0.01f), new Vec2(2, 0.34f + R + 0.01f), R, solids, Bounds11),
                "parallel, one radius clear of the face");
            Assert.IsFalse(Collision2D.SegmentClear(new Vec2(-2, 0.34f + R - 0.02f), new Vec2(2, 0.34f + R - 0.02f), R, solids, Bounds11),
                "parallel but shoulder inside the shelf");
            Assert.IsFalse(Collision2D.SegmentClear(new Vec2(0, 0), new Vec2(0, 99), R, solids, Bounds11),
                "leaving the store is never clear");
        }

        [Test]
        public void GapNarrowerThanBodyIsNotPassable()
        {
            var bounds = Bounds11;
            var narrow = new List<Aabb>
            {
                Aabb.FromCentre(new Vec2(-1.25f, 0), 1.0f, 0.34f),
                Aabb.FromCentre(new Vec2(1.25f, 0), 1.0f, 0.34f), // 0.5 m gap < 0.6 diameter
            };
            Assert.IsFalse(Collision2D.SegmentClear(new Vec2(0, -2), new Vec2(0, 2), R, narrow, bounds));
            var wide = new List<Aabb>
            {
                Aabb.FromCentre(new Vec2(-1.35f, 0), 1.0f, 0.34f),
                Aabb.FromCentre(new Vec2(1.35f, 0), 1.0f, 0.34f), // 0.7 m gap
            };
            Assert.IsTrue(Collision2D.SegmentClear(new Vec2(0, -2), new Vec2(0, 2), R, wide, bounds));
        }

        // ------------------------------------------------------------ destinations
        [Test]
        public void NearestFreePointInsideShelfEndsAtItsFace()
        {
            var solids = ShelfSolid();
            var p = Collision2D.NearestFreePoint(new Vec2(0, 0), R, solids, Bounds11);
            AssertFree(p, R, solids, Bounds11, "tap inside shelf");
            Assert.AreEqual(R, solids[0].DistanceTo(p), 0.01f);
        }

        [Test]
        public void NearestFreePointBeyondWallEndsInsideStore()
        {
            var p = Collision2D.NearestFreePoint(new Vec2(0, 99), R, null, Bounds11);
            AssertFree(p, R, null, Bounds11, "tap beyond the front wall");
            Assert.AreEqual(Bounds11.MaxZ - R, p.z, 0.001f);
        }

        [Test]
        public void PrepareRouteDestinationInsideShelfWalksToFaceNotThrough()
        {
            var solids = ShelfSolid();
            var start = new Vec2(0, 2.5f);
            var prepared = Collision2D.PrepareRoute(start, new List<Vec2> { new Vec2(0, 0) },
                R, solids, Bounds11);
            Assert.IsNotEmpty(prepared);
            var end = WalkRoute(start, prepared, solids, Bounds11);
            Assert.AreEqual(R, solids[0].DistanceTo(end), 0.05f, "arrived at the shelf face");
        }

        [Test]
        public void PrepareRouteUnreachableDestinationYieldsNoRoute()
        {
            // The old behaviour walked the legacy corridor route through
            // fixtures; the fix stays put instead.
            var prepared = Collision2D.PrepareRoute(new Vec2(0, 2), new List<Vec2> { new Vec2(0, -2) },
                R, ShelfSolid(), Bounds11, (a, b) => new List<Vec2>());
            Assert.IsEmpty(prepared);
        }

        [Test]
        public void PrepareRouteRebuildsWalkThroughRouteWithBfs()
        {
            // A shelf footprint on the real grid; the supplied route is the
            // legacy fallback shape (one straight leg through the shelf).
            var grid = new LayoutGrid(11f);
            var blocked = grid.BuildBlocked(LayoutGrid.Footprint(8, 8, 0));
            var centre = LayoutGrid.FootprintCentre(8, 8, 0);
            var solids = new List<Aabb> { Aabb.FromCentre(centre, 0.96f, 0.34f) };
            var start = new Vec2(centre.x - 2.5f, centre.z);
            var dest = new Vec2(centre.x + 2.5f, centre.z);
            Assert.IsFalse(Collision2D.SegmentClear(start, dest, R, solids, Bounds11),
                "precondition: the supplied route really does cross the shelf");

            var prepared = Collision2D.PrepareRoute(start, new List<Vec2> { dest }, R, solids, Bounds11,
                (a, b) => grid.Route(blocked, a, b));
            Assert.IsNotEmpty(prepared);
            var anchor = start;
            foreach (var p in prepared)
            {
                Assert.IsTrue(Collision2D.SegmentClear(anchor, p, R, solids, Bounds11),
                    $"prepared segment {anchor} -> {p} clips the shelf");
                anchor = p;
            }
            var end = WalkRoute(start, prepared, solids, Bounds11);
            Assert.Less(Vec2.Distance(end, dest), 0.2f, "arrived on the far side, around the shelf");
        }

        [Test]
        public void SmoothPathRemovesStaircaseButKeepsClearance()
        {
            var stairs = new List<Vec2> { new Vec2(0, 1), new Vec2(1, 1), new Vec2(1, 2), new Vec2(2, 2) };
            var smooth = Collision2D.SmoothPath(new Vec2(0, 0), stairs, R, null, Bounds11);
            Assert.AreEqual(1, smooth.Count, "open floor: one direct diagonal, no staircase");
            Assert.AreEqual(2f, smooth[0].x, 0.001f);
            Assert.AreEqual(2f, smooth[0].z, 0.001f);

            var solids = ShelfSolid();
            var around = new List<Vec2>
            {
                new Vec2(-1.5f, 0.8f), new Vec2(0, 0.8f), new Vec2(1.5f, 0.8f), new Vec2(1.5f, -0.8f),
            };
            var start = new Vec2(-1.5f, -0.8f);
            var smoothed = Collision2D.SmoothPath(start, around, R, solids, Bounds11);
            var anchor = start;
            foreach (var p in smoothed)
            {
                Assert.IsTrue(Collision2D.SegmentClear(anchor, p, R, solids, Bounds11),
                    $"smoothed segment {anchor} -> {p} clips the shelf");
                anchor = p;
            }
            Assert.Less(smoothed.Count, around.Count, "string-pull actually shortened the path");
        }

        // ------------------------------------------------------------ store solids
        [Test]
        public void StoreSolidsCoverShelvesAndCheckoutButNotRugOrWallDecor()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(281));
            var solids = Collision2D.BuildStoreSolids(s);
            foreach (var shelf in s.Shelves)
                if (shelf.Placed)
                    Assert.IsTrue(solids.Exists(b => b.Contains(shelf.Position)),
                        $"placed shelf at {shelf.Position} has no solid");
            Assert.IsTrue(solids.Exists(b => b.Contains(s.CheckoutPos)), "checkout has no solid");

            int before = solids.Count;
            s.PlacedDecor.Add(new PlacedDecor { DecorId = "rug", GridX = 3, GridZ = 3, Wall = false });
            s.PlacedDecor.Add(new PlacedDecor { DecorId = "banner", GridX = 4, GridZ = 3, Wall = true });
            Assert.AreEqual(before, Collision2D.BuildStoreSolids(s).Count,
                "a rug is flat and a banner hangs — neither may block walking");
            s.PlacedDecor.Add(new PlacedDecor { DecorId = "plant_round", GridX = 5, GridZ = 3, Wall = false });
            Assert.AreEqual(before + 1, Collision2D.BuildStoreSolids(s).Count,
                "a potted palm reads as solid and must block");
        }

        [Test]
        public void UnplacedRegisterLeavesNoInvisibleSolid()
        {
            // Blank-canvas start: the register is a tray fixture until placed.
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(284));
            Assert.IsTrue(Collision2D.BuildStoreSolids(s).Exists(b => b.Contains(s.CheckoutPos)),
                "placed register is solid");
            s.RegisterPlaced = false;
            Assert.IsFalse(Collision2D.BuildStoreSolids(s).Exists(b => b.Contains(s.CheckoutPos)),
                "unplaced register must not block walking");
        }

        // ------------------------------------------------------------ integration walk
        [Test]
        public void BaronWalkAcrossRealStoreNeverClipsAndArrives()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(282));
            var solids = Collision2D.BuildStoreSolids(s);
            var bounds = Collision2D.FloorBounds(s.EffectiveFloorSize);
            float size = s.TierDef.floorSize;
            float frontZ = -size * 0.25f + 1.5f + size / 2f;
            var start = new Vec2(s.Layout.DoorPos(s.TierDef).x + 1.4f, frontZ - 1.3f); // BaronEntrancePos

            // The furthest shelf stand point from the entrance.
            Shelf far = null; float best = -1;
            foreach (var shelf in s.Shelves)
            {
                if (!shelf.Placed) continue;
                float d = Vec2.Distance(start, s.StandPos(shelf));
                if (d > best) { best = d; far = shelf; }
            }
            Assert.NotNull(far);
            var dest = s.StandPos(far);

            // Exactly the live pipeline: StoreLayout.Route (true BFS; the
            // legacy corridor fallback is retired) then PrepareRoute.
            var raw = s.Layout.Route(s.BlockedGrid(), start, dest);
            var prepared = Collision2D.PrepareRoute(start, raw, R, solids, bounds,
                (a, b) => s.Layout.Grid.Route(s.BlockedGrid(), a, b));
            Assert.IsNotEmpty(prepared, "stand point of a placed shelf must be reachable");
            var end = WalkRoute(start, prepared, solids, bounds);
            Assert.Less(Vec2.Distance(end, dest), 0.2f, "arrived at the shelf stand point");
            // Interact range: standing there, the shelf is well inside the
            // 1.7 m BaronNearDist the stock prompt uses.
            Assert.Less(Vec2.Distance(end, dest), 1.7f);
        }

        [Test]
        public void BaronTapBeyondFrontWallEndsInsideStore()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(283));
            var solids = Collision2D.BuildStoreSolids(s);
            var bounds = Collision2D.FloorBounds(s.EffectiveFloorSize);
            float size = s.TierDef.floorSize;
            float frontZ = -size * 0.25f + 1.5f + size / 2f;
            var start = new Vec2(s.Layout.DoorPos(s.TierDef).x + 1.4f, frontZ - 1.3f);
            var tap = new Vec2(0, 99); // drag/tap far past the front wall
            var raw = s.Layout.Route(s.BlockedGrid(), start, tap);
            var prepared = Collision2D.PrepareRoute(start, raw, R, solids, bounds,
                (a, b) => s.Layout.Grid.Route(s.BlockedGrid(), a, b));
            Assert.IsNotEmpty(prepared);
            var end = WalkRoute(start, prepared, solids, bounds);
            AssertFree(end, R, solids, bounds, "ended inside the store");
        }

        [Test]
        public void BaronWalksThroughClosetDoorwayToPickupStand()
        {
            // RB-2.8.1 warehouse closet: partition walls with a 1.1 m doorway;
            // the pickup stand is inside. The BFS grid blocks the closet
            // footprint except its doorway column, and the live code still
            // prepares the route in two legs via the doorway approach point
            // (StoreViewMovement281.PrepareRoute281) so he centres on the
            // actual doorway — mirrored here at the pure layer.
            var solids = new List<Aabb>();
            foreach (var wall in WarehouseState.ClosetWalls(1, 11f))
                solids.Add(new Aabb(wall.min.x, wall.min.z, wall.max.x, wall.max.z));
            var bounds = Bounds11;
            var grid = new LayoutGrid(11f);
            var blocked = grid.BuildBlocked(new List<(int, int)>());
            var start = new Vec2(-2.2f, 2.95f); // Baron entrance, tier 1
            var doorOut = WarehouseState.ClosetDoorOutsidePoint(1, 11f);
            var stand = WarehouseState.ClosetStandPoint(11f);
            AssertFree(stand, R, solids, bounds, "pickup stand");
            Assert.IsTrue(Collision2D.SegmentClear(doorOut, stand, R, solids, bounds),
                "doorway centre line is walkable at Baron radius");

            var leg1 = Collision2D.PrepareRoute(start, new List<Vec2> { doorOut }, R, solids, bounds,
                (a, b) => grid.Route(blocked, a, b));
            var leg2 = Collision2D.PrepareRoute(doorOut, new List<Vec2> { stand }, R, solids, bounds,
                (a, b) => grid.Route(blocked, a, b));
            Assert.IsNotEmpty(leg1);
            Assert.IsNotEmpty(leg2);
            leg1.AddRange(leg2);
            var end = WalkRoute(start, leg1, solids, bounds);
            Assert.Less(Vec2.Distance(end, stand), 0.2f, "arrived at the pickup stand, through the door");
        }

        // ------------------------------------------------------------ camera follow
        [Test]
        public void CameraFollowHasDeadZone()
        {
            var pan = Vector2.zero;
            var baseTarget = new Vector2(0f, 0.6f);
            // Baron near the view centre: camera does not move at all.
            var target = StoreView.BaronFollowPan(pan, new Vector2(0.8f, 0.6f), baseTarget, 1.2f, 11f);
            Assert.AreEqual(pan, target, "inside the dead zone the pan target is unchanged");
            // Baron well to the east: pan shifts only by the excess past the
            // dead-zone edge (1.7/1.2 = 1.417 m), not all the way to him.
            target = StoreView.BaronFollowPan(pan, new Vector2(3f, 0.6f), baseTarget, 1.2f, 11f);
            Assert.AreEqual(3f - 1.7f / 1.2f, target.x, 0.001f);
            Assert.AreEqual(0f, target.y, 0.001f);
        }

        [Test]
        public void CameraFollowClampsPanNearStoreEdge()
        {
            var target = StoreView.BaronFollowPan(Vector2.zero, new Vector2(99f, 99f),
                Vector2.zero, 1.2f, 11f);
            Assert.AreEqual(11f * 0.52f, target.x, 0.001f);
            Assert.AreEqual(11f * 0.52f, target.y, 0.001f);
        }
    }
}
