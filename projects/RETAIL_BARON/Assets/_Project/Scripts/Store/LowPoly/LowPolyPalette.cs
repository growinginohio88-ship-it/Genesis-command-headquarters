using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace RetailBaron.Store.LowPoly
{
    /// <summary>
    /// Style 1 (revamp 2.7, workstream 2) — THE one shared material library for every
    /// low-poly model in the game. Every builder in this folder takes its materials
    /// from here, so the whole cast/fixtures share the locked palette from
    /// Style1_Production_Spec.md: Maroon #5A1220, Gold #F2C14E, Cream #FAF3E3,
    /// Baron Teal #0E7C6B, plus skin / wood / glass tones. Materials are created
    /// once and cached by colour — no per-figure material copies, no tint washes.
    ///
    /// Shader note: materials are built ONLY from "Universal Render Pipeline/Lit"
    /// with the "Standard" fallback — the exact pair the project already pins in
    /// Always Included Shaders + Resources/ShaderKeepers (see RECON_MAP §12 and
    /// StoreViewVisualPass.VpMat). No new shader is introduced, so no new pinning
    /// is required.
    /// </summary>
    public static class LowPolyPalette
    {
        // ---- locked identity palette (Style1_Production_Spec.md) ----
        // Baron Deco 2.8.1: candy apple red hero (Mark: burgundy too dark),
        // burgundy demoted to shadow tone. Names kept for call-site stability.
        public static readonly Color Candy = new Color(0.757f, 0.153f, 0.176f);      // #C1272D
        public static readonly Color CandyBright = new Color(0.878f, 0.227f, 0.192f); // #E03A31
        public static readonly Color BurgundyShadow = new Color(0.478f, 0.086f, 0.133f); // #7A1622
        public static readonly Color Maroon = Candy;
        public static readonly Color MaroonDark = BurgundyShadow;
        public static readonly Color MaroonLight = CandyBright;
        public static readonly Color Gold = new Color(0.949f, 0.757f, 0.306f);     // #F2C14E
        public static readonly Color GoldDark = new Color(0.78f, 0.58f, 0.20f);
        public static readonly Color Cream = new Color(0.980f, 0.953f, 0.890f);    // #FAF3E3
        public static readonly Color CreamShade = new Color(0.90f, 0.85f, 0.74f);
        public static readonly Color Teal = new Color(0.055f, 0.486f, 0.420f);     // #0E7C6B Baron Teal
        public static readonly Color TealDark = new Color(0.04f, 0.36f, 0.31f);

        // ---- supporting tones ----
        public static readonly Color Black = new Color(0.07f, 0.06f, 0.07f);
        public static readonly Color Charcoal = new Color(0.16f, 0.15f, 0.17f);
        public static readonly Color White = new Color(0.98f, 0.98f, 0.97f);
        public static readonly Color Silver = new Color(0.79f, 0.80f, 0.82f);
        public static readonly Color Steel = new Color(0.55f, 0.58f, 0.62f);
        public static readonly Color SkinLight = new Color(0.96f, 0.78f, 0.60f);
        public static readonly Color SkinMid = new Color(0.85f, 0.60f, 0.42f);
        public static readonly Color SkinDeep = new Color(0.58f, 0.38f, 0.24f);
        public static readonly Color HairDark = new Color(0.13f, 0.08f, 0.05f);
        public static readonly Color HairBrown = new Color(0.32f, 0.19f, 0.10f);
        public static readonly Color HairGrey = new Color(0.45f, 0.42f, 0.40f);
        public static readonly Color Wood = new Color(0.55f, 0.38f, 0.22f);
        public static readonly Color WoodLight = new Color(0.71f, 0.53f, 0.31f);
        public static readonly Color GlassTint = new Color(0.62f, 0.84f, 0.88f);

        static readonly Dictionary<int, Material> _cache = new Dictionary<int, Material>();
        static readonly Dictionary<int, Material> _emissiveCache = new Dictionary<int, Material>();
        static Material _glass;
        static Shader _shader;

        static Shader SharedShader
        {
            get
            {
                if (_shader == null)
                    _shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
                return _shader;
            }
        }

        static int Key(Color c) =>
            (Mathf.RoundToInt(c.r * 255f) << 24) | (Mathf.RoundToInt(c.g * 255f) << 16) |
            (Mathf.RoundToInt(c.b * 255f) << 8) | Mathf.RoundToInt(c.a * 255f);

        /// <summary>The shared material for a colour (created once, then cached).</summary>
        public static Material Mat(Color color)
        {
            int key = Key(color);
            if (_cache.TryGetValue(key, out var m) && m != null) return m;
            m = new Material(SharedShader) { name = "LP_" + ColorUtility.ToHtmlStringRGB(color) };
            m.color = color;
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", 0.18f);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", 0.18f);
            _cache[key] = m;
            return m;
        }

        /// <summary>Two-tone shading partner: the same hue, one step darker (spec: base + one shadow tone).</summary>
        public static Material ShadeMat(Color color) => Mat(new Color(color.r * 0.72f, color.g * 0.72f, color.b * 0.75f, color.a));

        static readonly Dictionary<int, Material> _glossCache = new Dictionary<int, Material>();
        /// <summary>Glossy/metallic shared variant (automotive paint, tinted car glass, polished chrome)
        /// on the same pinned SharedShader.</summary>
        public static Material GlossMat(Color color, float smoothness, float metallic = 0f)
        {
            int key = Key(color) ^ (Mathf.RoundToInt(smoothness * 100f) * 73856093) ^ (Mathf.RoundToInt(metallic * 100f) * 19349663);
            if (_glossCache.TryGetValue(key, out var m) && m != null) return m;
            m = new Material(SharedShader) { name = "LP_Gloss_" + ColorUtility.ToHtmlStringRGB(color) };
            m.color = color;
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", color);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smoothness);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", smoothness);
            if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", metallic);
            _glossCache[key] = m;
            return m;
        }

        public static Material MaroonMat => Mat(Maroon);
        public static Material MaroonDarkMat => Mat(MaroonDark);
        public static Material GoldMat => Mat(Gold);
        public static Material CreamMat => Mat(Cream);
        public static Material TealMat => Mat(Teal);
        public static Material BlackMat => Mat(Black);
        public static Material WhiteMat => Mat(White);

        /// <summary>The one transparent glass material (fridge/freezer doors,
        /// the Baron's monocle lens). 2.8.1 QA (frame rb281_06): the doors
        /// rendered OPAQUE grey and the stocked goods were invisible, because
        /// setting _Surface=1 alone does not make URP Lit transparent — the
        /// blend state and the _SURFACE_TYPE_TRANSPARENT keyword are what
        /// the shader actually compiles/blends with, and neither was set
        /// (alpha was simply ignored by the opaque pass). Full transparent
        /// setup below, still on the same pinned SharedShader — no new
        /// Shader.Find. Alpha 0.16 with a near-white tint so goods and
        /// shelves read clearly through the doors.</summary>
        public static Material GlassMat
        {
            get
            {
                if (_glass != null) return _glass;
                _glass = new Material(SharedShader) { name = "LP_Glass" };
                var tint = new Color(0.80f, 0.91f, 0.95f, 0.16f);
                _glass.color = tint;
                if (_glass.HasProperty("_BaseColor")) _glass.SetColor("_BaseColor", tint);
                if (_glass.HasProperty("_Surface")) _glass.SetFloat("_Surface", 1f); // Transparent
                if (_glass.HasProperty("_Blend")) _glass.SetFloat("_Blend", 0f);     // Alpha blend
                if (_glass.HasProperty("_SrcBlend")) _glass.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha);
                if (_glass.HasProperty("_DstBlend")) _glass.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
                if (_glass.HasProperty("_SrcBlendAlpha")) _glass.SetInt("_SrcBlendAlpha", (int)BlendMode.One);
                if (_glass.HasProperty("_DstBlendAlpha")) _glass.SetInt("_DstBlendAlpha", (int)BlendMode.OneMinusSrcAlpha);
                if (_glass.HasProperty("_AlphaClip")) _glass.SetFloat("_AlphaClip", 0f);
                if (_glass.HasProperty("_ZWrite")) _glass.SetInt("_ZWrite", 0);
                if (_glass.HasProperty("_Cull")) _glass.SetInt("_Cull", (int)CullMode.Back);
                if (_glass.HasProperty("_Smoothness")) _glass.SetFloat("_Smoothness", 0.85f);
                if (_glass.HasProperty("_Metallic")) _glass.SetFloat("_Metallic", 0f);
                _glass.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                _glass.DisableKeyword("_ALPHATEST_ON");
                _glass.DisableKeyword("_ALPHAPREMULTIPLY_ON");
                _glass.SetOverrideTag("RenderType", "Transparent");
                _glass.renderQueue = (int)RenderQueue.Transparent;
                return _glass;
            }
        }

        /// <summary>A self-lit variant of a palette colour (fridge/freezer
        /// interior + light strip): same pinned SharedShader, emission
        /// keyword on, cached by base+emission. Interior surfaces that sit
        /// in shadow behind glass need this to read as a lit cold case
        /// instead of a dark box.</summary>
        public static Material EmissiveMat(Color baseColor, Color emission)
        {
            int key = Key(baseColor) ^ (Key(emission) * 397);
            if (_emissiveCache.TryGetValue(key, out var m) && m != null) return m;
            m = new Material(SharedShader) { name = "LP_Emissive_" + ColorUtility.ToHtmlStringRGB(baseColor) };
            m.color = baseColor;
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", baseColor);
            if (m.HasProperty("_EmissionColor")) m.SetColor("_EmissionColor", emission);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", 0.18f);
            m.EnableKeyword("_EMISSION");
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            _emissiveCache[key] = m;
            return m;
        }

        /// <summary>A product's label material — keyed by the product's own colour, so
        /// two products with different colours NEVER share a label material.</summary>
        public static Material LabelMat(Color color) => Mat(color);

        public static Color ParseHex(string hex, Color fallback) =>
            !string.IsNullOrEmpty(hex) && ColorUtility.TryParseHtmlString(hex, out var c) ? c : fallback;
    }

    /// <summary>The distinct product silhouettes on a Style 1 shelf (spec: every product
    /// identifiable at phone size by silhouette + label colour).</summary>
    public enum ProductKind { CerealBox, MilkCarton, BreadLoaf, Can, ProduceCrate, FrozenBox, Bottle, GenericBox, Jar, Bag }

    public static class ProductKinds
    {
        /// <summary>Maps a sim product id to its shelf silhouette. Unknown ids fall back
        /// by fixture family keywords, then GenericBox.</summary>
        public static ProductKind For(string productId)
        {
            if (string.IsNullOrEmpty(productId)) return ProductKind.GenericBox;
            switch (productId)
            {
                case "cereal": case "pasta": return ProductKind.CerealBox;
                case "cheese": case "milk": return ProductKind.MilkCarton;
                case "bread": case "pastry": case "cake": return ProductKind.BreadLoaf;
                case "soda": case "oil": case "battery": return ProductKind.Can;
                case "apples": case "greens": case "berries": case "seedlings": case "blooms": return ProductKind.ProduceCrate;
                case "icecream": case "frostpeas": return ProductKind.FrozenBox;
                case "honey": case "nectar": return ProductKind.Bottle;
            }
            // RB-2.8.2 Phase 4: the 161-product catalog mostly fell back to
            // GenericBox — keyword silhouettes so goods read as goods.
            string id = productId.ToLowerInvariant();
            bool Has(params string[] keys)
            {
                foreach (var k in keys) if (id.Contains(k)) return true;
                return false;
            }
            if (Has("milk", "yogurt", "cream", "butter")) return ProductKind.MilkCarton;
            if (Has("bread", "cake", "pastry", "croissant", "swirl", "muffin", "bagel", "pie"))
                return ProductKind.BreadLoaf;
            if (Has("frozen", "icecream")) return ProductKind.FrozenBox;
            if (Has("apple", "berry", "berries", "greens", "fruit", "veg", "seedling",
                    "bloom", "plant", "flower", "herb", "salad")) return ProductKind.ProduceCrate;
            if (Has("soda", "cola", "fizz")) return ProductKind.Can;
            if (Has("juice", "water", "shampoo", "lotion", "soap", "oil", "sauce",
                    "perfume", "mist", "spray", "wine", "syrup")) return ProductKind.Bottle;
            if (Has("jam", "jar", "honey", "peanut", "pickle", "salts", "balm"))
                return ProductKind.Jar;
            if (Has("kibble", "seed", "flour", "rice", "sugar", "coffee", "tea",
                    "litter", "treats", "bag", "crisps", "chips", "nuts"))
                return ProductKind.Bag;
            if (Has("cereal", "pasta", "box", "game", "puzzle", "book", "set", "kit",
                    "pack", "dough", "wipes", "nappies", "pads", "towel", "blanket"))
                return ProductKind.CerealBox;
            return ProductKind.GenericBox;
        }
    }
}
