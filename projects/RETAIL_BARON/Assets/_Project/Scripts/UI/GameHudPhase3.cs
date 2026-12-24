using System;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using UnityEngine;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>
    /// RB-2.8.2 Phase 3 HUD: the demand pill (parking used/total, reputation,
    /// expected footfall — tap for the full driver breakdown), parking/sign
    /// upgrade cards in Build → Walls &amp; Floor (preview → confirm, same
    /// family as expansion parcels), the janitor hire card + named roster,
    /// Phase 3 milestones + shift summary in Goals, and feedback toasts
    /// (milestone, delivery, mess cleaned, lot full — throttled).
    /// </summary>
    public partial class GameHud
    {
        Image _demandBg;
        Text _demandText;
        bool _previewParking, _previewSign;
        float _lotFullToastT = -99f;
        StoreSimulation _phase3ToastSim;
        // Shift summary baselines (captured when the HUD first sees a sim).
        StoreSimulation _shiftSim;
        double _shiftEarned; int _shiftServed, _shiftParked, _shiftTurned, _shiftVip, _shiftCleaned, _shiftDeliveries;

        void BuildDemandPill()
        {
            _demandBg = UiKit.Panel("Demand", _safe, Palette.BurgundyDeep.WithA(0.92f), UiKit.PillSprite);
            _demandBg.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1),
                new Vector2(0, -356), new Vector2(-48, 42));
            _demandText = UiKit.Label("Text", _demandBg.transform, "", 23, Palette.Cream, true, TextAnchor.MiddleCenter);
            _demandText.rectTransform.Stretch(24, 24, 0, 0);
            _demandText.resizeTextForBestFit = true;
            _demandText.resizeTextMinSize = 15;
            _demandText.resizeTextMaxSize = 23;
            _demandText.horizontalOverflow = HorizontalWrapMode.Overflow;
            _demandText.verticalOverflow = VerticalWrapMode.Truncate;
            MakeTappable(_demandBg, () => OpenExplain("Why customers come", DemandExplain()));
        }

        string DemandExplain()
        {
            var s = game != null ? game.Sim : null;
            if (s == null) return "";
            var d = s.DemandNow();
            string F(float v) => (v >= 1f ? "+" : "") + ((v - 1f) * 100f).ToString("0") + "%";
            return "Customers don't arrive at random — they come because of these:\n" +
                $"Parking {d.BaysUsed}/{d.Bays} ({s.ParkingDefNow.name}, pull {F(d.ParkingFactor)}). Full lot = cars turn away; walk-ins still come.\n" +
                $"Reputation {s.Rep:0}% {F(d.RepFactor)} · Sign {F(d.SignFactor)} · Marketing {F(d.MarketingFactor)}\n" +
                $"Stock {F(d.StockFactor)} · Variety {F(d.VarietyFactor)} · Prices {F(d.PriceFactor)}\n" +
                $"Clean {s.Cleanliness:0}% {F(d.CleanFactor)} · Lighting {s.LightingCoverage01 * 100f:0}% lit " +
                $"({s.LightingGrade.ToLowerInvariant()}, +{s.LightingRepRating} Rep) {F(d.LightingFactor)} · Decor {F(d.DecorFactor)}\n" +
                $"Expected: ~{d.ExpectedPerMinute:0.0} parties/min. {d.BottleneckHint}";
        }

        void TickDemandPill(StoreSimulation s)
        {
            if (_demandText == null || s == null) return;
            var d = s.DemandNow();
            string lot = d.LotFull ? $"LOT FULL ({d.BaysUsed}/{d.Bays})" : $"Parking {d.BaysUsed}/{d.Bays}";
            string traffic = d.ExpectedPerMinute >= 35f ? "Packed"
                : d.ExpectedPerMinute >= 18f ? "Bustling"
                : d.ExpectedPerMinute >= 8f ? "Busy"
                : d.ExpectedPerMinute >= 3f ? "Steady" : "Quiet";
            _demandText.text = $"{lot}  ·  Light {s.LightingCoverage01 * 100f:0}%  ·  {traffic}" +
                (s.Messes.Count > 0 ? $"  ·  {s.Messes.Count} mess{(s.Messes.Count > 1 ? "es" : "")}" : "");
            _demandBg.color = d.LotFull ? Palette.Candy.WithA(0.94f) : Palette.BurgundyDeep.WithA(0.90f);
            BindPhase3Toasts(s);
            TickPhase4Hud(); // Phase 4: light tap popup hook
            if (_shiftSim != s)
            {
                _shiftSim = s;
                _shiftEarned = s.Earned; _shiftServed = s.Served; _shiftParked = s.CarsParked;
                _shiftTurned = s.CarsTurnedAway; _shiftVip = s.VipServed;
                _shiftCleaned = s.MessesCleaned; _shiftDeliveries = s.DeliveriesArrived;
            }
        }

        void BindPhase3Toasts(StoreSimulation s)
        {
            if (_phase3ToastSim == s) return;
            if (_phase3ToastSim != null)
            {
                _phase3ToastSim.OnMilestone -= OnMilestoneToast;
                _phase3ToastSim.OnDeliveryArrived -= OnDeliveryToast;
                _phase3ToastSim.OnCarTurnedAway -= OnTurnAwayToast;
            }
            _phase3ToastSim = s;
            s.OnMilestone += OnMilestoneToast;
            s.OnDeliveryArrived += OnDeliveryToast;
            s.OnCarTurnedAway += OnTurnAwayToast;
            if (store != null)
            {
                store.MessTapped -= OnMessTappedToast;
                store.MessTapped += OnMessTappedToast;
                store.MessCleanedByBaron -= OnMessCleanedToast;
                store.MessCleanedByBaron += OnMessCleanedToast;
            }
        }
        void OnMilestoneToast(MilestoneDef m)
        {
            Toast($"Milestone: {m.text} — +{UiKit.Money(m.reward)}!", Palette.Go);
            AudioDirector.Instance?.Play(Sfx.Goal);
        }
        void OnDeliveryToast(int units)
            => Toast($"Delivery arrived — {units} units in the warehouse closet. Tap a shelf to restock.", Palette.GoldDeep);
        void OnTurnAwayToast(int _)
        {
            if (Time.time - _lotFullToastT < 20f) return; // explain, don't spam
            _lotFullToastT = Time.time;
            Toast("Parking is full — a car just turned away. Upgrade parking in Build.", Palette.BaronRedBright, true);
        }
        void OnMessTappedToast(Mess m) => Toast($"The Baron is on it — cleaning the {m.Label.ToLowerInvariant()}.", Palette.GoldDeep);
        void OnMessCleanedToast(Mess m)
        {
            Toast($"{m.Label} cleaned — the store feels tidier.", Palette.Go);
            AudioDirector.Instance?.Play(Sfx.Tap);
        }

        // ------------------------------------------------------------ Build tray: parking + sign
        void ExteriorTrayCards(StoreSimulation s)
        {
            // Parking tier card (preview ghost → confirm), parcel family.
            {
                bool maxed = s.Sandbox.ParkingTier >= ExteriorHooks.MaxParkingTier;
                var next = maxed ? null : ExteriorTiers.Parking[s.Sandbox.ParkingTier + 1];
                string line1 = maxed ? s.ParkingPreview()
                    : UiKit.Money(next.cost) + $" · bays {s.ParkingBayCount} → {next.Bays}";
                TrayCard(Palette.Go, "P", RetailBaron.Data.Phase4Art.Icon("parking"),
                    maxed ? s.ParkingDefNow.name : next.name, line1,
                    maxed ? "The grandest lot on the street." : next.blurb,
                    maxed ? "Owned" : _previewParking ? "Build it!" : "Preview",
                    () =>
                    {
                        if (maxed) return;
                        if (!_previewParking)
                        {
                            _previewParking = true; _previewSign = false;
                            store.SetExteriorPreview(s.Sandbox.ParkingTier + 1, -1);
                            Toast(s.ParkingPreview() + " Tap Build it! to confirm.", Palette.GoldDeep);
                            AudioDirector.Instance?.Play(Sfx.Tap);
                        }
                        else if (s.TryBuyParkingTier(out var why))
                        {
                            _previewParking = false;
                            Toast(s.ParkingDefNow.name + " — " + s.ParkingBayCount + " bays!", Palette.Go);
                            AudioDirector.Instance?.Play(Sfx.Purchase);
                            game.Save();
                        }
                        else { Toast(why ?? "Can't build that yet", new Color(1f, 0.62f, 0.55f), true); Feedback(false); }
                        _traySeenKey = "";
                    }, maxed || _previewParking ? s.ParkingBlockReason() == null : true);
            }
            // Sign tier card.
            {
                bool maxed = s.SignTierNow >= 3;
                var next = maxed ? null : ExteriorTiers.Sign[s.SignTierNow + 1];
                string line1 = maxed ? s.SignPreview()
                    : UiKit.Money(next.cost) + $" · +{(DemandModel.SignTierFactor(s.SignTierNow + 1) - 1f) * 100:0}% footfall";
                TrayCard(Palette.GoldDeep, "S", RetailBaron.Data.Phase4Art.Icon("sign"),
                    maxed ? s.SignDefNow.name : next.name, line1,
                    maxed ? "The grandest sign on the street." : next.blurb,
                    maxed ? "Owned" : _previewSign ? "Build it!" : "Preview",
                    () =>
                    {
                        if (maxed) return;
                        if (!_previewSign)
                        {
                            _previewSign = true; _previewParking = false;
                            store.SetExteriorPreview(-1, s.SignTierNow + 1);
                            Toast(s.SignPreview() + " Tap Build it! to confirm.", Palette.GoldDeep);
                            AudioDirector.Instance?.Play(Sfx.Tap);
                        }
                        else if (s.TryBuySignTier(out var why))
                        {
                            _previewSign = false;
                            Toast(s.SignDefNow.name + " — drivers can see you now!", Palette.Go);
                            AudioDirector.Instance?.Play(Sfx.Purchase);
                            game.Save();
                        }
                        else { Toast(why ?? "Can't build that yet", new Color(1f, 0.62f, 0.55f), true); Feedback(false); }
                        _traySeenKey = "";
                    }, maxed || _previewSign ? s.SignBlockReason() == null : true);
            }
        }

        // ------------------------------------------------------------ staff: janitor + roster
        void JanitorCard()
        {
            var card = Card(330);
            var name = UiKit.Label("Name", card, "Janitor", 40, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-330, 58));
            var desc = UiKit.Label("Desc", card,
                "Messes appear where shoppers shop — spills, dropped goods, trash, puddles. A janitor patrols with mop and bucket " +
                $"and cleans them before they cost you footfall. Paid {UiKit.Money(OperatingLedger.JanitorHourly)}/hour at Fair pay. " +
                "You can also tap a mess and the Baron will clean it himself.",
                28, Palette.InkNavySoft);
            desc.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -76), new Vector2(-330, 170));
            var hire = UiKit.Button("Hire", card, "", Palette.GoldDeep, () =>
            {
                bool ok = game.Sim.TryHireJanitor(out var why);
                if (!ok) Toast(why, Palette.InkNavySoft, true);
                Feedback(ok);
            }, 34);
            ((RectTransform)hire.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(280, 130));
            var status = UiKit.Label("Status", card, "", 29, Palette.BaronRed, true);
            status.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(28, 16), new Vector2(-330, 50));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                hire.SetText(sim.JanitorCount >= sim.MaxJanitors ? "TEAM FULL" : UiKit.Money(StoreSimulation.JanitorHireCost));
                hire.interactable = sim.CanHireJanitor && sim.Cash >= StoreSimulation.JanitorHireCost;
                hire.Highlight = hire.interactable;
                status.text = sim.JanitorCount > 0
                    ? $"On patrol — {sim.JanitorCount} janitor{(sim.JanitorCount > 1 ? "s" : "")} · {sim.MessesCleaned} messes cleaned · {sim.Messes.Count} on the floor now"
                    : "No janitor yet — messes wait for the Baron";
                status.color = sim.JanitorCount > 0 ? Palette.GoldDeep : Palette.BaronRed;
            });
        }

        void RosterCard()
        {
            var card = Card(330);
            var name = UiKit.Label("Name", card, "Your team", 40, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-56, 58));
            var body = UiKit.Label("Body", card, "", 29, Palette.InkNavySoft);
            body.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -80), new Vector2(-56, 230));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                sim.SyncStaff();
                if (sim.Staff.Count == 0) { body.text = "Nobody hired yet — cashiers and stockers come from Upgrades, the rest from here."; return; }
                var lines = new System.Text.StringBuilder();
                foreach (var m in sim.Staff)
                {
                    double wage = m.Role switch
                    {
                        StaffRole.Cashier => OperatingLedger.CashierHourly,
                        StaffRole.Stocker => OperatingLedger.StockerHourly,
                        StaffRole.Manager => OperatingLedger.ManagerHourly,
                        StaffRole.Guard => OperatingLedger.GuardHourly,
                        _ => OperatingLedger.JanitorHourly,
                    } * OperatingLedger.BandMultiplier(sim.BandOf(m.Role));
                    lines.AppendLine($"{sim.StaffDisplayName(m)} — {m.Role} Lv{m.Level} · skill {m.Quality:0} · {UiKit.Money(wage)}/h{(m.offDuty ? " · off duty" : "")}");
                }
                body.text = lines.ToString();
            });
        }

        // ------------------------------------------------------------ goals: milestones + shift summary
        void Phase3GoalCards()
        {
            var s = game.Sim;
            var head = Card(110);
            var h = UiKit.Label("Line", head,
                "Milestones — parking, sign, messes, departments and VIPs. Rewards bank automatically.",
                30, Palette.InkNavySoft, true);
            h.rectTransform.Stretch(28, 28, 10, 10);
            for (int i = 0; i < Phase3Milestones.Defs.Length; i++)
            {
                var def = Phase3Milestones.Defs[i];
                int idx = i;
                var card = Card(96);
                var label = UiKit.Label("Milestone", card, "", 32, Palette.InkNavy, true);
                label.rectTransform.Stretch(28, 190, 8, 8);
                var reward = UiKit.Label("Reward", card, "+" + UiKit.Money(def.reward), 32, Palette.GoldDeep, true, TextAnchor.MiddleRight);
                reward.rectTransform.Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-24, 0), new Vector2(160, 60));
                _sheetRefresh.Add(() =>
                {
                    bool done = s.MilestoneClaimed(idx);
                    double v = Math.Min(def.target, s.MilestoneValue(idx));
                    label.text = (done ? "Done — " : "") + def.text + (done ? "" : $"  ({v:0}/{def.target:0})");
                    label.color = done ? Palette.InkNavySoft : Palette.InkNavy;
                    reward.gameObject.SetActive(!done);
                });
            }
            // Shift summary: what this session's trading actually did.
            var sum = Card(330);
            var sName = UiKit.Label("Name", sum, "This shift", 40, Palette.InkNavy, true);
            sName.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-56, 58));
            var sBody = UiKit.Label("Body", sum, "", 30, Palette.InkNavySoft);
            sBody.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -84), new Vector2(-56, 230));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                if (_shiftSim != sim) TickDemandPill(sim); // capture baselines
                sBody.text =
                    $"Earned {UiKit.Money(sim.Earned - _shiftEarned)} · served {sim.Served - _shiftServed} parties\n" +
                    $"Cars parked {sim.CarsParked - _shiftParked} · turned away {sim.CarsTurnedAway - _shiftTurned} · VIPs {sim.VipServed - _shiftVip}\n" +
                    $"Messes cleaned {sim.MessesCleaned - _shiftCleaned} · deliveries {sim.DeliveriesArrived - _shiftDeliveries}\n" +
                    $"Reputation {sim.Rep:0}% · tidiness {sim.Cleanliness:0}% · parking {sim.OccupiedBays}/{sim.ParkingBayCount}";
            });
        }
    }
}
