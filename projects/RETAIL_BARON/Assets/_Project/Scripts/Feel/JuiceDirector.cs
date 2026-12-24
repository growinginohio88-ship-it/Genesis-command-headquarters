using System.Collections.Generic;
using RetailBaron.Core;
using RetailBaron.Simulation;
using RetailBaron.Store;
using RetailBaron.UI;
using UnityEngine;

namespace RetailBaron.Feel
{
    /// <summary>
    /// Wires the 12 triggers in RB_Juice_Haptics_Spec.csv to the simulation: bursts, squash-and-pop,
    /// camera shake, Baron reactions, sounds and haptics. Bursts are pooled little meshes moved by this
    /// script, so they work in any render pipeline without particle materials. Replace a burst with the
    /// VFX team's prefab later without touching the game rules.
    /// </summary>
    [DefaultExecutionOrder(-50)]
    public class JuiceDirector : MonoBehaviour
    {
        public GameLoop game;
        public StoreView store;
        [Range(0, 1)] public float shakeStrength = 1f;
        public int maxBits = 160;

        StoreSimulation _hooked;
        float _shake;
        Vector3 _shakeOffset;
        float _doorCooldown, _soldOutCooldown, _basketCooldown, _happyCooldown;

        // ---- pooled burst bits ----
        class Bit { public bool coin; public Transform t; public Renderer r; public Vector3 v; public float age, life, spin; public Vector3 baseScale; public bool gravity; }
        readonly List<Bit> _live = new List<Bit>();
        readonly Stack<Bit>[] _pool = { new Stack<Bit>(), new Stack<Bit>() }; // [0] cubes, [1] coins

        // ---- squash/pop tweens ----
        class Pop { public Transform t; public Vector3 baseScale; public float age, delay; public float from; }
        readonly List<Pop> _pops = new List<Pop>();
        readonly HashSet<Transform> _popping = new HashSet<Transform>();

        static readonly Color Gold = new Color(0.98f, 0.8f, 0.08f), GoldDeep = new Color(0.85f, 0.64f, 0.02f);
        static readonly Color Cyan = new Color(0.22f, 0.74f, 0.97f), Red = new Color(0.86f, 0.15f, 0.15f), Grey = new Color(0.58f, 0.64f, 0.72f);
        static readonly Color[] Confetti = { Gold, Red, Cyan, new Color(0.13f, 0.77f, 0.37f), new Color(0.96f, 0.45f, 0.71f), Color.white };

        void Awake()
        {
            if (game == null) game = FindFirstObjectByType<GameLoop>();
            if (store == null) store = FindFirstObjectByType<StoreView>();
        }

        void OnEnable()
        {
            if (store != null) { store.ShelfTapped += ShelfTapped; store.RegisterTapped += RegisterTapped; }
        }

        void OnDisable()
        {
            if (store != null) { store.ShelfTapped -= ShelfTapped; store.RegisterTapped -= RegisterTapped; }
            Unhook();
        }

        void Hook(StoreSimulation s)
        {
            if (_hooked == s) return;
            Unhook();
            _hooked = s;
            s.OnSale += Sale;
            s.OnItemPicked += ItemPicked;
            s.OnRestock += Restock;
            s.OnSoldOut += SoldOut;
            s.OnWalkout += Walkout;
            s.OnThiefCaught += ThiefCaught;
            s.OnThiefEscaped += ThiefEscaped;
            s.OnGoalComplete += Goal;
            s.OnTierUp += TierUp;
            s.OnRushStart += RushStart;
            s.OnRushEnd += RushEnd;
            s.OnBuyout += Buyout;
            s.OnShelfBuilt += ShelfBuilt;
            s.OnUpgrade += Upgrade;
            s.OnCustomerSpawned += Spawned;
            AudioDirector.Instance?.SetRush(s.Rushing);
        }

        void Unhook()
        {
            var s = _hooked;
            if (s == null) return;
            s.OnSale -= Sale; s.OnItemPicked -= ItemPicked; s.OnRestock -= Restock; s.OnSoldOut -= SoldOut; s.OnWalkout -= Walkout;
            s.OnThiefCaught -= ThiefCaught; s.OnThiefEscaped -= ThiefEscaped;
            s.OnGoalComplete -= Goal; s.OnTierUp -= TierUp; s.OnRushStart -= RushStart; s.OnRushEnd -= RushEnd;
            s.OnBuyout -= Buyout; s.OnShelfBuilt -= ShelfBuilt; s.OnUpgrade -= Upgrade; s.OnCustomerSpawned -= Spawned;
            _hooked = null;
        }

        static AudioDirector Audio => AudioDirector.Instance;
        bool Watching => store != null && store.InputEnabled; // not off visiting the Town

