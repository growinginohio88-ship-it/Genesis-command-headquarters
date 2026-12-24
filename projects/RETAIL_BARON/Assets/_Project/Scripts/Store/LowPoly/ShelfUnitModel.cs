using UnityEngine;
using RetailBaron.Simulation;

namespace RetailBaron.Store.LowPoly
{
    /// <summary>
    /// Style 1 (revamp 2.7, workstream 2) — the shelf unit and its products as TRUE
    /// low-poly 3D. The unit: 4 shelves, maroon frame, gold trim, cream boards,
    /// taller than the characters (1.78 m), with a gold crowned-cart end-cap on the
    /// right end (spec motif). Fridge / Freezer variants (working fixtures:
    /// they hold and sell chilled/frozen stock in sim) keep the frame and add
    /// two framed glass doors, a pale lit interior and a cold sign band — the
    /// 2.8 single flat glass pane read as a flat sheet (Mark, 2.8.1). The flat
    /// show-only decor freezer that stood in the starting store is removed
    /// outright (StoreView.BuildDressing); this is not a replacement for it.
    /// Products are individual low-poly blocks with
    /// DISTINCT silhouettes and label colours per kind (ProductKinds): cereal box,
    /// milk carton (gable top), bread loaf, can, produce crate, frozen box, bottle,
    /// generic box — every one reads at phone size. Each product's primary material
    /// is its own label colour from the shared library (never a shared wash).
    /// Budget: unit ~350 tris, products ≤ ~120 tris each (caps: 3k / 500).
    /// </summary>
    public static class ShelfUnitModel
    {
        public const float Width = 1.9f;
        public const float Height = 1.78f;
        /// <summary>Top-surface Y of the 4 boards (StoreView lays product units on these).</summary>
        public static readonly float[] BoardHeights = { 0.26f, 0.66f, 1.06f, 1.46f };
        public const float UsableWidth = 1.62f;
        public const float FrontZ = 0.10f;

