#pragma warning disable CS0162 // UseLowPoly is a compile-time switch keeping legacy 2D paths intact
using System;
using System.Collections.Generic;
using RetailBaron.Core;
using RetailBaron.Data;
using RetailBaron.Simulation;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;

namespace RetailBaron.Store
{
    /// <summary>
    /// Draws the store from the simulation every frame and turns taps into actions.
    /// Uses the art in <see cref="ArtCatalog"/> where it is set, and greybox shapes everywhere else.
    /// </summary>
    public partial class StoreView : MonoBehaviour
    {
        public GameLoop game;
        public ArtCatalog art;
        public Camera cam;

        [Header("Feel")]
        public float bobHeight = 0.07f;
        public float bobSpeed = 11f;
        public float turnSpeed = 12f;

        StoreSimulation _sim;
        Transform _root;
        GameObject _floor;
        Transform _register;
        Transform _regGroup;   // checkout group: register + Baron + cashiers, moves with the placed checkout
        readonly List<GameObject> _cashierFigures = new List<GameObject>();
        readonly Dictionary<Shelf, ShelfView> _shelves = new Dictionary<Shelf, ShelfView>();
        readonly Dictionary<Customer, PersonView> _customers = new Dictionary<Customer, PersonView>();
        readonly Dictionary<Stocker, PersonView> _stockers = new Dictionary<Stocker, PersonView>();
        readonly Dictionary<int, Stack<PersonView>> _shopperPool = new Dictionary<int, Stack<PersonView>>();
        int _builtTier;
        Transform _dressing;
        PersonAnimator _baronAnim;
        Light _sun;
        static readonly Color SunMorning = new Color(1f, 0.965f, 0.898f); // #FFF6E5
        static readonly Color SunEvening = new Color(1f, 0.79f, 0.54f);   // warm evening tint

        // ---- for the juice layer, HUD and town view ----
        public event Action<Shelf, int> ShelfTapped;     // shelf, units added (0 = couldn't afford or full)
        public event Action<bool> RegisterTapped;        // true if someone was scanned
        public PersonAnimator Baron => _baronAnim;
        public Transform Register => _register;
        public Transform Root => _root;
        public bool InputEnabled = true;
        public Vector3 World(Vec2 p) => (_root != null ? _root.position : Vector3.zero) + new Vector3(p.x, 0, p.z);
        public Transform ShelfTransform(Shelf s) => _shelves.TryGetValue(s, out var v) ? v.root.transform : null;
        public IReadOnlyList<GameObject> ShelfUnits(Shelf s) => _shelves.TryGetValue(s, out var v) ? v.units : null;
        public Transform CustomerTransform(Customer c) => _customers.TryGetValue(c, out var v) ? v.root.transform : null;

        class ShelfView
        {
            public GameObject root;
            public readonly List<GameObject> units = new List<GameObject>();
            public GameObject lowStockMarker;
            public GameObject trim;        // premium gold trim (Visual Pass)
            public GameObject imperial;    // shelf-tier dressing: gold posts + crest (rank/premium)
            public TextMesh tag;           // product name + price tag (Visual Pass)
            public Transform tagPivot;     // tag holder under the store root (fixed mount, 2.8.1)
            public string tagText = "";
        }

        class PersonView
        {
            public GameObject root;
            public Transform body;
            public GameObject basket;
            public GameObject bag;
            public Renderer mood;                 // greybox bubble (tinted)
            public GameObject moodGreen, moodYellow, moodRed; // art bubbles (swapped)
            public PersonAnimator anim;
            public float bob;
            public int lookKey;
            public GameObject mask;               // RB-W4: the thief's mask stripe (toggled per customer)
            public BoxCollider tapCollider;       // RB-W4: enabled only while this figure is a thief
        }

        // RB-W4 guards: one patrolling figure per hired guard.
        readonly List<PersonView> _guards = new List<PersonView>();
        readonly List<float> _guardHeadings = new List<float>();

        // FINAL-2.5 (W6 scan VFX-3): the manager's figure — one PersonView,
        // walked between waypoints by SyncManagerView.
        PersonView _managerView;
        Vector3 _managerPos;
        float _managerHeading;
        int _managerWaypoint;
        float _managerDwellT;

        // ---- shopper variety (2026-12-17): tint wash x scale jitter x carry prop, all derived
        // from the customer's Look seed so a pooled view re-dresses identically per customer.
        static readonly Color[] ShopperTints =
        {
            new Color(1f, 1f, 1f),              // natural
            new Color(1f, 0.82f, 0.75f),        // warm red wash
            new Color(0.78f, 0.9f, 1f),         // cool blue wash
            new Color(0.8f, 1f, 0.84f),         // mint wash
            new Color(1f, 0.92f, 0.7f),         // gold wash
            new Color(0.92f, 0.8f, 1f),         // violet wash
            new Color(1f, 0.85f, 0.95f),        // pink wash
            new Color(0.85f, 0.95f, 0.9f),      // sage wash
        };

        static void DressShopper(PersonView v, int look)
        {
            // LOWPOLY HOOK (2.7 workstream 2): low-poly shoppers carry REAL geometry +
            // palette variants — the whole-figure tint wash below must not flatten
            // them back into one tinted model. Only the scale jitter still applies.
            if (v.body != null && v.body.GetComponentInChildren<RetailBaron.Characters.Cast282Figure>() != null)
                return; // 2.8.2 cast: variant + proportions already applied at spawn
            if (v.body != null && v.body.GetComponentInChildren<LowPoly.LowPolyFigure>() != null)
            {
                v.root.transform.localScale = Vector3.one * (0.94f + ((look >> 4) % 5) * 0.03f);
                return;
            }
            // Scale jitter within believable bounds: 0.94 / 0.97 / 1.00 / 1.03 / 1.06
            float scale = 0.94f + ((look >> 4) % 5) * 0.03f;
            v.root.transform.localScale = Vector3.one * scale;
            // Colour wash over the model's own materials via a property block (no material copies).
            var tint = ShopperTints[(look >> 7) % ShopperTints.Length];
            if (v.body == null) return;
            var mpb = new MaterialPropertyBlock();
            foreach (var r in v.body.GetComponentsInChildren<Renderer>())
            {
                r.GetPropertyBlock(mpb);
                mpb.SetColor("_BaseColor", tint);
                mpb.SetColor("_Color", tint);
                r.SetPropertyBlock(mpb);
            }
        }

        // ------------------------------------------------------------------ lifecycle
        void Awake()
        {
            if (game == null) game = FindFirstObjectByType<GameLoop>();
            if (cam == null) cam = Camera.main;
        }

        void OnEnable() { if (game != null) game.SimChanged += Bind; }
        void OnDisable() { if (game != null) game.SimChanged -= Bind; RestoreShadowReach(); }
        void OnDestroy()
        {
            DisposeGridOverlayResources();
            DisposeExpansion282Materials();
            DisposeVisualPassMaterials();
            DisposeSign28Materials();
            DisposeTutorial28Materials();
        }
        void Start() { if (game != null && game.Sim != null) Bind(game.Sim); }

        void Bind(StoreSimulation sim)
        {
            if (_sim != null)
            {
                _sim.OnCustomerSpawned -= AddCustomer;
                _sim.OnCustomerSpawned -= OnCustomerArrivedView;
                _sim.OnCustomerLeft -= OnCustomerLeftView;
                _sim.OnCustomerLeft -= RemoveCustomer;
                _sim.OnShelfBuilt -= AddShelf;
                _sim.OnShelfAssigned -= OnShelfAssignedView;
                _sim.OnStockerHired -= AddStocker;
                _sim.OnTierUp -= OnTierUp;
                _sim.OnLayoutChanged -= RefreshLayoutVisuals;
                _sim.OnRegisterChanged -= RefreshRegisterVisibility;
                _sim.OnSectionBuilt -= OnSectionBuiltView;
                UnbindPhase3();
                UnbindLighting();
            }
            _sim = sim;
            Rebuild();
            ApplyBaronAge();
            EnsurePortrait28(); // RB-2.8 (#15): live 3D portrait stage
            _sim.OnCustomerSpawned += AddCustomer;
            _sim.OnCustomerSpawned += OnCustomerArrivedView;
            _sim.OnCustomerLeft += OnCustomerLeftView;
            _sim.OnCustomerLeft += RemoveCustomer;
            _sim.OnShelfBuilt += AddShelf;
            _sim.OnShelfAssigned += OnShelfAssignedView;
            _sim.OnStockerHired += AddStocker;
            _sim.OnTierUp += OnTierUp;
            _sim.OnLayoutChanged += RefreshLayoutVisuals;
            _sim.OnRegisterChanged += RefreshRegisterVisibility; // RB-2.8.1: blank-canvas till show/hide
            _sim.OnSectionBuilt += OnSectionBuiltView; // RB-2.8.2: expansion build moment
            BindPhase3(); // RB-2.8.2 Phase 3: turn-aways, messes, tier rebuilds
            BindLighting(); // RB-2.8.2 Phase 4: buildable lighting fixtures + grading
            RefreshLayoutVisuals();
            RefreshRegisterVisibility();
            RetailBaron.Core.BootProgress.Stage(0.9f, "Opening the doors…"); // RB-2.8 (#16)
        }

