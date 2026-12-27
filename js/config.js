"use strict";
// ゲーム全体の設定。おやつを単位とし、現実の通貨・金銭は使用しない。
// 大富豪・7並べの能力回数：局ごと、試合全体、条件ごとの無制限。
function skillMaxUses(sk){return sk.scope==="repeat"?Infinity:sk.charges??1}
function skillRoundUses(sk,p,round,enabled){return !enabled?0:sk.scope==="match"&&round>1?p.uses:skillMaxUses(sk)}
function spendSkillUse(p){if(Number.isFinite(p.uses))p.uses=Math.max(0,p.uses-1)}
function skillLimitLabel(sk){return sk.scope==="repeat"?"回数制限なし":(sk.scope==="match"?"試合中":"各局")+skillMaxUses(sk)+"回"}
function skillRemainingLabel(sk,p){return sk.scope==="repeat"?"条件ごと・無制限":(sk.scope==="match"?"試合残り":"局残り")+p.uses+"回"}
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
  onSettlement(c){if(!c.won&&c.round>=c.p.readyRound){c.p.readyRound=c.round+3;c.change(c.stake,"厄払い");c.event("厄払い","厄を吸収。次の2ラウンドは黒化")}}},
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
 "狻猊":{name:"香煙の静坐",desc:"1枚も交換せずに勝負を終えると+2点。勝敗不問。試合中3回まで。",
  charges:3,cpuDiscard(p){return p.uses>0&&evaluate(p.hand).score[0]>=1?[]:cpuDiscard(p.hand,3)},
  onSettlement(c){if(c.p.drawCount===0&&c.p.uses>0){c.use();c.change(2,"香煙の静坐")}}},
 "花椒":{name:"旅のごちそう",desc:"ジョーカーを除き、最終手札5枚の数字がすべて異なれば+2点。勝敗不問、試合中3回。",
  charges:3,onSettlement(c){if(c.p.uses>0&&!c.p.hand.some(isJoker)&&new Set(c.p.hand.map(card=>card.r)).size===5){c.use();c.change(2,"旅のごちそう")}}},
 "谛听":{name:"真偽の看破",desc:"ハイカードのまま勝負を終えた他の参加神獣1体につき+1点。勝敗不問。",
  onSettlement(c){const count=c.active.filter(q=>q!==c.p&&evaluate(q.hand).score[0]===0).length;if(count)c.change(count,"真偽の看破")}},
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
