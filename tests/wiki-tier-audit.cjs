"use strict";
// Usage: node tests/balance-v250.cjs <v2.4.0 project> [count=120]
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
function setup(root){
 const cache=new Map(),ctx=vm.createContext({console,assert,sessionStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v)},document:{getElementById(){return null}},setTimeout(){throw Error("unexpected timer")},clearTimeout(){}});
 for(const f of ["config.js","stats-core.js","poker.js","debug-poker-adapter.js","game.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js","bridge/skills.js","bridge/engine.js","snack/skills.js","snack/engine.js","sweets/skills.js","sweets/engine.js","debug-runner.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});
 return ctx;
}
const ctx=setup(path.resolve(__dirname,".."));
const data=vm.runInContext(`(()=>{const out={};for(const game of Object.keys(GameStats.GAMES)){out[game]={};for(const skills of [true,false]){GameStats.clear();GameStats.setBatch(true);for(let j=0;j<420;j++){debugMatch({game,seed:93000+j,size:game==="poker"?4:5,rounds:game==="poker"?8:game==="snack"?7:game==="bridge"?1:3,roster:[NAMES[j%42]],skills,bonds:skills,joker:true});}const m=GameStats.getRecords();out[game][skills?"on":"off"]=GameStats.summary(m).byCharacter;out[game].matches=m.length;} }return out})()`,ctx);console.log(JSON.stringify(data));