// Damage Check scan-debug relay (Cloudflare Worker).
// The test site and damagecheck.it POST {data, photos:[base64 JPEG/PNG]} here after every scan. The Worker saves only the picture(s), as one commit in a
// private GitHub repo: reports/<YYYY-MM-DD>_<HH-MM-SS>_<character name>/photo-1.png + scan.txt (what was read; Dutch time; item feedback gets _<slot> at the end,
// the tooltips of scanned equipment, in one picture, _equip).
// No scheduled task is started. Keys live only in the Worker's secrets, never in the page or a repo:
//   GH_TOKEN    fine-grained GitHub token: only the debug repo, "Contents: read and write"
//   REPO        e.g. nilse1337/damagecheck-debug           (plain variable)
//   DB          D1 binding to damagecheck-users (the login database): each report is also listed there, with the
//               Discord user the browser said sent it and the character name, so the admin page can show every stat window
//               scan under the right account and character (with a small picture of the window)
//   TG_TOKEN    optional: the token of Niels's own Telegram bot (from @BotFather)                (secret)
//   TG_CHAT     optional: his Telegram chat id (a number, e.g. from @userinfobot)                (secret)
//               With both set, every feedback comment (item feedback note, contact form) is sent to that one Telegram chat.
//               POST /note takes the comment alone (the live site's feedback goes by mail and only pings this for the message).
//               A comment is only shown to Niels as text: never followed, never acted on.
const TEST_ORIGINS = [/^https:\/\/nilse1337\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const LIVE = /^https:\/\/((www\.)?damagecheck|party-finder)\.it$/;
// both sites may send scans; item feedback with photos only comes from the test site
const ORIGINS = [...TEST_ORIGINS, LIVE];
const MAX_BODY = 8e6, MAX_PHOTOS = 8, MAX_PHOTO = 2.5e6;

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get("Origin") || "", isNote = new URL(req.url).pathname === "/note";
    const allowed = ORIGINS.some(r => r.test(origin));
    const cors = {"Access-Control-Allow-Origin": allowed ? origin : "https://nilse1337.github.io", "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin"};
    const out = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {...cors, "Content-Type": "application/json"}});
    if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: cors});
    if (req.method !== "POST" || !allowed) return out({ok: false, error: "not allowed"}, 403);
    if (isNote) return out(await noteOnly(req, env, origin));
    if (+(req.headers.get("Content-Length") || 0) > MAX_BODY) return out({ok: false, error: "too big"}, 413);
    let body; try { const t = await req.text(); if (t.length > MAX_BODY) return out({ok: false, error: "too big"}, 413); body = JSON.parse(t); } catch (e) { return out({ok: false, error: "bad json"}, 400); }
    const data = body && body.data, photos = Array.isArray(body && body.photos) ? body.photos : [];
    if (!data || typeof data !== "object" || Array.isArray(data)) return out({ok: false, error: "no data"}, 400);
    if (photos.length > MAX_PHOTOS) return out({ok: false, error: "too many photos"}, 400);
    // only JPEGs or PNGs, as base64 (a JPEG starts with FF D8 FF = "/9j/", a PNG with 89 50 4E 47 = "iVBOR"); PC scans send the
    // stat window cut-out as a full-size PNG, so no JPEG blur hides what the reader saw
    if (photos.some(p => typeof p !== "string" || p.length > MAX_PHOTO || !(p.startsWith("/9j/") || p.startsWith("iVBOR")) || !/^[A-Za-z0-9+/]+=*$/.test(p))) return out({ok: false, error: "bad photo"}, 400);
    // cells (the read cut-outs) that an older page still sends are ignored
    // the EQUIP window's item pictures (an older page sends them by themselves) are no longer kept: only scans
    if (data.source === "equip-learn") return out({ok: true, id: null, task: "off"});
    const equip = data.source === "equip-scan";
    const site = LIVE.test(origin) ? "live" : "test";
    if (site === "live" && data.source === "item-feedback") return out({ok: false, error: "not allowed"}, 403);
    if (data.source !== "item-feedback" && await isOff(env, "scans")) return out({ok: true, id: null, task: "off"});
    if (!env.GH_TOKEN || !env.REPO) return out({ok: false, error: "relay not set up"}, 500);

    // one folder per scan: reports/<date>_<time>_<character name>/ (Dutch time) with only the picture(s) of the scan in it
    const when = new Date().toISOString(), item = data.source === "item-feedback";
    const slot = String(data.item && data.item.slot || "item").replace(/[^a-z]/gi, "").slice(0, 12) || "item";
    const name = String(data.form && data.form.name || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20) || "unknown";
    const nl = new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false}).format(new Date(when));   // "2026-12-18 17:44:05"
    // debug photo series from the test site (several reports in a row): "_debug1", "_debug2" so they never share a folder
    const dbgTag = data.debugMode && site === "test" ? "_debug" + (parseInt(String(data.part || "1"), 10) || 1) : "";
    const id = `${nl.replace(" ", "_").replace(/:/g, "-")}_${name}${item ? "_" + slot : equip ? "_equip" : ""}${dbgTag}`, dir = `reports/${id}`;
    if (!photos.length) return out({ok: false, error: "no photo"}, 400);
    const files = photos.map((p, i) => ({path: `${dir}/photo-${i + 1}.${p.startsWith("iVBOR") ? "png" : "jpg"}`, content: p, encoding: "base64"}));
    files.push({path: `${dir}/scan.txt`, content: scanText(data, item, nl, site), encoding: "utf-8"});
    // a debug-camera series: the checked values as training labels for the stat model (numbers and the name only)
    if (dbgTag) files.push({path: `${dir}/labels.json`, content: JSON.stringify(debugLabels(data)), encoding: "utf-8"});
    try { await commit(env, files, `${item ? "Item " + slot : equip ? "Equipment" : "Scan"} ${name} ${nl.slice(0, 16)} (${site})`); }
    catch (e) { return out({ok: false, error: "github: " + String(e.message || e).slice(0, 120)}, 502); }
    // a small picture of the stat window (≤ 640 px JPEG) for the admin page, kept in the login database next to the report row
    const thumb = typeof body.thumb === "string" && body.thumb.length < 2e5 && body.thumb.startsWith("/9j/") && /^[A-Za-z0-9+/]+=*$/.test(body.thumb) ? body.thumb : null;
    if (env.DB) ctx.waitUntil(listReport(env, id, data, item, slot, when, thumb).catch(() => {}));
    // a comment with the item feedback: to Niels's Telegram
    const it = data.item || {};
    if (item && String(it.note || "").trim()) ctx.waitUntil(notify(env, {kind: "item", slot, item: it.chose, reason: it.reason, note: it.note, discord: data.discord, site, where: dir}, req).catch(() => {}));
    // no scheduled task is started any more: the scan is only saved
    const task = "off";
    return out({ok: true, id, task});
  }
};

