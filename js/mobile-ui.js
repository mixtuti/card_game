"use strict";
// キャラクター選択の説明を選択した列の直後に差し込む。再描画前に退避する。
function takeSelectionPreview(gridId,previewId){
 const grid=document.getElementById(gridId),p=document.getElementById(previewId);if(grid&&p){grid.dataset.savedScroll=String(grid.scrollTop);if(grid.contains(p))grid.after(p)}
}
function placeSelectionPreview(gridId,previewId,name,game){
 const grid=document.getElementById(gridId),p=document.getElementById(previewId),c=CHARACTERS[name];if(!grid||!p||!c)return;
 const children=[...grid.querySelectorAll("button.character-option")],i=children.findIndex(b=>(b.dataset.name||b.dataset.character)===name);
 p.querySelector(".preview-guide")?.remove();const link=document.createElement("a");link.className="preview-guide";link.href=game==="blackjack"?"blackjack.html#bjSkillList":"wiki.html?game="+game+"&character="+encodeURIComponent(name);link.target="_blank";link.rel="noopener";link.textContent=game==="blackjack"?"役割別スキル一覧 →":"攻略ガイド →";p.append(link);
 if(matchMedia("(max-width: 870px)").matches){grid.before(p);p.classList.remove("inline-preview");p.classList.add("mobile-selection-preview");p.dataset.previewName=name;p.dataset.previewGame=String(game);p.dataset.previewGrid=gridId;grid.scrollTop=Number(grid.dataset.savedScroll||0);return}
 p.classList.remove("mobile-selection-preview");if(i<0){grid.after(p);return}
 const cols=Math.max(1,getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length),index=Math.min(children.length-1,Math.floor(i/cols+1)*cols-1);
 children[index].after(p);p.classList.add("inline-preview");p.dataset.previewName=name;p.dataset.previewGame=String(game);p.dataset.previewGrid=gridId;requestAnimationFrame(()=>{if(!p.isConnected||!grid.contains(p)||!matchMedia("(max-width: 870px)").matches)return;const over=p.getBoundingClientRect().bottom-grid.getBoundingClientRect().bottom;if(over>0&&grid.scrollHeight>grid.clientHeight)grid.scrollTop+=over+4})
}
function turnPortrait(name,label,game="",round=0,enabled=false){
 const c=CHARACTERS[name],display=turnSkillName(name,game,round,enabled);return c?'<span class="turn-portrait"><img src="'+gamePortraitPath(name)+'" alt=""><b>'+display+'</b><span>'+label+'</span></span>':label;
}
// 専用の喜び表情素材がある場合はファイル名をここで差し替え可能。未登録時は既存の立ち絵。
const VICTORY_IMAGES={};
function victoryPortraits(names,label){
 return '<div class="victory-portraits">'+names.map(name=>{const c=CHARACTERS[name];return '<div class="victory-person" style="--accent:'+c.color+'"><div class="victory-avatar"><img src="'+(VICTORY_IMAGES[c.icon]||gamePortraitPath(name))+'" alt="'+name+'"><span>✦</span></div><b>'+name+'</b></div>'}).join("")+'<strong>'+label+'</strong></div>'
}
function compactRoundRanking(players){
 const order=players.slice().sort((a,b)=>b.points-a.points||a.i-b.i);
 return '<div class="round-ranking" aria-label="局終了時点の総合順位"><b>総合順位</b><div class="round-rank-list">'+order.map(p=>'<div class="round-rank"><span>'+ (order.findIndex(q=>q.points===p.points)+1) +'位</span><img src="'+gamePortraitPath(p.name,p)+'" alt=""><strong>'+p.name+'</strong><b>'+p.points+'点</b></div>').join("")+'</div></div>'
}
// 手札の全カードをできる限り表示する。幅・高さから行数を選び、極端な枚数に限り横スクロールする。
function mobileHandSizing(count,width,height,game){
 const n=Math.max(1,count),w=Math.max(1,width-6),gap=3;
 const short=height<600,landscape=height<460,preferred=landscape?40:short?45:52;
 const maxRows=landscape?2:((game==="df"||game==="seven"||game==="sweets")?3:2);
 const minW=landscape?30:width<335?29:32,maxW=landscape?48:short?57:69;
 const targetCols=Math.max(1,Math.floor((w+gap)/(preferred+gap)));
 let rows=Math.min(maxRows,Math.max(1,Math.ceil(n/targetCols)));
 const cols=Math.ceil(n/rows);
 const cardW=Math.max(minW,Math.min(maxW,Math.floor((w-gap*(cols-1))/cols)));
 const cardH=Math.round(cardW*1.38);
 return {cols,rows,cardW,cardH,overflow:cols*cardW+(cols-1)*gap>w};
}
// 縦方向の残り高さを考慮して、列数と札サイズを同時に決定する。
// 最大3段、札の最低幅を守れない枚数の場合だけ横方向へ逃がす。
function viewportHandSizing(count,width,budget,desktop=false,maxRows=3){
 const n=Math.max(1,count),w=Math.max(1,width-6),gap=3,min=width<335?25:28,max=desktop?88:66;
 const fits=[];
 for(let rows=1;rows<=Math.min(n,maxRows);rows++){
  const cols=Math.ceil(n/rows),horizontal=Math.floor((w-gap*(cols-1))/cols);
  const vertical=Math.floor((budget-8-gap*(rows-1))/rows/1.38);
  const cardW=Math.min(max,horizontal,vertical);
  if(cardW>=min)fits.push({cols,rows,cardW,cardH:Math.round(cardW*1.38),overflow:false});
 }
 if(fits.length)return fits.sort((a,b)=>b.cardW-a.cardW||a.rows-b.rows)[0];
 // 高さを優先。必要なら札欄だけ横スクロールし、盤面全体は切らない。
 const rows=Math.max(1,Math.min(maxRows,n,Math.floor((budget-8)/(min*1.38+gap))));
 const cols=Math.ceil(n/rows),cardW=Math.max(min,Math.min(max,Math.floor((budget-8-gap*(rows-1))/rows/1.38)));
 return {cols,rows,cardW,cardH:Math.round(cardW*1.38),overflow:cols*cardW+(cols-1)*gap>w};
}
// 補助能力欄を開閉式にし、同じボタン・selectとイベントを保持する。
function compactSecondaryActions(ctl,compact){
 for(const panel of ctl.querySelectorAll(":scope > .secondary-actions")){
  if(!compact)continue;
  const details=document.createElement("details"),summary=document.createElement("summary");
  details.className="mobile-compact-secondary";summary.textContent=panel.querySelector("strong")?.textContent||"追加能力";
  panel.before(details);details.append(summary,panel);
 }
 if(!compact)for(const details of ctl.querySelectorAll(":scope > .mobile-compact-secondary")){
  const panel=details.querySelector(".secondary-actions");if(panel)details.replaceWith(panel);else details.remove();
 }
}
const MOBILE_PLAY_MEDIA="(max-width:870px), (max-height:500px) and (pointer:coarse)";
const mobilePlayInstallations=new WeakMap();
// 操作ボタンは既存ノードを移動するため、ネイティブ/LANのクリック処理や選択状態を維持。
function mobileFoldActions(ctl,enabled,limit){
 const old=ctl.querySelector(":scope > .mobile-extra-actions"),oldToggle=ctl.querySelector(":scope > .mobile-more-actions");
 if(old){
  if(enabled)return;
  for(const b of [...old.children]){const marker=old.mobileMarkers?.get(b);if(marker?.parentNode===ctl)marker.replaceWith(b);else ctl.insertBefore(b,old)}
  old.remove();oldToggle?.remove();ctl.classList.remove("mobile-actions-open");return;
 }
 if(!enabled)return;
 const buttons=[...ctl.children].filter(b=>b.tagName==="BUTTON"&&!b.hidden&&!b.classList.contains("hidden"));
 if(buttons.length<=limit)return;
 // 基本の操作・チュートリアル指定・選択中項目は優先して表に残す。
 const important=b=>b.classList.contains("poker-fold-button")||b.classList.contains("bj-tutorial-action")||b.classList.contains("selected")||/^(HIT|STAY|強制HIT|パス|次の局|札を出す|出す|置く|引く|山札から引く|おやつを賭ける|交換する|発動する|最終結果)/.test(b.textContent.trim());
 const priority=buttons.filter(important),regular=buttons.filter(b=>!important(b)).sort((a,b)=>Number(b.classList.contains("primary")&&!b.disabled)-Number(a.classList.contains("primary")&&!a.disabled));
 const keep=new Set([...priority,...regular].slice(0,limit-1));
 const extra=buttons.filter(b=>!keep.has(b));if(!extra.length)return;
 ctl.classList.remove("mobile-actions-open");
 const panel=document.createElement("div");panel.className="mobile-extra-actions";
 const toggle=document.createElement("button");toggle.type="button";toggle.className="ghost mobile-more-actions";toggle.textContent="その他 "+extra.length+"件";toggle.setAttribute("aria-expanded","false");
 const close=()=>{ctl.classList.remove("mobile-actions-open");toggle.setAttribute("aria-expanded","false")};
 toggle.addEventListener("click",e=>{e.stopPropagation();const open=ctl.classList.toggle("mobile-actions-open");toggle.setAttribute("aria-expanded",String(open));if(open)panel.querySelector("button:not(:disabled)")?.focus()});
 panel.addEventListener("click",()=>close());
 panel.mobileMarkers=new Map();ctl.append(toggle,panel);extra.forEach(b=>{const marker=document.createComment("mobile action");ctl.insertBefore(marker,b);panel.mobileMarkers.set(b,marker);panel.append(b)});
}
// 対戦卓のみに端末画面の実高さを適用。本編とLANは同じ関数を呼ぶ。
function installMobilePlayViewport(grid,game){
 if(!grid||typeof matchMedia!=="function"||typeof MutationObserver!=="function"||mobilePlayInstallations.has(grid))return;
 const screen=grid.closest("section");if(!screen)return;
 game=game||({gameScreen:"poker",dfGame:"df",s7Game:"seven",brGame:"bridge",snGame:"snack",ctGame:"sweets",bjGame:"blackjack"}[screen.id]);
 if(!game)return;
 screen.classList.add("mobile-viewport-screen");grid.classList.add("mobile-viewport-grid");grid.dataset.mobileGame=game;
 const media=matchMedia(MOBILE_PLAY_MEDIA),handIds={poker:"hand",df:"dfHand",seven:"s7Hand",bridge:"brHand",snack:"snHand",sweets:"ctHand"};
 const table=grid.querySelector(".table"),side=grid.querySelector(".side");
 // 短い画面で省略したステータスも、情報ドロワー内で現在値を確認できるようにする。
 const mobileInfo=document.createElement("section");mobileInfo.className="panel mobile-table-info";mobileInfo.hidden=true;
 const infoTitle=document.createElement("h2");infoTitle.textContent="卓の能力・連携状態";
 const infoText=document.createElement("div"),statActions=document.createElement("div");statActions.className="play-stat-actions";
 const statLink=document.createElement("a");statLink.className="ghost";statLink.href="stats.html";statLink.textContent="統計・デバッグ";
 const statExport=document.createElement("button");statExport.className="ghost";statExport.textContent="統計JSONを出力";statExport.type="button";statExport.onclick=()=>globalThis.GameStats?.download();
 statActions.append(statLink,statExport);mobileInfo.append(infoTitle,infoText,statActions);
 if(side){const close=side.querySelector(".mobile-info-close");if(close)close.after(mobileInfo);else side.prepend(mobileInfo)}
 let frame=0,disposed=false,wasActive=false;
 const fit=()=>{
  frame=0;if(disposed||!grid.isConnected){dispose();return}
  const compact=media.matches,active=!screen.hidden&&!screen.classList.contains("hidden");
  if(!active){wasActive=false;return}
  if(!wasActive){window.scrollTo(0,0);wasActive=true;}
  if(!compact&&grid.classList.contains("mobile-info-open")){grid.classList.remove("mobile-info-open");screen.querySelector(".mobile-info-button")?.setAttribute("aria-expanded","false");if(typeof gameSetPaused==="function")gameSetPaused("info",false);}
  const height=Math.floor(window.visualViewport?.height||window.innerHeight);
  document.documentElement.style.setProperty("--mobile-play-vh",height+"px");
  grid.classList.toggle("mobile-short",height<650);
  if(side){
   const status=[...table.querySelectorAll(".table-skill-chip,.bond-table-chip")].map(el=>el.textContent.trim()).filter(Boolean).join("\n");
   const text=status||"現在の特別な状態なし";
   if(infoText.textContent!==text)infoText.textContent=text;
   if(mobileInfo.hidden)mobileInfo.hidden=false;
  }
  // 状態や操作欄の自然サイズを先に確保。盤面の4列・場札は縮めて隠さない。
  const width=table?.clientWidth||grid.clientWidth;
  const boardCell=compact?Math.max(17,Math.min(28,Math.floor((width-26)/13*1.06))):Math.max(20,Math.min(45,Math.floor((width-38)/13*.9),Math.floor(height*.055)));
  grid.style.setProperty("--play-board-cell-h",boardCell+"px");
  grid.style.setProperty("--play-field-card-h",Math.max(38,Math.min(compact?51:78,Math.floor(height*.1)))+"px");
  for(const ctl of grid.querySelectorAll(".df-controls,.play-controls,.ct-controls,#ctControls:has(>button)")){
   compactSecondaryActions(ctl,compact||height<750);
   mobileFoldActions(ctl,compact,height<650?5:6);
  }
  const hand=handIds[game]?grid.querySelector("#"+handIds[game]):null;
  const cards=hand?[...hand.children].filter(b=>b.classList.contains("playing")||b.classList.contains("df-card")||b.classList.contains("ct-card")):[];
  const maxRows=height<460?2:3;
  const setSize=size=>{
   hand.style.setProperty("--mobile-hand-cols",String(size.cols));
   hand.style.setProperty("--mobile-card-w",size.cardW+"px");
   hand.style.setProperty("--mobile-card-h",size.cardH+"px");
   hand.dataset.mobileOverflow=String(size.overflow);
  };
  if(hand){hand.classList.toggle("mobile-sized-hand",cards.length>0);
   if(cards.length)setSize(viewportHandSizing(cards.length,hand.clientWidth||Math.max(1,width-10),Math.floor(height*(compact?.32:.33)),!compact,maxRows));
  }
  grid.classList.remove("mobile-height-fallback","mobile-tight");
  // 前の版は卓全体の scrollHeight だけを確認したため、内部の場が押しつぶされた。
  // 今回はCSSで場の自然高さを予約した上で、残りの高さに手札を収める。
  if(table&&table.scrollHeight>table.clientHeight+3){
   grid.classList.add("mobile-tight");
   if(cards.length&&table.scrollHeight>table.clientHeight+3){
    const budget=Math.max(45,hand.clientHeight-(table.scrollHeight-table.clientHeight)-5);
    setSize(viewportHandSizing(cards.length,hand.clientWidth||width-10,budget,!compact,maxRows));
   }
   if(table.scrollHeight>table.clientHeight+3)grid.classList.add("mobile-height-fallback");
  }
 };
 const schedule=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(fit)};
 const observer=new MutationObserver(schedule);observer.observe(grid,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden"]});
 const screenObserver=new MutationObserver(schedule);screenObserver.observe(screen,{attributes:true,attributeFilter:["class","hidden"]});
 const resize=typeof ResizeObserver==="function"?new ResizeObserver(schedule):null;if(table)resize?.observe(table);
 const viewport=window.visualViewport;
 function dispose(){disposed=true;observer.disconnect();screenObserver.disconnect();resize?.disconnect();window.removeEventListener("resize",schedule);viewport?.removeEventListener("resize",schedule);media.removeEventListener?.("change",schedule);if(frame)cancelAnimationFrame(frame)}
 mobilePlayInstallations.set(grid,{dispose});
 window.addEventListener("resize",schedule);viewport?.addEventListener("resize",schedule);media.addEventListener?.("change",schedule);schedule();
}

