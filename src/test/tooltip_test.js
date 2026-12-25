// node src/test/tooltip_test.js : finding an item tooltip by its white line and orange dots, over a map as dark as the tooltip itself
// Real screenshots hold other players' names, so they don't belong in this repository (project files: scanner-tests/pc_shots)
const fs = require("fs"), assert = require("assert"), g = fs.readFileSync(__dirname + "/../gear.js", "utf8");
const tipByLine = new Function(g.match(/const isTipBg = .*/)[0] + "\n" + g.match(/function tipByLine[\s\S]*?\n}/)[0] + ";return tipByLine")();
function scene(s, o = {}){   // a dark map with the tooltip at (300, 200), s times the game's own size
  const W = 1300, H = 900, d = new Uint8ClampedArray(W * H * 4), box = (x0, y0, w, h, c) => { for (let y = Math.round(y0); y < Math.round(y0 + h); y++) for (let x = Math.round(x0); x < Math.round(x0 + w); x++) d.set([...c, 255], (y * W + x) * 4); };
  box(0, 0, W, H, [20, 28, 40]); if (o.none) box(306, 330, 224, 1, [255, 255, 255]);
  else { box(306, 200 + 128*s, 224*s, s, [255, 255, 255]); if (o.gap) box(400, 200 + 128*s, 2, s, [90, 90, 120]);
    for (let i = 0; i < 6; i++) if (i !== o.lost) box(310, 200 + (143 + 16*i)*s, 3*s, 3*s, [255, 102, 0]); }
  return {width:W, height:H, getContext:() => ({getImageData:() => ({data:d})})};
}
for (const s of [1, 1.4, 2]) for (const o of [{}, {gap:1}, {lost:1}, {lost:3}]){ const b = tipByLine(scene(s, o)), why = s + " " + JSON.stringify(o) + JSON.stringify(b);
  assert(b, why); [[b.x, 299], [b.y, 200], [b.w, 237*s], [b.h, 244*s]].forEach(([a, w]) => assert(Math.abs(a - w) <= 6*s, why)); }
assert.equal(tipByLine(scene(1, {none:1})), null);   // a white line with no dots under it is no tooltip
console.log("tooltip ok");
