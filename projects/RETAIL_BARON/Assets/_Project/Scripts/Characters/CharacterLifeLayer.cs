using System.Collections.Generic;
using UnityEngine;

namespace RetailBaron.Characters
{
    /// <summary>
    /// Procedural "alive" layer for real (CC4 / MPFB / Mixamo) characters —
    /// the anti-uncanny-valley kit Mark's character-pipeline brief calls for:
    /// blinking, breathing, and eye darts, layered ON TOP of retargeted
    /// Humanoid animation so it works with any clip source.
    ///
    /// Blink: drives eyelid blendshapes when the mesh has them (CC4 exports
    /// "Eye_Blink_L/R"; MPFB/MakeHuman expressions vary), matched by name
    /// fragments so no per-character wiring is needed. If no blink shape
    /// exists, falls back to scaling the eyelid/eye bones is NOT attempted
    /// (that reads worse than no blink) — the character simply doesn't blink
    /// until its source provides the shapes. See Docs/CHARACTER_PIPELINE.md.
    ///
    /// Breathing: subtle chest/shoulder rise via the Humanoid chest bone,
    /// plus a matching head micro-bob. Amplitude is deliberately tiny
    /// (millimetres) — visible life, not a pantomime.
    ///
    /// Eye darts: saccades on the Humanoid eye bones (Animator.GetBoneTransform
    /// LeftEye/RightEye) with dwell + occasional look-at-target. If the rig
    /// has no eye bones, the head takes a fraction of the rotation instead.
    ///
    /// Perf: one component per character, no allocations per frame, blendshape
    /// writes only while a blink is in flight. Safe for a phone crowd.
    /// </summary>
    public class CharacterLifeLayer : MonoBehaviour
    {
        [Header("Blink")]
        public float blinkMinInterval = 2.2f;
        public float blinkMaxInterval = 5.5f;
        public float blinkDuration = 0.22f;

        [Header("Breathing")]
        public float breathRateHz = 0.22f;      // ~13 breaths/min at rest
        public float breathChestLift = 0.006f;  // metres
        public float breathShoulderDeg = 0.7f;

        [Header("Eye darts")]
        public float dartMinInterval = 0.7f;
        public float dartMaxInterval = 2.8f;
        public float dartMaxYawDeg = 14f;
        public float dartMaxPitchDeg = 7f;
        [Tooltip("Optional world target the eyes return to between darts (e.g. the shelf being browsed).")]
        public Transform lookTarget;

        Animator _animator;
        readonly List<(SkinnedMeshRenderer smr, int index)> _blinkShapes =
            new List<(SkinnedMeshRenderer, int)>();
        Transform _chest, _head, _eyeL, _eyeR;
        Quaternion _chestBase, _headBase, _eyeLBase, _eyeRBase;
        Vector3 _chestBasePos;
        bool _wired;

        float _nextBlinkAt, _blinkStart = -1f;
        float _nextDartAt;
        Quaternion _eyeGoal = Quaternion.identity, _eyeCurrent = Quaternion.identity;
        float _phase;

        // Blendshape name fragments that mean "close both/one eyelid", in
        // priority order. CC4: Eye_Blink_L/R. ARKit: eyeBlinkLeft/Right.
        // MPFB/MakeHuman expression packs vary (blink, eyes_closed...).
        static readonly string[] BlinkFragments =
        {
            "eye_blink", "eyeblink", "blink", "eyes_closed", "eye_close", "eyelid_close",
        };

        void Awake() => Wire();

        public void Wire()
        {
            if (_wired) return;
            _animator = GetComponentInChildren<Animator>();
            foreach (var smr in GetComponentsInChildren<SkinnedMeshRenderer>())
            {
                var mesh = smr.sharedMesh;
                if (mesh == null || mesh.blendShapeCount == 0) continue;
                for (int i = 0; i < mesh.blendShapeCount; i++)
                {
                    string n = mesh.GetBlendShapeName(i).ToLowerInvariant();
                    foreach (var f in BlinkFragments)
                        if (n.Contains(f)) { _blinkShapes.Add((smr, i)); break; }
                }
            }
            if (_animator != null && _animator.isHuman)
            {
                _chest = _animator.GetBoneTransform(HumanBodyBones.Chest)
                         ?? _animator.GetBoneTransform(HumanBodyBones.Spine);
                _head = _animator.GetBoneTransform(HumanBodyBones.Head);
                _eyeL = _animator.GetBoneTransform(HumanBodyBones.LeftEye);
                _eyeR = _animator.GetBoneTransform(HumanBodyBones.RightEye);
            }
            if (_chest != null) { _chestBase = _chest.localRotation; _chestBasePos = _chest.localPosition; }
            if (_head != null) _headBase = _head.localRotation;
            if (_eyeL != null) _eyeLBase = _eyeL.localRotation;
            if (_eyeR != null) _eyeRBase = _eyeR.localRotation;
            _phase = Random.value * 10f;
            _nextBlinkAt = Time.time + Random.Range(blinkMinInterval, blinkMaxInterval);
            _nextDartAt = Time.time + Random.Range(dartMinInterval, dartMaxInterval);
            _wired = true;
        }

