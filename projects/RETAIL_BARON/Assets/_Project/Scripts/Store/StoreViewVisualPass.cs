#pragma warning disable CS0162 // UseLowPoly is a compile-time switch keeping legacy 2D paths intact
using System.Collections.Generic;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Visual Pass (2026-12-17) — the imperial redress of the store: textured floor and walls,
    /// per-shelf department signs and product tags, placed-decor views, rank/marketing dressing,
    /// staff sashes and role labels. Everything is driven from the ArtCatalog's Visual Pass set;
    /// anything missing falls back to the previous look, piece by piece.
    /// </summary>
    public partial class StoreView
    {
        readonly Dictionary<string, Material> _vpMats = new Dictionary<string, Material>();
        Material _floorMat;          // RB-W6: the dressed floor's material (cleanliness tint target)
        Material _blobShadowMat;     // shared contact-shadow material (no per-car/per-prop leak)
        Color _floorBase = Color.white; // RB-W6: the floor tint DressFloor chose before cleanliness
        readonly Dictionary<PlacedDecor, GameObject> _decorViews = new Dictionary<PlacedDecor, GameObject>();
        readonly List<(Transform label, Transform target, float height)> _roleLabels = new List<(Transform, Transform, float)>();
        readonly List<(Transform label, Transform target)> _signLabels = new List<(Transform, Transform)>();

        // 2.8.1 (Mark: "NONE of the images or banners should move as you move
        // around"): every world label/sign/tag is FIXED-mounted — no billboard,
        // no look-at, no camera tracking of any kind. Role/name plates face the
        // store front (+z, the main camera's side) with a fixed ~29° upward
        // tilt toward the elevated main camera; shelf-mounted text faces the
        // shelf's own facing with a fixed ~19° tilt. TextMesh's readable face
        // is its -z side in this project, hence the negated forward below.
        static readonly Quaternion FixedLabelRot28 =
            Quaternion.LookRotation(new Vector3(0f, -0.55f, -1f), Vector3.up);
        static Quaternion ShelfMountRot28(Vector3 facing) =>
            Quaternion.LookRotation(new Vector3(-facing.x, -0.35f, -facing.z), Vector3.up);
        int _lastDressKey = -1;
        float _tagTimer;

        static readonly Color GoldMat = new Color(0.85f, 0.64f, 0.25f);
        static readonly Color MaroonMat = new Color(0.35f, 0.07f, 0.13f);

        Material VpMat(string key, Texture tex, Color color, Vector2 tiling)
        {
            if (_vpMats.TryGetValue(key, out var m)) return m;
            var sh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            m = new Material(sh) { name = "VP_" + key };
            if (tex != null) { m.mainTexture = tex; m.mainTextureScale = tiling; }
            m.color = color;
            if (tex != null && key.StartsWith("sign")) { m.SetFloat("_Surface", 1f); m.SetOverrideTag("RenderType", "Transparent"); m.renderQueue = 3000; m.SetInt("_ZWrite", 0); }
            _vpMats[key] = m;
            return m;
        }

        static GameObject Quad(Transform parent, Vector3 pos, Vector2 size, Material mat, string name, bool doubleSided = false)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Quad);
            go.name = name;
            var col = go.GetComponent<Collider>(); if (col != null) Destroy(col);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = new Vector3(size.x, size.y, 1);
            go.GetComponent<Renderer>().material = mat;
            if (doubleSided)
            {
                var back = GameObject.CreatePrimitive(PrimitiveType.Quad);
                back.name = name + "_Back";
                var c2 = back.GetComponent<Collider>(); if (c2 != null) Destroy(c2);
                back.transform.SetParent(go.transform, false);
                back.transform.localPosition = new Vector3(0, 0, -0.01f);
                back.transform.localRotation = Quaternion.Euler(0, 180, 0);
                back.GetComponent<Renderer>().material = mat;
            }
            return go;
        }

        // ------------------------------------------------------------------ floor
        /// <summary>FINAL-2.5 (deep-scan B1, W6 scan GFX-2) — the floor's own
        /// material, built on URP Unlit rather than the shared VpMat Lit cache.
        /// The checker is a flat illustration in a flat-2D game — every other
        /// flat element (the cast, the signs) is unlit — but the floor slab was
        /// URP Lit at a WHITE tint under a 1.18–1.35 key light, so the near
        /// field multiplied past 1.0 and bleached to pale yellow-white in every
        /// frame (the 2.3 smoothness change treated the specular term; the
        /// diffuse term was the wash). Unlit renders the texture at its own
        /// values: the checker reads evenly at every distance, and the W6
        /// cleanliness tint + the per-tier tint below multiply straight into
        /// the material colour. Cached like VpMat; named VP_floor* so the
        /// capture suites can find the dressed floor by its material.</summary>
        Material FloorMaterial(Texture tex, Vector2 tiling)
        {
            const string key = "floor_unlit";
            if (_vpMats.TryGetValue(key, out var m) && m != null)
            {
                if (tex != null) { m.mainTexture = tex; m.mainTextureScale = tiling; }
                return m;
            }
            var sh = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            m = new Material(sh) { name = "VP_floor_unlit" };
            if (tex != null) { m.mainTexture = tex; m.mainTextureScale = tiling; }
            _vpMats[key] = m;
            return m;
        }

        /// <summary>FINAL-2.5 (W6 scan GFX-3) — the dressed floor's per-tier
        /// tint. TierDef.floorColorHex has carried a distinct colour for all
        /// eight tiers since the greybox days, but only the greybox fallback
        /// floor ever used it — the dressed floor wore the same white tint at
        /// every rank, so a Rank 8 floor was just a bigger Rank 1 floor.
        /// Ranks 1–5 keep the approved look exactly (white). Ranks 6–8 blend
        /// their tier colour halfway toward white: a hue the checker art can
        /// carry without going dark — violet at 6, plum at 7, bronze at 8.
        /// Pure and static so EditMode can pin it.</summary>
        public static Color FloorTintForTier(string floorColorHex, int tier)
        {
            if (tier < 6 || string.IsNullOrEmpty(floorColorHex)) return Color.white;
            if (!ColorUtility.TryParseHtmlString(floorColorHex, out var hex)) return Color.white;
            return Color.Lerp(hex, Color.white, 0.5f);
        }

        void DressFloor(FootprintRect rect) // RB-2.8.2: footprint rectangle, parcels included
        {
            if (art == null || art.vpFloorTex == null || _floor == null) return;
            // Replace the tile/colour floor with one textured slab: warm cream-and-honey marble
            // checker with brass grout (bright register — maroon lives on the walls and trim).
            // Prototype 2.1: in flat mode the slab wears the new FLAT checker texture
            // (board fidelity, mirror-wrapped) at full brightness — no 3D-lit shading.
            bool flat = art.flat2D && art.p2FloorTex != null;
            // Prototype 2.2: the softened warm checker replaces the 2.1 floor.
            var tex = flat ? (art.p22FloorTex != null ? art.p22FloorTex : art.p2FloorTex) : art.vpFloorTex;
            var expandedFloor = RetailBaron.Data.ExpansionArt.Floor(_sim.Tier);
            if (expandedFloor != null) tex = expandedFloor;
            Destroy(_floor);
            _floor = Prim(PrimitiveType.Cube, _root, new Vector3(rect.CentreX, -0.05f, rect.CentreZ), new Vector3(rect.Width, 0.1f, rect.Depth), Color.white, "Floor");
            // FINAL-2.5 relight: the floor material is Unlit now (see
            // FloorMaterial) — the B1 near-field bleach is gone at the source,
            // not tinted over. The legacy 3D path keeps its old 0.66 base so
            // its marble texture lands at roughly its previous brightness.
            var floorMat = FloorMaterial(tex, new Vector2(rect.Width / 5.5f, rect.Depth / 5.5f));
            // RB-W6: remember the floor material + its dressed tint so the
            // cleanliness tint (below) can be layered on top every half second.
            // FINAL-2.5: the dressed tint is the per-tier tint (FloorTintForTier).
            _floorMat = floorMat;
            var tierTint = FloorTintForTier(_sim != null ? _sim.TierDef.floorColorHex : null, _sim != null ? _sim.Tier : 1);
            _floorBase = flat ? tierTint : tierTint * new Color(0.66f, 0.64f, 0.60f);
            floorMat.color = _floorBase * FloorTintForCleanliness(_sim != null ? _sim.Cleanliness : 100f);
            _floor.GetComponent<Renderer>().material = floorMat;
            var col = _floor.GetComponent<Collider>(); if (col != null) Destroy(col);
        }

        /// <summary>RB-W6 — cleanliness made visible (the W-series scan found the
        /// W1 cleanliness system had NO representation anywhere: no store visual
        /// and no UI meter — its only effect was an invisible Rep drift). The
        /// floor itself now carries it: a multiplier on the dressed floor tint,
        /// white while the store is tidy and sinking to a grey-brown grime as
        /// cleanliness falls. The curve mirrors the forgiving Rep drift —
        /// nothing shows at or above 70; the full grime lands at 0. Pure and
        /// static so EditMode can pin it; VisualPassFrame re-applies it on the
        /// existing half-second refresh beat, so a cleaning stocker visibly
        /// brightens the floor as he works.</summary>
        public static Color FloorTintForCleanliness(double cleanliness)
        {
            float k = Mathf.Clamp01((float)(70.0 - cleanliness) / 70f);
            return Color.Lerp(Color.white, new Color(0.60f, 0.54f, 0.46f), k);
        }

        // ------------------------------------------------------------------ dressing
        void BuildImperialDressing()
        {
            if (_sim == null || _dressing == null) return;
            var tier = _sim.TierDef;
            // RB-2.8.2 Phase 2: architecture reads the footprint rectangle
            // (owned parcels included). half/centreZ/backZ/frontZ keep their
            // names so the dressing below follows the rect; the warehouse
            // closet alone stays anchored to the tier's back-left corner
            // (BuildStockroom call below) — expansion never moves it.
            var rect = _sim.Footprint;
            float half = rect.Width / 2f;
            float centreX = rect.CentreX, centreZ = rect.CentreZ;
            float backZ = rect.MinZ, frontZ = rect.MaxZ;
            var door = _sim.Layout.DoorPos(tier);
            int marketing = _sim.Upg[UpgradeId.Marketing];
            // RB-2.8.1 (blank canvas): pre-placed dressing waits for
            // setup/opening (DressingUnlocked281 in StoreView.cs lists
            // exactly what is gated vs architecture).
            bool dress = DressingUnlocked281;

            // Prototype 2.1: flat mode swaps the wall texture for the new flat panelled
            // wall (cream + gold mouldings over maroon wainscot — the approved board look).
            var wallTex = art != null && art.flat2D && art.p2WallTex != null ? art.p2WallTex : (art != null ? art.vpWallTex : null);
            if (art != null && wallTex != null)
            {
                float rep = rect.Width / 5.5f;
                var back = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX, 1.3f, backZ - 0.07f), new Vector3(rect.Width + 0.3f, 2.6f, 0.14f), Color.white, "WallBack");
                back.GetComponent<Renderer>().material = VpMat("wallB" + rect.Width, wallTex, new Color(0.95f, 0.93f, 0.9f), new Vector2(rep, 1));
                Destroy(back.GetComponent<Collider>());
                foreach (float wx in new[] { rect.MinX - 0.07f, rect.MaxX + 0.07f })
                {
                    var side = Prim(PrimitiveType.Cube, _dressing, new Vector3(wx, 1.3f, centreZ), new Vector3(0.14f, 2.6f, rect.Depth + 0.3f), Color.white, "WallSide");
                    side.GetComponent<Renderer>().material = VpMat("wallS" + rect.Depth, wallTex, new Color(0.95f, 0.93f, 0.9f), new Vector2(rect.Depth / 5.5f, 1));
                    Destroy(side.GetComponent<Collider>());
                }
                var rail = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX, 2.64f, backZ + 0.02f), new Vector3(rect.Width, 0.09f, 0.05f), GoldMat, "GoldRail");
                Destroy(rail.GetComponent<Collider>());
            }

            // Town backdrop: the imperial high street behind the store, seen over the back wall.
            if (art != null && art.vpTownBackdrop != null)
                Quad(_dressing, new Vector3(centreX, 4.6f, backZ - 8f), new Vector2(38, 13), VpMat("backdrop", art.vpTownBackdrop.texture, Color.white, Vector2.one), "TownBackdrop");

            // Entrance rug (fixed dressing; the placeable crest rug is separate decor).
            if (dress && art != null && art.vpRug != null)
            {
                var rug = Quad(_dressing, new Vector3(door.x, 0.02f, frontZ - 1.15f), new Vector2(2.7f, 2.7f), VpMat("sign_rug", art.vpRug.texture, Color.white, Vector2.one), "EntranceRug");
                rug.transform.localRotation = Quaternion.Euler(-90, 0, 0);
            }

            // The crest over the door — grows grander with rank; gold halo at the top rank,
            // and a franchise store flies it larger still.
            if (dress && art != null && art.vpCrest != null)
            {
                float cs = (0.95f + 0.24f * (_sim.Tier - 1)) * (_sim.Franchises > 0 ? 1.3f : 1f);
                if (_sim.Tier >= 5)
                    Quad(_dressing, new Vector3(door.x, 2.05f, frontZ + 0.28f), new Vector2(cs + 0.35f, cs + 0.35f), VpMat("goldflat", null, GoldMat, Vector2.one), "CrestHalo");
                Quad(_dressing, new Vector3(door.x, 2.05f, frontZ + 0.34f), new Vector2(cs, cs), VpMat("sign_crest", art.vpCrest.texture, Color.white, Vector2.one), "DoorCrest"); // proud of the shopfront, not inside it
            }

            // Marketing made visible (Baron Engine rule: no invisible upgrades). Banners and
            // awnings escalate with the Marketing level.
            if (dress && art != null && marketing >= 1 && art.vpHeader != null)
                Quad(_dressing, new Vector3(centreX, 2.0f, backZ + 0.1f), new Vector2(5.6f, 1.4f), VpMat("sign_header", art.vpHeader.texture, Color.white, Vector2.one), "MarketingBanner", doubleSided: true);
            if (dress && art != null && marketing >= 3 && art.vpPanel != null)
                // RB-2.8.1: right banner only — the left back-wall spot is
                // inside the warehouse closet now (BuildStockroom), where the
                // banner would slice through the back shelf.
                Quad(_dressing, new Vector3(rect.MaxX - 1.1f, 1.45f, backZ + 0.1f), new Vector2(1.25f, 2.1f), VpMat("sign_panel", art.vpPanel.texture, Color.white, Vector2.one), "MarketingSideBanner");
            if (dress && marketing >= 5)
            {
                var awn = Prim(PrimitiveType.Cube, _dressing, new Vector3(door.x, 2.5f, frontZ - 0.35f), new Vector3(4.4f, 0.16f, 1.0f), MaroonMat, "Awning");
                Destroy(awn.GetComponent<Collider>());
                var edge = Prim(PrimitiveType.Cube, _dressing, new Vector3(door.x, 2.42f, frontZ + 0.12f), new Vector3(4.4f, 0.07f, 0.05f), GoldMat, "AwningEdge");
                Destroy(edge.GetComponent<Collider>());
            }

            // Rank dressing on the floor itself: gold threshold strips spread with rank.
            if (dress && _sim.Tier >= 2)
            {
                var strip = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX, 0.012f, frontZ - 0.25f), new Vector3(rect.Width - 0.6f, 0.025f, 0.14f), GoldMat, "RankStripFront");
                Destroy(strip.GetComponent<Collider>());
            }
            if (dress && _sim.Tier >= 4)
                foreach (float sx in new[] { -1f, 1f })
                {
                    var strip = Prim(PrimitiveType.Cube, _dressing, new Vector3(sx < 0 ? rect.MinX + 0.25f : rect.MaxX - 0.25f, 0.012f, centreZ), new Vector3(0.14f, 0.025f, rect.Depth - 0.6f), GoldMat, "RankStripSide");
                    Destroy(strip.GetComponent<Collider>());
                }

            // ---- Anti-plain room dressing (shelf-variety pass): no large flat surfaces. ----
            // Floor border inlay: a maroon band with a gold pinstripe inset from the walls.
            {
                float inset = 0.55f;
                var band = new Color(0.36f, 0.08f, 0.13f);
                foreach (var (px, pz, sx, sz) in new[]
                {
                    (centreX, backZ + inset, rect.Width - 1f, 0.22f), (centreX, frontZ - inset, rect.Width - 1f, 0.22f),
                    (rect.MinX + inset, centreZ, 0.22f, rect.Depth - 1f), (rect.MaxX - inset, centreZ, 0.22f, rect.Depth - 1f),
                })
                {
                    var b = Prim(PrimitiveType.Cube, _dressing, new Vector3(px, 0.014f, pz), new Vector3(sx, 0.028f, sz), band, "FloorInlay");
                    Destroy(b.GetComponent<Collider>());
                }
                var pin = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX, 0.016f, centreZ), new Vector3(rect.Width - 1.7f, 0.03f, 0.07f), GoldMat, "FloorPinstripeB");
                Destroy(pin.GetComponent<Collider>());
                var pin2 = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX, 0.016f, frontZ - 1.05f), new Vector3(rect.Width - 1.7f, 0.03f, 0.07f), GoldMat, "FloorPinstripeF");
                Destroy(pin2.GetComponent<Collider>());
            }
            // Prototype 2.2 — depth at the wall base: two soft shade bands ground the
            // walls (strongest at the skirting, fading up), plus the maroon-and-gold
            // runner down the middle of the room once the store reaches tier 3.
            if (art != null)
            {
                var ao1 = new Color(0.16f, 0.05f, 0.05f, 0.30f);
                var ao2 = new Color(0.16f, 0.05f, 0.05f, 0.14f);
                foreach (var (hgt, col) in new[] { (0.34f, ao1), (0.72f, ao2) })
                {
                    var bq = Quad(_dressing, new Vector3(centreX, hgt / 2f, backZ + 0.09f), new Vector2(rect.Width, hgt), VpMat("sign_ao22", null, col, Vector2.one), "WallShadeB");
                    var lq = Quad(_dressing, new Vector3(rect.MinX + 0.09f, hgt / 2f, centreZ), new Vector2(rect.Depth, hgt), VpMat("sign_ao22", null, col, Vector2.one), "WallShadeL");
                    lq.transform.localRotation = Quaternion.Euler(0, 90, 0);
                    var rq = Quad(_dressing, new Vector3(rect.MaxX - 0.09f, hgt / 2f, centreZ), new Vector2(rect.Depth, hgt), VpMat("sign_ao22", null, col, Vector2.one), "WallShadeR");
                    rq.transform.localRotation = Quaternion.Euler(0, -90, 0);
                }
                if (dress && _sim.Tier >= 3 && art.p22Carpet != null)
                {
                    // The runner runs from the door toward the back wall: laid flat
                    // with the art's long axis along the room's depth.
                    var cg = new GameObject("RunnerCarpet");
                    cg.transform.SetParent(_dressing, false);
                    cg.transform.localPosition = new Vector3(door.x, 0.021f, centreZ + 0.4f);
                    cg.transform.localRotation = Quaternion.Euler(-90, 0, 0) * Quaternion.Euler(0, 0, 90);
                    var csr = cg.AddComponent<SpriteRenderer>();
                    csr.sprite = art.p22Carpet;
                    csr.sortingOrder = 1;
                    float nativeW = art.p22Carpet.rect.width / 100f;
                    float targetDepth = Mathf.Min(rect.Depth * 0.55f, 9.5f);
                    cg.transform.localScale = Vector3.one * (targetDepth / nativeW);
                }
            }
            // Wall rhythm: walnut pilasters along the back wall with crest plaques between.
            for (int i = -2; i <= 2; i++)
            {
                var pil = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX + i * rect.Width / 5f, 1.3f, backZ + 0.03f), new Vector3(0.34f, 2.6f, 0.1f), new Color(0.42f, 0.27f, 0.19f), "Pilaster");
                Destroy(pil.GetComponent<Collider>());
                // Phase 4: gold capital + foot so pilasters read as Deco columns.
                var cap = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX + i * rect.Width / 5f, 2.52f, backZ + 0.04f), new Vector3(0.46f, 0.14f, 0.12f), GoldMat, "PilasterCapital");
                Destroy(cap.GetComponent<Collider>());
                var foot = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX + i * rect.Width / 5f, 0.10f, backZ + 0.04f), new Vector3(0.46f, 0.20f, 0.12f), GoldMat, "PilasterFoot");
                Destroy(foot.GetComponent<Collider>());
            }
            // Phase 4: skirting + picture rail run the side walls too, so
            // no wall is a bare textured slab at gameplay camera.
            foreach (float wx in new[] { rect.MinX + 0.03f, rect.MaxX - 0.03f })
            {
                var skirt = Prim(PrimitiveType.Cube, _dressing, new Vector3(wx, 0.11f, centreZ), new Vector3(0.06f, 0.22f, rect.Depth), MaroonMat, "WallSkirting");
                Destroy(skirt.GetComponent<Collider>());
                var railSide = Prim(PrimitiveType.Cube, _dressing, new Vector3(wx, 2.64f, centreZ), new Vector3(0.05f, 0.09f, rect.Depth), GoldMat, "GoldRailSide");
                Destroy(railSide.GetComponent<Collider>());
                var dado = Prim(PrimitiveType.Cube, _dressing, new Vector3(wx, 0.86f, centreZ), new Vector3(0.04f, 0.05f, rect.Depth), GoldMat, "WallDadoRail");
                Destroy(dado.GetComponent<Collider>());
            }
            {
                var skirtB = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX, 0.11f, backZ + 0.03f), new Vector3(rect.Width, 0.22f, 0.06f), MaroonMat, "WallSkirtingBack");
                Destroy(skirtB.GetComponent<Collider>());
                var dadoB = Prim(PrimitiveType.Cube, _dressing, new Vector3(centreX, 0.86f, backZ + 0.03f), new Vector3(rect.Width, 0.05f, 0.04f), GoldMat, "WallDadoBack");
                Destroy(dadoB.GetComponent<Collider>());
            }
            if (dress && art != null && art.vpCrest != null)
                foreach (float fx in new[] { -0.3f, 0.3f })
                    Quad(_dressing, new Vector3(centreX + fx * rect.Width, 1.75f, backZ + 0.1f), new Vector2(0.62f, 0.62f), VpMat("sign_crest", art.vpCrest.texture, Color.white, Vector2.one), "WallCrest");
            // Entrance banner pair flanking the door.
            if (dress && art != null && art.vpPanel != null)
                foreach (float sx in new[] { -1f, 1f })
                    Quad(_dressing, new Vector3(door.x + sx * 2.6f, 1.55f, frontZ - 0.06f), new Vector2(1.05f, 1.75f), VpMat("sign_panel", art.vpPanel.texture, Color.white, Vector2.one), "EntranceBanner");
            // Ceiling beams REMOVED (Cycle-1 frame review, 2026-12-17): at any height
            // they project as two dark planks slicing across every interior frame —
            // through the Baron's head in the close-up and across the shelf signs in
            // wide shots. The gold posts + back-wall banner carry the room's rhythm
            // without obstructing the play view. Do not re-add spanning beams.

            BuildExterior(frontZ, door);
            // Advertising artifacts (no invisible upgrades — campaigns included): each
            // active campaign leaves its promised object in the store.
            if (_sim.CampaignActive("flyers"))
            {
                var stack = Prim(PrimitiveType.Cube, _dressing, new Vector3(door.x + 1.3f, 0.3f, frontZ - 0.7f), new Vector3(0.5f, 0.6f, 0.08f), new Color(0.95f, 0.92f, 0.85f), "FlyerStack");
                stack.transform.localRotation = Quaternion.Euler(-12, 15, 0);
                Destroy(stack.GetComponent<Collider>());
            }
            if (_sim.CampaignActive("paper"))
            {
                var stand = Prim(PrimitiveType.Cube, _dressing, new Vector3(door.x - 1.6f, 0.75f, frontZ - 0.8f), new Vector3(0.7f, 1.5f, 0.08f), MaroonMat, "PosterStand");
                Destroy(stand.GetComponent<Collider>());
                if (art != null && art.vpCrest != null)
                    Quad(_dressing, new Vector3(door.x - 1.6f, 1.05f, frontZ - 0.74f), new Vector2(0.5f, 0.5f), VpMat("sign_crest", art.vpCrest.texture, Color.white, Vector2.one), "PosterCrest");
            }
            if (_sim.CampaignActive("radio") && art != null && art.vpHeader != null)
                Quad(_dressing, new Vector3(door.x, 2.6f, frontZ - 0.15f), new Vector2(4.6f, 1.1f), VpMat("sign_header", art.vpHeader.texture, Color.white, Vector2.one), "RadioBanner");
            if (_sim.CampaignActive("marquee"))
            {
                for (int i = 0; i < 7; i++)
                {
                    float bx = door.x - 2.4f + i * 0.8f;
                    var flag = Prim(PrimitiveType.Cube, _dressing, new Vector3(bx, 2.45f - (i % 2) * 0.12f, frontZ - 0.2f), new Vector3(0.42f, 0.5f, 0.03f), i % 2 == 0 ? MaroonMat : GoldMat, "Bunting");
                    Destroy(flag.GetComponent<Collider>());
                }
                foreach (float sx in new[] { -1f, 1f })
                {
                    var bal = Prim(PrimitiveType.Sphere, _dressing, new Vector3(door.x + sx * 2.2f, 1.9f, frontZ - 0.3f), Vector3.one * 0.42f, sx < 0 ? GoldMat : MaroonMat, "Balloon");
                    Destroy(bal.GetComponent<Collider>());
                }
            }

            // Closet anchored to the tier corner, NOT the rect: buying the
            // West Nook / Back Hall grows floor around it, never moves it.
            BuildStockroom(-tier.floorSize * 0.75f + 1.5f, tier.floorSize / 2f);

            RefreshDecorViews();
            ApplyStaffDressing();
        }

        // ---------------------------------------------------- RB-2.8.1: warehouse closet
        // Goods visuals, in fill order, rebuilt with the dressing; toggled by
        // RefreshClosetGoods as warehouse stock actually changes.
        readonly List<GameObject> _closetCrates = new List<GameObject>();
        readonly List<Renderer> _closetCrateLabels = new List<Renderer>();
        readonly List<GameObject> _closetIncoming = new List<GameObject>();
        int _closetShownKey = int.MinValue;

        /// <summary>RB-2.8.1 (Mark's 2.8 playtest) — the warehouse is a little
        /// closet now, not crates on a mat. FINAL-2.5's open stockroom dressing
        /// (always-visible crates/racks along the back wall, whatever the stock)
        /// is replaced by an enclosed room in the back-left corner: partition
        /// walls with a doorway, ONE shelf unit against the back wall at
        /// Tier 1, and goods crates ON that shelf whose count is the actual
        /// ready warehouse stock (WarehouseState.VisibleCrates — empty shelf
        /// when empty, half full after one batch, full at capacity), label
        /// bands coloured by the products really in there. Orders still in
        /// transit stage as pale crates by the doorway and become shelf crates
        /// on arrival. Buying a tier widens/deepens the room and adds a second
        /// shelf unit (Tier 3+); the doorway, first shelf and pickup stand
        /// never move (geometry: WarehouseState's closet section, which also
        /// publishes the wall AABBs for movement/collision). The dress key in
        /// VisualPassFrame includes the level, so a tier purchase rebuilds the
        /// room the same beat; stock changes only toggle crates
        /// (RefreshClosetGoods), never rebuild the dressing.</summary>
        void BuildStockroom(float backZ, float half)
        {
            _closetCrates.Clear(); _closetCrateLabels.Clear(); _closetIncoming.Clear();
            _closetShownKey = int.MinValue;
            if (_sim == null || _dressing == null) return;
            int level = _sim.Warehouse.Level; // 1..4 (WarehouseState)
            float w = WarehouseState.ClosetWidthFor(level);
            float d = WarehouseState.ClosetDepthFor(level);
            float wallH = WarehouseState.ClosetWallHeight;
            float thick = WarehouseState.ClosetWallThickness;
            float doorL = WarehouseState.ClosetDoorCentreU - WarehouseState.ClosetDoorWidth / 2f;
            float doorR = WarehouseState.ClosetDoorCentreU + WarehouseState.ClosetDoorWidth / 2f;
            var g = new GameObject("Stockroom");
            g.transform.SetParent(_dressing, false);

            // Corner-relative (u right of the left wall, v in front of the back wall) → local.
            Vector3 P(float u, float y, float v) => new Vector3(-half + u, y, backZ + v);
            GameObject Box(Vector3 pos, Vector3 size, Color color, string name)
            {
                var go = Prim(PrimitiveType.Cube, g.transform, pos, size, color, name);
                Destroy(go.GetComponent<Collider>());
                return go;
            }

            // Floor: a warm light-wood mat over the whole closet footprint
            // + a gold threshold in the doorway, so the room reads as its
            // own space. 2.8.1 QA (frame rb281_04): the dark wood TEXTURE
            // here (and on the crates) made the little room read dark and
            // muddy — plain bright Baron Deco tones instead.
            var candy = new Color(0.757f, 0.153f, 0.176f);   // candy apple red
            var creamBright = new Color(0.98f, 0.95f, 0.89f);
            Box(P(w / 2f, 0.018f, d / 2f), new Vector3(w, 0.036f, d), new Color(0.76f, 0.58f, 0.36f), "StockroomMat");
            Box(P(WarehouseState.ClosetDoorCentreU, 0.02f, d), new Vector3(WarehouseState.ClosetDoorWidth, 0.04f, 0.3f), GoldMat, "ClosetThreshold");

            // Partition walls: maroon wainscot, cream above, gold cap — the
            // store's own palette, low enough (2.0 m) that the camera sees
            // over them into the room. Front wall in two segments; the gap
            // between them is the doorway. Right wall closes the room; the
            // left/back sides are the store walls themselves.
            var cream = creamBright;
            void FrontSegment(float u0, float u1)
            {
                float len = u1 - u0, cu = (u0 + u1) / 2f;
                // Candy wainscot, not dark burgundy (Mark: burgundy too dark).
                Box(P(cu, 0.4f, d), new Vector3(len, 0.8f, thick), candy, "ClosetWallFront");
                Box(P(cu, (0.8f + wallH) / 2f, d), new Vector3(len, wallH - 0.8f, thick), cream, "ClosetWallFront");
                Box(P(cu, wallH + 0.03f, d), new Vector3(len, 0.06f, thick + 0.06f), GoldMat, "ClosetWallCap");
                // Cream interior lining + gold chair rail on the inside face,
                // so the room itself is bright where the camera looks in.
                Box(P(cu, wallH / 2f, d - thick / 2f - 0.015f), new Vector3(len, wallH, 0.03f), cream, "ClosetLiningFront");
                Box(P(cu, 0.82f, d - thick / 2f - 0.035f), new Vector3(len, 0.05f, 0.02f), GoldMat, "ClosetLiningRail");
            }
            FrontSegment(0f, doorL);
            FrontSegment(doorR, w);
            Box(P(w, 0.4f, d / 2f), new Vector3(thick, 0.8f, d), candy, "ClosetWallRight");
            Box(P(w, (0.8f + wallH) / 2f, d / 2f), new Vector3(thick, wallH - 0.8f, d), cream, "ClosetWallRight");
            Box(P(w, wallH + 0.03f, d / 2f), new Vector3(thick + 0.06f, 0.06f, d), GoldMat, "ClosetWallCap");
            Box(P(w - thick / 2f - 0.015f, wallH / 2f, d / 2f), new Vector3(0.03f, wallH, d), cream, "ClosetLiningRight");
            // The store's own back/left walls close the room; line them cream
            // inside the closet (with a candy skirting strip) instead of
            // leaving the dark store wall as the interior backdrop.
            Box(P(w / 2f, wallH / 2f, 0.02f), new Vector3(w, wallH, 0.04f), cream, "ClosetLiningBack");
            Box(P(w / 2f, 0.09f, 0.05f), new Vector3(w, 0.18f, 0.03f), candy, "ClosetSkirtingBack");
            Box(P(0.02f, wallH / 2f, d / 2f), new Vector3(0.04f, wallH, d), cream, "ClosetLiningLeft");
            Box(P(0.05f, 0.09f, d / 2f), new Vector3(0.03f, 0.18f, d), candy, "ClosetSkirtingLeft");

            // Doorway posts + the tier-name sign over the opening: the room
            // announces itself ("STOCKROOM" at Tier 1) from across the store.
            var walnut = new Color(0.42f, 0.27f, 0.19f);
            foreach (float pu in new[] { doorL, doorR })
            {
                Box(P(pu, wallH / 2f, d), new Vector3(0.14f, wallH, 0.18f), walnut, "ClosetDoorPost");
                Box(P(pu, wallH + 0.05f, d), new Vector3(0.2f, 0.1f, 0.24f), GoldMat, "ClosetDoorPostCap");
            }
            Box(P(WarehouseState.ClosetDoorCentreU, wallH + 0.24f, d), new Vector3(1.7f, 0.36f, 0.06f), candy, "ClosetSign");
            Box(P(WarehouseState.ClosetDoorCentreU, wallH + 0.44f, d), new Vector3(1.74f, 0.05f, 0.07f), GoldMat, "ClosetSignTrim");
            if (art != null && art.displayFont != null)
            {
                var sign = new GameObject("ClosetSignText");
                sign.transform.SetParent(g.transform, false);
                sign.transform.localPosition = P(WarehouseState.ClosetDoorCentreU, wallH + 0.24f, d + 0.05f);
                // Yaw 180: TextMesh's readable face is its -z side here (the
                // product-tag note in VisualPassFrame proved this orientation).
                sign.transform.localRotation = Quaternion.Euler(0, 180, 0);
                var tm = sign.AddComponent<TextMesh>();
                tm.text = WarehouseState.NameFor(level).ToUpperInvariant();
                tm.font = art.displayFont;
                tm.fontSize = 48;
                tm.characterSize = Mathf.Min(0.04f, 1.55f / (tm.text.Length * 2.444f));
                tm.anchor = TextAnchor.MiddleCenter;
                tm.alignment = TextAlignment.Center;
                tm.color = new Color(0.97f, 0.92f, 0.85f);
                sign.GetComponent<MeshRenderer>().material = art.displayFont.material;
            }

            // The back shelf unit(s): the same low-poly unit the shop floor
            // uses, against the back wall. One at Tier 1–2, two at Tier 3+.
            int units = WarehouseState.ShelfUnitsFor(level);
            for (int i = 0; i < units; i++)
            {
                var unit = LowPoly.ShelfUnitModel.Build(FixtureKind.OpenShelf);
                unit.name = "ClosetShelfUnit";
                unit.transform.SetParent(g.transform, false);
                unit.transform.localPosition = P(WarehouseState.ClosetShelfCentreU + i * WarehouseState.ClosetShelfSpacingU, 0f, 0.34f);
                foreach (var col in unit.GetComponentsInChildren<Collider>()) Destroy(col);
                // Bright closet dressing on this instance only (the shop-floor
                // unit keeps its own colours): cream back panel so crates
                // silhouette, warm wood boards, candy posts/header.
                foreach (var r in unit.GetComponentsInChildren<MeshRenderer>())
                {
                    if (r.name == "BackPanel") r.sharedMaterial = LowPoly.LowPolyPalette.CreamMat;
                    else if (r.name.StartsWith("Board") && !r.name.StartsWith("BoardTrim"))
                        r.sharedMaterial = LowPoly.LowPolyPalette.Mat(LowPoly.LowPolyPalette.WoodLight);
                    else if (r.name == "Plinth") r.sharedMaterial = LowPoly.LowPolyPalette.Mat(candy);
                }
            }

            // Goods crate slots in fill order: board by board (bottom first),
            // across shelf units, so the shelf stocks up evenly; the top
            // tier's extra eight stack on the floor beside the second unit.
            // Slot count == WarehouseState.CrateSlotsFor(level) by construction.
            GameObject Crate(Vector3 pos, Color body, Color label, string name, out Renderer labelRenderer)
            {
                var holder = new GameObject(name);
                holder.transform.SetParent(g.transform, false);
                holder.transform.localPosition = pos;
                var crate = Prim(PrimitiveType.Cube, holder.transform, Vector3.zero, new Vector3(0.36f, 0.26f, 0.34f), body, "CrateBody");
                Destroy(crate.GetComponent<Collider>());
                // Readable label: cream backing card, the product-colour band
                // on it (RefreshClosetGoods recolours the band), two dark
                // print lines, and a candy top slat so each crate reads as
                // labelled stock, not a muddy box.
                var card = Prim(PrimitiveType.Cube, holder.transform, new Vector3(0, 0, 0.175f), new Vector3(0.28f, 0.19f, 0.015f), creamBright, "CrateLabelCard");
                Destroy(card.GetComponent<Collider>());
                var band = Prim(PrimitiveType.Cube, holder.transform, new Vector3(0, 0.035f, 0.185f), new Vector3(0.24f, 0.09f, 0.015f), label, "CrateLabel");
                Destroy(band.GetComponent<Collider>());
                foreach (float ly in new[] { -0.035f, -0.065f })
                {
                    var line = Prim(PrimitiveType.Cube, holder.transform, new Vector3(0, ly, 0.185f), new Vector3(0.17f, 0.016f, 0.012f), new Color(0.35f, 0.2f, 0.12f), "CrateLabelLine");
                    Destroy(line.GetComponent<Collider>());
                }
                var slat = Prim(PrimitiveType.Cube, holder.transform, new Vector3(0, 0.115f, 0.175f), new Vector3(0.36f, 0.035f, 0.02f), candy, "CrateSlat");
                Destroy(slat.GetComponent<Collider>());
                labelRenderer = band.GetComponent<Renderer>();
                return holder;
            }
            var crateWood = new Color(0.80f, 0.60f, 0.36f); // bright warm wood (was muddy 0.55/0.38/0.22 + dark texture)
            foreach (float boardY in LowPoly.ShelfUnitModel.BoardHeights)
                for (int s = 0; s < units; s++)
                    for (int k = 0; k < 4; k++)
                    {
                        float u = WarehouseState.ClosetShelfCentreU + s * WarehouseState.ClosetShelfSpacingU - 0.61f + k * 0.407f;
                        _closetCrates.Add(Crate(P(u, boardY + 0.13f, 0.4f), crateWood, crateWood, "StockCrate", out var lr));
                        _closetCrateLabels.Add(lr);
                    }
            if (level >= WarehouseState.MaxLevel)
                foreach (float v in new[] { 0.45f, 0.88f })
                    for (int lvl = 0; lvl < 4; lvl++)
                    {
                        _closetCrates.Add(Crate(P(w - 0.35f, 0.13f + lvl * 0.27f, v), crateWood, crateWood, "StockCrate", out var lr));
                        _closetCrateLabels.Add(lr);
                    }

            // In-transit staging: pale crates stacked inside, right of the
            // doorway — an order on its way is visible, and visibly not yet
            // on the shelf. Count = WarehouseState.IncomingCrates.
            var pale = new Color(0.86f, 0.74f, 0.55f);
            var transitBand = new Color(0.45f, 0.55f, 0.7f);
            for (int i = 0; i < 4; i++)
            {
                float u = 2.36f + (i % 2) * 0.38f;
                float y = 0.13f + (i / 2) * 0.27f;
                _closetIncoming.Add(Crate(P(u, y, d - 0.45f), pale, transitBand, "IncomingCrate", out _));
            }

            RefreshClosetGoods();
        }

        /// <summary>RB-2.8.1: make the closet shelf agree with the warehouse.
        /// Cheap enough for every frame — it only touches GameObjects when
        /// the ready/incoming totals (or level) actually changed, which is
        /// exactly when goods arrived, were picked up, or were stocked away.
        /// Crate label bands are coloured by the ready products in proportion
        /// to their share, so the shelf shows what is really in stock.</summary>
        void RefreshClosetGoods()
        {
            if (_sim == null || _closetCrates.Count == 0) return;
            if (_closetCrates[0] == null) { _closetCrates.Clear(); _closetCrateLabels.Clear(); _closetIncoming.Clear(); return; }
            var wh = _sim.Warehouse;
            int key = wh.Level * 1000000 + wh.ReadyUnits * 1000 + Mathf.Min(999, wh.IncomingUnits);
            if (key == _closetShownKey) return;
            _closetShownKey = key;
            int want = wh.VisibleCrateCount;
            for (int i = 0; i < _closetCrates.Count; i++)
                if (_closetCrates[i] != null) _closetCrates[i].SetActive(i < want);
            int wantIn = wh.IncomingCrateCount;
            for (int i = 0; i < _closetIncoming.Count; i++)
                if (_closetIncoming[i] != null) _closetIncoming[i].SetActive(i < wantIn);
            if (want == 0) return;
            var breakdown = wh.ReadyBreakdown();
            if (breakdown.Count == 0) return;
            int total = wh.ReadyUnits;
            for (int i = 0; i < want && i < _closetCrateLabels.Count; i++)
            {
                // This crate's slice of the ready stock picks its product.
                double threshold = (i + 0.5) * total / want;
                string productId = breakdown[breakdown.Count - 1].productId;
                double acc = 0;
                foreach (var (id, units) in breakdown)
                {
                    acc += units;
                    if (threshold <= acc) { productId = id; break; }
                }
                var product = _sim.E.products.Find(p => p.id == productId);
                if (product != null && _closetCrateLabels[i] != null)
                    _closetCrateLabels[i].material.color = Hex(product.colorHex, Color.white);
            }
        }

        // ------------------------------------------------------------------ exterior
        // Baron Engine — Exterior module (view half): the player's own storefront, parking
        // lot and upgradeable sign, on the street side of the store (z beyond the front
        // edge). Cars are primitive-built (the GLB inventory has no vehicle models — none
        // were faked from another category) and tint-varied like shoppers. Arrival theatrics:
        // a customer spawn drives a car into a free bay (ExteriorLot allocates; full lot =
        // walk-in from the sidewalk); a departure drives it away after a short delay.
        Transform _exterior;
        float _flatSignY = -1f; // Prototype 2.0: centre height of the storefront sprite's drawn sign board
        Transform _frontGroup; // facade + cornice + sign: shown only in the Front (exterior) view
        /// <summary>The storefront wall and sign are for looking AT the store from the lot.
        /// From the interior camera they are a maroon slab across the lower frame (proof
        /// f01/f06), so they exist only while the exterior view is active. The lot itself
        /// (asphalt, bays, cars) is ground-level and stays: it never occludes the store
        /// and gives the zoomed-out frame its street context.</summary>
        /// <summary>Legacy hard toggle, kept for callers/tests: RB-2.8.2 the
        /// cutaway fade (TickFrontWall) owns visibility frame to frame; this
        /// only snaps the group for an immediate caller.</summary>
        public void SetFrontVisible(bool show) { if (_frontGroup != null) _frontGroup.gameObject.SetActive(show); }
        ExteriorLot _lot = new ExteriorLot(ExteriorHooks.BaseBays); // capacity re-synced to ParkingBayCount in BuildExterior
        readonly System.Collections.Generic.Dictionary<Customer, (GameObject car, int bay, float t, int state)> _cars = new System.Collections.Generic.Dictionary<Customer, (GameObject, int, float, int)>();
        static readonly Color[] CarTints =
        {
            new Color(0.62f, 0.1f, 0.16f), new Color(0.16f, 0.3f, 0.62f), new Color(0.9f, 0.85f, 0.78f),
            new Color(0.2f, 0.2f, 0.22f), new Color(0.85f, 0.62f, 0.16f), new Color(0.24f, 0.5f, 0.34f),
        };

        void BuildExterior(float frontZ, Vec2 door)
        {
            if (_sim == null || _dressing == null) return;
            _exterior = new GameObject("Exterior").transform;
            _exterior.SetParent(_dressing, false);
            // RB-2.8.2 Phase 2: the exterior follows the footprint rect —
            // lot, sidewalk, facade and sign widen with owned parcels; the
            // street line (frontZ) never moves.
            var rect = _sim.Footprint;
            float centreX = rect.CentreX;
            float lotZ0 = frontZ + 0.4f, lotZ1 = frontZ + 9.2f, lotCz = (lotZ0 + lotZ1) / 2f;
            float width = rect.Width + 8f;
            var asphalt = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX, -0.04f, lotCz), new Vector3(width, 0.08f, lotZ1 - lotZ0), new Color(0.23f, 0.24f, 0.27f), "Asphalt");
            Destroy(asphalt.GetComponent<Collider>());
            if (art != null && art.vpAsphaltTex != null) asphalt.GetComponent<Renderer>().material = VpMat("asphalt", art.vpAsphaltTex, new Color(0.75f, 0.75f, 0.78f), new Vector2(width / 4f, (lotZ1 - lotZ0) / 4f));
            var kerb = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX, 0.03f, lotZ0 - 0.25f), new Vector3(width, 0.1f, 0.5f), new Color(0.62f, 0.58f, 0.52f), "Kerb");
            Destroy(kerb.GetComponent<Collider>());
            // Prototype 2.2 + RB-2.8.3 — sunlit full-horizon lawn & Baron Deco town
            // surroundings: lawn spans far behind backZ and beyond the street so no
            // dark camera void ever appears at any zoom or expansion size.
            {
                float minZ = Mathf.Min(rect.MinZ, -10.5f) - 52f;
                float maxZ = lotZ1 + 46f;
                float gw = width + 96f, gd = maxZ - minZ, gcz = (minZ + maxZ) * 0.5f;
                var grass = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX, -0.10f, gcz), new Vector3(gw, 0.06f, gd), new Color(0.46f, 0.64f, 0.36f), "Lawn");
                Destroy(grass.GetComponent<Collider>());
                if (art != null && art.p22GrassTex != null)
                    grass.GetComponent<Renderer>().material = VpMat("grass22", art.p22GrassTex, new Color(0.92f, 0.98f, 0.88f), new Vector2(gw / 6f, gd / 6f));
                BuildNeighborhoodBackdrop(rect, frontZ, lotZ1);
            }
            if (art != null && art.p22SidewalkTex != null)
            {
                var pave = VpMat("pave22", art.p22SidewalkTex, new Color(0.98f, 0.96f, 0.92f), new Vector2(width / 3.2f, 1f));
                var apron = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX, 0.005f, lotZ0 - 0.62f), new Vector3(width, 0.05f, 1.75f), Color.white, "Pavement");
                Destroy(apron.GetComponent<Collider>());
                apron.GetComponent<Renderer>().material = pave;
                foreach (float sx in new[] { -1f, 1f })
                {
                    var side = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX + sx * (width / 2f - 0.85f), 0.005f, lotCz), new Vector3(1.7f, 0.05f, lotZ1 - lotZ0), Color.white, "PavementSide");
                    Destroy(side.GetComponent<Collider>());
                    side.GetComponent<Renderer>().material = VpMat("pave22s", art.p22SidewalkTex, new Color(0.98f, 0.96f, 0.92f), new Vector2(1f, (lotZ1 - lotZ0) / 3.2f));
                }
            }
            // Painted bays along the lot's far edge. Count reads the Phase 3
            // hook (ParkingBayCount: 6 base, tiered later); each bay gets
            // lines, a wheel stop and a gold head disc so the count reads
            // at gameplay camera.
            int bayCount = _sim.ParkingBayCount;
            if (_lot.Capacity != bayCount && _cars.Count == 0) _lot = new ExteriorLot(bayCount);
            for (int i = 0; i < bayCount; i++)
            {
                float bx = BayX(i);
                foreach (float off in new[] { -1.05f, 1.05f })
                {
                    var line = Prim(PrimitiveType.Cube, _exterior, new Vector3(bx + off, 0.012f, lotZ1 - 2.2f), new Vector3(0.09f, 0.024f, 4.2f), new Color(0.92f, 0.9f, 0.84f), "BayLine");
                    Destroy(line.GetComponent<Collider>());
                }
                var stop = Prim(PrimitiveType.Cube, _exterior, new Vector3(bx, 0.09f, lotZ1 - 0.55f), new Vector3(1.5f, 0.18f, 0.22f), new Color(0.62f, 0.58f, 0.52f), "BayStop");
                Destroy(stop.GetComponent<Collider>());
                var disc = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(bx, 0.02f, lotZ1 - 4.55f), new Vector3(0.4f, 0.04f, 0.4f), new Color(0.92f, 0.9f, 0.84f), "BayDisc");
                Destroy(disc.GetComponent<Collider>());
            }
            // Phase 3 parking tiers, visibly: 1 Paved & Painted (fresh dark
            // surfacing, gold wheel stops, cream driving lane), 2 Lit &
            // Landscaped (lot lamp posts + planter hedges between bays),
            // 3 Grand Baron Lot (Deco paving diamonds, crest medallions,
            // gold-trim lamps, topiary cones).
            {
                int pTier = _sim.Sandbox.ParkingTier;
                if (pTier >= 1)
                {
                    var surf = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX, -0.015f, lotCz),
                        new Vector3(width - 1.2f, 0.05f, lotZ1 - lotZ0 - 0.6f), new Color(0.17f, 0.18f, 0.21f), "LotSurfacing");
                    Destroy(surf.GetComponent<Collider>());
                    var laneStripe = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX, 0.018f, frontZ + 4.9f),
                        new Vector3(width - 2.4f, 0.03f, 0.22f), new Color(0.93f, 0.88f, 0.78f), "LotLaneStripe");
                    Destroy(laneStripe.GetComponent<Collider>());
                    for (int i = 0; i < bayCount; i++)
                    {
                        var gstop = Prim(PrimitiveType.Cube, _exterior, new Vector3(BayX(i), 0.10f, lotZ1 - 0.55f),
                            new Vector3(1.5f, 0.20f, 0.24f), GoldMat, "GoldBayStop");
                        Destroy(gstop.GetComponent<Collider>());
                    }
                }
                if (pTier >= 2)
                {
                    for (int i = 0; i <= bayCount; i += 3)
                    {
                        float lx = centreX + (i - bayCount / 2f) * 2.5f;
                        var post = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(lx, 1.5f, lotZ1 - 4.9f),
                            new Vector3(0.12f, 3.0f, 0.12f), MaroonMat, "LotLampPost");
                        Destroy(post.GetComponent<Collider>());
                        var globe = Prim(PrimitiveType.Sphere, _exterior, new Vector3(lx, 3.18f, lotZ1 - 4.9f),
                            Vector3.one * 0.38f, new Color(1f, 0.88f, 0.58f), "LotLampGlobe");
                        globe.GetComponent<Renderer>().material = LowPoly.LowPolyPalette.EmissiveMat(
                            new Color(1f, 0.90f, 0.66f), new Color(0.85f, 0.62f, 0.32f));
                        Destroy(globe.GetComponent<Collider>());
                        var cap = Prim(PrimitiveType.Sphere, _exterior, new Vector3(lx, 3.44f, lotZ1 - 4.9f),
                            new Vector3(0.52f, 0.24f, 0.52f), GoldMat, "LotLampCap");
                        Destroy(cap.GetComponent<Collider>());
                    }
                    foreach (float sx in new[] { -1f, 1f })
                    {
                        var planter = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX + sx * (width / 2f - 1.6f), 0.28f, lotCz),
                            new Vector3(0.8f, 0.56f, lotZ1 - lotZ0 - 2.2f), MaroonMat, "LotPlanter");
                        Destroy(planter.GetComponent<Collider>());
                        var hedge = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX + sx * (width / 2f - 1.6f), 0.78f, lotCz),
                            new Vector3(0.66f, 0.5f, lotZ1 - lotZ0 - 2.5f), new Color(0.16f, 0.42f, 0.24f), "LotHedge");
                        Destroy(hedge.GetComponent<Collider>());
                    }
                }
                if (pTier >= 3)
                {
                    // RB-2.8.3: flush antique-brass Deco paving inlays (refined scale
                    // and seated cleanly in the asphalt instead of oversized floating blocks).
                    var brassInlay = new Color(0.66f, 0.53f, 0.30f);
                    for (int i = 0; i < bayCount; i++)
                    {
                        var diamond = Prim(PrimitiveType.Cube, _exterior, new Vector3(BayX(i), 0.011f, frontZ + 4.05f),
                            new Vector3(0.34f, 0.016f, 0.34f), brassInlay, "LotDecoDiamond");
                        diamond.transform.localRotation = Quaternion.Euler(0, 45, 0);
                        Destroy(diamond.GetComponent<Collider>());
                        var medallion = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(BayX(i), 0.012f, lotZ1 - 4.55f),
                            new Vector3(0.32f, 0.02f, 0.32f), brassInlay, "LotCrestMedallion");
                        Destroy(medallion.GetComponent<Collider>());
                    }
                    foreach (float sx in new[] { -1f, 1f })
                        foreach (float zz in new[] { frontZ + 1.6f, lotZ1 - 1.2f })
                        {
                            var pot = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(centreX + sx * (width / 2f - 2.6f), 0.3f, zz),
                                new Vector3(0.62f, 0.3f, 0.62f), MaroonMat, "TopiaryPot");
                            Destroy(pot.GetComponent<Collider>());
                            var cone = Prim(PrimitiveType.Sphere, _exterior, new Vector3(centreX + sx * (width / 2f - 2.6f), 1.05f, zz),
                                new Vector3(0.62f, 1.05f, 0.62f), new Color(0.14f, 0.40f, 0.22f), "Topiary");
                            Destroy(cone.GetComponent<Collider>());
                            var ball = Prim(PrimitiveType.Sphere, _exterior, new Vector3(centreX + sx * (width / 2f - 2.6f), 1.68f, zz),
                                Vector3.one * 0.20f, GoldMat, "TopiaryBall");
                            Destroy(ball.GetComponent<Collider>());
                        }
                }
            }
            // Street edge beyond the lot: road band, centre dashes, far kerb
            // and a crosswalk on the door line, so the lot reads as fronting
            // a real street (cars arrive from it — see ExteriorFrame).
            {
                var road = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX, -0.05f, lotZ1 + 2.6f), new Vector3(width + 34f, 0.07f, 5.2f), new Color(0.16f, 0.17f, 0.20f), "Street");
                Destroy(road.GetComponent<Collider>());
                for (float x = centreX - width / 2f - 14f; x <= centreX + width / 2f + 14f; x += 3.2f)
                {
                    var dash = Prim(PrimitiveType.Cube, _exterior, new Vector3(x, 0.0f, lotZ1 + 2.6f), new Vector3(1.6f, 0.03f, 0.18f), new Color(0.95f, 0.85f, 0.45f), "StreetDash");
                    Destroy(dash.GetComponent<Collider>());
                }
                var farKerb = Prim(PrimitiveType.Cube, _exterior, new Vector3(centreX, 0.03f, lotZ1 + 5.35f), new Vector3(width + 34f, 0.1f, 0.5f), new Color(0.62f, 0.58f, 0.52f), "StreetKerb");
                Destroy(farKerb.GetComponent<Collider>());
                for (int i = 0; i < 5; i++)
                {
                    var stripe = Prim(PrimitiveType.Cube, _exterior, new Vector3(door.x - 1.6f + i * 0.8f, 0.005f, lotZ1 + 0.55f), new Vector3(0.45f, 0.03f, 1.1f), new Color(0.92f, 0.9f, 0.84f), "Crosswalk");
                    Destroy(stripe.GetComponent<Collider>());
                }
            }
            // Delivery access on the west (closet) side: concrete lane along
            // the west wall, a delivery door with gold lintel near the back
            // (level with the warehouse closet inside), crates and a ramp —
            // stock visibly arrives here, not through the shopfront.
            {
                float laneX = rect.MinX - 1.35f;
                var lane = Prim(PrimitiveType.Cube, _exterior, new Vector3(laneX, -0.02f, rect.CentreZ), new Vector3(2.7f, 0.07f, rect.Depth + 2.4f), new Color(0.55f, 0.53f, 0.50f), "DeliveryLane");
                Destroy(lane.GetComponent<Collider>());
                float doorZ = rect.MinZ + 1.6f;
                var dDoor = Prim(PrimitiveType.Cube, _exterior, new Vector3(rect.MinX - 0.1f, 1.05f, doorZ), new Vector3(0.14f, 2.1f, 1.5f), new Color(0.35f, 0.07f, 0.13f), "DeliveryDoor");
                Destroy(dDoor.GetComponent<Collider>());
                var dLintel = Prim(PrimitiveType.Cube, _exterior, new Vector3(rect.MinX - 0.12f, 2.2f, doorZ), new Vector3(0.18f, 0.18f, 1.8f), GoldMat, "DeliveryLintel");
                Destroy(dLintel.GetComponent<Collider>());
                var ramp = Prim(PrimitiveType.Cube, _exterior, new Vector3(rect.MinX - 0.75f, 0.05f, doorZ), new Vector3(1.3f, 0.1f, 1.7f), new Color(0.62f, 0.58f, 0.52f), "DeliveryRamp");
                ramp.transform.localRotation = Quaternion.Euler(0, 0, 5f);
                Destroy(ramp.GetComponent<Collider>());
                for (int i = 0; i < 3; i++)
                {
                    var crate = Prim(PrimitiveType.Cube, _exterior, new Vector3(laneX - 0.5f, 0.3f + (i == 2 ? 0.6f : 0f), doorZ + 1.5f + (i % 2) * 0.75f), Vector3.one * 0.6f, new Color(0.71f, 0.53f, 0.31f), "DeliveryCrate");
                    crate.transform.localRotation = Quaternion.Euler(0, i * 14f, 0);
                    Destroy(crate.GetComponent<Collider>());
                }
                var signGo = FixedBoardText(_exterior, new Vector3(rect.MinX - 0.22f, 2.55f, doorZ), "DELIVERIES", 0.045f, GoldMat);
                signGo.transform.localRotation = Quaternion.Euler(0, -90, 0); // face the lane (west)
            }
            // Exterior lamp posts on the Phase 4 anchor line (sidewalk):
            // burgundy post, gold collar, warm globe. The lighting system
            // will drive these; today they are the street's fixed lamps.
            foreach (var anchor in ExpansionSections.ExteriorLampAnchors(rect))
            {
                // Phase 4: Deco lamp post — stepped plinth, burgundy post,
                // gold collars, warm emissive globe, crown cap. The
                // purchasable Baron Lamp Post upgrade crowns it further
                // (StoreViewLighting.BuildStreetLampUpgrade).
                var plinth = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(anchor.x, 0.14f, frontZ + 1.1f), new Vector3(0.44f, 0.28f, 0.44f), new Color(0.35f, 0.07f, 0.13f), "LampPlinth");
                Destroy(plinth.GetComponent<Collider>());
                var plinthTrim = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(anchor.x, 0.30f, frontZ + 1.1f), new Vector3(0.34f, 0.07f, 0.34f), GoldMat, "LampPlinthTrim");
                Destroy(plinthTrim.GetComponent<Collider>());
                var post = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(anchor.x, 1.45f, frontZ + 1.1f), new Vector3(0.13f, 2.3f, 0.13f), new Color(0.35f, 0.07f, 0.13f), "LampPost");
                Destroy(post.GetComponent<Collider>());
                var collarLow = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(anchor.x, 0.85f, frontZ + 1.1f), new Vector3(0.22f, 0.10f, 0.22f), GoldMat, "LampCollarLow");
                Destroy(collarLow.GetComponent<Collider>());
                var collar = Prim(PrimitiveType.Cylinder, _exterior, new Vector3(anchor.x, 2.62f, frontZ + 1.1f), new Vector3(0.24f, 0.12f, 0.24f), GoldMat, "LampCollar");
                Destroy(collar.GetComponent<Collider>());
                var globe = Prim(PrimitiveType.Sphere, _exterior, new Vector3(anchor.x, 2.88f, frontZ + 1.1f), Vector3.one * 0.36f, new Color(1f, 0.88f, 0.58f), "LampGlobe");
                globe.GetComponent<Renderer>().material = LowPoly.LowPolyPalette.EmissiveMat(
                    new Color(1f, 0.90f, 0.66f), new Color(0.85f, 0.62f, 0.32f));
                Destroy(globe.GetComponent<Collider>());
                var cap = Prim(PrimitiveType.Sphere, _exterior, new Vector3(anchor.x, 3.12f, frontZ + 1.1f), new Vector3(0.46f, 0.22f, 0.46f), GoldMat, "LampCap");
                Destroy(cap.GetComponent<Collider>());
                var finial = Prim(PrimitiveType.Sphere, _exterior, new Vector3(anchor.x, 3.28f, frontZ + 1.1f), Vector3.one * 0.11f, GoldMat, "LampFinial");
                Destroy(finial.GetComponent<Collider>());
            }
            // Facade: maroon front with a gold cornice and an entrance gap at
            // the door. Facade + sign live in _frontGroup; RB-2.8.2 fades
            // the group by camera zoom (front-wall cutaway) instead of the
            // old exterior-view-only hard toggle.
            _frontGroup = new GameObject("FrontGroup").transform;
            _frontGroup.SetParent(_exterior, false);
            float fw = rect.Width;
            _flatSignY = -1f;
            if (!UseLowPoly && art != null && art.flat2D && art.p2Storefront != null)
            {
                // Prototype 2.0: the drawn storefront (maroon facade, striped awning, blank
                // gold-framed sign board) replaces the primitive facade segments. Sized to
                // read as one grand shopfront centred on the door; the lot keeps its width.
                // RB-2.8 (#4): under the low-poly view the facade is real geometry
                // (the else branch) and the sign is the player's Sandbox sign.
                float sw = Mathf.Min(fw * 0.66f, 7.2f);
                float sh = sw * 754f / 900f;
                Quad(_frontGroup, new Vector3(door.x, sh / 2f, frontZ + 0.12f), new Vector2(sw, sh),
                    VpMat("sign_storefront", art.p2Storefront.texture, Color.white, Vector2.one), "Storefront");
                _flatSignY = sh * 0.775f; // the drawn board's centre, measured on the art
            }
            else
            {
                // Segments span the rect edges to the entrance gap.
                foreach (var (x0, x1) in new[] { (rect.MinX, door.x - 1.6f), (door.x + 1.6f, rect.MaxX) })
                {
                    float segW = x1 - x0;
                    if (segW <= 0.5f) continue;
                    var wallSeg = Prim(PrimitiveType.Cube, _frontGroup, new Vector3((x0 + x1) / 2f, 1.6f, frontZ + 0.12f), new Vector3(segW, 3.2f, 0.24f), MaroonMat, "Facade");
                    Destroy(wallSeg.GetComponent<Collider>());
                }
                var cornice = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(centreX, 3.28f, frontZ + 0.12f), new Vector3(fw, 0.16f, 0.3f), GoldMat, "Cornice");
                Destroy(cornice.GetComponent<Collider>());
                BuildFacadeDetail282(rect, frontZ, door);
            }
            BuildSign(frontZ, door);
            PrepareFrontFade(); // RB-2.8.2 cutaway: cloned transparent mats + base colours
            BuildSectionPads(); // gold purchase pads at the store edge
            // Prototype 2.2 — street furniture, tier-scaled: planter hedges flank the
            // shopfront from the start, lamps join at tier 2, and the street gains a
            // neighbour across the road at tier 2 (both sides at tier 4).
            if (art != null)
            {
                int tierNow = _sim.Tier;
                if (art.p22Hedge != null)
                    foreach (float sx in new[] { -1f, 1f })
                        StandSprite(_exterior, art.p22Hedge, new Vector3(door.x + sx * (Mathf.Min(fw * 0.33f, 3.6f) + 0.9f), 0f, frontZ + 0.62f), 0.62f, "Hedge", false);
                // (Sprite lamps retired in Phase 2: geometry lamp posts on
                // the anchor line above replace them — sized, fixed, Deco.)
                if (tierNow >= 2 && art.p22Neighbour != null)
                {
                    StandSprite(_exterior, art.p22Neighbour, new Vector3(centreX - (width / 2f + 5.4f), 0f, lotZ1 + 7.6f), 5.6f, "NeighbourL", true);
                    if (tierNow >= 4)
                        StandSprite(_exterior, art.p22Neighbour, new Vector3(centreX + width / 2f + 5.4f, 0f, lotZ1 + 7.6f), 5.6f, "NeighbourR", true);
                }
            }
        }

        /// <summary>RB-2.8.3 — Baron Deco sunlit neighborhood surroundings:
        /// frames the store in a charming Gilded Toybox town block (back garden
        /// boulevard, stylized shade trees, manicured hedges, and neighboring
        /// Art Deco boutique buildings) placed safely outside the maximum
        /// expansion footprint so zoomed-out views never see empty void.</summary>
        void BuildNeighborhoodBackdrop(FootprintRect rect, float frontZ, float lotZ1)
        {
            var nb = new GameObject("NeighborhoodBackdrop").transform;
            nb.SetParent(_exterior, false);

            // Safe bounds outside ALL 5 purchasable expansion parcels.
            float minX = Mathf.Min(rect.MinX, -9.5f);
            float maxX = Mathf.Max(rect.MaxX, 15.5f);
            float minZ = Mathf.Min(rect.MinZ, -10.5f);
            float spanW = (maxX - minX) + 30f;
            float midX = (minX + maxX) * 0.5f;

            var creamStone = LowPoly.LowPolyPalette.Mat(new Color(0.92f, 0.88f, 0.79f));
            var pathPave = LowPoly.LowPolyPalette.Mat(new Color(0.84f, 0.80f, 0.72f));
            var gold = LowPoly.LowPolyPalette.GoldMat;
            var burgundy = LowPoly.LowPolyPalette.Mat(LowPoly.LowPolyPalette.BurgundyShadow);
            var hedgeMat = LowPoly.LowPolyPalette.Mat(new Color(0.20f, 0.48f, 0.25f));
            var hedgeTop = LowPoly.LowPolyPalette.Mat(new Color(0.28f, 0.56f, 0.30f));
            var trunkMat = LowPoly.LowPolyPalette.Mat(new Color(0.42f, 0.27f, 0.16f));
            var foliageA = LowPoly.LowPolyPalette.Mat(new Color(0.24f, 0.54f, 0.28f));
            var foliageB = LowPoly.LowPolyPalette.Mat(new Color(0.32f, 0.62f, 0.31f));
            var foliageC = LowPoly.LowPolyPalette.Mat(new Color(0.18f, 0.45f, 0.24f));
            var windowGlow = LowPoly.LowPolyPalette.EmissiveMat(
                new Color(0.98f, 0.89f, 0.68f), new Color(0.32f, 0.24f, 0.12f));
            var slateRoofCol = new Color(0.28f, 0.31f, 0.36f);

            void Tree(float x, float z, float scale, int seed)
            {
                var tr = new GameObject("TownTree").transform;
                tr.SetParent(nb, false);
                tr.localPosition = new Vector3(x, 0f, z);
                BlobShadow(tr, new Vector3(0f, 0.015f, 0f), 2.3f * scale, 2.3f * scale);
                LowPoly.LowPolyKit.CylPart(tr, "Trunk", trunkMat,
                    new Vector3(0f, 0.95f * scale, 0f), 0.14f * scale, 0.24f * scale, 1.9f * scale, 8);
                LowPoly.LowPolyKit.EllipsoidPart(tr, "CrownA", (seed % 2 == 0) ? foliageA : foliageB,
                    new Vector3(0f, 2.35f * scale, 0f), new Vector3(1.55f, 1.25f, 1.50f) * scale);
                LowPoly.LowPolyKit.EllipsoidPart(tr, "CrownB", (seed % 2 == 0) ? foliageB : foliageA,
                    new Vector3(0.48f * scale, 2.65f * scale, 0.25f * scale), new Vector3(1.05f, 0.95f, 1.05f) * scale);
                LowPoly.LowPolyKit.EllipsoidPart(tr, "CrownC", foliageC,
                    new Vector3(-0.50f * scale, 2.18f * scale, -0.22f * scale), new Vector3(1.10f, 0.88f, 1.08f) * scale);
            }

            void TownShop(float x, float z, float bw, float bh, float bd, Color wallCol, Color roofCol, Color awningCol)
            {
                var b = new GameObject("TownBuilding").transform;
                b.SetParent(nb, false);
                b.localPosition = new Vector3(x, 0f, z);
                var wallMat = LowPoly.LowPolyPalette.Mat(wallCol);
                var roofMat = LowPoly.LowPolyPalette.Mat(roofCol);
                var awnMat = LowPoly.LowPolyPalette.Mat(awningCol);
                BlobShadow(b, new Vector3(0f, 0.015f, 0f), bw + 1.2f, bd + 1.2f);
                LowPoly.LowPolyKit.BoxPart(b, "Plinth", creamStone, new Vector3(0f, 0.22f, 0f), new Vector3(bw + 0.24f, 0.44f, bd + 0.24f));
                LowPoly.LowPolyKit.BoxPart(b, "Body", wallMat, new Vector3(0f, bh * 0.5f + 0.22f, 0f), new Vector3(bw, bh, bd));
                LowPoly.LowPolyKit.BoxPart(b, "Cornice", creamStone, new Vector3(0f, bh + 0.28f, 0f), new Vector3(bw + 0.36f, 0.24f, bd + 0.36f));
                LowPoly.LowPolyKit.BoxPart(b, "GoldBand", gold, new Vector3(0f, bh + 0.10f, 0f), new Vector3(bw + 0.12f, 0.12f, bd + 0.12f));
                LowPoly.LowPolyKit.BoxPart(b, "RoofBase", roofMat, new Vector3(0f, bh + 0.72f, 0f), new Vector3(bw - 0.5f, 0.72f, bd - 0.5f));
                LowPoly.LowPolyKit.BoxPart(b, "RoofCap", gold, new Vector3(0f, bh + 1.12f, 0f), new Vector3(bw - 1.1f, 0.12f, bd - 1.1f));
                int cols = Mathf.Max(2, Mathf.FloorToInt(bw / 2.2f));
                for (int i = 0; i < cols; i++)
                {
                    float wx = (i - (cols - 1) * 0.5f) * (bw / (cols + 0.4f));
                    LowPoly.LowPolyKit.BoxPart(b, "WinFrame", creamStone, new Vector3(wx, bh * 0.62f, bd * 0.5f + 0.04f), new Vector3(1.12f, 1.35f, 0.10f));
                    LowPoly.LowPolyKit.BoxPart(b, "WinPane", windowGlow, new Vector3(wx, bh * 0.62f, bd * 0.5f + 0.08f), new Vector3(0.92f, 1.12f, 0.06f));
                }
                LowPoly.LowPolyKit.BoxPart(b, "Awning", awnMat, new Vector3(0f, 2.25f, bd * 0.5f + 0.55f), new Vector3(bw * 0.82f, 0.28f, 1.15f), new Vector3(18f, 0f, 0f));
            }

            // 1. Back sunlit garden promenade & manicured Baron hedge border.
            float promZ = minZ - 3.6f;
            LowPoly.LowPolyKit.BoxPart(nb, "BackPromenade", pathPave,
                new Vector3(midX, -0.045f, promZ), new Vector3(spanW, 0.06f, 3.6f));
            LowPoly.LowPolyKit.BoxPart(nb, "BackKerb", creamStone,
                new Vector3(midX, 0.02f, minZ - 1.85f), new Vector3(spanW, 0.12f, 0.34f));
            LowPoly.LowPolyKit.BoxPart(nb, "BackHedge", hedgeMat,
                new Vector3(midX, 0.42f, minZ - 5.65f), new Vector3(spanW - 4f, 0.84f, 0.85f));
            LowPoly.LowPolyKit.BoxPart(nb, "BackHedgeTop", hedgeTop,
                new Vector3(midX, 0.86f, minZ - 5.65f), new Vector3(spanW - 4.4f, 0.16f, 0.72f));

            // 2. Charming sunlit Art Deco neighboring town buildings behind the promenade.
            Color[] walls =
            {
                new Color(0.95f, 0.89f, 0.78f),
                new Color(0.89f, 0.77f, 0.62f),
                new Color(0.84f, 0.88f, 0.80f),
                new Color(0.93f, 0.82f, 0.74f),
                new Color(0.94f, 0.90f, 0.80f),
            };
            Color[] awnings =
            {
                LowPoly.LowPolyPalette.Candy,
                LowPoly.LowPolyPalette.Teal,
                LowPoly.LowPolyPalette.BurgundyShadow,
                LowPoly.LowPolyPalette.GoldDark,
                LowPoly.LowPolyPalette.Candy,
            };
            float[] bWidths = { 7.6f, 6.4f, 8.2f, 6.8f, 7.6f };
            float[] bHeights = { 4.6f, 5.4f, 4.9f, 5.6f, 4.5f };
            float bx = midX - 18.0f;
            for (int i = 0; i < bWidths.Length; i++)
            {
                TownShop(bx + bWidths[i] * 0.5f, minZ - 11.2f, bWidths[i], bHeights[i], 5.6f,
                    walls[i], (i % 2 == 0) ? LowPoly.LowPolyPalette.BurgundyShadow : slateRoofCol, awnings[i]);
                bx += bWidths[i] + 1.8f;
            }

            // 3. Flanking west & east town trees & back-promenade tree line.
            float westTreeX = minX - 4.8f;
            float eastTreeX = maxX + 4.4f;
            for (int i = 0; i < 6; i++)
            {
                float tz = minZ - 4.2f + i * 4.5f;
                Tree(westTreeX - (i % 2) * 1.4f, tz, 0.92f + (i % 3) * 0.14f, i);
                Tree(eastTreeX + (i % 2) * 1.4f, tz, 0.95f + ((i + 1) % 3) * 0.13f, i + 3);
            }
            for (int i = 0; i < 7; i++)
            {
                float tx = midX - 16.5f + i * 5.6f;
                Tree(tx, minZ - 6.8f - (i % 2) * 0.9f, 1.0f + (i % 3) * 0.12f, i + 7);
            }
            for (int i = 0; i < 6; i++)
            {
                float tx = midX - 14.0f + i * 5.6f;
                Tree(tx, lotZ1 + 7.4f, 0.96f + (i % 2) * 0.14f, i + 13);
            }
            for (int i = 0; i < 7; i++)
            {
                float px = midX - 15.0f + i * 5.0f;
                LowPoly.LowPolyKit.CylPart(nb, "BackPost", burgundy, new Vector3(px, 0.52f, minZ - 5.1f), 0.11f, 0.13f, 1.04f, 8);
                LowPoly.LowPolyKit.EllipsoidPart(nb, "BackPostCap", gold, new Vector3(px, 1.08f, minZ - 5.1f), new Vector3(0.16f, 0.16f, 0.16f));
            }
        }

        /// <summary>Prototype 2.2 — a ground-standing sprite (bottom-centre pivot),
        /// scaled to a target height in metres. Across-street pieces face the store.</summary>
        static void StandSprite(Transform parent, Sprite sprite, Vector3 pos, float targetH, string name, bool faceStore)
        {
            if (sprite == null) return;
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            if (faceStore) go.transform.localRotation = Quaternion.Euler(0, 180, 0);
            var sr = go.AddComponent<SpriteRenderer>();
            sr.sprite = sprite;
            float nativeH = sprite.rect.height / 100f;
            if (nativeH > 0.01f) go.transform.localScale = Vector3.one * (targetH / nativeH);
        }

        float BayX(int bay)
        {
            int n = _sim != null ? _sim.ParkingBayCount : ExteriorHooks.BaseBays;
            float cx = _sim != null ? _sim.Footprint.CentreX : 0f;
            return cx + (bay - (n - 1) / 2f) * 2.5f;
        }
        void BuildSign(float frontZ, Vec2 door)
        {
            // RB-2.8: under the low-poly view the sign is the player's own
            // Sandbox sign (StoreViewSign28.cs) — style, size, colour, name.
            if (UseLowPoly) { BuildSign28(frontZ, door); return; }
            int tier = _sim.SignTierNow; // Phase 3 hook: explicit tier or Marketing-auto
            if (art != null && art.flat2D && art.p2Storefront != null && _flatSignY > 0f)
            {
                // Prototype 2.0: the name is lettered in real font text over the board the
                // storefront art already draws. Sign tiers stay visible upgrades: crests
                // flank the board at tier 2, a bulb row crowns it at tier 3, and the
                // lettering itself grows a step per tier.
                float fy = _flatSignY;
                if (tier >= 2 && art.vpCrest != null)
                    foreach (float sx in new[] { -1f, 1f })
                        Quad(_frontGroup, new Vector3(door.x + sx * 2.5f, fy, frontZ + 0.42f), new Vector2(0.62f, 0.62f), VpMat("sign_crest", art.vpCrest.texture, Color.white, Vector2.one), "SignCrest");
                if (tier >= 3)
                    for (int i = 0; i < 7; i++)
                    {
                        var bulb = Prim(PrimitiveType.Sphere, _frontGroup, new Vector3(door.x - 2.2f + i * 0.73f, fy + 0.68f, frontZ + 0.32f), Vector3.one * 0.12f, new Color(1f, 0.85f, 0.45f),  "MarqueeBulb");
                        bulb.GetComponent<Renderer>().material = LowPoly.LowPolyPalette.EmissiveMat(
                            new Color(1f, 0.88f, 0.55f), new Color(1.25f, 0.92f, 0.42f));
                        Destroy(bulb.GetComponent<Collider>());
                    }
                var flatName = new GameObject("SignName");
                flatName.transform.SetParent(_frontGroup, false);
                flatName.transform.localPosition = new Vector3(door.x, fy, frontZ + 0.42f);
                flatName.transform.localRotation = Quaternion.Euler(0, 180, 0);
                var ftm = flatName.AddComponent<TextMesh>();
                ftm.text = (string.IsNullOrEmpty(_sim.StoreName) ? "The Baron's Market" : _sim.StoreName).ToUpperInvariant();
                ftm.font = art != null ? art.displayFont : null;
                ftm.fontSize = 64; ftm.characterSize = 0.05f + tier * 0.006f;
                ftm.anchor = TextAnchor.MiddleCenter; ftm.alignment = TextAlignment.Center;
                ftm.color = MaroonMat; // maroon on the art's cream board, every tier
                if (art != null && art.displayFont != null) flatName.GetComponent<MeshRenderer>().material = art.displayFont.material;
                return;
            }
            float y = 3.85f;
            var boardColor = tier == 0 ? new Color(0.93f, 0.88f, 0.78f) : MaroonMat;
            var board = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(door.x, y, frontZ + 0.3f), new Vector3(tier >= 3 ? 6.4f : 5.2f, tier >= 3 ? 1.15f : 0.95f, 0.18f), boardColor, "StoreSign");
            Destroy(board.GetComponent<Collider>());
            if (tier >= 1)
            {
                var frame = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(door.x, y + (tier >= 3 ? 0.62f : 0.52f), frontZ + 0.3f), new Vector3(tier >= 3 ? 6.6f : 5.4f, 0.09f, 0.2f), GoldMat, "SignFrameT");
                Destroy(frame.GetComponent<Collider>());
                var frame2 = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(door.x, y - (tier >= 3 ? 0.62f : 0.52f), frontZ + 0.3f), new Vector3(tier >= 3 ? 6.6f : 5.4f, 0.09f, 0.2f), GoldMat, "SignFrameB");
                Destroy(frame2.GetComponent<Collider>());
            }
            if (tier >= 2 && art != null && art.vpCrest != null)
                foreach (float sx in new[] { -1f, 1f })
                    Quad(_frontGroup, new Vector3(door.x + sx * (tier >= 3 ? 2.7f : 2.2f), y, frontZ + 0.42f), new Vector2(0.72f, 0.72f), VpMat("sign_crest", art.vpCrest.texture, Color.white, Vector2.one), "SignCrest");
            if (tier >= 3)
                for (int i = 0; i < 9; i++)
                {
                    var bulb = Prim(PrimitiveType.Sphere, _frontGroup, new Vector3(door.x - 2.9f + i * 0.72f, y + 0.72f, frontZ + 0.32f), Vector3.one * 0.13f, new Color(1f, 0.85f, 0.45f),  "MarqueeBulb");
                    bulb.GetComponent<Renderer>().material = LowPoly.LowPolyPalette.EmissiveMat(
                        new Color(1f, 0.88f, 0.55f), new Color(1.25f, 0.92f, 0.42f));
                    Destroy(bulb.GetComponent<Collider>());
                }
            // The store's name in real font text (never generator-baked lettering).
            var nameGo = new GameObject("SignName");
            nameGo.transform.SetParent(_frontGroup, false);
            nameGo.transform.localPosition = new Vector3(door.x, y, frontZ + 0.42f);
            nameGo.transform.localRotation = Quaternion.Euler(0, 180, 0); // readable from the lot (TextMesh -z face)
            var tm = nameGo.AddComponent<TextMesh>();
            tm.text = (string.IsNullOrEmpty(_sim.StoreName) ? "The Baron's Market" : _sim.StoreName).ToUpperInvariant();
            tm.font = art != null ? art.displayFont : null;
            tm.fontSize = 64; tm.characterSize = 0.05f;
            tm.anchor = TextAnchor.MiddleCenter; tm.alignment = TextAlignment.Center;
            tm.color = tier == 0 ? MaroonMat : GoldMat;
            if (art != null && art.displayFont != null) nameGo.GetComponent<MeshRenderer>().material = art.displayFont.material;
        }

        /// <summary>RB-2.8.2 Phase 4: stylized 3D cars, nose-in. The flat
        /// side-profile sprites sat ACROSS the bays (Phase 3 gap) — a car
        /// is now real Baron Deco geometry sized to its bay (1.72 m wide in
        /// a 2.1 m bay, 3.5 m long), three silhouettes by look (sedan /
        /// hatch / pickup), tint-varied, with glass cabin, wheels with
        /// gold hubcaps, emissive headlights, taillights, grille, mirrors
        /// and a soft contact shadow. Model nose is +z; parked rotation
        /// 180 points it at the store — nose-in, as Mark asked. ~40 parts
        /// of shared mesh/material; at most 14 parked + 3 turn-aways.</summary>
        GameObject MakeCar(int look)
        {
            var car = new GameObject("Car");
            car.transform.SetParent(_root, false);
            var t = car.transform;
            var tint = CarTints[Mathf.Abs(look) % CarTints.Length];
            int shape = Mathf.Abs(look / 3) % 3; // 0 sedan, 1 hatch, 2 pickup
            var paint = LowPoly.LowPolyPalette.GlossMat(tint, 0.56f, 0.22f);
            var paintDark = LowPoly.LowPolyPalette.GlossMat(
                new Color(tint.r * 0.72f, tint.g * 0.72f, tint.b * 0.75f), 0.48f, 0.18f);
            var glass = LowPoly.LowPolyPalette.GlossMat(new Color(0.11f, 0.17f, 0.25f), 0.82f, 0.12f);
            var tyre = LowPoly.LowPolyPalette.Mat(new Color(0.08f, 0.08f, 0.09f));
            var chrome = LowPoly.LowPolyPalette.GlossMat(LowPoly.LowPolyPalette.Silver, 0.84f, 0.85f);
            var gold = LowPoly.LowPolyPalette.GlossMat(LowPoly.LowPolyPalette.Gold, 0.76f, 0.75f);

            BlobShadow(t, new Vector3(0f, 0.02f, 0f), 1.95f, 3.75f);
            // Lower body + hood/trunk shaping (nose +z).
            LowPoly.LowPolyKit.RoundedBoxPart(t, "CarBody", paint,
                new Vector3(0f, 0.52f, 0f), new Vector3(1.72f, 0.62f, 3.5f));
            LowPoly.LowPolyKit.RoundedBoxPart(t, "CarHood", paintDark,
                new Vector3(0f, 0.78f, 1.28f), new Vector3(1.56f, 0.22f, 0.95f));
            if (shape == 2) // pickup bed walls + tailgate
            {
                foreach (float sx in new[] { -0.78f, 0.78f })
                    LowPoly.LowPolyKit.BoxPart(t, "PickupBedWall", paint,
                        new Vector3(sx, 0.92f, -1.18f), new Vector3(0.14f, 0.42f, 1.15f));
                LowPoly.LowPolyKit.BoxPart(t, "PickupTailgate", paintDark,
                    new Vector3(0f, 0.92f, -1.72f), new Vector3(1.66f, 0.42f, 0.12f));
                LowPoly.LowPolyKit.BoxPart(t, "PickupBedFloor", paintDark,
                    new Vector3(0f, 0.74f, -1.18f), new Vector3(1.44f, 0.08f, 1.1f));
            }
            else
            {
                LowPoly.LowPolyKit.RoundedBoxPart(t, "CarTrunk", paintDark,
                    new Vector3(0f, 0.80f, -1.38f), new Vector3(1.56f, 0.24f, 0.72f));
            }
            // Cabin: glasshouse with painted roof + pillars.
            float cabinZ = shape == 1 ? -0.28f : shape == 2 ? 0.42f : -0.08f;
            float cabinLen = shape == 1 ? 1.95f : shape == 2 ? 1.35f : 1.75f;
            LowPoly.LowPolyKit.RoundedBoxPart(t, "CarCabinGlass", glass,
                new Vector3(0f, 1.08f, cabinZ), new Vector3(1.52f, 0.52f, cabinLen));
            LowPoly.LowPolyKit.RoundedBoxPart(t, "CarRoof", paint,
                new Vector3(0f, 1.38f, cabinZ), new Vector3(1.58f, 0.14f, cabinLen * 0.92f));
            foreach (float sx in new[] { -0.74f, 0.74f })
                foreach (float sz in new[] { -0.5f, 0.5f })
                    LowPoly.LowPolyKit.BoxPart(t, "CarPillar", paintDark,
                        new Vector3(sx, 1.08f, cabinZ + sz * cabinLen * 0.92f),
                        new Vector3(0.09f, 0.54f, 0.12f));
            // Gold side stripe + door handles (Baron Deco trim).
            foreach (float sx in new[] { -0.875f, 0.875f })
            {
                LowPoly.LowPolyKit.BoxPart(t, "CarStripe", gold,
                    new Vector3(sx, 0.62f, 0f), new Vector3(0.03f, 0.09f, 3.3f));
                foreach (float hz in new[] { -0.55f, 0.35f })
                    LowPoly.LowPolyKit.BoxPart(t, "CarHandle", chrome,
                        new Vector3(sx, 0.86f, hz), new Vector3(0.04f, 0.05f, 0.26f));
                LowPoly.LowPolyKit.BoxPart(t, "CarMirror", paintDark,
                    new Vector3(sx * 1.06f, 1.12f, cabinZ + cabinLen * 0.42f),
                    new Vector3(0.16f, 0.13f, 0.08f));
            }
            // Face: grille, emissive headlights, bumper; tail: lights, plate.
            LowPoly.LowPolyKit.BoxPart(t, "CarGrille", chrome,
                new Vector3(0f, 0.52f, 1.76f), new Vector3(0.86f, 0.30f, 0.06f));
            var headMat = LowPoly.LowPolyPalette.EmissiveMat(
                new Color(1f, 0.92f, 0.70f), new Color(1.15f, 0.95f, 0.55f));
            foreach (float sx in new[] { -0.62f, 0.62f })
            {
                LowPoly.LowPolyKit.CylPart(t, "CarHeadlight", headMat,
                    new Vector3(sx, 0.66f, 1.74f), 0.13f, 0.13f, 0.07f, 12,
                    new Vector3(90f, 0f, 0f));
                LowPoly.LowPolyKit.BoxPart(t, "CarTaillight",
                    LowPoly.LowPolyPalette.EmissiveMat(new Color(0.80f, 0.12f, 0.14f),
                        new Color(0.65f, 0.06f, 0.06f)),
                    new Vector3(sx, 0.68f, -1.76f), new Vector3(0.34f, 0.14f, 0.06f));
            }
            LowPoly.LowPolyKit.BoxPart(t, "CarBumperF", chrome,
                new Vector3(0f, 0.30f, 1.78f), new Vector3(1.76f, 0.16f, 0.10f));
            LowPoly.LowPolyKit.BoxPart(t, "CarBumperR", chrome,
                new Vector3(0f, 0.30f, -1.78f), new Vector3(1.76f, 0.16f, 0.10f));
            LowPoly.LowPolyKit.BoxPart(t, "CarPlate", LowPoly.LowPolyPalette.CreamMat,
                new Vector3(0f, 0.48f, -1.80f), new Vector3(0.52f, 0.16f, 0.03f));
            // Wheels: tyre + gold hubcap, tucked under arches.
            foreach (float sx in new[] { -0.80f, 0.80f })
                foreach (float sz in new[] { -1.18f, 1.18f })
                {
                    LowPoly.LowPolyKit.CylPart(t, "Wheel", tyre,
                        new Vector3(sx, 0.34f, sz), 0.34f, 0.34f, 0.24f, 14,
                        new Vector3(0f, 0f, 90f));
                    LowPoly.LowPolyKit.CylPart(t, "WheelHub", gold,
                        new Vector3(sx * 1.04f, 0.34f, sz), 0.16f, 0.16f, 0.26f, 10,
                        new Vector3(0f, 0f, 90f));
                }
            car.transform.localScale = Vector3.one * 0.88f; // crisp breathing room inside 14-bay lots
            return car;
        }

        void OnCustomerArrivedView(Customer c)
        {
            if (_root == null || _sim == null) return;
            // Phase 3: the SIM allocated the bay (or none — a walk-in from
            // the sidewalk/crosswalk). The view never invents capacity; a
            // full lot already turned the car away in the sim.
            if (!c.ArrivedByCar || c.BayIndex < 0) return;
            var car = MakeCar(c.Look);
            if (c.IsVip)
            {
                // The VIP's car: gold roof band + crest discs, unmistakable.
                var band = Prim(PrimitiveType.Cube, car.transform, new Vector3(0, 1.48f, -0.08f),
                    new Vector3(1.62f, 0.09f, 1.30f), GoldMat, "VipCarBand");
                Destroy(band.GetComponent<Collider>());
                var disc = Prim(PrimitiveType.Cylinder, car.transform, new Vector3(0, 0.52f, 1.82f),
                    new Vector3(0.34f, 0.05f, 0.34f), GoldMat, "VipCarCrest");
                disc.transform.localRotation = Quaternion.Euler(90, 0, 0);
                Destroy(disc.GetComponent<Collider>());
            }
            float frontZ = _sim.Footprint.MaxZ; // RB-2.8.2 rect front (street line)
            car.transform.localPosition = new Vector3(13.5f, 0, frontZ + 11.8f); // on the street
            _cars[c] = (car, c.BayIndex, 0f, 0);
        }

        void OnCustomerLeftView(Customer c)
        {
            if (!_cars.TryGetValue(c, out var e)) return;
            _cars[c] = (e.car, e.bay, 0f, 2); // leaving after a beat
        }

        void ExteriorFrame(float dt)
        {
            if (_cars.Count == 0 || _sim == null) return;
            float frontZ = _sim.Footprint.MaxZ; // RB-2.8.2 rect front (street line)
            var done = new System.Collections.Generic.List<Customer>();
            // Snapshot the keys: the loop writes updated state back into _cars, and
            // Dictionary forbids any write (even same-key) during enumeration.
            var keys = new System.Collections.Generic.List<Customer>(_cars.Keys);
            foreach (var key in keys)
            {
                if (!_cars.TryGetValue(key, out var entry)) continue;
                var kv = new System.Collections.Generic.KeyValuePair<Customer, (GameObject car, int bay, float t, int state)>(key, entry);
                var (car, bay, t, state) = kv.Value;
                if (car == null) { done.Add(kv.Key); continue; }
                t += dt;
                if (state == 0) // driving in: street -> lot mouth -> bay
                {
                    var bayPos = new Vector3(BayX(bay), 0, frontZ + 6.9f);
                    var mouth = new Vector3(BayX(bay), 0, frontZ + 9.6f);
                    var target = car.transform.localPosition.z > frontZ + 9.7f
                        && Mathf.Abs(car.transform.localPosition.x - BayX(bay)) > 0.4f ? mouth : bayPos;
                    var before = car.transform.localPosition;
                    car.transform.localPosition = Vector3.MoveTowards(before, target, dt * 7f);
                    FaceMove(car, car.transform.localPosition - before);
                    if (Vector3.Distance(car.transform.localPosition, bayPos) < 0.05f)
                    {
                        car.transform.localRotation = Quaternion.Euler(0, 180, 0); // nose-in, toward the store
                        _cars[kv.Key] = (car, bay, 0f, 1);
                    }
                    else _cars[kv.Key] = (car, bay, t, 0);
                }
                else if (state == 1) // parked
                {
                    var target = new Vector3(BayX(bay), 0, frontZ + 6.9f);
                    car.transform.localPosition = target;
                    _cars[kv.Key] = (car, bay, t, 1);
                }
                else if (state == 2) // leaving: bay -> street -> away
                {
                    if (t > 0.6f)
                    {
                        var street = new Vector3(BayX(bay), 0, frontZ + 11.8f);
                        var target = car.transform.localPosition.z < frontZ + 11.5f
                            ? street : new Vector3(-15f, 0, frontZ + 11.8f);
                        var before = car.transform.localPosition;
                        car.transform.localPosition = Vector3.MoveTowards(before, target, dt * 8f);
                        FaceMove(car, car.transform.localPosition - before);
                        if (Vector3.Distance(car.transform.localPosition, target) < 0.1f
                            && target.x < -14f) done.Add(kv.Key);
                    }
                    _cars[kv.Key] = (car, bay, t, 2);
                }
            }
            foreach (var c in done)
            {
                if (_cars.TryGetValue(c, out var e) && e.car != null) Destroy(e.car);
                _cars.Remove(c); // the bay itself freed in the sim when the party left
            }
        }

        // Soft contact shadow: a flat dark disc that grounds an object in the room.
        void BlobShadow(Transform parent, Vector3 pos, float rx, float rz)
        {
            var go = Prim(PrimitiveType.Cylinder, parent, pos, new Vector3(rx, 0.012f, rz), new Color(0.12f, 0.06f, 0.04f), "ContactShadow");
            var r = go.GetComponent<Renderer>();
            if (_blobShadowMat == null)
            {
                _blobShadowMat = new Material(Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard")) { name = "ContactShadowMat" };
                _blobShadowMat.color = new Color(0.1f, 0.05f, 0.03f, 0.32f);
                _blobShadowMat.SetFloat("_Surface", 1f);
                _blobShadowMat.SetOverrideTag("RenderType", "Transparent");
                _blobShadowMat.renderQueue = 2500;
                _blobShadowMat.SetInt("_ZWrite", 0);
            }
            r.sharedMaterial = _blobShadowMat;
            Destroy(go.GetComponent<Collider>());
        }

        void DisposeVisualPassMaterials()
        {
            if (_blobShadowMat != null) { Destroy(_blobShadowMat); _blobShadowMat = null; }
            if (_floorMat != null) { Destroy(_floorMat); _floorMat = null; }
            foreach (var m in _vpMats.Values) if (m != null) Destroy(m);
            _vpMats.Clear();
        }

        // ------------------------------------------------------------------ shelves
        void DressShelf(Shelf s, ShelfView v)
        {
            if (art == null) return;
            // Hanging department sign over the shelf (moves and turns with it).
            // Match the assigned product's actual department when stocked so
            // Electronics / Household / Garden shelves never display Fresh Market produce signs.
            int deptIdx = s.Product != null
                ? _sim.DeptIndexOfShelf(s)
                : _sim.E.departments.FindIndex(d => d.row == s.Row);
            var dept = deptIdx >= 0 && deptIdx < _sim.E.departments.Count ? _sim.E.departments[deptIdx] : null;
            var signSprite = art.vpDeptSigns != null && deptIdx >= 0 && deptIdx < art.vpDeptSigns.Length ? art.vpDeptSigns[deptIdx] : null;
            if (signSprite != null)
            {
                // Prototype 2.0: the flat shelf is ~0.95 m wide (the 3D gondola was
                // 1.9 m), so the hanging sign shrinks and sits just over the shelf top.
                // Fixed mount: child of the shelf root, so the sign turns only
                // when the shelf itself is rotated in Layout — never to camera.
                Quad(v.root.transform, art.flat2D ? new Vector3(0, 2.08f, 0) : new Vector3(0, 2.42f, 0),
                    art.flat2D ? new Vector2(1.25f, 1.08f) : new Vector2(1.85f, 1.6f),
                    VpMat("sign_dept" + deptIdx, signSprite.texture, Color.white, Vector2.one), "DeptSign", doubleSided: true);
            }
            else if (dept != null)
            {
                // No generated sign for this department (the expansion three): an imperial
                // board with the name in real font text — lettering is never generator-baked.
                // Fixed mount on the shelf root (see DeptSign above).
                Quad(v.root.transform, art.flat2D ? new Vector3(0, 2.05f, 0) : new Vector3(0, 2.42f, 0),
                    art.flat2D ? new Vector2(1.3f, 0.45f) : new Vector2(1.85f, 0.8f),
                    VpMat("sign_board", null, MaroonMat, Vector2.one), "DeptSignBoard", doubleSided: true);
                // The NAME does not live on the board (Cycle-1, third attempt — the
                // first two failed in f15 and the reasons are recorded so nobody
                // retries them): (1) as a board child at characterSize 0.11 the
                // glyphs were ~0.53 m and overflowed into a garbled band; (2) at
                // 0.05 with counter-scale they fit, but the shelf-root transform
                // still rendered them MIRRORED. So the name follows the proven
                // tag/role-label pattern: a TextMesh under the STORE root,
                // fixed-mounted facing the shelf's facing (see _signLabels
                // poll; 2.8.1 killed the old camera billboard),
                // floating at the board's height over the shelf.
                bool exists = false;
                foreach (var e in _signLabels) if (e.target == v.root.transform) exists = true;
                if (!exists && art.displayFont != null)
                {
                    var nameGo = new GameObject("DeptSignName_" + dept.name);
                    nameGo.transform.SetParent(_root, false);
                    var stm = nameGo.AddComponent<TextMesh>();
                    stm.text = dept.name.ToUpperInvariant();
                    stm.font = art.displayFont; stm.fontSize = 64; stm.characterSize = 0.05f;
                    stm.anchor = TextAnchor.MiddleCenter; stm.alignment = TextAlignment.Center;
                    stm.color = new Color(0.95f, 0.8f, 0.35f);
                    nameGo.GetComponent<MeshRenderer>().material = art.displayFont.material;
                    _signLabels.Add((nameGo.transform, v.root.transform));
                }
            }

            // Product tag on the gondola front: name + live price, real font, cream on maroon.
            // The tag lives on a pivot under the STORE root (not inside the GLB-rooted shelf
            // view, whose import transform garbles child text) and is fixed-mounted on
            // the shelf's facing side (2.8.1: no camera billboard).
            var pivot = new GameObject("TagPivot");
            pivot.transform.SetParent(_root, false);
            v.tagPivot = pivot.transform;
            var tagBgCol = new Color(0.26f, 0.05f, 0.09f);
            Quad(pivot.transform, new Vector3(0, 0, -0.02f), new Vector2(1.74f, 0.34f),
                VpMat("tagback", null, tagBgCol, Vector2.one), "TagBack");
            Quad(pivot.transform, new Vector3(0, 0.175f, -0.021f), new Vector2(1.78f, 0.032f),
                VpMat("tagtrim", null, GoldMat, Vector2.one), "TagGoldTrim");
            var tagGo = new GameObject("Tag");
            tagGo.transform.SetParent(pivot.transform, false);
            tagGo.transform.localPosition = Vector3.zero;
            var tm = tagGo.AddComponent<TextMesh>();
            tm.font = art.displayFont;
            tm.fontSize = 64;
            // Baloo2 TextMesh metric (measured from proof frames): glyph height comes out at
            // characterSize x fontSize x ~0.075 world units. 0.033 x 64 x 0.075 ~= 0.16 m.
            tm.characterSize = 0.033f;
            tm.anchor = TextAnchor.MiddleCenter;
            tm.alignment = TextAlignment.Center;
            tm.color = new Color(0.97f, 0.92f, 0.85f);
            if (art.displayFont != null) tagGo.GetComponent<MeshRenderer>().material = art.displayFont.material;
            v.tag = tm;
            v.tagText = null; // force first fill in the frame poll

            if (art.flat2D)
            {
                // Prototype 2.0: the flat shelf illustration carries its own department
                // dressing (crates, coolers, pegboards are drawn in), and a soft blob
                // shadow grounds it. The primitive dressing layer stays for the 3D mode.
                BlobShadow(v.root.transform, new Vector3(0, 0.012f, 0), 1.7f, 0.7f);
            }
            else
            {
                DressShelfType(s, v);

                // Premium gold trim along the gondola top (toggled by Premium level).
                v.trim = Prim(PrimitiveType.Cube, v.root.transform, new Vector3(0, 1.32f, 0.05f), new Vector3(1.96f, 0.06f, 0.6f), GoldMat, "PremiumTrim");
                Destroy(v.trim.GetComponent<Collider>());
                v.trim.SetActive(_sim.Upg[UpgradeId.Premium] > 0);
            }
        }

        // ------------------------------------------------------------------ shelf variety
        /// <summary>
        /// Shelf variety (Mark, 2026-12-17: "that still looks very plain and generic"): each
        /// department's furniture differs in silhouette, material and colour story, built from
        /// primitives over the department gondola GLB. Fresh = wooden crate market stall with
        /// produce piles. Pantry & Drinks = refrigerated cooler (tall pale back, blue-white
        /// light strip, steel posts). Bakery = warm glass case (striped maroon/cream valance,
        /// amber glow frame). Baron's Reserve = imperial gold-post shelf with crest plaque.
        /// A per-product topper in the product's own colour breaks copy-paste within a row.
        /// </summary>
        void DressShelfType(Shelf s, ShelfView v)
        {
            var root = v.root.transform;
            BlobShadow(root, new Vector3(0, 0.012f, 0), 2.15f, 1.05f);
            var prodColor = s.Product != null ? Hex(s.Product.colorHex, Color.white) : new Color(0.85f, 0.64f, 0.25f); // unassigned fixture: gold dressing
            int deptIdx = _sim.E.departments.FindIndex(d => d.row == s.Row);
            var dept = deptIdx >= 0 ? _sim.E.departments[deptIdx] : null;
            var deptColor = dept != null ? Hex(dept.colorHex, Color.gray) : Color.gray;

            // Per-product topper: a product-coloured block whose height steps with the slot
            // column, so two shelves of one department never dress identically.
            float topH = 0.13f + 0.05f * (s.Slot.col % 3);
            var topper = Prim(PrimitiveType.Cube, root, new Vector3(-0.55f + 0.55f * (s.Slot.col % 3), 1.44f + topH / 2f, 0.05f), new Vector3(0.4f, topH, 0.4f), prodColor, "ProductTopper");
            Destroy(topper.GetComponent<Collider>());

            var imperial = new GameObject("ImperialTier");
            imperial.transform.SetParent(root, false);
            v.imperial = imperial;
            foreach (float sx in new[] { -1f, 1f })
            {
                // A unit cylinder is 2 m tall: scale y 0.72 gives the intended 1.44 m post.
                // (At 1.44 the posts stood 2.88 m — through the hanging signs, proof f15.)
                var post = Prim(PrimitiveType.Cylinder, imperial.transform, new Vector3(sx * 0.93f, 0.72f, 0.28f), new Vector3(0.07f, 0.72f, 0.07f), GoldMat, "GoldPost");
                Destroy(post.GetComponent<Collider>());
            }
            if (art != null && art.vpCrest != null)
                Quad(imperial.transform, new Vector3(0, 1.62f, 0.34f), new Vector2(0.44f, 0.44f), VpMat("sign_crest", art.vpCrest.texture, Color.white, Vector2.one), "ShelfCrest");

            switch (s.Row)
            {
                case 0: // Fresh Market — wooden crates + produce piles
                    foreach (float sx in new[] { -1f, 1f })
                    {
                        var crate = Prim(PrimitiveType.Cube, root, new Vector3(sx * 0.8f, 0.21f, 0.42f), new Vector3(0.42f, 0.42f, 0.42f), new Color(0.48f, 0.32f, 0.18f), "Crate");
                        if (art != null && art.vpWoodTex != null) crate.GetComponent<Renderer>().material = VpMat("wood", art.vpWoodTex, Color.white, Vector2.one);
                        Destroy(crate.GetComponent<Collider>());
                        var crate2 = Prim(PrimitiveType.Cube, root, new Vector3(sx * 0.8f, 0.6f, 0.42f), new Vector3(0.36f, 0.34f, 0.36f), new Color(0.55f, 0.38f, 0.22f), "CrateTop");
                        Destroy(crate2.GetComponent<Collider>());
                    }
                    for (int i = 0; i < 3; i++)
                    {
                        var pile = Prim(PrimitiveType.Sphere, root, new Vector3(-0.45f + i * 0.45f, 1.3f, 0.18f), Vector3.one * 0.24f, prodColor, "ProducePile");
                        Destroy(pile.GetComponent<Collider>());
                    }
                    var val = Prim(PrimitiveType.Cube, root, new Vector3(0, 1.52f, 0.33f), new Vector3(1.96f, 0.16f, 0.05f), deptColor, "DeptValance");
                    Destroy(val.GetComponent<Collider>());
                    break;
                case 1: // Pantry & Drinks — refrigerated cooler
                    var back = Prim(PrimitiveType.Cube, root, new Vector3(0, 1.78f, -0.24f), new Vector3(1.96f, 0.72f, 0.08f), new Color(0.72f, 0.83f, 0.94f), "CoolerBack");
                    Destroy(back.GetComponent<Collider>());
                    var lightStrip = Prim(PrimitiveType.Cube, root, new Vector3(0, 1.44f, 0.33f), new Vector3(1.8f, 0.07f, 0.04f), new Color(0.88f, 0.96f, 1f), "CoolerLight");
                    Destroy(lightStrip.GetComponent<Collider>());
                    foreach (float sx in new[] { -1f, 1f })
                    {
                        var post = Prim(PrimitiveType.Cube, root, new Vector3(sx * 0.95f, 0.72f, 0.1f), new Vector3(0.09f, 1.44f, 0.52f), new Color(0.45f, 0.58f, 0.72f), "CoolerPost");
                        Destroy(post.GetComponent<Collider>());
                    }
                    break;
                case 2: // Bakery — warm glass case with striped valance
                    for (int i = 0; i < 6; i++)
                    {
                        var stripe = Prim(PrimitiveType.Cube, root, new Vector3(-0.82f + i * 0.33f, 1.52f, 0.33f), new Vector3(0.31f, 0.18f, 0.05f),
                            i % 2 == 0 ? MaroonMat : new Color(0.96f, 0.9f, 0.78f), "BakeryStripe");
                        Destroy(stripe.GetComponent<Collider>());
                    }
                    foreach (var (py, ph) in new[] { (0.28f, 0.05f), (1.06f, 0.05f) })
                    {
                        var rail = Prim(PrimitiveType.Cube, root, new Vector3(0, py, 0.36f), new Vector3(1.8f, ph, 0.04f), new Color(0.85f, 0.6f, 0.25f), "BakeryRail");
                        Destroy(rail.GetComponent<Collider>());
                    }
                    var glow = Prim(PrimitiveType.Cube, root, new Vector3(0, 0.67f, 0.35f), new Vector3(1.8f, 0.72f, 0.02f), new Color(1f, 0.83f, 0.5f), "BakeryGlow");
                    Destroy(glow.GetComponent<Collider>());
                    break;
                case 4: // Electronics — pegboard security case with glowing screens
                    var peg = Prim(PrimitiveType.Cube, root, new Vector3(0, 1.15f, -0.26f), new Vector3(1.96f, 2.1f, 0.07f), new Color(0.35f, 0.4f, 0.46f), "Pegboard");
                    Destroy(peg.GetComponent<Collider>());
                    if (art != null && art.vpPegboardTex != null) peg.GetComponent<Renderer>().material = VpMat("peg", art.vpPegboardTex, Color.white, new Vector2(2, 2));
                    for (int i = 0; i < 3; i++)
                    {
                        var screen = Prim(PrimitiveType.Cube, root, new Vector3(-0.6f + i * 0.6f, 1.55f, 0.3f), new Vector3(0.44f, 0.6f, 0.05f), new Color(0.55f, 0.85f, 1f), "Screen");
                        Destroy(screen.GetComponent<Collider>());
                    }
                    var eglass = Prim(PrimitiveType.Cube, root, new Vector3(0, 0.62f, 0.34f), new Vector3(1.85f, 1.1f, 0.03f), new Color(0.75f, 0.88f, 0.95f), "CaseGlass");
                    Destroy(eglass.GetComponent<Collider>());
                    break;
                case 5: // Auto Parts — industrial steel racking, tires + battery boxes
                    foreach (float sx in new[] { -1f, 1f })
                    {
                        var post = Prim(PrimitiveType.Cube, root, new Vector3(sx * 0.94f, 0.95f, 0), new Vector3(0.1f, 1.9f, 0.55f), new Color(0.3f, 0.33f, 0.38f), "RackPost");
                        Destroy(post.GetComponent<Collider>());
                    }
                    foreach (float py in new[] { 0.5f, 1.15f, 1.8f })
                    {
                        var beam = Prim(PrimitiveType.Cube, root, new Vector3(0, py, 0.24f), new Vector3(1.96f, 0.09f, 0.06f), new Color(0.85f, 0.45f, 0.12f), "RackBeam");
                        Destroy(beam.GetComponent<Collider>());
                    }
                    foreach (float tx in new[] { -0.62f, 0.62f })
                    {
                        var tire = Prim(PrimitiveType.Cylinder, root, new Vector3(tx, 0.34f, 0.3f), new Vector3(0.62f, 0.22f, 0.62f), new Color(0.1f, 0.1f, 0.11f), "Tire");
                        tire.transform.localRotation = Quaternion.Euler(90, 0, 0);
                        Destroy(tire.GetComponent<Collider>());
                    }
                    break;
                case 6: // Garden — terracotta pots, green canopy, blooms
                    foreach (float sx in new[] { -0.7f, 0f, 0.7f })
                    {
                        var pot = Prim(PrimitiveType.Cylinder, root, new Vector3(sx, 1.32f, 0.15f), new Vector3(0.34f, 0.3f, 0.34f), new Color(0.72f, 0.38f, 0.22f), "Pot");
                        Destroy(pot.GetComponent<Collider>());
                        var bush = Prim(PrimitiveType.Sphere, root, new Vector3(sx, 1.62f, 0.15f), Vector3.one * 0.42f, new Color(0.25f, 0.55f, 0.25f), "Greenery");
                        Destroy(bush.GetComponent<Collider>());
                    }
                    var gval = Prim(PrimitiveType.Cube, root, new Vector3(0, 1.95f, 0.2f), new Vector3(1.96f, 0.14f, 0.3f), new Color(0.16f, 0.4f, 0.2f), "GardenCanopy");
                    Destroy(gval.GetComponent<Collider>());
                    break;
                default: // Baron's Reserve — imperial shelf: maroon valance, gold edge, crest
                    var rval = Prim(PrimitiveType.Cube, root, new Vector3(0, 1.52f, 0.33f), new Vector3(1.96f, 0.18f, 0.05f), MaroonMat, "ReserveValance");
                    Destroy(rval.GetComponent<Collider>());
                    var redge = Prim(PrimitiveType.Cube, root, new Vector3(0, 1.42f, 0.34f), new Vector3(1.96f, 0.045f, 0.05f), GoldMat, "ReserveEdge");
                    Destroy(redge.GetComponent<Collider>());
                    break;
            }
        }

        void SyncShelfView(Shelf s)
        {
            if (!_shelves.TryGetValue(s, out var v) || v.root == null) return;
            bool ghost = GhostShelf == s;
            v.root.SetActive(s.Placed || ghost);
            v.root.transform.localPosition = new Vector3(s.Position.x, 0, s.Position.z);
            v.root.transform.localRotation = Quaternion.Euler(0, s.Rot * 90f, 0);
        }

        // ------------------------------------------------------------------ decor views
        public void RefreshLayoutVisuals()
        {
            if (_sim == null) return;
            foreach (var s in _sim.Shelves) SyncShelfView(s);
            RefreshDecorViews();
            RefreshRegisterTransform();
            RefreshRegisterVisibility(); // RB-2.8.1: layout changes include register place/sell
        }

        void RefreshDecorViews()
        {
            if (_sim == null || _root == null) return;
            var stale = new List<PlacedDecor>();
            foreach (var kv in _decorViews) if (!_sim.PlacedDecor.Contains(kv.Key)) stale.Add(kv.Key);
            foreach (var d in stale) { Destroy(_decorViews[d]); _decorViews.Remove(d); }
            foreach (var d in _sim.PlacedDecor)
                if (!_decorViews.ContainsKey(d)) _decorViews[d] = MakeDecorView(d);
        }

        GameObject MakeDecorView(PlacedDecor d)
        {
            var def = _sim.DecorDefOf(d.DecorId);
            float wx = LayoutGrid.CentreX(d.GridX), wz = LayoutGrid.CentreZ(d.GridZ);
            GameObject go = null;
            string key = def != null ? def.assetKey : "";
            if (art != null && key == "VP_Rug" && art.vpRug != null)
            {
                go = Quad(_root, new Vector3(wx, 0.03f, wz), new Vector2(2.3f, 2.3f), VpMat("sign_rug", art.vpRug.texture, Color.white, Vector2.one), "Decor_Rug");
                go.transform.localRotation = Quaternion.Euler(-90, 0, 0);
                return go;
            }
            if (art != null && key == "VP_Banner" && art.vpPanel != null)
            {
                go = Quad(_root, new Vector3(wx, 1.35f, wz), new Vector2(1.5f, 1.9f), VpMat("sign_panel", art.vpPanel.texture, Color.white, Vector2.one), "Decor_Banner", doubleSided: true);
                // Fixed mount facing the store front (+z); the old one-time
                // LookAt toward the back wall aimed it at a point, not a mount.
                go.transform.localRotation = Quaternion.identity;
                return go;
            }
            var prefab = art != null ? art.DecorNamed(key) : null;
            if (prefab != null)
            {
                go = Spawn(prefab, _root, new Vector3(wx, 0, wz), "Decor_" + d.DecorId);
                foreach (var col in go.GetComponentsInChildren<Collider>()) Destroy(col);
                if (d.Wall) go.transform.localPosition = new Vector3(wx, 0.9f, wz);
                return go;
            }
            go = Prim(PrimitiveType.Cube, _root, new Vector3(wx, 0.3f, wz), new Vector3(0.5f, 0.6f, 0.5f), GoldMat, "Decor_" + d.DecorId);
            Destroy(go.GetComponent<Collider>());
            return go;
        }

        // ------------------------------------------------------------------ staff
        void ApplyStaffDressing()
        {
            if (_sim == null) return;
            bool trained = _sim.Upg[UpgradeId.Training] > 0;
            var sashColor = trained ? GoldMat : MaroonMat;
            for (int i = 0; i < _cashierFigures.Count; i++)
            {
                if (_cashierFigures[i] == null) continue;
                // RB-2.8.3: only Cashier 0 gets the floating role nameplate so multiple
                // cashiers standing shoulder-to-shoulder behind the till never overlap
                // into an unreadable text stack; all cashiers still receive their sash.
                DressFigure(_cashierFigures[i], i == 0 ? StaffLabel(StaffRole.Cashier, i) : null, sashColor, 2.0f);
            }
            foreach (var kv in _stockers)
                DressFigure(kv.Value.root, StaffLabel(StaffRole.Stocker, kv.Key.Index), new Color(0.45f, 0.3f, 0.16f), 2.0f + (kv.Key.Index % 2) * 0.26f);
            if (_baronAnim != null) DressFigure(_baronAnim.gameObject, "THE BARON", GoldMat, 2.45f);
        }

        void DressFigure(GameObject root, string label, Color sashColor, float labelY)
        {
            if (root == null) return;
            var sash = root.transform.Find("Sash");
            if (sash == null && !(art != null && art.flat2D))
            {
                // Flat mode: no 3D sash cube on a sprite puppet — the role label below
                // still identifies the figure, and the puppet art carries its uniform.
                var go = Prim(PrimitiveType.Cube, root.transform, new Vector3(0, 0.98f, 0.17f), new Vector3(0.52f, 0.13f, 0.05f), sashColor, "Sash");
                Destroy(go.GetComponent<Collider>());
                sash = go.transform;
            }
            else if (sash != null) sash.GetComponent<Renderer>().material.color = sashColor;
            if (string.IsNullOrEmpty(label)) return;
            // Labels live under the store root and FOLLOW their figure: parented to a GLB
            // figure they inherit import mirroring/rotation and read backwards half the time.
            bool exists = false;
            foreach (var e in _roleLabels) if (e.target == root.transform) exists = true;
            if (!exists && art != null && art.displayFont != null)
            {
                var go = new GameObject("RoleLabel_" + label);
                go.transform.SetParent(_root, false);
                float plateW = Mathf.Max(0.76f, label.Length * 0.095f + 0.18f);
                var plate = Quad(go.transform, new Vector3(0, 0, -0.012f),
                    new Vector2(plateW, 0.22f),
                    VpMat("roleplate", null, MaroonMat, Vector2.one), "LabelBack");
                plate.GetComponent<Renderer>().material.color = MaroonMat;
                Quad(go.transform, new Vector3(0, 0.115f, -0.013f),
                    new Vector2(plateW + 0.03f, 0.026f),
                    VpMat("roletrim", null, GoldMat, Vector2.one), "LabelGoldTrim");
                var tm = go.AddComponent<TextMesh>();
                tm.text = label;
                tm.font = art.displayFont;
                tm.fontSize = 48;
                tm.characterSize = 0.036f; // ~0.13 m tall at fontSize 48 (see tag note)
                tm.anchor = TextAnchor.MiddleCenter;
                tm.alignment = TextAlignment.Center;
                tm.color = new Color(0.97f, 0.92f, 0.85f);
                go.GetComponent<MeshRenderer>().material = art.displayFont.material;
                _roleLabels.Add((go.transform, root.transform, labelY));
            }
        }

        // ------------------------------------------------------------------ per-frame poll
        void VisualPassFrame(float dt)
        {
            if (_sim == null) return;
            RefreshClosetGoods(); // RB-2.8.1: shelf crates track ready stock (no-op unless it changed)
            int key = _sim.Tier * 100000 + _sim.Upg[UpgradeId.Marketing] * 1000 + _sim.Upg[UpgradeId.Premium] * 100
                      + _sim.Upg[UpgradeId.Training] * 10 + _sim.Franchises
                      + _sim.Warehouse.Level * 100000000 // FINAL-2.5: a warehouse tier rebuilds the stockroom dressing
                      + (_sim.CampaignActive("flyers") ? 1000000 : 0) + (_sim.CampaignActive("paper") ? 2000000 : 0)
                      + (_sim.CampaignActive("radio") ? 4000000 : 0) + (_sim.CampaignActive("marquee") ? 8000000 : 0)
                      + (_sim.SetupDone ? 500000000 : 0); // RB-2.8.1: first opening unlocks the dressing (blank canvas until then)
            if (key != _lastDressKey)
            {
                _lastDressKey = key;
                BuildDressing();
                foreach (var kv in _shelves)
                {
                    if (kv.Value.trim != null) kv.Value.trim.SetActive(_sim.Upg[UpgradeId.Premium] > 0);
                    if (kv.Value.imperial != null) kv.Value.imperial.SetActive(_sim.Upg[UpgradeId.Premium] > 0 || _sim.Tier >= 4);
                }
            }
            _tagTimer -= dt;
            if (_tagTimer <= 0)
            {
                _tagTimer = 0.5f;
                // RB-W6 + RB-2.8.3: preserve LightingFloorTint alongside cleanliness so
                // the 0.5s poll never wipes out Phase 4 lighting warmth!
                if (_floorMat != null && _sim != null)
                    _floorMat.color = _floorBase * FloorTintForCleanliness(_sim.Cleanliness)
                        * LightingFloorTint(_sim.LightingLevel01);
                foreach (var kv in _shelves)
                {
                    var v = kv.Value;
                    if (v.tag == null || !kv.Key.Placed) continue;
                    string text = kv.Key.Product != null
                        ? kv.Key.Product.name + "  $" + _sim.PriceOf(kv.Key.Product)
                        : Simulation.StoreSimulation.FixtureLabel(kv.Key.Fixture) + " — tap to choose goods";
                    if (text != v.tagText) { v.tag.text = text; v.tagText = text; }
                }
            }
            // 2.8.1: label/tag placement below reads no camera state at all —
            // positions follow their figure/shelf, rotations are fixed mounts.
            {
                for (int i = _roleLabels.Count - 1; i >= 0; i--)
                {
                    var (label, target, height) = _roleLabels[i];
                    if (label == null || target == null)
                    {
                        // The figure was rebuilt (register/tier changes): take its label with it,
                        // or orphaned labels pile up over the till.
                        if (label != null) Destroy(label.gameObject);
                        _roleLabels.RemoveAt(i);
                        continue;
                    }
                    // Figures for un-hired upgrade levels stand inactive in the scene:
                    // their labels hide with them (no ghost CASHIERs over the till).
                    // Labels also hide in the Front view: TextMesh uses the font material,
                    // whose shader ignores depth — from the lot they bled through the
                    // facade onto the maroon wall (proof f16).
                    label.gameObject.SetActive(target.gameObject.activeInHierarchy && !ExteriorView);
                    if (!label.gameObject.activeSelf) continue;
                    label.position = target.position + Vector3.up * height;
                    label.rotation = FixedLabelRot28; // fixed, store-front facing
                }
                // Dept sign names: fixed over their shelf's board, facing the
                // shelf's facing (see DressShelf).
                for (int i = _signLabels.Count - 1; i >= 0; i--)
                {
                    var (label, target) = _signLabels[i];
                    if (label == null || target == null)
                    {
                        if (label != null) Destroy(label.gameObject);
                        _signLabels.RemoveAt(i);
                        continue;
                    }
                    bool placed = false;
                    foreach (var kv in _shelves) if (kv.Value.root != null && kv.Value.root.transform == target) { placed = kv.Key.Placed; break; }
                    label.gameObject.SetActive(placed && target.gameObject.activeInHierarchy && !ExteriorView);
                    if (!label.gameObject.activeSelf) continue;
                    label.position = target.position + target.forward * 0.05f + Vector3.up * 2.42f;
                    label.rotation = ShelfMountRot28(target.forward);
                }
                // Tag pivots: fixed on the shelf's facing side, facing outward
                // with the shelf — readable from the aisle it fronts, and it
                // does not swing around as the player pans (2.8.1).
                foreach (var kv in _shelves)
                {
                    var v = kv.Value;
                    if (v.tagPivot == null || v.root == null) continue;
                    v.tagPivot.gameObject.SetActive(kv.Key.Placed && !ExteriorView); // depth-bleed: see role labels above
                    if (!kv.Key.Placed || ExteriorView) continue;
                    float rad = kv.Key.Rot * Mathf.PI / 2f;
                    var facing = new Vector3(Mathf.Sin(rad), 0, Mathf.Cos(rad));
                    var pos = v.root.transform.position + facing * 0.42f + Vector3.up * 1.62f;
                    v.tagPivot.position = pos;
                    v.tagPivot.rotation = ShelfMountRot28(facing);
                }
            }
        }
    }
}
