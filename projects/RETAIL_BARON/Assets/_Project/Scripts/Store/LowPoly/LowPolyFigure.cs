using UnityEngine;

namespace RetailBaron.Store.LowPoly
{
    public enum FigurePose { Auto, Idle, Wave, Carry, Point, PushCart, HatTip, Handoff }

    /// <summary>
    /// Style 1 (revamp 2.7, workstream 2) — the animation driver for the low-poly cast.
    /// It replaces the puppet's procedural animation for the 3D figures: the pivots the
    /// builders expose (shoulders / hips / head / body) are swung in code — idle breath
    /// and bob, walk stride from the figure's ACTUAL world movement (so StoreView's
    /// existing MovePerson contract — position + heading from the sim — drives the
    /// limbs with no other wiring), and the named poses the playable-Baron loop needs.
    ///
    /// FIX #6 lives here for the 3D cast: the Wave pose moves the right arm's shoulder
    /// pivot FORWARD of the torso plane (z = +0.34, torso front is ~+0.15) before it
    /// raises, so the waving hand can never render behind the body — it is a property
    /// of the pose geometry, verifiable headless via <see cref="WaveArmInFrontOfTorso"/>.
    ///
    /// Poses: Idle, Wave, Carry (both arms forward holding a box — the carry box is a
    /// child named "CarryBox", or an active sibling "Box" as StoreView's stockers use),
    /// Point, PushCart (both arms forward-down, for shoppers with carts/baskets).
    /// The Baron auto-waves while idle, like the puppet did (6–12 s cadence).
    /// </summary>
    public class LowPolyFigure : MonoBehaviour
    {
        [Header("Pivots (wired by the model builders)")]
        public Transform body;    // bob / lean group
        public Transform head;
        public Transform armL, armR, legL, legR;
        public Transform elbowL, elbowR, kneeL, kneeR; // 2.8.1 two-segment limbs
        public float leanBaseDeg; // builder-set posture lean (hurried/elder), kept by poses
        public Transform carryBox;
        public bool isBaron;
        public float torsoFrontZ = 0.15f;   // local z of the torso's front face

        public FigurePose Pose { get; private set; } = FigurePose.Auto;
        FigurePose _manual = FigurePose.Auto;
        float _manualT;
        float _t, _phase, _waveTimer = 5f;
        Vector3 _lastPos;
        bool _hasLast;
        System.Random _rng;
        Vector3 _armRBasePos, _armLBasePos;
        bool _armRBaseSet, _armLBaseSet;

        void Awake()
        {
            _rng = new System.Random(GetInstanceID() * 7919 + 31);
            CaptureBases();
        }

        void Start()
        {
            // Hair/hat/fringe shadows across the face read as a wide dark
            // grin (friendly-cast frame QA) — the head subtree never casts.
            if (head != null)
                foreach (var r in head.GetComponentsInChildren<MeshRenderer>())
                    r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        }

        /// <summary>Record each arm pivot's shoulder position the first time that
        /// arm is actually wired. 2.8.1 ROOT-CAUSE FIX ("people don't have
        /// arms"): the builders AddComponent this figure to an ACTIVE root, so
        /// Awake runs immediately — BEFORE fig.armL/armR are assigned. The old
        /// code latched a single "bases set" flag in that Awake with both bases
        /// at (0,0,0), so the first ApplyPose teleported both shoulder pivots
        /// to the body origin: idle arms hung underground (invisible shoppers)
        /// and the Baron's auto-wave raised one arm diagonally from his feet.
        /// Capture is therefore per-arm and lazy: an arm's base is taken only
        /// once the arm exists, never from the unwired state. Builders also
        /// call this explicitly after wiring.</summary>
        public void CaptureBases()
        {
            if (!_armRBaseSet && armR != null) { _armRBasePos = armR.localPosition; _armRBaseSet = true; }
            if (!_armLBaseSet && armL != null) { _armLBasePos = armL.localPosition; _armLBaseSet = true; }
        }

        /// <summary>Play a pose. Seconds &gt; 0 makes it a timed one-shot that falls back
        /// to Auto; seconds &lt;= 0 holds until changed. SetPose applies the pose
        /// IMMEDIATELY (pivots move synchronously) so tests and callers never wait a frame.</summary>
        public void SetPose(FigurePose pose, float seconds = 0f)
        {
            CaptureBases();
            _manual = pose;
            _manualT = seconds;
            Pose = pose;
            ApplyPose(0f);
        }

        /// <summary>Fix #6 predicate: with the Wave pose applied, is the waving hand's
        /// tip in FRONT of the torso plane (figure-local z beyond the torso front)?</summary>
        public bool WaveArmInFrontOfTorso()
        {
            if (armR == null) return false;
            var tip = armR.childCount > 0 ? FarthestTip(armR) : armR;
            var local = transform.InverseTransformPoint(tip.position);
            return local.z > torsoFrontZ + 0.02f;
        }

