using System;
using System.Collections.Generic;
using RetailBaron.Core;
using RetailBaron.Data;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem.UI;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>
    /// The player's HUD, built from code in the Gilded Toybox style (Baloo 2 numbers, Nunito labels, master palette).
    /// Portrait-first. Three always-visible actions (Shelf, Restock, Expand), two sheets (Upgrades, Town),
    /// a goal card, combo meter, rush banner, toasts, floating cash and the Welcome Back card.
    /// Everything reads the simulation every frame; nothing here changes game rules.
    /// </summary>
    public class GameHud : MonoBehaviour
    {
        public GameLoop game;
        public StoreView store;
        public TownView town;
        public ArtCatalog art;

        public static GameHud Instance { get; private set; }

        Canvas _canvas;
        RectTransform _safe, _popups;
        StoreSimulation _hooked;

        // top
        Text _cash, _rep, _tierName, _goalText, _goalReward, _combo, _rush;
        Image _repFill, _goalFill, _comboFill;
        RectTransform _comboRoot, _rushRoot, _goalCard;
        double _shownCash;
        float _cashPunch, _goalPunch;

        // dock
        RectTransform _dock;
        UiButton _shelfBtn, _restockBtn, _expandBtn, _upgradesBtn, _townBtn, _franchiseBtn;

        // sheets
        RectTransform _sheet, _sheetContent;
        Text _sheetTitle;
        enum SheetKind { None, Upgrades, Town, Settings }
        SheetKind _open;
        float _sheetT;
        readonly List<Action> _sheetRefresh = new List<Action>();

        // modal
        RectTransform _modal;
        Text _modalTitle, _modalBody;
        UiButton _modalBtn;
        Action _modalAction;

        // visit card
        RectTransform _visit;
        Text _visitTitle, _visitBody;
        UiButton _visitBuy;
        RivalDef _visiting;

        // toasts
        RectTransform _toast;
        Text _toastText;
        Image _toastBg;
        readonly Queue<(string text, Color color)> _toasts = new Queue<(string, Color)>();
        float _toastT;

        // ------------------------------------------------------------------ setup
        void Awake()
        {
            Instance = this;
            if (game == null) game = FindFirstObjectByType<GameLoop>();
            if (store == null) store = FindFirstObjectByType<StoreView>();
            if (town == null) town = FindFirstObjectByType<TownView>();
            if (art == null && store != null) art = store.art;
            // Scenes built before the Town existed have no TownView; add one so Visit works without rebuilding the scene.
            if (town == null && game != null && store != null)
            {
                town = new GameObject("Town").AddComponent<TownView>();
                town.art = art;
            }
            UiKit.Init(art != null ? art.displayFont : null, art != null ? art.bodyFont : null);
            EnsureEventSystem();
            Build();
        }

        static void EnsureEventSystem()
        {
            if (FindFirstObjectByType<EventSystem>() != null) return;
            var es = new GameObject("EventSystem", typeof(EventSystem));
            es.AddComponent<InputSystemUIInputModule>();
        }

        void Build()
        {
            var cgo = new GameObject("HUD", typeof(RectTransform));
            cgo.transform.SetParent(transform, false);
            cgo.layer = 5;
            _canvas = cgo.AddComponent<Canvas>();
            _canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            _canvas.sortingOrder = 10;
            var scaler = cgo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1080, 1920);
            scaler.screenMatchMode = CanvasScaler.ScreenMatchMode.MatchWidthOrHeight;
            scaler.matchWidthOrHeight = 0.5f;
            cgo.AddComponent<GraphicRaycaster>();

            _popups = UiKit.Rect("Popups", cgo.transform).Stretch();
            _safe = UiKit.Rect("Safe", cgo.transform).Stretch();
            ApplySafeArea();

            BuildTop();
            BuildDock();
            BuildSheet();
            BuildVisitCard();
            BuildToast();
            BuildModal();
        }

        Rect _lastSafe;
        void ApplySafeArea()
        {
            var sa = Screen.safeArea;
            if (sa == _lastSafe || Screen.width == 0) return;
            _lastSafe = sa;
            _safe.anchorMin = new Vector2(sa.xMin / Screen.width, sa.yMin / Screen.height);
            _safe.anchorMax = new Vector2(sa.xMax / Screen.width, sa.yMax / Screen.height);
            _safe.offsetMin = _safe.offsetMax = Vector2.zero;
        }

        void BuildTop()
        {
            // Cash pill
            var cashBg = UiKit.Panel("Cash", _safe, Palette.InkNavy.WithA(0.9f), UiKit.PillSprite);
            cashBg.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(24, -20), new Vector2(430, 104));
            UiKit.Shadow(cashBg);
            var coin = UiKit.Panel("Coin", cashBg.transform, Palette.Gold, UiKit.CircleSprite);
            coin.type = Image.Type.Simple;
            coin.rectTransform.Anchor(new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(14, 0), new Vector2(76, 76));
            var dollar = UiKit.Label("S", coin.transform, "$", 50, Color.Lerp(Palette.GoldDeep, Color.black, 0.45f), true, TextAnchor.MiddleCenter);
            dollar.rectTransform.Stretch();
            _cash = UiKit.Label("Value", cashBg.transform, "$0", 62, Palette.Gold, true);
            _cash.rectTransform.Stretch(104, 18, 0, 0);

            // Rep pill
            var repBg = UiKit.Panel("Rep", _safe, Palette.InkNavy.WithA(0.9f), UiKit.PillSprite);
            repBg.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(470, -20), new Vector2(330, 104));
            UiKit.Shadow(repBg);
            _rep = UiKit.Label("Label", repBg.transform, "Rep 50%", 34, Color.white, true, TextAnchor.UpperCenter);
            _rep.rectTransform.Stretch(20, 20, 8, 40);
            _repFill = UiKit.Bar("RepBar", repBg.transform, Palette.InkNavySoft, Palette.Go, out var repBar);
            repBar.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 18), new Vector2(-48, 26));

            // Settings
            var gear = UiKit.Button("Settings", _safe, "...", Palette.InkNavySoft, () => Toggle(SheetKind.Settings), 44);
            ((RectTransform)gear.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-24, -20), new Vector2(110, 104));

            // Tier name under the pills
            _tierName = UiKit.Label("Tier", _safe, "", 32, Palette.Cream, true);
            _tierName.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(34, -128), new Vector2(-68, 44));

            // Goal card
            var goal = UiKit.Panel("Goal", _safe, Palette.Cream);
            _goalCard = goal.rectTransform;
            _goalCard.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -176), new Vector2(-48, 128));
            UiKit.Shadow(goal);
            var ribbon = UiKit.Panel("Ribbon", goal.transform, Palette.BaronRed);
            ribbon.rectTransform.Anchor(new Vector2(0, 0), new Vector2(0, 1), new Vector2(0, 0.5f), Vector2.zero, new Vector2(16, 0));
            _goalText = UiKit.Label("Text", goal.transform, "", 34, Palette.InkNavy, false);
            _goalText.fontStyle = FontStyle.Bold;
            _goalText.rectTransform.Stretch(36, 190, 12, 52);
            _goalReward = UiKit.Label("Reward", goal.transform, "", 38, Palette.GoldDeep, true, TextAnchor.MiddleRight);
            _goalReward.rectTransform.Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-24, -10), new Vector2(170, 60));
            _goalFill = UiKit.Bar("Progress", goal.transform, new Color(0, 0, 0, 0.1f), Palette.Gold, out var gbar);
            gbar.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(8, 16), new Vector2(-72, 26));

            // Combo meter
            var combo = UiKit.Panel("Combo", _safe, Palette.InkNavy.WithA(0.85f), UiKit.PillSprite);
            _comboRoot = combo.rectTransform;
            _comboRoot.Anchor(new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -318), new Vector2(380, 84));
            _combo = UiKit.Label("Text", combo.transform, "COMBO x1.0", 40, Palette.Cyan, true, TextAnchor.UpperCenter);
            _combo.rectTransform.Stretch(10, 10, 2, 26);
            _comboFill = UiKit.Bar("Timer", combo.transform, Palette.InkNavySoft, Palette.Cyan, out var cbar);
            cbar.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 12), new Vector2(-60, 18));

            // Rush banner
            var rush = UiKit.Panel("Rush", _safe, Palette.BaronRedBright);
            _rushRoot = rush.rectTransform;
            _rushRoot.Anchor(new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -412), new Vector2(560, 80));
            UiKit.Shadow(rush);
            _rush = UiKit.Label("Text", rush.transform, "RUSH HOUR!", 44, Palette.Gold, true, TextAnchor.MiddleCenter);
            _rush.rectTransform.Stretch();
        }

        void BuildDock()
        {
            var dock = UiKit.Panel("Dock", _safe, Palette.InkNavy.WithA(0.92f));
            _dock = dock.rectTransform;
            _dock.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 16), new Vector2(-32, 330));
            UiKit.Shadow(dock, 6);

            var row1 = UiKit.Rect("Row1", _dock);
            row1.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -20), new Vector2(-40, 170));
            UiKit.HStack(row1, 18);
            _shelfBtn = UiKit.Button("Shelf", row1, "", Palette.Go, OnShelf, 32);
            _restockBtn = UiKit.Button("Restock", row1, "", Palette.Cyan, OnRestockAll, 32);
            _expandBtn = UiKit.Button("Expand", row1, "", Palette.BaronRedBright, OnExpand, 32);

            var row2 = UiKit.Rect("Row2", _dock);
            row2.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 20), new Vector2(-40, 110));
            UiKit.HStack(row2, 18);
            _upgradesBtn = UiKit.Button("Upgrades", row2, "Upgrades", Palette.GoldDeep, () => Toggle(SheetKind.Upgrades), 36);
            _townBtn = UiKit.Button("Town", row2, "Town", Palette.Walnut, () => Toggle(SheetKind.Town), 36);
            _franchiseBtn = UiKit.Button("Franchise", row2, "Franchise!", Palette.BaronRed, OnFranchise, 36);
        }

        void BuildSheet()
        {
            var sheet = UiKit.Panel("Sheet", _safe, Palette.Cream);
            _sheet = sheet.rectTransform;
            _sheet.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 16), new Vector2(-32, 1080));
            UiKit.Shadow(sheet, 8, 0.5f);
            _sheetTitle = UiKit.Label("Title", _sheet, "", 54, Palette.BaronRed, true);
            _sheetTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -20), new Vector2(-200, 90));
            var close = UiKit.Button("Close", _sheet, "Close", Palette.BaronRed, () => Toggle(SheetKind.None), 34);
            ((RectTransform)close.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-24, -20), new Vector2(170, 90));

            var view = UiKit.Rect("Viewport", _sheet).Stretch(20, 20, 130, 20);
            view.gameObject.AddComponent<RectMask2D>();
            view.gameObject.AddComponent<Image>().color = new Color(0, 0, 0, 0); // catch drags
            _sheetContent = UiKit.Rect("Content", view);
            _sheetContent.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), Vector2.zero, Vector2.zero);
            UiKit.VStack(_sheetContent, 16, 4);
            var fit = _sheetContent.gameObject.AddComponent<ContentSizeFitter>();
            fit.verticalFit = ContentSizeFitter.FitMode.PreferredSize;
            var scroll = view.gameObject.AddComponent<ScrollRect>();
            scroll.content = _sheetContent; scroll.viewport = view; scroll.horizontal = false;
            scroll.movementType = ScrollRect.MovementType.Elastic;
            _sheet.gameObject.SetActive(false);
        }

        void BuildVisitCard()
        {
            var card = UiKit.Panel("Visit", _safe, Palette.Cream);
            _visit = card.rectTransform;
            _visit.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 16), new Vector2(-32, 420));
            UiKit.Shadow(card, 8, 0.5f);
            _visitTitle = UiKit.Label("Title", _visit, "", 52, Palette.InkNavy, true);
            _visitTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -18), new Vector2(-72, 80));
            _visitBody = UiKit.Label("Body", _visit, "", 32, Palette.InkNavySoft);
            _visitBody.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -100), new Vector2(-72, 150));
            var row = UiKit.Rect("Buttons", _visit);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 24), new Vector2(-48, 120));
            UiKit.HStack(row, 18);
            UiKit.Button("Back", row, "Back to my store", Palette.Walnut, EndVisit, 34);
            _visitBuy = UiKit.Button("Buy", row, "", Palette.GoldDeep, BuyVisited, 34);
            _visit.gameObject.SetActive(false);
        }

        void BuildToast()
        {
            _toastBg = UiKit.Panel("Toast", _safe, Palette.InkNavy.WithA(0.92f), UiKit.PillSprite);
            _toastBg.raycastTarget = false; // never eat a tap meant for the store
            _toast = _toastBg.rectTransform;
            _toast.Anchor(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0, 260), new Vector2(900, 110));
            _toastText = UiKit.Label("Text", _toast, "", 38, Color.white, true, TextAnchor.MiddleCenter);
            _toastText.rectTransform.Stretch(30, 30, 0, 0);
            _toast.gameObject.SetActive(false);
        }

        void BuildModal()
        {
            _modal = UiKit.Rect("Modal", _canvas.transform).Stretch();
            var dim = _modal.gameObject.AddComponent<Image>();
            dim.color = new Color(0, 0, 0, 0.55f);
            var card = UiKit.Panel("Card", _modal, Palette.Cream);
            card.rectTransform.Anchor(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(920, 640));
            UiKit.Shadow(card, 10, 0.5f);
            _modalTitle = UiKit.Label("Title", card.transform, "", 64, Palette.BaronRed, true, TextAnchor.MiddleCenter);
            _modalTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -40), new Vector2(-80, 100));
            _modalBody = UiKit.Label("Body", card.transform, "", 38, Palette.InkNavy, false, TextAnchor.UpperCenter);
            _modalBody.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -160), new Vector2(-100, 260));
            _modalBtn = UiKit.Button("Go", card.transform, "", Palette.GoldDeep, () => { var a = _modalAction; _modal.gameObject.SetActive(false); a?.Invoke(); }, 46);
            ((RectTransform)_modalBtn.transform).Anchor(new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 50), new Vector2(620, 140));
            _modal.gameObject.SetActive(false);
        }

        // ------------------------------------------------------------------ events
        void Hook(StoreSimulation s)
        {
            if (_hooked == s) return;
            if (_hooked != null)
            {
                _hooked.OnGoalComplete -= GoalDone;
                _hooked.OnRushStart -= RushStart;
                _hooked.OnTierUp -= TierUp;
                _hooked.OnWalkout -= Walkout;
                _hooked.OnBuyout -= Bought;
                _hooked.OnSale -= Sale;
            }
            _hooked = s;
            s.OnGoalComplete += GoalDone;
            s.OnRushStart += RushStart;
            s.OnTierUp += TierUp;
            s.OnWalkout += Walkout;
            s.OnBuyout += Bought;
            s.OnSale += Sale;
            _shownCash = s.Cash;
            Toggle(SheetKind.None);
        }

        void GoalDone(int n, GoalDef g) { Toast($"Goal complete!  +{UiKit.Money(g.reward)}", Palette.GoldDeep); _goalPunch = 1; }
        void RushStart() => Toast("RUSH HOUR! Shoppers incoming", Palette.BaronRedBright);
        void TierUp(int t) => Toast($"Welcome to {_hooked.TierDef.name}!", Palette.BaronRed);
        void Walkout(Customer c) => Toast($"A shopper gave up waiting  -{_hooked.E.repLossWalkout:0}% rep", Palette.BaronRedBright, true);
        void Bought(RivalDef r) => Toast($"{r.name} is yours!  +{UiKit.Money(_hooked.RivalIncomePerMin(r))}/min", Palette.GoldDeep);

        void Sale(Customer c, int amount, bool manual)
        {
            _cashPunch = 1;
            if (store == null) return;
            var t = store.CustomerTransform(c);
            if (t != null) Popup(t.position + Vector3.up * 1.9f, "+" + UiKit.Money(amount), manual && _hooked.Combo > 1 ? Palette.Cyan : Palette.Gold, manual ? 1.15f : 0.9f);
        }

        /// <summary>Show a short message. Low-priority messages are dropped if others are waiting.</summary>
        public void Toast(string text, Color color, bool lowPriority = false)
        {
            if (lowPriority && (_toasts.Count > 0 || _toastT > 0.8f)) return;
            if (_toasts.Count > 3) _toasts.Dequeue();
            _toasts.Enqueue((text, color));
        }

        // ------------------------------------------------------------------ floating text
        readonly List<(RectTransform rt, Text t, Vector3 world, float age, float scale)> _floaters = new List<(RectTransform, Text, Vector3, float, float)>();
        readonly Stack<Text> _floaterPool = new Stack<Text>();

        public void Popup(Vector3 world, string text, Color color, float scale = 1f)
        {
            Text t;
            if (_floaterPool.Count > 0) { t = _floaterPool.Pop(); t.gameObject.SetActive(true); }
            else
            {
                t = UiKit.Label("Float", _popups, "", 52, Color.white, true, TextAnchor.MiddleCenter);
                t.rectTransform.sizeDelta = new Vector2(400, 80);
                var o = t.gameObject.AddComponent<Outline>();
                o.effectColor = Palette.InkNavy; o.effectDistance = new Vector2(3, -3);
            }
            t.text = text; t.color = color;
            _floaters.Add((t.rectTransform, t, world, 0f, scale));
            if (_floaters.Count > 24) { var old = _floaters[0]; old.t.gameObject.SetActive(false); _floaterPool.Push(old.t); _floaters.RemoveAt(0); }
        }

        void UpdateFloaters(float dt)
        {
            var cam = store != null ? store.cam : Camera.main;
            for (int i = _floaters.Count - 1; i >= 0; i--)
            {
                var f = _floaters[i];
                f.age += dt;
                if (f.age > 1.1f || cam == null) { f.t.gameObject.SetActive(false); _floaterPool.Push(f.t); _floaters.RemoveAt(i); continue; }
                _floaters[i] = f;
                var sp = cam.WorldToScreenPoint(f.world);
                if (sp.z < 0) { f.rt.gameObject.SetActive(false); continue; }
                RectTransformUtility.ScreenPointToLocalPointInRectangle(_popups, sp, null, out var local);
                float pop = f.age < 0.12f ? Mathf.Lerp(0.4f, 1.2f, f.age / 0.12f) : Mathf.Lerp(1.2f, 1f, Mathf.Min(1, (f.age - 0.12f) / 0.15f));
                f.rt.anchoredPosition = local + new Vector2(0, f.age * 140);
                f.rt.localScale = Vector3.one * pop * f.scale;
                var c = f.t.color; c.a = f.age < 0.75f ? 1 : 1 - (f.age - 0.75f) / 0.35f; f.t.color = c;
            }
        }

        // ------------------------------------------------------------------ actions
        void Feedback(bool ok, bool purchase = true)
        {
            if (ok) { AudioDirector.Instance?.Play(purchase ? Sfx.Purchase : Sfx.Tap); Haptics.Play(Haptics.Pattern.LightImpact); }
            else { AudioDirector.Instance?.Play(Sfx.Error); Haptics.Play(Haptics.Pattern.DoubleTapWarn); }
        }

        void OnShelf()
        {
            var s = game.Sim;
            if (s.Shelves.Count >= s.MaxShelvesNow) { Toast(s.Tier < s.E.tiers.Count ? "Floor's full. Expand the store for more shelves." : "Every shelf slot is built!", Palette.InkNavySoft); Feedback(false); return; }
            bool ok = s.TryAddShelf();
            if (!ok) Toast($"Need {UiKit.Money(s.AddShelfCost - s.Cash)} more", Palette.InkNavySoft, true);
            Feedback(ok);
        }

        void OnRestockAll()
        {
            var s = game.Sim;
            bool emergency = s.CanEmergencyRestock;
            bool ok = s.TryRestockAll();
            if (ok && emergency) Toast("Supplier sample: one free item. Sell it to get moving again!", Palette.Go);
            if (!ok && s.RestockCostAll > 0) Toast("Not enough cash to restock", Palette.InkNavySoft, true);
            Feedback(ok, false);
        }

        void OnExpand()
        {
            var s = game.Sim;
            if (s.Tier >= s.E.tiers.Count) { Feedback(false); return; }
            bool ok = s.TryExpand();
            if (!ok) Toast($"Need {UiKit.Money(s.ExpandCost - s.Cash)} more", Palette.InkNavySoft, true);
            Feedback(ok);
        }

        void OnFranchise()
        {
            var s = game.Sim;
            ShowModal("Open a franchise?",
                $"Start a brand-new store with +{s.E.franchise.priceBonus * 100:0}% prices and {UiKit.Money(s.E.franchise.cashBonus * (s.Franchises + 1))} bonus cash. You keep your Town businesses.",
                "Cut the ribbon!", () =>
                {
                    if (game.OpenFranchise())
                    {
                        AudioDirector.Instance?.Play(Sfx.Franchise);
                        Haptics.Play(Haptics.Pattern.SuccessChord);
                        Toast($"Franchise #{game.Sim.Franchises} is open!", Palette.GoldDeep);
                    }
                });
        }

        void ShowModal(string title, string body, string button, Action action)
        {
            _modalTitle.text = title; _modalBody.text = body; _modalBtn.SetText(button); _modalAction = action;
            _modal.gameObject.SetActive(true);
            _modal.localScale = Vector3.one * 0.9f;
        }

        // ------------------------------------------------------------------ sheets
        void Toggle(SheetKind k)
        {
            if (_open == k || k == SheetKind.None) { _open = SheetKind.None; _sheet.gameObject.SetActive(false); return; }
            _open = k;
            _sheet.gameObject.SetActive(true);
            _sheetT = 0;
            foreach (Transform c in _sheetContent) Destroy(c.gameObject);
            _sheetRefresh.Clear();
            var s = game.Sim;
            if (k == SheetKind.Upgrades) { _sheetTitle.text = "Upgrades"; foreach (var u in s.E.upgrades) UpgradeCard(u); }
            else if (k == SheetKind.Town) { _sheetTitle.text = "Town"; foreach (var r in s.E.rivals) RivalCard(r); }
            else SettingsCards();
            AudioDirector.Instance?.Play(Sfx.Tap);
        }

        RectTransform Card(float height)
        {
            var card = UiKit.Panel("Card", _sheetContent, Color.white);
            card.Size(height);
            return card.rectTransform;
        }

        void UpgradeCard(UpgradeDef u)
        {
            var card = Card(200);
            var name = UiKit.Label("Name", card, u.name, 42, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-330, 60));
            var desc = UiKit.Label("Desc", card, u.desc, 28, Palette.InkNavySoft);
            desc.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -74), new Vector2(-330, 70));
            var pipsRoot = UiKit.Rect("Pips", card);
            pipsRoot.Anchor(new Vector2(0, 0), new Vector2(0, 0), new Vector2(0, 0), new Vector2(28, 18), new Vector2(Mathf.Min(10, u.max) * 34, 24));
            UiKit.HStack(pipsRoot, 8);
            var pips = new List<Image>();
            for (int i = 0; i < u.max; i++) pips.Add(UiKit.Panel("Pip", pipsRoot, Palette.Disabled, UiKit.PillSprite));
            var buy = UiKit.Button("Buy", card, "", Palette.GoldDeep, () => { bool ok = game.Sim.TryBuyUpgrade(u.id); Feedback(ok); }, 36);
            ((RectTransform)buy.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(280, 130));
            _sheetRefresh.Add(() =>
            {
                var s = game.Sim;
                int lv = s.Upg[u.id];
                for (int i = 0; i < pips.Count; i++) pips[i].color = i < lv ? Palette.Gold : new Color(0, 0, 0, 0.12f);
                bool maxed = s.UpgradeMaxed(u.id);
                int cost = maxed ? 0 : s.UpgradeCost(u.id);
                buy.SetText(maxed ? "MAX" : UiKit.Money(cost));
                buy.interactable = !maxed && s.Cash >= cost;
                buy.Highlight = buy.interactable;
            });
        }

        void RivalCard(RivalDef r)
        {
            var card = Card(250);
            var accent = r.id == "voltage" ? Palette.VoltageMagenta : r.id == "pagequill" ? Palette.PageQuillOrange : r.id == "bloom" ? Palette.BloomPink : Palette.Walnut;
            var stripe = UiKit.Panel("Accent", card, accent);
            stripe.rectTransform.Anchor(new Vector2(0, 0), new Vector2(0, 1), new Vector2(0, 0.5f), Vector2.zero, new Vector2(16, 0));
            var name = UiKit.Label("Name", card, r.name, 42, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -12), new Vector2(-60, 60));
            var blurb = UiKit.Label("Blurb", card, r.blurb, 27, Palette.InkNavySoft);
            blurb.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -70), new Vector2(-330, 80));
            var status = UiKit.Label("Status", card, "", 30, Palette.BaronRed, true);
            status.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(36, 16), new Vector2(-330, 50));
            var visit = UiKit.Button("Visit", card, "Visit", Palette.Cyan, () => StartVisit(r), 34);
            ((RectTransform)visit.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-20, -18), new Vector2(280, 100));
            var buy = UiKit.Button("Buy", card, "", Palette.GoldDeep, () => { bool ok = game.Sim.TryBuyout(r); Feedback(ok); }, 32);
            ((RectTransform)buy.transform).Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-20, 18), new Vector2(280, 100));
            _sheetRefresh.Add(() =>
            {
                var s = game.Sim;
                bool unlocked = s.RivalUnlocked(r), owned = s.Owns(r);
                status.text = !unlocked ? $"Opens at {s.E.tiers[Mathf.Clamp(r.unlockTier - 1, 0, s.E.tiers.Count - 1)].name}"
                    : owned ? $"Yours: +{UiKit.Money(s.RivalIncomePerMin(r))}/min"
                    : $"Level {s.RivalLevel(r)}: earns {UiKit.Money(s.RivalIncomePerMin(r))}/min";
                status.color = owned ? Palette.GoldDeep : Palette.BaronRed;
                visit.interactable = unlocked && town != null;
                buy.gameObject.SetActive(unlocked && !owned);
                int cost = s.BuyoutCost(r);
                buy.SetText("Buy " + UiKit.Money(cost));
                buy.interactable = s.Cash >= cost;
                buy.Highlight = buy.interactable;
            });
        }

        void SettingsCards()
        {
            _sheetTitle.text = "Settings";
            ToggleRow("Sound effects", () => Settings.Sound, v => Settings.Sound = v);
            ToggleRow("Music", () => Settings.Music, v => Settings.Music = v);
            ToggleRow("Vibration", () => Settings.HapticsOn, v => Settings.HapticsOn = v);

            var card = Card(220);
            var label = UiKit.Label("Label", card, "", 36, Palette.InkNavy, true);
            label.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-56, 60));
            var hint = UiKit.Label("Hint", card, "Stockers refill a shelf when it drops below this. Higher keeps shelves fuller but spends more.", 26, Palette.InkNavySoft);
            hint.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -70), new Vector2(-56, 70));
            var row = UiKit.Rect("Steps", card);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 14), new Vector2(-56, 70));
            UiKit.HStack(row, 12);
            var steps = new[] { 0.25f, 0.5f, 0.75f };
            var btns = new List<UiButton>();
            foreach (var v in steps)
            {
                float val = v;
                btns.Add(UiKit.Button("Step", row, $"{val * 100:0}%", Palette.Cyan, () => { game.Sim.RefillThreshold = val; Feedback(true, false); }, 30));
            }
            _sheetRefresh.Add(() =>
            {
                label.text = $"Stocker refill point: {game.Sim.RefillThreshold * 100:0}%";
                for (int i = 0; i < btns.Count; i++) btns[i].SetColor(Mathf.Approximately(game.Sim.RefillThreshold, steps[i]) ? Palette.GoldDeep : Palette.InkNavySoft);
            });

            var reset = Card(130);
            var resetBtn = UiKit.Button("Reset", reset, "Start over (deletes progress)", Palette.BaronRed, () =>
                ShowModal("Start over?", "This deletes your store, upgrades and Town businesses. It can't be undone.", "Delete and restart", () => { game.ResetGame(); Toggle(SheetKind.None); }), 32);
            ((RectTransform)resetBtn.transform).Stretch(20, 20, 16, 16);
        }

        void ToggleRow(string text, Func<bool> get, Action<bool> set)
        {
            var card = Card(120);
            var label = UiKit.Label("Label", card, text, 38, Palette.InkNavy, true);
            label.rectTransform.Stretch(28, 260, 0, 0);
            UiButton b = null;
            b = UiKit.Button("Toggle", card, "", Palette.Go, () => { set(!get()); Feedback(true, false); }, 34);
            ((RectTransform)b.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(200, 90));
            _sheetRefresh.Add(() => { bool on = get(); b.SetText(on ? "On" : "Off"); b.SetColor(on ? Palette.Go : Palette.Disabled); });
        }

        // ------------------------------------------------------------------ town visits
        void StartVisit(RivalDef r)
        {
            if (town == null) return;
            _visiting = r;
            Toggle(SheetKind.None);
            town.Visit(r);
            _visit.gameObject.SetActive(true);
            _visitTitle.text = r.name;
            _visitBody.text = r.blurb;
            AudioDirector.Instance?.Play(Sfx.Door);
        }

        void EndVisit()
        {
            _visiting = null;
            _visit.gameObject.SetActive(false);
            if (town != null) town.Return();
            AudioDirector.Instance?.Play(Sfx.Tap);
        }

        void BuyVisited()
        {
            if (_visiting == null) return;
            bool ok = game.Sim.TryBuyout(_visiting);
            Feedback(ok);
        }

        // ------------------------------------------------------------------ per frame
        void Update()
        {
            if (game == null || game.Sim == null) return;
            var s = game.Sim;
            Hook(s);
            ApplySafeArea();
            float dt = Time.unscaledDeltaTime;

            // Cash counts up quickly instead of jumping.
            _shownCash = Math.Abs(s.Cash - _shownCash) < 1 ? s.Cash : _shownCash + (s.Cash - _shownCash) * Math.Min(1, dt * 10);
            _cash.text = UiKit.Money(_shownCash);
            _cashPunch = Mathf.MoveTowards(_cashPunch, 0, dt * 4);
            _cash.rectTransform.localScale = Vector3.one * (1 + 0.12f * Mathf.Sin(_cashPunch * Mathf.PI));

            _rep.text = $"Rep {s.Rep:0}%";
            _repFill.fillAmount = Mathf.Lerp(_repFill.fillAmount, s.Rep / 100f, dt * 6);
            _repFill.color = s.Rep >= 60 ? Palette.Go : s.Rep >= 30 ? Palette.Gold : Palette.BaronRedBright;
            _tierName.text = s.TierDef.name + (s.Franchises > 0 ? $"  ·  Franchise #{s.Franchises}" : "");

            if (s.AllGoalsDone)
            {
                _goalText.text = s.CanFranchise ? "Every goal done! Open a franchise to start again richer." : "Every goal done! Expand to the top tier to franchise.";
                _goalReward.text = "";
                _goalFill.fillAmount = 1;
            }
            else
            {
                var g = s.CurrentGoal;
                _goalText.text = $"Goal {s.GoalIdx + 1}/{s.E.goals.Count}:  {g.text}";
                _goalReward.text = "+" + UiKit.Money(g.reward);
                float p = g.target <= 0 ? 0 : Mathf.Clamp01((float)(s.GoalValue(g) / g.target));
                _goalFill.fillAmount = Mathf.Lerp(_goalFill.fillAmount, p, dt * 6);
            }
            _goalPunch = Mathf.MoveTowards(_goalPunch, 0, dt * 2.5f);
            _goalCard.localScale = Vector3.one * (1 + 0.06f * Mathf.Sin(_goalPunch * Mathf.PI * 2) * _goalPunch);

            bool showCombo = s.Combo > 1.001f;
            _comboRoot.gameObject.SetActive(showCombo);
            if (showCombo)
            {
                _combo.text = $"COMBO x{s.Combo:0.0#}";
                _comboFill.fillAmount = Mathf.Clamp01(s.ComboTimer / Mathf.Max(0.01f, s.E.comboWindow));
                _comboRoot.localScale = Vector3.one * (1 + 0.04f * Mathf.Sin(Time.unscaledTime * 12));
            }

            _rushRoot.gameObject.SetActive(s.Rushing);
            if (s.Rushing)
            {
                _rush.text = $"RUSH HOUR!  {Mathf.CeilToInt(s.RushT)}s";
                _rushRoot.localRotation = Quaternion.Euler(0, 0, Mathf.Sin(Time.unscaledTime * 7.5f) * 2f);
            }

            // Dock
            bool visiting = _visiting != null;
            _dock.gameObject.SetActive(!visiting && _open == SheetKind.None);
            bool floorFull = s.Shelves.Count >= s.MaxShelvesNow;
            _shelfBtn.SetText(floorFull ? "Floor full" : $"+ Shelf\n<size=28>{UiKit.Money(s.AddShelfCost)}</size>");
            _shelfBtn.interactable = !floorFull && s.Cash >= s.AddShelfCost;
            _shelfBtn.Highlight = _shelfBtn.interactable;
            int restock = s.RestockCostAll;
            _restockBtn.SetText(s.CanEmergencyRestock ? "Rescue stock\n<size=28>Free sample</size>" : restock <= 0 ? "All stocked" : $"Restock\n<size=28>{UiKit.Money(restock)}</size>");
            _restockBtn.interactable = restock > 0 && s.CanRestockAny;
            _restockBtn.Highlight = _restockBtn.interactable && s.Shelves.Exists(x => x.Stock == 0);
            bool maxTier = s.Tier >= s.E.tiers.Count;
            _expandBtn.SetText(maxTier ? "Max size" : $"Expand\n<size=28>{UiKit.Money(s.ExpandCost)}</size>");
            _expandBtn.interactable = !maxTier && s.Cash >= s.ExpandCost;
            _expandBtn.Highlight = _expandBtn.interactable;
            _franchiseBtn.gameObject.SetActive(s.CanFranchise);
            _upgradesBtn.Highlight = AnyUpgradeAffordable(s);

            // Sheet slide-in
            if (_open != SheetKind.None)
            {
                _sheetT = Mathf.Min(1, _sheetT + dt * 5);
                float e = 1 - Mathf.Pow(1 - _sheetT, 3);
                _sheet.anchoredPosition = new Vector2(0, Mathf.Lerp(-1100, 16, e));
                foreach (var r in _sheetRefresh) r();
            }

            // Visit card
            if (visiting)
            {
                bool owned = s.Owns(_visiting), unlocked = s.RivalUnlocked(_visiting);
                _visitBuy.gameObject.SetActive(unlocked && !owned);
                int cost = s.BuyoutCost(_visiting);
                _visitBuy.SetText("Buy " + UiKit.Money(cost));
                _visitBuy.interactable = s.Cash >= cost;
                _visitBuy.Highlight = _visitBuy.interactable;
                _visitBody.text = owned ? $"Part of the Baron empire. Earning {UiKit.Money(s.RivalIncomePerMin(_visiting))}/min for you, even while you're away."
                    : $"{_visiting.blurb}\nEarns {UiKit.Money(s.RivalIncomePerMin(_visiting))}/min. The price rises as it grows.";
            }

            // Welcome back
            if (game.PendingOffline != null && !_modal.gameObject.activeSelf)
            {
                var r = game.PendingOffline;
                if (r.NoCashier && r.RivalProfit <= 0)
                    ShowModal("Welcome back, Baron!", "Hire a Cashier and your store keeps earning while you're away.", "Let's go", () => game.CollectOffline());
                else
                    ShowModal("Welcome back, Baron!",
                        $"While you were away ({FormatAway(r.Seconds)}) your store earned {UiKit.Money(r.StoreProfit)}" +
                        (r.RivalProfit > 0 ? $" and your Town businesses {UiKit.Money(r.RivalProfit)}" : "") + "." +
                        (r.ShelvesRanDry ? "\nThe shelves ran dry. A Stocker keeps them full while you're gone." : "") +
                        (r.NoCashier ? "\nHire a Cashier to earn from your store too." : ""),
                        "Banked: " + UiKit.Money(r.Total), () => { game.CollectOffline(); AudioDirector.Instance?.Play(Sfx.Coin); Haptics.Play(Haptics.Pattern.SuccessChord); _cashPunch = 1; });
            }
            if (_modal.gameObject.activeSelf) _modal.localScale = Vector3.Lerp(_modal.localScale, Vector3.one, dt * 14);

            // Toasts
            if (_toastT <= 0 && _toasts.Count > 0)
            {
                var (text, color) = _toasts.Dequeue();
                _toastText.text = text; _toastBg.color = color.WithA(0.95f);
                _toastT = 2.6f;
                _toast.gameObject.SetActive(true);
            }
            if (_toastT > 0)
            {
                _toastT -= dt;
                float age = 2.6f - _toastT;
                float sIn = age < 0.18f ? Mathf.Lerp(0.6f, 1.08f, age / 0.18f) : Mathf.Lerp(1.08f, 1f, Mathf.Min(1, (age - 0.18f) / 0.12f));
                _toast.localScale = Vector3.one * (_toastT < 0.25f ? _toastT / 0.25f : sIn);
                if (_toastT <= 0) _toast.gameObject.SetActive(false);
            }

            UpdateFloaters(dt);
        }

        static bool AnyUpgradeAffordable(StoreSimulation s)
        {
            foreach (var u in s.E.upgrades) if (!s.UpgradeMaxed(u.id) && s.Cash >= s.UpgradeCost(u.id)) return true;
            return false;
        }

        static string FormatAway(double secs)
        {
            if (secs >= 3600) return $"{Math.Floor(secs / 3600)}h {Math.Floor(secs % 3600 / 60)}m";
            return $"{Math.Max(1, Math.Round(secs / 60))} min";
        }
    }
}
