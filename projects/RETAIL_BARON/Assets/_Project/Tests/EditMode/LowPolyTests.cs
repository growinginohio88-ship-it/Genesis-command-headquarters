using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;
using RetailBaron.Store;
using RetailBaron.Store.LowPoly;

namespace RetailBaron.Tests
{
    /// <summary>
    /// Revamp 2.7 workstream 2 (Style 1 art) — EditMode tests for the procedural
    /// low-poly cast/fixtures. These pin the two defect fixes that ship with the new
    /// presentation: #6 (the Baron's wave arm renders IN FRONT of the torso, as pose
    /// geometry) and #5 (the register is fixed to the checkout counter — no
    /// FaceCameraYaw billboard, no StackShear), plus the spec's variant/material
    /// rules: shopper variants differ in real geometry, shelf products carry
    /// distinct silhouettes + label materials, and everything is inside the
    /// low-poly triangle budgets (characters ≤ 8k, props ≤ 3k, products ≤ 500).
    /// </summary>
    public class LowPolyTests
    {
        readonly List<GameObject> _spawned = new List<GameObject>();

        T Track<T>(T go) where T : Object
        {
            if (go is GameObject g) _spawned.Add(g);
            return go;
        }

        [TearDown]
        public void TearDown()
        {
            foreach (var g in _spawned) if (g != null) Object.DestroyImmediate(g);
            _spawned.Clear();
        }

        static Transform Find(GameObject root, string name)
        {
            foreach (var t in root.GetComponentsInChildren<Transform>(true))
                if (t.name == name) return t;
            return null;
        }

        static Bounds CombinedBounds(GameObject root)
        {
            var rs = root.GetComponentsInChildren<MeshRenderer>(true);
            Assert.IsNotEmpty(rs, "model has renderers");
            var b = rs[0].bounds;
            for (int i = 1; i < rs.Length; i++) b.Encapsulate(rs[i].bounds);
            return b;
        }

        // ------------------------------------------------------------- fix #6 (3D Baron)
        [Test]
        public void BaronWaveArmIsInFrontOfTorsoPlane()
        {
            var baron = Track(BaronModel.Build(0));
            var fig = baron.GetComponent<LowPolyFigure>();
            Assert.IsNotNull(fig);
            fig.SetPose(FigurePose.Wave);
            Assert.AreEqual(FigurePose.Wave, fig.Pose);
            Assert.IsTrue(fig.WaveArmInFrontOfTorso(),
                "fix #6: with the Wave pose applied, the waving hand must sit in front of the torso plane");
            // And the arm really is raised (not just translated): its Z-raise is large.
            float z = fig.armR.localRotation.eulerAngles.z;
            Assert.IsTrue(z > 150f && z < 230f, "wave arm is raised past vertical, euler z=" + z);
        }

        [Test]
        public void BaronCarryAndPointPosesApply()
        {
            var baron = Track(BaronModel.Build(0));
            var fig = baron.GetComponent<LowPolyFigure>();
            fig.SetPose(FigurePose.Carry);
            Assert.IsTrue(fig.carryBox.gameObject.activeSelf, "Carry pose shows the carry box");
            // Two-segment carry (2.8.1 redesign): shoulders reach -25° and the
            // ELBOWS bend -32°, landing the gloves on the box's lower front
            // corners (pinned geometrically in CarryHandsGripTheBoxSides...).
            // The old straight-arm -41°/-78° pins described the broken pose.
            Assert.AreEqual(335f, fig.armL.localRotation.eulerAngles.x, 3f);
            Assert.AreEqual(335f, fig.armR.localRotation.eulerAngles.x, 3f);
            Assert.AreEqual(328f, fig.elbowL.localRotation.eulerAngles.x, 3f, "carry elbow bend");
            Assert.AreEqual(328f, fig.elbowR.localRotation.eulerAngles.x, 3f, "carry elbow bend");
            fig.SetPose(FigurePose.Point);
            Assert.AreEqual(282f, fig.armR.localRotation.eulerAngles.x, 3f, "Point raises the right arm forward");
            Assert.Greater(fig.armR.localPosition.z, fig.torsoFrontZ, "Point arm steps in front of the torso too");
        }

