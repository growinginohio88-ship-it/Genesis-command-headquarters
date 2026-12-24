using System.Collections.Generic;
using System.IO;
using RetailBaron.Characters;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Drop-in import preset for real character assets (Mark's pipeline
    /// brief): FBX characters from Character Creator 4 / Mixamo / Blender
    /// (MPFB) dropped into Assets/_Project/Characters/Incoming land as
    /// Humanoid-rigged, metre-scale, URP-material characters with no manual
    /// inspector work. Animation FBX in Characters/Animations import as
    /// Humanoid clips (retarget-ready) with loop flags by clip name.
    ///
    /// Deliberately conservative: it only touches assets under the two
    /// pipeline folders, and material remapping keeps skin/eye/hair
    /// authored materials, re-tinting only clothing slots to Baron Deco.
    /// </summary>
    public class CharacterImportPostprocessor : AssetPostprocessor
    {
        void OnPreprocessModel()
        {
            var importer = (ModelImporter)assetImporter;
            bool character = CharacterPipeline.IsCharacterAssetPath(assetPath);
            bool animation = CharacterPipeline.IsAnimationAssetPath(assetPath);
            if (!character && !animation) return;

            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = character
                ? ModelImporterAvatarSetup.CreateFromThisModel
                : ModelImporterAvatarSetup.NoAvatar; // clips retarget onto character avatars
            importer.globalScale = 1f;              // FBX authored in metres (CC4/Blender default)
            // Remy's FBX is authored at 2x (head bone at 3.33 m on import).
            if (assetPath.EndsWith("/Remy.fbx")) importer.globalScale = 0.5f;
            importer.useFileUnits = true;
            importer.importBlendShapes = true;      // blink/expression shapes
            importer.importCameras = false;
            importer.importLights = false;
            importer.importVisibility = false;
            importer.meshCompression = ModelImporterMeshCompression.Medium;
            importer.optimizeMeshPolygons = true;
            importer.optimizeMeshVertices = true;
            importer.weldVertices = true;
            importer.importNormals = ModelImporterNormals.Import;
            importer.importTangents = ModelImporterTangents.CalculateMikk;
            importer.materialImportMode = ModelImporterMaterialImportMode.ImportStandard;
            importer.materialLocation = ModelImporterMaterialLocation.InPrefab;
            importer.animationCompression = ModelImporterAnimationCompression.Optimal;
            importer.resampleCurves = true;
            if (animation) importer.importAnimation = true;
            if (character && IsCc4Rig(assetPath))
                importer.humanDescription = ExplicitHumanDescription(assetPath);
        }

        /// <summary>Explicit Humanoid bone mapping for the two source rigs
        /// we accept. Unity's auto-mapping misreads MPFB's Mixamo-named rig
        /// (LeftLeg -> UpperLeg, ToeBase -> LowerLeg, LeftFoot unmapped —
        /// verified on the prototype import), so name the mapping ourselves.
        /// Covers Mixamo (mixamorig:*) and CC4 (CC_Base_*) conventions;
        /// unmapped optional bones (toes/fingers/eyes) stay optional.</summary>
        static bool IsCc4Rig(string path)
        {
            try
            {
                var bytes = File.ReadAllBytes(path);
                return System.Text.Encoding.ASCII.GetString(bytes, 0,
                    System.Math.Min(bytes.Length, 2_000_000)).Contains("CC_Base_");
            }
            catch { return false; }
        }

        static HumanDescription ExplicitHumanDescription(string path)
        {
            // Pick the convention actually present in the file (duplicate
            // humanName entries invalidate the avatar).
            string head = "";
            try
            {
                var bytes = File.ReadAllBytes(path);
                head = System.Text.Encoding.ASCII.GetString(bytes, 0,
                    System.Math.Min(bytes.Length, 2_000_000));
            }
            catch { /* fall through to Mixamo default */ }
            bool cc4 = head.Contains("CC_Base_");
            return BuildDescription(cc4);
        }

        static HumanDescription BuildDescription(bool cc4)
        {
            var map = new (string human, string[] candidates)[]
            {
                ("Hips", new[] { "mixamorig:Hips", "CC_Base_Hip", "Hips" }),
                ("Spine", new[] { "mixamorig:Spine", "CC_Base_Waist", "Spine" }),
                ("Chest", new[] { "mixamorig:Spine1", "CC_Base_Spine01", "Chest" }),
                ("UpperChest", new[] { "mixamorig:Spine2", "CC_Base_Spine02", "UpperChest" }),
                ("Neck", new[] { "mixamorig:Neck", "CC_Base_NeckTwist01", "Neck" }),
                ("Head", new[] { "mixamorig:Head", "CC_Base_Head", "Head" }),
                ("LeftShoulder", new[] { "mixamorig:LeftShoulder", "CC_Base_L_Clavicle" }),
                ("LeftUpperArm", new[] { "mixamorig:LeftArm", "CC_Base_L_Upperarm" }),
                ("LeftLowerArm", new[] { "mixamorig:LeftForeArm", "CC_Base_L_Forearm" }),
                ("LeftHand", new[] { "mixamorig:LeftHand", "CC_Base_L_Hand" }),
                ("RightShoulder", new[] { "mixamorig:RightShoulder", "CC_Base_R_Clavicle" }),
                ("RightUpperArm", new[] { "mixamorig:RightArm", "CC_Base_R_Upperarm" }),
                ("RightLowerArm", new[] { "mixamorig:RightForeArm", "CC_Base_R_Forearm" }),
                ("RightHand", new[] { "mixamorig:RightHand", "CC_Base_R_Hand" }),
                ("LeftUpperLeg", new[] { "mixamorig:LeftUpLeg", "CC_Base_L_Thigh" }),
                ("LeftLowerLeg", new[] { "mixamorig:LeftLeg", "CC_Base_L_Calf" }),
                ("LeftFoot", new[] { "mixamorig:LeftFoot", "CC_Base_L_Foot" }),
                ("LeftToes", new[] { "mixamorig:LeftToeBase", "CC_Base_L_ToeBase" }),
                ("RightUpperLeg", new[] { "mixamorig:RightUpLeg", "CC_Base_R_Thigh" }),
                ("RightLowerLeg", new[] { "mixamorig:RightLeg", "CC_Base_R_Calf" }),
                ("RightFoot", new[] { "mixamorig:RightFoot", "CC_Base_R_Foot" }),
                ("RightToes", new[] { "mixamorig:RightToeBase", "CC_Base_R_ToeBase" }),
                ("LeftEye", new[] { "mixamorig:LeftEye", "CC_Base_L_Eye" }),
                ("RightEye", new[] { "mixamorig:RightEye", "CC_Base_R_Eye" }),
            };
            var human = new List<HumanBone>();
            foreach (var (humanName, candidates) in map)
            {
                string bone = cc4 && candidates.Length > 1 ? candidates[1] : candidates[0];
                human.Add(new HumanBone { humanName = humanName, boneName = bone });
            }
            return new HumanDescription
            {
                human = human.ToArray(),
                skeleton = new SkeletonBone[0],
                upperArmTwist = 0.5f, lowerArmTwist = 0.5f,
                upperLegTwist = 0.5f, lowerLegTwist = 0.5f,
                armStretch = 0.05f, legStretch = 0.05f,
                feetSpacing = 0f, hasTranslationDoF = false,
            };
        }

        void OnPreprocessAnimation()
        {
            if (!CharacterPipeline.IsAnimationAssetPath(assetPath)) return;
            var importer = (ModelImporter)assetImporter;
            var clips = importer.defaultClipAnimations;
            if (clips == null || clips.Length == 0) return;
            foreach (var clip in clips)
            {
                // Mixamo's internal clip name is "mixamo.com" for every
                // download; the filename carries the real clip identity.
                clip.name = Path.GetFileNameWithoutExtension(assetPath);
                clip.loopTime = CharacterPipeline.ClipLoops(clip.name);
                clip.lockRootHeightY = true;
                clip.keepOriginalPositionY = true;
                clip.lockRootPositionXZ = true;
                clip.keepOriginalPositionXZ = false; // in-place; sim moves the root
            }
            importer.clipAnimations = clips;
        }

        void OnPostprocessModel(GameObject root)
        {
            if (!CharacterPipeline.IsCharacterAssetPath(assetPath)) return;
            // Clothing slots -> Baron Deco tints on URP Lit; skin/eyes/hair keep
            // their authored materials (textures intact).
            bool staff = root.name.ToLowerInvariant().Contains("staff") ||
                         root.name.ToLowerInvariant().Contains("cashier") ||
                         root.name.ToLowerInvariant().Contains("stocker") ||
                         root.name.ToLowerInvariant().Contains("manager") ||
                         root.name.ToLowerInvariant().Contains("guard") ||
                         root.name.ToLowerInvariant().Contains("baron");
            var remapped = new Dictionary<Material, Material>();
            foreach (var r in root.GetComponentsInChildren<Renderer>())
            {
                var mats = r.sharedMaterials;
                for (int i = 0; i < mats.Length; i++)
                {
                    var m = mats[i];
                    if (m == null) continue;
                    if (!remapped.TryGetValue(m, out var replacement))
                    {
                        replacement = ToUrpPaletteMaterial(m, staff, root.name);
                        remapped[m] = replacement;
                    }
                    mats[i] = replacement;
                }
                r.sharedMaterials = mats;
            }
            var report = CharacterLodSetup.Measure(root);
            Debug.Log($"[CharacterPipeline] Imported {root.name}: {report}. " +
                      $"Budget: <={CharacterPipeline.MaxTrianglesLod0} tris LOD0, " +
                      $"<={CharacterPipeline.MaxMaterials} materials, " +
                      $"<={CharacterPipeline.MaxBones} bones.");
            if (report.overBudget)
                Debug.LogWarning($"[CharacterPipeline] {root.name} is over the phone-crowd budget — " +
                                 "decimate/reduce materials in the source tool before shipping.");
        }

        /// <summary>Diffuse textures shipped beside the FBX (Blender-embedded
        /// FBX textures don't extract reliably in Unity), matched by name:
        /// body/skin materials take the skin diffuse, clothing/hair take
        /// their own diffuse by asset name.</summary>
        static Texture FindDiffuseFor(string materialName)
        {
            string n = materialName.ToLowerInvariant();
            string folder = CharacterPipeline.IncomingFolder + "/Textures";
            if (!Directory.Exists(folder)) return null;
            string best = null;
            foreach (var file in Directory.GetFiles(folder, "*.png"))
            {
                string f = Path.GetFileNameWithoutExtension(file).ToLowerInvariant();
                if (!f.Contains("diffuse")) continue;
                bool skinMat = n.Contains("body") || n.Contains("skin") ||
                               n.Contains("lips") || n.Contains("ears");
                bool skinTex = f.Contains("skinned") || f.Contains("skin");
                if (skinMat && skinTex) { best = file; break; }
                // e.g. material "female_casualsuit01" -> female_casualsuit01_diffuse
                string token = n.Split('.')[^1];
                if (token.Length > 3 && f.Contains(token)) { best = file; break; }
            }
            return best == null ? null
                : AssetDatabase.LoadAssetAtPath<Texture2D>(best.Replace('\\', '/'));
        }

        static Material ToUrpPaletteMaterial(Material source, bool staff, string characterName)
        {
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) return source;
            var slot = CharacterPaletteSlots.Classify(source.name);
            // Prefix with the character: Mixamo casts reuse material names
            // (Body/Top/...) across characters, and an unprefixed asset
            // path would make every character share the first one's maps.
            var m = new Material(shader) { name = characterName + "_" + source.name + "_URP" };
            // Carry authored maps across; tint only clothing slots.
            // Mixamo FBX embedded textures do not extract in Unity, so the
            // diffuse is extracted beside the FBX (Blender) as
            // Textures/Mixamo/<Character>_<Material>_Diffuse.png (1024 cap).
            Texture tex = AssetDatabase.LoadAssetAtPath<Texture2D>(
                CharacterPipeline.IncomingFolder + "/Textures/Mixamo/" +
                characterName + "_" + source.name + "_Diffuse.png");
            // 2.8.2 Baron props: solid Baron Deco materials, no texture.
            if (source.name.StartsWith("Prop"))
            {
                Color propColor = source.name.Contains("Gold") ? CharacterPaletteSlots.Gold
                    : source.name.Contains("PantsRed") ? new Color(0.72f, 0.125f, 0.145f)
                    : source.name.Contains("CandyDeep") ? new Color(0.62f, 0.106f, 0.141f)
                    : source.name.Contains("Burgundy") ? new Color(0.478f, 0.086f, 0.133f)
                    : source.name.Contains("Tie") ? CharacterPaletteSlots.CandyBright
                    : source.name.Contains("Cream") ? CharacterPaletteSlots.Cream
                    : source.name.Contains("White") ? new Color(0.99f, 0.98f, 0.96f)
                    : source.name.Contains("Hair") ? new Color(0.24f, 0.14f, 0.08f)
                    : source.name.Contains("Charcoal") ? new Color(0.13f, 0.12f, 0.15f)
                    : source.name.Contains("Navy") ? new Color(0.15f, 0.21f, 0.38f)
                    : source.name.Contains("Walnut") ? new Color(0.23f, 0.14f, 0.09f)
                    : source.name.Contains("Glass") ? new Color(0.75f, 0.85f, 0.90f, 0.35f)
                    : CharacterPaletteSlots.Candy;
                m.SetColor("_BaseColor", propColor);
                m.color = propColor;
                m.SetFloat("_Smoothness", source.name.Contains("Glass") ? 0.9f
                    : source.name.Contains("Charcoal") ? 0.75f
                    : source.name.Contains("Hair") ? 0.55f : 0.45f);
                m.SetFloat("_Metallic", source.name.Contains("Gold") ? 0.85f : 0f);
                if (source.name.Contains("Glass"))
                {
                    m.SetFloat("_Surface", 1f);
                    m.SetFloat("_Blend", 0f);
                    m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                    m.renderQueue = 3000;
                }
                Directory.CreateDirectory(CharacterPipeline.MaterialsFolder);
                string propPath = CharacterPipeline.MaterialsFolder + "/" + m.name + ".mat";
                var existingProp = AssetDatabase.LoadAssetAtPath<Material>(propPath);
                Material propMat = existingProp != null ? existingProp : m;
                if (existingProp != null) existingProp.CopyPropertiesFromMaterial(m);
                // Hero pass: Brian's props get RB/BaronHero tuning
                // (velvet/gold/felt/leather...); staff keep URP Lit.
                if (characterName == "Brian")
                    BaronHeroMaterials.ApplyProp(propMat, source.name);
                EditorUtility.SetDirty(propMat);
                if (existingProp == null) AssetDatabase.CreateAsset(m, propPath);
                return propMat;
            }
            if (tex == null)
                tex = source.HasProperty("_MainTex") ? source.mainTexture : null;
            if (tex == null && characterName.StartsWith("Prototype"))
                tex = FindDiffuseFor(source.name);
            if (tex != null)
            {
                m.SetTexture("_BaseMap", tex);
                m.mainTexture = tex;
            }
            Color baseColor = source.HasProperty("_Color") ? source.color : Color.white;
            var tint = CharacterPaletteSlots.TintFor(slot, staff);
            if (tint.HasValue) baseColor = tint.Value;
            m.SetColor("_BaseColor", baseColor);
            m.color = baseColor;
            m.SetFloat("_Smoothness", slot == CharacterPaletteSlots.Slot.Eyes ? 0.85f : 0.35f);
            m.SetFloat("_Metallic", slot == CharacterPaletteSlots.Slot.Trim ? 0.65f : 0f);
            // Hair cards / face decals carry alpha in the diffuse.
            string ln = source.name.ToLowerInvariant();
            if (ln.Contains("hair") || ln.Contains("brows") || ln.Contains("eyes") ||
                ln.Contains("mouth") || ln.Contains("lash"))
            {
                m.SetFloat("_AlphaClip", 1f);
                m.SetFloat("_Cutoff", 0.45f);
                m.EnableKeyword("_ALPHATEST_ON");
            }
            // Persist as an asset or the remap evaporates on reimport.
            // Refresh an existing asset in place so texture fixes land.
            Directory.CreateDirectory(CharacterPipeline.MaterialsFolder);
            string matPath = CharacterPipeline.MaterialsFolder + "/" + m.name + ".mat";
            var existing = AssetDatabase.LoadAssetAtPath<Material>(matPath);
            if (existing != null)
            {
                existing.CopyPropertiesFromMaterial(m);
                EditorUtility.SetDirty(existing);
                return existing;
            }
            AssetDatabase.CreateAsset(m, matPath);
            return m;
        }
    }

    /// <summary>Builds the shared retarget-ready Animator controller and
    /// validates dropped-in characters against the perf budget.</summary>
    public static class CharacterPipelineMenu
    {
        [MenuItem("Retail Baron/Characters/Build Animator Controller")]
        public static void BuildController()
        {
            Directory.CreateDirectory(CharacterPipeline.RootFolder);
            var controller = AnimatorController.CreateAnimatorControllerAtPath(
                CharacterPipeline.ControllerPath);
            controller.AddParameter(CharacterPipeline.ParamSpeed, AnimatorControllerParameterType.Float);
            controller.AddParameter(CharacterPipeline.ParamCarry, AnimatorControllerParameterType.Bool);
            controller.AddParameter(CharacterPipeline.ParamScan, AnimatorControllerParameterType.Trigger);
            controller.AddParameter(CharacterPipeline.ParamStock, AnimatorControllerParameterType.Trigger);
            controller.AddParameter(CharacterPipeline.ParamWave, AnimatorControllerParameterType.Trigger);

            var sm = controller.layers[0].stateMachine;
            var states = new Dictionary<string, AnimatorState>();
            foreach (var name in CharacterPipeline.States)
            {
                var state = sm.AddState(name);
                state.writeDefaultValues = true;
                states[name] = state;
            }
            sm.defaultState = states["Idle"];

            // Locomotion: Idle <-> Walk on ground speed; carry variants mirror it.
            AddTransition(states["Idle"], states["Walk"],
                AnimatorConditionMode.Greater, 0.15f, CharacterPipeline.ParamSpeed);
            AddTransition(states["Walk"], states["Idle"],
                AnimatorConditionMode.Less, 0.10f, CharacterPipeline.ParamSpeed);
            AddTransition(states["CarryIdle"], states["CarryWalk"],
                AnimatorConditionMode.Greater, 0.15f, CharacterPipeline.ParamSpeed);
            AddTransition(states["CarryWalk"], states["CarryIdle"],
                AnimatorConditionMode.Less, 0.10f, CharacterPipeline.ParamSpeed);
            // Carry toggle from either locomotion pair.
            AddBoolTransition(states["Idle"], states["CarryIdle"], true);
            AddBoolTransition(states["Walk"], states["CarryWalk"], true);
            AddBoolTransition(states["CarryIdle"], states["Idle"], false);
            AddBoolTransition(states["CarryWalk"], states["Walk"], false);
            // One-shot actions from Idle, returning on exit.
            foreach (var (state, trigger) in new[]
            {
                ("Scan", CharacterPipeline.ParamScan),
                ("Stock", CharacterPipeline.ParamStock),
                ("Wave", CharacterPipeline.ParamWave),
            })
            {
                var t = states["Idle"].AddTransition(states[state]);
                t.AddCondition(AnimatorConditionMode.If, 0f, trigger);
                t.hasExitTime = false;
                t.duration = 0.12f;
                var back = states[state].AddTransition(states["Idle"]);
                back.hasExitTime = true;
                back.exitTime = 0.9f;
                back.duration = 0.15f;
            }
            AssetDatabase.SaveAssets();
            Debug.Log("[CharacterPipeline] Animator controller built at " +
                      CharacterPipeline.ControllerPath +
                      " — assign retargeted clips to its states (Idle/Walk/CarryIdle/CarryWalk/Scan/Stock/Wave).");
        }

        static void AddTransition(AnimatorState from, AnimatorState to,
            AnimatorConditionMode mode, float threshold, string param)
        {
            var t = from.AddTransition(to);
            t.AddCondition(mode, threshold, param);
            t.hasExitTime = false;
            t.duration = 0.18f;
        }

        static void AddBoolTransition(AnimatorState from, AnimatorState to, bool value)
        {
            var t = from.AddTransition(to);
            t.AddCondition(value ? AnimatorConditionMode.If : AnimatorConditionMode.IfNot,
                0f, CharacterPipeline.ParamCarry);
            t.hasExitTime = false;
            t.duration = 0.18f;
        }

        /// <summary>Assign the downloaded Mixamo clips to the shared
        /// controller states and add mood states (Happy/Bored/Sad) driven
        /// by new Happy/Unhappy bool parameters. Idempotent: existing
        /// states/params are reused, motions overwritten.</summary>
        [MenuItem("Retail Baron/Characters/Wire Mixamo Clips")]
        public static void WireMixamoClips()
        {
            var controller = AssetDatabase.LoadAssetAtPath<AnimatorController>(
                CharacterPipeline.ControllerPath);
            if (controller == null) { BuildController(); controller =
                AssetDatabase.LoadAssetAtPath<AnimatorController>(CharacterPipeline.ControllerPath); }

            AnimationClip Clip(string name)
            {
                string path = CharacterPipeline.AnimationsFolder + "/" + name + ".fbx";
                foreach (var sub in AssetDatabase.LoadAllAssetsAtPath(path))
                    if (sub is AnimationClip clip && !clip.name.StartsWith("__preview"))
                        return clip;
                Debug.LogError("[CharacterPipeline] Clip not found: " + path);
                return null;
            }

            var sm = controller.layers[0].stateMachine;
            AnimatorState State(string name)
            {
                foreach (var child in sm.states)
                    if (child.state.name == name) return child.state;
                var s = sm.AddState(name);
                s.writeDefaultValues = true;
                return s;
            }
            void Param(string name)
            {
                foreach (var p in controller.parameters)
                    if (p.name == name) return;
                controller.AddParameter(name, AnimatorControllerParameterType.Bool);
            }
            Param("Happy"); Param("Unhappy");

            var wiring = new (string state, string clip)[]
            {
                ("Idle", "Standing_Idle"), ("Walk", "Walking"),
                ("CarryIdle", "Box_Idle"), ("CarryWalk", "Holding_Walk"),
                ("Scan", "Pointing"), ("Stock", "Picking_Up_Object"),
                ("Wave", "Waving"),
                ("HappyIdle", "Happy_Idle"), ("HappyWalk", "Happy_Walk"),
                ("Bored", "Bored"), ("SadIdle", "Sad_Idle"),
                ("SadWalk", "Sad_Walk"), ("Greeting", "Standing_Greeting"),
                ("Bow", "Quick_Formal_Bow"), ("BagWalk", "Walking_With_Shopping_Bag"),
                ("BoxWalk", "Box_Walk_Arc"), ("PutDown", "Putting_Down"),
                ("Talk", "Talking"), ("Shrug", "Shrugging"),
                ("LookAround", "Looking_Around"), ("Texting", "Texting"),
                ("Clap", "Clapping"), ("Cheer", "Cheering"),
                ("Laugh", "Laughing"), ("Run", "Running"),
                ("PickUp", "Picking_Up"),
            };
            foreach (var (state, clip) in wiring)
            {
                var motion = Clip(clip);
                if (motion != null) State(state).motion = motion;
                Debug.Log($"[CharacterPipeline] Wire {state} <- {clip} " +
                          (motion != null ? $"({motion.length:0.00}s loop={motion.isLooping} human={motion.isHumanMotion})" : "MISSING"));
            }
            // Mood routing from Idle (queue behaviour): Unhappy -> Bored,
            // Happy -> HappyIdle; both return when the flag clears.
            void Mood(string state, string param)
            {
                var to = State("Idle").AddTransition(State(state));
                to.AddCondition(AnimatorConditionMode.If, 0f, param);
                to.hasExitTime = false; to.duration = 0.2f;
                var back = State(state).AddTransition(State("Idle"));
                back.AddCondition(AnimatorConditionMode.IfNot, 0f, param);
                back.hasExitTime = false; back.duration = 0.2f;
            }
            Mood("Bored", "Unhappy");
            Mood("HappyIdle", "Happy");
            // One-shot reaction states return to Idle on exit so a
            // CrossFade (celebrate/worried) never strands the figure.
            foreach (var state in new[] { "Cheer", "Clap", "Laugh", "Bow",
                     "Greeting", "SadIdle", "Shrug", "Talk", "LookAround",
                     "Texting", "PickUp", "PutDown" })
            {
                bool exists = false;
                foreach (var t in State(state).transitions)
                    if (t.destinationState == State("Idle")) exists = true;
                if (exists) continue;
                var back = State(state).AddTransition(State("Idle"));
                back.hasExitTime = true;
                back.exitTime = 0.92f;
                back.duration = 0.2f;
            }
            AssetDatabase.SaveAssets();
            Debug.Log("[CharacterPipeline] Mixamo clips wired into " +
                      CharacterPipeline.ControllerPath);
        }

        [MenuItem("Retail Baron/Characters/Validate Selected Character")]
        public static void ValidateSelected()
        {
            var go = Selection.activeGameObject;
            if (go == null)
            {
                Debug.LogWarning("[CharacterPipeline] Select a character root first.");
                return;
            }
            var animator = go.GetComponentInChildren<Animator>();
            var life = go.GetComponentInChildren<CharacterLifeLayer>();
            Debug.Log($"[CharacterPipeline] {go.name}: {CharacterLodSetup.Measure(go)}; " +
                      $"humanoid={(animator != null && animator.isHuman)}; " +
                      $"blinkShapes={(life != null && life.HasBlinkShapes)}; " +
                      $"eyeBones={(life != null && life.HasEyeBones)}.");
        }
    }
}

