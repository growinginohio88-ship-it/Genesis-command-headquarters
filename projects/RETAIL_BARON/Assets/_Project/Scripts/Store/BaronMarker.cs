using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Prototype 2.1 — marks THE Baron. Exactly one live instance may exist; the
    /// registry counts enable/disable so tests and captures can prove it. (Own file:
    /// Unity only serializes a MonoBehaviour from a file named after the class —
    /// BaronMarker started life inside BaronRegistry.cs and was silently dropped
    /// from every prefab it was added to.)
    /// </summary>
    public class BaronMarker : MonoBehaviour
    {
        void OnEnable() => BaronRegistry.Register();
        void OnDisable() => BaronRegistry.Unregister();
    }
}
