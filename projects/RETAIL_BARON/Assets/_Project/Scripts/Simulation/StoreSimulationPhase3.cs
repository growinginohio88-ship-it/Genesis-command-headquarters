using System;
using System.Collections.Generic;
using System.Linq;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.8.2 Phase 3 — demand, parking/sign tiers, messes + janitor,
    /// department unlocks, milestones and delivery events. The pure curves
    /// live in Demand282.cs; this partial wires them to the live store.
    /// Save v5 additive throughout: tier fields already persisted (Phase 2
    /// hooks), messes/janitor/counters are new additive SaveData fields, and
    /// an existing save wakes up at the basic lot/sign with no janitor and
    /// no messes — exactly the store it was.
    /// </summary>
    public sealed partial class StoreSimulation
    {
        // ------------------------------------------------------------ demand
        /// <summary>Phase 4 lighting input, 0..1. 0.5 = today's fixed
        /// lighting (neutral). Buildable lighting will move this; the demand
        /// curve already reads it through DemandModel.LightingFactor.</summary>
        public float LightingLevel01
        {
            get => Math.Max(0f, Math.Min(1f, Sandbox.LightingLevel / 100f));
            set => Sandbox.LightingLevel = (int)Math.Round(Math.Max(0f, Math.Min(1f, value)) * 100f);
        }

        /// <summary>The sign tier the player has actually bought (0 = none,
        /// the sign follows Marketing visually). Demand pays for the bought
        /// sign only — Marketing's factor already pays for the auto sign.</summary>
        public int PurchasedSignTier => Sandbox.SignTier >= 1 ? Sandbox.SignTier - 1 : 0;

        public float SignDemandFactor => DemandModel.SignTierFactor(
            Math.Max(PurchasedSignTier, SignTierNow) == SignTierNow && PurchasedSignTier < SignTierNow
                ? 0 : PurchasedSignTier);

        /// <summary>Shelf fill across placed, assigned fixtures (0..1).</summary>
        public float StockFill01
        {
            get
            {
                int stock = 0, cap = 0;
                foreach (var s in Shelves)
                    if (s.Placed && s.Assigned) { stock += s.Stock; cap += s.MaxStock; }
                return cap == 0 ? 0f : Math.Max(0f, Math.Min(1f, stock / (float)cap));
            }
        }

        /// <summary>Every demand driver, named, for the HUD and tests. The
        /// spawn interval is TierDef.spawnInterval / Multiplier — one curve,
        /// no hidden terms.</summary>
        public struct DemandSnapshot
        {
            public float RepFactor, MarketingFactor, SignFactor, PriceFactor, StockFactor,
                VarietyFactor, CleanFactor, LightingFactor, DecorFactor, ParkingFactor,
                CampaignFactor, RushFactor, SandboxSignFactor, Multiplier;
            public float ExpectedPerMinute;
            public int Bays, BaysUsed, WalkInCap, WalkInsIn;
            public bool LotFull;
            public string BottleneckHint;
        }

        public int OccupiedBays => Customers.Count(c => c.BayIndex >= 0);
        public int WalkInsIn => Customers.Count(c => c.BayIndex < 0 && !c.IsThief);
        public int WalkInCapNow => DemandModel.WalkInCap(SectionsOwned);
        /// <summary>Concurrent parties the store can hold right now: car
        /// parties bounded by BOTH the tier cap and the bays (parking
        /// determines how many car customers there are), plus the walk-in
        /// baseline on top so a tiny lot is never a death spiral.</summary>
        public int EffectiveCustomerCap => Math.Min(MaxCustomersNow, ParkingBayCount) + WalkInCapNow;

        public DemandSnapshot DemandNow()
        {
            var d = new DemandSnapshot
            {
                RepFactor = RepMult,
                MarketingFactor = 1 + E.marketingStep * Upg[UpgradeId.Marketing],
                SignFactor = SignDemandFactor,
                PriceFactor = FootfallDemand,
                StockFactor = DemandModel.StockFactor(StockFill01),
                VarietyFactor = DemandModel.VarietyFactor(StockedDepartmentCount),
                CleanFactor = DemandModel.CleanlinessFactor(Cleanliness),
                LightingFactor = DemandModel.LightingFactor(LightingLevel01),
                DecorFactor = DemandModel.DecorFactor(DecorRating),
                ParkingFactor = DemandModel.ParkingPullFactor(Sandbox.ParkingTier),
                CampaignFactor = CampaignFootfallMult,
                RushFactor = Rushing ? E.rush.trafficMult : 1f,
                SandboxSignFactor = Sandbox.SignTrafficMult,
                Bays = ParkingBayCount,
                BaysUsed = OccupiedBays,
                WalkInCap = WalkInCapNow,
                WalkInsIn = WalkInsIn,
            };
            d.LotFull = d.BaysUsed >= d.Bays;
            d.Multiplier = d.RepFactor * d.MarketingFactor * d.SignFactor * d.PriceFactor
                * d.StockFactor * d.VarietyFactor * d.CleanFactor * d.LightingFactor
                * d.DecorFactor * d.ParkingFactor * d.CampaignFactor * d.RushFactor
                * d.SandboxSignFactor;
            d.ExpectedPerMinute = d.Multiplier <= 0 ? 0 : 60f / (TierDef.spawnInterval / d.Multiplier);
            d.BottleneckHint =
                d.LotFull && CarsTurnedAway > 0 ? "Parking is full — cars are turning away. Upgrade parking in Build."
                : d.LotFull ? "Parking is full — the next drivers will turn away."
                : Messes.Count >= 5 ? "Messes are piling up — tap one to clean it, or hire a janitor."
                : Cleanliness < 45f ? "The store is dirty — footfall is dropping. Clean up or hire a janitor."
                : StockFill01 < 0.3f && Shelves.Any(s => s.Placed && s.Assigned) ? "Shelves are nearly bare — restock to bring shoppers back."
                : Rep < 45f ? "Reputation is low — fewer shoppers make the trip."
                : LightingCoverage01 < 0.25f && Shelves.Count(s => s.Placed) >= 3
                    ? "The shop floor is dim — pendants in Build → Lights raise footfall and reputation."
                : PurchasedSignTier < 3 && SignTierNow < 2 ? "A grander sign would pull more drivers in."
                : "Footfall is healthy — parking, sign and stock are pulling together.";
            return d;
        }

        // Arrival counters (saved, additive): the demand model's evidence.
        public int CarsParked, CarsTurnedAway, WalkInsArrived, VipServed, DeliveriesArrived;
        /// <summary>A car reached the lot, found no bay (or a full store),
        /// and drove away. The view drives a car past the lot; the HUD
        /// counts it. Argument is a look seed for the car's colours.</summary>
        public event Action<int> OnCarTurnedAway;
        public event Action OnExteriorTierChanged;
        public event Action<int> OnDeliveryArrived; // units that just landed in the closet

        /// <summary>One arrival attempt from the demand timer. Decides car vs
        /// walk-in by the lot's pull, enforces the bay cap (full lot = the
        /// car visibly turns away, it does NOT become a walk-in) and the
        /// walk-in baseline cap. Returns the spawned party or null.</summary>
        public Customer AttemptArrival()
        {
            if (!StoreOpen) return null;
            bool byCar = _rng.Next() < DemandModel.CarShare(ParkingBayCount);
            if (byCar)
            {
                // Car parties: bays AND the tier cap (walk-ins inside don't
                // eat car slots — the cap counts car parties here).
                if (OccupiedBays >= ParkingBayCount || OccupiedBays >= MaxCustomersNow)
                {
                    CarsTurnedAway++;
                    OnCarTurnedAway?.Invoke((int)(_rng.Next() * 1000000));
                    return null;
                }
                return SpawnCustomer(false, byCar: true, capOverride: EffectiveCustomerCap);
            }
            if (WalkInsIn >= WalkInCapNow) return null;
            var c = SpawnCustomer(false, byCar: false, capOverride: EffectiveCustomerCap);
            if (c != null) WalkInsArrived++;
            return c;
        }

        int AllocateBay()
        {
            for (int i = 0; i < ParkingBayCount; i++)
                if (!Customers.Exists(c => c.BayIndex == i)) return i;
            return -1;
        }

        // ------------------------------------------------------------ parking / sign tiers
        public ParkingTierDef ParkingDefNow => ExteriorTiers.Parking[Sandbox.ParkingTier];
        public SignTierDef SignDefNow => ExteriorTiers.Sign[SignTierNow];

        public string ParkingBlockReason()
        {
            if (Sandbox.ParkingTier >= ExteriorHooks.MaxParkingTier) return "The Grand Baron Lot is already yours.";
            var next = ExteriorTiers.Parking[Sandbox.ParkingTier + 1];
            if (Cash < next.cost) return "Not enough cash for " + next.name + " ($" + next.cost + ").";
            return null;
        }

        public string ParkingPreview()
        {
            if (Sandbox.ParkingTier >= ExteriorHooks.MaxParkingTier)
                return ParkingDefNow.name + " — " + ParkingBayCount + " bays. The grandest lot on the street.";
            var next = ExteriorTiers.Parking[Sandbox.ParkingTier + 1];
            return next.name + " — $" + next.cost + " · bays " + ParkingBayCount + " → " + next.Bays
                + " · more drivers can park, fewer turn away. " + next.blurb;
        }

        public bool TryBuyParkingTier(out string reason)
        {
            reason = ParkingBlockReason();
            if (reason != null) return false;
            var next = ExteriorTiers.Parking[Sandbox.ParkingTier + 1];
            double before = Cash;
            Cash = RoundMoney(Cash - next.cost);
            WarnIfBreach(before, next.cost);
            Sandbox.ParkingTier++;
            OnExteriorTierChanged?.Invoke();
            CheckMilestones();
            return true;
        }

        public string SignBlockReason()
        {
            if (SignTierNow >= 3) return "The Grand Baron Marquee already crowns the store.";
            var next = ExteriorTiers.Sign[SignTierNow + 1];
            if (Cash < next.cost) return "Not enough cash for the " + next.name + " ($" + next.cost + ").";
            return null;
        }

        public string SignPreview()
        {
            if (SignTierNow >= 3) return SignDefNow.name + " — the grandest sign on the street.";
            var next = ExteriorTiers.Sign[SignTierNow + 1];
            return next.name + " — $" + next.cost + " · " + next.blurb;
        }

        public bool TryBuySignTier(out string reason)
        {
            reason = SignBlockReason();
            if (reason != null) return false;
            int next = SignTierNow + 1;
            var def = ExteriorTiers.Sign[next];
            double before = Cash;
            Cash = RoundMoney(Cash - def.cost);
            WarnIfBreach(before, def.cost);
            Sandbox.SignTier = next + 1; // explicit purchased tier (1..4 stored)
            OnExteriorTierChanged?.Invoke();
            CheckMilestones();
            return true;
        }

        // ------------------------------------------------------------ messes
        public readonly List<Mess> Messes = new List<Mess>();
        public int MessesCleaned;

        /// <summary>Total grime currently sitting on the shop floor from active messes.</summary>
        public float ActiveMessGrime
        {
            get
            {
                float sum = 0f;
                for (int i = 0; i < Messes.Count; i++) sum += Messes[i].grime;
                return sum;
            }
        }

        /// <summary>Effective cleanliness for HUD display: agrees with active floor messes
        /// so the Tidy pill never reads 100% while visible messes sit on the floor.</summary>
        public float EffectiveCleanliness => Math.Max(0f, Math.Min(Cleanliness, 100f - ActiveMessGrime));
        int _nextMessId;
        public const int MaxMesses = 14;
        public event Action<Mess> OnMessSpawned;
        public event Action<Mess> OnMessCleaned;

        /// <summary>Drop a visual mess on the floor. Never blocks a path,
        /// never spawns in the closet or outside the footprint.</summary>
        public Mess SpawnMess(Vec2 at, MessKind? kind = null)
        {
            if (Messes.Count >= MaxMesses) return null;
            var r = Footprint;
            float x = Math.Max(r.MinX + 0.6f, Math.Min(r.MaxX - 0.6f, at.x));
            float z = Math.Max(r.MinZ + 0.6f, Math.Min(r.MaxZ - 0.6f, at.z));
            if (WarehouseState.ClosetContains(Warehouse.Level, TierDef.floorSize, new Vec2(x, z))) return null;
            while (Messes.Exists(o => o.id == _nextMessId + 1)) _nextMessId++;
            var m = new Mess
            {
                id = ++_nextMessId,
                kind = (int)(kind ?? (MessKind)(int)(_rng.Next() * 4)),
                x = x, z = z,
                grime = 2.5f + (float)_rng.Next() * 2f,
                seed = (float)_rng.Next(),
            };
            Messes.Add(m);
            OnMessSpawned?.Invoke(m);
            return m;
        }

        /// <summary>Clean one mess (Baron tap or janitor): cleanliness back,
        /// counter up, feedback event. Returns grime restored.</summary>
        public float CleanMess(Mess m, bool active = true)
        {
            if (m == null || !Messes.Remove(m)) return 0f;
            Cleanliness = Math.Min(100f, Cleanliness + m.grime);
            if (active) MessesCleaned++;
            OnMessCleaned?.Invoke(m);
            if (active) CheckMilestones();
            return m.grime;
        }

        /// <summary>Passive cleaning (stockers/manager raising the scalar)
        /// shrinks the oldest messes by the same amount, so the floor the
        /// player sees agrees with the tidiness meter. No extra scalar
        /// change — the passive rate already paid it.</summary>
        public void AbsorbPassiveCleaning(float points)
        {
            while (points > 0.01f && Messes.Count > 0)
            {
                var m = Messes[0];
                float take = Math.Min(points, m.grime);
                m.grime -= take;
                points -= take;
                if (m.grime <= 0.05f) { Messes.RemoveAt(0); OnMessCleaned?.Invoke(m); }
            }
        }

        /// <summary>Shopping makes messes: a finished visit sometimes leaves
        /// one where the party stood; picking goods sometimes spills.</summary>
        internal void MaybeMessFromVisit(Customer c)
        {
            if (_rng.Next() < 0.38) SpawnMess(c.Position);
        }

        internal void MaybeMessFromPick(Shelf s)
        {
            if (_rng.Next() < 0.07) SpawnMess(StandPos(s));
        }

        // ------------------------------------------------------------ janitor
        public WageBand JanitorBand = WageBand.Fair;
        public int JanitorCount;
        public readonly List<Janitor> Janitors = new List<Janitor>();
        public const double JanitorHireCost = 180;
        public int MaxJanitors => Tier >= 6 ? 3 : 2;
        public bool CanHireJanitor => JanitorCount < MaxJanitors;
        public event Action<Janitor> OnJanitorHired;

        public bool TryHireJanitor(out string reason)
        {
            reason = null;
            if (!CanHireJanitor) { reason = "The janitor team is full — " + MaxJanitors + " on duty."; return false; }
            if (Cash < JanitorHireCost) { reason = "Not enough cash to hire a janitor ($" + (int)JanitorHireCost + ")."; return false; }
            double before = Cash;
            Cash = RoundMoney(Cash - JanitorHireCost);
            WarnIfBreach(before, JanitorHireCost);
            JanitorCount++;
            AddJanitorAgent();
            SyncStaff();
            OnJanitorHired?.Invoke(Janitors[Janitors.Count - 1]);
            CheckMilestones();
            return true;
        }

        internal void AddJanitorAgent()
        {
            var door = Layout.DoorPos(TierDef);
            Janitors.Add(new Janitor
            {
                Index = Janitors.Count,
                Position = new Vec2(door.x + 2.2f + Janitors.Count * 0.5f, Footprint.MaxZ - 1.2f),
                Phase = JanitorPhase.Idle,
            });
        }

        Vec2 JanitorPatrolPoint(Janitor j)
        {
            var r = Footprint;
            var door = Layout.DoorPos(TierDef);
            switch ((j.PatrolStep + j.Index) % 4)
            {
                case 0: return new Vec2(door.x + 1.5f, r.MaxZ - 1.4f);
                case 1: return new Vec2(r.CentreX, r.CentreZ);
                case 2: return new Vec2(CheckoutPos.x + 1.8f, CheckoutPos.z + 1.2f);
                default: return new Vec2(r.MinX + 1.6f, r.MinZ + 1.8f);
            }
        }

        void TickJanitors(float dt)
        {
            foreach (var j in Janitors)
            {
                if (!IsOnDuty(StaffRole.Janitor, j.Index)) continue;
                float eff = StaffEfficiency(MemberOf(StaffRole.Janitor, j.Index));
                switch (j.Phase)
                {
                    case JanitorPhase.Idle:
                        j.Wait -= dt;
                        if (j.Wait > 0) break;
                        Mess best = null; float bestD = float.MaxValue;
                        foreach (var m in Messes)
                        {
                            if (Janitors.Exists(o => o != j && o.Target == m)) continue;
                            float d = Vec2.Distance(j.Position, m.Position);
                            if (d < bestD) { bestD = d; best = m; }
                        }
                        if (best != null)
                        {
                            j.Target = best;
                            j.Route = Layout.Route(BlockedGrid(), j.Position, best.Position);
                            if (j.Route.Count == 0 && bestD > 1.3f) { j.Target = null; j.Wait = 1f; break; }
                            j.Phase = j.Route.Count == 0 ? JanitorPhase.Clean : JanitorPhase.Walk;
                            if (j.Phase == JanitorPhase.Clean) j.Timer = 2.4f / eff;
                        }
                        else
                        {
                            j.PatrolStep++;
                            var wp = JanitorPatrolPoint(j);
                            j.Route = Layout.Route(BlockedGrid(), j.Position, wp);
                            if (j.Route.Count > 0) j.Phase = JanitorPhase.Walk;
                            else j.Wait = 2f;
                        }
                        break;
                    case JanitorPhase.Walk:
                        if (j.Target != null && !Messes.Contains(j.Target))
                        { j.Target = null; j.Route.Clear(); j.Phase = JanitorPhase.Idle; break; }
                        if (WalkStep(ref j.Position, ref j.Heading, j.Route, 2.2f * eff, dt))
                        {
                            if (j.Target != null) { j.Phase = JanitorPhase.Clean; j.Timer = 2.4f / eff; }
                            else { j.Phase = JanitorPhase.Idle; j.Wait = 1.5f; }
                        }
                        break;
                    case JanitorPhase.Clean:
                        if (j.Target == null || !Messes.Contains(j.Target))
                        { j.Target = null; j.Phase = JanitorPhase.Idle; break; }
                        var toMess = j.Target.Position - j.Position;
                        if (toMess.Length > 0.05f) j.Heading = (float)Math.Atan2(toMess.x, toMess.z);
                        j.Timer -= dt;
                        if (j.Timer <= 0)
                        {
                            CleanMess(j.Target);
                            AwardRoleXp(StaffRole.Janitor, j.Index, 1f);
                            j.Target = null;
                            j.Phase = JanitorPhase.Idle;
                            j.Wait = 0.2f;
                        }
                        break;
                }
            }
        }

        // ------------------------------------------------------------ department unlocks
        /// <summary>A department is open when the store's rank reaches it OR
        /// an expansion parcel opens it early (Supermarket-Tycoon logic in
        /// Baron terms: new floor, new department). Plainly named in every
        /// locked reason, never a silent stall.</summary>
        public bool DepartmentUnlocked(int deptIdx)
        {
            if (deptIdx < 0 || deptIdx >= E.departments.Count) return false;
            var d = E.departments[deptIdx];
            if (d.tier <= Tier) return true;
            switch (d.name)
            {
                case "Bakery": return SectionsOwned >= 1;
                case "Pantry & Drinks": return SectionsOwned >= 1;
                case "Frozen Foods": return SectionOwned(SectionId.WestNook);
                case "Electronics": return SectionOwned(SectionId.EastWing);
                case "Garden": return SectionOwned(SectionId.BackHall);
                default: return false;
            }
        }

        public string DepartmentUnlockHint(int deptIdx)
        {
            if (deptIdx < 0 || deptIdx >= E.departments.Count) return "";
            var d = E.departments[deptIdx];
            string early = d.name switch
            {
                "Bakery" => " or buy any expansion parcel",
                "Pantry & Drinks" => " or buy any expansion parcel",
                "Frozen Foods" => " or buy the West Nook parcel",
                "Electronics" => " or buy the East Wing parcel",
                "Garden" => " or buy the Back Hall parcel",
                _ => "",
            };
            return d.name + " opens at Tier " + d.tier + early + ".";
        }

        /// <summary>Stocked department-fixture count for the milestone:
        /// a placed bakery counter / drinks vending machine holding goods.</summary>
        public int DepartmentFixtureStocked =>
            Shelves.Count(s => s.Placed && s.Stock > 0 &&
                (s.Fixture == FixtureKind.BakeryCounter || s.Fixture == FixtureKind.DrinksVending));

        // ------------------------------------------------------------ milestones
        public int MilestonesClaimedMask;
        public event Action<MilestoneDef> OnMilestone;
        float _milestoneClock;

        public double MilestoneValue(int i) => Phase3Milestones.Defs[i].id switch
        {
            "park25" => CarsParked,
            "parking1" => Sandbox.ParkingTier,
            "sign1" => PurchasedSignTier,
            "clean10" => MessesCleaned,
            "janitor1" => JanitorCount,
            "deptfix" => DepartmentFixtureStocked,
            "vip1" => VipServed,
            "grandlot" => (Sandbox.ParkingTier >= 3 || PurchasedSignTier >= 3) ? 1 : 0,
            _ => 0,
        };

        public bool MilestoneClaimed(int i) => (MilestonesClaimedMask & (1 << i)) != 0;

        public void CheckMilestones()
        {
            for (int i = 0; i < Phase3Milestones.Defs.Length; i++)
            {
                if (MilestoneClaimed(i)) continue;
                var def = Phase3Milestones.Defs[i];
                if (MilestoneValue(i) < def.target) continue;
                MilestonesClaimedMask |= 1 << i;
                Cash = RoundMoney(Cash + def.reward);
                OnMilestone?.Invoke(def);
            }
        }

        void TickPhase3(float dt)
        {
            if (StoreOpen) TickJanitors(dt);
            _milestoneClock -= dt;
            if (_milestoneClock <= 0) { _milestoneClock = 0.5f; CheckMilestones(); }
        }

        // ------------------------------------------------------------ staff names
        static readonly string[] StaffNames =
        {
            "Ada", "Bruno", "Cleo", "Dante", "Esme", "Felix",
            "Greta", "Hugo", "Ines", "Jules", "Kira", "Leon",
            "Mabel", "Nils", "Opal", "Percy", "Rosa", "Silas",
        };

        /// <summary>Every staff member has a name (tags + roster). Generated
        /// deterministically by role + slot when a save predates names.</summary>
        internal void EnsureStaffNames()
        {
            var counts = new Dictionary<StaffRole, int>();
            foreach (var m in Staff)
            {
                counts.TryGetValue(m.Role, out int idx);
                counts[m.Role] = idx + 1;
                if (string.IsNullOrEmpty(m.name))
                    m.name = StaffNames[((int)m.Role * 5 + idx * 3) % StaffNames.Length];
            }
        }

        public string StaffDisplayName(StaffMember m) =>
            m == null ? "" : (string.IsNullOrEmpty(m.name) ? m.Role.ToString() : m.name);
    }
}
