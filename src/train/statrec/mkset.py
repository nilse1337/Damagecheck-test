"""Collect strips + label text into one list (tsv: file \t field \t text).
usage: python3 mkset.py pc_meta.json name_truth.json out.tsv stripdir1[:list.json] ..."""
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
from labels import strip_labels, parse_scan

pc = {x["id"]: x for x in json.load(open(sys.argv[1]))}
nt = json.load(open(sys.argv[2]))
def labs(x):
    n, j, ap = parse_scan(x["scan"]); v = dict(x["values"] or {})
    for k, a in ap.items():   # a field where the reader and what the player applied disagree: left out
        if k in v and k != "expPct" and v[k] != a: v.pop(k, None)
    folder = os.path.basename(x["id"]); fname = folder.split("_", 2)[-1]
    name = nt.get(folder) or (x["name"] if x["name"] and x["name"] == fname else None)
    return strip_labels(v, name, j)
L = {k: labs(x) for k, x in pc.items()}
rows = []
for d in sys.argv[4:]:
    m = json.load(open(os.path.join(d, "meta.json")))
    for x in m:
        src = x.get("src") or x["id"]
        if src not in L: continue
        for s in x["strips"]:
            t = x["name"] if s["k"] == "name" and x.get("name") else x.get("texts", {}).get(s["k"]) or L[src].get(s["k"])
            if t: rows.append((os.path.join(d, s["f"]), s["k"], t))
with open(sys.argv[3], "w") as f:
    for r in rows: f.write("\t".join(r) + "\n")
print(len(rows))
