using System;
using System.Collections.Generic;
using RetailBaron.Core;
using RetailBaron.Feel;
using RetailBaron.Simulation;
using RetailBaron.Store;
using UnityEngine;
using UnityEngine.UI;

namespace RetailBaron.UI
{
    /// <summary>
    /// Retail Baron 2.7 — pure HUD layout + wording rules (UI_ORGANIZATION_MAP.md).
    /// Everything here is deterministic and EditMode-testable: the top status bar is
    /// ONE reserved lane whose five elements are laid out by arithmetic (they cannot
    /// overlap at any width), the goal pill lives in its OWN lane below it, and the
    /// notice stack (bottleneck / combo / rush / setup checklist) is positioned by a
    /// cumulative stack function instead of the old hand-coded absolute Y pile-up
    /// (goal −176, bottleneck −312, checklist/combo sharing −384).
    /// </summary>
    public static class HudLayout27
    {
        // Reserved lanes (1080-wide reference space, offsets measured down from the
        // safe area's top edge, exactly like the rest of the HUD).
        public const float Margin = 24f;
        public const float TopBarHeight = 122f;
        public const float LaneGap = 6f;
        public const float GoalLaneHeight = 96f;
        /// <summary>Y offset (negative = down) of the goal lane's top edge.</summary>
        public const float GoalLaneTop = -(TopBarHeight + LaneGap);
        /// <summary>Y offset of the bottom edge of the goal lane — the notice stack starts here.</summary>
        public const float GoalLaneBottom = GoalLaneTop - GoalLaneHeight;

        public struct LaneRect { public float X, Y, W, H; public LaneRect(float x, float y, float w, float h) { X = x; Y = y; W = w; H = h; } }

        /// <summary>The five top-bar elements (medallion, cash, rank, reputation,
        /// settings) laid out left→right in one row inside the margins. Widths are
        /// solved from the available width, so the row fits — and never overlaps —
        /// at any reference width ≥ 640.</summary>
        public static LaneRect[] TopBarRects(float width)
        {
            float inner = Mathf.Max(320f, width - Margin * 2f);
            float gap = 12f;
            // Desired widths at the 1080 reference; cash flexes with the row.
            // POLISH #2 (R2-2): the rank chip is 216 (was 170) — the longest
            // shipped rank text ("♚ Grand Imperial Exchange · Franchise #N")
            // could not fit 170 even at the old 17px best-fit floor, so it
            // spilled under the Rep pill. Cash absorbs the difference.
            // 2.8.1 QA (frames rb281_08/09): Settings was a 104 slot and its
            // label spilled off both edges; Rep's trend text ran under it.
            // Rebalanced — medallion 96, rank 200, Rep 284, Settings 144 —
            // cash (260 at 1080) absorbs it and still fits "$999.9K" at its
            // floor. Nothing clips at 810x1440 or narrower solves.
            var w = new[] { 96f, 342f, 200f, 284f, 144f };
            w[1] = Mathf.Max(180f, inner - (96f + 200f + 284f + 144f + gap * 4f));
            float sum = 0; foreach (var v in w) sum += v;
            // Narrow references: scale every element by the same factor, so the
            // row always fits inside the margins and the gaps survive — the five
            // elements can never overlap or slide off-screen at any width.
            if (sum + gap * 4f > inner)
            {
                float f = (inner - gap * 4f) / sum;
                for (int i = 0; i < w.Length; i++) w[i] = Mathf.Floor(w[i] * f);
            }
            float x = Margin, y = -10f, h = TopBarHeight - 20f;
            var r = new LaneRect[5];
            for (int i = 0; i < 5; i++) { r[i] = new LaneRect(x, y, w[i], h); x += w[i] + gap; }
            return r;
        }

        public static bool Overlaps(LaneRect a, LaneRect b)
            => a.X < b.X + b.W && b.X < a.X + a.W && a.Y > b.Y - b.H && b.Y > a.Y - a.H;

        // ------------------------------------------------- POLISH #2 (R2-1/R2-2): top-bar TEXT fit
        // Review #2's generalised finding: TopBarRects guarantees the five
        // RECTS never overlap, but the TEXT inside three of them could still
        // overflow its rect (Settings wrapped to "Setti/ngs", the rank name
        // spilled past its chip at the best-fit floor, and the Rep face dot
        // drew over the Rep label). The constants below are the fit contract
        // BuildTopLanes27 applies; the EditMode tests pin that the longest
        // shipped strings fit their solved rects at these floors.
        //
        // Width model: Baloo 2 (the display font) measured from the shipped
        // TTF — the longest shipped strings average 0.40–0.49 em per char
        // ("$999.9K" is the widest at 0.491). 0.55 em/char is deliberately
        // conservative, so a pass here means the real font fits with margin;
        // Unity's own best-fit then renders LARGER than the floor.
        public const float CharWidthEm = 0.55f;
        public static float EstimateTextWidth(string text, float fontSize)
            => (text != null ? text.Length : 0) * CharWidthEm * fontSize;
        /// <summary>True when the text fits on ONE line of availWidth at the
        /// best-fit floor size (so best-fit can always honour its floor).</summary>
        public static bool FitsOneLine(string text, float availWidth, int floorSize)
            => EstimateTextWidth(text, floorSize) <= availWidth;
        /// <summary>Greedy word-wrap line count at a given size (space ≈
        /// 0.3 em). A single word wider than the line still counts as one
        /// line — it would spill, so callers pair this with a per-word check
        /// via FitsOneLine on the longest word when that matters.</summary>
        public static int WrappedLineCount(string text, float availWidth, float fontSize)
        {
            if (string.IsNullOrEmpty(text)) return 0;
            float space = 0.3f * fontSize;
            int lines = 1; float x = 0f;
            foreach (var word in text.Split(' '))
            {
                float ww = EstimateTextWidth(word, fontSize);
                if (x > 0f && x + space + ww > availWidth) { lines++; x = ww; }
                else x = x > 0f ? x + space + ww : ww;
            }
            return lines;
        }

        // Per-element fit contract (insets = the label's total horizontal
        // stretch insets inside its solved slot; floors/maxes are the
        // resizeTextForBestFit bounds BuildTopLanes27 sets).
        public const int SettingsFloor = 16, SettingsMax = 34;
        public const float SettingsInset = 26f;   // UiKit.Button title Stretch(10,10) + face inset 3+3
        public const string SettingsText = "Settings";
        public const int CashFloor = 30, CashMax = 62;
        public const float CashInset = 122f;      // label Stretch(104, 18, …) — 104 clears the coin
        public const string LongestCashText = "$999.9K"; // UiKit.Money's widest shapes are 7 chars ("$999.9K" / "$99,999")
        public const int RankFloor = 14, RankMax = 30;
        public const float RankInset = 28f;       // chip label Stretch(14, 14, …)
        public const float RankLineHeight = 1.25f; // × fontSize, conservative vs Baloo's line gap
        public const int RepFloor = 16, RepMax = 34;
        public const float RepInset = 84f;        // label Stretch(72, 12, …) — 72 clears the face dot (12 offset + 52 wide + 8 gap)
        public const string LongestRepText = "Rep 100% · rising"; // GameHudVisualPass appends the trend suffix

