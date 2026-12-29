// the browser part of party_test.js: the character block on the party finder (src/part.js): a new visitor scans there, logs in, and queues with that character
const assert = require("assert"), fs = require("fs"), crypto = require("crypto");
module.exports = async ({db, T, OUT, open, PC, PHONE}) => {
  const id = "88888", IMG = fs.readFileSync(__dirname + "/../testimg/stat_liam_beginner.png", "base64"); T.Hal = "8".repeat(30); await db.prepare("DELETE FROM parties").run();
  await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'discord-Hal', 0, 1)").bind(id).run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T.Hal).digest("base64url"), id, Date.now() + 1e8).run();
  for (const [o, n] of [[PHONE, "tel"], [PC, "pc"]]){
    const p = await open(o), f = p.frameLocator("#blk iframe"), shot = async k => { if (OUT){ await p.waitForTimeout(300); await p.screenshot({path: `${OUT}/blok-${n}-${k}.png`}); } }, full = () => p.evaluate(() => document.getElementById("blk").classList.contains("full")), top = () => p.evaluate(() => { const i = document.querySelector("#blk iframe"); return i.getBoundingClientRect().top + i.contentDocument.getElementById("charbar").getBoundingClientRect().top; });
    await f.locator("#charbar").waitFor(); assert(await f.locator("#summary").isHidden()); assert(await f.locator("body > header").isHidden()); assert(!await full()); await p.waitForTimeout(500); const y = await top();
    await f.locator("#btnNewScan").click(); await f.locator("#impModal.open").waitFor(); await p.waitForFunction(() => document.getElementById("blk").classList.contains("full")); await p.waitForTimeout(300); assert(Math.abs(await top() - y) < 2, "the block stays where it is"); await shot("scan");
    if (n === "pc"){ await p.frames()[1].evaluate(b => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), x => x.charCodeAt(0))], "s.png", {type: "image/png"})); document.body.dispatchEvent(new ClipboardEvent("paste", {clipboardData: d, bubbles: true, cancelable: true})); }, IMG);
      await f.locator("#impResult").waitFor({timeout: 40000}); await p.waitForTimeout(1500); await shot("gelezen"); }
    if (n === "tel"){ await p.context().close(); continue; }
    if (n === "tel"){ await p.keyboard.press("Escape"); await p.context().close(); continue; }
    // through the rest of the import, without equipment
    const NAME = "Halbert"; await f.locator("#impName").fill(NAME); await f.locator("#impNext").click();
    for (let i = 0; i < 6 && await f.locator("#impModal.open").count(); i++){ await f.locator("#impModal button:visible").filter({hasText: /skip|finish|done|no equipment|without|^apply$/i}).last().click({timeout: 4000}).catch(async () => { throw new Error("stuck: " + await f.locator("#impModal").innerText()); }); await p.waitForTimeout(400); }
    await p.waitForFunction(() => !document.getElementById("blk").classList.contains("full")); assert.equal(p.url(), "https://damagecheck.it/party-finder/"); assert.equal(await f.locator("#inName").inputValue(), NAME); await p.waitForTimeout(800); await shot("klaar");
    let row = await db.prepare("SELECT user, level, lvby FROM chars WHERE name = 'halbert'").first(); assert.deepEqual(row, {user: null, level: 1, lvby: "scan"});
    // log in: the scan becomes yours, and it is the character in the form
    await p.evaluate(t => { localStorage.setItem("dc_auth_v1", JSON.stringify({token: t, user: null})); localStorage.setItem("dc_sync_v1", JSON.stringify({first: 1, gone: []})); }, T.Hal); await p.reload(); await p.locator("#char option", {hasText: NAME}).waitFor({state: "attached"}); row = await db.prepare("SELECT user FROM chars WHERE name = 'halbert'").first(); assert.equal(row.user, id);
    // change something in the block, the theme and the world, on either side
    await f.locator(".edb[data-ed=char]").click(); await f.locator(".mstats [data-char=str]").fill("123"); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("msacc-fire-ice-v4")).char.str), 123); await shot("aanpassen"); await f.locator(".edb[data-ed=char]").click();
    await p.locator("#theme").click(); await p.waitForTimeout(700); assert(await f.locator("body.light").count()); await shot("licht"); await p.locator("[data-w=zenith]").click(); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("msacc-fire-ice-v4")).cozyWorld), "zenith"); await p.locator("[data-w=windia]").click();
    await p.getByRole("button", {name: "Training map"}).click(); await p.locator("#pick .opt").first().click(); await p.locator("#send").click(); await p.getByText("Looking for 5 more").waitFor(); await shot("party");
    await f.locator(".partrow a", {hasText: "Gear"}).click(); await p.waitForURL("https://damagecheck.it/#gear"); await p.context().close();
  }
};
