using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.UI;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store;

namespace RetailBaron.UI
{
    /// <summary>
    /// RB-2.8 (#13) — the long-press fixture popup: hold a placed fixture in
    /// Build mode and it offers exactly what the design promises —
    /// Move · Turn · Sell — never separate modes. Move re-enters the ghost
    /// flow, Turn rotates in place, Sell refunds half the list price with
    /// the goods returned to the warehouse first (the sim conserves them).
    /// RB-2.8.1: the cash register is a fixture too (Mark's blank canvas),
    /// so the same popup serves it — Move re-enters the checkout ghost,
    /// Turn rotates the till in place, Sell goes through TrySellRegister
    /// and toasts its reason. The store view only long-presses shelves,
    /// so the register hold is detected here in the HUD (same 0.5 s still
    /// hold, same tap threshold, raycast for the Register tap target).
    /// </summary>
    public partial class GameHud
    {
        // RB-2.8 (#16): boot completes at Start — every Awake (GameLoop's
        // checkpoints included) has run by then, so the splash gate can
        // never be satisfied before the real work exists.
        void Start() { RetailBaron.Core.BootProgress.Complete(); }

        RectTransform _lpPopup28;
        Text _lpTitle28, _lpSub28, _lpSell28;
        Shelf _lpShelf28;
        bool _lpRegister28; // popup is serving the cash register, not a shelf
        bool _lpHooked28;
        // Register long-press tracking (HUD-side; see class summary).
        bool _regPressActive28, _regPressFired28;
        Vector2 _regPressPos28;
        float _regPressTime28;
        const float RegisterLongPressSecs28 = 0.5f;

