using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    public sealed class Shelf
    {
        public int SlotIndex;
        public ShelfSlotDef Slot;

        // FINAL-2.5 (scan SM-1): the sim's derived values (footfall, stocked
        // departments, Reputation drift, collection support) are cached on the
        // sim and invalidated through these setters — Stock, Product and Placed
        // are the three shelf fields those values read, so every write from
        // anywhere (sim, save restore, tests) bumps the owner's derived stamp.
        // Set by StoreSimulation when the shelf is created; null until then, and
        // writes before that are harmless (a fresh sim computes on first read).
        internal StoreSimulation Owner;
        ProductDef _product;
        public ProductDef Product
        {
            get => _product;
            set { _product = value; Owner?.InvalidateDerived(); }
        }
        int _stock;
        public int Stock
        {
            get => _stock;
            set { _stock = value; Owner?.InvalidateDerived(); }
        }
        public int MaxStock;
        public bool Claimed;
        public Vec2 Position;
        public int Row => Slot.row;
        public float Fill => MaxStock == 0 ? 0 : (float)Stock / MaxStock;

        // Player placement (Baron Engine — Placement): grid anchor cell + facing.
        // Rot: 0 faces +z (front), 1 faces +x, 2 faces -z, 3 faces -x. Placed=false means the
        // shelf is in the layout tray: it keeps its stock but cannot be shopped or restocked.
        public int GridX, GridZ, Rot;
        bool _placed = true;
        public bool Placed
        {
            get => _placed;
            set { _placed = value; Owner?.InvalidateDerived(); }
        }

        // Prototype 2.1 fixture flow: the fixture kind is chosen when the shelf is bought;
        // the product is assigned afterwards (Product == null until then). Legacy shelves
        // created from slots carry the fixture kind of their home department.
        public FixtureKind Fixture;
        public int ProductIdx = -1;
        public bool Assigned => Product != null;

        // RB-U04 inventory accounting: the invoice value of the stock currently on this
        // shelf. Purchases and warehouse transfers add their actual invoice cost; each
        // unit a shopper picks removes its proportional share, so the ledger's cost of
        // goods sold is what the stock really cost. Stock set directly (save restore,
        // offline sell-down) re-bases at standard unit cost in the code that sets it.
        public double StockCost;

        /// <summary>Proportional share of a total cost for <paramref name="units"/> of
        /// <paramref name="stock"/> units; the final unit takes whatever remains, so
        /// allocations always sum exactly to the total.</summary>
        public static double CostForUnits(double total, int stock, int units)
        {
            if (stock <= 0 || units <= 0 || total <= 0) return 0;
            if (units >= stock) return StoreSimulation.RoundMoney(total);
            return StoreSimulation.RoundMoney(total * units / stock);
        }

        public void AddStock(int units, double invoiceCost)
        {
            if (units <= 0) return;
            Stock += units;
            StockCost = StoreSimulation.RoundMoney(StockCost + (double.IsNaN(invoiceCost) || double.IsInfinity(invoiceCost) ? 0 : invoiceCost));
            if (Stock == 0) StockCost = 0;
        }

        /// <summary>Remove one unit (a shopper picking it up). Returns its cost share.</summary>
        public double TakeOne()
        {
            if (Stock <= 0) return 0;
            double cost = CostForUnits(StockCost, Stock, 1);
            Stock--;
            StockCost = StoreSimulation.RoundMoney(StockCost - cost);
            if (Stock == 0) StockCost = 0;
            return cost;
        }
    }

    /// <summary>A purchased decoration placed in the store (Baron Engine — Decor).</summary>
    public sealed class PlacedDecor
    {
        public string DecorId;
        public int GridX, GridZ;
        public bool Wall; // wall pieces hang on the perimeter and never block a path
    }

    public enum CustomerPhase { Walk, Pick, Queued, Scanning, Gone }
    enum CustomerNext { None, Pick, Queue, Exit, Scan }

    /// <summary>RB-W4 — shopper archetypes. An archetype is NOT a parallel shopper
    /// system: it only bends the existing knobs on a Customer (walk speed, queue
    /// patience, basket size/cap, and target-picking preference) at spawn time.
    /// Regular is exactly the pre-W4 behaviour and stays the majority.</summary>
    public enum ShopperArchetype { Regular = 0, Browser = 1, Family = 2, Hurried = 3, BigSpender = 4 }

    /// <summary>RB-W4 — a thief's life: Grabbing (walking to shelves / picking),
    /// Fleeing (heading for the door with the goods), Caught (tap or guard — goods
    /// recovered), Gone (escaped — goods booked as walkout loss).</summary>
    public enum ThiefState { None = 0, Grabbing = 1, Fleeing = 2, Caught = 3, Gone = 4 }

    public sealed class Customer
    {
        public int Id;
        public Vec2 Position;
        public float Heading; // radians, 0 = facing +z
        public CustomerPhase Phase;
        public int Items;
        public int BagValue;
        public double BagCost; // RB-U04: actual cost of the goods in the bag (ledger COGS / walkout loss)
        public float Patience;       // seconds left while queued
        public float PatienceFrac;   // 0..1 for the mood bubble
        public bool Angry;
        public int Look;             // random seed for the view to pick a look

        // RB-W4: archetype + the knobs it bent at spawn (1.0 = the pre-W4 defaults).
        public ShopperArchetype Archetype = ShopperArchetype.Regular;
        public float SpeedMult = 1f;
        public float PatienceMult = 1f;
        public float PatienceMax;    // patience this shopper entered the queue with (PatienceFrac denominator)
        public int BasketCap = 1;    // planned maximum items for this visit
        public int TillIndex;

        // RB-2.8.2 Phase 3: how this party arrived. BayIndex >= 0 = parked
        // in that bay (the bay is theirs until they leave); -1 = walked in.
        // PartySize is driver + passengers shopping together as one party
        // (the view walks them in together); IsVip parties carry a gold tag
        // and a bigger basket. BasketKind: 0 basket, 1 cart.
        public int BayIndex = -1;
        public bool ArrivedByCar;
        public int PartySize = 1;
        public bool IsVip;
        public int BasketKind;
        /// <summary>The party's shopping list (product names, in plan order) —
        /// what the basket/cart is being filled from.</summary>
        public readonly List<string> ShoppingList = new List<string>();

        // RB-W4: thieves are a separate rare ROLE on the same Customer entity.
        public bool IsThief;
        public ThiefState ThiefState = ThiefState.None;
        /// <summary>Goods a thief has grabbed, per item: the shelf it came off and
        /// its cost share — a catch returns each item to its own shelf.</summary>
        internal readonly List<(Shelf shelf, string productId, double cost)> Loot = new List<(Shelf, string, double)>();

        public readonly List<Shelf> Targets = new List<Shelf>(); // RB-W4: public so views/tests can read a shopper's plan
        public Shelf Current;
        internal List<Vec2> Route = new List<Vec2>();
        internal CustomerNext Next;
        internal float Timer;
    }

    public enum StockerPhase { Idle, Walk, Home, Stock }

    public sealed class Stocker
    {
        public int Index;
        public Vec2 Position;
        public float Heading;
        public StockerPhase Phase;
        public bool CarryingBox;

        internal List<Vec2> Route = new List<Vec2>();
        internal Shelf Shelf;
        internal float Timer;
        internal float Wait;
    }

    public sealed class CashierJob
    {
        public Customer Customer;
        public float T;
        public bool Busy => Customer != null;
    }

    // ------------------------------------------------------------ staff (RB-W3)
    /// <summary>RB-W3: the roles a staff member can hold. Cashiers and stockers were
    /// modelled as bare counts (Upg levels / Stocker agents); the manager is new.</summary>
    public enum StaffRole { Cashier = 0, Stocker = 1, Manager = 2, Guard = 3, Janitor = 4 } // RB-2.8.2 Phase 3: janitor appended, saved role ints keep meaning

    /// <summary>RB-W3: the player's pay policy per role. Fair is the pre-W3 wage
    /// (multiplier exactly 1.0); Low pays 0.8x, Generous 1.3x. The band feeds the ONE
    /// ledger wage path (OperatingLedger) and the member's morale target.</summary>
    public enum WageBand { Low = 0, Fair = 1, Generous = 2 }

    /// <summary>
    /// RB-W3 — one hired person's record: role, Speed, Skill, Experience (XP) and
    /// Morale. Speed/Skill start at the base 50, rise as XP from completed work is
    /// converted (see StoreSimulation.AwardStaffXp), and fall ONLY via sustained low
    /// morale, never below the floor of 30 — a worker is slowed, never crushed.
    /// Morale runs 0..100, starts at 75, and drifts toward the wage band's target
    /// (Low 45 / Fair 70 / Generous 95) adjusted by workload. Plain serializable
    /// fields so a store's roster rides the v4 save as one additive array.
    /// </summary>
    [Serializable]
    public sealed class StaffMember
    {
        public int role; // StaffRole
        public string name; // RB-2.8.2 Phase 3: the person's name (additive; absent = generated)
        public bool offDuty;
        public float speed = 50f;
        public float skill = 50f;
        public float xp;
        public float morale = 75f;

        public StaffRole Role => (StaffRole)role;
        /// <summary>Overall quality: the mean of Speed and Skill.</summary>
        public float Quality => (speed + skill) * 0.5f;
        /// <summary>Staff level from experience: 1 + a level per 20 XP, cap 5.
        /// The visible "upgrade depth" of a person — tags and roster show it.</summary>
        public int Level => 1 + Math.Min(4, (int)(Math.Max(0f, xp) / 20f));

        internal StaffMember Copy() => (StaffMember)MemberwiseClone();
    }
}
