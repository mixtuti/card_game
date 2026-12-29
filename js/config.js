"use strict";
// ゲーム全体の設定。おやつを単位とし、現実の通貨・金銭は使用しない。
// 大富豪・7並べの能力回数：局ごと、試合全体、条件ごとの無制限。
function skillMaxUses(sk) {
    return sk.scope === "repeat" ? Infinity : sk.charges ?? 1
}
// 回復型は初期回数を使い切った時計位置を基準に、N局／自手番を完全に休む。
// scope=round は局リセット、scope=match は試合全体、repeat は発動条件のみ。
function skillClock(sk, p, clock) {
    p.skillClock = clock;
    p.skillRest = sk.scope === "recharge" ? sk.rest : 0;
    p.skillRestUnit = sk.restUnit || "局";
    p.skillRecovered = false;
    if (p.skillRest && p.uses === 0 && p.skillRecoverAt && clock >= p.skillRecoverAt) {
        p.uses = 1;
        p.skillRecoverAt = null;
        p.skillRecovered = true
    }
    return p.uses
}

function skillRoundUses(sk, p, round, enabled) {
    if (!enabled) {
        p.skillRest = 0;
        return 0
    }
    skillClock(sk, p, round);
    if (round === 1) {
        p.skillRecoverAt = null;
        return skillMaxUses(sk)
    }
    return ["match", "recharge"].includes(sk.scope) ? p.uses : skillMaxUses(sk)
}

function spendSkillUse(p) {
    if (Number.isFinite(p.uses)) {
        p.uses = Math.max(0, p.uses - 1);
        if (!p.uses && p.skillRest) p.skillRecoverAt = p.skillClock + p.skillRest + 1
    }
}

function skillRechargeDef(sk, rest, charges = 1, unit = "局") {
    Object.assign(sk, {
        scope: "recharge",
        rest,
        charges,
        restUnit: unit
    });
    sk.desc += " 初期" + charges + "回。使い切ると" + rest + unit + "休息し1回復（蓄積なし）。"
}

function skillLimitLabel(sk) {
    return sk.scope === "repeat" ? "回数制限なし" : sk.scope === "recharge" ? "初期" + skillMaxUses(sk) + "回・" + sk.rest + sk.restUnit + "休息で回復" : (sk.scope === "match" ? "試合中" : "各局") + skillMaxUses(sk) + "回"
}

function skillRemainingLabel(sk, p) {
    return sk.scope === "repeat" ? "条件ごと・無制限" : sk.scope === "recharge" ? (p.uses > 0 ? "残り" + p.uses + "回" : p.skillRecoverAt ? "第" + p.skillRecoverAt + (sk.restUnit === "自手番" ? "自手番" : "局") + "に回復" : "使用済") : (sk.scope === "match" ? "試合残り" : "局残り") + p.uses + "回"
}

function skillReportRecovery(engine, p, sk) {
    if (!p.skillRecovered) return false;
    globalThis.GameStats?.event(engine, p.name, sk.name + " 回復", "recovery");
    p.skillRecovered = false;
    return true
}
// 共通の自動進行時計。情報・音設定を開いた間は残り時間ごと停止する。
const GAME_PAUSE_REASONS = new Set(),
    GAME_CLOCKS = new Set(),
    GAME_PAUSE_LISTENERS = new Set();

function gamePaused() {
    return GAME_PAUSE_REASONS.size > 0
}

function gameArm(clock) {
    if (clock.cancelled || gamePaused()) return;
    clock.started = Date.now();
    clock.id = setTimeout(() => {
        clock.id = null;
        GAME_CLOCKS.delete(clock);
        if (!clock.cancelled) clock.fn()
    }, Math.max(0, clock.remaining))
}

function gameTimeout(fn, ms) {
    const clock = {
        fn,
        remaining: ms,
        id: null,
        started: 0,
        cancelled: false
    };
    GAME_CLOCKS.add(clock);
    gameArm(clock);
    return clock
}

function gameClearTimeout(clock) {
    if (!clock) return;
    if (typeof clock !== "object") {
        clearTimeout(clock);
        return
    }
    clock.cancelled = true;
    if (clock.id !== null) clearTimeout(clock.id);
    clock.id = null;
    GAME_CLOCKS.delete(clock)
}

function gameSetPaused(reason, on) {
    const before = gamePaused();
    if (on) GAME_PAUSE_REASONS.add(reason);
    else GAME_PAUSE_REASONS.delete(reason);
    const after = gamePaused();
    if (before !== after) {
        for (const c of GAME_CLOCKS) {
            if (after) {
                if (c.id !== null) {
                    clearTimeout(c.id);
                    c.id = null;
                    c.remaining = Math.max(0, c.remaining - (Date.now() - c.started))
                }
            } else gameArm(c)
        }
    }
    for (const cb of GAME_PAUSE_LISTENERS) cb(reason, on, after)
}

function gameOnPause(cb) {
    GAME_PAUSE_LISTENERS.add(cb)
}
// 黒化はエンジン側の手番数から計算。タイトル選択画面では通常立ち絵。
function darkPlayer(p) {
    return p?.name === "荔枝" && (p.dark === true || (p.turnSerial || 0) < (p.darkUntilTurn || 0) || p.readyRound > gamePortraitRound && gamePortraitRound > 0)
}
let gamePortraitPlayers = [],
    gamePortraitRound = 0;

function setGamePortraitPlayers(players = [], round = 0) {
    gamePortraitPlayers = players;
    gamePortraitRound = round
}

function gamePortraitPath(name, p = gamePortraitPlayers.find(x => x.name === name)) {
    return "assets/icons/" + CHARACTERS[name].icon + (darkPlayer(p) ? "-dark" : "") + ".webp"
}

