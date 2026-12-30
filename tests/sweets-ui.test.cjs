"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),html=fs.readFileSync(path.join(root,"sweets.html"),"utf8"),nodes=new Map(),timers=new Map();let tid=0;
function node(){const classes=new Set(),events={};return {value:"",checked:false,open:false,textContent:"",innerHTML:"",style:{},dataset:{},classList:{add(x){classes.add(x)},remove(x){classes.delete(x)},contains(x){return classes.has(x)},toggle(x,v){v??=!classes.has(x);v?classes.add(x):classes.delete(x)}},setAttribute(){},querySelectorAll(){return []},querySelector(){return null},addEventListener(k,f){events[k]=f},showModal(){this.open=true},close(){this.open=false;events.close?.()}}}
for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],node());
for(const id of ["ctSkills","ctBonds","ctPriority","ctCutins"])nodes.get(id).checked=true;
Object.assign(nodes.get("ctSize"),{value:"5"});nodes.get("ctMode").value="watch";nodes.get("ctRoundCount").value="3";nodes.get("ctSpeed").value="1";
const rules=[...html.matchAll(/data-rule="([^"]+)"([^>]*)/g)].map(m=>({dataset:{rule:m[1]},checked:m[2].includes("checked")}));
const document={getElementById(id){if(nodes.has(id))return nodes.get(id);if([...nodes.values()].some(n=>n.innerHTML.includes('id="'+id+'"'))){const n=node();n.value=n.innerHTML.includes("ctSkillChoice")?"0":"";nodes.set(id,n);return n}return null},querySelectorAll(s){return s==="[data-rule]"?rules:[]}};
const ctx=vm.createContext({document,console,assert,confirm:()=>true,turnPortrait:(n,l)=>n+" "+l,victoryPortraits:(ns,l)=>ns.join("・")+l,compactRoundRanking:()=>"<ranking>",setTimeout(fn){const id=++tid;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)},runTimer(){const [id,fn]=timers.entries().next().value||[];if(!fn)throw Error("no timer");timers.delete(id);fn()},timerCount(){return timers.size}});
for(const f of ["config.js","sweets/skills.js","common-ui.js","sweets/engine.js","card-renderers.js","sweets/ui.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});
vm.runInContext(`
const press=(act)=>({target:{closest:()=>({dataset:{act}})}});
ctPicked=["壮壮","荔枝","天禄","辟邪","核桃"];
ctStart();assert.equal(ctGame.players.length,5);assert.match(ct$("ctBondList").innerHTML,/騎士と花の約束/);assert.equal(ctGame.players[0].uses,3);
ct$("ctPause").onclick();assert.equal(timerCount(),0);ct$("ctPause").onclick();
let n=0;while(!ctGame.finished||ctCutOpen){assert.ok(n++<1500);runTimer()}assert.match(ct$("ctResult").innerHTML,/総合優勝/);ct$("ctQuit").onclick();assert.equal(timerCount(),0);
ct$("ctMode").value="local";ct$("ctSize").value="3";ctPicked=["美美","天禄","核桃"];ctPreviewName="美美";ctStart();assert.equal(ctGame.players.length,3);assert.equal(ct$("ctHand").innerHTML,"");assert.match(ct$("ctControls").innerHTML,/自分の手札を表示/);ctAction(press("reveal"));assert.match(ct$("ctHand").innerHTML,/data-card/);
const p=ctGame.player;ctSeatInfo((p.i+1)%3);assert.ok(gamePaused());assert.equal(timerCount(),0);assert.doesNotMatch(ct$("ctInfoBody").innerHTML,/data-card/);ct$("ctInfo").close();assert.equal(gamePaused(),false);
ctGame.begin((p.i+1)%3);ctAfter();assert.equal(ct$("ctHand").innerHTML,"");assert.match(ct$("ctControls").innerHTML,/自分の手札を表示/);ct$("ctQuit").onclick();
ct$("ctMode").value="human";ct$("ctSize").value="2";ctPicked=["美美"];ctStart();ctGame.begin(0);ctAfter();assert.match(ct$("ctHand").innerHTML,/data-card/);assert.equal(ctGame.player.name,"美美");const originalTop=ctGame.deck.at(-1).id,originalCount=ctGame.deck.length;ctSkillDialog();assert.ok(gamePaused());assert.match(ct$("ctInfoBody").innerHTML,/幻術・先読み/);ct$("ctSkillChoice").value="0";ct$("ctSkillConfirm").onclick();assert.equal(ctGame.players[0].intelCards.length,2);assert.equal(ctGame.deck.length,originalCount);assert.equal(ctGame.deck[0].id,originalTop);assert.equal(ctGame.players[0].uses,0);while(ctCutOpen)runTimer();assert.match(ct$("ctControls").innerHTML,/自分だけの調査結果/);ctAction(press("intel"));assert.match(ct$("ctInfoBody").innerHTML,/山札の先頭2枚/);ct$("ctInfo").close();ct$("ctQuit").onclick();
console.log("彩菓つなぎUI：選出・連携・観戦・停止・局終了・端末交代秘匿・情報ダイアログ・能力発動 OK")
`,ctx)
