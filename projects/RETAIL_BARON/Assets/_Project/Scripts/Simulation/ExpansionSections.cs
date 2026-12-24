using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.8.2 Phase 2 — selectable store expansion (Mark: mirror Supermarket
    /// Tycoon's layout logic in original Baron Deco art; no copied assets).
    ///
    /// The plot around the starter store is five named land parcels. The player
    /// CHOOSES which parcel to buy next (build tray card or the gold pad at the
    /// store edge), previews its exact footprint outlined on the ground, sees
    /// the cost and unlocks, confirms, and the walls/floor extend into it —
    /// immediately placeable, because the placement grid, BFS pathing and
    /// collision bounds all read the same footprint rectangle.
    ///
    /// Geometry contract (why parcels, not free-form wings):
    ///  • The footprint is ALWAYS one rectangle: the rank/tile base square
    ///    unioned with each owned parcel's edge. A parcel only ever pushes one
    ///    edge outward, so placement, routing, walls, camera and the facade
    ///    all stay simple rectangle math at every combination.
    ///  • Parcel edges are FIXED land lines. Rank growth expands the base
    ///    square symmetrically and can eventually reach a parcel's line; the
    ///    parcel then adds no more floor (the preview says so plainly) but its
    ///    fixture/customer unlocks are permanent. Buying early buys the space
    ///    when it matters; nothing ever shrinks and no fixture is stranded.
    ///  • The front edge never moves: the storefront, sidewalk and parking lot
    ///    keep their street line at every size (the facade widens instead).
    ///  • The west side is the delivery side (warehouse closet + delivery
    ///    door), so the west parcel is a shallow nook; the open land is east,
    ///    which is why the grand halls run that way. The grid was widened
    ///    east only (LayoutGrid.Width 17→23, origin untouched) so every saved
    ///    fixture cell keeps its meaning.
    ///
    /// Costs against the live economy (start $260, register $60, essentials
    /// ~$163, rank 2 at $750): the West Nook at $450 lands after a few good
    /// days; Back Hall $650 and East Wing $900 bracket the first rank-up;
    /// East II $3,500 sits between ranks 3–4; the Grand East Hall $12,000 is
    /// aspirational, between ranks 4–5. Every parcel also grants +2 fixture
    /// slots and +2 customer capacity, permanently.
    ///
    /// Pure C# — EditMode tested (Expansion282Tests).
    /// </summary>
    public enum SectionId { WestNook = 0, BackHall = 1, EastWing = 2, EastWingII = 3, GrandEastHall = 4 }

    public sealed class SectionDef
    {
        public SectionId id;
        public string name;
        public string blurb;
        public int cost;
        public SectionId? prerequisite;
        /// <summary>Which footprint edge this parcel pushes, and to what fixed land line.</summary>
        public char edge;        // 'W' minX, 'E' maxX, 'B' minZ (back)
        public float edgeLine;
        public int fixtureBonus = 2;
        public int customerBonus = 2;
    }

    /// <summary>The store footprint rectangle in world metres. The one shape
    /// placement, pathing, collision, walls, facade and camera all read.</summary>
    public struct FootprintRect
    {
        public float MinX, MaxX, MinZ, MaxZ;
        public FootprintRect(float minX, float maxX, float minZ, float maxZ)
        { MinX = minX; MaxX = maxX; MinZ = minZ; MaxZ = maxZ; }
        public float Width => MaxX - MinX;
        public float Depth => MaxZ - MinZ;
        public float CentreX => (MinX + MaxX) * 0.5f;
        public float CentreZ => (MinZ + MaxZ) * 0.5f;
        public float Area => Width * Depth;
        public bool Contains(float x, float z, float inset = 0f) =>
            x >= MinX + inset && x <= MaxX - inset && z >= MinZ + inset && z <= MaxZ - inset;
        public override string ToString() => $"[{MinX:0.0}..{MaxX:0.0}]x[{MinZ:0.0}..{MaxZ:0.0}]";
    }

    public static class ExpansionSections
    {
        public const int Count = 5;

        public static readonly SectionDef[] Defs =
        {
            new SectionDef { id = SectionId.WestNook, name = "West Nook", cost = 450,
                blurb = "The side plot by the delivery lane — a snug extra aisle.",
                edge = 'W', edgeLine = -8.5f },
            new SectionDef { id = SectionId.BackHall, name = "Back Hall", cost = 650,
                blurb = "Push the back wall out for a deep stock-and-shelves hall.",
                edge = 'B', edgeLine = -9.75f },
            new SectionDef { id = SectionId.EastWing, name = "East Wing", cost = 900,
                blurb = "Open land to the east — a full new wing of shop floor.",
                edge = 'E', edgeLine = 8.5f },
            new SectionDef { id = SectionId.EastWingII, name = "East Wing II", cost = 3500,
                blurb = "Extend the east wing into a proper department row.",
                edge = 'E', edgeLine = 11.5f, prerequisite = SectionId.EastWing },
            new SectionDef { id = SectionId.GrandEastHall, name = "Grand East Hall", cost = 12000,
                blurb = "The whole east plot: a grand hall worthy of the Baron.",
                edge = 'E', edgeLine = 14.5f, prerequisite = SectionId.EastWingII },
        };

        public static SectionDef Def(SectionId id) => Defs[(int)id];
        public static bool Owned(int mask, SectionId id) => (mask & (1 << (int)id)) != 0;
        public static int OwnedCount(int mask)
        { int n = 0; for (int i = 0; i < Count; i++) if (Owned(mask, (SectionId)i)) n++; return n; }
        /// <summary>Mask with every unknown bit stripped (save sanitising).</summary>
        public static int SanitizeMask(int mask) => mask & ((1 << Count) - 1);

        /// <summary>The base square for an effective floor size (rank + floor
        /// tiles): centred x=0, front edge toward the street (+z).</summary>
        public static FootprintRect BaseRect(float effectiveFloorSize)
        {
            float s = effectiveFloorSize;
            return new FootprintRect(-s / 2f, s / 2f, -s * 0.75f + 1.5f, s * 0.25f + 1.5f);
        }

        /// <summary>Footprint for a base size + owned parcels. Edges only ever
        /// move outward from the base square, so rank growth after a purchase
        /// can never shrink the store or strand a fixture.</summary>
        public static FootprintRect RectFor(float effectiveFloorSize, int mask)
        {
            var r = BaseRect(effectiveFloorSize);
            for (int i = 0; i < Count; i++)
            {
                if (!Owned(mask, (SectionId)i)) continue;
                var d = Defs[i];
                if (d.edge == 'W') r.MinX = Math.Min(r.MinX, d.edgeLine);
                else if (d.edge == 'E') r.MaxX = Math.Max(r.MaxX, d.edgeLine);
                else r.MinZ = Math.Min(r.MinZ, d.edgeLine);
            }
            return r;
        }

        /// <summary>The strip a parcel would add right now (the preview
        /// outline): the part of the new footprint outside the current one.
        /// Empty (zero area) when rank growth already covers the parcel.</summary>
        public static FootprintRect GainStrip(float effectiveFloorSize, int mask, SectionId id)
        {
            var now = RectFor(effectiveFloorSize, mask);
            var next = RectFor(effectiveFloorSize, mask | (1 << (int)id));
            if (next.MinX < now.MinX) return new FootprintRect(next.MinX, now.MinX, next.MinZ, next.MaxZ);
            if (next.MaxX > now.MaxX) return new FootprintRect(now.MaxX, next.MaxX, next.MinZ, next.MaxZ);
            if (next.MinZ < now.MinZ) return new FootprintRect(next.MinX, next.MaxX, next.MinZ, now.MinZ);
            return new FootprintRect(now.MaxX, now.MaxX, now.MinZ, now.MaxZ); // zero area
        }

        public static float GainArea(float effectiveFloorSize, int mask, SectionId id)
        {
            var now = RectFor(effectiveFloorSize, mask);
            var next = RectFor(effectiveFloorSize, mask | (1 << (int)id));
            return Math.Max(0f, next.Area - now.Area);
        }

        /// <summary>Phase 4 hook (buildable lighting): ceiling anchor points
        /// over the current footprint on a 3 m grid, inset from the walls.
        /// The lighting system will hang purchasable fixtures from these;
        /// nothing renders from them yet (no show items).</summary>
        public static List<Vec2> LightingAnchors(FootprintRect r)
        {
            // Phase 4: evenly distributed ~3 m grid. The Phase 2 walk
            // (MinX+1.5 step 3) stranded a 3.5 m unlit strip on the far
            // wall of the starter store — a full pendant grid only
            // covered 82% of the floor. Even cells keep every wall
            // within a pendant's reach, symmetric at any footprint.
            var pts = new List<Vec2>();
            int nx = System.Math.Max(1, (int)System.Math.Round(r.Width / 3f));
            int nz = System.Math.Max(1, (int)System.Math.Round(r.Depth / 3f));
            for (int i = 0; i < nx; i++)
                for (int j = 0; j < nz; j++)
                    pts.Add(new Vec2(
                        r.MinX + r.Width * (i + 0.5f) / nx,
                        r.MinZ + r.Depth * (j + 0.5f) / nz));
            return pts;
        }

        /// <summary>Phase 4 hook: exterior lamp anchor points along the
        /// storefront sidewalk and the parking-lot edge. Anchors that would
        /// otherwise land directly in front of the entrance doorway/awning
        /// (x = -3.6) shift cleanly to flank it.</summary>
        public static List<Vec2> ExteriorLampAnchors(FootprintRect r)
        {
            const float doorX = -3.6f;
            const float clearance = 1.65f;
            var pts = new List<Vec2>();
            for (float x = r.MinX + 1f; x <= r.MaxX - 0.9f; x += 4.5f)
            {
                float lx = x;
                if (Math.Abs(lx - doorX) < clearance)
                {
                    float shifted = lx <= doorX ? doorX - 1.85f : doorX + 1.85f;
                    lx = Math.Max(r.MinX + 0.25f, Math.Min(r.MaxX - 0.25f, shifted));
                }
                pts.Add(new Vec2(lx, r.MaxZ + 1.1f)); // sidewalk line
            }
            return pts;
        }
    }

    /// <summary>
    /// Phase 3 hooks (parking/sign upgrade tiers + demand model). The fields
    /// persist now (SandboxSettings.ParkingTier / SignTier, additive v5) and
    /// the view already reads BayCount, so Phase 3 tiers them without a save
    /// migration. No demand effect is wired yet — that is Phase 3's job.
    /// </summary>
    public static class ExteriorHooks
    {
        public const int BaseBays = 6;
        public const int MaxParkingTier = 3;
        /// <summary>Marked bays at a parking tier: 6 / 8 / 11 / 14.</summary>
        public static int BayCountForTier(int parkingTier)
        {
            int t = Math.Max(0, Math.Min(MaxParkingTier, parkingTier));
            return BaseBays + t * 2 + (t >= 2 ? 1 : 0) + (t >= 3 ? 1 : 0);
        }
        /// <summary>Effective sign tier: an explicit tier (1..4 stored) wins;
        /// 0 = auto, following Marketing (SignTiers).</summary>
        public static int EffectiveSignTier(int storedSignTier, int marketingLevel) =>
            storedSignTier >= 1 && storedSignTier <= 4
                ? storedSignTier - 1
                : SignTiers.TierForMarketing(marketingLevel);
    }
}
