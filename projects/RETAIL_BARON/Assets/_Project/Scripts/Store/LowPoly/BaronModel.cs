using UnityEngine;

namespace RetailBaron.Store.LowPoly
{
    /// <summary>The Baron's four approved outfit variants (BARON_CHARACTER.md master
    /// sheet, 2026-12-18). Each is REAL model work in BaronModel — different hat,
    /// torso dressing and props — never a tint wash.</summary>
    public enum BaronOutfit { Classic = 0, Shopkeeper = 1, Ceremonial = 2, WinterMarket = 3 }

    /// <summary>
    /// The Baron, friendly redesign after Mark's 2.8.1 verdict ("those faces
    /// are freaky… kids will hate it"): ~5.9 heads tall (head-top 1.58 m,
    /// head 0.27), soft warm face like his icon art, arms to mid-thigh,
    /// balanced shoulders. Candy-apple red
    /// tailcoat (hero colour) with burgundy shadow trim, brass/gold deco trim,
    /// cream waistcoat, burgundy tie with a gold pin, white gloves, walnut-black
    /// trousers and shoes. Identity at a glance: tall top hat with crowned-cart
    /// band, swept moustache, gold monocle on a chain. Head-top 1.58 m (hat
    /// above) — slightly taller than shoppers; same origin/footprint as before.
    ///
    /// AGES (same face/outfit, NO cane): Young slim dark hair; Middle broader,
    /// grey temples, moustache greying at the ends; Elder rounder body AND face,
    /// silver hair/moustache/brows, a touch shorter, slight stoop.
    /// OUTFITS: Classic top hat + tailcoat. Shopkeeper BOWLER + cream apron with
    /// crowned-cart badge, price tag, rolled white sleeves. Ceremonial gold
    /// epaulettes, diagonal sash, medals, waist braid, sunburst badge. Winter
    /// Market fur hat band/collar/cuffs, scarf, earmuffs, cocoa mug.
    /// Arms/legs are two-segment pivots driven by LowPolyFigure. ~4k tris.
    /// </summary>
    public static class BaronModel
    {
        public const float HeightToHeadTop = 1.58f;
        public const int AgeCount = 3;
        public const int OutfitCount = 4;

        // Baron Deco hero palette (brighter than the old maroon; burgundy is
        // now only the shadow/trim tone). Local constants until the central
        // LowPolyPalette pass lands — materials still come from its cache.
        public static readonly Color CandyRed = new Color(0.757f, 0.153f, 0.176f);   // #C1272D
        public static readonly Color CandyShade = new Color(0.557f, 0.106f, 0.133f); // sleeve/shadow red
        public static readonly Color Burgundy = new Color(0.369f, 0.071f, 0.125f);   // #5E1220 trim
        public static readonly Color Brass = new Color(0.788f, 0.592f, 0.247f);      // #C9973F
        public static readonly Color CreamDeco = new Color(0.953f, 0.898f, 0.784f);  // #F3E5C8

        /// <summary>Legacy entry point (2.7): shopkeeper bool maps to the outfit enum.</summary>
        public static GameObject Build(int age, bool shopkeeper = false)
            => Build(age, shopkeeper ? BaronOutfit.Shopkeeper : BaronOutfit.Classic);

