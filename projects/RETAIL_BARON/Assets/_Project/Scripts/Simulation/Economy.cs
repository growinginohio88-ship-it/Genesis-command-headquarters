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
        /// <summary>Prototype 2.1: which fixture kinds may stock this product (flags).
        /// Zero (None) = legacy product: fits the fixture of its home department.</summary>
        public FixtureKind fixtures;
    }

    /// <summary>Prototype 2.1: store fixture kinds (Supermarket-Tycoon flow: place the
    /// fixture first, then choose what it stocks; kinds gate which goods fit).</summary>
    [Flags]
    public enum FixtureKind
    {
        None = 0,
        ProduceTable = 1,
        OpenShelf = 2,
        Fridge = 4,
        Freezer = 8,
        BakeryCase = 16,
        ElectronicsRack = 32,
        AutoRack = 64,
        GardenBench = 128,
        // RB-2.8.1: the cash register is a purchasable fixture like any other
        // (Mark's blank-canvas ruling). Appended so every saved fixture value
        // keeps its meaning. Freezer (8) is RETIRED from the catalog — the
        // value stays only so old saves can be read and converted to Fridge.
        CashRegister = 256,
        // RB-2.8.2 Phase 3 department fixtures (appended: saved fixture
        // values keep meaning). Each is a distinct, functional fixture for
        // its department — bakery counter, drinks vending, dairy case and
        // household shelf — not a reskin of the open shelf.
        BakeryCounter = 512,
        DrinksVending = 1024,
        DairyCase = 2048,
        HouseholdShelf = 4096,
    }

    [Serializable]
    public class FixtureDef
    {
        public FixtureKind kind;
        public string name;
        public string icon;
        public int cost;      // shelf-price at count 0 (AddShelf growth applies on top)
        public int cap;       // units the fixture holds
        public int homeRow;   // department row whose gondola art dresses this fixture
        public string blurb;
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

    // RB-W5: Branches and Departments appended at the END — the serialized
    // Economy.asset stores goal types as ints, so existing values must not move.
    public enum GoalType { Served, Combo, Shelves, Cashier, Stocker, Training, Marketing, Premium, Tier, Rep, Earned, Branches, Departments }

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
        /// <summary>Queued patience drains this much faster during a rush — a rush crowd is
        /// a hurried crowd. Without it, a maxed-Reputation store's patience multiplier made
        /// rush hours cost a casual player nothing at all (0 walkouts in the pacing bot).</summary>
        public float patienceDrainMult = 1.6f;
    }

    [Serializable]
    public class FranchiseConfig
    {
        public float priceBonus = 0.25f;
        public int cashBonus = 150;
    }

    /// <summary>A purchasable, placeable decoration (Baron Engine — Decor). AssetKey names the
    /// prefab/texture the view resolves; a decor with no real asset is never shipped.</summary>
    [Serializable]
    public class CampaignDef
    {
        public string id, name, desc, artifact;
        public int cost;
        public float durationSecs;   // game-time seconds while active
        public float footfallMult;   // spawn-rate multiplier while active (stack-capped in sim)
        public float repNudge;       // one-time Rep change on launch
    }

    [Serializable]
    public class DecorDef
    {
        public string id;
        public string name;
        public string desc;
        public int cost;
        public int repValue;      // reputation rating this piece adds while placed
        public bool wall;         // wall pieces hang on the perimeter, never block paths
        public string assetKey;   // e.g. "PlantRound" (catalog decor) or "VP_Rug" (generated art)
    }

    /// <summary>What a rank-up pays and grants (Baron Engine — Rank). Index 0 = reaching tier 2.</summary>
    [Serializable]
    public class RankBonusDef
    {
        public int cash;
        public string freeDecorId; // granted into the layout tray, may be empty
    }

    /// <summary>Reputation drift weights, per second (Baron Engine — Reputation). Small on
    /// purpose: checkout/walkout events stay the big movers; drift is the slow tide.</summary>
    [Serializable]
    public class RepConfig
    {
        public float gougePerSec = 0.06f;    // max drag when average prices sit at the 1.5x cap
        public float fairPricePerSec = 0.03f; // support when average prices are at/below ~list
        public float emptyShelfPerSec = 0.012f; // max drag, scaled by the share of placed shelves sitting empty
        public float decorPerSec = 0.02f;    // support while decor rating is on the floor
        public float queueCalmPatience = 0.10f; // +patience when decor stands near the till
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
        // RB-W5: one entry per tier — extended with the 8-tier ladder
        // (the +1-every-two-tiers pattern continues: 4, 4, then 5 at the top).
        public int[] maxItemsPerCustomer = { 1, 2, 2, 3, 3, 4, 4, 5 };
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
        public List<FixtureDef> fixtures = new List<FixtureDef>(); // Prototype 2.1

        public float[] shelfColumns = { -2.4f, 0f, 2.4f };
        // RB-W5: an eighth classic row so shelfSlots can reach 24 (the Rank 7
        // fixture cap) — MaxShelvesNow is min(tier cap, shelfSlots.Count).
        public float[] shelfRows = { 0.4f, -1.6f, -3.6f, -5.6f, -7.6f, -9.6f, -11.6f, -13.6f };
        public List<ShelfSlotDef> shelfSlots = new List<ShelfSlotDef>();
        public int baseAddShelfCost = 55;
        public float addShelfGrowth = 1.45f;

        public List<UpgradeDef> upgrades = new List<UpgradeDef>();
        public float marketingStep = 0.15f;
        public float premiumStep = 0.12f;

        // ----- Player pricing (per department) -----
        // Each department's prices can be moved in priceStep increments between priceMinMult and
        // priceMaxMult of the list price. Demand responds with priceElasticity: at multiplier m the
        // demand factor is clamp(1 - elasticity * (m - 1), priceDemandFloor, priceDemandCeil), so
        // +50% prices roughly halve footfall while -30% prices lift it by about a third.
        public float priceStep = 0.05f;
        public float priceMinMult = 0.70f;
        public float priceMaxMult = 1.50f;
        public float priceElasticity = 1.2f;
        public float priceDemandFloor = 0.30f;
        public float priceDemandCeil = 1.60f;

        public List<GoalDef> goals = new List<GoalDef>();

        public List<RivalDef> rivals = new List<RivalDef>();

        // ----- Decor, rank bonuses, reputation (Baron Engine data) -----
        public List<DecorDef> decor = new List<DecorDef>();
        public List<CampaignDef> campaigns = new List<CampaignDef>();
        public List<RankBonusDef> rankBonuses = new List<RankBonusDef>(); // index 0 = reaching tier 2
        public RepConfig rep = new RepConfig();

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
