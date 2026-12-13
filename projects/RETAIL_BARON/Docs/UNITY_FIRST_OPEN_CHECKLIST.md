# Unity first-open checklist (updated 2026-12-12)

The 2026-12-10 version of this checklist described a working copy that was older than `main`. It is replaced
by the steps below. Record results in `Docs/VERIFICATION_LOG.md`.

1. Open in Unity 6000.3.30f1. Expect no compile errors and no "missing script" warnings.
2. URP is already assigned (`Assets/_Project/Settings/RetailBaron_URP.asset`, Graphics and every Quality level).
   If models import pink or untextured, run **Assets > Reimport All** once.
3. Menu **Retail Baron > 1**, then **3** (Auto-fill), then **2** (Build Store scene). The Auto-fill log line
   should report the products, gondolas, floors, characters, signs, decor and rival pieces, and the shopper count
   should be 20 (plain variants; outlined versions and kit parts are skipped).
4. Test Runner > EditMode > Run All: 24 tests should pass.
5. Press Play: check the HUD in a portrait Game view (1080x1920 and a 19.5:9 phone), tap a shelf, tap the line,
   open Upgrades / Town / Settings, visit a rival, close and reopen to see Welcome Back.
6. Android: set the package name, build to a mid-range phone, run the Tier 5 rush check from
   `Docs/AAA_Polish_Package/Checklists/PERFORMANCE_BUDGET.md`.
