using System.Collections.Generic;
using UnityEngine;

namespace RetailBaron.Store.LowPoly
{
    /// <summary>
    /// The checkout as TRUE low-poly 3D (2.7 workstream 2; rebuilt 2.8.1 after
    /// Mark's playtest: "Cash Register should look like a cash register").
    ///
    /// Why the 2.8 register did not read: it was a 0.52 m charcoal box with flat
    /// keys and a small dark screen sitting on a 2.0 m blank CREAM counter top.
    /// From the game's high three-quarter camera the counter top is most of what
    /// you see, so the whole fixture read as a white table with a tiny dark box
    /// on it (proof frames rb28_menu / rb28_store_open). The rebuild inverts the
    /// proportions: the register itself is now the dominant object (0.92 m wide
    /// burgundy body, sloped chunky key deck, customer display with a segmented
    /// gold total, cash-drawer front with handle + coin slots, receipt curling
    /// out of the printer housing), and the counter top is burgundy with a dark
    /// conveyor belt instead of a blank white slab.
    ///
    /// PLACEMENT CONTRACT (2.8.1: the register is a purchasable/placeable
    /// fixture, wired by the starting-state workstream): Build() returns a
    /// self-contained model whose root origin is the FLOOR CENTRE of the
    /// footprint, +Z is the queue/customer side, -Z the cashier side. Nothing
    /// here assumes a world position or rotation — parent it anywhere, yaw it
    /// in 90-degree steps like every other fixture, and it stands correctly.
    /// Footprint / AABB (local, unrotated): Width x Depth = 2.0 x 0.88 m
    /// (x in [-1.0, 1.0], z in [-0.44, 0.44]), Height = 1.80 m (top of the
    /// curling receipt; customer display top at 1.72 m). Counter top surface at y = 0.95 m, about waist
    /// height on the ~1.58 m figures. This is the SAME footprint the 2.8
    /// counter had, so layout cells, queue positions and collision are
    /// unchanged. There is deliberately NO FaceCameraYaw and NO StackShear
    /// anywhere in this hierarchy (fix #5); the LowPoly tests pin their absence.
    /// </summary>
    public static class CheckoutModel
    {
        public const float Width = 2.0f;       // footprint, local X
        public const float Depth = 0.88f;      // footprint, local Z
        public const float Height = 1.80f;     // top of the curling receipt (display top 1.72)
        public const float CounterTopY = 0.95f;

        /// <summary>Local AABB of the whole fixture (root at floor centre).</summary>
        public static Bounds LocalBounds =>
            new Bounds(new Vector3(0f, Height / 2f, 0f), new Vector3(Width, Height, Depth));

