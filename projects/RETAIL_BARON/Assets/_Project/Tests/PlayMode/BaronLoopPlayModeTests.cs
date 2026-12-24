using System.Collections;
using NUnit.Framework;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// RB-2.7 (workstream 5, #9/#10) — the playable-Baron loop, live in the scene:
    /// the Baron stands at the ENTRANCE (not in the checkout group), Baron mode
    /// takes control of him, he walks to the warehouse, picks up a box (claim on
    /// ready warehouse goods), walks it to a shelf and stocks it — the shelf's
    /// stock really increases through the sim's warehouse→shelf transfer.
    /// </summary>
    public class BaronLoopPlayModeTests
    {
        GameLoop _loop;
        StoreView _view;
        StoreSimulation Sim => _loop.Sim;

        IEnumerator Boot(float wait = 3.6f)
        {
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(wait); // splash (2.2 s + fade) is gone
            _loop = Object.FindFirstObjectByType<GameLoop>();
            _view = Object.FindFirstObjectByType<StoreView>();
            Assert.IsNotNull(_loop); Assert.IsNotNull(_view);
            Assert.IsNotNull(_view.Baron, "the Baron figure exists");
        }

        IEnumerator WaitFor(System.Func<bool> done, float timeout, string what)
        {
            float t = 0;
            while (!done() && t < timeout) { t += Time.deltaTime; yield return null; }
            Assert.IsTrue(done(), "timed out waiting for " + what);
        }

        [UnityTest]
        public IEnumerator BaronAtEntranceThenCarriesBoxFromWarehouseToShelf()
        {
            SaveService.Delete();
            yield return Boot();

            // #9: at the entrance, and NOT a child of the checkout group (he used
            // to ride along inside RegisterGroup beside the till).
            Assert.Less(Vector3.Distance(_view.BaronPosition, _view.BaronEntrancePos()), 0.05f,
                "the Baron spawns at the store entrance");
            Assert.AreNotSame(_view.Register.parent, _view.Baron.transform.parent,
                "the Baron is not parented to the checkout group");
            Assert.AreEqual("Store", _view.Baron.transform.parent.name,
                "the Baron hangs off the store root");

            // Set up one placed, assigned, EMPTY shelf and a ready warehouse batch.
            var s = Sim;
            s.Cash = 10000;
            Assert.IsTrue(s.TryBuyFixture(FixtureKind.ProduceTable, out _), "buy a produce table");
            var shelf = s.Shelves[s.Shelves.Count - 1];
            Assert.IsTrue(s.QuickLayout(), "place it");
            Assert.IsTrue(shelf.Placed);
            int apples = s.E.products.FindIndex(p => p.id == "apples");
            Assert.GreaterOrEqual(apples, 0);
            Assert.IsTrue(s.AssignProduct(shelf, apples, out _), "assign apples");
            var product = shelf.Product;
            Assert.IsTrue(s.TryOrderWarehouse(product), "order a warehouse batch");
            s.Tick(13f); // Standard delivery (12 s) lands
            Assert.AreEqual(WarehouseState.BatchSize, s.Warehouse.Ready(product.id), "batch ready in the warehouse");
            shelf.Stock = 0; shelf.StockCost = 0;
            int readyBefore = s.Warehouse.Ready(product.id);

            // Take control and walk the loop.
            Assert.IsTrue(_view.EnterBaronMode(), "Baron mode engages");
            _view.BaronGoToWarehouse();
            yield return WaitFor(() => _view.BaronNearWarehouse, 25f, "the Baron to reach the warehouse");
            yield return WaitFor(() => _view.BaronBox.Carrying, 5f, "the default box to be picked up");
            Assert.AreEqual(product.id, _view.BaronBox.ProductId, "the default box is the emptiest shelf's product");

            _view.BaronGoToShelf(shelf);
            yield return WaitFor(() => _view.BaronStockTarget() == shelf, 25f, "the Baron to reach the shelf with his box");
            int stocked = _view.BaronStockIt();
            Assert.Greater(stocked, 0, "STOCK IT moved goods");
            Assert.AreEqual(stocked, shelf.Stock, "the shelf's stock really increased");
            Assert.AreEqual(readyBefore - stocked, s.Warehouse.Ready(product.id),
                "and the warehouse really gave them up — moved, not duplicated");

            _view.ExitBaronMode();
            Assert.IsFalse(_view.BaronMode, "exit leaves the mode");
            Assert.IsFalse(_view.BaronBox.Carrying, "and drops the box claim");
        }
    }
}