function darkPlayerStatus(p) {
    return darkPlayer(p) ? p.readyRound ? "黒化中 · 第" + p.readyRound + "局に回復" : "黒化中 · あと" + Math.max(1, p.darkUntilTurn - p.turnSerial) + "手番で回復" : ""
}
const GAME_CONFIG = {
    rounds: 8,
    initialPoints: 20,
    maxStake: 3,
    drawLimit: 3,
    cutinMs: 1500,
    prepareMs: 700,
    revealMs: 1500,
    awardMs: 1300,
    spectatorBetMs: 1300,
    spectatorDrawMs: 1200,
    spectatorResultMs: 2000
};
// 選択可能な神獣とアイコンの対応。画像は assets/icons 内に配置する。
const CHARACTER_CONFIG = [{
    name: "天禄",
    icon: "tianlu",
    color: "#64b8c1"
}, {
    name: "吐宝鼠",
    icon: "tubaoshu",
    color: "#d88b94"
}, {
    name: "壮壮",
    icon: "zhuangzhuang",
    color: "#65a581"
}, {
    name: "辟邪",
    icon: "bixie",
    color: "#dc8067"
}, {
    name: "四不像",
    icon: "sibuxiang",
    color: "#bc8a51"
}, {
    name: "核桃",
    icon: "hetao",
    color: "#789bc9"
}, {
    name: "兔爷",
    icon: "tuye",
    color: "#a58bc3"
}, {
    name: "福仔",
    icon: "fuzai",
    color: "#df967c"
}, {
    name: "美美",
    icon: "meimei",
    color: "#dc9a4f"
}, {
    name: "荔枝",
    icon: "lizhi",
    color: "#e4a2b4"
}, {
    name: "金角 & 银角",
    icon: "kingin",
    color: "#d2ab60"
}, {
    name: "小山雀",
    icon: "xiaoshanque",
    color: "#72c7bb"
}, {
    name: "二两",
    icon: "erliang",
    color: "#d9b94b"
}, {
    name: "八斤",
    icon: "bajin",
    color: "#89bd86"
}, {
    name: "猫猫泪",
    icon: "maomaolei",
    color: "#6ea69e"
}, {
    name: "流星",
    icon: "liuxing",
    color: "#b9a365"
}, {
    name: "穷奇",
    icon: "qiongqi",
    color: "#b76149"
}, {
    name: "獬豸",
    icon: "xiezhi",
    color: "#76b5cb"
}, {
    name: "盘湖",
    icon: "panhu",
    color: "#77bca1"
}, {
    name: "巴赫",
    icon: "bahe",
    color: "#8581ad"
}, {
    name: "狻猊",
    icon: "suanni",
    color: "#ba90cb"
}, {
    name: "花椒",
    icon: "huajiao",
    color: "#d6bd78"
}, {
    name: "谛听",
    icon: "diting",
    color: "#8189a6"
}, {
    name: "七十七",
    icon: "qishiqi",
    color: "#88b4bf"
}, {
    name: "令狐紫",
    icon: "linghuzi",
    color: "#b890c7"
}, {
    name: "刍狗",
    icon: "chugou",
    color: "#c4a16d"
}, {
    name: "巴陵君",
    icon: "balingjun",
    color: "#8dbfbc"
}, {
    name: "永夜",
    icon: "yongye",
    color: "#c4a4ce"
}, {
    name: "桃桃",
    icon: "taotao",
    color: "#d7817b"
}, {
    name: "梼杌",
    icon: "taowu",
    color: "#b79a50"
}, {
    name: "骷髅猫",
    icon: "kuloumao",
    color: "#df9eae"
}, {
    name: "翔太",
    icon: "xiangtai",
    color: "#d89176"
}, {
    name: "大发",
    icon: "dafa",
    color: "#aaa5a2"
}, {
    name: "黄四",
    icon: "huangsi",
    color: "#cd9f67"
}, {
    name: "黄五",
    icon: "huangwu",
    color: "#dd9855"
}, {
    name: "穷大长",
    icon: "qiongdachang",
    color: "#c86462"
}, {
    name: "谢兰兰",
    icon: "xielanlan",
    color: "#86b8d3"
}, {
    name: "葡萄",
    icon: "putao",
    color: "#7e9d78"
}, {
    name: "夹竹桃",
    icon: "jiazhutao",
    color: "#c9bdb0"
}, {
    name: "帝江",
    icon: "dijiang",
    color: "#d17d69"
}, {
    name: "混沌",
    icon: "hundun",
    color: "#d99ebd"
}, {
    name: "战虎",
    icon: "zhanhu",
    color: "#b69a7c"
}];
const NAMES = CHARACTER_CONFIG.map(c => c.name);
const CHARACTERS = Object.fromEntries(CHARACTER_CONFIG.map(c => [c.name, c]));
// スキル定義。ゲームの結果を受け取るフックと、試合中の使用回数で構成する。
// c.change / changeFor はおやつの増減と演出記録を同時に行う。
// c.use は使用回数を消費し、c.event は点数を変更しない発動の演出を記録する。
const SKILLS = {
    "天禄": {
        name: "招財・食いしん坊",
        desc: "勝利時おやつ+4点。参加ラウンド終了時に1点食べる。",
        onSettlement(c) {
            if (c.won) c.change(4, "招財")
        },
        onRoundEnd(c) {
            c.change(-1, "食いしん坊")
        }
    },
    "吐宝鼠": {
        name: "摩尼宝珠",
        desc: "敗北時におやつ+1点。試合中3回まで。",
        charges: 3,
        onSettlement(c) {
            if (!c.won && c.p.uses > 0) {
                c.use();
                c.change(1, "摩尼宝珠")
            }
        }
    },
    "壮壮": {
        name: "騎士の一手",
        desc: "最初の交換後にもう一度、最大2枚交換できる。試合中2回まで。",
        charges: 2,
        extraLimit: 2,
        canExtraDraw(p) {
            return p.uses > 0 && p.drawCount > 0 && !p.didExtra
        },
        shouldCpuExtraDraw(p) {
            return evaluate(p.hand).score[0] <= 1
        },
        onExtraDraw(c) {
            c.use();
            c.event("騎士の一手", c.count + "枚をもう一度交換！")
        }
    },
    "辟邪": {
        name: "おやつの吞噬",
        desc: "勝利時、参加している他の神獣のうち最も点数が多い1体のおやつを最大2点減らす。",
        endPriority: 10,
        onRoundEnd(c) {
            if (!c.won) return;
            const target = c.active.filter(p => p !== c.p && p.points > 0).sort((a, b) => b.points - a.points || a.i - b.i)[0];
            if (target) c.changeFor(target, -2, "おやつの吞噬");
        }
    },
    "四不像": {
        name: "鹿人店のサービス",
        desc: "3・6ラウンド目の終了時、本人に+3点、他の最下位1体に+1点（同点は席順）。",
        onSettlement(c) {
            if (c.round % 3 === 0) {
                c.change(3, "鹿人店のサービス");
                const p = c.active.filter(p => p !== c.p).sort((a, b) => a.points - b.points || a.i - b.i)[0];
                if (p) c.changeFor(p, 1, "鹿人店のサービス")
            }
        }
    },
    "核桃": {
        name: "双尾の大逆転",
        desc: "ツーペアか2が役を構成する手札だけで上がれる。同じ役の相手には数字に関係なく優先勝利。勝利+10点、条件達成で敗北+2点。",
        evaluateHand(p) {
            return evaluateHetao(p.hand)
        },
        sameRolePriority: 1,
        cpuDiscard(p) {
            return heTaoDiscard(p.hand)
        },
        onSettlement(c) {
            if (c.won) c.change(10, "双尾の大逆転");
            else if (isHetaoEligible(c.p.hand)) c.change(2, "双尾のおやつ")
        }
    },
    "兔爷": {
        name: "気前のいい差し入れ",
        desc: "2連敗するとおやつ+3点。発動で連敗数をリセット。試合中2回まで。",
        charges: 2,
        endPriority: 20,
        onRoundEnd(c) {
            c.p.lossStreak = c.won ? 0 : c.p.lossStreak + 1;
            if (c.p.lossStreak >= 2 && c.p.uses > 0) {
                c.use();
                c.p.lossStreak = 0;
                c.change(3, "気前のいい差し入れ")
            }
        }
    },
    "福仔": {
        name: "豊穣の恵み",
        desc: "3・6ラウンド目の終了時、おやつ+2点。単独最下位なら+3点。",
        onSettlement(c) {
            if (c.round % 3 === 0) c.change(c.active.every(q => q === c.p || q.points > c.p.points) ? 3 : 2, "豊穣の恵み")
        }
    },
    "美美": {
        name: "幻術・先読み",
        desc: "最初の交換前に山札の次の3枚を自分だけ確認できる。試合中2回まで。",
        charges: 2,
        canPeek(p) {
            return p.uses > 0 && !p.didPeek
        },
        shouldCpuPeek(p) {
            return evaluate(p.hand).score[0] <= 1
        },
        onPeek(c) {
            c.use();
            c.event("幻術・先読み", "山札の次の3枚をこっそり確認！")
        }
    },
    "荔枝": {
        name: "厄払い",
        desc: "敗北時に参加料を全額回復。その後2ラウンドは髪が黒化し、厄払いが使えない。",
        onSettlement(c) {
            if (!c.won && c.round >= c.p.readyRound) {
                const cool = c.bonds && hasBond(c.p, "knight") ? 1 : 2;
                c.p.readyRound = c.round + cool + 1;
                c.change(c.stake, "厄払い");
                c.event("厄払い", "厄を吸収。次の" + cool + "ラウンドは黒化" + (cool === 1 ? "（壮壮の支援）" : ""))
            }
        }
    },
    "金角 & 银角": {
        name: "兄弟のおつかい",
        desc: "奇数局は金角が担当し、勝利時+3点。偶数局は银角が担当し、敗北時+2点。",
        onSettlement(c) {
            if (c.round % 2 === 1 && c.won) c.change(3, "金角のおつかい");
            if (c.round % 2 === 0 && !c.won) c.change(2, "银角の貯め込み")
        }
    },
    "小山雀": {
        name: "花咲く手札",
        desc: "最終手札に実物のハートが3枚なら+2点、4枚以上なら+3点。勝敗は問わない。",
        cpuDiscard(p) {
            return flowerDiscard(p.hand)
        },
        onSettlement(c) {
            const n = c.p.hand.filter(card => card.s === "♥").length;
            if (n >= 3) c.change(n >= 4 ? 3 : 2, "花咲く手札")
        }
    },
    "二两": {
        name: "飛脚の速達便",
        desc: "交換で役の種類が改善すると+1点、勝てばさらに+3点。",
        onSettlement(c) {
            if (evaluate(c.p.hand).score[0] > c.p.initialRole) c.change(c.won ? 4 : 1, "飛脚の速達便")
        }
    },
    "八斤": {
        name: "龍吼・大暴れ",
        desc: "交換後、自分以外の全員の手札5枚と山札を混ぜて配り直す。自分はそのまま。任意発動・試合中1回。",
        charges: 1,
        tactic: "shuffle"
    },
    "猫猫泪": {
        name: "永生・転生",
        desc: "ラウンド終了時のおやつが10点以下なら+8点（0点からも復帰）。試合中1回だけ。",
        charges: 1,
        endPriority: 30,
        onRoundEnd(c) {
            if (c.p.points <= 10 && c.p.uses > 0) {
                c.use();
                c.change(8, "永生・転生")
            }
        }
    },
    "流星": {
        name: "星のかけら",
        desc: "敗北ごとに星を1つ蓄える（最大3）。星が3つの状態で勝利すると星を消費し+8点。",
        onSettlement(c) {
            if (c.won && c.p.stars === 3) {
                c.p.stars = 0;
                c.change(8, "流星の輝き")
            } else if (!c.won && c.p.stars < 3) {
                c.p.stars++;
                c.event("星のかけら", "星を集めた（" + c.p.stars + "/3）")
            }
        }
    },
    "穷奇": {
        name: "混沌の切り札",
        desc: "試合中1回、交換時に山札に残っているジョーカーを引き寄せられる。ジョーカーなし設定では初勝利時+3点。",
        charges: 1,
        canAttract(p, pile) {
            return p.uses > 0 && !p.hand.some(isJoker) && pile.some(isJoker)
        },
        onAttract(c) {
            c.use();
            c.event("混沌の切り札", "ジョーカーを山札から引き寄せた！")
        },
        onSettlement(c) {
            if (!c.jokerEnabled && c.won && c.p.uses > 0) {
                c.use();
                c.change(3, "混沌の切り札")
            }
        }
    },
    "獬豸": {
        name: "公正な裁き",
        desc: "配牌時に自分より持ち点の多い相手がいた局で勝利すると+4点。試合中2回まで。",
        charges: 2,
        onSettlement(c) {
            if (c.won && c.p.uses > 0 && c.p.wasBehind) {
                c.use();
                c.change(4, "公正な裁き")
            }
        }
    },
    "盘湖": {
        name: "五色の神光",
        desc: "最終手札に4種類のマークすべてがあれば+2点。勝敗不問、試合中3回まで。ジョーカーは数えない。",
        charges: 3,
        cpuDiscard(p) {
            return p.uses > 0 ? panhuDiscard(p.hand) : cpuDiscard(p.hand, 3)
        },
        onSettlement(c) {
            if (c.p.uses > 0 && new Set(c.p.hand.filter(card => !isJoker(card)).map(card => card.s)).size === 4) {
                c.use();
                c.change(2, "五色の神光")
            }
        }
    },
    "巴赫": {
        name: "黒龍の逆鱗",
        desc: "交換後、今局の同じ役の数字の強さを反転（2が強くAが弱い）。ストレートは低い終点優先。任意発動・試合中2回。",
        charges: 2,
        tactic: "rank"
    },
    "狻猊": {
        name: "香煙の静坐",
        desc: "交換は毎局最大1枚に制限される。勝利時+5点。交換せず敗北しても+2点。回数制限なし。",
        drawLimit: 1,
        cpuDiscard(p) {
            return cpuDiscard(p.hand, 1)
        },
        onSettlement(c) {
            if (c.won) c.change(5, "香煙の静坐");
            else if (!c.p.drawCount) c.change(2, "静坐の恵み")
        }
    },
    "花椒": {
        name: "旅の物々交換",
        desc: "交換後、選んだ手札1枚を指定した相手のランダムな手札1枚と交換。相手の手札は見ない。任意発動・試合中2回。",
        charges: 2,
        tactic: "trade"
    },
    "谛听": {
        name: "真偽の看破",
        desc: "賭け点決定前に未確認の相手1体の配牌を自分だけ確認。試合中2回、同じ相手には再使用不可。",
        charges: 2,
        canRead: true
    },
    "七十七": {
        name: "七のめぐり",
        desc: "実物の7が最終手札に1枚なら+1点、2枚なら+3点、3枚以上なら+6点。勝敗不問。",
        cpuDiscard(p) {
            return sevenDiscard(p.hand)
        },
        onSettlement(c) {
            const n = c.p.hand.filter(card => card.r === 7).length;
            if (n) c.change(n >= 3 ? 6 : n === 2 ? 3 : 1, "七のめぐり")
        }
    },
    "令狐紫": {
        name: "幻狐の逆転",
        desc: "交換後、今局の役の強さを反転。ハイカードは最弱のまま。ワンペアが最強になる。任意発動・試合中1回。",
        charges: 1,
        tactic: "role"
    },
    "刍狗": {
        name: "怒りの火花",
        desc: "勝者と同じ種類の役で惜敗したら勝者1体から最大2点を受け取る。試合中3回。",
        charges: 3,
        endPriority: 12,
        onRoundEnd(c) {
            if (c.won || c.p.uses <= 0 || evaluate(c.p.hand).score[0] !== c.winningCategory) return;
            const target = (c.winners || []).filter(q => q.points > 0).sort((a, b) => b.points - a.points || a.i - b.i)[0];
            if (target) {
                const amount = Math.min(target.points, 2);
                c.use();
                c.changeFor(target, -amount, "怒りの火花");
                c.change(amount, "怒りの火花")
            }
        }
    },
    "巴陵君": {
        name: "大蛇の連なり",
        desc: "実物札で異なる数字が3つ以上連続すると+2点。Aは1または14。勝敗不問、試合中3回。",
        charges: 3,
        cpuDiscard(p) {
            return p.uses > 0 ? snakeDiscard(p.hand) : cpuDiscard(p.hand, 3)
        },
        onSettlement(c) {
            if (c.p.uses > 0 && hasConsecutiveRanks(c.p.hand, 3)) {
                c.use();
                c.change(2, "大蛇の連なり")
            }
        }
    },
    "永夜": {
        name: "彩花のめぐり",
        desc: "実物の赤札（♥♦）と黒札（♠♣）がそれぞれ2枚以上なら+2点。勝敗不問、試合中3回。",
        charges: 3,
        onSettlement(c) {
            const red = c.p.hand.filter(card => card.s === "♥" || card.s === "♦").length,
                black = c.p.hand.filter(card => card.s === "♠" || card.s === "♣").length;
            if (c.p.uses > 0 && red >= 2 && black >= 2) {
                c.use();
                c.change(2, "彩花のめぐり")
            }
        }
    },
    "桃桃": {
        name: "大食い勝負",
        desc: "参加料2点以上のラウンドで勝利すると参加料+1点（最大4点）を追加。試合中2回。",
        charges: 2,
        onSettlement(c) {
            if (c.won && c.stake >= 2 && c.p.uses > 0) {
                c.use();
                c.change(Math.min(4, c.stake + 1), "大食い勝負")
            }
        }
    },
    "梼杌": {
        name: "猛獣の連撃",
        desc: "勝つたびに連勝数を増やす。2連勝+2点、3連勝以上+4点。敗北で連勝数リセット。回数制限なし。",
        onSettlement(c) {
            c.p.winStreak = c.won ? c.p.winStreak + 1 : 0;
            if (c.p.winStreak >= 2) c.change(Math.min(4, (c.p.winStreak - 1) * 2), "猛獣の連撃 · " + c.p.winStreak + "連勝")
        }
    },
    "骷髅猫": {
        name: "骨のおまもり",
        desc: "配牌時に持ち点が参加者中の最下位（全員同点を除く）だった局の終了時に+2点。勝敗不問、試合中3回。",
        charges: 3,
        onSettlement(c) {
            if (c.p.wasLast && c.p.uses > 0) {
                c.use();
                c.change(2, "骨のおまもり")
            }
        }
    },
    "翔太": {
        name: "おそろいのしるし",
        desc: "最終手札に同じ数字の♥と♦がそろうと+3点。勝敗不問、試合中3回。",
        charges: 3,
        onSettlement(c) {
            if (c.p.uses > 0 && hasRedPair(c.p.hand)) {
                c.use();
                c.change(3, "おそろいのしるし")
            }
        }
    },
    "大发": {
        name: "厳格な進行",
        desc: "ちょうど2枚交換して勝利すると+4点。",
        onSettlement(c) {
            if (c.won && c.p.drawCount === 2) c.change(4, "厳格な進行")
        }
    },
    "黄四": {
        name: "人心の掌握",
        desc: "交換後、手札1枚を指定相手のランダム札と交換。試合中1回。発動した局で勝てばさらに+1点。",
        charges: 1,
        tactic: "trade",
        onSettlement(c) {
            if (c.won && c.p.tacticUsed) c.change(1, "人心の掌握")
        }
    },
    "黄五": {
        name: "修練の成果",
        desc: "配牌より役の種類が強くなれば勝敗不問で+2点。試合中3回。",
        charges: 3,
        onSettlement(c) {
            if (c.p.uses > 0 && evaluate(c.p.hand).score[0] > c.p.initialRole) {
                c.use();
                c.change(2, "修練の成果")
            }
        }
    },
    "穷大长": {
        name: "隊長の大暴れ",
        desc: "交換後、自分以外の手札と山札を混ぜ直す。試合中1回。発動した局で負けると−1点。",
        charges: 1,
        tactic: "shuffle",
        onSettlement(c) {
            if (!c.won && c.p.tacticUsed) c.change(-1, "暴走の代償")
        }
    },
    "谢兰兰": {
        name: "小さな歌声",
        desc: "参加料1〜2点で敗北した時に1点を返却。試合中3回。",
        charges: 3,
        onSettlement(c) {
            if (!c.won && c.stake >= 1 && c.stake <= 2 && c.p.uses > 0) {
                c.use();
                c.change(1, "小さな歌声")
            }
        }
    },
    "葡萄": {
        name: "噂の収集",
        desc: "賭け点を決める前、未確認の相手の手札を見る。試合中3回。同一相手は1回。",
        charges: 3,
        canRead: true
    },
    "夹竹桃": {
        name: "諦めない心",
        desc: "3連敗で+6点。試合中1回。",
        charges: 1,
        onSettlement(c) {
            c.p.lossStreak = c.won ? 0 : c.p.lossStreak + 1;
            if (c.p.lossStreak >= 3 && c.p.uses > 0) {
                c.use();
                c.change(6, "諦めない心")
            }
        }
    },
    "帝江": {
        name: "心眼の光",
        desc: "最初の交換前に山札の次の3枚を確認。試合中3回。",
        charges: 3,
        canPeek(p) {
            return p.uses > 0 && !p.didPeek
        },
        shouldCpuPeek(p) {
            return evaluate(p.hand).score[0] <= 1
        },
        onPeek(c) {
            c.use();
            c.event("心眼の光", "山札の次の3枚を感じ取った！")
        }
    },
    "混沌": {
        name: "静かな心",
        desc: "交換せず勝利すれば+4点、交換せず敗北すれば+1点。",
        onSettlement(c) {
            if (!c.p.drawCount) c.change(c.won ? 4 : 1, "静かな心")
        }
    },
    "战虎": {
        name: "闘志の賭け",
        desc: "参加料3点以上で勝利すれば+5点（試合中2回）。参加料3点以上で敗北すると−1点。",
        charges: 2,
        onSettlement(c) {
            if (c.stake >= 3) {
                if (c.won && c.p.uses > 0) {
                    c.use();
                    c.change(5, "闘志の賭け")
                } else if (!c.won) c.change(-1, "闘志の代償")
            }
        }
    }
};
// v2.4: 大技の残量が尽きた後は指定局数だけ休み、1回復する。貯め込み不可。
// 強力な逆転技は長め、通常の交換は短めに設定。
const POKER_RECHARGE = {
    "壮壮": 1,
    "八斤": 3,
    "穷奇": 3,
    "黄四": 2,
    "巴赫": 2,
    "花椒": 1,
    "美美": 1,
    "帝江": 1,
    "令狐紫": 3,
    "穷大长": 3
};
for (const [name, rest] of Object.entries(POKER_RECHARGE)) {
    const sk = SKILLS[name];
    sk.recharge = rest;
    sk.desc = sk.desc.replace(/試合中([0-9]+)回(?:まで)?/g, (_, n) => "初期" + n + "回");
    sk.desc += " 残り0回になった後、" + rest + "局休むと1回復（繰り返し可）。";
}
// 小さな効果は各局の条件達成で繰り返し発生。強さを半分に落として持続力を持たせる。
Object.assign(SKILLS["盘湖"], {
    charges: undefined,
    desc: "最終手札に4種類の実物マークがあれば+2点。勝敗不問・各局1回。ジョーカーは数えない。",
    cpuDiscard(p) {
        return panhuDiscard(p.hand)
    },
    onSettlement(c) {
        if (new Set(c.p.hand.filter(card => !isJoker(card)).map(card => card.s)).size === 4) c.change(2, "五色の神光")
    }
});
Object.assign(SKILLS["永夜"], {
    charges: undefined,
    desc: "実物赤札（♥♦）と黒札（♠♣）が各2枚以上なら+1点。勝敗不問・各局1回。",
    onSettlement(c) {
        const red = c.p.hand.filter(card => card.s === "♥" || card.s === "♦").length,
            black = c.p.hand.filter(card => card.s === "♠" || card.s === "♣").length;
        if (red >= 2 && black >= 2) c.change(1, "彩花のめぐり")
    }
});
Object.assign(SKILLS["黄五"], {
    charges: undefined,
    desc: "配牌より役の種類を1段強くすると+1点、2段以上なら+2点。勝敗不問・各局1回。",
    onSettlement(c) {
        const d = evaluate(c.p.hand).score[0] - c.p.initialRole;
        if (d > 0) c.change(Math.min(2, d), "修練の成果")
    }
});
Object.assign(SKILLS["巴陵君"], {
    charges: undefined,
    desc: "実物札で異なる数字が3・4・5種連続すると+1・+2・+3点。Aは1または14。勝敗不問・各局1回。",
    cpuDiscard(p) {
        return snakeDiscard(p.hand)
    },
    onSettlement(c) {
        if (hasConsecutiveRanks(c.p.hand, 3)) c.change(longestRankRun(c.p.hand).length - 2, "大蛇の連なり")
    }
});
// 花椒は相手とのランダム交換から、交換済み札を選んで取り戻す技へ。
Object.assign(SKILLS["花椒"], {
    name: "旅の拾い物",
    tactic: "recycle",
    desc: "通常交換後、交換で捨てられた直近3枚の実物札（自分・相手、持ち主は非公開）から1枚選び、手札1枚と交換。初期2回。使い切ると1局休息し1回復。"
});
// v2.17: 得点固定型の一部を追加交換・事前宣言へ変更。
const PK_RED_PAIR = h => h.filter(c => ["♥", "♦"].includes(c.s) && h.some(d => d.r === c.r && d.s === (c.s === "♥" ? "♦" : "♥")));
for (const [n, d] of Object.entries({
        "吐宝鼠": {
            charges: undefined,
            extraLimit: 1,
            desc: "敗北で宝珠1（最大2）。次の通常交換後、宝珠2個で追加1枚交換。各局1回。",
            canExtraDraw(p) {
                return (p.gems || 0) >= 2 && !p.didExtra
            },
            shouldCpuExtraDraw(p) {
                return evaluate(p.hand).score[0] <= 2
            },
            onExtraDraw(c) {
                c.p.gems -= 2;
                c.event("摩尼宝珠", "宝珠2個で1枚追加交換！")
            },
            onSettlement(c) {
                if (!c.won) {
                    c.p.gems = Math.min(2, (c.p.gems || 0) + 1);
                    c.event("摩尼宝珠", "宝珠 " + c.p.gems + "/2")
                }
            }
        },
        "美美": {
            charges: 1,
            recharge: 2,
            desc: "通常交換前、山札上3枚を確認して順番を並べ替えられる。初期1回、2局休息で1回復。"
        },
        "八斤": {
            desc: "交換後、他の参加者が1枚ずつ残し、残りの4枚と山札を混ぜて再配牌（CPUは役を保ちやすい札を残す）。初期1回、3局休息で回復。"
        },
        "流星": {
            desc: "敗北で星1（最大3）。勝利時に星2なら+4、星3なら+8点を自動精算。",
            onSettlement(c) {
                if (c.won && c.p.stars >= 2) {
                    const n = c.p.stars;
                    c.p.stars = 0;
                    c.change(n === 3 ? 8 : 4, "流星の輝き")
                } else if (!c.won && c.p.stars < 3) {
                    c.p.stars++;
                    c.event("星のかけら", "星を集めた（" + c.p.stars + "/3）")
                }
            }
        },
        "穷奇": {
            desc: "ジョーカーありでは交換時に山札のジョーカーを引き寄せ公開。なしでは通常交換の最後の1枚を山札上2枚から選ぶ。初期1回、3局休息で回復。",
            onSettlement: undefined
        },
        "獬豸": {
            desc: "配牌時に上位がいれば勝利+3、その最高点との差が10点以上なら+5。試合2回。",
            onSettlement(c) {
                if (c.won && c.p.uses > 0 && c.p.wasBehind) {
                    c.use();
                    c.change(c.p.startGap >= 10 ? 5 : 3, "公正な裁き")
                }
            }
        },
        "巴赫": {
            desc: "通常交換前に同役比較の数字反転を全員に宣言。初期2回、2局休息で回復。",
            pre: true
        },
        "谛听": {
            charges: 3,
            desc: "賭け決定前に指定相手の役の種類のみ確認。同じ相手は2局以上空ける。試合3回。"
        },
        "令狐紫": {
            desc: "通常交換前に役順反転を宣言。ハイカードは最弱、ワンペア最強。初期1回、3局休息で回復。",
            pre: true
        },
        "刍狗": {
            desc: "敗北時、勝者と同役なら最大2点、通常役1段差なら最大1点を勝者から受け取る。試合3回。",
            onRoundEnd(c) {
                const diff = Math.abs(evaluate(c.p.hand).score[0] - c.winningCategory);
                if (c.won || !c.p.uses || diff > 1) return;
                const q = c.winners.filter(q => q.points > 0).sort((a, b) => b.points - a.points || a.i - b.i)[0];
                if (q) {
                    const a = Math.min(q.points, 2 - diff);
                    c.use();
                    c.changeFor(q, -a, "怒りの火花");
                    c.change(a, "怒りの火花")
                }
            }
        },
        "永夜": {
            desc: "通常交換前に実物赤黒各2枚以上なら、交換の最後の1枚を山札上2枚から選択。各局1回。",
            onSettlement: undefined
        },
        "翔太": {
            desc: "実物の同数字♥♦がある時、ペア以外を1枚追加交換。試合3回。",
            onSettlement: undefined,
            extraLimit: 1,
            canExtraDraw(p) {
                return p.uses > 0 && !p.didExtra && PK_RED_PAIR(p.hand).length > 0 && PK_RED_PAIR(p.hand).length < 5
            },
            shouldCpuExtraDraw(p) {
                return evaluate(p.hand).score[0] <= 2
            },
            onExtraDraw(c) {
                c.use();
                c.event("おそろいのしるし", "ペア以外の1枚を追加交換！")
            }
        },
        "大发": {
            desc: "通常交換前に2枚交換を宣言し、実際に2枚交換して勝利なら+5。各局1回。",
            onSettlement(c) {
                if (c.won && c.p.declaredTwo && c.p.drawCount === 2) c.change(5, "厳格な進行")
            }
        },
        "穷大长": {
            desc: "交換後、自分を含む全参加者の札と山札を混ぜて再配牌。初期1回、3局休息で回復。",
            onSettlement: undefined
        },
        "葡萄": {
            desc: "賭け前に指定相手の配牌からランダム3枚を確認。同一相手1回、試合3回。"
        },
        "夹竹桃": {
            desc: "2連敗後に追加1枚交換可。未使用で3連敗なら+5。共通試合1回。",
            extraLimit: 1,
            canExtraDraw(p) {
                return p.uses > 0 && p.lossStreak >= 2 && !p.didExtra
            },
            shouldCpuExtraDraw(p) {
                return evaluate(p.hand).score[0] <= 2
            },
            onExtraDraw(c) {
                c.use();
                c.event("諦めない心", "1枚追加交換！")
            },
            onSettlement(c) {
                c.p.lossStreak = c.won ? 0 : c.p.lossStreak + 1;
                if (c.p.lossStreak >= 3 && c.p.uses > 0) {
                    c.use();
                    c.change(5, "諦めない心")
                }
            }
        },
        "战虎": {
            desc: "参加料3点以上の賭け確定時に任意宣言。勝利+5、敗北−1。試合2回。",
            onSettlement(c) {
                if (c.p.riskDeclared) c.change(c.won ? 5 : -1, "闘志の賭け")
            }
        }
    })) Object.assign(SKILLS[n], d);