        public static GameObject Build(FixtureKind kind)
        {
            bool chilled = kind == FixtureKind.Fridge || kind == FixtureKind.Freezer;
            var root = new GameObject(chilled ? "ShelfUnit_" + kind : "ShelfUnit");
            var t = root.transform;
            var maroon = LowPolyPalette.MaroonMat;
            var maroonDark = LowPolyPalette.MaroonDarkMat;
            var gold = LowPolyPalette.GoldMat;
            var cream = LowPolyPalette.CreamMat;

            // back panel + side posts (maroon frame)
            LowPolyKit.InsetBoxPart(t, "BackPanel", maroonDark, new Vector3(0f, Height / 2f, -0.24f), new Vector3(Width, Height, 0.07f), 0.06f);
            foreach (float sx in new[] { -1f, 1f })
            {
                LowPolyKit.InsetBoxPart(t, "Post", maroon, new Vector3(sx * (Width / 2f - 0.06f), Height / 2f, 0.16f), new Vector3(0.12f, Height, 0.12f), 0.2f);
                LowPolyKit.InsetBoxPart(t, "PostBack", maroon, new Vector3(sx * (Width / 2f - 0.06f), Height / 2f, -0.24f), new Vector3(0.12f, Height, 0.12f), 0.2f);
            }
            // plinth + header with gold trim
            LowPolyKit.BoxPart(t, "Plinth", maroonDark, new Vector3(0f, 0.07f, -0.04f), new Vector3(Width, 0.14f, 0.62f));
            LowPolyKit.InsetBoxPart(t, "Header", maroon, new Vector3(0f, Height - 0.09f, -0.04f), new Vector3(Width, 0.18f, 0.62f), 0.1f);
            LowPolyKit.BoxPart(t, "HeaderTrim", gold, new Vector3(0f, Height - 0.195f, 0.24f), new Vector3(Width, 0.045f, 0.04f));
            // 4 cream boards + gold front strips
            for (int i = 0; i < BoardHeights.Length; i++)
            {
                float y = BoardHeights[i];
                LowPolyKit.BoxPart(t, "Board" + i, cream, new Vector3(0f, y - 0.03f, -0.04f), new Vector3(Width - 0.10f, 0.06f, 0.58f));
                LowPolyKit.BoxPart(t, "BoardTrim" + i, gold, new Vector3(0f, y - 0.015f, 0.26f), new Vector3(Width - 0.10f, 0.035f, 0.03f));
            }
            // crowned-cart end-cap on the right end (spec motif on shelf end-caps)
            var cap = LowPolyKit.CrownedCart(t, "EndCapCart", new Vector3(Width / 2f + 0.045f, Height - 0.10f, -0.04f), 1.1f, gold);
            cap.transform.localRotation = Quaternion.Euler(0f, 90f, 0f);

            if (chilled)
            {
                bool freezer = kind == FixtureKind.Freezer;
                var steel = LowPolyPalette.Mat(LowPolyPalette.Steel);
                // pale blue-white interior back, SELF-LIT (2.8.1 QA: behind
                // glass in shadow it read dark grey and swallowed the
                // goods): emissive so the case glows like a real fridge and
                // the stock silhouettes against it.
                LowPolyKit.BoxPart(t, "ColdInterior",
                    LowPolyPalette.EmissiveMat(new Color(0.88f, 0.94f, 0.98f), new Color(0.50f, 0.62f, 0.70f)),
                    new Vector3(0f, Height / 2f - 0.02f, -0.195f), new Vector3(Width - 0.22f, Height - 0.32f, 0.02f));
                // two framed glass doors (frames + centre mullion give the front
                // real depth; the 2.8 single pane read flat)
                float doorW = (Width - 0.28f) / 2f, doorH = Height - 0.38f, doorY = Height / 2f - 0.06f;
                foreach (float sx in new[] { -1f, 1f })
                {
                    float cx = sx * (doorW / 2f + 0.035f);
                    var glass = LowPolyKit.BoxPart(t, "GlassDoor", LowPolyPalette.GlassMat,
                        new Vector3(cx, doorY, 0.255f), new Vector3(doorW, doorH, 0.02f));
                    var glassRenderer = glass.GetComponent<MeshRenderer>();
                    glassRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                    glassRenderer.receiveShadows = false; // a shadow on glass greys the whole case
                    foreach (float fy in new[] { -1f, 1f })
                        LowPolyKit.BoxPart(t, "DoorFrameH", steel, new Vector3(cx, doorY + fy * doorH / 2f, 0.265f), new Vector3(doorW + 0.05f, 0.055f, 0.035f));
                    foreach (float fx in new[] { -1f, 1f })
                        LowPolyKit.BoxPart(t, "DoorFrameV", steel, new Vector3(cx + fx * doorW / 2f, doorY, 0.265f), new Vector3(0.055f, doorH, 0.035f));
                    LowPolyKit.BoxPart(t, "DoorHandle", steel,
                        new Vector3(sx * 0.10f, 0.95f, 0.29f), new Vector3(0.04f, 0.42f, 0.035f));
                }
                LowPolyKit.BoxPart(t, "DoorMullion", maroon, new Vector3(0f, doorY, 0.265f), new Vector3(0.07f, doorH + 0.05f, 0.04f));
                // Interior light strip, genuinely bright (emissive >1) so
                // the case reads lit from across the store.
                LowPolyKit.BoxPart(t, "LightStrip",
                    LowPolyPalette.EmissiveMat(new Color(0.92f, 0.97f, 1f), new Color(1.35f, 1.45f, 1.5f)),
                    new Vector3(0f, Height - 0.24f, 0.20f), new Vector3(Width - 0.2f, 0.05f, 0.05f));
                // cold sign band across the header, Baron Deco colours: cream
                // (fridge) / deep green #1E4D3B (freezer), six-spoke snowflake
                // so the fixture reads cold at a glance
                var deepGreen = LowPolyPalette.Mat(new Color(0.118f, 0.302f, 0.231f));
                LowPolyKit.BoxPart(t, "ColdSignBand", freezer ? deepGreen : cream,
                    new Vector3(0f, Height - 0.09f, 0.272f), new Vector3(Width - 0.24f, 0.15f, 0.025f));
                var flake = freezer ? cream : deepGreen;
                for (int i = 0; i < 3; i++)
                    LowPolyKit.BoxPart(t, "Snowflake", flake, new Vector3(0f, Height - 0.09f, 0.29f),
                        new Vector3(0.028f, 0.13f, 0.012f), new Vector3(0f, 0f, i * 60f));
                foreach (float sx in new[] { -0.55f, 0.55f })
                    LowPolyKit.BoxPart(t, "ColdSignBar", freezer ? cream : deepGreen,
                        new Vector3(sx, Height - 0.09f, 0.288f), new Vector3(0.42f, 0.035f, 0.012f));
            }
            // RB-2.8.2 Phase 3 department fixtures: each reads as its
            // department at a glance, original Baron Deco geometry.
            if (kind == FixtureKind.BakeryCounter)
            {
                // Glass-domed warm counter over the boards: amber glow band,
                // striped maroon/cream valance, trays of loaves on top.
                LowPolyKit.BoxPart(t, "BakeryGlow",
                    LowPolyPalette.EmissiveMat(new Color(0.98f, 0.82f, 0.52f), new Color(0.85f, 0.55f, 0.22f)),
                    new Vector3(0f, Height - 0.09f, 0.272f), new Vector3(Width - 0.24f, 0.15f, 0.025f));
                for (int i = 0; i < 8; i++)
                    LowPolyKit.BoxPart(t, "BakeryValance", i % 2 == 0 ? maroon : cream,
                        new Vector3(-0.80f + i * 0.23f, Height - 0.30f, 0.28f), new Vector3(0.23f, 0.16f, 0.03f));
                var dome = LowPolyKit.BoxPart(t, "BakeryDome", LowPolyPalette.GlassMat,
                    new Vector3(0f, 0.98f, 0.10f), new Vector3(Width - 0.30f, 0.78f, 0.34f));
                dome.GetComponent<MeshRenderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                foreach (float sx in new[] { -0.55f, 0f, 0.55f })
                {
                    LowPolyKit.BoxPart(t, "BakeryTray", LowPolyPalette.Mat(new Color(0.71f, 0.53f, 0.31f)),
                        new Vector3(sx, 0.62f, 0.12f), new Vector3(0.44f, 0.05f, 0.30f));
                    LowPolyKit.EllipsoidPart(t, "BakeryLoaf", LowPolyPalette.Mat(new Color(0.85f, 0.62f, 0.34f)),
                        new Vector3(sx, 0.72f, 0.12f), new Vector3(0.34f, 0.16f, 0.22f));
                }
            }
            else if (kind == FixtureKind.DrinksVending)
            {
                // Lit vending machine: tall candy-red cabinet front, glowing
                // window with can rows, button column, dispensing slot.
                var red = LowPolyPalette.Mat(new Color(0.78f, 0.10f, 0.16f));
                LowPolyKit.BoxPart(t, "VendingCabinet", red, new Vector3(0f, Height / 2f, 0.20f),
                    new Vector3(Width - 0.16f, Height - 0.10f, 0.14f));
                LowPolyKit.BoxPart(t, "VendingWindow",
                    LowPolyPalette.EmissiveMat(new Color(0.85f, 0.93f, 0.98f), new Color(0.55f, 0.70f, 0.80f)),
                    new Vector3(-0.28f, 1.12f, 0.28f), new Vector3(1.02f, 1.02f, 0.03f));
                var canCols = new[] { new Color(0.55f, 0.12f, 0.17f), new Color(0.79f, 0.31f, 0.49f),
                    new Color(0.91f, 0.76f, 0.23f), new Color(0.71f, 0.46f, 0.18f) };
                for (int row = 0; row < 3; row++)
                    for (int col = 0; col < 4; col++)
                        LowPolyKit.CylPart(t, "VendingCan", LowPolyPalette.Mat(canCols[(row + col) % 4]),
                            new Vector3(-0.66f + col * 0.26f, 0.82f + row * 0.32f, 0.31f), 0.075f, 0.075f, 0.20f);
                for (int i = 0; i < 4; i++)
                    LowPolyKit.EllipsoidPart(t, "VendingButton", gold,
                        new Vector3(0.62f, 1.42f - i * 0.22f, 0.29f), new Vector3(0.09f, 0.09f, 0.04f));
                LowPolyKit.BoxPart(t, "VendingSlot", LowPolyPalette.Mat(new Color(0.12f, 0.12f, 0.14f)),
                    new Vector3(-0.28f, 0.34f, 0.28f), new Vector3(1.02f, 0.30f, 0.04f));
                LowPolyKit.BoxPart(t, "VendingSign", cream, new Vector3(0f, Height - 0.09f, 0.29f),
                    new Vector3(Width - 0.30f, 0.15f, 0.025f));
                foreach (float sx in new[] { -0.45f, 0f, 0.45f })
                    LowPolyKit.CylPart(t, "VendingSignCan", red, new Vector3(sx, Height - 0.09f, 0.31f), 0.045f, 0.045f, 0.11f);
            }
            else if (kind == FixtureKind.DairyCase)
            {
                // Chilled dairy case: cream/blue interior, glass front, milk
                // bottles + butter/yogurt shapes, blue sign band with a drop.
                var blue = LowPolyPalette.Mat(new Color(0.25f, 0.48f, 0.72f));
                LowPolyKit.BoxPart(t, "DairyInterior",
                    LowPolyPalette.EmissiveMat(new Color(0.93f, 0.96f, 0.99f), new Color(0.55f, 0.65f, 0.72f)),
                    new Vector3(0f, Height / 2f - 0.02f, -0.19f), new Vector3(Width - 0.22f, Height - 0.32f, 0.02f));
                var glass = LowPolyKit.BoxPart(t, "DairyGlass", LowPolyPalette.GlassMat,
                    new Vector3(0f, Height / 2f - 0.06f, 0.255f), new Vector3(Width - 0.28f, Height - 0.38f, 0.02f));
                glass.GetComponent<MeshRenderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                LowPolyKit.BoxPart(t, "DairySignBand", blue, new Vector3(0f, Height - 0.09f, 0.272f),
                    new Vector3(Width - 0.24f, 0.15f, 0.025f));
                LowPolyKit.EllipsoidPart(t, "DairyDrop", cream, new Vector3(0f, Height - 0.09f, 0.29f),
                    new Vector3(0.09f, 0.13f, 0.03f));
                foreach (float sx in new[] { -0.60f, -0.20f, 0.20f, 0.60f })
                {
                    LowPolyKit.CylPart(t, "MilkBottle", cream, new Vector3(sx, 0.82f, 0.14f), 0.085f, 0.085f, 0.34f);
                    LowPolyKit.CylPart(t, "MilkCap", blue, new Vector3(sx, 1.02f, 0.14f), 0.05f, 0.05f, 0.07f);
                }
                foreach (float sx in new[] { -0.45f, 0f, 0.45f })
                    LowPolyKit.BoxPart(t, "ButterBlock", LowPolyPalette.Mat(new Color(0.95f, 0.82f, 0.42f)),
                        new Vector3(sx, 0.36f, 0.14f), new Vector3(0.30f, 0.16f, 0.20f));
            }
            else if (kind == FixtureKind.HouseholdShelf)
            {
                // Tall household shelf: teal header, bottle/box silhouettes on
                // the boards, gold house plaque.
                var teal = LowPolyPalette.Mat(new Color(0.08f, 0.48f, 0.44f));
                LowPolyKit.BoxPart(t, "HouseholdHeader", teal, new Vector3(0f, Height - 0.09f, 0.272f),
                    new Vector3(Width - 0.24f, 0.15f, 0.025f));
                LowPolyKit.BoxPart(t, "HousePlaque", gold, new Vector3(0f, Height - 0.09f, 0.29f),
                    new Vector3(0.20f, 0.11f, 0.02f));
                LowPolyKit.BoxPart(t, "HouseRoof", gold, new Vector3(0f, Height - 0.015f, 0.29f),
                    new Vector3(0.24f, 0.05f, 0.02f), new Vector3(0f, 0f, 0f));
                var bottleCols = new[] { new Color(0.30f, 0.55f, 0.85f), new Color(0.85f, 0.45f, 0.25f),
                    new Color(0.45f, 0.75f, 0.45f), new Color(0.75f, 0.45f, 0.80f) };
                for (int i = 0; i < 4; i++)
                {
                    float x = -0.66f + i * 0.44f;
                    LowPolyKit.CylPart(t, "HouseBottle", LowPolyPalette.Mat(bottleCols[i]),
                        new Vector3(x, 1.22f, 0.12f), 0.09f, 0.09f, 0.36f);
                    LowPolyKit.CylPart(t, "HouseBottleNeck", cream,
                        new Vector3(x, 1.46f, 0.12f), 0.045f, 0.045f, 0.12f);
                    LowPolyKit.BoxPart(t, "HouseBox", LowPolyPalette.Mat(bottleCols[(i + 2) % 4]),
                        new Vector3(x, 0.48f, 0.12f), new Vector3(0.30f, 0.38f, 0.22f));
                }
            }
            // RB-2.8.2 Phase 4 nothing-generic pass: the remaining fixture
            // kinds each read as their department, not the plain shelf.
            else if (kind == FixtureKind.ProduceTable)
            {
                // Market table: green valance, sloped crate tiers, brass scale.
                var green = LowPolyPalette.Mat(new Color(0.10f, 0.42f, 0.24f));
                LowPolyKit.BoxPart(t, "ProduceValance", green,
                    new Vector3(0f, Height - 0.09f, 0.272f), new Vector3(Width - 0.24f, 0.15f, 0.025f));
                LowPolyKit.EllipsoidPart(t, "ProduceLeaf", LowPolyPalette.Mat(new Color(0.35f, 0.72f, 0.32f)),
                    new Vector3(0f, Height - 0.09f, 0.29f), new Vector3(0.20f, 0.11f, 0.03f),
                    new Vector3(0f, 0f, -24f));
                foreach (float y in new[] { 0.52f, 0.92f, 1.32f })
                {
                    var tierBoard = LowPolyKit.BoxPart(t, "ProduceTier",
                        LowPolyPalette.Mat(LowPolyPalette.WoodLight),
                        new Vector3(0f, y, 0.10f), new Vector3(Width - 0.24f, 0.05f, 0.44f));
                    tierBoard.transform.localRotation = Quaternion.Euler(-13f, 0f, 0f);
                    LowPolyKit.BoxPart(t, "ProduceLip", LowPolyPalette.Mat(LowPolyPalette.Wood),
                        new Vector3(0f, y - 0.10f, 0.30f), new Vector3(Width - 0.24f, 0.13f, 0.04f));
                }
                LowPolyKit.CylPart(t, "ScalePost", gold, new Vector3(0.68f, 1.58f, 0.16f), 0.02f, 0.02f, 0.30f, 8);
                LowPolyKit.CylPart(t, "ScalePan", gold, new Vector3(0.68f, 1.74f, 0.16f), 0.13f, 0.07f, 0.05f, 12);
                LowPolyKit.EllipsoidPart(t, "ScaleDial", cream, new Vector3(0.68f, 1.60f, 0.22f),
                    new Vector3(0.11f, 0.11f, 0.03f));
            }
            else if (kind == FixtureKind.BakeryCase)
            {
                // Warm case (distinct from the Bakery Counter's dome):
                // striped valance, amber header, glass front, loaf trays.
                LowPolyKit.BoxPart(t, "BakeryCaseGlow",
                    LowPolyPalette.EmissiveMat(new Color(0.98f, 0.84f, 0.55f), new Color(0.80f, 0.50f, 0.20f)),
                    new Vector3(0f, Height - 0.09f, 0.272f), new Vector3(Width - 0.24f, 0.15f, 0.025f));
                for (int i = 0; i < 8; i++)
                    LowPolyKit.BoxPart(t, "BakeryCaseValance", i % 2 == 0 ? cream : maroon,
                        new Vector3(-0.80f + i * 0.23f, Height - 0.29f, 0.28f), new Vector3(0.23f, 0.14f, 0.03f));
                var glass = LowPolyKit.BoxPart(t, "BakeryCaseGlass", LowPolyPalette.GlassMat,
                    new Vector3(0f, 0.92f, 0.255f), new Vector3(Width - 0.28f, 0.95f, 0.02f));
                glass.GetComponent<MeshRenderer>().shadowCastingMode =
                    UnityEngine.Rendering.ShadowCastingMode.Off;
                foreach (float sx in new[] { -0.52f, 0f, 0.52f })
                {
                    LowPolyKit.BoxPart(t, "BakeryCaseTray", LowPolyPalette.Mat(LowPolyPalette.WoodLight),
                        new Vector3(sx, 1.02f, 0.12f), new Vector3(0.42f, 0.04f, 0.28f));
                    LowPolyKit.EllipsoidPart(t, "BakeryCaseLoaf",
                        LowPolyPalette.Mat(new Color(0.88f, 0.64f, 0.34f)),
                        new Vector3(sx, 1.11f, 0.12f), new Vector3(0.32f, 0.14f, 0.20f));
                }
            }
            else if (kind == FixtureKind.ElectronicsRack)
            {
                // Gadget rack: charcoal header, cyan glow strip, glass,
                // headphone + console silhouettes.
                var charcoal = LowPolyPalette.Mat(new Color(0.13f, 0.15f, 0.19f));
                LowPolyKit.BoxPart(t, "ElectronicsHeader", charcoal,
                    new Vector3(0f, Height - 0.09f, 0.272f), new Vector3(Width - 0.24f, 0.15f, 0.025f));
                LowPolyKit.BoxPart(t, "ElectronicsGlow",
                    LowPolyPalette.EmissiveMat(new Color(0.55f, 0.90f, 0.98f), new Color(0.30f, 0.85f, 1.0f)),
                    new Vector3(0f, Height - 0.20f, 0.27f), new Vector3(Width - 0.30f, 0.035f, 0.02f));
                var glass = LowPolyKit.BoxPart(t, "ElectronicsGlass", LowPolyPalette.GlassMat,
                    new Vector3(0f, 0.92f, 0.255f), new Vector3(Width - 0.28f, 1.05f, 0.02f));
                glass.GetComponent<MeshRenderer>().shadowCastingMode =
                    UnityEngine.Rendering.ShadowCastingMode.Off;
                foreach (float sx in new[] { -0.55f, 0.55f })
                {
                    LowPolyKit.TorusPart(t, "HeadphoneBand", charcoal,
                        new Vector3(sx, 1.24f, 0.14f), 0.15f, 0.028f, default, default, 14, 6);
                    foreach (float ex in new[] { -0.15f, 0.15f })
                        LowPolyKit.EllipsoidPart(t, "HeadphoneCup",
                            LowPolyPalette.Mat(new Color(0.78f, 0.10f, 0.16f)),
                            new Vector3(sx + ex, 1.12f, 0.14f), new Vector3(0.09f, 0.15f, 0.07f));
                }
                LowPolyKit.BoxPart(t, "Console", charcoal, new Vector3(0f, 0.52f, 0.14f),
                    new Vector3(0.52f, 0.30f, 0.10f));
                LowPolyKit.BoxPart(t, "ConsoleGlow",
                    LowPolyPalette.EmissiveMat(new Color(0.55f, 0.90f, 0.98f), new Color(0.30f, 0.85f, 1.0f)),
                    new Vector3(0f, 0.52f, 0.20f), new Vector3(0.40f, 0.05f, 0.02f));
            }
            else if (kind == FixtureKind.AutoRack)
            {
                // Auto rack: steel header, tyre stack, oil cans, wrench plaque.
                var steel = LowPolyPalette.Mat(LowPolyPalette.Steel);
                LowPolyKit.BoxPart(t, "AutoHeader", steel,
                    new Vector3(0f, Height - 0.09f, 0.272f), new Vector3(Width - 0.24f, 0.15f, 0.025f));
                var tyre = LowPolyPalette.Mat(new Color(0.09f, 0.09f, 0.10f));
                for (int i = 0; i < 3; i++)
                    LowPolyKit.TorusPart(t, "TyreStack", tyre,
                        new Vector3(-0.58f, 0.38f + i * 0.19f, 0.12f), 0.17f, 0.085f,
                        default, new Vector3(90f, 0f, 0f), 16, 7);
                foreach (float sx in new[] { 0.18f, 0.52f })
                {
                    LowPolyKit.CylPart(t, "OilCan", LowPolyPalette.Mat(new Color(0.16f, 0.30f, 0.62f)),
                        new Vector3(sx, 0.52f, 0.12f), 0.10f, 0.10f, 0.34f, 10);
                    LowPolyKit.CylPart(t, "OilCap", gold, new Vector3(sx, 0.72f, 0.12f), 0.045f, 0.045f, 0.06f, 8);
                    LowPolyKit.BoxPart(t, "OilLabel", cream, new Vector3(sx, 0.52f, 0.225f),
                        new Vector3(0.13f, 0.16f, 0.015f));
                }
                LowPolyKit.BoxPart(t, "Battery", LowPolyPalette.Mat(new Color(0.16f, 0.16f, 0.18f)),
                    new Vector3(0.35f, 1.16f, 0.12f), new Vector3(0.46f, 0.30f, 0.26f));
                foreach (float sx in new[] { 0.22f, 0.48f })
                    LowPolyKit.CylPart(t, "BatteryPost", gold, new Vector3(sx, 1.35f, 0.12f),
                        0.035f, 0.035f, 0.08f, 8);
            }
            else if (kind == FixtureKind.GardenBench)
            {
                // Garden bench: green header, planter boxes, seedlings, watering can.
                var green = LowPolyPalette.Mat(new Color(0.08f, 0.48f, 0.28f));
                LowPolyKit.BoxPart(t, "GardenHeader", green,
                    new Vector3(0f, Height - 0.09f, 0.272f), new Vector3(Width - 0.24f, 0.15f, 0.025f));
                LowPolyKit.EllipsoidPart(t, "GardenSprout", LowPolyPalette.Mat(new Color(0.40f, 0.78f, 0.36f)),
                    new Vector3(0f, Height - 0.09f, 0.29f), new Vector3(0.10f, 0.16f, 0.03f));
                foreach (float y in new[] { 0.62f, 1.18f })
                {
                    LowPolyKit.BoxPart(t, "PlanterBox", LowPolyPalette.Mat(new Color(0.62f, 0.32f, 0.18f)),
                        new Vector3(-0.25f, y, 0.14f), new Vector3(1.05f, 0.20f, 0.30f));
                    for (int i = 0; i < 4; i++)
                    {
                        float x = -0.62f + i * 0.26f;
                        LowPolyKit.CylPart(t, "SeedlingStem", green, new Vector3(x, y + 0.16f, 0.14f),
                            0.014f, 0.014f, 0.16f, 6);
                        LowPolyKit.EllipsoidPart(t, "SeedlingLeaf",
                            LowPolyPalette.Mat(new Color(0.35f, 0.72f, 0.32f)),
                            new Vector3(x, y + 0.27f, 0.14f), new Vector3(0.13f, 0.09f, 0.09f));
                    }
                }
                LowPolyKit.CylPart(t, "WateringCan", LowPolyPalette.Mat(new Color(0.08f, 0.48f, 0.44f)),
                    new Vector3(0.62f, 0.50f, 0.14f), 0.13f, 0.15f, 0.26f, 12);
                var spout = LowPolyKit.CylPart(t, "WateringSpout", gold,
                    new Vector3(0.80f, 0.58f, 0.14f), 0.03f, 0.05f, 0.30f, 8);
                spout.transform.localRotation = Quaternion.Euler(0f, 0f, -52f);
            }
            else if (kind == FixtureKind.OpenShelf)
            {
                // The classic shelf keeps its silhouette but gains a cream
                // header plaque with gold pinstripes — no bare maroon slab.
                LowPolyKit.BoxPart(t, "ShelfPlaque", cream,
                    new Vector3(0f, Height - 0.09f, 0.272f), new Vector3(0.92f, 0.13f, 0.025f));
                foreach (float sx in new[] { -0.62f, 0.62f })
                    LowPolyKit.BoxPart(t, "ShelfPlaqueStripe", gold,
                        new Vector3(sx, Height - 0.09f, 0.272f), new Vector3(0.34f, 0.035f, 0.025f));
            }
            return root;
        }

