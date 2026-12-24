using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// Floor layout in world units (metres), ported from the prototype.
    /// Routing is true BFS over the placement grid (LayoutGrid.Route) — RB-2.8.1
    /// retired the legacy corridor-and-lane fallback, which ignored fixtures and
    /// walked shoppers/stockers/the Baron straight through shelves whenever BFS
    /// found no path. An empty route now means "unreachable" and every caller
    /// gives up gracefully (skip the shelf, walk out, stay put) instead.
    /// </summary>
    public sealed class StoreLayout
    {
        public const float QueueZ = 3.9f, QueueX0 = 1.3f, QueueDx = 0.72f;
        public const int QueuePerRow = 7;
        public static readonly Vec2 RegisterPos = new Vec2(3.0f, 2.85f);

        readonly Economy _e;
        public StoreLayout(Economy e) { _e = e; Grid = new LayoutGrid(e.tiers[0].floorSize); }

        /// <summary>The placement grid for the current tier (Baron Engine — Placement).</summary>
        public LayoutGrid Grid { get; }

        /// <summary>BFS route over the grid, destination clamped to walkable
        /// ground (LayoutGrid.Route). Empty = unreachable; there is no
        /// fixture-ignoring fallback any more.</summary>
        public List<Vec2> Route(CellMap blocked, Vec2 from, Vec2 to) => Grid.Route(blocked, from, to);

        public float CorridorZ(int row) => _e.shelfRows[row] + 0.9f;
        public Vec2 StockerHome => new Vec2(4.6f, CorridorZ(1));
        /// <summary>Where shoppers arrive and leave: on the pavement outside the
        /// entrance, however far floor tiles have pushed the front wall.</summary>
        public Vec2 DoorPos(TierDef tier) => new Vec2(-3.6f, System.Math.Max(tier.floorSize / 2f - 0.45f, Grid.FloorRect.MaxZ + 0.8f));
        public Vec2 ShelfPos(ShelfSlotDef slot) => new Vec2(_e.shelfColumns[slot.col], _e.shelfRows[slot.row]);

        public static Vec2 QueueSlotPos(int i)
        {
            int r = i / QueuePerRow, k = i % QueuePerRow;
            return new Vec2(QueueX0 - k * QueueDx, QueueZ + r * 0.68f);
        }

        /// <summary>Queue slots relative to wherever the checkout stands, facing its front.</summary>
        public Vec2 QueueSlotPosFromCheckout(int i)
        {
            int r = i / QueuePerRow, k = i % QueuePerRow;
            var f = LayoutGrid.FrontDir(Grid.RegRot); var p = LayoutGrid.PerpDir(Grid.RegRot);
            return Grid.RegPos + f * (1.05f + r * 0.68f) + p * (-1.7f - k * QueueDx);
        }
    }
}
