# mscwp: the phone model for stat-window value cells

On phones the value cells (psm 7/8/13) are read by `ocr/tworker.js?m=mscwp`; the desktop keeps `mscw`.
Fine-tuned from tessdata_best `eng` on cells cut from Niels's phone photos (training photos only) plus synthetic cells
made from glyphs of those photos with random values.

1. `node dump_cells.js` — runs the site's photo reader on `ph/*.jpg` (Pixel 7 emulation) and saves every cell picture
   it gives Tesseract, with its field, to /home/claude/tr/cells (+ meta.json).
2. `common.py` — ground truth (Tijgertje123) and the test split (photos 1000283275–281 and cam_*, never trained on).
3. real cells → gt_real/, `python3 synth.py 4000 7` → gt_synth/, `python3 mklstmf.py <dir> <listname>` for both.
4. `lstmtraining --continue_from eng_best.lstm --traineddata eng_best.traineddata --model_output out/p ...` (4000 iterations).
5. `mk.sh out/p_checkpoint` → int model without the big word list (1.5 MB); `python3 evalcells.py td1 mscwp test`.

12 Dec 2026: test cells exact 61.4% (mscw) → 69.1% (mscwp); camera photos 3/3 perfect (were 22, 23, 22 of 23).

Names are not read with mscwp: it only ever saw Tijgertje123's cells and turns other names' letters into digits
("Thranduil" → "1hr304uyil", 2 of 12 photos right). The site reads the name with mscw (`model:"mscw"` in tessText, a second
worker in paddle.js): 10 of 12 right, phone eval names 13 → 22/26, values unchanged. A retrain should add cells of other
characters (the debug reports, e.g. Thranduil in 05-31…05-38) and needs tessdata_best eng.traineddata as the start.

12 Dec 14:32 report (SeizureVi, Lv 61 bandit): common.gt_for() has its ground truth (HP differs on photo 1, Attack on photo 3);
230 usable value cells (79 held out, photo-2). Still not retrained here: no lstmtraining / tessdata_best in the routine's environment.

12 Dec 17:07 report (xEris, Lv 53 spearman, a PC screen-share scan): common.gt_for() has its ground truth (GT_ERIS);
119 usable value cells (60 held out, photo-2). Not retrained (1 stat report since the 16h try; retrain from 5).

## Retraining (one command)
`bash src/train/phone/retrain.sh <damagecheck-debug clone> [iterations]` after building the site (build.py → /home/claude/acc-sim).
It installs lstmtraining if missing, takes the start model and Niels's training photos from the private debug repo
(`train/eng_best.traineddata`, `train/photos/`) plus every report photo, dumps the cells, trains (real + 4000 synthetic),
and prints the held-out score of the old and the new model. Ship `/home/claude/tr/td_new/mscwp.traineddata` to
`ocr/mscwp.traineddata` only if the new score is higher and `MOBILE=1 node src/test/eval_photos.js` is not worse.
New character in a report → add its ground truth to common.py (gt_for) first, else its cells are not used.

12 Dec 2026 16h: retrained with the debug reports (Tijgertje123, Thranduil, SeizureVi): held-out cells 73.1% → 74.5% (4000 it.)
and 76.8% (2000 it.), but the MOBILE photo eval went 1162 → 1159 and 1154 of 1380: NOT shipped (mscwp unchanged).
Better cells don't make better photos here; the misses are mostly finding the window on hard photos, not the cell reading.

12 Dec 18:45 report (xEris again, Lv 53 spearman, phone photos, Weapon Def 364 (+50) buffed): common.gt_for() → GT_ERIS2;
293 usable value cells (99 held out, photo-2). Not retrained (2 stat reports since the 16h try; retrain from 5).

17 Dec 09:53 report (Tijgertje123 levelled to 77, PC screen scan; photo-1 is now a PNG, debug_photos.sh/dump_cells.js take it):
common.gt_for() → GT_77; 52 usable value cells from photo-1 (training). photo-2 is the whole 1600-px screen where the phone
reader finds no window, so its cells are junk crops: common.NOWIN drops them. Not retrained (3 stat reports since the 16h try).
