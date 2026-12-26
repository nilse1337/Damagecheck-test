// The level that is sent and saved with a scan (lvScanned, charSend): what the scan read, never what was typed. Needs the readable build of build.py (/tmp/index.full.html); run: node src/test/scanlevel_test.js
const {chromium}=require("playwright"),assert=require("assert"),fs=require("fs");
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1400,height:900}}),sent=[];
const html=fs.readFileSync("/tmp/index.full.html","utf8").replace("\nfunction gearScore(","\nwindow.__ev = c => eval(c);$&");
await c.route("**/*",async r=>{const q=r.request(),u=new URL(q.url()),headers={"access-control-allow-origin":"https://damagecheck.it","access-control-allow-headers":"authorization,content-type"};
 if(u.href==="https://damagecheck.it/")return r.fulfill({body:html,contentType:"text/html"}); if(u.pathname==="/scan.js")return r.fulfill({body:fs.readFileSync("/home/claude/acc-sim/scan.js"),contentType:"text/javascript"});
 if(!u.hostname.endsWith("workers.dev"))return r.abort(); if(q.method()!=="POST")return r.fulfill({status:204,headers}); sent.push([u.hostname.split(".")[0]+u.pathname,q.postData()]); return r.fulfill({headers,json:{ok:true,saved:true}});});
const p=await c.newPage(); p.on("pageerror",e=>{console.log("ERR",e.message);process.exitCode=1}); await p.goto("https://damagecheck.it/"); await p.waitForFunction("window.__ev"); await p.waitForTimeout(800);
const go=async(vals,edit)=>{sent.length=0; await p.evaluate(({vals,edit})=>__ev(`(()=>{ $("welcome")&&$("welcome").classList.remove("on"); IMPW.man=null; IMPW.only="stat"; IMPW.live=false; $("impModal").classList.add("open");
 const cv=document.createElement("canvas"); cv.width=cv.height=20; statShow({values:${JSON.stringify(vals)},name:"Tester",job:"bandit"},cv,1,{job:"bandit",conf:1}); window.__scanDebug={source:"screenshot",photos:[{pic:cv,values:{level:1}}]};
 for(const [k,v] of Object.entries(${JSON.stringify(edit)})) document.querySelector('[data-imp="'+k+'"]').value=v; $("impApply").click(); })()`),{vals,edit}); await p.waitForTimeout(700);
 const s=sent.find(x=>x[0].endsWith("/scan")),d=sent.find(x=>x[0].startsWith("damagecheck-debug")); return {scan:s&&JSON.parse(s[1]),form:d&&JSON.parse(d[1]).data.form,S:await p.evaluate(()=>__ev("({l:S.level,s:S.statWin.scan})"))};};
const V={level:45,str:4,strBase:4,dex:70,dexBase:60,int:4,intBase:4,luk:185,lukBase:177,accuracy:96,attackMin:300,attackMax:700,magic:2,critRate:5,critDamage:120,expPct:10};
let r=await go(V,{}); assert.equal(r.scan.level,45); const sc=r.scan.score; assert(sc>0); assert.equal(r.form.scanLevel,"45");
r=await go(V,{level:80}); assert.deepEqual([r.scan.level,r.scan.score,r.form.level,r.form.scanLevel,r.S.l],[45,sc,"80","45",80]);
r=await go({...V,level:4},{level:45}); assert.deepEqual([r.scan.level,r.form.scanLevel],[45,"45"]);       // misread: from the base stats of the scan
r=await go({...V,level:4},{level:60}); assert.equal(r.scan.level,45);
r=await go({...V,level:undefined,luk:undefined,lukBase:undefined},{level:60,luk:200}); assert.deepEqual([r.scan.level,r.scan.score,r.form.scanLevel],[null,null,""]);
await go(V,{}); await p.evaluate(()=>__ev("S.level=99;renderAll();histSnapshot('x',true);save()")); const g=await p.evaluate(()=>__ev("({sc:scanLv(),snap:HIST.snaps.at(-1).lv+'/'+HIST.snaps.at(-1).scan,pts:lvPoints().map(x=>x.lv),chars:medalChars()})")); console.log(JSON.stringify(g)); assert.equal(g.sc,45); assert.equal(g.snap,"99/45"); assert(!g.pts.includes(99));
// a scanned name starts with a capital, a typed one stays as it is; a look-alike first letter is still found
const nm=man=>p.evaluate(man=>__ev(`(()=>{IMPW.man=${man};IMPW.cr=null;IMPW.manName="xEris";const cv=document.createElement("canvas");cv.width=cv.height=20;statShow({values:{level:45},name:"xEris"},cv,1,{job:"bandit",conf:1});IMPW.man=null;return $("impName").value})()`),man);
assert.equal(await nm(null),"XEris"); assert.equal(await nm('"fill"'),"xEris");
assert.equal(await p.evaluate(()=>__ev(`(async()=>{const old=crAvatar;crAvatar=async n=>n==="Iron"?"pic":null;S.charName="Lron";await crApply();crAvatar=old;return S.charName})()`)),"Iron");
// changed to a small letter on purpose: a new scan, ClassicRank and older saves all keep it
assert.deepEqual(await p.evaluate(()=>__ev(`(async()=>{S.charName="XEris";histSnapshot("x",true);const i=$("inName");i.value="xEris";i.dispatchEvent(new Event("change"));const old=crAvatar;crAvatar=async()=>"pic";await crApply();crAvatar=old;const r=[S.charName,HIST.snaps.at(-1).name];S.charName="Other";return [...r,nameCap("xEris"),nameCap("XEris"),nameCap("new")]})()`)),["xEris","xEris","xEris","xEris","New"]);
await b.close(); console.log("client ok");})().catch(e=>{console.error(e);process.exit(1)});
