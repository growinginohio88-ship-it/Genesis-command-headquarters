using System.Collections.Generic;
using RetailBaron.Simulation;
using RetailBaron.Store.LowPoly;
using UnityEngine;
using UnityEngine.Rendering;

namespace RetailBaron.Store
{
    /// <summary>
    /// RB-2.8.2 Phase 4 — buildable lighting, view half. Fixtures are
    /// original Baron Deco geometry (LowPolyKit, shared palette): candy-red
    /// enamel pendant with gold rim, crowned wall sconce, two-ring candle
    /// chandelier, crowned street-lamp upgrade. Each placed fixture
    /// genuinely lights the store three ways, capped for mobile:
    ///   1. emissive bulbs/shades (free, always on);
    ///   2. a fake light pool on the floor — a fixed horizontal disc,
    ///      never billboarded, sized to the fixture's coverage radius;
    ///   3. at most <see cref="MaxRealtimeLights"/> real point lights
    ///      (chandeliers first, then pendants/sconces), no shadows —
    ///      URP forward+ per-object light cost is the mobile budget, and
    ///      six warm points over emissive+pools read as a lit store
    ///      without paying for twenty.
    /// On top, global grading follows coverage: sun + ambient + floor tint
    /// are EXACTLY today's values at the unlit neutral (level 50) and warm
    /// up as coverage grows — the before/after is visible in one glance.
    /// </summary>
    public partial class StoreView
    {
        public const int MaxRealtimeLights = 6;
        const float CeilingY = 2.58f; // wall top is 2.6 m (BuildImperialDressing)

        readonly Dictionary<int, GameObject> _lightViews = new Dictionary<int, GameObject>();
        readonly List<Transform> _pendantBodies = new List<Transform>();
        readonly List<Light> _lightRig = new List<Light>();
        GameObject _anchorDiscs;
        // Global grading bases (captured once; neutral level restores them).
        bool _gradeCaptured;
        Color _ambSky, _ambEquator, _ambGround;
        float _gradeLevel = -1f;

        static readonly Color BulbWarm = new Color(1f, 0.86f, 0.58f);
        static Material _poolMat, _poolMatGrand, _washMat;
        static Texture2D _poolTex;

        /// <summary>Soft radial falloff so pools read as light, not decals
        /// with a hard rim (Phase 4 frame iteration).</summary>
        static Texture2D PoolTexture()
        {
            if (_poolTex != null) return _poolTex;
            const int N = 128;
            _poolTex = new Texture2D(N, N, TextureFormat.RGBA32, false)
            { wrapMode = TextureWrapMode.Clamp };
            var px = new Color[N * N];
            for (int y = 0; y < N; y++)
                for (int x = 0; x < N; x++)
                {
                    float dx = (x + 0.5f) / N * 2f - 1f;
                    float dy = (y + 0.5f) / N * 2f - 1f;
                    float d = Mathf.Sqrt(dx * dx + dy * dy);
                    float a = Mathf.Clamp01(1f - d);
                    a = a * a * (3f - 2f * a); // smoothstep falloff
                    px[y * N + x] = new Color(1f, 1f, 1f, a);
                }
            _poolTex.SetPixels(px);
            _poolTex.Apply();
            return _poolTex;
        }

        static Material PoolMaterial(bool grand)
        {
            if (grand && _poolMatGrand != null) return _poolMatGrand;
            if (!grand && _poolMat != null) return _poolMat;
            var shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var m = new Material(shader) { name = grand ? "LightPoolGrand" : "LightPool" };
            var tint = new Color(1f, 0.84f, 0.48f, grand ? 0.44f : 0.34f);
            m.color = tint;
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", tint);
            if (m.HasProperty("_BaseMap")) m.SetTexture("_BaseMap", PoolTexture());
            if (m.HasProperty("_EmissionColor")) m.SetColor("_EmissionColor", new Color(0.44f, 0.27f, 0.08f));
            if (m.HasProperty("_EmissionMap")) m.SetTexture("_EmissionMap", PoolTexture());
            m.EnableKeyword("_EMISSION");
            if (m.HasProperty("_Surface")) m.SetFloat("_Surface", 1f);
            if (m.HasProperty("_Blend")) m.SetFloat("_Blend", 0f);
            if (m.HasProperty("_SrcBlend")) m.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha);
            if (m.HasProperty("_DstBlend")) m.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
            if (m.HasProperty("_ZWrite")) m.SetInt("_ZWrite", 0);
            m.SetOverrideTag("RenderType", "Transparent");
            m.renderQueue = 2850; // over the floor, under the build grid overlay
            if (grand) _poolMatGrand = m; else _poolMat = m;
            return m;
        }

