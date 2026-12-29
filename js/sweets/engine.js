"use strict";
// 彩菓つなぎ：カードは一意のIDを持つ。山札・場・手札の移動のみで状態を更新する。
const CT_COLORS = {
    berry: {
        name: "苺",
        mark: "●"
    },
    citrus: {
        name: "柚子",
        mark: "◆"
    },
    matcha: {
        name: "抹茶",
        mark: "✿"
    },
    grape: {
        name: "葡萄",
        mark: "✦"
    }
};
const CT_KEYS = Object.keys(CT_COLORS);
const CT_ACTIONS = {
    skip: "お休み",
    reverse: "折り返し",
    draw2: "おかわり",
    share: "おすそ分け",
    wild: "彩替え",
    burst: "満腹"
};
const CT_RULES = {
    stack: false,
    multi: false,
    run: false,
    five: false,
    exchange: false,
    noFinish: false,
    freeBurst: false
};

function ctShuffle(a, r) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

function ctDeck() {
    const a = [];
    const add = (color, kind, num = null) => a.push({
        id: a.length + 1,
        color,
        kind,
        num
    });
    for (const c of CT_KEYS) {
        for (let n = 0; n <= 8; n++)
            for (let k = 0; k < (n === 0 ? 1 : 2); k++) add(c, "number", n);
        for (const kind of ["skip", "reverse", "draw2", "share"])
            for (let k = 0; k < 2; k++) add(c, kind)
    }
    for (let i = 0; i < 4; i++) add(null, "wild");
    for (let i = 0; i < 3; i++) add(null, "burst");
    return a
}
const ctLabel = c => c.kind === "number" ? CT_COLORS[c.color].name + c.num : (c.color ? CT_COLORS[c.color].name + " " : "") + CT_ACTIONS[c.kind];
const ctDebt = c => c.kind === "draw2" ? 2 : c.kind === "burst" ? 3 : 0;
class SweetsGame {
    constructor(names, {
        humans = 1,
        rounds = 3,
        rng = Math.random,
        skills = true,
        bonds = true,
        rules = {}
    } = {}) {
        if (names.length < 2 || names.length > 8 || new Set(names).size !== names.length || names.some(n => !CT_SKILLS[n])) throw Error("2〜8体の神獣を選択");
        this.rng = rng;
        this.rules = {
            ...CT_RULES,
            ...rules
        };
        this.skills = skills;
        this.bonds = skills && bonds;
        this.rounds = Math.max(1, Math.min(9, rounds));
        this.round = 0;
        this.events = [];
        this.history = [];
        this.logs = [];
        this.players = names.map((name, i) => ({
            i,
            name,
            human: i < humans,
            points: 0,
            uses: skills ? skillMaxUses(CT_SKILLS[name]) : 0,
            seen: new Set(),
            hand: []
        }));
        this.pairs = this.bonds ? BOND_PAIRS.filter(b => b.names.every(n => names.includes(n))).map(b => ({
            ...b,
            used: false,
            remaining: Object.fromEntries(b.names.map(n => [n, 1]))
        })) : [];
        if (this.pairs.some(b => b.id === "knight")) this.players.find(p => p.name === "壮壮").uses++;
        globalThis.GameStats?.start(this, "sweets", this.players, this.rounds, {
            skills: this.skills,
            bonds: this.bonds,
            humans,
            ...this.rules
        });
        this.startRound()
    }
    get player() {
        return this.players[this.turn]
    }
    get top() {
        return this.discard.at(-1)
    }
    get finished() {
        return this.phase === "result" && this.round === this.rounds
    }
    next(i = this.turn, step = 1) {
        return (i + this.direction * step + this.players.length * 10) % this.players.length
    }
    log(text, kind = "info", i = null) {
        this.logs.push({
            round: this.round,
            text,
            kind,
            i
        });
        if (this.logs.length > 500) this.logs.shift()
    }
    event(p, title, message, kind = "skill") {
        this.events.push({
            i: p.i,
            name: p.name,
            title,
            message,
            kind
        });
        this.log(p.name + " · " + title + "： " + message, kind, p.i);
        globalThis.GameStats?.event(this, p.name, title, kind === "rule" ? "rule" : undefined)
    }
    startRound() {
        this.round++;
        this.phase = "play";
        this.deck = ctShuffle(ctDeck(), this.rng);
        this.discard = [];
        this.direction = 1;
        this.debt = 0;
        this.debtFrom = null;
        this.lock = null;
        this.lockAt = 0;
        this.extraSeat = null;
        this.silence = null;
        this.drawn = null;
        this.skillUsed = false;
        this.turnCount = 0;
        this.stalls = 0;
        this.winner = null;
        this.last = null;
        for (const p of this.players) {
            if (this.skills) {
                if (this.round === 1) skillClock(CT_SKILLS[p.name], p, 1);
                else p.uses = skillRoundUses(CT_SKILLS[p.name], p, this.round, true)
            }
            if (p.name === "小山雀") p.seen.clear();
            p.hand = [];
            p.colors = new Set();
            p.numbers = new Set();
            p.streak = 0;
            p.skillFired = false;
            p.attacked = false;
            p.drew = false;
            p.symbol = false;
            p.protected = false;
            p.dark = false;
            p.turnSerial = 0;
            p.darkUntilTurn = 0;
            p.fiveOrReverse = false;
            p.intel = "";
            p.intelCards = [];
            p.intelTarget = null;
            p.intelAt = -1;
            p.directShield = false;
            p.training = 0;
            p.sequence3 = false;
            p.firstDraw = false;
            p.extraReady = false
        }
        globalThis.GameStats?.begin(this, this.round, this.players);
        if (this.skills)
            for (const p of this.players)
                if (skillReportRecovery(this, p, CT_SKILLS[p.name])) this.log(p.name + " · " + CT_SKILLS[p.name].name + " が1回復", "info");
        for (let k = 0; k < 6; k++)
            for (const p of this.players) p.hand.push(this.deck.pop());
        const j = this.deck.findIndex(c => c.kind === "number");
        this.discard.push(this.deck.splice(j, 1)[0]);
        this.color = this.top.color;
        this.turn = this.round === 1 ? Math.floor(this.rng() * this.players.length) : (this.round - 1) % this.players.length;
        this.log("第" + this.round + "局開始・" + CT_COLORS[this.color].name + " " + this.top.num);
        this.begin(this.turn);
        const duo = this.players.find(p => p.name === "金角 & 银角");
        if (duo && this.skills && this.round > 1) this.event(duo, (this.round % 2 ? "金角" : "银角") + "に交代", this.round % 2 ? "数字札の自由出し" : "数字札の交換");
    }
    nextRound() {
        if (this.phase !== "result" || this.finished) return false;
        this.startRound();
        return true
    }
    refill() {
        if (!this.deck.length && this.discard.length > 1) {
            const top = this.discard.pop();
            this.deck = ctShuffle(this.discard, this.rng);
            this.discard = [top];
            this.log("捨て札を混ぜて山札に戻した")
        }
    }
    attackDraw(p, n) {
        if (this.canAuto(p, "shield") && p.name === "壮壮" && !p.directShield && n) {
            p.directShield = true;
            n--;
            this.spend(p, "能力の追加ドローを1枚軽減")
        }
        return this.take(p, n)
    }
    take(p, n) {
        const cards = [];
        for (let k = 0; k < n; k++) {
            this.refill();
            if (!this.deck.length) break;
            const c = this.deck.pop();
            p.hand.push(c);
            cards.push(c)
        }
        return cards
    }
    bottom(p, cs) {
        for (const c of cs) {
            const ix = p.hand.indexOf(c);
            if (ix >= 0) {
                p.hand.splice(ix, 1);
                this.deck.unshift(c)
            }
        }
    }
    // 新連携の独立した個人発動回数。成立していない組は消費できない。
    extraBondUse(p, id, msg) {
        const b = this.pairs.find(b => b.id === id && b.remaining[p.name] > 0);
        if (!b) return false;
        b.remaining[p.name]--;
        this.event(p, b.title, msg);
        return true
    }
    begin(i) {
        this.turn = i;
        this.drawn = null;
        this.skillUsed = false;
        const p = this.player;
        p.turnSerial++;
        if (p.name === "小山雀") {
            p.intelCards = [];
            p.intel = "";
            p.intelTarget = null
        }
        if (p.turnSerial >= p.darkUntilTurn) p.dark = false;
        const q = this.players[this.next(i)];
        if (q.hand.length <= 3 && this.extraBondUse(p, "watchBird", q.name + " の手札を確認（内容は非公開）")) {
            p.intel = q.name + " の手札";
            p.intelCards = p.name === "小山雀" ? ctShuffle(q.hand.slice(), this.rng).slice(0, 3) : p.name === "葡萄" ? [] : q.hand.slice();
            if (p.name === "葡萄") p.intel = q.name + " ：" + CT_KEYS.map(k => CT_COLORS[k].name + " " + q.hand.filter(c => c.color === k).length + "枚").join(" / ") + " / 記号 " + q.hand.filter(c => c.kind !== "number").length + "枚";
            p.intelTarget = q.i;
            p.intelAt = this.turnCount
        }
    }
    setNext(i) {
        this.turnCount++;
        if (this.lock !== null && this.turnCount - this.lockAt >= this.players.length) this.lock = null;
        if (this.stalls >= this.players.length || this.turnCount >= 420) {
            const min = Math.min(...this.players.map(p => p.hand.length));
            this.endRound(this.players.find(p => p.hand.length === min).i, true);
            return
        }
        this.begin(i)
    }
    matches(c) {
        return !c.color || c.color === this.color || (c.kind === this.top.kind && (c.kind !== "number" || c.num === this.top.num))
    }
    getSkill(p = this.player) {
        return CT_SKILLS[p.name]
    }
    canAuto(p, e) {
        return this.skills && p.uses > 0 && this.getSkill(p).when === "auto" && this.getSkill(p).effect === e
    }
    spend(p, msg) {
        spendSkillUse(p);
        p.skillFired = true;
        this.event(p, this.getSkill(p).name, msg)
    }
    // 枚数・組み合わせ・場札・ドロー累積・上がり条件を一箇所で検証する。
    legal(ids, {
        force = false,
        sequence = false
    } = {}) {
        if (this.phase !== "play" || !Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) return false;
        const p = this.player,
            cs = ids.map(id => p.hand.find(c => c.id === id));
        if (cs.some(c => !c) || ids.length > 4) return false;
        const first = cs[0],
            last = cs.at(-1);
        if (this.extraSeat === p.i && (ids.length !== 1 || first.kind !== "number")) return false;
        if (this.drawn !== null && (ids.length !== 1 || ids[0] !== this.drawn || ctDebt(first))) return false;
        if (this.rules.noFinish && p.hand.length === ids.length && cs.some(c => c.kind !== "number")) return false;
        if (this.debt > 0) {
            if (!this.rules.stack || cs.some(c => !ctDebt(c))) return false;
            if (cs.length > 1 && (!this.rules.multi || cs.some(c => c.kind !== first.kind))) return false;
            return true
        }
        if (this.silence === p.i && cs.some(c => !["number", "wild"].includes(c.kind))) return false;
        if (this.lock !== null && cs.some(c => c.kind !== "number" || c.num !== this.lock)) return false;
        if (!force && !this.matches(first)) return false;
        if (cs.some(c => c.kind === "burst") && !this.rules.freeBurst && p.hand.some(c => c.color === this.color)) return false;
        if (cs.length === 1) return true;
        if (cs.some(c => !c.color)) return false;
        const numbers = cs.every(c => c.kind === "number"),
            same = cs.every(c => c.kind === first.kind && c.num === first.num);
        if (this.rules.multi && same) return true;
        if (!numbers || cs.some(c => c.color !== first.color)) return false;
        const step = cs[1].num - first.num;
        if ((this.rules.run || sequence) && ((step === 1 || step === -1) && cs.every((c, i) => c.num === first.num + i * step))) return true;
        return this.rules.five && cs.length === 2 && (first.num + last.num === 5 || Math.abs(first.num - last.num) === 5)
    }
    play(ids, {
        color = null,
        target = null,
        declared = false,
        force = false,
        sequence = false
    } = {}) {
        if (!this.legal(ids, {
                force,
                sequence
            })) return false;
        const p = this.player,
            cs = ids.map(id => p.hand.find(c => c.id === id)),
            last = cs.at(-1),
            extra = this.extraSeat === p.i;
        if (!last.color && !CT_KEYS.includes(color)) return false;
        if (!(extra && p.name === "梼杌") && this.rules.exchange && last.kind === "number" && last.num === 7 && p.hand.length > ids.length && (!this.players[target] || target === p.i)) return false;
        this.extraSeat = null;
        for (const c of cs) {
            p.hand.splice(p.hand.indexOf(c), 1);
            this.discard.push(c);
            if (c.kind === "number") {
                p.colors.add(c.color);
                p.numbers.add(c.num);
                if (this.skills && p.name === "黄五" && c.num === 4 && !force) p.training = Math.min(2, p.training + 1);
                if (c.num === 5) p.fiveOrReverse = true
            } else {
                p.symbol = true;
                if (c.kind === "reverse") p.fiveOrReverse = true
            }
        }
        this.color = last.color || color;
        this.last = {
            i: p.i,
            cards: cs.map(c => c.id)
        };
        this.stalls = 0;
        p.streak = last.kind === "number" ? p.streak + 1 : 0;
        this.log(p.name + "： " + cs.map(ctLabel).join("・"), "play", p.i);
        if (this.silence === p.i) this.silence = null;
        if (!p.hand.length) {
            this.endRound(p.i);
            return true
        }
        // 宣言は出札後、交換などによって残り枚数が変わる前に行う。
        if (p.hand.length === 1) {
            if (declared) this.event(p, "あと1枚！", "上がりまであと一歩", "rule");
            else {
                const n = this.take(p, 2).length;
                this.event(p, "宣言忘れ", n + "枚引く", "rule")
            }
        }
        let next = this.next(p.i);
        if (this.skills && p.name === "梼杌" && p.uses && !extra && p.extraReady && last.kind === "number" && !force && !sequence) {
            this.spend(p, "修練の追加手番！");
            p.extraReady = false;
            next = p.i;
            this.extraSeat = p.i
        } else if (this.skills && p.name === "梼杌" && p.streak >= 3 && !force && !sequence) p.extraReady = true;
        if (!extra && last.kind === "number" && last.num !== 0 && last.num !== 7 && p.colors.size >= 3 && this.players.length >= 3 && this.extraBondUse(p, "primal", "手番の向きを反転！")) {
            this.direction *= -1;
            next = this.next(p.i)
        }
        if (last.kind === "reverse") {
            if (cs.length % 2) {
                this.direction *= -1;
                next = this.next(p.i);
                this.event(p, "折り返し", "手番の向きが反転", "rule")
            }
            if (this.players.length === 2 && cs.length % 2) next = p.i
        }
        if (last.kind === "skip") {
            for (let k = 0; k < cs.length; k++) {
                const q = this.players[next];
                if (this.canAuto(q, "skipGuard")) {
                    this.spend(q, "お休みを無効化");
                    break
                }
                if (this.extraBondUse(q, "snakeDragon", "お休みを無効化")) break;
                this.log(q.name + " はお休み", "rule", q.i);
                next = this.next(next)
            }
            this.event(p, "お休み", cs.length + "人分の手番を飛ばす", "rule")
        }
        if (last.kind === "share") {
            const q = this.players[next];
            let amount = cs.length;
            if (amount && this.extraBondUse(q, "fruit", "おすそ分けを1枚軽減")) amount--;
            const n = this.take(q, amount).length;
            q.attacked = true;
            this.event(p, "おすそ分け", q.name + " が" + n + "枚引く（手番はそのまま）", "rule")
        }
        if (ctDebt(last)) {
            this.debt += cs.reduce((a, c) => a + ctDebt(c), 0);
            this.debtFrom = p.i;
            this.event(p, "追加ドロー", "次の手番に " + this.debt + " 枚", "rule");
            if (!this.rules.stack) {
                this.acceptDebt(next);
                next = this.next(next)
            }
        }
        if (!(extra && p.name === "梼杌") && !ctDebt(last) && this.rules.exchange && last.kind === "number" && last.num === 7) {
            const q = this.players[target];
            [p.hand, q.hand] = [q.hand, p.hand];
            this.event(p, "7の交換", q.name + " と手札を交換", "rule")
        }
        if (!(extra && p.name === "梼杌") && this.rules.exchange && last.kind === "number" && last.num === 0) {
            const old = this.players.map(q => q.hand);
            for (const q of this.players) this.players[this.next(q.i)].hand = old[q.i];
            this.event(p, "0の回覧", "全員の手札が回った", "rule")
        }
        if (!extra && !force && last.kind === "number" && last.num === this.getSkill(p).rank && this.canAuto(p, "extra")) {
            this.spend(p, "数字札のみの追加手番");
            next = p.i;
            this.extraSeat = p.i
        }
        if (last.kind === "number") {
            if (!extra && last.num >= 1 && last.num <= 6 && p.colors.has("berry") && p.colors.has("grape") && next !== p.i && this.extraBondUse(p, "snakeBloom", "続けて自分の手番")) next = p.i;
            const weak = p.hand.filter(c => c.kind === "number").sort((a, b) => a.num - b.num)[0];
            if (p.numbers.size >= 3 && p.hand.length >= 3 && weak && this.extraBondUse(p, "yellowBro", "数字札1枚を山札の底へ")) this.bottom(p, [weak]);
            const q = this.players[this.next(p.i)];
            if (p.streak >= 3 && this.extraBondUse(p, "chaos48", q.name + " が1枚引く")) {
                this.attackDraw(q, 1);
                q.attacked = true
            }
            if (last.num === 8 && q.hand.length <= 2 && this.extraBondUse(p, "tigerRabbit", q.name + " が1枚引く")) {
                this.attackDraw(q, 1);
                q.attacked = true
            }
        }
        this.setNext(next);
        return true
    }
    acceptDebt(i = this.turn) {
        if (!this.debt) return false;
        const p = this.players[i],
            s = this.getSkill(p),
            from = this.players[this.debtFrom];
        let n = this.debt;
        p.attacked = true;
        p.streak = 0;
        if (this.canAuto(p, "shield") && (p.name !== "骷髅猫" || n >= 4)) {
            const cut = Math.min(n, s.amount);
            n -= cut;
            p.protected = true;
            this.spend(p, cut + "枚軽減")
        }
        if (this.canAuto(p, "dark") && n >= 3 && !p.dark) {
            const cut = Math.min(3, n);
            n -= cut;
            p.protected = true;
            const shorter = this.pairs.some(b => b.id === "knight");
            p.dark = !shorter;
            p.darkUntilTurn = p.turnSerial + (shorter ? 0 : 2);
            this.spend(p, cut + "枚軽減" + (shorter ? "・壮壮の支援で即時回復" : "・次の自手番まで黒化"))
        }
        if (this.canAuto(p, "reflect") && from && from !== p) {
            const cut = Math.min(n, 2);
            n -= cut;
            this.attackDraw(from, cut);
            p.protected = true;
            this.spend(p, from.name + " に" + cut + "枚返す")
        }
        if (this.canAuto(p, "retaliate") && from && from !== p && this.debt >= 3) {
            this.attackDraw(from, 2);
            this.spend(p, from.name + " も2枚引く")
        }
        if (n >= 2 && this.extraBondUse(p, "cheer", "追加ドローを1枚軽減")) {
            n--;
            p.protected = true
        }
        if (n > 0 && this.extraBondUse(p, "justice48", "追加ドローを" + Math.min(2, n) + "枚軽減")) {
            n = Math.max(0, n - 2);
            p.protected = true
        }
        const got = this.take(p, n).length;
        this.log(p.name + " が" + got + "枚引く・手番終了", "draw", i);
        this.debt = 0;
        this.debtFrom = null;
        return true
    }
    canPreviewDraw() {
        const p = this.player;
        return this.phase === "play" && this.skills && p.name === "福仔" && p.uses && !p.firstDraw && !this.debt && this.drawn === null && this.deck.length > 0
    }
    draw() {
        if (this.phase !== "play" || this.drawn !== null) return false;
        const p = this.player;
        if (this.debt) {
            this.extraSeat = null;
            this.acceptDebt();
            this.stalls = 0;
            this.setNext(this.next());
            return true
        }
        this.lock = null;
        p.drew = true;
        p.streak = 0;
        p.extraReady = false;
        let c = this.take(p, 1)[0];
        if (p.name === "福仔") p.firstDraw = true;
        if (!c) {
            this.extraSeat = null;
            this.stalls++;
            if (this.silence === p.i) this.silence = null;
            this.log(p.name + " は山札がなくパス");
            this.setNext(this.next());
            return true
        }
        this.stalls = 0;
        this.drawn = c.id;
        this.log(p.name + " が1枚引く", "draw", p.i);
        if (!this.legal([this.drawn]) && !this.canDrawGuard()) this.pass();
        return true
    }
    canDrawGuard() {
        const p = this.player,
            c = p.hand.find(c => c.id === this.drawn);
        return this.skills && p.name === "狻猊" && p.uses && !this.skillUsed && c?.kind === "number" && !this.legal([c.id]) && this.deck.some(x => x.kind === "number" && this.matches(x))
    }
    pass() {
        if (this.phase !== "play" || this.drawn === null) return false;
        if (this.silence === this.turn) this.silence = null;
        this.extraSeat = null;
        this.setNext(this.next());
        return true
    }
    skillAvailable() {
        const p = this.player,
            s = this.getSkill(p);
        if (this.phase !== "play" || !this.skills || !p.uses || this.skillUsed || (this.drawn !== null && !this.canDrawGuard()) || this.debt || this.extraSeat === p.i && s.effect !== "drawGuard" || s.when !== "active") return false;
        return this.skillChoices().length > 0
    }
    // 対象・選択札・色を含む合法な発動候補を生成。UIとCPUで共用。
    skillChoices() {
        const p = this.player,
            s = this.getSkill(p),
            hand = p.hand,
            num = hand.filter(c => c.kind === "number"),
            others = this.players.filter(q => q !== p),
            h = hand.length,
            one = cs => cs.map(c => ({
                ids: [c.id]
            })),
            target = qs => qs.map(q => ({
                target: q.i
            })),
            colors = CT_KEYS.map(color => ({
                color
            })),
            pairs = cs => cs.flatMap((c, i) => cs.slice(i + 1).map(d => ({
                ids: [c.id, d.id]
            })));
        const canForce = cs => one(cs.filter(c => this.legal([c.id], {
            force: true
        })));
        switch (s.effect) {
            case "drawGuard":
                return this.canDrawGuard() ? [{}] : [];
            case "training":
                return h >= 4 && p.training >= 2 ? one(num) : [];
            case "eat":
                return h >= 5 ? one(num.filter(c => c.num <= 2)) : [];
            case "eatHigh":
                return h >= 4 ? one(num.filter(c => c.num >= 6 && c.num <= 8)) : [];
            case "calm":
                return h >= 4 ? one(num.filter(c => c.color === this.color)) : [];
            case "comeback":
                return h >= 8 ? pairs(num) : h === 7 ? num.flatMap((c, i) => num.slice(i + 1).filter(d => d.color === c.color).map(d => ({
                    ids: [c.id, d.id]
                }))) : [];
            case "replace":
                return this.deck.length ? one(hand) : [];
            case "twins":
                return this.round % 2 ? canForce(num) : this.deck.length || this.discard.length > 1 ? one(num) : [];
            case "gift":
                if (p.name === "翔太") return h >= 4 ? others.filter(q => q.hand.length >= 4 && q.hand.length <= h && q.hand.some(c => c.kind === "number")).flatMap(q => one(num).map(x => ({
                    ...x,
                    target: q.i
                }))) : [];
                return h >= 4 ? others.filter(q => q.hand.length > h).flatMap(q => one(num).map(x => ({
                    ...x,
                    target: q.i
                }))) : [];
            case "stealTrade":
                return h >= 4 ? others.filter(q => q.hand.length < h && q.hand.length).flatMap(q => pairs(hand).map(x => ({
                    ...x,
                    target: q.i
                }))) : [];
            case "swap":
                return others.filter(q => q.hand.length >= 2).flatMap(q => one(hand).map(x => ({
                    ...x,
                    target: q.i
                })));
            case "control":
                return h ? target(others.filter(q => q.hand.length >= (s.effect === "control" ? 3 : 1))) : [];
            case "peekHand":
                return target(others.filter(q => p.name === "葡萄" || p.name === "小山雀" ? p.name === "葡萄" || q.i === this.next() : !p.seen.has(q.i)));
            case "peek":
                return p.name === "美美" ? this.deck.slice(-3).reverse().map(c => ({
                    peek: c.id
                })) : p.name === "帝江" && this.deck.length >= 2 ? [{
                    peek: 0
                }, {
                    peek: 1
                }] : [];
            case "service":
                return this.players.some(q => q.hand.length >= 4) ? [{}] : [];
            case "reverse":
                return this.players.length > 2 || others[0].hand.some(c => c.kind === "number") ? [{}] : [];
            case "shuffle":
                return others.length === 1 ? (this.deck.length ? [{
                    target: others[0].i
                }] : []) : others.flatMap((a, i) => others.slice(i + 1).map(b => ({
                    target: a.i,
                    target2: b.i
                })));
            case "attack":
            case "rampage":
                return [{}];
            case "silence":
                return this.silence === null ? [{}] : [];
            case "numberLock":
                return this.top.kind === "number" && this.lock === null ? [{}] : [];
            case "color":
                return this.lock === null ? colors.filter(x => x.color !== this.color) : [];
            case "recycle":
                return this.discard.slice(-4, -1).reverse().filter(c => c.kind === "number").flatMap(c => one(num).map(x => ({
                    ...x,
                    reclaim: c.id
                })));
            case "reroll":
                return h >= 4 && (this.deck.length + this.discard.length - 1) >= h ? [{}] : [];
            case "freeRank":
                return canForce(num.filter(c => c.num === s.rank));
            case "stars":
                return p.colors.size >= 3 ? canForce(num) : [];
            case "streak":
                return p.streak >= 3 ? canForce(num) : [];
            case "spectrum":
                return p.colors.size >= 4 && this.lock === null ? (h >= 4 && num.length ? colors.flatMap(x => one(num).map(y => ({
                    ...x,
                    ...y
                }))) : colors) : [];
            case "sequence":
                return num.flatMap(c => [-1, 1].flatMap(step => {
                    const d = num.find(x => x.color === c.color && x.num === c.num + step),
                        e = num.find(x => x.color === c.color && x.num === c.num + step * 2);
                    return [d && [c.id, d.id], d && e && !p.sequence3 && [c.id, d.id, e.id]].filter(ids => ids && this.legal(ids, {
                        sequence: true
                    })).map(ids => ({
                        ids
                    }))
                }));
            case "equalize":
                return Math.max(...this.players.map(q => q.hand.length)) - Math.min(...this.players.map(q => q.hand.length)) >= 3 ? [{}] : [];
            default:
                return []
        }
    }
    activate(choice = {}, playOpts = {}) {
        if (!this.skillAvailable()) return false;
        const p = this.player,
            s = this.getSkill(p),
            choices = this.skillChoices(),
            key = x => JSON.stringify([x.ids || [], x.target ?? null, x.color ?? null, x.reclaim ?? null, x.peek ?? null, x.target2 ?? null]);
        if (!choices.some(x => key(x) === key(choice))) return false;
        const cs = (choice.ids || []).map(id => p.hand.find(c => c.id === id)),
            q = this.players[choice.target],
            next = this.players[this.next()],
            takeRand = x => x.hand.splice(Math.floor(this.rng() * x.hand.length), 1)[0];
        let msg = "";
        const force = ["freeRank", "stars", "streak"].includes(s.effect) || s.effect === "twins" && this.round % 2;
        if (force || s.effect === "sequence") {
            const last = cs.at(-1);
            if (this.rules.exchange && last.num === 7 && p.hand.length > cs.length && (!this.players[playOpts.target] || playOpts.target === p.i)) return false;
            if (s.effect === "sequence" && cs.length === 3) p.sequence3 = true;
            if (s.effect === "stars") p.colors.clear();
            this.skillUsed = true;
            this.spend(p, cs.map(ctLabel).join("・") + " を出す");
            return this.play(choice.ids, {
                ...playOpts,
                force,
                sequence: s.effect === "sequence"
            })
        }
        switch (s.effect) {
            case "drawGuard": {
                const c = p.hand.find(c => c.id === this.drawn),
                    a = this.deck.filter(x => x.kind === "number" && this.matches(x)),
                    d = a[Math.floor(this.rng() * a.length)];
                this.deck.splice(this.deck.indexOf(d), 1);
                this.bottom(p, [c]);
                p.hand.push(d);
                this.drawn = d.id;
                msg = "引いた数字札を合法札に交換";
                break
            }
            case "training":
                p.training = 0;
                this.bottom(p, cs);
                msg = "修練2個を消費し1枚返した";
                break;
            case "eat":
            case "eatHigh":
            case "calm":
            case "comeback":
                this.bottom(p, cs);
                msg = cs.length + "枚を山札の底へ";
                break;
            case "twins":
            case "replace":
                this.refill();
                {
                    const c = this.deck.pop();
                    if (!c) return false;
                    this.bottom(p, cs);
                    p.hand.push(c);
                    msg = "選んだ札を交換"
                }
                break;
            case "swap": {
                const a = cs[0],
                    b = takeRand(q);
                p.hand.splice(p.hand.indexOf(a), 1);
                p.hand.push(b);
                q.hand.push(a);
                msg = ctLabel(a) + " を公開し " + q.name + " と1枚交換";
                break
            }
            case "stealTrade": {
                const a = takeRand(q);
                for (const c of cs) {
                    p.hand.splice(p.hand.indexOf(c), 1);
                    q.hand.push(c)
                }
                p.hand.push(a);
                msg = q.name + " と2対1交換";
                break
            }
            case "gift":
                p.hand.splice(p.hand.indexOf(cs[0]), 1);
                if (p.name === "翔太") {
                    const a = q.hand.filter(c => c.kind === "number"),
                        c = a[Math.floor(this.rng() * a.length)];
                    q.hand.splice(q.hand.indexOf(c), 1);
                    p.hand.push(c);
                    msg = q.name + " と数字札を交換"
                } else msg = q.name + " に1枚渡す";
                q.hand.push(cs[0]);
                break;
            case "control": {
                const c = takeRand(q);
                this.deck.unshift(c);
                this.attackDraw(q, 2);
                msg = q.name + " の1枚を2枚に交換";
                break
            }
            case "attack": {
                const n = this.attackDraw(next, s.amount).length;
                next.attacked = true;
                if (s.cost) this.take(p, s.cost);
                msg = next.name + " が" + n + "枚引く" + (s.cost ? "・自分も1枚" : "");
                break
            }
            case "service": {
                const extra = p.hand.length >= 6 && this.players.every(x => x.hand.length <= p.hand.length);
                for (const x of this.players)
                    if (x.hand.length >= 4) {
                        const c = takeRand(x);
                        this.deck.unshift(c)
                    } if (extra) {
                    const c = takeRand(p);
                    this.deck.unshift(c)
                }
                msg = "手札4枚以上の全員が1枚返した" + (extra ? "・自分はさらに1枚" : "");
                break
            }
            case "reverse":
                if (this.players.length === 2) {
                    const a = next.hand.filter(c => c.kind === "number");
                    p.intel = next.name + " の数字札";
                    p.intelCards = [a[Math.floor(this.rng() * a.length)]];
                    p.intelTarget = next.i;
                    p.intelAt = this.turnCount;
                    msg = "相手の数字札1枚を確認"
                } else {
                    this.direction *= -1;
                    msg = "手番の向きを反転"
                }
                break;
            case "silence":
                this.silence = next.i;
                msg = next.name + " は数字札・色替えのみ";
                break;
            case "numberLock":
                this.lock = this.top.num;
                this.lockAt = this.turnCount;
                msg = "数字" + this.lock + " のみ（一巡またはドローまで）";
                break;
            case "color":
                this.color = choice.color;
                msg = CT_COLORS[this.color].name + " に変更";
                break;
            case "spectrum":
                this.color = choice.color;
                this.bottom(p, cs);
                msg = CT_COLORS[this.color].name + " に変更" + (cs.length ? "・1枚返した" : "");
                break;
            case "recycle": {
                const c = this.discard.splice(this.discard.findIndex(x => x.id === choice.reclaim), 1)[0];
                this.bottom(p, cs);
                p.hand.push(c);
                msg = ctLabel(c) + " を捨て札から回収";
                break
            }
            case "reroll": {
                const old = p.hand.slice();
                const n = old.length;
                p.hand = [];
                this.take(p, n);
                this.deck.unshift(...old);
                msg = "手札を同枚数交換";
                break
            }
            case "peek":
                if (p.name === "美美") {
                    const c = this.deck.splice(this.deck.findIndex(c => c.id === choice.peek), 1)[0];
                    this.deck.unshift(c);
                    msg = "選んだ札を底へ"
                } else {
                    if (choice.peek === 1) {
                        const a = this.deck.pop(),
                            b = this.deck.pop();
                        this.deck.push(a, b)
                    }
                    msg = "山札の順序を" + (choice.peek === 1 ? "反転" : "維持")
                }
                p.intel = "山札の先頭2枚";
                p.intelCards = this.deck.slice(-2).reverse();
                p.intelTarget = null;
                p.intelAt = this.turnCount;
                break;
            case "peekHand":
                p.seen.add(q.i);
                p.intel = q.name + " の手札";
                p.intelCards = q.hand.slice();
                p.intelTarget = q.i;
                p.intelAt = this.turnCount;
                msg = q.name + " の手札を確認（内容は非公開）";
                break;
            case "rampage":
                for (const x of this.players) {
                    if (x === p) this.take(x, 1);
                    else this.attackDraw(x, 1);
                }
                // fall through
            case "shuffle": {
                const other = s.effect === "shuffle" ? this.players.filter(x => x.i === choice.target || x.i === choice.target2) : this.players.filter(x => x !== p);
                if (s.effect === "shuffle" && other.length === 1) {
                    const a = takeRand(other[0]),
                        b = this.deck.pop();
                    other[0].hand.push(b);
                    this.deck.unshift(a);
                    msg = other[0].name + " と山札の1枚交換";
                    break
                }
                const pool = ctShuffle(other.flatMap(x => x.hand), this.rng);
                for (const x of other) x.hand = pool.splice(0, x.hand.length);
                msg = (s.effect === "rampage" ? "全員1枚引き、" : "") + "他全員の手札を再配分";
                break
            }
            case "equalize": {
                const order = this.players.slice().sort((a, b) => b.hand.length - a.hand.length),
                    a = order[0],
                    b = order.at(-1),
                    x = takeRand(a),
                    y = takeRand(b);
                a.hand.push(y);
                const nums = a.hand.filter(c => c.kind === "number"),
                    c = nums.length ? nums[Math.floor(this.rng() * nums.length)] : a.hand[Math.floor(this.rng() * a.hand.length)];
                a.hand.splice(a.hand.indexOf(c), 1);
                b.hand.push(x, c);
                msg = a.name + " → " + b.name + " に手札1枚分移動";
                break
            }
            default:
                return false
        }
        this.skillUsed = true;
        this.spend(p, msg);
        return true
    }
    endRound(i, exhausted = false) {
        this.winner = i;
        this.phase = "result";
        const p = this.players[i];
        p.points += 3;
        for (const q of this.players)
            if (q !== p && q.hand.length <= 2) q.points++;
        for (const b of this.pairs)
            if (!b.used && b.id !== "knight") {
                const [a, c] = b.names.map(n => this.players.find(q => q.name === n));
                const ok = {
                    brothers: [a.i, c.i].includes(i),
                    dragons: a.fiveOrReverse && c.fiveOrReverse,
                    reunion: a.hand.length >= 3 && c.hand.length >= 3,
                    friends: a.skillFired && c.skillFired,
                    judge: a.attacked && c.attacked,
                    harvest: a.colors.has("citrus") && c.colors.has("citrus"),
                    hospitality: a.drew && c.drew,
                    family: [...a.numbers].some(n => c.numbers.has(n)),
                    justice: a.symbol && c.symbol,
                    underworld: a.protected || c.protected,
                    uncle: a.hand.length <= 2 && c.hand.length <= 2,
                    gem: !exhausted && a.colors.has("citrus") && c.colors.has("citrus") && [a.i, c.i].includes(i)
                } [b.id];
                if (ok) {
                    b.used = true;
                    const n = b.id === "gem" ? 2 : 1;
                    a.points += n;
                    c.points += n;
                    this.event(a, b.title, "双方+" + n + "点")
                }
            }
        this.history.push({
            round: this.round,
            winner: i,
            exhausted,
            points: this.players.map(p => p.points),
            hands: this.players.map(p => p.hand.length)
        });
        this.event(p, exhausted ? "残り枚数で決着" : "上がり！", "おやつ+3点", "rule");
        globalThis.GameStats?.end(this, this.round, this.players, [i], this.finished, {
            exhausted,
            turns: this.turnCount
        })
    }
    // CPUは自分の手札・公開情報を中心に、枚数を減らす候補と次の色を評価する。
    candidates() {
        const p = this.player,
            ids = p.hand.map(c => c.id),
            out = ids.map(id => [id]).filter(x => this.legal(x));
        if (this.drawn !== null) return out;
        if (this.rules.multi || this.rules.run || this.rules.five) {
            for (const c of p.hand) {
                const same = p.hand.filter(x => x !== c && x.kind === c.kind && x.num === c.num && x.color);
                if (this.rules.multi)
                    for (let n = 1; n <= Math.min(3, same.length); n++) {
                        const a = [c.id, ...same.slice(0, n).map(x => x.id)];
                        if (this.legal(a)) out.push(a)
                    }
                if (c.kind !== "number") continue;
                for (const step of [-1, 1]) {
                    let a = [c.id];
                    for (let k = 1; k <= 3; k++) {
                        const d = p.hand.find(x => x.color === c.color && x.num === c.num + k * step);
                        if (!d) break;
                        a.push(d.id);
                        if (this.legal(a)) out.push(a.slice())
                    }
                }
                if (this.rules.five)
                    for (const d of p.hand)
                        if (d !== c && this.legal([c.id, d.id])) out.push([c.id, d.id]);
            }
        }
        return out
    }
    cpu() {
        if (this.phase !== "play") return false;
        if (this.canDrawGuard()) {
            this.activate({});
        }
        const p = this.player,
            others = this.players.filter(q => q !== p),
            mostColor = () => {
                const score = c => p.hand.filter(x => x.color === c).length - (p.intelTarget === this.next() && p.intelAt === this.turnCount ? p.intelCards.filter(x => x.color === c).length * .8 : 0);
                return CT_KEYS.slice().sort((a, b) => score(b) - score(a))[0]
            },
            target = others.slice().sort((a, b) => a.hand.length - b.hand.length)[0].i;
        const opts = {
            color: mostColor(),
            target,
            declared: true
        };
        if (this.skillAvailable()) {
            const s = this.getSkill(p),
                choices = this.skillChoices();
            let ch = choices[Math.floor(this.rng() * choices.length)];
            if (s.effect === "color" || s.effect === "spectrum") ch = choices.find(x => x.color === opts.color) || ch;
            if (["attack", "control", "shuffle", "rampage"].includes(s.effect) && Math.min(...others.map(q => q.hand.length)) > 3 && this.rng() < .65) ch = null;
            if (s.effect === "recycle") {
                const score = c => (this.matches(c) ? 5 : 0) + (c.kind === "number" ? 0 : c.color ? 2 : 3) + p.hand.filter(x => x !== c && x.color && x.color === c.color).length * .35;
                const candidates = choices.map(x => ({
                    x,
                    v: score(this.discard.find(c => c.id === x.reclaim)) - score(p.hand.find(c => c.id === x.ids[0]))
                })).sort((a, b) => b.v - a.v);
                ch = candidates[0]?.v > 0 ? candidates[0].x : null
            }
            if (["peek", "peekHand", "replace", "reroll", "reverse", "silence", "numberLock", "swap", "color"].includes(s.effect) && this.rng() < .45) ch = null;
            if (ch) {
                const turn = this.turn,
                    tc = this.turnCount;
                if (this.activate(ch, opts) && (this.phase !== "play" || this.turn !== turn || this.turnCount !== tc)) return true
            }
        }
        opts.color = mostColor();
        const cs = this.candidates().map(ids => ({
            ids,
            score: this.scorePlay(ids)
        })).sort((a, b) => b.score - a.score);
        if (cs.length) return this.play(cs[0].ids, opts);
        if (this.drawn !== null) return this.pass();
        return this.draw()
    }
    scorePlay(ids) {
        const p = this.player,
            c = p.hand.find(x => x.id === ids.at(-1)),
            remain = p.hand.length - ids.length;
        if (!remain) return 1000;
        let v = ids.length * 5 + (c.color ? p.hand.filter(x => x.color === c.color).length * .4 : -1);
        if (this.rules.exchange && c.num === 7) {
            const min = Math.min(...this.players.filter(x => x !== p).map(x => x.hand.length));
            v += (remain - min) * 2
        }
        if (ctDebt(c) && this.players[this.next()].hand.length <= 2) v += 6;
        if (c.color && p.intelTarget === this.next() && p.intelAt === this.turnCount) v -= p.intelCards.filter(x => !x.color || x.color === c.color || x.kind === c.kind && (x.kind !== "number" || x.num === c.num)).length * .9;
        return v + this.rng() * .1
    }
}