function pokerSkillScope(sk) {
    return sk.recharge ? "recharge" : sk.charges ? "match" : "repeat"
}

function pokerSkillLimit(sk) {
    return sk.recharge ? "初期" + sk.charges + "回・" + sk.recharge + "局休みで回復" : sk.charges ? "試合中" + sk.charges + "回" : "条件ごと"
}

function pokerSkillRemaining(p, round) {
    const sk = SKILLS[p.name];
    if (!sk.charges) return "条件ごと";
    return p.uses > 0 ? "残り" + p.uses + "回" : sk.recharge && p.pokerRecoverRound ? "第" + p.pokerRecoverRound + "局に回復" : "使用済"
}

function pokerSpend(p, round) {
    p.uses = Math.max(0, p.uses - 1);
    const sk = SKILLS[p.name];
    if (p.uses === 0 && sk.recharge) p.pokerRecoverRound = round + sk.recharge + 1
}

function pokerRecharge(p, round) {
    if (SKILLS[p.name].recharge && p.uses === 0 && p.pokerRecoverRound && round >= p.pokerRecoverRound) {
        p.uses = 1;
        p.pokerRecoverRound = null;
        return true
    }
    return false
}
// 共通連携データ：同じ卓に両方がいるときだけ有効。固有スキルとは独立した試合単位の残量。
const BOND_PAIRS = [{
    id: "brothers",
    names: ["天禄", "辟邪"],
    title: "貔貅の絆"
}, {
    id: "knight",
    names: ["壮壮", "荔枝"],
    title: "騎士と花の約束"
}, {
    id: "dragons",
    names: ["二两", "八斤"],
    title: "龍猫兄弟の連携"
}, {
    id: "reunion",
    names: ["猫猫泪", "盘湖"],
    title: "再会の誓い"
}, {
    id: "friends",
    names: ["核桃", "美美"],
    title: "双尾と幻狐"
}, {
    id: "judge",
    names: ["谛听", "刍狗"],
    title: "地府の相棒"
}, {
    id: "harvest",
    names: ["福仔", "翔太"],
    title: "福を呼ぶ便り"
}, {
    id: "hospitality",
    names: ["四不像", "兔爷"],
    title: "鹿人店のおもてなし"
}, {
    id: "family",
    names: ["福仔", "核桃"],
    title: "小さな友の絆"
}, {
    id: "justice",
    names: ["獬豸", "穷奇"],
    title: "正邪のせめぎ合い"
}, {
    id: "underworld",
    names: ["谛听", "骷髅猫"],
    title: "冥界のお守り"
}];
const BOND_RULES = {
    poker: {
        brothers: "どちらかが勝利した局で双方+1点。試合中2回。",
        knight: "壮壮の再交換が試合中1回増え、荔枝の黒化が1局短縮。",
        dragons: "双方が交換し、どちらかが配牌より役を強くした局で双方+1点。試合中2回。",
        reunion: "双方敗北し、どちらかが2連敗以上または持ち点12点以下なら双方+2点。試合中1回。",
        friends: "核桃が上がれる条件を満たし、美美がワンペア以上なら双方+1点。試合中2回。",
        judge: "どちらかが勝者と同じ種類の役で惜敗すると双方+1点。試合中2回。"
    },
    df: {
        brothers: "それぞれ試合中1回、J以上の実物単体（J/Q/K/A/2）を出した後、手札が2枚以上なら弱い実物札を1枚追加で捨てる。",
        knight: "壮壮の4切りが第1局に1回増え、荔枝の黒化が1自手番短縮。",
        dragons: "それぞれ試合中1回、渡す札1枚または強制パス・数字指定を無効化。",
        reunion: "双方とも大富豪になれず、どちらかが下位2人なら双方+1点。試合中1回。",
        friends: "第1局に核桃の固有能力1回・美美の固有能力1回を追加。",
        judge: "同じ局に双方が固有スキルを使用すると双方+1点。試合中1回。"
    },
    seven: {
        brothers: "それぞれ試合中1回、AかKを置いた時に消費済みパスを1回回復。",
        knight: "壮壮の無料パスが第1局に1回増え、荔枝の黒化が1自手番短縮。",
        dragons: "それぞれ試合中1回、パス上限を超えても無料パス。",
        reunion: "双方1位でなく、どちらかが下位2人なら双方+1点。試合中1回。",
        friends: "それぞれ試合中1回、残り4枚以下で合法札を置いた後、別の実物の合法札1枚を追加配置。",
        judge: "同じ局に双方が固有スキルを使用すると双方+1点。試合中1回。"
    },
    bridge: {
        brothers: "それぞれ試合中1回、引いた後に実物札1枚を山札の1枚と交換。",
        knight: "壮壮の補給が1回増え、荔枝の黒化が1自手番短縮。",
        dragons: "それぞれ試合中1回、妨害を無効化するか、付け札後に手札2枚以上なら弱い実物札を1枚追加で捨てる（回数共通）。",
        reunion: "それぞれ試合中1回、3自手番目以降で手札5枚以上なら2枚交換。",
        friends: "それぞれ試合中1回、山札の上2枚から選んで1枚引く。",
        judge: "谛听の看破と刍狗の数字指定が各1回増える。"
    },
    snack: {
        brothers: "どちらかが勝った局で双方+1点。試合中2回。",
        knight: "壮壮の衝突救済が1回増え、荔枝の黒化が1局短縮。",
        dragons: "それぞれ試合中1回、距離2以上の札を出すと判定距離を1縮める。",
        reunion: "双方敗北し、どちらかが2連敗以上なら双方+2点。試合中1回。",
        friends: "双方が取り合いせず、実物札と目標の距離が各2以内なら双方+1点。試合中2回。",
        judge: "どちらかが取り合いになった局で双方+1点。試合中2回。"
    }
};
// 連携ごとに使用回数を独立して管理する。旧UI向けの第一連携参照も維持。
Object.assign(BOND_RULES.poker, {
    harvest: "双方の最終手札に実物の赤札が2枚以上なら双方+1点。試合中1回。",
    hospitality: "双方が敗北した局で双方+1点。試合中1回。",
    family: "福仔がワンペア以上、核桃が上がり条件を満たすと双方+1点。試合中1回。",
    justice: "片方がツーペア以上で勝利すると双方+1点。試合中1回。",
    underworld: "双方が敗北し、どちらかの持ち点が12点以下なら双方+2点。試合中1回。"
});
Object.assign(BOND_RULES.df, {
    harvest: "双方が実物の♦を出した局で双方+1点。試合中1回。",
    hospitality: "双方が1回以上パスし、両者が最下位を免れると双方+1点。試合中1回。",
    family: "どちらかが大富豪になれば双方+1点。試合中1回。",
    justice: "それぞれ試合中1回、強制パス・渡し札1枚・数字指定を防ぐ。",
    underworld: "双方が固有スキルを発動した局で双方+1点。試合中1回。"
});
Object.assign(BOND_RULES.seven, {
    harvest: "双方が実物の♦を配置した局で双方+1点。試合中1回。",
    hospitality: "双方が1回以上通常パスし、両者が脱落せず終了すると双方+1点。試合中1回。",
    family: "どちらかが1位なら双方+1点。試合中1回。",
    justice: "それぞれ試合中1回、パス上限超過を防ぐ。",
    underworld: "双方が固有スキルを発動した局で双方+1点。試合中1回。"
});
Object.assign(BOND_RULES.bridge, {
    harvest: "それぞれ試合中1回、3枚以上の通常連番を公開後、手札2枚以上なら弱い実物札を1枚捨てる。",
    hospitality: "それぞれ試合中1回、7を単独公開後、手札2枚以上なら弱い実物札を1枚捨てる。",
    family: "それぞれ試合中1回、3枚以上の同数字組を公開後、手札2枚以上なら弱い実物札を1枚捨てる。",
    justice: "それぞれ試合中1回、次に受ける妨害を防ぐ。",
    underworld: "それぞれ試合中1回、妨害を防ぐか、3自手番目以降のドロー後に実物札1枚を捨て札の最上段と交換（手札2枚以上・回数共通）。"
});
Object.assign(BOND_RULES.snack, {
    harvest: "双方が赤札を出し、どちらかが勝利すると双方+1点。試合中1回。",
    hospitality: "双方が敗北し、取り合いにならなければ双方+1点。試合中1回。",
    family: "双方が偶数を出し、取り合いにならなければ双方+1点。試合中1回。",
    justice: "双方の実物札が目標との差1以内で取り合いなしなら双方+2点。試合中1回。",
    underworld: "双方敗北し、いずれかが取り合いなら双方+1点。試合中1回。"
});
// v2.3.0: 新規連携。共有型はペアで1回、個別型は双方それぞれ1回、試合全体で管理。
const EXTRA_BOND_PAIRS = [{
    id: "cheer",
    names: ["小山雀", "刍狗"],
    title: "子供たちの声援"
}, {
    id: "snakeBloom",
    names: ["巴陵君", "永夜"],
    title: "大蛇と彩花"
}, {
    id: "snakeDragon",
    names: ["巴陵君", "巴赫"],
    title: "蛇龍の静寂"
}, {
    id: "yellowBro",
    names: ["黄四", "黄五"],
    title: "黄家の兄弟"
}, {
    id: "chaos48",
    names: ["穷大长", "穷奇"],
    title: "穷奇48の突撃"
}, {
    id: "justice48",
    names: ["谢兰兰", "獬豸"],
    title: "小さな正義"
}, {
    id: "watchBird",
    names: ["大发", "小山雀"],
    title: "山神の見守り"
}, {
    id: "uncle",
    names: ["夹竹桃", "核桃"],
    title: "孟極の家族"
}, {
    id: "primal",
    names: ["帝江", "混沌"],
    title: "天地の調和"
}, {
    id: "tigerRabbit",
    names: ["战虎", "兔爷"],
    title: "猛虎と兎の絆"
}, {
    id: "fruit",
    names: ["葡萄", "荔枝"],
    title: "果実の友情"
}, {
    id: "gem",
    names: ["天禄", "吐宝鼠"],
    title: "招財宝珠"
}];
BOND_PAIRS.push(...EXTRA_BOND_PAIRS);
const EXTRA_BOND_IDS = new Set(EXTRA_BOND_PAIRS.map(p => p.id));
const EXTRA_BOND_DESCS = {
    poker: {
        cheer: "双方が交換し、どちらかが勝利した局で双方+1点。",
        snakeBloom: "双方の最終手札に赤札・黒札があり、どちらかがストレート以上なら双方+1点。",
        snakeDragon: "双方の最終手札がそれぞれ同色の実物札4枚以上なら双方+2点。",
        yellowBro: "双方がワンペア以上で、どちらかが配牌より強い種類の役を作ると双方+1点。",
        chaos48: "どちらかがスリーカード以上で勝利すると双方+2点。",
        justice48: "双方が敗北し、どちらかが勝者と同じ種類の役なら双方+1点。",
        watchBird: "どちらかの最終手札に4種類の実物マークがあり、もう片方がワンペア以上なら双方+2点。",
        uncle: "双方が2枚以上交換し、どちらかがワンペア以上なら双方+1点。",
        primal: "双方がハイカードで敗北した局に双方+2点。",
        tigerRabbit: "片方が勝利し、もう片方がワンペア以上で敗北なら双方+1点。",
        fruit: "双方の最終手札に実物♥が1枚以上あり、どちらかが敗北したら双方+1点。",
        gem: "双方の最終手札に実物♦があり、どちらかが♦3枚以上なら双方+3点。"
    },
    df: {
        cheer: "パス2回以上の後に出札し、手札2枚以上なら弱い実物札を1枚追加で捨てる。",
        snakeBloom: "♥と♦を両方出した局で実物単体を出すと、場を流す。連続数字縛り・場流し処理中は除く。",
        snakeDragon: "強制パス・数字指定・渡し札1枚のいずれかを1回防ぐ。",
        yellowBro: "実物2枚組の出札後、手札2枚以上なら弱い実物札を1枚追加で捨てる。",
        chaos48: "3枚以上の組を出し手札が残り、場が流れない時、次の1体を飛ばす。",
        justice48: "強制パスを1回防ぐ。",
        watchBird: "2回目以降の出札で次の相手が残り5枚以下なら、その手札を自分だけ確認（未確認の相手）。",
        uncle: "片方が1位、もう片方が最下位でない局で双方+1点。",
        primal: "3種類以上の実物マークを出し、3体以上が残っている時に進行方向を反転。",
        tigerRabbit: "パス経験があり残り4枚以下でJ・Q・Kの実物単体を出すと場を流す。連続数字縛り中は除く。",
        fruit: "7渡し等で受け取る札を1枚防ぐ。",
        gem: "双方が実物♦を出し、どちらかが上位2人なら双方+2点。"
    },
    seven: {
        cheer: "パスを2回以上消費した後の実物札配置で、パスを1回回復。",
        snakeBloom: "実物♥・♦を配置した後、同じ列の隣接する合法実物札を1枚追加配置。",
        snakeDragon: "実物♠・♣を配置した時、消費したパスを1回回復。",
        yellowBro: "実物札の配置後、別マークの同数字の合法札を1枚追加配置。",
        chaos48: "AまたはKを配置し、3体以上が残っていれば次の手番を飛ばす。",
        justice48: "パス上限超過を1回防ぐ。",
        watchBird: "2枚目以降の配置で次の相手が残り5枚以下なら、未確認の相手の手札を自分だけ確認。",
        uncle: "片方が1位、もう片方が脱落せず最下位でない局で双方+1点。",
        primal: "3種類以上の実物マークを置き、3体以上が残っている時に進行方向を反転。",
        tigerRabbit: "AまたはKの配置後、合法実物札を1枚追加配置。",
        fruit: "赤・黒両方の実物札を置いた局でパスを1回回復。",
        gem: "双方が実物♦を配置し、どちらかが上位2人なら双方+2点。"
    },
    bridge: {
        cheer: "3自手番目以降、通常ドロー後に手札6枚以上なら最も組にしづらい実物札1枚を山札と交換。",
        snakeBloom: "♥または♦の3枚以上の連番組を公開後、弱い実物札を1枚追加で捨てる（最後の1枚は保護）。",
        snakeDragon: "次の妨害を1回防ぐ。",
        yellowBro: "3枚以上の同数字組の公開後、弱い実物札を1枚追加で捨てる（最後の1枚は保護）。",
        chaos48: "3枚以上の組を公開した時、3人以上の卓なら進行方向を逆転する。",
        justice48: "数字・マーク指定を1回防ぐ（スキル封印は対象外）。",
        watchBird: "2自手番目以降の通常ドロー後、次の相手が残り5枚以下なら手札を自分だけ確認。",
        uncle: "他者の組に付け札した後、弱い実物札を1枚追加で捨てる（最後の1枚は保護）。",
        primal: "2自手番目以降の通常ドローで山札が2枚以上あれば、上2枚のうち組にしやすい1枚を自動で引く。",
        tigerRabbit: "7を単独公開後、弱い実物札を1枚追加で捨てる（最後の1枚は保護）。",
        fruit: "スキル封印を防ぐか、組の公開前に実物の赤札を1枚付け札できる（回数共通）。",
        gem: "実物♦を含む組を公開後、弱い実物札を1枚追加で捨てる（最後の1枚は保護）。"
    },
    snack: {
        cheer: "双方が目標との差3以内で、取り合いなしなら双方+1点。",
        snakeBloom: "双方が赤札を出し、片方が目標との差1以内なら双方+2点。",
        snakeDragon: "双方が黒札を出し、取り合いなしなら双方+1点。",
        yellowBro: "双方が目標に対して同距離・別数字で、取り合いなしなら双方+2点。",
        chaos48: "片方だけが取り合いになったら双方+1点。",
        justice48: "双方が目標との差2以内で、片方が敗北したら双方+1点（取り合いなし）。",
        watchBird: "双方が目標と同じマークで、取り合いなしなら双方+2点。",
        uncle: "双方が敗北し、片方が取り合いなしで目標との差2以内なら双方+1点。",
        primal: "双方が目標より反対側の数字を出し、取り合いなしなら双方+1点。",
        tigerRabbit: "片方が勝利し、もう片方が目標より2以上離れたら双方+1点。",
        fruit: "双方が赤札を出し、片方が勝利したら双方+1点。",
        gem: "取り合いなしで双方が実物♦を出すと双方+2点。片方が♦、もう片方が目標との差1以内なら双方+1点。"
    },
    sweets: {
        cheer: "追加ドローを2枚以上受ける時、1枚軽減。",
        snakeBloom: "苺・葡萄の数字札を両方出した後、1〜6の数字札を出すと追加手番（他の追加手番効果とは重複しない）。",
        snakeDragon: "お休みによるスキップを1回防ぐ。",
        yellowBro: "3種類以上の数字を出した後、手札3枚以上なら数字札1枚を山札の底に戻す。",
        chaos48: "3自手番連続の数字札出しで次の相手に1枚引かせる（手番はそのまま）。",
        justice48: "追加ドローを最大2枚軽減。",
        watchBird: "次の相手が残り3枚以下になった自手番開始時、その手札を自分だけ確認。",
        uncle: "局終了時、双方の残り札が2枚以下なら双方+1点。",
        primal: "3色以上の数字札を出した後、1〜6または8の数字札で進行方向を反転（3人以上）。",
        tigerRabbit: "数字8を出して、次の相手が2枚以下なら相手が1枚引く（手番はそのまま）。",
        fruit: "おすそ分けによるドローを1枚軽減。",
        gem: "双方が柚子の数字札を出し、どちらかが上がった局で双方+2点。"
    }
};

