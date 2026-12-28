/* The item tooltip of the game itself, for the pictures in Most useful upgrades: the item as it is once the suggested scrolls all worked.
   Sizes, colours and the pixel letters come from screenshots of the game at normal size (1 pixel there = 1 pixel here). */
// pixel letters, 7 rows of bits: the six REQ lines, the digits [width, rows], the job tags [x, width, rows]
const MT_REQ = ["1e7ce083e880.114110820881.114110820880.11795083c880.1e4130820501.114120820500.117cd0fbe200","1e7ce07bef00.114110808881.114110808880.117950708880.1e4130088f01.114120088880.117cd0f08880","1e7ce0f3e880.1141108a0881.1141108a0500.1179508bc200.1e41308a0501.1141208a0880.117cd0f3e880","1e7ce0722f80.114110222201.114110232200.11795022a200.1e4130226201.114120222200.117cd0722200","1e7ce0822880.114110822901.114110822a00.117950822e00.1e4130822901.114120822880.117cd0f9c880","1e7ce0f9c880.114110822d81.114110822a80.117950f3e880.1e4130822881.114120822880.117cd0822880"];
const MT_DIG = [[5,"e.11.11.11.11.11.e"],[3,"6.2.2.2.2.2.7"],[5,"1e.1.1.6.8.10.1f"],[5,"1e.1.1.e.1.1.1e"],[5,"1.3.5.9.1f.1.1"],[5,"1f.10.10.1e.1.1.1e"],[5,"e.11.10.1e.11.11.e"],[5,"1f.1.2.4.8.8.8"],[5,"e.11.11.e.11.11.e"],[5,"e.11.11.f.1.11.e"]];
const MT_JOB = [[12,47,"1e7ce5145f78.114115145044.114105965044.1e7935555e78.11411534d050.114115145048.1e7ce5145f44"],[61,43,"124e79e4e78.12514515144.12514515144.125f79e5178.12515145150.12514925148.d914514e44"],[106,45,"4138e4e4e44.63451515144.55450505164.497d3505f54.4145150514c.41451515144.4144e4e5144"],[153,43,"1e392504e44.1145258d144.11452555164.1e452525f54.1145250514c.11452505144.1e38d905144"],[198,30,"fa2bef8.222a080.222a080.23ebcf0.222a080.222a080.222be80"]];
const mtBits = (rows, w, x, y) => rows.split(".").map((r, j) => [...BigInt("0x" + r).toString(2).padStart(w, "0").matchAll(/1+/g)].map(m => `M${x + m.index} ${y + j}h${m[0].length}v1h-${m[0].length}z`).join("")).join("");
const MT_SPEED = n => n <= 3 ? "Very Fast" : n <= 5 ? "Fast" : n === 6 ? "Average" : "Slow";
const MT_STATS = [["str","STR"],["dex","DEX"],["int","INT"],["luk","LUK"],["hp","MaxHP"],["mp","MaxMP"],["watk","Weapon Attack"],["matk","Magic Attack"],["wdef","Weapon Def."],["mdef","Magic Def."],["acc","Accuracy"],["avoid","Evasion"],["speed","Speed"],["jump","Jump"],["critRate","Critical Rate"],["critDamage","Critical Damage"]];
/* what the game writes under the stats, and the few items that ask for fame (maplestory.io, MCW 3.1) */
const MT_CAVE = "Antennae modeled after the cave fairies, ", MT_ROBE = "If worn inside the hotel sauna, HP and MP recovery rates are increased by 1.5x.";
const MT_DESC = {"Blue Sauna Robe":MT_ROBE, "Red Sauna Robe":MT_ROBE, "Faded Maple Leaf Earrings":"A maple leaf-shaped earring believed to have been used by an adventurer long ago. It has faded with the passage of time.",
  "Blossom Antennae":MT_CAVE + "blushing pink like a flower bud about to bloom.", "Moonlight Antennae":MT_CAVE + "shimmering silver like moonlight.", "Sprout Antennae":MT_CAVE + "curling up like a fresh green sprout.", "Moss Antennae":MT_CAVE + "soft and green like the moss of Forgotten Hollow."};
