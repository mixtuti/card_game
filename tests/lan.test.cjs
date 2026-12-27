const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict"),ctx=vm.createContext({assert});
for(const f of ["config.js","seven/skills.js","seven/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx);
const s=fs.readFileSync(path.join(__dirname,"../js/lan.js"),"utf8");vm.runInContext(s.slice(0,s.indexOf("let peer=")),ctx);
console.log(vm.runInContext(`(()=>{
let n=0;for(let trial=0;trial<30;trial++){const g=new SevenGame(NAMES.slice(0,5),{skills:false,rounds:1});let seq=0;
while(g.phase==="play"){const seat=g.turn,v=lanSnapshot(g,seat,seq);assert.deepEqual(v.hand.map(c=>c.id),g.player.hand.map(c=>c.id));assert(v.players.every(p=>!("hand" in p)));assert(v.board.length===g.board.size);const c=g.chooseMove(),m={type:"action",seq,action:c?"play":"pass",id:c?.id};assert(!lanApply(g,(seat+1)%5,m,seq));assert(!lanApply(g,seat,{...m,seq:seq-1},seq));assert(!lanApply(g,seat,{...m,action:"play",id:"invalid"},seq));assert(lanApply(g,seat,m,seq));seq++;assert(++n<5000)}assert(g.finished)}
return "通信対戦：30局 / "+n+"手 / 手札分離・非手番と古い操作の拒否 OK"
})()`,ctx));
