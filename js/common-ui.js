"use strict";
// ポーカーと同じ視覚要素を他ゲームでも再利用する。実際のスキル定義から表示する。
// 7並べの通常・観戦・ローカル・通信で同じジョーカー代用札を表示。
function gameJokerSlot(label,last=false){
 return '<div class="s7-slot open joker-slot'+(last?' last':'')+'" aria-label="ジョーカー：'+label+' の代用" title="ジョーカー代用：'+label+'（実物札で置き換え可能）"><img src="assets/cards/joker.webp" alt="穷奇" draggable="false"><span class="s7-joker-label">'+label+'</span></div>'
}
function gameAvatar(name){const c=CHARACTERS[name];return '<span class="avatar portrait-avatar" style="--accent:'+c.color+'"><img src="'+gamePortraitPath(name)+'" alt=""></span>'}
function gameRanking(players,detail){
 const order=players.slice().sort((a,b)=>b.points-a.points||a.i-b.i);
 return order.map(p=>{const rank=order.findIndex(q=>q.points===p.points)+1;return '<div class="score-row"><span class="rank-badge rank-'+rank+'">'+rank+'位</span><span class="score-person">'+gameAvatar(p.name)+'<span>'+p.name+'<small class="rank-detail">'+detail(p)+(darkPlayer(p)?' · '+darkPlayerStatus(p):'')+'</small></span></span><b>'+p.points+'点</b></div>'}).join("")
}
function gameSkillList(players,skills,enabled){
 return enabled?players.map(p=>{const s=skills[p.name];return '<div class="skill-row">'+gameAvatar(p.name)+'<div><b>'+p.name+' · '+s.name+'<span class="skill-count">'+skillRemainingLabel(s,p)+'</span>'+(["active","reaction"].includes(s.when)&&p.uses?'<span class="skill-count">任意</span>':'')+skillProgress(p,s)+(darkPlayer(p)?'<span class="skill-count">'+darkPlayerStatus(p)+'</span>':'')+'</b><span class="skill-desc">'+s.desc+'</span></div></div>'}).join(""):'<div class="skill-off">クラシック：全員の固有スキルは無効です。</div>'
}
function gameSkillEvents(log,round){
 return log.filter(e=>e.skill&&e.round===round).slice(-5).reverse().map(e=>'<div class="skill-event">'+e.message+'</div>').join("")
}
function gameCutin(dialog,els,name,title,detail,label,index,total){
 const c=CHARACTERS[name];dialog.style.cssText="--accent:"+(title==="银角に交代"?"#93acc1":c.color);
 els.portrait.src=gamePortraitPath(name);const duo=BOND_PAIRS.find(b=>b.title===title&&b.names.includes(name)),zone=els.portrait.parentElement;if(zone){zone.classList.toggle("bond-duo",!!duo);zone.querySelector(".bond-second")?.remove();if(duo){const img=document.createElement("img");img.className="bond-second";img.alt=duo.names.find(n=>n!==name);img.src=gamePortraitPath(img.alt);zone.append(img)}}els.character.textContent=duo?duo.names.join(" × "):name;els.title.textContent=title;els.messages.textContent=detail;els.label.textContent=duo?"連携スキル発動":label;els.count.textContent=index+" / "+total;
 els.next.textContent=index===total?"閉じる":"次へ";
 dialog.classList.remove("cutin-play");void dialog.offsetWidth;dialog.classList.add("cutin-play");
 if(!dialog.open)dialog.showModal()
}
function closeGameCutin(dialog){if(dialog.open)dialog.close()}

