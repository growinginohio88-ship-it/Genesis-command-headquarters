using UnityEngine;
using RetailBaron.Simulation;

namespace RetailBaron.Store.LowPoly
{
    /// <summary>
    /// The shopper family. Friendly redesign after Mark's 2.8.1 verdict
    /// ("those faces are freaky. Scary. Kids will hate it"): ~5.6 heads
    /// tall (head-top ≈1.50 m, head 0.27), soft simple faces, arms to
    /// mid-thigh, balanced shoulders — warm stylized people a kid would
    /// like, in the Baron Deco candy/gold/cream palette.
    /// Three REAL geometry variants (never tint washes):
    ///   Variant 0 "Bob":      bob haircut, slim body, trousers, buttoned top.
    ///   Variant 1 "LongHair": long hair fall, wider hips, SKIRT (lathe flare).
    ///   Variant 2 "Cap":      flat cap, broad body, shorts + skin shins.
    /// × outfit palettes (8 tops / 6 bottoms / 5 skins / 6 hairs, shared mats).
    /// Staff: cashier (candy-red top, cream apron, brass badge), stocker
    /// (candy top, walnut apron, cap, rolled sleeves), manager (cream
    /// waistcoat, candy lapels, gold panel, ledger), guard (navy uniform,
    /// peaked cap, brass badge). BuildStaff defaults to the cashier; callers
    /// that know the role should use BuildCashier/BuildStocker.
    /// </summary>
    public static class ShopperModel
    {
        static readonly Color[] TopColors =
        {
            new Color(0.13f, 0.45f, 0.62f), // steel blue
            new Color(0.84f, 0.16f, 0.16f), // candy red
            new Color(0.92f, 0.66f, 0.16f), // mustard
            new Color(0.30f, 0.56f, 0.32f), // leaf green
            new Color(0.50f, 0.32f, 0.60f), // plum
            new Color(0.94f, 0.52f, 0.55f), // coral pink
            new Color(0.10f, 0.58f, 0.52f), // sea green
            new Color(0.88f, 0.82f, 0.70f), // stone cream
        };
        static readonly Color[] BottomColors =
        {
            new Color(0.16f, 0.20f, 0.38f), // navy denim
            new Color(0.36f, 0.24f, 0.16f), // walnut brown
            new Color(0.28f, 0.31f, 0.36f), // slate
            new Color(0.58f, 0.16f, 0.24f), // wine
            new Color(0.12f, 0.30f, 0.23f), // deep green #1E4D3B-ish
            new Color(0.46f, 0.39f, 0.31f), // taupe
        };
        static readonly Color[] Skins =
        {
            new Color(0.97f, 0.80f, 0.63f), LowPolyPalette.SkinLight, LowPolyPalette.SkinMid,
            new Color(0.70f, 0.47f, 0.30f), LowPolyPalette.SkinDeep,
        };
        static readonly Color[] Hairs =
        {
            LowPolyPalette.HairDark, LowPolyPalette.HairBrown, new Color(0.78f, 0.57f, 0.27f), // blonde
            new Color(0.55f, 0.24f, 0.12f), // auburn
            LowPolyPalette.HairGrey, new Color(0.10f, 0.09f, 0.10f), // black
        };

        // Staff hero colours (Baron Deco, bright): candy red + cream + brass.
        public static readonly Color StaffRed = new Color(0.839f, 0.157f, 0.157f); // #D62828
        public static readonly Color StaffRedShade = new Color(0.62f, 0.11f, 0.12f);

        public static GameObject Build(int variant, int palette)
        {
            variant = ((variant % 3) + 3) % 3;
            var topCol = TopColors[Mathf.Abs(palette) % TopColors.Length];
            var top = LowPolyPalette.Mat(topCol);
            var topShade = LowPolyPalette.ShadeMat(topCol);
            var bottom = LowPolyPalette.Mat(BottomColors[Mathf.Abs(palette >> 1) % BottomColors.Length]);
            var skin = LowPolyPalette.Mat(Skins[Mathf.Abs(palette >> 2) % Skins.Length]);
            var hair = LowPolyPalette.Mat(Hairs[Mathf.Abs(palette >> 3) % Hairs.Length]);
            return BuildFigure("ShopperV" + variant, variant, top, topShade, bottom, skin, hair, Dress.None);
        }

