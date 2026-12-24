using System;

namespace RetailBaron.Simulation
{
    public enum FtueCard { None, Scan, Restock, Grow, CashierCoach, CameraCoach }

    /// <summary>RB-2.8.1 — the blank-canvas opening, in the ONE order the game
    /// teaches and OpenBlockReason enforces: buy the register, place it, place
    /// a shelf, choose its goods, order stock (it arrives on the warehouse
    /// closet's back shelf), carry it to the shelf, open for customers.
    /// The register leads because its queue band shapes the floor — shelves
    /// placed first can wall off the till line — and because without it
    /// nothing can be sold. Mark's #19 ruling (a shelf must be placed before
    /// it can be restocked) sits inside this order untouched: stock only
    /// ever lands on a placed shelf.</summary>
    public enum OpeningStep
    {
        BuyRegister, PlaceRegister, PlaceShelf, ChooseGoods,
        OrderStock, CarryToShelf, OpenStore, Done,
    }

    /// <summary>State-derived opening tracker: every step asks the sim whether
    /// it already happened, so buying out of order (shelf before register)
    /// simply checks that step off — the teaching order never soft-locks.
    /// The HUD checklist renders PromptFor verbatim; no UI-side state.</summary>
    public static class OpeningFlow
    {
        public static OpeningStep StepFor(StoreSimulation s)
        {
            if (s == null || s.StoreOpen) return OpeningStep.Done;
            if (!s.HasRegister) return OpeningStep.BuyRegister;
            if (!s.RegisterPlaced) return OpeningStep.PlaceRegister;
            bool placed = false, assigned = false, stocked = false;
            foreach (var sh in s.Shelves)
            {
                if (!sh.Placed) continue;
                placed = true;
                if (sh.Assigned) assigned = true;
                if (sh.Assigned && sh.Stock > 0) stocked = true;
            }
            if (!placed) return OpeningStep.PlaceShelf;
            if (!assigned) return OpeningStep.ChooseGoods;
            if (!stocked)
                return s.Warehouse.ReadyUnits > 0 || s.Warehouse.IncomingUnits > 0
                    ? OpeningStep.CarryToShelf : OpeningStep.OrderStock;
            return OpeningStep.OpenStore;
        }

        /// <summary>The one plain sentence for the current step. Missing-
        /// requirement states speak; nothing stalls silently.</summary>
        public static string PromptFor(StoreSimulation s)
        {
            switch (StepFor(s))
            {
                case OpeningStep.BuyRegister:
                    return "Buy a cash register in Build ($" + StoreSimulation.CashRegisterPrice + ") — your blank canvas starts with nothing.";
                case OpeningStep.PlaceRegister:
                    return "Place your cash register where you want it.";
                case OpeningStep.PlaceShelf:
                    return s.Shelves.Count > 0
                        ? "Place your shelf on the floor."
                        : "Buy a shelf in Build and place it on the floor.";
                case OpeningStep.ChooseGoods:
                    return "Tap your shelf and choose what it stocks.";
                case OpeningStep.OrderStock:
                    return "Order stock — it arrives on the warehouse closet's back shelf.";
                case OpeningStep.CarryToShelf:
                    return s.Warehouse.ReadyUnits > 0
                        ? "Carry stock from the warehouse closet to your shelf."
                        : "Your stock is on its way to the warehouse closet…";
                case OpeningStep.OpenStore:
                    return s.OpenBlockReason() ?? "Ready — open the store!";
                default:
                    return "";
            }
        }
    }

    /// <summary>
    /// First-time-user-experience tracker (WO2-3, re-sequenced for player placement).
    /// Steps: 0 = lay out the store and open it, 1 = scan, 2 = restock, 3 = grow (third shelf),
    /// 4 = done. State-checked, not sequence-locked: every step asks the simulation whether its
    /// action already happened and skips itself if so. Two one-time coach cards follow the steps:
    /// the camera coach (drag/pinch) and the deferred cashier coach (first time $220 is in hand).
    /// Progress lives on the simulation so SaveData persists it; this class holds only timers.
    ///
    /// RB-U07 consolidation: step 0 has NO card here any more. The setup checklist
    /// (GameHudProto21, rendering OpeningFlow above) is the ONE teacher for the
    /// blank-canvas opening (register → shelf → goods → order → carry → open);
    /// the legacy Layout card taught the pre-2.1 flow alongside it and the
    /// two contradicted each other in the first five minutes (deep-scan A5). This tracker
    /// starts teaching at the till, once the store is open.
    /// </summary>
    public sealed class FtueTracker
    {
        public const int DoneStep = 4;
        public const float RestockStepTimeoutSecs = 20f;
        public const int CashierCoachCash = 220;

        readonly StoreSimulation _sim;
        double _stepShownAt = -1;
        int _timedStep = -1;

        public FtueTracker(StoreSimulation sim) { _sim = sim; }

        /// <summary>Set for one Tick after the last step completes, so the HUD can toast the outro.</summary>
        public bool JustCompleted { get; private set; }

        public bool IsDone => _sim.FtueStep >= DoneStep;
        public bool CoachVisible { get; private set; }
        public bool CameraCoachVisible { get; private set; }

