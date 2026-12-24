using UnityEngine;
using RetailBaron.Simulation;

namespace RetailBaron.Store
{
    /// <summary>
    /// RB-2.8 (#14 sign variables + #4 exterior remainder) — the storefront
    /// sign is genuine Style 1 geometry driven by the player's Sandbox
    /// choices: six styles (Plain · Classic · Neon · Grand · Gold Leaf ·
    /// Marquee), four sizes, six colours, lettered with the store's real
    /// name. It replaces the flat-art sign path whenever the low-poly view
    /// is active, and rebuilds the moment a choice changes.
    /// </summary>
    public partial class StoreView
    {
        Transform _signGroup28;
        Material _signMat28;
        float _signFrontZ28; Vec2 _signDoor28;
        string _signKey28 = "";

        public static readonly Color[] SignColors28 =
        {
            new Color(0.353f, 0.071f, 0.125f), // Maroon
            new Color(0.949f, 0.757f, 0.306f), // Gold
            new Color(0.055f, 0.486f, 0.420f), // Teal
            new Color(0.980f, 0.953f, 0.890f), // Cream
            new Color(0.118f, 0.227f, 0.541f), // Navy
            new Color(0.761f, 0.282f, 0.420f), // Rose
        };

        void BuildSign28(float frontZ, Vec2 door)
        {
            _signFrontZ28 = frontZ; _signDoor28 = door;
            RebuildSign28();
        }

        void DisposeSign28Materials()
        {
            if (_signMat28 != null) { Destroy(_signMat28); _signMat28 = null; }
        }

