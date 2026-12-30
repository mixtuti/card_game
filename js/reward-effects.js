"use strict";
// 抽選や報酬の確定処理には触れず、確定済み結果だけを演出する。
(function(root){
 if(!root.document?.createElement)return;
 let active=null;const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
 const reduced=()=>root.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
 function sfx(name){root.GameAudio?.se(name)}
 function overlay(kind){
  if(active)return null;const box=el("div","deer-cinema "+kind),stage=el("div","cinema-stage"),rays=el("div","cinema-rays"),particles=el("div","cinema-particles");box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label",kind==="reward"?"コイン報酬":"招財ガチャ結果");for(let i=0;i<44;i++){const p=el("i","cinema-particle",kind==="reward"?"●":i%3===0?"✦":"✧");p.style.cssText="--x:"+((i*67)%101)+"%;--spin:"+(i*47%360)+"deg;--delay:"+(i%14*.08)+"s;--size:"+(12+i%7*4)+"px;--travel:"+(i%2===0?1:-1)*(45+i*3)+"px";particles.append(p)}box.append(rays,particles,stage);const previousFocus=document.activeElement,background=[...document.body.children].filter(x=>!["SCRIPT","STYLE"].includes(x.tagName)).map(x=>[x,!!x.inert]);for(const [x] of background)x.inert=true;document.body.append(box);active=box;return {box,stage,close(){if(active!==box)return;active=null;box.remove();for(const [x,was] of background)x.inert=was;previousFocus?.focus?.()}}
 }
 function reward(r,done){
  if(!r||r.debug||r.spectate||!Number.isFinite(r.coins))return false;
  const ui=overlay("reward");if(!ui)return false;const {box,stage}=ui;box.dataset.rank=r.rank??"draw";
  const kicker=el("p","cinema-kicker","試合終了 · 招財コイン"),medal=el("div","cinema-medal",r.rank===1?"♛":r.rank===null?"✦":r.rank+"位"),title=el("h2","cinema-title",r.rank===1?"大勝利！":r.rank===null?"おつかれさま！":"報酬獲得！"),coins=el("div","cinema-coins","＋0"),label=el("p","cinema-unit","招財コイン"),balance=el("p","cinema-total","所持 "+r.balance.toLocaleString("ja-JP")+" コイン"+(r.fee?"（相談料 −"+r.fee+"）":"")),button=el("button","primary cinema-button","受け取る");
  stage.append(kicker,medal,title,coins,label,balance,button);let frame=0;const duration=reduced()?0:1000,start=performance.now();const paint=t=>{const f=duration===0?1:Math.min(1,(t-start)/duration);coins.textContent="＋"+Math.round(r.coins*(1-Math.pow(1-f,3))).toLocaleString("ja-JP");if(f<1)frame=requestAnimationFrame(paint)};frame=requestAnimationFrame(paint);let collected=false;button.onclick=()=>{if(collected)return;collected=true;cancelAnimationFrame(frame);ui.close();sfx("card");done?.()};box.addEventListener("keydown",e=>{if(e.key==="Escape")button.click()});sfx(r.rank===1?"win":"special");button.focus();return true;
 }
 function gacha(r,done){
  if(!r||r.error){done?.();return}const ui=overlay("gacha");if(!ui){done?.();return}
  const {box,stage}=ui;const kicker=el("p","cinema-kicker","鹿人店 · 招財の宴"),seal=el("div","cinema-seal","福"),title=el("h2","cinema-title","誰がやってくる？"),sub=el("p","cinema-total","宝珠が光を集めていく…"),button=el("button","primary cinema-button","演出をスキップ");stage.append(kicker,seal,title,sub,button);let timer,revealed=false,received=false;
  function reveal(){if(revealed)return;revealed=true;clearTimeout(timer);box.dataset.kind=r.kind;box.classList.add("revealed");seal.remove();const art=el("div","cinema-art");if(r.kind==="character"){const img=el("img");img.src="assets/icons/"+CHARACTERS[r.name].icon+".webp";img.alt=r.name;art.append(img);title.textContent=r.name+" が仲間に！";sub.textContent="新しい神獣を全ゲームで使用できます。"}else if(r.kind==="theme"){for(const [f,src] of Object.entries(DeerProgress.THEMES[r.theme].art)){const card=el("div","cinema-art-card");card.append(el("b","",f.toUpperCase()));const img=el("img");img.src=src;img.alt="";card.append(img);art.append(card)}title.textContent=DeerProgress.THEMES[r.theme].name+" 解放！";sub.textContent="新しい絵柄を装備できます。"}else if(r.kind==="costume"){const c=DeerProgress.COSTUMES[r.costume],img=el("img","cinema-costume");img.src=c.art;img.alt=c.character;art.append(img);title.textContent=c.character+" · "+c.name+" 解放！";sub.textContent="衣装一覧で着用できます。"}else{art.append(el("div","cinema-miss","☁"));title.textContent="今回は空振り…";sub.textContent=DeerProgress.exportData().pity?"次回は新規解放確定！":"空振りが続くと新規解放が確定します。"}stage.insertBefore(art,title);button.textContent="結果を受け取る";sfx(r.kind==="miss"?"card":"win")}
  button.onclick=()=>{if(!revealed){reveal();return}if(received)return;received=true;ui.close();done?.()};box.addEventListener("keydown",e=>{if(e.key==="Escape")button.click()});sfx("special");timer=setTimeout(reveal,reduced()?0:2900);button.focus();return true;
 }
 root.DeerEffects={reward,gacha,get active(){return !!active}};
})(globalThis);