        public void Tick()
        {
            JustCompleted = false;
            var s = _sim;

            if (!IsDone)
            {
                // Step 0 (setup): owned by the 2.1 checklist; done the moment the store
                // first opens (SetupDone flips with it), however it was arranged.
                if (s.FtueStep == 0 && (s.StoreOpen || s.SetupDone)) Advance(1);
                // Step 1 (scan): done the moment anyone has been served.
                if (s.FtueStep == 1 && s.Served > 0) Advance(2);
                // Step 3 (grow): done the moment a third shelf exists.
                if (s.FtueStep == 3 && s.Shelves.Count >= 3) Complete();
            }

            // Camera coach: once, after the tutorial, while the store is open.
            CameraCoachVisible = IsDone && !s.CameraCoachShown && s.StoreOpen;

            // Deferred cashier coach: once only, the first time the player can afford one.
            if (IsDone && !s.CashierCoachShown)
            {
                if (s.Upg[UpgradeId.Cashier] > 0) { s.CashierCoachShown = true; CoachVisible = false; }
                else CoachVisible = s.Cash >= CashierCoachCash;
            }
            else CoachVisible = false;
        }

        void Advance(int step)
        {
            _sim.FtueStep = step;
            _stepShownAt = _sim.Time;
            _timedStep = step;
        }

        void Complete()
        {
            _sim.FtueStep = DoneStep;
            JustCompleted = true;
        }

        /// <summary>The HUD reports every restock (button, shelf tap or stocker) here; the restock step advances on the first one that adds stock.</summary>
        public void NotifyRestock(int unitsAdded)
        {
            if (unitsAdded > 0 && _sim.FtueStep == 2) Advance(3);
        }

        /// <summary>Skip ends the FTUE permanently, coach cards included.
        /// Skipping a coach card dismisses that coach forever too.
        /// RB-2.8.1: the cashier coach must be silenced here as well — the
        /// blank-canvas stake is $260 (the old $200 + the register the player
        /// now buys), already over the $220 coach threshold, so a player who
        /// skipped the tutorial was greeted by the cashier coach on the very
        /// next tick. Skip means skip.</summary>
        public void Skip()
        {
            if (CameraCoachVisible) { DismissCameraCoach(); return; }
            if (CoachVisible) { DismissCoach(); return; }
            if (!IsDone)
            {
                _sim.FtueStep = DoneStep;
                _sim.CameraCoachShown = true;
                _sim.CashierCoachShown = true;
                CoachVisible = false;
                CameraCoachVisible = false;
            }
        }

        public void DismissCoach()
        {
            _sim.CashierCoachShown = true;
            CoachVisible = false;
        }

        public void DismissCameraCoach()
        {
            _sim.CameraCoachShown = true;
            CameraCoachVisible = false;
        }

        /// <summary>Which card (if any) should be on screen right now. Pure read; call Tick first.</summary>
        public FtueCard Current
        {
            get
            {
                var s = _sim;
                if (CoachVisible) return FtueCard.CashierCoach;
                if (CameraCoachVisible) return FtueCard.CameraCoach;
                switch (s.FtueStep)
                {
                    case 0:
                        // No card during setup: the 2.1 checklist is the only teacher
                        // until the doors open (RB-U07).
                        return FtueCard.None;
                    case 1:
                        // Scan shows when the first customer reaches the line.
                        return s.Queue.Count > 0 ? FtueCard.Scan : FtueCard.None;
                    case 2:
                        // Restock shows when a shelf is at half stock or worse, or 20 s after the scan step.
                        if (_timedStep != 2) { _timedStep = 2; _stepShownAt = s.Time; }
                        foreach (var sh in s.Shelves) if (sh.Placed && sh.Fill <= 0.5f) return FtueCard.Restock;
                        return s.Time - _stepShownAt >= RestockStepTimeoutSecs ? FtueCard.Restock : FtueCard.None;
                    case 3:
                        // Grow waits until the third shelf is affordable; the goal card points at rewards meanwhile.
                        return s.Cash >= s.AddShelfCost ? FtueCard.Grow : FtueCard.None;
                    default:
                        return FtueCard.None;
                }
            }
        }

        public static string Title(FtueCard card)
        {
            switch (card)
            {
                case FtueCard.Scan: return "Tap the customer at the till to scan them";
                case FtueCard.Restock: return "Tap Restock to refill the shelves";
                case FtueCard.Grow: return "Build your third shelf";
                case FtueCard.CashierCoach: return "You can afford a Cashier";
                case FtueCard.CameraCoach: return "Have a good look around";
                default: return "";
            }
        }

        public static string Body(FtueCard card)
        {
            switch (card)
            {
                case FtueCard.Scan: return "Fast successive scans build a combo multiplier on every sale.";
                case FtueCard.Restock: return "Stock costs cash. Shoppers pay more than it cost — that margin is your profit.";
                case FtueCard.Grow: return "Goal rewards help fund it. A fuller floor sells more per customer. New shelves arrive in your tray — place them from Layout.";
                case FtueCard.CashierCoach: return "They scan the line for you — the job you did by hand, automated.";
                case FtueCard.CameraCoach: return "Drag to pan, pinch to zoom, double-tap to return to the full view. The Baron rewards a close inspection.";
                default: return "";
            }
        }

        public const string OutroToast = "That's the loop: lay out, stock, scan, grow. Goals up top will guide you.";
    }
}
