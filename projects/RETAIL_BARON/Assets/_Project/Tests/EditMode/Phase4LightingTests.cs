using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.2 Phase 4 — buildable lighting: purchase/placement/move/sell
    /// on the Phase 2 anchors, coverage math, the demand + reputation
    /// effects (plainly, through the Phase 3 term), expansion dilution,
    /// save v5 additivity (existing saves wake unlit and neutral), and
    /// the non-mandatory opening economy (start $260, register $60,
    /// unlit store exactly as before).
    /// </summary>
    public class Phase4LightingTests
    {
        static StoreSimulation Fresh(double cash = 100000, int seed = 2824)
        {
            var s = StoreSimulation.NewGame(EconomyDefaults.Create(), new SystemRandom(seed));
            s.Cash = cash;
            return s;
        }

        static LightFixture BuyPlaced(StoreSimulation s, LightKind kind, int anchor)
        {
            Assert.IsTrue(s.TryBuyLight(kind, out var why), why);
            var f = s.Lights[s.Lights.Count - 1];
            Assert.IsTrue(s.TryPlaceLight(f, anchor, out why), why);
            return f;
        }

        // ---------------------------------------------------------- neutral start
        [Test]
        public void UnlitStoreIsExactlyTheOldStore()
        {
            var s = Fresh();
            Assert.AreEqual(0, s.Lights.Count);
            Assert.AreEqual(0f, s.LightingCoverage01, 0.0001f);
            Assert.AreEqual(50, s.Sandbox.LightingLevel, "unlit = neutral 50");
            Assert.AreEqual(1f, s.DemandNow().LightingFactor, 0.0001f, "no demand penalty for no lights");
            Assert.AreEqual(0f, s.LightingRepDriftPerSec, 0.0001f, "no Rep drag for no lights");
            Assert.AreEqual(0, s.LightingRepRating);
        }

        [Test]
        public void OpeningEconomyIntactAndLightingOptional()
        {
            var s = StoreSimulation.NewGame(EconomyDefaults.Create(), new SystemRandom(7));
            Assert.AreEqual(260, s.Cash, 0.001, "starting stake unchanged");
            Assert.AreEqual(60, StoreSimulation.CashRegisterPrice, "register price unchanged");
            // A pendant is affordable in the opening without touching the
            // essentials, but nothing forces the buy.
            Assert.IsNull(s.LightBlockReason(LightKind.Pendant));
            Assert.AreEqual(40, LightingCatalog.Def(LightKind.Pendant).cost);
        }

        // ---------------------------------------------------------- purchase / placement
        [Test]
        public void BuyPlaceMoveSellLifecycle()
        {
            var s = Fresh(1000);
            Assert.IsTrue(s.TryBuyLight(LightKind.Pendant, out var why), why);
            Assert.AreEqual(960, s.Cash, 0.001, "pendant $40");
            var f = s.Lights[0];
            Assert.IsFalse(f.placed, "bought into the tray");
            Assert.AreEqual(50, s.Sandbox.LightingLevel, "tray light lights nothing");

            Assert.IsTrue(s.TryPlaceLight(f, 4, out why), why); // centre anchor
            Assert.IsTrue(f.placed);
            Assert.Greater(s.LightingCoverage01, 0.1f, "one pendant covers a real share");
            Assert.Greater(s.Sandbox.LightingLevel, 50);

            float covAtCentre = s.LightingCoverage01;
            Assert.IsTrue(s.TryPlaceLight(f, 0, out why), "move to a corner anchor: " + why);
            Assert.Less(s.LightingCoverage01, covAtCentre, "corner placement covers less — placement matters");

            s.UnplaceLight(f);
            Assert.AreEqual(50, s.Sandbox.LightingLevel, "lifted back to neutral");
            Assert.IsTrue(s.TrySellLight(f, out why), why);
            Assert.AreEqual(960 + 20, s.Cash, 0.001, "sell refunds half");
            Assert.AreEqual(0, s.Lights.Count);
        }

        [Test]
        public void AnchorConflictsAndRefusalsArePlain()
        {
            var s = Fresh(1000);
            var a = BuyPlaced(s, LightKind.Pendant, 4);
            Assert.IsTrue(s.TryBuyLight(LightKind.Chandelier, out var why), why);
            var ch = s.Lights[s.Lights.Count - 1];
            Assert.IsFalse(s.TryPlaceLight(ch, 4, out why), "ceiling anchor shared pendant/chandelier");
            StringAssert.Contains("already hangs", why);
            Assert.IsFalse(s.TryPlaceLight(ch, 999, out why));
            StringAssert.Contains("outside the store", why);
            Assert.IsTrue(s.TryPlaceLight(ch, 0, out why), why);
            // Moving onto its own anchor is fine.
            Assert.IsTrue(s.TryPlaceLight(a, 4, out why), why);

            var poor = Fresh(20);
            Assert.IsFalse(poor.TryBuyLight(LightKind.Pendant, out why));
            StringAssert.Contains("Not enough cash", why);
            Assert.AreEqual(20, poor.Cash, 0.001, "no charge on refusal");
            Assert.AreEqual(0, poor.Lights.Count);
        }

        [Test]
        public void EveryAnchorTakenBlocksTheBuyPlainly()
        {
            var s = Fresh();
            int anchors = s.LightAnchorsFor(LightKind.Pendant).Count;
            Assert.AreEqual(16, anchors, "starter ceiling grid 4x4, evenly spread");
            for (int i = 0; i < anchors; i++) BuyPlaced(s, LightKind.Pendant, i);
            Assert.AreEqual(-1, s.FirstFreeLightAnchor(LightKind.Pendant));
            Assert.IsFalse(s.TryBuyLight(LightKind.Chandelier, out var why));
            StringAssert.Contains("Every ceiling point", why);
            Assert.AreEqual(100, s.Sandbox.LightingLevel, "full grid = grandly lit, capped");
            Assert.Greater(s.LightingCoverage01, 0.9f);
        }

        // ---------------------------------------------------------- coverage math
        [Test]
        public void CoverageMathIsOverlapSafeAndMonotonic()
        {
            var rect = new FootprintRect(-5.5f, 5.5f, -6.75f, 4.25f);
            var centre = new Vec2(0f, -1.25f);
            float one = LightingCatalog.Coverage01(rect, new[] { (centre, 2.6f) });
            float doubled = LightingCatalog.Coverage01(rect,
                new[] { (centre, 2.6f), (centre, 2.6f) });
            Assert.AreEqual(one, doubled, 0.0001f, "overlap counts once");
            float bigger = LightingCatalog.Coverage01(rect, new[] { (centre, 3.6f) });
            Assert.Greater(bigger, one, "chandelier radius covers more than pendant");
            Assert.AreEqual(0f, LightingCatalog.Coverage01(rect,
                new (Vec2, float)[0]), 0.0001f);
            // Level mapping: neutral floor, cap, street-lamp bonus.
            Assert.AreEqual(50, LightingCatalog.LevelFor(0f, 0));
            Assert.AreEqual(100, LightingCatalog.LevelFor(1f, 0));
            Assert.AreEqual(56, LightingCatalog.LevelFor(0f, 3), "+2 per post");
            Assert.AreEqual(58, LightingCatalog.LevelFor(0f, 9), "post bonus capped +8");
            Assert.AreEqual(100, LightingCatalog.LevelFor(1f, 9), "total capped");
        }

        [Test]
        public void SconcesAndStreetLampsWorkTheirOwnAnchors()
        {
            var s = Fresh();
            int sconceAnchors = s.LightAnchorsFor(LightKind.Sconce).Count;
            Assert.GreaterOrEqual(sconceAnchors, 9, "back + side walls");
            var sc = BuyPlaced(s, LightKind.Sconce, 1); // back wall centre-ish
            Assert.Greater(s.LightingCoverage01, 0.03f, "sconce lights its wall run");
            Assert.AreEqual(1, s.LightingRepRating);

            int posts = s.LightAnchorsFor(LightKind.StreetLamp).Count;
            Assert.AreEqual(3, posts, "starter sidewalk posts");
            float covBefore = s.LightingCoverage01;
            int levelBefore = s.Sandbox.LightingLevel;
            BuyPlaced(s, LightKind.StreetLamp, 0);
            Assert.AreEqual(covBefore, s.LightingCoverage01, 0.0001f,
                "street lamp does not fake interior coverage");
            Assert.AreEqual(levelBefore + 2, s.Sandbox.LightingLevel, "but the welcome brightens");
            Assert.AreEqual(2, s.LightingRepRating);
            Assert.IsNotNull(sc);
        }

        // ---------------------------------------------------------- demand + reputation
        [Test]
        public void LightingRaisesFootfallAndReputationPlainly()
        {
            var s = Fresh();
            float darkDemand = s.DemandNow().ExpectedPerMinute;
            float darkDrift = s.RepDriftPerSec;
            int anchors = s.LightAnchorsFor(LightKind.Pendant).Count;
            for (int i = 0; i < anchors; i++) BuyPlaced(s, LightKind.Pendant, i);
            Assert.AreEqual(100, s.Sandbox.LightingLevel);
            Assert.AreEqual(1.05f, s.DemandNow().LightingFactor, 0.001f,
                "fully lit = +5% through the Phase 3 term");
            Assert.Greater(s.DemandNow().ExpectedPerMinute, darkDemand * 1.04f);
            Assert.AreEqual(0.02f, s.LightingRepDriftPerSec, 0.0001f,
                "full lighting Rep tide = full decor support");
            Assert.Greater(s.RepDriftPerSec, darkDrift + 0.015f,
                "the tide reaches the one Rep drift channel");
            Assert.AreEqual(12, s.LightingRepRating, "rating capped at 12");

            // Preview tells the same truth the sim will apply.
            var s2 = Fresh();
            string preview = s2.LightPreview(LightKind.Chandelier);
            StringAssert.Contains("+3 Rep", preview);
            StringAssert.Contains("footfall", preview);
            BuyPlaced(s2, LightKind.Chandelier, 4);
            Assert.Greater(s2.Sandbox.LightingLevel, 58, "one chandelier is a real step");
        }

        [Test]
        public void ExpansionDilutesCoverageUntilRelit()
        {
            var s = Fresh();
            int anchors = s.LightAnchorsFor(LightKind.Pendant).Count;
            for (int i = 0; i < anchors; i++) BuyPlaced(s, LightKind.Pendant, i);
            Assert.AreEqual(100, s.Sandbox.LightingLevel);
            Assert.IsTrue(s.TryBuySection(SectionId.EastWing, out var why), why);
            Assert.Less(s.LightingCoverage01, 0.95f, "new wing floor is not yet lit");
            Assert.Less(s.Sandbox.LightingLevel, 100, "level follows the footprint");
            // The new floor brings new anchors to light it with.
            Assert.Greater(s.LightAnchorsFor(LightKind.Pendant).Count, anchors);
            int free = s.FirstFreeLightAnchor(LightKind.Pendant);
            Assert.GreaterOrEqual(free, 0);
            int diluted = s.Sandbox.LightingLevel;
            BuyPlaced(s, LightKind.Pendant, free);
            Assert.GreaterOrEqual(s.Sandbox.LightingLevel, diluted,
                "relighting the new floor lifts the level again");
        }

        // ---------------------------------------------------------- save round-trip
        [Test]
        public void SaveRoundTripKeepsLightsAndLevel()
        {
            var s = Fresh();
            BuyPlaced(s, LightKind.Pendant, 4);
            BuyPlaced(s, LightKind.Chandelier, 0);
            BuyPlaced(s, LightKind.Sconce, 1);
            BuyPlaced(s, LightKind.StreetLamp, 2);
            Assert.IsTrue(s.TryBuyLight(LightKind.Pendant, out _), "one stays in the tray");
            int level = s.Sandbox.LightingLevel;
            float cov = s.LightingCoverage01;

            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(5, data.lights.Length);
            var restored = data.Restore(EconomyDefaults.Create(), new SystemRandom(1));
            Assert.AreEqual(5, restored.Lights.Count);
            Assert.AreEqual(4, restored.PlacedLightCount);
            Assert.AreEqual(level, restored.Sandbox.LightingLevel, "level recomputed identically");
            Assert.AreEqual(cov, restored.LightingCoverage01, 0.0001f);
            Assert.AreEqual(s.LightingRepRating, restored.LightingRepRating);
        }

        [Test]
        public void ExistingSaveWithoutLightsWakesUnlitNeutral()
        {
            var s = Fresh();
            var data = SaveData.From(s, DateTime.UtcNow);
            data.lights = null; // every pre-Phase-4 save
            data.sandbox.LightingLevel = 50;
            var restored = data.Restore(EconomyDefaults.Create(), new SystemRandom(1));
            Assert.AreEqual(0, restored.Lights.Count);
            Assert.AreEqual(50, restored.Sandbox.LightingLevel);
            Assert.AreEqual(1f, restored.DemandNow().LightingFactor, 0.0001f);
            Assert.AreEqual(0f, restored.LightingRepDriftPerSec, 0.0001f);
        }

        [Test]
        public void DamagedLightSaveSanitizesToTrayNotVoid()
        {
            var s = Fresh();
            var data = SaveData.From(s, DateTime.UtcNow);
            data.lights = new[]
            {
                new LightFixture { id = 1, kind = 0, anchor = 999, placed = true },  // off-grid anchor
                new LightFixture { id = 2, kind = 99, anchor = 0, placed = true },   // unknown kind
                new LightFixture { id = 3, kind = 0, anchor = 4, placed = true },
                new LightFixture { id = 4, kind = 2, anchor = 4, placed = true },    // duplicate anchor
                null,
            };
            var restored = data.Restore(EconomyDefaults.Create(), new SystemRandom(1));
            Assert.AreEqual(3, restored.Lights.Count, "unknown kind dropped, the rest kept");
            Assert.AreEqual(1, restored.PlacedLightCount, "only the valid placement stands");
            Assert.Greater(restored.Sandbox.LightingLevel, 50);
        }
    }
}
