using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-U07 consolidation evidence: pricing honesty (deep-scan A3 — Premium and
    /// Franchise price bonuses now cost demand and read as gouging to Reputation) and
    /// the single-teacher FTUE (deep-scan A5 — the 2.1 setup checklist owns setup; the
    /// legacy Layout card no longer teaches the pre-2.1 flow alongside it).
    /// </summary>
    public class U07ConsolidationTests
    {
        static Economy E => EconomyDefaults.Create();

        [Test]
        public void PremiumNowCostsDemand()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(71));
            Assert.AreEqual(1f, s.GlobalPriceMult, 1e-6);
            Assert.AreEqual(1f, s.DemandFactor(0), 1e-6);
            int basePrice = s.PriceOf(e.products[0]);

            s.Upg[UpgradeId.Premium] = 5; // till prices x1.6 (premiumStep 0.12 x 5)
            Assert.AreEqual(1.6f, s.GlobalPriceMult, 1e-5);
            Assert.Greater(s.PriceOf(e.products[0]), basePrice, "Premium still raises the till price");
            // Demand reads the effective price: 1 - 1.2 * 0.6 = 0.28, floored at 0.30.
            Assert.AreEqual(e.priceDemandFloor, s.DemandFactor(0), 1e-4);
            // The bonus is global, so the demand cost lands in every department.
            Assert.AreEqual(e.priceDemandFloor, s.DemandFactor(1), 1e-4);
        }

        [Test]
        public void FranchiseBonusNowCostsDemand()
        {
            var e = E;
            var s = StoreSimulation.NewGameClassic(e, new SystemRandom(72));
            Assert.AreEqual(1f, s.DemandFactor(0), 1e-6);
            s.Franchises = 1; // +25% on every price (franchise.priceBonus)
            Assert.AreEqual(1.25f, s.GlobalPriceMult, 1e-5);
            Assert.AreEqual(0.7f, s.DemandFactor(0), 1e-4); // 1 - 1.2 * 0.25
        }

        [Test]
        public void ReputationGougingSeesPremiumPrices()
        {
            var e = E;
            var fair = StoreSimulation.NewGameClassic(e, new SystemRandom(73));
            var gouging = StoreSimulation.NewGameClassic(e, new SystemRandom(73));
            gouging.Upg[UpgradeId.Premium] = 10; // till prices x2.2 while department dials sit at list
            Assert.Less(gouging.RepDriftPerSec, fair.RepDriftPerSec,
                "max Premium must read as gouging to Reputation even at list department prices");
        }

        [Test]
        public void NoFtueCardDuringSetupChecklistOwnsIt()
        {
            var e = E;
            var s = StoreSimulation.NewGame(e, new SystemRandom(74));
            s.BeginPlacement(); // as GameLoop leaves a fresh sandbox save: doors closed
            Assert.IsFalse(s.SetupDone);
            Assert.IsFalse(s.StoreOpen);
            var f = new FtueTracker(s);
            f.Tick();
            Assert.AreEqual(0, s.FtueStep, "the setup step waits for the first opening");
            Assert.AreEqual(FtueCard.None, f.Current,
                "no legacy card during setup — the 2.1 checklist is the only teacher");
            // The first opening completes step 0 silently; teaching starts at the till.
            s.StoreOpen = true; s.SetupDone = true;
            f.Tick();
            Assert.AreEqual(1, s.FtueStep);
        }
    }
}
