using NUnit.Framework;
using RetailBaron.Store;
using UnityEngine;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.2 beta phase 1 — Baron control latency budgets at the pure
    /// layer (the press→motion frame counts live in PlayMode
    /// BaronControlLatencyTests). Pins: foot-speed sync covers the Baron's
    /// full 3.0 m/s stride (the old 1.7 animator-speed cap made his legs
    /// glide at ~2.3 m/s), and the heading turn rate completes a 90° turn
    /// inside ~125 ms instead of the old exponential slerp's ~190 ms to 90%.
    /// </summary>
    public class BaronLatency282Tests
    {
        [Test]
        public void FootSyncCoversBaronStride()
        {
            float target = PersonAnimator.FootSyncTarget(StoreView.BaronWalkSpeed);
            float legSpeed = target * PersonAnimator.WalkClipSpeed;
            Assert.AreEqual(StoreView.BaronWalkSpeed, legSpeed, 0.05f,
                "legs must travel at ground speed at full Baron stride");
        }

        [Test]
        public void FootSyncIdleAndShopperSpeeds()
        {
            Assert.AreEqual(1f, PersonAnimator.FootSyncTarget(0f), 0.001f);
            // A shopper at clip speed plays the clip at authored rate.
            Assert.AreEqual(1f,
                PersonAnimator.FootSyncTarget(PersonAnimator.WalkClipSpeed), 0.001f);
            Assert.Less(PersonAnimator.FootSyncTarget(0.8f), 1f,
                "slow walkers get a slower cycle, not skating feet");
        }

        [Test]
        public void TurnBudget90DegreesWithin125ms()
        {
            float secsFor90 = 90f / StoreView.BaronTurnDegPerSec;
            Assert.LessOrEqual(secsFor90, 0.125f,
                "90-degree heading turn budget");
            // And it is a real rotation, not a snap: at 60 fps a frame of
            // turn is a readable step, well under a quarter turn.
            Assert.Less(StoreView.BaronTurnDegPerSec / 60f, 20f);
        }
    }
}