// switched off on the admin page (Actions tab)? The table is made by the login Worker; not reachable = on
async function isOff(env, k){ try { return !!(await env.DB.prepare("SELECT 1 FROM offswitches WHERE k = ?").bind(k).first()); } catch (e) { return false; } }

// scan.txt: what the scanner read and what was applied, one line per value (sent by a visitor: only short plain text kept)
const FIELDS = [["level", "Level"], ["expPct", "EXP %"], ["accuracy", "Accuracy"], ["str", "STR"], ["dex", "DEX"], ["int", "INT"], ["luk", "LUK"],
  ["attackMin", "Attack min"], ["attackMax", "Attack max"], ["magic", "Magic"], ["critRate", "Crit rate %"], ["critDamage", "Crit dmg %"]];
const txt = (v, n = 40) => String(v == null ? "" : typeof v === "object" ? JSON.stringify(v) : v).replace(/[^\x20-\x7e]/g, "").trim().slice(0, n);
function debugLabels(data){
  const n = v => (typeof v === "number" || (typeof v === "string" && /^-?\d{1,7}(\.\d{1,2})?$/.test(v.trim()))) ? +v : undefined;
  const form = {}, sure = {}, f = data.form || {};
  for (const [k, v] of Object.entries(f)) if (/^[a-zA-Z]{1,20}$/.test(k) && n(v) !== undefined) form[k] = n(v);
  for (const [k, g] of Object.entries(data.sure || {})) if (/^[a-zA-Z]{1,20}$/.test(k) && g && typeof g === "object"){ const o = {};
    for (const [q, v] of Object.entries(g)) if (/^[a-zA-Z]{1,20}$/.test(q) && n(v) !== undefined) o[q] = n(v); if (Object.keys(o).length) sure[k] = o; }
  // what the scanner read from each photo of this report (photo-1, photo-2, ... in order), next to the checked values above
  const reads = (Array.isArray(data.photos) ? data.photos : []).slice(0, 8).map((p, i) => { const v = {}, pv = p && typeof p.values === "object" && p.values || {};
    for (const [q, x] of Object.entries(pv)) if (/^[a-zA-Z]{1,20}$/.test(q) && n(x) !== undefined) v[q] = n(x);
    return {photo: i + 1, name: txt(p && p.name, 20), job: txt(p && p.job, 30), values: v}; });
  return {name: txt(f.name, 20).replace(/[^A-Za-z0-9]/g, ""), job: txt(f.job, 30), form, sure, part: txt(data.part, 8), reads, series: txt(data.series, 24).replace(/[^a-z0-9]/gi, ""), photoOnly: !!data.photoOnly};
}
function scanText(data, item, when, site){
  const f = data.form || {}, p0 = Array.isArray(data.photos) && data.photos[0] || {}, read = p0.values && typeof p0.values === "object" ? p0.values : {};
  const L = [`Damage Check scan · ${when} (Dutch time) · ${site} site · ${txt(data.source, 20) || "?"}`, ""];
  if (item){
    const it = data.item || {};
    L.push(`Item slot:   ${txt(it.slot, 12)}`, `Item:        ${txt(it.chose, 60)}${Number.isFinite(+it.plus) && it.plus !== "" && it.plus != null ? ` (+${txt(it.plus, 3)})` : ""}`,
      `Stats:       ${txt(it.stats, 300)}`, ...(txt(it.reason) ? [`Reason:      ${txt(it.reason, 60)}`] : []), ...(txt(it.note) ? [`Note:        ${txt(it.note, 300)}`] : []));
    return L.join("\n") + "\n";
  }
  if (data.source === "equip-scan"){
    L.push(`Character:   ${txt(f.name, 20) || "?"}`, "", ...(Array.isArray(data.items) ? data.items : []).slice(0, 12).map(i => i || {}).map(i => `${txt(i.slot, 12).padEnd(13)}${txt(i.name, 60) || "?"}${+i.plus ? ` (+${txt(i.plus, 3)})` : ""}   ${txt(i.stats, 300)}`));
    return L.join("\n") + "\n";
  }
  L.push(`Character:   ${txt(f.name, 20) || "?"}${p0.name && txt(p0.name, 20) !== txt(f.name, 20) ? `   (read: ${txt(p0.name, 20)})` : ""}`,
    `Job:         ${txt(f.job, 30) || "?"}`, "",
    `${"".padEnd(13)}${"Read".padEnd(16)}Applied`);
  for (const [k, label] of FIELDS){
    const r = txt(read[k], 9), a = txt(f[k], 9), split = read[k + "Base"] != null ? ` (${txt(read[k + "Base"], 5)}+${txt(read[k + "Bonus"], 5)})` : "";
    L.push(`${label.padEnd(13)}${((r || "-") + split).padEnd(16)}${a || "-"}${r && a && r !== a ? "   (changed)" : ""}`);
  }
  // the rest of the window the scanner read (not in the form)
  const both = (a, b) => read[a] != null ? txt(read[a], 9) + (read[b] != null ? " / " + txt(read[b], 9) : "") : "";
  const more = [["HP", both("hp", "maxHp")], ["MP", both("mp", "maxMp")], ["EXP", txt(read.exp, 12)], ["Fame", txt(read.fame, 6)], ["Weapon Def", txt(read.wdef, 6)],
    ["Magic Def", txt(read.mdef, 6)], ["Evasion", txt(read.evasion, 6)], ["Speed", txt(read.speed, 6)], ["Jump", txt(read.jump, 6)]].filter(x => x[1]);
  if (more.length) L.push("", "Also read:", ...more.map(([l, v]) => `${l.padEnd(13)}${v}`));
  return L.join("\n") + "\n";
}