        /// <summary>True when the imported mesh brought eyelid blendshapes.</summary>
        public bool HasBlinkShapes => _blinkShapes.Count > 0;
        public bool HasEyeBones => _eyeL != null && _eyeR != null;

        /// <summary>Blink envelope 0..1 (0 open, 1 closed) at normalized
        /// blink progress t. Fast close, slower open — the shape that reads
        /// as a blink rather than a squint. Pure, unit-tested.</summary>
        public static float BlinkEnvelope(float t)
        {
            if (t <= 0f || t >= 1f) return 0f;
            const float closeEnd = 0.38f;
            if (t < closeEnd)
            {
                float u = t / closeEnd;
                return u * u * (3f - 2f * u);
            }
            float v = (t - closeEnd) / (1f - closeEnd);
            return 1f - v * v * (3f - 2f * v);
        }

        void Update()
        {
            if (!_wired) Wire();
            float now = Time.time;

            // ---- blink
            if (_blinkShapes.Count > 0)
            {
                if (_blinkStart < 0f && now >= _nextBlinkAt) _blinkStart = now;
                if (_blinkStart >= 0f)
                {
                    float t = (now - _blinkStart) / blinkDuration;
                    float w = BlinkEnvelope(t) * 100f;
                    foreach (var (smr, idx) in _blinkShapes)
                        if (smr != null) smr.SetBlendShapeWeight(idx, w);
                    if (t >= 1f)
                    {
                        _blinkStart = -1f;
                        // Occasional double-blink, like a person.
                        _nextBlinkAt = now + (Random.value < 0.18f
                            ? 0.28f
                            : Random.Range(blinkMinInterval, blinkMaxInterval));
                    }
                }
            }

            // ---- breathing (chest lift + shoulder roll, head micro-bob)
            float breath = Mathf.Sin((now + _phase) * breathRateHz * Mathf.PI * 2f);
            if (_chest != null)
            {
                _chest.localPosition = _chestBasePos + Vector3.up * (breath * breathChestLift);
                _chest.localRotation = _chestBase *
                    Quaternion.Euler(breath * breathShoulderDeg * 0.4f, 0f, 0f);
            }

            // ---- eye darts (saccade to a goal, dwell, dart again)
            if (now >= _nextDartAt)
            {
                _nextDartAt = now + Random.Range(dartMinInterval, dartMaxInterval);
                if (lookTarget != null && _head != null && Random.value < 0.55f)
                {
                    Vector3 to = lookTarget.position - _head.position;
                    Vector3 local = transform.InverseTransformDirection(to.normalized);
                    float yaw = Mathf.Clamp(Mathf.Atan2(local.x, local.z) * Mathf.Rad2Deg,
                        -dartMaxYawDeg, dartMaxYawDeg);
                    float pitch = Mathf.Clamp(-Mathf.Asin(Mathf.Clamp(local.y, -1f, 1f)) * Mathf.Rad2Deg,
                        -dartMaxPitchDeg, dartMaxPitchDeg);
                    _eyeGoal = Quaternion.Euler(pitch, yaw, 0f);
                }
                else
                {
                    _eyeGoal = Quaternion.Euler(
                        Random.Range(-dartMaxPitchDeg, dartMaxPitchDeg),
                        Random.Range(-dartMaxYawDeg, dartMaxYawDeg), 0f);
                }
            }
            // Saccades are fast: ~40ms to land, then hold.
            _eyeCurrent = Quaternion.Slerp(_eyeCurrent, _eyeGoal,
                1f - Mathf.Exp(-28f * Time.deltaTime));
            if (_eyeL != null) _eyeL.localRotation = _eyeLBase * _eyeCurrent;
            if (_eyeR != null) _eyeR.localRotation = _eyeRBase * _eyeCurrent;
            if (_eyeL == null && _head != null)
            {
                // No eye bones: head takes a whisper of the dart + breath bob.
                _head.localRotation = _headBase *
                    Quaternion.Slerp(Quaternion.identity, _eyeCurrent, 0.18f) *
                    Quaternion.Euler(breath * 0.35f, 0f, 0f);
            }
        }
    }
}
