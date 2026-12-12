// Phone stat-window test: put the build in a folder with ocr/ and the photos in ph/, then: node eval_photos.js <folder> [name-filter]
// Ground truth below is for Niels's 20 photos of Tijgertje123 (kept in the project files, scanner-tests/stat_photos).
// usage: node eval.js <siteDir>   — runs the phone stat reader on every photo in <siteDir>/ph and scores it
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR=process.argv[2]||'/home/claude/acc-sim', ONLY=process.argv[3];
const GT={level:76,hp:1550,maxHp:1550,mp:2831,maxMp:2831,exp:1509247,expPct:53,fame:27,str:5,dex:5,int:385,luk:50,attackMin:52,attackMax:70,wdef:161,magic:317,mdef:299,accuracy:151,evasion:21,critRate:7,critDamage:123,speed:100,jump:100};
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const srv=http.createServer((q,r)=>{let f=path.join(DIR,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(f.endsWith('.js'))r.setHeader('content-type','text/javascript');r.end(d);}});}).listen(8766);
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/^https?:\/\/(?!localhost)/, r=>r.abort());
await p.goto('http://localhost:8766/');await p.waitForTimeout(800);
await p.evaluate(()=>window.__tess.start());
const files=fs.readdirSync(DIR+'/ph').filter(f=>f.endsWith('.jpg')&&(!ONLY||f.includes(ONLY))).sort();
let tot=0,okAll=0,nm=0,jb=0,det=0;
for(const f of files){
 const r=await p.evaluate(async(src)=>{const bm=await createImageBitmap(await (await fetch(src)).blob());
  const shrink=(img,max)=>{const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);return c;};
  const small=shrink(bm,720); let w=null; try{w=window.__tess.win(small);}catch(e){}
  const c=shrink(bm,2200); const t0=performance.now(); const r=await window.__tess.photo(c);
  return {win:w&&{good:w.good,near:w.near,edge:w.edge},values:r&&r.values,name:r&&r.name,job:r&&r.job,jobTxt:r&&r.txt&&r.txt.job,ms:Math.round(performance.now()-t0)};},'/ph/'+f);
 const v=r.values||{};let ok=0;const bad=[];for(const[k,g] of Object.entries(GT)){if(v[k]===g)ok++;else bad.push(k+'='+v[k]);}
 tot+=ok;okAll+=ok===23;nm+=r.name==='Tijgertje123';jb+=r.job==='fpwizard';det+=!!(r.win&&r.win.good);
 console.log(f,`${ok}/23`,'name='+r.name,'job='+r.job,JSON.stringify(r.jobTxt),'win='+JSON.stringify(r.win),r.ms+'ms',bad.join(' '));
}
console.log(`TOTAL values ${tot}/${files.length*23}  perfect ${okAll}/${files.length}  name ${nm}  job ${jb}  camDetect ${det}`);
await b.close();srv.close();})();
