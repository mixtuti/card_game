"use strict";
// 本編のエンジンを使う練習局。配牌は明示データで全て置換し、指示したカードだけを操作する。
const LT_NAMES = ["天禄", "辟邪", "四不像", "兔爷"];
const LT_URLS = {
    poker: "poker.html",
    df: "daifugo.html",
    seven: "seven.html",
    bridge: "bridge.html",
    snack: "snack.html",
    sweets: "sweets.html"
};
const LT_SUITS = ["♠", "♥", "♦", "♣"],
    LT_RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const ltCode = (c, game) => game === "sweets" ? (c.kind === "number" ? CT_COLORS[c.color].name + c.num : (c.color ? CT_COLORS[c.color].name : "") + CT_ACTIONS[c.kind]) : c.j || c.joker || c.r === 15 ? "★" : c.s + (c.r !== undefined ? ({
    11: "J",
    12: "Q",
    13: "K",
    14: "A"
} [c.r] || c.r) : LT_RANKS[c.n - 1]);
const ltAllCodes = LT_SUITS.flatMap(s => LT_RANKS.map(r => s + r));

function ltRng(seed = 28101) {
    let n = seed >>> 0;
    return () => {
        n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
        return n / 4294967296
    }
} // 固定シード。手札・山札は定義値で上書き。
function ltDeck(game) {
    if (game === "sweets") return ctDeck();
    return ltAllCodes.map(code => {
        const s = code[0],
            n = LT_RANKS.indexOf(code.slice(1)) + 1;
        if (game === "poker" || game === "df") {
            const r = n === 1 ? 14 : n;
            return {
                r,
                s,
                id: s + r
            }
        }
        return {
            n,
            s,
            id: s + n
        }
    })
}

function ltPop(cards, code, game) {
    const i = cards.findIndex(c => ltCode(c, game) === code);
    if (i < 0) throw Error("不足または重複した札 " + code);
    return cards.splice(i, 1)[0]
}

function ltTake(cards, codes, game) {
    return (codes || []).map(c => ltPop(cards, c, game))
}

function ltCardsIn(hand, codes, game) {
    const copy = hand.slice();
    return ltTake(copy, codes, game)
}

function ltAssert(b, msg) {
    if (!b) throw Error(msg)
}

