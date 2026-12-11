/* ================= ASSASSIN: "Switch to DEX laddering" =================
   Offered to Assassins and Warriors on the Standard build (DEX put in for gear), detected or picked.
   Laddering = reset the DEX AP into LUK (base DEX back to 4) and get every DEX requirement from gear instead.
   That only works if you put the gear on in the right order: each piece must fit with the DEX you have at that
   moment, and its own DEX then lets you put on the next one. When the gear you own isn't enough, the plan adds
   guaranteed (100%) DEX scrolls on capes / earrings / overalls, or a cheap DEX-scrollable piece for an empty slot. */
const LADDER_BASE_DEX = 4;
const ladderMain = () => (BUILDS[buildGroup()] || {}).main || "luk";   // where the DEX AP goes: LUK (Assassin) or STR (Warrior)
const LM_L = () => ladderMain().toUpperCase();   // what an AP Reset Scroll puts DEX back to
const AP_RESET = {name:"AP Reset Scroll", nx:7000, url:"https://meowdb.com/msclassic/item-db/1533"};
function apChip(){   // usual Free Market price (Cozy Markets) when known, otherwise its Cash Shop price
  const p = priceOf(AP_RESET.name);
  if (p) return `<a class="pzchip" href="https://cozy.markets/items/${p[3]}${cozyWorld() !== "windia" ? "?world=" + cozyWorld() : ""}" target="_blank" rel="noopener" data-tip="${esc(`Usually sells for ~${p[0].toLocaleString()} mesos on ${worldName()}`)}">💰 ~${fmtMz(p[0])}</a>`;
  return `<span class="pzchip" data-tip="${esc(`No Free Market price yet — ${AP_RESET.nx.toLocaleString()} NX in the Cash Shop`)}">💰 ${AP_RESET.nx.toLocaleString()} NX</span>`;
}
const LADDER_SCROLL_SLOTS = {cape:"Cape", earrings:"Earring", overall:"Overall"};

function ladderAllowed(){
  const gk = buildGroup(); if ((gk !== "assassin" && gk !== "warrior") || !(S.charImported || S.charTemplate)) return false;   // the builds that put DEX in for gear
  const cur = (S.builds && S.builds[gk]) || detectBuild();
  return detectBuild() === "std" || cur === "std" || cur === "ladder" || !!(S.ladder && S.ladder.step);
}
const ladderItem = name => ITEMS.find(i => i.name === name) || null;
const dexScroll = target => SCROLLS.find(s => s.target === target && s.stat === "DEX" && s.rate === 100) || null;