        static Material WashMaterial()
        {
            if (_washMat != null) return _washMat;
            var m = PoolMaterial(false);
            _washMat = new Material(m) { name = "SconceWash" };
            var tint = new Color(1f, 0.84f, 0.56f, 0.13f);
            _washMat.color = tint;
            if (_washMat.HasProperty("_BaseColor")) _washMat.SetColor("_BaseColor", tint);
            return _washMat;
        }

        // ------------------------------------------------------------ sync
        void BindLighting()
        {
            if (_sim == null) return;
            _sim.OnLightingChanged -= RefreshLightingViews;
            _sim.OnLightingChanged += RefreshLightingViews;
            RefreshLightingViews();
        }

        void UnbindLighting()
        {
            if (_sim != null) _sim.OnLightingChanged -= RefreshLightingViews;
        }

        void ClearLightingViews()
        {
            foreach (var kv in _lightViews) if (kv.Value != null) Destroy(kv.Value);
            _lightViews.Clear();
            _pendantBodies.Clear();
            _lightRig.Clear(); // rig objects died with the old root
            if (_anchorDiscs != null) { Destroy(_anchorDiscs); _anchorDiscs = null; }
            _gradeLevel = -1f;
        }

        /// <summary>Rebuild placed-fixture views + realtime rig from the
        /// sim. Fixtures are few (≤ ~30 anchors) and changes are
        /// player-paced, so a clean rebuild beats incremental sync —
        /// the same discipline as BuildDressing.</summary>
        public void RefreshLightingViews()
        {
            if (_sim == null || _root == null) return;
            foreach (var kv in _lightViews) if (kv.Value != null) Destroy(kv.Value);
            _lightViews.Clear();
            _pendantBodies.Clear();
            var placed = new List<LightFixture>();
            foreach (var f in _sim.Lights)
            {
                if (!f.placed) continue;
                var pos = _sim.LightPosition(f);
                if (!pos.HasValue) continue;
                var go = BuildLightFixture(f.Kind, pos.Value);
                go.transform.SetParent(_root, false);
                // Tap target for Build-mode Move/Sell (HUD popup).
                var tt = go.AddComponent<TapTarget>();
                tt.kind = TapTarget.Kind.Light;
                tt.light = f;
                var col = go.AddComponent<BoxCollider>();
                col.center = new Vector3(0f, f.Def.exterior ? 1.6f : 2.1f, 0f);
                col.size = new Vector3(0.9f, 1.1f, 0.9f);
                _lightViews[f.id] = go;
                placed.Add(f);
            }
            AssignRealtimeLights(placed);
            TickCeilingLightCutaway();
            _gradeLevel = -1f; // grading re-applies next frame
        }

        /// <summary>RB-2.8.3: overhead ceiling pendant domes auto-cutaway during
        /// standard overhead gameplay so they never clutter the shopping floor
        /// with dozens of floating discs, while keeping their warm floor LightPools,
        /// realtime point lights, chandeliers, sconces, and street lamps 100% visible.
        /// Pendants immediately reappear in Build mode, Exterior view, or close zoom.</summary>
        void TickCeilingLightCutaway()
        {
            bool showPendants = LayoutMode || ExteriorView || _zoom >= 1.18f;
            for (int i = _pendantBodies.Count - 1; i >= 0; i--)
            {
                var body = _pendantBodies[i];
                if (body == null) { _pendantBodies.RemoveAt(i); continue; }
                if (body.gameObject.activeSelf != showPendants)
                    body.gameObject.SetActive(showPendants);
            }
        }

