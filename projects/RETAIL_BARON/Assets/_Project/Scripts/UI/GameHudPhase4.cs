using RetailBaron.Data;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using UnityEngine;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>
    /// RB-2.8.2 Phase 4 HUD: the Build → Lights tray (summary card +
    /// pendant / Crown sconce / chandelier / lamp-post buy cards, each
    /// stating cost, Rep and footfall plainly, plus owned Move/Sell
    /// cards) and the tap-a-light popup. The demand pill + explain sheet
    /// carry the lighting line (GameHudPhase3).
    /// </summary>
    public partial class GameHud
    {
        RectTransform _lightPopup;
        Text _lightTitle, _lightSub, _lightSell;
        LightFixture _popupLight;
        bool _lightHooked;

        void TickPhase4Hud()
        {
            if (store != null && !_lightHooked)
            {
                store.LightTapped += OnLightTapped;
                _lightHooked = true;
            }
            if (_lightPopup != null && _lightPopup.gameObject.activeSelf
                && (store == null || !store.LayoutMode || store.GhostActive
                    || _popupLight == null || !game.Sim.Lights.Contains(_popupLight)))
                HideLightPopup();
        }

        // ------------------------------------------------------------ tray
        void LightingTrayCards(StoreSimulation s)
        {
            float footfall = (s.DemandNow().LightingFactor - 1f) * 100f;
            TrayCard(Palette.GoldDeep, "L", Phase4Art.Icon("chandelier"),
                "Store Lighting",
                $"{s.LightingGrade} · {s.LightingCoverage01 * 100f:0}% lit",
                $"+{s.LightingRepRating} Rep · +{footfall:0.0}% footfall",
                "Why?", () =>
                {
                    Toast("Lights raise Reputation and footfall. Unlit is fine — " +
                        "every pendant, sconce and chandelier just makes the store warmer.",
                        Palette.GoldDeep, true);
                    AudioDirector.Instance?.Play(Sfx.Tap);
                }, true);

            foreach (var def in LightingCatalog.Defs)
            {
                var d = def;
                string block = s.LightBlockReason(d.kind);
                string btnLabel = block == null ? "Buy"
                    : s.Cash < d.cost ? "Need " + UiKit.Money(d.cost)
                    : s.FirstFreeLightAnchor(d.kind) < 0 ? "All Full"
                    : "Locked";
                RectTransform card = null;
                card = TrayCard(Palette.Candy, d.name.Substring(0, 1),
                    Phase4Art.LightIcon(d.kind), d.name,
                    UiKit.Money(d.cost) + " · " + s.LightPreview(d.kind),
                    d.blurb,
                    btnLabel,
                    () =>
                    {
                        if (s.TryBuyLight(d.kind, out var why))
                        {
                            var f = s.Lights[s.Lights.Count - 1];
                            store.BeginPlaceLight(f);
                            Toast(d.name + " bought — tap a glowing anchor to hang it",
                                Palette.GoldDeep, true);
                            AudioDirector.Instance?.Play(Sfx.Purchase);
                            _traySeenKey = "";
                        }
                        else
                        {
                            Toast(why ?? "Can't buy that yet",
                                new Color(1f, 0.62f, 0.55f), true);
                            Feedback(false);
                            ShakeCard(card);
                        }
                    }, block == null);
            }

            foreach (var f in s.Lights)
            {
                var fixture = f;
                TrayCardCore(Palette.Brass, fixture.Def.name.Substring(0, 1),
                    Phase4Art.LightIcon(fixture.Kind), fixture.Def.name,
                    fixture.placed ? "Hanging · +" + fixture.Def.repValue + " Rep"
                                   : "OWNED · in tray",
                    fixture.Def.blurb,
                    fixture.placed ? "Move" : "Place",
                    () => store.BeginPlaceLight(fixture), true,
                    "Sell +" + UiKit.Money(fixture.Def.Refund),
                    () => SellLightWithFeedback(fixture));
            }
        }

        void SellLightWithFeedback(LightFixture f)
        {
            string name = f.Def.name;
            int refund = f.Def.Refund;
            if (game.Sim.TrySellLight(f, out var why))
            {
                _traySeenKey = "";
                Toast($"Sold the {name} +{UiKit.Money(refund)}", Palette.Go);
                AudioDirector.Instance?.Play(Sfx.Purchase);
                game.Save();
            }
            else
            {
                Toast(why ?? "Can't sell that", new Color(1f, 0.62f, 0.55f), true);
                Feedback(false);
            }
        }

        // ------------------------------------------------------------ tap popup
        void OnLightTapped(LightFixture f)
        {
            if (_lightPopup == null) BuildLightPopup();
            _popupLight = f;
            RefreshLightPopup();
            _lightPopup.gameObject.SetActive(true);
            AudioDirector.Instance?.Play(Sfx.Tap);
            Feedback(true, false);
        }

        void BuildLightPopup()
        {
            var panel = UiKit.Panel("LightPopup", _canvas.transform, Palette.Cream);
            _lightPopup = panel.rectTransform;
            _lightPopup.Anchor(new Vector2(0.5f, 0), new Vector2(0.5f, 0),
                new Vector2(0.5f, 0), new Vector2(0, 560), new Vector2(760, 300));
            UiKit.Shadow(panel, 10, 0.5f);
            _lightTitle = UiKit.Label("T", _lightPopup, "", 40, Palette.InkNavy, true,
                TextAnchor.MiddleCenter);
            _lightTitle.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1),
                new Vector2(0.5f, 1), new Vector2(0, -14), new Vector2(-40, 58));
            _lightSub = UiKit.Label("S", _lightPopup, "", 29, Palette.InkNavySoft, false,
                TextAnchor.MiddleCenter);
            _lightSub.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1),
                new Vector2(0.5f, 1), new Vector2(0, -76), new Vector2(-40, 44));
            var row = UiKit.Rect("Row", _lightPopup);
            row.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0),
                new Vector2(0, 18), new Vector2(-36, 120));
            UiKit.HStack(row, 12);
            UiKit.Button("Move", row, "Move", Palette.GoldDeep, () =>
            {
                var f = _popupLight; HideLightPopup();
                if (f != null) store.BeginPlaceLight(f);
            }, 34);
            UiKit.Button("Lift", row, "To Tray", Palette.MaroonBright, () =>
            {
                var f = _popupLight; HideLightPopup();
                if (f != null) { game.Sim.UnplaceLight(f); _traySeenKey = ""; game.Save(); }
            }, 34);
            var sell = UiKit.Button("Sell", row, "Sell", Palette.Candy, () =>
            {
                var f = _popupLight; HideLightPopup();
                if (f != null) SellLightWithFeedback(f);
            }, 34);
            _lightSell = sell.GetComponentInChildren<Text>();
            var close = UiKit.Button("Close", _lightPopup, "✕", Palette.Cream,
                HideLightPopup, 34);
            ((RectTransform)close.transform).Anchor(new Vector2(1, 1), new Vector2(1, 1),
                new Vector2(1, 1), new Vector2(-12, -12), new Vector2(84, 84));
            _lightPopup.gameObject.SetActive(false);
        }

        void RefreshLightPopup()
        {
            var s = game.Sim;
            var f = _popupLight;
            if (f == null || !s.Lights.Contains(f)) { HideLightPopup(); return; }
            _lightTitle.text = f.Def.name;
            _lightSub.text = $"+{f.Def.repValue} Rep · {s.LightingGrade.ToLowerInvariant()} " +
                $"({s.LightingCoverage01 * 100f:0}% lit)";
            if (_lightSell != null) _lightSell.text = "Sell +" + UiKit.Money(f.Def.Refund);
        }

        void HideLightPopup()
        {
            _popupLight = null;
            if (_lightPopup != null) _lightPopup.gameObject.SetActive(false);
        }
    }
}
