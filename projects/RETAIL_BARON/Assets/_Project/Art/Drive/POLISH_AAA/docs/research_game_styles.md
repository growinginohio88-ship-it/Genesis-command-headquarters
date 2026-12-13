# Retail Baron — Game Style Research

Research date: 2026-12-08. Purpose: inform a unified, ownable style direction for
Retail Baron (stylized toy-like 3D retail tycoon; chunky rounded characters ~60 px
tall on phone; high 3/4 camera; warm/friendly; navy/gold/red palette).

Method note: findings below are from web sources (store/review/industry pages) plus
visual-style inference from those descriptions. Where a claim is our inference for
Retail Baron rather than a sourced fact, it is marked **[RB]**.

---

## 1. Realism spectrum — where successful games sit

| Game | Position on spectrum | Evidence / notes |
|---|---|---|
| Idle Miner Tycoon | 2D cartoon, zero realism | Bright 2D, cheerful cartoon workers/managers, clear simple buttons; identity carried by character portraits and colour, not detail. |
| Idle Supermarket Tycoon | Low-poly 3D cartoon | Colourful cartoony, distinct expressive customers, department visual identity; praised as cute/charming, criticised when it reads "generic low-poly / Unity asset store" and "simplistic/outdated". |
| My Perfect Hotel | Low-poly 3D arcade-idle | Bright, clean, bouncy; faceless/low-detail characters are acceptable because motion, colour blocks and task indicators carry readability. Lags when fully staffed — perf is part of the style budget. |
| Supermarket Simulator (PC/mobile clones) | Low-poly "realistic-ish" first person | Simple clean low-poly, product packaging/labels and clutter sell the fantasy; readability comes from labels and interaction highlights, not character charm. Camera is first/third person, so it can afford thinner proportions and denser shelves than a 60 px crowd game. |
| Township | Painted isometric cartoon | Clean line work, warm palette, animated buildings; art has aged well because of consistent house style and animation polish at zoom level, not realism. |
| Hay Day | Painted isometric cartoon (Supercell) | Chunky exaggerated shapes, bright saturated colour, soft gradients, glossy highlights, often heavy outlines; toy-like simplification for small-screen recognition. |
| Two Point Hospital/Campus | Claymation-inspired stylized 3D | Exaggerated characters, vibrant colour, humorous animation; "claymation/Aardman" look gives identity and timelessness. Closest premium reference for a management sim with tiny people. |
| Industry trend 2025 | Stylization over realism on mobile | Flat design, 2.5D and expressive low-poly/stylized 3D outperform hyper-realism on mobile due to performance and readability; realistic 3D is selective (racing/shooters), not casual management. |

**Conclusion:** every successful comparator sits in the **stylized/cartoon** band.
None of the tycoon/idle/management hits use photorealism. The split that matters is
not realistic-vs-cartoon; it is **generic low-poly vs. authored stylized**:

- Generic low-poly (flat shading, asset-store proportions, no signature palette) is
  explicitly called out as lacking personality in Idle Supermarket Tycoon coverage.
- Authored stylized (Supercell chunky/glossy, Playrix clean/warm, Two Point
  claymation) ages well and is recognisable from a thumbnail.

**[RB]** Retail Baron should sit at **"premium toy / clay-diorama stylized 3D"**:
more modelled and smooth than idle low-poly, less painterly than Hay Day/Township,
less grotesque than Two Point. Realism target: **2/10** — real-world *referents*
(shelves, tills, products) with toy proportions, toy materials, no photoreal texture.

## 2. Style dimensions

### Outline vs no outline
- Supercell/Hay Day: heavy dark outlines on characters/icons, bevelled glossy UI.
- Township/Playrix: clean line work, softer than Supercell; separation mostly by
  value/colour and painted edges.
- Idle low-poly (Supermarket Tycoon, My Perfect Hotel, Supermarket Simulator):
  generally **no outline**; separation by flat colour blocks and lighting. Works
  while scenes are sparse; crowds/shelves merge when busy.
- Two Point: no hard ink outline; clay forms separate by colour, shadow and motion.
- Technique: inverted-hull outline is cheap (one extra draw per mesh) and robust;
  screen-space edge detection is precise but a post pass. Toon shading itself is
  cheap and readability-friendly.

