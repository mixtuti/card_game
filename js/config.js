"use strict";
// ゲーム全体の設定。おやつを単位とし、現実の通貨・金銭は使用しない。
// 大富豪・7並べの能力回数：局ごと、試合全体、条件ごとの無制限。
function skillMaxUses(sk){return sk.scope==="repeat"?Infinity:sk.charges??1}
function skillRoundUses(sk,p,round,enabled){return !enabled?0:sk.scope==="match"&&round>1?p.uses:skillMaxUses(sk)}
function spendSkillUse(p){if(Number.isFinite(p.uses))p.uses=Math.max(0,p.uses-1)}
function skillLimitLabel(sk){return sk.scope==="repeat"?"回数制限なし":(sk.scope==="match"?"試合中":"各局")+skillMaxUses(sk)+"回"}
function skillRemainingLabel(sk,p){return sk.scope==="repeat"?"条件ごと・無制限":(sk.scope==="match"?"試合残り":"局残り")+p.uses+"回"}
// 共通の自動進行時計。情報・音設定を開いた間は残り時間ごと停止する。
const GAME_PAUSE_REASONS=new Set(),GAME_CLOCKS=new Set(),GAME_PAUSE_LISTENERS=new Set();
function gamePaused(){return GAME_PAUSE_REASONS.size>0}
function gameArm(clock){if(clock.cancelled||gamePaused())return;clock.started=Date.now();clock.id=setTimeout(()=>{clock.id=null;GAME_CLOCKS.delete(clock);if(!clock.cancelled)clock.fn()},Math.max(0,clock.remaining))}
function gameTimeout(fn,ms){const clock={fn,remaining:ms,id:null,started:0,cancelled:false};GAME_CLOCKS.add(clock);gameArm(clock);return clock}
function gameClearTimeout(clock){if(!clock)return;if(typeof clock!=="object"){clearTimeout(clock);return}clock.cancelled=true;if(clock.id!==null)clearTimeout(clock.id);clock.id=null;GAME_CLOCKS.delete(clock)}
function gameSetPaused(reason,on){const before=gamePaused();if(on)GAME_PAUSE_REASONS.add(reason);else GAME_PAUSE_REASONS.delete(reason);const after=gamePaused();if(before!==after){for(const c of GAME_CLOCKS){if(after){if(c.id!==null){clearTimeout(c.id);c.id=null;c.remaining=Math.max(0,c.remaining-(Date.now()-c.started))}}else gameArm(c)}}for(const cb of GAME_PAUSE_LISTENERS)cb(reason,on,after)}
function gameOnPause(cb){GAME_PAUSE_LISTENERS.add(cb)}
// 黒化はエンジン側の手番数から計算。タイトル選択画面では通常立ち絵。
function darkPlayer(p){return p?.name==="荔枝"&&(p.dark===true||(p.turnSerial||0)<(p.darkUntilTurn||0)||p.readyRound>gamePortraitRound&&gamePortraitRound>0)}
let gamePortraitPlayers=[],gamePortraitRound=0;
function setGamePortraitPlayers(players=[],round=0){gamePortraitPlayers=players;gamePortraitRound=round}
function gamePortraitPath(name,p=gamePortraitPlayers.find(x=>x.name===name)){return "assets/icons/"+CHARACTERS[name].icon+(darkPlayer(p)?"-dark":"")+".webp"}
function darkPlayerStatus(p){return darkPlayer(p)?p.readyRound?"黒化中 · 第"+p.readyRound+"局に回復":"黒化中 · あと"+Math.max(1,p.darkUntilTurn-p.turnSerial)+"手番で回復":""}
const GAME_CONFIG={rounds:8,initialPoints:20,maxStake:3,drawLimit:3,cutinMs:1500,prepareMs:700,revealMs:1500,awardMs:1300,spectatorBetMs:1300,spectatorDrawMs:1200,spectatorResultMs:2000};
// 選択可能な神獣とアイコンの対応。画像は assets/icons 内に配置する。
const CHARACTER_CONFIG=[
 {name:"天禄",icon:"tianlu",color:"#64b8c1"},
 {name:"吐宝鼠",icon:"tubaoshu",color:"#d88b94"},
 {name:"壮壮",icon:"zhuangzhuang",color:"#65a581"},
 {name:"辟邪",icon:"bixie",color:"#dc8067"},
 {name:"四不像",icon:"sibuxiang",color:"#bc8a51"},
 {name:"核桃",icon:"hetao",color:"#789bc9"},
 {name:"兔爷",icon:"tuye",color:"#a58bc3"},
 {name:"福仔",icon:"fuzai",color:"#df967c"},
 {name:"美美",icon:"meimei",color:"#dc9a4f"},
 {name:"荔枝",icon:"lizhi",color:"#e4a2b4"},
 {name:"金角 & 银角",icon:"kingin",color:"#d2ab60"},
 {name:"小山雀",icon:"xiaoshanque",color:"#72c7bb"},
 {name:"二两",icon:"erliang",color:"#d9b94b"},
 {name:"八斤",icon:"bajin",color:"#89bd86"},
 {name:"猫猫泪",icon:"maomaolei",color:"#6ea69e"},
 {name:"流星",icon:"liuxing",color:"#b9a365"},
 {name:"穷奇",icon:"qiongqi",color:"#b76149"},
 {name:"獬豸",icon:"xiezhi",color:"#76b5cb"},
 {name:"盘湖",icon:"panhu",color:"#77bca1"},
 {name:"巴赫",icon:"bahe",color:"#8581ad"},
 {name:"狻猊",icon:"suanni",color:"#ba90cb"},
 {name:"花椒",icon:"huajiao",color:"#d6bd78"},
 {name:"谛听",icon:"diting",color:"#8189a6"},
 {name:"七十七",icon:"qishiqi",color:"#88b4bf"},
 {name:"令狐紫",icon:"linghuzi",color:"#b890c7"},
 {name:"刍狗",icon:"chugou",color:"#c4a16d"},
 {name:"巴陵君",icon:"balingjun",color:"#8dbfbc"},
 {name:"永夜",icon:"yongye",color:"#c4a4ce"},
 {name:"桃桃",icon:"taotao",color:"#d7817b"},
 {name:"梼杌",icon:"taowu",color:"#b79a50"},
 {name:"骷髅猫",icon:"kuloumao",color:"#df9eae"},
 {name:"翔太",icon:"xiangtai",color:"#d89176"}
];
const NAMES=CHARACTER_CONFIG.map(c=>c.name);
const CHARACTERS=Object.fromEntries(CHARACTER_CONFIG.map(c=>[c.name,c]));
// スキル定義。ゲームの結果を受け取るフックと、試合中の使用回数で構成する。
// c.change / changeFor はおやつの増減と演出記録を同時に行う。
// c.use は使用回数を消費し、c.event は点数を変更しない発動の演出を記録する。
const SKILLS={
 "天禄":{name:"招財・食いしん坊",desc:"勝利時おやつ+4点。参加ラウンド終了時に1点食べる。",
  onSettlement(c){if(c.won)c.change(4,"招財")},
  onRoundEnd(c){c.change(-1,"食いしん坊")}},
 "吐宝鼠":{name:"摩尼宝珠",desc:"敗北時におやつ+1点。試合中3回まで。",charges:3,
  onSettlement(c){if(!c.won&&c.p.uses>0){c.use();c.change(1,"摩尼宝珠")}}},
 "壮壮":{name:"騎士の一手",desc:"最初の交換後にもう一度、最大3枚交換できる。試合中2回まで。",charges:2,
  canExtraDraw(p){return p.uses>0&&p.drawCount>0&&!p.didExtra},
  shouldCpuExtraDraw(p){return evaluate(p.hand).score[0]<=1},
  onExtraDraw(c){c.use();c.event("騎士の一手",c.count+"枚をもう一度交換！")}},
 "辟邪":{name:"おやつの吞噬",desc:"勝利時、参加している他の神獣のうち最も点数が多い1体のおやつを最大2点減らす。",
  endPriority:10,onRoundEnd(c){
   if(!c.won)return;
   const target=c.active.filter(p=>p!==c.p&&p.points>0).sort((a,b)=>b.points-a.points||a.i-b.i)[0];
   if(target)c.changeFor(target,-2,"おやつの吞噬");
  }},
 "四不像":{name:"鹿人店のサービス",desc:"3・6ラウンド目の終了時、本人に+2点、他の参加神獣に+1点。",
  onSettlement(c){if(c.round%3===0){c.change(2,"鹿人店のサービス");for(const p of c.active)if(p!==c.p)c.changeFor(p,1,"鹿人店のサービス")}}},
 "核桃":{name:"双尾の大逆転",desc:"ツーペアか2が役を構成する手札だけで上がれる。同じ役の相手には数字に関係なく優先勝利。勝利+12点、条件達成で敗北+2点。",
  evaluateHand(p){return evaluateHetao(p.hand)},sameRolePriority:1,
  cpuDiscard(p){return heTaoDiscard(p.hand)},
  onSettlement(c){if(c.won)c.change(12,"双尾の大逆転");else if(isHetaoEligible(c.p.hand))c.change(2,"双尾のおやつ")}},
 "兔爷":{name:"気前のいい差し入れ",desc:"2連敗するとおやつ+3点。発動で連敗数をリセット。試合中2回まで。",charges:2,
  endPriority:20,onRoundEnd(c){c.p.lossStreak=c.won?0:c.p.lossStreak+1;if(c.p.lossStreak>=2&&c.p.uses>0){c.use();c.p.lossStreak=0;c.change(3,"気前のいい差し入れ")}}},
 "福仔":{name:"豊穣の恵み",desc:"3・6ラウンド目の終了時、おやつ+3点。勝敗は問わない。",
  onSettlement(c){if(c.round%3===0)c.change(3,"豊穣の恵み")}},
 "美美":{name:"幻術・先読み",desc:"最初の交換前に山札の次の3枚を自分だけ確認できる。試合中2回まで。",
  charges:2,canPeek(p){return p.uses>0&&!p.didPeek},
  shouldCpuPeek(p){return evaluate(p.hand).score[0]<=1},
  onPeek(c){c.use();c.event("幻術・先読み","山札の次の3枚をこっそり確認！")}},
 "荔枝":{name:"厄払い",desc:"敗北時に参加料を全額回復。その後2ラウンドは髪が黒化し、厄払いが使えない。",
  onSettlement(c){if(!c.won&&c.round>=c.p.readyRound){const cool=c.bonds&&hasBond(c.p,"knight")?1:2;c.p.readyRound=c.round+cool+1;c.change(c.stake,"厄払い");c.event("厄払い","厄を吸収。次の"+cool+"ラウンドは黒化"+(cool===1?"（壮壮の支援）":""))}}},
 "金角 & 银角":{name:"兄弟のおつかい",desc:"奇数局は金角が担当し、勝利時+3点。偶数局は银角が担当し、敗北時+1点。",
  onSettlement(c){if(c.round%2===1&&c.won)c.change(3,"金角のおつかい");if(c.round%2===0&&!c.won)c.change(1,"银角の貯め込み")}},
 "小山雀":{name:"花咲く手札",desc:"最終手札に実物のハートが3枚以上あると+2点。勝敗は問わない。",
  cpuDiscard(p){return flowerDiscard(p.hand)},
  onSettlement(c){if(c.p.hand.filter(card=>card.s==="♥").length>=3)c.change(2,"花咲く手札")}},
 "二两":{name:"飛脚の速達便",desc:"配牌より強い種類の役を交換で作り、勝利すると+4点。",
  onSettlement(c){if(c.won&&evaluate(c.p.hand).score[0]>c.p.initialRole)c.change(4,"飛脚の速達便")}},
 "八斤":{name:"龍吼",desc:"勝利時、他の参加神獣全員のおやつを最大1点ずつ減らす。試合中2回まで。",
  charges:2,endPriority:11,onRoundEnd(c){if(!c.won||!c.p.uses)return;const targets=c.active.filter(p=>p!==c.p&&p.points>0);if(targets.length){c.use();for(const p of targets)c.changeFor(p,-1,"龍吼")}}},
 "猫猫泪":{name:"永生・転生",desc:"ラウンド終了時のおやつが10点以下なら+8点（0点からも復帰）。試合中1回だけ。",
  charges:1,endPriority:30,onRoundEnd(c){if(c.p.points<=10&&c.p.uses>0){c.use();c.change(8,"永生・転生")}}},
 "流星":{name:"星のかけら",desc:"敗北ごとに星を1つ蓄える（最大3）。星が3つの状態で勝利すると星を消費し+8点。",
  onSettlement(c){if(c.won&&c.p.stars===3){c.p.stars=0;c.change(8,"流星の輝き")}else if(!c.won&&c.p.stars<3){c.p.stars++;c.event("星のかけら","星を集めた（"+c.p.stars+"/3）")}}},
 "穷奇":{name:"混沌の切り札",desc:"試合中1回、交換時に山札に残っているジョーカーを引き寄せられる。ジョーカーなし設定では初勝利時+3点。",
  charges:1,canAttract(p,pile){return p.uses>0&&!p.hand.some(isJoker)&&pile.some(isJoker)},
  onAttract(c){c.use();c.event("混沌の切り札","ジョーカーを山札から引き寄せた！")},
  onSettlement(c){if(!c.jokerEnabled&&c.won&&c.p.uses>0){c.use();c.change(3,"混沌の切り札")}}},
 "獬豸":{name:"公正な裁き",desc:"配牌時に自分より持ち点の多い相手がいた局で勝利すると+4点。試合中2回まで。",
  charges:2,onSettlement(c){if(c.won&&c.p.uses>0&&c.p.wasBehind){c.use();c.change(4,"公正な裁き")}}},
 "盘湖":{name:"五色の神光",desc:"最終手札に4種類のマークすべてがあれば+2点。勝敗不問、試合中3回まで。ジョーカーは数えない。",
  charges:3,cpuDiscard(p){return p.uses>0?panhuDiscard(p.hand):cpuDiscard(p.hand,3)},
  onSettlement(c){if(c.p.uses>0&&new Set(c.p.hand.filter(card=>!isJoker(card)).map(card=>card.s)).size===4){c.use();c.change(2,"五色の神光")}}},
 "巴赫":{name:"黒龍の一閃",desc:"スリーカード以上の役で勝利すると+4点。試合中2回まで。",
  charges:2,onSettlement(c){if(c.won&&c.p.uses>0&&evaluate(c.p.hand).score[0]>=3){c.use();c.change(4,"黒龍の一閃")}}},
 "狻猊":{name:"香煙の静坐",desc:"交換は毎局最大1枚に制限される。勝利時+6点。交換せず敗北しても+1点。回数制限なし。",drawLimit:1,cpuDiscard(p){return cpuDiscard(p.hand,1)},onSettlement(c){if(c.won)c.change(6,"香煙の静坐");else if(!c.p.drawCount)c.change(1,"静坐の恵み")}},
 "花椒":{name:"旅のごちそう",desc:"ジョーカーを除き、最終手札5枚の数字がすべて異なれば+2点。勝敗不問、試合中3回。",
  charges:3,onSettlement(c){if(c.p.uses>0&&!c.p.hand.some(isJoker)&&new Set(c.p.hand.map(card=>card.r)).size===5){c.use();c.change(2,"旅のごちそう")}}},
 "谛听":{name:"真偽の看破",desc:"賭け点決定前に未確認の相手1体の配牌を自分だけ確認。試合中2回、同じ相手には再使用不可。",charges:2,canRead:true},
 "七十七":{name:"七のめぐり",desc:"実物の7が最終手札に1枚なら+1点、2枚以上なら+4点。勝敗不問。",
  cpuDiscard(p){return sevenDiscard(p.hand)},
  onSettlement(c){const n=c.p.hand.filter(card=>card.r===7).length;if(n)c.change(n>=2?4:1,"七のめぐり")}},
 "令狐紫":{name:"幻狐の化け術",desc:"1枚以上交換し、最終手札の役の種類が配牌と異なれば+2点。勝敗不問、試合中3回。",
  charges:3,onSettlement(c){if(c.p.uses>0&&c.p.drawCount>0&&evaluate(c.p.hand).score[0]!==c.p.initialRole){c.use();c.change(2,"幻狐の化け術")}}},
 "刍狗":{name:"怒りの火花",desc:"勝者と同じ種類の役で惜敗したら勝者1体から最大2点を受け取る。試合中3回。",
  charges:3,endPriority:12,onRoundEnd(c){
   if(c.won||c.p.uses<=0||evaluate(c.p.hand).score[0]!==c.winningCategory)return;
   const target=(c.winners||[]).filter(q=>q.points>0).sort((a,b)=>b.points-a.points||a.i-b.i)[0];
   if(target){const amount=Math.min(target.points,2);c.use();c.changeFor(target,-amount,"怒りの火花");c.change(amount,"怒りの火花")}
  }},
 "巴陵君":{name:"大蛇の連なり",desc:"実物札で異なる数字が3つ以上連続すると+2点。Aは1または14。勝敗不問、試合中3回。",
  charges:3,cpuDiscard(p){return p.uses>0?snakeDiscard(p.hand):cpuDiscard(p.hand,3)},
  onSettlement(c){if(c.p.uses>0&&hasConsecutiveRanks(c.p.hand,3)){c.use();c.change(2,"大蛇の連なり")}}},
 "永夜":{name:"彩花のめぐり",desc:"実物の赤札（♥♦）と黒札（♠♣）がそれぞれ2枚以上なら+2点。勝敗不問、試合中3回。",
  charges:3,onSettlement(c){const red=c.p.hand.filter(card=>card.s==="♥"||card.s==="♦").length,black=c.p.hand.filter(card=>card.s==="♠"||card.s==="♣").length;if(c.p.uses>0&&red>=2&&black>=2){c.use();c.change(2,"彩花のめぐり")}}},
 "桃桃":{name:"大食い勝負",desc:"参加料2点以上のラウンドで勝利すると+4点。試合中2回。",
  charges:2,onSettlement(c){if(c.won&&c.stake>=2&&c.p.uses>0){c.use();c.change(4,"大食い勝負")}}},
 "梼杌":{name:"猛獣の連撃",desc:"勝つたびに連勝数を増やす。2連勝+2点、3連勝+4点、4連勝+6点…（連勝数−1）×2点。敗北で連勝数リセット。回数制限なし。",
  onSettlement(c){c.p.winStreak=c.won?c.p.winStreak+1:0;if(c.p.winStreak>=2)c.change((c.p.winStreak-1)*2,"猛獣の連撃 · "+c.p.winStreak+"連勝")}},
 "骷髅猫":{name:"骨のおまもり",desc:"配牌時に持ち点が参加者中の最下位（全員同点を除く）だった局の終了時に+2点。勝敗不問、試合中3回。",
  charges:3,onSettlement(c){if(c.p.wasLast&&c.p.uses>0){c.use();c.change(2,"骨のおまもり")}}},
 "翔太":{name:"おそろいのしるし",desc:"最終手札に同じ数字の♥と♦がそろうと+3点。勝敗不問、試合中3回。",
  charges:3,onSettlement(c){if(c.p.uses>0&&hasRedPair(c.p.hand)){c.use();c.change(3,"おそろいのしるし")}}}
};

