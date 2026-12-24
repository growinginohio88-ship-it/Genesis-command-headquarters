using RetailBaron.Characters;
using RetailBaron.Simulation;
using RetailBaron.Store.LowPoly;
using UnityEngine;

namespace RetailBaron.Store
{
    /// <summary>
    /// Style 1 (revamp 2.7, workstream 2) — StoreView integration for the low-poly
    /// presentation. This partial carries ALL the new presentation logic; StoreView.cs
    /// itself only gained small, clearly-marked hook calls into here (listed in the
    /// workstream report). The swap strategy is "visual child under the existing
    /// controller": sim contracts are untouched — shelves still get TapTarget +
    /// SyncShelfView placement, people still get PersonView + MovePerson, the Baron
    /// still gets PersonAnimator + BaronRegistry discipline — only the VISUAL under
    /// each controller is now a true low-poly 3D model instead of a slice-stack
    /// puppet / stacked-sprite fixture.
    ///
    /// What uses LowPoly now: the in-store Baron (all ages + shopkeeper), shoppers,
    /// cashiers, stockers, every shelf/fridge/freezer unit + its product units, and
    /// the checkout (counter + register + card reader, fix #5).
    /// POLISH #1 (D4): the manager and guard figures are low-poly now too
    /// (ShopperModel.BuildManager / BuildGuard, wired in SyncManagerView /
    /// SyncGuardViews below) — the in-store cast swap is complete.
    /// What still uses puppets (honest gap): town/exterior dressing, and any
    /// menu/portrait puppet uses — whose wave is fixed separately in PuppetRig
    /// (fix #6).
    /// </summary>
    public partial class StoreView
    {
        /// <summary>Master switch for the Style 1 presentation of the core cast/fixtures.</summary>
        public const bool UseLowPoly = true;

        int _lowPolyBaronKey = int.MinValue; // age/outfit key of the low-poly Baron currently shown

        static int LowPolyBaronKey(BaronOutfit outfit, int age) => age * 10 + (int)outfit;

        // ------------------------------------------------------------------ Baron
        GameObject BuildLowPolyBaron(Transform parent, Vector3 pos)
        {
            var outfit = BaronOutfitNow;
            var go = BaronModel.Build(BaronAgeNow, outfit);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            _lowPolyBaronKey = LowPolyBaronKey(outfit, BaronAgeNow);
            _baronAgeKey = _lowPolyBaronKey;
            return go;
        }

        /// <summary>Age/outfit swap for the low-poly Baron (called from ApplyBaronAge).
        /// Returns false when there is no low-poly Baron to swap (caller falls back
        /// to the puppet path).</summary>
        bool TryLowPolyBaronAge()
        {
            if (!UseLowPoly || _baronAnim == null) return false;
            if (_baronAnim.GetComponentInChildren<LowPolyFigure>() == null) return false;
            // HUD portrait age swap (the puppet path did this in ApplyBaronAge; the
            // low-poly path must not lose it): portrait textures follow the age band.
            if (art != null && art.baronAgePortraits != null && BaronAgeNow < art.baronAgePortraits.Length && art.baronAgePortraits[BaronAgeNow] != null)
            {
                var tex = art.baronAgePortraits[BaronAgeNow];
                if (art.baronWelcome != tex)
                {
                    art.baronWelcome = tex;
                    art.baronDelighted = tex;
                    art.baronThinking = tex;
                    art.baronWorried = tex;
                }
            }
            int key = LowPolyBaronKey(BaronOutfitNow, BaronAgeNow);
            if (key == _lowPolyBaronKey) return true;
            var old = _baronAnim.gameObject;
            var parent = old.transform.parent;
            var pos = old.transform.localPosition;
            var rot = old.transform.localRotation;
            var scl = old.transform.localScale;
            Destroy(old);
            var baron = BuildLowPolyBaron(parent, pos);
            baron.transform.localRotation = rot;
            baron.transform.localScale = scl;
            _baronAnim = baron.AddComponent<PersonAnimator>();
            _baronAnim.Play("BaronIdle");
            _lowPolyBaronKey = key;
            var fig = baron.GetComponent<LowPolyFigure>();
            if (fig != null) fig.SetPose(FigurePose.Wave, 1.6f); // the age-swap celebration: a wave (in front!)
            return true;
        }