        // ------------------------------------------------------------- 2.8.1 arms
        // Mark's 2.8 playtest: "People don't have arms." Root cause: the
        // builders AddComponent<LowPolyFigure> to an active root, so Awake ran
        // before armL/armR were wired and latched both shoulder bases at the
        // origin; ApplyPose then teleported the pivots to the feet. These
        // tests pin the structure that was missing: pivots AT the shoulders,
        // hands below/outside them, pivots immovable by poses, and a walk
        // swing that counter-phases the legs. (EditMode Awake timing differs
        // from play mode, which is how this shipped green — the assertions
        // below are on final pivot placement, which must hold either way.)
        static void AssertArmsAtShoulders(GameObject root, string who)
        {
            var fig = root.GetComponent<LowPolyFigure>();
            Assert.IsNotNull(fig, who + " has a LowPolyFigure");
            fig.SetPose(FigurePose.Idle);
            foreach (var (arm, side) in new[] { (fig.armL, -1f), (fig.armR, 1f) })
            {
                Assert.IsNotNull(arm, who + " arm pivot wired");
                var pivot = root.transform.InverseTransformPoint(arm.position);
                Assert.Greater(pivot.y, 1.05f,
                    who + " " + arm.name + " pivot at shoulder height, not at the feet (y=" + pivot.y + ")");
                // Friendly redesign: shoulders at human width (±0.17..0.23),
                // not the 2.8.1 nutcracker ±0.29 that Mark called horrific.
                Assert.Greater(side * pivot.x, 0.16f,
                    who + " " + arm.name + " pivot outside the torso silhouette (x=" + pivot.x + ")");
                Assert.Less(side * pivot.x, 0.24f,
                    who + " " + arm.name + " pivot at human shoulder width (x=" + pivot.x + ")");
                Transform hand = null;
                foreach (var t in arm.GetComponentsInChildren<Transform>(true))
                    if (t.name == "Hand" || t.name == "Glove") hand = t;
                Assert.IsNotNull(hand, who + " " + arm.name + " has a hand/glove child");
                // 2.8.1: the hand is a group (palm + fingers + thumb).
                Assert.IsNotEmpty(hand.GetComponentsInChildren<MeshRenderer>(true), who + " hand renders");
                var hp = root.transform.InverseTransformPoint(hand.position);
                Assert.IsTrue(hp.y > 0.35f && hp.y < 0.85f,
                    who + " " + arm.name + " hand hangs at hip height (y=" + hp.y + ")");
                Assert.Greater(side * hp.x, side * pivot.x - 0.02f,
                    who + " " + arm.name + " hand rests OUTSIDE the torso, not tucked into it (x=" + hp.x + ")");
            }
        }

        [Test]
        public void EveryFigureHasTwoArmsAtTheShouldersWithHands()
        {
            for (int age = 0; age < BaronModel.AgeCount; age++)
                for (int outfit = 0; outfit < BaronModel.OutfitCount; outfit++)
                    AssertArmsAtShoulders(Track(BaronModel.Build(age, (BaronOutfit)outfit)),
                        "Baron age" + age + " " + (BaronOutfit)outfit);
            for (int v = 0; v < ShopperModel.BodyVariantCount; v++)
            {
                AssertArmsAtShoulders(Track(ShopperModel.Build(v, 3)), "ShopperV" + v);
                AssertArmsAtShoulders(Track(ShopperModel.BuildStaff(v, 3)), "StaffV" + v);
            }
            AssertArmsAtShoulders(Track(ShopperModel.BuildManager(0)), "Manager");
            AssertArmsAtShoulders(Track(ShopperModel.BuildGuard(0)), "Guard");
            AssertArmsAtShoulders(Track(ShopperModel.BuildArchetype(
                RetailBaron.Simulation.ShopperArchetype.BigSpender, false, 0, 1)), "BigSpender");
            AssertArmsAtShoulders(Track(ShopperModel.BuildArchetype(
                RetailBaron.Simulation.ShopperArchetype.Regular, true, 1, 1)), "Thief");
        }

