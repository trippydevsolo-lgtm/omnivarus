#!/usr/bin/env python3
"""
Free, offline machine translation for src/i18n/locales/<code>.json. No AI usage, no credits, no API key:
open-source models run on this machine (Argos Translate models through CTranslate2 for 10 languages,
Helsinki-NLP OPUS-MT for Afrikaans).

Only missing strings, or strings whose English changed, are translated; new ones are added at the end
and nothing already in a file is removed or reordered. Existing translations with no
recorded hash are treated as hand-written and kept; scripts/translation-fixes/<code>.json always wins. A translation that loses a
{placeholder}, a <0>tag</0> or a protected name is discarded, so English shows for it.

Setup (once):  python3 -m venv .venv-tr && .venv-tr/bin/pip install argostranslate transformers sacremoses
Run:           DUMP=1 node scripts/translate.mjs > /tmp/en.json && .venv-tr/bin/python scripts/translate_offline.py /tmp/en.json [fr es ...]
"""
import glob, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOC = os.path.join(ROOT, "src", "i18n", "locales")
# Our locale code -> Argos package code ("pb" is Brazilian Portuguese). Afrikaans uses OPUS-MT.
ARGOS = {"fr": "fr", "es": "es", "pt": "pb", "de": "de", "zh": "zh", "ja": "ja", "ko": "ko",
         "hi": "hi", "ar": "ar", "ru": "ru"}
OPUS = {"af": "Helsinki-NLP/opus-mt-en-af"}

# Names that stay as written in every language (product, feature and brand names, tech terms).
KEEP = ["Omnivarus", "FirstBlip", "GitHub", "Google Translate", "Google", "Lovable", "Discord", "Sentry",
        "WorkOS", "Resend", "Supabase", "Q-Day", "README", "CI/CD", "API", "RSS", "OpenSSF Scorecard",
        "OpenSSF", "Scorecard", "SHA-256", "ML-KEM", "POPIA", "GDPR", "JSON", "CSV", "URL", "OAuth",
        "Early Signal", "Called it", "Breakout", "Climbing", "Screener", "Radar", "Builders",
        "Watchlist", "Roadmap", "Boost", "npm", "PyPI", "SBOM", "SLSA", "DMCA", "Worth a Tap",
        "ECDH", "ECDSA", "RSA", "X25519", "Sigstore", "Terraform", "Semantic Kernel", "Pydantic AI", "AWS",
        "Azure", "Docker", "Malware guard", "Calls", "Call", "Uptime"]
# English strings that are code or word lists, never translated (English shows).
CODE_RE = re.compile(r"^(npm|cargo|go|docker|make|bundle|mvn|java|\./gradlew|pip|python|yarn|pnpm|bun|deno)\b|^a an the and ")
# Hand-checked fixes for words the free models get wrong: scripts/translation-fixes/<code>.json,
# keyed by the English text. They always win over machine output.
def fixes(code):
    f = os.path.join(ROOT, "scripts", "translation-fixes", f"{code}.json")
    return json.load(open(f)) if os.path.exists(f) else {}
KEEP_RE = re.compile(r"(?<![\w-])(" + "|".join(re.escape(k) for k in sorted(KEEP, key=len, reverse=True)) + r")(?![\w-])")
PH_RE = re.compile(r"\{\w+\}")
TAG_RE = re.compile(r"(<\d+>|</\d+>)")

def h(s):  # same hash as scripts/translate.mjs
    return hashlib.sha1(s.encode()).hexdigest()[:10]

def placeholders(s):
    return ",".join(sorted(re.findall(r"\{\w+\}|</?\d+>", s)))

class Engine:
    def __init__(self, code):
        self.code = code
        if code in ARGOS:
            import ctranslate2, sentencepiece as spm
            base = os.path.expanduser("~/.local/share/argos-translate/packages/")
            d = (glob.glob(f"{base}translate-en_{ARGOS[code]}-*") + glob.glob(f"{base}en_{ARGOS[code]}"))[0]
            self.tr = ctranslate2.Translator(os.path.join(d, "model"), device="cpu", intra_threads=int(os.environ.get("THREADS", "4")))
            self.sp = spm.SentencePieceProcessor(model_file=os.path.join(d, "sentencepiece.model"))
        else:
            import torch
            _load = torch.load  # OPUS-MT ships old-format weights from the official Helsinki-NLP repo.
            torch.load = lambda *a, **k: _load(*a, **{**k, "weights_only": False})
            from transformers import MarianMTModel, MarianTokenizer
            self.tok = MarianTokenizer.from_pretrained(OPUS[code])
            self.model = MarianMTModel.from_pretrained(OPUS[code], use_safetensors=False)

    def batch(self, texts):
        out = []
        for i in range(0, len(texts), 32):
            chunk = texts[i:i + 32]
            if self.code in ARGOS:
                toks = [self.sp.encode(t, out_type=str) for t in chunk]
                res = self.tr.translate_batch(toks, beam_size=2, max_batch_size=32,
                                              max_decoding_length=min(512, 2 * max(len(t) for t in toks) + 16))
                out += [self.sp.decode_pieces(r.hypotheses[0]).replace("\u2581", " ").strip() for r in res]
            else:
                b = self.tok(chunk, return_tensors="pt", padding=True, truncation=True)
                o = self.model.generate(**b, num_beams=4, max_new_tokens=512)
                out += self.tok.batch_decode(o, skip_special_tokens=True)
        return out