        void Rebuild()
        {
            if (_root != null) Destroy(_root.gameObject);
            _root = new GameObject("Store").transform;
            _root.SetParent(transform, false);
            _shelves.Clear(); _customers.Clear(); _stockers.Clear(); _shopperPool.Clear(); _cashierFigures.Clear();
            _guards.Clear(); _guardHeadings.Clear();
            ClearPhase3Views();
            ClearLightingViews();
            _managerView = null; // his root died with the old store root; SyncManagerView rebuilds him

            BuildFloor();
            BuildRegister();
            BuildDressing();
            foreach (var s in _sim.Shelves) AddShelf(s);
            foreach (var c in _sim.Customers) AddCustomer(c);
            foreach (var a in _sim.Stockers) AddStocker(a);
            FitCamera();
        }

        void OnTierUp(int tier) { BuildFloor(); BuildDressing(); FitCamera(); ApplyBaronAge(); }

        /// <summary>Positions the checkout group from the sim's checkout anchor (called on layout changes).</summary>
        public void RefreshRegisterTransform()
        {
            if (_regGroup == null || _sim == null) return;
            var c = _sim.CheckoutPos;
            _regGroup.localPosition = new Vector3(c.x, 0, c.z);
            _regGroup.localRotation = Quaternion.Euler(0, _sim.CheckoutRot * 90f, 0);
        }

        /// <summary>
        /// RB-2.8.1 (blank canvas): the checkout model exists only while a
        /// register is PLACED. On a new game (not bought yet, or bought and
        /// still in the tray) and after selling it, the whole RegisterGroup —
        /// counter, register, queue-zone tap target and the cashier figures
        /// standing at the till — is hidden, so no phantom till reads as
        /// pre-placed. The one exception is the placement ghost itself
        /// (GhostCheckout reuses this group as its visual): while the player
        /// is placing the register, the group shows as the ghost. Cashier
        /// figures stay hidden until placement even then (gated in Update /
        /// ExpansionFrame). Driven by OnRegisterChanged + layout refreshes +
        /// ghost begin/cancel/confirm, so buying, placing and selling all
        /// flip it the same beat. (The Baron himself stands at the entrance,
        /// not the till — there is no Baron-at-till figure to hide.)
        /// </summary>
        public void RefreshRegisterVisibility()
        {
            if (_regGroup == null) return;
            bool show = _sim != null && (_sim.RegisterPlaced || GhostCheckout);
            if (_regGroup.gameObject.activeSelf != show) _regGroup.gameObject.SetActive(show);
        }

        /// <summary>
        /// RB-2.8.1 (blank canvas): pre-placed view dressing — the props that
        /// read as decorations the player never bought — appears only once
        /// the store setup is done (first opening; SetupDone). Existing saves
        /// are grandfathered SetupDone=true, so a trading store keeps its
        /// dressing; a new game starts truly blank. Architecture is NOT
        /// gated: walls, floor finish, entrance frame/doors, exterior
        /// sign/facade/lot, town backdrop and the warehouse closet all stand
        /// from the start. Gated, exactly: entrance rug, door crest + halo,
        /// wall crests, entrance banners, marketing banners/awning, rank
        /// floor strips, runner carpet (BuildImperialDressing), and the
        /// Put() props — plants, bench, trash bin, ATM, wall lamp
        /// (BuildDressing) — plus their collision solids
        /// (StoreViewMovement281.BuildSolids281), so nothing invisible blocks
        /// the Baron on the blank floor. Player-placed decor and bought
        /// campaign props are never gated.
        /// </summary>
        bool DressingUnlocked281 => _sim != null && _sim.SetupDone;

        // ------------------------------------------------------------------ building
        static Color Hex(string hex, Color fallback) => ColorUtility.TryParseHtmlString(hex, out var c) ? c : fallback;

        static GameObject Prim(PrimitiveType type, Transform parent, Vector3 pos, Vector3 scale, Color color, string name)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().material.color = color;
            return go;
        }

        static GameObject Spawn(GameObject prefab, Transform parent, Vector3 pos, string name)
        {
            var go = Instantiate(prefab, parent, false);
            go.name = name;
            go.transform.localPosition = pos;
            return go;
        }

        void BuildFloor()
        {
            if (_floor != null) Destroy(_floor);
            var tier = _sim.TierDef;
            // RB-2.8 (#13/#14): the floor follows the EFFECTIVE size — sandbox
            // floor tiles visibly extend it beyond the tier's base size.
            // RB-2.8.2 Phase 2: and the footprint rectangle — owned parcels
            // extend it west/back/east. One rect drives floor, walls, facade.
            var rect = _sim.Footprint;
            var centre = new Vector3(rect.CentreX, 0, rect.CentreZ);
            var tile = art != null ? art.FloorTile(_sim.Tier) : null;
            if (tile != null)
            {
                _floor = new GameObject("Floor");
                _floor.transform.SetParent(_root, false);
                float ts = Mathf.Max(0.5f, art.floorTileSize);
                int nx = Mathf.CeilToInt(rect.Width / ts), nz = Mathf.CeilToInt(rect.Depth / ts);
                for (int ix = 0; ix < nx; ix++)
                    for (int iz = 0; iz < nz; iz++)
                        Spawn(tile, _floor.transform, new Vector3(
                            rect.MinX + (ix + 0.5f) * ts, 0, rect.MinZ + (iz + 0.5f) * ts), "Tile");
            }
            else _floor = Prim(PrimitiveType.Cube, _root, centre + Vector3.down * 0.05f, new Vector3(rect.Width, 0.1f, rect.Depth), Hex(tier.floorColorHex, Color.gray), "Floor");
            _builtTier = _sim.Tier;
            DressFloor(rect);
            ApplyFloorTint28();
        }

        /// <summary>RB-2.8 (#14 #3): the sandbox floor colour tints the
        /// floor — a visible change the moment the swatch is picked. Index 0
        /// is the classic floor (no tint). Wall/trim colours live with the
        /// exterior sign (StoreViewSign28.cs).</summary>
        public static readonly Color[] StoreColorTints28 =
        {
            Color.white, new Color(0.92f, 0.80f, 0.62f), new Color(0.72f, 0.82f, 0.95f),
            new Color(0.78f, 0.90f, 0.74f), new Color(0.95f, 0.76f, 0.72f), new Color(0.85f, 0.78f, 0.95f),
        };

        void ApplyFloorTint28()
        {
            if (_floor == null || _sim == null) return;
            int idx = Mathf.Clamp(_sim.Sandbox.FloorColor, 0, StoreColorTints28.Length - 1);
            var tint = StoreColorTints28[idx];
            var mpb = new MaterialPropertyBlock();
            foreach (var r in _floor.GetComponentsInChildren<Renderer>(true))
            {
                r.GetPropertyBlock(mpb);
                mpb.SetColor("_BaseColor", tint);
                mpb.SetColor("_Color", tint);
                r.SetPropertyBlock(mpb);
            }
        }

        /// <summary>RB-2.8 (#13/#14): rebuild the floor after a floor-tile
        /// purchase or a store-colour change, and refresh the layout grid.</summary>
        public void RebuildFloor28()
        {
            if (_sim == null || _root == null) return;
            BuildFloor();
            // A tile moves the walls as well as the floor; a repaint does not.
            var r = _sim.Footprint;
            if (_dressedSize != new Vector2(r.Width, r.Depth)) { BuildDressing(); FitCamera(); BuildSectionPads(); }
            RefreshLayoutVisuals();
        }

