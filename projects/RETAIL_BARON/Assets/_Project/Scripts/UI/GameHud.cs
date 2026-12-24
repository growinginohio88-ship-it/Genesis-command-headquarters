using System;
using System.Collections.Generic;
using RetailBaron.Core;
using RetailBaron.Data;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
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
    public partial class GameHud : MonoBehaviour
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
        // FINAL-2.5 (W6 scan VFX-1 remainder): the tidiness pill under Settings.
        Text _tidyText;
        Image _tidyDot, _tidyFill;
        RectTransform _comboRoot, _rushRoot, _goalCard;
        double _shownCash;
        float _cashPunch, _goalPunch;

        // bottleneck line (WO2-3)
        Image _bnBg;
        Text _bnText;
        string _bnShown = "", _bnCandidate = "";
        bool _bnShownUrgent, _bnCandidateUrgent, _bnShownOk;
        float _bnCandidateT, _bnEvalT;

        // FTUE card + coach card (WO2-3)
        FtueTracker _ftue;
        RectTransform _ftueRoot;
        Text _ftueStep, _ftueTitle, _ftueBody;
        UiButton _ftueSkip;
        FtueCard _ftueShown = FtueCard.None;

        // Baron presence (2026-12-17): HUD portrait with mood swaps + FTUE card portrait
        RawImage _baronImg, _ftueBaronImg;
        float _baronMoodT;

        // thought bubbles (WO2-3)
        RectTransform _bubbleRoot;
        Text _bubbleText;
        Customer _bubbleCustomer;
        float _bubbleT, _bubbleCooldown;

        // explanation sheets (tap-any-number)
        string _explainTitle = "", _explainBody = "";

        // dock
        RectTransform _dock;
        UiButton _shelfBtn, _restockBtn, _expandBtn, _upgradesBtn, _pricesBtn, _townBtn, _franchiseBtn;

        // sheets
        RectTransform _sheet, _sheetContent;
        Text _sheetTitle;
        enum SheetKind { None, Upgrades, Town, Settings, Prices, Goals, Explain, Decor, Promote, More, Finances, Company, Stock, Staff, Shop, Sandbox }
        SheetKind _open;
        float _sheetT;
        readonly List<Action> _sheetRefresh = new List<Action>();

        // modal
        RectTransform _modal;
        Text _modalTitle, _modalBody;
        UiButton _modalBtn, _modalCancelBtn;
        Action _modalAction;
        bool _modalCancellable;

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
            // Visual Pass skin first: every panel/button built below picks it up.
            if (art != null)
            {
                UiKit.SkinPanel = art.vpPanel;
                UiKit.SkinButton = art.vpButton;
                UiKit.SkinHeader = art.vpHeader;
                UiKit.SkinButtonMaroon = art.vp2ButtonMaroon;
                UiKit.SkinCard = art.vp2Card;
                UiKit.SkinDivider = art.vp2Divider;
                UiKit.SkinHeaderPiece = art.vp2Header;
            }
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
            // Prototype 2.1 top-bar fix: WIDTH-locked scaling. The old 0.5 blend let the
            // effective reference width shrink on tall phones, so the fixed-width top
            // pills (430 + 330 + 196 across a 1080 design) overflowed and clipped —
            // Mark: "things are cut off". Width-locked keeps the horizontal design exact
            // at every aspect; taller screens simply gain vertical room.
            scaler.matchWidthOrHeight = 0f;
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
            BuildFtueCard();
            BuildBubble();
            BuildVisualPass();
            RetailBaron.Core.BootProgress.Stage(0.85f, "Polishing the brass\u2026");
            // 2.8.1: title first, HUD hidden until PLAY (UpdateProto21 keeps
            // this synced with title visibility every frame thereafter).
            _safe.gameObject.SetActive(false);
            _popups.gameObject.SetActive(false);
            if (game != null) game.TitleGate = true;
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
            var cashBg = UiKit.RimmedPanel("Cash", _safe, Palette.Burgundy, UiKit.PillSprite);
            cashBg.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(24, -20), new Vector2(430, 104));
            UiKit.Shadow(cashBg);
            var coin = UiKit.Panel("Coin", cashBg.transform, Palette.Gold, UiKit.CircleSprite);
            coin.type = Image.Type.Simple;
            coin.rectTransform.Anchor(new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(14, 0), new Vector2(76, 76));
            var dollar = UiKit.Label("S", coin.transform, "$", 50, Color.Lerp(Palette.GoldDeep, Color.black, 0.45f), true, TextAnchor.MiddleCenter);
            dollar.rectTransform.Stretch();
            _cash = UiKit.Label("Value", cashBg.transform, "$0", 62, Palette.Gold, true);
            _cash.rectTransform.Stretch(104, 18, 0, 0);
            MakeTappable(cashBg, () => OpenExplain("Cash",
                "Cash grows from sales and goal rewards. It pays for stock, shelves, staff and upgrades. Stock is your main cost — the margin between unit cost and sell price is your profit."));

            // Rep pill
            var repBg = UiKit.RimmedPanel("Rep", _safe, Palette.Burgundy, UiKit.PillSprite);
            repBg.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(470, -20), new Vector2(330, 104));
            UiKit.Shadow(repBg);
            _rep = UiKit.Label("Label", repBg.transform, "Rep 50%", 34, Color.white, true, TextAnchor.UpperCenter);
            _rep.rectTransform.Stretch(20, 20, 8, 40);
            _repFill = UiKit.Bar("RepBar", repBg.transform, Palette.InkNavySoft, Palette.Gold, out var repBar);
            repBar.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 18), new Vector2(-48, 26));
            MakeTappable(repBg, () => OpenExplain("Reputation",
                "Reputation is how the town feels about your store. Happy checkouts, fair prices, full shelves and beautiful decor push it up; walkouts, long queues, empty shelves and greedy prices drag it down. Higher rep means more shoppers, more patience and bigger baskets."));

            // Settings
            var gear = UiKit.Button("Settings", _safe, "Settings", Palette.BurgundyBright, () => Toggle(SheetKind.Settings), 34);
            ((RectTransform)gear.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-24, -20), new Vector2(196, 104));

            // FINAL-2.5 — the tidiness pill (W6 scan VFX-1's owed UI meter): a
            // small pill under the Settings button, in the top bar's own row
            // system — no new dock controls, no layout reshuffle. A coloured
            // face-dot (teal/gold/red), one plain word (Tidy / Messy / Dirty)
            // and the number, with a thin bar under the text like the Rep
            // pill's. A child reads it at a glance; the tap explains the rest.
            var tidyBg = UiKit.RimmedPanel("Tidy", _safe, Palette.Burgundy, UiKit.PillSprite);
            tidyBg.rectTransform.Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-24, -132), new Vector2(220, 62));
            UiKit.Shadow(tidyBg);
            _tidyDot = UiKit.Panel("Face", tidyBg.transform, Palette.Go, UiKit.CircleSprite);
            _tidyDot.type = Image.Type.Simple;
            _tidyDot.raycastTarget = false;
            _tidyDot.rectTransform.Anchor(new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(12, 2), new Vector2(34, 34));
            var tidyGlyph = UiKit.Label("Glyph", _tidyDot.transform, "\u2726", 20, Palette.Cream, true, TextAnchor.MiddleCenter);
            tidyGlyph.raycastTarget = false;
            tidyGlyph.rectTransform.Stretch();
            _tidyText = UiKit.Label("Label", tidyBg.transform, "Tidy 100%", 27, Color.white, true, TextAnchor.UpperLeft);
            _tidyText.rectTransform.Stretch(54, 8, 4, 22);
            _tidyFill = UiKit.Bar("TidyBar", tidyBg.transform, Palette.InkNavySoft, Palette.Go, out var tidyBar);
            tidyBar.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 9), new Vector2(-108, 13));
            MakeTappable(tidyBg, () => OpenExplain("Store tidiness",
                "Shoppers leave a little mess behind them, and a messy store slowly drags your Reputation down — you can see it in the floor itself. Stockers tidy up as they work, and a manager keeps the cleaning rota going. Keep it Tidy and the town thinks better of you."));

            // The Baron himself, framed in gold beside the tier name (WO-01 portrait art).
            var frame = UiKit.Panel("BaronFrame", _safe, Palette.Gold, UiKit.PillSprite);
            frame.raycastTarget = false;
            frame.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(24, -122), new Vector2(108, 108));
            var portraitGo = new GameObject("BaronPortrait", typeof(RectTransform));
            portraitGo.transform.SetParent(frame.transform, false);
            portraitGo.layer = 5;
            _baronImg = portraitGo.AddComponent<RawImage>();
            _baronImg.raycastTarget = false;
            _baronImg.rectTransform.Stretch(7, 7, 7, 7);
            if (art != null && art.baronWelcome != null) _baronImg.texture = art.baronWelcome;
            else frame.gameObject.SetActive(false);

            // Tier name under the pills
            _tierName = UiKit.Label("Tier", _safe, "", 32, Palette.Cream, true);
            _tierName.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(148, -128), new Vector2(-182, 44));

            // Goal card
            var goal = UiKit.RimmedPanel("Goal", _safe, Palette.Cream);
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
            MakeTappable(goal, () => Toggle(SheetKind.Goals));

            // Bottleneck line: sleek compact ribbon directly under the goal lane.
            _bnBg = UiKit.Panel("Bottleneck", _safe, Palette.InkNavy.WithA(0.88f), UiKit.PillSprite);
            _bnBg.raycastTarget = false;
            _bnBg.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -312), new Vector2(-48, 44));
            _bnText = UiKit.Label("Text", _bnBg.transform, "", 24, Palette.Gold, true, TextAnchor.MiddleCenter);
            _bnText.rectTransform.Stretch(24, 24, 0, 0);
            _bnText.resizeTextForBestFit = true;
            _bnText.resizeTextMinSize = 15;
            _bnText.resizeTextMaxSize = 24;
            _bnText.horizontalOverflow = HorizontalWrapMode.Overflow;
            _bnText.verticalOverflow = VerticalWrapMode.Truncate;
            BuildDemandPill(); // Phase 3: parking/light/footfall, tap for drivers

            // Combo meter — sleek golden badge
            var combo = UiKit.RimmedPanel("Combo", _safe, Palette.InkNavy.WithA(0.90f), UiKit.PillSprite);
            _comboRoot = combo.rectTransform;
            _comboRoot.Anchor(new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -360), new Vector2(330, 68));
            UiKit.Shadow(combo, 4, 0.4f);
            _combo = UiKit.Label("Text", combo.transform, "COMBO x1.0", 34, Palette.GoldBright, true, TextAnchor.UpperCenter);
            _combo.rectTransform.Stretch(10, 10, 4, 22);
            MakeTappable(combo, () => OpenExplain("Combo",
                "Scanning customers quickly in a row builds your combo — up to x2.1 on every sale. It resets if you stop scanning for a few seconds."));
            _comboFill = UiKit.Bar("Timer", combo.transform, Palette.InkNavySoft, Palette.GoldBright, out var cbar);
            cbar.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 10), new Vector2(-52, 14));

            // Rush banner
            var rush = UiKit.RimmedPanel("Rush", _safe, Palette.BaronRedBright, UiKit.PillSprite);
            _rushRoot = rush.rectTransform;
            _rushRoot.Anchor(new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -438), new Vector2(520, 68));
            UiKit.Shadow(rush);
            _rush = UiKit.Label("Text", rush.transform, "RUSH HOUR!", 38, Palette.Gold, true, TextAnchor.MiddleCenter);
            _rush.rectTransform.Stretch();
        }

        void BuildDock()
        {
            var dock = UiKit.RimmedPanel("Dock", _safe, Palette.BurgundyDeep);
            _dock = dock.rectTransform;
            _dock.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 16), new Vector2(-32, 330));
            UiKit.Shadow(dock, 6);

            var row1 = UiKit.Rect("Row1", _dock);
            row1.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -20), new Vector2(-40, 170));
            UiKit.HStack(row1, 18);
            _shelfBtn = UiKit.Button("Shelf", row1, "", Palette.GoldDeep, OnShelf, 32);
            _restockBtn = UiKit.Button("Restock", row1, "", Palette.MaroonBright, OnRestockAll, 32);
            _expandBtn = UiKit.Button("Expand", row1, "", Palette.Candy, OnExpand, 32);

            var row2 = UiKit.Rect("Row2", _dock);
            row2.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 20), new Vector2(-40, 110));
            UiKit.HStack(row2, 18);
            _upgradesBtn = UiKit.Button("Upgrades", row2, "Upgrades", Palette.GoldDeep, () => Toggle(SheetKind.Upgrades), 36);
            _pricesBtn = UiKit.Button("Prices", row2, "Prices", Palette.Brass, () => Toggle(SheetKind.Prices), 36);
            _townBtn = UiKit.Button("Town", row2, "Town", Palette.Walnut, () => Toggle(SheetKind.Town), 36);
            _franchiseBtn = UiKit.Button("Franchise", row2, "Franchise!", Palette.Candy, OnFranchise, 36);

            // Disabled dock buttons still answer a tap with the reason (the handlers re-check
            // state and toast what's missing) instead of swallowing it.
            _shelfBtn.OnRefused = OnShelf;
            _restockBtn.OnRefused = OnRestockAll;
            _expandBtn.OnRefused = OnExpand;
        }

        void BuildSheet()
        {
            var sheet = UiKit.RimmedPanel("Sheet", _safe, Palette.Cream);
            _sheet = sheet.rectTransform;
            _sheet.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 16), new Vector2(-32, 1080));
            UiKit.Shadow(sheet, 8, 0.5f);
            _sheetTitle = UiKit.Label("Title", _sheet, "", 54, Palette.BaronRed, true);
            _sheetTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -20), new Vector2(-200, 90));
            var close = UiKit.Button("Close", _sheet, "Close", Palette.Candy, () => Toggle(SheetKind.None), 34);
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
            _visitBuy.OnRefused = () =>
            {
                if (_visiting != null) Toast($"Need {UiKit.Money(game.Sim.BuyoutCost(_visiting) - game.Sim.Cash)} more", Palette.InkNavySoft, true);
                Feedback(false);
            };
            _visit.gameObject.SetActive(false);
        }

        void BuildToast()
        {
            _toastBg = UiKit.Panel("Toast", _safe, Palette.InkNavy.WithA(0.92f), UiKit.PillSprite);
            _toastBg.raycastTarget = false; // never eat a tap meant for the store
            UiKit.Shadow(_toastBg, 4, 0.35f);
            _toast = _toastBg.rectTransform;
            _toast.Anchor(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0, 260), new Vector2(780, 74));
            _toastText = UiKit.Label("Text", _toast, "", 30, Color.white, true, TextAnchor.MiddleCenter);
            _toastText.rectTransform.Stretch(28, 28, 0, 0);
            _toastText.resizeTextForBestFit = true;
            _toastText.resizeTextMinSize = 18;
            _toastText.resizeTextMaxSize = 30;
            _toast.gameObject.SetActive(false);
        }

        /// <summary>Make a HUD panel answer taps (tap-any-number explanations, WO2-3).</summary>
        static void MakeTappable(Image panel, Action onTap)
        {
            // REVAMP FIX (2.7 review): reuse an existing Button. AddComponent<Button>
            // returns null when a Button is already on the panel (e.g. one a caller
            // just Destroy()ed — destruction is deferred to end of frame), and the
            // old code then NRE'd on b.targetGraphic, killing GameHud.Awake and
            // every PlayMode test with it.
            var b = panel.gameObject.GetComponent<Button>();
            if (b == null) b = panel.gameObject.AddComponent<Button>();
            if (b == null) return;
            b.onClick.RemoveAllListeners();
            b.targetGraphic = panel;
            b.transition = Selectable.Transition.None;
            b.onClick.AddListener(() => onTap());
        }

        void OpenExplain(string title, string body)
        {
            _explainTitle = title;
            _explainBody = body;
            if (_open == SheetKind.Explain) { _open = SheetKind.None; _sheet.gameObject.SetActive(false); }
            Toggle(SheetKind.Explain);
            AudioDirector.Instance?.Play(Sfx.Tap);
        }

        void BuildFtueCard()
        {
            var card = UiKit.Panel("FTUE", _safe, Palette.Cream);
            _ftueRoot = card.rectTransform;
            _ftueRoot.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 362), new Vector2(-48, 300));
            UiKit.Shadow(card, 8, 0.5f);
            var bGo = new GameObject("BaronPortrait", typeof(RectTransform));
            bGo.transform.SetParent(_ftueRoot, false);
            bGo.layer = 5;
            _ftueBaronImg = bGo.AddComponent<RawImage>();
            _ftueBaronImg.raycastTarget = false;
            _ftueBaronImg.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(28, -24), new Vector2(140, 140));
            if (art != null && art.baronWelcome != null) _ftueBaronImg.texture = art.baronWelcome;
            else bGo.SetActive(false);
            _ftueStep = UiKit.Label("Step", _ftueRoot, "", 28, Palette.BaronRed, true, TextAnchor.UpperRight);
            _ftueStep.rectTransform.Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-36, -16), new Vector2(260, 44));
            _ftueTitle = UiKit.Label("Title", _ftueRoot, "", 42, Palette.InkNavy, true);
            _ftueTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(184, -18), new Vector2(-470, 64));
            _ftueBody = UiKit.Label("Body", _ftueRoot, "", 32, Palette.InkNavySoft);
            _ftueBody.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(184, -88), new Vector2(-72, 110));
            _ftueSkip = UiKit.Button("Skip", _ftueRoot, "Skip", Palette.Cream, () => { _ftue?.Skip(); AudioDirector.Instance?.Play(Sfx.Tap); }, 34);
            ((RectTransform)_ftueSkip.transform).Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-28, 24), new Vector2(210, 96));
            _ftueRoot.gameObject.SetActive(false);
        }

        void BuildBubble()
        {
            var bg = UiKit.Panel("Bubble", _popups, Palette.InkNavy.WithA(0.94f), UiKit.PillSprite);
            bg.raycastTarget = false;
            _bubbleRoot = bg.rectTransform;
            _bubbleRoot.sizeDelta = new Vector2(560, 96);
            _bubbleText = UiKit.Label("Text", _bubbleRoot, "", 36, Color.white, true, TextAnchor.MiddleCenter);
            _bubbleText.rectTransform.Stretch(24, 24, 0, 0);
            _bubbleRoot.gameObject.SetActive(false);
        }

        /// <summary>Show a thought bubble over a shopper (WO2-3 v1 rules: one at a time, 8 s apart, never during FTUE steps).</summary>
        void Bubble(Customer c, string text)
        {
            if (c == null || _bubbleCooldown > 0 || _bubbleT > 0) return;
            if (_ftueShown != FtueCard.None && _ftueShown != FtueCard.CashierCoach) return;
            if (_modal != null && _modal.gameObject.activeSelf) return;
            _bubbleCustomer = c;
            _bubbleText.text = text;
            _bubbleT = 2.4f;
            _bubbleCooldown = 8f;
            _bubbleRoot.gameObject.SetActive(true);
        }

        void UpdateBubble(float dt)
        {
            _bubbleCooldown = Mathf.Max(0, _bubbleCooldown - dt);
            if (_bubbleT <= 0) return;
            _bubbleT -= dt;
            var t = _bubbleCustomer != null && store != null ? store.CustomerTransform(_bubbleCustomer) : null;
            if (_bubbleT <= 0 || t == null) { _bubbleT = 0; _bubbleRoot.gameObject.SetActive(false); return; }
            var cam = store != null ? store.cam : Camera.main;
            if (cam == null) return;
            var sp = cam.WorldToScreenPoint(t.position + Vector3.up * 2.15f);
            if (sp.z < 0) { _bubbleRoot.gameObject.SetActive(false); return; }
            _bubbleRoot.gameObject.SetActive(true);
            RectTransformUtility.ScreenPointToLocalPointInRectangle(_popups, sp, null, out var local);
            _bubbleRoot.anchoredPosition = local;
        }

        void BuildModal()
        {
            _modal = UiKit.Rect("Modal", _canvas.transform).Stretch();
            var dim = _modal.gameObject.AddComponent<Image>();
            dim.color = new Color(0, 0, 0, 0.55f);
            // Backdrop tap dismisses a cancellable confirm; the card sits on top and blocks
            // raycasts, so taps on the card itself never reach this. Non-cancellable modals
            // (Welcome Back) ignore backdrop taps via CancelModal's guard.
            var backdrop = _modal.gameObject.AddComponent<Button>();
            backdrop.transition = Selectable.Transition.None;
            backdrop.targetGraphic = dim;
            backdrop.onClick.AddListener(CancelModal);
            var card = UiKit.RimmedPanel("Card", _modal, Palette.Cream);
            card.rectTransform.Anchor(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(920, 640));
            UiKit.Shadow(card, 10, 0.5f);
            _modalTitle = UiKit.Label("Title", card.transform, "", 64, Palette.BurgundyBright, true, TextAnchor.MiddleCenter);
            _modalTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -40), new Vector2(-80, 100));
            _modalBody = UiKit.Label("Body", card.transform, "", 38, Palette.InkNavy, false, TextAnchor.UpperCenter);
            _modalBody.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -160), new Vector2(-100, 260));
            _modalCancelBtn = UiKit.Button("Cancel", card.transform, "Cancel", Palette.Cream, CancelModal, 40);
            _modalBtn = UiKit.Button("Go", card.transform, "", Palette.GoldDeep, () => { var a = _modalAction; _modalAction = null; _modal.gameObject.SetActive(false); a?.Invoke(); }, 46);
            _modal.gameObject.SetActive(false);
        }

        /// <summary>Dismiss a cancellable modal without running its action. No-op for
        /// one-button modals (Welcome Back), which must be acknowledged.</summary>
        void CancelModal()
        {
            if (!_modalCancellable || !_modal.gameObject.activeSelf) return;
            _modalAction = null;
            _modal.gameObject.SetActive(false);
            AudioDirector.Instance?.Play(Sfx.Tap);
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
                _hooked.OnRestock -= Restocked;
                _hooked.OnSoldOut -= SoldOut;
                _hooked.OnCustomerSpawned -= Spawned;
                _hooked.OnRankUp -= RankUp;
                _hooked.OnCollectionComplete -= CollectionComplete;
                _hooked.OnSpendWarning -= SpendWarning;
            }
            _hooked = s;
            s.OnGoalComplete += GoalDone;
            s.OnRushStart += RushStart;
            s.OnTierUp += TierUp;
            s.OnWalkout += Walkout;
            s.OnBuyout += Bought;
            s.OnSale += Sale;
            s.OnRestock += Restocked;
            s.OnSoldOut += SoldOut;
            s.OnCustomerSpawned += Spawned;
            s.OnRankUp += RankUp;
            s.OnCollectionComplete += CollectionComplete;
            s.OnSpendWarning += SpendWarning;
            _ftue = new FtueTracker(s);
            _ftueShown = FtueCard.None;
            _bnShown = ""; _bnCandidate = ""; _bnShownUrgent = false; _bnCandidateUrgent = false;
            _shownCash = s.Cash;
            Toggle(SheetKind.None);
        }

        void Restocked(Shelf shelf, int units, int cost) => _ftue?.NotifyRestock(units);

        void SpendWarning(string message) => Toast(message, Palette.BaronRed, true);

        void CollectionComplete(int setIdx)
        {
            var s = _hooked;
            if (s == null || setIdx < 0 || setIdx >= s.DecorCollectionCount) return;
            Toast($"{s.DecorCollectionName(setIdx)} complete! Reputation grows faster while the set stays together.", Palette.GoldDeep);
            SetBaronMood(art != null ? art.baronDelighted : null, 2.5f);
            // RB-W6: completing a set was the one celebration with no sound —
            // the goal sting (a real SoundBank clip) at garnish volume.
            AudioDirector.Instance?.Play(Sfx.Goal, 0, 0.45f);
        }

        void SoldOut(Customer c, Shelf shelf) =>
            Bubble(c, UnityEngine.Random.value < 0.5f ? $"No {shelf.Product.name}?" : "Sold out again…");

        void Spawned(Customer c)
        {
            if (_hooked != null && _hooked.Rep >= 85 && UnityEngine.Random.value < 0.12f)
                Bubble(c, "Best shop in town.");
        }

        void SetBaronMood(Texture2D tex, float secs)
        {
            if (_baronImg == null || tex == null) return;
            // RB-2.8 (#15): with the live portrait stage up, moods are ACTED by
            // the 3D Baron (chin up on gold / chin down on grey), not swapped
            // paintings.
            if (store != null && store.BaronPortraitTexture28 != null)
            {
                store.BaronPortraitMood28(tex == (art != null ? art.baronDelighted : null) ? 1 : tex == (art != null ? art.baronWorried : null) ? 2 : 0, secs);
                _baronMoodT = secs;
                return;
            }
            _baronImg.texture = tex;
            _baronMoodT = secs;
        }

        void GoalDone(int n, GoalDef g) { Toast($"Goal complete!  +{UiKit.Money(g.reward)}", Palette.GoldDeep); _goalPunch = 1; SetBaronMood(art != null ? art.baronDelighted : null, 2.5f); }
        void RushStart()
        {
            Toast("RUSH HOUR! Shoppers incoming", Palette.BaronRedBright);
            if (_hooked != null && _hooked.Customers.Count > 0) Bubble(_hooked.Customers[0], "Everyone's here today!");
        }
        void TierUp(int t) { Toast($"Welcome to {_hooked.TierDef.name}!", Palette.BaronRed); SetBaronMood(art != null ? art.baronDelighted : null, 3f); }
        void Walkout(Customer c)
        {
            Toast($"A shopper gave up waiting  -{_hooked.E.repLossWalkout:0}% rep", Palette.BaronRedBright, true);
            Bubble(c, "I'll shop elsewhere.");
            SetBaronMood(art != null ? art.baronWorried : null, 2f);
        }
        void Bought(RivalDef r) => Toast($"{r.name} is yours!  +{UiKit.Money(_hooked.RivalIncomePerMin(r))}/min", Palette.GoldDeep);

        void Sale(Customer c, int amount, bool manual)
        {
            _cashPunch = 1;
            if (manual && _hooked != null && _hooked.Combo >= 1.6f)
                Bubble(c, UnityEngine.Random.value < 0.5f ? "Fast hands!" : "Love this place.");
            if (store == null) return;
            var t = store.CustomerTransform(c);
            if (t != null) Popup(t.position + Vector3.up * 1.9f, "+" + UiKit.Money(amount), manual && _hooked.Combo > 1 ? Palette.GoldBright : Palette.Gold, manual ? 1.15f : 0.9f);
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
            int before = s.Shelves.Count;
            bool ok = s.TryAddShelf();
            if (!ok) Toast($"Need {UiKit.Money(s.AddShelfCost - s.Cash)} more", Palette.InkNavySoft, true);
            Feedback(ok);
            if (ok && s.Shelves.Count > before)
            {
                // New shelves arrive in the tray: straight into Layout mode to place it.
                EnterLayout();
                store.BeginPlaceShelf(s.Shelves[s.Shelves.Count - 1]);
                Toast("New shelf delivered — drag it into place", Palette.GoldDeep);
            }
        }

        void OnRestockAll()
        {
            var s = game.Sim;
            bool emergency = s.CanEmergencyRestock;
            bool ok = s.TryRestockAll();
            if (ok && emergency) Toast("Supplier sample: one free item. Sell it to get moving again!", Palette.Go);
            if (!ok && s.RestockCostAll <= 0) Toast("Shelves are already full", Palette.InkNavySoft, true);
            else if (!ok) Toast("Not enough cash to restock", Palette.InkNavySoft, true);
            Feedback(ok, false);
        }

        void OnExpand()
        {
            var s = game.Sim;
            if (s.Tier >= s.E.tiers.Count) { Toast("This store is already at its biggest size", Palette.InkNavySoft, true); Feedback(false); return; }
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
                }, "Not yet");
        }

        /// <summary>Show a modal. Pass <paramref name="cancelLabel"/> for destructive confirms:
        /// they get a Cancel button and backdrop-tap dismiss, so the player can always back out.
        /// Without it the modal is one-button (Welcome Back) and cannot be dismissed sideways.</summary>
        void ShowModal(string title, string body, string button, Action action, string cancelLabel = null)
        {
            _modal.SetAsLastSibling(); // 2.8.1: above the title too (New Game confirm)
            _modalTitle.text = title; _modalBody.text = body; _modalBtn.SetText(button); _modalAction = action;
            _modalCancellable = cancelLabel != null;
            _modalCancelBtn.gameObject.SetActive(_modalCancellable);
            if (_modalCancellable)
            {
                _modalCancelBtn.SetText(cancelLabel);
                ((RectTransform)_modalCancelBtn.transform).Anchor(new Vector2(0, 0), new Vector2(0, 0), new Vector2(0, 0), new Vector2(50, 50), new Vector2(380, 140));
                ((RectTransform)_modalBtn.transform).Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-50, 50), new Vector2(420, 140));
            }
            else
            {
                ((RectTransform)_modalBtn.transform).Anchor(new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 50), new Vector2(620, 140));
            }
            _modal.gameObject.SetActive(true);
            _modal.localScale = Vector3.one * 0.9f;
        }

        // ------------------------------------------------------------------ sheets
        void Toggle(SheetKind k)
        {
            if (k == SheetKind.Upgrades && _ftue != null && _ftue.CoachVisible) _ftue.DismissCoach(); // WO2-3: opening Upgrades dismisses the coach card
            if (_open == k || k == SheetKind.None) { _open = SheetKind.None; _sheet.gameObject.SetActive(false); AudioDirector.Instance?.Play(Sfx.SheetClose); return; }
            _open = k;
            _sheet.gameObject.SetActive(true);
            AudioDirector.Instance?.Play(Sfx.SheetOpen); // RB-U07: the WO-10 sheet sounds, at their one choke point
            _sheetT = 0;
            foreach (Transform c in _sheetContent) Destroy(c.gameObject);
            _sheetRefresh.Clear();
            var s = game.Sim;
            if (k == SheetKind.Upgrades) { _sheetTitle.text = "Upgrades"; foreach (var u in s.E.upgrades) UpgradeCard(u); StaffCards(); TeamRosterCards(s); TillCards(); }
            else if (k == SheetKind.Town) { _sheetTitle.text = "Town"; MarketCards(); foreach (var r in s.E.rivals) RivalCard(r); }
            else if (k == SheetKind.Prices) { _sheetTitle.text = "Prices"; PricesCards(); }
            else if (k == SheetKind.Goals) { _sheetTitle.text = "Goals"; GoalsCards(); }
            else if (k == SheetKind.Explain) { _sheetTitle.text = _explainTitle; ExplainCard(); }
            else if (k == SheetKind.Decor) { _sheetTitle.text = "Decorations"; DecorCards(); }
            else if (k == SheetKind.Promote) { _sheetTitle.text = "Promote"; PromoteCards(); }
            else if (k == SheetKind.More) { _sheetTitle.text = "More"; MoreCards(); }
            else if (k == SheetKind.Finances) { _sheetTitle.text = "Finances"; FinancesCards(); }
            else if (k == SheetKind.Company) { _sheetTitle.text = "Your Company"; CompanyCards(); }
            else if (k == SheetKind.Stock) { _sheetTitle.text = "Stock"; StockCards27(); }
            else if (k == SheetKind.Staff) { _sheetTitle.text = "Staff"; StaffSheetCards27(); }
            else if (k == SheetKind.Shop) { _sheetTitle.text = "Shop"; ShopHubCards27(); }
            else if (k == SheetKind.Sandbox) { _sheetTitle.text = "Sandbox — Your Rules"; SandboxCards28(); }
            else SettingsCards();
            AudioDirector.Instance?.Play(Sfx.Tap);
        }

        void ExplainCard()
        {
            var card = Card(430);
            var body = UiKit.Label("Body", card, _explainBody, 34, Palette.InkNavy);
            body.rectTransform.Stretch(32, 32, 20, 20);
        }

        void GoalsCards()
        {
            var s = game.Sim;
            var intro = Card(120);
            var line = UiKit.Label("Line", intro, "Goals pay cash rewards and unlock the store's growth — they're your roadmap.", 30, Palette.InkNavySoft);
            line.rectTransform.Stretch(28, 28, 10, 10);
            for (int i = 0; i < s.E.goals.Count; i++)
            {
                var g = s.E.goals[i];
                int idx = i;
                var card = Card(96);
                var label = UiKit.Label("Goal", card, "", 32, Palette.InkNavy, true);
                label.rectTransform.Stretch(28, 190, 8, 8);
                var reward = UiKit.Label("Reward", card, "+" + UiKit.Money(g.reward), 32, Palette.GoldDeep, true, TextAnchor.MiddleRight);
                reward.rectTransform.Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-24, 0), new Vector2(160, 60));
                _sheetRefresh.Add(() =>
                {
                    bool done = idx < s.GoalIdx, current = idx == s.GoalIdx;
                    label.text = (done ? "Done — " : current ? "Now — " : "") + g.text;
                    label.color = done ? Palette.InkNavySoft : Palette.InkNavy;
                    reward.gameObject.SetActive(!done);
                });
            }
            Phase3GoalCards(); // milestones + shift summary
        }

        void PricesCards()
        {
            var s = game.Sim;
            var intro = Card(170);
            var line = UiKit.Label("Line", intro,
                "Set each department's prices. Higher prices mean more profit per sale but fewer shoppers; lower prices pull crowds in but thin your margin. List price is 100%.",
                29, Palette.InkNavySoft);
            line.rectTransform.Stretch(28, 28, 12, 12);
            for (int d = 0; d < s.E.departments.Count; d++) PriceCard(d);
            ProductPriceCards();
        }

        void PriceCard(int deptIdx)
        {
            var s = game.Sim;
            var dept = s.E.departments[deptIdx];
            var card = Card(300);
            var stripe = UiKit.Panel("Accent", card, Palette.Hex(dept.colorHex));
            stripe.raycastTarget = false;
            stripe.rectTransform.Anchor(new Vector2(0, 0), new Vector2(0, 1), new Vector2(0, 0.5f), Vector2.zero, new Vector2(16, 0));
            var name = UiKit.Label("Name", card, dept.name, 42, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -14), new Vector2(-56, 60));
            var mult = UiKit.Label("Mult", card, "", 54, Palette.BaronRed, true);
            mult.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -78), new Vector2(-56, 76));
            var info = UiKit.Label("Info", card, "", 29, Palette.InkNavySoft);
            info.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -152), new Vector2(-56, 110));
            var minus = UiKit.Button("Minus", card, "− 5%", Palette.Cream, () => { game.Sim.AdjustDeptPrice(deptIdx, -1); Feedback(true, false); }, 38);
            ((RectTransform)minus.transform).Anchor(new Vector2(0, 0), new Vector2(0, 0), new Vector2(0, 0), new Vector2(28, 22), new Vector2(300, 104));
            var plus = UiKit.Button("Plus", card, "+ 5%", Palette.Go, () => { game.Sim.AdjustDeptPrice(deptIdx, +1); Feedback(true, false); }, 38);
            ((RectTransform)plus.transform).Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-28, 22), new Vector2(300, 104));
            minus.OnRefused = () => { Toast("That's the lowest price allowed — any lower and you'd pay shoppers to take it.", Palette.InkNavySoft, true); Feedback(false); };
            plus.OnRefused = () => { Toast("That's the highest price allowed — shoppers would revolt.", Palette.InkNavySoft, true); Feedback(false); };
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                float m = sim.DeptPriceMult[deptIdx];
                mult.text = $"Prices at {m * 100:0}%";
                float demand = sim.DemandFactor(deptIdx);
                string mood = demand >= 1.15f ? "Shoppers love these prices — expect crowds."
                    : demand >= 0.95f ? "Demand is normal at these prices."
                    : demand >= 0.7f ? "Shoppers are cooling off — expect a thinner crowd."
                    : "Shoppers are staying away — prices are scaring them off.";
                int lo = int.MaxValue, hi = int.MinValue;
                foreach (var p in sim.E.products)
                    if (sim.DeptIndexOfProduct(p) == deptIdx) { int mg = sim.MarginOf(p); lo = Math.Min(lo, mg); hi = Math.Max(hi, mg); }
                info.text = lo == int.MaxValue ? mood : $"{mood}\nMargin per item: {UiKit.Money(lo)} to {UiKit.Money(hi)}.";
                minus.interactable = m > sim.E.priceMinMult + 0.001f;
                plus.interactable = m < sim.E.priceMaxMult - 0.001f;
            });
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
            buy.OnRefused = () =>
            {
                var s = game.Sim;
                Toast(s.UpgradeMaxed(u.id) ? $"{u.name} is maxed out" : $"Need {UiKit.Money(s.UpgradeCost(u.id) - s.Cash)} more", Palette.InkNavySoft, true);
                Feedback(false);
            };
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
            var visit = UiKit.Button("Visit", card, "Visit", Palette.MaroonBright, () => StartVisit(r), 34);
            ((RectTransform)visit.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-20, -18), new Vector2(280, 100));
            var buy = UiKit.Button("Buy", card, "", Palette.GoldDeep, () => { bool ok = ManageStore(game.Flagship, () => game.Flagship.BidForRival(r, game.Flagship.NextAuctionBid(r))); Feedback(ok); }, 32);
            buy.OnRefused = () => { Toast($"Need {UiKit.Money(game.Sim.BuyoutCost(r) - game.Sim.Cash)} more", Palette.InkNavySoft, true); Feedback(false); };
            visit.OnRefused = () =>
            {
                var s = game.Sim;
                Toast(!s.RivalUnlocked(r) ? $"{r.name} opens at {s.E.tiers[Mathf.Clamp(r.unlockTier - 1, 0, s.E.tiers.Count - 1)].name}" : "Town visits aren't available right now", Palette.InkNavySoft, true);
                Feedback(false);
            };
            ((RectTransform)buy.transform).Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-20, 18), new Vector2(280, 100));
            _sheetRefresh.Add(() =>
            {
                var s = game.Sim;
                s = game.Flagship;
                bool unlocked = s.RivalUnlocked(r), owned = s.Owns(r);
                status.text = !unlocked ? $"Opens at {s.E.tiers[Mathf.Clamp(r.unlockTier - 1, 0, s.E.tiers.Count - 1)].name}"
                    : owned ? $"Yours: +{UiKit.Money(s.RivalIncomePerMin(r))}/min"
                    : $"Level {s.RivalLevel(r)}: earns {UiKit.Money(s.RivalIncomePerMin(r))}/min";
                status.color = owned ? Palette.GoldDeep : Palette.BaronRed;
                visit.interactable = unlocked && town != null;
                buy.gameObject.SetActive(unlocked && !owned);
                double cost = s.NextAuctionBid(r);
                var auction = s.AuctionFor(r);
                if (auction != null) status.text = (auction.playerLeading ? "Your bid leads" : "You were outbid") + $" - {auction.secondsLeft:0}s left";
                buy.SetText("Bid " + UiKit.Money(cost));
                buy.interactable = s.AutoSpendableCash >= cost - (auction?.playerEscrow ?? 0) && auction?.playerLeading != true;
                buy.Highlight = buy.interactable;
            });
        }

        void SettingsCards()
        {
            _sheetTitle.text = "Settings";
            StoreNameCard();
            OutfitCards();
            SpeedQualityCards();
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
                btns.Add(UiKit.Button("Step", row, $"{val * 100:0}%", Palette.MaroonBright, () => { game.Sim.RefillThreshold = val; Feedback(true, false); }, 30));
            }
            _sheetRefresh.Add(() =>
            {
                label.text = $"Stocker refill point: {game.Sim.RefillThreshold * 100:0}%";
                for (int i = 0; i < btns.Count; i++) btns[i].SetColor(Mathf.Approximately(game.Sim.RefillThreshold, steps[i]) ? Palette.GoldDeep : Palette.MaroonBright);
            });

            var intro = Card(130);
            var introRow = UiKit.Rect("IntroRow", intro);
            introRow.Stretch(20, 20, 16, 16);
            UiKit.HStack(introRow, 14);
            UiKit.Button("WhatsNew", introRow, "What's New", Palette.MaroonBright, () => { Toggle(SheetKind.None); ShowWhatsNew(); }, 32);
            UiKit.Button("Replay", introRow, "Replay intro", Palette.GoldDeep, () =>
            {
                game.Sim.FtueStep = 0;
                game.Sim.CameraCoachShown = false;
                Toggle(SheetKind.None);
                Toast("The Baron will walk you through it again", Palette.Go);
            }, 32);

            var reset = Card(130);
            var resetBtn = UiKit.Button("Reset", reset, "Start over (deletes progress)", Palette.Candy, () =>
                ShowModal("Start over?", "This deletes your store, upgrades and Town businesses. It can't be undone.", "Delete and restart", () => { game.ResetGame(); Toggle(SheetKind.None); }, "Keep my store"), 32);
            ((RectTransform)resetBtn.transform).Stretch(20, 20, 16, 16);

            var about = Card(140);
            var aboutTitle = UiKit.Label("AboutTitle", about, $"Retail Baron  v{Application.version}", 34, Palette.InkNavy, true);
            aboutTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-56, 48));
            var aboutBody = UiKit.Label("AboutBody", about, "100% offline — your store saves only on this device. No personal data is collected or shared.", 25, Palette.InkNavySoft);
            aboutBody.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -64), new Vector2(-56, 68));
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
            bool ok = ManageStore(game.Flagship, () => game.Flagship.BidForRival(_visiting, game.Flagship.NextAuctionBid(_visiting)));
            Feedback(ok);
        }

        string _shownSaveError;

        void HandleBackButton()
        {
            if (Keyboard.current == null || !Keyboard.current.escapeKey.wasPressedThisFrame) return;
            if (_modal != null && _modal.gameObject.activeSelf) { CancelModal(); return; }
            if (_open != SheetKind.None) { Toggle(SheetKind.None); return; }
            if (store != null && store.LayoutMode)
            {
                if (store.GhostActive) store.CancelGhost();
                else store.SetLayoutMode(false);
                return;
            }
            if (store != null && store.BaronMode) { store.ExitBaronMode(); return; }
            if (_visiting != null) { EndVisit(); return; }
            if (game != null && game.VisitingBranch) { game.VisitBranch(game.Flagship); return; }
            if (_menu21 != null && _menu21.gameObject.activeSelf) { Application.Quit(); return; }
            ShowModal("Leave Retail Baron?", "Your store will be saved before exiting.", "Save & Exit", () =>
            {
                game?.Save();
                Application.Quit();
            }, "Keep Playing");
        }

        // ------------------------------------------------------------------ per frame
        void Update()
        {
            if (game == null || game.Sim == null) return;
            var s = game.Sim;
            Hook(s);
            ApplySafeArea();
            HandleBackButton();
            if (SaveService.LastSaveError != _shownSaveError)
            {
                _shownSaveError = SaveService.LastSaveError;
                if (!string.IsNullOrEmpty(_shownSaveError))
                    Toast("Could not save progress — check device storage space.", Palette.BaronRedBright, true);
            }
            float dt = Time.unscaledDeltaTime;

            // Baron mood decays back to his welcome face.
            if (_baronMoodT > 0)
            {
                _baronMoodT -= dt;
                if (_baronMoodT <= 0 && _baronImg != null && art != null && art.baronWelcome != null && (store == null || store.BaronPortraitTexture28 == null)) _baronImg.texture = art.baronWelcome;
            }

            // RB-2.8 (#15): the live 3D portrait feeds both portrait frames.
            var ptex28 = store != null ? store.BaronPortraitTexture28 : null;
            if (ptex28 != null)
            {
                if (_baronImg != null && _baronImg.texture != ptex28) _baronImg.texture = ptex28;
                if (_ftueBaronImg != null && _ftueBaronImg.texture != ptex28) _ftueBaronImg.texture = ptex28;
            }

            // Cash counts up quickly instead of jumping.
            _shownCash = Math.Abs(s.Cash - _shownCash) < 1 ? s.Cash : _shownCash + (s.Cash - _shownCash) * Math.Min(1, dt * 10);
            _cash.text = UiKit.Money(_shownCash);
            _cashPunch = Mathf.MoveTowards(_cashPunch, 0, dt * 4);
            _cash.rectTransform.localScale = Vector3.one * (1 + 0.12f * Mathf.Sin(_cashPunch * Mathf.PI));

            _rep.text = $"Rep {s.Rep:0}%";
            _repFill.fillAmount = Mathf.Lerp(_repFill.fillAmount, s.Rep / 100f, dt * 6);
            _repFill.color = s.Rep >= 60 ? Palette.Gold : s.Rep >= 30 ? Palette.Brass : Palette.BaronRedBright;

            // FINAL-2.5: the tidiness pill tracks EffectiveCleanliness (syncing with active floor messes
            // so the pill never reads 100% while visible messes sit on the floor).
            if (_tidyText != null)
            {
                float cl = s.EffectiveCleanliness;
                _tidyText.text = (cl >= 70f ? "Tidy " : cl >= 40f ? "Messy " : "Dirty ") + $"{cl:0}%";
                var tidyCol = cl >= 70f ? Palette.Go : cl >= 40f ? Palette.Gold : Palette.BaronRedBright;
                _tidyDot.color = tidyCol;
                _tidyFill.fillAmount = Mathf.Lerp(_tidyFill.fillAmount, cl / 100f, dt * 6);
                _tidyFill.color = tidyCol;
            }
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

            // Dock — 2.7 kid bar: the five doors (BUILD · STOCK · STAFF · SHOP ·
            // MORE) are always tappable; state lives on their badges (UpdateBadges27),
            // never in rewritten labels or greyed-out doors. The legacy fields alias
            // the new doors (see RebuildDock27): _shelfBtn=BUILD, _restockBtn=STOCK,
            // _upgradesBtn=STAFF, _expandBtn=SHOP.
            bool visiting = _visiting != null;
            // BARON HOOK (2.7 workstream 5, #10): in Baron mode the carry bar
            // (GameHudBaron27.cs) owns the bottom lane instead of the dock.
            _dock.gameObject.SetActive(!visiting && _open == SheetKind.None && (store == null || (!store.LayoutMode && !store.BaronMode)));
            bool floorFull = s.Shelves.Count >= s.MaxShelvesNow;
            _shelfBtn.interactable = true;
            _shelfBtn.Highlight = !floorFull && s.E.fixtures.Exists(f => s.Cash >= s.FixtureCost(f.kind));
            _restockBtn.interactable = true;
            _restockBtn.Highlight = s.CanRestockAny && s.Shelves.Exists(x => x.Placed && x.Assigned && x.Stock == 0);
            _expandBtn.interactable = true;
            _expandBtn.Highlight = s.CanFranchise || (s.Tier < s.E.tiers.Count && s.Cash >= s.ExpandCost);
            _franchiseBtn.gameObject.SetActive(s.CanFranchise);
            _upgradesBtn.Highlight = AnyUpgradeAffordable(s);

            // Bottleneck line (WO2-3): re-evaluate twice a second, change text only after
            // the new state holds 3 s, so the line never flickers.
            _bnEvalT -= dt;
            if (_bnEvalT <= 0)
            {
                _bnEvalT = 0.5f;
                var bn = Bottleneck.Evaluate(s);
                if (bn.Label != _bnCandidate) { _bnCandidate = bn.Label; _bnCandidateUrgent = bn.Urgent; _bnCandidateT = 0; }
                if (_bnShown == "") { _bnShown = bn.Label; _bnShownUrgent = bn.Urgent; _bnShownOk = bn.Ok; _bnText.text = bn.Label; _bnBg.color = bn.Ok ? Palette.Maroon.WithA(0.96f) : Palette.InkNavy.WithA(0.9f); _bnText.color = bn.Ok ? Palette.Cream : Palette.Gold; }
            }
            if (_bnCandidate != _bnShown)
            {
                _bnCandidateT += dt;
                // Checkout block appearing/clearing swaps now; the 3 s
                // hold is only for ordinary bottleneck churn. Without
                // this the "No cash register" banner lingered over a
                // placed register.
                bool immediate = Bottleneck.SwitchImmediately(_bnShownUrgent,
                    new Bottleneck.Result { Label = _bnCandidate, Urgent = _bnCandidateUrgent })
                    || (_bnShown.StartsWith("Parking is full") && s.OccupiedBays < s.ParkingBayCount);
                if (immediate || _bnCandidateT >= 3f)
                {
                    _bnShown = _bnCandidate;
                    _bnShownUrgent = _bnCandidateUrgent;
                    var bn = Bottleneck.Evaluate(s);
                    _bnShownOk = bn.Ok;
                    _bnText.text = bn.Label;
                    _bnBg.color = bn.Ok ? Palette.Maroon.WithA(0.96f) : Palette.InkNavy.WithA(0.9f);
                    _bnText.color = bn.Ok ? Palette.Cream : Palette.Gold;
                }
            }

            TickDemandPill(s); // Phase 3 demand drivers, same beat as the bottleneck
            // FTUE (WO2-3): tracker advances on sim state; the card hides while a modal or sheet is up.
            if (_ftue != null)
            {
                _ftue.Tick();
                if (_ftue.JustCompleted) Toast(FtueTracker.OutroToast, Palette.Go);
                var cardNow = _modal.gameObject.activeSelf || _open != SheetKind.None || visiting || (_menu21 != null && _menu21.gameObject.activeSelf) ? FtueCard.None : _ftue.Current;
                _ftueShown = cardNow;
                _ftueRoot.gameObject.SetActive(cardNow != FtueCard.None);
                if (cardNow != FtueCard.None)
                {
                    bool coach = cardNow == FtueCard.CashierCoach;
                    if (_ftueBaronImg != null && art != null)
                        _ftueBaronImg.texture = cardNow == FtueCard.Grow ? art.baronDelighted
                            : cardNow == FtueCard.Scan ? art.baronWelcome
                            : art.baronThinking;
                    // RB-U07: setup (step 0) is taught by the checklist and shows no card,
                    // so the cards the player sees are steps 1-3 of 3.
                    _ftueStep.text = coach ? "" : $"Step {s.FtueStep} of 3";
                    _ftueTitle.text = FtueTracker.Title(cardNow);
                    _ftueBody.text = FtueTracker.Body(cardNow);
                    _ftueSkip.SetText(coach ? "Later" : "Skip");
                    if (cardNow == FtueCard.Grow) _shelfBtn.Highlight = true;
                    if (coach) _upgradesBtn.Highlight = true;
                }
            }

            // Thought bubbles: the one trigger that needs polling (a long wait in line).
            if (_bubbleT <= 0 && _bubbleCooldown <= 0)
                foreach (var c in s.Queue)
                    if (c.Phase == CustomerPhase.Queued && c.PatienceFrac > 0 && c.PatienceFrac < 0.4f)
                    { Bubble(c, UnityEngine.Random.value < 0.5f ? "Line's too long…" : "Any day now…"); break; }
            UpdateBubble(dt);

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
                var owner = game.Flagship;
                bool owned = owner.Owns(_visiting), unlocked = owner.RivalUnlocked(_visiting);
                _visitBuy.gameObject.SetActive(unlocked && !owned);
                double cost = owner.NextAuctionBid(_visiting);
                var auction = owner.AuctionFor(_visiting);
                _visitBuy.SetText("Bid " + UiKit.Money(cost));
                _visitBuy.interactable = owner.AutoSpendableCash >= cost - (auction?.playerEscrow ?? 0) && auction?.playerLeading != true;
                _visitBuy.Highlight = _visitBuy.interactable;
                _visitBody.text = owned ? $"Part of the Baron empire. Earning {UiKit.Money(s.RivalIncomePerMin(_visiting))}/min for you, even while you're away."
                    : $"{_visiting.blurb}\nEarns {UiKit.Money(s.RivalIncomePerMin(_visiting))}/min. The price rises as it grows.";
            }

            // Welcome back — only after the title's one PLAY tap (2.8.1:
            // no second prompt stacked behind/after initialization).
            bool entered28 = _menu21 == null || !_menu21.gameObject.activeSelf;
            if (entered28 && game.PendingOffline != null && !_modal.gameObject.activeSelf)
            {
                var r = game.PendingOffline;
                // RB-2.8 (#14 #24): Auto-collect banks the receipt without the
                // modal — a toast carries the headline instead.
                if (s.Sandbox.AutoCollect)
                {
                    game.CollectOffline();
                    Toast(r.StoreProfit > 0 ? $"While you were away: +{UiKit.Money(r.StoreProfit)} banked" : "Welcome back — the store kept its books", Palette.Go);
                    _cashPunch = 1;
                }
                else if (r.NoCashier && r.RivalProfit <= 0 && r.BranchCashChange <= 0 && r.Expenses.Total <= 0 && r.UnpaidExpenses <= 0)
                    ShowModal("Welcome back, Baron!", $"Hire a Cashier and your store keeps earning while you're away.\nYour store earns at 50% while you're away, for up to {s.Sandbox.OfflineCapHours} hours.", "Let's go", () => game.CollectOffline());
                else
                    ShowModal("Welcome back, Baron!",
                        $"While you were away ({FormatAway(r.Seconds)}) your store made {UiKit.Money(r.StoreProfit)} trading profit before bills" +
                        (r.RivalProfit > 0 ? $" and your Town businesses {UiKit.Money(r.RivalProfit)}" : "") +
                        (r.BranchCashChange != 0 ? $"; other stores changed the till by {UiKit.Money(r.BranchCashChange)}" : "") + "." +
                        (r.BillsPaid > 0 ? $"\nBills paid while away: {UiKit.Money(r.BillsPaid)}." : "") +
                        (r.UnpaidExpenses > 0 ? $"\nBills due on your return: {UiKit.Money(r.UnpaidExpenses)} — they pay down automatically as the till allows." : "") +
                        (r.ShelvesRanDry ? "\nThe shelves ran dry. A Stocker keeps them full while you're gone." : "") +
                        (r.NoCashier ? "\nHire a Cashier to earn from your store too." : "") +
                        "\nYour store earns at 50% while you're away, for up to " + s.Sandbox.OfflineCapHours + " hours.",
                        "Continue", () => { game.CollectOffline(); AudioDirector.Instance?.Play(Sfx.Coin); Haptics.Play(Haptics.Pattern.SuccessChord); _cashPunch = 1; });
            }
            if (_modal.gameObject.activeSelf) _modal.localScale = Vector3.Lerp(_modal.localScale, Vector3.one, dt * 14);

            // Toasts
            if (entered28 && _toastT <= 0 && _toasts.Count > 0)
            {
                var (text, color) = _toasts.Dequeue();
                _toastText.text = text; _toastBg.color = color.WithA(0.95f);
                bool lightBg = (color.r * 0.299f + color.g * 0.587f + color.b * 0.114f) > 0.54f;
                _toastText.color = lightBg ? Palette.MaroonDeep : Palette.Cream;
                var toastShadow = _toastText.GetComponent<Shadow>();
                if (toastShadow != null) toastShadow.enabled = !lightBg;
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

            UpdateVisualPass(dt);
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