        public static GameObject Build(out Transform register, out Transform cardReader)
        {
            var root = new GameObject("CheckoutLowPoly");
            var t = root.transform;
            // Baron Deco house style (2.8.1): burgundy #5E1220/#3D0A14,
            // brass #C9973F-#E8C476, cream #F3E5C8, warm walnut, deep green
            // #1E4D3B accent — the register body carries deep green + brass
            // keys/drawer, the classic Gilded-Age till look.
            var maroon = LowPolyPalette.MaroonMat;
            var maroonDark = LowPolyPalette.MaroonDarkMat;
            var maroonLight = LowPolyPalette.Mat(LowPolyPalette.MaroonLight);
            var gold = LowPolyPalette.Mat(new Color(0.788f, 0.592f, 0.247f));       // brass #C9973F
            var brassLight = LowPolyPalette.Mat(new Color(0.910f, 0.769f, 0.463f)); // #E8C476
            var cream = LowPolyPalette.Mat(new Color(0.953f, 0.898f, 0.784f));      // #F3E5C8
            var walnut = LowPolyPalette.Mat(new Color(0.353f, 0.220f, 0.125f));     // warm walnut
            var deepGreen = LowPolyPalette.Mat(new Color(0.118f, 0.302f, 0.231f));  // #1E4D3B
            var deepGreenDark = LowPolyPalette.Mat(new Color(0.071f, 0.196f, 0.149f));
            var charcoal = LowPolyPalette.Mat(LowPolyPalette.Charcoal);

            // ---------------- counter ----------------
            // Burgundy body + burgundy top (NOT cream: a pale top is what made
            // 2.8 read as a white table from the high camera).
            RBoxPart(t, "CounterBody", maroon, new Vector3(0f, 0.44f, 0f), new Vector3(1.9f, 0.88f, 0.78f), 0.18f, 3);
            RBoxPart(t, "CounterTop", walnut, new Vector3(0f, 0.915f, 0f), new Vector3(Width, 0.07f, Depth), 0.35f, 2);
            LowPolyKit.BoxPart(t, "CounterTopTrim", gold, new Vector3(0f, 0.875f, 0.435f), new Vector3(Width, 0.035f, 0.02f));
            LowPolyKit.BoxPart(t, "CounterPlinth", maroonDark, new Vector3(0f, 0.05f, 0f), new Vector3(1.94f, 0.10f, 0.82f));
            LowPolyKit.BoxPart(t, "CounterKick", gold, new Vector3(0f, 0.13f, 0.40f), new Vector3(1.86f, 0.04f, 0.02f));
            // front (+Z, queue side) panels + crowned-cart crest between them
            foreach (float sx in new[] { -0.63f, 0.63f })
            {
                LowPolyKit.BoxPart(t, "CounterPanel", maroonLight, new Vector3(sx, 0.47f, 0.395f), new Vector3(0.52f, 0.56f, 0.02f));
                LowPolyKit.BoxPart(t, "CounterPanelTrim", gold, new Vector3(sx, 0.47f, 0.408f), new Vector3(0.44f, 0.48f, 0.012f));
                LowPolyKit.BoxPart(t, "CounterPanelInner", maroon, new Vector3(sx, 0.47f, 0.416f), new Vector3(0.38f, 0.42f, 0.012f));
            }
            LowPolyKit.CrownedCart(t, "CounterCrest", new Vector3(0f, 0.42f, 0.40f), 1.15f, gold);
            // Baron Deco stepped trim: three brass steps climbing each front corner
            foreach (float sx in new[] { -1f, 1f })
                for (int i = 0; i < 3; i++)
                    LowPolyKit.BoxPart(t, "DecoStep", gold,
                        new Vector3(sx * (0.92f - i * 0.055f), 0.70f + i * 0.055f, 0.40f),
                        new Vector3(0.05f, 0.045f, 0.02f));

            // conveyor belt on the left half of the top: dark belt, gold rails,
            // roller bars — goods travel left-to-right toward the register.
            LowPolyKit.BoxPart(t, "ConveyorBelt", deepGreenDark, new Vector3(-0.60f, 0.962f, 0.02f), new Vector3(0.74f, 0.025f, 0.54f));
            foreach (float sz in new[] { -0.26f, 0.30f })
                LowPolyKit.BoxPart(t, "ConveyorRail", gold, new Vector3(-0.60f, 0.975f, sz), new Vector3(0.74f, 0.04f, 0.03f));
            for (int i = 0; i < 4; i++)
                SmoothCylPart(t, "ConveyorRoller", LowPolyPalette.Mat(LowPolyPalette.Steel),
                    new Vector3(-0.88f + i * 0.19f, 0.978f, 0.02f), 0.018f, 0.018f, 0.50f, 8, new Vector3(90f, 0f, 0f));
            // a paper bag waiting at the bagging end (left rear corner)
            RBoxPart(t, "PaperBag", LowPolyPalette.Mat(LowPolyPalette.WoodLight),
                new Vector3(-0.84f, 1.09f, -0.28f), new Vector3(0.24f, 0.28f, 0.18f), 0.30f, 2);
            LowPolyKit.BoxPart(t, "PaperBagFold", LowPolyPalette.Mat(LowPolyPalette.Wood),
                new Vector3(-0.84f, 1.245f, -0.28f), new Vector3(0.25f, 0.04f, 0.19f));
            // service bell, front-left corner
            SmoothCylPart(t, "BellBase", charcoal, new Vector3(-0.86f, 0.958f, 0.32f), 0.055f, 0.06f, 0.018f, 14);
            var bell = LowPolyKit.Part(t, "BellDome", SmoothSphere(0.05f, 10, 6), gold, new Vector3(-0.86f, 0.972f, 0.32f));
            bell.transform.localScale = new Vector3(1f, 0.62f, 1f);
            SmoothCylPart(t, "BellButton", charcoal, new Vector3(-0.86f, 1.008f, 0.32f), 0.012f, 0.012f, 0.025f, 10);

            // ---------------- register ----------------
            // Fixed child of the counter, angled a few degrees to the cashier.
            // 0.92 m wide: nearly half the counter, impossible to miss.
            var reg = new GameObject("Register");
            reg.transform.SetParent(t, false);
            reg.transform.localPosition = new Vector3(0.26f, CounterTopY, -0.02f);
            reg.transform.localRotation = Quaternion.Euler(0f, -8f, 0f);
            var rt = reg.transform;

            // cash-drawer base: burgundy body, cream drawer front facing the
            // queue (+Z), gold pull handle, coin slots, keyhole.
            RBoxPart(rt, "RegisterBase", deepGreen, new Vector3(0f, 0.13f, 0f), new Vector3(0.92f, 0.26f, 0.58f), 0.22f, 3);
            RBoxPart(rt, "DrawerFront", gold, new Vector3(0f, 0.125f, 0.29f), new Vector3(0.78f, 0.18f, 0.035f), 0.40f, 2);
            LowPolyKit.BoxPart(rt, "DrawerSlot", LowPolyPalette.BlackMat, new Vector3(0f, 0.228f, 0.298f), new Vector3(0.78f, 0.018f, 0.014f));
            foreach (float cx in new[] { -0.24f, 0f, 0.24f })
                LowPolyKit.BoxPart(rt, "CoinSlot", LowPolyPalette.BlackMat, new Vector3(cx, 0.175f, 0.307f), new Vector3(0.11f, 0.016f, 0.01f));
            LowPolyKit.BoxPart(rt, "DrawerHandle", maroonDark, new Vector3(0f, 0.085f, 0.315f), new Vector3(0.34f, 0.035f, 0.03f));
            foreach (float hx in new[] { -0.15f, 0.15f })
                LowPolyKit.BoxPart(rt, "DrawerHandlePost", maroonDark, new Vector3(hx, 0.085f, 0.30f), new Vector3(0.03f, 0.03f, 0.03f));
            // deco sunburst fanning over the brass drawer front
            for (int i = -2; i <= 2; i++)
                LowPolyKit.BoxPart(rt, "DrawerSunburst", brassLight,
                    new Vector3(i * 0.055f, 0.185f, 0.312f), new Vector3(0.02f, 0.075f, 0.008f),
                    new Vector3(0f, 0f, i * 22f));
            SmoothCylPart(rt, "DrawerKeyhole", charcoal, new Vector3(0.32f, 0.085f, 0.307f), 0.02f, 0.02f, 0.014f, 12, new Vector3(90f, 0f, 0f));

            // side cheeks carrying the key deck + printer housing
            foreach (float sx in new[] { -0.43f, 0.43f })
                RBoxPart(rt, "RegisterCheek", deepGreenDark, new Vector3(sx, 0.40f, -0.04f), new Vector3(0.07f, 0.34f, 0.52f), 0.35f, 2);

            // sloped key deck: rises toward the cashier (-Z), so the chunky
            // keys face up/front and read from the high camera. 5 x 4 keys,
            // cream with a gold TOTAL column, teal and burgundy accents.
            var deck = new GameObject("KeyDeck");
            deck.transform.SetParent(rt, false);
            deck.transform.localPosition = new Vector3(0f, 0.335f, 0.02f);
            deck.transform.localRotation = Quaternion.Euler(20f, 0f, 0f);
            var dt = deck.transform;
            RBoxPart(dt, "KeyDeckPlate", walnut, new Vector3(0f, 0f, 0f), new Vector3(0.84f, 0.05f, 0.44f), 0.35f, 2);
            for (int r = 0; r < 4; r++)
                for (int c = 0; c < 5; c++)
                {
                    Material keyMat = gold;                                      // brass keys
                    if (c == 4) keyMat = cream;                                  // TOTAL column
                    else if (r == 0 && c == 0) keyMat = maroonLight;             // clear
                    else if (r == 0 && c == 3) keyMat = brassLight;              // card
                    RBoxPart(dt, "Key", keyMat,
                        new Vector3(-0.30f + c * 0.15f, 0.04f, 0.155f - r * 0.105f),
                        new Vector3(0.125f, 0.045f, 0.085f), 0.45f, 1); // subdiv 1: tri budget
                }

            // printer housing behind the deck + receipt slot on top
            RBoxPart(rt, "PrinterHousing", deepGreen, new Vector3(0f, 0.47f, -0.20f), new Vector3(0.84f, 0.28f, 0.18f), 0.25f, 3);
            LowPolyKit.BoxPart(rt, "ReceiptSlot", LowPolyPalette.BlackMat, new Vector3(-0.22f, 0.615f, -0.20f), new Vector3(0.26f, 0.015f, 0.05f));
            // gold coin stack + a banknote beside the slot (till dressing)
            for (int i = 0; i < 3; i++)
                SmoothCylPart(rt, "CoinStack", gold, new Vector3(0.28f, 0.618f + i * 0.014f, -0.20f), 0.045f, 0.045f, 0.013f, 12);

            // receipt paper curling out of the slot: a chain of thin white
            // strips whose pitch eases over, so it arcs up and flops forward.
            var receipt = new GameObject("Receipt");
            receipt.transform.SetParent(rt, false);
            receipt.transform.localPosition = new Vector3(-0.22f, 0.615f, -0.20f);
            Vector3 p = Vector3.zero;
            float[] pitch = { -50f, -28f, -6f, 20f };   // degrees from vertical, curling toward +Z
            for (int i = 0; i < pitch.Length; i++)
            {
                float rad = pitch[i] * Mathf.Deg2Rad;
                var dir = new Vector3(0f, Mathf.Cos(rad), Mathf.Sin(rad));
                var centre = p + dir * 0.033f;
                LowPolyKit.BoxPart(receipt.transform, "ReceiptStrip", LowPolyPalette.WhiteMat,
                    centre, new Vector3(0.20f, 0.07f, 0.008f), new Vector3(pitch[i], 0f, 0f));
                if (i == 1) // printed lines on the flattest strip
                    for (int l = 0; l < 3; l++)
                        LowPolyKit.BoxPart(receipt.transform, "ReceiptLine", LowPolyPalette.Mat(LowPolyPalette.Steel),
                            centre + new Vector3(0f, -0.02f + l * 0.02f, 0.006f),
                            new Vector3(0.15f, 0.012f, 0.004f), new Vector3(pitch[i], 0f, 0f));
                p += dir * 0.065f;
            }

            // customer display: wide screen on the housing, face toward the
            // queue (+Z), showing a segmented gold total "$12.50".
            var screen = new GameObject("Screen");
            screen.transform.SetParent(rt, false);
            screen.transform.localPosition = new Vector3(0.06f, 0.62f, -0.13f); // offset right so the receipt clears it
            screen.transform.localRotation = Quaternion.Euler(-10f, 0f, 0f);
            var st = screen.transform;
            RBoxPart(st, "ScreenFrame", walnut, new Vector3(0f, 0f, 0f), new Vector3(0.72f, 0.30f, 0.065f), 0.30f, 3);
            LowPolyKit.BoxPart(st, "ScreenFace", deepGreenDark, new Vector3(0f, 0f, 0.033f), new Vector3(0.63f, 0.21f, 0.012f));
            // 2.8.1 QA (frame rb281_05): the total read "02.5" from the
            // queue. The display face points +Z, and a viewer on the +Z
            // side sees local +X on their LEFT — so a left-to-right total
            // is laid out from +X to -X in local space, and each digit's
            // left/right segments are mirrored too (see Digit). Coin badge
            // at the visual left of the total = local +X end.
            SmoothCylPart(st, "ScreenCoin", gold, new Vector3(0.30f, 0f, 0.045f), 0.055f, 0.055f, 0.014f, 14, new Vector3(90f, 0f, 0f));
            Digit(st, '1', 0.16f, brassLight);
            Digit(st, '2', 0.04f, brassLight);
            LowPolyKit.BoxPart(st, "ScreenDot", brassLight, new Vector3(-0.045f, -0.062f, 0.045f), new Vector3(0.028f, 0.028f, 0.012f));
            Digit(st, '5', -0.13f, brassLight);
            Digit(st, '0', -0.25f, brassLight);
            register = reg.transform;

            // ---------------- card reader ----------------
            // Front-right corner, facing the queue, card inserted in the top.
            var reader = new GameObject("CardReader");
            reader.transform.SetParent(t, false);
            reader.transform.localPosition = new Vector3(0.82f, CounterTopY, 0.24f);
            reader.transform.localRotation = Quaternion.Euler(0f, 14f, 0f);
            var ct = reader.transform;
            LowPolyKit.BoxPart(ct, "ReaderStand", charcoal, new Vector3(0f, 0.05f, 0f), new Vector3(0.08f, 0.10f, 0.08f));
            RBoxPart(ct, "ReaderBody", deepGreen, new Vector3(0f, 0.20f, 0f), new Vector3(0.21f, 0.27f, 0.07f), 0.35f, 2, new Vector3(-16f, 0f, 0f));
            LowPolyKit.BoxPart(ct, "ReaderScreen", brassLight, new Vector3(0f, 0.245f, 0.040f), new Vector3(0.15f, 0.10f, 0.012f), new Vector3(-16f, 0f, 0f));
            for (int r = 0; r < 2; r++)
                for (int c = 0; c < 3; c++)
                    LowPolyKit.BoxPart(ct, "ReaderKey", cream,
                        new Vector3(-0.05f + c * 0.05f, 0.155f - r * 0.045f, 0.048f - r * 0.013f),
                        new Vector3(0.036f, 0.028f, 0.01f), new Vector3(-16f, 0f, 0f));
            LowPolyKit.BoxPart(ct, "ReaderCard", cream, new Vector3(0f, 0.36f, -0.035f), new Vector3(0.14f, 0.09f, 0.008f), new Vector3(-16f, 0f, 0f));
            LowPolyKit.BoxPart(ct, "ReaderCardStripe", maroonLight, new Vector3(0f, 0.385f, -0.028f), new Vector3(0.14f, 0.025f, 0.01f), new Vector3(-16f, 0f, 0f));
            cardReader = reader.transform;
            return root;
        }