        void BuildRegister()
        {
            // The checkout is a placeable (Baron Engine — Placement): everything till-side
            // lives in one group positioned/rotated by the sim's checkout anchor.
            _regGroup = new GameObject("RegisterGroup").transform;
            _regGroup.SetParent(_root, false);
            RefreshRegisterTransform();
            var pos = Vector3.zero;
            // LOWPOLY HOOK (2.7 workstream 2, fix #5): the checkout is a true low-poly
            // counter with the register + card reader FIXED as its children — no
            // FaceCameraYaw billboard, no StackShear (see LowPoly/CheckoutModel.cs).
            _register = UseLowPoly
                ? BuildLowPolyCheckout(_regGroup)
                : (art != null && art.register != null)
                    ? Spawn(art.register, _regGroup, pos, "Register").transform
                    : Prim(PrimitiveType.Cube, _regGroup, pos + Vector3.up * 0.45f, new Vector3(1.6f, 0.9f, 0.7f), new Color(0.5f, 0.11f, 0.11f), "Register").transform;
            EnsureCollider(_register.gameObject);
            _register.gameObject.AddComponent<TapTarget>().kind = TapTarget.Kind.Register;

            // Queue zone: tapping anywhere on the line scans the front shopper.
            var q = Prim(PrimitiveType.Cube, _regGroup, new Vector3(-4.0f, 0.01f, 1.35f), new Vector3(5.6f, 0.02f, 1.6f), new Color(1, 1, 1, 0.05f), "QueueZone");
            q.GetComponent<Renderer>().enabled = false;
            q.AddComponent<TapTarget>().kind = TapTarget.Kind.Register;

            // BARON HOOK (2.7 workstream 5, #9): the Baron no longer stands by the
            // till — he spawns at the store ENTRANCE and greets from there, and he
            // is parented to the store ROOT, not the checkout group, so moving the
            // till in Build mode no longer drags him along. He is larger than life
            // (1.15x) — he is the face of the store. His home position and the
            // playable Baron loop live in StoreViewBaron.cs (BaronEntrancePos).
            var baronPos = BaronEntrancePos();
            // LOWPOLY HOOK (2.7 workstream 2, fixes #4/#15): the in-store Baron is a
            // true low-poly 3D model (LowPoly/BaronModel.cs), not a slice-stack puppet.
            // SmoothFigure is deliberately NOT run on it — welding would smooth away
            // the flat shading and mutate the kit's shared meshes.
            GameObject baron;
            var castBaron = RetailBaron.Characters.Cast282.Spawn("Baron", "baron", 0);
            if (castBaron != null)
            {
                baron = castBaron;
                baron.transform.SetParent(_root, false);
                baron.transform.localPosition = baronPos;
                baron.AddComponent<BaronRegistryMarker>();
                _baronAgeKey = -2; // 2.8.2 cast Baron: no age/outfit puppet swap
            }
            else if (UseLowPoly)
            {
                baron = BuildLowPolyBaron(_root, baronPos); // BARON HOOK (2.7 ws5, #9): root-parented, at the entrance
            }
            else
            {
                var baronPrefab = art != null && art.flat2D ? BaronPrefabForNow() : (art != null ? (art.baronHi != null ? art.baronHi : art.baron) : null);
                _baronPrefabUsed = baronPrefab;
                _baronAgeKey = art != null && art.flat2D ? (BaronShopkeeperNow ? 99 : BaronAgeNow) : -1;
                baron = baronPrefab != null
                    ? Spawn(baronPrefab, _root, baronPos, "Baron") // BARON HOOK (2.7 ws5, #9)
                    : MakeGreyboxPerson(_root, baronPos, new Color(0.5f, 0.11f, 0.11f), "Baron").root; // BARON HOOK (2.7 ws5, #9)
                SmoothFigure(baron);
            }
            baron.transform.localRotation = Quaternion.Euler(0, 20, 0); // calibration-proven (RenderProof diag_baron_*): 0 faces the camera square-on; +20 turns him a welcoming fraction toward the door
            baron.transform.localScale = baron.transform.localScale * (castBaron != null ? 1.06f : 1.15f);
            _baronAnim = baron.AddComponent<PersonAnimator>();
            _baronAnim.Play("BaronIdle");
            // BARON HOOK (2.7 workstream 5, #9/#10): he greets from the entrance,
            // and carries a collider so TapAt can spot a tap on the Baron himself
            // (the entry into Baron mode — see StoreViewBaron.cs).
            EnsureCollider(baron);
            var baronFig = baron.GetComponent<LowPoly.LowPolyFigure>();
            if (baronFig != null) baronFig.SetPose(LowPoly.FigurePose.Wave, 1.6f);
            if (castBaron != null) _baronAnim.Play("Wave"); // greeting wave on entry

            int cashiers = Mathf.Max(1, _sim.E.Upgrade(UpgradeId.Cashier).max);
            for (int i = 0; i < cashiers; i++)
            {
                var fp = pos + new Vector3(i * 0.78f - 0.39f * (cashiers - 1), 0, -0.8f); // behind the counter, facing the line
                // LOWPOLY HOOK (2.7 workstream 2): cashiers are low-poly staff figures.
                GameObject fig;
                var castCashier = RetailBaron.Characters.Cast282.Spawn(
                    RetailBaron.Characters.Cast282.Cashiers[i % RetailBaron.Characters.Cast282.Cashiers.Length],
                    "cashier", i * 3 + 1);
                if (castCashier != null)
                {
                    fig = castCashier;
                    fig.name = "Cashier" + i;
                    fig.transform.SetParent(_regGroup, false);
                    fig.transform.localPosition = fp;
                    fig.AddComponent<PersonAnimator>();
                }
                else if (UseLowPoly)
                {
                    fig = LowPoly.ShopperModel.BuildCashier(i % 3, i * 3 + 1); // RB-2.8.1: cashier uniform, distinct from the stocker's
                    fig.name = "Cashier" + i;
                    fig.transform.SetParent(_regGroup, false);
                    fig.transform.localPosition = fp;
                    fig.AddComponent<PersonAnimator>();
                }
                else
                {
                    fig = (art != null && art.cashier != null)
                        ? Spawn(art.cashier, _regGroup, fp, "Cashier" + i)
                        : MakeGreyboxPerson(_regGroup, fp, new Color(0.15f, 0.39f, 0.92f), "Cashier" + i).root;
                    SmoothFigure(fig);
                    fig.AddComponent<PersonAnimator>();
                }
                fig.transform.localRotation = Quaternion.identity;
                fig.SetActive(false);
                _cashierFigures.Add(fig);
            }
            RefreshRegisterVisibility(); // RB-2.8.1: no placed register, no checkout model
        }

        Vector2 _dressedSize; // the footprint the walls were last built around

        /// <summary>Department signs, floor decals, the entrance and decor. Rebuilt when the store grows.</summary>
        void BuildDressing()
        {
            _dressedSize = new Vector2(_sim.Footprint.Width, _sim.Footprint.Depth);
            if (_dressing != null) Destroy(_dressing.gameObject);
            _dressing = new GameObject("Dressing").transform;
            _dressing.SetParent(_root, false);
            BuildImperialDressing();
            if (art == null) return;
            var tier = _sim.TierDef;
            // RB-2.8.2: props hug the footprint rect walls (parcels included).
            var rect = _sim.Footprint;
            float centreZ = rect.CentreZ;
            float backZ = rect.MinZ, frontZ = rect.MaxZ;

            // Legacy row signs REMOVED (fit & finish, 2026-12-17): the pre-placement game
            // pinned a standing sign behind each fixed department row. With player-placed
            // shelves the rows mean nothing — when the shelves moved, the signs stood
            // exposed mid-floor as floating bars (proof frames f06-f11). Department
            // identity now rides on each shelf itself: its hanging sign + furniture.
            // Floor decals were retired earlier for the same reason (teal discs read as
            // portals on the marble floor, not as department markers).

            var door = _sim.Layout.DoorPos(tier);
            var doorPos = new Vector3(door.x, 0, frontZ - 0.05f);
            if (art.entranceFrame != null) Spawn(art.entranceFrame, _dressing, doorPos, "EntranceFrame");
            if (art.entranceDoorL != null) Spawn(art.entranceDoorL, _dressing, doorPos + Vector3.left * 0.45f, "DoorL");
            if (art.entranceDoorR != null) Spawn(art.entranceDoorR, _dressing, doorPos + Vector3.right * 0.45f, "DoorR");

            // RB-2.8.1 (blank canvas): the entrance frame/doors above are
            // architecture and always stand; the Put() props below are
            // pre-placed dressing and wait for setup/opening
            // (DressingUnlocked281 — see its doc for the exact list).
            if (!DressingUnlocked281) return;
            float wallX = rect.MaxX - 0.55f;
            // RB-2.8.1: no PlantTall in the back-left corner any more — the
            // warehouse closet (BuildStockroom) stands there, shelf against
            // the back wall where the plant used to be.
            Put("PlantRound", new Vector3(wallX, 0, backZ + 0.6f), 0);
            // RB-2.8.1 (Mark): the flat DrinksFridge decor sprite that stood
            // here is REMOVED — a show-only freezer that held no stock and did
            // nothing. No decoration replaces it; the purchasable Freezer Case
            // fixture (which works in sim) is unaffected.
            Put("PlantFlowering", new Vector3(door.x - 1.1f, 0, frontZ - 0.5f), 0);
            // Prototype 2.1 — SINGLE BARON: the fixed life-size Baron standee that used to
            // stand here is retired (Mark: "Theres multiple Barons currently"). The one
            // real Baron stands by the till; this spot gets greenery instead. The old
            // purchasable standee decor now places as a crowned-cart crest sign.
            Put("PlantRound", new Vector3(door.x + 1.2f, 0, frontZ - 0.7f), 0);
            Put("Bench", new Vector3(rect.MinX + 0.55f, 0, frontZ - 1.6f), 90);
            Put("TrashBin", new Vector3(rect.MinX + 0.55f, 0, frontZ - 0.6f), 90);
            Put("ATM", new Vector3(wallX, 0, frontZ - 0.8f), -90);
            if (_sim.Tier >= 3) Put("WallLamp", new Vector3(rect.MinX + 0.15f, 0, centreZ), 90);
        }

        void Put(string part, Vector3 at, float yaw)
        {
            var p = art.DecorNamed(part);
            if (p == null) return;
            var go = Spawn(p, _dressing, at, part);
            go.transform.localRotation = Quaternion.Euler(0, yaw, 0);
            foreach (var col in go.GetComponentsInChildren<Collider>()) Destroy(col);
        }

