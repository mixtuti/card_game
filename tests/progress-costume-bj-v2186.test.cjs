"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const root=path.resolve(__dirname,".."),local=new Map(),session=new Map(),timers=new Map();let seq=0;
const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)});
const ctx=vm.createContext({console,assert,localStorage:storage(local),sessionStorage:storage(session),setTimeout:f=>{timers.set(++seq,f);return seq},clearTimeout:n=>timers.delete(n),exists:p=>fs.existsSync(path.join(root,p))});
for(const f of ["config","progress","stats-core","blackjack/skills","blackjack/engine"])vm.runInContext(fs.readFileSync(path.join(root,"js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
const P=DeerProgress;
const old=P.exportData();delete old.costumes;delete old.outfits;delete old.drawHistory;old.coins=10000;P.importData(old);
const a=P.draw(()=>.85);assert.equal(a.kind,"costume");const c=P.COSTUMES[a.costume];assert.ok(exists(c.art));assert.ok(P.equipCostume(c.character,a.costume));assert.equal(gamePortraitPath(c.character),c.art);
assert.equal(P.equipCostume("天禄",a.costume),false);assert.equal(P.exportData().drawHistory.at(-1).kind,"costume");
const save=JSON.stringify(P.exportData());P.setDevUnlock(true);const other=Object.values(P.COSTUMES).find(x=>x.character!==c.character);const id=Object.keys(P.COSTUMES).find(x=>P.COSTUMES[x]===other);assert.ok(P.equipCostume(other.character,id));assert.equal(gamePortraitPath(other.character),other.art);P.setDevUnlock(false);assert.equal(JSON.stringify(P.exportData()),save);assert.notEqual(gamePortraitPath(other.character),other.art);
P.importData(save);assert.equal(P.activeCostume(c.character),a.costume);assert.ok(P.equipCostume(c.character,null));assert.ok(gamePortraitPath(c.character).startsWith("assets/icons/"));
for(let run=0;run<12;run++){
 const g=new BlackjackGame(NAMES.slice(0,5),{rounds:3,skills:run%2===0,firstDealer:run%5});const before=P.exportData().coins;P.begin(g,"blackjack",true);
 let steps=0;while(!g.finished){assert.ok(++steps<2000);assert.ok(g.phase==="result"?g.nextRound():g.cpu())}
 const rank=P.rankFor("blackjack",g.players,[],0);assert.equal(P.exportData().coins,before+P.reward(rank,5));assert.equal(P.finish(g,g.players,[],true),null);assert.equal(P.rewardPending(g),true);let done=false;assert.ok(P.present(g,()=>true,()=>done=true));assert.ok(done);assert.ok(!P.rewardPending(g));assert.equal(P.exportData().coins,before+P.reward(rank,5));assert.ok(!P.present(g))
}
const ongoing={};P.begin(ongoing,"blackjack");const epoch=P.generation();assert.ok(GameStats.getRecords().length>0);
assert.ok(P.resetAll());const fresh=P.exportData();assert.equal(fresh.coins,0);assert.equal(fresh.draws,0);assert.equal(fresh.played,0);assert.equal(fresh.unlocked.length,8);assert.equal(fresh.costumes.length,0);assert.equal(fresh.drawHistory.length,0);assert.equal(fresh.claims.length,0);assert.equal(GameStats.getRecords().length,0);assert.notEqual(P.generation(),epoch);assert.equal(P.claim("old-lan",1,5,0,epoch),null);assert.equal(P.finish(ongoing,[{points:1},{points:0}],[],true),null);
console.log("BJ: 12 real full matches, every rank reward, one-time receipt; costume save/dev/reset and old JSON migration OK");
`,ctx);
