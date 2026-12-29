"use strict";
// キャラ固有能力：役職と完全に独立。使用回数は試合全体、任意能力は1日1回まで。
// 日中の能力は発言回数を消費しない。夜の能力は役職行動を消費しない。
const W_SKILLS = {
    "天禄": {
        name: "おやつでひと息",
        phase: "discussion",
        when: "active",
        scope: "repeat",
        effect: "draw",
        cards: ["defend"],
        desc: "1日1回、疑い値が1以上なら擁護カードを1枚補充する。",
        condition: "suspect1"
    },
    "吐宝鼠": {
        name: "宝物のお返し",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "gift",
        cards: ["rebut", "defend"],
        desc: "選んだ相手に反論と擁護を1枚ずつ贈る。"
    },
    "壮壮": {
        name: "騎士の誓い",
        phase: "night",
        when: "active",
        charges: 1,
        effect: "nightGuard",
        desc: "2日目以降の夜、自分以外の1体を襲撃から守る。役職の護衛とは別。"
    },
    "辟邪": {
        name: "一喝",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "pressure",
        amount: 2,
        desc: "指名した相手の疑い値を+2。"
    },
    "四不像": {
        name: "鹿人店の仲裁",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "balance",
        desc: "疑い値の最も高い生存者全員の疑いを1減らす。最高が0以下なら不可。"
    },
    "核桃": {
        name: "いたずらな目くらまし",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "swap",
        desc: "自分と指定相手の議論カードをランダムに1枚ずつ交換する。"
    },
    "兔爷": {
        name: "気前のいい差し入れ",
        phase: "discussion",
        when: "auto",
        scope: "repeat",
        effect: "defendBoost",
        desc: "各日最初の擁護の疑い減少量をさらに1増やす。"
    },
    "福仔": {
        name: "開運のお守り",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "shield",
        amount: 2,
        desc: "指定相手の、その日これから増える疑いを合計2まで防ぐ。自分も可。"
    },
    "美美": {
        name: "幻術・心の奥",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "peek",
        desc: "指定相手の現在の議論カードを自分だけ確認する。"
    },
    "荔枝": {
        name: "厄払い",
        phase: "discussion",
        when: "auto",
        charges: 2,
        effect: "darkRescue",
        desc: "疑い値が3以上になった時、疑いを3減らしてその日だけ黒化。翌朝回復。"
    },
    "金角 & 银角": {
        name: "双子の息合わせ",
        phase: "discussion",
        when: "active",
        scope: "repeat",
        effect: "twins",
        desc: "奇数日は質問、偶数日は反論を1枚補充。1日1回。"
    },
    "小山雀": {
        name: "小鳥の知らせ",
        phase: "night",
        when: "active",
        charges: 2,
        effect: "trace",
        desc: "2日目以降、選んだ相手が前夜に対象を選ぶ役職行動をしたか自分だけ確認。"
    },
    "二两": {
        name: "早駆けの伝言",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "gift",
        cards: ["question", "suspect"],
        desc: "選んだ相手に質問と疑いを1枚ずつ贈る。"
    },
    "八斤": {
        name: "龍のひと声",
        phase: "discussion",
        when: "active",
        charges: 1,
        effect: "massPressure",
        desc: "自分以外の全生存者の疑いを1増やす。"
    },
    "猫猫泪": {
        name: "気まぐれな噂",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "shift",
        amount: 2,
        desc: "自分の疑いが2以上なら指定相手へ最大2移す。"
    },
    "流星": {
        name: "星のきらめき",
        phase: "vote",
        when: "active",
        charges: 1,
        effect: "voteDouble",
        desc: "生存5体以下の投票で自分の票を2票にする。決選投票には持ち越さない。",
        condition: "endgame"
    },
    "穷奇": {
        name: "混沌の論争",
        phase: "discussion",
        when: "active",
        charges: 1,
        effect: "shuffle",
        desc: "自分以外の全員の議論カードを同枚数のランダム札に入れ替える。"
    },
    "獬豸": {
        name: "公正な裁き",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "pressure",
        amount: 2,
        condition: "questioned",
        desc: "未回答の質問がある相手の疑いを+2。"
    },
    "盘湖": {
        name: "五色の神光",
        phase: "discussion",
        when: "active",
        charges: 1,
        effect: "fiveLight",
        desc: "試合中に3種類以上の通常議論札を使用すると、任意の生存者1体の疑い値を0に戻し質問を消す。5種類すべて使用済みなら自分にも適用。",
        condition: "variety"
    },
    "巴赫": {
        name: "静寂の帳",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "seal",
        desc: "指定相手の次の疑い・同意による疑い増加を1回無効。報告や役職は妨害しない。"
    },
    "狻猊": {
        name: "香煙の護り",
        phase: "night",
        when: "active",
        charges: 1,
        effect: "selfGuard",
        desc: "2日目以降の夜に、自分を襲撃から一度だけ守る。"
    },
    "花椒": {
        name: "旅路のまなざし",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "cleanseOther",
        desc: "指定した相手の未回答の質問をすべて消し、疑いを1減らす。"
    },
    "谛听": {
        name: "心の響き",
        phase: "night",
        when: "active",
        charges: 2,
        effect: "traceFate",
        desc: "2日目以降、指定相手が前夜に対象を選ぶ役職行動をしたか、対象は今も生存しているかを秘密で確認。対象の名前・役職は不明。"
    },
    "七十七": {
        name: "もう一度の言葉",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "recycle",
        desc: "その日に自分が最後に使った通常議論カードを回収する。"
    },
    "令狐紫": {
        name: "幻惑の水鏡",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "reverse",
        desc: "自分と指定相手の疑い値を入れ替える。"
    },
    "刍狗": {
        name: "怒りの火花",
        phase: "discussion",
        when: "auto",
        charges: 2,
        effect: "retaliate",
        desc: "疑い・同意を受けた時、相手の疑いも1増やす（1日1回）。"
    },
    "巴陵君": {
        name: "大蛇の威圧",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "pressure",
        amount: 3,
        condition: "highSuspect",
        desc: "すでに疑い値2以上の相手をさらに+3。"
    },
    "永夜": {
        name: "彩花のめぐり",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "reroll",
        desc: "自分の通常議論札を全部別のランダム札に入れ替え、さらに1枚補充する。"
    },
    "桃桃": {
        name: "食いしん坊の横取り",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "steal",
        desc: "相手の議論札をランダムに1枚奪い、自分の手札に加える。"
    },
    "梼杌": {
        name: "猛獣の連撃",
        phase: "discussion",
        when: "auto",
        scope: "repeat",
        effect: "chain",
        desc: "同じ日に続けて同じ相手を疑う・同意すると疑いを追加+1（各日1回）。"
    },
    "骷髅猫": {
        name: "骨のおまもり",
        phase: "vote",
        when: "active",
        charges: 1,
        effect: "voteShield",
        desc: "通常投票で自分への得票を1票減らす。自分が疑い値3以上の時のみ。決選投票には持ち越さない。",
        condition: "suspect3"
    },
    "翔太": {
        name: "小さな励まし",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "shield",
        amount: 1,
        desc: "指定相手の次の疑い増加を合計1まで防ぎ、反論札を1枚渡す。",
        cards: ["rebut"]
    },
    "大发": {
        name: "厳格な管理",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "discipline",
        desc: "指定相手の次の通常議論カードの効果を無効にする。CO・結果報告・パスは対象外。"
    },
    "黄四": {
        name: "人心の掌握",
        phase: "discussion",
        when: "active",
        charges: 1,
        effect: "control",
        desc: "指定相手の現在の議論札をすべて疑いカードに変える。CO・結果報告・パスは使用可能。"
    },
    "黄五": {
        name: "修練の成果",
        phase: "discussion",
        when: "auto",
        scope: "repeat",
        effect: "questionBoost",
        desc: "各日最初の質問時に、さらに相手の疑いを1増やす。"
    },
    "穷大长": {
        name: "敵味方なき大暴れ",
        phase: "discussion",
        when: "active",
        charges: 1,
        effect: "rampage",
        desc: "全員の議論札を同じ枚数のランダム札に入れ替え、自分の疑い+2、他全員+1。"
    },
    "谢兰兰": {
        name: "小さな歌声",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "massCleanse",
        desc: "生存者全員の未回答の質問を消す。"
    },
    "葡萄": {
        name: "噂の収集",
        phase: "discussion",
        when: "active",
        charges: 3,
        effect: "peek",
        unique: true,
        desc: "未確認の相手の議論カードを秘密で確認。同じ相手は試合中1回まで。"
    },
    "夹竹桃": {
        name: "諦めない心",
        phase: "discussion",
        when: "auto",
        charges: 1,
        effect: "darkRescue",
        threshold: 5,
        amount: 4,
        desc: "疑い値が5以上になると、一度だけ疑いを4減らす。"
    },
    "帝江": {
        name: "心眼の光",
        phase: "discussion",
        when: "active",
        charges: 2,
        effect: "mind",
        unique: true,
        desc: "2日目以降、未確認の相手の昨夜の対象選択の有無と現在の議論札1枚を自分だけ感じ取る。"
    },
    "混沌": {
        name: "静かな調和",
        phase: "discussion",
        when: "active",
        charges: 1,
        effect: "reset",
        desc: "生存5体以下の時、全員の疑い値を0に戻す。質問やCOは維持。",
        condition: "endgame"
    },
    "战虎": {
        name: "闘志の決戦",
        phase: "vote",
        when: "active",
        charges: 1,
        effect: "voteDouble",
        desc: "生存5体以下の通常投票で自分の票を3票にする代わりに疑い+3。決選投票には持ち越さない。",
        condition: "endgame",
        cost: 3,
        weight: 3
    }
};
for (const s of Object.values(W_SKILLS)) {
    s.scope ??= "match";
    if (s.scope === "match" && !(s.charges > 0)) throw Error("固有能力回数未定義");
}
const W_SKILL_PHASE = {
    discussion: "昼・議論",
    night: "夜",
    vote: "投票"
};

