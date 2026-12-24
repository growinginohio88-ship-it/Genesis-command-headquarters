using System;
using System.Collections.Generic;
using System.Linq;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// The prototype's Playwright playtest bot, ported. Plays the simulation like a player would,
    /// so tests can check that the goal chain still takes about as long as the pacing guards say.
    /// RB-W5: the chain now runs to Rank 8 (38 goals) — the bot owns a Company like
    /// GameLoop does and opens branch stores when a branch goal (or spare cash)
    /// calls for one, through the same Company.TryOpen a player uses.
    /// </summary>
    public sealed class PlaytestBot
    {
        public sealed class Persona
        {
            public string Name;
            public float TapEvery;   // seconds between taps on the line
            public int RestockAt;    // restock a shelf by hand when stock <= this
            public float ShopEvery;  // seconds between shopping decisions
        }

        public static readonly Persona Active = new Persona { Name = "active", TapEvery = 0.5f, RestockAt = 1, ShopEvery = 2 };
        public static readonly Persona Casual = new Persona { Name = "casual", TapEvery = 1.5f, RestockAt = 0, ShopEvery = 6 };

        public sealed class Result
        {
            public string Persona;
            public List<(int goal, double minutes, string text)> Goals = new List<(int, double, string)>();
            public double? ChainMinutes;
            public int Walkouts, Soldouts, Rushes;
            public StoreSimulation Final;
        }

        public static Result Run(Economy e, Persona p, double maxMinutes = 40, int seed = 1, float step = 0.1f)
        {
            var sim = StoreSimulation.NewGame(e, new SystemRandom(seed));
            var company = new Company();
            var res = new Result { Persona = p.Name, Final = sim };
            sim.OnGoalComplete += (n, g) => res.Goals.Add((n, sim.Stats.PlaySecs / 60.0, g.text));

            // Prototype 2.1 + RB-2.8.1 blank canvas: the bot plays the opening
            // like a player — register first, then two starter fixtures, goods
            // chosen, stocked, doors open. (Automation may auto-place; the
            // starting state it starts from is the player's blank floor.)
            if (!sim.SetupDone)
            {
                sim.TryBuyFixture(FixtureKind.CashRegister, out _);
                sim.TryBuyFixture(FixtureKind.ProduceTable, out _);
                sim.TryBuyFixture(FixtureKind.Fridge, out _);
                sim.QuickLayout();
                foreach (var sh in sim.Shelves)
                {
                    var compat = sim.CompatibleProducts(sh.Fixture);
                    if (compat.Count > 0) sim.AssignProduct(sh, compat[0], out _);
                    sim.RestockShelf(sh);
                }
                sim.TryOpenStore();
            }

            double t = 0, lastTap = -1e9, lastShop = -1e9, decisionT = 0;
            const double decisionStep = 0.5; // the JS bot acted every 500 ms of game time
            while (t < maxMinutes * 60 && !sim.AllGoalsDone)
            {
                sim.Tick(step);
                company.Tick(sim, step);
                t += step;
                decisionT += step;
                if (decisionT + 1e-6 < decisionStep) continue;
                decisionT = 0;

                if (t - lastTap >= p.TapEvery - 1e-6) { lastTap = t; sim.ManualScan(); }
                if (sim.Upg[UpgradeId.Stocker] == 0 || p.RestockAt > 0)
                    foreach (var s in sim.Shelves) if (s.Stock <= p.RestockAt) sim.RestockShelf(s);
                if (t - lastShop >= p.ShopEvery - 1e-6)
                {
                    lastShop = t; Shop(sim, company);
                    // Phase 3: the player taps a mess when they pile up.
                    if (sim.Messes.Count >= 4) sim.CleanMess(sim.Messes[0]);
                }
            }
            if (sim.AllGoalsDone) res.ChainMinutes = sim.Stats.PlaySecs / 60.0;
            res.Walkouts = sim.Stats.Walkouts; res.Soldouts = sim.Stats.Soldouts; res.Rushes = sim.Stats.Rushes;
            return res;
        }

        /// <summary>RB-W5: the "stock every department" goal is played the way a
        /// player plays it — with fixture shelves. (Slot shelves alone cannot do
        /// it inside the Rank 5 cap: the Garden department's first classic slot
        /// is the 19th shelf, but the cap there is 16.) Buys one fixture for the
        /// first unstocked department, assigns its goods, lays out and stocks it.</summary>
        static bool ShopForDepartment(StoreSimulation s)
        {
            var stocked = new HashSet<int>();
            foreach (var sh in s.Shelves)
                if (sh.Placed && sh.Assigned && sh.Stock > 0) stocked.Add(s.DeptIndexOfShelf(sh));
            for (int d = 0; d < s.E.departments.Count; d++)
            {
                if (stocked.Contains(d)) continue;
                if (!s.DepartmentUnlocked(d)) continue; // locked departments are expanded toward, not shopped for
                int product = -1;
                for (int i = 0; i < s.E.products.Count; i++)
                    if (s.DeptIndexOfProduct(s.E.products[i]) == d) { product = i; break; }
                if (product < 0) continue;
                // RB-2.8: the fixture comes from the goods themselves — the
                // expansion departments have no classic slot row to read one
                // from (Pets stock on a GardenBench, not an OpenShelf).
                var kind = s.E.products[product].fixtures;
                if (s.Shelves.Count >= s.MaxShelvesNow)
                {
                    // RB-2.8: at the fixture cap a player re-purposes a shelf
                    // whose department another shelf already covers — the 2.8
                    // catalog asks for 16 departments on a 24-fixture floor.
                    var counts = new Dictionary<int, int>();
                    foreach (var sh2 in s.Shelves)
                        if (sh2.Placed && sh2.Assigned) { int dd = s.DeptIndexOfShelf(sh2); counts[dd] = counts.TryGetValue(dd, out var c0) ? c0 + 1 : 1; }
                    foreach (var sh2 in s.Shelves)
                    {
                        if (!sh2.Placed || !sh2.Assigned) continue;
                        if (!StoreSimulation.ProductFits(s.E.products[product], sh2.Fixture)) continue;
                        if (!counts.TryGetValue(s.DeptIndexOfShelf(sh2), out var c1) || c1 < 2) continue;
                        if (!s.AssignProduct(sh2, product, out _)) continue;
                        s.RestockShelf(sh2);
                        return true;
                    }
                    return false;
                }
                if (s.Cash < s.FixtureCost(kind) + s.E.products[product].unitCost * 2) return false;
                if (!s.TryBuyFixture(kind, out _)) return false;
                var shelf = s.Shelves[s.Shelves.Count - 1];
                if (!s.AssignProduct(shelf, product, out _)) return false;
                s.QuickLayout();
                s.RestockShelf(shelf);
                return true;
            }
            return false;
        }

        static void Shop(StoreSimulation s, Company company)
        {
            var e = s.E;
            // RB-W5: a Departments goal is shopped for directly, fixture by fixture.
            if (s.CurrentGoal != null && s.CurrentGoal.type == GoalType.Departments && ShopForDepartment(s)) return;
            var opts = new List<(string key, double cost)>();
            if (s.Shelves.Count < s.MaxShelvesNow) opts.Add(("shelf", s.AddShelfCost));
            if (s.Tier < e.tiers.Count) opts.Add(("expand", s.ExpandCost));
            // RB-W5: a branch is a shopping option once a slot is open — the
            // cheapest format (Fresh market) at its verified quote.
            if (company.BranchCount < Company.BranchSlotsForRank(s.Tier))
            {
                double quote = company.Quote(s, 0);
                if (!double.IsInfinity(quote)) opts.Add(("branch", quote));
            }
            foreach (UpgradeId id in Enum.GetValues(typeof(UpgradeId)))
                if (!s.UpgradeMaxed(id)) opts.Add((id.ToString(), s.UpgradeCost(id)));
            // Phase 3: parking and sign tiers are shopping options like any
            // other upgrade — parking caps how many parties can be in at once.
            if (s.Sandbox.ParkingTier < ExteriorHooks.MaxParkingTier)
                opts.Add(("parking", ExteriorTiers.Parking[s.Sandbox.ParkingTier + 1].cost));
            if (s.SignTierNow < 3)
                opts.Add(("sign", ExteriorTiers.Sign[s.SignTierNow + 1].cost));

            var g = s.CurrentGoal;
            string goalKey = null;
            if (g != null)
            {
                if (g.type == GoalType.Shelves) goalKey = "shelf";
                else if (g.type == GoalType.Tier) goalKey = "expand";
                else if (g.type == GoalType.Branches) goalKey = "branch";
                else if (Enum.TryParse<UpgradeId>(g.type.ToString(), out var uid)) goalKey = uid.ToString();
            }

            if (goalKey != null)
            {
                var o = opts.FirstOrDefault(x => x.key == goalKey);
                if (o.key != null && s.Cash >= o.cost + 20) Buy(s, company, goalKey);
            }
            else
            {
                // Spend spare cash on the cheapest thing, keeping half in the bank.
                var cheapest = opts.OrderBy(x => x.cost).FirstOrDefault();
                if (cheapest.key != null && cheapest.cost <= s.Cash * 0.5) Buy(s, company, cheapest.key);
            }
        }

        static void Buy(StoreSimulation s, Company company, string key)
        {
            // The bot plays like a "Quick layout" player: a bought shelf is placed at its
            // classic slot immediately (since the Visual Pass, shelves arrive in the tray).
            if (key == "shelf") { if (s.TryAddShelf()) s.QuickLayout(); }
            else if (key == "expand") s.TryExpand();
            else if (key == "branch") company.TryOpen(s, 0);
            else if (key == "parking") s.TryBuyParkingTier(out _);
            else if (key == "sign") s.TryBuySignTier(out _);
            else s.TryBuyUpgrade((UpgradeId)Enum.Parse(typeof(UpgradeId), key));
        }
    }
}
