using System;
using UnityEngine;

namespace RetailBaron.Data
{
    /// <summary>
    /// Points the game at the team's art. Every slot is optional: anything left empty falls back to
    /// greybox shapes, so art can drop in one piece at a time without code changes.
    /// Imported .glb files (via glTFast) can be dragged into these slots, or filled automatically
    /// from file names with Retail Baron > 3. Auto-fill Art Catalog.
    /// </summary>
    [CreateAssetMenu(menuName = "Retail Baron/Art Catalog", fileName = "ArtCatalog")]
    public class ArtCatalog : ScriptableObject
    {
        [Serializable]
        public class ProductArt
        {
            public string productId;      // matches ProductDef.id, e.g. "apples"
            public GameObject prefab;     // one unit of the product (RB_PRD_*)
        }

        [Header("Store")]
        [Tooltip("One per department row, in Economy order (RB_ENV_Gondola_*). Front faces +z.")]
        public GameObject[] gondolaPerDepartment = new GameObject[4];
        public GameObject register;       // RB_ENV_CheckoutLane
        [Tooltip("Floor tile per store tier (RB_ENV_FloorTier1..5), tiled to fill the floor.")]
        public GameObject[] floorTilePerTier = new GameObject[5];
        public float floorTileSize = 2f;
        public GameObject lowStockMarker; // RB_ENV_MarkerLowStock
        public GameObject patienceGreen, patienceYellow, patienceRed;

        [Header("Dressing")]
        [Tooltip("Department signs per row (RB_ENV_DeptSign_*), and the padlocked versions shown before a department opens.")]
        public GameObject[] deptSign = new GameObject[4];
        public GameObject[] deptSignLocked = new GameObject[4];
        [Tooltip("Floor decals per department row (RB_ENV_FloorDecal_*), laid in the aisle in front of the row.")]
        public GameObject[] floorDecal = new GameObject[4];
        public GameObject entranceFrame, entranceDoorL, entranceDoorR;
        [Tooltip("Decor pieces (RB_ENV_Decor*). Placed around the walls by name: Plant*, Bench, ATM, TrashBin, PromoStandee. (DrinksFridge decor removed 2.8.1 — flat show-only freezer.)")]
        public GameObject[] decor = new GameObject[0];

        [Header("Town: rival stores (RB_RIV_*). Optional: rivals are built from themed shapes until these exist.")]
        public RivalArt[] rivals = new RivalArt[0];

        [Header("Visual Pass — Imperial Maroon & Gold (2026-12-17)")]
        public Sprite vpHero;                 // Baron hero key art (splash + start card)
        public Sprite vpPanel;                // maroon damask panel, gold laurel frame (sliced)
        public Sprite vpButton;               // gold button face (sliced)
        public Sprite vpHeader;               // maroon/gold header banner
        public Sprite vpCrest;                // laurel-and-cart crest emblem (alpha)
        public Texture2D vpFloorTex;          // warm cream/honey marble checker (tileable)
        public Texture2D vpWallTex;           // cream damask + maroon wainscot (tileable x)
        public Sprite vpRug;                  // imperial crest entrance rug (alpha)
        public Sprite vpTownBackdrop;         // bright imperial high-street backdrop
        public Sprite[] vpDeptSigns = new Sprite[0];   // by department index (Economy order)
        public Sprite[] vpRivalSigns = new Sprite[0];  // Voltage, Page & Quill, Bloom & Stem
        public GameObject baronHi;            // highest-detail Baron GLB variant, if the delivery has one
        [Header("UI Kit 2 — generated imperial kit (2026-12-17, Mark's full-art authorization)")]
        public Sprite vp2Header;              // ornate top-bar header piece (crest medallion centre)
        public Sprite vp2ButtonMaroon;        // maroon lacquer button face, gold frame (9-slice)
        public Sprite vp2Card;                // cream card frame, maroon/gold border (9-slice)
        public Sprite vp2Divider;             // gold laurel divider strip on maroon
        public Texture2D baronTipping;        // the Baron's hat-tip portrait (signature beat)
        public Texture2D vpWoodTex, vpAsphaltTex, vpPegboardTex; // crisp-pass surface textures

        [Header("Prototype 2.0 — Flat 2D (2026-12-19)")]
        public bool flat2D;                                   // master switch: StoreView uses the flat presentation branches
        public GameObject[] baronAges = new GameObject[3];    // Classic-outfit Baron puppets: 0 Young, 1 Middle Age, 2 Elder
        public GameObject baronShopkeeper;                    // Young Baron in the Shopkeeper outfit (tier 1)
        public Texture2D[] baronAgePortraits = new Texture2D[3]; // HUD portraits per age (current age is shown)
        public GameObject[] p2Cars = new GameObject[3];       // flat car prefabs (gold sedan, red hatch, blue pickup)
        public Sprite p2Storefront;                           // flat storefront facade (blank sign board; name is real text)

