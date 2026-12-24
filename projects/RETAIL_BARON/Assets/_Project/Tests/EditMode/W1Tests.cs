using System;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-W1: proportional collection credit, cleanliness (mess, stocker cleaning
    /// duty, the single Rep-drift term), and Reputation-consequence direction pins.
    /// Philosophy (Mark): punishments minimum, rewards high — partial progress always
    /// pays its share, and the dirty-store drag is the mildest term in the drift.</summary>
    public class W1Tests
    {
        static Economy E => EconomyDefaults.Create();

        static PlacedDecor PlaceFirstFit(StoreSimulation s, string id)
        {
            s.GrantDecor(id);
            for (int x = 0; x < LayoutGrid.Width; x++)
                for (int z = 0; z < LayoutGrid.Height; z++)
                {
                    var d = new PlacedDecor { DecorId = id, GridX = x, GridZ = z };
                    if (s.DecorPlacementReason(d) == null && s.TryPlaceDecor(d, out _)) return d;
                }
            Assert.Fail("no legal spot for " + id);
            return null;
        }

        // ---------------------------------------------------------- collections (proportional)

        [Test]
        public void TwoOfThreePiecesPayExactlyTwoThirdsShare()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(201));
            PlaceFirstFit(s, "plant_round");
            PlaceFirstFit(s, "plant_flower");
            Assert.AreEqual(StoreSimulation.CollectionRepPerSec * 2f / 3f, s.CollectionRepSupport, 1e-6f,
                "each placed distinct piece contributes CollectionRepPerSec x placed/size");
        }

        [Test]
        public void CompleteSetPaysOneAndAHalfTimes()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(202));
            foreach (var id in new[] { "plant_round", "plant_flower", "bench" }) PlaceFirstFit(s, id);
            Assert.IsTrue(s.DecorCollectionComplete(0));
            Assert.AreEqual(1.5f * StoreSimulation.CollectionRepPerSec, s.CollectionRepSupport, 1e-6f,
                "pieces sum to 1x plus the 0.5x completion bonus");
        }

        [Test]
        public void LiftingOnePieceFromCompleteDropsToProportionalShareWithoutBonus()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(203));
            PlaceFirstFit(s, "rug");
            var standee = PlaceFirstFit(s, "standee"); // Imperial Collection: 2 pieces
            Assert.AreEqual(1.5f * StoreSimulation.CollectionRepPerSec, s.CollectionRepSupport, 1e-6f);
            s.UnplaceDecor(standee);
            Assert.IsFalse(s.DecorCollectionComplete(2));
            Assert.AreEqual(StoreSimulation.CollectionRepPerSec * 0.5f, s.CollectionRepSupport, 1e-6f,
                "one of two pieces left: its 1/2 share only — no completion bonus, nothing zeroed beyond the lifted piece");
        }

        [Test]
        public void DuplicatesNeverAddShare()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(204));
            PlaceFirstFit(s, "plant_round");
            PlaceFirstFit(s, "plant_round");
            PlaceFirstFit(s, "plant_round");
            Assert.AreEqual(1, s.DecorCollectionPlaced(0));
            Assert.AreEqual(StoreSimulation.CollectionRepPerSec / 3f, s.CollectionRepSupport, 1e-6f,
                "three copies of one piece of three still pay only that piece's 1/3 share");
        }

        // ---------------------------------------------------------- cleanliness

        [Test]
        public void CleanlinessStartsSpotlessAndItsDriftCurveIsForgiving()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(205));
            Assert.AreEqual(100f, s.Cleanliness, 1e-6f);
            s.Cleanliness = 100f;
            Assert.AreEqual(StoreSimulation.CleanBonusPerSec, s.CleanlinessDriftPerSec, 1e-6f, "spotless: full small bonus");
            s.Cleanliness = 85f;
            Assert.AreEqual(StoreSimulation.CleanBonusPerSec * 0.5f, s.CleanlinessDriftPerSec, 1e-6f, "85: half bonus");
            s.Cleanliness = 70f;
            Assert.AreEqual(0f, s.CleanlinessDriftPerSec, 1e-6f);
            s.Cleanliness = 55f;
            Assert.AreEqual(0f, s.CleanlinessDriftPerSec, 1e-6f, "the 40..70 band is neutral — no punishment for a lived-in store");
            s.Cleanliness = 40f;
            Assert.AreEqual(0f, s.CleanlinessDriftPerSec, 1e-6f);
            s.Cleanliness = 20f;
            Assert.AreEqual(-StoreSimulation.DirtyDragPerSec * 0.5f, s.CleanlinessDriftPerSec, 1e-6f, "20: half the max drag");
            s.Cleanliness = 0f;
            Assert.AreEqual(-StoreSimulation.DirtyDragPerSec, s.CleanlinessDriftPerSec, 1e-6f, "filthy: max drag, still the mildest term in the drift");
        }

        [Test]
        public void CleanlinessTermFlowsIntoTheReputationDrift()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(206));
            s.Cleanliness = 55f; // neutral band
            float neutral = s.RepDriftPerSec;
            s.Cleanliness = 100f;
            Assert.AreEqual(StoreSimulation.CleanBonusPerSec, s.RepDriftPerSec - neutral, 1e-6f);
            s.Cleanliness = 0f;
            Assert.AreEqual(-StoreSimulation.DirtyDragPerSec, s.RepDriftPerSec - neutral, 1e-6f);
        }

        [Test]
        public void EachCompletedShopperVisitLeavesExactlyItsMess()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(207));
            for (int i = 0; i < 300 && s.Queue.Count == 0; i++) s.Tick(0.1f);
            Assert.Greater(s.Queue.Count, 0, "a shopper should reach the line within 30 s");
            for (int i = 0; i < 50; i++) s.Tick(0.1f);
            Assert.IsTrue(s.ManualScan());
            Assert.AreEqual(1, s.Served);
            // Shelves start full, so every finished visit ends in a checkout or a walkout;
            // each one passes through Leave and leaves exactly MessPerVisit behind.
            int visits = s.Served + s.Stats.Walkouts;
            Assert.AreEqual(100f - StoreSimulation.MessPerVisit * visits, s.Cleanliness, 1e-4f);
            Assert.Less(s.Cleanliness, 100f);
        }

        [Test]
        public void MessNeverDropsCleanlinessBelowZero()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(208));
            s.Cleanliness = 0.1f;
            for (int i = 0; i < 1200; i++) s.Tick(0.1f);
            Assert.GreaterOrEqual(s.Cleanliness, 0f);
        }

        [Test]
        public void IdleStockerCleansWhenNoRestockIsPending()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(209));
            s.Cash = 5000;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Stocker));
            Assert.AreEqual(1, s.Stockers.Count);
            s.Cleanliness = 50f; // shelves are full: no restock pending, store below duty threshold
            s.Tick(0.1f);
            Assert.IsTrue(s.IsCleaning, "an idle stocker in a grubby store takes cleaning duty");
            Assert.AreEqual(1, s.CleaningStockers);
            Assert.AreEqual(50f + StoreSimulation.CleanRatePerSec * 0.1f, s.Cleanliness, 1e-4f);
        }

        [Test]
        public void RestockingAlwaysWinsOverCleaning()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(210));
            s.Cash = 5000;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Stocker));
            s.Shelves[0].Stock = 0; // a shelf needs restocking
            s.Cleanliness = 50f;
            s.Tick(0.1f);
            Assert.AreEqual(0, s.CleaningStockers, "no cleaning while a shelf waits for stock");
            Assert.AreEqual(50f, s.Cleanliness, 1e-4f);
        }

        [Test]
        public void NoCleaningDutyInACleanStore()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(211));
            s.Cash = 5000;
            Assert.IsTrue(s.TryBuyUpgrade(UpgradeId.Stocker));
            s.Cleanliness = 95f; // above the duty threshold
            s.Tick(0.1f);
            Assert.AreEqual(0, s.CleaningStockers);
            Assert.AreEqual(95f, s.Cleanliness, 1e-4f);
        }

        [Test]
        public void CleanlinessPersistsInV4AndLegacySavesStartTidy()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(212));
            s.Cleanliness = 42f;
            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(5, SaveData.CurrentVersion, "RB-W1: cleanliness is an additive v4 field — no schema bump");
            Assert.AreEqual(SaveData.CurrentVersion, data.version);
            Assert.AreEqual(42f, data.Restore(E).Cleanliness, 1e-4f);
            data.cleanliness = -1f; // a pre-W1 v4 save: field absent/sentinel
            Assert.AreEqual(80f, data.Restore(E).Cleanliness, 1e-4f,
                "an old save never wakes up in a dirty store");
        }

        // ---------------------------------------------------------- Reputation consequence (direction)

        [Test]
        public void HigherReputationBringsShoppersFaster()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(213));
            s.Rep = 20f;
            float low = s.SpawnInterval;
            s.Rep = 90f;
            float high = s.SpawnInterval;
            Assert.Less(high, low, "higher Rep -> shorter spawn interval");
            Assert.Less(high, low * 0.6f, "the swing is material: RepMult 0.48 at Rep 20 vs 0.935 at Rep 90");
        }

        [Test]
        public void HigherReputationMakesTheQueueMorePatient()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(214));
            s.Rep = 20f;
            float low = s.PatienceNow;
            s.Rep = 90f;
            Assert.Greater(s.PatienceNow, low, "higher Rep -> strictly more patience");
        }

        [Test]
        public void HigherReputationRaisesBasketChance()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(215));
            s.Rep = 20f;
            double low = s.BasketChance;
            s.Rep = 90f;
            Assert.Greater(s.BasketChance, low, "higher Rep -> strictly higher basket chance");
        }
    }
}
