using System;
using System.Linq;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// WO2-3 bottleneck label: one always-visible line naming the store's current control point.
    /// Rules evaluate in priority order, first match wins (spec table). Pure function of sim state
    /// so it is unit-testable; the HUD adds the 3 s anti-flicker hold on top.
    /// </summary>
    public static class Bottleneck
    {
        public struct Result
        {
            public string Label;
            public bool Ok; // green "running well" styling; everything else is a warning colour
            public bool Urgent; // checkout blocked: HUD shows/clears it immediately, no anti-flicker hold
        }

        public static Result Evaluate(StoreSimulation s)
        {
            // RB-2.8.1: a missing/unplaced cash register outranks everything —
            // without a till nobody can pay, so the advisor must never read
            // "running smoothly" (or blame a shelf) while the register is the
            // real control point. CheckoutBlockReason is the one wording.
            var checkoutBlock = s.CheckoutBlockReason();
            if (checkoutBlock != null)
                return new Result { Label = checkoutBlock, Urgent = true };

            // Emergency rescue overrides the rest: the store is stalled, name the way out.
            if (s.CanEmergencyRestock)
                return new Result { Label = "Out of stock and cash — tap Rescue stock for a free sample." };

            // 1. Empty shelf (Prototype 2.3 fix: a placed fixture may be UNASSIGNED —
            // Product is null until the player chooses its goods, and every rule below
            // dereferenced sh.Product unconditionally, so an unassigned fixture with
            // zero stock threw a NullReferenceException here. All rules now only
            // consider assigned shelves; an unassigned fixture is not a bottleneck,
            // the setup checklist already walks the player to it.)
            var empty = s.Shelves.Where(sh => sh.Placed && sh.Product != null && sh.Stock == 0).ToList();
            if (empty.Count > 0)
            {
                // POLISH #2 (R2-4): dedupe the named products — two shelves of
                // the same goods read "Crisp Apples shelf is empty", never
                // "Crisp Apples and Crisp Apples shelf is empty" — and use the
                // plural verb for two DISTINCT products.
                var names = empty.Select(sh => sh.Product.name).Distinct().Take(2).ToList();
                if (empty.Count > 2)
                    return new Result { Label = "Shelves are empty — tap Restock." };
                if (names.Count == 2)
                    return new Result { Label = $"{names[0]} and {names[1]} shelves are empty — tap Restock." };
                return new Result { Label = $"{names[0]} shelf is empty — tap Restock." };
            }

            // Phase 3: a full lot turning cars away outranks queue advice —
            // those customers never even get in. Messes next: visible,
            // tappable, and quietly costing footfall.
            if (s.OccupiedBays >= s.ParkingBayCount && s.CarsTurnedAway > 0)
                return new Result { Label = "Parking is full — cars are turning away. Upgrade parking in Build (Walls & Floor)." };
            if (s.Messes.Count >= 6)
                return new Result { Label = "Messes everywhere — tap one to clean it, or hire a janitor in Staff." };

            int queue = s.Queue.Count;
            int cashiers = s.Upg[UpgradeId.Cashier];

            // 2. Line with nobody to work it
            if (queue >= 4 && cashiers == 0)
                return new Result { Label = $"The line is the bottleneck — scan fast, or hire a Cashier ({Money(s.UpgradeCost(UpgradeId.Cashier))})." };

            // 3. Line beyond what staff can hold
            if (queue >= 6)
                return new Result { Label = "Checkout is the bottleneck — Cashier Training or another Cashier would help." };

            // 4. Shelf about to empty (assigned shelves only — see rule 1)
            var low = s.Shelves.Where(sh => sh.Placed && sh.Product != null && sh.Fill < 0.25f).OrderBy(sh => sh.Fill).FirstOrDefault();
            if (low != null)
                return new Result { Label = $"{low.Product.name} is running low — restock before it empties." };

            // 5. Cash too tight to restock (assigned shelves only — see rule 1)
            var assigned = s.Shelves.Where(sh => sh.Product != null).ToList();
            if (assigned.Count > 0)
            {
                int cheapest = assigned.Min(sh => sh.Product.unitCost);
                if (s.Cash < cheapest && assigned.Any(sh => sh.Fill < 0.5f))
                    return new Result { Label = "Cash is tight — scan customers and finish goals to rebuild it." };
            }

            // 6. Reputation dragging footfall
            if (s.Rep < 40)
                return new Result { Label = "Reputation is low, so fewer shoppers come — serve the line before patience runs out." };

            // 7. Rush hour (ok)
            if (s.Rushing)
                return new Result { Label = "Rush hour! Scan fast to build your combo multiplier.", Ok = true };

            // 8. Smooth: point at the next lever, first unbuilt/unaffordable in WO2-3 order.
            string lever =
                s.Shelves.Count < 3 ? "a third shelf" :
                cashiers == 0 ? "a Cashier" :
                s.Shelves.Count < s.MaxShelvesNow ? "another shelf" :
                s.Tier < s.E.tiers.Count ? "expanding the store" :
                "more staff";
            return new Result { Label = $"Running smoothly. Next lever: {lever}.", Ok = true };
        }

        /// <summary>Whether the HUD must swap the banner now instead of
        /// waiting out the 3 s anti-flicker hold. A checkout block
        /// appearing OR clearing is always immediate — the stale
        /// "No cash register" banner over a placed register (seen in
        /// 2.8.1/2.8.2 store frames) was the hold delaying the clear.</summary>
        public static bool SwitchImmediately(bool shownUrgent, Result next) =>
            shownUrgent || next.Urgent;

        static string Money(double v) => "$" + ((long)Math.Round(v)).ToString("N0");
    }
}
