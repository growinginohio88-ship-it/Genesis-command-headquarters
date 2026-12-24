using System.Collections.Generic;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>
    /// RB-2.7 (workstream 5, issues #9/#10) — HUD half of the playable-Baron loop.
    /// Built and ticked through two marked hook lines in GameHudRevamp27.cs
    /// (BuildBaron27 from BuildRevamp27, UpdateBaron27 from UpdateRevamp27); the
    /// dock itself stands down in Baron mode via one marked hook in GameHud.cs,
    /// so this file's carry bar owns the bottom lane at the dock's own height —
    /// no layout jump (UI_ORGANIZATION_MAP §8: the carry bar IS the bottom bar
    /// while carrying).
    ///
    /// Entry points (kid-readable, icon + word):
    ///  • the big teal BE THE BARON button floating above the dock, and
    ///  • tapping the Baron in the world (StoreView's BaronTapped event), and
    ///  • tapping the Baron medallion's card is unchanged (rank/outfit card) —
    ///    the mode itself is entered from the two entries above.
    ///
    /// In the mode the bar reads: [what's happening] [WAREHOUSE] [STOCK IT]
    /// [DROP] [EXIT]. STOCK IT is only live while the Baron stands at a shelf
    /// that takes his box (StoreView.BaronStockTarget) — a refused tap explains
    /// itself, never a dead button. At the warehouse with empty hands, a picker
    /// row of product buttons appears (picture-word cards: name + boxes ready);
    /// walking up empty-handed also auto-claims the default box (the emptiest
    /// shelf's product) so the loop never stalls on the picker.
    /// </summary>
    public partial class GameHud
    {
        RectTransform _baronBar27, _baronPicker27;
        UiButton _beBaron27, _stockIt27, _dropBox27, _exitBaron27, _toWarehouse27;
        Text _baronInfo27, _baronPickerTitle27;
        readonly List<UiButton> _pickerBtns27 = new List<UiButton>();
        string _pickerKey27 = "";
        bool _baronHooked27;

        void BuildBaron27()
        {
            // ---- BE THE BARON: on-brand Baron Deco gold pill tucked neatly above the dock lane.
            _beBaron27 = UiKit.Button("BeBaron27", _safe, "\u2605  BE THE BARON", Palette.Gold, () =>
            {
                if (store != null && store.EnterBaronMode()) { Feedback(true, false); }
                else Feedback(false, false);
            }, 34);
            ((RectTransform)_beBaron27.transform).Anchor(new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 236), new Vector2(430, 88));
            UiKit.Shadow(_beBaron27.Lip, 5, 0.42f);
            _beBaron27.Highlight = true; // subtle pulse — signature playable loop

            // ---- The Baron bar: same lane and height as the dock it replaces.
            var bar = UiKit.Panel("BaronBar27", _safe, Palette.Maroon.WithA(0.97f));
            UiKit.Shadow(bar, 4);
            _baronBar27 = bar.rectTransform;
            _baronBar27.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 16), new Vector2(-32, 208));

            _baronInfo27 = UiKit.Label("Info", _baronBar27, "", 34, Palette.Cream, true);
            _baronInfo27.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(28, -10), new Vector2(-56, 62));
            _baronInfo27.resizeTextForBestFit = true; _baronInfo27.resizeTextMinSize = 22; _baronInfo27.resizeTextMaxSize = 34;

            _toWarehouse27 = UiKit.Button("ToWarehouse", _baronBar27, "WAREHOUSE", Palette.GoldDeep, () => { store?.BaronGoToWarehouse(); Feedback(true, false); }, 30);
            ((RectTransform)_toWarehouse27.transform).Anchor(new Vector2(0, 0), new Vector2(0.25f, 0), new Vector2(0, 0), new Vector2(20, 18), new Vector2(-28, 104));

            _stockIt27 = UiKit.Button("StockIt", _baronBar27, "STOCK IT", Palette.Go, () =>
            {
                int n = store != null ? store.BaronStockIt() : 0;
                if (n > 0) Feedback(true, false); else Feedback(false, false);
            }, 36);
            ((RectTransform)_stockIt27.transform).Anchor(new Vector2(0.25f, 0), new Vector2(0.58f, 0), new Vector2(0, 0), new Vector2(8, 18), new Vector2(-16, 104));
            _stockIt27.OnRefused = () =>
            {
                var s = game != null ? game.Sim : null;
                Toast(store != null && !store.BaronBox.Carrying
                    ? "Pick up a box at the warehouse first!"
                    : s != null && store != null && store.BaronStockTarget() == null
                        ? "Walk the Baron to a shelf that sells " + (store.BaronCarryProduct != null ? store.BaronCarryProduct.name : "these goods")
                        : "That shelf is full — nice!", Palette.InkNavySoft, true);
                Feedback(false, false);
            };

            _dropBox27 = UiKit.Button("DropBox", _baronBar27, "DROP", Palette.Cream, () =>
            {
                store?.BaronDrop();
                Toast("Box dropped — the goods stay in the warehouse", Palette.InkNavySoft, true);
                Feedback(true, false);
            }, 30);
            ((RectTransform)_dropBox27.transform).Anchor(new Vector2(0.58f, 0), new Vector2(0.79f, 0), new Vector2(0, 0), new Vector2(8, 18), new Vector2(-16, 104));

            _exitBaron27 = UiKit.Button("ExitBaron", _baronBar27, "EXIT", Palette.Candy, () => { store?.ExitBaronMode(); Feedback(true, false); }, 30);
            ((RectTransform)_exitBaron27.transform).Anchor(new Vector2(0.79f, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(8, 18), new Vector2(-28, 104));

            // ---- Warehouse picker: a row above the Baron bar, rebuilt when the
            // carryable product set changes.
            var pick = UiKit.Panel("BaronPicker27", _safe, Palette.Cream);
            UiKit.Shadow(pick, 6);
            _baronPicker27 = pick.rectTransform;
            _baronPicker27.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 240), new Vector2(-48, 190));
            _baronPickerTitle27 = UiKit.Label("Title", _baronPicker27, "Pick a box:", 32, Palette.InkNavy, true);
            _baronPickerTitle27.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(24, -8), new Vector2(-48, 52));

            _baronBar27.gameObject.SetActive(false);
            _baronPicker27.gameObject.SetActive(false);
            _beBaron27.gameObject.SetActive(false);
        }

        void HookBaron27()
        {
            if (_baronHooked27 || store == null) return;
            _baronHooked27 = true;
            store.BaronTapped += () =>
            {
                // POLISH #2 (D6 residual): the BE THE BARON button and the
                // picker stand down while the tour card is up (POLISH #1) —
                // the world tap on the Baron himself now does too, so a
                // mid-tour tap can't enter Baron mode and vanish the dock
                // the tour's early steps point at. Same condition as
                // UpdateBaron27's tutUp.
                if (_tutStep27 >= 0 && _tutCard27 != null && _tutCard27.gameObject.activeSelf) return;
                if (store.EnterBaronMode()) Feedback(true, false);
            };
            store.BaronStocked += (shelf, units) =>
            {
                Toast($"+{units} {shelf.Product.name} — stocked by the Baron!", Palette.Go);
            };
            store.BaronArrivedWarehouse += () =>
            {
                if (store.BaronBox.Carrying)
                    Toast($"Got the {store.BaronCarryProduct?.name} — take it to its shelf!", Palette.GoldDeep);
            };
        }

        void UpdateBaron27(StoreSimulation s, float dt)
        {
            if (store == null || _beBaron27 == null) return;
            HookBaron27();
            bool inMode = store.BaronMode;
            bool menuUp = _menu21 != null && _menu21.gameObject.activeSelf;
            // POLISH #1 (D6): the tutorial card (y≈236, h190) owns the band the
            // BE THE BARON button (y≈248) and the warehouse picker (y≈240) sit
            // in — while the tour is up, both stand down (tutorial takes
            // precedence; Baron-mode entry is not part of the tour).
            bool tutUp = _tutStep27 >= 0 && _tutCard27 != null && _tutCard27.gameObject.activeSelf;
            bool showBe = !inMode && !menuUp && !tutUp && _visiting == null && _open == SheetKind.None && !store.LayoutMode;
            if (_beBaron27.gameObject.activeSelf != showBe) _beBaron27.gameObject.SetActive(showBe);
            bool showBar = inMode && _open == SheetKind.None; // a sheet (e.g. Settings) owns the bottom lane while it is up
            if (_baronBar27.gameObject.activeSelf != showBar) _baronBar27.gameObject.SetActive(showBar);
            if (!inMode)
            {
                if (_baronPicker27.gameObject.activeSelf) _baronPicker27.gameObject.SetActive(false);
                return;
            }

            // POLISH #1 (D2): keep the claim honest while the bar is up — if
            // staff automation drained the claimed product, the claim (and
            // therefore the ×N below and the box in the Baron's hands) shrinks
            // or clears NOW, not at the next stock attempt.
            store.RevalidateBaronClaim();

            // What's happening, in one short line a kid can read.
            var carry = store.BaronCarryProduct;
            var target = store.BaronStockTarget();
            _baronInfo27.text = store.BaronBox.Carrying
                ? target != null
                    ? $"{carry?.name} ×{store.BaronBox.Units} — STOCK IT!"
                    : $"{carry?.name} ×{store.BaronBox.Units} — walk to its shelf"
                : store.BaronNearWarehouse
                    ? "The warehouse! Pick a box below"
                    : "Drag to walk — the warehouse is at the back";
            _stockIt27.interactable = target != null;
            _stockIt27.Highlight = target != null;
            _dropBox27.interactable = store.BaronBox.Carrying;
            _toWarehouse27.Highlight = !store.BaronBox.Carrying && !store.BaronNearWarehouse;

            // Picker: only at the warehouse, only with empty hands, and never
            // under the tutorial card (POLISH #1, D6 — same band, y≈240).
            bool showPicker = !store.BaronBox.Carrying && store.BaronNearWarehouse && _open == SheetKind.None && !tutUp;
            if (_baronPicker27.gameObject.activeSelf != showPicker) _baronPicker27.gameObject.SetActive(showPicker);
            if (showPicker) RefreshBaronPicker27(s);
        }

        void RefreshBaronPicker27(StoreSimulation s)
        {
            var products = s.BaronCarryProducts();
            var key = "";
            foreach (var p in products) key += p.id + ":" + s.Warehouse.Ready(p.id) + ";";
            if (key == _pickerKey27) return;
            _pickerKey27 = key;
            foreach (var b in _pickerBtns27) Destroy(b.gameObject);
            _pickerBtns27.Clear();
            if (products.Count == 0)
            {
                _baronPickerTitle27.text = "No boxes ready — order more in STOCK";
                return;
            }
            _baronPickerTitle27.text = "Pick a box:";
            float w = Mathf.Min(300f, (1080f - 48f - (products.Count + 1) * 12f) / Mathf.Max(1, products.Count));
            for (int i = 0; i < products.Count; i++)
            {
                var p = products[i];
                var btn = UiKit.Button("Pick_" + p.id, _baronPicker27, $"{p.name} ×{s.Warehouse.Ready(p.id)}", Palette.GoldDeep, () =>
                {
                    if (store != null && store.BaronPickUp(p) > 0)
                    {
                        Toast($"Carrying {p.name} — off to its shelf!", Palette.GoldDeep);
                        Feedback(true, false);
                    }
                    else Feedback(false, false);
                }, 28);
                ((RectTransform)btn.transform).Anchor(new Vector2(0, 0), new Vector2(0, 0), new Vector2(0, 0),
                    new Vector2(24 + i * (w + 12), 20), new Vector2(w, 104));
                _pickerBtns27.Add(btn);
            }
        }
    }
}
