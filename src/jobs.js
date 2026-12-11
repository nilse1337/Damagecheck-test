/* ---------- JOBS (all MSCW job paths) ---------- */
const JOBS = {
  beginner:{label:"Beginner", cls:"beginner", sub:null, tags:["Any"], weapons:[9,10,11,17,21], skill:"basic"},
  warrior:{label:"Warrior (1st job)", cls:"warrior", sub:"", tags:["1st"], weapons:[9,10,11,12,13,14,15,16], skill:"power-strike"},
  fighter:{label:"Fighter", cls:"warrior", sub:"FIGHTER", tags:["1st"], weapons:[9,10,12,13], skill:"power-strike"},
  page:{label:"Page", cls:"warrior", sub:"PAGE", tags:["1st"], weapons:[9,11,12,14], skill:"power-strike"},
  spearman:{label:"Spearman", cls:"warrior", sub:"SPEARMAN", tags:["1st"], weapons:[15,16], skill:"power-strike"},
  crusader:{label:"Crusader (3rd)", cls:"warrior", sub:"CRUSADER", tags:["1st","Crusader"], weapons:[9,10,12,13], skill:"panic", third:true},
  whiteknight:{label:"White Knight (3rd)", cls:"warrior", sub:"WHITE KNIGHT", tags:["1st","White Knight"], weapons:[9,11,12,14], skill:"charged-blow", third:true},
  dragonknight:{label:"Dragon Knight (3rd)", cls:"warrior", sub:"DRAGON KNIGHT", tags:["1st","Dragon Knight"], weapons:[15,16], skill:"dragon-fury", third:true},
  magician:{label:"Magician (1st job)", cls:"magician", sub:"", tags:["1st"], weapons:[17,18], skill:"energy-bolt"},
  fpwizard:{label:"Wizard (Fire/Poison)", cls:"magician", sub:"WIZARD-FIRE/POISON", tags:["1st","F/P"], weapons:[17,18], skill:"fire-arrow"},
  ilwizard:{label:"Wizard (Ice/Lightning)", cls:"magician", sub:"WIZARD-ICE/LIGHTNING", tags:["1st","I/L"], weapons:[17,18], skill:"cold-beam"},
  cleric:{label:"Cleric", cls:"magician", sub:"CLERIC", tags:["1st","Cleric"], weapons:[17,18], skill:"holy-arrow"},
  fpmage:{label:"Mage (Fire/Poison) (3rd)", cls:"magician", sub:"MAGE-FIRE/POISON", tags:["1st","F/P","F/P Mage"], weapons:[17,18], skill:"fire-arrow", third:true},
  ilmage:{label:"Mage (Ice/Lightning) (3rd)", cls:"magician", sub:"MAGE-ICE/LIGHTNING", tags:["1st","I/L","I/L Mage"], weapons:[17,18], skill:"cold-beam", third:true},
  priest:{label:"Priest (3rd)", cls:"magician", sub:"PRIEST", tags:["1st","Cleric","Priest"], weapons:[17,18], skill:"holy-arrow", third:true},
  bowman:{label:"Bowman (1st job)", cls:"bowman", sub:"", tags:["1st"], weapons:[19,20], skill:"arrow-blow"},
  hunter:{label:"Hunter", cls:"bowman", sub:"HUNTER", tags:["1st","Hunter"], weapons:[19], skill:"arrow-bomb"},
  crossbowman:{label:"Crossbowman", cls:"bowman", sub:"CROSSBOWMAN", tags:["1st","Crossbowman"], weapons:[20], skill:"iron-arrow"},
  ranger:{label:"Ranger (3rd)", cls:"bowman", sub:"RANGER", tags:["1st","Hunter","Ranger","Ranger/Sniper"], weapons:[19], skill:"strafe-r", third:true},
  sniper:{label:"Sniper (3rd)", cls:"bowman", sub:"SNIPER", tags:["1st","Crossbowman","Sniper","Ranger/Sniper"], weapons:[20], skill:"strafe-r", third:true},
  thief:{label:"Thief (1st job)", cls:"thief", sub:"", tags:["1st"], weapons:[21,22], skill:"lucky-seven"},
  assassin:{label:"Assassin", cls:"thief", sub:"ASSASSIN", tags:["1st","Assassin"], weapons:[22], skill:"lucky-seven"},
  bandit:{label:"Bandit", cls:"thief", sub:"BANDIT", tags:["1st","Bandit"], weapons:[21], skill:"savage-blow"},
  hermit:{label:"Hermit (3rd)", cls:"thief", sub:"HERMIT", tags:["1st","Assassin","Hermit"], weapons:[22], skill:"avenger", third:true},
  chiefbandit:{label:"Chief Bandit (3rd)", cls:"thief", sub:"CHIEF BANDIT", tags:["1st","Bandit","Chief Bandit"], weapons:[21], skill:"savage-blow", third:true}
};
const CLASS_LABEL = {beginner:"Beginner", warrior:"Warrior", magician:"Magician", bowman:"Bowman", thief:"Thief"};
const JOB_TPL = [{"ch":"W","ar":1.17,"g":[0.5,0,0.33,0,0.5,0.5,0,0.33,0,0.5,0.5,0,0.33,0,0.5,0.5,0,0.33,0,0.5,0.5,0,0.33,0,0.5,0.5,0.5,0.5,0.5,0.5,0.5,1,0.67,1,0.5]},{"ch":"I","ar":0.17,"g":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]},{"ch":"Z","ar":0.5,"g":[1,1,1,1,1,0.5,0.5,0.5,0.75,1,0,0.25,0.5,0.5,0.5,0,0.5,1,0.5,0,0.5,0.5,0.5,0.25,0,1,0.75,0.5,0.5,0.5,1,1,1,1,1]},{"ch":"A","ar":0.67,"g":[0,0.5,1,0.5,0,0.5,0.5,0.5,0.5,0.5,1,0.75,0.5,0.75,1,1,1,1,1,1,1,0.75,0.5,0.75,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1]},{"ch":"R","ar":0.67,"g":[1,1,1,0.5,0,1,0.75,0.5,0.5,0.5,1,0.75,0.5,0.5,0.5,1,1,1,0.5,0,1,0.75,0.5,0.5,0.5,1,0.5,0,0.5,1,1,0.5,0,0.5,1]},{"ch":"D","ar":0.67,"g":[1,1,1,0.5,0,1,0.75,0.5,0.5,0.5,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.75,0.5,0.5,0.5,1,1,1,0.5,0]},{"ch":"-","ar":0.5,"g":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]},{"ch":"F","ar":0.67,"g":[1,1,1,1,1,1,0.75,0.5,0.5,0.5,1,0.75,0.5,0.25,0,1,1,1,0.5,0,1,0.75,0.5,0.25,0,1,0.5,0,0,0,1,0.5,0,0,0]},{"ch":"E","ar":0.67,"g":[1,1,1,1,1,1,0.75,0.5,0.5,0.5,1,0.75,0.5,0.25,0,1,1,1,0.5,0,1,0.75,0.5,0.25,0,1,0.75,0.5,0.5,0.5,1,1,1,1,1]},{"ch":"/","ar":0.5,"g":[0,0,0,0.5,1,0,0,0,0.5,1,0,0.25,0.5,0.5,0.5,0,0.5,1,0.5,0,0.5,0.5,0.5,0.25,0,1,0.5,0,0,0,1,0.5,0,0,0]},{"ch":"P","ar":0.67,"g":[1,1,1,0.5,0,1,0.75,0.5,0.5,0.5,1,0.75,0.5,0.5,0.5,1,1,1,0.5,0,1,0.75,0.5,0.25,0,1,0.5,0,0,0,1,0.5,0,0,0]},{"ch":"O","ar":0.67,"g":[0,0.5,1,0.5,0,0.5,0.5,0.5,0.5,0.5,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1,0.5,0.5,0.5,0.5,0.5,0,0.5,1,0.5,0]},{"ch":"S","ar":0.67,"g":[0,0.5,1,1,1,0.5,0.5,0.5,0.5,0.5,0.5,0.5,0.5,0.25,0,0,0.5,1,0.5,0,0,0.25,0.5,0.5,0.5,0.5,0.5,0.5,0.5,0.5,1,1,1,0.5,0]},{"ch":"N","ar":0.67,"g":[1,1,1,0.5,0,1,0.75,0.5,0.5,0.5,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1]},{"ch":"W","ar":1.17,"g":[0.67,0,0.5,0,0.67,0.67,0,0.5,0,0.67,0.67,0,0.5,0,0.67,0.67,0,0.5,0,0.67,0.67,0,0.5,0,0.67,0.5,0.5,0.5,0.5,0.5,0.33,1,0.5,1,0.33]},{"ch":"A","ar":0.67,"g":[0,0.67,1,0.67,0,0.5,0.5,0.5,0.5,0.5,1,0.56,0.33,0.56,1,1,1,1,1,1,1,0.56,0.33,0.56,1,1,0.33,0,0.33,1,1,0.33,0,0.33,1]},{"ch":"R","ar":0.67,"g":[1,1,1,0.67,0,1,0.67,0.5,0.5,0.5,1,0.56,0.33,0.44,0.67,1,1,1,0.67,0,1,0.56,0.33,0.44,0.67,1,0.33,0,0.33,1,1,0.33,0,0.33,1]},{"ch":"N","ar":0.67,"g":[1,1,1,0.67,0,1,0.67,0.5,0.5,0.5,1,0.33,0,0.33,1,1,0.33,0,0.33,1,1,0.33,0,0.33,1,1,0.33,0,0.33,1,1,0.33,0,0.33,1]},{"ch":"W","ar":1.3,"g":[0.67,0.12,0.5,0.12,0.67,0.67,0.25,0.67,0.12,0.83,0.67,0.25,0.67,0,0.67,0.67,0.25,0.67,0,0.67,0.67,0.25,0.67,0.12,0.83,0.67,0.62,0.67,0.62,0.67,0.5,0.88,0.5,1,0.33]},{"ch":"Z","ar":0.5,"g":[1,1,1,1,1,0.5,0.5,0.5,1,1,0,0,0,1,1,0.33,0.67,0.67,0.33,0.33,1,1,0.5,0,0,1,1,0.5,0.5,0.5,1,1,1,1,1]},{"ch":"A","ar":0.7,"g":[0.25,0.75,1,0.5,0,0.75,0.75,0.5,0.5,0.5,1,0.5,0.17,0.75,1,1,0.83,0.78,1,1,1,0.75,0.5,0.75,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1]},{"ch":"R","ar":0.8,"g":[0.75,1,1,0.67,0,1,0.83,0.5,0.67,0.25,1,0.67,0,0.67,0.5,1,0.89,0.67,0.67,0.17,1,0.67,0.5,0.5,0.5,1,0.33,0,0.5,1,1,0.33,0,0.5,0.75]},{"ch":"D","ar":0.7,"g":[1,1,1,0.75,0.25,1,0.75,0.5,0.75,0.75,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.75,0.5,0.75,0.75,1,1,1,0.75,0.25]},{"ch":"F","ar":0.7,"g":[1,1,1,1,1,1,0.75,0.5,0.5,0.5,1,0.5,0,0,0,1,0.83,0.67,0.33,0,1,0.75,0.5,0.25,0,1,0.5,0,0,0,1,0.5,0,0,0]},{"ch":"I","ar":0.3,"g":[0,0.5,1,0.75,0.5,0,0.5,1,1,1,0.5,0.75,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0.5,0.75,1,0.75,0.5]},{"ch":"R","ar":0.7,"g":[1,1,1,0.75,0.25,1,0.75,0.5,0.75,0.75,1,0.5,0,0.5,1,1,0.83,0.67,0.83,0.67,1,0.75,0.5,0.75,0.75,1,0.5,0,0.5,1,1,0.5,0,0.5,1]},{"ch":"E","ar":0.7,"g":[1,1,1,1,1,1,0.75,0.5,0.5,0.5,1,0.5,0,0,0,1,0.83,0.67,0.33,0,1,0.75,0.5,0.25,0,1,0.75,0.5,0.5,0.5,1,1,1,1,1]},{"ch":"/","ar":0.6,"g":[0,0,0,0.5,1,0,0,0,0.5,1,0,0.33,0.67,0.5,0.33,0,0.5,1,0.5,0,0.33,0.83,0.83,0.33,0,0.75,1,0.5,0,0,0.75,1,0.5,0,0]},{"ch":"P","ar":0.8,"g":[0.5,1,1,0.67,0,0.5,0.83,0.5,0.5,0.5,0.75,0.67,0,0.33,1,0.67,0.89,0.67,0.56,0.33,0.75,0.83,0.5,0.33,0,1,0.67,0,0,0,0.75,0.67,0,0,0]},{"ch":"O","ar":0.8,"g":[0,0.67,1,0.5,0,0.5,0.5,0.5,0.67,0.25,1,0.33,0,0.5,0.75,1,0.33,0,0.56,1,1,0.33,0,0.67,1,0.5,0.5,0.5,0.67,0.5,0,0.67,1,0.67,0]},{"ch":"S","ar":0.7,"g":[0.25,0.75,1,1,1,0.75,0.75,0.5,0.5,0.5,1,0.5,0,0,0,0.5,0.67,0.67,0.5,0.17,0,0.25,0.5,0.75,0.75,0.5,0.5,0.5,0.75,0.75,1,1,1,0.75,0.25]},{"ch":"W","ar":1.12,"g":[0.5,0.33,0.33,0,0.5,1,0.33,0.67,0.33,0.5,1,0.33,0.67,0.33,0.5,1,0.33,0.67,0.33,0.5,1,0.33,0.67,0.33,0.5,0.5,1,1,1,1,0,0.67,0.33,0.67,0.5]},{"ch":"I","ar":0.25,"g":[0,0,0.5,1,1,0,0,0.5,1,1,0,0,0.5,1,1,0,0,0.5,1,1,0,0,0.5,1,1,1,1,1,1,1,0,0,0.5,1,1]},{"ch":"Z","ar":0.5,"g":[1,1,1,1,1,1,1,1,1,1,0,0,0.5,1,1,0,0.5,1,0.5,0,1,1,0.5,0,0,1,1,1,1,1,1,1,1,1,1]},{"ch":"A","ar":0.62,"g":[0,0,1,1,0,0,1,1,1,0,1,1,0,0,1,1,1,1,1,1,1,1,0,1,1,1,1,0,0,1,1,0,0,0,1]},{"ch":"R","ar":0.62,"g":[0,1,1,1,0,1,1,1,1,1,1,1,0,0,1,1,1,1,1,0,1,1,0,0,1,1,1,0,0,1,1,1,0,0,1]},{"ch":"D","ar":0.75,"g":[0.5,1,1,0.5,0,1,1,1,1,0.5,0.5,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1,0.5,1,1,1,0.5,0.5,1,1,0.5,0]},{"ch":"F","ar":0.62,"g":[1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,1,1,1,1,0,1,0,0,0,0,1,0,0,0,0,1,0,0,0,0]},{"ch":"R","ar":0.75,"g":[0.5,1,1,0.5,0,0.5,1,1,1,0.5,0.5,0.5,0,0.5,1,0.5,1,1,0.5,0,0.5,0.5,0,0.5,0.5,1,0.5,0,0.5,1,0.5,0.5,0,0.5,0.5]},{"ch":"E","ar":0.62,"g":[1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,1,1,1,1,0,1,0,0,0,0,1,1,1,1,1,1,1,1,1,1]},{"ch":"/","ar":0.5,"g":[0,0,0.5,1,1,0,0,0.5,1,1,0,0.25,0.75,0.75,0.5,0,0.5,1,0.5,0,0.5,0.75,0.75,0.25,0,1,0.75,0.25,0,0,1,0.5,0,0,0]},{"ch":"P","ar":0.62,"g":[1,1,1,1,0,1,1,1,1,0,1,0,0,0,1,1,1,1,1,0,1,1,0,0,0,1,0,0,0,0,1,0,0,0,0]},{"ch":"O","ar":0.62,"g":[0,0,1,1,0,0,1,1,1,0,1,1,0,0,1,1,1,0,0,1,1,1,0,0,1,0,1,1,1,1,0,0,1,1,0]},{"ch":"I","ar":0.25,"g":[0,0,0.5,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]},{"ch":"S","ar":0.62,"g":[0,1,1,1,1,0,1,1,1,1,1,0,0,0,0,0,1,1,1,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,0]},{"ch":"N","ar":0.75,"g":[0.5,1,1,0.5,0,1,1,1,1,0.5,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,1,1,0.5,0,0.5,0.5]}];
const jobOf = () => JOBS[S.char.job] || JOBS[S.char.cls] || JOBS.beginner;
/* the class read from your stat window (or, for older saves, from your highest stat): the job list stays inside it */
function statClass(){
  if (!S.statWin || !S.charImported) return null;
  if (S.statWin.cls) return S.statWin.cls;
  const c = S.char, m = Math.max(c.str||0, c.dex||0, c.int||0, c.luk||0);
  if (m < 20) return null;
  return m === c.int ? "magician" : m === c.luk ? "thief" : m === c.dex ? "bowman" : "warrior";
}
/* 3rd job isn't out yet in MapleStory Classic World: those jobs stay hidden everywhere (only a random example character may use one) */
const THIRD_OUT = false;
const jobLive = (j, k) => THIRD_OUT || !j.third || (typeof S !== "undefined" && S.char && S.char.job === k && S.charTemplate);
function defaultJobFor(cls){
  if (S.statWin && S.statWin.job && JOBS[S.statWin.job] && JOBS[S.statWin.job].cls === cls) return S.statWin.job;
  const list = Object.entries(JOBS).filter(([,x]) => x.cls === cls);
  const want = S.level >= 70 && THIRD_OUT ? list.find(([,x]) => x.third) : S.level >= 30 ? list.find(([,x]) => x.sub && !x.third) : null;
  return (want || list[0])[0];
}
function jobOptions(sel, onlyCls){
  return Object.keys(CLASS_LABEL).filter(c => !onlyCls || c === onlyCls).map(c => `<optgroup label="${CLASS_LABEL[c]}">${Object.entries(JOBS).filter(([k,j]) => j.cls === c && (jobLive(j, k) || k === sel)).map(([k,j]) => `<option value="${k}" ${k===sel?'selected':''}>${j.label}</option>`).join("")}</optgroup>`).join("");
}
function letterCost(g, ch){
  const ts = JOB_TPL.filter(t => t.ch === ch);
  if (!ts.length) return 0.09;
  let best = 1e9;
  for (const t of ts){ let d = 0; for (let k=0;k<t.g.length;k++){ const e = t.g[k]-g.grid[k]; d += e*e; } d = d/t.g.length + Math.abs(t.ar - g.ar)*0.4; if (d < best) best = d; }
  return best;
}
/* job from the stat window: class from the black job line + main stat, sub-job from the red line */
function detectJob(info, v){
  const ok9 = x => (x > 0 && x < 1000) ? x : 0;   // a misread like 50149 is not a stat
  const st = {warrior:ok9(v.str), magician:ok9(v.int), bowman:ok9(v.dex), thief:ok9(v.luk)};
  const statCls = Object.entries(st).sort((a,b) => b[1]-a[1])[0][0];
  const n1 = info ? info.line1 : 0;
  let cls = {7:"warrior", 6:"bowman", 5:"thief"}[n1] || statCls;
  // the stats clearly say which class (main stat far above the rest)? trust them over a shaky read of the job name
  const srt = Object.values(st).sort((a,b) => b-a);
  if (cls !== statCls && srt[0] >= 40 && srt[0] >= srt[1] * 2) cls = statCls;
  if (n1 === 8) cls = statCls === "magician" ? "magician" : ((v.level||0) <= 10 ? "beginner" : statCls);
  if (!n1 && (v.level||0) <= 10 && Math.max(...Object.values(st)) < 35) cls = "beginner";
  if (cls === "beginner") return {job:"beginner", conf:1};
  const sub = info ? info.sub : [];
  const lv = v.level || 0;
  // which jobs are possible at this level (MSCW: 2nd job from 30, 3rd job from 70)
  const ok = j => (THIRD_OUT || !j.third) && !(j.third && lv && lv < 70) && !(j.sub && !j.third && lv && lv < 30);
  if (!sub.length || (lv && lv < 30)) return {job:cls, conf: n1 ? 0.9 : 0.6};
  // shape of each red letter: narrow (I), wide (W/M), dash, or normal — the order of these tells the jobs apart well
  const kind = g => g.hr < 0.45 ? "-" : g.ar < 0.3 ? "i" : g.ar > 0.95 && g.ar < 1.3 ? "w" : g.ar >= 1.3 ? "2" : "n";
  const want = ch => ch === "-" ? "-" : ch === "I" ? "i" : (ch === "W" || ch === "M") ? "w" : "n";
  const got = sub.map(kind);
  const edit = (a, b) => {   // edit distance; a merged pair of letters ("2") may stand for two normal letters
    const D = Array.from({length:a.length+1}, (_, i) => [i].concat(Array(b.length).fill(0)));
    for (let j=1;j<=b.length;j++) D[0][j] = j;
    for (let i=1;i<=a.length;i++) for (let j=1;j<=b.length;j++){
      D[i][j] = Math.min(D[i-1][j] + 1, D[i][j-1] + 1, D[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
      if (a[i-1] === "2" && j >= 2) D[i][j] = Math.min(D[i][j], D[i-1][j-2] + 0.3);
    }
    return D[a.length][b.length];
  };
  let best = null;
  for (const [k,j] of Object.entries(JOBS)){
    if (j.cls !== cls || !j.sub || !ok(j)) continue;
    const s = j.sub.replace(/ /g, "");
    let lc = 0; for (let i=0;i<Math.min(s.length, sub.length);i++) lc += letterCost(sub[i], s[i]);
    const cost = edit(got, [...s].map(want)) / s.length + lc / Math.max(s.length, sub.length) * 0.5 + (j.third ? (lv >= 70 ? -0.01 : 0.02) : 0);
    if (!best || cost < best.cost) best = {job:k, cost};
  }
  const conf = best ? Math.max(0, 1 - best.cost*3) : 0;
  // the red job name was unreadable (small or blurry window): keep the job you already had, if it fits the class and level
  const cur = typeof S !== "undefined" && S.char && S.char.job, cj = cur && JOBS[cur];
  if (conf < 0.35 && cj && cj.cls === cls && cj.sub && ok(cj)) return {job:cur, conf:0.3};
  return best ? {job:best.job, conf} : {job:cls, conf:0.5};
}
