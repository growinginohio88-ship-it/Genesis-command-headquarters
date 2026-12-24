using UnityEngine;

namespace RetailBaron.Characters
{
    /// <summary>
    /// 2.8.2 cast (Mark: Option 2+3 combination, "polished MUCH better",
    /// plus variant system): 9 Mixamo bases -> 34 variants via clothing
    /// atlas colourways, hair tint, skin-tone adjustment (baked in the
    /// repaint step), proportion scaling, accessories and animation
    /// personality (here). Prefabs live in Resources/Cast282 so gameplay
    /// can spawn them; raw Mixamo FBX stays out of parity packs.
    /// Faces are shared per base — variants read as different people at
    /// gameplay distance, not in close-up. That is the honest limit.
    /// </summary>
    public class Cast282Figure : MonoBehaviour
    {
        public string variant;
        public string role;
        public int personality; // 0 happy, 1 neutral, 2 tired/sad
    }

    public static class Cast282
    {
        public static readonly string[] Customers =
        {
            "LouiseB", "LouiseC", "LouiseD", "MarthaB", "MarthaC", "MarthaD",
            "PeteB", "PeteC", "PeteD", "MeganB", "MeganC", "MeganD",
            "AdamB", "AdamC", "AdamD", "SophieA", "SophieB", "SophieC",
            "SophieD", "RemyA", "RemyB", "RemyC", "RemyD",
            "LeonardA", "LeonardB", "LeonardC", "LeonardD",
        };
        public static readonly string[] Cashiers = { "MeganCashier", "AdamCashier" };
        public static readonly string[] Managers = { "LouiseManager", "MarthaManager" };
        public static readonly string[] Janitors = { "PeteStocker", "AdamB", "LeonardB" };

        public static string JanitorFor(int index) =>
            Janitors[Mathf.Abs(index) % Janitors.Length];

        static readonly System.Collections.Generic.Dictionary<string, GameObject> Cache =
            new System.Collections.Generic.Dictionary<string, GameObject>();

        public static bool Available => Load("Baron") != null;

        static GameObject Load(string variant)
        {
            if (!Cache.TryGetValue(variant, out var prefab))
            {
                prefab = Resources.Load<GameObject>("Cast282/" + variant);
                Cache[variant] = prefab;
            }
            return prefab;
        }

        /// <summary>Spawn a variant with seed-derived proportions,
        /// accessory and animation personality. Returns null if the
        /// prefab is missing (caller falls back to the procedural cast).</summary>
        public static GameObject Spawn(string variant, string role, int seed)
        {
            var prefab = Load(variant);
            if (prefab == null) return null;
            var go = Object.Instantiate(prefab);
            go.name = variant;
            var fig = go.AddComponent<Cast282Figure>();
            fig.variant = variant;
            fig.role = role;
            fig.personality = Mathf.Abs(seed / 7) % 3;

            // Proportion variants within sane limits: height 0.94-1.06,
            // build 0.92-1.10. Baron/staff keep near-authored proportions.
            bool hero = role == "baron" || role == "manager";
            float h = hero ? 1f : 0.94f + (Mathf.Abs(seed) % 7) * 0.02f;
            float build = hero ? 1f : 0.92f + (Mathf.Abs(seed / 3) % 7) * 0.03f;
            go.transform.localScale = new Vector3(build, h, build);

            if (role == "baron") BaronHeroLight.Attach(go);
            var animator = go.GetComponentInChildren<Animator>();
            if (animator != null)
            {
                animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                animator.applyRootMotion = false;
                if (role == "customer") AddAccessory(go, animator, seed);
            }
            return go;
        }

        public static string CustomerFor(int look) =>
            Customers[Mathf.Abs(look) % Customers.Length];

        // ---- accessories: cap / sun hat / glasses / shoulder bag,
        // seed-picked, fitted to head/hips bones. Simple modeled shapes
        // in Baron palette materials; customers only.
        static Shader _litShader;
        static readonly System.Collections.Generic.Dictionary<(Color32, int, int), Material> MatCache =
            new System.Collections.Generic.Dictionary<(Color32, int, int), Material>();

