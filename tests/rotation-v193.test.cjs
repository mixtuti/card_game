const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const ctx=vm.createContext({console});
for(const f of ["config.js","seven/skills.js","seven/engine.js","snack/skills.js","snack/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
console.log(vm.runInContext(`(()=>{
 const ok=(c,m)=>{if(!c)throw Error(m)},names=["金角 & 银角","天禄","核桃","福仔"];
 for(const game of ["poker","seven","snack"]){ok(!siblingRotation(game,1),"round1");ok(siblingRotation(game,2).title==="银角に交代","even");ok(siblingRotation(game,3).title==="金角に交代","odd")}
 for(const enabled of [true,false]){
  const g=new SevenGame(names,{rounds:3,skills:enabled});
  for(let r=1;r<=3;r++){ok(g.events.some(e=>e.kind==="sibling-rotation")===(enabled&&r>1),"seven event");g.events=[];g.phase="result";g.nextRound()}
  const s=new SnackGame(names,Math.random,{skills:enabled});
  for(let r=1;r<=3;r++){ok(s.events.some(e=>e.skill.endsWith("に交代"))===(enabled&&r>1),"snack event");s.events=[];s.phase="result";s.next()}
 }
 return "担当交代：奇数・偶数、クラシック無効、7並べ・おやつイベント OK"
})()`,ctx));