        // ------------------------------------------------------------------ triggers
        void Sale(Customer c, int amount, bool manual)
        {
            var at = CustomerPos(c) + Vector3.up * 1.2f;
            if (manual)
            {
                int step = Mathf.Clamp(Mathf.RoundToInt((_hooked.Combo - 1f) / Mathf.Max(0.01f, _hooked.E.comboGain)), 0, 5);
                Audio?.Play(Sfx.Scan, step);
                Haptics.Play(Haptics.Pattern.SelectionTick, step);
                if (_hooked.Combo > 1.001f) Burst(at, 6 + step * 2, Cyan, 2.6f, 0.5f, 0.07f, false);  // VFX-02 ComboFlare
            }
            // Automatic (cashier) sales stay silent on the hands: buzzing every second would wear thin fast.
            if (!Watching) return;
            // RB-U07: now and then a served shopper hums happily — the WO-10 ShopperHappy
            // clip, cooled down so it stays a garnish, never a loop.
            if (_happyCooldown <= 0) { _happyCooldown = 5f; Audio?.Play(Sfx.Happy, 0, 0.35f); }
            Audio?.Play(Sfx.Coin, 0, manual ? 0.9f : 0.5f);
            if (!manual) Audio?.Play(Sfx.Drawer, 0, 0.4f);
            Burst(at, Mathf.Clamp(3 + amount / 15, 4, 14), Gold, 3.2f, 0.8f, 0.09f, true, coin: true); // VFX-01 CoinBurst
            if (store.Register != null) Squash(store.Register, 0.04f);
        }

        void Restock(Shelf s, int units, int cost)
        {
            if (!Watching) return;
            var units3d = store.ShelfUnits(s);
            if (units3d != null)
                for (int i = Mathf.Max(0, s.Stock - units); i < s.Stock && i < units3d.Count; i++)
                    PopIn(units3d[i].transform, (i - (s.Stock - units)) * 0.025f); // shelf pop-in 0.6 -> 1.08 -> 1.0
            var t = store.ShelfTransform(s);
            if (t != null) Burst(t.position + Vector3.up * 1.1f, 8, Gold, 1.6f, 0.6f, 0.05f, false); // VFX-03 RestockSparkle
            Audio?.Play(Sfx.Restock, 0, 0.6f);
        }

        void ShelfTapped(Shelf s, int units)
        {
            if (units > 0) { Haptics.Play(Haptics.Pattern.MediumImpact); return; }
            var t = store.ShelfTransform(s);
            if (s.Stock >= s.MaxStock) { if (t != null) Squash(t, 0.05f); Audio?.Play(Sfx.Tap); return; }
            Audio?.Play(Sfx.Error);
            Haptics.Play(Haptics.Pattern.DoubleTapWarn);
            if (t != null) Squash(t, 0.08f);
            GameHud.Instance?.Toast($"Need {UiKit.Money(s.Product.unitCost)} to restock", Palette.InkNavySoft, true);
        }

        void RegisterTapped(bool scanned)
        {
            if (scanned) return;
            Audio?.Play(Sfx.Tap, 0, 0.5f);
            if (store.Register != null) Squash(store.Register, 0.03f);
        }

        void SoldOut(Customer c, Shelf s)
        {
            if (!Watching) return;
            var t = store.ShelfTransform(s);
            if (t != null) Burst(t.position + Vector3.up * 1.4f, 6, Grey, 1.2f, 0.7f, 0.08f, false); // VFX-04 SoldOut
            if (_soldOutCooldown > 0) return;
            _soldOutCooldown = 1.5f;
            Audio?.Play(Sfx.Error, 0, 0.5f);
            Haptics.Play(Haptics.Pattern.DoubleTapWarn);
        }

        void Walkout(Customer c)
        {
            Haptics.Play(Haptics.Pattern.HeavyThud);
            if (!Watching) return;
            Burst(CustomerPos(c) + Vector3.up * 1.6f, 10, Red, 1.8f, 0.7f, 0.1f, false); // VFX-05 WalkoutStorm
            Audio?.Play(Sfx.Walkout);
            store.Baron?.React("BaronWorried", 1.6f, 0.08f);
            Shake(0.15f);
        }

        // RB-W4: the catch is a celebration, not a punishment — a gold burst and
        // the "gotcha" sound (SoundBank.thiefCaught slot; the synthesized
        // fallback plays until a real clip is assigned). The thief's figure is
        // already despawning happily, so the burst marks the spot.
        void ThiefCaught(Customer c)
        {
            Audio?.Play(Sfx.Caught);
            Haptics.Play(Haptics.Pattern.SuccessChord);
            if (!Watching) return;
            Burst(CustomerPos(c) + Vector3.up * 1.2f, 12, Gold, 2.4f, 0.7f, 0.08f, false);
            GameHud.Instance?.Toast("Caught! Goods recovered +$10", GoldDeep);
        }