        static Collider EnsureCollider(GameObject go)
        {
            var c = go.GetComponentInChildren<Collider>();
            if (c != null) return c;
            var bounds = new Bounds(go.transform.position, Vector3.zero);
            foreach (var r in go.GetComponentsInChildren<Renderer>()) bounds.Encapsulate(r.bounds);
            var box = go.AddComponent<BoxCollider>();
            box.center = go.transform.InverseTransformPoint(bounds.center);
            box.size = bounds.size == Vector3.zero ? Vector3.one : bounds.size;
            return box;
        }

        /// <summary>Prototype 2.1: a fixture that just got its goods is rebuilt in place —
        /// the empty-fixture view (marker, no units) becomes the stocked shelf view.</summary>
        void OnShelfAssignedView(Shelf s)
        {
            if (_shelves.TryGetValue(s, out var old) && old.root != null) Destroy(old.root);
            _shelves.Remove(s);
            AddShelf(s);
        }

        void AddShelf(Shelf s)
        {
            var v = new ShelfView();
            var pos = new Vector3(s.Position.x, 0, s.Position.z);
            var dept = _sim.E.departments.Find(d => d.row == s.Row);
            var deptColor = dept != null ? Hex(dept.colorHex, Color.gray) : Color.gray;
            string shelfName = "Shelf_" + (s.Product != null ? s.Product.id : "fixture_" + s.Fixture);

            // LOWPOLY HOOK (2.7 workstream 2, fixes #4/#15): shelves/fridges/freezers
            // are true low-poly units with low-poly product blocks (LowPoly/ShelfUnitModel.cs).
            if (UseLowPoly && BuildLowPolyShelfView(s, v, shelfName)) return;

            // RB-2.8.1 (Mark): the flat stacked-sprite fridge/freezer art
            // (p2Fridge/p2Freezer) is removed — cold fixtures render only as
            // the low-poly ShelfUnitModel chilled variant above. This legacy
            // gondola path (UseLowPoly off) keeps the department gondola.
            var gondola = art != null ? art.Gondola(s.Row) : null;
            if (gondola != null) v.root = Spawn(gondola, _root, pos, shelfName);
            else
            {
                v.root = new GameObject(shelfName);
                v.root.transform.SetParent(_root, false);
                v.root.transform.localPosition = pos;
                Prim(PrimitiveType.Cube, v.root.transform, new Vector3(0, 0.55f, -0.1f), new Vector3(1.9f, 1.1f, 0.5f), deptColor * 0.8f, "Body");
                Prim(PrimitiveType.Cube, v.root.transform, new Vector3(0, 1.15f, -0.32f), new Vector3(1.9f, 0.12f, 0.06f), new Color(0.98f, 0.8f, 0.08f), "PriceStrip");
            }
            EnsureCollider(v.root);
            v.root.AddComponent<TapTarget>().Init(TapTarget.Kind.Shelf, s);

            if (s.Product == null)
            {
                // Unassigned fixture (2.1 flow): no units yet — a pulsing gold marker
                // invites the tap that opens the goods picker (HUD handles the tap).
                var marker = art != null && art.patienceYellow != null
                    ? Spawn(art.patienceYellow, v.root.transform, new Vector3(0, 1.95f, 0), "ChooseGoods")
                    : Prim(PrimitiveType.Sphere, v.root.transform, new Vector3(0, 1.95f, 0), Vector3.one * 0.22f, new Color(0.98f, 0.8f, 0.08f), "ChooseGoods");
                foreach (var col in marker.GetComponentsInChildren<Collider>()) Destroy(col);
                DressShelf(s, v);
                SyncShelfView(s);
                _shelves[s] = v;
                return;
            }

            // Units: up to `cap`, laid out in two tiers of columns along the front of the gondola.
            var prefab = art != null ? art.ProductPrefab(s.Product.id) : null;
            var color = Hex(s.Product.colorHex, Color.white);
            float[] boards = gondola != null && art.shelfBoardHeights != null && art.shelfBoardHeights.Length > 0 ? art.shelfBoardHeights : new[] { 0.62f, 0.98f };
            float width = gondola != null ? art.shelfUsableWidth : 1.5f;
            float frontZ = gondola != null ? art.shelfFrontZ : 0.08f;
            int perRow = Mathf.CeilToInt(s.MaxStock / (float)boards.Length);
            for (int i = 0; i < s.MaxStock; i++)
            {
                int row = i / perRow, col = i % perRow;
                float x = perRow <= 1 ? 0 : -width / 2f + col * (width / (perRow - 1));
                var up = new Vector3(x, boards[Mathf.Min(row, boards.Length - 1)], frontZ);
                var expandedIcon = RetailBaron.Data.ExpansionArt.Product(s.Product.id);
                var unit = expandedIcon != null ? ExpandedProduct(expandedIcon, v.root.transform, up) : prefab != null
                    ? Spawn(prefab, v.root.transform, up, "Unit")
                    : Prim(PrimitiveType.Cube, v.root.transform, up, new Vector3(0.2f, 0.24f, 0.2f), color, "Unit");
                foreach (var col2 in unit.GetComponentsInChildren<Collider>()) Destroy(col2);
                // Shelf-dressing jitter (deterministic per slot+index): no two shelves are
                // arranged identically, but a rebuild always dresses them the same way.
                int seed = (s.SlotIndex * 31 + i * 17) % 5;
                unit.transform.localRotation = Quaternion.Euler(0, (seed - 2) * 4f, 0);
                float us = 0.93f + seed * 0.035f;
                unit.transform.localScale = unit.transform.localScale * us;
                v.units.Add(unit);
            }
            if (art != null && art.lowStockMarker != null) v.lowStockMarker = Spawn(art.lowStockMarker, v.root.transform, new Vector3(0, 1.85f, 0), "LowStock");
            else
            {
                v.lowStockMarker = Prim(PrimitiveType.Sphere, v.root.transform, new Vector3(0, 1.75f, 0), Vector3.one * 0.22f, new Color(0.97f, 0.44f, 0.44f), "LowStock");
                Destroy(v.lowStockMarker.GetComponent<Collider>());
            }
            v.root.transform.localRotation = Quaternion.Euler(0, s.Rot * 90f, 0);
            DressShelf(s, v);
            SyncShelfView(s);
            _shelves[s] = v;
        }

        PersonView MakeGreyboxPerson(Transform parent, Vector3 pos, Color shirt, string name)
        {
            var v = new PersonView { root = new GameObject(name) };
            v.root.transform.SetParent(parent, false);
            v.root.transform.localPosition = pos;
            v.body = new GameObject("Body").transform;
            v.body.SetParent(v.root.transform, false);
            Destroy(Prim(PrimitiveType.Capsule, v.body, new Vector3(0, 0.55f, 0), new Vector3(0.45f, 0.5f, 0.35f), shirt, "Torso").GetComponent<Collider>());
            Destroy(Prim(PrimitiveType.Sphere, v.body, new Vector3(0, 1.18f, 0), Vector3.one * 0.34f, new Color(0.94f, 0.76f, 0.49f), "Head").GetComponent<Collider>());
            return v;
        }