function extraBondMode(game, id) {
    return ["poker", "snack"].includes(game) || ["df", "seven", "sweets"].includes(game) && ["uncle", "gem"].includes(id) ? "shared" : "individual"
}
for (const [game, descs] of Object.entries(EXTRA_BOND_DESCS)) {
    BOND_RULES[game] ??= {};
    for (const [id, desc] of Object.entries(descs)) BOND_RULES[game][id] = desc + (extraBondMode(game, id) === "shared" ? " 試合中1回。" : " それぞれ試合中1回。");
}

function extraBondRankAward(id, a, b, order, eliminated = []) {
    if (id === "uncle") return [a.i, b.i].includes(order[0]) && ![a.i, b.i].includes(order.at(-1)) && ![a.i, b.i].some(i => eliminated.includes(i)) ? 1 : 0;
    if (id === "gem") return a.bondDiamond && b.bondDiamond && order.slice(0, 2).some(i => i === a.i || i === b.i) ? 2 : 0;
    return 0;
}

function setupBonds(players, enabled, game) {
    for (const p of players) {
        p.bonds = {};
        p.bondId = null;
        p.bondPartner = null;
        p.bondGame = game;
        p.bondSkillUsed = false;
        p.bondLossStreak = 0;
        for (const [key, field] of [
                ["bondRemaining", "remaining"],
                ["bondShared", "shared"]
            ]) Object.defineProperty(p, key, {
            configurable: true,
            enumerable: false,
            get() {
                return this.bonds[this.bondId]?.[field] || 0
            },
            set(v) {
                if (this.bonds[this.bondId]) this.bonds[this.bondId][field] = v
            }
        });
    }
    if (!enabled) return;
    for (const pair of BOND_PAIRS) {
        const [a, b] = pair.names.map(n => players.find(p => p.name === n));
        if (!a || !b) continue;
        const shared = ["poker", "snack"].includes(game) && ["brothers", "dragons", "friends", "judge"].includes(pair.id) ? 2 : 1;
        for (const [p, q] of [
                [a, b],
                [b, a]
            ]) {
            p.bonds[pair.id] = {
                partner: q.name,
                remaining: 1,
                shared,
                initialShared: shared,
                activations: 0
            };
            if (!p.bondId) {
                p.bondId = pair.id;
                p.bondPartner = q.name
            }
        }
    }
}

