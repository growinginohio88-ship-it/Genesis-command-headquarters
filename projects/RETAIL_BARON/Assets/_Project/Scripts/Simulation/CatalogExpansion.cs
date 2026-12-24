namespace RetailBaron.Simulation
{
    public static class CatalogExpansion
    {
        // Append-only IDs/indices preserve every existing saved product assignment.
        // Called for both serialized economies and defaults; safe to call repeatedly.
        public static void Apply(Economy economy)
        {
            ApplyBlankCanvas281(economy);
            ApplyPhase3(economy);
            if (economy.departments.Exists(x => x.name == "Frozen Foods"))
            {
                // RB-2.8 (#14): even on the already-expanded path, the sandbox
                // catalog expansion must still run (it has its own guard).
                CatalogExpansion28.Apply(economy);
                ApplyPhase3(economy); // second pass: household fits need the full catalog
                return;
            }
            economy.departments.Add(new DepartmentDef { name = "Frozen Foods", row = 7, tier = 2, colorHex = "#5A455C" });
            // RB-2.8.1: frozen goods stock in a Fridge Case — the Freezer Case
            // fixture is retired (Mark: "that thing didnt even work").
            economy.products.Add(new ProductDef { id = "frozenpizza", name = "Frozen Pizza", unitCost = 14, sellPrice = 30, pickTime = .75f, colorHex = "#5A1220", fixtures = FixtureKind.Fridge });
            economy.products.Add(new ProductDef { id = "frozenberries", name = "Frozen Berries", unitCost = 9, sellPrice = 21, pickTime = .65f, colorHex = "#70405A", fixtures = FixtureKind.Fridge });
            var frozenSlot = economy.shelfSlots.Find(s => s.row == 7 && s.col == 2);
            if (frozenSlot != null) frozenSlot.productIdx = economy.products.FindIndex(p => p.id == "frozenpizza");
            foreach (var goal in economy.goals)
                if (goal.type == GoalType.Departments && goal.target >= 7)
                { goal.target = economy.departments.Count; goal.text = "Stock all 8 departments"; }
            // RB-2.8 (#14): append the sandbox departments/products AFTER Frozen
            // Foods, so Frozen keeps index 7 exactly as every existing save and
            // test expects. CatalogExpansion28 then grows only the chain's LAST
            // Departments goal to the full 16 (see there).
            CatalogExpansion28.Apply(economy);
            ApplyPhase3(economy); // second pass: household fits need the full catalog
        }

        /// <summary>
        /// RB-2.8.1 — Mark's blank-canvas ruling, applied to every economy
        /// (the shipped serialized Economy.asset included, so the game is
        /// correct even before the asset is re-synced from defaults):
        ///   * the Cash Register joins the fixture catalog at $60 — a new
        ///     store starts with nothing placed, register included;
        ///   * the Freezer Case leaves the catalog, and every product that
        ///     only fit a freezer now fits a Fridge Case instead (the Frozen
        ///     Foods department itself is untouched, so department goals and
        ///     saved assignments keep their meaning);
        ///   * the old $200 starting stake becomes $260 — the old stake plus
        ///     the register the player now buys (see EconomyDefaults for the
        ///     essentials arithmetic). Only the exact old default is migrated;
        ///     any other designer-set stake is left alone.
        /// Idempotent, like the rest of Apply.
        /// </summary>
        static void ApplyBlankCanvas281(Economy economy)
        {
            if (economy == null) return;
            economy.fixtures.RemoveAll(f => f.kind == FixtureKind.Freezer);
            foreach (var p in economy.products)
                if ((p.fixtures & FixtureKind.Freezer) != 0)
                    p.fixtures = (p.fixtures & ~FixtureKind.Freezer) | FixtureKind.Fridge;
            if (!economy.fixtures.Exists(f => f.kind == FixtureKind.CashRegister))
                economy.fixtures.Insert(0, new FixtureDef
                {
                    kind = FixtureKind.CashRegister, name = "Cash Register", icon = "🧾",
                    cost = StoreSimulation.CashRegisterPrice, cap = 0, homeRow = 0,
                    blurb = "Where shoppers pay. No register, no sales.",
                });
            if (economy.startingCash == 200) economy.startingCash = 260;
        }

        /// <summary>
        /// RB-2.8.2 Phase 3 — department fixtures (Mark: missing
        /// Supermarket-Tycoon systems, original Baron Deco art). Four
        /// distinct functional fixtures with their own goods:
        ///   Bakery Counter (Bakery) — glass-domed counter, holds 10;
        ///   Drinks Vending (Pantry & Drinks) — lit vending machine, holds 12;
        ///   Dairy Case (Fresh Market) — chilled dairy case, holds 8;
        ///   Household Shelf (Home & Kitchen / Health & Beauty), holds 10.
        /// Append-only and idempotent, like the rest of Apply: existing
        /// product/fixture indices and saved assignments keep meaning, and
        /// the serialized Economy.asset gains the fixtures on load.
        /// New goods carry their department through CatalogExpansion28's
        /// product->department map (registered in ApplyPhase3 below).
        /// </summary>
        static void ApplyPhase3(Economy economy)
        {
            if (economy == null) return;
            void Fixture(FixtureKind kind, string name, string icon, int cost, int cap, int homeRow, string blurb)
            {
                if (!economy.fixtures.Exists(f => f.kind == kind))
                    economy.fixtures.Add(new FixtureDef { kind = kind, name = name, icon = icon, cost = cost, cap = cap, homeRow = homeRow, blurb = blurb });
            }
            Fixture(FixtureKind.BakeryCounter, "Bakery Counter", "🥐", 90, 10, 2, "Glass-domed counter for bread, pastry and cake. Holds 10.");
            Fixture(FixtureKind.DrinksVending, "Drinks Vending", "🥤", 95, 12, 1, "Lit vending machine — cold drinks, sold all day. Holds 12.");
            Fixture(FixtureKind.DairyCase, "Dairy Case", "🥛", 85, 8, 0, "Chilled case for milk, butter, yogurt and cheese. Holds 8.");
            Fixture(FixtureKind.HouseholdShelf, "Household Shelf", "🧺", 75, 10, 13, "Tall shelf for home and household goods. Holds 10.");

            void Fits(string id, FixtureKind kinds)
            {
                var prod = economy.products.Find(x => x.id == id);
                if (prod != null) prod.fixtures |= kinds;
            }
            // Existing goods gain their department fixture.
            Fits("bread", FixtureKind.BakeryCounter);
            Fits("pastry", FixtureKind.BakeryCounter);
            Fits("cake", FixtureKind.BakeryCounter);
            Fits("soda", FixtureKind.DrinksVending);
            Fits("cheese", FixtureKind.DairyCase);
            Fits("berries", FixtureKind.DairyCase);
            // Household shelf stocks the home/health catalogues.
            foreach (var prod in economy.products)
                if (CatalogExpansion28.DeptOfProductId.TryGetValue(prod.id, out int dept)
                    && dept >= 0 && dept < economy.departments.Count
                    && (economy.departments[dept].name == "Home & Kitchen" || economy.departments[dept].name == "Health & Beauty"))
                    prod.fixtures |= FixtureKind.HouseholdShelf;

            // New department goods (append-only). Department indices are
            // resolved by name so the serialized asset path agrees.
            void Goods(string id, string name, string deptName, FixtureKind kinds, int cost, string color)
            {
                if (economy.products.Exists(x => x.id == id)) return;
                economy.products.Add(new ProductDef
                {
                    id = id, name = name, unitCost = cost,
                    sellPrice = (int)System.Math.Round(cost * 2.1),
                    pickTime = 0.65f, colorHex = color, fixtures = kinds,
                });
                int d = economy.departments.FindIndex(x => x.name == deptName);
                if (d >= 0) CatalogExpansion28.RegisterDept(id, d);
            }
            Goods("cinnamonswirl", "Cinnamon Swirl", "Bakery", FixtureKind.BakeryCounter | FixtureKind.BakeryCase, 16, "#c2703d");
            Goods("seededroll", "Seeded Roll", "Bakery", FixtureKind.BakeryCounter | FixtureKind.BakeryCase, 10, "#d9a05b");
            Goods("crowncola", "Crown Cola", "Pantry & Drinks", FixtureKind.DrinksVending | FixtureKind.Fridge, 8, "#7a1f2b");
            Goods("berryfizz", "Berry Fizz", "Pantry & Drinks", FixtureKind.DrinksVending | FixtureKind.Fridge, 8, "#c94f7c");
            Goods("goldenlemonade", "Golden Lemonade", "Pantry & Drinks", FixtureKind.DrinksVending | FixtureKind.Fridge, 9, "#e8c33a");
            Goods("icedtea", "Baron Iced Tea", "Pantry & Drinks", FixtureKind.DrinksVending | FixtureKind.Fridge, 8, "#b5762f");
            Goods("farmmilk", "Farm Milk", "Fresh Market", FixtureKind.DairyCase | FixtureKind.Fridge, 7, "#f3ead8");
            Goods("butterblock", "Butter Block", "Fresh Market", FixtureKind.DairyCase | FixtureKind.Fridge, 9, "#f2d06b");
            Goods("yogurtpots", "Yogurt Pots", "Fresh Market", FixtureKind.DairyCase | FixtureKind.Fridge, 8, "#e8a2bf");
        }
    }
}
