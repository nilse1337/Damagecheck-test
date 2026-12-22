// node src/test/quests_test.js : which quests the Next quests tile picks
const fs = require("fs"), assert = require("assert"), src = fs.readFileSync(__dirname + "/../quests.js", "utf8");
const nextQuests = new Function(src.match(/function nextQuests[\s\S]*?\n}/)[0] + "; return nextQuests")();
const Q = [{id:1, lv:10}, {id:2, lv:12, job:["thief"]}, {id:3, lv:12, pre:[1]}, {id:4, lv:12, pre:[3]}, {id:5, lv:15, job:["cleric"]}], ids = (...a) => nextQuests(Q, ...a).map(q => q.id);
assert.deepEqual(ids(9, "thief", "thief"), [1]);
assert.deepEqual(ids(10, "thief", "bandit"), [2, 3]);      // its own level is not "next"; 4 only opens after 3
assert.deepEqual(ids(10, "bowman", "hunter"), [3]);
assert.deepEqual(ids(12, "magician", "cleric"), [5]);
assert.deepEqual(ids(15, "magician", "cleric"), []);
console.log("ok");
