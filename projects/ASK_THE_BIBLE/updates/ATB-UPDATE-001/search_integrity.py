"""Strict bidirectional KJV word families for both search modes."""
import re
import json

FAMILIES = [
    ["obey","obeys","obeyed","obeyeth","obeyest","obeying","obedient","obedience"],
    ["disobey","disobeys","disobeyed","disobeyeth","disobeying","disobedient","disobedience"],
    ["believe","believes","believed","believeth","believest","believing","believer","believers","belief"],
    ["forgive","forgives","forgave","forgiven","forgiveth","forgivest","forgiving","forgiveness"],
    ["repent","repents","repented","repenteth","repenting","repentance"],
    ["pray","prays","prayed","prayeth","prayest","praying","prayer","prayers"],
    ["redeem","redeems","redeemed","redeemeth","redeeming","redemption","redeemer"],
    ["die","dies","died","dieth","dying","death","dead"],
    ["humble","humbles","humbled","humbleth","humbling","humbly","humility"],
]

def patch_search(raw):
    pattern = rb'(<script id="v92-search">)(.*?)(</script>)'
    def edit(match):
        js = match[2].decode("utf-8")
        def replace(old, new):
            nonlocal js
            if js.count(old) != 1:
                raise ValueError("Unexpected search engine structure: "+old)
            js = js.replace(old,new,1)
        replace("  function hitV2(needle, words) {",
            "  var ATB_FAMILIES = "+json.dumps(FAMILIES)+";\n"
            "  var ATB_FAMILY_MAP = new Map();\n"
            "  ATB_FAMILIES.forEach(function(group){group.forEach(function(word){ATB_FAMILY_MAP.set(word,group);});});\n"
            "  function hitV2(needle, words) {\n"
            "    var family = ATB_FAMILY_MAP.get(needle);\n"
            "    if (family) return family.some(function(form){return words.has(form);});")
        replace("      var exact = postings.get(n);",
            "      var family = ATB_FAMILY_MAP.get(n);\n"
            "      if (family) {\n"
            "        for (var form of family) { var rows = postings.get(form); if (rows) for (var di of rows) add(di); }\n"
            "        continue;\n"
            "      }\n"
            "      var exact = postings.get(n);")
        replace("var counted = new Set();",
            "var counted = new Set();\n"
            "      var countKey = function(t){var f=ATB_FAMILY_MAP.get(t); return f ? f[0] : t;};")
        replace("directW += w.get(t) || 1; directN++; counted.add(t);",
            "if(!counted.has(countKey(t))) directW += (w.get(t) || 1) * (ATB_FAMILY_MAP.has(t) && words.has(t) ? 1.3 : 1); directN++; counted.add(countKey(t));")
        js = js.replace("counted.has(x)","counted.has(countKey(x))").replace("counted.add(x)","counted.add(countKey(x))")
        return match[1]+js.encode("utf-8")+match[3]
    out, count = re.subn(pattern,edit,raw,flags=re.S)
    if count != 1:
        raise ValueError("Expected one search engine.")
    return out