        void AssignRealtimeLights(List<LightFixture> placed)
        {
            // Rig lives under the store root; rebuild lazily after Rebuild.
            _lightRig.RemoveAll(l => l == null);
            while (_lightRig.Count < MaxRealtimeLights)
            {
                var go = new GameObject("BaronPointLight" + _lightRig.Count);
                go.transform.SetParent(_root, false);
                var light = go.AddComponent<Light>();
                light.type = LightType.Point;
                light.shadows = LightShadows.None; // pools carry the grounding
                light.color = BulbWarm;
                light.enabled = false;
                _lightRig.Add(light);
            }
            // Chandeliers first (biggest radius), then pendants, sconces;
            // street lamps are emissive+pool only (outdoor daylight).
            placed.Sort((a, b) => b.Def.radius.CompareTo(a.Def.radius));
            int slot = 0;
            foreach (var f in placed)
            {
                if (slot >= MaxRealtimeLights) break;
                if (f.Def.exterior) continue;
                var pos = _sim.LightPosition(f);
                if (!pos.HasValue) continue;
                var light = _lightRig[slot++];
                light.transform.localPosition = new Vector3(pos.Value.x,
                    f.Kind == LightKind.Sconce ? 2.05f : 2.28f, pos.Value.z);
                light.range = f.Def.radius * 1.85f;
                light.intensity = f.Kind == LightKind.Chandelier ? 8.5f
                    : f.Kind == LightKind.Pendant ? 5.2f : 3.6f;
                light.enabled = true;
            }
            for (; slot < _lightRig.Count; slot++) _lightRig[slot].enabled = false;
        }

        // ------------------------------------------------------------ grading
        /// <summary>Sun multiplier from lighting level: cool/dimmed indoor daylight
        /// at unlit neutral (0.68x) warming cleanly to bright golden 1.06x when
        /// grandly lit — dramatic before/after contrast without blowing shelves white.</summary>
        public static float LightingSunMult(float level01) =>
            level01 <= 0.5f ? Mathf.Lerp(0.62f, 0.68f, level01 * 2f)
                            : Mathf.Lerp(0.68f, 1.06f, (level01 - 0.5f) * 2f);

        /// <summary>Floor tint from lighting level: exact white at unlit neutral
        /// (preserves tier floor-colour contracts), warming to golden-cream when lit.</summary>
        public static Color LightingFloorTint(float level01) =>
            level01 <= 0.5f
                ? Color.Lerp(new Color(0.93f, 0.91f, 0.90f), Color.white, level01 * 2f)
                : Color.Lerp(Color.white, new Color(1.10f, 1.02f, 0.88f), (level01 - 0.5f) * 2f);

        void TickLightingGrade()
        {
            if (_sim == null) return;
            float level = _sim.LightingLevel01;
            if (!_gradeCaptured)
            {
                _ambSky = RenderSettings.ambientSkyColor;
                _ambEquator = RenderSettings.ambientEquatorColor;
                _ambGround = RenderSettings.ambientGroundColor;
                _gradeCaptured = true;
            }
            if (Mathf.Approximately(level, _gradeLevel)) return;
            _gradeLevel = level;
            float warm = Mathf.Clamp01((level - 0.5f) * 2f); // 0 unlit → 1 grand
            var tint = Color.Lerp(new Color(0.76f, 0.82f, 0.94f), new Color(1.09f, 1.01f, 0.89f), warm);
            float mult = Mathf.Lerp(0.70f, 1.08f, warm);
            RenderSettings.ambientSkyColor = _ambSky * tint * mult;
            RenderSettings.ambientEquatorColor = _ambEquator * tint * mult;
            RenderSettings.ambientGroundColor = _ambGround * tint * Mathf.Lerp(0.74f, 1.05f, warm);
            if (_floorMat != null)
                _floorMat.color = _floorBase * FloorTintForCleanliness(_sim.Cleanliness)
                    * LightingFloorTint(level);
        }

        // ------------------------------------------------------------ fixture models
        /// <summary>One fixture at a world anchor (root at floor level).
        /// Also used for the placement ghost.</summary>
        public GameObject BuildLightFixture(LightKind kind, Vec2 pos)
        {
            var root = new GameObject("Light_" + kind);
            root.transform.localPosition = new Vector3(pos.x, 0f, pos.z);
            var t = root.transform;
            switch (kind)
            {
                case LightKind.Pendant: BuildPendant(t); break;
                case LightKind.Chandelier: BuildChandelier(t); break;
                case LightKind.Sconce: BuildSconce(t, pos); break;
                default: BuildStreetLampUpgrade(t); break;
            }
            // Fixtures are light sources: no cast shadows (the pendant rim
            // otherwise stamps a gold ring shadow on the floor — Phase 4
            // frame iteration). Pools carry the grounding.
            foreach (var r in root.GetComponentsInChildren<MeshRenderer>())
                r.shadowCastingMode = ShadowCastingMode.Off;
            return root;
        }

