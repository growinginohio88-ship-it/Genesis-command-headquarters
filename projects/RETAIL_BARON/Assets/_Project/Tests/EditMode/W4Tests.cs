using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-W4: shopper archetypes (pinned weights bending the existing
    /// speed/patience/basket/target knobs — Regular is the pre-W4 behaviour),
    /// thieves (a rare gated role: grab, flee, escape = walkout loss through the
    /// U04 ledger path; tap/guard catch = goods recovered + $10 + 2 Rep), and
    /// security guards (a W3-roster staff role, $19/h Fair, placed post with a
    /// patrol, deterministic-at-exit catch formula). Philosophy (Mark):
    /// punishments minimum, rewards high — a thief is an EVENT, not a tax.
    /// Pacing note: archetypes change average baskets legitimately (Browsers
    /// buy 1, Families/Big Spenders buy more); the PacingTests guards were NOT
    /// re-baselined for W4 — see the charter record if they moved.</summary>
    public class W4Tests
    {
        static Economy E => EconomyDefaults.Create();

        static StoreSimulation Rich(int seed = 401, int tier = 1)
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

        static Customer SpawnAndRemove(StoreSimulation s)
        {
            var c = s.SpawnShopperNow();
            if (c != null) s.Customers.Remove(c);
            return c;
        }

        // ---------------------------------------------------------- archetype distribution

        [Test]
        public void ArchetypeRollBoundariesMatchThePinnedWeights()
        {
            Assert.AreEqual(ShopperArchetype.Regular, StoreSimulation.ArchetypeForRoll(0.0));
            Assert.AreEqual(ShopperArchetype.Regular, StoreSimulation.ArchetypeForRoll(0.549));
            Assert.AreEqual(ShopperArchetype.Browser, StoreSimulation.ArchetypeForRoll(0.551));
            Assert.AreEqual(ShopperArchetype.Browser, StoreSimulation.ArchetypeForRoll(0.729));
            Assert.AreEqual(ShopperArchetype.Family, StoreSimulation.ArchetypeForRoll(0.731));
            Assert.AreEqual(ShopperArchetype.Family, StoreSimulation.ArchetypeForRoll(0.849));
            Assert.AreEqual(ShopperArchetype.Hurried, StoreSimulation.ArchetypeForRoll(0.851));
            Assert.AreEqual(ShopperArchetype.Hurried, StoreSimulation.ArchetypeForRoll(0.939));
            Assert.AreEqual(ShopperArchetype.BigSpender, StoreSimulation.ArchetypeForRoll(0.941));
            Assert.AreEqual(ShopperArchetype.BigSpender, StoreSimulation.ArchetypeForRoll(0.999));
            double sum = StoreSimulation.WeightRegular + StoreSimulation.WeightBrowser + StoreSimulation.WeightFamily
                + StoreSimulation.WeightHurried + StoreSimulation.WeightBigSpender;
            Assert.AreEqual(1.0, sum, 1e-9, "the pinned weights sum to 1");
        }

        [Test]
        public void SeededSpawnDistributionMatchesThePinnedWeights()
        {
            var s = Rich(402); // Served = 0: thieves are gated off, every spawn is an archetype draw
            var counts = new int[5];
            const int N = 2000;
            for (int i = 0; i < N; i++)
            {
                var c = SpawnAndRemove(s);
                Assert.IsNotNull(c, "spawn " + i);
                Assert.IsFalse(c.IsThief, "no thieves before the served gate");
                counts[(int)c.Archetype]++;
            }
            Assert.AreEqual(N, counts.Sum());
            Assert.That(counts[(int)ShopperArchetype.Regular], Is.InRange(1010, 1190), "Regular 55% ±4.5pts, got " + counts[0]);
            Assert.That(counts[(int)ShopperArchetype.Browser], Is.InRange(290, 430), "Browser 18% ±3.5pts, got " + counts[1]);
            Assert.That(counts[(int)ShopperArchetype.Family], Is.InRange(180, 300), "Family 12% ±3pts, got " + counts[2]);
            Assert.That(counts[(int)ShopperArchetype.Hurried], Is.InRange(125, 235), "Hurried 9% ±2.75pts, got " + counts[3]);
            Assert.That(counts[(int)ShopperArchetype.BigSpender], Is.InRange(70, 170), "BigSpender 6% ±2.5pts, got " + counts[4]);
        }

        [Test]
        public void ArchetypeKnobsBendInTheDocumentedDirections()
        {
            var s = Rich(403);
            var seen = new Customer[5];
            for (int i = 0; i < 800 && seen.Any(x => x == null); i++)
            {
                var c = SpawnAndRemove(s);
                if (c != null && seen[(int)c.Archetype] == null) seen[(int)c.Archetype] = c;
            }
            foreach (var c in seen) Assert.IsNotNull(c, "every archetype appears in 800 seeded spawns");

            var regular = seen[(int)ShopperArchetype.Regular];
            Assert.AreEqual(1f, regular.SpeedMult, 1e-4f, "Regular is the pre-W4 pace");
            Assert.AreEqual(1f, regular.PatienceMult, 1e-4f);
            Assert.AreEqual(Math.Min(s.BasketCapacity, 2), regular.BasketCap, "Regular's cap is the store basket capacity (2 placed shelves here)");

            var browser = seen[(int)ShopperArchetype.Browser];
            Assert.Less(browser.SpeedMult, regular.SpeedMult, "Browsers wander slowly");
            Assert.AreEqual(1, browser.BasketCap, "Browsers buy one thing");
            Assert.AreEqual(1, browser.Targets.Count + (browser.Current != null ? 1 : 0), "and plan exactly one pick");

            var family = seen[(int)ShopperArchetype.Family];
            Assert.Greater(family.PatienceMult, regular.PatienceMult, "Families wait happily");
            Assert.AreEqual(Math.Min(s.BasketCapacity + 1, 2), family.BasketCap, "Families get the +1 basket cap");
            Assert.Greater(family.BasketCap, regular.BasketCap, "strictly bigger than a Regular's at tier 1 (capacity 1)");

            var hurried = seen[(int)ShopperArchetype.Hurried];
            Assert.Greater(hurried.SpeedMult, regular.SpeedMult, "Hurried shoppers move fast");
            Assert.Less(hurried.PatienceMult, regular.PatienceMult, "and their patience is short");
            Assert.LessOrEqual(hurried.BasketCap, 2);

            var spender = seen[(int)ShopperArchetype.BigSpender];
            Assert.Greater(spender.PatienceMult, regular.PatienceMult, "Big Spenders are in no rush");
            Assert.AreEqual(spender.BasketCap, spender.Targets.Count + (spender.Current != null ? 1 : 0),
                "a Big Spender plans a full basket, no basket-chance roll");
        }

        [Test]
        public void BigSpendersPreferThePremiumShelf()
        {
            // One premium shelf (Smart Phone, $79) among the two classic cheap ones.
            int phoneSlot = -1;
            var e = E;
            int phoneIdx = e.products.FindIndex(p => p.id == "phone");
            for (int i = 0; i < e.shelfSlots.Count; i++) if (e.shelfSlots[i].productIdx == phoneIdx) { phoneSlot = i; break; }
            Assert.GreaterOrEqual(phoneSlot, 0);

            double PremiumShare(ShopperArchetype want, int seed)
            {
                var s = Rich(seed);
                var premium = s.CreateShelf(phoneSlot);
                int hits = 0, n = 0;
                for (int i = 0; i < 9000 && n < 250; i++)
                {
                    var c = SpawnAndRemove(s);
                    if (c == null || c.Archetype != want) continue;
                    n++;
                    if (c.Current == premium || c.Targets.Contains(premium)) hits++;
                }
                Assert.GreaterOrEqual(n, 200, "enough " + want + " spawns sampled");
                return (double)hits / n;
            }

            double spender = PremiumShare(ShopperArchetype.BigSpender, 404);
            double regular = PremiumShare(ShopperArchetype.Regular, 405);
            Assert.Greater(spender, 0.42, "the $79 shelf pulls a Big Spender's single tier-1 pick far above the 1/3 uniform share, got " + spender);
            Assert.Greater(spender, regular + 0.08, "and clearly above a Regular's demand-only share (" + regular + ")");
        }

        // ---------------------------------------------------------- thief gating + rarity

        [Test]
        public void ThievesNeverSpawnBeforeTheServedGate()
        {
            var s = Rich(406);
            Assert.AreEqual(0, s.Served);
            Assert.IsFalse(s.ThiefEligible);
            for (int i = 0; i < 500; i++)
            {
                var c = SpawnAndRemove(s);
                Assert.IsNotNull(c);
                Assert.IsFalse(c.IsThief, "a brand-new store never sees a thief");
            }
            s.Served = StoreSimulation.ThiefMinServed;
            Assert.IsFalse(s.ThiefEligible, "the gate is strictly greater than " + StoreSimulation.ThiefMinServed);
            s.Served = StoreSimulation.ThiefMinServed + 1;
            Assert.IsTrue(s.ThiefEligible);
        }

        [Test]
        public void ThiefRarityIsAboutTwoAndAHalfPercentOnceEligible()
        {
            var s = Rich(407);
            s.Served = 100;
            int thieves = 0;
            const int N = 2000;
            for (int i = 0; i < N; i++)
            {
                var c = SpawnAndRemove(s);
                Assert.IsNotNull(c);
                if (c.IsThief) thieves++;
            }
            Assert.That(thieves, Is.InRange(22, 82), "2.5% of 2000 ≈ 50, got " + thieves);
        }

        // ---------------------------------------------------------- thief behaviour

        static Customer ThiefInStore(StoreSimulation s)
        {
            var t = s.SpawnThiefNow();
            Assert.IsNotNull(t, "a thief spawns in a stocked store");
            Assert.IsTrue(t.IsThief);
            Assert.AreEqual(ThiefState.Grabbing, t.ThiefState);
            s.StoreOpen = false; // freeze the spawn timer: the thief is the only actor on the floor
            return t;
        }

        [Test]
        public void ThiefGrabsDecrementStockAndNeverQueues()
        {
            var s = Rich(408);
            int stockBefore = s.Shelves.Sum(x => x.Stock);
            var t = ThiefInStore(s);
            bool sawFleeing = false;
            for (int i = 0; i < 3000 && s.Customers.Contains(t); i++)
            {
                s.Tick(0.1f);
                Assert.IsFalse(s.Queue.Contains(t), "a thief never joins the checkout line");
                if (t.ThiefState == ThiefState.Fleeing) sawFleeing = true;
            }
            Assert.IsTrue(sawFleeing, "after grabbing, the thief flees");
            Assert.GreaterOrEqual(t.Items, 1, "he grabbed at least one item");
            Assert.LessOrEqual(t.Items, 3, "and never more than three");
            int stockAfter = s.Shelves.Sum(x => x.Stock);
            Assert.AreEqual(stockBefore - t.Items, stockAfter, "every grab came off a shelf");
        }

        [Test]
        public void EscapeBooksTheBagAsWalkoutLossThroughTheLedger()
        {
            var s = Rich(409);
            double shelfCostBefore = s.Shelves.Sum(x => x.StockCost);
            var t = ThiefInStore(s);
            bool escaped = false;
            s.OnThiefEscaped += c => { if (c == t) escaped = true; };
            Ticks(s, 3000);
            Assert.IsFalse(s.Customers.Contains(t), "the thief left the store");
            Assert.IsTrue(escaped, "OnThiefEscaped fired");
            Assert.AreEqual(ThiefState.Gone, t.ThiefState);
            Assert.AreEqual(1, s.ThievesEscaped);
            Assert.AreEqual(0, s.ThievesCaught);
            double shelfCostAfter = s.Shelves.Sum(x => x.StockCost);
            Assert.Greater(s.Operations.StockLoss, 0, "the loss was booked");
            Assert.AreEqual(shelfCostBefore - shelfCostAfter, s.Operations.StockLoss, 0.011,
                "the booked walkout loss is exactly the cost of the goods that left — the U04 walkout path");
            Assert.AreEqual(0, s.Operations.Sales, 0.001, "nothing was sold");
        }

        [Test]
        public void TapCatchRecoversGoodsAndPaysTheReward()
        {
            var s = Rich(410);
            int stockBefore = s.Shelves.Sum(x => x.Stock);
            var t = ThiefInStore(s);
            for (int i = 0; i < 3000 && t.Items == 0; i++) s.Tick(0.1f);
            Assert.GreaterOrEqual(t.Items, 1, "the thief has goods in hand before the tap");
            Assert.IsTrue(t.ThiefState == ThiefState.Grabbing || t.ThiefState == ThiefState.Fleeing);

            bool caughtEvent = false;
            s.OnThiefCaught += c => { if (c == t) caughtEvent = true; };
            double cashBefore = s.Cash; float repBefore = s.Rep;
            Assert.IsTrue(s.TryCatchThief(t.Id), "the tap always catches (the child's route)");
            Assert.IsTrue(caughtEvent, "OnThiefCaught fired");
            Assert.AreEqual(ThiefState.Caught, t.ThiefState);
            Assert.AreEqual(1, s.ThievesCaught);
            Assert.IsFalse(s.Customers.Contains(t), "the caught thief despawns");
            Assert.AreEqual(stockBefore, s.Shelves.Sum(x => x.Stock), "every grabbed item went back to its shelf");
            Assert.AreEqual(cashBefore + StoreSimulation.ThiefCatchCashReward, s.Cash, 0.001, "+$10 cash");
            Assert.AreEqual(StoreSimulation.ThiefCatchCashReward, s.Operations.Recoveries, 0.001, "booked as a recovery in the one ledger");
            Assert.AreEqual(Math.Min(100, repBefore + StoreSimulation.ThiefCatchRepReward), s.Rep, 1e-4f, "+2 Rep");
            Assert.AreEqual(0, s.Operations.StockLoss, 0.001, "nothing was lost");
            Assert.IsFalse(s.TryCatchThief(t.Id), "he is already gone — a second tap does nothing");

            var shopper = s.SpawnShopperNow();
            Assert.IsNotNull(shopper);
            Assert.IsFalse(s.TryCatchThief(shopper), "ordinary shoppers cannot be 'caught'");
        }

        // ---------------------------------------------------------- guard formula + hiring

        [Test]
        public void GuardCatchChanceFormulaBoundsAndSkillEffect()
        {
            Assert.AreEqual(0.6f, StoreSimulation.GuardCatchChance(50f, 2f), 1e-4f, "base skill at the door: 0.35 + 50/200");
            Assert.AreEqual(0.6f, StoreSimulation.GuardCatchChance(50f, 0f), 1e-4f, "closer than 2 m costs nothing");
            Assert.AreEqual(0.85f, StoreSimulation.GuardCatchChance(100f, 0f), 1e-4f, "a perfect guard at the door");
            Assert.AreEqual(0.35f, StoreSimulation.GuardCatchChance(100f, 100f), 1e-4f, "distance factor caps at 0.5");
            Assert.AreEqual(0.1f, StoreSimulation.GuardCatchChance(0f, 100f), 1e-4f, "the 0.1 floor — never hopeless");
            Assert.Less(StoreSimulation.GuardCatchChance(30f, 0f), StoreSimulation.GuardCatchChance(90f, 0f), "skill helps");
            Assert.Greater(StoreSimulation.GuardCatchChance(50f, 2f), StoreSimulation.GuardCatchChance(50f, 9f), "distance hurts");
            for (float skill = 0; skill <= 100; skill += 7)
                for (float d = 0; d <= 30; d += 3)
                {
                    float ch = StoreSimulation.GuardCatchChance(skill, d);
                    Assert.That(ch, Is.InRange(0.1f, 0.9f), "always inside the clamps");
                }
        }

        [Test]
        public void GuardHiringCapFeeRosterAndWages()
        {
            var s = Rich(411);
            double before = s.Cash;
            Assert.IsTrue(s.CanHireGuard);
            Assert.IsTrue(s.TryHireGuard());
            Assert.AreEqual(before - StoreSimulation.GuardHireCost, s.Cash, 0.001, "one hiring fee");
            Assert.IsTrue(s.HasGuardPost, "the first hire takes the default entrance post");
            Assert.IsNull(s.GuardPlacementReason(s.GuardGridX, s.GuardGridZ), "the default post is legal");
            Assert.IsTrue(s.TryHireGuard());
            Assert.AreEqual(2, s.GuardCount);
            Assert.AreEqual(2, s.StaffCount(StaffRole.Guard), "guards ride the W3 roster");
            Assert.IsFalse(s.TryHireGuard(), "cap: " + StoreSimulation.MaxGuards + " guards per store");
            Assert.AreEqual(before - 2 * StoreSimulation.GuardHireCost, s.Cash, 0.001, "the refused third hire charges nothing");

            // Wages: $19/h at Fair through the ONE band-aware ledger path.
            var est = new OperatingLedger().Estimate(60, 1, 0, 0, 0, 1, WageBand.Fair, WageBand.Fair, WageBand.Fair, WageBand.Fair);
            Assert.AreEqual(0.5 * OperatingLedger.GuardHourly, est.Wages, 0.011, "one real minute = half a billable hour at $19/h");
            var gen = new OperatingLedger().Estimate(60, 1, 0, 0, 0, 1, WageBand.Fair, WageBand.Fair, WageBand.Fair, WageBand.Generous);
            Assert.AreEqual(0.5 * OperatingLedger.GuardHourly * 1.3, gen.Wages, 0.011, "bands apply to guards");
            var w3Form = new OperatingLedger().Estimate(60, 1, 1, 1, 0, WageBand.Fair, WageBand.Fair, WageBand.Fair);
            Assert.AreEqual(0.5 * (OperatingLedger.CashierHourly + OperatingLedger.StockerHourly), w3Form.Wages, 0.011,
                "the pre-W4 Estimate overload is unchanged for guardless stores");

            var driven = Rich(412);
            Assert.IsTrue(driven.TryHireGuard());
            Ticks(driven, 600); // one open real minute
            Assert.AreEqual(0.5 * OperatingLedger.GuardHourly, driven.Operations.Wages, 0.011,
                "the sim's tick pays the guard through the same Estimate (no cashier/stocker hired here)");
        }

        [Test]
        public void GuardPostPlacementRulesAndPatrol()
        {
            var s = Rich(413);
            Assert.IsTrue(s.TryHireGuard());
            var shelf = s.Shelves[0];
            Assert.IsNotNull(s.GuardPlacementReason(shelf.GridX, shelf.GridZ), "not inside a shelf");
            Assert.IsFalse(s.TryPlaceGuardPost(shelf.GridX, shelf.GridZ, out var why));
            Assert.IsNotNull(why);
            Assert.IsNotNull(s.GuardPlacementReason(-50, -50), "not off the floor");

            // A free floor cell: scan for one the sim itself calls legal.
            bool placed = false;
            for (int cx = 0; cx < LayoutGrid.Width && !placed; cx++)
                for (int cz = 0; cz < LayoutGrid.Height && !placed; cz++)
                    if (s.GuardPlacementReason(cx, cz) == null && !(cx == s.GuardGridX && cz == s.GuardGridZ))
                    { placed = s.TryPlaceGuardPost(cx, cz, out _); Assert.AreEqual(cx, s.GuardGridX); Assert.AreEqual(cz, s.GuardGridZ); }
            Assert.IsTrue(placed, "a legal post exists on an ordinary floor");

            // Patrol: stays inside the radius-2 square around the post and moves.
            var post = s.GuardPostPos;
            s.Time = 0;
            var p0 = s.GuardPatrolPos(0);
            s.Time = 5;
            var p5 = s.GuardPatrolPos(0);
            Assert.That(Math.Abs(p0.x - post.x), Is.LessThanOrEqualTo(StoreSimulation.GuardPatrolRadiusCells + 1e-4f));
            Assert.That(Math.Abs(p0.z - post.z), Is.LessThanOrEqualTo(StoreSimulation.GuardPatrolRadiusCells + 1e-4f));
            Assert.Greater(Vec2.Distance(p0, p5), 0.5f, "the patrol actually walks");
            var pOther = s.GuardPatrolPos(1);
            Assert.Greater(Vec2.Distance(p5, pOther), 0.5f, "a second guard patrols out of phase");
        }

        [Test]
        public void GuardAtTheDoorCatchesMostFleeingThieves()
        {
            var s = Rich(414);
            Assert.IsTrue(s.TryHireGuard());
            var g = s.MemberOf(StaffRole.Guard, 0);
            g.skill = 100f; g.speed = 100f;
            // Post the guard at the entrance cell itself (or as close as the rules allow).
            var (ex, ez) = s.Layout.Grid.EntryCell;
            if (s.GuardPlacementReason(ex, ez) == null) Assert.IsTrue(s.TryPlaceGuardPost(ex, ez, out _));
            s.StoreOpen = false;
            int caught = 0, escaped = 0;
            for (int trial = 0; trial < 12; trial++)
            {
                var t = s.SpawnThiefNow();
                Assert.IsNotNull(t);
                for (int i = 0; i < 3000 && s.Customers.Contains(t); i++) s.Tick(0.1f);
                Assert.IsFalse(s.Customers.Contains(t), "every thief resolves at the door");
                if (t.ThiefState == ThiefState.Caught) caught++; else escaped++;
                // Restock what an escapee took so the next thief finds goods.
                foreach (var sh in s.Shelves) if (sh.Stock < sh.MaxStock) sh.Stock = sh.MaxStock;
            }
            Assert.AreEqual(12, caught + escaped);
            Assert.AreEqual(caught, s.ThievesCaught);
            Assert.GreaterOrEqual(caught, 6, "a skilled guard posted at the door catches most thieves (formula: ≥0.7 a roll here), caught " + caught + "/12");
        }

        [Test]
        public void NoGuardMeansNoExitRoll()
        {
            var s = Rich(415);
            var t = ThiefInStore(s);
            Assert.IsFalse(s.EvaluateGuardCatch(t), "no guards hired: no roll, no catch");
        }

        // ---------------------------------------------------------- persistence

        [Test]
        public void SaveRoundTripsGuardsBandAndPost()
        {
            var s = Rich(416);
            Assert.IsTrue(s.TryHireGuard());
            Assert.IsTrue(s.TryHireGuard());
            s.SetWageBand(StaffRole.Guard, WageBand.Generous);
            var g = s.MemberOf(StaffRole.Guard, 0);
            g.skill = 82f;
            // Move the post somewhere legal that is not the default.
            bool moved = false;
            for (int cx = 0; cx < LayoutGrid.Width && !moved; cx++)
                for (int cz = 0; cz < LayoutGrid.Height && !moved; cz++)
                    if (!(cx == s.GuardGridX && cz == s.GuardGridZ) && s.GuardPlacementReason(cx, cz) == null)
                        moved = s.TryPlaceGuardPost(cx, cz, out _);
            Assert.IsTrue(moved);
            int gx = s.GuardGridX, gz = s.GuardGridZ;

            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(SaveData.CurrentVersion, data.version, "schema stays v4 — the guard fields are additive");
            var r = data.Restore(E);
            Assert.AreEqual(2, r.GuardCount);
            Assert.AreEqual(2, r.StaffCount(StaffRole.Guard));
            Assert.AreEqual(WageBand.Generous, r.GuardBand);
            Assert.IsTrue(r.HasGuardPost);
            Assert.AreEqual(gx, r.GuardGridX, "the post survives the round-trip");
            Assert.AreEqual(gz, r.GuardGridZ);
            Assert.IsNull(r.GuardPlacementReason(r.GuardGridX, r.GuardGridZ), "and it is still legal in the restored store");
            Assert.AreEqual(82f, r.MemberOf(StaffRole.Guard, 0).skill, 1e-4f, "guard skill rides the roster");
        }

        [Test]
        public void LegacyV4SaveLoadsWithNoGuards()
        {
            var s = Rich(417);
            s.TryBuyUpgrade(UpgradeId.Cashier);
            var data = SaveData.From(s, DateTime.UtcNow);
            // A pre-W4 v4 save: the guard fields simply are not there. JsonUtility
            // leaves them at the SaveData defaults — no guards, Fair band, no post.
            data.guardCount = 0; data.hasGuardPost = false; data.guardBand = (int)WageBand.Fair;
            data.staffMembers = s.Staff.Where(m => m.Role != StaffRole.Guard).ToArray();
            var r = data.Restore(E);
            Assert.AreEqual(SaveData.CurrentVersion, data.version);
            Assert.AreEqual(0, r.GuardCount);
            Assert.AreEqual(0, r.StaffCount(StaffRole.Guard));
            Assert.AreEqual(WageBand.Fair, r.GuardBand);
            Assert.IsFalse(r.HasGuardPost);
            Assert.IsTrue(r.CanHireGuard, "and the store can hire its first guard");
        }
    }
}
