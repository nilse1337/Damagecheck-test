const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR='/home/claude/acc-sim', OUT='/home/claude/tr/cells';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const p=await ctx.newPage();
const srv=http.createServer((q,r)=>{let f=path.join(DIR,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(f.endsWith('.js')||f.endsWith('.mjs'))r.setHeader('content-type','text/javascript');if(f.endsWith('.wasm'))r.setHeader('content-type','application/wasm');r.end(d);}});}).listen(8795);
await p.route(/^https?:\/\/(?!localhost)/, r=>r.abort());await p.goto('http://localhost:8795/');await p.waitForTimeout(800);await p.evaluate(()=>window.__tess.start());
const files=fs.readdirSync(DIR+'/ph').filter(f=>/^(1000283|close_|cam_|dbg)/.test(f)&&/\.(jpg|png)$/.test(f)).sort();const meta=[];
for(const f of files){const r=await p.evaluate(async src=>{const bm=await createImageBitmap(await (await fetch(src)).blob());
  let c; if(bm.width>1300){c=window.__shrink(bm,0,0,bm.width,bm.height,2200);} else {c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);}
  window.__tessLog=[];await window.__tess.photo(c);return window.__tessLog.map(x=>({cell:x.cell,psm:x.psm,wl:x.wl,text:x.text.trim(),png:btoa(String.fromCharCode(...x.png))}));},'/ph/'+f);
 r.forEach((x,i)=>{const n=`${f.replace(/\.(jpg|png)$/,'')}_${String(i).padStart(3,'0')}`;fs.writeFileSync(`${OUT}/${n}.png`,Buffer.from(x.png,'base64'));meta.push({n,photo:f,cell:x.cell,psm:x.psm,wl:x.wl,text:x.text});});
 console.log(f,r.length);}
fs.writeFileSync(OUT+'/meta.json',JSON.stringify(meta));await b.close();srv.close();})();
