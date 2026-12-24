using System;
using RetailBaron.Feel;
using UnityEngine;
using UnityEngine.Events;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>Button with a squash-on-press, a lip that disappears when pressed, and enabled/disabled styling.
    /// RB-2.8.1: face, gold rim and gloss move as one group over the lip — one silhouette,
    /// no skin sprite floating inside a differently-shaped backing.</summary>
    public class UiButton : Button
    {
        public Image Face { get; private set; }
        public Image Lip { get; private set; }
        public Image Rim { get; private set; }
        public Text Title { get; private set; }
        Color _face;
        RectTransform _groupRt;
        float _press;
        bool _down;
        public bool Highlight; // gold glow pulse for "you can afford this, do it"
        /// <summary>Optional reason-giving handler for a tap while disabled (e.g. a toast naming
        /// what's missing). When unset, a disabled tap still answers with error sound + warn haptic,
        /// so no button is ever a dead tap.</summary>
        public Action OnRefused;

        static float Luminance(Color c) => 0.299f * c.r + 0.587f * c.g + 0.114f * c.b;
        /// <summary>Trim colour for a face: burgundy on gold/cream faces, brass on dark ones.</summary>
        public static Color RimFor(Color face) => Luminance(face) > 0.55f ? Palette.BurgundyDeep : Palette.Brass;
        /// <summary>Title colour for a face: burgundy type on gold, cream type on burgundy/dark.</summary>
        public static Color TitleFor(Color face) => Luminance(face) > 0.55f ? Palette.BurgundyDeep : Palette.Cream;

        public void Setup(Image face, Image lip, Image rim, RectTransform group, Text title, Color faceColor, UnityAction onClick)
        {
            Face = face; Lip = lip; Rim = rim; Title = title; _face = faceColor; _groupRt = group;
            targetGraphic = face;
            transition = Transition.None;
            if (onClick != null) this.onClick.AddListener(onClick);
            ApplyColors(0f);
        }

        public void SetColor(Color c)
        {
            _face = c;
            Lip.color = Color.Lerp(c, Color.black, 0.45f);
            ApplyColors(0f);
        }

        public void SetText(string t) { if (Title.text != t) Title.text = t; }

        void ApplyColors(float highlightPulse)
        {
            if (Face == null) return;
            var c = interactable ? _face : Color.Lerp(_face, Palette.Disabled, 0.75f);
            if (interactable && Highlight) c = Color.Lerp(c, Color.white, highlightPulse);
            Face.color = c;
            if (Rim != null)
            {
                var rim = RimFor(_face);
                if (!interactable) rim = Color.Lerp(rim, Palette.Disabled, 0.6f);
                else if (Highlight) rim = Color.Lerp(rim, Palette.GoldBright, 0.35f + highlightPulse);
                Rim.color = rim;
            }
            var t = TitleFor(_face);
            Title.color = interactable ? t : new Color(t.r, t.g, t.b, 0.55f);
        }

        public override void OnPointerDown(UnityEngine.EventSystems.PointerEventData e)
        {
            base.OnPointerDown(e);
            _down = true;
            if (!interactable)
            {
                if (OnRefused != null) OnRefused();
                else { AudioDirector.Instance?.Play(Sfx.Error); Haptics.Play(Haptics.Pattern.DoubleTapWarn); }
            }
        }
        public override void OnPointerUp(UnityEngine.EventSystems.PointerEventData e) { base.OnPointerUp(e); _down = false; }

        void Update()
        {
            if (Face == null) return;
            _press = Mathf.MoveTowards(_press, _down && interactable ? 1 : 0, Time.unscaledDeltaTime * 14f);
            _groupRt.offsetMin = new Vector2(0, 6 - 5 * _press);
            _groupRt.offsetMax = new Vector2(0, -5 * _press);
            ApplyColors(0.10f + 0.10f * Mathf.Sin(Time.unscaledTime * 5f));
        }
    }
}
