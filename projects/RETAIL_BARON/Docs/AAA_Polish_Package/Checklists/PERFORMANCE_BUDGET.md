# Retail Baron — Performance Budget

Reference target: **mid-range Android (≈2022)**, Tier 5 rush, portrait.

---

## Hard targets

| Metric | Target | Notes |
|--------|--------|-------|
| Frame rate | ≥ 58 FPS average, ≥ 50 FPS 1% low | During Tier 5 rush |
| Triangle count | ≤ 170–190k | Prefer ~140–170k with LOD1 |
| Draw calls | ≤ 120 (ideal ≤ 65–80) | After batching / instancing |
| App size | Keep under store comfort zone | Prior Opus/audio discipline still applies if any shared pipeline |

---

## Required techniques (already scoped in prior art passes)

1. **LOD1** for shoppers, staff, fixtures, products beyond ~9.5 m or when shopper count is high  
2. **Keep Baron at LOD0** (hero)  
3. **GPU instancing** for repeated product meshes where possible  
4. **Atlas-based materials** (character / environment / product atlases already in repo)  
5. **Avoid per-frame material instantiation**

---

## Test procedure

1. New Game → debug or cheat to Tier 5 with high traffic (or play through)
2. Trigger rush
3. Record FPS + tris + draw calls (Unity Stats / Frame Debugger / platform tool)
4. Note thermal throttling after 5–10 minutes
5. Repeat with reduced-motion on

---

## Fail conditions

- Average FPS < 50 during rush on reference device
- Unrecoverable hitching when many shoppers + stockers active
- VRAM / memory climb without bound across long session

---

## Sign-off

- Device: ______________________
- Build identity: _______________
- Tier 5 rush FPS avg / 1%: _____
- Tris / draws: _________________
- Result: PASS / FAIL
- Notes: _______________________
