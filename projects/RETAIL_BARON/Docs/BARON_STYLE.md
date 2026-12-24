# THE BARON STYLE STANDARD — Franchise Visual Law (v1.0, 2026-12-19)

*Set by Mark (CEO), 2026-12-19: "Lets give it a style, that people dont think is AI…
and can be recognized quickly as the Baron franchise." Every future Baron title
inherits this standard. The test for any asset, screen or screenshot:*
**"Could this be any AI tycoon game — or is it unmistakably Baron?"**

## 1. The Triad (franchise palette)
| Role | Name | Hex |
|---|---|---|
| Primary | Imperial Maroon | `#5A1220` (deep `#3D0A14`, bright `#7E1B30`) |
| Metal | Baron Gold | `#F2C14E` (brass `#D9A441`) |
| Ground | Baron Cream | `#FAF3E3` |
Maroon + gold + cream carry every surface: panels, dock, signage, packaging,
the Baron's tailcoat. If a screenshot's dominant hues aren't the triad, it's wrong.

## 2. The Signature Accent — Baron Teal `#0E7C6B`
ONE accent, and it is spent in exactly one way: **go / confirm / money moments**
— PLAY, Open Store, Restock's price tag, positive cash, success states.
It never decorates, never fills backgrounds, never appears on a character
(the Baron's necktie is red — that's the one sanctioned exception in dress).
Players must be able to learn "teal = press me / good news" in one session.
No other saturated accent may compete with it.

## 3. Line rule
Confident flat shapes. Where a line exists it is ONE weight — a warm dark
maroon-brown (`#2A0D12`), never black, never doubled, with a slight organic
wobble (hand-inked, not vector-perfect). No airbrushed gloss, no smooth
plastic gradients, no sparkle scatter, no detail soup. If a shape needs a
gradient to read, redraw the shape.

## 4. Shadow rule
Two tones only: the base tone and ONE shadow tone, a flat step down
(≈ 18% darker, hue-shifted warm). Plus the soft elliptical blob shadow under
feet and fixtures in the 3D-ish store view. No ambient occlusion gradients,
no drop-shadow filters on UI art, no glow — except the marquee bulbs, which
are a sign, not an effect.

## 5. The Motif — the Crowned Cart
The crowned-cart crest is the franchise stamp. It appears on: the store sign,
the shopkeeper's apron badge, the door crest, shelf price strips, the loading
board, packaging (product packs carry their picture inside a gold-rimmed
frame in the same language), and the floor inlay at higher tiers. Rule: the
crest (or its gold-rim language) is visible in every screenshot of the store.
Future titles stamp their own variant — same cart, same crown.

## 6. Silhouette language (characters)
Round heads, readable silhouettes at thumbnail size, proportions locked to
the character bible (`BARON_CHARACTER.md`). The Baron: tall maroon top hat
(or bowler in Shopkeeper dress), gold band, full moustache, tailcoat — from
the front, the side AND the back (2.2 added genuine side/back art; the
silhouette must survive all three). The cast keeps one shape grammar:
heads ≈ ⅓ of body height for adults, soft shoulders, no sharp angles.
A new character that doesn't read at 64 px is rejected.

## 7. Typography & UI furniture
Cream panels, gold borders, ribbon headers; maroon pills and dock; gold =
celebrate/confirm, teal = go (see §2). Illustrated medallion buttons
(maroon disc, gold rim, gold symbol) — never bare letters on shipped UI.

## 8. Known tolerances (judged, kept)
- Product icons carry their single flat shadow tone under the goods
  (a "shelf shadow"), consistent with §4; they do not use gloss highlights.
- Scenery may use muted natural colours (grass green, brick, sky) — the
  triad governs everything the FRANCHISE owns: store, staff, signage, UI.

*Enforcement: every art delivery is reviewed against §1–§7 with before/after
frames. Pieces that fail the unmistakably-Baron test are regenerated, not shipped.*

---

# v2.0 — BARON DECO (2026-12-21, Mark's 2.8 playtest directives)

*Mark: "we can set up our own style with it. Something uniquely Baron
franchise." + "Smooth as possible. I should know what im looking at easily"
+ "burgundy is too dark" + "brighten the buttons." This section supersedes
§1–§7 where they conflict; the unmistakably-Baron test still governs.*

## Palette — bright and cheerful
| Role | Name | Hex |
|---|---|---|
| Hero | Candy Apple Red | `#C1272D` (bright `#E03A31`) |
| Metal | Baron Gold / Brass | `#F2C14E` / `#D9A441` |
| Ground | Baron Cream | `#FAF3E3` |
| Wood | Warm Walnut | `#6B4632` family |
| Shadow/trim only | Burgundy | `#7A1622` (never large fills, never UI slabs) |
| Accent, sparing | Deep Green `#1E4D3B` + Baron Teal `#0E7C6B` for go/money |

Cream text on candy red; dark burgundy-brown text on gold/cream. Buttons
are candy/gold/cream with brass rims and clear pressed/selected states.
The framed icon art is the palette/character reference.

## Shape language — smooth stylized realism
Rounded forms and soft edges everywhere: lathe/sphere/capsule-based
geometry, smooth normals, no flat-shaded boxes for people or hero
fixtures. Gilded-Age department-store dressing: art-deco stepped trim,
sunburst/fan motifs, pinstripes, brass rails, walnut counters. Warm
lighting; the store should feel inviting at a glance on a phone.

## People (v2.1, 2026-12-21 — real character pipeline)
Mark on the 2.8.1 procedural cast: "those faces are freaky. Scary. Kids
will hate it. Lets try and get the proportions right at least. That art
style is horrific." Direction change: **procedural in-Unity humans are
placeholder/fallback only.** Shipping characters come from a dedicated
character creator (Character Creator 4 preferred; Blender + MPFB/MakeHuman
CC0 route as free alternative) on a Unity Humanoid rig with retargeted
animation — full brief in `Docs/CHARACTER_PIPELINE.md`.

Friendly proportions govern every source: adults ~5.5–6.5 heads tall
(slightly larger head for readability; not chibi, not photoreal-adult),
balanced shoulder/hip width, arms reaching mid-thigh, children smaller
with proportionally larger heads. Faces soft and warm: smaller warm eyes
with highlight (never big white staring orbs), gentle brows, small soft
nose, small closed smile, rosy cheeks welcome; no teeth grins, heavy
eyeliner, goggle-glasses, or gaunt cheeks. Hair as smooth rounded masses
(mesh cards, no strand sim). Skin tones varied and healthy. The Baron
stays the Baron — neat friendly moustache, subtle monocle, top hat,
candy-red tailcoat, gold trim — warm and welcoming like the icon art.
Staff uniforms distinct by role, clothing slots in candy/gold/cream.

Anti-uncanny layer is mandatory on real characters: eyelid blendshapes +
blinking, breathing, eye darts (see `CharacterLifeLayer`). URP Lit only,
no HDRP/SSS. Phone-crowd budget: ≤30k tris LOD0, ≤6 materials, ≤1024
textures. Presentation/approval frames on bright warm backgrounds —
never a dark void. Instantly knowing what you're looking at, and a kid
finding them friendly, are the acceptance tests.

## World rules (Mark, non-negotiable)
- Nothing decorative-but-nonfunctional; no show-only items. Blank canvas
  start: empty store + warehouse closet with back shelf; even the cash
  register is bought and placed by the player.
- Nothing billboards. Images, banners, signs, price boards are fixed in
  the world and never move as the camera/player moves.
- One cohesive style across characters, fixtures, store, closet, UI,
  title and splash — a screenshot should be unmistakably Baron.
