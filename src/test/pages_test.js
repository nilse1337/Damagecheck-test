// node src/test/pages_test.js : every page for search engines has its own address, title and description, and only links to pages that exist
const assert = require("assert"), {PAGES, HOLLOW, training, lost, MAP_LINKS} = require("../pages.js"), H = require("../hollow.js"), one = (s, re) => { const m = s.match(re); assert(m, re); return m[1]; }, all = [], known = new Set(["", "monster/", "item/", "map/", "api/", "privacy/", "terms/", "training/", "quester/", "party-finder/"]);
for (const [k, [list, L, page]] of Object.entries(PAGES)){
  assert(L.length > 60, k); all.push([k + "/", list()]);
  L.forEach((x, i) => { const u = `${k}/${x.slug}/`; assert(x.slug && !known.has(u), u); known.add(u); all.push([u, page(x, i)]); });
}
known.add(H.URL); all.push([H.URL, HOLLOW], ["training/", training()]); assert(!lost().includes("canonical") && !/(href|src)="(?!https:)/.test(lost()), "404 works at any depth");
for (const re of [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/, /rel="canonical" href="(.*?)"/]){ const S = new Map(); for (const [u, s] of all){ const v = one(s, re); assert(!S.has(v), `${u} = ${S.get(v)}: ${v}`); S.set(v, u); } }
for (const [u, s] of all){
  const B = JSON.parse(one(s, /ld\+json">(.*?)<\/script>/)).itemListElement; assert(B.length > 1 && B.every(q => q.name && q.item) && B[B.length - 1].item === "https://damagecheck.it/" + u, u + ": breadcrumb");
  assert(!/undefined|NaN|Infinity|\(alt|NiaDB/.test(s), u);
  for (const q of s.matchAll(/<a [^>]*href="(?!https:)([^"]+)"/g)) assert(known.has(new URL(q[1], "https://x/" + u).pathname.slice(1)), `${u} -> ${q[1]}`);
}
for (const m of PAGES.monster[1]){ assert(m.pic, "no picture: " + m.name); assert(m.avoid ? m.acc(m.level, 1) >= m.acc(m.level, .5) : m.acc(m.level, 1) === 0, m.name); }
// Forgotten Hollow map: every road is a portal in the game, no portal between its maps is left out, and every link inside the page leads to something
const onMap = new Set(H.NODES.map(n => n[0])), pair = (a, b) => [a, b].sort().join(), roads = new Set(H.ROADS.map(r => pair(r[0], r[1]))), doors = new Set();
for (const [a, L] of Object.entries(MAP_LINKS)) for (const [b] of L) if (onMap.has(a) && onMap.has(b)) doors.add(pair(a, b));
assert.deepStrictEqual([...roads].sort(), [...doors].sort());
for (const q of HOLLOW.matchAll(/href="#([^"]+)"/g)) assert(q[1] === "all" || HOLLOW.includes(`id="${q[1]}"`), q[1]);
console.log("ok", Object.entries(PAGES).map(([k, q]) => `${k} ${q[1].length}`).join(", "));
