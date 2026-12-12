using System;
using System.Collections.Generic;
using System.Linq;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// The prototype's Playwright playtest bot, ported. Plays the simulation like a player would,
    /// so tests can check that the 26-goal chain still takes about 20 minutes (active) or 25 (casual).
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
            var res = new Result { Persona = p.Name, Final = sim };
            sim.OnGoalComplete += (n, g) => res.Goals.Add((n, sim.Stats.PlaySecs / 60.0, g.text));

            double t = 0, lastTap = -1e9, lastShop = -1e9, decisionT = 0;
            const double decisionStep = 0.5; // the JS bot acted every 500 ms of game time
            while (t < maxMinutes * 60 && !sim.AllGoalsDone)
            {
                sim.Tick(step);
                t += step;
                decisionT += step;
                if (decisionT + 1e-6 < decisionStep) continue;
                decisionT = 0;

                if (t - lastTap >= p.TapEvery - 1e-6) { lastTap = t; sim.ManualScan(); }
                if (sim.Upg[UpgradeId.Stocker] == 0 || p.RestockAt > 0)
                    foreach (var s in sim.Shelves) if (s.Stock <= p.RestockAt) sim.RestockShelf(s);
                if (t - lastShop >= p.ShopEvery - 1e-6) { lastShop = t; Shop(sim); }
            }
            if (sim.AllGoalsDone) res.ChainMinutes = sim.Stats.PlaySecs / 60.0;
            res.Walkouts = sim.Stats.Walkouts; res.Soldouts = sim.Stats.Soldouts; res.Rushes = sim.Stats.Rushes;
            return res;
        }

        static void Shop(StoreSimulation s)
        {
            var e = s.E;
            var opts = new List<(string key, double cost)>();
            if (s.Shelves.Count < s.MaxShelvesNow) opts.Add(("shelf", s.AddShelfCost));
            if (s.Tier < e.tiers.Count) opts.Add(("expand", s.ExpandCost));
            foreach (UpgradeId id in Enum.GetValues(typeof(UpgradeId)))
                if (!s.UpgradeMaxed(id)) opts.Add((id.ToString(), s.UpgradeCost(id)));

            var g = s.CurrentGoal;
            string goalKey = null;
            if (g != null)
            {
                if (g.type == GoalType.Shelves) goalKey = "shelf";
                else if (g.type == GoalType.Tier) goalKey = "expand";
                else if (Enum.TryParse<UpgradeId>(g.type.ToString(), out var uid)) goalKey = uid.ToString();
            }

            if (goalKey != null)
            {
                var o = opts.FirstOrDefault(x => x.key == goalKey);
                if (o.key != null && s.Cash >= o.cost + 20) Buy(s, goalKey);
            }
            else
            {
                // Spend spare cash on the cheapest thing, keeping half in the bank.
                var cheapest = opts.OrderBy(x => x.cost).FirstOrDefault();
                if (cheapest.key != null && cheapest.cost <= s.Cash * 0.5) Buy(s, cheapest.key);
            }
        }

        static void Buy(StoreSimulation s, string key)
        {
            if (key == "shelf") s.TryAddShelf();
            else if (key == "expand") s.TryExpand();
            else s.TryBuyUpgrade((UpgradeId)Enum.Parse(typeof(UpgradeId), key));
        }
    }
}
