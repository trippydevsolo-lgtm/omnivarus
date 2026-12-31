# Offline translation helper: calls NVIDIA NIM with the NIM_API_KEY secret, writes out.json.
# Never commits, never prints the key. Used only by .github/workflows/nim-translate.yml.
import json, os, re, sys, time, urllib.request, urllib.error
inp, sysf, out = sys.argv[1:4]
model = os.environ.get("NIM_MODEL", "nvidia/nemotron-3-ultra-550b-a55b")
key = os.environ["NIM_API_KEY"]
items = list(json.load(open(inp)).items())
system = open(sysf).read()
ph = lambda s: sorted(re.findall(r"\{\w+\}|</?\d+>", s))
res, bad, log = {}, [], []
def ask(batch):
    body = {"model": model, "temperature": 0.2, "max_tokens": 16000,
            "messages": [{"role": "system", "content": system},
                         {"role": "user", "content": json.dumps(dict(batch), ensure_ascii=False)}]}
    req = urllib.request.Request("https://integrate.api.nvidia.com/v1/chat/completions",
        json.dumps(body).encode(), {"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    for attempt in range(5):
        try:
            d = json.load(urllib.request.urlopen(req, timeout=420)); break
        except urllib.error.HTTPError as e:
            log.append(f"HTTP {e.code} attempt {attempt}")
            if e.code in (429, 500, 502, 503, 504): time.sleep(20 * (attempt + 1)); continue
            raise
    else: raise SystemExit("gave up after retries")
    txt = re.sub(r"<think>.*?</think>", "", d["choices"][0]["message"]["content"] or "", flags=re.S)
    m = re.search(r"\{.*\}", txt, re.S)
    return json.loads(m.group(0)), d.get("usage", {})
tin = tout = 0
for i in range(0, len(items), 30):
    batch = items[i:i+30]
    try: got, u = ask(batch)
    except Exception as e:
        log.append(f"batch {i}: {type(e).__name__}: {str(e)[:200]}"); bad += [k for k, _ in batch]; continue
    tin += u.get("prompt_tokens", 0); tout += u.get("completion_tokens", 0)
    for k, en in batch:
        t = got.get(k)
        if isinstance(t, str) and ph(t) == ph(en): res[k] = t
        else: bad.append(k)
    json.dump({"model": model, "ok": res, "bad": bad, "log": log, "tokens": [tin, tout]}, open(out, "w"), ensure_ascii=False, indent=1)
    time.sleep(2)
json.dump({"model": model, "ok": res, "bad": bad, "log": log, "tokens": [tin, tout]},
          open(out, "w"), ensure_ascii=False, indent=1)
print(f"{model}: {len(res)} ok, {len(bad)} bad, tokens {tin}/{tout}")
