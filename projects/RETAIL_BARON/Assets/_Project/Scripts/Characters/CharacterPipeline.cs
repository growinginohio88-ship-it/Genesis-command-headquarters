using System.Collections.Generic;
using UnityEngine;

namespace RetailBaron.Characters
{
    /// <summary>
    /// The Retail Baron character-pipeline contract (Mark's direction change,
    /// 2026-12-21): real character assets from a dedicated creator
    /// (Character Creator 4 preferred; Blender + MPFB/MakeHuman as the
    /// free/CC0 route) on a Unity Humanoid rig, retargeted animation,
    /// URP materials in the Baron Deco palette, phone-crowd perf budget.
    /// The procedural LowPoly cast remains the placeholder/fallback until
    /// real assets land in Assets/_Project/Characters/Incoming.
    /// Full brief: Docs/CHARACTER_PIPELINE.md.
    /// </summary>
    public static class CharacterPipeline
    {
        // ---- drop-in folders (import postprocessor keys off these paths)
        public const string RootFolder = "Assets/_Project/Characters";
        public const string IncomingFolder = RootFolder + "/Incoming";
        public const string AnimationsFolder = RootFolder + "/Animations";
        public const string MaterialsFolder = RootFolder + "/Materials";
        public const string PrefabsFolder = RootFolder + "/Prefabs";
        public const string Cast282Folder = RootFolder + "/Cast282";
        public const string ControllerPath = RootFolder + "/RetailBaronCharacter.controller";

        // ---- Animator contract (states/params the controller is built with;
        // clips retarget onto these names from Mixamo/CC4/ActorCore)
        public const string ParamSpeed = "Speed";       // float, m/s ground speed
        public const string ParamCarry = "Carry";       // bool, holding goods/box
        public const string ParamScan = "Scan";         // trigger, till scan reach
        public const string ParamStock = "Stock";       // trigger, shelf restock reach
        public const string ParamWave = "Wave";         // trigger, Baron greeting
        public static readonly string[] States =
            { "Idle", "Walk", "CarryIdle", "CarryWalk", "Scan", "Stock", "Wave" };

        // ---- phone crowd perf budget (per character, LOD0)
        public const int MaxTrianglesLod0 = 30000;   // CC4 game-ready ~15-25k
        public const int MaxTrianglesLod1 = 12000;
        public const int MaxTrianglesLod2 = 4000;
        public const int MaxMaterials = 6;           // skin/eyes/hair/top/bottom/shoes
        public const int MaxTextureSize = 1024;      // 512 for crowd variants
        public const int MaxBones = 80;
        public const float Lod1Distance = 6f;        // metres from camera
        public const float Lod2Distance = 12f;
        public const float CullDistance = 25f;
        /// <summary>Design crowd ceiling the budget is sized for.</summary>
        public const int CrowdCeiling = 24;

        public static bool IsCharacterAssetPath(string path) =>
            !string.IsNullOrEmpty(path) &&
            (path.Replace('\\', '/').StartsWith(IncomingFolder + "/") ||
             path.Replace('\\', '/').StartsWith(Cast282Folder + "/")) &&
            path.ToLowerInvariant().EndsWith(".fbx");

        public static bool IsAnimationAssetPath(string path) =>
            !string.IsNullOrEmpty(path) &&
            path.Replace('\\', '/').StartsWith(AnimationsFolder + "/") &&
            path.ToLowerInvariant().EndsWith(".fbx");

        /// <summary>Clips whose names mean "loop me" on import.</summary>
        public static bool ClipLoops(string clipName)
        {
            string n = (clipName ?? "").ToLowerInvariant();
            return n.Contains("idle") || n.Contains("walk") || n.Contains("run") ||
                   n.Contains("carry") || n.Contains("browse") || n.Contains("queue") ||
                   n.Contains("bored") || n.Contains("texting") || n.Contains("talking") ||
                   n.Contains("looking") || n.Contains("laughing") || n.Contains("clapping") ||
                   n.Contains("cheering");
        }
    }

    /// <summary>
    /// Baron Deco clothing/material slots. Imported characters keep their
    /// skin/eye/hair textures; clothing slots are re-tinted to the franchise
    /// palette by material-name keywords so a CC4/MPFB outfit lands on-brand
    /// (candy-apple red + gold + cream; burgundy only as shadow/trim).
    /// </summary>
    public static class CharacterPaletteSlots
    {
        public static readonly Color Candy = new Color(0.757f, 0.153f, 0.176f);       // #C1272D
        public static readonly Color CandyBright = new Color(0.878f, 0.227f, 0.192f); // #E03A31
        public static readonly Color BurgundyShadow = new Color(0.478f, 0.086f, 0.133f);
        public static readonly Color Gold = new Color(0.949f, 0.757f, 0.306f);        // #F2C14E
        public static readonly Color Cream = new Color(0.980f, 0.953f, 0.890f);       // #FAF3E3
        public static readonly Color Teal = new Color(0.055f, 0.486f, 0.420f);        // go/money only