        // ------------------------------------------------------------- family axes
        /// <summary>Documented variant axes (pinned by CharacterFamilyTests):
        /// body/hair GEOMETRY variants × outfit palettes. Colour is the OUTFIT
        /// axis, geometry is the BODY/HAIR axis; neither is a whole-figure wash.</summary>
        public const int BodyVariantCount = 3;
        public const int TopPaletteCount = 8;
        public const int BottomPaletteCount = 6;
        public const int SkinCount = 5;
        public const int HairCount = 6;

        /// <summary>ARCHETYPE builds — each sim archetype a distinct silhouette
        /// from real geometry: BigSpender (top hat, gold chain, plumper, taller),
        /// Thief (hood + mask, real dark materials), Browser (spectacles),
        /// Hurried (satchel + forward lean), Family (child companion), Regular.</summary>
        public static GameObject BuildArchetype(ShopperArchetype archetype, bool thief, int variant, int palette)
        {
            variant = ((variant % 3) + 3) % 3;
            if (thief)
            {
                var dark = LowPolyPalette.Mat(new Color(0.13f, 0.13f, 0.16f));
                var darkShade = LowPolyPalette.ShadeMat(new Color(0.13f, 0.13f, 0.16f));
                var skinT = LowPolyPalette.Mat(Skins[Mathf.Abs(palette >> 2) % Skins.Length]);
                var root = BuildFigure("ThiefV" + variant, variant, dark, darkShade,
                    LowPolyPalette.BlackMat, skinT, dark, Dress.None);
                var figT = root.GetComponent<LowPolyFigure>();
                // Hood: a charcoal shell over the top/back of the head with a
                // rim framing the face, plus a mask band across the lower face.
                LowPolyKit.EllipsoidPart(figT.head, "ThiefHood", dark, new Vector3(0f, 0.165f, -0.038f),
                    new Vector3(0.265f, 0.32f, 0.265f), default, hi: true);
                LowPolyKit.TorusPart(figT.head, "ThiefHoodRim", darkShade, new Vector3(0f, 0.155f, 0.088f),
                    0.098f, 0.020f, new Vector3(1f, 1.18f, 1f));
                LowPolyKit.EllipsoidPart(figT.head, "ThiefMask", LowPolyPalette.BlackMat,
                    new Vector3(0f, 0.085f, 0.098f), new Vector3(0.19f, 0.080f, 0.072f));
                return root;
            }
            var go = Build(variant, palette);
            var fig = go.GetComponent<LowPolyFigure>();
            switch (archetype)
            {
                case ShopperArchetype.BigSpender:
                    go.name = "BigSpenderV" + variant;
                    fig.body.localScale = new Vector3(1.14f, 1f, 1.10f); // plumper
                    go.transform.localScale = Vector3.one * 1.05f;       // taller stance
                    // His own top hat (deep burgundy + gold band — NOT black:
                    // 2.8.1 QA, a black brim is a body-hiding disc from the
                    // game camera; brim -19% so shoulders show from above),
                    // gold chain + medallion.
                    var spenderHat = LowPolyPalette.Mat(LowPolyPalette.BurgundyShadow);
                    var brim = new[]
                    {
                        new Vector2(0.001f, 0.012f), new Vector2(0.122f, 0.012f),
                        new Vector2(0.158f, 0.007f), new Vector2(0.178f, -0.003f),
                        new Vector2(0.168f, -0.013f), new Vector2(0.128f, -0.012f),
                        new Vector2(0.001f, -0.012f),
                    };
                    LowPolyKit.LathePart(fig.head, "SpenderHatBrim", spenderHat,
                        new Vector3(0f, 0.262f, 0f), brim, 18);
                    var crown = new[]
                    {
                        new Vector2(0.128f, 0f), new Vector2(0.123f, 0.14f),
                        new Vector2(0.116f, 0.235f), new Vector2(0.095f, 0.27f),
                        new Vector2(0.001f, 0.282f),
                    };
                    LowPolyKit.LathePart(fig.head, "SpenderHatCrown", spenderHat,
                        new Vector3(0f, 0.262f, 0f), crown, 18);
                    LowPolyKit.TubePart(fig.head, "SpenderHatBand", LowPolyPalette.GoldMat,
                        new Vector3(0f, 0.298f, 0f), 0.129f, 0.135f, 0.052f, 18);
                    LowPolyKit.ArcPart(fig.body, "GoldChain", LowPolyPalette.GoldMat,
                        new Vector3(0f, 1.00f, 0.105f), 0.11f, 0.011f, 195f, 345f, new Vector3(-14f, 0f, 0f));
                    LowPolyKit.TorusPart(fig.body, "GoldMedallion", LowPolyPalette.GoldMat,
                        new Vector3(0f, 0.865f, 0.128f), 0.030f, 0.011f);
                    break;
                case ShopperArchetype.Browser:
                    go.name = "BrowserV" + variant;
                    // Spectacles: thin warm-brown rings, small and light —
                    // friendly reading glasses, never goggles.
                    var frameMat = LowPolyPalette.Mat(new Color(0.35f, 0.22f, 0.14f));
                    foreach (float sx in new[] { -1f, 1f })
                    {
                        LowPolyKit.TorusPart(fig.head, "GlassesFrame", frameMat,
                            new Vector3(sx * 0.042f, 0.180f, 0.112f), 0.027f, 0.004f);
                        LowPolyKit.CapsulePart(fig.head, "GlassesTemple", frameMat,
                            new Vector3(sx * 0.078f, 0.188f, 0.055f), 0.0035f, 0.105f, new Vector3(84f, 0f, 0f), 6);
                    }
                    LowPolyKit.CapsulePart(fig.head, "GlassesBridge", frameMat,
                        new Vector3(0f, 0.190f, 0.112f), 0.0035f, 0.040f, new Vector3(0f, 0f, 90f), 6);
                    break;
                case ShopperArchetype.Hurried:
                    go.name = "HurriedV" + variant;
                    // Satchel on a diagonal strap + the forward lean of a rush.
                    LowPolyKit.RoundedBoxPart(fig.body, "SatchelStrap", LowPolyPalette.Mat(LowPolyPalette.Wood),
                        new Vector3(0f, 0.90f, 0.108f), new Vector3(0.055f, 0.46f, 0.024f), new Vector3(0f, 0f, -30f));
                    LowPolyKit.RoundedBoxPart(fig.body, "Satchel", LowPolyPalette.Mat(LowPolyPalette.WoodLight),
                        new Vector3(0.28f, 0.60f, -0.03f), new Vector3(0.21f, 0.19f, 0.12f));
                    LowPolyKit.RoundedBoxPart(fig.body, "SatchelFlap", LowPolyPalette.Mat(LowPolyPalette.Wood),
                        new Vector3(0.28f, 0.675f, -0.03f), new Vector3(0.22f, 0.06f, 0.13f));
                    fig.leanBaseDeg = 6f;
                    break;
                case ShopperArchetype.Family:
                    go.name = "FamilyV" + variant;
                    // A child companion: a complete small figure at his side,
                    // bigger-headed like a child, arms resting with a soft bend.
                    var child = Build((variant + 1) % 3, palette + 3);
                    child.name = "ChildCompanion";
                    var childFig = child.GetComponent<LowPolyFigure>();
                    if (childFig != null)
                    {
                        childFig.SetPose(FigurePose.Idle);
                        Object.DestroyImmediate(childFig);
                    }
                    child.transform.SetParent(go.transform, false);
                    child.transform.localPosition = new Vector3(0.42f, 0f, 0.12f);
                    child.transform.localScale = Vector3.one * 0.58f;
                    var childHead = child.transform.Find("Body/Head");
                    if (childHead != null) childHead.localScale = Vector3.one * 1.30f;
                    break;
                default:
                    go.name = "RegularV" + variant;
                    break;
            }
            return go;
        }