        // ------------------------------------------------------------------ 2.8.2 cast
        /// <summary>2.8.2 (Mark Option 2+3): real Humanoid cast replaces the
        /// procedural figures when prefabs are present; low-poly remains
        /// the fallback. Same PersonView contract.</summary>
        PersonView MakeCast282Person(Transform parent, Vector3 pos, string variant,
            string role, int seed, string name)
        {
            var go = Cast282.Spawn(variant, role, seed);
            if (go == null) return null;
            var holder = new GameObject(name + "_Root");
            holder.transform.SetParent(parent, false);
            holder.transform.localPosition = pos;
            go.name = name;
            go.transform.SetParent(holder.transform, false);
            go.transform.localPosition = Vector3.zero;
            go.transform.localRotation = Quaternion.identity;
            return new PersonView { root = holder, body = go.transform, anim = go.AddComponent<PersonAnimator>() };
        }

        // ------------------------------------------------------------------ people
        // RB-2.8.1: the staff branch is the STOCKER uniform (rolled sleeves,
        // walnut work apron, flat cap — ShopperModel.BuildStocker), not the
        // cashier's BuildStaff. Cashiers build separately in BuildRegister
        // (BuildCashier), so the two roles no longer read as one uniform.
        PersonView MakeLowPolyPerson(Transform parent, Vector3 pos, int variant, int palette, string name, bool stocker)
        {
            var holder = new GameObject(name + "_Root");
            holder.transform.SetParent(parent, false);
            holder.transform.localPosition = pos;
            var go = stocker ? ShopperModel.BuildStocker(variant, palette) : ShopperModel.Build(variant, palette);
            go.name = name;
            go.transform.SetParent(holder.transform, false);
            go.transform.localPosition = Vector3.zero;
            return new PersonView { root = holder, body = go.transform, anim = go.AddComponent<PersonAnimator>() };
        }

        /// <summary>2.8 ws1: a shopper PersonView in the customer's ARCHETYPE
        /// silhouette (ShopperModel.BuildArchetype) — same holder + PersonAnimator
        /// contract as MakeLowPolyPerson. StoreView pools these per archetype.</summary>
        PersonView MakeLowPolyArchetypePerson(Transform parent, Vector3 pos, Customer c, string name)
        {
            var holder = new GameObject(name + "_Root");
            holder.transform.SetParent(parent, false);
            holder.transform.localPosition = pos;
            var go = ShopperModel.BuildArchetype(c.Archetype, c.IsThief, c.Look % 3, c.Look);
            go.name = name;
            go.transform.SetParent(holder.transform, false);
            go.transform.localPosition = Vector3.zero;
            return new PersonView { root = holder, body = go.transform, anim = go.AddComponent<PersonAnimator>() };
        }

        /// <summary>POLISH #1 (D4): the manager's low-poly PersonView — same
        /// holder + PersonAnimator contract as MakeLowPolyPerson.</summary>
        PersonView MakeLowPolyManager(Transform parent, Vector3 pos)
        {
            var holder = new GameObject("Manager_Root");
            holder.transform.SetParent(parent, false);
            holder.transform.localPosition = pos;
            var go = ShopperModel.BuildManager(0);
            go.name = "Manager";
            go.transform.SetParent(holder.transform, false);
            go.transform.localPosition = Vector3.zero;
            return new PersonView { root = holder, body = go.transform, anim = go.AddComponent<PersonAnimator>() };
        }

        /// <summary>POLISH #1 (D4): a guard's low-poly PersonView — same
        /// holder + PersonAnimator contract as MakeLowPolyPerson.</summary>
        PersonView MakeLowPolyGuard(Transform parent, Vector3 pos, int index)
        {
            var holder = new GameObject("Guard" + index + "_Root");
            holder.transform.SetParent(parent, false);
            holder.transform.localPosition = pos;
            var go = ShopperModel.BuildGuard(index);
            go.name = "Guard" + index;
            go.transform.SetParent(holder.transform, false);
            go.transform.localPosition = Vector3.zero;
            return new PersonView { root = holder, body = go.transform, anim = go.AddComponent<PersonAnimator>() };
        }

