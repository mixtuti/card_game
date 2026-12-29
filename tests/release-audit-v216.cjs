"use strict";
// 固定のキャラ枠と種で全ゲームを通し、実装済みデバッグの物理札・進行・資金検査を利用。
const fs=require("fs"),vm=require("vm"),path=require("path"),assert=require("assert/strict");
const root=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,".."),count=Math.max(42,+(process.argv[3]||126)),cache=new Map(),ctx=vm.createContext({console,assert,count,sessionStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v)},document:{getElementById(){return null}},setTimeout(){throw Error("unexpected timer")},clearTimeout(){}});
for(const f of ["config","stats-core","poker","debug-poker-adapter","game","daifugo/skills","daifugo/engine","seven/skills","seven/engine","bridge/skills","bridge/engine","snack/skills","snack/engine","sweets/skills","sweets/engine","blackjack/skills","blackjack/engine","debug-runner"])vm.runInContext(fs.readFileSync(path.join(root,"js",f+".js"),"utf8"),ctx,{filename:f});
const result=vm.runInContext(`(()=>{
 const out={};for(const game of Object.keys(GameStats.GAMES)){
  GameStats.clear();GameStats.setBatch(true);let actions=0;
  for(let j=0;j<count;j++){const x=debugMatch({game,seed:216000+j,size:game==="poker"?4:5,rounds:game==="poker"?8:game==="blackjack"?10:3,roster:[NAMES[j%42]],skills:true,bonds:true,joker:!!(j%2),tunnel:!!(j%2),run:!!(j%3)});actions+=x.actions}
  GameStats.setBatch(false);const m=GameStats.getRecords(),s=GameStats.summary(m);
  assert.equal(s.completed,count,game);out[game]={matches:count,rounds:s.rounds,actions,abilities:s.abilities,characters:s.byCharacter};console.error(game,count,s.rounds,actions)
 }
 return out
})()`,ctx);
console.log(JSON.stringify(result,null,2));
