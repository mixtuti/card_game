const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");const root=path.resolve(__dirname,".."),html=fs.readFileSync(path.join(root,"seven.html"),"utf8"),nodes=new Map(),timers=new Map();let tid=0;
function node(){const cs=new Set();return {value:"",checked:false,open:false,textContent:"",innerHTML:"",style:{},dataset:{},classList:{add(x){cs.add(x)},remove(x){cs.delete(x)},contains(x){return cs.has(x)},toggle(x,v){v??=!cs.has(x);v?cs.add(x):cs.delete(x)}},setAttribute(){},querySelectorAll(){return []},querySelector(){return null},addEventListener(){},showModal(){this.open=true},close(){this.open=false}}}
for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],node());
for(const id of ["s7Skills","s7Cutins","s7Effects"])nodes.get(id).checked=true;
for(const [id,val] of [["s7Size","5"],["s7Rounds","3"],["s7Passes","3"],["s7Speed","4"]])nodes.get(id).value=val;
const document={getElementById(id){if(nodes.has(id))return nodes.get(id);if([...nodes.values()].some(n=>n.innerHTML.includes('id="'+id+'"'))){const n=node();nodes.set(id,n);return n}return null}};
const ctx=vm.createContext({console,document,confirm:()=>true,setTimeout(fn){const id=++tid;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)},runTimer(){const [id,fn]=timers.entries().next().value||[];if(!fn)throw Error("no timer");timers.delete(id);fn()},timerCount(){return timers.size}});
for(const file of ["config.js","seven/skills.js","seven/engine.js","common-ui.js","seven/ui.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",file),"utf8"),ctx,{filename:file});
console.log(vm.runInContext(`(()=>{
 const ok=(a,b)=>{if(!a)throw Error(b)};
 ok($7("s7Characters").innerHTML.includes("翔太"),"roster");
 $7("s7Watch").onclick();sSeats=["天禄","七十七","桃桃","核桃","福仔"];$7("s7Start").onclick();
 ok(sg.size===5&&$7("s7Board").innerHTML.match(/s7-slot open/g).length===4,"four centered sevens");
 ok(($7("s7CpuHands").innerHTML.match(/df-watch-hand/g)||[]).length===5,"all five hands");
 sg.direction=-1;sg.note("反時計回り",0,null,"rule-reverse");sUpdate();
 ok(sCutActive&&$7("s7Table").classList.contains("reverse-mode")&&$7("s7RuleState").innerHTML.includes("逆回り")&&$7("s7FlashTitle").textContent==="逆回り！","reverse rule effect");
 $7("s7FlashSkip").onclick();ok(!sCutActive&&$7("s7Flash").classList.contains("hidden"),"effect skip");
 sg.direction=1;sRender();
 $7("s7Pause").onclick();ok(sPaused&&timerCount()===0,"pause");$7("s7Pause").onclick();ok(!sPaused&&timerCount()>0,"resume");
 let n=0;while(!sg.finished||sCutActive){ok(n++<2400,"watch UI termination");runTimer()}
 ok($7("s7Result").innerHTML.includes("優勝"),"winner");sClose();ok(!sg&&timerCount()===0,"clear timers");
 $7("s7Human").onclick();sChosen="七十七";$7("s7Start").onclick();ok(!sWatch&&sg.players[0].name==="七十七","human selection");
 n=0;while(sg.phase!=="result"){
  ok(n++<2400,"human UI termination");if(sCutActive||sg.turn!==0){runTimer();continue}
  const c=sg.chooseMove();if(c){sSelected=c.id;sRender();$7("s7Play").onclick()}else $7("s7Pass").onclick()
 }
 // 代用中のジョーカーが絵柄を持ち、実物置換後は通常の札に戻る。
 sClose();sg=new SevenGame(["天禄","壮壮","核桃","福仔","美美"],{joker:true,rounds:1});
 const jokerOwner=sg.players.find(p=>p.hand.some(c=>c.joker));sg.turn=jokerOwner.i;
 const joker=jokerOwner.hand.find(c=>c.joker),slot=sg.jokerTargets().find(c=>!jokerOwner.hand.some(x=>x.id===c.id))||sg.jokerTargets()[0];
 ok(sCard(joker).includes("assets/cards/joker.webp"),"joker hand art");
 ok(sg.play(joker,false,slot.id),"place joker");let board=sBoard();
 ok(board.includes("joker-slot last")&&board.includes("assets/cards/joker.webp")&&board.includes("s7-joker-label"),"joker board image and represented slot");
 const realOwner=sg.players.find(p=>p.hand.some(c=>c.id===slot.id));sg.turn=realOwner.i;
 ok(sg.play(realOwner.hand.find(c=>c.id===slot.id)),"replace joker");ok(!sBoard().includes("joker-slot")&&sg.jokerSpent.some(c=>c.joker),"joker replacement removes art");
 sClose();return "7並べ：5人観戦・盤面・一時停止・スキル演出・手札操作・結果・退出 OK"
})()`,ctx));
