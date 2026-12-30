const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),ctx=vm.createContext({console});
for(const f of ["config.js","wolf/skills.js","wolf/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
console.log(vm.runInContext(`(()=>{
const ok=(v,m)=>{if(!v)throw Error(m)},seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
const all=NAMES, defaults=["四不像","福仔","辟邪","核桃","美美","兔爷","天禄","流星","黄四"];
function fixture(name,phase="discussion",n=5){
 const names=[name,...defaults.filter(x=>x!==name)].slice(0,n),g=new WolfGame(names,{humans:n,rng:seeded(111)});
 g.day=2;g.startDiscussion();g.phase=phase;g.order=g.alive.map(p=>p.i);g.turn=0;g.pos=0;g.players[0].hand=["suspect","defend"];g.players[1].hand=["question","rebut"];g.players[0].suspicion=3;g.players[1].suspicion=2;g.players[1].questions=[2];g.players[1].questionedToday=true;g.players[0].lastRegularCard="suspect";g.nightTrace=new Map(g.players.map(p=>[p.i,p.i===1]));g.nightTraceTarget=new Map([[1,2]]);
 return g
}
ok(Object.keys(W_SKILLS).length===42&&all.every(n=>W_SKILLS[n]),"all 42 skills");
let activated=0;
for(const name of all){const sk=W_SKILLS[name];if(sk.when!=="active")continue;const g=fixture(name,sk.phase);const p=g.player;
 if(sk.condition==="lowHand")p.hand=["suspect"];if(sk.condition==="variety")p.regularUsed=new Set(["suspect","question","defend"]);
 ok(g.skillAvailable(0),name+" available");
 const target=g.skillNeedsTarget(sk)?g.skillTargets()[0].i:null,turn=g.turn,phase=g.phase,role=p.role;
 ok(g.activateSkill(0,target),name+" execute");ok(g.turn===turn&&g.phase===phase&&p.role===role,name+" independent from role/turn");ok(!g.skillAvailable(0),name+" no second activation same day");ok(g.drainCutins().some(e=>e.kind==="skill"&&e.actor===0),name+" cutin");activated++;
}
let g=fixture("壮壮","night");g.players[0].role="villager";g.players[1].role="seer";g.players[2].role="wolf";g.players[3].role="guard";g.players[4].role="villager";
ok(g.activateSkill(0,1)&&g.night(0,null),"villager extra guard and role idle");
ok(g.night(1,2)&&g.night(2,1)&&g.night(3,4)&&g.night(4,null),"role actions after character ability");
ok(g.players[1].alive&&g.lastAttack===null,"extra protection prevents attack");
ok(!g.publicLog.some(e=>e.text.includes("騎士の誓い"))&&g.publicView().players[0].skillUses===null,"night skills secret");
let events=g.drainCutins();ok(events.some(e=>e.privateTo===0&&e.title==="騎士の誓い"),"private cutin");
g=fixture("葡萄");g.players[0].role="wolf";g.players[1].role="seer";g.players[1].hand=["rebut","defend"];ok(g.activateSkill(0,1),"wolf also has extra char skill");ok(g.privateView(0).skillIntel[0].text.includes("反論"),"private result");ok(!JSON.stringify(g.publicView()).includes("反論"),"private card hidden");g.day++;ok(!g.skillTargets(0).some(q=>q.i===1),"no repeated target");
g=fixture("荔枝");g.players[0].suspicion=2;g.adjust(0,2);ok(g.players[0].suspicion===1&&g.players[0].darkDay===2,"blackening");g.adjust(0,3);ok(g.players[0].suspicion===4,"once daily");
g=fixture("兔爷");g.players[0].hand=["defend"];ok(g.speak(0,"defend",1)&&g.players[1].suspicion===0,"automatic defence boost");
g=fixture("黄五");g.players[0].hand=["question"];ok(g.speak(0,"question",1)&&g.players[1].suspicion===3,"question boost");
g=fixture("刍狗");g.players[1].hand=["suspect"];g.players[1].suspicion=0;g.speak(0,"pass");ok(g.speak(1,"suspect",0)&&g.players[1].suspicion===1,"retaliation");
g=fixture("夹竹桃");g.players[0].suspicion=4;g.adjust(0,1);ok(g.players[0].suspicion===1&&g.players[0].skillUses===0,"comeback");
g=fixture("梼杌");g.players[0].hand=["suspect","suspect"];ok(g.speak(0,"suspect",1),"chain first");while(g.turn!==0)ok(g.speak(g.turn,"pass"),"pass");ok(g.speak(0,"suspect",1)&&g.players[1].suspicion===5,"chain followup");
g=fixture("大发");g.players[1].hand=["question"];ok(g.activateSkill(0,1)&&g.speak(0,"pass")&&g.speak(1,"question",2)&&!g.players[2].questions.length,"discipline prevents normal statement");
g=fixture("黄四");ok(g.activateSkill(0,1)&&g.players[1].hand.every(x=>x==="suspect"),"mind control");
g=fixture("战虎","vote");g.startVote();ok(g.activateSkill(0)&&g.players[0].voteWeight===3,"three votes");
for(let i=0;i<5;i++){const target=g.voteTargets().find(q=>q.i===1)||g.voteTargets()[0];ok(g.vote(g.turn,target.i),"vote");}
ok(g.voteHistory[0].ballots[0].weight===3&&Object.values(g.voteHistory[0].counts).reduce((a,b)=>a+b,0)===7,"weighted tally");
g=fixture("流星","vote");g.startVote([0,1]);ok(!g.skillAvailable(0),"no runoff weight");
g=fixture("福仔");g.skillsEnabled=false;ok(!g.skillAvailable(0)&&!g.activateSkill(0,1),"classic rule");
const observed=new Set(),kinds=new Set();let games=0,actions=0;
for(let k=0;k<420;k++){const rng=seeded(k+10000),names=wShuffle(all,rng).slice(0,9+(k%4)),game=new WolfGame(names,{humans:0,rng,skills:true});let turns=0;
 while(!game.ended){ok(++turns<1800,"terminate");ok(game.player?game.cpu():game.advance(),"valid CPU action");for(const e of game.drainCutins()){if(e.kind==="skill"){observed.add(game.players[e.actor].name);kinds.add(W_SKILLS[game.players[e.actor].name].effect)}}ok(game.ended||game.publicView().players.every(p=>!p.role),"no role leaks");}
 games++;actions+=turns;
}
return {definitions:42,activeSkillsTested:activated,games,actions,cpuCharactersSeen:observed.size,effectsSeen:kinds.size,notObserved:all.filter(n=>!observed.has(n))}
})()`,ctx))
