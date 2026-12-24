using System;
using System.Collections.Generic;
using System.Linq;

namespace RetailBaron.Simulation
{
    /// <summary>One prepaid stock lot in the warehouse. Cost is the invoice value still
    /// held in the lot; transfers allocate it proportionally, so goods keep the price
    /// they were actually bought at. Save-safe: flat fields only.</summary>
    [Serializable]
    public sealed class WarehouseLot
    {
        public string productId;
        public int units;
        public double cost;
        public float secondsLeft;
        public SupplierKind supplier;
        public bool recovered; // Already-owned goods returned from baskets; never discard for lack of space.
        internal WarehouseLot Copy() => (WarehouseLot)MemberwiseClone();
    }

    /// <summary>
    /// RB-U04 — the ONE shared warehouse (GPT warehouse design): a company
    /// stockroom shared by the flagship and every branch. Orders are prepaid in batches
    /// of 12 at the best supplier quote, reserve capacity the moment they're placed
    /// (incoming lots count), and arrive after a supplier-dependent shipping time that
    /// only advances while the flagship ticks. Only arrived ("ready") goods can move to
    /// shelves; transfers never charge cash or record a second purchase — the money was
    /// spent at order time. Restocking always draws ready warehouse goods before buying.
    ///
    /// RB-W2 — the stockroom is upgradeable in tiers (Mark: rewards high — every tier is
    /// pure gain, the top tier also speeds deliveries). NEW games start at Tier 1
    /// (24 units). Costs are charged through the ledger's manual-purchase path
    /// (StoreSimulation.TryUpgradeWarehouse): never blocked by committed cash, only by
    /// actually having the money. Tier costs sit well under a branch opening ($2,500
    /// site fee) and the first step ($150) is reachable from the $200 starting cash, so
    /// the ladder rewards early play without gating the early game. MIGRATION: pre-W2
    /// saves were written when the flat capacity was 96 — a save with no warehouse
    /// level restores at Tier 3 (capacity 96) so no existing player loses space.
    /// </summary>
    public sealed class WarehouseState
    {
        /// <summary>The pre-W2 flat capacity; the migration floor for legacy saves.</summary>
        public const int LegacyCapacity = 96;
        public const int BatchSize = 12;
        public const int MaxLevel = 4;
        /// <summary>Delivery-time multiplier for orders placed at the top tier.</summary>
        public const float TopTierDeliveryMult = 0.6f;

        static readonly int[] TierCapacities = { 24, 48, 96, 160 };
        static readonly string[] TierNames = { "Stockroom", "Back Room", "Warehouse", "Distribution Centre" };
        // Cost to upgrade FROM tier i+1 to tier i+2 (index = current level - 1).
        static readonly double[] TierUpgradeCosts = { 150, 400, 900 };

        /// <summary>Current tier, 1..MaxLevel. New games start at 1; SaveData persists
        /// it as an additive v4 field (0/absent in pre-W2 saves = legacy, see Restore).</summary>
        public int Level = 1;

        public static int CapacityFor(int level) => TierCapacities[Math.Max(1, Math.Min(MaxLevel, level)) - 1];
        public static string NameFor(int level) => TierNames[Math.Max(1, Math.Min(MaxLevel, level)) - 1];
        /// <summary>Cost to go from <paramref name="level"/> to the next tier; 0 at the top.</summary>
        public static double UpgradeCostFrom(int level) => level >= 1 && level < MaxLevel ? TierUpgradeCosts[level - 1] : 0;
        /// <summary>The lowest tier whose capacity holds at least <paramref name="units"/>.</summary>
        public static int LevelForCapacity(int units)
        {
            for (int i = 0; i < TierCapacities.Length; i++) if (TierCapacities[i] >= units) return i + 1;
            return MaxLevel;
        }

        public int Capacity => CapacityFor(Level);
        public string TierName => NameFor(Level);

