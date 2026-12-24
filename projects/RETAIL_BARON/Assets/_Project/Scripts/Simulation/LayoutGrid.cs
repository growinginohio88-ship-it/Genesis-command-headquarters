using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>One flag per grid cell, addressed by the grid's own cell numbers
    /// (which run negative to the west and back of cell 0,0).</summary>
    public sealed class CellMap
    {
        readonly bool[] _on = new bool[(LayoutGrid.Width - LayoutGrid.MinCellX) * (LayoutGrid.Height - LayoutGrid.MinCellZ)];
        static int At(int cx, int cz) => (cx - LayoutGrid.MinCellX) * (LayoutGrid.Height - LayoutGrid.MinCellZ) + cz - LayoutGrid.MinCellZ;
        public bool this[int cx, int cz] { get => _on[At(cx, cz)]; set => _on[At(cx, cz)] = value; }
    }

    /// <summary>
    /// Baron Engine — Placement module. A 1 m grid laid over the store floor, anchored in world
    /// space (the origin never moves, so a saved layout means the same thing at every store tier;
    /// growing the floor just makes more cells valid). Shelves occupy a 2x1 footprint (rotated:
    /// 1x2), decor 1x1. Validity = inside the floor, no overlaps, nothing in the checkout/queue
    /// reserve, and a flood fill from the entrance cell can reach every shelf front and the till.
    /// Routes are BFS over walkable cells, so shoppers follow whatever layout the player built.
    /// Pure C# (no UnityEngine) — unit-tested in EditMode.
    /// </summary>
    public sealed class LayoutGrid
    {
        public const float Cell = 1f;
        // RB-2.8.2 Phase 2: Width 17 -> 23. The origin never moves, so every
        // saved fixture cell keeps its world meaning; the six new columns are
        // the east expansion plot (ExpansionSections). Height is unchanged:
        // the front (street) and back land lines already fit the 17 rows.
        // 2.8.4 review fix: the grid now holds the largest floor the game sells (Rank 8's
        // 21.5 m + 12 tiles = 27.5 m). Cell 0,0 keeps its world position, so
        // saves are untouched; the new land is NEGATIVE cells to the west and
        // back plus three rows at the front. Width/Height are the exclusive
        // upper bounds; loops start at MinCellX/MinCellZ, and per-cell state
        // lives in a CellMap (a raw array cannot take a negative index).
        public const int MinCellX = -6, MinCellZ = -9;
        public const int Width = 23, Height = 20;
        public const float OriginX = -8.5f, OriginZ = -11.25f;

        public float FloorSize { get; private set; }
        public float FloorCentreZ { get; private set; }

        /// <summary>RB-2.8.2: the live footprint rectangle (base square union
        /// owned expansion parcels). Placement, walkability and reachability
        /// all read this, so a bought section is placeable/pathable the same
        /// beat. SetTier resets it to the base square; the sim re-applies
        /// parcels via SetFootprint (RefreshGridFloor).</summary>
        public FootprintRect FloorRect { get; private set; }

        public LayoutGrid(float floorSize) => SetTier(floorSize);

        public void SetTier(float floorSize)
        {
            FloorSize = floorSize;
            FloorCentreZ = -floorSize * 0.25f + 1.5f; // matches StoreView's floor placement
            FloorRect = ExpansionSections.BaseRect(floorSize);
        }

        public void SetFootprint(FootprintRect rect) => FloorRect = rect;

        public static int CellX(float worldX) => (int)Math.Floor((worldX - OriginX) / Cell);
        public static int CellZ(float worldZ) => (int)Math.Floor((worldZ - OriginZ) / Cell);
        public static float CentreX(int cx) => OriginX + (cx + 0.5f) * Cell;
        public static float CentreZ(int cz) => OriginZ + (cz + 0.5f) * Cell;
        public static bool InGrid(int cx, int cz) => cx >= MinCellX && cz >= MinCellZ && cx < Width && cz < Height;

        /// <summary>Inside the current footprint rectangle (with a small wall margin).</summary>
        public bool InFloor(int cx, int cz)
        {
            if (!InGrid(cx, cz)) return false;
            return FloorRect.Contains(CentreX(cx), CentreZ(cz), 0.35f);
        }

        /// <summary>Every cell of the current floor, west to east then back to
        /// front: what a "first legal spot" search should walk.</summary>
        public IEnumerable<(int, int)> FloorCells()
        {
            for (int cx = MinCellX; cx < Width; cx++)
                for (int cz = MinCellZ; cz < Height; cz++)
                    if (InFloor(cx, cz)) yield return (cx, cz);
        }

        /// <summary>The cell shoppers enter through (nearest floor cell to the door).</summary>
        public (int, int) EntryCell
        {
            get
            {
                var door = new Vec2(-3.6f, FloorSize / 2f - 0.45f);
                int cx = CellX(door.x), cz = CellZ(FloorCentreZ + FloorSize / 2f - 0.6f);
                return (ClampX(cx), ClampZ(cz));
            }
        }

        static int ClampX(int v) => Math.Max(MinCellX, Math.Min(Width - 1, v));
        static int ClampZ(int v) => Math.Max(MinCellZ, Math.Min(Height - 1, v));

        /// <summary>The checkout's world centre + facing (Baron Engine — Placement: the checkout
        /// is a placeable like everything else; StoreSimulation owns the values, the grid reads them).</summary>
        public Vec2 RegPos = StoreLayout.RegisterPos;
        public int RegRot;

        public static Vec2 FrontDir(int rot)
        {
            int r = ((rot % 4) + 4) % 4;
            if (r == 0) return new Vec2(0, 1);
            if (r == 1) return new Vec2(1, 0);
            if (r == 2) return new Vec2(0, -1);
            return new Vec2(-1, 0);
        }
        public static Vec2 PerpDir(int rot) { var f = FrontDir(rot); return new Vec2(f.z, -f.x); }

        /// <summary>Cells the checkout counter blocks (~1.6 x 0.9 m at RegPos). The extents
        /// are shrunk by a hair (0.84/0.49 instead of 0.85/0.5): when the till is snapped to
        /// the grid its centre sits exactly on a cell centre, so the un-shrunk edges land
        /// exactly on cell boundaries and floor() would annex the queue's front cell into
        /// the counter — making the till "unreachable" from its own line.</summary>
        public IEnumerable<(int, int)> RegisterCells()
        {
            var p = RegPos;
            // Turned sideways the counter is deep, not wide; without this it
            // blocked the very cell its shoppers stand in.
            bool sideways = RegRot % 2 != 0;
            float hx = sideways ? 0.49f : 0.84f, hz = sideways ? 0.84f : 0.49f;
            for (int cx = CellX(p.x - hx); cx <= CellX(p.x + hx); cx++)
                for (int cz = CellZ(p.z - hz); cz <= CellZ(p.z + hz); cz++)
                    if (InGrid(cx, cz)) yield return (cx, cz);
        }

        /// <summary>The queue band in front of the till (wherever the till stands): shelves may
        /// not be placed here — shoppers stand here. Local coords: lf = depth in front of the
        /// till, lp = sideways along the queue's line.</summary>
        public bool InQueueReserve(int cx, int cz)
        {
            float dx = CentreX(cx) - RegPos.x, dz = CentreZ(cz) - RegPos.z;
            var f = FrontDir(RegRot); var p = PerpDir(RegRot);
            float lf = dx * f.x + dz * f.z, lp = dx * p.x + dz * p.z;
            return lf > 0.4f && lf < 3.4f && lp > -3.4f && lp < 0.8f;
        }

        /// <summary>Cells in front of the till a shopper must be able to reach.</summary>
        public (int, int) RegisterFrontCell
        {
            get { var f = FrontDir(RegRot); return (CellX(RegPos.x + f.x * 0.9f), CellZ(RegPos.z + f.z * 0.9f)); }
        }

        /// <summary>Highlight state for one cell for an item with the given footprint test:
        /// 1 = a legal spot glows here, 0 = dim/illegal. THE single source of truth for the
        /// Build-mode floor highlights: this runs the same CheckPlacement the commit uses.</summary>
        public bool CellGlows(int cx, int cz) => InFloor(cx, cz) && !InQueueReserve(cx, cz);

        // ------------------------------------------------------------ footprints
        /// <summary>Footprint cells for an anchor cell + rotation. Shelves are 2x1 (rot 0/2) or 1x2 (rot 1/3).</summary>
        public static IEnumerable<(int, int)> Footprint(int ax, int az, int rot, bool wide = true)
        {
            if (!wide) { yield return (ax, az); yield break; }
            bool horiz = rot % 2 == 0;
            yield return (ax, az);
            yield return horiz ? (ax + 1, az) : (ax, az + 1);
        }

        /// <summary>Stand cells: the cells a shopper stands in to use the shelf (its facing side).</summary>
        public static IEnumerable<(int, int)> StandCells(int ax, int az, int rot)
        {
            switch (((rot % 4) + 4) % 4)
            {
                case 0: yield return (ax, az + 1); yield return (ax + 1, az + 1); break; // faces +z (front)
                case 2: yield return (ax, az - 1); yield return (ax + 1, az - 1); break; // faces -z (back)
                case 1: yield return (ax + 1, az); yield return (ax + 1, az + 1); break; // faces +x
                default: yield return (ax - 1, az); yield return (ax - 1, az + 1); break; // faces -x
            }
        }

        /// <summary>World-space centre of a footprint.</summary>
        public static Vec2 FootprintCentre(int ax, int az, int rot, bool wide = true)
        {
            if (!wide) return new Vec2(CentreX(ax), CentreZ(az));
            bool horiz = rot % 2 == 0;
            return horiz
                ? new Vec2(CentreX(ax) + 0.5f, CentreZ(az))
                : new Vec2(CentreX(ax), CentreZ(az) + 0.5f);
        }

        /// <summary>Anchor cell for a footprint whose centre should sit nearest the given world point.</summary>
        public static (int, int) AnchorForCentre(Vec2 world, int rot)
        {
            bool horiz = rot % 2 == 0;
            float left = world.x - (horiz ? 1f : 0.5f), back = world.z - (horiz ? 0.5f : 1f);
            return (CellX(left + 0.01f), CellZ(back + 0.01f));
        }

        // ------------------------------------------------------------ occupancy + validity
        /// <summary>Blocked cells: register + every footprint in <paramref name="footprints"/>.</summary>
        public CellMap BuildBlocked(IEnumerable<(int, int)> footprints)
        {
            var blocked = new CellMap();
            foreach (var (cx, cz) in RegisterCells()) blocked[cx, cz] = true;
            if (footprints != null)
                foreach (var (cx, cz) in footprints)
                    if (InGrid(cx, cz)) blocked[cx, cz] = true;
            return blocked;
        }

        /// <summary>Movement reachability is looser than placement: a cell counts if any of it
        /// overlaps the floor, so the queue row and the till front (which sit at the floor's
        /// front edge by design) are reachable even though shelves may not be placed there.</summary>
        public bool InFloorWalk(int cx, int cz)
        {
            if (!InGrid(cx, cz)) return false;
            return FloorRect.Contains(CentreX(cx), CentreZ(cz), -0.15f);
        }

        public bool Walkable(CellMap blocked, int cx, int cz) =>
            InFloorWalk(cx, cz) && !(blocked != null && blocked[cx, cz]);

        /// <summary>Flood fill from the entrance over walkable cells.</summary>
        public CellMap Reachable(CellMap blocked)
        {
            var seen = new CellMap();
            var (ex, ez) = EntryCell;
            if (!Walkable(blocked, ex, ez)) return seen;
            var q = new Queue<(int, int)>();
            q.Enqueue((ex, ez)); seen[ex, ez] = true;
            while (q.Count > 0)
            {
                var (cx, cz) = q.Dequeue();
                foreach (var (nx, nz) in Neighbours(cx, cz))
                    if (!seen[nx, nz] && Walkable(blocked, nx, nz)) { seen[nx, nz] = true; q.Enqueue((nx, nz)); }
            }
            return seen;
        }

        static IEnumerable<(int, int)> Neighbours(int cx, int cz)
        {
            if (cx > MinCellX) yield return (cx - 1, cz);
            if (cx < Width - 1) yield return (cx + 1, cz);
            if (cz > MinCellZ) yield return (cx, cz - 1);
            if (cz < Height - 1) yield return (cx, cz + 1);
        }

        /// <summary>
        /// Check one candidate footprint against a layout. Returns null when valid, else a plain
        /// player-facing reason. <paramref name="others"/> = footprints already placed (excluding
        /// the candidate itself), <paramref name="standsToCheck"/> = stand cells of every placed
        /// shelf including the candidate (reachability is a whole-layout property).
        /// </summary>
        public string CheckPlacement(int ax, int az, int rot, bool wide,
            IReadOnlyList<(int, int)> candidateCells,
            HashSet<(int, int)> others,
            List<(int, int)> standsToCheck)
        {
            // Most specific reason first: the checkout line and the till outrank the generic
            // off-floor reason (the queue row itself sits at the floor's front edge).
            foreach (var (cx, cz) in candidateCells)
                if (InQueueReserve(cx, cz)) return "That blocks the checkout line.";
            foreach (var (cx, cz) in RegisterCells())
                if (others.Contains((cx, cz)) || Contains(candidateCells, (cx, cz)))
                    return "That blocks the till.";
            foreach (var (cx, cz) in candidateCells)
            {
                if (!InFloor(cx, cz)) return "That hangs off the shop floor.";
                if (others.Contains((cx, cz))) return "Something is already standing there.";
            }

            // Stand cells must exist on the floor and not be inside another footprint.
            bool anyStand = false;
            foreach (var s in StandCells(ax, az, rot))
            {
                if (!InFloor(s.Item1, s.Item2)) continue;
                if (others.Contains(s) || Contains(candidateCells, s)) continue;
                anyStand = true;
            }
            if (wide && !anyStand) return "Shoppers need room to stand in front of it.";

            // The candidate may not swallow another shelf's standing room: a shelf
            // whose stand cells sit inside a footprint is unreachable even when the
            // flood fill flows around it (Prototype 2.1 QuickLayout bug — a freezer
            // placed directly in front of a fridge "cut off" the fridge).
            if (standsToCheck != null)
                foreach (var s in standsToCheck)
                    if (Contains(candidateCells, s))
                        return "Shoppers need room to stand in front of every shelf.";

            // Whole-layout reachability: entrance -> every stand cell + the till front.
            var all = new HashSet<(int, int)>(others);
            foreach (var c in candidateCells) all.Add(c);
            var blocked = BuildBlocked(all);
            var reach = Reachable(blocked);
            var (rx, rz) = RegisterFrontCell;
            if (InGrid(rx, rz) && !reach[rx, rz]) return "That cuts off the till — shoppers can't reach the checkout.";
            if (standsToCheck != null)
                foreach (var s in standsToCheck)
                {
                    if (!InGrid(s.Item1, s.Item2)) continue;
                    if (blocked[s.Item1, s.Item2]) continue; // stand inside a footprint is handled above
                    if (!reach[s.Item1, s.Item2]) return "That blocks the door — a shelf would be cut off from the entrance.";
                }
            return null;
        }

        static bool Contains(IReadOnlyList<(int, int)> cells, (int, int) c)
        {
            for (int i = 0; i < cells.Count; i++) if (cells[i] == c) return true;
            return false;
        }

        // ------------------------------------------------------------ routing (BFS)
        /// <summary>
        /// BFS route over walkable cells from a world point to a world point. Returns world-space
        /// waypoints (cell centres, ending at the exact target). Empty when no path exists —
        /// callers must treat empty as "unreachable, give up gracefully", never as arrival.
        /// RB-2.8.1: the destination is clamped to walkable ground. The exact target is
        /// only used when its own cell is walkable; a target inside a fixture cell or off
        /// the floor ends at the nearest walkable cell's centre instead, so the final leg
        /// never walks into a shelf or through a wall to reach the literal point.
        /// </summary>
        public List<Vec2> Route(CellMap blocked, Vec2 from, Vec2 to)
        {
            var start = NearestWalkable(blocked, CellX(from.x), CellZ(from.z));
            var goal = NearestWalkable(blocked, CellX(to.x), CellZ(to.z));
            var pts = new List<Vec2>();
            if (start == null || goal == null) return pts;
            var dest = Walkable(blocked, CellX(to.x), CellZ(to.z))
                ? to
                : new Vec2(CentreX(goal.Value.Item1), CentreZ(goal.Value.Item2));
            if (start.Value == goal.Value) { pts.Add(dest); return pts; }

            var prev = new Dictionary<(int, int), (int, int)>();
            var q = new Queue<(int, int)>();
            q.Enqueue(start.Value); prev[start.Value] = start.Value;
            while (q.Count > 0)
            {
                var cur = q.Dequeue();
                if (cur == goal.Value) break;
                foreach (var n in Neighbours(cur.Item1, cur.Item2))
                    if (!prev.ContainsKey(n) && Walkable(blocked, n.Item1, n.Item2)) { prev[n] = cur; q.Enqueue(n); }
            }
            if (!prev.ContainsKey(goal.Value)) return pts;
            var cells = new List<(int, int)>();
            var c = goal.Value;
            while (c != start.Value) { cells.Add(c); c = prev[c]; }
            cells.Reverse();
            // Skip the first cell centre if we're already most of the way there; keep the path light.
            foreach (var (cx, cz) in cells) pts.Add(new Vec2(CentreX(cx), CentreZ(cz)));
            if (pts.Count > 0) pts[pts.Count - 1] = dest; // clamped destination (see above)
            return pts;
        }

        (int, int)? NearestWalkable(CellMap blocked, int cx, int cz)
        {
            cx = ClampX(cx); cz = ClampZ(cz);
            if (Walkable(blocked, cx, cz)) return (cx, cz);
            for (int r = 1; r < 6; r++)
                for (int dx = -r; dx <= r; dx++)
                    for (int dz = -r; dz <= r; dz++)
                    {
                        if (Math.Max(Math.Abs(dx), Math.Abs(dz)) != r) continue;
                        if (InGrid(cx + dx, cz + dz) && Walkable(blocked, cx + dx, cz + dz)) return (cx + dx, cz + dz);
                    }
            return null;
        }
    }

    /// <summary>
    /// Baron Engine — Camera module math (pure, shared by the rig and its tests): pan clamping,
    /// zoom clamping, and the tap-vs-drag classifier that lets one finger both tap shelves and
    /// pan the camera. A press that moves less than the threshold is a tap; more is a drag.
    /// </summary>
    public static class CameraMath
    {
        // RB-2.8.1: 12 px read ordinary finger jitter as a drag, so taps kept
        // turning into camera pans / Baron drags on device. 28 px is still a
        // short deliberate swipe, well under any real pan.
        public const float TapDragThresholdPx = 28f;
        public const float MinZoom = 0.55f, MaxZoom = 1.65f;

        public static bool IsTap(float movedPx) => movedPx < TapDragThresholdPx;
        public static float ClampZoom(float z) => Math.Max(MinZoom, Math.Min(MaxZoom, z));
        public static float ClampPan(float v, float floorSize) =>
            Math.Max(-floorSize * 0.45f, Math.Min(floorSize * 0.45f, v));

        // RB-2.8.2 Phase 2 — front-wall cutaway (Mark: "Front wall of the
        // store should show when you back away or zoom all the way out").
        // The facade + sign are fully present at the zoomed-out end and in
        // the exterior view, and fade smoothly away as the player zooms in
        // to gameplay framing, so the interior is never blocked. Zoom here
        // is the rig's dolly factor: MinZoom (0.55) is all the way out,
        // 1.0 is the default gameplay framing.
        public const float FrontWallFullZoom = 0.60f;  // at/below: facade solid
        public const float FrontWallGoneZoom = 0.84f;  // at/above: facade gone
        public static float FrontWallAlpha(float zoom, bool exteriorView)
        {
            if (exteriorView) return 1f;
            if (zoom <= FrontWallFullZoom) return 1f;
            if (zoom >= FrontWallGoneZoom) return 0f;
            float t = (zoom - FrontWallFullZoom) / (FrontWallGoneZoom - FrontWallFullZoom);
            float smooth = t * t * (3f - 2f * t); // smoothstep: no popping at either end
            return 1f - smooth;
        }
    }
}
