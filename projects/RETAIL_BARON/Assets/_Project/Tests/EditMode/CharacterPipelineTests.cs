using NUnit.Framework;
using RetailBaron.Characters;
using UnityEngine;

namespace RetailBaron.Tests.EditMode
{
    /// <summary>Character-pipeline contract tests (Mark's direction change:
    /// real CC4/MPFB characters on Humanoid rigs; procedural cast is the
    /// placeholder). Pins the drop-in paths, palette slot classification,
    /// blink envelope, and perf budget constants.</summary>
    public class CharacterPipelineTests
    {
        [Test]
        public void DropInPathsGateTheImportPreset()
        {
            Assert.IsTrue(CharacterPipeline.IsCharacterAssetPath(
                "Assets/_Project/Characters/Incoming/Baron_CC4.fbx"));
            Assert.IsTrue(CharacterPipeline.IsCharacterAssetPath(
                "Assets/_Project/Characters/Incoming/Customer01.FBX"));
            Assert.IsFalse(CharacterPipeline.IsCharacterAssetPath(
                "Assets/_Project/Art/Props/Crate.fbx"));
            Assert.IsFalse(CharacterPipeline.IsCharacterAssetPath(
                "Assets/_Project/Characters/Incoming/readme.txt"));
            Assert.IsTrue(CharacterPipeline.IsAnimationAssetPath(
                "Assets/_Project/Characters/Animations/Walk.fbx"));
            Assert.IsFalse(CharacterPipeline.IsAnimationAssetPath(
                "Assets/_Project/Characters/Incoming/Walk.fbx"));
        }

        [Test]
        public void LoopClipsAreNamedLoops()
        {
            Assert.IsTrue(CharacterPipeline.ClipLoops("Idle"));
            Assert.IsTrue(CharacterPipeline.ClipLoops("CarryWalk"));
            Assert.IsTrue(CharacterPipeline.ClipLoops("browse_shelf"));
            Assert.IsFalse(CharacterPipeline.ClipLoops("ScanReach"));
            Assert.IsFalse(CharacterPipeline.ClipLoops("Wave"));
        }

        [Test]
        public void PaletteSlotsClassifySourceMaterials()
        {
            Assert.AreEqual(CharacterPaletteSlots.Slot.Skin,
                CharacterPaletteSlots.Classify("Std_Skin_Head"));
            Assert.AreEqual(CharacterPaletteSlots.Slot.Eyes,
                CharacterPaletteSlots.Classify("Std_Eye_R"));
            Assert.AreEqual(CharacterPaletteSlots.Slot.Hair,
                CharacterPaletteSlots.Classify("Hair_Brown"));
            Assert.AreEqual(CharacterPaletteSlots.Slot.Top,
                CharacterPaletteSlots.Classify("Uniform_Shirt"));
            Assert.AreEqual(CharacterPaletteSlots.Slot.Bottom,
                CharacterPaletteSlots.Classify("Trousers"));
            Assert.AreEqual(CharacterPaletteSlots.Slot.Apron,
                CharacterPaletteSlots.Classify("Apron_Cream"));
            Assert.AreEqual(CharacterPaletteSlots.Slot.Trim,
                CharacterPaletteSlots.Classify("Gold_Buttons"));
            Assert.AreEqual(CharacterPaletteSlots.Slot.Keep,
                CharacterPaletteSlots.Classify("Mystery"));
            // Skin/eyes/hair keep authored look; staff clothing goes Baron Deco.
            Assert.IsNull(CharacterPaletteSlots.TintFor(CharacterPaletteSlots.Slot.Skin, true));
            Assert.AreEqual(CharacterPaletteSlots.Candy,
                CharacterPaletteSlots.TintFor(CharacterPaletteSlots.Slot.Top, true));
            Assert.IsNull(CharacterPaletteSlots.TintFor(CharacterPaletteSlots.Slot.Top, false));
        }

        [Test]
        public void BlinkEnvelopeClosesFastOpensSlow()
        {
            Assert.AreEqual(0f, CharacterLifeLayer.BlinkEnvelope(0f), 0.001f);
            Assert.AreEqual(0f, CharacterLifeLayer.BlinkEnvelope(1f), 0.001f);
            Assert.AreEqual(1f, CharacterLifeLayer.BlinkEnvelope(0.38f), 0.001f);
            // Halfway through closing is already most of the way shut;
            // halfway through opening is still mostly shut (slow open).
            Assert.Greater(CharacterLifeLayer.BlinkEnvelope(0.19f), 0.4f);
            Assert.Greater(CharacterLifeLayer.BlinkEnvelope(0.69f), 0.4f);
            Assert.Less(CharacterLifeLayer.BlinkEnvelope(0.9f), 0.2f);
        }

        [Test]
        public void PerfBudgetIsPhoneCrowdSane()
        {
            Assert.LessOrEqual(CharacterPipeline.MaxTrianglesLod0, 30000);
            Assert.Less(CharacterPipeline.MaxTrianglesLod1, CharacterPipeline.MaxTrianglesLod0);
            Assert.Less(CharacterPipeline.MaxTrianglesLod2, CharacterPipeline.MaxTrianglesLod1);
            Assert.LessOrEqual(CharacterPipeline.MaxMaterials, 6);
            Assert.LessOrEqual(CharacterPipeline.MaxTextureSize, 1024);
            // Whole crowd at LOD1 stays under ~300k tris.
            Assert.LessOrEqual(
                CharacterPipeline.CrowdCeiling * CharacterPipeline.MaxTrianglesLod1, 300000);
        }

        [Test]
        public void AnimatorContractCoversStoreActions()
        {
            CollectionAssert.Contains(CharacterPipeline.States, "Idle");
            CollectionAssert.Contains(CharacterPipeline.States, "Walk");
            CollectionAssert.Contains(CharacterPipeline.States, "CarryWalk");
            CollectionAssert.Contains(CharacterPipeline.States, "Scan");
            CollectionAssert.Contains(CharacterPipeline.States, "Stock");
        }
    }
}
