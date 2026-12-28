const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({console});
for(const f of ["config.js","wolf/skills.js","wolf/engine.js","daifugo/skills.js","daifugo/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
vm.runInContext(`(()=>{
 const ok=(v,m)=>{if(!v)throw Error(m)};
 function wolf(){const g=new WolfGame(["大发","黄四","帝江","葡萄"],{humans:4,skills:false,discussion:1});g.startDiscussion();g.order=[0,1,2,3];g.pos=0;g.turn=0;g.players[0].hand=["question"];g.players[1].hand=["rebut"];return g}
 let g=wolf();ok(g.speak(0,"question",1)&&g.turn===1&&g.pendingQuestion&&g.pos===0,"question pauses normal turn");ok(!g.speak(1,"pass")&&!g.answer(2,"brief")&&!g.answer(1,"fake"),"reject invalid turns and choices");
 ok(g.answerEffects().detail.self===1&&g.answerEffects().counter.asker===1,"context without evidence");ok(g.answer(1,"counter")&&g.players[0].suspicion===1&&g.players[1].suspicion===0&&g.turn===1&&g.pos===1,"counter and normal turn resumes");
 ok(g.drainCutins().length===0,"no speech cutins");
 g=wolf();g.publicLog.push({day:1,kind:"speech",actor:1,card:"defend",target:2});g.speak(0,"question",1);ok(g.answerEffects().detail.self===-1&&g.answer(1,"detail")&&g.players[1].suspicion===-1,"grounded explanation");
 g=wolf();g.speak(0,"question",1);ok(g.answerOptions().rebut&&g.answer(1,"rebut")&&g.players[1].hand.length===0&&g.players[1].suspicion===-2,"rebut costs a card");
 g=wolf();g.publicLog.push({day:1,kind:"speech",actor:3,card:"suspect",target:2});g.speak(0,"question",1);ok(g.answerOptions()["point:2"].includes("帝江")&&g.answerEffects()["point:2"].self===0,"named answer follows public statement");ok(g.answer(1,"point:2")&&g.players[2].suspicion===1&&g.recentStatement(1).target===2&&g.publicLog.at(-1).spoken.includes("帝江"),"named answer modifies suspicion and conversation memory");
 g=wolf();g.players[1].hand=[];g.speak(0,"question",1);ok(!g.answer(1,"rebut")&&g.pendingQuestion,"no free rebut");
 g=wolf();g.pos=3;g.turn=3;g.players[3].hand=["question"];g.speak(3,"question",0);ok(g.phase==="discussion"&&g.answer(0,"brief")&&g.phase==="vote","last actor waits for answer");
 const d=(r,s="♠")=>({r,s,id:s+r}),a=d(5),b=d(6),c=d(7),e=d(8),f=d(9),j=d(15,"★");
 const df=new Daifugo(["大发","黄四","葡萄","帝江"],{rounds:1,skills:true,seven:false,ten:false,eight:true});
 df.players.forEach((p,i)=>p.hand=[[a,f,d(3)],[b,d(12),j],[c,d(14)],[e,d(10)]][i]);df.turn=0;df.field=null;
 ok(df.activate([a])&&df.demand.global&&df.demandRank()===6,"field demand starts");
 ok(!df.canPlay([j])&&df.canPlay([b])&&df.play([b])&&df.demandRank()===7,"next exact rank");
 ok(df.play([c])&&df.demandRank()===8&&df.play([e])&&df.field.rank===8&&df.demandRank()===9,"8 cut disabled");
 ok(df.canPlay([f])&&df.play([f])&&df.demandRank()===10,"continued to initiator");ok(df.pass()&&df.pass()&&df.pass()&&!df.demand&&!df.field,"clear releases rule");
 console.log("Question response, no speech cut-in, exact rank persistence and 8-cut suppression: OK");
 })()`,ctx);
for(const role of ["seer","guard","medium","villager","wolf","mad"])assert(fs.statSync(path.join(__dirname,"../assets/roles",role+".webp")).size>1000);
console.log("All six role artworks exist");