        /// <summary>Staff dress (legacy entry): the cashier uniform.</summary>
        public static GameObject BuildStaff(int variant, int palette) => BuildCashier(variant, palette);

        /// <summary>CASHIER: bright candy-red top, cream apron with pocket and
        /// brass name badge, burgundy neckerchief. Reads "till staff" at a glance.</summary>
        public static GameObject BuildCashier(int variant, int palette)
        {
            variant = ((variant % 3) + 3) % 3;
            var skin = LowPolyPalette.Mat(Skins[Mathf.Abs(palette >> 2) % Skins.Length]);
            var hair = LowPolyPalette.Mat(Hairs[Mathf.Abs(palette >> 3) % Hairs.Length]);
            return BuildFigure("CashierV" + variant, variant,
                LowPolyPalette.Mat(StaffRed), LowPolyPalette.Mat(StaffRedShade),
                LowPolyPalette.BlackMat, skin, hair, Dress.Cashier);
        }

        /// <summary>STOCKER: candy-red top with rolled sleeves (skin forearms),
        /// walnut work apron, flat cap in burgundy, brass badge.</summary>
        public static GameObject BuildStocker(int variant, int palette)
        {
            variant = ((variant % 3) + 3) % 3;
            var skin = LowPolyPalette.Mat(Skins[Mathf.Abs(palette >> 2) % Skins.Length]);
            var hair = LowPolyPalette.Mat(Hairs[Mathf.Abs(palette >> 3) % Hairs.Length]);
            return BuildFigure("StockerV" + variant, variant,
                LowPolyPalette.Mat(StaffRed), LowPolyPalette.Mat(StaffRedShade),
                LowPolyPalette.BlackMat, skin, hair, Dress.Stocker);
        }

