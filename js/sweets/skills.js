"use strict";
// 彩菓つなぎ：役割は共通エンジン、回数・条件・効果はキャラクターごとに定義する。
const CT_SKILLS = {
    "天禄": {
        name: "食いしん坊のひと口",
        effect: "eat",
        scope: "repeat",
        when: "active",
        desc: "自分の手札が5枚以上で、選んだ数字札が0〜2なら1枚を山札の底へ。各自手番1回。"
    },
    "吐宝鼠": {
        name: "宝珠の交換",
        effect: "replace",
        charges: 2,
        desc: "手札1枚を山札の先頭と交換する。"
    },
    "壮壮": {
        name: "騎士の盾",
        effect: "shield",
        charges: 2,
        desc: "受ける追加ドローを最大2枚軽減。自動発動。",
        when: "auto",
        amount: 2
    },
    "辟邪": {
        name: "おやつの吞噬",
        effect: "attack",
        charges: 2,
        amount: 2,
        desc: "次の相手が2枚引く。手番は奪わない。"
    },
    "四不像": {
        name: "鹿人店のサービス",
        effect: "service",
        charges: 2,
        desc: "手札4枚以上の全員（自分含む）がランダム1枚を山札の底へ。自分が最多かつ6枚以上ならさらに1枚。"
    },
    "核桃": {
        name: "双尾のいたずら",
        effect: "swap",
        charges: 2,
        desc: "選んだ相手と手札1枚ずつをランダム交換する。"
    },
    "兔爷": {
        name: "気前のいい差し入れ",
        effect: "gift",
        charges: 2,
        desc: "手札4枚以上なら選んだ数字札1枚を相手に渡す。ただし相手が自分より手札が多いときのみ。"
    },
    "福仔": {
        name: "豊穣のお守り",
        effect: "skipGuard",
        charges: 2,
        when: "auto",
        desc: "スキップされる際、1回無効にして自分の手番を得る。"
    },
    "美美": {
        name: "幻術・先読み",
        effect: "peek",
        charges: 3,
        desc: "山札の先頭3枚を自分だけ確認する。"
    },
    "荔枝": {
        name: "厄払い",
        effect: "dark",
        charges: 2,
        when: "auto",
        desc: "3枚以上の追加ドローを受ける時、最大3枚軽減し次の自手番まで黒化する。"
    },
    "金角 & 银角": {
        name: "双子の色合わせ",
        effect: "twins",
        charges: 2,
        desc: "奇数局は任意の色の数字札1枚を場に出せる。偶数局は選んだ数字札と山札の先頭を交換。"
    },
    "小山雀": {
        name: "風の便り",
        effect: "peekHand",
        charges: 2,
        desc: "初めて選ぶ相手の手札を自分だけ確認する。"
    },
    "二两": {
        name: "早駆け",
        effect: "extra",
        charges: 2,
        when: "auto",
        rank: 5,
        desc: "数字5を出した際、追加でもう1手番。"
    },
    "八斤": {
        name: "龍のひと声",
        effect: "reverse",
        charges: 2,
        desc: "手番の回る向きを反転する（2人戦では変わらない）。"
    },
    "猫猫泪": {
        name: "気まぐれな取引",
        effect: "stealTrade",
        charges: 2,
        desc: "自分の手札が相手より多い時、選んだ札2枚を相手のランダム札1枚と交換。"
    },
    "流星": {
        name: "星のきらめき",
        effect: "stars",
        charges: 1,
        desc: "局中に数字札を3色以上出すと、選んだ数字札1枚を色・数字不問で出せる。"
    },
    "穷奇": {
        name: "混沌の切り札",
        effect: "shuffle",
        charges: 1,
        desc: "自分以外の全員の手札を混ぜ、元の枚数ずつ配り直す。"
    },
    "獬豸": {
        name: "公正な裁き",
        effect: "reflect",
        charges: 1,
        when: "auto",
        desc: "追加ドローを受ける際、最大2枚を直前の出札者へ返す。"
    },
    "盘湖": {
        name: "五色の神光",
        effect: "spectrum",
        charges: 1,
        desc: "4色の数字札を出した局で、任意の色を指定して、次の出札まで場の色を変更する。さらに手札4枚以上なら選んだ数字札1枚を山札の底へ。"
    },
    "巴赫": {
        name: "沈黙の帳",
        effect: "silence",
        charges: 2,
        desc: "次の相手は数字札・色替えのみ出せる。出せなければ通常ドロー。"
    },
    "狻猊": {
        name: "香煙の護り",
        effect: "drawGuard",
        charges: 2,
        when: "auto",
        desc: "通常ドローで出せない数字札を引いた時、場に出せる数字札が山札にあれば自動で交換。"
    },
    "花椒": {
        name: "旅路のまなざし",
        effect: "recycle",
        charges: 2,
        desc: "自分の選んだ札1枚を、場札を除く最新の捨て札1枚と交換する。"
    },
    "谛听": {
        name: "心の響き",
        effect: "peekHand",
        charges: 3,
        desc: "初めて選ぶ相手の手札を自分だけ確認する。"
    },
    "七十七": {
        name: "七のめぐり",
        effect: "freeRank",
        rank: 7,
        scope: "round",
        charges: 2,
        when: "active",
        desc: "7の数字札1枚は場の色・数字を問わず出せる。各局2回。交換ルールも適用。"
    },
    "令狐紫": {
        name: "幻惑の水鏡",
        effect: "color",
        charges: 2,
        desc: "色を選んで場の色を変更する。通常手番中に発動。"
    },
    "刍狗": {
        name: "怒りの火花",
        effect: "retaliate",
        charges: 2,
        when: "auto",
        desc: "追加ドロー3枚以上を受ける時、直前の出札者にも2枚引かせる（自分の枚数は減らない）。各局1回。"
    },
    "巴陵君": {
        name: "大蛇の連なり",
        effect: "sequence",
        charges: 2,
        desc: "同じ色の連続数字2〜3枚をまとめて出す。先頭は場札に合う必要あり。連番設定OFFでも可。"
    },
    "永夜": {
        name: "彩花のめぐり",
        effect: "reroll",
        charges: 2,
        desc: "手札4枚以上で自分の手札をすべて同枚数の山札と交換する。"
    },
    "桃桃": {
        name: "おやつの横取り",
        effect: "eatHigh",
        scope: "round",
        charges: 2,
        desc: "手札4枚以上で、数字6〜8を選び、1枚を山札の底へ戻す。各局2回。"
    },
    "梼杌": {
        name: "猛獣の連撃",
        effect: "streak",
        charges: 1,
        desc: "3自手番連続で数字札を出した後、次に出す数字札1枚の場札条件を無視できる。"
    },
    "骷髅猫": {
        name: "骨のおまもり",
        effect: "shield",
        charges: 1,
        when: "auto",
        amount: 4,
        desc: "追加ドロー4枚以上を最大4枚軽減。自動発動、各局1回。"
    },
    "翔太": {
        name: "小さな励まし",
        effect: "gift",
        charges: 2,
        desc: "手札4枚以上なら選んだ1枚を自分より手札が多い相手に渡す。"
    },
    "大发": {
        name: "厳格な数字指定",
        effect: "numberLock",
        charges: 2,
        desc: "場の数字札から始め、次の数字札は同じ数字に限定。誰かが出せずに引くまで継続。色替え・記号札は禁止。"
    },
    "黄四": {
        name: "人心の掌握",
        effect: "control",
        charges: 1,
        desc: "手札3枚以上の相手がランダム1枚を山札へ戻し、代わりに2枚引く。"
    },
    "黄五": {
        name: "修練の成果",
        effect: "freeRank",
        rank: 4,
        scope: "repeat",
        when: "active",
        desc: "数字4を場の色・数字不問で出せる。各自手番1回。"
    },
    "穷大长": {
        name: "敵味方なき大暴れ",
        effect: "rampage",
        charges: 1,
        desc: "全員が1枚ずつ引く。さらに自分以外の手札を混ぜて同枚数ずつ配り直す。"
    },
    "谢兰兰": {
        name: "小さな歌声",
        effect: "calm",
        charges: 2,
        desc: "手札が4枚以上なら同じ色の数字札1枚を山札の底に戻す。場の色と一致が条件。"
    },
    "葡萄": {
        name: "噂の収集",
        effect: "peekHand",
        charges: 3,
        desc: "未確認の相手の手札を自分だけ確認。"
    },
    "夹竹桃": {
        name: "諦めない心",
        effect: "comeback",
        scope: "round",
        charges: 1,
        desc: "手札8枚以上、または7枚以上で同色2枚なら、選んだ数字札2枚を底に戻す。各局1回。"
    },
    "帝江": {
        name: "心眼の光",
        effect: "peek",
        charges: 2,
        desc: "山札の先頭3枚を自分だけ確認。"
    },
    "混沌": {
        name: "静かな調和",
        effect: "equalize",
        charges: 1,
        desc: "手札最多と最少の相手（自分含む）が互いに1枚交換した後、最多から最少へさらに1枚渡す。手札差3以上のみ。"
    },
    "战虎": {
        name: "闘志の決戦",
        effect: "attack",
        charges: 1,
        amount: 3,
        desc: "次の相手が3枚引く。代わりに自分も1枚引く。手番は奪わない。",
        cost: 1
    }
};
for (const s of Object.values(CT_SKILLS)) {
    s.when ??= "active";
    s.scope ??= "match";
}
// v2.4: 小さい手札操作や情報系は各局1回を基本にする。
for (const name of ["吐宝鼠", "美美", "帝江", "翔太", "二两", "狻猊", "谢兰兰", "花椒"]) {
    const sk = CT_SKILLS[name];
    sk.scope = "round";
    sk.charges = 1;
    sk.desc += " 各局1回。"
}
const CT_TYPES = {
    eat: "手札軽減",
    eatHigh: "手札軽減",
    calm: "手札軽減",
    comeback: "逆転・救済",
    replace: "交換",
    swap: "交換",
    stealTrade: "交換",
    recycle: "交換",
    reroll: "交換",
    equalize: "手札移動",
    service: "手札軽減",
    gift: "手札移動",
    attack: "妨害",
    control: "妨害",
    silence: "封鎖・縛り",
    numberLock: "数字縛り",
    shield: "防御・救済",
    skipGuard: "防御・救済",
    dark: "防御・救済",
    drawGuard: "防御・救済",
    reflect: "防御・救済",
    retaliate: "妨害",
    reverse: "手番操作",
    extra: "追加手番",
    peek: "情報戦",
    peekHand: "情報戦",
    twins: "特殊条件",
    stars: "蓄積",
    spectrum: "蓄積",
    streak: "蓄積",
    freeRank: "特殊配置・変化",
    sequence: "同時出し",
    color: "色指定",
    shuffle: "妨害",
    rampage: "妨害"
};

