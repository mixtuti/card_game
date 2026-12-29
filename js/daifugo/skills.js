"use strict";
// 大富豪専用。回数制限は scope と charges で指定（局、試合、無制限）。active は自分の手番で選択して発動、reaction は相手の効果への任意反応。他は条件成立時に自動発動。
const DF_SKILLS = {
    "天禄": {
        scope: "round",
        charges: 2,
        name: "招財のひとくち",
        desc: "任意発動。Kを実物で出し、出した後の手札が2枚以上なら追加で1枚捨てる。",
        when: "active",
        trigger: "play",
        effect: "discard",
        check: c => c.rank === 13
    },
    "吐宝鼠": {
        scope: "round",
        charges: 1,
        name: "摩尼宝珠",
        desc: "手札が5枚以上、出せる札がない状態でパスすると場を流して自分の番に。副能力：♦を出すたび宝珠1（最大3）、1個で捨て札の♦交換、3個で場を流す（残り4枚以上）。各自手番1回。",
        when: "pass",
        effect: "lead",
        check: c => c.left >= 5 && !c.canPlay
    },
    "壮壮": {
        scope: "repeat",
        charges: 0,
        name: "騎士の盾・4止め",
        desc: "相手の8切り直後、実物の4を1〜2枚出して切りを止める。出した4を新しい場札にし、パス・縛り・数字指定を解除。実物の4がある限り何度でも反応できる。副能力：合法な実物4の単体で4切り（各局1回）。",
        when: "reaction",
        effect: "stop8"
    },
    "辟邪": {
        scope: "repeat",
        charges: 0,
        name: "邪祟の一掃",
        desc: "単体のジョーカーに対し、任意の実物スペード1枚で場を流し自分から再開する。ジョーカーOFF設定では単体の2にも使用可能。数字の特殊効果は発動しない。",
        when: "active",
        effect: "counter"
    },
    "四不像": {
        scope: "round",
        charges: 2,
        name: "鹿人店の取引",
        desc: "手札1枚を選び、次の相手のランダムな札1枚と交換する。",
        when: "active",
        effect: "swap"
    },
    "核桃": {
        scope: "round",
        charges: 2,
        name: "双尾の連携",
        desc: "単体の場に、より強い同数字の実物2枚で対抗できる。実物の2のペアなら強弱を無視して場を流せる（ジョーカー、縛り中を除く）。",
        when: "active",
        effect: "pair"
    },
    "兔爷": {
        scope: "round",
        charges: 2,
        name: "月宮の抜け道",
        desc: "場に実物の単体札があるとき、自分の次の出し札だけ強弱を逆にする。出すかパスすると解除。",
        when: "active",
        effect: "flip"
    },
    "福仔": {
        scope: "repeat",
        charges: 0,
        name: "豊穣の福徳",
        desc: "2位以内で上がり、実物の4種のマークを出していたら+2点、3種なら+1点（2人戦は1位のみ）。",
        when: "finish",
        effect: "bonus",
        check: c => true
    },
    "美美": {
        scope: "round",
        charges: 1,
        name: "幻狐のすり替え",
        desc: "残り5枚以下で手札1枚を選び、次の相手からランダムに選んだ2枚のうち、その場の強弱で強い方と交換する（相手が2枚以上）。",
        when: "active",
        effect: "trick",
        limit: 5
    },
    "荔枝": {
        scope: "round",
        charges: 2,
        name: "厄払い",
        desc: "7渡し・渡す能力で受け取る札1枚、または強制パス1回・数字指定を防ぐ。発動後は次の2自手番まで黒化し、防御不可。",
        when: "guard",
        effect: "guard",
        check: () => true
    },
    "金角 & 银角": {
        scope: "round",
        charges: 1,
        name: "紫金と羊脂の宝物",
        desc: "階級交換で下位側になったとき、最も強い札1枚を守り、次に強い札を代わりに渡す。未発動なら手札2枚を選び次の相手のランダムな2枚と交換できる。",
        when: "active",
        effect: "tribute"
    },
    "小山雀": {
        scope: "round",
        charges: 2,
        name: "花咲く小径",
        desc: "任意発動。ハートの単体を出すとその場が流れるまでハート以外の実物札を出せなくする。ジョーカー・♠3返しを除く。",
        when: "active",
        trigger: "play",
        effect: "lock",
        check: c => c.count === 1 && c.suits.has("♥")
    },
    "二两": {
        scope: "round",
        charges: 2,
        name: "飛脚の疾走・5スキップ",
        desc: "任意発動。通常出せる実物の5の組を出し、その枚数だけ次の相手の手番を飛ばす。全員飛ばせば場を流す。または実物3・4の単体を出し、3人以上なら進行方向を反転。2つの効果は回数共通。",
        when: "active",
        effect: "skip5"
    },
    "八斤": {
        scope: "round",
        charges: 1,
        name: "龍吼・砂嵐",
        desc: "任意発動。場があるとき3を2〜3枚出し、数字・枚数・縛り・数字指定を無視して場を流す。ジョーカーは3の代用に1枚まで使える（実物の3が最低1枚必要）。",
        when: "active",
        effect: "sandstorm"
    },
    "猫猫泪": {
        scope: "match",
        charges: 1,
        name: "永生・再起",
        desc: "前局大富豪として都落ちする際に、都落ちを一度免れ、そのまま勝負を続ける。未発動で残り4枚以下、出せる札がない状態のパスでも場を流して再開できる。",
        when: "pass",
        effect: "fallguard",
        check: c => c.left <= 4 && !c.canPlay
    },
    "流星": {
        scope: "round",
        charges: 2,
        name: "星の軌跡",
        desc: "出せる札がなく、場に他の参加者が2人以上いるときにパスしても、その場から離脱しない。",
        when: "pass",
        effect: "soft",
        check: c => !c.canPlay
    },
    "穷奇": {
        scope: "match",
        charges: 1,
        name: "混沌の切り札",
        desc: "単体の場に対して、手札の実物札1枚を選びジョーカーとして出せる（残り2枚以上、ジョーカーなしの手札限定）。実物札の特殊効果は発動しない。",
        when: "active",
        effect: "wild"
    },
    "獬豸": {
        scope: "round",
        charges: 2,
        name: "公正な裁き",
        desc: "任意発動。手札最多、または残り3枚以下の相手がいる時、単体の実物札を出すと、次の相手は1段強い数字を必ず出す（その札がなければパス）。ジョーカー不可。",
        when: "active",
        trigger: "play",
        effect: "demand",
        check: c => c.count === 1 && (c.most || c.opponentNear) && !c.joker
    },
    "盘湖": {
        scope: "repeat",
        charges: 0,
        name: "五色の神光",
        desc: "実物の4種のマークを出すたびに場を流して自分から再開する。発動後はマークの記録をリセット。",
        when: "play",
        effect: "clear",
        check: c => c.allSuits
    },
    "巴赫": {
        scope: "round",
        charges: 1,
        name: "黒龍の逆鱗",
        desc: "任意発動。実物の同数字3枚組を出すと革命を起こす。残り手札4枚以下なら場も流し、逆転状態で先手を取る（通常革命OFFでも発動）。",
        when: "active",
        trigger: "play",
        effect: "revolt",
        check: c => c.count === 3 && !c.joker
    },
    "狻猊": {
        scope: "repeat",
        charges: 0,
        name: "香煙の静坐",
        desc: "パスを2回以上したあと、札を出せば場を流す。発動するとパスの記録をリセット。",
        when: "play",
        effect: "clear",
        check: c => c.passes >= 2
    },
    "花椒": {
        scope: "round",
        charges: 2,
        name: "旅のごちそう",
        desc: "手札1枚を選び、既に場を離れた実物の捨て札のうち強い札を1枚回収し交換する（現場札を除く、最強の実物札を回収）。",
        when: "active",
        effect: "recycle"
    },
    "谛听": {
        scope: "round",
        charges: 3,
        name: "心を聴く耳",
        desc: "未確認の相手1人の手札を自分だけ確認（1局につき同一対象1回）。次の相手が残り2枚以下で場主以外なら、その場で強制パス。",
        when: "active",
        effect: "peek"
    },
    "七十七": {
        scope: "round",
        charges: 1,
        name: "七のめぐり",
        desc: "任意発動。実物の7を出すと、通常の7渡しとは別に次の神獣にもう1枚渡す（追加分を渡した後も手札を1枚残す）。",
        when: "active",
        trigger: "play",
        effect: "send",
        check: c => c.rank === 7
    },
    "令狐紫": {
        scope: "round",
        charges: 2,
        name: "幻狐の逆転術",
        desc: "2枚組の場に対して、より強い数字の実物札1枚を出せる。以後、場は単体になる。",
        when: "active",
        effect: "split"
    },
    "刍狗": {
        scope: "match",
        charges: 2,
        name: "怒りの火花",
        desc: "場があるとき、11バックの有無を切り替える。全員の強弱が場が流れるまで反転する。",
        when: "active",
        effect: "reverse"
    },
    "巴陵君": {
        scope: "round",
        charges: 2,
        name: "大蛇の連なり",
        desc: "単体の場に対して、直前の札よりちょうど1つ弱い実物札を選んで出せる。特殊ルールも通常どおり。",
        when: "active",
        effect: "step"
    },
    "永夜": {
        scope: "round",
        charges: 1,
        name: "彩花のめぐり",
        desc: "赤札・黒札を含む2枚以上の組を出したら、場を流してもう一度先手を取る。",
        when: "play",
        effect: "clear",
        check: c => (c.suits.has("♥") || c.suits.has("♦")) && (c.suits.has("♠") || c.suits.has("♣"))
    },
    "桃桃": {
        scope: "round",
        charges: 1,
        name: "大食いのQボンバー",
        desc: "任意発動。通常出せる実物のQの組を出し、数字を1つ指定。全員がその数字の札を捨てる（各自の最後の1枚は残す）。",
        when: "active",
        effect: "bomb"
    },
    "梼杌": {
        scope: "round",
        charges: 1,
        name: "猛獣の連撃",
        desc: "任意発動。2枚以上の組を出したあと、次の相手をこの場でパスさせる（自分の残り4枚以下）。",
        when: "active",
        trigger: "play",
        effect: "skip",
        check: c => c.count >= 2 && c.left <= 4
    },
    "骷髅猫": {
        scope: "match",
        charges: 1,
        name: "骨のおまもり",
        desc: "残り5枚以下で単体の場札を元の相手の手札に戻し、場を流して自分から再開する（上がった相手は対象外）。",
        when: "active",
        effect: "undo",
        limit: 5
    },
    "翔太": {
        scope: "repeat",
        charges: 0,
        name: "おそろいのしるし",
        desc: "同数字のハート・ダイヤを一度に出したら場を流す。",
        when: "play",
        effect: "clear",
        check: c => c.suits.has("♥") && c.suits.has("♦")
    },
    "大发": {
        scope: "round",
        charges: 2,
        name: "厳格な数字指定",
        desc: "親の時に任意発動。実物の5〜10の単体を出し、場が流れるまで全員を直前より1段強い数字に縛る。パス可、ジョーカー不可。指定中および8での発動時は8切り無効。副能力：8切り・7渡し・10捨て・11バック・階段出しの1つを局終了までON/OFF（各局1回）。",
        when: "active",
        trigger: "play",
        effect: "demand",
        check: c => c.count === 1 && c.rank >= 5 && c.rank <= 10 && !c.joker
    },
    "黄四": {
        scope: "round",
        charges: 2,
        name: "人心のすり替え",
        desc: "残り4枚以下で手札1枚を選び、次の相手のランダム2枚のうち強い方と交換（相手2枚以上）。",
        when: "active",
        effect: "trick",
        limit: 4
    },
    "黄五": {
        scope: "round",
        charges: 2,
        name: "六の修練",
        desc: "任意発動。実物の6のペアを出して場を流す。",
        when: "active",
        trigger: "play",
        effect: "clear",
        check: c => c.rank === 6 && c.count === 2 && !c.joker
    },
    "穷大长": {
        scope: "round",
        charges: 1,
        name: "隊長の突破",
        desc: "任意発動。通常出せる実物の3枚組を出し、場を流す。",
        when: "active",
        trigger: "play",
        effect: "clear",
        check: c => c.count === 3 && !c.joker
    },
    "谢兰兰": {
        scope: "round",
        charges: 2,
        name: "臆病な歌声",
        desc: "出せる札がないとき、パスしても場から離脱しない（他に参加者2人以上）。",
        when: "pass",
        effect: "soft",
        check: c => !c.canPlay
    },
    "葡萄": {
        scope: "round",
        charges: 3,
        name: "噂の収集",
        desc: "未確認の相手1人の手札を確認。各局同じ相手は1回。強制パスは発生しない。",
        when: "active",
        effect: "peek",
        stop: false
    },
    "夹竹桃": {
        scope: "round",
        charges: 1,
        name: "諦めない心",
        desc: "残り4枚以下で出せる札がない状態でパスすると場を流して自分から再開する。",
        when: "pass",
        effect: "lead",
        check: c => c.left <= 4 && !c.canPlay
    },
    "帝江": {
        scope: "round",
        charges: 2,
        name: "心眼の光",
        desc: "任意発動。実物の6〜9の単体を出し、同じマークに場を縛る。",
        when: "active",
        trigger: "play",
        effect: "lock",
        check: c => c.count === 1 && c.rank >= 6 && c.rank <= 9 && !c.joker
    },
    "混沌": {
        scope: "round",
        charges: 2,
        name: "静かな防壁",
        desc: "7渡しなどで受け取る札1枚、または強制パスを防ぐ。",
        when: "guard",
        effect: "guard",
        check: () => true
    },
    "战虎": {
        scope: "round",
        charges: 2,
        name: "闘志の突撃",
        desc: "任意発動。10以上の実物同数字2枚以上を出して、残り2枚以上なら追加で1枚捨てる（2を除く）。",
        when: "active",
        trigger: "play",
        effect: "discard",
        check: c => c.count >= 2 && c.rank >= 10 && !c.joker
    }
};
// v2.5: 条件が限定された小技は繰り返し、大きい手札交換・反転は休息制。
for (const [n, r, c] of [
        ["美美", 1, 1],
        ["穷奇", 2, 1],
        ["刍狗", 1, 1],
        ["骷髅猫", 1, 1],
        ["四不像", 1, 2]
    ]) skillRechargeDef(DF_SKILLS[n], r, c);