        // ------------------------------------------------------------------
        // Local smooth-geometry helpers (2.8.1 geometry bar: smooth-shaded
        // rounded forms, no raw flat-shaded boxes for main forms). NOTE for
        // coordinator: the character workstream is adding lathe/sphere/
        // rounded-box helpers to LowPolyKit.cs in parallel; these local ones
        // duplicate that intent so this fixture did not have to wait — merge
        // by deleting this block and repointing RBoxPart/SmoothCylPart/
        // SmoothSphere at the kit equivalents when they land.
        static readonly Dictionary<string, Mesh> _smoothMeshes = new Dictionary<string, Mesh>();

        static GameObject RBoxPart(Transform parent, string name, Material mat, Vector3 pos, Vector3 size,
            float roundness, int subdiv, Vector3 euler = default)
            => LowPolyKit.Part(parent, name, RoundedBox(size, roundness, subdiv), mat, pos, default, euler);

        static GameObject SmoothCylPart(Transform parent, string name, Material mat, Vector3 pos,
            float rTop, float rBottom, float h, int sides, Vector3 euler = default)
            => LowPolyKit.Part(parent, name, SmoothCylinder(rTop, rBottom, h, sides), mat, pos, default, euler);

        /// <summary>Rounded box: a subdivided cube blended toward its spherified
        /// form, vertices welded, normals recalculated — smooth shading rolls
        /// over every edge instead of faceting. roundness 0 = cube, 1 = ellipsoid.</summary>
        static Mesh RoundedBox(Vector3 size, float roundness, int subdiv)
        {
            string key = $"rb_{size.x:F3}_{size.y:F3}_{size.z:F3}_{roundness:F2}_{subdiv}";
            if (_smoothMeshes.TryGetValue(key, out var cached)) return cached;
            var verts = new List<Vector3>();
            var tris = new List<int>();
            var index = new Dictionary<string, int>();
            int Vert(Vector3 unit)
            {
                // cube -> sphere mapping (elliptical grid), then blend
                float x = unit.x, y = unit.y, z = unit.z;
                var sph = new Vector3(
                    x * Mathf.Sqrt(Mathf.Max(0f, 1f - y * y / 2f - z * z / 2f + y * y * z * z / 3f)),
                    y * Mathf.Sqrt(Mathf.Max(0f, 1f - z * z / 2f - x * x / 2f + z * z * x * x / 3f)),
                    z * Mathf.Sqrt(Mathf.Max(0f, 1f - x * x / 2f - y * y / 2f + x * x * y * y / 3f)));
                var b = Vector3.Lerp(unit, sph, roundness);
                var pos = new Vector3(b.x * size.x / 2f, b.y * size.y / 2f, b.z * size.z / 2f);
                string k = $"{pos.x:F4},{pos.y:F4},{pos.z:F4}";
                if (index.TryGetValue(k, out int i)) return i;
                i = verts.Count; verts.Add(pos); index[k] = i; return i;
            }
            // six faces of the unit cube, each a subdiv x subdiv grid
            var faces = new[]
            {
                (new Vector3(1,0,0), new Vector3(0,1,0), new Vector3(0,0,1)),
                (new Vector3(-1,0,0), new Vector3(0,1,0), new Vector3(0,0,-1)),
                (new Vector3(0,1,0), new Vector3(0,0,1), new Vector3(1,0,0)),
                (new Vector3(0,-1,0), new Vector3(0,0,-1), new Vector3(1,0,0)),
                (new Vector3(0,0,1), new Vector3(1,0,0), new Vector3(0,1,0)),
                (new Vector3(0,0,-1), new Vector3(-1,0,0), new Vector3(0,1,0)),
            };
            foreach (var (n, u, v) in faces)
                for (int i = 0; i < subdiv; i++)
                    for (int j = 0; j < subdiv; j++)
                    {
                        float a0 = -1f + 2f * i / subdiv, a1 = -1f + 2f * (i + 1) / subdiv;
                        float b0 = -1f + 2f * j / subdiv, b1 = -1f + 2f * (j + 1) / subdiv;
                        int q00 = Vert(n + u * a0 + v * b0), q10 = Vert(n + u * a1 + v * b0);
                        int q11 = Vert(n + u * a1 + v * b1), q01 = Vert(n + u * a0 + v * b1);
                        tris.Add(q00); tris.Add(q10); tris.Add(q11);
                        tris.Add(q00); tris.Add(q11); tris.Add(q01);
                    }
            var mesh = new Mesh { name = key };
            mesh.SetVertices(verts);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals(); // welded verts => smooth across edges
            mesh.RecalculateBounds();
            _smoothMeshes[key] = mesh;
            return mesh;
        }

