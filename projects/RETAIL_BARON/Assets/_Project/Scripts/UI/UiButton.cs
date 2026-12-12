using UnityEngine;
using UnityEngine.Events;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>Button with a squash-on-press, a lip that disappears when pressed, and enabled/disabled styling.</summary>
    public class UiButton : Button
    {
        public Image Face { get; private set; }
        public Image Lip { get; private set; }
        public Text Title { get; private set; }
        Color _face;
        RectTransform _faceRt;
        float _press;
        bool _down;
        public bool Highlight; // gold glow pulse for "you can afford this, do it"

        public void Setup(Image face, Image lip, Text title, Color faceColor, UnityAction onClick)
        {
            Face = face; Lip = lip; Title = title; _face = faceColor; _faceRt = face.rectTransform;
            targetGraphic = face;
            transition = Transition.None;
            if (onClick != null) this.onClick.AddListener(onClick);
        }

        public void SetColor(Color c)
        {
            _face = c;
            Lip.color = Color.Lerp(c, Color.black, 0.35f);
        }

        public void SetText(string t) { if (Title.text != t) Title.text = t; }

        public override void OnPointerDown(UnityEngine.EventSystems.PointerEventData e) { base.OnPointerDown(e); _down = true; }
        public override void OnPointerUp(UnityEngine.EventSystems.PointerEventData e) { base.OnPointerUp(e); _down = false; }

        void Update()
        {
            if (Face == null) return;
            _press = Mathf.MoveTowards(_press, _down && interactable ? 1 : 0, Time.unscaledDeltaTime * 14f);
            _faceRt.offsetMin = new Vector2(0, 6 - 5 * _press);
            _faceRt.offsetMax = new Vector2(0, -5 * _press);
            var c = interactable ? _face : Color.Lerp(_face, Palette.Disabled, 0.75f);
            if (interactable && Highlight) c = Color.Lerp(c, Color.white, 0.12f + 0.12f * Mathf.Sin(Time.unscaledTime * 5f));
            Face.color = c;
            Title.color = interactable ? Color.white : new Color(1, 1, 1, 0.6f);
        }
    }
}
