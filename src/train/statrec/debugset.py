"""Label text for the debug-camera strips: the values you checked in the stat check (labels.json: form = the form after
your fixes; sure = what 2+ photos agreed on, for the fields the form doesn't have). usage: python3 debugset.py dump_dir out.tsv
Photo-only series (Niels 24 Dec: nothing read on the phone, no check): the label of a field is the text the model itself read
in most photos of that series (same window, many photos): at least 3 photos and half of the photos that read it with
certainty >= 0.5 agree. The photos that read it differently learn from that."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from labels import strip_labels
from collections import Counter, defaultdict
from difflib import SequenceMatcher
# truth.json: the text of every field, read by Claude from the photos themselves (per photo: HP/MP/EXP change while you play)
TRUTH = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "truth.json"))).get("photos", {}) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "truth.json")) else {}
def truth_label(t, read, k, score):
    """a strip's label from the photo's true texts: what its own read looks most like (the layout fit can be a row off, then the
    strip shows another field: it learns that field's text); a good fit with an unreadable read keeps its own field's text"""
    best, bd, second = None, 9, 9
    for kk, txt in t.items():
        if not isinstance(txt, str): continue
        d = 1 - SequenceMatcher(None, read or "", txt).ratio()
        if d < bd: best, second, bd = txt, bd, d
        elif d < second: second = d
    if best is not None and bd <= 0.35 and second - bd >= 0.15: return best
    if score >= 0.25 and isinstance(t.get(k), str) and bd > 0.5: return t[k]
    return None
m = json.load(open(os.path.join(sys.argv[1], "meta.json"))); n = 0
lab_of = lambda x: json.load(open(os.path.join(os.path.dirname(x["path"]), "labels.json")))
def series_of(x, lab): return lab.get("series") or x.get("folder", "").rsplit("_debug", 1)[0]
votes = defaultdict(lambda: defaultdict(Counter))   # series -> field -> text -> photos
for x in m:
    lab = lab_of(x)
    if not lab.get("photoOnly") or (x.get("score") or 0) < 0.14: continue
    for k, t in (x.get("txt") or {}).items():
        if t and (x.get("tp") or {}).get(k, 0) >= 0.5: votes[series_of(x, lab)][k][t] += 1
def consensus(ser, k):
    if k in ("hp", "mp", "exp"): return None   # these change while you play: the photos of one series don't share them
    c = votes[ser][k]
    if not c: return None
    t, a = c.most_common(1)[0]
    return t if a >= 3 and a * 2 >= sum(c.values()) else None
REP = os.path.dirname(os.path.dirname(m[0]["path"])) if m else ""
num = lambda v: float(v) if isinstance(v, (int, float)) or (isinstance(v, str) and v.strip().lstrip("-").replace(".", "", 1).isdigit()) else None
with open(sys.argv[2], "w") as f:
    for x in m:
        tk = os.path.basename(os.path.dirname(x["path"])) + "/" + os.path.basename(x["path"])
        if tk in TRUTH:
            t = TRUTH[tk]
            if t.get("skip"): continue
            for st in x["strips"]:
                lab = truth_label(t, (x.get("txt") or {}).get(st["k"], ""), st["k"], x.get("score") or 0)
                if lab: f.write("%s\t%s\t%s\n" % (os.path.join(sys.argv[1], st["f"]), st["k"], lab)); n += 1
            continue
        if (x.get("score") or 0) < 0.14: continue   # a poor fit: strips may be cut in the wrong place
        lab = lab_of(x)
        if lab.get("photoOnly"):
            ser = series_of(x, lab)
            for st in x["strips"]:
                t = consensus(ser, st["k"])
                if t: f.write("%s\t%s\t%s\n" % (os.path.join(sys.argv[1], st["f"]), st["k"], t)); n += 1
            continue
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
