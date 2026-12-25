// node src/test/pages_test.js : every monster page has its own address, title and description, a picture, and links that exist
const assert = require("assert"), {MOBS, mobPage, listPage} = require("../pages.js"), P = MOBS.map(mobPage), one = (s, re) => { const m = s.match(re); assert(m, re); return m[1]; };
assert(MOBS.length > 60); assert.equal(new Set(MOBS.map(m => m.slug)).size, MOBS.length);
for (const re of [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/, /rel="canonical" href="(.*?)"/]) assert.equal(new Set(P.map(s => one(s, re))).size, P.length, re);
const known = new Set(MOBS.map(m => m.slug));
P.forEach((s, i) => { const m = MOBS[i]; assert(m.pic, "no picture: " + m.name); assert(!/undefined|NaN|Infinity|\(alt/.test(s), m.name); for (const q of s.matchAll(/href="\.\.\/([a-z0-9-]+)\/"/g)) assert(known.has(q[1]), q[1]); });
for (const q of listPage().matchAll(/<td><a href="([^"]+)\/"/g)) assert(known.has(q[1]), q[1]);
for (const m of MOBS) assert(m.avoid ? m.acc(m.level, 1) >= m.acc(m.level, .5) : m.acc(m.level, 1) === 0, m.name);
console.log("ok", P.length, "no maps:", MOBS.filter(m => !m.maps.length).map(m => m.name).join(), "| no drops:", MOBS.filter(m => !m.drops.length).map(m => m.name).join());
