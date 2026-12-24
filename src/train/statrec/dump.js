// node dump.js list.json outdir [pc|read]  (read: also the model's text + certainty per strip)  -> strips via statRec (fit + strips); pc: also PC-reader labels
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR=process.env.SITE||'/home/claude/acc-sim', LIST=JSON.parse(fs.readFileSync(process.argv[2])), OUT=process.argv[3], PC=process.argv[4]==='pc', READ=process.argv[4]==='read', PORT=8600+Math.floor(Math.random()*90);
fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);let f=u.startsWith('/f/')?u.slice(2):path.join(DIR,u);if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(f.endsWith('.js')||f.endsWith('.mjs'))r.setHeader('content-type','text/javascript');if(f.endsWith('.wasm'))r.setHeader('content-type','application/wasm');r.end(d);}});}).listen(PORT);
await p.route(/^https?:\/\/(?!localhost)/, r=>r.abort());await p.goto('http://localhost:'+PORT+'/');await p.waitForTimeout(800);
if(PC){await p.evaluate(()=>window.__tess.start());for(let i=0;i<120&&await p.evaluate(()=>window.__tess.state())!=='ready';i++)await p.waitForTimeout(500);}
const meta=[];
for(const it of LIST){
 let r;try{r=await p.evaluate(async([src,pc,rd])=>{const bm=await createImageBitmap(await (await fetch(src)).blob());
  let c; if(bm.width>2300||bm.height>2300){c=window.__shrink(bm,0,0,bm.width,bm.height,2200);} else {c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);}
  const o={};
  if(pc){try{const got=window.__statLive.read(c,c.width,c.height);const tv=await window.__tessStat.read(got.c,got.res);const m=window.__tessStat.merge(got.res,tv);o.values=m.values;o.name=m.name;o.job=typeof m.job==='string'?m.job:(window.detectJob?null:null);o.pjob=got.res&&got.res.job;}catch(e){o.err=String(e);}}
  let f;if(rd){const rr=await window.__statRec.read(c);if(rr){f=rr.fit;o.txt=rr.txt;o.tp=rr.tp;}}else f=window.__statRec.fit(c);if(!f){o.strips=[];return o;}o.score=f.score;o.corners=f.corners;
  const st=window.__statRec.strips(c,f);o.strips=Object.entries(st).map(([k,s])=>({k,png:s.toDataURL('image/png').split(',')[1]}));return o;},['/f'+it.path,PC,READ]);}catch(e){console.log('FAIL',it.id,String(e).slice(0,100));continue;}
 const st=r.strips.map(x=>{const n=`${it.id}__${x.k}.png`;fs.writeFileSync(path.join(OUT,n),Buffer.from(x.png,'base64'));return {k:x.k,f:n};});
 meta.push(Object.assign({},it,{values:r.values,name:r.name,score:r.score,corners:r.corners,strips:st,err:r.err,txt:r.txt,tp:r.tp}));
 if(meta.length%20===0)console.log(meta.length,it.id);}
fs.writeFileSync(path.join(OUT,'meta.json'),JSON.stringify(meta,null,1));console.log('done',meta.length);await b.close();srv.close();})();
