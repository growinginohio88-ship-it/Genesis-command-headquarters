using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using RetailBaron.Feel;
using RetailBaron.Simulation;

namespace RetailBaron.UI
{
    /// <summary>
    /// RB-2.8 (#14) — the Sandbox sheet: every §6 variable as a working
    /// control, each labelled with what it visibly does. Nothing here is
    /// decorative: the sign choices change the Town sign and the footfall,
    /// colours repaint the floor and the uniforms, gear changes what the
    /// Baron can carry, and the daily objectives pay out on this sheet.
    /// </summary>
    public partial class GameHud
    {
        void SandboxCards28()
        {
            var s = game.Sim;
            var sb = s.Sandbox;

            var intro = Card(130);
            var line = UiKit.Label("Line", intro,
                "Your store, your rules. Every choice here changes something you can see — try one and go look.",
                29, Palette.InkNavySoft);
            line.rectTransform.Stretch(28, 28, 12, 12);

            // ---- the sign (rendered over the Town storefront; pulls footfall)
            ChoiceCard28("Shop sign — style", "Drawn over your Town storefront",
                new[] { "Plain", "Classic", "Neon", "Grand", "Gold Leaf", "Marquee" },
                () => sb.SignStyle, v => sb.SignStyle = v,
                () => $"Footfall ×{sb.SignTrafficMult:0.00}");
            ChoiceCard28("Shop sign — size", "Bigger sign, more passers-by stop",
                new[] { "Small", "Medium", "Large" },
                () => sb.SignSize - 1, v => sb.SignSize = v + 1,
                () => $"Footfall ×{sb.SignTrafficMult:0.00}");
            ChoiceCard28("Shop sign — colour", "The sign's paint on the high street",
                new[] { "Maroon", "Gold", "Teal", "Cream", "Navy", "Rose" },
                () => sb.SignColor, v => sb.SignColor = v, null);

            // ---- the store's look and sound
            ChoiceCard28("Floor colour", "Repaints your floor the moment you pick it",
                new[] { "Classic", "Sand", "Sky", "Sage", "Blush", "Lilac" },
                () => sb.FloorColor, v => { sb.FloorColor = v; if (store != null) store.RebuildFloor28(); }, null);
            ChoiceCard28("Wall colour", "Repaints the storefront walls (Front view)",
                new[] { "Maroon", "Gold", "Teal", "Cream", "Navy", "Rose" },
                () => sb.WallColor, v => sb.WallColor = v, null);
            ChoiceCard28("Roof colour", "Repaints the storefront cornice (Front view)",
                new[] { "Maroon", "Gold", "Teal", "Cream", "Navy", "Rose" },
                () => sb.RoofColor, v => sb.RoofColor = v, null);
            ChoiceCard28("Trim colour", "Repaints the gold rail inside the store",
                new[] { "Maroon", "Gold", "Teal", "Cream", "Navy", "Rose" },
                () => sb.TrimColor, v => sb.TrimColor = v, null);
            ChoiceCard28("Staff uniform", "Your team's colours, on every figure",
                new[] { "Maroon", "Teal", "Navy", "Gold", "Forest", "Plum" },
                () => sb.UniformColor, v => { sb.UniformColor = v; if (store != null) store.RefreshStaffUniforms28(); }, null);
            ChoiceCard28("Music", "What plays while you trade",
                new[] { "Auto", "House Band", "Quiet", "Classical", "Off" },
                () => sb.MusicChoice + 1, v => sb.MusicChoice = v - 1, null);
            ChoiceCard28("Day length", "How fast the trading day rushes by",
                new[] { "Short", "Standard", "Long" },
                () => sb.DayLength, v => sb.DayLength = v,
                () => sb.DayLength == 0 ? "Rushes come sooner" : sb.DayLength == 2 ? "Long, lazy days" : "The classic pace");

            // ---- how shoppers and helpers behave
            ChoiceCard28("Shoppers carry…", "Bigger baskets, bigger shops",
                new[] { "Baskets", "Carts", "Both" },
                () => sb.CarryAid, v => sb.CarryAid = v,
                () => $"Basket holds {s.BasketCapacity}");
            ChoiceCard28("Offline earnings cap", "How long the till rings while you're away",
                new[] { "2 hours", "4 hours", "8 hours" },
                () => sb.OfflineCapIdx, v => { sb.OfflineCapIdx = v; game.Economy.maxOfflineMins = sb.OfflineCapHours * 60f; }, null);
            ChoiceCard28("Helper hints", "Helpers point at shelves that need you",
                new[] { "Off", "On" },
                () => sb.HelperHints ? 1 : 0, v => sb.HelperHints = v == 1, null);
            ChoiceCard28("Auto-collect", "The Baron banks full tills by himself",
                new[] { "Off", "On" },
                () => sb.AutoCollect ? 1 : 0, v => sb.AutoCollect = v == 1, null);

            CarryGearCard28();
            HelperGloveCard28();
            DailyObjectivesCard28();

            // ---- per-department rules
            var head = Card(110);
            var hl = UiKit.Label("Line", head,
                "Departments: shelf style (Premium holds +2), who restocks, and how full the manager keeps them.",
                28, Palette.InkNavySoft);
            hl.rectTransform.Stretch(28, 28, 10, 10);
            sb.EnsureDeptArrays(s.E.departments.Count);
            for (int d = 0; d < s.E.departments.Count; d++) DepartmentRuleCard28(d);

            // ---- promotions
            var promo = Card(150);
            var pl = UiKit.Label("Line", promo,
                "Price stickers live on each product: open a shelf, tap Change, and set a sticker (−10% / −25% / −50%) in the product picker. The till price drops for real.",
                28, Palette.InkNavySoft);
            pl.rectTransform.Stretch(28, 28, 12, 12);
            var active = UiKit.Label("Active", promo, "", 28, Palette.GoldDeep, true);
            active.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(28, 8), new Vector2(-56, 40));
            _sheetRefresh.Add(() =>
            {
                var names = new List<string>();
                foreach (var p in sb.Promos) names.Add($"{ProductName28(p.productId)} −{p.percent}%");
                active.text = names.Count == 0 ? "No stickers running" : "Running: " + string.Join(" · ", names);
            });
        }