// 条件を満たすまでの現在の進捗。非公開の相手手札情報は出さない。
function skillProgress(p,s){
 let detail="";
 if(["盘湖","流星"].includes(p.name)&&(s.effect==="clear"||s.effect==="lockall"||s.minSuits))detail="マーク "+p.suits.size+"/"+(s.minSuits||4);
 if(p.name==="狻猊"&&["clear","splitAny"].includes(s.effect))detail="パス "+Math.min(p.passes,2)+"/2";
 if(p.name==="永夜"&&["pressure","restrictBlock"].includes(s.effect))detail="色 "+(p.suits.has("♥")||p.suits.has("♦")?"赤 ":"")+(p.suits.has("♠")||p.suits.has("♣")?"黒":"");
 return detail&&p.uses?'<span class="skill-count progress-count">'+detail+'</span>':""
}
// 固有スキルとは別の短いルール演出。ルールイベントのみ、カード卓の上で表示。
const RULE_EFFECTS={
 "rule-bj-shield":{title:"防御成功！",theme:"green",major:true},
 "rule-bj-forced":{title:"強制HIT！",theme:"revolution",major:true},
 "rule-bj-revive":{title:"復活！",theme:"green",major:true},
 "rule-bj-broken":{title:"BLACK JACK 崩壊！",theme:"violet",major:true},
 "rule-bj-pact":{title:"契約成立！",theme:"gold",major:true},
 "rule-bj-pact-fail":{title:"契約失敗…",theme:"revolution",major:true},
 "rule-bj-natural":{title:"BLACK JACK！",theme:"gold",major:true},
 "rule-bj-bust":{title:"BUST！",theme:"revolution",major:true},
 "rule-bj-double":{title:"DOUBLE DOWN！",theme:"gold"},
 "rule-bj-split":{title:"SPLIT！",theme:"violet"},
 "rule-bj-surrender":{title:"SURRENDER",theme:"back"},
 "rule-bj-win":{title:"勝利！",theme:"gold",major:true},
 "rule-bj-loss":{title:"敗北…",theme:"revolution",major:true},
 "rule-bj-draw":{title:"引き分け",theme:"back",major:true},
 "rule-bj-result":{title:"局終了！",theme:"green",major:true},
 "rule-bj-champion":{title:"総合優勝！",theme:"gold",major:true},
 "rule-run":{title:"階段出し！",theme:"green"},
 "rule-four":{title:"4切り！",theme:"back",major:true},
 "rule-change":{title:"ルール変更！",theme:"violet",major:true},
 "rule-revolution":{title:"革命！",theme:"revolution",major:true},
 "rule-revolution-back":{title:"革命返し！",theme:"revolution",major:true},
 "rule-eleven":{title:"11バック！",theme:"back",major:true},
 "rule-eleven-back":{title:"11バック解除",theme:"back",major:true},
 "rule-eight":{title:"8切り！",theme:"gold",major:true},
 "rule-stop8":{title:"4止め！",theme:"back",major:true},
 "rule-skip5":{title:"5スキップ！",theme:"green",major:true},
 "rule-sandstorm":{title:"砂嵐！",theme:"revolution",major:true},
 "rule-bomb":{title:"Qボンバー！",theme:"violet",major:true},
 "rule-seven":{title:"7渡し",theme:"green"},
 "rule-ten":{title:"10捨て",theme:"gold"},
 "rule-counter":{title:"切り札返し！",theme:"back",major:true},
 "rule-demand":{title:"数字指定！",theme:"violet",major:true},
 "rule-lock":{title:"封鎖発動！",theme:"violet",major:true},
 "rule-combo":{title:"双尾の大逆転！",theme:"gold",major:true},
 "rule-exchange":{title:"階級交換完了",theme:"green"},
 "rule-finish":{title:"上がり！",theme:"gold"},
 "rule-tunnel":{title:"A↔K トンネル！",theme:"gold"},
 "rule-bridge":{title:"飛び越し配置！",theme:"violet"},
 "rule-pressure":{title:"パス減少！",theme:"revolution"},
 "rule-revive":{title:"復活！",theme:"gold",major:true},
 "rule-reverse":{title:"逆回り！",theme:"back",major:true},
 "rule-reverse-back":{title:"通常回りへ",theme:"green",major:true}
};
function isRuleEvent(e){return !!RULE_EFFECTS[e.kind]}
function hideRuleFlash(get,pre){const el=get(pre+"Flash");el.classList.add("hidden");el.classList.remove("flash-play")}
function showRuleFlash(get,pre,event,player){
 const info=RULE_EFFECTS[event.kind],el=get(pre+"Flash");
 el.className="rule-flash theme-"+info.theme;
 get(pre+"FlashActor").textContent=player?.name||"特殊ルール";
 get(pre+"FlashTitle").textContent=event.kind==="rule-lock"&&pre==="df"?"マーク縛り！":info.title;
 get(pre+"FlashDetail").textContent=event.message;
 el.classList.remove("hidden");el.classList.remove("flash-play");void el.offsetWidth;el.classList.add("flash-play");
 return info.major?1500:900
}
function gameBondMode(game,id){if(EXTRA_BOND_IDS.has(id))return extraBondMode(game,id);return id==="knight"||game==="bridge"&&id==="judge"||game==="df"&&id==="friends"?"permanent":game==="poker"||game==="snack"&&id!=="dragons"||["df","seven"].includes(game)&&["reunion","judge","harvest","hospitality","family","underworld"].includes(id)?"shared":"individual"}
function gameBondRows(players,game){
 return BOND_PAIRS.flatMap(b=>{const ps=players.filter(p=>hasBond(p,b.id));if(ps.length!==2)return [];
  const mode=gameBondMode(game,b.id),left=mode==="shared"?ps[0].bonds[b.id].shared:ps.reduce((n,p)=>n+bondLeft(p,b.id),0),used=mode==="shared"?ps[0].bonds[b.id].initialShared-left:ps.reduce((n,p)=>n+(p.bonds[b.id].activations||0),0);
  const status=mode==="permanent"?(b.id==="knight"?"開始時効果適用済・黒化短縮中":"開始時の追加回数 適用済"):left?(used?"発動済・":"条件待ち・")+(mode==="individual"?"合計残り":"残り")+left+"回":"発動済・使用済";
  const detail=mode==="individual"?ps.map(p=>p.name+" 残り"+bondLeft(p,b.id)+"回").join(" ／ "):status;
  return [{pair:b,ps,mode,left,used,status,detail}]
 })
}
function gameBondSummary(players,game){
 const rows=gameBondRows(players,game);
 return '<div class="bond-section"><h3>成立中の連携（'+rows.length+'組）</h3>'+(rows.length?rows.map(({pair,ps,status,detail,mode})=>'<div class="bond-summary"><div class="bond-pair-icons">'+ps.map(p=>gameAvatar(p.name)).join("")+'<b>'+pair.title+'</b></div><small>'+ps.map(p=>p.name).join(" × ")+'</small><p>'+BOND_RULES[game][pair.id]+'</p><small>'+status+(mode==="individual"?" · "+detail:"")+'</small></div>').join(""):'<small>連携ペアなし、または連携設定がOFFです。</small>')+'</div>'
}
function renderBondTable(el,players,game,enabled=true){if(!el)return;const rows=gameBondRows(players,game);el.innerHTML=enabled?(rows.length?rows.map(({pair,ps,status,used,mode})=>'<span class="bond-table-chip'+(used||mode==="permanent"?' triggered':'')+'" title="'+BOND_RULES[game][pair.id]+'">'+ps.map(p=>'<img src="'+gamePortraitPath(p.name,p)+'" alt="'+p.name+'">').join("")+'<span><b>'+pair.title+'</b><small>'+status+'</small></span></span>').join(""):'<span class="bond-table-empty">連携成立なし</span>'):'<span class="bond-table-empty">連携無効</span>'}

