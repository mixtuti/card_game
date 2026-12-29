"use strict";
// 各キャラ×役割について、同じ席・配牌・対戦相手・乱数シードで自分のスキルON/OFFを比較。
// 他の4体のスキルは常にON。CPUの判断を含む1局の試算であり、実プレイや総合優勝率とは異なる。
const fs = require("node:fs"),
    path = require("node:path"),
    vm = require("node:vm");
const root = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, ".."),
    trials = Math.max(100, Number(process.argv[2]) || 800),
    ctx = vm.createContext({
        console,
        trials,
        focus: process.argv.slice(4)
    });
for (const f of ["config", "blackjack/skills", "blackjack/engine"]) vm.runInContext(fs.readFileSync(path.join(root, "js", f + ".js"), "utf8"), ctx, {
    filename: f
});
const result = vm.runInContext(`
function rngFrom(seed){let z=seed>>>0;return ()=>((z=(Math.imul(z,1664525)+1013904223)>>>0)/4294967296)}
function run(names,seed,role,enabled){
 const g=new BlackjackGame(names,{rounds:1,skills:true,firstDealer:role==="dealer"?0:4,rng:rngFrom(seed)});
 if(!enabled)g.players[0].uses=0;let n=0;while(!g.finished){if(++n>100||!g.cpu())throw Error("CPU stalled")}
 return {delta:g.players[0].delta,used:enabled&&g.players[0].uses===0}
}
const stats=[];
for(const name of NAMES.filter(n=>!focus.length||focus.includes(n)))for(const role of ["player","dealer"]){
 let sum=0,squares=0,base=0,enabled=0,uses=0,winsOn=0,winsOff=0;
 for(let i=1;i<=trials;i++){
  const seed=(Math.imul(i,2654435761)+21415)>>>0,rng=rngFrom(seed^0x77891),pool=NAMES.filter(n=>n!==name);
  for(let j=pool.length-1;j>0;j--){const k=Math.floor(rng()*(j+1));[pool[j],pool[k]]=[pool[k],pool[j]]}
  const names=[name,...pool.slice(0,4)],a=run(names,seed,role,true),b=run(names,seed,role,false),diff=a.delta-b.delta;
  sum+=diff;squares+=diff*diff;base+=b.delta;enabled+=a.delta;uses+=Number(a.used);winsOn+=Number(a.delta>0);winsOff+=Number(b.delta>0)
 }
 const mean=sum/trials,se=Math.sqrt(Math.max(0,squares/trials-mean*mean)/trials);
 stats.push({name,role,effect:BJ_SKILLS[name][role].effect,base:base/trials,enabled:enabled/trials,advantage:mean,se,activation:uses/trials,winRateOn:winsOn/trials,winRateOff:winsOff/trials,trials});
}
stats
`, ctx);
console.log(JSON.stringify(result, null, 2));