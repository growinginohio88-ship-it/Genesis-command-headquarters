using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Prototype 2.0 — the Baron's age progression (view half). The game has eight store
    /// tiers ("ranks", RB-W5); the brief's age bands (Young 1–3, Middle 4–6, Elder 7+) are
    /// mapped onto them by the thresholds in BaronAgeForRank and extended by franchising
    /// (prestige): effective rank =
    /// Tier + 5 × Franchises, so Young = ranks 1–3 (tiers 1–3), Middle Age = ranks 4–6
    /// (tiers 4–6 and the first franchised tier), Elder = rank 7+ (tiers 7–8 qualify
    /// on the first run, as the rule intends). At tier 1 of the first
    /// run the Baron also wears his Shopkeeper outfit — hands-on in his first shop.
    /// ApplyBaronAge swaps the in-store puppet and the HUD portrait textures (the HUD
    /// reads ArtCatalog.baronWelcome &amp; friends every mood refresh) whenever the band
    /// changes; a swap is celebrated with a hat-tip and a scale pop on the new figure.
    /// </summary>
    public partial class StoreView
    {
        GameObject _baronPrefabUsed;
        int _baronAgeKey = -1; // -1 unset, 0 young, 1 middle, 2 elder, 99 shopkeeper

        public static int BaronAgeForRank(int rank) => rank <= 3 ? 0 : rank <= 6 ? 1 : 2;
        public static string BaronAgeName(int age) => age == 0 ? "Young" : age == 1 ? "Middle Age" : "Elder";
        int EffectiveRank => _sim == null ? 1 : _sim.Tier + 5 * Mathf.Max(0, _sim.Franchises);
        int BaronAgeNow => BaronAgeForRank(EffectiveRank);
        bool BaronShopkeeperNow => _sim != null && (_sim.BaronOutfit == "Shopkeeper" || (_sim.BaronOutfit == "Auto" && _sim.Franchises == 0 && _sim.Tier <= 1));

        /// <summary>2.8 ws1: the low-poly Baron's outfit, from the SAME persisted
        /// player setting the puppet path reads (Sim.BaronOutfit: Auto / Classic /
        /// Shopkeeper / Ceremonial / Winter, chosen in Settings). Auto keeps the
        /// original rule — Shopkeeper in the first shop (tier 1, no franchises),
        /// Classic afterwards. All four are real BaronModel geometry variants.</summary>
        LowPoly.BaronOutfit BaronOutfitNow
        {
            get
            {
                if (_sim == null) return LowPoly.BaronOutfit.Classic;
                switch (_sim.BaronOutfit)
                {
                    case "Shopkeeper": return LowPoly.BaronOutfit.Shopkeeper;
                    case "Ceremonial": return LowPoly.BaronOutfit.Ceremonial;
                    case "Winter": return LowPoly.BaronOutfit.WinterMarket;
                    case "Classic": return LowPoly.BaronOutfit.Classic;
                    default: return BaronShopkeeperNow ? LowPoly.BaronOutfit.Shopkeeper : LowPoly.BaronOutfit.Classic; // "Auto"
                }
            }
        }

        GameObject BaronPrefabForNow()
        {
            if (art == null) return null;
            if (BaronShopkeeperNow && art.baronShopkeeper != null) return art.baronShopkeeper;
            if (art.baronAges != null && BaronAgeNow < art.baronAges.Length && art.baronAges[BaronAgeNow] != null)
                return art.baronAges[BaronAgeNow];
            return art.baronHi != null ? art.baronHi : art.baron;
        }

        void ApplyBaronAge()
        {
            EnsurePortrait28(); // RB-2.8 (#15): the live portrait tracks age/outfit changes too
            // LOWPOLY HOOK (2.7 workstream 2): the low-poly Baron swaps age/outfit in
            // the LowPoly partial (it exists regardless of the sprite art catalog).
            if (TryLowPolyBaronAge()) return;
            // 2.8.2 cast Baron: one Baron, no puppet age swap.
            if (_baronAnim != null && _baronAnim.GetComponentInChildren<RetailBaron.Characters.Cast282Figure>() != null) return;
            if (_sim == null || art == null || !art.flat2D) return;
            int age = BaronAgeNow;
            // HUD portrait: the Baron's CURRENT age, in every mood slot.
            if (art.baronAgePortraits != null && age < art.baronAgePortraits.Length && art.baronAgePortraits[age] != null)
            {
                var tex = art.baronAgePortraits[age];
                if (art.baronWelcome != tex)
                {
                    art.baronWelcome = tex;
                    art.baronDelighted = tex;
                    art.baronThinking = tex;
                    art.baronWorried = tex;
                }
            }
            int key = BaronShopkeeperNow ? 99 : age;
            if (key == _baronAgeKey) return;
            bool firstSet = _baronAgeKey == -1;
            _baronAgeKey = key;
            var want = BaronPrefabForNow();
            if (want == null || _baronAnim == null || want == _baronPrefabUsed) return;

            // Swap the in-store figure in place (same parent, spot, facing and 1.15x presence).
            var old = _baronAnim.gameObject;
            var parent = old.transform.parent;
            var pos = old.transform.localPosition;
            var rot = old.transform.localRotation;
            var scl = old.transform.localScale;
            Destroy(old);
            var baron = Spawn(want, parent, pos, "Baron");
            baron.transform.localRotation = rot;
            baron.transform.localScale = scl;
            _baronAnim = baron.AddComponent<PersonAnimator>();
            _baronAnim.Play("BaronIdle");
            _baronPrefabUsed = want;
            ApplyStaffDressing();
            if (!firstSet)
            {
                var rig = baron.GetComponent<PuppetRig>() ?? baron.GetComponentInChildren<PuppetRig>();
                if (rig != null) rig.OneShot("HatTip", 1.6f);
            }
        }
    }
}
