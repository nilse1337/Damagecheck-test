// node fit.js list.json outdir : fit + strips, overlay pictures
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR='/home/claude/acc-sim', LIST=JSON.parse(fs.readFileSync(process.argv[2])), OUT=process.argv[3], PORT=8700+Math.floor(Math.random()*90);
fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log('CE',m.text().slice(0,200));});
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);let f=u.startsWith('/f/')?u.slice(2):path.join(DIR,u);if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(f.endsWith('.js'))r.setHeader('content-type','text/javascript');r.end(d);}});}).listen(PORT);
await p.route(/^https?:\/\/(?!localhost)/, r=>r.abort());await p.goto('http://localhost:'+PORT+'/');await p.waitForTimeout(800);if(process.env.COARSE)await p.evaluate(()=>window.__fitOpt={coarse:1});
const meta=[];
for(const it of LIST){
 const r=await p.evaluate(async src=>{const bm=await createImageBitmap(await (await fetch(src)).blob());
  let c; if(bm.width>2300||bm.height>2300){c=window.__shrink(bm,0,0,bm.width,bm.height,2200);} else {c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);}
  const t0=performance.now();const f=window.__statRec.fit(c,window.__fitOpt);const t1=performance.now();if(!f)return {ms:t1-t0};
  const st=window.__statRec.strips(c,f);const t2=performance.now();
  const ov=document.createElement('canvas');const k=Math.min(1,900/c.width);ov.width=c.width*k;ov.height=c.height*k;const x=ov.getContext('2d');x.drawImage(c,0,0,ov.width,ov.height);
  x.strokeStyle='#0f0';x.lineWidth=2;const F=window.__statRec.fields;const mp=(H,a,b)=>{const z=H[6]*a+H[7]*b+1;return [(H[0]*a+H[1]*b+H[2])/z*k,(H[3]*a+H[4]*b+H[5])/z*k];};
  const BL=['attack','wdef','magic','mdef','accuracy','evasion','critRate','critDamage','speed','jump'],KH=['str','dex','int','luk'];for(const [kk,r0] of Object.entries(F)){const dd=(f.colDx||{})[KH.includes(kk)?'kh':BL.includes(kk)?'blue':'pink']||0;const r=[r0[0]+dd,r0[1],r0[2]+dd,r0[3]];x.beginPath();[[r[0],r[1]],[r[2],r[1]],[r[2],r[3]],[r[0],r[3]]].forEach((q,i)=>{const [u,v]=mp(f.H,...q);i?x.lineTo(u,v):x.moveTo(u,v);});x.closePath();x.stroke();}
  return {dx:f.colDx,ms:[t1-t0,t2-t1],score:f.score,coarse:f.coarse,ov:ov.toDataURL('image/jpeg',0.8).split(',')[1],strips:Object.entries(st).map(([k,s])=>({k,png:s.toDataURL('image/png').split(',')[1]}))};},'/f'+it.path);
 if(r.ov)fs.writeFileSync(path.join(OUT,it.id+'_ov.jpg'),Buffer.from(r.ov,'base64'));
 const st=(r.strips||[]).map(x=>{const n=`${it.id}__${x.k}.png`;fs.writeFileSync(path.join(OUT,n),Buffer.from(x.png,'base64'));return {k:x.k,f:n};});
 meta.push({id:it.id,path:it.path,score:r.score,strips:st});
 console.log(it.id,JSON.stringify(r.dx),JSON.stringify(r.ms),r.score&&r.score.toFixed(3),r.coarse&&r.coarse.toFixed(3));}
fs.writeFileSync(path.join(OUT,'meta.json'),JSON.stringify(meta,null,1));await b.close();srv.close();})();
