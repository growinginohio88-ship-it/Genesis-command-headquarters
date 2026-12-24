using System;
using System.Collections.Generic;

namespace RetailBaron.Simulation
{
    /// <summary>
    /// RB-2.8.2 Phase 4 — buildable lighting (Mark: "Build lights to adjust
    /// lighting and increase reputation"). Four purchasable fixtures hang on
    /// the Phase 2 anchors: ceiling pendants and chandeliers on the 3 m
    /// ceiling grid (LightingAnchorsNow), Crown sconces on the walls, and
    /// Baron lamp upgrades on the existing sidewalk lamp posts
    /// (ExteriorLampAnchors). Pure C# — EditMode tested
    /// (Phase4LightingTests).
    ///
    /// Balance contract (non-mandatory): an unlit store is EXACTLY today's
    /// store. Coverage 0 maps to LightingLevel 50, the demand-neutral point
    /// Phase 3 pinned (LightingFactor 1.0, no Rep drift either way), so the
    /// opening economy (start $260, register $60) never needs a lamp.
    /// Lighting only ever adds: full interior coverage takes the level to
    /// 100 (+5% footfall through the existing demand term, plus a Rep drift
    /// tide the size of a full decor set). Costs sit beside the other
    /// Phase 3 levers: a pendant ($40) is a first-days buy, a chandelier
    /// ($150) brackets the first parcel, and lighting the whole starter
    /// store (~6 pendants, $240) pays about what the Carved Sign ($300,
    /// +6%) pays — two honest ways to buy the same pull.
    /// </summary>
    public enum LightKind { Pendant = 0, Sconce = 1, Chandelier = 2, StreetLamp = 3 }

    public sealed class LightDef
    {
        public LightKind kind;
        public string name;
        public string blurb;
        public int cost;
        /// <summary>Floor-coverage radius in metres (interior kinds).</summary>
        public float radius;
        /// <summary>Reputation rating while placed (the card's "+N Rep").</summary>
        public int repValue;
        /// <summary>True for ceiling anchors (pendant/chandelier share them).</summary>
        public bool ceiling;
        public bool wall;
        public bool exterior;
        public int Refund => cost / 2;
    }

    /// <summary>One owned lighting fixture. Anchor is an index into the
    /// CURRENT anchor list for its family (ceiling / wall / exterior);
    /// the footprint only ever grows, so an anchor index never strands.
    /// Placed=false is the tray state, exactly like an unplaced shelf.</summary>
    [Serializable]
    public sealed class LightFixture
    {
        public int id;
        public int kind;      // LightKind
        public int anchor;
        public bool placed;
        public LightKind Kind => (LightKind)kind;
        public LightDef Def => LightingCatalog.Def(Kind);
    }

    public static class LightingCatalog
    {
        public static readonly LightDef[] Defs =
        {
            new LightDef { kind = LightKind.Pendant, name = "Baron Pendant", cost = 40,
                radius = 2.8f, repValue = 1, ceiling = true,
                blurb = "Red enamel shade, gold rim, warm glow." },
            new LightDef { kind = LightKind.Sconce, name = "Crown Sconce", cost = 30,
                radius = 2.2f, repValue = 1, wall = true,
                blurb = "Crowned wall light — warm and grand." },
            new LightDef { kind = LightKind.Chandelier, name = "Grand Chandelier", cost = 150,
                radius = 3.8f, repValue = 3, ceiling = true,
                blurb = "Two gold candle rings — the centrepiece." },
            new LightDef { kind = LightKind.StreetLamp, name = "Baron Lamp Post", cost = 60,
                radius = 0f, repValue = 1, exterior = true,
                blurb = "Crowned gold lamp post by the street." },
        };

        public static LightDef Def(LightKind kind) => Defs[(int)kind];

        /// <summary>Wall sconce anchors: back wall and both side walls on the
        /// same 3 m rhythm as the ceiling grid. The front wall is excluded —
        /// it is the facade/cutaway, never a mounting surface. Points sit
        /// just proud of the wall face; the view orients the fixture into
        /// the room from the nearest wall.</summary>
        public static List<Vec2> SconceAnchors(FootprintRect r)
        {
            var pts = new List<Vec2>();
            for (float x = r.MinX + 1.5f; x <= r.MaxX - 1.4f; x += 3f)
                pts.Add(new Vec2(x, r.MinZ + 0.18f));            // back wall
            for (float z = r.MinZ + 1.5f; z <= r.MaxZ - 1.4f; z += 3f)
            {
                pts.Add(new Vec2(r.MinX + 0.18f, z));            // west wall
                pts.Add(new Vec2(r.MaxX - 0.18f, z));            // east wall
            }
            if (pts.Count == 0) pts.Add(new Vec2(r.CentreX, r.MinZ + 0.18f));
            return pts;
        }

        /// <summary>Interior coverage: the share of shop floor within a
        /// placed fixture's radius, sampled on a 0.5 m grid inset from the
        /// walls. Deterministic, overlap-safe (a point lit twice counts
        /// once), and expansion-aware — a bigger floor dilutes the same
        /// fixtures, which is the honest reason to buy more after a parcel.</summary>
        public static float Coverage01(FootprintRect r, IEnumerable<(Vec2 pos, float radius)> lights)
        {
            var list = new List<(Vec2, float)>();
            foreach (var l in lights) if (l.radius > 0f) list.Add(l);
            if (list.Count == 0) return 0f;
            int lit = 0, total = 0;
            for (float x = r.MinX + 0.25f; x <= r.MaxX - 0.24f; x += 0.5f)
                for (float z = r.MinZ + 0.25f; z <= r.MaxZ - 0.24f; z += 0.5f)
                {
                    total++;
                    foreach (var (pos, radius) in list)
                    {
                        float dx = x - pos.x, dz = z - pos.z;
                        if (dx * dx + dz * dz <= radius * radius) { lit++; break; }
                    }
                }
            return total == 0 ? 0f : lit / (float)total;
        }

        /// <summary>Coverage + street lamps → the 50..100 LightingLevel the
        /// demand model reads. 50 is the unlit neutral; interior coverage
        /// is worth up to +50, each upgraded lamp post +2 (cap +8), the
        /// total capped at 100. Never below 50: lighting cannot punish.</summary>
        public static int LevelFor(float coverage01, int upgradedPosts)
        {
            float cov = Math.Max(0f, Math.Min(1f, coverage01));
            int level = 50 + (int)Math.Round(50f * cov) + Math.Min(8, Math.Max(0, upgradedPosts) * 2);
            return Math.Max(50, Math.Min(100, level));
        }

        /// <summary>Reputation tide from lighting: 0 at the unlit neutral,
        /// up to +0.02/s fully lit — the same size as a full decor set's
        /// support (RepConfig.decorPerSec), added through the same single
        /// drift channel, never multiplied.</summary>
        public static float RepDriftPerSec(float lightingLevel01) =>
            Math.Max(0f, Math.Min(1f, lightingLevel01) - 0.5f) * 0.04f;

        /// <summary>Plain-language coverage grade for cards and the HUD.</summary>
        public static string GradeLabel(float coverage01, int placedInterior)
        {
            if (placedInterior <= 0) return "Unlit — the store as it was";
            if (coverage01 >= 0.9f) return "Grandly lit";
            if (coverage01 >= 0.65f) return "Bright and welcoming";
            if (coverage01 >= 0.4f) return "Warmly lit";
            if (coverage01 >= 0.18f) return "A warm start";
            return "A first glow";
        }
    }
}