// 本編UI・LAN投影プレイヤー共通の札描画。表示のための引数だけを受け取る。
function nativeDFCard(card,interactive=false,selected=false){
 const isJ=card.r===15,r=DF_LABEL[card.r]||card.r,face={11:"j",12:"q",13:"k",15:"joker"}[card.r],cls="df-card"+(selected&&interactive?" selected":"")+("♥♦".includes(card.s)?" red":"")+(isJ?" joker":"");
 const body=face?'<img src="'+cardArtPath(face)+'" alt="" draggable="false">':'<span class="middle"><b>'+r+'</b>'+card.s+'</span>';
 const corner=isJ?"★<br>JOKER":r+"<br>"+card.s;
 return '<'+(interactive?'button type="button"':'div')+' class="'+cls+'"'+(interactive?' data-card="'+card.id+'" aria-pressed="'+selected+'"':'')+' aria-label="'+dfLabel(card)+'"><span class="corner">'+corner+'</span>'+body+'<span class="corner lower">'+corner+'</span></'+(interactive?'button':'div')+'>'
}
function nativeSevenCard(c,interactive=false,selected=false,legal=false,special=false){
 const face=c.joker?"joker":{11:"j",12:"q",13:"k"}[c.n],r=c.joker?"★":S7_RANK[c.n]||c.n;
 const cl="df-card s7-card"+("♥♦".includes(c.s)?" red":"")+(c.joker?" joker":"")+(interactive?(legal?" legal":" unavailable"):"")+(selected?" selected":"")+(special?" skill-legal":"");
 const body=face?'<img src="'+cardArtPath(face)+'" alt="" draggable="false">':'<span class="middle"><b>'+r+'</b>'+c.s+'</span>';
 return '<'+(interactive?'button type="button" data-card="'+c.id+'" aria-pressed="'+selected+'"':'div')+' class="'+cl+'" aria-label="'+s7Label(c)+'"><span class="corner">'+r+'<br>'+c.s+'</span>'+body+'<span class="corner lower">'+r+'<br>'+c.s+'</span></'+(interactive?'button':'div')+'>'
}
function nativeSevenBoard(board,locks,tunnel,last,selected){
 const axis='<span></span>'+Array.from({length:13},(_,i)=>'<span class="s7-axis'+(tunnel&&(i===0||i===12)?" tunnel-edge":"")+'">'+(S7_RANK[i+1]||i+1)+'</span>').join("");
 return axis+S7_SUITS.map(s=>'<span class="s7-suit'+("♥♦".includes(s)?' red':'')+(locks.has(s)?' locked':'')+'">'+s+(locks.has(s)?' 🔒':'')+'</span>'+Array.from({length:13},(_,i)=>{
  const n=i+1,id=s7Id(s,n),c=board.get(id),face={11:"j",12:"q",13:"k"}[n],r=S7_RANK[n]||n;
  if(c?.joker)return gameJokerSlot(r+s,last===id);
  if(!c)return '<div class="s7-slot empty'+(selected===id?' selected-target':'')+'" aria-label="'+r+s+' 未配置">'+r+'</div>';
  return '<div class="s7-slot open'+("♥♦".includes(s)?' red':'')+(n===7?' seven':'')+(last===id?' last':'')+(face?' face':'')+'" aria-label="'+s7Label(c)+' 配置済み"><span class="s7-num">'+r+'</span>'+(face?'<img src="'+cardArtPath(face)+'" alt="">':'')+'<span class="s7-mark">'+s+'</span></div>'
 }).join("")).join("")
}
function nativeBridgeCard(c,inter=false,selected=false){const r=c.j?"★":BR_LABEL[c.n]||c.n,cls="df-card"+("♥♦".includes(c.s)?" red":"")+(c.j?" joker":"")+(inter&&selected?" selected":""),face=c.j?"joker":{11:"j",12:"q",13:"k"}[c.n];return '<'+(inter?'button data-id="'+c.id+'"':'div')+' class="'+cls+'"><span class="corner">'+r+'<br>'+c.s+'</span>'+(face?'<img src="'+cardArtPath(face)+'" alt="">':'<span class="middle"><b>'+r+'</b>'+c.s+'</span>')+'</'+(inter?'button':'div')+'>'}
function nativeSnackCard(c,inter=false,legal=true,selected=false){const r=SN_RANK[c.n]||c.n,cls="df-card"+("♥♦".includes(c.s)?" red":"")+(inter&&selected?" selected":"")+(inter&&!legal?" unavailable":""),face={11:"j",12:"q",13:"k"}[c.n];return '<'+(inter?'button type="button" data-id="'+c.id+'" aria-pressed="'+selected+'" '+(!legal?'disabled':''):'div')+' class="'+cls+'"><span class="corner">'+r+'<br>'+c.s+'</span>'+(face?'<img src="'+cardArtPath(face)+'" alt="">':'<span class="middle"><b>'+r+'</b>'+c.s+'</span>')+'</'+(inter?'button':'div')+'>'}

