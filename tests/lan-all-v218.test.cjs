"use strict";
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert,setTimeout,clearTimeout,document:{getElementById(){return null}}});
for(const f of ["config","poker","debug-poker-adapter","game",...["daifugo","seven","bridge","snack","sweets","blackjack"].flatMap(x=>[x+"/skills",x+"/engine"]),"lan-engine"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
for(const [id,conf] of Object.entries(LAN_GAMES)){
 for(let run=0;run<4;run++){
  const m=new LanMatch(id,NAMES.slice(run,run+conf.size),{rounds:id==="snack"?7:2,skills:run%2===0,bonds:true});
  let n=0;while(!m.finished){assert.ok(++n<3000,id+" timeout "+m.g.phase+" "+m.actor);for(let seat=0;seat<2;seat++){const s=m.snapshot(seat);assert.equal(s.seat,seat);assert.ok(JSON.stringify(s));assert.ok(!("deck" in s)&&!("pile" in s));assert.equal(m.execute(seat,"bogus"),false)}
   if(m.result)assert.notEqual(m.next(),false,id+" next");
   else assert.notEqual(m.cpu(),false,id+" cpu "+m.g.phase+" "+m.actor);
   m.step();
  }console.log(id,run,n);m.snapshot(0);m.snapshot(1);
 }
}
`,ctx);
vm.runInContext(`
for(const [id,conf] of Object.entries(LAN_GAMES)) {
 let human=0;
 for(let run=0;run<12;run++){
 const m=new LanMatch(id,NAMES.slice(run,run+conf.size),{rounds:id==="snack"?7:2,skills:run%2===0,bonds:true,rules:{multi:true,stack:true}});
 let n=0;while(!m.finished){assert.ok(++n<3000,id+" action loop");if(m.result){assert.notEqual(m.next(),false);m.step();continue}
 const seat=m.actor,g=m.g;if(seat==null||seat>=2){assert.notEqual(m.cpu(),false);m.step();continue}
 const p=g.players[seat];let cs=[],choice;
 if(id==="poker"&&g.phase==="draw"&&m.pkStage==="draw")cs=cpuDiscard(p.hand,3).map(i=>p.hand[i]);
 if(id==="df"){if(g.phase==="exchange")cs=g.chooseExchangeWeak();else if(g.phase==="choose")cs=g.chooseWeak();else if(g.phase==="play")cs=g.chooseMove()||[]}
 if(id==="seven"){const c=g.chooseCpuMove();if(c)cs=[c]}
 if(id==="bridge"&&g.phase==="play")cs=[p.hand.find(c=>g.canDrop(c))].filter(Boolean);
 if(id==="snack")cs=g.candidates(p).slice(0,1);
 if(id==="sweets"&&g.candidates().length)cs=g.candidates()[0].map(i=>p.hand.find(c=>c.id===i));
 let sel=cs.map(c=>lanCardId(c,p.hand.indexOf(c)));
 let options=m.actions(seat,sel,true);choice=options.find(a=>a.kind==="normal");if(run%2===0&&options.some(a=>a.kind==="skill")){const candidate=options.find(a=>a.kind==="skill");try{if(m.execute(seat,candidate.key)){m.step();human++;continue}}catch(e){throw Error(id+" skill "+candidate.label+": "+e.message)}options=m.actions(seat,sel,false);choice=options.find(a=>a.kind==="normal");}
 if(!choice){options=m.actions(seat,[],false);choice=options.find(a=>a.kind==="normal")}
 if(!choice){throw Error(id+" no human action "+g.phase+" "+m.pkStage+" seat "+seat+" "+JSON.stringify(sel))}
 assert.equal(m.execute(1-seat,choice.key),false);
 assert.ok(m.execute(seat,choice.key),id+" rejected "+choice.label+" / "+g.phase);human++;m.step()
 }
 }console.log("Human commands",id,human);
}
`,ctx);
