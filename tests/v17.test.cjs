const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict"),ctx=vm.createContext({console,assert});
for(const f of ["config.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js","snack/skills.js","snack/engine.js","sweets/skills.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
console.log(vm.runInContext(`(()=>{
 const ok=(c,m)=>{if(!c)throw Error(m)};
 for(const game of Object.keys(BOND_RULES))for(const b of BOND_PAIRS){const ps=b.names.map(name=>({name,uses:2}));setupBonds(ps,true,game);ok(ps.every(p=>p.bondId===b.id&&p.bondRemaining===1),"mutual setup");setupBonds(ps,false,game);ok(ps.every(p=>!p.bondId),"off");ok(BOND_RULES[game][b.id],"all descriptions")}
 for(const C of [Daifugo,SevenGame]){const g=new C(["壮壮","荔枝","天禄","辟邪"],{rounds:1,skills:true,bonds:true});ok((C===Daifugo?g.players[0].secondaryBudget===2&&g.players[0].uses===Infinity:g.players[0].uses===3),"knight extra use");g.use(g.players[1],"test");ok(g.players[1].darkUntilTurn-g.players[1].turnSerial===2,"short cooldown")}
 let g=new BridgeGame(["壮壮","荔枝","核桃","美美"],Math.random,{skills:true,bonds:true});ok(g.players[0].uses===2,"bridge knight");g.use(g.players[1],"test");ok(g.players[1].darkUntilTurn===g.players[1].turnSerial+2,"bridge dark");g.turn=2;let before=g.players[2].hand.length;ok(g.activateBond([],0)&&g.player.hand.length===before+1,"bond selectable draw");ok(!g.player.bondRemaining,"bond spent");ok(g.deck.length+g.discard.length+g.players.flatMap(p=>p.hand).length===53,"bridge conservation");
 let hit=new Set(),pairHits=new Set(),matches=0;
 for(let t=0;t<256;t++){const pair=BOND_PAIRS[t%6],names=[...pair.names,...NAMES.filter(n=>!pair.names.includes(n)).sort(()=>Math.random()-.5).slice(0,3)];
  const s=new SnackGame(names,Math.random,{skills:true,bonds:true});ok(s.players[0].bondId===pair.id&&s.players[1].bondId===pair.id,"snack pair");
  for(let r=1;r<=7;r++){ok(s.round===r,"round");for(const p of s.players)ok(s.chooseCpu(p.i),"choice");ok(s.phase==="result","resolve");const all=s.deck.concat(s.used,s.players.flatMap(p=>p.hand));ok(all.length===52&&new Set(all.map(c=>c.id)).size===52,"snack card conservation");ok(s.players.every(p=>p.points>=0),"nonnegative points");if(s.last.winner!==null){const row=s.last.choices[s.last.winner];ok(row.eligible&&(!row.collision||row.rescued),"legal winner")}for(const e of s.last.events){if(BOND_PAIRS.some(b=>b.title===e.skill))pairHits.add(e.skill);else hit.add(e.name)}if(r<7)ok(s.next(),"next")}
  ok(s.finished,"finish");matches++;
 }
 // deterministic restriction and special score tests
 const c=(n,s)=>({n,s,id:s+n});let s=new SnackGame(["壮壮","荔枝","福仔"],()=>.3,{skills:true,bonds:true});ok(s.players[0].uses===2,"snack knight");
 s.target=c(7,"♣");s.players[0].hand=[c(7,"♥")];s.players[1].hand=[c(7,"♦")];s.players[2].hand=[c(10,"♠")];s.choose(0,"♥7");s.choose(1,"♦7");s.choose(2,"♠10");ok(s.last.winner===0&&s.last.choices[0].rescued,"collision rescue");ok(s.players[1].readyRound===3,"short snack black");
 s=new SnackGame(["狻猊","穷奇","谛听"],()=>.3,{skills:true,bonds:false});s.target=c(9,"♥");s.players[0].hand=[c(8,"♥"),c(9,"♠")];ok(s.candidates(s.players[0]).length===1&&!s.choose(0,"♠9"),"color constraint");s.players[1].hand=[c(2,"♦"),c(3,"♣")];ok(s.activate(1,"♦2")&&!s.choose(1,"♣3"),"armed card locked");ok(s.activate(2,null,0)&&!s.activate(2,null,0),"peek once per turn");
 return {matches,individualSkillsSeen:hit.size,bondKindsSeen:pairHits.size}
})()`,ctx));
