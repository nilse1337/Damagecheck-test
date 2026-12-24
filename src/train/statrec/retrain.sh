#!/bin/bash
# Retrain the stat model with the debug-camera photos (run by .github/workflows/statrec.yml, or by hand).
# usage: bash src/train/statrec/retrain.sh <debug repo clone> <work dir>     (from the repo root; the built index.html is served)
# Fine-tunes statrec.pt on: synthetic phone photos of the PC captures (so it doesn't forget) + every debug-camera photo
# (labels = the values checked in the stat check). The new model replaces ocr/paddle/statrec.onnx only when it reads the
# 42 hand-checked phone photos at least as well as the old one.
set -euo pipefail
DBG=$(realpath "$1"); W=$(realpath -m "$2"); H=$(dirname "$(realpath "$0")"); ROOT=$(pwd); export SITE=$ROOT DEBUG_REPO=$DBG
mkdir -p "$W"; python3 "$H/lists.py" "$DBG" "$W" "$H/used.json"
node "$H/dump.js" "$W/pc.json" "$W/pc" pc
node "$H/dump.js" "$W/phone.json" "$W/ph"
node "$H/dump.js" "$W/debug.json" "$W/dbg" read
python3 "$H/phone_truth.py" "$W/ph/meta.json" "$W/pht4.tsv" && cut -f1-3 "$W/pht4.tsv" > "$W/pht.tsv"
python3 "$H/debugset.py" "$W/dbg" "$W/dbg.tsv"
for s in 1 2; do python3 "$H/synth.py" "$W/pc/meta.json" "$W/syn$s" 3 $((s + 10)) & done; wait
for s in 1 2; do python3 "$H/cut.py" "$W/syn$s/list.json" "$W/st$s" 1 & done; wait
python3 "$H/mkset.py" "$W/pc/meta.json" "$H/../../test/name_truth.json" "$W/syn.tsv" "$W/st1" "$W/st2"
# the debug strips count 4 times (they are the real phone pictures)
cat "$W/dbg.tsv" "$W/dbg.tsv" "$W/dbg.tsv" "$W/dbg.tsv" > "$W/dbg4.tsv"
OLD=$(EVAL_ONLY=1 INIT="$H/statrec.pt" python3 "$H/train.py" "$W/x.onnx" none 1 0 "$W/pht.tsv" | awk '/^PHONE/{print $2}')
INIT="$H/statrec.pt" LR=5e-4 python3 "$H/train.py" "$W/new.onnx" "$W/syn.tsv,$W/dbg4.tsv" "${EPOCHS:-4}" "${PER:-25600}" "$W/pht.tsv"
NEW=$(EVAL_ONLY=1 INIT="$W/new.onnx.pt" python3 "$H/train.py" "$W/x.onnx" none 1 0 "$W/pht.tsv" | awk '/^PHONE/{print $2}')
echo "phone set: old $OLD  new $NEW  ($(wc -l < "$W/dbg.tsv") debug strips)"
cp "$W/folders.json" "$H/used.json"
if python3 -c "import sys; sys.exit(0 if float('$NEW') >= float('$OLD') else 1)"; then
  cp "$W/new.onnx" "$ROOT/ocr/paddle/statrec.onnx"; cp "$W/new.onnx.pt" "$H/statrec.pt"; echo "result=better old=$OLD new=$NEW" > "$W/result.txt"
else echo "result=kept old=$OLD new=$NEW" > "$W/result.txt"; fi
cat "$W/result.txt"
