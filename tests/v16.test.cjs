const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");let now=0,id=0,timers=new Map();
const ctx=vm.createContext({console,Date:{now:()=>now},setTimeout(fn,ms){timers.set(++id,{fn,at:now+ms});return id},clearTimeout(i){timers.delete(i)},advance(ms){now+=ms;for(const [i,t] of [...timers])if(t.at<=now){timers.delete(i);t.fn()}}});
for(const f of ["config.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
console.log(vm.runInContext(`(()=>{
 const ok=(c,m)=>{if(!c)throw Error(m)},df=(r,s="♠")=>({r,s,id:s+r}),s7=(n,s="♠")=>({n,s,id:s+n});
 let fired=0;gameTimeout(()=>fired++,100);advance(30);gameSetPaused("info",true);gameSetPaused("audio",true);advance(500);ok(fired===0,"info suspended");gameSetPaused("info",false);advance(100);ok(!fired,"second reason");gameSetPaused("audio",false);advance(69);ok(!fired,"remaining");advance(1);ok(fired===1,"resume");
 let g=new Daifugo(["二两","天禄","壮壮","荔枝"],{rounds:1});g.turn=0;g.players[0].hand=[df(5),df(6)];g.activate([g.player.hand[0]]);ok(g.turn===2,"DF skip");
 g=new Daifugo(["獬豸","天禄","壮壮","猫猫泪"],{rounds:1});g.turn=0;g.players[0].hand=[df(3),df(6),df(7),df(9)];g.players[1].hand=[df(4,"♥"),df(8)];g.players[2].hand=[df(10)];g.players[3].hand=[df(11)];g.activate([g.player.hand[0]]);ok(g.demand.rank===4&&g.turn===1,"rank demand");ok(!g.canPlay([g.player.hand[1]])&&!g.pass()&&g.canPlay([g.player.hand[0]]),"must play designated rank");g.play([g.player.hand[0]]);ok(!g.demand,"demand cleared");
 g=new Daifugo(["荔枝","壮壮","天禄","猫猫泪"],{rounds:1,bonds:true});g.use(g.players[0],"test");ok(darkPlayer(g.players[0])&&g.players[0].darkUntilTurn===g.players[0].turnSerial+2,"bond cooldown");
 let v=new SevenGame(["荔枝","壮壮","天禄","猫猫泪"],{rounds:1,joker:true});ok(v.players.flatMap(p=>p.hand).length===49,"53 deck");let j=v.players.find(p=>p.hand.some(c=>c.joker));v.turn=j.i;let slot=v.jokerTargets()[0];ok(v.play(j.hand.find(c=>c.joker),false,slot.id)&&v.board.get(slot.id).joker,"joker placement");let owner=v.players.find(p=>p.hand.some(c=>c.id===slot.id));v.turn=owner.i;ok(v.play(owner.hand.find(c=>c.id===slot.id))&&!v.board.get(slot.id).joker&&v.jokerSpent.length===1,"joker replacement");
 // 谢兰兰の追加交換が最後の山札を消費しても、通常ドローで未定義札を追加しない。
 const fixedBridge=new BridgeGame(["谢兰兰","天禄","核桃","福仔"],()=>0.4,{skills:true});
 fixedBridge.discard.push(...fixedBridge.deck.splice(0,fixedBridge.deck.length-1));fixedBridge.player.stalled=2;
 ok(fixedBridge.draw()&&fixedBridge.phase==="play","last deck card refill");
 const fixedCards=[...fixedBridge.deck,...fixedBridge.discard,...fixedBridge.players.flatMap(q=>q.hand)];
 ok(fixedCards.every(Boolean)&&fixedCards.length===53&&new Set(fixedCards.map(c=>c.id)).size===53,"last-deck song conservation");
 let s7Matches=0,bridgeMatches=0,skills=new Set();
 const rngFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

 for(let i=0;i<160;i++){let names=Array.from({length:5},(_,j)=>NAMES[(i+j*7)%NAMES.length]);v=new SevenGame(names,{rounds:1,skills:true,joker:true},rngFor(i+1000));for(let t=0;v.phase!=="result"&&t<500;t++){if(!v.tryCpuSkill()){const c=v.chooseCpuMove();c?v.play(c):v.pass()}const all=[...v.board.values(),...v.players.flatMap(p=>p.hand),...v.jokerSpent];ok(all.length===53&&new Set(all.map(c=>c.id)).size===53,"S7 joker conservation")}ok(v.phase==="result","S7 finish");s7Matches++;
 let b=new BridgeGame(names,rngFor(i+1),{skills:true,bonds:true});for(let t=0;b.phase!=="result"&&t<2000;t++){ok(b.cpu(),"BR CPU stuck");const all=[...b.deck,...b.discard,...b.players.flatMap(p=>p.hand.concat(p.melds.flatMap(m=>m.cards)))];ok(all.length===53&&new Set(all.map(c=>c.id)).size===53,"BR card conservation");for(const e of b.events)skills.add(e.name);b.events=[]}ok(b.phase==="result","BR finish");bridgeMatches++}
 return {s7Matches,bridgeMatches,skillsTriggered:skills.size}
})()`,ctx));
