// node src/test/mapcheck_test.js : every monster, class and level (10 to 100): no EXP or mesos per hour that nobody could earn with that monster alone, and none of players more than 10 levels higher, whatever the tracker says that day
const fs=require('fs'),path=require('path'),assert=require('assert'),D=path.join(__dirname,'..'),rd=f=>fs.readFileSync(path.join(D,f),'utf8'),el={addEventListener(){}};
const T=new Function('window','document','localStorage','jobOf','RR',[rd('raw.js'),rd('logic.js'),rd('mapspawns.js'),'return {S,EXPR,RAW,monsters,mobMap,mapExpRate,mapMesoRate,mobMesos,killsPerHour,mesosPerHour,trainPlan}'].join('\n'));
let cls;const RR={type:'phys',sk:{},at:{mobs:1}},A=T({...el,requestIdleCallback(){}},el,{getItem:()=>null},()=>({cls,label:cls,sub:''}),RR);
A.EXPR.d=JSON.parse(fs.readFileSync(process.argv[2]||path.join(D,'../exprates.json'),'utf8'));A.EXPR.st='ok';
let n=0,maps=0,topE=0,topM=0;const L=A.monsters().filter(e=>!e.isBoss&&!e.isPQ);
for(cls of ['warrior','magician','bowman','thief'])for(let lv=10;lv<=100;lv+=5){A.S.level=lv;
 for(const e of L){const m=A.mobMap(e);if(!m)continue;const x=A.mapExpRate(m),r=A.mapMesoRate(m),mz=A.mobMesos(e).avg;n++;if(x||r)maps++;
  for(const mobs of [1,6])for(const ko of [1,3]){RR.at.mobs=mobs;const p=A.trainPlan(e),kE=(x?x.exp:e.exp*A.killsPerHour(e,ko,p))/e.exp,kM=(r?r.mesos:A.mesosPerHour(e,ko,p))/mz,at=`${e.name}, ${cls} ${lv}, ${m.map}: `;
   topE=Math.max(topE,kE);topM=Math.max(topM,kM);
   assert(kE<=2200,at+Math.round(kE)+' kills an hour');assert(kM<=1300,at+Math.round(kM)+' looted an hour');}
  assert(!(x&&x.lv>lv+10||r&&r.lv>lv+10),`${e.name}, ${cls} ${lv}: a number of far higher players`);}}
console.log(`${L.length} monsters, ${n} numbers checked, ${maps} from tracked maps; at most ${Math.round(topE)} kills and ${Math.round(topM)} looted an hour`);console.log('ok');
