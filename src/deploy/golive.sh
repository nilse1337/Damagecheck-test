#!/bin/bash
# Go live from the branch `live`: its sources are exactly what damagecheck.it runs, one commit per test PR.
#   golive.sh             which merged test PRs are not live yet
#   golive.sh check       build `live` as it is; says if damagecheck.it equals it
#   golive.sh 302 319     put these test PRs on `live` (oldest first), build, copy to Mob-Filer
# TRAILERS="..." in the environment: lines to end the commit messages with.
# Commits in ../live and ../Mob-Filer, pushes nothing: it prints what to push. Files for the artifact end up in ../artifact.
set -euo pipefail
T=$(git -C "$(dirname "$0")" rev-parse --show-toplevel); L=$T/../live; M=$T/../Mob-Filer; O=/home/claude/acc-sim
say(){ echo "$*" >&2; }
commit(){ git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -q "$@" ${TRAILERS:+-m "$TRAILERS"}; }
# made by the build or by an Action, so never part of a change
SKIP=(':!/index.html' ':!/scan.js' ':!/monster' ':!/item' ':!/map' ':!/training' ':!/404.html' ':!/pages.css' ':!/sitemap.xml' ':!/drops.json' ':!/exprates.json' ':!/mctdrops.json' ':!/quests.json' ':!/equip_icons.json' ':!/.github' ':!sitefoot.js')

cd "$T"
[ "$(git rev-parse --is-shallow-repository)" = false ] && git fetch -q origin || git fetch -q --unshallow origin
git fetch -q origin main:refs/remotes/origin/main live:refs/remotes/origin/live
[ -d "$L" ] || { git worktree prune; git worktree add -q -B live "$L" origin/live; }
git -C "$L" checkout -q -- drops.json 2>/dev/null || true
[ -z "$(git -C "$L" status --porcelain)" ] || { say "$L has changes that are not committed"; exit 1; }
git -C "$L" merge -q --ff-only origin/live

merge_of(){ git log origin/main --first-parent --format=%H --grep="^Merge pull request #$1 from" -1; }
is_live(){ [ -n "$(git -C "$L" log --format=%H --grep="^Test PR #$1:" -1)" ]; }
if [ $# = 0 ]; then
  git log --first-parent --reverse --format='%s|%b' --grep='^Merge pull request #' "$(git merge-base origin/live origin/main)..origin/main" | sed -nE 's/^Merge pull request #([0-9]+) from [^|]*\|(.*)/\1 \2/p' |
    while read -r n title; do is_live "$n" || echo "#$n $title"; done
  exit
fi

[ "$1" = check ] || for n in $(printf '%s\n' "$@" | sort -n); do
  is_live "$n" && { say "#$n is already on live"; continue; }
  m=$(merge_of "$n"); [ -n "$m" ] || { say "#$n is not merged on test"; exit 1; }
  msg="Test PR #$n: $(git log -1 --format=%b "$m" | head -1)"
  git diff --quiet "$m^1" "$m" -- . "${SKIP[@]}" && { (cd "$L" && commit --allow-empty -m "$msg"); continue; }
  git diff --binary "$m^1" "$m" -- . "${SKIP[@]}" | git -C "$L" apply --3way --index || {
    say "#$n does not fit by itself: it probably builds on a PR that is not live. Solve it in $L, git add, git commit -m '$msg', and run this again."; exit 1; }
  (cd "$L" && commit --allow-empty -m "$msg")
done

# build, with the drops of the live site
cd "$M"; [ -z "$(git status --porcelain)" ] || { say "$M has changes that are not committed"; exit 1; }
git fetch -q origin main:refs/remotes/origin/main; git checkout -q --detach origin/main
[ -d /opt/npm-tools/node_modules/esbuild ] || npm i --silent --prefix /opt/npm-tools esbuild
mkdir -p "$O"; rm -rf "$O"/{monster,item,map,training,404.html,sitefoot.js}; cp drops.json mctdrops.json "$L/"; ln -sfn ../ocr "$L/src/ocr"
(cd "$L/src" && python3 build.py); rm "$L/mctdrops.json"   # not on the branch
rm -rf monster item map training
cp -r "$O"/{index.html,scan.js,mapdata.json,price_names.json,mscw_icons.json,pages.css,sitemap.xml,monster,item,map} .; for f in training 404.html; do [ ! -e "$O/$f" ] || cp -r "$O/$f" .; done
for d in maps borders mobs fonts icons ocr tools api privacy terms party-finder maple-leaf; do [ ! -d "$L/$d" ] || { rm -rf "$d"; cp -r "$L/$d" .; }; done
cp "$L/admin.html" "$L"/*.webp .; [ ! -f "$L/hop.html" ] || cp "$L/hop.html" .; for f in "$L/sw.js" "$L/dcwin.js" "$L/buddybell.js" "$O/sitefoot.js"; do [ ! -f "$f" ] || cp "$f" .; done   # not on `live` yet
git add -A
stamp(){ sed -E 's/\b1[0-9]{9}\b/0/g'; }
if [ "$(git diff --cached --name-only)" = index.html ] && cmp -s <(git show HEAD:index.html | stamp) <(stamp < index.html); then
  git reset -q --hard; say "damagecheck.it equals the branch live, nothing to put live"; exit
fi
git diff --cached --stat | tail -15
if [ "$1" = check ]; then   # newer drops (an Action on Mob-Filer) change only the pages for search engines
  r=0; git reset -q index.html; stamp < index.html | cmp -s - <(git show HEAD:index.html | stamp) && git diff --cached --quiet -- . ':!monster' ':!item' ':!map' ':!training' ':!sitemap.xml' || r=1
  git reset -q --hard; git clean -fdq monster item map training
  [ $r = 0 ] && say "damagecheck.it equals the branch live, only the pages for search engines get newer drops" || say "damagecheck.it differs from the branch live, see above"
  exit $r
fi
commit -m "Go live: test PR $*"

A=$T/../artifact; rm -rf "$A"; mkdir -p "$A"
cp --parents index.html scan.js mapdata.json drops.json mctdrops.json exprates.json party-finder/data.json $(git diff --name-only --diff-filter=d HEAD^ -- mobs borders maps/mark tools '*.webp' ':!maps' ':!icons') "$A/"
sed -i -E 's#href="(training|monster|item|map|api|privacy|terms)/"#href="https://damagecheck.it/\1/"#g; s#href="maple-leaf/#href="https://damagecheck.it/maple-leaf/#g; s#"party-finder/(["\#])#"https://damagecheck.it/party-finder/\1#g; s#"quester-proef/"#"https://damagecheck.it/quester/"#' "$A/index.html"
say "Next: 1. check the site in $M  2. there: git push -f origin HEAD:<your branch>, PR, merge  3. git -C $L push origin live  4. publish $A to the artifact"