        /// <summary>The guard's uniform navy — a real uniform built from palette
        /// materials, not a property-block tint.</summary>
        public static readonly Color GuardNavy = new Color(0.13f, 0.18f, 0.38f);

        /// <summary>The MANAGER: cream waistcoat torso, candy-red lapels, gold
        /// apron panel with brass buttons, burgundy tie, and his ledger as real
        /// geometry — "the boss with the book", distinct from floor staff.</summary>
        public static GameObject BuildManager(int variant)
        {
            variant = ((variant % 3) + 3) % 3;
            var skin = LowPolyPalette.Mat(Skins[variant % Skins.Length]);
            var hair = LowPolyPalette.Mat(Hairs[(variant + 1) % Hairs.Length]);
            var root = BuildFigure("ManagerV" + variant, variant,
                LowPolyPalette.CreamMat, LowPolyPalette.Mat(StaffRedShade),
                LowPolyPalette.BlackMat, skin, hair, Dress.Manager);
            var fig = root.GetComponent<LowPolyFigure>();
            // Gold apron panel — the manager's gold, where staff wear cream/walnut.
            LowPolyKit.RoundedBoxPart(fig.body, "GoldApron", LowPolyPalette.GoldMat,
                new Vector3(0f, 0.80f, 0.105f), new Vector3(0.27f, 0.48f, 0.06f), new Vector3(-3f, 0f, 0f));
            foreach (float sx in new[] { -1f, 1f })
                LowPolyKit.RoundedBoxPart(fig.body, "ManagerLapel", LowPolyPalette.Mat(StaffRed),
                    new Vector3(sx * 0.105f, 0.99f, 0.095f), new Vector3(0.085f, 0.28f, 0.045f),
                    new Vector3(-6f, sx * 14f, sx * 16f));
            LowPolyKit.TubePart(fig.body, "ManagerTie", LowPolyPalette.Mat(new Color(0.369f, 0.071f, 0.125f)),
                new Vector3(0f, 0.95f, 0.132f), 0.024f, 0.009f, 0.23f, 10, new Vector3(-4f, 0f, 0f));
            // The ledger: walnut-maroon board + cream page + brass clasp.
            LowPolyKit.RoundedBoxPart(fig.body, "Ledger", LowPolyPalette.MaroonMat,
                new Vector3(0.19f, 0.90f, 0.17f), new Vector3(0.26f, 0.35f, 0.04f));
            LowPolyKit.RoundedBoxPart(fig.body, "LedgerPage", LowPolyPalette.CreamMat,
                new Vector3(0.19f, 0.90f, 0.195f), new Vector3(0.21f, 0.30f, 0.022f));
            LowPolyKit.EllipsoidPart(fig.body, "LedgerClasp", LowPolyPalette.GoldMat,
                new Vector3(0.31f, 0.90f, 0.195f), new Vector3(0.03f, 0.06f, 0.026f));
            return root;
        }

