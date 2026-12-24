using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.7 (workstream 5, issues #9/#10) — the playable-Baron warehouse→shelf
    /// loop, sim side. StoreSimulation is partial (see CompanyExpansion.cs), so
    /// this NEW file adds the loop's verbs as public methods on the sim without
    /// editing any existing Simulation file. The view (StoreViewBaron.cs) drives
    /// the Baron figure; everything about GOODS lives here, on the sim's real
    /// paths, so counts, costs and events stay honest:
    ///
    ///  • Claim  — reserves ready warehouse units in a <see cref="BaronCarry"/>
    ///    box (no goods, no cash move; see BaronCarry for the save-safety
    ///    argument). The product must be assigned to at least one placed shelf —
    ///    the Baron only carries goods that have somewhere to go.
    ///  • Stock  — the physical transfer: Warehouse.Take (the same internal the
    ///    private TransferFromWarehouse uses) → Shelf.AddStock at the lots'
    ///    real invoice cost → OnRestock(shelf, units, 0), so the JuiceDirector's
    ///    sparkle + Restock SFX + shelf pop-in fire exactly as for any restock,
    ///    and the FTUE learns through the same event. NEVER buys: unlike
    ///    TryRestockShelf (whose job is "fill this shelf somehow"), a carried
    ///    box can only move goods already in the warehouse — if a stocker took
    ///    some of the claimed units first, the Baron stocks what is left and
    ///    the claim shrinks to match. Staff automation is untouched and keeps
    ///    working underneath; the Baron loop is layered on top of it.
    ///  • Drop   — releases the claim; nothing else changes.
    /// </summary>
    public sealed partial class StoreSimulation
    {
        /// <summary>Products the Baron could carry right now: assigned to at least
        /// one placed shelf AND with ready units in the warehouse. Distinct, in
        /// shelf order — the warehouse picker's list.</summary>
        public List<ProductDef> BaronCarryProducts()
        {
            var list = new List<ProductDef>();
            foreach (var s in Shelves)
            {
                if (!s.Placed || s.Product == null || list.Contains(s.Product)) continue;
                if (Warehouse.Ready(s.Product.id) > 0) list.Add(s.Product);
            }
            return list;
        }

        /// <summary>The default box: the product of the EMPTIEST placed, assigned
        /// shelf (lowest fill, then lowest stock) that the warehouse can supply.
        /// Null when nothing stocked anywhere can be carried.</summary>
        public ProductDef BaronDefaultCarryProduct()
        {
            Shelf best = null;
            foreach (var s in Shelves)
            {
                if (!s.Placed || s.Product == null) continue;
                if (Warehouse.Ready(s.Product.id) <= 0) continue;
                if (best == null || s.Fill < best.Fill || (s.Fill == best.Fill && s.Stock < best.Stock)) best = s;
            }
            return best != null ? best.Product : null;
        }

        /// <summary>Claim a box of <paramref name="product"/> for the Baron:
        /// min(ready warehouse units, box capacity). Moves nothing. Returns the
        /// units claimed (0 = hands full, product not stocked anywhere placed,
        /// or warehouse has none ready).</summary>
        public int BaronClaimBox(BaronCarry carry, ProductDef product)
        {
            if (carry == null || product == null || carry.Carrying) return 0;
            bool stockedSomewhere = false;
            foreach (var s in Shelves) if (s.Placed && s.Product == product) { stockedSomewhere = true; break; }
            if (!stockedSomewhere) return 0;
            return carry.Claim(product.id, Warehouse.Ready(product.id), BaronCarryCapacity);
        }

        /// <summary>POLISH #1 (D2): revalidate a carry claim against the
        /// warehouse's CURRENT ready count. The claim reserves nothing, so
        /// staff automation (stocker restocks, a branch manager's
        /// RestockFromCompany, a manual restock) may have drained the claimed
        /// product after the pick-up. The claim shrinks to what is actually
        /// ready — and clears when nothing is ready — so neither the stock
        /// attempt nor the HUD's carry bar can promise goods that no longer
        /// exist. Returns the units still claimed (0 = hands now empty).</summary>
        public int BaronRevalidateClaim(BaronCarry carry)
        {
            if (carry == null || !carry.Carrying) return 0;
            return carry.ShrinkTo(Warehouse.Ready(carry.ProductId));
        }

        /// <summary>Stock the carried box onto <paramref name="shelf"/>: moves
        /// min(claim, warehouse ready, shelf space) units warehouse → shelf at
        /// their real invoice cost and fires OnRestock. The shelf must be placed
        /// and assigned the carried product. Returns units actually stocked;
        /// the claim shrinks by exactly that many, so warehouse + shelf totals
        /// are conserved and the box never stocks goods it doesn't hold.
        /// POLISH #1 (D2): the claim is first revalidated against ready goods —
        /// if staff took the claimed units first, the claim shrinks (or clears)
        /// instead of stranding as a phantom.</summary>
        public int BaronStockBox(BaronCarry carry, Shelf shelf)
        {
            if (carry == null || !carry.Carrying || shelf == null) return 0;
            BaronRevalidateClaim(carry);
            if (!carry.Carrying) return 0; // the goods are gone — the claim went with them
            if (!shelf.Placed || shelf.Product == null || shelf.Product.id != carry.ProductId) return 0;
            int want = System.Math.Min(carry.Units, shelf.MaxStock - shelf.Stock);
            if (want <= 0) return 0;
            int taken = Warehouse.Take(carry.ProductId, want, out double cost);
            if (taken <= 0) return 0;
            shelf.AddStock(taken, cost);
            carry.Release(taken);
            OnRestock?.Invoke(shelf, taken, 0);
            return taken;
        }

        /// <summary>Drop the box: release the claim. Goods never left the
        /// warehouse, so there is nothing to give back and nothing can vanish —
        /// this is also the whole of the save/quit-mid-carry handling.</summary>
        public void BaronDropBox(BaronCarry carry) => carry?.Clear();
    }
}
