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