        // ---------------------------------------------------- RB-2.8.1: the closet
        /// <summary>
        /// RB-2.8.1 (Mark's 2.8 playtest: "The warehouse should start as a little
        /// closet with a shelf in the back where you get the goods that are
        /// purchased for the business"). The warehouse's physical form, as pure
        /// geometry the view and the movement/collision work both read: a small
        /// enclosed room in the store's back-left corner (the store's own left
        /// and back walls are two of its sides; partition walls close the front
        /// and right), ONE shelf unit against the back wall at Tier 1, and a
        /// doorway in the front partition the Baron walks through to the pickup
        /// stand in front of that shelf. Coordinates here are corner-relative:
        /// u = metres right of the store's left wall, v = metres in front of
        /// the store's back wall. The doorway, the first shelf and the pickup
        /// stand never move; buying a warehouse tier only widens/deepens the
        /// room to the right and adds a second shelf (Tier 3+), so the learned
        /// walk-in-and-pick-up loop is identical at every tier and store size.
        /// Nothing here is saved — the closet is derived from Level + floor
        /// size, so the save schema (v5) is untouched.
        /// </summary>
        static readonly float[] ClosetWidths = { 3.0f, 3.6f, 4.4f, 5.2f };
        static readonly float[] ClosetDepths = { 2.0f, 2.0f, 2.3f, 2.6f };
        static readonly int[] ClosetShelfUnits = { 1, 1, 2, 2 };
        // Crate slots the goods visuals fill: 16 per shelf unit (4 boards × 4),
        // plus an 8-crate floor stack at the top tier. A full warehouse shows
        // every slot filled at every tier (see VisibleCrates).
        static readonly int[] ClosetCrateSlots = { 16, 16, 32, 40 };

        public const float ClosetWallHeight = 2.0f;
        public const float ClosetWallThickness = 0.12f;
        /// <summary>Doorway centre (u) — centred on the first shelf and the pickup stand.</summary>
        public const float ClosetDoorCentreU = 1.5f;
        public const float ClosetDoorWidth = 1.1f;
        /// <summary>First shelf unit's centre (u); the second unit (Tier 3+) sits at +2.05.</summary>
        public const float ClosetShelfCentreU = 1.5f;
        public const float ClosetShelfSpacingU = 2.05f;
        /// <summary>Where the Baron stands to pick up a box: inside the closet,
        /// facing the back shelf, a straight walk in through the doorway.</summary>
        public const float ClosetStandU = 1.5f;
        public const float ClosetStandV = 1.25f;

        static int ClampLevel(int level) => Math.Max(1, Math.Min(MaxLevel, level));
        public static float ClosetWidthFor(int level) => ClosetWidths[ClampLevel(level) - 1];
        public static float ClosetDepthFor(int level) => ClosetDepths[ClampLevel(level) - 1];
        public static int ShelfUnitsFor(int level) => ClosetShelfUnits[ClampLevel(level) - 1];
        public static int CrateSlotsFor(int level) => ClosetCrateSlots[ClampLevel(level) - 1];

        /// <summary>The closet's back-left corner in world floor coordinates for a
        /// store of <paramref name="floorSize"/>: the left wall's x and the back
        /// wall's z (the same backZ BuildImperialDressing derives: centreZ − half
        /// where centreZ = −floorSize/4 + 1.5).</summary>
        public static Vec2 ClosetOrigin(float floorSize) =>
            new Vec2(-floorSize / 2f, -floorSize * 0.75f + 1.5f);

        /// <summary>Corner-relative (u, v) → world floor point.</summary>
        public static Vec2 ClosetPoint(float floorSize, float u, float v)
        {
            var o = ClosetOrigin(floorSize);
            return new Vec2(o.x + u, o.z + v);
        }

        /// <summary>The pickup stand in world coordinates (Baron + manager waypoint).</summary>
        public static Vec2 ClosetStandPoint(float floorSize) =>
            ClosetPoint(floorSize, ClosetStandU, ClosetStandV);