        public static GameObject Build(int age, BaronOutfit outfit)
        {
            age = Mathf.Clamp(age, 0, 2);
            float bulk = age == 0 ? 1f : age == 1 ? 1.08f : 1.16f;   // rounder with age
            float stature = age == 2 ? 0.97f : 1f;                     // elder a touch shorter
            Color hairCol = age == 2 ? LowPolyPalette.Silver : LowPolyPalette.HairDark;
            var hairMat = LowPolyPalette.Mat(hairCol);
            var skinMat = LowPolyPalette.Mat(LowPolyPalette.SkinLight);
            var cheekMat = LowPolyPalette.Mat(new Color(0.95f, 0.66f, 0.55f));
            string ageName = age == 0 ? "Young" : age == 1 ? "Middle" : "Elder";

            var root = new GameObject("Baron" + ageName + "_" + outfit);
            root.transform.localScale = Vector3.one * stature;
            var body = new GameObject("Body");
            body.transform.SetParent(root.transform, false);
            var bt = body.transform;

            var candy = LowPolyPalette.Mat(CandyRed);
            var candyShade = LowPolyPalette.Mat(CandyShade);
            var burgundy = LowPolyPalette.Mat(Burgundy);
            var gold = LowPolyPalette.GoldMat;
            var brass = LowPolyPalette.Mat(Brass);
            var cream = LowPolyPalette.Mat(CreamDeco);
            var creamFur = LowPolyPalette.Mat(LowPolyPalette.CreamShade);
            var trouser = LowPolyPalette.Mat(new Color(0.13f, 0.11f, 0.13f));
            var shoe = LowPolyPalette.Mat(new Color(0.16f, 0.09f, 0.06f)); // warm walnut-black

            // ---- legs: hip pivots, tapered trousers, knee bend, rounded shoes ----
            Transform legL = LowPolyKit.MakeLeg(bt, "LegL", -0.090f * bulk, 0.72f, trouser, trouser, shoe, out var kneeL);
            Transform legR = LowPolyKit.MakeLeg(bt, "LegR", 0.090f * bulk, 0.72f, trouser, trouser, shoe, out var kneeR);

            // ---- tailcoat torso: lathe with chest/waist shaping, layered front ----
            float torsoW = 0.35f * bulk;
            LowPolyKit.LathePart(bt, "Torso", candy, new Vector3(0f, 0.65f, 0f),
                LowPolyKit.TorsoProfile, 18, 0.68f, new Vector3(1.02f * bulk, 0.95f, 1.0f * bulk));
            // cream waistcoat front, softly pillow-shaped, tucked into the coat
            LowPolyKit.RoundedBoxPart(bt, "Waistcoat", cream, new Vector3(0f, 0.92f, 0.092f),
                new Vector3(0.15f * bulk, 0.40f, 0.080f), new Vector3(-4f, 0f, 0f));
            // burgundy lapels angled over the waistcoat, gold piping on the edge
            foreach (float sx in new[] { -1f, 1f })
            {
                LowPolyKit.EllipsoidPart(bt, "Lapel", burgundy, new Vector3(sx * 0.108f * bulk, 1.02f, 0.100f),
                    new Vector3(0.090f, 0.30f, 0.048f), new Vector3(-6f, sx * 14f, sx * 16f));
                LowPolyKit.CapsulePart(bt, "LapelPiping", gold, new Vector3(sx * 0.074f * bulk, 1.01f, 0.130f),
                    0.007f, 0.28f, new Vector3(0f, 0f, sx * 14f), 6);
            }
            // burgundy tie (deeper value than the coat) + knot + gold pin
            LowPolyKit.TubePart(bt, "Tie", burgundy, new Vector3(0f, 0.95f, 0.138f),
                0.026f, 0.009f, 0.26f, 10, new Vector3(-4f, 0f, 0f));
            LowPolyKit.EllipsoidPart(bt, "TieKnot", burgundy, new Vector3(0f, 1.10f, 0.128f),
                new Vector3(0.054f, 0.062f, 0.040f));
            LowPolyKit.EllipsoidPart(bt, "TiePin", gold, new Vector3(0f, 0.99f, 0.156f),
                new Vector3(0.026f, 0.026f, 0.016f));
            // shirt collar ring + brass waistcoat buttons
            LowPolyKit.TorusPart(bt, "Collar", cream, new Vector3(0f, 1.165f, 0.004f), 0.074f, 0.024f,
                new Vector3(1f, 0.82f, 1f), new Vector3(90f, 0f, 0f));
            for (int i = 0; i < 3; i++)
                LowPolyKit.EllipsoidPart(bt, "GoldButton", brass,
                    new Vector3(0.054f * bulk, 0.86f - i * 0.10f, 0.128f), new Vector3(0.030f, 0.030f, 0.018f));
            // coat tails: two tapered panels hanging BEHIND, gold edge piping
            foreach (float sx in new[] { -1f, 1f })
            {
                LowPolyKit.EllipsoidPart(bt, "CoatTail", candyShade, new Vector3(sx * 0.090f * bulk, 0.50f, -0.122f),
                    new Vector3(0.158f * bulk, 0.42f, 0.048f), new Vector3(9f, 0f, sx * -5f));
            }
            // crowned-cart chest badge (gold, on his left chest)
            LowPolyKit.CrownedCart(bt, "ChestBadge", new Vector3(-0.118f * bulk, 1.04f, 0.112f), 0.30f, gold);

            // ---- arms: two-segment, shade-red sleeves so they read against the
            // coat, cream cuffs, white gloves with fingers ----
            bool rolled = outfit == BaronOutfit.Shopkeeper;
            var foreMat = rolled ? skinMat : candyShade;
            var cuffMat = rolled ? LowPolyPalette.WhiteMat : cream;
            float shoulderX = 0.195f * bulk;
            Transform armL = LowPolyKit.MakeArm(bt, "ArmL", -1f, new Vector3(-shoulderX, 1.14f, 0f),
                candyShade, foreMat, cuffMat, LowPolyPalette.WhiteMat, "Glove", out var elbowL, 0.050f);
            Transform armR = LowPolyKit.MakeArm(bt, "ArmR", 1f, new Vector3(shoulderX, 1.14f, 0f),
                candyShade, foreMat, cuffMat, LowPolyPalette.WhiteMat, "Glove", out var elbowR, 0.050f);

            // ---- head pivot: lathe skull, full face, moustache, monocle, hat ----
            var headPivot = new GameObject("Head");
            headPivot.transform.SetParent(bt, false);
            headPivot.transform.localPosition = new Vector3(0f, 1.22f, 0f);
            var ht = headPivot.transform;
            float headW = age == 0 ? 1f : age == 1 ? 1.03f : 1.07f; // elder face a touch rounder
            LowPolyKit.EllipsoidPart(ht, "HeadMesh", skinMat, new Vector3(0f, 0.17f, 0f),
                new Vector3(0.224f * headW, 0.27f, 0.218f), default, hi: true);
            // neck + a face group at head centre so features sit on the lathe surface
            LowPolyKit.TubePart(ht, "Neck", skinMat, new Vector3(0f, -0.005f, 0f), 0.044f, 0.050f, 0.10f, 12);
            var face = new GameObject("Face");
            face.transform.SetParent(ht, false);
            face.transform.localPosition = new Vector3(0f, 0.17f, 0f);
            face.transform.localScale = new Vector3(headW, 1f, 1f);
            LowPolyKit.FaceParts(face.transform, skinMat, hairMat, cheekMat, smile: false);
            var ft = face.transform;
            // The swept moustache: two tapered halves, thick at the centre,
            // tips swept up; smile arc peeking beneath. Middle age greys at
            // the ends first (silver tips over the dark bar).
            var endMat = age == 1 ? LowPolyPalette.Mat(LowPolyPalette.HairGrey) : hairMat;
            LowPolyKit.EllipsoidPart(ft, "MoustacheCentre", hairMat, new Vector3(0f, -0.050f, 0.108f),
                new Vector3(0.054f, 0.032f, 0.030f));
            foreach (float sx in new[] { -1f, 1f })
            {
                LowPolyKit.TubePart(ft, "Moustache", hairMat, new Vector3(sx * 0.050f, -0.048f, 0.104f),
                    0.009f, 0.021f, 0.095f, 10, new Vector3(0f, sx * -16f, sx * -74f));
                LowPolyKit.EllipsoidPart(ft, "MoustacheEnd", endMat, new Vector3(sx * 0.100f, -0.028f, 0.086f),
                    new Vector3(0.036f, 0.030f, 0.029f), new Vector3(0f, 0f, sx * -30f));
            }
            LowPolyKit.ArcPart(ft, "Smile", LowPolyPalette.Mat(new Color(0.62f, 0.36f, 0.30f)),
                new Vector3(0f, -0.062f, 0.104f), 0.026f, 0.005f, 215f, 325f, new Vector3(-10f, 0f, 0f));
            // Gold monocle over his right eye: ring, glass lens, chain of beads
            // dropping to the waistcoat, temple arm to the ear.
            LowPolyKit.TorusPart(ft, "Monocle", gold, new Vector3(0.042f, 0.028f, 0.122f), 0.034f, 0.0055f);
            LowPolyKit.EllipsoidPart(ft, "MonocleLens", LowPolyPalette.GlassMat, new Vector3(0.042f, 0.028f, 0.120f),
                new Vector3(0.060f, 0.060f, 0.010f));
            LowPolyKit.CapsulePart(ft, "MonocleArm", gold, new Vector3(0.084f, 0.036f, 0.060f),
                0.004f, 0.105f, new Vector3(84f, 0f, 0f), 6);
            LowPolyKit.ArcPart(ft, "MonocleChain", gold, new Vector3(0.092f, -0.048f, 0.096f),
                0.070f, 0.005f, 150f, 285f, new Vector3(0f, -18f, 0f));
            // hair at the sides/back under the brim (silvers with age);
            // middle age gets grey temple panels
            LowPolyKit.EllipsoidPart(ht, "HairBack", hairMat, new Vector3(0f, 0.20f, -0.085f),
                new Vector3(0.234f * headW, 0.235f, 0.175f), default, hi: true);
            if (age == 1)
                foreach (float sx in new[] { -1f, 1f })
                    LowPolyKit.EllipsoidPart(ht, "TempleGrey", LowPolyPalette.Mat(LowPolyPalette.HairGrey),
                        new Vector3(sx * 0.108f * headW, 0.155f, 0.012f), new Vector3(0.038f, 0.14f, 0.16f));

            // ---- hats + outfit dressing ----
            if (outfit == BaronOutfit.Shopkeeper)
            {
                // BOWLER: lathe dome + rounded brim + gold band. Burgundy
                // brim / candy crown (2.8.1 QA: a black hat is a black disc
                // from the game camera and hides the body under it).
                LatheHat(ht, "Bowler", burgundy, candy, 0.175f, 0.125f, 0.12f);
                LowPolyKit.TubePart(ht, "BowlerBand", gold, new Vector3(0f, 0.302f, 0f), 0.126f, 0.131f, 0.042f, 18);
                // Cream apron over the coat front: bib + skirt panel + pocket +
                // waist strap, crowned-cart badge ON the apron, paper price tag.
                LowPolyKit.RoundedBoxPart(bt, "Apron", cream, new Vector3(0f, 0.80f, 0.114f),
                    new Vector3(0.28f * bulk, 0.52f, 0.06f), new Vector3(-3f, 0f, 0f));
                LowPolyKit.RoundedBoxPart(bt, "ApronPocket", LowPolyPalette.Mat(LowPolyPalette.CreamShade),
                    new Vector3(0.072f * bulk, 0.67f, 0.142f), new Vector3(0.11f, 0.11f, 0.026f));
                LowPolyKit.TorusPart(bt, "ApronStrap", LowPolyPalette.Mat(LowPolyPalette.Wood),
                    new Vector3(0f, 1.00f, 0f), 0.158f * bulk, 0.019f,
                    new Vector3(1f, 0.70f, 1f), new Vector3(90f, 0f, 0f));
                LowPolyKit.CrownedCart(bt, "ApronBadge", new Vector3(0f, 0.87f, 0.150f), 0.55f, gold);
                LowPolyKit.RoundedBoxPart(bt, "PriceTag", LowPolyPalette.WhiteMat,
                    new Vector3(-0.11f * bulk, 0.97f, 0.146f), new Vector3(0.06f, 0.078f, 0.016f), new Vector3(0f, 0f, 12f));
            }
            else
            {
                // TOP HAT: lathe brim with rounded edge + tapered crown + band +
                // crowned-cart badge. Winter swaps the gold band for cream fur.
                // 2.8.1 QA (frame rb281_08): the black 0.305 brim read as a
                // huge black disc from above, hiding shoulders/arms. Brim
                // -20% (0.244, inside the 0.295 shoulder line so arms show),
                // crown slimmed to match, burgundy brim + candy-apple crown
                // with the gold band between them.
                LatheHat(ht, "Hat", burgundy, candy, 0.185f, 0.128f, 0.27f);
                if (outfit == BaronOutfit.WinterMarket)
                {
                    LowPolyKit.TubePart(ht, "HatFurBand", creamFur, new Vector3(0f, 0.322f, 0f), 0.132f, 0.139f, 0.08f, 18);
                    foreach (float sx in new[] { -1f, 1f })
                        LowPolyKit.EllipsoidPart(ht, "Earmuff", creamFur,
                            new Vector3(sx * 0.122f * headW, 0.162f, 0f), new Vector3(0.048f, 0.125f, 0.125f));
                }
                else
                {
                    LowPolyKit.TubePart(ht, "HatBand", gold, new Vector3(0f, 0.320f, 0f), 0.129f, 0.136f, 0.07f, 18);
                    LowPolyKit.CrownedCart(ht, "HatBadge", new Vector3(0f, 0.320f, 0.140f), 0.28f, gold);
                }
            }

            if (outfit == BaronOutfit.Ceremonial)
            {
                // Gold epaulettes: flattened domes + fringe capsules on the shoulders.
                foreach (float sx in new[] { -1f, 1f })
                {
                    LowPolyKit.EllipsoidPart(bt, "Epaulette", gold,
                        new Vector3(sx * (torsoW / 2f + 0.040f), 1.165f, 0f), new Vector3(0.17f, 0.048f, 0.19f));
                    for (int i = 0; i < 3; i++)
                        LowPolyKit.CapsulePart(bt, "EpauletteFringe", brass,
                            new Vector3(sx * (torsoW / 2f + 0.110f), 1.12f, -0.06f + i * 0.06f),
                            0.011f, 0.085f, default, 6);
                }
                // Diagonal sash with a deco sunburst badge, waist braid, medals.
                LowPolyKit.RoundedBoxPart(bt, "Sash", gold, new Vector3(0f, 0.93f, 0.120f),
                    new Vector3(0.108f, 0.52f, 0.030f), new Vector3(0f, 0f, 38f));
                LowPolyKit.EllipsoidPart(bt, "Sunburst", brass, new Vector3(-0.090f * bulk, 1.03f, 0.142f),
                    new Vector3(0.075f, 0.075f, 0.030f));
                for (int i = 0; i < 5; i++)
                {
                    float a = Mathf.Deg2Rad * (30f + i * 30f);
                    LowPolyKit.CapsulePart(bt, "SunburstRay", gold,
                        new Vector3(-0.090f * bulk + Mathf.Cos(a) * 0.048f, 1.03f + Mathf.Sin(a) * 0.048f, 0.138f),
                        0.007f, 0.045f, new Vector3(0f, 0f, Mathf.Rad2Deg * a - 90f), 6);
                }
                LowPolyKit.TorusPart(bt, "WaistBraid", gold, new Vector3(0f, 0.70f, 0f), 0.160f * bulk, 0.021f,
                    new Vector3(1f, 0.70f, 1f), new Vector3(90f, 0f, 0f));
                for (int i = 0; i < 3; i++)
                    LowPolyKit.EllipsoidPart(bt, "Medal", i == 1 ? gold : brass,
                        new Vector3(0.086f * bulk + (i - 1) * 0.065f, 0.87f, 0.130f), new Vector3(0.048f, 0.048f, 0.020f));
            }

            if (outfit == BaronOutfit.WinterMarket)
            {
                // Fur collar ring + candy scarf with a fringed hanging tail.
                LowPolyKit.TorusPart(bt, "FurCollar", creamFur, new Vector3(0f, 1.175f, 0f), 0.115f, 0.048f,
                    new Vector3(1f, 0.85f, 1f), new Vector3(90f, 0f, 0f));
                LowPolyKit.TorusPart(bt, "Scarf", candy, new Vector3(0f, 1.14f, 0.008f), 0.098f, 0.037f,
                    new Vector3(1f, 0.85f, 1f), new Vector3(90f, 0f, 0f));
                LowPolyKit.RoundedBoxPart(bt, "ScarfTail", candy, new Vector3(-0.078f * bulk, 0.97f, 0.132f),
                    new Vector3(0.095f, 0.26f, 0.035f), new Vector3(0f, 0f, 6f));
                for (int i = 0; i < 3; i++)
                    LowPolyKit.CapsulePart(bt, "ScarfFringe", gold,
                        new Vector3(-0.108f * bulk + i * 0.030f, 0.825f, 0.135f), 0.007f, 0.05f, default, 6);
                // Fur cuffs ride the forearms (they move with the arms).
                foreach (var elbow in new[] { elbowL, elbowR })
                    LowPolyKit.TubePart(elbow, "FurCuff", creamFur, new Vector3(0f, -0.19f, 0f), 0.056f, 0.060f, 0.075f, 14);
                // Cocoa mug riding the LEFT glove: candy cup + cream top + ring handle.
                var mug = new GameObject("CocoaMug");
                mug.transform.SetParent(elbowL, false);
                mug.transform.localPosition = new Vector3(0f, -0.285f, 0.048f);
                LowPolyKit.TubePart(mug.transform, "MugCup", candy, Vector3.zero, 0.052f, 0.043f, 0.105f, 14);
                LowPolyKit.TubePart(mug.transform, "MugTop", cream, new Vector3(0f, 0.054f, 0f), 0.045f, 0.045f, 0.014f, 14);
                LowPolyKit.TorusPart(mug.transform, "MugHandle", candy, new Vector3(-0.058f, 0f, 0f), 0.032f, 0.010f);
            }

            // ---- carry box (hidden until the Carry pose; hands grip its corners) ----
            var carry = new GameObject("CarryBox");
            carry.transform.SetParent(bt, false);
            carry.transform.localPosition = new Vector3(0f, 0.85f, 0.28f);
            LowPolyKit.RoundedBoxPart(carry.transform, "BoxMesh", LowPolyPalette.Mat(LowPolyPalette.WoodLight),
                Vector3.zero, new Vector3(0.42f, 0.30f, 0.32f));
            LowPolyKit.RoundedBoxPart(carry.transform, "BoxTape", LowPolyPalette.Mat(LowPolyPalette.Wood),
                new Vector3(0f, 0.10f, 0f), new Vector3(0.44f, 0.05f, 0.34f));
            carry.SetActive(false);

            var fig = root.AddComponent<LowPolyFigure>();
            fig.body = bt;
            fig.head = headPivot.transform;
            fig.armL = armL; fig.armR = armR;
            fig.elbowL = elbowL; fig.elbowR = elbowR;
            fig.legL = legL; fig.legR = legR;
            fig.kneeL = kneeL; fig.kneeR = kneeR;
            fig.carryBox = carry.transform;
            fig.isBaron = true;
            fig.torsoFrontZ = 0.12f;
            fig.leanBaseDeg = age == 2 ? 2.5f : 0f; // elder's slight stoop
            fig.CaptureBases(); // arms wired AFTER AddComponent/Awake — record shoulders now (2.8.1)
            root.AddComponent<BaronMarker>(); // the single-Baron guarantee (puppet parity)
            return root;
        }

