// v2.6.0: ルール改定・階段・反応・選択型能力・通信・実物札保存則
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),ctx=vm.createContext({console});
for(const f of ["config.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","wiki-matchups-v260.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
const lan=fs.readFileSync(path.join(__dirname,"../js/lan.js"),"utf8");vm.runInContext(lan.slice(0,lan.indexOf("let peer=")),ctx);
console.log(vm.runInContext(`(()=>{
 const ok=(v,m)=>{if(!v)throw Error(m)},d=(r,s="♠")=>({r,s,id:s+r}),c=(n,s="♠")=>({n,s,id:s+n}),rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const a=[3,4,5].map(r=>d(r)),b=[4,5,6].map(r=>d(r,"♥")),q=[12,13,14,2].map(r=>d(r));
 ok(!dfGroup(a)&&dfGroup(a,true).kind==="run","toggle run");
 ok(dfGroup(q,true).count===4&&!dfGroup([d(2),d(3),d(4)],true),"A–2 and no wrap");
 ok(!dfGroup([d(3),d(4,"♥"),d(5)],true)&&dfGroup([d(3),d(4),d(15,"★")],true)?.kind==="run","same suit and joker");
 const f=dfGroup(a,true);ok(dfLegal(b,f,false,true,null,true)&&!dfLegal(b,f,true,true,null,true)&&!dfLegal([d(6),d(6,"♥"),d(6,"♦")],f,false,true,null,true),"run type and direction");
 let g=new Daifugo(["大发","壮壮","吐宝鼠","荔枝"],{rounds:2,run:false,eight:true,exchange:false,bonds:true},rng(123));g.turn=0;
 ok(g.activateSecondary("eight")&&!g.options.eight&&!g.activateSecondary("run"),"toggle off and shared limit");
 g.phase="result";g.nextRound();g.turn=0;ok(g.options.eight&&g.activateSecondary("run")&&g.options.run,"reset and toggle on");
 g.players[0].hand=[...a,d(13,"♣")];g.field=null;ok(g.canPlay(a)&&g.play(a)&&g.field.kind==="run","stair play");
 g=new Daifugo(["大发","壮壮","吐宝鼠","荔枝"],{rounds:1,eight:true,bonds:true});g.turn=0;
 let e=d(8),f4=d(4,"♥"),f2=d(4,"♦");g.players[0].hand=[e,d(13)];g.players[1].hand=[f4,f2,d(5)];g.field=null;
 ok(g.play([e])&&g.phase==="stop8"&&g.decideStop8([f4])&&g.players[1].uses===Infinity,"repeat reaction");
 g.turn=0;g.field=null;let e2=d(8,"♥");g.players[0].hand=[e2,d(13)];ok(g.play([e2])&&g.phase==="stop8"&&g.decideStop8([f2])&&g.players[1].uses===Infinity,"second reaction");
 g.turn=1;g.field=null;let f3=d(4,"♣");g.players[1].hand=[f3,d(6)];ok(g.activateSecondary("shield",[f3])&&!g.field&&g.players[1].secondaryBudget===2,"shield alternative with bond");
 g=new Daifugo(["吐宝鼠","大发","壮壮","福仔"],{rounds:1,eight:false,skills:true});g.turn=0;g.field=null;let diamond=d(3,"♦");g.players[0].hand=[diamond,d(9),d(7)];ok(g.play([diamond])&&g.players[0].gems===1,"gem earn");
 g.turn=0;g.field=null;let swap=g.players[0].hand[0];ok(g.activateSecondary("gem-swap",[swap])&&g.players[0].hand.includes(diamond)&&g.spent.includes(swap)&&g.players[0].gems===0,"physical gem swap");
 let s=new SevenGame(["巴陵君","天禄","混沌","福仔"],{rounds:2,tunnel:false},rng(42));s.turn=0;s.board.set("♠1",c(1));ok(!s.isLegal(c(13))&&s.canSecondary("tunnel"),"tunnel off");
 let v=lanSnapshot(s,0,1);ok(v.secondary.some(x=>x.id==="tunnel"&&x.enabled)&&!lanApply(s,1,{type:"action",action:"secondary",id:"tunnel",seq:1},1),"LAN validation");
 ok(lanApply(s,0,{type:"action",action:"secondary",id:"tunnel",seq:1},1)&&s.options.tunnel&&s.isLegal(c(13))&&!s.canSecondary("restore"),"LAN tunnel");
 s.phase="result";s.nextRound();s.turn=0;s.players[0].passes=2;ok(!s.options.tunnel&&s.activateSecondary("restore")&&s.players[0].passes===1,"reset and restore");
 ok(WIKI_MATCHUPS.every(m=>Object.keys(m).length===42&&Object.values(m).every(x=>NAMES.includes(x.opponent)&&x.plan.length>12)),"252 verified matchup entries");
 let games=0,actions=0,counts={};
 for(let i=0;i<160;i++){
  const seven=i%2===1;
  const names=seven?["巴陵君","天禄","混沌","美美"]:["大发","壮壮","吐宝鼠","巴赫"];
  const game=seven?new SevenGame(names,{rounds:3,tunnel:i%4===1,joker:true},rng(i+509)):new Daifugo(names,{rounds:3,run:i%4===0,eight:i%8===0,bonds:true,joker:true},rng(i+812));
  for(let n=0;!game.finished;n++){
   ok(n<3000,"CPU stalled");actions++;
   if(game.phase==="result"){ok(game.nextRound(),"next");continue}
   if(seven){if(!game.tryCpuSkill()){const card=game.chooseCpuMove();ok(card?game.play(card):game.pass(),"7 cpu action")}}
   else if(game.phase==="stop8")ok(game.cpuStop8(),"stop8");
   else if(game.phase==="choose")ok(game.choose(game.chooseWeak()),"choose");
   else if(game.phase==="exchange")ok(game.chooseExchange(game.chooseExchangeWeak()),"exchange");
   else if(!game.tryCpuSkill()){const cards=game.chooseMove();ok(cards?game.play(cards):game.pass(),"df cpu action")}
   const all=seven?[...game.board.values(),...game.jokerSpent,...game.players.flatMap(p=>p.hand)]:[...game.spent,...game.players.flatMap(p=>p.hand)];
   // 脱落・都落ちの札も既存エンジンの公開置場または捨て札に保存される。
   ok(all.length===53&&new Set(all.map(x=>x.id)).size===53,"card conservation "+(seven?"seven":"df"));
  }
  for(const e of game.log)if(e.kind)counts[e.kind]=(counts[e.kind]||0)+1;
  games++
 }
 return {games,actions,counts,matchups:252}
})()`,ctx));