        /// <summary>Lathe cylinder: smooth side normals, flat caps (separate cap verts).</summary>
        static Mesh SmoothCylinder(float rTop, float rBottom, float h, int sides)
        {
            string key = $"sc_{rTop:F3}_{rBottom:F3}_{h:F3}_{sides}";
            if (_smoothMeshes.TryGetValue(key, out var cached)) return cached;
            var verts = new List<Vector3>();
            var norms = new List<Vector3>();
            var tris = new List<int>();
            float hh = h / 2f;
            for (int i = 0; i <= sides; i++)
            {
                float a = i / (float)sides * Mathf.PI * 2f;
                var dir = new Vector3(Mathf.Sin(a), 0f, Mathf.Cos(a));
                verts.Add(new Vector3(dir.x * rBottom, -hh, dir.z * rBottom)); norms.Add(dir);
                verts.Add(new Vector3(dir.x * rTop, hh, dir.z * rTop)); norms.Add(dir);
            }
            for (int i = 0; i < sides; i++)
            {
                int b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
                tris.Add(b0); tris.Add(t1); tris.Add(t0);
                tris.Add(b0); tris.Add(b1); tris.Add(t1);
            }
            foreach (float sy in new[] { 1f, -1f })
            {
                float r = sy > 0 ? rTop : rBottom;
                if (r < 0.001f) continue;
                int centre = verts.Count;
                verts.Add(new Vector3(0f, sy * hh, 0f)); norms.Add(new Vector3(0f, sy, 0f));
                int ring = verts.Count;
                for (int i = 0; i <= sides; i++)
                {
                    float a = i / (float)sides * Mathf.PI * 2f;
                    verts.Add(new Vector3(Mathf.Sin(a) * r, sy * hh, Mathf.Cos(a) * r));
                    norms.Add(new Vector3(0f, sy, 0f));
                }
                for (int i = 0; i < sides; i++)
                {
                    if (sy > 0) { tris.Add(centre); tris.Add(ring + i); tris.Add(ring + i + 1); }
                    else { tris.Add(centre); tris.Add(ring + i + 1); tris.Add(ring + i); }
                }
            }
            var mesh = new Mesh { name = key };
            mesh.SetVertices(verts);
            mesh.SetNormals(norms);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateBounds();
            _smoothMeshes[key] = mesh;
            return mesh;
        }