        [Test]
        public void ArmPivotsStayAtTheShouldersThroughEveryPose()
        {
            var baron = Track(BaronModel.Build(1, BaronOutfit.Ceremonial));
            var fig = baron.GetComponent<LowPolyFigure>();
            fig.SetPose(FigurePose.Idle);
            var baseL = fig.armL.localPosition;
            var baseR = fig.armR.localPosition;
            foreach (var pose in new[]
            {
                FigurePose.Wave, FigurePose.Carry, FigurePose.Point,
                FigurePose.PushCart, FigurePose.HatTip, FigurePose.Handoff,
                FigurePose.Idle,
            })
            {
                fig.SetPose(pose);
                // x/y are the shoulder and must never move; only z steps
                // forward for the in-front poses.
                Assert.AreEqual(baseL.x, fig.armL.localPosition.x, 0.001f, pose + " moved the left shoulder x");
                Assert.AreEqual(baseL.y, fig.armL.localPosition.y, 0.001f, pose + " moved the left shoulder y");
                Assert.AreEqual(baseR.x, fig.armR.localPosition.x, 0.001f, pose + " moved the right shoulder x");
                Assert.AreEqual(baseR.y, fig.armR.localPosition.y, 0.001f, pose + " moved the right shoulder y");
                Assert.Greater(fig.armL.localPosition.y, 1.05f, pose + " left pivot at shoulder height");
                Assert.Greater(fig.armR.localPosition.y, 1.05f, pose + " right pivot at shoulder height");
            }
            Assert.AreEqual(0f, fig.armR.localPosition.z, 0.001f, "idle returns the pivot to the shoulder plane");
        }

        [Test]
        public void WalkSwingArmsCounterPhaseTheLegs()
        {
            foreach (float phase in new[] { 0.5f, 2.0f, 3.6f, 5.1f })
            {
                LowPolyFigure.WalkSwing(phase, out float aL, out float aR, out float lL, out float lR);
                Assert.AreEqual(-Mathf.Sign(lL), Mathf.Sign(aL), "left arm opposes left leg at phase " + phase);
                Assert.AreEqual(-Mathf.Sign(lR), Mathf.Sign(aR), "right arm opposes right leg at phase " + phase);
                Assert.Greater(Mathf.Abs(aL), 5f, "arm swing is visible at phase " + phase);
            }
        }

        [Test]
        public void CarryHandsGripTheBoxSidesNotOverTheTop()
        {
            var baron = Track(BaronModel.Build(0));
            var fig = baron.GetComponent<LowPolyFigure>();
            fig.SetPose(FigurePose.Carry);
            var box = baron.transform.InverseTransformPoint(fig.carryBox.position);
            foreach (var arm in new[] { fig.armL, fig.armR })
            {
                Transform glove = null;
                foreach (var t in arm.GetComponentsInChildren<Transform>(true))
                    if (t.name == "Glove") glove = t;
                var gp = baron.transform.InverseTransformPoint(glove.position);
                Assert.Greater(Mathf.Abs(gp.x), 0.21f,
                    arm.name + " glove outside the box side (half-width 0.21), x=" + gp.x);
                Assert.Less(gp.y, box.y + 0.05f,
                    arm.name + " glove at/below box centre height, not over the top, y=" + gp.y);
                Assert.Greater(gp.z, fig.torsoFrontZ, arm.name + " glove in front of the torso");
            }
        }