        // Character refinement: GLB figures arrive faceted (split vertices, flat normals) —
        // the "Roblox blocks" read. Welding duplicate-position vertices and recalculating
        // normals gives smooth-shaded figures from the same models. Cached per source mesh
        // so each prefab pays the cost once. Honest ceiling: these are stylized low-poly
        // people; smoothing removes facets, it does not remodel them.
        static readonly System.Collections.Generic.Dictionary<Mesh, Mesh> _smoothedMeshes = new System.Collections.Generic.Dictionary<Mesh, Mesh>();
        public static void SmoothFigure(GameObject go)
        {
            if (go == null) return;
            foreach (var mf in go.GetComponentsInChildren<MeshFilter>())
            {
                if (mf.sharedMesh == null) continue;
                mf.sharedMesh = Smoothed(mf.sharedMesh);
            }
            foreach (var smr in go.GetComponentsInChildren<SkinnedMeshRenderer>())
            {
                if (smr.sharedMesh == null) continue;
                smr.sharedMesh = Smoothed(smr.sharedMesh);
            }
        }
        static Mesh Smoothed(Mesh src)
        {
            if (_smoothedMeshes.TryGetValue(src, out var done)) return done;
            var verts = src.vertices;
            var uvs = src.uv;
            var bws = src.boneWeights;
            // Weld key = position + UV + bone weights. Welding on position ALONE (the first
            // version) merged the duplicated vertices that texture atlases place at UV
            // seams; the merged vertex kept one UV and every other face sampled the wrong
            // atlas texel — the whole cast rendered white/grey in the f04 proof frame.
            // Seam vertices stay split (their normals stay a touch faceted, an honest
            // trade) and textured surfaces stay correct.
            var map = new System.Collections.Generic.Dictionary<(Vector3, Vector2, BoneWeight), int>();
            var remap = new int[verts.Length];
            var welded = new System.Collections.Generic.List<Vector3>();
            for (int i = 0; i < verts.Length; i++)
            {
                var key = (new Vector3(Mathf.Round(verts[i].x * 500f), Mathf.Round(verts[i].y * 500f), Mathf.Round(verts[i].z * 500f)),
                           uvs != null && uvs.Length == verts.Length ? new Vector2(Mathf.Round(uvs[i].x * 2000f), Mathf.Round(uvs[i].y * 2000f)) : Vector2.zero,
                           bws != null && bws.Length == verts.Length ? bws[i] : default(BoneWeight));
                if (!map.TryGetValue(key, out int idx)) { idx = welded.Count; map[key] = idx; welded.Add(verts[i]); }
                remap[i] = idx;
            }
            var m = new Mesh { name = src.name + "_smooth" };
            m.SetVertices(welded);
            if (src.uv != null && src.uv.Length == verts.Length)
            {
                var uv = new Vector2[welded.Count];
                var seen = new bool[welded.Count];
                for (int i = 0; i < verts.Length; i++) if (!seen[remap[i]]) { uv[remap[i]] = src.uv[i]; seen[remap[i]] = true; }
                m.SetUVs(0, uv);
            }
            // Vertex colours: the cast GLBs are vertex-coloured (like the gondolas).
            // The first Smoothed() dropped the colour attribute entirely, so every
            // figure rendered in its material's flat white — the "white statue"
            // regression in the logs/71 proof frames vs the textured logs/36 set.
            if (src.colors != null && src.colors.Length == verts.Length)
            {
                var col = new Color[welded.Count];
                var seenC = new bool[welded.Count];
                for (int i = 0; i < verts.Length; i++) if (!seenC[remap[i]]) { col[remap[i]] = src.colors[i]; seenC[remap[i]] = true; }
                m.SetColors(col);
            }
            m.subMeshCount = src.subMeshCount; // a fresh Mesh has 1 submesh; SetIndices(s>0) errors without this
            for (int s = 0; s < src.subMeshCount; s++)
            {
                var idx = src.GetIndices(s);
                for (int i = 0; i < idx.Length; i++) idx[i] = remap[idx[i]];
                m.SetIndices(idx, src.GetTopology(s), s);
            }
            if (src.boneWeights != null && src.boneWeights.Length == verts.Length)
            {
                var bw = new BoneWeight[welded.Count]; var seen = new bool[welded.Count];
                for (int i = 0; i < verts.Length; i++) if (!seen[remap[i]]) { bw[remap[i]] = src.boneWeights[i]; seen[remap[i]] = true; }
                m.boneWeights = bw;
            }
            m.bindposes = src.bindposes;
            m.RecalculateNormals();
            m.RecalculateBounds();
            _smoothedMeshes[src] = m;
            return m;
        }

        PersonView MakePerson(Transform parent, Vector3 pos, GameObject prefab, Color greyboxShirt, string name)
        {
            if (prefab == null) return MakeGreyboxPerson(parent, pos, greyboxShirt, name);
            var go = Spawn(prefab, parent, pos, name);
            SmoothFigure(go);
            var holder = new GameObject(name + "_Root");
            holder.transform.SetParent(parent, false);
            holder.transform.localPosition = pos;
            go.transform.SetParent(holder.transform, false);
            go.transform.localPosition = Vector3.zero;
            return new PersonView { root = holder, body = go.transform, anim = go.AddComponent<PersonAnimator>() };
        }

        static readonly Color[] ShirtColors =
        {
            new Color(0.94f, 0.27f, 0.27f), new Color(0.13f, 0.77f, 0.37f), new Color(0.22f, 0.74f, 0.97f),
            new Color(0.96f, 0.62f, 0.04f), new Color(0.66f, 0.33f, 0.97f), new Color(0.93f, 0.28f, 0.6f),
        };

        void AddCustomer(Customer c)
        {
            int variants = art != null && art.shoppers != null && art.shoppers.Length > 0 ? art.shoppers.Length : ShirtColors.Length;
            int look = c.Look % variants;
            // 2.8 ws1: the pool is keyed by look AND archetype — a pooled BigSpender
            // silhouette must never be re-dressed as a Regular (or a thief).
            int poolKey = look * 8 + (c.IsThief ? 7 : (int)c.Archetype);
            PersonView v;
            if (_shopperPool.TryGetValue(poolKey, out var pool) && pool.Count > 0) { v = pool.Pop(); v.root.SetActive(true); }
            else
            {
                GameObject prefab = null;
                if (art != null && art.shoppers != null && art.shoppers.Length > 0) prefab = art.shoppers[look];
                // LOWPOLY HOOK (2.7 workstream 2, archetypes 2.8 ws1): shoppers are
                // low-poly figures in their archetype silhouette (real geometry
                // variants; variant = look % 3, palette from the Look seed).
                v = MakeCast282Person(_root, Vector3.zero,
                        RetailBaron.Characters.Cast282.CustomerFor(c.Look), "customer", c.Look, "Shopper")
                    ?? (UseLowPoly
                        ? MakeLowPolyArchetypePerson(_root, Vector3.zero, c, "Shopper")
                        : MakePerson(_root, Vector3.zero, prefab, ShirtColors[look % ShirtColors.Length], "Shopper"));
                v.lookKey = poolKey;
                v.basket = art != null && art.basketProp != null
                    ? Spawn(art.basketProp, v.root.transform, new Vector3(0.3f, 0.36f, 0.05f), "Basket")
                    : Prim(PrimitiveType.Cube, v.root.transform, new Vector3(0.3f, 0.36f, 0.05f), Vector3.one * 0.18f, new Color(0.98f, 0.8f, 0.08f), "Basket");
                foreach (var col in v.basket.GetComponentsInChildren<Collider>()) Destroy(col);
                // Carry-prop variety: alternate looks carry a paper bag instead of the basket.
                var bagPrefab = art != null ? (look % 3 == 2 && art.handbagProp != null ? art.handbagProp : art.paperBagProp) : null;
                if (bagPrefab != null)
                {
                    v.bag = Spawn(bagPrefab, v.root.transform, new Vector3(-0.3f, 0.36f, 0.05f), "Bag");
                    foreach (var col in v.bag.GetComponentsInChildren<Collider>()) Destroy(col);
                    v.bag.SetActive(false);
                }
                if (art != null && art.patienceGreen != null && art.patienceYellow != null && art.patienceRed != null)
                {
                    var at = new Vector3(0, 1.75f, 0);
                    v.moodGreen = Spawn(art.patienceGreen, v.root.transform, at, "MoodGreen");
                    v.moodYellow = Spawn(art.patienceYellow, v.root.transform, at, "MoodYellow");
                    v.moodRed = Spawn(art.patienceRed, v.root.transform, at, "MoodRed");
                }
                else
                {
                    var mood = Prim(PrimitiveType.Sphere, v.root.transform, new Vector3(0, 1.55f, 0), Vector3.one * 0.18f, Color.green, "Mood");
                    Destroy(mood.GetComponent<Collider>());
                    v.mood = mood.GetComponent<Renderer>();
                }
            }
            v.root.transform.localPosition = new Vector3(c.Position.x, 0, c.Position.z);
            v.root.transform.localRotation = Quaternion.Euler(0, c.Heading * Mathf.Rad2Deg, 0);
            DressShopper(v, c.Look);
            // RB-W4: a thief is dressed from the SAME cast/art system — low-poly:
            // the built hoodie/hood/mask archetype (2.8 ws1); puppet fallback: a dark
            // hoodie palette wash. Both keep the mask stripe across the face and a
            // slight crouch (root scale y) for the sneaking read.
            if (v.mask == null)
            {
                var mask = Prim(PrimitiveType.Cube, v.root.transform, new Vector3(0, 1.2f, 0.15f), new Vector3(0.36f, 0.09f, 0.08f), new Color(0.05f, 0.05f, 0.07f), "MaskStripe");
                Destroy(mask.GetComponent<Collider>());
                v.mask = mask;
            }
            v.mask.SetActive(c.IsThief);
            // 2.8.2 cast thief: dark hood + mask band geometry (the
            // low-poly archetype carried these built-in).
            if (c.IsThief && v.body != null &&
                v.body.GetComponentInChildren<RetailBaron.Characters.Cast282Figure>() != null &&
                v.root.transform.Find("ThiefHood") == null)
            {
                var hood = Prim(PrimitiveType.Sphere, v.root.transform,
                    new Vector3(0, 1.60f, -0.03f), new Vector3(0.30f, 0.34f, 0.30f),
                    new Color(0.13f, 0.13f, 0.16f), "ThiefHood");
                Destroy(hood.GetComponent<Collider>());
                var band = Prim(PrimitiveType.Cube, v.root.transform,
                    new Vector3(0, 1.58f, 0.10f), new Vector3(0.24f, 0.07f, 0.10f),
                    new Color(0.05f, 0.05f, 0.07f), "ThiefMask");
                Destroy(band.GetComponent<Collider>());
            }
            if (c.IsThief)
            {
                // 2.8 ws1: the low-poly thief is BUILT dark (hood + mask geometry in
                // ShopperModel.BuildArchetype) — the property-block whole-figure wash
                // below is the anti-pattern and now applies ONLY to the puppet path.
                if (!UseLowPoly)
                {
                    var mpb = new MaterialPropertyBlock();
                    var dark = new Color(0.16f, 0.16f, 0.2f);
                    if (v.body != null)
                        foreach (var r in v.body.GetComponentsInChildren<Renderer>())
                        {
                            r.GetPropertyBlock(mpb);
                            mpb.SetColor("_BaseColor", dark);
                            mpb.SetColor("_Color", dark);
                            r.SetPropertyBlock(mpb);
                        }
                }
                var sc = v.root.transform.localScale;
                v.root.transform.localScale = new Vector3(sc.x, sc.y * 0.92f, sc.z); // the crouch
            }
            // RB-W4 tap-to-catch: the figure carries a TapTarget + collider that
            // are live only while it is a thief (a pooled view re-dresses per customer).
            var tt = v.root.GetComponent<TapTarget>();
            if (tt == null) tt = v.root.AddComponent<TapTarget>();
            tt.InitCustomer(c);
            if (v.tapCollider == null)
            {
                v.tapCollider = v.root.AddComponent<BoxCollider>();
                v.tapCollider.center = new Vector3(0, 0.75f, 0);
                v.tapCollider.size = new Vector3(0.7f, 1.5f, 0.7f);
            }
            v.tapCollider.enabled = c.IsThief;
            v.bob = (c.Look % 100) * 0.06f;
            _customers[c] = v;
        }

