#!/usr/bin/env python3
"""PR-027 research: the one-time final test photos, collected with collect_focus.py's rules.

collect_focus.py's own sealed split needs observers absent from the whole manifest, and almost every
active CC0/CC-BY observer is in it, so it is far too small (138 photos). This roster instead takes *new photos*
by test-bin observers. No model was ever fitted on those observers' photos, and every photo that has
already been looked at (all manifest rows) is excluded. Limit to state with any result: some of the same
people's other photos appeared in earlier regression reports.

Do not embed-and-inspect, tune or choose anything on these photos. They are opened once, for a frozen candidate.
"""
import collect_focus as cf
import inat_manifest as im


def sealed_only(observer, known):
    if im.split_for(observer) != "test" or (observer not in known and cf.reserved_observer(observer)):
        return None
    return "sealed"


if __name__ == "__main__":
    cf.split_of = sealed_only
    cf.QUOTA = {"danger": {"sealed": 1000}, "lookalike": {"sealed": 300}, "common": {"sealed": 120}}
    cf.CANDIDATES = {"danger": 400000, "lookalike": 100000, "common": 40000}
    cf.main()
