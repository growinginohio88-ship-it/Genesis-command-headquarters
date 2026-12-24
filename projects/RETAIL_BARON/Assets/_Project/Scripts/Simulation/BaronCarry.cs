using System;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.7 (workstream 5, issues #9/#10) — the Baron's carry box, as pure state.
    ///
    /// ACCOUNTING MODEL (the conservation contract the tests pin): the box is a
    /// CLAIM on ready warehouse goods, not a third pile of stock. Claiming a box
    /// and dropping it move NO goods and NO cash — the units stay counted in the
    /// warehouse until the moment they are stocked, when
    /// <see cref="StoreSimulation.BaronStockBox"/> moves them warehouse → shelf in
    /// one step through the warehouse's own transfer internals (WarehouseState.Take
    /// + Shelf.AddStock + OnRestock — the exact path TransferFromWarehouse uses).
    ///
    /// Why a claim and not a physical take at pick-up: the save format snapshots
    /// only warehouse lots and shelf stock. Goods physically lifted out of the
    /// warehouse into a view-side box would be missing from every autosave (5 s)
    /// taken mid-carry and would VANISH on reload. Under the claim model a save
    /// or quit mid-carry loses nothing and duplicates nothing: the claim is pure
    /// control state, it is dropped on Baron-mode exit, and it never reaches the
    /// save file. The physical total — Warehouse.Ready(id) + Σ shelf Stock — is
    /// therefore constant across pick-up and drop, and across a stock it is
    /// conserved exactly (warehouse −n, shelf +n, cash untouched: the Baron loop
    /// never buys — TryRestockShelf's cash-purchase fallback is deliberately NOT
    /// used here, so a carried box can only ever move goods already paid for).
    ///
    /// One box, one product: claiming while already carrying is refused, so a
    /// claim can never silently swap products mid-carry.
    /// </summary>
    public sealed class BaronCarry
    {
        /// <summary>Units in one box — one warehouse batch (WarehouseState.BatchSize).</summary>
        public const int BoxCapacity = WarehouseState.BatchSize;

        /// <summary>Product the box is claimed for; null when hands are empty.</summary>
        public string ProductId { get; private set; }
        /// <summary>Units claimed (still physically in the warehouse until stocked).</summary>
        public int Units { get; private set; }
        public bool Carrying => ProductId != null && Units > 0;

        /// <summary>Claim up to <paramref name="units"/> of a product. Only from
        /// empty hands (one box, one product). Returns the units claimed.</summary>
        public int Claim(string productId, int units) => Claim(productId, units, BoxCapacity);

        /// <summary>RB-2.8 (#10): claim with the Baron's carry-gear capacity —
        /// the Hand Truck and Trolley carry two and three boxes per trip. The
        /// claim model is unchanged: goods stay in the warehouse until stocked,
        /// so a bigger claim is exactly as save-safe as a single box.</summary>
        public int Claim(string productId, int units, int capacity)
        {
            if (Carrying || string.IsNullOrEmpty(productId) || units <= 0) return 0;
            ProductId = productId;
            Units = Math.Min(units, Math.Max(BoxCapacity, capacity));
            return Units;
        }

        /// <summary>Release up to <paramref name="units"/> of the claim (stocked).
        /// Returns how many were released; empty hands clear the product.</summary>
        public int Release(int units)
        {
            if (!Carrying || units <= 0) return 0;
            int n = Math.Min(units, Units);
            Units -= n;
            if (Units == 0) ProductId = null;
            return n;
        }

        /// <summary>POLISH #1 (D2): shrink the claim to at most
        /// <paramref name="units"/> — the warehouse's CURRENT ready count for the
        /// claimed product. The claim is not a reservation: staff automation may
        /// have taken some (or all) of the claimed goods since the pick-up, and
        /// a claim that outlives its goods is a phantom the carry bar must never
        /// display. A shrink to 0 clears the claim entirely (hands empty).
        /// Returns the units still claimed.</summary>
        public int ShrinkTo(int units)
        {
            if (!Carrying) return 0;
            if (units <= 0) { Clear(); return 0; }
            if (units < Units) Units = units;
            return Units;
        }

        /// <summary>Drop the box: the whole claim is released. No goods move —
        /// they never left the warehouse (see the class contract).</summary>
        public void Clear()
        {
            ProductId = null;
            Units = 0;
        }
    }
}