        [Header("Prototype 2.1 — stacking, flat environment, splash + menu")]
        public Texture2D p2FloorTex;                          // flat cream/gold checker (mirror wrap)
        public Texture2D p2WallTex;                           // flat panelled wall: cream + gold moulding, maroon wainscot
        // p2Fridge/p2Freezer stacked-sprite prefabs REMOVED 2.8.1 (Mark: flat
        // freezer art goes; cold fixtures are low-poly ShelfUnitModel only).
        public Sprite p2Splash;                               // approved loading board (lettering baked, approved as-is)
        public Sprite p2Menu;                                 // approved main-menu board (backdrop; real buttons on top)

        [Header("Prototype 2.2 — refinement: soft floor, icons, street dressing")]
        public Texture2D p22FloorTex;                         // softened warm checker (replaces p2FloorTex when set)
        public Sprite p22Carpet;                              // maroon/gold entrance runner (tier 3+)
        public Texture2D p22SidewalkTex;                      // pavement slabs (tileable)
        public Texture2D p22GrassTex;                         // lawn (tileable)
        public Sprite p22Hedge;                               // planter hedge (bottom-centre pivot)
        public Sprite p22Lamp;                                // street lamp (bottom-centre pivot)
        public Sprite p22Neighbour;                           // neighbouring shopfront across the street
        public Sprite[] p22DockIcons = new Sprite[0];         // Build, Restock, Upgrades, Expand, More
        public Sprite[] p22ProductIcons = new Sprite[0];      // picker thumbnails + shelf units
        public string[] p22ProductIconIds = new string[0];    // product id per icon slot

        [Header("Prototype 2.3 — posterity polish: build-tray medallions")]
        public Sprite[] p23FixtureIcons = new Sprite[0];     // medallion per fixture kind, keyed by FixtureKind name
        public string[] p23FixtureIconIds = new string[0];
        public Sprite[] p23DecorIcons = new Sprite[0];       // medallion per decor def, keyed by decor id
        public string[] p23DecorIconIds = new string[0];
        public Sprite p23CheckoutIcon;                       // the till medallion (Walls & Till tab)

        public Sprite ProductIcon(string id)
        {
            var expanded = ExpansionArt.Product(id);
            if (expanded != null) return expanded;
            if (p22ProductIcons == null || p22ProductIconIds == null) return null;
            for (int i = 0; i < p22ProductIconIds.Length && i < p22ProductIcons.Length; i++)
                if (p22ProductIconIds[i] == id) return p22ProductIcons[i];
            return null;
        }

        /// <summary>Prototype 2.3 — the build tray's medallion for a fixture kind.</summary>
        public Sprite FixtureIcon(RetailBaron.Simulation.FixtureKind kind)
        {
            // RB-2.8.1: the purchasable cash register wears the till medallion.
            if (kind == RetailBaron.Simulation.FixtureKind.CashRegister && p23CheckoutIcon != null) return p23CheckoutIcon;
            // RB-2.8.2 Phase 4: department fixtures wear their OWN
            // medallions now (Phase4Art) — the Phase 3 aliases are retired.
            var dedicated = Phase4Art.FixtureIcon(kind);
            if (dedicated != null) return dedicated;
            if (p23FixtureIcons == null || p23FixtureIconIds == null) return null;
            string key = kind.ToString();
            for (int i = 0; i < p23FixtureIconIds.Length && i < p23FixtureIcons.Length; i++)
                if (p23FixtureIconIds[i] == key) return p23FixtureIcons[i];
            return null;
        }

        /// <summary>Prototype 2.3 — the build tray's medallion for a decor def id.</summary>
        public Sprite DecorIcon(string id)
        {
            if (p23DecorIcons == null || p23DecorIconIds == null || id == null) return null;
            for (int i = 0; i < p23DecorIconIds.Length && i < p23DecorIcons.Length; i++)
                if (p23DecorIconIds[i] == id) return p23DecorIcons[i];
            return null;
        }

        public Sprite DockIcon(int index) =>
            p22DockIcons != null && index >= 0 && index < p22DockIcons.Length ? p22DockIcons[index] : null;

