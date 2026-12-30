"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const nodes={},dialog={open:false,parts:{},querySelector(id){return this.parts[id]??={}},showModal(){this.open=true},close(){this.open=false;this.onclose()}};
const ctx=vm.createContext({console,assert,document:{body:{append(d){nodes[d.id]=d}},createElement(){return dialog},getElementById:id=>nodes[id]},setTimeout,clearTimeout,dialog});
vm.runInContext(fs.readFileSync(path.join(__dirname,"../js/config.js"),"utf8"),ctx);
vm.runInContext(`
let exited=0;gameConfirmExit(()=>exited++);assert.ok(dialog.open);assert.ok(gamePaused());dialog.querySelector("#sharedExitCancel").onclick();assert.equal(exited,0);assert.ok(!gamePaused());
gameConfirmExit(()=>exited++);dialog.querySelector("#sharedExitConfirm").onclick();assert.equal(exited,1);assert.ok(!gamePaused());gameConfirmExit(()=>exited++,true);assert.equal(exited,2);assert.ok(!dialog.open);
gameConfirmExit(()=>exited++,false,"LANの退出",false);assert.ok(dialog.open&&!gamePaused());dialog.close();assert.equal(exited,2);
console.log("shared title-return modal: pause, cancel, confirm, completed and LAN modes OK");
`,ctx);