        static Material Mat(Color c, float smoothness = 0.4f, float metallic = 0f)
        {
            var key = ((Color32)c, Mathf.RoundToInt(smoothness * 100f), Mathf.RoundToInt(metallic * 100f));
            if (MatCache.TryGetValue(key, out var cached) && cached != null) return cached;
            if (_litShader == null) _litShader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var m = new Material(_litShader);
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", metallic);
            MatCache[key] = m;
            return m;
        }

        static GameObject Prim(PrimitiveType type, Transform parent, Vector3 localPos,
            Vector3 scale, Material mat, Quaternion localRot = default)
        {
            var go = GameObject.CreatePrimitive(type);
            Object.Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localRotation = localRot == default ? Quaternion.identity : localRot;
            go.transform.localScale = scale;
            go.GetComponent<MeshRenderer>().sharedMaterial = mat;
            return go;
        }

        // Accessories sized from measured cast landmarks (head bone ->
        // eyes +0.09, head top +0.20, head width ~0.18, face front
        // ~0.12 ahead of the bone) and parented to the HEAD bone with
        // world transform preserved, so hats/glasses follow head motion
        // instead of floating at spawn height. Mark: "how hats sit on
        // heads... sized right and make sense."
        static void AddAccessory(GameObject go, Animator animator, int seed)
        {
            int pick = Mathf.Abs(seed / 11) % 5; // 0 none, 1 cap, 2 sun hat, 3 glasses, 4 bag
            if (pick == 0) return;
            var head = animator.GetBoneTransform(HumanBodyBones.Head);
            if (head == null) return;
            Vector3 fwd = go.transform.forward;
            Vector3 right = go.transform.right;
            Vector3 hp = head.position;
            var holder = new GameObject("Accessory");
            holder.transform.position = hp;
            holder.transform.rotation = go.transform.rotation;
            Color[] palette =
            {
                new Color(0.757f, 0.153f, 0.176f), new Color(0.949f, 0.757f, 0.306f),
                new Color(0.094f, 0.361f, 0.259f), new Color(0.36f, 0.23f, 0.14f),
                new Color(0.15f, 0.21f, 0.38f),
            };
            var mat = Mat(palette[Mathf.Abs(seed / 5) % palette.Length]);
            // Place a primitive in world space (offsets from head bone),
            // parented under holder; holder is re-parented to the head
            // bone at the end with world transform preserved.
            GameObject P(PrimitiveType type, Vector3 offset, Vector3 scale,
                Material m, Quaternion rot = default)
            {
                var prim = Prim(type, holder.transform, Vector3.zero, Vector3.one, m);
                prim.transform.SetPositionAndRotation(hp + offset,
                    rot == default ? go.transform.rotation : rot);
                prim.transform.localScale = scale;
                return prim;
            }
            switch (pick)
            {
                case 1: // cap: crown seated over skull (bottom edge above
                        // the eyes), peak shading the brow, button on top
                    P(PrimitiveType.Sphere, Vector3.up * 0.186f,
                        new Vector3(0.202f, 0.122f, 0.214f), mat);
                    P(PrimitiveType.Cylinder, fwd * 0.124f + Vector3.up * 0.144f,
                        new Vector3(0.164f, 0.009f, 0.148f), mat);
                    P(PrimitiveType.Sphere, Vector3.up * 0.244f,
                        new Vector3(0.028f, 0.016f, 0.028f), mat);
                    P(PrimitiveType.Cylinder, Vector3.up * 0.140f,
                        new Vector3(0.200f, 0.026f, 0.212f),
                        Mat(new Color(0.98f, 0.95f, 0.89f))); // sweatband
                    break;
                case 2: // sun hat: brim above eye line, low crown, band
                    var cream = Mat(new Color(0.98f, 0.95f, 0.89f));
                    P(PrimitiveType.Cylinder, Vector3.up * 0.156f,
                        new Vector3(0.340f, 0.009f, 0.340f), cream);
                    P(PrimitiveType.Sphere, Vector3.up * 0.192f,
                        new Vector3(0.204f, 0.148f, 0.204f), cream);
                    P(PrimitiveType.Cylinder, Vector3.up * 0.166f,
                        new Vector3(0.212f, 0.034f, 0.212f), mat);
                    break;
                case 3: // glasses: frames centred on the eyes (+0.09),
                        // temples running back to the ears
                    var gold = Mat(new Color(0.85f, 0.65f, 0.25f), 0.7f, 0.8f);
                    foreach (float side in new[] { -0.036f, 0.036f })
                    {
                        foreach (float dy in new[] { 0.024f, -0.024f })
                            P(PrimitiveType.Cube,
                                fwd * 0.122f + right * side + Vector3.up * (0.090f + dy),
                                new Vector3(0.058f, 0.006f, 0.005f), gold);
                        foreach (float edge in new[] { -0.029f, 0.029f })
                            P(PrimitiveType.Cube,
                                fwd * 0.122f + right * (side + edge) + Vector3.up * 0.090f,
                                new Vector3(0.006f, 0.052f, 0.005f), gold);
                        // temple arm: frame corner back to ear
                        P(PrimitiveType.Cube,
                            fwd * 0.058f + right * (side + Mathf.Sign(side) * 0.029f)
                                + Vector3.up * 0.108f,
                            new Vector3(0.005f, 0.006f, 0.128f), gold);
                    }
                    P(PrimitiveType.Cube, fwd * 0.122f + Vector3.up * 0.108f,
                        new Vector3(0.026f, 0.006f, 0.005f), gold); // bridge
                    break;
                case 4: // shoulder bag at the hip with strap + clasp;
                        // parented to hips so it rides the body
                    var hips = animator.GetBoneTransform(HumanBodyBones.Hips);
                    if (hips == null) { Object.Destroy(holder); return; }
                    Vector3 hipPos = hips.position;
                    GameObject BP(PrimitiveType type, Vector3 offset, Vector3 scale,
                        Material m, Quaternion rot = default)
                    {
                        var prim = Prim(type, holder.transform, Vector3.zero, Vector3.one, m);
                        prim.transform.SetPositionAndRotation(hipPos + offset,
                            rot == default ? go.transform.rotation : rot);
                        prim.transform.localScale = scale;
                        return prim;
                    }
                    BP(PrimitiveType.Cube, right * 0.225f - Vector3.up * 0.160f,
                        new Vector3(0.062f, 0.230f, 0.270f), mat);
                    BP(PrimitiveType.Cube, right * 0.228f - Vector3.up * 0.062f,
                        new Vector3(0.068f, 0.045f, 0.278f),
                        Mat(new Color(0.949f, 0.757f, 0.306f))); // flap
                    BP(PrimitiveType.Cube, right * 0.262f - Vector3.up * 0.095f,
                        new Vector3(0.012f, 0.040f, 0.050f),
                        Mat(new Color(0.85f, 0.65f, 0.25f), 0.7f, 0.8f)); // clasp
                    // strap: hip bag up across the back to far shoulder
                    var chest = animator.GetBoneTransform(HumanBodyBones.Chest);
                    Vector3 shoulder = (chest != null ? chest.position : hipPos + Vector3.up * 0.42f)
                        - right * 0.16f + Vector3.up * 0.14f;
                    Vector3 bagTop = hipPos + right * 0.225f - Vector3.up * 0.045f;
                    Vector3 mid = (shoulder + bagTop) * 0.5f - fwd * 0.10f;
                    float strapLen = Vector3.Distance(shoulder, bagTop);
                    var strap = Prim(PrimitiveType.Cube, holder.transform,
                        Vector3.zero, Vector3.one, mat);
                    strap.transform.SetPositionAndRotation(mid,
                        Quaternion.LookRotation(bagTop - shoulder, fwd) *
                            Quaternion.Euler(90f, 0f, 0f));
                    strap.transform.localScale = new Vector3(0.035f, strapLen, 0.008f);
                    holder.transform.SetParent(hips, true);
                    return;
            }
            holder.transform.SetParent(head, true);
        }
    }
}
