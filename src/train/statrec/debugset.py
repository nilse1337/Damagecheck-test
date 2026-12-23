"""Label text for the debug-camera strips: the values you checked in the stat check (labels.json: form = the form after
your fixes; sure = what 2+ photos agreed on, for the fields the form doesn't have). usage: python3 debugset.py dump_dir out.tsv"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from labels import strip_labels
m = json.load(open(os.path.join(sys.argv[1], "meta.json"))); n = 0
REP = os.path.dirname(os.path.dirname(m[0]["path"])) if m else ""
num = lambda v: float(v) if isinstance(v, (int, float)) or (isinstance(v, str) and v.strip().lstrip("-").replace(".", "", 1).isdigit()) else None
with open(sys.argv[2], "w") as f:
    for x in m:
        if (x.get("score") or 0) < 0.14: continue   # a poor fit: strips may be cut in the wrong place
        lab = json.load(open(os.path.join(os.path.dirname(x["path"]), "labels.json")))
        v = {}
        for val in (lab.get("sure") or {}).values():
            if isinstance(val, dict): v.update({k: num(q) for k, q in val.items() if num(q) is not None})
        form = {k: num(q) for k, q in (lab.get("form") or {}).items() if num(q) is not None}
        for k, q in form.items():
            if k in ("str", "dex", "int", "luk"):
                # the form has only the total: the strip shows "45 (39+6)" or "45", known only when the photos agreed on that total
                if v.get(k) != q: v.pop(k, None); v.pop(k + "Base", None); v.pop(k + "Bonus", None)
            else: v[k] = q
        for k in ("str", "dex", "int", "luk"):
            if k + "Base" in v and v.get(k + "Base", 0) + v.get(k + "Bonus", 0) != v.get(k): v.pop(k, None); v.pop(k + "Base", None); v.pop(k + "Bonus", None)
        v = {k: int(q) if q == int(q) else q for k, q in v.items()}
        L = strip_labels(v, lab.get("name") or None, None)
        for s in x["strips"]:
            t = L.get(s["k"])
            if t: f.write("%s\t%s\t%s\n" % (os.path.join(sys.argv[1], s["f"]), s["k"], t)); n += 1
print(n)
