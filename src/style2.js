/* ---------- debug: style switcher (1 = current look, 2 = digital point-silhouette look, 3 = indigo + gold, 4 = flat slate + sky blue, 5 = adventurer quest journal, 6 = synthwave arcade, 7 = deep forest, 8 = Kerning dusk, 9 = Christmas, 10 = game window, 11 = arcade, made with the UI/UX Pro Max skill) ---------- */
(() => {
  const KEY = "msacc-style";
  let cur = "1"; try { cur = localStorage.getItem(KEY) || "1"; } catch(e){} if (cur === "3" || cur === "4") cur = "1";   // styles 3 and 4 were removed
  // season: everyone starts on the Christmas style (button 7) until New Year (they can still switch away);
  // on 1 January 2027 (visitor's local time) anyone still on it goes back to style 1, which is the default from then on
  try {
    const ny = new Date() >= new Date(2027, 0, 1);
    if (!ny && !localStorage.getItem("msacc-xmas26")){ cur = "9"; localStorage.setItem("msacc-xmas26", "1"); localStorage.setItem(KEY, cur); }
    if (ny && !localStorage.getItem("msacc-ny27")){ if (cur === "9") cur = "1"; localStorage.setItem("msacc-ny27", "1"); localStorage.setItem(KEY, cur); }
  } catch(e){}
  try { if (!localStorage.getItem("msacc-proef11")){ cur = "11"; localStorage.setItem("msacc-proef11", "1"); localStorage.setItem(KEY, cur); } } catch(e){}   // TRIAL only: everyone starts on style 11 once; take this line out before a merge
  const box = document.createElement("div"); box.className = "dbgstyle"; box.title = "Debug: site style";
  box.innerHTML = `<span>STYLE</span><button data-st="1">1</button><button data-st="2">2</button><button data-st="5">3</button><button data-st="6">4</button><button data-st="7">5</button><button data-st="8">6</button><button data-st="9">7</button><button data-st="10">8</button><button data-st="11">9</button><i class="stmin" title="Hide the style picker" role="button" aria-label="Hide">‹</i>`;
  document.body.appendChild(box);
  let cv = null, raf = 0;
  const FONTS = {"10":"family=Lexend:wght@500;600;700;800", "2":"family=VT323&family=Space+Mono:wght@400;700", "4":"family=Inter:wght@400;600;700;800", "5":"family=Cinzel:wght@600;800&family=Crimson+Text:wght@400;600;700", "8":"family=Bungee&family=Nunito:wght@500;700;800", "7":"family=Cinzel:wght@600;800&family=Nunito:wght@500;700;800", "6":"family=Orbitron:wght@600;800&family=Rajdhani:wght@500;600;700"};
  let f500 = false;   // style 9 also uses the 500 weight of the page's own fonts (page2.html)
  function fonts(v){ if (v === "9" && !f500){ f500 = true; ["Nunito", "Fredoka"].forEach(n => document.fonts.add(new FontFace(n, `url(fonts/${n.toLowerCase()}.woff2)`, {weight:"500", display:"swap"}))); }
    if (!FONTS[v] || document.getElementById("stfonts" + v)) return; const l = document.createElement("link"); l.id = "stfonts" + v; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?" + FONTS[v] + "&display=swap"; document.head.appendChild(l); }
  // style 6: a sunset sun and a moving neon grid floor behind the page
  function synth(on){ let el = document.getElementById("st6bg"); if (on && !el){ el = document.createElement("div"); el.id = "st6bg"; el.innerHTML = '<div class="sun"></div><div class="grid"></div>'; document.body.prepend(el); } else if (!on && el) el.remove(); }
  // the spinning point silhouette in the background: an egg shape of glowing dots, drawn without perspective
  // style 7: the forest picture as a scrolling, seamless tile; Sleepywood pieces (rendered by maplestory.io) dress it up
  const MSIO = "https://maplestory.io/api/GMS/83/map/";
  const PAT = MSIO + "105040310/render/plain", TOWN = MSIO + "105040300/render/plain";
  const PIECES = {vineA:[912,1072,232,184], vineB:[912,1672,232,196], plain:[912,2272,228,120], stone:[1003,772,48,48]};
  let fro = null, fraf = 0;
  function piece(k, x, y, flip){ const [px,py,w,h] = PIECES[k]; return `<i class="p" style="left:${x};top:${y}px;width:${w}px;height:${h}px;background-position:-${px}px -${py}px${flip ? ";transform:scaleX(-1)" : ""}"></i>`; }
  // page height in page px without collapsing the background first (that collapse + rebuild made the whole site flash on every list load)
  function pageH(){ const b = document.body, cs = getComputedStyle(b), zm = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    return Math.ceil(Math.max(b.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0), innerHeight / zm)); }
  // put the pieces in, but keep the ones already there: when the page only grows, just the new pieces are added
  function setPieces(box, html){ const old = box._html || ""; if (html === old) return;
    if (old.startsWith(html)){   // page got shorter: take away only the extra pieces, or they stick out from behind the town at the bottom
      const t = document.createElement("template"); t.innerHTML = html; while (box.children.length > t.content.children.length) box.lastElementChild.remove(); box._html = html; return; }
    if (old && html.startsWith(old)) box.insertAdjacentHTML("beforeend", html.slice(old.length)); else box.innerHTML = html; box._html = html; }
  function forestLayout(el){
    const H = pageH(); if (el._H === H && el._W === innerWidth) return; el._H = H; el._W = innerWidth; el.style.height = H + "px";
    const T = 600, end = H - el.querySelector(".town").offsetHeight - 40, stones = el.offsetWidth < 500 ? 0 : 3; let html = "";   // nothing half behind the town; a narrow screen has no room for the stones
    for (let k = 1; k * T + 110 < end; k++){   // one cluster per tile row, alternating sides, so the page always has a ledge in view
      const y = k * T - 90, left = k % 2 === 1, j = (k * 53) % 7;
      const big = k % 3 === 0 ? "plain" : (k % 2 ? "vineA" : "vineB");
      html += piece(big, left ? `calc(${1 + j}% )` : `calc(${97 - j}% - 232px)`, y, !left);
      for (let s = 0; s < stones; s++) html += piece("stone", left ? `calc(${1 + j}% + ${250 + s * 70}px)` : `calc(${97 - j}% - ${300 + s * 70}px)`, y - 50 - s * 55);
      if (y + 420 < end) html += piece("plain", left ? `calc(${96 - j}% - 228px)` : `calc(${3 + j}%)`, y + 300, left);
    }
    setPieces(el.querySelector(".plats"), html);
  }
  function forest(on){
    let el = document.getElementById("st7bg");
    if (on && !el){
      el = document.createElement("div"); el.id = "st7bg"; el.innerHTML = '<div class="plats"></div><div class="gnd town"></div>';
      el.style.setProperty("--pat", `url("${PAT}")`); el.style.setProperty("--town", `url("${TOWN}")`);
      document.body.prepend(el);
      const re = () => { cancelAnimationFrame(fraf); fraf = requestAnimationFrame(() => forestLayout(el)); };
      fro = new ResizeObserver(re); fro.observe(document.body); re();
    } else if (!on && el){ if (fro) fro.disconnect(); fro = null; el.remove(); }
  }
  // style 8: Kerning City at dusk — Niels's skyline picture at the very bottom, its sky running up the page; the Kerning street (maplestory.io) in front
  let kro = null, kraf = 0;
  const SITE = MSIO + "103010000/render/plain";   // Kerning City Construction Site: floating brick islands
  // the two islands overlap in the picture: the outline (px in the piece) leaves out what belongs to a neighbour
  const KPIECES = {hoof:[3472,0,1068,580,"0 0,100% 0,100% 100%,28px 100%,28px 562px,0 562px"],
    mart:[2880,392,806,820,"0 0,585px 0,585px 150px,620px 184px,620px 190px,100% 190px,100% 700px,600px 700px,600px 100%,0 100%"]};
  function kpiece(k, sc, side, x, y, W){ const [px,py,w,h,cut] = KPIECES[k]; sc = Math.min(sc, W * .92 / w); return `<i class="p" style="${side}:${x}%;top:${y}px;width:${w}px;height:${h}px;transform:scale(${sc});transform-origin:${side} top"><b style="background-position:-${px}px -${py}px;clip-path:polygon(${cut})"></b></i>`; }
  // clouds cut from Niels's sunset sheet (kclouds.webp): [x, y, w, h]
  const KCLOUDS = [[12,12,791,273],[41,352,367,82],[27,463,326,86],[30,595,575,198],[27,830,417,272],[470,977,241,116],[324,1133,498,262],[21,1153,291,160],[20,1435,682,550]];
  let kL = 0;
  function kerningLayout(el){
    if (el._W === innerWidth && Math.abs((el._vh || 0) - innerHeight) < 160) return; el._W = innerWidth; el._vh = innerHeight;   // phone URL bar: no rebuild
    const vh = innerHeight, narrow = innerWidth < 900, KSC = (narrow ? 2700 : 4600) / 5414; kL = Math.max(3800, vh * 4.2); el.style.height = kL + "px";
    let html = "", r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const sc0 = narrow ? .45 : .8;
    for (let i = 0; i < 22; i++){   // clouds: thick at the top, thinning out towards the skyline
      const c = KCLOUDS[(rnd() * KCLOUDS.length) | 0], sc = sc0 * (.6 + rnd() * .6), y = Math.pow(rnd(), 1.5) * kL * .62 - 60;
      html += `<b class="cl" style="left:calc(${(rnd() * 100).toFixed(1)}% - ${(c[2] * sc / 2) | 0}px);top:${y | 0}px;width:${c[2]}px;height:${c[3]}px;background-position:-${c[0]}px -${c[1]}px;transform:scale(${sc.toFixed(2)});opacity:${(.6 + rnd() * .4).toFixed(2)};animation-duration:${(50 + rnd() * 70) | 0}s;animation-delay:-${(rnd() * 50) | 0}s"></b>`;
    }
    for (let k = 0, y = vh * .45; y < kL - el.querySelector(".street").offsetHeight - 720; k++, y += vh * .8 + rnd() * 200){   // floating brick islands, alternating sides
      html += kpiece(k % 2 ? "hoof" : "mart", KSC, k % 2 ? "right" : "left", 1 + rnd() * 2, y | 0, el.offsetWidth);   // whole on the page, same scale as the street at the bottom
    }
    setPieces(el.querySelector(".deco"), html); kerningScroll(el);
  }
  // the scene is one tall picture that slides by as you scroll: top of the page = night sky, end of the page = the skyline
  // progress follows the scroll movement itself, so when the monster list grows below you the picture never snaps back
  let kP = -1, kY = 0;
  function kerningScroll(el){
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight), y = scrollY;
    if (kP < 0) kP = Math.min(1, y / max); else kP = Math.max(0, Math.min(1, kP + (y - kY) / max));
    if (y <= 0) kP = 0; else if (y >= max - 2) kP = 1;
    kY = y; el.style.transform = `translate3d(0,${-(kP * (kL - innerHeight)) | 0}px,0)`;
  }
  let kTick = 0; const kOnScroll = () => { if (kTick) return; kTick = requestAnimationFrame(() => { kTick = 0; const el = document.getElementById("st8bg"); if (el) kerningScroll(el); }); };
  function kerning(on){
    let el = document.getElementById("st8bg");
    if (on && !el){
      el = document.createElement("div"); el.id = "st8bg"; el.innerHTML = '<div class="deco"></div><div class="sky"></div><div class="street"></div>';
      el.style.setProperty("--street", `url("${MSIO}103000000/render/plain")`); el.style.setProperty("--site", `url("${SITE}")`);
      document.body.prepend(el);
      const re = () => { cancelAnimationFrame(kraf); kraf = requestAnimationFrame(() => kerningLayout(el)); };
      addEventListener("resize", re); addEventListener("scroll", kOnScroll, {passive:true});
      kro = new ResizeObserver(kOnScroll); kro.observe(document.body); el._re = re; re();
    } else if (!on && el){ kP = -1; if (kro) kro.disconnect(); kro = null; removeEventListener("resize", el._re); removeEventListener("scroll", kOnScroll); el.remove(); }
  }
  // style 9: Christmas — snow, northern lights, snowy islands from "The Hill of Christmas", "Extra Frosty Snow Zone" at the bottom (all maplestory.io)
  const XSNOW = MSIO + "209080000/render/plain", XHILL = MSIO + "209000001/render/plain";
  let xro = null, xraf = 0;
  // the island is stuck to the side of the page (mirrored on the right): `cut` = the column of the picture at the edge, where only ground or fence stands (225: with the big tree, 905: the last two trees)
  const xhill = (sc, side, cut, y) => { const x = Math.round(cut * sc); return `<i class="isl" style="left:${side === "left" ? -x + "px" : `calc(100% + ${x}px)`};top:${y}px;transform:scale(${side === "left" ? sc : -sc},${sc});transform-origin:left top"></i>`; };
  const xcloud = (sc, side, x, y) => `<i class="xcloud" style="${side}:${x}px;top:${y}px;transform:scale(${sc});transform-origin:${side} top"></i>`;
  function xmasLayout(el){
    const H = pageH(); if (el._H === H && el._W === innerWidth) return; el._H = H; el._W = innerWidth; el.style.height = H + "px";
    const narrow = innerWidth < 900, sc = narrow ? .5 : .75, town = narrow ? 420 : 722; let html = "", r = 11;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let k = 0, y = 460; y < H - town - 620; k++, y += 950 + ((rnd() * 320) | 0)){
      const side = k % 2 ? "right" : "left";
      const s = sc * (1 - rnd() * .2);
      html += k % 3 === 1 ? xhill(Math.min(s, el.offsetWidth * .9 / 983), side, 225, y) : xhill(s, side, 905, y);
      // now and then a small snow ledge above it, stuck to the same side
      if (rnd() < .7) html += xcloud(narrow ? .6 : 1, side, -30 - ((rnd() * 40) | 0), y - 150 - ((rnd() * 120) | 0));
    }
    setPieces(el.querySelector(".deco"), html);
  }
  // northern lights: curtains of vertical rays (green at the bottom edge, purple at the top) that ripple slowly
  function aurora(cv){
    // keep the pixel aspect of the screen so rays are never stretched on tall or narrow windows
    const W = 360; let H = 200, ys = 1;
    let fw = 0; const fit = () => { if (!cv.isConnected && H !== 200) return removeEventListener("resize", fit); if (fw === innerWidth) return; fw = innerWidth; H = Math.max(110, Math.min(560, Math.round(W * innerHeight * .72 / Math.max(1, innerWidth)))); ys = Math.min(1, H / 200); cv.width = W; cv.height = H; };
    fit(); addEventListener("resize", fit);
    const g = cv.getContext("2d");
    const ray = document.createElement("canvas"); ray.width = 1; ray.height = 128;
    const rg = ray.getContext("2d"), gr = rg.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, "rgba(150,60,255,0)"); gr.addColorStop(.35, "rgba(160,80,255,.35)"); gr.addColorStop(.7, "rgba(60,255,150,.7)");
    gr.addColorStop(.9, "rgba(120,255,190,1)"); gr.addColorStop(1, "rgba(60,255,150,0)");
    rg.fillStyle = gr; rg.fillRect(0, 0, 1, 128);
    // a few curtains: base height, amplitude, ray length, brightness, speed
    const cur = [
      {y: 86, a: 34, h: 74, b: .8, s: .07, p: 0},
      {y: 112, a: 26, h: 58, b: .65, s: .05, p: 2.1},
      {y: 62, a: 22, h: 48, b: .4, s: .09, p: 4.3}];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scr = -1e3; addEventListener("scroll", () => { scr = performance.now(); }, {passive:true});
    const frame = now => {
      if (!cv.isConnected) return;
      if (!still) setTimeout(() => requestAnimationFrame(frame), 40);   // 20 times a second; asking for every frame kept the whole page busy
      if (document.hidden || now - scr < 200) return;   // stands still while you scroll: all the drawing power is for the page then
      const t = now / 1000;
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter";
      for (const c of cur){
        for (let x = -10; x < W + 10; x += 1.5){
          const u = x / W, ph = c.p + t * c.s;
          // the curtain line folds and drifts
          const y = ys * (c.y + c.a * Math.sin(u * 4.2 + ph * 2.3) + c.a * .45 * Math.sin(u * 9.7 - ph * 3.1) + 8 * Math.sin(u * 23 + ph * 5));
          // brightness along the curtain: broad bands plus fine rays that slide sideways
          let k = .5 + .5 * Math.sin(u * 6.3 - ph * 4 + c.p);
          k *= .55 + .45 * Math.sin(u * 2.1 + ph * 1.7);
          const fine = .6 + .4 * Math.sin(x * .9 + t * .8 + c.p) * Math.sin(x * .37 - t * .5 + Math.sin(x * .13 + c.p) * 3);
          const al = Math.max(0, k * fine * c.b);
          if (al < .02) continue;
          const h = ys * c.h * (.7 + .5 * k);
          g.globalAlpha = Math.min(1, al);
          g.drawImage(ray, x, y - h, 1.6, h + 4);
          if (x % 6 < 1.5){ g.globalAlpha = Math.min(1, al * .35); g.drawImage(ray, x - 4, y - h * 1.15, 9, h * 1.15 + 4); }
        }
      }
      g.globalAlpha = 1;
    };
    requestAnimationFrame(frame);
  }
  function xmas(on){
    let el = document.getElementById("st9bg");
    if (on && !el){
      el = document.createElement("div"); el.id = "st9bg"; el.innerHTML = '<div class="stars"></div><div class="deco"></div><div class="far"></div><div class="gnd town2"></div><div class="gnd town"></div>';
      el.style.setProperty("--snowzone", `url("${XSNOW}")`); el.style.setProperty("--hill", `url("${XHILL}")`);
      // back to front: northern lights (fixed), the islands and town (scroll with the page), falling snow (fixed)
      const au = document.createElement("canvas"); au.id = "st9aurora"; aurora(au);
      const sn = document.createElement("div"); sn.id = "st9snow"; sn.innerHTML = "<i></i><i></i><i></i>";
      document.body.prepend(sn); document.body.prepend(el); document.body.prepend(au);
      const re = () => { cancelAnimationFrame(xraf); xraf = requestAnimationFrame(() => xmasLayout(el)); };
      xro = new ResizeObserver(re); xro.observe(document.body); re();
    } else if (!on && el){ if (xro) xro.disconnect(); xro = null; el.remove(); ["st9snow", "st9aurora"].forEach(i => { const n = document.getElementById(i); if (n) n.remove(); }); }
  }
  function startCloud(){
    if (cv) return; cv = document.createElement("canvas"); cv.className = "st2cloud"; document.body.prepend(cv);
    const ctx = cv.getContext("2d"), N = 4200, pts = [], pal = ["#ffe04a", "#ffe04a", "#fff6b0", "#ffd12a", "#3ef2ff", "#ff4fd8"];
    for (let i = 0; i < N; i++){   // egg-shaped surface + a leaf ring around it
      if (i < N * .78){ const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), sy = u < 0 ? 1.15 : .95;
        pts.push([r * Math.cos(t), u * sy, r * Math.sin(t), pal[(Math.random() * 4) | 0], Math.random()]); }
      else { const t = Math.random() * Math.PI * 2, rr = 1.55 + (Math.random() - .5) * .16; pts.push([rr * Math.cos(t), (Math.random() - .5) * .06 + .1, rr * Math.sin(t), pal[2 + ((Math.random() * 3) | 0)], Math.random()]); }
    }
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    let a = 0, W = 0, H = 0, dpr = 1;
    let sw = 0, sh = 0; const size = () => { if (sw === innerWidth && Math.abs(sh - innerHeight) < 160) return; sw = innerWidth; sh = innerHeight; dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; };   // the phone URL bar coming and going does not clear the canvas
    size(); addEventListener("resize", size);
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const s = Math.min(W, H) * .28, cx = W * .78, cy = H * .58, ca = Math.cos(a), sa = Math.sin(a), tilt = .35, ct = Math.cos(tilt), st = Math.sin(tilt);
      ctx.globalCompositeOperation = "lighter";
      for (const p of pts){
        const x = p[0] * ca - p[2] * sa, z = p[0] * sa + p[2] * ca, y = p[1] * ct - z * st;
        const sp = .55 + .45 * Math.sin(a * 6 + p[4] * 40);   // sparkle
        ctx.globalAlpha = .18 + .32 * sp; ctx.fillStyle = p[3];
        ctx.fillRect(cx + x * s, cy + y * s, 1.5 * dpr, 1.5 * dpr);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      a += .004; if (!reduce) raf = requestAnimationFrame(draw);
      if (document.body.classList.contains("mdrawer")) { cancelAnimationFrame(raf); raf = 0; const wake = () => { if (!document.body.classList.contains("mdrawer")) { if (cv && !raf) raf = requestAnimationFrame(draw); } else setTimeout(wake, 300); }; setTimeout(wake, 300); }
    };
    draw();
  }
  function stopCloud(){ cancelAnimationFrame(raf); if (cv){ cv.remove(); cv = null; } }
  function apply(v){
    cur = v; try { localStorage.setItem(KEY, v); } catch(e){}
    requestAnimationFrame(() => { const bg = getComputedStyle(document.body).getPropertyValue("--bg").trim(); document.documentElement.style.backgroundColor = bg || ""; }); document.body.classList.toggle("st2", v === "2"); document.body.classList.toggle("st3", v === "3"); document.body.classList.toggle("st4", v === "4"); document.body.classList.toggle("st5", v === "5"); document.body.classList.toggle("st6", v === "6"); document.body.classList.toggle("st7", v === "7"); document.body.classList.toggle("st8", v === "8"); document.body.classList.toggle("st9", v === "9"); document.body.classList.toggle("st10", v === "10"); document.body.classList.toggle("st11", v === "11");
    box.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.st === v));
    fonts(v);
    // light version (no hardware acceleration): skip every animated / layered background
    const L = document.documentElement.classList.contains("lite");
    if (v === "2" && !L) startCloud(); else stopCloud(); synth(v === "6" && !L); forest(v === "7" && !L); kerning(v === "8" && !L); xmas(v === "9" && !L);
  }
  // while scrolling, freeze the synthwave grid so the page itself gets every frame
  let scrT = 0; addEventListener("scroll", () => { if (!document.body.classList.contains("st6")) return; document.body.classList.add("scrolling"); clearTimeout(scrT); scrT = setTimeout(() => document.body.classList.remove("scrolling"), 160); }, {passive:true});
  box.addEventListener("click", ev => { if (ev.target.tagName === "SPAN") box.classList.toggle("open"); });
  // fold it away to a thin edge for a calmer page; tap the edge to bring it back (remembered)
  const mini = (on, keep = true) => { box.classList.toggle("mini", on); const m = box.querySelector(".stmin"); m.textContent = on ? "›" : "‹"; m.title = on ? "Show the style picker" : "Hide the style picker"; if (keep) try { localStorage.setItem("msacc-stylemin", on ? "1" : "0"); } catch(e){} };
  { let open = false; try { open = localStorage.getItem("msacc-stylemin") === "0"; } catch(e){} if (!open) mini(true);
    const thin = matchMedia("(min-width:701px) and (max-width:1199px)"), fold = () => { if (thin.matches) mini(true, false); }; thin.addEventListener("change", fold); fold(); }   // folded by default; stays open only for people who opened it themselves
  box.addEventListener("click", ev => { if (ev.target.closest(".stmin")){ ev.stopPropagation(); mini(!box.classList.contains("mini")); box.classList.remove("open"); } else if (box.classList.contains("mini")){ mini(false); } }, true);
  // phones: press and hold the tab, then drag it up or down along the edge (the spot is remembered)
  { const KY = "msacc-styley", put = y => { const m = innerHeight - box.offsetHeight - 8; y = Math.max(8, Math.min(m, y)); box.style.setProperty("top", y + "px", "important"); box.style.setProperty("bottom", "auto", "important"); return y; };
    try { const y = +localStorage.getItem(KY); if (y && matchMedia("(max-width:700px)").matches) requestAnimationFrame(() => put(y)); } catch(e){}
    let hold = null, drag = false, dy = 0, moved = false;
    box.addEventListener("touchstart", ev => { const t = ev.touches[0]; moved = false; clearTimeout(hold);
      hold = setTimeout(() => { drag = true; dy = t.clientY - box.getBoundingClientRect().top; box.classList.add("dragging"); try { navigator.vibrate && navigator.vibrate(15); } catch(e){} }, 420); }, {passive:true});
    box.addEventListener("touchmove", ev => { if (!drag){ clearTimeout(hold); return; } ev.preventDefault(); moved = true; put(ev.touches[0].clientY - dy); }, {passive:false});
    const end = () => { clearTimeout(hold); if (drag){ drag = false; box.classList.remove("dragging"); try { localStorage.setItem(KY, String(Math.round(box.getBoundingClientRect().top))); } catch(e){} } };
    box.addEventListener("touchend", end); box.addEventListener("touchcancel", end);
    document.addEventListener("click", ev => { if (moved && box.contains(ev.target)){ moved = false; ev.stopImmediatePropagation(); ev.preventDefault(); } }, true); }
  box.addEventListener("click", ev => { const b = ev.target.closest("[data-st]"); if (b) apply(b.dataset.st); });
  apply(cur);
})();
