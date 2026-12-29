// node src/test/quests_test.js : which quests the Next quests tile picks
const fs = require("fs"), assert = require("assert"), src = fs.readFileSync(__dirname + "/../quests.js", "utf8");
const nextQuests = new Function(src.match(/function nextQuests[\s\S]*?\n}/)[0] + "; return nextQuests")(), now = Date.parse("2026-12-22");
const Q = [{id:1, lv:10}, {id:2, lv:12, job:["thief"]}, {id:3, lv:12}, {id:4, lv:11, to:"2026-12-01T00:00:00Z"}, {id:5, lv:11, from:"2027-01-01T00:00:00Z"}, {id:6, lv:15, from:"2026-12-01T00:00:00Z", to:"2027-01-01T00:00:00Z"}], ids = (lv, cls) => nextQuests(Q, lv, cls, now).map(q => q.id);
assert.deepEqual(ids(9, "thief"), [1]);
assert.deepEqual(ids(10, "thief"), [2, 3]);      // its own level is not "next"; events that are over or not started don't count
assert.deepEqual(ids(10, "bowman"), [3]);
assert.deepEqual(ids(12, "bowman"), [6]);
assert.deepEqual(ids(15, "bowman"), []);
// the real list: ids once, everything the tile reads is there
const real = JSON.parse(fs.readFileSync(__dirname + "/../../quests.json", "utf8")).q;
assert.equal(new Set(real.map(q => q.id)).size, real.length);
for (const q of real) assert(q.n && q.lv > 1 && q.npc.length === 3 && q.npc[0], q.id);
for (const q of real) assert(!q.npc[1] || fs.existsSync(`${__dirname}/../../maps/npc/${q.npc[1]}.webp`), "no picture of " + q.npc[0]);
console.log("ok");
