// node gtrain.js cells.json cv|build out.txt
const fs=require('fs');const src=fs.readFileSync(''+__dirname+'/../../glyph.js','utf8').replace('window.__glyph = GLYPH;','');
const GLYPH=new Function(src+';return GLYPH;')();
const C=JSON.parse(fs.readFileSync(process.argv[2]));const MODE=process.argv[3]||'cv';
const GW=8,GH=12,NF=GW*GH+3;
for(const c of C){const b=Buffer.from(c.bits,'base64');const m=new Uint8Array(c.W*c.H);for(let i=0;i<m.length;i++)m[i]=(b[i>>3]>>(7-(i&7)))&1;c.m=m;}
function runsInfo(m,W){const H=m.length/W,col=new Uint16Array(W);for(let y=0;y<H;y++)for(let x=0;x<W;x++)col[x]+=m[y*W+x];
 const runs=[];for(let x=0;x<W;){if(col[x]){const a=x;while(x<W&&col[x])x++;runs.push([a,x-1]);}else x++;}if(!runs.length)return null;
 const ext=[],tops=[];for(const[a,b] of runs){let y0=-1,y1=-1;for(let y=0;y<H;y++){let on=false;for(let x=a;x<=b;x++)if(m[y*W+x]){on=true;break;}if(on){if(y0<0)y0=y;y1=y;}}ext.push(y1-y0+1);tops.push(y0);}
 const Hd=Math.max(...ext),ts=tops.slice().sort((p,q)=>p-q),n=ts.length;return {runs,Hd,t:(ts[(n-1)>>1]+ts[n>>1])/2};}
// boot: simple runs when count matches
let S=[];for(const c of C){if(!c.lab)continue;const R=runsInfo(c.m,c.W);if(R&&R.runs.length===c.lab.length)R.runs.forEach(([a,b],i)=>{const f=GLYPH.feats(c.m,c.W,a,b,R.Hd,R.t);if(f)S.push({g:c.g,ch:c.lab[i],v:f});});}
console.log('boot',S.length);
// DP pieces with the current templates (re-implemented to get positions)
function pieces(c){const R=runsInfo(c.m,c.W);if(!R)return null;const out=[];
 for(const[a0,b0] of R.runs){const memo=new Map();const best=(a,b,dep)=>{const k=a*1e5+b;if(memo.has(k))return memo.get(k);const f=GLYPH.feats(c.m,c.W,a,b,R.Hd,R.t);
  const d=GLYPH.readMask?nnD(f):0;let res=[d,[[a,b]]];if(dep<3&&b-a+1>R.Hd*0.7)for(let x=a+Math.floor(R.Hd*0.25);x<=b-Math.floor(R.Hd*0.25);x++){const l=best(a,x,dep+1),r=best(x+1,b,dep+1),tot=l[0]+r[0]+6;if(tot<res[0])res=[tot,l[1].concat(r[1])];}memo.set(k,res);return res;};
  out.push(...best(a0,b0,0)[1]);}return {R,out};}
let TT=[];function nnD(f){let bd=Infinity;for(const t of TT){let d=0;for(let i=0;i<NF;i++){const e=t.v[i]-f[i];d+=e*e;if(d>=bd)break;}if(d<bd)bd=d;}return bd;}
function setT(a){TT=a;GLYPH.setTemplates(a);}
function protos(S,k=24){const by={};for(const s of S)(by[s.ch]=by[s.ch]||[]).push(s.v);const P=[];let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(const ch of Object.keys(by).sort()){const A=by[ch];const kk=Math.min(k,Math.max(1,Math.floor(A.length/3)));const idx=[...A.keys()].sort(()=>rnd()-0.5).slice(0,kk);let Cc=idx.map(i=>Float32Array.from(A[i]));
  for(let it=0;it<15;it++){const sum=Cc.map(()=>new Float32Array(NF)),cnt=new Array(kk).fill(0);for(const v of A){let bi=0,bd=Infinity;Cc.forEach((cc,j)=>{let d=0;for(let i=0;i<NF;i++){const e=cc[i]-v[i];d+=e*e;}if(d<bd){bd=d;bi=j;}});cnt[bi]++;for(let i=0;i<NF;i++)sum[bi][i]+=v[i];}
   Cc=Cc.map((cc,j)=>cnt[j]?sum[j].map(x=>x/cnt[j]):cc);}
  for(const cc of Cc){const q=new Float32Array(NF);for(let i=0;i<GW*GH;i++)q[i]=Math.max(0,Math.min(9,Math.round(cc[i]*9)))/9;for(let i=GW*GH;i<NF;i++)q[i]=Math.round(cc[i]*100)/100;P.push({ch,v:q});}}
 return P;}
// round 2: DP-segmented labelled cells with bootstrap templates (raw samples)
setT(S.map(s=>({ch:s.ch,v:s.v})));
const S2=[];for(const c of C){if(!c.lab)continue;const p=pieces(c);if(p&&p.out.length===c.lab.length)p.out.forEach(([a,b],i)=>{const f=GLYPH.feats(c.m,c.W,a,b,p.R.Hd,p.R.t);if(f)S2.push({g:c.g,ch:c.lab[i],v:f});});}
console.log('round2',S2.length);
const K=+(process.env.K||24);
if(MODE==='cv'){const res=[];let lab=0,labok=0;
 for(const g of [...new Set(C.map(c=>c.g))]){setT(protos(S2.filter(s=>s.g!==g),K));
  for(const c of C){if(c.g!==g)continue;const r=GLYPH.readMask(c.m,c.W,process.env.NOF?undefined:c.k);c.glyph=r.text;c.gd=r.d.length?Math.max(...r.d):0;if(c.lab){lab++;labok+=r.text===c.lab;}res.push({f:c.f,k:c.k,text:c.text,glyph:c.glyph,gd:c.gd,gt:c.gt,lab:c.lab});}}
 console.log('labelled exact',labok,'/',lab);fs.writeFileSync('/tmp/gl/cv.json',JSON.stringify(res));}
else{const P=protos(S2,K);fs.writeFileSync(process.argv[4],P.map(p=>p.ch+'|'+p.v[GW*GH].toFixed(2)+'|'+p.v[GW*GH+1].toFixed(2)+'|'+p.v[GW*GH+2].toFixed(2)+'|'+Array.from(p.v.slice(0,GW*GH),x=>Math.round(x*9)).join('')).join(';'));console.log('protos',P.length);}
