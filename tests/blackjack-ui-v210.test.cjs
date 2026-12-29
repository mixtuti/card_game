"use strict";
// DOMの最小スタブで操作・非公開札の表示・交代・終了までを確認。実ブラウザの見た目は対象外。
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"../blackjack.html"),"utf8"),nodes=new Map(),timers=new Map();let serial=0;
function node(){return {value:"",checked:true,open:false,hidden:false,innerHTML:"",textContent:"",disabled:false,style:{},children:[],dataset:{},classList:{add(){},remove(){},toggle(){}},append(b){this.children.push(b)},showModal(){this.open=true},close(){this.open=false},addEventListener(){}}}
for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],node());
for(const [id,value] of Object.entries({bjRounds:"5",bjRole:"4",bjSpeed:"1"}))nodes.get(id).value=value;
nodes.get("bjCutins").checked=false;nodes.get("bjEffects").checked=false;nodes.get("bjRandomPlayer").checked=false;
const ctx=vm.createContext({console,assert,nodes,document:{getElementById:id=>nodes.get(id),addEventListener(){},createElement:node},location:{hash:""},window:{scrollTo(){}},confirm:()=>true,alert:()=>{throw Error("unexpected alert")},setTimeout(fn){timers.set(++serial,fn);return serial},clearTimeout(id){timers.delete(id)}});
for(const f of ["config","blackjack/skills","blackjack/engine","common-ui","blackjack/ui"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(`
assert.ok(nodes.get("bjRoster").innerHTML.includes("天禄"));
assert.ok(nodes.get("bjCatalog").innerHTML.includes("ディーラー"));
bjStart();assert.equal(bjGame.turn,0);assert.equal(bjGame.dealerIndex,4);assert.equal(bjCanAct(),true);
assert.ok(bjGame.bet(2));while(bjGame.phase==="bet")bjGame.bet(2);bjRender();
if(!bjGame.revealed){const second=bjLabel(bjGame.dealer.hand[1]);assert.ok(nodes.get("bjDealer").innerHTML.includes("伏せ札"));assert.ok(!nodes.get("bjDealer").innerHTML.includes('aria-label="'+second+'"'))}
let count=0;while(!bjGame.finished){if(++count>1000)throw Error("UI match stall");assert.ok(bjGame.phase==="result"?bjGame.nextRound():bjGame.cpu());bjUpdate()}
assert.ok(nodes.get("bjResult").innerHTML.includes("優勝"));assert.ok(bjGame.history.some(r=>r.dealer===0));bjExit();assert.equal(bjGame,null);
console.log("blackjack setup, hole card, player/dealer rotation and final result UI OK");
`,ctx);
