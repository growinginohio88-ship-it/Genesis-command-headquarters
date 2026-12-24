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
        // Prototype 2.3 — palette discipline pass (BARON_STYLE.md §1/§2/§3): the
        // legacy slate/navy/lemon set predated the franchise standard and read as
        // a generic UI kit. Ink is now the style's warm line colour (#2A0D12),
        // "navy soft" surfaces are deep warm maroon, Gold IS Baron Gold #F2C14E,
        // and Go IS Baron Teal #0E7C6B — the one accent, spent only on
        // go/confirm/money, exactly as the standard prescribes.
        public static readonly Color InkNavy = Hex("#2A0D12");
        public static readonly Color InkNavySoft = Hex("#43101D");
        public static readonly Color BaronRed = Hex("#7F1D1D");
        public static readonly Color BaronRedBright = Hex("#DC2626");
        public static readonly Color Gold = Hex("#F2C14E");
        public static readonly Color GoldDeep = Hex("#D9A406");
        public static readonly Color Cyan = Hex("#38BDF8");
        public static readonly Color VoltageCyan = Hex("#22D3EE");
        public static readonly Color VoltageMagenta = Hex("#D946EF");
        public static readonly Color PageQuillOrange = Hex("#B45309");
        public static readonly Color BloomPink = Hex("#F472B6");
        public static readonly Color BloomLeaf = Hex("#166534");
        public static readonly Color Cream = Hex("#F3EAD8");
        public static readonly Color Walnut = Hex("#6B4632");
        public static readonly Color Go = Hex("#0E7C6B");
        public static readonly Color Muted = Hex("#A79B8D");
        public static readonly Color Disabled = Hex("#5C4A48");
        // Baron Deco (2.8.1): Mark ruled burgundy too dark — candy apple red is
        // the hero, burgundy survives only as shadow/trim. Bright + cheerful.
        public static readonly Color Candy = Hex("#C1272D");
        public static readonly Color CandyBright = Hex("#E03A31");
        public static readonly Color BurgundyShadow = Hex("#7A1622");
        public static readonly Color Maroon = Candy;
        public static readonly Color MaroonDeep = BurgundyShadow;
        public static readonly Color MaroonBright = CandyBright;
        public static readonly Color Brass = Hex("#D9A441");
        public static readonly Color GoldBright = Hex("#F2C14E");
        // RB-2.8.1 identity: candy apple red + gold + cream (Mark: brighten the
        // buttons, no dark maroon slabs; cream text on candy, dark text on gold/cream).
        public static readonly Color Burgundy = Candy;
        public static readonly Color BurgundyDeep = BurgundyShadow;
        public static readonly Color BurgundyBright = CandyBright;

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

        // Visual Pass skin sprites (set by GameHud from the ArtCatalog at startup; null = flat look).
        public static Sprite SkinPanel, SkinButton, SkinHeader;
        public static Sprite SkinButtonMaroon, SkinCard, SkinDivider, SkinHeaderPiece;

        /// <summary>A panel wearing the imperial skin texture when one is loaded, flat maroon otherwise.</summary>
        public static Image SkinnedPanel(string name, Transform parent)
        {
            var img = Panel(name, parent, SkinPanel != null ? Color.white : Palette.Maroon, SkinPanel ?? RoundSprite);
            if (SkinPanel != null) img.type = Image.Type.Sliced;
            return img;
        }

        static Sprite _brandIcon;
        static bool _brandIconTried;
        /// <summary>Mark's framed Retail Baron icon art (the app icon / splash logo),
        /// loaded from Resources so the title needs no catalog slot. Null only if the
        /// asset is ever dropped — callers fall back to type-only composition.</summary>
        public static Sprite BrandIcon
        {
            get
            {
                if (!_brandIconTried) { _brandIconTried = true; _brandIcon = Resources.Load<Sprite>("RB_Splash_Icon"); }
                return _brandIcon;
            }
        }

        /// <summary>RB-2.8.1: a burgundy panel with a real gold rim — the rim is the
        /// root image, the face an inset child, so children added later draw on top
        /// and the silhouette is ONE shape (the old skin-sprite faces floated inside
        /// a differently-shaped lip: Mark's "stretched jumbled" buttons).</summary>
        public static Image RimmedPanel(string name, Transform parent, Color face, Sprite sprite = null)
        {
            var rim = Panel(name, parent, Palette.Brass, sprite);
            var f = Panel("Face", rim.transform, face, sprite);
            f.raycastTarget = false;
            f.rectTransform.Stretch(3, 3, 3, 3);
            var gleam = Panel("Gleam", f.transform, new Color(1f, 0.98f, 0.92f, 0.08f), sprite ?? RoundSprite);
            gleam.raycastTarget = false;
            gleam.rectTransform.Anchor(new Vector2(0, 0.56f), new Vector2(1, 1), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(-10, -6));
            return rim;
        }

        static Sprite _sunburstSprite;
        /// <summary>Procedural Baron Deco title backdrop: radial crimson-to-burgundy vignette
        /// with soft golden Art Deco sunburst rays radiating from the emblem centre.</summary>
        public static Sprite SunburstBackdropSprite
        {
            get
            {
                if (_sunburstSprite != null) return _sunburstSprite;
                const int W = 256, H = 448;
                var tex = new Texture2D(W, H, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
                var px = new Color32[W * H];
                float cx = W * 0.5f, cy = H * 0.67f;
                for (int y = 0; y < H; y++)
                {
                    for (int x = 0; x < W; x++)
                    {
                        float dx = (x + 0.5f - cx) / (W * 0.5f);
                        float dy = (y + 0.5f - cy) / (H * 0.5f);
                        float dist = Mathf.Sqrt(dx * dx + dy * dy * 1.15f);
                        // Warm candy-apple radial centre fading to rich deep burgundy edges
                        float rad = Mathf.Clamp01(dist * 0.85f);
                        Color baseCol = Color.Lerp(new Color(0.84f, 0.19f, 0.21f), new Color(0.36f, 0.05f, 0.10f), rad * rad);
                        // Subtle 16-ray Art Deco golden sunburst behind the emblem
                        float angle = Mathf.Atan2(dy, dx);
                        float ray = 0.5f + 0.5f * Mathf.Cos(angle * 16f);
                        ray = ray * ray * ray;
                        float rayFade = Mathf.Clamp01(1f - dist * 0.68f) * Mathf.Clamp01(dist * 3.2f);
                        Color col = Color.Lerp(baseCol, new Color(0.98f, 0.78f, 0.34f), ray * rayFade * 0.22f);
                        // Soft warm core glow behind the crest
                        float glow = Mathf.Exp(-dist * dist * 4.2f);
                        col = Color.Lerp(col, new Color(1f, 0.86f, 0.48f), glow * 0.32f);
                        px[y * W + x] = (Color32)col;
                    }
                }
                tex.SetPixels32(px);
                tex.Apply(false, true);
                _sunburstSprite = Sprite.Create(tex, new Rect(0, 0, W, H), new Vector2(0.5f, 0.5f));
                return _sunburstSprite;
            }
        }

        static Sprite _radialGlowSprite;
        public static Sprite RadialGlowSprite
        {
            get
            {
                if (_radialGlowSprite != null) return _radialGlowSprite;
                const int N = 128;
                var tex = new Texture2D(N, N, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
                var px = new Color32[N * N];
                for (int y = 0; y < N; y++)
                    for (int x = 0; x < N; x++)
                    {
                        float dx = (x + 0.5f) / N * 2f - 1f;
                        float dy = (y + 0.5f) / N * 2f - 1f;
                        float d = Mathf.Sqrt(dx * dx + dy * dy);
                        float a = Mathf.Clamp01(1f - d);
                        a = a * a * (3f - 2f * a);
                        px[y * N + x] = new Color32(255, 232, 160, (byte)(a * 255));
                    }
                tex.SetPixels32(px);
                tex.Apply(false, true);
                _radialGlowSprite = Sprite.Create(tex, new Rect(0, 0, N, N), new Vector2(0.5f, 0.5f));
                return _radialGlowSprite;
            }
        }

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

        /// <summary>RB-2.8.1 button: ONE silhouette — darker lip, gold rim, face and a
        /// soft gloss, all the same rounded shape. The generated skin sprites are
        /// retired from buttons: RB_VP2_ButtonMaroon is transparent across its top
        /// quarter and RB_VP_Button is a full-bleed gold pill, so sliced over the
        /// plain lip they rendered as two overlapping shapes (the START button read
        /// as a green pill floating on a teal slab, dock doors as red ovals inset
        /// in dark rectangles). Rim/title colours follow face luminance: gold faces
        /// get burgundy trim and type, dark faces get brass trim and cream type.</summary>
        public static UiButton Button(string name, Transform parent, string title, Color face, UnityAction onClick, int titleSize = 30)
        {
            var root = Rect(name, parent);
            var lip = Panel("Lip", root, Color.Lerp(face, Color.black, 0.50f));
            lip.raycastTarget = false;
            lip.rectTransform.Stretch(0, 0, 7, 0);
            var group = Rect("FaceGroup", root);
            group.Stretch(0, 0, 0, 7);
            var rim = Panel("Rim", group, UiButton.RimFor(face));
            rim.raycastTarget = false;
            rim.rectTransform.Stretch();
            var faceImg = Panel("Face", group, face);
            faceImg.rectTransform.Stretch(3, 3, 3, 3);
            var gloss = Panel("Gloss", group, new Color(1f, 0.99f, 0.94f, 0.16f), PillSprite);
            gloss.type = Image.Type.Sliced;
            gloss.raycastTarget = false;
            gloss.rectTransform.Anchor(new Vector2(0, 0.55f), new Vector2(1, 1), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(-18, -10));
            var shade = Panel("BottomShade", group, new Color(0.12f, 0.02f, 0.04f, 0.14f), RoundSprite);
            shade.type = Image.Type.Sliced;
            shade.raycastTarget = false;
            shade.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0.28f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(-8, -6));
            var title_ = Label("Title", faceImg.transform, title, titleSize, UiButton.TitleFor(face), true, TextAnchor.MiddleCenter);
            title_.rectTransform.Stretch(10, 10, 4, 4);
            if (UiButton.TitleFor(face) == Palette.Cream) Shadow(title_, 2f, 0.42f);
            var b = root.gameObject.AddComponent<UiButton>();
            b.Setup(faceImg, lip, rim, group, title_, face, onClick);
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
            var gleam = Panel("BarGleam", bg.transform, new Color(1f, 1f, 1f, 0.18f), PillSprite);
            gleam.raycastTarget = false;
            gleam.rectTransform.Anchor(new Vector2(0, 0.52f), new Vector2(1, 1), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(-10, -6));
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