        void BuildLongPress28()
        {
            // Canvas-level, like the modal: under _popups the panel rendered
            // beneath the Safe layer's FTUE/coach cards, which can still be
            // up when a long-press lands in Build mode (proof-frame finding,
            // Polish #2). A popup the player just summoned is the top thing.
            var panel = UiKit.Panel("LongPress28", _canvas.transform, Palette.Cream);
            _lpPopup28 = panel.rectTransform;
            _lpPopup28.Anchor(new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0.5f, 0), new Vector2(0, 560), new Vector2(760, 300));
            UiKit.Shadow(panel, 10, 0.5f);
            _lpTitle28 = UiKit.Label("T", _lpPopup28, "", 40, Palette.InkNavy, true, TextAnchor.MiddleCenter);
            _lpTitle28.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -14), new Vector2(-40, 58));
            _lpSub28 = UiKit.Label("S", _lpPopup28, "", 29, Palette.InkNavySoft, false, TextAnchor.MiddleCenter);
            _lpSub28.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), new Vector2(0, -76), new Vector2(-40, 44));
            var row = UiKit.Rect("Row", _lpPopup28);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 18), new Vector2(-36, 120));
            UiKit.HStack(row, 12);
            UiKit.Button("Move", row, "Move", Palette.GoldDeep, () =>
            {
                var sh = _lpShelf28; bool register = _lpRegister28; HideLongPress28();
                if (register) store.BeginPlaceCheckout();
                else if (sh != null) store.BeginPlaceShelf(sh);
            }, 34);
            UiKit.Button("Turn", row, "Turn", Palette.MaroonBright, () =>
            {
                if (_lpRegister28)
                {
                    // Rotate the till in place through the sim's own
                    // placement rule; a refusal (the line would run into a
                    // shelf) speaks plainly and nothing moves.
                    var sim = game.Sim;
                    if (sim.TryPlaceCheckout(sim.CheckoutGridX, sim.CheckoutGridZ, (sim.CheckoutRot + 1) % 4, out var why))
                    {
                        store.RefreshRegisterTransform();
                        _traySeenKey = "";
                        AudioDirector.Instance?.Play(Sfx.Tap);
                    }
                    else { Toast(why ?? "The register can't turn there", new Color(1f, 0.62f, 0.55f), true); Feedback(false); }
                    RefreshLongPress28();
                }
                else if (_lpShelf28 != null) { store.RotateGhostOrSelected(); AudioDirector.Instance?.Play(Sfx.Tap); RefreshLongPress28(); }
            }, 34);
            var sell = UiKit.Button("Sell", row, "Sell", Palette.Candy, () =>
            {
                var sh = _lpShelf28; bool register = _lpRegister28; HideLongPress28();
                if (register) { SellRegisterWithFeedback(); return; }
                if (sh == null) return;
                string name = sh.Product != null ? sh.Product.name : StoreSimulation.FixtureLabel(sh.Fixture);
                if (game.Sim.TrySellFixture(sh, out var why))
                {
                    store.RefreshLayoutVisuals();
                    _traySeenKey = "";
                    Toast($"Sold the {name} — goods back in the warehouse", Palette.Go);
                    AudioDirector.Instance?.Play(Sfx.Purchase);
                }
                else { Toast(why ?? "Can't sell that", new Color(1f, 0.62f, 0.55f), true); Feedback(false); }
            }, 34);
            _lpSell28 = sell.GetComponentInChildren<Text>();
            var close = UiKit.Button("Close", _lpPopup28, "✕", Palette.Cream, HideLongPress28, 34);
            ((RectTransform)close.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-12, -12), new Vector2(84, 84));
            _lpPopup28.gameObject.SetActive(false);
        }

        void RefreshLongPress28()
        {
            var s = game.Sim;
            if (_lpRegister28)
            {
                if (!s.HasRegister) { HideLongPress28(); return; }
                _lpTitle28.text = "Cash Register";
                _lpSub28.text = s.CheckoutBlockReason() ?? "Where shoppers pay · the till + queue";
                var rdef = s.FixtureDefOf(FixtureKind.CashRegister);
                if (_lpSell28 != null) _lpSell28.text = "Sell +" + UiKit.Money((rdef != null ? rdef.cost : StoreSimulation.CashRegisterPrice) / 2);
                return;
            }
            var sh = _lpShelf28;
            if (sh == null) { HideLongPress28(); return; }
            _lpTitle28.text = sh.Product != null ? sh.Product.name : StoreSimulation.FixtureLabel(sh.Fixture);
            _lpSub28.text = sh.Assigned
                ? $"{StoreSimulation.FixtureLabel(sh.Fixture)} · {sh.Stock}/{sh.MaxStock} stocked"
                : $"{StoreSimulation.FixtureLabel(sh.Fixture)} · empty — tap it to choose goods";
            var def = s.FixtureDefOf(sh.Fixture);
            if (_lpSell28 != null) _lpSell28.text = def != null ? $"Sell +{UiKit.Money(def.cost / 2)}" : "Sell";
        }

        void OnShelfLongPressed28(Shelf sh)
        {
            if (_lpPopup28 == null) BuildLongPress28();
            _lpShelf28 = sh;
            _lpRegister28 = false;
            RefreshLongPress28();
            _lpPopup28.gameObject.SetActive(true);
            AudioDirector.Instance?.Play(Sfx.Tap);
            Feedback(true, false);
        }

        void OnRegisterLongPressed28()
        {
            if (_lpPopup28 == null) BuildLongPress28();
            _lpShelf28 = null;
            _lpRegister28 = true;
            RefreshLongPress28();
            _lpPopup28.gameObject.SetActive(true);
            AudioDirector.Instance?.Play(Sfx.Tap);
            Feedback(true, false);
        }

        void HideLongPress28()
        {
            _lpShelf28 = null;
            _lpRegister28 = false;
            if (_lpPopup28 != null) _lpPopup28.gameObject.SetActive(false);
        }

        bool RaycastRegister28(Vector2 screen)
        {
            var cam = store != null ? store.cam : null;
            if (cam == null) return false;
            var ray = cam.ScreenPointToRay(screen);
            if (!Physics.Raycast(ray, out var hit, 200f)) return false;
            var tap = hit.collider.GetComponentInParent<TapTarget>();
            return tap != null && tap.kind == TapTarget.Kind.Register;
        }

        /// <summary>RB-2.8.1: the register's long-press. Mirrors the store
        /// view's shelf hold (0.5 s, still within the tap threshold, Build
        /// mode, no ghost in hand, press not over UI) so both fixtures
        /// answer the same gesture. The release tap still reaches the
        /// store view (it only deselects), and the popup stays up.</summary>
        void PollRegisterLongPress28()
        {
            var pointer = Pointer.current;
            if (pointer == null || store == null || game == null || game.Sim == null) return;
            var s = game.Sim;
            bool eligible = store.LayoutMode && !store.GhostActive && s.HasRegister && s.RegisterPlaced
                && (_menu21 == null || !_menu21.gameObject.activeSelf);
            if (!eligible) { _regPressActive28 = false; return; }
            var pos = pointer.position.ReadValue();
            if (pointer.press.wasPressedThisFrame)
            {
                _regPressFired28 = false;
                _regPressActive28 = !StoreView.UiBlocks(pos)
                    && !(EventSystem.current != null && EventSystem.current.IsPointerOverGameObject())
                    && RaycastRegister28(pos);
                _regPressPos28 = pos;
                _regPressTime28 = Time.unscaledTime;
            }
            if (_regPressActive28 && pointer.press.isPressed && !_regPressFired28)
            {
                if (!CameraMath.IsTap(Vector2.Distance(pos, _regPressPos28))) _regPressActive28 = false;
                else if (Time.unscaledTime - _regPressTime28 >= RegisterLongPressSecs28)
                {
                    _regPressFired28 = true;
                    OnRegisterLongPressed28();
                }
            }
            if (pointer.press.wasReleasedThisFrame) _regPressActive28 = false;
        }

        void UpdateBuild28()
        {
            if (store != null && !_lpHooked28)
            {
                store.ShelfLongPressed += OnShelfLongPressed28;
                _lpHooked28 = true;
            }
            PollRegisterLongPress28();
            // The popup lives only in Build mode, with no ghost in hand,
            // and only while its fixture still exists.
            if (_lpPopup28 != null && _lpPopup28.gameObject.activeSelf
                && (store == null || !store.LayoutMode || store.GhostActive
                    || (_lpRegister28 && !game.Sim.HasRegister)
                    || (!_lpRegister28 && (_lpShelf28 == null || !game.Sim.Shelves.Contains(_lpShelf28)))))
                HideLongPress28();
            // The Sandbox music choice reaches the audio director.
            if (AudioDirector.Instance != null && game != null && game.Sim != null)
                AudioDirector.Instance.MusicChoice28 = game.Sim.Sandbox.MusicChoice;
        }
    }
}
