using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// RB-2.8 (#15 remainder) — the Baron's portrait is no longer a painting.
    /// This is a tiny live stage far below the store: the real Style 1 Baron
    /// model (the player's current age and outfit) on a cream podium, lit by
    /// a local spotlight, filmed by a dedicated camera into a RenderTexture
    /// that feeds the HUD and FTUE portrait frames. He sways gently so the
    /// portrait plainly reads as 3D, and moods are acted, not swapped:
    /// delighted = chin up on gold, worried = chin down on grey.
    /// </summary>
    public class BaronPortraitStage28 : MonoBehaviour
    {
        RenderTexture _rt;
        GameObject _model, _backdrop;
        Material _backdropMat;
        int _age = -1; LowPoly.BaronOutfit _outfit;
        int _mood; float _moodT;
        Transform _modelRoot;

        public Texture Texture => _rt;

        bool _hero;

        public void Sync(int age, LowPoly.BaronOutfit outfit)
        {
            if (_rt == null) Build();
            // RB-2.8.2 beta phase 1: the portrait is the HERO Baron now —
            // the same cast figure who stands in the store (StoreView
            // spawns Cast282 "Baron" when available, ignoring age/outfit
            // there too), not the old LowPoly model. One Baron, one look,
            // title/HUD/store. Age/outfit keys no longer respawn him.
            if (_hero && _model != null) return;
            if (age == _age && outfit == _outfit && _model != null) return;
            _age = age; _outfit = outfit;
            if (_model != null) Destroy(_model);
            _model = Characters.Cast282.Spawn("Baron", "baron", 0);
            _hero = _model != null;
            if (_hero)
            {
                var animator = _model.GetComponentInChildren<Animator>();
                if (animator != null)
                {
                    animator.Play("HappyIdle", 0, 0.3f);
                    animator.speed = 0f; // held pose; the stage sway animates him
                }
                // The stage has its own spot; the Baron's world hero
                // key/rim on top blew the portrait out to pink-white.
                foreach (var l in _model.GetComponentsInChildren<Light>())
                    l.enabled = false;
            }
            else _model = LowPoly.BaronModel.Build(age, outfit);
            // The portrait is a rendering of the Baron, not a second Baron in
            // the world: strip the registry marker BaronModel.Build adds, so
            // the single-Baron guarantee keeps counting the world only.
            var mk = _model.GetComponent<BaronMarker>();
            if (mk != null) { mk.enabled = false; Destroy(mk); }
            _model.name = "PortraitBaron";
            _model.transform.SetParent(transform, false);
            _model.transform.localPosition = new Vector3(0, 0.02f, 0);
            _modelRoot = _model.transform;
        }

        public void SetMood(int mood, float secs) { _mood = mood; _moodT = secs; }

        void Build()
        {
            transform.position = new Vector3(0, -80f, 0);
            _rt = new RenderTexture(256, 256, 16) { name = "BaronPortraitRT28" };
            _rt.Create();

            var podium = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            podium.name = "Podium"; Destroy(podium.GetComponent<Collider>());
            podium.transform.SetParent(transform, false);
            podium.transform.localPosition = new Vector3(0, -0.06f, 0);
            podium.transform.localScale = new Vector3(1.5f, 0.12f, 1.5f);

            // A flat panel, not a drum: a rotated cylinder's scaled height
            // axis became a 5.8-deep tube that swallowed the camera (the
            // striped-bands portrait in the Polish #1 frames).
            _backdrop = GameObject.CreatePrimitive(PrimitiveType.Cube);
            _backdrop.name = "Backdrop"; Destroy(_backdrop.GetComponent<Collider>());
            _backdrop.transform.SetParent(transform, false);
            _backdrop.transform.localPosition = new Vector3(0, 1.25f, -0.85f);
            _backdrop.transform.localScale = new Vector3(3.6f, 3.0f, 0.1f);
            var sh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            _backdropMat = new Material(sh);
            SetBackdrop(new Color(0.98f, 0.95f, 0.89f));
            _backdrop.GetComponent<Renderer>().sharedMaterial = _backdropMat;
            podium.GetComponent<Renderer>().sharedMaterial = _backdropMat;

            var camGo = new GameObject("PortraitCam28");
            camGo.transform.SetParent(transform, false);
            camGo.transform.localPosition = new Vector3(0f, 1.64f, 2.22f); // 2.8.4 icon-faithful bust crop: full top hat crown to chest
            camGo.transform.localRotation = Quaternion.Euler(3.5f, 180f, 0f);
            var cam = camGo.AddComponent<Camera>();
            cam.targetTexture = _rt;
            cam.fieldOfView = 30f;
            cam.nearClipPlane = 0.1f; cam.farClipPlane = 12f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.35f, 0.07f, 0.12f);
            cam.cullingMask = ~0;

            var spotGo = new GameObject("PortraitSpot28");
            spotGo.transform.SetParent(transform, false);
            spotGo.transform.localPosition = new Vector3(0.8f, 3.2f, 2.2f);
            spotGo.transform.LookAt(transform.position + new Vector3(0, 1.1f, 0));
            var spot = spotGo.AddComponent<Light>();
            spot.type = LightType.Spot;
            spot.intensity = 9f; // was 60 for the LowPoly model; hero shader + spot blew out
            spot.range = 12f; spot.spotAngle = 50f;
            spot.color = new Color(1f, 0.95f, 0.86f);

            // Gentle under-brim warm fill so eyes, monocle and smile sparkle cleanly in the HUD portrait.
            var fillGo = new GameObject("PortraitFaceFill28");
            fillGo.transform.SetParent(transform, false);
            fillGo.transform.localPosition = new Vector3(0.15f, 1.50f, 1.75f);
            var fill = fillGo.AddComponent<Light>();
            fill.type = LightType.Point;
            fill.intensity = 1.15f;
            fill.range = 4.5f;
            fill.color = new Color(1f, 0.95f, 0.88f);
        }

        void SetBackdrop(Color c)
        {
            if (_backdropMat == null) return;
            _backdropMat.SetColor("_BaseColor", c);
            if (_backdropMat.HasProperty("_Color")) _backdropMat.SetColor("_Color", c);
        }

        float _pitchNow;

        void Update()
        {
            if (_modelRoot == null) return;
            float t = Time.unscaledTime;
            if (_moodT > 0) _moodT -= Time.unscaledDeltaTime;
            int mood = _moodT > 0 ? _mood : 0;
            float pitch = mood == 1 ? -7f : mood == 2 ? 11f : 0f;
            _pitchNow = Mathf.Lerp(_pitchNow, pitch, 0.12f);
            _modelRoot.localRotation = Quaternion.Euler(_pitchNow, Mathf.Sin(t * 0.7f) * 9f, 0);
            float bob = mood == 1 ? Mathf.Abs(Mathf.Sin(t * 6f)) * 0.05f : 0f;
            _modelRoot.localPosition = new Vector3(0, 0.02f + bob, 0);
            SetBackdrop(mood == 1 ? new Color(0.98f, 0.83f, 0.45f) : mood == 2 ? new Color(0.62f, 0.66f, 0.72f) : new Color(0.98f, 0.95f, 0.89f));
        }

        void OnDestroy()
        {
            if (_rt != null) { _rt.Release(); Destroy(_rt); _rt = null; }
            if (_backdropMat != null) { Destroy(_backdropMat); _backdropMat = null; }
        }
    }
}
