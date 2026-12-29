"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert});
for(const f of ["config","blackjack/skills","blackjack/engine"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
const c=(r,s)=>({r,s,id:s+r}),base=["天禄","福仔","壮壮","辟邪","四不像"];
const pair0=[c(10,"♠"),c(3,"♥")],pair1=[c(9,"♣"),c(10,"♦")],pair2=[c(4,"♦"),c(5,"♦")],pair3=[c(2,"♥"),c(3,"♣")],dealer=[c(10,"♥"),c(7,"♦")];
function fixed(names,pairs,draws=[],opts={},insureN=0){
 const g=new BlackjackGame(names,{rng:()=>.3,skills:true,...opts}),order=[...pairs.map(x=>x[0]),...pairs.map(x=>x[1]),...draws],ids=new Set(order.map(x=>x.id));
 assert.equal(ids.size,order.length);g.deck=bjDeck(()=>.5).filter(x=>!ids.has(x.id)).concat(order.slice().reverse());
 while(g.phase==="bet")assert.ok(g.bet(2));while(g.phase==="insurance")assert.ok(g.insure(g.turn===0?insureN:0));return g
}
function audit(g){assert.equal(g.allCards().length,52);assert.equal(new Set(g.allCards().map(x=>x.id)).size,52);assert.equal(g.players.reduce((s,p)=>s+p.points,0),300);assert.ok(g.players.every(p=>p.points>=0&&p.uses>=0));if(g.phase!=="result"){assert.ok(g.liability()<=g.dealer.points);for(const i of g.seats)assert.ok(g.committed(g.players[i])<=g.players[i].points)}}
function finish(g){let n=0;while(g.phase!=="result"){assert.ok(++n<80);assert.ok(g.canStand()?g.stand():g.hit())}audit(g)}
// 公開札のシャッフル。BJ・ディーラー伏せ札の保護、全対象の物理カードが移動。
let g=fixed(["八斤",...base.slice(1)],[pair0,pair1,[c(14,"♠"),c(13,"♦")],pair3,dealer]);
const original=g.players.map(p=>p.hand.at(-1).id),hidden=g.dealer.hand[1].id;
assert.ok(g.canSkill());assert.ok(g.activate());assert.equal(g.players[0].uses,0);
for(const i of [0,1,3]){assert.notEqual(g.players[i].hand.at(-1).id,original[i]);assert.equal(g.players[i].hands[0].interference,"シャッフル済")}
assert.equal(g.players[2].hand.at(-1).id,original[2]);assert.ok(bjNatural(g.players[2]));assert.equal(g.dealer.hand[1].id,hidden);audit(g);finish(g);
// 能力対象・ガイドはディーラーの伏せ札や山札の内容を読まない。
g=fixed(["兔爷",...base.slice(1)],[pair0,pair1,pair2,pair3,dealer]);
const initial=JSON.stringify(g.publicAdvice()),hole=g.dealer.hand,deck=g.deck;
g.dealer.hand=new Proxy(hole,{get(t,k){if(k==="0")return t[0];throw Error("hidden dealer hand "+String(k))}});g.deck=new Proxy(deck,{get(t,k){if(k==="length")return t.length;throw Error("deck")}});assert.equal(JSON.stringify(g.publicAdvice()),initial);g.dealer.hand=hole;g.deck=deck;
assert.ok(g.skillTargetOptions("♥3").some(x=>x.id==="1:0:♦10"&&x.after===20));assert.equal(g.activate("4:0:♦7","♥3"),false);assert.equal(g.players[0].uses,1);assert.ok(g.activate("1:0:♦10","♥3"));assert.equal(g.value(g.players[0]),20);assert.equal(g.value(g.players[1]),12);assert.equal(g.players[0].uses,0);assert.equal(g.canDouble(),false);assert.equal(g.canSurrender(),false);audit(g);finish(g);
// すり替えで確定済みの手をバーストさせる。初手21を作ってもBJにはならない。
g=fixed(["天禄","美美",...base.slice(2)],[ [c(10,"♠"),c(6,"♥")],[c(10,"♦"),c(6,"♣")],pair2,pair3,dealer],[c(14,"♠")]);
assert.ok(g.hit());assert.ok(g.stand());assert.equal(g.turn,1);assert.ok(g.activate("0:0:♠14","♣6"));assert.equal(g.players[0].status,"bust");assert.equal(g.players[0].uses,1);assert.equal(g.players[0].hands[0].reserve,0);assert.equal(g.players[1].status,"stand");assert.equal(g.value(g.players[1]),21);assert.equal(bjNatural(g.players[1]),false);assert.equal(g.turn,2);audit(g);finish(g);
// 黄四の伏せ札交換。発動前に内容を参照せず、公開札は不変。交換後はナチュラルなし。
g=fixed(["黄四",...base.slice(1)],[pair0,pair1,pair2,pair3,dealer]);const rawHole=g.dealer.hand,upId=rawHole[0].id,holeId=rawHole[1].id,oldLast=g.player.hand.at(-1).id;
g.dealer.hand=new Proxy(rawHole,{get(t,k){if(k==="0")return t[0];throw Error("hidden")}});assert.ok(g.canSkill());assert.ok(g.publicAdvice().some(a=>a.kind==="skill"));g.dealer.hand=rawHole;
assert.ok(g.activate(null,oldLast));assert.equal(g.players[0].hand.at(-1).id,holeId);assert.equal(g.dealer.hand[1].id,oldLast);assert.equal(g.dealer.hand[0].id,upId);assert.equal(g.dealer.modified,true);assert.equal(g.revealed,false);assert.equal(bjNatural(g.players[0]),false);assert.equal(g.events.find(e=>e.skill==="人心のすり替え").message.includes(oldLast),false);audit(g);finish(g);
// Aの保険選択後、すり替えでディーラー21を作ってもナチュラル・保険成立にしない。
g=fixed(["黄四",...base.slice(1)],[[c(3,"♥"),c(10,"♠")],pair1,pair2,pair3,[c(14,"♥"),c(6,"♣")]],[],{},1);assert.equal(g.players[0].insurance,1);assert.ok(g.activate(null,"♠10"));assert.equal(bjValue(g.dealer.hand).total,21);assert.equal(bjNatural(g.dealer),false);finish(g);assert.equal(g.players[0].insuranceDelta,-1);assert.notEqual(g.players[0].outcome,"ディーラーBJ");
// ディーラー側のすり替えは公開後のみ。対象の手を再開させない。
g=fixed([...base.slice(0,4),"四不像"],[pair0,pair1,pair2,pair3,[c(10,"♥"),c(5,"♣")]]);while(g.phase==="player")assert.ok(g.stand());
assert.ok(g.canSkill());assert.equal(g.activate("1:0:♦10","♣5"),false);assert.ok(g.activate("0:0:♥3","♣5"));assert.equal(g.value(g.dealer),13);assert.equal(g.value(g.players[0]),15);assert.equal(g.players[0].status,"stand");finish(g);
// プレイヤー収支倍。強制ヒット、強制ステイ、支払い予約、倍率の重複を禁止。
g=fixed(["核桃",...base.slice(1)],[[c(10,"♣"),c(3,"♠")],pair1,pair2,pair3,dealer],[c(2,"♠"),c(5,"♠")]);
let money=g.dealer.points;g.dealer.points=g.liability();assert.equal(g.canSkill(),false);g.dealer.points=money;
assert.ok(g.activate());assert.equal(g.currentHand.multiplier,2);assert.equal(g.currentHand.reserve,2);assert.equal(g.committed(g.player),4);assert.equal(g.value(g.player),15);assert.equal(g.canStand(),false);assert.equal(g.stand(),false);assert.equal(g.canDouble(),false);assert.equal(g.canSurrender(),false);assert.ok(g.hit());assert.equal(g.players[0].status,"stand");assert.equal(g.value(g.players[0]),20);audit(g);finish(g);assert.equal(g.players[0].delta,4);
g=fixed(["战虎",...base.slice(1)],[[c(10,"♠"),c(6,"♥")],pair1,pair2,pair3,dealer],[c(10,"♣")]);assert.ok(g.activate());assert.equal(g.players[0].status,"bust");finish(g);assert.equal(g.players[0].delta,-4);
// ディーラーの倍率対象は選択した相手だけ。17で追加ヒットし19→精算。
g=fixed([...base.slice(0,4),"吐宝鼠"],[pair0,pair1,pair2,pair3,dealer],[c(2,"♠")]);while(g.phase==="player")assert.ok(g.stand());
assert.ok(g.skillTargetOptions().length);assert.equal(g.activate("4:0"),false);assert.ok(g.activate("1:0"));assert.equal(g.value(g.dealer),19);assert.equal(g.players[1].hands[0].multiplier,2);assert.equal(g.players[0].hands[0].multiplier,1);assert.ok(g.stand());assert.equal(g.players[1].delta,0);assert.equal(g.players[0].delta,-2);audit(g);
// ディーラーのバーストは相手のみ2倍の勝ち。資金不十分な対象は選べない。
g=fixed([...base.slice(0,4),"吐宝鼠"],[pair0,pair1,pair2,pair3,dealer],[c(10,"♣")]);while(g.phase==="player")assert.ok(g.stand());money=g.players[1].points;g.players[1].points=3;assert.ok(!g.skillTargets().some(x=>x.id==="1:0"));g.players[1].points=money;
assert.ok(g.activate("1:0"));assert.equal(g.phase,"result");assert.equal(g.players[1].delta,4);assert.equal(g.players[0].delta,2);audit(g);
// 各局で新能力の使用回数・倍率を回復/初期化。
assert.ok(g.nextRound());assert.ok(g.players.every(p=>p.uses===1&&p.hands.every(h=>h.multiplier===1&&!h.interference)));audit(g);
// OFFなら一切発動不可。
g=fixed(["八斤",...base.slice(1)],[pair0,pair1,pair2,pair3,dealer],[],{skills:false});assert.equal(g.canSkill(),false);assert.equal(g.activate(),false);finish(g);
// 自分の最初の札、相手の最初の札も任意選択でき、誤ったID・未選択は消費しない。
g=fixed(["兔爷",...base.slice(1)],[[c(3,"♥"),c(10,"♠")],pair1,pair2,pair3,dealer]);
assert.equal(g.activate("1:0:♣9"),false);assert.equal(g.activate("1:0:♣9","invalid"),false);assert.equal(g.player.uses,1);
assert.ok(g.skillTargetOptions("♥3").some(t=>t.id==="1:0:♣9"&&t.after===19&&t.targetAfter===13));assert.ok(g.activate("1:0:♣9","♥3"));assert.equal(g.players[0].hand[0].id,"♣9");assert.equal(g.players[1].hand[0].id,"♥3");assert.equal(g.players[0].hand[1].id,"♠10");assert.equal(g.players[1].hand[1].id,"♦10");audit(g);finish(g);
// 引き直しは任意選択。山札の中身を知らず、最初の札だけ変える。
g=fixed(["吐宝鼠",...base.slice(1)],[pair0,pair1,pair2,pair3,dealer],[c(8,"♠")]);assert.ok(g.canSkill());assert.equal(g.skillOwnCards().length,2);
const realDeck=g.deck;g.deck=new Proxy(realDeck,{get(t,k){if(k==="length")return t.length;throw Error("hidden deck")}});assert.ok(g.publicAdvice().some(a=>a.kind==="skill"));g.deck=realDeck;
assert.equal(g.activate(),false);assert.equal(g.activate(null,"♣9"),false);assert.equal(g.player.uses,1);assert.ok(g.activate(null,"♠10"));assert.equal(g.player.hand[0].id,"♠8");assert.equal(g.player.hand[1].id,"♥3");assert.equal(g.discard.at(-1).id,"♠10");assert.equal(g.player.uses,0);audit(g);finish(g);
// ディーラーの引き直しも任意の札。
g=fixed([...base.slice(0,4),"兔爷"],[pair0,pair1,pair2,pair3,[c(10,"♥"),c(5,"♣")]],[c(8,"♠")]);while(g.phase==="player")assert.ok(g.stand());assert.ok(g.activate(null,"♥10"));assert.equal(g.dealer.hand[0].id,"♠8");assert.equal(g.dealer.hand[1].id,"♣5");audit(g);finish(g);
// 新能力持ちを重点的に抽選し、CPUでも6役割全てが発動することを確認する。
const pool=["八斤","穷奇","穷大长","黄四","兔爷","美美","金角 & 银角","核桃","战虎","吐宝鼠","四不像","梼杌","葡萄","巴赫"],counts={};
for(let seed=1;seed<=250;seed++){
 let z=seed;const rng=()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/4294967296);
 const names=pool.slice();for(let i=names.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[names[i],names[j]]=[names[j],names[i]]}
 const game=new BlackjackGame(names.slice(0,5),{rng,rounds:15,skills:true});
 let steps=0;while(!game.finished){assert.ok(++steps<1500);if(game.phase==="result")assert.ok(game.nextRound());else assert.ok(game.cpu());audit(game);
 for(const e of game.events.splice(0)){if(!e.skill)continue;const p=game.players.find(q=>q.name===e.name),role=game.role(p),effect=game.skill(p).effect;if(["scramble","steal","risk","veil"].includes(effect)){const key=role+":"+effect;counts[key]=(counts[key]||0)+1}}
 }
}
for(const role of ["player","dealer"])for(const effect of ["scramble","steal","risk"])assert.ok(counts[role+":"+effect]>0,role+":"+effect);
assert.ok(counts["player:veil"]>0);console.log("Focused CPU 250 matches",counts);
console.log("Interference: shuffle, targeted swap, protected hands, privacy, forced hits, x2 profit/loss, dealer target, reset, funds OK");
`,ctx);
