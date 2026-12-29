"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert});
for(const f of ["config","blackjack/skills","blackjack/engine"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
const c=(r,s)=>({r,s,id:s+r}),base=["天禄","福仔","壮壮","辟邪","四不像"];
const pair0=[c(10,"♠"),c(6,"♥")],pair1=[c(9,"♣"),c(10,"♦")],pair2=[c(4,"♦"),c(5,"♦")],pair3=[c(2,"♥"),c(3,"♣")],dealer=[c(10,"♥"),c(7,"♦")];
function fixed(names,pairs,draws=[],opts={},insureN=0){
 const g=new BlackjackGame(names,{rng:()=>.3,skills:true,...opts}),order=[...pairs.map(x=>x[0]),...pairs.map(x=>x[1]),...draws],ids=new Set(order.map(x=>x.id));
 assert.equal(ids.size,order.length);g.deck=bjDeck(()=>.5).filter(x=>!ids.has(x.id)).concat(order.slice().reverse());
 while(g.phase==="bet")assert.ok(g.bet(2));while(g.phase==="insurance")assert.ok(g.insure(g.turn===0?insureN:0));return g
}
function audit(g){assert.equal(g.allCards().length,52);assert.equal(new Set(g.allCards().map(x=>x.id)).size,52);assert.equal(g.players.reduce((s,p)=>s+p.points,0),300);assert.ok(g.players.every(p=>p.points>=0&&p.uses>=0));if(g.phase!=="result"){assert.ok(g.liability()<=g.dealer.points);for(const i of g.seats)assert.ok(g.committed(g.players[i])<=g.players[i].points)}}
function finish(g){let n=0;while(g.phase!=="result"){assert.ok(++n<80);assert.ok(g.canStand()?g.stand():g.hit())}audit(g)}
// 全札再配牌：発動者とナチュラルを保護。ディーラー伏せ札を含め、対象の枚数と物理札を保存。
const natural=[c(14,"♠"),c(13,"♦")],draws=[c(4,"♠"),c(5,"♣"),c(14,"♣"),c(13,"♣"),c(8,"♦"),c(9,"♦")];
let g=fixed(["穷大长",...base.slice(1)],[pair0,pair1,natural,pair3,dealer],draws);
const original=JSON.stringify(g.player.hand),hidden=g.dealer.hand,stock=g.deck;
g.dealer.hand=new Proxy(hidden,{get(t,k){if(k==="0")return t[0];throw Error("hidden hand read: "+String(k))}});g.deck=new Proxy(stock,{get(t,k){if(k==="length")return t.length;throw Error("hidden deck read")}});assert.ok(g.canSkill());assert.ok(g.publicAdvice().some(a=>a.kind==="skill"&&a.reason.includes("合計6枚")));g.dealer.hand=hidden;g.deck=stock;
assert.ok(g.activate());assert.equal(g.player.uses,0);assert.equal(JSON.stringify(g.player.hand),original);assert.equal(g.discard.length,6);assert.deepEqual(g.players[1].hand,draws.slice(0,2));assert.deepEqual(g.players[3].hand,draws.slice(2,4));assert.deepEqual(g.dealer.hand,draws.slice(4,6));assert.equal(g.players[3].status,"stand");assert.equal(bjNatural(g.players[3]),false);assert.equal(bjNatural(g.players[2]),true);assert.equal(g.revealed,false);assert.equal(g.dealer.modified,true);assert.equal(g.players[1].hands[0].interference,"全札引き直し済");audit(g);finish(g);
// 保険選択後に全札再配牌でディーラー21になっても、後付けのBJ/保険成立は不可。
g=fixed(["穷大长",...base.slice(1)],[pair0,pair1,pair2,pair3,[c(14,"♥"),c(7,"♦")]], [c(4,"♠"),c(5,"♣"),c(8,"♦"),c(9,"♦"),c(7,"♣"),c(8,"♣"),c(14,"♣"),c(10,"♣")],{},1);
assert.ok(g.activate());assert.equal(g.players[0].insurance,1);assert.equal(g.value(g.dealer),21);assert.equal(bjNatural(g.dealer),false);finish(g);assert.equal(g.players[0].insuranceDelta,-1);
// ディーラー全札再配牌：既にステイした3枚手札がBUST、BJ/サレンダーはそのまま。
g=fixed([...base.slice(0,4),"八斤"],[pair0,natural,pair2,pair3,[c(9,"♥"),c(8,"♥")]],[c(14,"♦"),c(10,"♣"),c(10,"♦"),c(11,"♣"),c(7,"♣"),c(8,"♣")]);
assert.ok(g.hit());assert.ok(g.stand());assert.equal(g.turn,2);assert.ok(g.surrender());assert.ok(g.stand());assert.equal(g.phase,"dealer");
const dealer0=JSON.stringify(g.dealer.hand),protectedHand=JSON.stringify(g.players[2].hand),saved=g.deck,before=g.players.map(p=>JSON.stringify(p.hand));
g.deck=saved.slice(0,4);assert.equal(g.canSkill(),false);assert.equal(g.activate(),false);assert.equal(g.dealer.uses,1);assert.deepEqual(g.players.map(p=>JSON.stringify(p.hand)),before);g.deck=saved;
assert.ok(g.activate());assert.equal(g.players[0].status,"bust");assert.equal(g.players[0].hands[0].reserve,0);assert.equal(g.players[1].status,"stand");assert.ok(bjNatural(g.players[1]));assert.equal(g.players[2].status,"surrender");assert.equal(JSON.stringify(g.players[2].hand),protectedHand);assert.equal(g.players[3].status,"stand");assert.equal(JSON.stringify(g.dealer.hand),dealer0);audit(g);finish(g);
// +2点型：3枚条件と上限。+1点型は2枚でも使える。
g=fixed(["盘湖",...base.slice(1)],[[c(10,"♠"),c(5,"♥")],pair1,pair2,pair3,dealer],[c(3,"♦")]);assert.equal(g.canSkill(),false);assert.ok(g.hit());assert.equal(g.value(g.player),18);assert.ok(g.canSkill());assert.ok(g.activate());assert.equal(g.players[0].bonus,2);assert.equal(g.value(g.players[0]),20);assert.equal(g.players[0].status,"stand");assert.equal(bjNatural(g.players[0]),false);audit(g);finish(g);
g=fixed(["盘湖",...base.slice(1)],[[c(10,"♠"),c(8,"♥")],pair1,pair2,pair3,dealer]);assert.equal(g.canSkill(),false);finish(g);
g=fixed(["小山雀",...base.slice(1)],[[c(10,"♠"),c(8,"♥")],pair1,pair2,pair3,dealer]);assert.ok(g.canSkill());assert.ok(g.activate());assert.equal(g.players[0].bonus,1);assert.equal(g.value(g.players[0]),19);finish(g);
g=fixed(["天禄","吐宝鼠","壮壮","辟邪","福仔"],[pair0,pair1,pair2,pair3,[c(10,"♥"),c(4,"♣")]],[c(2,"♠")]);while(g.phase==="player")assert.ok(g.stand());assert.ok(g.hit());assert.equal(g.value(g.dealer),16);assert.ok(g.canSkill());assert.ok(g.activate());assert.equal(g.value(g.dealer),17);assert.equal(g.phase,"result");audit(g);
// 先頭・末尾・任意の引き直しを区別。不正なIDでも回数/札を変更しない。
g=fixed(["大发",...base.slice(1)],[pair0,pair1,pair2,pair3,dealer],[c(3,"♠")]);assert.deepEqual(g.skillOwnCards().map(x=>x.id),["♠10"]);assert.equal(g.activate(null,"♥6"),false);assert.equal(g.player.uses,1);assert.ok(g.activate());assert.equal(g.player.hand[0].id,"♠3");assert.equal(g.player.hand[1].id,"♥6");audit(g);finish(g);
g=fixed(["花椒",...base.slice(1)],[pair0,pair1,pair2,pair3,dealer],[c(3,"♠")]);assert.deepEqual(g.skillOwnCards().map(x=>x.id),["♥6"]);assert.equal(g.activate(null,"♠10"),false);assert.ok(g.activate());assert.equal(g.player.hand[0].id,"♠10");assert.equal(g.player.hand[1].id,"♠3");audit(g);finish(g);
g=fixed(["吐宝鼠",...base.slice(1)],[pair0,pair1,pair2,pair3,dealer],[c(3,"♠")]);assert.equal(g.skillOwnCards().length,2);assert.equal(g.activate(),false);assert.ok(g.activate(null,"♥6"));audit(g);finish(g);
// 双子は自分先頭と相手末尾だけ。双方の制約をUI候補と最終実行で検証。
g=fixed(["金角 & 银角",...base.slice(1)],[pair0,pair1,pair2,pair3,dealer]);assert.deepEqual(g.skillOwnCards().map(x=>x.id),["♠10"]);assert.equal(g.skillTargetOptions("♥6").length,0);assert.ok(g.skillTargetOptions("♠10").some(t=>t.id==="1:0:♦10"));assert.ok(!g.skillTargetOptions().some(t=>t.id==="1:0:♣9"));assert.equal(g.activate("1:0:♣9","♠10"),false);assert.equal(g.activate("1:0:♦10","♥6"),false);assert.equal(g.player.uses,1);assert.ok(g.activate("1:0:♦10"));assert.equal(g.players[0].hand[0].id,"♦10");assert.equal(g.players[1].hand[1].id,"♠10");audit(g);finish(g);
// 新効果のCPU発動と、資金・物理札の保存。シード固定の重点マッチ。
const pool=["八斤","穷大长","盘湖","七十七","巴陵君","福仔","帝江","金角 & 银角","大发","花椒","桃桃","流星"],counts={};
for(let seed=1;seed<=200;seed++){
 let z=seed;const rng=()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/4294967296);
 const names=pool.slice();for(let i=names.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[names[i],names[j]]=[names[j],names[i]]}
 const game=new BlackjackGame(names.slice(0,5),{rng,rounds:15,skills:true});
 let steps=0;while(!game.finished){assert.ok(++steps<1500);if(game.phase==="result")assert.ok(game.nextRound());else assert.ok(game.cpu());audit(game);
 for(const e of game.events.splice(0)){if(!e.skill)continue;const p=game.players.find(q=>q.name===e.name),role=game.role(p),effect=game.skill(p).effect;if(["reset","boost2"].includes(effect)){const key=role+":"+effect;counts[key]=(counts[key]||0)+1}}
 }
}
for(const role of ["player","dealer"])for(const effect of ["reset","boost2"])assert.ok(counts[role+":"+effect]>0,role+":"+effect);
console.log("BJ variants: full reset, protected hands, dealer privacy, first/last/any, +2, CPU 200 matches",counts);
`,ctx);
