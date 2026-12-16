# EQUIP window learning

The PC scanner names the items in the EQUIP window from their pictures. Each scan that ends with **Apply** teaches it:
every slot whose item was hovered (the tooltip named it, or the name was picked/fixed) is a known pair, picture → item.

- The pair is kept on that device right away (`localStorage mf_eqlearn_v1`, 3 pictures per item), so the next scan knows it.
- On the test site it also goes to the debug relay as `source: "equip-learn"` (`reports/<session>-eq/`: `data.json` with
  `equip: [{slot, name, f}]` + `photo-1.png`, the EQUIP window cut-out).
- `node src/train/equip/learn.js <damagecheck-debug clone>` gathers all pairs into `equip_icons.json` (repo root, loaded by
  the site). It names every sample with the MeowDB icons only (old) and with the other scans' learned pictures (new), and
  writes the file only when new >= old (exit code 2 = not written).

Matching (`scanEquipWin` in gear.js): distance to the MeowDB/maplestory.io icon, and to each learned picture × 0.8 (they are
the game's own drawing in the slot); the smallest wins. When going live, copy `equip_icons.json` to Mob-Filer too.
