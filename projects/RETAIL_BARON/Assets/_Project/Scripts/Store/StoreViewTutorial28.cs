using UnityEngine;
using RetailBaron.Simulation;

namespace RetailBaron.Store
{
    /// <summary>
    /// RB-2.8 (#21 remainder) — the starter tour's in-world cast:
    /// a translucent GHOST BARON who stands where the step happens and mimes
    /// it (bobbing at the shelf he wants you to fill), a GHOST SHELF showing
    /// exactly where the first shelf goes, and the Baron's lightbulb gag —
    /// a bulb that pops on over his head whenever the tour advances.
    /// Everything here is presentation only: no sim state is touched.
    /// </summary>
    public partial class StoreView
    {
        GameObject _ghostBaron28, _ghostShelf28, _bulb28;
        Material _ghostBaronMat28, _ghostShelfMat28, _bulbMat28;
        float _bulbT28;
        int _ghostStep28 = -1;

        void DisposeTutorial28Materials()
        {
            if (_ghostBaronMat28 != null) { Destroy(_ghostBaronMat28); _ghostBaronMat28 = null; }
            if (_ghostShelfMat28 != null) { Destroy(_ghostShelfMat28); _ghostShelfMat28 = null; }
            if (_bulbMat28 != null) { Destroy(_bulbMat28); _bulbMat28 = null; }
        }

        static Material GhostMat(Color c)
        {
            var sh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var m = new Material(sh);
            m.SetColor("_BaseColor", c);
            if (m.HasProperty("_Color")) m.SetColor("_Color", c);
            m.SetFloat("_Surface", 1f); // transparent
            m.SetFloat("_Blend", 0f);
            m.renderQueue = 3000;
            return m;
        }

        static void Ghostify(GameObject go, Material mat)
        {
            foreach (var r in go.GetComponentsInChildren<Renderer>(true))
            {
                r.sharedMaterial = mat;
                r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            }
            foreach (var c in go.GetComponentsInChildren<Collider>(true)) c.enabled = false;
        }

        /// <summary>Show/refresh the ghost cast for a tutorial step. Called
        /// every frame while the tour runs; cheap after the first build.</summary>
        public void TutorialGhostShow28(int step, StoreSimulation s)
        {
            if (_root == null || s == null) return;
            if (_ghostBaronMat28 == null)
            {
                _ghostBaronMat28 = GhostMat(new Color(0.30f, 0.85f, 0.78f, 0.42f));
                _ghostShelfMat28 = GhostMat(new Color(1f, 0.82f, 0.35f, 0.38f));
            }
            if (_ghostBaron28 == null)
            {
                _ghostBaron28 = LowPoly.BaronModel.Build(BaronAgeNow, BaronOutfitNow);
                // A ghost is not a second Baron: strip the registry marker
                // (the single-Baron guarantee counts the world, not the tour).
                var mk = _ghostBaron28.GetComponent<BaronMarker>();
                if (mk != null) { mk.enabled = false; Destroy(mk); }
                _ghostBaron28.name = "GhostBaron28";
                _ghostBaron28.transform.SetParent(_root, false);
                Ghostify(_ghostBaron28, _ghostBaronMat28);
            }
            // Where the step happens.
            Vector3 spot = BaronEntrancePos();
            Shelf firstPlaced = null, firstTray = null;
            foreach (var sh in s.Shelves)
            {
                if (sh.Placed && firstPlaced == null) firstPlaced = sh;
                if (!sh.Placed && firstTray == null) firstTray = sh;
            }
            bool wantShelf = false;
            if (step == 1 && firstTray != null) { spot = World(firstTray.Position); wantShelf = true; }
            else if ((step == 2 || step == 3) && firstPlaced != null) spot = World(firstPlaced.Position);
            else if (step == 4 && _register != null) spot = _register.position;
            else if (step == 5 && FirstCustomerWorld28(out var cw)) spot = cw;
            else if (firstPlaced != null) spot = World(firstPlaced.Position);

            _ghostBaron28.SetActive(true);
            _ghostBaron28.transform.position = spot + new Vector3(1.15f, 0, 0.35f);
            _ghostBaron28.transform.rotation = Quaternion.Euler(0, -35f, 0);

            if (wantShelf)
            {
                if (_ghostShelf28 == null)
                {
                    _ghostShelf28 = LowPoly.ShelfUnitModel.Build(firstTray.Fixture);
                    _ghostShelf28.name = "GhostShelf28";
                    _ghostShelf28.transform.SetParent(_root, false);
                    Ghostify(_ghostShelf28, _ghostShelfMat28);
                }
                _ghostShelf28.SetActive(true);
                _ghostShelf28.transform.position = spot;
                _ghostShelf28.transform.rotation = Quaternion.identity;
            }
            else if (_ghostShelf28 != null) _ghostShelf28.SetActive(false);
            _ghostStep28 = step;
        }

