#!/usr/bin/env python3
"""Free safety check for machine translations (no AI). Flags strings that are likely broken:
lost placeholders/tags, leftover [n] masks, runaway repetition, wildly wrong length.
Usage: python3 scripts/check_translations.py /tmp/en.json fr [es ...]   (add --fix to drop flagged keys so English shows)"""
import json, os, re, sys
LOC = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "i18n", "locales")
def ph(s): return sorted(re.findall(r"\{\w+\}|</?\d+>", s))
CJK = {"zh", "ja", "ko"}
def issues(en, t, code=""):
    out = []
    if ph(en) != ph(t): out.append("placeholders")
    if re.search(r"\[\d+\]", t): out.append("mask-leftover")
    # Digit-only tokens come from addresses such as 0.0.0.0/0, not from runaway wording.
    w = [x for x in re.findall(r"\w+", t.lower()) if not x.isdigit()]
    if len(w) >= 6 and max(w.count(x) for x in set(w)) > max(4, len(w) // 3): out.append("repetition")
    if re.search(r"(\b\w+\b)(\s+\1\b){2,}", t, re.I): out.append("repetition")
    le, lt = len(en), len(t)
    low = 0.12 if code in CJK else 0.3  # CJK scripts pack more meaning per character
    if le >= 12 and (lt > 3.2 * le or lt < low * le): out.append("length")
    if le < 12 and lt > 4 * le + 10: out.append("length")
    if not t.strip(): out.append("empty")
    return sorted(set(out))
def main():
    args = [a for a in sys.argv[1:] if a != "--fix"]; fix = "--fix" in sys.argv
    en = json.load(open(args[0]))
    for code in args[1:]:
        f = os.path.join(LOC, f"{code}.json"); cur = json.load(open(f))
        bad = {k: issues(en[k], v, code) for k, v in cur.items() if k in en}
        bad = {k: v for k, v in bad.items() if v}
        print(f"{code}: {len(cur)}/{len(en)} keys, {len(bad)} flagged")
        for k, v in list(bad.items())[:15]: print(f"  {k} {v}\n    EN: {en[k][:110]}\n    {code.upper()}: {cur[k][:110]}")
        if fix:
            fx = {}
            fp = os.path.join(os.path.dirname(os.path.abspath(__file__)), "translation-fixes", f"{code}.json")
            if os.path.exists(fp): fx = json.load(open(fp))
            code_re = re.compile(r"^(npm|cargo|go|docker|make|bundle|mvn|java|\./gradlew|pip|python|yarn|pnpm|bun|deno)\b|^a an the and ")
            bad.update({k: ["code"] for k in cur if k in en and code_re.search(en[k])})
            for k in bad: cur.pop(k, None)
            n = 0
            for k, v in en.items():
                if v in fx: cur[k] = fx[v]; n += 1
            print(f"  applied {n} hand-checked fixes")
            open(f, "w").write(json.dumps(cur, ensure_ascii=False, indent=2) + "\n")
            print(f"  dropped {len(bad)} (English will show)")
main()
