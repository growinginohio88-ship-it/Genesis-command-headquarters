using System.Collections.Generic;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// RB-2.8.1 (movement + collision) — Mark's 2.8 playtest: "I can walk
    /// through walls, movement is so difficult its almost pointless."
    ///
    /// Root causes found in the audit (none of them in this file's gift to fix
    /// at the source — StoreViewBaron.cs / StoreLayout.cs belong to other
    /// workstreams — so this partial enforces the fix at the one point every
    /// walker passes through each frame, right after BaronModeFrame):
    ///  1. NO COLLISION ANYWHERE. Routes were followed blindly; the final
    ///     waypoint is the exact tap/drag point, so tapping inside a shelf or
    ///     past a wall walked the Baron straight through it. Drag targets
    ///     (FloorPoint, an unbounded floor-plane ray) did the same.
    ///  2. StoreLayout.Route falls back to a legacy corridor route that
    ///     ignores fixtures whenever BFS finds no path — so the Baron's
    ///     "unreachable = stay put" guard (POLISH D9) could never fire, and
    ///     shoppers/stockers got the same walk-through route.
    ///  3. Movement felt bad because BFS routes are Manhattan staircases of
    ///     cell centres (~40% longer than the direct walk, a 90° turn every
    ///     metre, first waypoint often behind him), re-routed only every
    ///     0.6 m of drag, while the follow camera re-centred on the Baron
    ///     every frame — so the floor point under a held finger kept moving
    ///     and he chased a shifting target.
    ///  4. The manager walked straight lines between his round waypoints and
    ///     the guard patrol is a fixed square (radius 2 cells) — both clipped
    ///     through shelves. Dressing props (warehouse closet partitions, wall plants,
    ///     bench, ATM, fridge) were not in any blocked grid.
    ///
    /// What this file does, every frame after the existing movement ticks:
    ///  • Baron: any FRESH route (tap, drag re-route, go-to-shelf/warehouse,
    ///    walk home) is rebuilt through Collision2D.PrepareRoute — true BFS
    ///    (never the corridor fallback), destination pulled to the nearest
    ///    standable point, staircase string-pulled into direct lines. His
    ///    position is then resolved out of fixtures/walls, so even a stale
    ///    route (layout changed mid-walk) slides along faces, never clips.
    ///    A stuck detector re-routes once, then gives up cleanly (and clears
    ///    the arrival flags, so an unreachable warehouse never fires its
    ///    picker from across the store).
    ///  • Shoppers/stockers/guards: view positions resolved out of solids
    ///    only (no wall clamp — shoppers legitimately spawn outside the
    ///    front wall and walk in through the entrance). Sim positions,
    ///    queueing and conservation are untouched; this only stops the
    ///    visible clip when a sim route cuts a corner or falls back.
    ///  • Manager: his round is walked on a real prepared route instead of
    ///    straight lines (SyncManagerView still owns dwell/waypoint order;
    ///    this file owns the path between waypoints).
    ///  • Entering Baron mode eases zoom to a readable framing if the player
    ///    was zoomed right out (exit restores their saved zoom as before).
    ///    The dead-zone follow itself lives in StoreViewCamera.StepRig.
    /// </summary>
    public partial class StoreView
    {
        // Solids are rebuilt every frame: ~60 AABBs, always in step with the
        // layout the player just changed, no invalidation bookkeeping.
        readonly List<Aabb> _solids281 = new List<Aabb>();
        readonly List<Vec2> _routeSnapshot281 = new List<Vec2>();
        Vec2 _lastBaronPos281;
        float _stuckT281;
        int _stuckCount281;
        bool _wasBaronMode281;

        // Manager routing state (his waypoint/dwell state stays in StoreView.cs).
        readonly List<Vec2> _mgrRoute281 = new List<Vec2>();
        int _mgrWaypointSeen281 = -1;
        Vec2 _mgrDest281;
        bool _mgrArrived281;

        static readonly Aabb NoBounds281 = new Aabb(-1000f, -1000f, 1000f, 1000f);

        /// <summary>Per-frame movement/collision enforcement. Hooked from
        /// StoreView.Update immediately after BaronModeFrame, so positions are
        /// corrected in the same frame they were stepped — a clip is never
        /// rendered, even for one frame.</summary>
        void Movement281Frame(float dt)
        {
            if (_sim == null) return;
            var solids = BuildSolids281();
            var bounds = Collision2D.FloorBounds(_sim.Footprint);

            BaronCollision281(dt, solids, bounds);
            PeopleCollision281(solids);
            ManagerRoute281(dt, solids, bounds);

            if (BaronMode && !_wasBaronMode281 && _zoomTarget < 1.2f)
                _zoomTarget = 1.2f; // readable Baron framing; pinch stays the player's
            _wasBaronMode281 = BaronMode;
        }

        // ------------------------------------------------------------------ solids
        List<Aabb> BuildSolids281()
        {
            var solids = Collision2D.BuildStoreSolids(_sim, _solids281);
            // View dressing that reads as solid but lives in no blocked grid.
            // Positions mirror BuildDressing (StoreView.cs) and BuildStockroom /
            // BuildImperialDressing (StoreViewVisualPass.cs) — if those move,
            // move these.
            var tier = _sim.TierDef;
            float half = tier.floorSize / 2f;
            float centreZ = -tier.floorSize * 0.25f + 1.5f;
            float backZ = centreZ - half, frontZ = _sim.Footprint.MaxZ; // RB-2.8.2 rect front
            float wallX = half - 0.55f;
            var door = _sim.Layout.DoorPos(tier);

            // The warehouse closet (RB-2.8.1, WarehouseState geometry): front
            // partition segments either side of the 1.1 m doorway, the right
            // partition, and the back-wall shelf units. The pickup stand and
            // the doorway centre line are clear of all of these by design.
            // Built from prims, so solid with or without art.
            foreach (var wall in WarehouseState.ClosetWalls(_sim.Warehouse.Level, tier.floorSize))
                solids.Add(new Aabb(wall.min.x, wall.min.z, wall.max.x, wall.max.z));

            // Campaign props by the door that read as solid (also prims).
            if (_sim.CampaignActive("flyers"))
                solids.Add(Aabb.FromCentre(new Vec2(door.x + 1.3f, frontZ - 0.7f), 0.28f, 0.16f));
            if (_sim.CampaignActive("paper"))
                solids.Add(Aabb.FromCentre(new Vec2(door.x - 1.6f, frontZ - 0.8f), 0.36f, 0.14f));

            // Put() dressing props only exist when art provides the prefab —
            // and, RB-2.8.1 blank canvas, only once setup/opening unlocks the
            // dressing. Gating the solids with the visuals means no invisible
            // bench/ATM/plant blocks the Baron on the blank floor.
            if (art == null || !DressingUnlocked281) return solids;
            // (No PlantTall back-left any more — the warehouse closet stands there.
            // No DrinksFridge solid either: its visual was removed in
            // BuildDressing, so the solid was an invisible wall.)
            solids.Add(Aabb.FromCentre(new Vec2(_sim.Footprint.MaxX - 0.55f, _sim.Footprint.MinZ + 0.6f), 0.30f, 0.30f)); // PlantRound
            solids.Add(Aabb.FromCentre(new Vec2(door.x - 1.1f, frontZ - 0.5f), 0.30f, 0.30f)); // PlantFlowering
            solids.Add(Aabb.FromCentre(new Vec2(door.x + 1.2f, frontZ - 0.7f), 0.30f, 0.30f)); // PlantRound by door
            solids.Add(Aabb.FromCentre(new Vec2(_sim.Footprint.MinX + 0.55f, frontZ - 1.6f), 0.28f, 0.55f)); // Bench
            solids.Add(Aabb.FromCentre(new Vec2(_sim.Footprint.MinX + 0.55f, frontZ - 0.6f), 0.26f, 0.26f)); // TrashBin
            solids.Add(Aabb.FromCentre(new Vec2(_sim.Footprint.MaxX - 0.55f, frontZ - 0.8f), 0.35f, 0.45f));        // ATM
            return solids;
        }

        /// <summary>Collision2D.PrepareRoute with true BFS, plus warehouse-closet
        /// awareness: the BFS grid blocks the closet footprint except its
        /// doorway column (StoreSimulation.BlockedGrid), but a column centre
        /// is not always the doorway centre, so a route whose ends are on
        /// opposite sides of the partition is still prepared in two legs
        /// through the doorway approach point — otherwise the Baron would
        /// slide along the partition (or stick head-on) instead of walking in
        /// through the door to the pickup stand.</summary>
        List<Vec2> PrepareRoute281(Vec2 start, List<Vec2> route, float radius, List<Aabb> solids, Aabb bounds)
        {
            if (route == null || route.Count == 0) return new List<Vec2>();
            var dest = route[route.Count - 1];
            int level = _sim.Warehouse.Level;
            float fs = _sim.TierDef.floorSize;
            bool startIn = WarehouseState.ClosetContains(level, fs, start);
            bool destIn = WarehouseState.ClosetContains(level, fs, dest);
            if (startIn == destIn)
                return Collision2D.PrepareRoute(start, route, radius, solids, bounds,
                    (a, b) => _sim.Layout.Grid.Route(_sim.BlockedGrid(), a, b));
            var doorOut = WarehouseState.ClosetDoorOutsidePoint(level, fs);
            var leg1 = Collision2D.PrepareRoute(start, new List<Vec2> { doorOut }, radius, solids, bounds,
                (a, b) => _sim.Layout.Grid.Route(_sim.BlockedGrid(), a, b));
            if (leg1.Count == 0) return leg1;
            var leg2 = Collision2D.PrepareRoute(doorOut, new List<Vec2> { dest }, radius, solids, bounds,
                (a, b) => _sim.Layout.Grid.Route(_sim.BlockedGrid(), a, b));
            if (leg2.Count == 0) return leg2; // doorway reachable but the far side is not: stay put
            leg1.AddRange(leg2);
            return leg1;
        }

        // ------------------------------------------------------------------ Baron
        /// <summary>RB-2.8.2 latency: prepare a just-ordered Baron route
        /// synchronously (called from RouteBaronTo, StoreViewBaron.cs), so
        /// the very first step is along the string-pulled, collision-safe
        /// route instead of the raw BFS staircase (whose first cell centre
        /// can be behind him). The snapshot is synced so BaronCollision281's
        /// fresh-route check does not prepare it a second time; that check
        /// stays as the safety net for any route set by another path.</summary>
        void PrepareBaronRouteNow281()
        {
            if (_sim == null || _baronAnim == null || _baronRoute.Count == 0) return;
            var solids = BuildSolids281();
            var bounds = Collision2D.FloorBounds(_sim.Footprint);
            var prepared = PrepareRoute281(BaronPos2, _baronRoute,
                Collision2D.BaronRadius, solids, bounds);
            _baronRoute.Clear();
            _baronRoute.AddRange(prepared);
            if (prepared.Count == 0)
            {
                _baronGoWarehouse = false;
                _baronTargetShelf = null;
                _baronReturning = false;
            }
            _stuckT281 = 0f; _stuckCount281 = 0;
            _routeSnapshot281.Clear();
            _routeSnapshot281.AddRange(_baronRoute);
        }

        void BaronCollision281(float dt, List<Aabb> solids, Aabb bounds)
        {
            if (_baronAnim == null) { _routeSnapshot281.Clear(); return; }
            var pos = BaronPos2;

            // Fresh route? The route only ever shrinks from the head as he
            // walks (StepBaronRoute pops waypoints), so anything that is not
            // a suffix of last frame's route was just ordered — sanitise it
            // before the next step is taken along it.
            if (!RouteIsSuffix281())
            {
                if (_baronRoute.Count > 0)
                {
                    var prepared = PrepareRoute281(pos, _baronRoute, Collision2D.BaronRadius, solids, bounds);
                    _baronRoute.Clear();
                    _baronRoute.AddRange(prepared);
                    if (prepared.Count == 0)
                    {
                        // Unreachable (walled off / outside): stay put and do
                        // not let the arrival logic fire for a place he never
                        // reached.
                        _baronGoWarehouse = false;
                        _baronTargetShelf = null;
                        _baronReturning = false;
                    }
                    _stuckT281 = 0f; _stuckCount281 = 0;
                }
            }

            // Resolve out of fixtures and inside the walls. Sliding comes from
            // the route direction keeping its tangential component frame to
            // frame while the normal component is pushed back out. A frame
            // hitch can step him most of a metre in one tick — far enough to
            // land past a shelf's centre and resolve out of its far side — so
            // an unusually large step is re-walked swept (MoveCircle
            // sub-steps) from last frame's resolved position. Teleports
            // (respawn/rebuild, > 1.2 m or no route) are left alone.
            Vec2 resolved;
            float frameStep = Vec2.Distance(pos, _lastBaronPos281);
            if (_baronRoute.Count > 0 && frameStep > 0.30f && frameStep < 1.2f)
                resolved = Collision2D.MoveCircle(_lastBaronPos281, pos - _lastBaronPos281,
                    Collision2D.BaronRadius, solids, bounds);
            else
                resolved = Collision2D.ResolveCircle(pos, Collision2D.BaronRadius, solids, bounds);
            if (resolved.x != pos.x || resolved.z != pos.z)
            {
                var lp = _baronAnim.transform.localPosition;
                lp.x = resolved.x; lp.z = resolved.z;
                _baronAnim.transform.localPosition = lp;
                pos = resolved;
            }

            // Stuck detector: route remains but he is not making progress
            // (layout changed under a stale route, head-on against a face).
            // Re-route once around the current layout; if still stuck, stop
            // cleanly instead of walking on the spot forever.
            if (_baronRoute.Count > 0 && dt > 0f)
            {
                float moved = Vec2.Distance(pos, _lastBaronPos281);
                if (moved < 0.35f * dt) // well under his 3.0 m/s stride
                {
                    _stuckT281 += dt;
                    if (_stuckT281 > 0.75f)
                    {
                        _stuckT281 = 0f;
                        _stuckCount281++;
                        if (_stuckCount281 >= 2)
                        {
                            _baronRoute.Clear();
                            _baronGoWarehouse = false;
                            _baronTargetShelf = null;
                            _baronReturning = false;
                        }
                        else
                        {
                            var dest = _baronRoute[_baronRoute.Count - 1];
                            var prepared = PrepareRoute281(pos, new List<Vec2> { dest },
                                Collision2D.BaronRadius, solids, bounds);
                            _baronRoute.Clear();
                            _baronRoute.AddRange(prepared);
                            if (prepared.Count == 0)
                            {
                                _baronGoWarehouse = false;
                                _baronTargetShelf = null;
                                _baronReturning = false;
                            }
                        }
                    }
                }
                else { _stuckT281 = 0f; _stuckCount281 = 0; }
            }
            else { _stuckT281 = 0f; _stuckCount281 = 0; }
            _lastBaronPos281 = pos;

            _routeSnapshot281.Clear();
            _routeSnapshot281.AddRange(_baronRoute);
        }

        bool RouteIsSuffix281()
        {
            if (_baronRoute.Count > _routeSnapshot281.Count) return false;
            int offset = _routeSnapshot281.Count - _baronRoute.Count;
            for (int i = 0; i < _baronRoute.Count; i++)
            {
                var a = _baronRoute[i];
                var b = _routeSnapshot281[offset + i];
                if (a.x != b.x || a.z != b.z) return false;
            }
            return true;
        }

        // ------------------------------------------------------------------ shoppers / stockers / guards
        /// <summary>View-only de-clipping for sim-driven walkers. Their sim
        /// routes are BFS cell centres (safe) except for the free first/last
        /// legs and the guard's fixed patrol
        /// square — all of which can put the FIGURE inside a fixture even
        /// though the sim state is fine. Resolving the figure out of solids
        /// (never clamping to the walls: shoppers spawn outside the front
        /// wall and enter through the door) stops the visible clip without
        /// touching sim positions, queueing or conservation. MovePerson
        /// re-seats the figure from the sim position next frame, so nothing
        /// accumulates.</summary>
        void PeopleCollision281(List<Aabb> solids)
        {
            foreach (var kv in _customers) ResolveFigure281(kv.Value, solids);
            foreach (var kv in _stockers) ResolveFigure281(kv.Value, solids);
            for (int i = 0; i < _guards.Count; i++) ResolveFigure281(_guards[i], solids);
        }

        static void ResolveFigure281(PersonView v, List<Aabb> solids)
        {
            if (v == null || v.root == null || !v.root.activeSelf) return;
            var lp = v.root.transform.localPosition;
            var resolved = Collision2D.ResolveCircle(new Vec2(lp.x, lp.z),
                Collision2D.PersonRadius, solids, NoBounds281);
            if (resolved.x != lp.x || resolved.z != lp.z)
            {
                lp.x = resolved.x; lp.z = resolved.z;
                v.root.transform.localPosition = lp;
            }
        }

        // ------------------------------------------------------------------ manager
        /// <summary>The manager's round, walked on a prepared route.
        /// SyncManagerView (StoreView.cs) still decides the waypoint order and
        /// dwell; it also steps him in a straight line each frame — this runs
        /// after it and overwrites that step with route-following at the same
        /// 1.15 m/s, so the net movement is the routed one. When a waypoint
        /// itself is inside a fixture (a shelf placed on the stockroom spot,
        /// say) he stops at its face and the round advances instead of
        /// dwelling forever short of an unreachable point.</summary>
        void ManagerRoute281(float dt, List<Aabb> solids, Aabb bounds)
        {
            if (_managerView == null || _managerView.root == null)
            {
                _mgrRoute281.Clear();
                _mgrWaypointSeen281 = -1;
                _mgrArrived281 = false;
                return;
            }
            var pos = new Vec2(_managerPos.x, _managerPos.z);

            if (_managerWaypoint != _mgrWaypointSeen281)
            {
                _mgrWaypointSeen281 = _managerWaypoint;
                _mgrArrived281 = false;
                var wp = ManagerWaypointPos(_managerWaypoint);
                _mgrDest281 = Collision2D.NearestFreePoint(new Vec2(wp.x, wp.z),
                    Collision2D.PersonRadius, solids, bounds);
                var prepared = PrepareRoute281(pos, new List<Vec2> { _mgrDest281 },
                    Collision2D.PersonRadius, solids, bounds);
                _mgrRoute281.Clear();
                _mgrRoute281.AddRange(prepared);
                if (_mgrRoute281.Count == 0) _mgrArrived281 = true; // already there / unreachable
            }

            if (_mgrRoute281.Count > 0 && dt > 0f)
            {
                var goal = _mgrRoute281[0];
                var delta = goal - pos;
                float dist = delta.Length;
                float step = 1.15f * dt; // SyncManagerView's pace
                if (dist <= Mathf.Max(0.06f, step))
                {
                    pos = goal;
                    _mgrRoute281.RemoveAt(0);
                    if (_mgrRoute281.Count == 0) _mgrArrived281 = true;
                }
                else
                {
                    pos = Collision2D.MoveCircle(pos, delta * (step / dist),
                        Collision2D.PersonRadius, solids, bounds);
                    _managerHeading = Mathf.Atan2(delta.x, delta.z);
                }
                _managerPos = new Vector3(pos.x, 0, pos.z);
                // Seat the figure directly (SyncManagerView already ran
                // MovePerson this frame — bob/rotation ride that call, with
                // _managerHeading updated above for the next one).
                var lp = _managerView.root.transform.localPosition;
                lp.x = pos.x; lp.z = pos.z;
                _managerView.root.transform.localPosition = lp;
                return;
            }

            // At the (possibly face-clamped) destination: hold position clear
            // of solids. If the true waypoint is further than SyncManagerView's
            // 0.06 m arrival radius, its dwell would never start — advance the
            // round ourselves after a beat.
            var resolved = Collision2D.ResolveCircle(pos, Collision2D.PersonRadius, solids, bounds);
            _managerPos = new Vector3(resolved.x, 0, resolved.z);
            var lp2 = _managerView.root.transform.localPosition;
            lp2.x = resolved.x; lp2.z = resolved.z;
            _managerView.root.transform.localPosition = lp2;
            if (_mgrArrived281)
            {
                var wp = ManagerWaypointPos(_managerWaypoint);
                if (Vec2.Distance(resolved, new Vec2(wp.x, wp.z)) > 0.06f)
                {
                    _managerDwellT = 0f;
                    _managerWaypoint = (_managerWaypoint + 1) % 4;
                    // _mgrWaypointSeen281 deliberately left stale: next frame
                    // sees the new waypoint and routes to it.
                }
            }
        }
    }
}
