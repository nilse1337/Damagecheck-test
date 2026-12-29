// Phone stat-window test: put the build in a folder with ocr/ and the photos in ph/, then: node eval_photos.js <folder> [name-filter]
// Env: MOBILE=1 emulates a phone (PaddleOCR path), NOD=1 turns the screen-grid filter off, DUMP=file.json saves every read, PORT=n.
// Ground truth below: Tijgertje123 (Niels's photos, scanner-tests/stat_photos, and most debug photos); THR lists the debug photos of Thranduil, SZV those of SeizureVi, ERIS/ERIS2 those of xEris.
// usage: node eval.js <siteDir>   — runs the phone stat reader on every photo in <siteDir>/ph and scores it
const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR=process.argv[2]||'/home/claude/acc-sim', ONLY=process.argv[3];
const GT0={level:76,hp:1550,maxHp:1550,mp:2831,maxMp:2831,exp:1509247,expPct:53,fame:27,str:5,dex:5,int:385,luk:50,attackMin:52,attackMax:70,wdef:161,magic:317,mdef:299,accuracy:151,evasion:21,critRate:7,critDamage:123,speed:100,jump:100};
const THR=/^dbg05-3[1348]_/, GT1={level:17,hp:598,maxHp:598,mp:482,maxMp:482,exp:7110,expPct:64,fame:0,str:12,dex:10,int:4,luk:80,attackMin:31,attackMax:86,wdef:37,magic:2,mdef:1,accuracy:50,evasion:44,critRate:6,critDamage:120,speed:100,jump:100};
const EXP56=/^(exp56_|dbg09-29_)/; // Tijgertje123 after 12 Dec 09:00: EXP 1611861 (56%)
const SZV=/^dbg14-32_/, GT2={level:61,hp:1099,maxHp:1816,mp:289,maxMp:1480,exp:491125,expPct:38,fame:22,str:41,dex:31,int:5,luk:278,attackMin:310,attackMax:592,wdef:214,magic:2,mdef:36,accuracy:122,evasion:117,critRate:27,critDamage:122,speed:135,jump:110};
const gtSzv=f=>({...GT2,...(/photo-1\./.test(f)?{hp:1410}:{}),...(/photo-3\./.test(f)?{attackMin:285,attackMax:567}:{})}); // SeizureVi (report 14-32): HP 1410 on photo 1, Attack 285-567 on photo 3
const ERIS=/^dbg17-07_/, GT3={level:53,hp:2360,maxHp:2360,mp:929,maxMp:929,exp:105570,expPct:12,fame:66,str:241,dex:71,int:4,luk:4,attackMin:343,attackMax:811,wdef:314,magic:2,mdef:40,accuracy:126,evasion:21,critRate:11,critDamage:122,speed:127,jump:100}; // xEris (report 17-07, PC screen share: photo-1 the cut window, photo-2 the whole screen)
const ERIS2=/^dbg18-45_/;
const LV77=/^dbg09-53_/, GT77={...GT0,level:77,hp:1566,maxHp:1566,mp:2858,maxMp:2858,exp:197578,expPct:6,fame:28,int:390,magic:320,mdef:300,accuracy:152}; // Tijgertje123 Lv 77 (report 2026-12-17T09-53, PC screen: photo-1.png the cut window, photo-2 the whole screen) // xEris again (report 18-45, phone photos): Weapon Def 364 (+50) with a buff
const truth=f=>LV77.test(f)?{gt:GT77,name:'Tijgertje123',job:'fpwizard'}:ERIS2.test(f)?{gt:{...GT3,wdef:364},name:'xEris',job:'spearman'}:ERIS.test(f)?{gt:GT3,name:'xEris',job:'spearman'}:SZV.test(f)?{gt:gtSzv(f),name:'SeizureVi',job:'bandit'}:EXP56.test(f)?{gt:{...GT0,exp:1611861,expPct:56},name:'Tijgertje123',job:'fpwizard'}:THR.test(f)?{gt:GT1,name:'Thranduil',job:'thief'}:{gt:GT0,name:'Tijgertje123',job:'fpwizard'};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext(process.env.MOBILE?{...devices['Pixel 7']}:{});const p=await ctx.newPage();
const srv=http.createServer((q,r)=>{let f=path.join(DIR,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(f.endsWith('.js')||f.endsWith('.mjs'))r.setHeader('content-type','text/javascript');if(f.endsWith('.wasm'))r.setHeader('content-type','application/wasm');r.end(d);}});}).listen(+(process.env.PORT||8766));
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/^https?:\/\/(?!localhost)/, r=>r.abort());
await p.goto('http://localhost:'+(process.env.PORT||8766)+'/');await p.waitForTimeout(800);if(process.env.WM)await p.evaluate(m=>{window.__warpMode=m;},process.env.WM);if(process.env.WARP)await p.evaluate(k=>{window.__warp=1;if(+k>1)window.__warpK=+k;},process.env.WARP);
await p.evaluate(()=>window.__tess.start());console.log('mode',await p.evaluate(()=>[window.__tess.state(), typeof TESS!=='undefined'?TESS.mode:'?']));
const files=fs.readdirSync(DIR+'/ph').filter(f=>(f.endsWith('.jpg')||/^dbg.*\.png$/.test(f))&&(!ONLY||f.includes(ONLY))).sort();
let tot=0,okAll=0,nm=0,jb=0,det=0;
for(const f of files){
 const r=await p.evaluate(async([src,NOD])=>{const bm=await createImageBitmap(await (await fetch(src)).blob());
  const shrink=(img,max)=>{const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);return c;};
  const small=shrink(bm,720); let w=null; try{w=await window.__tess.win(small);}catch(e){}
  window.__noDescreen=!!NOD; const t1=performance.now(); const c=window.__shrink(bm,0,0,bm.width,bm.height,2200); const dms=Math.round(performance.now()-t1); const t0=performance.now(); const r=await window.__tess.photo(c);
  return {win:w&&{good:w.good,near:w.near,edge:w.edge},values:r&&r.values,name:r&&r.name,job:r&&r.job,jobTxt:r&&r.txt&&r.txt.job,ms:Math.round(performance.now()-t0),dms,grid:c.__grid};},['/ph/'+f,!!process.env.NOD]);
 const v=r.values||{},T=truth(f);let ok=0;const bad=[];for(const[k,g] of Object.entries(T.gt)){if(v[k]===g)ok++;else bad.push(k+'='+v[k]);}
 tot+=ok;okAll+=ok===23;nm+=r.name===T.name;jb+=r.job===T.job;det+=!!(r.win&&r.win.good);
 (globalThis.dump=globalThis.dump||[]).push({f,values:v,name:r.name,job:r.job});console.log(f,`${ok}/23`,'name='+r.name,'job='+r.job,JSON.stringify(r.jobTxt),'win='+JSON.stringify(r.win),r.ms+'ms','shrink'+r.dms+'ms','grid='+JSON.stringify(r.grid),bad.join(' '));
}
console.log(`TOTAL values ${tot}/${files.length*23}  perfect ${okAll}/${files.length}  name ${nm}  job ${jb}  camDetect ${det}`);
if(process.env.DUMP)fs.writeFileSync(process.env.DUMP,JSON.stringify(globalThis.dump));await b.close();srv.close();})();
