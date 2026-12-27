// 古い+2点と人数別の新報酬を同一乱数で比較。CPU方策の観測であり最適戦略の保証ではない。
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),ctx=vm.createContext({});
for(const f of ["config.js","snack/skills.js","snack/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
console.log(JSON.stringify(vm.runInContext(`(()=>{
 const seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296),rule=SN_SKILLS["天禄"].winBonusBySize,result=[];
 for(const size of [2,3,4,5])for(const bonus of new Set([2,rule[size]])){
  SN_SKILLS["天禄"].winBonusBySize={...rule,[size]:bonus};
  let points=0,otherPoints=0,first=0,wins=0,delta=0,paid=0,neg=0,zeros=0,n=size===5?1500:600;
  for(let i=0;i<n;i++){const rng=seeded(187000+i),names=NAMES.filter(n=>n!=="天禄");for(let j=names.length-1;j>0;j--){let k=Math.floor(rng()*(j+1));[names[j],names[k]]=[names[k],names[j]]}names.splice(i%size,0,"天禄");const g=new SnackGame(names.slice(0,size),rng,{skills:true,bonds:true});const p=g.players.find(p=>p.name==="天禄");
   let own=0;for(let r=1;r<=7;r++){for(const q of g.players)g.chooseCpu(q.i);wins+=+(g.last.winner===p.i);for(const e of g.last.events.filter(x=>x.name===p.name&&x.skill===SN_SKILLS["天禄"].name)){const x=Number(e.message.match(/([+-]\\d+)点$/)?.[1]||0);own+=x;if(x<0)paid-=x}if(r<7)g.next()}delta+=own;neg+=+(own<0);zeros+=+(p.points===0);points+=p.points;otherPoints+=g.players.filter(q=>q!==p).reduce((s,q)=>s+q.points,0)/(size-1);first+=+(p.points===Math.max(...g.players.map(q=>q.points)))}
  result.push({size,bonus,n,wins,winRate:wins/(n*7),avgScore:points/n,avgOther:otherPoints/n,firstRate:first/n,skillDelta:delta/n,paid:paid/n,negativeRate:neg/n,zeroRate:zeros/n})
 }SN_SKILLS["天禄"].winBonusBySize=rule;return result
})()`,ctx),null,2));