        /// <summary>Just outside the doorway, centred on it — the approach point a
        /// walker should pass through so the front partition is never clipped.</summary>
        public static Vec2 ClosetDoorOutsidePoint(int level, float floorSize) =>
            ClosetPoint(floorSize, ClosetDoorCentreU, ClosetDepthFor(level) + 0.55f);

        /// <summary>Is this world point inside the closet footprint? The pickup
        /// prompt's honest gate: at the back shelf, not merely near the room.</summary>
        public static bool ClosetContains(int level, float floorSize, Vec2 p)
        {
            var o = ClosetOrigin(floorSize);
            float u = p.x - o.x, v = p.z - o.z;
            return u >= 0f && u <= ClosetWidthFor(level) && v >= 0f && v <= ClosetDepthFor(level);
        }

        /// <summary>
        /// The closet's solid AABBs in world floor coordinates (min, max), for
        /// movement/collision and placement-reserve wiring: the two front
        /// partition segments (the doorway gap between them is the only way
        /// in), the right partition, and each back-wall shelf unit's footprint.
        /// The left and back sides are the store's own walls. The pickup stand
        /// and the doorway centre line are inside none of these boxes.
        /// </summary>
        public static List<(string name, Vec2 min, Vec2 max)> ClosetWalls(int level, float floorSize)
        {
            float w = ClosetWidthFor(level), d = ClosetDepthFor(level), t = ClosetWallThickness / 2f;
            float doorL = ClosetDoorCentreU - ClosetDoorWidth / 2f;
            float doorR = ClosetDoorCentreU + ClosetDoorWidth / 2f;
            var walls = new List<(string, Vec2, Vec2)>
            {
                ("ClosetFrontLeft", ClosetPoint(floorSize, 0f, d - t), ClosetPoint(floorSize, doorL, d + t)),
                ("ClosetFrontRight", ClosetPoint(floorSize, doorR, d - t), ClosetPoint(floorSize, w, d + t)),
                ("ClosetRight", ClosetPoint(floorSize, w - t, 0f), ClosetPoint(floorSize, w + t, d)),
            };
            for (int i = 0; i < ShelfUnitsFor(level); i++)
            {
                float c = ClosetShelfCentreU + i * ClosetShelfSpacingU;
                // ShelfUnitModel is 1.9 wide, ~0.62 deep against the back wall.
                walls.Add(("ClosetShelf" + (i + 1),
                    ClosetPoint(floorSize, c - 0.95f, 0f), ClosetPoint(floorSize, c + 0.95f, 0.66f)));
            }
            return walls;
        }

        /// <summary>
        /// How many goods crates stand on the closet shelf for
        /// <paramref name="readyUnits"/> ready units: none when the warehouse
        /// is empty, every slot when it is full (overflow recovered goods clamp
        /// at full), and proportional in between — one 12-unit batch at Tier 1
        /// fills half the shelf (8 of 16). Monotonic in readyUnits, so an
        /// arrival visibly stocks the shelf and a pick-up visibly empties it.
        /// Incoming (not yet arrived) goods are NOT counted here.
        /// </summary>
        public static int VisibleCrates(int readyUnits, int level)
        {
            if (readyUnits <= 0) return 0;
            int slots = CrateSlotsFor(level);
            int n = (int)Math.Ceiling(readyUnits * (double)slots / CapacityFor(level));
            return Math.Max(1, Math.Min(slots, n));
        }

        /// <summary>Crates staged by the doorway for orders still in transit:
        /// one per incoming batch, capped at a small stack of four. They are
        /// replaced by shelf crates the moment the goods arrive.</summary>
        public static int IncomingCrates(int incomingUnits)
        {
            if (incomingUnits <= 0) return 0;
            return Math.Min(4, (int)Math.Ceiling(incomingUnits / (double)BatchSize));
        }