def mask(s):
    """Swap placeholders and protected names for numbered tokens the models leave alone."""
    keep = []
    def sub(m):
        keep.append(m.group(0)); return f"[{len(keep) - 1}]"
    s = PH_RE.sub(sub, s)
    s = KEEP_RE.sub(sub, s)
    return s, keep

def unmask(s, keep):
    for i, k in enumerate(keep):
        if f"[{i}]" not in s: return None
        s = s.replace(f"[{i}]", k, 1)
    return s if not re.search(r"\[\d+\]", s) else None

def segments(s):
    """Split on <0>…</0> tags: words between tags are translated on their own, tags stay in place."""
    return [p for p in TAG_RE.split(s) if p != ""]

def translate_all(engine, texts):
    # Gather every translatable piece once, translate in one pass, then rebuild each string.
    plan, pieces = [], []
    for s in texts:
        parts = []
        for seg in segments(s):
            if TAG_RE.fullmatch(seg) or not re.search(r"[A-Za-z]", seg):
                parts.append(("raw", seg)); continue
            lead = re.match(r"^\s*", seg).group(0); trail = re.search(r"\s*$", seg).group(0)
            core = seg.strip()
            m, keep = mask(core)
            if not re.search(r"[A-Za-z]{2}", re.sub(r"\[\d+\]", "", m)):
                parts.append(("raw", seg)); continue
            parts.append(("mt", len(pieces), keep, lead, trail)); pieces.append(m)
        plan.append(parts)
    done = engine.batch(pieces) if pieces else []
    out = []
    for s, parts in zip(texts, plan):
        res = []
        for p in parts:
            if p[0] == "raw": res.append(p[1]); continue
            _, idx, keep, lead, trail = p
            t = unmask(done[idx], keep)
            if t is None: res = None; break
            res.append(lead + t + trail)
        t = "".join(res) if res is not None else None
        out.append(t if t and placeholders(t) == placeholders(s) else None)
    return out

def main():
    en = json.load(open(sys.argv[1]))
    codes = sys.argv[2:] or list(ARGOS) + list(OPUS)
    hash_file = os.path.join(LOC, ".source.json")
    sources = json.load(open(hash_file)) if os.path.exists(hash_file) else {}
    for code in codes:
        f = os.path.join(LOC, f"{code}.json")
        cur = json.load(open(f)) if os.path.exists(f) else {}
        seen = sources.setdefault(code, {})
        # A translation already in the file with no recorded source hash was written by hand (or by an
        # older run): it is kept and its hash recorded, never replaced. Only missing strings, and strings
        # whose English changed since their recorded hash, are translated.
        for k, v in en.items():
            if k in cur and k not in seen: seen[k] = h(v)
        todo = [k for k, v in en.items() if (k not in cur or seen[k] != h(v)) and not CODE_RE.search(v)]
        # SKIP=<file>: keys that already failed this run, so chunked runs move on instead of retrying them.
        skip_file = os.environ.get("SKIP")
        skipped = set(json.load(open(skip_file))) if skip_file and os.path.exists(skip_file) else set()
        todo = [k for k in todo if k not in skipped]
        if os.environ.get("LIMIT"): todo = todo[:int(os.environ["LIMIT"])]  # small chunks save progress on slow models
        eng = Engine(code)
        res = translate_all(eng, [en[k] for k in todo])
        ok = 0
        for k, t in zip(todo, res):
            if t is None: skipped.add(k); continue
            cur[k] = t; seen[k] = h(en[k]); ok += 1
        # Nothing already in the file is removed or moved: the code scan misses plain string constants that are
        # later passed to tr(), so a key it does not list can still be in use (46 were, on 30 Dec 2026).
        fx = fixes(code)
        for k, v in en.items():
            if v in fx: cur[k] = fx[v]; seen[k] = h(v)
        with open(f, "w") as fh:
            fh.write(json.dumps(cur, ensure_ascii=False, indent=2) + "\n")
        if skip_file:
            json.dump(sorted(skipped), open(skip_file, "w"))
        print(f"{code}: {ok}/{len(todo)} translated, {sum(1 for k in en if k in cur)}/{len(en)} keys", flush=True)
    with open(hash_file, "w") as fh:
        fh.write(json.dumps(sources, ensure_ascii=False, indent=1) + "\n")

if __name__ == "__main__":
    main()
