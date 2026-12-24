using System;
using System.Collections.Generic;
using System.Linq;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.UI
{
    /// <summary>
    /// RB-U03 — the Company sheet (More → Your Company): the flagship and its branch
    /// stores in the existing CEO-approved layout. Branches are managed, not visited:
    /// restock, expand, staff up and add stocked fixtures, all charged once against the
    /// one company wallet with the reserve and bills protected. Opening a branch shows
    /// its full invoice up front and verifies that exact quote when tapped.
    /// </summary>
    public partial class GameHud
    {
        void CompanyCards()
        {
            var s = game.Flagship;
            var company = game.Company;

            var intro = Card(230);
            var introTitle = UiKit.Label("Title", intro, "Your company", 40, Palette.InkNavy, true);
            introTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-56, 56));
            var introBody = UiKit.Label("Body", intro, "", 30, Palette.InkNavySoft);
            introBody.rectTransform.Stretch(28, 28, 66, 14);
            _sheetRefresh.Add(() =>
            {
                var sim = game.Flagship;
                var g = company.Growth(sim);
                introBody.text =
                    $"{g.openStores} of {1 + Company.BranchSlotsForRank(sim.Tier)} stores open · {g.stockedDepartments} {(g.stockedDepartments == 1 ? "department" : "departments")} stocked · {g.served} {(g.served == 1 ? "customer" : "customers")} served\n" +
                    $"Stock across the company: {UiKit.Money(company.InventoryCost(sim))}\n" +
                    "Every store shares one till, one set of books and one warehouse.";
            });

            StoreCard(s, null);
            if (company != null)
                foreach (var b in company.Branches) StoreCard(s, b);

            OpenBranchCards(s, company);
            CompanyExpansionCards();
        }

        void StoreCard(StoreSimulation main, StoreSimulation store)
        {
            bool flagship = store == null;
            var st = flagship ? main : store;
            var card = Card(flagship ? 280 : 650);
            var name = UiKit.Label("Name", card, "", 38, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-56, 54));
            var info = UiKit.Label("Info", card, "", 29, Palette.InkNavySoft);
            info.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -66), new Vector2(-56, 108));
            _sheetRefresh.Add(() =>
            {
                name.text = (flagship ? "★ " : "") + (string.IsNullOrWhiteSpace(st.StoreName) ? (flagship ? "Your store" : "Branch") : st.StoreName);
                int stocked = st.Shelves.Count(x => x.Placed && x.Assigned);
                // RB-U06: the store's department report (GPT G04) — stocked departments,
                // the variety basket bonus and the Superstore state, per store.
                string variety = st.StockedDepartmentCount + " of " + st.E.departments.Count + " departments stocked";
                if (st.CrossShopBonus > 0) variety += $" · baskets +{st.CrossShopBonus * 100:0}%";
                if (st.IsSuperstorePlus) variety += " · SUPERSTORE+";
                else if (st.IsSuperstore) variety += " · SUPERSTORE";
                // RB-W5: the Rank 8 company title rides the flagship's card.
                string title = flagship && st.CompanyTitle != null ? $" · {st.CompanyTitle} company" : "";
                info.text = $"{st.E.tiers[st.Tier - 1].name}{title} · {st.Served} served · {stocked} fixtures stocked · stock {UiKit.Money(st.Shelves.Sum(x => x.StockCost))}\n{variety}";
            });
            var visit = UiKit.Button("Visit", card, game.Sim == st ? "You are here" : "Visit and arrange store", Palette.Go, () => { Toggle(SheetKind.None); if (game.VisitBranch(st)) Toast("Visiting " + st.StoreName, Palette.Go); }, 28);
            ((RectTransform)visit.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(28, flagship ? 12 : 390), new Vector2(-56, 72));
            if (flagship) return;

            var restock = UiKit.Button("Restock", card, "Restock", Palette.GoldDeep, () =>
            {
                bool ok = ManageStore(game.Flagship, () => game.Company.TryRestock(game.Flagship, st));
                if (ok) Toast(st.StoreName + " restocked", Palette.Go);
                Feedback(ok, false);
            }, 32);
            ((RectTransform)restock.transform).Anchor(new Vector2(0, 0), new Vector2(0.5f, 0), new Vector2(0, 0), new Vector2(28, 286), new Vector2(-36, 96));
            var expand = UiKit.Button("Expand", card, "", Palette.Candy, () =>
            {
                bool ok = ManageStore(game.Flagship, () => game.Company.TryExpandBranch(game.Flagship, st, st.Tier));
                if (ok) Toast(st.StoreName + " grew to " + st.E.tiers[st.Tier - 1].name + "!", Palette.GoldDeep);
                Feedback(ok);
            }, 32);
            ((RectTransform)expand.transform).Anchor(new Vector2(0.5f, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-28, 286), new Vector2(-36, 96));
            _sheetRefresh.Add(() =>
            {
                bool maxed = st.Tier >= st.E.tiers.Count;
                expand.SetText(maxed ? "Biggest size" : "Expand " + UiKit.Money(st.ExpandCost));
                expand.interactable = !maxed && game.Flagship.AutoSpendableCash >= st.ExpandCost;
                expand.Highlight = expand.interactable;
                restock.interactable = st.Shelves.Any(x => x.Placed && x.Product != null && x.Stock < x.MaxStock);
            });

            StaffButton(card, st, UpgradeId.Cashier, 0);
            StaffButton(card, st, UpgradeId.Stocker, 1);

            // RB-W3: the branch's own manager — same card copy as the flagship's.
            var mgr = UiKit.Button("Manager", card, "", Palette.Walnut, () =>
            {
                bool ok = ManageStore(game.Flagship, () => game.Company.TryHireManager(game.Flagship, st));
                if (ok) Toast(st.StoreName + " has a manager — bills, stock and tidying are handled", Palette.Go);
                Feedback(ok);
            }, 30);
            ((RectTransform)mgr.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(28, 104), new Vector2(-56, 80));
            _sheetRefresh.Add(() =>
            {
                mgr.SetText(st.HasManager ? "Manager on duty — pays bills, orders stock, keeps it tidy"
                    : st.Tier < StoreSimulation.ManagerUnlockTier ? $"Manager — unlocks at {st.E.tiers[StoreSimulation.ManagerUnlockTier - 1].name}"
                    : $"Manager — pays bills, orders stock, keeps the store tidy · {UiKit.Money(StoreSimulation.ManagerHireCost)}");
                mgr.interactable = st.CanHireManager && game.Flagship.AutoSpendableCash >= StoreSimulation.ManagerHireCost;
            });

            // Add-fixture buttons: one per fixture kind this branch already runs, stocked
            // with the same goods — growing the store's own specialization.
            var kinds = new List<(FixtureKind kind, int productIdx)>();
            foreach (var sh in st.Shelves)
                if (sh.Product != null && !kinds.Exists(k => k.kind == sh.Fixture)) kinds.Add((sh.Fixture, sh.ProductIdx));
            for (int i = 0; i < Math.Min(2, kinds.Count); i++)
            {
                var (kind, productIdx) = kinds[i];
                var add = UiKit.Button("AddFixture", card, "", Palette.MaroonBright, () =>
                {
                    double quote = game.Company.BranchFixtureQuote(st, kind, productIdx);
                    string why = null;
                    bool ok = ManageStore(game.Flagship, () => game.Company.TryAddBranchFixture(game.Flagship, st, kind, productIdx, quote, out why));
                    if (ok) Toast("New " + StoreSimulation.FixtureLabel(kind) + " stocked at " + st.StoreName, Palette.Go);
                    else if (!string.IsNullOrEmpty(why)) Toast(why, Palette.InkNavySoft, true);
                    Feedback(ok);
                }, 28);
                ((RectTransform)add.transform).Anchor(new Vector2(i * 0.5f, 0), new Vector2((i + 1) * 0.5f, 0), new Vector2(i * 0.5f, 0), new Vector2(i == 0 ? 28 : 8, 16), new Vector2(i == 0 ? -36 : -44, 76));
                _sheetRefresh.Add(() =>
                {
                    double q = game.Company.BranchFixtureQuote(st, kind, productIdx);
                    add.SetText($"+ {StoreSimulation.FixtureLabel(kind)} {UiKit.Money(q)}");
                    add.interactable = !double.IsInfinity(q) && game.Flagship.AutoSpendableCash >= q && st.Shelves.Count < st.MaxShelvesNow;
                });
            }
        }

        void StaffButton(RectTransform card, StoreSimulation branch, UpgradeId id, int column)
        {
            var btn = UiKit.Button("Staff_" + id, card, "", Palette.Walnut, () =>
            {
                bool ok = ManageStore(game.Flagship, () => game.Company.TryUpgradeBranch(game.Flagship, branch, id, branch.Upg[id]));
                Feedback(ok);
            }, 30);
            ((RectTransform)btn.transform).Anchor(new Vector2(column * 0.5f, 0), new Vector2((column + 1) * 0.5f, 0), new Vector2(column * 0.5f, 0), new Vector2(column == 0 ? 28 : 8, 196), new Vector2(column == 0 ? -36 : -44, 80));
            _sheetRefresh.Add(() =>
            {
                bool maxed = branch.UpgradeMaxed(id);
                int cost = maxed ? 0 : branch.UpgradeCost(id);
                btn.SetText(maxed ? $"{id} MAX" : $"{id} Lv {branch.Upg[id]} · {UiKit.Money(cost)}");
                btn.interactable = !maxed && game.Flagship.AutoSpendableCash >= cost;
            });
        }

        void OpenBranchCards(StoreSimulation s, Company company)
        {
            var head = Card(120);
            var headLabel = UiKit.Label("Line", head, "", 32, Palette.InkNavy, true);
            headLabel.rectTransform.Stretch(28, 28, 10, 10);
            _sheetRefresh.Add(() =>
            {
                // RB-W5: branch slots in plain language — how many of how many,
                // and the rank the next slot opens at.
                int slots = Company.BranchSlotsForRank(s.Tier);
                headLabel.text = company == null
                    ? "Your company"
                    : s.Tier < Company.UnlockTier
                        ? $"Open another store from {s.E.tiers[Company.UnlockTier - 1].name} onward."
                        : company.BranchCount >= slots
                            ? $"Branches {company.BranchCount} of {slots} — next slot at Rank {slots + 2}."
                            : $"Branches {company.BranchCount} of {slots} — open another store: one invoice covers the site, fixtures, opening stock and its first cashier and stocker.";
            });
            if (company == null) return;

            for (int i = 0; i < Company.Formats.Count; i++)
            {
                int idx = i;
                var format = Company.Formats[idx];
                double quote = company.Quote(s, idx);
                var card = Card(210);
                var name = UiKit.Label("Name", card, format.Name, 38, Palette.InkNavy, true);
                name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-330, 54));
                var goods = UiKit.Label("Goods", card, string.Join(" · ", format.Goods.Select(g => s.E.products.Find(p => p.id == g.product)?.name ?? g.product)), 28, Palette.InkNavySoft);
                goods.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -68), new Vector2(-330, 46));
                var status = UiKit.Label("Status", card, "", 28, Palette.BaronRed, true);
                status.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(28, 14), new Vector2(-330, 44));
                var open = UiKit.Button("Open", card, "", Palette.GoldDeep, () =>
                {
                    bool ok = ManageStore(game.Flagship, () => game.Company.TryOpen(game.Flagship, idx, quote));
                    if (ok) { Toast(format.Name + " is open for business!", Palette.GoldDeep); AudioDirector.Instance?.Play(Sfx.Franchise); }
                    Feedback(ok);
                }, 30);
                ((RectTransform)open.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(280, 120));
                _sheetRefresh.Add(() =>
                {
                    var sim = game.Flagship;
                    quote = company.Quote(sim, idx);
                    bool locked = sim.Tier < Math.Max(Company.UnlockTier, format.Tier);
                    status.text = locked ? $"Needs your store at {sim.E.tiers[Math.Max(Company.UnlockTier, format.Tier) - 1].name}"
                        : double.IsInfinity(quote) ? "Can't open that store yet"
                        : $"Opens as a {sim.E.tiers[format.Tier - 1].name} store";
                    open.SetText(double.IsInfinity(quote) ? "Locked" : "Open " + UiKit.Money(quote));
                    open.interactable = !locked && game.Company.CanOpen(sim, quote);
                    open.Highlight = open.interactable;
                });
            }
        }
    }
}