        public enum Slot { Keep, Skin, Eyes, Hair, Top, Bottom, Shoes, Trim, Apron }

        public static Slot Classify(string materialName)
        {
            string n = (materialName ?? "").ToLowerInvariant();
            if (ContainsAny(n, "skin", "body", "head", "face", "arm", "leg", "hand")) return Slot.Skin;
            if (ContainsAny(n, "eye", "iris", "cornea", "sclera", "lash")) return Slot.Eyes;
            if (ContainsAny(n, "hair", "brow", "beard", "moustache", "mustache")) return Slot.Hair;
            if (ContainsAny(n, "apron")) return Slot.Apron;
            if (ContainsAny(n, "trim", "button", "buckle", "badge", "metal", "gold")) return Slot.Trim;
            if (ContainsAny(n, "shoe", "boot", "sneaker", "footwear")) return Slot.Shoes;
            if (ContainsAny(n, "pant", "trouser", "skirt", "short", "bottom", "jean")) return Slot.Bottom;
            if (ContainsAny(n, "shirt", "top", "coat", "jacket", "dress", "uniform", "cloth", "fabric", "outfit"))
                return Slot.Top;
            return Slot.Keep;
        }

        static bool ContainsAny(string n, params string[] keys)
        {
            foreach (var k in keys) if (n.Contains(k)) return true;
            return false;
        }

        /// <summary>Palette tint for a slot, or null to keep the source
        /// material untouched (skin/eyes/hair keep their authored look).</summary>
        public static Color? TintFor(Slot slot, bool staffUniform)
        {
            switch (slot)
            {
                case Slot.Top: return staffUniform ? Candy : (Color?)null;
                case Slot.Bottom: return staffUniform ? BurgundyShadow : (Color?)null;
                case Slot.Apron: return Cream;
                case Slot.Trim: return Gold;
                case Slot.Shoes: return new Color(0.23f, 0.14f, 0.09f);
                default: return null;
            }
        }
    }

    /// <summary>Runtime LOD + budget wiring for an imported character.</summary>
    public static class CharacterLodSetup
    {
        /// <summary>Attach/refresh an LODGroup from renderer sets named
        /// *_LOD0/*_LOD1/*_LOD2 (CC4/Blender export convention); a single
        /// mesh set becomes LOD0 with distance culling only.</summary>
        public static LODGroup Apply(GameObject root)
        {
            var byLod = new Dictionary<int, List<Renderer>>();
            foreach (var r in root.GetComponentsInChildren<Renderer>())
            {
                int lod = 0;
                string n = r.name.ToLowerInvariant();
                if (n.Contains("_lod1")) lod = 1;
                else if (n.Contains("_lod2")) lod = 2;
                if (!byLod.TryGetValue(lod, out var list)) byLod[lod] = list = new List<Renderer>();
                list.Add(r);
            }
            var group = root.GetComponent<LODGroup>();
            if (group == null) group = root.AddComponent<LODGroup>();
            var lods = new List<LOD>();
            // Screen-relative heights approximating the metre distances at
            // the store camera's typical FOV; tuned on-device later.
            float[] heights = { 0.28f, 0.10f, 0.035f };
            for (int i = 0; i < 3; i++)
                if (byLod.TryGetValue(i, out var rs) && rs.Count > 0)
                    lods.Add(new LOD(heights[i], rs.ToArray()));
            // A lone LOD set must not cull at gameplay distance: its
            // threshold is the cull height, not the LOD0 switch height.
            if (lods.Count == 1)
                lods[0] = new LOD(0.01f, lods[0].renderers);
            group.SetLODs(lods.ToArray());
            group.RecalculateBounds();
            return group;
        }

        public struct BudgetReport
        {
            public int triangles, materials, bones, blendShapes;
            public bool overBudget;
            public override string ToString() =>
                $"{triangles} tris, {materials} materials, {bones} bones, {blendShapes} blendshapes" +
                (overBudget ? " — OVER BUDGET" : " — within budget");
        }

        public static BudgetReport Measure(GameObject root)
        {
            var report = new BudgetReport();
            var mats = new HashSet<Material>();
            foreach (var smr in root.GetComponentsInChildren<SkinnedMeshRenderer>())
            {
                if (smr.sharedMesh != null)
                {
                    for (int sub = 0; sub < smr.sharedMesh.subMeshCount; sub++)
                        report.triangles += (int)smr.sharedMesh.GetIndexCount(sub) / 3;
                    report.blendShapes += smr.sharedMesh.blendShapeCount;
                    report.bones = Mathf.Max(report.bones, smr.bones.Length);
                }
                foreach (var m in smr.sharedMaterials) if (m != null) mats.Add(m);
            }
            report.materials = mats.Count;
            report.overBudget = report.triangles > CharacterPipeline.MaxTrianglesLod0 ||
                                report.materials > CharacterPipeline.MaxMaterials ||
                                report.bones > CharacterPipeline.MaxBones;
            return report;
        }
    }
}