function hasBond(p, id) {
    return !!p?.bonds?.[id]
}

function bondLeft(p, id) {
    return p?.bonds?.[id]?.remaining || 0
}

function getBond(p, id = p?.bondId) {
    return BOND_PAIRS.find(b => b.id === id)
}

function bondPartner(players, p, id = p?.bondId) {
    return players.find(q => q.name === p?.bonds?.[id]?.partner)
}

function bondSpend(p, id = p.bondId) {
    if (!bondLeft(p, id)) return false;
    p.bonds[id].remaining--;
    p.bonds[id].activations = (p.bonds[id].activations || 0) + 1;
    return true
}

function bondSharedPairs(players, check, award) {
    for (const pair of BOND_PAIRS) {
        const [a, b] = pair.names.map(n => players.find(p => p.name === n));
        if (!a?.bonds?.[pair.id]?.shared || !b?.bonds?.[pair.id]?.shared) continue;
        const points = check(pair.id, a, b);
        if (!points) continue;
        a.bonds[pair.id].shared--;
        b.bonds[pair.id].shared--;
        for (const p of [a, b]) p.bonds[pair.id].activations = (p.bonds[pair.id].activations || 0) + 1;
        award(pair, a, b, points)
    }
}

function bondBoost(p, game, round = 1) {
    if (round !== 1 || !Number.isFinite(p.uses)) return false;
    const id = hasBond(p, "knight") && p.name === "壮壮" ? "knight" : game === "df" && hasBond(p, "friends") ? "friends" : game === "bridge" && hasBond(p, "judge") ? "judge" : null;
    if (!id || !bondSpend(p, id)) return false;
    p.uses++;
    return id
}