function bjCard(c,hide=false){if(hide)return '<span class="bj-card bj-back" aria-label="伏せ札">✦</span>';const f={11:"j",12:"q",13:"k"}[c.r],art=f?'<img src="'+cardArtPath(f)+'" alt="" data-card-face="'+f+'">':'<span>'+ (BJ_RANK[c.r]||c.r)+'</span><span>'+c.s+'</span>';return '<span class="bj-card'+("♥♦".includes(c.s)?" red":"")+'" data-bj-card-id="'+c.id+'" aria-label="'+bjLabel(c)+'"><small class="bj-corner">'+(BJ_RANK[c.r]||c.r)+c.s+'</small>'+art+'</span>'}
// 伏せ札の公開前には役・点数・色から非公開情報が漏れないようにする。

function bjHandBadge(status){
 const badge={bust:["×","BUST","バースト"],natural:["✦","BLACK JACK","ブラックジャック"],twentyone:["✓","21","通常の21"],surrender:["–","SURRENDER","サレンダー"],failed:["×","契約失敗","契約失敗"]}[status];
 return badge?'<div class="bj-state-banner bj-state-'+status+'" aria-label="'+badge[2]+'"><span aria-hidden="true">'+badge[0]+'</span> <strong>'+badge[1]+'</strong></div>':""
}


