"use strict";
// 簡易セブンブリッジ。Aは1、Kは13。ジョーカー1枚、7は単独の公開可。
// 組は実物のカード＋ジョーカーの代用先情報を保持する。
const BR_SUITS = ["♠", "♥", "♦", "♣"],
    BR_LABEL = {
        1: "A",
        11: "J",
        12: "Q",
        13: "K"
    };
const brLabel = c => c.j ? "JOKER" : (BR_LABEL[c.n] || c.n) + c.s;
const brSort = (a, b) => (a.j ? 4 : BR_SUITS.indexOf(a.s)) - (b.j ? 4 : BR_SUITS.indexOf(b.s)) || a.n - b.n;

function brShuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
        let j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

function brDeck(rng) {
    return brShuffle(BR_SUITS.flatMap(s => Array.from({
        length: 13
    }, (_, i) => ({
        id: s + (i + 1),
        s,
        n: i + 1
    }))).concat({
        id: "joker",
        j: true,
        n: 0,
        s: "★"
    }), rng)
}

function brMeld(cards) {
    if (!cards.length || new Set(cards.map(c => c.id)).size !== cards.length) return null;
    if (cards.length === 1) return cards[0].n === 7 ? {
        kind: "seven",
        cards: [...cards]
    } : null;
    if (cards.length < 3) return null;
    const real = cards.filter(c => !c.j),
        wild = cards.find(c => c.j);
    if (real.length && cards.length <= 4 && real.every(c => c.n === real[0].n) && new Set(real.map(c => c.s)).size === real.length) return {
        kind: "set",
        cards: [...cards],
        rank: real[0].n,
        wild: wild ? {
            n: real[0].n,
            s: BR_SUITS.find(s => !real.some(c => c.s === s))
        } : null
    };
    if (!real.length || !real.every(c => c.s === real[0].s) || new Set(real.map(c => c.n)).size !== real.length) return null;
    for (let lo = 1; lo + cards.length - 1 <= 13; lo++) {
        const hi = lo + cards.length - 1;
        if (real.every(c => c.n >= lo && c.n <= hi)) return {
            kind: "run",
            cards: [...cards],
            lo,
            hi,
            s: real[0].s,
            wild: wild ? {
                n: Array.from({
                    length: cards.length
                }, (_, i) => i + lo).find(n => !real.some(c => c.n === n)),
                s: real[0].s
            } : null
        }
    }
    return null
}

function brAttach(m, c) {
    if (["seven", "chaos"].includes(m.kind)) return null; // 単独7は独立した組として扱う簡易ルール
    if (m.kind === "set") {
        if (m.cards.length >= 4 || !c.j && (c.n !== m.rank || m.cards.some(x => !x.j && x.s === c.s) || m.wild?.s === c.s)) return null;
        return {
            ...m,
            cards: m.cards.concat(c),
            wild: c.j ? {
                n: m.rank,
                s: BR_SUITS.find(s => !m.cards.some(x => x.s === s) && m.wild?.s !== s)
            } : m.wild
        }
    }
    if (c.j) {
        const n = m.lo > 1 ? m.lo - 1 : m.hi < 13 ? m.hi + 1 : null;
        if (!n) return null;
        return {
            ...m,
            cards: m.cards.concat(c),
            lo: Math.min(m.lo, n),
            hi: Math.max(m.hi, n),
            wild: {
                n,
                s: m.s
            }
        }
    }
    if (c.s !== m.s || c.n !== m.lo - 1 && c.n !== m.hi + 1) return null;
    return {
        ...m,
        cards: m.cards.concat(c),
        lo: Math.min(m.lo, c.n),
        hi: Math.max(m.hi, c.n)
    }
}

