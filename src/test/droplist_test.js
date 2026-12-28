// node src/test/droplist_test.js : drops.json turned into items, and which windows fit next to each other
const fs = require("fs"), assert = require("assert"), rd = f => fs.readFileSync(__dirname + "/../" + f, "utf8"), src = rd("droplist.js"), ms = rd("mapspawns.js");
const {dropIndex, winFit, dropCat, dropMerge} = new Function(ms.match(/const mctKey = .*/)[0] + ms.match(/const DROP_SAME = .*\nconst dropRank = .*\nfunction dropMerge[\s\S]*?\n}/)[0] + ms.match(/function dropCat[\s\S]*?\n}/)[0] + src.match(/function dropIndex[\s\S]*?\n}/)[0] + src.match(/const WIN_EL = .*/)[0] + src.match(/function winFit[\s\S]*?\n}/)[0] + "; return {dropIndex, winFit, dropCat, dropMerge}")();
const by = dropIndex({1:[[7, "1302000", "Sword", "E", 0, 1]], 2:[[7, "1302000", "Sword", "E", 9, 1], [8, "4000001", "Shell", "O", 0, 0]]});
assert.deepEqual([...by.keys()], [7, 8]); assert.deepEqual(by.get(7).by.map(b => b[0]), ["2", "1"]); assert.equal(by.get(7).cat, 0);
const W = (...k) => k.map(k => ({k})), fit = (L, w, ph) => winFit(L, w - 32, ph).map(v => v[0]);
assert.deepEqual(fit(W("mob", "item"), 1905), [0, 1]);
assert.deepEqual(fit(W("item", "mob", "map"), 1905), [0, 1, 2]);
assert.deepEqual(fit(W("mob", "item"), 1351), [0, 1]);
assert.deepEqual(fit(W("mob", "item"), 1200), [1]);            // no room: only the newest
assert.deepEqual(fit(W("mob", "item", "mob"), 1905), [1, 2]);  // one window per kind
assert.deepEqual(fit(W("mob", "item"), 390, true), [1]);
for (const w of [1000, 1300, 1351, 1905, 2560]) for (const L of [W("mob"), W("mob", "map"), W("item", "mob", "map")]){ const v = winFit(L, w - 32); assert(v.reduce((t, x) => t + x[1], 0) + 12 * (v.length - 1) <= w - 32 || v.length === 1); }
// the real file: every item has a name and a monster
const real = dropIndex(JSON.parse(rd("../drops.json")).m);
assert(real.size > 500); for (const x of real.values()) assert(x.name && x.by.length, x.id);
assert(Math.max(...real.keys()) < 1e6);   // equips without a drop use their 7-digit picture id in the same list
console.log("ok", real.size);
{ // every map with NPCs has a name, a size and the pictures
  const {MAP_NPCS, NPC_MAPS, MAP_LINKS, MOB_SPAWNS} = new Function("document", rd("spawns.js") + ";return {MAP_NPCS, NPC_MAPS, MAP_LINKS, MOB_SPAWNS}")({addEventListener(){}}), at = p => fs.existsSync(__dirname + "/../../maps/" + p);
  const names = JSON.parse(/const MAP_NAMES = (\{.*?\});?\n/.exec(ms)[1]);
  for (const id in NPC_MAPS) assert((MAP_NPCS[id] || MAP_LINKS[id]) && !names[id], id);
  assert(MAP_LINKS["010005054"].some(q => q[0] === "010006071" && q[1] > 75 && q[2] > 90));   // a portal run by a script: Sleepy Dungeon V -> Forgotten Dungeon Tunnel
  for (const id in MAP_LINKS) for (const [to, x, y] of MAP_LINKS[id]) assert((names[to] || NPC_MAPS[to]) && to !== id && at(`small/${to}.webp`) && x > -20 && x < 120 && y > -20 && y < 120, id + " " + to);
  for (const id in MAP_NPCS){ assert((names[id] || NPC_MAPS[id]) && MOB_SPAWNS[id] && at(`small/${id}.webp`), id); for (const q of MAP_NPCS[id]) assert(q[1] && at(`npc/${q[0]}.webp`), q[1]); }
  console.log("npcs ok", Object.keys(MAP_NPCS).length);
}
{ // the last maps: newest first, each once, the fourth pushes the oldest out
  const seen = new Function(src.match(/const mapsSeen = .*/)[0] + "; return mapsSeen")(); let L = []; for (const [id, t] of [["a", 1], ["b", 2], ["a", 3], ["c", 4], ["d", 5]]) L = seen(L, id, t); assert.deepEqual(L, [["d", 5], ["c", 4], ["a", 3]]);
}
{ // the drops: Maple Classic Tracker first, MeowDB for what is missing there
  const meow = {1:[[7, "1302000", "Hunter’s Bow", "E", 9, 0], [8, "4000001", "Shell", "O", 5, 0]], 2:[[9, "4000002", "Fur", "O", 1, 0]], 26:[[8, "4000001", "Shell", "O", 5, 0]]};
  const m = dropMerge(meow, {1:{"Hunter's Bow":[1, 40], Fur:[1, 0], Coin:[1, 3]}, 2:{Shell:[0, 5], Hat:[1, 7]}, 3:{Shell:[1, 2]}, 27:{Fur:[1, 0]}, 28:{Fur:[1, 6]}}, n => n === "Hat" ? "1002000" : null);
  assert.deepEqual(m[1].map(r => [r[0], r[4], r[5]]), [[7, 40, 1], [9, 0, 1], [8, 0, 0]], "fewest kills, then the rest of the tracker, then MeowDB; an item we know nothing of stays out");
  assert.deepEqual(m[2].map(r => r.slice(0, 5)), [[1002000, "1002000", "Hat", "E", 7], [9, "4000002", "Fur", "O", 0]], "only likely: not in the list"); assert.equal(m[3][0][0], 8);
  assert.deepEqual([m[26].map(r => [r[0], r[4]]), m[27]], [[[9, 6], [8, 0]], undefined], "the three Fairies");
  const a = JSON.parse(rd("../drops.json")).m, all = dropMerge(a, JSON.parse(rd("../mctdrops.json")).m); for (const id in a) assert(all[id].length >= a[id].length, id); assert(all[38].find(r => r[2] === "White Potion")[4] > 0);
}
{ // scrolls by success rate and name
  const hit = new Function(src.match(/const SC_RATE = .*\nconst dropHit = .*\n.*/)[0] + "; return dropHit")(), S = ["Gloves Attack Scroll: Chaos", "Gloves Attack Scroll: Greater", "Gloves Attack Scroll: Intermediate", "Gloves Attack Scroll: Lesser", "Overall Armor DEX Scroll: Intermediate", "Vaulter 2000", "Red Potion"], f = q => S.flatMap((n, i) => hit(n, q) ? [i] : []);
  assert(hit("Cat’s Eye", "cat's") && hit("Cat's Eye", "cat’s"));
  assert.deepEqual([f("10%"), f("10"), f("60% gloves"), f("gloves attack 60%"), f("overall dex 60"), f("gloves 100%"), f("gloves 30%"), f("vaulter 2000"), f("gloves attack"), f("potion red")], [[0, 1], [0, 1, 3], [2], [2], [4], [3], [], [5], [0, 1, 2, 3], [6]]);
  for (const q of ["int cape", "cape int", "60% int cape"]) assert.deepEqual(["Cape INT Scroll: Intermediate", "Cape DEX Scroll: Intermediate", "INT Potion"].map(n => hit(n, q)), [true, false, false], q);
  assert(hit("Cape DEX Scroll: Intermediate", "intermediate dex"));
}
{ // the Stats column: main stats first, else the defence
  const g = rd("gear.js"), f = new Function(g.match(/const EXSTATS = .*/)[0] + "\n" + g.match(/const GSTATS = .*/)[0] + "\n" + g.match(/const REQ_KEYS = .*/)[0] + "\n" + src.match(/const STAT_LBL = .*/)[0] + "\n" + src.match(/const statList = .*/)[0] + "; return statList")();
  assert.deepEqual([f({wdef:5, luk:2, str:1}), f({hp:10, mdef:3, wdef:5}), f({watk:20, dex:-1}), f({})], [["+1 STR", "+2 LUK", "+5 W.Def"], ["+5 W.Def", "+3 M.Def", "+10 HP"], ["-1 DEX", "+20 W.ATK"], []]);
}