const MT_FAME = n => /^(Bronze|Brown|Green) Aroa Boots$|^Old Wisconsin$/i.test(n) ? 10 : /^(Ice|Sandblasted) Jeans$|Ankle-Strap Sandals$|Whitebottom Boots$/i.test(n) ? 20 : 0;
/* a row of Most useful upgrades → its tooltip ("" when there is nothing to show: throwing stars, an item without a name) */
function gameTip(x){
  const own = x.kind === "scroll" ? S.gear[x.slot] : null, it = x.it || (own && ITEMS.find(i => i.name === own.name)); if (!it) return "";
  const id = itemIconId(it.name), base = {...it.st, ...MORE_ST[id]}, n = x.sc ? x.sc.n : 0;
  // what you wear keeps its own numbers; defence and the like only when the scan read them
  const now = own ? {...(own.ex && Object.keys(own.ex).length ? own.ex : Object.fromEntries(EXSTATS.map(([k]) => [k, base[k] || 0]))), ...own.st} : base;
  const st = n ? addSt(now, x.sc.sc.st, n) : now, plus = (own && own.plus || 0) + n;
  const sex = {104:1, 105:1, 106:1}[id && id.slice(0, 3)] ? ["(M)", "(F)"][id[3]] : "";   // clothes for men or women say so
  const line = (l, v) => `<div class="mtl">${l}: <i>${v}</i></div>`;
  const L = MT_STATS.map(([k, l]) => { const v = Math.round(st[k] || 0), b = base[k] || 0, d = v - b;
    return v || b ? line(l, `${v < 0 ? "" : "+"}${v}</i>${d ? ` (${b} <u${d < 0 ? ' class="lo"' : ""}>${d > 0 ? "+" : ""}${d}</u>)` : ""}<i>`) : ""; }).join("");
  const type = {2:"Outfit", 8:"Earrings"}[it.sub] || SUBTYPES[it.sub].replace("Handed", "handed"), desc = it.sub === 7 ? "Gives a chance to block enemy attacks entirely." : MT_DESC[it.name];
  let on = "", off = "", tagOn = "", tagOff = "";
  [it.lv, ...it.req, MT_FAME(it.name)].forEach((v, i) => { let X = 148, d = mtBits(MT_REQ[i], 45, 94, 32 + i * 12);
    for (const c of String(v)){ const [w, r] = MT_DIG[c]; d += mtBits(r, w, X, 32 + i * 12); X += w + 1; }
    if (v) on += d; else off += d; });
  MT_JOB.forEach(([X, w, r], i) => { const d = mtBits(r, w, X, 112); if (!it.job || i && it.job & 1 << i - 1) tagOn += d; else tagOff += d; });
  const label = `Level ${it.lv}${REQ_KEYS.map((k, i) => it.req[i] ? `, ${REQ_LBL[i]} ${it.req[i]}` : "").join("")}`;
  return `<div class="mtip"><div class="mtn${plus ? " up" : ""}">${esc([it.name, sex, plus ? `(+${plus})` : ""].filter(Boolean).join(" "))}</div><div class="mtp"><img src="icons/${id}.png" alt=""></div>
    <svg width="236" height="129" shape-rendering="crispEdges" role="img" aria-label="${label}"><path fill="#5cf" d="M11 15h1v5h-1zM10 16h3v3h-3zM9 17h5v1h-5z"/><path fill="#5cf" opacity=".85" d="M10 15h1v1h-1zM12 15h1v1h-1zM9 16h1v1h-1zM13 16h1v1h-1zM9 18h1v1h-1zM13 18h1v1h-1zM10 19h1v1h-1zM12 19h1v1h-1z"/>
    <path fill="#fff" d="${on}M6 128h224v1h-224z"/><path fill="#777" d="${off}"/><path fill="#000" opacity=".5" d="${MT_JOB.map(([X, w]) => `M${X} 109h${w}v13h-${w}z`).join("")}"/><path fill="#f60" d="${tagOn}"/><path fill="#765" d="${tagOff}"/></svg>
    ${line("Type", type)}${it.spd ? line("Attack Speed", MT_SPEED(it.spd)) : ""}${L}${{19:line("Knockback Chance", "20%"), 20:line("Knockback Chance", "30%")}[it.sub] || ""}${line("Remaining Enhancements", own ? n ? 0 : own.slots : n ? it.slots - n : it.slots)}${desc ? `<div class="mtd">${esc(desc)}</div>` : ""}</div>`;
}
