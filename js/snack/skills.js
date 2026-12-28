"use strict";
// 取り合いの判定は実物数字で固定。能力による距離変更は判定値だけを変更する。
const SN_SKILLS={
 "天禄":{name:"招財のひとくち",scope:"repeat",effect:"win",winBonusBySize:{2:2,3:3,4:3,5:4},desc:"勝利時、2人戦は+2点、3・4人戦は+3点、5人戦は+4点。敗北時におやつを1点食べる（0点未満にはならない）。"},
 "吐宝鼠":{name:"摩尼宝珠",scope:"match",charges:3,effect:"collisionBonus",desc:"同数字の取り合いで敗北した局に+1点。"},
 "壮壮":{name:"騎士の盾",scope:"match",charges:2,effect:"rescue",desc:"取り合いになっても、その札を勝利候補に残せる。通常の距離・同マーク判定はそのまま。"},
 "辟邪":{name:"おやつの吞噬",scope:"match",charges:2,effect:"steal",desc:"勝利した時、他の持ち点最多の神獣から最大2点を奪う。"},
 "四不像":{name:"鹿人店のサービス",scope:"repeat",effect:"service",desc:"第3・6局の終了時、本人+2点、最下位の他の1体にも+1点。"},
 "核桃":{name:"双尾の挑戦",scope:"repeat",effect:"evenRisk",desc:"偶数札なら通常通り勝利でき、勝利時+3点。奇数札は目標と同じ数字の時だけ勝利可能。"},
 "兔爷":{name:"月からの差し入れ",scope:"match",charges:2,effect:"loss2",desc:"2連敗すると+3点を獲得。発動して連敗数をリセット。"},
 "福仔":{name:"豊穣の実り",scope:"repeat",effect:"harvest",desc:"取り合いせず目標との実物の距離が1なら、勝敗を問わず+1点。"},
 "美美":{name:"幻術・先読み",scope:"match",charges:2,when:"active",effect:"peekNext",desc:"次の局の目標カードと基本配当を自分だけ確認し、手札を温存できる。"},
 "荔枝":{name:"厄払いの花",scope:"repeat",effect:"darkRescue",desc:"取り合いで敗北したら+2点。その後2局は黒化し再発動不可。"},
 "金角 & 银角":{name:"兄弟のおつかい",scope:"repeat",effect:"siblings",desc:"奇数局は金角が担当し、勝利で+2点。偶数局は银角が担当し、取り合いによる敗北時に+1点。"},
 "小山雀":{name:"花の導き",scope:"repeat",effect:"heart",desc:"ハートの札を出すと判定距離を1縮める（最小0）。取り合い判定は実物数字のまま。"},
 "二两":{name:"飛脚の加速",scope:"match",charges:2,effect:"speed",desc:"取り合いせず目標との実物距離が2なら、判定距離を0にする。"},
 "八斤":{name:"龍吼",scope:"match",charges:2,effect:"roar",desc:"取り合いせず8以上の札を出すと、最も近い他の勝利候補の判定距離を1増やす。"},
 "猫猫泪":{name:"永生・転生",scope:"match",charges:1,effect:"rebirth",desc:"3連敗すると+5点。"},
 "流星":{name:"星のかけら",scope:"repeat",effect:"stars",desc:"負けるたび星を1個（最大3）集める。星3個で勝利すると+6点、星を消費。"},
 "穷奇":{name:"混沌の切り札",scope:"match",charges:1,when:"active",effect:"wild",desc:"選んだ実物札の判定距離を0にする。取り合い自体は無効化できない。"},
 "獬豸":{name:"公正な裁き",scope:"match",charges:2,effect:"rankOrder",desc:"取り合いでなく実物距離1以内で惜敗した時、勝者は次局に自分が出した数字の札を持っていれば必ず出す。"},
 "盘湖":{name:"五色の神光",scope:"match",charges:1,effect:"suits",desc:"勝敗を問わず4種類の実物マークを出し終えた時+4点。"},
 "巴赫":{name:"黒龍の反転",scope:"match",charges:1,when:"active",effect:"reverse",desc:"選んだ実物札について、その局の最大可能距離から実物距離を引いた値を判定距離にする。遠い札が強くなる。"},
 "狻猊":{name:"香煙の縛り",scope:"repeat",effect:"colorRisk",desc:"目標と同色の札が手札にあれば、その色のみ選べる。勝利時+3点。"},
 "花椒":{name:"旅路の交換",scope:"match",charges:2,when:"active",effect:"exchange",desc:"手札1枚を控えの山札の底の札と交換できる。次の目標カードは動かさない。"},
 "谛听":{name:"心を聴く耳",scope:"match",charges:3,when:"active",effect:"intel",desc:"未確認の相手1体の残り手札を見る。相手の選択札は知らせない。同一対象は試合中1回。"},
 "七十七":{name:"七の導き",scope:"match",charges:2,effect:"seven",desc:"7を出して取り合いにならなければ判定距離を0にする。"},
 "令狐紫":{name:"幻狐の鏡",scope:"match",charges:2,when:"active",effect:"mirror",desc:"選んだ札の数字を14−実物数字に見立てて距離を判定。取り合いは実物数字。"},
 "刍狗":{name:"怒りの火花",scope:"match",charges:2,effect:"retaliate",desc:"同数字の取り合いで勝てず、別の勝者がいる局に、その勝者から最大1点を奪う。"},
 "巴陵君":{name:"大蛇の連なり",scope:"repeat",effect:"chain",desc:"直前の自分の実物札と数字が1違いなら判定距離を2縮める（最小0）。"},
 "永夜":{name:"彩花の封印",scope:"match",charges:2,effect:"suitOrder",desc:"取り合いせず目標と同マークで惜敗した時、勝者の次局の出札をそのマークに限定（持っていなければ自由）。"},
 "桃桃":{name:"大食いの大逆転",scope:"match",charges:1,effect:"carry",desc:"持ち越し込みのおやつが6点以上の局で勝つとさらに+4点。"},
 "梼杌":{name:"猛獣の連撃",scope:"repeat",effect:"streak",desc:"2連勝+2点、3連勝+4点、4連勝+6点…（連勝数−1）×2点。負けるとリセット。"},
 "骷髅猫":{name:"骨のおまもり",scope:"match",charges:2,effect:"guard",desc:"次の局の数字・マーク指定、または距離を悪化させる妨害を無効化。"},
 "翔太":{name:"小さな幸運",scope:"match",charges:3,effect:"suitBonus",desc:"目標と同マークで取り合いせず敗北した局に+1点。"},
 "大发":{scope:"match",charges:2,name:"厳格な指定",desc:"取り合いでなく同マークで惜敗した時、勝者の次局のマークを指定する。",effect:"suitOrder"},
 "黄四":{scope:"match",charges:2,name:"人心の指定",desc:"取り合いせず実物距離1以内で惜敗した時、勝者の次局の数字を指定する。",effect:"rankOrder"},
 "黄五":{scope:"repeat",name:"修練の実り",desc:"取り合いせず実物距離1なら勝敗不問で+1点。",effect:"harvest"},
 "穷大长":{scope:"match",charges:2,name:"隊長の咆哮",desc:"取り合いせず8以上を出すと、最も近い他候補の距離を+1。",effect:"roar"},
 "谢兰兰":{scope:"match",charges:2,name:"小さな歌声",desc:"2連敗で+3点。連敗数をリセット。",effect:"loss2"},
 "葡萄":{scope:"match",charges:3,name:"噂の収集",desc:"未確認の相手の手札を見る。同一相手1回、選択した札は非公開。",when:"active",effect:"intel"},
 "夹竹桃":{scope:"match",charges:1,name:"諦めない心",desc:"3連敗で+5点。",effect:"rebirth"},
 "帝江":{scope:"match",charges:3,name:"心眼の光",desc:"次局の目標と基本配当を確認する。",when:"active",effect:"peekNext"},
 "混沌":{scope:"repeat",name:"静かな調和",desc:"目標と同色札があればその色だけを出せる。勝利時+3点。",effect:"colorRisk"},
 "战虎":{scope:"repeat",name:"猛虎の挑戦",desc:"8以上の札は通常どおり勝利でき、勝利時+3点。7以下の札は目標と同数字の場合のみ勝利可能。",effect:"highRisk"}
};

