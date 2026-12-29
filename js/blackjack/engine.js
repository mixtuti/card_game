"use strict";
// 52枚の物理札。おやつは精算まで予約し、支払い不能や負数を防ぐ。
const BJ_SUITS = ["♠", "♥", "♦", "♣"],
    BJ_RANK = {
        11: "J",
        12: "Q",
        13: "K",
        14: "A"
    };
const bjLabel = c => (BJ_RANK[c.r] || c.r) + c.s;

function bjDeck(rng = Math.random) {
    const a = BJ_SUITS.flatMap(s => Array.from({
        length: 13
    }, (_, i) => ({
        s,
        r: i + 2,
        id: s + (i + 2)
    })));
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

function bjValue(hand) {
    let total = 0,
        aces = 0;
    for (const c of hand) {
        if (c.r === 14) {
            total += 11;
            aces++
        } else total += c.bjOverride ?? Math.min(10, c.r)
    }
    while (total > 21 && aces) {
        total -= 10;
        aces--
    }
    return {
        total,
        soft: aces > 0
    }
}
const bjNatural = h => h.hand.length === 2 && !h.modified && !h.split && bjValue(h.hand).total === 21;
const bjNewHand = (bet = 0, status = "bet", hand = [], split = false) => ({
    hand,
    bet,
    status,
    split,
    bonus: 0,
    modified: false,
    doubled: false,
    peek: null,
    reserve: 1.5,
    multiplier: 1,
    riskRun: false,
    interference: "",
    delta: 0,
    outcome: ""
});
// 能力は神獣単位、手札・賭け点・状態はハンド単位。旧UI向けに現在のハンドを参照。
function bjCreatePlayer(name, i, points) {
    const p = {
        name,
        i,
        points,
        hands: [bjNewHand()],
        handIndex: 0,
        uses: 0,
        matchSkillUses: {
            player: 0,
            dealer: 0
        },
        lastPlayer: null,
        lastDealer: null,
        training: 0,
        stars: 0
    };
    for (const key of ["hand", "bet", "status", "bonus", "modified", "peek", "split"]) Object.defineProperty(p, key, {
        enumerable: true,
        get() {
            return this.hands[this.handIndex][key]
        },
        set(v) {
            this.hands[this.handIndex][key] = v
        }
    });
    return p
}
class BlackjackGame {
    constructor(names, {
        rounds = 5,
        skills = true,
        firstDealer = 4,
        rng = Math.random,
        initialPoints = 60,
        surrender = true,
        insurance = true,
        split = true,
        double = true
    } = {}) {
        if (!Array.isArray(names) || names.length !== 5 || new Set(names).size !== 5 || names.some(n => !BJ_SKILLS[n])) throw Error("5体の異なる神獣が必要です。");
        this.options = {
            rounds: Math.max(1, Math.min(15, Math.trunc(rounds) || 5)),
            skills: !!skills,
            firstDealer: Math.max(0, Math.min(4, firstDealer | 0)),
            surrender: !!surrender,
            insurance: !!insurance,
            split: !!split,
            double: !!double
        };
        this.rng = rng;
        this.players = names.map((name, i) => bjCreatePlayer(name, i, initialPoints));
        this.round = 0;
        this.dealerIndex = (this.options.firstDealer + 4) % 5;
        this.history = [];
        this.events = [];
        this.log = [];
        globalThis.GameStats?.start(this, "blackjack", this.players, this.options.rounds, {
            ...this.options,
            bonds: false
        });
        this.nextRound()
    }
    get player() {
        return this.players[this.turn]
    }
    get dealer() {
        return this.players[this.dealerIndex]
    }
    get currentHand() {
        return this.player.hands[this.player.handIndex]
    }
    get finished() {
        return this.phase === "result" && (this.round >= this.options.rounds || !this.canNext())
    }
    canNext() {
        return this.players.some(p => p.points >= 3 && this.players.some(q => q !== p && q.points >= 2))
    }
    role(p) {
        return p.i === this.dealerIndex ? "dealer" : "player"
    }
    skill(p = this.player) {
        const s = BJ_SKILLS[p.name][this.role(p)];
        return p.name === "金角 & 银角" && this.role(p) === "player" ? {
            ...s,
            ownPolicy: this.round % 2 ? "first" : "last"
        } : s
    }
    value(h) {
        return bjValue(h.hand).total + (h.bonus || 0)
    }
    allCards() {
        return [...this.deck, ...this.discard, ...this.players.flatMap(p => p.hands.flatMap(h => h.hand))]
    }
    note(t) {
        this.log.push(t);
        if (this.log.length > 250) this.log.shift()
    }
    rule(p, kind, message) {
        this.events.push({
            name: p.name,
            actor: p.i,
            kind,
            message
        });
        this.note(p.name + "：" + message)
    }
    use(p, detail) {
        p.uses--;
        p.matchSkillUses ??= {
            player: 0,
            dealer: 0
        };
        p.matchSkillUses[this.role(p)]++;
        const sk = this.skill(p);
        this.events.push({
            name: p.name,
            skill: sk.name,
            message: detail
        });
        this.note(p.name + " · " + sk.name + "：" + detail);
        globalThis.GameStats?.event(this, p.name, sk.name)
    }
    nextRound() {
        if (this.round && (this.phase !== "result" || this.finished)) return false;
        const dealer = [1, 2, 3, 4, 5].map(n => (this.dealerIndex + n) % 5).find(i => this.players[i].points >= 3 && this.players.some(p => p.i !== i && p.points >= 2));
        if (dealer === undefined) return false;
        this.dealerIndex = dealer;
        this.round++;
        this.deck = bjDeck(this.rng);
        this.discard = [];
        this.events = [];
        this.revealed = false;
        this.last = null;
        this.insuranceClosed = false;
        this.peekChecked = false;
        this.insurancePublic = null;
        this.forcedDealerHit = false;
        this.forcedDealerMin = 17;
        const order = [1, 2, 3, 4].map(n => (dealer + n) % 5).filter(i => this.players[i].points >= 2);
        this.seats = order.slice(0, Math.floor(this.dealer.points / 3));
        for (const p of this.players) Object.assign(p, {
            hands: [bjNewHand(0, p.i === dealer ? "dealer" : this.seats.includes(p.i) ? "bet" : "out")],
            handIndex: 0,
            active: p.i === dealer || this.seats.includes(p.i),
            uses: this.options.skills && (!this.skill(p).matchLimit || (p.matchSkillUses?.[this.role(p)] || 0) < this.skill(p).matchLimit) ? 1 : 0,
            delta: 0,
            outcome: "",
            insurance: 0,
            insuranceDelta: 0,
            insuranceAnswered: false
        });
        this.phase = "bet";
        this.turn = this.seats[0];
        globalThis.GameStats?.begin(this, this.round, this.players);
        this.note("第" + this.round + "局：ディーラー " + this.dealer.name + "。");
        return true
    }
    // 公開された予約額のみ参照。相手の非公開札の内容・山札を使わない。
    committed(p) {
        return p.hands.reduce((n, h) => n + h.bet * (h.multiplier || 1), 0) + p.insurance
    }
    liability(except = -1) {
        return this.seats.filter(i => i !== except).reduce((n, i) => {
            const p = this.players[i];
            return n + p.hands.reduce((a, h) => a + h.bet * h.reserve, 0) + (this.insuranceClosed ? 0 : p.insurance * 2)
        }, 0)
    }
    spareDealer() {
        return Math.max(0, Math.floor(this.dealer.points - this.liability()))
    }
    betOptions() {
        if (this.phase !== "bet") return [];
        const p = this.player,
            future = this.seats.filter(i => this.players[i].status === "bet" && i !== p.i).length;
        return [2, 4, 6].filter(n => n <= p.points && n * 1.5 + this.liability(p.i) + future * 3 <= this.dealer.points)
    }
    bet(n) {
        if (!this.betOptions().includes(n)) return false;
        const p = this.player;
        p.bet = n;
        p.status = "ready";
        this.note(p.name + "：おやつ" + n + "点を賭けた。");
        const next = this.seats.find(i => this.players[i].status === "bet");
        if (next !== undefined) {
            this.turn = next;
            return true
        }
        this.deal();
        return true
    }
    deal() {
        for (let k = 0; k < 2; k++)
            for (const i of [...this.seats, this.dealerIndex]) this.players[i].hand.push(this.deck.pop());
        for (const i of this.seats) {
            const p = this.players[i],
                h = p.hands[0],
                natural = bjNatural(h);
            h.status = natural ? "stand" : "play";
            h.reserve = natural ? 1.5 : 1;
            if (natural) this.rule(p, "rule-bj-natural", "最初の2枚で21！ 勝てば1.5倍の利益。")
        }
        if (this.options.insurance && this.dealer.hand[0].r === 14) {
            const visible = [this.dealer.hand[0], ...this.seats.flatMap(i => this.players[i].hand)];
            this.insurancePublic = {
                unknown: 52 - visible.length,
                tens: 16 - visible.filter(c => c.r >= 10 && c.r <= 13).length
            };
            this.phase = "insurance";
            this.turn = this.seats[0];
            this.note("ディーラーの公開札はA。保険の選択。");
            return
        }
        this.resolveInitial()
    }
    insuranceOptions() {
        if (this.phase !== "insurance") return [];
        const p = this.player;
        if (p.insuranceAnswered) return [];
        const max = Math.max(0, Math.min(Math.floor(p.bet / 2), p.points - this.committed(p), Math.floor(this.spareDealer() / 2)));
        return Array.from({
            length: max + 1
        }, (_, i) => i)
    }
    insure(n) {
        if (!this.insuranceOptions().includes(n)) return false;
        const p = this.player;
        p.insurance = n;
        p.insuranceAnswered = true;
        this.note(p.name + (n ? "：保険 " + n + "点。" : "：保険を見送り。"));
        const next = this.seats.find(i => !this.players[i].insuranceAnswered);
        if (next !== undefined) {
            this.turn = next;
            return true
        }
        this.resolveInitial();
        return true
    }
    resolveInitial() {
        // A・10点札のときだけディーラーBJ判定を行う。BJ以外の伏せ札は見せない。
        const up = this.dealer.hand[0].r;
        this.peekChecked = up === 14 || up >= 10;
        if (this.peekChecked && bjNatural(this.dealer)) {
            this.turn = this.dealerIndex;
            this.phase = "dealer";
            this.revealed = true;
            this.rule(this.dealer, "rule-bj-natural", "ディーラーがBLACK JACK！");
            this.settle();
            return
        }
        this.insuranceClosed = true;
        if (this.peekChecked) this.note("ディーラーはBLACK JACKではありません。" + (up === 14 && this.options.insurance ? " 保険は不成立。" : ""));
        this.phase = "player";
        this.advancePlayer(-1)
    }
    advancePlayer(from) {
        if (from >= 0) {
            const p = this.players[from],
                next = p.hands.findIndex((h, i) => i > p.handIndex && h.status === "play");
            if (next >= 0) {
                p.handIndex = next;
                this.turn = p.i;
                this.phase = "player";
                this.note(p.name + "：ハンド" + (next + 1) + "の手番。");
                return
            }
        }
        const i = this.seats.slice(from < 0 ? 0 : this.seats.indexOf(from) + 1).find(i => this.players[i].hands.some(h => h.status === "play"));
        if (i !== undefined) {
            this.turn = i;
            this.players[i].handIndex = this.players[i].hands.findIndex(h => h.status === "play");
            this.phase = "player";
            return
        }
        this.turn = this.dealerIndex;
        this.phase = "dealer";
        this.revealed = true;
        this.cancelForcedDealerHitIfEmpty();
        this.note(this.dealer.name + " が伏せ札を公開。");
        if (bjNatural(this.dealer)) this.settle()
    }
    doubleOptions() {
        if (!this.options.double || this.phase !== "player") return [];
        const p = this.player,
            h = this.currentHand;
        if (h.status !== "play" || h.hand.length !== 2 || h.modified || !this.deck.length) return [];
        const max = Math.min(h.bet, p.points - this.committed(p), this.spareDealer());
        return Array.from({
            length: Math.max(0, Math.floor(max))
        }, (_, i) => i + 1)
    }
    canDouble() {
        return this.doubleOptions().length > 0
    }
    canSplit() {
        if (!this.options.split || this.phase !== "player") return false;
        const p = this.player,
            h = this.currentHand;
        return p.hands.length === 1 && h.status === "play" && h.hand.length === 2 && !h.modified && h.hand[0].r === h.hand[1].r && p.points - this.committed(p) >= h.bet && this.spareDealer() >= h.bet && this.deck.length >= 2
    }
    split() {
        if (!this.canSplit()) return false;
        const p = this.player,
            h = this.currentHand,
            [a, b] = h.hand,
            bet = h.bet;
        const x = bjNewHand(bet, "play", [a, this.deck.pop()], true),
            y = bjNewHand(bet, "play", [b, this.deck.pop()], true);
        for (const q of [x, y]) {
            q.reserve = 1;
            if (a.r === 14 || bjValue(q.hand).total === 21) q.status = "stand"
        }
        p.hands = [x, y];
        p.handIndex = 0;
        this.rule(p, "rule-bj-split", "手札を2組に分け、それぞれ" + bet + "点で勝負。" + (a.r === 14 ? " Aは各1枚追加で終了。" : ""));
        if (x.status !== "play") this.advancePlayer(p.i);
        return true
    }
    canSurrender() {
        if (!this.options.surrender || this.phase !== "player") return false;
        const p = this.player,
            h = this.currentHand;
        return p.hands.length === 1 && h.status === "play" && h.hand.length === 2 && !h.modified
    }
    surrender() {
        if (!this.canSurrender()) return false;
        const p = this.player,
            h = this.currentHand;
        h.status = "surrender";
        h.reserve = 0;
        h.peek = null;
        this.rule(p, "rule-bj-surrender", "サレンダー。賭け点の半分（" + h.bet / 2 + "点）を失います。");
        this.advancePlayer(p.i);
        return true
    }
    mustDealerHit() {
        return this.forcedDealerHit && this.value(this.dealer) >= this.forcedDealerMin && this.value(this.dealer) <= 20
    }
    canHit() {
        return this.deck.length > 0 && (this.phase === "player" && this.player.status === "play" && this.value(this.player) < 21 || this.phase === "dealer" && (this.value(this.dealer) < 17 || this.mustDealerHit()))
    }
    canStand() {
        return this.phase === "player" && this.player.status === "play" && (!this.currentHand.riskRun || this.value(this.currentHand) >= (this.currentHand.riskGoal || 17) || !this.deck.length) || this.phase === "dealer" && (!this.deck.length || this.value(this.dealer) >= 17 && !this.mustDealerHit())
    }
    // 交換/シャッフル対象は必ず公開済みのプレイヤー札。BLACK JACK・脱落札は保護。
    publicHands() {
        return this.seats.flatMap(i => {
            const p = this.players[i];
            return p.hands.flatMap((h, j) => p.active && ["play", "stand"].includes(h.status) && h.hand.length >= 2 && !bjNatural(h) && this.value(h) <= 21 ? [{
                p,
                h,
                j,
                id: i + ":" + j
            }] : [])
        })
    }
    // 2倍勝負には双方の実際の支払い余力を確保する。保険・他のハンドの予約も維持。
    canRisk(p, h) {
        return h.multiplier === 1 && this.committed(p) + h.bet <= p.points && this.spareDealer() >= Math.max(0, h.bet * (2 - h.reserve))
    }
    skillTargets() {
        if (!this.options.skills || !["player", "dealer"].includes(this.phase) || !this.player?.uses) return [];
        const p = this.player,
            e = this.skill(p).effect,
            v = bjValue(p.hand).total;
        if (e === "steal" && this.phase === "player" && (["兔爷", "美美"].includes(p.name) && (v < 12 || v > 16) || p.name === "金角 & 银角" && (v < 11 || v > 17))) return [];
        if (e === "steal") return this.phase === "dealer" && (v < (p.name === "葡萄" ? 11 : 12) || v > (p.name === "葡萄" ? 17 : 16) || p.hand.length !== 2 || p.modified || bjValue(p.hand).soft) ? [] : this.publicHands().filter(x => x.p !== p);
        if (e === "press" && this.phase === "dealer" && v >= 17 && v <= 18 && this.deck.length) return this.publicHands().filter(x => x.h.status === "stand" && x.p.hands.length === 1 && !x.h.doubled && !x.h.split && this.value(x.h) >= 19 && this.value(x.h) <= 20);
        if (e === "risk" && this.phase === "dealer" && v >= 17 && v <= (p.name === "战虎" && p.lastDealer > 0 ? 19 : 18) && this.deck.length) {
            const a = this.publicHands().filter(x => x.h.status === "stand" && x.p.hands.length === 1 && !x.h.doubled && !x.h.split && this.canRisk(x.p, x.h));
            return p.name === "穷奇" ? a.sort((a, b) => b.h.bet - a.h.bet || a.p.i - b.p.i).slice(0, 1) : a
        }
        return []
    }
    // 現在のハンドの並び順で先頭・末尾・任意を規定。実物札IDを使って誤操作も検証。
    policyCards(hand, policy) {
        return !hand.length ? [] : policy === "first" ? [hand[0]] : policy === "last" ? [hand.at(-1)] : hand
    }
    // 元のカードが何であるかは判定しない。プレイヤー手番中のディーラーは常に2枚。
    resetTargets() {
        const p = this.player,
            rows = this.publicHands().filter(x => x.p !== p).map(x => ({
                ...x,
                count: x.h.hand.length,
                hidden: false
            }));
        if (this.phase === "player" && !this.revealed && this.insuranceClosed) rows.push({
            p: this.dealer,
            h: this.dealer.hands[0],
            j: 0,
            count: 2,
            hidden: true
        });
        if (p.name === "金角 & 银角" && this.phase === "dealer") {
            const red = this.round % 2 === 1;
            return rows.filter(x => x.h.hand.filter(c => "♥♦".includes(c.s) === red).length >= x.count / 2)
        }
        return rows
    }
    resetChoices() {
        const p = this.player,
            rows = this.resetTargets();
        if (this.phase === "player" && p.name === "穷大长") {
            const d = rows.find(x => x.hidden);
            return d ? rows.filter(x => !x.hidden).map(x => ({
                id: x.id,
                rows: [x, d],
                label: x.p.name + " とディーラー"
            })) : []
        }
        return rows.map(x => ({
            id: x.id ?? x.p.i + ":" + x.j,
            rows: [x],
            label: x.p.name + (x.p.hands.length > 1 ? " ハンド" + (x.j + 1) : "")
        }))
    }
    chaosChoices() {
        const rows = this.chaosTargets();
        return rows.flatMap((a, i) => rows.slice(i + 1).filter(b => a.p !== b.p).map(b => ({
            id: a.id + "|" + b.id,
            rows: [a, b],
            label: a.p.name + " と " + b.p.name
        })))
    }
    // 大博打はすべての公開ハンドが対象。バースト復活時の最大支払額も先に確保する。
    chaosTargets() {
        return this.seats.flatMap(i => {
            const p = this.players[i];
            return p.hands.flatMap((h, j) => p.active && ["play", "stand", "bust"].includes(h.status) && h.hand.length >= 2 ? [{
                p,
                h,
                j,
                id: i + ":" + j
            }] : [])
        })
    }
    // 予測と実行を分離し、防御者の能力は実際に攻撃が成立した時だけ消費する。
    canProtect(actor, x, kind) {
        if (!this.options.skills || x.p === actor || !x.p.uses || x.h.status === "bust") return false;
        const e = this.skill(x.p).effect;
        return e === "shield" || e === "anchor" && x.p.name === "狻猊" && ["chaos", "reset", "scramble"].includes(kind)
    }
    unprotected(actor, rows, kind) {
        return rows.filter(x => !this.canProtect(actor, x, kind))
    }
    protectRows(actor, rows, kind) {
        const blocked = rows.filter(x => this.canProtect(actor, x, kind)),
            safe = rows.filter(x => !blocked.includes(x));
        for (const p of new Set(blocked.map(x => x.p))) {
            for (const x of blocked.filter(y => y.p === p)) x.h.interference = "妨害防御";
            this.use(p, actor.name + " の妨害を防いだ！ 手札・役・賭け点を維持。");
            this.rule(p, "rule-bj-shield", "手札を守った！");
        }
        return safe
    }
    canChaos() {
        const rows = this.chaosTargets(),
            safe = this.unprotected(this.player, rows, "chaos");
        return rows.length >= 2 && (safe.length < 2 || this.liability() + safe.reduce((n, x) => n + x.h.bet * ((x.h.multiplier || 1) - x.h.reserve), 0) <= this.dealer.points)
    }
    // 任意交換は実物札IDで指定。位置制約を適用し、対象の伏せ札を参照しない。
    skillOwnCards() {
        if (!this.canSkill() || !["swap", "steal", "veil", "upswap", "invertCard"].includes(this.skill().effect)) return [];
        return this.policyCards(this.currentHand.hand, this.skill().ownPolicy).filter(c => this.skill().effect !== "invertCard" || c.r >= 2 && c.r <= 9).map(c => ({
            id: c.id,
            label: bjLabel(c)
        }))
    }
    // 未知の交換札については13種類を等確率と仮定した簡易評価。実際の山札は見ない。
    replacementChoices() {
        const h = this.currentHand;
        return this.skillOwnCards().map(c => {
            const index = h.hand.findIndex(x => x.id === c.id);
            let utility = 0;
            for (let r = 2; r <= 14; r++) {
                const hand = h.hand.slice();
                hand[index] = {
                    r
                };
                const n = bjValue(hand).total + (h.bonus || 0);
                utility += n > 21 ? -30 : n
            }
            return {
                ...c,
                utility
            }
        }).sort((a, b) => b.utility - a.utility)
    }
    // 対象選択とガイドは公開札のみで計算。指定した自分の札と各相手の任意の公開札の組合せ。
    skillTargetOptions(ownId = null) {
        if (!this.options.skills || !["player", "dealer"].includes(this.phase) || !this.player?.uses) return [];
        const p = this.player,
            e = this.skill(p).effect,
            h = this.currentHand,
            rows = this.skillTargets();
        const special = this.specialTargets(ownId);
        if (special !== null) return special;
        if (e === "risk" || e === "press") return rows.map(x => ({
            id: x.id,
            label: x.p.name + " · " + this.value(x.h) + "点 · " + (e === "press" ? "強制HIT" : "収支×2") + (p.name === "吐宝鼠" && this.phase === "dealer" ? " · 次札 " + bjLabel(this.deck.at(-1)) : ""),
            after: null,
            before: this.value(x.h)
        }));
        if (e !== "steal") return [];
        const sk = this.skill(p),
            own = this.policyCards(h.hand, sk.ownPolicy).filter(c => ownId === null || ownId === c.id);
        return own.flatMap(a => rows.flatMap(x => this.policyCards(x.h.hand, sk.targetPolicy).map(b => {
            const suffix = x.p.hands.length > 1 ? "・ハンド" + (x.j + 1) : "",
                before = this.value(x.h),
                protectedTarget = this.canProtect(p, x, "steal");
            const rawAfter = bjValue(h.hand.map(c => c.id === a.id ? b : c)).total + (h.bonus || 0),
                after = protectedTarget ? this.value(h) : rawAfter,
                targetAfter = protectedTarget ? before : bjValue(x.h.hand.map(c => c.id === b.id ? a : c)).total + (x.h.bonus || 0);
            return {
                id: x.id + ":" + b.id,
                ownId: a.id,
                rawAfter,
                protectedTarget,
                label: x.p.name + suffix + (protectedTarget ? "（防御で交換無効）" : "") + " · " + bjLabel(b) + " → 自分" + after + "点" + (after > 21 ? "（BUST）" : "") + " / 相手" + targetAfter + "点" + (targetAfter > 21 ? "（BUST）" : ""),
                after,
                before,
                targetAfter
            }
        }))).filter(t => this.phase !== "dealer" || t.rawAfter <= 18 && (p.name !== "葡萄" || t.targetAfter <= t.before))
    }
    specialTargets(ownId = null) {
        const p = this.player,
            sk = this.skill(),
            e = sk.effect,
            h = this.currentHand,
            v = bjValue(h.hand).total,
            label = c => bjLabel(c);
        if (e === "reset" && ["金角 & 银角", "八斤", "穷大长"].includes(p.name)) return this.resetChoices().filter(t => this.deck.length >= this.unprotected(p, t.rows, "reset").reduce((n, x) => n + x.count, 0)).map(({
            id,
            label
        }) => ({
            id,
            label
        }));
        if (e === "chaos" && this.phase === "dealer" && p.name === "穷大长") return this.chaosChoices().filter(t => this.liability() + this.unprotected(p, t.rows, "chaos").reduce((n, x) => n + x.h.bet * ((x.h.multiplier || 1) - x.h.reserve), 0) <= this.dealer.points).map(({
            id,
            label
        }) => ({
            id,
            label
        }));
        if (e === "risk" && this.phase === "player" && p.name === "战虎") return [17, 18].map(n => ({
            id: "goal" + n,
            label: n + "点で停止：" + (n === 17 ? "勝敗×2" : "勝利×2・敗北×1")
        }));
        const reveal = ["lookHit", "orderHit", "colorHit", "dealerLook"].includes(e) || e === "safeDraw" && ["福仔", "黄五"].includes(p.name) || e === "swap" && (sk.preview || sk.twoSwap || p.name === "流星" && this.phase === "dealer" && p.stars >= 2);
        const top = reveal && this.deck.length ? this.deck.at(-1) : null,
            second = reveal && this.deck.length >= 2 ? this.deck.at(-2) : null;
        if (e === "lookHit" || e === "orderHit") return [top, second].filter(Boolean).map((c, i) => ({
            id: "top" + i,
            label: i === 0 ? label(top) + " をHIT" : e === "lookHit" ? label(top) + " を底へ送る（次札は非公開）" : label(c) + " をHIT（順序反転）"
        }));
        if (e === "colorHit") return top ? [{
            id: "hit",
            label: ("♥♦".includes(top.s) ? "赤" : "黒") + "：追加HIT"
        }] : [];
        if (e === "dealerLook") return top ? [{
            id: "hit",
            label: label(top) + " をHIT"
        }, {
            id: "stay",
            label: "STAY " + v + "点"
        }] : [];
        if (e === "safeDraw" && ["福仔", "黄五"].includes(p.name)) return [top, second].filter(Boolean).map((c, i) => ({
            id: "top" + i,
            label: label(c) + " → " + bjValue(h.hand.concat(c)).total + "点"
        }));
        if (e === "swap" && (sk.twoSwap || p.name === "流星" && this.phase === "dealer" && p.stars >= 2 && second)) {
            return [top, second].filter(Boolean).map((c, i) => ({
                id: "top" + i,
                label: label(c) + (ownId ? " → " + bjValue(h.hand.map(x => x.id === ownId ? c : x)).total + "点" : "")
            }))
        }
        if (e === "swap" && sk.preview) return top ? [{
            id: "top0",
            label: "交換先 " + label(top) + (ownId ? " → " + bjValue(h.hand.map(x => x.id === ownId ? top : x)).total + "点" : "")
        }] : [];
        if (e === "swap" && p.name === "花椒" && this.phase === "player") return [{
            id: "top0",
            label: "通常引き直し"
        }, {
            id: "boost",
            label: "同マーク・17〜20なら+1してSTAY（交換先は非公開）"
        }];
        if (e === "safeDraw" && p.name === "七十七" && this.deck.length >= 2) return [{
            id: "normal",
            label: "7優先で引く"
        }, {
            id: "boost",
            label: "7採用後17〜20なら+1でSTAY"
        }];
        return null
    }
    // 比較点補正は能力ごとの条件・枚数に応じて変化。上限21に収める。
    skillBoost(p = this.player) {
        const v = bjValue(p.hand).total,
            n = p.hand.length,
            role = this.role(p),
            e = this.skill(p).effect;
        if (role === "player") {
            if (p.name === "黄五") return p.training >= 2 && v >= 18 && v <= 20 ? Math.min(2, 21 - v) : 0;
            if (p.name === "小山雀") return v >= 18 && v <= 20 ? Math.min(21 - v, p.hand.filter(c => c.s === "♥").length >= 2 ? 2 : 1) : 0;
            if (p.name === "盘湖") return n >= 3 && v >= 18 && v <= 20 ? Math.min(21 - v, new Set(p.hand.map(c => c.s)).size >= 3 ? 2 : 1) : 0;
            if (p.name === "七十七") return p.hand.some(c => c.r === 7) && v >= 14 && v <= 17 ? Math.min(20 - v, 3) : v >= 18 && v <= 20 ? 1 : 0;
            if (p.name === "巴陵君") return n >= 3 && v >= 17 && v <= 19 ? n >= 4 ? 2 : 1 : 0;
        } else if (p.name === "福仔") return n >= 3 && v >= 16 && v <= 19 ? n >= 4 && v >= 17 ? 2 : 1 : 0;
        return e === "boost2" ? n >= 3 && v >= (role === "dealer" ? 16 : 17) && v <= 19 ? 2 : 0 : e === "boost" ? v >= (role === "dealer" ? 17 : 18) && v <= (role === "dealer" ? 19 : 20) ? 1 : 0 : 0
    }
    canSkill() {
        if (!this.options.skills || !["player", "dealer"].includes(this.phase) || !this.player?.uses) return false;
        const p = this.player,
            e = this.skill(p).effect,
            v = bjValue(p.hand).total,
            h = this.currentHand;
        if (this.phase === "dealer" && this.deck.length && (this.mustDealerHit() || e === "stand16" && p.name === "小山雀" && v === 16 && this.forcedDealerHit && this.forcedDealerMin === 17)) return false;
        if (this.phase === "dealer" && this.forcedDealerHit && this.deck.length && ["boost", "boost2"].includes(e) && v + this.skillBoost(p) >= this.forcedDealerMin && v + this.skillBoost(p) <= 20) return false;
        if (e === "forceDealer" || e === "forceDealerLate") return this.phase === "player" && this.insuranceClosed && !this.revealed && !this.forcedDealerHit && this.deck.length > 0 && (e === "forceDealer" ? h.hand.length === 2 && !h.modified && !h.split && !bjValue(h.hand).soft && v >= 12 && v <= 16 && this.dealer.hand[0]?.r >= 10 : h.hand.length >= 3 && v >= 18 && v <= 20);
        if (e === "refresh2") return h.hand.length === 2 && !h.modified && !bjValue(h.hand).soft && v >= 12 && v <= 16 && this.deck.length >= 2;
        if (e === "safeDraw") return v >= 12 && v <= 16 && this.deck.length >= 2 && (p.name !== "福仔" || h.hand.length === 2 && !h.modified && !h.split && !bjValue(h.hand).soft);
        if (e === "lookHit") return v >= 12 && v <= 16 && this.deck.length >= 2 && (this.phase !== "dealer" || new Set(h.hand.map(c => c.s)).size >= 3);
        if (e === "orderHit") return v < 21 && this.deck.length >= 2;
        if (e === "colorHit") return v >= 17 && v <= 18 && this.deck.length > 0;
        if (e === "dealerLook") return v >= 16 && v <= 19 && this.deck.length > 0;
        if (e === "invertCard") return v >= 12 && v <= 16 && h.hand.some(c => c.r >= 2 && c.r <= 9);
        if (e === "press") return this.skillTargets().length > 0;
        if (e === "chaos") return this.phase === "dealer" && p.name === "穷大长" ? this.specialTargets().length > 0 : this.canChaos();
        if (e === "pact") return this.phase === "player" && p.status === "play" && p.hands.length === 1 && h.hand.length === 2 && !h.modified && !h.split && this.deck.length >= 2 && this.canRisk(p, h);
        if (e === "upswap" && p.name === "葡萄" && (v < 12 || v > 16)) return false;
        if (e === "veil" || e === "upswap") return this.phase === "player" && !this.revealed && this.insuranceClosed && p.hand.length >= 2;
        if (e === "scramble") return this.publicHands().length >= 2 && (p.name !== "八斤" || this.phase !== "player" || v >= 12 && v <= 16);
        if (e === "reset") {
            if (this.phase === "dealer" && (v < 17 || v > (p.name === "八斤" ? 20 : 19))) return false;
            const opts = this.specialTargets();
            return opts !== null ? opts.length > 0 : false
        }
        if (e === "boost" || e === "boost2") return this.skillBoost(p) > 0;
        if (e === "steal") return p.hand.length >= 2 && (this.skillTargetOptions().length > 0 || p.name === "美美" && v >= 12 && v <= 16 && this.deck.length > 0 && !this.publicHands().some(x => x.p !== p));
        if (e === "risk") return this.phase === "dealer" ? this.skillTargets().length > 0 : p.status === "play" && p.hands.length === 1 && h.hand.length === 2 && !h.modified && !h.split && !bjValue(h.hand).soft && v >= (p.name === "梼杌" && p.lastPlayer > 0 ? 11 : 12) && v <= (p.name === "核桃" ? 17 : 16) && (p.name !== "核桃" || "♥♦".includes(h.hand[0].s) === "♥♦".includes(h.hand[1].s)) && this.deck.length > 0 && this.canRisk(p, h);
        return e === "swap" ? v >= 12 && v <= 16 && this.deck.length >= (this.skill().twoSwap ? 2 : 1) && (p.name !== "大发" || h.hand.length === 2 && !h.modified && !h.split && !bjValue(h.hand).soft) : e === "peek" ? this.phase === "player" && this.deck.length > 0 && (p.name !== "二两" || v <= 16) && (p.name !== "帝江" || h.hand.length >= 3 && this.deck.length >= 2) : e === "boost" ? v >= (this.phase === "dealer" ? 17 : 18) && v <= (this.phase === "dealer" ? 19 : 20) : e === "stand16" ? p.name === "大发" ? v >= 15 && v <= 16 : v === 16 : e === "hit17" ? v >= 17 && v <= (p.name === "夹竹桃" && p.lastDealer < 0 ? 19 : 18) && this.deck.length > 0 : false
    }
    // 交換による21超過は即バースト。確定済みの手は再開せず、バースト回避系は通常のヒットのみ。
    resolveChangedHand(p, h, kind) {
        h.modified = true;
        h.peek = null;
        h.interference = kind;
        if (this.value(h) > 21) {
            h.status = "bust";
            h.reserve = 0;
            this.rule(p, "rule-bj-bust", this.value(h) + "点。札の変化でバースト！")
        } else if (h.status === "play" && this.value(h) === 21) h.status = "stand"
    }
    finishInterference(p) {
        if (this.phase === "player" && p.status !== "play") this.advancePlayer(p.i);
        else if (this.phase === "dealer" && this.value(p) > 21) this.settle();
        return true
    }
    activate(targetId = null, ownId = null) {
        if (!this.canSkill()) return false;
        const p = this.player,
            e = this.skill(p).effect,
            h = this.currentHand;
        // 選択式能力に対して未選択・別ハンド・存在しない実物札IDを拒否。回数は消費しない。
        const selectable = ["swap", "steal", "veil", "upswap", "invertCard"].includes(e) ? this.policyCards(h.hand, this.skill(p).ownPolicy) : [];
        if (ownId === null && selectable.length === 1 && this.skill(p).ownPolicy !== "any") ownId = selectable[0].id;
        const ownIndex = selectable.some(c => c.id === ownId) ? h.hand.findIndex(c => c.id === ownId) : -1;
        if (["swap", "steal", "veil", "upswap", "invertCard"].includes(e) && ownIndex < 0) return false;
        const opts = this.specialTargets(ownId);
        if (opts !== null) {
            if (targetId === null && opts.length === 1) targetId = opts[0].id;
            if (targetId === null && e === "safeDraw" && p.name === "七十七") targetId = "normal";
            if (targetId === null && e === "risk" && p.name === "战虎" && this.phase === "player") targetId = "goal17";
            if (!opts.some(x => x.id === targetId)) return false;
        }
        if (e === "invertCard") {
            const c = h.hand[ownIndex];
            if (c.r < 2 || c.r > 9) return false;
            c.bjOverride = Math.min(10, 14 - c.r);
            h.modified = true;
            this.use(p, bjLabel(c) + " の計算値を " + c.bjOverride + " に変更！");
            this.afterDraw(p, false);
            return true
        }
        if (["lookHit", "orderHit", "colorHit", "dealerLook"].includes(e)) {
            if (targetId === "stay") {
                this.use(p, "次札を確認してSTAY");
                return this.endTurn(p)
            }
            if (targetId === "top1") {
                const a = this.deck.pop();
                if (e === "lookHit") this.deck.unshift(a);
                else this.deck.splice(this.deck.length - 1, 0, a)
            }
            this.use(p, "次札を確認してHIT！");
            return this.drawOne(p, e === "colorHit")
        }
        // 強制HITはディーラーの公開後、通常の停止点に達したときだけ消化する。
        if (e === "forceDealer" || e === "forceDealerLate") {
            this.forcedDealerHit = true;
            this.forcedDealerMin = e === "forceDealer" ? 17 : 20;
            this.use(p, "自分は即ステイ。ディーラーが" + this.forcedDealerMin + "〜20点なら強制HITを予約！");
            return this.endTurn(p)
        }
        if (e === "refresh2") {
            this.discard.push(...h.hand);
            h.hand = [this.deck.pop(), this.deck.pop()];
            h.modified = true;
            h.peek = null;
            h.interference = "2枚引き直し";
            this.use(p, "初手2枚を引き直した。" + this.value(h) + "点。");
            return true
        }
        if (e === "safeDraw") {
            const a = this.deck.pop(),
                b = this.deck.pop(),
                va = bjValue([...h.hand, a]).total,
                vb = bjValue([...h.hand, b]).total;
            const sevenA = p.name === "七十七" && a.r === 7 && va <= 21,
                sevenB = p.name === "七十七" && b.r === 7 && vb <= 21,
                takeA = ["福仔", "黄五"].includes(p.name) ? targetId === "top0" : sevenA !== sevenB ? sevenA : va <= 21 && (vb > 21 || va >= vb) || va > 21 && vb > 21 && va <= vb,
                chosen = takeA ? a : b;
            if (p.name === "福仔") this.deck.unshift(takeA ? b : a);
            else if (p.name === "黄五") {
                this.deck.push(takeA ? b : a);
                this.note("山札先頭に " + bjLabel(takeA ? b : a) + " を戻した。")
            } else this.discard.push(takeA ? b : a);
            h.hand.push(chosen);
            h.peek = null;
            this.use(p, bjLabel(a) + "・" + bjLabel(b) + " から " + bjLabel(chosen) + " を採用。");
            if (p.name === "七十七" && chosen.r === 7 && targetId === "boost" && bjValue(h.hand).total >= 17 && bjValue(h.hand).total <= 20) {
                h.bonus = 1;
                h.modified = true;
                return this.endTurn(p)
            }
            this.afterDraw(p, false);
            return true
        }
        if (e === "press") {
            const t = this.skillTargets().find(x => x.id === targetId);
            if (!t) return false;
            const c = this.deck.pop();
            t.h.hand.push(c);
            this.use(p, t.p.name + " に " + bjLabel(c) + " の強制HIT！");
            this.resolveChangedHand(t.p, t.h, "強制HIT済");
            return true
        }
        // 全員の公開札を物理的に混ぜる。復活・BJ消滅を含む。ハンド枚数/賭け点/倍率は維持。
        if (e === "chaos") {
            const raw = this.phase === "dealer" && p.name === "穷大长" ? this.chaosChoices().find(t => t.id === targetId).rows : this.chaosTargets();
            this.use(p, raw.length + "ハンドの大博打！ BUSTもBLACK JACKも巻き込む。");
            const rows = this.protectRows(p, raw, "chaos");
            if (rows.length < 2) {
                this.note("防御によりシャッフル対象が不足。");
                return true
            }
            const pool = rows.flatMap(x => x.h.hand);
            for (let i = pool.length - 1; i > 0; i--) {
                const j = Math.floor(this.rng() * (i + 1));
                [pool[i], pool[j]] = [pool[j], pool[i]]
            }
            for (const x of rows) {
                const old = x.h.status,
                    natural = bjNatural(x.h),
                    count = x.h.hand.length;
                x.h.hand = pool.splice(0, count);
                x.h.modified = true;
                x.h.peek = null;
                x.h.interference = "大博打で再配牌";
                const v = this.value(x.h);
                if (v > 21) {
                    x.h.status = "bust";
                    x.h.reserve = 0;
                    if (old !== "bust") this.rule(x.p, "rule-bj-bust", v + "点。大博打でバースト！")
                } else {
                    x.h.status = old === "play" && v < 21 ? "play" : "stand";
                    x.h.reserve = x.h.multiplier || 1;
                    if (old === "bust") {
                        x.h.interference = "BUSTから復活";
                        this.rule(x.p, "rule-bj-revive", v + "点に復活！ ステイ扱いで勝負に復帰。")
                    } else if (natural) {
                        x.h.interference = "BJ消滅";
                        this.rule(x.p, "rule-bj-broken", "BLACK JACKが崩れた！ 現在" + v + "点。")
                    }
                }
            }
            return this.finishInterference(p)
        }
        // 契約成立判定は発動後だけ山札を検索。事前には残り札の種類を公開しない。
        if (e === "pact") {
            const candidates = this.deck.filter(c => c.r >= 11),
                successDraw = candidates.length >= 2;
            let revealed = [];
            h.multiplier = 2;
            h.reserve = 2;
            h.pactWinOnly = true;
            h.modified = true;
            h.peek = null;
            if (successDraw) {
                const pulled = [];
                for (let k = 0; k < 3 && candidates.length; k++) {
                    const i = Math.floor(this.rng() * candidates.length),
                        c = candidates.splice(i, 1)[0];
                    pulled.push(c);
                    this.deck.splice(this.deck.findIndex(x => x.id === c.id), 1)
                }
                revealed = pulled.map(bjLabel);
                const ace = pulled.find(c => c.r === 14),
                    face = pulled.find(c => c.r >= 11 && c.r <= 13),
                    chosen = ace && face ? [ace, face] : pulled.slice(0, 2);
                this.discard.push(...h.hand, ...pulled.filter(c => !chosen.includes(c)));
                h.hand = chosen
            }
            const success = successDraw && bjValue(h.hand).total === 21;
            h.interference = success ? "契約成立・勝利×2" : "契約失敗";
            this.use(p, (revealed.length ? "候補 " + revealed.join("・") + "：" : "対象札が2枚未満：") + (success ? "Aと絵札を引き寄せ、契約成立！ 通常21で勝利×2。" : "契約失敗！ 賭け点を失う。"));
            if (success) {
                this.rule(p, "rule-bj-pact", "A＋絵札！ 通常21・勝利×2");
                return this.endTurn(p)
            }
            h.status = "failed";
            h.reserve = 0;
            this.rule(p, "rule-bj-pact-fail", "契約失敗。賭け点を失います。");
            return this.finishInterference(p)
        }
        if (e === "upswap") {
            const d = this.dealer,
                h = this.currentHand,
                a = h.hand[ownIndex],
                b = d.hand[0];
            if (this.canProtect(p, {
                    p: d,
                    h: d.hands[0]
                }, "upswap")) {
                this.use(p, "ディーラー公開札との交換を試みた！");
                this.protectRows(p, [{
                    p: d,
                    h: d.hands[0]
                }], "upswap");
                return true
            }
            h.hand[ownIndex] = b;
            d.hand[0] = a;
            d.modified = true;
            d.peek = null;
            d.hands[0].interference = "公開札交換済";
            this.use(p, "ディーラー公開札と " + bjLabel(a) + " ↔ " + bjLabel(b) + " を交換！ 伏せ札はそのまま。");
            this.resolveChangedHand(p, h, "公開札交換済");
            return this.finishInterference(p)
        }
        // 強制再配牌：対象全員の手札を先に捨て、同じ枚数を山札から配り直す。部分実行しない。
        if (e === "reset") {
            const raw = this.resetChoices().find(x => x.id === targetId)?.rows || [],
                safe = this.unprotected(p, raw, "reset"),
                count = safe.reduce((n, x) => n + x.count, 0);
            if (!raw.length || this.deck.length < count || safe.some(x => x.h.hand.length !== x.count)) return false;
            this.use(p, raw.length + "ハンドを対象に強制再配牌を試みた！");
            const rows = this.protectRows(p, raw, "reset");
            for (const x of rows) {
                this.discard.push(...x.h.hand);
                x.h.hand = [];
                x.h.peek = null
            }
            for (const x of rows)
                for (let k = 0; k < x.count; k++) x.h.hand.push(this.deck.pop());
            this.note(rows.length + "ハンド・合計" + count + "枚を強制再配牌。");
            for (const x of rows) {
                if (x.hidden) {
                    x.h.modified = true;
                    x.h.interference = "全札引き直し済";
                    x.h.peek = null
                } else this.resolveChangedHand(x.p, x.h, "全札引き直し済")
            }
            return this.finishInterference(p)
        }
        // 黄四：公開済みの手札から選び、伏せ札の中身は発動前に見ない。保険/BJ先読みの確定結果は維持。
        if (e === "veil") {
            const h = this.currentHand,
                d = this.dealer;
            if (this.canProtect(p, {
                    p: d,
                    h: d.hands[0]
                }, "veil")) {
                this.use(p, "ディーラー伏せ札との交換を試みた！");
                this.protectRows(p, [{
                    p: d,
                    h: d.hands[0]
                }], "veil");
                return true
            }
            if (!d.hand[1]) return false;
            const a = h.hand[ownIndex];
            h.hand[ownIndex] = d.hand[1];
            d.hand[1] = a;
            d.modified = true;
            d.peek = null;
            d.hands[0].interference = "伏せ札変化";
            this.use(p, "ディーラーの伏せ札を中身を確認せずすり替えた。新しい伏せ札は非公開。");
            this.resolveChangedHand(p, h, "すり替え済");
            return this.finishInterference(p)
        }
        // プレイヤー全員の公開札を回す。ランダム順で一周移動するため同じ札は戻らない。
        if (e === "scramble") {
            const raw = this.publicHands();
            this.use(p, raw.length + "ハンドの最後の公開札を強制シャッフル！");
            const rows = this.protectRows(p, raw, "scramble");
            if (rows.length < 2) {
                this.note("防御によりシャッフル対象が不足。");
                return true
            }
            if (p.name === "巴赫") rows.sort((a, b) => a.p.i - b.p.i || a.j - b.j);
            else
                for (let i = rows.length - 1; i > 0; i--) {
                    const j = Math.floor(this.rng() * (i + 1));
                    [rows[i], rows[j]] = [rows[j], rows[i]]
                }
            const cards = rows.map(x => x.h.hand.at(-1));
            rows.forEach((x, i) => {
                x.h.hand[x.h.hand.length - 1] = cards[(i + 1) % cards.length]
            });
            for (const x of rows) this.resolveChangedHand(x.p, x.h, "シャッフル済");
            return this.finishInterference(p)
        }
        if (e === "steal") {
            if (p.name === "美美" && !this.publicHands().some(x => x.p !== p) && this.deck.length) {
                const a = h.hand[ownIndex],
                    b = this.deck.pop();
                h.hand[ownIndex] = b;
                this.discard.push(a);
                h.modified = true;
                this.use(p, "他P対象なし：山札と交換");
                this.afterDraw(p, false);
                return true
            }
            if (!this.skillTargetOptions(ownId).some(x => x.id === targetId)) return false;
            const t = this.skillTargets().find(x => this.policyCards(x.h.hand, this.skill(p).targetPolicy).some(c => x.id + ":" + c.id === targetId));
            if (!t) return false;
            if (this.canProtect(p, t, "steal")) {
                this.use(p, t.p.name + " との札交換を試みた！");
                this.protectRows(p, [t], "steal");
                return true
            }
            const targetIndex = t.h.hand.findIndex(c => t.id + ":" + c.id === targetId);
            const a = h.hand[ownIndex],
                b = t.h.hand[targetIndex];
            h.hand[ownIndex] = b;
            t.h.hand[targetIndex] = a;
            this.use(p, t.p.name + (t.p.hands.length > 1 ? " ハンド" + (t.j + 1) : "") + "と " + bjLabel(a) + " ↔ " + bjLabel(b) + " を交換！");
            this.resolveChangedHand(t.p, t.h, "すり替え済");
            if (this.phase === "dealer") {
                h.modified = true;
                h.peek = null;
                h.interference = "すり替え済";
                if (this.value(h) > 21) {
                    h.status = "bust";
                    this.rule(p, "rule-bj-bust", this.value(h) + "点。札の変化でバースト！")
                }
            } else this.resolveChangedHand(p, h, "すり替え済");
            return this.finishInterference(p)
        }
        if (e === "risk") {
            if (this.phase === "dealer") {
                const t = this.skillTargets().find(x => x.id === targetId);
                if (!t) return false;
                t.h.multiplier = 2;
                t.h.reserve = 2;
                this.use(p, t.p.name + "との収支×2！ 代償として17〜18点から追加ヒット。");
                return this.drawOne(p, false)
            }
            const h = this.currentHand;
            h.multiplier = 2;
            h.reserve = 2;
            h.riskRun = true;
            h.riskGoal = targetId === "goal18" ? 18 : 17;
            h.pactWinOnly = h.riskGoal === 18;
            h.modified = true;
            this.use(p, "今局のこのハンドは収支×2！ 17点以上まで強制ヒット、到達したら即ステイ。");
            return this.value(h) >= h.riskGoal ? this.endTurn(p) : this.drawOne(p, false)
        }
        if (e === "peek") {
            p.peek = {
                ...this.deck.at(-1)
            };
            if (p.name === "帝江") p.peek.second = {
                ...this.deck.at(-2)
            };
            this.use(p, "次の札を自分だけ確認。");
            return true
        }
        if (e === "swap") {
            const a = h.hand[ownIndex],
                dual = this.skill().twoSwap || p.name === "流星" && this.phase === "dealer" && p.stars >= 2 && this.deck.length >= 2;
            let b = this.deck.pop();
            if (dual) {
                const c = this.deck.pop();
                if (targetId === "top1") {
                    this.deck.unshift(b);
                    b = c
                } else this.deck.unshift(c);
                if (p.name === "流星") p.stars = 0
            }
            if (p.name === "花椒" && this.phase === "player") this.deck.unshift(a);
            else this.discard.push(a);
            if (p.name === "翔太" && this.phase === "dealer" && a.r === b.r && this.deck.length) {
                this.discard.push(b);
                b = this.deck.pop()
            }
            h.hand[ownIndex] = b;
            h.peek = null;
            h.modified = true;
            h.interference = "引き直し済";
            if (p.name === "桃桃") h.winCost = 1;
            this.use(p, bjLabel(a) + " → " + bjLabel(b) + " に引き直した。");
            const v = bjValue(h.hand).total;
            if (targetId === "boost" && p.name === "花椒" && a.s === b.s && v >= 17 && v <= 20) {
                h.bonus = 1;
                return this.endTurn(p)
            }
            if (p.name === "大发" && this.phase === "player" && v >= 17 && v <= 21) return this.endTurn(p);
            this.afterDraw(p, false);
            return true
        }
        if (e === "boost" || e === "boost2") {
            p.bonus = this.skillBoost(p);
            if (p.name === "黄五" && this.phase === "player") p.training = 0;
            p.modified = true;
            this.use(p, "比較点+" + p.bonus + "でステイ。");
            return this.endTurn(p)
        }
        if (e === "stand16") {
            if (p.name === "小山雀") {
                p.bonus = 1;
                p.modified = true;
            }
            if (p.name === "大发") p.hands[0].earlyGuard = true;
            this.use(p, this.value(p) + "点でステイ。");
            return this.endTurn(p)
        }
        if (e === "hit17") {
            this.use(p, "追加のヒット！");
            if (p.name === "核桃") {
                const c = this.deck.pop();
                h.hand.push(c);
                const v = bjValue(h.hand).total;
                if (c.r === 2 && v <= 21) {
                    h.bonus = Math.min(1, 21 - v);
                    h.modified = true;
                    return this.endTurn(p)
                }
                this.afterDraw(p, false);
                return true
            }
            return this.drawOne(p, false)
        }
        return false
    }
    cancelForcedDealerHitIfEmpty() {
        if (this.forcedDealerHit && !this.deck.length) {
            this.forcedDealerHit = false;
            this.forcedDealerMin = 17;
            this.note("山札切れのため、ディーラーの強制HIT予約を解除。")
        }
    }
    hit() {
        if (!this.canHit()) return false;
        if (this.phase === "dealer" && this.mustDealerHit()) {
            this.forcedDealerHit = false;
            this.forcedDealerMin = 17;
            this.rule(this.dealer, "rule-bj-forced", "強制HIT！ " + this.value(this.dealer) + "点から追加で1枚。")
        }
        return this.drawOne(this.player, false)
    }
    double(n = this.doubleOptions().at(-1)) {
        if (!this.doubleOptions().includes(n)) return false;
        const p = this.player;
        p.bet += n;
        this.currentHand.doubled = true;
        this.rule(p, "rule-bj-double", "ダブルダウン：+" + n + "点（合計" + p.bet + "点）。1枚だけ追加。");
        return this.drawOne(p, true)
    }
    drawOne(p, forceStand) {
        if (!this.deck.length) return this.endTurn(p);
        const old = bjValue(p.hand).total,
            c = this.deck.pop();
        p.hand.push(c);
        if (this.options.skills && p.uses && p.name === "翔太" && this.phase === "player" && !forceStand && old >= 12 && old <= 16 && c.r === 7 && bjValue(p.hand).total <= 21) {
            p.bonus = Math.min(1, 21 - bjValue(p.hand).total);
            p.modified = true;
            this.use(p, "7を引いて比較点+1！");
            return this.endTurn(p)
        }
        p.peek = null;
        if (this.phase === "dealer") this.cancelForcedDealerHitIfEmpty();
        this.note(p.name + "：ヒット。");
        this.afterDraw(p, forceStand);
        return true
    }
    afterDraw(p, forceStand) {
        const v = bjValue(p.hand).total;
        // 猫猫泪：失敗札は捨て札へ。1局1回を消費してから再判定し、再バーストやダブルの終了条件も維持。
        if (v > 21 && this.options.skills && p.uses > 0 && this.skill(p).effect === "retry" && p.hand.length >= 3 && this.deck.length && (this.phase !== "dealer" || v <= (p.name === "梼杌" ? 24 : 23)) && (p.name !== "梼杌" || p.lastDealer < 0)) {
            const failed = p.hand.pop();
            this.discard.push(failed);
            const replacement = this.deck.pop();
            p.hand.push(replacement);
            p.peek = null;
            p.modified = true;
            this.use(p, v + "点でBUST！ " + bjLabel(failed) + " → " + bjLabel(replacement) + " に引き直し（" + bjValue(p.hand).total + "点）。");
            return this.afterDraw(p, forceStand)
        }
        if (v > 21 && this.options.skills && p.uses && this.skill(p).effect === "rescue" && v <= (this.phase === "dealer" ? 22 : ["骷髅猫", "夹竹桃"].includes(p.name) ? 24 : 23) && p.hand.length >= 3 && (p.name !== "夹竹桃" || p.lastPlayer < 0)) {
            const c = p.hand.pop();
            this.discard.push(c);
            p.modified = true;
            this.use(p, "バースト回避！ " + bjLabel(c) + " を捨てた。");
            this.endTurn(p);
            return
        }
        if (v > 21) {
            p.status = "bust";
            p.hands[p.handIndex].reserve = 0;
            this.rule(p, "rule-bj-bust", v + "点。21を超えた！");
            if (this.phase === "dealer") this.settle();
            else this.advancePlayer(p.i);
            return
        }
        if (forceStand || this.phase === "player" && (v === 21 || this.currentHand.riskRun && v >= (this.currentHand.riskGoal || 17) || this.currentHand.riskRun && !this.deck.length)) this.endTurn(p)
    }
    stand() {
        if (!this.canStand()) return false;
        return this.endTurn(this.player)
    }
    endTurn(p) {
        p.status = this.value(p) > 21 ? "bust" : "stand";
        p.peek = null;
        this.note(p.name + "：ステイ " + this.value(p) + "。");
        if (this.phase === "dealer") this.settle();
        else this.advancePlayer(p.i);
        return true
    }
    settle() {
        if (this.phase === "result") return false;
        this.revealed = true;
        const d = this.dealer,
            dv = this.value(d),
            dn = bjNatural(d);
        let dealerDelta = 0;
        const de = this.skill(d).effect,
            normal = this.seats.flatMap(i => this.players[i].hands.map((h, j) => ({
                p: this.players[i],
                h,
                j
            }))).filter(x => !bjNatural(x.h) && x.h.status === "stand" && !x.h.split && !x.h.doubled && x.h.multiplier === 1 && this.value(x.h) <= 21),
            lowest = a => a.slice().sort((a, b) => a.h.bet - b.h.bet || a.p.i - b.p.i || a.j - b.j)[0]?.h;
        let special = null;
        if (this.options.skills && d.uses && !dn) {
            if (de === "truthGuard" && [19, 20].includes(dv)) special = normal.filter(x => this.value(x.h) === 21).sort((a, b) => b.h.bet - a.h.bet || a.p.i - b.p.i)[0]?.h;
            if (de === "singleBoost" && dv >= 17 && dv <= 19) special = lowest(normal);
            if (de === "tieWin" && dv >= 17 && dv <= 20) special = lowest(normal.filter(x => this.value(x.h) === dv));
            if (d.name === "混沌" && dv > 21) special = lowest(normal);
        }
        const rows = [];
        for (const i of this.seats) {
            const p = this.players[i];
            let sum = 0;
            const details = [];
            for (const [index, h] of p.hands.entries()) {
                const v = this.value(h),
                    natural = bjNatural(h);
                let result = 0,
                    why = "引き分け";
                if (h.status === "surrender") {
                    result = -h.bet / 2;
                    why = "サレンダー"
                } else if (h.status === "failed") {
                    result = -h.bet;
                    why = "契約失敗"
                } else if (v > 21) {
                    result = -h.bet;
                    why = "バースト"
                } else if (dn && !natural) {
                    result = -h.bet;
                    why = "ディーラーBJ";
                    if (this.options.skills && p.uses > 0) {
                        const e = this.skill(p).effect;
                        if (e === "bjGuard") {
                            result = -Math.floor(h.bet / 2);
                            why = "BJ厄払い・半減";
                            this.use(p, "ディーラーBJによる損失を半減！")
                        } else if (e === "bjParry" && h.hand.length === 2 && v >= 18 && v <= 20) {
                            result = 0;
                            why = "BJ看破・引き分け";
                            this.use(p, "ディーラーBJを看破！ 18〜20から引き分けに。")
                        }
                    }
                } else if (natural && !dn) {
                    result = h.bet * 1.5;
                    why = "ブラックジャック"
                } else if (natural && dn) {
                    why = "双方BJ"
                } else if (dv > 21 || v > dv) {
                    result = h.bet;
                    why = dv > 21 ? "ディーラーのバースト" : "勝利"
                } else if (v < dv) {
                    result = -h.bet;
                    why = "敗北"
                }
                if (h === special && d.uses) {
                    if (de === "truthGuard") {
                        result = dv === 20 ? 0 : Math.ceil(result / 2);
                        if (dv === 19) result = Math.floor(h.bet / 2);
                        why = "真実の判定"
                    } else if (de === "singleBoost") {
                        const n = Math.min(21, dv + 2);
                        result = v > n ? h.bet : v < n ? -h.bet : 0;
                        why = "桃の恩恵・比較点" + n
                    } else if (de === "tieWin") {
                        result = -h.bet;
                        why = "冥界の判定"
                    } else if (d.name === "混沌") {
                        result = Math.max(0, result - 1);
                        why = "静かな防壁"
                    }
                    this.use(d, why)
                }
                if (!["surrender", "failed"].includes(h.status) && this.options.skills && !natural && !dn && v <= 21 && dv <= 21 && Math.abs(v - dv) === 1) {
                    const q = result < 0 ? p : result > 0 ? d : null;
                    if (q?.uses) {
                        const e = this.skill(q).effect;
                        if (e === "push" || e === "shield" && !(q === d && q.name === "混沌") || e === "bjParry" && q === p && v === 20 && dv === 21) {
                            this.use(q, "1点差の敗北を引き分けに！");
                            result = 0;
                            why = "能力で引き分け"
                        } else if (e === "bjGuard" && q === p) {
                            this.use(p, "1点差の敗北で損失半減！");
                            result = -Math.floor(h.bet / 2);
                            why = "厄払い・半減"
                        }
                    }
                }
                if (result > 0 && !natural && !dn && v <= 21 && dv >= 18 && dv <= 19 && v - dv === 2 && this.options.skills && d.uses > 0 && this.skill(d).effect === "judge") {
                    this.use(d, "2点差の敗北を引き分けに！");
                    result = 0;
                    why = "正義の秤・引き分け"
                }
                if (result < 0 && why === "敗北" && this.options.skills && p.uses > 0 && this.skill(p).effect === "anchor" && h.status === "stand" && v >= 18 && v <= 20) {
                    this.use(p, "通常敗北の損失を1点軽減。");
                    result = Math.min(0, result + (p.name === "谢兰兰" && dv - v === 1 ? 2 : 1));
                    why = "防壁・損失軽減"
                }
                if (this.options.skills && !natural && !dn && !h.split && !h.doubled && h.multiplier === 1) {
                    const pe = this.skill(p).effect,
                        de = this.skill(d).effect;
                    if (result < 0 && p.uses > 0) {
                        const loss = pe === "lossGuard" && h.status === "stand" && v >= 18 && v <= 20 && why === "敗北" && dv - v <= 2 ? 1 : pe === "bustGuard" && why === "バースト" && v >= 24 ? 1 : 0;
                        if (loss) {
                            result = Math.min(0, result + loss);
                            why = "固有能力・損失軽減";
                            this.use(p, "損失を" + loss + "点軽減。")
                        }
                    }
                    if (result > 0 && d.uses > 0 && d.status === "stand" && dv <= 21 && v <= 21) {
                        const loss = de === "lossGuard" && dv >= 18 && dv <= 20 && v - dv <= 2 ? 1 : de === "wideGuard" && dv >= 17 && dv <= 19 && v - dv >= 2 ? 2 : de === "smallGuard" && dv === 17 ? v === 18 ? result : this.seats.some(j => this.players[j].hands.some(x => !x.split && !x.doubled && x.multiplier === 1 && !bjNatural(x) && x.status === "stand" && this.value(x) === 18)) ? 0 : 1 : 0;
                        if (loss) {
                            result = Math.max(0, result - loss);
                            why = "ディーラー能力・損失軽減";
                            this.use(d, "損失を" + Math.min(loss, h.bet) + "点軽減。")
                        }
                    }
                }
                if (result > 0 && !natural && !dn && v <= 21 && d.hands[0].earlyGuard) {
                    d.hands[0].earlyGuard = false;
                    result = Math.max(0, result - 1);
                    why = "厳格な判断・損失軽減";
                }
                if (h.multiplier > 1) {
                    result *= h.pactWinOnly && result <= 0 ? 1 : h.multiplier;
                    why += h.pactWinOnly ? "（契約・勝利のみ×2）" : "（収支×" + h.multiplier + "）"
                }
                if (h.winCost && result > 0) result = Math.max(0, result - h.winCost);
                h.delta = result;
                h.outcome = why;
                h.peek = null;
                sum += result;
                details.push({
                    hand: index + 1,
                    result,
                    why,
                    total: v,
                    bet: h.bet,
                    multiplier: h.multiplier || 1
                })
            }
            p.insuranceDelta = p.insurance ? (dn ? p.insurance * 2 : -p.insurance) : 0;
            sum += p.insuranceDelta;
            p.delta = sum;
            p.lastPlayer = p.hands.reduce((n, h) => n + h.delta, 0);
            if (this.options.skills && p.name === "黄五" && p.hands.some(h => h.status === "stand" && !h.modified && !h.split && !h.doubled && bjValue(h.hand).total >= 18 && bjValue(h.hand).total <= 20)) p.training = Math.min(2, p.training + 1);
            p.points += sum;
            dealerDelta -= sum;
            p.outcome = p.hands.length === 1 ? details[0].why : "2ハンド精算";
            rows.push({
                i,
                result: sum,
                why: p.outcome,
                total: details[0].total,
                hands: details,
                insurance: p.insurance,
                insuranceDelta: p.insuranceDelta
            })
        }
        if (this.options.skills && d.name === "流星" && d.uses && d.status === "stand" && !dn && dv <= 21) d.stars = Math.min(2, d.stars + 1);
        d.lastDealer = dealerDelta;
        d.points += dealerDelta;
        d.delta = dealerDelta;
        d.outcome = dv > 21 ? "バースト・精算" : "精算";
        d.peek = null;
        this.forcedDealerHit = false;
        this.forcedDealerMin = 17;
        this.phase = "result";
        this.last = {
            round: this.round,
            dealer: d.i,
            dealerTotal: dv,
            rows,
            points: this.players.map(p => p.points)
        };
        this.history.push(this.last);
        this.note("第" + this.round + "局終了。" + d.name + " の収支 " + (dealerDelta >= 0 ? "+" : "") + dealerDelta + "点。");
        const winners = this.players.filter(p => p.delta > 0).map(p => p.i);
        this.events.push({
            kind: "bj-round",
            actor: d.i,
            message: "局の精算"
        });
        globalThis.GameStats?.end(this, this.round, this.players, winners, this.finished, {
            dealer: d.name,
            participants: this.seats.length,
            splits: rows.filter(r => r.hands.length > 1).length,
            insurance: rows.filter(r => r.insurance > 0).length,
            surrenders: rows.flatMap(r => r.hands).filter(h => h.why === "サレンダー").length,
            doubles: this.seats.flatMap(i => this.players[i].hands).filter(h => h.doubled).length,
            riskHands: rows.flatMap(r => r.hands).filter(h => h.multiplier > 1).length,
            interferenceHands: this.players.flatMap(p => p.hands).filter(h => h.interference).length
        });
        return true
    }
    // ディーラーの停止・追加HITを公開ハンドの収支で比較。13ランク等確率の近似で、山札を参照しない。
    dealerEstimatedResult(total) {
        return this.publicHands().reduce((sum, x) => {
            const v = this.value(x.h),
                stake = x.h.bet * (x.h.multiplier || 1);
            return sum + (total > 21 || v > total ? -stake : v < total ? stake : 0)
        }, 0)
    }
    dealerExpectedNormal(total, soft, memo = new Map()) {
        if (total >= 17) return this.dealerEstimatedResult(total);
        const key = total + ":" + soft;
        if (memo.has(key)) return memo.get(key);
        let sum = 0;
        for (let r = 2; r <= 14; r++) {
            let t = total + (r === 14 ? 11 : Math.min(r, 10)),
                a = Number(soft) + Number(r === 14);
            while (t > 21 && a) {
                t -= 10;
                a--
            }
            sum += this.dealerExpectedNormal(t, a > 0, memo)
        }
        const result = sum / 13;
        memo.set(key, result);
        return result
    }
    dealerHitExpected() {
        const p = this.dealer;
        let sum = 0;
        const memo = new Map();
        for (let r = 2; r <= 14; r++) {
            const x = bjValue([...p.hand, {
                r
            }]);
            sum += this.dealerExpectedNormal(x.total, x.soft, memo)
        }
        return sum / 13
    }
    // 公開情報だけで基本判断。インシュランスは伏せ札を予測せず見送る。
    playerPlan() {
        const p = this.player,
            v = bjValue(p.hand),
            up = this.dealer.hand[0]?.r ?? 10,
            n = up === 14 ? 11 : Math.min(up, 10);
        if (v.total <= 11) return "hit";
        if (v.soft) return v.total <= 17 || v.total === 18 && n >= 9 ? "hit" : "stand";
        return v.total >= 17 || v.total >= 13 && n >= 2 && n <= 6 || v.total === 12 && n >= 4 && n <= 6 ? "stand" : "hit"
    }
    splitPlan() {
        if (!this.canSplit()) return false;
        const r = this.player.hand[0].r,
            u = this.dealer.hand[0].r;
        return r === 14 || r === 8 || [2, 3, 7].includes(r) && u <= 7 || r === 6 && u <= 6 || r === 9 && u <= 9 && u !== 7
    }
    surrenderPlan() {
        if (!this.canSurrender()) return false;
        const v = bjValue(this.player.hand),
            u = this.dealer.hand[0].r;
        return !v.soft && (v.total === 16 && u >= 9 || v.total === 15 && u >= 10 && u !== 14)
    }
    publicAdvice() {
        const p = this.player,
            out = [],
            add = (kind, label, reason) => out.push({
                kind,
                label,
                reason
            });
        if (this.phase === "bet") {
            for (const n of this.betOptions()) add("bet" + n, n + "点を賭ける", n === 2 ? "まだ配牌前なので、少額でおやつを守る選択。" : "勝敗でおやつが大きく動きます。");
            return out
        }
        if (this.phase === "insurance") {
            const opts = this.insuranceOptions(),
                pub = this.insurancePublic,
                favorable = pub && pub.tens * 3 > pub.unknown;
            for (const n of favorable ? opts.slice().reverse() : opts) add("insurance" + n, n ? "保険 " + n + "点" : "保険を見送る", n ? (pub ? "公開札から未公開" + pub.tens + "枚の10点札／" + pub.unknown + "枚。" : "") + "BJなら利益2倍、違えば保険料を失います。" : "伏せ札は不明。追加負担を避けます。");
            return out
        }
        if (!["player", "dealer"].includes(this.phase)) return out;
        const v = bjValue(p.hand),
            hit = this.canHit(),
            stand = this.canStand(),
            dbl = this.doubleOptions(),
            skill = this.canSkill();
        const riskRun = this.phase === "player" && this.currentHand.riskRun;
        const retry = this.options.skills && p.uses > 0 && this.skill(p).effect === "retry" ? (this.phase === "dealer" ? " 22〜23なら1回引き直せます。" : " バースト時は1回引き直せます（再バーストは負け）。") : "";
        const hitReason = (this.phase === "dealer" ? (this.mustDealerHit() ? "強制HITの予約あり。" + this.forcedDealerMin + "〜20点から1枚追加します。" : "16以下は通常ヒットが必要です。") : "現在の合計 " + v.total + "。追加札の内容は不明です。") + retry + (riskRun ? " 収支×2：17点以上までヒット必須。" : ""),
            standReason = this.phase === "dealer" ? "17以上は通常ステイです。" : "今の比較点を維持し、バーストを避けます。";
        if (this.splitPlan()) add("split", "スプリット", "同じ数字を分け、2ハンドで勝負する候補です。");
        if (this.surrenderPlan()) add("surrender", "サレンダー", "不利な合計のとき、損失を賭け点の半分に抑えます。");
        if (this.phase === "player" && dbl.length && [10, 11].includes(v.total) && !v.soft && this.dealer.hand[0]?.r !== 14 && (v.total === 11 || this.dealer.hand[0]?.r <= 9)) add("double", "ダブルダウン", "有利な合計でも1枚しか引けないため追加は最大" + dbl.at(-1) + "点。");
        const effect = this.skill(p).effect,
            targets = skill && ["steal", "risk", "press"].includes(effect) ? this.skillTargetOptions() : [];
        const favorable = targets.slice().sort((a, b) => Number(a.after > 21) - Number(b.after > 21) || (b.after ?? 0) - (a.after ?? 0) || (a.targetAfter ?? 0) - (b.targetAfter ?? 0));
        const bestSwap = effect === "swap" || effect === "veil" ? this.replacementChoices()[0] : null;
        const up = this.dealer.hand[0],
            upChoices = skill && effect === "upswap" ? this.skillOwnCards().map(c => ({
                label: c.label,
                total: bjValue(p.hand.map(x => x.id === c.id ? up : x)).total
            })).sort((a, b) => Number(a.total > 21) - Number(b.total > 21) || b.total - a.total) : [];
        const chaosRows = skill && effect === "chaos" ? this.chaosTargets() : [];
        const resetCount = skill && effect === "reset" ? Math.max(0, ...this.resetChoices().map(t => this.unprotected(p, t.rows, "reset").reduce((n, x) => n + x.count, 0))) : 0;
        const skillReason = () => this.skill(p).desc + (chaosRows.length ? " 対象" + chaosRows.length + "ハンド（BUST " + chaosRows.filter(x => x.h.status === "bust").length + "、BJ " + chaosRows.filter(x => bjNatural(x.h)).length + "）。新しい札は不明。" : upChoices.length ? " 公開札との交換候補：" + upChoices.map(x => x.label + " → " + x.total + "点").join("／") + "。" : resetCount ? " 対象の合計" + resetCount + "枚を引き直す（新しい札は不明）。" : favorable.length ? " 対象候補：" + favorable.slice(0, 3).map(t => (t.ownId ? bjLabel(p.hand.find(c => c.id === t.ownId)) + " ↔ " : "") + t.label).join("／") + (favorable.length > 3 ? " ほか" : "") : bestSwap ? " 引き直す候補：" + bestSwap.label + "（実際の交換札は不明）。" : "");
        if (skill && ((effect === "boost" && v.total >= 18 || effect === "boost2") || effect === "steal" && targets.some(t => t.after <= 21 && t.after > v.total))) add("skill", this.skill(p).name, skillReason());
        if (hit && (!stand || this.playerPlan() === "hit")) {
            add("hit", "ヒット", hitReason);
            if (stand) add("stand", "ステイ", standReason)
        } else {
            if (stand) add("stand", "ステイ", standReason);
            if (hit) add("hit", "ヒット", hitReason)
        }
        if (dbl.length && !out.some(x => x.kind === "double")) add("double", "ダブルダウン", "1〜" + dbl.at(-1) + "点追加し、1枚だけ引きます。");
        if (this.canSplit() && !out.some(x => x.kind === "split")) add("split", "スプリット", "同額を追加して2組を独立に精算します。");
        if (this.canSurrender() && !out.some(x => x.kind === "surrender")) add("surrender", "サレンダー", "最初の2枚で降り、半額を失います。");
        if (skill && !out.some(x => x.kind === "skill")) add("skill", this.skill(p).name, skillReason());
        return out
    }
    cpu() {
        if (this.phase === "bet") {
            const a = this.betOptions();
            return this.bet(a.length > 1 && this.player.points >= 40 ? a[1] : a[0])
        }
        if (this.phase === "insurance") {
            const pub = this.insurancePublic;
            return this.insure(pub && pub.tens * 3 > pub.unknown ? this.insuranceOptions().at(-1) : 0)
        }
        if (!["player", "dealer"].includes(this.phase)) return false;
        const p = this.player,
            v = bjValue(p.hand).total,
            e = this.skill(p).effect;
        if (this.canSkill()) {
            if (e === "forceDealer" || e === "forceDealerLate") return this.activate();
            if (e === "safeDraw") {
                const a = this.specialTargets();
                if (a && ["福仔", "黄五"].includes(p.name)) {
                    const t = a.map((x, i) => ({
                        x,
                        v: bjValue(p.hand.concat(this.deck.at(-1 - i))).total
                    })).sort((a, b) => Number(a.v > 21) - Number(b.v > 21) || (a.v > 21 ? a.v - b.v : b.v - a.v))[0];
                    return this.activate(t.x.id)
                }
                return this.activate()
            }
            if (e === "refresh2") return this.activate();
            if (["lookHit", "orderHit", "colorHit", "dealerLook"].includes(e)) {
                const a = this.specialTargets(),
                    t = this.deck.at(-1),
                    n = bjValue(p.hand.concat(t)).total;
                if (e === "dealerLook") return this.activate(n <= 21 && n > v ? "hit" : "stay");
                if (e === "colorHit") {
                    if (this.dealerHitExpected() > this.dealerEstimatedResult(v)) return this.activate("hit")
                } else if (e === "lookHit") return this.activate(n > 21 ? "top1" : "top0");
                else return this.activate(n > 21 && bjValue(p.hand.concat(this.deck.at(-2))).total <= 21 ? "top1" : "top0")
            }
            if (e === "invertCard") {
                const a = this.skillOwnCards().map(x => ({
                    x,
                    v: bjValue(p.hand.map(c => c.id === x.id ? {
                        ...c,
                        bjOverride: Math.min(10, 14 - c.r)
                    } : c)).total
                })).filter(x => x.v <= 21 && x.v > v).sort((a, b) => b.v - a.v);
                if (a.length) return this.activate(null, a[0].x.id)
            }
            if (e === "press") {
                const t = this.skillTargetOptions().sort((a, b) => b.before - a.before)[0];
                if (t) return this.activate(t.id)
            }
            if (e === "chaos") {
                const rows = this.chaosTargets(),
                    busts = rows.filter(x => x.h.status === "bust").length,
                    naturals = rows.filter(x => bjNatural(x.h)).length;
                if (this.phase === "dealer" ? naturals > 0 || busts === 0 && rows.some(x => this.value(x.h) >= Math.max(19, v)) : v <= 15 && (naturals > 0 || rows.some(x => x.p !== p && this.value(x.h) >= 19))) return this.activate(this.specialTargets()?.[0]?.id ?? null)
            }
            if (e === "pact" && !bjValue(p.hand).soft && v >= 12 && v <= 16 && this.dealer.hand[0]?.r >= 7) return this.activate();
            if (e === "upswap") {
                const up = this.dealer.hand[0],
                    choice = this.skillOwnCards().map(c => ({
                        id: c.id,
                        total: bjValue(p.hand.map(x => x.id === c.id ? up : x)).total
                    })).filter(x => x.total <= 21 && x.total > v).sort((a, b) => b.total - a.total)[0];
                if (choice) return this.activate(null, choice.id)
            }
            if (e === "veil" && v <= 16 && p.hand.some(c => bjValue([c]).total <= 6)) return this.activate(null, this.replacementChoices()[0]?.id);
            if (e === "swap" && v >= 14 && v <= 16) {
                const own = this.replacementChoices()[0]?.id,
                    opts = this.specialTargets(own);
                if (opts) {
                    if (p.name === "花椒" && this.phase === "player") return this.activate("boost", own);
                    const t = opts.map((x, i) => ({
                        x,
                        v: bjValue(p.hand.map(c => c.id === own ? this.deck.at(x.id === "top1" ? -2 : -1) : c)).total
                    })).filter(z => z.v <= 21 && z.v >= v).sort((a, b) => b.v - a.v || Number(b.x.id === "boost") - Number(a.x.id === "boost"))[0];
                    if (t) return this.activate(t.x.id, own)
                } else return this.activate(null, own)
            }
            if (e === "scramble" && (this.phase === "dealer" ? this.publicHands().some(x => this.value(x.h) >= 18) : v <= 16)) return this.activate();
            if (e === "reset" && (this.phase === "dealer" ? this.publicHands().some(x => this.value(x.h) >= Math.max(18, v)) : this.publicHands().some(x => x.p !== p && this.value(x.h) >= 18) || this.dealer.hand[0]?.r >= 10)) {
                const t = this.specialTargets()?.[0];
                if (t) return this.activate(t.id)
            }
            if (e === "steal") {
                const choices = this.skillTargetOptions().filter(t => !t.protectedTarget && t.after <= 21 && t.after > this.value(p)).sort((a, b) => b.after - a.after || a.targetAfter - b.targetAfter || b.before - a.before);
                if (choices.length) return this.activate(choices[0].id, choices[0].ownId);
                if (p.name === "美美" && !this.publicHands().some(x => x.p !== p)) return this.activate(null, p.hand.at(-1).id)
            }
            if (e === "risk") {
                if (this.phase === "dealer") {
                    const target = this.skillTargetOptions().filter(t => t.before >= v).sort((a, b) => b.before - a.before)[0];
                    if (target && (bjValue(p.hand).soft || v === 17 && this.publicHands().every(x => this.value(x.h) >= 17)) && (!this.skill().preview || bjValue(p.hand.concat(this.deck.at(-1))).total <= 21)) return this.activate(target.id)
                } else if (v <= 14 && p.points >= this.committed(p) + p.bet * 2 && this.playerPlan() === "hit") return this.activate(p.name === "战虎" ? "goal18" : null)
            }
            if (e === "boost" || e === "boost2" || e === "peek" && (p.name === "帝江" || v >= 12 && v <= 16) || e === "stand16" && this.dealerEstimatedResult(v) >= this.dealerHitExpected() || e === "hit17" && this.dealerHitExpected() > this.dealerEstimatedResult(v)) return this.activate()
        }
        if (this.phase === "dealer") return this.canHit() ? this.hit() : this.stand();
        if (!this.canStand() && this.canHit()) return this.hit();
        if (p.peek) return this.canHit() && bjValue([...p.hand, p.peek]).total <= 21 ? this.hit() : this.stand();
        if (this.splitPlan()) return this.split();
        if (this.surrenderPlan()) return this.surrender();
        if (this.canDouble() && v === 11 && this.dealer.hand[0].r !== 14) return this.double();
        return this.canHit() && this.playerPlan() === "hit" ? this.hit() : this.stand()
    }
}