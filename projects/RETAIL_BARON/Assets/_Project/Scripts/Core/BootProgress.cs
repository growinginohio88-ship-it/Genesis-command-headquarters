namespace RetailBaron.Core
{
    /// <summary>
    /// RB-2.8 (#16) — REAL loading progress. The 2.7 splash ran a fake 2.2s
    /// timer; this is fed by the actual boot checkpoints (economy built, save
    /// restored, store view built, HUD built) and the splash bar reads it
    /// directly: the bar can lag behind the truth while it animates, but it
    /// can never run ahead of it, and the splash cannot finish before
    /// <see cref="Done"/>.
    /// </summary>
    public static class BootProgress
    {
        public static float Fraction { get; private set; }
        public static string Label { get; private set; } = "Waking the Baron…";
        public static bool Done => Fraction >= 1f;

        public static void Reset() { Fraction = 0f; Label = "Waking the Baron…"; }

        public static void Stage(float fraction, string label)
        {
            if (fraction > Fraction) Fraction = fraction;
            if (!string.IsNullOrEmpty(label)) Label = label;
        }

        public static void Complete() { Fraction = 1f; Label = "Open for business"; }
    }
}