for(const [n,r,c] of [["壮壮",1,1],["辟邪",1,1],["二两",1,1],["八斤",2,1],["穷奇",2,1],["巴赫",2,1],["令狐紫",2,1],["永夜",1,1],["黄四",1,1],["大发",1,1],["花椒",1,1]])skillRechargeDef(SN_SKILLS[n],r,c);
Object.assign(SN_SKILLS["吐宝鼠"],{scope:"repeat",charges:0,desc:"同数字の取り合いで敗北した局に+1点。各局条件ごと。"});
Object.assign(SN_SKILLS["翔太"],{scope:"repeat",charges:0,desc:"目標と同マークで取り合いせず敗北した局に+1点。各局条件ごと。"});
Object.assign(SN_SKILLS["美美"],{scope:"round",charges:1,desc:"次の局の目標カードと基本配当を自分だけ確認できる。各局1回（最終局は不可）。"});
Object.assign(SN_SKILLS["帝江"],{scope:"round",charges:1,desc:"次の局の目標カードと基本配当を自分だけ確認できる。各局1回（最終局は不可）。"});
Object.assign(SN_SKILLS["花椒"],{effect:"recycle",desc:"第2局以降、公開済みの使用札（過去の目標札も含む）から今の目標に最も近い1枚と、選んだ手札1枚を交換する。同距離は同マーク優先。初期1回、1局休息で1回復。"});
