using System;
using System.Collections.Generic;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// RB-2.8.2 Phase 2 (view half) — selectable expansion + front-wall
    /// cutaway.
    ///
    /// Expansion: gold purchase pads stand at the store edge for the next
    /// parcel in each direction (west / back / east). Tapping a pad (or its
    /// build-tray card) previews the parcel: the exact gain strip outlined
    /// in gold on the ground with corner posts and a fixed name/cost board.
    /// Confirming in the tray buys it in the sim; the view then rebuilds
    /// floor + dressing on the new footprint with a short build moment
    /// (gold flash over the new strip, corner posts rising) — the floor is
    /// placeable immediately, the animation is pure celebration.
    ///
    /// Front-wall cutaway (Mark: "Front wall of the store should show when
    /// you back away or zoom all the way out"): the facade + sign group
    /// fades by camera zoom (CameraMath.FrontWallAlpha) — solid zoomed out
    /// and in the exterior view, gone at gameplay framing, smoothstep in
    /// between, smoothed again over time so toggles never pop. Nothing
    /// billboards; the sign is fixed-mounted geometry like everything else.
    /// </summary>
    public partial class StoreView
    {
        // ------------------------------------------------------------ pads + preview
        Transform _padsGroup;
        Transform _previewGroup;
        Material _previewFillMat;
        public SectionId? PreviewSection { get; private set; }
        public event Action<SectionId> SectionPadTapped;

        static readonly Color CandyRed = new Color(0.757f, 0.153f, 0.176f);

        /// <summary>URP transparent surface, fully: _Surface alone does not
        /// set blend state, so alpha was ignored (Phase 2 frame review).</summary>
        internal static void MakeTransparent(Material mat, int queue = 3000)
        {
            mat.SetFloat("_Surface", 1f);
            mat.SetOverrideTag("RenderType", "Transparent");
            mat.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
            mat.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
            mat.SetInt("_ZWrite", 0);
            mat.renderQueue = queue;
            mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            mat.DisableKeyword("_ALPHATEST_ON");
        }
        static readonly Color CreamBright = new Color(0.98f, 0.95f, 0.89f);

        /// <summary>The next buyable parcel in each direction (pad subjects):
        /// west, back, and the next east step whose prerequisite is owned.</summary>
        IEnumerable<SectionId> NextPadSections()
        {
            if (_sim == null) yield break;
            if (!_sim.SectionOwned(SectionId.WestNook)) yield return SectionId.WestNook;
            if (!_sim.SectionOwned(SectionId.BackHall)) yield return SectionId.BackHall;
            foreach (var id in new[] { SectionId.EastWing, SectionId.EastWingII, SectionId.GrandEastHall })
                if (!_sim.SectionOwned(id))
                {
                    var def = ExpansionSections.Def(id);
                    if (!def.prerequisite.HasValue || _sim.SectionOwned(def.prerequisite.Value))
                        yield return id;
                    break;
                }
        }

        void BuildSectionPads()
        {
            if (_padsGroup != null) Destroy(_padsGroup.gameObject);
            _padsGroup = null;
            if (_sim == null || _root == null) return;
            _padsGroup = new GameObject("SectionPads").transform;
            _padsGroup.SetParent(_root, false);
            var r = _sim.Footprint;
            foreach (var id in NextPadSections())
            {
                var def = ExpansionSections.Def(id);
                var (_, strip, _) = _sim.SectionPreview(id);
                if (strip.Area < 0.05f) continue; // rank already covers it: no pad, tray card explains
                // Pad stands just outside the current wall, centred on the strip.
                Vector3 padPos = def.edge == 'W' ? new Vector3(r.MinX - 1.1f, 0, strip.CentreZ)
                    : def.edge == 'E' ? new Vector3(r.MaxX + 1.1f, 0, strip.CentreZ)
                    : new Vector3(strip.CentreX, 0, r.MinZ - 1.1f);
                var pad = new GameObject("SectionPad_" + id);
                pad.transform.SetParent(_padsGroup, false);
                pad.transform.localPosition = padPos;
                var disc = Prim(PrimitiveType.Cylinder, pad.transform, new Vector3(0, 0.05f, 0),
                    new Vector3(1.5f, 0.1f, 1.5f), CandyRed, "PadDisc");
                var ring = Prim(PrimitiveType.Cylinder, pad.transform, new Vector3(0, 0.11f, 0),
                    new Vector3(1.24f, 0.04f, 1.24f), GoldMat, "PadRing");
                var core = Prim(PrimitiveType.Cylinder, pad.transform, new Vector3(0, 0.14f, 0),
                    new Vector3(0.92f, 0.04f, 0.92f), CreamBright, "PadCore");
                foreach (var go in new[] { disc, ring, core }) Destroy(go.GetComponent<Collider>());
                // Fixed board on two posts: name + price, readable from the street side.
                foreach (float sx in new[] { -0.55f, 0.55f })
                {
                    var post = Prim(PrimitiveType.Cube, pad.transform, new Vector3(sx, 0.55f, -0.35f),
                        new Vector3(0.09f, 1.1f, 0.09f), GoldMat, "PadPost");
                    Destroy(post.GetComponent<Collider>());
                }
                var board = Prim(PrimitiveType.Cube, pad.transform, new Vector3(0, 1.28f, -0.35f),
                    new Vector3(1.7f, 0.62f, 0.08f), CandyRed, "PadBoard");
                Destroy(board.GetComponent<Collider>());
                var trim = Prim(PrimitiveType.Cube, pad.transform, new Vector3(0, 1.62f, -0.35f),
                    new Vector3(1.78f, 0.07f, 0.1f), GoldMat, "PadTrim");
                Destroy(trim.GetComponent<Collider>());
                FixedBoardText(pad.transform, new Vector3(0, 1.36f, -0.29f),
                    def.name.ToUpperInvariant(), 0.052f, CreamBright);
                FixedBoardText(pad.transform, new Vector3(0, 1.08f, -0.29f),
                    "$" + def.cost.ToString("N0"), 0.058f, GoldMat);
                var hit = pad.AddComponent<BoxCollider>();
                hit.center = new Vector3(0, 0.8f, 0);
                hit.size = new Vector3(1.9f, 1.8f, 1.9f);
                var tt = pad.AddComponent<TapTarget>();
                tt.kind = TapTarget.Kind.SectionPad;
                tt.section = id;
            }
        }

        GameObject FixedBoardText(Transform parent, Vector3 pos, string text, float charSize, Color color)
        {
            var go = new GameObject("BoardText");
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localRotation = Quaternion.Euler(0, 180, 0); // readable from +z (street/camera side)
            var tm = go.AddComponent<TextMesh>();
            tm.text = text;
            tm.font = art != null ? art.displayFont : null;
            tm.fontSize = 64;
            tm.characterSize = charSize;
            tm.anchor = TextAnchor.MiddleCenter;
            tm.alignment = TextAlignment.Center;
            tm.color = color;
            if (art != null && art.displayFont != null)
                go.GetComponent<MeshRenderer>().material = art.displayFont.material;
            return go;
        }

        /// <summary>Show (or clear) the gold footprint preview for a parcel.</summary>
        public void SetSectionPreview(SectionId? id)
        {
            PreviewSection = id;
            if (_previewGroup != null) Destroy(_previewGroup.gameObject);
            if (_previewFillMat != null) { Destroy(_previewFillMat); _previewFillMat = null; }
            _previewGroup = null;
            if (id == null || _sim == null || _root == null) return;
            var def = ExpansionSections.Def(id.Value);
            var (gain, strip, _) = _sim.SectionPreview(id.Value);
            _previewGroup = new GameObject("SectionPreview").transform;
            _previewGroup.SetParent(_root, false);
            bool unlockOnly = gain < 0.05f;
            if (unlockOnly)
            {
                // Rank already covers the parcel's land line: highlight a crisp gold
                // boundary band along that edge so previewing still gives clear 3D feedback.
                var r = _sim.Footprint;
                strip = def.edge == 'W' ? new FootprintRect(r.MinX, Mathf.Min(r.MaxX, r.MinX + 2.0f), r.MinZ, r.MaxZ)
                    : def.edge == 'E' ? new FootprintRect(Mathf.Max(r.MinX, r.MaxX - 2.0f), r.MaxX, r.MinZ, r.MaxZ)
                    : new FootprintRect(r.MinX, r.MaxX, r.MinZ, Mathf.Min(r.MaxZ, r.MinZ + 2.0f));
            }
            // Translucent gold fill over the exact gain strip (or unlock boundary band).
            var fillMat = new Material(Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Standard"));
            _previewFillMat = fillMat;
            fillMat.SetColor("_BaseColor", new Color(0.98f, 0.78f, 0.28f, unlockOnly ? 0.24f : 0.36f));
            if (fillMat.HasProperty("_Color")) fillMat.SetColor("_Color", new Color(0.98f, 0.78f, 0.28f, unlockOnly ? 0.24f : 0.36f));
            MakeTransparent(fillMat, 2950);
            var fill = Prim(PrimitiveType.Cube, _previewGroup,
                new Vector3(strip.CentreX, 0.04f, strip.CentreZ),
                new Vector3(strip.Width, 0.06f, strip.Depth), Color.white, "PreviewFill");
            fill.GetComponent<Renderer>().material = fillMat;
            Destroy(fill.GetComponent<Collider>());
            // Gold outline bars + corner posts with ball finials.
            void Bar(Vector3 pos, Vector3 scale)
            {
                var b = Prim(PrimitiveType.Cube, _previewGroup, pos, scale, GoldMat, "PreviewEdge");
                Destroy(b.GetComponent<Collider>());
            }
            float w = strip.Width, d = strip.Depth;
            Bar(new Vector3(strip.CentreX, 0.09f, strip.MinZ + 0.07f), new Vector3(w, 0.14f, 0.16f));
            Bar(new Vector3(strip.CentreX, 0.09f, strip.MaxZ - 0.07f), new Vector3(w, 0.14f, 0.16f));
            Bar(new Vector3(strip.MinX + 0.07f, 0.09f, strip.CentreZ), new Vector3(0.16f, 0.14f, d));
            Bar(new Vector3(strip.MaxX - 0.07f, 0.09f, strip.CentreZ), new Vector3(0.16f, 0.14f, d));
            foreach (float cx in new[] { strip.MinX + 0.12f, strip.MaxX - 0.12f })
                foreach (float cz in new[] { strip.MinZ + 0.12f, strip.MaxZ - 0.12f })
                {
                    var post = Prim(PrimitiveType.Cube, _previewGroup, new Vector3(cx, 0.65f, cz),
                        new Vector3(0.15f, 1.3f, 0.15f), CandyRed, "PreviewPost");
                    Destroy(post.GetComponent<Collider>());
                    var ball = Prim(PrimitiveType.Sphere, _previewGroup, new Vector3(cx, 1.38f, cz),
                        Vector3.one * 0.24f, GoldMat, "PreviewFinial");
                    Destroy(ball.GetComponent<Collider>());
                }
            // Name board at the strip's street-side edge (fits cleanly inside 3m parcels).
            var board = Prim(PrimitiveType.Cube, _previewGroup,
                new Vector3(strip.CentreX, 1.48f, strip.MaxZ - 0.25f),
                new Vector3(2.50f, 0.70f, 0.09f), CandyRed, "PreviewBoard");
            Destroy(board.GetComponent<Collider>());
            FixedBoardText(_previewGroup, new Vector3(strip.CentreX, 1.58f, strip.MaxZ - 0.19f),
                def.name.ToUpperInvariant() + "  $" + def.cost.ToString("N0"), 0.048f, CreamBright);
            FixedBoardText(_previewGroup, new Vector3(strip.CentreX, 1.30f, strip.MaxZ - 0.19f),
                unlockOnly ? "+2 fixtures · +2 customers"
                           : "+" + gain.ToString("0") + " m² · +2 fixtures · +2 customers", 0.036f, GoldMat);
        }

        // ------------------------------------------------------------ build moment
        float _buildMomentT = -1f;
        FootprintRect _buildStrip;
        Transform _buildFlash;
        Material _buildFlashMat;

        void OnSectionBuiltView(SectionId id)
        {
            // The sim already extended the footprint; rebuild architecture on
            // it and celebrate over the strip that was just gained.
            var (_, strip, _) = _sim.SectionPreview(id); // gain is 0 now; strip recomputed below
            _buildStrip = strip;
            BuildFloor();
            BuildDressing();
            FitCamera();
            BuildSectionPads();
            SetSectionPreview(null);
            _buildMomentT = 0f;
            if (_buildFlash != null) Destroy(_buildFlash.gameObject);
            _buildFlash = new GameObject("BuildMoment").transform;
            _buildFlash.SetParent(_root, false);
            PlacementConfirmed?.Invoke(new Vector3(_sim.Footprint.CentreX, 0, _sim.Footprint.CentreZ));
        }

        void Expansion282Frame(float dt)
        {
            TickFrontWall(dt);
            if (_buildMomentT < 0f) return;
            _buildMomentT += dt;
            float t = _buildMomentT / 1.1f;
            if (t >= 1f)
            {
                _buildMomentT = -1f;
                if (_buildFlash != null) Destroy(_buildFlash.gameObject);
                if (_buildFlashMat != null) { Destroy(_buildFlashMat); _buildFlashMat = null; }
                _buildFlash = null;
                return;
            }
            // Rising gold corner posts + a fading flash slab over the whole
            // (new) footprint edge strip: simple, readable, gone in ~1 s.
            if (_buildFlash != null && _buildFlash.childCount == 0)
            {
                var r = _sim.Footprint;
                if (_buildFlashMat != null) Destroy(_buildFlashMat);
                var mat = new Material(Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Standard"));
                _buildFlashMat = mat;
                mat.SetColor("_BaseColor", new Color(1f, 0.85f, 0.4f, 0.35f));
                if (mat.HasProperty("_Color")) mat.SetColor("_Color", new Color(1f, 0.85f, 0.4f, 0.35f));
                MakeTransparent(mat, 2960);
                var slab = Prim(PrimitiveType.Cube, _buildFlash,
                    new Vector3(r.CentreX, 0.06f, r.CentreZ),
                    new Vector3(r.Width, 0.08f, r.Depth), Color.white, "BuildFlash");
                slab.GetComponent<Renderer>().material = mat;
                Destroy(slab.GetComponent<Collider>());
                foreach (float cx in new[] { r.MinX + 0.15f, r.MaxX - 0.15f })
                    foreach (float cz in new[] { r.MinZ + 0.15f, r.MaxZ - 0.15f })
                    {
                        var post = Prim(PrimitiveType.Cube, _buildFlash, new Vector3(cx, 0.8f, cz),
                            new Vector3(0.16f, 1.6f, 0.16f), GoldMat, "BuildPost");
                        Destroy(post.GetComponent<Collider>());
                    }
            }
            if (_buildFlash != null)
            {
                float rise = Mathf.SmoothStep(0f, 1f, Mathf.Min(1f, t * 1.6f));
                _buildFlash.localScale = new Vector3(1f, rise, 1f);
                foreach (var rend in _buildFlash.GetComponentsInChildren<Renderer>())
                {
                    var c = rend.material.color;
                    c.a = rend.gameObject.name == "BuildFlash" ? 0.35f * (1f - t) : 1f - t * t;
                    rend.material.color = c;
                    if (rend.material.HasProperty("_BaseColor")) rend.material.SetColor("_BaseColor", c);
                }
            }
        }

        // ------------------------------------------------------------ front-wall cutaway
        readonly Dictionary<Renderer, (Material mat, Color col)> _frontBaseColors = new Dictionary<Renderer, (Material, Color)>();
        readonly List<Material> _frontClonedMats = new List<Material>();
        float _frontAlpha = -1f; // -1 = uninitialised (snap on first tick)

        void DisposeExpansion282Materials()
        {
            if (_previewFillMat != null) { Destroy(_previewFillMat); _previewFillMat = null; }
            if (_buildFlashMat != null) { Destroy(_buildFlashMat); _buildFlashMat = null; }
            foreach (var m in _frontClonedMats) if (m != null) Destroy(m);
            _frontClonedMats.Clear();
            _frontBaseColors.Clear();
        }

        /// <summary>Clone front-group materials into transparent variants and
        /// record base colours, so the fade never touches shared interior
        /// materials. Called at the end of BuildExterior.</summary>
        void PrepareFrontFade()
        {
            foreach (var m in _frontClonedMats) if (m != null) Destroy(m);
            _frontClonedMats.Clear();
            _frontBaseColors.Clear();
            if (_frontGroup == null) return;
            foreach (var rend in _frontGroup.GetComponentsInChildren<Renderer>(true))
            {
                var tm = rend.GetComponent<TextMesh>();
                if (tm != null) continue; // sign lettering fades via TextMesh.color
                var src = rend.sharedMaterial;
                if (src == null) continue;
                var mat = new Material(src);
                MakeTransparent(mat);
                rend.sharedMaterial = mat;
                _frontClonedMats.Add(mat);
                var baseCol = src.HasProperty("_BaseColor") ? src.GetColor("_BaseColor") : src.color;
                _frontBaseColors[rend] = (mat, baseCol);
            }
            _frontAlpha = -1f;
            _exteriorColorKey28 = ""; // repaint sandbox colours into the registry next tick
        }

        /// <summary>Exterior-colour painting (StoreViewSign28) records its
        /// chosen colour here so the fade multiplies the right base.</summary>
        internal void NoteFrontBaseColor(Renderer rend, Color c)
        {
            if (rend != null && _frontBaseColors.TryGetValue(rend, out var entry))
                _frontBaseColors[rend] = (entry.mat, c);
        }

        public float FrontWallAlphaNow => Mathf.Max(0f, _frontAlpha);

        void TickFrontWall(float dt)
        {
            if (_frontGroup == null || _sim == null) return;
            float target = CameraMath.FrontWallAlpha(_zoom, ExteriorView);
            if (_frontAlpha < 0f) _frontAlpha = target;
            else _frontAlpha = Mathf.MoveTowards(_frontAlpha, target, dt * 2.6f);
            bool show = _frontAlpha > 0.004f;
            if (_frontGroup.gameObject.activeSelf != show) _frontGroup.gameObject.SetActive(show);
            if (!show) return;
            foreach (var kv in _frontBaseColors)
            {
                if (kv.Key == null || kv.Value.mat == null) continue;
                var c = kv.Value.col;
                c.a = kv.Value.col.a * _frontAlpha;
                kv.Value.mat.color = c;
                if (kv.Value.mat.HasProperty("_BaseColor")) kv.Value.mat.SetColor("_BaseColor", c);
            }
            foreach (var tm in _frontGroup.GetComponentsInChildren<TextMesh>(true))
            {
                var c = tm.color;
                if (Mathf.Abs(c.a - _frontAlpha) > 0.004f) { c.a = _frontAlpha; tm.color = c; }
            }
        }

        // ------------------------------------------------------------ facade detail
        /// <summary>Baron Deco storefront detail over the facade segments:
        /// pilasters with gold capitals, shop windows with gold mullions and
        /// cream glass, a striped fixed canopy over the entrance, and a
        /// burgundy plinth. All fixed geometry inside the front group, so it
        /// fades with the cutaway and widens with the footprint.</summary>
        void BuildFacadeDetail282(FootprintRect r, float frontZ, Vec2 door)
        {
            if (_frontGroup == null) return;
            var burgundy = new Color(0.35f, 0.07f, 0.13f);
            var glass = new Color(0.98f, 0.88f, 0.66f); // warm lit shop window, not grey slab
            float z = frontZ + 0.26f;
            // Plinth + gold string course along the whole front.
            var plinth = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(r.CentreX, 0.22f, z),
                new Vector3(r.Width, 0.44f, 0.1f), burgundy, "FacadePlinth");
            Destroy(plinth.GetComponent<Collider>());
            var course = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(r.CentreX, 2.72f, z),
                new Vector3(r.Width, 0.12f, 0.1f), GoldMat, "FacadeCourse");
            Destroy(course.GetComponent<Collider>());
            // Pilasters every ~2.75 m, skipping the entrance gap.
            for (float x = r.MinX + 0.35f; x <= r.MaxX - 0.3f; x += 2.75f)
            {
                if (Mathf.Abs(x - door.x) < 1.9f) continue;
                var pil = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x, 1.6f, z),
                    new Vector3(0.34f, 3.2f, 0.12f), burgundy, "FacadePilaster");
                Destroy(pil.GetComponent<Collider>());
                var cap = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x, 3.02f, z + 0.02f),
                    new Vector3(0.46f, 0.16f, 0.16f), GoldMat, "FacadeCapital");
                Destroy(cap.GetComponent<Collider>());
                var foot = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x, 0.52f, z + 0.02f),
                    new Vector3(0.46f, 0.16f, 0.16f), GoldMat, "FacadePilasterFoot");
                Destroy(foot.GetComponent<Collider>());
            }
            // Shop windows between pilasters, either side of the door.
            for (float x = r.MinX + 1.72f; x <= r.MaxX - 1.2f; x += 2.75f)
            {
                if (Mathf.Abs(x - door.x) < 2.4f) continue;
                var frame = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x, 1.55f, z),
                    new Vector3(1.9f, 1.9f, 0.08f), GoldMat, "WindowFrame");
                Destroy(frame.GetComponent<Collider>());
                var pane = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x, 1.55f, z + 0.03f),
                    new Vector3(1.74f, 1.74f, 0.05f), glass, "WindowGlass");
                // Phase 4: the shop window glows from inside, with shelf
                // silhouettes against the light — not a flat cream slab.
                pane.GetComponent<Renderer>().material = LowPoly.LowPolyPalette.EmissiveMat(
                    new Color(0.99f, 0.90f, 0.70f), new Color(0.62f, 0.46f, 0.24f));
                Destroy(pane.GetComponent<Collider>());
                foreach (float sy in new[] { 1.05f, 1.55f, 2.05f })
                {
                    var shelfLine = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x, sy, z + 0.065f),
                        new Vector3(1.56f, 0.07f, 0.03f), burgundy, "WindowShelfLine");
                    Destroy(shelfLine.GetComponent<Collider>());
                    for (int gi = 0; gi < 4; gi++)
                    {
                        var goods = Prim(PrimitiveType.Cube, _frontGroup,
                            new Vector3(x - 0.58f + gi * 0.39f, sy + 0.17f, z + 0.065f),
                            new Vector3(0.24f, 0.27f, 0.03f),
                            gi % 2 == 0 ? CandyRed : GoldMat, "WindowGoods");
                        Destroy(goods.GetComponent<Collider>());
                    }
                }
                var crossbar = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x, 1.55f, z + 0.07f),
                    new Vector3(1.74f, 0.07f, 0.04f), GoldMat, "WindowCrossbar");
                Destroy(crossbar.GetComponent<Collider>());
                foreach (float off in new[] { -0.44f, 0.44f })
                {
                    var mull = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x + off, 1.55f, z + 0.06f),
                        new Vector3(0.07f, 1.74f, 0.04f), GoldMat, "WindowMullion");
                    Destroy(mull.GetComponent<Collider>());
                }
                var sill = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(x, 0.55f, z + 0.05f),
                    new Vector3(2.0f, 0.1f, 0.14f), CreamBright, "WindowSill");
                Destroy(sill.GetComponent<Collider>());
            }
            // Entrance canopy: candy/gold striped fixed awning over the door.
            for (int i = 0; i < 7; i++)
            {
                var stripe = Prim(PrimitiveType.Cube, _frontGroup,
                    new Vector3(door.x - 1.8f + i * 0.6f, 2.62f, frontZ + 0.72f),
                    new Vector3(0.6f, 0.09f, 1.25f), i % 2 == 0 ? CandyRed : CreamBright, "CanopyStripe");
                stripe.transform.localRotation = Quaternion.Euler(16f, 0, 0);
                Destroy(stripe.GetComponent<Collider>());
            }
            var canopyEdge = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(door.x, 2.42f, frontZ + 1.28f),
                new Vector3(4.2f, 0.16f, 0.07f), GoldMat, "CanopyEdge");
            Destroy(canopyEdge.GetComponent<Collider>());
            // Door surround: burgundy posts + gold lintel.
            foreach (float sx in new[] { -1.7f, 1.7f })
            {
                var post = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(door.x + sx, 1.35f, z),
                    new Vector3(0.3f, 2.7f, 0.14f), burgundy, "DoorPost");
                Destroy(post.GetComponent<Collider>());
            }
            var lintel = Prim(PrimitiveType.Cube, _frontGroup, new Vector3(door.x, 2.78f, z),
                new Vector3(3.7f, 0.2f, 0.16f), GoldMat, "DoorLintel");
            Destroy(lintel.GetComponent<Collider>());
        }
    }
}
