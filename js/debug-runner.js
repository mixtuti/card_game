"use strict";
// 本番のエンジン、CPU戦略をそのまま速度制限なしで実行する。乱数はシード指定で再現可能。
const debugRng = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

function debugNames(fixed, size, rng) {
    const rest = NAMES.filter(n => !fixed.includes(n));
    for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]]
    }
    return [...fixed, ...rest.slice(0, size - fixed.length)]
}

function debugValidateCards(cards, expected, label) {
    if (cards.length !== expected || new Set(cards.map(c => c.id ?? (c.s + c.r))).size !== expected) throw Error(label + "：札の総数・重複が不正")
}

function debugMatch({
    game,
    seed,
    size,
    roster = [],
    rounds = 3,
    skills = true,
    bonds = true,
    joker = true,
    raise = true,
    multiplier = true,
    tunnel = false,
    run = false,
    exchange = true,
    fall = true,
    stack = true,
    multi = true,
    bjSurrender = true,
    bjInsurance = true,
    bjDouble = true,
    bjSplit = true
}) {
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295 || !Object.hasOwn(GameStats.GAMES, game)) throw Error("ゲームまたはシードが不正です");
    if (!Number.isInteger(size) || size < 2 || size > 8 || game === "poker" && size !== 4 || game === "blackjack" && size !== 5 || ["df", "seven"].includes(game) && ![4, 5].includes(size) || ["snack", "bridge"].includes(game) && size > 5 || roster.length > size || new Set(roster).size !== roster.length || roster.some(n => !NAMES.includes(n))) throw Error("参加人数・固定キャラが不正です");
    const rng = debugRng(seed),
        names = debugNames(roster, size, rng);
    let actions = 0,
        result = null;
    let g;
    const opt = {
        rounds,
        skills,
        bonds: skills && bonds,
        joker,
        tunnel,
        run,
        exchange,
        fall
    };
    GameStats.withContext({
        source: "debug",
        seed,
        settings: {
            debugFixed: roster.join(" / "),
            size
        }
    }, () => {
        if (game === "poker") {
            const original = Math.random,
                previousRounds = GAME_CONFIG.rounds;
            try {
                Math.random = rng;
                GAME_CONFIG.rounds = rounds;
                Object.assign($("playMode"), {
                    value: "spectate"
                });
                $("skillMode").value = skills ? "on" : "off";
                $("pokerBonds").checked = skills && bonds;
                $("cutinEnabled").checked = false;
                $("jokerEnabled").checked = joker;
                $("pokerRaiseEnabled").checked = raise;
                $("pokerMultiplierEnabled").checked = multiplier;
                newGame(names);
                while (state.phase !== "finish") {
                    if (++actions > rounds * 20 + 100 || !phaseTimer?.fn) throw Error("ポーカー：進行停止");
                    const c = phaseTimer;
                    phaseTimer = null;
                    c.fn();
                    const live = state.players.flatMap(p => p.hand).concat(state.pile, state.discards || []);
                    if (live.length !== (state.jokerEnabled ? 53 : 52) || new Set(live.map(c => c.s + c.r)).size !== live.length || state.players.some(p => p.points < 0 || p.uses < 0)) throw Error("ポーカー：重複札または負数");
                }
                g = state
            } finally {
                clearPhaseTimer();
                clearCutins();
                Math.random = original;
                GAME_CONFIG.rounds = previousRounds
            }
        } else if (game === "blackjack") {
            g = new BlackjackGame(names, {
                rounds,
                skills,
                rng,
                surrender: bjSurrender,
                insurance: bjInsurance,
                double: bjDouble,
                split: bjSplit
            });
            while (!g.finished) {
                if (++actions > rounds * 150) throw Error("ブラックジャック：進行停止");
                if (!(g.phase === "result" ? g.nextRound() : g.cpu())) throw Error("ブラックジャック：操作失敗");
                debugValidateCards(g.allCards(), 52, "ブラックジャック");
                if (g.players.some(p => p.points < 0 || p.uses < 0) || g.players.reduce((n, p) => n + p.points, 0) !== 300) throw Error("ブラックジャック：おやつ総数・回数不正")
            }
        } else if (game === "bridge") {
            g = new BridgeGame(names, rng, opt);
            while (g.phase !== "result") {
                if (++actions > 2000 || !g.cpu()) throw Error("ブリッジ：進行停止");
                debugValidateCards([...g.deck, ...g.discard, ...g.players.flatMap(p => [...p.hand, ...p.melds.flatMap(m => m.cards)])], 53, "ブリッジ")
            }
        } else if (game === "snack") {
            g = new SnackGame(names, rng, opt);
            while (!g.finished) {
                for (const p of g.players) {
                    actions++;
                    if (!g.chooseCpu(p.i)) throw Error("おやつ：行動失敗")
                }
                debugValidateCards([...g.deck, ...g.used, ...g.players.flatMap(p => p.hand)], 52, "おやつ");
                if (!g.finished) g.next()
            }
        } else if (game === "sweets") {
            g = new SweetsGame(names, {
                ...opt,
                rng,
                humans: 0,
                rules: {
                    stack,
                    multi,
                    exchange
                }
            });
            while (!g.finished) {
                if (++actions > rounds * 500) throw Error("彩菓：進行停止");
                if (g.phase === "result") {
                    if (!g.nextRound()) throw Error("彩菓：局の開始失敗");
                    continue
                }
                if (!g.cpu()) throw Error("彩菓：行動失敗");
                debugValidateCards([...g.deck, ...g.discard, ...g.players.flatMap(p => p.hand)], ctDeck().length, "彩菓")
            }
        } else {
            g = game === "df" ? new Daifugo(names, opt, rng) : new SevenGame(names, opt, rng);
            while (!g.finished) {
                if (++actions > rounds * 550) throw Error("進行停止");
                if (g.phase === "result") {
                    if (!g.nextRound()) throw Error("局の開始失敗");
                    continue
                }
                if (game === "df" && g.phase === "exchange") {
                    if (!g.chooseExchange(g.chooseExchangeWeak())) throw Error("階級交換失敗");
                    continue
                }
                if (game === "df" && g.phase === "stop8") {
                    g.cpuStop8();
                    continue
                }
                if (game === "df" && g.phase === "choose") {
                    if (!g.choose(g.chooseWeak())) throw Error("追加操作失敗");
                    continue
                }
                if (!g.tryCpuSkill()) {
                    const move = game === "df" ? g.chooseMove() : g.chooseCpuMove();
                    if (!(move ? g.play(move) : g.pass())) throw Error("出札・パス失敗")
                }
                if (game === "df") debugValidateCards([...g.spent, ...g.players.flatMap(p => p.hand)], joker ? 53 : 52, "大富豪");
                // 代用ジョーカーは配置先のIDではなく物理ジョーカーIDで検証。
                else {
                    const cards = [...g.board.values(), ...g.jokerSpent, ...g.players.flatMap(p => p.hand)];
                    debugValidateCards(cards, joker ? 53 : 52, "7並べ")
                }
            }
        }
        result = {
            game,
            seed,
            names,
            actions,
            winners: game === "bridge" ? (g.winner == null ? [] : [g.players[g.winner].name]) : g.players.filter(p => p.points === Math.max(...g.players.map(q => q.points))).map(p => p.name)
        };
    });
    return result;
}