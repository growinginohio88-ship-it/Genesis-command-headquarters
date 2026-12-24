using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// RETIRED (2.8.1, Mark's playtest directive: nothing world-anchored may
    /// move as the camera/player moves). This used to shear a fixture/car
    /// sprite's bands (or feed _Shear to the stacked-sprite shader) by the
    /// angle between the object's facing and the camera, so flat art leaned
    /// toward the viewer while panning. It is now a NO-OP that only resets
    /// any previously-applied shear to zero once on Awake. The serialized
    /// fields stay so existing prefabs (cars, fixtures, decor) deserialize
    /// unchanged and editor setup code that wires them still compiles.
    /// Bands keep their authored fixed mount; the stacked stepY offset is
    /// part of the authored pile and is left exactly as built.
    /// </summary>
    public class StackShear : MonoBehaviour
    {
        public Transform[] bands;        // bottom band first (legacy wiring, unused)
        public float[] bandHeights;      // legacy wiring, unused
        public float stepY = 0.012f;     // legacy wiring, unused
        public float strength = 1f;      // legacy wiring, unused

        [Header("Mesh mode (RB/StackedSprite): shear pinned to zero")]
        public MeshRenderer meshRenderer;

        static readonly int ShearId = Shader.PropertyToID("_Shear");

        void Awake()
        {
            // Pin the shader shear to zero once; never touch it per-frame.
            if (meshRenderer != null)
            {
                var mpb = new MaterialPropertyBlock();
                meshRenderer.GetPropertyBlock(mpb);
                mpb.SetFloat(ShearId, 0f);
                meshRenderer.SetPropertyBlock(mpb);
            }
        }
        // Intentionally no LateUpdate: no camera lookup, no lean, no band motion.
    }
}
