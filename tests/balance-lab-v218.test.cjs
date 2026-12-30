"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert/strict");
const store=new Map([["deer-shop.balance.v1",JSON.stringify({"poker/天禄/win":9,"poker/天禄/cost":3,"poker/金角 & 银角/silver":5,"seven/天禄/charges":4,"snack/天禄/win5":8})]]);
const ctx=vm.createContext({console,assert,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});
for(const f of ["balance-lab","config","progress",...["daifugo","seven","bridge","snack","sweets","blackjack"].map(g=>g+"/skills")])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f+".js"),"utf8"),ctx,{filename:f});
vm.runInContext(String.raw`
assert.equal(PK_TUNE.tianWin,9);let delta=0;SKILLS["天禄"].onSettlement({won:true,change(n){delta+=n}});SKILLS["天禄"].onRoundEnd({change(n){delta+=n}});assert.equal(delta,6);assert.match(SKILLS["天禄"].desc,/\+9点/);assert.equal(siblingBonus("poker",2,false),5);assert.match(siblingEffectText("poker",2),/\+5点/);assert.equal(S7_SKILLS["天禄"].charges,4);assert.equal(SN_SKILLS["天禄"].winBonusBySize[5],8);assert.equal(DeerProgress.claim("adjust",1,5),null);assert.ok(BalanceLab.registry.size>100);assert.throws(()=>BalanceLab.setData({version:1,values:{"poker/天禄/win":999}}));assert.ok(BalanceLab.reset());assert.equal(BalanceLab.active,false);assert.deepEqual(BalanceLab.exportData().values,{});console.log("Balance parameters",BalanceLab.registry.size,"actual scoring, charge, display, reward exclusion, bounds, reset OK");
`,ctx);
