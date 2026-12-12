#!/bin/bash
# Phone-photo test set from the scan debug reports: copies every reports/<id>/photo-N.jpg of a damagecheck-debug clone into
# <siteDir>/ph as dbgHH-MM_photo-N.jpg (all of them are Tijgertje123, the ground truth in eval_photos.js).
# usage: bash debug_photos.sh <damagecheck-debug clone> <siteDir>; then MOBILE=1 node eval_photos.js <siteDir>
set -e; DBG=${1:?debug repo}; SITE=${2:-/home/claude/acc-sim}; mkdir -p "$SITE/ph"
for d in "$DBG"/reports/*/; do ls "$d"photo-*.jpg >/dev/null 2>&1 || continue; t=$(basename "$d" | sed -E 's/.*T([0-9]{2})-([0-9]{2}).*/\1-\2/')
  for f in "$d"photo-*.jpg; do [ -f "$f" ] && cp "$f" "$SITE/ph/dbg${t}_$(basename "$f")"; done; done
# item feedback (reports/<session>/items/<HH-MM-SS>-<slot>/photo-N.jpg) → <siteDir>/phi as dbgHH-MM_<slot>_photo-N.jpg
# (ground truth in item_truth.json; MOBILE=1 node eval_items.js <siteDir>)
mkdir -p "$SITE/phi"
for d in "$DBG"/reports/*/items/*/; do [ -d "$d" ] || continue; b=$(basename "$d"); t=${b:0:5}; sl=${b:9}
  for f in "$d"photo-*.jpg; do [ -f "$f" ] && cp "$f" "$SITE/phi/dbg${t}_${sl}_$(basename "$f")"; done; done
ls "$SITE/ph" | grep -c '^dbg' | sed 's/$/ debug photos/'
ls "$SITE/phi" | grep -c '^dbg' | sed 's/$/ debug item photos/'
