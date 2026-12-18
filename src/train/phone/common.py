import json, re
GT = {"name":"Tijgertje123","level":"76","hp":"1550/1550","mp":"2831/2831","exp":"1509247(53%)","fame":"27","str":"5(4+1)","dex":"5(4+1)",
      "int":"385(343+42)","luk":"50(49+1)","attack":"52-70","wdef":"161","magic":"317","mdef":"299","accuracy":"151","evasion":"21",
      "critRate":"7%","critDamage":"123%","speed":"100%","jump":"100%"}
# per character (scan debug reports; SeizureVi from report 14-32: photos copied by test/debug_photos.sh as dbgHH-MM_photo-N.jpg, same split as eval_photos.js truth())
GT_EXP56 = dict(GT, exp="1611861(56%)")          # Tijgertje123 from 12 Dec 09:00 (report 09-29 on)
GT_THR = {"name":"Thranduil","level":"17","hp":"598/598","mp":"482/482","exp":"7110(64%)","fame":"0","str":"12","dex":"10","int":"4",
          "luk":"80(79+1)","attack":"31-86","wdef":"37","magic":"2","mdef":"1","accuracy":"50","evasion":"44","critRate":"6%",
          "critDamage":"120%","speed":"100%","jump":"100%"}
GT_SZV = {"name":"SeizureVi","level":"61","hp":"1099/1816","mp":"289/1480","exp":"491125(38%)","fame":"22","str":"41(40+1)",
          "dex":"31(30+1)","int":"5(4+1)","luk":"278(251+27)","attack":"310-592","wdef":"214","magic":"2","mdef":"36",
          "accuracy":"122","evasion":"117","critRate":"27%","critDamage":"122%","speed":"135%(+30%)","jump":"110%(+10%)"}
GT_ERIS = {"name":"xEris","level":"53","hp":"2360/2360","mp":"929/929","exp":"105570(12%)","fame":"66","str":"241(227+14)",
           "dex":"71(50+21)","int":"4","luk":"4","attack":"343-811","wdef":"314","magic":"2","mdef":"40","accuracy":"126",
           "evasion":"21","critRate":"11%","critDamage":"122%","speed":"127%","jump":"100%"}   # xEris, Lv 53 spearman (report 17-07, PC screen share)
GT_ERIS2 = dict(GT_ERIS, wdef="364(+50)")    # xEris, report 18-45 (phone photos): Weapon Def 364 (+50) with a buff
GT_77 = dict(GT, level="77", hp="1566/1566", mp="2858/2858", exp="197578(6%)", fame="28", int="390(348+42)", magic="320",
             mdef="300", accuracy="152")   # Tijgertje123 Lv 77 (report 2026-12-17T09-53, PC screen: photo-1.png window, photo-2 whole screen)
def gt_szv(photo):   # SeizureVi, report 14-32: HP 1410 on photo 1, Attack 285-567 on photo 3
    if "photo-1." in photo: return dict(GT_SZV, hp="1410/1816")
    if "photo-3." in photo: return dict(GT_SZV, attack="285-567")
    return GT_SZV
def gt_for(photo):
    if re.match(r"^dbg14-32_", photo): return gt_szv(photo)
    if re.match(r"^dbg09-53_", photo): return GT_77
    if re.match(r"^dbg17-07_", photo): return GT_ERIS
    if re.match(r"^dbg18-45_", photo): return GT_ERIS2
    if re.match(r"^(exp56_|dbg09-29_)", photo): return GT_EXP56
    if re.match(r"^dbg05-3[1348]_", photo): return GT_THR
    return GT
# held out (never trained on): Niels's photos 1000283275-281, the cam_ frames, and photo-2 of every debug report
TEST = re.compile(r"^(100028327[5-9]|100028328[01]|cam_|dbg\d\d-\d\d_photo-2\.)")
# photos where the phone reader does not find the stat window: their cells are crops of something else, never usable
NOWIN = re.compile(r"^dbg09-53_photo-2\.")   # report 2026-12-17T09-53: the whole 1600-px PC screen, window ~300 px wide
def ed(a, b):
    p = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        c = [i]
        for j in range(1, len(b) + 1): c.append(min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] != b[j - 1])))
        p = c
    return p[-1]
def usable(x):
    """a cell crop we can label with the ground truth: right field, not a sliver"""
    from PIL import Image
    if NOWIN.match(x["photo"]): return False
    G = gt_for(x["photo"])
    if x["cell"] not in G or x["cell"] == "job": return False
    w, h = Image.open(f"/home/claude/tr/cells/{x['n']}.png").size
    if w < 45: return False
    g, t = G[x["cell"]], x["text"]
    if t and ed(t, g) > max(2, len(g) * 0.6):
        # read as another field's value: the crop is from the wrong row
        if any(ed(t, v) < ed(t, g) for k, v in G.items() if k != x["cell"]): return False
    return True
