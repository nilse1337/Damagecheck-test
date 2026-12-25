// node src/test/share_test.js : an address with windows and filters is read back as it was written
const fs = require("fs"), assert = require("assert"), {shareRead, shareWrite} = new Function(fs.readFileSync(__dirname + "/../share.js", "utf8") + ";return {shareRead, shareWrite}")();
const W = [{k:"map", id:"010001010"}, {k:"mob", id:"m7"}, {k:"item", id:"413"}], h = shareWrite("maps", W, new URLSearchParams({q:"a&b #1", "f.lo":20}));
assert.equal(h, "#maps/map-010001010/mob-7/item-413?q=a%26b+%231&f.lo=20");
const r = shareRead(h); assert.equal(r.tab, "maps"); assert.deepEqual(r.wins, W); assert.equal(r.p.get("q"), "a&b #1");
assert.equal(shareWrite("mobs", [], new URLSearchParams()), ""); assert.equal(shareWrite("mobs", [{k:"mob", id:"c12x"}], new URLSearchParams()), "");
for (const x of ["", "#calc", "#gear", "#char/windia/Abc", "#profile", "#dcauth=x", "#maps/map-<b>", "#monsters/mob-7x"]) assert.equal(shareRead(x), null, x);
console.log("ok");
