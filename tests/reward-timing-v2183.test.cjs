"use strict";
// 実際の進捗・演出・収集画面スクリプトを仮想DOM/仮想時間に接続する回帰テスト。
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
let now=0,id=0,openDialog=false;const timers=new Map(),storage=new Map(),events={};
const setTimeoutMock=(fn,ms=0)=>{timers.set(++id,{at:now+ms,fn});return id};
const clearTimeoutMock=id=>timers.delete(id);
function advance(ms){const end=now+ms;while(true){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn()}now=end}
class Node{
 constructor(tag="div"){this.tagName=tag.toUpperCase();this.children=[];this.parentElement=null;this.className="";this.dataset={};this.style={setProperty(){}};this.hidden=false;this.disabled=false;this.inert=false;this._text="";this.classList={contains:c=>this.className.split(/\s+/).includes(c),add:c=>{if(!this.classList.contains(c))this.className+=" "+c},remove:c=>{this.className=this.className.split(/\s+/).filter(x=>x!==c).join(" ")}}}
 append(...xs){for(const x of xs){x.parentElement=this;this.children.push(x)}}replaceChildren(...xs){this.children=[];this._text="";this.append(...xs)}insertBefore(x,b){x.parentElement=this;this.children.splice(this.children.indexOf(b),0,x)}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this)}get textContent(){return this._text+this.children.map(c=>c.textContent).join("|")}set textContent(s){this._text=String(s);this.children=[]}
 addEventListener(k,fn){this[k]=fn}setAttribute(k,v){this[k]=v}focus(){}click(){if(!this.disabled)this.onclick?.()}querySelectorAll(sel){return this.children.flatMap(x=>[...(sel.startsWith(".")?x.classList.contains(sel.slice(1))?[x]:[]:x.tagName===sel.toUpperCase()?[x]:[]),...x.querySelectorAll(sel)])}querySelector(s){return this.querySelectorAll(s)[0]||null}
}
const body=new Node("body"),main=new Node("main");body.append(main);const nodes=new Map();
for(const n of ["draw","drawResult","drawNote","saveStats","collectionGrid","themeGrid","costumeGrid","drawHistory","resetAll","resetPhrase","resetConfirm","resetCancel","resetDialog","saveExport","saveImport","saveMessage","coins","count","result","warning"]){const node=new Node(n==="draw"?"button":"div");nodes.set(n,node);main.append(node)}
const doc={body,documentElement:new Node("html"),getElementById:n=>nodes.get(n),querySelectorAll:s=>({"[data-progress-coins]":[nodes.get("coins")],"[data-progress-count]":[nodes.get("count")],"[data-progress-result]":[nodes.get("result")],"[data-progress-warning]":[nodes.get("warning")]}[s]||[]),querySelector:s=>s==="dialog[open]"&&openDialog?{}:null,createElement:n=>new Node(n),addEventListener(){}};
const context=vm.createContext({console,assert,document:doc,window:{addEventListener(k,f){events[k]=f}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout:setTimeoutMock,clearTimeout:clearTimeoutMock,requestAnimationFrame:f=>setTimeoutMock(()=>f(now),16),cancelAnimationFrame:clearTimeoutMock,performance:{now:()=>now},matchMedia:()=>({matches:false}),advance,events,byId:n=>nodes.get(n),box:()=>body.querySelector(".deer-cinema"),openRule:on=>{openDialog=on}});
for(const name of ["config","progress","reward-effects","progress-ui"])vm.runInContext(fs.readFileSync(path.join(root,"js",name+".js"),"utf8"),context,{filename:name});
vm.runInContext(`
const players=[{name:"天禄",points:20,hand:[]},{name:"辟邪",points:10,hand:[{}]},{name:"四不像",points:0,hand:[{},{}]}],get=byId;
for(const game of ["poker","df","seven","bridge","snack","sweets","blackjack"]){
 const m={};P.begin(m,game,true);const before=P.exportData().coins;
 assert.equal(P.finish(m,players,[0],false),null);
 assert.equal(P.finish(m,players,[0],true).coins,100);
 assert.equal(P.exportData().coins,before+100,"save immediately");
 advance(5000);assert.equal(DeerEffects.active,false,"not during skills or result preparation");
 assert.equal(P.present(m),true);assert.equal(P.present(m),false,"schedule once");
 advance(2499);assert.equal(DeerEffects.active,false);
 advance(1);assert.equal(DeerEffects.active,true);assert.equal(get("result").hidden,true);
 box().querySelector(".cinema-button").click();assert.equal(DeerEffects.active,false);assert.match(get("result").textContent,/100 コイン/);
}
let current=true;const m={};P.begin(m,"poker");P.finish(m,players,[0],true);P.present(m,()=>current);current=false;advance(3000);assert.equal(DeerEffects.active,false,"navigation cancels only display");
assert.equal(P.exportData().coins,800);
const m2={};P.begin(m2,"poker");P.finish(m2,players,[0],true);P.present(m2);openRule(true);advance(4000);assert.equal(DeerEffects.active,false,"do not obscure a modal");openRule(false);advance(300);assert.ok(DeerEffects.active);box().querySelector(".cinema-button").click();
console.log("seven games: finish saves, present waits, dialog gate, cancellation, duplicate prevention OK");
P.importData({...P.exportData(),coins:3000});renderCollection();
function testDraw(chance,kind,skip=false){
 const dBefore=P.exportData(),oldCount=get("count").textContent,oldGrid=get("collectionGrid").textContent,oldTheme=get("themeGrid").textContent,oldStats=get("saveStats").textContent,oldCoins=get("coins").textContent;
 Math.random=()=>chance;get("draw").click();assert.equal(DeerEffects.active,true);const saved=P.exportData();assert.equal(saved.coins,dBefore.coins-200);assert.equal(saved.draws,dBefore.draws+1);
 assert.equal(get("drawResult").textContent,"");assert.equal(box().dataset.kind,undefined);assert.equal(box().querySelector(".cinema-art"),null);
 get("draw").click();assert.equal(P.exportData().draws,saved.draws,"no double draw");
 events.storage?.();events.pageshow?.();P.refresh();assert.equal(get("count").textContent,oldCount);assert.equal(get("collectionGrid").textContent,oldGrid);assert.equal(get("themeGrid").textContent,oldTheme);assert.equal(get("saveStats").textContent,oldStats);assert.equal(get("coins").textContent,oldCoins);
 if(skip)box().querySelector(".cinema-button").click();else{advance(2899);assert.equal(box().dataset.kind,undefined);advance(1)}
 assert.equal(box().dataset.kind,kind);assert.ok(box().querySelector(".cinema-art"));assert.equal(get("drawResult").textContent,"");assert.equal(get("collectionGrid").textContent,oldGrid);
 box().querySelector(".cinema-button").click();assert.equal(DeerEffects.active,false);assert.notEqual(get("drawResult").textContent,"");assert.notEqual(get("saveStats").textContent,oldStats);assert.notEqual(get("coins").textContent,oldCoins);
 if(kind==="character")assert.notEqual(get("collectionGrid").textContent,oldGrid);
 if(kind==="theme")assert.notEqual(get("themeGrid").textContent,oldTheme);
}
testDraw(.01,"character");testDraw(.75,"theme");testDraw(.85,"costume");testDraw(.99,"miss",true);
console.log("gacha: character/theme/miss saved once, no result or count leak before reveal, skip and receipt OK");
`,context);
