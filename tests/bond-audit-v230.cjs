const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),root=process.argv[2]||path.resolve(__dirname,".."),nodes=new Map(),timers=new Map();let tid=0;
function node(){return {value:"",checked:false,open:false,className:"",classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},querySelectorAll(){return []},querySelector(){return null},showModal(){this.open=true},close(){this.open=false},addEventListener(){},focus(){}}}
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}};
const ctx=vm.createContext({assert:require("node:assert/strict"),document,setTimeout(fn){const id=++tid;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)},runTimer(clock){const id=typeof clock==="object"?clock.id:clock;const fn=timers.get(id);if(!fn)throw Error("missing timer");timers.delete(id);fn()}});
for(const f of ["config.js","poker.js","game.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js","snack/skills.js","snack/engine.js","sweets/skills.js","sweets/engine.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});
console.log(JSON.stringify(vm.runInContext(`(()=>{
 const seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const result={};const n=40;$( "playMode").value="spectate";$("skillMode").value="on";$("pokerBonds").checked=true;$("pokerPartner").checked=false;$("cutinEnabled").checked=false;$("jokerEnabled").checked=true;
 for(const pair of EXTRA_BOND_PAIRS){let row={};result[pair.id]=row;
 for(const kind of ["poker","df","seven","bridge","snack","sweets"]){let hit=0,activations=0,setup=0;for(let i=0;i<n;i++){
  const rng=seeded(207000+i*13+BOND_PAIRS.indexOf(pair)),pool=NAMES.filter(x=>!pair.names.includes(x));for(let j=pool.length-1;j>0;j--){const k=Math.floor(rng()*(j+1));[pool[j],pool[k]]=[pool[k],pool[j]]}
  const names=[...pair.names,...pool.slice(0,kind==="poker"?2:3)],opt={rounds:3,skills:true,bonds:true,joker:true};let g;let count=0;
  if(kind==="poker"){Math.random=rng;newGame(names);while(state.phase!=="finish"){if(++count>100)throw Error("poker termination");runTimer(phaseTimer)}g=state;clearPhaseTimer();clearCutins()}
  else if(kind==="sweets"){g=new SweetsGame(names,{...opt,humans:0,rng,rules:{stack:i%2===0,multi:i%3===0,exchange:i%4===0}});while(!g.finished){if(++count>1800)throw Error("sweets termination");const cs=[...g.deck,...g.discard,...g.players.flatMap(p=>p.hand)];assert.equal(cs.length,ctDeck().length);assert.equal(new Set(cs.map(c=>c.id)).size,cs.length);if(g.phase==="result"){g.nextRound();continue}if(!g.cpu())throw Error("sweets action")}}
  else if(kind==="bridge"){g=new BridgeGame(names,rng,opt);while(g.phase!=="result"){if(++count>2000||!g.cpu())throw Error("bridge termination");const cs=[...g.deck,...g.discard,...g.players.flatMap(p=>[...p.hand,...p.melds.flatMap(m=>m.cards)])];assert.equal(cs.length,53);assert.equal(new Set(cs.map(c=>c.id)).size,53)}}
  else if(kind==="snack"){g=new SnackGame(names,rng,opt);for(let r=1;r<=7;r++){for(const p of g.players)if(!g.chooseCpu(p.i))throw Error("snack");if(r<7)g.next()}}
  else {g=kind==="df"?new Daifugo(names,opt,rng):new SevenGame(names,opt,rng);while(!g.finished){if(++count>1600)throw Error("turn termination");if(g.phase==="result"){g.nextRound();continue}if(kind==="df"&&g.phase==="exchange"){g.chooseExchange(g.chooseExchangeWeak());continue}if(kind==="df"&&g.phase==="stop8"){g.cpuStop8();continue}if(kind==="df"&&g.phase==="choose"){g.choose(g.chooseWeak());continue}if(!g.tryCpuSkill()){const m=kind==="df"?g.chooseMove():g.chooseCpuMove();if(!(m?g.play(m):g.pass()))throw Error("action")}}}
  if(kind==="sweets"){const b=g.pairs.find(b=>b.id===pair.id);assert.ok(b);setup++;const use=extraBondMode("sweets",pair.id)==="shared"?Number(b.used):2-Object.values(b.remaining).reduce((a,b)=>a+b,0);if(use>0)hit++;activations+=use;continue}
  const [a,b]=g.players.slice(0,2);if(!a.bonds[pair.id]||!b.bonds[pair.id])throw Error("setup "+kind+" "+pair.id);setup++;
  const initialShared=["poker","snack"].includes(kind)&&["brothers","dragons","friends","judge"].includes(pair.id)?2:1;
  const use=(2-a.bonds[pair.id].remaining-b.bonds[pair.id].remaining)+(initialShared-a.bonds[pair.id].shared);
  if(use>0)hit++;activations+=use;
 }
 row[kind]={setup,hit,activations};
 }}
 return {n,result}
})()`,ctx),null,2));
