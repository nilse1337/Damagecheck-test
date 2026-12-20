// PC name test on real debug scans: for each report in name_truth.json, the stat window (photo-1) goes through the live PC
// path (pixel reader + Tesseract + merge) and the bar picture (photo-2, the debug picture of the bottom bar) through
// statBarRead + statBarMerge, like statDoubleCheck. Prints the name per report and the total.
// usage: node eval_names.js <siteDir> <damagecheck-debug clone>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR=process.argv[2]||'/home/claude/acc-sim',DBG=process.argv[3],PORT=+(process.env.PORT||8776);
const T=JSON.parse(fs.readFileSync(path.join(__dirname,'name_truth.json')));
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const file=u=>u.startsWith('/dbg/')?path.join(DBG,'reports',decodeURIComponent(u.slice(5))):path.join(DIR,decodeURIComponent(u));
const srv=http.createServer((q,r)=>{let f=file(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(/\.m?js$/.test(f))r.setHeader('content-type','text/javascript');if(f.endsWith('.wasm'))r.setHeader('content-type','application/wasm');r.end(d);}});}).listen(PORT);
p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
await p.goto('http://localhost:'+PORT+'/');await p.waitForTimeout(800);await p.evaluate(()=>window.__tess.start());
for(let i=0;i<120&&await p.evaluate(()=>window.__tess.state())!=='ready';i++)await p.waitForTimeout(500);
let ok=0,n=0;
for(const [key,name] of Object.entries(T)){const d=path.join(DBG,'reports',key);if(!fs.existsSync(d))continue;
 const p1=fs.readdirSync(d).find(f=>/^photo-1\./.test(f)),p2=fs.existsSync(path.join(d,'photo-2.jpg'))?'photo-2.jpg':null;if(!p1)continue;
 const r=await p.evaluate(async([src,bsrc])=>{const load=async s=>{const bm=await createImageBitmap(await (await fetch(s)).blob());const c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);return c;};
  const c=await load(src);const got=window.__statLive.read(c,c.width,c.height);const tv=await window.__tessStat.read(got.c,got.res);const m0=window.__tessStat.merge(got.res,tv);
  let bar=null;if(bsrc){const bc=await load(bsrc);const cc=document.createElement('canvas');cc.width=bc.width;cc.height=Math.round(bc.height*0.62);cc.getContext('2d').drawImage(bc,0,0);bar=await window.__statBar.read(cc);}
  const m=window.__statBar.merge(m0,got.res,tv,bar,got.c);return {name:m.name,pix:got.res.name,nN:got.res.nameN,tess:tv&&tv.name,bar:bar&&bar.name};},['/dbg/'+key+'/'+p1,p2?'/dbg/'+key+'/'+p2:null]);
 n++;ok+=r.name===name;console.log(key,name,'=>',r.name,r.name===name?'✓':'✗','| pixel',r.pix+(r.nN?' (font size)':''),'| tess',r.tess,'| bar',r.bar);}
console.log(`NAMES ${ok}/${n}`);await b.close();srv.close();})();