        /// <summary>Lathe hat: rounded-edge brim disc + tapered crown, sitting with
        /// the brim at head-local y≈0.275 (just above the brows). Names: prefix+"Brim"
        /// and prefix+"Crown" (HatBrim/HatCrown, BowlerBrim/BowlerCrown).</summary>
        static void LatheHat(Transform ht, string prefix, Material brimMat, Material crownMat, float brimR, float crownR, float crownH)
        {
            var brim = new[]
            {
                new Vector2(0.001f, 0.016f), new Vector2(crownR * 0.95f, 0.016f),
                new Vector2(brimR * 0.86f, 0.010f), new Vector2(brimR, -0.004f),
                new Vector2(brimR * 0.94f, -0.018f), new Vector2(crownR, -0.016f),
                new Vector2(0.001f, -0.016f),
            };
            LowPolyKit.LathePart(ht, prefix + "Brim", brimMat, new Vector3(0f, 0.275f, 0f), brim, 20);
            var crown = new[]
            {
                new Vector2(crownR, 0f), new Vector2(crownR * 0.97f, crownH * 0.45f),
                new Vector2(crownR * 0.93f, crownH * 0.82f), new Vector2(crownR * 0.82f, crownH * 0.96f),
                new Vector2(crownR * 0.45f, crownH), new Vector2(0.001f, crownH),
            };
            LowPolyKit.LathePart(ht, prefix + "Crown", crownMat, new Vector3(0f, 0.275f, 0f), crown, 18);
        }
    }
}
