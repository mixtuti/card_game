"use strict";
// 本編由来の実際のHTML・描画関数と通信公開状態を結合する回帰テスト。
// 軽量DOMスタブ：存在しないIDを勝手に作らない。タイマーは手動で進める。
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),voidTags=new Set(["input","img","br","hr","meta","link","area","source","wbr"]);
class Node {
 constructor(tag="div",attrs={}){this.tagName=tag.toUpperCase();this.id=attrs.id||"";this.className=attrs.class||"";this.dataset={};for(const [k,v] of Object.entries(attrs))if(k.startsWith("data-"))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;this.children=[];this.parentElement=null;this.style={setProperty(){}};this.hidden="hidden" in attrs;this.disabled="disabled" in attrs;this.open=false;this.value=attrs.value||"";this._text="";this._html="";this.classList={contains:c=>this.className.split(/\s+/).includes(c),add:(...c)=>this.className=[...new Set([...this.className.split(/\s+/).filter(Boolean),...c])].join(" "),remove:(...c)=>this.className=this.className.split(/\s+/).filter(x=>!c.includes(x)).join(" "),toggle:(c,b=!this.classList.contains(c))=>{b?this.classList.add(c):this.classList.remove(c);return b}}}
 append(...xs){for(const x of xs){x.parentElement=this;this.children.push(x)}}prepend(x){x.parentElement=this;this.children.unshift(x)}insertBefore(x,y){x.parentElement=this;this.children.splice(Math.max(0,this.children.indexOf(y)),0,x)}get firstChild(){return this.children[0]}replaceChildren(...xs){this.children=[];this.append(...xs)}remove(){const p=this.parentElement;if(p)p.children=p.children.filter(c=>c!==this);this.parentElement=null}
 set innerHTML(s){this._html=String(s);this.children=[];parse(this._html,this)}get innerHTML(){return this._html}set textContent(s){this._text=String(s);this.children=[]}get textContent(){return this._text||this.children.map(c=>c.textContent).join("")}insertAdjacentHTML(_,s){parse(s,this)}setAttribute(){}showModal(){this.open=true}close(){this.open=false}addEventListener(){}
 querySelectorAll(s){const match=n=>s.startsWith(".")?n.classList.contains(s.slice(1)):s.startsWith("#")?n.id===s.slice(1):n.tagName===s.toUpperCase();return this.children.flatMap(c=>[...(match(c)?[c]:[]),...c.querySelectorAll(s)])}querySelector(s){return this.querySelectorAll(s)[0]||null}
}
function parse(s,parent){const stack=[parent];for(const m of s.matchAll(/<\/?([a-z][\w-]*)\b([^>]*?)>/gi)){const tag=m[1].toLowerCase();if(m[0].startsWith("</")){if(stack.at(-1).tagName===tag.toUpperCase())stack.pop();continue}const attrs=Object.fromEntries([...m[2].matchAll(/([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g)].map(a=>[a[1],a[2]??a[3]??a[4]??""]));const n=new Node(tag,attrs);stack.at(-1).append(n);if(!voidTags.has(tag)&&!m[0].endsWith("/>"))stack.push(n)}}
const css=fs.readFileSync(path.join(root,"css/lan-v218.css"),"utf8");
assert.match(css,/\.lan-native-grid \.avatar\{[^}]*overflow:hidden/);
assert.match(css,/\.lan-native-grid \.avatar>img\{[^}]*max-width:100%[^}]*max-height:100%/);
const doc=new Node("document");parse(fs.readFileSync(path.join(root,"lan.html"),"utf8").split("<script")[0],doc);
let timerId=0;const timers=new Map(), document={getElementById:id=>doc.querySelector("#"+id),createElement:t=>new Node(t),addEventListener(){},querySelector:s=>doc.querySelector(s),querySelectorAll:s=>doc.querySelectorAll(s)};
const ctx=vm.createContext({assert,console,document,setTimeout(f){timers.set(++timerId,f);return timerId},clearTimeout(id){timers.delete(id)},flushEffects(){for(let i=0;timers.size&&i<100;i++){const [id,f]=timers.entries().next().value;timers.delete(id);f()}},connected:true,pending:false,role:"host",selected:[],shownActions:[],escLan:s=>String(s??""),doAction(){},query(){},lanNextRound(){},lanSelectCard(){},lanUpdateSelection(){}});
for(const f of ["config","poker","debug-poker-adapter","game","common-ui",...["daifugo","seven","bridge","snack","sweets","blackjack"].flatMap(x=>[x+"/skills",x+"/engine"]),"card-renderers","mobile-ui","lan-engine","lan-layouts","lan-native-view"])vm.runInContext(fs.readFileSync(path.join(root,"js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
for(const [id,conf] of Object.entries(LAN_GAMES)){
 const m=new LanMatch(id,NAMES.slice(0,conf.size),{rounds:id==="snack"?7:2,skills:true,bonds:true});
 let n=0;while(!m.finished){assert.ok(++n<3000);for(let seat=0;seat<2;seat++){const v=JSON.parse(JSON.stringify(m.snapshot(seat)));v.cutins=true;shownActions=v.actions;role=seat?"guest":"host";try{lanNativeRender(v);
   // アイコン画像を持つ通常のavatarに寸法・丸枠用クラスがあること（全7ゲーム・両席）。
   for(const av of lnEl("lanNativeMount").querySelectorAll(".avatar"))if(av.querySelector("img"))assert.ok(av.classList.contains("portrait-avatar"),id+" unbounded avatar "+av.id);
   if(id==="poker"){const av=lnEl("playerAvatar");assert.ok(av.classList.contains("portrait-avatar"));assert.ok(av.querySelector("img"))}
   lanQueueEffects(v);flushEffects();assert.ok(!lnEl("lanCutinDialog").open);assert.ok(lnEl("lanNativeFlash").hidden);if(v.result&&seat===0&&!v.finished)assert.ok(lnEl(LAN_NATIVE_IDS[id].controls).children.some(b=>b.textContent==="次の局へ"));}catch(e){throw Error(id+" "+v.phase+" seat "+seat+": "+e.stack)}}if(m.result)assert.ok(m.next());else assert.notEqual(m.cpu(),false);m.step();if(id!=="poker"&&Array.isArray(m.g.events))m.g.events.length=0}
 console.log(id+" native public view",n*2,"snapshots");
}
const m=new LanMatch("poker",NAMES.slice(0,4),{rounds:2,skills:true});const v=m.snapshot(0);v.cutins=true;lanNativeRender(v);
v.events=[{eventId:"regression",name:"天禄",title:"食いしん坊",message:"おやつ -1点",kind:""}];lanQueueEffects(v);assert.ok(lnEl("lanCutinDialog").open);flushEffects();assert.ok(!lnEl("lanCutinDialog").open);lanQueueEffects(v);assert.ok(!lnEl("lanCutinDialog").open,"same event must not reopen");
v.events.push({eventId:"rule",name:"",title:"特別な効果",message:"テスト",kind:"rule-eight"});lanQueueEffects(v);assert.equal(lnEl("lanNativeFlash").hidden,false);lnEl("lanNativeFlashSkip").onclick();assert.equal(lnEl("lanNativeFlash").hidden,true);
console.log("portrait-avatar / persistent 食いしん坊 / rule flash timeout and skip OK");
`,ctx);
