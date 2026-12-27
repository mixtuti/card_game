"use strict";
// UIに依存しない大富豪エンジン。物理カードは52枚＋任意のジョーカー1枚。
// r: 2〜14（A）/15（JOKER）、s: マーク、id: 一意な札の識別子。
const DF_SUITS=["♠","♥","♦","♣"];
const DF_LABEL={11:"J",12:"Q",13:"K",14:"A",15:"JOKER"};
const DF_RANK_NAMES=["大富豪","富豪","貧民","大貧民"];
const DF_DEFAULT={rounds:3,joker:true,eight:true,revolution:true,seven:true,ten:true,back:true,spade:true,exchange:true,fall:true,skills:true};
const dfLabel=c=>c.r===15?"JOKER":(DF_LABEL[c.r]||c.r)+c.s;
const dfValue=c=>c.r===15?99:c.r===2?15:c.r;
const dfSort=(a,b)=>dfValue(a)-dfValue(b)||DF_SUITS.indexOf(a.s)-DF_SUITS.indexOf(b.s);
function dfDeck(joker=true,rng=Math.random){
 const cards=DF_SUITS.flatMap(s=>Array.from({length:13},(_,i)=>({r:i+2,s,id:s+(i+2)})));
 if(joker)cards.push({r:15,s:"★",id:"JOKER"});
 for(let i=cards.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]]}
 return cards
}
// 同数字1〜4枚。JOKERを組に混ぜる場合、その組の自然札と同じ数字になる。
function dfGroup(cards){
 if(!cards.length||cards.length>4||new Set(cards.map(c=>c.id)).size!==cards.length)return null;
 const natural=cards.filter(c=>c.r!==15),j=cards.length-natural.length;
 if(j>1||!natural.every(c=>c.r===natural[0].r))return null;
 return {cards:cards.slice(),rank:natural.length?natural[0].r:null,count:cards.length,jokerSingle:!natural.length,joker:j>0}
}
function dfStrength(rank,reversed){return (reversed?-1:1)*(rank===2?15:rank)}
function dfLegal(cards,field,reversed,spade=true,lock=null){
 const g=dfGroup(cards);if(!g)return false;if(!field)return true;
 if(g.count!==field.count)return false;
 if(field.jokerSingle)return !!(spade&&g.count===1&&cards[0].r===3&&cards[0].s==="♠");
 if(g.jokerSingle)return true;
 if(lock&&g.cards.some(c=>c.r!==15&&c.s!==lock))return false;
 return dfStrength(g.rank,reversed)>dfStrength(field.rank,reversed)
}
// 同数字の部分集合を全列挙（ジョーカーを加える組も含める）。CPUの候補とヒントで共用。
function dfMoves(hand,field,reversed,spade,lock=null){
 const groups=new Map(),joker=hand.find(c=>c.r===15),out=[];
 for(const c of hand)if(c.r!==15){if(!groups.has(c.r))groups.set(c.r,[]);groups.get(c.r).push(c)}
 for(const cs of groups.values())for(let mask=1;mask<(1<<cs.length);mask++){
  const a=cs.filter((_,i)=>mask&(1<<i));
  if(dfLegal(a,field,reversed,spade,lock))out.push(a);
  if(joker&&a.length<4&&dfLegal([...a,joker],field,reversed,spade,lock))out.push([...a,joker])
 }
 if(joker&&dfLegal([joker],field,reversed,spade,lock))out.push([joker]);return out
}
class Daifugo{
 constructor(names,options={},rng=Math.random){
  if(![4,5].includes(names.length)||new Set(names).size!==names.length||names.some(n=>!DF_SKILLS[n]))throw Error("4 or 5 different characters required");
  this.options={...DF_DEFAULT,...options};this.size=names.length;this.rankNames=this.size===5?["大富豪","富豪","平民","貧民","大貧民"]:DF_RANK_NAMES;this.rng=rng;this.players=names.map((name,i)=>({name,i,hand:[],points:0,uses:1}));
  setupBonds(this.players,this.options.skills&&this.options.bonds,"df");this.round=0;this.results=[];this.log=[];this.events=[];this.nextRound()
 }
 get reversed(){return this.revolution!==this.back}
 get player(){return this.players[this.turn]}
 get active(){return this.players.filter(p=>p.hand.length>0&&!this.finish.includes(p.i))}
 note(message,actor=null,skill=null,kind=null){const e={round:this.round,message,actor,skill,kind};this.log.push(e);this.events.push(e)}
 skill(p){return DF_SKILLS[p.name]}
 use(p,detail){p.bondSkillUsed=true;if(p.name==="荔枝"){const cool=hasBond(p,"knight")?1:2;p.darkUntilTurn=p.turnSerial+cool+1;detail+=" 黒化（次の"+cool+"自手番）"}spendSkillUse(p);this.note(p.name+" · "+this.skill(p).name+"："+detail,p.i,this.skill(p).name)}
 bondNote(p,msg,id=p.bondId){this.note(p.name+" · "+getBond(p,id).title+"："+msg,p.i,getBond(p,id).title)}
 bondGuard(p,msg){for(const id of ["dragons","justice"])if(bondSpend(p,id)){this.bondNote(p,msg+" を防いだ！",id);return true}return false}
 nextSeat(i,pred){for(let n=1;n<=this.size;n++){const j=(i+n*this.direction+this.size)%this.size;if(pred(this.players[j]))return j}return null}
 nextActive(i){return this.nextSeat(i,p=>p.i!==i&&p.hand.length>0&&!this.finish.includes(p.i))}
 nextRound(){
  if(this.round&&this.phase!=="result")return false;
  if(this.round>=this.options.rounds)return false;
  const last=this.results.at(-1)?.order;
  this.round++;this.phase="play";this.finish=[];this.fallen=[];this.previousOrder=last?.slice()||null;this.exchangeQueue=[];this.exchangeHistory=[];this.field=null;this.passed=new Set();this.spent=[];this.revolution=false;this.back=false;this.lock=null;this.direction=1;this.demand=null;this.pending=null;this.tasks=[];this.events=[];this.action=null;
  for(const p of this.players)Object.assign(p,{hand:[],uses:skillRoundUses(this.skill(p),p,this.round,this.options.skills),activeUsed:false,plays:0,passes:0,suits:new Set(),previous:null,previousCount:0,flip:false,intel:null,peeked:new Set(),bonusPoints:0,turnSerial:0,darkUntilTurn:0});
  for(const p of this.players){p.bondSkillUsed=false;p.bondDiamond=false;p.bondPassed=false;const id=bondBoost(p,"df",this.round);if(id)this.bondNote(p,"固有スキル+1回",id)}
  const deck=dfDeck(this.options.joker,this.rng);
  // 局ごとに配り始める席を変え、端数による偏りを軽減する。
  deck.forEach((card,i)=>this.players[(i+this.round-1)%this.size].hand.push(card));this.players.forEach(p=>p.hand.sort(dfSort));
  this.note("第"+this.round+"局：カードを配りました。");
  this.startSeat=last?last[this.size-1]:this.players.find(p=>p.hand.some(c=>c.id==="♦3")).i;
  if(last&&this.options.exchange){
   this.exchangeQueue=[{high:last[0],low:last[this.size-1],count:2},{high:last[1],low:last[this.size-2],count:1}];
   this.beginExchange()
  }else this.startPlay();
  return true
 }
 // 上位の神獣が渡す札を選ぶ。下位からは通常順で最も強い札を自動供出。
 beginExchange(){
  if(!this.exchangeQueue.length){this.exchangePending=null;this.startPlay();return}
  this.exchangePending=this.exchangeQueue.shift();this.turn=this.exchangePending.high;this.phase="exchange";
  const e=this.exchangePending;this.note(this.players[e.high].name+" ↔ "+this.players[e.low].name+"：階級交換 "+e.count+"枚を選択")
 }
 startPlay(){this.phase="play";this.turn=this.startSeat;this.player.activeUsed=false;this.player.turnSerial++;this.note(this.players[this.turn].name+" からスタート！")}
 chooseExchange(cards){
  if(this.phase!=="exchange"||!this.exchangePending)return false;
  const {high,low,count}=this.exchangePending,a=this.players[high],b=this.players[low];
  if(cards.length!==count||new Set(cards).size!==count||!cards.every(c=>a.hand.includes(c)))return false;
  let strong=b.hand.slice().sort(dfSort).slice(-count);
  if(b.uses&&this.skill(b).effect==="tribute"&&b.hand.length>count){strong=b.hand.slice().sort(dfSort).slice(-count-1,-1);this.use(b,"最強札1枚を守りました！")}
  a.hand=a.hand.filter(c=>!cards.includes(c)).concat(strong).sort(dfSort);
  b.hand=b.hand.filter(c=>!strong.includes(c)).concat(cards).sort(dfSort);
  this.exchangeHistory.push({high,low,count,given:cards.slice(),received:strong.slice()});
  this.note(a.name+" ↔ "+b.name+"：階級交換 "+count+"枚 完了",a.i,null,"rule-exchange");
  this.beginExchange();return true
 }
 chooseExchangeWeak(){return this.player.hand.slice().sort(dfSort).slice(0,this.exchangePending.count)}
 rankName(i){if(this.fallen.includes(i))return "大貧民・都落ち";const r=this.finish.indexOf(i);return r<0?null:this.rankNames[r]}

