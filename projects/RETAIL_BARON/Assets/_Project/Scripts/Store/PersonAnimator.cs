using RetailBaron.Characters;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Plays the team's character clips (Walk, Idle, WaitInLine, BrowseAndPick, Scan, Restock, CarryBox,
    /// WalkWithBasket, Walkout, Hurry, BaronIdle, BaronCelebrate, BaronWorried...) on a glTF character.
    /// Works with glTFast's Legacy animation import (Animation component) or an Animator whose states use
    /// the same names. Characters without clips get a code-driven squash and hop so they still react.
    /// </summary>
    // RB-2.8.2 latency: run after StoreView (order 0) has moved figures
    // this frame, so the measured ground speed / Speed param reflect THIS
    // frame's motion instead of lagging one frame behind it.
    [DefaultExecutionOrder(100)]
    public class PersonAnimator : MonoBehaviour
    {
        /// <summary>Authored ground speed of the Walking clip (m/s).</summary>
        public const float WalkClipSpeed = 1.35f;

        /// <summary>Animator playback rate that keeps feet planted at a
        /// given ground speed. The cap must cover the Baron's 3.0 m/s
        /// stride (3.0/1.35 = 2.22): the old 1.7 cap left his legs moving
        /// at ~2.3 m/s while his body travelled at 3.0 — a visible glide
        /// that read as sluggish control. Pure — EditMode tested.</summary>
        public static float FootSyncTarget(float groundSpeed)
        {
            if (groundSpeed <= 0.15f) return 1f;
            return Mathf.Clamp(groundSpeed / WalkClipSpeed, 0.55f, 2.3f);
        }

        Animation _legacy;
        Animator _animator;
        PuppetRig _puppet;
        LowPoly.LowPolyFigure _lp;   // 2.8 ws1: Style 1 figures take poses, not clips
        bool _lpHeld;
        /// <summary>Lazily resolved: Awake ordering is not guaranteed for every
        /// spawn route (prefab children, EditMode), the figure lookup is.</summary>
        LowPoly.LowPolyFigure Lp => _lp != null ? _lp
            : (_lp = GetComponent<LowPoly.LowPolyFigure>() ?? GetComponentInChildren<LowPoly.LowPolyFigure>());
        string _current, _wanted;
        string _override;
        float _overrideT;
        float _hopT, _hopHeight;
        Transform _body;
        Vector3 _baseScale = Vector3.one;
        // 2.8.2 Humanoid cast: game clip vocabulary -> Animator params/states.
        bool _humanoid;
        Cast282Figure _cast;
        Vector3 _lastWorldPos;
        float _speedSmooth;
        string _humanoidClip;
        float _oneShotUntil;

        void Awake()
        {
            _puppet = GetComponent<PuppetRig>() ?? GetComponentInChildren<PuppetRig>();
            _lp = GetComponent<LowPoly.LowPolyFigure>() ?? GetComponentInChildren<LowPoly.LowPolyFigure>();
            _legacy = GetComponentInChildren<Animation>();
            _animator = GetComponentInChildren<Animator>();
            if (_legacy != null)
                foreach (AnimationState s in _legacy) s.wrapMode = WrapMode.Loop;
            _body = transform;
            _baseScale = _body.localScale;
            _cast = GetComponent<Cast282Figure>() ?? GetComponentInChildren<Cast282Figure>();
            _humanoid = _cast != null && _animator != null && _animator.isHuman;
            _lastWorldPos = transform.position;
        }

        public bool HasClips => _puppet != null || _legacy != null || _animator != null;

        /// <summary>2.8 ws1: the clip → low-poly pose map. Held poses (Carry /
        /// PushCart / Point / Handoff) persist until a locomotion/idle clip returns
        /// the figure to Auto; the figure's own Update drives walk/idle between.</summary>
        void PlayLowPoly(string clip)
        {
            var lp = Lp;
            if (lp == null || clip == null || clip == _current) return;
            _current = clip;
            switch (clip)
            {
                case "CarryBox": case "Carry": lp.SetPose(LowPoly.FigurePose.Carry); _lpHeld = true; break;
                case "WalkWithBasket": case "PushCart": lp.SetPose(LowPoly.FigurePose.PushCart); _lpHeld = true; break;
                case "Scan": lp.SetPose(LowPoly.FigurePose.Handoff); _lpHeld = true; break;
                case "BrowseAndPick": case "Restock": case "Stock":
                    lp.SetPose(LowPoly.FigurePose.Point); _lpHeld = true; break;
                case "Wave": lp.SetPose(LowPoly.FigurePose.Wave, 1.6f); _lpHeld = false; break;
                case "PayAndLeaveHappy": lp.SetPose(LowPoly.FigurePose.Handoff, 0.9f); _lpHeld = false; break;
                default:
                    if (_lpHeld) { lp.SetPose(LowPoly.FigurePose.Auto); _lpHeld = false; }
                    break;
            }
        }

        /// <summary>The looping state the game wants (walk, idle...). Ignored while a one-shot reaction plays.</summary>
        public void Play(string clip, float fade = 0.15f)
        {
            _wanted = clip;
            if (_humanoid) { PlayHumanoid(clip); return; }
            if (Lp != null) { PlayLowPoly(clip); return; }
            if (_override == null) Apply(clip, fade);
        }

        /// <summary>A reaction (celebrate, worried) for a few seconds, then back to the looping state.
        /// Also hops the character, which is the whole reaction for greybox and clip-less models.</summary>
        public void React(string clip, float seconds, float hop = 0.25f)
        {
            _override = clip;
            _overrideT = seconds;
            _hopT = 0; _hopHeight = hop;
            if (_humanoid)
            {
                _hopHeight = 0f;
                if (clip == "BaronCelebrate") CrossFadeState("Cheer", seconds);
                else if (clip == "BaronWorried") CrossFadeState("SadIdle", seconds);
                else CrossFadeState("Wave", seconds);
                _current = clip;
                return;
            }
            if (Lp != null)
            {
                // Smooth-figure reactions are poses, never the squash-and-hop
                // (which would fight StoreView's positioning of the holder).
                _hopHeight = 0f;
                if (clip == "BaronCelebrate" && Lp.isBaron)
                    Lp.SetPose(LowPoly.FigurePose.HatTip, seconds); // signature hat-tip
                else if (clip == "BaronWorried" && Lp.isBaron)
                    Lp.SetPose(LowPoly.FigurePose.Handoff, seconds); // head down, hands busy
                else
                    Lp.SetPose(LowPoly.FigurePose.Wave, seconds);
                _current = clip;
                return;
            }
            if (_puppet != null)
            {
                // The Baron's signature reaction is the hat-tip; everyone else celebrates.
                string shot = clip == "BaronCelebrate" && _puppet.isBaron ? "HatTip" : PuppetRig.MapState(clip, out _);
                _puppet.OneShot(shot, seconds);
                _current = clip;
                return;
            }
            Apply(clip, 0.1f);
        }

        void CrossFadeState(string state, float holdSeconds)
        {
            if (_animator.HasState(0, Animator.StringToHash(state)))
                _animator.CrossFade(state, 0.15f);
            _oneShotUntil = Time.time + holdSeconds;
        }

        /// <summary>2.8.2: map the game's clip vocabulary onto the shared
        /// Humanoid controller. Speed is measured from real movement in
        /// Update (foot-speed sync); mood/personality route queue idles;
        /// carry/scan/stock/wave use the controller contract.</summary>
        void PlayHumanoid(string clip)
        {
            if (clip == null || clip == _humanoidClip) return;
            _humanoidClip = clip;
            _current = clip;
            bool carry = clip == "CarryBox" || clip == "Carry";
            _animator.SetBool(CharacterPipeline.ParamCarry, carry);
            int personality = _cast != null ? _cast.personality : 1;
            switch (clip)
            {
                case "Scan":
                    _animator.SetTrigger(CharacterPipeline.ParamScan);
                    _humanoidClip = null; // retrigger next scan beat
                    break;
                case "BrowseAndPick": case "Restock": case "Stock":
                    _animator.SetTrigger(CharacterPipeline.ParamStock);
                    _humanoidClip = null;
                    break;
                case "Wave":
                    _animator.SetTrigger(CharacterPipeline.ParamWave);
                    break;
                case "Impatient":
                    _animator.SetBool("Unhappy", true);
                    _animator.SetBool("Happy", false);
                    break;
                case "PayAndLeaveHappy":
                    _animator.SetBool("Happy", true);
                    _animator.SetBool("Unhappy", false);
                    break;
                case "WaitInLine":
                    _animator.SetBool("Unhappy", personality == 2);
                    _animator.SetBool("Happy", personality == 0);
                    break;
                case "BaronIdle": case "Idle":
                    _animator.SetBool("Unhappy", false);
                    _animator.SetBool("Happy", personality == 0 && _cast != null && _cast.role == "customer");
                    break;
                default: // Walk/Hurry/WalkWithBasket/Walkout/CarryBox...
                    _animator.SetBool("Unhappy", false);
                    _animator.SetBool("Happy", false);
                    break;
            }
        }

        void UpdateHumanoid()
        {
            float dt = Mathf.Max(Time.deltaTime, 0.0001f);
            Vector3 delta = transform.position - _lastWorldPos;
            delta.y = 0;
            _lastWorldPos = transform.position;
            float speed = delta.magnitude / dt;
            // RB-2.8.2 + RB-2.8.3 latency: snap acceleration immediately so the
            // walk cycle and playback rate engage on the very first step (<= 50ms),
            // while keeping smooth exponential damping on stops.
            float smooth = Mathf.Lerp(_speedSmooth, speed, 1f - Mathf.Exp(-20f * dt));
            _speedSmooth = speed > 0.35f ? Mathf.Max(smooth, speed) : smooth;
            _animator.SetFloat(CharacterPipeline.ParamSpeed, _speedSmooth);
            float target = FootSyncTarget(_speedSmooth);
            _animator.speed = speed > 0.35f ? Mathf.Max(Mathf.Lerp(_animator.speed, target, 1f - Mathf.Exp(-20f * dt)), target)
                : Mathf.Lerp(_animator.speed, target, 1f - Mathf.Exp(-20f * dt));
            if (speed > 0.35f && _oneShotUntil <= Time.time)
            {
                var st = _animator.GetCurrentAnimatorStateInfo(0);
                bool inWalk = st.IsName("Walk") || st.IsName("CarryWalk") || st.IsName("BagWalk");
                if (!inWalk && !_animator.IsInTransition(0))
                {
                    string walkState = _animator.GetBool(CharacterPipeline.ParamCarry) ? "CarryWalk" : "Walk";
                    if (_animator.HasState(0, Animator.StringToHash(walkState)))
                        _animator.CrossFade(walkState, 0.06f);
                }
            }
        }

        void Apply(string clip, float fade)
        {
            if (clip == null || clip == _current) return;
            if (_puppet != null)
            {
                // Prototype 2.0: flat puppets take the same clip vocabulary, procedurally.
                _puppet.SetState(PuppetRig.MapState(clip, out var spd));
                _puppet.speedFactor = spd;
                _current = clip;
                return;
            }
            if (_legacy != null && _legacy[clip] != null) { _legacy.CrossFade(clip, fade); _current = clip; }
            else if (_animator != null && _animator.HasState(0, Animator.StringToHash(clip))) { _animator.CrossFade(clip, fade); _current = clip; }
        }

        void Update()
        {
            if (_humanoid) UpdateHumanoid();
            if (_override != null)
            {
                _overrideT -= Time.deltaTime;
                if (_overrideT <= 0) { _override = null; if (Lp != null) { _current = null; PlayLowPoly(_wanted); } else Apply(_wanted, 0.2f); }
            }
            // Spec: 0.15s knee bend (squash) then a hop, then settle.
            if (_hopHeight > 0)
            {
                _hopT += Time.deltaTime;
                float t = _hopT;
                float squash = t < 0.15f ? Mathf.Sin(t / 0.15f * Mathf.PI) * 0.12f : 0;
                float air = t >= 0.15f && t < 0.6f ? Mathf.Sin((t - 0.15f) / 0.45f * Mathf.PI) : 0;
                _body.localScale = new Vector3(_baseScale.x * (1 + squash * 0.5f), _baseScale.y * (1 - squash), _baseScale.z * (1 + squash * 0.5f));
                var p = _body.localPosition; p.y = air * _hopHeight; _body.localPosition = p;
                if (t >= 0.6f) { _hopHeight = 0; _body.localScale = _baseScale; p.y = 0; _body.localPosition = p; }
            }
        }
    }
}
