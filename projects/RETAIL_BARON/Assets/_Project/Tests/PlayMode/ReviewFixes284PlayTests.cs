using System.Collections;
using System.Linq;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UI;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>The 2.8.4 review defects that only show in the live scene.</summary>
    public class ReviewFixes284PlayTests
    {
        GameLoop loop; StoreView view;

        IEnumerator Boot()
        {
            SaveService.Delete();
            yield return SceneManager.LoadSceneAsync("Store"); yield return null;
            loop = Object.FindFirstObjectByType<GameLoop>(); view = Object.FindFirstObjectByType<StoreView>();
            loop.CollectOffline(); loop.TitleGate = false;
        }

        [TearDown] public void Clean() => SaveService.Delete();

        [UnityTest] public IEnumerator TheBaronCollectsABoxAtTheTopRanks([Values(6, 7, 8)] int rank, [Values(0, 12)] int tiles)
        {
            yield return Boot();
            var s = loop.Sim; s.Cash = 1e7;
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _)); var shelf = s.Shelves[s.Shelves.Count - 1];
            Assert.IsTrue(s.QuickLayout()); Assert.IsTrue(s.AssignProduct(shelf, s.E.products.FindIndex(p => p.id == "apples"), out _));
            Assert.IsTrue(s.TryOrderWarehouse(shelf.Product)); s.Tick(13f); shelf.Stock = 0; shelf.StockCost = 0;
            while (s.Tier < rank) Assert.IsTrue(s.TryExpand());
            for (int i = 0; i < tiles; i++) Assert.IsTrue(s.TryBuyFloorTile(out _));
            view.RebuildFloor28();
            yield return null; yield return null;
            Assert.IsTrue(view.EnterBaronMode()); view.BaronGoToWarehouse();
            for (float t = 0; t < 25f && !view.BaronBox.Carrying; t += Time.deltaTime) yield return null;
            Assert.IsTrue(view.BaronBox.Carrying, $"the Baron never got a box; he stands at {view.BaronPosition}");
        }

        [UnityTest] public IEnumerator TheWallsMoveOutWithEveryFloorTile()
        {
            yield return Boot();
            var s = loop.Sim; s.Cash = 1e7;
            for (int i = 0; i < 3; i++)
            {
                Assert.IsTrue(s.TryBuyFloorTile(out _)); view.RebuildFloor28(); // what the Build card does
                yield return null; yield return null;
                Assert.AreEqual(s.Footprint.MinX - 0.1f, GameObject.Find("DeliveryDoor").transform.position.x, 0.01f, "the west wall's door sits on the new wall line");
            }
        }

        [UnityTest] public IEnumerator SellingAShelfUnderAShopperThrowsNothing()
        {
            yield return Boot();
            loop.BuildPaused = false;
            var s = loop.Sim; s.Cash = 5000; s.HasRegister = true; s.RegisterPlaced = true; s.SyncCheckout();
            s.CreateShelf(0); s.CreateShelf(1); s.StoreOpen = true; s.SetupDone = true;
            var c = s.SpawnShopperNow(); Assert.IsNotNull(c);
            Assert.IsTrue(s.TrySellFixture(c.Current, out _));
            for (float t = 0; t < 8f; t += Time.deltaTime) { loop.BuildPaused = false; yield return null; } // an exception fails the test
        }

        [UnityTest] public IEnumerator ARefusedCardShakesInPlaceAndLockedCardsSaySo()
        {
            yield return Boot();
            for (float t = 0; t < 20f && GameObject.Find("Play") == null; t += Time.deltaTime) yield return null;
            GameObject.Find("Play").GetComponent<Button>().onClick.Invoke();
            yield return new WaitForSecondsRealtime(1f);
            view.SetLayoutMode(true); yield return null; yield return null;
            GameObject.Find("Tab2").GetComponent<Button>().onClick.Invoke();
            yield return new WaitForSecondsRealtime(0.3f);
            var card = Object.FindObjectsByType<Text>(FindObjectsSortMode.None).First(t => t.name == "Name" && t.text == "Household Shelf").transform.parent;
            var button = card.Find("Act").GetComponent<Button>();
            Assert.AreEqual("Locked", button.GetComponentInChildren<Text>().text);
            StringAssert.StartsWith("Opens at Tier ", card.Find("L2").GetComponent<Text>().text);
            float home = ((RectTransform)card).anchoredPosition.x;
            button.onClick.Invoke();
            yield return new WaitForSecondsRealtime(1f);
            Assert.IsTrue(card != null);
            Assert.AreEqual(home, ((RectTransform)card).anchoredPosition.x, 0.5f, "the card is back in its own place");
        }
    }
}
