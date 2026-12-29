// the browser part of party_test.js: the rest of the site on the party finder (src/party.js): the header, the styles and the pages stay there; a new visitor scans, logs in, and queues with that character
const assert = require("assert"), fs = require("fs"), crypto = require("crypto");
module.exports = async ({db, T, OUT, open, PC, PHONE}) => {
  const id = "88888", IMG = fs.readFileSync(__dirname + "/../testimg/stat_liam_beginner.png", "base64"), AT = "https://damagecheck.it/party-finder/"; T.Hal = "8".repeat(30); await db.prepare("DELETE FROM parties").run();
  await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'discord-Hal', 0, 1)").bind(id).run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T.Hal).digest("base64url"), id, Date.now() + 1e8).run();
  for (const [o, n] of [[PHONE, "tel"], [PC, "pc"]]){
    const p = await open(o), shot = async k => { if (OUT){ await p.waitForTimeout(300); await p.screenshot({path: `${OUT}/blok-${n}-${k}.png`}); } }, state = () => p.evaluate(() => JSON.parse(localStorage.getItem("msacc-fire-ice-v4")));
    await p.locator("#charbar").waitFor(); await p.locator("#pf-send").waitFor(); assert(await p.locator("#glanceBox").isHidden()); assert(await p.locator("#layoutMain .list").isHidden()); assert(await p.locator("#welcome").isHidden()); assert(await p.locator(".pf-stick").isVisible());
    // every page opens here, also from a link, and style 1 is the green one
    for (const [nav, page, h] of [["navGear", "pageGear", "gear"], ["navHist", "pageHist", "history"], ["navTools", "pageTools", "tools"], ["navCalc", "pageCalc", ""]]){ await p.locator("#" + nav).click(); await p.locator(`#${page}.on`).waitFor(); assert(p.url().startsWith(AT) && (!h || p.url() === AT + "#" + h), p.url()); assert.equal(await p.locator("#pf").isVisible(), !h); }
    await p.locator(".dcbtn").first().click(); await p.locator("[data-dc=profile]").click(); await p.locator("#pageChar.on").waitFor(); assert.equal(p.url(), AT + "#profile"); await p.locator("#navCalc").click();
    const bg = () => p.evaluate(() => getComputedStyle(document.body).getPropertyValue("--bg").trim()); assert.equal(await bg(), "#14201d"); await p.evaluate(() => document.querySelector(".dbgstyle [data-st='5']").click()); assert.notEqual(await bg(), "#14201d"); assert.equal(await p.evaluate(() => localStorage.getItem("msacc-style-party")), "5"); await shot("stijl"); await p.evaluate(() => document.querySelector(".dbgstyle [data-st='1']").click());
    await p.locator("#btnNewScan").click(); await p.locator("#impModal.open").waitFor(); await shot("scan"); if (n === "tel"){ await p.context().close(); continue; }
    await p.evaluate(b => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b), x => x.charCodeAt(0))], "s.png", {type: "image/png"})); document.body.dispatchEvent(new ClipboardEvent("paste", {clipboardData: d, bubbles: true, cancelable: true})); }, IMG);
    await p.locator("#impResult").waitFor({timeout: 40000}); await p.waitForTimeout(1500);
    // through the rest of the import, without equipment
    const NAME = "Halbert"; await p.locator("#impName").fill(NAME); await p.locator("#impNext").click();
    for (let i = 0; i < 6 && await p.locator("#impModal.open").count(); i++){ await p.locator("#impModal button:visible").filter({hasText: /skip|finish|done|no equipment|without|^apply$/i}).last().click({timeout: 4000}).catch(async () => { throw new Error("stuck: " + await p.locator("#impModal").innerText()); }); await p.waitForTimeout(400); }
    assert.equal(await p.locator("#inName").inputValue(), NAME); await p.waitForTimeout(800); assert(p.url().startsWith(AT)); assert.equal(await p.locator(".tour.on").count(), 0);
    let row = await db.prepare("SELECT user, level, lvby FROM chars WHERE name = 'halbert'").first(); assert.deepEqual(row, {user: null, level: 1, lvby: "scan"});
    // log in: the scan becomes yours, and it is the character in the form
    await p.evaluate(t => { localStorage.setItem("dc_auth_v1", JSON.stringify({token: t, user: null})); localStorage.setItem("dc_sync_v1", JSON.stringify({first: 1, gone: []})); }, T.Hal); await p.goto(AT); await p.reload(); await p.locator("#pf-char option", {hasText: NAME}).waitFor({state: "attached"}); row = await db.prepare("SELECT user FROM chars WHERE name = 'halbert'").first(); assert.equal(row.user, id);
    // the site's own switches work on the parties too
    await p.locator("[data-theme-tog]").first().click(); assert(await p.locator("body.light.pfg").count()); await shot("licht"); await p.locator("[data-cozyw=zenith]").first().click(); await p.getByText("No open parties in Zenith").waitFor(); assert.equal((await state()).cozyWorld, "zenith"); await p.locator("[data-cozyw=windia]").first().click(); await p.getByText("Open parties in Windia").waitFor();
    await p.getByRole("button", {name: "Training map"}).click(); await p.locator("#pf-pick [data-sel]").first().dispatchEvent("click"); await p.locator("#pf-send").click(); await p.getByText("You're in the queue").waitFor(); await shot("party");
    await p.locator(".dcbtn").first().click(); await p.locator("[data-dc=out]").click(); await p.locator("#pf-send", {hasText: "Log in with Discord"}).waitFor(); await p.context().close();
  }
};
