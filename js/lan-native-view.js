"use strict";
// 本編HTMLの gamegrid と共通の描画関数を利用する、公開状態専用の表示アダプター。
// エンジンや操作の判定は一切行わない。
const LAN_NATIVE_IDS={
 poker:{table:"gameTable",seats:"opponents",skill:"pokerSkillStatus",bond:"pokerBondStatus",hand:"hand",controls:"controls",me:"playerInfo",intel:"peekPanel",prompt:"helper",scores:"scores",list:"skillList",log:"log"},
 df:{table:"dfTable",seats:"dfOpponents",skill:"dfSkillStatus",bond:"dfBondStatus",hand:"dfHand",controls:"dfControls",me:"myHeader",intel:"dfPromptIntel",prompt:"dfPrompt",scores:"dfScores",list:"dfSkillList",log:"dfLog"},
 seven:{table:"s7Table",seats:"s7Opponents",skill:"s7SkillStatus",bond:"s7BondStatus",hand:"s7Hand",controls:"s7Controls",me:"s7MyHeader",intel:"s7PromptIntel",prompt:"s7Prompt",scores:"s7Scores",list:"s7SkillList",log:"s7Log"},
 bridge:{table:null,seats:"brSeats",skill:"brSkillStatus",bond:"brBondStatus",hand:"brHand",controls:"brControls",me:"brMe",intel:"brIntel",prompt:"brPrompt",scores:null,list:"brSkillList",log:"brLog"},
 snack:{table:null,seats:"snSeats",skill:"snSkillStatus",bond:"snBondStatus",hand:"snHand",controls:"snControls",me:"snMe",intel:"snIntel",prompt:"snPrompt",scores:"snScores",list:"snSkillList",log:"snLog"},
 sweets:{table:"ctTable",seats:"ctSeats",skill:null,bond:null,hand:"ctHand",controls:"ctControls",me:"ctHandTitle",intel:"ctPrivate",scores:"ctScores",list:"ctSkillList",log:"ctLog"},
 blackjack:{table:null,seats:null,skill:null,bond:null,hand:"bjHand",controls:"bjControls",me:"bjHeader",intel:"bjPrivate",scores:"bjScores",list:"bjCurrentSkills",log:"bjLog"}
};
const lnEl=id=>document.getElementById(id);
const lnText=(id,t)=>{const x=lnEl(id);if(x)x.textContent=t??""};
const lnHTML=(id,t)=>{const x=lnEl(id);if(x)x.innerHTML=t??""};
const lnShow=(id,yes)=>{const x=lnEl(id);if(x){x.hidden=!yes;x.classList.toggle("hidden",!yes)}};
function lanNativeMount(game){
 const m=lnEl("lanNativeMount");if(m.dataset.game===game)return;
 if(typeof mobilePlayInstallations!=="undefined")mobilePlayInstallations.get(m.querySelector(".gamegrid"))?.dispose();
 m.dataset.game=game; m.innerHTML=LAN_LAYOUTS[game];m.querySelector(".gamegrid").classList.add("lan-native-grid");
 const table=m.querySelector(".table");table.classList.add("lan-native-table");
 const sidebar=m.querySelector(".side"),head=lnEl("lanGame").querySelector(".gamehead");
 let info=lnEl("lanMobileInfo");if(!info){info=document.createElement("button");info.id="lanMobileInfo";info.className="ghost mobile-info-button";info.textContent="情報";info.setAttribute("aria-label","ランキング・スキル・記録を表示");info.setAttribute("aria-expanded","false");head.append(info)}
 const close=document.createElement("button");close.className="ghost mobile-info-close";close.textContent="閉じる";sidebar.prepend(close);info.onclick=()=>{m.querySelector(".gamegrid").classList.add("mobile-info-open");info.setAttribute("aria-expanded","true")};close.onclick=()=>{m.querySelector(".gamegrid").classList.remove("mobile-info-open");info.setAttribute("aria-expanded","false")};
 // 本編のルール演出用アンカーを優先。ないゲームも卓の一領域にだけ収まるようにする。
 const anchor=table.querySelector(".effect-anchor")||document.createElement("div");
 if(!anchor.parentElement){anchor.className="effect-anchor lan-rule-anchor";table.insertBefore(anchor,table.firstChild)}
 const existing=anchor.querySelector(".rule-flash");if(existing)existing.remove();
 anchor.insertAdjacentHTML("beforeend",'<div id="lanNativeFlash" class="rule-flash hidden" role="status" aria-live="polite" hidden><div class="rule-flash-content"><span id="lanNativeFlashActor" class="rule-flash-actor"></span><strong id="lanNativeFlashTitle"></strong><div id="lanNativeFlashCards" class="poker-role-cards"></div><span id="lanNativeFlashDetail" class="rule-flash-detail"></span></div><button id="lanNativeFlashSkip" class="rule-flash-skip" type="button">閉じる</button></div>');
 lnEl("lanNativeFlashSkip").onclick=lanCloseFlash;
 if(typeof installMobilePlayViewport==="function")installMobilePlayViewport(m.querySelector(".gamegrid"),game);
}
function lnCard(v,c,interactive=false,chosen=false){
 if(!c)return v.game==="blackjack"?bjCard({},true):cardMini({},false);
 const legal=v.legalIds?.includes(c.id);
 switch(v.game){
  case "poker":return interactive?cardLarge(c,c.id,true,chosen):cardMini(c,true);
  case "df":return nativeDFCard(c,interactive,chosen);
  case "seven":return nativeSevenCard(c,interactive,chosen,legal,false);
  case "bridge":return nativeBridgeCard({...c,j:c.joker},interactive,chosen);
  case "snack":return nativeSnackCard(c,interactive,!!legal,chosen);
  case "sweets":return ctCardHTML(c,interactive,chosen,!!legal,false);
  case "blackjack":return bjCard(c);
 }
}
const lnOwnTurn=v=>connected&&!v.result&&v.turn===v.seat;
const lnTurn=(v,text)=>v.turn==null?escLan(text||"カード公開・精算"):turnPortrait(v.players[v.turn].name,text||"の番",v.game,v.round,v.skills);
function lnSeats(v){
 const others=["df","seven"].includes(v.game)?v.players.filter(p=>p.i!==v.seat):v.players;
 if(v.game==="poker")return v.players.filter(p=>p.i!==v.seat).map(p=>'<div class="opponent '+(!p.active||p.folded?"out":"")+'"><div class="personrow">'+gameAvatar(p.name)+'<span>'+escLan(p.name)+'</span></div><div class="balance">'+p.points+'点</div><div class="mini-hand'+(v.phase==="showdown"||v.players.some(q=>q.publicHand)?" hidden":"")+'">'+Array.from({length:p.count},()=>cardMini({},false)).join("")+'</div><div class="cpu-role">'+(!p.active?"おやつなし":p.folded?"フォールド":p.i===v.turn?"手番":"")+'</div></div>').join("");
 if(v.game==="sweets")return others.map(p=>'<div class="ct-seat '+(p.i===v.turn?"active ":"")+(p.count===1?"one":"")+'"><img src="'+gamePortraitPath(p.name,p)+'" alt=""><b>'+escLan(p.name)+'</b><strong>'+p.count+'<small>枚</small></strong><small>'+(p.count===1?"あと1枚！":p.i===v.turn?"手番":(p.human??p.i<2)?"プレイヤー":"CPU")+'</small></div>').join("");
 return others.map(p=>'<div class="df-seat'+(v.turn===p.i&&!v.result?" active":"")+(p.passed?" passed":"")+'"><div class="personrow">'+gameAvatar(p.name)+escLan(p.name)+'</div><div class="seattitle">'+escLan(v.game==="bridge"?p.meldCount+"組公開":v.game==="snack"?(p.chosen?"選択済み":"選択中"):p.rankName|| (p.rank?p.rank+"位":p.i===v.turn?"手番":"待機"))+'</div><div class="df-seat-count">'+p.count+'<small>枚</small></div>'+(v.game==="seven"?'<div class="s7-status">パス残り '+Math.max(0,p.passes)+'回</div>':v.game==="df"?'<div class="df-back-row">'+Array.from({length:Math.min(9,p.count)},()=>'<span class="deer-back-wrap"><img class="df-back" src="assets/cards/back.webp" alt=""></span>').join("")+'</div>':"")+'</div>').join("")
}
function lnResult(v,ps){
 const order=ps.slice().sort((a,b)=>v.game==="bridge"?(Number(v.winners.includes(b.i))-Number(v.winners.includes(a.i))||a.count-b.count):b.points-a.points||a.i-b.i);
 let names=v.finished?(v.game==="bridge"?v.winners.map(i=>v.players[i]?.name):order.filter(p=>p.points===order[0].points).map(p=>p.name)):v.winners.map(i=>v.players[i]?.name);
 if(v.game==="blackjack"&&!v.finished){const best=Math.max(...ps.map(p=>p.delta??0));names=ps.filter(p=>p.active&&(p.delta??0)===best).map(p=>p.name)}
 const msg=v.finished?"総合優勝！":"第"+v.round+"局 勝利！";
 return (names.filter(Boolean).length?victoryPortraits(names.filter(Boolean),msg):'<div class="victory-portraits"><strong>局終了 · 勝者なし</strong></div>')+(["bridge","blackjack"].includes(v.game)?"":compactRoundRanking(ps))
}
function lnPoker(v,ps,me){
 const reveal=["revealed","award","result","finish"].includes(v.phase),stage=reveal||v.phase==="showdown",award=["award","result","finish"].includes(v.phase),pot=v.phase==="bet"?(v.stake||1)*v.players.filter(p=>p.active).length:award?v.lastPot??v.pot:v.pot;
 lnText("potCaption",v.finished?"総合優勝者のおやつ":award?"分配されたおやつ":v.phase==="bet"?"予定の場のおやつ":"場のおやつ");lnText("potLabel",(v.finished?Math.max(...ps.map(p=>p.points)):pot??0)+"点");lnHTML("pokerSnacks",'<span class="snack-tokens" aria-hidden="true">'+Array.from({length:Math.min(6,Math.max(0,pot||0))},()=>"🍪").join("")+'</span>');
 lnHTML("statusText",v.result?escLan(v.winningRole?v.winningRole+" · ラウンド終了":"ラウンド終了"):lnTurn(v,v.phase==="bet"?"賭け点を選択":v.phase==="draw"?"カードを交換":"カード公開・精算"));
 lnEl("gameTable").classList.toggle("is-showdown",stage);lnEl("gameTable").classList.toggle("award-celebration",v.phase==="award"&&v.winners.length>0);lnEl("gameTable").classList.toggle("revolution-mode",v.rankReverse||v.roleReverse);
 lnShow("pokerRuleStatus",v.rankReverse||v.roleReverse);lnHTML("pokerRuleStatus",v.rankReverse||v.roleReverse?'<strong>⇄ '+(v.rankReverse?"数字反転":"")+(v.roleReverse?" 役順反転":"")+'</strong>':"");
 lnShow("showdownPanel",stage);
 if(stage){const steps=["交換完了","カード公開","勝者発表",...(v.skills?["能力発動"]:[])],current=v.phase==="showdown"?0:v.phase==="revealed"?1:v.phase==="award"?2:steps.length-1;
  const p=lnEl("showdownPanel");p.className="showdown-panel phase-"+v.phase;
  p.innerHTML='<div class="showdown-steps">'+steps.map((t,i)=>'<span class="'+(i===current?"step-current":i<current?"step-done":"")+'">'+t+'</span>').join("")+'</div><div class="showdown-heading">'+(reveal?"カードを公開しました":"全員の手札を卓へ")+'</div><div class="showdown-grid">'+ps.map(q=>'<div class="showdown-seat '+(award&&v.winners.includes(q.i)?"seat-winner":"")+(!q.active||q.folded?" seat-out":"")+'"><div class="seat-head">'+gameAvatar(q.name)+'<strong>'+escLan(q.name)+'</strong>'+(award&&v.winners.includes(q.i)?'<span class="seat-badge">局勝利</span>':"")+'<span class="seat-points">'+q.points+'点</span></div><div class="seat-cards">'+(q.publicHand||Array.from({length:q.count},()=>null)).map(c=>lnCard(v,c)).join("")+'</div><div class="seat-role">'+escLan(q.folded?"フォールド":q.active?q.publicHand?q.handLabel:"公開待ち":"参加なし")+'</div></div>').join("")+'</div>'
 }
 // 本編と同じクラスを毎回設定し、元画像サイズのまま手札へはみ出すことを防止。
 lnText("playerName",me.name);lnEl("playerAvatar").classList.add("avatar","portrait-avatar");lnHTML("playerAvatar",'<img src="'+gamePortraitPath(me.name,me)+'" alt="" draggable="false">');lnText("playerBalance","おやつ "+me.points+"点");lnShow("hand",!stage);lnShow("helper",!stage);lnText("helper",me.handLabel||"");
 lnShow("pokerVictory",award&&!v.finished&&v.winners.length>0);lnHTML("pokerVictory",award&&v.winners.length?victoryPortraits(v.winners.map(i=>ps[i].name),"第"+v.round+"局 勝利！"):"");
 lnShow("pokerRoundRanking",v.result);if(v.result)lnHTML("pokerRoundRanking",v.finished?lnResult(v,ps):compactRoundRanking(ps));
}
function lnBJHands(v,p){return (p.hands||[]).map((h,i)=>{
 const state=h.status==="hidden"?"":h.status==="bust"?"bust":h.natural?"natural":h.total===21?"twentyone":["surrender","failed"].includes(h.status)?h.status:"",active=v.turn===p.i&&p.handIndex===i&&!v.result,split=p.hands.length>1;
 return '<div class="bj-hand-group'+(active?' bj-active-hand':'')+(state?' bj-hand-'+state:'')+'">'+(split?'<div class="bj-hand-label">ハンド '+(i+1)+(active?' · 操作中':'')+'</div>':'')+bjHandBadge(state)+'<div class="bj-cards">'+(h.cards.length?h.cards.map(c=>lnCard(v,c)).join(""):'<span class="small">配牌前</span>')+'</div><div class="bj-seat-foot">'+(h.total==null?"伏せ札":h.total+"点")+(h.bet?' · 賭け '+h.bet+'点':'')+(h.bonus?' · 比較点+'+h.bonus:'')+(h.multiplier>1?' · 収支×'+h.multiplier:'')+(h.interference?' · '+escLan(h.interference):'')+(h.outcome?' · '+escLan(h.outcome):'')+(v.result&&h.delta!=null?' · '+(h.delta>0?'+':'')+h.delta+'点':'')+'</div></div>'
 }).join("")}
