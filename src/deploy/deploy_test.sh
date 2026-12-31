#!/bin/bash
# Put the current build (/home/claude/acc-sim/index.html) on the TEST site: nilse1337.github.io/damagecheck-test
set -e
T=/home/claude/damagecheck-test; SRC=/home/claude/acc-sim/index.html; MSG="${1:-Test build}"
cd $T && git pull -q --rebase origin main || true
python3 - "$SRC" "$T/index.html" <<'PY'
import sys,re
s=open(sys.argv[1],encoding='utf-8').read()
s=s.replace('<head>','<head>\n<meta name="robots" content="noindex,nofollow">',1)
s=re.sub(r'<title>(.*?)</title>',r'<title>[TEST] \1</title>',s,count=1)
s=s.replace('fetch("prices.json"','fetch("https://damagecheck.it/prices.json"').replace('fetch("mscw_icons.json"','fetch("https://damagecheck.it/mscw_icons.json"')
banner='''<div id="testBar" style="position:fixed;top:0;left:0;right:0;z-index:2147483647;background:repeating-linear-gradient(45deg,#f59e0b 0 14px,#111 14px 28px);height:4px;pointer-events:none"></div>
<a href="https://damagecheck.it" title="This is the TEST site - tap for the live site" style="position:fixed;right:0;top:42%;z-index:2147483647;writing-mode:vertical-rl;background:#f59e0b;color:#111;font:800 11px system-ui,sans-serif;letter-spacing:.08em;padding:10px 4px;border-radius:8px 0 0 8px;text-decoration:none;box-shadow:0 2px 8px rgba(0,0,0,.4)">🧪 TEST</a>'''
s=s.replace('<body','<body',1); i=s.index('>',s.index('<body'))+1; s=s[:i]+banner+s[i:]
open(sys.argv[2],'w',encoding='utf-8').write(s)
# the pages for search engines: same, kept out of Google here
import glob,os,shutil
a,t=os.path.dirname(sys.argv[1]),os.path.dirname(sys.argv[2])
for k in ('monster','item','map','training'): shutil.rmtree(f'{t}/{k}',ignore_errors=True); shutil.copytree(f'{a}/{k}',f'{t}/{k}')
for k in ('sitemap.xml','pages.css','404.html'): shutil.copy(f'{a}/{k}',t)
for f in [f for k in ('monster','item','map','training') for f in glob.glob(f'{t}/{k}/**/*.html',recursive=True)]:
    s=open(f,encoding='utf-8').read().replace('<head>','<head>\n<meta name="robots" content="noindex,nofollow">',1)
    open(f,'w',encoding='utf-8').write(s)
PY
cp /home/claude/acc-sim/{scan.js,mapdata.json,sitefoot.js} $T/ && mkdir -p $T/ocr && cp -ru /home/claude/mob-filer/ocr/. $T/ocr/ && cp /home/claude/mob-filer/og.png /home/claude/mob-filer/maker.png /home/claude/mob-filer/forest.webp /home/claude/mob-filer/kerning.webp /home/claude/mob-filer/kclouds.webp $T/
cd $T && git add -A && git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -q -m "$MSG

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01RxT9sSJjUV5bJSfbD5gASn" && git -c push.negotiate=true push -q origin main 2>&1 | grep -v "moved\|\.git\s*$" || true
git log --oneline -1
