using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;
using RetailBaron.Simulation;
using RetailBaron.Store;
using RetailBaron.Store.LowPoly;

namespace RetailBaron.Tests
{
    /// <summary>
    /// Revamp 2.8 workstream 1 (CHARACTERS — Mark's top priority) — EditMode pins:
    ///   * The Baron exists as 3 ages × 4 outfits = 12 real model variants; every
    ///     outfit carries signature GEOMETRY the others don't (bowler vs top hat,
    ///     epaulettes/sash/medals, fur/scarf/earmuffs/mug, apron badge + price tag);
    ///     no cane at any age; the wave AND hat-tip arms sit IN FRONT of the torso
    ///     across ALL 12 variants (fix #6, incl. the puppet HatTip gap — rig side
    ///     is pinned by code symmetry with Wave in PuppetRig).
    ///   * The shopper family axes meet their documented minimums: 3 body/hair
    ///     geometry variants, ≥8 outfit top palettes, ≥3 skins — geometry differs
    ///     by variant, materials by palette, never a whole-figure wash.
    ///   * Archetype silhouettes are distinct builder outputs: BigSpender (top hat
    ///     + gold chain + plumper torso), Thief (hood + mask, real dark materials),
    ///     Browser (glasses), Hurried (satchel), Family (child companion), Regular
    ///     (none of the above).
    ///   * PersonAnimator's clip vocabulary drives the low-poly poses in the
    ///     shipped path (CarryBox→Carry, WalkWithBasket→PushCart, Scan→Handoff,
    ///     BrowseAndPick→Point, BaronCelebrate→HatTip for the Baron).
    /// </summary>
    public class CharacterFamily28Tests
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

        static bool Has(GameObject root, string name) => Find(root, name) != null;

        static Bounds CombinedBounds(GameObject root)
        {
            var rs = root.GetComponentsInChildren<MeshRenderer>(true);
            Assert.IsNotEmpty(rs);
            var b = rs[0].bounds;
            for (int i = 1; i < rs.Length; i++) b.Encapsulate(rs[i].bounds);
            return b;
        }

        // ------------------------------------------------------------- the Baron: 3 ages × 4 outfits
        [Test]
        public void BaronAllTwelveAgeOutfitVariantsBuildWithAnchorsAndNoCane()
        {
            Assert.AreEqual(3, BaronModel.AgeCount);
            Assert.AreEqual(4, BaronModel.OutfitCount);
            for (int age = 0; age < 3; age++)
                foreach (BaronOutfit outfit in System.Enum.GetValues(typeof(BaronOutfit)))
                {
                    var b = Track(BaronModel.Build(age, outfit));
                    foreach (var part in new[] { "Moustache", "MoustacheEnd", "Torso", "CoatTail", "ChestBadge", "Tie", "Brow", "Glove" })
                        Assert.IsNotNull(Find(b, part), $"age {age} outfit {outfit} missing {part}");
                    Assert.IsNull(Find(b, "Cane"), "the Baron NEVER carries a cane (master rule)");
                    Assert.LessOrEqual(LowPolyKit.TriangleCount(b), 10000, "Baron placeholder hero budget (one on screen; real-character budget in CharacterPipeline)");
                    var tie = Find(b, "Tie").GetComponent<MeshRenderer>().sharedMaterial;
                    Assert.AreEqual(new Color(0.369f, 0.071f, 0.125f), tie.color, "burgundy tie in every variant");
                }
        }