        // RB-W4: an escape is quiet by design — a small grey puff at the door,
        // no alarm, no Baron worry (a thief is an event, not a tax).
        void ThiefEscaped(Customer c)
        {
            if (!Watching) return;
            Burst(CustomerPos(c) + Vector3.up * 1f, 6, Grey, 1.2f, 0.6f, 0.08f, false);
            Audio?.Play(Sfx.Walkout, 0, 0.35f);
        }

        // RB-U07: the basket rattle finally has its moment — an item lands in a basket.
        void ItemPicked(Customer c, Shelf s)
        {
            if (!Watching || _basketCooldown > 0) return;
            _basketCooldown = 0.35f;
            Audio?.Play(Sfx.Basket, 0, 0.5f);
        }

        void Goal(int n, GoalDef g)
        {
            Audio?.Play(Sfx.Goal);
            Audio?.Play(Sfx.Chuckle, 0, 0.7f); // RB-U07: the Baron laughs along with his own party
            Haptics.Play(Haptics.Pattern.SuccessChord);
            if (!Watching) return;
            store.Baron?.React("BaronCelebrate", 1.8f, 0.25f);
            ConfettiAtBaron(36); // VFX-06 GoalConfetti
        }

        void TierUp(int tier)
        {
            Audio?.Play(Sfx.TierUp);
            Audio?.Play(Sfx.Chuckle, 0, 0.8f); // RB-U07: rank-ups are the Baron's favourite joke
            Haptics.Play(Haptics.Pattern.FanfareBurst);
            store.Baron?.React("BaronCelebrate", 2.4f, 0.35f);
            Shake(0.55f);
            // VFX-07 TierUpFireworks: a few rockets over the floor
            var centre = store.Root != null ? store.Root.position : Vector3.zero;
            for (int i = 0; i < 4; i++)
            {
                var p = centre + new Vector3(Random.Range(-4f, 4f), 3.5f + Random.Range(0, 1.5f), Random.Range(-5f, 1f));
                Burst(p, 26, Confetti[i % Confetti.Length], 4.5f, 1.1f, 0.08f, true);
            }
        }

        void RushStart()
        {
            Audio?.SetRush(true);
            Haptics.Play(Haptics.Pattern.RhythmicPulse);
            Shake(0.2f);
        }

        void RushEnd() => Audio?.SetRush(false);

        void Buyout(RivalDef r)
        {
            Audio?.Play(Sfx.Buyout);
            Haptics.Play(Haptics.Pattern.StampSlam);
            Shake(0.45f);
            store.Baron?.React("BaronCelebrate", 2f, 0.3f);
            var cam = store.cam;
            if (cam != null) Burst(cam.transform.position + cam.transform.forward * 8f, 40, Gold, 4f, 1.2f, 0.09f, true, coin: true); // VFX-09 BuyoutStamp
        }

        void ShelfBuilt(Shelf s)
        {
            Haptics.Play(Haptics.Pattern.MediumImpact);
            var t = store.ShelfTransform(s);
            if (t == null) return;
            PopIn(t, 0f);
            Burst(t.position + Vector3.up * 0.6f, 18, Gold, 2.5f, 0.8f, 0.08f, true);
        }

        void Upgrade(UpgradeId id, int level)
        {
            if (id == UpgradeId.Cashier || id == UpgradeId.Stocker) ConfettiAtBaron(14);
        }

        void Spawned(Customer c)
        {
            if (_doorCooldown > 0 || !Watching) return;
            _doorCooldown = 2.5f;
            Audio?.Play(Sfx.Door, 0, 0.35f);
        }

        // ------------------------------------------------------------------ helpers
        Vector3 CustomerPos(Customer c)
        {
            var t = store.CustomerTransform(c);
            return t != null ? t.position : store.World(c.Position);
        }

        void ConfettiAtBaron(int n)
        {
            var p = store.Baron != null ? store.Baron.transform.position : (store.Register != null ? store.Register.position : Vector3.zero);
            for (int i = 0; i < n; i++)
                Burst(p + Vector3.up * 2.2f, 1, Confetti[Random.Range(0, Confetti.Length)], 3.5f, 1.4f, 0.07f, true);
        }

        public void Shake(float amount) => _shake = Mathf.Max(_shake, amount * shakeStrength);

        /// <summary>Public celebration for systems the event graph doesn't cover (rank-up card, placement confirm).</summary>
        public void CelebrateAtBaron(int n = 30) => ConfettiAtBaron(n);

