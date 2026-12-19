using UnityEngine;

namespace RetailBaron.UI
{
    // Candidate helper for the 2.3 UI pass. Copy into the verified project only
    // after inspecting the final UiButton and UiKit implementations.
    // Inputs are opaque authored sRGB colors, not measured screen pixels.
    public static class BaronButtonReadability
    {
        public static readonly Color WarmInk = new Color32(42, 13, 18, 255);
        public const float MinimumContrast = 4.5f;

        static float Linear(float v)
        {
            v = Mathf.Clamp01(v);
            return v <= 0.04045f ? v / 12.92f : Mathf.Pow((v + 0.055f) / 1.055f, 2.4f);
        }

        public static float Luminance(Color c)
        {
            return 0.2126f * Linear(c.r) + 0.7152f * Linear(c.g) + 0.0722f * Linear(c.b);
        }

        public static float Contrast(Color a, Color b)
        {
            float x = Luminance(a), y = Luminance(b);
            return (Mathf.Max(x, y) + 0.05f) / (Mathf.Min(x, y) + 0.05f);
        }

        public static Color TextOn(Color opaqueFace)
        {
            if (Contrast(opaqueFace, WarmInk) >= MinimumContrast) return WarmInk;
            if (Contrast(opaqueFace, Color.white) >= MinimumContrast) return Color.white;
            return Color.black;
        }
    }
}