        [Test]
        public void BaronAgeVariantsSilverAndBulkUp()
        {
            var young = Track(BaronModel.Build(0));
            var elder = Track(BaronModel.Build(2));
            var yM = Find(young, "Moustache").GetComponent<MeshRenderer>().sharedMaterial;
            var eM = Find(elder, "Moustache").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreNotSame(yM, eM, "elder moustache is a different (silver) material");
            Assert.AreEqual(LowPolyPalette.Silver, eM.color);
            Assert.AreEqual(LowPolyPalette.HairDark, yM.color);
            // Elder is rounder: the torso is wider.
            float yW = Find(young, "Torso").GetComponent<MeshRenderer>().bounds.size.x;
            float eW = Find(elder, "Torso").GetComponent<MeshRenderer>().bounds.size.x;
            Assert.Greater(eW, yW, "elder torso is wider (rounder with age)");
        }

        [Test]
        public void BaronHasHatMoustacheTailcoatAndBadge()
        {
            var baron = Track(BaronModel.Build(0));
            foreach (var part in new[] { "HatCrown", "HatBand", "HatBadge", "Moustache", "Torso", "CoatTail", "ChestBadge", "Tie" })
                Assert.IsNotNull(Find(baron, part), "Baron is missing " + part);
            var tie = Find(baron, "Tie").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreEqual(new Color(0.369f, 0.071f, 0.125f), tie.color,
                "the tie is burgundy — deeper than the candy-apple coat (Baron Deco)");
            Assert.LessOrEqual(LowPolyKit.TriangleCount(baron), 10000, "Baron hero budget (one on screen; crowd shoppers ≤8k, est ~4.8k)");
        }

        // ------------------------------------------------------------- fix #5 (checkout)
        [Test]
        public void RegisterIsFixedToCheckoutCounterWithNoBillboardOrShear()
        {
            var root = Track(CheckoutModel.Build(out var register, out var cardReader));
            Assert.IsNotNull(register);
            Assert.IsNotNull(cardReader);
            Assert.IsTrue(register.IsChildOf(root.transform), "register is a child of the counter");
            Assert.IsTrue(cardReader.IsChildOf(root.transform), "card reader is a child of the counter");
            Assert.AreEqual(0, root.GetComponentsInChildren<FaceCameraYaw>(true).Length,
                "fix #5: no FaceCameraYaw billboard anywhere in the checkout");
            Assert.AreEqual(0, root.GetComponentsInChildren<StackShear>(true).Length,
                "fix #5: no StackShear anywhere in the checkout");
            // Rotating the COUNTER moves the register with it; the register's local
            // transform never changes on its own.
            var localBefore = register.localPosition;
            var worldBefore = register.position;
            root.transform.localRotation = Quaternion.Euler(0, 90f, 0);
            Assert.AreEqual(localBefore, register.localPosition, "register local position is fixed to the counter");
            Assert.Greater(Vector3.Distance(worldBefore, register.position), 0.1f,
                "the register moves only because the counter itself rotated");
            Assert.LessOrEqual(LowPolyKit.TriangleCount(root), 3000, "prop triangle budget (spec ≤ 3k)");
        }


        // RB-2.8.1 (Mark: "Cash Register should look like a cash register"):
        // the register must dominate the counter and carry every cue that
        // makes it read at phone distance, inside the unchanged footprint so
        // it can be bought/placed like any other fixture.
        [Test]
        public void CheckoutRegisterReadsAsRegisterInsideItsFootprint()
        {
            var root = Track(CheckoutModel.Build(out var register, out _));
            foreach (var part in new[] { "RegisterBase", "DrawerFront", "DrawerHandle", "CoinSlot",
                                         "KeyDeck", "Key", "PrinterHousing", "Receipt", "ReceiptStrip",
                                         "Screen", "ScreenFace", "DigitSeg", "ConveyorBelt", "BellDome" })
                Assert.IsNotNull(Find(root, part), "register cue present: " + part);
            int keys = 0;
            foreach (var tr in root.GetComponentsInChildren<Transform>(true)) if (tr.name == "Key") keys++;
            Assert.AreEqual(20, keys, "5x4 chunky key grid");
            var regBounds = CombinedBounds(register.gameObject);
            Assert.Greater(regBounds.size.x, 0.8f, "register body is wide, not the 2.8 0.52m box");
            var b = CombinedBounds(root);
            Assert.LessOrEqual(b.size.x, CheckoutModel.Width + 0.02f, "footprint width unchanged (placeable/collision)");
            Assert.LessOrEqual(b.size.z, CheckoutModel.Depth + 0.02f, "footprint depth unchanged");
            Assert.Greater(b.size.y, 1.6f, "display/receipt rise well above the counter");
            Assert.LessOrEqual(b.size.y, CheckoutModel.Height + 0.02f, "height matches the documented AABB");
            Assert.LessOrEqual(LowPolyKit.TriangleCount(root), 3000, "prop triangle budget (spec \u2264 3k)");
        }