function ltValidate(d) {
    ltAssert(d?.format === "deer-shop-live-tutorial" && d.schema === 2 && Array.isArray(d.games) && d.games.length === 6 && new Set(d.games.map(g => g.id)).size === 6, "6ゲームの練習データを指定してください。");
    const str = x => typeof x === "string" && x.length > 0 && x.length <= 1000;
    const opSet = new Set(["bet", "exchange", "pokerReady", "reveal", "play", "pass", "draw", "meld", "drop", "attach", "choose", "finishCPU", "skill"]);
    if (d.skillGames !== undefined) ltAssert(Array.isArray(d.skillGames) && d.skillGames.length === 6 && new Set(d.skillGames.map(g => g.id)).size === 6 && d.skillGames.every(g => g.skills === true && Array.isArray(g.names) && g.names.length >= 3), "能力練習のデータが不正です。");
    for (const g of [...d.games, ...(d.skillGames || [])]) {
        ltAssert(Object.hasOwn(LT_URLS, g.id) && str(g.title) && str(g.intro) && g.initial && Array.isArray(g.initial.hands) && g.initial.hands.length >= 3 && g.initial.hands.length <= 4 && g.initial.hands.every(h => Array.isArray(h) && h.length > 0 && h.length <= 20 && h.every(str)) && Array.isArray(g.steps) && g.steps.length > 0 && g.steps.length <= 50, "練習定義が不正です。");
        ltAssert(g.seed === undefined || Number.isInteger(g.seed) && g.seed >= 0 && g.seed <= 4294967295, "固定シードが不正です。");
        const i = g.initial;
        ltAssert(!g.names || Array.isArray(g.names) && g.names.length === i.hands.length && new Set(g.names).size === g.names.length && g.names.every(n => NAMES.includes(n)), "参加キャラが不正です。");
        ltAssert(g.skills === undefined || typeof g.skills === "boolean", "能力設定が不正です。");
        for (const k of ["stock", "targets"])
            if (i[k] !== undefined) ltAssert(Array.isArray(i[k]) && i[k].length <= 110 && i[k].every(str), "山札／目標の形式が不正です。");
        const validateAction = a => ltAssert(a && opSet.has(a.op) && (a.cards === undefined || Array.isArray(a.cards) && a.cards.length <= 8 && a.cards.every(str)) && (a.choice === undefined || Number.isInteger(a.choice) && a.choice >= 0 && a.choice <= 20) && (a.seat === undefined || Number.isInteger(a.seat) && a.seat >= 0 && a.seat < i.hands.length), "操作データが不正です。");
        for (const a of i.opening || []) validateAction(a);
        for (const s of g.steps) {
            ltAssert(str(s.prompt) && str(s.feedback) && (s.opponentFeedback === undefined || str(s.opponentFeedback)) && (!s.after || Array.isArray(s.after) && s.after.length <= 30), "指示データが不正です。");
            validateAction(s.action);
            for (const a of s.after || []) validateAction(a)
        }
    }
    return d
}
class LiveTutorial {
    constructor(lesson) {
        this.lesson = lesson;
        this.id = lesson.id;
        this.log = [];
        this.index = 0;
        this.g = null;
        const def = lesson.initial,
            id = this.id,
            rng = ltRng(lesson.seed ?? 28101),
            names = lesson.names || LT_NAMES.slice(0, def.hands.length),
            deck = ltDeck(id),
            hands = def.hands.map(h => ltTake(deck, h, id)),
            stock = ltTake(deck, def.stock || [], id);
        const stockDeck = () => deck.slice().concat(stock.slice().reverse());
        const options = {
            skills: !!lesson.skills,
            bonds: !!lesson.bonds,
            rounds: 1,
            joker: false
        };
        if (id === "poker") {
            GAME_CONFIG.rounds = 1;
            $("playMode").value = "spectate";
            $("skillMode").value = lesson.skills ? "on" : "off";
            $("sortMode").value = "none";
            $("jokerEnabled").checked = false;
            $("pokerRaiseEnabled").checked = false;
            $("pokerMultiplierEnabled").checked = true;
            $("cutinEnabled").checked = !!lesson.skills;
            $("pokerBonds").checked = !!lesson.bonds;
            newGame(names);
            clearPhaseTimer();
            clearCutins();
            state.spectator = false;
            $("playMode").value = "play";
            state.bettor = 0;
            state.stake = 1;
            state.phase = "bet";
            state.players.forEach((p, i) => {
                p.hand = hands[i];
                p.initialRole = evaluate(p.hand).score[0]
            });
            state.pile = stockDeck();
            state.discards = [];
            state.message = "今回のおやつの参加料を選ぼう。";
            state.skillEvents = [];
            state.shownSkillEvents = 0;
            this.g = state
        } else if (id === "df") {
            const g = this.g = new Daifugo(names, {
                ...options,
                eight: true,
                seven: false,
                ten: false,
                back: false,
                exchange: false,
                fall: false,
                revolution: true,
                run: true
            }, rng);
            g.players.forEach((p, i) => {
                p.hand = hands[i]
            });
            g.spent = deck.slice();
            g.turn = def.opening?.[0]?.seat ?? 0;
            g.startSeat = g.turn;
            g.field = null;
            g.passed.clear();
            if (!lesson.bonds) {
                g.log = [];
                g.events = [];
            }
        } else if (id === "seven") {
            const g = this.g = new SevenGame(names, {
                ...options,
                tunnel: !!def.tunnel
            }, rng);
            g.players.forEach((p, i) => {
                p.hand = hands[i]
            });
            g.board = new Map(deck.map(c => [c.id, c]));
            g.turn = 0;
            g.log = [];
            g.events = [];
            for (const s of LT_SUITS) ltAssert(g.board.has(s7Id(s, 7)), "7は開始時に場へ置きます。")
        } else if (id === "bridge") {
            const g = this.g = new BridgeGame(names, rng, options);
            g.players.forEach((p, i) => {
                p.hand = hands[i]
            });
            g.deck = stockDeck();
            g.discard = [];
            g.log = [];
            g.events = [];
        } else if (id === "snack") {
            const g = this.g = new SnackGame(names, rng, options),
                targets = ltTake(deck, def.targets, id);
            ltAssert(targets.length === 7 && Array.isArray(def.rewards) && def.rewards.length === 7 && def.rewards.every(v => Number.isInteger(v) && v >= 1 && v <= 5), "おやつ取り合いは7局分の目標と配当を指定してください。");
            g.players.forEach((p, i) => {
                p.hand = hands[i]
            });
            g.target = targets[0];
            g.deck = deck.concat(targets.slice(1).reverse());
            g.basePot = def.rewards[0];
            g.pot = g.basePot;
            g.rewardDeck = def.rewards.slice(1).reverse();
            g.used = [];
            g.history = [];
        } else if (id === "sweets") {
            const g = this.g = new SweetsGame(names, {
                humans: 1,
                rounds: 1,
                skills: !!lesson.skills,
                bonds: !!lesson.bonds,
                rng
            });
            g.players.forEach((p, i) => {
                p.hand = hands[i]
            });
            g.discard = [ltPop(deck, def.top, id)];
            g.deck = stockDeck();
            g.color = g.top.color;
            g.logs = [];
            g.events = [];
            g.begin(0);
        }
        for (const a of def.opening || []) this.apply(a);
    }
    get step() {
        return this.lesson.steps[this.index]
    }
    get human() {
        return this.g.players[0]
    }
    get complete() {
        return this.index >= this.lesson.steps.length
    }
    get turn() {
        return this.id === "poker" ? (this.displaySeat ?? 0) : this.id === "snack" ? (this.g.players.find(p => !p.choice)?.i ?? 0) : this.g.turn
    }
    get phase() {
        return this.g.phase
    }
    codes(hand) {
        return hand.map(c => ltCode(c, this.id))
    }
    actionText(a) {
        const phrases = {
            bet: "参加料 " + a.amount + "点",
            exchange: "交換",
            pokerReady: "交換終了",
            reveal: "カード公開",
            play: "札を出す",
            pass: "パス",
            draw: "山札を引く",
            meld: "組を公開",
            drop: "捨てる",
            attach: "付け札",
            choose: "勝負",
            finishCPU: "残りのCPU対戦",
            skill: "固有能力を発動"
        };
        return (phrases[a.op] || a.op) + (a.cards?.length ? " · " + a.cards.join(" ") : "")
    }
    matches(cards, a, declared = false, amount = null) {
        const want = a.cards || [];
        return cards.length === want.length && cards.slice().sort().join("|") === want.slice().sort().join("|") && (!a.declared || declared) && (a.op !== "bet" || amount === a.amount)
    }
    apply(a) {
        const g = this.g,
            id = this.id,
            seat = a.seat ?? 0,
            p = g.players[seat];
        this.displaySeat = seat;
        let ok = false;
        if (a.op === "finishCPU") {
            ltAssert(["df", "seven"].includes(id), "CPU進行指定が不正");
            let count = 0;
            while (g.phase !== "result" && count++ < 100) this.finishCpuStep();
            ltAssert(g.phase === "result", "対戦が終了しませんでした。");
            this.log.push("CPUの対戦も終了しました。");
            return
        }
        if (!["poker", "snack"].includes(id)) ltAssert(g.turn === seat, "手番が一致しません：" + a.op + " " + seat + " / " + g.turn);
        const cs = ltCardsIn(p.hand, a.cards || [], id),
            ids = cs.map(c => c.id);
        if (id === "poker") {
            if (a.op === "bet" && g.phase === "bet") {
                g.stake = a.amount;
                startRound();
                ok = g.phase === "draw"
            } else if (a.op === "exchange" && g.phase === "draw") {
                ok = applyDraw(p, cs.map(c => p.hand.indexOf(c)));
                if (seat === 0) g.peekCards = []
            } else if (a.op === "skill" && g.phase === "draw" && canPeek(p)) {
                g.peekCards = peekUpcoming(p);
                ok = true
            } else if (a.op === "pokerReady" && g.phase === "draw") {
                prepareShowdown();
                clearPhaseTimer();
                ok = g.phase === "showdown"
            } else if (a.op === "reveal" && g.phase === "showdown") {
                revealShowdown();
                clearPhaseTimer();
                awardRound();
                clearPhaseTimer();
                if (g.phase === "award") settleRound();
                clearPhaseTimer();
                ok = g.phase === "result"
            }
        } else if (id === "df") ok = a.op === "skill" ? g.activate(cs, a.target ?? null) : a.op === "play" ? g.play(cs) : a.op === "pass" ? g.pass() : false;
        else if (id === "seven") ok = a.op === "skill" ? g.activate(cs[0] || null, a.target ?? null) : a.op === "play" && cs.length === 1 ? g.play(cs[0]) : a.op === "pass" ? (g.pass(), true) : false;
        else if (id === "bridge") ok = a.op === "skill" ? g.activate(cs, a.choice ?? null) : a.op === "draw" ? g.draw() : a.op === "meld" ? g.meld(ids) : a.op === "drop" ? g.drop(ids[0]) : a.op === "attach" ? g.attach(ids[0], a.owner, a.index) : false;
        else if (id === "snack") ok = a.op === "choose" && g.choose(seat, ids[0]);
        else if (id === "sweets") ok = a.op === "skill" ? g.activate(ids.length ? {
            ids
        } : {}) : a.op === "play" ? g.play(ids, {
            declared: !!a.declared,
            color: a.color || null
        }) : a.op === "draw" ? g.draw() : a.op === "pass" ? g.pass() : false;
        ltAssert(ok, "ルール上実行できない操作：" + this.actionText(a));
        this.log.push((a.op === "pokerReady" ? "進行役" : p.name) + "：" + this.actionText(a));
    }
    finishCpuStep() {
        const g = this.g;
        ltAssert(g.phase === "play" && g.turn !== 0, "プレイヤーが上がる前にCPUのみの進行はできません。");
        if (this.id === "df") {
            const cs = g.chooseMove();
            if (cs?.length) ltAssert(g.play(cs), "CPU出札失敗");
            else ltAssert(g.pass(), "CPUパス失敗")
        } else if (this.id === "seven") {
            const c = g.chooseCpuMove();
            if (c) ltAssert(g.play(c), "CPU配置失敗");
            else g.pass()
        } else throw Error("CPU進行指定が不正");
    }
    next() {
        if (this.id === "snack" && this.index < this.lesson.steps.length - 1) {
            ltAssert(this.g.phase === "result", "局結果の確定が必要です。");
            this.g.next()
        }
        this.index++;
        this.displaySeat = 0
    }
}