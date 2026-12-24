using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.2 Phase 3 — demand model (parking capacity, reputation, sign,
    /// stock/variety, prices, cleanliness, lighting), parking/sign upgrade
    /// tiers, visual messes + janitor, department fixtures/unlocks, delivery,
    /// milestones, and save additivity (existing saves wake at the basic
    /// tier with no janitor and no messes).
    /// </summary>
    public class Phase3DemandTests
    {
        static StoreSimulation Fresh(double cash = 100000, int seed = 2823)
        {
            var s = StoreSimulation.NewGame(EconomyDefaults.Create(), new SystemRandom(seed));
            s.Cash = cash;
            return s;
        }

        static Shelf Stocked(StoreSimulation s, FixtureKind kind, string productId, int units = 6)
        {
            var sh = s.CreateFixtureShelf(kind);
            int idx = s.E.products.FindIndex(p => p.id == productId);
            Assert.GreaterOrEqual(idx, 0, productId);
            Assert.IsTrue(s.AssignProduct(sh, idx, out var why), why);
            sh.Placed = true;
            sh.AddStock(units, StoreSimulation.RoundMoney(units * sh.Product.unitCost));
            return sh;
        }

        /// <summary>A trading store: register placed + two stocked departments.</summary>
        static StoreSimulation Trading(double cash = 100000, int seed = 2823)
        {
            var s = Fresh(cash, seed);
            s.BeginPlacement();
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.CashRegister, out var why), why);
            var (ax, az) = LayoutGrid.AnchorForCentre(StoreLayout.RegisterPos, 0);
            Assert.IsTrue(s.TryPlaceCheckout(ax, az, 0, out why), why);
            Stocked(s, FixtureKind.ProduceTable, "apples");
            Stocked(s, FixtureKind.ProduceTable, "greens");
            s.QuickLayout();
            Assert.IsTrue(s.TryOpenStore(), s.OpenBlockReason());
            return s;
        }

        // ---------------------------------------------------------- demand drivers
        [Test]
        public void DemandRisesWithReputationSignAndCleanliness()
        {
            var s = Trading();
            s.Rep = 20f;
            float lowRep = s.DemandNow().ExpectedPerMinute;
            s.Rep = 90f;
            float highRep = s.DemandNow().ExpectedPerMinute;
            Assert.Greater(highRep, lowRep * 1.3f, "reputation pulls customers");

            float beforeSign = s.DemandNow().ExpectedPerMinute;
            Assert.IsTrue(s.TryBuySignTier(out var why), why);
            Assert.Greater(s.DemandNow().ExpectedPerMinute, beforeSign, "carved sign pulls more");
            Assert.AreEqual(1.06f, s.DemandNow().SignFactor, 0.001f);

            s.Cleanliness = 100f;
            float clean = s.DemandNow().ExpectedPerMinute;
            s.Cleanliness = 10f;
            Assert.Less(s.DemandNow().ExpectedPerMinute, clean * 0.95f, "a dirty store loses footfall");
        }

        [Test]
        public void DemandRespondsToStockVarietyPricesLightingDecor()
        {
            var s = Trading();
            // Bare the shelves: stock factor bottoms out.
            foreach (var sh in s.Shelves) sh.Stock = 0;
            float bare = s.DemandNow().StockFactor;
            Stocked(s, FixtureKind.ProduceTable, "apples", 10);
            Assert.Greater(s.DemandNow().StockFactor, bare, "fuller shelves pull more");

            float varietyBefore = s.DemandNow().VarietyFactor;
            s.Tier = 3; // Pantry & Drinks + Bakery open
            Stocked(s, FixtureKind.OpenShelf, "cereal", 6);
            Stocked(s, FixtureKind.BakeryCase, "bread", 6);
            Assert.Greater(s.DemandNow().VarietyFactor, varietyBefore, "more departments, more pull");

            // Lighting hook: Phase 4 buildables move this one input.
            s.Sandbox.LightingLevel = 0;
            float dark = s.DemandNow().ExpectedPerMinute;
            s.Sandbox.LightingLevel = 100;
            Assert.Greater(s.DemandNow().ExpectedPerMinute, dark, "brighter store, more footfall");
            s.Sandbox.LightingLevel = 50;
            Assert.AreEqual(1f, s.DemandNow().LightingFactor, 0.001f, "today's lighting is neutral");

            Assert.AreEqual(1f, DemandModel.DecorFactor(0), 0.001f);
            Assert.Greater(DemandModel.DecorFactor(15), 1.05f, "functional decor earns reputation pull");
            Assert.AreEqual(DemandModel.DecorFactor(s.DecorRating), s.DemandNow().DecorFactor, 0.001f);
        }

        [Test]
        public void ParkingCapTurnsCarsAwayAndWalkInsStillArrive()
        {
            var s = Trading();
            Assert.AreEqual(6, s.ParkingBayCount, "basic lot");
            // Fill every bay with car parties.
            for (int i = 0; i < s.ParkingBayCount; i++)
            {
                var c = s.SpawnShopperNow();
                Assert.IsNotNull(c);
                Assert.IsTrue(c.ArrivedByCar, "shopper " + i + " parked");
                Assert.AreEqual(i, c.BayIndex);
            }
            Assert.AreEqual(6, s.OccupiedBays);
            Assert.IsTrue(s.DemandNow().LotFull);

            int turned = 0;
            s.OnCarTurnedAway += _ => turned++;
            // Arrival attempts now: cars turn away (visibly, counted), the
            // walk-in baseline still gets in — no death spiral.
            for (int i = 0; i < 40 && s.WalkInsIn < s.WalkInCapNow; i++) s.AttemptArrival();
            Assert.Greater(s.CarsTurnedAway, 0, "full lot turned cars away");
            Assert.AreEqual(s.CarsTurnedAway, turned, "every turn-away fired the visible event");
            Assert.AreEqual(s.WalkInCapNow, s.WalkInsIn, "walk-in baseline filled");
            Assert.LessOrEqual(s.Customers.Count, s.EffectiveCustomerCap);
            StringAssert.Contains("Parking is full", s.DemandNow().BottleneckHint);

            // A party leaving frees its bay for the next car.
            var first = s.Customers[0];
            int bay = first.BayIndex;
            s.Customers.Remove(first);
            var next = s.SpawnShopperNow();
            Assert.IsTrue(next.ArrivedByCar);
            Assert.AreEqual(bay, next.BayIndex, "freed bay reused");
        }

        [Test]
        public void PartyVipAndBasketRules()
        {
            Assert.AreEqual(0f, DemandModel.VipChance(74f), "no VIPs below Rep 75");
            Assert.Greater(DemandModel.VipChance(90f), 0.03f);
            Assert.AreEqual(0.06f, DemandModel.VipChance(100f), 0.001f);

            var s = Trading();
            Stocked(s, FixtureKind.ProduceTable, "berries");
            Stocked(s, FixtureKind.DairyCase, "farmmilk");
            s.Rep = 100f;
            bool sawVip = false, sawParty = false, sawCart = false;
            for (int i = 0; i < 60 && !(sawVip && sawParty); i++)
            {
                var c = s.SpawnShopperNow();
                if (c == null) break;
                if (c.IsVip) { sawVip = true; Assert.GreaterOrEqual(c.BasketCap, 3, "VIP shops big"); Assert.GreaterOrEqual(c.Targets.Count, 2, "VIP plans a full basket"); }
                if (c.PartySize > 1) sawParty = true;
                if (c.BasketKind == 1) sawCart = true;
                Assert.IsNotEmpty(c.ShoppingList, "every party carries a shopping list");
                s.Customers.Remove(c);
            }
            Assert.IsTrue(sawVip, "VIPs appear at Rep 100");
            Assert.IsTrue(sawParty, "car parties bring passengers");
            Assert.IsTrue(sawCart, "big shops take a cart");
        }

        // ---------------------------------------------------------- tier purchases
        [Test]
        public void ParkingAndSignTiersBuyInOrderWithPlainRefusals()
        {
            var poor = Trading(100);
            Assert.IsFalse(poor.TryBuyParkingTier(out var why));
            StringAssert.Contains("Not enough cash", why);
            Assert.AreEqual(0, poor.Sandbox.ParkingTier, "no charge, no tier");

            var s = Trading();
            Assert.AreEqual(6, s.ParkingBayCount);
            Assert.IsTrue(s.TryBuyParkingTier(out why), why);
            Assert.AreEqual(8, s.ParkingBayCount, "Paved & Painted adds 2 bays");
            Assert.AreEqual(100000 - 60 - 350 + 80, s.Cash, 0.001,
                "register + lot cost, minus the upgrade-parking milestone reward");
            Assert.IsTrue(s.TryBuyParkingTier(out why), why);
            Assert.AreEqual(11, s.ParkingBayCount);
            Assert.IsTrue(s.TryBuyParkingTier(out why), why);
            Assert.AreEqual(14, s.ParkingBayCount, "Grand Baron Lot");
            Assert.IsFalse(s.TryBuyParkingTier(out why));
            StringAssert.Contains("already yours", why);

            Assert.AreEqual(0, s.SignTierNow, "basic board before purchase");
            Assert.IsTrue(s.TryBuySignTier(out why), why);
            Assert.AreEqual(1, s.SignTierNow);
            Assert.AreEqual(2, s.Sandbox.SignTier, "purchased tier stored explicitly (tier+1)");
            Assert.IsTrue(s.TryBuySignTier(out why), why);
            Assert.IsTrue(s.TryBuySignTier(out why), why);
            Assert.AreEqual(3, s.SignTierNow, "Grand Baron Marquee");
            Assert.AreEqual(1.22f, s.DemandNow().SignFactor, 0.001f);
            Assert.IsFalse(s.TryBuySignTier(out why));
        }

        // ---------------------------------------------------------- messes + janitor
        [Test]
        public void MessSpawnCleanAndPassiveAbsorb()
        {
            var s = Trading();
            s.Cleanliness = 90f;
            var m = s.SpawnMess(new Vec2(0, 0), MessKind.Spill);
            Assert.IsNotNull(m);
            Assert.AreEqual(1, s.Messes.Count);
            float grime = m.grime;
            Assert.Greater(s.CleanMess(m), 0f);
            Assert.AreEqual(0, s.Messes.Count);
            Assert.AreEqual(90f + grime, s.Cleanliness, 0.01f, "cleaning restores the grime it removed");
            Assert.AreEqual(1, s.MessesCleaned);

            // Passive cleaning shrinks messes without double-paying the meter.
            var m2 = s.SpawnMess(new Vec2(1, 1), MessKind.Trash);
            float before = s.Cleanliness;
            s.AbsorbPassiveCleaning(1f);
            Assert.AreEqual(before, s.Cleanliness, 0.001f, "scalar untouched by absorb");
            Assert.Less(m2.grime, grime + 1f);
            s.AbsorbPassiveCleaning(100f);
            Assert.AreEqual(0, s.Messes.Count, "fully absorbed mess is gone");

            // The warehouse closet stays clean; the floor cap holds.
            Assert.IsNull(s.SpawnMess(WarehouseState.ClosetStandPoint(s.TierDef.floorSize), MessKind.Puddle));
            for (int i = 0; i < StoreSimulation.MaxMesses + 5; i++)
                s.SpawnMess(new Vec2(-3 + i * 0.4f, -2), (MessKind)(i % 4));
            Assert.AreEqual(StoreSimulation.MaxMesses, s.Messes.Count);
        }

        [Test]
        public void JanitorHiresPatrolsCleansAndDrawsWages()
        {
            var s = Trading();
            Assert.IsTrue(s.TryHireJanitor(out var why), why);
            Assert.AreEqual(1, s.JanitorCount);
            Assert.AreEqual(1, s.Janitors.Count);
            Assert.AreEqual(100000 - 60 - StoreSimulation.JanitorHireCost + 90, s.Cash, 0.001,
                "register + hire cost, minus the hire-a-janitor milestone reward");
            Assert.IsFalse(string.IsNullOrEmpty(s.StaffDisplayName(
                s.Staff.Find(m => m.role == (int)StaffRole.Janitor))), "janitor has a name");

            var mess = s.SpawnMess(new Vec2(2f, -1f), MessKind.DroppedGoods);
            Assert.IsNotNull(mess);
            for (int i = 0; i < 600 && s.Messes.Count > 0; i++) s.Tick(0.1f);
            Assert.AreEqual(0, s.Messes.Count, "janitor reached and cleaned the mess");
            Assert.GreaterOrEqual(s.MessesCleaned, 1);

            // Wages accrue at the janitor band rate.
            double rate = OperatingLedger.WageRate(0, 0, 0, 0, 1,
                WageBand.Fair, WageBand.Fair, WageBand.Fair, WageBand.Fair, WageBand.Fair);
            Assert.AreEqual(OperatingLedger.JanitorHourly, rate, 0.001);

            // Cap + dismiss.
            Assert.IsTrue(s.TryHireJanitor(out why), why);
            Assert.IsFalse(s.TryHireJanitor(out why), "cap 2 before Tier 6");
            var member = s.Staff.Find(m => m.role == (int)StaffRole.Janitor);
            Assert.IsTrue(s.DismissStaff(member));
            Assert.AreEqual(1, s.JanitorCount);
            Assert.AreEqual(1, s.Janitors.Count);
        }

        // ---------------------------------------------------------- departments
        [Test]
        public void DepartmentFixturesStockTheirGoods()
        {
            var s = Trading();
            // Bakery is Tier 2 classically; the West Nook parcel opens it early.
            int bakery = s.E.departments.FindIndex(d => d.name == "Bakery");
            Assert.IsFalse(s.DepartmentUnlocked(bakery));
            StringAssert.Contains("expansion parcel", s.DepartmentUnlockHint(bakery));
            Assert.IsTrue(s.TryBuySection(SectionId.WestNook, out var why), why);
            Assert.IsTrue(s.DepartmentUnlocked(bakery), "expansion parcel unlocks the department");

            var counter = Stocked(s, FixtureKind.BakeryCounter, "cinnamonswirl");
            Assert.AreEqual("Bakery Counter", StoreSimulation.FixtureLabel(FixtureKind.BakeryCounter));
            var vending = Stocked(s, FixtureKind.DrinksVending, "crowncola");
            var dairy = Stocked(s, FixtureKind.DairyCase, "farmmilk");
            Assert.Greater(s.DepartmentFixtureStocked, 0, "department fixture stocked");
            Assert.Greater(counter.Stock + vending.Stock + dairy.Stock, 0);

            // Household shelf stocks home goods (dept unlocked by tier/parcel).
            int home = s.E.departments.FindIndex(d => d.name == "Home & Kitchen");
            Assert.GreaterOrEqual(home, 0);
            var shelfDef = s.E.fixtures.Find(f => f.kind == FixtureKind.HouseholdShelf);
            Assert.IsNotNull(shelfDef, "household shelf in catalog");
            var homeProduct = s.E.products.Find(p => (p.fixtures & FixtureKind.HouseholdShelf) != 0);
            Assert.IsNotNull(homeProduct, "home goods fit the household shelf");
        }

        // ---------------------------------------------------------- delivery + milestones
        [Test]
        public void DeliveryArrivesIntoClosetAndFiresEvent()
        {
            var s = Trading();
            int units = 0;
            s.OnDeliveryArrived += u => units += u;
            var apples = s.E.products.Find(p => p.id == "apples");
            Assert.IsTrue(s.TryOrderWarehouse(apples), "warehouse order placed");
            Assert.Greater(s.Warehouse.IncomingUnits, 0, "van on its way");
            for (int i = 0; i < 400 && s.Warehouse.IncomingUnits > 0; i++) s.Tick(0.5f);
            Assert.AreEqual(0, s.Warehouse.IncomingUnits);
            Assert.Greater(units, 0, "arrival event fired with units");
            Assert.AreEqual(1, s.DeliveriesArrived);
            Assert.Greater(s.Warehouse.ReadyUnits, 0, "goods wait in the closet");
        }

        [Test]
        public void MilestonesPayOnceAndPersistInMask()
        {
            var s = Trading();
            double cash = s.Cash;
            Assert.IsTrue(s.TryBuyParkingTier(out var why), why); // milestone 1: upgrade parking
            Assert.IsTrue(s.MilestoneClaimed(1));
            Assert.AreEqual(cash - 350 + 80, s.Cash, 0.001, "reward banked once");
            s.CheckMilestones();
            Assert.AreEqual(cash - 350 + 80, s.Cash, 0.001, "no double pay");
        }

        // ---------------------------------------------------------- save additivity
        [Test]
        public void SaveRoundTripKeepsPhase3State()
        {
            var s = Trading();
            Assert.IsTrue(s.TryBuyParkingTier(out var why), why);
            Assert.IsTrue(s.TryBuySignTier(out why), why);
            Assert.IsTrue(s.TryHireJanitor(out why), why);
            s.SpawnMess(new Vec2(1, 0), MessKind.Puddle);
            s.CarsParked = 12; s.CarsTurnedAway = 3; s.VipServed = 2;
            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(SaveData.CurrentVersion, data.version, "schema stays v5");
            var back = data.Restore(EconomyDefaults.Create(), new SystemRandom(7));
            Assert.AreEqual(1, back.Sandbox.ParkingTier);
            Assert.AreEqual(8, back.ParkingBayCount);
            Assert.AreEqual(1, back.SignTierNow);
            Assert.AreEqual(1, back.JanitorCount);
            Assert.AreEqual(1, back.Janitors.Count);
            Assert.AreEqual(1, back.Messes.Count);
            Assert.AreEqual((int)MessKind.Puddle, back.Messes[0].kind);
            Assert.AreEqual(12, back.CarsParked);
            Assert.AreEqual(3, back.CarsTurnedAway);
            Assert.AreEqual(2, back.VipServed);
            Assert.AreEqual(s.MilestonesClaimedMask, back.MilestonesClaimedMask);
            var janitor = back.Staff.Find(m => m.role == (int)StaffRole.Janitor);
            Assert.IsNotNull(janitor, "janitor roster row restored");
            Assert.IsFalse(string.IsNullOrEmpty(janitor.name), "name persisted");
        }

        [Test]
        public void PrePhase3SaveWakesAtBasicTierNoJanitorNoMesses()
        {
            // A v5 save written before Phase 3: strip the new fields by
            // round-tripping through JSON with them absent.
            var s = Trading();
            string json = UnityEngine.JsonUtility.ToJson(SaveData.From(s, DateTime.UtcNow));
            var data = UnityEngine.JsonUtility.FromJson<SaveData>(json);
            data.janitorCount = 0; data.messes = new Mess[0];
            data.sandbox.ParkingTier = 0; data.sandbox.SignTier = 0;
            data.sandbox.LightingLevel = 50;
            var back = data.Restore(EconomyDefaults.Create(), new SystemRandom(9));
            Assert.AreEqual(6, back.ParkingBayCount, "basic lot");
            Assert.AreEqual(0, back.SignTierNow, "basic board");
            Assert.AreEqual(0, back.JanitorCount);
            Assert.AreEqual(0, back.Messes.Count);
            Assert.AreEqual(1f, back.DemandNow().LightingFactor, 0.001f, "lighting neutral");
        }
    }
}
