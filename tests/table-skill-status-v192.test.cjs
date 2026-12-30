"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),ctx=vm.createContext({console,assert});
vm.runInContext(fs.readFileSync(path.join(root,"js/config.js"),"utf8"),ctx);
vm.runInContext(`(()=>{
 const pair={name:"金角 & 银角",uses:2};
 function row(game,round,enabled=true){return tableSkillStates([pair],game,round,enabled)[0]}
 for(const game of ["poker","seven","snack"]){
  assert.equal(row(game,1).title,"金角 担当");assert.equal(row(game,2).title,"银角 担当");
  assert.equal(row(game,1).theme,"gold");assert.equal(row(game,2).theme,"silver");
  assert.equal(turnSkillName(pair.name,game,1,true),"金角（担当）");assert.equal(turnSkillName(pair.name,game,2,true),"银角（担当）");
 }
 assert.equal(row("poker",1).text,"勝利で +3点");assert.equal(row("poker",2).text,"敗北で +2点");
 assert.match(row("seven",1).text,/赤札 ♥♦/);assert.match(row("seven",2).text,/黒札 ♠♣/);pair.uses=0;assert.match(row("seven",2).text,/使用済/);
 assert.equal(row("snack",1).text,"勝利で +2点");
 // 得点処理、状態表示、交代演出を同一の固定条件で検証。
 for(const [round,won,expected] of [[1,true,3],[1,false,0],[2,true,0],[2,false,2],[3,true,3],[4,false,2]]){
  let delta=0;SKILLS[pair.name].onSettlement({round,won,change:n=>delta+=n});
  assert.equal(delta,expected,"ポーカー担当の実得点");
  if(expected){assert.ok(row("poker",round).text.includes("+"+expected+"点"));
   if(round>1)assert.ok(siblingRotation("poker",round).message.includes("+"+expected+"点"))}
 }
 assert.ok(SKILLS[pair.name].desc.includes("敗北時+2点"));
 assert.equal(siblingRotation("poker",2).message,"今局は敗北時 +2点");
 assert.equal(siblingRotation("snack",2).message,"今局は取り合い敗北時 +1点");
 for(const [round,won,collision,expected] of [[1,true,false,2],[1,false,true,0],[2,true,false,0],[2,false,true,1],[2,false,false,0]])assert.equal(siblingBonus("snack",round,won,collision),expected);
assert.equal(row("snack",2).text,"取り合い敗北で +1点");
 for(const game of ["df","bridge"]){assert.equal(row(game,1).title,row(game,2).title);assert.match(row(game,1).title,/共通/);assert.equal(turnSkillName(pair.name,game,2,true),pair.name)}
 assert.equal(row("poker",1,false),undefined);assert.equal(turnSkillName(pair.name,"poker",1,false),pair.name);
 let p={name:"荔枝",readyRound:4};assert.match(tableSkillStates([p],"poker",2,true)[0].text,/第4局/);assert.equal(tableSkillStates([p],"poker",4,true).length,0);
 p={name:"荔枝",turnSerial:2,darkUntilTurn:4};assert.match(tableSkillStates([p],"seven",2,true)[0].text,/あと2手番/);p.turnSerial=4;assert.equal(tableSkillStates([p],"seven",2,true).length,0);
 p={name:"流星",stars:3};assert(tableSkillStates([p],"poker",1,true)[0].text.includes("+8点"));assert(tableSkillStates([p],"snack",1,true)[0].text.includes("+6点"));
 for(const [game,stars,expected] of [["poker",2,4],["poker",3,8],["snack",2,3],["snack",3,6]]){
  const p={name:"流星",stars};
  assert.equal(tableSkillStates([p],game,1,true)[0].text,"次の勝利で +"+expected+"点");
  if(game==="poker"){let delta=0;SKILLS[p.name].onSettlement({p,won:true,change:n=>delta+=n});assert.equal(delta,expected);assert.equal(p.stars,0)}
 }
 assert.match(tableSkillStates([{name:"吐宝鼠",gems:2}],"poker",1,true)[0].text,/追加1枚交換/);
 assert.match(tableSkillStates([{name:"狻猊",passes:2,uses:1}],"df",1,true)[0].text,/強い単体/);
 assert.equal(tableSkillStates([{name:"狻猊",passes:2,uses:0}],"df",1,true)[0].text,"今局使用済");
 assert.match(tableSkillStates([{name:"流星",starsDF:2,uses:1}],"df",1,true)[0].text,/追加捨て/);
 assert.match(row("bridge",1).text,/赤黒混合/);
 p={name:"梼杌",winStreak:3};assert(tableSkillStates([p],"poker",1,true)[0].text.includes("+4点"));
 const el={innerHTML:"",classList:{hidden:false,toggle(k,v){this.hidden=v}}};setGamePortraitPlayers([pair],1);
 renderTableSkillStates(el,[pair],"seven",1,true);assert.match(el.innerHTML,/金角 担当/);assert.match(el.innerHTML,/state-gold/);
 renderTableSkillStates(el,[pair],"seven",2,true);assert.match(el.innerHTML,/银角 担当/);assert.match(el.innerHTML,/state-silver/);assert(!el.classList.hidden);
 renderTableSkillStates(el,[pair],"seven",2,false);assert.equal(el.innerHTML,"");assert(el.classList.hidden);
 // Public state snapshot: no need for opponent hands. Out players and inactive poker seats are omitted.
 assert(tableSkillStates([{name:"流星",uses:1,suits:["♥","♦"]}],"seven",2,true)[0].title.includes("2/2"));
 assert.equal(tableSkillStates([{...pair,out:true}],"seven",1,true).length,0);
 assert.equal(tableSkillStates([{...pair,active:false}],"poker",1,true).length,0);
})()`,ctx);
for(const [file,id] of [["poker","poker"],["daifugo","df"],["seven","s7"],["bridge","br"],["snack","sn"]])assert(fs.readFileSync(path.join(root,file+".html"),"utf8").includes('id="'+id+'SkillStatus"'));
// LAN は本編のテンプレートを動的にマウントする。
for(const id of ["poker","df","s7","br","sn"])assert(fs.readFileSync(path.join(root,"js/lan-layouts.js"),"utf8").includes('id=\\"'+id+'SkillStatus\\"'));
console.log("担当交代・効果文・共通能力・黒化回復・公開カウンター・クラシック非表示・全ゲーム配置 OK");
