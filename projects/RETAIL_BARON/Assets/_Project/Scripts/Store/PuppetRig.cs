using RetailBaron.Feel;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Prototype 2.0 — hand-rolled skeletal cutout puppet (the 2D Animation package is not
    /// available offline in this project, so the rig is a part hierarchy animated in code).
    /// Parts (head / torso / armL / armR / legL / legR or a single legBoth) hang from a
    /// breathing "Body" group inside a "Visual" group anchored to the figure's facing
    /// (2.8.1: the old yaw billboard is retired — Mark: nothing moves as you move
    /// around; front/side/back art is picked from heading vs the fixed store front).
    /// Every pose is a set
    /// of targets the live values damp toward (exponential ease, never linear), walk cycles
    /// are phase-driven sine work with body bob and counter-swinging arms, and the Baron
    /// adds a blink cycle, an occasional idle wave, a hat-tip and whole-pose sprite swaps
    /// (young Baron only) for wave / hat-tip. No per-frame allocations.
    /// </summary>
    public class PuppetRig : MonoBehaviour
    {
        [Header("Hierarchy (wired by Proto2Setup)")]
        public Transform visual;      // facing-anchored group (billboard retired 2.8.1)
        public Transform body;        // bob / lean group
        public Transform head, torso, armL, armR, legL, legR, legBoth;
        public SpriteRenderer poseRenderer;   // whole-pose overlay (Baron young wave / hat-tip)
        public Sprite poseWave, poseHatTip;
        public bool isBaron;
        public bool allowWholePose = true;

        [Header("Prototype 2.1 — stacking + two-segment legs")]
        public Transform kneeL, kneeR, kneeBoth;   // shin groups hinged under the thighs
        public SliceStack[] stacks;                // every part is a slice stack (fixed offsets, no shear)
        float _relDeg;

        // Prototype 2.2 — directional views: front / side / back art per part.
        int _viewBucket = -1;

        [Header("Feel")]
        public float walkFreq = 7.4f;         // stride radians per second at speedFactor 1
        [HideInInspector] public float speedFactor = 1f;

        // FIX #6 (2.7 workstream 2): while waving, the right arm's slices are lifted
        // ABOVE the head stack in sorting order (head is order 40s; wave arm goes to
        // 55+) and force-shown even in the side view — the wave can no longer render
        // behind the body/head. Original orders are restored when the wave ends.
        int[] _armRBaseOrders;
        bool _waveArmFront;

        string _state = "Idle";
        string _oneShot;
        float _oneShotT, _oneShotDur;
        float _phase, _t, _blinkT = 1.6f, _blinkPhase = -1f, _waveTimer = 5f;
        int _stepBeat;   // RB-U07: last gait beat a footstep fired on
        System.Random _rng;

        // damped pose values
        float _aL, _aR, _lL, _lR, _lB, _kneeL, _kneeR, _kneeB, _bodyY, _bodyTilt, _headTilt, _headDip, _torsoSquash;
        Vector3 _headBasePos, _headBaseScale, _torsoBaseScale, _bodyBasePos;
        bool _poseShown;

        void Awake()
        {
            if (stacks == null || stacks.Length == 0) stacks = GetComponentsInChildren<SliceStack>(true);
            // 2.8.1: anchor the visual to the figure's facing. Strip any legacy
            // billboard component the prefab still carries (it is a no-op now,
            // but the group must not even look camera-driven) and pin its local
            // rotation so the puppet turns only when the figure itself turns.
            if (visual != null)
            {
                var legacy = visual.GetComponent<FaceCameraYaw>();
                if (legacy != null) Destroy(legacy);
                visual.localRotation = Quaternion.identity;
            }
            _rng = new System.Random(GetInstanceID() * 7919 + 17);
            if (body != null) _bodyBasePos = body.localPosition;
            if (head != null) { _headBasePos = head.localPosition; _headBaseScale = head.localScale; }
            if (torso != null) _torsoBaseScale = torso.localScale;
            if (poseRenderer != null) poseRenderer.enabled = false;
        }

        /// <summary>Maps a legacy clip name (the game's PersonAnimator vocabulary) to a puppet state.</summary>
        public static string MapState(string clip, out float speed)
        {
            speed = 1f;
            switch (clip)
            {
                case "Walk": case "WalkWithBasket": return "Walk";
                case "Walkout": speed = 1.18f; return "Walk";
                case "Hurry": speed = 1.38f; return "Walk";
                case "CarryBox": return "Carry";
                case "Scan": return "Scan";
                case "BrowseAndPick": case "Restock": return "Pick";
                case "WaitInLine": return "Wait";
                case "Impatient": return "Impatient";
                case "PayAndLeaveHappy": case "BaronCelebrate": return "Celebrate";
                case "BaronWorried": return "Worried";
                default: return "Idle"; // Idle, BaronIdle, anything unknown
            }
        }

        public void SetState(string state)
        {
            if (state != null) _state = state;
        }

        /// <summary>A timed reaction (wave, hat-tip, celebrate) played over the looping state.</summary>
        public void OneShot(string state, float seconds)
        {
            _oneShot = state;
            _oneShotT = 0f;
            _oneShotDur = Mathf.Max(0.2f, seconds);
        }

        string Active => _oneShot ?? _state;

        void Update()
        {
            float dt = Time.deltaTime;
            if (dt <= 0f) return;
            _t += dt;

            if (_oneShot != null)
            {
                _oneShotT += dt;
                if (_oneShotT >= _oneShotDur) { _oneShot = null; SetPoseVisible(false); }
            }

            // The Baron greets the room now and then while idling.
            if (isBaron && _oneShot == null && _state == "Idle")
            {
                _waveTimer -= dt;
                if (_waveTimer <= 0f) { OneShot("Wave", 1.7f); _waveTimer = 6f + (float)_rng.NextDouble() * 6f; }
            }

            // Blink cycle (head scale dip — reads as a blink at store scale).
            _blinkT -= dt;
            if (_blinkT <= 0f) { _blinkPhase = 0f; _blinkT = 2.3f + (float)_rng.NextDouble() * 2.6f; }
            float blink = 0f;
            if (_blinkPhase >= 0f)
            {
                _blinkPhase += dt / 0.16f;
                if (_blinkPhase >= 1f) _blinkPhase = -1f;
                else blink = Mathf.Sin(_blinkPhase * Mathf.PI);
            }

            string st = Active;
            bool walking = st == "Walk" || st == "Carry";
            if (walking)
            {
                _phase += dt * walkFreq * speedFactor;
                // RB-U07: a footstep on each gait beat (the phase crosses a multiple of
                // PI twice per stride cycle). AudioDirector throttles globally.
                int beat = Mathf.FloorToInt(_phase / Mathf.PI);
                if (beat != _stepBeat) { _stepBeat = beat; AudioDirector.Instance?.PlayFootstep(); }
            }
            else _phase = Mathf.Lerp(_phase, Mathf.Round(_phase / (Mathf.PI * 2f)) * Mathf.PI * 2f, 1f - Mathf.Exp(-8f * dt));

            // ---- Heading presentation (2.8.1: fixed to facing, no billboard) ----
            // The rig root carries the entity's logical heading. Front/side/back
            // art is picked from that heading relative to the FIXED store front
            // (reference yaw 0 = +z, the main camera's side of the room) — never
            // from the live camera, so panning/zooming changes nothing on the
            // figure. No slice shear, no width narrowing, no mirroring: the
            // visual group is anchored to the facing (see Awake) and the plane
            // foreshortens naturally as the figure turns, like real geometry.
            // Bucket switch keeps its 3° hysteresis so a heading hovering on a
            // boundary does not swap art back and forth.
            _relDeg = StackMath.RelDeg(transform.rotation.eulerAngles.y, 0f);
            int bucket = _viewBucket < 0 ? StackMath.ViewBucket(_relDeg)
                : StackMath.ViewBucketHysteresis(_relDeg, _viewBucket);
            if (bucket != _viewBucket) ApplyView(bucket);
            if (stacks != null)
                for (int i = 0; i < stacks.Length; i++)
                    if (stacks[i] != null) stacks[i].SetShear(0f);

            // ---- pose targets for the active state ----
            float tAL = 0f, tAR = 0f, tLL = 0f, tLR = 0f, tLB = 0f, tKL = 0f, tKR = 0f, tKB = 0f, tBodyY = 0f, tTilt = 0f, tHead = 0f, tDip = 0f, tSquash = 0f;
            float sway = Mathf.Sin(_t * 1.9f);
            switch (st)
            {
                case "Walk":
                case "Carry":
                {
                    float s = Mathf.Sin(_phase), c = Mathf.Cos(_phase);
                    // Two-segment legs (2.1): thigh swing + knee flexion from StackMath —
                    // the shin folds while the leg swings through, extends at plant.
                    tLL = StackMath.ThighSwing(_phase, true);
                    tLR = StackMath.ThighSwing(_phase, false);
                    tKL = StackMath.KneeFlex(_phase, true);
                    tKR = StackMath.KneeFlex(_phase, false);
                    tLB = s * 7f; tKB = s * 9f; // skirt/legBoth swish hinge
                    if (st == "Carry") { tAL = -52f + s * 4f; tAR = 52f - s * 4f; } // arms up holding the box (sign per side)
                    else { tAL = -s * 21f; tAR = s * 21f; }
                    tBodyY = Mathf.Abs(c) * 0.05f;
                    tTilt = s * 2.4f;
                    tHead = -s * 1.6f;
                    break;
                }
                case "Scan":
                    tAR = -34f + Mathf.Sin(_t * 5.1f) * 19f;   // sweep goods across the reader
                    tAL = -10f;
                    tHead = 5f; tDip = 0.018f; tTilt = 1.5f;
                    break;
                case "Pick":
                {
                    float p = _t % 1.7f;
                    float reach = p < 0.4f ? Ease(p / 0.4f) : p < 0.85f ? 1f : 1f - Ease((p - 0.85f) / 0.45f);
                    tAR = -72f * reach;
                    tAL = -8f * reach;
                    tTilt = 2.5f * reach; tDip = 0.012f * reach;
                    break;
                }
                case "Wait":
                    tBodyY = 0.008f * sway;
                    tHead = 2.2f * Mathf.Sin(_t * 0.55f);
                    tLR = ((_t % 1.8f) < 0.55f) ? Mathf.Sin(_t * 21f) * 5f : 0f; // idle foot tap
                    tLB = tLR * 0.4f;
                    break;
                case "Impatient":
                    tBodyY = 0.006f * Mathf.Sin(_t * 3.4f);
                    tHead = 3.5f * Mathf.Sin(_t * 2.6f);
                    tLR = Mathf.Sin(_t * 9f) * 7f; tLB = tLR * 0.4f;
                    tAL = -6f; tAR = 6f;
                    break;
                case "Celebrate":
                    tAL = 138f; tAR = -138f;
                    tHead = -6f;
                    tBodyY = Mathf.Abs(Mathf.Sin(_t * 9f)) * 0.03f;
                    break;
                case "Wave":
                    // The whole-pose overlay is front art — front view only (2.2).
                    if (poseWave != null && _viewBucket == 0) { SetPoseVisible(true, poseWave); }
                    // FIX #6: variants WITHOUT a pose overlay (middle / elder /
                    // shopkeeper — only baron_young ever had wave art) wave with the
                    // raw arm; bring that arm in front while the wave runs.
                    if (poseWave == null || _viewBucket != 0) SetWaveArmFront(true);
                    tAR = -148f + Mathf.Sin(_t * 9.5f) * 17f;
                    tHead = -3f;
                    tBodyY = 0.008f * sway;
                    break;
                case "HatTip":
                    if (poseHatTip != null && _viewBucket == 0) { SetPoseVisible(true, poseHatTip); }
                    // FIX #6 parity (2.8 ws1, Review #1 gap): variants WITHOUT a
                    // hat-tip overlay (middle / elder / shopkeeper — only baron_young
                    // ever had tip art) tip with the raw arm; bring that arm in front
                    // exactly as Wave does, so it never renders behind the body.
                    if (poseHatTip == null || _viewBucket != 0) SetWaveArmFront(true);
                    tAR = -118f;
                    tHead = 11f; tDip = 0.045f; tSquash = 0.045f;
                    break;
                case "Worried":
                    tHead = 2.6f * Mathf.Sin(_t * 11f);
                    tAL = -14f; tAR = 14f;
                    tBodyY = 0.005f * Mathf.Sin(_t * 2.8f);
                    break;
                default: // Idle — breathing, gentle sway
                    tBodyY = 0.009f * sway;
                    tHead = 2f * Mathf.Sin(_t * 0.55f);
                    tAL = -2.5f * sway; tAR = 2.5f * sway;
                    tSquash = -0.016f * sway; // torso breathes (negative = grows slightly)
                    break;
            }
            if (st != "Wave" && st != "HatTip") SetPoseVisible(false);
            if (st != "Wave" && st != "HatTip") SetWaveArmFront(false);

            // ---- damp live values toward targets (exponential ease; nothing linear) ----
            float kLimb = 1f - Mathf.Exp(-13f * dt);
            float kBody = 1f - Mathf.Exp(-10f * dt);
            _aL = Mathf.Lerp(_aL, tAL, kLimb);
            _aR = Mathf.Lerp(_aR, tAR, kLimb);
            _lL = Mathf.Lerp(_lL, tLL, kLimb);
            _lR = Mathf.Lerp(_lR, tLR, kLimb);
            _lB = Mathf.Lerp(_lB, tLB, kLimb);
            _kneeL = Mathf.Lerp(_kneeL, tKL, kLimb);
            _kneeR = Mathf.Lerp(_kneeR, tKR, kLimb);
            _kneeB = Mathf.Lerp(_kneeB, tKB, kLimb);
            _bodyY = Mathf.Lerp(_bodyY, tBodyY, kBody);
            _bodyTilt = Mathf.Lerp(_bodyTilt, tTilt, kBody);
            _headTilt = Mathf.Lerp(_headTilt, tHead, kLimb);
            _headDip = Mathf.Lerp(_headDip, tDip, kBody);
            _torsoSquash = Mathf.Lerp(_torsoSquash, tSquash, kBody);

            // ---- apply ----
            if (armL != null) armL.localRotation = Quaternion.Euler(0f, 0f, _aL);
            if (armR != null) armR.localRotation = Quaternion.Euler(0f, 0f, _aR);
            if (legL != null) legL.localRotation = Quaternion.Euler(0f, 0f, _lL);
            if (legR != null) legR.localRotation = Quaternion.Euler(0f, 0f, _lR);
            if (legBoth != null) legBoth.localRotation = Quaternion.Euler(0f, 0f, _lB);
            // Knees fold BACK against the thigh's forward swing (heel lifts behind),
            // with a quarter of counter-rotation so the shin trails naturally.
            if (kneeL != null) kneeL.localRotation = Quaternion.Euler(0f, 0f, -_kneeL - _lL * 0.25f);
            if (kneeR != null) kneeR.localRotation = Quaternion.Euler(0f, 0f, -_kneeR - _lR * 0.25f);
            if (kneeBoth != null) kneeBoth.localRotation = Quaternion.Euler(0f, 0f, -_kneeB);
            if (body != null)
            {
                body.localPosition = _bodyBasePos + new Vector3(0f, _bodyY, 0f);
                body.localRotation = Quaternion.Euler(0f, 0f, _bodyTilt);
                // 2.8.1: full width, never mirrored — the facing-anchored plane
                // does its own foreshortening; faking it in scale was billboard-era.
                body.localScale = Vector3.one;
            }
            if (torso != null)
                torso.localScale = new Vector3(_torsoBaseScale.x, _torsoBaseScale.y * (1f - _torsoSquash), _torsoBaseScale.z);
            if (head != null)
            {
                head.localRotation = Quaternion.Euler(0f, 0f, _headTilt);
                head.localPosition = _headBasePos + new Vector3(0f, -_headDip, 0f);
                // No blink squash from behind (2.2): it would pulse the hat.
                float b = _viewBucket == 2 ? 0f : blink;
                head.localScale = new Vector3(
                    _headBaseScale.x * (1f + b * 0.02f),
                    _headBaseScale.y * (1f - b * 0.13f),
                    _headBaseScale.z);
            }
        }

        /// <summary>Prototype 2.2 — a heading bucket change: swap every part stack to
        /// the view's art. In profile the separate arm stacks hide (the side torso
        /// carries its painted arm); the pose overlay never shows off-front.</summary>
        void ApplyView(int bucket)
        {
            _viewBucket = bucket;
            if (stacks != null)
                for (int i = 0; i < stacks.Length; i++)
                    if (stacks[i] != null) stacks[i].SetView(bucket);
            if (bucket != 0) SetPoseVisible(false);
            bool armsVisible = bucket != 1 && !_poseShown;
            foreach (var t in new[] { armL, armR })
            {
                if (t == null) continue;
                foreach (var r in t.GetComponentsInChildren<SpriteRenderer>(true)) r.enabled = armsVisible;
            }
            // FIX #6: a wave in progress keeps the waving arm visible even in profile.
            if (_waveArmFront && armR != null)
                foreach (var r in armR.GetComponentsInChildren<SpriteRenderer>(true)) r.enabled = true;
        }

        /// <summary>FIX #6 (2.7 workstream 2): raise the waving (right) arm's slice
        /// sorting orders above the head stack (55+, head is 40s) for the duration of
        /// the Wave state, and restore the build-time orders afterwards. This is the
        /// fallback for every Baron variant that has no whole-pose wave overlay —
        /// before this fix only baron_young had one, so the shopkeeper / middle /
        /// elder Barons waved BEHIND their own head and torso (recon §4.3).</summary>
        void SetWaveArmFront(bool front)
        {
            if (armR == null || front == _waveArmFront) return;
            _waveArmFront = front;
            var rs = armR.GetComponentsInChildren<SpriteRenderer>(true);
            if (front)
            {
                if (_armRBaseOrders == null || _armRBaseOrders.Length != rs.Length)
                {
                    _armRBaseOrders = new int[rs.Length];
                    for (int i = 0; i < rs.Length; i++) _armRBaseOrders[i] = rs[i].sortingOrder;
                }
                for (int i = 0; i < rs.Length; i++) { rs[i].sortingOrder = 55 + i; rs[i].enabled = true; }
            }
            else if (_armRBaseOrders != null)
            {
                for (int i = 0; i < rs.Length && i < _armRBaseOrders.Length; i++) rs[i].sortingOrder = _armRBaseOrders[i];
            }
        }

        void SetPoseVisible(bool show, Sprite sprite = null)
        {
            if (poseRenderer == null) return;
            if (!allowWholePose) show = false;
            if (show && sprite != null)
            {
                poseRenderer.sprite = sprite;
                if (!_poseShown)
                {
                    _poseShown = true;
                    poseRenderer.enabled = true;
                    SetPartsVisible(false);
                }
            }
            else if (_poseShown)
            {
                _poseShown = false;
                poseRenderer.enabled = false;
                SetPartsVisible(true);
            }
        }

        void SetPartsVisible(bool v)
        {
            // 2.1: parts are groups of slice renderers — toggle them all.
            // 2.2: arms stay hidden in profile even when a pose overlay ends.
            foreach (var t in new[] { head, torso, armL, armR, legL, legR, legBoth })
            {
                if (t == null) continue;
                bool show = v && !((t == armL || t == armR) && _viewBucket == 1);
                foreach (var r in t.GetComponentsInChildren<SpriteRenderer>(true)) r.enabled = show;
            }
        }

        static float Ease(float x) => x <= 0f ? 0f : x >= 1f ? 1f : x * x * (3f - 2f * x);
    }
}
