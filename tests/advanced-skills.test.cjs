// 任意発動、対局状態へのルール干渉とカード保存則を個別に確認。
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const ctx=vm.createContext({console});
for(const f of ["config.js","daifugo/skills.js","daifugo/engine.js","seven/skills.js","seven/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
console.log(vm.runInContext(`(()=>{
 const ok=(c,m)=>{if(!c)throw Error(m)},d=(r,s)=>({r,s,id:r===15?"JOKER":s+r}),s=(n,m)=>({n,s:m,id:m+n});
 function df(name,hand,field=null){const g=new Daifugo([name,"天禄","壮壮","福仔"].map((n,i)=>i&&n===name?"猫猫泪":n),{skills:true},()=>0.4);
  g.turn=0;g.players[0].hand=hand;g.players[1].hand=[d(4,"♣"),d(5,"♣"),d(11,"♣")];g.players[2].hand=[d(6,"♣")];g.players[3].hand=[d(9,"♣")];g.field=field?{...dfGroup(field),player:1}:null;g.spent=field||[];return g}
 let a=d(3,"♥"),b=d(4,"♦"),g=df("穷奇",[a,b],[d(2,"♥")]);ok(g.canActivate([a])&&g.activate([a])&&g.field.jokerSingle&&g.spent.includes(a)&&g.players[0].uses===0,"wild plays real card");
 a=d(9,"♥");b=d(9,"♦");g=df("核桃",[a,b,d(5,"♥")],[d(6,"♥")]);ok(!g.canPlay([a,b])&&g.activate([a,b])&&g.field.count===2,"pair breaker");
 a=d(10,"♦");g=df("令狐紫",[a,d(4,"♥")],[d(9,"♥"),d(9,"♦")]);ok(g.activate([a])&&g.field.count===1&&g.phase==="choose","single against pair");
 a=d(3,"♥");g=df("兔爷",[a,d(4,"♦")],[d(9,"♥")]);ok(!g.canPlay([a])&&g.activate()&&g.canPlay([a])&&g.play([a])&&!g.players[0].flip&&!g.reversed,"personal not global reverse");
 a=d(6,"♥");g=df("小山雀",[a,d(5,"♥")]);g.activate([a]);ok(g.lock==="♥"&&!dfLegal([d(10,"♦")],g.field,false,true,g.lock)&&dfLegal([d(10,"♥")],g.field,false,true,g.lock),"suit lock");g.clearField(0);ok(!g.lock,"lock resets");
 const three=[d(6,"♠"),d(6,"♥"),d(6,"♦")];g=df("巴赫",[...three,d(8,"♥")]);g.activate(three);ok(g.revolution&&g.players[0].uses===1,"three revolution");
 a=d(3,"♥");g=df("花椒",[a,b]);const x=d(14,"♦");g.spent.push(x);ok(g.activate([a])&&g.players[0].hand.includes(x)&&g.spent.includes(a)&&!g.spent.includes(x),"recycle conserved");
 g=df("骷髅猫",[a,b],[d(14,"♥")]);const old=g.field.cards[0];ok(g.activate()&&!g.field&&g.turn===0&&g.players[1].hand.includes(old)&&!g.spent.includes(old),"undo conserved");
 g=df("谛听",[a,b]);ok(g.activate()&&g.player.intel.cards.length===1&&g.player.intel.cards[0]==="合法札あり","private peek");
 g=df("猫猫泪",[a,b]);g.previousOrder=[0,1,2,3];g.turn=1;g.players[1].hand=[d(3,"♣")];g.play(g.players[1].hand.slice());ok(!g.fallen.includes(0)&&g.players[0].uses===0,"revival protects from fall");
 function seven(name,hand){const g=new SevenGame([name,"天禄","壮壮","福仔"].map((n,i)=>i&&n===name?"猫猫泪":n),{skills:true});g.turn=0;g.players[0].hand=hand;g.players[1].hand=[s(6,"♦"),s(9,"♣"),s(3,"♣"),s(2,"♣")];g.players[2].hand=[s(8,"♦"),s(3,"♠")];g.players[3].hand=[s(8,"♥"),s(4,"♦")];return g}
 a=s(5,"♥");g=seven("辟邪",[a,s(3,"♣")]);ok(!g.canPlay(a)&&g.activate(a)&&g.board.has(a.id)&&!g.board.has("♥6")&&g.adjacent(s(4,"♥")),"bridge creates island");
 a=s(6,"♥");g=seven("核桃",[a,s(6,"♠"),s(3,"♥")]);g.play(a);ok(g.board.has("♠6")&&g.players[0].hand.length===1,"same-number placement");
 a=s(6,"♥");g=seven("小山雀",[a,s(3,"♣")]);g.play(a);ok(g.locks.get("♥")===0&&!g.isLegal(s(5,"♥"),g.players[1]),"row lock");g.releaseLocks(0);ok(g.isLegal(s(5,"♥"),g.players[1]),"lock release");
 g=seven("美美",[s(3,"♥"),s(8,"♠")]);a=g.players[1].hand[0];g.placeCard(g.players[1],a);ok(g.activate()&&!g.board.has(a.id)&&g.players[1].hand.includes(a),"undo");
 g=seven("花椒",[s(5,"♦"),s(3,"♥")]);ok(g.activate()&&g.board.has("♦6")&&g.moves().some(c=>c.id==="♦5"),"force placement");
 g=seven("穷奇",[s(4,"♥"),s(3,"♥")]);ok(g.activate(g.player.hand[0])&&g.player.hand.some(c=>c.id==="♦6"),"trick exchange");
 g=seven("荔枝",[s(4,"♥"),s(3,"♥")]);g.player.passes=3;g.pass();ok(g.players[0].passes===2&&!g.eliminated.includes(0),"revive");
 g=seven("二两",[s(4,"♣"),s(3,"♥")]);g.board.set("♣5",s(5,"♣"));g.play(g.player.hand[0]);ok(g.direction===1&&g.turn===2&&g.players[1].passes===0,"skip next without consuming pass");
 g=seven("八斤",[s(8,"♠"),s(3,"♥")]);g.play(g.player.hand[0]);ok(g.players[1].passes===1,"roar pressure");
 ok(Object.keys(DF_SKILLS).length===NAMES.length&&Object.keys(S7_SKILLS).length===NAMES.length&&NAMES.every(n=>SKILLS[n]&&DF_SKILLS[n]&&S7_SKILLS[n]),"complete skill definitions");
 return "新能力：特殊出札・反転・縛り・革命・捨て札回収・都落ち回避・看破・飛び越し・同時配置・列封鎖・巻き戻し・強制配置・交換・パス救済・次手番スキップ・龍吼 OK"
})()`,ctx));