        /// <summary>Ready goods by product, largest first — what the shelf
        /// crates' label colours are drawn from, so the closet shows WHAT is
        /// actually stocked, not generic boxes.</summary>
        public List<(string productId, int units)> ReadyBreakdown() =>
            _lots.Where(x => x.secondsLeft <= 0 && x.units > 0)
                 .GroupBy(x => x.productId)
                 .Select(g => (g.Key, g.Sum(x => x.units)))
                 .OrderByDescending(x => x.Item2).ThenBy(x => x.Item1)
                 .ToList();
        /// <summary>Cash cost of the next tier, or 0 when already at the top.</summary>
        public double NextTierCost => UpgradeCostFrom(Level);
        /// <summary>Delivery times scale by this for NEW orders (top tier ships faster).</summary>
        public float DeliveryMult => Level >= MaxLevel ? TopTierDeliveryMult : 1f;

        readonly List<WarehouseLot> _lots = new List<WarehouseLot>();
        public int Used => _lots.Sum(x => x.units);
        public int Free => Math.Max(0, Capacity - Used);
        /// <summary>RB-2.8 (#12 caveat, resolved): units held ABOVE capacity.
        /// Only recovered lots (the player's own returned goods, which are never
        /// discarded) can push Used past Capacity; the excess is exactly the
        /// recovered units that do not fit. Named and bounded: while this is
        /// non-zero, Free is 0 and AddOrder refuses new orders, so the overflow
        /// can only shrink (as returns are stocked), never grow from orders.</summary>
        public int OverflowUnits
        {
            get
            {
                int over = Used - Capacity;
                if (over <= 0) return 0;
                int recovered = _lots.Where(x => x.recovered).Sum(x => x.units);
                return Math.Min(over, recovered);
            }
        }
        public bool IsOverCapacity => OverflowUnits > 0;
        public int ReadyUnits => _lots.Where(x => x.secondsLeft <= 0).Sum(x => x.units);
        public int IncomingUnits => Used - ReadyUnits;
        /// <summary>RB-2.8.1: goods crates the closet shelf shows right now (see VisibleCrates).</summary>
        public int VisibleCrateCount => VisibleCrates(ReadyUnits, Level);
        /// <summary>RB-2.8.1: in-transit crates staged by the closet doorway (see IncomingCrates).</summary>
        public int IncomingCrateCount => IncomingCrates(IncomingUnits);
        public double Value => StoreSimulation.RoundMoney(_lots.Sum(x => x.cost));
        internal int Revision { get; private set; }

        public int Ready(string id) => _lots.Where(x => x.productId == id && x.secondsLeft <= 0).Sum(x => x.units);
        public int Incoming(string id) => _lots.Where(x => x.productId == id && x.secondsLeft > 0).Sum(x => x.units);
        public float NextArrival(string id)
        {
            float next = 0;
            foreach (var lot in _lots)
                if (lot.productId == id && lot.secondsLeft > 0 && (next == 0 || lot.secondsLeft < next)) next = lot.secondsLeft;
            return next;
        }

        public static float DeliverySeconds(SupplierKind supplier) => supplier == SupplierKind.Bulk ? 36f : supplier == SupplierKind.Regional ? 24f : 12f;

        internal bool AddOrder(string id, SupplierQuotes.Quote q, float extraMult = 1f)
        {
            if (string.IsNullOrEmpty(id) || q.Units <= 0 || q.Units > Free || q.Total <= 0 || double.IsNaN(q.Total) || double.IsInfinity(q.Total)) return false;
            // RB-W5: extraMult is the ordering store's Rank 8 logistics factor
            // (StoreSimulation.LogisticsDeliveryMult), read at order time like
            // the warehouse tier's own multiplier — in-flight lots keep their ETA.
            _lots.Add(new WarehouseLot { productId = id, units = q.Units, cost = q.Total, supplier = q.Supplier, secondsLeft = DeliverySeconds(q.Supplier) * DeliveryMult * extraMult });
            Revision++;
            return true;
        }