**[RB] Recommendation: selective ink, not universal ink.**
- Characters, Baron, hero props (basket/bag/phone): thin **navy-brown inverted-hull
  outline** (~1–1.5 px at game camera), because they move over busy floors/shelves.
- Fixtures/products/environment: **no hull outline** (perf + visual noise at 12
  shelves × products); separate by value contrast, contact shadow/AO, and a darker
  "ink edge" trim colour baked into geometry (kick plates, shelf lips, frames).
- UI/icons: keep the existing **3 px navy outline** system — it already matches the
  character ink and is the strongest cross-package glue Retail Baron has.
- This gives a recognisable "inked toy" read without paying outline cost on ~200
  instanced objects or turning the store into a colouring book.

### Shading
- Winners use flat colour + soft gradient/highlight (Supercell), painted soft
  shading (Playrix), or smooth clay shading (Two Point). Hard flat-shaded facets
  read "cheap/generic" in idle coverage.
- Cel/toon shading quantizes light into 2–5 bands; a soft 3-band ramp keeps form
  while staying graphic, and coloured (cool) shadows look better than grey.

**[RB]** Smooth normals everywhere (already v2) + **soft 3-band toon ramp**
(shadow ~0.62, mid ~0.85, lit 1.0) with **warm key / cool navy-tinted shadow**,
one clear highlight, no specular except gold/glass/screens. Matte "vinyl toy"
roughness ~0.8; gold metallic; screens/LED emissive only. This is the single
biggest unifier across WO-01–09 packages that were built with different renderers.

### Palette saturation
- All comparators: bright/saturated, warm, family-friendly. Supercell = most
  saturated + glossy; Township = warm but calmer; Two Point = vibrant with teal/
  clinical accents; idle low-poly = saturated but undifferentiated (everything
  equally loud → nothing stands out).
- Icon/readability guidance: one meaning per colour, value contrast first,
  characters most saturated, environment calmer.

**[RB] Saturation hierarchy (the discipline generic idle games lack):**
1. **Most saturated:** characters' clothing, products, UI buttons, VFX, markers.
2. **Mid:** department tints, rival accents (Voltage cyan/magenta, Page & Quill
   burnt orange, Bloom & Stem pink/green), signage.
3. **Calmest (~30% less saturated, lighter value):** floors, walls, gondola bodies,
   checkout counters — the "stage".
Brand anchors stay navy `#0B1120`, Baron red `#7F1D1D`, gold `#FACC15`, cyan
`#38BDF8` as accent only. Gold is the signature: trim, crowns, price-strip accents,
tier progression (more gold = richer store). Red is Baron/awning/urgency only —
never a generic department colour, so red always means "Baron or attention".

### Character proportions
- Realistic adult ≈ 7.5 heads; heroic ≈ 8; cartoon/chibi ≈ 2–6 heads depending on
  source; mobile cute characters often 2.5–3.5 heads for small-screen readability.
- Supercell: chunky simplified silhouette, large head, reads at thumbnail size,
  signature prop per character.
- My Perfect Hotel: faceless is viable when uniform colour + motion identify role.
- Two Point: exaggerated heads/faces, expression carries personality at distance.

**[RB]** Lock shoppers/staff at **~3 heads tall** (head ≈ 32–36% of height),
short limbs, oversized hands/feet, wide cheek/face plane, eyes low on the face.
Baron slightly taller/wider with hat silhouette — recognisable in pure black fill.
Role = silhouette + colour block (cashier apron+cap, stocker box, rival uniforms),
never facial detail. Face detail is for portraits/icons/close-ups only; at 60 px
the face should reduce to eyes + smile + cheek dots. Diversity via skin tone, hair
silhouette and clothing colour blocks — the three things that survive shrinking.

### UI icon style
- Supercell: bevelled, rounded, glossy, thick outline, heavy rounded display type.
- Idle Miner: clear simple buttons/menus; portrait-led identity.
- Icon guidance: silhouette first, one dominant feature exaggerated, outline/rim
  separation from slot, consistent angle/lighting/framing, test at real size and
  in greyscale; detail smaller than a pixel becomes noise; 2–3 colours max at
  small size; colour meaning consistent, never colour-alone (colour-vision).

