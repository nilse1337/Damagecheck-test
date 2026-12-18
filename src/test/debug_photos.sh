#!/bin/bash
# Phone-photo test set from the scan debug reports: copies every reports/<id>/photo-N.jpg of a damagecheck-debug clone into
# <siteDir>/ph as dbgHH-MM_photo-N.jpg (PC screen reports since 17 Dec send the cut stat window as photo-1.png: copied too) (ground truth per character in eval_photos.js truth()).
# usage: bash debug_photos.sh <damagecheck-debug clone> <siteDir>; then MOBILE=1 node eval_photos.js <siteDir>
set -e; DBG=${1:?debug repo}; SITE=${2:-/home/claude/acc-sim}; mkdir -p "$SITE/ph"
for d in "$DBG"/reports/*/; do grep -q '"source": *"equip-learn"' "$d"data.json 2>/dev/null && continue  # EQUIP window cut-outs (<session>-eq) are not stat photos
  ls "$d"photo-* >/dev/null 2>&1 || continue; t=$(basename "$d" | sed -E 's/.*T([0-9]{2})-([0-9]{2}).*/\1-\2/')
  for f in "$d"photo-*.jpg "$d"photo-*.png; do [ -f "$f" ] && cp "$f" "$SITE/ph/dbg${t}_$(basename "$f")"; done; done
# PC scans ("source": "screen" or "screenshot"): their stat-window pictures also go to <siteDir>/pc for eval_pc.js
mkdir -p "$SITE/pc"
for d in "$DBG"/reports/*/; do grep -qE '"source": *"(screen|screenshot)"' "$d"data.json 2>/dev/null || continue; t=$(basename "$d" | sed -E 's/.*T([0-9]{2})-([0-9]{2}).*/\1-\2/')
  for f in "$d"photo-*.jpg "$d"photo-*.png; do [ -f "$f" ] && cp "$f" "$SITE/pc/dbg${t}_$(basename "$f")"; done; done
# item feedback (reports/<session>/items/<HH-MM-SS>-<slot>/photo-N.jpg) → <siteDir>/phi as dbgHH-MM_<slot>_photo-N.jpg
# (ground truth in item_truth.json; MOBILE=1 node eval_items.js <siteDir>)
mkdir -p "$SITE/phi"
for d in "$DBG"/reports/*/items/*/; do [ -d "$d" ] || continue; b=$(basename "$d"); t=${b:0:5}; sl=${b:9}
  for f in "$d"photo-*.jpg; do [ -f "$f" ] && cp "$f" "$SITE/phi/dbg${t}_${sl}_$(basename "$f")"; done; done
ls "$SITE/ph" | grep -c '^dbg' | sed 's/$/ debug photos/'
ls "$SITE/phi" | grep -c '^dbg' | sed 's/$/ debug item photos/'
ls "$SITE/pc" | grep -c '^dbg' | sed 's/$/ debug PC stat pictures/'
