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

## Photos that can't be read
`statFault` (src/statrec.js) calls a photo "bright" or "blur"; the camera then takes a new one and a gallery photo gets a notice.
After changing it: `node src/test/photo_fault.js <debug clone>` (42 readable photos + the bad ones in `src/test/photo_fault.json`).