function lnBJSeat(v,p){const bust=p.hands?.every(h=>h.status==="bust"),natural=p.hands?.some(h=>h.natural);return '<div class="bj-seat'+(p.role==="dealer"?' bj-dealer':'')+(v.turn===p.i?' bj-current':'')+(bust?' bj-seat-bust':natural?' bj-seat-natural':'')+'"><div class="bj-seat-header">'+gameAvatar(p.name)+'<strong>'+escLan(p.name)+'</strong><span class="bj-tag">'+(p.role==="dealer"?"ディーラー":p.i===v.seat?"あなた":"プレイヤー")+'</span><span>'+p.points+'点</span></div><div class="bj-hand-groups">'+lnBJHands(v,p)+'</div></div>'}
function lnBoard(v,ps,me){
 if(v.game==="poker"){lnPoker(v,ps,me);return}
 if(v.game==="df"){
  const table=lnEl("dfTable");table.classList.toggle("revolution-mode",v.revolution);table.classList.toggle("back-mode",v.back);lnEl("dfRuleState").className="rule-state "+(v.revolution?"state-revolution":v.back?"state-back":"state-normal");
  lnHTML("dfRuleState",'<strong>'+(v.revolution?"革命中":v.back?"11バック中":"通常ルール")+'</strong><span>'+(v.reverse?"逆順：2 → A → K → … → 3":"通常：3 → 4 → … → K → A → 2")+'</span>'+(v.rankLock?'<b class="rule-lock-pill">'+escLan(v.rankLock)+' 縛り中</b>':""));
  lnHTML("turnText",v.result?"第"+v.round+"局の結果":lnTurn(v,v.notice||"の番"));lnHTML("dfFieldCards",v.result?lnResult(v,ps):v.field.length?v.field.map(c=>lnCard(v,c)).join(""):'<div class="field-empty">'+(v.phase==="exchange"?"階級交換":"場にカードがありません")+'</div>');lnText("fieldNote",v.result?"上がり順に階級が決まりました。":v.fieldActor!=null?ps[v.fieldActor].name+" が出した "+v.field.length+"枚"+(v.fieldKind==="run"?"（階段）":""):v.notice||"");
 }else if(v.game==="seven"){
  lnHTML("s7Turn",v.result?"局終了":lnTurn(v));lnText("s7Placed",v.board.length+" / 52枚");lnHTML("s7RuleState",'<strong>'+(v.direction===-1?"↶ 逆回り":"↻ 時計回り")+'</strong><span>A↔K '+(v.tunnel?"トンネル有効":"トンネル無効")+'</span>');lnEl("s7Table").classList.toggle("reverse-mode",v.direction===-1);
  const board=new Map(v.board.map(id=>[id,{s:id.slice(0,1),n:Number(id.slice(1)),joker:v.jokerSlots.includes(id)}]));lnHTML("s7Board",nativeSevenBoard(board,new Set(v.locks),v.tunnel,v.lastPlaced,null));lnShow("s7Result",v.result);if(v.result)lnHTML("s7Result",lnResult(v,ps));
 }else if(v.game==="bridge"){
  lnEl("brRule").closest?.(".table")?.classList.toggle("bridge-reversed",v.direction===-1);
  lnText("brStock",v.stock+"枚");lnHTML("brDiscard",v.field.length?v.field.map(c=>lnCard(v,c)).join(""):'<span class="df-nocard">なし</span>');lnHTML("brTurn",v.result?"対戦結果":lnTurn(v,v.phase==="draw"?"山札を引く":"公開・捨て札"));lnHTML("brMelds",ps.flatMap(p=>(p.melds||[]).map((m,i)=>'<div class="br-meld"><div class="personrow">'+gameAvatar(p.name)+escLan(p.name)+'<small>組 '+(i+1)+'</small></div><div class="df-hand">'+m.map(c=>lnCard(v,c)).join("")+'</div></div>')).join("")||'<div class="df-nocard">まだ組は公開されていません</div>');lnHTML("brRule","<strong>"+(v.direction===-1?"↶ 逆回り":"↻ 時計回り")+"</strong>");lnShow("brResult",v.result);if(v.result)lnHTML("brResult",lnResult(v,ps));
 }else if(v.game==="snack"){
  lnHTML("snTarget",v.field.length?lnCard(v,v.field[0]):"");lnText("snPot",(v.pot||0)+"点");lnText("snCarry",v.carryIn?"基本 "+v.basePot+"点 ＋ 持ち越し "+v.carryIn+"点":"");lnEl("snPot").classList.toggle("sn-pot-high",v.pot>=5);
  for(const id of ["snShown","snWinner","snRanking"])lnShow(id,v.result);
  if(v.result){lnEl("snShown").style.gridTemplateColumns="repeat("+ps.length+",minmax(0,1fr))";lnHTML("snShown",(v.snackChoices||[]).map(x=>'<div class="sn-reveal'+(x.collision&&!x.rescued?" collide":"")+(v.winners.includes(x.i)?" winner":"")+'">'+turnPortrait(ps[x.i].name,"")+lnCard(v,x.card)+'<small>'+escLan(x.collision&&!x.rescued?"取り合い":x.eligible===false?"条件未達":"距離 "+x.distance)+'</small></div>').join(""));lnHTML("snWinner",lnResult(v,ps));lnHTML("snRanking","")}
 }else if(v.game==="sweets"){
  lnEl("ctTable").classList.toggle("ct-reversed",v.direction===-1);lnHTML("ctState",'<span class="field-badge">'+(v.direction===-1?"逆回り ↺":"時計回り ↻")+'</span>'+(v.debt?'<span class="field-badge on">累積 +'+v.debt+'枚</span>':""));lnText("ctDeckCount",v.stock+"枚");lnHTML("ctTop",v.field.length?lnCard(v,v.field[0]):"");lnHTML("ctTurn",v.result?"局終了":lnTurn(v));lnText("ctColor",CT_COLORS[v.color]?.mark+" "+CT_COLORS[v.color]?.name);lnEl("ctColor").className=v.color||"";lnHTML("ctResult",v.result?'<div class="ct-final">'+lnResult(v,ps)+'</div>':"")
 }else if(v.game==="blackjack"){
  lnText("bjPhase",v.result?"局終了 · 精算":(v.turn==null?"配牌中":ps[v.turn].name+" の手番 · "+({bet:"賭け点選択",insurance:"保険の選択",player:"ヒット・ステイ",dealer:"ディーラーの判断"}[v.phase]||"")));
  const d=ps.find(p=>p.role==="dealer");lnHTML("bjDealer",d?lnBJSeat(v,d):"");lnHTML("bjPlayers",ps.filter(p=>p!==d).map(p=>lnBJSeat(v,p)).join(""));lnShow("bjResult",v.result);if(v.result)lnHTML("bjResult",lnResult(v,ps)+bjSettlementHTML(ps.map(p=>({...p,outcome:p.result})),d?.hands?.[0]?.total))
 }
}
function lanNativeRender(v){
 lanNativeMount(v.game);const ids=LAN_NATIVE_IDS[v.game],me=v.players[v.seat],ps=v.players.map(p=>({...p,uses:p.uses==="∞"?Infinity:p.uses,suits:new Set(p.suits||[])}));
 setGamePortraitPlayers(ps,v.round);
 if(ids.skill)renderTableSkillStates(lnEl(ids.skill),ps,v.game,v.round,v.skills);if(ids.bond)renderBondTable(lnEl(ids.bond),ps,v.game,v.skills&&v.bonds);
 if(ids.seats){const el=lnEl(ids.seats);el.innerHTML=lnSeats(v);if(["df","seven"].includes(v.game))el.style.gridTemplateColumns="repeat("+Math.max(1,ps.length-1)+",minmax(0,1fr))"}
 lnBoard(v,ps,me);
 if(v.game!=="poker")lnHTML(ids.me,turnPortrait(me.name,"の手札",v.game,v.round,v.skills)+' <b>'+me.count+'枚'+(v.game==="seven"?" · パス残り "+Math.max(0,me.passes)+"回":"")+'</b>');
 const hand=lnEl(ids.hand),showHand=!v.result&&(v.game!=="poker"||!v.players.some(p=>p.publicHand)&&v.phase!=="showdown");if(v.game==="blackjack")hand.innerHTML='<div class="bj-hand-groups">'+lnBJHands(v,me)+'</div>';else{const scroll=hand.scrollLeft;hand.innerHTML=showHand?v.hand.map(c=>lnCard(v,c,true,selected.includes(c.id))).join(""):"";hand.scrollLeft=scroll;hand.querySelectorAll("button").forEach(b=>{b.disabled=!lnOwnTurn(v)||b.disabled||(v.game==="poker"&&v.phase==="bet");b.onclick=()=>lanSelectCard(b.dataset.card??b.dataset.id)})}lnShow(ids.hand,v.game==="blackjack"||showHand);
 lnShow(ids.intel,!!v.intel);lnText(ids.intel,v.intel?"自分だけの情報 · "+v.intel:"");
 if(ids.scores)lnHTML(ids.scores,gameRanking(ps,p=>v.game==="blackjack"?(p.role==="dealer"?"ディーラー":"プレイヤー"):"残り "+p.count+"枚"));
 const skillMap=Object.fromEntries(ps.map(p=>[p.name,{...lanSkill(v.game,p.name,p.role),...p.skillMeta,name:p.skillName,desc:escLan(p.skillDesc)}]));
 lnHTML(ids.list,v.skills?(v.game==="poker"||v.game==="blackjack"?ps.map(p=>'<div class="skill-row">'+gameAvatar(p.name)+'<div><b>'+escLan(p.name)+' · '+escLan(v.game==="blackjack"?(p.role==="dealer"?"ディーラー":"プレイヤー"):p.skillName)+(v.game==="blackjack"?'':' <span class="skill-count">'+(p.skillMeta?.charges?(p.uses+"回"):"条件ごと")+'</span>')+'</b><span class="skill-desc">'+(v.game==="blackjack"?escLan(p.skillName)+" · 残り"+p.uses+"回<br>":"")+escLan(p.skillDesc)+'</span></div></div>').join(""):gameSkillList(ps,skillMap,true))+(v.bonds&&v.game!=="blackjack"&&v.game!=="sweets"?gameBondSummary(ps,v.game):""):'<div class="skill-off">クラシック：固有能力なし</div>');
 if(v.game==="sweets")lnHTML("ctBondList",v.skills&&v.bonds?gameBondSummary(ps,v.game):"");
 if(v.game==="poker")lnHTML("skillEvents",v.events.map(e=>'<div class="skill-event">'+escLan(e.name+" · "+e.title+"："+e.message)+'</div>').join(""));
 lnEl(ids.log).replaceChildren(...v.log.slice().reverse().map(t=>{const li=document.createElement("li");li.textContent=t;return li}));
 lanNativeActions(v)
}
let lanBetRound="",lanBetValue=1;
function lanNativeActions(v){
 if(!v)return;const ids=LAN_NATIVE_IDS[v.game],ctl=lnEl(ids.controls);if(!ctl)return;const my=lnOwnTurn(v)&&!pending,wait=v.result?(v.finished?"試合終了":"ホストが次の局へ進むのを待っています。"):!connected?"接続が終了しました。":pending?"通信中…":my?"札を選んで操作してください。":"相手の手番です。";
 ctl.replaceChildren();
 const button=(label,fn,cls="primary",disabled=false)=>{const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=label;b.disabled=disabled;b.onclick=fn;ctl.append(b);return b};
 if(v.result){if(role==="host"&&!v.finished)button("次の局へ",lanNextRound,"primary",!connected);else{const p=document.createElement("span");p.className="small";p.textContent=wait;ctl.append(p)}if(v.finished)button("部屋を終了",()=>location.reload(),"ghost");}
 else if(!my){const p=document.createElement("div");p.className="auto-progress";p.textContent=wait;ctl.append(p)}
 else{
  let actions=shownActions;
  // ポーカー・BJの賭け操作も、本編と同じ点数選択＋確定ボタンにする。
  if((v.game==="poker"||v.game==="blackjack")&&v.phase==="bet"){
   const key=v.matchId+":"+v.round+":"+v.turn;
   if(lanBetRound!==key){lanBetRound=key;lanBetValue=1}
   const bets=actions.filter(a=>/^\d+点を賭ける$/.test(a.label)),n=a=>parseInt(a.label,10);
   if(bets.length){if(!bets.some(a=>n(a)===lanBetValue))lanBetValue=n(bets[0]);
    const row=document.createElement("div");row.className="stake";row.setAttribute("aria-label","賭け点");ctl.append(row);
    for(const a of bets){const b=document.createElement("button");b.type="button";b.className=n(a)===lanBetValue?"active":"";b.textContent=n(a)+"点";b.onclick=()=>{lanBetValue=n(a);if(v.game==="poker"){const pot=lanBetValue*v.players.filter(p=>p.active).length;lnText("potLabel",pot+"点");lnHTML("pokerSnacks",'<span class="snack-tokens" aria-hidden="true">'+ "🍪".repeat(Math.min(6,pot))+'</span>')}lanNativeActions(v)};row.append(b)}
    button("おやつを賭ける",()=>doAction(bets.find(a=>n(a)===lanBetValue).key));actions=actions.filter(a=>!bets.includes(a))
   }
  }
  for(const a of actions){const fold=/^降りる/.test(a.label);const cls=fold?"ghost poker-fold-button":a.kind==="skill"?"ghost ability-button skill-action":a.kind==="normal"&&!/パス|ステイ|STAY|降り|しない|使わず/.test(a.label)?"primary":"ghost";button(a.label,()=>{if(!fold||typeof confirm!=="function"||confirm("この局を降りますか？ 参加料は返りません。"))doAction(a.key)},cls,!a.key)}
  if(v.skills)button("✦ 能力の選択肢を確認",()=>query(true),"ghost skill-action");
  if(selected.length)button("選択解除",()=>{selected=[];lanUpdateSelection();query()},"ghost")
  if(!shownActions.length){const d=document.createElement("span");d.className="small";d.textContent="札を選んでください。";ctl.append(d)}
 }
 if(ids.prompt&&!(v.game==="poker"&&my))lnText(ids.prompt,wait);
 if(v.game==="bridge"){const b=lnEl("brDraw"),a=shownActions.find(x=>x.label==="山札から引く");if(b){b.disabled=!(my&&a);b.onclick=()=>a&&doAction(a.key)}}
}
// 演出はネットワーク進行と独立した、必ず閉じる表示キュー。
// 既存の rule-flash / gameCutin を利用。操作不能になる永続的なオーバーレイは作らない。
let lanFxQueue=[],lanFxTimer=null,lanFxBusy=false,lanFxMatch="",lanFxSeen=new Set();
function lanCloseFlash(){const el=lnEl("lanNativeFlash");if(el){el.hidden=true;el.classList.add("hidden");el.classList.remove("flash-play")}const anchor=el?.parentElement;anchor?.classList.remove("lan-flash-visible")}
function lanCloseCutin(){const d=lnEl("lanCutinDialog");if(d?.open)d.close()}
function lanSkipEffects(){clearTimeout(lanFxTimer);lanFxTimer=null;lanFxQueue=[];lanFxBusy=false;lanCloseFlash();lanCloseCutin();if(typeof lanMaybePresentReward==="function")lanMaybePresentReward()}
function lanFinishEffect(){clearTimeout(lanFxTimer);lanFxTimer=null;lanCloseFlash();lanCloseCutin();lanFxBusy=false;lanPlayEffect();if(typeof lanMaybePresentReward==="function")lanMaybePresentReward()}
function lanPlayEffect(){
 if(lanFxBusy||!lanFxQueue.length)return;const e=lanFxQueue.shift();lanFxBusy=true;
 try{
  const rule=RULE_EFFECTS[e.kind],big=e.kind==="role",declaration=e.title==="あと1枚！";
  if(rule&&!declaration||big||!CHARACTERS[e.name]){
   const pane=lnEl("lanNativeFlash");if(!pane){lanFxBusy=false;return}
   pane.parentElement.classList.add("lan-flash-visible");
   lnText("lanNativeFlashActor",e.name||"特殊ルール");lnText("lanNativeFlashTitle",big?e.title:rule?.title||e.title||"特別な効果！");
   lnText("lanNativeFlashDetail",e.message||"");lnHTML("lanNativeFlashCards",e.cards?.map(c=>cardMini(c,true)).join("")||"");
   pane.className="rule-flash theme-"+(rule?.theme||"gold");pane.hidden=false;void pane.offsetWidth;pane.classList.add("flash-play");
   lnEl("lanNativeFlashSkip").onclick=lanFinishEffect;globalThis.GameAudio?.se("special");
  }else{
   const d=lnEl("lanCutinDialog"),els={portrait:lnEl("lanCutinImage"),character:lnEl("lanCutinCharacter"),title:lnEl("lanCutinTitle"),messages:lnEl("lanCutinMessage"),label:lnEl("lanCutinLabel"),count:lnEl("lanCutinCount"),next:lnEl("lanCutinNext")};
   gameCutin(d,els,e.name,e.title==="あと1枚！"?"ラス1宣言！":e.title||"固有能力",e.message||"",e.title==="あと1枚！"?"ラス1宣言":"固有スキル発動",1,lanFxQueue.length+1);
   els.next.onclick=lanFinishEffect;lnEl("lanCutinSkip").onclick=lanSkipEffects;d.oncancel=ev=>{ev.preventDefault();lanSkipEffects()};globalThis.GameAudio?.se("skill");
  }
 }catch(err){console.error("LAN effect:",err);lanCloseFlash();lanCloseCutin();lanFxBusy=false;return lanPlayEffect()}
 // Mandatory timeout is independent of animations, even reduced-motion and hidden tabs.
 lanFxTimer=setTimeout(lanFinishEffect,e.kind==="role"?1800:1400)
}
function lanQueueEffects(v){
 if(lanFxMatch!==v.matchId){lanSkipEffects();lanFxMatch=v.matchId;lanFxSeen.clear()}
 if(!v.cutins){lanSkipEffects();return}
 const roleEvents=v.phase==="revealed"?(v.pokerRoleFlash||[]).map((q,i)=>({eventId:"big-"+v.round+"-"+i,name:q.name,title:q.role+"！",message:"大役成立！",kind:"role",cards:v.players.find(p=>p.name===q.name)?.publicHand})):[];const events=[...roleEvents,...v.events].filter(e=>e.kind!=="role"||e.eventId?.startsWith("big-"));
 for(const e of events){const key=e.eventId||v.round+"-"+e.name+"-"+e.title+"-"+e.message;if(lanFxSeen.has(key))continue;lanFxSeen.add(key);lanFxQueue.push(e)}
 // 連続イベントで操作画面が長時間ふさがらないよう最新8件に制限する。履歴欄は残る。
 if(lanFxQueue.length>8)lanFxQueue=lanFxQueue.slice(-8);
 lanPlayEffect()
}