        [Test]
        public void BaronOutfitsDifferInRealGeometry()
        {
            var classic = Track(BaronModel.Build(0, BaronOutfit.Classic));
            var shop = Track(BaronModel.Build(0, BaronOutfit.Shopkeeper));
            var cere = Track(BaronModel.Build(0, BaronOutfit.Ceremonial));
            var winter = Track(BaronModel.Build(0, BaronOutfit.WinterMarket));

            // Classic: top hat, no outfit extras.
            Assert.IsTrue(Has(classic, "HatCrown") && Has(classic, "HatBand"));
            Assert.IsFalse(Has(classic, "BowlerCrown") || Has(classic, "Epaulette") || Has(classic, "ScarfTail") || Has(classic, "Apron"));

            // Shopkeeper: BOWLER (no top hat), apron + crowned-cart apron badge + price tag.
            Assert.IsTrue(Has(shop, "BowlerCrown") && Has(shop, "BowlerBrim"));
            Assert.IsFalse(Has(shop, "HatCrown"), "shopkeeper wears the bowler, not the top hat");
            Assert.IsTrue(Has(shop, "Apron") && Has(shop, "ApronBadge") && Has(shop, "PriceTag"));

            // Ceremonial: epaulettes, sash, medals, waist braid — over the top hat.
            Assert.IsTrue(Has(cere, "HatCrown"));
            Assert.IsTrue(Has(cere, "Epaulette") && Has(cere, "EpauletteFringe") && Has(cere, "Sash") && Has(cere, "Medal") && Has(cere, "WaistBraid"));
            Assert.IsFalse(Has(cere, "Apron"));

            // Winter Market: fur band (not the gold band), fur collar/cuffs, scarf, earmuffs, cocoa mug.
            Assert.IsTrue(Has(winter, "HatFurBand") && Has(winter, "FurCollar") && Has(winter, "FurCuff") && Has(winter, "ScarfTail") && Has(winter, "Earmuff") && Has(winter, "CocoaMug"));
            Assert.IsFalse(Has(winter, "HatBand"), "winter swaps the gold band for fur");

            // All four are genuinely different models, not one model re-tinted.
            var counts = new HashSet<int>
            {
                LowPolyKit.VertexCount(classic), LowPolyKit.VertexCount(shop),
                LowPolyKit.VertexCount(cere), LowPolyKit.VertexCount(winter),
            };
            Assert.AreEqual(4, counts.Count, "the four outfits have four distinct geometries");
        }

        [Test]
        public void BaronAgesProgressYoungMiddleElder()
        {
            var young = Track(BaronModel.Build(0, BaronOutfit.Classic));
            var middle = Track(BaronModel.Build(1, BaronOutfit.Classic));
            var elder = Track(BaronModel.Build(2, BaronOutfit.Classic));
            // Middle: grey temples + greying moustache ends over dark hair.
            Assert.IsTrue(Has(middle, "TempleGrey"), "middle age greys at the temples");
            Assert.AreEqual(LowPolyPalette.HairGrey,
                Find(middle, "MoustacheEnd").GetComponent<MeshRenderer>().sharedMaterial.color);
            Assert.AreEqual(LowPolyPalette.HairDark,
                Find(middle, "Moustache").GetComponent<MeshRenderer>().sharedMaterial.color,
                "middle moustache bar is still dark — only the ends grey");
            Assert.IsFalse(Has(young, "TempleGrey"));
            // Elder: fully silver + rounder face AND torso than young.
            Assert.AreEqual(LowPolyPalette.Silver,
                Find(elder, "Moustache").GetComponent<MeshRenderer>().sharedMaterial.color);
            float yFace = Find(young, "HeadMesh").GetComponent<MeshRenderer>().bounds.size.x;
            float eFace = Find(elder, "HeadMesh").GetComponent<MeshRenderer>().bounds.size.x;
            Assert.Greater(eFace, yFace, "elder face is rounder/wider");
            float yT = Find(young, "Torso").GetComponent<MeshRenderer>().bounds.size.x;
            float eT = Find(elder, "Torso").GetComponent<MeshRenderer>().bounds.size.x;
            Assert.Greater(eT, yT, "elder torso is rounder");
        }