        Transform FarthestTip(Transform t)
        {
            // The hand/glove is the child farthest from the shoulder pivot
            // (true in every pose; "lowest child" stopped being the hand once
            // the arm raises overhead and a shoulder cap sits at the pivot).
            Transform best = t; float bestD = -1f;
            foreach (var c in t.GetComponentsInChildren<Transform>(true))
            {
                if (c == t) continue;
                float d = (c.position - t.position).sqrMagnitude;
                if (d > bestD) { bestD = d; best = c; }
            }
            return best;
        }

        bool CarryBoxActive()
        {
            if (carryBox != null) return carryBox.gameObject.activeInHierarchy;
            // StoreView stockers carry a sibling prop named "Box" on the holder root.
            var p = transform.parent;
            if (p != null)
                for (int i = 0; i < p.childCount; i++)
                {
                    var c = p.GetChild(i);
                    if ((c.name == "Box" || c.name == "CarryBox") && c.gameObject.activeInHierarchy) return true;
                }
            return false;
        }

        void Update()
        {
            float dt = Time.deltaTime;
            if (dt <= 0f) return;
            _t += dt;
            CaptureBases();

            if (_manualT > 0f)
            {
                _manualT -= dt;
                if (_manualT <= 0f) { _manual = FigurePose.Auto; Pose = FigurePose.Auto; }
            }

            // World-speed estimate: StoreView moves the holder; the limbs follow.
            float speed = 0f;
            if (_hasLast) speed = (transform.position - _lastPos).magnitude / dt;
            _lastPos = transform.position; _hasLast = true;

            FigurePose active = _manual;
            if (active == FigurePose.Auto)
            {
                if (CarryBoxActive()) active = FigurePose.Carry;
                else if (speed > 0.15f) active = FigurePose.Idle; // walk swing handled below
                else active = FigurePose.Idle;
                // The Baron greets the room now and then while idling (puppet parity).
                if (isBaron && speed <= 0.15f && !CarryBoxActive())
                {
                    _waveTimer -= dt;
                    if (_waveTimer <= 0f) { SetPose(FigurePose.Wave, 1.7f); _waveTimer = 6f + (float)_rng.NextDouble() * 6f; return; }
                }
            }
            Pose = active;
            if (speed > 0.15f && active == FigurePose.Idle) _phase += dt * 7.4f * Mathf.Clamp(speed, 0.4f, 1.6f);
            ApplyPose(speed);
        }

        /// <summary>Walk-cycle limb swing (degrees, X axis): each arm swings
        /// OPPOSITE its same-side leg, like a real gait. Static + public so
        /// EditMode tests can pin the counter-phase without rendering.</summary>
        public static void WalkSwing(float phase,
            out float armLX, out float armRX, out float legLX, out float legRX)
        {
            float s = Mathf.Sin(phase);
            legLX = s * 26f; legRX = -s * 26f;
            armLX = -s * 24f; armRX = s * 24f;
        }

