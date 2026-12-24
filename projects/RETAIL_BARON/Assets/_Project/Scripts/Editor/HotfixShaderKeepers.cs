using System.IO;
using UnityEditor;
using UnityEngine;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// HOTFIX 2.0.1 (2026-12-19): device builds rendered magenta because the
    /// store environment / grid overlay / town sign materials are created at
    /// runtime via Shader.Find("Universal Render Pipeline/Lit" | "Unlit"),
    /// and those shaders were referenced by NO serialized asset, so Unity
    /// excluded them from the player build entirely (verified by parsing the
    /// shipped APK: no such Shader objects in its serialized data).
    /// Fix: (1) add every runtime Shader.Find target to GraphicsSettings'
    /// Always Included Shaders; (2) ship serialized keeper materials for the
    /// same shaders under Resources/ so the shaders are baked into the build
    /// as material dependencies too; (3) bump to v2.0.1 / code 5.
    /// </summary>
    public static class HotfixShaderKeepers
    {
        static readonly string[] ShaderNames =
        {
            "Universal Render Pipeline/Lit",
            "Universal Render Pipeline/Unlit",
            "Universal Render Pipeline/Simple Lit",
            "Standard",
            "Unlit/Transparent",
            "Sprites/Default",
            "UI/Default",
            "RB/BaronHero", // hero pass; pinned via BaronHeroMaterials.PinShader
        };

        const string KeeperDir = "Assets/_Project/Resources/ShaderKeepers";

        public static void Apply()
        {
            // --- 1. Always Included Shaders --------------------------------
            var gs = AssetDatabase.LoadAssetAtPath<UnityEngine.Rendering.GraphicsSettings>(
                "ProjectSettings/GraphicsSettings.asset");
            if (gs == null) { Debug.LogError("HOTFIX GraphicsSettings not found"); EditorApplication.Exit(1); return; }
            var so = new SerializedObject(gs);
            var prop = so.FindProperty("m_AlwaysIncludedShaders");
            if (prop == null) { Debug.LogError("HOTFIX m_AlwaysIncludedShaders not found"); EditorApplication.Exit(1); return; }

            foreach (var name in ShaderNames)
            {
                var shader = Shader.Find(name);
                if (shader == null) { Debug.LogError("HOTFIX shader NOT FOUND in editor: " + name); continue; }
                bool present = false;
                for (int i = 0; i < prop.arraySize; i++)
                    if (prop.GetArrayElementAtIndex(i).objectReferenceValue == shader) { present = true; break; }
                if (!present)
                {
                    prop.arraySize++;
                    prop.GetArrayElementAtIndex(prop.arraySize - 1).objectReferenceValue = shader;
                    Debug.Log("HOTFIX always-included ADDED: " + name);
                }
                else Debug.Log("HOTFIX always-included already present: " + name);
            }
            so.ApplyModifiedPropertiesWithoutUndo();

            // --- 2. Keeper materials under Resources/ ----------------------
            Directory.CreateDirectory(KeeperDir);
            foreach (var name in ShaderNames)
            {
                var shader = Shader.Find(name);
                if (shader == null) continue;
                string file = name.Replace("/", "_").Replace(" ", "");
                string path = KeeperDir + "/Keep_" + file + ".mat";
                if (AssetDatabase.LoadAssetAtPath<Material>(path) == null)
                {
                    var mat = new Material(shader) { name = "Keep_" + file };
                    AssetDatabase.CreateAsset(mat, path);
                    Debug.Log("HOTFIX keeper material created: " + path + " shader=" + name);
                }
                else Debug.Log("HOTFIX keeper material exists: " + path);
            }

            // --- 3. Version bump -------------------------------------------
            PlayerSettings.bundleVersion = "2.0.1";
            PlayerSettings.Android.bundleVersionCode = 5;
            Debug.Log("HOTFIX version set: bundleVersion=" + PlayerSettings.bundleVersion
                + " code=" + PlayerSettings.Android.bundleVersionCode);

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("HOTFIX APPLY DONE");
        }
    }
}