        void RemoveCustomer(Customer c)
        {
            if (!_customers.TryGetValue(c, out var v)) return;
            _customers.Remove(c);
            v.root.SetActive(false);
            if (!_shopperPool.TryGetValue(v.lookKey, out var pool)) _shopperPool[v.lookKey] = pool = new Stack<PersonView>();
            pool.Push(v);
        }

        void AddStocker(Stocker a)
        {
            // LOWPOLY HOOK (2.7 workstream 2): stockers are low-poly staff figures;
            // their carry box (below) drives the figure's Carry pose.
            var v = MakeCast282Person(_root, new Vector3(a.Position.x, 0, a.Position.z),
                    "PeteStocker", "stocker", a.Index * 5 + 2, "Stocker" + a.Index)
                ?? (UseLowPoly
                    ? MakeLowPolyPerson(_root, new Vector3(a.Position.x, 0, a.Position.z), a.Index % 3, a.Index * 5 + 2, "Stocker" + a.Index, stocker: true)
                    : MakePerson(_root, new Vector3(a.Position.x, 0, a.Position.z), art != null ? art.stocker : null, new Color(0.08f, 0.5f, 0.24f), "Stocker" + a.Index));
            v.basket = Prim(PrimitiveType.Cube, v.root.transform, new Vector3(0, 0.62f, 0.26f), new Vector3(0.4f, 0.28f, 0.3f), new Color(0.71f, 0.53f, 0.31f), "Box");
            Destroy(v.basket.GetComponent<Collider>());
            _stockers[a] = v;
        }

        // ------------------------------------------------------------------ per frame
        void Update()
        {
            if (_sim == null) return;
            TickTutorial28(); // RB-2.8: ghost cast + lightbulb gag
            TickUniform28(); // RB-2.8: staff uniforms follow the sandbox choice (incl. new hires)
            TickSign28(); // RB-2.8: the storefront sign follows the sandbox choices
            if (_builtTier != _sim.Tier) { BuildFloor(); BuildDressing(); FitCamera(); }
            float dt = Time.deltaTime;

            // Day-progress tint: one slow 10-minute session "day", morning warmth easing into
            // evening gold and back. Pure light colour/intensity — free on mobile.
            if (_sun == null) _sun = FindFirstObjectByType<Light>();
            if (_sun != null)
            {
                float dayT = (float)((_sim.Time % 600.0) / 600.0);
                float k = 0.5f - 0.5f * Mathf.Cos(dayT * Mathf.PI * 2f);
                _sun.color = Color.Lerp(SunMorning, SunEvening, k);
                // Phase 4: buildable lighting warms the sun (exactly 1x unlit).
                _sun.intensity = Mathf.Lerp(1.35f, 1.18f, k) * LightingSunMult(_sim.LightingLevel01);
            }

            foreach (var kv in _shelves)
            {
                var s = kv.Key; var v = kv.Value;
                for (int i = 0; i < v.units.Count; i++) v.units[i].SetActive(i < s.Stock);
                // RB-2.6 acceptance fix: unassigned-fixture views (the early-return
                // path in AddShelf) never get a low-stock marker — guard the call
                // instead of throwing every frame for a placed-but-unassigned shelf.
                // RB-2.8 (#14 #24): the low-stock markers ARE the helper hints —
                // the comfort toggle turns them off for players who know their store.
                if (v.lowStockMarker != null) v.lowStockMarker.SetActive(_sim.Sandbox.HelperHints && s.Stock <= Mathf.Max(1, Mathf.FloorToInt(s.MaxStock * 0.25f)));
            }

            foreach (var kv in _customers)
            {
                var c = kv.Key; var v = kv.Value;
                bool moving = c.Phase == CustomerPhase.Walk;
                MovePerson(v, c.Position, c.Heading, moving, dt);
                // Carrying shoppers alternate basket / paper bag / handbag by look, so a full
                // store doesn't read as one prop cloned (variety layer, 2026-12-17).
                if (v.basket != null) v.basket.SetActive(c.Items > 0 && (v.bag == null || c.Look % 3 == 0));
                if (v.bag != null) v.bag.SetActive(c.Items > 0 && c.Look % 3 != 0);
                bool queued = c.Phase == CustomerPhase.Queued || c.Phase == CustomerPhase.Scanning;
                if (v.anim != null)
                    v.anim.Play(c.IsThief ? (moving ? "Hurry" : "BrowseAndPick") // RB-W4: the sneak reads as a hurry-walk; the rig has no crouch clip, so the crouch is the root-scale above
                        : c.Angry ? "Walkout"
                        : moving ? (_sim.Rushing ? "Hurry" : c.Items > 0 ? "WalkWithBasket" : "Walk")
                        : c.Phase == CustomerPhase.Pick ? "BrowseAndPick"
                        : c.Phase == CustomerPhase.Scanning ? "PayAndLeaveHappy"
                        : queued ? (c.PatienceFrac < 0.35f ? "Impatient" : "WaitInLine") : "Idle");
                if (v.moodGreen != null)
                {
                    bool show = queued && !c.Angry;
                    v.moodGreen.SetActive(show && c.PatienceFrac >= 0.6f);
                    v.moodYellow.SetActive(show && c.PatienceFrac >= 0.3f && c.PatienceFrac < 0.6f);
                    v.moodRed.SetActive((show && c.PatienceFrac < 0.3f) || c.Angry);
                }
                if (v.mood != null)
                {
                    v.mood.gameObject.SetActive(queued || c.Angry);
                    v.mood.material.color = c.Angry ? new Color(0.94f, 0.27f, 0.27f)
                        : c.Phase == CustomerPhase.Scanning ? new Color(0.22f, 0.74f, 0.97f)
                        : Color.Lerp(new Color(0.97f, 0.3f, 0.35f), new Color(0.3f, 0.87f, 0.5f), c.PatienceFrac);
                }
            }

            foreach (var kv in _stockers)
            {
                var a = kv.Key; var v = kv.Value;
                bool walking = a.Phase == StockerPhase.Walk || a.Phase == StockerPhase.Home;
                MovePerson(v, a.Position, a.Heading, walking, dt);
                if (v.basket != null) v.basket.SetActive(a.CarryingBox && (v.anim == null || !v.anim.HasClips));
                if (v.anim != null) v.anim.Play(a.Phase == StockerPhase.Stock ? "Restock" : walking ? (a.CarryingBox ? "CarryBox" : "Walk") : "Idle");
            }

            RefreshRegisterVisibility(); // RB-2.8.1: till model follows RegisterPlaced/ghost every frame
            for (int i = 0; i < _cashierFigures.Count; i++)
            {
                // RB-2.8.1: no placed register, no cashier standing at a till.
                bool on = _sim.RegisterPlaced && i < _sim.Upg[UpgradeId.Cashier];
                _cashierFigures[i].SetActive(on);
                if (on)
                {
                    bool busy = i < _sim.CashierJobs.Count && _sim.CashierJobs[i].Busy;
                    var pa = _cashierFigures[i].GetComponent<PersonAnimator>();
                    if (pa != null) pa.Play(busy ? "Scan" : "Idle");
                }
            }

            SyncGuardViews(dt);
            SyncManagerView(dt);

            ExpansionFrame();
            Expansion282Frame(dt); // RB-2.8.2: front-wall cutaway + build moment
            HandleInput();
            BaronModeFrame(dt); // BARON HOOK (2.7 workstream 5, #10): playable-Baron loop tick (StoreViewBaron.cs)
            Movement281Frame(dt); // MOVEMENT HOOK (2.8.1): route sanitising + collision for every walker (StoreViewMovement281.cs)
            VisualPassFrame(dt);
            ExteriorFrame(dt);
            Phase3Frame(dt); // parties, messes, janitors, van, turn-aways
            TickLightingGrade(); // Phase 4: ambient/floor grading by coverage
            TickCeilingLightCutaway(); // RB-2.8.3: auto-cutaway overhead pendant domes during gameplay
        }