        [Test]
        public void BaronWaveAndHatTipArmsAreInFrontAcrossAllVariants()
        {
            for (int age = 0; age < 3; age++)
                foreach (BaronOutfit outfit in System.Enum.GetValues(typeof(BaronOutfit)))
                {
                    var b = Track(BaronModel.Build(age, outfit));
                    var fig = b.GetComponent<LowPolyFigure>();
                    fig.SetPose(FigurePose.Wave);
                    Assert.IsTrue(fig.WaveArmInFrontOfTorso(), $"wave arm behind torso: age {age} {outfit}");
                    fig.SetPose(FigurePose.HatTip);
                    Assert.Greater(fig.armR.localPosition.z, fig.torsoFrontZ,
                        $"hat-tip arm must step in front of the torso: age {age} {outfit}");
                    Assert.Greater(fig.head.localRotation.eulerAngles.x, 5f, "hat-tip dips the head");
                    fig.SetPose(FigurePose.Handoff);
                    Assert.Greater(fig.armR.localPosition.z, fig.torsoFrontZ, "handoff arm reaches forward");
                }
        }

        [Test]
        public void PersonAnimatorClipsDriveLowPolyPoses()
        {
            var baron = Track(BaronModel.Build(0, BaronOutfit.Classic));
            var anim = baron.AddComponent<PersonAnimator>();
            var fig = baron.GetComponent<LowPolyFigure>();
            anim.Play("CarryBox");
            Assert.AreEqual(FigurePose.Carry, fig.Pose);
            anim.Play("WalkWithBasket");
            Assert.AreEqual(FigurePose.PushCart, fig.Pose);
            anim.Play("Scan");
            Assert.AreEqual(FigurePose.Handoff, fig.Pose);
            anim.Play("BrowseAndPick");
            Assert.AreEqual(FigurePose.Point, fig.Pose);
            anim.Play("Walk");
            Assert.AreEqual(FigurePose.Auto, fig.Pose, "locomotion releases held poses back to Auto");
            anim.React("BaronCelebrate", 1.6f);
            Assert.AreEqual(FigurePose.HatTip, fig.Pose, "the Baron's celebrate IS the hat-tip on the 3D figure");
        }

        // ------------------------------------------------------------- the shopper family
        [Test]
        public void ShopperFamilyAxesMeetDocumentedMinimums()
        {
            Assert.AreEqual(3, ShopperModel.BodyVariantCount);
            Assert.GreaterOrEqual(ShopperModel.TopPaletteCount, 8);
            Assert.GreaterOrEqual(ShopperModel.BottomPaletteCount, 6);
            Assert.GreaterOrEqual(ShopperModel.SkinCount, 3);
            Assert.GreaterOrEqual(ShopperModel.HairCount, 4);
            // The palette axis is real: palettes 0..7 give eight distinct top materials.
            var tops = new HashSet<Material>();
            for (int p = 0; p < 8; p++)
            {
                var s = Track(ShopperModel.Build(0, p));
                tops.Add(Find(s, "Torso").GetComponent<MeshRenderer>().sharedMaterial);
            }
            Assert.AreEqual(8, tops.Count, "eight outfit palettes, eight top materials");
            // The skin axis is real too: palettes stepping the skin bits differ.
            var skins = new HashSet<Material>();
            for (int p = 0; p < 3; p++)
            {
                var s = Track(ShopperModel.Build(0, p << 2));
                skins.Add(Find(s, "HeadMesh").GetComponent<MeshRenderer>().sharedMaterial);
            }
            Assert.AreEqual(3, skins.Count, "three skin tones across the family");
        }