        /// <summary>Public one-off burst at a world point (placement pulse, decor placed).</summary>
        public void BurstAt(Vector3 at, Color color, int count = 10) => Burst(at, count, color, 2.2f, 0.7f, 0.07f, true);

        void Squash(Transform t, float amount)
        {
            if (_popping.Contains(t)) return;
            _popping.Add(t);
            _pops.Add(new Pop { t = t, baseScale = t.localScale, age = 0, from = 1 - amount * 4 });
        }

        void PopIn(Transform t, float delay)
        {
            if (_popping.Contains(t)) return;
            _popping.Add(t);
            _pops.Add(new Pop { t = t, baseScale = t.localScale, age = -delay, from = 0.6f });
            t.localScale = t.localScale * 0.6f;
        }

        void Burst(Vector3 at, int count, Color color, float speed, float life, float size, bool gravity, bool coin = false)
        {
            for (int i = 0; i < count; i++)
            {
                if (_live.Count >= maxBits) break;
                Bit b;
                var pool = _pool[coin ? 1 : 0];
                if (pool.Count > 0) { b = pool.Pop(); b.t.gameObject.SetActive(true); }
                else
                {
                    var go = GameObject.CreatePrimitive(coin ? PrimitiveType.Cylinder : PrimitiveType.Cube);
                    go.name = "JuiceBit";
                    Destroy(go.GetComponent<Collider>());
                    go.transform.SetParent(transform, false);
                    var r = go.GetComponent<Renderer>();
                    r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                    r.receiveShadows = false;
                    b = new Bit { t = go.transform, r = r, coin = coin };
                }
                b.r.material.color = color;
                b.t.position = at;
                b.baseScale = coin ? new Vector3(size * 1.6f, size * 0.25f, size * 1.6f) : Vector3.one * size;
                b.t.localScale = b.baseScale;
                b.t.rotation = Random.rotation;
                var dir = Random.onUnitSphere; dir.y = Mathf.Abs(dir.y) + 0.6f;
                b.v = dir.normalized * speed * Random.Range(0.6f, 1.1f);
                b.age = 0; b.life = life * Random.Range(0.8f, 1.2f); b.spin = Random.Range(-720f, 720f); b.gravity = gravity;
                _live.Add(b);
            }
        }

        // ------------------------------------------------------------------ per frame
        void Update()
        {
            // Undo last frame's shake before anything else positions the camera.
            if (store != null && store.cam != null && _shakeOffset != Vector3.zero) { store.cam.transform.position -= _shakeOffset; _shakeOffset = Vector3.zero; }
            if (game != null && game.Sim != null) Hook(game.Sim);
            float dt = Time.deltaTime;
            _doorCooldown -= dt; _soldOutCooldown -= dt; _basketCooldown -= dt; _happyCooldown -= dt;

            for (int i = _live.Count - 1; i >= 0; i--)
            {
                var b = _live[i];
                b.age += dt;
                if (b.age >= b.life) { b.t.gameObject.SetActive(false); _pool[b.coin ? 1 : 0].Push(b); _live.RemoveAt(i); continue; }
                if (b.gravity) b.v += Vector3.down * 9f * dt;
                else b.v *= 1 - Mathf.Min(1, dt * 3);
                b.t.position += b.v * dt;
                b.t.Rotate(b.spin * dt, b.spin * 0.7f * dt, 0, Space.Self);
                float k = b.age / b.life;
                b.t.localScale = b.baseScale * (k < 0.7f ? 1 : 1 - (k - 0.7f) / 0.3f);
            }

            for (int i = _pops.Count - 1; i >= 0; i--)
            {
                var p = _pops[i];
                if (p.t == null) { _pops.RemoveAt(i); continue; }
                p.age += dt;
                if (p.age < 0) continue;
                float s;
                if (p.age < 0.12f) s = Mathf.Lerp(p.from, 1.08f, p.age / 0.12f);
                else if (p.age < 0.24f) s = Mathf.Lerp(1.08f, 1f, (p.age - 0.12f) / 0.12f);
                else { p.t.localScale = p.baseScale; _popping.Remove(p.t); _pops.RemoveAt(i); continue; }
                p.t.localScale = p.baseScale * s;
            }
        }

        void LateUpdate()
        {
            if (store == null || store.cam == null) return;
            _shake = Mathf.MoveTowards(_shake, 0, Time.deltaTime * 1.6f);
            if (_shake <= 0) return;
            float a = _shake * _shake * 0.35f;
            float t = Time.time * 38f;
            _shakeOffset = new Vector3(Mathf.PerlinNoise(t, 0) - 0.5f, Mathf.PerlinNoise(0, t) - 0.5f, Mathf.PerlinNoise(t, t) - 0.5f) * 2 * a;
            store.cam.transform.position += _shakeOffset;
        }
    }
}
