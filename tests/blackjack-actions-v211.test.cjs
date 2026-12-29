"use strict";
// 固定配牌による追加ルール・資金・物理札・非公開情報の回帰テスト。
const fs = require("node:fs"),
    path = require("node:path"),
    vm = require("node:vm"),
    assert = require("node:assert/strict");
const ctx = vm.createContext({
    console,
    assert
});
for (const f of ["config", "blackjack/skills", "blackjack/engine", "seven/skills", "seven/engine"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", f + ".js"), "utf8"), ctx, {
    filename: f
});
vm.runInContext(`
const names=["天禄","吐宝鼠","壮壮","辟邪","四不像"],c=(r,s)=>({r,s,id:s+r}),R=(r,s)=>c(r,s);
function fixed(pairs,draws=[],options={}){
 const g=new BlackjackGame(names,{rounds:5,skills:false,...options}),ordered=[...pairs.map(h=>h[0]),...pairs.map(h=>h[1]),...draws],ids=new Set(ordered.map(x=>x.id));assert.equal(ids.size,ordered.length);
 g.deck=bjDeck(()=>.5).filter(x=>!ids.has(x.id)).concat(ordered.slice().reverse());
 while(g.phase==="bet")assert.ok(g.bet(2));return g
}
function finish(g){let n=0;while(g.phase!=="result"){assert.ok(++n<100);assert.ok(g.phase==="insurance"?g.insure(0):g.phase==="player"?g.stand():g.cpu())}assert.equal(g.players.reduce((s,p)=>s+p.points,0),300);assert.equal(g.allCards().length,52);assert.equal(new Set(g.allCards().map(x=>x.id)).size,52)}
// BJ同士は引分け、保険は別会計。ディーラーの伏せ札は選択完了まで非公開。
let g=fixed([[R(14,"♠"),R(10,"♥")],[R(9,"♣"),R(8,"♣")],[R(4,"♦"),R(5,"♦")],[R(2,"♥"),R(3,"♥")],[R(14,"♥"),R(13,"♣")]]);
assert.equal(g.phase,"insurance");assert.equal(g.revealed,false);assert.deepEqual(g.insuranceOptions(),[0,1]);assert.equal(g.insure(2),false);
let hole=g.dealer.hand,deck=g.deck,before=JSON.stringify(g.publicAdvice());g.dealer.hand=new Proxy(hole,{get(t,k){if(k==="0")return t[0];throw Error("hidden")}});g.deck=new Proxy(deck,{get(t,k){if(k==="length")return t.length;throw Error("deck")}});assert.equal(JSON.stringify(g.publicAdvice()),before);g.dealer.hand=hole;g.deck=deck;
assert.ok(g.insure(1));assert.ok(g.insure(1));assert.ok(g.insure(0));assert.ok(g.insure(0));assert.equal(g.phase,"result");assert.equal(g.players[0].delta,2);assert.equal(g.players[1].delta,0);assert.equal(g.players[2].delta,-2);finish(g);
// Aで保険不成立→8のスプリット→片方だけ1点のダブル→独立精算。
g=fixed([[R(8,"♠"),R(8,"♥")],[R(9,"♣"),R(7,"♣")],[R(4,"♦"),R(5,"♦")],[R(2,"♥"),R(3,"♥")],[R(14,"♥"),R(6,"♣")]],[R(3,"♠"),R(10,"♣"),R(10,"♦")]);
assert.ok(g.insure(1));while(g.phase==="insurance")assert.ok(g.insure(0));assert.equal(g.turn,0);assert.equal(g.revealed,false);assert.ok(g.canSplit());assert.ok(g.split());assert.equal(g.player.hands.length,2);assert.equal(g.canSplit(),false);assert.equal(g.canSurrender(),false);assert.deepEqual(g.doubleOptions(),[1,2]);assert.equal(g.double(3),false);assert.ok(g.double(1));assert.equal(g.player.handIndex,1);assert.equal(g.player.hands[0].bet,3);assert.equal(g.player.hands[0].hand.length,3);assert.ok(g.stand());finish(g);assert.equal(g.players[0].delta,4);assert.equal(g.players[0].insuranceDelta,-1);assert.deepEqual(g.last.rows[0].hands.map(h=>h.result),[3,2]);
// Aの分割は各1枚のみ、21でも通常勝利。
g=fixed([[R(14,"♠"),R(14,"♥")],[R(9,"♣"),R(7,"♣")],[R(4,"♦"),R(5,"♦")],[R(2,"♥"),R(3,"♥")],[R(10,"♥"),R(9,"♦")]],[R(13,"♣"),R(11,"♣")]);assert.ok(g.split());assert.notEqual(g.turn,0);assert.ok(g.players[0].hands.every(h=>h.hand.length===2&&h.status==="stand"&&!bjNatural(h)));finish(g);assert.equal(g.players[0].delta,4);
// サレンダーは初手のみ、負担は半分。
g=fixed([[R(10,"♠"),R(6,"♥")],[R(9,"♣"),R(7,"♣")],[R(4,"♦"),R(5,"♦")],[R(2,"♥"),R(3,"♥")],[R(10,"♥"),R(7,"♦")]]);assert.ok(g.canSurrender());assert.ok(g.surrender());assert.equal(g.players[0].status,"surrender");finish(g);assert.equal(g.players[0].delta,-1);
// 通常BLACK JACKは1.5倍の利益。
g=fixed([[R(14,"♠"),R(13,"♥")],[R(9,"♣"),R(7,"♣")],[R(4,"♦"),R(5,"♦")],[R(2,"♥"),R(3,"♥")],[R(10,"♥"),R(7,"♦")]]);finish(g);assert.equal(g.players[0].delta,3);
// 能力は2ハンド共通。天禄のバースト回避は最初のハンドのみ。
g=fixed([[R(8,"♠"),R(8,"♥")],[R(9,"♣"),R(7,"♣")],[R(4,"♦"),R(5,"♦")],[R(2,"♥"),R(3,"♥")],[R(10,"♥"),R(7,"♦")]],[R(4,"♣"),R(5,"♣"),R(10,"♣"),R(10,"♦")],{skills:true});
assert.ok(g.split());assert.ok(g.hit());assert.equal(g.player.handIndex,1);assert.equal(g.player.uses,0);assert.ok(g.hit());assert.equal(g.players[0].hands[1].status,"bust");finish(g);
// ローカルルールOFF。
g=fixed([[R(8,"♠"),R(8,"♥")],[R(9,"♣"),R(7,"♣")],[R(4,"♦"),R(5,"♦")],[R(2,"♥"),R(3,"♥")],[R(14,"♥"),R(6,"♣")]],[],{surrender:false,insurance:false,double:false,split:false});
assert.equal(g.phase,"player");assert.equal(g.canSplit(),false);assert.equal(g.canSurrender(),false);assert.equal(g.canDouble(),false);finish(g);
// 資金保存、物理札の一意性、予約額の境界、CPU完走。
let actions=0,rounds=0,splits=0,insurance=0,doubles=0,surrenders=0;
for(let seed=0;seed<1000;seed++){let z=seed;const rng=()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/4294967296);const a=NAMES.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}const game=new BlackjackGame(a.slice(0,5),{rng,rounds:15,skills:seed%2===0,surrender:seed%5!==0,insurance:seed%7!==0,split:seed%11!==0,double:seed%13!==0});let n=0;while(!game.finished){assert.ok(++n<2000);if(game.phase==="result"){rounds++;assert.ok(game.nextRound())}else{assert.ok(game.liability()<=game.dealer.points);for(const i of game.seats)assert.ok(game.committed(game.players[i])<=game.players[i].points);assert.ok(game.cpu())}const all=game.allCards();assert.equal(all.length,52);assert.equal(new Set(all.map(x=>x.id)).size,52);assert.ok(game.players.every(p=>p.points>=0&&Number.isInteger(p.points)&&p.uses>=0));assert.equal(game.players.reduce((s,p)=>s+p.points,0),300)}rounds++;actions+=n;for(const h of game.history)for(const row of h.rows){splits+=row.hands.length>1;insurance+=row.insurance>0;surrenders+=row.hands.some(x=>x.why==="サレンダー");}doubles+=game.log.filter(x=>x.includes("ダブルダウン：")).length}
assert.ok(splits>0&&insurance>0&&surrenders>0&&doubles>0);console.log({rounds,actions,splits,insurance,doubles,surrenders});
// 巴赫：♠6・8のどちらでも任意発動。通常配置で消費せず、封鎖は次の自分の番で解除。
const sg=new SevenGame(["巴赫","天禄","壮壮","辟邪","四不像"],{rounds:1,skills:true,bonds:false},()=>.3);
sg.turn=0;const sp=n=>({s:"♠",n,id:"♠"+n});sg.board=new Map([["♠7",sp(7)]]);sg.players[0].hand=[sp(6),sp(8),sp(5)];sg.players[1].hand=[sp(9),{s:"♥",n:6,id:"♥6"}];sg.players[0].uses=1;sg.players[0].activeUsed=false;sg.locks.clear();
assert.ok(sg.canActivate(sg.player.hand[0]));assert.ok(sg.canActivate(sg.player.hand[1]));assert.ok(sg.activate(sg.player.hand[1]));assert.equal(sg.players[0].uses,0);assert.equal(sg.locks.get("♠"),0);assert.equal(sg.isLegal(sp(9),sg.players[1]),false);sg.releaseLocks(0);assert.ok(sg.isLegal(sp(9),sg.players[1]));
console.log("Fixed hand rules + Bahe seal OK");
`, ctx);