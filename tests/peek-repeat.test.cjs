const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict"),ctx=vm.createContext({assert});
for(const f of ["config.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx);
console.log(vm.runInContext(`(()=>{
const names=["谛听","天禄","壮壮","核桃"];let g=new SevenGame(names);g.turn=0;assert(g.activate(null,1));let p=g.player,u=p.uses;p.activeUsed=false;assert(!g.activate(null,1));assert.equal(p.uses,u);assert(g.activate(null,2));assert(p.peeked.has(1)&&p.peeked.has(2));
let d=new Daifugo(names);d.turn=0;d.phase="play";assert(d.activate([],1));p=d.player;u=p.uses;p.activeUsed=false;assert(!d.activate([],1));assert.equal(p.uses,u);assert(d.activate([],2));assert(p.peeked.has(1)&&p.peeked.has(2));return "看破：同一相手の再使用拒否・未確認相手のみ・回数消費なし OK"
})()`,ctx));
