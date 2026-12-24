using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.8.1 (movement + collision) — one axis-aligned box on the store floor.
    /// Solids are VISUAL footprints (what the player sees), not placement cells:
    /// a shelf unit renders 1.9 x 0.62 m inside its 2x1 placement footprint, so
    /// colliding against the full cell would leave a ~0.2 m invisible wall in
    /// front of every shelf. Pure C# (no UnityEngine) — unit-tested in EditMode.
    /// </summary>
    public struct Aabb
    {
        public float MinX, MinZ, MaxX, MaxZ;

        public Aabb(float minX, float minZ, float maxX, float maxZ)
        {
            MinX = minX; MinZ = minZ; MaxX = maxX; MaxZ = maxZ;
        }

        public static Aabb FromCentre(Vec2 centre, float halfX, float halfZ) =>
            new Aabb(centre.x - halfX, centre.z - halfZ, centre.x + halfX, centre.z + halfZ);

        public Vec2 Centre => new Vec2((MinX + MaxX) * 0.5f, (MinZ + MaxZ) * 0.5f);
        public float HalfX => (MaxX - MinX) * 0.5f;
        public float HalfZ => (MaxZ - MinZ) * 0.5f;

        public Aabb Inflated(float r) => new Aabb(MinX - r, MinZ - r, MaxX + r, MaxZ + r);

        public bool Contains(Vec2 p) => p.x >= MinX && p.x <= MaxX && p.z >= MinZ && p.z <= MaxZ;

        public Vec2 ClosestPoint(Vec2 p) => new Vec2(
            Math.Max(MinX, Math.Min(MaxX, p.x)),
            Math.Max(MinZ, Math.Min(MaxZ, p.z)));

        /// <summary>Distance from a point to the box (0 when inside).</summary>
        public float DistanceTo(Vec2 p) => Vec2.Distance(p, ClosestPoint(p));

        public override string ToString() => $"[{MinX:0.00}..{MaxX:0.00}]x[{MinZ:0.00}..{MaxZ:0.00}]";
    }

    /// <summary>
    /// RB-2.8.1 — circle-vs-AABB collision for everybody who walks the floor.
    ///
    /// Why this exists (Mark's 2.8 playtest: "I can walk through walls"): nobody
    /// ever collided with anything. The Baron, shoppers and stockers followed
    /// BFS cell-centre routes whose final waypoint is the EXACT destination —
    /// tap/drag past a wall or inside a shelf and the last leg walks straight
    /// through it; when BFS found no path, StoreLayout.Route silently fell
    /// back to a legacy corridor route that ignores fixtures entirely; the
    /// manager and the guard patrol walked straight lines / a fixed square
    /// with no routing at all. This helper is the one place that answers
    /// "can a body of radius r stand / walk here", so the view layer can
    /// sanitise routes (PrepareRoute) and resolve positions (ResolveCircle /
    /// MoveCircle) without scattering checks.
    ///
    /// Sliding, not sticking: MoveCircle integrates one axis at a time and
    /// ResolveCircle pushes out along the shortest escape, so pressing
    /// diagonally into a shelf face keeps the tangential component — the body
    /// slides along the face and around the corner instead of freezing.
    /// </summary>
    public static class Collision2D
    {
        /// <summary>Body radii (metres). The Baron renders at 1.15x (~1.82 m tall,
        /// carry box in front) so he gets a touch more than a shopper. Both are
        /// well under the 0.5 m half-cell the BFS routes keep from fixture cells,
        /// so routed walkers never scrape; the radius only bites on the free
        /// first/last legs and on direct (drag) movement.</summary>
        public const float BaronRadius = 0.30f;
        public const float PersonRadius = 0.27f;

        /// <summary>Extra inset from the floor edge so a body pressed to a wall
        /// does not visually merge with the skirting/pilasters.</summary>
        public const float WallMargin = 0.08f;

        const float Eps = 0.001f;

        /// <summary>The walkable rectangle for a floor of this size (the floor is
        /// centred at z = -size/4 + 1.5, matching LayoutGrid/StoreView), already
        /// shrunk by <see cref="WallMargin"/>; ResolveCircle insets it further by
        /// the body radius.</summary>
        public static Aabb FloorBounds(float floorSize)
            => FloorBounds(ExpansionSections.BaseRect(floorSize));

        /// <summary>RB-2.8.2 Phase 2: walkable bounds for the live footprint
        /// rectangle (base square ∪ owned parcels), shrunk by WallMargin.</summary>
        public static Aabb FloorBounds(FootprintRect r) =>
            new Aabb(r.MinX + WallMargin, r.MinZ + WallMargin,
                     r.MaxX - WallMargin, r.MaxZ - WallMargin);

        /// <summary>Can a body of this radius stand at p (inside the walls, clear
        /// of every solid)?</summary>
        public static bool IsFree(Vec2 p, float radius, IReadOnlyList<Aabb> solids, Aabb bounds)
        {
            if (p.x < bounds.MinX + radius - Eps || p.x > bounds.MaxX - radius + Eps ||
                p.z < bounds.MinZ + radius - Eps || p.z > bounds.MaxZ - radius + Eps)
                return false;
            if (solids != null)
                for (int i = 0; i < solids.Count; i++)
                    if (solids[i].DistanceTo(p) < radius - Eps) return false;
            return true;
        }

        static Vec2 ClampToBounds(Vec2 p, float radius, Aabb bounds)
        {
            float loX = bounds.MinX + radius, hiX = bounds.MaxX - radius;
            float loZ = bounds.MinZ + radius, hiZ = bounds.MaxZ - radius;
            p.x = loX > hiX ? (bounds.MinX + bounds.MaxX) * 0.5f : Math.Max(loX, Math.Min(hiX, p.x));
            p.z = loZ > hiZ ? (bounds.MinZ + bounds.MaxZ) * 0.5f : Math.Max(loZ, Math.Min(hiZ, p.z));
            return p;
        }

        /// <summary>Push a body out of every solid and inside the walls. Iterates
        /// a few passes so corners (two solids, or a solid near a wall) settle;
        /// the wall clamp runs last each pass because the bounds are hard — a
        /// body must never end up outside the store.</summary>
        public static Vec2 ResolveCircle(Vec2 pos, float radius, IReadOnlyList<Aabb> solids, Aabb bounds)
        {
            var p = pos;
            for (int pass = 0; pass < 3; pass++)
            {
                if (solids != null)
                    for (int i = 0; i < solids.Count; i++)
                        p = PushOut(p, radius, solids[i]);
                p = ClampToBounds(p, radius, bounds);
            }
            return p;
        }

        static Vec2 PushOut(Vec2 p, float radius, Aabb box)
        {
            var closest = box.ClosestPoint(p);
            float dx = p.x - closest.x, dz = p.z - closest.z;
            float dist2 = dx * dx + dz * dz;
            if (dist2 > radius * radius) return p;
            if (dist2 > 1e-8f)
            {
                float dist = (float)Math.Sqrt(dist2);
                return new Vec2(closest.x + dx / dist * radius, closest.z + dz / dist * radius);
            }
            // Centre inside (or exactly on) the box: escape through the nearest
            // face, landing one radius beyond it.
            float toLeft = p.x - (box.MinX - radius);
            float toRight = (box.MaxX + radius) - p.x;
            float toBack = p.z - (box.MinZ - radius);
            float toFront = (box.MaxZ + radius) - p.z;
            float min = Math.Min(Math.Min(toLeft, toRight), Math.Min(toBack, toFront));
            if (min == toLeft) p.x = box.MinX - radius;
            else if (min == toRight) p.x = box.MaxX + radius;
            else if (min == toBack) p.z = box.MinZ - radius;
            else p.z = box.MaxZ + radius;
            return p;
        }

        /// <summary>Move a body by delta with collision: axis-separated
        /// integration, so a diagonal push into a face slides along it (the
        /// blocked axis stops at the face, the free axis keeps its full travel)
        /// and corners round instead of catching. Sub-stepped at half a radius
        /// so a large delta (frame hitch, low fps) cannot tunnel through a
        /// fixture and resolve out of its far side.</summary>
        public static Vec2 MoveCircle(Vec2 pos, Vec2 delta, float radius, IReadOnlyList<Aabb> solids, Aabb bounds)
        {
            float longest = Math.Max(Math.Abs(delta.x), Math.Abs(delta.z));
            int steps = Math.Max(1, (int)Math.Ceiling(longest / Math.Max(0.01f, radius * 0.5f)));
            var sub = delta * (1f / steps);
            var p = pos;
            for (int i = 0; i < steps; i++)
            {
                p = ResolveCircle(new Vec2(p.x + sub.x, p.z), radius, solids, bounds);
                p = ResolveCircle(new Vec2(p.x, p.z + sub.z), radius, solids, bounds);
            }
            return p;
        }

        /// <summary>Can a body of this radius walk the straight segment a→b?
        /// Tests the segment against every solid inflated by the radius (a hair
        /// under, so grazing at exactly one radius counts as clear) and requires
        /// both ends inside the walls — the bounds rectangle is convex, so the
        /// whole segment then stays inside.</summary>
        public static bool SegmentClear(Vec2 a, Vec2 b, float radius, IReadOnlyList<Aabb> solids, Aabb bounds)
        {
            if (!InsideInset(a, radius, bounds) || !InsideInset(b, radius, bounds)) return false;
            if (solids == null) return true;
            float r = Math.Max(0f, radius - Eps);
            for (int i = 0; i < solids.Count; i++)
                if (SegmentHitsBox(a, b, solids[i].Inflated(r))) return false;
            return true;
        }

        static bool InsideInset(Vec2 p, float radius, Aabb bounds) =>
            p.x >= bounds.MinX + radius - Eps && p.x <= bounds.MaxX - radius + Eps &&
            p.z >= bounds.MinZ + radius - Eps && p.z <= bounds.MaxZ - radius + Eps;

        /// <summary>Slab test: does segment a→b pass through the box interior?
        /// Merely touching a face/corner (zero-length overlap) is not a hit.</summary>
        static bool SegmentHitsBox(Vec2 a, Vec2 b, Aabb box)
        {
            float dx = b.x - a.x, dz = b.z - a.z;
            float tMin = 0f, tMax = 1f;
            if (Math.Abs(dx) < 1e-9f)
            {
                if (a.x <= box.MinX || a.x >= box.MaxX) return false;
            }
            else
            {
                float t1 = (box.MinX - a.x) / dx, t2 = (box.MaxX - a.x) / dx;
                if (t1 > t2) { float t = t1; t1 = t2; t2 = t; }
                tMin = Math.Max(tMin, t1); tMax = Math.Min(tMax, t2);
                if (tMin >= tMax) return false;
            }
            if (Math.Abs(dz) < 1e-9f)
            {
                if (a.z <= box.MinZ || a.z >= box.MaxZ) return false;
            }
            else
            {
                float t1 = (box.MinZ - a.z) / dz, t2 = (box.MaxZ - a.z) / dz;
                if (t1 > t2) { float t = t1; t1 = t2; t2 = t; }
                tMin = Math.Max(tMin, t1); tMax = Math.Min(tMax, t2);
                if (tMin >= tMax) return false;
            }
            return tMax > 0f && tMin < 1f;
        }

        /// <summary>The nearest point a body can actually stand: clamp into the
        /// store, push out of solids, and if that is still trapped (wedged
        /// between a fixture and a wall), search expanding rings for the first
        /// free spot. This is what turns "tap inside a shelf / beyond the wall"
        /// into "walk to its face / to the wall" instead of through it.</summary>
        public static Vec2 NearestFreePoint(Vec2 p, float radius, IReadOnlyList<Aabb> solids, Aabb bounds)
        {
            var clamped = ClampToBounds(p, radius, bounds);
            var resolved = ResolveCircle(clamped, radius, solids, bounds);
            if (IsFree(resolved, radius, solids, bounds)) return resolved;
            for (float ring = 0.25f; ring <= 2.5f; ring += 0.25f)
                for (int k = 0; k < 16; k++)
                {
                    float ang = k * (float)Math.PI / 8f;
                    var cand = ClampToBounds(new Vec2(clamped.x + (float)Math.Cos(ang) * ring,
                                                      clamped.z + (float)Math.Sin(ang) * ring), radius, bounds);
                    if (IsFree(cand, radius, solids, bounds)) return cand;
                }
            return resolved; // nowhere free nearby (degenerate layout): best effort
        }

        /// <summary>String-pull a waypoint list: from the anchor, jump to the
        /// furthest waypoint reachable in a straight clear line. Turns the BFS
        /// staircase (Manhattan cell centres, ~40% longer than the direct walk
        /// and full of 90° turns — a big part of why movement felt bad) into
        /// direct diagonals that still keep one body-radius off every fixture.
        /// A waypoint with no clear segment at all is kept as-is; the per-frame
        /// ResolveCircle slides the body along the face toward it.</summary>
        public static List<Vec2> SmoothPath(Vec2 start, IReadOnlyList<Vec2> pts, float radius,
                                            IReadOnlyList<Aabb> solids, Aabb bounds)
        {
            var result = new List<Vec2>();
            if (pts == null || pts.Count == 0) return result;
            var anchor = start;
            int i = 0;
            while (i < pts.Count)
            {
                int furthest = -1;
                for (int j = pts.Count - 1; j >= i; j--)
                    if (SegmentClear(anchor, pts[j], radius, solids, bounds)) { furthest = j; break; }
                if (furthest < 0) furthest = i; // keep progress; collision slide handles the leg
                result.Add(pts[furthest]);
                anchor = pts[furthest];
                i = furthest + 1;
            }
            return result;
        }

        /// <summary>Nearest standable point to p, approached FROM a walker at
        /// `from`. Plain NearestFreePoint escapes a solid through its nearest
        /// face, which for a tap at a shelf's centre is a coin flip between
        /// the front and back faces (equal depth) — and PushOut's tie-break
        /// chose the BACK, so the route's final waypoint sat behind the shelf
        /// and the Baron pressed the front face forever, never arriving
        /// (MovementCollision281Tests). Here every face of every solid the
        /// destination is buried in is a candidate; a face the walker can
        /// reach in a straight clear line always beats one through the solid,
        /// then nearest-to-the-tap wins. Tapping a shelf walks to the face
        /// you are looking at.</summary>
        static Vec2 NearestFreePointFrom(Vec2 from, Vec2 p, float radius,
                                         IReadOnlyList<Aabb> solids, Aabb bounds)
        {
            var clamped = ClampToBounds(p, radius, bounds);
            if (IsFree(clamped, radius, solids, bounds)) return clamped;
            Vec2 best = default;
            float bestScore = float.MaxValue;
            bool found = false;
            void Consider(Vec2 cand)
            {
                cand = ClampToBounds(cand, radius, bounds);
                if (!IsFree(cand, radius, solids, bounds)) return;
                float score = Vec2.Distance(cand, p)
                    + (SegmentClear(from, cand, radius, solids, bounds) ? 0f : 100f);
                if (score < bestScore) { bestScore = score; best = cand; found = true; }
            }
            Consider(ResolveCircle(clamped, radius, solids, bounds));
            if (solids != null)
                for (int i = 0; i < solids.Count; i++)
                {
                    var box = solids[i];
                    if (clamped.x <= box.MinX - radius || clamped.x >= box.MaxX + radius ||
                        clamped.z <= box.MinZ - radius || clamped.z >= box.MaxZ + radius)
                        continue; // destination is not buried in this solid
                    float cx = Math.Max(box.MinX, Math.Min(box.MaxX, clamped.x));
                    float cz = Math.Max(box.MinZ, Math.Min(box.MaxZ, clamped.z));
                    Consider(new Vec2(cx, box.MaxZ + radius)); // front face
                    Consider(new Vec2(cx, box.MinZ - radius)); // back face
                    Consider(new Vec2(box.MinX - radius, cz));
                    Consider(new Vec2(box.MaxX + radius, cz));
                }
            return found ? best : NearestFreePoint(p, radius, solids, bounds);
        }

        /// <summary>
        /// Make a route safe and pleasant to walk:
        ///  • the destination is pulled to the nearest standable point (a tap
        ///    inside a shelf or beyond a wall ends at the face, not through it);
        ///  • when a BFS router is supplied the route is REBUILT with it, so a
        ///    route that came from StoreLayout's legacy corridor fallback (which
        ///    ignores fixtures) can never send anybody through a shelf — and an
        ///    unreachable destination yields an EMPTY route (stay put) instead
        ///    of a walk-through;
        ///  • every waypoint is pushed out of solids (dressing props are not in
        ///    the BFS grid, so a cell centre can sit inside one);
        ///  • the staircase is string-pulled into direct lines.
        /// </summary>
        public static List<Vec2> PrepareRoute(Vec2 start, IReadOnlyList<Vec2> route, float radius,
                                              IReadOnlyList<Aabb> solids, Aabb bounds,
                                              Func<Vec2, Vec2, List<Vec2>> bfs = null)
        {
            var empty = new List<Vec2>();
            if (route == null || route.Count == 0) return empty;
            var destFree = NearestFreePointFrom(start, route[route.Count - 1], radius, solids, bounds);

            List<Vec2> pts;
            if (bfs != null)
            {
                pts = bfs(start, destFree);
                if (pts == null || pts.Count == 0) return empty; // unreachable: stay put, never clip
            }
            else
            {
                pts = new List<Vec2>(route);
                pts[pts.Count - 1] = destFree;
            }

            for (int i = 0; i < pts.Count; i++)
                pts[i] = NearestFreePoint(pts[i], radius, solids, bounds);
            // Drop waypoints we are already standing on (a fresh BFS route's first
            // cell centre is often behind the walker — stepping to it first reads
            // as a stutter/backtrack). Keep the final point unless we are there.
            while (pts.Count > 1 && Vec2.Distance(start, pts[0]) < 0.10f) pts.RemoveAt(0);
            if (pts.Count == 1 && Vec2.Distance(start, pts[0]) < 0.05f) return empty;
            return SmoothPath(start, pts, radius, solids, bounds);
        }

        /// <summary>
        /// The solid fixtures of the current store, at their visual sizes:
        /// placed shelves (1.92 x 0.68 m — ShelfUnitModel is 1.9 x 0.62 plus a
        /// hair), the checkout and any extra tills (2.0 x 0.88 counter top),
        /// and floor decor that reads as solid (plants, bench, standee). The
        /// rug is deliberately NOT solid — it is flat on the floor; wall decor
        /// hangs and never blocks. View dressing (stockroom crates, wall props)
        /// is added by the view layer, which owns those positions.
        /// </summary>
        public static List<Aabb> BuildStoreSolids(StoreSimulation sim, List<Aabb> reuse = null)
        {
            var solids = reuse ?? new List<Aabb>();
            solids.Clear();
            if (sim == null) return solids;

            foreach (var s in sim.Shelves)
            {
                if (!s.Placed) continue;
                bool horiz = ((s.Rot % 2) + 2) % 2 == 0;
                // Derived from fixture data generically: a cash-register
                // fixture (blank-canvas start) collides at counter size,
                // every other fixture at shelf-unit size.
                bool register = s.Fixture == FixtureKind.CashRegister;
                float halfLong = register ? 1.0f : 0.96f;
                float halfDeep = register ? 0.44f : 0.34f;
                solids.Add(Aabb.FromCentre(s.Position, horiz ? halfLong : halfDeep, horiz ? halfDeep : halfLong));
            }

            // The placed register counter — only while it is actually placed.
            // On the blank-canvas start it sits in the tray (RegisterPlaced
            // false) and must not leave an invisible solid behind.
            if (sim.RegisterPlaced)
            {
                bool tillHoriz = ((sim.CheckoutRot % 2) + 2) % 2 == 0;
                solids.Add(Aabb.FromCentre(sim.CheckoutPos, tillHoriz ? 1.0f : 0.44f, tillHoriz ? 0.44f : 1.0f));
            }
            foreach (var till in sim.ExtraTills)
            {
                bool h = ((till.rotation % 2) + 2) % 2 == 0;
                var c = LayoutGrid.FootprintCentre(till.x, till.z, till.rotation);
                solids.Add(Aabb.FromCentre(c, h ? 1.0f : 0.44f, h ? 0.44f : 1.0f));
            }

            foreach (var d in sim.PlacedDecor)
            {
                if (d.Wall || d.DecorId == "rug") continue;
                var c = new Vec2(LayoutGrid.CentreX(d.GridX), LayoutGrid.CentreZ(d.GridZ));
                switch (d.DecorId)
                {
                    case "bench": solids.Add(Aabb.FromCentre(c, 0.55f, 0.28f)); break;
                    case "standee": solids.Add(Aabb.FromCentre(c, 0.36f, 0.16f)); break;
                    case "plant_round":
                    case "plant_tall":
                    case "plant_flower": solids.Add(Aabb.FromCentre(c, 0.30f, 0.30f)); break;
                    default: solids.Add(Aabb.FromCentre(c, 0.32f, 0.32f)); break;
                }
            }
            return solids;
        }
    }
}
