# Stat-cell model (statrec) for the phone scanner

A small CRNN-CTC (~0.8 M weights, `ocr/paddle/statrec.onnx`, runs on the ONNX runtime the PaddleOCR reader already loads)
that reads one value field of the CHARACTER STAT window, cut out by `statFit` + `statStrips` in `src/statrec.js`.
On phones `photoStat` (tess.js) runs it next to the cell reader; `statRecMerge` takes its sure reads.

## Retrain (CPU, ~1 h)
Needs: a clone of the private damagecheck-debug repo, Python with torch, onnx, opencv-python-headless; a build of the site
(`/home/claude/acc-sim`) for the dump scripts.

1. Fit + strips of the clean PC captures (`reports/*/photo-1.png`) with the page's own fit, written to `pc/meta.json`
   (values from the PC reader). (`/tmp/sr/dump2.js` pattern: `__statRec.fit`, `__statRec.strips`, PC reader values.)
2. `synth.py pc/meta.json synN 3 N` (N = 1..6): fake phone photos of every capture (screen grid moiré, tilt, white
   balance, glare, blur, noise, JPEG; 75 % get another name drawn in the game's name font, `namefont.json` = NAME_FONT
   of ocr.js). Each photo keeps its exact layout→photo homography.
3. `cut.py synN/list.json stN 1`: the value strips from that exact homography (+ one copy with the corners nudged, like a
   slightly wrong fit). Never cut training strips with statFit on fake photos: its misses give wrong labels.
4. `mkset.py pc/meta.json ../../test/name_truth.json out.tsv stDirs…`: label text per strip (`labels.py`, written the way
   the window shows it; reader values that disagree with the player's Applied value in scan.txt are left out).
5. `phone_truth.py ph/meta.json pht.tsv`: the 42 real debug phone photos (hand-checked text) = the test set.
6. `train.py out.onnx syn.tsv,pcs.tsv 12 25600 pht.tsv` (env INIT=ckpt.pt LR=1e-3 to go on from a checkpoint).
   `export.py ckpt.pt out.onnx` for a checkpoint.
7. `/tmp/sr/eval2.js` dumps cell reader + model reads of the phone photos; `score.py dump.json 0.8 0.3` scores old,
   model and the merge. Ship only when the merge beats the old reader.

## Where the window lies (statloc)
`loc.py` trains `ocr/paddle/statloc.onnx` (0.7 M weights): it finds the window in a photo that is turned, taken from the side or partly out of
focus. `make` builds bad photos from the clean PC captures (step 1), `train` learns from them. `statLoc` (src/statrec.js) runs it twice: on the
photo, then on the window cut out straight. Without the model the page falls back on the label colours (`photoWindow`, `statFit`).

## Round of 29 Dec: real photos in both models
`truth.json` holds the text of 202 real photos (debug series, camera scans, pictures players added from their gallery; paths under `stat_photos/` are in
the project files, scanner-tests/). 163 were trained on, 21 kept apart (26 Dec debug16-18, two of 24 Dec 11-45, seven gallery photos), and the 42 of
`phone_eval.json` were never trained on. `photos.json` = path, truth and the corners statLoc found (checked by eye).
- window: `loc.py make` (now also cut off, small and overexposed screenshots) + `loc.py real photos.json out.npz 13 70`, then `train` with INIT.
- numbers: `synth.py` (half of the photos badly held, a fifth screenshots, half of the numbers replaced by random ones in the game's own digits, `numfont.json`) + `realset.py photos.json strips real.tsv`, then `train.py` with INIT.
  Keep at most ~60 strips with the same text: 624 times the same player's values made it misread other players' digits.
- The shipped statrec.pt is the average of three checkpoints of this round (0.2 / 0.25 / 0.55, the last trained on the random numbers).

Evening of 29 Dec: + the camera scan of iNakula (3 photos, in 42 strips a field so the name's "a" and fame "16" count). `synth.py` 4 x 3 per capture, real strips capped at 60
per text and counted 4 times, `INIT=statrec.pt LR=4e-4 train.py n1.onnx syn.tsv,real.tsv 6 25600`: 30 min. The 42 test photos 878 -> 883 of 888 strips, 20 photos kept apart
381 = 381 of 423, whole reader on 39 photos 819 -> 823 of 872 values. The last checkpoint, no average.

Night of 29 Dec: names of the PC scans (Niels: many wrong names in the ranking). 445 PC pictures with the name checked on ClassicRank, each also shrunk or
stretched 4 times, name strip only (at most 40 per name, counted 4 times), names of 55 characters kept apart; with the same syn.tsv + real.tsv, 6 epochs of
25600, `INIT=statrec.pt LR=4e-4`, 30 min. Shipped: 0.2 old + 0.8 new. Kept-apart names 328 -> 365 of 430 strips (I = l), 42 test photos 883 -> 885 of 888,
20 photos kept apart 381 -> 380 of 423.

2 Jan 2027: letters that touch ("tyty" was read as "Tyly"). `synth.py` now gives letters their real spacing (`namefont.json`: row, rows, left bearing, advance), `names.py` paints made-up
names on clean PC captures and smooths them like a stretched window, plus the names of 118 newer PC scans. 5 epochs of 25600, `INIT=statrec.pt LR=4e-4`, 25 min. Shipped: 0.3 old + 0.7 new.
tyty itself was never trained on: 0 -> 10 of 10 strips. 42 test photos 885 -> 886 of 888, 20 photos kept apart 380 -> 379 of 423, kept-apart names 365 -> 385 of 430 and 114 -> 117 of 130.

## Photos that can't be read
`statFault` (src/statrec.js) calls a photo "bright" or "blur"; the camera then takes a new one and a gallery photo gets a notice.
After changing it: `node src/test/photo_fault.js <debug clone>` (42 readable photos + the bad ones in `src/test/photo_fault.json`).