Object.assign(DF_SKILLS["黄五"], {
    scope: "repeat",
    charges: 0,
    desc: "任意発動。実物の6のペアを出して場を流す。条件ごとに使用可。"
});
Object.assign(DF_SKILLS["花椒"], {
    charges: 1,
    desc: "手札の実物札1枚を選び、現場札を除く公開済みの捨て札から、現在の強弱で最も強い実物札1枚と交換する。各局1回。革命中は回収候補も逆転。"
});
// 局面を広く変える技は試合全体の予算を残す。3局戦でも温存する判断が必要。
for (const n of ["巴赫", "桃桃"]) {
    DF_SKILLS[n].scope = "match";
    DF_SKILLS[n].charges = 2;
    DF_SKILLS[n].desc += " 試合中2回。"
}
Object.assign(DF_SKILLS["四不像"], {
    "desc": "実物札1枚を提示し、次の相手のランダム1枚と強制交換。初期2回・1局休息。"
});
Object.assign(DF_SKILLS["美美"], {
    "desc": "残り5枚以下で相手から抽選した2枚の強い方と選択札を交換。初期1回、1局休息。"
});
Object.assign(DF_SKILLS["二两"], {
    "desc": "5の組でスキップ、実物3・4で反転（残り2人なら1回スキップ）。各局それぞれ1回。"
});
Object.assign(DF_SKILLS["流星"], {
    "desc": "合法札なしでパスすると星1（最大2）。2個で合法出札した後、同数字の実物札1枚を追加捨て（残り1枚保護）。各局1回。",
    "charges": 1,
    "when": "none",
    "effect": "starDF"
});
Object.assign(DF_SKILLS["狻猊"], {
    "desc": "パス2回後、場が組の時に強い実物単体を1枚出せる（縛り遵守）。各局1回、パス記録消費。",
    "scope": "round",
    "charges": 1,
    "when": "active",
    "effect": "splitAny"
});
Object.assign(DF_SKILLS["谛听"], {
    "desc": "指定相手の合法出札の有無だけを確認。次相手が残り2枚以下かつ場主以外なら強制パス。各局3回・同相手1回。"
});
Object.assign(DF_SKILLS["永夜"], {
    "desc": "赤黒混合の組を出すと次の相手も赤黒混合の同枚数組のみ出せる。パス可、各局1回。",
    "effect": "mixed"
});
Object.assign(DF_SKILLS["桃桃"], {
    "desc": "Qボンバー。指定数字を全員から捨てる。各自の最後1枚、および残り2枚以下の相手の札を自動保護。試合2回。"
});
Object.assign(DF_SKILLS["翔太"], {
    "desc": "単体・2枚組の場に、同数字♥♦を含むより強い実物3枚組で対抗。縛り中不可。各局1回。",
    "scope": "round",
    "charges": 1,
    "when": "active",
    "effect": "pair3"
});
Object.assign(DF_SKILLS["黄四"], {
    "desc": "残り4枚以下、選択実物札と次相手（指定した相手も可）のランダム1枚を交換。各局1回。",
    "charges": 1
});
Object.assign(DF_SKILLS["黄五"], {
    "desc": "実物6のペアを合法に出した後、弱い実物札1枚を追加で捨てる（最後1枚は保護）。各局1回。",
    "scope": "round",
    "charges": 1,
    "effect": "discard"
});
Object.assign(DF_SKILLS["穷大长"], {
    "desc": "実物3枚組で場流し、次の親は単体から始める。各局1回。"
});
Object.assign(DF_SKILLS["谢兰兰"], {
    "desc": "合法札なしでパス時、実物札1枚を自動公開予約。次の手番だけその札のマーク縛りを無視。各局1回。",
    "scope": "round",
    "charges": 1,
    "when": "none",
    "effect": "reserveDF"
});
Object.assign(DF_SKILLS["葡萄"], {
    "desc": "指定相手のランダム3枚を自分だけ確認。各局同相手1回、3回まで。"
});
Object.assign(DF_SKILLS["夹竹桃"], {
    "desc": "残り4枚以下で合法札がない時、自分の次の出札のみ強弱反転（枚数・縛り遵守）。各局1回。",
    "when": "active",
    "effect": "flipStuck",
    "limit": 4
});
Object.assign(DF_SKILLS["混沌"], {
    "desc": "受取札1枚または強制パスを防ぐ。受取防御時は送り主に札を返し、返却札を公開。各局2回。"
});
Object.assign(DF_SKILLS["战虎"], {
    "desc": "10以上の実物同数字組を出した後、3〜9の実物札1枚を追加捨て（最後1枚保護）。各局2回。"
});