// 共通連携データ：同じ卓に両方がいるときだけ有効。固有スキルとは独立した試合単位の残量。
const BOND_PAIRS=[
 {id:"brothers",names:["天禄","辟邪"],title:"貔貅の絆"},
 {id:"knight",names:["壮壮","荔枝"],title:"騎士と花の約束"},
 {id:"dragons",names:["二两","八斤"],title:"龍猫兄弟の連携"},
 {id:"reunion",names:["猫猫泪","盘湖"],title:"再会の誓い"},
 {id:"friends",names:["核桃","美美"],title:"双尾と幻狐"},
 {id:"judge",names:["谛听","刍狗"],title:"地府の相棒"},
 {id:"harvest",names:["福仔","翔太"],title:"福を呼ぶ便り"},
 {id:"hospitality",names:["四不像","兔爷"],title:"鹿人店のおもてなし"},
 {id:"family",names:["福仔","核桃"],title:"小さな友の絆"},
 {id:"justice",names:["獬豸","穷奇"],title:"正邪のせめぎ合い"},
 {id:"underworld",names:["谛听","骷髅猫"],title:"冥界のお守り"}
];
const BOND_RULES={
 poker:{brothers:"どちらかが勝利した局で双方+1点。試合中2回。",knight:"壮壮の再交換が試合中1回増え、荔枝の黒化が1局短縮。",dragons:"双方が交換し、どちらかが配牌より役を強くした局で双方+1点。試合中2回。",reunion:"双方敗北し、どちらかが2連敗以上または持ち点12点以下なら双方+2点。試合中1回。",friends:"核桃が上がれる条件を満たし、美美がワンペア以上なら双方+1点。試合中2回。",judge:"どちらかが勝者と同じ種類の役で惜敗すると双方+1点。試合中2回。"},
 df:{brothers:"それぞれ試合中1回、J以上の実物単体（J/Q/K/A/2）を出した後、手札が2枚以上なら弱い実物札を1枚追加で捨てる。",knight:"壮壮の盾が第1局に1回増え、荔枝の黒化が1自手番短縮。",dragons:"それぞれ試合中1回、渡す札1枚または強制パス・数字指定を無効化。",reunion:"双方とも大富豪になれず、どちらかが下位2人なら双方+1点。試合中1回。",friends:"第1局に核桃の固有能力1回・美美の試合中の能力1回を追加。",judge:"同じ局に双方が固有スキルを使用すると双方+1点。試合中1回。"},
 seven:{brothers:"それぞれ試合中1回、AかKを置いた時に消費済みパスを1回回復。",knight:"壮壮の無料パスが第1局に1回増え、荔枝の黒化が1自手番短縮。",dragons:"それぞれ試合中1回、パス上限を超えても無料パス。",reunion:"双方1位でなく、どちらかが下位2人なら双方+1点。試合中1回。",friends:"それぞれ試合中1回、残り4枚以下で合法札を置いた後、別の実物の合法札1枚を追加配置。",judge:"同じ局に双方が固有スキルを使用すると双方+1点。試合中1回。"},
 bridge:{brothers:"それぞれ試合中1回、引いた後に実物札1枚を山札の1枚と交換。",knight:"壮壮の補給が1回増え、荔枝の黒化が1自手番短縮。",dragons:"それぞれ試合中1回、妨害を無効化するか、付け札後に手札2枚以上なら弱い実物札を1枚追加で捨てる（回数共通）。",reunion:"それぞれ試合中1回、3自手番目以降で手札5枚以上なら2枚交換。",friends:"それぞれ試合中1回、山札の上2枚から選んで1枚引く。",judge:"谛听の看破と刍狗の数字指定が各1回増える。"},
 snack:{brothers:"どちらかが勝った局で双方+1点。試合中2回。",knight:"壮壮の衝突救済が1回増え、荔枝の黒化が1局短縮。",dragons:"それぞれ試合中1回、距離2以上の札を出すと判定距離を1縮める。",reunion:"双方敗北し、どちらかが2連敗以上なら双方+2点。試合中1回。",friends:"双方が取り合いせず、実物札と目標の距離が各2以内なら双方+1点。試合中2回。",judge:"どちらかが取り合いになった局で双方+1点。試合中2回。"}
};

