// DOM最小スタブによる操作フローのテスト。描画テストとは別。
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,".."),source=fs.readFileSync(path.join(root,"daifugo.html"),"utf8"),nodes=new Map(),timers=new Map();let timerId=0;
function node(){
 const classes=new Set();
 return {value:"",checked:false,open:false,textContent:"",innerHTML:"",style:{},dataset:{},classList:{add(c){classes.add(c)},remove(c){classes.delete(c)},contains(c){return classes.has(c)},toggle(c,v){v??=!classes.has(c);v?classes.add(c):classes.delete(c)}},setAttribute(){},querySelectorAll(){return []},querySelector(){return null},addEventListener(){},showModal(){this.open=true},close(){this.open=false}}
}
for(const m of source.matchAll(/id="([^"]+)"/g))nodes.set(m[1],node());
for(const id of ["optJoker","optEight","optRevolution","optSeven","optTen","optBack","optSpade","optExchange","optSkills","optCutin","optEffects","optFall"])nodes.get(id).checked=true;
nodes.get("playerCount").value="5";nodes.get("roundCount").value="3";nodes.get("dfSpeed").value="4";
const document={getElementById(id){if(nodes.has(id))return nodes.get(id);if([...nodes.values()].some(n=>n.innerHTML.includes('id="'+id+'"'))){const n=node();nodes.set(id,n);return n}return null}};
const context=vm.createContext({console,document,confirm:()=>true,setTimeout(fn){const id=++timerId;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)},runTimer(){const [id,fn]=timers.entries().next().value||[];if(!fn)throw Error("no pending timer");timers.delete(id);fn()},timerCount(){return timers.size}});
for(const file of ["config.js","daifugo/skills.js","daifugo/engine.js","common-ui.js","daifugo/ui.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",file),"utf8"),context,{filename:file});
console.log(vm.runInContext(`(()=>{
 const ok=(a,b)=>{if(!a)throw Error(b)};
 ok($df("dfCharacters").innerHTML.includes("翔太")&&$df("dfCharacters").innerHTML.includes("盘湖"),"roster render");
 $df("watchMode").onclick();watchSeats=["天禄","七十七","桃桃","核桃","福仔"];preview="七十七";drawSetup();$df("startDf").onclick();
 ok(dfGame.players.map(p=>p.name).join(",")==="天禄,七十七,桃桃,核桃,福仔","watch selection");
 ok($df("dfCpus").innerHTML.includes("df-watch-hand")&&$df("dfMyZone").classList.contains("hidden"),"watch board");
 dfGame.revolution=true;dfGame.note("革命テスト",0,null,"rule-revolution");updateDF();
 ok(cutActive&&$df("dfTable").classList.contains("revolution-mode")&&$df("dfRuleState").innerHTML.includes("革命中")&&$df("dfFlashTitle").textContent==="革命！"&&!$df("dfFlash").classList.contains("hidden"),"revolution event and persistent state");
 $df("dfFlashSkip").onclick();ok(!cutActive&&$df("dfFlash").classList.contains("hidden"),"rule effect skip");
 dfGame.back=true;renderDF();ok($df("dfRuleState").innerHTML.includes("相殺")&&$df("dfRuleState").innerHTML.includes("通常："),"combined revolution back");
 dfGame.revolution=false;dfGame.back=false;renderDF();
 $df("pauseDf").onclick();ok(paused&&timerCount()===0,"pause");$df("pauseDf").onclick();ok(!paused&&timerCount()>0,"resume");
 let n=0;while(!dfGame.finished||cutActive){ok(n++<2000,"watch UI terminates");runTimer()}
 ok($df("dfFieldCards").innerHTML.includes("優勝")&&$df("dfControls").innerHTML.includes("同じメンバー"),"result display");
 closeDF();ok(dfGame===null&&timerCount()===0,"close clears timers");
 $df("humanMode").onclick();chosen="七十七";$df("startDf").onclick();ok(!watch&&dfGame.players[0].name==="七十七"&&$df("dfHand").innerHTML.includes("df-card"),"human hand");
 let steps=0;
 while(dfGame.phase!=="result"){
  ok(steps++<2000,"human UI terminates");
  if(cutActive||dfGame.turn!==0){runTimer();continue}
  if(dfGame.phase==="choose"){selected=new Set(dfGame.chooseWeak().map(c=>c.id));renderDF();$df("dfConfirm").onclick()}
  else{const choices=dfGame.chooseMove();if(choices){selected=new Set(choices.map(c=>c.id));renderDF();$df("dfPlay").onclick()}else $df("dfPass").onclick()}
 }
 // 人間が前局大富豪の場合の階級交換画面を明示的に確認。
 dfGame.results.at(-1).order=[0,1,2,3,4];$df("dfNext").onclick();
 ok(dfGame.phase==="exchange"&&dfGame.turn===0&&$df("dfFieldCards").innerHTML.includes("df-exchange-panel"),"manual exchange prompt");
 selected=new Set(dfGame.chooseExchangeWeak().map(c=>c.id));renderDF();$df("dfExchange").onclick();
 ok(dfGame.exchangeHistory.length===1&&dfGame.phase==="exchange","human exchange confirmed");
 closeDF();return "大富豪：5人観戦・人間操作・階級交換選択・停止・再開・スキル演出・結果表示・退出 OK"
})()`,context));
