using System;

namespace RetailBaron.Simulation
{
    public enum SupplierKind { Standard, Regional, Bulk }

    /// <summary>
    /// RB-U04 — the ONE supplier pricing model (GPT supplier design). Three fictional
    /// suppliers, compared on whole invoices, never sticker prices: Standard is list price
    /// with no freight; Regional takes 5% off plus $2 freight; Bulk takes 12% off plus
    /// $4.50 freight with a 12-unit minimum. Instant delivery to the shelf — the only
    /// delay in the system is warehouse shipping (WarehouseState). The player opts into
    /// comparison with StoreSimulation.CompareSuppliers; Standard is the default and
    /// reproduces the pre-U04 restock math exactly.
    /// </summary>
    public static class SupplierQuotes
    {
        public struct Quote
        {
            public SupplierKind Supplier;
            public int Units;
            public double Total;
            public string Name => Supplier == SupplierKind.Bulk ? "Bulk Direct" : Supplier == SupplierKind.Regional ? "Regional Wholesale" : "Standard Supply";
        }

        static double Invoice(decimal value) => (double)Math.Round(value, 2, MidpointRounding.AwayFromZero);

        /// <summary>The cheapest invoice for buying <paramref name="units"/> worth
        /// <paramref name="baseCost"/> at list. With <paramref name="compare"/> off, always Standard.</summary>
        public static Quote Best(double baseCost, int units, bool compare)
        {
            if (units <= 0 || baseCost <= 0 || double.IsNaN(baseCost) || double.IsInfinity(baseCost)) return new Quote();
            decimal cost = (decimal)baseCost;
            var best = new Quote { Supplier = SupplierKind.Standard, Units = units, Total = Invoice(cost) };
            if (!compare) return best;
            double regional = Invoice(cost * 0.95m + 2m);
            if (regional < best.Total) { best.Supplier = SupplierKind.Regional; best.Total = regional; }
            if (units >= 12)
            {
                double bulk = Invoice(cost * 0.88m + 4.50m);
                if (bulk < best.Total) { best.Supplier = SupplierKind.Bulk; best.Total = bulk; }
            }
            return best;
        }

        /// <summary>The largest order of at most <paramref name="missing"/> units whose best
        /// invoice fits <paramref name="budget"/>. Fixture capacities are small, so a
        /// descending scan is cheap and also handles the Bulk minimum correctly.</summary>
        public static Quote Affordable(double unitCost, int missing, double budget, bool compare)
        {
            if (unitCost <= 0 || double.IsNaN(unitCost) || double.IsInfinity(unitCost) || budget < 0 || double.IsNaN(budget)) return new Quote();
            for (int n = Math.Max(0, missing); n > 0; n--)
            {
                var quote = Best(StoreSimulation.RoundMoney(n * unitCost), n, compare);
                if (quote.Total > 0 && quote.Total <= budget) return quote;
            }
            return new Quote();
        }
    }
}
