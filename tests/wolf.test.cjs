const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const ctx=vm.createContext({console});
for(const f of ["config.js","wolf/skills.js","wolf/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
const stats=vm.runInContext(`(()=>{
const ok=(v,m)=>{if(!v)throw Error(m)},seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
const names=Object.keys(CHARACTERS);
const g=new WolfGame(names.slice(0,10),{humans:10,rng:seeded(123)});
const seer=g.players.find(p=>p.role==="seer"),wolf=g.players.find(p=>p.role==="wolf"),mad=g.players.find(p=>p.role==="mad");
ok(g.publicView().players.every(p=>!p.role&&!p.side&&!p.intel),"private roles hidden");
ok(g.privateView(wolf.i).allies.length===1&&g.privateView(mad.i).allies.length===0,"only wolves know each other");
while(g.phase==="night"){const p=g.player;ok(g.night(p.i,p===seer?mad.i:null),"initial night");}
ok(seer.intel[0].result==="human"&&g.lastAttack===null,"mad reads human, first night safe");
g.advance();const p=g.player;ok(!g.speak(p.i,"report",1,"wolf"),"report requires claim");ok(g.speak(p.i,"claim",null,"seer"),"fake claims allowed");
while(g.phase==="discussion"&&g.player!==p)ok(g.speak(g.turn,"pass"),"pass");
const target=g.targets(p.i,"report")[0];ok(g.speak(p.i,"report",target.i,"wolf"),"fake report");ok(g.publicLog.some(e=>e.kind==="speech"&&e.card==="report"),"public report");
while(g.phase==="discussion")g.speak(g.turn,"pass");
ok(g.voteHistory.length===0,"no early ballot disclosure");
while(g.phase==="vote"){const q=g.voteTargets()[0];ok(g.vote(g.turn,q.i),"cast");}
ok(g.voteHistory.length>0&&g.publicView().votes[0].ballots.length===10,"complete vote reveal");
// Guard blocks a wolf attack; medium can verify a previously exiled wolf or human.
const h=new WolfGame(names.slice(0,10),{humans:10,rng:seeded(9)});
const guard=h.players.find(p=>p.role==="guard"),medium=h.players.find(p=>p.role==="medium"),target0=h.players.find(p=>p.role==="villager"),ex=h.players.find(p=>p.role==="villager"&&p!==target0);
h.day=2;h.lastExile=ex.i;h.eliminate(ex.i,"vote");h.order=h.alive.map(p=>p.i);h.pos=0;h.turn=h.order[0];
while(h.phase==="night"){const p=h.player;const targets=h.nightTargets();ok(h.night(p.i,p.role==="wolf"||p===guard?target0.i:targets[0]?.i??null),"night action");}
ok(target0.alive&&h.lastAttack===null&&medium.intel[0].target===ex.i,"guard and medium");
h.day=3;h.phase="night";h.turn=guard.i;ok(!h.nightTargets().some(p=>p.i===target0.i||p.i===guard.i),"no consecutive or self guard");
const stat=[];
for(let n=4;n<=12;n++){const result={n,village:0,wolf:0,turns:0};for(let s=1;s<=100;s++){
 const rng=seeded(n*10000+s),game=new WolfGame(wShuffle(names,rng).slice(0,n),{humans:0,rng,discussion:s%2?1:2});let steps=0;
 while(!game.ended){ok(++steps<1800,"CPU turn termination "+n+" "+s);ok(game.player?game.cpu():game.advance(),"CPU valid action "+game.phase);ok(game.ended||game.publicView().players.every(p=>!p.role),"no public role leak");}
 ok(game.publicView().players.every(p=>p.role),"final role reveal");ok(game.winner==="village"?game.alive.every(p=>p.role!=="wolf"):game.alive.filter(p=>p.role==="wolf").length*2>=game.alive.length,"winner parity");
 result[game.winner]++;result.turns+=steps;
 }stat.push(result)}return stat;
})()`,ctx);console.table(stats);console.log("900 CPU games completed; private roles, first night, claim, false report, vote and win rules OK");
