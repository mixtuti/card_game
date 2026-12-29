"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),store=new Map(),context=vm.createContext({console,assert,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},document:{querySelectorAll:()=>[],getElementById:()=>({checked:true})}});
for(const f of ["config.js","progress.js","stats-core.js","tutorial-data.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),context,{filename:f});
vm.runInContext(`
 const P=DeerProgress;
 assert.equal(P.INITIAL.join(","),"天禄,辟邪,四不像,兔爷,核桃,福仔,吐宝鼠,金角 & 银角");
 assert.equal(P.ORDER.length,42);assert.equal(P.pool().length,8);assert.equal(P.exportData().coins,0);
 for(let n=2;n<=8;n++){assert.equal(P.reward(1,n),100);assert.equal(P.reward(n,n),20);for(let i=1;i<=n;i++)assert.ok(P.reward(i,n)>=20)}
 for(let i=0;i<1000;i++){const names=rosterMatchSeats(["壮壮",randomPlayerChoice("random","美美")],5,i%2===0);assert.equal(names.length,5);assert.equal(new Set(names).size,5);assert.ok(names.every(P.allowed))}
 const players=[{name:"天禄",points:25,hand:[]},{name:"辟邪",points:10,hand:[{}]},{name:"四不像",points:4,hand:[{},{}]}];
 for(const game of ["poker","df","seven","bridge","snack","sweets"]){const m={};P.begin(m,game,true);P.finish(m,players,[0],false);assert.equal(P.finish(m,players,[0],true).coins,100);assert.equal(P.finish(m,players,[0],true),null)}
 const m={};P.begin(m,"poker",false);assert.equal(P.finish(m,players,[0],true),null);assert.equal(P.exportData().coins,600);
 const last={};P.begin(last,"df",true,2);assert.equal(P.finish(last,players,[0],true).coins,20);
 assert.equal(P.claim("test",null,3).coins,20);assert.equal(P.claim("test",null,3),null);
 const old=P.exportData();delete old.themes;delete old.theme;delete old.misses;P.importData(old);assert.equal(P.exportData().theme,"standard");
 const seed=P.exportData();seed.coins=2000;P.importData(seed);
 for(let i=1;i<=3;i++){const d=P.draw(()=>.99);assert.equal(d.kind,"miss");assert.equal(d.refund,0);assert.equal(P.exportData().misses,i)}
 assert.equal(P.exportData().pity,true);const n=P.draw(()=>.99);assert.equal(n.kind,"character");assert.equal(P.pool().length,9);assert.equal(P.exportData().pity,false);assert.ok(P.allowed(n.name));
 const t=P.draw(()=>.75);assert.equal(t.kind,"theme");assert.ok(P.exportData().themes.includes(t.theme));assert.ok(P.equip(t.theme));assert.ok(P.cardArt("j").startsWith("assets/icons/"));assert.equal(P.equip("not-existing"),false);assert.ok(P.equip("standard"));
 const save=P.exportData();assert.throws(()=>P.importData({...save,unlocked:[]}));assert.throws(()=>P.importData({...save,coins:-2}));assert.throws(()=>P.importData({...save,theme:"not-existing"}));P.importData(JSON.stringify(save));assert.equal(P.exportData().coins,1000);
 assert.equal(LIVE_TUTORIALS.games.length,6);assert.equal(LIVE_TUTORIALS.games.reduce((n,g)=>n+g.steps.length,0),31);
 console.log("進行：初期8・抽選1000回・報酬・空振り3回保証・絵柄解放・旧JSON移行・31操作 OK");
`,context);
