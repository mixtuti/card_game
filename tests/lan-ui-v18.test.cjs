const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const nodes={};
function node(){return {value:"",textContent:"",innerHTML:"",disabled:false,checked:true,children:[],classList:{toggle(){}},replaceChildren(...a){this.children=a},querySelectorAll(){return []},addEventListener(){}}}
const document={getElementById(id){return nodes[id]??=node()},createElement:node,addEventListener(){}};
const ctx=vm.createContext({document,console,assert,setTimeout:()=>1,clearTimeout(){},confirm:()=>true});
for(const f of ["config.js","mobile-ui.js","common-ui.js","seven/skills.js","seven/engine.js","lan.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
vm.runInContext(`(()=>{
 connected=true;role="host";game=new SevenGame(["福仔","翔太","核桃","美美","谛听"],{rounds:3,skills:true,bonds:true,joker:true});game.turn=0;stateView=lanSnapshot(game,0,2);renderGame();
 assert(lan$("lanScores").innerHTML.includes("福仔"));assert(lan$("lanSkillsList").innerHTML.includes("福を呼ぶ便り")&&lan$("lanSkillsList").innerHTML.includes("小さな友の絆"));assert(lan$("lanBoard").innerHTML.includes("s7-slot"));assert(lan$("lanGameStatus").textContent.includes("神獣バトル"));
 game.turn=4;game.player.uses=2;game.player.activeUsed=false;stateView=lanSnapshot(game,4,3);renderGame();assert(!lan$("lanSkill").disabled);lan$("lanSkill").onclick();assert(lan$("lanChoices").children.length>0);
 stateView=lanSnapshot(game,0,3);choiceType=null;renderGame();assert(lan$("lanSkill").disabled&&lan$("lanPass").disabled);
 // 手札と盤面双方で穷奇の絵柄を表示し、実物札が交換すると消える。
 const owner=game.players.find(p=>p.hand.some(c=>c.joker));game.turn=owner.i;stateView=lanSnapshot(game,owner.i,4);renderGame();
 assert(lan$("lanHand").innerHTML.includes("assets/cards/joker.webp"));
 const slot=game.jokerTargets().find(c=>!owner.hand.some(x=>x.id===c.id))||game.jokerTargets()[0];assert(game.play(owner.hand.find(c=>c.joker),false,slot.id));
 stateView=lanSnapshot(game,0,5);renderGame();assert(lan$("lanBoard").innerHTML.includes("assets/cards/joker.webp")&&lan$("lanBoard").innerHTML.includes("s7-joker-label"));
 const real=game.players.find(p=>p.hand.some(c=>c.id===slot.id));game.turn=real.i;assert(game.play(real.hand.find(c=>c.id===slot.id)));
 stateView=lanSnapshot(game,0,6);renderGame();assert(!lan$("lanBoard").innerHTML.includes("joker-slot"));
 // 終局の合計点優勝者と局1位を分離。
 game.phase="result";game.round=3;game.finish=[1,0,2,3,4];game.players[0].points=15;game.players[1].points=9;stateView=lanSnapshot(game,0,4);renderGame();assert(lan$("lanResult").innerHTML.includes("総合優勝！")&&lan$("lanResult").innerHTML.includes("最終局1位：翔太"));
 // ホストの開始操作でも、2人の指定を維持して重み付きでCPU3名を抽選する。
 ownName="美美";remoteName="天禄";lan$("lanRounds").value="3";lan$("lanSkills").checked=lan$("lanBonds").checked=lan$("lanPartner").checked=true;
 let seed=183,yes=0;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<48;i++){lan$("lanStart").onclick();const ps=game.players;
  assert(ps[0].name==="美美"&&ps[1].name==="天禄"&&new Set(ps.map(p=>p.name)).size===5);
  const has=ps.some(p=>p.name==="核桃");assert(lan$("lanBondStatus").innerHTML.includes("双尾と幻狐")===has);if(has)yes++;
 }assert(yes>0&&yes<48);
})()`,ctx);
console.log("通信UI：公開盤面・複数連携・ランキング・看破対象選択・手番制御・総合優勝表示 OK");
