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
    /// Visual Pass HUD (2026-12-17): the imperial skin wiring, the Baron start card, the
    /// What's New card, the Layout-mode bar (tray chips, validity reason, actions), the Decor
    /// sheet, the rank-up celebration modal, and the Rep star dots. Lives beside GameHud as a
    /// partial so the revamp HUD stays untouched except for hooks.
    /// </summary>
    public partial class GameHud
    {
        JuiceDirector _juice;
        // start card
        RectTransform _startCard;
        Text _enterLabel;
        bool _startCardDismissed;
        // what's new
        bool _whatsNewChecked;
        // build tray (Baron Engine — BuildTray)
        RectTransform _layoutBar, _trayContent;
        Text _layReason, _layTitle;
        UiButton _layRotate, _layTray, _layDone, _layPlace, _layCancel, _layRestock, _layQuick;
        readonly UiButton[] _tabBtns = new UiButton[7]; // RB-2.8 (#13) rail + Phase 4 Lights
        int _trayTab; // 0 Shelves, 1 Decor, 2 Fixtures
        int _layoutSeenVersion = -1;
        string _traySeenKey = "";
        RectTransform _shakeCard; float _shakeT, _shakeHomeX, _traySlide;
        // rep dots
        readonly Image[] _repDots = new Image[5];

        void BuildVisualPass()
        {
            // Skin: hand the generated imperial textures to UiKit for every panel built after this.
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
            _juice = FindFirstObjectByType<JuiceDirector>();
            if (store != null)
            {
                store.LayoutMessage += msg => { Toast(msg, new Color(1f, 0.62f, 0.55f), true); AudioDirector.Instance?.Play(Sfx.Error); };
                store.PlacementConfirmed += pos =>
                {
                    _juice?.BurstAt(pos + Vector3.up * 0.5f, new Color(0.95f, 0.8f, 0.3f), 12);
                    AudioDirector.Instance?.Play(Sfx.Purchase);
                };
                // RB-2.8.2: tapping a gold expansion pad opens Build on the
                // Walls & Floor tab, preview already outlined in the world.
                store.SectionPadTapped += id =>
                {
                    _trayTab = 6; _traySeenKey = "";
                    if (!store.LayoutMode) EnterLayout();
                    _trayTab = 6; _traySeenKey = "";
                    var def = ExpansionSections.Def(id);
                    Toast(def.name + " — " + game.Sim.SectionPreview(id).unlocks, Palette.GoldDeep);
                    AudioDirector.Instance?.Play(Sfx.Tap);
                };
            }

            // Rep star dots: neatly tucked at the bottom-right inside the Rep pill, clear of the bar and face dot.
            var repPill = _safe.Find("Rep");
            if (repPill != null)
                for (int i = 0; i < _repDots.Length; i++)
                {
                    var dot = UiKit.Panel("RepDot" + i, repPill, Palette.Disabled, UiKit.CircleSprite);
                    dot.raycastTarget = false;
                    dot.rectTransform.Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-18 - (4 - i) * 20, 4), new Vector2(12, 12));
                    _repDots[i] = dot;
                }

            // Camera reset + Front view: sleek, compact right-edge pills tucked out of the store floor.
            var viewBtn = UiKit.Button("ResetView", _safe, "Reset", Palette.BurgundyDeep, () =>
            {
                if (store != null) store.ResetCameraView();
                AudioDirector.Instance?.Play(Sfx.Tap);
            }, 24);
            ((RectTransform)viewBtn.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-18, -536), new Vector2(142, 60));

            var frontBtn = UiKit.Button("FrontView", _safe, "Front", Palette.BurgundyBright, () =>
            {
                if (store != null) store.ToggleExteriorView();
                AudioDirector.Instance?.Play(Sfx.Tap);
            }, 24);
            ((RectTransform)frontBtn.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-18, -468), new Vector2(142, 60));

            // Dock additions: Build + Promote join row 2 (Decor lives in the Build tray now).
            var row2 = _dock.Find("Row2");
            if (row2 != null)
            {
                UiKit.Button("Build", row2, "Build", Palette.MaroonBright, EnterLayout, 30);
                UiKit.Button("Promote", row2, "Promote", Palette.Candy, () => Toggle(SheetKind.Promote), 30);
            }
            HookQuips();

            BuildStartCard();
            BuildLayoutBar(); // includes the RB-2.8 (#13) category rail tabs + floor-tile card
            BuildProto21();
            BuildRevamp27(); // 2.7: lanes, kid bar, loading, title, tour — last, over the 2.1 base
        }

        // ------------------------------------------------------------------ start card (retired 2.8.1)
        // The TAP-TO-ENTER card was a third prompt between splash and title.
        // It is not built any more; the fields stay so the title-exit and
        // tutorial gates that read them keep their meaning ("dismissed" =
        // the player is past the title). BuildMenu21 is the one title screen.
        void BuildStartCard()
        {
            _startCard = null;
            _enterLabel = null;
            _startCardDismissed = true;
        }

        // ------------------------------------------------------------------ what's new
        void ShowWhatsNew()
        {
            PlayerPrefs.SetInt("rb_whatsnew_28", 1);
            ShowModal("What's New in 2.8.2",
                "BUILDABLE LIGHTING: Build → Lights hangs pendants, Crown sconces and a Grand Chandelier over your floor, and crowns the sidewalk lamp posts in gold. A brighter store earns Reputation and footfall — an unlit store plays exactly as before.\n" +
                "A GRANDER STREET: choose expansion parcels, upgrade parking and your sign, clean up visual messes (or hire a janitor), and watch real 3D cars park nose-in — parking and reputation decide how many customers come.\n" +
                "YOUR STORE, YOUR RULES: MORE → Sandbox sets your sign, colours, music, day length, helper rules and more — every choice changes something you can see. Daily objectives pay a bonus every day.\n" +
                "A BIGGER CATALOGUE: 161 products in 16 departments — Toys, Pets, Baby, Health, Sports, Home & Kitchen, Books and a Luxury Boutique join the classic line.\n" +
                "BUILD, REBUILT: a category rail (Shelves · Cold · Tables · Checkout · Decor · Walls & Floor), buy floor tiles to grow the shop, and long-press any placed fixture for Move · Turn · Sell.\n" +
                "CARRY MORE: the Hand Truck and Trolley let the Baron haul two and three boxes at once, and a hired Helper with the Helper Glove restocks the shelf you tap, fast.\n" +
                "A LIVING TITLE: the title screen is your real store now, and the loading bar tracks the real loading. The starter tour has a ghost Baron showing you the ropes — watch for his lightbulb.",
                "Splendid", null);
        }

        // ------------------------------------------------------------------ rank up
        void RankUp(int tier, int bonusCash, string freeDecorId)
        {
            var s = game.Sim;
            if (s == null) return;
            SetBaronMood(art != null && art.baronTipping != null ? art.baronTipping : (art != null ? art.baronDelighted : null), 3.5f);
            AudioDirector.Instance?.Play(Sfx.TierUp);
            Quip(QuipEvent.RankUp);
            _juice?.CelebrateAtBaron(42);
            string decorLine = "";
            if (!string.IsNullOrEmpty(freeDecorId))
            {
                var d = s.DecorDefOf(freeDecorId);
                if (d != null) decorLine = $"\nGift: a {d.name} is in your tray — place it from Build.";
            }
            // RB-U05: rank celebrations reveal the collections this rank makes finishable.
            string collectionLine = "";
            for (int i = 0; i < s.DecorCollectionCount; i++)
                if (s.DecorCollectionRank(i) == tier && !s.DecorCollectionComplete(i))
                    collectionLine += $"\nNew collection to finish: {s.DecorCollectionName(i)} — still to place: {string.Join(", ", s.DecorCollectionMissing(i))}. Complete sets grow your Reputation faster.";
            // RB-U06: the expansion previews advertise the progression perks (GPT G04) —
            // cross-shopping at Rank 3, the megastore step at Rank 5.
            string perkLine = tier switch
            {
                3 => "\nCross-shopping begins: stock 3 or more departments and shoppers add more to their baskets — +5% per extra department, up to +20%.",
                5 => "\nThe megastore step: room for 16 fixtures, baskets of 4 items in a store stocking 4+ departments, and the Superstore name for a full-line store that stocks every department. Superstore branches can open now, too.",
                // RB-W5: the Rank 6–8 previews — every new rank opens something concrete.
                6 => "\nA fifth branch slot opens, and the floor extension begins: room for 20 fixtures.",
                7 => "\nThe floor extension completes: room for 24 fixtures. A full-line store with 20 or more fixtures placed earns the Superstore+ name on its company card.",
                8 => "\nThe Empire rank: a third security guard may join the team, warehouse deliveries speed up once more, and your company carries the Empire title.",
                _ => "",
            };
            string changed = tier switch
            {
                2 => "The crest over your door grows, and a gold threshold strip is laid.",
                3 => "The crest grows grander — the whole town is noticing.",
                4 => "Gold strips now run along the side aisles too.",
                5 => "Full imperial dressing: a golden halo behind the crest.",
                6 => "The halo widens and the crest gains a second laurel.",
                7 => "Marble-white trim joins the maroon and gold.",
                8 => "The full imperial regalia: crest, halo, laurels and marble trim.",
                _ => "The store dresses a rank grander.",
            };
            // Prototype 2.0: crossing an age band is the rank-up's second headline — the
            // Baron figure in the store and his HUD portrait have already aged (StoreView),
            // and the panel says so, showing the new age's portrait.
            int rankBase = 5 * Math.Max(0, s.Franchises);
            int ageBefore = StoreView.BaronAgeForRank(tier - 1 + rankBase);
            int ageAfter = StoreView.BaronAgeForRank(tier + rankBase);
            string ageLine = "";
            if (ageAfter > ageBefore)
            {
                ageLine = $"\nThe Baron has entered his {StoreView.BaronAgeName(ageAfter)} years — new portrait, same magnificent moustache.";
                if (art != null && art.baronAgePortraits != null && ageAfter < art.baronAgePortraits.Length && art.baronAgePortraits[ageAfter] != null)
                    SetBaronMood(art.baronAgePortraits[ageAfter], 4.5f);
            }
            if (_modal != null && _modal.gameObject.activeSelf)
            {
                Toast($"Rank up! Bonus {UiKit.Money(bonusCash)}", Palette.GoldDeep);
                return;
            }
            ShowModal($"Rank up — {s.TierDef.name}!", $"Bonus: {UiKit.Money(bonusCash)}.{decorLine}{collectionLine}{perkLine}\n{changed}{ageLine}", "Splendid", null);
        }

        // ------------------------------------------------------------------ build tray
        // Baron Engine — BuildTray. The proven catalog-bar pattern (Retail Tycoon / Sims
        // builders, Monopoly GO's chunky cards): entering Build replaces the dock with a
        // persistent tray — category tabs on top, a horizontally scrolling row of big
        // icon-first cards, and floating Place/Cancel actions while an item is in hand.
        // The sim pauses while building; the camera stays live.
        void BuildLayoutBar()
        {
            var bar = UiKit.SkinnedPanel("BuildTray", _safe);
            _layoutBar = bar.rectTransform;
            _layoutBar.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 16), new Vector2(-32, 576));
            _layTitle = UiKit.Label("Title", _layoutBar, "BUILD", 36, Palette.Gold, true);
            _layTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(148, -22), new Vector2(200, 48));
            _layTitle.resizeTextForBestFit = true; _layTitle.resizeTextMinSize = 24; _layTitle.resizeTextMaxSize = 36;
            _layTitle.horizontalOverflow = HorizontalWrapMode.Overflow;
            var paused = UiKit.Label("Paused", _layoutBar, "Store paused — building", 25, Palette.Cream.WithA(0.85f), false);
            paused.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(354, -28), new Vector2(440, 44));
            _layReason = UiKit.Label("Reason", _layoutBar, "", 25, Palette.Cream, false, TextAnchor.UpperLeft);
            _layReason.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(148, -74), new Vector2(-180, 38));
            _layReason.resizeTextForBestFit = true; _layReason.resizeTextMinSize = 17; _layReason.resizeTextMaxSize = 25;
            _layReason.horizontalOverflow = HorizontalWrapMode.Wrap;
            _layReason.verticalOverflow = VerticalWrapMode.Truncate;

            if (art != null && art.vpCrest != null)
            {
                var crest = UiKit.Panel("Crest", _layoutBar, Color.white, art.vpCrest);
                crest.type = Image.Type.Simple;
                crest.raycastTarget = false;
                crest.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0.5f, 1), new Vector2(76, -16), new Vector2(96, 96));
            }

            if (UiKit.SkinDivider != null)
            {
                var div = UiKit.Panel("Divider", _layoutBar, Color.white, UiKit.SkinDivider);
                div.type = Image.Type.Sliced; div.raycastTarget = false;
                div.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -190), new Vector2(-56, 18));
            }
            var tabs = UiKit.Rect("Tabs", _layoutBar);
            tabs.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -124), new Vector2(-48, 62));
            UiKit.HStack(tabs, 10);
            string[] tabNames = { "Shelves", "Cold", "Tables", "Checkout", "Decor", "Lights", "Walls" };
            for (int i = 0; i < 7; i++)
            {
                int tab = i;
                _tabBtns[i] = UiKit.Button("Tab" + i, tabs, tabNames[i], Palette.MaroonBright, () => { _trayTab = tab; _traySeenKey = ""; AudioDirector.Instance?.Play(Sfx.Tap); }, 23);
                _tabBtns[i].Title.resizeTextForBestFit = true;
                _tabBtns[i].Title.resizeTextMinSize = 15;
                _tabBtns[i].Title.resizeTextMaxSize = 23;
            }

            // Horizontally scrolling card row — properly sized to fit 236px cards with zero clipping!
            var view = UiKit.Rect("TrayView", _layoutBar);
            view.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -210), new Vector2(-40, 248));
            view.gameObject.AddComponent<RectMask2D>();
            var viewImg = view.gameObject.AddComponent<Image>();
            viewImg.color = new Color(0, 0, 0, 0.14f);
            _trayContent = UiKit.Rect("TrayContent", view);
            _trayContent.Anchor(new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0, 0.5f), Vector2.zero, new Vector2(10, 242));
            var h = UiKit.HStack(_trayContent, 14, 8, TextAnchor.MiddleLeft);
            h.childForceExpandWidth = false; h.childForceExpandHeight = false;
            var fit = _trayContent.gameObject.AddComponent<ContentSizeFitter>();
            fit.horizontalFit = ContentSizeFitter.FitMode.PreferredSize;
            var scroll = view.gameObject.AddComponent<ScrollRect>();
            scroll.content = _trayContent; scroll.viewport = view;
            scroll.horizontal = true; scroll.vertical = false;
            scroll.movementType = ScrollRect.MovementType.Elastic;

            var actions = UiKit.Rect("Actions", _layoutBar);
            actions.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 18), new Vector2(-48, 86));
            UiKit.HStack(actions, 12);
            _layPlace = UiKit.Button("Place", actions, "\u2713 Place", Palette.Go, () => { store.ConfirmGhost(); AudioDirector.Instance?.Play(Sfx.Purchase); }, 30);
            _layCancel = UiKit.Button("Cancel", actions, "\u2715 Cancel", Palette.Cream, () => { store.CancelGhost(); AudioDirector.Instance?.Play(Sfx.Tap); }, 28);
            _layRotate = UiKit.Button("Rotate", actions, "Rotate", Palette.MaroonBright, () => { store.RotateGhostOrSelected(); AudioDirector.Instance?.Play(Sfx.Tap); }, 28);
            _layTray = UiKit.Button("ToTray", actions, "To Tray", Palette.Walnut, () => { store.RemoveSelectedToTray(); AudioDirector.Instance?.Play(Sfx.Tap); }, 28);
            _layQuick = UiKit.Button("Quick", actions, "Quick", Palette.Candy, () =>
            {
                game.Sim.QuickLayout();
                store.RefreshLayoutVisuals();
                AudioDirector.Instance?.Play(Sfx.Purchase);
            }, 28);
            _layRestock = UiKit.Button("Restock", actions, "Restock", Palette.Go, () =>
            {
                if (store.SelectedShelf != null) RestockShelfWithFeedback27(store.SelectedShelf);
            }, 28);
            _layRestock.OnRefused = () =>
            {
                var sel = store.SelectedShelf;
                Toast(sel == null ? "Tap a stocked shelf first, then Restock"
                    : HudLayout27.RestockReason(game.Sim, sel) ?? "That shelf can't be restocked", new Color(1f, 0.62f, 0.55f), true);
                Feedback(false, false);
            };
            _layDone = UiKit.Button("Done", actions, "Done", Palette.GoldDeep, OnLayoutDone, 30);
            foreach (var ab in new[] { _layPlace, _layCancel, _layRotate, _layTray, _layQuick, _layRestock, _layDone })
            {
                ab.Title.resizeTextForBestFit = true;
                ab.Title.resizeTextMinSize = 18;
                ab.Title.resizeTextMaxSize = 30;
            }
            _layDone.OnRefused = () =>
            {
                var sim = game.Sim;
                Toast(sim.OpenBlockReason() ?? sim.ValidateLayout() ?? "The layout isn't ready yet",
                    new Color(1f, 0.62f, 0.55f), true);
                Feedback(false);
            };
            _layoutBar.gameObject.SetActive(false);
        }

        void OnLayoutDone()
        {
            var s = game.Sim;
            if (!s.StoreOpen)
            {
                if (!s.TryOpenStore())
                {
                    Toast(s.OpenBlockReason() ?? "The layout isn't ready yet", new Color(1f, 0.62f, 0.55f), true);
                    Feedback(false);
                    return;
                }
                AudioDirector.Instance?.Play(Sfx.Door);
                _juice?.CelebrateAtBaron(24);
                Toast("The store is open!", Palette.GoldDeep);
            }
            else
            {
                // No exiting Build into an invalid store: name the problem and stay.
                var bad = s.ValidateLayout();
                if (bad != null)
                {
                    Toast(bad + " Fix it here, or lift the shelf back to the tray.", new Color(1f, 0.62f, 0.55f), true);
                    Feedback(false);
                    return;
                }
            }
            store.SetLayoutMode(false);
            Feedback(true, false);
        }

        public void EnterLayout()
        {
            if (store == null || game == null || game.Sim == null) return;
            if (_open != SheetKind.None) Toggle(SheetKind.None);
            // RB-2.8.1 blank canvas: while the register is un-bought or
            // un-placed, Build opens on the Checkout tab, where its card
            // lives — the opening's first step is never buried in Tables.
            // Once it is placed the player's own tab choice stands.
            if (!game.Sim.RegisterPlaced) { _trayTab = 3; _traySeenKey = ""; }
            store.SetLayoutMode(true);
        }

        /// <summary>Refusal shake, around the card's own place in the row.</summary>
        void ShakeCard(RectTransform card)
        {
            if (card == null) return;
            if (_shakeCard != null) _shakeCard.anchoredPosition = new Vector2(_shakeHomeX, _shakeCard.anchoredPosition.y);
            _shakeCard = card; _shakeHomeX = card.anchoredPosition.x; _shakeT = 0.45f;
        }

        // One tray card: big icon block, name, two fact lines, one action button.
        RectTransform TrayCard(Color accent, string iconLetter, string name, string line1, string line2, string action, System.Action onAction, bool affordable)
            => TrayCard(accent, iconLetter, null, name, line1, line2, action, onAction, affordable);

        // Prototype 2.3 — RB-A05 completed: when an illustrated medallion exists for
        // the card's kind (fixture / decor / checkout medallions, product thumbnails
        // for stocked shelves), it replaces the initial-letter disc — the last
        // lettered surface in the game. The letter stays only as a missing-art
        // fallback. Same card, same layout, same anchors (nothing relocated).
        RectTransform TrayCard(Color accent, string iconLetter, Sprite iconSprite, string name, string line1, string line2, string action, System.Action onAction, bool affordable)
            => TrayCardCore(accent, iconLetter, iconSprite, name, line1, line2, action, onAction, affordable, null, null);

        RectTransform TrayCardCore(Color accent, string iconLetter, Sprite iconSprite, string name, string line1, string line2, string action, System.Action onAction, bool affordable, string action2, System.Action onAction2)
        {
            var card = UiKit.Panel("Card", _trayContent, UiKit.SkinCard != null ? Color.white : Palette.Cream, UiKit.SkinCard);
            if (UiKit.SkinCard != null) card.type = Image.Type.Sliced;
            card.raycastTarget = false;
            card.rectTransform.Size(236, 224);
            var stripe = UiKit.Panel("Stripe", card.transform, accent);
            stripe.raycastTarget = false;
            stripe.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), Vector2.zero, new Vector2(0, 14));
            if (iconSprite != null)
            {
                var med = UiKit.Panel("Icon", card.transform, Color.white, iconSprite);
                med.raycastTarget = false;
                med.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(10, -20), new Vector2(70, 70));
            }
            else
            {
                var icon = UiKit.Panel("Icon", card.transform, accent, UiKit.CircleSprite);
                icon.raycastTarget = false;
                icon.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1), new Vector2(12, -24), new Vector2(60, 60));
                var letter = UiKit.Label("Letter", icon.transform, iconLetter, 32, Color.white, true, TextAnchor.MiddleCenter);
                letter.rectTransform.Stretch();
            }
            var nm = UiKit.Label("Name", card.transform, name, 25, Palette.InkNavy, true);
            nm.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(iconSprite != null ? 86 : 80, -20), new Vector2(iconSprite != null ? -98 : -92, 66));
            nm.resizeTextForBestFit = true; nm.resizeTextMinSize = 17; nm.resizeTextMaxSize = 25;
            nm.horizontalOverflow = HorizontalWrapMode.Wrap; nm.verticalOverflow = VerticalWrapMode.Truncate;
            var l1 = UiKit.Label("L1", card.transform, line1, 20, new Color(0.26f, 0.15f, 0.10f), true);
            l1.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(14, -88), new Vector2(-28, 32));
            l1.resizeTextForBestFit = true; l1.resizeTextMinSize = 13; l1.resizeTextMaxSize = 20;
            l1.horizontalOverflow = HorizontalWrapMode.Wrap; l1.verticalOverflow = VerticalWrapMode.Truncate;
            var l2 = UiKit.Label("L2", card.transform, line2, 18, new Color(0.56f, 0.12f, 0.15f), true);
            l2.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(14, -120), new Vector2(-28, 42));
            l2.resizeTextForBestFit = true; l2.resizeTextMinSize = 12; l2.resizeTextMaxSize = 18;
            l2.horizontalOverflow = HorizontalWrapMode.Wrap; l2.verticalOverflow = VerticalWrapMode.Truncate;
            var btn = UiKit.Button("Act", card.transform, action, affordable ? Palette.GoldDeep : Palette.Disabled, () => onAction(), 25);
            btn.Title.resizeTextForBestFit = true; btn.Title.resizeTextMinSize = 16; btn.Title.resizeTextMaxSize = 25;
            if (action2 == null)
            {
                ((RectTransform)btn.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 10), new Vector2(-24, 52));
            }
            else
            {
                ((RectTransform)btn.transform).Anchor(new Vector2(0, 0), new Vector2(0.54f, 0), new Vector2(0.5f, 0), new Vector2(6, 10), new Vector2(-16, 52));
                var btn2 = UiKit.Button("Act2", card.transform, action2, Palette.Candy, () => onAction2(), 21);
                btn2.Title.resizeTextForBestFit = true; btn2.Title.resizeTextMinSize = 14; btn2.Title.resizeTextMaxSize = 21;
                ((RectTransform)btn2.transform).Anchor(new Vector2(0.54f, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(-6, 10), new Vector2(-16, 52));
            }
            if (!affordable) btn.OnRefused = () => onAction();
            return card.rectTransform;
        }

        Color DeptColor(Shelf s)
        {
            var d = game.Sim.E.departments.Find(x => x.row == s.Row);
            return d != null ? Palette.Hex(d.colorHex) : Palette.Maroon;
        }

        // Prototype 2.3 — the tray medallion for an owned shelf: its product's
        // thumbnail once stocked, the fixture medallion while it stands empty.
        Sprite TrayIconForShelf(Shelf sh)
        {
            if (art == null || sh == null) return null;
            return sh.Product != null ? art.ProductIcon(sh.Product.id) : art.FixtureIcon(sh.Fixture);
        }

        /// <summary>RB-2.8 (#13): the category rail's fixture families —
        /// 0 Shelves, 1 Cold, 2 Tables (every other display fixture),
        /// 3 Checkout. RB-2.8.1: the Cash Register maps to Checkout, so it
        /// can never surface as a Tables buy card (where its zero compatible
        /// goods read "Unlocks with its department" and the shelf-buy
        /// handler would have grabbed the wrong shelf); its real card is
        /// RegisterTrayCard, built outside the shelf-cap gate.</summary>
        static int RailCategory28(FixtureKind kind)
        {
            if (kind == FixtureKind.CashRegister) return 3;
            if (kind == FixtureKind.OpenShelf) return 0;
            if (kind == FixtureKind.Fridge || kind == FixtureKind.Freezer) return 1;
            return 2;
        }

        /// <summary>RB-2.8.1: sell the register from the tray card or its
        /// long-press popup — one path, and the sim's refusal reason (e.g.
        /// shoppers still in the store) is toasted verbatim.</summary>
        void SellRegisterWithFeedback()
        {
            var s = game.Sim;
            var def = s.FixtureDefOf(FixtureKind.CashRegister);
            int refund = (def != null ? def.cost : StoreSimulation.CashRegisterPrice) / 2;
            if (s.TrySellRegister(out var why))
            {
                store.RefreshLayoutVisuals();
                _traySeenKey = "";
                Toast($"Sold the cash register +{UiKit.Money(refund)} — buy another in Build when you're ready", Palette.Go, true);
                AudioDirector.Instance?.Play(Sfx.Purchase);
            }
            else { Toast(why ?? "Can't sell the register", new Color(1f, 0.62f, 0.55f), true); Feedback(false); }
        }

        /// <summary>RB-2.8.1 (Mark's blank canvas): the Cash Register card,
        /// first on the Checkout tab — the till belongs with Checkout, not
        /// buried among Tables display fixtures, and EnterLayout steers
        /// here while the register step is pending. States follow the sim:
        /// Buy (not owned) → Place (owned, in tray) → Move (on the floor),
        /// with Sell beside Place/Move. Built unconditionally: the
        /// shelf-cap gate on fixture buy cards must never hide it.</summary>
        void RegisterTrayCard(StoreSimulation s)
        {
            int cost = s.FixtureCost(FixtureKind.CashRegister);
            var def = s.FixtureDefOf(FixtureKind.CashRegister);
            int refund = (def != null ? def.cost : cost) / 2;
            string line1 = "Where shoppers pay · " + UiKit.Money(cost);
            var icon = art != null ? art.FixtureIcon(FixtureKind.CashRegister) : null;
            if (!s.HasRegister)
            {
                RectTransform card = null;
                card = TrayCard(Palette.GoldDeep, "C", icon, "Cash Register", line1,
                    "2\u00d71 · faces its line", "Buy", () =>
                {
                    if (s.TryBuyFixture(FixtureKind.CashRegister, out var why))
                    {
                        store.RefreshLayoutVisuals();
                        EnterLayout();
                        store.BeginPlaceCheckout();
                        _traySeenKey = "";
                        Toast("Cash register bought — place it where you want it", Palette.GoldDeep, true);
                    }
                    else
                    {
                        Toast(why ?? "Can't buy the register yet", new Color(1f, 0.62f, 0.55f), true);
                        Feedback(false);
                        ShakeCard(card);
                    }
                }, s.Cash >= cost);
            }
            else
            {
                TrayCardCore(Palette.GoldDeep, "C", icon, "Cash Register", line1,
                    s.RegisterPlaced ? "On the floor · faces its line" : "OWNED · in tray — place it",
                    s.RegisterPlaced ? "Move" : "Place", () => store.BeginPlaceCheckout(), true,
                    "Sell +" + UiKit.Money(refund), SellRegisterWithFeedback);
            }
        }

        /// <summary>RB-2.8.1: one decor buy/place card for both decor tabs.
        /// Until the store has opened for the first time the card reads
        /// Locked and a tap toasts DecorPurchaseBlockReason verbatim —
        /// Mark's "No decorations to start", never a misleading
        /// "Need $X more" when cash is not the blocker. Owned pieces in
        /// the tray (gifts) stay placeable; only buying is locked.</summary>
        void DecorTrayCard(StoreSimulation s, DecorDef def, bool wall)
        {
            var d = def;
            int tray = s.TrayDecorCount(d.id);
            if (tray > 0)
            {
                TrayCard(Palette.Maroon, d.name.Substring(0, 1), art != null ? art.DecorIcon(d.id) : null, d.name,
                    $"OWNED \u00d7{tray} · in tray", $"+{d.repValue} Rep" + (wall ? " · wall" : ""), "Place",
                    () => store.BeginPlaceDecor(d.id), true);
                return;
            }
            bool locked = !s.SetupDone;
            TrayCard(Palette.Maroon, d.name.Substring(0, 1), art != null ? art.DecorIcon(d.id) : null, d.name,
                locked ? "Locked · " + UiKit.Money(d.cost) : UiKit.Money(d.cost),
                locked ? "Unlocks when your store opens" : $"+{d.repValue} Rep when placed" + (wall ? " · wall" : ""),
                locked ? "Locked" : "Buy", () =>
            {
                if (s.TryBuyDecor(d.id)) { store.BeginPlaceDecor(d.id); _traySeenKey = ""; }
                else
                {
                    Toast(s.DecorPurchaseBlockReason(d.id) ?? "Can't buy that yet", new Color(1f, 0.62f, 0.55f), true);
                    Feedback(false);
                }
            }, s.DecorPurchaseBlockReason(d.id) == null);
        }

        /// <summary>The locked-decor banner heading a decor tab until setup
        /// is done: the rule in plain words, with the sim's full reason on
        /// tap. The individual cards carry the same Locked state.</summary>
        void DecorLockedBanner(StoreSimulation s, bool wall)
        {
            if (s.SetupDone || s.E.decor.Count == 0) return;
            string reason = s.DecorPurchaseBlockReason(s.E.decor[0].id);
            TrayCard(Palette.Disabled, "!", null, wall ? "Wall decor locked" : "Decor locked",
                "No decorations to start", "Register, shelf and stock first", "Why?", () =>
            {
                Toast(reason ?? "Decorations unlock once your store is open", new Color(1f, 0.62f, 0.55f), true);
                Feedback(false, false);
            }, false);
        }

        void RefreshLayoutBar()
        {
            var s = game.Sim;
            foreach (Transform c in _trayContent) Destroy(c.gameObject);
            for (int i = 0; i < 7; i++) _tabBtns[i].SetColor(i == _trayTab ? Palette.GoldDeep : Palette.MaroonBright);

            if (_trayTab <= 2)
            {
                // Prototype 2.1 — FIXTURES FIRST (Supermarket-Tycoon flow): owned shelves
                // (assigned or still empty) on top, then one buy card per fixture KIND.
                // Goods are chosen afterwards by tapping the placed fixture.
                // RB-2.8 (#13): the rail splits fixtures by family — Shelves (open
                // shelves), Cold (fridge/freezer), Tables (every display fixture).
                foreach (var shelf in s.Shelves)
                {
                    if (RailCategory28(shelf.Fixture) != _trayTab) continue;
                    var sh = shelf;
                    string nm = sh.Product != null ? sh.Product.name : StoreSimulation.FixtureLabel(sh.Fixture);
                    string sub = sh.Product != null ? "2\u00d71 · " + DeptName(sh) : "Empty — place it, tap it, choose goods";
                    if (!sh.Placed)
                        TrayCard(DeptColor(sh), nm.Substring(0, 1), TrayIconForShelf(sh), nm, "OWNED · in tray", sub, "Place", () => store.BeginPlaceShelf(sh), true);
                    else
                        TrayCard(DeptColor(sh), nm.Substring(0, 1), TrayIconForShelf(sh), nm, "On the floor", sub, "Move", () => store.BeginPlaceShelf(sh), true);
                }
                if (s.Shelves.Count < s.MaxShelvesNow)
                {
                    foreach (var fdef in s.E.fixtures)
                    {
                        // RB-2.8.1: the register is not a shelf buy card —
                        // RegisterTrayCard on the Checkout tab owns it.
                        if (fdef.kind == FixtureKind.CashRegister) continue;
                        if (RailCategory28(fdef.kind) != _trayTab) continue;
                        var fd = fdef;
                        int cost = s.FixtureCost(fd.kind);
                        var compat = s.CompatibleProducts(fd.kind);
                        bool locked = s.FixtureLockedReason(fd.kind) != null;
                        string goods = locked ? "Opens at Tier " + s.FirstDepartmentFor(fd.kind)?.tier
                            : "Stocks: " + string.Join(", ", compat.GetRange(0, Math.Min(3, compat.Count)).ConvertAll(i => s.E.products[i].name)) + (compat.Count > 3 ? "…" : "");
                        RectTransform card = null;
                        card = TrayCard(Palette.Maroon, fd.name.Substring(0, 1), art != null ? art.FixtureIcon(fd.kind) : null, fd.name,
                            UiKit.Money(cost) + " · holds " + fd.cap, goods, locked ? "Locked" : "Buy", () =>
                        {
                            if (s.TryBuyFixture(fd.kind, out var why))
                            {
                                var ns = s.Shelves[s.Shelves.Count - 1];
                                store.RefreshLayoutVisuals();
                                EnterLayout();
                                store.BeginPlaceShelf(ns);
                                _traySeenKey = "";
                            }
                            else
                            {
                                Toast(why ?? "Can't buy that yet", new Color(1f, 0.62f, 0.55f), true);
                                Feedback(false);
                                ShakeCard(card);
                            }
                        }, !locked && s.Cash >= cost);
                    }
                }
            }
            else if (_trayTab == 4)
            {
                DecorLockedBanner(s, false);
                foreach (var def in s.E.decor)
                {
                    if (def.wall) continue;
                    DecorTrayCard(s, def, false);
                }
                foreach (var placed in s.PlacedDecor)
                {
                    var pd = placed; var def = s.DecorDefOf(pd.DecorId);
                    if (def == null || def.wall) continue;
                    TrayCard(Palette.Brass, def.name.Substring(0, 1), art != null ? art.DecorIcon(def.id) : null, def.name, "On the floor", $"+{def.repValue} Rep", "Lift", () => { s.UnplaceDecor(pd); store.RefreshLayoutVisuals(); _traySeenKey = ""; }, true);
                }
            }
            else if (_trayTab == 3)
            {
                // RB-2.8.1: the Cash Register card leads Checkout in every
                // state (Buy/Place/Move + Sell); the guard post follows.
                RegisterTrayCard(s);
                // RB-W4: the guard's post is movable from the same tray once a guard is hired.
                if (s.GuardCount > 0)
                    TrayCard(Palette.Maroon, "G", RetailBaron.Data.Phase4Art.Icon("guardpost"), "Guard Post", "Where the guard patrols", "Near the door catches more", "Move", () => store.BeginPlaceGuard(), true);
            }
            else if (_trayTab == 5) // Phase 4: buildable lighting
            {
                LightingTrayCards(s);
            }
            else // _trayTab == 6: Walls & Floor
            {
                // RB-2.8 (#13, RST3D correction): floor expansion is bought
                // tile by tile, right here — each tile visibly grows the floor.
                int tiles = s.Sandbox.FloorTiles;
                bool maxed = tiles >= StoreSimulation.MaxFloorTiles;
                int tileCost = (int)s.FloorTileCost;
                TrayCard(Palette.Go, "+", RetailBaron.Data.Phase4Art.Icon("floortile"), "Floor Tile",
                    maxed ? "Floor at its grandest" : UiKit.Money(tileCost) + " · +0.5 floor",
                    $"Floor now {s.EffectiveFloorSize:0.0} · {tiles}/{StoreSimulation.MaxFloorTiles} tiles",
                    maxed ? "Max" : "Buy", () =>
                    {
                        if (s.TryBuyFloorTile(out var why)) { store.RebuildFloor28(); Toast("The floor grows!", Palette.Go); AudioDirector.Instance?.Play(Sfx.Purchase); }
                        else { Toast(why ?? "Can't buy a tile yet", new Color(1f, 0.62f, 0.55f), true); Feedback(false); }
                        _traySeenKey = "";
                    }, !maxed && s.Cash >= tileCost);
                // RB-2.8.2 Phase 2: selectable expansion parcels. Tap a card
                // (or the gold pad at the store edge) to preview the exact
                // footprint outlined on the ground; tap again to confirm.
                foreach (var secDef in ExpansionSections.Defs)
                {
                    var id = secDef.id;
                    bool owned = s.SectionOwned(id);
                    string block = s.SectionBlockReason(id);
                    var (gain, _, unlocks) = s.SectionPreview(id);
                    bool previewing = store.PreviewSection == id;
                    string line1 = owned ? "Built — part of your store"
                        : block != null && secDef.prerequisite.HasValue && !s.SectionOwned(secDef.prerequisite.Value)
                            ? "Needs the " + ExpansionSections.Def(secDef.prerequisite.Value).name
                            : UiKit.Money(secDef.cost) + (gain > 0.05f ? $" · +{gain:0} m² floor" : " · unlocks only");
                    TrayCard(Palette.Candy, "E", RetailBaron.Data.Phase4Art.Icon("parcel"), secDef.name, line1,
                        owned ? secDef.blurb : unlocks,
                        owned ? "Owned" : previewing ? "Build it!" : "Preview",
                        () =>
                        {
                            if (owned) return;
                            if (!previewing)
                            {
                                store.SetSectionPreview(id);
                                Toast(secDef.name + ": " + unlocks + " — tap Build it! to confirm.", Palette.GoldDeep);
                                AudioDirector.Instance?.Play(Sfx.Tap);
                            }
                            else if (s.TryBuySection(id, out var why))
                            {
                                Toast("The " + secDef.name + " is yours!", Palette.Go);
                                AudioDirector.Instance?.Play(Sfx.Purchase);
                                game.Save();
                            }
                            else
                            {
                                Toast(why ?? "Can't build that yet", new Color(1f, 0.62f, 0.55f), true);
                                Feedback(false);
                            }
                            _traySeenKey = "";
                        }, !owned && (previewing ? block == null : true));
                }
                ExteriorTrayCards(s); // Phase 3: parking + sign tiers, preview → confirm
                DecorLockedBanner(s, true);
                foreach (var def in s.E.decor)
                {
                    if (!def.wall) continue;
                    DecorTrayCard(s, def, true);
                }
                foreach (var placed in s.PlacedDecor)
                {
                    var pd = placed; var def = s.DecorDefOf(pd.DecorId);
                    if (def == null || !def.wall) continue;
                    TrayCard(Palette.Brass, def.name.Substring(0, 1), art != null ? art.DecorIcon(def.id) : null, def.name, "On the wall", $"+{def.repValue} Rep", "Lift", () => { s.UnplaceDecor(pd); store.RefreshLayoutVisuals(); _traySeenKey = ""; }, true);
                }
            }
            _layTitle.text = store.GhostActive ? "PLACING\u2026" : "BUILD";
        }

        string DeptName(Shelf s)
        {
            var d = game.Sim.E.departments.Find(x => x.row == s.Row);
            return d != null ? d.name : "";
        }

        // ------------------------------------------------------------------ decor sheet
        void DecorCards()
        {
            var s = game.Sim;
            var intro = Card(150);
            // RB-2.8.1: before the first opening the sheet says why decor
            // is locked, in the sim's own words — no decorations to start.
            string lockedWhy = !s.SetupDone && s.E.decor.Count > 0 ? s.DecorPurchaseBlockReason(s.E.decor[0].id) : null;
            var line = UiKit.Label("Line", intro,
                lockedWhy ?? "Decorations raise Reputation just by being seen — and plants near the checkout calm the line. Buy one, then place it in Build mode.",
                29, Palette.InkNavySoft);
            line.rectTransform.Stretch(28, 28, 12, 12);
            CollectionCards();
            foreach (var def in s.E.decor) DecorCard(def);
        }

        // RB-U05: the three decor collections, in the existing Decor sheet — set progress,
        // missing pieces and the Reputation reward, in plain language. No new dock controls.
        void CollectionCards()
        {
            var s = game.Sim;
            var head = Card(130);
            var h = UiKit.Label("Line", head,
                "Collections: every placed piece helps your Reputation a little — finish a set for the full bonus on top.",
                29, Palette.InkNavySoft);
            h.rectTransform.Stretch(28, 28, 12, 12);
            for (int i = 0; i < s.DecorCollectionCount; i++) CollectionCard(i);
        }

        void CollectionCard(int setIdx)
        {
            var card = Card(190);
            var stripe = UiKit.Panel("Accent", card, Palette.Maroon);
            stripe.raycastTarget = false;
            stripe.rectTransform.Anchor(new Vector2(0, 0), new Vector2(0, 1), new Vector2(0, 0.5f), Vector2.zero, new Vector2(16, 0));
            var name = UiKit.Label("Name", card, game.Sim.DecorCollectionName(setIdx), 38, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -12), new Vector2(-40, 54));
            var status = UiKit.Label("Status", card, "", 30, Palette.GoldDeep, true);
            status.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -68), new Vector2(-40, 46));
            var detail = UiKit.Label("Detail", card, "", 27, Palette.InkNavySoft);
            detail.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(36, 16), new Vector2(-40, 84));
            int idx = setIdx;
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                int placed = sim.DecorCollectionPlaced(idx), size = sim.DecorCollectionSize(idx);
                bool done = placed == size;
                // RB-W1: proportional credit in plain language — current bonus as a
                // percentage of this set's maximum (full set = 150%: pieces + bonus).
                int pct = size > 0 ? (int)System.Math.Round(100.0 * placed / size + (done ? 50 : 0)) : 0;
                string help = done ? "full + bonus" : placed == 0 ? "none yet" : placed * 2 >= size ? "growing" : "small";
                status.text = done
                    ? $"Complete — {placed} of {size} pieces · Reputation help: {help} (bonus +{pct}%)"
                    : $"{placed} of {size} pieces — bonus +{pct}% · Reputation help: {help} · finish from Rank {sim.DecorCollectionRank(idx)}";
                detail.text = done ? "Keep every piece placed to keep the full bonus." : "Still to place: " + string.Join(", ", sim.DecorCollectionMissing(idx));
            });
        }

        void DecorCard(DecorDef def)
        {
            var s = game.Sim;
            var card = Card(230);
            var stripe = UiKit.Panel("Accent", card, Palette.Maroon);
            stripe.raycastTarget = false;
            stripe.rectTransform.Anchor(new Vector2(0, 0), new Vector2(0, 1), new Vector2(0, 0.5f), Vector2.zero, new Vector2(16, 0));
            var name = UiKit.Label("Name", card, def.name, 40, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -12), new Vector2(-360, 58));
            var rep = UiKit.Label("Rep", card, $"+{def.repValue} Rep when placed", 30, Palette.GoldDeep, true);
            rep.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -70), new Vector2(-360, 48));
            var desc = UiKit.Label("Desc", card, def.desc + (def.wall ? " Hangs on a wall." : ""), 27, Palette.InkNavySoft);
            desc.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -118), new Vector2(-360, 90));
            var counts = UiKit.Label("Counts", card, "", 27, Palette.InkNavySoft);
            counts.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(36, 14), new Vector2(-360, 44));
            var buy = UiKit.Button("Buy", card, "", Palette.GoldDeep, () =>
            {
                bool ok = game.Sim.TryBuyDecor(def.id);
                Feedback(ok);
                if (ok) Toast(def.name + " is in your tray — find it in Build", Palette.Go, true);
            }, 34);
            ((RectTransform)buy.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-20, -16), new Vector2(300, 96));
            // RB-2.8.1: the refusal speaks the real blocker (setup lock
            // first, cash second) — DecorPurchaseBlockReason verbatim.
            buy.OnRefused = () => { Toast(game.Sim.DecorPurchaseBlockReason(def.id) ?? "Can't buy that yet", Palette.InkNavySoft, true); Feedback(false); };
            var place = UiKit.Button("Place", card, "Place it", Palette.GoldDeep, () =>
            {
                Toggle(SheetKind.None);
                EnterLayout();
                store.BeginPlaceDecor(def.id);
            }, 34);
            ((RectTransform)place.transform).Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-20, 16), new Vector2(300, 96));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                counts.text = !sim.SetupDone
                    ? "Locked — decorations unlock once your store is open."
                    : $"Owned {sim.OwnedDecorCount(def.id)} · On the floor {sim.PlacedDecorCount(def.id)}";
                buy.SetText(!sim.SetupDone ? "Locked" : UiKit.Money(def.cost));
                buy.interactable = sim.DecorPurchaseBlockReason(def.id) == null;
                buy.Highlight = buy.interactable;
                place.gameObject.SetActive(sim.TrayDecorCount(def.id) > 0);
            });
        }

        // ------------------------------------------------------------------ promote sheet
        void PromoteCards()
        {
            var s = game.Sim;
            var intro = Card(140);
            var line = UiKit.Label("Line", intro,
                "Advertising brings the town to your door. Every campaign leaves something you can see in the store while it runs.",
                29, Palette.InkNavySoft);
            line.rectTransform.Stretch(28, 28, 12, 12);
            if (s.E.campaigns == null) return;
            foreach (var def in s.E.campaigns) CampaignCard(def);
        }

        void CampaignCard(CampaignDef def)
        {
            var s = game.Sim;
            var card = Card(250);
            var stripe = UiKit.Panel("Accent", card, Palette.Maroon);
            stripe.raycastTarget = false;
            stripe.rectTransform.Anchor(new Vector2(0, 0), new Vector2(0, 1), new Vector2(0, 0.5f), Vector2.zero, new Vector2(16, 0));
            var name = UiKit.Label("Name", card, def.name, 40, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -12), new Vector2(-380, 58));
            var fx = UiKit.Label("Fx", card, $"Footfall \u00d7{def.footfallMult:0.##} for {def.durationSecs / 60f:0.#} min · Rep +{def.repNudge:0}", 30, Palette.GoldDeep, true);
            fx.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -70), new Vector2(-380, 48));
            var desc = UiKit.Label("Desc", card, def.desc, 27, Palette.InkNavySoft);
            desc.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -118), new Vector2(-380, 90));
            var status = UiKit.Label("Status", card, "", 27, Palette.InkNavySoft);
            status.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(36, 14), new Vector2(-380, 44));
            var buy = UiKit.Button("Buy", card, "", Palette.GoldDeep, () =>
            {
                bool ok = game.Sim.TryLaunchCampaign(def.id);
                Feedback(ok);
                if (ok)
                {
                    AudioDirector.Instance?.Play(Sfx.Franchise);
                    _juice?.CelebrateAtBaron(20);
                    Quip(QuipEvent.Campaign);
                }
            }, 34);
            ((RectTransform)buy.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-20, -16), new Vector2(320, 96));
            buy.OnRefused = () => { Toast($"Need {UiKit.Money(def.cost - game.Sim.Cash)} more", Palette.InkNavySoft, true); Feedback(false); };
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                bool active = sim.CampaignActive(def.id);
                float left = 0;
                foreach (var a in sim.ActiveCampaigns) if (a.def.id == def.id) left = a.remaining;
                status.text = active ? $"Running — {Mathf.CeilToInt(left)}s left. In store: {def.artifact}." : $"You'll see: {def.artifact}.";
                buy.SetText(active ? "Running\u2026" : UiKit.Money(def.cost));
                buy.interactable = !active && sim.Cash >= def.cost;
                buy.Highlight = buy.interactable;
            });
        }

        // ------------------------------------------------------------------ settings extras
        void StoreNameCard()
        {
            var s = game.Sim;
            var card = Card(250);
            var label = UiKit.Label("Label", card, "Your store's name", 36, Palette.InkNavy, true);
            label.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -14), new Vector2(-56, 60));
            var hint = UiKit.Label("Hint", card, "It goes on the big sign out front, for the whole street to see.", 26, Palette.InkNavySoft);
            hint.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -70), new Vector2(-56, 60));
            var fieldGo = UiKit.Rect("NameField", card);
            fieldGo.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 18), new Vector2(-56, 84));
            var bg = fieldGo.gameObject.AddComponent<Image>();
            bg.sprite = UiKit.RoundSprite; bg.type = Image.Type.Sliced; bg.color = Color.white;
            var textComp = UiKit.Label("Text", fieldGo, "", 36, Palette.InkNavy, true);
            textComp.rectTransform.Stretch(18, 18, 6, 6);
            var ph = UiKit.Label("Placeholder", fieldGo, string.IsNullOrEmpty(s.StoreName) ? "The Baron's Market" : s.StoreName, 36, new Color(0, 0, 0, 0.35f));
            ph.rectTransform.Stretch(18, 18, 6, 6);
            var input = fieldGo.gameObject.AddComponent<InputField>();
            input.textComponent = textComp;
            input.placeholder = ph;
            input.characterLimit = 22;
            input.text = s.StoreName;
            input.onEndEdit.AddListener(v =>
            {
                game.Sim.StoreName = (v ?? "").Trim();
                game.Save();
                if (store != null) store.RefreshLayoutVisuals();
                Toast("The sign-writer has been summoned.", Palette.GoldDeep, true);
            });
        }

        void SpeedQualityCards()
        {
            var card = Card(150);
            var row = UiKit.Rect("Row", card);
            row.Stretch(20, 20, 16, 16);
            UiKit.HStack(row, 14);
            UiKit.Button("Speed", row, game.timeScale >= 2f ? "Speed: 2\u00d7" : "Speed: 1\u00d7", Palette.MaroonBright, () =>
            {
                game.timeScale = game.timeScale >= 2f ? 1f : 2f;
                Toggle(SheetKind.None); Toggle(SheetKind.Settings);
            }, 32);
            UiKit.Button("Quality", row, QualityHigh ? "Quality: High" : "Quality: Low", Palette.GoldDeep, () =>
            {
                QualityHigh = !QualityHigh;
                ApplyQuality();
                Toggle(SheetKind.None); Toggle(SheetKind.Settings);
            }, 32);
        }

        public static bool QualityHigh = true;
        public static void ApplyQuality()
        {
            var asset = UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline as UnityEngine.Rendering.Universal.UniversalRenderPipelineAsset;
            if (asset != null) asset.msaaSampleCount = QualityHigh ? 4 : 1;
            QualitySettings.shadows = QualityHigh ? ShadowQuality.All : ShadowQuality.Disable;
        }

        // ------------------------------------------------------------------ quips (BaronPresence)
        BaronQuips.Picker _quips;
        float _quipCd, _firstSaleQuipped;
        void HookQuips()
        {
            _quips = new BaronQuips.Picker(new SystemRandom());
            var s = game.Sim;
            if (s == null) return;
            s.OnSale += (c, amount, manual) =>
            {
                if (_firstSaleQuipped == 0 && s.Served <= 1) { _firstSaleQuipped = 1; Quip(QuipEvent.FirstSale); }
                else if (s.Combo >= 5) Quip(QuipEvent.Combo);
            };
            s.OnWalkout += c => Quip(QuipEvent.Walkout);
            s.OnBuyout += r => Quip(QuipEvent.Buyout);
            s.OnSoldOut += (sh, _) => Quip(QuipEvent.EmptyShelf);
            s.OnCampaignLaunched += d => { if (store != null) store.RefreshLayoutVisuals(); };
        }

        void Quip(QuipEvent e)
        {
            if (_quips == null || Time.unscaledTime < _quipCd) return;
            _quipCd = Time.unscaledTime + 14f; // frequent enough to feel, never noise
            var line = _quips.Next(e);
            if (line == null) return;
            SetBaronMood(art != null ? art.baronDelighted : null, 2.5f);
            Toast("The Baron: \u201c" + line + "\u201d", Palette.Gold, true);
        }

        // ------------------------------------------------------------------ per-frame
        void UpdateVisualPass(float dt)
        {
            if (game == null || game.Sim == null || store == null) return;
            var s = game.Sim;
            UpdateProto21(dt);

            if (_enterLabel != null && _startCard != null && _startCard.gameObject.activeSelf)
                _enterLabel.rectTransform.localScale = Vector3.one * (1f + 0.05f * Mathf.Sin(Time.unscaledTime * 3f));

            // What's New: once, for players arriving from an older save, after the start card
            // and never on top of the Welcome Back modal.
            if (!_whatsNewChecked && (_menu21 == null || !_menu21.gameObject.activeSelf))
            {
                _whatsNewChecked = true;
                if (SaveService.LastLoadedVersion >= 1 && SaveService.LastLoadedVersion <= 4
                    && PlayerPrefs.GetInt("rb_whatsnew_28", 0) == 0
                    && game.PendingOffline == null && (_modal == null || !_modal.gameObject.activeSelf))
                    ShowWhatsNew();
            }

            // A closed store (new game) lives in Layout mode until it opens.
            // RB-2.8 Polish #1: not while the menu is up — with the start card
            // retired the dismissal flag is set at build, and layout must
            // still wait for Play like it did behind the card.
            if (!s.StoreOpen && !store.LayoutMode && _startCardDismissed
                && (_menu21 == null || !_menu21.gameObject.activeSelf)) EnterLayout();

            // Rep dots + trend.
            int lit = Mathf.Clamp(Mathf.RoundToInt(s.Rep / 20f), 0, 5);
            for (int i = 0; i < _repDots.Length; i++)
                if (_repDots[i] != null) _repDots[i].color = i < lit ? Palette.Gold : new Color(0, 0, 0, 0.3f);
            float trend = s.RepTrend;
            _rep.text = $"Rep {s.Rep:0}%" + (trend > 0.5f ? " · rising" : trend < -0.5f ? " · falling" : "");

            // Build tray (house motion style: 180 ms ease-out slide, no pops).
            bool showBar = store.LayoutMode && _open == SheetKind.None && _visiting == null;
            if (showBar && !_layoutBar.gameObject.activeSelf) { _layoutBar.gameObject.SetActive(true); _traySlide = 0f; }
            if (!showBar && _layoutBar.gameObject.activeSelf && _traySlide <= 0f) _layoutBar.gameObject.SetActive(false);
            if (showBar || (_layoutBar != null && _layoutBar.gameObject.activeSelf))
            {
                _traySlide = Mathf.Clamp01(_traySlide + (showBar ? dt : -dt) / 0.18f);
                float e = 1f - Mathf.Pow(1f - _traySlide, 3f);
                var ap = _layoutBar.anchoredPosition;
                ap.y = Mathf.Lerp(-486f, 16f, e);
                _layoutBar.anchoredPosition = ap;
                if (!showBar && _traySlide <= 0f) _layoutBar.gameObject.SetActive(false);
            }
            game.BuildPaused = showBar;
            if (_shakeCard != null && _shakeT > 0)
            {
                _shakeT -= dt;
                var ap = _shakeCard.anchoredPosition;
                ap.x = _shakeHomeX + Mathf.Sin(_shakeT * 60f) * 10f * Mathf.Clamp01(_shakeT * 3f);
                _shakeCard.anchoredPosition = ap;
                if (_shakeT <= 0) { ap.x = _shakeHomeX; _shakeCard.anchoredPosition = ap; _shakeCard = null; }
            }
            if (_ftueRoot != null)
            {
                var ap = _ftueRoot.anchoredPosition;
                float want = showBar ? 604f : 362f;
                if (!Mathf.Approximately(ap.y, want)) _ftueRoot.anchoredPosition = new Vector2(ap.x, want);
            }
            if (showBar)
            {
                string key = store.LayoutVersion + "|" + _trayTab + "|" + s.Cash + "|" + s.Shelves.Count + "|" + s.PlacedDecor.Count
                    + "|" + s.HasRegister + "|" + s.RegisterPlaced + "|" + s.SetupDone // RB-2.8.1: register/decor-lock states
                    + "|" + s.Sandbox.SectionsMask + "|" + store.PreviewSection
                    + "|" + s.Sandbox.ParkingTier + "|" + s.SignTierNow + "|" + _previewParking + "|" + _previewSign // Phase 3 tiers
                    + "|" + s.Lights.Count + "|" + s.PlacedLightCount + "|" + s.Sandbox.LightingLevel; // Phase 4 lights
                if (key != _traySeenKey)
                {
                    _traySeenKey = key;
                    _layoutSeenVersion = store.LayoutVersion;
                    RefreshLayoutBar();
                }
                string reason; Color rc;
                if (store.GhostActive)
                {
                    reason = store.GhostReason ?? "Release to set it down there.";
                    rc = store.GhostReason == null ? Palette.Cream : new Color(1f, 0.62f, 0.55f);
                }
                else if (!s.StoreOpen)
                {
                    reason = s.OpenBlockReason() ?? "Ready — open the store!";
                    rc = s.OpenBlockReason() == null ? Palette.Cream : Palette.Gold;
                }
                else
                {
                    reason = store.SelectedShelf != null ? (store.SelectedShelf.Product != null ? store.SelectedShelf.Product.name : StoreSimulation.FixtureLabel(store.SelectedShelf.Fixture)) + " selected — drag it, or Rotate / To Tray. Tap it to choose goods."
                        : s.ValidateLayout() ?? "Layout is valid. Drag a shelf to move it.";
                    rc = Palette.Cream;
                }
                _layReason.text = reason;
                _layReason.color = rc;
                // Contextual Build bar (UI_ORGANIZATION_MAP §6): placing a ghost shows
                // 3 wide buttons (Place · Rotate · Cancel); browsing shows 5 wide buttons
                // (Rotate · To Tray · Quick · Restock · Done) — zero cramped wrapping!
                bool ghost = store.GhostActive;
                if (_layPlace.gameObject.activeSelf != ghost) _layPlace.gameObject.SetActive(ghost);
                if (_layCancel.gameObject.activeSelf != ghost) _layCancel.gameObject.SetActive(ghost);
                if (_layTray.gameObject.activeSelf != !ghost) _layTray.gameObject.SetActive(!ghost);
                if (_layQuick != null && _layQuick.gameObject.activeSelf != !ghost) _layQuick.gameObject.SetActive(!ghost);
                if (_layRestock != null && _layRestock.gameObject.activeSelf != !ghost) _layRestock.gameObject.SetActive(!ghost);
                if (_layDone.gameObject.activeSelf != !ghost) _layDone.gameObject.SetActive(!ghost);

                _layRotate.interactable = ghost || store.SelectedShelf != null;
                _layTray.interactable = store.SelectedShelf != null && store.GhostShelf == null;
                _layPlace.interactable = ghost && store.GhostReason == null;
                _layPlace.Highlight = _layPlace.interactable;
                _layCancel.interactable = ghost;
                if (_layRestock != null)
                {
                    var sel = store.SelectedShelf;
                    _layRestock.interactable = sel != null && HudLayout27.CanRestock(s, sel);
                    _layRestock.Highlight = _layRestock.interactable && sel != null && sel.Stock == 0;
                }
                _layDone.SetText(!s.StoreOpen ? "Open Store" : "Done \u2715");
                _layDone.interactable = s.StoreOpen || s.OpenBlockReason() == null;
                _layDone.Highlight = _layDone.interactable;
            }

            UpdateRevamp27(dt);
            UpdateBuild28(); // RB-2.8 (#13): long-press fixture popup
        }
    }
}
