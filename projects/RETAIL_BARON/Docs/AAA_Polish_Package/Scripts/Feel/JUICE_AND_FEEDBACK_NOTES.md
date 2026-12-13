# Retail Baron — Juice & Feedback Notes

The simulation already exposes the right events. Juice must sell **impact and competence**, not cuteness.

Source of truth for triggers: existing `RB_Juice_Haptics_Spec` / 12-trigger table wired through `JuiceDirector` + `AudioDirector` + haptics.

---

## 1. Trigger map (keep, elevate quality)

| Trigger | Visual | Audio | Haptics | Notes |
|---------|--------|-------|---------|-------|
| Sale (manual) | Coin burst + stronger float text | Crisp register / coin | Medium impact | Combo multiplies feel |
| Sale (auto) | Lighter coin | Softer register | Light | Still readable |
| Combo step | Flare / ring pulse | Rising tick | Light–medium | Window visibility matters |
| Restock | Pop-in (0.6 → 1.08 → 1.0) | Soft thud / pack | Light | Per shelf |
| Sold out | Puff + shelf flash | Dry empty cue | Light | Pairs with rep loss |
| Walkout | Storm / leave trail | Frustrated short cue | Medium | Do not over-comedy |
| Goal complete | Confetti / stamp | Success chord | Medium | Short, sharp |
| Tier up | Fireworks / floor color shift | Bigger success | Heavy | Status moment |
| Upgrade bought | Icon pulse + cash spend | Confirm | Light | |
| Rush start | Banner + traffic surge | Tension riser | Medium | |
| Rush end | Banner out | Release | Light | |
| Rival buyout | Gold banner takeover | Acquisition sting | Heavy | Empire moment |

---

## 2. Quality bar

- Prefer fewer, sharper particles over spam
- Gold and controlled bright accents on success; avoid rainbow confetti defaults
- Synthesized placeholders are acceptable until final banks land — never silent
- Reduced-motion: replace big moves with color flashes, scale pulses, and sound/haptics

---

## 3. Baron reactions

- Celebrate on tier-up, big combo, goal complete, buyout
- Concern / glance on repeated walkouts or empty shelves
- Keep performances short; never block input

---

## 4. Sound bank rules

- Empty slot → synthesized placeholder (already designed)
- Final banks should be dry enough for mobile speakers
- Music: warm, modern, low-intrusion; intensity can lift during rush

---

## 5. Haptics

- Android: amplitude waveforms where available
- iOS: heavy hits only for major moments (tier-up, buyout)
- Always respect system / in-game vibration toggle

---

## 6. Implementation order

1. Confirm all 12 simulation events still fire into JuiceDirector
2. Replace any remaining “cute” default particle colors with palette-aligned sets
3. Add reduced-motion branches
4. Swap placeholders for final VFX-01..09 and audio banks when art delivers
5. Device listen + feel test on at least one mid-range Android and one iPhone

---

## Acceptance

- Every major action has immediate feedback under 100 ms perceived
- Tier-up and buyout feel like the biggest moments in the game
- Walkouts feel like a real cost, not a joke
- Game is never silent; reduced-motion still readable
