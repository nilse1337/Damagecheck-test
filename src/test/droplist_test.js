// node src/test/droplist_test.js : drops.json turned into items, and which windows fit next to each other
const fs = require("fs"), assert = require("assert"), rd = f => fs.readFileSync(__dirname + "/../" + f, "utf8"), src = rd("droplist.js"), ms = rd("mapspawns.js");
const {dropIndex, winFit, dropCat} = new Function(ms.match(/function dropCat[\s\S]*?\n}/)[0] + src.match(/function dropIndex[\s\S]*?\n}/)[0] + src.match(/const WIN_EL = .*/)[0] + src.match(/function winFit[\s\S]*?\n}/)[0] + "; return {dropIndex, winFit, dropCat}")();
const by = dropIndex({1:[[7, "1302000", "Sword", "E", 3, 1]], 2:[[7, "1302000", "Sword", "E", 9, 0], [8, "4000001", "Shell", "O", 1, 0]]});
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
  for (const id in MAP_LINKS) for (const [to, x, y] of MAP_LINKS[id]) assert((names[to] || NPC_MAPS[to]) && to !== id && at(`small/${to}.webp`) && x > -20 && x < 120 && y > -20 && y < 120, id + " " + to);
  for (const id in MAP_NPCS){ assert((names[id] || NPC_MAPS[id]) && MOB_SPAWNS[id] && at(`small/${id}.webp`), id); for (const q of MAP_NPCS[id]) assert(q[1] && at(`npc/${q[0]}.webp`), q[1]); }
  console.log("npcs ok", Object.keys(MAP_NPCS).length);
}
{ // the map you train on now: their number becomes our id; an unknown map or no character shows nothing
  const of = new Function(ms.match(/const MAP_NAMES = .*/)[0] + src.match(/const mapNowOf = .*/)[0] + "; return mapNowOf")();
  assert.deepEqual(of(10005010, "windia/a"), {id:"010005010", k:"windia/a"}); for (const x of [[1, "windia/a"], [null, "windia/a"], [10005010, null]]) assert.equal(of(...x), null);
  // on top: the map you train on until 10 minutes after, only for that character; then the opened ones, each once, always three
  const [row, top] = new Function(["MAPS_KEY = ", "mapNowRow = ", "mapsTop = "].map(x => src.match(new RegExp("const " + x + ".*"))[0]).join("\n") + "; return [mapNowRow, mapsTop]")(), O = [["a", 9], ["b", 8], ["c", 7]], M = {id:"x", k:"w/a", t:0, on:true}, min = 60e3;
  assert.deepEqual(row(M, "w/a", min), ["x", 0, "now"]); assert.deepEqual(row({...M, on:false}, "w/a", 9.9 * min), ["x", 0, "Trained"]); for (const q of [[M, "w/a", 10 * min], [M, "w/b", min], [null, "w/a", min]]) assert.equal(row(...q), null);
  const T = (now, L) => top(now, L).map(r => r[0] + r[2]);
  assert.deepEqual(T(null, O), ["aOpened", "bOpened", "cOpened"]); assert.deepEqual(T(["x", 0, "now"], O), ["xnow", "aOpened", "bOpened"]); assert.deepEqual(T(["b", 0, "Trained"], O), ["bTrained", "aOpened", "cOpened"]); assert.deepEqual(T(null, []), []);
  // the last maps: newest first, each once, the fourth pushes the oldest out
  const seen = new Function(src.match(/const mapsSeen = .*/)[0] + "; return mapsSeen")(); let L = []; for (const [id, t] of [["a", 1], ["b", 2], ["a", 3], ["c", 4], ["d", 5]]) L = seen(L, id, t); assert.deepEqual(L, [["d", 5], ["c", 4], ["a", 3]]);
}
{ // the kills per drop from Maple Classic Tracker go by item name
  const {mctIndex, mctKey} = new Function(ms.match(/const mctKey = .*/)[0] + ms.match(/const mctIndex = .*/)[0] + "; return {mctIndex, mctKey}")();
  assert(mctIndex(JSON.parse(rd("../mctdrops.json")).m)[38][mctKey("White Potion")][1] > 0);
}
