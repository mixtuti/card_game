"use strict";
// セーブは対戦点・統計とは独立したブラウザ内のプロフィール。課金・現金交換なし。
(function(root){
 const DEV_KEY="deer-shop.dev-unlock.v1",DEV_THEME="deer-shop.dev-theme.v1";
 const RESET_KEY="deer-shop.reset.v1",DEV_COSTUME="deer-shop.dev-costumes.v1";
 const KEY="deer-shop.progress.v1",VERSION=1,COST=200,REFUND=0;
 const INITIAL=["天禄","辟邪","四不像","兔爷","核桃","福仔","吐宝鼠","金角 & 银角"];
 const ORDER=[...INITIAL,...NAMES.filter(n=>!INITIAL.includes(n))];
 // 絵札の柄と裏面・卓の縁をまとめた外見専用セット。数値、能力、抽選には影響しない。
 const THEMES={
  standard:{name:"鹿人店・通常",color:"#ad8e68",art:{j:"assets/cards/j.webp",q:"assets/cards/q.webp",k:"assets/cards/k.webp"}},
  fortune:{name:"招財の金珠",color:"#d8ac54",art:{j:"assets/icons/tubaoshu.webp",q:"assets/icons/fuzai.webp",k:"assets/icons/tianlu.webp"}},
  twins:{name:"双子の朝夕",color:"#c9836d",art:{j:"assets/icons/bixie.webp",q:"assets/icons/kingin.webp",k:"assets/icons/tianlu.webp"}},
  deer:{name:"鹿人店の日常",color:"#769b83",art:{j:"assets/icons/hetao.webp",q:"assets/icons/tuye.webp",k:"assets/icons/sibuxiang.webp"}},
  mountain:{name:"彩雲山脈",color:"#87a7bd",art:{j:"assets/icons/xiaoshanque.webp",q:"assets/icons/jiazhutao.webp",k:"assets/icons/dafa.webp"}},
  stars:{name:"星巡り",color:"#8e79bd",art:{j:"assets/icons/liuxing.webp",q:"assets/icons/erliang.webp",k:"assets/icons/bajin.webp"}},
  fruit:{name:"果実のお茶会",color:"#cc88ad",art:{j:"assets/icons/putao.webp",q:"assets/icons/lizhi.webp",k:"assets/icons/taotao.webp"}},
  sky:{name:"天地の古獣",color:"#c58582",art:{j:"assets/icons/hundun.webp",q:"assets/icons/dijiang.webp",k:"assets/icons/qiongqi.webp"}},
  dragon:{name:"龍と蛇の夜",color:"#8394a4",art:{j:"assets/icons/balingjun.webp",q:"assets/icons/yongye.webp",k:"assets/icons/suanni.webp"}}
 };
 const COSTUMES={
  "hetao-christmas":{name:"聖夜のベル",character:"核桃",art:"assets/costumes/hetao-christmas.png"},
  "fuzai-christmas":{name:"聖夜の招福",character:"福仔",art:"assets/costumes/fuzai-christmas.png"}
 };
 const fresh=()=>({format:"deer-shop-progress",schema:VERSION,coins:0,unlocked:[...INITIAL],pity:false,played:0,earned:0,draws:0,claims:[],themes:["standard"],theme:"standard",misses:0,costumes:[],outfits:{},drawHistory:[]});
 let data=fresh(),storageOK=true,seq=0,lastError="",tracks=new WeakMap(),dev=false,devTheme=null,devOutfits={};
 // 保存の確定と画面への開示は別処理。演出中の表示抑制はページ内だけで、セーブには影響しない。
 let presentationHolds=0,resultTimer=null,resultToken=0;
 const RESULT_READ_MS=2500;
 function holdPresentation(){presentationHolds++;let released=false;return ()=>{if(released)return;released=true;presentationHolds=Math.max(0,presentationHolds-1);refresh()}}
 function reloadDev(){try{dev=root.localStorage?.getItem(DEV_KEY)==="1";devTheme=root.localStorage?.getItem(DEV_THEME)||null;devOutfits=JSON.parse(root.localStorage?.getItem(DEV_COSTUME)||"{}")||{}}catch(e){}}
 reloadDev();
 function setDevUnlock(on){dev=!!on;devTheme=null;devOutfits={};try{root.localStorage.setItem(DEV_KEY,dev?"1":"0");root.localStorage.setItem(DEV_THEME,"");root.localStorage.setItem(DEV_COSTUME,"{}")}catch(e){}refresh();return dev}
 const activeTheme=()=>dev&&Object.hasOwn(THEMES,devTheme)?devTheme:data.theme;
 const themeAllowed=t=>Object.hasOwn(THEMES,t)&&(dev||data.themes.includes(t));
 const toInt=(v,min=0,max=1e12)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 function validate(x){
  if(!x||x.format!=="deer-shop-progress"||x.schema!==VERSION||!toInt(x.coins)||!toInt(x.played)||!toInt(x.earned)||!toInt(x.draws)||typeof x.pity!=="boolean"||!Array.isArray(x.unlocked)||x.unlocked.length>NAMES.length||new Set(x.unlocked).size!==x.unlocked.length||x.unlocked.some(n=>!NAMES.includes(n))||!INITIAL.every(n=>x.unlocked.includes(n))||!Array.isArray(x.claims)||x.claims.length>4096||new Set(x.claims).size!==x.claims.length||x.claims.some(id=>typeof id!=="string"||id.length<1||id.length>150))throw Error("対応していない、または不正な進行データです。");
  const themes=x.themes===undefined?["standard"]:x.themes,theme=x.theme===undefined?"standard":x.theme,misses=x.misses===undefined?0:x.misses;
  if(!Array.isArray(themes)||!themes.includes("standard")||new Set(themes).size!==themes.length||themes.some(t=>!Object.hasOwn(THEMES,t))||!themes.includes(theme)||!toInt(misses,0,3))throw Error("絵柄の解放データが不正です。");
  const costumes=x.costumes??[],outfits=x.outfits??{},drawHistory=x.drawHistory??[];
  if(!Array.isArray(costumes)||new Set(costumes).size!==costumes.length||costumes.some(k=>!Object.hasOwn(COSTUMES,k))||!outfits||typeof outfits!=="object"||Array.isArray(outfits)||Object.entries(outfits).some(([n,k])=>!costumes.includes(k)||COSTUMES[k].character!==n)||!Array.isArray(drawHistory)||drawHistory.length>100||drawHistory.some(r=>!r||!["character","theme","costume","miss"].includes(r.kind)||!toInt(r.number,1,x.draws)||typeof r.label!=="string"||r.label.length>100))throw Error("衣装または抽選履歴が不正です。");
  return {...fresh(),costumes:[...costumes],outfits:{...outfits},drawHistory:drawHistory.map(r=>({kind:r.kind,number:r.number,label:r.label})),coins:x.coins,unlocked:ORDER.filter(n=>x.unlocked.includes(n)),pity:x.pity,played:x.played,earned:x.earned,draws:x.draws,claims:[...x.claims],themes:Object.keys(THEMES).filter(t=>themes.includes(t)),theme,misses}
 }
 function reload(){try{const raw=root.localStorage?.getItem(KEY);if(raw)data=validate(JSON.parse(raw));else if(!root.localStorage)throw Error("保存先なし");else data=fresh();storageOK=true;lastError=""}catch(e){storageOK=false;lastError="セーブの読込不可。JSONを書き出して保管してください。"}}
 reload();
 function save(next){data=validate(next);try{if(!root.localStorage)throw Error("保存先なし");root.localStorage.setItem(KEY,JSON.stringify(data));storageOK=true;lastError=""}catch(e){storageOK=false;lastError="自動保存できません。ページを離れる前にJSONを保存してください。"}refresh();return storageOK}
 const snapshot=()=>JSON.parse(JSON.stringify(data)),pool=()=>ORDER.filter(n=>dev||data.unlocked.includes(n)),allowed=n=>ORDER.includes(n)&&(dev||data.unlocked.includes(n));
 const generation=()=>{try{return root.localStorage?.getItem(RESET_KEY)||""}catch{return ""}};
 const uid=()=>root.crypto?.randomUUID?.()||"play-"+Date.now().toString(36)+"-"+(++seq)+"-"+Math.random().toString(36).slice(2);
 // 最終順位を人数に応じて正規化。1位100、最下位20。中間は10刻みで丸める。
 function reward(rank,size){if(!Number.isInteger(rank)||!Number.isInteger(size)||size<2||rank<1||rank>size)return 0;return Math.max(20,Math.min(100,Math.round((100-80*(rank-1)/(size-1))/10)*10))}
 function rankFor(game,players,winners,seat){
  if(!players[seat])return null;
  if(game==="bridge"){
   if(!winners.length)return null;
   if(winners.includes(seat))return 1;
   const left=players[seat].hand?.length??players[seat].count??0;
   return 2+players.filter((p,i)=>!winners.includes(i)&&(p.hand?.length??p.count??0)<left).length
  }
  const points=players[seat].points;if(!Number.isFinite(points))return null;
  return 1+players.filter(p=>p.points>points).length
 }
 function claim(id,rank,size,support=0,epoch=generation()){
  if(epoch!==generation()||dev||globalThis.TutorialMode?.active||globalThis.BalanceLab?.active)return null;
  if(typeof id!=="string"||!id||id.length>150||!Number.isInteger(size)||size<2||size>8||rank!==null&&(!Number.isInteger(rank)||rank<1||rank>size))return null;
  if(storageOK)reload();
  if(data.claims.includes(id))return null;
  const base=rank===null?20:reward(rank,size),fee=support===3?Math.floor(base/10):0,coins=base-fee,next=snapshot();
  next.coins=Math.min(1e12,next.coins+coins);next.played=Math.min(1e12,next.played+1);next.earned=Math.min(1e12,next.earned+coins);next.claims=[...next.claims.slice(-4095),id];save(next);
  return {rank,coins,fee,balance:data.coins}
 }
 function begin(engine,game,eligible=true,seat=0){const support=globalThis.PlaySupport?.begin(engine,eligible)??0;if(globalThis.TutorialMode?.active)return;tracks.set(engine,{id:uid(),game,eligible,seat,done:false,dev,support,epoch:generation()});showResult(null)}
 // 終局時点で報酬は確定・保存する。画面演出は対戦UIが最終結果を描いた後にpresent()を呼ぶ。
 function finish(engine,players,winners,completed){const t=tracks.get(engine);if(!completed||!t||t.done)return null;t.done=true;if(t.dev||dev||globalThis.BalanceLab?.active){t.result={debug:true};return null}if(!t.eligible){t.result={spectate:true};return null}const r=claim(t.id,rankFor(t.game,players,winners||[],t.seat),players.length,t.support,t.epoch);t.result=r;return r}
 function rewardPending(engine){const t=tracks.get(engine);return !!(t?.done&&t.result&&!t.result.debug&&!t.result.spectate&&!t.acknowledged)}
 function present(engine,valid=()=>true,onDone=()=>{}){const t=tracks.get(engine);if(!t?.done||!t.result||t.presented||!valid())return false;t.presented=true;showResult(t.result,{valid,onDone:()=>{t.acknowledged=true;onDone()}});return true}
 function draw(rng=Math.random){
  if(dev)return {error:"開発者モード中はガチャを利用できません。通常モードに戻してください。"};
  if(storageOK)reload();
  const next=snapshot(),locked=ORDER.filter(n=>!next.unlocked.includes(n)),art=Object.keys(THEMES).filter(t=>!next.themes.includes(t)),clothes=Object.keys(COSTUMES).filter(t=>!next.costumes.includes(t));
  if(!locked.length&&!art.length&&!clothes.length)return {error:"神獣・絵柄・衣装をすべて解放済みです。"};
  if(next.coins<COST)return {error:"コインが不足しています。"};
  next.coins-=COST;next.draws++;
  // 通常：神獣65%、絵柄15%、衣装10%、空振り10%。収集済みの種類を除いて再配分。
  const guaranteed=next.pity||next.misses>=3,chance=rng();
  const weights=[["character",65,locked],["theme",15,art],["costume",10,clothes]].filter(x=>x[2].length);
  let kind="miss";
  if(guaranteed){kind=weights[0][0]}else if(chance<.9){let pos=chance/.9*weights.reduce((a,w)=>a+w[1],0);for(const w of weights){kind=w[0];pos-=w[1];if(pos<0)break}}
  const pick=a=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];let result={kind,new:false,refund:0};
  if(kind==="character"){const name=pick(locked);next.unlocked.push(name);next.misses=0;next.pity=false;result={...result,name,new:true}}
  else if(kind==="theme"){const theme=pick(art);next.themes.push(theme);next.misses=0;next.pity=false;result={...result,theme,new:true}}
  else if(kind==="costume"){const costume=pick(clothes);next.costumes.push(costume);next.misses=0;next.pity=false;result={...result,costume,new:true}}
  else {next.misses++;next.pity=next.misses>=3}
  const label=kind==="character"?result.name:kind==="theme"?THEMES[result.theme].name:kind==="costume"?COSTUMES[result.costume].character+" · "+COSTUMES[result.costume].name:"空振り";
  next.drawHistory=[...next.drawHistory.slice(-99),{kind,number:next.draws,label}];
  save(next);return {...result,balance:data.coins}
 }
 function equip(theme){if(storageOK)reload();if(!themeAllowed(theme))return false;if(dev){devTheme=theme;try{root.localStorage.setItem(DEV_THEME,theme)}catch(e){}refresh();return true}const next=snapshot();next.theme=theme;save(next);return true}
 function costumeAllowed(id){return Object.hasOwn(COSTUMES,id)&&(dev||data.costumes.includes(id))}
 function activeCostume(name){const id=(dev?devOutfits:data.outfits)[name];return costumeAllowed(id)&&COSTUMES[id].character===name?id:null}
 function equipCostume(name,id=null){if(storageOK)reload();if(!ORDER.includes(name)||id!==null&&(!costumeAllowed(id)||COSTUMES[id].character!==name))return false;
  if(dev){if(id)devOutfits[name]=id;else delete devOutfits[name];try{root.localStorage.setItem(DEV_COSTUME,JSON.stringify(devOutfits))}catch{}refresh();return true}
  const next=snapshot();if(id)next.outfits[name]=id;else delete next.outfits[name];save(next);return true
 }
 function portrait(name,dark=false){const id=!dark&&activeCostume(name);return id?COSTUMES[id].art:"assets/icons/"+CHARACTERS[name].icon+(dark?"-dark":"")+".webp"}
 // 自分のゲームの記録だけを消す。他サイトや音量等の個人設定は変更しない。
 function resetAll(){showResult(null);setDevUnlock(false);tracks=new WeakMap();const ok=save(fresh());let cleared=ok;
  try{root.localStorage?.removeItem?.("deer-shop.balance.v1");root.localStorage?.setItem(RESET_KEY,uid());root.sessionStorage?.removeItem?.("deer-shop.stats.v1");root.sessionStorage?.removeItem?.("deer-shop.stats.prefs.v1");root.sessionStorage?.removeItem?.("deer-shop.tutorial.v2")}catch{cleared=false}
  globalThis.BalanceLab?.reset?.();globalThis.GameStats?.resetAll?.();return cleared
 }
 function cardArt(face){return THEMES[activeTheme()]?.art[face]||"assets/cards/"+face+".webp"}
 function sweetsArt(kind,fallback){if(activeTheme()==="standard")return fallback;return cardArt({skip:"j",reverse:"q",draw2:"k",share:"q",wild:"j",burst:"k"}[kind]||"j")}
 function applyTheme(){
  if(!root.document?.documentElement)return;
  const doc=root.document,el=doc.documentElement,theme=THEMES[activeTheme()]||THEMES.standard;
  el.dataset.deerTheme=activeTheme();el.style.setProperty("--deer-theme-accent",theme.color);
  // CSS変数の相対URLが css/ を基準に解決される事故を防ぐ。HTMLから絶対URLに変換。
  for(const [n,f] of [[11,"j"],[12,"q"],[13,"k"]]){
   const path=cardArt(f),url=doc.baseURI&&typeof root.URL==="function"?new root.URL(path,doc.baseURI).href:"../"+path;
   el.style.setProperty("--face-"+n,'url("'+url+'")')
  }
  // すでに表示されているポーカーの絵札にも、絵柄の変更（別タブ・開発者モード等）を適用する。
  for(const img of doc.querySelectorAll?.("img[data-card-face]")||[]){const face=img.dataset.cardFace;if(["j","q","k","joker"].includes(face))img.setAttribute("src",cardArt(face))}
 }
 function importData(raw){const next=validate(typeof raw==="string"?JSON.parse(raw):raw);save(next);return snapshot()}
 function refresh(){
  if(presentationHolds)return;
  applyTheme();if(!root.document?.querySelectorAll)return;
  for(const el of document.querySelectorAll("[data-progress-coins]"))el.textContent=data.coins.toLocaleString("ja-JP")+" コイン";
  for(const el of document.querySelectorAll("[data-progress-count]"))el.textContent=dev?NAMES.length+" / "+NAMES.length+"組（開発者全解放）":data.unlocked.length+" / "+NAMES.length+"組 解放";
  for(const el of document.querySelectorAll("[data-progress-warning]")){el.hidden=storageOK;el.textContent=lastError}
 }
 function renderResult(r){if(!root.document?.querySelectorAll)return;for(const el of document.querySelectorAll("[data-progress-result]")){el.hidden=!r;el.textContent=!r?"":r.debug?"開発者モード：コイン報酬なし":r.spectate?"CPU観戦はコイン報酬なし":(r.rank===null?"流局":r.rank+"位")+" · ＋"+r.coins+" コイン"+(r.fee?"（相談料 −"+r.fee+"）":"")+"　所持 "+r.balance+"コイン"+(storageOK?"":"（未保存・JSON保存推奨）");}}
 // 最終結果を読める時間を確保。勝敗画面を離れたら演出だけ取り消す（コインは保存済み）。
 function showResult(r,{valid=()=>true,delay=RESULT_READ_MS,onDone=()=>{}}={}){
  const token=++resultToken;if(resultTimer!==null){root.clearTimeout(resultTimer);resultTimer=null}
  if(!r||r.debug||r.spectate||!root.DeerEffects?.reward){renderResult(r);onDone();return}
  renderResult(null);
  function stillCurrent(){return token===resultToken&&valid()}
  function play(){resultTimer=null;if(!stillCurrent())return;
   // ルール確認や他の演出が開かれた場合は上に重ねず、閉じてから待機を再開する。
   if(root.DeerEffects.active||root.document?.querySelector?.("dialog[open]")){resultTimer=root.setTimeout(play,300);return}
   const done=()=>{if(stillCurrent()){renderResult(r);onDone()}};
   try{if(!root.DeerEffects.reward(r,done))done()}catch(e){console.error("報酬演出:",e);done()}
  }
  resultTimer=root.setTimeout(play,Math.max(0,delay));
 }
 function exportData(){return snapshot()}
 function download(){const b=new Blob([JSON.stringify(exportData(),null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="鹿人店_進行データ.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 root.DeerProgress={INITIAL,ORDER,COST,REFUND,THEMES,COSTUMES,costumeAllowed,activeCostume,equipCostume,portrait,resetAll,generation,setDevUnlock,activeTheme,themeAllowed,get devUnlock(){return dev},equip,cardArt,sweetsArt,applyTheme,pool,allowed,reward,rankFor,claim,begin,finish,present,rewardPending,draw,uid,showResult,holdPresentation,exportData,importData,validate,download,refresh,get storageOK(){return storageOK}};
 if(root.addEventListener){root.addEventListener("storage",e=>{if(e.key===KEY||e.key===RESET_KEY){reload();refresh()}else if(e.key===DEV_KEY||e.key===DEV_THEME||e.key===DEV_COSTUME){reloadDev();refresh()}});root.addEventListener("pageshow",()=>{if(storageOK)reload();reloadDev();refresh()});}
 applyTheme();if(root.document?.addEventListener)document.addEventListener("DOMContentLoaded",refresh);
})(globalThis);
