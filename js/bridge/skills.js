"use strict";
// セブンブリッジ専用能力。各局1試合。条件・回数・効果の差をデータで管理する。
const BRIDGE_SKILLS = {
    "天禄": {
        name: "招財の引き寄せ",
        effect: "drawChoose",
        when: "active",
        scope: "round",
        charges: 3,
        amount: 2,
        desc: "山札を引く代わりに上2枚から1枚選ぶ。残りは山札の底へ。"
    },
    "吐宝鼠": {
        name: "宝珠の拾い物",
        effect: "reclaim",
        when: "active",
        scope: "match",
        charges: 3,
        desc: "手札の同数字の札が2枚ある時、捨て札の一番上と手札1枚を交換できる。試合3回。",
        pair: true
    },
    "壮壮": {
        name: "騎士の補給",
        effect: "redraw",
        when: "active",
        scope: "round",
        charges: 2,
        amount: 2,
        desc: "手札2枚を捨て、山札から2枚補給。"
    },
    "辟邪": {
        name: "猛獣の威圧",
        effect: "sealSkill",
        when: "active",
        scope: "round",
        charges: 2,
        desc: "次の相手の任意発動スキルを1手番封じる。通常のドロー・公開・捨て札は可能。"
    },
    "四不像": {
        name: "鹿人店の取引",
        effect: "swap",
        when: "active",
        scope: "repeat",
        desc: "手札6枚以上なら、次の相手と選択した1枚をランダム交換。各手番1回。",
        min: 6
    },
    "核桃": {
        name: "双尾の契約",
        effect: "risk",
        scope: "repeat",
        desc: "7を単独で公開できない代わりに、実物の同数字2枚で組を公開できる。"
    },
    "兔爷": {
        name: "月の差し入れ",
        effect: "reclaim",
        when: "active",
        scope: "round",
        charges: 3,
        desc: "捨て札の一番上と手札1枚を交換できる。"
    },
    "福仔": {
        name: "豊穣の種",
        effect: "redraw",
        when: "active",
        scope: "match",
        charges: 3,
        amount: 1,
        min: 6,
        desc: "手札6枚以上の手番では1枚を捨て、1枚引ける。試合3回。"
    },
    "美美": {
        name: "幻術・先読み",
        effect: "peek",
        when: "active",
        scope: "round",
        charges: 4,
        amount: 3,
        desc: "山札を引く前に上3枚を自分だけ確認。"
    },
    "荔枝": {
        name: "厄払い",
        effect: "protect",
        scope: "round",
        charges: 2,
        desc: "数字指定・マーク縛り・スキル封印を受ける時に無効化。以後2自手番の間は黒化し防御不可。"
    },
    "金角 & 银角": {
        name: "兄弟の連携",
        effect: "short",
        when: "active",
        scope: "match",
        charges: 2,
        kind: "set",
        desc: "赤黒混合の実物同数字2枚を組として公開する。試合2回。"
    },
    "小山雀": {
        name: "花の道しるべ",
        effect: "short",
        when: "active",
        scope: "round",
        charges: 2,
        kind: "run",
        suit: "♥",
        desc: "ハートの連続2枚を組として公開する。"
    },
    "二两": {
        name: "疾風の飛脚",
        effect: "earlyAttach",
        scope: "round",
        charges: 3,
        desc: "自分の組をまだ公開していなくても他の組に1枚付けられる。各手番1回。"
    },
    "八斤": {
        name: "龍吼の封印",
        effect: "suitLock",
        when: "active",
        scope: "round",
        charges: 2,
        desc: "実物札を選択し、次の相手の公開・付け札をそのマークだけに制限する。捨て札は自由。"
    },
    "猫猫泪": {
        name: "永生・転生",
        effect: "redraw",
        when: "active",
        scope: "round",
        charges: 1,
        amount: 4,
        min: 5,
        turns: 3,
        desc: "3自手番目以降、手札5枚以上なら4枚を一度に交換できる。"
    },
    "流星": {
        name: "落星の架け橋",
        effect: "short",
        when: "active",
        scope: "round",
        charges: 1,
        kind: "star",
        desc: "異なるマークでも連続する数字3枚を一度だけ特殊組にできる。"
    },
    "穷奇": {
        name: "混沌の切り札",
        effect: "short",
        when: "active",
        scope: "round",
        charges: 1,
        kind: "chaos",
        desc: "異なるマークで数字差7以上の実物札2枚を特殊組として公開する。一度だけ、通常の組にできない札を処理できる。"
    },
    "獬豸": {
        name: "公正な裁き",
        effect: "forceDiscard",
        when: "active",
        scope: "round",
        charges: 3,
        desc: "手札の実物札を選び、次の相手の捨て札をその数字に指定（なければ自由）。"
    },
    "盘湖": {
        name: "五色の神光",
        effect: "drawChoose",
        when: "active",
        scope: "round",
        charges: 2,
        amount: 3,
        desc: "山札の上3枚を見て1枚を選べる。残りは山札の底へ。"
    },
    "巴赫": {
        name: "黒龍の逆鱗",
        effect: "reverse",
        scope: "round",
        charges: 1,
        ranks: [11, 12, 13],
        desc: "絵札を含む組を公開したら手番順を反転する。"
    },
    "狻猊": {
        name: "香煙の静坐",
        effect: "shortRisk",
        when: "active",
        scope: "repeat",
        kind: "run",
        desc: "自分の特殊2枚組は他者から付け札されない。他者の組への付け札はできないが、同マーク連番2枚を各手番1回公開できる。"
    },
    "花椒": {
        name: "旅路の宝物",
        effect: "reclaim",
        when: "active",
        scope: "repeat",
        min: 5,
        desc: "手札5枚以上なら捨て札の一番上と1枚交換できる。各手番1回。"
    },
    "谛听": {
        name: "真偽の看破",
        effect: "intel",
        when: "active",
        scope: "round",
        charges: 3,
        desc: "未確認の相手1人の手札を見る。手札が変わると情報は消える。"
    },
    "七十七": {
        name: "七の連なり",
        effect: "short",
        when: "active",
        scope: "repeat",
        kind: "set",
        rank: 7,
        desc: "実物の7を2枚まとめて公開できる。各手番1回。"
    },
    "令狐紫": {
        name: "幻狐の取引",
        effect: "swap",
        when: "active",
        scope: "round",
        charges: 3,
        desc: "次の相手と選んだ手札1枚をランダム交換。"
    },
    "刍狗": {
        name: "怒りの火花",
        effect: "forceDiscard",
        when: "active",
        scope: "round",
        charges: 1,
        min: 5,
        desc: "手札5枚以上の時、次の相手の捨て札の数字を指定する。"
    },
    "巴陵君": {
        name: "大蛇の連なり",
        effect: "short",
        when: "active",
        scope: "round",
        charges: 3,
        kind: "run",
        desc: "同マークの連番2枚を組として公開する。"
    },
    "永夜": {
        name: "彩花のめぐり",
        effect: "rankMeld",
        when: "active",
        scope: "round",
        charges: 2,
        desc: "実物札の数字を選択。次の相手はその数字を含む組だけ公開・付け札できる。捨て札は自由。"
    },
    "桃桃": {
        name: "大食の底力",
        effect: "redraw",
        when: "active",
        scope: "round",
        charges: 1,
        amount: 3,
        desc: "手札3枚を山札の3枚と交換できる。"
    },
    "梼杌": {
        name: "猛獣の連撃",
        effect: "short",
        when: "active",
        scope: "round",
        charges: 2,
        kind: "any",
        min: 4,
        desc: "手札4枚以上の時、同数字または連番2枚を組にできる。"
    },
    "骷髅猫": {
        name: "骨のおまもり",
        effect: "protect",
        scope: "round",
        charges: 1,
        desc: "妨害を1回無効化する。"
    },
    "翔太": {
        name: "小さな幸運",
        effect: "drawChoose",
        when: "active",
        scope: "round",
        charges: 1,
        amount: 4,
        desc: "一度だけ山札の上4枚を見て1枚を選ぶ。残りは山札の底へ。"
    },
    "大发": {
        scope: "round",
        charges: 2,
        name: "厳格な監督",
        desc: "次の相手の任意能力を1手番封印する。",
        when: "active",
        effect: "sealSkill"
    },
    "黄四": {
        scope: "round",
        charges: 1,
        name: "人心のすり替え",
        desc: "残り4枚以上で任意の1枚を次の相手とランダム交換。",
        when: "active",
        effect: "swap",
        min: 4
    },
    "黄五": {
        scope: "round",
        charges: 3,
        name: "修練の選択",
        desc: "山札の上2枚から1枚選択。残りは山札の底に戻す。",
        when: "active",
        effect: "drawChoose",
        amount: 2
    },
    "穷大长": {
        scope: "round",
        charges: 1,
        name: "隊長の強行突破",
        desc: "任意の実物札2枚を特殊組として公開。一度だけ。",
        when: "active",
        effect: "short",
        kind: "chaos"
    },
    "谢兰兰": {
        scope: "round",
        charges: 1,
        name: "静かな歌声",
        desc: "妨害を1回無効化する。",
        effect: "protect"
    },
    "葡萄": {
        scope: "round",
        charges: 3,
        name: "噂の収集",
        desc: "未確認の相手1人の手札を確認。手札が変わると情報は消える。",
        when: "active",
        effect: "intel"
    },
    "夹竹桃": {
        scope: "round",
        charges: 2,
        name: "諦めない心",
        desc: "手札2枚を山札の2枚と交換する。",
        when: "active",
        effect: "redraw",
        amount: 2
    },
    "帝江": {
        scope: "round",
        charges: 1,
        name: "心眼の光",
        desc: "山札上4枚から1枚選ぶ。残りは山札の底へ。",
        when: "active",
        effect: "drawChoose",
        amount: 4
    },
    "混沌": {
        scope: "repeat",
        charges: 0,
        name: "静かな回収",
        desc: "手札5枚以上の時、捨て札の一番上と手札1枚を交換（各手番1回）。",
        when: "active",
        effect: "reclaim",
        min: 5
    },
    "战虎": {
        scope: "round",
        charges: 1,
        name: "闘志の逆転",
        desc: "10・J・Q・Kを含む組を公開すると手番を逆回りにする。",
        effect: "reverse",
        ranks: [10, 11, 12, 13]
    }
};
for (const [n, r, c] of [
        ["天禄", 1, 1],
        ["壮壮", 2, 1],
        ["辟邪", 3, 1],
        ["兔爷", 1, 1],
        ["八斤", 2, 1],
        ["盘湖", 2, 1],
        ["獬豸", 2, 1],
        ["永夜", 2, 1],
        ["巴陵君", 2, 1],
        ["令狐紫", 2, 1],
        ["夹竹桃", 2, 1],
        ["黄五", 1, 1]
    ]) skillRechargeDef(BRIDGE_SKILLS[n], r, c, "自手番");