        /// <summary>Smooth lathe sphere (analytic normals via welded recalc).</summary>
        static Mesh SmoothSphere(float r, int wSeg, int hSeg)
        {
            string key = $"ss_{r:F3}_{wSeg}_{hSeg}";
            if (_smoothMeshes.TryGetValue(key, out var cached)) return cached;
            var verts = new List<Vector3>();
            var norms = new List<Vector3>();
            var tris = new List<int>();
            for (int j = 0; j <= hSeg; j++)
            {
                float phi = j / (float)hSeg * Mathf.PI;
                for (int i = 0; i <= wSeg; i++)
                {
                    float th = i / (float)wSeg * Mathf.PI * 2f;
                    var dir = new Vector3(Mathf.Sin(phi) * Mathf.Sin(th), Mathf.Cos(phi), Mathf.Sin(phi) * Mathf.Cos(th));
                    verts.Add(dir * r); norms.Add(dir);
                }
            }
            for (int j = 0; j < hSeg; j++)
                for (int i = 0; i < wSeg; i++)
                {
                    int a = j * (wSeg + 1) + i, b = a + 1, c = a + wSeg + 1, d = c + 1;
                    tris.Add(a); tris.Add(c); tris.Add(b);
                    tris.Add(b); tris.Add(c); tris.Add(d);
                }
            var mesh = new Mesh { name = key };
            mesh.SetVertices(verts);
            mesh.SetNormals(norms);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateBounds();
            _smoothMeshes[key] = mesh;
            return mesh;
        }

