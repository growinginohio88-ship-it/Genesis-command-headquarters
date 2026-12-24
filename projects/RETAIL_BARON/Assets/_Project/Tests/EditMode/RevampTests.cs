using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>WO2-3 FTUE (re-sequenced for player placement in the Visual Pass), bottleneck labels, per-department pricing, and save migration (2026-12-17).</summary>
    public class RevampTests
    {
        static Economy E => EconomyDefaults.Create();

        // ------------------------------------------------------------- pricing
        [Test]
        public void PricingDefaultsAreNeutral()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(31));
            Assert.AreEqual(9, s.PriceOf(e.products[0]));
            Assert.AreEqual(1f, s.DemandFactor(0), 1e-6);
            Assert.AreEqual(1f, s.FootfallDemand, 1e-6);
            Assert.AreEqual(5, s.MarginOf(e.products[0])); // 9 sell - 4 cost
        }

        [Test]
        public void RaisingPricesRaisesMarginAndCutsDemand()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(32));
            float baseInterval = s.SpawnInterval;
            s.SetDeptPrice(0, 1.5f);
            Assert.AreEqual(1.5f, s.DeptPriceMult[0], 1e-6);
            Assert.AreEqual(14, s.PriceOf(e.products[0]));       // round(9 * 1.5)
            Assert.AreEqual(10, s.MarginOf(e.products[0]));      // 14 - 4
            Assert.AreEqual(0.4f, s.DemandFactor(0), 1e-4);      // 1 - 1.2 * 0.5
            // Both starter shelves are department 0, so footfall demand is 0.4 and spawns slow down.
            Assert.AreEqual(0.4f, s.FootfallDemand, 1e-4);
            Assert.AreEqual(baseInterval / 0.4f, s.SpawnInterval, 0.01f);
            // Other departments are untouched.
            Assert.AreEqual(1f, s.DemandFactor(1), 1e-6);
            Assert.AreEqual(23, s.PriceOf(e.products[3]));
        }

        [Test]
        public void CuttingPricesLiftsDemand()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(33));
            s.SetDeptPrice(0, 0.7f);
            Assert.AreEqual(6, s.PriceOf(e.products[0]));        // round(9 * 0.7)
            Assert.AreEqual(1.36f, s.DemandFactor(0), 1e-4);     // 1 + 1.2 * 0.3
        }

        [Test]
        public void PricesClampAndSnapToSteps()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(34));
            s.SetDeptPrice(0, 3f);
            Assert.AreEqual(E.priceMaxMult, s.DeptPriceMult[0], 1e-6);
            s.SetDeptPrice(0, 0.1f);
            Assert.AreEqual(E.priceMinMult, s.DeptPriceMult[0], 1e-6);
            s.SetDeptPrice(0, 1.13f);
            Assert.AreEqual(1.15f, s.DeptPriceMult[0], 1e-6);    // snapped to the 5% step
            s.AdjustDeptPrice(0, -1);
            Assert.AreEqual(1.10f, s.DeptPriceMult[0], 1e-6);
        }

        // ------------------------------------------------------------- FTUE
        [Test]
        public void FtueStartsAtScanWhenFirstCustomerQueues()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(41));
            var f = new FtueTracker(s);
            f.Tick(); // layout step auto-completes: a core NewGame is open with shelves placed
            Assert.AreEqual(1, s.FtueStep);
            Assert.AreEqual(FtueCard.None, f.Current, "no card before anyone reaches the line");
            for (int i = 0; i < 600 && s.Queue.Count == 0; i++) s.Tick(0.1f);
            Assert.Greater(s.Queue.Count, 0);
            f.Tick();
            Assert.AreEqual(FtueCard.Scan, f.Current);
            for (int i = 0; i < 200 && s.Queue[0].Phase != CustomerPhase.Queued; i++) s.Tick(0.1f);
            Assert.IsTrue(s.ManualScan());
            f.Tick();
            Assert.AreEqual(2, s.FtueStep, "first scan completes the scan step");
        }

        [Test]
        public void FtueRestockStepNeedsARealRestock()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(42));
            s.FtueStep = 2;
            var f = new FtueTracker(s);
            f.NotifyRestock(0);
            Assert.AreEqual(2, s.FtueStep);
            f.NotifyRestock(3);
            Assert.AreEqual(3, s.FtueStep);
        }

        [Test]
        public void FtueCompletesOnThirdShelfAndSkipsFromAnyStep()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(43));
            s.FtueStep = 3;
            var f = new FtueTracker(s);
            Assert.IsTrue(s.TryAddShelf());
            f.Tick();
            Assert.AreEqual(FtueTracker.DoneStep, s.FtueStep);
            Assert.IsTrue(f.JustCompleted);

            var s2 = StoreSimulation.NewGameClassic(E, new SystemRandom(44));
            var f2 = new FtueTracker(s2);
            f2.Skip();
            Assert.AreEqual(FtueTracker.DoneStep, s2.FtueStep);
            f2.Tick();
            // RB-2.8.1: starting cash ($260, register included) is already
            // over the $220 cashier-coach threshold, so this also pins that
            // Skip silences the coach instead of it popping next tick.
            Assert.IsTrue(s2.CashierCoachShown, "skip silences the cashier coach too");
            Assert.AreEqual(FtueCard.None, f2.Current);
        }

        [Test]
        public void FtueGrowStepWaitsForCashInsteadOfBlocking()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(45));
            s.FtueStep = 3;
            s.Cash = 10; // spent everything: step waits, never blocks
            var f = new FtueTracker(s);
            f.Tick();
            Assert.AreEqual(FtueCard.None, f.Current);
            s.Cash = 55;
            f.Tick();
            Assert.AreEqual(FtueCard.Grow, f.Current);
        }

        [Test]
        public void CashierCoachFiresOnceAt220()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(46));
            s.FtueStep = FtueTracker.DoneStep;
            s.Cash = 219;
            var f = new FtueTracker(s);
            f.Tick();
            Assert.IsFalse(f.CoachVisible);
            s.Cash = 220;
            f.Tick();
            Assert.IsTrue(f.CoachVisible);
            Assert.AreEqual(FtueCard.CashierCoach, f.Current);
            f.DismissCoach();
            f.Tick();
            Assert.IsFalse(f.CoachVisible);
            Assert.IsTrue(s.CashierCoachShown);

            var s2 = StoreSimulation.NewGameClassic(E, new SystemRandom(47));
            s2.FtueStep = FtueTracker.DoneStep;
            s2.Cash = 5000;
            Assert.IsTrue(s2.TryBuyUpgrade(UpgradeId.Cashier));
            var f2 = new FtueTracker(s2);
            f2.Tick();
            Assert.IsFalse(f2.CoachVisible, "no coach once a cashier is hired");
            Assert.IsTrue(s2.CashierCoachShown);
        }

        [Test]
        public void OldSavesNeverGetTheTutorial()
        {
            var progressed = new SaveData { version = 1, served = 5, goalIdx = 0 };
            Assert.AreEqual(FtueTracker.DoneStep, progressed.Restore(E).FtueStep);
            var freshV1 = new SaveData { version = 1, served = 0, goalIdx = 0 };
            Assert.AreEqual(0, freshV1.Restore(E).FtueStep);
        }

        [Test]
        public void FranchiseDoesNotReshowFtue()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(48));
            s.Tier = E.tiers.Count; s.GoalIdx = E.goals.Count; // RB-W5: franchise needs the TOP tier (was 5 of 5, now 8 of 8)
            var f = s.OpenFranchise();
            Assert.NotNull(f);
            Assert.AreEqual(FtueTracker.DoneStep, f.FtueStep);
            Assert.IsTrue(f.CashierCoachShown);
        }

        [Test]
        public void SaveV4RoundTripsFtueAndPrices()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(49));
            s.FtueStep = 2;
            s.CashierCoachShown = true;
            s.SetDeptPrice(1, 1.25f);
            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(SaveData.CurrentVersion, data.version); // RB-U03/U04: schema v4 (v3 saves still load — see FinanceTests migration test)
            var r = data.Restore(E);
            Assert.AreEqual(2, r.FtueStep);
            Assert.IsTrue(r.CashierCoachShown);
            Assert.AreEqual(1.25f, r.DeptPriceMult[1], 1e-6);
            Assert.AreEqual(1f, r.DeptPriceMult[0], 1e-6);
        }

        // ------------------------------------------------------------- bottleneck
        static Customer Queued() => new Customer { Phase = CustomerPhase.Queued, PatienceFrac = 1 };

        [Test]
        public void BottleneckNamesEmptyShelfFirst()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(51));
            s.Shelves[0].Stock = 0;
            var r = Bottleneck.Evaluate(s);
            Assert.IsTrue(r.Label.Contains("Crisp Apples"));
            Assert.IsFalse(r.Ok);
        }

        [Test]
        public void BottleneckEmergencyOverridesEverything()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(52));
            foreach (var sh in s.Shelves) sh.Stock = 0;
            s.Cash = 0;
            Assert.IsTrue(Bottleneck.Evaluate(s).Label.Contains("Rescue stock"));
        }

        [Test]
        public void BottleneckNamesTheLine()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(53));
            for (int i = 0; i < 4; i++) s.Queue.Add(Queued());
            Assert.IsTrue(Bottleneck.Evaluate(s).Label.Contains("line is the bottleneck"));
            s.Cash = 1000;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Cashier));
            s.Queue.Add(Queued()); s.Queue.Add(Queued()); // 6 in line, staffed
            Assert.IsTrue(Bottleneck.Evaluate(s).Label.Contains("Checkout is the bottleneck"));
        }

        [Test]
        public void BottleneckLowShelfCashAndRep()
        {
            var low = StoreSimulation.NewGameClassic(E, new SystemRandom(54));
            low.Shelves[0].Stock = 1; // 1/6 = 17%
            Assert.IsTrue(Bottleneck.Evaluate(low).Label.Contains("running low"));

            var tight = StoreSimulation.NewGameClassic(E, new SystemRandom(55));
            tight.Shelves[0].Stock = 2; // 33%: low enough for the cash rule, not the <25% rule
            tight.Cash = 2;             // cheapest unit costs 4
            Assert.IsTrue(Bottleneck.Evaluate(tight).Label.Contains("Cash is tight"));

            var rep = StoreSimulation.NewGameClassic(E, new SystemRandom(56));
            rep.Rep = 30;
            Assert.IsTrue(Bottleneck.Evaluate(rep).Label.Contains("Reputation is low"));
        }

        [Test]
        public void BottleneckRushAndSmooth()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(57));
            var smooth = Bottleneck.Evaluate(s);
            Assert.IsTrue(smooth.Ok);
            Assert.IsTrue(smooth.Label.Contains("third shelf"));
            s.RushT = 10;
            var rush = Bottleneck.Evaluate(s);
            Assert.IsTrue(rush.Ok);
            Assert.IsTrue(rush.Label.Contains("Rush hour"));
        }
    }
}