        // RB-2.8.1: cold fixtures are working sim fixtures; their art is two
        // framed glass doors + cold sign band, not the 2.8 single flat pane.
        // (The flat show-only decor freezer was removed from BuildDressing.)
        [Test]
        public void ColdFixtureHasFramedGlassDoorsAndColdSign()
        {
            foreach (var kind in new[] { RetailBaron.Simulation.FixtureKind.Fridge, RetailBaron.Simulation.FixtureKind.Freezer })
            {
                var unit = Track(ShelfUnitModel.Build(kind));
                int doors = 0;
                foreach (var tr in unit.GetComponentsInChildren<Transform>(true)) if (tr.name == "GlassDoor") doors++;
                Assert.AreEqual(2, doors, kind + " has two glass doors");
                Assert.IsNotNull(Find(unit, "DoorMullion"), kind + " centre mullion");
                Assert.IsNotNull(Find(unit, "ColdSignBand"), kind + " cold sign band");
                Assert.IsNotNull(Find(unit, "Snowflake"), kind + " snowflake cue");
                Assert.IsNotNull(Find(unit, "ColdInterior"), kind + " pale cold interior");
                Assert.LessOrEqual(LowPolyKit.TriangleCount(unit), 3000, "prop triangle budget (spec \u2264 3k)");
            }
        }

        // ------------------------------------------------------------- shoppers
        [Test]
        public void ShopperVariantsDifferInRealGeometry()
        {
            var v0 = Track(ShopperModel.Build(0, 5));
            var v1 = Track(ShopperModel.Build(1, 5));
            var v2 = Track(ShopperModel.Build(2, 5));
            int c0 = LowPolyKit.VertexCount(v0), c1 = LowPolyKit.VertexCount(v1), c2 = LowPolyKit.VertexCount(v2);
            Assert.AreNotEqual(c0, c1, "variants 0/1 differ in geometry (vertex counts " + c0 + "/" + c1 + ")");
            Assert.AreNotEqual(c1, c2, "variants 1/2 differ in geometry (vertex counts " + c1 + "/" + c2 + ")");
            Assert.AreNotEqual(c0, c2, "variants 0/2 differ in geometry (vertex counts " + c0 + "/" + c2 + ")");
            // Silhouette differences too: the skirt variant is wider at the base than the slim variant.
            Assert.AreNotEqual(CombinedBounds(v0).size, CombinedBounds(v1).size);
            // Adult scale, slightly shorter than the Baron.
            Assert.Greater(CombinedBounds(v0).size.y, 1.35f);
            Assert.Less(CombinedBounds(v0).size.y, BaronModel.HeightToHeadTop + 0.25f);
            foreach (var v in new[] { v0, v1, v2 })
                Assert.LessOrEqual(LowPolyKit.TriangleCount(v), 8000, "character triangle budget (spec ≤ 8k)");
        }

        [Test]
        public void ShopperOutfitPalettesDifferWithoutGeometryChange()
        {
            var a = Track(ShopperModel.Build(0, 0));
            var b = Track(ShopperModel.Build(0, 1));
            Assert.AreEqual(LowPolyKit.VertexCount(a), LowPolyKit.VertexCount(b),
                "same variant, different palette: geometry is identical");
            var aT = Find(a, "Torso").GetComponent<MeshRenderer>().sharedMaterial;
            var bT = Find(b, "Torso").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreNotSame(aT, bT, "different outfit palettes use different materials");
        }

