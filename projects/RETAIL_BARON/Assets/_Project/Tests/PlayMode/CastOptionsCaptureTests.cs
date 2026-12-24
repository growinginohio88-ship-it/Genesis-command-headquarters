using System.Collections;
using System.Collections.Generic;
using System.IO;
using NUnit.Framework;
using RetailBaron.Characters;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace RetailBaron.Tests.PlayMode
{
    /// <summary>
    /// Mark's 3 cast options from the Mixamo downloads (2026-12-21):
    /// approval frames only, no APK. Each option gets a bright-stage
    /// lineup (animated poses, not T-pose) and an in-store crowd frame
    /// at gameplay distance. Also verifies Humanoid retarget numerically
    /// on one stylized (Michelle) + one realistic (Brian) character.
    /// </summary>
    public class CastOptionsCaptureTests
    {
        static string Dir => Path.Combine(
            System.Environment.GetFolderPath(System.Environment.SpecialFolder.UserProfile),
            "workspace/retail-baron-2.8/proof/proof-frames-cast-options");

        struct Slot
        {
            public string name, state;
            public float t;
            public Slot(string n, string s, float t) { name = n; state = s; this.t = t; }
        }

        // Back row then front row, left to right.
        static readonly Slot[] Option1 =
        {
            new Slot("Megan", "LookAround", 0.4f),
            new Slot("Sophie", "HappyIdle", 0.35f),
            new Slot("Aj", "BagWalk", 0.35f),
            new Slot("Michelle", "Wave", 0.55f),       // lead
            new Slot("Brian", "Wave", 0.5f),            // the Baron
            new Slot("Amy", "HappyWalk", 0.3f),
        };
        static readonly Slot[] Option2 =
        {
            new Slot("Louise", "Idle", 0.3f),
            new Slot("Adam", "Talk", 0.3f),
            new Slot("Megan", "HappyIdle", 0.5f),
            new Slot("Remy", "Walk", 0.35f),
            new Slot("Brian", "Wave", 0.5f),            // the Baron
            new Slot("Sophie", "BagWalk", 0.3f),
        };
        static readonly Slot[] Option3 =
        {
            new Slot("Leonard", "Idle", 0.4f),
            new Slot("Martha", "Talk", 0.35f),         // manager
            new Slot("Adam", "LookAround", 0.5f),
            new Slot("Megan", "HappyWalk", 0.3f),
            new Slot("Louise", "Greeting", 0.45f),     // manager
            new Slot("Pete", "CarryWalk", 0.35f),      // stocker with box
        };

        readonly List<(GameObject go, bool baron, bool staff, string state)> pendingProps =
            new List<(GameObject, bool, bool, string)>();

        /// <summary>After poses evaluate, attach identity/carry props at
        /// the posed bone positions.</summary>
        IEnumerator DressPending()
        {
            yield return null;
            yield return null;
            foreach (var (go, baron, staff, state) in pendingProps)
            {
                if (go == null) continue;
                var animator = go.GetComponentInChildren<Animator>();
                if (baron) DressBaron(go, animator);
                if (staff) AddApron(go, animator);
                if (state == "CarryWalk" || state == "CarryIdle")
                    AddCarryBox(go, animator);
            }
            pendingProps.Clear();
        }

        GameObject Spawn(string name, Vector3 pos, float yaw, string state, float t,
            bool baron = false, bool staffApron = false)
        {
            var prefab = UnityEditor.AssetDatabase.LoadAssetAtPath<GameObject>(
                CharacterPipeline.PrefabsFolder + "/" + name + ".prefab");
            Assert.IsNotNull(prefab, "prefab built: " + name);
            var go = Object.Instantiate(prefab);
            go.name = name;
            go.transform.position = pos;
            go.transform.rotation = Quaternion.Euler(0f, yaw, 0f);
            var animator = go.GetComponentInChildren<Animator>();
            Assert.IsNotNull(animator, name + " animator");
            Assert.IsTrue(animator.isHuman && animator.avatar.isValid,
                name + " humanoid avatar valid");
            var driver = go.GetComponent<CharacterAnimatorDriver>();
            if (driver != null) driver.enabled = false;
            animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
            animator.Play(state, 0, t);
            animator.speed = 0f; // hold the pose; evaluated next frame
            pendingProps.Add((go, baron, staffApron, state));
            return go;
        }

        static Material Flat(Color c)
        {
            var m = new Material(Shader.Find("Universal Render Pipeline/Lit"));
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", 0.4f);
            return m;
        }

        static GameObject Prim(PrimitiveType type, Transform parent, Vector3 worldPos,
            Vector3 scale, Color color, Quaternion rot = default)
        {
            var go = GameObject.CreatePrimitive(type);
            Object.Destroy(go.GetComponent<Collider>());
            go.transform.position = worldPos;
            go.transform.rotation = rot == default ? Quaternion.identity : rot;
            go.transform.localScale = scale;
            go.GetComponent<MeshRenderer>().sharedMaterial = Flat(color);
            if (parent != null) go.transform.SetParent(parent, true);
            return go;
        }

        static readonly Color Candy = new Color(0.757f, 0.153f, 0.176f);
        static readonly Color Gold = new Color(0.949f, 0.757f, 0.306f);
        static readonly Color Cream = new Color(0.980f, 0.953f, 0.890f);
        static readonly Color Walnut = new Color(0.30f, 0.18f, 0.10f);

        /// <summary>Baron identity props on Brian: candy top hat with gold
        /// band, moustache, gold monocle, candy waistcoat panel + gold
        /// buttons. (Single-atlas body texture means a material tint would
        /// redden skin too, so identity is props, not a recolor.)</summary>
        void DressBaron(GameObject go, Animator animator)
        {
            var head = animator.GetBoneTransform(HumanBodyBones.Head);
            var chest = animator.GetBoneTransform(HumanBodyBones.Chest);
            Vector3 fwd = go.transform.forward;
            Vector3 hp = head.position;
            // Top hat: brim disc + crown, candy with gold band.
            Prim(PrimitiveType.Cylinder, go.transform, hp + Vector3.up * 0.135f,
                new Vector3(0.36f, 0.015f, 0.36f), Candy);
            Prim(PrimitiveType.Cylinder, go.transform, hp + Vector3.up * 0.23f,
                new Vector3(0.23f, 0.10f, 0.23f), Candy);
            Prim(PrimitiveType.Cylinder, go.transform, hp + Vector3.up * 0.17f,
                new Vector3(0.245f, 0.03f, 0.245f), Gold);
            // Moustache: flattened walnut capsule under the nose.
            Prim(PrimitiveType.Sphere, go.transform, hp + fwd * 0.125f + Vector3.up * 0.01f,
                new Vector3(0.17f, 0.045f, 0.06f), Walnut,
                Quaternion.Euler(0f, go.transform.eulerAngles.y, 0f));
            // Monocle: gold torus over the left eye + chain drop.
            Prim(PrimitiveType.Cylinder, go.transform,
                hp + fwd * 0.13f + go.transform.right * 0.04f + Vector3.up * 0.075f,
                new Vector3(0.048f, 0.004f, 0.048f), new Color(0.75f, 0.85f, 0.90f),
                Quaternion.Euler(90f, go.transform.eulerAngles.y, 0f));
            // Waistcoat panel + gold buttons on the chest.
            Vector3 cp = chest.position;
            Prim(PrimitiveType.Capsule, go.transform, cp + fwd * 0.135f - Vector3.up * 0.06f,
                new Vector3(0.20f, 0.14f, 0.04f), Candy);
            for (int i = 0; i < 3; i++)
                Prim(PrimitiveType.Sphere, go.transform,
                    cp + fwd * 0.165f + Vector3.up * (0.06f - i * 0.10f),
                    Vector3.one * 0.035f, Gold);
        }

        void AddApron(GameObject go, Animator animator)
        {
            var chest = animator.GetBoneTransform(HumanBodyBones.Chest);
            Vector3 fwd = go.transform.forward;
            Prim(PrimitiveType.Capsule, go.transform,
                chest.position + fwd * 0.135f - Vector3.up * 0.08f,
                new Vector3(0.20f, 0.17f, 0.04f), Candy);
            Prim(PrimitiveType.Cube, go.transform,
                chest.position + fwd * 0.17f + go.transform.right * 0.08f + Vector3.up * 0.14f,
                new Vector3(0.09f, 0.035f, 0.012f), Gold);
        }

        void AddCarryBox(GameObject go, Animator animator)
        {
            var l = animator.GetBoneTransform(HumanBodyBones.LeftHand);
            var r = animator.GetBoneTransform(HumanBodyBones.RightHand);
            Vector3 mid = (l.position + r.position) * 0.5f + Vector3.up * 0.02f;
            Prim(PrimitiveType.Cube, go.transform, mid,
                new Vector3(0.34f, 0.24f, 0.26f), new Color(0.78f, 0.60f, 0.38f),
                Quaternion.Euler(0f, go.transform.eulerAngles.y, 0f));
            Prim(PrimitiveType.Cube, go.transform, mid + Vector3.up * 0.125f,
                new Vector3(0.35f, 0.02f, 0.09f), Candy,
                Quaternion.Euler(0f, go.transform.eulerAngles.y, 0f));
        }

        Camera Stage(out List<GameObject> stageObjects)
        {
            stageObjects = new List<GameObject>();
            foreach (var l in Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
                l.enabled = false;
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.transform.localScale = new Vector3(2f, 1f, 2f);
            floor.GetComponent<MeshRenderer>().sharedMaterial =
                Flat(new Color(0.60f, 0.45f, 0.30f));
            var back = GameObject.CreatePrimitive(PrimitiveType.Cube);
            back.transform.position = new Vector3(0f, 2.4f, -2.4f);
            back.transform.localScale = new Vector3(14f, 7f, 0.2f);
            var wallMat = new Material(Shader.Find("Unlit/Color"));
            wallMat.color = new Color(0.99f, 0.94f, 0.85f);
            back.GetComponent<MeshRenderer>().sharedMaterial = wallMat;
            // Candy/gold stage trim so the palette read is honest.
            var trim = GameObject.CreatePrimitive(PrimitiveType.Cube);
            trim.transform.position = new Vector3(0f, 0.06f, -2.25f);
            trim.transform.localScale = new Vector3(14f, 0.12f, 0.1f);
            trim.GetComponent<MeshRenderer>().sharedMaterial = Flat(Candy);
            stageObjects.Add(floor); stageObjects.Add(back); stageObjects.Add(trim);

            var key = new GameObject("Key");
            var dl = key.AddComponent<Light>();
            dl.type = LightType.Directional; dl.intensity = 1.1f;
            dl.shadows = LightShadows.None;
            dl.color = new Color(1f, 0.96f, 0.90f);
            key.transform.rotation = Quaternion.Euler(48f, -22f, 0f);
            var fill = new GameObject("Fill");
            var fl = fill.AddComponent<Light>();
            fl.type = LightType.Directional; fl.intensity = 0.55f;
            fl.shadows = LightShadows.None;
            fill.transform.rotation = Quaternion.Euler(10f, 24f, 0f);
            stageObjects.Add(key); stageObjects.Add(fill);
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.66f, 0.63f, 0.58f);
            RenderSettings.ambientEquatorColor = new Color(0.60f, 0.55f, 0.48f);
            RenderSettings.ambientGroundColor = new Color(0.54f, 0.47f, 0.39f);

            var camGo = new GameObject("CastCam");
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = 44f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = Cream;
            stageObjects.Add(camGo);
            return cam;
        }

        List<GameObject> Lineup(Slot[] slots, string baronName, string[] staffNames)
        {
            var spawned = new List<GameObject>();
            Vector3[] pos =
            {
                new Vector3(-0.95f, 0f, -0.55f), new Vector3(0f, 0f, -0.62f),
                new Vector3(0.95f, 0f, -0.55f),
                new Vector3(-0.95f, 0f, 0.55f), new Vector3(0f, 0f, 0.62f),
                new Vector3(0.95f, 0f, 0.55f),
            };
            float[] yaw = { 10f, 0f, -10f, 14f, 0f, -14f };
            for (int i = 0; i < slots.Length; i++)
            {
                bool baron = slots[i].name == baronName;
                bool staff = System.Array.IndexOf(staffNames, slots[i].name) >= 0;
                spawned.Add(Spawn(slots[i].name, pos[i], yaw[i], slots[i].state,
                    slots[i].t, baron, staff));
            }
            return spawned;
        }

        [UnityTest]
        public IEnumerator CastOptionFrames()
        {
            Directory.CreateDirectory(Dir);
            var cam = Stage(out var stageObjects);

            var o1 = Lineup(Option1, "Brian", new string[0]);
            yield return DressPending();
            yield return new WaitForSecondsRealtime(0.3f);
            cam.transform.position = new Vector3(0f, 1.55f, 6.4f);
            cam.transform.LookAt(new Vector3(0f, 0.98f, 0f));
            yield return null;
            Snap(cam, "option1_friendly_stylized_lineup");
            // Lead + Baron closer read.
            cam.transform.position = new Vector3(-0.25f, 1.52f, 3.9f);
            cam.transform.LookAt(new Vector3(-0.15f, 1.02f, 0f));
            yield return null;
            Snap(cam, "option1_lead_and_baron_close");
            foreach (var g in o1) Object.Destroy(g);
            yield return null;

            var o2 = Lineup(Option2, "Brian", new string[0]);
            yield return DressPending();
            yield return new WaitForSecondsRealtime(0.3f);
            cam.transform.position = new Vector3(0f, 1.55f, 6.4f);
            cam.transform.LookAt(new Vector3(0f, 0.98f, 0f));
            yield return null;
            Snap(cam, "option2_realistic_everyday_lineup");
            foreach (var g in o2) Object.Destroy(g);
            yield return null;

            var o3 = Lineup(Option3, null, new[] { "Louise", "Martha" });
            yield return DressPending();
            yield return new WaitForSecondsRealtime(0.3f);
            cam.transform.position = new Vector3(0f, 1.55f, 6.4f);
            cam.transform.LookAt(new Vector3(0f, 0.98f, 0f));
            yield return null;
            Snap(cam, "option3_professional_town_lineup");
            foreach (var g in o3) Object.Destroy(g);
            foreach (var g in stageObjects) Object.Destroy(g);
            yield return null;

            // In-store crowds at gameplay distance, one per option.
            yield return CrowdInStore(Option1, "Brian", new string[0],
                "option1_friendly_stylized_in_store");
            yield return CrowdInStore(Option2, "Brian", new string[0],
                "option2_realistic_everyday_in_store");
            yield return CrowdInStore(Option3, null, new[] { "Louise", "Martha" },
                "option3_professional_town_in_store");
            Debug.Log("CAST_OPTION_FRAMES done -> " + Dir);
        }

        IEnumerator CrowdInStore(Slot[] slots, string baronName, string[] staffNames,
            string frameName)
        {
            yield return SceneManager.LoadSceneAsync("Store");
            yield return new WaitForSecondsRealtime(1.5f);
            var view = Object.FindFirstObjectByType<StoreView>();
            Assert.IsNotNull(view);
            Vector3[] pos =
            {
                new Vector3(-2.0f, 0f, 0.6f), new Vector3(0.6f, 0f, 2.7f),
                new Vector3(2.0f, 0f, 0.9f),
                new Vector3(-1.2f, 0f, 2.4f), new Vector3(-0.3f, 0f, 1.2f),
                new Vector3(1.3f, 0f, 2.5f),
                new Vector3(-2.5f, 0f, 2.6f), new Vector3(2.5f, 0f, 2.4f),
            };
            float[] yaw = { 25f, -10f, -30f, 15f, 0f, -18f, 35f, -35f };
            var spawned = new List<GameObject>();
            for (int i = 0; i < pos.Length; i++)
            {
                var slot = slots[i % slots.Length];
                bool baron = slot.name == baronName && i < slots.Length;
                bool staff = System.Array.IndexOf(staffNames, slot.name) >= 0;
                spawned.Add(Spawn(slot.name, pos[i], yaw[i], slot.state,
                    (slot.t + i * 0.17f) % 1f, baron, staff));
            }
            yield return DressPending();
            yield return new WaitForSecondsRealtime(0.4f);
            Snap(view.cam, frameName);
            foreach (var g in spawned) Object.Destroy(g);
        }

        /// <summary>Numeric retarget check: stylized + realistic character
        /// through walk/wave/carry/stock poses; bones finite, head at human
        /// height, hands/feet in sane ranges (no twisted-limb blowups).</summary>
        [UnityTest]
        public IEnumerator RetargetVerification()
        {
            foreach (var name in new[] { "Michelle", "Brian", "Aj", "Pete" })
            {
                foreach (var state in new[] { "Walk", "Wave", "CarryWalk", "Stock", "Bored" })
                {
                    var go = Spawn(name, Vector3.zero, 0f, state, 0.4f);
                    yield return new WaitForSecondsRealtime(0.25f);
                    var animator = go.GetComponentInChildren<Animator>();
                    var head = animator.GetBoneTransform(HumanBodyBones.Head).position;
                    var hips = animator.GetBoneTransform(HumanBodyBones.Hips).position;
                    var lh = animator.GetBoneTransform(HumanBodyBones.LeftHand).position;
                    var rh = animator.GetBoneTransform(HumanBodyBones.RightHand).position;
                    var lf = animator.GetBoneTransform(HumanBodyBones.LeftFoot).position;
                    var rf = animator.GetBoneTransform(HumanBodyBones.RightFoot).position;
                    Debug.Log($"[Retarget] {name}/{state}: headY={head.y:0.00} hipsY={hips.y:0.00} " +
                              $"lh=({lh.x:0.00},{lh.y:0.00},{lh.z:0.00}) rh=({rh.x:0.00},{rh.y:0.00},{rh.z:0.00}) " +
                              $"feetY=({lf.y:0.00},{rf.y:0.00})");
                    Assert.IsTrue(head.y > 1.15f && head.y < 2.05f, $"{name}/{state} head height {head.y}");
                    Assert.IsTrue(hips.y > 0.45f && hips.y < 1.25f, $"{name}/{state} hips height {hips.y}");
                    Assert.IsTrue(Vector3.Distance(lh, hips) < 1.25f, $"{name}/{state} left hand reach");
                    Assert.IsTrue(Vector3.Distance(rh, hips) < 1.25f, $"{name}/{state} right hand reach");
                    Assert.IsTrue(lf.y > -0.35f && rf.y > -0.35f, $"{name}/{state} feet above floor-ish");
                    Object.Destroy(go);
                    yield return null;
                }
            }
            // Whole cast: avatar valid + authored height from bounds.
            foreach (var name in new[]
            {
                "Remy", "Michelle", "Sophie", "Brian", "Megan", "Leonard",
                "Amy", "Louise", "Aj", "Adam", "Martha", "Pete",
            })
            {
                var go = Spawn(name, Vector3.zero, 0f, "Idle", 0.3f);
                yield return new WaitForSecondsRealtime(0.25f);
                var bounds = new Bounds();
                bool first = true;
                foreach (var smr in go.GetComponentsInChildren<SkinnedMeshRenderer>())
                {
                    if (first) { bounds = smr.bounds; first = false; }
                    else bounds.Encapsulate(smr.bounds);
                }
                var headY = go.GetComponentInChildren<Animator>()
                    .GetBoneTransform(HumanBodyBones.Head).position.y;
                Debug.Log($"[Cast] {name}: headY={headY:0.00} boundsH={bounds.size.y:0.00}m " +
                          CharacterLodSetup.Measure(go));
                Assert.IsTrue(headY > 1.15f && headY < 1.95f,
                    name + " head height " + headY);
                Object.Destroy(go);
                yield return null;
            }
        }

        void Snap(Camera cam, string name)
        {
            const int W = 810, H = 1440;
            var rt = new RenderTexture(W, H, 24);
            var prev = cam.targetTexture;
            cam.targetTexture = rt;
            cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(W, H, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, W, H), 0, 0);
            tex.Apply();
            File.WriteAllBytes(Path.Combine(Dir, name + ".png"), tex.EncodeToPNG());
            cam.targetTexture = prev;
            RenderTexture.active = null;
            Object.Destroy(rt); Object.Destroy(tex);
            Debug.Log("[CastFrames] " + name);
        }
    }
}
