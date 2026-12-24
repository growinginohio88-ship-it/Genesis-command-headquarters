using NUnit.Framework;
using RetailBaron.Store;
using UnityEngine;

namespace RetailBaron.Tests
{
    /// <summary>RB-W6 — quality scan fixes. The scan found the W1 cleanliness
    /// system had no representation anywhere (no store visual, no UI meter);
    /// the in-phase fix is the floor tint: StoreView.FloorTintForCleanliness
    /// drives the dressed floor's material colour from the sim's Cleanliness.
    /// These tests pin the tint curve itself (the PlayMode W6 scan capture
    /// proves the material actually wears it in the real scene).</summary>
    public class W6Tests
    {
        static void AssertColor(Color c, float r, float g, float b)
        {
            Assert.AreEqual(r, c.r, 0.001f, "red channel");
            Assert.AreEqual(g, c.g, 0.001f, "green channel");
            Assert.AreEqual(b, c.b, 0.001f, "blue channel");
        }

        [Test]
        public void FloorTintIsWhiteWhileTidy()
        {
            // The forgiving curve: nothing shows at or above 70 — a normally
            // kept store looks exactly as it did before W6.
            AssertColor(StoreView.FloorTintForCleanliness(100), 1f, 1f, 1f);
            AssertColor(StoreView.FloorTintForCleanliness(85), 1f, 1f, 1f);
            AssertColor(StoreView.FloorTintForCleanliness(70), 1f, 1f, 1f);
        }

        [Test]
        public void FloorTintReachesFullGrimeAtZero()
        {
            AssertColor(StoreView.FloorTintForCleanliness(0), 0.60f, 0.54f, 0.46f);
            // Out-of-range inputs clamp to the same ends, never overshoot.
            AssertColor(StoreView.FloorTintForCleanliness(-20), 0.60f, 0.54f, 0.46f);
        }

        [Test]
        public void FloorTintIsHalfwayAtThirtyFive()
        {
            var mid = StoreView.FloorTintForCleanliness(35);
            AssertColor(mid, 0.80f, 0.77f, 0.73f);
        }

        [Test]
        public void FloorTintDarkensMonotonicallyAsCleanlinessFalls()
        {
            float prev = 2f;
            for (int c = 100; c >= 0; c -= 5)
            {
                var tint = StoreView.FloorTintForCleanliness(c);
                Assert.LessOrEqual(tint.r, prev + 0.0001f, "red must never brighten as cleanliness falls (at " + c + ")");
                Assert.Less(tint.r, 1f + 0.0001f);
                prev = tint.r;
            }
            // And the fall is real, not a rounding artefact: at 0 the floor
            // is at most two-thirds as bright as at 100.
            Assert.LessOrEqual(StoreView.FloorTintForCleanliness(0).r, 0.65f);
        }
    }
}
