const fs=require("fs"),vm=require("vm"),assert=require("assert/strict"),path=require("path");
const c=vm.createContext({console,assert});
for(const f of ["config","blackjack/skills","blackjack/engine","blackjack/tutorial"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),c,{filename:f});
vm.runInContext(`
for(const [id,l] of Object.entries(BJ_LESSONS)){
 const g=new BlackjackGame(l.names,{rounds:1,skills:l.skills,firstDealer:l.dealer,rng:()=>0.5});
 bjFixedDeck(g,l.draw);
 for(const s of l.steps){
  assert.equal(g.phase,s.phase,id+" "+s.label);assert.equal(g.turn,s.seat,id+" "+s.label);
  assert.ok(g[s.method](...s.args),id+" "+s.label);
  assert.equal(new Set(g.allCards().map(c=>c.id)).size,52,id+" card uniqueness");
 }
 assert.ok(g.finished,id+" completes");assert.equal(g.players.reduce((n,p)=>n+p.points,0),300);
 assert.equal(g.players[0].delta,({basic:4,split:12,insurance:0,surrender:-2,skill:4,dealer:16})[id],id+" payout");
 console.log(id,g.players.map(p=>p.delta));
}
`,c);
