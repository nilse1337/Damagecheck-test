import json, re
GT = {"name":"Tijgertje123","level":"76","hp":"1550/1550","mp":"2831/2831","exp":"1509247(53%)","fame":"27","str":"5(4+1)","dex":"5(4+1)",
      "int":"385(343+42)","luk":"50(49+1)","attack":"52-70","wdef":"161","magic":"317","mdef":"299","accuracy":"151","evasion":"21",
      "critRate":"7%","critDamage":"123%","speed":"100%","jump":"100%"}
TEST = re.compile(r"^(100028327[5-9]|100028328[01]|cam_)")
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
    if x["cell"] not in GT or x["cell"] == "job": return False
    w, h = Image.open(f"/home/claude/tr/cells/{x['n']}.png").size
    if w < 45: return False
    g, t = GT[x["cell"]], x["text"]
    if t and ed(t, g) > max(2, len(g) * 0.6):
        # read as another field's value: the crop is from the wrong row
        if any(ed(t, v) < ed(t, g) for k, v in GT.items() if k != x["cell"]): return False
    return True
