using NUnit.Framework;
using RetailBaron.Store;
using UnityEngine;

namespace RetailBaron.Tests.EditMode
{
    /// <summary>Prototype 2.2 — directional view maths (RB-A04): bucket boundaries,
    /// per-view widths and shear scaling.</summary>
    public class Proto22Tests
    {
        [Test]
        public void ViewBucketBoundaries()
        {
            Assert.AreEqual(0, StackMath.ViewBucket(0f));
            Assert.AreEqual(0, StackMath.ViewBucket(55f));
            Assert.AreEqual(0, StackMath.ViewBucket(-55f));
            Assert.AreEqual(1, StackMath.ViewBucket(56f));
            Assert.AreEqual(1, StackMath.ViewBucket(90f));
            Assert.AreEqual(1, StackMath.ViewBucket(-90f));
            Assert.AreEqual(1, StackMath.ViewBucket(125f));
            Assert.AreEqual(2, StackMath.ViewBucket(126f));
            Assert.AreEqual(2, StackMath.ViewBucket(180f));
            Assert.AreEqual(2, StackMath.ViewBucket(-179f));
            Assert.AreEqual(0, StackMath.ViewBucket(359f)); // wraps to -1
        }

        [Test]
        public void ViewWidths()
        {
            Assert.AreEqual(1f, StackMath.ViewWidth(0f, 0), 0.001f);
            Assert.AreEqual(0.45f, StackMath.ViewWidth(90f, 0), 0.001f); // 2.1 cosine at profile
            Assert.AreEqual(0.95f, StackMath.ViewWidth(90f, 1), 0.001f);
            Assert.AreEqual(1f, StackMath.ViewWidth(180f, 2), 0.001f);
        }

        [Test]
        public void ViewShearScalesPerBucket()
        {
            float front = StackMath.ViewShear(90f, 0);
            float side = StackMath.ViewShear(90f, 1);
            float back = StackMath.ViewShear(180f, 2);
            Assert.AreEqual(0.16f, front, 0.001f);
            Assert.AreEqual(0.16f * 0.35f, side, 0.001f);
            Assert.AreEqual(0f, back, 0.001f); // dead astern: no sideways lean
            Assert.AreEqual(0f, StackMath.ViewShear(0f, 0), 0.001f);
        }
    }
}
