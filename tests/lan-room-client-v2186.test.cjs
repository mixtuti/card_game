"use strict";
// 実HTTP部屋サーバーに4つの独立JSコンテキストを接続。ブラウザDOMは軽量スタブ。
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path"),{spawn}=require("node:child_process");
const root=path.resolve(__dirname,".."),server=spawn("python3",["-u","-c","import sys;sys.path.insert(0,'tools');from lan_server import Handler,ThreadingHTTPServer;s=ThreadingHTTPServer(('127.0.0.1',0),Handler);print(s.server_address[1],flush=True);s.serve_forever()"],{cwd:root});
const wait=ms=>new Promise(r=>setTimeout(r,ms)),js=f=>fs.readFileSync(path.join(root,"js",f+".js"),"utf8");
async function until(check,label){for(let n=0;n<100;n++){if(check())return;await wait(100)}throw Error(label)}
const clients=[];
function create(base){
 const nodes=new Map(),timers=new Set(),store=new Map();
 const node=()=>({value:"",hidden:false,disabled:false,textContent:"",innerHTML:"",style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},querySelectorAll(){return[]},querySelector(){return node()},focus(){},select(){},append(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
 get("lanRounds").value="1";get("lanTransport").value="direct";get("lanPasses").value="3";
 const c=vm.createContext({console,assert,document:{getElementById:get,createElement:node,addEventListener(){},querySelectorAll(){return[]}},window:{addEventListener(){}},location:{protocol:"http:"},navigator:{},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},fetch:(u,o)=>fetch(base+u,o),setTimeout(fn,ms){const t=setTimeout(()=>{timers.delete(t);fn()},ms);timers.add(t);return t},clearTimeout(t){clearTimeout(t);timers.delete(t)},lanSkipEffects(){},lanNativeRender(){},lanNativeActions(){},lanQueueEffects(){},lanFxBusy:false,lanFxQueue:[]});
 for(const f of ["config","progress","poker","debug-poker-adapter","game",...["daifugo","seven","bridge","snack","sweets","blackjack"].flatMap(x=>[x+"/skills",x+"/engine"]),"lan-engine","lan-room"])vm.runInContext(js(f),c,{filename:f});
 const evalJS=s=>vm.runInContext(s,c);
 clients.push({evalJS,get,close(){evalJS("relay=null");for(const t of timers)clearTimeout(t)}});
 return clients.at(-1)
}
(async()=>{
 let port=await new Promise((resolve,reject)=>{server.stdout.once("data",d=>resolve(+d.toString().trim()));server.once("exit",()=>reject(Error("server start failed")))}),base="http://127.0.0.1:"+port+"/";
 const host=create(base);await until(()=>host.evalJS("relayAvailable"),"relay detection");
 host.evalJS('roomGame="poker";roomName="天禄";launchOptions()');await host.evalJS("relayCreate()");
 const code=host.evalJS("relay.code");assert.match(code,/^[A-Z0-9]{6}$/);
 const names=["辟邪","四不像","兔爷"],gs=names.map(()=>create(base));
 for(let i=0;i<gs.length;i++){const g=gs[i];await until(()=>g.evalJS("relayAvailable"),"guest detect");g.evalJS("roomName="+JSON.stringify(names[i]));g.get("lanShortInput").value=code;await g.evalJS("relayJoin()")}
 await until(()=>host.evalJS("guests.size===3"),"3 guests hello");
 await until(()=>gs.every(g=>g.get("lanRoomCount").textContent.startsWith("4 /")),"lobby visible");
 await host.evalJS('L("lanStart").onclick()');await until(()=>gs.every(g=>g.evalJS("!!view")),"initial state");
 assert.equal(host.evalJS("match.humanSeats.size"),4);
 for(let i=0;i<gs.length;i++){assert.equal(gs[i].evalJS("view.seat"),i+1);assert.equal(gs[i].evalJS("view.players[view.seat].name"),names[i])}
 let prev=host.evalJS("match.seq");
 // Whichever human is the betting actor, use that seat's actual action ID through its client.
 const all=[host,...gs],actor=host.evalJS("match.actor");
 await until(()=>all[actor].evalJS("view.actions.length>0"),"bet action");
 all[actor].evalJS('doAction(view.actions.find(x=>x.kind==="normal").key)');
 await until(()=>host.evalJS("match.seq")>prev,"routed action applied");
 await until(()=>gs.every(g=>g.evalJS("view.seq")===host.evalJS("match.seq")),"all views updated");
 // Test the current active guest's private hand is different from other guest hands.
 const hands=all.map(c=>c.evalJS("JSON.stringify(view.hand.map(x=>[x.s,x.r]))"));
 assert.equal(new Set(hands).size,4);
 console.log("4 independent client contexts: code discovery, lobby, seat assignment, real action, private state OK");
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{for(const c of clients)c.close();server.kill()});
