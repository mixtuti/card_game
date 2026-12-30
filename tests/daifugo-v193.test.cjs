// v1.9.3: 新しい4つの局ルール型スキルと任意発動の境界条件。
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const ctx=vm.createContext({console});
for(const f of ["config.js","daifugo/skills.js","daifugo/engine.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../js",f),"utf8"),ctx,{filename:f});
console.log(vm.runInContext(`(()=>{
 const ok=(c,m)=>{if(!c)throw Error(m)},d=(r,s)=>({r,s,id:s+r});
 const make=(name,hands,field=null)=>{const g=new Daifugo([name,"壮壮","福仔","四不像"],{rounds:1});g.players.forEach((p,i)=>p.hand=hands[i]);g.turn=0;g.field=field?{...dfGroup(field),player:3}:null;g.spent=field||[];return g};
 let a=d(5,"♥"),b=d(5,"♠"),c=d(9,"♥"),others=[[d(4,"♣"),d(6,"♣")],[d(4,"♦"),d(9,"♣")],[d(6,"♦"),d(10,"♦")]];
 let g=make("二两",[[a,b,c],...others]);ok(g.play([a,b])&&g.turn===1&&g.players[0].uses===2,"ordinary 5 preserves charge");
 g=make("二两",[[a,b,c],...others]);ok(g.activate([a,b])&&g.turn===3&&g.players[0].uses===1&&g.field.rank===5,"two 5 skip two");
 const rev3=d(3,"♥");g=make("二两",[[rev3,c],...others]);ok(g.activate([rev3])&&g.direction===-1&&g.turn===3&&g.players[0].uses===1,"optional direction retained");
 const three5=[d(5,"♣"),a,b];g=make("二两",[[...three5,c],...others]);ok(g.activate(three5)&&g.turn===0&&!g.field,"skip all clears");
 const e=d(8,"♥"),f=d(4,"♠"),h=d(4,"♥"),i=d(3,"♣");
 g=make("二两",[[e,c],[f,h,i],...others.slice(1)]);ok(g.play([e])&&g.phase==="stop8"&&g.turn===1,"reaction");
 ok(!g.decideStop8([f,i])&&g.players[1].uses===Infinity,"invalid stop");
 ok(g.decideStop8([f,h])&&g.field.rank===4&&g.field.count===2&&g.turn===2&&g.players[1].uses===Infinity,"4 changes field");
 g=make("二两",[[e,c],[f,h,i],...others.slice(1)]);g.play([e]);ok(g.decideStop8()&&g.field===null&&g.turn===0&&g.players[1].uses===Infinity,"decline preserves charge");
 const q=d(12,"♥"),r=d(9,"♠"),s=d(9,"♦"),t=d(9,"♣"),u=d(9,"♥");
 g=make("桃桃",[[q,r,d(3,"♥")],[s,d(6,"♥")],[t],[u,d(7,"♠")]]);ok(!g.activate([q],15)&&g.players[0].uses===2,"bomb invalid");
 ok(g.activate([q],9)&&g.spent.includes(r)&&g.players[1].hand.includes(s)&&g.players[3].hand.includes(u)&&g.players[2].hand.includes(t)&&g.players[0].uses===1,"bomb protects opponents with two or fewer cards");
 const tri=[d(3,"♥"),d(3,"♠"),d(3,"♦")];g=make("八斤",[[...tri,c],...others],[{r:15,s:"★",id:"JOKER"}]);g.lock="♣";g.demand={seat:0,rank:14};ok(!g.canPlay(tri)&&g.activate(tri)&&!g.field&&!g.lock&&!g.demand&&g.turn===0,"sandstorm bypass and clear");
 const rev=[d(6,"♥"),d(6,"♠"),d(6,"♦")];g=make("巴赫",[[...rev,c],...others]);ok(g.play(rev)&&!g.revolution&&g.players[0].uses===2,"ordinary triple no revolution");g=make("巴赫",[[...rev,c],...others]);ok(g.activate(rev)&&g.revolution&&!g.field,"manual triple revolution");
 const k=d(13,"♥");g=make("天禄",[[k,a,b],...others]);ok(g.play([k])&&g.players[0].uses===2,"ordinary K no skill");g=make("天禄",[[k,a,b],...others]);ok(g.activate([k])&&g.pending.skill&&g.choose([a])&&g.players[0].uses===1,"optional K");
 let games=0,turns=0,events={};
 for(let n=0;n<200;n++){
  const names=["二两","壮壮","桃桃","八斤",["巴赫","獬豸","荔枝","美美"][n%4]];
  const g=new Daifugo(names,{rounds:3,bonds:true});
  for(let step=0;!g.finished;step++){
   ok(step<1800,"finite");
   if(g.phase==="result"){g.nextRound();continue}
   if(g.phase==="exchange")ok(g.chooseExchange(g.chooseExchangeWeak()),"exchange");
   else if(g.phase==="choose")ok(g.choose(g.chooseWeak()),"choice");
   else if(g.phase==="stop8")ok(g.cpuStop8(),"stop8");
   else if(!g.tryCpuSkill()){const m=g.chooseMove();ok(m?g.play(m):g.pass(),"play")}
   const all=g.players.flatMap(p=>p.hand).concat(g.spent);
   ok(all.length===53&&new Set(all.map(c=>c.id)).size===53,"cards conserved");
   ok(g.players.every(p=>p.uses>=0),"charge");
   for(const e of g.events)if(e.kind)events[e.kind]=(events[e.kind]||0)+1;
   g.events=[];turns++;
  }
  games++;
 }
 return {games,turns,rules:Object.fromEntries(Object.entries(events).filter(([k])=>["rule-stop8","rule-skip5","rule-sandstorm","rule-bomb"].includes(k)))}
})()`,ctx));
