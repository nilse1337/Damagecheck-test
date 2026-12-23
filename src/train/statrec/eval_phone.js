// phone photos: the current reader (photoStat) and the stat model (statRecRead) side by side → JSON dump
const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR=process.env.DIR||'/home/claude/acc-sim',PORT=+(process.env.PORT||8771),LIST=JSON.parse(fs.readFileSync(process.argv[2])),OUT=process.argv[3],SKIP=!!process.env.NOOLD;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const p=await ctx.newPage();
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);let f=u.startsWith('/f/')?u.slice(2):path.join(DIR,u);if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(f.endsWith('.js')||f.endsWith('.mjs'))r.setHeader('content-type','text/javascript');if(f.endsWith('.wasm'))r.setHeader('content-type','application/wasm');r.end(d);}});}).listen(PORT);
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log('CON',m.text().slice(0,200));});
await p.route(/^https?:\/\/(?!localhost)/, r=>r.abort());await p.goto('http://localhost:'+PORT+'/');await p.waitForTimeout(800);
if(!SKIP)await p.evaluate(()=>window.__tess.start());
const out=[];
for(const it of LIST){
 const r=await p.evaluate(async([src,SKIP])=>{const bm=await createImageBitmap(await (await fetch(src)).blob());const c=window.__shrink(bm,0,0,bm.width,bm.height,2200);
  const t0=performance.now();let o=null;if(!SKIP){try{o=await window.__tess.photo(c);}catch(e){}}const t1=performance.now();
  let n=null;try{n=await window.__statRec.read(c);}catch(e){n={err:String(e)};}const t2=performance.now();
  return {old:o&&{values:o.values,name:o.name,job:o.job},rec:n&&{values:n.values,p:n.p,txt:n.txt,name:n.name,pName:n.pName,job:n.job,pJob:n.pJob,err:n.err},ms:[t1-t0,t2-t1].map(Math.round)};},['/f'+it.path,SKIP]);
 r.id=it.id;out.push(r);console.log(it.id,JSON.stringify(r.ms),r.rec&&r.rec.name,r.rec&&r.rec.err||'');}
fs.writeFileSync(OUT,JSON.stringify(out));await b.close();srv.close();})();
