"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../js"),nodes=new Map();let tid=0;
function node(){return {value:"",checked:false,open:false,className:"",innerHTML:"",classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},querySelectorAll(){return []},querySelector(){return null},showModal(){this.open=true},close(){this.open=false},addEventListener(){},focus(){}}}
const ctx=vm.createContext({console,assert,document:{getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}},setTimeout(){return ++tid},clearTimeout(){},confirm:()=>true});
const load=f=>vm.runInContext(fs.readFileSync(path.join(root,f),"utf8"),ctx,{filename:f});
for(const f of ["config.js","poker.js","game.js"])load(f);
vm.runInContext(`
for(const phase of ["draw","extraOffer","extraDraw","tactic","raise"]){
 $("playMode").value="play";$("skillMode").value="off";$("pokerRaiseEnabled").checked=true;newGame(["天禄","福仔","壮壮","兔爷"]);clearPhaseTimer();
 assert.equal(canPokerFold(state.players[0]),false,"no free fold before paying");
 startRound();clearPhaseTimer();
 if(phase!=="draw"){for(const p of state.players.slice(1))performCpuDraw(p);state.tacticsDone=true;}
 state.phase=phase;const p=state.players[0],paid=p.paid,balance=p.points,pot=state.pot;
 const cpuCards=state.players.slice(1).map(q=>q.hand.map(c=>c.r+c.s).join(","));
 render();assert.match($("controls").innerHTML,/id="foldBtn"/);
 assert.equal(foldHumanRound(),true,phase);assert(p.folded);assert.equal(p.points,balance);assert.equal(p.paid,paid);assert.equal(state.pot,pot);
 assert.equal(foldHumanRound(),false,"double fold prevented");
 if(phase!=="draw")assert.deepEqual(state.players.slice(1).map(q=>q.hand.map(c=>c.r+c.s).join(",")),cpuCards,"no duplicate CPU draw");
 assert.equal(state.phase,"showdown",phase);
 clearPhaseTimer();revealShowdown();clearPhaseTimer();awardRound();clearPhaseTimer();
 assert(!state.winners.includes(0));assert.equal(p.points,balance);assert.match($("showdownPanel").innerHTML,/フォールド/);
 assert.equal(state.phase,"result");nextRound();assert.equal(state.players[0].folded,false);clearPhaseTimer();
 console.log("native fold "+phase+" OK");
}
`,ctx);
for(const f of ["debug-poker-adapter.js",...["daifugo","seven","bridge","snack","sweets","blackjack"].flatMap(x=>[x+"/skills.js",x+"/engine.js"]),"lan-engine.js"])load(f);
vm.runInContext(`
const m=new LanMatch("poker",["天禄","福仔","壮壮","兔爷"],{rounds:2,skills:false,bonds:false});
assert(m.pkStart(2));m.step();
for(let i=0;i<2;i++){
 const seat=m.actor,p=m.g.players[seat],before=p.points,action=m.actions(seat).find(x=>x.label.startsWith("降りる"));
 assert(action);assert(m.execute(seat,action.key));assert(p.folded);assert.equal(p.points,before);m.step();
}
let safety=0;while(!m.result){assert(++safety<30);assert.notEqual(m.cpu(),false);m.step()}
for(const seat of [0,1]){
 const v=m.snapshot(seat);assert(v.players[seat].folded);assert.equal(v.players[seat].publicHand,undefined);assert(!v.winners.includes(seat));assert(!v.pokerRoleFlash.some(x=>x.name===v.players[seat].name));
}assert.equal(m.next(),true);assert(m.g.players.every(p=>!p.folded));console.log("LAN fold: betting fee, turn advance, hidden folded hands, new round OK");
`,ctx);
