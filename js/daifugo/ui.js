"use strict";
// 大富豪の画面操作と演出キュー。ゲームエンジンとは独立。
const $df=id=>document.getElementById(id),iconDF=n=>"assets/icons/"+CHARACTERS[n].icon+".webp";
let dfGame=null,watch=false,chosen=NAMES[0],watchSeats=[],preview=NAMES[0],selected=new Set(),dfTimer=null,cutTimer=null,paused=false,cutQueue=[],cutActive=false,cutTotal=0;
const rankText=r=>DF_LABEL[r]||r;
const faceDF={11:"j",12:"q",13:"k",15:"joker"};
const isRed=c=>c.s==="♥"||c.s==="♦";
function namesShuffle(names){const a=[...names];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function portrait(name){return '<img src="'+iconDF(name)+'" alt="" draggable="false">'}
function dfSize(){return +$df("playerCount").value===4?4:5}
function drawSetup(){
 $df("humanMode").classList.toggle("mode-active",!watch);$df("watchMode").classList.toggle("mode-active",watch);
 $df("selectionText").textContent=watch?"観戦する神獣 "+watchSeats.length+"/"+dfSize()+"組（空席はランダム）":"使用する神獣を1組選んでください。";
 $df("startDf").textContent=watch?"CPU対戦を観戦する ♣":"大富豪で遊ぶ ♠";
 const filter=$df("characterSearch").value.trim().toLowerCase();
 $df("dfCharacters").innerHTML=CHARACTER_CONFIG.filter(c=>c.name.toLowerCase().includes(filter)||c.icon.toLowerCase().includes(filter)).map(c=>{
  const seat=watchSeats.indexOf(c.name),active=watch?seat>=0:chosen===c.name;
  return '<button type="button" class="character-option'+(active?' selected':'')+'" aria-pressed="'+active+'" data-name="'+c.name+'" style="--accent:'+c.color+'">'+(watch&&active?'<span class="seat-number">'+(seat+1)+'</span>':'')+portrait(c.name)+'<span>'+c.name+'</span></button>'
 }).join("");
 $df("dfCharacters").querySelectorAll("button").forEach(b=>b.onclick=()=>{
  const n=b.dataset.name;preview=n;if(watch){if(watchSeats.includes(n))watchSeats=watchSeats.filter(x=>x!==n);else if(watchSeats.length<dfSize())watchSeats.push(n)}else chosen=n;drawSetup()
 });
 const skill=DF_SKILLS[preview];$df("dfPreview").innerHTML='<div><strong>'+preview+' · '+skill.name+(!$df("optSkills").checked?'（無効）':'')+'</strong><small>'+skill.desc+'　'+skillLimitLabel(skill)+'。</small></div>'
}
function dfOptions(){return {rounds:+$df("roundCount").value,joker:$df("optJoker").checked,eight:$df("optEight").checked,revolution:$df("optRevolution").checked,seven:$df("optSeven").checked,ten:$df("optTen").checked,back:$df("optBack").checked,spade:$df("optSpade").checked,exchange:$df("optExchange").checked,fall:$df("optFall").checked,skills:$df("optSkills").checked}}
function cancelTimers(){clearTimeout(dfTimer);clearTimeout(cutTimer);dfTimer=cutTimer=null;cutQueue=[];cutActive=false;closeGameCutin($df("dfCutin"));hideRuleFlash($df,"df")}
function startDF(fixed=null){
 cancelTimers();const size=fixed?fixed.length:dfSize(),seats=fixed|| (watch?watchSeats.slice(0,size):[chosen]);const names=[...seats,...namesShuffle(NAMES.filter(n=>!seats.includes(n))).slice(0,size-seats.length)];
 dfGame=new Daifugo(names,dfOptions());paused=false;selected.clear();$df("dfSetup").classList.add("hidden");$df("dfGame").classList.remove("hidden");$df("dfSpeed").value="1";updateDF()
}
function closeDF(){cancelTimers();dfGame=null;selected.clear();$df("dfGame").classList.add("hidden");$df("dfSetup").classList.remove("hidden");drawSetup()}
function cardHtmlDF(card,interactive=false){
 const isJ=card.r===15,r=rankText(card.r),face=faceDF[card.r],cls="df-card"+(selected.has(card.id)&&interactive?" selected":"")+(isRed(card)?" red":"")+(isJ?" joker":"");
 const body=face?'<img src="assets/cards/'+face+'.webp" alt="" draggable="false">':'<span class="middle"><b>'+r+'</b>'+card.s+'</span>';
 const corner=isJ?"★<br>JOKER":r+"<br>"+card.s;
 return '<'+(interactive?'button type="button"':'div')+' class="'+cls+'"'+(interactive?' data-card="'+card.id+'" aria-pressed="'+selected.has(card.id)+'"':'')+' aria-label="'+dfLabel(card)+'"><span class="corner">'+corner+'</span>'+body+'<span class="corner lower">'+corner+'</span></'+(interactive?'button':'div')+'>'
}
function pRank(p){return dfGame.rankName(p.i)}
function previousRank(p){const i=dfGame.previousOrder?.indexOf(p.i);return i>=0?dfGame.rankNames[i]:null}
function seatHtml(p){
 const g=dfGame;const status=pRank(p)|| (g.phase!=="result"&&g.turn===p.i?"手番":g.passed.has(p.i)?"パス":previousRank(p)||"待機");
 const backs=Array.from({length:Math.min(9,p.hand.length)},()=>'<img class="df-back" src="assets/cards/back.webp" alt="">').join("");
 return '<div class="df-seat'+(g.turn===p.i&&g.phase!=="result"?' active':'')+(g.passed.has(p.i)?' passed':'')+'"><div class="personrow">'+portrait(p.name)+p.name+'</div><div class="seattitle">'+status+'</div><div class="df-seat-count">'+p.hand.length+'<small style="font-size:11px"> 枚</small></div><div class="df-back-row">'+backs+'</div></div>'
}
function currentSelection(){return dfGame.player.hand.filter(c=>selected.has(c.id))}
function humanTurn(){return dfGame&&!watch&&dfGame.turn===0&&!paused&&!cutActive&&(["play","choose","exchange"].includes(dfGame.phase))}
function setControls(){
 const g=dfGame;if(!g)return;
 const c=$df("dfControls"),prompt=$df("dfPrompt");
 if(g.phase==="result"){
  c.innerHTML=g.finished?'<button class="primary" id="dfReplay">同じメンバーで再戦</button><button class="ghost" id="dfToTitle">タイトルへ</button>':watch?'<button class="primary" id="dfNext">次の局へ</button>':'<button class="primary" id="dfNext">次の局へ</button>';
  prompt.textContent=g.finished?"すべての局が終了しました。":watch?"次の局へ自動で進みます。":"次局では設定に応じて階級交換を行います。";
  if($df("dfNext"))$df("dfNext").onclick=()=>{cancelTimers();selected.clear();g.nextRound();updateDF()};
  if($df("dfReplay"))$df("dfReplay").onclick=()=>startDF(g.players.map(p=>p.name));
  if($df("dfToTitle"))$df("dfToTitle").onclick=closeDF;return
 }
 if(!humanTurn()){
  c.innerHTML='<span class="small" style="color:#e7e8ce">'+(paused?"一時停止中":cutActive?"演出中…":"CPUの手番を自動進行中…")+'</span>';
  prompt.textContent=g.phase==="exchange"?g.player.name+" が交換する札を選んでいます。":g.phase==="choose"?g.player.name+" が札を選んでいます。":g.player.name+" の番です。";return
 }
 const cs=currentSelection();
 if(g.phase==="exchange"){
  const e=g.exchangePending;
  c.innerHTML='<button class="primary" id="dfExchange" '+(cs.length===e.count?'':'disabled')+'>交換する（'+cs.length+'/'+e.count+'枚）</button><button class="ghost" id="dfReset">選択解除</button>';
  prompt.textContent=g.players[e.low].name+' に渡す札を'+e.count+'枚選んでください。相手からは原則最強札を受け取ります。';
  $df("dfExchange").onclick=()=>{if(g.chooseExchange(currentSelection())){selected.clear();updateDF()}}
 }else if(g.phase==="choose"){
  c.innerHTML='<button id="dfConfirm" class="primary" '+(cs.length===g.pending.count?'':'disabled')+'>'+(g.pending.kind==="send"?"渡す":"捨てる")+'（'+cs.length+'/'+g.pending.count+'）</button><button id="dfReset" class="ghost">選択解除</button>';
  prompt.textContent=(g.pending.skill?"固有スキル：":g.pending.kind==="send"?"7渡し：":"10捨て：")+(g.pending.kind==="send"?g.players[g.pending.target].name+" に渡す":"捨てる")+"札を "+g.pending.count+"枚 選んでください。";
  $df("dfConfirm").onclick=()=>{if(g.choose(currentSelection())){selected.clear();updateDF()}}
 }else{
  const legal=g.canPlay(cs),moves=g.moves(),sk=g.skill(g.player),active=g.player.uses&&sk.when==="active";
  c.innerHTML='<button class="primary" id="dfPlay" '+(legal?'':'disabled')+'>カードを出す'+(cs.length?'（'+cs.length+'枚）':'')+'</button><button class="ghost" id="dfPass" '+(g.field?'':'disabled')+'>パス</button><button class="ghost" id="dfHint" '+(moves.length?'':'disabled')+'>出せる札</button><button class="ghost" id="dfReset">選択解除</button>';
  if(active)c.innerHTML+='<button class="ghost skill-action" id="dfActivate" '+(g.canActivate(cs)?'':'disabled')+'>✦ '+sk.name+(g.player.activeUsed?'（手番内使用済）':'')+'</button>';
  if(active)$df("dfActivate").onclick=()=>{if(g.activate(currentSelection())){selected.clear();updateDF()}};
  prompt.textContent=cs.length?(legal?"この組み合わせを出せます。":"同じ数字・場と同枚数・より強い札を選んでください。"):moves.length?"カードを選んで出してください。":"出せる札がありません。パスしてください。";
  if(active){if(!moves.length&&!cs.length)prompt.textContent="通常の出せる札がありません。";prompt.textContent+="　任意発動："+sk.desc;}
  $df("dfPlay").onclick=()=>{if(g.play(currentSelection())){selected.clear();updateDF()}};
  $df("dfPass").onclick=()=>{if(g.pass()){selected.clear();updateDF()}};
  $df("dfHint").onclick=()=>{selected=new Set((g.chooseMove()||[]).map(c=>c.id));renderDF()}
 }
 $df("dfReset").onclick=()=>{selected.clear();renderDF()}
}
function renderDF(){
 const g=dfGame;if(!g)return;
 $df("dfFieldCards").classList.remove("cards-just-played");
 $df("dfGame").classList.toggle("watch-mode",watch);
 $df("roundText").textContent="第"+g.round+" / "+g.options.rounds+"局 · "+g.size+"人 · "+(watch?"CPU観戦":"自分で遊ぶ")+" · "+(g.options.skills?"神獣バトル":"クラシック");
 $df("dfProgress").style.width=100*g.round/g.options.rounds+"%";$df("pauseDf").textContent=paused?"再開":"一時停止";$df("pauseDf").setAttribute("aria-pressed",paused);
 const table=$df("dfTable");table.classList.toggle("revolution-mode",g.revolution);table.classList.toggle("back-mode",g.back);table.classList.toggle("reversed-mode",g.reversed);
 const ruleState=$df("dfRuleState"),status=g.revolution&&g.back?"革命 ＋ 11バック（相殺）":g.revolution?"革命中":g.back?"11バック中":"通常ルール";
 ruleState.className="rule-state "+(g.revolution?"state-revolution":g.back?"state-back":"state-normal");
 ruleState.innerHTML='<strong>'+status+'</strong><span>'+(g.reversed?"逆順：2 → A → K → … → 3":"通常：3 → 4 → … → K → A → 2")+'</span>'+(g.lock?'<b class="rule-lock-pill">'+g.lock+' 縛り中</b>':'')+(g.player.flip?'<b class="rule-lock-pill">手番者のみ強弱反転</b>':'');
 const others=watch?g.players:g.players.slice(1);$df("dfOpponents").style.gridTemplateColumns="repeat("+others.length+",minmax(0,1fr))";$df("dfOpponents").innerHTML=others.map(seatHtml).join("");
 $df("turnText").textContent=g.phase==="result"?(g.finished?"最終結果":"第"+g.round+"局の結果"):g.phase==="exchange"?"第"+g.round+"局 · 階級交換":g.player.name+" の番"+(g.phase==="choose"?" · 追加操作":"");
 if(g.phase==="result"){
  const max=Math.max(...g.players.map(p=>p.points)),winners=g.players.filter(p=>p.points===max).map(p=>p.name);
  $df("dfFieldCards").innerHTML='<div class="df-result">'+(g.finished?'<div class="df-champion">優勝：'+winners.join("・")+'</div>':'')+g.finish.map((i,r)=>{const p=g.players[i];return '<div class="df-result-row"><span class="class-name">'+g.rankNames[r]+'</span>'+portrait(p.name)+p.name+'<b>+'+(g.size-1-r+p.bonusPoints)+'点</b></div>'}).join("")+'</div>';
  $df("fieldNote").textContent=g.finished?"合計得点で順位を決定しました。":"上がり順に階級が決まりました。"
 }else if(g.phase==="exchange"){
  const e=g.exchangePending,a=g.players[e.high],b=g.players[e.low];
  $df("dfFieldCards").innerHTML='<div class="df-exchange-panel"><div>'+portrait(a.name)+'<b>'+a.name+'</b><small>'+previousRank(a)+'</small></div><div class="df-exchange-arrow">⇄<small>'+e.count+'枚交換</small></div><div>'+portrait(b.name)+'<b>'+b.name+'</b><small>'+previousRank(b)+'</small></div></div>';
  $df("fieldNote").textContent="上位が渡す札を選択 ⇄ 下位は原則最強札を渡す。"
 }else{
  $df("dfFieldCards").innerHTML=g.field?g.field.cards.map(c=>cardHtmlDF(c)).join(""):'<div class="field-empty">場にカードがありません</div>';
  $df("fieldNote").textContent=g.field?g.players[g.field.player].name+" が出した "+g.field.count+"枚"+(g.field.jokerSingle?"（ジョーカー扱い）":g.field.joker?"（JOKER → "+rankText(g.field.rank)+"）":""):"好きな数字・枚数で出せます。";
  if(g.lock)$df("fieldNote").textContent+=" · "+g.lock+" 縛り中"
 }
 $df("dfCpus").classList.toggle("hidden",!watch);$df("dfMyZone").classList.toggle("hidden",watch);
 if(watch)$df("dfCpus").innerHTML=g.players.map(p=>'<div class="df-watch-hand'+(p.i===g.turn&&g.phase!=="result"?' active':'')+'"><div class="personrow">'+portrait(p.name)+'<span>'+p.name+'<small>'+(pRank(p)||previousRank(p)||'残り')+' · '+p.hand.length+'枚</small></span></div><div class="df-hand">'+(p.hand.length?p.hand.map(c=>cardHtmlDF(c)).join(""):'<span class="df-nocard">'+(pRank(p)||'上がり')+'</span>')+'</div></div>').join("");
 else{
  const p=g.players[0];$df("myHeader").innerHTML='<div class="personrow">'+portrait(p.name)+p.name+'</div><span class="small" style="color:#f3dfae">'+(pRank(p)||"手札 "+p.hand.length+"枚")+'</span>';
  $df("dfHand").innerHTML=p.hand.length?p.hand.map(c=>cardHtmlDF(c,humanTurn())).join(""):'<div class="df-nocard">上がりました！</div>';
  $df("dfHand").querySelectorAll("button").forEach(b=>b.onclick=()=>{const id=b.dataset.card;if(selected.has(id))selected.delete(id);else if(selected.size<(g.phase==="choose"?g.pending.count:g.phase==="exchange"?g.exchangePending.count:4))selected.add(id);renderDF();$df("dfHand").querySelector('[data-card="'+id+'"]')?.focus()})
 }
 $df("dfScores").innerHTML=gameRanking(g.players,p=>pRank(p)||"残り "+p.hand.length+"枚");
 $df("dfSkillList").innerHTML=gameSkillList(g.players,DF_SKILLS,g.options.skills);
 $df("dfSkillListEvents").innerHTML=gameSkillEvents(g.log,g.round);
 const intel=(watch?g.player:g.players[0]).intel;$df("dfPromptIntel").classList.toggle("hidden",!intel);$df("dfPromptIntel").textContent=intel?"看破 · "+intel.name+"： "+intel.cards.join("　"):"";
 $df("dfLog").innerHTML=g.log.slice(-70).reverse().map(e=>'<li>第'+e.round+'局：'+e.message+'</li>').join("");
 const ranks=["3","4","5","6","7","8","9","10","J","Q","K","A","2"];if(g.reversed)ranks.reverse();if(g.options.joker)ranks.push("JOKER");$df("strengthList").textContent=ranks.join(" › ");
 setControls()
}
function scheduleDF(){
 clearTimeout(dfTimer);dfTimer=null;const g=dfGame;if(!g||paused||cutActive||$df("dfRules").open)return;
 if(g.phase==="result"){
  if(watch&&!g.finished)dfTimer=setTimeout(()=>{if(dfGame===g&&!paused){g.nextRound();selected.clear();updateDF()}},2200/+$df("dfSpeed").value);
  return
 }
 if(!watch&&g.turn===0)return;
 dfTimer=setTimeout(()=>{
  if(dfGame!==g||paused||cutActive)return;
  if(g.phase==="exchange")g.chooseExchange(g.chooseExchangeWeak());
  else if(g.phase==="choose")g.choose(g.chooseWeak());
  else if(g.phase==="play"){if(!g.tryCpuSkill()){const cs=g.chooseMove();if(cs)g.play(cs);else g.pass()}}
  selected.clear();updateDF()
 },(g.phase==="exchange"?1800:750)/+$df("dfSpeed").value)
}
function showNextCutin(){
 clearTimeout(cutTimer);cutTimer=null;
 hideRuleFlash($df,"df");
 if(!dfGame||!cutQueue.length){cutActive=false;closeGameCutin($df("dfCutin"));renderDF();scheduleDF();return}
 cutActive=true;const e=cutQueue.shift(),p=dfGame.players[e.actor];
 if(isRuleEvent(e)){closeGameCutin($df("dfCutin"));renderDF();const ms=showRuleFlash($df,"df",e,p);cutTimer=setTimeout(showNextCutin,Math.max(450,ms/+$df("dfSpeed").value));return}
 gameCutin($df("dfCutin"),{portrait:$df("cutinImg"),character:$df("cutinCharacterDF"),title:$df("cutinName"),messages:$df("cutinMessage"),label:$df("cutinLabel"),count:$df("dfCutinCount"),next:$df("skipCutin")},p.name,e.skill||"大貧民",e.message.split("：").slice(1).join("："),e.kind==="fall"?"都落ち！":"固有スキル発動",cutTotal-cutQueue.length,cutTotal);
 renderDF();cutTimer=setTimeout(showNextCutin,Math.max(1400,2800/+$df("dfSpeed").value))
}
function updateDF(){
 if(!dfGame)return;const events=dfGame.events.splice(0);
 const played=events.some(e=>e.message.includes("： ")&&!e.skill);
 cutQueue.push(...events.filter(e=>isRuleEvent(e)?$df("optEffects").checked:$df("optCutin").checked&&(e.skill||e.kind==="fall")));
 if(!cutActive&&cutQueue.length){clearTimeout(dfTimer);cutTotal=cutQueue.length;showNextCutin()}else{renderDF();scheduleDF()}
 if(played)$df("dfFieldCards").classList.add("cards-just-played");
}
$df("humanMode").onclick=()=>{watch=false;preview=chosen;drawSetup()};$df("watchMode").onclick=()=>{watch=true;preview=watchSeats.at(-1)||chosen;drawSetup()};
$df("randomBtn").onclick=()=>{if(watch){watchSeats=[];preview=chosen}else{chosen=namesShuffle(NAMES)[0];preview=chosen}$df("characterSearch").value="";drawSetup()};
$df("playerCount").onchange=()=>{watchSeats=watchSeats.slice(0,dfSize());drawSetup()};$df("characterSearch").oninput=drawSetup;$df("optSkills").onchange=drawSetup;$df("startDf").onclick=()=>startDF();
$df("dfFlashSkip").onclick=showNextCutin;$df("skipCutin").onclick=showNextCutin;$df("dfSkipAll").onclick=()=>{cutQueue=[];showNextCutin()};$df("dfCutin").addEventListener("cancel",e=>{e.preventDefault();cutQueue=[];showNextCutin()});$df("dfSpeed").onchange=()=>scheduleDF();
$df("pauseDf").onclick=()=>{paused=!paused;renderDF();scheduleDF()};
$df("returnDf").onclick=()=>{if(!dfGame||dfGame.finished||confirm("対戦を終了してタイトルへ戻りますか？"))closeDF()};
$df("rulesBtn").onclick=()=>{clearTimeout(dfTimer);$df("dfRules").showModal()};$df("closeDfRules").onclick=()=>$df("dfRules").close();$df("dfRules").addEventListener("close",scheduleDF);
drawSetup();