        // ------------------------------------------------------------- POLISH #1 (D4): manager + guard
        [Test]
        public void ManagerIsLowPolyWithGoldApronAndLedger()
        {
            var mgr = Track(ShopperModel.BuildManager(0));
            var fig = mgr.GetComponent<LowPolyFigure>();
            Assert.IsNotNull(fig, "the manager is a low-poly figure, not a slice-stack puppet");
            Assert.AreEqual(0, mgr.GetComponentsInChildren<PuppetRig>(true).Length,
                "D4: no puppet rig anywhere in the manager");
            // His distinguishing props are real geometry in palette materials.
            var apron = Find(mgr, "GoldApron");
            Assert.IsNotNull(apron, "manager wears the gold apron panel");
            Assert.AreSame(LowPolyPalette.GoldMat, apron.GetComponent<MeshRenderer>().sharedMaterial,
                "the apron is the shared palette gold, not a tint");
            var board = Find(mgr, "Ledger");
            Assert.IsNotNull(board, "manager carries his ledger");
            Assert.AreSame(LowPolyPalette.MaroonMat, board.GetComponent<MeshRenderer>().sharedMaterial);
            var page = Find(mgr, "LedgerPage");
            Assert.IsNotNull(page, "the ledger has its cream page");
            Assert.AreSame(LowPolyPalette.CreamMat, page.GetComponent<MeshRenderer>().sharedMaterial);
            // Distinct from staff dress: the manager's torso is cream, the
            // cashiers' is candy red (BuildStaff) — they read differently.
            var torso = Find(mgr, "Torso").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreEqual(LowPolyPalette.Cream, torso.color, "manager torso is the cream waistcoat");
            var staff = Track(ShopperModel.BuildStaff(0, 0));
            var staffTorso = Find(staff, "Torso").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreEqual(ShopperModel.StaffRed, staffTorso.color, "staff torso is candy red — the two roles differ");
            Assert.LessOrEqual(LowPolyKit.TriangleCount(mgr), 8000, "character triangle budget (spec ≤ 8k)");
        }

        [Test]
        public void GuardIsLowPolyWithCapBadgeAndNavyUniform()
        {
            var guard = Track(ShopperModel.BuildGuard(1));
            var fig = guard.GetComponent<LowPolyFigure>();
            Assert.IsNotNull(fig, "the guard is a low-poly figure, not a slice-stack puppet");
            Assert.AreEqual(0, guard.GetComponentsInChildren<PuppetRig>(true).Length,
                "D4: no puppet rig anywhere in the guard");
            var cap = Find(guard, "GuardCap");
            Assert.IsNotNull(cap, "guard wears a real cap");
            Assert.AreSame(LowPolyPalette.Mat(ShopperModel.GuardNavy), cap.GetComponent<MeshRenderer>().sharedMaterial,
                "the cap is the shared navy uniform material");
            Assert.IsNotNull(Find(guard, "GuardCapBrim"), "the cap has its brim");
            var badge = Find(guard, "GuardBadge");
            Assert.IsNotNull(badge, "guard wears the gold badge");
            Assert.AreSame(LowPolyPalette.GoldMat, badge.GetComponent<MeshRenderer>().sharedMaterial);
            var torso = Find(guard, "Torso").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreEqual(ShopperModel.GuardNavy, torso.color, "the uniform is navy — he reads as security, not a shopper");
            Assert.LessOrEqual(LowPolyKit.TriangleCount(guard), 8000, "character triangle budget (spec ≤ 8k)");
        }

