// v1.9: 反転・レイズ・配当・妨害の保存則と連続運転を検証。
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const nodes=new Map(),timers=new Map();let serial=0;
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,{value:"",checked:false,open:false,classList:{classes:new Set(),add(c){this.classes.add(c)},remove(c){this.classes.delete(c)},toggle(c,on){on?this.classes.add(c):this.classes.delete(c)},contains(c){return this.classes.has(c)}},style:{setProperty(){}},querySelectorAll(){return []},querySelector(){return null},showModal(){this.open=true},close(){this.open=false},addEventListener(){},focus(){}});return nodes.get(id)}};
const context=vm.createContext({console,document,setTimeout(fn){timers.set(++serial,fn);return serial},clearTimeout(id){timers.delete(id)},tickTimer(t){const id=typeof t==="object"?t.id:t;const fn=timers.get(id);if(!fn)throw Error("timer");timers.delete(id);fn()}});
for(const f of ["config.js","poker.js","game.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),context,{filename:f});
console.log(vm.runInContext(`(()=>{
 const ok=(b,m)=>{if(!b)throw Error(m)};
 const h=(rs,ss=["♠","♥","♦","♣","♠"])=>rs.map((r,i)=>({r,s:ss[i]}));
 const high=evaluate(h([14,14,10,7,5])),low=evaluate(h([2,2,10,7,5]));
 const royal=evaluate(h([10,11,12,13,14],Array(5).fill("♠"))),sf=evaluate(h([5,6,7,8,9],Array(5).fill("♠"))),five=evaluate(h([8,8,8,8,15],["♠","♥","♦","♣","★"]));
 ok(royal.name==="ロイヤルストレートフラッシュ"&&pokerPayoutMultiplier(royal)===4&&pokerPayoutMultiplier(five)===5&&pokerPayoutMultiplier(sf)===3,"royal and payout");
 ok(compare(pokerRuleScore(low,true),pokerRuleScore(high,true))>0,"low pair wins");
 ok(compare(pokerRuleScore(low,false,true),pokerRuleScore(royal,false,true))>0&&compare(pokerRuleScore(low,false,true),pokerRuleScore(evaluate(h([14,11,7,4,2])),false,true))>0,"role reversal");
 const twoA=evaluate(h([12,12,2,2,7])),twoB=evaluate(h([8,8,3,3,7]));
 ok(compare(pokerRuleScore(twoA,true),pokerRuleScore(twoB,true))>0,"reversed two pair");
 const wild=evaluate(h([2,3,7,9,15],["♠","♥","♦","♣","★"]),null,(a,b)=>compare(pokerRuleScore(a,true,true),pokerRuleScore(b,true,true)));
 ok(wild.score[0]===1&&wild.score[1]===2,"wild adapts to reversals");
 $("playMode").value="play";$("skillMode").value="on";$("sortMode").value="rank";$("jokerEnabled").checked=true;$("cutinEnabled").checked=false;$("pokerRaiseEnabled").checked=true;$("pokerMultiplierEnabled").checked=true;
 selectedCharacter="八斤";newGame();let p=state.players[0],own=JSON.stringify(p.hand);
 const cards=()=>state.players.flatMap(q=>q.hand).concat(state.pile,state.discards||[]).map(c=>c.s+c.r).sort().join(",");
 let before=cards();ok(activateTactic(p)&&p.uses===0&&cards()===before&&JSON.stringify(p.hand)===own,"shuffle conservation");
 selectedCharacter="黄四";newGame();p=state.players[0];before=cards();ok(activateTactic(p,state.players[1],0)&&cards()===before&&p.uses===0,"trade conservation");
 selectedCharacter="花椒";newGame();p=state.players[0];before=cards();ok(applyDraw(p,[0]),"draw before reclaim");ok(pokerReclaimCards().length===1&&activateTactic(p,0,1)&&cards()===before&&p.uses===1,"reclaim conservation");
 // 数字・役順の単独反転と重複、次局のリセットを実際の render で確認する。
 function ruleUi(rank,role,expected){state.rankReverse=rank;state.roleReverse=role;render();ok($("gameTable").classList.contains("revolution-mode")===(rank||role),"reversal table colour");ok($("pokerRuleStatus").innerHTML.includes(expected),"reversal status text")}
 ruleUi(true,false,"数字反転中");ruleUi(false,true,"役順反転中");ruleUi(true,true,"数字・役順ダブル反転");
 state.round++;dealRound();ok(!$("gameTable").classList.contains("revolution-mode")&&$("pokerRuleStatus").className==="hidden","next round resets colour");
 // Royal with one caller and a 3-point raise.
 $("skillMode").value="off";newGame();state.stake=3;startRound();state.players[0].hand=h([10,11,12,13,14],Array(5).fill("♠"));state.players[1].hand=h([3,3,7,7,11]);state.players[2].hand=h([2,4,7,9,12]);state.players[3].hand=h([2,4,8,10,13]);prepareShowdown();ok(state.phase==="raise","raise prompt");resolveRaise(3);ok(state.pot===18&&state.players[2].folded&&state.players[3].folded&&state.players[1].paid===6,"calls/folds");
 revealShowdown();awardRound();ok(state.lastPot===72&&state.roleBonus===54&&state.players[0].points===86&&state.winners[0]===0,"multiplier on real paid pot");
 newGame();state.stake=3;startRound();state.players[0].hand=h([10,11,12,13,14],Array(5).fill("♠"));for(const q of state.players.slice(1))q.hand=h([2,4,7,9,12]);prepareShowdown();resolveRaise(3);ok(state.pot===12&&state.players[0].paid===3&&state.foldWin,"uncalled refund");revealShowdown();awardRound();ok(state.lastPot===12&&state.roleBonus===0,"fold no multiplier");
 $("pokerRandomPlayer").checked=true;const names=new Set();for(let i=0;i<80;i++){newGame();names.add(state.players[0].name);ok(new Set(state.players.map(p=>p.name)).size===4,"random no duplicates")}ok(names.size>10,"player random variation");
 $("pokerRandomPlayer").checked=false;$("playMode").value="spectate";$("skillMode").value="on";
 let rounds=0,raises=0,bonuses=0,tactics=0;for(let i=0;i<160;i++){
  newGame();let guard=0;while(state.phase!=="finish"){
   ok(++guard<80,"automatic phase termination");const phase=state.phase;
   if(phase==="result"){rounds++;raises+=!!state.raiseAmount;bonuses+=!!state.roleBonus;tactics+=state.skillEvents.filter(x=>["龍吼・大暴れ","黒龍の逆鱗","幻狐の逆転","旅の拾い物"].includes(x.title)).length;
    const live=state.players.flatMap(q=>q.hand).concat(state.pile,state.discards||[]);ok(live.length===(state.jokerEnabled?53:52)&&new Set(live.map(c=>c.s+c.r)).size===live.length,"physical card uniqueness");ok(state.players.every(q=>q.points>=0&&q.uses>=0),"nonnegative scores and uses")}
   tickTimer(phaseTimer);
  }
 }
 ok(raises>0&&bonuses>0&&tactics>0,"new mechanics seen");return {matches:160,rounds,raises,bonuses,tactics,randomCharacters:names.size};
})()`,context));
