using System.Collections;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// RB-W4 PlayMode proof, following the TownSignTests harness pattern: boot
    /// the real Store scene, run the sandbox opening, then prove the W4 view
    /// wiring end to end — a spawned thief gets a live figure with a tappable
    /// TapTarget (the tap-to-catch route), and a hired guard appears in the
    /// store patrolling his post. Sim behaviour is pinned in EditMode W4Tests;
    /// this test exists so the VIEW half cannot silently unwire.
    /// </summary>
    public class W4ThiefCaptureTests
    {
        [UnityTest]
        public IEnumerator ThiefIsTappableInViewAndGuardPatrolsInView()
        {
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(2f);
            var loop = Object.FindFirstObjectByType<GameLoop>();
            var view = Object.FindFirstObjectByType<StoreView>();
            Assert.IsNotNull(loop); Assert.IsNotNull(view);
            loop.ResetGame();
            var sim = loop.Sim;
            sim.FtueStep = FtueTracker.DoneStep;
            sim.Cash = 5000;
            sim.TryBuyFixture(FixtureKind.CashRegister, out _); // RB-2.8.1: register first (blank canvas)
            sim.TryBuyFixture(FixtureKind.ProduceTable, out _);
            sim.TryBuyFixture(FixtureKind.Fridge, out _);
            sim.QuickLayout();
            foreach (var sh in sim.Shelves)
            {
                var compat = sim.CompatibleProducts(sh.Fixture);
                if (compat.Count > 0) sim.AssignProduct(sh, compat[0], out _);
                sim.RestockShelf(sh);
            }
            Assert.IsTrue(sim.TryOpenStore(), "the store opens after the sandbox setup");
            yield return new WaitForSecondsRealtime(0.5f);

            // A thief in the view: figure exists, dressed as a customer, and —
            // the W4 wiring — carrying a live Customer TapTarget for tap-to-catch.
            var thief = sim.SpawnThiefNow();
            Assert.IsNotNull(thief, "a thief spawns in the stocked, open store");
            yield return new WaitForSecondsRealtime(0.5f);
            var t = view.CustomerTransform(thief);
            Assert.IsNotNull(t, "the thief has a figure in the store view");
            var tap = t.GetComponentInParent<TapTarget>() ?? t.GetComponentInChildren<TapTarget>();
            Assert.IsNotNull(tap, "the thief figure carries a TapTarget");
            Assert.AreEqual(TapTarget.Kind.Customer, tap.kind);
            Assert.AreSame(thief, tap.customer);
            var col = t.GetComponentInParent<BoxCollider>() ?? t.GetComponentInChildren<BoxCollider>();
            Assert.IsNotNull(col, "the thief figure has a tap collider");
            Assert.IsTrue(col.enabled, "and it is live while he is a thief");

            // The tap route resolves through the sim.
            Assert.IsTrue(sim.TryCatchThief(thief));
            Assert.AreEqual(ThiefState.Caught, thief.ThiefState);
            yield return new WaitForSecondsRealtime(0.5f);
            Assert.IsNull(view.CustomerTransform(thief), "the caught thief's figure leaves the floor");

            // A hired guard exists in the store view, patrolling.
            Assert.IsTrue(sim.TryHireGuard());
            yield return new WaitForSecondsRealtime(1.2f);
            GameObject guardFigure = null;
            foreach (var tr in Object.FindObjectsByType<Transform>(FindObjectsSortMode.None))
                if (tr.name == "Guard0_Root") { guardFigure = tr.gameObject; break; }
            Assert.IsNotNull(guardFigure, "the guard stands in the store view");
            var post = sim.GuardPostPos;
            float dx = guardFigure.transform.position.x - (view.Root.position.x + post.x);
            float dz = guardFigure.transform.position.z - (view.Root.position.z + post.z);
            Assert.LessOrEqual(Mathf.Abs(dx), StoreSimulation.GuardPatrolRadiusCells + 0.6f, "the guard patrols around his post (x)");
            Assert.LessOrEqual(Mathf.Abs(dz), StoreSimulation.GuardPatrolRadiusCells + 0.6f, "the guard patrols around his post (z)");
        }
    }
}
