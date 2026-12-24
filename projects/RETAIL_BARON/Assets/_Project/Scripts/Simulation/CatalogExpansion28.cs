using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.8 (#14) — the sandbox catalog expansion. BENCHMARK_DESIGN_PASS §6 set the
    /// targets: 160+ products and 16 departments (2x Supermarket Tycoon's verified
    /// 80+ products / 14 categories; the Retail Store Tycoon 3D audit re-based the
    /// counting axis on Supermarket Tycoon alone — see BENCHMARK_RST3D.md).
    ///
    /// This pass adds 8 departments (rows 8-15) and 136 products, taking the shipped
    /// catalog to 161 products in 16 departments. Append-only, exactly like the 2.6
    /// Frozen Foods expansion: every existing product index, department index and
    /// shelf slot is untouched, so every existing save means the same thing.
    ///
    /// The new departments are fixture-stocked (the shipped Prototype 2.1 flow:
    /// place the fixture, then choose its goods) — they deliberately add NO classic
    /// shelf slots, so the classic layout counts stay pinned. DeptIndexOfProduct
    /// consults <see cref="DeptOfProductId"/> for these products, since they have
    /// no classic slot row to read a department from.
    /// </summary>
    public static class CatalogExpansion28
    {
        public const int TargetDepartments = 16;
        public const int TargetProducts = 160;

        static readonly Dictionary<string, int> _deptByProductId = new Dictionary<string, int>();
        public static IReadOnlyDictionary<string, int> DeptOfProductId => _deptByProductId;
        /// <summary>Phase 3: register a fixture-stocked product's department
        /// (bakery/drinks/dairy goods have no classic slot row either).</summary>
        public static void RegisterDept(string productId, int deptIdx) => _deptByProductId[productId] = deptIdx;

        sealed class DeptSpec
        {
            public string Name; public int Row; public int Tier; public string Color; public FixtureKind Fixture;
            public string[] Products;
        }

        static readonly DeptSpec[] Specs =
        {
            new DeptSpec { Name = "Toys & Games", Row = 8, Tier = 3, Color = "#b45309", Fixture = FixtureKind.OpenShelf, Products = new[]
            {
                "Toy Blocks","Puzzle Box","Board Game","Toy Train","Plush Bear","Water Blaster","Toy Drum","Kite","Yo-Yo","Toy Castle","Race Car Set","Doll House","Foam Sword","Toy Robot","Marble Set","Play Tent","Toy Crown",
            }},
            new DeptSpec { Name = "Pets", Row = 9, Tier = 4, Color = "#65a30d", Fixture = FixtureKind.GardenBench, Products = new[]
            {
                "Dog Kibble","Cat Kibble","Bird Seed","Fish Flakes","Pet Shampoo","Chew Bone","Cat Litter","Leash","Pet Bed","Squeak Toy","Aquarium Plant","Hamster Wheel","Pet Treats","Scratch Post","Pet Bowl","Travel Crate","Pet Ball",
            }},
            new DeptSpec { Name = "Baby & Kids", Row = 10, Tier = 4, Color = "#f472b6", Fixture = FixtureKind.OpenShelf, Products = new[]
            {
                "Nappies","Baby Wipes","Baby Food Jar","Sippy Cup","Kids Shampoo","Story Book","Crayon Set","Kids Backpack","Night Light","Bath Toy","Kids Socks","Lunch Box","Water Bottle","Sticker Pack","Colouring Book","Play Dough","Kids Cap",
            }},
            new DeptSpec { Name = "Health & Beauty", Row = 11, Tier = 3, Color = "#0d9488", Fixture = FixtureKind.OpenShelf, Products = new[]
            {
                "Hand Soap","Shampoo","Body Lotion","Toothpaste","Toothbrush","Face Cream","Lip Balm","Hair Brush","Bath Salts","Sunscreen","Cotton Pads","Nail Kit","Perfume Mist","Hair Ties","Face Mask","Hand Cream","Bath Towel",
            }},
            new DeptSpec { Name = "Sports & Outdoors", Row = 12, Tier = 5, Color = "#0284c7", Fixture = FixtureKind.GardenBench, Products = new[]
            {
                "Football","Tennis Racket","Yoga Mat","Dumbbell Pair","Cycle Helmet","Skipping Rope","Tent Peg Set","Camp Lantern","Fishing Rod","Swim Goggles","Basketball","Badminton Set","Picnic Blanket","Cool Box","Hiking Boots","Gym Bag","Stopwatch",
            }},
            new DeptSpec { Name = "Home & Kitchen", Row = 13, Tier = 5, Color = "#92400e", Fixture = FixtureKind.OpenShelf, Products = new[]
            {
                "Saucepan","Frying Pan","Knife Set","Chopping Board","Mixing Bowl","Tea Towel Set","Dinner Plates","Glass Tumblers","Cutlery Set","Storage Jars","Table Lamp","Cushion","Wall Clock","Laundry Basket","Broom","Candle Set","Door Mat",
            }},
            new DeptSpec { Name = "Books & Media", Row = 14, Tier = 6, Color = "#6d28d9", Fixture = FixtureKind.OpenShelf, Products = new[]
            {
                "Novel","Cookbook","Atlas","Comic Album","Notebook","Fountain Pen","Puzzle Book","Vinyl Record","Board Atlas","Poetry Book","Travel Guide","Art Print","Calendar","Journal","Chess Book","Music Book","Map Scroll",
            }},
            new DeptSpec { Name = "Luxury Boutique", Row = 15, Tier = 7, Color = "#881337", Fixture = FixtureKind.OpenShelf, Products = new[]
            {
                "Silk Scarf","Gold Watch","Pearl Brooch","Leather Gloves","Crystal Vase","Fine China Set","Vintage Wine Set","Designer Purse","Ivory Chess Set","Cashmere Throw","Silver Candelabra","Porcelain Doll","Gilded Mirror","Satin Gown Pin","Crown Jewel Replica","Imperial Tea Set","Velvet Box",
            }},
        };

        /// <summary>Idempotent, append-only. Safe to call on every economy build,
        /// exactly like CatalogExpansion.Apply (which calls this at its end).</summary>
        public static void Apply(Economy economy)
        {
            if (economy == null) return;
            if (economy.departments.Exists(x => x.name == "Toys & Games"))
            {
                RebuildIndex(economy);
                return;
            }
            foreach (var spec in Specs)
            {
                int deptIdx = economy.departments.Count;
                economy.departments.Add(new DepartmentDef { name = spec.Name, icon = "", row = spec.Row, tier = spec.Tier, colorHex = spec.Color });
                for (int i = 0; i < spec.Products.Length; i++)
                {
                    string id = IdOf(spec.Products[i]);
                    int cost = 6 + spec.Tier * 4 + i * 2;
                    var p = new ProductDef
                    {
                        id = id,
                        name = spec.Products[i],
                        unitCost = cost,
                        sellPrice = (int)System.Math.Round(cost * 2.05),
                        pickTime = 0.55f + (i % 5) * 0.08f,
                        colorHex = spec.Color,
                        fixtures = spec.Fixture,
                    };
                    economy.products.Add(p);
                    _deptByProductId[id] = deptIdx;
                }
            }
            // "Stock every department": the mid-chain goal keeps the canonical
            // target CatalogExpansion stamped (the classic eight — it sits
            // before the Rank 5 goal and must be finishable there). Only the
            // LAST Departments goal in the chain — the W5 full-line goal —
            // grows to the whole 2.8 catalog.
            GoalDef lastDepartments = null;
            foreach (var goal in economy.goals)
                if (goal.type == GoalType.Departments) lastDepartments = goal;
            if (lastDepartments != null)
            { lastDepartments.target = economy.departments.Count; lastDepartments.text = "Stock all " + economy.departments.Count + " departments"; }
            RebuildIndex(economy);
        }

        static void RebuildIndex(Economy economy)
        {
            // The serialized EconomyAsset path may rebuild the economy without
            // re-running the adds above (departments already present): rebuild the
            // product->department map from the department rows instead.
            if (_deptByProductId.Count > 0) return;
            foreach (var spec in Specs)
            {
                int deptIdx = economy.departments.FindIndex(d => d.name == spec.Name);
                if (deptIdx < 0) continue;
                foreach (var name in spec.Products) _deptByProductId[IdOf(name)] = deptIdx;
            }
        }

        static string IdOf(string name)
        {
            var chars = new List<char>();
            foreach (char c in name.ToLowerInvariant())
                if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) chars.Add(c);
            return "x28_" + new string(chars.ToArray());
        }
    }
}
