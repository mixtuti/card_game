// 再現可能な5人CPU戦。各能力の発動・平均順位を確認するための観測用シミュレーション。
// 指標はCPU方策に依存するため、絶対的な強さや実プレイ勝率の保証ではない。
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ctx = vm.createContext({ console }); for (const f of ["config.js", "daifugo/skills.js", "daifugo/engine.js", "seven/skills.js", "seven/engine.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", f), "utf8"), ctx, { filename: f });
console.log(JSON.stringify(vm.runInContext(`(()=>{
 let seed=19127;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const stats=Object.fromEntries(["df","seven"].map(k=>[k,Object.fromEntries(NAMES.map(n=>[n,{rounds:0,rankSum:0,wins:0,uses:0}]))]));
 const samples=640;
 for(const kind of ["df","seven"])for(let i=0;i<samples;i++){
  const names=NAMES.slice();for(let j=names.length-1;j>0;j--){const k=Math.floor(rng()*(j+1));[names[j],names[k]]=[names[k],names[j]]}
  const g=kind==="df"?new Daifugo(names.slice(0,5),{rounds:3},rng):new SevenGame(names.slice(0,5),{rounds:3},rng);
  let limit=0;while(!g.finished){if(++limit>1200)throw Error("simulation termination");
   if(g.phase==="result"){g.nextRound();continue}
   if(kind==="df"){if(g.phase==="exchange")g.chooseExchange(g.chooseExchangeWeak());else if(g.phase==="stop8")g.cpuStop8();else if(g.phase==="choose")g.choose(g.chooseWeak());else if(!g.tryCpuSkill()){const m=g.chooseMove();m?g.play(m):g.pass()}}
   else if(!g.tryCpuSkill()){const m=g.chooseCpuMove();m?g.play(m):g.pass()}
  }
  for(const r of g.results)r.order.forEach((seat,index)=>{const s=stats[kind][g.players[seat].name];s.rounds++;s.rankSum+=index+1;if(index===0)s.wins++});
  for(const e of g.log)if(e.skill)stats[kind][g.players[e.actor].name].uses++;
 }
 return Object.fromEntries(Object.entries(stats).map(([k,table])=>[k,Object.entries(table).map(([name,s])=>({name,rounds:s.rounds,averageRank:+(s.rankSum/s.rounds).toFixed(2),firstRate:+(s.wins/s.rounds*100).toFixed(1),usesPerRound:+(s.uses/s.rounds).toFixed(2)})).sort((a,b)=>a.averageRank-b.averageRank)]))
})()`, ctx), null, 2));
