using System;
using System.Collections.Generic;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.UI
{
    /// <summary>
    /// RB-W3 — the staff section of the existing Upgrades sheet (the staff sheet: the
    /// Hire Cashier / Hire Stocker cards already live here). No new dock controls.
    /// Adds, under the upgrade cards: one pay-band card per role (Low / Fair /
    /// Generous, with the hourly rate each band actually pays and what it does to
    /// morale in plain language), a live team summary (average quality and morale
    /// per role — staff gain skill as they work), and the Manager card.
    /// Branch managers are hired from the Company sheet's per-store cards.
    /// </summary>
    public partial class GameHud
    {
        void StaffCards()
        {
            var s = game.Sim;
            s.SyncStaff();

            var intro = Card(150);
            var introLine = UiKit.Label("Line", intro,
                "Your team gets better as they work — completed checkouts, restocks and time on shift all build skill. " +
                "Pay more and morale climbs (and so does their pace); pay less and it slowly sags.",
                28, Palette.InkNavySoft);
            introLine.rectTransform.Stretch(28, 28, 10, 10);

            WageBandCard(StaffRole.Cashier, "Cashiers", OperatingLedger.CashierHourly);
            WageBandCard(StaffRole.Stocker, "Stockers", OperatingLedger.StockerHourly);
            WageBandCard(StaffRole.Manager, "Manager", OperatingLedger.ManagerHourly);
            WageBandCard(StaffRole.Guard, "Security guards", OperatingLedger.GuardHourly);
            WageBandCard(StaffRole.Janitor, "Janitors", OperatingLedger.JanitorHourly);
            ManagerCard();
            GuardCard();
            JanitorCard();
            RosterCard();
        }

        void WageBandCard(StaffRole role, string roleName, double fairHourly)
        {
            var card = Card(300);
            var name = UiKit.Label("Name", card, roleName + " — pay", 40, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-56, 58));
            var info = UiKit.Label("Info", card, "", 29, Palette.InkNavySoft);
            info.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -76), new Vector2(-56, 120));
            var row = UiKit.Rect("Bands", card);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 16), new Vector2(-56, 84));
            UiKit.HStack(row, 12);
            var bands = new[] { WageBand.Low, WageBand.Fair, WageBand.Generous };
            var labels = new[] { "Low", "Fair", "Generous" };
            var btns = new List<UiButton>();
            for (int i = 0; i < bands.Length; i++)
            {
                var band = bands[i];
                btns.Add(UiKit.Button("Band_" + band, row, labels[i], Palette.MaroonBright,
                    () => { game.Sim.SetWageBand(role, band); Feedback(true, false); }, 32));
            }
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                sim.SyncStaff();
                var band = sim.BandOf(role);
                for (int i = 0; i < btns.Count; i++)
                    btns[i].SetColor(bands[i] == band ? Palette.GoldDeep : Palette.MaroonBright);
                double rate = fairHourly * OperatingLedger.BandMultiplier(band);
                string mood = band == WageBand.Low ? "Morale drifts down — the team slows a little."
                    : band == WageBand.Generous ? "Morale climbs high — the team works at its best."
                    : "Morale holds steady — a fair day's pay.";
                int n = sim.StaffCount(role);
                string team = n == 0 ? "Nobody hired yet."
                    : $"Team of {n} · skill {AverageQuality(sim, role):0} · morale {AverageMorale(sim, role):0}";
                info.text = $"Now paying {UiKit.Money(rate)}/hour each. {mood}\n{team}";
            });
        }

        static float AverageQuality(StoreSimulation sim, StaffRole role)
        {
            float sum = 0; int n = 0;
            foreach (var m in sim.Staff) if (m.Role == role) { sum += m.Quality; n++; }
            return n == 0 ? 0 : sum / n;
        }

        static float AverageMorale(StoreSimulation sim, StaffRole role)
        {
            float sum = 0; int n = 0;
            foreach (var m in sim.Staff) if (m.Role == role) { sum += m.morale; n++; }
            return n == 0 ? 0 : sum / n;
        }

        /// <summary>RB-W4 — the Security Guard card: hire (cap 2, flagship only —
        /// branches have no guard path), see who is on duty, and move the guard's
        /// post through the same Build-mode ghost flow as the checkout.</summary>
        void GuardCard()
        {
            var card = Card(360);
            var name = UiKit.Label("Name", card, "Security Guard", 40, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-330, 58));
            var desc = UiKit.Label("Desc", card,
                "Guards patrol around their post and stop thieves at the door — a skilled guard near the entrance catches most. " +
                $"Paid {UiKit.Money(OperatingLedger.GuardHourly)}/hour at Fair pay. You can also tap a fleeing thief yourself!",
                28, Palette.InkNavySoft);
            desc.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -76), new Vector2(-330, 150));
            var hire = UiKit.Button("Hire", card, "", Palette.GoldDeep, () => { bool ok = game.Sim.TryHireGuard(); Feedback(ok); }, 34);
            hire.OnRefused = () =>
            {
                var sim = game.Sim;
                Toast(sim.GuardCount >= sim.MaxGuardsNow ? $"The guard team is full — {sim.MaxGuardsNow} on duty"
                    : $"Need {UiKit.Money(StoreSimulation.GuardHireCost - sim.Cash)} more", Palette.InkNavySoft, true);
                Feedback(false);
            };
            ((RectTransform)hire.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 40), new Vector2(280, 120));
            var move = UiKit.Button("MovePost", card, "Move post", Palette.MaroonBright, () =>
            {
                EnterLayout();
                store.BeginPlaceGuard();
            }, 30);
            ((RectTransform)move.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, -110), new Vector2(280, 100));
            var status = UiKit.Label("Status", card, "", 29, Palette.BaronRed, true);
            status.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(28, 16), new Vector2(-330, 50));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                hire.SetText(sim.GuardCount >= sim.MaxGuardsNow ? "TEAM FULL" : UiKit.Money(StoreSimulation.GuardHireCost));
                hire.interactable = sim.CanHireGuard && sim.Cash >= StoreSimulation.GuardHireCost;
                hire.Highlight = hire.interactable;
                move.interactable = sim.GuardCount > 0;
                status.text = sim.GuardCount > 0
                    ? $"On patrol — {sim.GuardCount} guard{(sim.GuardCount > 1 ? "s" : "")} · {sim.ThievesCaught} caught · {sim.ThievesEscaped} got away"
                    : "No guard on duty yet";
                status.color = sim.GuardCount > 0 ? Palette.GoldDeep : Palette.BaronRed;
            });
        }

        void ManagerCard()
        {
            var card = Card(300);
            var name = UiKit.Label("Name", card, "Manager", 40, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-330, 58));
            var desc = UiKit.Label("Desc", card,
                "Manager — pays bills, keeps the store tidy, and AUTO-REORDERS stock: when a shelf runs low he orders " +
                "a warehouse batch for it, but never spends your cash reserve and never orders while bills are unpaid. " +
                "Set department targets in Stock to guide him. One per store; " +
                $"paid {UiKit.Money(OperatingLedger.ManagerHourly)}/hour at Fair pay.",
                28, Palette.InkNavySoft);
            desc.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -76), new Vector2(-330, 130));
            var hire = UiKit.Button("Hire", card, "", Palette.GoldDeep, () => { bool ok = game.Sim.TryHireManager(); Feedback(ok); }, 34);
            hire.OnRefused = () =>
            {
                var sim = game.Sim;
                Toast(sim.HasManager ? "This store already has a manager"
                    : sim.Tier < StoreSimulation.ManagerUnlockTier ? $"Managers unlock at {sim.E.tiers[StoreSimulation.ManagerUnlockTier - 1].name}"
                    : $"Need {UiKit.Money(StoreSimulation.ManagerHireCost - sim.Cash)} more", Palette.InkNavySoft, true);
                Feedback(false);
            };
            ((RectTransform)hire.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(280, 130));
            var status = UiKit.Label("Status", card, "", 29, Palette.BaronRed, true);
            status.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(28, 16), new Vector2(-330, 50));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                bool locked = sim.Tier < StoreSimulation.ManagerUnlockTier;
                hire.SetText(sim.HasManager ? "HIRED" : UiKit.Money(StoreSimulation.ManagerHireCost));
                hire.interactable = sim.CanHireManager && sim.Cash >= StoreSimulation.ManagerHireCost;
                hire.Highlight = hire.interactable;
                status.text = sim.HasManager
                    ? $"On duty — bills paid {UiKit.Money(sim.ManagerBillsPaid)} so far · {sim.ManagerOrdersPlaced} stock orders placed"
                    : locked ? $"Unlocks at {sim.E.tiers[StoreSimulation.ManagerUnlockTier - 1].name}" : "Not hired yet";
                status.color = sim.HasManager ? Palette.GoldDeep : Palette.BaronRed;
            });
        }
    }
}