        /// <summary>The GUARD: navy tunic with brass buttons and belt, peaked cap
        /// (lathe crown + rounded brim), gold chest badge, shoulder boards.
        /// Trousers/long-hair family only, so the cap never doubles a flat cap.</summary>
        public static GameObject BuildGuard(int variant)
        {
            variant = ((variant % 2) + 2) % 2;
            var skin = LowPolyPalette.Mat(Skins[variant % Skins.Length]);
            var hair = LowPolyPalette.Mat(Hairs[variant % Hairs.Length]);
            var navy = LowPolyPalette.Mat(GuardNavy);
            var navyShade = LowPolyPalette.ShadeMat(GuardNavy);
            var root = BuildFigure("GuardV" + variant, variant, navy, navyShade,
                LowPolyPalette.BlackMat, skin, hair, Dress.Guard);
            var fig = root.GetComponent<LowPolyFigure>();
            var crown = new[]
            {
                new Vector2(0.001f, 0.072f), new Vector2(0.092f, 0.070f),
                new Vector2(0.146f, 0.046f), new Vector2(0.158f, 0.008f),
                new Vector2(0.154f, -0.025f), new Vector2(0.001f, -0.025f),
            };
            LowPolyKit.LathePart(fig.head, "GuardCap", navy, new Vector3(0f, 0.238f, 0f), crown, 18);
            LowPolyKit.EllipsoidPart(fig.head, "GuardCapBrim", navyShade, new Vector3(0f, 0.216f, 0.138f),
                new Vector3(0.21f, 0.028f, 0.145f));
            LowPolyKit.EllipsoidPart(fig.head, "GuardCapBadge", LowPolyPalette.GoldMat,
                new Vector3(0f, 0.268f, 0.146f), new Vector3(0.038f, 0.038f, 0.018f));
            LowPolyKit.RoundedBoxPart(fig.body, "GuardBadge", LowPolyPalette.GoldMat,
                new Vector3(0.09f, 0.98f, 0.108f), new Vector3(0.072f, 0.09f, 0.026f));
            for (int i = 0; i < 3; i++)
                LowPolyKit.EllipsoidPart(fig.body, "GuardButton", LowPolyPalette.GoldMat,
                    new Vector3(0f, 1.01f - i * 0.11f, 0.118f), new Vector3(0.028f, 0.028f, 0.018f));
            LowPolyKit.TorusPart(fig.body, "GuardBelt", LowPolyPalette.BlackMat, new Vector3(0f, 0.69f, 0f),
                0.152f, 0.024f, new Vector3(1f, 0.70f, 1f), new Vector3(90f, 0f, 0f));
            LowPolyKit.RoundedBoxPart(fig.body, "GuardBuckle", LowPolyPalette.GoldMat,
                new Vector3(0f, 0.69f, 0.108f), new Vector3(0.06f, 0.048f, 0.022f));
            foreach (float sx in new[] { -1f, 1f })
                LowPolyKit.EllipsoidPart(fig.body, "GuardShoulderBoard", navyShade,
                    new Vector3(sx * 0.195f, 1.105f, 0f), new Vector3(0.14f, 0.035f, 0.16f));
            return root;
        }

        /// <summary>The JANITOR (Phase 3): teal overalls top, cream apron
        /// panel, teal cap with gold badge, brass name badge. Mop + bucket
        /// ride as view props so the mop can swing while he cleans.</summary>
        public static readonly Color JanitorTeal = new Color(0.08f, 0.48f, 0.44f);
        public static GameObject BuildJanitor(int variant, int palette)
        {
            variant = ((variant % 2) + 2) % 2; // trousers family: cap never doubles a flat cap
            var skin = LowPolyPalette.Mat(Skins[Mathf.Abs(palette >> 2) % Skins.Length]);
            var hair = LowPolyPalette.Mat(Hairs[Mathf.Abs(palette >> 3) % Hairs.Length]);
            var teal = LowPolyPalette.Mat(JanitorTeal);
            var root = BuildFigure("JanitorV" + variant, variant,
                teal, LowPolyPalette.ShadeMat(JanitorTeal),
                LowPolyPalette.Mat(new Color(0.16f, 0.20f, 0.38f)), skin, hair, Dress.Janitor);
            var fig = root.GetComponent<LowPolyFigure>();
            // Cream apron panel + pocket (the cleaner's uniform front).
            LowPolyKit.RoundedBoxPart(fig.body, "JanitorApron", LowPolyPalette.CreamMat,
                new Vector3(0f, 0.78f, 0.105f), new Vector3(0.28f, 0.52f, 0.06f), new Vector3(-3f, 0f, 0f));
            LowPolyKit.RoundedBoxPart(fig.body, "JanitorPocket", teal,
                new Vector3(0.07f, 0.66f, 0.14f), new Vector3(0.11f, 0.12f, 0.03f));
            LowPolyKit.EllipsoidPart(fig.body, "JanitorBadge", LowPolyPalette.GoldMat,
                new Vector3(-0.09f, 1.00f, 0.11f), new Vector3(0.06f, 0.075f, 0.024f));
            // Teal cap: lathe crown + brim + gold badge.
            var crown = new[]
            {
                new Vector2(0.001f, 0.072f), new Vector2(0.092f, 0.070f),
                new Vector2(0.146f, 0.046f), new Vector2(0.158f, 0.008f),
                new Vector2(0.154f, -0.025f), new Vector2(0.001f, -0.025f),
            };
            LowPolyKit.LathePart(fig.head, "JanitorCap", teal, new Vector3(0f, 0.238f, 0f), crown, 18);
            LowPolyKit.EllipsoidPart(fig.head, "JanitorCapBrim", LowPolyPalette.ShadeMat(JanitorTeal),
                new Vector3(0f, 0.216f, 0.138f), new Vector3(0.21f, 0.028f, 0.145f));
            LowPolyKit.EllipsoidPart(fig.head, "JanitorCapBadge", LowPolyPalette.GoldMat,
                new Vector3(0f, 0.268f, 0.146f), new Vector3(0.038f, 0.038f, 0.018f));
            return root;
        }

