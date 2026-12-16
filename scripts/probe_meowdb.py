import os, sys, urllib.request, urllib.error, time
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36 damagecheck.it"
os.makedirs("out", exist_ok=True)
for i, u in enumerate(open(sys.argv[1]).read().split()):
    req = urllib.request.Request(u, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            b, code = r.read(), r.status
    except urllib.error.HTTPError as e:
        b, code = e.read(), e.code
    except Exception as e:
        b, code = str(e).encode(), 0
    open(f"out/{i:04d}.txt", "wb").write(f"{code} {u}\n".encode() + b)
    time.sleep(1.5)