        static Material BulbMat() => LowPolyPalette.EmissiveMat(
            new Color(1f, 0.90f, 0.66f), new Color(1.5f, 1.12f, 0.62f));

        void LightPool(Transform t, float radius, bool grand)
        {
            // Fixed horizontal quad with radial falloff — never billboards.
            var pool = Prim(PrimitiveType.Quad, t, new Vector3(0f, 0.035f, 0f),
                new Vector3(radius * 2f, radius * 2f, 1f), Color.white, "LightPool");
            pool.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            var r = pool.GetComponent<MeshRenderer>();
            r.material = PoolMaterial(grand);
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
            Destroy(pool.GetComponent<Collider>());
        }

        void BuildPendant(Transform t)
        {
            var gold = LowPolyPalette.GoldMat;
            var candy = LowPolyPalette.Mat(LowPolyPalette.Candy);
            // Group hanging fixture parts under PendantBody so overhead gameplay
            // cutaway hides the ceiling saucer cleanly while leaving LightPool active.
            var body = new GameObject("PendantBody").transform;
            body.SetParent(t, false);
            _pendantBodies.Add(body);
            // Refined Baron Deco pendant proportions (sleeker 0.30m shade).
            LowPolyKit.CylPart(body, "PendantRose", gold, new Vector3(0f, CeilingY, 0f), 0.08f, 0.11f, 0.06f, 12);
            LowPolyKit.CylPart(body, "PendantRod", LowPolyPalette.Mat(LowPolyPalette.BurgundyShadow),
                new Vector3(0f, 2.44f, 0f), 0.016f, 0.016f, 0.26f, 8);
            LowPolyKit.CylPart(body, "PendantShade", candy, new Vector3(0f, 2.24f, 0f), 0.15f, 0.30f, 0.20f, 18);
            LowPolyKit.TorusPart(body, "PendantRim", gold, new Vector3(0f, 2.14f, 0f),
                0.30f, 0.018f, default, new Vector3(90f, 0f, 0f), 24, 6);
            LowPolyKit.CylPart(body, "PendantShadeInner",
                LowPolyPalette.EmissiveMat(new Color(1f, 0.92f, 0.74f), new Color(0.85f, 0.62f, 0.30f)),
                new Vector3(0f, 2.17f, 0f), 0.09f, 0.28f, 0.04f, 18);
            var bulb = LowPolyKit.EllipsoidPart(body, "PendantBulb", BulbMat(),
                new Vector3(0f, 2.08f, 0f), new Vector3(0.14f, 0.18f, 0.14f));
            bulb.GetComponent<MeshRenderer>().shadowCastingMode = ShadowCastingMode.Off;
            LightPool(t, LightingCatalog.Def(LightKind.Pendant).radius * 0.88f, false);
        }

        void BuildChandelier(Transform t)
        {
            var gold = LowPolyPalette.GoldMat;
            var burg = LowPolyPalette.Mat(LowPolyPalette.BurgundyShadow);
            var cream = LowPolyPalette.CreamMat;
            LowPolyKit.CylPart(t, "ChandelierRose", gold, new Vector3(0f, CeilingY, 0f), 0.11f, 0.16f, 0.08f, 12);
            LowPolyKit.CylPart(t, "ChandelierStem", burg, new Vector3(0f, 2.34f, 0f), 0.028f, 0.028f, 0.42f, 10);
            LowPolyKit.EllipsoidPart(t, "ChandelierHub", LowPolyPalette.Mat(LowPolyPalette.Candy),
                new Vector3(0f, 2.02f, 0f), new Vector3(0.22f, 0.30f, 0.22f));
            LowPolyKit.EllipsoidPart(t, "ChandelierFinial", gold,
                new Vector3(0f, 1.80f, 0f), new Vector3(0.11f, 0.16f, 0.11f));
            // Two candle rings: lower grand ring, upper smaller ring.
            Ring(t, 0.58f, 2.02f, 8, gold, cream);
            Ring(t, 0.38f, 2.30f, 6, gold, cream);
            // Crystal drops under the grand ring.
            var crystal = LowPolyPalette.EmissiveMat(new Color(0.94f, 0.96f, 1f),
                new Color(0.42f, 0.46f, 0.55f));
            for (int i = 0; i < 8; i++)
            {
                float a = i * Mathf.PI * 2f / 8f + 0.39f;
                LowPolyKit.EllipsoidPart(t, "ChandelierCrystal", crystal,
                    new Vector3(Mathf.Cos(a) * 0.58f, 1.88f, Mathf.Sin(a) * 0.58f),
                    new Vector3(0.055f, 0.11f, 0.055f));
            }
            LightPool(t, LightingCatalog.Def(LightKind.Chandelier).radius * 0.88f, true);
        }

