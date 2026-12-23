"""Score phone-photo reads (eval2.js dump) against phone_truth: per field, the old reader, the model, and a merge.
usage: python3 score.py dump.json [min prob for the merge]"""
import sys, json, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from labels import strip_labels
from phone_truth import truth
D = json.load(open(sys.argv[1])); TH = float(sys.argv[2]) if len(sys.argv) > 2 else 0.9; LO = float(sys.argv[3]) if len(sys.argv) > 3 else 1.1; NM = len(sys.argv) > 4 and sys.argv[4] == 'n'; FS = float(sys.argv[5]) if len(sys.argv) > 5 else 0
def shown(v, name, job):
    L = strip_labels(v or {}, name, None); L.pop("job1", None); L.pop("job2", None); return L
FK = ["level", "hp", "mp", "exp", "fame", "str", "dex", "int", "luk", "attack", "wdef", "magic", "mdef", "accuracy", "evasion", "critRate", "critDamage", "speed", "jump", "name"]
tot = {"old": 0, "rec": 0, "mix": 0, "n": 0}; perf = {"old": 0, "rec": 0, "mix": 0}; bad = {}
PART = {"hp": ["hp", "maxHp"], "mp": ["mp", "maxMp"], "exp": ["exp", "expPct"], "attack": ["attackMin", "attackMax"]}
for x in D:
    t = truth(x["id"]);
    if not t: continue
    o = (x.get("old") or {}); r = (x.get("rec") or {})
    ov = o.get("values") or {}; rv = r.get("values") or {}; rp = r.get("p") or {}
    if (r.get("fs") or 0) < FS: rv = {}   # the layout fit itself is poor: the strips may be cut in the wrong place
    mv = dict(ov); took = set()
    for k, val in rv.items():
        if rp.get(k, 0) >= TH: mv[k] = val; took.add(k)
    for k in list(mv):   # a key the model read surely, but the old one also has a bracket the model didn't see: drop the old bracket parts
        pass
    # the model also wins where the old reader had nothing, or something impossible (sum of a bracket off, HP > max)
    def odd(v, k):
        if v.get(k) is None: return True
        if k + "Base" in v and v.get(k + "Bonus") is not None and v[k + "Base"] + v[k + "Bonus"] != v[k]: return True
        if k in ("hp", "mp") and v.get("max" + k.capitalize()) is not None and v[k] > v["max" + k.capitalize()]: return True
        return False
    for k, val in rv.items():
        if rp.get(k, 0) >= LO and odd(ov, k) and not odd(rv, k): mv[k] = val; took.add(k)
    for k in ("str", "dex", "int", "luk"):
        if k in took and k + "Base" not in took: mv.pop(k + "Base", None); mv.pop(k + "Bonus", None)
    mn = r.get("name") if NM and (r.get("pName") or 0) >= TH and len(r.get("name") or "") >= 3 else o.get("name")
    S = {"old": shown(ov, o.get("name"), None), "rec": shown(rv, r.get("name"), None), "mix": shown(mv, mn, None)}
    ok = {k: 0 for k in S}; n = 0
    for f in FK:
        if not t.get(f): continue
        n += 1
        for k in S:
            g = S[k].get(f)
            if f in ("str", "dex", "int", "luk") and g and "(" not in t[f]: g = g.split(" (")[0]
            if f in ("wdef", "magic", "mdef", "accuracy", "evasion") and g and "(" not in t[f]: g = g.split(" (")[0]
            if g == t[f]: ok[k] += 1
            elif k == "mix": bad.setdefault(f, []).append("%s:%s!=%s" % (x["id"][-14:], g, t[f]))
    tot["n"] += n
    for k in S: tot[k] += ok[k]; perf[k] += ok[k] == n
    print("%-34s old %2d rec %2d mix %2d /%d  %s" % (x["id"], ok["old"], ok["rec"], ok["mix"], n, x.get("ms")))
print("TOTAL", tot, "perfect", perf)
for f, l in sorted(bad.items(), key=lambda a: -len(a[1])): print(f, len(l), l[:4])