        /// <summary>RB-W4: the guards on the floor — one figure per hired guard,
        /// walking the sim's patrol square around his placed post
        /// (StoreSimulation.GuardPatrolPos). POLISH #1 (D4): under the Style 1
        /// presentation he is a low-poly navy-uniform figure with cap + badge
        /// (ShopperModel.BuildGuard); the stocker-puppet + navy property-block
        /// wash below is only the legacy fallback path.</summary>
        void SyncGuardViews(float dt)
        {
            if (_root == null) return;
            while (_guards.Count < _sim.GuardCount)
            {
                int i = _guards.Count;
                // POLISH #1 (D4): low-poly guards are real navy-uniform figures
                // with a cap and gold badge (ShopperModel.BuildGuard) — no
                // puppet, no property-block wash. The wash below is only the
                // legacy puppet path (UseLowPoly off).
                var v = MakeCast282Person(_root, Vector3.zero, "AdamGuard", "guard", i * 7 + 3, "Guard" + i)
                    ?? (UseLowPoly
                        ? MakeLowPolyGuard(_root, Vector3.zero, i)
                        : MakePerson(_root, Vector3.zero, art != null ? art.stocker : null, new Color(0.13f, 0.18f, 0.38f), "Guard" + i));
                if (!UseLowPoly)
                {
                    var mpb = new MaterialPropertyBlock();
                    var navy = new Color(0.35f, 0.42f, 0.75f);
                    if (v.body != null)
                        foreach (var r in v.body.GetComponentsInChildren<Renderer>())
                        {
                            r.GetPropertyBlock(mpb);
                            mpb.SetColor("_BaseColor", navy);
                            mpb.SetColor("_Color", navy);
                            r.SetPropertyBlock(mpb);
                        }
                }
                _guards.Add(v);
                _guardHeadings.Add(0f);
            }
            while (_guards.Count > _sim.GuardCount)
            {
                int last = _guards.Count - 1;
                Destroy(_guards[last].root);
                _guards.RemoveAt(last);
                _guardHeadings.RemoveAt(last);
            }
            // Phase 3: a fleeing thief pulls the nearest guard off patrol —
            // the chase is visible, the catch roll still resolves at the door.
            Customer fleeing = null;
            foreach (var c in _sim.Customers)
                if (c.IsThief && c.Items > 0 && c.Phase == CustomerPhase.Walk) { fleeing = c; break; }
            for (int i = 0; i < _guards.Count; i++)
            {
                var pos = fleeing != null && i == 0
                    ? new Vec2(fleeing.Position.x + 0.7f, fleeing.Position.z + 0.4f)
                    : _sim.GuardPatrolPos(i);
                DressFigure(_guards[i].root, StaffLabel(StaffRole.Guard, i),
                    new Color(0.13f, 0.18f, 0.38f), 2.0f);
                var cur = _guards[i].root.transform.localPosition;
                float dx = pos.x - cur.x, dz = pos.z - cur.z;
                if (dx * dx + dz * dz > 0.000004f) _guardHeadings[i] = Mathf.Atan2(dx, dz);
                MovePerson(_guards[i], pos, _guardHeadings[i], true, dt);
                if (_guards[i].anim != null) _guards[i].anim.Play("Walk");
            }
        }

        /// <summary>FINAL-2.5 (W6 scan VFX-3) — the manager gets a body. The W3
        /// manager was the most expensive hire in the game and existed only as a
        /// staff-sheet card: his automations (bills, restock orders, directed
        /// cleaning) were real but nobody ever appeared. He now stands in the
        /// flagship store on the same cast system as the guards — POLISH #1
        /// (D4): a true low-poly figure (cream waistcoat, gold apron panel,
        /// geometry clipboard ledger; ShopperModel.BuildManager); the stocker
        /// puppet under a cream-waistcoat wash with a Prim ledger and the
        /// MANAGER role label is only the legacy fallback — walking a round of the places his work
        /// happens: the till (bills), a stocked shelf (restock orders), the
        /// stockroom (warehouse), and the door (watching the floor). Hiring him
        /// visibly changes the scene, per the no-invisible-upgrades rule.
        /// Branch managers stay sheet-only: branches are headless by the U03
        /// design and have no store view to stand in.</summary>
        void SyncManagerView(float dt)
        {
            if (_root == null) return;
            if (!_sim.ManagerOnDuty)
            {
                if (_managerView != null) { Destroy(_managerView.root); _managerView = null; }
                return;
            }
            if (_managerView == null)
            {
                var castManager = MakeCast282Person(_root, ManagerWaypointPos(0),
                    RetailBaron.Characters.Cast282.Managers[0], "manager", 5, "Manager");
                if (castManager != null)
                {
                    _managerView = castManager;
                    DressFigure(_managerView.root, "MANAGER", GoldMat, 2.0f);
                    // Ledger board + page at the chest (role read).
                    var ledger = Prim(PrimitiveType.Cube, _managerView.root.transform,
                        new Vector3(0.20f, 0.98f, 0.24f), new Vector3(0.34f, 0.44f, 0.04f),
                        new Color(0.478f, 0.086f, 0.133f), "Ledger");
                    Destroy(ledger.GetComponent<Collider>());
                    var page = Prim(PrimitiveType.Cube, _managerView.root.transform,
                        new Vector3(0.20f, 0.98f, 0.265f), new Vector3(0.28f, 0.38f, 0.02f),
                        new Color(0.98f, 0.95f, 0.89f), "LedgerPage");
                    Destroy(page.GetComponent<Collider>());
                }
                else if (UseLowPoly)
                {
                    // POLISH #1 (D4): the low-poly manager — cream waistcoat,
                    // gold apron panel and a geometry clipboard ledger
                    // (ShopperModel.BuildManager). No wash, no Prim ledger,
                    // no sash: the model itself carries the role, like the
                    // rest of the Style 1 cast.
                    _managerView = MakeLowPolyManager(_root, ManagerWaypointPos(0));
                    // POLISH #2 (R2-9): restore the floating MANAGER role
                    // label the puppet had — DressFigure is the same call the
                    // low-poly guards get (StoreViewExpansion): under the
                    // shipped flat2D catalog it adds only the follow-label,
                    // no sash cube.
                    DressFigure(_managerView.root, "MANAGER", GoldMat, 2.0f);
                }
                else
                {
                    _managerView = MakePerson(_root, ManagerWaypointPos(0), art != null ? art.stocker : null, new Color(0.93f, 0.86f, 0.66f), "Manager");
                    // The waistcoat wash: warm cream-gold over the cast figure, the
                    // same property-block route the guard's navy uses.
                    var mpb = new MaterialPropertyBlock();
                    var cream = new Color(1f, 0.93f, 0.7f);
                    if (_managerView.body != null)
                        foreach (var r in _managerView.body.GetComponentsInChildren<Renderer>())
                        {
                            r.GetPropertyBlock(mpb);
                            mpb.SetColor("_BaseColor", cream);
                            mpb.SetColor("_Color", cream);
                            r.SetPropertyBlock(mpb);
                        }
                    // The ledger: a maroon board with a cream page, carried at the
                    // chest — his rounds are bookkeeping, and it reads at a glance.
                    var ledger = Prim(PrimitiveType.Cube, _managerView.root.transform, new Vector3(0.22f, 0.88f, 0.26f), new Vector3(0.38f, 0.48f, 0.05f), new Color(0.35f, 0.07f, 0.13f), "Ledger");
                    Destroy(ledger.GetComponent<Collider>());
                    var page = Prim(PrimitiveType.Cube, _managerView.root.transform, new Vector3(0.22f, 0.88f, 0.295f), new Vector3(0.31f, 0.41f, 0.02f), new Color(0.97f, 0.93f, 0.82f), "LedgerPage");
                    Destroy(page.GetComponent<Collider>());
                    DressFigure(_managerView.root, "MANAGER", GoldMat, 2.0f);
                }
                _managerPos = ManagerWaypointPos(0);
                _managerWaypoint = 1;
                _managerDwellT = 0f;
                _managerHeading = 0f;
            }
            var target = ManagerWaypointPos(_managerWaypoint);
            // RB-2.8.1 (warehouse closet): the stockroom is an enclosed room now
            // and the manager walks straight lines, so route him through its
            // doorway — via the point just outside the door — both entering
            // (waypoint 2, the pickup stand inside) and leaving it, instead of
            // clipping the front partition.
            {
                float fs = _sim.TierDef.floorSize;
                int lvl = _sim.Warehouse.Level;
                var mp = new Vec2(_managerPos.x, _managerPos.z);
                bool insideCloset = WarehouseState.ClosetContains(lvl, fs, mp);
                if ((_managerWaypoint == 2 && !insideCloset) || (_managerWaypoint != 2 && insideCloset))
                {
                    var doorOut = WarehouseState.ClosetDoorOutsidePoint(lvl, fs);
                    if (Vec2.Distance(mp, doorOut) > 0.25f) target = new Vector3(doorOut.x, 0, doorOut.z);
                }
            }
            var delta = target - _managerPos; delta.y = 0;
            bool moving = delta.magnitude > 0.06f;
            if (moving)
            {
                _managerHeading = Mathf.Atan2(delta.x, delta.z);
                _managerPos = Vector3.MoveTowards(_managerPos, target, 1.15f * dt);
                _managerDwellT = 0f;
            }
            else
            {
                _managerDwellT += dt;
                if (_managerDwellT > 2.2f) { _managerDwellT = 0f; _managerWaypoint = (_managerWaypoint + 1) % 4; }
            }
            MovePerson(_managerView, new Vec2(_managerPos.x, _managerPos.z), _managerHeading, moving, dt);
            if (_managerView.anim != null) _managerView.anim.Play(moving ? "Walk" : "Idle");
        }

