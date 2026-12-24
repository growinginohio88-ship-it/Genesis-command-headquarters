using System;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Simulation;

namespace RetailBaron.Tests
{
    /// <summary>RB-U05: decor collections on the canonical Reputation model — GPT G05's
    /// three sets, Muse's reward (Reputation support, not traffic %), derived entirely
    /// from placed decor: no save fields, no banked buffs, no duplicate counting.
    /// RB-W1 EXPLAINED CHANGE: the reward is now PROPORTIONAL (each placed piece pays
    /// its share; a complete set pays 1.5× with the completion bonus), so the support
    /// assertions below that pinned the old all-or-nothing values were updated to the
    /// proportional values — the set/catalog/completion/event/round-trip semantics are
    /// unchanged.</summary>
    public class DecorCollectionTests
    {
        static Economy E => EconomyDefaults.Create();

        /// <summary>Grant a piece and place it at the first cell the game's own
        /// placement rules accept (the same dry-run the Build ghost uses).</summary>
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

        [Test]
        public void CollectionsAreTheGptSetsBuiltFromCatalogPieces()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(80));
            Assert.AreEqual(3, s.DecorCollectionCount);
            Assert.AreEqual("Welcoming Shop", s.DecorCollectionName(0));
            Assert.AreEqual("Palace Collection", s.DecorCollectionName(1));
            Assert.AreEqual("Imperial Collection", s.DecorCollectionName(2));
            Assert.AreEqual(1, s.DecorCollectionRank(0), "Welcoming Shop finishes from Rank 1");
            Assert.AreEqual(3, s.DecorCollectionRank(1), "Palace Collection finishes from Rank 3");
            Assert.AreEqual(5, s.DecorCollectionRank(2), "Imperial Collection finishes from Rank 5");
            Assert.AreEqual(3, s.DecorCollectionSize(0));
            Assert.AreEqual(3, s.DecorCollectionSize(1));
            Assert.AreEqual(2, s.DecorCollectionSize(2));
            // Every set piece is a real piece of the canonical catalog (no invented decor).
            foreach (var id in new[] { "plant_round", "plant_flower", "bench", "plant_tall", "sconce", "banner", "rug", "standee" })
                Assert.IsNotNull(s.DecorDefOf(id), id);
            // On an empty floor the missing list names the actual catalog pieces.
            CollectionAssert.AreEqual(
                new[] { "Imperial Palm", "Court Flowers", "Laurel Bench" },
                s.DecorCollectionMissing(0));
            CollectionAssert.AreEqual(
                new[] { "Imperial Crest Rug", "Crowned-Cart Crest Sign" },
                s.DecorCollectionMissing(2));
        }

        [Test]
        public void PlacedCountsTrackDistinctPiecesOnly()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(81));
            PlaceFirstFit(s, "plant_round");
            PlaceFirstFit(s, "plant_round"); // a second copy of the same piece
            Assert.AreEqual(1, s.DecorCollectionPlaced(0), "duplicate copies never count twice");
            PlaceFirstFit(s, "plant_flower");
            Assert.AreEqual(2, s.DecorCollectionPlaced(0));
            Assert.IsFalse(s.DecorCollectionComplete(0));
            Assert.AreEqual(0, s.CompletedDecorCollections);
            // RB-W1: two distinct pieces of three already pay their 2/3 share.
            Assert.AreEqual(StoreSimulation.CollectionRepPerSec * 2f / 3f, s.CollectionRepSupport, 1e-6f);
        }

        [Test]
        public void CompletionIsDerivedAndBreaksWhenAPieceIsLifted()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(82));
            PlaceFirstFit(s, "plant_round");
            PlaceFirstFit(s, "plant_flower");
            var bench = PlaceFirstFit(s, "bench");
            Assert.IsTrue(s.DecorCollectionComplete(0));
            Assert.AreEqual(1, s.CompletedDecorCollections);
            // RB-W1: a complete set pays 1.5x (pieces sum to 1x + 0.5x completion bonus).
            Assert.AreEqual(1.5f * StoreSimulation.CollectionRepPerSec, s.CollectionRepSupport, 1e-6f);
            s.UnplaceDecor(bench);
            Assert.IsFalse(s.DecorCollectionComplete(0), "no banked buff: lift a piece and the set breaks");
            Assert.AreEqual(0, s.CompletedDecorCollections);
            // RB-W1: lifting removes the completion bonus and that piece's share only —
            // the two pieces still standing keep their 2/3 share.
            Assert.AreEqual(StoreSimulation.CollectionRepPerSec * 2f / 3f, s.CollectionRepSupport, 1e-6f);
        }

        [Test]
        public void CollectionSupportAddsExactlyItsStepToTheReputationDrift()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(83));
            // Saturate the pieces' own rating support first (rating >= 10 caps that term),
            // so the only drift change on completion is the collection term itself.
            // (Pieces chosen so no OTHER set completes during setup.)
            PlaceFirstFit(s, "plant_tall");   // 3 — Palace stays incomplete without the sconce
            PlaceFirstFit(s, "banner");       // 3 (wall)
            PlaceFirstFit(s, "plant_round");  // 2 — Welcoming 1/3
            PlaceFirstFit(s, "plant_flower"); // 2 — Welcoming 2/3 -> rating 10, term saturated
            Assert.GreaterOrEqual(s.DecorRating, 10);
            Assert.AreEqual(0, s.CompletedDecorCollections);
            float before = s.RepDriftPerSec;
            PlaceFirstFit(s, "bench");        // completes Welcoming Shop
            Assert.AreEqual(1, s.CompletedDecorCollections);
            // RB-W1: completing moves the set from its 2/3 share to 1.5x — the drift step
            // is (1.5 − 2/3) × CollectionRepPerSec, added, never multiplied.
            Assert.AreEqual(StoreSimulation.CollectionRepPerSec * (1.5f - 2f / 3f), s.RepDriftPerSec - before, 1e-5f,
                "completion adds the final piece share plus the 0.5x bonus — added, never multiplied");
        }

        [Test]
        public void DuplicateCopiesNeverDoubleTheReward()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(84));
            foreach (var id in new[] { "plant_round", "plant_flower", "bench" })
            {
                PlaceFirstFit(s, id);
                PlaceFirstFit(s, id);
            }
            Assert.AreEqual(1, s.CompletedDecorCollections);
            // RB-W1: duplicates add nothing — one complete set pays exactly 1.5x, not more.
            Assert.AreEqual(1.5f * StoreSimulation.CollectionRepPerSec, s.CollectionRepSupport, 1e-6f);
        }

        [Test]
        public void CompletionEventFiresOnTheCompletingPlacement()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(85));
            int fired = 0, lastSet = -1;
            s.OnCollectionComplete += i => { fired++; lastSet = i; };
            PlaceFirstFit(s, "plant_round");
            PlaceFirstFit(s, "plant_flower");
            Assert.AreEqual(0, fired, "no announcement before the set is whole");
            var bench = PlaceFirstFit(s, "bench");
            Assert.AreEqual(1, fired);
            Assert.AreEqual(0, lastSet, "the Welcoming Shop set announced itself");
            s.UnplaceDecor(bench);
            PlaceFirstFit(s, "bench");
            Assert.AreEqual(2, fired, "re-completing the set announces again — it genuinely completed again");
        }

        [Test]
        public void CollectionsSurviveASaveRoundTripWithNoSchemaChange()
        {
            var s = StoreSimulation.NewGameClassic(E, new SystemRandom(86));
            foreach (var id in new[] { "plant_round", "plant_flower", "bench", "plant_tall", "sconce", "banner" })
                PlaceFirstFit(s, id);
            Assert.AreEqual(2, s.CompletedDecorCollections);
            Assert.AreEqual(5, SaveData.CurrentVersion, "RB-U05 derives collections from placed decor — no schema bump");
            var data = SaveData.From(s, DateTime.UtcNow);
            Assert.AreEqual(SaveData.CurrentVersion, data.version);
            var r = data.Restore(E);
            Assert.AreEqual(2, r.CompletedDecorCollections, "completion is re-derived from the restored placements");
            // RB-W1: two complete sets pay 2 × 1.5x.
            Assert.AreEqual(3 * StoreSimulation.CollectionRepPerSec, r.CollectionRepSupport, 1e-6f);
        }
    }
}
