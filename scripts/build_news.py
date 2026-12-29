#!/usr/bin/env python3
"""The daily news of Maple Leaf: maple-leaf/news.json, one entry per finished day (UTC) of the last week. Runs in GitHub Actions (news.yml), once a day.
The Worker (mlNews in src/auth/worker.js) makes one post out of every new day; maple-leaf/card.js draws the pictures. Only real numbers: what isn't known for a day is left out.

  python3 scripts/build_news.py <clone of Mob-Filer with its history>

items, rise  Cozy Markets, Windia, out of the history of prices.json in Mob-Filer: [name, item id, usual price, sales in the last 7 days, change in % since the day before]
players      ClassicRank: the most levels gained that day from level 50 on: [name, world, level, level before, job]. Only who was also seen the day before, else the levels of
             weeks would count as one day. Their export (all level history, about 80 MB zipped) is read once, one call at a time. A tagged bot is left out.
maps         Maple Classic Tracker, trends.json: the maps most players trained on in the last week that was over: [map id, players]. Their totals, never whose they are.
Keys: CLASSICRANK_KEY and MCT_KEY from the environment (Actions secrets), sent as a header, never written or printed.
"""
import datetime, gzip, json, os, re, subprocess, sys, time, urllib.parse, urllib.request

OUT, DAYS, FROM = "maple-leaf/news.json", 7, 50
day = lambda d, n=0: (datetime.date.fromisoformat(d) + datetime.timedelta(n)).isoformat()
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())

def get(url, head):
    for wait in (5, 30, 60, 0):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"Accept-Encoding": "gzip", "User-Agent": "damagecheck.it daily news", **head}), timeout=120) as r:
                b = r.read()
                return (gzip.decompress(b) if r.headers.get("Content-Encoding") == "gzip" else b).decode()
        except OSError as e:
            if not wait: raise
            print("again:", getattr(e, "code", type(e).__name__)); time.sleep(wait)

# ---- items: the real name and picture of a name in prices.json; what we can't name isn't shown ----
def names():
    js = open("src/icons.js").read(); part = lambda k: json.loads(re.search(rf"const {k} = (\{{.*?\}});", js)[1])
    L = {norm(n): (n, i) for n, i in (x.rsplit("=", 1) for x in re.search(r'const ICON_RAW = "(.*?)";', js)[1].split("|"))}
    L.update({norm(x[2]): (x[2], x[1]) for m in json.load(open("drops.json"))["m"].values() for x in m})
    mid, low = {str(v): k for k, v in part("SCROLL_INT").items()}, part("SCROLL_LESSER")
    for n, i in list(L.values()):   # the other tiers of a scroll, numbered as in src/icons.js
        if n.endswith(": Intermediate") and i in mid:
            for t, c in (("Lesser", low.get(mid[i], int(i) - 1)), ("Greater", int(i) + 1), ("Chaos", int(i) + 2)):
                x = n.replace("Intermediate", t); L.setdefault(norm(x), (x, str(c)))
    return L

def prices(repo, d):   # as they stood at the end of that day
    git = lambda *a: subprocess.run(["git", "-C", repo, *a], capture_output=True, text=True, check=True).stdout
    h = git("log", "-1", "--format=%h", f"--until={day(d, 1)}T00:00:00Z", "origin/main", "--", "prices.json").strip()
    return json.loads(git("show", h + ":prices.json"))["w"]["windia"] if h else {}

def market(repo, d, N):
    now, was = prices(repo, d), prices(repo, day(d, -1)); row = lambda k: [*N[k.split("|")[0]], now[k][0], now[k][1], round((now[k][0] / was[k][0] - 1) * 100) if k in was else 0]
    L = [k for k in now if k.split("|")[0] in N and now[k][4] == "s"]
    # a rise only counts with enough sales, and not for something that costs next to nothing
    up = [k for k in L if k in was and was[k][4] == "s" and min(now[k][1], was[k][1]) >= 100 and was[k][0] >= 40000 and now[k][0] > was[k][0] * 1.02]
    return [row(k) for k in sorted(L, key=lambda k: -now[k][1])[:5]], [row(k) for k in sorted(up, key=lambda k: -now[k][0] / was[k][0])[:5]]