        // ------------------------------------------------------------- shelves + products
        [Test]
        public void ShelfUnitIsFourBoardsMaroonGoldCream()
        {
            var shelf = Track(ShelfUnitModel.Build(RetailBaron.Simulation.FixtureKind.OpenShelf));
            Assert.AreEqual(4, ShelfUnitModel.BoardHeights.Length);
            for (int i = 0; i < 4; i++) Assert.IsNotNull(Find(shelf, "Board" + i), "board " + i);
            Assert.IsNotNull(Find(shelf, "EndCapCart"), "crowned-cart end-cap");
            var header = Find(shelf, "Header").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreEqual(LowPolyPalette.Maroon, header.color);
            var board = Find(shelf, "Board0").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreEqual(LowPolyPalette.Cream, board.color);
            var trim = Find(shelf, "BoardTrim0").GetComponent<MeshRenderer>().sharedMaterial;
            Assert.AreEqual(LowPolyPalette.Gold, trim.color);
            Assert.Greater(CombinedBounds(shelf).size.y, 1.6f, "shelf is taller than the characters");
            Assert.LessOrEqual(LowPolyKit.TriangleCount(shelf), 3000, "prop triangle budget (spec ≤ 3k)");
        }

        [Test]
        public void ShelfProductsUseDistinctLabelMaterialsPerProduct()
        {
            var cereal = Track(ShelfUnitModel.BuildProduct("cereal", "#f59e0b"));
            var soda = Track(ShelfUnitModel.BuildProduct("soda", "#38bdf8"));
            var apples = Track(ShelfUnitModel.BuildProduct("apples", "#ef4444"));
            // Every product carries ITS OWN label colour's material.
            AssertProductHasLabel(cereal, "#f59e0b");
            AssertProductHasLabel(soda, "#38bdf8");
            AssertProductHasLabel(apples, "#ef4444");
            // And those materials are distinct objects.
            Assert.AreNotSame(LowPolyPalette.LabelMat(new Color(0.96f, 0.62f, 0.04f)),
                              LowPolyPalette.LabelMat(new Color(0.22f, 0.75f, 0.97f)));
        }

        static void AssertProductHasLabel(GameObject product, string hex)
        {
            var want = LowPolyPalette.LabelMat(LowPolyPalette.ParseHex(hex, Color.white));
            foreach (var r in product.GetComponentsInChildren<MeshRenderer>(true))
                if (r.sharedMaterial == want) return;
            Assert.Fail("product is missing its label material " + hex);
        }

        [Test]
        public void ShelfProductSilhouettesDifferByKind()
        {
            var cereal = Track(ShelfUnitModel.BuildProduct("cereal", "#f59e0b"));
            var can = Track(ShelfUnitModel.BuildProduct("soda", "#38bdf8"));
            var loaf = Track(ShelfUnitModel.BuildProduct("bread", "#d97706"));
            var crate = Track(ShelfUnitModel.BuildProduct("apples", "#ef4444"));
            var sizes = new HashSet<Vector3>();
            foreach (var p in new[] { cereal, can, loaf, crate })
            {
                var s = CombinedBounds(p).size;
                sizes.Add(new Vector3(Mathf.Round(s.x * 50f), Mathf.Round(s.y * 50f), Mathf.Round(s.z * 50f)));
                Assert.LessOrEqual(LowPolyKit.TriangleCount(p), 500, "product triangle budget (spec ≤ 500)");
            }
            Assert.GreaterOrEqual(sizes.Count, 3, "at least 3 distinct product silhouettes among cereal/can/bread/crate");
        }


        // ------------------------------------------------------------- 2.8.1 smooth redesign
        [Test]
        public void FiguresAreSmoothShadedWithReadableFaces()
        {
            var baron = Track(BaronModel.Build(0));
            foreach (var part in new[] { "HeadMesh", "Torso", "Eye", "EyeWhite", "Brow", "Nose",
                                         "Ear", "Smile", "Monocle", "MonocleLens", "Waistcoat", "Lapel" })
                Assert.IsNotNull(Find(baron, part), "Baron is missing " + part);
            // Smooth shading by construction: shared vertices, so the head mesh
            // has FEWER vertices than triangles (flat shading needs 3 per tri).
            var head = Find(baron, "HeadMesh").GetComponent<MeshFilter>().sharedMesh;
            Assert.Less(head.vertexCount, head.triangles.Length / 3,
                "head is a shared-vertex smooth mesh, not flat-shaded facets");
            var torso = Find(baron, "Torso").GetComponent<MeshFilter>().sharedMesh;
            Assert.Less(torso.vertexCount, torso.triangles.Length / 3, "torso is smooth too");
            // Two-segment limbs are wired on every figure.
            var fig = baron.GetComponent<LowPolyFigure>();
            Assert.IsNotNull(fig.elbowL); Assert.IsNotNull(fig.elbowR);
            Assert.IsNotNull(fig.kneeL); Assert.IsNotNull(fig.kneeR);
            var shopper = Track(ShopperModel.Build(0, 2));
            foreach (var part in new[] { "Eye", "Brow", "Nose", "Smile", "Ear", "HairBob" })
                Assert.IsNotNull(Find(shopper, part), "shopper is missing " + part);
        }