        [Header("Revamp 2.7 — kid dock doors (POLISH #1, D5)")]
        [Tooltip("STAFF door icon: a person medallion (icon_staff.png). The 2.2 dock array's slot 2 is the UPGRADES chart — reusing it for STAFF showed the wrong picture.")]
        public Sprite dockStaffIcon;
        [Tooltip("SHOP door icon: the storefront (icon_shop.png). The 2.2 dock array's slot 3 is the EXPAND arrows — reusing it for SHOP showed the wrong picture.")]
        public Sprite dockShopIcon;

        /// <summary>POLISH #1 (D5): the icon for a 2.7 kid-dock door
        /// (0 BUILD, 1 STOCK, 2 STAFF, 3 SHOP, 4 MORE). BUILD/STOCK/MORE keep
        /// their 2.2 array slots (build / restock / more — those pictures are
        /// right); STAFF and SHOP use their own dedicated sprites instead of
        /// the old array's upgrades/expand slots.</summary>
        public Sprite DockIcon27(int index)
        {
            // POLISH #2 (D5 latent): STAFF/SHOP never fall back to the 2.2
            // array — its slots 2/3 are the upgrades/expand pictures. If a
            // dedicated sprite is ever null (e.g. a catalog rebuild drops
            // it), return null so DockButton27 uses the ST/SH letter label.
            if (index == 2) return dockStaffIcon;
            if (index == 3) return dockShopIcon;
            return DockIcon(index);
        }

        [Header("UI and audio")]
        public Font displayFont;          // Baloo2.ttf
        public Font bodyFont;             // Nunito.ttf
        public RetailBaron.Feel.SoundBank sounds;

        [Header("Product layout on a gondola")]
        [Tooltip("Heights of the shelf boards products sit on, front side of the gondola.")]
        public float[] shelfBoardHeights = { 0.42f, 0.82f };
        public float shelfUsableWidth = 1.3f;
        public float shelfFrontZ = 0.22f;

        [Header("Characters")]
        public GameObject baron;          // RB_CHR_Baron
        public GameObject[] shoppers;     // picked at random per shopper
        public GameObject cashier;        // RB_CHR_Cashier_Variant*
        public GameObject stocker;        // RB_CHR_Stocker_Variant*
        public GameObject basketProp;     // RB_CHR_PropBasketFull
        public GameObject paperBagProp;   // RB_CHR_PropPaperBag
        public GameObject handbagProp;    // RB_CHR_Shopper_AccHandbag

        [Header("Baron portraits (WO-01 brand art, HUD + FTUE)")]
        public Texture2D baronWelcome;
        public Texture2D baronDelighted;
        public Texture2D baronThinking;
        public Texture2D baronWorried;

        [Header("Products")]
        public ProductArt[] products;

        [Serializable]
        public class RivalArt
        {
            public string rivalId;        // matches RivalDef.id: voltage, pagequill, bloom
            public GameObject counter;    // service counter
            public GameObject[] fixtures; // aisle fixtures, used round-robin on the 3x3 grid
            public GameObject storefront;
        }

        public RivalArt Rival(string id)
        {
            if (rivals == null) return null;
            foreach (var r in rivals) if (r != null && r.rivalId == id) return r;
            return null;
        }

        public GameObject DecorNamed(string part)
        {
            if (decor == null) return null;
            foreach (var d in decor) if (d != null && d.name.Contains(part)) return d;
            return null;
        }

        static GameObject At(GameObject[] a, int i) => a != null && i >= 0 && i < a.Length ? a[i] : null;
        public GameObject DeptSign(int row, bool locked) => locked ? At(deptSignLocked, row) : At(deptSign, row);
        public GameObject FloorDecal(int row) => At(floorDecal, row);

        public GameObject ProductPrefab(string id)
        {
            if (products == null) return null;
            foreach (var p in products) if (p != null && p.productId == id) return p.prefab;
            return null;
        }

        public GameObject Gondola(int row) =>
            gondolaPerDepartment != null && row >= 0 && row < gondolaPerDepartment.Length ? gondolaPerDepartment[row] : null;

        public GameObject FloorTile(int tier) =>
            floorTilePerTier != null && tier >= 1 && tier <= floorTilePerTier.Length ? floorTilePerTier[tier - 1] : null;

        /// <summary>The asset name the team's pipeline uses for a display name: "Pantry &amp; Drinks" -> "PantryDrinks".</summary>
        public static string PascalKey(string displayName)
        {
            var sb = new System.Text.StringBuilder();
            foreach (var ch in displayName) if (char.IsLetterOrDigit(ch)) sb.Append(ch);
            return sb.ToString();
        }
    }
}
