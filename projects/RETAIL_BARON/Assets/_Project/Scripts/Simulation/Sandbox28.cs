using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>One product's sale sticker (RB-2.8 #14 row 19). Save-safe flat fields.</summary>
    [Serializable]
    public sealed class PromoEntry
    {
        public string productId;
        public int percent; // 0, 10, 25 or 50
    }

    /// <summary>One daily objective (RB-2.8 #14 row 26, from the Retail Store
    /// Tycoon 3D audit's candidate additions). Progress is measured against the
    /// baselines snapshotted when the day's set was generated, so yesterday's
    /// play can never pre-complete today's objectives.</summary>
    [Serializable]
    public sealed class DailyObjective
    {
        public int kind;          // 0 Serve, 1 Earn, 2 FullShelves, 3 CleanMesses, 4 ParkCars (Phase 3)
        public double target;
        public double baseline;   // Served/Earned at generation; unused for kind 2
        public double reward;
        public bool claimed;
        public string Label =>
            kind == 0 ? "Serve " + (int)target + " customers" :
            kind == 1 ? "Earn $" + (int)target + " today" :
            kind == 3 ? "Clean up " + (int)target + " messes" :
            kind == 4 ? "Park " + (int)target + " customer cars" :
                        "Fill " + (int)target + " shelves completely";
    }

    /// <summary>
    /// RB-2.8 — the sandbox variables of BENCHMARK_DESIGN_PASS §6, implemented.
    /// The 2.7 pass designed 24 variable groups and implemented none of them;
    /// several already existed in other systems (store name, per-product pricing,
    /// per-shelf assignment, free placement, decor, warehouse tiers, branch
    /// identity, Baron outfits, campaigns). This class owns the ones that were
    /// still missing, each with a visible effect (standing rule: NO invisible
    /// upgrades):
    ///
    ///   §6 #2  Sign style / size / colour — bigger, grander signs pull measurably
    ///          more footfall (SignTrafficMult, read by SpawnInterval) and the
    ///          Town sign renders style/size/colour.
    ///   §6 #3  Store colours (walls / floor / roof / trim) — applied to the
    ///          store and Town materials by the views.
    ///   §6 #9  Fixture style per department (Standard / Premium / Themed) —
    ///          Premium shelves hold +2 and wear gold trim; Themed shelves wear
    ///          the department colour. Applied at product assignment.
    ///   §6 #11 "I do it / Helper does it" per department — stockers (and the
    ///          cleaning-duty check) skip player-reserved departments; the
    ///          manager's auto-restock does the same.
    ///   §6 #12 Staff uniform colour — the staff models wear it.
    ///   §6 #13 Auto-order target per department (A Little / Plenty / Lots) —
    ///          the manager refills a department's shelves at its own threshold.
    ///   §6 #15 Carry gear tiers — see CarryGear (also #10's remainder).
    ///   §6 #17 Music picker — the player's chosen track wins over the rotation
    ///          in AudioDirector (Auto = the 2.7 rotation).
    ///   §6 #18 Day length (Short / Standard / Long) — scales the rush cadence,
    ///          the store's daily rhythm.
    ///   §6 #19 Promotions — a sale sticker per product: PriceOf drops by the
    ///          sticker percent (through ProductPriceMultiplier, so demand and
    ///          the gouging check see the real till price), and the picker /
    ///          shelf sign shows the sticker.
    ///   §6 #20 Baskets vs carts vs both — CarryAid bends BasketCapacity:
    ///          Baskets −1 (min 1), Carts = the classic behaviour, Both +1.
    ///   §6 #24 Comfort toggles — Helper hints on/off, auto-collect on/off.
    ///   §6 #25 (RST3D candidate) Offline earnings cap as a first-class choice:
    ///          2h / 4h / 8h, applied to Economy.maxOfflineMins at load.
    ///   §6 #26 (RST3D candidate) Daily objectives — three a day, deterministic
    ///          per date, cash rewards, claimed from the goals sheet.
    ///   §6 #27 (RST3D candidate) Multi-floor expansion — EVALUATED AND NOT
    ///          BUILT: RST3D itself flags scope/monetisation as Mark's calls.
    ///          Its ground-floor form, tap-to-buy floor tiles, IS built (#13):
    ///          see StoreSimulation.FloorTiles / TryBuyFloorTile.
    ///
    /// Persistence: SaveData carries these as additive v5 fields with sentinel
    /// defaults (the W1–W4 pattern), so a pre-2.8 save restores with the classic
    /// behaviour of every variable — nothing changes under an existing player.
    /// </summary>
    [Serializable]
    public sealed class SandboxSettings
    {
        public const int SignStyleCount = 6;
        public const int SignColorCount = 8;
        public const int PaletteCount = 8;
        public const int UniformColorCount = 6;
        public static readonly int[] PromoPercents = { 0, 10, 25, 50 };
        public static readonly int[] OfflineCapChoices = { 2, 4, 8 };

        public int SignStyle;            // 0..5 (5 = Grand)
        public int SignSize = 1;         // 1..3
        public int SignColor;            // 0..7
        public int WallColor, FloorColor, RoofColor, TrimColor; // 0..7 each
        public int UniformColor;         // 0..5
        public int MusicChoice = -1;     // -1 Auto, 0..3 pinned track
        public int DayLength = 1;        // 0 Short, 1 Standard, 2 Long
        public int CarryAid = 1;         // 0 Baskets, 1 Carts, 2 Both
        public int OfflineCapIdx = 2;    // index into OfflineCapChoices (8h, the standing cap)
        public bool HelperHints = true;
        public bool AutoCollect;         // comfort: auto-collect the offline receipt on return
        public int CarryGear;            // 0 Hands, 1 Hand Truck, 2 Trolley (see CarryGear)
        public int FloorTiles;           // #13 tap-to-buy floor expansion, in half-metre steps
        // RB-2.8.2 Phase 2 (additive v5, absent = 0 = nothing bought, exactly
        // the pre-Phase-2 store): owned expansion parcels bitmask
        // (ExpansionSections), plus the Phase 3 exterior tier hooks.
        public int SectionsMask;         // bit per SectionId
        public int ParkingTier;          // Phase 3: 0..3 (ExteriorHooks.BayCountForTier)
        public int SignTier;             // Phase 3: 0 auto (Marketing), 1..4 purchased explicit
        public int LightingLevel = 50;   // Phase 4 hook: 0..100, 50 = today's fixed lighting (demand-neutral)

        public List<PromoEntry> Promos = new List<PromoEntry>();
        // Per-department arrays, sized to Economy.departments at first use.
        public bool[] HelperDept = new bool[0];   // true = helpers may restock this department
        public int[] AutoTarget = new int[0];     // 0 Little, 1 Plenty, 2 Lots
        public int[] FixtureStyle = new int[0];   // 0 Standard, 1 Premium (+2 max stock, gold trim in view)

        public void EnsureDeptArrays(int deptCount)
        {
            if (HelperDept.Length != deptCount)
            {
                var next = new bool[deptCount];
                for (int i = 0; i < deptCount; i++) next[i] = i >= HelperDept.Length || HelperDept[i];
                HelperDept = next;
            }
            if (AutoTarget.Length != deptCount)
            {
                var next = new int[deptCount];
                for (int i = 0; i < deptCount; i++) next[i] = i < AutoTarget.Length ? AutoTarget[i] : 1;
                AutoTarget = next;
            }
            if (FixtureStyle.Length != deptCount)
            {
                var next = new int[deptCount];
                for (int i = 0; i < deptCount; i++) next[i] = i < FixtureStyle.Length ? FixtureStyle[i] : 0;
                FixtureStyle = next;
            }
        }

        public bool HelperRestocksDept(int dept) => dept < 0 || dept >= HelperDept.Length || HelperDept[dept];

        /// <summary>The manager's refill threshold for a department, from its
        /// auto-order target: A Little refills late (0.35), Plenty uses the
        /// player's global threshold, Lots refills early (0.85).</summary>
        public float AutoThresholdFor(int dept, float globalThreshold)
        {
            int t = dept >= 0 && dept < AutoTarget.Length ? AutoTarget[dept] : 1;
            return t == 0 ? 0.35f : t == 2 ? 0.85f : globalThreshold;
        }

        public int FixtureStyleFor(int dept) => dept >= 0 && dept < FixtureStyle.Length ? FixtureStyle[dept] : 0;

        /// <summary>Footfall multiplier from the sign: each size step +8%, the
        /// Grand style a further +5%. A small plain sign is the classic 1.0 —
        /// rewards high, never a punishment for starting small.</summary>
        public float SignTrafficMult => 1f + Math.Max(0, SignSize - 1) * 0.08f + (SignStyle >= 5 ? 0.05f : 0f);

        /// <summary>Rush-cadence multiplier from the day-length choice: a Short
        /// day runs its rhythm faster, a Long day slower.</summary>
        public float DayCadenceMult => DayLength == 0 ? 1.4f : DayLength == 2 ? 0.7f : 1f;

        public int BasketDelta => CarryAid == 0 ? -1 : CarryAid == 2 ? 1 : 0;

        public int OfflineCapHours => OfflineCapChoices[Math.Max(0, Math.Min(OfflineCapChoices.Length - 1, OfflineCapIdx))];

        public int PromoFor(string productId)
        {
            if (string.IsNullOrEmpty(productId)) return 0;
            var e = Promos.Find(x => x.productId == productId);
            return e != null ? e.percent : 0;
        }

        public void SetPromo(string productId, int percent)
        {
            if (string.IsNullOrEmpty(productId)) return;
            percent = Array.IndexOf(PromoPercents, percent) >= 0 ? percent : 0;
            var e = Promos.Find(x => x.productId == productId);
            if (percent == 0) { if (e != null) Promos.Remove(e); return; }
            if (e == null) Promos.Add(new PromoEntry { productId = productId, percent = percent });
            else e.percent = percent;
        }

        /// <summary>Take the other store's free choices — looks, music and
        /// comfort — but nothing that was bought (tiles, parcels, gear, tiers).</summary>
        public void CopyPreferences(SandboxSettings from)
        {
            SignStyle = from.SignStyle; SignSize = from.SignSize; SignColor = from.SignColor;
            WallColor = from.WallColor; FloorColor = from.FloorColor; RoofColor = from.RoofColor; TrimColor = from.TrimColor;
            UniformColor = from.UniformColor; MusicChoice = from.MusicChoice;
            DayLength = from.DayLength; CarryAid = from.CarryAid; OfflineCapIdx = from.OfflineCapIdx;
            HelperHints = from.HelperHints; AutoCollect = from.AutoCollect;
        }

        public SandboxSettings Copy()
        {
            var c = (SandboxSettings)MemberwiseClone();
            // JsonUtility can hand back null collections for fields a save never
            // wrote; Copy must survive them (Restore calls it on raw save data).
            c.Promos = Promos == null ? new List<PromoEntry>() : Promos.ConvertAll(x => new PromoEntry { productId = x.productId, percent = x.percent });
            c.HelperDept = HelperDept == null ? new bool[0] : (bool[])HelperDept.Clone();
            c.AutoTarget = AutoTarget == null ? new int[0] : (int[])AutoTarget.Clone();
            c.FixtureStyle = FixtureStyle == null ? new int[0] : (int[])FixtureStyle.Clone();
            return c;
        }
    }

    /// <summary>RB-2.8 (#10 remainder + §6 #15) — the Baron's carry gear.
    /// Hands carry one batch box (12 units, the classic behaviour); the Hand
    /// Truck carries two boxes; the Trolley three. Visible gear: the view draws
    /// the truck/trolley with the carried boxes. Purchases are one-off, in
    /// order, and never expire.</summary>
    public static class CarryGear
    {
        public static readonly string[] Names = { "Hands", "Hand Truck", "Trolley" };
        public static readonly double[] Costs = { 0, 250, 900 };
        public const int MaxGear = 2;
        public static int BoxesFor(int gear) => 1 + Math.Max(0, Math.Min(MaxGear, gear));
        public static int CapacityFor(int gear) => BoxesFor(gear) * WarehouseState.BatchSize;
        public static double NextCost(int gear) => gear >= 0 && gear < MaxGear ? Costs[gear + 1] : 0;
    }

    /// <summary>The day's three objectives, generated deterministically from the
    /// date key so a save/restore or a second device agrees on the set.</summary>
    [Serializable]
    public sealed class DailyObjectivesState
    {
        public string DayKey = "";
        public List<DailyObjective> Objectives = new List<DailyObjective>();

        public void EnsureFor(string dayKey, double servedBaseline, double earnedBaseline,
            double messesBaseline = 0, double carsBaseline = 0)
        {
            if (DayKey == dayKey && Objectives.Count == 3) return;
            DayKey = dayKey ?? "";
            Objectives = Generate(DayKey, servedBaseline, earnedBaseline, messesBaseline, carsBaseline);
        }

        static List<DailyObjective> Generate(string dayKey, double served, double earned,
            double messes = 0, double cars = 0)
        {
            int seed = 17;
            foreach (char c in dayKey) seed = seed * 31 + c;
            var rng = new Random(seed);
            // Phase 3: the third objective rotates through shelves / messes /
            // parking by date, so the day's quests teach the new systems too.
            int third = rng.Next(3);
            var list = new List<DailyObjective>
            {
                new DailyObjective { kind = 0, target = 10 + rng.Next(4) * 5, baseline = served },
                new DailyObjective { kind = 1, target = 150 + rng.Next(5) * 75, baseline = earned },
                third == 0 ? new DailyObjective { kind = 2, target = 2 + rng.Next(3), baseline = 0 }
                : third == 1 ? new DailyObjective { kind = 3, target = 3 + rng.Next(4), baseline = messes }
                : new DailyObjective { kind = 4, target = 8 + rng.Next(5) * 2, baseline = cars },
            };
            foreach (var o in list) o.reward = Math.Round(o.target * (o.kind == 1 ? 0.25 : o.kind == 0 ? 4 : o.kind == 2 ? 30 : o.kind == 3 ? 12 : 6));
            return list;
        }

        /// <summary>Current progress of one objective against live sim numbers.</summary>
        public static double ProgressOf(DailyObjective o, double served, double earned, int fullShelves,
            double messesCleaned = 0, double carsParked = 0)
        {
            if (o == null) return 0;
            double raw = o.kind == 0 ? served - o.baseline
                : o.kind == 1 ? earned - o.baseline
                : o.kind == 3 ? messesCleaned - o.baseline
                : o.kind == 4 ? carsParked - o.baseline
                : fullShelves;
            return Math.Max(0, Math.Min(o.target, raw));
        }

        public DailyObjectivesState Copy()
        {
            var c = new DailyObjectivesState { DayKey = DayKey };
            if (Objectives != null)
                foreach (var o in Objectives) if (o != null) c.Objectives.Add(new DailyObjective { kind = o.kind, target = o.target, baseline = o.baseline, reward = o.reward, claimed = o.claimed });
            return c;
        }
    }
}
