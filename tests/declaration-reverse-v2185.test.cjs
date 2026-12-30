"use strict";
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../js"),read=f=>fs.readFileSync(path.join(root,f),"utf8");
function extract(file,name){
 const s=read(file),start=s.indexOf("function "+name+"("),first=s.indexOf("{",start);let depth=0,quote=null,escape=false;
 for(let i=first;i<s.length;i++){const c=s[i];if(quote){if(escape)escape=false;else if(c==="\\")escape=true;else if(c===quote)quote=null;continue}if(c==='"'||c==="'"||c==="`"){quote=c;continue}if(c==="{")depth++;else if(c==="}"&&!--depth)return s.slice(start,i+1)}
 throw Error(name);
}
const event={name:"天禄",title:"あと1枚！",message:"上がりまであと一歩",kind:"rule",eventId:"ct-1"};
const displayed=[],durations=[],cutins={checked:true},ct={events:[event],logs:[],turn:0,round:1,phase:"play",players:[{name:"天禄"}]};
const c=vm.createContext({ctGame:ct,ctQueue:[],ctFlashText:"",ctCutOpen:false,ctMode:"human",ctViewer:0,ctTotal:0,ctTimer:null,ctCutTimer:null,ctResetChoice(){},ct$:id=>id==="ctCutins"?cutins:id==="ctSpeed"?{value:"4"}:{},gameClearTimeout(){},closeGameCutin(){},setGamePortraitPlayers(){},gameCutin(...args){displayed.push(args.slice(2,6))},gameTimeout(fn,ms){durations.push(ms);return 1},ctRender(){},ctSchedule(){}});
for(const f of ["ctAfter","ctNextCut"])vm.runInContext(extract("sweets/ui.js",f),c);
vm.runInContext("ctAfter()",c);assert.equal(c.ctCutOpen,true);assert.deepEqual(displayed[0],["天禄","ラス1宣言！","上がりまであと一歩","ラス1宣言"]);assert(durations[0]>=1000);
vm.runInContext("ctNextCut()",c);assert.equal(c.ctCutOpen,false);
cutins.checked=false;ct.events.push(event);vm.runInContext("ctAfter()",c);assert.equal(displayed.length,1);
console.log("native last-one declaration: cutin, minimum duration, opt-out OK");

const q=[],seen=new Set(),view={matchId:"sweets",cutins:true,phase:"play",events:[event],round:1};
const lan=vm.createContext({view,lanFxMatch:"sweets",lanFxSeen:seen,lanFxQueue:q,lanSkipEffects(){},lanPlayEffect(){}});
vm.runInContext(extract("lan-native-view.js","lanQueueEffects"),lan);
vm.runInContext("lanQueueEffects(view);lanQueueEffects(view)",lan);assert.equal(q.length,1);
assert.match(read("lan-native-view.js"),/declaration=e.title==="あと1枚！"/);
assert.match(read("sweets/engine.js"),/eventId:"ct-"\+this.eventSerial/);
assert.match(read("lan-engine.js"),/eventId:x.eventId\|\|/);
console.log("LAN stable declaration cutin event, duplicate suppressed");
assert.match(read("bridge/ui.js"),/classList.toggle\("bridge-reversed",g.direction===-1\)/);
assert.match(read("lan-native-view.js"),/classList.toggle\("bridge-reversed",v.direction===-1\)/);
assert.match(fs.readFileSync(path.join(root,"../css/viewport-play-v2185.css"),"utf8"),/\.table\.bridge-reversed\{background/);
console.log("bridge direction reversal visual classes for native and LAN OK");
