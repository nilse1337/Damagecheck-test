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
console.log("ok", real.size);
