using System;
using System.Collections.Generic;
using System.Linq;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-U03 — the ONE company ownership system (GPT company design, reimplemented in the
    /// canonical architecture on the Muse franchise foundation). The flagship store owns
    /// branch stores — RB-W5: up to five, unlocked one per rank from Rank 2
    /// (BranchSlotsForRank); the cap gates OPENING, never ownership, so a restored
    /// company keeps every branch it already has. A branch is a real headless StoreSimulation that trades
    /// on its own layout, staff and prices — but there is only ever one wallet, one ledger,
    /// one warehouse and one supplier choice: the flagship's. Before a branch ticks or is
    /// touched, <see cref="Attach"/> points it at the flagship's shared state; afterwards
    /// <see cref="Publish"/> writes the shared cash back. Everything runs sequentially on
    /// the game thread, so no two stores ever spend the same dollar.
    ///
    /// Branches open from tier 2 in fixed specializations (a starter assortment is a recipe,
    /// not a restriction — branches can be expanded and re-fixtured afterwards). Opening is
    /// one verified invoice: site fee + the tier's expansion costs + fixtures + opening
    /// stock + a cashier and a stocker, charged once against spendable cash. Branch growth
    /// never pays the flagship's rank-up gifts or goal rewards, and Town businesses belong
    /// to the flagship alone. Acquisitions stay the flagship's existing rival buyouts
    /// (StoreSimulation.TryBuyout), which now book into the shared ledger.
    /// </summary>
    public sealed class Company
    {
        /// <summary>RB-W5: the hard cap on branches a company can ever hold
        /// (and the restore cap — ownership is never cut by the rank gate).</summary>
        public const int MaxBranches = 5, UnlockTier = 2;
        public const double SiteCost = 2500;

        /// <summary>RB-W5 — branch slots by flagship rank: slot 1 at Rank 2
        /// (the U03 unlock), then one more per rank — 2 at Rank 3, 3 at Rank 4,
        /// 4 at Rank 5, 5 at Rank 6; Ranks 7–8 keep 5. Below Rank 2, none.</summary>
        public static int BranchSlotsForRank(int rank) => rank < UnlockTier ? 0 : Math.Min(MaxBranches, rank - 1);

        readonly List<StoreSimulation> _branches = new List<StoreSimulation>();
        public IReadOnlyList<StoreSimulation> Branches => _branches;
        public int BranchCount => _branches.Count;
        /// <summary>Total stores in the company, flagship included.</summary>
        public int Count => 1 + _branches.Count;
        public bool OwnsBranch(StoreSimulation b) => b != null && _branches.Contains(b);
        public void PublishActive(StoreSimulation main, StoreSimulation active)
        {
            if (OwnsBranch(active)) Publish(main, active);
        }
        public void RefreshActive(StoreSimulation main, StoreSimulation active)
        {
            if (OwnsBranch(active)) Attach(main, active);
        }
        public bool AnyBranchTrading => _branches.Any(b => b.Upg[UpgradeId.Cashier] > 0 && b.Shelves.Any(s => s.Placed && s.Product != null && s.Stock > 0));

        /// <summary>Company-wide stock value: the flagship figure already includes the
        /// shared warehouse once; branches add only their own shelves.</summary>
        public double InventoryCost(StoreSimulation main) => StoreSimulation.RoundMoney(main.InventoryCost + _branches.Sum(b => b.Shelves.Sum(s => s.StockCost)));

        /// <summary>Derived company achievements (never cash rewards): stores open,
        /// distinct stocked departments, full-line tier-5 stores, customers served.</summary>
        public (int openStores, int stockedDepartments, int fullLineStores, int served) Growth(StoreSimulation main)
        {
            int stores = 0, fullLine = 0, served = 0;
            var departments = new HashSet<int>();
            void Add(StoreSimulation s)
            {
                if (!s.StoreOpen) return;
                stores++; served += s.Served;
                if (s.Tier >= 5 && StockedDepartments(s) >= s.UnlockedDepartmentCount) fullLine++; // RB-2.8: full line = every department the store's rank unlocks
                foreach (var shelf in s.Shelves)
                    if (shelf.Placed && shelf.Assigned && shelf.Stock > 0) departments.Add(s.DeptIndexOfProduct(shelf.Product));
            }
            Add(main);
            foreach (var branch in _branches) Add(branch);
            return (stores, departments.Count, fullLine, served);
        }

        static int StockedDepartments(StoreSimulation s)
        {
            var set = new HashSet<int>();
            foreach (var shelf in s.Shelves)
                if (shelf.Placed && shelf.Assigned && shelf.Stock > 0) set.Add(s.DeptIndexOfProduct(shelf.Product));
            return set.Count;
        }

        // ------------------------------------------------------------ branch formats
        /// <summary>A branch specialization: the store size it opens at and the stocked
        /// fixtures it opens with. The player can grow and re-fixture it afterwards.</summary>
        public sealed class BranchFormat
        {
            public readonly string Name;
            public readonly int Tier;
            public readonly (FixtureKind kind, string product)[] Goods;
            public BranchFormat(string name, int tier, params (FixtureKind kind, string product)[] goods)
            { Name = name; Tier = tier; Goods = goods; }
        }

        public static readonly IReadOnlyList<BranchFormat> Formats = new BranchFormat[]
        {
            new BranchFormat("Fresh market", 1, (FixtureKind.ProduceTable, "apples"), (FixtureKind.ProduceTable, "greens")),
            new BranchFormat("Grocery", 2, (FixtureKind.ProduceTable, "apples"), (FixtureKind.OpenShelf, "cereal"), (FixtureKind.Fridge, "frostpeas")),
            new BranchFormat("Bakery", 3, (FixtureKind.BakeryCase, "bread"), (FixtureKind.BakeryCase, "pastry")),
            new BranchFormat("Electronics", 3, (FixtureKind.ElectronicsRack, "headphones"), (FixtureKind.ElectronicsRack, "speaker")),
            new BranchFormat("Auto shop", 4, (FixtureKind.AutoRack, "oil"), (FixtureKind.AutoRack, "tire")),
            new BranchFormat("Garden shop", 4, (FixtureKind.GardenBench, "seedlings"), (FixtureKind.GardenBench, "tools")),
            new BranchFormat("Department store", 4, (FixtureKind.ProduceTable, "apples"), (FixtureKind.OpenShelf, "cereal"), (FixtureKind.GardenBench, "tools")),
            new BranchFormat("Superstore", 5, (FixtureKind.ProduceTable, "apples"), (FixtureKind.OpenShelf, "cereal"), (FixtureKind.BakeryCase, "bread"), (FixtureKind.ElectronicsRack, "headphones"), (FixtureKind.Fridge, "frostpeas"), (FixtureKind.OpenShelf, "honey"), (FixtureKind.AutoRack, "oil"), (FixtureKind.GardenBench, "tools"),
                // RB-2.8: the full line at Rank 5 also carries the expansion departments Rank 5 unlocks.
                (FixtureKind.OpenShelf, "x28_toyblocks"), (FixtureKind.GardenBench, "x28_dogkibble"), (FixtureKind.OpenShelf, "x28_nappies"), (FixtureKind.OpenShelf, "x28_shampoo"), (FixtureKind.GardenBench, "x28_yogamat"), (FixtureKind.OpenShelf, "x28_candleset")),
        };

        StoreSimulation Starter(StoreSimulation main, int formatIndex)
        {
            if (formatIndex < 0 || formatIndex >= Formats.Count) return null;
            var format = Formats[formatIndex];
            if (main.Tier < Math.Max(UnlockTier, format.Tier) || format.Tier > main.E.tiers.Count) return null;
            // The original two-fixture branch is retained exactly (the classic start).
            var b = formatIndex == 0 ? StoreSimulation.NewGameClassic(main.E) : new StoreSimulation(main.E);
            b.Tier = format.Tier;
            b.HighestRankBonused = b.E.tiers.Count; // branch growth never pays flagship rank gifts
            b.RefreshGridFloor();
            if (formatIndex != 0)
            {
                foreach (var line in format.Goods)
                {
                    if (b.Shelves.Count >= b.MaxShelvesNow || b.FixtureDefOf(line.kind) == null) return null;
                    int idx = b.E.products.FindIndex(p => p.id == line.product);
                    if (idx < 0) return null;
                    var sh = b.CreateFixtureShelf(line.kind);
                    if (!b.AssignProduct(sh, idx, out _)) return null;
                    sh.AddStock(sh.MaxStock, StoreSimulation.RoundMoney(sh.MaxStock * sh.Product.unitCost));
                }
                if (!b.QuickLayout() || b.Shelves.Any(sh => !sh.Placed)) return null;
            }
            b.GoalIdx = main.E.goals.Count; // branches never earn the flagship's goal rewards
            b.FtueStep = FtueTracker.DoneStep;
            b.CashierCoachShown = b.CameraCoachShown = true;
            b.StoreOpen = true;
            b.SetupDone = true;
            b.IsBranch = true;
            string name = format.Name;
            int n = 2;
            while (main.StoreName == name || _branches.Any(x => x.StoreName == name)) name = format.Name + " " + n++;
            b.StoreName = name;
            return b;
        }

        double OpeningCost(StoreSimulation b) => StoreSimulation.RoundMoney(SiteCost
            + b.E.tiers.Skip(1).Take(b.Tier - 1).Sum(t => (double)t.expandCost)
            + b.Shelves.Sum(s => (double)(b.FixtureDefOf(s.Fixture)?.cost ?? 0) + s.StockCost)
            + b.UpgradeCost(UpgradeId.Cashier) + b.UpgradeCost(UpgradeId.Stocker));

        /// <summary>The full opening invoice for a format, or +Infinity when it can't open yet.</summary>
        public double Quote(StoreSimulation main, int formatIndex = 0)
        {
            var b = Starter(main, formatIndex);
            return b == null ? double.PositiveInfinity : OpeningCost(b);
        }

        public bool CanOpen(StoreSimulation main, double quote) => main != null && main.StoreOpen && main.Tier >= UnlockTier && _branches.Count < BranchSlotsForRank(main.Tier) && quote > 0 && !double.IsInfinity(quote) && main.AutoSpendableCash >= quote;

        /// <summary>Open a branch. The quote is verified against the one shown to the player:
        /// if the price moved since the sheet was drawn, nothing is charged.</summary>
        public bool TryOpen(StoreSimulation main, int formatIndex = 0, double? expectedQuote = null)
        {
            if (main == null || !main.StoreOpen || main.Tier < UnlockTier || _branches.Count >= BranchSlotsForRank(main.Tier)) return false;
            var b = Starter(main, formatIndex);
            if (b == null) return false;
            double quote = OpeningCost(b);
            if ((expectedQuote.HasValue && expectedQuote.Value != quote) || !CanOpen(main, quote)) return false;
            if (b.ValidateLayout() != null || b.Shelves.Any(s => s.Product == null || s.Stock <= 0 || !s.Placed)) return false;
            // The branch starter's temporary cash is not company capital: seed it with
            // exactly the two hires' cost, hire through the normal path, then charge the
            // flagship the single opening invoice (site + fixtures + stock + staff).
            b.Cash = b.UpgradeCost(UpgradeId.Cashier) + b.UpgradeCost(UpgradeId.Stocker);
            if (!b.TryBuyUpgrade(UpgradeId.Cashier) || !b.TryBuyUpgrade(UpgradeId.Stocker)) return false;
            main.Cash = StoreSimulation.RoundMoney(main.Cash - quote);
            main.Operations.RecordPurchase(b.Shelves.Sum(s => s.StockCost));
            Attach(main, b);
            _branches.Add(b);
            // RB-W5: mirror the count onto the flagship so its goal chain can
            // read branch goals, then let any completed goal pay out.
            main.BranchCount = _branches.Count;
            main.AdvanceGoals();
            return true;
        }

        // ------------------------------------------------------------ shared state
        static void Attach(StoreSimulation main, StoreSimulation b)
        {
            b.Cash = main.Cash;
            b.Operations = main.Operations;
            b.Warehouse = main.Warehouse;
            b.CompareSuppliers = main.CompareSuppliers;
            b.OwnedRivals.Clear(); // Town assets belong to the flagship; never pay a second dividend
        }

        static void Publish(StoreSimulation main, StoreSimulation b)
        {
            // Ledger and warehouse are shared references; cash and the supplier
            // choice are value types that have to be written back.
            main.Cash = b.Cash;
            main.CompareSuppliers = b.CompareSuppliers; // toggled from a branch visit, it is still the company's one choice
        }

        /// <summary>Trade every branch once, in order, against the shared company state.</summary>
        public void Tick(StoreSimulation main, float dt)
        {
            foreach (var b in _branches)
            {
                Attach(main, b);
                b.Tick(dt);
                Publish(main, b);
            }
            main.ClaimGrowthMilestones(this);
            if (main.ClosedPeriodOnLastTick)
            {
                main.Operations.CompleteCompanyBoundary(main.Cash);
                main.ClosedPeriodOnLastTick = false;
            }
        }

        // ------------------------------------------------------------ branch management
        public bool TryRestock(StoreSimulation main, StoreSimulation b)
        {
            if (!OwnsBranch(b)) return false;
            Attach(main, b);
            bool changed = b.RestockFromCompany();
            Publish(main, b);
            return changed;
        }

        /// <summary>Grow one branch one tier. Protected by spendable cash like every
        /// automatic/company spend; pays no rank bonus and no goal rewards.</summary>
        public bool TryExpandBranch(StoreSimulation main, StoreSimulation b, int expectedTier)
        {
            if (!OwnsBranch(b) || b.Tier != expectedTier || b.Tier >= b.E.tiers.Count || main.AutoSpendableCash < b.ExpandCost) return false;
            Attach(main, b);
            bool changed = b.TryExpand();
            Publish(main, b);
            return changed;
        }

        /// <summary>Invoice for adding one stocked fixture to a branch: the fixture at the
        /// branch's own price curve plus a full shelf of opening stock.</summary>
        public double BranchFixtureQuote(StoreSimulation b, FixtureKind kind, int productIdx)
        {
            if (b == null || productIdx < 0 || productIdx >= b.E.products.Count) return double.PositiveInfinity;
            var def = b.FixtureDefOf(kind);
            if (def == null) return double.PositiveInfinity;
            return StoreSimulation.RoundMoney(b.FixtureCost(kind) + def.cap * b.E.products[productIdx].unitCost);
        }

        public bool TryAddBranchFixture(StoreSimulation main, StoreSimulation b, FixtureKind kind, int productIdx, double expectedPrice, out string reason)
        {
            reason = "Branch unavailable.";
            if (!OwnsBranch(b)) return false;
            double price = BranchFixtureQuote(b, kind, productIdx);
            if (price != expectedPrice || double.IsInfinity(expectedPrice) || double.IsNaN(expectedPrice))
            { reason = "Price or stock options changed. Choose again."; return false; }
            Attach(main, b);
            if (b.Shelves.Count >= b.MaxShelvesNow) { reason = "That store is full — expand it first."; Publish(main, b); return false; }
            if (main.AutoSpendableCash < price) { reason = "Not enough cash after your reserve and bills."; Publish(main, b); return false; }
            // RB-2.7 (#11): the flagship unlock rule mirrors here — never sell a
            // branch a fixture it cannot stock at its own tier.
            string locked = b.FixtureLockedReason(kind);
            if (locked != null) { reason = locked; Publish(main, b); return false; }
            var shelf = b.CreateFixtureShelf(kind);
            if (!b.AssignProduct(shelf, productIdx, out reason)) { b.Shelves.Remove(shelf); Publish(main, b); return false; }
            // Branches are managed, not visited: place at the classic anchor, else the
            // first legal spot on the floor. No legal spot, no charge.
            var (ax, az) = LayoutGrid.AnchorForCentre(b.Layout.ShelfPos(shelf.Slot), 0);
            bool placed = b.TryPlaceShelf(shelf, ax, az, 0, out _);
            if (!placed)
                foreach (var (cx, cz) in b.Layout.Grid.FloorCells())
                    if (b.TryPlaceShelf(shelf, cx, cz, 0, out _)) { placed = true; break; }
            if (!placed) { b.Shelves.Remove(shelf); reason = "No room for it in that store right now."; Publish(main, b); return false; }
            double stockInvoice = StoreSimulation.RoundMoney(shelf.MaxStock * shelf.Product.unitCost);
            b.Cash = StoreSimulation.RoundMoney(b.Cash - price);
            shelf.AddStock(shelf.MaxStock, stockInvoice);
            b.Operations.RecordPurchase(stockInvoice);
            Publish(main, b);
            reason = null;
            return true;
        }

        public bool TryUpgradeBranch(StoreSimulation main, StoreSimulation b, UpgradeId id, int expectedLevel)
        {
            if (!OwnsBranch(b) || !b.Upg.ContainsKey(id) || b.Upg[id] != expectedLevel || b.UpgradeMaxed(id) || main.AutoSpendableCash < b.UpgradeCost(id)) return false;
            Attach(main, b);
            bool changed = b.TryBuyUpgrade(id);
            Publish(main, b);
            return changed;
        }

        /// <summary>RB-W3: hire a branch's manager. The manager lives in the branch's
        /// own StoreSimulation, so branches get the same automations and the same
        /// Rank-3 / one-per-store rules as the flagship; the fee is gated by the
        /// company's spendable cash like every other company spend, and the wage
        /// accrues on the shared ledger through the branch's own band-aware tick.</summary>
        public bool TryHireManager(StoreSimulation main, StoreSimulation b)
        {
            if (!OwnsBranch(b) || !b.CanHireManager || main.AutoSpendableCash < StoreSimulation.ManagerHireCost) return false;
            Attach(main, b);
            bool changed = b.TryHireManager();
            Publish(main, b);
            return changed;
        }

        // ------------------------------------------------------------ shared warehouse ordering
        public bool HasProduct(StoreSimulation main, ProductDef product) => product != null &&
            (main.Shelves.Any(s => s.Product == product) || _branches.Any(b => b.Shelves.Any(s => s.Product == product)));

        public SupplierQuotes.Quote WarehouseQuote(StoreSimulation main, ProductDef product)
        {
            if (!HasProduct(main, product) || main.Warehouse.Free < WarehouseState.BatchSize) return new SupplierQuotes.Quote();
            return SupplierQuotes.Best(StoreSimulation.RoundMoney(product.unitCost * WarehouseState.BatchSize), WarehouseState.BatchSize, main.CompareSuppliers);
        }

        /// <summary>Order a warehouse batch of a product stocked at ANY owned store;
        /// the order is placed against the flagship, which owns the warehouse.</summary>
        public bool TryOrder(StoreSimulation main, ProductDef product)
        {
            if (product == null) return false;
            if (main.Shelves.Any(s => s.Product == product)) return main.TryOrderWarehouse(product);
            var b = _branches.FirstOrDefault(x => x.Shelves.Any(s => s.Product == product));
            if (b == null) return false;
            Attach(main, b);
            bool changed = b.TryOrderWarehouse(product);
            Publish(main, b);
            return changed;
        }

        // ------------------------------------------------------------ offline
        /// <summary>Settle every branch against the shared cash and warehouse, after the
        /// flagship's own settlement, before the single save. Idempotent per receipt.</summary>
        public void SettleOffline(StoreSimulation main, OfflineReport receipt)
        {
            if (receipt == null || receipt.CompanySettled || receipt.Seconds <= 60) return;
            receipt.CompanySettled = true;
            foreach (var b in _branches)
            {
                Attach(main, b);
                var r = b.ComputeOffline(receipt.Seconds);
                if (r.Total <= 0 && r.Expenses.Total <= 0 && !r.EmptiesShelves) continue;
                double before = main.Cash;
                b.CollectOffline(r);
                receipt.BillsPaid = StoreSimulation.RoundMoney(receipt.BillsPaid + r.BillsPaid);
                Publish(main, b);
                receipt.BranchStores++;
                receipt.BranchCashChange = StoreSimulation.RoundMoney(receipt.BranchCashChange + (main.Cash - before));
            }
            receipt.UnpaidExpenses = main.Operations.Due;
        }

        // ------------------------------------------------------------ saves
        /// <summary>Branch snapshots for the root save. A branch carries its own fixtures,
        /// staff, pricing and stats — never a second treasury: cash, ledger, warehouse and
        /// Town assets live only in the root snapshot. (Customers are not persisted by the
        /// canonical save at all, so there are no pending baskets to write off.)</summary>
        public SaveData[] Snapshot(StoreSimulation main, DateTime now)
        {
            var result = new List<SaveData>();
            foreach (var b in _branches)
            {
                var d = SaveData.From(b, now);
                d.cash = 0; d.operations = null; d.warehouseLots = new WarehouseLot[0];
                d.ownedRivalIds = new string[0]; d.ownedRivalLevels = new int[0];
                d.branches = null;
                result.Add(d);
            }
            return result.ToArray();
        }

        public static Company Restore(StoreSimulation main, IEnumerable<SaveData> saved)
        {
            var company = new Company();
            if (saved == null) return company;
            foreach (var d in saved)
            {
                if (company._branches.Count >= MaxBranches || d == null) break;
                var b = d.Restore(main.E);
                // Branch snapshots omit the shared warehouse, but may have unpaid
                // baskets recovered by Restore. Transfer those before attaching it.
                foreach (var lot in b.Warehouse.Snapshot())
                    if (lot.recovered) main.Warehouse.ReturnOwned(lot.productId, lot.units, lot.cost);
                b.GoalIdx = main.E.goals.Count;
                b.StoreOpen = b.RegisterPlaced; b.SetupDone = true; b.IsBranch = true; // no till, no trading (and no bills)
                b.HighestRankBonused = main.E.tiers.Count;
                main.Cash = StoreSimulation.RoundMoney(main.Cash + b.Cash); // a branch has no wallet: a till refunded by Restore is company money
                if (string.IsNullOrWhiteSpace(b.StoreName)) b.StoreName = "Branch " + (company._branches.Count + 1);
                Attach(main, b);
                b.ClearStockroomGround(); // the shared warehouse may have grown since this store was laid out
                company._branches.Add(b);
            }
            // RB-W5: ownership is restored up to the hard cap regardless of the
            // flagship's current rank — the slot gate applies to opening new
            // branches, never to keeping the ones a save already owns.
            if (main != null) main.BranchCount = company._branches.Count;
            return company;
        }
    }
}
