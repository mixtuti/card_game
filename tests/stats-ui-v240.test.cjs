"use strict";
// Browser-independent wiring test for dashboard controls (not a visual browser test).
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const html=fs.readFileSync(path.join(__dirname,"../stats.html"),"utf8"),nodes=new Map();
function node(value=""){let inner="";return {value,checked:false,hidden:false,disabled:false,textContent:"",dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this[k]=v},showModal(){this.open=true},close(){this.open=false},get innerHTML(){return inner},set innerHTML(v){inner=String(v);if(this.isSelect&&!this.options.some(x=>x.value===this.value))this.value=this.options[0]?.value||""},get options(){return [...inner.matchAll(/<option value="([^"]*)"/g)].map(x=>({value:x[1]}))}}}
for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],node());
for(const m of html.matchAll(/<select id="([^"]+)"[^>]*>(.*?)<\/select>/gs)){const n=nodes.get(m[1]);n.isSelect=true;n.innerHTML=m[2]}
for(const [k,v] of Object.entries({debugTrials:"2",debugSeed:"1234",charFilter:"",debugSearch:""}))nodes.get(k).value=v;
for(const id of ["debugSkills","debugBonds","debugJoker","debugRaise","debugMultiplier","debugExchange","debugFall","debugStack","debugMulti","debugBjSurrender","debugBjInsurance","debugBjDouble","debugBjSplit"])nodes.get(id).checked=true;
const tabs=["overview","debug"].map(tab=>({...node(),dataset:{tab}}));const rules=[...html.matchAll(/data-games="([^"]+)"/g)].map(x=>({...node(),dataset:{games:x[1]}}));
const document={getElementById(id){if(nodes.has(id))return nodes.get(id);if(nodes.get("matchDetail").innerHTML.includes('id="'+id+'"')){nodes.set(id,node());return nodes.get(id)}return null},querySelectorAll(q){return q==="[data-tab]"?tabs:q==="[data-games]"?rules:[]}};
const storage=new Map(),ctx=vm.createContext({console,document,confirm:()=>true,setTimeout,clearTimeout,sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});
for(const file of ["config.js","stats-core.js","poker.js","debug-poker-adapter.js","game.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js","snack/skills.js","snack/engine.js","sweets/skills.js","sweets/engine.js","blackjack/skills.js","blackjack/engine.js","debug-runner.js","stats-ui.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",file),"utf8"),ctx,{filename:file});
(async()=>{
 tabs[1].onclick();assert.equal(nodes.get("statsOverview").hidden,true);assert.equal(nodes.get("statsDebug").hidden,false);
 const e={target:{closest:()=>({dataset:{name:"八斤"}})}};nodes.get("debugRoster").onclick(e);assert.match(nodes.get("debugSelected").textContent,/八斤/);
 await nodes.get("runDebug").onclick();assert.match(nodes.get("debugStatus").textContent,/完了：2 \/ 2試合/);assert.equal(vm.runInContext("GameStats.getRecords().length",ctx),2);
 tabs[0].onclick();assert.equal(nodes.get("kMatches").textContent,"2");assert.match(nodes.get("historyRows").innerHTML,/seed 1234/);assert.match(nodes.get("charRows").innerHTML,/八斤/);
 const id=vm.runInContext("GameStats.getRecords()[0].id",ctx);nodes.get("historyRows").onclick({target:{closest:()=>({dataset:{match:id}})}});assert.ok(nodes.get("matchDialog").open);assert.match(nodes.get("matchDetail").innerHTML,/第1局/);nodes.get("replaySettings").onclick();assert.equal(nodes.get("debugTrials").value,"1");assert.equal(nodes.get("debugSeed").value,"1234");
 await nodes.get("oneDebug").onclick();assert.equal(vm.runInContext("GameStats.getRecords().length",ctx),3);
 tabs[0].onclick();nodes.get("sourceFilter").value="play";nodes.get("sourceFilter").onchange();assert.equal(nodes.get("kMatches").textContent,"0");
 nodes.get("sourceFilter").value="debug";nodes.get("sourceFilter").onchange();assert.equal(nodes.get("kMatches").textContent,"3");
 const json=vm.runInContext("JSON.stringify(GameStats.exportData())",ctx);await nodes.get("importJson").onchange({target:{files:[{name:"sample.json",size:json.length,text:async()=>json}],value:"selected"}});assert.match(nodes.get("backupMessage").textContent,/重複3試合/);nodes.get("clearStats").onclick();assert.equal(nodes.get("kMatches").textContent,"0");assert.equal(vm.runInContext("GameStats.getRecords().length",ctx),0);
 console.log("統計UI：固定キャラ、連続テスト、再現設定、フィルター、詳細、JSON重複読み込み、消去 OK");
})().catch(e=>{console.error(e);process.exit(1)});
