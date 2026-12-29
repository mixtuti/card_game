const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");const root=path.resolve(__dirname,".."),ctx=vm.createContext({console});
for(const file of ["config.js","seven/skills.js","seven/engine.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",file),"utf8"),ctx,{filename:file});
console.log(vm.runInContext(`(()=>{
 const ok=(c,m)=>{if(!c)throw Error(m)},card=(n,s)=>({n,s,id:s+n}),names=["天禄","壮壮","七十七","猫猫泪","翔太"];
 let g=new SevenGame(names,{rounds:3,skills:false});
 ok(g.board.size===4&&g.board.has("♦7")&&g.players.reduce((a,p)=>a+p.hand.length,0)===48,"initial sevens");
 ok(g.isLegal(card(6,"♠"))&&g.isLegal(card(8,"♠"))&&!g.isLegal(card(5,"♠"))&&!g.isLegal(card(9,"♥")),"adjacency");
 g.board.set("♠6",card(6,"♠"));ok(g.isLegal(card(5,"♠"))&&!g.isLegal(card(4,"♠")),"extend row");
 g.players[0].passes=3;g.turn=0;const count=g.board.size,left=g.player.hand.filter(c=>!g.board.has(c.id)).length;
 g.pass();ok(g.eliminated.includes(0)&&g.players[0].hand.length===0&&g.board.size===count+left&&g.rank(g.players[0])===5,"pass limit elimination releases cards");
 g=new SevenGame(names,{rounds:1,skills:true});
 g.turn=1;g.pass();ok(g.players[1].passes===0&&g.players[1].uses===1,"knight free pass");
 g.turn=3;g.player.passes=3;g.pass();ok(g.players[3].uses===0&&!g.eliminated.includes(3),"reincarnation");
 g.turn=2;g.players[2].hand=[card(6,"♠"),card(8,"♠")];g.play(g.player.hand[0]);ok(g.board.has("♠8")&&g.player.uses!==1||g.finish.includes(2),"sevens opposite placement");ok(g.finish.includes(2)&&!g.bonus,"extra finish");
 let matches=0,rounds=0,turns=0,falls=0,five=0,skills=new Set();
 for(const name of NAMES)for(let i=0;i<24;i++){
  const n=i%2?4:5,others=NAMES.filter(x=>x!==name).sort(()=>Math.random()-.5).slice(0,n-1),game=new SevenGame([name,...others],{rounds:3,passes:[1,3,5][i%3],skills:i%4!==0});
  let count=0;
  while(!game.finished){
   if(game.phase==="result"){rounds++;game.nextRound();continue}
   ok(count++<1000,"termination "+name);
   if(!game.tryCpuSkill()){const c=game.chooseCpuMove();if(c)ok(game.play(c),"legal play");else ok(game.pass(),"legal pass")}
   const cards=[...game.board.values(),...game.players.flatMap(p=>p.hand)];
   ok(cards.length===52&&new Set(cards.map(c=>c.id)).size===52,"card conservation");
   ok(game.players.every(p=>p.passes>=0&&p.passes<=game.options.passes&&p.uses>=0&&p.uses<=skillMaxUses(S7_SKILLS[p.name])),"pass/skill balance");
   if(game.phase==="play")ok(game.active.includes(game.player),"valid turn");
   if(!game.options.skills)ok(game.players.every(p=>p.uses===0),"classic no skills");
   for(const e of game.events){if(e.skill)skills.add(game.players[e.actor].name);if(e.kind==="out")falls++}
   game.events=[];turns++
  }
  matches++;rounds++;if(n===5)five++;
  ok(game.results.length===3,"round count");
  for(const r of game.results)ok(r.order.length===n&&new Set(r.order).size===n,"unique ranking");
  ok(game.players.reduce((a,p)=>a+p.points,0)===3*n*(n-1)/2,"point total")
 }
 return {matches,five,rounds,turns,falls,skillCount:skills.size,skills:[...skills]}
})()`,ctx));
