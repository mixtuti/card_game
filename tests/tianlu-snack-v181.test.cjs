const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict"),ctx=vm.createContext({assert});
for(const f of ["config.js","snack/skills.js","snack/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx);
console.log(vm.runInContext(`(()=>{
 const c=(n,s)=>({n,s,id:s+n}),names=["天禄","美美","花椒","谛听","巴赫"],expect=[0,0,2,3,3,4];
 function round(size,wins,points,skills=true,priorLoss=0){
  const g=new SnackGame(names.slice(0,size),()=>.31,{skills,bonds:false});g.target=c(7,"♣");g.players[0].points=points;g.players[0].lossStreak=priorLoss;
  g.players.forEach((p,i)=>p.hand=[c(i===0?(wins?7:1):i===1&&!wins?7:i+1,"♥")]);
  for(const p of g.players)assert(g.choose(p.i,p.hand[0].id));
  assert.equal(g.last.winner,wins?0:1);
  return {score:g.players[0].points,award:g.last.award,events:g.last.events};
 }
 for(let n=2;n<=5;n++){let win=round(n,true,0);assert.equal(win.score,win.award+expect[n]);assert(win.events.some(e=>e.name==="天禄"&&e.message.endsWith("+"+expect[n]+"点")));
  assert.equal(round(n,false,10).score,10);assert.equal(round(n,false,10,true,1).score,9);assert.equal(round(n,false,0).score,0);const classic=round(n,true,0,false);assert.equal(classic.score,classic.award);assert.equal(round(n,false,10,false).score,10);
 }
 return "天禄：全人数の報酬・敗北時の消費・0点下限・クラシック無効を確認";
})()`,ctx));