// BJの本編・通信対戦で同じ精算カードを表示。合計収支と各ハンド・保険を区別する。
function bjSettlementHTML(players,dealerTotal){
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const signed=n=>(n>0?"+":"")+(n??0)+"点";
 const dealer=players.find(p=>p.role==="dealer");
 return '<div class="bj-result-summary">局の収支 · ディーラー '+esc(dealer?.name)+' '+esc(dealerTotal??"―")+'点</div><div class="bj-settlement-grid">'+players.map(p=>{
  const delta=p.delta??0,active=p.active!==false;
  const detail=p.role==="dealer"||!active?"":(p.hands||[]).map((h,i)=>'<div class="bj-settlement-hand">'+(p.hands.length>1?'ハンド'+(i+1)+'　':'')+esc(h.total)+'点 · '+esc(h.outcome)+' · '+signed(h.delta)+'</div>').join("")+(p.insurance?'<div class="bj-settlement-hand">保険 '+signed(p.insuranceDelta)+'</div>':"");
  return '<article class="bj-settlement-cell'+(delta>0?' bj-gain':delta<0?' bj-loss':'')+'"><div class="bj-settlement-head">'+gameAvatar(p.name)+'<strong>'+esc(p.name)+'</strong><b class="bj-delta '+(delta>0?'bj-positive':delta<0?'bj-negative':'')+'">'+(active?signed(delta):'―')+'</b></div><div class="bj-settlement-outcome"><span>'+esc(!active?"休み":p.role==="dealer"?"ディーラー · 精算":p.outcome)+'</span><span>計 '+esc(p.points)+'点</span></div>'+detail+'</article>'
 }).join("")+'</div>'
}