**[RB]** Keep WO-08 system (128 grid, 3 px navy outline, corner radius 10, shine)
and WO-05 product icons, but unify: same navy ink, same top-left light, same
gold/navy framing for rewards, department-colour chip behind product icons.
Every icon must pass: black-fill silhouette test, 28 px test, greyscale test.
Product icons should match the 3D product's dominant colour + silhouette exactly
(same red crate of apples in icon, shelf and basket) — cross-recognition is the
tycoon genre's core readability trick.

## 3. Readability at small size — lessons

1. **Silhouette before detail.** If it doesn't read as a black shape at 60 px
   (character) / 28–48 px (icon), no texture or detail pass will save it.
2. **One dominant feature per asset**, exaggerated: Baron's hat+monocle, drone's
   guard rings, cake's pink tiers, Voltage's neon bolt. Everything else simplifies.
3. **Value contrast beats hue contrast.** Busy saturated scenes fail in greyscale
   first. Stage (floor/walls) light+calm; actors/products darker or more saturated.
4. **Colour = meaning, consistently.** Department colour, rival colour, gold =
   money/progress, red = urgency/Baron, cyan = tech/info. Never reuse a meaning
   colour decoratively.
5. **Motion is readability.** Bouncy walk, squash on pickup, patience bubble,
   markers above heads. Idle hits are praised for lively animation more than model
   detail; a still crowd at 60 px is wallpaper.
6. **Contact shadow under every actor/prop.** Cheapest depth cue at high 3/4
   camera; prevents "floating sticker" look when outlines are selective.
7. **Test at real size, on real backgrounds, in greyscale.** Editor zoom lies.
   390×844, 60 px character, 28 px icon, busy shelf behind — that is the asset.
8. **Perf is a style constraint.** My Perfect Hotel lags when fully staffed;
   Idle Supermarket's simplicity is also its smoothness. Detail that costs FPS
   costs the "satisfying" feel the genre sells. Instance repeats, cap materials,
   outline selectively.

## 4. Retail Baron unique style identity — recommendations

### Name the look: "Gilded Toybox"
A miniature department-store diorama: vinyl-toy people, bevelled chunky fixtures,
navy ink, gold trim that grows with your empire, red-and-cream awning stripes as
the recurring pattern motif (entrance, sign, UI headers, Town map). Warm cream/
walnut stage, saturated toy actors. It should look like a toy shop window you
want to reach into — not a supermarket simulator, not a Supercell clone.

### Borrow
- **Supercell:** chunky silhouette, large head, glossy highlight, thick UI outline,
  signature prop per character, thumbnail-first design. (Borrow principles, not
  shapes/palette — avoid direct imitation.)
- **Township/Playrix:** warm calm stage, clean line, animation polish on fixtures
  (conveyor, doors, drone, balloons), cohesive house style across every screen.
- **Two Point:** clay/toy material feel, exaggerated expression, humour in props
  and signage, timelessness over trend-chasing.
- **Idle Supermarket/My Perfect Hotel:** department colour identity, clear task
  indicators, satisfying colour-block progression (store visibly richer per tier),
  performance discipline.
- **Idle Miner:** portrait-led character identity, simple clear buttons, manager/
  staff personality cards.
- **Supermarket Simulator:** product packaging charm and shelf abundance — but
  translated to toy scale (oversized readable products, no tiny label text).

