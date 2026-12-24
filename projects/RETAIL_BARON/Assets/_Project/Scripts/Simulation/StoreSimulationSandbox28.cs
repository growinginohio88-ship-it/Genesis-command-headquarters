using System;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.8 — the sandbox verbs: the player-facing actions behind the §6
    /// variables (Sandbox28.cs holds the state). Everything here runs on the
    /// sim's real money/stock paths, so the ledger, the conservation contract
    /// and the tests all see the same truth the player does.
    /// </summary>
    public sealed partial class StoreSimulation
    {
        // ------------------------------------------------------------ #13 floor tiles
        /// <summary>Tap-to-buy floor expansion (the Retail Store Tycoon 3D form
        /// of expansion, per the corrected benchmark): each owned tile adds half
        /// a metre to the effective floor. Rank expansion (TryExpand) still grows
        /// the base floor; tiles stack on it at every rank (the grid holds both).</summary>
        public const int MaxFloorTiles = 12;
        public const double FloorTileBaseCost = 120;

        public float EffectiveFloorSize => TierDef.floorSize + Sandbox.FloorTiles * 0.5f;

        public double FloorTileCost => Sandbox.FloorTiles >= MaxFloorTiles ? 0
            : Math.Round(FloorTileBaseCost * Math.Pow(1.6, Sandbox.FloorTiles));

        public bool TryBuyFloorTile(out string reason)
        {
            reason = null;
            if (Sandbox.FloorTiles >= MaxFloorTiles) { reason = "The floor is as big as this plot allows."; return false; }
            double cost = FloorTileCost;
            if (Cash < cost) { reason = "Not enough cash for a floor tile ($" + (int)cost + ")."; return false; }
            double before = Cash;
            Cash = RoundMoney(Cash - cost);
            WarnIfBreach(before, cost);
            Sandbox.FloorTiles++;
            RefreshGridFloor();
            _blockedDirty = true;
            OnLayoutChanged?.Invoke();
            return true;
        }

        /// <summary>Keep the grid on the effective floor after tier changes and
        /// restores (called from TryExpand's and Restore's SetTier sites).
        /// RB-2.8.2: also re-applies owned expansion parcels, so the grid's
        /// footprint rectangle is always base-square ∪ parcels.</summary>
        public void RefreshGridFloor()
        {
            Layout.Grid.SetTier(EffectiveFloorSize);
            Layout.Grid.SetFootprint(Footprint);
            ClearStockroomGround();
            // RB-2.8.2 Phase 4: a bigger floor dilutes the same lights —
            // coverage (and the demand/Rep it feeds) follows the footprint.
            RefreshLighting();
        }

        // ------------------------------------------------------------ Phase 2: selectable expansion
        /// <summary>The live store footprint (base square ∪ owned parcels).</summary>
        public FootprintRect Footprint => ExpansionSections.RectFor(EffectiveFloorSize, Sandbox.SectionsMask);
        public int SectionsOwned => ExpansionSections.OwnedCount(Sandbox.SectionsMask);
        public bool SectionOwned(SectionId id) => ExpansionSections.Owned(Sandbox.SectionsMask, id);
        public int SectionFixtureBonus => SectionsOwned * 2;
        public int SectionCustomerBonus => SectionsOwned * 2;

        /// <summary>Fired the beat a parcel is bought (view build moment + juice).</summary>
        public event System.Action<SectionId> OnSectionBuilt;

        /// <summary>Plain-language reason a parcel cannot be bought right now,
        /// or null when it can. Prerequisites are stated, never silent stalls:
        /// owned, prerequisite parcel, then cash — in that order.</summary>
        public string SectionBlockReason(SectionId id)
        {
            var def = ExpansionSections.Def(id);
            if (SectionOwned(id)) return def.name + " is already yours.";
            if (def.prerequisite.HasValue && !SectionOwned(def.prerequisite.Value))
                return "Buy the " + ExpansionSections.Def(def.prerequisite.Value).name + " first — this plot builds onto it.";
            if (Cash < def.cost)
                return "Not enough cash for the " + def.name + " ($" + def.cost + ").";
            return null;
        }

        /// <summary>What buying this parcel does right now: floor gained (m²,
        /// can be 0 when rank growth already covers the plot — the preview
        /// says so), the strip to outline, and the permanent unlocks.</summary>
        public (float gainArea, FootprintRect strip, string unlocks) SectionPreview(SectionId id)
        {
            var def = ExpansionSections.Def(id);
            float gain = ExpansionSections.GainArea(EffectiveFloorSize, Sandbox.SectionsMask, id);
            var strip = ExpansionSections.GainStrip(EffectiveFloorSize, Sandbox.SectionsMask, id);
            string unlocks = gain > 0.05f
                ? $"+{gain:0} m² of shop floor · +{def.fixtureBonus} fixture slots · +{def.customerBonus} customers"
                : $"Your rank already covers this plot · still +{def.fixtureBonus} fixture slots · +{def.customerBonus} customers";
            return (gain, strip, unlocks);
        }

        /// <summary>Buy a parcel: cash out, footprint extends, grid/pathing/
        /// caps update the same beat — the new floor is immediately
        /// placeable and walkable. Never removes or moves anything placed.</summary>
        public bool TryBuySection(SectionId id, out string reason)
        {
            reason = SectionBlockReason(id);
            if (reason != null) return false;
            var def = ExpansionSections.Def(id);
            double before = Cash;
            Cash = RoundMoney(Cash - def.cost);
            WarnIfBreach(before, def.cost);
            Sandbox.SectionsMask |= 1 << (int)id;
            RefreshGridFloor();
            _blockedDirty = true;
            OnLayoutChanged?.Invoke();
            OnSectionBuilt?.Invoke(id);
            return true;
        }

        // ------------------------------------------------------------ Phase 3/4 hooks
        /// <summary>Marked parking bays right now (Phase 3 tiers this).</summary>
        public int ParkingBayCount => ExteriorHooks.BayCountForTier(Sandbox.ParkingTier);
        /// <summary>Effective storefront sign tier (Phase 3 tiers this).</summary>
        public int SignTierNow => ExteriorHooks.EffectiveSignTier(Sandbox.SignTier, Upg[UpgradeId.Marketing]);
        /// <summary>Phase 4 hook: ceiling lighting anchor points over the
        /// current footprint (buildable lighting hangs from these).</summary>
        public System.Collections.Generic.List<Vec2> LightingAnchorsNow()
            => ExpansionSections.LightingAnchors(Footprint);

        // ------------------------------------------------------------ #10 carry gear
        /// <summary>Buy the next carry-gear tier (Hand Truck, then Trolley).
        /// One-off, in order; the Baron's claim capacity grows immediately.</summary>
        public bool TryBuyCarryGear(out string reason)
        {
            reason = null;
            if (Sandbox.CarryGear >= CarryGear.MaxGear) { reason = "The Baron already has the best carry gear."; return false; }
            double cost = CarryGear.NextCost(Sandbox.CarryGear);
            if (Cash < cost) { reason = "Not enough cash for the " + CarryGear.Names[Sandbox.CarryGear + 1] + " ($" + (int)cost + ")."; return false; }
            double before = Cash;
            Cash = RoundMoney(Cash - cost);
            WarnIfBreach(before, cost);
            Sandbox.CarryGear++;
            return true;
        }

        /// <summary>Units the Baron can claim in one carry at the current gear.</summary>
        public int BaronCarryCapacity => CarryGear.CapacityFor(Sandbox.CarryGear);

        // ------------------------------------------------------------ #10 Helper Glove (fast path)
        /// <summary>The shelf the Helper Glove last pointed a stocker at. The
        /// stocker job picker serves it first. Pure control state (never saved):
        /// a reload simply forgets the errand, and the stocker's normal
        /// lowest-fill routing takes over — no goods can be lost by it.</summary>
        public Shelf GlovePriorityShelf { get; private set; }

        /// <summary>Helper Glove (§5 fast path): the player taps a warehouse box,
        /// then a shelf, and a HIRED stocker runs the errand. The Baron himself
        /// always carries — the glove never teleports stock and never works
        /// without a stocker on duty. Returns a kid-readable reason on refusal.</summary>
        public bool HelperGloveRestock(Shelf shelf, out string reason)
        {
            reason = null;
            if (shelf == null || !shelf.Placed || shelf.Product == null) { reason = "Pick a stocked shelf first."; return false; }
            if (!Sandbox.HelperRestocksDept(DeptIndexOfShelf(shelf))) { reason = "That department is set to “I do it” — the Baron carries those."; return false; }
            bool anyStocker = false;
            for (int i = 0; i < Stockers.Count; i++) if (IsOnDuty(StaffRole.Stocker, i)) { anyStocker = true; break; }
            if (!anyStocker) { reason = "Hire a Helper first — the glove sends a stocker."; return false; }
            GlovePriorityShelf = shelf;
            return true;
        }

        // ------------------------------------------------------------ sell a fixture (#13 long-press)
        /// <summary>RB-2.8 (#13): selling a fixture from the long-press popup.
        /// Stocked goods return to the warehouse first (units conserved, as
        /// every assignment change), then the fixture refunds half its base
        /// list cost. Build mode's Done still validates the layout after.</summary>
        public bool TrySellFixture(Shelf shelf, out string reason)
        {
            reason = null;
            if (shelf == null || !Shelves.Contains(shelf)) { reason = "That fixture is already gone."; return false; }
            if (shelf.Assigned && shelf.Stock > 0 && shelf.Product != null)
                Warehouse.ReturnOwned(shelf.Product.id, shelf.Stock, shelf.StockCost);
            if (shelf.Assigned) { shelf.Product = null; shelf.ProductIdx = -1; shelf.Stock = 0; shelf.StockCost = 0; }
            var def = FixtureDefOf(shelf.Fixture);
            int refund = def != null ? def.cost / 2 : 0;
            // Nobody may keep walking to, or working on, a fixture that is gone.
            foreach (var c in Customers) c.Targets.Remove(shelf);
            foreach (var a in Stockers)
                if (a.Shelf == shelf) { a.Shelf = null; a.CarryingBox = false; a.Route.Clear(); a.Phase = StockerPhase.Idle; a.Wait = 0; }
            if (GlovePriorityShelf == shelf) GlovePriorityShelf = null;
            shelf.Placed = false;
            Shelves.Remove(shelf);
            Cash = RoundMoney(Cash + refund);
            _blockedDirty = true;
            InvalidateDerived();
            OnLayoutChanged?.Invoke();
            return true;
        }

        // ------------------------------------------------------------ #14 daily objectives
        /// <summary>Generate (or keep) today's objective set. Called by GameLoop
        /// with the local date key whenever the game loads and at each autosave,
        /// so a session crossing midnight rolls over cleanly.</summary>
        public void EnsureDailyObjectives(string dayKey)
            => DailyObjectives.EnsureFor(dayKey, Served, Earned, MessesCleaned, CarsParked);

        public int FullShelfCount
        {
            get { int n = 0; foreach (var s in Shelves) if (s.Placed && s.Product != null && s.MaxStock > 0 && s.Stock >= s.MaxStock) n++; return n; }
        }

        public double DailyProgress(DailyObjective o)
            => DailyObjectivesState.ProgressOf(o, Served, Earned, FullShelfCount, MessesCleaned, CarsParked);

        /// <summary>Claim a completed objective's cash reward. Refuses quietly
        /// (false) for unknown, incomplete or already-claimed objectives.</summary>
        public bool ClaimDailyObjective(int idx)
        {
            if (idx < 0 || idx >= DailyObjectives.Objectives.Count) return false;
            var o = DailyObjectives.Objectives[idx];
            if (o.claimed || DailyProgress(o) < o.target) return false;
            o.claimed = true;
            Cash = RoundMoney(Cash + o.reward);
            return true;
        }

        // ------------------------------------------------------------ #12 warehouse overflow
        // The caveat, resolved: shelf-swap returns (WarehouseState.ReturnOwned)
        // are the player's OWN goods and are never discarded for lack of space,
        // so Used can legitimately exceed Capacity after a swap. 2.7 left that
        // as an unexplained "display reads full". The resolution is to make the
        // overflow a named, bounded, visible state instead of an anomaly:
        //   * OverflowUnits counts exactly the recovered goods above capacity.
        //   * New ORDERS still respect Free (which clamps at 0): an overflowing
        //     warehouse accepts no new orders until the returns are stocked.
        //   * Units and cost are conserved exactly — ReturnOwned/Take already
        //     guarantee this; OverflowUnits only names the excess.
        // WarehouseState.OverflowUnits carries the number; the HUD warehouse
        // line reads "FULL +N returned goods" while it is non-zero.
    }
}