        enum Dress { None, Cashier, Stocker, Manager, Guard, Janitor }

        static GameObject BuildFigure(string name, int variant, Material top, Material topShade,
            Material bottom, Material skin, Material hair, Dress dress)
        {
            float bulk = variant == 2 ? 1.10f : variant == 1 ? 1.0f : 0.94f; // gentle body-width differences
            var root = new GameObject(name);
            var body = new GameObject("Body");
            body.transform.SetParent(root.transform, false);
            var bt = body.transform;
            var shoeMat = LowPolyPalette.Mat(new Color(0.20f, 0.12f, 0.08f)); // warm walnut

            // ---- lower body: hip line 0.70, knee 0.385, sole 0 ----
            Transform legL, legR; Transform kneeL, kneeR;
            if (variant == 1)
            {
                // Skirt: soft lathe flare ending above the knee; skin legs below.
                var skirt = new[]
                {
                    new Vector2(0.140f, 0.14f), new Vector2(0.172f, 0.06f),
                    new Vector2(0.222f, -0.04f), new Vector2(0.268f, -0.14f),
                    new Vector2(0.282f, -0.20f), new Vector2(0.264f, -0.22f),
                    new Vector2(0.22f, -0.19f),
                };
                LowPolyKit.LathePart(bt, "Skirt", bottom, new Vector3(0f, 0.66f, 0f), skirt, 18, 0.82f);
                legL = LowPolyKit.MakeLeg(bt, "LegL", -0.082f, 0.70f, skin, skin, shoeMat, out kneeL, 0.068f, 0.052f);
                legR = LowPolyKit.MakeLeg(bt, "LegR", 0.082f, 0.70f, skin, skin, shoeMat, out kneeR, 0.068f, 0.052f);
            }
            else if (variant == 2)
            {
                // Shorts: bottom-colour thighs, skin shins.
                legL = LowPolyKit.MakeLeg(bt, "LegL", -0.098f, 0.70f, bottom, skin, shoeMat, out kneeL, 0.086f, 0.056f);
                legR = LowPolyKit.MakeLeg(bt, "LegR", 0.098f, 0.70f, bottom, skin, shoeMat, out kneeR, 0.086f, 0.056f);
            }
            else
            {
                legL = LowPolyKit.MakeLeg(bt, "LegL", -0.086f, 0.70f, bottom, bottom, shoeMat, out kneeL);
                legR = LowPolyKit.MakeLeg(bt, "LegR", 0.086f, 0.70f, bottom, bottom, shoeMat, out kneeR);
            }

            // ---- torso: origin 0.63, shoulder slope ~1.09, neck top ~1.20 ----
            LowPolyKit.LathePart(bt, "Torso", top, new Vector3(0f, 0.63f, 0f),
                LowPolyKit.TorsoProfile, 18, 0.68f, new Vector3(1.0f * bulk, 0.92f, 0.96f * bulk));
            LowPolyKit.TorusPart(bt, "Collar", topShade, new Vector3(0f, 1.115f, 0.004f), 0.070f, 0.022f,
                new Vector3(1f, 0.82f, 1f), new Vector3(90f, 0f, 0f));
            if (dress == Dress.None)
            {
                for (int i = 0; i < 3; i++)
                    LowPolyKit.EllipsoidPart(bt, "Button", LowPolyPalette.CreamMat,
                        new Vector3(0f, 0.89f - i * 0.10f, 0.106f), new Vector3(0.024f, 0.024f, 0.016f));
                LowPolyKit.RoundedBoxPart(bt, "Pocket", topShade, new Vector3(-0.088f * bulk, 0.96f, 0.090f),
                    new Vector3(0.072f, 0.082f, 0.032f), new Vector3(0f, -12f, 0f));
                if (variant != 1)
                {
                    LowPolyKit.TorusPart(bt, "Belt", LowPolyPalette.Mat(LowPolyPalette.Wood),
                        new Vector3(0f, 0.685f, 0f), 0.152f * bulk, 0.022f,
                        new Vector3(1f, 0.70f, 1f), new Vector3(90f, 0f, 0f));
                    LowPolyKit.RoundedBoxPart(bt, "BeltBuckle", LowPolyPalette.GoldMat,
                        new Vector3(0f, 0.685f, 0.106f), new Vector3(0.055f, 0.042f, 0.022f));
                }
            }
            if (dress == Dress.Cashier || dress == Dress.Stocker)
            {
                bool cashier = dress == Dress.Cashier;
                var apronMat = cashier ? LowPolyPalette.Mat(BaronModel.CreamDeco)
                                       : LowPolyPalette.Mat(LowPolyPalette.Wood);
                LowPolyKit.RoundedBoxPart(bt, "Apron", apronMat, new Vector3(0f, 0.79f, 0.104f),
                    new Vector3(0.26f * bulk, 0.48f, 0.06f), new Vector3(-3f, 0f, 0f));
                LowPolyKit.RoundedBoxPart(bt, "ApronPocket",
                    cashier ? LowPolyPalette.Mat(LowPolyPalette.CreamShade) : LowPolyPalette.Mat(LowPolyPalette.WoodLight),
                    new Vector3(0.068f * bulk, 0.67f, 0.132f), new Vector3(0.10f, 0.10f, 0.026f));
                LowPolyKit.TorusPart(bt, "ApronStrap", LowPolyPalette.Mat(new Color(0.369f, 0.071f, 0.125f)),
                    new Vector3(0f, 0.99f, 0f), 0.152f * bulk, 0.018f,
                    new Vector3(1f, 0.70f, 1f), new Vector3(90f, 0f, 0f));
                LowPolyKit.EllipsoidPart(bt, "NameBadge", LowPolyPalette.GoldMat,
                    new Vector3(-0.085f * bulk, 1.01f, 0.110f), new Vector3(0.06f, 0.04f, 0.02f));
                if (cashier)
                    LowPolyKit.TorusPart(bt, "Neckerchief", LowPolyPalette.Mat(new Color(0.369f, 0.071f, 0.125f)),
                        new Vector3(0f, 1.10f, 0.008f), 0.075f, 0.026f,
                        new Vector3(1f, 0.85f, 1f), new Vector3(90f, 0f, 0f));
            }

            // ---- arms: shoulders at ±0.185, fingertips to mid-thigh ----
            var foreMat = dress == Dress.Stocker ? skin : topShade;
            float shoulderX = 0.185f * bulk;
            var armL = LowPolyKit.MakeArm(bt, "ArmL", -1f, new Vector3(-shoulderX, 1.10f, 0f),
                topShade, foreMat, top, skin, "Hand", out var elbowL, 0.048f);
            var armR = LowPolyKit.MakeArm(bt, "ArmR", 1f, new Vector3(shoulderX, 1.10f, 0f),
                topShade, foreMat, top, skin, "Hand", out var elbowR, 0.048f);

            // ---- head: pivot 1.21, centre 1.36, top ~1.50 ----
            var headPivot = new GameObject("Head");
            headPivot.transform.SetParent(bt, false);
            headPivot.transform.localPosition = new Vector3(0f, 1.17f, 0f);
            var ht = headPivot.transform;
            // Smooth ellipsoid skull (the lathe jaw inflection shaded as a
            // dark grin band across the cheeks — frame QA).
            LowPolyKit.EllipsoidPart(ht, "HeadMesh", skin, new Vector3(0f, 0.15f, 0f),
                new Vector3(0.224f, 0.27f, 0.218f), default, hi: true);
            LowPolyKit.TubePart(ht, "Neck", skin, new Vector3(0f, -0.01f, 0f), 0.042f, 0.048f, 0.10f, 12);
            var face = new GameObject("Face");
            face.transform.SetParent(ht, false);
            face.transform.localPosition = new Vector3(0f, 0.15f, 0f);
            var cheek = LowPolyPalette.Mat(new Color(0.95f, 0.66f, 0.55f));
            LowPolyKit.FaceParts(face.transform, skin, hair, cheek);
            switch (variant)
            {
                case 0: // bob: smooth rounded mass to jaw length, face clear
                    LowPolyKit.EllipsoidPart(ht, "HairBob", hair, new Vector3(0f, 0.195f, -0.085f),
                        new Vector3(0.248f, 0.28f, 0.21f), default, hi: true);
                    foreach (float sx in new[] { -1f, 1f })
                        LowPolyKit.CapsulePart(ht, "HairSide", hair, new Vector3(sx * 0.118f, 0.06f, -0.055f),
                            0.036f, 0.20f, new Vector3(0f, 0f, sx * 4f), 10);
                    LowPolyKit.CapsulePart(ht, "HairFringe", hair, new Vector3(0f, 0.262f, 0.068f),
                        0.034f, 0.17f, new Vector3(0f, 0f, 90f), 10);
                    break;
                case 1: // long hair: cap + fall down the back + side locks
                    LowPolyKit.EllipsoidPart(ht, "HairCap", hair, new Vector3(0f, 0.205f, -0.085f),
                        new Vector3(0.244f, 0.26f, 0.205f), default, hi: true);
                    LowPolyKit.RoundedBoxPart(ht, "HairFall", hair, new Vector3(0f, -0.10f, -0.135f),
                        new Vector3(0.225f, 0.44f, 0.075f), new Vector3(4f, 0f, 0f));
                    foreach (float sx in new[] { -1f, 1f })
                        LowPolyKit.CapsulePart(ht, "HairSide", hair, new Vector3(sx * 0.116f, 0.0f, -0.050f),
                            0.034f, 0.29f, new Vector3(0f, 0f, sx * 3f), 10);
                    LowPolyKit.CapsulePart(ht, "HairFringe", hair, new Vector3(0f, 0.266f, 0.066f),
                        0.032f, 0.16f, new Vector3(0f, 0f, 90f), 10);
                    break;
                default: // flat cap over short back hair
                    LowPolyKit.EllipsoidPart(ht, "HairBack", hair, new Vector3(0f, 0.165f, -0.085f),
                        new Vector3(0.222f, 0.21f, 0.17f), default, hi: true);
                    var capMat = dress == Dress.Stocker ? LowPolyPalette.Mat(new Color(0.369f, 0.071f, 0.125f)) : top;
                    LowPolyKit.EllipsoidPart(ht, "CapTop", capMat, new Vector3(0f, 0.252f, -0.010f),
                        new Vector3(0.25f, 0.11f, 0.26f), new Vector3(-4f, 0f, 0f), hi: true);
                    LowPolyKit.EllipsoidPart(ht, "CapBrim", topShade, new Vector3(0f, 0.228f, 0.130f),
                        new Vector3(0.20f, 0.028f, 0.135f));
                    LowPolyKit.EllipsoidPart(ht, "CapButton", topShade, new Vector3(0f, 0.308f, -0.010f),
                        new Vector3(0.038f, 0.026f, 0.038f));
                    break;
            }
            if (dress == Dress.Stocker && variant != 2)
            {
                LowPolyKit.EllipsoidPart(ht, "CapTop", LowPolyPalette.Mat(new Color(0.369f, 0.071f, 0.125f)),
                    new Vector3(0f, 0.278f, -0.010f), new Vector3(0.285f, 0.14f, 0.295f), new Vector3(-4f, 0f, 0f), hi: true);
                LowPolyKit.EllipsoidPart(ht, "CapBrim", LowPolyPalette.Mat(new Color(0.28f, 0.05f, 0.09f)),
                    new Vector3(0f, 0.248f, 0.140f), new Vector3(0.21f, 0.028f, 0.135f));
            }

            var fig = root.AddComponent<LowPolyFigure>();
            fig.body = bt; fig.head = headPivot.transform;
            fig.armL = armL; fig.armR = armR;
            fig.elbowL = elbowL; fig.elbowR = elbowR;
            fig.legL = legL; fig.legR = legR;
            fig.kneeL = kneeL; fig.kneeR = kneeR;
            fig.torsoFrontZ = 0.11f;
            fig.CaptureBases(); // arms wired AFTER AddComponent/Awake — record shoulders now (2.8.1)
            return root;
        }
    }
}
