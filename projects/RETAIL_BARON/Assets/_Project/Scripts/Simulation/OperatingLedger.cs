using System;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-U04 — the ONE company ledger (GPT finance design, simplified into the canonical
    /// architecture). Tracks actual cash flow since the ledger began: sales, stock purchases,
    /// accrued wages/rent/utilities, bills paid, Town income and acquisition spend. All money
    /// is rounded to whole cents on every entry (integer-cent arithmetic), and sub-cent bill
    /// accrual carries forward instead of being lost. Stock purchases are a cash outflow;
    /// profit uses the cost of goods actually sold (tracked per basket at pick time).
    ///
    /// The reserve is the player's safety cushion: automatic spending (stocker refills,
    /// warehouse orders, branch openings) may only use <see cref="AutoBudget"/> — cash above
    /// the reserve plus unpaid bills. Manual purchases are never blocked by the reserve;
    /// they warn instead (see StoreSimulation.OnSpendWarning).
    /// </summary>
    [Serializable]
    public sealed class OperatingLedger
    {
        public const double CashierHourly = 16.50, StockerHourly = 17.25;
        // RB-W3: the manager's Fair-band wage. Wage bands multiply the Fair rates:
        // Low 0.8x, Fair exactly 1.0x (the pre-W3 amounts), Generous 1.3x.
        public const double ManagerHourly = 22.00;
        // RB-W4: the security guard's Fair-band wage (bands apply, like every role).
        public const double GuardHourly = 19.00;
        // RB-2.8.2 Phase 3: the janitor's Fair-band wage (bands apply).
        public const double JanitorHourly = 15.50;
        public static double BandMultiplier(WageBand band) => band == WageBand.Low ? 0.8 : band == WageBand.Generous ? 1.3 : 1.0;
        public const double BaseRentPerShift = 32, BaseUtilitiesPerShift = 8;
        public const double BusinessMinutesPerRealMinute = 30, ShiftHours = 8;
        // Automatic bill payment keeps this much change back, so bills never drain a shop to zero.
        public const double RecoveryFloat = 10;

        public double Sales, StockPurchases, Wages, Rent, Utilities, BillsPaid;
        public double TownIncome, AcquisitionSpend;
        public double CostOfGoodsSold, StockLoss;
        // RB-W4: cash credited when a caught thief's goods are recovered (the $10
        // "recovered goods" credit). Its own counter — it is not a sale and not
        // Town income, and period revenue (sales + Town) deliberately excludes it.
        public double Recoveries;
        // Sub-cent remainders from bill accrual (each in [0,1) cents-as-fraction-of-a-dollar*100 scale kept by Estimate).
        public double WageCarry, RentCarry, UtilityCarry;
        // Player-set cushion protected from automatic spending.
        public double Reserve;

        // ------------------------------------------------------------ money trends (RB-W2)
        // Period buckets: one bucket = one in-game shift — ShiftHours (8) billable
        // business hours, the same clock Estimate/Accrue already run on (30 business
        // minutes per real minute, so a shift is 16 real minutes of open-store time).
        // The flagship's tick calls AdvancePeriod; at each shift close the deltas of the
        // cumulative counters since the last close become a bucket. The last
        // MaxClosedPeriods closed buckets are kept, plus the live current one.
        // Everything stays in the ONE ledger, in whole cents — no second accounting.
        public const int MaxClosedPeriods = 7;
        /// <summary>Closed period buckets, oldest first, at most MaxClosedPeriods.</summary>
        public PeriodBucket[] Periods = new PeriodBucket[0];
        /// <summary>Billable business hours elapsed in the current (open) period.</summary>
        public double PeriodHours;
        internal int PeriodCloseSerial;
        // Cumulative-counter baselines at the last period close (revenue = sales + Town
        // income; costs = COGS + stock purchases + bills paid).
        public double PeriodBaseRevenue, PeriodBaseCosts;

        /// <summary>One closed (or live) period of trading, in dollars at whole cents.</summary>
        [Serializable]
        public sealed class PeriodBucket
        {
            public double Revenue, Costs, Profit, ClosingCash;
            internal PeriodBucket Copy() => (PeriodBucket)MemberwiseClone();
        }

        public double CurrentRevenue => StoreSimulation.RoundMoney(Sales + TownIncome - PeriodBaseRevenue);
        // Profit follows goods consumed and bills incurred. Buying inventory is a cash
        // movement, not another expense when those same goods are sold.
        public double CurrentCosts => StoreSimulation.RoundMoney(CostOfGoodsSold + StockLoss + AccruedExpenses - PeriodBaseCosts);
        public double CurrentProfit => StoreSimulation.RoundMoney(CurrentRevenue - CurrentCosts);
        /// <summary>The live period so far, with <paramref name="cash"/> as its closing cash.</summary>
        public PeriodBucket CurrentPeriod(double cash) => new PeriodBucket
        {
            Revenue = CurrentRevenue, Costs = CurrentCosts, Profit = CurrentProfit,
            ClosingCash = StoreSimulation.RoundMoney(cash),
        };
        /// <summary>The most recent closed period, or null before the first shift ends.</summary>
        public PeriodBucket PreviousPeriod => Periods != null && Periods.Length > 0 ? Periods[Periods.Length - 1] : null;

        /// <summary>Advance the period clock by open-store real seconds (flagship tick
        /// only, like the warehouse clock). Closes a bucket at every shift boundary,
        /// recording revenue (sales + Town income), costs (COGS + stock purchases +
        /// bills paid), profit (revenue − costs) and the closing cash.</summary>
        public void AdvancePeriod(double realSeconds, double cash)
        {
            if (realSeconds <= 0 || double.IsNaN(realSeconds) || double.IsInfinity(realSeconds)) return;
            PeriodHours += BillableHours(realSeconds);
            while (PeriodHours >= ShiftHours)
            {
                PeriodHours -= ShiftHours;
                var bucket = CurrentPeriod(cash);
                var kept = new System.Collections.Generic.List<PeriodBucket>(Periods ?? new PeriodBucket[0]) { bucket };
                while (kept.Count > MaxClosedPeriods) kept.RemoveAt(0);
                Periods = kept.ToArray();
                PeriodCloseSerial++;
                PeriodBaseRevenue = StoreSimulation.RoundMoney(Sales + TownIncome);
                PeriodBaseCosts = StoreSimulation.RoundMoney(CostOfGoodsSold + StockLoss + AccruedExpenses);
            }
        }

        internal void CompleteCompanyBoundary(double cash)
        {
            if (PreviousPeriod == null) return;
            PreviousPeriod.Revenue = StoreSimulation.RoundMoney(PreviousPeriod.Revenue + CurrentRevenue);
            PreviousPeriod.Costs = StoreSimulation.RoundMoney(PreviousPeriod.Costs + CurrentCosts);
            PreviousPeriod.Profit = StoreSimulation.RoundMoney(PreviousPeriod.Revenue - PreviousPeriod.Costs);
            PreviousPeriod.ClosingCash = StoreSimulation.RoundMoney(cash);
            PeriodBaseRevenue = StoreSimulation.RoundMoney(Sales + TownIncome);
            PeriodBaseCosts = StoreSimulation.RoundMoney(CostOfGoodsSold + StockLoss + AccruedExpenses);
        }

        public double AccruedExpenses => StoreSimulation.RoundMoney(Wages + Rent + Utilities);
        public double Due => StoreSimulation.RoundMoney(Math.Max(0, Wages + Rent + Utilities - BillsPaid));
        /// <summary>Cash already spoken for: the reserve plus every unpaid bill.</summary>
        public double CommittedCash => StoreSimulation.RoundMoney(Reserve + Due);
        public double GrossProfit => StoreSimulation.RoundMoney(Sales - CostOfGoodsSold);
        public double OperatingProfit => StoreSimulation.RoundMoney(GrossProfit - StockLoss - AccruedExpenses);

        /// <summary>What automatic spending may use: cash minus everything committed.</summary>
        public double AutoBudget(double cash) => Math.Max(0, StoreSimulation.RoundMoney(cash - CommittedCash));
        /// <summary>How far a manual purchase of <paramref name="price"/> from <paramref name="cash"/>
        /// would dip into committed money (0 = no breach). The purchase still goes through.</summary>
        public double ReserveShortfallAfter(double cash, double price) => Math.Max(0, StoreSimulation.RoundMoney(CommittedCash - (cash - price)));

        public static double WageRate(int cashiers, int stockers) => Math.Max(0, cashiers) * CashierHourly + Math.Max(0, stockers) * StockerHourly;

        /// <summary>RB-W3: the band-aware wage rate — the ONE wage path. Each role's
        /// Fair rate is multiplied by its own band; at all-Fair this is exactly the
        /// pre-W3 WageRate plus the manager's Fair wage.</summary>
        public static double WageRate(int cashiers, int stockers, int managers, WageBand cashierBand, WageBand stockerBand, WageBand managerBand) =>
            WageRate(cashiers, stockers, managers, 0, cashierBand, stockerBand, managerBand, WageBand.Fair);

        /// <summary>RB-W4: the band-aware wage rate with the guard headcount and the
        /// guard's own band. The W3 overload above is the no-guards special case.</summary>
        public static double WageRate(int cashiers, int stockers, int managers, int guards, WageBand cashierBand, WageBand stockerBand, WageBand managerBand, WageBand guardBand) =>
            WageRate(cashiers, stockers, managers, guards, 0, cashierBand, stockerBand, managerBand, guardBand, WageBand.Fair);

        /// <summary>RB-2.8.2 Phase 3: the band-aware wage rate with janitors.</summary>
        public static double WageRate(int cashiers, int stockers, int managers, int guards, int janitors, WageBand cashierBand, WageBand stockerBand, WageBand managerBand, WageBand guardBand, WageBand janitorBand) =>
            Math.Max(0, cashiers) * CashierHourly * BandMultiplier(cashierBand)
            + Math.Max(0, stockers) * StockerHourly * BandMultiplier(stockerBand)
            + Math.Max(0, managers) * ManagerHourly * BandMultiplier(managerBand)
            + Math.Max(0, guards) * GuardHourly * BandMultiplier(guardBand)
            + Math.Max(0, janitors) * JanitorHourly * BandMultiplier(janitorBand);
        public static double BillableHours(double realSeconds) => Math.Max(0, realSeconds) * BusinessMinutesPerRealMinute / 3600;
        public static double RentRate(int tier) => BaseRentPerShift * Math.Max(1, tier) / ShiftHours;
        public static double UtilityRate(int tier) => BaseUtilitiesPerShift * Math.Max(1, tier) / ShiftHours;

        public struct Quote
        {
            public double Wages, Rent, Utilities, WageCarry, RentCarry, UtilityCarry;
            public double Total => StoreSimulation.RoundMoney(Wages + Rent + Utilities);
        }

        static double Accrued(double amount, double carry, out double remaining)
        {
            double cents = Math.Max(0, amount * 100 + carry);
            double whole = Math.Floor(cents + 1e-8);
            remaining = Math.Max(0, cents - whole);
            return whole / 100;
        }

        /// <summary>What the given open-store seconds would add to the bills, at the store's
        /// tier and on-duty staff counts, carrying sub-cent remainders forward.</summary>
        public Quote Estimate(double realSeconds, int tier, int cashiers, int stockers)
            => Estimate(realSeconds, tier, cashiers, stockers, 0, WageBand.Fair, WageBand.Fair, WageBand.Fair);

        /// <summary>RB-W3: Estimate with the manager headcount and per-role wage bands.
        /// The 4-argument overload above is the all-Fair special case and is unchanged.</summary>
        public Quote Estimate(double realSeconds, int tier, int cashiers, int stockers, int managers, WageBand cashierBand, WageBand stockerBand, WageBand managerBand)
            => Estimate(realSeconds, tier, cashiers, stockers, managers, 0, cashierBand, stockerBand, managerBand, WageBand.Fair);

        /// <summary>RB-W4: Estimate with the guard headcount and the guard's wage band.</summary>
        public Quote Estimate(double realSeconds, int tier, int cashiers, int stockers, int managers, int guards, WageBand cashierBand, WageBand stockerBand, WageBand managerBand, WageBand guardBand)
            => Estimate(realSeconds, tier, cashiers, stockers, managers, guards, 0, cashierBand, stockerBand, managerBand, guardBand, WageBand.Fair);

        /// <summary>RB-2.8.2 Phase 3: Estimate with the janitor headcount and band.</summary>
        public Quote Estimate(double realSeconds, int tier, int cashiers, int stockers, int managers, int guards, int janitors, WageBand cashierBand, WageBand stockerBand, WageBand managerBand, WageBand guardBand, WageBand janitorBand)
        {
            double h = BillableHours(realSeconds);
            var q = new Quote();
            q.Wages = Accrued(WageRate(cashiers, stockers, managers, guards, janitors, cashierBand, stockerBand, managerBand, guardBand, janitorBand) * h, WageCarry, out q.WageCarry);
            q.Rent = Accrued(RentRate(tier) * h, RentCarry, out q.RentCarry);
            q.Utilities = Accrued(UtilityRate(tier) * h, UtilityCarry, out q.UtilityCarry);
            return q;
        }

        public void Accrue(Quote q)
        {
            Wages = StoreSimulation.RoundMoney(Wages + q.Wages);
            Rent = StoreSimulation.RoundMoney(Rent + q.Rent);
            Utilities = StoreSimulation.RoundMoney(Utilities + q.Utilities);
            WageCarry = q.WageCarry; RentCarry = q.RentCarry; UtilityCarry = q.UtilityCarry;
        }

        /// <summary>What can be paid toward the bills right now without breaching the recovery float.</summary>
        public double PaymentAvailable(double cash, double extraDue = 0) => StoreSimulation.RoundMoney(Math.Min(Due + extraDue, Math.Max(0, cash - RecoveryFloat)));
        public void RecordPayment(double amount) => BillsPaid = StoreSimulation.RoundMoney(BillsPaid + amount);
        public void RecordSale(double amount, double cost = 0)
        {
            Sales = StoreSimulation.RoundMoney(Sales + amount);
            CostOfGoodsSold = StoreSimulation.RoundMoney(CostOfGoodsSold + cost);
        }
        public void RecordPurchase(double amount) => StockPurchases = StoreSimulation.RoundMoney(StockPurchases + amount);
        public void RecordStockLoss(double cost) => StockLoss = StoreSimulation.RoundMoney(StockLoss + cost);
        /// <summary>RB-W4: book the cash credit for a caught thief's recovered goods.</summary>
        public void RecordRecovery(double amount) => Recoveries = StoreSimulation.RoundMoney(Recoveries + amount);
        public void RecordTownIncome(double amount) => TownIncome = StoreSimulation.RoundMoney(TownIncome + amount);
        public void RecordAcquisition(double amount) => AcquisitionSpend = StoreSimulation.RoundMoney(AcquisitionSpend + amount);

        static double SafeMoney(double n) => double.IsNaN(n) || double.IsInfinity(n) ? 0 : StoreSimulation.RoundMoney(Math.Max(0, Math.Min(1e12, n)));
        static double SafeCarry(double n) => double.IsNaN(n) || double.IsInfinity(n) ? 0 : (n >= 0 && n < 1 ? n : 0);

        /// <summary>A sanitized copy for saving: corrupt or absurd values can never ride into a save.</summary>
        public OperatingLedger Copy()
        {
            var c = new OperatingLedger
            {
                Sales = SafeMoney(Sales), StockPurchases = SafeMoney(StockPurchases),
                Wages = SafeMoney(Wages), Rent = SafeMoney(Rent), Utilities = SafeMoney(Utilities),
                BillsPaid = SafeMoney(BillsPaid), Reserve = SafeMoney(Reserve),
                WageCarry = SafeCarry(WageCarry), RentCarry = SafeCarry(RentCarry), UtilityCarry = SafeCarry(UtilityCarry),
                CostOfGoodsSold = SafeMoney(CostOfGoodsSold), StockLoss = SafeMoney(StockLoss),
                TownIncome = SafeMoney(TownIncome), AcquisitionSpend = SafeMoney(AcquisitionSpend),
                Recoveries = SafeMoney(Recoveries),
            };
            c.BillsPaid = Math.Min(c.BillsPaid, StoreSimulation.RoundMoney(c.Wages + c.Rent + c.Utilities));
            // RB-W2: period history rides along, sanitized like everything else.
            c.PeriodHours = double.IsNaN(PeriodHours) || double.IsInfinity(PeriodHours) ? 0 : Math.Max(0, Math.Min(ShiftHours, PeriodHours));
            c.PeriodBaseRevenue = SafeMoney(PeriodBaseRevenue);
            c.PeriodBaseCosts = SafeMoney(PeriodBaseCosts);
            var src = Periods ?? new PeriodBucket[0];
            int from = Math.Max(0, src.Length - MaxClosedPeriods);
            c.Periods = new PeriodBucket[src.Length - from];
            for (int i = from; i < src.Length; i++)
            {
                var b = src[i] ?? new PeriodBucket();
                c.Periods[i - from] = new PeriodBucket
                {
                    Revenue = SafeMoney(b.Revenue), Costs = SafeMoney(b.Costs),
                    Profit = double.IsNaN(b.Profit) || double.IsInfinity(b.Profit) ? 0 : StoreSimulation.RoundMoney(Math.Max(-1e12, Math.Min(1e12, b.Profit))),
                    ClosingCash = SafeMoney(b.ClosingCash),
                };
            }
            return c;
        }
    }

    /// <summary>
    /// RB-W2 — the testable delta semantics behind the Finances trends view, kept out of
    /// the UI: compare a current value with the previous period's. Returns +1 when the
    /// change is GOOD for the business, −1 when bad, 0 when unchanged. "Good" follows
    /// the money: revenue/profit/cash rising is good; costs FALLING is good.
    /// </summary>
    public static class LedgerTrends
    {
        public static int Goodness(double current, double previous, bool lowerIsBetter)
        {
            double delta = StoreSimulation.RoundMoney(current - previous);
            if (delta == 0) return 0;
            bool rose = delta > 0;
            return rose != lowerIsBetter ? 1 : -1;
        }

        /// <summary>The arrow for a change: ▲ rose, ▼ fell, — unchanged.</summary>
        public static string Arrow(double current, double previous)
        {
            double delta = StoreSimulation.RoundMoney(current - previous);
            return delta > 0 ? "▲" : delta < 0 ? "▼" : "—";
        }
    }
}
