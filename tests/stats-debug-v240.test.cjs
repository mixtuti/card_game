"use strict";
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const cache=new Map(),storage={getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v)};
const ctx=vm.createContext({console,assert,sessionStorage:storage,document:{getElementById(){return null}},setTimeout(){throw Error("unexpected real timer")},clearTimeout(){}});
const files=["config.js","stats-core.js","poker.js","debug-poker-adapter.js","game.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js","snack/skills.js","snack/engine.js","sweets/skills.js","sweets/engine.js","blackjack/skills.js","blackjack/engine.js","debug-runner.js"];
for(const f of files)vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
const result=vm.runInContext(`(()=>{
 // 能力消費直後は復活せず、休息後に1回のみ戻る。
 for(const [name,sk] of Object.entries(SKILLS).filter(([,sk])=>sk.recharge)){const rest=sk.recharge;const p={name,uses:SKILLS[name].charges};while(p.uses)pokerSpend(p,2);assert.equal(p.pokerRecoverRound,3+rest);assert.equal(pokerRecharge(p,2+rest),false);assert.equal(pokerRecharge(p,3+rest),true);assert.equal(p.uses,1);assert.equal(pokerRecharge(p,4+rest),false)}
 for(const name of ["盘湖","永夜","黄五","巴陵君"])assert.equal(SKILLS[name].charges,undefined);
 const ct=new SweetsGame(["吐宝鼠","天禄"],{rounds:2,rng:debugRng(25)});ct.players[0].uses=0;ct.endRound(1);ct.nextRound();assert.equal(ct.players[0].uses,1);GameStats.clear();
 GameStats.setBatch(true);const results=[];for(const game of Object.keys(GameStats.GAMES))for(let j=0;j<32;j++){const cfg={game,seed:71000+j,size:game==="poker"?4:5,roster:j%3===0?["八斤","穷奇","壮壮","黄四"]:[],rounds:game==="poker"?8:3,skills:j%4!==0,bonds:j%2===0,joker:j%2===0};try{results.push(debugMatch(cfg))}catch(e){throw Error(game+" seed "+cfg.seed+" "+e.message)}}
 GameStats.setBatch(false);const rows=GameStats.getRecords();assert.equal(rows.length,224);assert.ok(rows.every(x=>x.completed));assert.ok(rows.every(x=>x.rounds.every(r=>r.players.length===x.players.length)));assert.ok(rows.some(x=>x.rounds.length>4&&x.rounds.slice(4).some(r=>r.events.some(e=>e.kind==="skill"))));
 const data=GameStats.exportData(),summary=GameStats.summary(rows),again=GameStats.merge(data);assert.equal(again.skipped,224);assert.equal(GameStats.getRecords().length,224);
 GameStats.clear();assert.equal(GameStats.getRecords().length,0);assert.equal(GameStats.merge(data).added,224);assert.equal(GameStats.getRecords().length,224);
 const multi=data.records.find(m=>m.rounds.length>1),partial=JSON.parse(JSON.stringify(multi));partial.rounds=partial.rounds.slice(0,1);partial.completed=false;GameStats.clear();assert.equal(GameStats.merge({...data,records:[partial]}).added,1);assert.equal(GameStats.merge(data).updated,1);assert.equal(GameStats.getRecords().length,224);
 const bad=JSON.parse(JSON.stringify(data));bad.records[0].rounds[0].players[0].endPoints=-10;assert.throws(()=>GameStats.merge(bad));assert.equal(GameStats.getRecords().length,224);
 const bad2=JSON.parse(JSON.stringify(data));bad2.records[0].rounds[0].players[0].endPoints=999;assert.throws(()=>GameStats.merge(bad2));assert.equal(GameStats.getRecords().length,224);
 // Seed reproduces actual gameplay, independent of ID/date and export history.
 const a=debugMatch({game:"poker",seed:125,size:4,rounds:8,roster:["八斤","穷奇","壮壮","黄四"]});
 const b=debugMatch({game:"poker",seed:125,size:4,rounds:8,roster:["八斤","穷奇","壮壮","黄四"]});
 const [x,y]=GameStats.getRecords().slice(-2);assert.deepEqual(x.rounds,y.rounds);
 return {matches:summary.matches,rounds:summary.rounds,completed:summary.completed,stages:summary.stages,actions:results.reduce((s,x)=>s+x.actions,0),reproducible:true,gameCounts:summary.byGame}
})()`,ctx);
console.log(result);
if(process.argv[2]==="--export"&&process.argv[3])fs.writeFileSync(process.argv[3],vm.runInContext("JSON.stringify(GameStats.exportData(),null,2)",ctx));
