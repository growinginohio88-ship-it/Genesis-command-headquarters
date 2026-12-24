using System;
using System.Collections.Generic;
using RetailBaron.Simulation;
using RetailBaron.Store.LowPoly;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// RB-2.8.2 Phase 3 — the demand model's visible half:
    ///   * parties: driver + passengers walk/shop/queue together, basket or
    ///     cart in front filling with goods, VIPs wear a gold tag;
    ///   * a full lot turns cars away on the street (OnCarTurnedAway);
    ///   * visual messes (spill / dropped goods / trash / puddle), tappable —
    ///     the Baron walks over and cleans, with a sparkle of feedback;
    ///   * janitors in uniform with mop + bucket, patrolling to messes;
    ///   * the delivery van at the west lane while goods are incoming,
    ///     crates landing at the delivery door when they arrive;
    ///   * parking/sign preview ghosts for the Build tray cards.
    /// Sim bay allocation is authoritative (Customer.BayIndex); this partial
    /// never invents capacity.
    /// </summary>
    public partial class StoreView
    {
        public event Action<Mess> MessTapped;
        public event Action<Mess> MessCleanedByBaron;

        class PartyView
        {
            public readonly List<PersonView> passengers = new List<PersonView>();
            public GameObject prop;                 // basket or cart
            public readonly List<GameObject> goods = new List<GameObject>();
            public GameObject vipTag;
            public GameObject thiefTag;
        }
        readonly Dictionary<Customer, PartyView> _parties = new Dictionary<Customer, PartyView>();
        readonly Dictionary<Mess, GameObject> _messViews = new Dictionary<Mess, GameObject>();
        readonly List<PersonView> _janitorViews = new List<PersonView>();
        readonly List<GameObject> _janitorProps = new List<GameObject>(); // mop+bucket group per janitor
        readonly List<(GameObject car, float t, int state)> _turnAways = new List<(GameObject, float, int)>();
        GameObject _deliveryVan;
        readonly List<GameObject> _deliveryCrates = new List<GameObject>();
        float _deliveryCrateT;
        Mess _baronCleanTarget;
        float _baronCleanT;
        public int PreviewParkingTier { get; private set; } = -1;
        public int PreviewSignTier { get; private set; } = -1;
        GameObject _parkingPreviewGroup;
        string _previewKey = "";

        static readonly Color CandyRed3 = new Color(0.78f, 0.10f, 0.16f);
        static readonly Color CreamCol = new Color(0.98f, 0.94f, 0.86f);

        void BindPhase3()
        {
            _sim.OnCarTurnedAway += OnCarTurnedAwayView;
            _sim.OnExteriorTierChanged += OnExteriorTierChangedView;
            _sim.OnMessSpawned += OnMessSpawnedView;
            _sim.OnMessCleaned += OnMessCleanedView;
        }
        void UnbindPhase3()
        {
            if (_sim == null) return;
            _sim.OnCarTurnedAway -= OnCarTurnedAwayView;
            _sim.OnExteriorTierChanged -= OnExteriorTierChangedView;
            _sim.OnMessSpawned -= OnMessSpawnedView;
            _sim.OnMessCleaned -= OnMessCleanedView;
        }
        void ClearPhase3Views()
        {
            _parties.Clear(); _messViews.Clear(); _janitorViews.Clear();
            _janitorProps.Clear(); _turnAways.Clear(); _deliveryCrates.Clear();
            _deliveryVan = null; _parkingPreviewGroup = null; _previewKey = "";
            _baronCleanTarget = null;
            if (_sim != null) foreach (var m in _sim.Messes) OnMessSpawnedView(m);
        }

        void OnExteriorTierChangedView()
        {
            // New bays / surfacing / sign: rebuild the dressing (exterior is
            // part of it), then the sign joins the cutaway fade again.
            BuildDressing();
            SetExteriorPreview(-1, -1);
        }

        /// <summary>Build-tray preview: ghost the next parking tier's extra
        /// bays and/or the next sign tier before the player confirms.</summary>
        public void SetExteriorPreview(int parkingTier, int signTier)
        {
            PreviewParkingTier = parkingTier;
            PreviewSignTier = signTier;
            _previewKey = ""; // force ghost rebuild next frame
            if (UseLowPoly) { RebuildSign28(); PrepareFrontFade(); }
        }

        // ------------------------------------------------------------ turn-away cars
        void OnCarTurnedAwayView(int lookSeed)
        {
            if (_root == null || _sim == null || _turnAways.Count >= 3) return;
            var car = MakeCar(Math.Abs(lookSeed));
            float frontZ = _sim.Footprint.MaxZ;
            car.transform.localPosition = new Vector3(13.5f, 0, frontZ + 11.8f); // on the street
            car.transform.localRotation = Quaternion.Euler(0, -90, 0);
            // A cream "FULL" board on the roof: the reason, readable at a glance.
            var board = Prim(PrimitiveType.Cube, car.transform, new Vector3(0, 1.66f, 0),
                new Vector3(0.9f, 0.34f, 0.06f), CreamCol, "FullBoard");
            Destroy(board.GetComponent<Collider>());
            var go = new GameObject("FullText");
            go.transform.SetParent(car.transform, false);
            go.transform.localPosition = new Vector3(0, 1.66f, 0.05f);
            go.transform.localRotation = Quaternion.Euler(0, 180, 0);
            var tm = go.AddComponent<TextMesh>();
            tm.text = "FULL";
            tm.font = art != null ? art.displayFont : null;
            tm.fontSize = 64; tm.characterSize = 0.045f;
            tm.anchor = TextAnchor.MiddleCenter; tm.alignment = TextAlignment.Center;
            tm.color = CandyRed3;
            if (art != null && art.displayFont != null) go.GetComponent<MeshRenderer>().material = art.displayFont.material;
            _turnAways.Add((car, 0f, 0));
        }

        void TickTurnAways(float dt)
        {
            if (_sim == null) return;
            float frontZ = _sim.Footprint.MaxZ;
            for (int i = _turnAways.Count - 1; i >= 0; i--)
            {
                var (car, t, state) = _turnAways[i];
                if (car == null) { _turnAways.RemoveAt(i); continue; }
                t += dt;
                var pos = car.transform.localPosition;
                if (state == 0) // drive to the lot mouth, see it's full
                {
                    var target = new Vector3(7.5f, 0, frontZ + 8.6f);
                    pos = Vector3.MoveTowards(pos, target, dt * 6.5f);
                    car.transform.localPosition = pos;
                    FaceMove(car, target - pos);
                    if (Vector3.Distance(pos, target) < 0.08f) state = 1;
                }
                else if (state == 1) // pause: full!
                {
                    if (t > 1.1f) state = 2;
                }
                else // drive away down the street
                {
                    var target = new Vector3(-15f, 0, frontZ + 11.8f);
                    pos = Vector3.MoveTowards(pos, target, dt * 8f);
                    car.transform.localPosition = pos;
                    FaceMove(car, target - pos);
                    if (Vector3.Distance(pos, target) < 0.1f)
                    {
                        Destroy(car);
                        _turnAways.RemoveAt(i);
                        continue;
                    }
                }
                _turnAways[i] = (car, t, state);
            }
        }

        static void FaceMove(GameObject go, Vector3 delta)
        {
            if (delta.sqrMagnitude < 0.0001f) return;
            float yaw = Mathf.Atan2(delta.x, delta.z) * Mathf.Rad2Deg;
            go.transform.localRotation = Quaternion.Euler(0, yaw, 0);
        }

        // ------------------------------------------------------------ parties
        PartyView EnsureParty(Customer c)
        {
            if (_parties.TryGetValue(c, out var pv)) return pv;
            pv = new PartyView();
            _parties[c] = pv;
            // Passengers: real figures, not a number. Family parties bring a
            // smaller figure (the kid) — sized right, like everyone else.
            for (int i = 1; i < c.PartySize; i++)
            {
                var p = MakeCast282Person(_root, new Vector3(c.Position.x, 0, c.Position.z),
                        "Customer", "customer", c.Look + i * 13, "Passenger")
                    ?? MakeLowPolyPerson(_root, new Vector3(c.Position.x, 0, c.Position.z),
                        (c.Look + i) % 3, c.Look + i * 7, "Passenger", stocker: false);
                if (c.Archetype == ShopperArchetype.Family && i == c.PartySize - 1)
                    p.root.transform.localScale = Vector3.one * 0.78f;
                pv.passengers.Add(p);
            }
            if (!c.IsThief) pv.prop = BuildBasketOrCart(c, pv);
            if (c.IsVip) pv.vipTag = BuildHeadTag("VIP", GoldMat, CandyRed3);
            if (c.IsThief) pv.thiefTag = BuildHeadTag("!", CandyRed3, CreamCol);
            return pv;
        }

        GameObject BuildHeadTag(string text, Color plate, Color ink)
        {
            var go = new GameObject("HeadTag_" + text);
            go.transform.SetParent(_root, false);
            var disc = Prim(PrimitiveType.Cylinder, go.transform, Vector3.zero,
                new Vector3(0.34f, 0.035f, 0.34f), plate, "TagDisc");
            disc.transform.localRotation = Quaternion.Euler(90, 0, 0);
            Destroy(disc.GetComponent<Collider>());
            var textGo = new GameObject("TagText");
            textGo.transform.SetParent(go.transform, false);
            textGo.transform.localPosition = new Vector3(0, 0, 0.03f);
            textGo.transform.localRotation = Quaternion.Euler(0, 180, 0);
            var tm = textGo.AddComponent<TextMesh>();
            tm.text = text;
            tm.font = art != null ? art.displayFont : null;
            tm.fontSize = 64; tm.characterSize = 0.038f;
            tm.anchor = TextAnchor.MiddleCenter; tm.alignment = TextAlignment.Center;
            tm.color = ink;
            if (art != null && art.displayFont != null) textGo.GetComponent<MeshRenderer>().material = art.displayFont.material;
            return go;
        }

        GameObject BuildBasketOrCart(Customer c, PartyView pv)
        {
            var go = new GameObject(c.BasketKind == 1 ? "Cart" : "Basket");
            go.transform.SetParent(_root, false);
            var steel = new Color(0.62f, 0.66f, 0.70f);
            if (c.BasketKind == 1)
            {
                // Shopping cart: wire basket (rim + slats), handle, lower rack,
                // four caster wheels. Gold handle bar = Baron fleet.
                var rim = Prim(PrimitiveType.Cube, go.transform, new Vector3(0, 0.86f, 0), new Vector3(0.62f, 0.05f, 0.86f), steel, "CartRim");
                Destroy(rim.GetComponent<Collider>());
                var tub = Prim(PrimitiveType.Cube, go.transform, new Vector3(0, 0.62f, 0), new Vector3(0.54f, 0.42f, 0.76f), new Color(0.78f, 0.81f, 0.84f), "CartTub");
                Destroy(tub.GetComponent<Collider>());
                foreach (float sx in new[] { -0.24f, 0f, 0.24f })
                {
                    var slat = Prim(PrimitiveType.Cube, go.transform, new Vector3(sx, 0.62f, 0.40f), new Vector3(0.035f, 0.44f, 0.03f), steel, "CartSlat");
                    Destroy(slat.GetComponent<Collider>());
                }
                var handle = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(0, 0.98f, -0.52f), new Vector3(0.045f, 0.34f, 0.045f), GoldMat, "CartHandle");
                handle.transform.localRotation = Quaternion.Euler(0, 0, 90);
                Destroy(handle.GetComponent<Collider>());
                var rack = Prim(PrimitiveType.Cube, go.transform, new Vector3(0, 0.22f, 0), new Vector3(0.52f, 0.04f, 0.8f), steel, "CartRack");
                Destroy(rack.GetComponent<Collider>());
                foreach (float sx in new[] { -0.26f, 0.26f })
                    foreach (float sz in new[] { -0.36f, 0.36f })
                    {
                        var wheel = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(sx, 0.09f, sz), new Vector3(0.16f, 0.05f, 0.16f), new Color(0.12f, 0.12f, 0.14f), "CartWheel");
                        wheel.transform.localRotation = Quaternion.Euler(0, 0, 90);
                        Destroy(wheel.GetComponent<Collider>());
                    }
            }
            else
            {
                // Hand basket: candy-red tub, cream rim, arched handle.
                var tub = Prim(PrimitiveType.Cube, go.transform, new Vector3(0, 0.52f, 0), new Vector3(0.42f, 0.30f, 0.32f), CandyRed3, "BasketTub");
                Destroy(tub.GetComponent<Collider>());
                var rim = Prim(PrimitiveType.Cube, go.transform, new Vector3(0, 0.68f, 0), new Vector3(0.46f, 0.045f, 0.36f), CreamCol, "BasketRim");
                Destroy(rim.GetComponent<Collider>());
                foreach (float sx in new[] { -0.20f, 0.20f })
                {
                    var post = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(sx, 0.80f, 0), new Vector3(0.03f, 0.14f, 0.03f), GoldMat, "BasketHandlePost");
                    Destroy(post.GetComponent<Collider>());
                }
                var grip = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(0, 0.95f, 0), new Vector3(0.035f, 0.22f, 0.035f), GoldMat, "BasketGrip");
                grip.transform.localRotation = Quaternion.Euler(0, 0, 90);
                Destroy(grip.GetComponent<Collider>());
            }
            // Goods that appear as the party picks (coloured like the list).
            var goodsCols = new[]
            {
                new Color(0.85f, 0.35f, 0.25f), new Color(0.35f, 0.65f, 0.35f),
                new Color(0.95f, 0.80f, 0.35f), new Color(0.40f, 0.55f, 0.85f),
                new Color(0.85f, 0.55f, 0.75f),
            };
            float gy = c.BasketKind == 1 ? 0.88f : 0.72f;
            for (int i = 0; i < 5; i++)
            {
                var g = Prim(PrimitiveType.Cube, go.transform,
                    new Vector3(-0.16f + (i % 3) * 0.16f, gy + (i / 3) * 0.13f, -0.10f + (i % 2) * 0.18f),
                    new Vector3(0.15f, 0.16f, 0.15f), goodsCols[i], "BasketGoods");
                g.transform.localRotation = Quaternion.Euler(0, i * 23f, 0);
                Destroy(g.GetComponent<Collider>());
                g.SetActive(false);
                pv.goods.Add(g);
            }
            return go;
        }

        void SyncParties(float dt)
        {
            // Drop parties whose leader left.
            var gone = new List<Customer>();
            foreach (var kv in _parties) if (!_customers.ContainsKey(kv.Key)) gone.Add(kv.Key);
            foreach (var c in gone)
            {
                var pv = _parties[c];
                foreach (var p in pv.passengers) Destroy(p.root);
                if (pv.prop != null) Destroy(pv.prop);
                if (pv.vipTag != null) Destroy(pv.vipTag);
                if (pv.thiefTag != null) Destroy(pv.thiefTag);
                _parties.Remove(c);
            }
            foreach (var kv in _customers)
            {
                var c = kv.Key;
                var pv = EnsureParty(c);
                bool moving = c.Phase == CustomerPhase.Walk;
                float sin = Mathf.Sin(c.Heading), cos = Mathf.Cos(c.Heading);
                for (int i = 0; i < pv.passengers.Count; i++)
                {
                    // Beside-and-behind the leader, queueing together too.
                    float side = (i % 2 == 0 ? 0.55f : -0.55f) * (1 + i / 2);
                    float back = -0.45f - 0.35f * (i / 2);
                    var pos = new Vec2(c.Position.x + cos * side + sin * back,
                                       c.Position.z - sin * side + cos * back);
                    MovePerson(pv.passengers[i], pos, c.Heading, moving, dt);
                    if (pv.passengers[i].anim != null)
                        pv.passengers[i].anim.Play(moving ? "Walk" : c.Phase == CustomerPhase.Pick ? "BrowseAndPick" : "Idle");
                }
                if (pv.prop != null)
                {
                    float ahead = c.BasketKind == 1 ? 0.62f : 0.42f;
                    pv.prop.transform.localPosition = new Vector3(
                        c.Position.x + sin * ahead, 0, c.Position.z + cos * ahead);
                    pv.prop.transform.localRotation = Quaternion.Euler(0, c.Heading * Mathf.Rad2Deg, 0);
                    for (int i = 0; i < pv.goods.Count; i++)
                        pv.goods[i].SetActive(c.Items > i);
                }
                if (pv.vipTag != null)
                    pv.vipTag.transform.localPosition = new Vector3(c.Position.x, 2.05f, c.Position.z);
                if (pv.thiefTag != null)
                {
                    // The flee marker: only once he has goods and is running.
                    bool fleeing = c.Phase == CustomerPhase.Walk && c.Items > 0;
                    pv.thiefTag.SetActive(fleeing);
                    pv.thiefTag.transform.localPosition = new Vector3(c.Position.x, 2.0f, c.Position.z);
                }
            }
        }

        // ------------------------------------------------------------ messes
        void OnMessSpawnedView(Mess m)
        {
            if (_root == null || _messViews.ContainsKey(m)) return;
            var go = new GameObject("Mess_" + m.Kind);
            go.transform.SetParent(_root, false);
            go.transform.localPosition = new Vector3(m.x, 0, m.z);
            go.transform.localRotation = Quaternion.Euler(0, m.seed * 360f, 0);
            float s = 0.8f + m.seed * 0.5f;
            switch (m.Kind)
            {
                case MessKind.Spill:
                {
                    var cols = new[] { new Color(0.55f, 0.15f, 0.35f), new Color(0.85f, 0.55f, 0.15f), new Color(0.35f, 0.55f, 0.25f) };
                    var col = cols[Mathf.Abs((int)(m.seed * 97)) % cols.Length];
                    Disc(go, new Vector3(0, 0.015f, 0), 0.62f * s, col, "SpillMain");
                    Disc(go, new Vector3(0.38f * s, 0.016f, 0.22f * s), 0.30f * s, col, "SpillDrop");
                    Disc(go, new Vector3(-0.34f * s, 0.016f, -0.18f * s), 0.22f * s, col, "SpillDrop");
                    var bottle = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(0.15f, 0.07f, -0.30f),
                        new Vector3(0.13f, 0.17f, 0.13f), col, "SpillBottle");
                    bottle.transform.localRotation = Quaternion.Euler(90, 0, 25);
                    Destroy(bottle.GetComponent<Collider>());
                    break;
                }
                case MessKind.DroppedGoods:
                {
                    var cols = new[] { CandyRed3, GoldMat, new Color(0.3f, 0.55f, 0.8f), new Color(0.4f, 0.7f, 0.35f) };
                    for (int i = 0; i < 5; i++)
                    {
                        float a = i * 1.26f + m.seed * 3f;
                        var item = Prim(i % 2 == 0 ? PrimitiveType.Cube : PrimitiveType.Cylinder, go.transform,
                            new Vector3(Mathf.Cos(a) * 0.34f * s, 0.09f, Mathf.Sin(a) * 0.34f * s),
                            i % 2 == 0 ? new Vector3(0.20f, 0.18f, 0.20f) : new Vector3(0.14f, 0.11f, 0.14f),
                            cols[i % cols.Length], "DroppedItem");
                        item.transform.localRotation = Quaternion.Euler(i * 37f, i * 61f, 0);
                        Destroy(item.GetComponent<Collider>());
                    }
                    var crate = Prim(PrimitiveType.Cube, go.transform, new Vector3(0, 0.10f, 0),
                        new Vector3(0.44f, 0.20f, 0.36f), new Color(0.71f, 0.53f, 0.31f), "DroppedCrate");
                    crate.transform.localRotation = Quaternion.Euler(0, 18, 8);
                    Destroy(crate.GetComponent<Collider>());
                    break;
                }
                case MessKind.Trash:
                {
                    for (int i = 0; i < 4; i++)
                    {
                        float a = i * 1.7f + m.seed * 5f;
                        var ball = Prim(PrimitiveType.Sphere, go.transform,
                            new Vector3(Mathf.Cos(a) * 0.30f * s, 0.07f, Mathf.Sin(a) * 0.30f * s),
                            Vector3.one * (0.13f + (i % 3) * 0.03f), CreamCol, "TrashBall");
                        ball.transform.localScale = new Vector3(ball.transform.localScale.x, ball.transform.localScale.y * 0.75f, ball.transform.localScale.z);
                        Destroy(ball.GetComponent<Collider>());
                    }
                    var cup = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(0.1f, 0.08f, 0.28f),
                        new Vector3(0.15f, 0.10f, 0.15f), CandyRed3, "TrashCup");
                    cup.transform.localRotation = Quaternion.Euler(95, 0, 0);
                    Destroy(cup.GetComponent<Collider>());
                    var sheet = Prim(PrimitiveType.Cube, go.transform, new Vector3(-0.2f, 0.012f, -0.15f),
                        new Vector3(0.34f, 0.02f, 0.26f), new Color(0.94f, 0.92f, 0.88f), "TrashSheet");
                    sheet.transform.localRotation = Quaternion.Euler(0, 32, 0);
                    Destroy(sheet.GetComponent<Collider>());
                    break;
                }
                default: // Puddle
                {
                    var water = new Color(0.45f, 0.62f, 0.78f);
                    Disc(go, new Vector3(0, 0.014f, 0), 0.70f * s, water, "PuddleMain");
                    Disc(go, new Vector3(0.42f * s, 0.015f, -0.15f * s), 0.34f * s, water, "PuddleLobe");
                    foreach (float r in new[] { 0.30f, 0.48f })
                    {
                        var ring = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(0, 0.02f, 0),
                            new Vector3(r * s, 0.012f, r * s), new Color(0.75f, 0.86f, 0.94f), "PuddleRing");
                        Destroy(ring.GetComponent<Collider>());
                    }
                    break;
                }
            }
            // Tap target: generous, flat, never blocks a path (sim-side too).
            var tt = go.AddComponent<TapTarget>();
            tt.kind = TapTarget.Kind.Mess;
            tt.mess = m;
            var col2 = go.AddComponent<BoxCollider>();
            col2.center = new Vector3(0, 0.12f, 0);
            col2.size = new Vector3(1.1f, 0.24f, 1.1f);
            _messViews[m] = go;
        }

        void Disc(GameObject parent, Vector3 pos, float radius, Color col, string name)
        {
            var d = Prim(PrimitiveType.Cylinder, parent.transform, pos,
                new Vector3(radius, 0.03f, radius * 0.78f), col, name);
            // Phase 4: wet sheen — spills/puddles catch the light instead
            // of reading as flat paint (emissive lift, still fixed discs).
            d.GetComponent<Renderer>().material = LowPoly.LowPolyPalette.EmissiveMat(
                col, col * 0.35f);
            Destroy(d.GetComponent<Collider>());
        }

        void OnMessCleanedView(Mess m)
        {
            if (_messViews.TryGetValue(m, out var go))
            {
                _messViews.Remove(m);
                if (go != null) Destroy(go);
            }
            if (_baronCleanTarget == m) _baronCleanTarget = null;
        }

        /// <summary>Tap-a-mess: the Baron walks over and cleans it himself.
        /// Works from the normal view and Baron mode alike.</summary>
        public void BaronCleanMess(Mess m)
        {
            if (m == null || _sim == null) return;
            _baronCleanTarget = m;
            _baronCleanT = 0f;
            RouteBaronTo(new Vec2(m.x, m.z));
            MessTapped?.Invoke(m);
        }

        void TickBaronClean(float dt)
        {
            if (_baronCleanTarget == null || _sim == null) return;
            if (!_sim.Messes.Contains(_baronCleanTarget)) { _baronCleanTarget = null; return; }
            var bp = BaronPosition;
            float dx = bp.x - _baronCleanTarget.x, dz = bp.z - _baronCleanTarget.z;
            if (dx * dx + dz * dz > 0.55f * 0.55f) { _baronCleanT = 0f; return; }
            // Arrived: a beat of scrubbing, then it's gone — with feedback.
            _baronCleanT += dt;
            var fig = BaronFigure();
            if (fig != null) fig.SetPose(FigurePose.Point, 0.2f);
            if (_baronCleanT < 0.7f) return;
            var m = _baronCleanTarget;
            _baronCleanTarget = null;
            _sim.CleanMess(m);
            MessCleanedByBaron?.Invoke(m);
        }

        // ------------------------------------------------------------ janitors
        void SyncJanitorViews(float dt)
        {
            if (_root == null || _sim == null) return;
            while (_janitorViews.Count < _sim.Janitors.Count)
            {
                int i = _janitorViews.Count;
                var v = MakeCast282Person(_root, Vector3.zero, RetailBaron.Characters.Cast282.JanitorFor(i), "janitor", i * 11 + 5, "Janitor" + i)
                    ?? MakeLowPolyJanitor(Vector3.zero, i);
                var props = BuildMopBucket();
                props.transform.SetParent(v.root.transform, false);
                _janitorViews.Add(v);
                _janitorProps.Add(props);
            }
            while (_janitorViews.Count > _sim.Janitors.Count)
            {
                int last = _janitorViews.Count - 1;
                Destroy(_janitorViews[last].root);
                _janitorViews.RemoveAt(last);
                _janitorProps.RemoveAt(last);
            }
            for (int i = 0; i < _janitorViews.Count; i++)
            {
                var j = _sim.Janitors[i];
                bool walking = j.Phase == JanitorPhase.Walk;
                MovePerson(_janitorViews[i], j.Position, j.Heading, walking, dt);
                if (_janitorViews[i].anim != null)
                    _janitorViews[i].anim.Play(j.Phase == JanitorPhase.Clean ? "BrowseAndPick" : walking ? "Walk" : "Idle");
                // Mop swings while cleaning; bucket rides beside him.
                var mop = _janitorProps[i].transform.Find("Mop");
                if (mop != null)
                    mop.localRotation = Quaternion.Euler(
                        j.Phase == JanitorPhase.Clean ? 38f + Mathf.Sin(Time.time * 7f + i) * 16f : 12f, 0, 0);
                DressFigure(_janitorViews[i].root, StaffLabel(StaffRole.Janitor, i),
                    new Color(0.08f, 0.48f, 0.44f), 2.0f);
            }
        }

        GameObject BuildMopBucket()
        {
            var go = new GameObject("MopBucket");
            var bucket = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(0.42f, 0.17f, 0.18f),
                new Vector3(0.36f, 0.17f, 0.36f), new Color(0.85f, 0.62f, 0.16f), "Bucket");
            Destroy(bucket.GetComponent<Collider>());
            var water = Prim(PrimitiveType.Cylinder, go.transform, new Vector3(0.42f, 0.32f, 0.18f),
                new Vector3(0.30f, 0.03f, 0.30f), new Color(0.45f, 0.62f, 0.78f), "BucketWater");
            Destroy(water.GetComponent<Collider>());
            var wringer = Prim(PrimitiveType.Cube, go.transform, new Vector3(0.42f, 0.40f, -0.02f),
                new Vector3(0.30f, 0.14f, 0.16f), CandyRed3, "Wringer");
            Destroy(wringer.GetComponent<Collider>());
            var mop = new GameObject("Mop");
            mop.transform.SetParent(go.transform, false);
            mop.transform.localPosition = new Vector3(0.10f, 0.05f, 0.42f);
            var handle = Prim(PrimitiveType.Cylinder, mop.transform, new Vector3(0, 0.62f, 0),
                new Vector3(0.035f, 0.62f, 0.035f), new Color(0.71f, 0.53f, 0.31f), "MopHandle");
            Destroy(handle.GetComponent<Collider>());
            var head = Prim(PrimitiveType.Sphere, mop.transform, new Vector3(0, 0.06f, 0),
                new Vector3(0.30f, 0.16f, 0.30f), CreamCol, "MopHead");
            Destroy(head.GetComponent<Collider>());
            foreach (float a in new[] { 0f, 90f, 180f, 270f })
            {
                var strand = Prim(PrimitiveType.Cylinder, mop.transform,
                    new Vector3(Mathf.Cos(a * Mathf.Deg2Rad) * 0.11f, 0.05f, Mathf.Sin(a * Mathf.Deg2Rad) * 0.11f),
                    new Vector3(0.07f, 0.09f, 0.07f), new Color(0.92f, 0.89f, 0.82f), "MopStrand");
                Destroy(strand.GetComponent<Collider>());
            }
            return go;
        }

        // ------------------------------------------------------------ delivery van
        void TickDeliveryVan(float dt)
        {
            if (_root == null || _sim == null) return;
            bool incoming = _sim.Warehouse.IncomingUnits > 0;
            var rect = _sim.Footprint;
            float laneX = rect.MinX - 1.35f;
            float doorZ = rect.MinZ + 1.6f;
            if (incoming && _deliveryVan == null)
            {
                _deliveryVan = BuildDeliveryVan();
                _deliveryVan.transform.localPosition = new Vector3(laneX, 0, rect.MaxZ + 7f);
            }
            if (_deliveryVan != null)
            {
                var target = incoming
                    ? new Vector3(laneX, 0, doorZ + 0.4f)
                    : new Vector3(laneX, 0, rect.MaxZ + 9f);
                var pos = Vector3.MoveTowards(_deliveryVan.transform.localPosition, target, dt * 5.5f);
                _deliveryVan.transform.localPosition = pos;
                _deliveryVan.transform.localRotation = Quaternion.Euler(0, incoming ? 180 : 0, 0);
                if (!incoming && Vector3.Distance(pos, target) < 0.15f)
                {
                    Destroy(_deliveryVan);
                    _deliveryVan = null;
                }
            }
            // Crates at the door mirror ready closet goods (capped, honest).
            int want = Mathf.Min(6, _sim.Warehouse.ReadyUnits / 4);
            if (_deliveryCrates.Count != want)
            {
                foreach (var c in _deliveryCrates) Destroy(c);
                _deliveryCrates.Clear();
                for (int i = 0; i < want; i++)
                {
                    var crate = Prim(PrimitiveType.Cube, _root,
                        new Vector3(laneX - 0.55f + (i % 2) * 0.68f, 0.30f + (i / 4) * 0.62f, doorZ + 1.35f + (i % 4 / 2) * 0.7f),
                        Vector3.one * 0.58f, new Color(0.71f, 0.53f, 0.31f), "ReadyCrate");
                    crate.transform.localRotation = Quaternion.Euler(0, i * 13f, 0);
                    Destroy(crate.GetComponent<Collider>());
                    var band = Prim(PrimitiveType.Cube, crate.transform, new Vector3(0, 0.30f, 0),
                        new Vector3(1.02f, 0.10f, 1.02f), CandyRed3, "CrateBand");
                    Destroy(band.GetComponent<Collider>());
                    _deliveryCrates.Add(crate);
                }
            }
        }

        GameObject BuildDeliveryVan()
        {
            var van = new GameObject("DeliveryVan");
            van.transform.SetParent(_root, false);
            var box = Prim(PrimitiveType.Cube, van.transform, new Vector3(0, 1.15f, -0.55f),
                new Vector3(1.7f, 1.9f, 2.6f), CreamCol, "VanBox");
            Destroy(box.GetComponent<Collider>());
            var stripe = Prim(PrimitiveType.Cube, van.transform, new Vector3(0, 0.85f, -0.55f),
                new Vector3(1.74f, 0.34f, 2.64f), CandyRed3, "VanStripe");
            Destroy(stripe.GetComponent<Collider>());
            var cab = Prim(PrimitiveType.Cube, van.transform, new Vector3(0, 0.72f, 1.35f),
                new Vector3(1.6f, 1.05f, 1.15f), CandyRed3, "VanCab");
            Destroy(cab.GetComponent<Collider>());
            var shield = Prim(PrimitiveType.Cube, van.transform, new Vector3(0, 1.02f, 1.86f),
                new Vector3(1.34f, 0.52f, 0.06f), new Color(0.35f, 0.52f, 0.66f), "VanShield");
            Destroy(shield.GetComponent<Collider>());
            var crest = Prim(PrimitiveType.Cylinder, van.transform, new Vector3(0.87f, 1.45f, -0.55f),
                new Vector3(0.62f, 0.04f, 0.62f), GoldMat, "VanCrest");
            crest.transform.localRotation = Quaternion.Euler(0, 0, 90);
            Destroy(crest.GetComponent<Collider>());
            var crest2 = Prim(PrimitiveType.Cylinder, van.transform, new Vector3(-0.87f, 1.45f, -0.55f),
                new Vector3(0.62f, 0.04f, 0.62f), GoldMat, "VanCrest");
            crest2.transform.localRotation = Quaternion.Euler(0, 0, 90);
            Destroy(crest2.GetComponent<Collider>());
            foreach (float sx in new[] { -0.78f, 0.78f })
                foreach (float sz in new[] { -1.35f, 1.30f })
                {
                    var wheel = Prim(PrimitiveType.Cylinder, van.transform, new Vector3(sx, 0.34f, sz),
                        new Vector3(0.62f, 0.16f, 0.62f), new Color(0.10f, 0.10f, 0.12f), "VanWheel");
                    wheel.transform.localRotation = Quaternion.Euler(0, 0, 90);
                    Destroy(wheel.GetComponent<Collider>());
                    var hub = Prim(PrimitiveType.Cylinder, van.transform, new Vector3(sx * 1.04f, 0.34f, sz),
                        new Vector3(0.26f, 0.05f, 0.26f), GoldMat, "VanHub");
                    hub.transform.localRotation = Quaternion.Euler(0, 0, 90);
                    Destroy(hub.GetComponent<Collider>());
                }
            return van;
        }

        // ------------------------------------------------------------ preview ghost
        void TickExteriorPreview()
        {
            if (_sim == null || _root == null) return;
            string key = PreviewParkingTier + "|" + _sim.ParkingBayCount + "|" + _sim.Footprint.Width;
            if (key == _previewKey) return;
            _previewKey = key;
            if (_parkingPreviewGroup != null) Destroy(_parkingPreviewGroup);
            _parkingPreviewGroup = null;
            if (PreviewParkingTier <= _sim.Sandbox.ParkingTier) return;
            int newBays = ExteriorHooks.BayCountForTier(PreviewParkingTier);
            float frontZ = _sim.Footprint.MaxZ;
            var group = new GameObject("ParkingPreview");
            group.transform.SetParent(_root, false);
            _parkingPreviewGroup = group;
            var ghost = new Color(0.98f, 0.80f, 0.30f, 0.55f);
            for (int i = 0; i < newBays; i++)
            {
                float bx = _sim.Footprint.CentreX + (i - (newBays - 1) / 2f) * 2.5f;
                foreach (float off in new[] { -1.05f, 1.05f })
                {
                    var line = Prim(PrimitiveType.Cube, group.transform, new Vector3(bx + off, 0.05f, frontZ + 7.0f),
                        new Vector3(0.12f, 0.06f, 4.2f), ghost, "PreviewBayLine");
                    Destroy(line.GetComponent<Collider>());
                }
                var disc = Prim(PrimitiveType.Cylinder, group.transform, new Vector3(bx, 0.06f, frontZ + 4.65f),
                    new Vector3(0.44f, 0.06f, 0.44f), ghost, "PreviewBayDisc");
                Destroy(disc.GetComponent<Collider>());
            }
        }

        /// <summary>Concise role tag text for world nameplates (RB-2.8.3: crisp, non-overlapping).</summary>
        string StaffLabel(StaffRole role, int index)
        {
            return role.ToString().ToUpperInvariant();
        }

        void Phase3Frame(float dt)
        {
            if (_sim == null || _root == null) return;
            SyncParties(dt);
            SyncJanitorViews(dt);
            TickTurnAways(dt);
            TickDeliveryVan(dt);
            TickBaronClean(dt);
            TickExteriorPreview();
        }
    }
}