        void ApplyPose(float speed)
        {
            CaptureBases();
            // Targets: arm/leg X = forward/back swing, arm Z = sideways raise.
            // Z sign convention (arm hangs along -Y from the shoulder): the
            // LEFT arm abducts outward with NEGATIVE z, the RIGHT arm with
            // POSITIVE z (2.8.1 sign fix — rest arms hang clear of the torso).
            // Elbow X bends the forearm forward (negative = forward, like the
            // shoulder); knee X bends the shin backward (positive).
            float aLX = 0f, aLZ = -9f, aRX = 0f, aRZ = 9f, lLX = 0f, lRX = 0f;
            float eLX = -14f, eRX = -14f, eRZ = 0f, kL = 2f, kR = 2f; // natural resting bend
            float headX = 0f, headY = Mathf.Sin(_t * 0.42f) * 5f; // idle look-around
            float lean = 0f, roll = Mathf.Sin(_t * 0.55f) * 1.1f; // idle weight shift
            float armRZ = _armRBasePos.z, armLZ = _armLBasePos.z;
            float bob = Mathf.Sin(_t * 1.9f) * 0.008f; // breathing
            bool walking = speed > 0.15f && Pose == FigurePose.Idle;
            if (walking)
            {
                WalkSwing(_phase, out aLX, out aRX, out lLX, out lRX);
                aLZ = -11f; aRZ = 11f;
                // Elbows pump a little with the stride; knees bend through the
                // swing phase (leg travelling forward), straighten at heel strike.
                eLX = -16f - 9f * Mathf.Sin(_phase);
                eRX = -16f + 9f * Mathf.Sin(_phase);
                kL = 4f + 34f * Mathf.Max(0f, -Mathf.Cos(_phase));
                kR = 4f + 34f * Mathf.Max(0f, Mathf.Cos(_phase));
                bob = Mathf.Abs(Mathf.Cos(_phase)) * 0.035f;
                lean = 4f; roll = Mathf.Sin(_phase) * 2.2f; headY = 0f;
            }
            switch (Pose)
            {
                case FigurePose.Wave:
                    // FIX #6: pivot steps FORWARD of the torso plane first, then
                    // raises up beside the head (positive z = outward for the
                    // right arm); the elbow does the waving wiggle.
                    armRZ = 0.34f;
                    aRX = -14f;
                    aRZ = 158f + Mathf.Sin(_t * 9.5f) * 7f;
                    eRX = -10f; eRZ = 12f + Mathf.Sin(_t * 9.5f) * 20f;
                    headX = -4f; headY = 6f;
                    break;
                case FigurePose.Carry:
                    // Two-segment grip: shoulders reach modestly forward, elbows
                    // bend so the hands land on the box's lower front corners,
                    // outside its sides — not over the top, not through it.
                    armLZ = 0.14f; armRZ = 0.14f;
                    aLX = -25f; aRX = -25f; aLZ = -5f; aRZ = 5f;
                    eLX = -32f; eRX = -32f;
                    headX = 7f; headY = 0f; lean = 3f;
                    if (carryBox != null) carryBox.gameObject.SetActive(true);
                    break;
                case FigurePose.Point:
                    // Restock/browse reach: arm forward at shelf height with a
                    // small repeated reach-and-settle, head turned to the work.
                    armRZ = 0.20f;
                    aRX = -78f + Mathf.Sin(_t * 2.6f) * 5f; aRZ = -8f;
                    eRX = -10f + Mathf.Sin(_t * 2.6f + 0.7f) * 9f;
                    aLX = -12f; eLX = -24f;
                    headX = 4f; headY = 10f; lean = 3f;
                    break;
                case FigurePose.PushCart:
                    // Both hands forward-down onto the cart/basket handle,
                    // elbows soft, angled slightly inward toward it.
                    armLZ = 0.14f; armRZ = 0.14f;
                    aLX = -34f; aRX = -34f; aLZ = 6f; aRZ = -6f;
                    eLX = -18f; eRX = -18f;
                    headX = 5f; headY = 0f; lean = 4f;
                    break;
                case FigurePose.HatTip:
                    // The Baron's signature greeting: right arm steps FORWARD of
                    // the torso (fix-#6 rule) and rises beside the head, elbow
                    // bending the hand in to the hat brim while the head dips.
                    armRZ = 0.34f;
                    aRX = -20f; aRZ = 162f; eRX = -24f; eRZ = 40f;
                    headX = 13f; headY = 0f; lean = 5f;
                    break;
                case FigurePose.Handoff:
                    // Checkout scan/handoff: right arm forward at waist height,
                    // forearm sweeping side to side over the scanner, head down
                    // watching the goods; left arm rests bent at the waist.
                    armRZ = 0.22f;
                    aRX = -52f; aRZ = -6f + Mathf.Sin(_t * 3.4f) * 7f;
                    eRX = -22f + Mathf.Sin(_t * 3.4f + 0.6f) * 8f;
                    aLX = -16f; eLX = -30f;
                    headX = 9f; headY = 4f; lean = 3f;
                    break;
            }
            // Pivot x/y NEVER change from the captured shoulder position; only
            // z steps forward for the in-front poses. If a base somehow was
            // never captured, leave the pivot where the builder put it rather
            // than snapping it to the origin (the 2.8.1 arms bug).
            if (armL != null)
            {
                armL.localRotation = Quaternion.Euler(aLX, 0f, aLZ);
                if (_armLBaseSet)
                    armL.localPosition = new Vector3(_armLBasePos.x, _armLBasePos.y, armLZ);
            }
            if (armR != null)
            {
                armR.localRotation = Quaternion.Euler(aRX, 0f, aRZ);
                if (_armRBaseSet)
                    armR.localPosition = new Vector3(_armRBasePos.x, _armRBasePos.y, armRZ);
            }
            if (elbowL != null) elbowL.localRotation = Quaternion.Euler(eLX, 0f, 0f);
            if (elbowR != null) elbowR.localRotation = Quaternion.Euler(eRX, 0f, eRZ);
            if (legL != null) legL.localRotation = Quaternion.Euler(lLX, 0f, 0f);
            if (legR != null) legR.localRotation = Quaternion.Euler(lRX, 0f, 0f);
            if (kneeL != null) kneeL.localRotation = Quaternion.Euler(kL, 0f, 0f);
            if (kneeR != null) kneeR.localRotation = Quaternion.Euler(kR, 0f, 0f);
            if (body != null)
            {
                body.localPosition = new Vector3(0f, bob, 0f);
                body.localRotation = Quaternion.Euler(leanBaseDeg + lean, 0f, roll);
            }
            if (head != null) head.localRotation = Quaternion.Euler(headX, headY, Mathf.Sin(_t * 0.55f) * 2f);
        }
    }
}
