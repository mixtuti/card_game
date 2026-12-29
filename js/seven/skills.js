"use strict";
// 7並べ専用。回数制限は scope と charges で指定（局、試合、無制限）。active は手番中の任意発動、他は自動発動。
const S7_SKILLS={
 "天禄":{scope:"round",charges:2,name:"招財のひとくち",desc:"Kを置き、まだ出せる札があれば追加で1枚置ける。",effect:"extra",check:c=>c.n===13},
 "吐宝鼠":{scope:"repeat",charges:0,name:"摩尼宝珠",desc:"5・9を置くたび、使ったパスを1回取り戻す。",effect:"restore",check:c=>[5,9].includes(c.n)},
 "壮壮":{scope:"round",charges:2,name:"騎士の盾",desc:"通常のパスを無料にできる（自動発動）。",effect:"freepass"},
 "辟邪":{scope:"match",charges:2,name:"邪祟の吞噬",desc:"場の札から1つ飛ばした実物札を選んで置ける。空白は残り、以後その両側から置ける。",when:"active",effect:"bridge"},
 "四不像":{scope:"round",charges:2,name:"鹿人店の仲介",desc:"手札1枚を選び、次の相手のランダムな1枚と交換する。",when:"active",effect:"swap"},
 "核桃":{scope:"repeat",charges:0,name:"双尾の同調",desc:"同数字の別マークで置ける札があれば、もう1枚同時に置く。2を置いたときは別マークの2を隣接条件を無視して同時配置できる（列封鎖は有効）。なければ別の合法札を1枚置く。",effect:"pair",check:()=>true},
 "兔爷":{scope:"round",charges:1,name:"月の裏道",desc:"手札1枚を選び、場の札から1つ飛ばして置ける。ただし残り5枚以下。",when:"active",effect:"bridge",limit:5},
 "福仔":{scope:"repeat",charges:0,name:"豊穣のおすそ分け",desc:"ダイヤを置くと自分と、パスを消費した相手のうち最も手札が多い1人の消費済みパスを各1回回復する。",effect:"share",check:c=>c.s==="♦"},
 "美美":{scope:"match",charges:1,name:"幻術・巻き戻し",desc:"直近に他の相手が置いた札1枚を、その相手の手札に戻す（上がった相手・7は対象外）。",when:"active",effect:"undo"},
 "荔枝":{scope:"round",charges:2,name:"厄払いの花",desc:"パス上限で脱落しそうなとき、パスを1回回復。次の2自手番は黒化して再発動不可。",effect:"revive"},
 "金角 & 银角":{scope:"round",charges:2,name:"兄弟のおつかい",desc:"奇数局は金角（赤札）、偶数局は银角（黒札）が担当。対象色の札を置いた後、同マークで次に置ける隣の札が手札にあれば一緒に置く。",effect:"chain",check:c=>c.round%2?["♥","♦"].includes(c.s):["♠","♣"].includes(c.s)},
 "小山雀":{scope:"round",charges:2,name:"花咲く庭",desc:"ハートの6・8・9を置くと、次の自分の手番までハート列を相手だけ封鎖する。",effect:"lock",check:c=>c.s==="♥"&&[6,8,9].includes(c.n)},
 "二两":{scope:"round",charges:2,name:"飛脚の速達便",desc:"3・4を置くと、手番の順番を逆回りにする（その局終了まで）。",effect:"reverse",check:c=>[3,4].includes(c.n)},
 "八斤":{scope:"round",charges:2,name:"龍吼",desc:"8を置くと次の相手の残りパスを1回減らす（残り0なら発動しない、即脱落なし）。",effect:"pressure",check:c=>c.n===8},
 "猫猫泪":{scope:"match",charges:1,name:"永生・再起",desc:"パス上限を超えたとき、脱落を防ぎ消費したパスをすべて回復する。",effect:"guard"},
 "流星":{scope:"round",charges:1,name:"星の跳躍",desc:"自分で3種類のマークを置いた後、場の札から最大2つの空白を飛び越えて配置できる。紫の枠が対象。",when:"active",effect:"bridge",minSuits:3,jump:3},
 "穷奇":{scope:"match",charges:2,name:"混沌の手",desc:"出せる札がないとき、手札1枚を選び次の相手の置ける札1枚と交換する（相手は4枚以上、封鎖されていない札）。",when:"active",effect:"trick",targetMin:4},
 "獬豸":{scope:"round",charges:2,name:"公正な裁き",desc:"自分より手札が多い相手の合法札1枚を強制配置し、自分の札を開ける（相手は2枚以上）。",when:"active",effect:"open",more:true},
 "盘湖":{scope:"round",charges:1,name:"五色の神光",desc:"自分で4種すべてのマークを置くと、その札以外の未封鎖の3マークを次の自分の手番まで相手だけ封鎖する。",effect:"lockall",check:c=>c.allSuits},
 "巴赫":{scope:"round",charges:1,name:"黒龍の封印",desc:"スペードのJ・Q・Kを置くと、次の自分の手番までスペード列を相手だけ封鎖する。",effect:"lock",check:c=>c.s==="♠"&&c.n>=11},
 "狻猊":{scope:"round",charges:1,name:"静坐の悟り",desc:"パスを2回以上使った後に札を置くと、使ったパスを最大2回回復する。パス上限1回の設定では1回使用で発動。",effect:"restore",amount:2,check:c=>c.passes>=Math.min(2,c.passLimit)},
 "花椒":{scope:"round",charges:2,name:"旅の道案内",desc:"自分に出せる札がないとき、相手の合法札1枚を場に導き自分の札を開ける（相手の手札2枚以上）。",when:"active",effect:"open",stuck:true},
 "谛听":{scope:"round",charges:3,name:"真偽の看破",desc:"手札が2枚以上残っている未確認の相手を1人選び、その手札を自分だけ確認する。同じ相手は1局1回まで。",when:"active",effect:"peek"},
 "七十七":{scope:"round",charges:2,name:"七のめぐり",desc:"6または8を置き、まだ出せる札があれば追加で1枚置ける。",effect:"extra",check:c=>[6,8].includes(c.n)},
 "令狐紫":{scope:"round",charges:2,name:"幻狐の反転",desc:"J・Qを置くと、手番の順番を逆回りにする（その局終了まで）。",effect:"reverse",check:c=>[11,12].includes(c.n)},
 "刍狗":{scope:"round",charges:2,name:"怒りの火花",desc:"スペードの3〜6を置くと次の相手を1回飛ばす（パス消費なし）。",effect:"skip",check:c=>c.s==="♠"&&c.n>=3&&c.n<=6},
 "巴陵君":{scope:"round",charges:2,name:"大蛇の連なり",desc:"置いた札と同マークで、直後に置ける隣の数字を持っていれば一緒に置く。副能力：A↔Kトンネル切替（局終了まで）またはパス1回回復を各局1回選択。",effect:"chain",check:()=>true},
 "永夜":{scope:"round",charges:2,name:"彩花のめぐり",desc:"自分で赤札と黒札の両方を置くたび、次の相手の残りパスを1回減らし色の記録をリセット（即脱落なし）。",effect:"pressure",check:c=>c.redBlack},
 "桃桃":{scope:"repeat",charges:0,name:"大食い勝負",desc:"5・10を置くと同マークで隣の数字が手札にあれば一緒に置く。",effect:"chain",check:c=>[5,10].includes(c.n)},
 "梼杌":{scope:"match",charges:2,name:"猛獣の連撃",desc:"残り手札5枚以下で札を置くと次の相手を1回飛ばす（パス消費なし）。",effect:"skip",check:c=>c.left<=5},
 "骷髅猫":{scope:"repeat",charges:0,name:"骨のおまもり",desc:"他の神獣が脱落したとき、自分の使用済みパスを1回回復する。",effect:"outrestore"},
 "翔太":{scope:"repeat",charges:0,name:"おそろいのしるし",desc:"ハート・ダイヤの札を置き、同数字のもう一方も合法なら一緒に置く。",effect:"pair",red:true,check:c=>["♥","♦"].includes(c.s)},
 "大发":{scope:"round",charges:1,name:"厳格な管理",desc:"6・8を置くと次の自分の手番までその列を封鎖。",effect:"lock",check:c=>[6,8].includes(c.n)},
 "黄四":{scope:"round",charges:2,name:"人心の交換",desc:"手札1枚を次の相手のランダム札1枚と交換（相手2枚以上）。",when:"active",effect:"swap",targetMin:2},
 "黄五":{scope:"round",charges:2,name:"修練の連携",desc:"5・9・Jを置き別マークの同数字も合法なら同時に置く。",effect:"pair",check:c=>[5,9,11].includes(c.n)},
 "穷大长":{scope:"round",charges:2,name:"隊長の猛進",desc:"3以下または10以上の札を置くと次の相手を1回飛ばす。",effect:"skip",check:c=>c.n<=3||c.n>=10},
 "谢兰兰":{scope:"round",charges:1,name:"静かな歌声",desc:"最初の通常パスを無料にする。",effect:"freepass"},
 "葡萄":{scope:"round",charges:3,name:"噂の収集",desc:"未確認で手札2枚以上の相手を選び手札を見る。各局同じ相手1回。",when:"active",effect:"peek"},
 "夹竹桃":{scope:"match",charges:1,name:"諦めない心",desc:"残り5枚以下でパス上限を超えると脱落を防ぎ、パスを全回復。",effect:"guard",check:c=>c.left<=5},
 "帝江":{scope:"round",charges:1,name:"心眼の飛躍",desc:"自分で3枚置いた後、場の札から最大2つの空白を飛び越えて実物札を配置できる。",when:"active",effect:"bridge",minPlayed:3,jump:3},
 "混沌":{scope:"repeat",charges:0,name:"静かな心",desc:"A・Kを置くたび、消費済みパスを1回回復する。",effect:"restore",check:c=>[1,13].includes(c.n)},
 "战虎":{scope:"round",charges:1,name:"猛虎の威圧",desc:"残り4枚以下で10以上の札を置いた時、他の未封鎖3列を次の自分の手番まで封鎖。",effect:"lockall",check:c=>c.n>=10&&c.left<=4}
};

for(const n of ["辟邪","美美","穷奇","梼杌"])skillRechargeDef(S7_SKILLS[n],1,1);
Object.assign(S7_SKILLS["狻猊"],{scope:"repeat",charges:0,amount:1,desc:"パスを2回以上使った後に実物札を置くたび、使ったパスを1回回復する。パス上限1回なら1回使用で発動。"});
Object.assign(S7_SKILLS["黄五"],{scope:"repeat",charges:0,desc:"5・9・Jを置き、別マークの同数字も合法なら同時に置く。条件ごとに発動。"});
S7_SKILLS["战虎"].scope="match";S7_SKILLS["战虎"].charges=2;S7_SKILLS["战虎"].desc+=" 試合中2回。";
