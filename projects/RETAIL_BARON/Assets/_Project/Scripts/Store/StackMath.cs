using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Prototype 2.1 — sprite-stacking maths (pure, unit-tested). Since 2.8.1
    /// (Mark: no billboarding/shear — nothing may move as the camera moves) the
    /// only runtime use is picking front/side/back art from the entity's heading
    /// relative to the FIXED store front (reference yaw 0, the main camera's
    /// side), never from the live camera. Lean/ViewShear/WidthScale/Mirrored
    /// are retained as tested pure maths for legacy callers but drive nothing
    /// on screen: PuppetRig passes shear 0 and full width.
    /// </summary>
    public static class StackMath
    {
        /// <summary>Wrap an angle difference to [-180, 180].</summary>
        public static float WrapDeg(float d)
        {
            d %= 360f;
            if (d > 180f) d -= 360f;
            if (d < -180f) d += 360f;
            return d;
        }

        /// <summary>Heading relative to a reference yaw: 0 = facing the reference
        /// (runtime passes the fixed store-front yaw 0), ±90 = crossing, 180 = away.</summary>
        public static float RelDeg(float headingDeg, float camYawDeg) => WrapDeg(headingDeg - camYawDeg);

        /// <summary>Apparent width of a turned figure: full face-on, ~45% side-on.</summary>
        public static float WidthScale(float relDeg)
        {
            float c = Mathf.Abs(Mathf.Cos(relDeg * Mathf.Deg2Rad));
            return 0.45f + 0.55f * c;
        }

        /// <summary>Side-on figures mirror (we see their other side).</summary>
        public static bool Mirrored(float relDeg) => Mathf.Sin(relDeg * Mathf.Deg2Rad) < -0.05f;

        /// <summary>Prototype 2.2 — which directional view a heading shows:
        /// 0 front (|rel| ≤ 55°), 1 side (55–125°), 2 back (≥ 125°).</summary>
        public static int ViewBucket(float relDeg)
        {
            float a = Mathf.Abs(WrapDeg(relDeg));
            return a <= 55f ? 0 : a <= 125f ? 1 : 2;
        }

        /// <summary>Prototype 2.3 — the bucket the rig should actually show, with a
        /// 3° hysteresis band around each boundary. A figure whose heading hovers
        /// on a boundary (a shopper crossing the frame diagonally while the camera
        /// pans) otherwise swaps its whole art set back and forth every few frames;
        /// with hysteresis it must commit 3° past the line before the view changes,
        /// and 3° back before it changes again. The pure ViewBucket boundaries are
        /// unchanged — this only debounces them.</summary>
        public static int ViewBucketHysteresis(float relDeg, int current)
        {
            const float H = 3f;
            float a = Mathf.Abs(WrapDeg(relDeg));
            switch (current)
            {
                case 0: return a > 125f + H ? 2 : a > 55f + H ? 1 : 0;
                case 1: return a > 125f + H ? 2 : a < 55f - H ? 0 : 1;
                case 2: return a < 55f - H ? 0 : a < 125f - H ? 1 : 2;
                default: return ViewBucket(relDeg);
            }
        }

        /// <summary>Apparent width per view bucket: the front keeps the 2.1 cosine
        /// narrowing, the profile reads near-full width, the back is full width.</summary>
        public static float ViewWidth(float relDeg, int bucket)
        {
            if (bucket == 1) return 0.95f;
            if (bucket == 2) return 1f;
            return WidthScale(relDeg);
        }

        /// <summary>Slice shear per view bucket: full lean on the front diagonal,
        /// gentler in profile (the slices still step up), softest from behind.</summary>
        public static float ViewShear(float relDeg, int bucket)
        {
            float f = bucket == 1 ? 0.35f : bucket == 2 ? 0.6f : 1f;
            return Lean(relDeg) * f;
        }

        /// <summary>Slice shear: metres of sideways offset per metre of height. Zero
        /// face-on, max side-on — the slices lean into the turn.</summary>
        public static float Lean(float relDeg) => Mathf.Sin(relDeg * Mathf.Deg2Rad) * 0.16f;

        /// <summary>
        /// Knee flexion (degrees) for one leg of a two-segment walk. The thigh swings on
        /// sin(phase); the knee folds while that leg swings forward through the air
        /// (cos(phase) &gt; 0 for the left leg, phase+π for the right) and is straight at
        /// plant/push-off. Returns a positive fold; the rig applies it counter to the
        /// thigh so the shin trails then extends — stride, lift, plant.
        /// </summary>
        public static float KneeFlex(float phase, bool leftLeg)
        {
            float p = leftLeg ? phase : phase + Mathf.PI;
            float lift = Mathf.Max(0f, Mathf.Cos(p));
            return lift * lift * 42f;
        }

        /// <summary>Thigh swing (degrees) for the same phase convention as KneeFlex.</summary>
        public static float ThighSwing(float phase, bool leftLeg)
        {
            float p = leftLeg ? phase : phase + Mathf.PI;
            return Mathf.Sin(p) * 30f;
        }
    }
}