// 連携ごとに使用回数を独立して管理する。旧UI向けの第一連携参照も維持。
Object.assign(BOND_RULES.poker,{harvest:"双方の最終手札に実物の赤札が2枚以上なら双方+1点。試合中1回。",hospitality:"双方が敗北した局で双方+1点。試合中1回。",family:"福仔がワンペア以上、核桃が上がり条件を満たすと双方+1点。試合中1回。",justice:"片方がツーペア以上で勝利すると双方+1点。試合中1回。",underworld:"双方が敗北し、どちらかの持ち点が12点以下なら双方+2点。試合中1回。"});
Object.assign(BOND_RULES.df,{harvest:"双方が実物の♦を出した局で双方+1点。試合中1回。",hospitality:"双方が1回以上パスし、両者が最下位を免れると双方+1点。試合中1回。",family:"どちらかが大富豪になれば双方+1点。試合中1回。",justice:"それぞれ試合中1回、強制パス・渡し札1枚・数字指定を防ぐ。",underworld:"双方が固有スキルを発動した局で双方+1点。試合中1回。"});
Object.assign(BOND_RULES.seven,{harvest:"双方が実物の♦を配置した局で双方+1点。試合中1回。",hospitality:"双方が1回以上通常パスし、両者が脱落せず終了すると双方+1点。試合中1回。",family:"どちらかが1位なら双方+1点。試合中1回。",justice:"それぞれ試合中1回、パス上限超過を防ぐ。",underworld:"双方が固有スキルを発動した局で双方+1点。試合中1回。"});
Object.assign(BOND_RULES.bridge,{harvest:"それぞれ試合中1回、3枚以上の通常連番を公開後、手札2枚以上なら弱い実物札を1枚捨てる。",hospitality:"それぞれ試合中1回、7を単独公開後、手札2枚以上なら弱い実物札を1枚捨てる。",family:"それぞれ試合中1回、3枚以上の同数字組を公開後、手札2枚以上なら弱い実物札を1枚捨てる。",justice:"それぞれ試合中1回、次に受ける妨害を防ぐ。",underworld:"それぞれ試合中1回、妨害を防ぐか、3自手番目以降のドロー後に実物札1枚を捨て札の最上段と交換（手札2枚以上・回数共通）。"});
Object.assign(BOND_RULES.snack,{harvest:"双方が赤札を出し、どちらかが勝利すると双方+1点。試合中1回。",hospitality:"双方が敗北し、取り合いにならなければ双方+1点。試合中1回。",family:"双方が偶数を出し、取り合いにならなければ双方+1点。試合中1回。",justice:"双方の実物札が目標との差1以内で取り合いなしなら双方+2点。試合中1回。",underworld:"双方敗北し、いずれかが取り合いなら双方+1点。試合中1回。"});
function setupBonds(players,enabled,game){
 for(const p of players){p.bonds={};p.bondId=null;p.bondPartner=null;p.bondGame=game;p.bondSkillUsed=false;p.bondLossStreak=0;
  for(const [key,field] of [["bondRemaining","remaining"],["bondShared","shared"]])Object.defineProperty(p,key,{configurable:true,enumerable:false,get(){return this.bonds[this.bondId]?.[field]||0},set(v){if(this.bonds[this.bondId])this.bonds[this.bondId][field]=v}});
 }
 if(!enabled)return;
 for(const pair of BOND_PAIRS){const [a,b]=pair.names.map(n=>players.find(p=>p.name===n));if(!a||!b)continue;
  const shared=["poker","snack"].includes(game)&&["brothers","dragons","friends","judge"].includes(pair.id)?2:1;
  for(const [p,q] of [[a,b],[b,a]]){p.bonds[pair.id]={partner:q.name,remaining:1,shared,initialShared:shared,activations:0};if(!p.bondId){p.bondId=pair.id;p.bondPartner=q.name}}
 }
}
function hasBond(p,id){return !!p?.bonds?.[id]}
function bondLeft(p,id){return p?.bonds?.[id]?.remaining||0}
function getBond(p,id=p?.bondId){return BOND_PAIRS.find(b=>b.id===id)}
function bondPartner(players,p,id=p?.bondId){return players.find(q=>q.name===p?.bonds?.[id]?.partner)}
function bondSpend(p,id=p.bondId){if(!bondLeft(p,id))return false;p.bonds[id].remaining--;p.bonds[id].activations=(p.bonds[id].activations||0)+1;return true}
function bondSharedPairs(players,check,award){for(const pair of BOND_PAIRS){const [a,b]=pair.names.map(n=>players.find(p=>p.name===n));if(!a?.bonds?.[pair.id]?.shared||!b?.bonds?.[pair.id]?.shared)continue;const points=check(pair.id,a,b);if(!points)continue;a.bonds[pair.id].shared--;b.bonds[pair.id].shared--;for(const p of [a,b])p.bonds[pair.id].activations=(p.bonds[pair.id].activations||0)+1;award(pair,a,b,points)}}
function bondBoost(p,game,round=1){if(round!==1||!Number.isFinite(p.uses))return false;const id=hasBond(p,"knight")&&p.name==="壮壮"?"knight":game==="df"&&hasBond(p,"friends")?"friends":game==="bridge"&&hasBond(p,"judge")?"judge":null;if(!id||!bondSpend(p,id))return false;p.uses++;return id}
function bondInfos(name,game){return BOND_PAIRS.filter(b=>b.names.includes(name)).map(pair=>({pair,desc:BOND_RULES[game]?.[pair.id]}))}
function bondInfo(name,game){return bondInfos(name,game)[0]||null}
// 抽選重み：直接の連携相手だけを優遇する。8倍は各抽選での重みで、参加確定や参加率8倍という意味ではない。
const BOND_PARTNER_WEIGHT=8;
function bondPriorityCandidates(selected){
 const anchors=new Set(selected);
 return new Set(BOND_PAIRS.filter(b=>b.names.some(n=>anchors.has(n))).flatMap(b=>b.names).filter(n=>!anchors.has(n)))
}
// 手動指定は固定し、空席を重み付き・重複なしのランダム抽選で埋める。
// 未指定の観戦では最初の1名を通常抽選し、その神獣だけを優遇の基準とする。
function includeBondPartner(names,capacity,rng=Math.random){
 if(names.length===0&&capacity>0)names.push(NAMES[Math.floor(rng()*NAMES.length)]);
 const preferred=bondPriorityCandidates(names); // 自動抽選後は更新しない（連鎖的な優遇を防ぐ）。
 const pool=NAMES.filter(n=>!names.includes(n));
 while(names.length<capacity&&pool.length){
  const weights=pool.map(n=>preferred.has(n)?BOND_PARTNER_WEIGHT:1);
  let ticket=rng()*weights.reduce((a,b)=>a+b,0),index=0;
  for(;index<pool.length-1;index++){if(ticket<weights[index])break;ticket-=weights[index]}
  names.push(pool.splice(index,1)[0])
 }
 return names
}
function bondSetupText(names,capacity,enabled,priority){
 if(!enabled)return "連携：無効（神獣バトルと連携スキルを両方ONにしてください）";
 const selected=BOND_PAIRS.filter(b=>b.names.every(n=>names.includes(n)));
 const parts=[selected.length?"同卓確定："+selected.map(b=>b.names.join(" × ")).join(" ／ "):"指定済みの連携：なし"];
 if(names.length>=capacity)parts.push("空席なし（指定メンバーを維持）");
 else if(!priority)parts.push("空席は通常のランダム抽選");
 else if(!names.length)parts.push("全員ランダム（最初の1名の連携相手を抽選で優遇）");
 else{
  const preferred=[...bondPriorityCandidates(names)];
  if(preferred.length)parts.push("抽選優遇："+preferred.join("・")+"（参加確定ではありません）");
  else parts.push("追加の連携相手なし");
  parts.push("空席はランダム・他の神獣も参加可能")
 }
 return parts.join("　｜　")
}
function renderBondSetup(el,names,capacity,enabled,priority){if(el)el.textContent=bondSetupText(names,capacity,enabled,priority)}

function bondPreview(name,game){return bondInfos(name,game).filter(b=>b.desc).map(b=>'<div class="bond-preview"><b>連携：'+b.pair.names.find(n=>n!==name)+'</b><small>'+b.desc+'</small></div>').join("")}
