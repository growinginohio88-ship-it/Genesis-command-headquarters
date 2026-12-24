using System;
using System.Collections.Generic;
using System.Linq;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// The whole store game as plain C#: money, stock, shoppers, staff, goals, rush hours, rivals.
    /// No UnityEngine references, so it can be unit-tested and fast-forwarded.
    /// Views read the public state every frame and listen to the events for effects and sounds.
    /// Ported from the prototype's game.js and town.js.
    /// </summary>
    public sealed partial class StoreSimulation
    {
        public readonly Economy E;
        public readonly StoreLayout Layout;
        readonly IRandom _rng;

        // ---- State ----
        public double Cash;
        // RB-U04 finance: ONE ledger, ONE supplier model, ONE warehouse. Branches hold the
        // flagship's instances (Company.Attach), so the whole company shares one set of books.
        public OperatingLedger Operations = new OperatingLedger();
        public WarehouseState Warehouse = new WarehouseState();

        // RB-2.8 (#14): the sandbox variables (Sandbox28.cs) and the daily
        // objectives state. Owned by the root sim; branch snapshots carry their
        // own copies through SaveData like every other store state.
        public SandboxSettings Sandbox = new SandboxSettings();
        public DailyObjectivesState DailyObjectives = new DailyObjectivesState();
        public bool CompareSuppliers; // saved choice; false = Standard supplier (the pre-U04 restock math)
        internal bool IsBranch;       // a branch never advances warehouse delivery timers (the flagship does)
        internal bool ClosedPeriodOnLastTick;
        public double AutoSpendableCash => Operations.AutoBudget(Cash);
        public static double RoundMoney(double amount) => Math.Round(amount, 2, MidpointRounding.AwayFromZero);
        public void SetCashReserve(double amount)
        {
            if (!double.IsNaN(amount) && !double.IsInfinity(amount)) Operations.Reserve = RoundMoney(Math.Max(0, Math.Min(1e9, amount)));
        }
        /// <summary>Total invoice value of stock on shelves plus goods in the warehouse.</summary>
        public double InventoryCost => RoundMoney(Shelves.Sum(s => s.StockCost) + Warehouse.Value);
        public float Rep;
        // ---------------------------------------------------------- cleanliness (RB-W1)
        /// <summary>Store cleanliness, 0..100, starting spotless. Every completed shopper
        /// visit (checkout, walkout or a no-purchase exit — each passes through Leave) makes
        /// a small mess (<see cref="MessPerVisit"/>); idle stockers clean it back up
        /// (<see cref="CleanRatePerSec"/> per cleaning stocker, only while no shelf needs
        /// restocking and cleanliness is below <see cref="CleanDutyBelow"/>). Its ONE benefit
        /// is Reputation: it feeds the drift via <see cref="CleanlinessDriftPerSec"/> and
        /// nothing else. Persisted in SaveData as an additive v4 field (schema stays v4).</summary>
        public float Cleanliness = 100f;
        /// <summary>Mess left by one completed shopper visit. A busy hour (~100+ visits)
        /// costs ~35 points if nobody cleans — noticeable, never crushing.</summary>
        public const float MessPerVisit = 0.35f;
        /// <summary>Cleanliness restored per second by one stocker on cleaning duty.</summary>
        public const float CleanRatePerSec = 6f;
        /// <summary>Stockers take cleaning duty only below this cleanliness.</summary>
        public const float CleanDutyBelow = 90f;
        /// <summary>Max Rep drift support from a spotless store (+0.01/s at 100).</summary>
        public const float CleanBonusPerSec = 0.01f;
        /// <summary>Max Rep drift drag from a filthy store (−0.03/s at 0).</summary>
        public const float DirtyDragPerSec = 0.03f;
        /// <summary>How many stockers are on cleaning duty right now (idle, no restock
        /// pending, store below the duty threshold) — for the HUD/tests.</summary>
        public int CleaningStockers { get; private set; }
        /// <summary>True while at least one stocker is on cleaning duty.</summary>
        public bool IsCleaning => CleaningStockers > 0;
        /// <summary>The cleanliness term of the Reputation drift — forgiving curve:
        /// ≥70 gives up to +CleanBonusPerSec scaled by (Cleanliness−70)/30; &lt;40 gives
        /// down to −DirtyDragPerSec scaled by (40−Cleanliness)/40; 40..70 is neutral.</summary>
        public float CleanlinessDriftPerSec =>
            Cleanliness >= 70f ? CleanBonusPerSec * (Cleanliness - 70f) / 30f
            : Cleanliness < 40f ? -DirtyDragPerSec * (40f - Cleanliness) / 40f
            : 0f;

        // ---------------------------------------------------------- staff quality, wage bands, managers (RB-W3)
        /// <summary>
        /// RB-W3 — staff as people, on Mark's philosophy (punishments minimum, rewards high).
        ///
        /// MODEL: cashiers were a bare count (Upg[Cashier] + transient CashierJobs) and
        /// stockers a list of agents (Stockers). W3 adds ONE lightweight roster,
        /// <see cref="Staff"/>: a StaffMember record per hired person, kept sized to the
        /// hired counts by <see cref="SyncStaff"/> (called from Tick, hiring, save
        /// From/Restore and the accessors below). No existing staff API changed: counts,
        /// jobs and agents behave exactly as before; the roster rides alongside them.
        ///
        /// QUALITY: Speed &amp; Skill start at <see cref="StaffBaseQuality"/> (50). Completed
        /// work pays XP — a finished checkout (XpPerCheckout), a finished restock
        /// (XpPerRestock), and time on shift (XpPerShiftMinute per open minute) — and each
        /// XP point converts to +XpQualityGain on BOTH Speed and Skill, capped at 100,
        /// while morale is not demoralized. Quality FALLS only one way: while morale sits
        /// below DemoralizedMorale it decays at QualityDecayPerSec toward — never below —
        /// the floor of 30.
        ///
        /// MORALE (0..100, starts 75) drifts at MoraleDriftPerSec toward the wage band's
        /// target (Low 45 / Fair 70 / Generous 95) plus a workload adjustment: sustained
        /// overload (long queue per cashier, more needy shelves than stockers, a filthy
        /// store for the manager) subtracts 10; a comfortable store adds 5.
        ///
        /// PERFORMANCE flows through ONE helper, <see cref="StaffEfficiency(StaffMember)"/>:
        /// factor = 0.75 + 0.5 x quality/100, so a base-50 staffer works at exactly 1.0x
        /// (the pre-W3 game), a perfect 100 at 1.25x and a floored 30 at 0.90x. It scales
        /// cashier scan speed, stocker walk/restock speed and the stocker cleaning rate.
        ///
        /// WAGE BANDS are per role (CashierBand/StockerBand/ManagerBand, default Fair).
        /// They feed the ONE ledger wage path — Tick passes them to
        /// OperatingLedger.Estimate, whose band-aware WageRate multiplies each role's
        /// Fair rate (Low 0.8x / Fair 1.0x / Generous 1.3x). Fair reproduces the pre-W3
        /// wage amounts exactly. Bands and roster persist as additive v4 save fields.
        ///
        /// MANAGER: one per store, unlocked at Rank/Tier 3, hired for a one-off fee
        /// through TryHireManager (the staff hiring path), paid $22/h at Fair through
        /// the same ledger Estimate. Because the manager lives in the sim, BRANCHES get
        /// one too (Company.TryHireManager) — same rules, shared books. A manager
        /// automates three real tick paths (see TickManager): bills paid in full when
        /// due, auto-restock below the refill threshold inside AutoSpendableCash, and
        /// slow directed cleaning when no stocker is cleaning.
        /// </summary>
        public readonly List<StaffMember> Staff = new List<StaffMember>();
        public WageBand CashierBand = WageBand.Fair, StockerBand = WageBand.Fair, ManagerBand = WageBand.Fair;
        public bool HasManager;
        /// <summary>Total bill money the manager has paid (automation (a) evidence).</summary>
        public double ManagerBillsPaid;
        /// <summary>How many pay runs the manager has made (automation (a) evidence).</summary>
        public int ManagerBillPayments;
        /// <summary>Shelves the manager has auto-restocked (automation (b) evidence).</summary>
        public int ManagerOrdersPlaced;

        public const float StaffBaseQuality = 50f;
        public const float StaffStartMorale = 75f;
        public const float StaffQualityFloor = 30f;
        public const float StaffQualityCap = 100f;
        public const float XpPerCheckout = 1f;
        public const float XpPerRestock = 1f;
        /// <summary>XP each member earns per full open minute on shift.</summary>
        public const float XpPerShiftMinute = 1f;
        /// <summary>Speed AND Skill gained per XP point (while not demoralized).</summary>
        public const float XpQualityGain = 0.25f;
        /// <summary>Below this morale a worker is demoralized: XP stops converting and
        /// quality decays slowly toward the floor. Forgiving on purpose.</summary>
        public const float DemoralizedMorale = 40f;
        public const float QualityDecayPerSec = 0.1f;
        public const float MoraleDriftPerSec = 0.25f;
        public const float MoraleTargetLow = 45f, MoraleTargetFair = 70f, MoraleTargetGenerous = 95f;
        public const float OverloadMoraleAdj = -10f, ComfortableMoraleAdj = 5f;
        /// <summary>Rank/Tier that unlocks hiring a manager.</summary>
        public const int ManagerUnlockTier = 3;
        /// <summary>One-off hiring fee for a manager (a manual purchase, like a hire).</summary>
        public const double ManagerHireCost = 900;
        /// <summary>Cleanliness the manager's directed cleaning restores per second —
        /// deliberately slower than a stocker's active CleanRatePerSec.</summary>
        public const float ManagerCleanRatePerSec = 2f;
        /// <summary>The manager directs cleaning only below this cleanliness.</summary>
        public const float ManagerCleanBelow = 90f;

        float _staffShiftClock;

        public event Action OnManagerHired;

        /// <summary>Keep the roster sized to the hired counts: cashiers = Upg[Cashier],
        /// stockers = the Stocker agents, manager = HasManager ? 1 : 0. New members
        /// arrive at base quality and starting morale; surplus records (a damaged
        /// save) are trimmed from the end of their role. Idempotent.</summary>
        public void SyncStaff()
        {
            SyncRole(StaffRole.Cashier, Upg[UpgradeId.Cashier]);
            SyncRole(StaffRole.Stocker, Stockers.Count);
            SyncRole(StaffRole.Manager, HasManager ? 1 : 0);
            SyncRole(StaffRole.Guard, GuardCount); // RB-W4
            SyncRole(StaffRole.Janitor, JanitorCount); // RB-2.8.2 Phase 3
            EnsureStaffNames();
        }

        void SyncRole(StaffRole role, int wanted)
        {
            int have = 0;
            foreach (var m in Staff) if (m.Role == role) have++;
            while (have < wanted) { Staff.Add(new StaffMember { role = (int)role }); have++; }
            for (int i = Staff.Count - 1; i >= 0 && have > wanted; i--)
                if (Staff[i].Role == role) { Staff.RemoveAt(i); have--; }
        }

        /// <summary>The index-th member of a role (0-based, roster order), or null.</summary>
        public StaffMember MemberOf(StaffRole role, int index)
        {
            int seen = 0;
            foreach (var m in Staff) if (m.Role == role) { if (seen == index) return m; seen++; }
            return null;
        }

        public int StaffCount(StaffRole role)
        {
            int n = 0;
            foreach (var m in Staff) if (m.Role == role) n++;
            return n;
        }

        public WageBand BandOf(StaffRole role) =>
            role == StaffRole.Cashier ? CashierBand : role == StaffRole.Stocker ? StockerBand
            : role == StaffRole.Guard ? GuardBand : role == StaffRole.Janitor ? JanitorBand : ManagerBand;

        public void SetWageBand(StaffRole role, WageBand band)
        {
            if (role == StaffRole.Cashier) CashierBand = band;
            else if (role == StaffRole.Stocker) StockerBand = band;
            else if (role == StaffRole.Guard) GuardBand = band;
            else if (role == StaffRole.Janitor) JanitorBand = band;
            else ManagerBand = band;
        }

        /// <summary>The morale a band aims at, before the workload adjustment.</summary>
        public static float MoraleTarget(WageBand band) =>
            band == WageBand.Low ? MoraleTargetLow : band == WageBand.Generous ? MoraleTargetGenerous : MoraleTargetFair;

        /// <summary>The workload adjustment to a role's morale target right now:
        /// sustained overload −10, comfortable +5, otherwise 0. Cashiers read the
        /// queue per cashier; stockers read needy shelves per stocker; the manager
        /// reads store cleanliness.</summary>
        public float WorkloadMoraleAdj(StaffRole role)
        {
            if (role == StaffRole.Cashier)
            {
                int cashiers = Math.Max(1, Upg[UpgradeId.Cashier]);
                if (Queue.Count > 2 * cashiers) return OverloadMoraleAdj;
                return Queue.Count == 0 ? ComfortableMoraleAdj : 0f;
            }
            if (role == StaffRole.Stocker)
            {
                int needy = 0;
                foreach (var s in Shelves) if (s.Placed && s.Product != null && s.Fill < RefillThreshold) needy++;
                if (needy > Math.Max(1, Stockers.Count)) return OverloadMoraleAdj;
                return needy == 0 ? ComfortableMoraleAdj : 0f;
            }
            if (role == StaffRole.Janitor)
                return Messes.Count > 4 ? OverloadMoraleAdj : Messes.Count == 0 ? ComfortableMoraleAdj : 0f;
            return Cleanliness < 40f ? OverloadMoraleAdj : Cleanliness >= 70f ? ComfortableMoraleAdj : 0f;
        }

        /// <summary>Where a member's morale is heading: band target + workload, clamped.</summary>
        public float MoraleTargetFor(StaffMember m) =>
            m == null ? MoraleTargetFair : Math.Max(0f, Math.Min(100f, MoraleTarget(BandOf(m.Role)) + WorkloadMoraleAdj(m.Role)));

        static float ClampQuality(float v) => Math.Max(StaffQualityFloor, Math.Min(StaffQualityCap, v));

        /// <summary>Pay a member XP for completed work. Each point also converts to
        /// +XpQualityGain Speed and Skill (capped at 100) — unless the member is
        /// demoralized (morale below DemoralizedMorale), when XP banks but does not
        /// convert. Quality never falls here; falling is morale decay's job alone.</summary>
        public void AwardStaffXp(StaffMember m, float amount)
        {
            if (m == null || amount <= 0 || float.IsNaN(amount) || float.IsInfinity(amount)) return;
            m.xp += amount;
            if (m.morale < DemoralizedMorale) return;
            float gain = amount * XpQualityGain;
            m.speed = Math.Min(StaffQualityCap, m.speed + gain);
            m.skill = Math.Min(StaffQualityCap, m.skill + gain);
        }

        public void AwardRoleXp(StaffRole role, int index, float amount) => AwardStaffXp(MemberOf(role, index), amount);

        /// <summary>THE staff performance helper: 0.75 + 0.5 x quality/100. Base
        /// quality 50 → exactly 1.0 (the pre-W3 pace); 100 → 1.25; floor 30 → 0.90.</summary>
        public static float StaffEfficiency(StaffMember m) =>
            m == null ? 1f : 0.75f + 0.5f * Math.Max(0f, Math.Min(100f, m.Quality)) / 100f;

        /// <summary>Role-average efficiency; a role with nobody hired works at 1.0.</summary>
        public float StaffEfficiency(StaffRole role)
        {
            float sum = 0; int n = 0;
            foreach (var m in Staff) if (m.Role == role && !m.offDuty) { sum += StaffEfficiency(m); n++; }
            return n == 0 ? 1f : sum / n;
        }

        /// <summary>Per-open-tick staff life: shift XP, morale drift toward the band +
        /// workload target, and the low-morale quality decay (floored, slow).</summary>
        void TickStaff(float dt)
        {
            SyncStaff();
            _staffShiftClock += dt;
            if (_staffShiftClock >= 60f)
            {
                _staffShiftClock -= 60f;
                foreach (var m in Staff) if (!m.offDuty) AwardStaffXp(m, XpPerShiftMinute);
            }
            foreach (var m in Staff)
            {
                if (m.offDuty) { m.morale = Math.Min(100f, m.morale + MoraleDriftPerSec * dt); continue; }
                float target = MoraleTargetFor(m);
                float step = MoraleDriftPerSec * dt;
                m.morale = m.morale < target ? Math.Min(target, m.morale + step) : Math.Max(target, m.morale - step);
                m.morale = Math.Max(0f, Math.Min(100f, m.morale));
                if (m.morale < DemoralizedMorale)
                {
                    float decay = QualityDecayPerSec * dt;
                    m.speed = ClampQuality(m.speed - decay);
                    m.skill = ClampQuality(m.skill - decay);
                }
            }
        }

        // ---------------------------------------------------------- manager (RB-W3)
        public bool CanHireManager => Tier >= ManagerUnlockTier && !HasManager;

        /// <summary>Hire this store's manager: Rank/Tier 3+, one per store, a one-off
        /// fee through the manual-purchase path (never blocked by the reserve; it
        /// warns when it dips into committed cash, like every manual purchase).</summary>
        public bool TryHireManager()
        {
            if (!CanHireManager || Cash < ManagerHireCost) return false;
            double before = Cash;
            Cash = RoundMoney(Cash - ManagerHireCost);
            WarnIfBreach(before, ManagerHireCost);
            HasManager = true;
            SyncStaff();
            OnManagerHired?.Invoke();
            return true;
        }

        /// <summary>The manager's three automations, run from Tick while the store is
        /// open. (a) Bills are paid in PayOperatingBills (the manager overrides the
        /// $10 recovery float). (b) Auto-restock: any placed, assigned, unclaimed shelf
        /// below the refill threshold is refilled through the automatic path, so
        /// AutoSpendableCash gating applies exactly as for stocker refills.
        /// (c) Directed cleaning: cleanliness recovers at ManagerCleanRatePerSec while
        /// below ManagerCleanBelow — only when no stocker is already cleaning, so the
        /// two never double-count.</summary>
        void TickManager(float dt)
        {
            if (!ManagerOnDuty) return;
            foreach (var s in Shelves)
                // RB-2.8 (#14 #11/#13): the manager honours the player's per-department
                // "I do it" reservations and each department's own auto-order target.
                if (s.Placed && s.Product != null && !s.Claimed && Sandbox.HelperRestocksDept(DeptIndexOfShelf(s))
                    && s.Fill < Sandbox.AutoThresholdFor(DeptIndexOfShelf(s), RefillThreshold))
                    if (RestockShelf(s, true) > 0) ManagerOrdersPlaced++;
            if (Cleanliness < ManagerCleanBelow && CleaningStockers == 0)
            {
                float beforeClean = Cleanliness;
                Cleanliness = Math.Min(100f, Cleanliness + ManagerCleanRatePerSec * dt);
                AbsorbPassiveCleaning(Cleanliness - beforeClean); // Phase 3: messes shrink with the meter
            }
        }

        // ---------------------------------------------------------- shopper archetypes, thieves, guards (RB-W4)
        /// <summary>
        /// RB-W4 — shopper archetypes, thieves and security guards, on Mark's
        /// philosophy: punishments minimum, rewards high — a thief is an EVENT,
        /// not a tax.
        ///
        /// ARCHETYPES bend the EXISTING shopper knobs at spawn (no parallel system):
        ///   Regular    55% — the pre-W4 behaviour, untouched (speed 1.0, patience 1.0,
        ///              basket rolled from BasketChance up to BasketCapacity).
        ///   Browser    18% — slow (0.8x), patient (1.1x), basket exactly 1.
        ///   Family     12% — a touch slow (0.9x), patient (1.3x), basket cap
        ///              BasketCapacity + 1 (the big weekly shop).
        ///   Hurried     9% — fast (1.35x), patience 0.6x, basket 1–2.
        ///   BigSpender  6% — normal pace, patient (1.2x), fills a full
        ///              BasketCapacity basket, and target picking weighs shelves by
        ///              their shelf price so premium/high-price departments pull
        ///              hardest (modelled with price + basket, no new currency).
        /// The knobs land on the Customer (SpeedMult in the walk step, PatienceMult
        /// when the shopper joins the queue, BasketCap in the spawn basket roll).
        ///
        /// THIEVES are a separate rare role rolled BEFORE the archetype: 2.5% of
        /// spawns, and only once the store has actually traded (Served &gt;
        /// ThiefMinServed — never in a new game's first minutes). A thief targets
        /// 1–3 STOCKED shelves, picks like a shopper (shelf stock decrements, the
        /// loot list remembers which shelf each item came off), then flees to the
        /// door without queuing. Escaping books the bag's cost as a walkout loss
        /// through the SAME ledger path a queue walkout uses
        /// (OperatingLedger.RecordStockLoss — the U04 walkout path). Being caught
        /// (a player tap, or a guard at the door) returns every grabbed item to
        /// its shelf (capped at the shelf's capacity if it was refilled meanwhile),
        /// credits ThiefCatchCashReward ($10) through the ledger's recovery
        /// counter plus ThiefCatchRepReward (+2 Rep), and despawns the thief —
        /// no harsh visuals, no Rep penalty either way: an escape costs the stock,
        /// never the store's good name.
        ///
        /// GUARDS are a hireable staff role (StaffRole.Guard) on the W3 roster:
        /// $19/h at Fair, bands apply, Skill matters. Cap MaxGuards (2) per store,
        /// FLAGSHIP ONLY (branches have no guard hiring path — Company exposes
        /// none). Hiring fee GuardHireCost through the manual-purchase path. The
        /// guard has a POST: a floor cell the player places/moves through Build
        /// mode (TryPlaceGuardPost / GuardPlacementReason — the guard is a person,
        /// not furniture, so the post never blocks the pathing grid). With no
        /// explicit post a hire defaults to a post just inside the entrance. In
        /// the view the guard patrols a square of radius GuardPatrolRadiusCells
        /// around the post (GuardPatrolPos, a pure function of sim Time).
        /// Catch resolution is the DETERMINISTIC-AT-EXIT model (chosen over
        /// per-second radius rolls for testability): as a fleeing thief crosses
        /// the exit, each guard rolls GuardCatchChance = clamp(0.35 + Skill/200
        /// − distanceFactor, 0.1, 0.9), distanceFactor = clamp(0.06 × max(0,
        /// distance from the guard's patrol position to the door − 2), 0, 0.5).
        /// A post near the door with a skilled guard catches ~85%; a post across
        /// the store still keeps the 10% floor — minimum punishment, real reward
        /// for placement and training.
        /// </summary>
        public WageBand GuardBand = WageBand.Fair;
        public int GuardCount;
        public int GuardGridX, GuardGridZ;
        public bool HasGuardPost;
        public int ThievesCaught, ThievesEscaped;

        public const double GuardHireCost = 250;
        /// <summary>The W4 guard cap. RB-W5: Rank 8 raises it to 3 — see MaxGuardsNow.</summary>
        public const int MaxGuards = 2;
        /// <summary>RB-W5: guards on duty allowed at the flagship's current rank —
        /// 2 through Rank 7, 3 at Rank 8 (the top rank's guard unlock).</summary>
        public int MaxGuardsNow => Tier >= 8 ? MaxGuards + 1 : MaxGuards;
        public const float GuardPatrolRadiusCells = 2f;
        public const double ThiefChance = 0.025;
        /// <summary>Thieves never appear until the store has served this many
        /// customers — a new game's opening minutes are always safe.</summary>
        public const int ThiefMinServed = 25;
        public const double ThiefCatchCashReward = 10;
        public const float ThiefCatchRepReward = 2f;
        public const float ThiefGrabSpeed = 1.1f, ThiefFleeSpeed = 1.3f;

        // Archetype spawn weights (sum 1.0): Regular / Browser / Family / Hurried / BigSpender.
        public const double WeightRegular = 0.55, WeightBrowser = 0.18, WeightFamily = 0.12, WeightHurried = 0.09, WeightBigSpender = 0.06;

        public event Action<Customer> OnThiefCaught;
        public event Action<Customer> OnThiefEscaped;
        public event Action OnGuardHired;

        /// <summary>Thieves may only roll once the store has genuinely traded.</summary>
        public bool ThiefEligible => Served > ThiefMinServed;

        /// <summary>Pick an archetype from the pinned W4 weights for a uniform roll in [0,1).</summary>
        public static ShopperArchetype ArchetypeForRoll(double roll)
        {
            double cumBrowser = WeightRegular + WeightBrowser;
            double cumFamily = cumBrowser + WeightFamily;
            double cumHurried = cumFamily + WeightHurried;
            if (roll < WeightRegular) return ShopperArchetype.Regular;
            if (roll < cumBrowser) return ShopperArchetype.Browser;
            if (roll < cumFamily) return ShopperArchetype.Family;
            if (roll < cumHurried) return ShopperArchetype.Hurried;
            return ShopperArchetype.BigSpender;
        }

        // ---------------------------------------------------------- guards (RB-W4)
        public bool CanHireGuard => GuardCount < MaxGuardsNow;

        /// <summary>Hire a security guard: cap MaxGuards, one-off fee through the
        /// manual-purchase path (never blocked by the reserve; warns on breach).
        /// The first hire with no post placed yet posts just inside the entrance.</summary>
        public bool TryHireGuard()
        {
            if (!CanHireGuard || Cash < GuardHireCost) return false;
            double before = Cash;
            Cash = RoundMoney(Cash - GuardHireCost);
            WarnIfBreach(before, GuardHireCost);
            GuardCount++;
            if (!HasGuardPost) SetDefaultGuardPost();
            SyncStaff();
            OnGuardHired?.Invoke();
            return true;
        }

        void SetDefaultGuardPost()
        {
            var (ex, ez) = Layout.Grid.EntryCell;
            int cz = ez - 2;
            if (!Layout.Grid.InFloor(ex, cz)) cz = ez;
            GuardGridX = ex; GuardGridZ = cz; HasGuardPost = true;
        }

        /// <summary>The guard post's world position (centre of its cell).</summary>
        public Vec2 GuardPostPos => new Vec2(LayoutGrid.CentreX(GuardGridX), LayoutGrid.CentreZ(GuardGridZ));

        /// <summary>Why a guard may not post at this cell, or null when he may. A
        /// guard is a person, not furniture: the post must be on the floor and not
        /// inside a shelf, the till, the checkout line or a floor decoration —
        /// but it never enters the blocked grid, so it can never wall off a route.</summary>
        public string GuardPlacementReason(int ax, int az)
        {
            // RB-2.8.1: the guard post may not sit inside the warehouse closet
            // (his patrol square would cross the partitions).
            var closetReason = ClosetBlockReason(new[] { (ax, az) });
            if (closetReason != null) return closetReason;
            if (!Layout.Grid.InFloor(ax, az)) return "That hangs off the shop floor.";
            if (Layout.Grid.InQueueReserve(ax, az)) return "The guard can't stand in the checkout line.";
            foreach (var c in Layout.Grid.RegisterCells()) if (c.Item1 == ax && c.Item2 == az) return "That blocks the till.";
            foreach (var s in Shelves)
            {
                if (!s.Placed) continue;
                foreach (var c in LayoutGrid.Footprint(s.GridX, s.GridZ, s.Rot))
                    if (c.Item1 == ax && c.Item2 == az) return "Something is already standing there.";
            }
            foreach (var d in PlacedDecor)
                if (!d.Wall && d.GridX == ax && d.GridZ == az) return "Something is already standing there.";
            return null;
        }

        public bool TryPlaceGuardPost(int ax, int az, out string reason)
        {
            reason = GuardPlacementReason(ax, az);
            if (reason != null) return false;
            GuardGridX = ax; GuardGridZ = az; HasGuardPost = true;
            OnLayoutChanged?.Invoke();
            return true;
        }

        /// <summary>Save-restore guard: a post that is illegal in the restored
        /// layout (damaged save, moved shelves) falls back to the entrance post —
        /// the guards are never deleted over a bad cell.</summary>
        public void ValidateGuardPost()
        {
            if (GuardCount > 0 && (!HasGuardPost || GuardPlacementReason(GuardGridX, GuardGridZ) != null))
                SetDefaultGuardPost();
        }

        /// <summary>Where guard <paramref name="index"/> stands right now: a square
        /// patrol of radius GuardPatrolRadiusCells around the post at a steady
        /// walking pace, offset per guard so two guards are not in lockstep. A
        /// pure function of sim Time — the view renders it, tests pin it.</summary>
        public Vec2 GuardPatrolPos(int index)
        {
            var post = GuardPostPos;
            float r = GuardPatrolRadiusCells;
            float perimeter = 8f * r;
            float d = (float)(Time * 0.8) + index * perimeter * 0.5f;
            d = ((d % perimeter) + perimeter) % perimeter;
            float side = 2f * r;
            if (d < side) return new Vec2(post.x - r + d, post.z - r);
            d -= side;
            if (d < side) return new Vec2(post.x + r, post.z - r + d);
            d -= side;
            if (d < side) return new Vec2(post.x + r - d, post.z + r);
            d -= side;
            return new Vec2(post.x - r, post.z + r - d);
        }

        /// <summary>The W4 guard catch formula: clamp(0.35 + Skill/200 −
        /// distanceFactor, 0.1, 0.9), where distanceFactor grows 0.06 per metre
        /// the guard stands beyond 2 m from the door, capped at 0.5.</summary>
        public static float GuardCatchChance(float skill, float distanceToDoor)
        {
            double distanceFactor = Math.Max(0, Math.Min(0.5, 0.06 * Math.Max(0f, distanceToDoor - 2f)));
            double chance = 0.35 + Math.Max(0f, Math.Min(100f, skill)) / 200.0 - distanceFactor;
            return (float)Math.Max(0.1, Math.Min(0.9, chance));
        }

        /// <summary>The at-exit guard resolution: each guard on duty rolls once
        /// against a fleeing thief crossing the door, from wherever his patrol
        /// has taken him. Returns true (and resolves the catch) on any success.</summary>
        public bool EvaluateGuardCatch(Customer c)
        {
            if (c == null || !c.IsThief || c.ThiefState != ThiefState.Fleeing) return false;
            SyncStaff();
            for (int i = 0; i < GuardCount; i++)
            {
                var m = MemberOf(StaffRole.Guard, i);
                if (m != null && m.offDuty) continue;
                float dist = Vec2.Distance(GuardPatrolPos(i), c.Position);
                float chance = GuardCatchChance(m != null ? m.skill : StaffBaseQuality, dist);
                if (_rng.Next() < chance) { AwardStaffXp(m, 5f); CatchThief(c); return true; }
            }
            return false;
        }

        // ---------------------------------------------------------- thieves (RB-W4)
        /// <summary>The player's tap-to-catch: tapping a grabbing or fleeing thief
        /// ALWAYS catches him (the child's route — the skill play is the guard).
        /// Returns false for anyone else, so stray taps are harmless.</summary>
        public bool TryCatchThief(int customerId)
        {
            foreach (var c in Customers) if (c.Id == customerId) return TryCatchThief(c);
            return false;
        }

        public bool TryCatchThief(Customer c)
        {
            if (c == null || !c.IsThief) return false;
            if (c.ThiefState != ThiefState.Grabbing && c.ThiefState != ThiefState.Fleeing) return false;
            if (!Customers.Contains(c)) return false;
            CatchThief(c);
            return true;
        }

        /// <summary>The shared catch resolution (tap or guard): goods back to
        /// their shelves, the $10 recovery credit through the ledger, +2 Rep,
        /// and the thief despawns — caught, not punished.</summary>
        void CatchThief(Customer c)
        {
            foreach (var (shelf, productId, cost) in c.Loot)
            {
                if (shelf != null && shelf.Product?.id == productId && shelf.Stock < shelf.MaxStock) shelf.AddStock(1, cost);
                else Warehouse.ReturnOwned(productId, 1, cost);
            }
            c.Loot.Clear();
            c.Items = 0; c.BagValue = 0; c.BagCost = 0;
            Cash = RoundMoney(Cash + ThiefCatchCashReward);
            Operations.RecordRecovery(ThiefCatchCashReward);
            Rep = Math.Min(100, Rep + ThiefCatchRepReward);
            c.ThiefState = ThiefState.Caught;
            ThievesCaught++;
            OnThiefCaught?.Invoke(c);
            DespawnCustomer(c);
        }

        /// <summary>The escape resolution: the bag's cost leaves as a walkout
        /// loss through the U04 ledger path (the same RecordStockLoss a queue
        /// walkout books), and the thief is Gone. No Rep penalty.</summary>
        void ThiefEscapes(Customer c)
        {
            Operations.RecordStockLoss(c.BagCost);
            Cleanliness = Math.Max(0f, Cleanliness - MessPerVisit); // the visit still happened
            c.ThiefState = ThiefState.Gone;
            ThievesEscaped++;
            OnThiefEscaped?.Invoke(c);
            DespawnCustomer(c);
        }

        /// <summary>Remove a customer mid-store (a catch): no queue/job cleanup is
        /// needed — thieves never queue — the view hears OnCustomerLeft as usual.</summary>
        void DespawnCustomer(Customer c)
        {
            c.Phase = CustomerPhase.Gone;
            Customers.Remove(c);
            OnCustomerLeft?.Invoke(c);
        }

        /// <summary>A fleeing thief heads for the door instead of the till.
        /// RB-2.8.1: if the door is unreachable (layout sealed him in), resolve
        /// exactly as at the exit — guard roll, else escape — rather than
        /// stalling in the store forever or walking through fixtures.</summary>
        void BeginFlee(Customer c)
        {
            c.ThiefState = ThiefState.Fleeing;
            c.SpeedMult = ThiefFleeSpeed;
            if (!SendTo(c, Layout.DoorPos(TierDef), CustomerNext.Exit))
            {
                if (!EvaluateGuardCatch(c)) ThiefEscapes(c);
            }
        }

        public int Served;
        public double Earned;
        public int Tier = 1;           // 1-based like the prototype
        public int GoalIdx;
        /// <summary>RB-W5: the flagship's branch count, mirrored by Company
        /// (TryOpen / Restore) so the goal chain can read it — the sim itself
        /// owns no company. Branches keep 0; only the flagship's mirror moves.</summary>
        public int BranchCount;
        public float Combo = 1f;
        public float ComboTimer;
        public int Franchises;
        public float RushT;
        public float RushNext;
        public float RefillThreshold;  // player setting: stockers refill below this fill level
        public double Time;
        // Player-set price multiplier per department (index into Economy.departments); 1 = list price.
        public readonly float[] DeptPriceMult;
        // FTUE progress: step 0 = layout, 1 = scan, 2 = restock, 3 = grow, 4 = done (FtueTracker.DoneStep).
        public int FtueStep;
        public bool CashierCoachShown;
        public bool CameraCoachShown;

        // Player layout (Baron Engine — Placement): the store only trades while open, and a
        // brand-new game starts closed with its shelves in the tray (GameLoop calls BeginPlacement).
        public bool StoreOpen = true;
        public string StoreName = "";
        // Advertising (Baron Engine — Promotion): active campaigns with game-time remaining.
        public readonly List<(CampaignDef def, float remaining)> ActiveCampaigns = new List<(CampaignDef, float)>();
        public event Action<CampaignDef> OnCampaignLaunched;
        public CampaignDef CampaignDefOf(string id) => E.campaigns != null ? E.campaigns.Find(c => c.id == id) : null;
        public bool CampaignActive(string id) => ActiveCampaigns.Exists(a => a.def.id == id);
        public float CampaignFootfallMult
        {
            get
            {
                float m = 1f;
                foreach (var a in ActiveCampaigns) m *= a.def.footfallMult;
                return Math.Min(2.2f, m); // sensible stacking cap, documented in the report
            }
        }
        public bool TryLaunchCampaign(string id)
        {
            var def = CampaignDefOf(id);
            if (def == null || CampaignActive(id) || Cash < def.cost) return false;
            double beforeCampaign = Cash;
            Cash -= def.cost;
            WarnIfBreach(beforeCampaign, def.cost);
            ActiveCampaigns.Add((def, def.durationSecs));
            Rep = Math.Max(0, Math.Min(100, Rep + def.repNudge));
            OnCampaignLaunched?.Invoke(def);
            return true;
        }
        void TickCampaigns(float dt)
        {
            for (int i = ActiveCampaigns.Count - 1; i >= 0; i--)
            {
                var a = ActiveCampaigns[i];
                float r = a.remaining - dt;
                if (r <= 0) ActiveCampaigns.RemoveAt(i);
                else ActiveCampaigns[i] = (a.def, r);
            }
        }
        // Decor (Baron Engine — Decor): owned counts include pieces sitting in the layout tray.
        public readonly Dictionary<string, int> OwnedDecor = new Dictionary<string, int>();
        public readonly List<PlacedDecor> PlacedDecor = new List<PlacedDecor>();
        // Highest tier whose rank-up bonus has been paid (idempotence across saves/franchise).
        public int HighestRankBonused = 1;
        CellMap _blocked;
        bool _blockedDirty = true;
        // RB-2.8.1: the blocked grid now includes the warehouse closet, whose
        // footprint follows Warehouse.Level + store Tier. The warehouse is
        // SHARED with branches, so a level bought through another sim (or set
        // directly) must still invalidate this sim's cache — key it.
        int _blockedClosetLevel = -1, _blockedTier = -1;
        float _repClock, _repSnapshot;
        /// <summary>Rep change over the last ~5 s window, for the HUD trend arrow.</summary>
        public float RepTrend { get; private set; }
        public readonly Dictionary<UpgradeId, int> Upg = new Dictionary<UpgradeId, int>();
        public readonly Dictionary<string, int> OwnedRivals = new Dictionary<string, int>(); // id -> level
        public readonly SimStats Stats = new SimStats();

        public readonly List<Shelf> Shelves = new List<Shelf>();
        public readonly List<Customer> Customers = new List<Customer>();
        public readonly List<Customer> Queue = new List<Customer>();
        public readonly List<Stocker> Stockers = new List<Stocker>();
        public readonly List<CashierJob> CashierJobs = new List<CashierJob>();

        float _spawnTimer = 1f;
        double _rivalIncomeAcc;
        int _nextCustomerId;

        // ---- Events (views hook effects, audio and haptics to these) ----
        public event Action<Customer, int, bool> OnSale;          // customer, amount, manual
        public event Action<Customer> OnWalkout;
        public event Action<Customer, Shelf> OnSoldOut;
        public event Action<Shelf, int, int> OnRestock;          // shelf, units, cost
        public event Action<Shelf> OnShelfBuilt;
        public event Action<Shelf> OnShelfAssigned;   // Prototype 2.1: a fixture got its goods
        public event Action<int> OnTierUp;                        // new tier
        public event Action<UpgradeId, int> OnUpgrade;            // id, new level
        public event Action<int, GoalDef> OnGoalComplete;         // goals completed so far, goal
        public event Action OnRushStart;
        public event Action OnRushEnd;
        public event Action<RivalDef> OnBuyout;
        public event Action<Customer, Shelf> OnItemPicked;   // RB-U07: a shopper put one item in the basket (basket-rattle hook)
        public event Action<Customer> OnCustomerSpawned;
        public event Action<Customer> OnCustomerLeft;
        public event Action<Stocker> OnStockerHired;
        public event Action<int, int, string> OnRankUp;   // new tier, bonus cash, free decor id (may be null)
        public event Action<int> OnCollectionComplete;    // RB-U05: a decor collection just became complete (set index)
        public event Action OnLayoutChanged;              // shelves/decor moved: views re-render, routes re-grid
        public event Action<string> OnSpendWarning;       // RB-U04: a manual purchase dipped into the reserve/bills cushion (it still went through)

        bool _muteSpendWarning;
        /// <summary>Manual purchases are never blocked by the reserve — but they say so when
        /// they spend money that was set aside for bills and stock (GPT G06 behaviour).</summary>
        void WarnIfBreach(double cashBefore, double price)
        {
            if (_muteSpendWarning || price <= 0) return;
            double shortfall = Operations.ReserveShortfallAfter(cashBefore, price);
            if (shortfall > 0) OnSpendWarning?.Invoke($"That dips ${shortfall:0} into the cash set aside for bills and stock.");
        }

        public StoreSimulation(Economy economy, IRandom rng = null)
        {
            E = economy;
            Layout = new StoreLayout(E);
            _rng = rng ?? new SystemRandom();
            foreach (UpgradeId id in Enum.GetValues(typeof(UpgradeId))) Upg[id] = 0;
            Cash = E.startingCash;
            Rep = E.startingRep;
            RushNext = E.rush.firstDelay;
            RefillThreshold = E.stockerThreshold;
            DeptPriceMult = new float[Math.Max(1, E.departments.Count)];
            for (int i = 0; i < DeptPriceMult.Length; i++) DeptPriceMult[i] = 1f;
            Sandbox.EnsureDeptArrays(E.departments.Count);
            var (cax, caz) = LayoutGrid.AnchorForCentre(StoreLayout.RegisterPos, 0);
            CheckoutGridX = cax; CheckoutGridZ = caz; CheckoutRot = 0;
            SyncCheckout();
        }

        // ------------------------------------------------------------ checkout (placeable)
        // RB-2.8.1 (Mark's blank-canvas ruling): the cash register is a
        // purchasable fixture like any other — a NEW game owns none and has
        // none placed, so the floor starts truly empty and the player puts
        // the register where they want. The constructor defaults (owned +
        // placed at the classic spot) are the grandfathered state for
        // classic starts, company branches and every pre-2.8.1 save.
        public const int CashRegisterPrice = 60;
        public bool HasRegister = true;
        public bool RegisterPlaced = true;
        /// <summary>Fired when the register is bought, placed or sold, so views
        /// can show/hide the checkout model and the HUD can re-prompt.</summary>
        public event Action OnRegisterChanged;
        public int CheckoutGridX, CheckoutGridZ, CheckoutRot;
        public Vec2 CheckoutPos => LayoutGrid.FootprintCentre(CheckoutGridX, CheckoutGridZ, CheckoutRot);
        public void SyncCheckout()
        {
            // An unplaced register is parked off-grid: it blocks no cells and
            // reserves no queue band, so the blank floor is really blank and
            // shelves may stand where the till used to be forced.
            Layout.Grid.RegPos = RegisterPlaced ? CheckoutPos : new Vec2(100f, 100f);
            Layout.Grid.RegRot = CheckoutRot;
        }

        /// <summary>Why nobody can check out right now, or null when the till
        /// is ready. The HUD surfaces this verbatim — a missing register must
        /// speak plainly, never stall silently.</summary>
        public string CheckoutBlockReason()
        {
            if (!HasRegister) return "No cash register — buy one in Build so shoppers can pay.";
            if (!RegisterPlaced) return "Place your cash register (Build) so shoppers can pay.";
            return null;
        }

        /// <summary>Buy the (first) cash register. It arrives unplaced, like a
        /// fixture in the tray: the player then places it where they want via
        /// TryPlaceCheckout. Additional tills stay the Rank-2 upgrade
        /// (TryBuyTill, $250) — this is the essential first till.</summary>
        public bool TryBuyRegister(out string reason)
        {
            reason = null;
            if (HasRegister) { reason = "You already have a cash register — move it in Build, or add another till at Rank 2."; return false; }
            int cost = FixtureCost(FixtureKind.CashRegister);
            if (Cash < cost) { reason = "Not enough cash for a Cash Register ($" + cost + ")."; return false; }
            double before = Cash;
            Cash = RoundMoney(Cash - cost);
            WarnIfBreach(before, cost);
            HasRegister = true;
            RegisterPlaced = false;
            SyncCheckout();
            _blockedDirty = true;
            OnRegisterChanged?.Invoke();
            OnLayoutChanged?.Invoke();
            return true;
        }

        /// <summary>Sell the cash register for half its list price (the fixture
        /// sell rule). Refused while shoppers are in the store — nobody is
        /// left holding goods with nowhere to pay — and selling closes the
        /// store: without a register there are no sales to make.</summary>
        public bool TrySellRegister(out string reason)
        {
            reason = null;
            if (!HasRegister) { reason = "There is no cash register to sell."; return false; }
            if (Customers.Count > 0) { reason = "Shoppers are still in the store — let them finish before selling the register."; return false; }
            var def = FixtureDefOf(FixtureKind.CashRegister);
            int refund = def != null ? def.cost / 2 : CashRegisterPrice / 2;
            HasRegister = false;
            RegisterPlaced = false;
            StoreOpen = false;
            Cash = RoundMoney(Cash + refund);
            SyncCheckout();
            _blockedDirty = true;
            OnRegisterChanged?.Invoke();
            OnLayoutChanged?.Invoke();
            return true;
        }

        /// <summary>Dry-run checkout placement (same validity family as shelves).</summary>
        public string CheckoutPlacementReason(int ax, int az, int rot) => CheckoutPlacementReason(ax, az, rot, true);

        /// <summary><paramref name="firstTill"/>: the first till's own front must
        /// be reachable too, or the store could never open around it.</summary>
        string CheckoutPlacementReason(int ax, int az, int rot, bool firstTill)
        {
            var cells = LayoutGrid.Footprint(ax, az, rot).ToList();
            var closetReason = ClosetBlockReason(cells); // RB-2.8.1: no till in the closet
            if (closetReason != null) return closetReason;
            var stands = AllStandCells();
            foreach (var c in LayoutGrid.StandCells(ax, az, rot)) if (!stands.Contains(c)) stands.Add(c);
            // The queue in front of the candidate spot must not run through a placed shelf.
            {
                var saveP = Layout.Grid.RegPos; int saveR = Layout.Grid.RegRot;
                Layout.Grid.RegPos = LayoutGrid.FootprintCentre(ax, az, rot); Layout.Grid.RegRot = rot;
                bool clash = false;
                foreach (var sh in Shelves)
                {
                    if (!sh.Placed) continue;
                    foreach (var c in LayoutGrid.Footprint(sh.GridX, sh.GridZ, sh.Rot))
                        if (Layout.Grid.InQueueReserve(c.Item1, c.Item2)) clash = true;
                }
                Layout.Grid.RegPos = saveP; Layout.Grid.RegRot = saveR;
                if (clash) return "The line would run into a shelf — move that shelf first.";
            }
            // Park the register off-grid during the check: CheckPlacement treats register
            // cells as blockers, and for the checkout itself the candidate IS the register.
            var savePos = Layout.Grid.RegPos; int saveRot = Layout.Grid.RegRot;
            Layout.Grid.RegPos = new Vec2(100f, 100f); Layout.Grid.RegRot = rot;
            var reason = Layout.Grid.CheckPlacement(ax, az, rot, true, cells, OccupiedCells(), stands);
            if (reason == null)
            {
                // The till must not wall off the door: entry cell stays walkable, and the
                // queue front (the checkout's own stand cells) must be reachable.
                var blocked = Layout.Grid.BuildBlocked(OccupiedCells().Concat(cells));
                var reach = Layout.Grid.Reachable(blocked);
                var (ex, ez) = Layout.Grid.EntryCell;
                if (!reach[ex, ez]) reason = "That blocks the door.";
                else if (firstTill)
                {
                    Layout.Grid.RegPos = LayoutGrid.FootprintCentre(ax, az, rot);
                    var (fx, fz) = Layout.Grid.RegisterFrontCell;
                    if (!LayoutGrid.InGrid(fx, fz) || !reach[fx, fz]) reason = "Shoppers couldn't reach the front of the till there — turn it or pick another spot.";
                }
            }
            Layout.Grid.RegPos = savePos; Layout.Grid.RegRot = saveRot;
            return reason;
        }

        public bool TryPlaceCheckout(int ax, int az, int rot, out string reason)
        {
            if (!HasRegister) { reason = "Buy a cash register first (Build), then place it where you want it."; return false; }
            reason = CheckoutPlacementReason(ax, az, rot);
            if (reason != null) return false;
            CheckoutGridX = ax; CheckoutGridZ = az; CheckoutRot = ((rot % 4) + 4) % 4;
            RegisterPlaced = true;
            SyncCheckout();
            _blockedDirty = true;
            OnRegisterChanged?.Invoke();
            OnLayoutChanged?.Invoke();
            return true;
        }

        /// <summary>Prototype 2.1, completed by RB-2.8.1 (Mark's playtest ruling:
        /// "No decorations to start. Its a blank canvas, even the cash register
        /// should be purchased so they can put it where they want."): a new game
        /// is a blank canvas — empty floor, no shelves, no stock, NO register,
        /// no decor, doors closed. The guided opening (see OpeningFlow in
        /// Ftue.cs) teaches one order: buy + place the register, place a shelf,
        /// choose goods, order stock to the warehouse closet, carry it to the
        /// shelf, then open. SetupDone=false until the store first opens.</summary>
        public static StoreSimulation NewGame(Economy e, IRandom rng = null)
        {
            var s = new StoreSimulation(e, rng);
            s.SetupDone = false;
            s.HasRegister = false;
            s.RegisterPlaced = false;
            s.StoreOpen = false;
            s.SyncCheckout(); // park the (absent) till off-grid: the floor is empty
            return s;
        }

        /// <summary>True once the player has opened the store for the first time. Restored
        /// saves default to true (grandfathered — nobody re-runs the setup).</summary>
        public bool SetupDone = true;

        /// <summary>The pre-2.1 start (two stocked produce shelves, doors open), kept for
        /// the legacy test suites and tooling that exercise mid-game systems rather than
        /// the new sandbox opening. The shipped game uses NewGame.</summary>
        public static StoreSimulation NewGameClassic(Economy e, IRandom rng = null)
        {
            var s = new StoreSimulation(e, rng);
            s.CreateShelf(0);
            s.CreateShelf(1);
            return s;
        }

        // ---------------------------------------------------------------- derived values
        public TierDef TierDef => E.tiers[Tier - 1];
        public bool Rushing => RushT > 0;
        public bool AllGoalsDone => GoalIdx >= E.goals.Count;
        public GoalDef CurrentGoal => AllGoalsDone ? null : E.goals[GoalIdx];
        // RB-2.8.2 Phase 2: each owned expansion parcel permanently adds
        // fixture slots (still bounded by the catalogue's slot count).
        public int MaxShelvesNow => Math.Min(TierDef.maxShelves + SectionFixtureBonus, E.shelfSlots.Count);

        public int UpgradeCost(UpgradeId id)
        {
            var u = E.Upgrade(id);
            return (int)Math.Round(u.baseCost * Math.Pow(u.growth, Upg[id]));
        }
        public bool UpgradeMaxed(UpgradeId id) => Upg[id] >= E.Upgrade(id).max;
        public int AddShelfCost => (int)Math.Round(E.baseAddShelfCost * Math.Pow(E.addShelfGrowth, Math.Max(0, Shelves.Count - 2)));
        public int ExpandCost => Tier < E.tiers.Count ? E.tiers[Tier].expandCost : int.MaxValue;
        /// <summary>What Restock All would actually charge at list price. RB-2.7 (#19 sweep,
        /// RECON §1.4): ready warehouse goods are already paid for, so they are NOT priced
        /// in — warehouse units are allocated across shelves in shelf order (two shelves
        /// stocking the same product share the one warehouse pile, never double-counted).
        /// Supplier freight/discounts still aren't modelled here; the label is the
        /// list-price cash cost of the units that must still be bought.</summary>
        public int RestockCostAll
        {
            get
            {
                var readyLeft = new Dictionary<string, int>();
                int total = 0;
                foreach (var s in Shelves)
                {
                    if (!s.Placed || s.Product == null) continue;
                    int missing = s.MaxStock - s.Stock;
                    if (missing <= 0) continue;
                    if (!readyLeft.TryGetValue(s.Product.id, out int avail)) avail = Warehouse.Ready(s.Product.id);
                    int free = Math.Min(missing, Math.Max(0, avail));
                    readyLeft[s.Product.id] = avail - free;
                    total += (missing - free) * s.Product.unitCost;
                }
                return total;
            }
        }

        public int PriceOf(ProductDef p) =>
            (int)Math.Round(p.sellPrice * (1 + E.premiumStep * Upg[UpgradeId.Premium]) * (1 + E.franchise.priceBonus * Franchises) * ProductPriceMultiplier(p));

        /// <summary>
        /// The global part of every shelf price: the Premium upgrade and the franchise
        /// bonus multiply <see cref="PriceOf"/> above list, so they are part of the price
        /// shoppers actually react to. RB-U07 (deep-scan A3): demand and the reputation
        /// gouging check read the EFFECTIVE multiplier (department dial × this), never the
        /// department dial alone — otherwise maxing Premium and franchising raised prices
        /// with zero demand cost and "pricing matters" stopped being true late-game.
        /// Exactly 1 while neither bonus is owned, so early-game behaviour is unchanged.
        /// </summary>
        public float GlobalPriceMult =>
            (1 + E.premiumStep * Upg[UpgradeId.Premium]) * (1 + E.franchise.priceBonus * Franchises);

        /// <summary>What shoppers effectively pay in this department, as a multiple of list.</summary>
        public float EffectivePriceMult(int deptIdx) =>
            DeptPriceMult[Math.Max(0, Math.Min(DeptPriceMult.Length - 1, deptIdx))] * GlobalPriceMult;

        // ---------------------------------------------------------------- pricing
        /// <summary>Department index (into Economy.departments) that sells this product, via its shelf slot's row.</summary>
        public int DeptIndexOfProduct(ProductDef p)
        {
            // RB-2.8.1: frozen goods stock in a Fridge Case now, so the
            // department is read from the goods themselves (the Freezer-flag
            // check stays for any economy that predates the retirement).
            if (p != null && ((p.fixtures & FixtureKind.Freezer) != 0
                || p.id == "icecream" || p.id == "frostpeas" || p.id == "frozenpizza" || p.id == "frozenberries"))
            { int frozen = E.departments.FindIndex(d => d.name == "Frozen Foods"); if (frozen >= 0) return frozen; }
            int productIdx = E.products.IndexOf(p);
            foreach (var slot in E.shelfSlots)
                if (slot.productIdx == productIdx)
                    for (int d = 0; d < E.departments.Count; d++)
                        if (E.departments[d].row == slot.row) return d;
            // RB-2.8 (#14): fixture-stocked catalog-expansion products have no
            // classic slot; their department is the one they were appended with.
            if (p != null && CatalogExpansion28.DeptOfProductId.TryGetValue(p.id, out int dept28)
                && dept28 >= 0 && dept28 < E.departments.Count) return dept28;
            return 0;
        }

        public int DeptIndexOfShelf(Shelf s) => DeptIndexOfProduct(s.Product);

        public float DeptMultOf(ProductDef p) => DeptPriceMult[DeptIndexOfProduct(p)];

        /// <summary>How much shoppers want this department at its current prices: 1 = normal.
        /// Reads the effective multiplier (RB-U07): Premium/franchise-inflated prices cost
        /// demand exactly like a department price rise does.</summary>
        public float DemandFactor(int deptIdx)
        {
            float m = EffectivePriceMult(deptIdx);
            return Math.Max(E.priceDemandFloor, Math.Min(E.priceDemandCeil, 1f - E.priceElasticity * (m - 1f)));
        }

        // ---------------------------------------------------------- derived-value cache (FINAL-2.5, scan SM-1)
        /// <summary>
        /// FINAL-2.5 (W6 scan SM-1) — the per-tick derived values the scan found
        /// allocating on every access (a HashSet in RepDriftPerSec and
        /// StockedDepartmentCount, a Where().ToList() in FootfallDemand) are now
        /// computed once and cached against a stamp. The stamp is bumped by
        /// <see cref="InvalidateDerived"/>, which fires from the Shelf property
        /// setters (Stock / Product / Placed — the fields these values read, so
        /// writes from ANY caller invalidate), from SetDeptPrice, TryBuyUpgrade
        /// (Premium feeds the effective price), TryPlaceDecor / UnplaceDecor,
        /// and shelf creation. Cleanliness is deliberately NOT cached into the
        /// Reputation drift: it changes continuously, so its (allocation-free)
        /// term is added live on every RepDriftPerSec read while the expensive
        /// shelf/decor part rides the cache. Behaviour is identical — the same
        /// arithmetic, memoised — and DerivedComputations counts real recomputes
        /// so tests can prove the cache engages and invalidates.
        /// </summary>
        int _derivedStamp;
        int _footfallStamp = -1; float _footfallCache;
        int _stockedDeptStamp = -1; int _stockedDeptCache;
        int _repStaticStamp = -1; float _repStaticCache;
        int _collectionStamp = -1; float _collectionCache;
        /// <summary>Diagnostic: how many times a cached derived value actually
        /// recomputed. Repeated reads without an intervening change do not move it.</summary>
        public int DerivedComputations { get; private set; }
        internal void InvalidateDerived() { _derivedStamp++; }

        /// <summary>Average demand across the departments actually on the floor; drives footfall.</summary>
        public float FootfallDemand
        {
            get
            {
                if (_footfallStamp == _derivedStamp) return _footfallCache;
                _footfallStamp = _derivedStamp;
                DerivedComputations++;
                // Footfall reflects the fixtures actually stocking goods (2.1).
                var placed = Shelves.Where(s => s.Placed && s.Assigned).ToList();
                if (placed.Count == 0) { _footfallCache = 1f; return _footfallCache; }
                double sum = 0;
                foreach (var s in placed) { float effective = ProductPriceMultiplier(s.Product) * GlobalPriceMult; sum += Math.Max(E.priceDemandFloor, Math.Min(E.priceDemandCeil, 1f - E.priceElasticity * (effective - 1f))); }
                _footfallCache = (float)(sum / placed.Count);
                return _footfallCache;
            }
        }

        /// <summary>Set a department's price multiplier, snapped to priceStep and clamped to the allowed band.</summary>
        public void SetDeptPrice(int deptIdx, float mult)
        {
            if (deptIdx < 0 || deptIdx >= DeptPriceMult.Length) return;
            float stepped = (float)(Math.Round(mult / E.priceStep) * E.priceStep);
            float clamped = Math.Max(E.priceMinMult, Math.Min(E.priceMaxMult, stepped));
            if (clamped != DeptPriceMult[deptIdx]) { DeptPriceMult[deptIdx] = clamped; InvalidateDerived(); }
        }

        public void AdjustDeptPrice(int deptIdx, int steps) =>
            SetDeptPrice(deptIdx, DeptPriceMult[Math.Max(0, Math.Min(DeptPriceMult.Length - 1, deptIdx))] + steps * E.priceStep);

        /// <summary>Profit per unit of this product at current prices (sell price minus unit cost).</summary>
        public int MarginOf(ProductDef p) => PriceOf(p) - p.unitCost;

        public float PatienceNow => Math.Max(E.minPatience, E.queuePatience - (Tier - 1) * E.patienceTierStep)
            * (0.85f + 0.30f * Rep / 100f) * (QueueCalm ? 1f + E.rep.queueCalmPatience : 1f);

        // ---------------------------------------------------------------- reputation drift (Baron Engine — Reputation)
        /// <summary>
        /// The slow tide under the event-driven Rep changes: gouging prices drag, fair prices and
        /// a decorated floor support, an empty shelf drags. Checkout/walkout events stay dominant.
        /// </summary>
        public float RepDriftPerSec => RepDriftStaticPart + CleanlinessDriftPerSec;

        /// <summary>The cached part of the drift: every term except cleanliness
        /// (which changes continuously and costs nothing to compute). The terms
        /// below are the pre-2.5 RepDriftPerSec body, unchanged.</summary>
        float RepDriftStaticPart
        {
            get
            {
                if (_repStaticStamp == _derivedStamp) return _repStaticCache;
                _repStaticStamp = _derivedStamp;
                DerivedComputations++;
                var cfg = E.rep ?? new RepConfig();
                float drift = 0;
                var placedDepts = new HashSet<int>();
                // RB-2.7 (#19 sweep): only ASSIGNED shelves count — DeptIndexOfProduct(null)
                // falls back to department 0, so an unassigned placed fixture used to make
                // Fresh Market count as "placed" and switch on the price judgement below.
                foreach (var s in Shelves) if (s.Placed && s.Assigned) placedDepts.Add(DeptIndexOfShelf(s));
                if (placedDepts.Count > 0)
                {
                    // RB-U07: the gouging/fair-price judgement uses the effective price
                    // (Premium/franchise included), same as DemandFactor — a store cannot
                    // look "fairly priced" to Reputation while its till prices say otherwise.
                    float avg = 0; int priced = 0;
                    foreach (var shelf in Shelves) if (shelf.Placed && shelf.Assigned) { avg += ProductPriceMultiplier(shelf.Product) * GlobalPriceMult; priced++; }
                    avg = priced > 0 ? avg / priced : 1f;
                    bool anyStocked = Shelves.Any(s => s.Placed && s.Stock > 0);
                    if (avg > 1.10f) drift -= cfg.gougePerSec * Math.Min(1f, (avg - 1f) / 0.4f);
                    else if (avg <= 1.02f && anyStocked) drift += cfg.fairPricePerSec;
                }
                int placedCount = Shelves.Count(s => s.Placed);
                if (placedCount > 0)
                {
                    float emptyFrac = Shelves.Count(s => s.Placed && s.Stock == 0) / (float)placedCount;
                    if (emptyFrac > 0) drift -= cfg.emptyShelfPerSec * Math.Min(1f, emptyFrac * 3f);
                }
                if (DecorRating > 0) drift += cfg.decorPerSec * Math.Min(1f, DecorRating / 10f);
                // RB-2.8.2 Phase 4: buildable lighting supports Reputation
                // through this same single drift — 0 unlit (the neutral
                // store), up to decor's full support grandly lit. Added,
                // never multiplied (the collections discipline above).
                drift += LightingRepDriftPerSec;
                // RB-U05/W1: collections support Reputation through this same single
                // drift — proportional per placed piece plus a completion bonus per set,
                // added, never multiplied with the rating term (see the bonus-discipline
                // audit at the collections API below).
                drift += CollectionRepSupport;
                _repStaticCache = drift;
                return drift;
            }
        }

        void TickReputation(float dt)
        {
            Rep = Math.Max(0, Math.Min(100, Rep + RepDriftPerSec * dt));
            _repClock += dt;
            if (_repClock >= 5f) { RepTrend = Rep - _repSnapshot; _repSnapshot = Rep; _repClock = 0; }
        }
        public int MaxCustomersNow => TierDef.maxCustomers + SectionCustomerBonus + (Rushing ? E.rush.extraCustomers : 0); // + parcels (Phase 2)
        public float ScanTime => E.cashierScanTime / (1 + E.trainingSpeedStep * Upg[UpgradeId.Training]);
        float RepMult => E.repTrafficFloor + (1 - E.repTrafficFloor) * (Rep / 100f);
        /// <summary>RB-2.8.2 Phase 3: seconds between arrival ATTEMPTS, from
        /// the one demand curve (DemandNow) — parking capacity then decides
        /// how many of those attempts actually get in.</summary>
        public float SpawnInterval => TierDef.spawnInterval / Math.Max(0.05f, DemandNow().Multiplier);

        // ---------------------------------------------------------- cross-shopping (RB-U06)
        /// <summary>
        /// RB-U06 — GPT G04 cross-shopping on the canonical sim: variety is the one clear
        /// benefit of stocking more departments, paid as bigger baskets — never as a cash
        /// or price multiplier. A department counts only while a placed, assigned shelf
        /// actually holds its goods; an empty fixture is not variety a shopper can buy.
        /// Branches are StoreSimulations, so specialization deepening applies to every
        /// store in the company through this same code — there is no second system.
        /// </summary>
        public int StockedDepartmentCount
        {
            get
            {
                if (_stockedDeptStamp == _derivedStamp) return _stockedDeptCache;
                _stockedDeptStamp = _derivedStamp;
                DerivedComputations++;
                var depts = new HashSet<int>();
                foreach (var s in Shelves)
                    if (s.Placed && s.Assigned && s.Stock > 0) depts.Add(DeptIndexOfShelf(s));
                _stockedDeptCache = depts.Count;
                return _stockedDeptCache;
            }
        }

        /// <summary>Extra basket chance from variety: nothing before Rank 3, +5 points
        /// per stocked department beyond two, capped at +20 points. Added to the
        /// Reputation basket chance in <see cref="BasketChance"/> — never multiplied.</summary>
        public float CrossShopBonus => Tier < 3 ? 0f : Math.Min(.20f, .05f * Math.Max(0, StockedDepartmentCount - 2));

        /// <summary>How many items a shopper may plan: the tier's basket, plus one at
        /// Rank 5 in a store stocking at least four departments — the megastore step
        /// that makes Tier 5 open something concrete.</summary>
        public int BasketCapacity => Math.Max(1, E.maxItemsPerCustomer[Tier - 1] + (Tier >= 5 && StockedDepartmentCount >= 4 ? 1 : 0) + Sandbox.BasketDelta);

        /// <summary>The single basket-chance model, shared by live spawning and the
        /// offline estimate so the two can never drift apart: Reputation willingness
        /// plus the flat variety bonus, capped at 0.95.</summary>
        public double BasketChance => Math.Min(0.95, E.multiItemChance * (0.8 + 0.4 * Rep / 100f) + CrossShopBonus);

        /// <summary>A full-line top-tier store: Rank 5 stocking every department in the
        /// catalog — the canonical Superstore state (GPT G04's megastore step, measured
        /// on the canonical catalog's departments).</summary>
        /// <summary>RB-2.8: departments this store's rank has unlocked. "Full
        /// line" (Superstore / Superstore+) means every UNLOCKED department
        /// stocked — with sixteen departments in the catalog, the locked ones
        /// (Luxury Boutique until Rank 8) cannot be stocked at all, so the
        /// flagship states track the unlocked set and stay reachable at the
        /// ranks they were designed for.</summary>
        public int UnlockedDepartmentCount => E.departments.Count(d => d.tier <= Tier);

        public bool IsSuperstore => Tier >= 5 && StockedDepartmentCount >= UnlockedDepartmentCount;

        /// <summary>Fixtures actually standing on the floor (tray fixtures don't count).</summary>
        public int PlacedFixtureCount => Shelves.Count(s => s.Placed);

        /// <summary>RB-W5 — the Rank 7 prestige state: Superstore+ is a store at
        /// Rank 7 or above that stocks every department AND has at least 20
        /// fixtures placed. Derived like IsSuperstore — it pays nothing (paid
        /// milestones still need a CEO ruling); it is a name the store earns
        /// and the Company sheet shows.</summary>
        public bool IsSuperstorePlus => Tier >= 7 && StockedDepartmentCount >= UnlockedDepartmentCount && PlacedFixtureCount >= 20;

        /// <summary>RB-W5 — the Rank 8 company title, derived text only:
        /// a flagship at the top rank carries the "Empire" title.</summary>
        public string CompanyTitle => Tier >= 8 ? "Empire" : null;

        /// <summary>RB-W5 — Rank 8 logistics mastery: warehouse deliveries the
        /// flagship orders ship a further ×0.85 (on top of the warehouse's own
        /// tier multiplier). Orders are placed through TryOrderWarehouse, which
        /// is the flagship's ordering path (Company routes flagship-stocked
        /// products here).</summary>
        public const float LogisticsDeliveryMult = 0.85f;
        public float WarehouseDeliveryFactor => Warehouse.DeliveryMult * (Tier >= 8 ? LogisticsDeliveryMult : 1f);

        // ---------------------------------------------------------------- main loop
        public void Tick(float dt)
        {
            ClosedPeriodOnLastTick = false;
            TickCampaigns(dt);
            Time += dt;
            Stats.PlaySecs += dt;

            if (Tier >= E.rush.minTier)
            {
                if (RushT > 0)
                {
                    RushT -= dt;
                    if (RushT <= 0) { RushT = 0; OnRushEnd?.Invoke(); }
                }
                else
                {
                    RushNext -= dt * Sandbox.DayCadenceMult; // RB-2.8 (#14 #18): the day-length choice sets the store's rhythm
                    if (RushNext <= 0) StartRush();
                }
            }

            if (Combo > 1)
            {
                ComboTimer -= dt;
                if (ComboTimer <= 0) Combo = 1;
            }

            _spawnTimer -= dt;
            if (_spawnTimer <= 0)
            {
                // Phase 3: arrivals go through the demand gate (car vs walk-in,
                // bay cap, turn-aways). Variance is mild (±15%) — customers
                // arrive because the drivers say so, not at random.
                if (StoreOpen) AttemptArrival();
                _spawnTimer = SpawnInterval * (0.85f + (float)_rng.Next() * 0.3f);
            }

            if (StoreOpen) TickReputation(dt);

            UpdateCashiers(dt);
            UpdateStockers(dt);
            UpdateCustomers(dt);
            TickRivals(dt);

            // RB-W3: staff life (shift XP, morale, quality decay) and the manager's
            // automations run on open-store time, after the staff have done their work
            // (CleaningStockers is final for this tick, so cleaning never double-counts).
            if (StoreOpen) { TickStaff(dt); TickManager(dt); }
            TickPhase3(dt); // janitors patrol/clean; milestones pay out

            // RB-U04: warehouse deliveries advance on the flagship's clock only; operating
            // bills (staff wages, rent, utilities) accrue while the store is open and are
            // paid automatically, always keeping the ledger's recovery float in the till.
            // RB-W3: wages flow through the ONE band-aware Estimate — the store's wage
            // bands and manager headcount are inputs, never a second wage path.
            if (!IsBranch)
            {
                int arrived = Warehouse.Tick(dt);
                if (arrived > 0) { DeliveriesArrived++; OnDeliveryArrived?.Invoke(arrived); }
                TickAuctions(dt);
            }
            if (StoreOpen) Operations.Accrue(Operations.Estimate(dt, Tier, OnDutyCount(StaffRole.Cashier), OnDutyCount(StaffRole.Stocker),
                ManagerOnDuty ? 1 : 0, OnDutyCount(StaffRole.Guard), OnDutyCount(StaffRole.Janitor),
                CashierBand, StockerBand, ManagerBand, GuardBand, JanitorBand));
            PayOperatingBills();
            // RB-W2: the money-trends period clock runs on the flagship's open-store
            // time (one period = one 8-business-hour shift on the ledger's own clock).
            if (!IsBranch && StoreOpen)
            {
                int beforeClose = Operations.PeriodCloseSerial;
                Operations.AdvancePeriod(dt, Cash);
                ClosedPeriodOnLastTick = Operations.PeriodCloseSerial != beforeClose;
            }

            if (!AllGoalsDone && CurrentGoal.type == GoalType.Rep) AdvanceGoals();
        }

        void PayOperatingBills()
        {
            // RB-W3 automation (a): with a manager, bills are paid IN FULL when due —
            // the manager overrides the $10 recovery float and pays on time from cash
            // whenever cash covers the bill. Cash that can't cover it leaves the rest
            // due, exactly as today: no magic money.
            double paid = ManagerOnDuty
                ? RoundMoney(Math.Min(Operations.Due, Math.Max(0, Cash)))
                : Operations.PaymentAvailable(Cash);
            if (paid <= 0) return;
            Cash = RoundMoney(Cash - paid);
            Operations.RecordPayment(paid);
            if (ManagerOnDuty) { ManagerBillsPaid = RoundMoney(ManagerBillsPaid + paid); ManagerBillPayments++; }
        }

        void StartRush()
        {
            RushT = E.rush.duration;
            RushNext = E.rush.everyMin + (float)_rng.Next() * (E.rush.everyMax - E.rush.everyMin);
            Stats.Rushes++;
            _spawnTimer = Math.Min(_spawnTimer, 0.4f);
            OnRushStart?.Invoke();
        }

        // ---------------------------------------------------------------- shelves
        public Shelf CreateShelf(int slotIndex, int? stock = null)
        {
            var slot = E.shelfSlots[slotIndex];
            var s = new Shelf
            {
                SlotIndex = slotIndex,
                Slot = slot,
                Product = E.products[slot.productIdx],
                ProductIdx = slot.productIdx,
                Fixture = FixtureOfRow(slot.row),
                MaxStock = slot.cap,
                Stock = stock ?? slot.cap,
            };
            s.Owner = this; // FINAL-2.5: derived-value cache invalidation rides the shelf's setters from here on
            s.Stock = Math.Max(0, Math.Min(s.MaxStock, s.Stock));
            s.StockCost = s.Product != null ? RoundMoney(s.Stock * s.Product.unitCost) : 0;
            // Default placement = the slot's classic spot, snapped to the grid.
            var (ax, az) = LayoutGrid.AnchorForCentre(Layout.ShelfPos(slot), 0);
            s.GridX = ax; s.GridZ = az; s.Rot = 0; s.Placed = true;
            s.Position = LayoutGrid.FootprintCentre(ax, az, 0);
            Shelves.Add(s);
            _blockedDirty = true;
            InvalidateDerived();
            return s;
        }

        // ---------------------------------------------------------------- fixtures (Prototype 2.1)
        /// <summary>The fixture kind a legacy slot shelf counts as (its home department's fixture).</summary>
        public static FixtureKind FixtureOfRow(int row)
        {
            switch (row)
            {
                case 0: return FixtureKind.ProduceTable;
                case 2: return FixtureKind.BakeryCase;
                case 4: return FixtureKind.ElectronicsRack;
                case 5: return FixtureKind.AutoRack;
                case 6: return FixtureKind.GardenBench;
                case 7: return FixtureKind.Fridge; // RB-2.8.1: Frozen Foods row stocks in a Fridge Case (Freezer retired)
                default: return FixtureKind.OpenShelf; // Pantry (1) and Reserve (3) live on open shelves
            }
        }

        public FixtureDef FixtureDefOf(FixtureKind kind) => E.fixtures.Find(f => f.kind == kind);

        /// <summary>What buying this fixture costs right now (base price + shelf-count growth).</summary>
        public int FixtureCost(FixtureKind kind)
        {
            var def = FixtureDefOf(kind);
            if (def == null) return kind == FixtureKind.CashRegister ? CashRegisterPrice : int.MaxValue;
            // RB-2.8.1: the register is an essential, not a shelf — its price
            // never grows with the shelf count.
            if (kind == FixtureKind.CashRegister) return def.cost;
            return (int)Math.Round(def.cost * Math.Pow(E.addShelfGrowth, Math.Max(0, Shelves.Count - 2)));
        }

        /// <summary>True when this product may be stocked on this fixture kind.</summary>
        public static bool ProductFits(ProductDef p, FixtureKind kind)
        {
            if (p == null || kind == FixtureKind.None) return false;
            if (p.fixtures != FixtureKind.None) return (p.fixtures & kind) != 0;
            return true; // un-tagged legacy product: fits anything (defaults tag every product)
        }

        /// <summary>Products the player may put on this fixture right now (fits + department unlocked).</summary>
        public List<int> CompatibleProducts(FixtureKind kind)
        {
            var list = new List<int>();
            for (int i = 0; i < E.products.Count; i++)
            {
                var p = E.products[i];
                if (!ProductFits(p, kind)) continue;
                int d = DeptIndexOfProduct(p);
                if (d >= 0 && !DepartmentUnlocked(d)) continue; // Phase 3: rank OR expansion parcel
                list.Add(i);
            }
            return list;
        }

        /// <summary>Create an unassigned fixture shelf (no product yet, empty). Used by
        /// TryBuyFixture and by save restore. The shelf borrows the first slot of its home
        /// department for layout defaults; its identity is Fixture + ProductIdx.</summary>
        public Shelf CreateFixtureShelf(FixtureKind kind)
        {
            // RB-2.8.1: the register is not a shelf (TryBuyRegister owns it),
            // and a retired Freezer from an old save / branch format converts
            // to the Fridge Case that now stocks its goods — stock, product
            // and position all survive the conversion.
            if (kind == FixtureKind.CashRegister) return null;
            if (kind == FixtureKind.Freezer) kind = FixtureKind.Fridge;
            var def = FixtureDefOf(kind);
            int slotIndex = 0;
            for (int i = 0; i < E.shelfSlots.Count; i++)
                if (E.shelfSlots[i].row == (def != null ? def.homeRow : 0)) { slotIndex = i; break; }
            var slot = E.shelfSlots[slotIndex];
            var s = new Shelf
            {
                SlotIndex = slotIndex,
                Slot = slot,
                Product = null,
                ProductIdx = -1,
                Fixture = kind,
                MaxStock = def != null ? def.cap : slot.cap,
                Stock = 0,
                Placed = false,
            };
            s.Owner = this; // FINAL-2.5: see CreateShelf
            var (ax, az) = LayoutGrid.AnchorForCentre(Layout.ShelfPos(slot), 0);
            s.GridX = ax; s.GridZ = az; s.Rot = 0;
            s.Position = LayoutGrid.FootprintCentre(ax, az, 0);
            Shelves.Add(s);
            _blockedDirty = true;
            InvalidateDerived();
            return s;
        }

        /// <summary>RB-2.7 (#11): the reason this fixture cannot be bought yet because
        /// NOTHING it can stock is unlocked at the current tier, or null when at least
        /// one compatible product is stockable now. The department named is the one
        /// that first unlocks any of the fixture's goods (the cheapest department
        /// among the products that fit it) — NOT the fixture's homeRow department:
        /// a fixture's homeRow can be an early department while its goods live
        /// in a later one, and naming the home row would lie to the player.</summary>
        public string FixtureLockedReason(FixtureKind kind)
        {
            // RB-2.8.1: the register stocks nothing and is never locked — it
            // is the first essential. The Freezer is retired from the catalog.
            if (kind == FixtureKind.CashRegister) return null;
            if (kind == FixtureKind.Freezer) return "The Freezer Case is retired — frozen goods go in a Fridge Case now.";
            var def = FixtureDefOf(kind);
            if (def == null) return "Unknown fixture.";
            if (CompatibleProducts(kind).Count > 0) return null;
            var first = FirstDepartmentFor(kind);
            return first != null
                ? def.name + " needs the " + first.name + " department — " + DepartmentUnlockHint(E.departments.IndexOf(first))
                : def.name + " has no goods it can stock yet.";
        }

        /// <summary>The department that first unlocks any goods this fixture can hold.</summary>
        public DepartmentDef FirstDepartmentFor(FixtureKind kind)
        {
            DepartmentDef first = null;
            for (int i = 0; i < E.products.Count; i++)
            {
                var p = E.products[i];
                if (!ProductFits(p, kind)) continue;
                int d = DeptIndexOfProduct(p);
                if (d < 0 || d >= E.departments.Count) continue;
                if (first == null || E.departments[d].tier < first.tier) first = E.departments[d];
            }
            return first;
        }

        /// <summary>Buy a fixture (arrives in the tray, unassigned): place it, then choose its goods.</summary>
        public bool TryBuyFixture(FixtureKind kind, out string reason)
        {
            reason = null;
            // RB-2.8.1: the register buys through the same catalog verb as
            // every fixture, but it is not a shelf — it never counts against
            // the shelf cap and never joins Shelves.
            if (kind == FixtureKind.CashRegister) return TryBuyRegister(out reason);
            if (kind == FixtureKind.Freezer) { reason = FixtureLockedReason(kind); return false; }
            var def = FixtureDefOf(kind);
            if (def == null) { reason = "Unknown fixture."; return false; }
            // RB-2.7 (#11): never sell a fixture the player cannot stock yet — a
            // Tier-1 player buying a Bakery Case could never buy bread for it.
            string locked = FixtureLockedReason(kind);
            if (locked != null) { reason = locked; return false; }
            if (Shelves.Count >= MaxShelvesNow) { reason = "Shelf limit for this store size — expand the store to fit more."; return false; }
            int cost = FixtureCost(kind);
            if (Cash < cost) { reason = "Not enough cash for a " + def.name + " ($" + cost + ")."; return false; }
            double beforeFixture = Cash;
            Cash -= cost;
            WarnIfBreach(beforeFixture, cost);
            var s = CreateFixtureShelf(kind);
            OnShelfBuilt?.Invoke(s);
            AdvanceGoals();
            return true;
        }

        /// <summary>Choose what a fixture stocks. Restocking follows the assignment.
        /// Refusals carry a player-readable reason (wrong fixture kind or locked
        /// department). Stock already on the fixture is NOT a refusal (RB-2.7 #12):
        /// it returns to the warehouse and the swap goes through.</summary>
        public bool AssignProduct(Shelf s, int productIdx, out string reason)
        {
            reason = null;
            if (s == null || productIdx < 0 || productIdx >= E.products.Count) { reason = "Unknown goods."; return false; }
            var p = E.products[productIdx];
            if (s.ProductIdx == productIdx) return true;
            int d = DeptIndexOfProduct(p);
            if (d >= 0 && !DepartmentUnlocked(d))
            { reason = p.name + " needs the " + E.departments[d].name + " department — " + DepartmentUnlockHint(d); return false; }
            if (!ProductFits(p, s.Fixture))
            {
                var def = FixtureDefOf(s.Fixture);
                reason = p.name + " can't go on a " + (def != null ? def.name : "fixture") + " — it needs " + FixtureNamesFor(p) + ".";
                return false;
            }
            // RB-2.7 (#12, Mark's ruling — the old "sell the current goods first"
            // lock is GONE): swapping goods on a stocked fixture returns the old
            // stock to the warehouse as an owned (recovered) lot at its exact
            // invoice cost, then the swap proceeds. Nothing is charged and nothing
            // is lost: shelf stock + warehouse stock of the old product is
            // conserved, and the returned goods are ready immediately (they were
            // already in the store). The swap is validated FIRST (tier + fit
            // above), so a refused swap never moves any stock.
            if (s.Stock > 0 && s.Product != null)
                Warehouse.ReturnOwned(s.Product.id, s.Stock, s.StockCost);
            s.Product = p;
            s.ProductIdx = productIdx;
            var fdef = FixtureDefOf(s.Fixture);
            if (fdef != null) s.MaxStock = fdef.cap;
            // RB-2.8 (#14 #9): the department's fixture style applies here —
            // Premium shelves hold +2 (and wear gold trim in the view).
            if (Sandbox.FixtureStyleFor(d) == 1) s.MaxStock += PremiumShelfBonus;
            s.Stock = 0;
            s.StockCost = 0;
            OnShelfAssigned?.Invoke(s);
            return true;
        }

        public const int PremiumShelfBonus = 2;

        /// <summary>Choose a department's shelf style (0 Standard, 1 Premium).
        /// Shelves already standing change with it; goods that no longer fit a
        /// Standard shelf go back to the warehouse at cost.</summary>
        public void SetFixtureStyle(int dept, int style)
        {
            Sandbox.EnsureDeptArrays(E.departments.Count);
            if (dept < 0 || dept >= Sandbox.FixtureStyle.Length || Sandbox.FixtureStyle[dept] == style) return;
            Sandbox.FixtureStyle[dept] = style;
            foreach (var s in Shelves)
            {
                if (s.Product == null || DeptIndexOfShelf(s) != dept) continue;
                s.MaxStock += style == 1 ? PremiumShelfBonus : -PremiumShelfBonus;
                int extra = s.Stock - s.MaxStock;
                if (extra <= 0) continue;
                double keep = Shelf.CostForUnits(s.StockCost, s.Stock, s.MaxStock);
                Warehouse.ReturnOwned(s.Product.id, extra, RoundMoney(s.StockCost - keep));
                s.Stock = s.MaxStock; s.StockCost = keep;
            }
            InvalidateDerived();
        }

        static string FixtureNamesFor(ProductDef p)
        {
            var names = new List<string>();
            foreach (FixtureKind k in Enum.GetValues(typeof(FixtureKind)))
            {
                if (k == FixtureKind.None) continue;
                if ((p.fixtures & k) != 0) names.Add(FixtureLabel(k));
            }
            return names.Count == 0 ? "another fixture" : string.Join(" or ", names);
        }

        public static string FixtureLabel(FixtureKind k)
        {
            switch (k)
            {
                case FixtureKind.ProduceTable: return "Produce Table";
                case FixtureKind.OpenShelf: return "Open Shelf";
                case FixtureKind.Fridge: return "Fridge Case";
                case FixtureKind.Freezer: return "Freezer Case";
                case FixtureKind.BakeryCase: return "Bakery Case";
                case FixtureKind.ElectronicsRack: return "Electronics Rack";
                case FixtureKind.AutoRack: return "Auto Rack";
                case FixtureKind.GardenBench: return "Garden Bench";
                case FixtureKind.CashRegister: return "Cash Register";
                case FixtureKind.BakeryCounter: return "Bakery Counter";
                case FixtureKind.DrinksVending: return "Drinks Vending";
                case FixtureKind.DairyCase: return "Dairy Case";
                case FixtureKind.HouseholdShelf: return "Household Shelf";
                default: return "fixture";
            }
        }

        // ---------------------------------------------------------------- layout (Baron Engine — Placement)
        /// <summary>Shelves a shopper can actually use (placed on the floor).</summary>
        public IEnumerable<Shelf> PlacedShelves => Shelves.Where(s => s.Placed);

        /// <summary>
        /// RB-2.8.1: the warehouse closet's footprint as grid cells — every cell
        /// the room (WarehouseState closet geometry at the current warehouse
        /// level + store tier) overlaps, even partially: a 1 m fixture cell that
        /// merely clips the partition would still stand inside the room. The
        /// doorway column is the one column containing the doorway centre; it
        /// is part of the footprint for PLACEMENT (nothing may be built in the
        /// doorway either) but stays walkable in BlockedGrid, so BFS routes
        /// through the 1.1 m doorway instead of through the partitions.
        /// </summary>
        internal List<(int, int)> ClosetCells()
        {
            float fs = TierDef.floorSize;
            var origin = WarehouseState.ClosetOrigin(fs);
            float x1 = origin.x + WarehouseState.ClosetWidthFor(Warehouse.Level);
            float z1 = origin.z + WarehouseState.ClosetDepthFor(Warehouse.Level);
            var cells = new List<(int, int)>();
            // Overlap with more than a hairline touch (a footprint edge landing
            // exactly on a cell boundary does not annex the neighbouring cell).
            for (int cx = LayoutGrid.CellX(origin.x + 0.001f); cx <= LayoutGrid.CellX(x1 - 0.001f); cx++)
                for (int cz = LayoutGrid.CellZ(origin.z + 0.001f); cz <= LayoutGrid.CellZ(z1 - 0.001f); cz++)
                    if (LayoutGrid.InGrid(cx, cz)) cells.Add((cx, cz));
            return cells;
        }

        /// <summary>The grid column the closet doorway opens through.</summary>
        internal int ClosetDoorColumn() =>
            LayoutGrid.CellX(WarehouseState.ClosetOrigin(TierDef.floorSize).x + WarehouseState.ClosetDoorCentreU);

        const string ClosetPlacementReason = "That spot is inside the warehouse closet.";

        /// <summary>Player-facing refusal when a candidate footprint touches the
        /// closet, else null. Checked ahead of the generic placement reasons so
        /// the player is told WHY that corner is unavailable.</summary>
        string ClosetBlockReason(IEnumerable<(int, int)> candidateCells)
        {
            var closet = ClosetCells();
            if (closet.Count == 0) return null;
            foreach (var c in candidateCells)
                if (closet.Contains(c)) return ClosetPlacementReason;
            return null;
        }

        HashSet<(int, int)> OccupiedCells(Shelf exceptShelf = null, PlacedDecor exceptDecor = null)
        {
            var set = new HashSet<(int, int)>();
            foreach (var s in Shelves)
            {
                if (!s.Placed || s == exceptShelf) continue;
                foreach (var c in LayoutGrid.Footprint(s.GridX, s.GridZ, s.Rot)) set.Add(c);
            }
            foreach (var d in PlacedDecor)
            {
                if (d.Wall || d == exceptDecor) continue;
                set.Add((d.GridX, d.GridZ));
            }
            foreach (var till in ExtraTills)
                foreach (var cell in LayoutGrid.Footprint(till.x, till.z, till.rotation)) set.Add(cell);
            // RB-2.8.1: the warehouse closet is occupied ground — fixture,
            // decor and till placement may not go inside it (doorway included).
            foreach (var c in ClosetCells()) set.Add(c);
            return set;
        }

        List<(int, int)> AllStandCells(Shelf extra = null, Shelf exclude = null)
        {
            var list = new List<(int, int)>();
            foreach (var s in Shelves)
            {
                if (s == exclude) continue;
                if (!s.Placed && s != extra) continue;
                foreach (var c in LayoutGrid.StandCells(s.GridX, s.GridZ, s.Rot)) list.Add(c);
            }
            foreach (var till in ExtraTills)
                foreach (var cell in LayoutGrid.StandCells(till.x, till.z, till.rotation)) list.Add(cell);
            return list;
        }

        /// <summary>Try to place a shelf at a grid anchor. On failure nothing changes and reason says why, in player words.</summary>
        public bool TryPlaceShelf(Shelf s, int ax, int az, int rot, out string reason)
        {
            var cells = LayoutGrid.Footprint(ax, az, rot).ToList();
            reason = ClosetBlockReason(cells); // RB-2.8.1: no fixture in the closet
            if (reason != null) return false;
            var stands = AllStandCells(exclude: s);
            foreach (var c in LayoutGrid.StandCells(ax, az, rot)) if (!stands.Contains(c)) stands.Add(c);
            reason = Layout.Grid.CheckPlacement(ax, az, rot, true, cells, OccupiedCells(s), stands);
            if (reason != null) return false;
            s.GridX = ax; s.GridZ = az; s.Rot = ((rot % 4) + 4) % 4;
            s.Position = LayoutGrid.FootprintCentre(ax, az, s.Rot);
            s.Placed = true;
            _blockedDirty = true;
            OnLayoutChanged?.Invoke();
            return true;
        }

        /// <summary>Dry-run of TryPlaceShelf for placement ghosts: null when the spot is legal, else the reason. Nothing changes.</summary>
        public string ShelfPlacementReason(Shelf s, int ax, int az, int rot)
        {
            var cells = LayoutGrid.Footprint(ax, az, rot).ToList();
            var closetReason = ClosetBlockReason(cells); // RB-2.8.1: matches TryPlaceShelf
            if (closetReason != null) return closetReason;
            var stands = AllStandCells(exclude: s);
            foreach (var c in LayoutGrid.StandCells(ax, az, rot)) if (!stands.Contains(c)) stands.Add(c);
            return Layout.Grid.CheckPlacement(ax, az, rot, true, cells, OccupiedCells(s), stands);
        }

        /// <summary>Move a shelf back to the tray. Its stock stays on it — nothing is lost.</summary>
        public void UnplaceShelf(Shelf s)
        {
            if (!s.Placed) return;
            s.Placed = false;
            _blockedDirty = true;
            OnLayoutChanged?.Invoke();
        }

        /// <summary>Place every shelf at its classic slot position (the one-tap layout).
        /// RB-2.8.1: an owned-but-unplaced cash register is placed too (classic
        /// spot first, then the first legal anchor) — QuickLayout is automation,
        /// and automation must never leave a bought register in the tray. A
        /// register the player has not bought is NOT conjured up: the blank
        /// canvas stays blank until they buy one.</summary>
        public bool QuickLayout()
        {
            foreach (var s in Shelves)
            {
                var (ax, az) = LayoutGrid.AnchorForCentre(Layout.ShelfPos(s.Slot), 0);
                if (ShelfPlacementReason(s, ax, az, 0) != null)
                {
                    // The classic spot doesn't fit this floor/layout (new departments sit
                    // beyond small floors): take the first legal anchor instead.
                    bool found = false;
                    foreach (var (cx, cz) in Layout.Grid.FloorCells())
                        if (ShelfPlacementReason(s, cx, cz, 0) == null) { ax = cx; az = cz; found = true; break; }
                    if (!found) { s.Placed = false; continue; }
                }
                s.GridX = ax; s.GridZ = az; s.Rot = 0; s.Placed = true;
                s.Position = LayoutGrid.FootprintCentre(ax, az, 0);
            }
            if (HasRegister && !RegisterPlaced)
            {
                var (rax, raz) = LayoutGrid.AnchorForCentre(StoreLayout.RegisterPos, 0);
                if (!TryPlaceCheckout(rax, raz, 0, out _))
                    foreach (var (cx, cz) in Layout.Grid.FloorCells())
                        if (TryPlaceCheckout(cx, cz, 0, out _)) break;
            }
            _blockedDirty = true;
            OnLayoutChanged?.Invoke();
            return ValidateLayout() == null && (!HasRegister || RegisterPlaced);
        }

        /// <summary>Whole-layout validity: null when the store may open, else the blocking reason.</summary>
        public string ValidateLayout()
        {
            var blocked = BlockedGrid();
            var reach = Layout.Grid.Reachable(blocked);
            var (rx, rz) = Layout.Grid.RegisterFrontCell;
            if (LayoutGrid.InGrid(rx, rz) && !reach[rx, rz]) return "Shoppers can't reach the till.";
            foreach (var s in Shelves)
            {
                if (!s.Placed) continue;
                bool ok = false;
                foreach (var c in LayoutGrid.StandCells(s.GridX, s.GridZ, s.Rot))
                    if (LayoutGrid.InGrid(c.Item1, c.Item2) && !blocked[c.Item1, c.Item2] && reach[c.Item1, c.Item2]) { ok = true; break; }
                if (!ok) return $"The {(s.Product != null ? s.Product.name : FixtureLabel(s.Fixture))} shelf is cut off — shoppers can't reach it.";
            }
            return null;
        }

        /// <summary>Why the store can't open yet, or null when it can.
        /// RB-2.8.1: ONE opening order, the same order OpeningFlow teaches —
        /// register, then shelf, then goods, then stock, then open. The
        /// register leads because its queue band shapes the whole floor
        /// (shelves placed first can wall off the till line), and because
        /// without it nothing can be sold. Mark's #19 ruling (a shelf must be
        /// placed before it can be restocked) is preserved inside the order:
        /// stock still only ever lands on a placed shelf.</summary>
        public string OpenBlockReason()
        {
            if (!HasRegister) return "Buy a cash register in Build first — shoppers need somewhere to pay.";
            if (!RegisterPlaced) return "Place your cash register where you want it (Build) before opening.";
            if (!SetupDone)
            {
                // Guided sandbox setup: at least one fixture placed, stocked with
                // goods the player chose, before the doors open the first time.
                if (!Shelves.Any(s => s.Placed)) return Shelves.Count > 0
                    ? "Place your shelf on the floor — shoppers can't reach the tray."
                    : "Buy a shelf in Build and place it on the floor.";
                if (!Shelves.Any(s => s.Placed && s.Assigned)) return "Tap your placed shelf and choose what it stocks.";
                if (!Shelves.Any(s => s.Placed && s.Assigned && s.Stock > 0))
                    return Warehouse.ReadyUnits > 0
                        ? "Carry stock from the warehouse closet to your shelf."
                        : "Order stock for your shelf — it arrives on the warehouse closet's back shelf.";
            }
            if (Shelves.Any(s => !s.Placed)) return "Every shelf needs a spot on the floor first.";
            return ValidateLayout();
        }

        public bool TryOpenStore()
        {
            if (OpenBlockReason() != null) return false;
            StoreOpen = true;
            SetupDone = true; // first opening completes the sandbox setup for good
            return true;
        }

        /// <summary>A brand-new game: shelves into the tray, doors closed, until the player lays out the store.</summary>
        public void BeginPlacement()
        {
            foreach (var s in Shelves) s.Placed = false;
            StoreOpen = false;
            _blockedDirty = true;
            OnLayoutChanged?.Invoke();
        }

        /// <summary>The walkable/blocked grid for the current layout, rebuilt lazily.
        /// RB-2.8.1: the warehouse closet footprint blocks routing EXCEPT its
        /// doorway column, so BFS sends shoppers/stockers/the Baron through the
        /// 1.1 m doorway (and to the pickup stand inside) instead of through
        /// the partitions or the back shelf. The rug is excluded — it is flat,
        /// customers walk over it (placement still reserves its cell via
        /// OccupiedCells). Extra tills block too: they are counters, and
        /// routing through one was the same walk-through bug as the closet.</summary>
        public CellMap BlockedGrid()
        {
            if (_blockedDirty || _blocked == null
                || _blockedClosetLevel != Warehouse.Level || _blockedTier != Tier)
            {
                var cells = new List<(int, int)>();
                foreach (var s in Shelves) if (s.Placed) cells.AddRange(LayoutGrid.Footprint(s.GridX, s.GridZ, s.Rot));
                foreach (var d in PlacedDecor) if (!d.Wall && d.DecorId != "rug") cells.Add((d.GridX, d.GridZ));
                foreach (var till in ExtraTills)
                    cells.AddRange(LayoutGrid.Footprint(till.x, till.z, till.rotation));
                int doorColumn = ClosetDoorColumn();
                foreach (var c in ClosetCells())
                    if (c.Item1 != doorColumn) cells.Add(c);
                _blocked = Layout.Grid.BuildBlocked(cells);
                _blockedDirty = false;
                _blockedClosetLevel = Warehouse.Level;
                _blockedTier = Tier;
            }
            return _blocked;
        }

        /// <summary>Where a shopper stands to use this shelf (centre of its stand cells).</summary>
        public Vec2 StandPos(Shelf s)
        {
            float x = 0, z = 0; int n = 0;
            foreach (var c in LayoutGrid.StandCells(s.GridX, s.GridZ, s.Rot)) { x += LayoutGrid.CentreX(c.Item1); z += LayoutGrid.CentreZ(c.Item2); n++; }
            return n == 0 ? s.Position : new Vec2(x / n, z / n);
        }

        // ---------------------------------------------------------------- decor (Baron Engine — Decor)
        public DecorDef DecorDefOf(string id) => E.decor.Find(d => d.id == id);
        public int OwnedDecorCount(string id) => OwnedDecor.TryGetValue(id, out var n) ? n : 0;
        public int PlacedDecorCount(string id) => PlacedDecor.Count(d => d.DecorId == id);
        public int TrayDecorCount(string id) => OwnedDecorCount(id) - PlacedDecorCount(id);

        // ---------------------------------------------------------- decor collections (RB-U05)
        /// <summary>
        /// RB-U05 — decoration COLLECTIONS on the canonical Reputation model (GPT G05's sets,
        /// the Muse reward). A collection is a named set of decor pieces; it is complete
        /// while at least one of every piece stands placed. Completion is DERIVED from
        /// PlacedDecor — no save fields, no banked or permanent buff: lift a piece and the
        /// set's support drops to the proportional share of the pieces still placed, and
        /// duplicate copies of a piece never count twice.
        /// The reward is Reputation support (RB-W1 PROPORTIONAL model, replacing the U05
        /// all-or-nothing step): each placed distinct piece contributes its share —
        /// CollectionRepPerSec × (placedCount / setSize) — and a complete set adds a
        /// completion bonus of 0.5 × CollectionRepPerSec on top, so a full set pays
        /// 1.5 × CollectionRepPerSec in total. Lifting a piece reduces the support
        /// proportionally; it never zeroes the pieces still standing. GPT's traffic-percentage
        /// version of this reward is superseded by the consolidation ruling (Muse's
        /// Reputation model is canonical) and is deliberately not imported.
        ///
        /// BONUS DISCIPLINE AUDIT (GPT §3: one clear benefit per input, no overlapping
        /// multipliers on the same benefit). Every decor/Reputation input in the game:
        ///   · placed piece repValue → DecorRating (cap 15) → drift support that saturates
        ///     at rating 10. Benefit: Reputation support. One input, one channel.
        ///   · collection pieces placed → proportional drift support per set, plus a flat
        ///     completion bonus (CollectionRepSupport). Benefit: Reputation support — the
        ///     same single Rep channel as the pieces, ADDED, never multiplied with the
        ///     rating term or with each other beyond the plain per-set sum.
        ///   · floor decor near the till → QueueCalm (+queueCalmPatience patience). This is
        ///     the ONE decor→patience input — GPT §3's checkout-area benefit, positional by
        ///     design. Collections grant no patience; Rep's own patience scale is a
        ///     satisfaction effect of the Rep value itself, not a second decor input.
        ///   · cleanliness (RB-W1) → Rep drift only: a clean store (≥70) adds a small
        ///     positive term, a dirty store (&lt;40) a negative one, forgiving in between.
        ///     Benefit: Reputation support/drag through the same single drift — cleanliness
        ///     touches nothing else (no traffic, patience or basket input of its own).
        ///   · checkout / walkout / empty-shelf events move Rep directly (the big movers);
        ///     price fairness moves it through the drift's gouge/fair terms; campaigns add
        ///     a one-time nudge on launch (promotion, not decor). Nothing else writes Rep,
        ///     and decor touches nothing but Rep support and QueueCalm.
        /// </summary>
        static readonly string[] CollectionNames = { "Welcoming Shop", "Palace Collection", "Imperial Collection" };
        static readonly int[] CollectionRanks = { 1, 3, 5 }; // the rank each set can be finished from (GPT G05)
        static readonly string[][] CollectionPieces = {
            new[] { "plant_round", "plant_flower", "bench" },
            new[] { "plant_tall", "sconce", "banner" },
            new[] { "rug", "standee" }
        };
        /// <summary>Reputation drift support per completed collection, per second — the
        /// same scale as a fully-rated floor's decor support (RepConfig.decorPerSec).</summary>
        public const float CollectionRepPerSec = 0.02f;

        public int DecorCollectionCount => CollectionNames.Length;
        public string DecorCollectionName(int i) => CollectionNames[i];
        public int DecorCollectionRank(int i) => CollectionRanks[i];
        public int DecorCollectionSize(int i) => CollectionPieces[i].Length;
        /// <summary>How many DISTINCT pieces of set <paramref name="i"/> stand placed.</summary>
        public int DecorCollectionPlaced(int i)
        {
            int n = 0;
            foreach (var id in CollectionPieces[i]) if (DecorDefOf(id) != null && PlacedDecorCount(id) > 0) n++;
            return n;
        }
        public bool DecorCollectionComplete(int i) => DecorCollectionPlaced(i) == DecorCollectionSize(i);
        /// <summary>Display names of the set's pieces not yet placed, in set order.</summary>
        public List<string> DecorCollectionMissing(int i)
        {
            var missing = new List<string>();
            foreach (var id in CollectionPieces[i])
                if (PlacedDecorCount(id) == 0) missing.Add(DecorDefOf(id)?.name ?? id);
            return missing;
        }
        public int CompletedDecorCollections
        {
            get { int n = 0; for (int i = 0; i < DecorCollectionCount; i++) if (DecorCollectionComplete(i)) n++; return n; }
        }
        /// <summary>The current collection reward (RB-W1 proportional): the sum over sets of
        /// each set's placed share — CollectionRepPerSec × placed/size — plus, for each
        /// complete set, a completion bonus of 0.5 × CollectionRepPerSec (a full set pays
        /// 1.5 × CollectionRepPerSec in total). Derived from placement right now — nothing
        /// is banked, and lifting a piece only removes that piece's share and, if the set
        /// was complete, its completion bonus.</summary>
        public float CollectionRepSupport
        {
            get
            {
                if (_collectionStamp == _derivedStamp) return _collectionCache;
                _collectionStamp = _derivedStamp;
                DerivedComputations++;
                float sum = 0f;
                for (int i = 0; i < DecorCollectionCount; i++)
                {
                    int size = DecorCollectionSize(i);
                    if (size <= 0) continue;
                    int placed = DecorCollectionPlaced(i);
                    sum += CollectionRepPerSec * placed / size;
                    if (placed == size) sum += CollectionRepPerSec * 0.5f;
                }
                _collectionCache = sum;
                return sum;
            }
        }

        /// <summary>RB-2.8.1: why this decoration can't be bought yet, or null.
        /// Mark's blank-canvas ruling — "No decorations to start": decor is
        /// locked until the store has opened for the first time, so the early
        /// build catalog is essentials only and every early purchase functions.
        /// (Decor still functions later: Rep support and a calmer queue.)</summary>
        public string DecorPurchaseBlockReason(string id)
        {
            var def = DecorDefOf(id);
            if (def == null) return "Unknown decoration.";
            if (!SetupDone) return "Decorations unlock once your store is open — register, shelf and stock first.";
            if (Cash < def.cost) return "Not enough cash for the " + def.name + " ($" + def.cost + ").";
            return null;
        }

        public bool TryBuyDecor(string id)
        {
            var def = DecorDefOf(id);
            if (def == null || DecorPurchaseBlockReason(id) != null) return false;
            double before = Cash;
            Cash -= def.cost;
            WarnIfBreach(before, def.cost);
            OwnedDecor[id] = OwnedDecorCount(id) + 1;
            return true;
        }

        /// <summary>Grant a decor piece without charging (rank-up perks).</summary>
        public void GrantDecor(string id)
        {
            if (DecorDefOf(id) == null) return;
            OwnedDecor[id] = OwnedDecorCount(id) + 1;
        }

        public bool TryPlaceDecor(PlacedDecor d, out string reason)
        {
            var def = DecorDefOf(d.DecorId);
            if (def == null) { reason = "Unknown decoration."; return false; }
            // RB-2.8.1: no decor in the warehouse closet — floor or wall piece
            // (the wall branch below never consulted OccupiedCells).
            reason = ClosetBlockReason(new[] { (d.GridX, d.GridZ) });
            if (reason != null) return false;
            if (def.wall)
            {
                // Wall pieces: on the floor's edge, not on top of another wall piece.
                if (!Layout.Grid.InFloor(d.GridX, d.GridZ)) { reason = "That hangs off the shop floor."; return false; }
                bool edge = !Layout.Grid.InFloor(d.GridX + 1, d.GridZ) || !Layout.Grid.InFloor(d.GridX - 1, d.GridZ)
                    || !Layout.Grid.InFloor(d.GridX, d.GridZ + 1) || !Layout.Grid.InFloor(d.GridX, d.GridZ - 1);
                if (!edge) { reason = "Wall pieces hang on the walls — pick a spot at the floor's edge."; return false; }
                if (PlacedDecor.Any(x => x.Wall && x.GridX == d.GridX && x.GridZ == d.GridZ)) { reason = "Something already hangs there."; return false; }
                reason = null;
            }
            else
            {
                var cells = new List<(int, int)> { (d.GridX, d.GridZ) };
                reason = Layout.Grid.CheckPlacement(d.GridX, d.GridZ, 0, false, cells, OccupiedCells(null, d), AllStandCells());
                if (reason != null) return false;
            }
            bool added = !PlacedDecor.Contains(d);
            var wasComplete = new bool[DecorCollectionCount];
            if (added) for (int i = 0; i < wasComplete.Length; i++) wasComplete[i] = DecorCollectionComplete(i);
            if (added) { PlacedDecor.Add(d); InvalidateDerived(); }
            d.Wall = def.wall;
            _blockedDirty = true;
            OnLayoutChanged?.Invoke();
            // RB-U05: announce each set this placement just completed (a re-place after
            // lifting announces again — the set genuinely completed again).
            if (added) for (int i = 0; i < wasComplete.Length; i++)
                if (!wasComplete[i] && DecorCollectionComplete(i)) OnCollectionComplete?.Invoke(i);
            return true;
        }

        /// <summary>Try the floor cells nearest first until one is accepted.</summary>
        bool MoveToNearest(int ox, int oz, Func<int, int, bool> tryMove)
        {
            foreach (var (cx, cz) in Layout.Grid.FloorCells().OrderBy(c => Math.Abs(c.Item1 - ox) + Math.Abs(c.Item2 - oz)))
                if (tryMove(cx, cz)) return true;
            return false;
        }

        bool SeatDecorNearby(PlacedDecor d)
        {
            int ox = d.GridX, oz = d.GridZ;
            if (MoveToNearest(ox, oz, (x, z) => { d.GridX = x; d.GridZ = z; return DecorPlacementReason(d) == null; })) return true;
            d.GridX = ox; d.GridZ = oz;
            return false;
        }

        /// <summary>After the walls or the stockroom moved: wall pieces follow the
        /// wall out, and whatever the stockroom now covers steps to the nearest
        /// legal spot (a shelf or decoration with nowhere to go returns to the
        /// tray, still owned and still stocked). Everything else stays put.</summary>
        internal void ClearStockroomGround()
        {
            var room = new HashSet<(int, int)>(ClosetCells());
            foreach (var s in Shelves)
                if (s.Placed && LayoutGrid.Footprint(s.GridX, s.GridZ, s.Rot).Any(room.Contains)
                    && !MoveToNearest(s.GridX, s.GridZ, (x, z) => TryPlaceShelf(s, x, z, s.Rot, out _))) UnplaceShelf(s);
            if (RegisterPlaced && LayoutGrid.Footprint(CheckoutGridX, CheckoutGridZ, CheckoutRot).Any(room.Contains))
                MoveToNearest(CheckoutGridX, CheckoutGridZ, (x, z) => TryPlaceCheckout(x, z, CheckoutRot, out _));
            for (int i = 1; i <= ExtraTills.Count; i++)
            {
                var t = ExtraTills[i - 1];
                if (LayoutGrid.Footprint(t.x, t.z, t.rotation).Any(room.Contains))
                    MoveToNearest(t.x, t.z, (x, z) => TryArrangeTill(i, x, z, t.rotation, out _));
            }
            foreach (var d in PlacedDecor.ToList())
                if ((d.Wall ? DecorPlacementReason(d) != null : room.Contains((d.GridX, d.GridZ))) && !SeatDecorNearby(d)) UnplaceDecor(d);
            _blockedDirty = true;
        }

        /// <summary>Put back a saved decoration the strict Build rules refuse. A
        /// floor piece whose ground is still free stays exactly where it was (a
        /// shelf set down beside it later is fine) unless it would really cut the
        /// store off; a wall piece re-hangs on the nearest wall.</summary>
        internal void RestoreDecor(PlacedDecor d)
        {
            if (d.Wall) { if (SeatDecorNearby(d)) TryPlaceDecor(d, out _); return; }
            var cell = (d.GridX, d.GridZ);
            if (!Layout.Grid.InFloor(d.GridX, d.GridZ) || OccupiedCells().Contains(cell) || Layout.Grid.RegisterCells().Contains(cell)) return;
            bool sound = ValidateLayout() == null; // a floor already cut off by something else is not this piece's doing
            PlacedDecor.Add(d); _blockedDirty = true;
            if (sound && ValidateLayout() != null) { PlacedDecor.Remove(d); _blockedDirty = true; }
            InvalidateDerived();
        }

        /// <summary>Dry-run of TryPlaceDecor for placement ghosts (pass the candidate, placed or not).</summary>
        public string DecorPlacementReason(PlacedDecor d)
        {
            var def = DecorDefOf(d.DecorId);
            if (def == null) return "Unknown decoration.";
            var closetReason = ClosetBlockReason(new[] { (d.GridX, d.GridZ) }); // RB-2.8.1: matches TryPlaceDecor
            if (closetReason != null) return closetReason;
            if (def.wall)
            {
                if (!Layout.Grid.InFloor(d.GridX, d.GridZ)) return "That hangs off the shop floor.";
                bool edge = !Layout.Grid.InFloor(d.GridX + 1, d.GridZ) || !Layout.Grid.InFloor(d.GridX - 1, d.GridZ)
                    || !Layout.Grid.InFloor(d.GridX, d.GridZ + 1) || !Layout.Grid.InFloor(d.GridX, d.GridZ - 1);
                if (!edge) return "Wall pieces hang on the walls — pick a spot at the floor's edge.";
                if (PlacedDecor.Any(x => x != d && x.Wall && x.GridX == d.GridX && x.GridZ == d.GridZ)) return "Something already hangs there.";
                return null;
            }
            var cells = new List<(int, int)> { (d.GridX, d.GridZ) };
            return Layout.Grid.CheckPlacement(d.GridX, d.GridZ, 0, false, cells, OccupiedCells(null, d), AllStandCells());
        }

        public void UnplaceDecor(PlacedDecor d)
        {
            if (PlacedDecor.Remove(d)) { _blockedDirty = true; InvalidateDerived(); OnLayoutChanged?.Invoke(); }
        }

        /// <summary>Total reputation rating from placed decor (the visible prettiness of the store).</summary>
        public int DecorRating
        {
            get
            {
                int sum = 0;
                foreach (var d in PlacedDecor) { var def = DecorDefOf(d.DecorId); if (def != null) sum += def.repValue; }
                return Math.Min(15, sum);
            }
        }

        /// <summary>True when a placed floor decoration stands near the till and calms the line.</summary>
        public bool QueueCalm
        {
            get
            {
                if (!RegisterPlaced) return false; // RB-2.8.1: no till, no queue to calm
                var reg = CheckoutPos;
                foreach (var d in PlacedDecor)
                {
                    if (d.Wall) continue;
                    var c = new Vec2(LayoutGrid.CentreX(d.GridX), LayoutGrid.CentreZ(d.GridZ));
                    if (Vec2.Distance(c, reg) <= 2.6f) return true;
                }
                return false;
            }
        }

        /// <summary>Move ready warehouse goods onto this shelf. Free at transfer time — the
        /// invoice was paid when the batch was ordered. Returns units moved.</summary>
        int TransferFromWarehouse(Shelf shelf)
        {
            if (shelf == null || !shelf.Placed || shelf.Product == null) return 0;
            int n = Warehouse.Take(shelf.Product.id, shelf.MaxStock - shelf.Stock, out double cost);
            if (n > 0) { shelf.AddStock(n, cost); OnRestock?.Invoke(shelf, n, 0); }
            return n;
        }

        public bool WarehouseCanRefill => Shelves.Any(sh => sh.Placed && sh.Product != null && sh.Stock < sh.MaxStock && Warehouse.Ready(sh.Product.id) > 0);

        /// <summary>Invoice for one warehouse batch of this product at the current supplier setting.</summary>
        public SupplierQuotes.Quote WarehouseOrderQuote(ProductDef product)
        {
            if (product == null || Warehouse.Free < WarehouseState.BatchSize || !Shelves.Any(sh => sh.Product == product)) return new SupplierQuotes.Quote();
            return SupplierQuotes.Best(RoundMoney(product.unitCost * WarehouseState.BatchSize), WarehouseState.BatchSize, CompareSuppliers);
        }

        /// <summary>RB-W2: buy the next warehouse tier. A MANUAL purchase, like upgrades
        /// and campaigns: it is never blocked by the reserve or unpaid bills (it warns
        /// via OnSpendWarning when it dips into committed cash, see WarnIfBreach) — the
        /// only refusal is the top tier or not actually having the money.</summary>
        public bool TryUpgradeWarehouse()
        {
            double cost = Warehouse.NextTierCost;
            if (cost <= 0 || Cash < cost) return false;
            double before = Cash;
            Cash = RoundMoney(Cash - cost);
            WarnIfBreach(before, cost);
            Warehouse.Level++;
            ClearStockroomGround(); // the room grew: its blocked footprint, and anything in its way
            OnLayoutChanged?.Invoke();
            return true;
        }

        /// <summary>Prepay a 12-unit warehouse batch. Advance orders are discretionary, so —
        /// like every automatic spend — they respect the reserve and unpaid bills.</summary>
        public bool TryOrderWarehouse(ProductDef product)
        {
            var quote = WarehouseOrderQuote(product);
            if (quote.Units == 0 || quote.Total <= 0 || quote.Total > AutoSpendableCash || !Warehouse.AddOrder(product.id, quote, Tier >= 8 ? LogisticsDeliveryMult : 1f)) return false;
            Cash = RoundMoney(Cash - quote.Total);
            Operations.RecordPurchase(quote.Total);
            return true;
        }

        /// <summary>Refill one shelf with as many units as the budget allows. Returns units added.
        /// Ready warehouse goods move first. Automatic refills (stockers, branch managers) may
        /// only spend <see cref="AutoSpendableCash"/>; a manual refill may spend any cash but
        /// warns when it dips into the reserve/bills cushion. With supplier comparison off the
        /// invoice is exactly the pre-U04 list-price math.</summary>
        public int RestockShelf(Shelf s) => RestockShelf(s, false);

        /// <summary>RB-2.7 (#20): why a restock did what it did. The old int-only API
        /// made every failure look identical (a dead tap); this outcome is what the
        /// UI surfaces to the player.</summary>
        public enum RestockOutcome
        {
            Restocked,          // at least one unit was added (warehouse transfer and/or purchase)
            NotPlaced,          // RB-2.7.1: the fixture is still in the tray — Mark's ruling (2026-12-21): a shelf must be placed first
            NoProductAssigned,  // the fixture has no goods chosen yet
            ShelfAlreadyFull,   // nothing missing — the shelf is at capacity
            NoGoodsAvailable,   // warehouse holds none ready and the budget buys none
        }

        /// <summary>RB-2.7 (#20): the full result of a restock attempt — units added
        /// and, when nothing (or only part) could be added, a player-readable reason.</summary>
        public struct RestockResult
        {
            public int Units;
            public RestockOutcome Outcome;
            public string Reason; // null on a full success
            public bool Success => Units > 0;
        }

        /// <summary>RB-2.7 (#20): restock with a reason. Distinguishes no product
        /// assigned, shelf already full, and warehouse-empty-and-can't-afford from a
        /// success of N units. The int <see cref="RestockShelf(Shelf)"/> API delegates
        /// here, so existing callers and tests are untouched. A manual restock is
        /// NEVER gated on the store being open: the FTUE requires a stocked fixture
        /// BEFORE the first opening (see OpenBlockReason), so restocking in
        /// Layout/Build mode — doors closed — must work, and does.</summary>
        public RestockResult TryRestockShelf(Shelf s, out string reason)
        {
            var result = RestockShelfDetailed(s, false);
            reason = result.Reason;
            return result;
        }

        int RestockShelf(Shelf s, bool automatic) => RestockShelfDetailed(s, automatic).Units;

        RestockResult RestockShelfDetailed(Shelf s, bool automatic)
        {
            // RB-2.7.1 — Mark's ruling on the #19 contradiction (2026-12-21):
            // "A shelf must be placed first — fix the sim to match the wording."
            // An unplaced (tray) fixture refuses here, at the one choke point
            // every restock entry point funnels through (STOCK sheet, picker /
            // tray buttons, build-mode tap, TryRestockAll's per-shelf fallback,
            // stockers, managers), so no caller can buy or transfer stock onto
            // a fixture that isn't on the floor. Nothing moves on this refusal:
            // no warehouse transfer, no purchase, no cash. The reason matches
            // HudLayout27.RestockReason's unplaced wording exactly. (The Baron
            // carry path already refuses unplaced shelves in BaronStockBox,
            // and TryRestockAll / RestockFromCompany already filter to placed
            // shelves — this closes the purchase fallback that remained.)
            // Check order mirrors RestockReason: unplaced → unassigned → full.
            if (s != null && !s.Placed)
                return new RestockResult { Units = 0, Outcome = RestockOutcome.NotPlaced, Reason = "Place the shelf on the floor first, then restock it" };
            if (s == null || s.Product == null)
                return new RestockResult { Units = 0, Outcome = RestockOutcome.NoProductAssigned, Reason = "Choose what this fixture stocks first — an unassigned fixture can't be restocked." };
            double before = Cash;
            int transferred = TransferFromWarehouse(s);
            int missing = s.MaxStock - s.Stock;
            if (missing <= 0)
                return transferred > 0
                    ? new RestockResult { Units = transferred, Outcome = RestockOutcome.Restocked }
                    : new RestockResult { Units = 0, Outcome = RestockOutcome.ShelfAlreadyFull, Reason = "The " + s.Product.name + " fixture is already full." };
            double budget = automatic ? AutoSpendableCash : Math.Max(0, RoundMoney(Cash));
            var quote = SupplierQuotes.Affordable(s.Product.unitCost, missing, budget, CompareSuppliers);
            if (quote.Units <= 0)
            {
                if (transferred > 0) return new RestockResult { Units = transferred, Outcome = RestockOutcome.Restocked, Reason = "Moved " + transferred + " from the warehouse — that's everything available for now." };
                // Nothing moved and nothing could be bought. (Unplaced fixtures
                // never reach here since RB-2.7.1 — they refuse as NotPlaced
                // above — so this is purely the warehouse/cash shortfall.)
                string reason = "No " + s.Product.name + " in the warehouse, and restocking costs $" + s.Product.unitCost + " a unit — not enough cash.";
                return new RestockResult { Units = 0, Outcome = RestockOutcome.NoGoodsAvailable, Reason = reason };
            }
            Cash = RoundMoney(Cash - quote.Total);
            s.AddStock(quote.Units, quote.Total);
            Operations.RecordPurchase(quote.Total);
            OnRestock?.Invoke(s, quote.Units, (int)Math.Round(quote.Total));
            if (!automatic) WarnIfBreach(before, quote.Total);
            return new RestockResult { Units = quote.Units + transferred, Outcome = RestockOutcome.Restocked };
        }

        /// <summary>Restock like a branch manager: warehouse first, then supplier orders
        /// inside the automatic budget. Never claims the flagship's emergency sample.</summary>
        internal bool RestockFromCompany()
        {
            bool changed = false;
            foreach (var s in Shelves.Where(x => x.Placed).OrderBy(x => x.Fill).ToList())
                if (RestockShelf(s, true) > 0) changed = true;
            return changed;
        }

        /// <summary>One-invoice quote for filling every placed shelf, at the current supplier setting.</summary>
        public SupplierQuotes.Quote FullRestockQuote()
        {
            int units = 0; double basis = 0;
            foreach (var x in Shelves)
                if (x.Placed && x.Product != null && x.Stock < x.MaxStock)
                { units += x.MaxStock - x.Stock; basis = RoundMoney(basis + (x.MaxStock - x.Stock) * x.Product.unitCost); }
            return SupplierQuotes.Best(basis, units, CompareSuppliers);
        }

        // ---------------------------------------------------------------- player actions
        /// <summary>Buy a SPECIFIC shelf type (the Build tray's catalog choice): any unbuilt slot.</summary>
        public bool TryAddShelfSlot(int slotIndex)
        {
            if (slotIndex < 0 || slotIndex >= E.shelfSlots.Count) return false;
            if (Shelves.Count >= MaxShelvesNow) return false;
            if (Shelves.Exists(x => x.SlotIndex == slotIndex)) return false;
            int cost = AddShelfCost;
            if (Cash < cost) return false;
            double before = Cash;
            Cash -= cost;
            WarnIfBreach(before, cost);
            var s = CreateShelf(slotIndex);
            s.Placed = false;
            _blockedDirty = true;
            OnShelfBuilt?.Invoke(s);
            AdvanceGoals();
            return true;
        }

        public bool TryAddShelf()
        {
            if (Shelves.Count >= MaxShelvesNow) return false;
            int cost = AddShelfCost;
            if (Cash < cost) return false;
            double before = Cash;
            Cash -= cost;
            WarnIfBreach(before, cost);
            var s = CreateShelf(Shelves.Count);
            s.Placed = false; // a new shelf arrives in the tray: the player places it (Layout mode)
            _blockedDirty = true;
            OnShelfBuilt?.Invoke(s);
            AdvanceGoals();
            return true;
        }

        /// <summary>
        /// Refills every shelf. If the player can't afford all of it, refills the emptiest shelves first
        /// with what they can afford, so the button is never a dead tap. Returns true if anything was added.
        /// </summary>
        public bool TryRestockAll()
        {
            double before = Cash;
            bool any = false;
            // Ready warehouse goods move first — they are already paid for.
            foreach (var shelf in Shelves.Where(x => x.Placed).OrderBy(x => x.Fill).ToList())
                if (TransferFromWarehouse(shelf) > 0) any = true;
            if (!Shelves.Any(x => x.Placed && x.Product != null && x.Stock < x.MaxStock)) return any;
            // A single supplier sample rescues a genuinely stalled store, not a normal short wallet.
            if (CanEmergencyRestock)
            {
                var sample = Shelves.Where(s => s.Placed && s.Product != null).OrderBy(s => s.Product.unitCost).First();
                sample.AddStock(1, 0);
                OnRestock?.Invoke(sample, 1, 0);
                return true;
            }
            // With supplier comparison on, a full restock is ONE invoice (freight is charged
            // once, not per shelf). The invoice is shared across shelves in proportion to
            // list cost, so the shelves' combined cost basis equals the invoice exactly.
            var full = FullRestockQuote();
            if (CompareSuppliers && full.Supplier != SupplierKind.Standard && full.Total > 0 && full.Total <= Cash)
            {
                var lines = Shelves.Where(x => x.Placed && x.Product != null && x.Stock < x.MaxStock)
                    .Select(x => (shelf: x, units: x.MaxStock - x.Stock, basis: RoundMoney((x.MaxStock - x.Stock) * x.Product.unitCost))).ToList();
                double basis = lines.Sum(x => x.basis), cumulative = 0, assigned = 0;
                Cash = RoundMoney(Cash - full.Total);
                Operations.RecordPurchase(full.Total);
                var allocations = new List<double>();
                foreach (var line in lines)
                {
                    cumulative += line.basis;
                    double through = RoundMoney(full.Total * cumulative / basis);
                    double allocated = RoundMoney(through - assigned);
                    line.shelf.AddStock(line.units, allocated);
                    allocations.Add(allocated);
                    assigned = through;
                }
                for (int i = 0; i < lines.Count; i++) OnRestock?.Invoke(lines[i].shelf, lines[i].units, (int)Math.Round(allocations[i]));
                WarnIfBreach(before, full.Total);
                return true;
            }
            _muteSpendWarning = true;
            foreach (var s in Shelves.Where(x => x.Placed).OrderBy(x => x.Fill).ToList())
                if (RestockShelf(s) > 0) any = true;
            _muteSpendWarning = false;
            if (any) WarnIfBreach(before, before - Cash);
            return any;
        }

        /// <summary>True when Restock All would add at least one unit (has empty space and enough cash for one unit).</summary>
        public bool CanEmergencyRestock => !WarehouseCanRefill && Shelves.Any(s => s.Placed && s.Product != null) && Customers.Count == 0 && OwnedIncomePerMin <= 0 &&
            Shelves.Where(s => s.Placed && s.Product != null).All(s => s.Stock == 0 && Cash < s.Product.unitCost);

        public bool CanRestockAny => WarehouseCanRefill || CanEmergencyRestock || Shelves.Any(s => s.Placed && s.Product != null && s.Stock < s.MaxStock && Cash >= s.Product.unitCost);

        public bool TryExpand()
        {
            if (Tier >= E.tiers.Count) return false;
            int cost = ExpandCost;
            if (Cash < cost) return false;
            double before = Cash;
            Cash -= cost;
            WarnIfBreach(before, cost);
            Tier++;
            RefreshGridFloor(); // RB-2.8 tiles + RB-2.8.2 parcels stack on the new tier's floor
            _blockedDirty = true;
            OnLayoutChanged?.Invoke();
            // Rank-up bonus (Baron Engine — Rank): cash + a free decoration for the tray,
            // paid once per rank ever reached.
            if (Tier > HighestRankBonused)
            {
                HighestRankBonused = Tier;
                int idx = Tier - 2;
                if (E.rankBonuses != null && idx >= 0 && idx < E.rankBonuses.Count)
                {
                    var b = E.rankBonuses[idx];
                    Cash += b.cash;
                    if (!string.IsNullOrEmpty(b.freeDecorId)) GrantDecor(b.freeDecorId);
                    OnRankUp?.Invoke(Tier, b.cash, b.freeDecorId);
                }
            }
            OnTierUp?.Invoke(Tier);
            AdvanceGoals();
            return true;
        }

        public bool TryBuyUpgrade(UpgradeId id)
        {
            if (UpgradeMaxed(id)) return false;
            int cost = UpgradeCost(id);
            if (Cash < cost) return false;
            double before = Cash;
            Cash -= cost;
            WarnIfBreach(before, cost);
            Upg[id]++;
            InvalidateDerived(); // Premium feeds the effective price in the cached demand/drift values
            if (id == UpgradeId.Stocker) AddStocker();
            SyncStaff(); // RB-W3: a new hire arrives on the roster at base quality
            OnUpgrade?.Invoke(id, Upg[id]);
            AdvanceGoals();
            return true;
        }

        /// <summary>The player taps the line: scans the front shopper and builds the combo.</summary>
        public bool ManualScan(Customer target = null)
        {
            if (!RegisterPlaced) return false; // RB-2.8.1: CheckoutBlockReason() says why, for the HUD toast
            var c = target ?? Queue.FirstOrDefault(q => q.Phase == CustomerPhase.Queued || q.Phase == CustomerPhase.Scanning);
            if (c == null || !Queue.Contains(c) || (c.Phase != CustomerPhase.Queued && c.Phase != CustomerPhase.Scanning)) return false;
            Checkout(c, true);
            return true;
        }

        // ---------------------------------------------------------------- customers
        /// <summary>Spawn one shopper right now (the tick's spawn timer calls this;
        /// public so tests and PlayMode proofs can drive spawns deterministically).</summary>
        public Customer SpawnShopperNow() => SpawnCustomer(false, byCar: true, capOverride: EffectiveCustomerCap); // parks if a bay is free, else walks in

        /// <summary>Spawn a thief right now, bypassing the rarity roll and the
        /// served-count gate (proofs/tests only — live spawns roll both).</summary>
        public Customer SpawnThiefNow() => SpawnCustomer(true);

        Customer SpawnCustomer() => SpawnCustomer(false);

        /// <summary>Spawn one party. byCar parties take a parking bay (the
        /// demand gate already checked one is free; direct test spawns take
        /// a bay if one is free and otherwise walk in). Party size, VIP and
        /// basket/cart are rolled here so every spawn path agrees.</summary>
        Customer SpawnCustomer(bool forceThief, bool byCar = false, int capOverride = -1)
        {
            if (Customers.Count >= (capOverride >= 0 ? capOverride : MaxCustomersNow)) return null;
            // RB-2.8.1: no placed register, no shoppers — they could pick
            // goods up and then have nowhere to pay. The prompt surface is
            // CheckoutBlockReason()/OpenBlockReason(), never a silent stall.
            if (!RegisterPlaced) return null;
            if (!Shelves.Any(s => s.Placed && s.Stock > 0)) return null;

            var door = Layout.DoorPos(TierDef);
            var c = new Customer
            {
                Id = ++_nextCustomerId,
                Position = new Vec2(door.x + ((float)_rng.Next() - 0.5f) * 0.8f, door.z),
                Phase = CustomerPhase.Walk,
                Patience = PatienceNow,
                PatienceFrac = 1,
                Look = (int)(_rng.Next() * 1_000_000),
            };

            // RB-W4: the thief roll comes first (a separate rare role, gated on the
            // store having traded — see ThiefEligible); everyone else draws an
            // archetype from the pinned weights.
            bool thief = forceThief || (ThiefEligible && _rng.Next() < ThiefChance);
            if (thief) c.IsThief = true;
            else c.Archetype = ArchetypeForRoll(_rng.Next());

            // Phase 3: arrival mode + party. A car party parks (bay held
            // until they leave); driver + passengers shop together, so a
            // bigger party plans a bigger basket and takes a cart.
            if (!c.IsThief && byCar)
            {
                int bay = AllocateBay();
                if (bay >= 0) { c.BayIndex = bay; c.ArrivedByCar = true; CarsParked++; }
            }
            if (!c.IsThief)
            {
                c.PartySize = c.Archetype == ShopperArchetype.Family
                    ? 2 + (_rng.Next() < 0.4 ? 1 : 0)
                    : _rng.Next() < (c.ArrivedByCar ? 0.22 : 0.12) ? 2 : 1;
                c.IsVip = _rng.Next() < DemandModel.VipChance(Rep);
                if (c.IsVip) c.PatienceMult = 1.3f;
            }

            // Shoppers only target fixtures that stock something — an unassigned
            // fixture is furniture, not a destination (2.1).
            var placed = Shelves.Where(s => s.Placed && s.Assigned).ToList();

            if (c.IsThief)
            {
                // A thief grabs 1–3 items from shelves that actually hold goods,
                // then flees — he never queues and never pays.
                c.ThiefState = ThiefState.Grabbing;
                c.SpeedMult = ThiefGrabSpeed;
                var stocked = placed.Where(s => s.Stock > 0).ToList();
                int grabs = Math.Min(stocked.Count, 1 + (int)(_rng.Next() * 3));
                c.BasketCap = grabs;
                var tpool = new List<Shelf>(stocked);
                for (int i = 0; i < grabs; i++)
                {
                    int k = (int)(_rng.Next() * tpool.Count);
                    if (k >= tpool.Count) k = tpool.Count - 1;
                    c.Targets.Add(tpool[k]);
                    tpool.RemoveAt(k);
                }
                c.Targets.Sort((a, b) => b.Position.z.CompareTo(a.Position.z));
                Customers.Add(c);
                OnCustomerSpawned?.Invoke(c);
                NextTarget(c);
                return c;
            }

            // RB-W4 archetype knobs (see the W4 block): speed/patience multipliers
            // and the basket cap. Regular keeps every pre-W4 default exactly.
            int cap = BasketCapacity;
            switch (c.Archetype)
            {
                case ShopperArchetype.Browser: c.SpeedMult = 0.8f; c.PatienceMult = 1.1f; cap = 1; break;
                case ShopperArchetype.Family: c.SpeedMult = 0.9f; c.PatienceMult = 1.3f; cap = BasketCapacity + 1; break;
                case ShopperArchetype.Hurried: c.SpeedMult = 1.35f; c.PatienceMult = 0.6f; cap = Math.Min(2, BasketCapacity); break;
                case ShopperArchetype.BigSpender: c.SpeedMult = 1.0f; c.PatienceMult = 1.2f; cap = BasketCapacity; break;
            }
            cap += (c.PartySize - 1) + (c.IsVip ? 2 : 0); // Phase 3: parties and VIPs shop bigger
            int maxItems = Math.Min(cap, placed.Count);
            c.BasketCap = maxItems;
            c.BasketKind = (maxItems >= 4 || c.PartySize >= 3) ? 1 : 0; // cart for the big shop, basket otherwise
            int count;
            if (c.Archetype == ShopperArchetype.Browser && !c.IsVip) count = 1;
            else if (c.Archetype == ShopperArchetype.BigSpender || c.IsVip) count = maxItems; // arrives knowing he wants the full basket
            else
            {
                count = 1;
                // Reputation fills baskets: a loved store gets bigger shops (Baron Engine —
                // Reputation); variety adds its own flat bonus on top (RB-U06 cross-shopping).
                double itemChance = BasketChance;
                while (count < maxItems && _rng.Next() < itemChance) count++;
            }
            var pool = new List<Shelf>(placed);
            bool crossShop = CrossShopBonus > 0;
            // RB-W4: a Big Spender's pull is shelf PRICE (premium departments first) —
            // computed once over the pool he is choosing from.
            double maxPrice = 1;
            if (c.Archetype == ShopperArchetype.BigSpender)
                foreach (var sh in pool) if (sh.Product != null) maxPrice = Math.Max(maxPrice, PriceOf(sh.Product));
            // RB-U06 (GPT G04): while cross-shopping, a stocked shelf from a department
            // the shopper has not picked yet weighs 1.5x — one-stop shoppers spread
            // across the store. An empty shelf gets no pull: nothing to buy there.
            double Weight(Shelf sh)
            {
                double w = DemandFactor(DeptIndexOfShelf(sh));
                if (c.Archetype == ShopperArchetype.BigSpender && sh.Product != null)
                    w *= 0.5 + PriceOf(sh.Product) / maxPrice; // premium pull: the priciest shelf weighs 1.5x the cheapest's floor
                if (!crossShop || c.Targets.Count == 0 || sh.Stock <= 0) return w;
                int dept = DeptIndexOfShelf(sh);
                foreach (var target in c.Targets)
                    if (DeptIndexOfShelf(target) == dept) return w;
                return w * 1.5;
            }
            for (int i = 0; i < count; i++)
            {
                // Shoppers gravitate to departments whose prices they like: pick weighted by demand.
                double total = 0;
                foreach (var sh in pool) total += Weight(sh);
                double roll = _rng.Next() * total;
                int k = pool.Count - 1;
                for (int j = 0; j < pool.Count; j++)
                {
                    roll -= Weight(pool[j]);
                    if (roll <= 0) { k = j; break; }
                }
                c.Targets.Add(pool[k]);
                pool.RemoveAt(k);
            }
            c.Targets.Sort((a, b) => b.Position.z.CompareTo(a.Position.z)); // front rows first
            foreach (var t in c.Targets) if (t.Product != null) c.ShoppingList.Add(t.Product.name);

            Customers.Add(c);
            OnCustomerSpawned?.Invoke(c);
            NextTarget(c);
            return c;
        }

        Vec2 ShelfStandPos(Shelf s, float jitter = 0.35f)
        {
            var p = StandPos(s);
            // Jitter along the shelf's facing axis so shoppers don't stack on one point.
            bool horiz = s.Rot % 2 == 0;
            float j = ((float)_rng.Next() * 2 - 1) * jitter;
            return horiz ? new Vec2(p.x + j, p.z) : new Vec2(p.x, p.z + j);
        }

        /// <summary>Route a customer somewhere. Returns false when BFS finds no
        /// path (RB-2.8.1: the fixture-ignoring corridor fallback is gone, so
        /// empty = unreachable) — the caller gives up gracefully per case
        /// instead of the empty route reading as instant arrival.</summary>
        bool SendTo(Customer c, Vec2 pos, CustomerNext next)
        {
            c.Route = Layout.Route(BlockedGrid(), c.Position, pos);
            c.Phase = CustomerPhase.Walk;
            c.Next = next;
            return c.Route.Count > 0;
        }

        void NextTarget(Customer c)
        {
            // RB-2.8.1: an unreachable shelf is skipped, not walked through —
            // try the rest of the list, then queue/leave/flee as usual.
            while (c.Targets.Count > 0)
            {
                c.Current = c.Targets[0];
                c.Targets.RemoveAt(0);
                if (SendTo(c, ShelfStandPos(c.Current), CustomerNext.Pick)) return;
            }
            if (c.IsThief) BeginFlee(c); // RB-W4: grabbed (or found nothing) — run for the door, never the till
            else if (c.Items > 0)
            {
                Queue.Add(c);
                if (!SendTo(c, Layout.QueueSlotPosFromCheckout(Queue.Count - 1), CustomerNext.Queue))
                    Walkout(c); // the till line is sealed off: give up like a patience walkout (loss + Rep booked)
            }
            else Leave(c);
        }

        void Leave(Customer c)
        {
            // RB-W1: every completed shopper visit passes through here (checkout, walkout
            // and no-purchase exits alike) — each one leaves a little mess behind.
            Cleanliness = Math.Max(0f, Cleanliness - MessPerVisit);
            MaybeMessFromVisit(c); // Phase 3: sometimes that mess is a visible one on the floor
            Queue.Remove(c);
            foreach (var job in CashierJobs) if (job.Customer == c) { job.Customer = null; job.T = 0; }
            // RB-2.8.1: no route to the door (layout sealed around them) —
            // despawn rather than stall in the store forever. Sale/loss
            // accounting already happened in Checkout/Walkout before Leave.
            if (!SendTo(c, Layout.DoorPos(TierDef), CustomerNext.Exit))
                DespawnCustomer(c);
        }

        static bool WalkStep(ref Vec2 pos, ref float heading, List<Vec2> route, float speed, float dt)
        {
            if (route.Count == 0) return true;
            var wp = route[0];
            var d = wp - pos;
            float dist = d.Length;
            float step = speed * dt;
            if (dist <= step)
            {
                pos = wp;
                route.RemoveAt(0);
                return route.Count == 0;
            }
            pos = pos + d * (step / dist);
            heading = (float)Math.Atan2(d.x, d.z);
            return false;
        }

        void UpdateCustomers(float dt)
        {
            for (int i = Customers.Count - 1; i >= 0; i--)
            {
                var c = Customers[i];
                switch (c.Phase)
                {
                    case CustomerPhase.Walk:
                        // RB-W4: the archetype's speed knob (and a thief's grab/flee pace) rides the one walk step.
                        if (WalkStep(ref c.Position, ref c.Heading, c.Route, E.walkSpeed * c.SpeedMult, dt))
                        {
                            if (c.Next == CustomerNext.Pick && (!c.Current.Placed || c.Current.Product == null)) NextTarget(c); // lifted, sold or emptied on the way
                            else if (c.Next == CustomerNext.Pick) { c.Phase = CustomerPhase.Pick; c.Timer = c.Current.Product.pickTime; }
                            else if (c.Next == CustomerNext.Scan) { c.Phase = CustomerPhase.Scanning; }
                            else if (c.Next == CustomerNext.Queue) { c.Phase = CustomerPhase.Queued; c.Patience = PatienceNow * c.PatienceMult; c.PatienceMax = c.Patience; c.Heading = (float)Math.PI / 2; }
                            else if (c.Next == CustomerNext.Exit)
                            {
                                // RB-W4: a fleeing thief meets the guards at the door
                                // (deterministic-at-exit model) before he can escape.
                                if (c.IsThief && c.ThiefState == ThiefState.Fleeing)
                                {
                                    if (!EvaluateGuardCatch(c)) ThiefEscapes(c);
                                    continue;
                                }
                                c.Phase = CustomerPhase.Gone;
                                Customers.RemoveAt(i);
                                OnCustomerLeft?.Invoke(c);
                                continue;
                            }
                        }
                        break;

                    case CustomerPhase.Pick:
                        if (c.Current != null)
                        {
                            var toShelf = c.Current.Position - c.Position;
                            if (toShelf.Length > 0.01f) c.Heading = (float)Math.Atan2(toShelf.x, toShelf.z);
                        }
                        c.Timer -= dt;
                        if (c.Timer <= 0)
                        {
                            var s = c.Current;
                            if (!s.Placed || s.Product == null) { NextTarget(c); break; } // shelf was lifted into the tray mid-visit
                            if (s.Stock > 0)
                            {
                                double beforeCost = c.BagCost;
                                c.BagCost = RoundMoney(c.BagCost + s.TakeOne());
                                c.Items++;
                                c.BagValue += PriceOf(s.Product);
                                // RB-W4: a thief's grab is remembered per shelf, so a catch can put it back.
                                c.Loot.Add((s, s.Product.id, RoundMoney(c.BagCost - beforeCost)));
                                OnItemPicked?.Invoke(c, s);
                                if (!c.IsThief) MaybeMessFromPick(s); // Phase 3: occasional spill/dropped goods
                            }
                            else
                            {
                                Rep = Math.Max(0, Rep - E.repLossEmptyShelf);
                                Stats.Soldouts++;
                                OnSoldOut?.Invoke(c, s);
                            }
                            NextTarget(c);
                        }
                        break;

                    case CustomerPhase.Queued:
                    case CustomerPhase.Scanning:
                        var slot = c.Phase == CustomerPhase.Scanning && c.TillIndex > 0 ? TillFront(c.TillIndex)
                            : Layout.QueueSlotPosFromCheckout(Queue.IndexOf(c));
                        float k = Math.Min(1, dt * 6);
                        c.Position = c.Position + (slot - c.Position) * k;
                        if (c.Phase == CustomerPhase.Queued)
                        {
                            // (guard: an Economy asset serialized before this field existed must not zero the drain)
                            float rushDrain = E.rush.patienceDrainMult > 0.01f ? E.rush.patienceDrainMult : 1f;
                            c.Patience -= dt * (Rushing ? rushDrain : 1f);
                            // RB-W4: the fraction is against THIS shopper's patience (archetype-bent), not the store average.
                            c.PatienceFrac = Math.Max(0, c.Patience / Math.Max(0.01f, c.PatienceMax > 0 ? c.PatienceMax : PatienceNow));
                            if (c.Patience <= 0) Walkout(c);
                        }
                        break;
                }
            }
        }

        void Walkout(Customer c)
        {
            Operations.RecordStockLoss(c.BagCost); // the goods in the bag leave unpaid
            c.Loot.Clear(); // Resolved goods must not be returned by a later save.
            Rep = Math.Max(0, Rep - E.repLossWalkout);
            Stats.Walkouts++;
            c.Angry = true;
            OnWalkout?.Invoke(c);
            Leave(c);
        }

        void Checkout(Customer c, bool manual)
        {
            int earned = c.BagValue;
            if (manual)
            {
                Combo = Math.Min(E.maxCombo, (float)Math.Round(Combo + E.comboGain, 2));
                ComboTimer = E.comboWindow;
                earned = (int)Math.Round(c.BagValue * Combo);
            }
            Cash += earned;
            Earned += earned;
            Operations.RecordSale(earned, c.BagCost);
            c.Loot.Clear(); // The customer owns these goods after checkout.
            Served++;
            if (c.IsVip) { VipServed++; Rep = Math.Min(100, Rep + 1f); } // a happy VIP tells the town
            Rep = Math.Min(100, Rep + E.repGainPerCheckout);
            OnSale?.Invoke(c, earned, manual);
            Leave(c);
            AdvanceGoals();
        }

        // ---------------------------------------------------------------- staff
        void UpdateCashiers(float dt)
        {
            if (!RegisterPlaced) return; // RB-2.8.1: cashiers scan at a register; without one there is no line to work
            while (CashierJobs.Count < Upg[UpgradeId.Cashier]) CashierJobs.Add(new CashierJob());
            SyncStaff();
            for (int i = 0; i < CashierJobs.Count; i++)
            {
                var job = CashierJobs[i];
                if (!IsOnDuty(StaffRole.Cashier, i)) continue;
                if (job.Customer == null)
                {
                    var c = Queue.FirstOrDefault(q => q.Phase == CustomerPhase.Queued);
                    if (c != null)
                    {
                        job.Customer = c; job.T = 0; c.TillIndex = i < TillCount ? i : 0;
                        // RB-2.8.1: an extra till the shopper cannot reach does
                        // not stall the line — scan them where they stand at
                        // the main till instead of walking through fixtures.
                        if (i > 0 && i < TillCount && SendTo(c, TillFront(i), CustomerNext.Scan)) { }
                        else { c.TillIndex = 0; c.Route.Clear(); c.Phase = CustomerPhase.Scanning; }
                    }
                }
                if (job.Customer != null)
                {
                    // RB-W3: this job's cashier scans at their own efficiency (job i is
                    // staffed by cashier i) — base quality reproduces ScanTime exactly.
                    if (job.Customer.Phase != CustomerPhase.Scanning) continue;
                    float st = ScanTime / StaffEfficiency(MemberOf(StaffRole.Cashier, i));
                    job.T += dt;
                    if (job.T >= st)
                    {
                        var c = job.Customer; job.Customer = null;
                        Checkout(c, false);
                        AwardRoleXp(StaffRole.Cashier, i, XpPerCheckout); // RB-W3: a completed checkout pays XP
                    }
                }
            }
        }

        internal void RebuildStocker() => AddStocker();

        void AddStocker()
        {
            var home = Layout.StockerHome;
            var a = new Stocker { Index = Stockers.Count, Position = new Vec2(home.x - Stockers.Count * 0.45f, home.z), Phase = StockerPhase.Idle };
            Stockers.Add(a);
            OnStockerHired?.Invoke(a);
        }

        void UpdateStockers(float dt)
        {
            var home = Layout.StockerHome;
            // RB-W1: cleaning duty — a stocker with no restock job (no placed, assigned
            // shelf below the refill threshold and unclaimed) and a store below the duty
            // threshold restores cleanliness instead of standing idle. Restocking always
            // wins: the moment any shelf needs stock, cleaning stops.
            CleaningStockers = 0;
            if (Cleanliness < CleanDutyBelow)
            {
                bool restockPending = Shelves.Any(s => s.Placed && s.Product != null && !s.Claimed && s.Fill < RefillThreshold);
                if (!restockPending)
                {
                    foreach (var a in Stockers)
                        if (a.Phase == StockerPhase.Idle && IsOnDuty(StaffRole.Stocker, a.Index))
                        {
                            CleaningStockers++;
                            // RB-W3: cleaning runs at the cleaning stocker's own efficiency.
                            float beforeClean = Cleanliness;
                            Cleanliness = Math.Min(100f, Cleanliness + CleanRatePerSec * StaffEfficiency(MemberOf(StaffRole.Stocker, a.Index)) * dt);
                            AbsorbPassiveCleaning(Cleanliness - beforeClean); // Phase 3 messes shrink too
                        }
                }
            }
            foreach (var a in Stockers)
            {
                if (!IsOnDuty(StaffRole.Stocker, a.Index)) continue;
                switch (a.Phase)
                {
                    case StockerPhase.Idle:
                        a.Wait -= dt;
                        if (a.Wait > 0) break;
                        // RB-2.8.1: candidates in priority order (Helper Glove
                        // first, then emptiest shelf); the first REACHABLE one
                        // is taken. An unreachable shelf is skipped — with the
                        // corridor fallback gone, an empty route must never
                        // read as "arrived" and restock from across the store.
                        var candidates = new List<Shelf>();
                        // RB-2.8 (#10): the Helper Glove's errand is served first.
                        if (GlovePriorityShelf != null && GlovePriorityShelf.Placed && GlovePriorityShelf.Product != null
                            && !GlovePriorityShelf.Claimed && GlovePriorityShelf.Fill < 1f
                            && Sandbox.HelperRestocksDept(DeptIndexOfShelf(GlovePriorityShelf)))
                            candidates.Add(GlovePriorityShelf);
                        foreach (var s in Shelves.OrderBy(s => s.Fill))
                            // RB-2.8 (#14 #11): stockers never touch a department the player reserved ("I do it").
                            if (s.Placed && s.Product != null && !s.Claimed && s.Fill < RefillThreshold
                                && Sandbox.HelperRestocksDept(DeptIndexOfShelf(s)) && !candidates.Contains(s))
                                candidates.Add(s);
                        Shelf need = null;
                        List<Vec2> needRoute = null;
                        foreach (var cand in candidates)
                        {
                            var route = Layout.Route(BlockedGrid(), a.Position, StandPos(cand));
                            if (route.Count == 0) continue; // sealed off: skip, try the next shelf
                            need = cand; needRoute = route; break;
                        }
                        if (need != null)
                        {
                            if (need == GlovePriorityShelf) GlovePriorityShelf = null;
                            need.Claimed = true; a.Shelf = need; a.CarryingBox = true;
                            a.Route = needRoute;
                            a.Phase = StockerPhase.Walk;
                        }
                        else
                        {
                            a.Wait = 0.5f;
                            if (Vec2.Distance(a.Position, home) > 0.6f && a.Route.Count == 0)
                            {
                                a.Route = Layout.Route(BlockedGrid(), a.Position, home);
                                // Home unreachable: stay idle where he stands
                                // (work is still picked up from Idle) instead
                                // of entering Home with an empty route.
                                if (a.Route.Count > 0) a.Phase = StockerPhase.Home;
                            }
                        }
                        break;

                    case StockerPhase.Walk:
                    case StockerPhase.Home:
                        // RB-W3: stockers walk at their own efficiency.
                        if (WalkStep(ref a.Position, ref a.Heading, a.Route, E.stockerSpeed * StaffEfficiency(MemberOf(StaffRole.Stocker, a.Index)), dt))
                        {
                            if (a.Phase == StockerPhase.Walk) { a.Phase = StockerPhase.Stock; a.Timer = E.stockerRestockTime / StaffEfficiency(MemberOf(StaffRole.Stocker, a.Index)); }
                            else { a.Phase = StockerPhase.Idle; a.Wait = 0.3f; }
                        }
                        break;

                    case StockerPhase.Stock:
                        a.Heading = (float)Math.PI;
                        a.Timer -= dt;
                        if (a.Timer <= 0)
                        {
                            int got = RestockShelf(a.Shelf, true); // stockers are automatic spending: reserve + bills are protected
                            if (got > 0) AwardRoleXp(StaffRole.Stocker, a.Index, XpPerRestock); // RB-W3: a completed restock pays XP
                            a.Shelf.Claimed = false; a.Shelf = null; a.CarryingBox = false;
                            a.Phase = StockerPhase.Idle; a.Wait = got > 0 ? 0 : 2.0f;
                        }
                        break;
                }
            }
        }

        // ---------------------------------------------------------------- goals
        public double GoalValue(GoalDef g)
        {
            switch (g.type)
            {
                case GoalType.Served: return Served;
                case GoalType.Combo: return Combo;
                case GoalType.Shelves: return Shelves.Count;
                case GoalType.Cashier: return Upg[UpgradeId.Cashier];
                case GoalType.Stocker: return Upg[UpgradeId.Stocker];
                case GoalType.Training: return Upg[UpgradeId.Training];
                case GoalType.Marketing: return Upg[UpgradeId.Marketing];
                case GoalType.Premium: return Upg[UpgradeId.Premium];
                case GoalType.Tier: return Tier;
                case GoalType.Rep: return Rep;
                case GoalType.Earned: return Earned;
                case GoalType.Branches: return BranchCount;
                case GoalType.Departments: return StockedDepartmentCount;
            }
            return 0;
        }

        public void AdvanceGoals()
        {
            while (!AllGoalsDone)
            {
                var g = CurrentGoal;
                if (GoalValue(g) < g.target - 1e-9) break;
                Cash += g.reward;
                GoalIdx++;
                Stats.GoalTimes.Add((GoalIdx, Stats.PlaySecs));
                OnGoalComplete?.Invoke(GoalIdx, g);
            }
        }

        // ---------------------------------------------------------------- rivals (Town)
        public bool RivalUnlocked(RivalDef r) => Tier >= r.unlockTier;
        public bool Owns(RivalDef r) => OwnedRivals.ContainsKey(r.id);
        public int RivalLevel(RivalDef r) =>
            OwnedRivals.TryGetValue(r.id, out var lv) ? lv : Math.Min(E.rivalMaxLevel, 1 + (int)Math.Floor(Stats.PlaySecs / E.rivalLevelSecs));
        public int BuyoutCost(RivalDef r) => (int)Math.Round(r.baseBuyout * Math.Pow(E.rivalBuyoutGrowth, RivalLevel(r) - 1));
        public int RivalIncomePerMin(RivalDef r) => r.incomePerMin * RivalLevel(r);
        public int OwnedIncomePerMin => E.rivals.Where(Owns).Sum(r => r.incomePerMin * OwnedRivals[r.id]);

        public bool TryBuyout(RivalDef r)
        {
            if (Owns(r) || !RivalUnlocked(r)) return false;
            int cost = BuyoutCost(r);
            if (Cash < cost) return false;
            double before = Cash;
            Cash -= cost;
            Operations.RecordAcquisition(cost);
            OwnedRivals[r.id] = RivalLevel(r);
            OnBuyout?.Invoke(r);
            WarnIfBreach(before, cost);
            return true;
        }

        void TickRivals(float dt)
        {
            int ipm = OwnedIncomePerMin;
            if (ipm <= 0) return;
            _rivalIncomeAcc += ipm / 60.0 * dt;
            if (_rivalIncomeAcc >= 1)
            {
                double w = Math.Floor(_rivalIncomeAcc);
                _rivalIncomeAcc -= w;
                Cash += w; Earned += w;
                Operations.RecordTownIncome(w);
            }
        }

        // ---------------------------------------------------------------- offline
        /// <summary>Profit per second the store makes with nobody tapping: limited by traffic, cashier throughput and margin.</summary>
        public double AutomatedProfitPerSec()
        {
            var placed = Shelves.Where(s => s.Placed && s.Product != null).ToList();
            SyncStaff();
            if (OnDutyCount(StaffRole.Cashier) == 0 || placed.Count == 0) return 0;
            if (placed.All(s => s.Stock == 0 && Cash < s.Product.unitCost)) return 0;
            double avgMargin = placed.Average(sh => PriceOf(sh.Product) - sh.Product.unitCost);
            // RB-U06: the offline estimate shares the live basket model (BasketCapacity /
            // BasketChance) — GPT G04's rule that the two never drift apart. This replaces
            // the raw multiItemChance geometric with the same Rep + variety chance the
            // store actually spawns with.
            int maxItems = Math.Min(BasketCapacity, Shelves.Count);
            double items = 1, p = 1;
            for (int k = 2; k <= maxItems; k++) { p *= BasketChance; items += p; }
            double custPerSec = Math.Min(1 / SpawnInterval, OnDutyCount(StaffRole.Cashier) * StaffEfficiency(StaffRole.Cashier) / ScanTime);
            return custPerSec * items * avgMargin;
        }

        /// <summary>
        /// Works out what the store and owned rivals earned while the app was closed. Does not add it:
        /// the view shows a Welcome Back card and calls Collect.
        /// </summary>
        public OfflineReport ComputeOffline(double secondsAway)
        {
            var rep = new OfflineReport();
            double secs = double.IsNaN(secondsAway) ? 0 : Math.Min(E.maxOfflineMins * 60, Math.Max(0, secondsAway));
            rep.Seconds = secs;
            if (secs <= 60) return rep;

            rep.RivalProfit = Math.Floor(OwnedIncomePerMin * (secs / 60) * E.offlineEfficiency); // Town businesses trade whether or not this store is open
            if (!StoreOpen) return rep;
            SyncStaff();
            rep.Expenses = Operations.Estimate(secs, Tier, OnDutyCount(StaffRole.Cashier), OnDutyCount(StaffRole.Stocker), ManagerOnDuty ? 1 : 0, OnDutyCount(StaffRole.Guard), OnDutyCount(StaffRole.Janitor), CashierBand, StockerBand, ManagerBand, GuardBand, JanitorBand);
            double profit = AutomatedProfitPerSec() * secs * E.offlineEfficiency;
            if (OnDutyCount(StaffRole.Stocker) == 0 && profit > 0)
            {
                // Nobody refills while you're away: the store can only earn the margin on what is on the shelves.
                double shelfMargin = Shelves.Where(s2 => s2.Placed && s2.Product != null).Sum(sh => (double)sh.Stock * Math.Max(0, PriceOf(sh.Product) - sh.Product.unitCost));
                rep.ShelfValueAtStart = shelfMargin;
                if (profit >= shelfMargin) { profit = shelfMargin; rep.ShelvesRanDry = true; }
                rep.EmptiesShelves = true;
            }
            rep.StoreProfit = Math.Floor(profit);
            rep.NoCashier = OnDutyCount(StaffRole.Cashier) == 0;
            return rep;
        }

        public void CollectOffline(OfflineReport r)
        {
            if (r == null || r.Collected) return;
            r.Collected = true;
            double stockBefore = Shelves.Sum(s => s.StockCost);
            double offlineSales = 0;
            if (r.EmptiesShelves)
            {
                // Without a stocker the store sells down its shelves while away: take stock off in
                // proportion to what was sold, so a short absence doesn't wipe every shelf.
                if (r.ShelvesRanDry || r.ShelfValueAtStart <= 0)
                {
                    foreach (var s in Shelves) if (s.Placed)
                    {
                        if (s.Product != null) offlineSales += s.Stock * PriceOf(s.Product);
                        s.Stock = 0; s.StockCost = 0;
                    }
                }
                else
                {
                    double soldFrac = Math.Min(1, r.StoreProfit / r.ShelfValueAtStart);
                    foreach (var s in Shelves) if (s.Placed)
                    {
                        int ns = Math.Max(0, (int)Math.Round(s.Stock * (1 - soldFrac)));
                        if (s.Product != null) offlineSales += (s.Stock - ns) * PriceOf(s.Product);
                        s.StockCost = Shelf.CostForUnits(s.StockCost, s.Stock, ns);
                        s.Stock = ns;
                    }
                }
            }
            double consumed = RoundMoney(stockBefore - Shelves.Sum(s => s.StockCost));
            if (r.EmptiesShelves) r.StoreProfit = RoundMoney(offlineSales - consumed);
            double replacement = 0;
            if (!r.EmptiesShelves && r.StoreProfit > 0)
            {
                var stocked = Shelves.Where(s => s.Placed && s.Product != null).ToList();
                double margin = stocked.Count == 0 ? 0 : stocked.Average(s => Math.Max(0, MarginOf(s.Product)));
                if (margin > 0) replacement = RoundMoney(r.StoreProfit / margin * stocked.Average(s => (double)s.Product.unitCost));
                Operations.RecordPurchase(replacement);
            }
            double sales = RoundMoney(r.StoreProfit + consumed + replacement);
            Cash = RoundMoney(Cash + r.StoreProfit + consumed + r.RivalProfit);
            Earned += sales + r.RivalProfit;
            if (sales > 0) Operations.RecordSale(sales, RoundMoney(consumed + replacement));
            if (r.RivalProfit > 0) Operations.RecordTownIncome(r.RivalProfit);
            Operations.Accrue(r.Expenses);
            double beforePayment = Cash;
            PayOperatingBills();
            r.BillsPaid = RoundMoney(beforePayment - Cash);
            r.UnpaidExpenses = Operations.Due;
            AdvanceGoals();
        }

        // ---------------------------------------------------------------- franchise
        public bool CanFranchise => Tier >= E.tiers.Count && AllGoalsDone && !Auctions.Any(a => !a.settled);

        /// <summary>Prestige reset: new store, +25% prices per franchise, keep owned rivals and settings.</summary>
        public StoreSimulation OpenFranchise()
        {
            if (!CanFranchise) return null;
            var next = NewGame(E, _rng);
            next.FtueStep = FtueTracker.DoneStep; // the tutorial never re-shows after a franchise
            next.CashierCoachShown = true;
            next.CameraCoachShown = true;
            next.Franchises = Franchises + 1;
            next.Cash = E.startingCash + E.franchise.cashBonus * next.Franchises;
            // RB-U04: the company's books, warehouse and supplier choice carry into the new
            // store — arrears are not forgiven by franchising (GPT finance ruling). When
            // branches exist, GameLoop additionally preserves the company cash (RB-U03).
            next.Operations = Operations;
            next.Warehouse = Warehouse;
            next.CompareSuppliers = CompareSuppliers;
            next.Auctions.AddRange(Auctions.ConvertAll(x => x.Copy()));
            next.ClaimedMilestones.AddRange(ClaimedMilestones);
            next.CompanyGrowthTitle = CompanyGrowthTitle;
            next.BaronOutfit = BaronOutfit;
            // RB-W3: the player's pay policy carries to the new store; the people do
            // not — a fresh roster is hired there, and no manager transfers.
            next.CashierBand = CashierBand; next.StockerBand = StockerBand; next.ManagerBand = ManagerBand;
            next.GuardBand = GuardBand; // RB-W4: the guard pay policy carries too; the guards themselves do not transfer
            next.JanitorBand = JanitorBand; // Phase 3: janitor pay policy carries; janitors do not
            next.RefillThreshold = RefillThreshold;
            foreach (var kv in OwnedRivals) next.OwnedRivals[kv.Key] = kv.Value;
            next.BranchCount = BranchCount; // the branches come along, so the branch goals must see them
            next.StoreName = StoreName;
            next.Sandbox.CopyPreferences(Sandbox);
            next.Stats.PlaySecs = Stats.PlaySecs;
            return next;
        }
    }

    public sealed class SimStats
    {
        public double PlaySecs;
        public int Walkouts;
        public int Soldouts;
        public int Rushes;
        public readonly List<(int goal, double secs)> GoalTimes = new List<(int, double)>();
    }

    public sealed class OfflineReport
    {
        public double Seconds;
        public OperatingLedger.Quote Expenses;
        public bool Collected;
        public double BillsPaid;
        public double StoreProfit;
        public double RivalProfit;
        public bool ShelvesRanDry;
        public bool EmptiesShelves;
        public bool NoCashier;
        public double ShelfValueAtStart; // margin value of the stock on shelves when you left
        public double Total => StoreProfit + RivalProfit;
        // RB-U03: branch settlement, filled in by Company.SettleOffline after the flagship's
        // own numbers above. Total stays the flagship figure; the HUD reports both.
        public double BranchCashChange;
        public int BranchStores;
        public double UnpaidExpenses;
        public bool CompanySettled;
    }
}
