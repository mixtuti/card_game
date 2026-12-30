"use strict";
// 各ゲームの実際の演出終了・進行関数を実行し、最後のカットイン→再描画→報酬予約の順序を検証。
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../js");
function extract(file,name){
 const s=fs.readFileSync(path.join(root,file),"utf8"),start=s.indexOf("function "+name+"(");assert.ok(start>=0,name);
 const first=s.indexOf("{",start);let depth=0,quote=null,escape=false;
 for(let i=first;i<s.length;i++){const c=s[i];if(quote){if(escape)escape=false;else if(c==="\\")escape=true;else if(c===quote)quote=null;continue}if(c==='"'||c==="'"||c==="`"){quote=c;continue}if(c==="{")depth++;else if(c==="}"&&!--depth)return s.slice(start,i+1)}
 throw Error(name+" extraction");
}
const rows=[
 ["daifugo","scheduleDF","showNextCutin","dfGame","cutActive","cutQueue","renderDF","paused","dfTimer","cutTimer","watch"],
 ["seven","sSchedule","sNextCut","sg","sCutActive","sQueue","sRender","sPaused","sTimer","sCutTimer","sWatch"],
 ["bridge","brSchedule","brNextCut","brGame","brCutActive","brCutQueue","brRender","brPaused","brTimer","brCutTimer","brWatch"],
 ["snack","snSchedule","snNextCut","snGame","snCutActive","snCutQueue","snRender","snPaused","snTimer","snCutTimer","snWatch"],
 ["sweets","ctSchedule","ctNextCut","ctGame","ctCutOpen","ctQueue","ctRender",null,"ctTimer","ctCutTimer",null],
 ["blackjack","bjSchedule","bjNextCut","bjGame","bjCutActive","bjQueue","bjRender","bjPaused","bjTimer","bjCutTimer","bjWatch"]
];
for(const [game,schedule,next,state,active,queue,render,paused,timer,cutTimer,watch] of rows){
 const g={phase:"result",finished:true,players:[]},order=[];
 const locals={[state]:g,[active]:true,[queue]:[],[render]:()=>order.push("result drawn"),[timer]:null,[cutTimer]:null};if(paused)locals[paused]=false;if(watch)locals[watch]=false;
 const c=vm.createContext({...locals,assert,gameClearTimeout(){},gameTimeout(){throw Error("no CPU after final")},gamePaused:()=>false,hideRuleFlash(){},closeGameCutin(){order.push("cutin closed")},$df:()=>({open:false}),$7:()=>({open:false}),br$:()=>({}),sn$:()=>({}),ct$:()=>({}),$bj:()=>({})});
 c.DeerProgress={present(engine,valid){assert.equal(engine,g);assert.ok(valid());assert.equal(c[active],false);assert.ok(order.includes("result drawn"));order.push("reward scheduled")}};
 for(const f of [schedule,next])vm.runInContext(extract(game+"/ui.js",f),c);
 vm.runInContext(schedule+"()",c);assert.deepEqual(order,[],"no reward while effect active: "+game);
 vm.runInContext(next+"()",c);assert.deepEqual(order,["cutin closed","result drawn","reward scheduled"],game);
 c[state]=null;assert.equal(c[state],null);console.log(game,"effect closing → render → reward OK");
}
// ポーカーはラウンド結果の時点ではなく、最終結果ページを表示するnextRoundで予約する。
{
 const state={phase:"result",round:3,players:[{name:"天禄",points:20},{name:"辟邪",points:10}]},order=[];
 const c=vm.createContext({state,clearPhaseTimer(){},clearCutins(){order.push("cutins closed")},shouldFinish:()=>true,render(){assert.equal(state.phase,"finish");order.push("final drawn")},DeerProgress:{present(g,valid){assert.equal(g,state);assert.ok(valid());order.push("reward scheduled")}}});
 vm.runInContext(extract("game.js","nextRound"),c);assert.deepEqual(order,[]);vm.runInContext("nextRound()",c);
 assert.deepEqual(order,["cutins closed","final drawn","reward scheduled"]);console.log("poker: final results after final-round skills OK");
}
// LAN：両席の最終表示時、未処理キューまたは表示中の演出が残っている限り報酬を出さない。
for(const seat of [0,1]){
 const view={matchId:"lan",seat,finished:true,result:true},order=[];
 const c=vm.createContext({view,lanPendingReward:{key:"lan-"+seat,r:{coins:100}},lanFxBusy:true,lanFxQueue:[{}],DeerProgress:{showResult(r,o){assert.ok(o.valid());assert.equal(r.coins,100);order.push("reward scheduled")}}});
 vm.runInContext(extract("lan-room.js","lanMaybePresentReward"),c);vm.runInContext("lanMaybePresentReward()",c);assert.deepEqual(order,[]);
 c.lanFxBusy=false;vm.runInContext("lanMaybePresentReward()",c);assert.deepEqual(order,[]);
 c.lanFxQueue=[];vm.runInContext("lanMaybePresentReward();lanMaybePresentReward()",c);assert.deepEqual(order,["reward scheduled"]);
 console.log("LAN seat",seat,"queued effects first / no duplicate OK");
}
