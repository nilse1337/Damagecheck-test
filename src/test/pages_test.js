// node src/test/pages_test.js : every page for search engines has its own address, title and description, and only links to pages that exist
const assert = require("assert"), {PAGES} = require("../pages.js"), one = (s, re) => { const m = s.match(re); assert(m, re); return m[1]; }, all = [], known = new Set(["", "monster/", "item/", "map/"]);
for (const [k, [list, L, page]] of Object.entries(PAGES)){
  assert(L.length > 60, k); all.push([k + "/", list()]);
  L.forEach((x, i) => { const u = `${k}/${x.slug}/`; assert(x.slug && !known.has(u), u); known.add(u); all.push([u, page(x, i)]); });
}
for (const re of [/<title>(.*?)<\/title>/, /name="description" content="(.*?)"/, /rel="canonical" href="(.*?)"/]){ const S = new Map(); for (const [u, s] of all){ const v = one(s, re); assert(!S.has(v), `${u} = ${S.get(v)}: ${v}`); S.set(v, u); } }
for (const [u, s] of all){
  assert(!/undefined|NaN|Infinity|\(alt|NiaDB/.test(s), u);
  for (const q of s.matchAll(/<a [^>]*href="([^"]+)"/g)) assert(known.has(new URL(q[1], "https://x/" + u).pathname.slice(1)), `${u} -> ${q[1]}`);
}
for (const m of PAGES.monster[1]){ assert(m.pic, "no picture: " + m.name); assert(m.avoid ? m.acc(m.level, 1) >= m.acc(m.level, .5) : m.acc(m.level, 1) === 0, m.name); }
console.log("ok", Object.entries(PAGES).map(([k, q]) => `${k} ${q[1].length}`).join(", "));