        string ProductName28(string id)
        {
            var p = game.Sim.E.products.Find(x => x.id == id);
            return p != null ? p.name : id;
        }

        /// <summary>One labelled choice row: title, live effect line, and a row
        /// of option buttons with the current pick lit gold.</summary>
        void ChoiceCard28(string title, string blurb, string[] options, Func<int> get, Action<int> set, Func<string> effect)
        {
            var card = Card(196);
            var t = UiKit.Label("T", card, title, 36, Palette.InkNavy, true);
            t.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -10), new Vector2(-60, 50));
            var fx = UiKit.Label("Fx", card, "", 27, Palette.GoldDeep, true);
            fx.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -62), new Vector2(-60, 42));
            var row = UiKit.Rect("Row", card);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 14), new Vector2(-36, 74));
            UiKit.HStack(row, 10);
            var btns = new List<UiButton>();
            for (int i = 0; i < options.Length; i++)
            {
                int v = i;
                var b = UiKit.Button("Opt" + i, row, options[i], Palette.MaroonBright, () => { set(v); AudioDirector.Instance?.Play(Sfx.Tap); RefreshSheet28(); }, 27);
                btns.Add(b);
            }
            _sheetRefresh.Add(() =>
            {
                int cur = get();
                for (int i = 0; i < btns.Count; i++) btns[i].SetColor(i == cur ? Palette.GoldDeep : Palette.MaroonBright);
                fx.text = effect != null ? effect() : blurb;
            });
        }

        void RefreshSheet28()
        {
            foreach (var r in _sheetRefresh) r();
        }

        void CarryGearCard28()
        {
            var s = game.Sim;
            var card = Card(210);
            var t = UiKit.Label("T", card, "The Baron's carry gear", 36, Palette.InkNavy, true);
            t.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -10), new Vector2(-60, 50));
            var cur = UiKit.Label("Cur", card, "", 29, Palette.InkNavySoft);
            cur.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -64), new Vector2(-60, 46));
            var buy = UiKit.Button("Buy", card, "", Palette.GoldDeep, () =>
            {
                if (s.TryBuyCarryGear(out var why)) { Toast("New carry gear — watch the Baron haul!", Palette.Go); AudioDirector.Instance?.Play(Sfx.Purchase); }
                else { Toast(why ?? "Not yet", new Color(1f, 0.62f, 0.55f), true); Feedback(false); }
                RefreshSheet28();
            }, 30);
            ((RectTransform)buy.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(18, 12), new Vector2(-36, 72));
            _sheetRefresh.Add(() =>
            {
                int g = s.Sandbox.CarryGear;
                cur.text = $"{CarryGear.Names[g]} — carries {s.BaronCarryCapacity} units a trip";
                if (g >= CarryGear.Names.Length - 1) { buy.SetText("Best gear owned"); buy.interactable = false; }
                else { buy.SetText($"Buy {CarryGear.Names[g + 1]} — {UiKit.Money(CarryGear.Costs[g + 1])}"); buy.interactable = s.Cash >= CarryGear.Costs[g + 1]; }
            });
        }

        void HelperGloveCard28()
        {
            var s = game.Sim;
            var card = Card(210);
            var t = UiKit.Label("T", card, "Helper Glove", 36, Palette.InkNavy, true);
            t.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -10), new Vector2(-60, 50));
            var d = UiKit.Label("D", card, "Send your on-duty Helper to restock the emptiest shelf, fast — they drop everything and go.", 28, Palette.InkNavySoft);
            d.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -64), new Vector2(-60, 74));
            var go = UiKit.Button("Go", card, "Send the Helper", Palette.Go, () =>
            {
                Shelf best = null;
                foreach (var sh in s.Shelves)
                    if (sh.Placed && sh.Assigned && (best == null || sh.Stock < best.Stock)) best = sh;
                if (best == null) { Toast("No stocked shelf needs the glove yet", Palette.InkNavySoft, true); return; }
                if (s.HelperGloveRestock(best, out var why)) { Toast("The Helper is on it!", Palette.Go); if (store != null) store.FlashIdea28(); }
                else { Toast(why ?? "No Helper free", new Color(1f, 0.62f, 0.55f), true); Feedback(false); }
            }, 30);
            ((RectTransform)go.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(18, 12), new Vector2(-36, 72));
        }

        void DailyObjectivesCard28()
        {
            var s = game.Sim;
            s.EnsureDailyObjectives(DateTime.Now.ToString("yyyy-MM-dd"));
            var card = Card(330);
            var t = UiKit.Label("T", card, "Today's objectives", 36, Palette.InkNavy, true);
            t.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -10), new Vector2(-60, 50));
            for (int i = 0; i < 3; i++)
            {
                int idx = i;
                var label = UiKit.Label("Obj" + i, card, "", 29, Palette.InkNavy, true);
                label.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -70 - i * 82), new Vector2(-330, 46));
                var claim = UiKit.Button("Claim" + i, card, "Claim", Palette.GoldDeep, () =>
                {
                    if (s.ClaimDailyObjective(idx)) { Toast("Objective complete — bonus banked!", Palette.Go); AudioDirector.Instance?.Play(Sfx.Goal); if (store != null) store.FlashIdea28(); }
                    RefreshSheet28();
                }, 28);
                ((RectTransform)claim.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-24, -66 - i * 82), new Vector2(240, 64));
                _sheetRefresh.Add(() =>
                {
                    if (idx >= s.DailyObjectives.Objectives.Count) { label.text = ""; claim.gameObject.SetActive(false); return; }
                    var o = s.DailyObjectives.Objectives[idx];
                    double prog = s.DailyProgress(o);
                    label.text = o.claimed ? $"{o.Label} — done ✓" : $"{o.Label}: {(int)Math.Min(prog, o.target)} of {(int)o.target} · +{UiKit.Money(o.reward)}";
                    claim.gameObject.SetActive(!o.claimed);
                    claim.interactable = prog >= o.target;
                });
            }
        }

        static readonly string[] AutoTargetNames28 = { "A Little", "Plenty", "Lots" };

        void DepartmentRuleCard28(int dept)
        {
            var s = game.Sim;
            var sb = s.Sandbox;
            var def = s.E.departments[dept];
            var card = Card(168);
            var t = UiKit.Label("T", card, def.name, 33, Palette.InkNavy, true);
            t.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(30, -8), new Vector2(-60, 46));
            var row = UiKit.Rect("Row", card);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 12), new Vector2(-36, 72));
            UiKit.HStack(row, 10);
            var style = UiKit.Button("Style", row, "", Palette.MaroonBright, () =>
            {
                s.SetFixtureStyle(dept, sb.FixtureStyle[dept] == 0 ? 1 : 0);
                AudioDirector.Instance?.Play(Sfx.Tap); RefreshSheet28();
            }, 26);
            var helper = UiKit.Button("Helper", row, "", Palette.MaroonBright, () =>
            {
                sb.HelperDept[dept] = !sb.HelperDept[dept];
                AudioDirector.Instance?.Play(Sfx.Tap); RefreshSheet28();
            }, 26);
            var auto = UiKit.Button("Auto", row, "", Palette.MaroonBright, () =>
            {
                sb.AutoTarget[dept] = (sb.AutoTarget[dept] + 1) % 3;
                AudioDirector.Instance?.Play(Sfx.Tap); RefreshSheet28();
            }, 26);
            _sheetRefresh.Add(() =>
            {
                style.SetText(sb.FixtureStyle[dept] == 1 ? "Premium shelves" : "Standard shelves");
                style.SetColor(sb.FixtureStyle[dept] == 1 ? Palette.GoldDeep : Palette.MaroonBright);
                helper.SetText(sb.HelperDept[dept] ? "Helper restocks" : "I do it myself");
                helper.SetColor(sb.HelperDept[dept] ? Palette.MaroonBright : Palette.GoldDeep);
                auto.SetText("Keep: " + AutoTargetNames28[sb.AutoTarget[dept]]);
            });
        }
    }
}