        /// <summary>One product block for a shelf unit slot. The label colour comes from
        /// the product def's own colourHex — the primary renderer's material IS that
        /// colour's shared-library material, distinct per product colour.</summary>
        public static GameObject BuildProduct(string productId, string colorHex)
        {
            var kind = ProductKinds.For(productId);
            var labelColor = LowPolyPalette.ParseHex(colorHex, Color.white);
            var label = LowPolyPalette.LabelMat(labelColor);
            var labelShade = LowPolyPalette.ShadeMat(labelColor);
            var cream = LowPolyPalette.CreamMat;
            var root = new GameObject("Unit");
            var t = root.transform;
            switch (kind)
            {
                case ProductKind.CerealBox:
                    LowPolyKit.InsetBoxPart(t, "Box", label, new Vector3(0f, 0.15f, 0f), new Vector3(0.24f, 0.30f, 0.10f), 0.12f);
                    LowPolyKit.BoxPart(t, "TopFlap", cream, new Vector3(0f, 0.315f, 0f), new Vector3(0.22f, 0.03f, 0.09f));
                    LowPolyKit.BoxPart(t, "Stripe", LowPolyPalette.GoldMat, new Vector3(0f, 0.20f, 0.055f), new Vector3(0.24f, 0.05f, 0.012f));
                    break;
                case ProductKind.MilkCarton:
                    LowPolyKit.InsetBoxPart(t, "Carton", cream, new Vector3(0f, 0.11f, 0f), new Vector3(0.19f, 0.22f, 0.19f), 0.1f);
                    LowPolyKit.Part(t, "Gable", LowPolyKit.Prism(0.19f, 0.09f, 0.19f), label, new Vector3(0f, 0.22f, 0f));
                    LowPolyKit.BoxPart(t, "LabelBand", label, new Vector3(0f, 0.12f, 0.098f), new Vector3(0.17f, 0.10f, 0.012f));
                    break;
                case ProductKind.BreadLoaf:
                    var loaf = LowPolyKit.Part(t, "Loaf", LowPolyKit.Sphere(0.16f, 7, 5),
                        LowPolyPalette.Mat(new Color(0.85f, 0.58f, 0.28f)), new Vector3(0f, 0.10f, 0f));
                    loaf.transform.localScale = new Vector3(1.15f, 0.72f, 0.8f);
                    LowPolyKit.BoxPart(t, "LabelBand", label, new Vector3(0f, 0.09f, 0.115f), new Vector3(0.20f, 0.07f, 0.012f));
                    foreach (float sx in new[] { -0.07f, 0.07f })
                        LowPolyKit.BoxPart(t, "Score", cream, new Vector3(sx, 0.205f, 0f), new Vector3(0.025f, 0.015f, 0.10f), new Vector3(0f, 0f, sx > 0 ? -24f : 24f));
                    break;
                case ProductKind.Can:
                    LowPolyKit.CylPart(t, "CanBody", label, new Vector3(0f, 0.11f, 0f), 0.085f, 0.085f, 0.22f, 9);
                    LowPolyKit.CylPart(t, "CanTop", LowPolyPalette.Mat(LowPolyPalette.Silver), new Vector3(0f, 0.225f, 0f), 0.082f, 0.082f, 0.015f, 9);
                    LowPolyKit.CylPart(t, "CanBase", labelShade, new Vector3(0f, 0.008f, 0f), 0.082f, 0.082f, 0.015f, 9);
                    break;
                case ProductKind.ProduceCrate:
                    // open wooden crate: 4 thin walls + base, produce spheres heaped inside
                    foreach (float sx in new[] { -1f, 1f })
                    {
                        LowPolyKit.BoxPart(t, "CrateWallX", LowPolyPalette.Mat(LowPolyPalette.Wood), new Vector3(sx * 0.115f, 0.07f, 0f), new Vector3(0.03f, 0.14f, 0.26f));
                        LowPolyKit.BoxPart(t, "CrateWallZ", LowPolyPalette.Mat(LowPolyPalette.WoodLight), new Vector3(0f, 0.07f, sx * 0.115f), new Vector3(0.26f, 0.14f, 0.03f));
                    }
                    LowPolyKit.BoxPart(t, "CrateBase", LowPolyPalette.Mat(LowPolyPalette.Wood), new Vector3(0f, 0.015f, 0f), new Vector3(0.26f, 0.03f, 0.26f));
                    LowPolyKit.Part(t, "Produce1", LowPolyKit.Sphere(0.075f, 6, 5), label, new Vector3(-0.06f, 0.16f, 0.02f));
                    LowPolyKit.Part(t, "Produce2", LowPolyKit.Sphere(0.075f, 6, 5), label, new Vector3(0.06f, 0.16f, -0.03f));
                    LowPolyKit.Part(t, "Produce3", LowPolyKit.Sphere(0.07f, 6, 5), labelShade, new Vector3(0f, 0.22f, 0f));
                    break;
                case ProductKind.FrozenBox:
                    LowPolyKit.InsetBoxPart(t, "Box", LowPolyPalette.Mat(new Color(0.88f, 0.94f, 0.98f)), new Vector3(0f, 0.12f, 0f), new Vector3(0.25f, 0.24f, 0.09f), 0.12f);
                    LowPolyKit.BoxPart(t, "LabelBand", label, new Vector3(0f, 0.13f, 0.05f), new Vector3(0.23f, 0.11f, 0.012f));
                    LowPolyKit.BoxPart(t, "FrostTop", cream, new Vector3(0f, 0.245f, 0f), new Vector3(0.23f, 0.02f, 0.08f));
                    break;
                case ProductKind.Bottle:
                    LowPolyKit.CylPart(t, "BottleBody", label, new Vector3(0f, 0.10f, 0f), 0.075f, 0.085f, 0.20f, 8);
                    LowPolyKit.CylPart(t, "BottleNeck", labelShade, new Vector3(0f, 0.245f, 0f), 0.032f, 0.055f, 0.09f, 8);
                    LowPolyKit.CylPart(t, "BottleCap", LowPolyPalette.GoldMat, new Vector3(0f, 0.30f, 0f), 0.036f, 0.036f, 0.03f, 8);
                    break;
                case ProductKind.Jar:
                    LowPolyKit.CylPart(t, "JarBody", label, new Vector3(0f, 0.11f, 0f), 0.095f, 0.10f, 0.22f, 10);
                    LowPolyKit.CylPart(t, "JarLid", LowPolyPalette.GoldMat, new Vector3(0f, 0.245f, 0f), 0.10f, 0.10f, 0.045f, 10);
                    LowPolyKit.BoxPart(t, "LabelBand", cream, new Vector3(0f, 0.11f, 0.098f), new Vector3(0.13f, 0.10f, 0.012f));
                    break;
                case ProductKind.Bag:
                    LowPolyKit.InsetBoxPart(t, "BagBody", label, new Vector3(0f, 0.13f, 0f), new Vector3(0.23f, 0.26f, 0.15f), 0.22f);
                    LowPolyKit.BoxPart(t, "BagFold", labelShade, new Vector3(0f, 0.275f, 0f), new Vector3(0.21f, 0.045f, 0.13f));
                    LowPolyKit.BoxPart(t, "LabelFace", cream, new Vector3(0f, 0.14f, 0.082f), new Vector3(0.14f, 0.13f, 0.012f));
                    LowPolyKit.BoxPart(t, "BagStripe", LowPolyPalette.GoldMat, new Vector3(0f, 0.225f, 0.082f), new Vector3(0.14f, 0.03f, 0.012f));
                    break;
                default: // GenericBox
                    LowPolyKit.InsetBoxPart(t, "Box", label, new Vector3(0f, 0.12f, 0f), new Vector3(0.24f, 0.24f, 0.16f), 0.14f);
                    LowPolyKit.BoxPart(t, "LabelFace", cream, new Vector3(0f, 0.13f, 0.085f), new Vector3(0.16f, 0.12f, 0.012f));
                    break;
            }
            return root;
        }

        /// <summary>The product block's primary (label) material — its first renderer
        /// whose material is not a shared accent (cream/gold/wood/silver).</summary>
        public static Material PrimaryMaterial(GameObject product)
        {
            var rs = product.GetComponentsInChildren<MeshRenderer>(true);
            return rs.Length > 0 ? rs[0].sharedMaterial : null;
        }
    }
}
