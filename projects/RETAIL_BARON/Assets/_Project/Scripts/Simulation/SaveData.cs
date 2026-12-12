using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// Everything needed to restore a game. Flat fields and arrays only, so Unity's JsonUtility
    /// (and Cloud Save) can write it without extra packages. Bump Version when the shape changes.
    /// </summary>
    [Serializable]
    public class SaveData
    {
        public const int CurrentVersion = 1;

        public int version = CurrentVersion;
        public long savedAtUnixSecs;
        public double cash;
        public float rep;
        public int served;
        public double earned;
        public int tier = 1;
        public int goalIdx;
        public int franchises;
        public float rushNext;
        public float refillThreshold = 0.5f;
        public double playSecs;
        public int walkouts, soldouts, rushes;
        public int[] upgrades = new int[5];   // indexed by UpgradeId
        public int[] shelfStocks = new int[0]; // one per built shelf, in slot order
        public string[] ownedRivalIds = new string[0];
        public int[] ownedRivalLevels = new int[0];

        public static SaveData From(StoreSimulation s, DateTime nowUtc)
        {
            var d = new SaveData
            {
                savedAtUnixSecs = new DateTimeOffset(nowUtc).ToUnixTimeSeconds(),
                cash = s.Cash, rep = s.Rep, served = s.Served, earned = s.Earned,
                tier = s.Tier, goalIdx = s.GoalIdx, franchises = s.Franchises,
                rushNext = s.RushNext, refillThreshold = s.RefillThreshold,
                playSecs = s.Stats.PlaySecs, walkouts = s.Stats.Walkouts, soldouts = s.Stats.Soldouts, rushes = s.Stats.Rushes,
            };
            var ids = (UpgradeId[])Enum.GetValues(typeof(UpgradeId));
            d.upgrades = new int[ids.Length];
            for (int i = 0; i < ids.Length; i++) d.upgrades[i] = s.Upg[ids[i]];
            d.shelfStocks = new int[s.Shelves.Count];
            for (int i = 0; i < s.Shelves.Count; i++) d.shelfStocks[i] = s.Shelves[i].Stock;
            var rid = new List<string>(); var rlv = new List<int>();
            foreach (var kv in s.OwnedRivals) { rid.Add(kv.Key); rlv.Add(kv.Value); }
            d.ownedRivalIds = rid.ToArray(); d.ownedRivalLevels = rlv.ToArray();
            return d;
        }

        public StoreSimulation Restore(Economy e, IRandom rng = null)
        {
            var s = new StoreSimulation(e, rng)
            {
                Cash = cash, Rep = rep, Served = served, Earned = earned,
                Tier = Math.Max(1, Math.Min(e.tiers.Count, tier)),
                GoalIdx = Math.Max(0, Math.Min(e.goals.Count, goalIdx)),
                Franchises = franchises, RushNext = rushNext > 0 ? rushNext : e.rush.firstDelay,
                RefillThreshold = refillThreshold,
            };
            s.Stats.PlaySecs = playSecs; s.Stats.Walkouts = walkouts; s.Stats.Soldouts = soldouts; s.Stats.Rushes = rushes;

            var ids = (UpgradeId[])Enum.GetValues(typeof(UpgradeId));
            for (int i = 0; i < ids.Length && i < upgrades.Length; i++)
                s.Upg[ids[i]] = Math.Max(0, Math.Min(e.Upgrade(ids[i]).max, upgrades[i]));

            int n = Math.Max(2, Math.Min(shelfStocks.Length, e.shelfSlots.Count));
            for (int i = 0; i < n; i++) s.CreateShelf(i, i < shelfStocks.Length ? shelfStocks[i] : (int?)null);

            // Stockers are agents in the world: rebuild them through the same path as hiring.
            int stockers = s.Upg[UpgradeId.Stocker];
            s.Upg[UpgradeId.Stocker] = 0;
            for (int i = 0; i < stockers; i++) { s.Upg[UpgradeId.Stocker]++; s.RebuildStocker(); }

            for (int i = 0; i < ownedRivalIds.Length && i < ownedRivalLevels.Length; i++)
                s.OwnedRivals[ownedRivalIds[i]] = ownedRivalLevels[i];
            return s;
        }
    }
}
