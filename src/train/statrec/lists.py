"""Lists for the retrain run, from a clone of the debug repo. usage: python3 lists.py <debug clone> <outdir> <used.json>
pc.json     clean PC captures (screen share / screenshot: photo-1.png), the base of the synthetic phone photos
phone.json  the 42 hand-checked phone photos (phone_eval.json) = the test set
debug.json  every photo of the debug-camera series (folders ending _debugN with labels.json)
new.txt     how many debug photos are not in used.json yet (the Action trains at 100)"""
import sys, os, json, glob, re
D, O = sys.argv[1], sys.argv[2]; os.makedirs(O, exist_ok=True); R = os.path.join(D, "reports")
used = set(json.load(open(sys.argv[3]))) if os.path.exists(sys.argv[3]) else set()
pc = []
for f in sorted(glob.glob(R + "/*/scan.txt")):
    first = open(f, encoding="utf-8").readline(); d = os.path.dirname(f)
    if re.search(r"· (screen|screenshot)\s*$", first.strip()) and os.path.exists(d + "/photo-1.png"):
        pc.append({"id": os.path.basename(d), "path": d + "/photo-1.png", "scan": f})
here = os.path.dirname(os.path.abspath(__file__))
phone = [{"id": x["id"], "path": os.path.join(R, x["file"])} for x in json.load(open(os.path.join(here, "phone_eval.json"))) if os.path.exists(os.path.join(R, x["file"]))]
dbg, new = [], 0
for d in sorted(glob.glob(R + "/*_debug[0-9]*")):
    if not os.path.exists(d + "/labels.json"): continue
    for p in sorted(glob.glob(d + "/photo-*.*")):
        dbg.append({"id": os.path.basename(d) + "_" + os.path.basename(p).split(".")[0], "path": p, "folder": os.path.basename(d)})
        if os.path.basename(d) not in used: new += 1
if os.environ.get("LIMIT"): pc = pc[:int(os.environ["LIMIT"])]   # a quick trial run
for k, v in (("pc", pc), ("phone", phone), ("debug", dbg)): json.dump(v, open(os.path.join(O, k + ".json"), "w"))
open(os.path.join(O, "new.txt"), "w").write(str(new))
json.dump(sorted(set(x["folder"] for x in dbg)), open(os.path.join(O, "folders.json"), "w"))
print("pc", len(pc), "phone", len(phone), "debug", len(dbg), "new", new)