namespace RetailBaron.EditorTools
{
    /// <summary>
    /// Builds a ready-to-use character prefab from a dropped-in FBX:
    /// explicit Humanoid avatar (AvatarBuilder with named bone mapping —
    /// Unity auto-mapping misreads MPFB rigs, verified on the prototype:
    /// LeftUpperLeg skipped, LeftFoot unmapped, avatar invalid), shared
    /// Animator controller if built, life layer, driver, LOD group.
    /// Run via menu or batchmode -executeMethod
    /// RetailBaron.EditorTools.CharacterPrefabBuilder.BuildAllIncoming
    /// </summary>
    public static class CharacterPrefabBuilder
    {
        // Candidate bone names per Humanoid slot: MPFB plain names first,
        // then Mixamo (mixamorig:*) conventions.
        static readonly (string human, string[] bones)[] BoneMap =
        {
            ("Hips", new[] { "Hips", "mixamorig:Hips" }),
            ("Spine", new[] { "Spine", "mixamorig:Spine" }),
            ("Chest", new[] { "Chest", "mixamorig:Spine1" }),
            ("UpperChest", new[] { "UpperChest", "mixamorig:Spine2" }),
            ("Neck", new[] { "Neck", "mixamorig:Neck" }),
            ("Head", new[] { "Head", "mixamorig:Head" }),
            ("LeftShoulder", new[] { "LeftShoulder", "mixamorig:LeftShoulder" }),
            ("LeftUpperArm", new[] { "LeftUpperArm", "mixamorig:LeftArm" }),
            ("LeftLowerArm", new[] { "LeftLowerArm", "mixamorig:LeftForeArm" }),
            ("LeftHand", new[] { "LeftHand", "mixamorig:LeftHand" }),
            ("RightShoulder", new[] { "RightShoulder", "mixamorig:RightShoulder" }),
            ("RightUpperArm", new[] { "RightUpperArm", "mixamorig:RightArm" }),
            ("RightLowerArm", new[] { "RightLowerArm", "mixamorig:RightForeArm" }),
            ("RightHand", new[] { "RightHand", "mixamorig:RightHand" }),
            ("LeftUpperLeg", new[] { "LeftUpperLeg", "mixamorig:LeftUpLeg" }),
            ("LeftLowerLeg", new[] { "LeftLowerLeg", "mixamorig:LeftLeg" }),
            ("LeftFoot", new[] { "LeftFoot", "mixamorig:LeftFoot" }),
            ("LeftToes", new[] { "LeftToes", "mixamorig:LeftToeBase" }),
            ("RightUpperLeg", new[] { "RightUpperLeg", "mixamorig:RightUpLeg" }),
            ("RightLowerLeg", new[] { "RightLowerLeg", "mixamorig:RightLeg" }),
            ("RightFoot", new[] { "RightFoot", "mixamorig:RightFoot" }),
            ("RightToes", new[] { "RightToes", "mixamorig:RightToeBase" }),
            ("LeftEye", new[] { "LeftEye", "mixamorig:LeftEye" }),
            ("RightEye", new[] { "RightEye", "mixamorig:RightEye" }),
            ("Jaw", new[] { "Jaw", "mixamorig:Jaw" }),
        };

