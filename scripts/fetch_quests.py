#!/usr/bin/env python3
"""Fetch the quests of MapleStory Classic World from NiaDB (meowdb.com) into quests.json, for the Next quests tile.

Two pages: /msclassic/quest-tracker (every quest and its NPC) and /msclassic/maps (which maps are in the game now).
Used with NiaDB's permission; their rules (https://meowdb.com/reuse): one request every 10 seconds, our own name in
the User-Agent, stop on 403/429, and a credit with a link (the tile links every quest to its page).

Only quests that open by reaching a level are kept: no quests that need citizenship, a crafting skill or fame, and no
follow-ups of a quest of the same level or higher (those open when you finish that quest). Quests that start on a map
that isn't in the game yet (Ossyria in December 2026) stay out until NiaDB says it is. Format: top of src/quests.js.
The old file stays when a page doesn't answer or has far fewer quests than before.
"""
import json, os, re, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "quests.json")
UA = "damagecheck.it/1.0 (+https://damagecheck.it)"
SITE = "https://meowdb.com/msclassic/"


def page(path):
    """The data a page carries for its own scripts (Next.js flight data), as one string."""
    with urllib.request.urlopen(urllib.request.Request(SITE + path, headers={"User-Agent": UA}), timeout=60) as r:
        html = r.read().decode("utf-8")
    return "".join(json.loads(f'"{x}"') for x in re.findall(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)', html))


def value(text, key):
    return json.JSONDecoder().raw_decode(text, text.index(f'"{key}":') + len(key) + 3)[0]


def items(L):
    return [[str(g["itemId"]), g["name"], g["count"]] + ([g["only"]] if g.get("only") else []) for g in L]


def pictures():
    """{NPC: id of its picture in maps/npc/}: our own pictures, nothing on the page loads from NiaDB."""
    out = {}
    with open(os.path.join(ROOT, "src", "spawns.js"), encoding="utf-8") as f:
        npcs = re.search(r"const MAP_NPCS = (.*);", f.read())[1]
    for i, name in sorted((n[0], n[1]) for L in json.loads(npcs).values() for n in L):
        if os.path.exists(os.path.join(ROOT, "maps", "npc", f"{i}.webp")):
            out.setdefault(name, i)
    return out


def convert(quests, who, closed):
    by = {q["id"]: q for q in quests}

    def before(q):      # every quest that comes before this one; None = it needs something else than a level
        if any(q.get(k) for k in ("citizenshipReq", "skillReq", "fameReq", "unresolvedPrerequisites")):
            return None
        out = []
        for i in q["requiresAll"] + q.get("requiresStarted", []):
            more = before(by[i]) if i in by else None
            if more is None:
                return None
            out += [by[i]] + more
        return out

    out, seen, pics = [], set(), pictures()
    for q in quests:
        pre, key = before(q), (q["name"], q["levelMin"], q.get("startDate"))
        if pre is None or q["levelMin"] < 2 or key in seen or any(p["levelMin"] >= q["levelMin"] for p in pre):
            continue
        w = who.get(q["id"], {})
        start = isinstance(w.get("start"), dict)      # without one the quest starts by itself: then the NPC it sends you to
        n = w["start"] if start else w.get("end")
        if not isinstance(n, dict):
            continue
        at = n["map"] if isinstance(n.get("map"), dict) else {"id": "", "name": ""}
        if at["id"] in closed:
            continue
        seen.add(key)
        r = {"id": q["id"], "n": q["name"].strip(), "lv": q["levelMin"], "npc": [n["name"], pics.get(n["name"], ""), at["name"]]}
        job = q.get("jobReq") or next((p["jobReq"] for p in pre if p.get("jobReq")), None)
        extra = {"self": 0 if start else 1, "job": job and [j.lower() for j in job], "from": q.get("startDate"), "to": q.get("endDate"), "exp": q["exp"], "mesos": q["mesos"], "fame": q.get("fame"),
                 "it": items(q["get"]), "tx": q.get("textRewards"),
                 "rnd": [[g["jobName"], items(g["items"])] for g in q.get("rewardRandom", [])], "pick": [[g["jobName"], items(g["items"])] for g in q.get("rewardChoices", [])]}
        r.update({k: v for k, v in extra.items() if v})
        out.append(r)
    return sorted(out, key=lambda q: (q["lv"], int(q["id"])))


def main():
    try:
        t = page("quest-tracker")
        time.sleep(10)
        closed = set(re.findall(r'\{"id":"(\d{9})","city"(?:(?!"city").)*?"notInCurrentGame":true', page("maps")))
        if not closed:
            raise ValueError("no maps marked as not in the game")
        out = convert(value(t, "quests"), value(t, "presentation"), closed)
    except (OSError, ValueError, KeyError) as e:      # HTTP errors (403 and 429 too) are OSErrors
        sys.exit(f"::warning::quests.json not updated: {e!r}")
    try:
        prev = json.load(open(OUT, encoding="utf-8"))["q"]
    except (OSError, ValueError, KeyError):
        prev = []
    if len(out) < max(50, len(prev) * 0.7):
        sys.exit(f"::warning::only {len(out)} quests, was {len(prev)}; quests.json not updated")
    if out == prev:
        return print("No quest changes.")
    with open(OUT + ".tmp", "w", encoding="utf-8") as f:
        json.dump({"t": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "q": out}, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(OUT + ".tmp", OUT)
    print(f"quests.json: {len(out)} quests")


if __name__ == "__main__":
    main()