 effective(p=this.player){return this.reversed!==!!p.flip}
 canPlay(cards){return this.phase==="play"&&cards.every(c=>this.player.hand.includes(c))&&dfLegal(cards,this.field,this.effective(),this.options.spade,this.lock)&&this.matchesDemand(cards,this.player)}
 matchesDemand(cards,p){return this.demand?.seat!==p.i||cards.every(c=>c.r===this.demand.rank)}
 moves(p=this.player){return dfMoves(p.hand,this.field,this.effective(p),this.options.spade,this.lock).filter(cs=>this.matchesDemand(cs,p))}
 // 任意発動: 手札の実物札を使用し、53枚/52枚の保存則を崩さない。
 recycleCards(){return this.spent.filter(c=>c.r!==15&&!this.field?.cards.includes(c)).sort((a,b)=>dfStrength(b.r,this.effective())-dfStrength(a.r,this.effective()))}
 skillCards(p=this.player){
  const e=this.skill(p).effect,f=this.field,rev=this.effective(p),single=p.hand.filter(c=>c.r!==15);
  if(e==="split"&&f?.count===2&&!f.jokerSingle)return single.filter(c=>dfStrength(c.r,rev)>dfStrength(f.rank,rev)).map(c=>[c]);
  if(e==="pair"&&f?.count===1&&!f.jokerSingle&&!this.lock)return single.flatMap((c,i)=>single.slice(i+1).filter(x=>x.r===c.r&&(c.r===2||dfStrength(c.r,rev)>dfStrength(f.rank,rev))).map(x=>[c,x]));
  if(e==="wild"&&f?.count===1&&!f.jokerSingle&&p.hand.length>=2&&!p.hand.some(c=>c.r===15))return single.map(c=>[c]);
  if(e==="counter"&&(f?.jokerSingle||!this.options.joker&&f?.count===1&&f.rank===2))return single.filter(c=>c.s==="♠").map(c=>[c]);
  if(e==="step"&&f?.count===1&&!f.jokerSingle)return single.filter(c=>(!this.lock||this.lock===c.s)&&dfStrength(c.r,rev)===dfStrength(f.rank,rev)-1).map(c=>[c]);
  if(["swap","trick"].includes(e)&&this.nextActive(p.i)!==null&&this.players[this.nextActive(p.i)].hand.length>=(e==="trick"?2:1))return p.hand.map(c=>[c]);
  if(e==="tribute"&&this.nextActive(p.i)!==null&&this.players[this.nextActive(p.i)].hand.length>=2)return p.hand.flatMap((c,i)=>p.hand.slice(i+1).map(x=>[c,x]));
  if(e==="recycle"&&this.recycleCards().length)return p.hand.map(c=>[c]);
  return []
 }
 peekTargets(p=this.player){return this.active.filter(q=>q.i!==p.i&&q.hand.length>0&&!p.peeked.has(q.i))}
 canActivate(cards=[],target=null){
  const p=this.player,s=this.skill(p),e=s.effect,f=this.field;
  if(this.phase!=="play"||this.demand?.seat===p.i||!p.uses||p.activeUsed||s.when!=="active"||s.limit&&p.hand.length>s.limit)return false;
  if(["flip","reverse"].includes(e))return !!f&&!f.jokerSingle&&(e!=="flip"||f.count===1)&&dfMoves(p.hand,f,!this.effective(p),this.options.spade,this.lock).length>0;
  if(e==="peek")return target===null?this.peekTargets(p).length>0:this.peekTargets(p).some(q=>q.i===target);
  if(e==="undo")return !!(f?.count===1&&this.players[f.player].hand.length&&f.player!==p.i);
  return this.skillCards().some(cs=>cs.length===cards.length&&cs.every(c=>cards.includes(c)))
 }
 activate(cards=[],target=null){
  if(!this.canActivate(cards,target))return false;
  const p=this.player,e=this.skill(p).effect,n=this.nextActive(p.i),q=this.players[e==="peek"?(target??this.peekTargets(p).sort((a,b)=>(a.i===n?-1:b.i===n?1:0))[0].i):n];p.activeUsed=true;
  if(["wild","pair","split","step","counter"].includes(e)){this.use(p,e==="wild"?"実物札をジョーカーに変化！":e==="pair"?"単体の場に2枚組！":e==="split"?"2枚組の場に単体で対抗！":e==="counter"?"スペードで切り札を撃破！":"1つ弱い札で割り込み！");return this.play(cards,e)}
  if(e==="flip"){p.flip=true;this.use(p,"自分だけ強弱を逆転！")}
  if(e==="reverse"){this.back=!this.back;this.use(p,"場の強弱を逆転！");this.note(this.back?"11バックと同じ逆転が発生。":"一時逆転が解除。",p.i,null,this.back?"rule-eleven":"rule-eleven-back")}
  if(e==="tribute"){for(const a of this.players)if([p.i,q.i].includes(a.intel?.seat))a.intel=null;const pool=q.hand.slice(),xs=[];for(let k=0;k<2;k++)xs.push(pool.splice(Math.floor(this.rng()*pool.length),1)[0]);p.hand=p.hand.filter(a=>!cards.includes(a)).concat(xs).sort(dfSort);q.hand=pool.concat(cards).sort(dfSort);this.use(p,q.name+" と手札を2枚交換！")}
  if(e==="undo"){const x=f=>f.cards[0],c=x(this.field),owner=this.players[this.field.player];for(const a of this.players)if(a.intel?.seat===owner.i)a.intel=null;this.spent=this.spent.filter(a=>a!==c);owner.hand.push(c);owner.hand.sort(dfSort);this.use(p,dfLabel(c)+" を "+owner.name+" に戻し、場を流す！");this.clearField(p.i)}
  if(e==="swap"||e==="trick"){for(const a of this.players)if([p.i,q.i].includes(a.intel?.seat))a.intel=null;const c=cards[0],pool=q.hand.slice(),x1=pool.splice(Math.floor(this.rng()*pool.length),1)[0],x2=e==="trick"?pool[Math.floor(this.rng()*pool.length)]:null,score=a=>a.r===15?99:dfStrength(a.r,this.effective()),x=x2&&score(x2)>score(x1)?x2:x1;p.hand=p.hand.filter(a=>a!==c).concat(x).sort(dfSort);q.hand=q.hand.filter(a=>a!==x).concat(c).sort(dfSort);this.use(p,q.name+" と手札を1枚交換！")}
  if(e==="recycle"){for(const a of this.players)if(a.intel?.seat===p.i)a.intel=null;const c=cards[0],x=this.recycleCards()[0];this.spent=this.spent.filter(a=>a!==x).concat(c);p.hand=p.hand.filter(a=>a!==c).concat(x).sort(dfSort);this.use(p,"捨て札の "+dfLabel(x)+" と交換！")}
  if(e==="peek"){p.peeked.add(q.i);p.intel={name:q.name,cards:q.hand.map(dfLabel),seat:q.i};const stop=q.i===n&&this.field&&this.field.player!==q.i&&!this.passed.has(q.i)&&q.hand.length<=2;this.use(p,q.name+" の手札を確認！"+(stop?" 上がりを阻止し、この場で強制パス！":""));if(stop){const guard=this.skill(q);if(q.uses&&!darkPlayer(q)&&["forcedPass","guard"].includes(guard.when))this.use(q,"強制パスを防ぎました！");else if(!this.bondGuard(q,"強制パス"))this.passed.add(q.i)}}
  return true
 }
 // CPUも人間と同じ発動条件・カード選択を利用。
 tryCpuSkill(){
  const p=this.player,s=this.skill(p),e=s.effect,m=this.moves();
  if(s.when!=="active"||!p.uses||p.activeUsed)return false;
  if(s.scope==="match"&&p.uses===1&&this.round<this.options.rounds&&p.hand.length>5&&m.length)return false;
  if(["flip","reverse"].includes(e))return !m.length&&this.activate();
  if(e==="peek"){const n=this.nextActive(p.i),q=this.peekTargets(p).sort((a,b)=>(a.i===n&&a.hand.length<=2?-1:b.i===n&&b.hand.length<=2?1:a.hand.length-b.hand.length))[0];return !!q&&(q.hand.length<=6||p.hand.length<=5)&&this.activate([],q.i)}
  if(e==="undo")return !m.length&&this.activate();
  const options=this.skillCards().filter(cs=>this.canActivate(cs));
  if(!options.length)return false;
  if(e==="pair"||e==="split")return this.activate(options[0]);
  if(["wild","step","counter"].includes(e))return (!m.length)&&this.activate(options[0]);
  const weak=options.sort((a,b)=>dfStrength(a[0].r,this.effective())-dfStrength(b[0].r,this.effective()))[0];
  if(e==="swap"||e==="trick"||e==="tribute")return (!m.length||p.hand.length<=5)&&this.activate(weak);
  if(e==="recycle")return dfStrength(this.recycleCards()[0].r,this.effective())>dfStrength(weak[0].r,this.effective())&&this.activate(weak);
  return false
 }
 // CPUは隠れた手札を見ず、選択肢から弱い札と多枚数の組を優先。革命・8切りも考慮。
 chooseMove(){
  const choices=this.moves(),p=this.player;if(!choices.length)return null;
  const score=cs=>{
   const g=dfGroup(cs);if(cs.length===p.hand.length)return -10000;
   const strength=g.jokerSingle?30:dfStrength(g.rank,this.effective())+(this.effective()?16:0);
   // 看破で得た公開直後の手札情報は判断材料にする（他の隠れ札は見ない）。
   const known=p.intel?.cards||[],unanswerable=known.length&&g.count===1&&!g.jokerSingle&&known.every(x=>x!=="JOKER"&&dfStrength(({A:14,K:13,Q:12,J:11}[x.slice(0,-1)]||+x.slice(0,-1)),this.reversed)<=dfStrength(g.rank,this.reversed));
   return strength-(unanswerable?3:0)-(this.field?0:cs.length*4)+(g.joker?9:0)+(g.count===4&&this.options.revolution?3:0)-(g.rank===8&&this.options.eight?3:0)
  };
  return choices.sort((a,b)=>score(a)-score(b)||b.length-a.length)[0]
 }
 skillContext(p,g){
  const suits=new Set(g.cards.filter(c=>c.r!==15).map(c=>c.s));
  for(const s of suits)p.suits.add(s);
  return {rank:g.rank,count:g.count,joker:g.joker,left:p.hand.length,suits,allSuits:p.suits.size===4,previous:p.previous,previousCount:p.previousCount,plays:p.plays,passes:p.passes,round:this.round,jokerEnabled:this.options.joker,revolution:this.revolution,revolutionEnabled:this.options.revolution,most:this.active.every(q=>q.hand.length<=p.hand.length),opponentNear:this.active.some(q=>q!==p&&q.hand.length<=3)}
 }
 play(cards,mode=null){
  if(!mode&&!this.canPlay(cards))return false;
  const p=this.player,raw=dfGroup(cards);
  if(!raw||!cards.every(c=>p.hand.includes(c)))return false;
  const g=mode==="wild"?{...raw,rank:null,jokerSingle:true,joker:true}:raw,counter=mode==="counter"||this.field?.jokerSingle&&g.rank===3;
  p.flip=false;if(this.demand?.seat===p.i)this.demand=null;
  for(const q of this.players)if(q.intel?.seat===p.i)q.intel=null;
  p.hand=p.hand.filter(c=>!cards.includes(c));this.spent.push(...cards);p.plays++;if(cards.some(c=>c.s==="♦"))p.bondDiamond=true;
  this.field={...g,player:p.i};this.action={actor:p.i,clear:!!counter||mode==="pair"&&g.rank===2,skip:false};
  this.note(p.name+"： "+cards.map(dfLabel).join(" "));
  if(mode==="pair"&&g.rank===2)this.note("双尾の大逆転！ 2のペアで場を流します。",p.i,null,"rule-combo");
  if(counter)this.note((mode==="counter"?"スペード返し":"♠3返し")+"！ 場を流します。",p.i,null,"rule-counter");
  if(this.options.revolution&&g.count===4){this.revolution=!this.revolution;this.note(this.revolution?"革命！ 強さが逆転します。":"革命返し！ 革命が解除されました。",p.i,null,this.revolution?"rule-revolution":"rule-revolution-back")}
  const count=r=>["wild","counter"].includes(mode)?0:cards.filter(c=>c.r===r).length;
  if(this.options.back&&count(11)){this.back=!this.back;this.note(this.back?"11バック！ 場が流れるまで強さが逆転。":"11バック解除！",p.i,null,this.back?"rule-eleven":"rule-eleven-back")}
  if(this.options.eight&&count(8)){this.action.clear=true;this.note("8切り！ 場を流します。",p.i,null,"rule-eight")}
  // 7/10の追加操作を先に処理し、その後に固有スキルを処理する。
  this.tasks=[];
  if(this.options.seven&&count(7))this.tasks.push({kind:"send",count:count(7),skill:false});
  if(this.options.ten&&count(10))this.tasks.push({kind:"discard",count:count(10),skill:false});
  const ctx=this.skillContext(p,g),skill=this.skill(p);
  if(this.options.skills&&p.uses>0&&p.hand.length&&skill.when==="play"&&skill.check(ctx)){
   if(skill.effect==="lock"&&!this.action.clear&&!this.lock){this.lock=[...ctx.suits][0];this.use(p,this.lock+" 縛り！");this.note(this.lock+" 以外の実物札を出せません。",p.i,null,"rule-lock")}
   else if(skill.effect==="direction"&&this.active.length>2){this.direction*=-1;this.use(p,this.direction<0?"反時計回り！":"時計回り！");this.note("手番の順番が変わりました。",p.i,null,this.direction<0?"rule-reverse":"rule-reverse-back")}
   else if(skill.effect==="demand"&&!this.action.clear){const order=[3,4,5,6,7,8,9,10,11,12,13,14,2];if(this.reversed)order.reverse();const rank=order[order.indexOf(g.rank)+1];if(rank!==undefined){this.action.demandRank=rank;this.use(p,"次の相手に "+(DF_LABEL[rank]||rank)+" を指定！")}}
   else if(skill.effect==="revolt"){this.revolution=!this.revolution;const combo=p.hand.length<=5;this.use(p,(this.revolution?"三枚革命！":"三枚革命返し！")+(combo?" さらに場を流す！":""));if(combo)this.action.clear=true;this.note(this.revolution?"三枚革命！ 強さが逆転。":"三枚革命返し！ 革命解除。",p.i,null,this.revolution?"rule-revolution":"rule-revolution-back")}
   else if(skill.effect==="clear"&&!this.action.clear){this.use(p,"場を流す！");this.action.clear=true;if(p.name==="盘湖")p.suits.clear();if(p.name==="狻猊")p.passes=0}
   else if(skill.effect==="skip")this.action.skip=true;
   else if(skill.effect==="discard"||skill.effect==="send")this.tasks.push({kind:skill.effect,count:1,skill:true})
  }
  if(bondLeft(p,"brothers")&&g.count===1&&!g.joker&&[11,12,13,14,2].includes(g.rank))this.action.bondDiscard=true;
  p.previous=g.rank;p.previousCount=g.count;this.processTasks();return true
 }
 // 通常の渡し／捨てとスキルを逐次処理する。選択はプレイヤーまたはCPUから受け取る。
 processTasks(){
  const p=this.players[this.action.actor];this.pending=null;
  while(this.tasks.length){
   const t=this.tasks.shift();t.count=Math.min(t.count,Math.max(0,p.hand.length-(t.skill?1:0)));
   if(t.count<=0)continue;
   if(!t.skill)this.note((t.kind==="send"?"7渡し：次の相手へ":"10捨て：手札から")+t.count+"枚"+(t.kind==="send"?"渡す。":"捨てる。"),p.i,null,t.kind==="send"?"rule-seven":"rule-ten");
   if(t.kind==="send"){
    t.target=this.nextActive(p.i);if(t.target===null)continue;
    const target=this.players[t.target],guard=this.skill(target);
    if(t.skill)this.use(p,"次の相手へ札を1枚渡す！");
    if(this.options.skills&&target.uses>0&&!darkPlayer(target)&&["receive","guard"].includes(guard.when)&&guard.check({left:target.hand.length})){const blocked=Math.min(t.count,guard.amount||1);this.use(target,"受け取る札を"+blocked+"枚防ぎました！");t.count-=blocked}
    if(t.count>0&&this.bondGuard(target,"受け取る札1枚"))t.count--;
   }else if(t.skill)this.use(p,"追加で札を1枚捨てる！");
   if(t.count<=0)continue;
   this.pending={...t,actor:p.i};this.phase="choose";return
  }
  this.completePlay()
 }
 choose(cards){
  const t=this.pending;if(this.phase!=="choose"||!t)return false;
  const p=this.players[t.actor];
  if(cards.length!==t.count||new Set(cards).size!==cards.length||!cards.every(c=>p.hand.includes(c)))return false;
  p.hand=p.hand.filter(c=>!cards.includes(c));
  if(t.kind==="send"){const q=this.players[t.target];for(const x of this.players)if(x.intel?.seat===q.i)x.intel=null;q.hand.push(...cards);q.hand.sort(dfSort);this.note(p.name+" が "+q.name+" に "+cards.length+"枚渡しました。")}
  else{this.spent.push(...cards);this.note(p.name+" が "+cards.length+"枚捨てました。")}
  this.processTasks();return true
 }
 chooseWeak(){
  const p=this.players[this.pending.actor],rev=this.reversed;
  return p.hand.slice().sort((a,b)=>(a.r===15?99:dfStrength(a.r,rev))-(b.r===15?99:dfStrength(b.r,rev))).slice(0,this.pending.count)
 }
 pass(){
  if(this.phase!=="play"||!this.field)return false;
  const p=this.player;if(this.demand?.seat===p.i&&this.moves().length)return false;if(this.demand?.seat===p.i)this.demand=null;p.flip=false;p.passes++;p.bondPassed=true;const skill=this.skill(p);
  this.note(p.name+"：パス");
  if(this.options.skills&&p.uses>0&&skill.when==="pass"&&skill.check({left:p.hand.length,passes:p.passes,canPlay:this.moves().length>0})){
   if(skill.effect==="soft"){const next=this.nextSeat(p.i,q=>q.i!==p.i&&q.i!==this.field.player&&q.hand.length&&!this.passed.has(q.i));if(next!==null){this.use(p,"パスしてもこの場に残る！");this.turn=next;this.player.activeUsed=false;this.player.turnSerial++;return true}} else {
    this.use(p,"場を流し、自分から出し直す！");this.clearField(p.i);return true
   }
  }
  this.passed.add(p.i);this.advance(p.i);return true
 }
 completePlay(){
  const a=this.action,p=this.players[a.actor];this.pending=null;this.action=null;this.phase="play";
  if(a.bondDiscard&&p.hand.length>=2){const c=p.hand.filter(c=>c.r!==15).sort((a,b)=>dfStrength(a.r,this.reversed)-dfStrength(b.r,this.reversed))[0];if(c&&bondSpend(p,"brothers")){p.hand=p.hand.filter(x=>x!==c);this.spent.push(c);for(const q of this.players)if(q.intel?.seat===p.i)q.intel=null;this.bondNote(p,dfLabel(c)+" を追加で捨てた！","brothers")}}
  if(!p.hand.length){
   this.finish.push(p.i);
   if(p.uses&&this.skill(p).effect==="bonus"&&this.finish.length<=2&&this.skill(p).check({allSuits:p.suits.size===4})){p.points++;p.bonusPoints++;this.use(p,"順位点に加えて+1点！")}
   this.note(p.name+"："+this.rankNames[this.finish.length-1]+"で上がり！",p.i,null,"rule-finish");
   // 二局目以降、前局大富豪が最初に上がれなかった瞬間に都落ち。残り札は捨て札ゾーンへ。
   if(this.options.fall&&this.finish.length===1&&this.previousOrder&&this.previousOrder[0]!==p.i){
    const q=this.players[this.previousOrder[0]];
    if(q.uses&&this.skill(q).effect==="fallguard"){this.use(q,"都落ちを免れました！")}
    else {this.fallen.push(q.i);this.spent.push(...q.hand);q.hand=[];this.passed.delete(q.i);this.note(q.name+"：都落ち！ 大貧民が確定。",q.i,null,"fall")}
   }
  }
  if(this.finish.length+this.fallen.length>=this.size-1){this.completeRound();return}
  if(a.skip&&!a.clear&&p.hand.length>0&&p.uses>0){
   const next=this.nextSeat(p.i,q=>q.i!==p.i&&q.hand.length&&!this.passed.has(q.i));
   if(next!==null){
    this.use(p,this.players[next].name+" をこの場でパスさせる！");
    const target=this.players[next],guard=this.skill(target);
    if(this.options.skills&&target.uses>0&&!darkPlayer(target)&&["forcedPass","guard"].includes(guard.when)){this.use(target,"強制パスを防ぎました！")}
    else if(!this.bondGuard(target,"強制パス"))this.passed.add(next)
   }
  }
  if(a.clear)this.clearField(p.i);else {this.advance(p.i);if(a.demandRank!==undefined&&this.field&&this.phase==="play"){const q=this.player;if(q.name==="荔枝"&&q.uses&&!darkPlayer(q))this.use(q,"数字指定を防いだ！");else if(!this.bondGuard(q,"数字指定")){this.demand={seat:q.i,rank:a.demandRank};this.note(q.name+" は "+(DF_LABEL[a.demandRank]||a.demandRank)+" 限定。",p.i,null,"rule-demand")}}}
 }
 // 場の最後の出し手以外に参加できる相手がいなければ場を流す。
 advance(from){
  const owner=this.field.player;
  const next=this.nextSeat(from,q=>q.i!==owner&&q.hand.length>0&&!this.finish.includes(q.i)&&!this.passed.has(q.i));
  if(next===null)this.clearField(owner);
  else{this.turn=next;this.player.activeUsed=false;this.player.turnSerial++;this.phase="play"}
 }
 clearField(leader){
  this.field=null;this.passed.clear();this.back=false;this.lock=null;this.demand=null;
  this.turn=this.players[leader].hand.length?leader:this.nextActive(leader);this.player.activeUsed=false;this.player.turnSerial++;this.phase="play";
  this.note("場が流れました。"+this.player.name+" から出し直し。")
 }
 completeRound(){
  const rest=this.players.filter(p=>!this.finish.includes(p.i)&&!this.fallen.includes(p.i));this.finish.push(...rest.map(p=>p.i),...this.fallen);
  this.finish.forEach((i,r)=>this.players[i].points+=this.size-1-r);
  bondSharedPairs(this.players,(id,a,b)=>id==="reunion"&&this.finish[0]!==a.i&&this.finish[0]!==b.i&&Math.max(this.finish.indexOf(a.i),this.finish.indexOf(b.i))>=this.size-2?1:["judge","underworld"].includes(id)&&a.bondSkillUsed&&b.bondSkillUsed?1:id==="harvest"&&a.bondDiamond&&b.bondDiamond?1:id==="family"&&[a.i,b.i].includes(this.finish[0])?1:id==="hospitality"&&a.bondPassed&&b.bondPassed&&![a.i,b.i].includes(this.finish.at(-1))?1:0,(pair,a,b,n)=>{for(const p of [a,b]){p.points+=n;p.bonusPoints+=n}this.bondNote(a,a.name+"・"+b.name+" それぞれ+"+n+"点",pair.id)});
  this.results.push({round:this.round,order:this.finish.slice(),bonus:this.players.map(p=>p.bonusPoints)});this.phase="result";this.pending=null;
  this.note("第"+this.round+"局終了："+this.finish.map((i,r)=>this.rankNames[r]+" "+this.players[i].name).join(" ／ "))
 }
 get finished(){return this.phase==="result"&&this.round>=this.options.rounds}
}
