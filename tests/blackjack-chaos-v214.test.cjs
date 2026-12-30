"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert});
for(const f of ["config","blackjack/skills","blackjack/engine"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
const c=(r,s)=>({r,s,id:s+r}),base=["天禄","福仔","壮壮","四不像","核桃"],p0=[c(10,"♠"),c(6,"♥")],p1=[c(9,"♣"),c(10,"♦")],p2=[c(4,"♦"),c(5,"♦")],p3=[c(2,"♥"),c(3,"♣")],d=[c(10,"♥"),c(7,"♦")];
function fixed(names,pairs,draws=[],opts={},insureN=0){
 const g=new BlackjackGame(names,{rng:()=>.3,...opts}),sequence=[...pairs.map(h=>h[0]),...pairs.map(h=>h[1]),...draws],ids=new Set(sequence.map(x=>x.id));
 assert.equal(ids.size,sequence.length);g.deck=bjDeck(()=>.5).filter(x=>!ids.has(x.id)).concat(sequence.slice().reverse());
 while(g.phase==="bet")assert.ok(g.bet(2));while(g.phase==="insurance")assert.ok(g.insure(g.turn===0?insureN:0));return g
}
function audit(g){assert.equal(g.allCards().length,52);assert.equal(new Set(g.allCards().map(x=>x.id)).size,52);assert.equal(g.players.reduce((s,p)=>s+p.points,0),300);assert.ok(g.players.every(p=>Number.isInteger(p.points)&&p.points>=0&&p.uses>=0));if(g.phase!=="result"){assert.ok(g.liability()<=g.dealer.points);for(const i of g.seats)assert.ok(g.committed(g.players[i])<=g.players[i].points)}}
function finish(g){let n=0;while(g.phase!=="result"){assert.ok(++n<100);assert.ok(g.canStand()?g.stand():g.hit())}audit(g)}
function privacy(g){const before=JSON.stringify(g.publicAdvice()),deck=g.deck,hole=g.dealer.hand;g.deck=new Proxy(deck,{get(t,k){if(k==="length")return t.length;throw Error("hidden deck "+String(k))}});g.dealer.hand=new Proxy(hole,{get(t,k){if(k==="0")return t[0];throw Error("hidden hand "+String(k))}});assert.equal(JSON.stringify(g.publicAdvice()),before);g.canSkill();g.dealer.hand=hole;g.deck=deck}
// 17点の停止を禁止。一度だけスタンド相当の点数から強制追加、バーストへ。
let g=fixed(["辟邪","巴赫",...base.slice(2)],[p0,p1,p2,p3,d],[c(10,"♣")]);privacy(g);assert.ok(g.activate());assert.ok(g.forcedDealerHit);assert.ok(g.stand());assert.equal(g.canSkill(),false);assert.equal(g.activate(),false);assert.equal(g.player.uses,1);while(g.phase==="player")g.stand();assert.equal(g.phase,"dealer");assert.equal(g.value(g.dealer),17);assert.ok(g.canHit());assert.equal(g.canStand(),false);assert.equal(g.canSkill(),false);assert.ok(g.publicAdvice()[0].reason.includes("強制HIT"));assert.ok(g.hit());assert.equal(g.phase,"result");assert.equal(g.value(g.dealer),27);assert.equal(g.forcedDealerHit,false);audit(g);
assert.ok(g.nextRound());assert.equal(g.forcedDealerHit,false);
// 16→21の通常HITなら追加強制HITの対象外。
g=fixed(["辟邪",...base.slice(1)],[p0,p1,p2,p3,[c(10,"♥"),c(6,"♣")]],[c(5,"♠"),c(2,"♠")]);assert.ok(g.activate());while(g.phase==="player")g.stand();assert.ok(g.hit());assert.equal(g.value(g.dealer),21);assert.ok(g.forcedDealerHit);assert.equal(g.canStand(),true);assert.equal(g.canHit(),false);assert.ok(g.stand());assert.equal(g.value(g.dealer),21);assert.equal(g.phase,"result");audit(g);
// 通常の公開札交換：自分だけ選択し、保険と伏せ札を保護。
g=fixed(["葡萄",...base.slice(1)],[p0,p1,p2,p3,[c(14,"♥"),c(7,"♦")]],[],{},1);privacy(g);const oldHole=g.dealer.hand[1].id;assert.equal(g.activate(null,"bad"),false);assert.ok(g.activate(null,"♥6"));assert.equal(g.dealer.hand[0].id,"♥6");assert.equal(g.dealer.hand[1].id,oldHole);assert.equal(g.players[0].hand[1].id,"♥14");assert.ok(g.dealer.modified);assert.equal(bjNatural(g.players[0]),false);finish(g);assert.equal(g.players[0].insuranceDelta,-1);
// 大博打：物理札を一周ずらす固定乱数でBUST→17、BJ→13、現在の自分も変化。
const q0=[c(10,"♠"),c(6,"♥")],q1=[c(14,"♠"),c(13,"♦")],q2=[c(3,"♦"),c(4,"♦")],q3=[c(8,"♣"),c(9,"♣")];
g=fixed(["四不像","福仔","穷奇","壮壮","核桃"],[q0,q1,q2,q3,d],[c(10,"♣")]);assert.ok(g.hit());assert.equal(g.players[0].status,"bust");assert.equal(g.turn,2);privacy(g);
const money=g.dealer.points;g.dealer.points=g.liability();assert.equal(g.canSkill(),false);assert.equal(g.activate(),false);assert.equal(g.player.uses,1);g.dealer.points=money;
g.rng=()=>0;assert.ok(g.activate());assert.equal(g.players[0].status,"stand");assert.equal(g.value(g.players[0]),17);assert.equal(g.players[0].hands[0].reserve,1);assert.equal(g.players[0].hands[0].interference,"BUSTから復活");assert.equal(g.players[1].hands[0].interference,"BJ消滅");assert.equal(g.value(g.players[1]),13);assert.equal(bjNatural(g.players[1]),false);assert.equal(g.players[1].hands[0].reserve,1);assert.equal(g.value(g.players[2]),12);assert.equal(g.turn,2);assert.ok(g.events.some(e=>e.kind==="rule-bj-revive"));assert.ok(g.events.some(e=>e.kind==="rule-bj-broken"));audit(g);finish(g);assert.equal(g.players[0].delta,0);
// ディーラーの大博打は自分を含まず、サレンダーを保護、確定者を再開しない。
g=fixed(["四不像","福仔","壮壮","天禄","穷大长"],[q0,q1,q2,q3,d],[c(10,"♣")]);assert.ok(g.hit());assert.ok(g.surrender());assert.ok(g.stand());assert.equal(g.phase,"dealer");const protectedHand=JSON.stringify(g.players[2].hand),dealer=JSON.stringify(g.dealer.hand);
g.rng=()=>0;assert.ok(g.activate("0:0|1:0"));assert.equal(JSON.stringify(g.players[2].hand),protectedHand);assert.equal(g.players[2].status,"surrender");assert.equal(JSON.stringify(g.dealer.hand),dealer);assert.equal(g.players[0].status,"stand");assert.equal(bjNatural(g.players[1]),false);audit(g);finish(g);
// A・絵札を引き寄せる。抽選内容は発動直後に公開、成立は通常21で×2。
function selectRanks(g,ranks){let chosen=[];g.rng=()=>{const candidates=g.deck.filter(c=>c.r>=11);const r=ranks[chosen.length],index=candidates.findIndex(c=>c.r===r);assert.ok(index>=0);chosen.push(r);return (index+.25)/candidates.length}}
g=fixed(["令狐紫",...base.slice(1)],[p0,p1,p2,p3,d]);privacy(g);selectRanks(g,[14,13,11]);assert.ok(g.activate());assert.equal(g.players[0].status,"stand");assert.equal(g.value(g.players[0]),21);assert.equal(bjNatural(g.players[0]),false);assert.equal(g.players[0].hands[0].multiplier,2);assert.equal(g.discard.length,3);audit(g);finish(g);assert.equal(g.players[0].delta,4);
// 絵札2枚の20は契約失敗。通常勝利に見える手でも賭け点1倍負け。契約失敗からの復活不可。
g=fixed(["令狐紫","穷奇",...base.slice(2)],[p0,p1,p2,p3,d]);selectRanks(g,[11,12,13]);assert.ok(g.activate());assert.equal(g.players[0].status,"failed");assert.equal(g.value(g.players[0]),20);assert.ok(!g.chaosTargets().some(x=>x.p.i===0));g.rng=()=>0;assert.ok(g.activate());finish(g);assert.equal(g.players[0].delta,-2);assert.ok(g.players[0].outcome.includes("契約失敗"));
// 対象札不足でも契約失敗し、他の札を消さない。発動前に不可判定から山札内容を推測できない。
g=fixed(["令狐紫",...base.slice(1)],[p0,p1,p2,p3,d]);g.discard.push(...g.deck.filter(c=>c.r>=11));g.deck=g.deck.filter(c=>c.r<11);assert.ok(g.canSkill());assert.ok(g.activate());assert.equal(g.players[0].status,"failed");audit(g);finish(g);assert.equal(g.players[0].delta,-2);
// 追加の重点CPU対戦。全新効果を実際に発動し、毎操作で資金・物理札・予約額を監査。
const pool=["辟邪","巴赫","葡萄","穷奇","穷大长","令狐紫","猫猫泪","八斤","福仔","战虎"],counts={};
for(let seed=1;seed<=300;seed++){
 let z=seed;const rng=()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/4294967296);
 const ns=pool.slice();for(let i=ns.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[ns[i],ns[j]]=[ns[j],ns[i]]}
 const game=new BlackjackGame(ns.slice(0,5),{rng,rounds:15});let steps=0;
 while(!game.finished){assert.ok(++steps<1500);assert.ok(game.phase==="result"?game.nextRound():game.cpu());audit(game);
 for(const e of game.events.splice(0)){if(!e.skill)continue;const p=game.players.find(q=>q.name===e.name),role=game.role(p),effect=game.skill(p).effect;if(["forceDealer","upswap","chaos","pact"].includes(effect)){const key=role+":"+effect;counts[key]=(counts[key]||0)+1}}
 }
}
for(const key of ["player:forceDealer","player:upswap","player:chaos","dealer:chaos","player:pact"])assert.ok(counts[key]>0,key);
console.log("BJ v2.14: forced hit, public swap, revival, BJ break, pact, privacy, 300 CPU matches",counts);
`,ctx);