### Avoid
- Generic low-poly flat-shaded asset-store look (the #1 criticism of the genre).
- Photoreal textures, realistic proportions, first-person clutter, tiny label text.
- Everything-saturated rainbow scenes; pastel wash; grey shadows; thin lines.
- Faceless crowd as the *only* identity (fine for background shoppers, but Baron/
  staff/rivals need faces + silhouettes — they are the brand).
- Copying Supercell/Playrix/Two Point shapes, palettes or UI chrome directly.
- Outline on everything; bloom/neon outside Voltage; gradients that muddy at 28 px.

### Differentiate
1. **Gold progression language:** Tier 1 = scuffed + no gold; each tier literally
   adds gold trim/inlay/crowns. No comparator visualises wealth growth in trim.
2. **Baron as mascot-system:** top hat + monocle + cane silhouette repeated as
   crown motif in logo, UI, markers, VFX stamp, Town map pins, audio sting visual.
3. **Awning-stripe motif:** red/cream stripes = player store; rivals each get a
   pattern (Voltage LED lines, Page & Quill book spines, Bloom & Stem petals) —
   pattern, not just colour, identifies ownership at a glance.
4. **Navy ink + cream stage:** darker, more "evening department store" than the
   bright-green/blue idle field; gold/red pops harder against navy/cream.
5. **Department crests + colour + pattern** triple-coding (icon, hue, motif) so
   departments read for colour-blind players and at 60 px.
6. **Toy materials, real retail logic:** shelves/tills/queues behave like a real
   store, but everything is bevelled, rounded, slightly oversized — "proper shop,
   toy execution" is the gap between idle-cute and simulator-real.

### Concrete style rules to apply in polish pass
- Proportions: ~3 heads, head 32–36% height, hands/feet +30%, bevel every hard edge.
- Shading: smooth normals, soft 3-band toon, warm key, navy-tinted shadow, matte
  vinyl (roughness ~0.8), gold metallic, emissive only screens/signs/LED/markers.
- Outline: navy-brown inverted hull on characters/hero props only; UI 3 px navy;
  environment separated by value + contact shadow + dark trim geometry.
- Palette: saturation hierarchy actors/products > departments/rivals > stage;
  gold = progress, red = Baron/urgency, cyan = tech/info.
- Detail budget: spend tris on silhouette (hair, hats, product shape, fixture
  profile), not surface noise. Detail smaller than ~3 px at game camera is deleted
  or merged into a colour block.
- Every asset passes: 60 px / 28 px test, black-silhouette test, greyscale test,
  busy-background test, colour-blind meaning check (shape+colour, never colour alone).

---

## Sources

- Idle Supermarket Tycoon — colourful cartoony style, distinct customers, department identity: https://ipaomtk.com/idle-supermarket-tycoon-shop/
- Idle Supermarket Tycoon — low-poly flat shading, "generic" criticism: https://playgama.com/blog/top-games/top-10-tycoon-games-january-2026/
- Idle Supermarket Tycoon — cute/charming praise, simplistic/outdated criticism: https://gamebrain.co/game/idle-supermarket-tycoon-shop
- My Perfect Hotel — bright clean 3D, bouncy animation, lag when fully staffed: https://www.iofreeonline.com/game/id/1635760774.html
- My Perfect Hotel — colourful cartoon 3D, smooth animation: https://www.seeles.ai/games/simulation/my-perfect-hotel-hotel-management-game
- Township — clean line work, warm palette, Playrix house style, animation polish: https://appcomrade.com/google-play/township-com.playrix.township/
- Township — vibrant cartoon isometric, smooth animation: https://lasotifa.com/township-game-the-ultimate-city-building-farming/
- Supercell/Hay Day style — chunky, saturated, soft gradients, glossy, heavy outlines, toy-like small-screen simplification: https://stylogeny.com/styles/supercell-cartoon-mobile-art/
- Two Point Hospital — claymation-inspired, exaggerated characters, vibrant humour: https://gamebrain.co/game/two-point-hospital
- Idle Miner Tycoon — bright 2D cartoon, cheerful workers, clear simple UI: https://blog.mrmine.com/idle-miner-tycoon-vs-mr-mine/
- Supermarket Simulator — simple clean low-poly, cozy: https://zakesa.itch.io/supermarket-simulator
- Mobile art trends 2025 — stylization over realism, stylized/low-poly 3D, performance: https://omisoft.net/blog/mobile-game-art-guide-2025-styles-tools-and-best-practices/
- Indie/mobile style guide — mobile readability, bright readable visuals, large UI: https://vsquad.art/blog/articles/mastering-indie-game-art-styles-a-developers-guide/
- Icon readability — silhouette, one dominant feature, value contrast, real-size/greyscale tests: https://blog.makko.ai/item-icons-that-read-small/
- Icon checklist — silhouette, colour meaning, consistency, smallest-size test: https://pngnix.com/guide.php?g=game-icon-readability-checklist
- HUD readability — outlines/backing panels, large type, bold rounded fonts: https://startbase.ai/blog/game-ui-hud-design
- Character proportions — realistic 7.5 heads, cartoon/chibi 2–6 heads, silhouette test: https://game-design-development.vercel.app/Lecture%2014%20Building_Humanoids_3D_Games
- Chibi/casual proportions — big head, short limbs, rounded, thumbnail readability: https://genioplus.com/en/styles/chibi-casual
- Toon shading/outlines — cel bands, inverted-hull cost/benefit, rim light: https://masterallarts.com/learn/threejs-from-zero/s4-09-stylized-npr/