function ctSkillAdvice(s) {
    return ({
        eat: "序盤に小さい数字を処分し、手札4枚以下になったら通常の出札を優先。",
        shield: "追加ドローを軽減できるので、累積ルールでは特に有効。",
        skipGuard: "人数が多い卓でスキップが出ると追加の出札機会を得られる。",
        dark: "3枚以上のドローを受ける時に強い。黒化中は再発動しない。",
        attack: "手札が少ない相手が次の席に来るまで温存。",
        numberLock: "同じ数字を複数持つ時が狙い目。相手が引けば解除される。",
        color: "自分が最も多く持つ色へ変更し、出札の機会を作る。",
        peekHand: "残り1〜3枚の相手を確認し、相手の色を避けて出す。",
        peek: "ドロー前に確認し、出せそうな札があれば引く判断材料になる。",
        sequence: "同色の連番を残しておき、終盤に複数枚を一気に出す。",
        extra: "5を温存して最後の数枚を連続で出す。",
        freeRank: "指定数字は色を変更できる切り札として使える。",
        stars: "異なる色を積極的に出して条件を満たそう。",
        spectrum: "4色を使うまで能力を温存し、色指定と軽減を同時に活用。",
        streak: "通常ドローを避け、数字札の連続出しを狙う。",
        twins: "奇数局は色替えを兼ねた出札、偶数局は不要な数字札の交換に。",
        shuffle: "次の相手に残り1枚がいる場合や、手札情報が公開された後に有効。",
        rampage: "自分の不利も伴うので、相手の手札が少ない終盤向け。",
        equalize: "最多の手札を1枚減らし、最少の手札を1枚増やす。自分が最多の時の救済や、上がり目前の相手の妨害に。",
        gift: "自分より手札が多い相手に、使いづらい札を渡す。",
        comeback: "ドローが重なり手札が8枚以上になった時の立て直し。",
        reflect: "累積を受け止める際、直前の相手を牽制。",
        control: "手札が少ない相手に使い、上がりを遅らせる。",
        reverse: "次に来る相手を変えて、手札が少ない神獣を牽制。",
        silence: "次の相手に記号札しかないと予想した時に有効。"
    } [s.effect] || "使いにくい札や他の神獣の残り枚数を見て、終盤まで使いどころを考えよう。");
}
BOND_RULES.sweets = {
    ...BOND_RULES.sweets,
    brothers: "どちらかが上がった局で双方+1点。試合中1回。",
    knight: "壮壮の防御が試合中1回増え、荔枝の黒化が1自手番短縮。",
    dragons: "双方が数字5または逆回り札を出した局で双方+1点。試合中1回。",
    reunion: "双方の残り札が3枚以上で決着した局で双方+1点。試合中1回。",
    friends: "双方が固有能力を発動した局で双方+1点。試合中1回。",
    judge: "双方が追加ドローを受けた局で双方+1点。試合中1回。",
    harvest: "双方が柚子の数字札を出した局で双方+1点。試合中1回。",
    hospitality: "双方が通常ドローした局で双方+1点。試合中1回。",
    family: "双方が同じ数字の札を1回以上出した局で双方+1点。試合中1回。",
    justice: "双方が記号札を出した局で双方+1点。試合中1回。",
    underworld: "どちらかが追加ドローを軽減した局で双方+1点。試合中1回。"
};
for (const [n, r, c] of [
        ["穷奇", 2, 1],
        ["巴赫", 1, 1],
        ["黄四", 1, 1],
        ["令狐紫", 1, 1],
        ["永夜", 1, 1],
        ["八斤", 1, 1],
        ["辟邪", 1, 1]
    ]) skillRechargeDef(CT_SKILLS[n], r, c);