// スマホは右欄を引き出し化。PCでは既存の欄をそのまま表示する。
document.addEventListener("DOMContentLoaded",()=>{
 window.addEventListener("resize",()=>{document.querySelectorAll("[data-preview-name][data-preview-grid]").forEach(p=>placeSelectionPreview(p.dataset.previewGrid,p.id,p.dataset.previewName,p.dataset.previewGame==="blackjack"?"blackjack":+p.dataset.previewGame))});
 const grid=document.querySelector(".gamegrid"),sidebar=grid?.querySelector(".side"),head=document.querySelector(".gamehead");
 if(!grid||!sidebar||!head)return;
 const open=document.createElement("button");open.className="ghost mobile-info-button";open.textContent="情報";open.setAttribute("aria-label","ランキング・スキル・記録を表示");open.setAttribute("aria-expanded","false");const tools=head.querySelector(".df-game-tools,.gamehead-actions");(tools||head).append(open);
 const close=document.createElement("button");close.className="ghost mobile-info-close";close.textContent="対戦を再開して閉じる ×";sidebar.prepend(close);
 const toggle=on=>{grid.classList.toggle("mobile-info-open",on);open.setAttribute("aria-expanded",String(on));gameSetPaused("info",on);if(on)close.focus();else open.focus()};
 open.onclick=()=>toggle(true);close.onclick=()=>toggle(false);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&grid.classList.contains("mobile-info-open"))toggle(false)});
 installMobilePlayViewport(grid);
 const observer=new MutationObserver(()=>{if(!grid.getClientRects().length&&grid.classList.contains("mobile-info-open")){grid.classList.remove("mobile-info-open");gameSetPaused("info",false)}});observer.observe(grid.parentElement,{attributes:true,attributeFilter:["class","hidden"]});
 const mq=matchMedia("(max-width: 870px)");mq.addEventListener?.("change",()=>{grid.classList.remove("mobile-info-open");open.setAttribute("aria-expanded","false");gameSetPaused("info",false)});
});

