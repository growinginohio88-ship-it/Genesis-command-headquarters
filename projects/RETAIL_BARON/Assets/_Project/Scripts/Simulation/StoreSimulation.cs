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
    public sealed class StoreSimulation
    {
        public readonly Economy E;
        public readonly StoreLayout Layout;
        readonly IRandom _rng;

        // ---- State ----
        public double Cash;
        public float Rep;
        public int Served;
        public double Earned;
        public int Tier = 1;           // 1-based like the prototype
        public int GoalIdx;
        public float Combo = 1f;
        public float ComboTimer;
        public int Franchises;
        public float RushT;
        public float RushNext;
        public float RefillThreshold;  // player setting: stockers refill below this fill level
        public double Time;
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
        public event Action<int> OnTierUp;                        // new tier
        public event Action<UpgradeId, int> OnUpgrade;            // id, new level
        public event Action<int, GoalDef> OnGoalComplete;         // goals completed so far, goal
        public event Action OnRushStart;
        public event Action OnRushEnd;
        public event Action<RivalDef> OnBuyout;
        public event Action<Customer> OnCustomerSpawned;
        public event Action<Customer> OnCustomerLeft;
        public event Action<Stocker> OnStockerHired;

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
        }

        /// <summary>A new game: two starter shelves, like the prototype.</summary>
        public static StoreSimulation NewGame(Economy e, IRandom rng = null)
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
        public int MaxShelvesNow => Math.Min(TierDef.maxShelves, E.shelfSlots.Count);

        public int UpgradeCost(UpgradeId id)
        {
            var u = E.Upgrade(id);
            return (int)Math.Round(u.baseCost * Math.Pow(u.growth, Upg[id]));
        }
        public bool UpgradeMaxed(UpgradeId id) => Upg[id] >= E.Upgrade(id).max;
        public int AddShelfCost => (int)Math.Round(E.baseAddShelfCost * Math.Pow(E.addShelfGrowth, Math.Max(0, Shelves.Count - 2)));
        public int ExpandCost => Tier < E.tiers.Count ? E.tiers[Tier].expandCost : int.MaxValue;
        public int RestockCostAll => Shelves.Sum(s => (s.MaxStock - s.Stock) * s.Product.unitCost);

        public int PriceOf(ProductDef p) =>
            (int)Math.Round(p.sellPrice * (1 + E.premiumStep * Upg[UpgradeId.Premium]) * (1 + E.franchise.priceBonus * Franchises));

        public float PatienceNow => Math.Max(E.minPatience, E.queuePatience - (Tier - 1) * E.patienceTierStep);
        public int MaxCustomersNow => TierDef.maxCustomers + (Rushing ? E.rush.extraCustomers : 0);
        public float ScanTime => E.cashierScanTime / (1 + E.trainingSpeedStep * Upg[UpgradeId.Training]);
        float RepMult => E.repTrafficFloor + (1 - E.repTrafficFloor) * (Rep / 100f);
        public float SpawnInterval =>
            TierDef.spawnInterval / ((1 + E.marketingStep * Upg[UpgradeId.Marketing]) * RepMult * (Rushing ? E.rush.trafficMult : 1));

        // ---------------------------------------------------------------- main loop
        public void Tick(float dt)
        {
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
                    RushNext -= dt;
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
                SpawnCustomer();
                _spawnTimer = SpawnInterval * (0.75f + (float)_rng.Next() * 0.5f);
            }

            UpdateCashiers(dt);
            UpdateStockers(dt);
            UpdateCustomers(dt);
            TickRivals(dt);

            if (!AllGoalsDone && CurrentGoal.type == GoalType.Rep) AdvanceGoals();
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
                MaxStock = slot.cap,
                Stock = stock ?? slot.cap,
                Position = Layout.ShelfPos(slot),
            };
            s.Stock = Math.Max(0, Math.Min(s.MaxStock, s.Stock));
            Shelves.Add(s);
            return s;
        }

        /// <summary>Refill one shelf with as many units as the player can afford. Returns units added.</summary>
        public int RestockShelf(Shelf s)
        {
            int missing = s.MaxStock - s.Stock;
            if (missing <= 0) return 0;
            int units = (int)Math.Min(missing, Math.Floor(Cash / s.Product.unitCost));
            if (units <= 0) return 0;
            int cost = units * s.Product.unitCost;
            Cash -= cost;
            s.Stock += units;
            OnRestock?.Invoke(s, units, cost);
            return units;
        }

        // ---------------------------------------------------------------- player actions
        public bool TryAddShelf()
        {
            if (Shelves.Count >= MaxShelvesNow) return false;
            int cost = AddShelfCost;
            if (Cash < cost) return false;
            Cash -= cost;
            var s = CreateShelf(Shelves.Count);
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
            if (RestockCostAll <= 0) return false;
            // A single supplier sample rescues a genuinely stalled store, not a normal short wallet.
            if (CanEmergencyRestock)
            {
                var sample = Shelves.OrderBy(s => s.Product.unitCost).First();
                sample.Stock = 1;
                OnRestock?.Invoke(sample, 1, 0);
                return true;
            }
            bool any = false;
            foreach (var s in Shelves.OrderBy(x => x.Fill).ToList())
                if (RestockShelf(s) > 0) any = true;
            return any;
        }

        /// <summary>True when Restock All would add at least one unit (has empty space and enough cash for one unit).</summary>
        public bool CanEmergencyRestock => Shelves.Count > 0 && Customers.Count == 0 && OwnedIncomePerMin <= 0 &&
            Shelves.All(s => s.Stock == 0 && Cash < s.Product.unitCost);

        public bool CanRestockAny => CanEmergencyRestock || Shelves.Any(s => s.Stock < s.MaxStock && Cash >= s.Product.unitCost);

        public bool TryExpand()
        {
            if (Tier >= E.tiers.Count) return false;
            int cost = ExpandCost;
            if (Cash < cost) return false;
            Cash -= cost;
            Tier++;
            OnTierUp?.Invoke(Tier);
            AdvanceGoals();
            return true;
        }

        public bool TryBuyUpgrade(UpgradeId id)
        {
            if (UpgradeMaxed(id)) return false;
            int cost = UpgradeCost(id);
            if (Cash < cost) return false;
            Cash -= cost;
            Upg[id]++;
            if (id == UpgradeId.Stocker) AddStocker();
            OnUpgrade?.Invoke(id, Upg[id]);
            AdvanceGoals();
            return true;
        }

        /// <summary>The player taps the line: scans the front shopper and builds the combo.</summary>
        public bool ManualScan(Customer target = null)
        {
            var c = target ?? Queue.FirstOrDefault(q => q.Phase == CustomerPhase.Queued || q.Phase == CustomerPhase.Scanning);
            if (c == null || !Queue.Contains(c) || (c.Phase != CustomerPhase.Queued && c.Phase != CustomerPhase.Scanning)) return false;
            Checkout(c, true);
            return true;
        }

        // ---------------------------------------------------------------- customers
        void SpawnCustomer()
        {
            if (Customers.Count >= MaxCustomersNow) return;
            if (!Shelves.Any(s => s.Stock > 0)) return;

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

            int maxItems = Math.Min(E.maxItemsPerCustomer[Tier - 1], Shelves.Count);
            int count = 1;
            while (count < maxItems && _rng.Next() < E.multiItemChance) count++;
            var pool = new List<Shelf>(Shelves);
            for (int i = 0; i < count; i++)
            {
                int k = (int)(_rng.Next() * pool.Count);
                c.Targets.Add(pool[k]);
                pool.RemoveAt(k);
            }
            c.Targets.Sort((a, b) => b.Position.z.CompareTo(a.Position.z)); // front rows first

            Customers.Add(c);
            OnCustomerSpawned?.Invoke(c);
            NextTarget(c);
        }

        Vec2 ShelfStandPos(Shelf s, float jitter = 0.35f) =>
            new Vec2(s.Position.x + ((float)_rng.Next() * 2 - 1) * jitter, Layout.CorridorZ(s.Row));

        void SendTo(Customer c, Vec2 pos, CustomerNext next)
        {
            c.Route = StoreLayout.BuildRoute(c.Position, pos);
            c.Phase = CustomerPhase.Walk;
            c.Next = next;
        }

        void NextTarget(Customer c)
        {
            if (c.Targets.Count > 0)
            {
                c.Current = c.Targets[0];
                c.Targets.RemoveAt(0);
                SendTo(c, ShelfStandPos(c.Current), CustomerNext.Pick);
            }
            else if (c.Items > 0)
            {
                Queue.Add(c);
                SendTo(c, StoreLayout.QueueSlotPos(Queue.Count - 1), CustomerNext.Queue);
            }
            else Leave(c);
        }

        void Leave(Customer c)
        {
            Queue.Remove(c);
            foreach (var job in CashierJobs) if (job.Customer == c) { job.Customer = null; job.T = 0; }
            SendTo(c, Layout.DoorPos(TierDef), CustomerNext.Exit);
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
                        if (WalkStep(ref c.Position, ref c.Heading, c.Route, E.walkSpeed, dt))
                        {
                            if (c.Next == CustomerNext.Pick) { c.Phase = CustomerPhase.Pick; c.Timer = c.Current.Product.pickTime; }
                            else if (c.Next == CustomerNext.Queue) { c.Phase = CustomerPhase.Queued; c.Patience = PatienceNow; c.Heading = (float)Math.PI / 2; }
                            else if (c.Next == CustomerNext.Exit)
                            {
                                c.Phase = CustomerPhase.Gone;
                                Customers.RemoveAt(i);
                                OnCustomerLeft?.Invoke(c);
                                continue;
                            }
                        }
                        break;

                    case CustomerPhase.Pick:
                        c.Heading = (float)Math.PI;
                        c.Timer -= dt;
                        if (c.Timer <= 0)
                        {
                            var s = c.Current;
                            if (s.Stock > 0)
                            {
                                s.Stock--;
                                c.Items++;
                                c.BagValue += PriceOf(s.Product);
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
                        var slot = StoreLayout.QueueSlotPos(Queue.IndexOf(c));
                        float k = Math.Min(1, dt * 6);
                        c.Position = c.Position + (slot - c.Position) * k;
                        if (c.Phase == CustomerPhase.Queued)
                        {
                            c.Patience -= dt;
                            c.PatienceFrac = Math.Max(0, c.Patience / PatienceNow);
                            if (c.Patience <= 0) Walkout(c);
                        }
                        break;
                }
            }
        }

        void Walkout(Customer c)
        {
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
            Served++;
            Rep = Math.Min(100, Rep + E.repGainPerCheckout);
            OnSale?.Invoke(c, earned, manual);
            Leave(c);
            AdvanceGoals();
        }

        // ---------------------------------------------------------------- staff
        void UpdateCashiers(float dt)
        {
            while (CashierJobs.Count < Upg[UpgradeId.Cashier]) CashierJobs.Add(new CashierJob());
            float st = ScanTime;
            foreach (var job in CashierJobs)
            {
                if (job.Customer == null)
                {
                    var c = Queue.FirstOrDefault(q => q.Phase == CustomerPhase.Queued);
                    if (c != null) { job.Customer = c; job.T = 0; c.Phase = CustomerPhase.Scanning; }
                }
                if (job.Customer != null)
                {
                    job.T += dt;
                    if (job.T >= st) { var c = job.Customer; job.Customer = null; Checkout(c, false); }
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
            foreach (var a in Stockers)
            {
                switch (a.Phase)
                {
                    case StockerPhase.Idle:
                        a.Wait -= dt;
                        if (a.Wait > 0) break;
                        Shelf need = null;
                        foreach (var s in Shelves)
                            if (!s.Claimed && s.Fill < RefillThreshold && (need == null || s.Fill < need.Fill)) need = s;
                        if (need != null)
                        {
                            need.Claimed = true; a.Shelf = need; a.CarryingBox = true;
                            a.Route = StoreLayout.BuildRoute(a.Position, new Vec2(need.Position.x + 0.45f, Layout.CorridorZ(need.Row) - 0.15f));
                            a.Phase = StockerPhase.Walk;
                        }
                        else
                        {
                            a.Wait = 0.5f;
                            if (Vec2.Distance(a.Position, home) > 0.6f && a.Route.Count == 0)
                            {
                                a.Route = StoreLayout.BuildRoute(a.Position, home);
                                a.Phase = StockerPhase.Home;
                            }
                        }
                        break;

                    case StockerPhase.Walk:
                    case StockerPhase.Home:
                        if (WalkStep(ref a.Position, ref a.Heading, a.Route, E.stockerSpeed, dt))
                        {
                            if (a.Phase == StockerPhase.Walk) { a.Phase = StockerPhase.Stock; a.Timer = E.stockerRestockTime; }
                            else { a.Phase = StockerPhase.Idle; a.Wait = 0.3f; }
                        }
                        break;

                    case StockerPhase.Stock:
                        a.Heading = (float)Math.PI;
                        a.Timer -= dt;
                        if (a.Timer <= 0)
                        {
                            int got = RestockShelf(a.Shelf);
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
            Cash -= cost;
            OwnedRivals[r.id] = RivalLevel(r);
            OnBuyout?.Invoke(r);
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
            }
        }

        // ---------------------------------------------------------------- offline
        /// <summary>Profit per second the store makes with nobody tapping: limited by traffic, cashier throughput and margin.</summary>
        public double AutomatedProfitPerSec()
        {
            if (Upg[UpgradeId.Cashier] == 0 || Shelves.Count == 0) return 0;
            if (Shelves.All(s => s.Stock == 0 && Cash < s.Product.unitCost)) return 0;
            double avgMargin = Shelves.Average(sh => PriceOf(sh.Product) - sh.Product.unitCost);
            int maxItems = Math.Min(E.maxItemsPerCustomer[Tier - 1], Shelves.Count);
            double items = 1, p = 1;
            for (int k = 2; k <= maxItems; k++) { p *= E.multiItemChance; items += p; }
            double custPerSec = Math.Min(1 / SpawnInterval, Upg[UpgradeId.Cashier] / ScanTime);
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

            double profit = AutomatedProfitPerSec() * secs * E.offlineEfficiency;
            if (Upg[UpgradeId.Stocker] == 0 && profit > 0)
            {
                // Nobody refills while you're away: the store can only earn the margin on what is on the shelves.
                double shelfMargin = Shelves.Sum(sh => (double)sh.Stock * Math.Max(0, PriceOf(sh.Product) - sh.Product.unitCost));
                rep.ShelfValueAtStart = shelfMargin;
                if (profit >= shelfMargin) { profit = shelfMargin; rep.ShelvesRanDry = true; }
                rep.EmptiesShelves = true;
            }
            rep.StoreProfit = Math.Floor(profit);
            rep.RivalProfit = Math.Floor(OwnedIncomePerMin * (secs / 60) * E.offlineEfficiency);
            rep.NoCashier = Upg[UpgradeId.Cashier] == 0;
            return rep;
        }

        public void CollectOffline(OfflineReport r)
        {
            if (r.EmptiesShelves)
            {
                // Without a stocker the store sells down its shelves while away: take stock off in
                // proportion to what was sold, so a short absence doesn't wipe every shelf.
                if (r.ShelvesRanDry || r.ShelfValueAtStart <= 0) foreach (var s in Shelves) s.Stock = 0;
                else
                {
                    double soldFrac = Math.Min(1, r.StoreProfit / r.ShelfValueAtStart);
                    foreach (var s in Shelves) s.Stock = Math.Max(0, (int)Math.Round(s.Stock * (1 - soldFrac)));
                }
            }
            double total = r.StoreProfit + r.RivalProfit;
            Cash += total; Earned += total;
            AdvanceGoals();
        }

        // ---------------------------------------------------------------- franchise
        public bool CanFranchise => Tier >= E.tiers.Count && AllGoalsDone;

        /// <summary>Prestige reset: new store, +25% prices per franchise, keep owned rivals and settings.</summary>
        public StoreSimulation OpenFranchise()
        {
            if (!CanFranchise) return null;
            var next = NewGame(E, _rng);
            next.Franchises = Franchises + 1;
            next.Cash = E.startingCash + E.franchise.cashBonus * next.Franchises;
            next.RefillThreshold = RefillThreshold;
            foreach (var kv in OwnedRivals) next.OwnedRivals[kv.Key] = kv.Value;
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
        public double StoreProfit;
        public double RivalProfit;
        public bool ShelvesRanDry;
        public bool EmptiesShelves;
        public bool NoCashier;
        public double ShelfValueAtStart; // margin value of the stock on shelves when you left
        public double Total => StoreProfit + RivalProfit;
    }
}
