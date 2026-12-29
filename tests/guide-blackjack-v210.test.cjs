"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const ctx=vm.createContext({console,assert,document:{getElementById(){return null},addEventListener(){}},setTimeout(){throw Error("unexpected real timer")},clearTimeout(){}});
for(const f of ["config","stats-core","poker","debug-poker-adapter","game","daifugo/skills","daifugo/engine","seven/skills","seven/engine","bridge/skills","bridge/engine","snack/skills","snack/engine","sweets/skills","sweets/engine","blackjack/skills","blackjack/engine","play-support","debug-runner"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
const names=NAMES.slice(0,5);
assert.equal(Object.keys(BJ_SKILLS).length,NAMES.length);
for(const n of NAMES)assert.ok(BJ_SKILLS[n].player.desc&&BJ_SKILLS[n].dealer.desc);
const c=(r,s="♠")=>({r,s,id:s+r});
assert.equal(bjValue([c(14),c(14,"♥"),c(9)]).total,21);
assert.equal(bjValue([c(14),c(6),c(9)]).total,16);
const hand=[c(3),c(9,"♥"),c(8),c(9,"♣"),c(2)],original=JSON.stringify(hand);
assert.deepEqual(pokerDisplayOrder(hand,"role-left").map(x=>x.i),[1,3,4,0,2]);
assert.deepEqual(pokerDisplayOrder(hand,"role-right").map(x=>x.i),[4,0,2,1,3]);
assert.equal(JSON.stringify(hand),original);
const two=[c(4),c(11,"♥"),c(4,"♦"),c(11),c(3)];
assert.deepEqual(pokerDisplayOrder(two,"role-left").map(x=>x.rank),[11,11,4,4,3]);
const wild=[c(15,"★"),c(9,"♥"),c(8),c(9,"♣"),c(2)];
assert.equal(pokerDisplayOrder(wild,"role-left").filter(x=>x.group).length,3);
const wheel=[c(14),c(2,"♥"),c(5),c(3,"♣"),c(4)];
assert.deepEqual(pokerDisplayOrder(wheel,"role-left").map(x=>x.rank),[1,2,3,4,5]);
// 隠れた札にアクセスすると必ず例外。枚数のみ公開情報として許可。
const trap=a=>new Proxy(a,{get(t,k){if(k==="length")return t.length;throw Error("非公開札にアクセス: "+String(k))}});
const safe=(game,g,owner)=>{
 const before=JSON.stringify(PlaySupport.advice(game,g));const save=g.players.map(p=>p.hand),deck0=g.deck;
 try{for(const p of g.players)if(p!==owner)p.hand=trap(p.hand);if(g.deck)g.deck=trap(g.deck);assert.equal(JSON.stringify(PlaySupport.advice(game,g)),before,game+" guide");}finally{g.players.forEach((p,i)=>p.hand=save[i]);if(deck0)g.deck=deck0}
 const result=PlaySupport.advice(game,g);assert.ok(result.every(x=>Array.isArray(x.ids)&&x.label&&x.reason),game);
 return result.length
};
const pg={phase:"draw",players:[{name:"天禄",hand,active:true},...names.slice(1,4).map(name=>({name,hand:hand.slice()}))],pile:hand.slice(),skillsEnabled:true,rankReverse:false,roleReverse:false};
assert.ok(safe("poker",pg,pg.players[0]));pg.pile=trap(pg.pile);assert.ok(PlaySupport.advice("poker",pg,[0]).some(x=>x.kind==="selection"));pg.roleReverse=true;assert.equal(PlaySupport.advice("poker",pg)[0].ids.length,0);
const rng=debugRng(732);
const df=new Daifugo(names,{rounds:3,skills:true,run:true},rng);assert.ok(safe("daifugo",df,df.player));
const se=new SevenGame(names,{rounds:3,skills:true},rng);assert.ok(safe("seven",se,se.player));
const br=new BridgeGame(names,rng,{skills:true});assert.ok(safe("bridge",br,br.player));br.draw();assert.ok(safe("bridge",br,br.player));
const sn=new SnackGame(names,rng,{skills:true});assert.ok(safe("snack",sn,sn.players[0]));
const ct=new SweetsGame(names,{rounds:3,skills:true,rng});assert.ok(safe("sweets",ct,ct.player));
const bj=new BlackjackGame(names,{rng});while(bj.phase==="bet")assert.ok(bj.bet(2));if(bj.phase==="player"){const advice=JSON.stringify(bj.publicAdvice());const deck0=bj.deck,hole=bj.dealer.hand;bj.deck=trap(deck0);bj.dealer.hand=new Proxy(hole,{get(t,k){if(k==="0")return t[0];throw Error("非公開のディーラー札")}});assert.equal(JSON.stringify(bj.publicAdvice()),advice);bj.deck=deck0;bj.dealer.hand=hole;}
const a=[{ids:["a","b"]},{ids:["c"]}];assert.equal(PlaySupport.relevant("daifugo",a,["b"]).length,1);assert.equal(PlaySupport.relevant("sweets",a,["b"]),null);
GameStats.clear();GameStats.setBatch(true);for(let s=0;s<100;s++){debugMatch({game:"blackjack",seed:s,size:5,rounds:15,skills:s%2===0})}GameStats.setBatch(false);
const rows=GameStats.getRecords();assert.equal(rows.length,100);assert.ok(rows.every(m=>m.completed&&m.rounds.every(r=>r.players.reduce((n,p)=>n+p.endPoints,0)===300)));
const data=GameStats.exportData();GameStats.clear();assert.equal(GameStats.merge(data).added,100);
console.log("Guide privacy, role sorting, blackjack scoring and 100 debug matches OK");
`,ctx);
