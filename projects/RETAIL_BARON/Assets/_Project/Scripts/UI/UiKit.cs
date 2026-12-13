using System;
using UnityEngine;
using UnityEngine.Events;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>Colours from RB_MasterPalette.json ("Gilded Toybox"). Colour law: gold = progress/reward,
    /// baron red = player brand/urgency, cyan = info, green = go, magenta = Voltage only.</summary>
    public static class Palette
    {
        public static readonly Color InkNavy = Hex("#0B1120");
        public static readonly Color InkNavySoft = Hex("#18233A");
        public static readonly Color BaronRed = Hex("#7F1D1D");
        public static readonly Color BaronRedBright = Hex("#DC2626");
        public static readonly Color Gold = Hex("#FACC15");
        public static readonly Color GoldDeep = Hex("#D9A406");
        public static readonly Color Cyan = Hex("#38BDF8");
        public static readonly Color VoltageCyan = Hex("#22D3EE");
        public static readonly Color VoltageMagenta = Hex("#D946EF");
        public static readonly Color PageQuillOrange = Hex("#B45309");
        public static readonly Color BloomPink = Hex("#F472B6");
        public static readonly Color BloomLeaf = Hex("#166534");
        public static readonly Color Cream = Hex("#F3EAD8");
        public static readonly Color Walnut = Hex("#6B4632");
        public static readonly Color Go = Hex("#22C55E");
        public static readonly Color Muted = Hex("#94A3B8");
        public static readonly Color Disabled = Hex("#475569");

        public static Color Hex(string h) => ColorUtility.TryParseHtmlString(h, out var c) ? c : Color.magenta;
        public static Color WithA(this Color c, float a) { c.a = a; return c; }
    }

    /// <summary>
    /// Builds the HUD's pieces from code: rounded cards, labels, buttons with press feedback, progress bars.
    /// No prefabs, so the HUD works in a fresh project. Swap in designed sprites later by setting <see cref="RoundSprite"/>.
    /// </summary>
    public static class UiKit
    {
        public static Font Display;   // Baloo 2: headings and numbers
        public static Font Body;      // Nunito: labels
        static Sprite _round, _pill, _circle;

        public static void Init(Font display, Font body)
        {
            var fallback = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            Display = display != null ? display : fallback;
            Body = body != null ? body : Display;
        }

        /// <summary>A white rounded rectangle, 9-sliced, generated once.</summary>
        public static Sprite RoundSprite => _round != null ? _round : (_round = MakeRounded(64, 22));
        public static Sprite PillSprite => _pill != null ? _pill : (_pill = MakeRounded(64, 31));
        public static Sprite CircleSprite => _circle != null ? _circle : (_circle = MakeRounded(64, 32, false));

        static Sprite MakeRounded(int size, int radius, bool slice = true)
        {
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
            var px = new Color32[size * size];
            for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++)
                {
                    float cx = Mathf.Clamp(x + 0.5f, radius, size - radius);
                    float cy = Mathf.Clamp(y + 0.5f, radius, size - radius);
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(cx, cy));
                    byte a = (byte)(Mathf.Clamp01(radius - d + 0.5f) * 255);
                    px[y * size + x] = new Color32(255, 255, 255, a);
                }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            var border = slice ? new Vector4(radius, radius, radius, radius) : Vector4.zero;
            return Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), 100, 0, SpriteMeshType.FullRect, border);
        }

        // ------------------------------------------------------------------ layout helpers
        public static RectTransform Rect(string name, Transform parent)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            go.layer = 5; // UI
            return (RectTransform)go.transform;
        }

        public static RectTransform Anchor(this RectTransform rt, Vector2 min, Vector2 max, Vector2 pivot, Vector2 pos, Vector2 size)
        {
            rt.anchorMin = min; rt.anchorMax = max; rt.pivot = pivot;
            rt.anchoredPosition = pos; rt.sizeDelta = size;
            return rt;
        }

        public static RectTransform Stretch(this RectTransform rt, float l = 0, float r = 0, float t = 0, float b = 0)
        {
            rt.anchorMin = Vector2.zero; rt.anchorMax = Vector2.one; rt.pivot = new Vector2(0.5f, 0.5f);
            rt.offsetMin = new Vector2(l, b); rt.offsetMax = new Vector2(-r, -t);
            return rt;
        }

        public static Image Panel(string name, Transform parent, Color color, Sprite sprite = null)
        {
            var rt = Rect(name, parent);
            var img = rt.gameObject.AddComponent<Image>();
            img.sprite = sprite ?? RoundSprite;
            img.type = Image.Type.Sliced;
            img.color = color;
            return img;
        }

        public static void Shadow(Graphic g, float dist = 4f, float alpha = 0.35f)
        {
            var s = g.gameObject.AddComponent<Shadow>();
            s.effectColor = new Color(0, 0, 0, alpha);
            s.effectDistance = new Vector2(0, -dist);
        }

        public static Text Label(string name, Transform parent, string text, int size, Color color, bool display = false, TextAnchor align = TextAnchor.MiddleLeft)
        {
            var rt = Rect(name, parent);
            var t = rt.gameObject.AddComponent<Text>();
            t.font = display ? Display : Body;
            t.fontSize = size;
            t.color = color;
            t.alignment = align;
            t.text = text;
            t.raycastTarget = false;
            t.horizontalOverflow = HorizontalWrapMode.Wrap;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            t.supportRichText = true;
            return t;
        }

        public static LayoutElement Size(this Component c, float prefH = -1, float prefW = -1, float flexW = -1)
        {
            // Not `??`: in the Editor GetComponent returns a "fake null" object that `??` treats as real.
            var le = c.GetComponent<LayoutElement>();
            if (le == null) le = c.gameObject.AddComponent<LayoutElement>();
            if (prefH >= 0) { le.preferredHeight = prefH; le.minHeight = prefH; }
            if (prefW >= 0) { le.preferredWidth = prefW; le.minWidth = prefW; }
            if (flexW >= 0) le.flexibleWidth = flexW;
            return le;
        }

        public static VerticalLayoutGroup VStack(Component c, float spacing, int pad = 0, TextAnchor align = TextAnchor.UpperCenter)
        {
            var v = c.gameObject.AddComponent<VerticalLayoutGroup>();
            v.spacing = spacing; v.padding = new RectOffset(pad, pad, pad, pad); v.childAlignment = align;
            v.childControlWidth = true; v.childControlHeight = true;
            v.childForceExpandWidth = true; v.childForceExpandHeight = false;
            return v;
        }

        public static HorizontalLayoutGroup HStack(Component c, float spacing, int pad = 0, TextAnchor align = TextAnchor.MiddleCenter)
        {
            var h = c.gameObject.AddComponent<HorizontalLayoutGroup>();
            h.spacing = spacing; h.padding = new RectOffset(pad, pad, pad, pad); h.childAlignment = align;
            h.childControlWidth = true; h.childControlHeight = true;
            h.childForceExpandWidth = true; h.childForceExpandHeight = true;
            return h;
        }

        /// <summary>A chunky button: coloured face, a darker lip underneath, title and optional price line.</summary>
        public static UiButton Button(string name, Transform parent, string title, Color face, UnityAction onClick, int titleSize = 30)
        {
            var root = Rect(name, parent);
            var lip = Panel("Lip", root, Color.Lerp(face, Color.black, 0.35f));
            lip.rectTransform.Stretch(0, 0, 6, 0);
            var faceImg = Panel("Face", root, face);
            faceImg.rectTransform.Stretch(0, 0, 0, 6);
            var title_ = Label("Title", faceImg.transform, title, titleSize, Color.white, true, TextAnchor.MiddleCenter);
            title_.rectTransform.Stretch(10, 10, 4, 4);
            var b = root.gameObject.AddComponent<UiButton>();
            b.Setup(faceImg, lip, title_, face, onClick);
            return b;
        }

        /// <summary>A rounded progress bar. Returns the fill image; set fillAmount 0..1.</summary>
        public static Image Bar(string name, Transform parent, Color back, Color fill, out RectTransform root)
        {
            var bg = Panel(name, parent, back, PillSprite);
            root = bg.rectTransform;
            var f = Panel("Fill", bg.transform, fill, PillSprite);
            f.rectTransform.Stretch(3, 3, 3, 3);
            f.type = Image.Type.Filled; // filled + sliced isn't supported, so the fill uses a stretched pill
            f.fillMethod = Image.FillMethod.Horizontal;
            f.fillOrigin = 0;
            f.fillAmount = 0;
            return f;
        }

        public static string Money(double v)
        {
            v = Math.Floor(v);
            if (v >= 1e9) return "$" + (v / 1e9).ToString("0.##") + "B";
            if (v >= 1e6) return "$" + (v / 1e6).ToString("0.##") + "M";
            if (v >= 1e5) return "$" + (v / 1e3).ToString("0.#") + "K";
            return "$" + v.ToString("N0");
        }
    }
}
