const fs = require("node:fs"),
    path = require("node:path"),
    vm = require("node:vm");
const ctx = vm.createContext({
    console
});
for (const f of ["config.js", "daifugo/skills.js", "daifugo/engine.js", "seven/skills.js", "seven/engine.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", f), "utf8"), ctx, {
    filename: f
});
console.log(vm.runInContext(`(()=>{
 const ok=(x,m)=>{if(!x)throw Error(m)},c=(r,s)=>({r,s,id:s+r}),v=(n,s)=>({n,s,id:s+n});
 const names=["穷奇","天禄","盘湖","谛听"];
 const df=new Daifugo(names,{rounds:3,skills:true,exchange:false},()=>0.35);
 ok(df.players.map(p=>p.uses).join(",")==="1,2,Infinity,3","initial DF charges");
 df.use(df.players[0],"test");df.use(df.players[1],"test");for(let i=0;i<5;i++)df.use(df.players[2],"test");
 ok(df.players[0].uses===0&&df.players[1].uses===1&&df.players[2].uses===Infinity,"match, round, repeat consume");
 df.phase="result";df.nextRound();
 ok(df.players[0].uses===0&&df.players[1].uses===2&&df.players[2].uses===Infinity,"round restores only round charges");
 df.turn=3;df.players[0].hand=[c(3,"♠"),c(4,"♠")];ok(df.activate()&&df.player.uses===2&&!df.canActivate(),"only one active per turn");
 const s7=new SevenGame(["猫猫泪","壮壮","核桃","谛听"],{rounds:3,passes:3,skills:true},()=>0.4);
 s7.turn=0;s7.player.passes=3;s7.pass();ok(s7.players[0].uses===0&&s7.players[0].passes===0&&!s7.eliminated.includes(0),"full rescue");
 s7.turn=1;s7.pass();ok(s7.players[1].uses===1&&s7.players[1].passes===0,"small freepass");
 s7.phase="result";s7.nextRound();ok(s7.players[0].uses===0&&s7.players[1].uses===2&&s7.players[2].uses===2,"seven scope");
 const combo=new Daifugo(["核桃","天禄","壮壮","谛听"],{skills:true},()=>0.4);
 combo.turn=0;const a=c(2,"♥"),b=c(2,"♦");combo.players[0].hand=[a,b,c(8,"♠")];combo.field={...dfGroup([c(3,"♥")]),player:1};combo.revolution=true;
 ok(combo.canActivate([a,b])&&combo.activate([a,b])&&!combo.field&&combo.turn===0,"2 pair wins reverse field");
 ok(combo.events.some(e=>e.kind==="rule-combo"),"combo effect event");
 const rev=new Daifugo(["巴赫","天禄","壮壮","谛听"],{skills:true},()=>0.6);
 rev.turn=0;rev.players[0].hand=[c(6,"♠"),c(6,"♥"),c(6,"♦"),c(4,"♠")];rev.activate(rev.players[0].hand.slice(0,3));
 ok(rev.revolution&&!rev.field&&rev.turn===0&&rev.events.some(e=>e.kind==="rule-revolution"),"three revolution and comeback clear");
 const locks=new SevenGame(["盘湖","天禄","壮壮","谛听"],{skills:true},()=>0.3);
 locks.turn=0;locks.players[0].suits=new Set(["♥","♣","♦"]);locks.players[0].hand=[v(6,"♠"),v(5,"♠")];locks.play(locks.player.hand[0]);
 ok(locks.locks.size===3&&!locks.locks.has("♠")&&locks.locks.get("♥")===0,"four suit lock");
 locks.releaseLocks(0);ok(locks.locks.size===0,"locks release");
 const twins=new SevenGame(["核桃","天禄","壮壮","谛听"],{skills:true},()=>0.3);
 twins.turn=0;twins.board.set("♠3",v(3,"♠"));twins.players[0].hand=[v(2,"♠"),v(2,"♥"),v(4,"♣")];twins.play(twins.player.hand[0]);
 ok(twins.board.has("♠2")&&twins.board.has("♥2")&&!twins.board.has("♥3")&&twins.players[0].uses===1,"twin 2 bypass");
 const jump=new SevenGame(["流星","天禄","壮壮","谛听"],{skills:true},()=>0.3);
 jump.turn=0;jump.players[0].suits=new Set(["♥","♣","♦"]);jump.players[0].hand=[v(4,"♠"),v(3,"♥")];
 ok(jump.activate(jump.player.hand[0])&&jump.board.has("♠4")&&!jump.board.has("♠5"),"three suits enables two-gap bridge");
 let points=0,p={winStreak:0},sk=SKILLS["梼杌"];
 for(let i=0;i<5;i++)sk.onSettlement({p,won:true,change(x){points+=x}});
 ok(points===14&&p.winStreak===5,"2+4+4+4 streak");
 sk.onSettlement({p,won:false,change(x){points+=x}});ok(p.winStreak===0&&points===14,"streak reset");
 return "試合/局/無制限の残数管理・同手番連続発動防止・核桃の逆転・三枚革命・3列封鎖・流星跳躍・連勝増加 OK"
})()`, ctx));