        void RebuildSign28()
        {
            if (_frontGroup == null || _sim == null) return;
            if (_signGroup28 != null) Destroy(_signGroup28.gameObject);
            DisposeSign28Materials();
            var sb = _sim.Sandbox;
            // Phase 3: purchased sign tier (or preview) drives size/trim/
            // crests/bulbs on top of the player's style choices.
            int tier = PreviewSignTier >= 0 ? PreviewSignTier : _sim.SignTierNow;
            _signKey28 = $"{sb.SignStyle}|{sb.SignSize}|{sb.SignColor}|{_sim.StoreName}|{tier}|{PreviewSignTier}";
            float frontZ = _signFrontZ28; var door = _signDoor28;
            var group = new GameObject("StoreSign28").transform;
            group.SetParent(_frontGroup, false);
            _signGroup28 = group;

            int size = Mathf.Clamp(sb.SignSize, 0, 3);
            int style = Mathf.Clamp(sb.SignStyle, 0, 5);
            float w = Mathf.Min(7.4f, 4.2f + size * 0.75f + tier * 0.55f), h = 0.92f + size * 0.15f + tier * 0.13f, y = 3.85f + size * 0.1f + tier * 0.07f;
            Color boardCol = style == 4 ? SignColors28[1] : SignColors28[Mathf.Clamp(sb.SignColor, 0, SignColors28.Length - 1)];
            Color letterCol = (boardCol == SignColors28[1] || boardCol == SignColors28[3]) ? MaroonMat : new Color(0.98f, 0.95f, 0.89f);

            var board = Prim(PrimitiveType.Cube, group, new Vector3(door.x, y, frontZ + 0.3f), new Vector3(w, h, 0.18f), boardCol, "SignBoard");
            Destroy(board.GetComponent<Collider>());
            if (style == 2) // Neon: the board itself glows
            {
                var sh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
                DisposeSign28Materials();
                _signMat28 = new Material(sh);
                _signMat28.SetColor("_BaseColor", boardCol);
                if (_signMat28.HasProperty("_Color")) _signMat28.SetColor("_Color", boardCol);
                _signMat28.SetColor("_EmissionColor", boardCol * 1.35f);
                _signMat28.EnableKeyword("_EMISSION");
                board.GetComponent<Renderer>().sharedMaterial = _signMat28;
            }
            if (tier >= 3) // Grand Marquee: the board itself glows warm
            {
                var sh2 = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
                DisposeSign28Materials();
                _signMat28 = new Material(sh2);
                _signMat28.SetColor("_BaseColor", boardCol);
                if (_signMat28.HasProperty("_Color")) _signMat28.SetColor("_Color", boardCol);
                _signMat28.SetColor("_EmissionColor", new Color(0.14f, 0.08f, 0.02f));
                _signMat28.EnableKeyword("_EMISSION");
                board.GetComponent<Renderer>().sharedMaterial = _signMat28;
            }
            if (style == 1 || style == 3 || style == 5 || tier >= 1) // gold frame bars (carved sign and up)
            {
                foreach (float sy in new[] { -1f, 1f })
                {
                    var bar = Prim(PrimitiveType.Cube, group, new Vector3(door.x, y + sy * (h / 2f + 0.05f), frontZ + 0.3f), new Vector3(w + 0.18f, 0.09f, 0.22f), GoldMat, "SignFrame");
                    Destroy(bar.GetComponent<Collider>());
                }
            }
            if (tier >= 2 && art != null && art.vpCrest != null) // Imperial Crest: crests flank the name
                foreach (float sx in new[] { -1f, 1f })
                    Quad(group, new Vector3(door.x + sx * (w / 2f - 0.45f), y, frontZ + 0.44f), new Vector2(0.62f, 0.62f),
                        VpMat("sign28_crest", art.vpCrest.texture, Color.white, Vector2.one), "SignTierCrest");
            if (style == 3 || tier >= 2) // Grand: posts + crest
            {
                foreach (float sx in new[] { -1f, 1f })
                {
                    var post = Prim(PrimitiveType.Cube, group, new Vector3(door.x + sx * (w / 2f - 0.2f), y - h / 2f - 0.45f, frontZ + 0.3f), new Vector3(0.14f, 0.9f, 0.14f), GoldMat, "SignPost");
                    Destroy(post.GetComponent<Collider>());
                }
                if (art != null && art.vpCrest != null)
                    Quad(group, new Vector3(door.x, y + h / 2f + 0.42f, frontZ + 0.42f), new Vector2(0.66f, 0.66f), VpMat("sign28_crest", art.vpCrest.texture, Color.white, Vector2.one), "SignCrest");
            }
            if (style == 4) // Gold Leaf: a maroon pinstripe FRAME inside the gold board
            {
                foreach (float sy in new[] { -1f, 1f })
                {
                    var pin = Prim(PrimitiveType.Cube, group, new Vector3(door.x, y + sy * (h / 2f - 0.13f), frontZ + 0.40f), new Vector3(w - 0.26f, 0.045f, 0.02f), MaroonMat, "SignPin");
                    Destroy(pin.GetComponent<Collider>());
                }
                foreach (float sx in new[] { -1f, 1f })
                {
                    var pin = Prim(PrimitiveType.Cube, group, new Vector3(door.x + sx * (w / 2f - 0.13f), y, frontZ + 0.40f), new Vector3(0.045f, h - 0.26f, 0.02f), MaroonMat, "SignPin");
                    Destroy(pin.GetComponent<Collider>());
                }
            }
            if (style == 5 || tier >= 3) // Marquee: a bulb crown
            {
                int n = Mathf.RoundToInt(w / 0.62f);
                for (int i = 0; i <= n; i++)
                {
                    var bulb = Prim(PrimitiveType.Sphere, group, new Vector3(door.x - w / 2f + i * (w / n), y + h / 2f + 0.22f, frontZ + 0.32f), Vector3.one * 0.13f, new Color(1f, 0.85f, 0.45f),  "MarqueeBulb");
                    bulb.GetComponent<Renderer>().material = LowPoly.LowPolyPalette.EmissiveMat(
                        new Color(1f, 0.88f, 0.55f), new Color(1.25f, 0.92f, 0.42f));
                    Destroy(bulb.GetComponent<Collider>());
                }
            }
            // The name, lettered like the flat path did — real font text.
            var nameGo = new GameObject("SignName28");
            nameGo.transform.SetParent(group, false);
            nameGo.transform.localPosition = new Vector3(door.x, y, frontZ + 0.44f);
            nameGo.transform.localRotation = Quaternion.Euler(0, 180, 0);
            var tm = nameGo.AddComponent<TextMesh>();
            tm.text = (string.IsNullOrEmpty(_sim.StoreName) ? "The Baron's Market" : _sim.StoreName).ToUpperInvariant();
            tm.font = art != null ? art.displayFont : null;
            tm.fontSize = 64; tm.characterSize = 0.052f + size * 0.009f;
            tm.anchor = TextAnchor.MiddleCenter; tm.alignment = TextAlignment.Center;
            tm.color = tier >= 1 && boardCol != SignColors28[1] && boardCol != SignColors28[3] ? GoldMat : letterCol; // gold letters from the carved sign up (maroon on gold/cream boards)
            if (art != null && art.displayFont != null) nameGo.GetComponent<MeshRenderer>().material = art.displayFont.material;
        }

