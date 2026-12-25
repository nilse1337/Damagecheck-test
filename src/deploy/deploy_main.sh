#!/bin/bash
# Promote the current build (/home/claude/acc-sim/index.html, the one that's on the test site) to damagecheck.it
set -e
cd /home/claude/mob-filer && git pull -q --rebase origin main
cp /home/claude/acc-sim/index.html /home/claude/acc-sim/scan.js . && cp -r /home/claude/damagecheck-test/fonts . && rm -rf monster item map && cp -r /home/claude/acc-sim/{monster,item,map,pages.css,sitemap.xml} . && mkdir -p mobs && cp -r /home/claude/damagecheck-test/mobs/pic mobs/ && cp /home/claude/live_extra/robots.txt . && git add monster item map pages.css mobs/pic index.html scan.js fonts robots.txt sitemap.xml maker.png ocr forest.webp kerning.webp kclouds.webp
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -q -m "${1:-Promote test build to live}

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01RxT9sSJjUV5bJSfbD5gASn"
git -c push.negotiate=true push -q origin main 2>&1 | grep -v "moved\|\.git\s*$" || true
git log --oneline -1