function brBestMeld(hand, judge = brMeld) {
    let best = null;
    for (let mask = 1; mask < 1 << hand.length; mask++) {
        const cards = hand.filter((_, i) => mask >> i & 1);
        if (best && cards.length <= best.cards.length) continue;
        const m = judge(cards);
        if (m) best = m
    }
    return best
}
class BridgeGame {
    constructor(names, rng = Math.random, options = {}) {
        this.options = {
            skills: false,
            bonds: false,
            ...options
        };
        this.direction = 1;
        this.restrictions = new Map();
        this.events = [];
        this.rng = rng;
        this.players = names.map((name, i) => ({
            name,
            i,
            hand: [],
            melds: [],
            uses: 0,
            activeUsed: false,
            turnSerial: 0,
            darkUntilTurn: 0,
            peeked: new Set(),
            intel: null,
            shortKinds: new Set(),
            stalled: 0,
            progress: false,
            turnMelds: 0
        }));
        globalThis.GameStats?.start(this, "bridge", this.players, 1, this.options);
        this.deck = brDeck(rng);
        this.discard = [];
        this.turn = 0;
        this.phase = "draw";
        this.log = [];
        this.winner = null;
        this.moves = 0;
        for (let i = 0; i < 7; i++)
            for (const p of this.players) p.hand.push(this.deck.pop());
        for (const p of this.players) p.hand.sort(brSort);
        this.players.forEach(p => {
            p.uses = this.skill(p) ? skillMaxUses(this.skill(p)) : 0;
            if (this.skill(p)) skillClock(this.skill(p), p, 0)
        });
        if (this.options.skills) {
            setupBonds(this.players, this.options.bonds, "bridge");
            for (const p of this.players) {
                const id = bondBoost(p, "bridge");
                if (id) this.bondEvent(p, "固有スキル+1回", id)
            }
        }
        globalThis.GameStats?.begin(this, 1, this.players);
        this.player.turnSerial++;
        if (this.skill()) skillClock(this.skill(), this.player, this.player.turnSerial);
        this.note("7枚を配りました。")
    }
    get player() {
        return this.players[this.turn]
    }
    note(t) {
        this.log.push(t)
    }
    skill(p = this.player) {
        return this.options.skills && typeof BRIDGE_SKILLS !== "undefined" ? BRIDGE_SKILLS[p.name] : null
    }
    nextSeat() {
        return (this.turn + this.direction + this.players.length) % this.players.length
    }
    use(p, msg) {
        const sk = this.skill(p);
        spendSkillUse(p);
        if (p.name === "荔枝") {
            const d = hasBond(p, "knight") ? 1 : 2;
            p.darkUntilTurn = p.turnSerial + d + 1;
            msg += " 黒化（次の" + d + "自手番）"
        }
        this.note(p.name + " · " + sk.name + "：" + msg);
        this.events.push({
            name: p.name,
            skill: sk.name,
            message: msg
        });
        globalThis.GameStats?.event(this, p.name, sk.name)
    }
    bondEvent(p, msg, id = p.bondId) {
        this.note(p.name + " · " + getBond(p, id).title + "：" + msg);
        this.events.push({
            name: p.name,
            skill: getBond(p, id).title,
            message: msg
        });
        globalThis.GameStats?.event(this, p.name, getBond(p, id).title)
    }
    activeBondId() {
        if (!this.player.bonds) return null;
        return ["brothers", "reunion", "friends", "underworld"].find(id => bondLeft(this.player, id)) || null
    }
    canBond(cards = [], choice = null, id = this.activeBondId()) {
        const p = this.player;
        if (!id || !bondLeft(p, id) || this.phase === "result" || this.restrictions.get(p.i)?.kind === "seal") return false;
        if (id === "friends") return this.phase === "draw" && this.deck.length >= 2 && (choice === null || choice === 0 || choice === 1);
        if (id === "underworld") return this.phase === "play" && p.turnSerial >= 3 && p.hand.length >= 2 && this.discard.length > 0 && cards.length === 1 && p.hand.includes(cards[0]) && !cards[0].j;
        const n = id === "brothers" ? 1 : id === "reunion" ? 2 : 0;
        return n > 0 && this.phase === "play" && this.deck.length >= n && cards.length === n && new Set(cards).size === n && cards.every(c => p.hand.includes(c) && !c.j) && (id !== "reunion" || p.turnSerial >= 3 && p.hand.length >= 5)
    }
    activateBond(cards = [], choice = null, id = this.activeBondId()) {
        if (!this.canBond(cards, choice, id)) return false;
        const p = this.player;
        if (id === "friends") {
            if (choice === null) return false;
            const a = this.deck.splice(-2).reverse(),
                x = a.splice(choice, 1)[0];
            this.deck.unshift(a[0]);
            p.hand.push(x);
            this.phase = "play";
            this.bondEvent(p, "2枚から選んでドロー！", id)
        } else if (id === "underworld") {
            p.hand = p.hand.filter(x => x !== cards[0]).concat(this.discard.pop());
            this.discard.push(cards[0]);
            this.bondEvent(p, "捨て札と1枚交換！", id)
        } else {
            p.hand = p.hand.filter(x => !cards.includes(x)).concat(this.deck.splice(-cards.length));
            this.discard.push(...cards);
            this.bondEvent(p, cards.length + "枚を連携で交換！", id)
        }
        p.hand.sort(brSort);
        this.clearIntel(p);
        bondSpend(p, id);
        return true
    }
    cpuBond() {
        if (!this.options.skills || !this.player.bonds) return false;
        const p = this.player,
            id = this.activeBondId(),
            weight = c => c.j ? 100 : p.hand.filter(x => x !== c && (x.n === c.n || x.s === c.s && Math.abs(x.n - c.n) <= 2)).length;
        if (id === "friends" && this.canBond()) {
            const a = this.deck.slice(-2).reverse();
            return this.activateBond([], weight(a[1]) > weight(a[0]) ? 1 : 0, id)
        }
        if (id === "underworld") {
            const c = p.hand.filter(x => !x.j).sort((a, b) => weight(a) - weight(b))[0],
                top = this.discard.at(-1);
            return !!top && !!c && weight(top) > weight(c) && this.activateBond([c], null, id)
        }
        const n = id === "brothers" ? 1 : id === "reunion" ? 2 : 0,
            cs = p.hand.filter(c => !c.j).sort((a, b) => weight(a) - weight(b)).slice(0, n);
        return n > 0 && !brBestMeld(p.hand, c => this.meldFor(c)) && this.activateBond(cs, null, id)
    }
    // 公開・付け札に続く連携効果。最終の1枚は残す。
    bondExtraDiscard(p, id) {
        if (!p.bonds || !id || !bondLeft(p, id) || p.hand.length < 2) return false;
        const weight = c => p.hand.filter(x => x !== c && (x.n === c.n || x.s === c.s && Math.abs(x.n - c.n) <= 2)).length;
        const c = p.hand.filter(c => !c.j && this.canDrop(c)).sort((a, b) => weight(a) - weight(b) || b.n - a.n)[0];
        if (!c || !bondSpend(p, id)) return false;
        p.hand = p.hand.filter(x => x !== c);
        this.discard.push(c);
        this.bondEvent(p, brLabel(c) + " を追加で捨てた！", id);
        return true
    }
    clearIntel(p) {
        for (const q of this.players)
            if (q.intel?.seat === p.i) q.intel = null
    }
    weak(p) {
        return p.hand.filter(c => !c.j).sort((a, b) => this.weight(p, a) - this.weight(p, b) || b.n - a.n)[0]
    }
    weight(p, c) {
        return c.j ? 100 : (c.n === 7 ? 5 : 0) + p.hand.filter(x => x !== c && (x.n === c.n || x.s === c.s && Math.abs(x.n - c.n) <= 2)).length
    }
    extraDrop(p) {
        if (p.hand.length < 2) return false;
        const c = p.hand.filter(c => !c.j && this.canDrop(c)).sort((a, b) => this.weight(p, a) - this.weight(p, b))[0];
        if (!c) return false;
        p.hand.splice(p.hand.indexOf(c), 1);
        this.discard.push(c);
        this.clearIntel(p);
        return true
    }
    song(p) {
        if (!this.deck.length || !p.hand.length) return;
        const x = this.deck.pop();
        p.hand.push(x);
        const c = this.weak(p);
        if (c) {
            p.hand.splice(p.hand.indexOf(c), 1);
            this.discard.push(c)
        } else {
            p.hand.pop();
            this.deck.push(x)
        }
        this.clearIntel(p);
        p.hand.sort(brSort)
    }
    publicRanks() {
        return [...new Set(this.players.flatMap(q => q.melds.flatMap(m => m.cards.filter(c => !c.j).map(c => c.n))))]
    }
    rebuild(p) {
        for (let i = 0; i < p.melds.length; i++) {
            const m = p.melds[i];
            if (!["set", "run"].includes(m.kind)) continue;
            for (const c of m.cards.filter(c => !c.j)) {
                const base = brMeld(m.cards.filter(x => x !== c));
                if (!base || base.kind !== m.kind) continue;
                for (const a of p.hand.filter(c => !c.j))
                    for (const b of p.hand.filter(c => !c.j && c !== a)) {
                        if (!this.allowed([a, b], p)) continue;
                        const m1 = brAttach(base, a),
                            m2 = m1 && brAttach(m1, b);
                        if (m2) return {
                            i,
                            c,
                            a,
                            b,
                            m: m2
                        }
                    }
            }
        }
        return null
    }
    restrict(kind, value) {
        const q = this.players[this.nextSeat()],
            sk = this.skill(q);
        if (q.uses && sk?.effect === "protect" && !darkPlayer(q)) {
            this.use(q, "妨害を無効化！");
            if (q.name === "谢兰兰") this.song(q);
            if (q.name === "骷髅猫") {
                const a = this.player.hand.filter(c => !c.j);
                if (a.length) q.intel = {
                    seat: this.turn,
                    name: this.player.name,
                    cards: [brLabel(a[Math.floor(this.rng() * a.length)])]
                }
            }
            return
        }
        for (const id of ["dragons", "justice", "underworld", "snakeDragon", ...(kind === "seal" ? ["fruit"] : ["justice48"])])
            if (bondSpend(q, id)) {
                this.bondEvent(q, "妨害を無効化！", id);
                return
            } this.restrictions.set(q.i, {
            kind,
            value
        });
        this.note(q.name + " に " + (kind === "seal" ? "スキル封印" : value + " の" + (kind === "suit" ? "マーク縛り" : kind === "meldRank" ? "公開数字縛り" : kind === "meldLimit" ? "公開組制限" : kind === "attachBan" ? "付け札禁止" : "捨て札指定")) + "！")
    }
    allowed(cards, p = this.player) {
        const r = this.restrictions.get(p.i);
        return r?.kind === "meldRank" ? cards.some(c => !c.j && c.n === r.value) : r?.kind !== "suit" || cards.every(c => c.j || c.s === r.value)
    }
    meldFor(cards, p = this.player, short = false) {
        if (!this.allowed(cards, p)) return null;
        const sk = this.skill(p);
        if (short && sk?.kind === "star" && cards.length === 3 && cards.every(c => !c.j) && new Set(cards.map(c => c.n)).size === 3 && Math.max(...cards.map(c => c.n)) - Math.min(...cards.map(c => c.n)) === 2) return {
            kind: "chaos",
            cards: [...cards]
        };
        if (short && sk?.kind === "chaos" && cards.length === 2 && cards.every(c => !c.j) && new Set(cards).size === 2 && (p.name === "穷大长" ? cards[0].s === cards[1].s && Math.abs(cards[0].n - cards[1].n) >= 2 : p.name !== "穷奇" || cards[0].s !== cards[1].s && Math.abs(cards[0].n - cards[1].n) >= 7)) return {
            kind: "chaos",
            cards: [...cards]
        };
        if (sk?.effect === "risk" && cards.length === 1) return null;
        if (cards.length === 2 && (short || sk?.effect === "risk") && cards.every(c => !c.j) && cards[0] !== cards[1]) {
            const [a, b] = cards;
            if (a.n === b.n && a.s !== b.s && (p.name !== "金角 & 银角" || !short || "♥♦".includes(a.s) !== "♥♦".includes(b.s)) && (sk?.effect === "risk" || sk.kind !== "run") && (!sk.rank || a.n === sk.rank)) return {
                kind: "set",
                cards: [...cards],
                rank: a.n,
                wild: null
            };
            if (short && sk.kind !== "set" && a.s === b.s && Math.abs(a.n - b.n) === 1 && (!sk.suit || a.s === sk.suit)) return {
                kind: "run",
                cards: [...cards],
                lo: Math.min(a.n, b.n),
                hi: Math.max(a.n, b.n),
                s: a.s,
                wild: null
            }
        }
        return brMeld(cards)
    }
    canFruitAttach(c) {
        const p = this.player;
        return !!(p.bonds && bondLeft(p, "fruit") && this.restrictions.get(p.i)?.kind !== "seal" && c && !c.j && ["♥", "♦"].includes(c.s))
    }
    canAttach(c, owner, index) {
        return !!(this.phase === "play" && this.restrictions.get(this.turn)?.kind !== "attachBan" && (this.player.melds.length || this.skill()?.effect === "earlyAttach" && this.player.uses && !this.player.activeUsed || this.canFruitAttach(c)) && c && this.player.hand.includes(c) && this.players[owner]?.melds[index] && !(owner !== this.turn && (this.players[owner].melds[index].privateShort || this.players[owner].melds[index].privateUntil > this.players[owner].turnSerial)) && !(this.skill()?.effect === "shortRisk" && owner !== this.turn) && this.allowed([c]) && brAttach(this.players[owner].melds[index], c))
    }
    canDrop(c) {
        const r = this.restrictions.get(this.turn);
        return !!c && this.player.hand.includes(c) && (r?.kind !== "rank" || !this.player.hand.some(x => !x.j && x.n === r.value) || !c.j && c.n === r.value)
    }
    targets() {
        return this.players.filter(q => q.i !== this.turn && q.hand.length && !this.player.peeked.has(q.i))
    }
    canSkill(cards = [], choice = null) {
        const p = this.player,
            s = this.skill();
        if (!s || s.when !== "active" || this.restrictions.get(p.i)?.kind === "seal" || !p.uses || p.activeUsed || this.phase === "result" || s.min && p.hand.length < s.min || s.turns && p.turnSerial < s.turns || new Set(cards).size !== cards.length || !cards.every(c => p.hand.includes(c))) return false;
        if (s.effect === "swapTop") return this.phase === "draw" && this.deck.length > 0 && this.discard.length > 0;
        if (s.effect === "drawChoose" || s.effect === "peek") return this.phase === "draw" && this.deck.length >= 2 && (choice === null || choice >= 0 && choice < Math.min(s.amount, this.deck.length));
        if (s.effect === "intel") return this.phase === "play" && (choice === null ? this.targets().length > 0 : this.targets().some(q => q.i === choice));
        if (this.phase !== "play") return false;
        if (s.effect === "redraw") return cards.length === s.amount && this.deck.length >= (p.name === "夹竹桃" ? 3 : s.amount) && (p.name !== "夹竹桃" || p.stalled >= 2);
        if (s.effect === "publicRank") return !this.restrictions.has(this.nextSeat()) && this.publicRanks().length > 0 && (choice === null || this.publicRanks().includes(choice));
        if (s.effect === "rebuild") return this.restrictions.get(this.turn)?.kind !== "attachBan" && !!this.rebuild(p);
        if (s.effect === "attachBan") return !this.restrictions.has(this.nextSeat());
        if (s.effect === "reclaimChoice") return cards.length === 1 && !cards[0].j && this.discard.length > 0 && (choice === null || Number.isInteger(choice) && choice >= 0 && choice < Math.min(3, this.discard.length));
        if (s.effect === "reclaim") return cards.length === 1 && this.discard.length > 0 && (!s.pair || p.hand.some(c => !c.j && p.hand.some(x => x !== c && x.n === c.n)));
        if (s.effect === "swap") return cards.length === 1 && !cards[0].j && this.players.some(q => q !== p && (p.name === "黄四" ? choice === null || q.i === choice : q.i === this.nextSeat()) && q.hand.some(c => !c.j));
        if (s.effect === "short" || s.effect === "shortRisk") return cards.length === (s.kind === "star" ? 3 : 2) && !!this.meldFor(cards, p, true) && (s.kind !== "star" || this.meldFor(cards, p, true).kind === "chaos") && (p.name !== "梼杌" || !p.shortKinds.has(this.meldFor(cards, p, true).kind)) && !(this.restrictions.get(p.i)?.kind === "meldLimit" && p.turnMelds >= 1);
        if (s.effect === "sealSkill") return cards.length === 0 && !this.restrictions.has(this.nextSeat());
        if (s.effect === "forceDiscard" || s.effect === "suitLock" || s.effect === "rankMeld") return cards.length === 1 && !cards[0].j && !this.restrictions.has(this.nextSeat());
        return false
    }
    activate(cards = [], choice = null) {
        if (!this.canSkill(cards, choice)) return false;
        const p = this.player,
            s = this.skill(),
            c = cards[0];
        if ((s.effect === "drawChoose" || s.effect === "intel" || s.effect === "reclaimChoice") && choice === null) return false;
        if ((s.effect === "publicRank" || p.name === "黄四" && s.effect === "swap") && choice === null) return false;
        p.activeUsed = true;
        if (s.effect === "swapTop") {
            const x = this.deck.pop(),
                y = this.discard.pop();
            this.deck.push(y);
            this.discard.push(x);
            this.use(p, "山札と捨て札の上を交換！");
            return true
        }
        if (s.effect === "publicRank") {
            this.restrict("rank", choice);
            this.use(p, choice + " を指定！");
            return true
        }
        if (s.effect === "attachBan") {
            this.restrict("attachBan", 1);
            this.use(p, "次の相手の付け札を封印！");
            return true
        }
        if (s.effect === "rebuild") {
            const t = this.rebuild(p);
            p.melds[t.i] = t.m;
            p.hand = p.hand.filter(x => x !== t.a && x !== t.b).concat(t.c).sort(brSort);
            p.progress = true;
            this.clearIntel(p);
            this.use(p, "1枚回収し2枚を付け直した！");
            return true
        }
        if (s.effect === "drawChoose") {
            const a = this.deck.splice(-Math.min(s.amount, this.deck.length)).reverse(),
                x = a.splice(choice, 1)[0];
            if (p.name === "帝江") this.deck.push(...a.sort((a, b) => this.weight(p, a) - this.weight(p, b)));
            else this.deck.unshift(...a.reverse());
            p.hand.push(x);
            p.hand.sort(brSort);
            this.clearIntel(p);
            this.phase = "play";
            this.use(p, "選んだ札を引いた。");
            return true
        }
        if (s.effect === "peek") {
            if (p.name === "美美" && choice === 1) {
                const a = this.deck.pop(),
                    b = this.deck.pop();
                this.deck.push(a, b)
            }
            p.intel = {
                name: "山札",
                cards: this.deck.slice(-s.amount).reverse().map(brLabel)
            };
            this.use(p, "山札の上を確認！");
            return true
        }
        if (s.effect === "intel") {
            const q = this.players[choice];
            p.peeked.add(q.i);
            p.intel = {
                seat: q.i,
                name: q.name,
                cards: p.name === "谛听" ? ["set", "run", "seven"].filter(k => {
                    if (k === "seven") return q.hand.some(c => c.n === 7);
                    const groups = q.hand.filter(c => !c.j);
                    return groups.some(a => groups.some(b => b !== a && groups.some(c => c !== a && c !== b && brMeld([a, b, c])?.kind === k))) || q.hand.some(c => c.j) && groups.some(a => groups.some(b => b !== a && brMeld([a, b, q.hand.find(c => c.j)])?.kind === k))
                }).map(k => ({
                    set: "セット",
                    run: "連番",
                    seven: "7単独"
                } [k])).concat(["（可能な種類のみ）"]) : p.name === "葡萄" ? brShuffle(q.hand.filter(c => !c.j), this.rng).slice(0, 3).map(brLabel) : q.hand.map(brLabel)
            };
            this.use(p, q.name + " の情報を確認！");
            return true
        }
        if (s.effect === "redraw") {
            this.clearIntel(p);
            p.hand = p.hand.filter(x => !cards.includes(x)).concat(p.name === "夹竹桃" ? (() => {
                const a = this.deck.splice(-3).sort((a, b) => this.weight(p, b) - this.weight(p, a));
                this.deck.push(a.pop());
                return a
            })() : this.deck.splice(-s.amount)).sort(brSort);
            this.discard.push(...cards);
            this.use(p, s.amount + "枚を交換！");
            return true
        }
        if (s.effect === "reclaimChoice") {
            this.clearIntel(p);
            const x = this.discard.splice(this.discard.length - 1 - choice, 1)[0];
            p.hand = p.hand.filter(a => a !== c).concat(x).sort(brSort);
            this.discard.push(c);
            this.use(p, brLabel(x) + " を捨て札から回収！");
            return true
        }
        if (s.effect === "reclaim") {
            this.clearIntel(p);
            p.hand = p.hand.filter(x => x !== c).concat(this.discard.pop()).sort(brSort);
            this.discard.push(c);
            this.use(p, "捨て札と1枚交換！");
            return true
        }
        if (s.effect === "swap") {
            const q = this.players[p.name === "黄四" ? choice : this.nextSeat()],
                real = q.hand.filter(c => !c.j),
                x = real[Math.floor(this.rng() * real.length)];
            this.clearIntel(p);
            this.clearIntel(q);
            p.hand = p.hand.filter(a => a !== c).concat(x).sort(brSort);
            q.hand = q.hand.filter(a => a !== x).concat(c).sort(brSort);
            this.use(p, q.name + " と1枚交換！");
            return true
        }
        if (s.effect === "short" || s.effect === "shortRisk") {
            if (p.name === "梼杌") p.shortKinds.add(this.meldFor(cards, p, true).kind);
            this.use(p, cards.length + "枚を特別公開！");
            return this.meld(cards.map(c => c.id), true)
        }
        if (s.effect === "sealSkill") {
            this.use(p, "次の相手の任意スキル封印！");
            this.restrict("seal", true);
            return true
        }
        if (s.effect === "suitLock" || s.effect === "forceDiscard" || s.effect === "rankMeld") {
            const k = s.effect === "suitLock" ? "suit" : s.effect === "rankMeld" ? "meldRank" : "rank";
            this.use(p, (k === "suit" ? c.s : BR_LABEL[c.n] || c.n) + " を指定！");
            this.restrict(k, k === "suit" ? c.s : c.n);
            return true
        }
        return false
    }
    cpuSkill() {
        const p = this.player,
            s = this.skill();
        if (!s || !p.uses || p.activeUsed) return false;
        const e = s.effect,
            weight = c => c.j ? 100 : p.hand.filter(x => x !== c && (x.n === c.n || x.s === c.s && Math.abs(x.n - c.n) <= 2)).length,
            weak = p.hand.slice().sort((a, b) => weight(a) - weight(b));
        if (e === "drawChoose" && this.canSkill()) {
            const a = this.deck.slice(-s.amount).reverse();
            if (p.name === "翔太") return this.activate([], this.weight(p, a[0]) > 0 ? 0 : 1);
            return this.activate([], a.map((c, i) => ({
                i,
                w: c.j ? 100 : p.hand.filter(x => x.n === c.n || x.s === c.s && Math.abs(x.n - c.n) <= 2).length + (c.n === 7 ? 5 : 0)
            })).sort((a, b) => b.w - a.w)[0].i)
        }
        if (e === "peek" && this.canSkill()) return this.activate([], this.weight(p, this.deck.at(-2)) > this.weight(p, this.deck.at(-1)) ? 1 : 0);
        if (["swapTop", "attachBan", "rebuild"].includes(e) && this.canSkill()) return this.activate();
        if (e === "publicRank" && this.canSkill()) return this.activate([], this.publicRanks()[0]);
        if (e === "intel" && this.canSkill()) return this.activate([], this.targets().sort((a, b) => a.hand.length - b.hand.length)[0].i);
        if (e === "short" || e === "shortRisk") {
            for (const c of p.hand)
                for (const x of p.hand) {
                    if (s.kind === "star") {
                        for (const y of p.hand)
                            if (this.canSkill([c, x, y])) return this.activate([c, x, y])
                    } else if (this.canSkill([c, x])) return this.activate([c, x])
                }
            return false
        }
        if (e === "redraw" && !brBestMeld(p.hand, c => this.meldFor(c))) return this.activate(weak.slice(0, s.amount));
        if (e === "reclaimChoice" && this.discard.length) {
            const top = this.discard.slice(-3).reverse(),
                c = weak.find(x => !x.j);
            const i = top.map((x, i) => ({
                i,
                w: weight(x) + (x.n === 7 ? 5 : 0)
            })).sort((a, b) => b.w - a.w)[0].i;
            if (c && weight(top[i]) + (top[i].n === 7 ? 5 : 0) > weight(c)) return this.activate([c], i)
        }
        if (e === "reclaim" && this.discard.length && weight(this.discard.at(-1)) > weight(weak[0])) return this.activate([weak[0]]);
        if (e === "swap" && weak.length && p.hand.length >= 4 && !brBestMeld(p.hand, c => this.meldFor(c))) return this.activate([weak.find(c => !c.j)], p.name === "黄四" ? this.players.filter(q => q !== p && q.hand.some(c => !c.j)).sort((a, b) => a.hand.length - b.hand.length)[0]?.i : null);
        if (e === "sealSkill") return this.players[this.nextSeat()].hand.length <= 5 && this.activate();
        if (e === "suitLock" || e === "forceDiscard" || e === "rankMeld") {
            const q = this.players[this.nextSeat()],
                c = weak.find(c => !c.j);
            return q.hand.length <= 4 && !!c && this.activate([c])
        }
        return false
    }
    draw() {
        if (this.phase !== "draw") return false;
        if (!this.deck.length) {
            const top = this.discard.pop();
            this.deck = brShuffle(this.discard, this.rng);
            this.discard = top ? [top] : [];
            if (!this.deck.length) {
                this.end(null);
                return true
            }
            this.note("捨て札を混ぜ直しました。")
        }
        const p = this.player;
        this.clearIntel(p);
        if (p.name === "谢兰兰" && p.uses && p.stalled >= 2) {
            this.song(p);
            this.use(p, "停滞から再起！")
        }
        const weight = c => c.j ? 100 : (c.n === 7 ? 5 : 0) + p.hand.filter(x => x !== c && !x.j && (x.n === c.n || x.s === c.s && Math.abs(x.n - c.n) <= 2)).length;
        let c;
        const ri = this.discard.findIndex(x => x.id === p.recallId);
        if (p.name === "刍狗" && p.uses && ri >= 0) {
            c = this.discard.splice(ri, 1)[0];
            p.recallId = null;
            this.use(p, "同数字の捨て札を回収！")
        } else if (p.turnSerial >= 2 && this.deck.length >= 2 && p.bonds && bondSpend(p, "primal")) {
            const ix = this.deck.length - (weight(this.deck.at(-2)) > weight(this.deck.at(-1)) ? 2 : 1);
            c = this.deck.splice(ix, 1)[0];
            this.bondEvent(p, "山札上2枚から1枚を選んだ", "primal")
        } else c = this.deck.pop();
        p.hand.push(c);
        if (p.intel?.name === "山札") p.intel = null;
        if (p.turnSerial >= 3 && p.hand.length >= 6 && this.deck.length) {
            const weak = p.hand.filter(c => !c.j).sort((a, b) => weight(a) - weight(b))[0];
            if (weak && p.bonds && bondSpend(p, "cheer")) {
                p.hand.splice(p.hand.indexOf(weak), 1, this.deck.pop());
                this.discard.push(weak);
                this.bondEvent(p, "組にしづらい札を1枚交換", "cheer")
            }
        }
        p.hand.sort(brSort);
        this.phase = "play";
        const q = this.players[this.nextSeat()];
        if (p.turnSerial >= 2 && q.hand.length <= 5 && p.bonds && bondSpend(p, "watchBird")) {
            p.intel = {
                seat: q.i,
                name: q.name,
                cards: q.hand.map(brLabel)
            };
            this.bondEvent(p, q.name + " の手札を確認（内容は非公開）", "watchBird")
        }
        this.note(this.player.name + " が山札を引いた。");
        return true
    }
    meld(ids, short = false) {
        if (this.phase !== "play" || !ids.length) return false;
        const p = this.player,
            cards = ids.map(id => p.hand.find(c => c.id === id));
        if (cards.some(c => !c)) return false;
        const m = this.meldFor(cards, p, short);
        if (!m || this.restrictions.get(p.i)?.kind === "meldLimit" && p.turnMelds >= 1) return false;
        p.progress = true;
        p.turnMelds++;
        if (short && p.name === "小山雀") m.privateUntil = p.turnSerial + 1;
        if (short && p.name === "巴陵君") {
            p.shortRewardIndex = p.melds.length;
            p.shortRewardTurn = p.turnSerial + 1
        }
        if (short && p.name === "狻猊" && cards.length === 2) m.privateShort = true;
        this.clearIntel(p);
        p.melds.push(m);
        p.hand = p.hand.filter(c => !ids.includes(c.id));
        this.note(p.name + "： " + cards.map(brLabel).join(" ") + " を公開。");
        const sk = this.skill(p);
        if (!short && cards.length >= 3 && p.uses && sk?.effect === "meldLimit" && cards.some(c => c.n >= 11)) {
            this.restrict("meldLimit", 1);
            this.use(p, "次相手の公開は1組まで！")
        }
        if (short && p.name === "七十七") this.extraDrop(p);
        if (!short && cards.length >= 3 && p.uses && sk?.effect === "faceDiscard" && cards.some(c => c.n >= 10) && this.extraDrop(p)) this.use(p, "追加捨て札！");
        if (p.uses && sk?.effect === "reverse" && cards.some(c => sk.ranks.includes(c.n))) {
            this.direction *= -1;
            this.use(p, this.direction < 0 ? "反時計回り！" : "時計回り！")
        } // 連携追加捨ては公開組の種類により発動。最後の1枚は残し、捨て札制約も守る。
        const id = m.kind === "seven" ? "hospitality" : cards.length >= 3 && !short ? (m.kind === "run" ? "harvest" : m.kind === "set" ? "family" : null) : null;
        this.bondExtraDiscard(p, id);
        if (!short && cards.length >= 3 && m.kind === "run" && ["♥", "♦"].includes(m.s)) this.bondExtraDiscard(p, "snakeBloom");
        if (!short && cards.length >= 3 && m.kind === "set") this.bondExtraDiscard(p, "yellowBro");
        if (m.kind === "seven") this.bondExtraDiscard(p, "tigerRabbit");
        if (cards.some(c => !c.j && c.s === "♦")) this.bondExtraDiscard(p, "gem");
        if (cards.length >= 3 && this.players.length >= 3 && p.hand.length && p.bonds && bondSpend(p, "chaos48")) {
            this.direction *= -1;
            this.bondEvent(p, "手番の向きを反転！", "chaos48")
        }
        this.check();
        return true
    }
    attach(id, owner, index) {
        if (this.phase !== "play") return false;
        const p = this.player,
            c = p.hand.find(c => c.id === id),
            target = this.players[owner];
        if (!this.canAttach(c, owner, index)) return false;
        if (!p.melds.length) {
            if (this.skill()?.effect === "earlyAttach" && p.uses && !p.activeUsed) {
                p.activeUsed = true;
                this.use(p, "組の公開前に付け札！")
            } else if (this.canFruitAttach(c) && bondSpend(p, "fruit")) this.bondEvent(p, "組の公開前に赤札を付け札！", "fruit")
        }
        this.clearIntel(p);
        const m = brAttach(target.melds[index], c);
        if (!m) return false;
        target.melds[index] = m;
        p.hand = p.hand.filter(x => x !== c);
        p.progress = true;
        if (p.name === "巴陵君" && owner === p.i && index === p.shortRewardIndex && p.turnSerial === p.shortRewardTurn) {
            p.shortRewardTurn = 0;
            this.extraDrop(p)
        }
        if (this.skill(p)?.effect === "attachReward" && p.uses && owner === p.i && m.cards.length >= 4 && this.deck.length && this.weak(p)) {
            const w = this.weak(p);
            p.hand.splice(p.hand.indexOf(w), 1, this.deck.pop());
            this.discard.push(w);
            this.use(p, "付け札の修練交換！")
        }
        this.note(p.name + "： " + brLabel(c) + " を " + target.name + " の組に付け札。");
        this.bondExtraDiscard(p, "dragons");
        if (owner !== p.i) this.bondExtraDiscard(p, "uncle");
        this.check();
        return true
    }
    drop(id) {
        if (this.phase !== "play") return false;
        const p = this.player,
            c = p.hand.find(c => c.id === id);
        if (!this.canDrop(c)) return false;
        this.clearIntel(p);
        p.hand = p.hand.filter(x => x !== c);
        this.discard.push(c);
        p.stalled = p.progress ? 0 : p.stalled + 1;
        p.progress = false;
        p.lastDrop = c;
        for (const q of this.players)
            if (q.name === "刍狗" && this.skill(q)?.effect === "recallNext" && q.uses && q.lastDrop && !c.j && !q.lastDrop.j && c.n === q.lastDrop.n && (q.i + this.direction + this.players.length) % this.players.length === p.i) q.recallId = c.id;
        this.note(p.name + "： " + brLabel(c) + " を捨てた。");
        if (this.check()) return true;
        if (++this.moves >= 250) {
            this.end(null);
            return true
        }
        this.restrictions.delete(this.turn);
        this.turn = this.nextSeat();
        this.player.turnSerial++;
        if (this.skill()) {
            skillClock(this.skill(), this.player, this.player.turnSerial);
            if (skillReportRecovery(this, this.player, this.skill())) this.note(this.player.name + " · " + this.skill().name + " が1回復")
        }
        this.player.activeUsed = false;
        this.player.turnMelds = 0;
        this.phase = "draw";
        return true
    }
    check() {
        if (this.player.hand.length) return false;
        this.end(this.turn);
        return true
    }
    end(winner) {
        this.winner = winner;
        this.phase = "result";
        globalThis.GameStats?.end(this, 1, this.players, winner === null ? [] : [winner], true, {
            draw: winner === null,
            moves: this.moves
        });
        this.note(winner === null ? "流局" : this.players[winner].name + " が上がりました！")
    }
    cpu() {
        if (this.cpuBond()) return true;
        if (this.cpuSkill()) return true;
        if (this.phase === "draw") return this.draw();
        if (this.phase !== "play") return false;
        const p = this.player,
            m = brBestMeld(p.hand, c => this.meldFor(c));
        if (m && !(this.restrictions.get(p.i)?.kind === "meldLimit" && p.turnMelds >= 1)) return this.meld(m.cards.map(c => c.id));
        if (p.melds.length || this.skill()?.effect === "earlyAttach" && p.uses && !p.activeUsed || p.hand.some(c => this.canFruitAttach(c))) {
            for (const c of p.hand)
                for (const q of this.players)
                    for (let j = 0; j < q.melds.length; j++)
                        if (this.canAttach(c, q.i, j)) return this.attach(c.id, q.i, j)
        }
        // 組を作りやすい隣接札・同数字を保持しやすくする。
        const weight = c => c.j ? 99 : p.hand.reduce((n, x) => n + (x !== c && (x.j || x.n === c.n || x.s === c.s && Math.abs(x.n - c.n) <= 2) ? 1 : 0), 0);
        const c = p.hand.filter(c => this.canDrop(c)).sort((a, b) => weight(a) - weight(b) || b.n - a.n)[0];
        return this.drop(c.id)
    }
}