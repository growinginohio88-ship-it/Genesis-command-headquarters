# HOE-ALPHA-RECOVERY-001 — checkpoint C
Third source slice based on 0337973ebd56fa969ee0b98976b2b21b819a7abf.

Air and orbital report decks now have a selected-round action. Air resolves only the selected pair of still eligible in-range bases using the existing fighter loss engine. Orbital uses the existing nation-pair fleet scope; it does not iterate other wars for combat. Actual current strengths, missions, doctrines and tech gates remain authoritative. Prior reports are used as freshness tokens, preventing old report buttons from repeating an already resolved round. The normal world calendar does not advance. The matching automatic pair is skipped on the same world turn after manual advancement.

This is **not yet a complete independently scheduled combat session architecture**. New operations are discovered by the existing world-driven systems; report-driven rounds are the initial manual command path. Existing automatic world scheduling on later turns is unchanged, pending a unified policy. Overlapping air/base or orbital forces in multiple wars and report eviction limits need explicit scheduling acceptance. Orbital scope remains nation-wide fleet exchange, not a new spatial theater. Pending-order safeguards are deliberately conservative. The standalone lab retains its existing isolated clock.

New regression tests in tests/combat/independent_domain_rounds.test.mjs are written but unexecuted. Existing tests may require adaptation, and current campaign UI behavior has not been tested in a browser. Full Grok visual integration, independent withdrawal, save and replay acceptance, all-era UI matrix, air lock verification and final clock/balance policy remain open.

No APK, PR, merge or release authorized. Roll back as a unit if acceptance fails.
