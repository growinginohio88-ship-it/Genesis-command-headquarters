// Retail Baron — Elevated Economy Defaults
// Audience: older kids / early teens + adults who like stylish management games
// Changes vs original prototype port:
//   - Cleaner, non-babyish names and goal text
//   - Emoji removed from core data strings (HUD may still use icon assets)
//   - Slightly stronger opening and offline respect for player time
//   - Rival blurbs and upgrade copy raised to competent retail tone
// Edit live balance in the EconomyAsset ScriptableObject when possible.
// GENERATED baseline — keep structure compatible with existing SaveData and tests.

using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    public static class EconomyDefaults
    {
        public static Economy Create()
        {
            var e = new Economy();

            // ----- Tiers: identity + status -----
            e.tiers.Add(new TierDef
            {
                name = "Corner Market",
                floorColorHex = "#2b3a52",
                floorSize = 11.0f,
                maxShelves = 3,
                spawnInterval = 3.1f,
                maxCustomers = 6,
                expandCost = 0
            });
            e.tiers.Add(new TierDef
            {
                name = "Neighborhood Grocer",
                floorColorHex = "#31415c",
                floorSize = 12.5f,
                maxShelves = 6,
                spawnInterval = 2.55f,
                maxCustomers = 8,
                expandCost = 750
            });
            e.tiers.Add(new TierDef
            {
                name = "Baron's Emporium",
                floorColorHex = "#4a3b2f",
                floorSize = 14.0f,
                maxShelves = 9,
                spawnInterval = 2.05f,
                maxCustomers = 11,
                expandCost = 2800
            });
            e.tiers.Add(new TierDef
            {
                name = "Grand Marketplace",
                floorColorHex = "#5a4532",
                floorSize = 15.5f,
                maxShelves = 12,
                spawnInterval = 1.65f,
                maxCustomers = 14,
                expandCost = 9500
            });
            e.tiers.Add(new TierDef
            {
                name = "Imperial Retail Hall",
                floorColorHex = "#3d3550",
                floorSize = 17.0f,
                // RB-U06 (GPT G04): the top tier's floor extension — 16 fixtures, up from
                // 12, so a Rank 5 store (flagship or branch) has room to run every
                // department at once: the megastore step. Earlier tiers are unchanged.
                maxShelves = 16,
                spawnInterval = 1.30f,
                maxCustomers = 17,
                expandCost = 28000
            });
            // RB-W5 — Ranks 6–8, extrapolated honestly from the existing curves:
            // floor +1.5 per tier (as every step before); spawn interval ×~0.8 per
            // tier (the 1–5 ratios are 0.82/0.80/0.80/0.79); maxCustomers +3 per
            // tier (as tiers 3–5); expandCost ratio continuing its decline
            // (×3.73, ×3.39, ×2.95 → ×2.68, ×2.40, ×2.22). Fixture caps per the W5
            // order: 20 at Rank 6, 24 at Rank 7, 24 at Rank 8 (Rank 8's unlocks
            // are the guard/logistics/title set, not floor). NOTE the codebase
            // convention: a tier def's expandCost is the price of expanding
            // INTO it (ExpandCost reads tiers[Tier], the next def), so the
            // Tier 8 def carries the 400000 price of the 7→8 step.
            e.tiers.Add(new TierDef
            {
                name = "Grand Imperial Exchange",
                floorColorHex = "#463a63",
                floorSize = 18.5f,
                maxShelves = 20,
                spawnInterval = 1.04f,
                maxCustomers = 20,
                expandCost = 75000
            });
            e.tiers.Add(new TierDef
            {
                name = "Crown Retail Palace",
                floorColorHex = "#5c3a4a",
                floorSize = 20.0f,
                maxShelves = 24,
                spawnInterval = 0.83f,
                maxCustomers = 23,
                expandCost = 180000
            });
            e.tiers.Add(new TierDef
            {
                name = "Heart of the Empire",
                floorColorHex = "#6b4423",
                floorSize = 21.5f,
                maxShelves = 24,
                spawnInterval = 0.67f,
                maxCustomers = 26,
                expandCost = 400000
            });

            // ----- Departments -----
            e.departments.Add(new DepartmentDef { name = "Fresh Market",    icon = "", row = 0, tier = 1, colorHex = "#14532d" });
            e.departments.Add(new DepartmentDef { name = "Pantry & Drinks", icon = "", row = 1, tier = 2, colorHex = "#1e3a8a" });
            e.departments.Add(new DepartmentDef { name = "Bakery",          icon = "", row = 2, tier = 3, colorHex = "#7c2d12" });
            e.departments.Add(new DepartmentDef { name = "Baron's Reserve", icon = "", row = 3, tier = 4, colorHex = "#581c87" });
            // Expansion departments (2026-12-17): data + a shelf type + signage, no new code paths.
            e.departments.Add(new DepartmentDef { name = "Electronics",     icon = "", row = 4, tier = 3, colorHex = "#0e7490" });
            e.departments.Add(new DepartmentDef { name = "Auto Parts",      icon = "", row = 5, tier = 4, colorHex = "#4b5563" });
            e.departments.Add(new DepartmentDef { name = "Garden",          icon = "", row = 6, tier = 4, colorHex = "#15803d" });

            // ----- Products -----
            e.products.Add(new ProductDef { id = "apples",  name = "Crisp Apples",   colorHex = "#ef4444", unitCost = 4,  sellPrice = 9,  pickTime = 0.50f });
            e.products.Add(new ProductDef { id = "greens",  name = "Fresh Greens",   colorHex = "#22c55e", unitCost = 6,  sellPrice = 13, pickTime = 0.55f });
            e.products.Add(new ProductDef { id = "berries", name = "Sun Berries",    colorHex = "#ec4899", unitCost = 8,  sellPrice = 17, pickTime = 0.60f });
            e.products.Add(new ProductDef { id = "soda",    name = "Artisan Soda",   colorHex = "#38bdf8", unitCost = 11, sellPrice = 23, pickTime = 0.65f });
            e.products.Add(new ProductDef { id = "cereal",  name = "Cereal Crunch",  colorHex = "#f59e0b", unitCost = 13, sellPrice = 27, pickTime = 0.70f });
            e.products.Add(new ProductDef { id = "pasta",   name = "Pasta Pantry",   colorHex = "#fde047", unitCost = 15, sellPrice = 31, pickTime = 0.70f });
            e.products.Add(new ProductDef { id = "bread",   name = "Fresh Bread",    colorHex = "#d97706", unitCost = 18, sellPrice = 37, pickTime = 0.80f });
            e.products.Add(new ProductDef { id = "pastry",  name = "Artisan Pastry", colorHex = "#f97316", unitCost = 22, sellPrice = 45, pickTime = 0.90f });
            e.products.Add(new ProductDef { id = "cake",    name = "Layer Cake",     colorHex = "#f9a8d4", unitCost = 26, sellPrice = 53, pickTime = 0.95f });
            e.products.Add(new ProductDef { id = "honey",   name = "Golden Honey",   colorHex = "#facc15", unitCost = 30, sellPrice = 62, pickTime = 1.00f });
            e.products.Add(new ProductDef { id = "nectar",  name = "Reserve Nectar", colorHex = "#a855f7", unitCost = 34, sellPrice = 70, pickTime = 1.10f });
            e.products.Add(new ProductDef { id = "cheese",  name = "Truffle Cheese", colorHex = "#fef3c7", unitCost = 40, sellPrice = 82, pickTime = 1.15f });
            e.products.Add(new ProductDef { id = "headphones", name = "Headphones",   colorHex = "#22d3ee", unitCost = 24, sellPrice = 49, pickTime = 0.80f });
            e.products.Add(new ProductDef { id = "phone",      name = "Smart Phone",  colorHex = "#a5b4fc", unitCost = 38, sellPrice = 79, pickTime = 0.90f });
            e.products.Add(new ProductDef { id = "speaker",    name = "Speaker",      colorHex = "#818cf8", unitCost = 30, sellPrice = 62, pickTime = 0.85f });
            e.products.Add(new ProductDef { id = "tire",       name = "Touring Tire", colorHex = "#1f2937", unitCost = 28, sellPrice = 58, pickTime = 0.90f });
            e.products.Add(new ProductDef { id = "battery",    name = "Car Battery",  colorHex = "#facc15", unitCost = 22, sellPrice = 45, pickTime = 0.80f });
            e.products.Add(new ProductDef { id = "oil",        name = "Motor Oil",    colorHex = "#b45309", unitCost = 14, sellPrice = 29, pickTime = 0.70f });
            e.products.Add(new ProductDef { id = "seedlings",  name = "Seedlings",    colorHex = "#4ade80", unitCost = 9,  sellPrice = 19, pickTime = 0.60f });
            e.products.Add(new ProductDef { id = "tools",      name = "Garden Tools", colorHex = "#a16207", unitCost = 17, sellPrice = 35, pickTime = 0.75f });
            e.products.Add(new ProductDef { id = "blooms",     name = "Fresh Blooms", colorHex = "#f472b6", unitCost = 12, sellPrice = 25, pickTime = 0.65f });
            // Prototype 2.1: frozen goods for the Frozen Foods department (RB-2.8.1: stocked in a Fridge Case).
            e.products.Add(new ProductDef { id = "icecream",  name = "Ice Cream Tubs", colorHex = "#f9a8d4", unitCost = 12, sellPrice = 26, pickTime = 0.70f });
            e.products.Add(new ProductDef { id = "frostpeas", name = "Frozen Peas",    colorHex = "#4ade80", unitCost = 6,  sellPrice = 14, pickTime = 0.55f });

            // ----- Fixtures (Prototype 2.1: place the fixture, then choose its goods) -----
            // RB-2.8.1 (Mark's blank-canvas ruling): the cash register leads the
            // catalog — a new store starts with NOTHING placed, register included,
            // so the player buys it and puts it where they want. The Freezer Case
            // is retired ("that thing didnt even work"): frozen goods stock in a
            // Fridge Case now, so no catalog item is show-only.
            e.fixtures.Add(new FixtureDef { kind = FixtureKind.CashRegister,    name = "Cash Register",    icon = "🧾", cost = 60, cap = 0, homeRow = 0, blurb = "Where shoppers pay. No register, no sales." });
            e.fixtures.Add(new FixtureDef { kind = FixtureKind.ProduceTable,    name = "Produce Table",    icon = "🍎", cost = 55, cap = 6, homeRow = 0, blurb = "Fresh fruit & veg, out in the open." });
            e.fixtures.Add(new FixtureDef { kind = FixtureKind.OpenShelf,       name = "Open Shelf",       icon = "🧺", cost = 55, cap = 8, homeRow = 1, blurb = "Dry goods, jars and pantry staples." });
            e.fixtures.Add(new FixtureDef { kind = FixtureKind.Fridge,          name = "Fridge Case",      icon = "🧀", cost = 75, cap = 6, homeRow = 0, blurb = "Chilled & frozen: cheese, berries, ice cream." });
            e.fixtures.Add(new FixtureDef { kind = FixtureKind.BakeryCase,      name = "Bakery Case",      icon = "🥐", cost = 55, cap = 8, homeRow = 2, blurb = "Warm bread, pastry and cake." });
            e.fixtures.Add(new FixtureDef { kind = FixtureKind.ElectronicsRack, name = "Electronics Rack", icon = "🎧", cost = 65, cap = 6, homeRow = 4, blurb = "Gadgets behind glass." });
            e.fixtures.Add(new FixtureDef { kind = FixtureKind.AutoRack,        name = "Auto Rack",        icon = "🛞", cost = 65, cap = 8, homeRow = 5, blurb = "Tyres, batteries and oil." });
            e.fixtures.Add(new FixtureDef { kind = FixtureKind.GardenBench,     name = "Garden Bench",     icon = "🌱", cost = 55, cap = 8, homeRow = 6, blurb = "Seedlings, tools and blooms." });

            // Which fixture kinds may stock each product (Supermarket-Tycoon rule: chilled
            // goods need a fridge, frozen goods need a freezer, and so on).
            void Fits(string id, FixtureKind kinds) { var p = e.products.Find(x => x.id == id); if (p != null) p.fixtures = kinds; }
            Fits("apples", FixtureKind.ProduceTable | FixtureKind.Fridge);
            Fits("greens", FixtureKind.ProduceTable | FixtureKind.Fridge);
            Fits("berries", FixtureKind.Fridge | FixtureKind.ProduceTable);
            Fits("soda", FixtureKind.Fridge | FixtureKind.OpenShelf);
            Fits("cereal", FixtureKind.OpenShelf);
            Fits("pasta", FixtureKind.OpenShelf);
            Fits("bread", FixtureKind.BakeryCase);
            Fits("pastry", FixtureKind.BakeryCase);
            Fits("cake", FixtureKind.BakeryCase);
            Fits("honey", FixtureKind.OpenShelf);
            Fits("nectar", FixtureKind.OpenShelf);
            Fits("cheese", FixtureKind.Fridge);
            Fits("headphones", FixtureKind.ElectronicsRack);
            Fits("phone", FixtureKind.ElectronicsRack);
            Fits("speaker", FixtureKind.ElectronicsRack);
            Fits("tire", FixtureKind.AutoRack);
            Fits("battery", FixtureKind.AutoRack);
            Fits("oil", FixtureKind.AutoRack);
            Fits("seedlings", FixtureKind.GardenBench);
            Fits("tools", FixtureKind.GardenBench);
            Fits("blooms", FixtureKind.GardenBench);
            // RB-2.8.1: frozen goods live in the Fridge Case (Freezer retired).
            Fits("icecream", FixtureKind.Fridge);
            Fits("frostpeas", FixtureKind.Fridge);

            // ----- Shelf slots (layout-compatible) -----
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 0, productIdx = 0,  cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 0, productIdx = 1,  cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 0, productIdx = 2,  cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 1, productIdx = 3,  cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 1, productIdx = 4,  cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 1, productIdx = 5,  cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 2, productIdx = 6,  cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 2, productIdx = 7,  cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 2, productIdx = 8,  cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 3, productIdx = 9,  cap = 10 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 3, productIdx = 10, cap = 10 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 3, productIdx = 11, cap = 10 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 4, productIdx = 12, cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 4, productIdx = 13, cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 4, productIdx = 14, cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 5, productIdx = 15, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 5, productIdx = 16, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 5, productIdx = 17, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 6, productIdx = 18, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 6, productIdx = 19, cap = 8 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 6, productIdx = 20, cap = 8 });
            // RB-W5: row 7 (the eighth classic row) carries the two frozen goods
            // plus one more Fresh Market slot — 24 slots so the Rank 7 fixture
            // cap of 24 is a real cap, not one the slot list silently lowers.
            e.shelfSlots.Add(new ShelfSlotDef { col = 0, row = 7, productIdx = 21, cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 1, row = 7, productIdx = 22, cap = 6 });
            e.shelfSlots.Add(new ShelfSlotDef { col = 2, row = 7, productIdx = 0,  cap = 6 });

            // ----- Upgrades -----
            e.upgrades.Add(new UpgradeDef
            {
                id = UpgradeId.Cashier,
                name = "Hire Cashier",
                icon = "",
                baseCost = 220,
                growth = 3.2f,
                max = 3,
                desc = "Automatically scans customers in line. You'll see: a cashier in maroon working the till."
            });
            e.upgrades.Add(new UpgradeDef
            {
                id = UpgradeId.Stocker,
                name = "Hire Stocker",
                icon = "",
                baseCost = 550,
                growth = 3.0f,
                max = 3,
                desc = "Refills low shelves across the floor. You'll see: a stocker carrying crates to the shelves."
            });
            e.upgrades.Add(new UpgradeDef
            {
                id = UpgradeId.Training,
                name = "Cashier Training",
                icon = "",
                baseCost = 300,
                growth = 2.1f,
                max = 6,
                desc = "Cashiers scan 22% faster per level. You'll see: staff uniforms gain gold trim."
            });
            e.upgrades.Add(new UpgradeDef
            {
                id = UpgradeId.Marketing,
                name = "Marketing",
                icon = "",
                baseCost = 420,
                growth = 2.0f,
                max = 8,
                desc = "+15% customer traffic per level. You'll see: more imperial banners and awnings each level."
            });
            e.upgrades.Add(new UpgradeDef
            {
                id = UpgradeId.Premium,
                name = "Premium Stock",
                icon = "",
                baseCost = 700,
                growth = 2.05f,
                max = 10,
                desc = "+12% sell price on every product per level — but shoppers buy less at higher prices, and steep prices drag Reputation. You'll see: gold shelf trim and richer packaging."
            });

            // ----- Goals: competent, non-babyish -----
            e.goals.Add(new GoalDef { text = "Scan 3 customers at the line",          type = GoalType.Served,    target = 3,      reward = 25 });
            e.goals.Add(new GoalDef { text = "Reach a x1.3 combo",                    type = GoalType.Combo,     target = 1.3,    reward = 30 });
            e.goals.Add(new GoalDef { text = "Build a third shelf",                   type = GoalType.Shelves,   target = 3,      reward = 40 });
            e.goals.Add(new GoalDef { text = "Serve 20 customers",                    type = GoalType.Served,    target = 20,     reward = 50 });
            e.goals.Add(new GoalDef { text = "Hire your first Cashier",               type = GoalType.Cashier,   target = 1,      reward = 80 });
            e.goals.Add(new GoalDef { text = "Raise reputation to 80",                type = GoalType.Rep,       target = 80,     reward = 90 });
            e.goals.Add(new GoalDef { text = "Serve 50 customers",                    type = GoalType.Served,    target = 50,     reward = 110 });
            e.goals.Add(new GoalDef { text = "Expand to Neighborhood Grocer",         type = GoalType.Tier,      target = 2,      reward = 140 });
            e.goals.Add(new GoalDef { text = "Build a fourth shelf",                  type = GoalType.Shelves,   target = 4,      reward = 60 });
            e.goals.Add(new GoalDef { text = "Build a fifth shelf",                   type = GoalType.Shelves,   target = 5,      reward = 160 });
            e.goals.Add(new GoalDef { text = "Hire your first Stocker",               type = GoalType.Stocker,   target = 1,      reward = 200 });
            e.goals.Add(new GoalDef { text = "Train cashiers to level 1",             type = GoalType.Training,  target = 1,      reward = 240 });
            e.goals.Add(new GoalDef { text = "Serve 150 customers",                   type = GoalType.Served,    target = 150,    reward = 280 });
            e.goals.Add(new GoalDef { text = "Operate 6 shelves",                     type = GoalType.Shelves,   target = 6,      reward = 320 });
            e.goals.Add(new GoalDef { text = "Launch Marketing level 1",              type = GoalType.Marketing, target = 1,      reward = 360 });
            e.goals.Add(new GoalDef { text = "Expand to Baron's Emporium",            type = GoalType.Tier,      target = 3,      reward = 450 });
            e.goals.Add(new GoalDef { text = "Hire a second Cashier",                 type = GoalType.Cashier,   target = 2,      reward = 550 });
            e.goals.Add(new GoalDef { text = "Operate 8 shelves",                     type = GoalType.Shelves,   target = 8,      reward = 650 });
            e.goals.Add(new GoalDef { text = "Stock Premium goods (level 1)",         type = GoalType.Premium,   target = 1,      reward = 750 });
            e.goals.Add(new GoalDef { text = "Serve 300 customers",                   type = GoalType.Served,    target = 300,    reward = 900 });
            e.goals.Add(new GoalDef { text = "Hold 95 reputation",                    type = GoalType.Rep,       target = 95,     reward = 1100 });
            e.goals.Add(new GoalDef { text = "Open Baron's Reserve",                  type = GoalType.Tier,      target = 4,      reward = 1400 });
            e.goals.Add(new GoalDef { text = "Hire a second Stocker",                 type = GoalType.Stocker,   target = 2,      reward = 1600 });
            e.goals.Add(new GoalDef { text = "Fill every shelf slot",                 type = GoalType.Shelves,   target = 12,     reward = 1900 });
            e.goals.Add(new GoalDef { text = "Earn $100,000 lifetime",                type = GoalType.Earned,    target = 100000, reward = 2500 });
            e.goals.Add(new GoalDef { text = "Reach the Imperial Retail Hall",        type = GoalType.Tier,      target = 5,      reward = 5000 });
            // RB-W5: the chain continues to Rank 8 — branch slots as they open,
            // full-line stocking, the Rank 6/7 floor steps, and the top rank.
            // Rewards keep the existing curve (roughly doubling every few goals).
            e.goals.Add(new GoalDef { text = "Open your first branch store",          type = GoalType.Branches,    target = 1,      reward = 2000 });
            e.goals.Add(new GoalDef { text = "Stock every department",                type = GoalType.Departments, target = 7,      reward = 3000 });
            e.goals.Add(new GoalDef { text = "Operate 16 shelves",                    type = GoalType.Shelves,     target = 16,     reward = 2500 });
            e.goals.Add(new GoalDef { text = "Expand to Grand Imperial Exchange",     type = GoalType.Tier,        target = 6,      reward = 6000 });
            e.goals.Add(new GoalDef { text = "Open a second branch store",            type = GoalType.Branches,    target = 2,      reward = 3000 });
            e.goals.Add(new GoalDef { text = "Operate 20 shelves",                    type = GoalType.Shelves,     target = 20,     reward = 4000 });
            e.goals.Add(new GoalDef { text = "Expand to Crown Retail Palace",         type = GoalType.Tier,        target = 7,      reward = 8000 });
            e.goals.Add(new GoalDef { text = "Open a fourth branch store",            type = GoalType.Branches,    target = 4,      reward = 5000 });
            e.goals.Add(new GoalDef { text = "Operate 24 shelves",                    type = GoalType.Shelves,     target = 24,     reward = 6000 });
            e.goals.Add(new GoalDef { text = "Open your fifth branch store",          type = GoalType.Branches,    target = 5,      reward = 8000 });
            e.goals.Add(new GoalDef { text = "Earn $750,000 lifetime",                type = GoalType.Earned,      target = 750000, reward = 10000 });
            e.goals.Add(new GoalDef { text = "Reach the Heart of the Empire",         type = GoalType.Tier,        target = 8,      reward = 15000 });

            // ----- Rivals -----
            e.rivals.Add(new RivalDef
            {
                id = "voltage",
                name = "Voltage Electronics",
                icon = "",
                theme = "electronics",
                unlockTier = 1,
                blurb = "Phones, laptops, and a wall of bright displays. High traffic, higher standards.",
                baseBuyout = 5000,
                incomePerMin = 260
            });
            e.rivals.Add(new RivalDef
            {
                id = "pagequill",
                name = "Page & Quill",
                icon = "",
                theme = "books",
                unlockTier = 2,
                blurb = "Floor-to-ceiling shelves, quiet corners, and steady loyal customers.",
                baseBuyout = 12000,
                incomePerMin = 480
            });
            e.rivals.Add(new RivalDef
            {
                id = "bloom",
                name = "Bloom & Stem",
                icon = "",
                theme = "florist",
                unlockTier = 3,
                blurb = "Fresh cuts, potted plants, and gift traffic that peaks on weekends.",
                baseBuyout = 30000,
                incomePerMin = 950
            });

            // ----- Decor catalog (asset-backed only: every assetKey resolves to a real
            // catalog decor prefab or a generated Visual Pass texture) -----
            e.decor.Add(new DecorDef { id = "plant_round", name = "Imperial Palm", desc = "A leafy palm in a brass pot. Calms the whole floor.", cost = 90, repValue = 2, wall = false, assetKey = "PlantRound" });
            e.decor.Add(new DecorDef { id = "plant_tall", name = "Palace Palm", desc = "A tall palm for a grand corner.", cost = 140, repValue = 3, wall = false, assetKey = "PlantTall" });
            e.decor.Add(new DecorDef { id = "plant_flower", name = "Court Flowers", desc = "Fresh blooms by the door — first impressions count.", cost = 110, repValue = 2, wall = false, assetKey = "PlantFlowering" });
            e.decor.Add(new DecorDef { id = "bench", name = "Laurel Bench", desc = "A resting spot. Tired shoppers stay shoppers.", cost = 160, repValue = 2, wall = false, assetKey = "Bench" });
            e.decor.Add(new DecorDef { id = "standee", name = "Crowned-Cart Crest Sign", desc = "The Baron's crest on a handsome golden board. One Baron per store — by decree.", cost = 200, repValue = 3, wall = false, assetKey = "PromoStandee" });
            e.decor.Add(new DecorDef { id = "rug", name = "Imperial Crest Rug", desc = "Maroon and gold underfoot, woven with the crest.", cost = 250, repValue = 3, wall = false, assetKey = "VP_Rug" });
            e.decor.Add(new DecorDef { id = "banner", name = "Imperial Wall Banner", desc = "The laurel crest, hung where everyone can see it.", cost = 180, repValue = 3, wall = true, assetKey = "VP_Banner" });
            e.decor.Add(new DecorDef { id = "sconce", name = "Gilded Sconce", desc = "Warm lamplight on the walls. Gold makes everything taste better.", cost = 220, repValue = 2, wall = true, assetKey = "WallLamp" });
            // Advertising campaigns (Baron Engine — Promotion): cash -> footfall + Rep,
            // and every campaign leaves a visible artifact in the store while it runs.
            e.campaigns.Add(new CampaignDef { id = "flyers", name = "Flyer Drop", cost = 120, durationSecs = 240f, footfallMult = 1.15f, repNudge = 1f, artifact = "Flyers by the door + on the community board", desc = "Handbills across the neighbourhood. You'll see: flyers stacked by the entrance." });
            e.campaigns.Add(new CampaignDef { id = "paper", name = "Local Paper Ad", cost = 350, durationSecs = 420f, footfallMult = 1.3f, repNudge = 2f, artifact = "Poster stand by the entrance", desc = "A quarter page in the Gazette. You'll see: the poster stand in store." });
            e.campaigns.Add(new CampaignDef { id = "radio", name = "Radio Spot", cost = 600, durationSecs = 420f, footfallMult = 1.4f, repNudge = 2f, artifact = "\u201cAs heard on the radio\u201d banner over the door", desc = "Drive-time spots all week. You'll see: the radio banner over the entrance." });
            e.campaigns.Add(new CampaignDef { id = "marquee", name = "Marquee Event", cost = 1200, durationSecs = 300f, footfallMult = 1.7f, repNudge = 4f, artifact = "Bunting + balloons at the entrance", desc = "A grand event under the marquee. You'll see: bunting and balloons, and a rush to match." });


            // ----- Rank-up bonuses (index 0 = reaching tier 2) -----
            e.rankBonuses.Add(new RankBonusDef { cash = 150, freeDecorId = "plant_round" });
            e.rankBonuses.Add(new RankBonusDef { cash = 400, freeDecorId = "banner" });
            e.rankBonuses.Add(new RankBonusDef { cash = 900, freeDecorId = "rug" });
            e.rankBonuses.Add(new RankBonusDef { cash = 2000, freeDecorId = "standee" });
            // RB-W5: reaching Ranks 6–8 (index 4–6), cash continuing the
            // ×~2.2–2.7 growth of the first four; gifts are the decor pieces
            // the first four bonuses did not already grant.
            e.rankBonuses.Add(new RankBonusDef { cash = 4500, freeDecorId = "plant_tall" });
            e.rankBonuses.Add(new RankBonusDef { cash = 9000, freeDecorId = "sconce" });
            e.rankBonuses.Add(new RankBonusDef { cash = 18000, freeDecorId = "bench" });

            // ----- Global feel tuning (compatible with existing systems) -----
            // RB-2.8.1 blank-canvas stake: the old $200 sandbox stake plus the
            // $60 cash register the player now buys themselves, so purchasing
            // power is unchanged. Essentials arithmetic: register $60 + cheapest
            // shelf $55 (Produce Table) + first warehouse batch of apples
            // (12 x $4 = $48) = $163, leaving $97 headroom — enough for a second
            // fixture and its first stock ($55 + $24) with $18 to spare.
            e.startingCash = 260;
            e.startingRep = 72f;
            e.repGainPerCheckout = 0.55f;
            e.repLossWalkout = 5.5f;
            e.repLossEmptyShelf = 2.2f;
            e.repTrafficFloor = 0.35f;

            e.comboGain = 0.15f;
            e.comboWindow = 3.4f;
            e.maxCombo = 2.1f;

            e.cashierScanTime = 3.0f;
            e.trainingSpeedStep = 0.22f;
            e.stockerRestockTime = 1.4f;
            e.stockerSpeed = 2.4f;
            e.stockerThreshold = 0.5f;

            e.maxOfflineMins = 480;
            e.offlineEfficiency = 0.50f;

            e.baseAddShelfCost = 55;
            e.addShelfGrowth = 1.45f;
            e.marketingStep = 0.15f;
            e.premiumStep = 0.12f;

            e.priceStep = 0.05f;
            e.priceMinMult = 0.70f;
            e.priceMaxMult = 1.50f;
            e.priceElasticity = 1.2f;
            e.priceDemandFloor = 0.30f;
            e.priceDemandCeil = 1.60f;

            e.rivalBuyoutGrowth = 1.6f;
            e.rivalLevelSecs = 360;
            e.rivalMaxLevel = 5;

            CatalogExpansion.Apply(e);
            return e;
        }
    }
}