function bondInfos(name, game) {
    return BOND_PAIRS.filter(b => b.names.includes(name)).map(pair => ({
        pair,
        desc: BOND_RULES[game]?.[pair.id]
    }))
}

function bondInfo(name, game) {
    return bondInfos(name, game)[0] || null
}
// 抽選重み：直接の連携相手だけを優遇する。8倍は各抽選での重みで、参加確定や参加率8倍という意味ではない。
const BOND_PARTNER_WEIGHT = 8;

function bondPriorityCandidates(selected) {
    const anchors = new Set(selected);
    return new Set(BOND_PAIRS.filter(b => b.names.some(n => anchors.has(n))).flatMap(b => b.names).filter(n => !anchors.has(n)))
}
// 手動指定は固定し、空席を重み付き・重複なしのランダム抽選で埋める。
// 未指定の観戦では最初の1名を通常抽選し、その神獣だけを優遇の基準とする。
function includeBondPartner(names, capacity, rng = Math.random, available = rosterPool()) {
    if (names.length === 0 && capacity > 0 && available.length) names.push(available[Math.floor(rng() * available.length)]);
    const preferred = bondPriorityCandidates(names); // 自動抽選後は更新しない（連鎖的な優遇を防ぐ）。
    const pool = available.filter(n => !names.includes(n));
    while (names.length < capacity && pool.length) {
        const weights = pool.map(n => preferred.has(n) ? BOND_PARTNER_WEIGHT : 1);
        let ticket = rng() * weights.reduce((a, b) => a + b, 0),
            index = 0;
        for (; index < pool.length - 1; index++) {
            if (ticket < weights[index]) break;
            ticket -= weights[index]
        }
        names.push(pool.splice(index, 1)[0])
    }
    return names
}

