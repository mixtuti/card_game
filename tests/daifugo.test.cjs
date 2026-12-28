// node tests/daifugo.test.cjs。エンジン単体テスト。ブラウザ・外部依存は不要。
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({console,assert});for(const file of ["config.js","daifugo/skills.js","daifugo/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",file),"utf8"),ctx,{filename:file});
const result=vm.runInContext(`(()=>{
 const ok=(c,m)=>{if(!c)throw Error(m)},card=(r,s)=>({r,s,id:r===15?"JOKER":s+r}),h=(r,s)=>card(r,s),j=card(15,"★");
 const g=(names=["天禄","吐宝鼠","壮壮","辟邪"],opts={})=>new Daifugo(names,{rounds:3,skills:false,...opts});
 const field=cs=>({...dfGroup(cs),player:1});
 ok(dfDeck().length===53&&dfDeck(false).length===52,"deck");
 ok(dfLegal([h(2,"♠")],field([h(14,"♦")]),false),"normal 2");
 ok(!dfLegal([h(2,"♠")],field([h(14,"♦")]),true),"revolution 2 low");
 ok(dfLegal([h(3,"♠")],field([j]),true,true)&&!dfLegal([h(3,"♥")],field([j]),false,true),"spade 3");
 ok(!dfLegal([h(3,"♠")],field([j]),false,false),"spade disabled");
 ok(dfLegal([j],field([h(2,"♠")]),true),"joker highest");
 ok(dfLegal([h(9,"♠"),j],field([h(8,"♠"),h(8,"♣")]),false),"joker pair");
 ok(!dfGroup([h(3,"♠"),h(4,"♣")])&&!dfGroup([j,j]),"invalid groups");
 ok(!dfLegal([h(9,"♠")],field([h(8,"♠"),h(8,"♣")]),false),"same count");
 function scenario(game,hands,turn=0,prior=null){game.players.forEach((p,i)=>p.hand=hands[i]);game.turn=turn;game.field=prior;game.finish=[];game.passed.clear();game.spent=[];game.phase="play";game.revolution=false;game.back=false;game.pending=null;game.action=null;game.tasks=[];return game}
 let a=h(8,"♥"),b=h(9,"♥"),other=[h(3,"♣"),h(6,"♦")];
 let x=scenario(g(),[[a,b],other.slice(),[h(4,"♦")],[h(5,"♦")]]);ok(x.play([a])&&x.field===null&&x.turn===0&&x.players[0].hand.length===1,"8 cut");
 x=scenario(g(undefined,{eight:false}),[[a,b],other.slice(),[h(4,"♦")],[h(5,"♦")]]);x.play([a]);ok(x.field.rank===8&&x.turn===1,"8 off");x.pass();x.pass();x.pass();ok(x.field===null&&x.turn===0,"passes clear");
 const fours=[h(6,"♠"),h(6,"♥"),h(6,"♣"),h(6,"♦")],twos=[h(5,"♠"),h(5,"♥"),h(5,"♣"),h(5,"♦")];
 x=scenario(g(),[[...fours,b],[...twos,h(3,"♣")],[h(4,"♦")],[h(5,"♦")]]);x.play(fours);ok(x.revolution&&x.reversed,"revolution");x.play(twos);ok(!x.revolution&&!x.reversed,"revolution back");
 a=h(11,"♥");x=scenario(g(),[[a,b],other.slice(),[h(4,"♦")],[h(5,"♦")]]);x.play([a]);ok(x.back&&x.reversed,"J back");x.pass();x.pass();x.pass();ok(!x.back,"J back reset");
 a=h(7,"♥");x=scenario(g(),[[a,b],other.slice(),[h(4,"♦")],[h(5,"♦")]]);x.play([a]);ok(x.phase==="choose"&&x.pending.kind==="send"&&x.pending.target===1,"7 send prompt");ok(x.choose([b])&&x.players[1].hand.includes(b)&&x.finish[0]===0,"7 send finish");
 a=h(10,"♥");x=scenario(g(),[[a,b],other.slice(),[h(4,"♦")],[h(5,"♦")]]);x.play([a]);ok(x.pending.kind==="discard"&&x.pending.count===1,"10 discard prompt");ok(x.choose([b])&&x.spent.includes(b)&&x.finish[0]===0,"10 discard finish");
 a=h(7,"♥");x=scenario(g(["天禄","荔枝","辟邪","福仔"],{skills:true}),[[a,b],other.slice(),[h(4,"♦")],[h(5,"♦")]]);x.play([a]);ok(x.phase==="play"&&x.players[1].uses===1&&x.players[0].hand.includes(b),"shield prevents transfer");
 a=h(13,"♥");x=scenario(g(["天禄","壮壮","辟邪","福仔"],{skills:true}),[[a,b,h(4,"♥"),h(5,"♥")],other.slice(),[h(4,"♦")],[h(5,"♦")]]);x.activate([a]);ok(x.pending.skill&&x.pending.count===1&&x.player.uses===1,"optional extra discard");x.choose([h(4,"♥")]);
 ok(x.phase==="choose","reject forged card");x.choose(x.player.hand.slice(0,1));ok(x.players[0].hand.length===2&&x.phase==="play","skill leaves cards");
 x=scenario(g(["吐宝鼠","美美","壮壮","辟邪"],{skills:true}),[[h(3,"♣"),h(4,"♣"),h(5,"♣"),h(6,"♣"),h(7,"♣")],[h(4,"♥")],[h(5,"♦")],[h(6,"♦")]],0,field([h(2,"♠")]));x.pass();ok(x.turn===0&&x.field===null&&x.players[0].uses===0,"skill re-lead");
 // 5人：都落ち、交換相手、中立の平民、最下位の確定を検証。
 const fiveNames=["天禄","吐宝鼠","壮壮","辟邪","福仔"];
 let z=scenario(g(fiveNames),[[h(4,"♠")],[h(3,"♥")],[h(4,"♣")],[h(5,"♦")],[h(6,"♠")]],1);
 z.previousOrder=[0,1,2,3,4];z.play(z.player.hand.slice());
 ok(z.fallen[0]===0&&z.players[0].hand.length===0&&z.spent.some(c=>c.id==="♠4")&&z.rankName(0)==="大貧民・都落ち","fall eliminates former champion");
 while(z.phase!=="result"){const move=z.chooseMove();if(move)z.play(move);else z.pass()}
 ok(z.finish.length===5&&z.finish[4]===0&&z.players[0].points===0,"fallen last");
 z.nextRound();ok(z.phase==="exchange"&&z.exchangePending.high===z.previousOrder[0]&&z.exchangePending.low===z.previousOrder[4],"exchange starts before play");
 const middle=z.players[z.previousOrder[2]],middleCards=middle.hand.map(c=>c.id).join(",");
 let num=0;while(z.phase==="exchange"){const t=z.exchangePending,low=z.players[t.low],best=low.hand.slice().sort(dfSort).slice(-t.count);ok(z.chooseExchange(z.chooseExchangeWeak()),"exchange chooses cards");ok(best.every(c=>z.players[t.high].hand.includes(c)),"tax strongest");num++}
 ok(num===2&&middleCards===middle.hand.map(c=>c.id).join(",")&&z.turn===z.previousOrder[4],"middle unchanged and old last starts");
 // 各キャラの全技能を自動戦で実際に発動させる。複数局・設定切り替えも確認。
 let games=0,rounds=0,turns=0,uses=new Set(),ruleCounts={seven:0,ten:0,revolution:0,exchange:0,fall:0},five=0;
 for(const name of NAMES)for(let i=0;i<24;i++){
  const others=NAMES.filter(n=>n!==name).sort(()=>Math.random()-.5).slice(0,i%2===0?4:3);
  const game=new Daifugo([name,...others],{rounds:3,joker:i%4!==0,skills:i%3!==0,eight:i%5!==0,seven:i%5!==1,ten:i%5!==2,revolution:i%5!==3,back:i%5!==4,spade:i%2===0,exchange:i%4!==1,fall:i%3!==1});
  let n=0;
  while(!game.finished){
   if(game.phase==="result"){
    ok(game.finish.length===game.size&&new Set(game.finish).size===game.size,"rank unique");rounds++;game.nextRound();continue
   }
   ok(n++<1200,"game terminates "+name+" "+i);
   if(game.phase==="exchange"){ok(game.chooseExchange(game.chooseExchangeWeak()),"exchange legal");ruleCounts.exchange++}
   else if(game.phase==="stop8"){ok(game.cpuStop8(),"reaction legal")}
   else if(game.phase==="choose"){if(game.pending.kind==="send")ruleCounts.seven++;else ruleCounts.ten++;ok(game.choose(game.chooseWeak()),"choose legal")}
   else if(!game.tryCpuSkill()){const move=game.chooseMove();if(move)ok(game.play(move),"CPU move");else ok(game.pass(),"CPU pass")}
   const cards=game.players.flatMap(p=>p.hand).concat(game.spent);ok(cards.length===(game.options.joker?53:52)&&new Set(cards.map(c=>c.id)).size===cards.length,"card conservation");ok(game.players.every(p=>p.uses>=0&&p.uses<=skillMaxUses(DF_SKILLS[p.name])),"charges");
   if(!game.options.skills)ok(game.players.every(p=>p.uses===0)&&!game.events.some(e=>e.skill),"classic no skills");
   for(const e of game.events){if(e.skill)uses.add(game.players[e.actor].name);if(e.kind==="fall")ruleCounts.fall++}
   if(game.revolution)ruleCounts.revolution++;game.events=[];turns++;
   if(game.phase==="play")ok(game.player.hand.length>0&&!game.passed.has(game.turn),"valid turn");
  }
  rounds++;games++;if(game.size===5)five++;ok(game.results.length===3&&game.players.reduce((sum,p)=>sum+p.points,0)===3*game.size*(game.size-1)/2+game.results.reduce((a,r)=>a+r.bonus.reduce((b,x)=>b+x,0),0),"points scores");
 }
 return {games,five,rounds,turns,skillCharacters:[...uses],skillCount:uses.size,ruleCounts}
})()`,ctx);
console.log(JSON.stringify(result,null,2));
