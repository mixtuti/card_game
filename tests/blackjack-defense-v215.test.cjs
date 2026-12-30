"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert});
for(const f of ["config","blackjack/skills","blackjack/engine"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
const c=(r,s)=>({r,s,id:s+r}),base=["天禄","福仔","壮壮","四不像","核桃"],p0=[c(10,"♠"),c(6,"♥")],p1=[c(9,"♣"),c(10,"♦")],p2=[c(4,"♦"),c(5,"♦")],p3=[c(2,"♥"),c(3,"♣")],d=[c(10,"♥"),c(7,"♦")];
function fixed(names,pairs,draws=[],opts={},insuranceFor=-1){
 const g=new BlackjackGame(names,{rng:()=>.3,...opts}),sequence=[...pairs.map(h=>h[0]),...pairs.map(h=>h[1]),...draws],ids=new Set(sequence.map(x=>x.id));assert.equal(ids.size,sequence.length);g.deck=bjDeck(()=>.5).filter(x=>!ids.has(x.id)).concat(sequence.slice().reverse());
 while(g.phase==="bet")assert.ok(g.bet(2));while(g.phase==="insurance")assert.ok(g.insure(g.turn===insuranceFor?1:0));return g
}
function audit(g){assert.equal(g.allCards().length,52);assert.equal(new Set(g.allCards().map(x=>x.id)).size,52);assert.equal(g.players.reduce((s,p)=>s+p.points,0),300);assert.ok(g.players.every(p=>p.points>=0&&Number.isInteger(p.points)&&p.uses>=0));if(g.phase!=="result"){assert.ok(g.liability()<=g.dealer.points);for(const i of g.seats)assert.ok(g.committed(g.players[i])<=g.players[i].points)}}
function finish(g){let n=0;while(g.phase!=="result"){assert.ok(++n<100);assert.ok(g.canStand()?g.stand():g.hit())}audit(g)}
const hand=(g,i)=>JSON.stringify(g.players[i].hand);
// 追撃: 初手ハード12～16と強い公開札。発動が自分の手番終了を伴う。
let g=fixed(["辟邪",...base.slice(1)],[p0,p1,p2,p3,d],[c(10,"♣")]);assert.ok(g.canSkill());assert.ok(g.activate());assert.equal(g.players[0].status,"stand");assert.equal(g.turn,1);assert.equal(g.forcedDealerMin,17);while(g.phase==="player")g.stand();assert.ok(g.mustDealerHit());assert.equal(g.canStand(),false);assert.ok(g.hit());assert.equal(g.phase,"result");audit(g);
g=fixed(["辟邪",...base.slice(1)],[p0,p1,p2,p3,[c(7,"♥"),c(10,"♣")]]);assert.equal(g.canSkill(),false);assert.equal(g.activate(),false);finish(g);
g=fixed(["辟邪",...base.slice(1)],[[c(10,"♠"),c(8,"♥")],p1,p2,p3,d]);assert.equal(g.canSkill(),false);finish(g);
// 巴赫: 3枚18～20、17〜19と21は通常ステイ。20のみ強制HIT。
for(const target of [17,19,20]){
 g=fixed(["巴赫",...base.slice(1)],[[c(10,"♠"),c(4,"♥")],p1,p2,p3,[c(10,"♥"),c(target-10,target===19?"♥":"♣")]],[c(4,"♠"),c(12,"♣")]);assert.equal(g.canSkill(),false);assert.ok(g.hit());assert.ok(g.canSkill());assert.ok(g.activate());assert.equal(g.forcedDealerMin,20);while(g.phase==="player")g.stand();assert.equal(g.mustDealerHit(),target===20);assert.equal(g.canStand(),target!==20);finish(g)
}
// 大博打からBJを守る。自己ハンド含む他の札のみ移動、回数を消費し元のナチュラル配当を維持。
g=fixed(["穷奇","混沌","壮壮","四不像","核桃"],[p0,[c(14,"♠"),c(13,"♦")],p2,p3,d]);const before=hand(g,1);assert.ok(g.activate());assert.equal(hand(g,1),before);assert.ok(bjNatural(g.players[1]));assert.equal(g.players[1].uses,0);assert.equal(g.players[1].hands[0].interference,"妨害防御");assert.ok(g.events.some(e=>e.kind==="rule-bj-shield"));finish(g);assert.equal(g.players[1].delta,3);
// 広域防御は混沌・狻猊が対象。谢兰兰は通常敗北の損失軽減で、シャッフルを防がない。
g=fixed(["八斤","混沌","狻猊","谢兰兰","核桃"],[p0,p1,p2,p3,d]);const all=g.players.map(p=>JSON.stringify(p.hand));assert.ok(g.activate());assert.equal(hand(g,1),all[1]);assert.equal(hand(g,2),all[2]);assert.equal(g.players[1].uses,0);assert.equal(g.players[2].uses,0);assert.equal(g.players[3].uses,1);audit(g);finish(g);
// 伏せ札交換を防ぐが、ガイドや対象判定では伏せ札の内容を参照しない。
g=fixed(["黄四","福仔","壮壮","四不像","混沌"],[p0,p1,p2,p3,d]);const hidden=g.dealer.hand,raw=JSON.stringify(hidden),own=hand(g,0),stock=g.deck;g.dealer.hand=new Proxy(hidden,{get(t,k){if(k==="0")return t[0];throw Error("hidden")}});g.deck=new Proxy(stock,{get(t,k){if(k==="length")return t.length;throw Error("deck")}});assert.ok(g.canSkill());assert.ok(g.publicAdvice().some(x=>x.kind==="skill"));g.dealer.hand=hidden;g.deck=stock;assert.ok(g.activate(null,"♥6"));assert.equal(hand(g,4),raw);assert.equal(hand(g,0),own);assert.equal(g.dealer.uses,0);finish(g);
// 個別交換はshieldのみ防御、anchorは通常の札交換を防がない。
for(const [n,blocked] of [["混沌",true],["狻猊",false]]){
 g=fixed(["兔爷",n,"壮壮","四不像","核桃"],[p0,p1,p2,p3,d]);const old=hand(g,1);assert.ok(g.activate("1:0:♦10","♥6"));assert.equal(hand(g,1)===old,blocked);assert.equal(g.players[1].uses,blocked?0:1);finish(g)
}
// 全札再配牌は公開・非公開両方の防御を尊重。保険や手札数を維持。
g=fixed(["穷大长","狻猊","壮壮","四不像","混沌"],[p0,p1,p2,p3,d]);const b1=hand(g,1),b4=hand(g,4);assert.ok(g.activate("1:0"));assert.equal(hand(g,1),b1);assert.equal(hand(g,4),b4);assert.equal(g.discard.length,0);assert.equal(g.players[1].uses,0);assert.equal(g.dealer.uses,0);audit(g);finish(g);
// 初手ディーラーBJ: 保険とは別会計、半減/引き分け、低い手は通常負け。
g=fixed(["荔枝","谛听","壮壮","四不像","核桃"],[p0,p1,p2,p3,[c(14,"♥"),c(13,"♣")]],[],{},0);assert.equal(g.phase,"result");assert.equal(g.players[0].delta,1);assert.equal(g.players[0].insuranceDelta,2);assert.equal(g.players[1].delta,0);assert.equal(g.players[2].delta,-2);assert.equal(g.players[0].uses,0);assert.equal(g.players[1].uses,0);audit(g);
// 未使用防御の一般勝負救済。
g=fixed(["混沌",...base.slice(1)],[[c(10,"♠"),c(6,"♥")],p1,p2,p3,d]);finish(g);assert.equal(g.players[0].delta,0);
g=fixed(["狻猊",...base.slice(1)],[[c(10,"♠"),c(8,"♥")],p1,p2,p3,[c(10,"♥"),c(9,"♦")]]);finish(g);assert.equal(g.players[0].delta,-1);
// ディーラー安全な2択: 16からA(17)と10(BUST)、Aを採用。
g=fixed([...base.slice(0,4),"七十七"],[p0,p1,p2,p3,[c(10,"♥"),c(6,"♣")]],[c(10,"♣"),c(14,"♣")]);while(g.phase==="player")g.stand();assert.ok(g.canSkill());assert.ok(g.activate());assert.equal(g.value(g.dealer),17);assert.equal(g.discard.at(-1).id,"♣10");finish(g);
// 初手再配牌は通常21、ナチュラルではない。
g=fixed([...base.slice(0,4),"狻猊"],[p0,p1,p2,p3,[c(10,"♥"),c(6,"♣")]],[c(14,"♣"),c(13,"♣")]);while(g.phase==="player")g.stand();assert.ok(g.activate());assert.equal(g.value(g.dealer),21);assert.equal(bjNatural(g.dealer),false);finish(g);
// 19点プレイヤーへの強制HIT、スキル対象とバースト。
g=fixed([...base.slice(0,4),"巴陵君"],[p0,p1,p2,p3,d],[c(10,"♣")]);while(g.phase==="player")g.stand();assert.deepEqual(g.skillTargetOptions().map(x=>x.id),["1:0"]);assert.equal(g.activate("0:0"),false);assert.ok(g.activate("1:0"));assert.equal(g.players[1].status,"bust");assert.equal(g.value(g.dealer),17);finish(g);
// 正義の秤は2点差だけ（通常19対21）。初手のBJとは別。
g=fixed([...base.slice(0,4),"獬豸"],[[c(10,"♠"),c(6,"♥")],p1,p2,p3,[c(10,"♥"),c(9,"♦")]],[c(5,"♠")]);assert.ok(g.hit());while(g.phase==="player")g.stand();assert.ok(g.stand());assert.equal(g.players[0].delta,0);assert.equal(g.dealer.uses,0);audit(g);
console.log("Defense, initial BJ counter, conditions, dealer variants, funds, cards OK");
`,ctx);
