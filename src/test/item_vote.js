// itemVote (gear.js): the live item camera's majority over repeated reads of one item. usage: node item_vote.js [srcDir]
const fs=require('fs'),path=require('path');const src=fs.readFileSync(path.join(process.argv[2]||path.join(__dirname,'..'),'gear.js'),'utf8');
const GSTATS=JSON.parse(src.match(/const GSTATS = (\[.*?\]);/)[1]);
const {itemReal,itemVote}=new Function('GSTATS',src.slice(src.indexOf('function itemReal'),src.indexOf('function gearFromTip'))+';return {itemReal,itemVote};')(GSTATS);
let ok=0,n=0;const eq=(a,b,m)=>{n++;if(JSON.stringify(a)===JSON.stringify(b))ok++;else console.log('FAIL',m,JSON.stringify(a),'want',JSON.stringify(b));};
// 12 Dec, Mystic Shield: a sure read (MDef 43), then reads that caught only the name (MDef filled in as the list's 42)
const good={name:'Mystic Shield',st:{},ex:{wdef:20,mdef:43},slots:7},nm={name:'Mystic Shield',st:{},ex:{wdef:20,mdef:42},slots:7,unsure:true,unsureKeys:['wdef','mdef']};
let R=[itemReal(good)],g;for(const r of [nm,nm,good,nm]){R.push(itemReal(r));g=itemVote(R,r);eq(g.ex,{wdef:20,mdef:43},'shield ex');eq(!!g.unsure,false,'shield sure');}
g=itemVote([itemReal(nm)],nm);eq(g.ex,{wdef:20,mdef:42},'only filled');eq(g.unsureKeys,['wdef','mdef'],'only filled unsure');
const s1={name:'X',st:{int:8},ex:{},slots:0},s2={name:'X',st:{int:8,luk:3},ex:{},slots:0};
eq(itemVote([itemReal(s1),itemReal(s1),itemReal(s2)],s2).st,{int:8},'stray dropped');
const a={name:'X',st:{matk:20},ex:{},slots:0},b={name:'X',st:{matk:26},ex:{},slots:0};
eq(itemVote([itemReal(a),itemReal(b),itemReal(a)],a).st,{matk:20},'majority');
console.log(`item_vote ${ok}/${n}`);process.exit(ok===n?0:1);
