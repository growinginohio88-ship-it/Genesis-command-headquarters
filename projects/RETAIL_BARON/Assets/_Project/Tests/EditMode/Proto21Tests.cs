using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;

namespace RetailBaron.Tests
{
    /// <summary>Prototype 2.1 (2026-12-19): fixture-first stocking flow, the small blank
    /// sandbox start, save round-trips for fixtures, the single-Baron registry, and the
    /// sprite-stacking maths (turn presentation + two-segment knee gait).</summary>
    public class Proto21Tests
    {
        static Economy E => EconomyDefaults.Create();

        // ------------------------------------------------------------- sandbox start
        [Test]
        public void NewGameStartsSmallBlankAndClosed()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(21));
            Assert.AreEqual(0, s.Shelves.Count, "a new store starts with NO shelves — the player builds it");
            Assert.IsFalse(s.SetupDone);
            Assert.AreEqual(260, s.Cash, "RB-2.8.1 blank-canvas stake: old $200 + the $60 register the player now buys (essentials $163, $97 headroom)");
            s.BeginPlacement();
            Assert.IsFalse(s.StoreOpen);
            Assert.IsNotNull(s.OpenBlockReason());
        }

        [Test]
        public void SandboxSetupFlowOpensTheStore()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(22));
            s.BeginPlacement();
            // RB-2.8.1 (Mark's blank-canvas ruling): the register is bought
            // and placed first — it is no longer pre-placed for free.
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.CashRegister, out _));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _));
            var shelf = s.Shelves[0];
            Assert.IsNull(shelf.Product, "a bought fixture starts unassigned");
            Assert.IsFalse(shelf.Placed, "and in the tray");
            Assert.IsTrue(s.QuickLayout());
            Assert.IsTrue(shelf.Placed);
            // Can't open yet: nothing stocked.
            Assert.IsFalse(s.TryOpenStore());
            Assert.IsTrue(s.AssignProduct(shelf, 0, out _), "apples fit a produce table");
            Assert.IsFalse(s.TryOpenStore(), "assigned but still empty");
            Assert.Greater(s.RestockShelf(shelf), 0);
            Assert.IsTrue(s.TryOpenStore());
            Assert.IsTrue(s.SetupDone, "first opening completes the setup for good");
        }

        [Test]
        public void FixtureKindGatesGoods()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(23));
            s.Tier = 2; // RB-2.6: frozen goods belong to the Frozen Foods department (Tier 2); these tests exercise fixture gating, not the department lock
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.OpenShelf, out _));
            var shelf = s.Shelves[0];
            int ice = E.products.FindIndex(p => p.id == "icecream");
            Assert.IsFalse(s.AssignProduct(shelf, ice, out var why), "ice cream must not fit an open shelf");
            Assert.IsTrue(why != null && why.Contains("Fridge"), "RB-2.8.1: the refusal names the Fridge Case (Freezer retired): " + why);
            int apples = E.products.FindIndex(p => p.id == "apples");
            Assert.IsFalse(s.AssignProduct(shelf, apples, out _), "apples belong on a produce table or in a fridge, not an open shelf");
        }

        [Test]
        public void FreezerHasItsOwnGoods()
        {
            // RB-2.8.1 (Mark: the flat freezer "didnt even work"): the Freezer
            // Case is retired from the catalog; its goods live in a Fridge Case.
            var s = StoreSimulation.NewGame(E, new SystemRandom(24));
            s.Tier = 2; // RB-2.6: frozen goods belong to the Frozen Foods department (Tier 2); these tests exercise fixture gating, not the department lock
            Assert.IsFalse(s.TryBuyFixture(FixtureKind.Freezer, out var retired), "the freezer is no longer sold");
            Assert.IsTrue(retired.Contains("retired"), retired);
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out _));
            var shelf = s.Shelves[0];
            int ice = E.products.FindIndex(p => p.id == "icecream");
            Assert.GreaterOrEqual(ice, 0, "frozen goods still exist — in the fridge");
            Assert.IsTrue(s.AssignProduct(shelf, ice, out _));
            var compat = s.CompatibleProducts(FixtureKind.Fridge);
            Assert.Contains(ice, compat);
            Assert.IsFalse(compat.Contains(E.products.FindIndex(p => p.id == "cereal")), "cereal never fits a fridge");
        }

        [Test]
        public void RestockFollowsAssignment()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(25));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out _));
            var shelf = s.Shelves[0];
            Assert.AreEqual(0, s.RestockShelf(shelf), "unassigned fixtures cannot be restocked");
            int berries = E.products.FindIndex(p => p.id == "berries");
            Assert.IsTrue(s.AssignProduct(shelf, berries, out _), "berries chill in a fridge");
            Assert.IsTrue(s.QuickLayout(), "placed first (RB-2.7.1, Mark's ruling): a tray fixture refuses restock even when assigned");
            Assert.AreEqual(shelf.MaxStock, s.RestockShelf(shelf), "restock fills to the fixture's capacity");
            Assert.AreEqual(shelf.MaxStock, shelf.Stock);
        }

        [Test]
        public void CantSwapGoodsWhileStocked()
        {
            // RB-2.7 REQUIREMENT CHANGE (Mark's issue #12 — "once selected, product
            // is locked until emptied"; Mark wants the lock GONE): this test used to
            // pin the old refuse-while-stocked behaviour ("Sell the … first"). It
            // now pins the replacement behaviour ordered by #12: the swap SUCCEEDS,
            // the old stock returns to the warehouse, and no goods are lost.
            var s = StoreSimulation.NewGame(E, new SystemRandom(26));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out _));
            var shelf = s.Shelves[0];
            int berries = E.products.FindIndex(p => p.id == "berries");
            int apples = E.products.FindIndex(p => p.id == "apples");
            Assert.IsTrue(s.AssignProduct(shelf, berries, out _));
            Assert.IsTrue(s.QuickLayout(), "placed first (RB-2.7.1, Mark's ruling) so the fridge can be stocked for the swap");
            s.RestockShelf(shelf);
            int stocked = shelf.Stock;
            Assert.Greater(stocked, 0);
            double costBefore = shelf.StockCost;
            Assert.IsTrue(s.AssignProduct(shelf, apples, out var why), "the #12 swap must succeed: " + why);
            Assert.AreEqual(apples, shelf.ProductIdx);
            Assert.AreEqual(0, shelf.Stock, "the shelf starts empty with its new goods");
            Assert.AreEqual(stocked, s.Warehouse.Ready("berries"), "the old stock went back to the warehouse, ready to use");
            Assert.AreEqual(costBefore, s.Warehouse.Value, 0.001, "the returned goods keep their exact invoice value");
        }

        // ------------------------------------------------------------- saves
        [Test]
        public void FixtureSaveRoundTrips()
        {
            var s = StoreSimulation.NewGame(E, new SystemRandom(27));
            s.Tier = 2; // RB-2.6: frozen goods belong to the Frozen Foods department (Tier 2); these tests exercise fixture gating, not the department lock
            // RB-2.8.1: frozen peas stock in a Fridge Case (Freezer retired),
            // and the register is bought before the store can open.
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.CashRegister, out _));
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.Fridge, out _));
            var shelf = s.Shelves[0];
            int peas = E.products.FindIndex(p => p.id == "frostpeas");
            Assert.IsTrue(s.AssignProduct(shelf, peas, out _));
            s.QuickLayout();
            s.RestockShelf(shelf);
            Assert.IsTrue(s.TryOpenStore());

            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.IsTrue(data.proto21);
            var back = data.Restore(E, new SystemRandom(27));
            Assert.AreEqual(1, back.Shelves.Count);
            Assert.AreEqual(FixtureKind.Fridge, back.Shelves[0].Fixture);
            Assert.AreEqual(peas, back.Shelves[0].ProductIdx);
            Assert.AreEqual(shelf.Stock, back.Shelves[0].Stock);
            Assert.IsTrue(back.SetupDone);
            Assert.IsTrue(back.Shelves[0].Placed);
        }

        [Test]
        public void LegacySaveIsGrandfathered()
        {
            // A pre-2.1 save has no fixture arrays: shelves restore via slots and the
            // setup is treated as done (nobody re-runs the opening).
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(28));
            var data = SaveData.From(s, DateTime.UtcNow);
            data.proto21 = false;
            data.shelfFixtures = new int[0];
            data.shelfProducts = new int[0];
            var back = data.Restore(E, new SystemRandom(28));
            Assert.AreEqual(2, back.Shelves.Count);
            Assert.IsTrue(back.SetupDone);
            Assert.IsNotNull(back.Shelves[0].Product);
            Assert.AreEqual(FixtureKind.ProduceTable, back.Shelves[0].Fixture, "slot shelves carry their home fixture kind");
        }

        // ------------------------------------------------------------- single Baron
        [Test]
        public void BaronRegistryCountsLiveMarkers()
        {
            // EditMode never fires MonoBehaviour lifecycle callbacks, so drive the
            // marker's own OnEnable/OnDisable directly — the same methods Unity calls.
            BaronRegistry.ResetForTests();
            var flags = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance;
            var on = typeof(BaronMarker).GetMethod("OnEnable", flags);
            var off = typeof(BaronMarker).GetMethod("OnDisable", flags);
            var a = new GameObject("A"); var ma = a.AddComponent<BaronMarker>();
            var b = new GameObject("B"); var mb = b.AddComponent<BaronMarker>();
            on.Invoke(ma, null);
            Assert.AreEqual(1, BaronRegistry.LiveCount);
            on.Invoke(mb, null);
            Assert.AreEqual(2, BaronRegistry.LiveCount, "the registry would catch a second Baron");
            off.Invoke(mb, null);
            Assert.AreEqual(1, BaronRegistry.LiveCount);
            off.Invoke(ma, null);
            Assert.AreEqual(0, BaronRegistry.LiveCount);
            UnityEngine.Object.DestroyImmediate(a);
            UnityEngine.Object.DestroyImmediate(b);
        }

        // ------------------------------------------------------------- stacking maths
        [Test]
        public void StackTurnPresentation()
        {
            Assert.AreEqual(0f, StackMath.RelDeg(30f, 30f), 0.01f);
            Assert.AreEqual(90f, StackMath.RelDeg(120f, 30f), 0.01f);
            Assert.AreEqual(-170f, StackMath.RelDeg(190f, 0f), 0.01f);
            Assert.AreEqual(1f, StackMath.WidthScale(0f), 0.01f, "full width face-on");
            Assert.AreEqual(0.45f, StackMath.WidthScale(90f), 0.01f, "narrow side-on");
            Assert.AreEqual(1f, StackMath.WidthScale(180f), 0.01f, "full width from behind");
            Assert.AreEqual(0f, StackMath.Lean(0f), 0.001f, "no shear face-on");
            Assert.Greater(StackMath.Lean(90f), 0.15f, "max shear side-on");
            Assert.IsTrue(StackMath.Mirrored(-90f));
            Assert.IsFalse(StackMath.Mirrored(90f));
            Assert.IsFalse(StackMath.Mirrored(0f));
        }

        [Test]
        public void KneeFlexesOnlyDuringSwingThrough()
        {
            // Left leg plants at phase -90°(sin=-1): knee straight. It lifts mid-swing
            // (phase 0: cos=1): knee folded. The right leg is exactly out of phase.
            Assert.AreEqual(0f, StackMath.KneeFlex(-Mathf.PI / 2f, true), 0.01f);
            Assert.AreEqual(42f, StackMath.KneeFlex(0f, true), 0.01f);
            Assert.AreEqual(0f, StackMath.KneeFlex(0f, false), 0.01f);
            Assert.AreEqual(42f, StackMath.KneeFlex(Mathf.PI, false), 0.01f);
            // Thighs are counter-phased.
            Assert.AreEqual(30f, StackMath.ThighSwing(Mathf.PI / 2f, true), 0.01f);
            Assert.AreEqual(-30f, StackMath.ThighSwing(Mathf.PI / 2f, false), 0.01f);
        }

        [Test]
        public void EveryProductHasAFixtureHome()
        {
            foreach (var p in E.products)
                Assert.AreNotEqual(FixtureKind.None, p.fixtures, p.id + " must declare which fixtures stock it");
            var top = StoreSimulation.NewGameClassic(E, new SystemRandom(29));
            top.Tier = E.tiers.Count; // every department unlocked
            foreach (var f in E.fixtures)
            {
                if (f.kind == FixtureKind.CashRegister) continue; // RB-2.8.1: the register stocks nothing — it rings up everything
                var compat = top.CompatibleProducts(f.kind);
                Assert.IsTrue(compat.Count > 0, f.name + " must stock at least one product once its department is unlocked");
            }
        }
    }
}
