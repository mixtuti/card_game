"use strict";
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert,document:{getElementById(){return null}},setTimeout(){throw Error("unexpected timer")},clearTimeout(){}});
for(const f of ["config.js","stats-core.js","poker.js","debug-poker-adapter.js","game.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js","snack/skills.js","snack/engine.js","sweets/skills.js","sweets/engine.js","debug-runner.js","wiki-advice.js","wiki-detail.js","wiki-balance-v250.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
console.log(vm.runInContext(`(()=>{
 const maps=[DF_SKILLS,S7_SKILLS,BRIDGE_SKILLS,SN_SKILLS,CT_SKILLS];let tested=0;
 for(const map of maps)for(const s of Object.values(map).filter(x=>x.scope==="recharge")){const p={uses:skillMaxUses(s)};skillClock(s,p,1);while(p.uses)spendSkillUse(p);assert.equal(p.skillRecoverAt,s.rest+2);for(let i=2;i<s.rest+2;i++){skillClock(s,p,i);assert.equal(p.uses,0)}skillClock(s,p,s.rest+2);assert.equal(p.uses,1);assert(p.skillRecovered);skillClock(s,p,s.rest+3);assert.equal(p.uses,1);assert(!p.skillRecovered);tested++}
 // ポーカー：無効な選択、物理カードの保存、捨て札は選んだ1枚だけ移動。
 $("playMode").value="spectate";$("skillMode").value="on";$("jokerEnabled").checked=true;newGame(["花椒","天禄","壮壮","核桃"]);const p=state.players[0];applyDraw(p,[0,1,2]);const x=pokerReclaimCards()[0],u=p.uses;assert(x);assert(!activateTactic(p,99,0));assert.equal(p.uses,u);assert(activateTactic(p,0,0));assert(p.hand.includes(x));assert(!state.discards.includes(x));debugValidateCards([...state.pile,...state.discards,...state.players.flatMap(q=>q.hand)],53,"poker");
 // 大富豪：公開札の回収、手札のジョーカーは交換元にできない。
 let d=new Daifugo(["花椒","天禄","壮壮","核桃"],{skills:true,bonds:false,joker:false},debugRng(51));d.turn=0;d.phase="play";d.spent.push(d.players[1].hand.pop());const dc=d.recycleCards()[0],own=d.player.hand[0];assert(d.activate([own]));assert(d.player.hand.includes(dc)&&d.spent.includes(own));debugValidateCards([...d.spent,...d.players.flatMap(q=>q.hand)],52,"df");
 // ブリッジ：候補3枚から選ぶ。範囲外選択は回数を消費しない。
 const b=new BridgeGame(["兔爷","天禄"],debugRng(13),{skills:true,bonds:false});b.discard.push(...b.deck.splice(-3));assert(b.draw());const bc=b.player.hand.find(c=>!c.j),rx=b.discard.at(-3),bu=b.player.uses;assert(!b.activate([bc],3));assert.equal(b.player.uses,bu);assert(b.activate([bc],2));assert(b.player.hand.includes(rx)&&b.discard.at(-1)===bc);debugValidateCards([...b.deck,...b.discard,...b.players.flatMap(q=>q.hand)],53,"bridge");
 // おやつ：第1局は回収不可。第2局は過去使用済みの札だけを戻す。
 const n=new SnackGame(["花椒","天禄","壮壮"],debugRng(251),{skills:true,bonds:false}),np=n.players[0];assert(!n.canActivate(0,np.hand[0].id));for(const q of n.players)n.choose(q.i,q.hand[0].id);n.next();const nr=n.recycleCard(),nc=np.hand[0];assert(nr);assert(n.activate(0,nc.id));assert(np.hand.includes(nr)&&n.used.includes(nc));assert(!n.used.includes(nr));debugValidateCards([...n.deck,...n.used,n.target,...n.players.flatMap(q=>q.hand)],52,"snack");
 // 彩菓：現在の場札を回収できない。直近の捨て札だけ選べる。
 const g=new SweetsGame(["花椒","天禄"],{rng:debugRng(40),skills:true,bonds:false});g.turn=0;g.discard.splice(0,0,...g.deck.splice(-3));const top=g.top,choice=g.skillChoices()[0],ctu=g.player.uses;assert(choice);assert(!g.activate({...choice,reclaim:top.id}));assert.equal(g.player.uses,ctu);assert(g.activate(choice));assert.equal(g.top,top);assert(g.player.hand.some(c=>c.id===choice.reclaim));debugValidateCards([...g.deck,...g.discard,...g.players.flatMap(q=>q.hand)],ctDeck().length,"sweets");
 // 252件のWikiに立ち回り、発動タイミング、対策、観測値が存在。
 const all=[SKILLS,...maps];let wiki=0;all.forEach((m,j)=>NAMES.forEach(name=>{const v=wikiDetail(j,name,m[name]);assert(v.tip&&v.timing&&v.counter,j+" "+name);assert(wikiObservation(j,name).includes("CPU観測"));wiki++}));return {rechargeDefinitions:tested,reclaimGames:5,wiki};
})()`,ctx));
