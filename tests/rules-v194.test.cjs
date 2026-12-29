// v1.9.4: 条件緩和、トンネル、配当分布、CPU対戦および通信スナップショット。
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),ctx=vm.createContext({console});
for(const f of ["config.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","snack/skills.js","snack/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
const lan=fs.readFileSync(path.join(__dirname,"../js/lan.js"),"utf8");vm.runInContext(lan.slice(0,lan.indexOf("let peer=")),ctx);
console.log(vm.runInContext(`(()=>{
 const ok=(v,m)=>{if(!v)throw Error(m)},c=(n,s="♠")=>({n,s,id:s+n}),d=(r,s="♠")=>({r,s,id:r===15?"JOKER":s+r});
 function df(name,hands,field=null){const g=new Daifugo([name,"壮壮","福仔","四不像"],{rounds:1});g.players.forEach((p,i)=>p.hand=hands[i]);g.turn=0;g.field=field?{...dfGroup(field),player:3}:null;g.spent=field||[];return g}
 let a=d(8),b=d(13),four=d(4,"♥"),g=df("二两",[[a,b],[four,d(6)],[d(5),d(9)],[d(7),d(10)]]);
 ok(g.play([a])&&g.phase==="stop8"&&g.canStop8([four]),"one four");
 ok(g.decideStop8([four])&&g.field.count===1&&g.field.rank===4&&g.turn===2&&g.players[1].uses===Infinity,"one four overrides cut");
 const three=d(3,"♥"),three2=d(3,"♦"),joker=d(15,"★"),opponents=[[d(4),d(9)],[d(6),d(12)],[d(5),d(10)]];
 for(const cards of [[three,three2],[three,joker]]){
  g=df("八斤",[[...cards,d(11)],...opponents],[d(2,"♥")]);g.lock="♣";g.demand={seat:0,rank:14};
  ok(!g.canActivate([three])&&!g.canPlay(cards)&&g.canActivate(cards)&&g.activate(cards)&&!g.field&&!g.lock&&!g.demand&&g.turn===0,"two-card sandstorm");
  ok(g.players[0].uses===0&&cards.every(x=>g.spent.includes(x)),"charge and cards");
 }
 function seven(tunnel,first="巴陵君"){const x=new SevenGame([first,"天禄","壮壮","福仔"],{rounds:1,skills:true,tunnel,joker:true});x.turn=0;return x}
 const ace=c(1),king=c(13),queen=c(12),two=c(2),j={n:0,s:"★",id:"joker",joker:true};
 for(const enabled of [false,true]){
  const s=seven(enabled);s.board.set(ace.id,ace);ok(!!s.isLegal(king)===enabled,"A to K");ok(!s.isLegal(c(13,"♥")),"same suit");s.board.delete(ace.id);s.board.set(king.id,king);ok(!!s.isLegal(ace)===enabled,"K to A");
  s.board.delete(king.id);s.board.set(ace.id,ace);ok(s.jokerTargets().some(x=>x.id===king.id)===enabled,"joker tunnel");
  s.locks.set("♠",1);ok(!s.isLegal(king),"lock blocks tunnel");s.locks.clear();
  const v=lanSnapshot(s,0,1);ok(v.tunnel===enabled&&v.players.every(p=>!p.hand),"host snapshot and privacy");
 }
 let s=seven(true);s.board.set(two.id,two);s.players[0].hand=[ace,king,queen];ok(s.play(ace)&&s.board.has(king.id)&&s.players[0].hand.length===1&&s.events.some(e=>e.kind==="rule-tunnel"),"chain across tunnel");
 s=seven(true,"辟邪");s.board.set(king.id,king);s.players[0].hand=[two,queen];ok(s.bridgeLegal(two)&&s.activate(two)&&s.board.has(two.id)&&!s.board.has(ace.id),"bridge wraps");
 s=seven(true);s.board.set(ace.id,ace);s.players[0].hand=[j,c(9,"♥")];s.players[1].hand=[king,c(10,"♥")];ok(s.play(j,false,king.id)&&s.board.get(king.id).joker,"place joker at far edge");s.turn=1;ok(s.play(king)&&!s.board.get(king.id).joker&&s.jokerSpent.length===1,"replace tunnel joker");
 let sevenMatches=0,tunnelEvents=0;
 for(let n=0;n<240;n++){
  const names=Array.from({length:5},(_,i)=>NAMES[(n+i*7)%NAMES.length]);
  const g=new SevenGame(names,{rounds:2,skills:n%3!==0,tunnel:true,joker:n%2===0,bonds:true});
  for(let step=0;!g.finished;step++){
   ok(step<1200,"seven terminates");if(g.phase==="result"){g.nextRound();continue}
   if(!g.tryCpuSkill()){const card=g.chooseCpuMove();ok(card?g.play(card):g.pass(),"legal move")}
   const all=[...g.board.values(),...g.jokerSpent,...g.players.flatMap(p=>p.hand)];ok(all.length===(g.options.joker?53:52)&&new Set(all.map(c=>c.id)).size===all.length,"seven cards");
   tunnelEvents+=g.events.filter(e=>e.kind==="rule-tunnel").length;g.events=[];
  }
  sevenMatches++;
 }
 // Force a collision then award the accumulated pot, including same-suit bonus.
 let snack=new SnackGame(["a","b"],()=>.31);const p0=snack.pot;snack.players[0].hand=[c(3,"♥"),c(7,"♥")];snack.players[1].hand=[c(3,"♣"),c(9,"♣")];
 ok(snack.choose(0,"♥3")&&snack.choose(1,"♣3")&&snack.last.winner===null&&snack.carry===p0,"carry after collision");ok(snack.next()&&snack.carryIn===p0&&snack.pot===snack.basePot+p0,"carry into next base");
 snack.target=c(7,"♥");ok(snack.choose(0,"♥7")&&snack.choose(1,"♣9")&&snack.last.award===snack.pot+1&&snack.carry===0,"award with bonus");
 let snackMatches=0,carryRounds=0,maxPot=0;
 for(let n=0;n<300;n++){
  const names=Array.from({length:2+n%4},(_,i)=>NAMES[(n+i*7)%NAMES.length]),g=new SnackGame(names,Math.random,{skills:n%2===0,bonds:true}),base=[];let paid=0;
  for(let r=1;r<=7;r++){ok(g.round===r,"round");base.push(g.basePot);ok(g.pot===g.basePot+g.carryIn,"pot split");if(g.carryIn)carryRounds++;maxPot=Math.max(maxPot,g.pot);
   for(const p of g.players)ok(g.chooseCpu(p.i),"snack choose");const l=g.last;
   if(l.winner!==null){paid+=l.award-Number(l.choices[l.winner].card.s===l.target.s);ok(g.carry===0,"winner carry clears")}else ok(g.carry===g.pot,"no winner carry");
   const all=g.deck.concat(g.used,g.players.flatMap(p=>p.hand));ok(all.length===52&&new Set(all.map(c=>c.id)).size===52,"snack cards");
   if(r<7)ok(g.next(),"next")
  }
  ok(base.slice().sort((a,b)=>a-b).join()==="1,2,2,3,4,4,5"&&paid+g.carry===21&&g.finished,"fixed total variable rounds");snackMatches++;
 }
 return {sevenMatches,tunnelEvents,snackMatches,carryRounds,maxPot}
})()`,ctx));
