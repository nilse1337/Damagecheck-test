// Phone item-tooltip test: the item photos of the debug reports (debug_photos.sh copies them to <siteDir>/phi) through the
// site's photo tooltip reader (photoTip → photoItem, as the item camera does), scored against item_truth.json.
// usage: MOBILE=1 node eval_items.js <siteDir> [name-filter]   (DUMP=file.json saves every read)
const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR=process.argv[2]||'/home/claude/acc-sim', ONLY=process.argv[3], PORT=+(process.env.PORT||8767);
const TRUTH=JSON.parse(fs.readFileSync(path.join(__dirname,'item_truth.json'),'utf8'));
(async()=>{const b=await chromium.launch();const ctx=await b.newContext(process.env.MOBILE?{...devices['Pixel 7']}:{});const p=await ctx.newPage();
const srv=http.createServer((q,r)=>{let f=path.join(DIR,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(f.endsWith('.js')||f.endsWith('.mjs'))r.setHeader('content-type','text/javascript');if(f.endsWith('.wasm'))r.setHeader('content-type','application/wasm');r.end(d);}});}).listen(PORT);
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/^https?:\/\/(?!localhost)/, r=>r.abort());
await p.goto('http://localhost:'+PORT+'/');await p.waitForTimeout(800);
if(process.env.STRAIGHT)await p.evaluate(k=>window.__STR=k,process.env.STRAIGHT);await p.evaluate(()=>window.__tess.start());console.log('mode',await p.evaluate(()=>[window.__tess.state(), typeof TESS!=='undefined'?TESS.mode:'?']));
const files=fs.readdirSync(DIR+'/phi').filter(f=>f.endsWith('.jpg')&&(!ONLY||f.includes(ONLY))&&TRUTH[f]).sort();
let tot=0,max=0,perfect=0,ms=0;const dump=[];
for(const f of files){const T=TRUTH[f];
 const r=await p.evaluate(async src=>{const bm=await createImageBitmap(await (await fetch(src)).blob());
  let c=window.__shrink(bm,0,0,bm.width,bm.height,1400); if(window.__STR){const s2=window.__tess.sphoto(c,+window.__STR);if(s2)c=s2;} const t0=performance.now(); const tv=await window.__tess.tip(c); const pi=window.__tess.item(tv);
  return {ms:Math.round(performance.now()-t0),raw:tv&&tv.raw,plusRead:tv&&tv.plus,g:pi&&pi.g,sure:pi&&pi.sure};},'/phi/'+f);
 const g=r.g||{},chk=[['name',g.name,T.name],['plus',g.plus,T.plus],['slots',g.slots,T.slots]];
 const all={...(g.st||{}),...(g.ex||{})};for(const[k,v] of Object.entries(T.st))chk.push([k,all[k],v]);for(const k of Object.keys(all))if(!(k in T.st)&&all[k])chk.push([k,all[k],undefined]);   // a stat the item hasn't (read from the stat window behind it)
 const bad=chk.filter(([,a,e])=>a!==e);tot+=chk.length-bad.length;max+=chk.length;perfect+=!bad.length;ms+=r.ms;dump.push({f,...r});
 console.log(f,`${chk.length-bad.length}/${chk.length}`,'sure='+r.sure,r.ms+'ms',bad.map(([k,a,e])=>`${k}=${a}(want ${e})`).join(' '),'| '+JSON.stringify((r.raw||'').split('\n')[0]));
}
// the read texts the app sent with the reports (item.read): parse → item, scored the same way (no OCR, so the same on every run)
let rt=0,rm=0;for(const R of TRUTH._reads||[]){const g=await p.evaluate(t=>{const tv=window.__tess.parse(t);tv.raw=t;const pi=window.__tess.item(tv);return pi&&pi.g;},R.read)||{};
 const chk=[['slots',g.slots,R.slots]];if(R.name)chk.push(['name',g.name,R.name]);if(R.plus!==undefined)chk.push(['plus',g.plus,R.plus]);const all={...(g.st||{}),...(g.ex||{})};
 for(const[k,v] of Object.entries(R.st))chk.push([k,all[k],v]);for(const k of Object.keys(all))if(!(k in R.st)&&all[k])chk.push([k,all[k],undefined]);
 const bad=chk.filter(([,a,e])=>a!==e);rt+=chk.length-bad.length;rm+=chk.length;console.log('read',R.from,`${chk.length-bad.length}/${chk.length}`,bad.map(([k,a,e])=>`${k}=${a}(want ${e})`).join(' '));}
if(rm)console.log(`TOTAL read texts ${rt}/${rm}`);
console.log(`TOTAL item fields ${tot}/${max}  perfect ${perfect}/${files.length}  avg ${Math.round(ms/Math.max(1,files.length))}ms`);
if(process.env.DUMP)fs.writeFileSync(process.env.DUMP,JSON.stringify(dump));await b.close();srv.close();})();