        public void TutorialGhostHide28()
        {
            if (_ghostBaron28 != null) _ghostBaron28.SetActive(false);
            if (_ghostShelf28 != null) _ghostShelf28.SetActive(false);
            _ghostStep28 = -1;
        }

        /// <summary>The lightbulb gag: a bulb pops on over the real Baron's
        /// head (tutorial step advance, daily-objective claim, rank moments).</summary>
        public void FlashIdea28()
        {
            if (_baronAnim == null) return;
            if (_bulb28 == null)
            {
                _bulb28 = new GameObject("IdeaBulb28");
                var stem = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                stem.name = "Stem"; Destroy(stem.GetComponent<Collider>());
                stem.transform.SetParent(_bulb28.transform, false);
                stem.transform.localPosition = new Vector3(0, -0.16f, 0);
                stem.transform.localScale = new Vector3(0.07f, 0.10f, 0.07f);
                var bulb = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                bulb.name = "Bulb"; Destroy(bulb.GetComponent<Collider>());
                bulb.transform.SetParent(_bulb28.transform, false);
                bulb.transform.localScale = Vector3.one * 0.30f;
                var sh = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color");
                if (_bulbMat28 == null)
                {
                    _bulbMat28 = new Material(sh);
                    _bulbMat28.SetColor("_BaseColor", new Color(1f, 0.85f, 0.25f));
                    if (_bulbMat28.HasProperty("_Color")) _bulbMat28.SetColor("_Color", new Color(1f, 0.85f, 0.25f));
                }
                bulb.GetComponent<Renderer>().sharedMaterial = _bulbMat28;
                stem.GetComponent<Renderer>().sharedMaterial = _bulbMat28;
                _bulb28.transform.SetParent(_baronAnim.transform, false);
                _bulb28.transform.localPosition = new Vector3(0, 2.45f, 0);
            }
            _bulb28.SetActive(true);
            _bulbT28 = 1.4f;
        }

        /// <summary>First live customer's chest-height world position (for the
        /// step-5 pulse ring, which must sit on an actual customer).</summary>
        public bool FirstCustomerWorld28(out Vector3 pos)
        {
            foreach (var kv in _customers)
            {
                pos = kv.Value.root.transform.position + Vector3.up * 1.1f;
                return true;
            }
            pos = Vector3.zero;
            return false;
        }

        void TickTutorial28()
        {
            float t = Time.unscaledTime;
            if (_ghostBaron28 != null && _ghostBaron28.activeSelf)
            {
                var p = _ghostBaron28.transform.position;
                _ghostBaron28.transform.position = new Vector3(p.x, Mathf.Abs(Mathf.Sin(t * 2.6f)) * 0.07f, p.z);
            }
            if (_ghostShelf28 != null && _ghostShelf28.activeSelf)
            {
                float k = 1f + 0.025f * Mathf.Sin(t * 3.2f);
                _ghostShelf28.transform.localScale = new Vector3(k, 1f, k);
            }
            if (_bulb28 != null && _bulb28.activeSelf)
            {
                _bulbT28 -= Time.unscaledDeltaTime;
                if (_bulbT28 <= 0) _bulb28.SetActive(false);
                else
                {
                    float age = 1.4f - _bulbT28;
                    float pop = age < 0.18f ? Mathf.Lerp(0.2f, 1.15f, age / 0.18f) : 1.15f - 0.15f * Mathf.Min(1f, (age - 0.18f) / 0.3f);
                    _bulb28.transform.localScale = Vector3.one * pop;
                }
            }
        }
    }
}