// all files in one commit on main, through the Git data API (blobs -> tree -> commit -> move the branch)
async function commit(env, files, message) {
  const api = (path, method = "GET", body) => fetch(`https://api.github.com/repos/${env.REPO}/${path}`, {method,
    headers: {"Authorization": `Bearer ${env.GH_TOKEN}`, "Accept": "application/vnd.github+json", "User-Agent": "damagecheck-debug-relay", "X-GitHub-Api-Version": "2022-11-28"},
    body: body ? JSON.stringify(body) : undefined}).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${r.status} ${j.message || ""}`); return j; });
  const blobs = await Promise.all(files.map(f => api("git/blobs", "POST", {content: f.content, encoding: f.encoding})));
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await api("git/ref/heads/main"), head = await api(`git/commits/${ref.object.sha}`);
    const tree = await api("git/trees", "POST", {base_tree: head.tree.sha, tree: files.map((f, i) => ({path: f.path, mode: "100644", type: "blob", sha: blobs[i].sha}))});
    const c = await api("git/commits", "POST", {message, tree: tree.sha, parents: [ref.object.sha]});
    try { await api("git/refs/heads/main", "PATCH", {sha: c.sha}); return; } catch (e) { if (!/^422/.test(e.message) || attempt === 2) throw e; }   // someone else moved main: again
  }
}

// one row per report in the login database (table made by the login Worker too; same columns).
// char = the character name, vals = the stat window values as the user applied them, auto = sent by itself, pic = small JPEG
const COLS = ["char TEXT", "vals TEXT", "auto INTEGER", "pic TEXT"];
let cols = false;
async function listReport(env, id, data, item, slot, when, thumb){
  const d = data.discord && /^\d{5,25}$/.test(String(data.discord.id || "")) ? data.discord : null, it = data.item || {}, f = data.form || {};
  if (!cols){
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, user TEXT, name TEXT, kind TEXT, slot TEXT, item TEXT, reason TEXT, note TEXT, t INTEGER)").run();
    for (const c of COLS) try { await env.DB.prepare("ALTER TABLE reports ADD COLUMN " + c).run(); } catch (e) {}   // already there
    cols = true;
  }
  const char = String(f.name || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20) || null;
  const equip = data.source === "equip-scan", vals = item || equip ? null : JSON.stringify(Object.fromEntries(Object.entries(f).filter(([k, v]) => k !== "name" && /^[A-Za-z]{1,20}$/.test(k) && String(v).length < 40).slice(0, 40)));
  await env.DB.prepare("INSERT OR REPLACE INTO reports (id, user, name, kind, slot, item, reason, note, t, char, vals, auto, pic) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, d ? String(d.id) : null,
    String(d ? d.name || "" : f.name || "").slice(0, 40), item ? "item" : equip ? "equip" : "stats", item ? slot : null, item ? String(it.chose || "").slice(0, 80) : null,
    item ? String(it.reason || "").slice(0, 200) : null, item ? String(it.note || "").slice(0, 1000) : null, Date.parse(when),
    char, vals, data.auto ? 1 : 0, thumb ? "data:image/jpeg;base64," + thumb : null).run();
}

// ---------- feedback comments → one Telegram chat (Niels's own bot: free, Telegram's official Bot API) ----------
// POST /note {kind: "item" | "contact", note, item?, slot?, reason?, type?, discord?}: text only, from the live or test site
async function noteOnly(req, env, origin){
  let b; try { const t = await req.text(); if (t.length > 8000) return {ok: false, error: "too big"}; b = JSON.parse(t); } catch (e) { return {ok: false, error: "bad json"}; }
  if (!b || typeof b !== "object" || !String(b.note || "").trim()) return {ok: false, error: "no note"};
  const site = LIVE.test(origin) ? "live" : "test";
  const sent = await notify(env, {kind: b.kind === "contact" ? "contact" : "item", slot: b.slot, item: b.item, reason: b.reason, type: b.type, from: b.from, note: b.note, discord: b.discord, site}, req).catch(() => false);
  return {ok: true, notify: sent};
}

// what a user typed: plain text, one paragraph, no control characters, links made unclickable, cut short
const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, "").replace(/\n{3,}/g, "\n\n")
  .replace(/(https?):\/\//gi, "$1[:]//").replace(/www\./gi, "www[.]").replace(/(\[:\]\/\/)(\S+)/g, (m, a, b) => a + b.replace(/\./g, "[.]")).trim().slice(0, n);
// a rough check for a rude or threatening note (English + Dutch); the scanner task still reads every note itself
const HOSTILE = /\b(f+u+c+k+\w*|sh[i1]t+\w*|bitch\w*|cunt\w*|retard\w*|idiot\w*|stupid|moron\w*|scam\w*|kys|kill\s+(yo)?u(rself)?|hate\s+(you|this)|trash|garbage|nigg\w*|fag\w*|kanker\w*|kut\w*|klote\w*|tering\w*|tyfus\w*|hoer\w*|lul\b|eikel\w*|debiel\w*|mongool\w*|sukkel\w*|oplicht\w*|rot\s*op|flikker\w*)/i;
// at most 6 notes an hour from one address and 40 an hour in all, so nobody can flood the chat
const recent = [];
async function tooMany(env, ip){
  const now = Date.now(), hour = now - 36e5;
  if (env.DB){
    try {
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS wa_notes (ip TEXT, t INTEGER)").run();
      await env.DB.prepare("DELETE FROM wa_notes WHERE t < ?").bind(hour).run();
      const one = await env.DB.prepare("SELECT COUNT(*) AS n FROM wa_notes WHERE ip = ?").bind(ip).first(), all = await env.DB.prepare("SELECT COUNT(*) AS n FROM wa_notes").first();
      if (one.n >= 6 || all.n >= 40) return true;
      await env.DB.prepare("INSERT INTO wa_notes (ip, t) VALUES (?, ?)").bind(ip, now).run(); return false;
    } catch (e) {}
  }
  while (recent.length && recent[0].t < hour) recent.shift();
  if (recent.filter(r => r.ip === ip).length >= 6 || recent.length >= 40) return true;
  recent.push({ip, t: now}); return false;
}
async function notify(env, n, req){
  if (!env.TG_TOKEN || !env.TG_CHAT) return "not set up (TG_TOKEN / TG_CHAT missing in the Worker)";
  if (await isOff(env, "whatsapp") || await isOff(env, "tg-comments")) return "off";   // the admin switch keeps its old key, so a saved "off" still counts
  const note = clean(n.note, 700); if (!note) return false;
  if (await tooMany(env, req.headers.get("CF-Connecting-IP") || "?")) return "too many";
  // who: the Discord account the browser says it is; checked against the login database when it's there
  const d = n.discord && /^\d{5,25}$/.test(String(n.discord.id || "")) ? n.discord : null;
  let who = "not logged in";
  if (d){
    let known = null; if (env.DB) try { known = await env.DB.prepare("SELECT name FROM users WHERE id = ?").bind(String(d.id)).first(); } catch (e) {}
    who = known ? `${clean(known.name, 40)} (Discord ${d.id}) ✓` : `${clean(d.name, 40) || "?"} (Discord ${d.id}, unchecked)`;
  }
  const hostile = HOSTILE.test(note);
  const lines = [`${hostile ? "⚠️ POSSIBLY HOSTILE · " : ""}💬 Damage Check ${n.kind === "contact" ? (n.type === "idea" ? "suggestion" : "problem report") : "scanner feedback"} (${n.site})`,
    `👤 ${who}${n.kind === "contact" && clean(n.from, 40) ? ` · name in form: ${clean(n.from, 40)}` : ""}`,
    ...(n.kind === "item" ? [`🧩 ${clean(n.slot, 12) || "item"}: ${clean(n.item, 80) || "?"}${n.reason ? ` · reason: ${clean(n.reason, 60)}` : ""}`] : []),
    "", "“" + note + "”",
    ...(n.where ? ["", `📁 ${n.where}`] : [])];
  // plain text (no parse_mode), so nothing a user typed can turn into formatting or a button; no link previews
  const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({chat_id: String(env.TG_CHAT), text: lines.join("\n"), link_preview_options: {is_disabled: true}})});
  return r.ok ? "sent" : `failed (${r.status})`;
}
