// 固定シードによるCPU方策の比較。実際の人間の利用データではない。
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict"),ctx=vm.createContext({assert});
for(const f of ["config.js","poker.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js","snack/skills.js","snack/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
const out=vm.runInContext(`(()=>{
 const seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296), names=["福仔","核桃","翔太","美美","天禄"];
 let rng=seeded(18001),poker={n:2000,keep:0,random:0,keepStrong:0,randomStrong:0};
 for(let i=0;i<poker.n;i++){const d=SUITS.flatMap(s=>Array.from({length:13},(_,j)=>({r:j+2,s})));for(let j=d.length-1;j>0;j--){const k=Math.floor(rng()*(j+1));[d[j],d[k]]=[d[k],d[j]]}const h=d.slice(0,5),base=evaluate(h).score[0],chosen=cpuDiscard(h),rand=[0,1,2,3,4];for(let j=4;j>0;j--){const k=Math.floor(rng()*(j+1));[rand[j],rand[k]]=[rand[k],rand[j]]}for(const [key,ids] of [["keep",chosen],["random",rand.slice(0,3)]]){const x=h.slice();ids.forEach((n,j)=>x[n]=d[5+j]);const grade=evaluate(x).score[0];if(grade>base)poker[key]++;if(grade>=1)poker[key+"Strong"]++}}
 const seven={n:180,first:[0,0],out:[0,0],rank:[0,0]};
 for(let i=0;i<seven.n;i++)for(let mode=0;mode<2;mode++){const g=new SevenGame(names,{rounds:1,skills:false,joker:false},seeded(18100+i));let steps=0;
 while(!g.finished){assert(++steps<300);const c=g.turn===0&&mode===0?g.moves()[0]:g.turn===0?g.chooseMove():g.chooseCpuMove();c?g.play(c):g.pass()}const rank=g.rank(g.players[0]);seven.rank[mode]+=rank;seven.first[mode]+=+(rank===1);seven.out[mode]+=+g.eliminated.includes(0)}
 const snack={n:250,points:[0,0],win:[0,0],collision:[0,0]};
 for(let i=0;i<snack.n;i++)for(let mode=0;mode<2;mode++){const g=new SnackGame(names,seeded(19000+i));for(let r=1;r<=7;r++){for(const p of g.players){if(p.i===0&&mode===0){const c=p.hand.slice().sort((a,b)=>g.rawDistance(a)-g.rawDistance(b)||Number(b.s===g.target.s)-Number(a.s===g.target.s))[0];g.choose(0,c.id)}else g.chooseCpu(p.i)}snack.collision[mode]+=+g.last.choices[0].collision;snack.win[mode]+=+(g.last.winner===0);if(r<7)g.next()}snack.points[mode]+=g.players[0].points}
 // 全ての新しい連携を含む、能力ありの5人戦を固定シードで確認。
 const results={df:0,seven:0,bridge:0,snack:0,hits:{df:{},seven:{},bridge:{},snack:{}}};
 const sets=[names,["四不像","兔爷","獬豸","穷奇","荔枝"],["谛听","骷髅猫","刍狗","二两","八斤"]];
 for(const key of ["df","seven","bridge","snack"])for(let i=0;i<90;i++){const ns=sets[i%sets.length],random=seeded(20000+i),opt={rounds:3,skills:true,bonds:true,joker:true};const g=key==="df"?new Daifugo(ns,opt,random):key==="seven"?new SevenGame(ns,opt,random):key==="bridge"?new BridgeGame(ns,random,opt):new SnackGame(ns,random,opt);let steps=0;
 if(key==="bridge"){while(g.phase!=="result"){assert(++steps<2000);assert(g.cpu());const cards=g.deck.concat(g.discard,g.players.flatMap(p=>p.hand.concat(p.melds.flatMap(m=>m.cards))));assert.equal(cards.length,53);assert.equal(new Set(cards.map(c=>c.id)).size,53)}}
 else if(key==="snack"){for(let r=1;r<=7;r++){for(const p of g.players)assert(g.chooseCpu(p.i));assert(g.phase==="result");if(r<7)g.next()}}
 else while(!g.finished){assert(++steps<1600);if(g.phase==="result"){assert(g.nextRound());continue}if(key==="df"&&g.phase==="exchange"){assert(g.chooseExchange(g.chooseExchangeWeak()));continue}if(key==="df"&&g.phase==="stop8"){g.cpuStop8();continue}if(key==="df"&&g.phase==="choose"){assert(g.choose(g.chooseWeak()));continue}if(!g.tryCpuSkill()){const m=key==="df"?g.chooseMove():g.chooseCpuMove();assert(m?g.play(m):g.pass())}}
 const events=key==="bridge"?g.events:key==="snack"?g.events:g.log;for(const e of events){if(BOND_PAIRS.some(b=>b.title===e.skill))results.hits[key][e.skill]=(results.hits[key][e.skill]||0)+1}results[key]++;
 }
 return {poker,seven,snack,results}
})()`,ctx);console.log(JSON.stringify(out,null,2));
