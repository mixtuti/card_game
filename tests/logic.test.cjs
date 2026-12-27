// 外部ライブラリ不要。node tests/logic.test.cjs で実行。
// DOM の最小スタブでゲームロジック・画面状態遷移・演出キューを検証する。
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),nodes=new Map();
const timers=new Map();let timerId=0;
function node(){return {value:"",checked:false,open:false,className:"",classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},querySelectorAll(){return []},querySelector(){return null},showModal(){this.open=true},close(){this.open=false},addEventListener(){},focus(){}}}
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}};
const context=vm.createContext({console,document,runTimer(id){if(typeof id==="object")id=id.id;const fn=timers.get(id);if(!fn)throw Error("missing timer "+id);timers.delete(id);fn()},setTimeout(fn){const id=++timerId;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)}});
for(const js of ["config.js","poker.js","game.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",js),"utf8"),context,{filename:js});
const result=vm.runInContext(`(()=>{
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 const hand=(rs,ss)=>rs.map((r,i)=>({r,s:ss[i]})),mix=["♠","♥","♣","♦","♠"];
 const cases=[
 [hand([14,2,3,4,5],mix),[4,5]],[hand([14,13,12,11,10],Array(5).fill("♠")),[8,14]],
 [hand([7,7,7,2,2],mix),[6,7,2]],[hand([9,9,9,9,3],mix),[7,9,3]],
 [hand([13,13,7,7,2],mix),[2,13,7,2]],[hand([14,10,8,6,3],mix),[0,14,10,8,6,3]],
 [hand([10,10,10,7,5],mix),[3,10,7,5]],[hand([10,10,9,7,5],mix),[1,10,9,7,5]],
 [hand([10,8,7,6,4],Array(5).fill("♥")),[5,10,8,7,6,4]]
 ];cases.forEach(([h,e])=>assert(JSON.stringify(evaluate(h).score)===JSON.stringify(e),"rank"));
 // ジョーカーを最強の役に変換し、物理的な同一札を重複させない。
 const wildCases=[
  [hand([14,14,14,14,15],["♠","♥","♦","♣","★"]),[9,14]],
  [hand([14,13,12,11,15],["♠","♠","♠","♠","★"]),[8,14]],
  [hand([14,2,3,4,15],["♠","♥","♣","♦","★"]),[4,5]],
  [hand([7,7,7,3,15],["♠","♥","♦","♣","★"]),[7,7,3]],
  [hand([9,9,5,5,15],["♠","♥","♦","♣","★"]),[6,9,5]],
  [hand([14,10,7,3,15],["♠","♠","♠","♠","★"]),[5,14,13,10,7,3]],
  [hand([14,9,6,3,15],["♠","♥","♣","♦","★"]),[1,14,9,6,3]]
 ];
 wildCases.forEach(([h,e])=>assert(JSON.stringify(evaluate(h).score)===JSON.stringify(e),"wild rank "+JSON.stringify(h)));
 assert(deck(true).length===53&&deck(true).filter(isJoker).length===1&&deck(false).length===52,"joker deck option");
 const sortExample=hand([15,9,2,14,5],["★","♥","♣","♠","♦"]);
 assert(sortHand(sortExample.slice(),"rank").map(c=>c.r).join(",")==="2,5,9,14,15","rank sorting");
 assert(sortHand(sortExample.slice(),"suit").map(c=>c.s).join(",")==="♠,♥,♦,♣,★","suit sorting");
 assert(sortHand(sortExample.slice(),"none").map(c=>c.r).join(",")==="15,9,2,14,5","original order");
 const wildHetao=hand([14,14,2,7,15],["♠","♥","♣","♦","★"]);
 assert(evaluate(wildHetao).score[0]===3&&evaluateHetao(wildHetao).score[0]===2,"Hetao chooses qualifying wildcard role");
 assert(evaluateHetao(hand([2,2,2,2,15],["♠","♥","♦","♣","★"])).score[0]===9,"Hetao five twos");
 assert(!cpuDiscard(wildHetao).includes(4)&&!heTaoDiscard(wildHetao).includes(4),"CPU retains joker");
 const tick=()=>runTimer(phaseTimer);
 const standings=ranking([{points:28,i:0},{points:13,i:1},{points:24,i:2},{points:33,i:3}]);
 assert(standings.map(q=>q.p.points).join(",")==="33,28,24,13"&&standings.map(q=>q.rank).join(",")==="1,2,3,4","score ranking");
 assert(ranking([{points:20,i:0},{points:22,i:1},{points:20,i:2},{points:15,i:3}]).map(q=>q.rank).join(",")==="1,2,2,4","score tied ranking");
 const total=()=>state.players.reduce((s,p)=>s+p.points,0);const originalTotal=80;
 let counts={on:0,off:0},extraCount=0,peekCount=0,blockedCount=0;
 for(const mode of ["on","off"])for(const name of NAMES)for(let game=0;game<40;game++){
  $("skillMode").value=mode;$("cutinEnabled").checked=false;$("jokerEnabled").checked=game%2===0;$("sortMode").value=["rank","suit","none"][game%3];selectedCharacter=name;newGame();
  assert(state.players[0].name===name&&state.players.length===4,"character config");
  assert(new Set(state.players.map(p=>p.name)).size===4,"duplicate opponents");
  let rounds=0;
  while(state.phase!=="finish"){
   assert(rounds<9,"round termination");
   assert(state.phase==="bet"&&state.pot===0&&state.players[0].hand.length===5,"deal before stake");
   const beforeBet=total(),beforeHand=JSON.stringify(state.players[0].hand);
   state.stake=1+Math.floor(Math.random()*maxStake());startRound();
   assert(state.phase==="draw"&&JSON.stringify(state.players[0].hand)===beforeHand&&beforeBet-total()===state.pot,"stake keeps dealt hand");
   const liveCards=state.players.flatMap(p=>p.hand).concat(state.pile);
   assert(liveCards.length===(state.jokerEnabled?53:52)&&new Set(liveCards.map(c=>c.s+c.r)).size===liveCards.length,"unique full deck");

   assert(total()+state.pot===originalTotal+state.skillDelta,"pot");
   assert(new Set(state.players.flatMap(p=>p.hand.map(c=>c.s+c.r))).size===state.players.filter(p=>p.active).length*5,"deal duplicate");
   if(canPeek(state.players[0])&&game%2===0){const size=state.pile.length,uses=state.players[0].uses;usePeek();assert(state.peekCards.length===3&&state.pile.length===size&&state.players[0].uses===uses-1,"peek without drawing");peekCount++}
   const n=Math.floor(Math.random()*4);for(let i=0;i<n;i++)state.selected.add(i);drawAndReveal(game%2===0);
   if(state.phase==="extraOffer"){
    if(game%2===0){const old=state.players[0].uses;beginExtra();assert(state.phase==="extraDraw","offer transition");state.selected.add(0);state.selected.add(1);finishExtra();assert(state.players[0].uses===old-1,"extra charge");extraCount++}
    else {const old=state.players[0].uses;beginExtra();cancelExtra();declineExtra();assert(state.players[0].uses===old,"cancel charge")}
   }
   assert(state.phase==="showdown","face-down stage");
   const before=total(),delta=state.skillDelta,pot=state.pot,events=state.skillEvents.length;
   assert(!state.winners.length&&pot>0&&!$("showdownPanel").innerHTML.includes("seat-winner")&&$("showdownPanel").innerHTML.includes("伏せたカード"),"no early winner");
   assert(phaseTimer!==null&&!$("controls").innerHTML.includes("button"),"automatic reveal");tick();assert(state.phase==="revealed"&&total()===before&&state.skillDelta===delta&&state.pot===pot&&state.skillEvents.length===events&&!state.winners.length,"public stage no settlement");
   assert(!$("showdownPanel").innerHTML.includes("seat-winner")&&!$("showdownPanel").innerHTML.includes("伏せたカード"),"reveal no winner");
   assert(phaseTimer!==null&&!$("controls").innerHTML.includes("button"),"automatic award");tick();
   if(mode==="on"){
    assert(state.phase==="award"&&state.pot===0&&state.skillDelta===delta&&state.skillEvents.length===events&&total()===before+pot,"winner before skill");
    assert(!state.winners.length||$("showdownPanel").innerHTML.includes("seat-winner"),"winner visible");
    assert(!$("cutinDialog").open,"no victory cut-in at award");
    assert(phaseTimer!==null&&!$("controls").innerHTML.includes("button"),"automatic settlement");tick()
   }
   assert(state.phase==="result"&&phaseTimer===null,"result phase");
   const settled=total();awardRound();settleRound();assert(total()===settled,"no duplicate settlement");
   for(const p of state.players.filter(p=>p.active&&state.winners.includes(p.i)))assert(canWin(p),"ineligible winner");
   assert(state.disqualified.every(i=>!state.winners.includes(i)),"disqualified winner");
   blockedCount+=state.disqualified.length;
   const afterCards=state.players.flatMap(p=>p.hand).concat(state.pile);
   assert(new Set(afterCards.map(c=>c.s+c.r)).size===afterCards.length,"draw duplicate including pile");
   if(state.sortMode!=="none")assert(JSON.stringify(sortHand(state.players[0].hand.slice(),state.sortMode))===JSON.stringify(state.players[0].hand),"sorted after draw");
   assert(total()===originalTotal+state.skillDelta,"settlement conservation");
   if(mode==="off")assert(!state.skillDelta&&!state.skillEvents.length&&state.players.every(p=>p.drawCount<=3),"classic");
   assert(state.players.every(p=>p.points>=0&&p.uses>=0&&p.uses<=(SKILLS[p.name].charges||0)),"points/uses");
   nextRound();rounds++;
  }
  counts[mode]++;
 }
 assert(extraCount>0,"second exchange simulated");
 $("skillMode").value="on";$("cutinEnabled").checked=false;$("jokerEnabled").checked=false;$("sortMode").value="none";
 // 個別発動検証
 selectedCharacter="天禄";newGame();let p=state.players[0],c=skillContext(p,{won:true});SKILLS[p.name].onSettlement(c);SKILLS[p.name].onRoundEnd(c);assert(p.points===23,"Tianlu +4-1");
 selectedCharacter="吐宝鼠";newGame();p=state.players[0];c=skillContext(p,{won:false});for(let i=0;i<4;i++)SKILLS[p.name].onSettlement(c);assert(p.points===23&&p.uses===0,"Tubaoshu charges");
 selectedCharacter="壮壮";newGame();p=state.players[0];startRound();state.selected.add(0);drawAndReveal();assert(state.phase==="extraOffer","extra offer");beginExtra();state.selected.add(2);finishExtra();assert(p.uses===1&&p.didExtra&&p.drawCount===2,"extra exchange");
 selectedCharacter="辟邪";newGame();p=state.players[0];state.players[1].points=22;state.players[2].points=18;state.players[3].points=20;SKILLS[p.name].onRoundEnd(skillContext(p,{won:true,active:state.players}));assert(state.players[1].points===20&&p.points===20,"Bixie highest opponent, no transfer");assert(state.skillEvents[0].actor==="辟邪","effect actor");
 selectedCharacter="四不像";newGame();p=state.players[0];SKILLS[p.name].onSettlement(skillContext(p,{round:3,active:state.players}));assert(p.points===22&&state.players.slice(1).every(x=>x.points===21),"Sibuxiang gift");
 selectedCharacter="核桃";newGame();p=state.players[0];p.hand=hand([7,7,3,3,2],mix);SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===32,"Hetao +12");
 selectedCharacter="兔爷";newGame();p=state.players[0];p.points=15;SKILLS[p.name].onRoundEnd(skillContext(p,{won:false}));assert(p.points===15&&p.lossStreak===1,"Tuye first loss");
 SKILLS[p.name].onRoundEnd(skillContext(p,{won:false}));assert(p.points===18&&p.uses===1&&p.lossStreak===0,"Tuye early recovery");
 SKILLS[p.name].onRoundEnd(skillContext(p,{won:false}));SKILLS[p.name].onRoundEnd(skillContext(p,{won:true}));assert(p.lossStreak===0,"Tuye streak resets on win");
 // 新能力：核桃のみ上がり制限、役に使われない2は除外する。
 const heCases=[
  [hand([7,7,3,3,14],mix),true],[hand([2,2,14,9,8],mix),true],
  [hand([7,7,2,8,9],mix),false],[hand([2,2,2,7,9],mix),true],
  [hand([7,7,7,2,9],mix),false],[hand([7,7,7,2,2],mix),true],
  [hand([2,2,2,2,7],mix),true],[hand([7,7,7,7,2],mix),false],
  [hand([14,2,3,4,5],mix),true],[hand([2,3,4,5,6],mix),true],
  [hand([3,4,5,6,7],mix),false],[hand([2,4,6,8,10],Array(5).fill("♠")),true],
  [hand([3,5,7,9,11],Array(5).fill("♠")),false],[hand([14,9,8,4,2],mix),false]
 ];
 heCases.forEach(([h,ok])=>assert(isHetaoEligible(h)===ok,"Hetao eligibility"));
 assert(heTaoDiscard(heCases[0][0]).length===0,"Hetao holds 2 pair");
 const compete=enabled=>{
  $("skillMode").value=enabled?"on":"off";selectedCharacter="核桃";newGame();startRound();
  state.players[0].hand=hand([14,13,12,11,10],Array(5).fill("♠"));
  state.players[1].hand=hand([7,7,3,3,2],mix);
  state.players[2].hand=hand([8,8,9,5,4],mix);
  state.players[3].hand=hand([14,9,8,4,2],mix);
  prepareShowdown();revealShowdown();awardRound();if(state.phase==="award")settleRound();
 };
 compete(true);assert(state.disqualified.includes(0)&&state.winners[0]===1,"Hetao royal flush forbidden in skill mode");
 compete(false);assert(state.winners.includes(0)&&!state.disqualified.length&&state.players[0].points===23,"classic removes constraint");
 $("skillMode").value="on";selectedCharacter="核桃";newGame();startRound();
 state.players[0].hand=hand([7,7,3,3,2],mix);
 for(const q of state.players.slice(1))q.hand=hand([14,9,8,4,2],mix);
 prepareShowdown();revealShowdown();awardRound();if(state.phase==="award")settleRound();assert(state.winners.includes(0)&&state.players[0].points===35,"Hetao pot plus 12");
 // 核桃同役優先：9と7のツーペアがQと6のツーペアに勝つ。より上位役には負ける。
 function hetaoMatch(skill,otherHand){
  $("skillMode").value=skill?"on":"off";selectedCharacter="核桃";newGame();startRound();
  const names=["核桃","吐宝鼠","天禄","福仔"];
  state.players.forEach((q,i)=>{q.name=names[i];q.uses=SKILLS[q.name].charges||0});
  state.players[0].hand=hand([13,7,9,9,7],["♦","♥","♣","♥","♠"]);
  state.players[1].hand=otherHand;
  state.players.slice(2).forEach(q=>q.hand=hand([14,10,8,4,2],mix));
  prepareShowdown();revealShowdown();awardRound();
 }
 const higherTwoPair=hand([6,12,14,6,12],["♣","♦","♣","♦","♥"]);
 hetaoMatch(true,higherTwoPair);assert(state.winners[0]===0&&state.message.includes("同役優先"),"Hetao screenshot same role priority");settleRound();assert(state.players[0].points===35,"priority bonus");
 hetaoMatch(false,higherTwoPair);assert(state.winners[0]===1,"classic natural tie break");
 hetaoMatch(true,hand([6,6,6,14,12],mix));assert(state.winners[0]===1,"higher category beats Hetao");settleRound();assert(state.players[0].points===21,"qualified loser +2");
 // 2役のストレートフラッシュがロイヤルを超えないこと。
 p=state.players[0];p.hand=hand([2,3,4,5,6],Array(5).fill("♠"));const other=state.players[1];other.hand=hand([10,11,12,13,14],Array(5).fill("♥"));
 assert(compare(competitionScore(p,handEvaluation(p)),competitionScore(other,handEvaluation(other)))<0,"royal distinct tier");
 assert(heTaoDiscard(hand([10,11,12,13,14],Array(5).fill("♠"))).length>0,"ineligible CPU does not stand pat");
 // 福仔：3・6局でのみ固定報酬。
 selectedCharacter="福仔";newGame();p=state.players[0];
 for(let round=1;round<=8;round++)SKILLS[p.name].onSettlement(skillContext(p,{round,won:false}));
 assert(p.points===26,"Fuzai harvest");
 // 美美：山札の順番を変えずに確認し、1局に1回かつ試合2回まで。
 selectedCharacter="美美";newGame();p=state.players[0];startRound();
 const upcoming=state.pile.slice(-3).reverse();const size=state.pile.length;usePeek();
 assert(p.uses===1&&state.peekCards.length===3&&state.pile.length===size,"Meimei peek charge");
 assert(state.peekCards.every((card,i)=>card===upcoming[i]),"Meimei exact top cards");usePeek();assert(p.uses===1,"Meimei once per round");
 state.selected.add(0);state.selected.add(1);drawAndReveal();assert(p.hand[0]===upcoming[0]&&p.hand[1]===upcoming[1]&&!state.peekCards.length,"Meimei preview draw order");
 const pre=hand([14,2,4,6,8],mix),tops=hand([14,14,13],["♥","♣","♦"]);
 let best=bestKnownDiscard(pre,tops);const after=pre.slice();best.forEach((i,j)=>after[i]=tops[j]);assert(evaluate(after).score[0]>=3,"Meimei CPU best known");
 // 荔枝：発動後の2局を黒化し、3局目に回復。黒化中の敗北による再発動なし。
 selectedCharacter="荔枝";newGame();p=state.players[0];p.points=17;
 const trigger=r=>{state.round=r;SKILLS[p.name].onSettlement(skillContext(p,{won:false,round:r,stake:3}))};
 trigger(1);assert(p.points===20&&p.readyRound===4&&isBlackened(p)&&iconPath("荔枝").includes("-dark.webp"),"Lizhi refund and dark");
 trigger(2);trigger(3);assert(p.points===20&&p.readyRound===4&&isBlackened(p),"Lizhi cooldown");
 state.round=4;assert(!isBlackened(p)&&iconPath("荔枝").endsWith("lizhi.webp"),"Lizhi recovery");
 trigger(4);assert(p.points===23&&p.readyRound===7,"Lizhi repeat after cooldown");
 assert(peekCount>0&&blockedCount>0,"new abilities simulated");
 // 追加6組の個別発動検証。
 selectedCharacter="金角 & 银角";newGame();p=state.players[0];
 for(const [round,won] of [[1,true],[2,false],[3,false],[4,true]])SKILLS[p.name].onSettlement(skillContext(p,{round,won}));
 assert(p.points===24,"gold and silver alternating");
 selectedCharacter="小山雀";newGame();p=state.players[0];p.hand=hand([14,11,8,5,3],["♥","♥","♥","♠","♦"]);
 SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===22,"flower hearts");
 assert(flowerDiscard(p.hand).every(i=>p.hand[i].s!=="♥"),"flower CPU keeps hearts");
 selectedCharacter="二两";newGame();p=state.players[0];p.initialRole=0;p.hand=hand([7,7,14,9,8],mix);
 SKILLS[p.name].onSettlement(skillContext(p,{won:true}));p.initialRole=1;
 SKILLS[p.name].onSettlement(skillContext(p,{won:true}));p.initialRole=0;
 SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===24,"delivery improvement win");
 selectedCharacter="八斤";newGame();p=state.players[0];state.players[1].points=1;
 for(let k=0;k<3;k++)SKILLS[p.name].onRoundEnd(skillContext(p,{won:true,active:state.players}));
 assert(p.points===20&&p.uses===0&&state.players[1].points===0&&state.players.slice(2).every(q=>q.points===18),"dragon roar cap charges");
 selectedCharacter="猫猫泪";newGame();p=state.players[0];p.points=11;
 SKILLS[p.name].onRoundEnd(skillContext(p,{won:false}));assert(p.points===11&&p.uses===1,"early revival threshold upper");
 p.points=10;SKILLS[p.name].onRoundEnd(skillContext(p,{won:false}));assert(p.points===18&&p.uses===0,"early revival");

 p.points=0;SKILLS[p.name].onRoundEnd(skillContext(p,{won:false}));assert(p.points===0,"no second revival");
 selectedCharacter="流星";newGame();p=state.players[0];
 for(const won of [false,true,false,false,false])SKILLS[p.name].onSettlement(skillContext(p,{won}));
 assert(p.stars===3&&p.points===20,"stars charge cap");
 SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.stars===0&&p.points===28,"stars payoff");
 // 追加5体の能力。
 selectedCharacter="穷奇";$("jokerEnabled").checked=true;newGame();startRound();p=state.players[0];
 p.hand=hand([14,9,8,4,2],mix);state.pile=[{r:15,s:"★"},{r:6,s:"♦"}];applyDraw(p,[0],false,true);
 assert(p.hand.some(isJoker)&&!state.pile.some(isJoker)&&p.uses===0&&p.drawCount===1,"Qiongqi pulls only remaining joker");
 $("jokerEnabled").checked=false;newGame();p=state.players[0];SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===23&&p.uses===0,"Qiongqi no-joker fallback");
 selectedCharacter="獬豸";newGame();p=state.players[0];p.wasBehind=true;SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===24&&p.uses===1,"Xiezhi catch-up win");
 p.wasBehind=false;SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===24,"Xiezhi no catch-up");
 selectedCharacter="盘湖";newGame();p=state.players[0];p.hand=hand([14,9,8,4,2],mix);SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===22&&p.uses===2,"Panhu four suits");for(let i=0;i<3;i++)SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===26&&p.uses===0,"Panhu bonus cap");
 selectedCharacter="巴赫";newGame();p=state.players[0];p.hand=hand([7,7,7,4,2],mix);SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===24&&p.uses===1,"Bahe strong hand");
 selectedCharacter="狻猊";newGame();p=state.players[0];SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===21&&drawLimitFor(p)===1,"Suanni no exchange and limited draw");p.drawCount=1;SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===27,"Suanni victory bonus");
 // v0.8追加5体の能力。
 $("skillMode").value="on";
 selectedCharacter="花椒";newGame();p=state.players[0];p.hand=hand([14,9,7,4,2],mix);for(let n=0;n<4;n++)SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===26&&p.uses===0,"Huajiao different ranks cap");
 selectedCharacter="谛听";newGame();p=state.players[0];state.phase="bet";const readTarget=state.players[1];assert(readHand(p,readTarget)&&p.uses===1&&state.readIntel.name===readTarget.name,"Diting reads before bet");assert(!readHand(p,readTarget),"Diting same round denied");state.readIntel=null;assert(!readTargets(p).includes(readTarget),"Diting repeated target denied");
 selectedCharacter="七十七";newGame();p=state.players[0];p.hand=hand([14,9,7,4,2],mix);SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===21&&!sevenDiscard(p.hand).includes(2),"Qishiqi one seven");
 p.hand=hand([14,7,7,4,2],mix);SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===25,"Qishiqi pair sevens");
 selectedCharacter="令狐紫";newGame();p=state.players[0];p.initialRole=0;p.drawCount=1;p.hand=hand([14,7,7,4,2],mix);SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===22&&p.uses===2,"Linghuzi changed role");
 p.initialRole=1;SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===22,"Linghuzi same role");
 selectedCharacter="刍狗";newGame();p=state.players[0];p.hand=hand([14,7,7,4,2],mix);
 state.players[1].points=1;const target=state.players[1];SKILLS[p.name].onRoundEnd(skillContext(p,{won:false,winners:[target],winningCategory:1}));assert(target.points===0&&p.points===21&&p.uses===2&&state.skillDelta===0,"Chugou transfer clamps");
 // v1.0：最後の6組。実物札、条件境界、回数上限、連勝・配牌時順位を検証。
 assert(NAMES.length===32&&new Set(NAMES).size===32&&NAMES.every(n=>SKILLS[n]),"32 available characters");
 assert(hasConsecutiveRanks(hand([14,2,3,9,9],mix)),"snake ace low");
 assert(hasConsecutiveRanks(hand([12,13,14,5,7],mix)),"snake ace high");
 assert(!hasConsecutiveRanks(hand([13,14,2,7,7],mix)),"snake no wrap");
 assert(!hasConsecutiveRanks(hand([5,5,6,12,15],["♠","♥","♣","♦","★"])),"snake no joker substitution or duplicates");
 assert(!snakeDiscard(hand([2,3,7,9,13],mix)).includes(0)&&!snakeDiscard(hand([2,3,7,9,13],mix)).includes(1),"snake cpu keeps run");
 selectedCharacter="巴陵君";newGame();p=state.players[0];p.hand=hand([14,2,3,8,10],mix);
 for(let n=0;n<4;n++)SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===26&&p.uses===0,"snake cap");
 selectedCharacter="永夜";newGame();p=state.players[0];p.hand=hand([14,2,3,9,15],["♥","♦","♠","♣","★"]);
 SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===22&&p.uses===2,"yongye balanced colors with joker");
 p.hand=hand([14,2,3,9,15],["♥","♦","♥","♣","★"]);SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===22,"yongye unbalanced");
 p.hand=hand([14,2,3,9,10],mix);for(let n=0;n<3;n++)SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===26&&p.uses===0,"yongye cap");
 selectedCharacter="桃桃";newGame();p=state.players[0];
 for(const [won,stake] of [[false,3],[true,1],[true,2],[true,3],[true,3]])SKILLS[p.name].onSettlement(skillContext(p,{won,stake}));
 assert(p.points===28&&p.uses===0,"taotao stakes and cap");
 selectedCharacter="梼杌";newGame();p=state.players[0];
 for(const won of [true,false,true])SKILLS[p.name].onSettlement(skillContext(p,{won}));
 assert(p.points===20&&p.winStreak===1,"taowu streak reset");
 for(const won of [true,true,true])SKILLS[p.name].onSettlement(skillContext(p,{won}));
 assert(p.points===32&&p.winStreak===4,"taowu streak scaling");
 selectedCharacter="骷髅猫";newGame();p=state.players[0];assert(!p.wasLast,"skull cat tied all");
 state.players[0].points=10;state.players[1].points=10;state.players[2].points=20;state.players[3].points=0;dealRound();
 assert(p.wasLast&&!state.players[3].wasLast,"skull cat tied last ignores eliminated");
 p.points=25;SKILLS[p.name].onSettlement(skillContext(p,{won:true}));assert(p.points===27&&p.uses===2,"skull cat uses starting ranking after win");
 for(let n=0;n<3;n++)SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===31&&p.uses===0,"skull cat cap");
 selectedCharacter="翔太";newGame();p=state.players[0];p.hand=hand([7,7,3,4,15],["♥","♦","♣","♠","★"]);
 for(let n=0;n<4;n++)SKILLS[p.name].onSettlement(skillContext(p,{won:false}));assert(p.points===29&&p.uses===0,"xiangtai red pair cap");
 assert(!hasRedPair(hand([7,7,3,4,15],["♥","♠","♣","♦","★"])),"xiangtai no other pair or joker");
 // 勝利スキルは公開・勝者発表が済んでからだけ発動。
 $("cutinEnabled").checked=true;selectedCharacter="天禄";newGame();startRound();
 p=state.players[0];p.hand=hand([14,13,12,11,10],Array(5).fill("♠"));
 for(const q of state.players.slice(1))q.hand=hand([14,9,8,4,2],mix);
 prepareShowdown();assert(p.points===19&&!state.skillEvents.length&&!$("cutinDialog").open,"no spoiler before reveal");
 $("rules").open=true;tick();assert(state.phase==="showdown","pause automatic stage during modal");$("rules").open=false;tick();assert(p.points===19&&!state.winners.length&&!$("cutinDialog").open,"no spoiler before award");
 tick();assert(p.points===23&&state.winners[0]===0&&!state.skillEvents.length&&!$("cutinDialog").open,"normal payout only");
 tick();assert(p.points===26&&$("cutinDialog").open&&$("cutinCharacter").textContent==="天禄","skill after winner");
 clearCutins();
 // 発動時に表示キューが作動し、一括スキップ／次へで安全に閉じられる。
 $("cutinEnabled").checked=true;selectedCharacter="天禄";newGame();p=state.players[0];recordSkill(p,"招財","おやつ +4点",4);recordSkill(p,"食いしん坊","おやつ -1点",-1);
 playPendingCutins();assert($("cutinDialog").open&&$("cutinCharacter").textContent==="天禄","cutin opens");assert($("cutinSkill").textContent==="招財","first cutin");
 advanceCutin();assert($("cutinSkill").textContent==="食いしん坊","second cutin");clearCutins();assert(!$("cutinDialog").open&&cutinQueue.length===0,"skip clear");
 playPendingCutins();assert(!$("cutinDialog").open,"no replay");
 state.cutinEnabled=false;recordSkill(p,"招財","おやつ +4点",4);playPendingCutins();assert(!$("cutinDialog").open,"cutin disabled");
 assert(groupCutins([{actor:"四不像",title:"おすそ分け",message:"A"},{actor:"四不像",title:"おすそ分け",message:"B"}]).length===1,"cutin grouping");
 // タイトルへ戻った際、古い自動進行タイマーを破棄する。
 selectedCharacter="天禄";newGame();startRound();prepareShowdown();const oldTimer=phaseTimer;goHome();assert(state===null&&phaseTimer===null,"exit cancels auto progression");
 // CPU観戦：席指定・ランダム補完・一時停止・全自動進行・脱落・再戦。
 $("playMode").value="spectate";$("cutinEnabled").checked=false;updateSelection();
 spectatorSeats=[];for(const name of NAMES.slice(0,5))toggleSpectatorSeat(name);
 assert(spectatorSeats.length===4,"spectator seats capped");toggleSpectatorSeat(NAMES[0]);assert(spectatorSeats.length===3,"spectator deselect");newGame();
 assert(state.spectator&&state.players.length===4&&spectatorSeats.every(n=>state.players.some(p=>p.name===n))&&new Set(state.players.map(p=>p.name)).size===4,"spectator fill");
 assert($("showdownPanel").innerHTML.includes("賭け役")&&!$("controls").innerHTML.includes("button"),"spectator board and no manual bet");
 $("pauseBtn").onclick();tick();assert(state.phase==="bet"&&state.paused,"spectator pause");$("pauseBtn").onclick();$("spectatorSpeed").value="4";$("spectatorSpeed").onchange();assert(state.speed===4,"spectator speed");tick();assert(state.phase==="draw","resume automatic bet");goHome();
 const specCounts={on:0,off:0};
 for(const mode of ["on","off"])for(const name of NAMES)for(let game=0;game<8;game++){
  $("skillMode").value=mode;$("jokerEnabled").checked=game%2===0;$("cutinEnabled").checked=false;spectatorSeats=[name];newGame();
  assert(state.players[0].name===name&&state.spectator,"spectator includes selected");
  let ticks=0,results=0;
  while(state.phase!=="finish"){
   assert(ticks++<60&&phaseTimer!==null,"spectator auto terminates");
   const phase=state.phase;tick();
   if(phase==="bet"){assert(state.phase==="draw"&&state.pot===state.stake*state.players.filter(p=>p.active).length,"spectator automatic bet")}
   if(state.phase==="result"){
    results++;assert(total()===originalTotal+state.skillDelta&&state.pot===0,"spectator settlement conservation");
    const cards=state.players.flatMap(p=>p.hand).concat(state.pile);
    assert(new Set(cards.map(c=>c.s+c.r)).size===cards.length,"spectator duplicate cards");
    if(mode==="off")assert(state.skillDelta===0&&!state.skillEvents.length,"spectator classic");
   }
  }
  assert(results>0&&results<=8&&phaseTimer===null,"spectator results");
  const ranks=ranking(state.players);assert(ranks.every((row,i)=>!i||ranks[i-1].p.points>=row.p.points),"spectator rankings");
  specCounts[mode]++
 }
 // CPU席0が脱落しても他の3人が続けられる。
 $("skillMode").value="off";newGame(["天禄","福仔","七十七","狻猊"]);state.players[0].points=0;state.phase="result";clearPhaseTimer();assert(!shouldFinish(),"spectator continues after seat zero eliminated");nextRound();assert(state.phase==="bet"&&!state.players[0].active&&state.bettor!==0,"spectator next active dealer");goHome();

 // 総合優勝と最終局の勝者が異なる場合を再現（演出の表示値を直接確認）。
 $("skillMode").value="on";$("pokerBonds").checked=true;newGame(["福仔","翔太","核桃","美美"]);
 assert(Object.keys(state.players[0].bonds).length===2,"multiple poker bonds");
 state.players.forEach(q=>q.hand=hand([2,2,7,8,9],["♥","♦","♠","♣","♥"]));state.players[0].points=36;state.players[1].points=26;state.players[2].points=24;state.players[3].points=4;state.winners=[1];state.lastPot=8;state.phase="finish";
 globalThis.compactRoundRanking=()=>"";globalThis.victoryPortraits=(names,label)=>names.join("・")+" "+label;
 render();assert($("pokerVictory").innerHTML==="福仔 総合優勝！","overall champion portrait");assert($("potLabel").textContent==="36点"&&$("potCaption").textContent==="総合優勝者のおやつ","overall score");assert($("showdownPanel").innerHTML.includes("最終局の手札・勝者：翔太（分配 8点）"),"last round label");
 // 両連携が成立し、別々に残回数が減る。
 state.phase="award";state.winningCategory=1;state.round=1;settleRound();
 assert(state.skillEvents.some(e=>e.title==="福を呼ぶ便り")&&state.skillEvents.some(e=>e.title==="小さな友の絆"),"two overlapping poker bond awards");
 assert(state.players[0].bonds.harvest.shared===0&&state.players[0].bonds.family.shared===0,"independent poker charges");goHome();
 return {spectatorClassic:specCounts.off,spectatorSkills:specCounts.on,roleTests:cases.length,wildRoleTests:wildCases.length,classicGames:counts.off,skillGames:counts.on,secondExchanges:extraCount,peekActivations:peekCount,heTaoBlockedHands:blockedCount,heTaoEligibilityTests:heCases.length,individualSkills:NAMES.length,showdownFlow:"passed",cutinQueue:"passed"}
})()`,context);
for(const file of ["j","q","k","back","joker"])if(!fs.existsSync(path.join(root,"assets/cards",file+".webp")))throw Error("missing card "+file);
for(const file of ["tianlu","tubaoshu","zhuangzhuang","bixie","sibuxiang","hetao","tuye","fuzai","meimei","lizhi","lizhi-dark","kingin","xiaoshanque","erliang","bajin","maomaolei","liuxing","qiongqi","xiezhi","panhu","bahe","suanni","huajiao","diting","qishiqi","linghuzi","chugou","balingjun","yongye","taotao","taowu","kuloumao","xiangtai"])if(!fs.existsSync(path.join(root,"assets/icons",file+".webp")))throw Error("missing icon "+file);
console.log(JSON.stringify(result,null,2));
