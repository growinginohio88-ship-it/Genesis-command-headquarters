using System.Collections.Generic;
using System.IO;
using RetailBaron.Characters;
using UnityEditor;
using UnityEngine;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Builds the 2.8.2 variant prefabs from toolchain/cast282_repaint.py's
    /// manifest: decimated LOD FBX per base (Characters/Cast282/*.fbx) +
    /// repainted atlas per variant + hair tint + hidden-mesh toggles
    /// (Pete customers lose helmet/vest). Prefabs land in
    /// Resources/Cast282 so gameplay spawns them via Cast282.Spawn.
    /// Batchmode: -executeMethod RetailBaron.EditorTools.Cast282Builder.BuildAll
    /// </summary>
    public static class Cast282Builder
    {
        [System.Serializable]
        class Variant
        {
            public string name, baseName, role, hairTexture;
            public float[] hairTint;
            public string[] hide;
            public bool hero;
            public TexMap textures;
            // manifest uses "base" (reserved-ish in JSON, fine in C# via rename below)
        }
        [System.Serializable]
        class TexMap
        {
            public string body, cloth, top, bottom, shoes;
        }

        // JsonUtility can't map "base" to a field named baseName; parse manually.
        static List<Variant> ReadManifest()
        {
            string path = CharacterPipeline.Cast282Folder + "/manifest.json";
            string json = File.ReadAllText(path).Replace("\"base\":", "\"baseName\":");
            var list = new List<Variant>();
            // manifest is a top-level array; wrap for JsonUtility
            var wrapped = JsonUtility.FromJson<Wrapper>("{\"items\":" + json + "}");
            list.AddRange(wrapped.items);
            return list;
        }
        [System.Serializable]
        class Wrapper { public Variant[] items; }

        static Material MakeMaterial(string name, Texture tex, Color tint,
            float smoothness, bool alphaClip)
        {
            string dir = CharacterPipeline.Cast282Folder + "/Materials";
            Directory.CreateDirectory(dir);
            string path = dir + "/" + name + ".mat";
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(shader) { name = name };
                AssetDatabase.CreateAsset(m, path);
            }
            m.shader = shader;
            if (tex != null) { m.SetTexture("_BaseMap", tex); m.mainTexture = tex; }
            m.SetColor("_BaseColor", tint);
            m.color = tint;
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", 0f);
            if (alphaClip)
            {
                m.SetFloat("_AlphaClip", 1f);
                m.SetFloat("_Cutoff", 0.45f);
                m.EnableKeyword("_ALPHATEST_ON");
            }
            EditorUtility.SetDirty(m);
            return m;
        }

        public static void BuildAll()
        {
            CharacterPipelineMenu.WireMixamoClips();
            var variants = ReadManifest();
            string prefabDir = "Assets/_Project/Resources/Cast282";
            Directory.CreateDirectory(prefabDir);
            Directory.CreateDirectory(CharacterPipeline.Cast282Folder + "/Avatars");
            var controller = AssetDatabase.LoadAssetAtPath<RuntimeAnimatorController>(
                CharacterPipeline.ControllerPath);

            foreach (var v in variants)
            {
                string fbxPath = CharacterPipeline.Cast282Folder + "/" + v.baseName + ".fbx";
                var model = AssetDatabase.LoadAssetAtPath<GameObject>(fbxPath);
                if (model == null) { Debug.LogError("[Cast282] missing " + fbxPath); continue; }
                var root = (GameObject)PrefabUtility.InstantiatePrefab(model);
                root.name = v.name;

                // Avatar: importer's Humanoid avatar, persisted per base.
                Avatar avatar = null;
                foreach (var sub in AssetDatabase.LoadAllAssetsAtPath(fbxPath))
                    if (sub is Avatar a && a.isValid && a.isHuman) avatar = a;
                if (avatar == null)
                {
                    Debug.LogError("[Cast282] no valid Humanoid avatar for " + v.baseName);
                    Object.DestroyImmediate(root);
                    continue;
                }
                string avatarPath = CharacterPipeline.Cast282Folder + "/Avatars/" + v.baseName + ".asset";
                if (AssetDatabase.LoadAssetAtPath<Avatar>(avatarPath) == null)
                    AssetDatabase.CreateAsset(Object.Instantiate(avatar), avatarPath);
                var avatarAsset = AssetDatabase.LoadAssetAtPath<Avatar>(avatarPath);

                var animator = root.GetComponentInChildren<Animator>() ?? root.AddComponent<Animator>();
                animator.avatar = avatarAsset;
                animator.runtimeAnimatorController = controller;
                animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                animator.applyRootMotion = false;
                if (root.GetComponent<CharacterLifeLayer>() == null)
                    root.AddComponent<CharacterLifeLayer>();
                if (root.GetComponent<CharacterAnimatorDriver>() == null)
                    root.AddComponent<CharacterAnimatorDriver>();

                // Variant materials.
                Texture Tex(string file) => file == null ? null :
                    AssetDatabase.LoadAssetAtPath<Texture2D>(
                        CharacterPipeline.Cast282Folder + "/Textures/" + file);
                var bodyMat = MakeMaterial(v.name + "_body", Tex(v.textures.body),
                    Color.white, 0.38f, false);
                Material clothMat = v.textures.cloth != null
                    ? MakeMaterial(v.name + "_cloth", Tex(v.textures.cloth), Color.white, 0.38f, false)
                    : bodyMat;
                Material topMat = v.textures.top != null
                    ? MakeMaterial(v.name + "_top", Tex(v.textures.top), Color.white, 0.38f, false)
                    : bodyMat;
                Material bottomMat = v.textures.bottom != null
                    ? MakeMaterial(v.name + "_bottom", Tex(v.textures.bottom), Color.white, 0.38f, false)
                    : bodyMat;
                Material shoesMat = v.textures.shoes != null
                    ? MakeMaterial(v.name + "_shoes", Tex(v.textures.shoes), Color.white, 0.45f, false)
                    : bodyMat;
                var hairTex = AssetDatabase.LoadAssetAtPath<Texture2D>(
                    CharacterPipeline.IncomingFolder + "/Textures/Mixamo/" + v.hairTexture);
                var hairTint = v.hairTint != null && v.hairTint.Length >= 3
                    ? new Color(v.hairTint[0], v.hairTint[1], v.hairTint[2]) : Color.white;
                var hairMat = MakeMaterial(v.name + "_hair", hairTex, hairTint, 0.5f, true);
                if (v.name == "Baron")
                {
                    // RB-2.8.4: Complete icon-faithful Baron Hero mesh, face sculpt,
                    // blink blendshapes, hair, top hat, monocle & bespoke open tailcoat!
                    BaronHeroMaterials.ApplyBody(bodyMat);
                    BaronHeroMaterials.ApplyLashes(hairMat, hairTex);
                    BaronHeroBuilder.ApplyToBaronRoot(root, bodyMat, hairMat);
                }
                else
                {
                    foreach (var smr in root.GetComponentsInChildren<SkinnedMeshRenderer>(true))
                    {
                        string n = smr.name.ToLowerInvariant();
                        foreach (var hide in v.hide ?? new string[0])
                            if (n.Contains(hide.ToLowerInvariant()))
                                smr.gameObject.SetActive(false);
                        var mats = smr.sharedMaterials;
                        for (int i = 0; i < mats.Length; i++)
                        {
                            string mn = mats[i] != null ? mats[i].name.ToLowerInvariant() : "";
                            if (mn.Contains("prop")) continue; // staff props keep palette mats
                            else if (mn.Contains("hair") || mn.Contains("eyelash") || mn.Contains("brow"))
                                mats[i] = hairMat;
                            else if (mn.Contains("body1")) mats[i] = clothMat;
                            else if (mn.Contains("topmat")) mats[i] = topMat;
                            else if (mn.Contains("bottommat")) mats[i] = bottomMat;
                            else if (mn.Contains("shoesmat")) mats[i] = shoesMat;
                            else mats[i] = bodyMat;
                        }
                        smr.sharedMaterials = mats;
                        smr.updateWhenOffscreen = false;
                    }
                }
                CharacterLodSetup.Apply(root);
                var report = CharacterLodSetup.Measure(root);
                string prefabPath = prefabDir + "/" + v.name + ".prefab";
                PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
                Debug.Log($"[Cast282] {v.name} ({v.baseName}/{v.role}) avatar human={avatarAsset.isHuman} {report}");
                Object.DestroyImmediate(root);
            }
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("[Cast282] BuildAll done: " + variants.Count + " variants");
        }
    }
}
