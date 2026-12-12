using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// Floor layout in world units (metres), ported from the prototype.
    /// Shelves sit in rows; shoppers walk along a corridor in front of each row and switch rows
    /// only through vertical lanes between shelf columns, so nobody clips a shelf.
    /// </summary>
    public sealed class StoreLayout
    {
        public static readonly float[] Lanes = { -3.6f, -1.2f, 1.2f, 3.6f };
        public const float FrontZ = 1.3f;
        public const float QueueZ = 3.9f, QueueX0 = 1.3f, QueueDx = 0.72f;
        public const int QueuePerRow = 7;
        public static readonly Vec2 RegisterPos = new Vec2(3.0f, 2.85f);

        readonly Economy _e;
        public StoreLayout(Economy e) { _e = e; }

        public float CorridorZ(int row) => _e.shelfRows[row] + 0.9f;
        public Vec2 StockerHome => new Vec2(4.6f, CorridorZ(1));
        public Vec2 DoorPos(TierDef tier) => new Vec2(-3.6f, tier.floorSize / 2f - 0.45f);
        public Vec2 ShelfPos(ShelfSlotDef slot) => new Vec2(_e.shelfColumns[slot.col], _e.shelfRows[slot.row]);

        public static Vec2 QueueSlotPos(int i)
        {
            int r = i / QueuePerRow, k = i % QueuePerRow;
            return new Vec2(QueueX0 - k * QueueDx, QueueZ + r * 0.68f);
        }

        static float NearestLane(float x)
        {
            float best = Lanes[0];
            foreach (var l in Lanes) if (Math.Abs(l - x) < Math.Abs(best - x)) best = l;
            return best;
        }

        static bool InFront(float z) => z > FrontZ + 0.05f;

        /// <summary>Corridor-and-lane route between any two walkable points.</summary>
        public static List<Vec2> BuildRoute(Vec2 from, Vec2 to)
        {
            var pts = new List<Vec2>(5);
            if (InFront(from.z) && InFront(to.z)) { pts.Add(to); return pts; }
            float curZ = from.z;
            if (InFront(from.z)) { pts.Add(new Vec2(from.x, FrontZ)); curZ = FrontZ; }
            float destCorr = InFront(to.z) ? FrontZ : to.z;
            if (Math.Abs(curZ - destCorr) > 0.05f)
            {
                float lane = NearestLane((from.x + to.x) / 2f);
                pts.Add(new Vec2(lane, curZ));
                pts.Add(new Vec2(lane, destCorr));
            }
            if (InFront(to.z)) pts.Add(new Vec2(to.x, FrontZ));
            pts.Add(to);
            return pts;
        }
    }
}
