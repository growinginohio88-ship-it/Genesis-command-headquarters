using UnityEngine;

namespace RetailBaron.Characters
{
    /// <summary>
    /// Baron hero lighting (2.8.2 polish iteration 3; Mark: "Polish,
    /// textures, shaders, light"). A warm key spot + gold rim point
    /// parented to the Baron so he pops at the entrance, in the store
    /// and in close-up wherever he stands, plus a soft contact blob
    /// grounding him on the floor (the sun's shadow map alone leaves
    /// him floating at gameplay distance). No shadows on either light
    /// (URP asset has additional-light shadows off — mobile budget);
    /// range-limited so the cost stays local. Attached by Cast282.Spawn
    /// for the baron role only.
    /// </summary>
    public class BaronHeroLight : MonoBehaviour
    {
        public static void Attach(GameObject baron)
        {
            if (baron.GetComponent<BaronHeroLight>() != null) return;
            baron.AddComponent<BaronHeroLight>();
        }

        void Awake()
        {
            // Warm key: front-right-top, aimed gently at his chest/face.
            var keyGo = new GameObject("BaronHeroKey");
            keyGo.transform.SetParent(transform, false);
            keyGo.transform.localPosition = new Vector3(1.5f, 2.35f, 2.4f);
            keyGo.transform.LookAt(transform.position + Vector3.up * 1.48f);
            var key = keyGo.AddComponent<Light>();
            key.type = LightType.Spot;
            key.color = new Color(1f, 0.91f, 0.78f);
            key.intensity = 2.0f;
            key.range = 8f;
            key.spotAngle = 52f;
            key.innerSpotAngle = 32f;
            key.shadows = LightShadows.None;

            // Soft under-brim face bounce fill: keeps BOTH eyes, rosy cheeks & smile warm
            // and luminous beneath the top hat brim (matches main menu icon warmth).
            var fillGo = new GameObject("BaronFaceFill");
            fillGo.transform.SetParent(transform, false);
            fillGo.transform.localPosition = new Vector3(0.15f, 1.50f, 1.75f);
            var fill = fillGo.AddComponent<Light>();
            fill.type = LightType.Point;
            fill.color = new Color(1f, 0.93f, 0.84f);
            fill.intensity = 1.05f;
            fill.range = 4.5f;
            fill.shadows = LightShadows.None;

            // Gold rim: behind-left, separates coat/hat from backdrop.
            var rimGo = new GameObject("BaronHeroRim");
            rimGo.transform.SetParent(transform, false);
            rimGo.transform.localPosition = new Vector3(-1.9f, 2.1f, -2.1f);
            var rim = rimGo.AddComponent<Light>();
            rim.type = LightType.Point;
            rim.color = new Color(1f, 0.72f, 0.35f);
            rim.intensity = 1.4f;
            rim.range = 6.5f;
            rim.shadows = LightShadows.None;

            // Contact grounding blob under his shoes.
            var blobTex = Resources.Load<Texture2D>("Hero/RB_HeroBlobShadow");
            var shader = Shader.Find("Universal Render Pipeline/Unlit")
                         ?? Shader.Find("Unlit/Transparent");
            if (blobTex != null && shader != null)
            {
                var blob = GameObject.CreatePrimitive(PrimitiveType.Quad);
                blob.name = "BaronContactShadow";
                Destroy(blob.GetComponent<Collider>());
                blob.transform.SetParent(transform, false);
                blob.transform.localPosition = new Vector3(0f, 0.02f, 0.02f);
                blob.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                blob.transform.localScale = new Vector3(1.05f, 1.05f, 1f);
                var mat = new Material(shader);
                mat.SetTexture("_BaseMap", blobTex);
                mat.mainTexture = blobTex;
                mat.SetColor("_BaseColor", new Color(0.16f, 0.08f, 0.06f, 1f));
                mat.SetFloat("_Surface", 1f);
                mat.SetFloat("_Blend", 0f);
                mat.SetFloat("_SrcBlend", 5f);  // SrcAlpha
                mat.SetFloat("_DstBlend", 10f); // OneMinusSrcAlpha
                mat.SetFloat("_ZWrite", 0f);
                mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                mat.renderQueue = 2990;
                var r = blob.GetComponent<MeshRenderer>();
                r.sharedMaterial = mat;
                r.shadowCastingMode =
                    UnityEngine.Rendering.ShadowCastingMode.Off;
                r.receiveShadows = false;
            }
        }
    }
}