        [Test]
        public void FriendlyProportionsHeadsTall()
        {
            // Mark on 2.8.1: "those faces are freaky. Scary. Kids will hate
            // it. Lets try and get the proportions right at least." Pin the
            // friendly proportions: adults 5.5-6.5 heads tall, head width
            // sane, fingertips near mid-thigh (not at the knees).
            foreach (var (root, who) in new[]
            {
                (Track(BaronModel.Build(0)), "Baron"),
                (Track(ShopperModel.Build(0, 2)), "Shopper"),
                (Track(ShopperModel.BuildStaff(1, 2)), "Cashier"),
            })
            {
                var head = Find(root, "HeadMesh").GetComponent<MeshRenderer>().bounds;
                var all = CombinedBounds(root);
                // Hat adds height on the Baron; measure head-top from the
                // head mesh itself for the ratio denominator check instead:
                float headsTall = head.max.y / head.size.y;
                Assert.IsTrue(headsTall > 5.3f && headsTall < 6.6f,
                    who + " is " + headsTall.ToString("0.0") + " heads tall (want ~5.6-5.9)");
                Assert.Less(head.size.x, 0.26f, who + " head width sane (" + head.size.x + ")");
                Assert.Greater(all.size.y, 1.35f, who + " adult height kept");
            }
        }

        [Test]
        public void StaffRolesReadDifferently()
        {
            var cashier = Track(ShopperModel.BuildCashier(0, 1));
            var stocker = Track(ShopperModel.BuildStocker(0, 1));
            // Same candy-red uniform top, different aprons (cream vs walnut).
            Assert.AreEqual(ShopperModel.StaffRed,
                Find(cashier, "Torso").GetComponent<MeshRenderer>().sharedMaterial.color);
            Assert.AreEqual(ShopperModel.StaffRed,
                Find(stocker, "Torso").GetComponent<MeshRenderer>().sharedMaterial.color);
            Assert.AreNotSame(Find(cashier, "Apron").GetComponent<MeshRenderer>().sharedMaterial,
                              Find(stocker, "Apron").GetComponent<MeshRenderer>().sharedMaterial,
                "cashier cream apron vs stocker walnut apron");
            Assert.IsNotNull(Find(cashier, "Neckerchief"), "cashier wears the neckerchief");
            Assert.IsNotNull(Find(stocker, "CapTop"), "stocker wears the work cap");
            Assert.IsNotNull(Find(cashier, "NameBadge"), "cashier name badge");
            AssertArmsAtShoulders(cashier, "Cashier");
            AssertArmsAtShoulders(stocker, "Stocker");
        }

        [Test]
        public void ProductKindMappingCoversTheSpecSet()
        {
            Assert.AreEqual(ProductKind.CerealBox, ProductKinds.For("cereal"));
            Assert.AreEqual(ProductKind.MilkCarton, ProductKinds.For("cheese"));
            Assert.AreEqual(ProductKind.BreadLoaf, ProductKinds.For("bread"));
            Assert.AreEqual(ProductKind.Can, ProductKinds.For("soda"));
            Assert.AreEqual(ProductKind.ProduceCrate, ProductKinds.For("apples"));
            Assert.AreEqual(ProductKind.FrozenBox, ProductKinds.For("icecream"));
        }
    }
}