function wolfSkillLimit(s) {
    return s.scope === "repeat" ? "各日1回" : "試合中" + s.charges + "回（各日1回まで）"
}

function wolfSkillAdvice(s) {
    const advice = {
        draw: "使う札が足りないタイミングに補充し、得たカードを投票前の発言に使いたい。",
        gift: "信頼する相手や発言の機会が残っている相手を選ぶと効果的。",
        nightGuard: "役職の見当がついている終盤に、残したい相手を守る。役職の護衛と重複には注意。",
        selfGuard: "襲撃されそうな夜を見極めて使う。",
        pressure: "自分の役職情報と公開履歴から、疑う根拠がある相手に使う。疑い値は投票そのものではない。",
        peek: "発言の手札を確認し、防御・質問の準備があるか見極める。正体は分からない。",
        control: "相手の手札を妨害したい時に使う。CO・結果報告・パスは封じられない。",
        discipline: "投票前の重要な通常発言を妨害する。役職の報告は止められない。",
        mind: "行動の有無は役職候補を絞る材料。札の内容と合わせて判断。",
        traceFate: "前夜の対象選択と生存の情報を組み合わせ、役職候補を絞る。",
        trace: "前夜の行動を手掛かりに役職候補を考える。ただし対象選択は占い・護衛・襲撃のどれでも起きる。",
        voteDouble: "生存数が減り、1票が勝敗を左右する通常投票まで温存したい。",
        voteShield: "自分が追放されそうな時に温存した1票の軽減を使う。",
        reverse: "自分が疑われた局面で有効だが、他者への押し付けには注意。",
        darkRescue: "大きく疑われても一度立て直せる。ただし実際の投票は防げない。",
        seal: "疑いカードを多く使いそうな相手の発言前に発動。",
        recycle: "同じ札を次の発言でも使いたい場合に有効。",
        fiveLight: "序盤から異なる種類の通常議論カードを使い、必要になった終盤まで温存する。5種達成なら自分と相手を同時に救済できる。",
        reset: "陣営が不利な疑い分布を一度リセットできる。COや投票履歴は変わらない。",
        shuffle: "相手が補充したカードや使いたい札を持っていそうな時に妨害。",
        rampage: "自分も巻き込むため、手札が悪い時や終盤の混乱を狙う。"
    };
    return advice[s.effect] || "発動条件と残り回数を確認し、投票の直前だけでなく発言順も考えて使う。"
}