        /// <summary>Advance delivery timers; returns units that became ready
        /// this tick (RB-2.8.2 Phase 3: the delivery van / closet feedback).</summary>
        internal int Tick(float dt)
        {
            if (dt <= 0 || float.IsNaN(dt) || float.IsInfinity(dt)) return 0;
            int arrived = 0;
            foreach (var lot in _lots)
            {
                if (lot.secondsLeft <= 0) continue;
                lot.secondsLeft = Math.Max(0, lot.secondsLeft - dt);
                if (lot.secondsLeft <= 0) arrived += lot.units;
                Revision++;
            }
            return arrived;
        }

        /// <summary>Move up to <paramref name="requested"/> ready units of a product out of
        /// the warehouse. Returns how many moved and their allocated invoice cost.</summary>
        internal int Take(string id, int requested, out double cost)
        {
            cost = 0; int taken = 0;
            for (int i = 0; i < _lots.Count && taken < requested;)
            {
                var lot = _lots[i];
                if (lot.productId != id || lot.secondsLeft > 0) { i++; continue; }
                int n = Math.Min(requested - taken, lot.units);
                double part = Shelf.CostForUnits(lot.cost, lot.units, n);
                cost = StoreSimulation.RoundMoney(cost + part); taken += n;
                lot.units -= n; lot.cost = StoreSimulation.RoundMoney(lot.cost - part);
                if (lot.units == 0) _lots.RemoveAt(i); else i++;
            }
            if (taken > 0) Revision++;
            return taken;
        }

        internal WarehouseLot[] Snapshot() => _lots.Select(x => x.Copy()).ToArray();

        internal void ReturnOwned(string productId, int units, double cost)
        {
            if (string.IsNullOrEmpty(productId) || units <= 0 || cost < 0 || double.IsNaN(cost) || double.IsInfinity(cost)) return;
            _lots.Add(new WarehouseLot { productId = productId, units = units,
                cost = StoreSimulation.RoundMoney(cost), recovered = true });
            Revision++;
        }

        internal WarehouseState Copy()
        {
            var copy = new WarehouseState();
            copy.Level = Level;
            copy._lots.AddRange(Snapshot());
            copy.Revision = Revision;
            return copy;
        }

        /// <summary>Rebuild from a save, dropping any lot that is malformed, unknown,
        /// over capacity or financially absurd. Older saves simply have no lots.
        /// RB-W2 migration: <paramref name="savedLevel"/> &lt;= 0 means the save predates
        /// warehouse tiers (its effective capacity was the flat 96), so the warehouse
        /// restores at the tier whose capacity is ≥ 96 — Tier 3 — never smaller.</summary>
        internal static WarehouseState Restore(Economy economy, WarehouseLot[] saved, int savedLevel = 0)
        {
            var state = new WarehouseState();
            state.Level = savedLevel >= 1 ? Math.Max(1, Math.Min(MaxLevel, savedLevel)) : LevelForCapacity(LegacyCapacity);
            if (saved == null) return state;
            foreach (var lot in saved)
            {
                if (lot == null || lot.units <= 0 || lot.units > 100000 || (!lot.recovered && lot.units > state.Free) || !economy.products.Exists(p => p.id == lot.productId)
                    || double.IsNaN(lot.cost) || double.IsInfinity(lot.cost) || lot.cost < 0 || lot.cost > 1e12
                    || float.IsNaN(lot.secondsLeft) || float.IsInfinity(lot.secondsLeft) || !Enum.IsDefined(typeof(SupplierKind), lot.supplier)) continue;
                var copy = lot.Copy();
                copy.cost = StoreSimulation.RoundMoney(copy.cost);
                copy.secondsLeft = Math.Max(0, Math.Min(DeliverySeconds(copy.supplier), copy.secondsLeft));
                state._lots.Add(copy);
            }
            return state;
        }
    }
}