        public static readonly string[] MixamoCast =
        {
            "Remy", "Michelle", "Sophie", "Brian", "Megan", "Leonard",
            "Amy", "Louise", "Aj", "Adam", "Martha", "Pete",
        };

        /// <summary>Batchmode entry: wire clips, then build Mixamo prefabs.</summary>
        public static void SetupMixamoCast()
        {
            CharacterPipelineMenu.WireMixamoClips();
            BuildMixamoCast();
        }

        /// <summary>Batchmode entry: force-reimport Mixamo textures + FBX
        /// (material/texture fixes), then rebuild prefabs.</summary>
        public static void ReimportMixamoCast()
        {
            string texDir = CharacterPipeline.IncomingFolder + "/Textures/Mixamo";
            foreach (var file in Directory.GetFiles(texDir, "*.png"))
                AssetDatabase.ImportAsset(file.Replace('\\', '/'),
                    ImportAssetOptions.ForceUpdate);
            foreach (var name in MixamoCast)
                AssetDatabase.ImportAsset(
                    CharacterPipeline.IncomingFolder + "/" + name + ".fbx",
                    ImportAssetOptions.ForceUpdate);
            BuildMixamoCast();
        }

        /// <summary>Batchmode entry: build prefabs for the Mixamo cast only
        /// (leaves the MPFB prototypes untouched).</summary>
        public static void BuildMixamoCast()
        {
            Directory.CreateDirectory(CharacterPipeline.PrefabsFolder);
            foreach (var name in MixamoCast)
                BuildPrefab(CharacterPipeline.IncomingFolder + "/" + name + ".fbx");
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
        }

