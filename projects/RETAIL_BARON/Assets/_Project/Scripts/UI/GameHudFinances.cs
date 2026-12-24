using System;
using System.Collections.Generic;
using System.Linq;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.UI
{
    /// <summary>
    /// RB-U04 — the Finances sheet (More → Finances): the one company ledger in plain
    /// language, the cash reserve that automatic spending protects, the supplier choice,
    /// and the shared warehouse. No new dock controls; everything lives in the existing
    /// More sheet, per the CEO-approved UI organization.
    /// </summary>
    public partial class GameHud
    {
        void FinancesCards()
        {
            var s = game.Flagship;
            CashCards(s);
            LedgerCards(s);
            TrendsCards(s);
            ReserveCards(s);
            SupplierCards(s);
            WarehouseCards(s);
        }

        void CashCards(StoreSimulation s)
        {
            var card = Card(250);
            var title = UiKit.Label("Title", card, "Cash", 40, Palette.InkNavy, true);
            title.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-56, 56));
            var body = UiKit.Label("Body", card, "", 31, Palette.InkNavySoft);
            body.rectTransform.Stretch(28, 28, 66, 14);
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                body.text =
                    $"In the till: {UiKit.Money(sim.Cash)}\n" +
                    $"Set aside for bills & your cushion: {UiKit.Money(sim.Operations.CommittedCash)}\n" +
                    $"Safe to spend automatically: {UiKit.Money(sim.AutoSpendableCash)}\n" +
                    (sim.Operations.Due > 0
                        ? $"Bills due: {UiKit.Money(sim.Operations.Due)} — paid automatically as cash allows."
                        : "Bills are all paid up.");
            });
        }

        void LedgerCards(StoreSimulation s)
        {
            var card = Card(430);
            var title = UiKit.Label("Title", card, "The books", 40, Palette.InkNavy, true);
            title.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-56, 56));
            var body = UiKit.Label("Body", card, "", 30, Palette.InkNavySoft);
            body.rectTransform.Stretch(28, 28, 66, 14);
            _sheetRefresh.Add(() =>
            {
                var o = game.Sim.Operations;
                body.text =
                    $"Sales: {UiKit.Money(o.Sales)}   ·   Cost of stock sold: {UiKit.Money(o.CostOfGoodsSold)}\n" +
                    $"Gross profit: {UiKit.Money(o.GrossProfit)}\n" +
                    $"Stock bought: {UiKit.Money(o.StockPurchases)}   ·   Stock lost: {UiKit.Money(o.StockLoss)}\n" +
                    $"Wages: {UiKit.Money(o.Wages)}   ·   Rent: {UiKit.Money(o.Rent)}   ·   Utilities: {UiKit.Money(o.Utilities)}\n" +
                    $"Bills paid: {UiKit.Money(o.BillsPaid)}\n" +
                    $"Town income: {UiKit.Money(o.TownIncome)}   ·   Businesses bought: {UiKit.Money(o.AcquisitionSpend)}\n" +
                    $"Operating profit: {UiKit.Money(o.OperatingProfit)}";
            });
        }

        // RB-W2: one compact trends card — this shift vs the last one, per row, with the
        // delta coloured by whether the change is good for the business (LedgerTrends
        // holds the semantics; costs falling is good). No new dock controls.
        void TrendsCards(StoreSimulation s)
        {
            var card = Card(330);
            var title = UiKit.Label("Title", card, "Money trends — this shift vs last shift", 40, Palette.InkNavy, true);
            title.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-56, 56));
            var rows = new List<UnityEngine.UI.Text>();
            for (int i = 0; i < 4; i++)
            {
                var row = UiKit.Label("Row" + i, card, "", 31, Palette.InkNavySoft);
                row.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -76 - i * 56), new Vector2(-56, 50));
                rows.Add(row);
            }
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                var o = sim.Operations;
                var prev = o.PreviousPeriod;
                var cur = o.CurrentPeriod(sim.Cash);
                SetTrendRow(rows[0], "Cash", sim.Cash, prev?.ClosingCash, false);
                SetTrendRow(rows[1], "Revenue", cur.Revenue, prev?.Revenue, false);
                SetTrendRow(rows[2], "Costs", cur.Costs, prev?.Costs, true);
                SetTrendRow(rows[3], "Profit", cur.Profit, prev?.Profit, false);
            });
        }

        void SetTrendRow(UnityEngine.UI.Text row, string name, double current, double? previous, bool lowerIsBetter)
        {
            if (!previous.HasValue)
            {
                row.text = $"{name}: {UiKit.Money(current)}   —   first shift still running";
                row.color = Palette.Muted;
                return;
            }
            double prev = previous.Value;
            // FINAL-2.5 (W6 scan R-1): a display deadband. A sub-dollar delta
            // used to render as a red ▼ "$0" — the sign was real (LedgerTrends
            // is cent-exact and stays untouched) but the amount rounded to
            // nothing, so the row read as "cash fell by nothing, in red".
            // Under a dollar the honest player-facing word is "about the same".
            if (Math.Abs(current - prev) < 1.0)
            {
                row.text = $"{name}: {UiKit.Money(current)}   —   about the same as last shift";
                row.color = Palette.Muted;
                return;
            }
            int good = LedgerTrends.Goodness(current, prev, lowerIsBetter);
            row.text = $"{name}: {UiKit.Money(current)}   {LedgerTrends.Arrow(current, prev)} {UiKit.Money(Math.Abs(current - prev))} vs last shift";
            row.color = good > 0 ? Palette.Go : good < 0 ? Palette.BaronRedBright : Palette.Muted;
        }

        void ReserveCards(StoreSimulation s)
        {
            var card = Card(300);
            var title = UiKit.Label("Title", card, "Safety cushion", 40, Palette.InkNavy, true);
            title.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-56, 56));
            var hint = UiKit.Label("Hint", card, "Stockers, warehouse orders and new stores never spend this. You still can — the game just warns you first.", 27, Palette.InkNavySoft);
            hint.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -72), new Vector2(-56, 84));
            var row = UiKit.Rect("Steps", card);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 18), new Vector2(-56, 76));
            UiKit.HStack(row, 12);
            var presets = new[] { 0.0, 25.0, 100.0, 500.0 };
            var btns = new List<UiButton>();
            foreach (var v in presets)
            {
                double val = v;
                btns.Add(UiKit.Button("Step", row, val == 0 ? "None" : UiKit.Money(val), Palette.MaroonBright, () => { game.Sim.SetCashReserve(val); Feedback(true, false); }, 30));
            }
            _sheetRefresh.Add(() =>
            {
                double cur = game.Sim.Operations.Reserve;
                for (int i = 0; i < btns.Count; i++) btns[i].SetColor(Math.Abs(cur - presets[i]) < 0.005 ? Palette.GoldDeep : Palette.MaroonBright);
            });
        }

        void SupplierCards(StoreSimulation s)
        {
            ToggleRow("Compare suppliers for the best invoice", () => game.Sim.CompareSuppliers, v => game.Sim.CompareSuppliers = v);
            var card = Card(190);
            var body = UiKit.Label("Body", card, "", 29, Palette.InkNavySoft);
            body.rectTransform.Stretch(28, 28, 12, 12);
            _sheetRefresh.Add(() =>
            {
                body.text = game.Sim.CompareSuppliers
                    ? "Restocking compares all three: Standard Supply (list price), Regional Wholesale (5% off + $2 delivery) and Bulk Direct (12% off + $4.50, 12+ units). The cheapest invoice wins."
                    : "Restocking buys from Standard Supply at list price. Turn comparison on to let Regional Wholesale and Bulk Direct bid for your orders.";
            });
        }

        void WarehouseCards(StoreSimulation s)
        {
            var card = Card(360);
            var title = UiKit.Label("Title", card, "Warehouse", 40, Palette.InkNavy, true);
            title.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-56, 56));
            var body = UiKit.Label("Body", card, "", 30, Palette.InkNavySoft);
            body.rectTransform.Stretch(28, 28, 66, 110);
            var upgrade = UiKit.Button("Upgrade", card, "", Palette.GoldDeep, () =>
            {
                if (game.Sim.TryUpgradeWarehouse()) { Toast($"Warehouse upgraded — now a {game.Sim.Warehouse.TierName}", Palette.Go); Feedback(true); }
                else Feedback(false);
            }, 30);
            upgrade.OnRefused = () => { Toast("Not enough cash for the next warehouse tier yet.", Palette.InkNavySoft, true); Feedback(false); };
            ((RectTransform)upgrade.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 14), new Vector2(-56, 84));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                var w = sim.Warehouse;
                body.text = $"{w.TierName} · Storage: {w.Used} of {w.Capacity} units · worth {UiKit.Money(w.Value)}\n" +
                    $"Ready to use: {w.ReadyUnits}   ·   On the way: {w.IncomingUnits}\n" +
                    "Ready stock moves to shelves first when you restock — it is already paid for.\n" +
                    (w.Level >= WarehouseState.MaxLevel
                        ? "Top tier — deliveries arrive faster here."
                        : $"Next: {WarehouseState.NameFor(w.Level + 1)} — {WarehouseState.CapacityFor(w.Level + 1)} units" + (w.Level + 1 >= WarehouseState.MaxLevel ? ", and faster deliveries." : "."));
                double cost = w.NextTierCost;
                upgrade.SetText(cost > 0 ? $"Upgrade · {UiKit.Money(cost)}" : "Top tier");
                upgrade.interactable = cost > 0 && sim.Cash >= cost;
                upgrade.Highlight = upgrade.interactable;
            });

            // One order card per product stocked anywhere in the company.
            var seen = new HashSet<string>();
            foreach (var shelf in s.Shelves)
            {
                if (shelf.Product == null || !seen.Add(shelf.Product.id)) continue;
                WarehouseProductCard(shelf.Product);
            }
            if (game.Company != null)
                foreach (var branch in game.Company.Branches)
                    foreach (var shelf in branch.Shelves)
                        if (shelf.Product != null && seen.Add(shelf.Product.id)) WarehouseProductCard(shelf.Product);
        }

        void WarehouseProductCard(ProductDef p)
        {
            var card = Card(170);
            var name = UiKit.Label("Name", card, p.name, 36, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -12), new Vector2(-330, 52));
            var stock = UiKit.Label("Stock", card, "", 29, Palette.InkNavySoft);
            stock.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -66), new Vector2(-330, 46));
            var order = UiKit.Button("Order", card, "", Palette.GoldDeep, () =>
            {
                bool ok = ManageStore(game.Flagship, () => game.Company.TryOrder(game.Flagship, p));
                if (ok) Toast($"Ordered {WarehouseState.BatchSize} {p.name} for the warehouse", Palette.Go);
                Feedback(ok);
            }, 30);
            order.OnRefused = () => { Toast("Not enough spendable cash, or the warehouse is full.", Palette.InkNavySoft, true); Feedback(false); };
            ((RectTransform)order.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(280, 110));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                var w = sim.Warehouse;
                int ready = w.Ready(p.id), incoming = w.Incoming(p.id);
                stock.text = $"In warehouse: {ready} ready" + (incoming > 0 ? $", {incoming} on the way" : "");
                var q = game.Company != null ? game.Company.WarehouseQuote(game.Flagship, p) : sim.WarehouseOrderQuote(p);
                order.SetText(q.Units > 0 ? $"Order {q.Units} · {UiKit.Money(q.Total)}" : "Warehouse full");
                order.interactable = q.Units > 0 && q.Total <= sim.AutoSpendableCash;
                order.Highlight = order.interactable;
            });
        }
    }
}
