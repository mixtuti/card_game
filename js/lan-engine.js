"use strict";
// LANはホストだけが本編のゲームエンジンを動かす。ゲストは公開された投影と、ホストが発行した操作IDのみを扱う。
const LAN_GAMES={poker:{title:"5枚ポーカー",size:4,rounds:8},df:{title:"大富豪",size:5,rounds:3},seven:{title:"7並べ",size:5,rounds:3},bridge:{title:"セブンブリッジ",size:4,rounds:1},snack:{title:"おやつ取り合い",size:5,rounds:7},sweets:{title:"彩菓つなぎ",size:5,rounds:3},blackjack:{title:"ブラックジャック",size:5,rounds:5}};
const LAN_PROTOCOL=11;
const lanCardId=(c,i)=>String(c.id??i);
const lanCard=(c,i)=>({id:lanCardId(c,i),s:c.s,r:c.r??c.n,n:c.n,num:c.num,color:c.color,kind:c.kind,joker:!!(c.joker||c.j||c.r===15),bjOverride:c.bjOverride});
const lanLabel=(c,game)=>game==="sweets"?ctLabel(c):c.joker||c.j||c.r===15?"JOKER":(c.s||"")+({1:"A",11:"J",12:"Q",13:"K",14:"A"}[c.r??c.n]||c.r||c.n);
const lanSkill=(game,n,role="player")=>{const sk=({poker:SKILLS,df:DF_SKILLS,seven:S7_SKILLS,bridge:BRIDGE_SKILLS,snack:SN_SKILLS,sweets:CT_SKILLS,blackjack:BJ_SKILLS}[game]||{})[n]||{};return game==="blackjack"?sk[role]||{}:sk};

