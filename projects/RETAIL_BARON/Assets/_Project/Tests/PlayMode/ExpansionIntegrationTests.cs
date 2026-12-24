using System.Collections;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Data;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace RetailBaron.Tests.PlayMode
{
    public class ExpansionIntegrationTests
    {
        [UnityTest]
        public IEnumerator BranchVisitKeepsTheFlagshipAndOneWallet()
        {
            yield return SceneManager.LoadSceneAsync("Store");
            yield return null;
            var loop = Object.FindFirstObjectByType<GameLoop>();
            Assert.IsNotNull(loop);
            loop.CollectOffline(); loop.ResetGame(); loop.BuildPaused = false;
            var flagship = loop.Flagship;
            flagship.Tier = 3; flagship.HighestRankBonused = 3;
            flagship.Layout.Grid.SetTier(flagship.TierDef.floorSize);
            flagship.StoreOpen = true; flagship.SetupDone = true; flagship.Cash = 100000;
            Assert.IsTrue(loop.Company.TryOpen(flagship));
            var branch = loop.Company.Branches[0];
            Assert.IsTrue(loop.VisitBranch(branch));
            Assert.AreSame(flagship, loop.Flagship); Assert.AreSame(branch, loop.Sim);
            double before = branch.Cash;
            Assert.IsTrue(branch.TryHireGuard());
            loop.Save();
            Assert.AreEqual(before - StoreSimulation.GuardHireCost, flagship.Cash, .001);
            Assert.IsTrue(loop.VisitBranch(flagship));
            Assert.AreSame(flagship, loop.Sim); Assert.AreEqual(1, branch.GuardCount);
            yield return null;
            Assert.IsNotNull(Object.FindFirstObjectByType<StoreView>());
        }

        [UnityTest]
        public IEnumerator ExpansionArtAndRivalAmbienceArePresentInTheBuiltScene()
        {
            yield return SceneManager.LoadSceneAsync("Store");
            yield return null;
            var atlas = Resources.Load<Texture2D>("Expansion/FeatureAtlas");
            Assert.IsNotNull(atlas); Assert.IsTrue(atlas.isReadable);
            Assert.AreEqual(atlas.width * 4, atlas.height * 3, "atlas import must preserve the 3-by-4 cell grid");
            Assert.IsNotNull(ExpansionArt.Product("frozenpizza"));
            Assert.IsNotNull(ExpansionArt.Product("frozenberries"));
            var floors = new[] { ExpansionArt.Floor(6), ExpansionArt.Floor(7), ExpansionArt.Floor(8) };
            Assert.IsTrue(floors.All(x => x != null)); Assert.AreNotSame(floors[0], floors[1]);
            var audio = Object.FindFirstObjectByType<AudioDirector>();
            Assert.IsNotNull(audio); Assert.IsNotNull(audio.bank);
            Assert.IsNotNull(audio.bank.voltageAmbience); Assert.IsNotNull(audio.bank.pageQuillAmbience); Assert.IsNotNull(audio.bank.bloomAmbience);
            foreach (var id in new[] { "voltage", "pagequill", "bloom" }) audio.SetTown(true, id);
            audio.SetTown(false);
        }
    }
}
