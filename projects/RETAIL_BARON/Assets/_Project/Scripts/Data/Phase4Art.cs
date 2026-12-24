using System.Collections.Generic;
using UnityEngine;

namespace RetailBaron.Data
{
    /// <summary>
    /// RB-2.8.2 Phase 4 — original Baron Deco tray medallions, drawn
    /// procedurally in-repo (toolchain/make_phase4_medallions.py; no
    /// external art, no licence question) and loaded from Resources like
    /// ExpansionArt, so no catalog asset edit is needed. Dedicated icons
    /// for the four department fixtures (Phase 3 gap: they wore aliased
    /// medallions), the four lighting fixtures, and the Walls &amp; Floor
    /// cards that still showed letter discs.
    /// </summary>
    public static class Phase4Art
    {
        static readonly Dictionary<string, Sprite> Cache = new Dictionary<string, Sprite>();

        public static Sprite Icon(string name)
        {
            if (string.IsNullOrEmpty(name)) return null;
            if (Cache.TryGetValue(name, out var found)) return found;
            var tex = Resources.Load<Texture2D>("Phase4/icon_" + name);
            Sprite sprite = null;
            if (tex != null)
            {
                sprite = Sprite.Create(tex, new Rect(0, 0, tex.width, tex.height),
                    new Vector2(0.5f, 0.5f), 100f);
                sprite.name = "Phase4_" + name;
            }
            Cache[name] = sprite;
            return sprite;
        }

        /// <summary>Dedicated department-fixture medallions (null for kinds
        /// that already have their own 2.3 medallion).</summary>
        public static Sprite FixtureIcon(RetailBaron.Simulation.FixtureKind kind) => kind switch
        {
            RetailBaron.Simulation.FixtureKind.BakeryCounter => Icon("bakerycounter"),
            RetailBaron.Simulation.FixtureKind.DrinksVending => Icon("drinksvending"),
            RetailBaron.Simulation.FixtureKind.DairyCase => Icon("dairycase"),
            RetailBaron.Simulation.FixtureKind.HouseholdShelf => Icon("householdshelf"),
            _ => null,
        };

        public static Sprite LightIcon(RetailBaron.Simulation.LightKind kind) => kind switch
        {
            RetailBaron.Simulation.LightKind.Pendant => Icon("pendant"),
            RetailBaron.Simulation.LightKind.Sconce => Icon("sconce"),
            RetailBaron.Simulation.LightKind.Chandelier => Icon("chandelier"),
            _ => Icon("streetlamp"),
        };
    }
}
