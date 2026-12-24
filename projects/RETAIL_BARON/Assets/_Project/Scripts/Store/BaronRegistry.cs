using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Prototype 2.1 — the Single Baron guarantee. Every live Baron puppet carries a
    /// BaronMarker (wired onto the Baron prefabs by Proto21Setup); the registry counts
    /// them. Mark's bug was three Barons (till figure + fixed standee + start-card art
    /// in the same frame); the standee is retired, the start card is now a menu whose
    /// Baron is a flat backdrop painting, and this registry lets tests and the capture
    /// suite prove the in-world count is exactly one.
    /// </summary>
    public static class BaronRegistry
    {
        static int _count;
        public static int LiveCount => _count;
        public static void Register() => _count++;
        public static void Unregister() => _count = Mathf.Max(0, _count - 1);
        public static void ResetForTests() => _count = 0;
    }

    /// <summary>2.8.2: the Humanoid cast Baron registers like the
    /// low-poly Baron did, so "exactly one Baron" discipline holds.</summary>
    public class BaronRegistryMarker : MonoBehaviour
    {
        void Awake() => BaronRegistry.Register();
        void OnDestroy() => BaronRegistry.Unregister();
    }
}
