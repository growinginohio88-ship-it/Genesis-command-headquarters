using System.Collections.Generic;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;

namespace RetailBaron.Tests
{
    /// <summary>
    /// RB-2.8.4 Baron Hero invariants: verifies the bespoke icon-faithful
    /// Baron prefab carries every tailored skinned mesh, real eyelid blink
    /// blendshapes, RB/BaronHero shader, zero missing refs, and zero canes.
    /// </summary>
    public class BaronHero284Tests
    {
        const string PrefabPath = "Assets/_Project/Resources/Cast282/Baron.prefab";

        [Test]
        public void BaronHeroPrefabHasAllTailoredPartsAndBlinkShapes()
        {
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(PrefabPath);
            Assert.IsNotNull(prefab, "Baron.prefab must exist at " + PrefabPath);

            var smrs = prefab.GetComponentsInChildren<SkinnedMeshRenderer>(true);
            var names = new HashSet<string>();
            SkinnedMeshRenderer body0 = null;
            foreach (var smr in smrs)
            {
                Assert.IsNotNull(smr.sharedMesh, $"SMR {smr.name} must have a valid mesh");
                Assert.Greater(smr.sharedMesh.vertexCount, 0, $"SMR {smr.name} mesh must be non-empty");
                Assert.IsNotNull(smr.sharedMaterial, $"SMR {smr.name} must have a valid material");
                names.Add(smr.name);
                if (smr.name == "Ch01_Body_LOD0") body0 = smr;
            }

            string[] required =
            {
                "Ch01_Body_LOD0", "BaronHair_LOD0", "BaronHat_LOD0", "BaronHatBand_LOD0",
                "BaronMonocle_LOD0", "BaronMonocleGlass_LOD0", "BaronShirt_LOD0", "BaronTie_LOD0",
                "BaronWaistcoat_LOD0", "BaronCoat_LOD0", "BaronLapels_LOD0", "BaronGold_LOD0",
                "BaronPocketSquare_LOD0", "BaronPants_LOD0", "BaronShoes_LOD0", "BaronSocks_LOD0",
            };
            foreach (var req in required)
                Assert.IsTrue(names.Contains(req), "Missing tailored 2.8.4 Baron mesh: " + req);

            Assert.IsNotNull(body0, "Ch01_Body_LOD0 missing");
            Assert.AreEqual("RB/BaronHero", body0.sharedMaterial.shader.name, "Baron body must use RB/BaronHero");
            Assert.GreaterOrEqual(body0.sharedMesh.GetBlendShapeIndex("Eye_Blink_L"), 0, "Eye_Blink_L blendshape required");
            Assert.GreaterOrEqual(body0.sharedMesh.GetBlendShapeIndex("Eye_Blink_R"), 0, "Eye_Blink_R blendshape required");

            foreach (var tr in prefab.GetComponentsInChildren<Transform>(true))
                Assert.IsFalse(tr.name.ToLowerInvariant().Contains("cane"), "Baron must NEVER carry a cane");
        }

        [Test]
        public void AllCast282PrefabsHaveValidScriptsAndNoMissingBehaviours()
        {
            var guids = AssetDatabase.FindAssets("t:Prefab", new[] { "Assets/_Project/Resources/Cast282" });
            Assert.GreaterOrEqual(guids.Length, 34, "expected all 34 Cast282 prefabs");
            foreach (var guid in guids)
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                var go = AssetDatabase.LoadAssetAtPath<GameObject>(path);
                Assert.IsNotNull(go, "could not load " + path);
                int missing = GameObjectUtility.GetMonoBehavioursWithMissingScriptCount(go);
                Assert.AreEqual(0, missing, $"{path} has {missing} missing MonoBehaviour script(s)");
                Assert.IsNotNull(go.GetComponent<RetailBaron.Characters.CharacterLifeLayer>(), path + " missing CharacterLifeLayer");
                Assert.IsNotNull(go.GetComponent<RetailBaron.Characters.CharacterAnimatorDriver>(), path + " missing CharacterAnimatorDriver");
            }
        }

        [Test]
        public void JanitorResolvesToRealCast282Prefab()
        {
            for (int i = 0; i < 3; i++)
            {
                string variant = RetailBaron.Characters.Cast282.JanitorFor(i);
                var prefab = Resources.Load<GameObject>("Cast282/" + variant);
                Assert.IsNotNull(prefab, "Janitor variant must resolve to a real Cast282 prefab: " + variant);
            }
        }

