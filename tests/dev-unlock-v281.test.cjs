"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),store=new Map(),storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
function make(){const ctx=vm.createContext({console,assert,localStorage:storage,sessionStorage:storage,document:{querySelectorAll:()=>[],getElementById:()=>({checked:true})}});for(const f of ["config.js","progress.js","stats-core.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});return ctx}
let ctx=make();
vm.runInContext(`
 const P=DeerProgress,original=P.exportData();original.coins=800;original.unlocked.push("壮壮");original.themes.push("fortune");original.theme="fortune";P.importData(original);
 const saved=JSON.stringify(P.exportData());assert.equal(P.pool().length,9);assert.equal(P.activeTheme(),"fortune");
 P.setDevUnlock(true);assert.equal(P.pool().length,42);assert.ok(NAMES.every(P.allowed));assert.ok(Object.keys(P.THEMES).every(P.themeAllowed));
 for(let i=0;i<100;i++)assert.equal(rosterMatchSeats(["混沌"],5)[0],"混沌");
 assert.ok(P.equip("sky"));assert.equal(P.activeTheme(),"sky");assert.equal(JSON.stringify(P.exportData()),saved);assert.ok(P.draw().error);assert.equal(P.claim("dev",1,4),null);
 const players=[{name:"天禄",points:20},{name:"混沌",points:4}],engine={};
 P.begin(engine,"df",true);GameStats.start(engine,"df",players,1,{skills:false});GameStats.begin(engine,1,players);GameStats.end(engine,1,players,[0],true);
 assert.equal(GameStats.getRecords().at(-1).source,"debug");assert.equal(JSON.stringify(P.exportData()),saved);globalThis.snapshotBefore=saved;
 const other={};P.begin(other,"df",true);P.setDevUnlock(false);assert.equal(P.finish(other,players,[0],true),null);assert.equal(P.pool().length,9);assert.equal(P.activeTheme(),"fortune");assert.equal(JSON.stringify(P.exportData()),saved);
 P.setDevUnlock(true);P.equip("sky");assert.equal(JSON.stringify(P.exportData()),saved);
`,ctx);
const saved=ctx.snapshotBefore;ctx=make();ctx.saved=saved;
vm.runInContext(`
 const P=DeerProgress;assert.ok(P.devUnlock);assert.equal(P.activeTheme(),"sky");assert.equal(P.pool().length,42);assert.equal(JSON.stringify(P.exportData()),saved);
 P.setDevUnlock(false);assert.equal(P.pool().length,9);assert.equal(P.activeTheme(),"fortune");assert.equal(JSON.stringify(P.exportData()),saved);
 console.log("Developer unlock: 42 characters, all themes, preserved JSON, cross-page state, no rewards/draw, debug stats, restored OK");
`,ctx);
