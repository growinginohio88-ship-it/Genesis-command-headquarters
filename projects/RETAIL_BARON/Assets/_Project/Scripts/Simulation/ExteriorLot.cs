namespace RetailBaron.Simulation
{
    /// <summary>
    /// Baron Engine — Exterior module (allocation half). The parking lot in front of the
    /// store: a fixed set of bays, each held by at most one arriving car. When the lot is
    /// full, arrivals walk in from the sidewalk instead (the view's documented fallback).
    /// Pure C# so EditMode tests cover allocation exactly.
    /// </summary>
    public sealed class ExteriorLot
    {
        readonly bool[] _bays;
        public ExteriorLot(int capacity) { _bays = new bool[System.Math.Max(1, capacity)]; }
        public int Capacity => _bays.Length;
        public int FreeCount { get { int n = 0; foreach (var b in _bays) if (!b) n++; return n; } }
        public bool Full => FreeCount == 0;
        /// <summary>Reserve a bay for an arriving car. Returns the bay index, or -1 when full (walk-in).</summary>
        public int Allocate()
        {
            for (int i = 0; i < _bays.Length; i++) if (!_bays[i]) { _bays[i] = true; return i; }
            return -1;
        }
        public void Free(int bay) { if (bay >= 0 && bay < _bays.Length) _bays[bay] = false; }
        public bool Occupied(int bay) => bay >= 0 && bay < _bays.Length && _bays[bay];
    }

    public static class SignTiers
    {
        /// <summary>The storefront sign IS Marketing made visible (one story for rank, sign
        /// and marketing): L0 painted board, L1 carved + gold letters, L2 imperial crest,
        /// L3 grand marquee. Marketing's traffic multiplier is the sign's footfall effect.</summary>
        public static int TierForMarketing(int marketingLevel)
            => marketingLevel <= 0 ? 0 : marketingLevel < 3 ? 1 : marketingLevel < 5 ? 2 : 3;
        public static string Name(int tier) => tier switch
        {
            0 => "Painted board",
            1 => "Carved sign, gold letters",
            2 => "Imperial crest sign",
            _ => "Grand marquee",
        };
    }
}