        [MenuItem("Retail Baron/Characters/Build Prefabs From Incoming")]
        public static void BuildAllIncoming()
        {
            Directory.CreateDirectory(CharacterPipeline.PrefabsFolder);
            var guids = AssetDatabase.FindAssets("t:Model",
                new[] { CharacterPipeline.IncomingFolder });
            foreach (var guid in guids)
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                if (path.EndsWith(".fbx", System.StringComparison.OrdinalIgnoreCase))
                    BuildPrefab(path);
            }
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
        }

        public static GameObject BuildPrefab(string fbxPath)
        {
            var model = AssetDatabase.LoadAssetAtPath<GameObject>(fbxPath);
            if (model == null) { Debug.LogError("[CharacterPipeline] No model at " + fbxPath); return null; }
            var root = (GameObject)PrefabUtility.InstantiatePrefab(model);
            root.name = model.name;

            // Skeleton description from the actual hierarchy.
            var skeleton = new List<SkeletonBone>();
            foreach (var t in root.GetComponentsInChildren<Transform>())
            {
                skeleton.Add(new SkeletonBone
                {
                    name = t.name,
                    position = t.localPosition,
                    rotation = t.localRotation,
                    scale = t.localScale,
                });
            }
            var human = new List<HumanBone>();
            var names = new HashSet<string>();
            foreach (var t in root.GetComponentsInChildren<Transform>()) names.Add(t.name);
            foreach (var (humanName, candidates) in BoneMap)
                foreach (var boneName in candidates)
                    if (names.Contains(boneName))
                    {
                        human.Add(new HumanBone { humanName = humanName, boneName = boneName });
                        break;
                    }
            var description = new HumanDescription
            {
                human = human.ToArray(),
                skeleton = skeleton.ToArray(),
                upperArmTwist = 0.5f, lowerArmTwist = 0.5f,
                upperLegTwist = 0.5f, lowerLegTwist = 0.5f,
                armStretch = 0.05f, legStretch = 0.05f,
                feetSpacing = 0f, hasTranslationDoF = false,
            };
            // Prefer the importer's own avatar when it is valid (Mixamo
            // rigs auto-map cleanly); explicit AvatarBuilder is the MPFB
            // fallback. Either way persist a standalone avatar asset.
            Avatar avatar = null;
            foreach (var sub in AssetDatabase.LoadAllAssetsAtPath(fbxPath))
                if (sub is Avatar imported && imported.isValid && imported.isHuman)
                    avatar = Object.Instantiate(imported);
            if (avatar == null)
                avatar = AvatarBuilder.BuildHumanAvatar(root, description);
            avatar.name = model.name + "Avatar";
            string avatarPath = CharacterPipeline.PrefabsFolder + "/" + model.name + ".asset";
            if (AssetDatabase.LoadAssetAtPath<Avatar>(avatarPath) != null)
                AssetDatabase.DeleteAsset(avatarPath);
            AssetDatabase.CreateAsset(avatar, avatarPath);

            var animator = root.GetComponentInChildren<Animator>() ??
                           root.AddComponent<Animator>();
            animator.avatar = avatar;
            var controller = AssetDatabase.LoadAssetAtPath<RuntimeAnimatorController>(
                CharacterPipeline.ControllerPath);
            if (controller != null) animator.runtimeAnimatorController = controller;
            if (root.GetComponent<CharacterLifeLayer>() == null)
                root.AddComponent<CharacterLifeLayer>();
            if (root.GetComponent<CharacterAnimatorDriver>() == null)
                root.AddComponent<CharacterAnimatorDriver>();
            CharacterLodSetup.Apply(root);

            string prefabPath = CharacterPipeline.PrefabsFolder + "/" + model.name + ".prefab";
            var prefab = PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
            Debug.Log($"[CharacterPipeline] Built {prefabPath}: isHuman={avatar.isHuman} " +
                      $"isValid={avatar.isValid} {CharacterLodSetup.Measure(root)}");
            Object.DestroyImmediate(root);
            return prefab;
        }
    }
}
