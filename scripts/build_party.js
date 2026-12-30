// node scripts/build_party.js : what you can look for a party for. Writes party-finder/data.json (the page) and the PARTY_ lines in src/auth/worker.js (which checks it, and searches it for the Discord bot).
// Run it again when a map or a party quest is added. The maps are those of the site (src/mapspawns.js), so maps that are not in the game yet are not in it.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), rd = f => fs.readFileSync(path.join(R, "src", f), "utf8");
// Checked on 29 December 2026 with ms-classic.com, metacw.com and mapleclassicguide.com. Not in it: Moon Bunny's Rice Cake (Henesys), an event that ended on 9 December 2026
const PQ = {
  kpq: {name: "Kerning City Party Quest", lv: 21, size: 4, min: 4, ch: {windia: "3 to 9", zenith: "3 to 4"}, at: "Lakelis in Kerning City", pic: "010003000"},
  road: {name: "The Road Home (FHPQ)", lv: 41, size: 4, min: 3, ch: {windia: "10 to 14", zenith: "5 to 6"}, at: "Moss Firefly in The Faded Threshold, after the quest Light for the Road", pic: "080004500"}};
const CAP = 100;   // the highest level in the game (Niels, 29 December 2026). When an update raises it: change this, run this script, deploy
const {RAW, MOB_MAPS, MAP_NAMES} = new Function("window", "document", "localStorage", ["raw.js", "logic.js", "mapspawns.js", "spawns.js"].map(rd).join("\n") + "\nreturn {RAW, MOB_MAPS, MAP_NAMES}")({}, {addEventListener(){}}, {getItem(){}, setItem(){}});
const M = {};
for (const [id, name, lv, , , flags] of RAW) if (!(flags & 4)) for (const [m, n] of MOB_MAPS[id.slice(1)] || []) if (MAP_NAMES[m]) (M[m] = M[m] || []).push([id.slice(1), name.replace(/ \(alt\d*\)/, ""), lv, n]);
// the bosses, by the map each is on (Niels, 29 Dec: a button of its own). Those of party quests are not in it
const BOSS = {}; for (const [id, name, lv, , , flags] of RAW) if (flags & 1 && !(flags & 4)) for (const [m] of MOB_MAPS[id.slice(1)] || []) if (MAP_NAMES[m]) BOSS[m] = [id.slice(1), name, lv];
const twice = {}; Object.keys(M).forEach(m => { const n = MAP_NAMES[m][0]; twice[n] = (twice[n] || 0) + 1; });
const label = m => { const [n, s] = MAP_NAMES[m]; return twice[n] > 1 || /[<]|^Transfer/.test(n) ? `${s}: ${n}` : n; };
const maps = Object.fromEntries(Object.keys(M).sort().map(m => [m, [label(m), M[m].sort((a, b) => b[3] - a[3]).slice(0, 4).map(x => x.slice(0, 3))]]));
fs.writeFileSync(path.join(R, "party-finder/data.json"), JSON.stringify({cap: CAP, pq: PQ, boss: BOSS, maps}));
const W = path.join(R, "src/auth/worker.js"), line = (k, v) => `const ${k} = ${JSON.stringify(v)};   // written by scripts/build_party.js`;
let w = fs.readFileSync(W, "utf8");
for (const [k, v] of [["PARTY_CAP", CAP], ["PARTY_PQ", PQ], ["PARTY_BOSS", Object.fromEntries(Object.entries(BOSS).map(([m, [, n, lv]]) => [m, [n, lv]]))], ["PARTY_MAPS", Object.fromEntries(Object.entries(maps).map(([m, [n, L]]) => [m, [n, L.map(x => `${x[1]} Lv ${x[2]}`).join(", ")]]))]]){
  const re = new RegExp(`^const ${k} = .*$`, "m"); if (!re.test(w)) throw new Error(k + " is not in the Worker"); w = w.replace(re, () => line(k, v)); }
fs.writeFileSync(W, w); console.log(Object.keys(maps).length + " maps, bosses: " + Object.values(BOSS).map(b => b[1]).join(", "));
