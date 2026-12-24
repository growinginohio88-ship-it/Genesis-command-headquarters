using System.Collections.Generic;
using RetailBaron.Core;
using RetailBaron.Data;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// The Town: each rival business is a small interior you can visit. Built off to the side of the store
    /// and reached by a camera move, so the store keeps running (and earning) while you look around.
    /// Uses the rival art in the ArtCatalog where it exists (WO-06/WO-07), and themed shapes in the palette
    /// colours otherwise. Layout follows WO-07: an 11 x 13 m room, a 3 x 3 fixture grid, a service counter.
    /// Owned rivals fly the Baron's gold-and-red banner.
    /// </summary>
    public class TownView : MonoBehaviour
    {
        public GameLoop game;
        public StoreView store;
        public ArtCatalog art;
        public float spacing = 30f;
        public float moveSeconds = 0.9f;

        static readonly float[] GridX = { -3.45f, 0f, 3.45f };
        static readonly float[] GridZ = { -4.1f, -1.3f, 1.5f };

        class Interior
        {
            public RivalDef def;
            public Transform root;
            public Renderer banner;
            public Renderer sign;      // Visual Pass: generated sign art over the banner
            public bool signOwned;     // sign currently shows the Baron's crest
            public readonly List<Walker> walkers = new List<Walker>();
        }

        class Walker
        {
            public Transform t;
            public PersonAnimator anim;
            public Vector3 target;
            public float wait;
        }

        readonly Dictionary<string, Interior> _interiors = new Dictionary<string, Interior>();
        Transform _root;
        Interior _current;
        Vector3 _fromPos, _toPos, _storePos;
        Quaternion _fromRot, _toRot, _storeRot;
        float _t = 1;
        bool _returning;

        public bool Visiting => _current != null;

        void Awake()
        {
            if (game == null) game = FindFirstObjectByType<GameLoop>();
            if (store == null) store = FindFirstObjectByType<StoreView>();
            if (art == null && store != null) art = store.art;
        }

        void Start() => Build();

        void Build()
        {
            if (_root != null) Destroy(_root.gameObject);
            _root = new GameObject("Town").transform;
            _root.SetParent(transform, false);
            _interiors.Clear();
            if (game == null || game.Economy == null) return;
            int i = 0;
            foreach (var r in game.Economy.rivals)
            {
                var origin = new Vector3(spacing * (i + 1) + 10f, 0, 0);
                _interiors[r.id] = BuildInterior(r, origin);
                i++;
            }
        }

        struct Theme { public Color floor, wall, fixture, accent, counter; }

        static Color Hex(string h) => ColorUtility.TryParseHtmlString(h, out var c) ? c : Color.gray;

        static Theme ThemeFor(RivalDef r)
        {
            switch (r.theme)
            {
                case "electronics": return new Theme { floor = Hex("#111827"), wall = Hex("#1F2937"), fixture = Hex("#E5E7EB"), accent = Hex("#22D3EE"), counter = Hex("#D946EF") };
                case "books": return new Theme { floor = Hex("#6B4632"), wall = Hex("#F3EAD8"), fixture = Hex("#7C4A2D"), accent = Hex("#B45309"), counter = Hex("#5B3A26") };
                case "florist": return new Theme { floor = Hex("#F3EAD8"), wall = Hex("#DCFCE7"), fixture = Hex("#166534"), accent = Hex("#F472B6"), counter = Hex("#A16207") };
            }
            return new Theme { floor = Color.gray, wall = Color.white, fixture = Color.gray, accent = Color.yellow, counter = Color.gray };
        }

        static GameObject Box(Transform parent, Vector3 pos, Vector3 size, Color c, string name)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = size;
            go.GetComponent<Renderer>().material.color = c;
            return go;
        }

        Interior BuildInterior(RivalDef r, Vector3 origin)
        {
            var it = new Interior { def = r };
            it.root = new GameObject("Rival_" + r.id).transform;
            it.root.SetParent(_root, false);
            it.root.localPosition = origin;
            var th = ThemeFor(r);
            var ra = art != null ? art.Rival(r.id) : null;

            Box(it.root, new Vector3(0, -0.05f, 0), new Vector3(11, 0.1f, 13), th.floor, "Floor");
            Box(it.root, new Vector3(0, 1.5f, -6.55f), new Vector3(11, 3f, 0.1f), th.wall, "BackWall");
            Box(it.root, new Vector3(-5.55f, 1.5f, 0), new Vector3(0.1f, 3f, 13), th.wall, "LeftWall");
            Box(it.root, new Vector3(5.55f, 1.5f, 0), new Vector3(0.1f, 3f, 13), th.wall, "RightWall");
            Box(it.root, new Vector3(0, 2.6f, -6.45f), new Vector3(10.6f, 0.25f, 0.05f), th.accent, "Trim");

            // 3 x 3 fixture grid
            int k = 0;
            foreach (var z in GridZ)
                foreach (var x in GridX)
                {
                    var pos = new Vector3(x, 0, z);
                    var prefab = ra != null && ra.fixtures != null && ra.fixtures.Length > 0 ? ra.fixtures[k % ra.fixtures.Length] : null;
                    if (prefab != null) Instantiate(prefab, it.root, false).transform.localPosition = pos;
                    else ThemedFixture(it.root, pos, r.theme, th, k);
                    k++;
                }

            // Service counter near the front, staff behind it
            var counterPos = new Vector3(3.2f, 0, 4.4f);
            if (ra != null && ra.counter != null) Instantiate(ra.counter, it.root, false).transform.localPosition = counterPos;
            else
            {
                Box(it.root, counterPos + new Vector3(0, 0.49f, 0), new Vector3(1.5f, 0.98f, 0.8f), th.counter, "Counter");
                Box(it.root, counterPos + new Vector3(0, 1.0f, 0), new Vector3(1.55f, 0.06f, 0.85f), th.accent, "CounterTop");
            }

            // Banner over the back wall: rival colours until bought, then the Baron's crest
            var banner = Box(it.root, new Vector3(0, 2.0f, -6.4f), new Vector3(3.2f, 0.9f, 0.06f), th.accent, "Banner");
            it.banner = banner.GetComponent<Renderer>();

            // Storefront dressing: the rival's own sign model over the banner, when the art
            // delivery has one (Voltage neon, Bloom & Stem sign).
            if (ra != null && ra.storefront != null)
            {
                var sign = Instantiate(ra.storefront, it.root, false);
                sign.name = "StorefrontSign";
                sign.transform.localPosition = new Vector3(0, 2.0f, -6.3f);
            }

            // Visual Pass: every rival — Page & Quill included — gets its generated sign art
            // over the banner. On buyout the sign is replaced by the Baron's crest.
            //
            // RB-U07 (deep-scan A6): this was a Quad with a runtime URP-Unlit material
            // mutated to "transparent" after creation (SetFloat _Surface + override tag,
            // renderQueue/ZWrite poked by hand, no blend state set) — the sign rendered
            // MAGENTA, Unity's broken-material colour, in every build since the Visual
            // Pass, and no PlayMode test ever visited the Town to catch it. It also
            // sampled sprite.texture across the whole quad, ignoring the sprite's rect.
            // A SpriteRenderer is the correct primitive for a sprite in 3D space: its
            // default material is the pipeline's own sprite shader, always included in
            // the player (no Shader.Find, nothing to pin), and it honours the sprite's
            // own UVs/alpha. TownSignTests now visits a rival and asserts this shape.
            var vpSign = RivalSignSprite(r.id);
            if (vpSign != null)
            {
                var signObj = new GameObject("SignArt");
                signObj.transform.SetParent(it.root, false);
                signObj.transform.localPosition = new Vector3(0, 2.0f, -6.28f);
                var sr = signObj.AddComponent<SpriteRenderer>();
                sr.sprite = vpSign;
                var b = vpSign.bounds.size;
                if (b.x > 0.01f && b.y > 0.01f)
                    signObj.transform.localScale = new Vector3(3.3f / b.x, 2.75f / b.y, 1f);
                it.sign = sr;
            }

            // A few browsing shoppers and one clerk
            var rng = new System.Random(r.id.GetHashCode());
            for (int i = 0; i < 6; i++)
            {
                var p = new Vector3(GridX[rng.Next(3)] + 1.6f * (rng.Next(2) * 2 - 1), 0, GridZ[rng.Next(3)] + 0.9f);
                it.walkers.Add(MakeWalker(it.root, p, rng));
            }
            var clerk = MakeWalker(it.root, counterPos + new Vector3(0, 0, -0.8f), rng, staff: true);
            clerk.wait = float.MaxValue;
            it.walkers.Add(clerk);
            return it;
        }

        void ThemedFixture(Transform parent, Vector3 pos, string theme, Theme th, int k)
        {
            var f = new GameObject("Fixture").transform;
            f.SetParent(parent, false);
            f.localPosition = pos;
            switch (theme)
            {
                case "electronics":
                    // display table with laptops and a TV wall piece
                    Box(f, new Vector3(0, 0.45f, 0), new Vector3(1.5f, 0.9f, 0.8f), th.fixture, "Table");
                    for (int i = 0; i < 3; i++)
                    {
                        var screen = Box(f, new Vector3(-0.5f + i * 0.5f, 1.05f, 0), new Vector3(0.36f, 0.24f, 0.03f), Color.black, "Screen");
                        screen.transform.localRotation = Quaternion.Euler(-15, 0, 0);
                        Box(screen.transform, new Vector3(0, 0, 0.6f), new Vector3(0.85f, 0.8f, 0.2f), (i + k) % 2 == 0 ? th.accent : Hex("#D946EF"), "Glow");
                    }
                    break;
                case "books":
                    Box(f, new Vector3(0, 0.65f, 0), new Vector3(1.5f, 1.3f, 0.8f), th.fixture, "Bookcase");
                    var spines = new[] { Hex("#B91C1C"), Hex("#1D4ED8"), Hex("#15803D"), Hex("#CA8A04"), Hex("#7C3AED") };
                    for (int row = 0; row < 3; row++)
                        for (int i = 0; i < 8; i++)
                            Box(f, new Vector3(-0.62f + i * 0.175f, 0.3f + row * 0.4f, 0.41f), new Vector3(0.14f, 0.3f, 0.05f), spines[(i + row + k) % spines.Length], "Book");
                    break;
                case "florist":
                    Box(f, new Vector3(0, 0.3f, 0), new Vector3(1.5f, 0.6f, 0.8f), th.counter, "Bench");
                    var petals = new[] { Hex("#F472B6"), Hex("#FACC15"), Hex("#F87171"), Hex("#C084FC"), Hex("#FFFFFF") };
                    for (int i = 0; i < 5; i++)
                    {
                        var bx = new Vector3(-0.56f + i * 0.28f, 0.72f, 0);
                        Box(f, bx, new Vector3(0.22f, 0.24f, 0.22f), Hex("#94A3B8"), "Bucket");
                        var bloom = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                        Destroy(bloom.GetComponent<Collider>());
                        bloom.transform.SetParent(f, false);
                        bloom.transform.localPosition = bx + Vector3.up * 0.28f;
                        bloom.transform.localScale = Vector3.one * 0.3f;
                        bloom.GetComponent<Renderer>().material.color = petals[(i + k) % petals.Length];
                    }
                    break;
                default:
                    Box(f, new Vector3(0, 0.6f, 0), new Vector3(1.5f, 1.2f, 0.8f), th.fixture, "Fixture");
                    break;
            }
        }

        static readonly Color[] Shirts = { Hex("#EF4444"), Hex("#22C55E"), Hex("#38BDF8"), Hex("#F59E0B"), Hex("#A855F7"), Hex("#EC4899") };

        Walker MakeWalker(Transform parent, Vector3 pos, System.Random rng, bool staff = false)
        {
            var holder = new GameObject(staff ? "Clerk" : "Visitor").transform;
            holder.SetParent(parent, false);
            holder.localPosition = pos;
            GameObject prefab = null;
            if (art != null && !staff && art.shoppers != null && art.shoppers.Length > 0) prefab = art.shoppers[rng.Next(art.shoppers.Length)];
            if (art != null && staff) prefab = art.cashier;
            Transform body;
            // 2.8.2 cast townsfolk (variants) replace puppet walkers.
            int seed = rng.Next(100000);
            var castGo = RetailBaron.Characters.Cast282.Spawn(
                staff ? RetailBaron.Characters.Cast282.Cashiers[seed % 2]
                      : RetailBaron.Characters.Cast282.CustomerFor(seed),
                staff ? "cashier" : "customer", seed);
            if (castGo != null)
            {
                castGo.transform.SetParent(holder, false);
                castGo.transform.localPosition = Vector3.zero;
                body = castGo.transform;
            }
            else if (prefab != null) body = Instantiate(prefab, holder, false).transform;
            else
            {
                body = new GameObject("Body").transform;
                body.SetParent(holder, false);
                var torso = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                Destroy(torso.GetComponent<Collider>());
                torso.transform.SetParent(body, false);
                torso.transform.localPosition = new Vector3(0, 0.55f, 0);
                torso.transform.localScale = new Vector3(0.45f, 0.5f, 0.35f);
                torso.GetComponent<Renderer>().material.color = staff ? Hex("#2563EB") : Shirts[rng.Next(Shirts.Length)];
                var head = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                Destroy(head.GetComponent<Collider>());
                head.transform.SetParent(body, false);
                head.transform.localPosition = new Vector3(0, 1.18f, 0);
                head.transform.localScale = Vector3.one * 0.34f;
                head.GetComponent<Renderer>().material.color = Hex("#F1C27D");
            }
            var w = new Walker { t = holder, anim = body.gameObject.AddComponent<PersonAnimator>(), target = pos, wait = (float)rng.NextDouble() * 2f };
            if (staff) holder.localRotation = Quaternion.Euler(0, 180, 0);
            return w;
        }

        Sprite RivalSignSprite(string id)
        {
            if (art == null || art.vpRivalSigns == null) return null;
            int idx = id == "voltage" ? 0 : id == "pagequill" ? 1 : id == "bloom" ? 2 : -1;
            return idx >= 0 && idx < art.vpRivalSigns.Length ? art.vpRivalSigns[idx] : null;
        }

        // ------------------------------------------------------------------ visiting
        Pose ViewPose(Interior it)
        {
            var cam = store.cam;
            var target = it.root.position + new Vector3(0, 0, 0.3f);
            bool portrait = cam.aspect < 0.9f;
            var dir = (portrait ? new Vector3(0, 1.8f, 0.85f) : new Vector3(0, 1.05f, 0.95f)).normalized;
            float vf = cam.fieldOfView * Mathf.Deg2Rad;
            float hf = 2 * Mathf.Atan(Mathf.Tan(vf / 2) * cam.aspect);
            float d = Mathf.Max(6.2f / Mathf.Tan(hf / 2), 7.2f / Mathf.Tan(vf / 2));
            var pos = target + dir * d;
            return new Pose(pos, Quaternion.LookRotation(target - pos));
        }

        public void Visit(RivalDef r)
        {
            if (store == null || store.cam == null || !_interiors.TryGetValue(r.id, out var it)) return;
            var cam = store.cam.transform;
            if (_current == null && !_returning) { _storePos = cam.position; _storeRot = cam.rotation; }
            _current = it;
            store.CameraLocked = true;
            store.InputEnabled = false;
            AudioDirector.Instance?.SetTown(true, r.id); // RB-U07: TownTheme while visiting
            var pose = ViewPose(it);
            _fromPos = cam.position; _fromRot = cam.rotation;
            _toPos = pose.position; _toRot = pose.rotation;
            _t = 0; _returning = false;
        }

        public void Return()
        {
            if (_current == null || store == null) return;
            AudioDirector.Instance?.SetTown(false); // RB-U07: back to the store theme
            var cam = store.cam.transform;
            _fromPos = cam.position; _fromRot = cam.rotation;
            _toPos = _storePos; _toRot = _storeRot;
            _t = 0; _returning = true;
            _current = null;
        }

        void Update()
        {
            if (game == null || game.Flagship == null) return;
            var sim = game.Flagship;
            float dt = Time.deltaTime;

            foreach (var it in _interiors.Values)
            {
                bool owned = sim.Owns(it.def);
                it.banner.material.color = owned ? new Color(0.98f, 0.8f, 0.08f) : ThemeFor(it.def).accent;
                // Buyout made visible: the rival's sign comes down, the Baron's crest goes up.
                if (it.sign != null && owned != it.signOwned)
                {
                    it.signOwned = owned;
                    var spr = owned && art != null ? art.vpCrest : RivalSignSprite(it.def.id);
                    if (spr != null && it.sign is SpriteRenderer signSr) signSr.sprite = spr;
                }
                // Walkers only move when someone is watching.
                if (it != _current) continue;
                foreach (var w in it.walkers) StepWalker(w, dt);
            }

            if (_t < 1 && store != null && store.cam != null)
            {
                _t = Mathf.Min(1, _t + dt / Mathf.Max(0.05f, moveSeconds));
                float e = _t < 0.5f ? 4 * _t * _t * _t : 1 - Mathf.Pow(-2 * _t + 2, 3) / 2;
                // Arc up a little on the way so it reads as travelling across town.
                var p = Vector3.Lerp(_fromPos, _toPos, e) + Vector3.up * Mathf.Sin(e * Mathf.PI) * 4f;
                store.cam.transform.SetPositionAndRotation(p, Quaternion.Slerp(_fromRot, _toRot, e));
                if (_t >= 1 && _returning)
                {
                    _returning = false;
                    store.CameraLocked = false;
                    store.InputEnabled = true;
                    store.FitCamera();
                }
            }
        }

        void StepWalker(Walker w, float dt)
        {
            if (w.wait == float.MaxValue) { w.anim.Play("Idle"); return; }
            var pos = w.t.localPosition;
            var d = w.target - pos; d.y = 0;
            if (d.magnitude < 0.05f)
            {
                w.anim.Play("BrowseAndPick");
                w.wait -= dt;
                if (w.wait <= 0)
                {
                    w.target = new Vector3(GridX[Random.Range(0, 3)] + Random.Range(-1.7f, 1.7f), 0, GridZ[Random.Range(0, 3)] + 0.85f);
                    w.wait = Random.Range(1.5f, 4f);
                }
                return;
            }
            w.anim.Play("Walk");
            float step = Mathf.Min(d.magnitude, 1.4f * dt);
            w.t.localPosition = pos + d.normalized * step;
            w.t.localRotation = Quaternion.Slerp(w.t.localRotation, Quaternion.LookRotation(d), dt * 10);
        }
    }
}
