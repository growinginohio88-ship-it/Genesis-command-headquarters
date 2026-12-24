using System;
using NUnit.Framework;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;

namespace RetailBaron.Tests.EditMode
{
    /// <summary>Prototype 2.3 — Posterity Polish: the Bottleneck null-guard
    /// regression (the one code fix in this art-led run), view-transition
    /// smoothing maths (hysteresis + damped shear), and the tray-medallion
    /// catalog wiring.</summary>
    public class Proto23Tests
    {
        static Economy E => EconomyDefaults.Create();

        // RB-2.8.1 (Mark's blank-canvas ruling): the register is bought and
        // placed first, and Bottleneck now — correctly — names a missing
        // register before any shelf advice (pinned by
        // Integration281Tests.BottleneckNamesTheRegisterBeforeAnythingElse).
        // These tests are about the SHELF rules, so their setups complete
        // the opening order's first step (buy + place the register, as
        // OpeningFlow teaches) before QuickLayout places the shelves around
        // it. Without this the two Tolerates* tests also
        // passed vacuously: Evaluate returned the register line before ever
        // touching the unassigned fixture they exist to exercise.
        static void BuyAndPlaceRegister(StoreSimulation s)
        {
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.CashRegister, out var why), why);
            var (ax, az) = LayoutGrid.AnchorForCentre(StoreLayout.RegisterPos, 0);
            Assert.IsTrue(s.TryPlaceCheckout(ax, az, 0, out why), why);
        }

        // ---------------------------------------------------- Bottleneck fix
        [Test]
        public void BottleneckToleratesPlacedUnassignedFixture()
        {
            // The 2.2-flagged crash: a fixture placed on the floor BEFORE its
            // goods are chosen has Product == null and Stock == 0. Bottleneck
            // .Evaluate dereferenced Product in three rules and threw.
            var s = StoreSimulation.NewGame(E, new SystemRandom(31));
            s.BeginPlacement();
            BuyAndPlaceRegister(s);
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(shelf.Placed);
            Assert.IsNull(shelf.Product, "fixture starts unassigned — the crash condition");
            Assert.AreEqual(0, shelf.Stock);
            Assert.DoesNotThrow(() => Bottleneck.Evaluate(s));
            Assert.IsFalse(string.IsNullOrEmpty(Bottleneck.Evaluate(s).Label));
        }

        [Test]
        public void BottleneckToleratesUnassignedBesideStocked()
        {
            // Mixed floor: one assigned + stocked shelf, one placed unassigned,
            // cash below the cheapest assigned restock — rules 4 and 5 both
            // walked the unassigned shelf before the fix.
            var s = StoreSimulation.NewGame(E, new SystemRandom(32));
            s.BeginPlacement();
            BuyAndPlaceRegister(s);
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out _));
            Assert.IsTrue(s.QuickLayout());
            var assigned = s.Shelves[0];
            int apples = E.products.FindIndex(p => p.id == "apples");
            Assert.IsTrue(s.AssignProduct(assigned, apples, out _));
            s.RestockShelf(assigned);
            Assert.IsNull(s.Shelves[1].Product);
            s.Cash = 0;
            Assert.DoesNotThrow(() => Bottleneck.Evaluate(s));
            Assert.IsFalse(string.IsNullOrEmpty(Bottleneck.Evaluate(s).Label));
        }

        [Test]
        public void BottleneckStillNamesEmptyAssignedShelf()
        {
            // The guard must not mute the advisor: an assigned shelf at zero
            // stock is still rule 1, named by its product.
            var s = StoreSimulation.NewGame(E, new SystemRandom(33));
            s.BeginPlacement();
            BuyAndPlaceRegister(s);
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            Assert.IsTrue(s.QuickLayout());
            var shelf = s.Shelves[0];
            int apples = E.products.FindIndex(p => p.id == "apples");
            Assert.IsTrue(s.AssignProduct(shelf, apples, out _));
            Assert.AreEqual(0, shelf.Stock);
            var r = Bottleneck.Evaluate(s);
            Assert.IsTrue(r.Label.Contains("Crisp Apples"), "rule 1 names the product: " + r.Label);
            Assert.IsTrue(r.Label.Contains("empty"), r.Label);
        }

        [Test]
        public void BottleneckDedupesSameProductAcrossTwoEmptyShelves()
        {
            // POLISH #2 (R2-4): two empty shelves selling the SAME product
            // used to read "Crisp Apples and Crisp Apples shelf is empty".
            // The name is deduped and the singular form kept.
            var s = StoreSimulation.NewGame(E, new SystemRandom(34));
            s.BeginPlacement();
            BuyAndPlaceRegister(s);
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            Assert.IsTrue(s.QuickLayout());
            int apples = E.products.FindIndex(p => p.id == "apples");
            Assert.IsTrue(s.AssignProduct(s.Shelves[0], apples, out _));
            Assert.IsTrue(s.AssignProduct(s.Shelves[1], apples, out _));
            Assert.AreEqual(0, s.Shelves[0].Stock);
            Assert.AreEqual(0, s.Shelves[1].Stock);
            var r = Bottleneck.Evaluate(s);
            Assert.AreEqual("Crisp Apples shelf is empty — tap Restock.", r.Label);
        }

        [Test]
        public void BottleneckPluralisesTwoDistinctEmptyProducts()
        {
            // POLISH #2 (R2-4): two DIFFERENT empty products take the plural
            // ("shelves are empty"), matching the >2 branch's wording.
            var s = StoreSimulation.NewGame(E, new SystemRandom(35));
            s.BeginPlacement();
            BuyAndPlaceRegister(s);
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            Assert.IsTrue(s.QuickLayout());
            int apples = E.products.FindIndex(p => p.id == "apples");
            int greens = E.products.FindIndex(p => p.id == "greens");
            Assert.IsTrue(s.AssignProduct(s.Shelves[0], apples, out _));
            Assert.IsTrue(s.AssignProduct(s.Shelves[1], greens, out _));
            var r = Bottleneck.Evaluate(s);
            Assert.AreEqual("Crisp Apples and Fresh Greens shelves are empty — tap Restock.", r.Label);
        }

        // ---------------------------------------------------- view transitions
        [Test]
        public void ViewBucketHysteresisDebounces()
        {
            // Front/side boundary at 55 (band ±3): commit at 58, release at 52.
            Assert.AreEqual(0, StackMath.ViewBucketHysteresis(57f, 0));
            Assert.AreEqual(1, StackMath.ViewBucketHysteresis(59f, 0));
            Assert.AreEqual(1, StackMath.ViewBucketHysteresis(54f, 1));
            Assert.AreEqual(0, StackMath.ViewBucketHysteresis(51f, 1));
            // Side/back boundary at 125: commit at 128, release at 122.
            Assert.AreEqual(1, StackMath.ViewBucketHysteresis(127f, 1));
            Assert.AreEqual(2, StackMath.ViewBucketHysteresis(129f, 1));
            Assert.AreEqual(2, StackMath.ViewBucketHysteresis(124f, 2));
            Assert.AreEqual(1, StackMath.ViewBucketHysteresis(121f, 2));
            // Deep inside a bucket the hysteresis agrees with the pure function.
            foreach (var a in new[] { 0f, 30f, 90f, 160f, 180f })
                Assert.AreEqual(StackMath.ViewBucket(a), StackMath.ViewBucketHysteresis(a, StackMath.ViewBucket(a)));
            // An unknown current bucket falls back to the pure function.
            Assert.AreEqual(StackMath.ViewBucket(90f), StackMath.ViewBucketHysteresis(90f, -1));
        }

        [Test]
        public void DampedShearCrossingHasNoPop()
        {
            // Replay the rig's own maths across the front/side boundary the slow
            // way (heading drifts 50 -> 70 at 0.5 deg/frame, 60 fps): with the
            // shear damped at the rig's rate (10/s), no single frame may move
            // the shear or width by a pop-sized step. Undamped, the shear step
            // at 55 degrees is 0.085 in one frame.
            float shear = StackMath.ViewShear(50f, 0);
            float width = StackMath.ViewWidth(50f, 0);
            int bucket = 0;
            float k = 1f - Mathf.Exp(-10f * (1f / 60f));
            float maxShearStep = 0f, maxWidthStep = 0f;
            for (float rel = 50f; rel <= 70f; rel += 0.5f)
            {
                bucket = StackMath.ViewBucketHysteresis(rel, bucket);
                float sT = StackMath.ViewShear(rel, bucket);
                float wT = StackMath.ViewWidth(rel, bucket);
                float ns = Mathf.Lerp(shear, sT, k);
                float nw = Mathf.Lerp(width, wT, k);
                maxShearStep = Mathf.Max(maxShearStep, Mathf.Abs(ns - shear));
                maxWidthStep = Mathf.Max(maxWidthStep, Mathf.Abs(nw - width));
                shear = ns; width = nw;
            }
            Assert.AreEqual(1, bucket, "the sweep ends in the side bucket");
            Assert.Less(maxShearStep, 0.02f, "shear glides across the boundary");
            Assert.Less(maxWidthStep, 0.035f, "width glides across the boundary");
            Assert.Greater(Mathf.Abs(StackMath.ViewShear(55f, 0) - StackMath.ViewShear(55f, 1)), 0.08f,
                "sanity: the undamped step really was pop-sized");
        }

#if UNITY_EDITOR
        // ---------------------------------------------------- tray medallions
        [Test]
        public void TrayMedallionsResolveForEveryCardKind()
        {
            var cat = UnityEditor.AssetDatabase.LoadAssetAtPath<RetailBaron.Data.ArtCatalog>(
                "Assets/_Project/Data/ArtCatalog.asset");
            Assert.IsNotNull(cat, "ArtCatalog asset");
            foreach (FixtureKind kind in Enum.GetValues(typeof(FixtureKind)))
            {
                if (kind == FixtureKind.None) continue;
                Assert.IsNotNull(cat.FixtureIcon(kind), "fixture medallion for " + kind);
            }
            var econ = EconomyDefaults.Create();
            foreach (var d in econ.decor)
                Assert.IsNotNull(cat.DecorIcon(d.id), "decor medallion for " + d.id);
            Assert.IsNotNull(cat.p23CheckoutIcon, "checkout medallion");
        }
#endif
    }
}
