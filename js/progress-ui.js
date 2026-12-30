"use strict";
const p$=id=>document.getElementById(id),P=DeerProgress;
let drawInProgress=false;
const pEl=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x};
function themePreview(id){const t=P.THEMES[id],row=pEl("div","theme-preview");for(const [face,label] of [["j","J"],["q","Q"],["k","K"]]){const box=pEl("div","theme-preview-card"),img=pEl("img");box.style.setProperty("--local-accent",t.color);img.src=t.art[face];img.alt="";box.append(pEl("b","",label),img);row.append(box)}return row}
function renderCollection(){
 if(drawInProgress)return;
 const d=P.exportData(),left=NAMES.length-d.unlocked.length,art=Object.keys(P.THEMES).length-d.themes.length,clothes=Object.keys(P.COSTUMES).length-d.costumes.length;P.refresh();
 p$("draw").disabled=P.devUnlock||(!left&&!art&&!clothes)||d.coins<P.COST;
 p$("drawNote").textContent=P.devUnlock?"開発者全解放中：通常モードに戻すとガチャを利用できます。":!left&&!art&&!clothes?"すべて収集完了！":d.pity?"次回は新規解放確定！":d.coins<P.COST?"あと "+(P.COST-d.coins)+" コインで招けます。":"未解放：神獣 "+left+"組・絵柄 "+art+"種・衣装 "+clothes+"種"+(d.misses?" · 空振り "+d.misses+"/3回":"");
 p$("saveStats").textContent="報酬獲得試合 "+d.played+"回 · 累計獲得 "+d.earned+"コイン · 招いた回数 "+d.draws+"回";
 p$("collectionGrid").replaceChildren(...P.ORDER.map(n=>{const el=pEl("div","character-option"+(P.allowed(n)?"":" locked-character")),img=pEl("img"),name=pEl("span","",n),status=pEl("small","",P.INITIAL.includes(n)?"初期メンバー":d.unlocked.includes(n)?"解放済":P.devUnlock?"開発用解放":"🔒 未解放");img.src=P.portrait(n);img.alt="";el.append(img,name,status);return el}));
 p$("themeGrid").replaceChildren(...Object.entries(P.THEMES).map(([id,t])=>{const unlocked=P.themeAllowed(id),active=P.activeTheme()===id,box=pEl("div","theme-option"+(active?" active":"")+(!unlocked?" locked":""));box.append(pEl("strong","",t.name),themePreview(id));const b=pEl("button","ghost",active?"装備中":unlocked?"装備する":"🔒 未解放");b.disabled=!unlocked||active;b.onclick=()=>{if(P.equip(id))renderCollection()};box.append(b);return box}));
 p$("costumeGrid").replaceChildren(...Object.entries(P.COSTUMES).map(([id,c])=>{const unlocked=P.costumeAllowed(id),active=P.activeCostume(c.character)===id,box=pEl("div","costume-option"+(active?" active":"")+(!unlocked?" locked":"")),img=pEl("img");img.src=c.art;img.alt=c.character+" · "+c.name;
  box.append(img,pEl("strong","",c.character+" · "+c.name),pEl("small","",unlocked?active?"着用中":"解放済み":"🔒 未解放"));
  const b=pEl("button","ghost",active?"通常衣装に戻す":unlocked?"着用する":"未解放");b.disabled=!unlocked;b.onclick=()=>{if(P.equipCostume(c.character,active?null:id))renderCollection()};box.append(b);return box}));
 p$("drawHistory").replaceChildren(...(d.drawHistory.length?d.drawHistory.slice().reverse().map(r=>{const row=pEl("li","history-"+r.kind);row.append(pEl("span","",r.number+"回目"),pEl("b","",r.label));return row}):[pEl("li","","まだ抽選履歴がありません。")]));
}
// 抽選は先に保存するが、演出受取まで新規解放・所持数・結果パネルは更新しない。
function displayDrawResult(r){
 const box=p$("drawResult");box.replaceChildren();if(r.error){box.textContent=r.error;return}
 const msg=pEl("div"),title=pEl("strong"),sub=pEl("p");
 if(r.kind==="character"){const img=pEl("img");img.src="assets/icons/"+CHARACTERS[r.name].icon+".webp";img.alt="";title.textContent="✦ 新しい仲間： "+r.name;sub.textContent="すべての対戦で選べるようになりました。";box.append(img)}
 else if(r.kind==="theme"){box.append(themePreview(r.theme));title.textContent="✦ 新しい絵柄： "+P.THEMES[r.theme].name;sub.textContent="絵柄一覧から装備できます。"}
 else if(r.kind==="costume"){const c=P.COSTUMES[r.costume],img=pEl("img","costume-result");img.src=c.art;img.alt=c.character;box.append(img);title.textContent="✦ 新しい衣装： "+c.character+" · "+c.name;sub.textContent="衣装一覧から着用できます。"}
 else{title.textContent="今回は空振り…";sub.textContent=P.exportData().pity?"次回は新規解放確定です。":"空振り3連続の次は新規解放確定です。"}
 msg.append(title,sub);box.append(msg);
}
p$("draw").onclick=()=>{
 if(drawInProgress||globalThis.DeerEffects?.active||p$("draw").disabled)return;
 drawInProgress=true;p$("draw").disabled=true;
 const release=P.holdPresentation(),box=p$("drawResult"),epoch=P.generation();box.replaceChildren();
 let r,received=false;
 const done=()=>{if(received)return;received=true;drawInProgress=false;release();if(r&&epoch===P.generation())displayDrawResult(r);renderCollection()};
 try{
  r=P.draw();
  if(r.error||!globalThis.DeerEffects?.gacha){done();return}
  // 受取までは一覧、解放数、抽選履歴、結果・新規キャラ画像を一切描画しない。
  DeerEffects.gacha(r,done)
 }catch(err){console.error("ガチャ演出:",err);if(!r)r={error:"抽選できませんでした： "+err.message};done()}
};
p$("saveExport").onclick=()=>P.download();p$("saveImport").onchange=async e=>{const file=e.target.files[0];if(!file||drawInProgress)return;try{const raw=await file.text();if(drawInProgress)return;P.validate(JSON.parse(raw));if(confirm("現在のコイン・解放状況を読み込んだデータで置き換えますか？")){P.importData(raw);renderCollection();p$("saveMessage").textContent="進行データを読み込みました。"}}catch(err){p$("saveMessage").textContent="読み込み失敗："+err.message}finally{e.target.value=""}};
window.addEventListener("storage",renderCollection);window.addEventListener("pageshow",renderCollection);renderCollection();


p$("resetAll").onclick=()=>{if(drawInProgress||globalThis.DeerEffects?.active)return;p$("resetPhrase").value="";p$("resetConfirm").disabled=true;p$("resetDialog").showModal()};
p$("resetPhrase").oninput=()=>p$("resetConfirm").disabled=p$("resetPhrase").value.trim()!=="初期化";
p$("resetCancel").onclick=()=>p$("resetDialog").close();
p$("resetConfirm").onclick=()=>{if(p$("resetConfirm").disabled||drawInProgress)return;p$("resetDialog").close();const ok=P.resetAll();p$("devUnlockToggle").checked=false;p$("devUnlockStatus").textContent="通常モード";p$("drawResult").textContent="まだ神獣を招いていません。";p$("saveMessage").textContent=ok?"全記録を初期化しました。":"一部の保存領域を初期化できませんでした。";renderCollection()};
