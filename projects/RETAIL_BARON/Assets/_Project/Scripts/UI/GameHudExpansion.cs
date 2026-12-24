using System;
using System.Linq;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.UI
{
    public partial class GameHud
    {
        void RefreshOpenSheet()
        {
            var kind = _open;
            Toggle(SheetKind.None);
            Toggle(kind);
        }

        bool ManageStore(StoreSimulation selected, Func<bool> action)
        {
            game.Company.PublishActive(game.Flagship, game.Sim);
            game.Company.RefreshActive(game.Flagship, selected);
            bool ok = action();
            game.Company.PublishActive(game.Flagship, selected);
            game.Company.RefreshActive(game.Flagship, game.Sim);
            if (ok) game.Save();
            Feedback(ok, false);
            return ok;
        }

        void TeamRosterCards(StoreSimulation selected)
        {
            selected.SyncStaff();
            foreach (var person in selected.Staff.ToArray())
            {
                var member = person;
                var card = Card(300);
                var title = UiKit.Label("Title", card, "", 32, Palette.InkNavy, true);
                title.rectTransform.Stretch(28, 28, 12, 160);
                int number = selected.Staff.Where(x => x.Role == member.Role).ToList().IndexOf(member) + 1;
                _sheetRefresh.Add(() => title.text = $"{selected.StoreName} - {member.Role} {number}\nSkill {member.skill:0} / speed {member.speed:0} / morale {member.morale:0} / XP {member.xp:0}\n{(member.offDuty ? "Off duty - resting, no wages" : "On duty - working and earning wages")}");
                var duty = UiKit.Button("Duty", card, member.offDuty ? "Start shift" : "Rest", Palette.Go, () =>
                { if (ManageStore(selected, () => selected.SetStaffDuty(member, member.offDuty))) RefreshOpenSheet(); }, 30);
                ((RectTransform)duty.transform).Anchor(new Vector2(0, 0), new Vector2(.5f, 0), new Vector2(0, 0), new Vector2(28, 18), new Vector2(-36, 90));
                var dismiss = UiKit.Button("Dismiss", card, "Dismiss", Palette.MaroonBright, () =>
                    ShowModal("Dismiss this worker?", "This worker leaves the team. Their experience is not kept. A new hire starts fresh.", "Dismiss", () =>
                    { if (ManageStore(selected, () => selected.DismissStaff(member))) RefreshOpenSheet(); }, "Keep worker"), 30);
                ((RectTransform)dismiss.transform).Anchor(new Vector2(.5f, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-28, 18), new Vector2(-36, 90));
            }
        }

        void CompanyExpansionCards()
        {
            var intro = Card(230);
            var label = UiKit.Label("Milestones", intro, "", 29, Palette.InkNavy, true);
            label.rectTransform.Stretch(28, 28, 12, 12);
            _sheetRefresh.Add(() => label.text = $"Company title: {game.Flagship.CompanyGrowthTitle}\nOne-time rewards: 2 stores $250; 3 stores $750; 6 stores $2,500; first full-line store $1,000.\nRewards claimed: {game.Flagship.ClaimedMilestones.Count} of 4. Visit a store to use the full Build, products, prices and staff controls there.");
            foreach (var branch in game.Company.Branches)
            {
                var selected = branch;
                var card = Card(170);
                var hire = UiKit.Button("BranchGuard", card, "", Palette.GoldDeep, () =>
                { if (ManageStore(selected, () => selected.TryHireGuard())) RefreshOpenSheet(); }, 29);
                ((RectTransform)hire.transform).Stretch(28, 28, 12, 12);
                _sheetRefresh.Add(() => { hire.SetText($"{selected.StoreName} - hire guard {UiKit.Money(StoreSimulation.GuardHireCost)} ({selected.GuardCount}/{selected.MaxGuardsNow})"); hire.interactable = selected.CanHireGuard && game.Flagship.AutoSpendableCash >= StoreSimulation.GuardHireCost; });
            }
            CompanyHiringCard(game.Flagship);
            TeamRosterCards(game.Flagship);
            foreach (var branch in game.Company.Branches) { CompanyHiringCard(branch); TeamRosterCards(branch); }
        }

        void CompanyHiringCard(StoreSimulation selected)
        {
            var card = Card(250);
            var title = UiKit.Label("Team", card, selected.StoreName + " - add to the team", 32, Palette.InkNavy, true);
            title.rectTransform.Stretch(28, 28, 14, 160);
            var row = UiKit.Rect("Hire", card);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(.5f, 0), new Vector2(0, 16), new Vector2(-56, 110));
            UiKit.HStack(row, 8);
            foreach (var role in new[] { StaffRole.Cashier, StaffRole.Stocker, StaffRole.Manager, StaffRole.Guard, StaffRole.Janitor })
            {
                var hireRole = role;
                var button = UiKit.Button("Hire" + role, row, "", Palette.GoldDeep, () =>
                {
                    if (ManageStore(selected, () => hireRole == StaffRole.Manager ? selected.TryHireManager()
                        : hireRole == StaffRole.Guard ? selected.TryHireGuard()
                        : hireRole == StaffRole.Janitor ? selected.TryHireJanitor(out _)
                        : selected.TryBuyUpgrade(hireRole == StaffRole.Cashier ? UpgradeId.Cashier : UpgradeId.Stocker))) RefreshOpenSheet();
                }, 25);
                _sheetRefresh.Add(() =>
                {
                    double price = hireRole == StaffRole.Manager ? StoreSimulation.ManagerHireCost
                        : hireRole == StaffRole.Guard ? StoreSimulation.GuardHireCost
                        : hireRole == StaffRole.Janitor ? StoreSimulation.JanitorHireCost
                        : selected.UpgradeCost(hireRole == StaffRole.Cashier ? UpgradeId.Cashier : UpgradeId.Stocker);
                    bool allowed = hireRole == StaffRole.Manager ? selected.CanHireManager : hireRole == StaffRole.Guard ? selected.CanHireGuard : hireRole == StaffRole.Janitor ? selected.CanHireJanitor
                        : !selected.UpgradeMaxed(hireRole == StaffRole.Cashier ? UpgradeId.Cashier : UpgradeId.Stocker);
                    button.SetText(hireRole + "\n" + UiKit.Money(price));
                    button.interactable = allowed && game.Flagship.AutoSpendableCash >= price;
                });
            }
        }

        void ProductPriceCards()
        {
            foreach (var item in game.Sim.Shelves.Where(x => x.Product != null).Select(x => x.Product).Distinct())
            {
                var product = item;
                var card = Card(230);
                var label = UiKit.Label("Price", card, "", 30, Palette.InkNavy, true);
                label.rectTransform.Stretch(28, 28, 14, 110);
                _sheetRefresh.Add(() => label.text = $"{product.name}: {UiKit.Money(game.Sim.PriceOf(product))} ({game.Sim.ProductPriceMultiplier(product) * 100:0}%)\nA product override replaces its department dial. Higher prices reduce demand.");
                var row = UiKit.Rect("Steps", card);
                row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(.5f, 0), new Vector2(0, 16), new Vector2(-56, 84));
                UiKit.HStack(row, 10);
                UiKit.Button("Less", row, "- 5%", Palette.Cream, () => { game.Sim.SetProductPrice(product, game.Sim.ProductPriceMultiplier(product) - game.Sim.E.priceStep); Feedback(true, false); }, 30);
                UiKit.Button("Default", row, "Use department", Palette.MaroonBright, () => { game.Sim.ResetProductPrice(product); Feedback(true, false); }, 28);
                UiKit.Button("More", row, "+ 5%", Palette.Go, () => { game.Sim.SetProductPrice(product, game.Sim.ProductPriceMultiplier(product) + game.Sim.E.priceStep); Feedback(true, false); }, 30);
            }
        }

        void MarketCards()
        {
            var card = Card(370);
            var label = UiKit.Label("Standings", card, "", 30, Palette.InkNavy, true);
            label.rectTransform.Stretch(28, 28, 14, 14);
            _sheetRefresh.Add(() =>
            {
                var standings = RegionalMarket.Standings(game.Flagship, game.Company);
                label.text = "Regional standings - local game companies\n" + string.Join("\n", standings.Select((x, i) => $"{i + 1}. {x.Name}: {UiKit.Money(x.Value)}"))
                    + "\nAuctions last 60 seconds of live play. Bids hold cash. Losing bids are refunded. Auctions pause while the app is closed.";
            });
        }

        void OutfitCards()
        {
            var card = Card(250);
            var label = UiKit.Label("Outfit", card, "Baron wardrobe", 34, Palette.InkNavy, true);
            label.rectTransform.Stretch(28, 28, 14, 160);
            var row = UiKit.Rect("Choices", card);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(.5f, 0), new Vector2(0, 16), new Vector2(-56, 120));
            UiKit.HStack(row, 10);
            foreach (string value in new[] { "Auto", "Classic", "Shopkeeper", "Ceremonial", "Winter" })
            {
                string outfit = value;
                UiKit.Button("Outfit_" + outfit, row, outfit, Palette.MaroonBright, () => { game.Sim.SetBaronOutfit(outfit); game.Save(); Feedback(true, false); }, 25);
            }
        }

        void TillCards()
        {
            var card = Card(200);
            var buy = UiKit.Button("BuyTill", card, "Another till - $250", Palette.GoldDeep, () =>
            {
                if (game.Sim.TryBuyTill(out var reason)) { Feedback(true); RefreshOpenSheet(); }
                else Toast(reason, Palette.InkNavySoft, true);
            }, 30);
            ((RectTransform)buy.transform).Stretch(28, 28, 14, 14);
            for (int n = 1; n < game.Sim.TillCount; n++)
            {
                int index = n;
                var item = Card(280);
                var label = UiKit.Label("Till", item, "", 30, Palette.InkNavy, true);
                label.rectTransform.Stretch(28, 28, 12, 130);
                _sheetRefresh.Add(() => { var p = game.Sim.ExtraTills[index - 1]; label.text = $"Till {index + 1} - grid {p.x}, {p.z}, facing {p.rotation + 1}\nArrow buttons move one grid cell. Rotate turns the till."; });
                var row = UiKit.Rect("Moves", item);
                row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(.5f, 0), new Vector2(0, 16), new Vector2(-56, 90));
                UiKit.HStack(row, 8);
                foreach (var move in new[] { ("Left", -1, 0, 0), ("Right", 1, 0, 0), ("Up", 0, 1, 0), ("Down", 0, -1, 0), ("Rotate", 0, 0, 1) })
                {
                    var direction = move;
                    UiKit.Button("Move" + direction.Item1, row, direction.Item1, Palette.MaroonBright, () =>
                    {
                        var p = game.Sim.ExtraTills[index - 1];
                        bool ok = game.Sim.TryArrangeTill(index, p.x + direction.Item2, p.z + direction.Item3, p.rotation + direction.Item4, out var why);
                        if (!ok) Toast(why, Palette.InkNavySoft, true);
                        Feedback(ok, false);
                    }, 24);
                }
            }
        }
    }
}