        /// <summary>Phase 3: a janitor's low-poly PersonView (teal uniform,
        /// cap, apron — ShopperModel.BuildJanitor).</summary>
        PersonView MakeLowPolyJanitor(Vector3 pos, int index)
        {
            var holder = new GameObject("Janitor" + index + "_Root");
            holder.transform.SetParent(_root, false);
            holder.transform.localPosition = pos;
            var go = ShopperModel.BuildJanitor(index, index * 11 + 5);
            go.name = "Janitor" + index;
            go.transform.SetParent(holder.transform, false);
            go.transform.localPosition = Vector3.zero;
            return new PersonView { root = holder, body = go.transform, anim = go.AddComponent<PersonAnimator>() };
        }

        // ------------------------------------------------------------------ shelves
        /// <summary>Builds the low-poly shelf view for a shelf (root, collider, tap
        /// target, unassigned marker, product units, low-stock marker). Mirrors the
        /// contracts of the gondola path in AddShelf exactly.</summary>
        bool BuildLowPolyShelfView(Shelf s, ShelfView v, string shelfName)
        {
            v.root = ShelfUnitModel.Build(s.Fixture);
            v.root.name = shelfName;
            v.root.transform.SetParent(_root, false);
            v.root.transform.localPosition = new Vector3(s.Position.x, 0, s.Position.z);
            EnsureCollider(v.root);
            v.root.AddComponent<TapTarget>().Init(TapTarget.Kind.Shelf, s);

            if (s.Product == null)
            {
                var marker = art != null && art.patienceYellow != null
                    ? Spawn(art.patienceYellow, v.root.transform, new Vector3(0, 2.0f, 0), "ChooseGoods")
                    : Prim(PrimitiveType.Sphere, v.root.transform, new Vector3(0, 2.0f, 0), Vector3.one * 0.22f, new Color(0.98f, 0.8f, 0.08f), "ChooseGoods");
                foreach (var col in marker.GetComponentsInChildren<Collider>()) Destroy(col);
                DressShelf(s, v);
                SyncShelfView(s);
                _shelves[s] = v;
                return true;
            }

            // Product units on the 4 boards, laid out in rows of columns like the old path.
            var boards = ShelfUnitModel.BoardHeights;
            int perRow = Mathf.CeilToInt(s.MaxStock / (float)boards.Length);
            for (int i = 0; i < s.MaxStock; i++)
            {
                int row = i / perRow, col = i % perRow;
                float x = perRow <= 1 ? 0 : -ShelfUnitModel.UsableWidth / 2f + col * (ShelfUnitModel.UsableWidth / (perRow - 1));
                var up = new Vector3(x, boards[Mathf.Min(row, boards.Length - 1)], ShelfUnitModel.FrontZ);
                var unit = ShelfUnitModel.BuildProduct(s.Product.id, s.Product.colorHex);
                unit.transform.SetParent(v.root.transform, false);
                unit.transform.localPosition = up;
                int seed = (s.SlotIndex * 31 + i * 17) % 5;
                unit.transform.localRotation = Quaternion.Euler(0, (seed - 2) * 4f, 0);
                float us = 0.93f + seed * 0.035f;
                unit.transform.localScale = Vector3.one * us;
                v.units.Add(unit);
            }
            if (art != null && art.lowStockMarker != null) v.lowStockMarker = Spawn(art.lowStockMarker, v.root.transform, new Vector3(0, 1.95f, 0), "LowStock");
            else
            {
                v.lowStockMarker = Prim(PrimitiveType.Sphere, v.root.transform, new Vector3(0, 1.9f, 0), Vector3.one * 0.22f, new Color(0.97f, 0.44f, 0.44f), "LowStock");
                Destroy(v.lowStockMarker.GetComponent<Collider>());
            }
            v.root.transform.localRotation = Quaternion.Euler(0, s.Rot * 90f, 0);
            DressShelf(s, v);
            SyncShelfView(s);
            _shelves[s] = v;
            return true;
        }

        // ------------------------------------------------------------------ checkout
        /// <summary>Builds the low-poly checkout under the register group and returns
        /// its root (the tap target). Fix #5: register + card reader are fixed
        /// children of the counter — no billboard, no shear.</summary>
        Transform BuildLowPolyCheckout(Transform parent)
        {
            var go = CheckoutModel.Build(out _, out _);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = Vector3.zero;
            go.name = "Checkout";
            return go.transform;
        }
    }
}
