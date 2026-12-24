using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Prototype 2.1 — one stacked part: the same sprite drawn as N slices, each offset
    /// a step higher (and, when the entity turns, a step further sideways). The rig
    /// drives SetShear every frame; slice i sits at base + (0, i*stepY, 0) and leans by
    /// shear * (its height up the figure), so a turning figure's slices fan exactly like
    /// a hand-stacked sprite pile. Slice local positions are pre-scaled space (the part
    /// group carries the world scale), so stepY is in sprite-local units.
    /// </summary>
    public class SliceStack : MonoBehaviour
    {
        public Transform[] slices;       // bottom slice first
        public float[] sliceHeights;     // figure-space height (m) of each slice's pivot
        public float stepY = 0.016f;     // WORLD y step between slices (metres)
        public float unitScale = 1f;     // the part group's scale (sprite units -> metres)

        // Prototype 2.2 — directional views: genuine side / back art for this part,
        // swapped in by the rig as the figure's heading crosses the view buckets.
        // Any slot left empty falls back to the front sprite.
        public Sprite sprFront, sprSide, sprBack;
        public bool farSide;             // the far leg in profile: same art, shaded a step darker
        int _view = -1;

        public int SliceCount => slices != null ? slices.Length : 0;
        public void RefreshView() { int view = _view; _view = -1; SetView(view < 0 ? 0 : view); }

        /// <summary>Swap every slice to a view's sprite (0 front, 1 side, 2 back).</summary>
        public void SetView(int view)
        {
            if (view == _view || slices == null) return;
            _view = view;
            var s = view == 1 ? sprSide : view == 2 ? sprBack : sprFront;
            if (s == null) s = sprFront;
            if (s == null) return;
            var tint = farSide && view == 1 ? new Color(0.78f, 0.78f, 0.84f, 1f) : Color.white;
            for (int i = 0; i < slices.Length; i++)
            {
                if (slices[i] == null) continue;
                var sr = slices[i].GetComponent<SpriteRenderer>();
                if (sr == null) continue;
                sr.sprite = s;
                sr.color = tint;
            }
        }

        Vector3[] _base;
        float _shear = float.NaN;

        void Awake()
        {
            if (slices == null) return;
            _base = new Vector3[slices.Length];
            for (int i = 0; i < slices.Length; i++)
                if (slices[i] != null) _base[i] = slices[i].localPosition;
        }

        public void SetShear(float shearPerMeter)
        {
            // 2.8.1 (Mark: nothing moves as you move around): slice shear is
            // retired. Whatever a legacy caller asks for, slices sit at their
            // fixed stacked offsets (base + i*stepY) and never lean.
            shearPerMeter = 0f;
            if (slices == null || _base == null || shearPerMeter == _shear) return;
            _shear = shearPerMeter;
            float us = unitScale <= 0f ? 1f : unitScale;
            for (int i = 0; i < slices.Length; i++)
            {
                if (slices[i] == null) continue;
                float h = sliceHeights != null && i < sliceHeights.Length ? sliceHeights[i] : 0f;
                slices[i].localPosition = _base[i] + new Vector3(shearPerMeter * h / us, i * stepY / us, 0f);
            }
        }
    }
}
