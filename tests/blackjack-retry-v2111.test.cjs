"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert});
for(const f of ["config","blackjack/skills","blackjack/engine"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
const c=(r,s)=>({r,s,id:s+r}), names=["猫猫泪","吐宝鼠","壮壮","辟邪","四不像"];
function fixed(first,draws,opts={},dealerCat=false,dealerHand=[c(10,"♥"),c(7,"♦")]){
 const g=new BlackjackGame(dealerCat?["天禄",...names.slice(1,4),"猫猫泪"]:names,{skills:true,...opts}),pairs=[first,[c(9,"♣"),c(7,"♣")],[c(4,"♦"),c(5,"♦")],[c(2,"♥"),c(3,"♥")],dealerHand];
 const ordered=[...pairs.map(h=>h[0]),...pairs.map(h=>h[1]),...draws],ids=new Set(ordered.map(x=>x.id));assert.equal(ids.size,ordered.length);
 g.deck=bjDeck(()=>.5).filter(x=>!ids.has(x.id)).concat(ordered.slice().reverse());
 while(g.phase==="bet")assert.ok(g.bet(2));return g
}
function unique(g){assert.equal(g.allCards().length,52);assert.equal(new Set(g.allCards().map(x=>x.id)).size,52);assert.equal(g.players.reduce((s,p)=>s+p.points,0),300)}
const start=[c(10,"♠"),c(6,"♥")],bad=c(10,"♣"),good=c(4,"♠"),bad2=c(10,"♦");
let g=fixed(start,[bad,good,bad2]);
assert.ok(g.publicAdvice().find(a=>a.kind==="hit").reason.includes("引き直"));
assert.ok(g.hit());assert.equal(g.turn,0);assert.equal(bjValue(g.player.hand).total,20);assert.equal(g.player.uses,0);assert.equal(g.discard[0].id,bad.id);assert.equal(g.events.filter(e=>e.skill==="転生の引き直し").length,1);assert.ok(g.hit());assert.equal(g.players[0].status,"bust");assert.equal(g.players[0].uses,0);unique(g);
g=fixed(start,[bad,bad2]);assert.ok(g.hit());assert.equal(g.players[0].status,"bust");assert.equal(g.players[0].uses,0);assert.equal(g.events.filter(e=>e.kind==="rule-bj-bust").length,1);unique(g);
g=fixed(start,[bad,good]);assert.ok(g.double(1));assert.equal(g.players[0].status,"stand");assert.equal(g.players[0].bet,3);assert.notEqual(g.turn,0);assert.equal(bjValue(g.players[0].hand).total,20);unique(g);
g=fixed(start,[bad,good],{skills:false});assert.ok(g.hit());assert.equal(g.players[0].status,"bust");assert.equal(g.discard.length,0);unique(g);
g=fixed([c(8,"♠"),c(8,"♥")],[c(4,"♣"),c(5,"♣"),bad,c(6,"♣"),bad2]);assert.ok(g.split());assert.ok(g.hit());assert.equal(g.turn,0);assert.equal(g.player.uses,0);assert.equal(bjValue(g.player.hand).total,18);assert.ok(g.stand());assert.equal(g.player.handIndex,1);assert.ok(g.hit());assert.equal(g.players[0].hands[1].status,"bust");unique(g);
// ディーラーは22〜23のみ対象。通常ルールへ戻り、17以上ならステイ。
g=fixed(start,[bad,c(5,"♠")],{},true,[c(10,"♥"),c(2,"♣")]);while(g.phase==="player")assert.ok(g.stand());assert.ok(g.hit());assert.equal(g.dealer.uses,0);assert.equal(bjValue(g.dealer.hand).total,17);assert.ok(g.stand());assert.equal(g.phase,"result");unique(g);
g=fixed(start,[bad,good],{},true,[c(10,"♥"),c(6,"♣")]);while(g.phase==="player")assert.ok(g.stand());assert.ok(g.hit());assert.equal(g.phase,"result");assert.equal(g.dealer.uses,1);assert.equal(g.discard.length,0);unique(g);
console.log("Cat retry: success, repeat bust, double, skills off, split shared charge, dealer cap, legal cards and funds OK");
`,ctx);
