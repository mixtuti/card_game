"use strict";
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert});
for(const f of ["config.js","sweets/skills.js","sweets/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
vm.runInContext(`
function seed(n){return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}}
function conservation(g){const cards=[...g.deck,...g.discard,...g.players.flatMap(x=>x.hand)];assert.equal(cards.length,ctDeck().length);assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);assert.ok(g.discard.length);if(g.phase==="play"){assert.ok(g.player);assert.ok(g.players.every(p=>p.hand.length>0));assert.ok(CT_KEYS.includes(g.color));assert.ok(g.debt>=0)}}
function fixture(names=["天禄","壮壮","核桃"],rules={},skills=false){const g=new SweetsGame(names,{rng:seed(1),humans:0,skills,bonds:false,rounds:1,rules});const pool=ctDeck();const pick=(color,kind,num)=>{const idx=pool.findIndex(c=>c.color===color&&c.kind===kind&&(num==null||num===c.num));assert.ok(idx>=0);return pool.splice(idx,1)[0]};const set=(top,hands,turn=0)=>{g.discard=[pick(...top)];g.color=g.top.color;for(let i=0;i<hands.length;i++)g.players[i].hand=hands[i].map(x=>pick(...x));g.deck=pool;g.begin(turn);conservation(g);return g};return {g,set}}
const R="berry",Y="citrus",G="matcha",P="grape",N="number";
{
 const {g,set}=fixture(undefined,{stack:true});set([R,N,3],[[[R,"draw2"],[Y,N,1]],[[Y,"draw2"],[G,N,4]],[[P,N,8],[P,N,7]]]);
 assert.ok(g.play([g.player.hand[0].id],{declared:true}));assert.equal(g.debt,2);assert.equal(g.turn,1);
 assert.ok(g.play([g.player.hand[0].id],{declared:true}));assert.equal(g.debt,4);assert.equal(g.turn,2);
 const n=g.player.hand.length;assert.ok(g.draw());assert.equal(g.players[2].hand.length,n+4);assert.equal(g.debt,0);assert.equal(g.turn,0);conservation(g);
}
{
 const {g,set}=fixture(undefined,{});set([R,N,3],[[[R,N,2],[Y,N,2]],[[Y,N,3]],[[P,N,7]]]);assert.ok(g.play([g.player.hand[0].id]));assert.equal(g.players[0].hand.length,3);assert.equal(g.turn,1);conservation(g);
}
{
 const {g,set}=fixture(undefined,{exchange:true});set([R,N,7],[[[R,N,7],[Y,N,2],[Y,N,3]],[[P,N,3]],[[P,N,7],[Y,N,7]]]);const old=g.players[1].hand[0].id;assert.equal(g.play([g.player.hand[0].id]),false);assert.ok(g.play([g.player.hand[0].id],{target:1}));assert.equal(g.players[0].hand[0].id,old);assert.equal(g.players[1].hand.length,2);conservation(g)
}
{
 const {g,set}=fixture(undefined,{exchange:true});set([R,N,1],[[[R,N,0],[Y,N,2],[Y,N,3]],[[P,N,3]],[[P,N,7],[Y,N,7]]]);const ids=g.players.map(p=>p.hand.map(c=>c.id));assert.ok(g.play([ids[0][0]]));assert.deepEqual(g.players[1].hand.map(c=>c.id),ids[0].slice(1));assert.deepEqual(g.players[2].hand.map(c=>c.id),ids[1]);conservation(g)
}
for(const rule of ["multi","run","five"]){
 const {g,set}=fixture(undefined,{[rule]:true});const a=rule==="multi"?[[R,N,3],[Y,N,3]]:rule==="run"?[[R,N,3],[R,N,4],[R,N,5]]:[[R,N,3],[R,N,2]];set([R,N,1],[a,[[P,N,3]],[[P,N,7]]]);assert.ok(g.legal(g.player.hand.map(c=>c.id)));assert.ok(g.play(g.player.hand.map(c=>c.id)));assert.equal(g.winner,0);conservation(g)
}
{
 const {g,set}=fixture(undefined,{noFinish:true});set([R,N,3],[[[R,"skip"]],[[P,N,3]],[[P,N,7]]]);assert.equal(g.legal([g.player.hand[0].id]),false);assert.ok(g.draw());conservation(g)
}
{
 const {g,set}=fixture(undefined,{});set([R,N,3],[[[null,"burst"],[R,N,2]],[[P,N,3]],[[P,N,7]]]);assert.equal(g.legal([g.player.hand[0].id]),false);conservation(g)
}
{
 const {g,set}=fixture(["大发","天禄","穷奇"],{},true);set([R,N,3],[[[Y,N,3],[R,N,2]],[[P,N,3],[P,N,4]],[[G,N,7]]]);assert.ok(g.activate({}));assert.equal(g.lock,3);assert.equal(g.legal([g.player.hand[1].id]),false);assert.ok(g.play([g.player.hand[0].id],{declared:true}));g.draw();assert.equal(g.lock,null);conservation(g)
}
{
 const {g,set}=fixture(["天禄","壮壮","核桃"],{},true);set([R,N,3],[[[R,"draw2"],[Y,N,2]],[[P,N,3]],[[P,N,7]]]);const n=g.players[1].hand.length;assert.ok(g.play([g.player.hand[0].id],{declared:true}));assert.equal(g.players[1].hand.length,n);assert.equal(g.players[1].uses,1);conservation(g)
}
{
 const {g,set}=fixture(undefined,{});set([R,N,3],[[[P,N,2]],[[P,N,3]],[[P,N,7]]]);const j=g.deck.findIndex(c=>c.kind==="draw2"&&c.color===R);g.deck.push(g.deck.splice(j,1)[0]);assert.ok(g.draw());assert.equal(g.turn,1);assert.equal(g.players[0].hand.length,2);conservation(g)
}
assert.equal(Object.keys(CT_SKILLS).length,42);assert.ok(NAMES.every(n=>CT_SKILLS[n]));assert.equal(Object.keys(BOND_RULES.sweets).length,23);
let rounds=0,actions=0,stalls=0,seen=new Set(),skills=new Set(),bonds=new Set();
for(let t=0;t<420;t++){
 const rng=seed(t+100),n=2+t%7,names=ctShuffle(NAMES,rng).slice(0,n);
 if(t<BOND_PAIRS.length*10){const b=BOND_PAIRS[t%BOND_PAIRS.length];names.splice(0,2,...b.names);for(let i=2;i<names.length;i++)if(names.slice(0,i).includes(names[i]))names[i]=NAMES.find(x=>!names.includes(x))}
 const rules=Object.fromEntries(Object.keys(CT_RULES).map((k,i)=>[k,t%3===0||t%3===1&&rng()<.5]));const g=new SweetsGame(names,{rng,humans:0,rounds:3,skills:t%7!==0,bonds:true,rules});names.forEach(n=>seen.add(n));
 let guard=0;while(!g.finished){assert.ok(++guard<1800,"never ending");conservation(g);if(g.phase==="result"){rounds++;if(g.history.at(-1).exhausted)stalls++;assert.ok(g.nextRound());conservation(g);continue}assert.ok(g.cpu(),"CPU could not act");actions++;for(const e of g.events){if(e.kind==="skill"&&CT_SKILLS[e.name]?.name===e.title)skills.add(e.name);if(BOND_PAIRS.some(b=>b.title===e.title))bonds.add(e.title)}g.events.length=0;conservation(g)}
 rounds++;if(g.history.at(-1).exhausted)stalls++;assert.equal(g.history.length,3)
}
console.log({games:420,rounds,actions,stalls,characters:seen.size,skills:skills.size,unseenSkills:NAMES.filter(n=>!skills.has(n)),bonds:bonds.size});
`,ctx);