        /// <summary>The longest rank-chip string the game can produce: crown +
        /// the longest tier name + a two-digit franchise suffix.</summary>
        public static string LongestRankText(Economy e)
        {
            string best = "";
            if (e != null)
                foreach (var t in e.tiers)
                {
                    string s = "\u265A " + t.name + "  ·  Franchise #99";
                    if (s.Length > best.Length) best = s;
                }
            return best;
        }

        /// <summary>One entry of the notice stack below the goal lane.</summary>
        public struct NoticeSlot { public string Id; public float Top; public float Height; }

        /// <summary>Cumulative, overlap-free Y positions for the notices that share
        /// the space under the goal lane. Hidden notices take no space; the stack
        /// grows downward from the goal lane's bottom edge.</summary>
        public static List<NoticeSlot> NoticeStack(bool bottleneck, bool combo, bool rush, bool setup, bool demand = true)
        {
            var list = new List<NoticeSlot>();
            float y = GoalLaneBottom - LaneGap;
            void Add(string id, bool on, float h) { if (!on) return; list.Add(new NoticeSlot { Id = id, Top = y, Height = h }); y -= h + LaneGap; }
            Add("bottleneck", bottleneck, 44f);
            Add("demand", demand, 42f); // Phase 3: parking/lighting/footfall, sleek compact ribbon
            Add("combo", combo, 68f);
            Add("rush", rush, 68f);
            Add("setup", setup, 176f);
            return list;
        }

        /// <summary>A native-aspect plate size that fits inside (maxW × maxH) without
        /// stretching: the largest size with exactly the source aspect.</summary>
        public static Vector2 LogoPlateSize(float maxW, float maxH, float aspect)
        {
            if (aspect <= 0f) aspect = 1f;
            float w = maxW, h = w / aspect;
            if (h > maxH) { h = maxH; w = h * aspect; }
            return new Vector2(w, h);
        }

        // ------------------------------------------------------------------ title flow (2.8.1)
        /// <summary>Displayed boot fraction: eases toward the real fraction,
        /// never ahead of it, never backwards. Fast enough (2.5/s) that PLAY
        /// is not held hostage by the animation once boot is done.</summary>
        public static float LoadDisplay(float shown, float target, float dt)
        {
            target = Mathf.Clamp01(target);
            shown = Mathf.Min(Mathf.Clamp01(shown), target);
            return Mathf.MoveTowards(shown, target, Mathf.Max(0f, dt) * 2.5f);
        }
        /// <summary>PLAY may replace the progress bar only when boot is really
        /// done AND the bar has caught up — one prompt, never two.</summary>
        public static bool TitleReady(bool bootDone, float shown) => bootDone && shown >= 0.999f;

        // ------------------------------------------------------------------ dock
        /// <summary>The 2.7 kid bar: five doors, words a child reads at a glance.</summary>
        public static readonly string[] DockLabels = { "BUILD", "STOCK", "STAFF", "SHOP", "MORE" };
        // POLISH #1 (D5): fallback mini-labels, used only if a door's icon is
        // ever missing. Two-letter labels for the S-collision pair — the old
        // single letters (STAFF="T", SHOP="C") were undecodable.
        public static readonly string[] DockLetters = { "B", "S", "ST", "SH", "M" };

        // ------------------------------------------------------------------ restock reasons
        /// <summary>True when a manual restock of this shelf could add at least one unit.</summary>
        public static bool CanRestock(StoreSimulation s, Shelf shelf)
        {
            if (s == null || shelf == null || !shelf.Placed || shelf.Product == null) return false;
            if (shelf.Stock >= shelf.MaxStock) return false;
            if (s.Warehouse.Ready(shelf.Product.id) > 0) return true;
            // POLISH #1 (D7): price the purchase exactly the way the sim will —
            // SupplierQuotes.Affordable at the current supplier setting, on the
            // sim's own budget math — instead of a bare Cash >= unitCost check
            // that disagrees with the sim whenever supplier comparison changes
            // the cheapest invoice (Regional freight / Bulk minimums).
            return SupplierQuotes.Affordable(shelf.Product.unitCost, shelf.MaxStock - shelf.Stock,
                Math.Max(0, StoreSimulation.RoundMoney(s.Cash)), s.CompareSuppliers).Units > 0;
        }

        /// <summary>Player-facing reason a restock added nothing (or, before the call,
        /// why it cannot). Returns null when a restock should succeed. Mirrors the
        /// predicates StoreSimulation.RestockShelf itself uses (unplaced →
        /// unassigned → full → warehouse → cash), in the order a player can act on them.
        ///
        /// RELATION TO THE SIM API: the executed restock path uses the logic
        /// team's StoreSimulation.TryRestockShelf(shelf, out reason), whose
        /// RestockOutcome cases (NotPlaced / NoProductAssigned / ShelfAlreadyFull /
        /// NoGoodsAvailable / Restocked) mirror the checks below. Since RB-2.7.1
        /// (Mark's #19 ruling) the sim itself refuses unplaced fixtures with the
        /// NotPlaced outcome and this same wording — twin and sim agree. This derivation
        /// is the predictive twin — same predicates, no spend — for button states
        /// and refused-tap explanations, and the fallback wording if the sim
        /// ever returns a null reason.</summary>
        public static string RestockReason(StoreSimulation s, Shelf shelf)
        {
            if (shelf == null) return "Tap a shelf first";
            if (!shelf.Placed) return "Place the shelf on the floor first, then restock it";
            if (shelf.Product == null) return "Choose goods first — tap the shelf and pick what it sells";
            if (shelf.Stock >= shelf.MaxStock) return $"Already full of {shelf.Product.name} — nice!";
            if (s != null && s.Warehouse.Ready(shelf.Product.id) > 0) return null; // free transfer waiting
            if (s != null && CanRestock(s, shelf)) return null; // POLISH #1 (D7): same Affordable pricing as the sim
            // The shortfall is priced at the cheapest single-unit invoice under
            // the current supplier setting — the number the sim will actually
            // charge for the first unit — not the bare list cost.
            double firstUnit = shelf.Product.unitCost;
            if (s != null)
            {
                var q = SupplierQuotes.Best(StoreSimulation.RoundMoney(shelf.Product.unitCost), 1, s.CompareSuppliers);
                if (q.Total > 0) firstUnit = q.Total;
            }
            double need = firstUnit - (s != null ? s.Cash : 0);
            return $"Need {UiKit.Money(need)} more to restock {shelf.Product.name}";
        }

        // ------------------------------------------------------------------ tutorial
        /// <summary>Starter-tour captions (BENCHMARK_DESIGN_PASS §7): picture first,
        /// never more than six words on a panel.</summary>
        public static readonly string[] TutorialCaptions =
        {
            "Tap BUILD — let's go!",
            "Place your first shelf!",
            "Pick what it sells!",
            "Fill it up — tap Restock!",
            "Open the doors!",
            "Here comes a customer!",
        };

