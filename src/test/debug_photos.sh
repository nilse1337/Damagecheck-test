#!/bin/bash
# Phone-photo test set from the scan debug reports: copies every reports/<id>/photo-N.jpg of a damagecheck-debug clone into
# <siteDir>/ph as dbgHH-MM_photo-N.jpg (all of them are Tijgertje123, the ground truth in eval_photos.js).
# usage: bash debug_photos.sh <damagecheck-debug clone> <siteDir>; then MOBILE=1 node eval_photos.js <siteDir>
set -e; DBG=${1:?debug repo}; SITE=${2:-/home/claude/acc-sim}; mkdir -p "$SITE/ph"
for d in "$DBG"/reports/*/; do t=$(basename "$d" | sed -E 's/.*T([0-9]{2})-([0-9]{2}).*/\1-\2/')
  for f in "$d"photo-*.jpg; do [ -f "$f" ] && cp "$f" "$SITE/ph/dbg${t}_$(basename "$f")"; done; done
ls "$SITE/ph" | grep -c '^dbg' | sed 's/$/ debug photos/'
