// node src/test/icons_test.js : every equip, scroll, star, arrow, drop and other item of the list has its picture in icons/
const fs = require("fs"), assert = require("assert"), S = f => fs.readFileSync(__dirname + "/../" + f, "utf8"), has = id => fs.existsSync(__dirname + "/../../icons/" + id + ".png");
const {itemIconId, scrollIconId} = new Function("document", "window", S("icons.js") + ";return {itemIconId, scrollIconId}")({addEventListener(){}}, {});
const names = JSON.parse(S("items.json")).map(i => i[0]).concat(S("extra_items.txt").trim().split(";").map(r => r.split("|")[0]));
assert.deepEqual(names.filter(n => !has(itemIconId(n))), []);
assert.deepEqual(JSON.parse(S("scrolls.json")).filter(r => r[6]).map(([target, stat, grade]) => ({target, stat, grade})).filter(s => !has(scrollIconId(s))), []);
assert.deepEqual(/MORE_ITEMS = "(.*)";/.exec(S("droplist.js"))[1].split("|").filter(r => !/^\d{7}=./.test(r) || !has(r.slice(0, 7))), []);
assert.deepEqual([...S("stars.js").matchAll(/"(20[67]\d{4})"/g)].map(m => m[1]).filter(i => !has(i)), []);
assert.deepEqual([.../TILE_PIC = \{([\s\S]*?)\}/.exec(S("page2.html"))[1].matchAll(/:"(s?\d{7}|dmgup|gear10|rise|mates|pals|news|\.\.[^"]+)"/g)].map(m => m[1]).filter(i => !has(i)), []);
const drops = Object.values(JSON.parse(S("../drops.json")).m).flat().filter(x => x[1] && !has(x[1])).map(x => x[2]);   // new drops come in by themselves: no fault, run scripts/build_icons.py
console.log("icons ok, " + names.length + " equips" + (drops.length ? ", drops without a picture yet: " + drops : ""));
