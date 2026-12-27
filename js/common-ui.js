"use strict";
// ポーカーと同じ視覚要素を他ゲームでも再利用する。実際のスキル定義から表示する。
function gameAvatar(name){const c=CHARACTERS[name];return '<span class="avatar portrait-avatar" style="--accent:'+c.color+'"><img src="assets/icons/'+c.icon+'.webp" alt=""></span>'}
function gameRanking(players,detail){
 const order=players.slice().sort((a,b)=>b.points-a.points||a.i-b.i);
 return order.map(p=>{const rank=order.findIndex(q=>q.points===p.points)+1;return '<div class="score-row"><span class="rank-badge rank-'+rank+'">'+rank+'位</span><span class="score-person">'+gameAvatar(p.name)+'<span>'+p.name+'<small class="rank-detail">'+detail(p)+'</small></span></span><b>'+p.points+'点</b></div>'}).join("")
}
function gameSkillList(players,skills,enabled){
 return enabled?players.map(p=>{const s=skills[p.name];return '<div class="skill-row">'+gameAvatar(p.name)+'<div><b>'+p.name+' · '+s.name+'<span class="skill-count">'+(p.uses?skillRemainingLabel(s,p):s.scope==="match"?"試合中使用済":"使用済")+'</span>'+(s.when==="active"&&p.uses?'<span class="skill-count">任意</span>':'')+skillProgress(p,s)+'</b><span class="skill-desc">'+s.desc+'</span></div></div>'}).join(""):'<div class="skill-off">クラシック：全員の固有スキルは無効です。</div>'
}
function gameSkillEvents(log,round){
 return log.filter(e=>e.skill&&e.round===round).slice(-5).reverse().map(e=>'<div class="skill-event">'+e.message+'</div>').join("")
}
function gameCutin(dialog,els,name,title,detail,label,index,total){
 const c=CHARACTERS[name];dialog.style.cssText="--accent:"+c.color;
 els.portrait.src="assets/icons/"+c.icon+".webp";els.character.textContent=name;els.title.textContent=title;els.messages.textContent=detail;els.label.textContent=label;els.count.textContent=index+" / "+total;
 els.next.textContent=index===total?"閉じる":"次へ";
 dialog.classList.remove("cutin-play");void dialog.offsetWidth;dialog.classList.add("cutin-play");
 if(!dialog.open)dialog.showModal()
}
function closeGameCutin(dialog){if(dialog.open)dialog.close()}

// 条件を満たすまでの現在の進捗。非公開の相手手札情報は出さない。
function skillProgress(p,s){
 let detail="";
 if(["盘湖","流星"].includes(p.name)&&(s.effect==="clear"||s.effect==="lockall"||s.minSuits))detail="マーク "+p.suits.size+"/"+(s.minSuits||4);
 if(p.name==="狻猊"&&s.effect==="clear")detail="パス "+Math.min(p.passes,2)+"/2";
 if(p.name==="永夜"&&s.effect==="pressure")detail="色 "+(p.suits.has("♥")||p.suits.has("♦")?"赤 ":"")+(p.suits.has("♠")||p.suits.has("♣")?"黒":"");
 return detail&&p.uses?'<span class="skill-count progress-count">'+detail+'</span>':""
}
// 固有スキルとは別の短いルール演出。ルールイベントのみ、カード卓の上で表示。
const RULE_EFFECTS={
 "rule-revolution":{title:"革命！",theme:"revolution",major:true},
 "rule-revolution-back":{title:"革命返し！",theme:"revolution",major:true},
 "rule-eleven":{title:"11バック！",theme:"back",major:true},
 "rule-eleven-back":{title:"11バック解除",theme:"back",major:true},
 "rule-eight":{title:"8切り！",theme:"gold",major:true},
 "rule-seven":{title:"7渡し",theme:"green"},
 "rule-ten":{title:"10捨て",theme:"gold"},
 "rule-counter":{title:"切り札返し！",theme:"back",major:true},
 "rule-lock":{title:"封鎖発動！",theme:"violet",major:true},
 "rule-combo":{title:"双尾の大逆転！",theme:"gold",major:true},
 "rule-exchange":{title:"階級交換完了",theme:"green"},
 "rule-finish":{title:"上がり！",theme:"gold"},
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
