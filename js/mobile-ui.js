"use strict";
// キャラクター選択の説明を選択した列の直後に差し込む。再描画前に退避する。
function takeSelectionPreview(gridId,previewId){
 const grid=document.getElementById(gridId),p=document.getElementById(previewId);if(grid&&p&&grid.contains(p))grid.after(p)
}
function placeSelectionPreview(gridId,previewId,name,game){
 const grid=document.getElementById(gridId),p=document.getElementById(previewId),c=CHARACTERS[name];if(!grid||!p||!c)return;
 const children=[...grid.querySelectorAll("button.character-option")],i=children.findIndex(b=>(b.dataset.name||b.dataset.character)===name);
 p.querySelector(".preview-guide")?.remove();const link=document.createElement("a");link.className="preview-guide";link.href="wiki.html?game="+game+"&character="+encodeURIComponent(name);link.target="_blank";link.rel="noopener";link.textContent="攻略ガイド →";p.append(link);
 if(i<0){grid.after(p);return}
 const cols=Math.max(1,getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length),index=Math.min(children.length-1,Math.floor(i/cols+1)*cols-1);
 children[index].after(p);p.classList.add("inline-preview");p.dataset.previewName=name;p.dataset.previewGame=String(game);p.dataset.previewGrid=gridId;requestAnimationFrame(()=>{if(!p.isConnected||!grid.contains(p)||!matchMedia("(max-width: 870px)").matches)return;const over=p.getBoundingClientRect().bottom-grid.getBoundingClientRect().bottom;if(over>0&&grid.scrollHeight>grid.clientHeight)grid.scrollTop+=over+4})
}
function turnPortrait(name,label){
 const c=CHARACTERS[name];return c?'<span class="turn-portrait"><img src="'+gamePortraitPath(name)+'" alt=""><b>'+name+'</b><span>'+label+'</span></span>':label;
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
// スマホは右欄を引き出し化。PCでは既存の欄をそのまま表示する。
document.addEventListener("DOMContentLoaded",()=>{
 window.addEventListener("resize",()=>{document.querySelectorAll(".inline-preview[data-preview-name]").forEach(p=>placeSelectionPreview(p.dataset.previewGrid,p.id,p.dataset.previewName,+p.dataset.previewGame))});
 const grid=document.querySelector(".gamegrid"),sidebar=grid?.querySelector(".side"),head=document.querySelector(".gamehead");
 if(!grid||!sidebar||!head)return;
 const open=document.createElement("button");open.className="ghost mobile-info-button";open.textContent="情報";open.setAttribute("aria-label","ランキング・スキル・記録を表示");open.setAttribute("aria-expanded","false");const tools=head.querySelector(".df-game-tools,.gamehead-actions");(tools||head).append(open);
 const close=document.createElement("button");close.className="ghost mobile-info-close";close.textContent="対戦を再開して閉じる ×";sidebar.prepend(close);
 const toggle=on=>{grid.classList.toggle("mobile-info-open",on);open.setAttribute("aria-expanded",String(on));gameSetPaused("info",on);if(on)close.focus();else open.focus()};
 open.onclick=()=>toggle(true);close.onclick=()=>toggle(false);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&grid.classList.contains("mobile-info-open"))toggle(false)});
 const fit=()=>{if(!grid.getClientRects().length)return;const top=grid.getBoundingClientRect().top+window.scrollY;const h=(window.visualViewport?.height||window.innerHeight)-top-8;grid.style.setProperty("--table-available",Math.max(240,h)+"px")};const ro=new ResizeObserver(fit);ro.observe(head);ro.observe(document.querySelector(".topbar")||head);const observer=new MutationObserver(()=>{fit();if(!grid.getClientRects().length&&grid.classList.contains("mobile-info-open")){grid.classList.remove("mobile-info-open");gameSetPaused("info",false)}});observer.observe(grid.parentElement,{attributes:true,attributeFilter:["class"]});window.addEventListener("resize",fit);window.visualViewport?.addEventListener("resize",fit);fit();
 const mq=matchMedia("(max-width: 870px)");mq.addEventListener?.("change",()=>{grid.classList.remove("mobile-info-open");open.setAttribute("aria-expanded","false");gameSetPaused("info",false)});
});
