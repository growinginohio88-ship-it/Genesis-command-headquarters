using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Data
{
    /// <summary>
    /// The tunable economy as an asset. Designers change numbers here in the Inspector; the pacing
    /// tests in Tests/EditMode guard the result. Create one from the menu: Retail Baron > Create Economy Asset.
    /// </summary>
    [CreateAssetMenu(menuName = "Retail Baron/Economy", fileName = "Economy")]
    public class EconomyAsset : ScriptableObject
    {
        public Economy economy = EconomyDefaults.Create();

        void OnEnable() { if (economy != null) CatalogExpansion.Apply(economy); }

        [ContextMenu("Reset to prototype defaults")]
        void ResetToDefaults() => economy = EconomyDefaults.Create();
    }
}
