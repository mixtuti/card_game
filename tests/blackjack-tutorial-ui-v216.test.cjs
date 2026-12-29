"use strict";
// 実際のBJ画面のボタンハンドラーを操作する。固定配牌・不正操作・精算まで。
const fs=require("fs"),vm=require("vm"),assert=require("assert/strict"),path=require("path");
const read=f=>fs.readFileSync(path.join(__dirname,"../",f),"utf8"),html=read("blackjack.html");
function node(tag="div"){let raw="",label="";return {tag,value:"",checked:true,hidden:false,open:false,disabled:false,children:[],dataset:{},style:{},classList:{add(){},remove(){},toggle(){}},set innerHTML(v){raw=v;this.children=[]},get innerHTML(){return raw},set textContent(v){label=v;this.children=[]},get textContent(){return label},append(...children){this.children.push(...children)},querySelectorAll(q){return this.children.flatMap(c=>[...(c.tag===q?[c]:[]),...c.querySelectorAll(q)])},querySelector(q){return this.querySelectorAll(q)[0]||null},showModal(){this.open=true},close(){this.open=false},addEventListener(){}}}
for(const id of ["basic","split","insurance","surrender","skill","dealer"]){
 const nodes=new Map();for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],node());
 for(const [key,v] of Object.entries({bjRounds:"5",bjRole:"4",bjSpeed:"1"}))nodes.get(key).value=v;
 for(const key of ["bjCutins","bjEffects","bjRandomPlayer"])nodes.get(key).checked=false;
 const ctx=vm.createContext({console,assert,nodes,id,URLSearchParams,document:{getElementById:k=>nodes.get(k),addEventListener(){},createElement:node},location:{hash:"",search:"?tutorial=1&lesson="+id},window:{scrollTo(){}},confirm:()=>true,alert:()=>{throw Error("unexpected alert")},setTimeout(){return 0},clearTimeout(){}});
 for(const f of ["config","tutorial-mode","blackjack/skills","blackjack/engine","common-ui","blackjack/ui","blackjack/tutorial"])vm.runInContext(read("js/"+f+".js"),ctx,{filename:f});
 vm.runInContext(`assert.ok(BJTutorial.active);const lesson=BJ_LESSONS[id],controls=nodes.get("bjControls"),next=nodes.get("bjTutorialNext");
 for(const s of lesson.steps){assert.equal(bjGame.phase,s.phase);assert.equal(bjGame.turn,s.seat);
  if(s.seat!==0){assert.equal(next.hidden,false);next.onclick();continue}
  assert.equal(next.hidden,true);const b=controls.querySelectorAll("button").find(b=>b.textContent===s.label);assert.ok(b&&!b.disabled,id+" "+s.label);
  if(s.method==="double"){controls.querySelector("select").value="1";b.onclick();assert.equal(bjGame.phase,"player");assert.ok(nodes.get("bjTutorialError").textContent.includes("4点"));controls.querySelector("select").value="4"}
  b.onclick();assert.equal(nodes.get("bjTutorialError").textContent,"");
 }
 assert.equal(bjGame.phase,"result");assert.equal(bjGame.finished,true);assert.equal(nodes.get("bjTutorialDone").hidden,false);assert.ok(nodes.get("bjTutorialStatus").textContent.includes("練習完了"));assert.ok(nodes.get("bjResult").innerHTML.includes("優勝"));console.log(id+" UI complete");`,ctx);
}
