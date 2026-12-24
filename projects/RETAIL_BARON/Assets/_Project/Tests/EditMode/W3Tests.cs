using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-W3: staff quality (per-member records, XP, morale), wage bands
    /// (Low/Fair/Generous through the ONE ledger wage path), and managers (Rank-3,
    /// one per store, three tick automations). Philosophy (Mark): punishments
    /// minimum, rewards high — quality falls only via low morale, slowly, to a
    /// floor of 30; Fair pay reproduces the pre-W3 wages exactly.</summary>
    public class W3Tests
    {
        static Economy E => EconomyDefaults.Create();

        static StoreSimulation Rich(int seed = 301, int tier = 1)
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(seed));
            if (tier != 1) { s.Tier = tier; s.Layout.Grid.SetTier(s.TierDef.floorSize); s.HighestRankBonused = tier; }
            s.Cash = 100000;
            return s;
        }

        static void Ticks(StoreSimulation s, int n, float dt = 0.1f)
        {
            for (int i = 0; i < n; i++) s.Tick(dt);
        }

        // ---------------------------------------------------------- roster model

        [Test]
        public void RosterSyncsToHiredCountsWithBaseStats()
        {
            var s = Rich();
            Assert.AreEqual(0, s.Staff.Count, "nobody hired, empty roster");
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Cashier));
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Stocker));
            s.SyncStaff();
            Assert.AreEqual(1, s.StaffCount(StaffRole.Cashier));
            Assert.AreEqual(1, s.StaffCount(StaffRole.Stocker));
            Assert.AreEqual(0, s.StaffCount(StaffRole.Manager));
            var c = s.MemberOf(StaffRole.Cashier, 0);
            Assert.AreEqual(StoreSimulation.StaffBaseQuality, c.speed, 1e-4f);
            Assert.AreEqual(StoreSimulation.StaffBaseQuality, c.skill, 1e-4f);
            Assert.AreEqual(StoreSimulation.StaffStartMorale, c.morale, 1e-4f);
            Assert.AreEqual(0f, c.xp, 1e-4f);
            Assert.AreEqual(s.Stockers.Count, s.StaffCount(StaffRole.Stocker), "the roster mirrors the stocker agents, it does not replace them");
        }

        // ---------------------------------------------------------- XP and quality

        [Test]
        public void XpConvertsToQualityAtTheDocumentedRateAndCapsAt100()
        {
            var s = Rich();
            s.TryBuyUpgrade(UpgradeId.Cashier);
            var c = s.MemberOf(StaffRole.Cashier, 0);
            s.AwardStaffXp(c, 40f);
            Assert.AreEqual(40f, c.xp, 1e-4f);
            Assert.AreEqual(50f + 40f * StoreSimulation.XpQualityGain, c.speed, 1e-4f, "each XP point adds XpQualityGain to Speed");
            Assert.AreEqual(50f + 40f * StoreSimulation.XpQualityGain, c.skill, 1e-4f, "...and the same to Skill");
            s.AwardStaffXp(c, 10000f);
            Assert.AreEqual(100f, c.speed, 1e-4f, "quality caps at 100");
            Assert.AreEqual(100f, c.skill, 1e-4f);
        }

        [Test]
        public void DemoralizedStaffBankXpWithoutConvertingIt()
        {
            var s = Rich();
            s.TryBuyUpgrade(UpgradeId.Cashier);
            var c = s.MemberOf(StaffRole.Cashier, 0);
            c.morale = StoreSimulation.DemoralizedMorale - 10f;
            s.AwardStaffXp(c, 40f);
            Assert.AreEqual(40f, c.xp, 1e-4f, "the work still counts");
            Assert.AreEqual(50f, c.speed, 1e-4f, "but a demoralized worker does not improve until morale recovers");
        }

        [Test]
        public void ShiftTimePaysXpToEveryoneOnDuty()
        {
            var s = Rich();
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.TryBuyUpgrade(UpgradeId.Stocker);
            Ticks(s, 601); // just over one open minute
            Assert.GreaterOrEqual(s.MemberOf(StaffRole.Cashier, 0).xp, StoreSimulation.XpPerShiftMinute);
            Assert.GreaterOrEqual(s.MemberOf(StaffRole.Stocker, 0).xp, StoreSimulation.XpPerShiftMinute);
        }

        [Test]
        public void CompletedRestockPaysTheStockerXp()
        {
            var s = Rich();
            s.TryBuyUpgrade(UpgradeId.Stocker);
            s.Shelves[0].Stock = 0;
            Ticks(s, 400); // walk, restock, done — well within 40 s of sim time
            Assert.Greater(s.Shelves[0].Stock, 0, "the stocker did the restock (shoppers may since have bought some)");
            Assert.GreaterOrEqual(s.MemberOf(StaffRole.Stocker, 0).xp, StoreSimulation.XpPerRestock);
        }

        [Test]
        public void CompletedCheckoutPaysTheCashierXp()
        {
            var s = Rich(302);
            s.TryBuyUpgrade(UpgradeId.Cashier);
            Ticks(s, 1800); // three minutes of trading
            Assert.Greater(s.Served, 0, "the store actually traded");
            Assert.GreaterOrEqual(s.MemberOf(StaffRole.Cashier, 0).xp, StoreSimulation.XpPerCheckout,
                "every auto-scanned checkout pays its cashier XP (shift XP only adds more)");
        }

        // ---------------------------------------------------------- morale and quality decay

        [Test]
        public void QualityFallsOnlyViaLowMoraleAndNeverBelowTheFloor()
        {
            var s = Rich();
            s.TryBuyUpgrade(UpgradeId.Cashier);
            var c = s.MemberOf(StaffRole.Cashier, 0);
            foreach (var sh in s.Shelves) sh.Stock = 0; // no shoppers, no checkouts: time alone is all that passes
            // Healthy morale: time alone never erodes quality.
            Ticks(s, 100);
            Assert.AreEqual(StoreSimulation.StaffBaseQuality, c.speed, 1e-4f, "no XP, healthy morale: quality holds");
            // Crushed morale: slow decay, floored at 30.
            c.morale = 0f;
            c.speed = StoreSimulation.StaffQualityFloor + 0.05f;
            c.skill = StoreSimulation.StaffQualityFloor + 0.05f;
            Ticks(s, 200); // 20 s at 0.1/s decay would take 2 points off without the floor
            Assert.AreEqual(StoreSimulation.StaffQualityFloor, c.speed, 1e-4f, "the floor holds — a worker is slowed, never crushed");
            Assert.AreEqual(StoreSimulation.StaffQualityFloor, c.skill, 1e-4f);
        }

        [Test]
        public void LowMoraleDecaysQualitySlowly()
        {
            var s = Rich();
            s.TryBuyUpgrade(UpgradeId.Cashier);
            var c = s.MemberOf(StaffRole.Cashier, 0);
            c.morale = 0f;
            Ticks(s, 50); // 5 s: morale is still far below 40 (it recovers at 0.25/s)
            Assert.Less(c.speed, StoreSimulation.StaffBaseQuality, "quality slips while morale is crushed");
            Assert.Greater(c.speed, StoreSimulation.StaffBaseQuality - 1f, "but slowly: 5 s costs half a point, not a career");
        }

        [Test]
        public void BandTargetsAndMoraleDriftDirection()
        {
            Assert.AreEqual(45f, StoreSimulation.MoraleTarget(WageBand.Low));
            Assert.AreEqual(70f, StoreSimulation.MoraleTarget(WageBand.Fair));
            Assert.AreEqual(95f, StoreSimulation.MoraleTarget(WageBand.Generous));

            var low = Rich(303); low.TryBuyUpgrade(UpgradeId.Cashier); low.SetWageBand(StaffRole.Cashier, WageBand.Low);
            Ticks(low, 100);
            Assert.Less(low.MemberOf(StaffRole.Cashier, 0).morale, StoreSimulation.StaffStartMorale, "Low pay drifts morale down");

            var gen = Rich(304); gen.TryBuyUpgrade(UpgradeId.Cashier); gen.SetWageBand(StaffRole.Cashier, WageBand.Generous);
            Ticks(gen, 100);
            Assert.Greater(gen.MemberOf(StaffRole.Cashier, 0).morale, StoreSimulation.StaffStartMorale, "Generous pay drifts morale up");

            var fair = Rich(305); fair.TryBuyUpgrade(UpgradeId.Cashier);
            var m = fair.MemberOf(StaffRole.Cashier, 0);
            m.morale = StoreSimulation.MoraleTargetFair + StoreSimulation.ComfortableMoraleAdj; // exactly at the Fair+comfortable target
            Ticks(fair, 10);
            Assert.AreEqual(StoreSimulation.MoraleTargetFair + StoreSimulation.ComfortableMoraleAdj, m.morale, 0.3f,
                "at its target, Fair morale holds (drift in 1 s is at most the drift step)");
        }

        [Test]
        public void WorkloadAdjustmentPunishesOverloadLightlyAndRewardsComfort()
        {
            var s = Rich();
            s.TryBuyUpgrade(UpgradeId.Cashier);
            Assert.AreEqual(StoreSimulation.ComfortableMoraleAdj, s.WorkloadMoraleAdj(StaffRole.Cashier), "empty queue: comfortable");
            for (int i = 0; i < 3; i++) s.Queue.Add(new Customer { Phase = CustomerPhase.Queued });
            Assert.AreEqual(StoreSimulation.OverloadMoraleAdj, s.WorkloadMoraleAdj(StaffRole.Cashier), "3 queued for 1 cashier: overloaded");
            Assert.AreEqual(StoreSimulation.ComfortableMoraleAdj, s.WorkloadMoraleAdj(StaffRole.Stocker), "full shelves: comfortable stockers");
            foreach (var sh in s.Shelves) sh.Stock = 0;
            Assert.AreEqual(StoreSimulation.OverloadMoraleAdj, s.WorkloadMoraleAdj(StaffRole.Stocker), "every shelf needy with no stocker hired: overloaded");
        }

        // ---------------------------------------------------------- efficiency helper

        [Test]
        public void EfficiencyHelperIsNeutralAtBaseAndScalesWithQuality()
        {
            Assert.AreEqual(1f, StoreSimulation.StaffEfficiency(new StaffMember()), 1e-4f, "base quality 50 works at exactly the pre-W3 pace");
            Assert.AreEqual(1.25f, StoreSimulation.StaffEfficiency(new StaffMember { speed = 100f, skill = 100f }), 1e-4f);
            Assert.AreEqual(0.90f, StoreSimulation.StaffEfficiency(new StaffMember { speed = 30f, skill = 30f }), 1e-4f, "the floor still works at 90%");
            Assert.AreEqual(1f, StoreSimulation.StaffEfficiency((StaffMember)null), 1e-4f);

            var s = Rich();
            Assert.AreEqual(1f, s.StaffEfficiency(StaffRole.Cashier), 1e-4f, "an unstaffed role is neutral");
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.TryBuyUpgrade(UpgradeId.Cashier);
            var star = s.MemberOf(StaffRole.Cashier, 0); star.speed = 100f; star.skill = 100f;
            Assert.AreEqual((1.25f + 1f) / 2f, s.StaffEfficiency(StaffRole.Cashier), 1e-4f, "the role helper averages its members");
        }

        // ---------------------------------------------------------- wage bands in the ledger

        [Test]
        public void FairBandReproducesPreW3WagesExactly()
        {
            Assert.AreEqual(OperatingLedger.WageRate(2, 3),
                OperatingLedger.WageRate(2, 3, 0, WageBand.Fair, WageBand.Fair, WageBand.Fair), 1e-9,
                "all-Fair with no manager is the old WageRate, to the digit");
            var o = new OperatingLedger();
            var a = o.Estimate(60, 1, 1, 1);
            var b = new OperatingLedger().Estimate(60, 1, 1, 1, 0, WageBand.Fair, WageBand.Fair, WageBand.Fair);
            Assert.AreEqual(a.Wages, b.Wages, 1e-9);
            Assert.AreEqual(0.5 * (OperatingLedger.CashierHourly + OperatingLedger.StockerHourly), a.Wages, 0.011);
        }

        [Test]
        public void BandsScaleLedgerWagesPerRole()
        {
            // One real minute = half a billable hour.
            var low = new OperatingLedger().Estimate(60, 1, 1, 0, 0, WageBand.Low, WageBand.Fair, WageBand.Fair);
            Assert.AreEqual(0.5 * OperatingLedger.CashierHourly * 0.8, low.Wages, 0.011, "Low cashiers cost 0.8x");
            var gen = new OperatingLedger().Estimate(60, 1, 0, 1, 0, WageBand.Fair, WageBand.Generous, WageBand.Fair);
            Assert.AreEqual(0.5 * OperatingLedger.StockerHourly * 1.3, gen.Wages, 0.011, "Generous stockers cost 1.3x");
            var mgr = new OperatingLedger().Estimate(60, 1, 0, 0, 1, WageBand.Fair, WageBand.Fair, WageBand.Fair);
            Assert.AreEqual(0.5 * OperatingLedger.ManagerHourly, mgr.Wages, 0.011, "a manager costs $22/h at Fair");
            var mgrLow = new OperatingLedger().Estimate(60, 1, 0, 0, 1, WageBand.Fair, WageBand.Fair, WageBand.Low);
            Assert.AreEqual(0.5 * OperatingLedger.ManagerHourly * 0.8, mgrLow.Wages, 0.011, "bands apply to the manager too");
        }

        [Test]
        public void DrivenSimAccruesBandWagesThroughTheOneLedgerPath()
        {
            var s = Rich(306);
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.TryBuyUpgrade(UpgradeId.Stocker);
            s.SetWageBand(StaffRole.Cashier, WageBand.Generous);
            Ticks(s, 600); // one real minute = half a billable hour, the FinanceTests yardstick
            double expected = 0.5 * (OperatingLedger.CashierHourly * 1.3 + OperatingLedger.StockerHourly);
            Assert.AreEqual(expected, s.Operations.Wages, 0.011, "the sim's tick reads the band — no forked wage math");
        }

        // ---------------------------------------------------------- manager gates

        [Test]
        public void ManagerUnlocksAtRank3AndCapsAtOnePerStore()
        {
            var young = Rich(307, tier: 2);
            Assert.IsFalse(young.CanHireManager, "no managers before Rank 3");
            Assert.IsFalse(young.TryHireManager());
            Assert.IsFalse(young.HasManager);

            var s = Rich(308, tier: 3);
            double before = s.Cash;
            Assert.IsTrue(s.CanHireManager);
            Assert.IsTrue(s.TryHireManager());
            Assert.AreEqual(before - StoreSimulation.ManagerHireCost, s.Cash, 0.001, "one hiring fee, charged once");
            Assert.IsTrue(s.HasManager);
            Assert.AreEqual(1, s.StaffCount(StaffRole.Manager));
            Assert.IsFalse(s.TryHireManager(), "one manager per store");
            Assert.AreEqual(before - StoreSimulation.ManagerHireCost, s.Cash, 0.001, "the refused second hire charges nothing");
        }

        [Test]
        public void BranchGetsItsOwnManagerThroughTheCompany()
        {
            var company = new Company();
            var s = Rich(309, tier: 3);
            Assert.IsTrue(company.TryOpen(s, 2), "the Bakery branch format opens at tier 3"); // Bakery opens at Tier 3
            var b = company.Branches[0];
            Assert.AreEqual(3, b.Tier);
            Assert.IsTrue(company.TryHireManager(s, b), "the branch hires under the same Rank-3 / one-per-store rules");
            Assert.IsTrue(b.HasManager);
            Assert.AreEqual(1, b.StaffCount(StaffRole.Manager));
            Assert.IsFalse(company.TryHireManager(s, b), "still one per store");
            Assert.IsFalse(s.HasManager, "the flagship is a different store — its manager is its own hire");
        }

        // ---------------------------------------------------------- manager automations

        [Test]
        public void ManagerPaysBillsInFullIgnoringTheRecoveryFloat()
        {
            var s = Rich(310, tier: 3);
            Assert.IsTrue(s.TryHireManager());
            s.StoreOpen = false; // freeze accrual while the wallet is staged
            s.Operations.Wages = 100; // a staged unpaid bill
            s.Cash = 50;
            Ticks(s, 3);
            Assert.AreEqual(0, s.Cash, 0.001, "the manager pays on time even past the $10 float");
            Assert.AreEqual(50, s.Operations.Due, 0.001, "what cash cannot cover stays due — no magic money");
            Assert.AreEqual(50, s.ManagerBillsPaid, 0.001);
            Assert.Greater(s.ManagerBillPayments, 0);
        }

        [Test]
        public void WithoutAManagerTheRecoveryFloatStillApplies()
        {
            var s = Rich(311, tier: 3);
            s.StoreOpen = false;
            s.Operations.Wages = 100;
            s.Cash = 50;
            Ticks(s, 3);
            Assert.AreEqual(OperatingLedger.RecoveryFloat, s.Cash, 0.001, "the pre-W3 float rule is untouched for managerless stores");
            Assert.AreEqual(0, s.ManagerBillsPaid, 0.001);
        }

        [Test]
        public void ManagerAutoRestocksBelowTheRefillThresholdWithinTheAutoBudget()
        {
            var s = Rich(312, tier: 3);
            Assert.IsTrue(s.TryHireManager());
            var shelf = s.Shelves[0];
            shelf.Stock = 1; // Fill far below the 50% refill threshold
            Ticks(s, 5);
            Assert.AreEqual(shelf.MaxStock, shelf.Stock, "the manager ordered the refill without a stocker or a tap");
            Assert.GreaterOrEqual(s.ManagerOrdersPlaced, 1);
            Assert.Greater(s.Operations.StockPurchases, 0, "the order went through the books");

            var broke = Rich(313, tier: 3);
            Assert.IsTrue(broke.TryHireManager());
            broke.SetCashReserve(1000000); // every cent committed: automatic spending is gated
            broke.Shelves[0].Stock = 1;
            Ticks(broke, 5);
            Assert.AreEqual(1, broke.Shelves[0].Stock, "AutoSpendableCash gates the manager exactly like a stocker");
            Assert.AreEqual(0, broke.ManagerOrdersPlaced);
        }

        [Test]
        public void ManagerCleansSlowlyWhenNoStockerIsCleaning()
        {
            var s = Rich(314, tier: 3);
            Assert.IsTrue(s.TryHireManager());
            foreach (var sh in s.Shelves) sh.Stock = 0; // no stock, no shoppers, no new mess
            s.Cleanliness = 50f;
            Ticks(s, 10); // one second
            Assert.AreEqual(0, s.CleaningStockers, "nobody else is cleaning — the gain is the manager's alone");
            Assert.AreEqual(50f + StoreSimulation.ManagerCleanRatePerSec, s.Cleanliness, 0.05f, "+2/s of directed cleaning");
            Assert.Less(StoreSimulation.ManagerCleanRatePerSec, StoreSimulation.CleanRatePerSec, "slower than a stocker's active cleaning, by design");
        }

        [Test]
        public void ManagerDoesNotDoubleCountCleaningWhileAStockerCleans()
        {
            var s = Rich(315, tier: 3);
            Assert.IsTrue(s.TryHireManager());
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Stocker));
            foreach (var sh in s.Shelves) sh.Stock = sh.MaxStock; // full shelves: no restock pending, stocker free to clean
            s.Cleanliness = 50f;
            Ticks(s, 10); // one second: the stocker cleans at CleanRatePerSec x his efficiency (1.0 at base)
            Assert.AreEqual(1, s.CleaningStockers);
            Assert.AreEqual(50f + StoreSimulation.CleanRatePerSec, s.Cleanliness, 0.05f,
                "exactly one cleaning rate lands — the manager's +2/s is not stacked on top");
        }

        // ---------------------------------------------------------- persistence

        [Test]
        public void SaveRoundTripsBandsRosterAndManager()
        {
            var s = Rich(316, tier: 3);
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.TryBuyUpgrade(UpgradeId.Stocker);
            Assert.IsTrue(s.TryHireManager());
            s.SetWageBand(StaffRole.Cashier, WageBand.Generous);
            s.SetWageBand(StaffRole.Stocker, WageBand.Low);
            s.SetWageBand(StaffRole.Manager, WageBand.Generous);
            var c = s.MemberOf(StaffRole.Cashier, 0);
            s.AwardStaffXp(c, 40f);
            s.MemberOf(StaffRole.Manager, 0).morale = 33f;

            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(SaveData.CurrentVersion, data.version, "schema stays v4 — the staff fields are additive");
            var r = data.Restore(E);
            Assert.AreEqual(WageBand.Generous, r.CashierBand);
            Assert.AreEqual(WageBand.Low, r.StockerBand);
            Assert.AreEqual(WageBand.Generous, r.ManagerBand);
            Assert.IsTrue(r.HasManager);
            Assert.AreEqual(1, r.StaffCount(StaffRole.Cashier));
            Assert.AreEqual(1, r.StaffCount(StaffRole.Stocker));
            Assert.AreEqual(1, r.StaffCount(StaffRole.Manager));
            var rc = r.MemberOf(StaffRole.Cashier, 0);
            Assert.AreEqual(40f, rc.xp, 1e-4f);
            Assert.AreEqual(60f, rc.speed, 1e-4f);
            Assert.AreEqual(33f, r.MemberOf(StaffRole.Manager, 0).morale, 1e-4f);
        }

        [Test]
        public void LegacyV4SaveLoadsWithDefaultStaffState()
        {
            var s = Rich(317, tier: 2);
            s.TryBuyUpgrade(UpgradeId.Cashier);
            s.TryBuyUpgrade(UpgradeId.Stocker);
            var data = SaveData.From(s, DateTime.UtcNow);
            // A pre-W3 v4 save: the staff fields simply are not there. JsonUtility
            // leaves them at the SaveData defaults — empty roster, Fair bands, no
            // manager — which is exactly what this staged copy represents.
            data.staffMembers = new StaffMember[0];
            data.cashierBand = (int)WageBand.Fair; data.stockerBand = (int)WageBand.Fair; data.managerBand = (int)WageBand.Fair;
            data.hasManager = false;
            var r = data.Restore(E);
            Assert.AreEqual(SaveData.CurrentVersion, data.version);
            Assert.AreEqual(WageBand.Fair, r.CashierBand);
            Assert.AreEqual(WageBand.Fair, r.StockerBand);
            Assert.AreEqual(WageBand.Fair, r.ManagerBand);
            Assert.IsFalse(r.HasManager);
            Assert.AreEqual(1, r.StaffCount(StaffRole.Cashier), "the roster is rebuilt sized to the hired counts");
            Assert.AreEqual(1, r.StaffCount(StaffRole.Stocker));
            var rc = r.MemberOf(StaffRole.Cashier, 0);
            Assert.AreEqual(StoreSimulation.StaffBaseQuality, rc.speed, 1e-4f, "legacy staff start their records at base quality, like new hires");
            Assert.AreEqual(StoreSimulation.StaffStartMorale, rc.morale, 1e-4f);
        }
    }
}
