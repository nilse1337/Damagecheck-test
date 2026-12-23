"""Label text for every stat-window strip, written the way the window shows it (CRNN targets).
values = the reader's dict (PC pixel reader, or the hand-checked truth for phone photos)."""
import re

CLS = {"beginner": "BEGINNER", "warrior": "WARRIOR", "magician": "MAGICIAN", "bowman": "BOWMAN", "thief": "THIEF"}
SUB = {"fighter": ("warrior", "FIGHTER"), "page": ("warrior", "PAGE"), "spearman": ("warrior", "SPEARMAN"),
       "fpwizard": ("magician", "WIZARD-FIRE/POISON"), "ilwizard": ("magician", "WIZARD-ICE/LIGHTNING"), "cleric": ("magician", "CLERIC"),
       "hunter": ("bowman", "HUNTER"), "crossbowman": ("bowman", "CROSSBOWMAN"), "assassin": ("thief", "ASSASSIN"), "bandit": ("thief", "BANDIT"),
       "rogue": ("thief", "ROGUE")}

def buff(v, k, pct=False):
    b = v.get(k + "Buff")
    if not b: return ""
    s = "%+d" % b
    return " (%s%s)" % (s, "%" if pct else "")

def strip_labels(v, name=None, job=None):
    """dict field -> text (only fields whose values are known)"""
    L = {}
    if name: L["name"] = name
    if job in SUB: L["job1"] = CLS[SUB[job][0]]; L["job2"] = SUB[job][1]
    def has(*ks): return all(isinstance(v.get(k), (int, float)) for k in ks)
    if has("level"): L["level"] = "%d" % v["level"]
    if has("hp", "maxHp"): L["hp"] = "%d/%d" % (v["hp"], v["maxHp"])
    if has("mp", "maxMp"): L["mp"] = "%d/%d" % (v["mp"], v["maxMp"])
    if has("exp", "expPct"): L["exp"] = "%d (%s%%)" % (v["exp"], ("%g" % v["expPct"]))
    if has("fame"): L["fame"] = "%d" % v["fame"]
    for k in ("str", "dex", "int", "luk"):
        if has(k):
            L[k] = "%d (%d+%d)" % (v[k], v[k + "Base"], v[k + "Bonus"]) if has(k + "Base", k + "Bonus") and v[k + "Bonus"] else "%d" % v[k]
    if has("attackMin", "attackMax"): L["attack"] = "%d - %d" % (v["attackMin"], v["attackMax"])
    for k in ("wdef", "magic", "mdef", "accuracy", "evasion"):
        if has(k): L[k] = "%d%s" % (v[k], buff(v, k))
    for k in ("critRate", "critDamage", "speed", "jump"):
        if has(k): L[k] = "%d%%%s" % (v[k], buff(v, k, True))
    return L

def parse_scan(path):
    """scan.txt of a debug report: name, job and the Applied column (what the player confirmed)"""
    t = open(path, encoding="utf-8").read()
    name = re.search(r"^Character:\s+(\S+)", t, re.M); job = re.search(r"^Job:\s+(\S+)", t, re.M)
    ap = {}
    keys = {"Level": "level", "EXP %": "expPct", "Accuracy": "accuracy", "STR": "str", "DEX": "dex", "INT": "int", "LUK": "luk",
            "Attack min": "attackMin", "Attack max": "attackMax", "Magic": "magic", "Crit rate %": "critRate", "Crit dmg %": "critDamage"}
    for lab, k in keys.items():
        m = re.search(r"^%s\s{2,}(\S.*?)\s{2,}(\S+)" % re.escape(lab), t, re.M)
        if m and re.fullmatch(r"-?\d+(\.\d+)?", m.group(2)): ap[k] = float(m.group(2))
    return (name.group(1) if name else None), (job.group(1) if job else None), ap
