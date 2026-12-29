"use strict";
// Usage: node tests/balance-v250.cjs <v2.4.0 project> [count=120]
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
function setup(root){
 const cache=new Map(),ctx=vm.createContext({console,assert,sessionStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v)},document:{getElementById(){return null}},setTimeout(){throw Error("unexpected timer")},clearTimeout(){}});
 for(const f of ["config.js","stats-core.js","poker.js","debug-poker-adapter.js","game.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js","snack/skills.js","snack/engine.js","sweets/skills.js","sweets/engine.js","debug-runner.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});
 return ctx;
}
const ctx=setup(path.resolve(__dirname,".."));
const count=Number(process.argv[2]||8);
const data=vm.runInContext(`(()=>{const out={}, all=BOND_PAIRS.slice(), count=${count};
function one(game,seed,size,rounds,fixed,skills,bonds,j){
 const names=debugNames(fixed,size,debugRng(seed^123456));const k=j%size;const roster=names.slice(k).concat(names.slice(0,k));
 GameStats.clear();GameStats.setBatch(true);debugMatch({game,seed,size,rounds,roster,skills,bonds,joker:true});
 const r=GameStats.getRecords()[0];if(!r?.completed)throw Error('incomplete');return r;
}
function blank(){return {n:0,wins:0,rank:0,rankSq:0,last:0,hit:0}}
function add(a,r,n,kind,title,max){const ranks=GameStats.rankNames(r), rank=ranks[n]??max;a.n++;a.wins+=Number(ranks[n]===1);a.rank+=rank;a.rankSq+=rank*rank;a.last+=Number(rank===max);a.hit+=Number(r.rounds.some(q=>q.events.some(e=>e.kind===kind&&(kind==='bond'?e.title===title:e.name===n))));}
for(const game of Object.keys(GameStats.GAMES)){const size=game==='poker'?4:5, max=game==='bridge'?2:size,rounds=game==='poker'?8:game==='snack'?7:game==='bridge'?1:3;const d=out[game]={on:{},off:{},pairs:{},size,max,rounds};
for(const n of NAMES){for(const mode of ['on','off']){const a=d[mode][n]=blank();for(let j=0;j<count;j++){const r=one(game,93000+j,size,rounds,[n],mode==='on',false,j);add(a,r,n,'skill','',max)}}}
for(const pair of all){BOND_PAIRS.splice(0,BOND_PAIRS.length,pair);const row=d.pairs[pair.id]={};for(const mode of ['on','off']){const a=row[mode]={members:pair.names.map(()=>blank()),hit:0,n:count};for(let j=0;j<count;j++){const r=one(game,98000+j,size,rounds,pair.names,true,mode==='on',j);if(r.rounds.some(q=>q.events.some(e=>e.kind==='bond'&&e.title===pair.title)))a.hit++;pair.names.forEach((n,i)=>add(a.members[i],r,n,'bond',pair.title,max));}}}
BOND_PAIRS.splice(0,BOND_PAIRS.length,...all);console.error(game+' done');}
return out})()`,ctx);console.log('const WIKI_TIER_DATA='+JSON.stringify(data)+';');
