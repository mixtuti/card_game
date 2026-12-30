"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert/strict");
const root=path.resolve(__dirname,".."),store=new Map(),styles=new Map(),doc={documentElement:{dataset:{},style:{setProperty:(k,v)=>styles.set(k,v)}},querySelectorAll:()=>[]};
const ctx=vm.createContext({console,assert,document:doc,exists:p=>fs.existsSync(path.join(root,p)),style:k=>styles.get(k),localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});
for(const f of ["config.js","progress.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});
vm.runInContext(`
 const P=DeerProgress,d=P.exportData();d.coins=100000;P.importData(d);
 for(const [id,t] of Object.entries(P.THEMES))for(const p of Object.values(t.art))assert.ok(exists(p),p);
 assert.equal(Object.keys(P.THEMES).length,9);assert.equal(P.equip("fortune"),false);
 const r=P.draw(()=>.75);assert.equal(r.kind,"theme");assert.ok(P.equip(r.theme));assert.equal(document.documentElement.dataset.deerTheme,r.theme);assert.ok(style("--face-11").includes("assets/icons/"));
 assert.ok(P.sweetsArt("skip","original").includes("assets/icons/"));assert.equal(P.cardArt("joker"),"assets/cards/joker.webp");
 const save=P.exportData();P.importData(JSON.stringify(save));assert.equal(P.exportData().theme,r.theme);assert.ok(P.equip("standard"));assert.equal(P.sweetsArt("skip","original"),"original");
 // 絵柄をすべて集める（同じ抽選値でも重複しない）、残り種類に90%が移る
 while(P.exportData().themes.length<9){assert.equal(P.draw(()=>.75).kind,"theme")}
 assert.equal(P.draw(()=>.75).kind,"character");
 while(P.pool().length<42){assert.equal(P.draw(()=>.5).kind,"character")}
 while(P.exportData().costumes.length<Object.keys(P.COSTUMES).length)assert.equal(P.draw(()=>.5).kind,"costume");assert.ok(P.draw(()=>.5).error);console.log("絵柄：8種解放・装備・素材存在・旧セーブ・全収集停止 OK");
`,ctx);
