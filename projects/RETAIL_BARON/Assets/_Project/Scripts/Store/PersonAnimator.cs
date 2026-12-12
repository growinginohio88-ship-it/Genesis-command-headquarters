using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Plays the team's character clips (Walk, Idle, WaitInLine, BrowseAndPick, Scan, Restock, CarryBox,
    /// WalkWithBasket, Walkout, Hurry, BaronIdle, BaronCelebrate, BaronWorried...) on a glTF character.
    /// Works with glTFast's Legacy animation import (Animation component) or an Animator whose states use
    /// the same names. Characters without clips get a code-driven squash and hop so they still react.
    /// </summary>
    public class PersonAnimator : MonoBehaviour
    {
        Animation _legacy;
        Animator _animator;
        string _current, _wanted;
        string _override;
        float _overrideT;
        float _hopT, _hopHeight;
        Transform _body;
        Vector3 _baseScale = Vector3.one;

        void Awake()
        {
            _legacy = GetComponentInChildren<Animation>();
            _animator = GetComponentInChildren<Animator>();
            if (_legacy != null)
                foreach (AnimationState s in _legacy) s.wrapMode = WrapMode.Loop;
            _body = transform;
            _baseScale = _body.localScale;
        }

        public bool HasClips => _legacy != null || _animator != null;

        /// <summary>The looping state the game wants (walk, idle...). Ignored while a one-shot reaction plays.</summary>
        public void Play(string clip, float fade = 0.15f)
        {
            _wanted = clip;
            if (_override == null) Apply(clip, fade);
        }

        /// <summary>A reaction (celebrate, worried) for a few seconds, then back to the looping state.
        /// Also hops the character, which is the whole reaction for greybox and clip-less models.</summary>
        public void React(string clip, float seconds, float hop = 0.25f)
        {
            _override = clip;
            _overrideT = seconds;
            _hopT = 0; _hopHeight = hop;
            Apply(clip, 0.1f);
        }

        void Apply(string clip, float fade)
        {
            if (clip == null || clip == _current) return;
            if (_legacy != null && _legacy[clip] != null) { _legacy.CrossFade(clip, fade); _current = clip; }
            else if (_animator != null && _animator.HasState(0, Animator.StringToHash(clip))) { _animator.CrossFade(clip, fade); _current = clip; }
        }

        void Update()
        {
            if (_override != null)
            {
                _overrideT -= Time.deltaTime;
                if (_overrideT <= 0) { _override = null; Apply(_wanted, 0.2f); }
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
