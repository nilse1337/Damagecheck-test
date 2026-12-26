#!/bin/bash
# Full backup of the three GitHub repos (every branch, every pull request, the whole history) outside GitHub.
#   src/deploy/backup.sh [folder]     default: the project files, folder backup/
# Makes <folder>/<date_time>/<repo>.bundle, checks each one by restoring it, and keeps the last 7 backups.
# Restore: git clone --mirror <repo>.bundle <repo>.git && git -C <repo>.git push --mirror <url of a new, empty repo>
set -euo pipefail
OUT=${1:-/mnt/project-files/backup}; KEEP=7
REPOS="Mob-Filer Damagecheck-test damagecheck-debug"
if curl -fsS -m 20 --retry 2 -H "Origin: https://damagecheck.it" https://damagecheck-auth.damagecheck.workers.dev/online | grep -q '"backup"'; then
  echo "Switched off on the admin page"; exit 0
fi
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
NAME=$(date -u +%Y-%m-%d_%H-%M); mkdir -p "$OUT" "$T/new"

one(){   # clone, bundle, restore the bundle and compare all branches and commits
  git clone -q --mirror "https://github.com/nilse1337/$1.git" "$T/$1.git"
  git -C "$T/$1.git" bundle create -q "$T/new/$1.bundle" --all
  git clone -q --mirror "$T/new/$1.bundle" "$T/$1.back"
  git -C "$T/$1.back" fsck --connectivity-only --no-dangling >/dev/null
  cmp <(git -C "$T/$1.git" for-each-ref) <(git -C "$T/$1.back" for-each-ref)
}
declare -A P; for r in $REPOS; do one "$r" & P[$r]=$!; done
bad=0; for r in $REPOS; do wait "${P[$r]}" || { echo "FAILED: $r"; bad=1; }; done
[ $bad = 0 ] || exit 1
(cd "$T/new" && sha256sum *.bundle > SHA256SUMS)

# the copy only gets its real name once every byte has been read back correctly
rm -rf "$OUT/.busy"; cp -r "$T/new" "$OUT/.busy"
(cd "$OUT/.busy" && sha256sum -c --quiet SHA256SUMS)
PREV=$(ls -d "$OUT"/20*/ 2>/dev/null | tail -1 || true)
mv "$OUT/.busy" "$OUT/$NAME"
echo "Backup OK: $OUT/$NAME"; du -h "$OUT/$NAME"/*.bundle

# a repo that suddenly lost much (wiped or emptied) must not push the good backups out
if [ -n "$PREV" ]; then for r in $REPOS; do
  a=$(stat -c %s "$PREV/$r.bundle"); b=$(stat -c %s "$OUT/$NAME/$r.bundle")
  [ $((b * 10)) -ge $((a * 9)) ] || { echo "WARNING: $r is much smaller than in $PREV, no old backups removed"; exit 2; }
done; fi
ls -d "$OUT"/20*/ | head -n -$KEEP | while read -r d; do rm -rf "$d"; done
