#!/usr/bin/env bash
# party_site.sh <folder of damagecheck.it (Mob-Filer)> <out> : the files of party-finder.it. The same site with the party finder on /; the Action "party-finder.it" puts them on Cloudflare.
# What only damagecheck.it has (Quester, Maple Leaf, admin, the pages for search engines, ...) is forwarded to it
set -euo pipefail
S=$1; O=$2; rm -rf "$O"; mkdir -p "$O"; A=(quester maple-leaf monster item map api stats privacy terms admin.html)
(cd "$S" && tar c --exclude=./.git --exclude=./.github --exclude=./scripts --exclude=./CNAME --exclude=./README.md --exclude=./sitemap.xml --exclude=./robots.txt "${A[@]/#/--exclude=./}" .) | tar x -C "$O"
mv "$O/index.html" "$O/app.txt"   # .txt: Cloudflare gives a page an address without .html
sed 's#"\.\./index\.html"#"/app.txt"#; s#<base href="\.\./">#<base href="/">#; s#https://damagecheck\.it/party-finder/#https://party-finder.it/#g' "$O/party-finder/index.html" > "$O/index.html"; rm "$O/party-finder/index.html"
! grep -q '\.\./' "$O/index.html" || { echo "party-finder/index.html changed, change this script too"; exit 1; }
{ echo "/party-finder / 302"; echo "/party-finder/ / 302"; for a in "${A[@]}"; do echo "/$a https://damagecheck.it/$a 302"; case $a in *.html) ;; *) echo "/$a/* https://damagecheck.it/$a/:splat 302";; esac; done; } > "$O/_redirects"