        public static int WordCount(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return 0;
            return text.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries).Length;
        }
    }

    /// <summary>
    /// Retail Baron 2.7 HUD revamp (workstream 4): status-only top bar in a reserved
    /// lane, goal pill in its own lane, the five-door kid bar (BUILD · STOCK · STAFF ·
    /// SHOP · MORE) with badges, the Layout-mode restock path for #20, the full-screen
    /// loading scene, the un-stretched title with the teal START button, and the
    /// picture-first starter tour. Builds on the 2.1/2.6 HUD — every legacy sheet and
    /// function stays reachable through the new doors (mapping in the workstream report).
    /// </summary>
    public partial class GameHud
    {
        // 2.7 lanes
        RectTransform _topBar27, _goalLane27;
        Text _rankChip27, _goalMore27;
        Image _repFace27;
        // 2.7 dock badges (index = dock door: 0 BUILD, 1 STOCK, 2 STAFF, 3 SHOP, 4 MORE)
        readonly Image[] _badgeDot27 = new Image[5];
        readonly Text[] _badgeText27 = new Text[5];
        readonly UiButton[] _dockBtns27 = new UiButton[5];
        // 2.7 tutorial
        RectTransform _tutCard27, _tutPulse27;
        Text _tutCaption27, _tutIcon27;
        int _tutStep27 = -1;
        bool _tutAutoStarted27;
        void BuildRevamp27()
        {
            BuildTopLanes27();
            RebuildDock27();
            // 2.8.1: loading + title are one screen, built in BuildMenu21.
            BuildTutorial27();
            BuildBaron27(); // BARON HOOK (2.7 workstream 5, #10): BE THE BARON button + carry bar (GameHudBaron27.cs)
        }

        // ------------------------------------------------------------------ #2/#3 top bar + goal lane
        void BuildTopLanes27()
        {
            // One reserved lane for status: a maroon bar the full width of the safe
            // area. Every status element is re-homed inside it by solved rects, so
            // nothing can slide over the Baron's medallion ever again.
            var bar = UiKit.Panel("TopBar27", _safe, Palette.BurgundyDeep.WithA(0.98f));
            UiKit.Shadow(bar, 4);
            _topBar27 = bar.rectTransform;
            _topBar27.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1), Vector2.zero, new Vector2(0, HudLayout27.TopBarHeight));
            bar.raycastTarget = false;
            // Brass rule under the top bar — the icon frame's gilt line, in HUD form.
            var rule = UiKit.Panel("GoldRule", _topBar27, Palette.Brass);
            rule.raycastTarget = false;
            rule.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), Vector2.zero, new Vector2(0, 4));

            var rects = HudLayout27.TopBarRects(1080f);
            void Place(string name, int i, Transform keepParent = null)
            {
                var t = _safe.Find(name);
                if (t == null) return;
                var rt = (RectTransform)t;
                rt.SetParent(_topBar27, false);
                rt.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1),
                    new Vector2(rects[i].X, rects[i].Y), new Vector2(rects[i].W, rects[i].H));
            }
            Place("BaronFrame", 0);
            Place("Cash", 1);
            Place("Rep", 3); // reputation sits in slot 3; the rank chip (slot 2) is new, below
            Place("Settings", 4);
            // #3 in the small: the three status labels shrink to fit their solved
            // pills instead of wrapping or clipping at the new widths.
            void BestFit(Text t, int min, int max)
            {
                if (t == null) return;
                t.resizeTextForBestFit = true; t.resizeTextMinSize = min; t.resizeTextMaxSize = max;
                // 2.8.1 QA root cause: Unity best-fit does NOT shrink text
                // whose horizontalOverflow is Overflow (the generator sees
                // infinite width), so "Settings"/"Rep 75% · rising" rendered
                // at full 34px and spilled out of their pills (rb281_08).
                // Wrap is what makes best-fit honour the rect; single words
                // never wrap mid-word, they shrink.
                t.horizontalOverflow = HorizontalWrapMode.Wrap;
                t.verticalOverflow = VerticalWrapMode.Truncate;
            }
            BestFit(_cash, HudLayout27.CashFloor, HudLayout27.CashMax);
            BestFit(_rep, HudLayout27.RepFloor, HudLayout27.RepMax);
            // POLISH #2 (R2-1): the Settings title never got the best-fit the
            // cash/rep labels had — built at 34px with Wrap and re-parented
            // into a 104-wide slot, "Settings" wrapped to "Setti/ngs" on
            // every screen. BestFit sets Overflow (no wrap) + shrink-to-fit.
            var settingsT = _topBar27.Find("Settings");
            if (settingsT != null)
            {
                var gearBtn = settingsT.GetComponent<UiButton>();
                if (gearBtn != null) BestFit(gearBtn.Title, HudLayout27.SettingsFloor, HudLayout27.SettingsMax);
            }
            // POLISH #2 (R2-2ii): the Rep face dot (52 wide at x+12) used to
            // draw over the _rep label, whose rect stretched the pill's full
            // width — "Rep 73% · rising" started underneath it. Inset the
            // label past the dot instead (72 = 12 offset + 52 dot + 8 gap).
            if (_rep != null) _rep.rectTransform.Stretch(72, 12, 8, 42);
            if (_repFill != null && _repFill.transform.parent != null)
            {
                var rbar = (RectTransform)_repFill.transform.parent;
                rbar.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(72, 16), new Vector2(-88, 22));
            }

            // Rank chip (slot 2): crown + rank name; the old free-floating tier label
            // moves inside it so it can never drift over the portrait again.
            var chip = UiKit.RimmedPanel("RankChip27", _topBar27, Palette.Burgundy, UiKit.PillSprite);
            chip.rectTransform.Anchor(new Vector2(0, 1), new Vector2(0, 1), new Vector2(0, 1),
                new Vector2(rects[2].X, rects[2].Y), new Vector2(rects[2].W, rects[2].H));
            UiKit.Shadow(chip);
            if (_tierName != null)
            {
                _tierName.rectTransform.SetParent(chip.transform, false);
                _tierName.rectTransform.Stretch(14, 14, 6, 6);
                _tierName.alignment = TextAnchor.MiddleCenter;
                _tierName.fontSize = 30;
                _tierName.resizeTextForBestFit = true;
                _tierName.resizeTextMinSize = HudLayout27.RankFloor;
                _tierName.resizeTextMaxSize = HudLayout27.RankMax;
                // POLISH #2 (R2-2i): was Overflow at a 17px floor in a 170-wide
                // chip — the longest rank names ("♚ Grand Imperial Exchange ·
                // Franchise #N") cannot fit ANY single line at a readable
                // size, so they spilled past both edges and the Rep pill
                // covered the ends. Now: wider chip (216, see TopBarRects) +
                // Wrap, so a long name takes two centred lines inside the
                // chip instead of spilling out of it.
                _tierName.horizontalOverflow = HorizontalWrapMode.Wrap;
                _tierName.verticalOverflow = VerticalWrapMode.Truncate;
                _rankChip27 = _tierName;
            }
            MakeTappable(chip, () => Toggle(SheetKind.Company));

            // Reputation face: a coloured face-dot on the Rep pill (happy / ok / sad
            // by band), beside the existing stars and bar.
            var repT = _topBar27.Find("Rep");
            if (repT != null)
            {
                _repFace27 = UiKit.Panel("RepFace27", repT, Palette.Go, UiKit.CircleSprite);
                _repFace27.type = Image.Type.Simple;
                _repFace27.raycastTarget = false;
                _repFace27.rectTransform.Anchor(new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(12, 0), new Vector2(52, 52));
                var repStar = UiKit.Label("Star", _repFace27.transform, "\u2605", 30, Palette.Cream, true, TextAnchor.MiddleCenter);
                repStar.raycastTarget = false;
                repStar.rectTransform.Stretch();
                // Rep pill tap = the four-factor breakdown (map §3), in plain words.
                var repImg = repT.GetComponent<Image>();
                if (repImg != null)
                {
                    var old = repImg.gameObject.GetComponent<Button>();
                    if (old != null) Destroy(old);
                    MakeTappable(repImg, OpenRepBreakdown27);
                }
            }
            // Cash pill tap = money home (map §3: SHOP → Finance lives behind Finances).
            var cashT = _topBar27.Find("Cash");
            if (cashT != null)
            {
                var cashImg = cashT.GetComponent<Image>();
                if (cashImg != null)
                {
                    var old = cashImg.gameObject.GetComponent<Button>();
                    if (old != null) Destroy(old);
                    MakeTappable(cashImg, () => Toggle(SheetKind.Finances));
                }
            }
            // Baron medallion tap = Baron card (rank, outfit, next rank).
            var frameT = _topBar27.Find("BaronFrame");
            if (frameT != null)
            {
                var frameImg = frameT.GetComponent<Image>();
                if (frameImg != null)
                {
                    frameImg.raycastTarget = true;
                    MakeTappable(frameImg, OpenBaronCard27);
                }
            }

            // Goal lane: its OWN reserved lane under the top bar. The goal pill and
            // the tidiness pill share the lane side by side — solved widths, never
            // overlapping, and structurally unable to touch the medallion above.
            _goalLane27 = UiKit.Rect("GoalLane27", _safe);
            _goalLane27.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1),
                new Vector2(0, HudLayout27.GoalLaneTop), new Vector2(0, HudLayout27.GoalLaneHeight));
            if (_goalCard != null)
            {
                _goalCard.SetParent(_goalLane27, false);
                _goalCard.anchorMin = new Vector2(0, 0); _goalCard.anchorMax = new Vector2(1, 1);
                _goalCard.pivot = new Vector2(0.5f, 0.5f);
                _goalCard.offsetMin = new Vector2(HudLayout27.Margin, 4);
                _goalCard.offsetMax = new Vector2(-(HudLayout27.Margin + 220 + 16), -4); // room for the tidy pill
                // #3: the goal text gets the same best-fit protection the bottleneck
                // line already had — long goal names shrink instead of clipping.
                if (_goalText != null)
                {
                    _goalText.resizeTextForBestFit = true;
                    _goalText.resizeTextMinSize = 19;
                    _goalText.resizeTextMaxSize = 34;
                    // Wrap, not Overflow — Overflow disables best-fit shrink
                    // (see BestFit above); long goal names must shrink.
                    _goalText.horizontalOverflow = HorizontalWrapMode.Wrap;
                    _goalText.verticalOverflow = VerticalWrapMode.Truncate;
                    _goalText.rectTransform.Stretch(36, 176, 10, 50);
                }
                // 2.8.1 QA (rb281_08): the "+N" badge overlapped the reward
                // text ("+$30" half-hidden behind "+36") and the card edge.
                // Solved inside-card layout (card is 96 tall in the lane):
                // goal text top-left, reward top-right (y 48..88 from the
                // bottom), progress bar bottom-left ending before the badge,
                // badge bottom-right (y 10..46) — no two share a band.
                if (_goalReward != null)
                    _goalReward.rectTransform.Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1),
                        new Vector2(-20, -8), new Vector2(150, 40));
                if (_goalFill != null && _goalFill.transform.parent != null)
                {
                    var gbar = (RectTransform)_goalFill.transform.parent;
                    gbar.anchorMin = new Vector2(0, 0); gbar.anchorMax = new Vector2(1, 0);
                    gbar.pivot = new Vector2(0.5f, 0);
                    gbar.offsetMin = new Vector2(36, 14);
                    gbar.offsetMax = new Vector2(-112, 38); // ends 12 left of the badge
                }
                // "+N" overflow chip: more goals wait behind this one.
                var chipGo = UiKit.Panel("GoalMore27", _goalCard, Palette.Gold, UiKit.PillSprite);
                chipGo.raycastTarget = false;
                chipGo.rectTransform.Anchor(new Vector2(1, 0), new Vector2(1, 0), new Vector2(1, 0), new Vector2(-16, 10), new Vector2(84, 36));
                _goalMore27 = UiKit.Label("N", chipGo.transform, "", 26, Palette.MaroonDeep, true, TextAnchor.MiddleCenter);
                _goalMore27.rectTransform.Stretch();
            }
            var tidyT = _safe.Find("Tidy");
            if (tidyT != null)
            {
                var rt = (RectTransform)tidyT;
                rt.SetParent(_goalLane27, false);
                rt.Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f),
                    new Vector2(-HudLayout27.Margin, 0), new Vector2(220, 62));
            }

            // Toasts live in the goal lane's space (map §11): re-anchor from screen
            // centre to just under the goal lane, never over the medallion or dock.
            if (_toast != null)
            {
                _toast.anchorMin = _toast.anchorMax = new Vector2(0.5f, 1);
                _toast.pivot = new Vector2(0.5f, 1);
                // Below the deepest possible notice stack (bottleneck+combo+rush
                // bottom out at −482; bottleneck+setup at −486), so a toast can
                // never cover a notice, the medallion, or the dock.
                _toast.anchoredPosition = new Vector2(0, -476); // sleekly below the tightened notice stack
            }

            LayoutNotices27(true);
        }

        /// <summary>Position the under-goal notices (bottleneck, combo, rush, setup
        /// checklist) with the cumulative stack — called whenever visibility changes,
        /// so no two of them can ever share a band again (#3).</summary>
        void LayoutNotices27(bool force = false)
        {
            if (_goalLane27 == null) return;
            var sim = game != null ? game.Sim : null;
            bool lotFull = sim != null && sim.OccupiedBays >= sim.ParkingBayCount;
            bool redundantLot = lotFull && _bnShown != null && _bnShown.StartsWith("Parking is full");
            // Hide the bottleneck ribbon during smooth non-rush play or when the red
            // Demand pill directly beneath it already announces LOT FULL — reclaims ~50 px
            // of vertical viewport and eliminates duplicate full-lot messaging.
            bool showBn = !string.IsNullOrEmpty(_bnShown)
                && (!_bnShownOk || (sim != null && sim.Rushing))
                && !redundantLot;
            if (_bnBg != null && _bnBg.gameObject.activeSelf != showBn)
                _bnBg.gameObject.SetActive(showBn);

            bool comboOn = _comboRoot != null && _comboRoot.gameObject.activeSelf;
            bool rushOn = _rushRoot != null && _rushRoot.gameObject.activeSelf;
            bool setupOn = _setupCard != null && _setupCard.gameObject.activeSelf;
            var slots = HudLayout27.NoticeStack(showBn, comboOn, rushOn, setupOn);
            float bottomY = HudLayout27.GoalLaneBottom;
            foreach (var slot in slots)
            {
                bottomY = Mathf.Min(bottomY, slot.Top - slot.Height);
                RectTransform rt = slot.Id == "bottleneck" ? (_bnBg != null ? _bnBg.rectTransform : null)
                    : slot.Id == "demand" ? (_demandBg != null ? _demandBg.rectTransform : null)
                    : slot.Id == "combo" ? _comboRoot
                    : slot.Id == "rush" ? _rushRoot
                    : _setupCard;
                if (rt == null) continue;
                if (rt.parent != _safe) rt.SetParent(_safe, false);
                var want = new Vector2(0, slot.Top);
                if (force || rt.anchoredPosition != want)
                {
                    // Keep each element's own width/height; only its lane Y is solved.
                    rt.anchorMin = new Vector2(rt.anchorMin.x, 1); rt.anchorMax = new Vector2(rt.anchorMax.x, 1);
                    rt.anchoredPosition = new Vector2(rt.anchoredPosition.x, slot.Top);
                }
            }
            if (_toast != null)
            {
                float toastY = bottomY - 10f;
                if (force || !Mathf.Approximately(_toast.anchoredPosition.y, toastY))
                    _toast.anchoredPosition = new Vector2(0, toastY);
            }
        }

        void OpenBaronCard27()
        {
            var s = game != null ? game.Sim : null;
            if (s == null) return;
            string next = s.Tier >= s.E.tiers.Count ? "Top rank — the Empire is yours."
                : $"Next rank: {s.E.tiers[s.Tier].name}. Goals and growth get you there.";
            OpenExplain("The Baron",
                $"Rank: {s.TierDef.name}.\nOutfit: {s.BaronOutfit}.\n{next}\nThe Baron ages as he ranks up — same moustache, grander coat.");
        }

        void OpenRepBreakdown27()
        {
            var s = game != null ? game.Sim : null;
            if (s == null) return;
            float fill = 0; int n = 0;
            foreach (var sh in s.Shelves) if (sh.Placed && sh.Assigned) { fill += sh.Fill; n++; }
            string Word(float v) => v >= 0.7f ? "Happy" : v >= 0.4f ? "Okay" : "Sad";
            string full = n == 0 ? "No shelves stocked yet" : $"{Word(fill / n)} — shelves {(int)(100 * fill / Math.Max(1, n)):0}% full";
            string clean = $"{Word(s.Cleanliness / 100f)} — store {s.Cleanliness:0}% tidy";
            string pretty = s.PlacedDecor.Count >= 4 ? "Happy — the store looks grand" : s.PlacedDecor.Count > 0 ? "Okay — a little more decor helps" : "Sad — no decor placed yet";
            string roomy = s.Shelves.Count >= s.MaxShelvesNow ? "Okay — the floor is full; Expand for room" : "Happy — room to grow";
            OpenExplain("Reputation",
                $"Full Shelves: {full}\nClean: {clean}\nPretty: {pretty}\nRoomy: {roomy}\nHappy shoppers tell the town — Reputation brings more of them, with bigger baskets.");
        }

        // ------------------------------------------------------------------ #7/#8 kid bar
        void RebuildDock27()
        {
            var row = _dock != null ? _dock.Find("Row21") : null;
            if (row == null) return;
            foreach (Transform c in row) Destroy(c.gameObject);
            _dock.sizeDelta = new Vector2(-32, 208);

            // 2.8.1 identity: five identical burgundy doors with brass rims —
            // state speaks through badges/highlight, not rainbow faces.
            _dockBtns27[0] = _shelfBtn = DockButton27(row, 0, Palette.BurgundyBright, () => { EnterLayout(); AudioDirector.Instance?.Play(Sfx.Tap); });
            _dockBtns27[1] = DockButton27(row, 1, Palette.BurgundyBright, () => Toggle(SheetKind.Stock));
            _dockBtns27[2] = DockButton27(row, 2, Palette.BurgundyBright, () => Toggle(SheetKind.Staff));
            _dockBtns27[3] = DockButton27(row, 3, Palette.BurgundyBright, () => Toggle(SheetKind.Shop));
            _dockBtns27[4] = _moreBtn21 = DockButton27(row, 4, Palette.BurgundyBright, () => Toggle(SheetKind.More));
            // Legacy per-frame code still pokes these fields; point them at the new
            // doors so highlights land on the button that owns the job now.
            _restockBtn = _dockBtns27[1];
            _restockBtn.OnRefused = () => Toggle(SheetKind.Stock);
            _upgradesBtn = _dockBtns27[2];
            _expandBtn = _dockBtns27[3];
        }

        UiButton DockButton27(Transform parent, int idx, Color face, Action act)
        {
            string label = HudLayout27.DockLabels[idx];
            var b = UiKit.Button("Dock27_" + label, parent, label, face, () => act(), 30);
            // POLISH #1 (D5): DockIcon27 — STAFF gets the person medallion and
            // SHOP the storefront, not the 2.2 array's upgrades/expand slots.
            var icon = art != null ? art.DockIcon27(idx) : null;
            // Gold-ring medallion: brass disc, burgundy inner disc, icon on top.
            var ring = UiKit.Panel("Medallion", b.Face.transform, Palette.Brass, UiKit.CircleSprite);
            ring.type = Image.Type.Simple;
            ring.raycastTarget = false;
            ring.rectTransform.Anchor(new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0.5f, 1), new Vector2(0, -6), new Vector2(88, 88));
            var innerDisc = UiKit.Panel("Inner", ring.transform, Palette.BurgundyDeep, UiKit.CircleSprite);
            innerDisc.type = Image.Type.Simple;
            innerDisc.raycastTarget = false;
            innerDisc.rectTransform.Stretch(4, 4, 4, 4);
            if (icon != null)
            {
                var med = UiKit.Panel("Icon", ring.transform, Color.white, icon);
                med.type = Image.Type.Simple;
                med.preserveAspect = true;
                med.raycastTarget = false;
                med.rectTransform.Stretch(10, 10, 10, 10);
            }
            else
            {
                // Missing-art fallback only: letter on the medallion.
                var lt = UiKit.Label("Letter", ring.transform, HudLayout27.DockLetters[idx], HudLayout27.DockLetters[idx].Length > 1 ? 30 : 40, Palette.Gold, true, TextAnchor.MiddleCenter);
                lt.rectTransform.Stretch();
            }
            b.Title.rectTransform.anchorMin = new Vector2(0, 0);
            b.Title.rectTransform.anchorMax = new Vector2(1, 0.42f);
            b.Title.rectTransform.offsetMin = Vector2.zero;
            b.Title.rectTransform.offsetMax = Vector2.zero;
            // Badge: top-right corner, inside the button (map §5). Red disc + count
            // for problems (empty shelves), gold dot for good news (arrivals, gifts).
            var dot = UiKit.Panel("Badge27", b.Face.transform, Palette.Cream, UiKit.CircleSprite);
            dot.type = Image.Type.Simple;
            dot.raycastTarget = false;
            dot.rectTransform.Anchor(new Vector2(1, 1), new Vector2(1, 1), new Vector2(1, 1), new Vector2(-6, -6), new Vector2(46, 46));
            var bt = UiKit.Label("N", dot.transform, "", 26, Color.white, true, TextAnchor.MiddleCenter);
            bt.rectTransform.Stretch();
            _badgeDot27[idx] = dot; _badgeText27[idx] = bt;
            dot.gameObject.SetActive(false);
            return b;
        }

        void SetBadge27(int idx, int count, bool problem)
        {
            var dot = _badgeDot27[idx];
            if (dot == null) return;
            bool show = count > 0;
            if (dot.gameObject.activeSelf != show) dot.gameObject.SetActive(show);
            if (!show) return;
            dot.color = problem ? Palette.Cream : Palette.Gold;
            _badgeText27[idx].text = count > 1 ? count.ToString() : problem ? "!" : "";
            _badgeText27[idx].color = problem ? Palette.Candy : Palette.MaroonDeep;
        }

        void UpdateBadges27(StoreSimulation s)
        {
            int empty = 0; bool unassigned = false;
            foreach (var sh in s.Shelves)
            {
                if (!sh.Placed) continue;
                if (!sh.Assigned) unassigned = true;
                else if (sh.Stock == 0) empty++;
            }
            SetBadge27(0, unassigned ? 1 : 0, false);                                   // BUILD: "?" shelves wait
            if (empty > 0) SetBadge27(1, empty, true);                                  // STOCK: empty shelves
            else SetBadge27(1, s.Warehouse.ReadyUnits > 0 ? 1 : 0, false);              // STOCK: boxes waiting
            bool hireReady = s.Upg[UpgradeId.Cashier] == 0 && s.Cash >= s.UpgradeCost(UpgradeId.Cashier)
                          || s.Upg[UpgradeId.Stocker] == 0 && s.Cash >= s.UpgradeCost(UpgradeId.Stocker);
            SetBadge27(2, hireReady ? 1 : 0, false);                                    // STAFF: a hire is affordable
            bool growReady = s.CanFranchise || (s.Tier < s.E.tiers.Count && s.Cash >= s.ExpandCost);
            SetBadge27(3, growReady ? 1 : 0, false);                                    // SHOP: growth is affordable
            SetBadge27(4, 0, false);                                                    // MORE: no daily-gift system in the sim yet
        }

        // ------------------------------------------------------------------ STOCK / STAFF / SHOP sheets
        void StockCards27()
        {
            var s = game.Sim;
            var head = Card(190);
            var hl = UiKit.Label("Line", head, "", 30, Palette.InkNavySoft);
            hl.rectTransform.Stretch(28, 28, 10, 64);
            var all = UiKit.Button("RestockAll", head, "Restock everything", Palette.Go, OnRestockAll, 32);
            ((RectTransform)all.transform).Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(28, 14), new Vector2(-56, 84));
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                hl.text = $"Warehouse: {sim.Warehouse.Used} of {sim.Warehouse.Capacity} boxes ({sim.Warehouse.TierName}) · {sim.Warehouse.ReadyUnits} ready to carry in";
                int cost = sim.RestockCostAll;
                all.SetText(sim.CanEmergencyRestock ? "Rescue stock — free sample" : cost <= 0 ? "All stocked" : $"Restock everything · {UiKit.Money(cost)}");
                all.interactable = sim.CanRestockAny;
                all.Highlight = all.interactable;
            });
            all.OnRefused = () => Toast(game.Sim.RestockCostAll <= 0 ? "Shelves are already full" : "Not enough cash to restock", Palette.InkNavySoft, true);

            // Shelves first (emptiest at the top — produce can never hide at the
            // bottom of the list, #20), each with its own Restock button.
            var shelves = new List<Shelf>(s.Shelves);
            shelves.Sort((a, b) => a.Fill.CompareTo(b.Fill));
            foreach (var sh in shelves) if (sh.Placed && sh.Assigned) ShelfRestockCard27(sh);
            foreach (var sh in shelves) if (!sh.Placed || !sh.Assigned) ShelfRestockCard27(sh);

            // Then the order book: one row per stocked product, batch orders into
            // the warehouse (they arrive as boxes; restock draws them first).
            var seen = new HashSet<string>();
            foreach (var sh in s.Shelves)
                if (sh.Product != null && seen.Add(sh.Product.id)) WarehouseOrderCard27(sh.Product);
        }

        void ShelfRestockCard27(Shelf shelf)
        {
            var card = Card(170);
            var stripe = UiKit.Panel("Accent", card, Palette.Maroon);
            stripe.raycastTarget = false;
            stripe.rectTransform.Anchor(new Vector2(0, 0), new Vector2(0, 1), new Vector2(0, 0.5f), Vector2.zero, new Vector2(16, 0));
            var name = UiKit.Label("Name", card, "", 36, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -12), new Vector2(-380, 56));
            var info = UiKit.Label("Info", card, "", 29, Palette.InkNavySoft);
            info.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(36, 14), new Vector2(-380, 60));
            var btn = UiKit.Button("Restock", card, "Restock", Palette.Go, () => RestockShelfWithFeedback27(shelf), 32);
            ((RectTransform)btn.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(280, 110));
            btn.OnRefused = () => { Toast(HudLayout27.RestockReason(game.Sim, shelf) ?? "Can't restock that yet", new Color(1f, 0.62f, 0.55f), true); Feedback(false, false); };
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                name.text = shelf.Product != null ? shelf.Product.name : StoreSimulation.FixtureLabel(shelf.Fixture) + " — empty";
                info.text = !shelf.Placed ? "In the tray — place it in Build first"
                    : shelf.Product == null ? "Tap it in Build and choose its goods"
                    : $"On shelf {shelf.Stock} · in warehouse {sim.Warehouse.Ready(shelf.Product.id)}";
                btn.interactable = HudLayout27.CanRestock(sim, shelf);
                btn.Highlight = btn.interactable && shelf.Stock == 0;
            });
        }

        void WarehouseOrderCard27(ProductDef p)
        {
            var card = Card(170);
            var stripe = UiKit.Panel("Accent", card, Palette.GoldDeep);
            stripe.raycastTarget = false;
            stripe.rectTransform.Anchor(new Vector2(0, 0), new Vector2(0, 1), new Vector2(0, 0.5f), Vector2.zero, new Vector2(16, 0));
            var name = UiKit.Label("Name", card, p.name, 36, Palette.InkNavy, true);
            name.rectTransform.Anchor(new Vector2(0, 1), new Vector2(1, 1), new Vector2(0, 1), new Vector2(36, -12), new Vector2(-380, 56));
            var info = UiKit.Label("Info", card, "", 29, Palette.InkNavySoft);
            info.rectTransform.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0, 0), new Vector2(36, 14), new Vector2(-380, 60));
            var btn = UiKit.Button("Order", card, "", Palette.GoldDeep, () =>
            {
                if (game.Sim.TryOrderWarehouse(p)) { Toast($"Ordered {WarehouseState.BatchSize} {p.name} — watch for the van!", Palette.GoldDeep); Feedback(true); }
                else Feedback(false);
            }, 30);
            ((RectTransform)btn.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(280, 110));
            btn.OnRefused = () =>
            {
                var sim = game.Sim;
                var q = sim.WarehouseOrderQuote(p);
                Toast(sim.Warehouse.Free < WarehouseState.BatchSize ? "The warehouse is full — a bigger one is in Finances"
                    : q.Total > sim.AutoSpendableCash ? $"Need {UiKit.Money(q.Total - sim.AutoSpendableCash)} more of free cash to order"
                    : "Can't order that right now", Palette.InkNavySoft, true);
                Feedback(false);
            };
            _sheetRefresh.Add(() =>
            {
                var sim = game.Sim;
                var q = sim.WarehouseOrderQuote(p);
                int onShelf = 0; foreach (var sh in sim.Shelves) if (sh.Product == p) onShelf += sh.Stock;
                info.text = $"On shelves {onShelf} · in warehouse {sim.Warehouse.Ready(p.id)} ready";
                btn.SetText(q.Units > 0 ? $"Order {q.Units} · {UiKit.Money(q.Total)}" : "Order");
                btn.interactable = q.Units > 0 && q.Total <= sim.AutoSpendableCash;
                btn.Highlight = btn.interactable && onShelf == 0;
            });
        }

        void StaffSheetCards27()
        {
            StaffCards();
            TeamRosterCards(game.Sim);
        }

        void ShopHubCards27()
        {
            var intro = Card(120);
            var line = UiKit.Label("Line", intro, "Your company — departments, prices, growth and money, all behind this one door.", 30, Palette.InkNavySoft);
            line.rectTransform.Stretch(28, 28, 10, 10);
            MoreRow21("Your Company — stores & branches", "One empire, one till", () => Toggle(SheetKind.Company));
            MoreRow21("Prices — per-department pricing", "Fair prices feed Reputation", () => Toggle(SheetKind.Prices));
            MoreRow21("Upgrades", "Faster tills, bigger baskets, your team", () => Toggle(SheetKind.Upgrades));
            MoreRow21("Finances — bills, suppliers & warehouse", "One ledger for the whole company", () => Toggle(SheetKind.Finances));
            MoreRow21("Decorations", "Beauty is footfall", () => Toggle(SheetKind.Decor));
            MoreRow21("Expand the store", "A bigger floor, more shelves", OnExpand);
            if (game.Sim.CanFranchise)
                MoreRow21("Open a Franchise!", "A new store, grander prices", OnFranchise);
        }

        // ------------------------------------------------------------------ #20 restock with a voice
        /// <summary>Restock one shelf and ALWAYS tell the player what happened —
        /// units added, or the exact reason nothing moved. Used by the picker, the
        /// Build tray and the STOCK sheet. (FTUE learns via the sim's OnRestock
        /// event, hooked in GameHud.Hook.)
        ///
        /// Uses the logic team's reason-returning API (RB-2.7 #20):
        /// StoreSimulation.TryRestockShelf(shelf, out reason) → RestockResult.
        /// HudLayout27.RestockReason remains the PREDICTIVE twin of that API — it
        /// never spends, so button interactable states and OnRefused toasts (which
        /// must explain without executing) use it; the executed path here always
        /// prefers the sim's own reason and falls back to the prediction only if
        /// the sim returns none.</summary>
        public void RestockShelfWithFeedback27(Shelf shelf)
        {
            var s = game != null ? game.Sim : null;
            if (s == null || shelf == null) return;
            var result = s.TryRestockShelf(shelf, out string reason);
            int units = result.Units;
            if (units > 0)
            {
                // A partial success carries its own note (e.g. warehouse-only move).
                Toast(reason != null ? $"+{units} {shelf.Product.name} — {reason}" : $"+{units} {shelf.Product.name} — shelf stocked!", Palette.Go);
                Feedback(true, false);
            }
            else
            {
                Toast(reason ?? HudLayout27.RestockReason(s, shelf) ?? "Couldn't restock that shelf", new Color(1f, 0.62f, 0.55f), true);
                Feedback(false, false);
            }
            if (_picker21 != null && _picker21.gameObject.activeSelf && _pickerShelf == shelf) RefreshPicker21();
            _traySeenKey = ""; // the Build tray re-reads Done/restock state this frame
        }

        // ------------------------------------------------------------------ #21 starter tour
        void BuildTutorial27()
        {
            // Ghost/pulse ring: a gold outline that sits over the real target.
            _tutPulse27 = UiKit.Rect("TutPulse27", _popups);
            var ring = _tutPulse27.gameObject.AddComponent<Image>();
            ring.color = new Color(1, 1, 1, 0);
            ring.raycastTarget = false;
            var outline = _tutPulse27.gameObject.AddComponent<Outline>();
            outline.effectColor = Palette.Gold;
            outline.effectDistance = new Vector2(6, -6);
            _tutPulse27.gameObject.SetActive(false);

            // Picture-first panel: big icon disc + one short caption + Skip.
            var card = UiKit.Panel("TutCard27", _safe, Palette.Cream);
            _tutCard27 = card.rectTransform;
            _tutCard27.Anchor(new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0), new Vector2(0, 236), new Vector2(-48, 190));
            UiKit.Shadow(card, 8, 0.5f);
            var disc = UiKit.Panel("Disc", _tutCard27, Palette.Gold, UiKit.CircleSprite);
            disc.type = Image.Type.Simple; disc.raycastTarget = false;
            disc.rectTransform.Anchor(new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(24, 0), new Vector2(120, 120));
            _tutIcon27 = UiKit.Label("I", disc.transform, "!", 62, Palette.MaroonDeep, true, TextAnchor.MiddleCenter);
            _tutIcon27.rectTransform.Stretch();
            _tutCaption27 = UiKit.Label("Caption", _tutCard27, "", 44, Palette.InkNavy, true);
            _tutCaption27.rectTransform.Stretch(168, 240, 16, 16);
            _tutCaption27.resizeTextForBestFit = true; _tutCaption27.resizeTextMinSize = 26; _tutCaption27.resizeTextMaxSize = 44;
            var skip = UiKit.Button("Skip", _tutCard27, "Skip \u00BB", Palette.Cream, EndTutorial27, 32);
            ((RectTransform)skip.transform).Anchor(new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(-20, 0), new Vector2(200, 100));
            _tutCard27.gameObject.SetActive(false);
        }

        /// <summary>Start (or restart) the starter tour. Replayable from MORE → Help;
        /// it layers over the 2.1 checklist/FTUE state and never touches sim state —
        /// skipping or finishing changes nothing but the overlay.</summary>
        public void StartTutorial27()
        {
            _tutStep27 = 0;
            _tutAutoStarted27 = true;
            if (_tutCard27 != null) _tutCard27.gameObject.SetActive(true);
        }

        void EndTutorial27()
        {
            _tutStep27 = -1;
            if (_tutCard27 != null) _tutCard27.gameObject.SetActive(false);
            if (_tutPulse27 != null) _tutPulse27.gameObject.SetActive(false);
            if (store != null) store.TutorialGhostHide28(); // RB-2.8 (#21): the ghost cast bows out
        }

        RectTransform TutTarget27(int step)
        {
            switch (step)
            {
                case 0: return _dockBtns27[0] != null ? (RectTransform)_dockBtns27[0].transform : null;
                case 1: return _layoutBar;
                case 2: return _picker21;
                case 3: return _picker21;
                case 4: return _layDone != null ? (RectTransform)_layDone.transform : null;
                default: return _topBar27;
            }
        }

        static readonly string[] TutIcons27 = { "B", "S", "P", "R", "O", "$" };

        void UpdateTutorial27(StoreSimulation s, float dt)
        {
            // Auto-start once, for a brand-new store, after the title is dismissed.
            if (_tutStep27 < 0 && !_tutAutoStarted27 && _startCardDismissed
                && (_menu21 == null || !_menu21.gameObject.activeSelf)
                && !s.SetupDone && s.FtueStep == 0)
                StartTutorial27();
            if (_tutStep27 < 0) return;
            if (_open != SheetKind.None || (_modal != null && _modal.gameObject.activeSelf)) { _tutCard27.gameObject.SetActive(false); return; }

            bool placed = false, assigned = false, stocked = false;
            foreach (var sh in s.Shelves)
            {
                if (sh.Placed) placed = true;
                if (sh.Placed && sh.Assigned) assigned = true;
                if (sh.Placed && sh.Assigned && sh.Stock > 0) stocked = true;
            }
            // Un-failable, state-checked (same philosophy as FtueTracker): each step
            // completes the moment the sim says its action already happened.
            int step = _tutStep27;
            bool done =
                step == 0 ? store != null && store.LayoutMode :
                step == 1 ? placed :
                step == 2 ? assigned :
                step == 3 ? stocked :
                step == 4 ? s.StoreOpen :
                /* step 5 */ s.Served > 0;
            if (done)
            {
                step++;
                if (step >= HudLayout27.TutorialCaptions.Length)
                {
                    EndTutorial27();
                    Toast("That's the loop — stock, sell, grow!", Palette.Go);
                    _juice?.CelebrateAtBaron(24);
                    return;
                }
                _tutStep27 = step;
                // RB-2.8 (#21): the Baron's lightbulb pops at every new idea.
                if (store != null) store.FlashIdea28();
            }
            // RB-2.8 (#21): the ghost Baron + ghost shelf stand where the step
            // happens, refreshed every frame so they track the store.
            if (store != null) store.TutorialGhostShow28(step, s);
            _tutCard27.gameObject.SetActive(true);
            _tutCaption27.text = HudLayout27.TutorialCaptions[step];
            _tutIcon27.text = TutIcons27[Mathf.Clamp(step, 0, TutIcons27.Length - 1)];

            // RB-2.8 (#21): step 5 pulses an ACTUAL CUSTOMER in the world —
            // the ring sits on the first live shopper, not on a UI panel.
            if (step == 5 && store != null && store.cam != null && store.FirstCustomerWorld28(out var custWorld))
            {
                Vector3 sp = store.cam.WorldToScreenPoint(custWorld);
                if (sp.z > 0 && RectTransformUtility.ScreenPointToLocalPointInRectangle(_popups, new Vector2(sp.x, sp.y), null, out var lp2))
                {
                    _tutPulse27.gameObject.SetActive(true);
                    _tutPulse27.anchoredPosition = lp2;
                    float pulse2 = 1f + 0.06f * Mathf.Sin(Time.unscaledTime * 5f);
                    _tutPulse27.sizeDelta = new Vector2(190, 240) * pulse2;
                    return;
                }
            }
            // Pulse ring over the actual target (dock door, tray, picker, Done…).
            var target = TutTarget27(step);
            if (target != null && target.gameObject.activeInHierarchy)
            {
                _tutPulse27.gameObject.SetActive(true);
                var corners = new Vector3[4];
                target.GetWorldCorners(corners);
                Vector2 min = new Vector2(float.MaxValue, float.MaxValue), max = new Vector2(float.MinValue, float.MinValue);
                foreach (var c in corners)
                {
                    Vector2 sp = RectTransformUtility.WorldToScreenPoint(null, c);
                    RectTransformUtility.ScreenPointToLocalPointInRectangle(_popups, sp, null, out var lp);
                    min = Vector2.Min(min, lp); max = Vector2.Max(max, lp);
                }
                _tutPulse27.anchoredPosition = (min + max) * 0.5f;
                float pulse = 1f + 0.05f * Mathf.Sin(Time.unscaledTime * 5f);
                _tutPulse27.sizeDelta = (max - min + new Vector2(18, 18)) * pulse;
            }
            else _tutPulse27.gameObject.SetActive(false);
        }

        // ------------------------------------------------------------------ per-frame
        void UpdateRevamp27(float dt)
        {
            var s = game != null ? game.Sim : null;
            if (s == null) return;
            LayoutNotices27();
            UpdateBadges27(s);
            UpdateTutorial27(s, dt);
            UpdateBaron27(s, dt); // BARON HOOK (2.7 workstream 5, #10): Baron-mode bar state (GameHudBaron27.cs)
            if (_rankChip27 != null)
                _rankChip27.text = "\u265A " + s.TierDef.name + (s.Franchises > 0 ? $"  ·  Franchise #{s.Franchises}" : ""); // crown + rank name
            if (_goalMore27 != null)
            {
                int left = s.E.goals.Count - s.GoalIdx - 1;
                _goalMore27.text = left > 0 ? $"+{left}" : "";
                _goalMore27.transform.parent.gameObject.SetActive(left > 0 && !s.AllGoalsDone);
            }
            if (_repFace27 != null)
                _repFace27.color = s.Rep >= 60 ? Palette.Go : s.Rep >= 30 ? Palette.Gold : Palette.BaronRedBright;
            // While the Build tray owns the bottom lane, the tour card rides above it.
            if (_tutCard27 != null && _tutStep27 >= 0)
            {
                // In Layout mode the goods picker rides at 560..960; the tour card
                // sits above it there, and above the dock in the open store.
                float want = store != null && store.LayoutMode ? 984f : 236f;
                var ap = _tutCard27.anchoredPosition;
                if (!Mathf.Approximately(ap.y, want)) _tutCard27.anchoredPosition = new Vector2(ap.x, want);
            }
        }
    }
}
