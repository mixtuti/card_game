"use strict";
// Usage: node tests/poker-pacing-v240.cjs [v2.3.0 project directory]
// Compare the roster shown in the report using the same seeds and standard CPU settings.
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
function measure(root,seedStart=95000,n=120){
 const nodes=new Map(),timers=new Map();let tid=0;const node=()=>({value:"",checked:false,open:false,className:"",classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},querySelectorAll(){return[]},querySelector(){return null},addEventListener(){},focus(){},showModal(){this.open=true},close(){this.open=false}});
 const ctx=vm.createContext({document:{getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}},setTimeout(fn){const id=++tid;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)},runTimer(clock){const id=typeof clock==="object"?clock.id:clock;const fn=timers.get(id);if(!fn)throw Error("missing timer");timers.delete(id);fn()},seedStart,n});
 for(const file of ["config.js","poker.js","game.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",file),"utf8"),ctx,{filename:file});
 return vm.runInContext(`(()=>{
 const names=["黄四","穷奇","八斤","壮壮"],seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296),rows={};
 $("playMode").value="spectate";$("skillMode").value="on";$("pokerBonds").checked=true;$("cutinEnabled").checked=false;$("jokerEnabled").checked=true;$("pokerRaiseEnabled").checked=true;$("pokerMultiplierEnabled").checked=true;
 for(let i=0;i<n;i++){Math.random=seeded(seedStart+i);newGame(names);let steps=0;while(state.phase!=="finish"){
 if(++steps>200)throw Error("poker termination");
 if(state.phase==="bet"){const r=rows[state.round]??={round:state.round,matches:0,slots:0,zero:0,skill:0,slots3plus:0,matches3plus:0};r.matches++;const ps=state.players.filter(p=>p.active);r.slots+=ps.length;r.zero+=ps.filter(p=>p.uses===0).length;if(ps.length===4){r.slots3plus++;if(ps.filter(p=>p.uses===0).length>=3)r.matches3plus++}}
 if(state.phase==="result"){const r=rows[state.round];r.skill+=new Set(state.skillEvents.filter(e=>!BOND_PAIRS.some(b=>b.title===e.title)).map(e=>e.actor)).size}
 runTimer(phaseTimer)
 }clearPhaseTimer();clearCutins()}
 return {matches:n,rounds:Object.values(rows),late:Object.values(rows).filter(r=>r.round>=5).reduce((a,r)=>({slots:a.slots+r.slots,zero:a.zero+r.zero,skill:a.skill+r.skill}),{slots:0,zero:0,skill:0})}
 })()`,ctx)
}
const current=measure(path.resolve(__dirname,"..")),previous=process.argv[2]?measure(path.resolve(process.argv[2])):null;console.log(JSON.stringify({previous,current},null,2));