        string _exteriorColorKey28 = "";
        int _signBuiltTier28 = -1;

        /// <summary>RB-2.8 (#14 #3): the four store colours, all visible —
        /// wall colour on the storefront facade, roof colour on its cornice,
        /// trim colour on the interior gold rail, floor colour on the floor
        /// (StoreView.BuildFloor). Reapplied after every dressing rebuild.</summary>
        void ApplyExteriorColors28()
        {
            if (_sim == null) return;
            var sb = _sim.Sandbox;
            _exteriorColorKey28 = $"{sb.WallColor}|{sb.RoofColor}|{sb.TrimColor}";
            var wall = SignColors28[Mathf.Clamp(sb.WallColor, 0, SignColors28.Length - 1)];
            var roof = SignColors28[Mathf.Clamp(sb.RoofColor, 0, SignColors28.Length - 1)];
            var trim = SignColors28[Mathf.Clamp(sb.TrimColor, 0, SignColors28.Length - 1)];
            var mpb = new MaterialPropertyBlock();
            void Paint(Transform root, string objName, Color c)
            {
                if (root == null) return;
                foreach (var r in root.GetComponentsInChildren<Renderer>(true))
                {
                    if (r.gameObject.name != objName) continue;
                    // RB-2.8.2: record as the cutaway fade's base colour;
                    // TickFrontWall owns the material colour from here.
                    NoteFrontBaseColor(r, c);
                    r.GetPropertyBlock(mpb);
                    mpb.SetColor("_BaseColor", c);
                    mpb.SetColor("_Color", c);
                    r.SetPropertyBlock(mpb);
                }
            }
            Paint(_frontGroup, "Facade", wall);
            Paint(_frontGroup, "Cornice", roof);
            Paint(_dressing, "GoldRail", trim);
        }

        internal void TickSign28()
        {
            if (_sim == null || _frontGroup == null) return;
            var sb = _sim.Sandbox;
            if (_builtTier != _signBuiltTier28) { _signBuiltTier28 = _builtTier; _exteriorColorKey28 = ""; }
            if (_signGroup28 != null)
            {
                string key = $"{sb.SignStyle}|{sb.SignSize}|{sb.SignColor}|{_sim.StoreName}|{(PreviewSignTier >= 0 ? PreviewSignTier : _sim.SignTierNow)}|{PreviewSignTier}";
                if (key != _signKey28) { RebuildSign28(); PrepareFrontFade(); } // new sign joins the cutaway fade
            }
            string ekey = $"{sb.WallColor}|{sb.RoofColor}|{sb.TrimColor}";
            if (ekey != _exteriorColorKey28) ApplyExteriorColors28();
        }
    }
}
