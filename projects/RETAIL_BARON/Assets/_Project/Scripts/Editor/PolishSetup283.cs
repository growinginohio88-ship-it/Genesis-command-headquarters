using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// RB-2.8.3 AAA polish setup: populates VP_Grade.asset with real URP
    /// post-processing overrides (replacing the broken null slots from 2.8.2)
    /// and configures Store.unity's Main Camera, sunlit sky/fog, soft key light
    /// shadows, and global Volume profile.
    /// Batchmode: -executeMethod RetailBaron.EditorTools.PolishSetup283.ApplyAll
    /// </summary>
    public static class PolishSetup283
    {
        const string ProfilePath = "Assets/_Project/Settings/VP_Grade.asset";
        const string ScenePath = "Assets/_Project/Scenes/Store.unity";

        public static void ApplyAll()
        {
            var profile = SetupVolumeProfile();
            SetupStoreScene(profile);
            BaronHeroMaterials.ReimportBrianAndBuild();
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("[PolishSetup283] DONE");
        }

        static VolumeProfile SetupVolumeProfile()
        {
            var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>(ProfilePath);
            if (profile == null)
            {
                profile = ScriptableObject.CreateInstance<VolumeProfile>();
                AssetDatabase.CreateAsset(profile, ProfilePath);
            }

            // Clear broken null components or stale overrides cleanly.
            var existing = AssetDatabase.LoadAllAssetsAtPath(ProfilePath);
            for (int i = 0; i < existing.Length; i++)
            {
                if (existing[i] != null && existing[i] != profile)
                    Object.DestroyImmediate(existing[i], true);
            }
            profile.components.Clear();

            // 1. Neutral Tonemapping — prevents specular/white-glove/cream highlights
            // from clipping to flat white while keeping Candy Apple Red rich and true.
            var tone = ScriptableObject.CreateInstance<Tonemapping>();
            tone.name = "Tonemapping";
            tone.active = true;
            tone.mode.overrideState = true;
            tone.mode.value = TonemappingMode.Neutral;
            AssetDatabase.AddObjectToAsset(tone, profile);
            profile.components.Add(tone);

            // 2. Warm subtle Bloom — makes chandeliers, sconces, street-lamp globes,
            // and gold brass accents softly glow without muddying UI or floors.
            var bloom = ScriptableObject.CreateInstance<Bloom>();
            bloom.name = "Bloom";
            bloom.active = true;
            bloom.threshold.overrideState = true;
            bloom.threshold.value = 0.96f;
            bloom.intensity.overrideState = true;
            bloom.intensity.value = 0.22f;
            bloom.scatter.overrideState = true;
            bloom.scatter.value = 0.58f;
            bloom.tint.overrideState = true;
            bloom.tint.value = new Color(1f, 0.94f, 0.84f);
            AssetDatabase.AddObjectToAsset(bloom, profile);
            profile.components.Add(bloom);

            // 3. Gilded Toybox Color Adjustments — crisp sunlit vibrancy.
            var ca = ScriptableObject.CreateInstance<ColorAdjustments>();
            ca.name = "ColorAdjustments";
            ca.active = true;
            ca.postExposure.overrideState = true;
            ca.postExposure.value = 0.05f;
            ca.contrast.overrideState = true;
            ca.contrast.value = 6f;
            ca.saturation.overrideState = true;
            ca.saturation.value = 8f;
            AssetDatabase.AddObjectToAsset(ca, profile);
            profile.components.Add(ca);

            // 4. Gentle warm vignette — softly frames the store floor.
            var vig = ScriptableObject.CreateInstance<Vignette>();
            vig.name = "Vignette";
            vig.active = true;
            vig.color.overrideState = true;
            vig.color.value = new Color(0.18f, 0.06f, 0.08f);
            vig.intensity.overrideState = true;
            vig.intensity.value = 0.14f;
            vig.smoothness.overrideState = true;
            vig.smoothness.value = 0.45f;
            AssetDatabase.AddObjectToAsset(vig, profile);
            profile.components.Add(vig);

            EditorUtility.SetDirty(profile);
            Debug.Log("[PolishSetup283] VP_Grade.asset configured with 4 overrides");
            return profile;
        }

        static void SetupStoreScene(VolumeProfile profile)
        {
            var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);

            // Sunlit Baron sky & soft atmospheric haze (replaces dark burgundy void).
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = new Color(0.84f, 0.90f, 0.94f, 1f);
            RenderSettings.fogStartDistance = 52f;
            RenderSettings.fogEndDistance = 135f;

            // Main Camera: enable URP post-processing + sunlit sky background.
            var cam = Object.FindFirstObjectByType<Camera>();
            if (cam != null)
            {
                cam.backgroundColor = new Color(0.58f, 0.78f, 0.90f, 1f);
                var uac = cam.GetComponent<UniversalAdditionalCameraData>();
                if (uac == null) uac = cam.gameObject.AddComponent<UniversalAdditionalCameraData>();
                uac.renderPostProcessing = true;
                uac.antialiasing = AntialiasingMode.None; // URP asset uses 4x MSAA
                EditorUtility.SetDirty(cam);
                EditorUtility.SetDirty(uac);
            }

            // Key Light: soft grounded shadows.
            foreach (var light in Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
            {
                if (light.type == LightType.Directional)
                {
                    light.shadows = LightShadows.Soft;
                    light.shadowStrength = 0.56f;
                    EditorUtility.SetDirty(light);
                }
            }

            // Global Grade Volume: wire VP_Grade.asset.
            var vol = Object.FindFirstObjectByType<Volume>();
            if (vol == null)
            {
                var go = new GameObject("Grade Volume");
                vol = go.AddComponent<Volume>();
            }
            vol.isGlobal = true;
            vol.weight = 1f;
            vol.sharedProfile = profile;
            EditorUtility.SetDirty(vol);

            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene, ScenePath);
            Debug.Log("[PolishSetup283] Store.unity updated and saved");
        }
    }
}