Object.assign(CT_SKILLS["兔爷"], {
    scope: "round",
    charges: 2,
    desc: CT_SKILLS["兔爷"].desc + " 各局2回。"
});
for (const n of ["四不像", "福仔"]) {
    const s = CT_SKILLS[n];
    s.scope = "round";
    s.charges = 1;
    s.desc += " 各局1回。"
}
Object.assign(CT_SKILLS["花椒"], {
    desc: "選んだ手札1枚と、場札以外の直近3枚の捨て札から選んだ1枚を交換する。渡した札は山札の底へ。各局1回。"
});
Object.assign(CT_SKILLS["小山雀"], {
    scope: "round",
    charges: 1,
    desc: "この局でまだ確認していない相手の手札を自分だけ確認する。各局1回。"
});
Object.assign(CT_SKILLS["骷髅猫"], {
    scope: "round",
    charges: 1
});
Object.assign(CT_SKILLS["刍狗"], {
    scope: "round",
    charges: 1
});
Object.assign(CT_SKILLS["穷大长"], {
    scope: "round",
    charges: 1
});
Object.assign(CT_SKILLS["谢兰兰"], {
    scope: "round",
    charges: 2,
    desc: "手札4枚以上で場色と一致する数字札1枚を山札の底へ。各局2回、自手番1回。"
});
for (const [n, d] of Object.entries({
        "吐宝鼠": {
            desc: "山札の先頭を確認してから選んだ手札1枚と交換。戻す札は底へ。各局1回。"
        },
        "壮壮": {
            scope: "round",
            charges: 2,
            desc: "記号札の追加ドローを最大2枚、能力から直接受けるドローは局の最初の1回のみ最大1枚軽減。共通各局2回。"
        },
        "核桃": {
            scope: "round",
            charges: 1,
            desc: "手札2枚以上の相手と、選んだ1枚を公開して相手のランダム1枚と強制交換。各局1回。"
        },
        "福仔": {
            desc: "スキップを各局1回無効。未使用なら最初の通常ドロー前に先頭札を自分だけ確認できる（消費なし）。"
        },
        "美美": {
            desc: "山札の先頭3枚から1枚を選んで底へ。ほかの順序は保つ。各局1回。"
        },
        "荔枝": {
            scope: "round",
            charges: 1,
            desc: "記号札由来の追加ドロー3枚以上を最大3枚軽減、次の自手番まで黒化。各局1回。"
        },
        "小山雀": {
            charges: 2,
            desc: "次の相手のランダム手札3枚までを自分だけ確認。その手番だけ保持。各局2回。"
        },
        "二两": {
            desc: "数字5を正規に出すと数字札1枚だけの追加手番。出せなければ通常ドロー。各局1回。"
        },
        "八斤": {
            desc: "3人以上は手番反転、2人戦では相手のランダム数字札1枚を確認（数字なしなら消費しない）。"
        },
        "流星": {
            scope: "round",
            charges: 1,
            desc: "数字札3色を達成後、任意の手番に数字札1枚を場の条件不問で出す。色記録をリセット。各局1回。"
        },
        "穷奇": {
            desc: "他者2人の手札を混ぜ同枚数再配分。2人戦は相手のランダム札1枚を山札先頭と交換。"
        },
        "獬豸": {
            scope: "round",
            charges: 1,
            desc: "記号札由来の追加ドローを最大2枚、直前の出札者へ返す。能力の直接攻撃は対象外。各局1回。"
        },
        "狻猊": {
            when: "active",
            desc: "通常ドローで出せない数字札を引いた時、合法な数字札とランダム交換するか選ぶ。各局1回。"
        },
        "巴陵君": {
            scope: "round",
            charges: 2,
            desc: "同色連番2〜3枚を出す。3枚出しは各局1回、共通各局2回。"
        },
        "梼杌": {
            scope: "round",
            charges: 1,
            when: "auto",
            desc: "通常の数字札を3連続自手番で出した次の手番に、通常合法な数字札を出す追加手番。各局1回。"
        },
        "翔太": {
            desc: "互いに手札4枚以上かつ自分以下の相手と選んだ数字札・ランダム数字札を強制交換。各局1回。"
        },
        "大发": {
            scope: "round",
            charges: 1,
            desc: "出札を場と同数字に限定。最初の通常ドローまたは一巡で解除。自分も対象。各局1回。"
        },
        "黄五": {
            effect: "training",
            scope: "round",
            charges: 1,
            desc: "正規の4の出札で修練1（最大2）。手札4枚以上で2個消費し、選んだ数字札を底へ。各局1回。"
        },
        "葡萄": {
            scope: "round",
            charges: 2,
            desc: "指定相手の色別枚数・記号札枚数のみ確認。同じ相手も可。各局2回。"
        },
        "帝江": {
            charges: 2,
            desc: "山札先頭2枚を確認して順序を維持または反転。各局2回。"
        },
        "混沌": {
            scope: "round",
            charges: 1,
            desc: "最多・最少の手札差3以上でランダム1枚交換後、最多から最少へ数字札1枚（なければランダム）を渡す。各局1回。"
        }
    })) Object.assign(CT_SKILLS[n], d);
CT_SKILLS["巴赫"].desc = "次の相手の通常出札は数字札か色替えのみ。通常ドロー・追加ドロー債務処理は可能。初期1回、1局休息で回復。";
CT_TYPES.training = "蓄積・手札軽減";