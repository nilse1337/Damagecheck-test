"""Hand-checked text of every field on the debug phone photos (eval set for the stat-cell model; photo id -> field -> text).
usage: python3 phone_truth.py ph_meta.json out.tsv   (ph_meta = dump of statRec strips of the phone photos)"""
import sys, json, re, os
F = ["name", "job1", "job2", "level", "hp", "mp", "exp", "fame", "str", "dex", "int", "luk", "attack", "wdef", "magic", "mdef", "accuracy", "evasion", "critRate", "critDamage", "speed", "jump"]
def row(*v): return dict(zip(F, v))
TIJ76 = row("Tijgertje123", "MAGICIAN", "WIZARD-FIRE/POISON", "76", "1550/1550", "2831/2831", "1509247 (53%)", "27", "5 (4+1)", "5 (4+1)", "385 (343+42)", "50 (49+1)",
            "52 - 70", "161", "317", "299", "151", "21", "7%", "123%", "100%", "100%")
THR = row("Thranduil", None, None, "17", "598/598", "482/482", "7110 (64%)", "0", "12", "10", "4", "80 (79+1)", "31 - 86", "37", "2", "1", "50", "44", "6%", "120%", "100%", "100%")
SZV = row("SeizureVi", "THIEF", "BANDIT", "61", "1099/1816", "289/1480", "491125 (38%)", "22", None, None, None, None, "310 - 592", "214", "2", "36", "122", "117", "27%", "122%", "135% (+30%)", "110% (+10%)")
ERIS = row("xEris", "WARRIOR", "SPEARMAN", "53", "2360/2360", "929/929", "105570 (12%)", "66", "241 (227+14)", "71 (50+21)", "4", "4", "343 - 811", "364 (+50)", "2", "40", "126", "21", "11%", "122%", "127%", "100%")
T = {
 "xMiepJ": row("xMiepJ", "MAGICIAN", "CLERIC", "48", "1102/1102", "2067/2067", "458374 (75%)", "47", "4", "4", "229 (209+20)", "46 (43+3)", "47 - 62", "164", "185", "210", "101", "24", "7%", "128%", "100%", "100%"),
 "Tronveil": row("Ironveil", "WARRIOR", "SPEARMAN", "35", "1594/1594", "718/718", "72988 (41%)", "9", "176 (157+19)", "35 (30+5)", "4", "4", "171 - 525", "263", "2", "47", "81", "14", "12%", "122%", "115%", "100%"),
 "VowOTHatred": row("VowOfHatred", "THIEF", "BANDIT", "44", "1447/1447", "1191/1191", "525 (0%)", "4", "5 (4+1)", "36 (35+1)", "5 (4+1)", "213 (197+16)", "159 - 317", "214", "2", "40", "96", "98", "27%", "122%", "100%", "100%"),
 "AAA": row("BrokenT03", "THIEF", "BANDIT", "37", "1303/1303", "965/1072", "121114 (55%)", "12", "4", "36 (24+12)", "4", "178 (173+5)", "75 - 292", "146", "2", "33", "87", "88", "8%", "122%", "100%", "100%"),
 "12-22_12-04_Tijgertje123": row("Tijgertje123", "MAGICIAN", "WIZARD-FIRE/POISON", "76", "1550/1550", "2831/2831", "1268020 (44%)", "24", "5 (4+1)", "5 (4+1)", "385 (343+42)", "50 (49+1)", "52 - 69", "161", "317", "299", "151", "21", "7%", "123%", "100%", "100%"),
 "Jasp": row("Jasp", "THIEF", "BANDIT", "37", "1298/1298", "1082/1082", "136338 (62%)", "34", "7 (4+3)", "33 (30+3)", "7 (4+3)", "178 (167+11)", "54 - 210", "130", "3", "40", "86", "84", "5%", "122%", "100%", "100%"),
 "WingoLingo": row("WingoLingo", "MAGICIAN", "CLERIC", "36", "910/910", "1737/1737", "119754 (61%)", "3", "4", "4", "182 (170+12)", "25 (22+3)", "36 - 48", "129", "153", "161", "81", "18", "7%", "120%", "105%", "100%"),
}
def truth(pid):
    for k, v in T.items():
        if k in pid: return v
    if "Thranduil" in pid: return THR
    if "xEris" in pid: return ERIS
    if "SeizureVi" in pid:
        v = dict(SZV)
        if pid.endswith("_1"): v["hp"] = "1410/1816"
        if pid.endswith("_3"): v["attack"] = "285 - 567"
        return v
    if "Tijgertje123" in pid:
        v = dict(TIJ76)
        if "12-12_10-30" in pid: v["exp"] = "1611861 (56%)"
        return v
if __name__ == "__main__":
    m = json.load(open(sys.argv[1])); d = os.path.dirname(sys.argv[1]); n = 0
    with open(sys.argv[2], "w") as f:
        for x in m:
            t = truth(x["id"])
            if not t: continue
            for s in x["strips"]:
                if t.get(s["k"]): f.write("%s\t%s\t%s\t%s\n" % (os.path.join(d, s["f"]), s["k"], t[s["k"]], x["id"])); n += 1
    print(n)
