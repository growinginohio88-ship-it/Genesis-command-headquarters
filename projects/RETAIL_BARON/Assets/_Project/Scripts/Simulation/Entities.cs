using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    public sealed class Shelf
    {
        public int SlotIndex;
        public ShelfSlotDef Slot;
        public ProductDef Product;
        public int Stock;
        public int MaxStock;
        public bool Claimed;
        public Vec2 Position;
        public int Row => Slot.row;
        public float Fill => MaxStock == 0 ? 0 : (float)Stock / MaxStock;
    }

    public enum CustomerPhase { Walk, Pick, Queued, Scanning, Gone }
    enum CustomerNext { None, Pick, Queue, Exit }

    public sealed class Customer
    {
        public int Id;
        public Vec2 Position;
        public float Heading; // radians, 0 = facing +z
        public CustomerPhase Phase;
        public int Items;
        public int BagValue;
        public float Patience;       // seconds left while queued
        public float PatienceFrac;   // 0..1 for the mood bubble
        public bool Angry;
        public int Look;             // random seed for the view to pick a look

        internal readonly List<Shelf> Targets = new List<Shelf>();
        internal Shelf Current;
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
}
