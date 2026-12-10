// GENERATED from the prototype economy.js. Edit numbers in the EconomyAsset in Unity, not here.
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    public static class EconomyDefaults
    {
        public static Economy Create()
        {
            var e = new Economy();
            e.tiers.Add(new TierDef { name = "Corner Market", floorColorHex = "#2b3a52", floorSize = 11.0f, maxShelves = 3, spawnInterval = 3.2f, maxCustomers = 6, expandCost = 0 });
            e.tiers.Add(new TierDef { name = "Neighborhood Grocer", floorColorHex = "#31415c", floorSize = 12.5f, maxShelves = 6, spawnInterval = 2.6f, maxCustomers = 8, expandCost = 700 });
            e.tiers.Add(new TierDef { name = "Baron's Emporium", floorColorHex = "#4a3b2f", floorSize = 14.0f, maxShelves = 9, spawnInterval = 2.1f, maxCustomers = 11, expandCost = 2600 });
            e.tiers.Add(new TierDef { name = "Grand Marketplace", floorColorHex = "#5a4532", floorSize = 15.5f, maxShelves = 12, spawnInterval = 1.7f, maxCustomers = 14, expandCost = 9000 });
            e.tiers.Add(new TierDef { name = "Imperial Retail Hall", floorColorHex = "#3d3550", floorSize = 17.0f, maxShelves = 12, spawnInterval = 1.35f, maxCustomers = 17, expandCost = 26000 });
            e.departments.Add(new DepartmentDef { name = "Fresh Market", icon = "🥬", row = 0, tier = 1, colorHex = "#14532d" });
            e.departments.Add(new DepartmentDef { name = "Pantry & Drinks", icon = "🥫", row = 1, tier = 2, colorHex = "#1e3a8a" });
            e.departments.Add(new DepartmentDef { name = "Bakery", icon = "🥐", row = 2, tier = 3, colorHex = "#7c2d12" });
            e.departments.Add(new DepartmentDef { name = "Baron's Reserve", icon = "👑", row = 3, tier = 4, colorHex = "#581c87" });
            e.products.Add(new ProductDef { id = "apples", name = "Crisp Apples", colorHex = "#ef4444", unitCost = 4, sellPrice = 9, pickTime = 0.5f });
            e.products.Add(new ProductDef { id = "greens", name = "Fresh Greens", colorHex = "#22c55e", unitCost = 6, sellPrice = 13, pickTime = 0.55f });
            e.products.Add(new ProductDef { id = "berries", name = "Sun Berries", colorHex = "#ec4899", unitCost = 8, sellPrice = 17, pickTime = 0.6f });
            e.products.Add(new ProductDef { id = "soda", name = "Artisan Soda", colorHex = "#38bdf8", unitCost = 11, sellPrice = 23, pickTime = 0.65f });
            e.products.Add(new ProductDef { id = "cereal", name = "Cereal Crunch", colorHex = "#f59e0b", unitCost = 13, sellPrice = 27, pickTime = 0.7f });
            e.products.Add(new ProductDef { id = "pasta", name = "Pasta Pantry", colorHex = "#fde047", unitCost = 15, sellPrice = 31, pickTime = 0.7f });
            e.products.Add(new ProductDef { id = "bread", name = "Fresh Bread", colorHex = "#d97706", unitCost = 18, sellPrice = 37, pickTime = 0.8f });
            e.products.Add(new ProductDef { id = "pastry", name = "Artisan Pastry", colorHex = "#f97316", unitCost = 22, sellPrice = 45, pickTime = 0.9f });
            e.products.Add(new ProductDef { id = "cake", name = "Layer Cake", colorHex = "#f9a8d4", unitCost = 26, sellPrice = 53, pickTime = 0.95f });
            e.products.Add(new ProductDef { id = "honey", name = "Golden Honey", colorHex = "#facc15", unitCost = 30, sellPrice = 62, pickTime = 1.0f });
            e.products.Add(new ProductDef { id = "nectar", name = "Reserve Nectar", colorHex = "#a855f7", unitCost = 34, sellPrice = 70, pickTime = 1.1f });
            e.products.Add(new ProductDef { id = "cheese", name = "Truffle Cheese", colorHex = "#fef3c7", unitCost = 40, sellPrice = 82, pickTime = 1.15f });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 0, productIdx = 0, cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 0, productIdx = 1, cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 0, productIdx = 2, cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 1, productIdx = 3, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 1, productIdx = 4, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 1, productIdx = 5, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 2, productIdx = 6, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 2, productIdx = 7, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 2, productIdx = 8, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 3, productIdx = 9, cap = 10 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 3, productIdx = 10, cap = 10 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 3, productIdx = 11, cap = 10 });
            e.upgrades.Add(new UpgradeDef { id = UpgradeId.Cashier, name = "Hire Cashier", icon = "🧑‍💼", baseCost = 220, growth = 3.2f, max = 3, desc = "Auto-scans customers in line." });
            e.upgrades.Add(new UpgradeDef { id = UpgradeId.Stocker, name = "Hire Stocker", icon = "📦", baseCost = 550, growth = 3.0f, max = 3, desc = "Walks the aisles and refills low shelves." });
            e.upgrades.Add(new UpgradeDef { id = UpgradeId.Training, name = "Cashier Training", icon = "⚡", baseCost = 300, growth = 2.1f, max = 6, desc = "Cashiers scan 22% faster per level." });
            e.upgrades.Add(new UpgradeDef { id = UpgradeId.Marketing, name = "Marketing", icon = "📣", baseCost = 420, growth = 2.0f, max = 8, desc = "+15% customer traffic per level." });
            e.upgrades.Add(new UpgradeDef { id = UpgradeId.Premium, name = "Premium Stock", icon = "💎", baseCost = 700, growth = 2.05f, max = 10, desc = "+12% sell price on every product per level." });
            e.goals.Add(new GoalDef { text = "Tap the line to scan 3 customers", type = GoalType.Served, target = 3, reward = 25 });
            e.goals.Add(new GoalDef { text = "Chain scans to reach x1.3 combo", type = GoalType.Combo, target = 1.3, reward = 30 });
            e.goals.Add(new GoalDef { text = "Build a 3rd shelf", type = GoalType.Shelves, target = 3, reward = 40 });
            e.goals.Add(new GoalDef { text = "Serve 20 customers", type = GoalType.Served, target = 20, reward = 50 });
            e.goals.Add(new GoalDef { text = "Hire your first Cashier", type = GoalType.Cashier, target = 1, reward = 80 });
            e.goals.Add(new GoalDef { text = "Raise reputation to 80%", type = GoalType.Rep, target = 80, reward = 90 });
            e.goals.Add(new GoalDef { text = "Serve 50 customers", type = GoalType.Served, target = 50, reward = 110 });
            e.goals.Add(new GoalDef { text = "Expand to Tier 2: open Pantry & Drinks", type = GoalType.Tier, target = 2, reward = 140 });
            e.goals.Add(new GoalDef { text = "Build a 4th shelf", type = GoalType.Shelves, target = 4, reward = 60 });
            e.goals.Add(new GoalDef { text = "Build a 5th shelf", type = GoalType.Shelves, target = 5, reward = 160 });
            e.goals.Add(new GoalDef { text = "Hire your first Stocker", type = GoalType.Stocker, target = 1, reward = 200 });
            e.goals.Add(new GoalDef { text = "Train your cashiers (Lv 1)", type = GoalType.Training, target = 1, reward = 240 });
            e.goals.Add(new GoalDef { text = "Serve 150 customers", type = GoalType.Served, target = 150, reward = 280 });
            e.goals.Add(new GoalDef { text = "Build 6 shelves", type = GoalType.Shelves, target = 6, reward = 320 });
            e.goals.Add(new GoalDef { text = "Launch Marketing (Lv 1)", type = GoalType.Marketing, target = 1, reward = 360 });
            e.goals.Add(new GoalDef { text = "Expand to Tier 3: open the Bakery", type = GoalType.Tier, target = 3, reward = 450 });
            e.goals.Add(new GoalDef { text = "Hire a 2nd Cashier", type = GoalType.Cashier, target = 2, reward = 550 });
            e.goals.Add(new GoalDef { text = "Build 8 shelves", type = GoalType.Shelves, target = 8, reward = 650 });
            e.goals.Add(new GoalDef { text = "Stock Premium goods (Lv 1)", type = GoalType.Premium, target = 1, reward = 750 });
            e.goals.Add(new GoalDef { text = "Serve 300 customers", type = GoalType.Served, target = 300, reward = 900 });
            e.goals.Add(new GoalDef { text = "Hold 95% reputation", type = GoalType.Rep, target = 95, reward = 1100 });
            e.goals.Add(new GoalDef { text = "Expand to Tier 4: open Baron's Reserve", type = GoalType.Tier, target = 4, reward = 1400 });
            e.goals.Add(new GoalDef { text = "Hire a 2nd Stocker", type = GoalType.Stocker, target = 2, reward = 1600 });
            e.goals.Add(new GoalDef { text = "Build all 12 shelves", type = GoalType.Shelves, target = 12, reward = 1900 });
            e.goals.Add(new GoalDef { text = "Earn $100,000 lifetime", type = GoalType.Earned, target = 100000, reward = 2500 });
            e.goals.Add(new GoalDef { text = "Expand to the Imperial Retail Hall", type = GoalType.Tier, target = 5, reward = 5000 });
            e.rivals.Add(new RivalDef { id = "voltage", name = "Voltage Electronics", icon = "⚡", theme = "electronics", unlockTier = 1, blurb = "Laptops, phones and a wall of 4K TVs. Sleek, bright and always busy.", baseBuyout = 5000, incomePerMin = 260 });
            e.rivals.Add(new RivalDef { id = "pagequill", name = "Page & Quill Books", icon = "📚", theme = "books", unlockTier = 2, blurb = "Floor-to-ceiling shelves, reading nooks and the smell of fresh paper.", baseBuyout = 12000, incomePerMin = 480 });
            e.rivals.Add(new RivalDef { id = "bloom", name = "Bloom & Stem Florist", icon = "🌷", theme = "florist", unlockTier = 3, blurb = "Buckets of fresh-cut flowers, potted palms and bouquets to go.", baseBuyout = 30000, incomePerMin = 950 });
            return e;
        }
    }
}