        void Ring(Transform t, float radius, float y, int candles, Material gold, Material cream)
        {
            LowPolyKit.TorusPart(t, "ChandelierRing", gold, new Vector3(0f, y, 0f),
                radius, 0.028f, default, new Vector3(90f, 0f, 0f), 28, 6);
            for (int i = 0; i < candles; i++)
            {
                float a = i * Mathf.PI * 2f / candles;
                float x = Mathf.Cos(a) * radius, z = Mathf.Sin(a) * radius;
                // Curved arm from hub to ring, candle cup, candle, flame bulb.
                var arm = LowPolyKit.CylPart(t, "ChandelierArm", gold,
                    new Vector3(x * 0.55f, y - 0.07f, z * 0.55f), 0.016f, 0.016f, radius * 0.95f, 6);
                arm.transform.localRotation = Quaternion.LookRotation(
                    new Vector3(x, 0.16f, z).normalized) * Quaternion.Euler(90f, 0f, 0f);
                LowPolyKit.CylPart(t, "CandleCup", gold, new Vector3(x, y + 0.03f, z), 0.055f, 0.035f, 0.05f, 10);
                LowPolyKit.CylPart(t, "Candle", cream, new Vector3(x, y + 0.13f, z), 0.030f, 0.030f, 0.16f, 8);
                var flame = LowPolyKit.EllipsoidPart(t, "CandleFlame", BulbMat(),
                    new Vector3(x, y + 0.26f, z), new Vector3(0.055f, 0.10f, 0.055f));
                flame.GetComponent<MeshRenderer>().shadowCastingMode = ShadowCastingMode.Off;
            }
        }

        void BuildSconce(Transform t, Vec2 pos)
        {
            // Face into the room from the nearest wall (fixed mount).
            var r = _sim.Footprint;
            float dBack = pos.z - r.MinZ, dWest = pos.x - r.MinX, dEast = r.MaxX - pos.x;
            float yaw = dBack <= dWest && dBack <= dEast ? 0f : dWest <= dEast ? 90f : -90f;
            t.localRotation = Quaternion.Euler(0f, yaw, 0f);
            var gold = LowPolyPalette.GoldMat;
            var candy = LowPolyPalette.Mat(LowPolyPalette.Candy);
            // Crowned backplate, curved arm, mini shade, bulb, wall wash.
            LowPolyKit.BoxPart(t, "SconcePlate", LowPolyPalette.Mat(LowPolyPalette.BurgundyShadow),
                new Vector3(0f, 1.88f, 0.03f), new Vector3(0.20f, 0.52f, 0.05f));
            LowPolyKit.BoxPart(t, "SconcePlateTrim", gold,
                new Vector3(0f, 1.88f, 0.06f), new Vector3(0.15f, 0.46f, 0.02f));
            foreach (float fx in new[] { -0.07f, 0f, 0.07f })
                LowPolyKit.CylPart(t, "SconceCrownSpike", gold,
                    new Vector3(fx, 2.20f, 0.04f), 0.004f, 0.028f, 0.11f, 6);
            var arm = LowPolyKit.ArcPart(t, "SconceArm", gold,
                new Vector3(0f, 1.92f, 0.20f), 0.20f, 0.022f, -90f, 55f,
                new Vector3(0f, 90f, 0f));
            arm.transform.localRotation = Quaternion.Euler(0f, 90f, 0f);
            LowPolyKit.CylPart(t, "SconceShade", candy, new Vector3(0f, 2.06f, 0.34f), 0.065f, 0.21f, 0.18f, 16);
            LowPolyKit.TorusPart(t, "SconceRim", gold, new Vector3(0f, 1.975f, 0.34f),
                0.21f, 0.018f, default, new Vector3(90f, 0f, 0f), 20, 6);
            var bulb = LowPolyKit.EllipsoidPart(t, "SconceBulb", BulbMat(),
                new Vector3(0f, 1.94f, 0.34f), new Vector3(0.12f, 0.15f, 0.12f));
            bulb.GetComponent<MeshRenderer>().shadowCastingMode = ShadowCastingMode.Off;
            // Warm wash on the wall behind (fixed quad, no billboarding).
            var wash = LowPolyKit.CylPart(t, "SconceWash", WashMaterial(),
                new Vector3(0f, 1.92f, 0.045f), 0.85f, 0.85f, 0.012f, 24,
                new Vector3(90f, 0f, 0f));
            var wr = wash.GetComponent<MeshRenderer>();
            wr.shadowCastingMode = ShadowCastingMode.Off;
            wr.receiveShadows = false;
            LightPool(t, LightingCatalog.Def(LightKind.Sconce).radius * 0.80f, false);
        }

