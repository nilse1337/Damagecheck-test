/* ================= Gear score (under the EXP bar) =================
   One number for how strong a character is: damage per second × hit chance, averaged over GS_MOBS, × GS_JOB, × 10 (so small steps show), no potions or buffs.
   GS_MOBS: seven kinds of monsters without a weakness or resistance, spread over the levels: a new level always brings the next one closer.
   The numbers of GS_JOB come from test/gearscore_ref.js. */
const GS_MOBS = ["Snail", "Ribbon Pig", "Blue Mushroom", "Evil Eye", "Lupin", "Tortie", "Wild Kargo"];
/* the same gear quality gives every job about the same score: average of all jobs / this job. A 1st job has the lowest number of the jobs after it, so a job change never drops the score */
const GS_JOB = {beginner:.88, warrior:.88, fighter:.93, page:.98, spearman:.88, magician:1.1, fpwizard:1.1, ilwizard:1.1, cleric:1.17, bowman:1.06, hunter:1.06, crossbowman:1.11, thief:.8, assassin:.94, bandit:.8,
  crusader:.93, whiteknight:.98, dragonknight:.88, fpmage:1.1, ilmage:1.1, priest:1.17, ranger:1.06, sniper:1.11, hermit:.94, chiefbandit:.8};   // 3rd jobs: the number of the job before
const GS_V = 1;   // goes to 86Hub with the score: one higher when the formula, GS_MOBS or GS_JOB changes, so old and new scores are not compared
const GS_CLAW = ["lucky-seven", "drain", "avenger"];
/* ms per attack by weapon speed (meowdb.com/msclassic/guides/attack-speed-and-animation-times); spells always take 810, Savage Blow 120 more than a normal hit */
const GS_MS = {2:600, 3:660, 4:720, 5:750, 6:810, 7:870, 8:900}, GS_SPD = {9:4, 10:4, 11:5, 12:5, 13:5, 14:7, 15:6, 16:8, 17:6, 18:6, 19:6, 20:7, 21:4, 22:4};
function gsWeapon(){   // weapon type and speed; without a scanned weapon the usual one of the job
  const w = S.gear && S.gear.weapon, sub = w ? w.sub : S.char.cls === "thief" && GS_CLAW.includes(S.skill) ? 22 : defaultWeapon(), it = w && w.name && ITEMS.find(i => i.sub === sub && i.name === w.name);
  return {sub, ms:GS_MS[it && it.spd] || GS_MS[GS_SPD[sub]] || 750};
}
/* shortcut: a skill's level = the one you set, at most what 3 SP a level can have paid for since the job change; read real skill levels once the scanner can */
const gsSkillLv = (s, cls) => Math.min(skillLvOf(s.k), 1 + 3 * (S.level - (s.job === "1st" ? cls === "magician" ? 8 : 10 : /Mage|Priest|Crusader|Knight|Ranger|Sniper|Hermit|Chief/.test(s.job) ? 70 : 30)));
function gearScore(raw){   // raw: without GS_JOB
  const keep = S, R = typeof REALC !== "undefined" && REALC; if (R) S = {...S, char:R.char, baseAcc:R.acc};   // a gear preview is on: your own stats count
  try {
    const cls = S.char.cls, w = gsWeapon(), mobs = GS_MOBS.map(n => { const m = RAW.find(r => r[1] === n); return {level:m[2], avoid:m[3], pdef:m[8], mdef:m[9], el:{}, hp:Infinity}; });
    const L = skillsForJob().filter(s => cls !== "thief" || s.k === "basic" || (w.sub === 22) === GS_CLAW.includes(s.k)).map(s => [s, s.k === "basic" ? 1 : gsSkillLv(s, cls)]).filter(x => x[1] > 0);
    let best = {dps:0, sk:SKILLS[0]};
    for (const [s, lv] of L){ S = {...S, skill:s.k, skillLv:lv, pots:[], dmgBuffs:{}};
      const rr = rawRange(), ms = s.type === "magic" ? 810 : w.ms + (s.k === "savage-blow" ? 120 : 0);
      const dps = mobs.reduce((t, m) => t + damageVs(m, rr, hitChance(S.level, S.baseAcc, m.level, m.avoid, "mscw")).perCast, 0) / mobs.length * 1000 / ms;
      if (dps > best.dps) best = {dps, sk:s}; }
    return {n:Math.round(best.dps * 10 * (raw ? 1 : GS_JOB[S.char.job] || 1)), sk:best.sk, scanned:!!(S.gear && S.gear.weapon)};
  } finally { S = keep; }
}
/* the scores of stat window scans (values as the relay saves them), for the ranking on admin.html, which opens this page unseen to ask for them */
window.__scanScores = list => { const keep = S;
  try { return list.map(v => { const n = k => +v[k] || 0; if (!JOBS[v.job] || !n("level")) return null;
    S = JSON.parse(JSON.stringify(DEFAULTS)); setJob(v.job); S.level = n("level");
    [["str","str"],["dex","dex"],["int","int"],["luk","luk"],["attackMin","atkMin"],["attackMax","atkMax"],["magic","magic"]].forEach(([a, b]) => S.char[b] = n(a));
    if (n("critRate")) S.char.critRate = n("critRate"); if (n("critDamage")) S.char.critDmg = n("critDamage");
    if (v.gear){ S.gear = {...v.gear}; cleanGear(S.gear, S.char.cls, S.level); }
    S.baseAcc = n("accuracy") || accFromStatWindow(S.char.cls, S.level, S.char); return gearScore().n; }); }
  finally { S = keep; } };
/* the line under the EXP bar, drawn with the character's name (renderCharHead) */
function gearScoreHead(after){
  let e = $("cbScore"); if (!e){ e = document.createElement("div"); e.id = "cbScore"; e.className = "gscore"; e.tabIndex = 0; after.insertAdjacentElement("afterend", e); }
  e.hidden = !(S.charImported || S.charTemplate); if (e.hidden) return;
  const g = gearScore();
  const tip = `<b>Gear score: ${fmt(g.n)}</b><br>How strong you are in one number, comparable between all jobs.<br><br>⚔️ <b>Damage per second</b> with your best attack (${esc(g.sk.name)})<br>🎯 <b>Hit chance</b> on monsters of low to high level, without elements<br>⚖️ <b>Job factor</b> ×${GS_JOB[S.char.job] || 1}<br><br>Potions and buffs don't count.${g.scanned ? "" : " Scan your weapon to count its real speed."}`;
  if (e.dataset.tip !== tip){ e.dataset.tip = tip; e.innerHTML = `<b>Gear score</b><span>${fmt(g.n)}</span>`; }
}
