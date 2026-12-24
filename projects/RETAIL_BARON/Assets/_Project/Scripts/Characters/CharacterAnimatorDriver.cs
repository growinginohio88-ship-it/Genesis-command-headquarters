using UnityEngine;

namespace RetailBaron.Characters
{
    /// <summary>Drives the shared character Animator from sim state.
    /// Retarget-ready: any Humanoid clip set dropped into the controller's
    /// states works; this only writes parameters. Lives in its own matching
    /// file so Unity serializes a valid MonoScript GUID on all Cast282 prefabs.</summary>
    public class CharacterAnimatorDriver : MonoBehaviour
    {
        Animator _animator;
        Vector3 _lastPos;
        float _speedSmooth;

        void Awake()
        {
            _animator = GetComponentInChildren<Animator>();
            _lastPos = transform.position;
        }

        public void SetCarrying(bool carrying) =>
            _animator?.SetBool(CharacterPipeline.ParamCarry, carrying);
        public void PlayScan() => _animator?.SetTrigger(CharacterPipeline.ParamScan);
        public void PlayStock() => _animator?.SetTrigger(CharacterPipeline.ParamStock);
        public void PlayWave() => _animator?.SetTrigger(CharacterPipeline.ParamWave);

        void Update()
        {
            if (_animator == null) return;
            float dt = Mathf.Max(Time.deltaTime, 0.0001f);
            float speed = (transform.position - _lastPos).magnitude / dt;
            _lastPos = transform.position;
            _speedSmooth = Mathf.Lerp(_speedSmooth, speed, 1f - Mathf.Exp(-10f * dt));
            _animator.SetFloat(CharacterPipeline.ParamSpeed, _speedSmooth);
        }
    }
}