class LanMatch{
 constructor(game,names,opt={}){
  if(!LAN_GAMES[game]||names.length!==LAN_GAMES[game].size||new Set(names).size!==names.length||names.some(n=>!NAMES.includes(n)))throw Error("参加者の構成が不正");
  this.id=globalThis.DeerProgress?.uid()||"lan-"+Date.now()+"-"+Math.random();this.game=game;this.opt={rounds:LAN_GAMES[game].rounds,skills:true,bonds:true,joker:true,...opt};this.opt.bonds=this.opt.bonds&&this.opt.skills&&game!=="blackjack";this.seq=0;this.humans=Math.max(2,Math.min(names.length,Number.isInteger(this.opt.humans)?this.opt.humans:2));this.humanSeats=new Set(Array.from({length:this.humans},(_,i)=>i));this.commands=names.map(()=>new Map());this.token=0;this.eventOffset=0;
  const o=this.opt,rng=o.rng||Math.random;
  if(game==="poker"){
   globalThis.POKER_LAN=true;globalThis.POKER_LAN_HUMAN_SEATS=this.humanSeats;GAME_CONFIG.rounds=o.rounds;Object.assign($("playMode"),{value:"spectate"});$("skillMode").value=o.skills?"on":"off";$("pokerBonds").checked=o.bonds;$("cutinEnabled").checked=false;$("jokerEnabled").checked=o.joker;$("pokerRaiseEnabled").checked=false;$("pokerMultiplierEnabled").checked=o.multiplier!==false;$("sortMode").value="rank";newGame(names);this.g=state;clearPhaseTimer();this.pkSeat=null;this.pkStage="bet";this.pkIntel={};this.pkPeek={};
  }else if(game==="df")this.g=new Daifugo(names,o,rng);
  else if(game==="seven")this.g=new SevenGame(names,o,rng);
  else if(game==="bridge")this.g=new BridgeGame(names,rng,o);
  else if(game==="snack")this.g=new SnackGame(names,rng,o);
  else if(game==="sweets")this.g=new SweetsGame(names,{...o,rng,humans:this.humans,rules:o.rules||{}});
  else this.g=new BlackjackGame(names,{...o,rng});
 }
 get finished(){const g=this.g;return this.game==="poker"?g.phase==="finish"||g.phase==="result"&&shouldFinish():this.game==="bridge"?g.phase==="result":g.finished}
 get result(){return ["result","finish"].includes(this.g.phase)}
 get actor(){
  const g=this.g;if(this.result)return null;
  if(this.game==="snack")return g.players.find(p=>!p.choice)?.i??null;
  if(this.game==="poker")return g.phase==="bet"?g.bettor:g.phase==="draw"?this.pkSeat:null;
  return g.turn
 }
 canAct(seat){return !this.result&&this.actor===seat}
 advancePK(){
  const g=this.g;const order=g.players.filter(x=>x.active).sort((a,b)=>((a.i-g.bettor+4)%4)-((b.i-g.bettor+4)%4)).map(x=>x.i);
  let n=this.pkSeat===null?0:order.indexOf(this.pkSeat)+1;
  while(n<order.length&&g.players[order[n]].folded)n++;
  if(n<order.length){this.pkSeat=order[n];this.pkStage="draw";return true}
  this.pkSeat=null;this.pkStage="reveal";g.tacticsDone=true;enterShowdown();clearPhaseTimer();return true
 }
 pkStart(n){const g=this.g;g.stake=n;startRound();clearPhaseTimer();this.pkSeat=null;this.pkStage="draw";this.pkIntel={};this.pkPeek={};for(const p of g.players)p.lanPeekOrdered=false;return this.advancePK()}
 pkFinishDraw(p){if(canExtra(p)){this.pkStage="extra";return true}if(tacticEligible(p)&&!SKILLS[p.name].pre){this.pkStage="tactic";return true}return this.advancePK()}
 pkFinishExtra(p){if(tacticEligible(p)&&!SKILLS[p.name].pre){this.pkStage="tactic";return true}return this.advancePK()}
 cpu(){
  const g=this.g,id=this.game;if(this.result)return false;
  if(id==="poker"){
   if(g.phase==="bet"){const p=g.players[g.bettor],ev=handEvaluation(p);return this.pkStart(Math.min(maxStake(),ev?.score[0]>=2?3:ev?.score[0]===1?2:1))}
   if(g.phase==="draw"){const p=g.players[this.pkSeat];performCpuDraw(p);if(!SKILLS[p.name].pre)cpuTactic(p);return this.advancePK()}
   if(g.phase==="showdown"){revealShowdown();clearPhaseTimer();return true}
   if(g.phase==="revealed"){awardRound();clearPhaseTimer();return true}
   if(g.phase==="award"){settleRound();clearPhaseTimer();return true}
   return false
  }
  if(id==="snack")return g.chooseCpu(this.actor);
  if(id==="df"){
   if(g.phase==="exchange")return g.chooseExchange(g.chooseExchangeWeak());
   if(g.phase==="stop8")return g.cpuStop8();
   if(g.phase==="choose")return g.choose(g.chooseWeak());
   return g.tryCpuSkill()||((m)=>m?g.play(m):g.pass())(g.chooseMove())
  }
  if(id==="seven")return g.tryCpuSkill()||((m)=>m?g.play(m):g.pass())(g.chooseCpuMove());
  return g.cpu()
 }
 next(){if(!this.result||this.finished)return false;this.pkSeat=null;this.pkStage="bet";this.pkIntel={};this.pkPeek={};if(this.game==="poker"){nextRound();clearPhaseTimer();return true}if(this.game==="snack")return this.g.next();return this.g.nextRound()}
 // 引数は自分の札IDだけ。ホストが現在のエンジン状態で照合する。未選択の相手札や山札を受信データから操作できない。
 actions(seat,selected=[],preview=false){
  const g=this.g,id=this.game,p=g.players[seat],h=p.hand||[],found=selected.map(i=>h.find((c,j)=>lanCardId(c,j)===String(i)));
  const cs=found,valid=found.every(Boolean)&&new Set(found).size===found.length,ids=cs.map(c=>c?.id),out=[],map=this.commands[seat];if(!map)return out;map.clear();
  const add=(label,fn,kind="normal")=>{const key=this.seq+"-"+(++this.token);map.set(key,fn);out.push({key,label,kind})},skill=(label,fn)=>add("✦ "+label,fn,"skill"),label=c=>lanLabel(c,id);
  if(!valid||!this.canAct(seat))return out;
  if(id==="poker"){
   const sk=SKILLS[p.name],index=cs.map(c=>h.indexOf(c)),t=sk.tactic;
   if(g.phase==="bet"){
    for(let n=1;n<=maxStake();n++)add(n+"点を賭ける",()=>this.pkStart(n));
    for(const q of readTargets(p))skill(q.name+"の配牌情報",()=>{if(!readHand(p,q))return false;this.pkIntel[seat]=g.readIntel;return true});
   }else if(g.phase==="draw"){
    if(this.pkStage==="draw"){
     if(index.length<=drawLimitFor(p,false)){add(index.length?index.length+"枚交換":"交換せず進む",()=>{if(!applyDraw(p,index,false))return false;return this.pkFinishDraw(p)});
      if(index.length&&canAttract(p))skill("ジョーカーを引き寄せ交換",()=>applyDraw(p,index,false,true)&&this.pkFinishDraw(p));
      if(index.length&&topTwoEligible(p)&&g.pile.length>=index.length+1&&preview){for(const [j,c] of g.pile.slice(-index.length-1).reverse().slice(index.length-1).entries())skill("交換の最後に "+label(c)+" を選ぶ",()=>applyDraw(p,index,false,false,j)&&this.pkFinishDraw(p));}
     }
     if(canPeek(p))skill("山札を先読み",()=>{this.pkPeek[seat]=peekUpcoming(p);return true});
     if(p.name==="美美"&&!p.lanPeekOrdered&&this.pkPeek[seat]?.length===3){for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]])skill("交換順："+order.map(j=>label(this.pkPeek[seat][j])).join(" → "),()=>{const a=this.pkPeek[seat];const b=order.map(j=>a[j]);g.pile.splice(-3,3,...b.slice().reverse());this.pkPeek[seat]=b;p.lanPeekOrdered=true;return true})}
     if(g.skillsEnabled&&p.name==="大发"&&!p.declaredTwo)skill("2枚交換を宣言",()=>{p.declaredTwo=true;recordSkill(p,sk.name,"2枚交換を宣言！");return true});
     if(g.skillsEnabled&&p.name==="战虎"&&p.paid>=3&&p.uses&&!p.riskDeclared)skill("大勝負を宣言",()=>{p.riskDeclared=true;pokerSpend(p,g.round);recordSkill(p,sk.name,"勝負を宣言！");return true});
     if(sk.pre&&tacticEligible(p))skill(sk.name,()=>activateTactic(p));
    }else if(this.pkStage==="extra"){
     add("追加交換をしない",()=>this.pkFinishExtra(p));if(index.length&&index.length<=drawLimitFor(p,true)&&canExtra(p))skill(index.length+"枚を追加交換",()=>applyDraw(p,index,true)&&this.pkFinishExtra(p))
    }else if(this.pkStage==="tactic"){
     add("能力を使わず進む",()=>this.advancePK());
     if(tacticEligible(p)){
      if(t==="trade"&&index.length===1)for(const q of g.players.filter(q=>q!==p&&q.active&&!q.folded))skill(q.name+"と交換",()=>activateTactic(p,q,index[0])&&this.advancePK());
      else if(t==="recycle"&&index.length===1)pokerReclaimCards().forEach((c,j)=>skill(label(c)+"を回収",()=>activateTactic(p,j,index[0])&&this.advancePK()));
      else if(!["trade","recycle"].includes(t))skill(sk.name,()=>activateTactic(p)&&this.advancePK())
     }
    }
    if(canPokerFold(p))add("降りる（参加料は戻らない）",()=>foldPokerPlayer(p)&&this.advancePK());
   }
  }else if(id==="df"){
   if(g.phase==="exchange"){if(cs.length===g.exchangePending.count)add("階級交換",()=>g.chooseExchange(cs));return out}
   if(g.phase==="choose"){if(cs.length===g.pending.count)add(g.pending.kind==="send"?"渡す":"捨てる",()=>g.choose(cs));return out}
   if(g.phase==="stop8"){add("8切りを通す",()=>g.decideStop8());if(g.canStop8(cs))skill("4止めを発動",()=>g.decideStop8(cs));return out}
   if(cs.length&&g.canPlay(cs))add("選んだ札を出す",()=>g.play(cs));if(g.field&&!(g.demand?.seat===g.turn&&g.moves().length))add("パス",()=>g.pass());
   if(g.options.skills){
    const e=g.skill(p).effect;if(g.canActivate(cs)){if(e==="bomb")for(let n=2;n<=14;n++)skill("Qボンバー："+({11:"J",12:"Q",13:"K",14:"A"}[n]||n),()=>g.activate(cs,n));
     else if(e==="peek")for(const q of g.peekTargets(p))skill(q.name+"を確認",()=>g.activate([],q.i));
     else if(e==="trick"&&p.name==="黄四")for(const q of g.active.filter(q=>q!==p&&q.hand.length))skill(q.name+"と交換",()=>g.activate(cs,q.i));
     else skill(g.skill(p).name,()=>g.activate(cs))}
    for(const s of g.secondaryChoices())if(g.canSecondary(s.id,cs))skill(s.label,()=>g.activateSecondary(s.id,cs))
   }
  }else if(id==="seven"){
   const c=cs[0];if(cs.length===1&&g.canPlay(c)){if(c.joker){for(const x of g.jokerTargets(p))add("JOKER → "+s7Label(x),()=>g.play(c,false,x.id))}else add("札を置く",()=>g.play(c))}
   add("パス"+(p.passes>=g.options.passes?"（脱落の可能性）":""),()=>g.pass());
   if(g.options.skills){const sk=S7_SKILLS[p.name];if(sk.effect==="peek"&&g.canActivate())for(const q of g.peekTargets(p))skill(q.name+"を確認",()=>g.activate(null,q.i));
    else if(cs.length<=1&&g.canActivate(c||null))skill(sk.name,()=>g.activate(c||null));
    for(const x of g.secondaryChoices())if(g.canSecondary(x.id))skill(x.label,()=>g.activateSecondary(x.id))}
  }else if(id==="bridge"){
   const sk=g.skill(p);
   if(g.phase==="draw")add("山札から引く",()=>g.draw());
   if(g.phase==="play"){if(cs.length&&g.meldFor(cs,p))add("組を公開",()=>g.meld(ids));if(cs.length===1){if(g.canDrop(cs[0]))add("捨て札にする",()=>g.drop(ids[0]));for(const q of g.players)q.melds.forEach((m,i)=>{if(g.canAttach(cs[0],q.i,i))add(q.name+"の組 "+(i+1)+"に付ける",()=>g.attach(ids[0],q.i,i))})}}
   if(sk&&g.canSkill(cs)){
    const e=sk.effect;if(e==="drawChoose"&&preview){g.deck.slice(-sk.amount).reverse().forEach((c,i)=>skill(p.name==="翔太"&&i>0?"次の札を引く":label(c)+"を引く",()=>g.activate([],i)))}
    else if(e==="peek"){if(p.name==="美美"){if(preview)[0,1].forEach(i=>skill(i?"山札上2枚を入れ替える":"順番維持で確認",()=>g.activate([],i)))}else skill(sk.name,()=>g.activate(cs))}
    else if(e==="intel")for(const q of g.targets())skill(q.name+"を確認",()=>g.activate([],q.i));
    else if(e==="publicRank")for(const n of g.publicRanks())skill("数字 "+n+" を指定",()=>g.activate([],n));
    else if(e==="swap"&&p.name==="黄四")for(const q of g.players.filter(q=>q!==p))if(g.canSkill(cs,q.i))skill(q.name+"と交換",()=>g.activate(cs,q.i));
    else if(e==="reclaimChoice")g.discard.slice(-3).reverse().forEach((c,i)=>skill(label(c)+"を回収",()=>g.activate(cs,i)));
    else if(e!=="drawChoose")skill(sk.name,()=>g.activate(cs))
   }
   const bond=g.activeBondId();if(bond&&g.canBond(cs)){if(bond==="friends"&&preview)g.deck.slice(-2).reverse().forEach((c,i)=>skill("連携："+label(c)+"を引く",()=>g.activateBond([],i,bond)));else if(bond!=="friends")skill("連携能力",()=>g.activateBond(cs,null,bond))}
  }else if(id==="snack"){
   if(cs.length===1&&g.candidates(p).includes(cs[0]))add("この札を出す",()=>g.choose(seat,ids[0]));
   const sk=g.skill(p);if(sk&&cs.length<=1&&g.canActivate(seat,ids[0]??null)){if(sk.effect==="intel")for(const q of g.targets(p))skill(q.name+"の残り札を確認",()=>g.activate(seat,null,q.i));else skill(sk.name,()=>g.activate(seat,ids[0]??null))}
  }else if(id==="sweets"){
   const playOpts=(cards,fn,prefix="")=>{const c=cards.at(-1),colors=c&&!c.color?CT_KEYS:[g.color],targets=g.rules.exchange&&c?.num===7&&h.length>cards.length?g.players.filter(q=>q!==p).map(q=>q.i):[null],decl=h.length-cards.length===1;
    for(const color of colors)for(const target of targets)for(const declared of decl?[true,false]:[false])add(prefix+(c&&!c.color?" · "+CT_COLORS[color].name:"")+(target!==null?" · "+g.players[target].name:"")+(decl?(declared?" · あと1枚！":" · 宣言なし"):""),()=>fn({color,target,declared}),prefix.startsWith("✦")?"skill":"normal")};
   if(cs.length&&g.legal(ids))playOpts(cs,opts=>g.play(ids,opts),"選んだ札を出す");
   if(g.drawn===null)add(g.debt?g.debt+"枚引く":"1枚引く",()=>g.draw());
   if(g.drawn!==null)add("手番を渡す",()=>g.pass());
   if(g.canPreviewDraw()&&preview)out.push({key:"",label:"次の札： "+ctLabel(g.deck.at(-1)),kind:"info"});
   if(g.skillAvailable()){const sk=g.getSkill(p);for(const ch of g.skillChoices()){
    if((ch.ids||[]).length!==ids.length||!(ch.ids||[]).every((x,i)=>x===ids[i]))continue;
    if(sk.effect==="peek"&&!preview)continue;
    let desc=sk.name+(ch.target!=null?" · "+g.players[ch.target].name:"")+(ch.target2!=null?" × "+g.players[ch.target2].name:"")+(ch.color?" · "+CT_COLORS[ch.color].name:"")+(ch.reclaim!=null?" · "+ctLabel(g.discard.find(c=>c.id===ch.reclaim)):"")+(ch.peek!=null?" · "+(p.name==="美美"?ctLabel(g.deck.find(c=>c.id===ch.peek)):ch.peek?"順序反転":"順序維持"):"");
    if(["freeRank","stars","streak","sequence","twins"].includes(sk.effect)&&cs.length)playOpts(cs,opts=>g.activate(ch,opts),"✦ "+desc);else skill(desc,()=>g.activate(ch,{color:g.color,target:ch.target,declared:true}))
   }}
  }else if(id==="blackjack"){
   if(g.phase==="bet")for(const n of g.betOptions())add(n+"点を賭ける",()=>g.bet(n));
   if(g.phase==="insurance")for(const n of g.insuranceOptions())add(n?n+"点の保険":"保険なし",()=>g.insure(n));
   if(g.canHit())add("HIT · 引く",()=>g.hit());if(g.canStand())add("STAY · 勝負",()=>g.stand());
   if(g.canDouble())for(const n of g.doubleOptions())add("DOUBLE · +"+n+"点",()=>g.double(n));if(g.canSplit())add("SPLIT · 分ける",()=>g.split());if(g.canSurrender())add("SURRENDER · 降りる",()=>g.surrender());
   if(g.canSkill()&&preview){const own=g.skillOwnCards(),sk=g.skill(p),targetsFor=x=>g.skillTargetOptions(x),spec=x=>g.specialTargets(x);
    for(const x of own.length?own:[{id:null,label:""}]){
     const ts=spec(x.id)??targetsFor(x.id)??[];
     if(ts.length)for(const t of ts)skill(sk.name+(x.id?" · "+x.label:"")+" → "+t.label,()=>g.activate(t.id,x.id));
     else if(spec(x.id)===null)skill(sk.name+(x.id?" · "+x.label:""),()=>g.activate(null,x.id))
    }
   }
  }
  return out
 }
 execute(seat,key){const fn=this.commands[seat]?.get(key);if(!fn||!this.canAct(seat))return false;this.commands[seat].clear();return fn()!==false}
 // 公開投影。物理札の山札・他人の未公開手札・他人の情報能力の結果は含めない。
 snapshot(seat){
  const g=this.g,id=this.game,p=g.players[seat],reveal=id==="poker"&&["revealed","award","result","finish"].includes(g.phase);
  const players=g.players.map(q=>{const role=id==="blackjack"?g.role(q):null,sk=lanSkill(id,q.name,role),uses=Number.isFinite(q.uses)?q.uses:"∞",r=id==="seven"?g.rank(q):id==="df"?g.finish.indexOf(q.i)+1||null:null;return {i:q.i,human:this.humanSeats.has(q.i),costume:this.opt.costumes?.[q.name]||null,name:q.name,count:q.hand.length,points:q.points??0,uses,skillName:sk.name,skillDesc:sk.desc,rank:r,role,rankName:id==="df"?g.rankName(q.i):null,passed:id==="df"?g.passed.has(q.i):false,meldCount:id==="bridge"?q.melds.length:undefined,roundStart:id==="poker"?q.roundStart:undefined,pokerRecoverRound:q.pokerRecoverRound,drawCount:id==="poker"?q.drawCount:undefined,skillMeta:{scope:sk.scope,rest:sk.rest,restUnit:sk.restUnit,charges:sk.charges,when:sk.when,effect:sk.effect,matchLimit:sk.matchLimit,recharge:sk.recharge},active:q.active!==false,folded:id==="poker"?!!q.folded:undefined,out:!!(g.eliminated?.includes(q.i)||q.status==="out"),passes:id==="seven"?g.options.passes-q.passes:q.passes??0,readyRound:q.readyRound,turnSerial:q.turnSerial,darkUntilTurn:q.darkUntilTurn,dark:darkPlayer(q),suits:q.suits?[...q.suits]:[],secondaryUsed:q.secondaryUsed,secondaryBudget:q.secondaryBudget,chainUsed:q.chainUsed,gems:q.gems,stars:q.stars,starsDF:q.starsDF,training:q.training,winStreak:q.winStreak,lossStreak:q.lossStreak,skillRecoverAt:q.skillRecoverAt??null,bonds:q.bonds?{...q.bonds}:undefined,chosen:!!q.choice,publicHand:reveal&&!q.folded?q.hand.map(lanCard):undefined,handLabel:id==="poker"&&q.folded?"フォールド":id==="poker"&&(reveal||q.i===seat)&&q.hand.length?handLabel(q):undefined,result:q.outcome??null,delta:q.delta??null,handIndex:id==="blackjack"?q.handIndex:undefined,insurance:id==="blackjack"?q.insurance:undefined,insuranceDelta:id==="blackjack"&&g.phase==="result"?q.insuranceDelta:undefined,
   melds:id==="bridge"?q.melds.map(m=>m.cards.map(lanCard)):undefined,hands:id==="blackjack"?q.hands.map(x=>({cards:x.hand.map((c,j)=>q.i===g.dealerIndex&&!g.revealed&&j>0?null:lanCard(c,j)),status:q.i===g.dealerIndex&&!g.revealed?"hidden":x.status,bonus:q.i===g.dealerIndex&&!g.revealed?0:x.bonus,multiplier:q.i===g.dealerIndex&&!g.revealed?1:x.multiplier,interference:q.i===g.dealerIndex&&!g.revealed?"":x.interference,outcome:q.i===g.dealerIndex&&!g.revealed?"":x.outcome,bet:x.bet,total:q.i===g.dealerIndex&&!g.revealed?null:g.value(x),delta:x.delta,natural:q.i===g.dealerIndex&&!g.revealed?false:bjNatural(x)})):undefined}});
  const log=(id==="poker"?g.history:id==="sweets"?g.logs:id==="snack"?g.history.map(h=>({message:"第"+h.round+"局："+(h.winner==null?"取り合い・持ち越し":g.players[h.winner].name+" 勝利 "+h.award+"点")})):g.log||g.history||[]).slice(-25).map(x=>typeof x==="string"?x:x.message||x.text||"").filter(Boolean);
  const eventSource=id==="poker"?g.skillEvents:g.events||[];const events=eventSource.slice(-8).map((x,j)=>({eventId:x.eventId|| (id==="poker"?`p-${g.round}-${eventSource.length-Math.min(8,eventSource.length)+j}`:`s-${this.seq}-${j}`),name:x.name||g.players[x.actor??x.i]?.name||x.actor||"",title:x.skill||x.title||x.kind||"",message:x.message||x.text||"",kind:x.kind||""}));
  if(id==="poker"&&reveal&&g.roleFlash?.length){for(const q of g.roleFlash){const actor=q.p?.name||q.name||g.players[q.i]?.name;if(actor)events.push({eventId:"role-"+g.round+"-"+actor,name:actor,title:q.e?.name||q.label||q.title||"大役成立！",message:"大役が完成しました！",kind:"role"})}}
  if(id==="sweets")for(const q of players){q.bonds={};for(const b of g.pairs.filter(b=>b.names.includes(q.name)))q.bonds[b.id]={partner:b.names.find(n=>n!==q.name),remaining:b.used?0:b.remaining[q.name],shared:b.used?0:1,initialShared:1,activations:b.used?1:1-b.remaining[q.name]}}
  let intel=p.intel?typeof p.intel==="string"?p.intel+"："+(p.intelCards||[]).map(c=>lanLabel(c,id)).join(" ・ "):p.intel.name+"："+(p.intel.cards||[]).join(" ・ "):"";
  if(id==="poker"){const a=this.pkIntel[seat],b=this.pkPeek[seat];if(a)intel=a.name+"："+(a.role||a.cards.map(c=>lanLabel(c,id)).join(" ・ "));if(b&&g.phase==="draw"&&this.pkSeat===seat)intel="先読み： "+b.map(c=>lanLabel(c,id)).join(" → ")}
  if(id==="blackjack"&&p.peek&&g.turn===seat)intel="次の札："+bjLabel(p.peek)+(p.peek.second?" ・ "+bjLabel(p.peek.second):"");
  let winners=id==="poker"?g.winners:id==="df"||id==="seven"?g.finish.slice(0,1):id==="bridge"||id==="sweets"?g.winner==null?[]:[g.winner]:id==="snack"?(g.last?.winner==null?[]:[g.last.winner]):[];
  return {protocol:LAN_PROTOCOL,type:"state",game:id,matchId:this.id,seq:this.seq,seat,turn:this.actor,phase:g.phase,round:g.round||1,rounds:this.opt.rounds,finished:this.finished,result:this.result,skills:this.opt.skills,bonds:this.opt.bonds,adjusted:!!globalThis.BalanceLab?.active||!!globalThis.DeerProgress?.devUnlock,players,winners,winningRole:id==="poker"?g.winningRole:null,pokerRoleFlash:id==="poker"&&reveal?g.players.filter(q=>q.active&&!q.folded&&q.hand.length&&evaluate(q.hand).score[0]>=4).map(q=>({name:q.name,role:handLabel(q)})):[],snackChoices:id==="snack"&&g.phase==="result"?g.last.choices.map(q=>({i:q.i,card:lanCard(q.card,0),collision:q.collision,distance:q.distance,eligible:q.eligible,rescued:q.rescued})):[],stake:id==="poker"?g.stake:null,bettor:id==="poker"?g.bettor:null,lastPot:id==="poker"?g.lastPot:null,roleReverse:id==="poker"?!!g.roleReverse:false,rankReverse:id==="poker"?!!g.rankReverse:false,basePot:id==="snack"?g.basePot:null,carryIn:id==="snack"?g.carryIn:null,award:id==="snack"?g.last?.award:null,
   legalIds:id==="seven"&&this.canAct(seat)?p.hand.filter(c=>g.isLegal(c)).map(c=>lanCardId(c,p.hand.indexOf(c))):id==="snack"&&this.canAct(seat)?g.candidates(p).map(c=>lanCardId(c,p.hand.indexOf(c))):id==="sweets"&&this.canAct(seat)?p.hand.filter(c=>g.legal([c.id])).map(c=>String(c.id)):[],
   hand:id==="blackjack"&&seat===g.dealerIndex&&!g.revealed?p.hand.slice(0,1).map(lanCard):p.hand.map(lanCard),intel,events,log,
   board:id==="seven"?[...g.board.keys()]:[],jokerSlots:id==="seven"?[...g.board].filter(([,c])=>c.joker).map(([key])=>key):[],locks:id==="seven"?[...g.locks.keys()]:[],tunnel:!!g.options?.tunnel,lastPlaced:id==="seven"?g.lastPlaced:null,revolution:id==="df"?!!g.revolution:false,back:id==="df"?!!g.back:false,fieldActor:id==="df"?g.field?.player:null,fieldKind:id==="df"?g.field?.kind:null,
   field:id==="df"?g.field?.cards.map(lanCard)||[]:id==="sweets"?[lanCard(g.top,0)]:id==="bridge"?g.discard.slice(-1).map(lanCard):id==="snack"?[lanCard(g.target,0)]:[],direction:g.direction??1,reverse:!!(g.revolution!==g.back)&&id==="df",color:g.color,debt:g.debt||0,pot:g.pot??null,stock:(g.deck||g.pile||[]).length,rankLock:g.lock??null,pokerStage:this.pkStage,notice:id==="df"&&g.phase==="choose"?"追加操作："+g.pending.count+"枚":id==="df"&&g.phase==="exchange"?"階級交換："+g.exchangePending.count+"枚":id==="poker"&&g.phase==="draw"?{draw:"通常交換",extra:"追加交換",tactic:"任意能力"}[this.pkStage]:"",actions:this.actions(seat)};
 }
 step(){this.seq++;this.commands.forEach(x=>x.clear())}
}