        [Test]
        public void SidewalkLampsNeverBlockEntranceAwning()
        {
            var e = RetailBaron.Simulation.EconomyDefaults.Create();
            foreach (var tier in e.tiers)
            {
                var r = RetailBaron.Simulation.ExpansionSections.BaseRect(tier.floorSize);
                var anchors = RetailBaron.Simulation.ExpansionSections.ExteriorLampAnchors(r);
                Assert.IsNotEmpty(anchors);
                foreach (var a in anchors)
                    Assert.GreaterOrEqual(System.Math.Abs(a.x - (-3.6f)), 1.60f,
                        $"Lamp at x={a.x:0.00} blocks entrance doorway (-3.6) at floorSize {tier.floorSize}");
            }
        }

        [Test]
        public void EffectiveCleanlinessReflectsActiveFloorMesses()
        {
            var s = RetailBaron.Simulation.StoreSimulation.NewGameClassic(
                RetailBaron.Simulation.EconomyDefaults.Create(), new RetailBaron.Simulation.SystemRandom(42));
            s.Cleanliness = 100f;
            Assert.AreEqual(100f, s.EffectiveCleanliness, 0.01f);
            var m = s.SpawnMess(new RetailBaron.Simulation.Vec2(0, 0), RetailBaron.Simulation.MessKind.Spill);
            Assert.IsNotNull(m);
            Assert.Less(s.EffectiveCleanliness, 100f, "active mess must reduce EffectiveCleanliness below 100%");
            s.CleanMess(m);
            Assert.AreEqual(100f, s.EffectiveCleanliness, 0.01f, "cleaning restores EffectiveCleanliness");
        }

        [Test]
        public void ArtCatalogRivalsExcludeLod1AndAssembledScenes()
        {
            var cat = AssetDatabase.LoadAssetAtPath<RetailBaron.Data.ArtCatalog>(
                "Assets/_Project/Data/ArtCatalog.asset");
            Assert.IsNotNull(cat, "ArtCatalog.asset");
            Assert.IsNotNull(cat.rivals);
            foreach (var r in cat.rivals)
            {
                if (r == null || r.fixtures == null) continue;
                Assert.Greater(r.fixtures.Length, 0, "rival should keep live aisle fixtures: " + r.rivalId);
                foreach (var f in r.fixtures)
                {
                    Assert.IsNotNull(f, "null rival fixture in " + r.rivalId);
                    Assert.IsFalse(f.name.EndsWith("_LOD1", System.StringComparison.OrdinalIgnoreCase),
                        "duplicate LOD1 in rival fixtures: " + f.name);
                    Assert.IsFalse(f.name.IndexOf("Store_Assembled", System.StringComparison.OrdinalIgnoreCase) >= 0,
                        "whole assembled store should not be placed as an aisle fixture: " + f.name);
                }
            }
        }

        [Test]
        public void Proto2AtlasPackablesAreLeanAndDeduplicated()
        {
            var atlas = AssetDatabase.LoadAssetAtPath<UnityEngine.U2D.SpriteAtlas>(
                "Assets/_Project/Art/Proto2/Proto2Atlas.spriteatlas");
            Assert.IsNotNull(atlas, "Proto2Atlas.spriteatlas");
            var packables = UnityEditor.U2D.SpriteAtlasExtensions.GetPackables(atlas);
            Assert.IsNotNull(packables);
            Assert.Greater(packables.Length, 30, "live UI/product/tray icons remain packed");
            Assert.LessOrEqual(packables.Length, 90,
                "Proto2Atlas must stay pruned of legacy 2D puppet sprites (was 715 entries / 45 MB)");
        }

        [Test]
        public void NoticeStackReclaimsSpaceWhenBottleneckHidden()
        {
            var withBn = RetailBaron.UI.HudLayout27.NoticeStack(true, false, false, false, true);
            var withoutBn = RetailBaron.UI.HudLayout27.NoticeStack(false, false, false, false, true);
            Assert.AreEqual(2, withBn.Count);
            Assert.AreEqual(1, withoutBn.Count);
            Assert.AreEqual("demand", withoutBn[0].Id);
            Assert.Greater(withoutBn[0].Top, withBn[1].Top + 40f,
                "hiding bottleneck shifts demand upward and reclaims vertical store space");
        }
    }
}