// ランダム選択を明示し、手動で選び直した場合は解除する。
document.addEventListener("DOMContentLoaded",()=>{
 const setups=[["pokerRandomPlayer","characterGrid","selectionSkill",()=>document.getElementById("playMode").value==="play"],
 ["dfRandomPlayer","dfCharacters","dfPreview",()=>document.getElementById("humanMode").classList.contains("mode-active")],
 ["s7RandomPlayer","s7Characters","s7Preview",()=>document.getElementById("s7Human").classList.contains("mode-active")],
 ["brRandomPlayer","brChars","brPreview",()=>document.getElementById("brMode").value!=="watch"],
 ["snRandomPlayer","snChars","snPreview",()=>document.getElementById("snMode").value!=="watch"]];
 for(const [id,gridId,previewId,isHuman] of setups){
  const input=document.getElementById(id),grid=document.getElementById(gridId),preview=document.getElementById(previewId);if(!input||!grid||!preview)continue;
  const refresh=()=>{const enabled=isHuman();input.disabled=!enabled;input.closest("label").hidden=!enabled;grid.classList.toggle("random-player-active",enabled&&input.checked);preview.classList.toggle("random-preview-active",enabled&&input.checked)};
  input.addEventListener("change",()=>{const setup={pokerRandomPlayer:typeof updateSelection==="function"?updateSelection:null,dfRandomPlayer:typeof drawSetup==="function"?drawSetup:null,s7RandomPlayer:typeof sSetup==="function"?sSetup:null,brRandomPlayer:typeof brRoster==="function"?brRoster:null,snRandomPlayer:typeof snRoster==="function"?snRoster:null}[id];setup?.();refresh()});
  grid.addEventListener("click",e=>{if(e.target.closest(".character-option")&&isHuman()){input.checked=false;refresh()}},true);
  new MutationObserver(refresh).observe(grid,{childList:true});refresh();
 }
});