        // Seven-segment digit built from gold blocks on the display face
        // (local screen space: digit 0.085 wide, 0.15 tall, centred on y=0).
        static void Digit(Transform parent, char d, float cx, Material mat)
        {
            // segments: a b c d e f g
            string on = d switch
            {
                '0' => "abcdef",
                '1' => "bc",
                '2' => "abged",
                '5' => "afgcd",
                _ => "",
            };
            const float w = 0.085f, h = 0.15f, th = 0.024f, z = 0.045f;
            void H(float y) => LowPolyKit.BoxPart(parent, "DigitSeg", mat, new Vector3(cx, y, z), new Vector3(w, th, 0.012f));
            void V(float x, float y) => LowPolyKit.BoxPart(parent, "DigitSeg", mat, new Vector3(cx + x, y, z), new Vector3(th, h / 2f, 0.012f));
            if (on.Contains('a')) H(h / 2f);
            if (on.Contains('g')) H(0f);
            if (on.Contains('d')) H(-h / 2f);
            // Mirrored left/right: the viewer is on the +Z side, where
            // local +X is screen-left, so the digit's visual left edge
            // (segments f/e) sits at local +w/2 and its right edge (b/c)
            // at local -w/2. Without this a '2' renders as a '5'-ish glyph
            // even with the digit order fixed.
            if (on.Contains('f')) V(w / 2f, h / 4f);
            if (on.Contains('b')) V(-w / 2f, h / 4f);
            if (on.Contains('e')) V(w / 2f, -h / 4f);
            if (on.Contains('c')) V(-w / 2f, -h / 4f);
        }
    }
}