function bondSetupText(names, capacity, enabled, priority) {
    if (!enabled) return "連携：無効（神獣バトルと連携スキルを両方ONにしてください）";
    const selected = BOND_PAIRS.filter(b => b.names.every(n => names.includes(n)));
    const parts = [selected.length ? "同卓確定：" + selected.map(b => b.names.join(" × ")).join(" ／ ") : "指定済みの連携：なし"];
    if (names.length >= capacity) parts.push("空席なし（指定メンバーを維持）");
    else if (!priority) parts.push("空席は通常のランダム抽選");
    else if (!names.length) parts.push("全員ランダム（最初の1名の連携相手を抽選で優遇）");
    else {
        const preferred = [...bondPriorityCandidates(names)].filter(n => rosterAllowed(n));
        if (preferred.length) parts.push("抽選優遇：" + preferred.join("・") + "（参加確定ではありません）");
        else parts.push("追加の連携相手なし");
        parts.push("空席はランダム・他の神獣も参加可能")
    }
    return parts.join("　｜　")
}

function renderBondSetup(el, names, capacity, enabled, priority) {
    if (el) el.textContent = bondSetupText(names, capacity, enabled, priority)
}

function bondPreview(name, game) {
    return bondInfos(name, game).filter(b => b.desc).map(b => '<div class="bond-preview"><b>連携：' + b.pair.names.find(n => n !== name) + '</b><small>' + b.desc + '</small></div>').join("")
}
// ランダム選出は開始時に抽選。連携相手の抽選よりも先に決める。
function rosterPool() {
    return globalThis.DeerProgress?.pool() || NAMES.slice()
}

function rosterAllowed(n) {
    return globalThis.DeerProgress ? globalThis.DeerProgress.allowed(n) : NAMES.includes(n)
}

function rosterOne(n) {
    return rosterAllowed(n) ? n : rosterPool()[0]
}

function rosterSeats(a) {
    return [...new Set(a.filter(rosterAllowed))]
}

function rosterCharacters() {
    return (globalThis.DeerProgress?.ORDER || NAMES).map(n => CHARACTERS[n])
}

function randomPlayerChoice(id, chosen) {
    const a = rosterPool();
    return document.getElementById(id)?.checked ? a[Math.floor(Math.random() * a.length)] : rosterOne(chosen)
}

function rosterLockedButton(n, attr = "name") {
    return '<button type="button" class="character-option locked-character" data-' + attr + '="' + n + '" disabled aria-label="' + n + ' 未解放"><img src="assets/icons/' + CHARACTERS[n].icon + '.webp" alt=""><span>' + n + '</span><small>🔒 未解放</small></button>'
}