/* the full plan: what to buy, the order to put everything on, and the stats afterwards */
function ladderPlan(){
  // once the AP reset is done (step 4+), keep the numbers from before the reset so the plan still reads the same
  const fz = S.ladder && S.ladder.step >= 4 && S.ladder.fz;
  const b = fz ? fz.b : baseStats(), moved = Math.max(0, b.dex - LADDER_BASE_DEX);
  const M = ladderMain(), after = {str:b.str, dex:LADDER_BASE_DEX, int:b.int, luk:b.luk}; after[M] += moved;
  const pieces = SLOTS.map(([k]) => k).filter(k => S.gear[k] && S.gear[k].name && (!ladderItem(S.gear[k].name) || usable(ladderItem(S.gear[k].name), S.char.cls))).map(k => {   // gear your class can't wear is left out
    const g = S.gear[k], it = ladderItem(g.name);
    return {slot:k, name:g.name, own:true, dex:(g.st && g.st.dex) || 0, luk:(g.st && g.st.luk) || 0, str:(g.st && g.st.str) || 0, req:it ? it.req : [0,0,0,0], lv:it ? it.lv : 0, free:Math.max(0, g.slots || 0), n0:Math.max(0, g.slots || 0), add:0, buy:false};
  });
  // put on what fits with the DEX you have now, the piece with the most DEX first
  const climb = list => {
    let dex = after.dex, luk = after.luk, str = after.str; const order = [], rest = list.slice();   // the main stat only goes up, so LUK / STR requirements stay met
    for (;;){
      const fit = rest.filter(p => p.req[1] <= dex && p.req[3] <= luk && p.req[0] <= str);
      if (!fit.length) break;
      fit.sort((a, c) => (c.dex + c.add) - (a.dex + a.add) || a.req[1] - c.req[1]);
      const p = fit[0]; order.push({p, before:dex}); dex += p.dex + p.add; luk += p.luk; str += p.str || 0; rest.splice(rest.indexOf(p), 1);
    }
    return {order, rest, dex};
  };
  let r = climb(pieces), guard = 0, impossible = null;
  while (r.rest.length && guard++ < 60){
    // stuck: one more DEX on a piece that is already on (or fits) gets you closer to the next one
    const next = r.rest.slice().sort((a, c) => a.req[1] - c.req[1])[0], short = next.req[1] - r.dex;
    if (short <= 0){ impossible = `${next.name} needs something other than DEX.`; break; }
    const on = new Set(r.order.map(o => o.p));
    const host = pieces.filter(p => on.has(p) && LADDER_SCROLL_SLOTS[p.slot] && p.free > 0 && dexScroll(LADDER_SCROLL_SLOTS[p.slot]))
      .sort((a, c) => c.free - a.free)[0];
    if (host){ const n = Math.min(host.free, short); host.free -= n; host.add += n; r = climb(pieces); continue; }
    // 100% scrolls ran out: a pre-scrolled piece from the Free Market with +2 DEX per slot (60% scrolls) on the same item
    // (and if that's still short: a rarer one with +3 DEX per slot, 10% scrolls)
    const slotsOf = p => p.n0 || 0;
    const pre = pieces.filter(p => on.has(p) && LADDER_SCROLL_SLOTS[p.slot] && slotsOf(p) > 0 && p.add < slotsOf(p) * 3)
      .sort((a, c) => (a.add / slotsOf(a)) - (c.add / slotsOf(c)) || slotsOf(c) - slotsOf(a))[0];
    if (pre){ const tier = pre.add < slotsOf(pre) * 2 ? 2 : 3, cap = slotsOf(pre) * tier, extra = Math.min(Math.max(0, cap - pre.add), short);
      pre.free = 0; pre.pre = tier; pre.add += extra; r = climb(pieces); continue; }
    // no slot left to scroll: add a cheap piece for an empty slot that has DEX scrolls and needs no DEX
    const empty = Object.keys(LADDER_SCROLL_SLOTS).find(k => !pieces.some(p => p.slot === k) && !(k === "overall" && pieces.some(p => p.slot === "top" || p.slot === "bottom")));
    if (!empty){
      const hint = ITEMS.filter(i => usable(i, S.char.cls) && i.lv <= S.level && (i.st.dex || 0) >= 2 && i.req[1] <= r.dex && i.sub < 9 && !pieces.some(p => p.name === i.name))
        .sort((a, c) => (c.st.dex || 0) - (a.st.dex || 0)).slice(0, 3).map(i => `${i.name} (+${i.st.dex} DEX)`);
      const top = Math.max(...pieces.map(p => p.req[1])); impossible = `Laddering doesn't work with this gear yet: ${next.name} needs DEX ${next.req[1]} and the ladder only reaches ${r.dex} (your highest piece needs ${top}). Capes, earrings and overalls are the only pieces with DEX scrolls, and they can't add the ${short} DEX that's missing.`; impossible +=(hint.length ? ' Gear with DEX that would help: ' + hint.join(', ') + '.' : ''); break; }
    const cand = ITEMS.filter(i => SUB_TO_SLOT(i.sub) === empty && usable(i, S.char.cls) && i.lv <= S.level && !i.req[1] && i.slots > 0)
      .map(i => ({i, p:priceOf(i.name)})).sort((a, c) => (c.i.slots - a.i.slots) || ((a.p ? a.p[0] : 9e12) - (c.p ? c.p[0] : 9e12)))[0];
    if (!cand){ impossible = `No ${empty} without a DEX requirement found to carry DEX scrolls.`; break; }
    const it = cand.i;
    pieces.push({slot:empty, name:it.name, own:false, buy:true, dex:it.st.dex || 0, luk:it.st.luk || 0, str:it.st.str || 0, req:it.req, lv:it.lv, free:it.slots, n0:it.slots, add:0});
    r = climb(pieces);
  }
  if (!impossible && r.rest.length) impossible = "The plan couldn't fit every piece.";
  const gearDex = pieces.reduce((t, p) => t + p.dex + p.add, 0), gearLuk = pieces.reduce((t, p) => t + p.luk, 0);
  const total = {dex: after.dex + gearDex, luk: after.luk + gearLuk, str: after.str + pieces.reduce((t, p) => t + (p.str || 0), 0)};
  // shopping list with Cozy Markets prices
  const shop = [];
  pieces.forEach(p => {
    if (p.buy) shop.push({what:p.name, kind:"item", n:1, price:priceOf(p.name), slot:p.slot});
    if (p.pre){ shop.push({what:`${p.name} with +${p.dex + p.add} DEX`, kind:"custom", n:1, price:null, base:p.name, on:p.name}); return; }
    if (p.add){ const sc = dexScroll(LADDER_SCROLL_SLOTS[p.slot]); shop.push({what:`${SC_T[sc.target] || sc.target} DEX Scroll: ${sc.grade}`, kind:"scroll", n:p.add, price:scrollPrice(sc), on:p.name, rate:sc.rate}); }
  });
  const mesos = shop.reduce((t, x) => t + (x.price ? x.price[0] * x.n : 0), 0), missing = shop.filter(x => !x.price).length;
  return {b, after, moved, pieces, order:r.order, total, shop, mesos, missing, impossible};
}

