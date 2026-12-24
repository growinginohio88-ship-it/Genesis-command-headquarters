using System;
using System.Collections.Generic;
using System.Linq;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.8.2 Phase 4 — buildable lighting verbs (defs + coverage math in
    /// Lighting282.cs). Fixtures are bought into the tray, placed on anchors
    /// (ceiling grid / walls / sidewalk posts), moved between anchors and
    /// sold for half — the same lifecycle as shelves and decor. Coverage
    /// drives Sandbox.LightingLevel, the one input Phase 3's demand term
    /// already reads, and the Rep drift tide in RepDriftStaticPart.
    ///
    /// Blank-canvas discipline: lighting is functional, not a starting
    /// decoration, so it may be bought before the first opening — but it is
    /// never required. No lights = LightingLevel 50 = demand factor 1.0
    /// and zero Rep drift, exactly the pre-Phase-4 store. Save v5 additive:
    /// a save with no lights field restores unlit and neutral.
    /// </summary>
    public sealed partial class StoreSimulation
    {
        public readonly List<LightFixture> Lights = new List<LightFixture>();
        int _nextLightId;
        /// <summary>Interior floor coverage 0..1 (cached by RefreshLighting).</summary>
        public float LightingCoverage01 { get; private set; }
        /// <summary>Fired on any buy/place/move/sell/footprint change that
        /// moves coverage — views rebuild fixtures, pools and grading.</summary>
        public event Action OnLightingChanged;

        public int PlacedLightCount => Lights.Count(l => l.placed);
        public int PlacedInteriorLights => Lights.Count(l => l.placed && !l.Def.exterior);
        public int UpgradedLampPosts => Lights.Count(l => l.placed && l.Kind == LightKind.StreetLamp);
        /// <summary>Reputation rating from placed lighting (cap 12, beside
        /// decor's cap of 15 — the two channels stay comparable).</summary>
        public int LightingRepRating => Math.Min(12,
            Lights.Where(l => l.placed).Sum(l => l.Def.repValue));
        public string LightingGrade => LightingCatalog.GradeLabel(LightingCoverage01, PlacedInteriorLights);
        /// <summary>The Rep tide lighting currently contributes (per second).</summary>
        public float LightingRepDriftPerSec => LightingCatalog.RepDriftPerSec(LightingLevel01);

        /// <summary>Anchors for a fixture family over the live footprint.</summary>
        public List<Vec2> LightAnchorsFor(LightKind kind)
        {
            var def = LightingCatalog.Def(kind);
            if (def.ceiling) return LightingAnchorsNow();
            if (def.wall) return LightingCatalog.SconceAnchors(Footprint);
            return ExpansionSections.ExteriorLampAnchors(Footprint);
        }

        /// <summary>World position of a placed fixture's anchor, or null
        /// when unplaced / the anchor no longer exists.</summary>
        public Vec2? LightPosition(LightFixture f)
        {
            if (f == null || !f.placed) return null;
            var anchors = LightAnchorsFor(f.Kind);
            return f.anchor >= 0 && f.anchor < anchors.Count ? anchors[f.anchor] : (Vec2?)null;
        }

        bool AnchorTaken(LightKind kind, int anchor, LightFixture except)
        {
            var def = LightingCatalog.Def(kind);
            foreach (var l in Lights)
            {
                if (!l.placed || l == except || l.anchor != anchor) continue;
                var other = l.Def;
                // Pendant and chandelier share the ceiling anchors; sconces
                // and street lamps each own their family.
                if ((def.ceiling && other.ceiling) || (def.wall && other.wall)
                    || (def.exterior && other.exterior))
                    return true;
            }
            return false;
        }

        /// <summary>First free anchor for a kind, or -1 when every anchor
        /// of the family is taken (the buy card says so plainly).</summary>
        public int FirstFreeLightAnchor(LightKind kind)
        {
            int n = LightAnchorsFor(kind).Count;
            for (int i = 0; i < n; i++)
                if (!AnchorTaken(kind, i, null)) return i;
            return -1;
        }

        public string LightBlockReason(LightKind kind)
        {
            var def = LightingCatalog.Def(kind);
            if (FirstFreeLightAnchor(kind) < 0)
                return def.ceiling ? "Every ceiling point already holds a light — move or sell one first."
                    : def.wall ? "Every wall point already holds a sconce — move or sell one first."
                    : "Every lamp post already wears its crown — sell one to change it.";
            if (Cash < def.cost)
                return "Not enough cash for the " + def.name + " ($" + def.cost + ").";
            return null;
        }

        /// <summary>What buying this fixture does right now, in the card's
        /// plain words: cost, coverage after placement at the best free
        /// anchor, and the Rep/footfall it earns. Previewed coverage is
        /// computed, never guessed — the same Coverage01 the sim will use.</summary>
        public string LightPreview(LightKind kind)
        {
            var def = LightingCatalog.Def(kind);
            if (def.exterior)
                return "+1 Rep · street welcome · +" +
                    (Math.Min(8, (UpgradedLampPosts + 1) * 2) - Math.Min(8, UpgradedLampPosts * 2)) +
                    " lighting";
            int anchor = FirstFreeLightAnchor(kind);
            float after = LightingCoverage01;
            if (anchor >= 0)
            {
                var anchors = LightAnchorsFor(kind);
                after = CoverageWith((anchors[anchor], def.radius));
            }
            float footfall = (DemandModel.LightingFactor(
                LightingCatalog.LevelFor(after, UpgradedLampPosts) / 100f) - 1f) * 100f;
            return $"+{def.repValue} Rep · {after * 100f:0}% lit · +{footfall:0.0}% footfall";
        }

        float CoverageWith((Vec2 pos, float radius) extra)
        {
            var pts = new List<(Vec2, float)> { extra };
            foreach (var l in Lights)
            {
                if (!l.placed || l.Def.exterior) continue;
                var p = LightPosition(l);
                if (p.HasValue) pts.Add((p.Value, l.Def.radius));
            }
            return LightingCatalog.Coverage01(Footprint, pts);
        }

        /// <summary>Buy into the tray (the ghost flow places it, like a
        /// shelf). Refusals are plain reasons; no charge on refusal.</summary>
        public bool TryBuyLight(LightKind kind, out string reason)
        {
            reason = LightBlockReason(kind);
            if (reason != null) return false;
            var def = LightingCatalog.Def(kind);
            double before = Cash;
            Cash = RoundMoney(Cash - def.cost);
            WarnIfBreach(before, def.cost);
            while (Lights.Exists(l => l.id == _nextLightId + 1)) _nextLightId++;
            Lights.Add(new LightFixture
            {
                id = ++_nextLightId,
                kind = (int)kind,
                anchor = FirstFreeLightAnchor(kind),
                placed = false,
            });
            RefreshLighting();
            return true;
        }

        public LightFixture LightById(int id) => Lights.Find(l => l.id == id);

        /// <summary>Why this fixture cannot hang on that anchor, or null —
        /// the one validity function the ghost, the anchor discs and the
        /// commit all read (single source of truth, like ComputeGlow).</summary>
        public string LightPlacementReason(LightFixture f, int anchor)
        {
            if (f == null || !Lights.Contains(f)) return "That light is already gone.";
            var anchors = LightAnchorsFor(f.Kind);
            if (anchor < 0 || anchor >= anchors.Count)
                return "That point is outside the store — pick a glowing anchor.";
            if (AnchorTaken(f.Kind, anchor, f))
                return "Another light already hangs there.";
            return null;
        }

        /// <summary>Place (or move) a fixture onto an anchor.</summary>
        public bool TryPlaceLight(LightFixture f, int anchor, out string reason)
        {
            reason = LightPlacementReason(f, anchor);
            if (reason != null) return false;
            f.anchor = anchor;
            f.placed = true;
            RefreshLighting();
            return true;
        }

        /// <summary>Lift a fixture back to the tray (still owned).</summary>
        public void UnplaceLight(LightFixture f)
        {
            if (f == null || !f.placed) return;
            f.placed = false;
            RefreshLighting();
        }

        /// <summary>Sell for half the list price, placed or in the tray.</summary>
        public bool TrySellLight(LightFixture f, out string reason)
        {
            reason = null;
            if (f == null || !Lights.Remove(f)) { reason = "That light is already gone."; return false; }
            Cash = RoundMoney(Cash + f.Def.Refund);
            RefreshLighting();
            return true;
        }

        /// <summary>Recompute coverage → LightingLevel and tell the world.
        /// Called on every light change and every footprint change
        /// (RefreshGridFloor: parcel, floor tile, rank, restore), because
        /// a bigger floor dilutes the same fixtures.</summary>
        public void RefreshLighting()
        {
            var pts = new List<(Vec2, float)>();
            foreach (var l in Lights)
            {
                if (!l.placed || l.Def.exterior) continue;
                var p = LightPosition(l);
                if (p.HasValue) pts.Add((p.Value, l.Def.radius));
            }
            LightingCoverage01 = LightingCatalog.Coverage01(Footprint, pts);
            Sandbox.LightingLevel = LightingCatalog.LevelFor(LightingCoverage01, UpgradedLampPosts);
            InvalidateDerived(); // Rep drift reads the level through the cache
            OnLightingChanged?.Invoke();
        }

        /// <summary>Restore path (SaveData): sanitized fixtures in, then
        /// coverage recomputed from the restored footprint. A fixture
        /// whose anchor fell off the list (hand-edited save) returns to
        /// the tray — a purchase is never silently destroyed.</summary>
        internal void RestoreLights(LightFixture[] saved)
        {
            Lights.Clear();
            _nextLightId = 0;
            if (saved != null)
                foreach (var l in saved)
                {
                    if (l == null || l.kind < 0 || l.kind >= LightingCatalog.Defs.Length) continue;
                    if (Lights.Exists(x => x.id == l.id)) continue;
                    var f = new LightFixture
                    {
                        id = Math.Max(1, l.id),
                        kind = l.kind,
                        anchor = Math.Max(0, l.anchor),
                        placed = l.placed,
                    };
                    if (f.placed && (f.anchor >= LightAnchorsFor(f.Kind).Count
                        || AnchorTaken(f.Kind, f.anchor, null)))
                        f.placed = false;
                    Lights.Add(f);
                    _nextLightId = Math.Max(_nextLightId, f.id);
                }
            RefreshLighting();
        }
    }
}
