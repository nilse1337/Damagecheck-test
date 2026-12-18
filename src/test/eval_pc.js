// PC stat-window test (screen share / screenshot path): the pixel reader + the Tesseract double-check + their merge, like the
// live PC scan. Pictures in <siteDir>/pc (debug_photos.sh copies the stat-window pictures of "screen"/"screenshot" reports there
// as dbgHH-MM_photo-N.jpg; add stat_liam_beginner.png from src/testimg). Each one is also read at 0.85×, 1.15× and 1.3× size.
// usage: node eval_pc.js <siteDir>   (siteDir = the build, e.g. /home/claude/acc-sim)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR=process.argv[2]||'/home/claude/acc-sim', PORT=+(process.env.PORT||8767);
const ERIS={level:53,hp:2360,maxHp:2360,mp:929,maxMp:929,exp:105570,expPct:12,fame:66,str:241,dex:71,int:4,luk:4,attackMin:343,attackMax:811,wdef:314,magic:2,mdef:40,accuracy:126,evasion:21,critRate:11,critDamage:122,speed:127,jump:100};
const T77={level:77,hp:1566,maxHp:1566,mp:2858,maxMp:2858,exp:197578,expPct:6,fame:28,str:5,dex:5,int:390,luk:50,attackMin:52,attackMax:70,wdef:161,magic:320,mdef:300,accuracy:152,evasion:21,critRate:7,critDamage:123,speed:100,jump:100}; // Tijgertje123 Lv 77 (report 17 Dec 09-53)
// photo-2 of a screen report is the whole screen at 1600 px wide: its window is too small for the pixel reader, only photo-1 counts
const truth=f=>/^dbg17-07_photo-1\./.test(f)?{name:'xEris',gt:ERIS}:/^dbg09-53_photo-1\./.test(f)?{name:'Tijgertje123',gt:T77}:/^stat_liam/.test(f)?{name:'Liam',gt:{}}:null;
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const srv=http.createServer((q,r)=>{let f=path.join(DIR,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(f.endsWith('.js')||f.endsWith('.mjs'))r.setHeader('content-type','text/javascript');if(f.endsWith('.wasm'))r.setHeader('content-type','application/wasm');r.end(d);}});}).listen(PORT);
p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/^https?:\/\/(?!localhost)/, r=>r.abort());
await p.goto('http://localhost:'+PORT+'/');await p.waitForTimeout(800);await p.evaluate(()=>window.__tess.start());
for(let i=0;i<120&&await p.evaluate(()=>window.__tess.state())!=='ready';i++)await p.waitForTimeout(500);
const files=fs.readdirSync(DIR+'/pc').filter(f=>/\.(jpg|png)$/.test(f)&&truth(f)).sort();let n=0,nm=0,vt=0,vok=0;
for(const f of files)for(const k of [1,0.85,1.15,1.3]){
 const r=await p.evaluate(async([src,k])=>{const bm=await createImageBitmap(await (await fetch(src)).blob());const c=document.createElement('canvas');
  c.width=Math.round(bm.width*k)+(k===1?0:200);c.height=Math.round(bm.height*k)+(k===1?0:150);const x=c.getContext('2d');x.fillStyle='#1e3c1e';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';
  x.drawImage(bm,k===1?0:100,k===1?0:70,Math.round(bm.width*k),Math.round(bm.height*k));
  const got=window.__statLive.read(c,c.width,c.height);const tv=await window.__tessStat.read(got.c,got.res);const m=window.__tessStat.merge(got.res,tv);
  return {name:m.name,pix:got.res.name,tess:tv&&tv.name,values:m.values};},['/pc/'+f,k]);
 const T=truth(f),bad=[];let ok=0;for(const[q,g] of Object.entries(T.gt)){if(r.values[q]===g)ok++;else bad.push(q+'='+r.values[q]);}
 n++;nm+=r.name===T.name;vt+=Object.keys(T.gt).length;vok+=ok;
 console.log(f,'x'+k,'name='+r.name+(r.name===T.name?' ✓':' ✗'),'(pixel '+r.pix+', tess '+r.tess+')',`${ok}/${Object.keys(T.gt).length}`,bad.join(' '));}
console.log(`TOTAL names ${nm}/${n}  values ${vok}/${vt}`);await b.close();srv.close();})();