function rosterMatchSeats(a, n, priority = false) {
    const seats = rosterSeats(a).slice(0, n);
    if (priority) includeBondPartner(seats, n);
    const pool = rosterPool().filter(x => !seats.includes(x));
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]]
    }
    return seats.concat(pool.slice(0, n - seats.length))
}
// 卓上の能力状態は公開情報のみを使用し、ゲームごとに実際の発動条件と一致させる。
// 同じキャラクターでも能力の局交代がないゲームでは、担当を捏造しない。
function tableSkillStates(players, game, round, enabled) {
    if (!enabled) return [];
    const result = [],
        isPointGame = game === "poker" || game === "snack";
    const add = (p, title, text, theme = "normal") => result.push({
        name: p.name,
        title,
        text,
        theme
    });
    for (const p of players) {
        if (p.active === false || p.out === true) continue;
        const suits = p.suits instanceof Set ? p.suits : Array.isArray(p.suits) ? new Set(p.suits) : null;
        if (p.name === "金角 & 银角") {
            if ((isPointGame || game === "seven") && Number.isInteger(round) && round > 0) {
                const odd = round % 2 === 1;
                const text = game === "poker" ? (odd ? "勝利で +3点" : "敗北で +2点") : game === "snack" ? (odd ? "勝利で +2点" : "取り合い敗北で +1点") : (odd ? "赤札 ♥♦ で連鎖" : "黒札 ♠♣ で連鎖") + (p.uses === 0 ? " · 使用済" : " · 残り" + p.uses + "回");
                add(p, odd ? "金角 担当" : "银角 担当", text, odd ? "gold" : "silver");
            } else {
                const remaining = p.uses === 0 ? "使用済" : "残り" + p.uses + "回";
                add(p, "金角・银角 共通", game === "df" ? "札の保護・交換 · " + remaining : "赤黒混合の同数字2枚公開 · " + remaining, "siblings");
            }
        }
        if (p.name === "荔枝") {
            const black = p.dark === true || (p.turnSerial || 0) < (p.darkUntilTurn || 0) || (round > 0 && p.readyRound > round);
            if (black) add(p, "荔枝 黒化中", p.readyRound > round && round > 0 ? "第" + p.readyRound + "局に回復" : "あと" + Math.max(1, (p.darkUntilTurn || 0) - (p.turnSerial || 0)) + "手番で回復", "dark");
        }
        if (isPointGame) {
            if (p.name === "流星" && Number.isFinite(p.stars)) add(p, "流星 ★ " + p.stars + "/3", p.stars === 3 ? "次の勝利で +" + (game === "poker" ? 8 : 6) + "点" : p.stars === 2 ? "次の勝利で +" + (game === "poker" ? 4 : 3) + "点" : "敗北で星を集める", "gold");
            if (p.name === "梼杌" && Number.isFinite(p.winStreak)) add(p, "梼杌 " + p.winStreak + "連勝", "次の勝利で +" + Math.min(game === "poker" ? 4 : 6, p.winStreak * 2) + "点", "normal");
            if (p.name === "兔爷" && p.uses > 0 && Number.isFinite(p.lossStreak)) add(p, "兔爷 連敗 " + p.lossStreak + "/2", "連敗救済 +3点", "normal");
            if (game === "snack" && p.name === "猫猫泪" && p.uses > 0 && Number.isFinite(p.lossStreak)) add(p, "猫猫泪 連敗 " + p.lossStreak + "/3", "転生で +5点", "normal");
            if (game === "snack" && p.name === "吐宝鼠") add(p, "吐宝鼠 ◆ " + (p.gems || 0) + "/2", "非衝突勝利で1個につき+2点", "gold");
            if (game === "snack" && p.name === "黄五") add(p, "黄五 修練 " + (p.training || 0) + "/3", "3個で+4点", "gold");
            if (game === "snack" && p.name === "盘湖" && p.uses > 0 && suits) add(p, "盘湖 マーク " + suits.size + "/4", "4種類で +4点", "normal");
        }
        if (game === "df") {
            if (p.name === "吐宝鼠" && Number.isFinite(p.gems)) add(p, "吐宝鼠 ◆ " + p.gems + "/3", p.gems === 3 ? "場流し可能" : "1個で♦回収・3個で場流し", "gold");
            if (p.name === "大发" && Number.isFinite(p.secondaryUsed)) add(p, "大发 規則改定", "残り " + (p.secondaryBudget - p.secondaryUsed) + "回", "normal");
            if (p.name === "壮壮" && Number.isFinite(p.secondaryUsed)) add(p, "壮壮 4切り", "残り " + (p.secondaryBudget - p.secondaryUsed) + "回 · 4止めは条件ごと", "normal");
            if (p.name === "兔爷" && p.flip) add(p, "兔爷 強弱反転", "次の出札・パスまで", "dark");
            if (p.name === "盘湖" && suits) add(p, "盘湖 マーク " + suits.size + "/4", "4種類で場を流す", "normal");
            if (p.name === "狻猊" && Number.isFinite(p.passes)) add(p, "狻猊 パス " + Math.min(p.passes, 2) + "/2", "条件達成後の出札で場を流す", "normal");
        }
        if (game === "seven") {
            if (p.name === "吐宝鼠") add(p, "吐宝鼠 宝珠 " + (p.gems || 0) + "/1", "宝珠1で通常パス無料", "gold");
            if (p.name === "巴陵君" && Number.isFinite(p.secondaryUsed)) add(p, "巴陵君 環蛇の道", "残り " + (p.chainUsed ? 0 : 1 - p.secondaryUsed) + "回", "normal");
            if (p.name === "流星" && p.uses > 0 && suits) add(p, "流星 マーク " + suits.size + "/2", "2種類で跳躍解禁", "gold");
            if (p.name === "盘湖" && p.uses > 0 && suits) add(p, "盘湖 マーク " + suits.size + "/4", "4種類で封鎖", "normal");
            if (p.name === "永夜" && p.uses > 0 && suits) add(p, "永夜 色の記録", (suits.has("♥") || suits.has("♦") ? "赤✓" : "赤—") + " · " + (suits.has("♠") || suits.has("♣") ? "黒✓" : "黒—"), "normal");
        }
    }
    // 担当・黒化などの重要な状態は、公開カウンターより先に表示。
    return result.sort((a, b) => Number(b.name === "金角 & 银角" || b.theme === "dark") - Number(a.name === "金角 & 银角" || a.theme === "dark"));
}

function renderTableSkillStates(el, players, game, round, enabled) {
    if (!el) return;
    const rows = tableSkillStates(players, game, round, enabled);
    el.classList.toggle("hidden", !rows.length);
    const html = rows.map(row => '<div class="table-skill-chip state-' + row.theme + '"><img src="' + gamePortraitPath(row.name) + '" alt=""><div><strong>' + row.title + '</strong><small>' + row.text + '</small></div></div>').join("");
    if (el.innerHTML !== html) el.innerHTML = html;
}
// 手番表示の兄弟名も担当者を併記する。卓上の状態欄は相手の手番中にも残る。
function turnSkillName(name, game, round, enabled) {
    if (enabled && name === "金角 & 银角" && ["poker", "seven", "snack"].includes(game) && round > 0) return (round % 2 ? "金角" : "银角") + "（担当）";
    return name;
}
// 担当が交代するゲームだけ、2局目以降の開始時に演出イベントを生成する。
function siblingRotation(game, round) {
    if (round < 2 || !["poker", "seven", "snack"].includes(game)) return null;
    const odd = round % 2 === 1;
    return {
        title: (odd ? "金角" : "银角") + "に交代",
        message: game === "poker" ? (odd ? "今局は勝利時 +3点" : "今局は敗北時 +2点") : game === "seven" ? (odd ? "今局は赤札 ♥♦ で連鎖" : "今局は黒札 ♠♣ で連鎖") : (odd ? "今局は勝利時 +2点" : "今局は取り合い敗北時 +1点")
    };
}
// 大逆転型は回数とは別の特徴。休息型・無制限型・試合制限型と重複して表示する。
const COMEBACK_NAMES = {
    poker: ["猫猫泪", "流星", "夹竹桃"],
    df: ["猫猫泪", "穷奇", "八斤", "骷髅猫", "夹竹桃", "巴赫"],
    seven: ["猫猫泪", "夹竹桃", "辟邪", "穷奇", "流星", "帝江"],
    bridge: ["猫猫泪", "流星", "穷奇", "穷大长", "夹竹桃"],
    snack: ["猫猫泪", "夹竹桃", "流星", "桃桃"],
    sweets: ["夹竹桃", "盘湖", "流星", "梼杌"]
};

function comebackSkill(game, name) {
    return COMEBACK_NAMES[game]?.includes(name) || false
}

function abilityScope(game, sk) {
    return game === "poker" ? pokerSkillScope(sk) : sk.scope
}

function abilityScopeName(game, sk) {
    return ({
        repeat: "常時・条件発動型",
        round: "各局発動型",
        recharge: "休息・回復型",
        match: "回数制限型"
    })[abilityScope(game, sk)]
}
// 絵柄は表示専用。未解放／未設定・練習・デバッグでは通常素材を使う。
function cardArtPath(face) {
    return globalThis.DeerProgress?.cardArt(face) || "assets/cards/" + face + ".webp"
}