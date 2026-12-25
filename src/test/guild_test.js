// node src/test/guild_test.js : your place in the guild, the members near your level and the guilds you can join
const fs = require("fs"), assert = require("assert"), src = fs.readFileSync(__dirname + "/../guild.js", "utf8");
const {guildRank, guildMe, guildOpen} = new Function(src.match(/function guildRank[\s\S]*?\n}\nconst GUILD_CLS.*\nconst guildOpen.*/)[0] + "; return {guildRank, guildMe, guildOpen}")();
const M = [["Me", 40], ["Aa", 50], ["Bb", 42], ["Cc", 40], ["Dd", 10], ["Ee", 0]], r = guildRank(M, "me", 45);   // your own level comes from the page, 86Hub's may be older
assert.equal(r.place, 2); assert.equal(r.avg, 37); assert.deepEqual(r.near.map(m => m[0]), ["Bb", "Aa", "Cc", "Dd"]);
assert.deepEqual(guildRank([["Aa", 3, "Page"], ["Bb", 4, "Cleric"], ["Cc", 5, "Cleric"]], "Me", 5).job, ["Cleric", 2]);
assert.equal(guildRank([["Me", 5]], "Me", 5).place, 1);
assert.deepEqual(guildMe([["Me", 40, "Cleric", "Officer"], ["Aa", 50, "Cleric", "Member"], ["Bb", 47, "Page", "Officer"], ["Cc", 30, "Cleric", "Officer"]], "me", 45), {job:"Cleric", jobN:3, jobPlace:2, sameRank:2, up:["Bb", 47, "Page", "Officer"]});
assert.equal(guildMe([["Me", 5, "Page", "Master"]], "Me", 5).up, undefined);
assert.deepEqual(guildOpen([{id:1, lv:50, n:9}, {id:2, n:80}, {id:3, lv:30, n:5}, {id:4, lv:30, n:7, jobs:["Rogue"]}, {id:5, n:9, jobs:["Archer"]}], 40, "thief").map(g => g.id), [4, 3, 2]);
const tint = new Function(src.match(/const GUILD_TINT[\s\S]*?\n}/)[0] + "; return guildTint")(), px = (...L) => L.flatMap(([c, n]) => Array(n).fill([...c, 255]).flat());   // the colour of the shield
assert.deepEqual(tint(px([[0, 0, 0], 57], [[34, 34, 34], 43], [[85, 85, 85], 19], [[255, 187, 0], 4], [[204, 153, 0], 4])), [255, 187, 0]);   // EightySix: black, grey and a little gold
assert.deepEqual(tint(px([[0, 0, 0], 90], [[120, 120, 120], 9], [[200, 200, 200], 3])), [120, 120, 120]); assert.deepEqual(tint(px([[0, 0, 0], 9])), [110, 110, 110]); assert.deepEqual(tint(px([[255, 255, 255], 9])), [235, 235, 235]);
assert.deepEqual(tint(px([[200, 0, 10], 5], [[200, 10, 0], 5], [[0, 0, 200], 8])), [200, 0, 10]);   // two reds count together
const rim = new Function(src.match(/function guildRim[\s\S]*?\n}/)[0] + "; return guildRim")(), R = []; for (let r = 0; r < 256; r += 17) for (let g = 0; g < 256; g += 17) for (let b = 0; b < 256; b += 17) R.push(rim([r, g, b]));   // all colours emblems are made of
assert.equal(new Set(R).size, R.length); assert.equal(rim([255, 187, 0]), rim([255, 187, 0])); assert(!/NaN/.test(R.join()));
const rows = new Function(src.match(/function rivalRows[\s\S]*?\n}/)[0] + "; return rivalRows")(), RG = [..."ABCDEFG"].map(name => ({name})), pl = (L, M, n) => rows(L, M, n).rows.map(g => (g.place || "-") + g.name + (g.you ? "*" : "")).join(" ");   // rival guilds: top 5
assert.equal(pl(RG, [], "b"), "1A 2B* 3C 4D 5E"); assert.equal(pl(RG, [], "G"), "1A 2B 3C 4D 5E 7G*"); assert.equal(rows(RG, [], "G").own.place, 7);
assert.equal(pl(RG.slice(0, 2), RG.slice(2), "G"), "1A 2B -C -D -E -G*"); assert.equal(rows(RG.slice(0, 2), RG.slice(2), "G").own, null); assert.equal(pl(RG.slice(0, 1), [], null), "1A"); assert.deepEqual(rows([], [], "D"), {own:null, rows:[]});
console.log("ok");
