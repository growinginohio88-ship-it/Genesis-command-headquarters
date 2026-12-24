using System;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.8.2 Phase 3 — the customer demand model (Mark, verbatim: "Amount
    /// of parking, determines the amount of customers. Reputation also.
    /// Customers shouldnt just arrive randomly.").
    ///
    /// Arrivals are no longer a bare timer. Every arrival attempt is a party
    /// that either drives in (needs a free parking bay — a full lot turns the
    /// car away, visibly) or walks in from the neighbourhood (a small
    /// baseline, so a tiny lot is never a death spiral). HOW OFTEN parties
    /// try to arrive is this file's deterministic curve; the only randomness
    /// left is mild jitter on the interval (±15%) and which party shows up.
    ///
    ///   attempts/min = base(tier) × Rep × Marketing × SignTier × Price
    ///                  × Stock × Variety × Cleanliness × Lighting × Decor
    ///                  × Campaign × Rush × SandboxSign × ParkingPull
    ///
    /// base(tier) is the tier's classic spawn cadence, and every factor is
    /// centred near 1.0 for a normally-run store, so the tuned economy keeps
    /// its pace while each lever the player can see moves footfall in the
    /// direction the HUD says it does. Parking's main effect is the hard
    /// concurrency cap (bays = parties in cars at once, ExteriorHooks); the
    /// small ParkingPull term is the "nicer lot draws a few more drivers"
    /// part. Lighting is Phase 4's clean input: LightingLevel01 = 0.5 is
    /// neutral today, buildable lighting will move it.
    ///
    /// Pure C# — EditMode tested (Phase3DemandTests).
    /// </summary>
    public static class DemandModel
    {
        /// <summary>Walk-in parties allowed at once before any expansion:
        /// the neighbourhood baseline. Each owned parcel adds one (a bigger
        /// store is more of a local landmark), so walk-ins scale gently and
        /// parking stays the main capacity lever.</summary>
        public const int WalkInBaseCap = 2;

        public static int WalkInCap(int sectionsOwned) => WalkInBaseCap + Math.Max(0, sectionsOwned);

        /// <summary>Share of arrival attempts that come by car. More bays =
        /// more drivers try; the rest walk. 6 bays → 75%, 14 → 87.5%.</summary>
        public static float CarShare(int bays) => bays / (float)(bays + WalkInBaseCap);

        // ---- factor curves (each centred ~1.0 for a normal store) ----
        /// <summary>Purchased sign tier footfall: painted board 1.0 → grand
        /// marquee 1.22. (Marketing-auto sign visuals don't double-count:
        /// Marketing's own factor already pays for those.)</summary>
        public static float SignTierFactor(int purchasedSignTier) =>
            purchasedSignTier <= 0 ? 1f : purchasedSignTier == 1 ? 1.06f : purchasedSignTier == 2 ? 1.13f : 1.22f;

        /// <summary>Nicer, bigger lot pulls a few more drivers: tier 0 is the
        /// plain lot (0.96), the grand landscaped lot 1.12. The cap is the
        /// real lever; this is the draw.</summary>
        public static float ParkingPullFactor(int parkingTier) =>
            parkingTier <= 0 ? 0.96f : parkingTier == 1 ? 1.02f : parkingTier == 2 ? 1.07f : 1.12f;

        /// <summary>Shelf fill (units on placed assigned fixtures / their
        /// capacity): full shelves 1.10, half-full ~0.93, bare 0.75. Word
        /// gets around when the shelves are empty.</summary>
        public static float StockFactor(float fill01) =>
            0.75f + 0.35f * Math.Max(0f, Math.Min(1f, fill01));

        /// <summary>Variety: stocked departments beyond the first two pull
        /// one-stop shoppers, +2% each up to +12% at eight departments.</summary>
        public static float VarietyFactor(int stockedDepartments) =>
            0.96f + 0.02f * Math.Min(8, Math.Max(0, stockedDepartments));

        /// <summary>Cleanliness: spotless 1.0, lived-in (70) 0.955, dirty
        /// (40) 0.91, filthy 0.85. A dirty store quietly loses footfall on
        /// top of the Reputation drift it already caused.</summary>
        public static float CleanlinessFactor(float cleanliness) =>
            0.85f + 0.15f * Math.Max(0f, Math.Min(100f, cleanliness)) / 100f;

        /// <summary>Phase 4 hook: buildable lighting will drive this 0..1
        /// input. 0.5 (today's fixed lighting) is exactly neutral; a fully
        /// lit store gains +5%, a dark one loses 5%.</summary>
        public static float LightingFactor(float lighting01) =>
            0.95f + 0.10f * Math.Max(0f, Math.Min(1f, lighting01));

        /// <summary>Functional decor: placed decor rating supports footfall
        /// a little (its main channel stays Reputation drift).</summary>
        public static float DecorFactor(int decorRating) =>
            1f + Math.Min(15, Math.Max(0, decorRating)) * 0.004f;

        /// <summary>VIP chance per party: nobody famous visits a store the
        /// town doesn't love yet. Rep 75 → 0%, Rep 100 → 6%.</summary>
        public static float VipChance(float rep) =>
            rep < 75f ? 0f : Math.Min(0.06f, (rep - 75f) / 25f * 0.06f);
    }

    /// <summary>One parking-lot upgrade tier (Phase 3). Tier 0 is the plain
    /// lot every existing save already has.</summary>
    public sealed class ParkingTierDef
    {
        public int tier; public string name; public string blurb; public int cost;
        public int Bays => ExteriorHooks.BayCountForTier(tier);
    }

    /// <summary>One storefront-sign upgrade tier (Phase 3). Tier 0 is the
    /// painted board; buying sets Sandbox.SignTier explicitly (tier+1), so
    /// the Marketing-auto visual and the purchased sign never fight.</summary>
    public sealed class SignTierDef
    {
        public int tier; public string name; public string blurb; public int cost;
    }

    public static class ExteriorTiers
    {
        // Costs against the live economy (register $60, first parcel $450,
        // rank 2 at $750, Marketing $420): the first parking/sign steps land
        // in the first days, the grand tiers sit beside East Wing II ($3,500)
        // and beyond — aspirational, never a wall.
        public static readonly ParkingTierDef[] Parking =
        {
            new ParkingTierDef { tier = 0, name = "Plain Lot", cost = 0,
                blurb = "Six painted bays on plain asphalt." },
            new ParkingTierDef { tier = 1, name = "Paved & Painted", cost = 350,
                blurb = "Fresh surfacing, crisp bay markings and gold wheel stops. 8 bays." },
            new ParkingTierDef { tier = 2, name = "Lit & Landscaped", cost = 950,
                blurb = "Lamp posts, planter hedges and a cream driving lane. 11 bays." },
            new ParkingTierDef { tier = 3, name = "Grand Baron Lot", cost = 2400,
                blurb = "Deco paving, crest medallions, gold-trimmed lamps and topiary. 14 bays." },
        };

        public static readonly SignTierDef[] Sign =
        {
            new SignTierDef { tier = 0, name = "Painted Board", cost = 0,
                blurb = "The classic cream board with maroon lettering." },
            new SignTierDef { tier = 1, name = "Carved Sign, Gold Letters", cost = 300,
                blurb = "A carved maroon board, gold frame and raised gold letters. +6% footfall." },
            new SignTierDef { tier = 2, name = "Imperial Crest Sign", cost = 850,
                blurb = "Bigger board, crowned-cart crests and a warm backlight. +13% footfall." },
            new SignTierDef { tier = 3, name = "Grand Baron Marquee", cost = 2200,
                blurb = "The full marquee: bulb crown, gold trim, crest medallion. +22% footfall." },
        };
    }

    /// <summary>What kind of mess is on the floor. Each kind has its own
    /// readable visual (spill puddle, dropped goods, trash, muddy puddle);
    /// none of them ever blocks a path — shoppers walk around/over them,
    /// they only cost cleanliness and footfall until cleaned.</summary>
    public enum MessKind { Spill = 0, DroppedGoods = 1, Trash = 2, Puddle = 3 }

    /// <summary>One visual mess on the shop floor (Mark: "Messes should be
    /// visual, and able to be cleaned by clicking or a janitor."). Grime is
    /// how many cleanliness points cleaning it restores.</summary>
    [Serializable]
    public sealed class Mess
    {
        public int id;
        public int kind;          // MessKind
        public float x, z;        // floor position (world metres)
        public float grime;       // cleanliness points this mess is worth
        public float seed;        // view variation (rotation/scale), stable per mess
        public MessKind Kind => (MessKind)kind;
        public Vec2 Position => new Vec2(x, z);
        public string Label => Kind switch
        {
            MessKind.Spill => "Spill",
            MessKind.DroppedGoods => "Dropped goods",
            MessKind.Trash => "Trash",
            _ => "Puddle",
        };
    }

    public enum JanitorPhase { Idle, Walk, Clean }

    /// <summary>A janitor agent on the floor: patrols between waypoints,
    /// walks to the nearest mess with mop and bucket, cleans it. Mirrors
    /// the Stocker agent shape; the roster record (StaffMember, role
    /// Janitor) carries quality/morale/wages like every other role.</summary>
    public sealed class Janitor
    {
        public int Index;
        public Vec2 Position;
        public float Heading;
        public JanitorPhase Phase;
        internal System.Collections.Generic.List<Vec2> Route = new System.Collections.Generic.List<Vec2>();
        internal Mess Target;
        internal float Timer;
        internal float Wait;
        internal int PatrolStep;
    }

    /// <summary>Phase 3 milestones: quests tied to parking, sign, messes,
    /// departments and VIPs, paid like goals but kept OUT of the goal chain
    /// (inserting into the chain would renumber every existing save's
    /// GoalIdx). Claimed state is one additive bitmask.</summary>
    public sealed class MilestoneDef
    {
        public string id; public string text; public double target; public int reward;
    }

    public static class Phase3Milestones
    {
        public static readonly MilestoneDef[] Defs =
        {
            new MilestoneDef { id = "park25",    text = "Park 25 customer cars",            target = 25,  reward = 60 },
            new MilestoneDef { id = "parking1",  text = "Upgrade the parking lot",          target = 1,   reward = 80 },
            new MilestoneDef { id = "sign1",     text = "Upgrade the storefront sign",      target = 1,   reward = 80 },
            new MilestoneDef { id = "clean10",   text = "Clean up 10 messes",               target = 10,  reward = 70 },
            new MilestoneDef { id = "janitor1",  text = "Hire a janitor",                   target = 1,   reward = 90 },
            new MilestoneDef { id = "deptfix",   text = "Stock a bakery counter or drinks vending machine", target = 1, reward = 120 },
            new MilestoneDef { id = "vip1",      text = "Serve a VIP customer",             target = 1,   reward = 150 },
            new MilestoneDef { id = "grandlot",  text = "Build the Grand Baron Lot or Grand Marquee", target = 1, reward = 500 },
        };
    }
}
