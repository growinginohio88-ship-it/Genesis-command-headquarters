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
        [Tooltip("Decor pieces (RB_ENV_Decor*). Placed around the walls by name: Plant*, Bench, ATM, TrashBin, PromoStandee, DrinksFridge.")]
        public GameObject[] decor = new GameObject[0];

        [Header("Town: rival stores (RB_RIV_*). Optional: rivals are built from themed shapes until these exist.")]
        public RivalArt[] rivals = new RivalArt[0];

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
