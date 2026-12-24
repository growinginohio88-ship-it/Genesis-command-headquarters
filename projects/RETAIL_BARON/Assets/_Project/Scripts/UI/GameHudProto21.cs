using System;
using RetailBaron.Core;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>
    /// Prototype 2.1 HUD: the five-button fun dock (Monopoly-GO pattern), the board
    /// main menu + loading splash, the fixture goods picker (shelf → stock flow), and
    /// the guided sandbox setup checklist. Governing lens (Mark): simple,
    /// professional, fun — five dock buttons, icons first, nothing clipped.
    /// </summary>
    public partial class GameHud
    {
        // title (2.8.1: loading lives on the title; no splash screen)
        RectTransform _menu21;
        UiButton _moreBtn21;
        Text _menuStoreName;
        // goods picker
        RectTransform _picker21, _pickerContent;
        Text _pickerTitle;
        UiButton _pickerRestock;
        Shelf _pickerShelf;
        bool _pickerFromTap;
        Shelf _lastSelected;
        // setup checklist
        RectTransform _setupCard;
        Text _setupSteps, _setupPrompt;
        string _setupShown = "";

        void BuildProto21()
        {
            RebuildDock21();
            BuildMenu21();
            BuildPicker21();
            BuildSetupCard21();
            if (store != null)
                store.ShelfTapped += OnShelfTapped21;
        }

        // ------------------------------------------------------------------ dock
        /// <summary>Five big friendly buttons replace the two-row command centre:
        /// Build · Restock · Upgrades · Expand · More. The old Prices/Town/Franchise
        /// buttons live on (hidden) so legacy fields never dangle; their functions
        /// moved into the More sheet (Town and Franchise included).</summary>
        void RebuildDock21()
        {
            foreach (var n in new[] { "Row1", "Row2" })
            {
                var oldRow = _dock.Find(n);
                if (oldRow != null) Destroy(oldRow.gameObject);
            }
            _dock.sizeDelta = new Vector2(-32, 208);
            var row = UiKit.Rect("Row21", _dock);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 1), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(-28, -24));
            UiKit.HStack(row, 14);

            _shelfBtn = DockButton21(row, "Build", "B", Palette.MaroonBright, () => { EnterLayout(); AudioDirector.Instance?.Play(Sfx.Tap); });
            _restockBtn = DockButton21(row, "Restock", "R", Palette.GoldDeep, OnRestockAll);
            _restockBtn.OnRefused = OnRestockAll;
            _upgradesBtn = DockButton21(row, "Upgrades", "U", Palette.MaroonBright, () => Toggle(SheetKind.Upgrades));
            _expandBtn = DockButton21(row, "Expand", "E", Palette.Candy, OnExpand);
            _expandBtn.OnRefused = OnExpand;
            _moreBtn21 = DockButton21(row, "More", "M", Palette.Brass, () => Toggle(SheetKind.More));

            // Legacy fields that lost their dock seats: parked invisibly (Update still
            // pokes them — e.g. Franchise visibility — and a 1x1 offscreen button is
            // the safest place for that).
            _townBtn = ParkedButton21("Town", () => Toggle(SheetKind.Town));
            _pricesBtn = ParkedButton21("Prices", () => Toggle(SheetKind.Prices));
            _franchiseBtn = ParkedButton21("Franchise", OnFranchise);
        }

        UiButton ParkedButton21(string name, Action act)
        {
            var b = UiKit.Button(name, _popups, "", Palette.Cream, () => act(), 24);
            ((RectTransform)b.transform).Anchor(new Vector2(0, 0), new Vector2(0, 0), new Vector2(0, 0), new Vector2(-200, -200), new Vector2(2, 2));
            b.gameObject.SetActive(false);
            return b;
        }

        /// <summary>One dock button: an illustrated medallion on top and a short label
        /// under it (Prototype 2.2 — the medallion art replaces the 2.1 letter disc;
        /// the letter stays as the fallback when an icon is missing). Big target
        /// (the whole button), squash-on-press comes free from UiButton.</summary>
        UiButton DockButton21(Transform parent, string label, string letter, Color face, Action act)
        {
            var b = UiKit.Button("Dock_" + label, parent, label, face, () => act(), 30);
            int iconIdx = label == "Build" ? 0 : label == "Restock" ? 1 : label == "Upgrades" ? 2 : label == "Expand" ? 3 : label == "More" ? 4 : -1;
            var icon = art != null && iconIdx >= 0 ? art.DockIcon(iconIdx) : null;
            if (icon != null)
            {
                var med = UiKit.Panel("Icon", b.Face.transform, Color.white, icon);
                med.raycastTarget = false;
                med.rectTransform.Anchor(new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -4), new Vector2(76, 76));
            }
            else
            {
                var circle = UiKit.Panel("Icon", b.Face.transform, Palette.Gold, UiKit.CircleSprite);
                circle.raycastTarget = false;
                circle.rectTransform.Anchor(new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -8), new Vector2(62, 62));
                var lt = UiKit.Label("Letter", circle.transform, letter, 34, Palette.MaroonDeep, true, TextAnchor.MiddleCenter);
                lt.rectTransform.Stretch();
            }
            // Title drops to the lower half so the icon owns the top.
            b.Title.rectTransform.anchorMin = new Vector2(0, 0);
            b.Title.rectTransform.anchorMax = new Vector2(1, 0.42f);
            b.Title.rectTransform.offsetMin = Vector2.zero;
            b.Title.rectTransform.offsetMax = Vector2.zero;
            return b;
        }

        // ------------------------------------------------------------------ More sheet
        void MoreCards()
        {
            var s = game.Sim;
            MoreRow21("Town — rival stores & buyouts", "Visit the high street", () => Toggle(SheetKind.Town));
            MoreRow21("Prices — per-department pricing", "Fair prices feed Reputation", () => Toggle(SheetKind.Prices));
            MoreRow21("Promote — advertising campaigns", "Posters, radio, a marquee…", () => Toggle(SheetKind.Promote));
            MoreRow21("Goals — every mission", "The road to the Heart of the Empire", () => Toggle(SheetKind.Goals));
            MoreRow21("Decorations", "Beauty is footfall", () => Toggle(SheetKind.Decor));
            MoreRow21("Finances — bills, suppliers & warehouse", "One ledger for the whole company", () => Toggle(SheetKind.Finances));
            MoreRow21("Your Company — stores & branches", "One empire, one till", () => Toggle(SheetKind.Company));
            if (s.CanFranchise)
                MoreRow21("Open a Franchise!", "A new store, grander prices", OnFranchise);
            MoreRow21("Help — replay the starter tour", "Place, pick, fill, open — the fun way", () => { Toggle(SheetKind.None); StartTutorial27(); });
            MoreRow21("Save", "Keep this store safe right now", () => { game.Save(); Toast("Saved!", Palette.Go); });
            // 2.8.1: Settings lives in the top bar only — no duplicate row here.
            MoreRow21("Sandbox — your store, your rules", "Sign, colours, music, helpers, daily objectives", () => Toggle(SheetKind.Sandbox));
            MoreRow21("What's New in 2.8.2", "Expansion, parking, lights, polish", () => { Toggle(SheetKind.None); ShowWhatsNew(); });
        }

        void MoreRow21(string title, string sub, Action act)
        {
            var card = Card(150);
            var t = UiKit.Label("T", card, title, 38, Palette.InkNavy, true);
            t.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(32, -14), new Vector2(-380, 56));
            var d = UiKit.Label("D", card, sub, 28, Palette.InkNavySoft);
            d.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(32, -72), new Vector2(-380, 44));
            var b = UiKit.Button("Go", card, "Open", Palette.GoldDeep, () => act(), 32);
            ((RectTransform)b.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(220, 96));
        }

        // ------------------------------------------------------------------ title (2.8.1)
        // ONE screen from first frame to gameplay: Mark's framed icon art on
        // burgundy, honest boot progress in the PLAY slot while loading, then
        // the single gold PLAY/CONTINUE button in that same slot. The old flow
        // stacked three prompts (Unity splash -> cream loading scene -> START
        // over a translucent scrim with the whole HUD bleeding through and a
        // duplicate S/G/P dock row) — that is what Mark playtested. The HUD
        // itself stays inactive while the title is up (UpdateProto21 syncs
        // it), so nothing can bleed, and GameLoop.TitleGate holds the sim.
        UiButton _playBtn21;
        Image _loadFill27;
        Image _titleHalo28;
        RectTransform _titleArtRt28;
        float _loadShown28;
        RectTransform _loadSlot28;
        Text _loadLabel28;
        bool _titleReady28;

        void BuildMenu21()
        {
            _menu21 = UiKit.Rect("Menu21", _canvas.transform).Stretch();
            // Rich procedural Baron Deco crimson-to-burgundy vignette + golden sunburst rays
            var bg = _menu21.gameObject.AddComponent<Image>();
            bg.sprite = UiKit.SunburstBackdropSprite;
            bg.type = Image.Type.Simple;
            bg.color = Color.white;

            // Ornate double Art Deco gold pinstripe border + stepped corner brackets
            var frameOuter = UiKit.Panel("GoldFrameOuter", _menu21, Palette.Brass.WithA(0.85f));
            frameOuter.raycastTarget = false;
            frameOuter.rectTransform.Stretch(24, 24, 24, 24);
            var frameCutout = UiKit.Panel("FrameCutout", _menu21, Color.white, UiKit.SunburstBackdropSprite);
            frameCutout.type = Image.Type.Simple;
            frameCutout.raycastTarget = false;
            frameCutout.rectTransform.Stretch(29, 29, 29, 29);
            var frameInner = UiKit.Panel("GoldFrameInner", _menu21, Palette.Gold.WithA(0.55f));
            frameInner.raycastTarget = false;
            frameInner.rectTransform.Stretch(42, 42, 42, 42);
            var frameInnerCut = UiKit.Panel("FrameInnerCut", _menu21, Color.white, UiKit.SunburstBackdropSprite);
            frameInnerCut.type = Image.Type.Simple;
            frameInnerCut.raycastTarget = false;
            frameInnerCut.rectTransform.Stretch(45, 45, 45, 45);

            // Corner Art Deco diamond medallions
            foreach (var (ax, ay, ox, oy) in new[] { (0f, 1f, 44f, -44f), (1f, 1f, -44f, -44f), (0f, 0f, 44f, 44f), (1f, 0f, -44f, 44f) })
            {
                var d = UiKit.Panel("CornerGem", _menu21, Palette.Gold);
                d.raycastTarget = false;
                d.rectTransform.Anchor(new Vector2(ax, ay), new Vector2(ax, ay), new Vector2(0.5f, 0.5f), new Vector2(ox, oy), new Vector2(22, 22));
                d.rectTransform.localRotation = Quaternion.Euler(0, 0, 45);
            }

            // Soft golden radial halo gently pulsing behind the Retail Baron emblem
            _titleHalo28 = UiKit.Panel("TitleHalo", _menu21, new Color(1f, 0.85f, 0.42f, 0.48f), UiKit.RadialGlowSprite);
            _titleHalo28.type = Image.Type.Simple;
            _titleHalo28.raycastTarget = false;
            _titleHalo28.rectTransform.Anchor(new Vector2(0.5f, 0.67f), new Vector2(0.5f, 0.67f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(980, 980));

            // The title art IS the framed icon (it carries the RETAIL BARON
            // lettering) — no duplicate type over it. Type-only fallback keeps
            // the composition if the Resources asset ever goes missing.
            var icon = UiKit.BrandIcon;
            if (icon != null)
            {
                var art28 = UiKit.Panel("TitleArt", _menu21, Color.white, icon);
                art28.type = Image.Type.Simple;
                art28.preserveAspect = true;
                art28.raycastTarget = false;
                _titleArtRt28 = art28.rectTransform;
                _titleArtRt28.Anchor(new Vector2(0.5f, 0.67f), new Vector2(0.5f, 0.67f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(780, 780));
                UiKit.Shadow(art28, 14, 0.55f);
            }
            else
            {
                var title = UiKit.Label("Title", _menu21, "RETAIL\nBARON", 150, Palette.Gold, true, TextAnchor.MiddleCenter);
                title.rectTransform.Anchor(new Vector2(0.5f, 0.67f), new Vector2(0.5f, 0.67f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(920, 420));
            }

            // Decorative gold flourish rule flanking the tagline
            var rule = UiKit.Panel("TagRule", _menu21, Palette.Gold.WithA(0.65f));
            rule.raycastTarget = false;
            rule.rectTransform.Anchor(new Vector2(0.5f, 0.42f), new Vector2(0.5f, 0.42f), new Vector2(0.5f, 0.5f), new Vector2(0, 38), new Vector2(360, 4));

            // Store name (when the player has set one) or the tagline, under the art.
            _menuStoreName = UiKit.Label("Tagline", _menu21, "Your Retail Empire", 48, Palette.Cream, true, TextAnchor.MiddleCenter);
            _menuStoreName.rectTransform.Anchor(new Vector2(0.5f, 0.39f), new Vector2(0.5f, 0.39f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(920, 72));
            UiKit.Shadow(_menuStoreName, 3f, 0.55f);

            // Loading slot == PLAY slot: progress while booting, then PLAY.
            _loadSlot28 = UiKit.Rect("LoadSlot", _menu21);
            _loadSlot28.Anchor(new Vector2(0.5f, 0.21f), new Vector2(0.5f, 0.21f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(680, 152));
            _loadFill27 = UiKit.Bar("LoadBar", _loadSlot28, Palette.BurgundyDeep, Palette.Gold, out var barRt);
            barRt.Anchor(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0, 26), new Vector2(680, 42));
            _loadLabel28 = UiKit.Label("LoadLabel", _loadSlot28, "Waking the Baron…", 34, Palette.Cream, false, TextAnchor.MiddleCenter);
            _loadLabel28.rectTransform.Anchor(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0, -42), new Vector2(920, 52));

            bool returning = game != null && game.Sim != null && (game.Sim.StoreOpen || game.Sim.Served > 0);
            _playBtn21 = UiKit.Button("Play", _menu21, returning ? "\u25B6  CONTINUE" : "\u25B6  PLAY", Palette.GoldDeep, OnMenuPlay21, 64);
            ((RectTransform)_playBtn21.transform).Anchor(new Vector2(0.5f, 0.21f), new Vector2(0.5f, 0.21f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(680, 154));
            UiKit.Shadow(_playBtn21.Lip, 10, 0.52f);
            _playBtn21.Highlight = true;
            _playBtn21.gameObject.SetActive(false); // appears when boot is honestly done

            // New Game only makes sense beside a Continue; a fresh store has
            // nothing to delete. Same confirm modal as before.
            if (returning)
            {
                var fresh = UiKit.Button("NewGame", _menu21, "New game", Palette.BurgundyBright, () =>
                {
                    ShowModal("Start over?", "This deletes your store, upgrades and Town businesses. It can't be undone.", "Delete and restart",
                        () => { game.ResetGame(); HideMenu21(); }, "Keep my store");
                }, 30);
                ((RectTransform)fresh.transform).Anchor(Vector2.zero, Vector2.zero, Vector2.zero, new Vector2(72, 72), new Vector2(280, 84));
            }

            var ver = UiKit.Label("Ver", _menu21, "v" + Application.version, 26, Palette.Cream.WithA(0.58f), false, TextAnchor.MiddleRight);
            ver.rectTransform.Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-68, 66), new Vector2(280, 44));
            RefreshMenu21();
        }

        void RefreshMenu21()
        {
            if (_menuStoreName == null) return;
            var s = game != null ? game.Sim : null;
            _menuStoreName.text = s != null && !string.IsNullOrEmpty(s.StoreName)
                ? s.StoreName + " · Your Retail Empire" : "Your Retail Empire";
        }

        /// <summary>The single title exit: title down, HUD up, sim ungated,
        /// title music handed over. Every entry path takes this door.</summary>
        void HideMenu21()
        {
            if (_menu21 != null) _menu21.gameObject.SetActive(false);
            if (_startCard != null) _startCard.gameObject.SetActive(false);
            _startCardDismissed = true;
            if (_safe != null) _safe.gameObject.SetActive(true);
            if (_popups != null) _popups.gameObject.SetActive(true);
            if (game != null) game.TitleGate = false;
            AudioDirector.Instance?.SetTitle(false);
        }

        void OnMenuPlay21()
        {
            HideMenu21();
            AudioDirector.Instance?.Play(Sfx.Door);
            RefreshMenu21();
        }

        // ------------------------------------------------------------------ goods picker
        void BuildPicker21()
        {
            var panel = UiKit.SkinnedPanel("GoodsPicker", _safe);
            _picker21 = panel.rectTransform;
            _picker21.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 236), new Vector2(-32, 400));
            _pickerTitle = UiKit.Label("Title", _picker21, "Choose goods", 36, Palette.Gold, true);
            _pickerTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -16), new Vector2(-560, 54));
            // 2.7 (#20): the shelf sheet's own Restock button — visible whenever the
            // shelf has goods assigned, in Build mode AND the open store, so the
            // restock the setup demands is always performable right here.
            _pickerRestock = UiKit.Button("PickerRestock", _picker21, "Restock", Palette.Go, () =>
            {
                if (_pickerShelf != null) RestockShelfWithFeedback27(_pickerShelf);
            }, 30);
            ((RectTransform)_pickerRestock.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-116, -14), new Vector2(300, 84));
            _pickerRestock.OnRefused = () =>
            {
                Toast(_pickerShelf == null ? "Pick a shelf first"
                    : HudLayout27.RestockReason(game.Sim, _pickerShelf) ?? "That shelf can't be restocked", new Color(1f, 0.62f, 0.55f), true);
                Feedback(false, false);
            };
            var close = UiKit.Button("Close", _picker21, "\u2715", Palette.Candy, ClosePicker21, 34);
            ((RectTransform)close.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-16, -14), new Vector2(84, 84));

            var view = UiKit.Rect("PickView", _picker21);
            view.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -108), new Vector2(-36, 268));
            view.gameObject.AddComponent<RectMask2D>();
            var vimg = view.gameObject.AddComponent<Image>();
            vimg.color = new Color(0, 0, 0, 0.10f);
            _pickerContent = UiKit.Rect("PickContent", view);
            _pickerContent.Anchor(new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0, 0.5f), Vector2.zero, new Vector2(10, 264));
            var h = UiKit.HStack(_pickerContent, 14, 6, TextAnchor.MiddleLeft);
            h.childForceExpandWidth = false; h.childForceExpandHeight = false;
            var fit = _pickerContent.gameObject.AddComponent<ContentSizeFitter>();
            fit.horizontalFit = ContentSizeFitter.FitMode.PreferredSize;
            var scroll = view.gameObject.AddComponent<ScrollRect>();
            scroll.content = _pickerContent; scroll.viewport = view;
            scroll.horizontal = true; scroll.vertical = false;
            scroll.movementType = ScrollRect.MovementType.Elastic;
            _picker21.gameObject.SetActive(false);
        }

        void OpenPicker21(Shelf shelf, bool fromTap)
        {
            if (shelf == null) return;
            _pickerShelf = shelf;
            _pickerFromTap = fromTap;
            RefreshPicker21();
            _picker21.gameObject.SetActive(true);
            // In Build mode the picker rides above the tray; in the open store it
            // rides above the dock.
            float y = store != null && store.LayoutMode ? 560f : 236f;
            _picker21.anchoredPosition = new Vector2(0, y);
        }

        void ClosePicker21()
        {
            _pickerShelf = null;
            if (_picker21 != null) _picker21.gameObject.SetActive(false);
        }

        void RefreshPicker21()
        {
            var s = game.Sim;
            var shelf = _pickerShelf;
            if (s == null || shelf == null) return;
            _pickerTitle.text = "Choose goods — " + StoreSimulation.FixtureLabel(shelf.Fixture)
                + (shelf.Product != null ? "  (now: " + shelf.Product.name + ")" : "");
            // The header Restock button mirrors this shelf's restock state.
            if (_pickerRestock != null)
            {
                bool assigned = shelf.Product != null;
                _pickerRestock.gameObject.SetActive(assigned);
                if (assigned)
                {
                    _pickerRestock.SetText($"Restock · {shelf.Stock}/{shelf.MaxStock}");
                    _pickerRestock.interactable = HudLayout27.CanRestock(s, shelf);
                    _pickerRestock.Highlight = _pickerRestock.interactable && shelf.Stock == 0;
                }
            }
            foreach (Transform c in _pickerContent) Destroy(c.gameObject);
            for (int i = 0; i < s.E.products.Count; i++)
            {
                int idx = i;
                var p = s.E.products[idx];
                int dept = s.DeptIndexOfProduct(p);
                bool locked = dept >= 0 && dept < s.E.departments.Count && s.E.departments[dept].tier > s.Tier;
                bool fits = StoreSimulation.ProductFits(p, shelf.Fixture);
                bool current = shelf.ProductIdx == idx;
                string line1, line2; bool ok;
                // 2.7 (#20): the assigned product's card IS a Restock action — in
                // 2.6 it was a dead "Stocked" card, which is exactly where the
                // first-time restock dead-ended in Build mode.
                if (current) { line1 = $"STOCKED HERE · {shelf.Stock}/{shelf.MaxStock}"; line2 = "Tap Restock to fill it"; ok = true; }
                else if (locked) { line1 = "Locked"; line2 = "Tier " + s.E.departments[dept].tier + " department"; ok = false; }
                else if (!fits) { line1 = "Won't fit"; line2 = "Needs " + NeededFixture21(p); ok = false; }
                // RB-2.7 (#12, sim change): swapping goods on a stocked shelf is
                // allowed now — the old stock returns to the warehouse, nothing lost.
                else if (shelf.Stock > 0) { line1 = "Swap goods"; line2 = "Old stock goes back to the warehouse"; ok = true; }
                else { line1 = "Cost " + UiKit.Money(p.unitCost) + " · sells " + UiKit.Money(s.PriceOf(p)); line2 = "Tap to stock this"; ok = true; }
                // RB-2.8 (#14 #19): the price-sticker cycle lives on the card —
                // none -> -10% -> -25% -> -50% -> none; the till price follows.
                int promo = s.Sandbox.PromoFor(p.id);
                string stickerText = null; Action onSticker = null;
                if (!locked && fits)
                {
                    stickerText = promo > 0 ? $"Sticker -{promo}%" : "Add sticker";
                    onSticker = () =>
                    {
                        int next = promo == 0 ? 10 : promo == 10 ? 25 : promo == 25 ? 50 : 0;
                        s.Sandbox.SetPromo(p.id, next);
                        Toast(next == 0 ? p.name + " sticker removed" : p.name + $" now -{next}% at the till", Palette.GoldDeep);
                        AudioDirector.Instance?.Play(Sfx.Tap);
                        RefreshPicker21();
                    };
                }
                PickerCard21(p, line1, line2, ok, current, stickerText, onSticker, () =>
                {
                    if (current)
                    {
                        // The stocked-here card restocks (2.7 #20) — never a dead tap.
                        RestockShelfWithFeedback27(shelf);
                        RefreshPicker21();
                        return;
                    }
                    if (s.AssignProduct(shelf, idx, out var why))
                    {
                        AudioDirector.Instance?.Play(Sfx.Purchase);
                        Toast(shelf.Product.name + " — restock to fill it", Palette.GoldDeep);
                        RefreshPicker21();
                        _traySeenKey = ""; // tray cards rename themselves
                    }
                    else
                    {
                        Toast(why ?? "Can't stock that here", new Color(1f, 0.62f, 0.55f), true);
                        Feedback(false);
                    }
                });
            }
        }

        string NeededFixture21(ProductDef p)
        {
            var names = new System.Collections.Generic.List<string>();
            foreach (FixtureKind k in Enum.GetValues(typeof(FixtureKind)))
            {
                if (k == FixtureKind.None) continue;
                if ((p.fixtures & k) != 0) names.Add(StoreSimulation.FixtureLabel(k));
            }
            return names.Count == 0 ? "another fixture" : string.Join(" or ", names);
        }

        void PickerCard21(ProductDef p, string line1, string line2, bool ok, bool current, string stickerText, Action onSticker, Action onPick)
        {
            var card = UiKit.Panel("Card", _pickerContent, UiKit.SkinCard != null ? Color.white : Palette.Cream, UiKit.SkinCard);
            if (UiKit.SkinCard != null) card.type = Image.Type.Sliced;
            card.raycastTarget = false;
            card.rectTransform.Size(210, stickerText != null ? 300 : 252);
            var stripe = UiKit.Panel("Stripe", card.transform, current ? Palette.Gold : ok ? Palette.Maroon : Palette.Disabled);
            stripe.raycastTarget = false;
            stripe.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), Vector2.zero, new Vector2(0, 18));
            // Prototype 2.2: the product's illustrated thumbnail replaces the colour
            // dot (the dot stays as fallback). The name shifts right to make room.
            var icon = art != null ? art.ProductIcon(p.id) : null;
            if (icon != null)
            {
                var th = UiKit.Panel("Thumb", card.transform, Color.white, icon);
                th.raycastTarget = false;
                th.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(10, -26), new Vector2(84, 84));
            }
            else
            {
                var dot = UiKit.Panel("Dot", card.transform, Palette.Hex(p.colorHex), UiKit.CircleSprite);
                dot.raycastTarget = false;
                dot.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(14, -30), new Vector2(56, 56));
            }
            var nm = UiKit.Label("Name", card.transform, p.name, 27, Palette.InkNavy, true);
            nm.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(icon != null ? 102 : 80, -32), new Vector2(-88, 58));
            nm.resizeTextForBestFit = true; nm.resizeTextMinSize = 18; nm.resizeTextMaxSize = 27; nm.horizontalOverflow = HorizontalWrapMode.Overflow;
            var l1 = UiKit.Label("L1", card.transform, line1, 24, Palette.InkNavySoft);
            l1.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(20, -90), new Vector2(-28, 38));
            l1.resizeTextForBestFit = true; l1.resizeTextMinSize = 16; l1.resizeTextMaxSize = 24; l1.horizontalOverflow = HorizontalWrapMode.Overflow;
            var l2 = UiKit.Label("L2", card.transform, line2, 23, Palette.GoldDeep, true);
            l2.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(20, -124), new Vector2(-28, 38));
            l2.resizeTextForBestFit = true; l2.resizeTextMinSize = 16; l2.resizeTextMaxSize = 23; l2.horizontalOverflow = HorizontalWrapMode.Overflow;
            var btn = UiKit.Button("Pick", card.transform, current ? "Restock" : "Stock it", ok ? Palette.GoldDeep : Palette.Disabled, () => onPick(), 26);
            ((RectTransform)btn.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, stickerText != null ? 56 : 8), new Vector2(-20, 50));
            if (!ok) btn.OnRefused = () => onPick();
            if (stickerText != null)
            {
                var st = UiKit.Button("Sticker", card.transform, stickerText, Palette.Candy, () => onSticker(), 24);
                ((RectTransform)st.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 8), new Vector2(-20, 44));
            }
        }

        void OnShelfTapped21(Shelf shelf, int units)
        {
            if (shelf == null) return;
            // Tapping an empty fixture in the open store opens its goods picker
            // instead of the (useless) restock ding.
            if (shelf.Product == null && shelf.Placed)
            {
                OpenPicker21(shelf, true);
                return;
            }
            // 2.7 (#20, secondary root cause): an assigned shelf's tap NEVER fails
            // silently any more. Stock added → say so. Nothing added → say why, and
            // open the shelf's picker, whose Restock button carries the same fix.
            if (shelf.Product != null && shelf.Placed)
            {
                if (units > 0)
                {
                    Toast($"+{units} {shelf.Product.name} — shelf stocked!", Palette.Go);
                }
                else
                {
                    Toast(HudLayout27.RestockReason(game.Sim, shelf) ?? "Couldn't restock that shelf", new Color(1f, 0.62f, 0.55f), true);
                    OpenPicker21(shelf, true);
                }
            }
        }

        // ------------------------------------------------------------------ setup checklist
        // RB-2.8.1: the checklist renders the sim's OpeningFlow — the
        // PromptFor sentence verbatim over a step strip derived from
        // StepFor. No UI-side step state and no hardcoded sequence: buy
        // out of order and the strip simply checks that step off. Cream
        // card, candy title, ink text (Mark's brightened palette; the old
        // near-black pill was a dark slab over the blank floor).
        void BuildSetupCard21()
        {
            var panel = UiKit.Panel("SetupCard", _safe, Palette.Cream.WithA(0.96f), UiKit.PillSprite);
            _setupCard = panel.rectTransform;
            _setupCard.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -384), new Vector2(-48, 176));
            UiKit.Shadow(panel);
            var title = UiKit.Label("Title", _setupCard, "SET UP YOUR STORE", 30, Palette.Candy, true, TextAnchor.UpperCenter);
            title.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -8), new Vector2(-40, 44));
            _setupPrompt = UiKit.Label("Prompt", _setupCard, "", 28, Palette.InkNavy, false, TextAnchor.UpperCenter);
            _setupPrompt.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -50), new Vector2(-56, 68));
            _setupSteps = UiKit.Label("Steps", _setupCard, "", 24, Palette.InkNavySoft, true, TextAnchor.UpperCenter);
            _setupSteps.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -122), new Vector2(-40, 44));
            _setupSteps.resizeTextForBestFit = true; _setupSteps.resizeTextMinSize = 17; _setupSteps.resizeTextMaxSize = 24;
            _setupSteps.horizontalOverflow = HorizontalWrapMode.Overflow;
            _setupCard.gameObject.SetActive(false);
        }

        // Short strip labels in OpeningStep order (Done excluded). The
        // order itself is the sim's — this only names its steps.
        static readonly string[] OpeningStepLabels21 =
            { "Register", "Place it", "Shelf", "Goods", "Order", "Carry", "Open" };

        string OpeningStrip21(OpeningStep current)
        {
            string done = "#" + ColorUtility.ToHtmlStringRGB(Palette.Go);
            string now = "#" + ColorUtility.ToHtmlStringRGB(Palette.Candy);
            string todo = "#" + ColorUtility.ToHtmlStringRGB(Palette.Muted);
            var sb = new System.Text.StringBuilder();
            for (int i = 0; i < OpeningStepLabels21.Length; i++)
            {
                if (i > 0) sb.Append("   ");
                var step = (OpeningStep)i;
                if (step < current) sb.Append($"<color={done}>\u2713 {OpeningStepLabels21[i]}</color>");
                else if (step == current) sb.Append($"<color={now}><b>\u25cf {OpeningStepLabels21[i]}</b></color>");
                else sb.Append($"<color={todo}>\u25cb {OpeningStepLabels21[i]}</color>");
            }
            return sb.ToString();
        }

        // ------------------------------------------------------------------ per-frame
        void UpdateProto21(float dt)
        {
            var s = game.Sim;
            if (s == null) return;

            // 2.8.1 title state machine: Loading -> Ready -> Entered, one
            // screen. While the title is up the HUD roots stay inactive (zero
            // bleed, whatever path hid/showed the title) and the sim is gated.
            bool titleUp = _menu21 != null && _menu21.gameObject.activeSelf;
            if (_safe != null && _safe.gameObject.activeSelf == titleUp) _safe.gameObject.SetActive(!titleUp);
            if (_popups != null && _popups.gameObject.activeSelf == titleUp) _popups.gameObject.SetActive(!titleUp);
            if (game != null && game.TitleGate != titleUp) game.TitleGate = titleUp;
            if (titleUp && !_titleReady28)
            {
                // Honest progress: the bar eases toward the real boot fraction
                // and can never pass it; PLAY replaces it in the same slot the
                // moment boot is done — no second screen, no re-prompt.
                _loadShown28 = HudLayout27.LoadDisplay(_loadShown28, RetailBaron.Core.BootProgress.Fraction, dt);
                if (_loadFill27 != null) _loadFill27.fillAmount = _loadShown28;
                if (_loadLabel28 != null)
                    _loadLabel28.text = RetailBaron.Core.BootProgress.Label + "  " + Mathf.RoundToInt(_loadShown28 * 100f) + "%";
                if (HudLayout27.TitleReady(RetailBaron.Core.BootProgress.Done, _loadShown28))
                {
                    _titleReady28 = true;
                    if (_loadSlot28 != null) _loadSlot28.gameObject.SetActive(false);
                    if (_playBtn21 != null) _playBtn21.gameObject.SetActive(true);
                }
            }
            // PLAY breathes gently and the title emblem & halo shimmer subtly.
            if (titleUp)
            {
                float t = Time.unscaledTime;
                if (_playBtn21 != null && _playBtn21.gameObject.activeSelf)
                    _playBtn21.transform.localScale = Vector3.one * (1f + 0.022f * Mathf.Sin(t * 2.4f));
                if (_titleHalo28 != null)
                {
                    float pulse = 0.42f + 0.14f * Mathf.Sin(t * 1.6f);
                    _titleHalo28.color = new Color(1f, 0.85f, 0.42f, pulse);
                    _titleHalo28.rectTransform.localScale = Vector3.one * (1f + 0.03f * Mathf.Sin(t * 1.6f));
                }
                if (_titleArtRt28 != null)
                    _titleArtRt28.anchoredPosition = new Vector2(0f, 6f * Mathf.Sin(t * 1.4f));
            }

            // Goods picker follows the layout selection.
            if (store != null)
            {
                var sel = store.LayoutMode ? store.SelectedShelf : null;
                if (sel != _lastSelected)
                {
                    _lastSelected = sel;
                    if (sel != null && store.LayoutMode) OpenPicker21(sel, false);
                    else if (!_pickerFromTap) ClosePicker21();
                }
                if (_picker21 != null && _picker21.gameObject.activeSelf)
                {
                    if (_pickerShelf == null || !s.Shelves.Contains(_pickerShelf)) ClosePicker21();
                    else
                    {
                        float y = store.LayoutMode ? 604f : 236f;
                        if (Mathf.Abs(_picker21.anchoredPosition.y - y) > 1f) _picker21.anchoredPosition = new Vector2(0, y);
                    }
                }
            }

            // Setup checklist: only while the first opening is still ahead. RB-U07: it
            // stays visible in Build/Layout mode too — that is where the player is
            // actually doing the steps it lists (deep-scan A5).
            bool showSetup = !s.SetupDone && _startCardDismissed
                && _open == SheetKind.None && (_menu21 == null || !_menu21.gameObject.activeSelf);
            if (_setupCard != null && _setupCard.gameObject.activeSelf != showSetup)
                _setupCard.gameObject.SetActive(showSetup);
            if (showSetup)
            {
                // RB-2.8.1: one teacher, state-derived. PromptFor is the
                // plain sentence for the current step (at OpenStore it IS
                // OpenBlockReason, so a blocked opening speaks here too);
                // the strip checks off everything StepFor says is behind.
                var step = OpeningFlow.StepFor(s);
                string prompt = OpeningFlow.PromptFor(s);
                string text = (int)step + "|" + prompt;
                if (text != _setupShown)
                {
                    _setupShown = text;
                    _setupPrompt.text = prompt;
                    _setupSteps.text = OpeningStrip21(step);
                }
            }
        }
    }
}