for (const n of ["猫猫泪", "流星", "穷奇", "翔太", "穷大长", "帝江", "桃桃"]) BRIDGE_SKILLS[n].scope = "match";
Object.assign(BRIDGE_SKILLS["美美"], {
    scope: "repeat",
    charges: 0,
    amount: 2,
    desc: "山札を引く前に上2枚を自分だけ確認。各自手番1回。"
});
Object.assign(BRIDGE_SKILLS["兔爷"], {
    desc: "引いた後、手札の実物札1枚を公開済みの捨て札の上3枚のうち1枚と交換する。出す札は捨て札の一番上へ。初期1回、1自手番休息で1回復。",
    effect: "reclaimChoice"
});
// v2.17: 交換・情報・予約の役割分離
for (const [n, d] of Object.entries({
        "四不像": {
            scope: "match",
            charges: 2,
            desc: "手札6枚以上なら次の相手と選んだ実物札1枚・ランダム実物札1枚を強制交換。試合2回。"
        },
        "美美": {
            scope: "recharge",
            charges: 1,
            recharge: 2,
            desc: "ドロー前に山札上2枚を自分だけ確認し、順序を選択。初期1回、2自手番休息で回復。"
        },
        "小山雀": {
            scope: "match",
            charges: 2,
            desc: "ハート連番2枚を公開し、次の自手番までその組への他者の付け札を禁止。試合2回。"
        },
        "獬豸": {
            effect: "publicRank",
            desc: "公開済み実物札の数字を指定し、次の相手の捨て札を制限。持っていなければ自由。"
        },
        "巴赫": {
            effect: "meldLimit",
            scope: "match",
            charges: 1,
            desc: "絵札を含む通常組を公開すると次の相手の組公開を1組までに制限。付け札・捨て札は可。試合1回。"
        },
        "谛听": {
            effect: "intel",
            scope: "match",
            charges: 5,
            desc: "指定相手の公開可能な通常組の種類のみ確認。同一相手1回。"
        },
        "七十七": {
            scope: "match",
            charges: 1,
            desc: "実物7を2枚特殊公開し、残りを1枚残して弱い実物札を追加で捨てる。試合1回。"
        },
        "令狐紫": {
            effect: "swapTop",
            scope: "match",
            charges: 1,
            desc: "ドロー前に捨て札の上と山札の上を見ずに交換。試合1回。"
        },
        "刍狗": {
            effect: "recallNext",
            when: "auto",
            scope: "match",
            charges: 1,
            desc: "次相手が直前の自分の捨て札と同数字を捨てた時、次自手番でその札を通常ドローの代わりに回収。試合1回。"
        },
        "巴陵君": {
            scope: "match",
            charges: 1,
            desc: "連番2枚を公開。次の自手番に同じ組へ付け札すれば弱い実物札を追加で1枚捨てる。最後の1枚は保護。試合1回。"
        },
        "梼杌": {
            scope: "match",
            charges: 2,
            desc: "手札4枚以上なら同数字2枚・連番2枚をそれぞれ1回特殊公開。試合2回。"
        },
        "骷髅猫": {
            desc: "妨害を1回無効化し、仕掛けた相手の実物札1枚をランダムに確認。"
        },
        "翔太": {
            scope: "match",
            charges: 2,
            amount: 2,
            effect: "drawChoose",
            desc: "山札上の1枚を確認して引くか、底に送り次を引く。試合2回。"
        },
        "大发": {
            effect: "attachBan",
            scope: "match",
            charges: 2,
            desc: "次の相手の付け札を1手番禁止。公開・能力・捨て札は可。試合2回。"
        },
        "黄四": {
            scope: "match",
            charges: 1,
            desc: "手札4枚以上なら任意の相手と選択実物札・ランダム実物札を強制交換。試合1回。"
        },
        "黄五": {
            effect: "attachReward",
            when: "auto",
            scope: "match",
            charges: 2,
            desc: "自分の通常組を4枚以上に伸ばした時、弱い実物札1枚と山札上1枚を交換。上がり時は発動しない。試合2回。"
        },
        "穷大长": {
            desc: "同マークで数字差2以上の実物2枚を特殊公開。付け札不可。試合1回。"
        },
        "谢兰兰": {
            scope: "match",
            charges: 1,
            desc: "妨害を無効化時、または2手番連続で公開・付け札なしの次手番に、1枚引いて弱い実物札を1枚捨てる。共通試合1回。"
        },
        "葡萄": {
            scope: "match",
            charges: 5,
            desc: "相手のランダム実物札を最大3枚確認。同一相手1回、手札変更で消去。"
        },
        "夹竹桃": {
            scope: "match",
            charges: 1,
            desc: "2手番連続で公開・付け札なしなら手札2枚を選び、山札上3枚から組にしやすい2枚と交換。試合1回。"
        },
        "帝江": {
            desc: "山札上4枚から1枚を選びドロー。残りは組にしやすい順で山札上へ戻す。試合1回。"
        },
        "混沌": {
            effect: "rebuild",
            scope: "match",
            charges: 1,
            desc: "自分の通常組から実物1枚を回収し、合法な組を保って手札から実物2枚を付ける。試合1回。"
        },
        "战虎": {
            effect: "faceDiscard",
            scope: "match",
            charges: 1,
            desc: "10・J・Q・Kを含む通常組の公開後、弱い実物札1枚を追加で捨てる（最後の1枚は保護）。試合1回。"
        }
    })) Object.assign(BRIDGE_SKILLS[n], d);
skillRechargeDef(BRIDGE_SKILLS["美美"], 2, 1, "自手番");