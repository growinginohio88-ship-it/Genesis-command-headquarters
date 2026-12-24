using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>RB-2.8 (#15): StoreView's side of the live portrait stage —
    /// owns one stage, keeps it synced to the Baron's current age/outfit,
    /// and exposes its texture + mood control to the HUD.</summary>
    public partial class StoreView
    {
        BaronPortraitStage28 _portrait28;

        public Texture BaronPortraitTexture28 => _portrait28 != null ? _portrait28.Texture : null;

        public void EnsurePortrait28()
        {
            if (!UseLowPoly || _sim == null) return;
            if (_portrait28 == null)
            {
                var go = new GameObject("BaronPortraitStage28");
                _portrait28 = go.AddComponent<BaronPortraitStage28>();
            }
            _portrait28.Sync(BaronAgeNow, BaronOutfitNow);
        }

        /// <summary>mood: 1 delighted, 2 worried, anything else = welcome.</summary>
        public void BaronPortraitMood28(int mood, float secs)
        {
            if (_portrait28 != null) _portrait28.SetMood(mood, secs);
        }

        // ------------------------------------------------------------ staff uniforms (#14)
        public static readonly Color[] UniformColors28 =
        {
            new Color(0.353f, 0.071f, 0.125f), // Maroon
            new Color(0.055f, 0.486f, 0.420f), // Teal
            new Color(0.118f, 0.227f, 0.541f), // Navy
            new Color(0.72f, 0.53f, 0.10f),    // Gold
            new Color(0.078f, 0.325f, 0.176f), // Forest
            new Color(0.345f, 0.110f, 0.529f), // Plum
        };
        int _uniformApplied28 = -1;

        /// <summary>RB-2.8 (#14): the uniform colour repaints every staff
        /// figure's torso (stockers, cashiers, guards, the manager) — the
        /// apron stays cream so staff still read as staff.</summary>
        public void RefreshStaffUniforms28()
        {
            if (_sim == null) return;
            int idx = Mathf.Clamp(_sim.Sandbox.UniformColor, 0, UniformColors28.Length - 1);
            _uniformApplied28 = idx;
            var col = UniformColors28[idx];
            var mpb = new MaterialPropertyBlock();
            void Paint(GameObject root)
            {
                if (root == null) return;
                foreach (var t in root.GetComponentsInChildren<Transform>(true))
                {
                    if (t.name != "Torso") continue;
                    var r = t.GetComponent<Renderer>();
                    if (r == null) continue;
                    r.GetPropertyBlock(mpb);
                    mpb.SetColor("_BaseColor", col);
                    mpb.SetColor("_Color", col);
                    r.SetPropertyBlock(mpb);
                }
            }
            foreach (var kv in _stockers) Paint(kv.Value.root);
            foreach (var g in _guards) Paint(g.root);
            if (_managerView != null) Paint(_managerView.root);
            foreach (var f in _cashierFigures) Paint(f);
        }

        internal void TickUniform28()
        {
            if (_sim != null && _sim.Sandbox.UniformColor != _uniformApplied28) RefreshStaffUniforms28();
        }
    }
}