/* damage before / after against the monster you picked */
function ladderResult(P){
  try {
    if (S.ladder && S.ladder.step >= 5 && S.ladder.before){   // done: compare your stats from before the reset with now
      const mob = BYID.get(S.selectedId) || EVAL[0], v = valueWith({}, gearModel(), mob), B = S.ladder.before;
      return {mob, base:{avgHit:B.avgHit, hitP:B.hitP, perCast:B.perCast}, v, pct: B.perCast > 0 ? v.perCast / B.perCast - 1 : 0, was:B};
    }
    const mob = BYID.get(S.selectedId) || EVAL[0], model = gearModel(), base = valueWith({}, model, mob);
    const d = {dex: P.total.dex - (S.char.dex || 0), luk: P.total.luk - (S.char.luk || 0), str: P.total.str - (S.char.str || 0)};
    const v = valueWith(d, model, mob);
    return {mob, base, v, pct: base.perCast > 0 ? v.perCast / base.perCast - 1 : 0};
  } catch(e){ return null; }
}

const LADDER_STEPS = ["Buy an AP Reset Scroll", "Buy the gear & scrolls", "Reset your AP", "Put your gear on in order", "Check the result"];
function ladderCard(seg){
  const P = ladderPlan(), L = S.ladder = S.ladder || {step:1, tab:"steps"}, step = L.step || 1, R = ladderResult(P);
  const cozy = x => x.price ? `https://cozy.markets/items/${x.price[3]}${cozyWorld() !== "windia" ? "?world=" + cozyWorld() : ""}` : null;
  const priceCell = x => x.price ? `<a class="pzchip" href="${cozy(x)}" target="_blank" rel="noopener" data-tip="${esc(x.n > 1 ? `${x.n} × ~${x.price[0].toLocaleString()} mesos` : `~${x.price[0].toLocaleString()} mesos`)}">💰 ~${fmtMz(x.price[0] * x.n)}</a>` : `<span class="dim">no usual price</span>`;
  const ico = name => iconImg(itemIconId(name), "") || "";
  const customCell = p => { const id = (priceOf(p.name) || [])[3], url = id ? `https://cozy.markets/items/${id}${cozyWorld() !== "windia" ? "?world=" + cozyWorld() : ""}` : "https://cozy.markets";
    return `<a class="pzchip" href="${url}" target="_blank" rel="noopener" data-tip="${esc(`Custom stats: look for a ${p.name} with <b>+${p.dex + p.add} DEX</b> or more on Cozy Markets — fill in the stats there yourself.`)}">💰 Click</a>`; };
  // tab: equip order + prices
  const rows = P.order.map((o, i) => { const p = o.p, sc = p.add ? dexScroll(LADDER_SCROLL_SLOTS[p.slot]) : null, buyRow = P.shop.find(x => x.kind === "item" && x.what === p.name), scRow = P.shop.find(x => x.kind === "scroll" && x.on === p.name), cuRow = P.shop.find(x => x.kind === "custom" && x.on === p.name);
    return `<tr><td class="lo-n">${i + 1}</td><td><span class="lo-it">${ico(p.name)}<span><b>${esc(p.name)}</b><small>${esc((SLOTS.find(s => s[0] === p.slot) || [0, p.slot])[1])}${p.buy ? ' · <em class="lo-buy">buy</em>' : ' · you have it'}</small></span></span></td>
      <td class="num">${p.req[1] || '—'}</td><td class="num ${o.before >= p.req[1] ? 'ok' : 'bad'}">${o.before}</td><td class="num ok">${p.dex + p.add ? '+' + (p.dex + p.add) : '—'}</td><td class="num">${o.before + p.dex + p.add}</td>
      <td>${p.pre ? `<b>pre-scrolled</b> with +${p.dex + p.add} DEX <small>${p.pre === 3 ? '10% scrolls · rare' : '60% scrolls'}</small>` : sc ? `${p.add} × ${esc(SC_T[sc.target] || sc.target)} DEX 100%` : '—'}</td>
      <td>${[buyRow ? priceCell(buyRow) : '', scRow ? priceCell(scRow) : '', cuRow ? customCell(p) : ''].filter(Boolean).join('<br>') || (p.buy ? '' : '<span class="dim">owned</span>')}</td></tr>`; }).join("");
  const custom = P.pieces.filter(p => p.add && !p.pre).map(p => { const id = (priceOf(p.name) || [])[3];
    return `<li>Or buy a <b>${esc(p.name)}</b> that already has <b>+${p.dex + p.add} DEX</b>${id ? ` — <a href="https://cozy.markets/items/${id}${cozyWorld() !== "windia" ? "?world=" + cozyWorld() : ""}" target="_blank" rel="noopener">see its listings on Cozy Markets ↗</a> and pick one with DEX ${p.dex + p.add}+` : ''}.</li>`; }).join("");
  const orderTab = `<table class="lotab"><thead><tr><th>#</th><th>Put on</th><th>Needs DEX</th><th>Your DEX</th><th>Gives</th><th>DEX after</th><th>Scroll it first</th><th>Price (${worldName()})</th></tr></thead><tbody>
      <tr class="lo-reset"><td class="lo-n">0</td><td><span class="lo-it"><span class="lo-ap">AP</span><span><b>${AP_RESET.name}</b><small>Cash Shop · use it before you put anything on</small></span></span></td><td class="num">—</td><td class="num">${P.b.dex}</td><td class="num bad">→ ${LADDER_BASE_DEX}</td><td class="num">${LADDER_BASE_DEX}</td><td>${P.moved} AP → ${LM_L()}</td><td>${apChip()}</td></tr>
      ${rows}</tbody></table>
    <div class="lo-sum">Total on the Free Market: <b>~${fmtMz(P.mesos)} mesos</b>${P.missing ? ` <span class="dim">(+${P.missing} without a usual price)</span>` : ''} + ${AP_RESET.nx.toLocaleString()} NX. ${P.pieces.some(p => p.pre) ? 'Pieces marked <b>pre-scrolled</b> need more DEX than 100% scrolls can give: buy one with at least that much DEX from another player (custom stats, so no usual price — check the listings).' : 'Scrolls are the guaranteed 100% ones, so the DEX is certain.'}</div>
    ${custom ? `<ul class="lo-custom">${custom}</ul>` : ''}`;
  // tab: result
  const st = (l, a, c, good) => `<div class="kst ${good ? 'ok' : ''}"><span>${l}</span><b>${a}<i>→</i>${c}</b></div>`;
  const resultTab = `<div class="kgrid hk lo-res">${st("Base DEX", P.b.dex, LADDER_BASE_DEX)}${st("Base " + LM_L(), P.b[ladderMain()], P.after[ladderMain()], true)}${st("Total DEX", R && R.was ? R.was.dex : S.char.dex || 0, R && R.was ? S.char.dex || 0 : P.total.dex)}${st("Total " + LM_L(), R && R.was ? R.was[ladderMain()] : S.char[ladderMain()] || 0, R && R.was ? S.char[ladderMain()] || 0 : P.total[ladderMain()], true)}
      ${R ? `${st("Damage / hit", fmt(Math.round(R.base.avgHit || 0)), fmt(Math.round(R.v.avgHit || 0)), true)}${st("Hit rate", (R.base.hitP * 100).toFixed(0) + "%", (R.v.hitP * 100).toFixed(0) + "%", R.v.hitP >= R.base.hitP)}` : ''}</div>
    ${R ? `<div class="note">Against <b>${esc(R.mob.name)}</b>: <b class="${R.pct >= 0 ? 'ok' : 'bad'}">${R.pct >= 0 ? '+' : '−'}${Math.abs(R.pct * 100).toFixed(1)}% damage</b> per cast with the same gear, because ${P.moved} AP moves from DEX to ${LM_L()} (your main stat counts several times more than DEX in the damage formula).</div>` : ''}`;
  // tab: 5 steps, each one unlocks the next
  const shopList = P.shop.map(x => `<li>${ico(x.base || x.what.replace(/ Scroll:.*/, ''))}${x.n > 1 ? x.n + ' × ' : ''}<b>${esc(x.what)}</b>${x.on ? ` <span class="dim">for your ${esc(x.on)}</span>` : ''} — ${x.price ? `~${fmtMz(x.price[0] * x.n)}` : x.kind === "custom" ? '<span class="dim">custom stats: check the listings on Cozy Markets</span>' : '<span class="dim">no usual price</span>'}</li>`).join("") || '<li>Nothing — the gear you wear already ladders up by itself.</li>';
  const body = [
    `<div class="lo-buyline"><span class="lo-ap">AP</span><div><b>${AP_RESET.name}</b><small>Resets all your AP so you can put it back</small></div>${apChip()}</div>`,
    `<ul class="lo-shop">${shopList}</ul><div class="note">Take an item off before you scroll it. Total ~${fmtMz(P.mesos)} mesos.</div>`,
    `<div class="note">Take <b>all</b> your gear off first. Use the AP Reset Scroll: put DEX back to <b>${LADDER_BASE_DEX}</b> and the <b>${P.moved} AP</b> you get back into <b>${LM_L()}</b> (base ${LM_L()} ${P.b[ladderMain()]} → <b>${P.after[ladderMain()]}</b>). Then update your stat window.</div>`,
    `<ol class="lo-ol">${P.order.map(o => `<li>${ico(o.p.name)}<b>${esc(o.p.name)}</b> <span class="dim">needs DEX ${o.p.req[1] || 0} · you have ${o.before}</span></li>`).join("")}</ol><div class="note">Then update your stat window: it should show DEX <b>${P.total.dex}</b>.</div>`,
    resultTab
  ];
  const btn = i => i === 0 ? `<button class="btn small primary" data-ladderdone="1">✓ I have it</button>`
    : i === 1 ? `<button class="btn small primary" data-ladderdone="2">✓ Bought & scrolled</button>`
    : i === 2 || i === 3 ? `<button class="btn small primary" data-update="stat" data-ladderstat="${i + 1}">📷 Update stat window</button>`
    : `<button class="btn small" data-ladderrestart="1">↺ Start over</button>`;
  // you can open any step (click its title, or Previous / Next); ✓ marks what you've done, the action button moves you on
  const view = Math.min(5, Math.max(1, L.view || step));
  const nav = n => `<span class="lo-nav">${n > 1 ? `<button class="btn small" data-ladderview="${n - 1}">← Previous</button>` : ''}${n < 5 ? `<button class="btn small" data-ladderview="${n + 1}">Next →</button>` : ''}</span>`;
  const steps = LADDER_STEPS.map((t, i) => { const n = i + 1, state = n < step ? 'done' : n === step ? 'now' : 'todo', open = n === view;
    return `<div class="lo-step ${state} ${open ? 'open' : ''}"><div class="lo-sh" data-ladderview="${n}" role="button" tabindex="0"><span class="lo-num">${state === 'done' ? '✓' : n}</span><b>${t}</b>${state === 'now' && !open ? '<span class="lo-lock">← you are here</span>' : ''}<span class="lo-car">${open ? '▴' : '▾'}</span></div>${open ? `<div class="lo-sb">${body[i]}<div class="lo-act">${btn(i)}${nav(n)}</div></div>` : ''}</div>`; }).join("");
  const tab = L.tab || "steps", tabs = [["steps","Step plan"],["order","Equip order & prices"],["result","Result"]];
  return `<div class="buildcard ladder"><div class="bhead"><b>🧭 ${buildGroup() === "warrior" ? "Warrior" : "Thief · Assassin / claw"} build</b>${seg}</div>
    <div class="note"><b>Switch to DEX laddering:</b> reset the ${P.moved} AP in DEX into ${LM_L()} and get the DEX for your ${buildGroup() === "warrior" ? "weapon" : "claw"} and gear from the gear itself, put on in the right order.</div>
    ${P.impossible ? `<div class="lo-warn">⚠ ${esc(P.impossible)}</div>` : ''}
    <div class="seg lo-tabs">${tabs.map(([k, l]) => `<button data-laddertab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join("")}</div>
    <div class="lo-body">${tab === "order" ? orderTab : tab === "result" ? resultTab : `<div class="lo-steps">${steps}</div>`}</div></div>`;
}
/* step buttons; steps 3 and 4 unlock after a new stat window that matches the plan */
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-laddertab]"); if (t){ S.ladder = S.ladder || {step:1}; S.ladder.tab = t.dataset.laddertab; save(); renderAll(); return; }
  const v = ev.target.closest("[data-ladderview]"); if (v){ S.ladder = S.ladder || {step:1}; S.ladder.view = +v.dataset.ladderview; save(); renderAll(); return; }
  const d = ev.target.closest("[data-ladderdone]"); if (d){ S.ladder.step = Math.max(S.ladder.step || 1, +d.dataset.ladderdone + 1); S.ladder.view = +d.dataset.ladderdone + 1; save(); renderAll(); return; }
  const s = ev.target.closest("[data-ladderstat]"); if (s){ const P = ladderPlan();
    if (+s.dataset.ladderstat === 3){ const R = ladderResult(P); S.ladder.before = {dex:S.char.dex || 0, luk:S.char.luk || 0, str:S.char.str || 0, avgHit:R ? R.base.avgHit : 0, hitP:R ? R.base.hitP : 1, perCast:R ? R.base.perCast : 0}; }
    S.ladder.waitStat = {step:+s.dataset.ladderstat, t:(S.statRef && S.statRef.t) || 0, plan:P}; save(); return; }
  if (ev.target.closest("[data-ladderrestart]")){ S.ladder = {step:1, tab:"steps"}; save(); renderAll(); }
});
function ladderCheck(){   // called on every render: did a new stat window arrive for the step we wait on?
  const w = S.ladder && S.ladder.waitStat; if (!w || !S.statRef || S.statRef.t <= w.t) return;
  const P = w.plan, dex = S.char.dex || 0, M = ladderMain(), luk = S.char[M] || 0;
  const ok = w.step === 3 ? (dex <= LADDER_BASE_DEX + 2 || luk >= P.after[M] - 2) : dex >= P.total.dex - 1;
  delete S.ladder.waitStat;
  if (ok){ if (w.step === 3) S.ladder.fz = {b:w.plan.b}; S.ladder.step = Math.max(S.ladder.step || 1, w.step + 1); S.ladder.view = w.step + 1; try { toast(w.step === 3 ? "✓ AP reset found — now put your gear on in order" : "✓ All gear on — see your result"); } catch(e){} }
  else { try { toast(w.step === 3 ? `Your stat window doesn't show the reset yet (DEX ${dex}, ${M.toUpperCase()} ${luk}).` : `DEX is ${dex}, the plan ends at ${P.total.dex}: something isn't on yet.`); } catch(e){} }
  save();
}