        void BuildStreetLampUpgrade(Transform t)
        {
            // The base post stands in BuildExterior; the upgrade crowns it:
            // bigger emissive globe, gold crown spikes, pavement pool.
            var gold = LowPolyPalette.GoldMat;
            var globe = LowPolyKit.EllipsoidPart(t, "LampCrownGlobe", BulbMat(),
                new Vector3(0f, 2.88f, 0f), new Vector3(0.46f, 0.52f, 0.46f));
            globe.GetComponent<MeshRenderer>().shadowCastingMode = ShadowCastingMode.Off;
            LowPolyKit.TorusPart(t, "LampCrownBand", gold, new Vector3(0f, 3.10f, 0f),
                0.24f, 0.035f, default, new Vector3(90f, 0f, 0f), 18, 6);
            for (int i = 0; i < 6; i++)
            {
                float a = i * Mathf.PI * 2f / 6f;
                LowPolyKit.CylPart(t, "LampCrownSpike", gold,
                    new Vector3(Mathf.Cos(a) * 0.22f, 3.24f, Mathf.Sin(a) * 0.22f),
                    0.006f, 0.045f, 0.24f, 6);
            }
            LowPolyKit.EllipsoidPart(t, "LampCrownBall", gold,
                new Vector3(0f, 3.38f, 0f), new Vector3(0.13f, 0.13f, 0.13f));
            var pool = Prim(PrimitiveType.Quad, t, new Vector3(0f, 0.045f, 0f),
                new Vector3(3.1f, 3.1f, 1f), Color.white, "LampPool");
            pool.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            var pr = pool.GetComponent<MeshRenderer>();
            pr.material = PoolMaterial(true);
            pr.shadowCastingMode = ShadowCastingMode.Off;
            pr.receiveShadows = false;
            Destroy(pool.GetComponent<Collider>());
        }

        // ------------------------------------------------------------ anchor discs (ghost)
        /// <summary>Glowing anchor discs while a light ghost is in hand:
        /// gold = free, dim red = taken, bright ring = current snap.
        /// Build-mode only, removed with the ghost.</summary>
        void RefreshAnchorDiscs(LightFixture ghost, int snapAnchor)
        {
            if (_anchorDiscs != null) { Destroy(_anchorDiscs); _anchorDiscs = null; }
            if (ghost == null || _sim == null || _root == null) return;
            _anchorDiscs = new GameObject("LightAnchors");
            _anchorDiscs.transform.SetParent(_root, false);
            var anchors = _sim.LightAnchorsFor(ghost.Kind);
            for (int i = 0; i < anchors.Count; i++)
            {
                bool taken = _sim.LightPlacementReason(ghost, i) != null && i != snapAnchor;
                var mat = LowPolyPalette.EmissiveMat(
                    taken ? new Color(0.45f, 0.16f, 0.14f) : new Color(0.98f, 0.80f, 0.38f),
                    taken ? new Color(0.20f, 0.05f, 0.04f) : new Color(0.85f, 0.62f, 0.22f));
                float y = ghost.Def.exterior ? 0.06f : ghost.Def.wall ? 1.88f : 2.52f;
                var disc = LowPolyKit.CylPart(_anchorDiscs.transform, "AnchorDisc", mat,
                    new Vector3(anchors[i].x, y, anchors[i].z),
                    i == snapAnchor ? 0.34f : 0.24f, i == snapAnchor ? 0.34f : 0.24f, 0.03f, 18,
                    ghost.Def.wall ? new Vector3(90f, 0f, 0f) : default);
                var rr = disc.GetComponent<MeshRenderer>();
                rr.shadowCastingMode = ShadowCastingMode.Off;
                rr.receiveShadows = false;
            }
        }
    }
}