# ---- players ----
CR = "https://classicrank.com/api/v1"
def climbers(days):
    head = {"Authorization": "Bearer " + os.environ.get("CLASSICRANK_KEY", "").strip()}; best = {d: [] for d in days}; after = 0
    line = re.compile(r'"id":(\d+),"world":"(\w+)","name":"([^"]+)","level":(\d+),"reached_at":"([^"]+)"')
    while True:
        P = {}
        for m in line.finditer(get(f"{CR}/export?dataset=level_history&format=ndjson&limit=10000&world=all&after={after}", head)):
            P.setdefault(int(m[1]), []).append((m[5], int(m[4]), m[3], m[2]))
        if not P: break
        for L in P.values():
            L.sort()
            if L[-1][0] < min(days): continue
            for d in days:
                b, a = [x for x in L if x[0] < d], [x for x in L if d <= x[0] < day(d, 1)]
                if a and b and b[-1][0] >= day(d, -1) and b[-1][1] >= FROM and a[-1][1] > b[-1][1]: best[d].append((a[-1][1] - b[-1][1], a[-1][1], b[-1][1], a[-1][2], a[-1][3]))
        after = max(P); time.sleep(1.5)
    out = {}
    for d in days:
        L = sorted(best[d], reverse=True)[:12]; C = {}
        for w in {x[4] for x in L}:   # who is there now, and isn't tagged as a bot
            q = urllib.parse.urlencode({"names": ",".join(x[3] for x in L if x[4] == w), "world": w, "fields": "name,job,botting", "limit": 20})
            C.update({(c["name"], w): c["job"] for c in json.loads(get(f"{CR}/characters?{q}", head))["data"] if not c.get("botting")}); time.sleep(1.5)
        out[d] = [[n, w, lv, was, C[n, w]] for _, lv, was, n, w in L if (n, w) in C][:3]
    return out

# ---- maps ----
def trained(days):
    key = os.environ.get("MCT_KEY", "").strip()
    if not key: print("::warning::MCT_KEY is not set: no maps"); return {}
    t = json.loads(get("https://mapleclassictracker.app/api/v1/trends.json", {"X-Partner-Key": key})); W = {}
    if t.get("made_up"): print("::warning::trends.json: made-up test numbers, no maps"); return {}
    for r in t["trends"]:
        if r["by"] == "map": M = W.setdefault(r["week"], {}); M[r["map_id"]] = M.get(r["map_id"], 0) + r["players"]
    out = {}
    for d in days:
        w = max((w for w in W if day(w, 6) <= d), default=None)   # the newest week that was over then
        if w and day(w, 13) >= d: out[d] = {"week": w, "maps": [[f"{m:09}", n] for m, n in sorted(W[w].items(), key=lambda x: -x[1])[:5]]}
    print("weeks with maps:", sorted(W)[-3:]); return out

def main():
    try: old = json.load(open(OUT))
    except OSError: old = {}
    today = datetime.datetime.now(datetime.timezone.utc).date().isoformat(); days = [d for d in (day(today, -n) for n in range(DAYS, 0, -1)) if d not in old]
    if not days: print("Nothing new."); return
    N, P, M = names(), climbers(days), trained(days)
    for d in days:
        items, rise = market(sys.argv[1], d, N); old[d] = {k: v for k, v in {"items": items, "rise": rise, "players": P[d], **M.get(d, {})}.items() if v}
        print(d, {k: len(v) for k, v in old[d].items()})
    with open(OUT, "w") as f: json.dump({d: old[d] for d in sorted(old)[-DAYS - 1:]}, f, separators=(",", ":"), ensure_ascii=False)

if __name__ == "__main__": main()
