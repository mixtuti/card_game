const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
function harness(files){
 const nodes=new Map();function node(){return {value:"",checked:false,open:false,innerHTML:"",textContent:"",style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},querySelectorAll(){return []},querySelector(){return null},setAttribute(){},addEventListener(){},insertAdjacentHTML(_,s){this.innerHTML+=s},showModal(){this.open=true},close(){this.open=false},focus(){}}}
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},createElement:node,addEventListener(){}};
 const ctx=vm.createContext({document,console,assert,setTimeout:()=>1,clearTimeout(){},confirm:()=>true,takeSelectionPreview(){},placeSelectionPreview(){},turnPortrait:(n,l)=>n+" "+l,victoryPortraits:(n,l)=>n.join("・")+l,compactRoundRanking:()=>""});
 for(const f of ["config.js",...files])vm.runInContext(fs.readFileSync(path.join(root,"js",f),"utf8"),ctx,{filename:f});
 return code=>vm.runInContext(code,ctx);
}
harness(["common-ui.js"])(`(()=>{
 for(const n of NAMES)for(const cap of [2,3,4,5])for(let seed=0;seed<20;seed++){
  const arr=[n];includeBondPartner(arr,cap,()=>seed/20);
  assert(arr.length<=cap&&arr[0]===n&&new Set(arr).size===arr.length);
  if(BOND_PAIRS.some(b=>b.names.includes(n)))assert(BOND_PAIRS.some(b=>b.names.includes(n)&&b.names.every(x=>arr.includes(x))));
 }
 for(let i=0;i<20;i++){const a=[];includeBondPartner(a,5,()=>i/20);assert(BOND_PAIRS.some(b=>b.names.every(x=>a.includes(x))))}
 const full=NAMES.slice(0,4),copy=full.slice();includeBondPartner(copy,4);assert(JSON.stringify(copy)===JSON.stringify(full));
 const p=["福仔","核桃","翔太","美美"].map(name=>({name}));setupBonds(p,true,"poker");
 assert(gameBondRows(p,"poker").length===3);bondSharedPairs(p,id=>id==="family"?1:0,()=>{});
 assert(gameBondRows(p,"poker").find(r=>r.pair.id==="family").status==="発動済・使用済");
 assert(bondSetupText(["福仔"],5,true,true).includes("核桃"));
})()`);
for(const [game,files,code] of [
 ["poker",["poker.js","common-ui.js","game.js"],`$("playMode").value="spectate";$("skillMode").value="on";$("pokerBonds").checked=$("pokerPartner").checked=true;spectatorSeats=["福仔"];newGame();assert(state.players[0].name==="福仔"&&state.players.some(p=>p.name==="翔太")&&state.players.some(p=>p.name==="核桃"));assert($("pokerBondStatus").innerHTML.includes("福を呼ぶ便り"))`],
 ["df",["daifugo/skills.js","daifugo/engine.js","common-ui.js","daifugo/ui.js"],`$df("playerCount").value="5";$df("roundCount").value="3";$df("optSkills").checked=$df("optBonds").checked=$df("dfPartner").checked=true;watch=true;watchSeats=["福仔"];startDF();assert(dfGame.players[0].name==="福仔"&&dfGame.players.some(p=>p.name==="翔太")&&dfGame.players.some(p=>p.name==="核桃"));assert($df("dfBondStatus").innerHTML.includes("福を呼ぶ便り"))`],
 ["seven",["seven/skills.js","seven/engine.js","common-ui.js","seven/ui.js"],`$7("s7Size").value="5";$7("s7Rounds").value="3";$7("s7Passes").value="3";$7("s7Skills").checked=$7("s7Bonds").checked=$7("s7Partner").checked=true;sWatch=true;sSeats=["福仔"];sStart();assert(sg.players[0].name==="福仔"&&sg.players.some(p=>p.name==="翔太")&&sg.players.some(p=>p.name==="核桃"));assert($7("s7BondStatus").innerHTML.includes("福を呼ぶ便り"))`],
 ["bridge",["bridge/skills.js","bridge/engine.js","common-ui.js","bridge/ui.js"],`br$("brSize").value="5";br$("brMode").value="watch";br$("brSkills").checked=br$("brBonds").checked=br$("brPartner").checked=true;brSeatsChosen=["福仔"];brStart();assert(brGame.players[0].name==="福仔"&&brGame.players.some(p=>p.name==="翔太")&&brGame.players.some(p=>p.name==="核桃"));assert(br$("brBondStatus").innerHTML.includes("福を呼ぶ便り"))`],
 ["snack",["snack/skills.js","snack/engine.js","common-ui.js","snack/ui.js"],`sn$("snSize").value="5";sn$("snMode").value="watch";sn$("snSkills").checked=sn$("snBonds").checked=sn$("snPartner").checked=true;snSeatsChosen=["福仔"];snStart();assert(snGame.players[0].name==="福仔"&&snGame.players.some(p=>p.name==="翔太")&&snGame.players.some(p=>p.name==="核桃"));assert(sn$("snBondStatus").innerHTML.includes("福を呼ぶ便り"))`]
]){harness(files)(code);console.log(game+" 観戦の連携優先配置と成立表示 OK")}
harness(["bridge/skills.js","bridge/engine.js"])(`(()=>{
 const c=(n,s)=>({n,s,id:s+n});
 const g=new BridgeGame(["二两","八斤","福仔","核桃"],Math.random,{skills:true,bonds:true});g.phase="play";g.player.melds=[brMeld([c(3,"♦"),c(4,"♦"),c(5,"♦")])];g.player.hand=[c(6,"♦"),c(9,"♠"),c(13,"♥")];
 assert(g.attach("♦6",0,0)&&g.player.hand.length===1&&bondLeft(g.player,"dragons")===0);assert(g.events.some(e=>e.skill==="龍猫兄弟の連携"));
 const h=new BridgeGame(["谛听","骷髅猫","刍狗","福仔"],Math.random,{skills:true,bonds:true});h.phase="play";h.player.turnSerial=3;const weak=c(2,"♥"),top=c(9,"♠");h.player.hand=[weak,c(8,"♠")];h.discard=[top];
 assert(h.player.bondId==="judge"&&h.activeBondId()==="underworld");assert(h.activateBond([weak],null,"underworld"));assert(h.player.hand.includes(top)&&h.discard.at(-1)===weak&&bondLeft(h.player,"underworld")===0);assert(!h.activateBond([top],null,"underworld"));
})()`);
console.log("全キャラ優先抽選、複数ペア表示、共有回数、新規ブリッジ連携 OK");
