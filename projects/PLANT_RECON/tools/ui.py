#!/usr/bin/env python3
"""Tiny uiautomator helper for the smoke test. Usage:
  ui.py find DUMP.xml "Text"     -> prints "x y" centre of first node whose text/content-desc equals or starts with Text
                                    (exact case first; Android versions differ in capitals, such as DON'T ALLOW)
  ui.py has DUMP.xml "Text"      -> exit 0 if any node text/content-desc contains Text
  ui.py list DUMP.xml            -> prints every label on the screen"""
import re
import sys
import xml.etree.ElementTree as ET

mode, path, needle = sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else ""
root = ET.parse(path).getroot()
nodes = list(root.iter("node"))
labels = lambda n: [n.get("text") or "", n.get("content-desc") or ""]
if mode == "list":
    print(" | ".join(dict.fromkeys(l for n in nodes for l in labels(n) if l)))
    sys.exit(0)
if mode == "has":
    sys.exit(0 if any(needle.lower() in l.lower() for n in nodes for l in labels(n)) else 1)
low = needle.lower()
matchers = (lambda l: l == needle, lambda l: l.startswith(needle), lambda l: l.lower() == low)
for matches in matchers:
    for n in nodes:
        if any(matches(l) for l in labels(n)):
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
            print((x1 + x2) // 2, (y1 + y2) // 2)
            sys.exit(0)
sys.exit(1)
