// 外部ライブラリ不要。node tests/logic.test.cjs で実行。
// DOM の最小スタブでゲームロジック・画面状態遷移・演出キューを検証する。
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),nodes=new Map();
const timers=new Map();let timerId=0;
function node(){return {value:"",checked:false,open:false,className:"",classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},querySelectorAll(){return []},querySelector(){return null},showModal(){this.open=true},close(){this.open=false},addEventListener(){},focus(){}}}
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}};
const context=vm.createContext({console,document,runTimer(id){if(typeof id==="object")id=id.id;const fn=timers.get(id);if(!fn)throw Error("missing timer "+id);timers.delete(id);fn()},setTimeout(fn){const id=++timerId;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)}});
for(const js of ["config.js","poker.js","game.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",js),"utf8"),context,{filename:js});
console.log(vm.runInContext(`(()=>{
 const ok=(x,m)=>{if(!x)throw Error(m)};
 $("playMode").value="play";$("skillMode").value="off";$("pokerEffects").checked=true;$("jokerEnabled").checked=true;$("pokerMultiplierEnabled").checked=true;
 newGame(["天禄","福仔","壮壮","兔爷"]);clearPhaseTimer();
 const royal=[10,11,12,13,14].map(r=>({r,s:"♠"})),full=[{r:8,s:"♥"},{r:8,s:"♠"},{r:8,s:"♦"},{r:3,s:"♥"},{r:3,s:"♣"}];
 const high=[{r:2,s:"♥"},{r:2,s:"♦"},{r:4,s:"♠"},{r:7,s:"♥"},{r:9,s:"♣"}];
 state.players.forEach((p,i)=>{p.hand=i===0?royal:i===1?full:high;p.active=true;p.folded=i===1});state.phase="showdown";state.foldWin=false;state.roleReverse=true;
 revealShowdown();ok(state.roleFlash.length===1&&$("pokerRoleTitle").textContent==="ロイヤルストレートフラッシュ！"&&$("pokerRoleDetail").textContent.includes("勝敗は別判定"),"role flash even during reversal, no folded hand");
 $("pokerRoleClose").onclick();ok(state.roleFlashClosed,"close without changing phase");
 clearPhaseTimer();state.phase="showdown";state.roleFlashClosed=false;$("pokerEffects").checked=false;revealShowdown();ok(!state.roleFlash,"toggle off");
 clearPhaseTimer();state.phase="showdown";$("pokerEffects").checked=true;state.foldWin=true;revealShowdown();ok(state.roleFlash.length===1&&$("pokerRoleDetail").textContent.includes("フォールド決着"),"public nonfolded hand at fold win, no multiplier");
 clearPhaseTimer();
 // フォーカードより強い役が同時に出ても、自分の役が個別に表示される。
 $("skillMode").value="on";selectedCharacter="核桃";newGame();clearPhaseTimer();
 const four=["♠","♥","♦","♣"].map(s=>({r:9,s})).concat({r:5,s:"♣"});
 state.players.forEach((p,i)=>{p.hand=i===0?four:i===1?royal:i===2?full:high;p.active=true;p.folded=i===2});state.phase="showdown";
 revealShowdown();ok(state.roleFlash.length===2&&state.roleFlash[0].p.i===0&&$("pokerRoleTitle").textContent==="フォーカード！","four cards even when Hetao ineligible, player first");
 ok(!state.roleFlash[0].qualified&&$("pokerRoleDetail").textContent.includes("上がり条件未達"),"no false claim of win");
 ok($("pokerRoleCards").innerHTML.includes("9♣")&&$("pokerRoleClose").textContent==="次の役へ","cards and next label");
 $("pokerRoleClose").onclick();ok(state.roleFlashIndex===1&&$("pokerRoleTitle").textContent==="ロイヤルストレートフラッシュ！","advance individual role");
 $("pokerRoleClose").onclick();ok(state.roleFlashClosed&&state.phase==="revealed","dismiss final");
 clearPhaseTimer();state.phase="showdown";state.spectator=true;state.speed=4;revealShowdown();
 ok(phaseTimer.remaining>=2000&&state.roleFlash.length===2,"4x spectator effect still at least two seconds");
 runTimer(phaseTimer);ok(state.roleFlashIndex===1&&phaseTimer.remaining>=2000&&$("pokerRoleTitle").textContent==="フォーカード！","automatic sequential flash");
 runTimer(phaseTimer);ok(state.phase!=="revealed","after both animations continue game");
 clearPhaseTimer();return "Poker: four cards, Hetao, multiple roles, reversal, folded exclusion, dismiss, opt-out, fold win, 4x timing OK"
})()`,context));
