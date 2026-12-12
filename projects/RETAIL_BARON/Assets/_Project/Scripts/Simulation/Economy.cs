using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    // Every tunable number in the game. Ported 1:1 from the prototype's economy.js.
    // Plain [Serializable] classes so Unity can show and edit them inside the EconomyAsset ScriptableObject.

    [Serializable]
    public class TierDef
    {
        public string name;
        public string floorColorHex;
        public float floorSize;
        public int maxShelves;
        public float spawnInterval;
        public int maxCustomers;
        public int expandCost;
    }

    [Serializable]
    public class DepartmentDef
    {
        public string name;
        public string icon;
        public int row;
        public int tier;
        public string colorHex;
    }

    [Serializable]
    public class ProductDef
    {
        public string id;
        public string name;
        public string colorHex;
        public int unitCost;
        public int sellPrice;
        public float pickTime;
    }

    [Serializable]
    public class ShelfSlotDef
    {
        public int col;
        public int row;
        public int productIdx;
        public int cap;
    }

    public enum UpgradeId { Cashier, Stocker, Training, Marketing, Premium }

    [Serializable]
    public class UpgradeDef
    {
        public UpgradeId id;
        public string name;
        public string icon;
        public int baseCost;
        public float growth;
        public int max;
        public string desc;
    }

    public enum GoalType { Served, Combo, Shelves, Cashier, Stocker, Training, Marketing, Premium, Tier, Rep, Earned }

    [Serializable]
    public class GoalDef
    {
        public string text;
        public GoalType type;
        public double target;
        public int reward;
    }

    [Serializable]
    public class RushConfig
    {
        public int minTier = 2;
        public float firstDelay = 75;
        public float everyMin = 140;
        public float everyMax = 200;
        public float duration = 30;
        public float trafficMult = 2.8f;
        public int extraCustomers = 8;
    }

    [Serializable]
    public class FranchiseConfig
    {
        public float priceBonus = 0.25f;
        public int cashBonus = 150;
    }

    [Serializable]
    public class RivalDef
    {
        public string id;
        public string name;
        public string icon;
        public string theme;
        public int unlockTier;
        public string blurb;
        public int baseBuyout;
        public int incomePerMin;
    }

    [Serializable]
    public class Economy
    {
        public int startingCash = 60;
        public float startingRep = 70;

        public float repGainPerCheckout = 0.5f;
        public float repLossWalkout = 6;
        public float repLossEmptyShelf = 2.5f;
        public float repTrafficFloor = 0.35f;

        public RushConfig rush = new RushConfig();
        public FranchiseConfig franchise = new FranchiseConfig();

        public float patienceTierStep = 1.0f;
        public float minPatience = 6f;
        public float queuePatience = 11;
        public float walkSpeed = 2.6f;
        public int[] maxItemsPerCustomer = { 1, 2, 2, 3, 3 };
        public float multiItemChance = 0.45f;

        public float comboGain = 0.15f;
        public float comboWindow = 3.2f;
        public float maxCombo = 2.0f;

        public float cashierScanTime = 3.0f;
        public float trainingSpeedStep = 0.22f;
        public float stockerRestockTime = 1.4f;
        public float stockerSpeed = 2.4f;
        public float stockerThreshold = 0.5f;

        public float maxOfflineMins = 120;
        public float offlineEfficiency = 0.45f;

        public List<TierDef> tiers = new List<TierDef>();
        public List<DepartmentDef> departments = new List<DepartmentDef>();
        public List<ProductDef> products = new List<ProductDef>();

        public float[] shelfColumns = { -2.4f, 0f, 2.4f };
        public float[] shelfRows = { 0.4f, -1.6f, -3.6f, -5.6f };
        public List<ShelfSlotDef> shelfSlots = new List<ShelfSlotDef>();
        public int baseAddShelfCost = 55;
        public float addShelfGrowth = 1.45f;

        public List<UpgradeDef> upgrades = new List<UpgradeDef>();
        public float marketingStep = 0.15f;
        public float premiumStep = 0.12f;

        public List<GoalDef> goals = new List<GoalDef>();

        public List<RivalDef> rivals = new List<RivalDef>();
        public float rivalBuyoutGrowth = 1.6f;
        public float rivalLevelSecs = 360;
        public int rivalMaxLevel = 5;

        public UpgradeDef Upgrade(UpgradeId id)
        {
            foreach (var u in upgrades) if (u.id == id) return u;
            throw new ArgumentException("Unknown upgrade " + id);
        }
    }
}
