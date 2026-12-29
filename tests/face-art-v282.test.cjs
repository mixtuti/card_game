"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict"),{pathToFileURL,fileURLToPath}=require("node:url");
const root=path.resolve(__dirname,".."),store=new Map(),styles=new Map(),images=["j","q","k","joker"].map(face=>({dataset:{cardFace:face},setAttribute(k,v){this[k]=v}}));
const doc={baseURI:pathToFileURL(path.join(root,"poker.html")).href,documentElement:{dataset:{},style:{setProperty:(k,v)=>styles.set(k,v)}},querySelectorAll:s=>s==="img[data-card-face]"?images:[]};
const ctx=vm.createContext({console,assert,URL,document:doc,styles,images,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},fileExists:u=>fs.existsSync(fileURLToPath(new URL(u,doc.baseURI))),assetExists:p=>fs.existsSync(path.join(root,p)),setTimeout:()=>1,clearTimeout(){}});
for(const f of ["config.js","progress.js","debug-poker-adapter.js","poker.js","game.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});
vm.runInContext(`
state={spectator:false,phase:"draw",selected:new Set()};
const P=DeerProgress,rankFaces=[[11,"j"],[12,"q"],[13,"k"],[15,"joker"]];
function check(){
 for(const [rank,face] of rankFaces){
  const c={r:rank,s:"♥",id:"♥"+rank},src=P.cardArt(face);
  // 手札、公開カード、ジョーカー、看破などが共通の実画像を利用する。
  const markup=facePicture(c);
  assert.ok(markup.startsWith("<img "));assert.ok(markup.includes('src="'+src+'"'));assert.ok(fileExists(src));
  assert.ok(cardMini(c,true).includes('src="'+src+'"'));
  assert.ok(cardLarge(c,0).includes('src="'+src+'"'));
  assert.ok(images.find(i=>i.dataset.cardFace===face).src===src);
  if(rank!==15){const prop=styles.get("--face-"+rank);const url=prop.slice(5,-2);assert.ok(url.startsWith("file:"));assert.ok(fileExists(url))}
 }
}
check();
P.setDevUnlock(true);for(const theme of Object.keys(P.THEMES)){assert.ok(P.equip(theme));check()}
P.setDevUnlock(false);assert.equal(P.activeTheme(),"standard");check();
console.log("全9絵柄のJ/Q/K・ジョーカー：実画像URL・公開札・CSS変数・仮解放復元 OK");
`,ctx);