        [Test]
        public void ArchetypeSilhouettesAreDistinctBuilderOutputs()
        {
            var regular = Track(ShopperModel.BuildArchetype(ShopperArchetype.Regular, false, 0, 5));
            var spender = Track(ShopperModel.BuildArchetype(ShopperArchetype.BigSpender, false, 0, 5));
            var thief = Track(ShopperModel.BuildArchetype(ShopperArchetype.Regular, true, 0, 5));
            var browser = Track(ShopperModel.BuildArchetype(ShopperArchetype.Browser, false, 0, 5));
            var hurried = Track(ShopperModel.BuildArchetype(ShopperArchetype.Hurried, false, 0, 5));
            var family = Track(ShopperModel.BuildArchetype(ShopperArchetype.Family, false, 0, 5));

            // Signature geometry per archetype — and ONLY there.
            Assert.IsTrue(Has(spender, "SpenderHatCrown") && Has(spender, "GoldChain") && Has(spender, "GoldMedallion"));
            Assert.IsTrue(Has(thief, "ThiefHood") && Has(thief, "ThiefMask"));
            Assert.IsTrue(Has(browser, "GlassesFrame") && Has(browser, "GlassesBridge"));
            Assert.IsTrue(Has(hurried, "Satchel") && Has(hurried, "SatchelStrap"));
            Assert.IsTrue(Has(family, "ChildCompanion"));
            foreach (var sig in new[] { "SpenderHatCrown", "ThiefHood", "GlassesFrame", "Satchel", "ChildCompanion" })
                Assert.IsFalse(Has(regular, sig), "regular carries no archetype signature: " + sig);

            // Distinct geometry (vertex counts) for the three headline archetypes.
            int rV = LowPolyKit.VertexCount(regular), sV = LowPolyKit.VertexCount(spender), tV = LowPolyKit.VertexCount(thief);
            Assert.AreNotEqual(rV, sV); Assert.AreNotEqual(rV, tV); Assert.AreNotEqual(sV, tV);

            // BigSpender reads bigger: plumper + taller than the same regular build.
            Assert.Greater(CombinedBounds(spender).size.x, CombinedBounds(regular).size.x, "spender is broader");
            Assert.Greater(CombinedBounds(spender).size.y, CombinedBounds(regular).size.y, "spender stands taller (hat)");

            // The thief is built from real dark materials — his torso material IS
            // the charcoal, in the shared library, not a property-block wash.
            var thiefTorso = Find(thief, "Torso").GetComponent<MeshRenderer>();
            Assert.AreEqual(new Color(0.13f, 0.13f, 0.16f), thiefTorso.sharedMaterial.color);
            Assert.AreSame(LowPolyPalette.Mat(new Color(0.13f, 0.13f, 0.16f)), thiefTorso.sharedMaterial,
                "thief materials come from the shared palette cache (built, not washed)");
            foreach (var go in new[] { regular, spender, thief, browser, hurried })
                Assert.LessOrEqual(LowPolyKit.TriangleCount(go), 8000, "character triangle budget");
            // Family is TWO figures (adult + child companion) — budget per figure.
            Assert.LessOrEqual(LowPolyKit.TriangleCount(family), 13000, "family = two figures");
        }

        [Test]
        public void StaffBuildsKeepTheirRolesDistinct()
        {
            var cashier = Track(ShopperModel.BuildStaff(0, 1));
            var mgr = Track(ShopperModel.BuildManager(0));
            var guard = Track(ShopperModel.BuildGuard(0));
            Assert.AreNotEqual(
                Find(cashier, "Torso").GetComponent<MeshRenderer>().sharedMaterial,
                Find(mgr, "Torso").GetComponent<MeshRenderer>().sharedMaterial,
                "manager (cream waistcoat) and cashier (maroon) read differently");
            Assert.IsTrue(Has(mgr, "Ledger") && Has(mgr, "GoldApron"));
            Assert.IsTrue(Has(guard, "GuardCap") && Has(guard, "GuardBadge"));
            // Every staff figure answers the same animation contract.
            foreach (var go in new[] { cashier, mgr, guard })
            {
                var fig = go.GetComponent<LowPolyFigure>();
                Assert.IsNotNull(fig);
                fig.SetPose(FigurePose.Wave);
                Assert.IsTrue(fig.WaveArmInFrontOfTorso(), go.name + " wave arm in front");
            }
        }
    }
}