        /// <summary>The manager's rounds, in store-root coordinates: till,
        /// a stocked shelf, the stockroom, the door — then back to the till.</summary>
        Vector3 ManagerWaypointPos(int i)
        {
            var tier = _sim.TierDef;
            float half = tier.floorSize / 2f;
            float centreZ = -tier.floorSize * 0.25f + 1.5f;
            float frontZ = _sim.Footprint.MaxZ;
            switch (i)
            {
                case 1:
                    foreach (var s in _sim.Shelves)
                        if (s.Placed && s.Assigned)
                        {
                            float rad = s.Rot * Mathf.PI / 2f;
                            return new Vector3(s.Position.x + Mathf.Sin(rad) * 1.15f, 0, s.Position.z + Mathf.Cos(rad) * 1.15f);
                        }
                    return new Vector3(0, 0, centreZ);
                case 2: // RB-2.8.1: inside the warehouse closet, at the pickup
                        // stand in front of the back shelf (see BuildStockroom).
                        // This is also BaronWarehousePos — the Baron walks in
                        // through the doorway to exactly this spot to pick up.
                    var stand = WarehouseState.ClosetStandPoint(tier.floorSize);
                    return new Vector3(stand.x, 0, stand.z);
                case 3:
                    var door = _sim.Layout.DoorPos(tier);
                    return new Vector3(door.x + 1.4f, 0, frontZ - 1.3f);
                default: // 0: beside the till, greeter-side
                    var c = _sim.CheckoutPos;
                    return new Vector3(c.x + 2.1f, 0, c.z + 0.7f);
            }
        }

        void MovePerson(PersonView v, Vec2 p, float heading, bool moving, float dt)
        {
            var t = v.root.transform;
            t.localPosition = new Vector3(p.x, 0, p.z);
            var target = Quaternion.Euler(0, heading * Mathf.Rad2Deg, 0);
            t.localRotation = Quaternion.Slerp(t.localRotation, target, Mathf.Min(1, dt * turnSpeed));
            v.bob += dt * bobSpeed;
            bool animated = v.anim != null && v.anim.HasClips;
            if (v.body != null && !animated) v.body.localPosition = new Vector3(0, moving ? Mathf.Abs(Mathf.Sin(v.bob)) * bobHeight : 0, 0);
        }

        // ------------------------------------------------------------------ input
        /// <summary>A confirmed tap (press+release under the drag threshold) at a screen point.</summary>
        void TapAt(Vector2 screen)
        {
            if (!InputEnabled || cam == null) return;
            if (UiBlocks(screen)) return;
            if (EventSystem.current != null && EventSystem.current.IsPointerOverGameObject()) return;
            var ray = cam.ScreenPointToRay(screen);
            if (!Physics.Raycast(ray, out var hit, 200f)) return;
            // BARON HOOK (2.7 workstream 5, #10): a tap on the Baron himself is
            // the "BE THE BARON" entry — it never falls through to a shelf.
            if (_baronAnim != null && (hit.collider.gameObject == _baronAnim.gameObject || hit.collider.transform.IsChildOf(_baronAnim.transform)))
            { BaronTapped?.Invoke(); return; }
            var tap = hit.collider.GetComponentInParent<TapTarget>();
            if (tap == null) return;
            if (tap.kind == TapTarget.Kind.Shelf && tap.shelf != null) ShelfTapped?.Invoke(tap.shelf, _sim.RestockShelf(tap.shelf));
            else if (tap.kind == TapTarget.Kind.Register) RegisterTapped?.Invoke(_sim.ManualScan());
            // RB-W4: tap-to-catch — a tap on a thief calls the sim; the catch
            // resolution (goods back, reward, sound + burst) rides OnThiefCaught.
            else if (tap.kind == TapTarget.Kind.Customer && tap.customer != null) _sim.TryCatchThief(tap.customer);
            // RB-2.8.2 Phase 2: an expansion pad previews its parcel and
            // tells the HUD to open the confirm card.
            else if (tap.kind == TapTarget.Kind.SectionPad)
            { SetSectionPreview(tap.section); SectionPadTapped?.Invoke(tap.section); }
            // RB-2.8.2 Phase 3: tap a mess — the Baron walks over and cleans it.
            else if (tap.kind == TapTarget.Kind.Mess && tap.mess != null) BaronCleanMess(tap.mess);
        }

        /// <summary>Extra check the HUD can set so taps on its panels don't also hit the store.</summary>
        public static Func<Vector2, bool> UiBlocks = _ => false;

        // ------------------------------------------------------------------ camera
        /// <summary>Set while another view (the Town) owns the camera.</summary>
        public bool CameraLocked;
        [Tooltip("Share of the screen height the store gets between the HUD's top bar and bottom dock.")]
        [Range(0.4f, 1f)] public float hudVerticalShare = 0.62f;

        // Camera framing: BEFORE (revamp) FOV 38, dir (0,1.8,0.85) portrait, no player control.
        // AFTER (Visual Pass): FOV 44 for a closer, richer frame; the base pose is stored and the
        // player rig (pan/zoom, StoreViewCamera.cs) offsets it. FitCamera only re-derives the base.
        Vector3 _camBasePos, _camBaseTarget;
        bool _camBaseSet;

        public void FitCamera()
        {
            if (cam == null || CameraLocked || _sim == null) return;
            // RB-2.8.2 Phase 2: frame the footprint rectangle (parcels
            // included); the target follows its centre, biased to the front.
            var rect = _sim.Footprint;
            float size = Mathf.Max(rect.Width, rect.Depth);
            bool portrait = cam.aspect < 0.9f;
            cam.fieldOfView = 44f;
            var target = new Vector3(rect.CentreX * 0.72f, 0, rect.CentreZ + rect.Depth * 0.17f);
            var dir = (portrait ? new Vector3(0, 1.8f, 0.85f) : new Vector3(0, 1.05f, 0.95f)).normalized;
            float vf = cam.fieldOfView * Mathf.Deg2Rad;
            float hf = 2 * Mathf.Atan(Mathf.Tan(vf / 2) * cam.aspect);
            // The HUD covers roughly the top fifth (cash, goal) and bottom fifth (dock) of the screen, so the
            // floor has to fit in the middle ~60% vertically. Tune hudVerticalShare on a device if needed.
            float d = Mathf.Max(size * (portrait ? 0.56f : 0.51f) / Mathf.Tan(hf / 2), size * (portrait ? 0.5f : 0.53f) / hudVerticalShare / Mathf.Tan(vf / 2));
            // Beauty pass: small stores frame TIGHTER than a full-floor fit (the starter
            // store reads rich, not sparse); zooming out to 0.55 reveals the room to grow.
            if (size <= 11.5f) d *= 0.82f;
            else if (size <= 13.5f) d *= 0.92f;
            _camBaseTarget = target;
            _camBasePos = target + dir * d;
            _camBaseSet = true;
            KeepAirClear(d);
            ApplyCameraRig();
        }

        const float ClearAirDistance = 51f; // the scene's haze and shadows were tuned for a camera this far back
        float _hazeStart = -1f, _hazeEnd, _shadowReach;

        /// <summary>A bigger floor pushes the camera back; the haze and the shadow
        /// limit move back with it, or the largest stores turn grey and flat.</summary>
        void KeepAirClear(float cameraDistance)
        {
            var urp = UnityEngine.Rendering.Universal.UniversalRenderPipeline.asset;
            if (_hazeStart < 0f)
            {
                _hazeStart = RenderSettings.fogStartDistance; _hazeEnd = RenderSettings.fogEndDistance;
                if (urp != null) _shadowReach = urp.shadowDistance;
            }
            float further = Mathf.Max(0f, cameraDistance - ClearAirDistance);
            RenderSettings.fogStartDistance = _hazeStart + further;
            RenderSettings.fogEndDistance = _hazeEnd + further;
            if (urp != null && _shadowReach > 0f) urp.shadowDistance = _shadowReach + further;
        }

        /// <summary>The shadow limit lives on a shared asset: hand it back as found.</summary>
        void RestoreShadowReach()
        {
            var urp = UnityEngine.Rendering.Universal.UniversalRenderPipeline.asset;
            if (urp != null && _shadowReach > 0f) urp.shadowDistance = _shadowReach;
        }

        float _lastAspect;
        void LateUpdate()
        {
            if (cam != null && !Mathf.Approximately(cam.aspect, _lastAspect)) { _lastAspect = cam.aspect; if (_sim != null) FitCamera(); }
        }
    }
}
