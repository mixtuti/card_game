"use strict";
// UIに依存しない大富豪エンジン。物理カードは52枚＋任意のジョーカー1枚。
// r: 2〜14（A）/15（JOKER）、s: マーク、id: 一意な札の識別子。
const DF_SUITS = ["♠", "♥", "♦", "♣"];
const DF_RULE_LABEL = {
    eight: "8切り",
    seven: "7渡し",
    ten: "10捨て",
    back: "11バック",
    run: "階段出し"
};
const DF_LABEL = {
    11: "J",
    12: "Q",
    13: "K",
    14: "A",
    15: "JOKER"
};
const DF_RANK_NAMES = ["大富豪", "富豪", "貧民", "大貧民"];
const DF_DEFAULT = {
    rounds: 3,
    joker: true,
    eight: true,
    revolution: true,
    seven: true,
    ten: true,
    back: true,
    spade: true,
    exchange: true,
    fall: true,
    run: false,
    skills: true
};
const dfLabel = c => c.r === 15 ? "JOKER" : (DF_LABEL[c.r] || c.r) + c.s;
const dfValue = c => c.r === 15 ? 99 : c.r === 2 ? 15 : c.r;
const dfSort = (a, b) => dfValue(a) - dfValue(b) || DF_SUITS.indexOf(a.s) - DF_SUITS.indexOf(b.s);

function dfDeck(joker = true, rng = Math.random) {
    const cards = DF_SUITS.flatMap(s => Array.from({
        length: 13
    }, (_, i) => ({
        r: i + 2,
        s,
        id: s + (i + 2)
    })));
    if (joker) cards.push({
        r: 15,
        s: "★",
        id: "JOKER"
    });
    for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]]
    }
    return cards
}
// 同数字1〜4枚。JOKERを組に混ぜる場合、その組の自然札と同じ数字になる。
function dfGroup(cards, allowRun = false) {
    if (!cards.length || new Set(cards.map(c => c.id)).size !== cards.length) return null;
    if (allowRun && cards.length >= 3) {
        const real = cards.filter(c => c.r !== 15),
            wild = cards.length - real.length;
        if (wild <= 1 && real.length >= 2 && real.every(c => c.s === real[0].s)) {
            const values = real.map(dfValue),
                unique = new Set(values);
            // 曖昧な端の代用は最も弱い開始数字に統一する。
            for (let start = 3; start + cards.length - 1 <= 15; start++)
                if (unique.size === real.length && values.every(v => v >= start && v < start + cards.length)) {
                    const missing = Array.from({
                        length: cards.length
                    }, (_, i) => start + i).find(v => !unique.has(v));
                    const ordered = Array.from({
                        length: cards.length
                    }, (_, i) => real.find(c => dfValue(c) === start + i) || cards.find(c => c.r === 15));
                    return {
                        cards: ordered,
                        rank: start === 15 ? 2 : start,
                        count: cards.length,
                        jokerSingle: false,
                        joker: !!wild,
                        jokerRank: missing === 15 ? 2 : missing,
                        kind: "run"
                    };
                }
        }
    }
    if (cards.length > 4) return null;
    const natural = cards.filter(c => c.r !== 15),
        j = cards.length - natural.length;
    if (j > 1 || !natural.every(c => c.r === natural[0].r)) return null;
    return {
        cards: cards.slice(),
        rank: natural.length ? natural[0].r : null,
        count: cards.length,
        jokerSingle: !natural.length,
        joker: j > 0
    }
}

function dfStrength(rank, reversed) {
    return (reversed ? -1 : 1) * (rank === 2 ? 15 : rank)
}

function dfLegal(cards, field, reversed, spade = true, lock = null, run = false) {
    const g = dfGroup(cards, run || field?.kind === "run");
    if (!g) return false;
    if (!field) return true;
    if (g.count !== field.count || (g.kind || "set") !== (field.kind || "set")) return false;
    if (field.jokerSingle) return !!(spade && g.count === 1 && cards[0].r === 3 && cards[0].s === "♠");
    if (g.jokerSingle) return true;
    if (lock && g.cards.some(c => c.r !== 15 && c.s !== lock)) return false;
    return dfStrength(g.rank, reversed) > dfStrength(field.rank, reversed)
}
// 同数字の部分集合を全列挙（ジョーカーを加える組も含める）。CPUの候補とヒントで共用。
function dfMoves(hand, field, reversed, spade, lock = null, run = false) {
    const groups = new Map(),
        joker = hand.find(c => c.r === 15),
        out = [];
    for (const c of hand)
        if (c.r !== 15) {
            if (!groups.has(c.r)) groups.set(c.r, []);
            groups.get(c.r).push(c)
        }
    for (const cs of groups.values())
        for (let mask = 1; mask < (1 << cs.length); mask++) {
            const a = cs.filter((_, i) => mask & (1 << i));
            if (dfLegal(a, field, reversed, spade, lock)) out.push(a);
            if (joker && a.length < 4 && dfLegal([...a, joker], field, reversed, spade, lock)) out.push([...a, joker])
        }
    if (joker && dfLegal([joker], field, reversed, spade, lock)) out.push([joker]);
    if (run || field?.kind === "run")
        for (const s of DF_SUITS) {
            const cs = hand.filter(c => c.r !== 15 && c.s === s),
                seen = new Set();
            for (let start = 3; start <= 13; start++)
                for (let end = start + 2; end <= 15; end++) {
                    const a = [];
                    let gaps = 0;
                    for (let v = start; v <= end; v++) {
                        const c = cs.find(x => dfValue(x) === v);
                        if (c) a.push(c);
                        else gaps++
                    }
                    const add = cards => {
                        const key = cards.map(c => c.id).sort().join("|");
                        if (!seen.has(key) && dfLegal(cards, field, reversed, spade, lock, run)) {
                            seen.add(key);
                            out.push(cards)
                        }
                    };
                    if (!gaps) {
                        add(a);
                        if (joker)
                            for (let i = 0; i < a.length; i++) add([...a.filter((_, j) => i !== j), joker])
                    } else if (gaps === 1 && joker) add([...a, joker]);
                }
        }
    return out
}
class Daifugo {
    constructor(names, options = {}, rng = Math.random) {
        if (![4, 5].includes(names.length) || new Set(names).size !== names.length || names.some(n => !DF_SKILLS[n])) throw Error("4 or 5 different characters required");
        this.options = {
            ...DF_DEFAULT,
            ...options
        };
        this.baseRules = Object.fromEntries(["eight", "seven", "ten", "back", "run"].map(k => [k, this.options[k]]));
        this.size = names.length;
        this.rankNames = this.size === 5 ? ["大富豪", "富豪", "平民", "貧民", "大貧民"] : DF_RANK_NAMES;
        this.rng = rng;
        this.players = names.map((name, i) => ({
            name,
            i,
            hand: [],
            points: 0,
            uses: 1
        }));
        setupBonds(this.players, this.options.skills && this.options.bonds, "df");
        this.round = 0;
        this.results = [];
        this.log = [];
        this.events = [];
        globalThis.GameStats?.start(this, "df", this.players, this.options.rounds, this.options);
        this.nextRound()
    }
    get reversed() {
        return this.revolution !== this.back
    }
    get player() {
        return this.players[this.turn]
    }
    get active() {
        return this.players.filter(p => p.hand.length > 0 && !this.finish.includes(p.i))
    }
    note(message, actor = null, skill = null, kind = null) {
        const e = {
            round: this.round,
            message,
            actor,
            skill,
            kind
        };
        this.log.push(e);
        this.events.push(e);
        if (skill && actor !== null) globalThis.GameStats?.event(this, this.players[actor]?.name, skill, kind === "sibling-rotation" ? "progress" : undefined)
    }
    skill(p) {
        return DF_SKILLS[p.name]
    }
    use(p, detail) {
        p.bondSkillUsed = true;
        if (p.name === "荔枝") {
            const cool = hasBond(p, "knight") ? 1 : 2;
            p.darkUntilTurn = p.turnSerial + cool + 1;
            detail += " 黒化（次の" + cool + "自手番）"
        }
        spendSkillUse(p);
        this.note(p.name + " · " + this.skill(p).name + "：" + detail, p.i, this.skill(p).name)
    }
    bondNote(p, msg, id = p.bondId) {
        this.note(p.name + " · " + getBond(p, id).title + "：" + msg, p.i, getBond(p, id).title)
    }
    bondGuard(p, msg) {
        for (const id of ["dragons", "justice", "snakeDragon", ...(/強制パス|スキップ/.test(msg) ? ["justice48"] : []), ...(msg.includes("受け取る") ? ["fruit"] : [])])
            if (bondSpend(p, id)) {
                this.bondNote(p, msg + " を防いだ！", id);
                return true
            } return false
    }
    nextSeat(i, pred) {
        for (let n = 1; n <= this.size; n++) {
            const j = (i + n * this.direction + this.size) % this.size;
            if (pred(this.players[j])) return j
        }
        return null
    }
    nextActive(i) {
        return this.nextSeat(i, p => p.i !== i && p.hand.length > 0 && !this.finish.includes(p.i))
    }
    nextRound() {
        if (this.round && this.phase !== "result") return false;
        if (this.round >= this.options.rounds) return false;
        Object.assign(this.options, this.baseRules);
        const last = this.results.at(-1)?.order;
        this.round++;
        this.phase = "play";
        this.finish = [];
        this.fallen = [];
        this.previousOrder = last?.slice() || null;
        this.exchangeQueue = [];
        this.exchangeHistory = [];
        this.field = null;
        this.passed = new Set();
        this.spent = [];
        this.revolution = false;
        this.back = false;
        this.lock = null;
        this.direction = 1;
        this.demand = null;
        this.mixedSeat = null;
        this.singleLead = false;
        this.pending = null;
        this.pendingStop = null;
        this.tasks = [];
        this.events = [];
        this.action = null;
        for (const p of this.players) Object.assign(p, {
            hand: [],
            uses: skillRoundUses(this.skill(p), p, this.round, this.options.skills),
            activeUsed: false,
            plays: 0,
            passes: 0,
            suits: new Set(),
            previous: null,
            previousCount: 0,
            flip: false,
            intel: null,
            peeked: new Set(),
            bonusPoints: 0,
            turnSerial: 0,
            darkUntilTurn: 0,
            secondaryUsed: 0,
            secondaryBudget: p.name === "壮壮" && this.round === 1 && hasBond(p, "knight") ? 2 : 1,
            gems: 0,
            gemTurn: -1,
            starsDF: 0,
            reservedDF: null,
            passDF: 0,
            usedSkip5: false,
            usedDirection: false
        });
        for (const p of this.players) {
            p.bondSkillUsed = false;
            p.bondDiamond = false;
            p.bondPassed = false;
            const id = bondBoost(p, "df", this.round);
            if (id) this.bondNote(p, "固有スキル+1回", id);
            if (p.name === "壮壮" && p.secondaryBudget === 2 && bondSpend(p, "knight")) this.bondNote(p, "4切りの使用枠+1回", "knight")
        }
        globalThis.GameStats?.begin(this, this.round, this.players);
        for (const p of this.players)
            if (skillReportRecovery(this, p, this.skill(p))) this.note(p.name + " · " + this.skill(p).name + " が1回復");
        const deck = dfDeck(this.options.joker, this.rng);
        // 局ごとに配り始める席を変え、端数による偏りを軽減する。
        deck.forEach((card, i) => this.players[(i + this.round - 1) % this.size].hand.push(card));
        this.players.forEach(p => p.hand.sort(dfSort));
        this.note("第" + this.round + "局：カードを配りました。");
        this.startSeat = last ? last[this.size - 1] : this.players.find(p => p.hand.some(c => c.id === "♦3")).i;
        if (last && this.options.exchange) {
            this.exchangeQueue = [{
                high: last[0],
                low: last[this.size - 1],
                count: 2
            }, {
                high: last[1],
                low: last[this.size - 2],
                count: 1
            }];
            this.beginExchange()
        } else this.startPlay();
        return true
    }
    // 上位の神獣が渡す札を選ぶ。下位からは通常順で最も強い札を自動供出。
    beginExchange() {
        if (!this.exchangeQueue.length) {
            this.exchangePending = null;
            this.startPlay();
            return
        }
        this.exchangePending = this.exchangeQueue.shift();
        this.turn = this.exchangePending.high;
        this.phase = "exchange";
        const e = this.exchangePending;
        this.note(this.players[e.high].name + " ↔ " + this.players[e.low].name + "：階級交換 " + e.count + "枚を選択")
    }
    startPlay() {
        this.phase = "play";
        this.turn = this.startSeat;
        this.player.activeUsed = false;
        this.player.turnSerial++;
        this.note(this.players[this.turn].name + " からスタート！")
    }
    chooseExchange(cards) {
        if (this.phase !== "exchange" || !this.exchangePending) return false;
        const {
            high,
            low,
            count
        } = this.exchangePending, a = this.players[high], b = this.players[low];
        if (cards.length !== count || new Set(cards).size !== count || !cards.every(c => a.hand.includes(c))) return false;
        let strong = b.hand.slice().sort(dfSort).slice(-count);
        if (b.uses && this.skill(b).effect === "tribute" && b.hand.length > count) {
            strong = b.hand.slice().sort(dfSort).slice(-count - 1, -1);
            this.use(b, "最強札1枚を守りました！")
        }
        a.hand = a.hand.filter(c => !cards.includes(c)).concat(strong).sort(dfSort);
        b.hand = b.hand.filter(c => !strong.includes(c)).concat(cards).sort(dfSort);
        this.exchangeHistory.push({
            high,
            low,
            count,
            given: cards.slice(),
            received: strong.slice()
        });
        this.note(a.name + " ↔ " + b.name + "：階級交換 " + count + "枚 完了", a.i, null, "rule-exchange");
        this.beginExchange();
        return true
    }
    chooseExchangeWeak() {
        return this.player.hand.slice().sort(dfSort).slice(0, this.exchangePending.count)
    }
    rankName(i) {
        if (this.fallen.includes(i)) return "大貧民・都落ち";
        const r = this.finish.indexOf(i);
        return r < 0 ? null : this.rankNames[r]
    }
    effective(p = this.player) {
        return this.reversed !== !!p.flip
    }
    canPlay(cards) {
        return this.phase === "play" && cards.every(c => this.player.hand.includes(c)) && (!this.singleLead || cards.length === 1) && this.mixedOK(cards, this.player) && dfLegal(cards, this.field, this.effective(), this.options.spade, this.player.reservedDF && cards.length === 1 && cards[0].id === this.player.reservedDF ? null : this.lock, this.options.run) && this.matchesDemand(cards, this.player)
    }
    // 連続数字縛りの次の実物ランクを、その手番の強弱順から求める。
    demandRank(p = this.player) {
        if (!this.demand) return null;
        if (!this.demand.global) return this.demand.rank;
        const order = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 2];
        if (this.effective(p)) order.reverse();
        const index = order.indexOf(this.field?.rank);
        return index < 0 ? null : order[index + 1] ?? null
    }
    matchesDemand(cards, p) {
        if (this.demand?.global) {
            const rank = this.demandRank(p);
            return rank !== null && cards.length === 1 && cards[0].r === rank
        }
        return this.demand?.seat !== p.i || cards.every(c => c.r === this.demand.rank)
    }
    mixedOK(cards, p) {
        return this.mixedSeat !== p.i || cards.length >= 2 && cards.some(c => "♥♦".includes(c.s)) && cards.some(c => "♠♣".includes(c.s)) && cards.every(c => c.r !== 15)
    }
    moves(p = this.player) {
        return dfMoves(p.hand, this.field, this.effective(p), this.options.spade, p.reservedDF ? null : this.lock, this.options.run).filter(cs => (!this.singleLead || cs.length === 1) && this.mixedOK(cs, p) && (!this.lock || cs.every(c => c.r === 15 || c.s === this.lock) || cs.length === 1 && cs[0].id === p.reservedDF) && this.matchesDemand(cs, p))
    }
    // 任意発動: 手札の実物札を使用し、53枚/52枚の保存則を崩さない。
    recycleCards() {
        return this.spent.filter(c => c.r !== 15 && !this.field?.cards.includes(c)).sort((a, b) => dfStrength(b.r, this.effective()) - dfStrength(a.r, this.effective()))
    }
    skillCards(p = this.player) {
        const sk = this.skill(p),
            e = sk.effect,
            f = this.field,
            rev = this.effective(p),
            single = p.hand.filter(c => c.r !== 15);
        if (sk.trigger === "play") return this.moves(p).filter(cs => this.canManualPlay(cs, p));
        if (e === "skip5" || e === "bomb") return this.moves(p).filter(cs => cs.length < p.hand.length && (cs.every(c => c.r === (e === "skip5" ? 5 : 12)) && (e !== "skip5" || !p.usedSkip5) || e === "skip5" && !p.usedDirection && cs.length === 1 && [3, 4].includes(cs[0].r) && !f?.jokerSingle));
        if (e === "sandstorm" && f) {
            const threes = p.hand.filter(c => c.r === 3 || c.r === 15),
                groups = [];
            for (let mask = 1; mask < (1 << threes.length); mask++) {
                const cs = threes.filter((_, i) => mask & (1 << i));
                if (cs.length >= 2 && cs.length <= 3 && cs.some(c => c.r === 3)) groups.push(cs)
            }
            return groups
        }
        if (e === "splitAny" && p.passes >= 2 && f && !f.jokerSingle && f.kind !== "run" && f.count > 1) return single.filter(c => dfStrength(c.r, rev) > dfStrength(f.rank, rev) && (!this.lock || c.s === this.lock)).map(c => [c]);
        if (e === "pair3" && f && [1, 2].includes(f.count) && !f.jokerSingle && f.kind !== "run" && !this.lock) return single.filter(c => c.s === "♥" && dfStrength(c.r, rev) > dfStrength(f.rank, rev)).flatMap(c => single.filter(d => d.r === c.r && d.s === "♦").flatMap(d => single.filter(x => x.r === c.r && x !== c && x !== d).map(x => [c, d, x])));
        if (e === "split" && f?.count === 2 && !f.jokerSingle) return single.filter(c => dfStrength(c.r, rev) > dfStrength(f.rank, rev)).map(c => [c]);
        if (e === "pair" && f?.count === 1 && !f.jokerSingle && !this.lock) return single.flatMap((c, i) => single.slice(i + 1).filter(x => x.r === c.r && (c.r === 2 || dfStrength(c.r, rev) > dfStrength(f.rank, rev))).map(x => [c, x]));
        if (e === "wild" && f?.count === 1 && !f.jokerSingle && p.hand.length >= 2 && !p.hand.some(c => c.r === 15)) return single.map(c => [c]);
        if (e === "counter" && (f?.jokerSingle || !this.options.joker && f?.count === 1 && f.rank === 2)) return single.filter(c => c.s === "♠").map(c => [c]);
        if (e === "step" && f?.count === 1 && !f.jokerSingle) return single.filter(c => (!this.lock || this.lock === c.s) && dfStrength(c.r, rev) === dfStrength(f.rank, rev) - 1).map(c => [c]);
        if (["swap", "trick"].includes(e) && this.nextActive(p.i) !== null && this.players[this.nextActive(p.i)].hand.length >= (e === "trick" && p.name !== "黄四" ? 2 : 1)) return p.hand.filter(c => c.r !== 15).map(c => [c]);
        if (e === "tribute" && this.nextActive(p.i) !== null && this.players[this.nextActive(p.i)].hand.length >= 2) return p.hand.flatMap((c, i) => p.hand.slice(i + 1).map(x => [c, x]));
        if (e === "recycle" && this.recycleCards().length) return p.hand.filter(c => c.r !== 15).map(c => [c]);
        return []
    }
    canManualPlay(cards, p = this.player) {
        if (p !== this.player || !this.canPlay(cards) || cards.length >= p.hand.length) return false;
        const g = dfGroup(cards, this.options.run || this.field?.kind === "run"),
            sk = this.skill(p),
            left = p.hand.length - cards.length,
            suits = new Set(cards.filter(c => c.r !== 15).map(c => c.s)),
            allSuits = new Set([...p.suits, ...suits]).size === 4;
        if (g.kind === "run" || p.name === "大发" && this.field) return false;
        const ctx = {
            rank: g.rank,
            count: g.count,
            joker: g.joker,
            left,
            suits,
            allSuits,
            previous: p.previous,
            previousCount: p.previousCount,
            plays: p.plays + 1,
            passes: p.passes,
            round: this.round,
            most: this.active.every(q => q === p || q.hand.length <= left),
            opponentNear: this.active.some(q => q !== p && q.hand.length <= 3)
        };
        if (["lock", "demand", "skip"].includes(sk.effect) && this.options.eight && cards.some(c => c.r === 8) && !(sk.effect === "demand" && p.name === "大发")) return false;
        if (sk.effect === "lock" && this.lock || ["discard", "send"].includes(sk.effect) && left < 2) return false;
        if (sk.effect === "demand") {
            const ranks = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 2];
            const reversedAfter = this.reversed !== !!(this.options.back && cards.some(c => c.r === 11));
            if (reversedAfter) ranks.reverse();
            if (ranks.at(-1) === g.rank) return false
        }
        return !!sk.check?.(ctx)
    }
    peekTargets(p = this.player) {
        return this.active.filter(q => q.i !== p.i && q.hand.length > 0 && !p.peeked.has(q.i))
    }
    canActivate(cards = [], target = null) {
        const p = this.player,
            s = this.skill(p),
            e = s.effect,
            f = this.field;
        if (this.demand?.global && cards.length && !this.matchesDemand(cards, p)) return false;
        if (this.demand?.global && ["wild", "pair", "split", "splitAny", "pair3", "step", "counter", "sandstorm"].includes(e)) return false;
        if (this.phase !== "play" || !this.options.skills || (this.demand?.seat === p.i && e !== "sandstorm" && !s.trigger && e !== "skip5" && e !== "bomb") || !p.uses || p.activeUsed || s.when !== "active" || s.limit && p.hand.length > s.limit) return false;
        if (e === "flipStuck") return !!f && !f.jokerSingle && !this.moves(p).length && dfMoves(p.hand, f, !this.effective(p), this.options.spade, this.lock, this.options.run).length > 0;
        if (["flip", "reverse"].includes(e)) return !!f && !f.jokerSingle && (e !== "flip" || f.count === 1) && dfMoves(p.hand, f, !this.effective(p), this.options.spade, this.lock, this.options.run).length > 0;
        if (e === "trick" && p.name === "黄四" && target !== null && !this.active.some(q => q.i === target && q !== p && q.hand.length)) return false;
        if (e === "peek") return target === null ? this.peekTargets(p).length > 0 : this.peekTargets(p).some(q => q.i === target);
        if (e === "undo") return !!(f?.count === 1 && this.players[f.player].hand.length && f.player !== p.i);
        return this.skillCards().some(cs => cs.length === cards.length && cs.every(c => cards.includes(c)))
    }
    activate(cards = [], target = null) {
        if (!this.canActivate(cards, target) || this.skill(this.player).effect === "bomb" && (!Number.isInteger(target) || target < 2 || target > 14)) return false;
        const p = this.player,
            e = this.skill(p).effect,
            n = this.nextActive(p.i),
            q = this.players[e === "peek" ? (target ?? this.peekTargets(p).sort((a, b) => (a.i === n ? -1 : b.i === n ? 1 : 0))[0].i) : p.name === "黄四" && target !== null ? target : n];
        p.activeUsed = true;
        if (this.skill(p).trigger === "play") return this.play(cards, "manual");
        if (e === "skip5" || e === "sandstorm" || e === "bomb") {
            const mode = e === "skip5" && cards[0].r !== 5 ? (this.active.length === 2 ? "skip5" : "direction") : e;
            if (e === "skip5") {
                if (cards[0].r === 5) p.usedSkip5 = true;
                else p.usedDirection = true;
            }
            this.use(p, mode === "direction" ? "手番の進行方向を逆転！" : e === "skip5" ? "5の枚数だけ手番を飛ばす！" : e === "sandstorm" ? cards.length + "枚の3（ジョーカー代用可）で砂嵐！ 場を流す！" : "指定数字 " + (DF_LABEL[target] || target) + " を爆食！");
            return this.play(cards, mode, target)
        }
        if (["wild", "pair", "split", "splitAny", "pair3", "step", "counter"].includes(e)) {
            if (e === "splitAny") p.passes = 0;
            this.use(p, e === "wild" ? "実物札をジョーカーに変化！" : e === "pair" ? "単体の場に2枚組！" : e === "split" ? "2枚組の場に単体で対抗！" : e === "counter" ? "スペードで切り札を撃破！" : "1つ弱い札で割り込み！");
            return this.play(cards, e)
        }
        if (e === "flip" || e === "flipStuck") {
            p.flip = true;
            this.use(p, "自分だけ強弱を逆転！")
        }
        if (e === "reverse") {
            this.back = !this.back;
            this.use(p, "場の強弱を逆転！");
            this.note(this.back ? "11バックと同じ逆転が発生。" : "一時逆転が解除。", p.i, null, this.back ? "rule-eleven" : "rule-eleven-back")
        }
        if (e === "tribute") {
            for (const a of this.players)
                if ([p.i, q.i].includes(a.intel?.seat)) a.intel = null;
            const pool = q.hand.slice(),
                xs = [];
            for (let k = 0; k < 2; k++) xs.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
            p.hand = p.hand.filter(a => !cards.includes(a)).concat(xs).sort(dfSort);
            q.hand = pool.concat(cards).sort(dfSort);
            this.use(p, q.name + " と手札を2枚交換！")
        }
        if (e === "undo") {
            const x = f => f.cards[0],
                c = x(this.field),
                owner = this.players[this.field.player];
            for (const a of this.players)
                if (a.intel?.seat === owner.i) a.intel = null;
            this.spent = this.spent.filter(a => a !== c);
            owner.hand.push(c);
            owner.hand.sort(dfSort);
            this.use(p, dfLabel(c) + " を " + owner.name + " に戻し、場を流す！");
            this.clearField(p.i)
        }
        if (e === "swap" || e === "trick") {
            for (const a of this.players)
                if ([p.i, q.i].includes(a.intel?.seat)) a.intel = null;
            const c = cards[0],
                pool = q.hand.slice(),
                x1 = pool.splice(Math.floor(this.rng() * pool.length), 1)[0],
                x2 = e === "trick" && p.name !== "黄四" ? pool[Math.floor(this.rng() * pool.length)] : null,
                score = a => a.r === 15 ? 99 : dfStrength(a.r, this.effective()),
                x = x2 && score(x2) > score(x1) ? x2 : x1;
            p.hand = p.hand.filter(a => a !== c).concat(x).sort(dfSort);
            q.hand = q.hand.filter(a => a !== x).concat(c).sort(dfSort);
            this.use(p, q.name + " と手札を1枚交換！" + (p.name === "四不像" ? " 提示：" + dfLabel(c) : ""))
        }
        if (e === "recycle") {
            for (const a of this.players)
                if (a.intel?.seat === p.i) a.intel = null;
            const c = cards[0],
                x = this.recycleCards()[0];
            this.spent = this.spent.filter(a => a !== x).concat(c);
            p.hand = p.hand.filter(a => a !== c).concat(x).sort(dfSort);
            this.use(p, "捨て札の " + dfLabel(x) + " と交換！")
        }
        if (e === "peek") {
            p.peeked.add(q.i);
            p.intel = {
                name: q.name,
                cards: p.name === "谛听" ? [this.moves(q).length ? "合法札あり" : "合法札なし"] : q.hand.map(c => ({
                    c,
                    k: this.rng()
                })).sort((a, b) => a.k - b.k).slice(0, 3).map(x => dfLabel(x.c)),
                seat: q.i
            };
            const stop = this.skill(p).stop !== false && q.i === n && this.field && this.field.player !== q.i && !this.passed.has(q.i) && q.hand.length <= 2;
            this.use(p, q.name + " の手札を確認！" + (stop ? " 上がりを阻止し、この場で強制パス！" : ""));
            if (stop) {
                const guard = this.skill(q);
                if (q.uses && !darkPlayer(q) && ["forcedPass", "guard"].includes(guard.when)) this.use(q, "強制パスを防ぎました！");
                else if (!this.bondGuard(q, "強制パス")) this.passed.add(q.i)
            }
        }
        return true
    }
    // CPUも人間と同じ発動条件・カード選択を利用。
    // 副能力は主能力と独立。ルール改定は次局開始時に設定値へ戻す。
    secondaryChoices(p = this.player) {
        if (p.name === "大发") return Object.keys(this.baseRules).map(k => ({
            id: k,
            label: DF_RULE_LABEL[k] + "を" + (this.options[k] ? "無効" : "有効") + "（この局）"
        }));
        if (p.name === "壮壮") return [{
            id: "shield",
            label: "4切り（実物4を1枚出す）"
        }];
        if (p.name === "吐宝鼠") return [{
            id: "gem-swap",
            label: "宝珠1：捨て札の♦と交換" + (this.gemCard() ? "（" + dfLabel(this.gemCard()) + "）" : "")
        }, {
            id: "gem-clear",
            label: "宝珠3：場を流す"
        }];
        return []
    }
    gemCard() {
        return this.recycleCards().find(c => c.s === "♦")
    }
    canSecondary(id, cards = []) {
        const p = this.player;
        if (this.phase !== "play" || !this.options.skills || !this.secondaryChoices().some(x => x.id === id)) return false;
        if (p.name === "吐宝鼠") return p.gemTurn !== p.turnSerial && (id === "gem-clear" ? p.gems >= 3 && !!this.field && p.hand.length >= 4 : p.gems >= 1 && cards.length === 1 && cards[0].r !== 15 && p.hand.includes(cards[0]) && !!this.gemCard());
        if (p.secondaryUsed >= p.secondaryBudget) return false;
        if (p.name === "大发") return id !== "run" || this.field?.kind !== "run";
        return id === "shield" && cards.length === 1 && cards[0].r === 4 && this.canPlay(cards)
    }
    activateSecondary(id, cards = []) {
        if (!this.canSecondary(id, cards)) return false;
        const p = this.player;
        if (p.name === "吐宝鼠") {
            p.bondSkillUsed = true;
            p.gemTurn = p.turnSerial;
            p.gems -= id === "gem-clear" ? 3 : 1;
            if (id === "gem-clear") {
                this.note(p.name + " · 宝珠の選択：宝珠3個で場を流す！", p.i, "宝珠の選択");
                this.clearField(p.i);
                return true
            }
            const c = cards[0],
                x = this.gemCard();
            this.spent = this.spent.filter(a => a !== x).concat(c);
            p.hand = p.hand.filter(a => a !== c).concat(x).sort(dfSort);
            for (const q of this.players)
                if (q.intel?.seat === p.i) q.intel = null;
            this.note(p.name + " · 宝珠の選択：" + dfLabel(x) + " を回収！", p.i, "宝珠の選択");
            return true
        }
        p.secondaryUsed++;
        p.bondSkillUsed = true;
        if (id === "shield") {
            this.note(p.name + " · 騎士の盾：4切り発動！", p.i, "騎士の盾・4切り");
            return this.play(cards, "shield")
        }
        this.options[id] = !this.options[id];
        this.note(p.name + " · 規則改定：" + DF_RULE_LABEL[id] + "を" + (this.options[id] ? "有効" : "無効") + "に変更（この局終了まで）！", p.i, "規則改定", "rule-change");
        return true
    }
    tryCpuSkill() {
        const p = this.player,
            s = this.skill(p),
            e = s.effect,
            m = this.moves();
        if (p.name === "壮壮" && this.field && p.hand.length <= 5) {
            const c = m.find(cs => cs.length === 1 && cs[0].r === 4);
            if (c && this.activateSecondary("shield", c)) return true
        }
        if (p.name === "大发" && this.canSecondary("run") && !this.field && !this.options.run) {
            this.options.run = true;
            const has = this.moves().some(cs => cs.length >= 3 && dfGroup(cs, true)?.kind === "run");
            this.options.run = false;
            if (has && this.activateSecondary("run")) return true
        }
        if (p.name === "大发" && this.options.eight && this.canSecondary("eight") && !p.hand.some(c => c.r === 8) && this.active.some(q => q !== p && q.hand.length <= 3) && this.activateSecondary("eight")) return true;
        if (p.name === "大发" && this.canSecondary("eight") && !this.options.eight && m.some(cs => cs.some(c => c.r === 8)) && p.hand.length <= 5 && this.activateSecondary("eight")) return true;
        if (p.name === "吐宝鼠" && this.canSecondary("gem-clear") && !m.length && this.activateSecondary("gem-clear")) return true;
        if (p.name === "吐宝鼠" && p.gems && p.hand.length > 2) {
            const c = p.hand.filter(x => x.r !== 15).sort((a, b) => dfStrength(a.r, this.effective()) - dfStrength(b.r, this.effective()))[0],
                x = this.gemCard();
            if (c && x && dfStrength(x.r, this.effective()) > dfStrength(c.r, this.effective()) + 4 && this.activateSecondary("gem-swap", [c])) return true
        }
        if (s.when !== "active" || !p.uses || p.activeUsed) return false;
        if (s.scope === "match" && p.uses === 1 && this.round < this.options.rounds && p.hand.length > 5 && m.length) return false;
        if (["flip", "reverse", "flipStuck"].includes(e)) return !m.length && this.activate();
        if (e === "peek") {
            const n = this.nextActive(p.i),
                q = this.peekTargets(p).sort((a, b) => (a.i === n && a.hand.length <= 2 ? -1 : b.i === n && b.hand.length <= 2 ? 1 : a.hand.length - b.hand.length))[0];
            return !!q && (q.hand.length <= 6 || p.hand.length <= 5) && this.activate([], q.i)
        }
        if (e === "undo") return !m.length && this.activate();
        const options = this.skillCards().filter(cs => this.canActivate(cs));
        if (!options.length) return false;
        if (s.trigger === "play") {
            // 早い消費を避け、1回しか残っていない時は中盤以降や相手の上がり際を優先。
            const urgent = p.hand.length <= 6 || this.active.some(q => q !== p && q.hand.length <= 3);
            if (e === "revolt") {
                const rev = this.effective(p),
                    low = p.hand.filter(c => c.r !== 15 && dfStrength(c.r, rev) < (rev ? -9 : 9)).length;
                return (urgent || low >= p.hand.length / 2) && this.activate(options[0])
            }
            if (!urgent && p.uses === 1) return false;
            return this.activate(options[0])
        }
        if (e === "skip5") {
            const urgent = p.hand.length <= 6 || this.active.some(q => q !== p && q.hand.length <= 3),
                fives = options.filter(cs => cs[0].r === 5),
                next = this.players[this.nextActive(p.i)];
            if (urgent && fives.length) return this.activate(fives.sort((a, b) => b.length - a.length)[0]);
            const rev = options.find(cs => cs[0].r !== 5);
            return !!rev && next?.hand.length <= 3 && this.activate(rev)
        }
        if (e === "sandstorm") return (!m.length || p.hand.length <= 6 || this.active.some(q => q !== p && q.hand.length <= 3)) && this.activate(options.sort((a, b) => Number(a.some(c => c.r === 15)) - Number(b.some(c => c.r === 15)) || b.length - a.length)[0]);
        if (e === "bomb") {
            const cs = options[0],
                remaining = p.hand.filter(c => !cs.includes(c) && c.r !== 15),
                counts = new Map();
            for (const c of remaining) counts.set(c.r, (counts.get(c.r) || 0) + 1);
            const rank = [...counts].sort((a, b) => b[1] - a[1] || dfStrength(a[0], this.effective()) - dfStrength(b[0], this.effective()))[0];
            return !!rank && (rank[1] >= 2 || p.hand.length <= 5) && this.activate(cs, rank[0])
        }
        if (["pair", "split", "splitAny", "pair3"].includes(e)) return this.activate(options[0]);
        if (["wild", "step", "counter"].includes(e)) return (!m.length) && this.activate(options[0]);
        const weak = options.sort((a, b) => dfStrength(a[0].r, this.effective()) - dfStrength(b[0].r, this.effective()))[0];
        if (e === "swap" || e === "trick" || e === "tribute") return (!m.length || p.hand.length <= 5) && this.activate(weak);
        if (e === "recycle") return dfStrength(this.recycleCards()[0].r, this.effective()) > dfStrength(weak[0].r, this.effective()) && this.activate(weak);
        return false
    }
    // CPUは隠れた手札を見ず、選択肢から弱い札と多枚数の組を優先。革命・8切りも考慮。
    chooseMove() {
        const choices = this.moves(),
            p = this.player;
        if (!choices.length) return null;
        const score = cs => {
            const g = dfGroup(cs, this.options.run || this.field?.kind === "run");
            if (cs.length === p.hand.length) return -10000;
            const strength = g.jokerSingle ? 30 : dfStrength(g.rank, this.effective()) + (this.effective() ? 16 : 0);
            // 看破で得た公開直後の手札情報は判断材料にする（他の隠れ札は見ない）。
            const known = p.intel?.cards || [],
                unanswerable = known.length && g.count === 1 && !g.jokerSingle && known.every(x => x !== "JOKER" && dfStrength(({
                    A: 14,
                    K: 13,
                    Q: 12,
                    J: 11
                } [x.slice(0, -1)] || +x.slice(0, -1)), this.reversed) <= dfStrength(g.rank, this.reversed));
            return strength - (unanswerable ? 3 : 0) - (this.field ? 0 : cs.length * 4) + (g.joker ? 9 : 0) + (g.count === 4 && this.options.revolution ? 3 : 0) - (g.rank === 8 && this.options.eight ? 3 : 0)
        };
        return choices.sort((a, b) => score(a) - score(b) || b.length - a.length)[0]
    }
    skillContext(p, g) {
        const suits = new Set(g.cards.filter(c => c.r !== 15).map(c => c.s));
        for (const s of suits) p.suits.add(s);
        return {
            rank: g.rank,
            count: g.count,
            joker: g.joker,
            left: p.hand.length,
            suits,
            allSuits: p.suits.size === 4,
            previous: p.previous,
            previousCount: p.previousCount,
            plays: p.plays,
            passes: p.passes,
            round: this.round,
            jokerEnabled: this.options.joker,
            revolution: this.revolution,
            revolutionEnabled: this.options.revolution,
            most: this.active.every(q => q.hand.length <= p.hand.length),
            opponentNear: this.active.some(q => q !== p && q.hand.length <= 3)
        }
    }
    play(cards, mode = null, targetRank = null) {
        if (this.demand?.global && !this.matchesDemand(cards, this.player)) return false;
        if ((!mode || mode === "shield") && !this.canPlay(cards)) return false;
        const p = this.player,
            raw = dfGroup(cards, this.options.run || this.field?.kind === "run");
        if (!raw || !cards.every(c => p.hand.includes(c))) return false;
        const g = mode === "wild" ? {
                ...raw,
                rank: null,
                jokerSingle: true,
                joker: true
            } : raw,
            counter = mode === "counter" || mode !== "sandstorm" && this.field?.jokerSingle && g.count === 1 && g.rank === 3 && cards[0].s === "♠";
        p.flip = false;
        this.singleLead = false;
        p.reservedDF = null;
        if (this.mixedSeat === p.i) this.mixedSeat = null;
        if (this.demand?.seat === p.i) this.demand = null;
        for (const q of this.players)
            if (q.intel?.seat === p.i) q.intel = null;
        p.hand = p.hand.filter(c => !cards.includes(c));
        this.spent.push(...cards);
        p.plays++;
        if (cards.some(c => c.s === "♦")) p.bondDiamond = true;
        this.field = {
            ...g,
            player: p.i
        };
        this.action = {
            actor: p.i,
            clear: mode === "shield" || !!counter || mode === "pair" && g.rank === 2 || mode === "sandstorm",
            skip: false,
            skipCount: mode === "skip5" ? cards.length : 0,
            eightCut: false
        };
        this.note(p.name + "： " + cards.map(dfLabel).join(" "));
        if (g.kind === "run") this.note("同じマークの" + g.count + "枚を階段出し！", p.i, null, "rule-run");
        if (mode === "shield") this.note("4切り！ 場を流します。", p.i, null, "rule-four");
        if (this.options.skills && p.name === "吐宝鼠" && cards.some(c => c.s === "♦")) p.gems = Math.min(3, p.gems + 1);
        if (mode === "sandstorm") this.note("砂嵐！ " + cards.length + "枚で場を流します。", p.i, null, "rule-sandstorm");
        if (mode === "direction") {
            this.direction *= -1;
            this.note("手番の順番が変わりました。", p.i, null, this.direction < 0 ? "rule-reverse" : "rule-reverse-back")
        }
        if (mode === "skip5") this.note("5スキップ！ " + cards.length + "人分の手番を飛ばします。", p.i, null, "rule-skip5");
        if (mode === "bomb") this.bombRank(targetRank, p);
        if (mode === "pair" && g.rank === 2) this.note("双尾の大逆転！ 2のペアで場を流します。", p.i, null, "rule-combo");
        if (counter) this.note((mode === "counter" ? "スペード返し" : "♠3返し") + "！ 場を流します。", p.i, null, "rule-counter");
        if (this.options.revolution && (g.kind === "run" ? g.count >= 4 : g.count === 4)) {
            this.revolution = !this.revolution;
            this.note(this.revolution ? "革命！ 強さが逆転します。" : "革命返し！ 革命が解除されました。", p.i, null, this.revolution ? "rule-revolution" : "rule-revolution-back")
        }
        const count = r => g.kind === "run" || ["wild", "counter"].includes(mode) ? 0 : cards.filter(c => c.r === r).length;
        if (this.options.back && count(11)) {
            this.back = !this.back;
            this.note(this.back ? "11バック！ 場が流れるまで強さが逆転。" : "11バック解除！", p.i, null, this.back ? "rule-eleven" : "rule-eleven-back")
        }
        if (this.options.eight && count(8) && (this.demand?.global || mode === "manual" && p.name === "大发" && this.skill(p).effect === "demand")) {
            this.note("厳格な数字指定：8切り無効。", p.i, null, "rule-demand")
        } else if (this.options.eight && count(8)) {
            this.action.clear = true;
            this.action.eightCut = true;
            this.note("8切り！ 場を流します。", p.i, null, "rule-eight")
        }
        // 7/10の追加操作を先に処理し、その後に固有スキルを処理する。
        this.tasks = [];
        if (this.options.seven && count(7)) this.tasks.push({
            kind: "send",
            count: count(7),
            skill: false
        });
        if (this.options.ten && count(10)) this.tasks.push({
            kind: "discard",
            count: count(10),
            skill: false
        });
        const ctx = this.skillContext(p, g),
            skill = this.skill(p);
        if (this.options.skills && p.uses > 0 && p.hand.length && g.kind !== "run" && (skill.when === "play" || mode === "manual" && skill.trigger === "play") && skill.check(ctx)) {
            if (skill.effect === "lock" && !this.action.clear && !this.lock) {
                this.lock = [...ctx.suits][0];
                this.use(p, this.lock + " 縛り！");
                this.note(this.lock + " 以外の実物札を出せません。", p.i, null, "rule-lock")
            } else if (skill.effect === "direction" && this.active.length > 2) {
                this.direction *= -1;
                this.use(p, this.direction < 0 ? "反時計回り！" : "時計回り！");
                this.note("手番の順番が変わりました。", p.i, null, this.direction < 0 ? "rule-reverse" : "rule-reverse-back")
            } else if (skill.effect === "demand" && !this.action.clear) {
                const order = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 2];
                if (this.reversed) order.reverse();
                const rank = order[order.indexOf(g.rank) + 1];
                if (rank !== undefined) {
                    this.action.demandRank = rank;
                    this.action.globalDemand = p.name === "大发";
                    this.use(p, this.action.globalDemand ? "場が流れるまで数字指定！" : "次の相手に " + (DF_LABEL[rank] || rank) + " を指定！")
                }
            } else if (skill.effect === "revolt") {
                this.revolution = !this.revolution;
                const combo = p.hand.length <= 4;
                this.use(p, (this.revolution ? "三枚革命！" : "三枚革命返し！") + (combo ? " さらに場を流す！" : ""));
                if (combo) this.action.clear = true;
                this.note(this.revolution ? "三枚革命！ 強さが逆転。" : "三枚革命返し！ 革命解除。", p.i, null, this.revolution ? "rule-revolution" : "rule-revolution-back")
            } else if (skill.effect === "mixed") {
                this.use(p, "次の相手は赤黒混合の組のみ！");
                this.action.mixed = true
            } else if (skill.effect === "clear" && !this.action.clear) {
                if (p.name === "穷大长") this.action.singleLead = true;
                this.use(p, "場を流す！");
                this.action.clear = true;
                if (p.name === "盘湖") p.suits.clear();
                if (p.name === "狻猊") p.passes = 0
            } else if (skill.effect === "skip") this.action.skip = true;
            else if (skill.effect === "discard" || skill.effect === "send") this.tasks.push({
                kind: skill.effect,
                count: 1,
                skill: true
            })
        }
        if (this.options.skills && p.name === "流星" && p.uses && p.starsDF >= 2 && p.hand.length > 1 && g.kind !== "run") {
            const x = p.hand.find(c => c.r === g.rank && c.r !== 15);
            if (x) {
                p.starsDF = 0;
                p.hand = p.hand.filter(c => c !== x);
                this.spent.push(x);
                this.use(p, dfLabel(x) + " を追加捨て！")
            }
        }
        if (bondLeft(p, "brothers") && g.count === 1 && !g.joker && [11, 12, 13, 14, 2].includes(g.rank)) this.action.bondDiscard = true;
        p.previous = g.rank;
        p.previousCount = g.count;
        this.processTasks();
        return true
    }
    // 通常の渡し／捨てとスキルを逐次処理する。選択はプレイヤーまたはCPUから受け取る。
    processTasks() {
        const p = this.players[this.action.actor];
        this.pending = null;
        while (this.tasks.length) {
            const t = this.tasks.shift();
            t.count = Math.min(t.count, Math.max(0, p.hand.length - (t.skill ? 1 : 0)));
            if (t.count <= 0) continue;
            if (t.skill && t.kind === "discard" && p.name === "战虎" && !p.hand.some(c => c.r >= 3 && c.r < 10)) continue;
            if (t.skill && t.kind === "discard" && p.name === "黄五" && !p.hand.some(c => c.r !== 15)) continue;
            if (!t.skill) this.note((t.kind === "send" ? "7渡し：次の相手へ" : "10捨て：手札から") + t.count + "枚" + (t.kind === "send" ? "渡す。" : "捨てる。"), p.i, null, t.kind === "send" ? "rule-seven" : "rule-ten");
            if (t.kind === "send") {
                t.target = this.nextActive(p.i);
                if (t.target === null) continue;
                const target = this.players[t.target],
                    guard = this.skill(target);
                if (t.skill) this.use(p, "次の相手へ札を1枚渡す！");
                if (this.options.skills && target.uses > 0 && !darkPlayer(target) && ["receive", "guard"].includes(guard.when) && guard.check({
                        left: target.hand.length
                    })) {
                    const blocked = Math.min(t.count, guard.amount || 1);
                    this.use(target, "受け取る札を" + blocked + "枚防ぎました！");
                    if (target.name === "混沌") {
                        const kept = p.hand.slice().sort(dfSort).slice(0, blocked);
                        t.protectedIds = kept.map(c => c.id);
                        this.note(p.name + " に返却：" + kept.map(dfLabel).join(" "));
                    }
                    t.count -= blocked
                }
                if (t.count > 0 && this.bondGuard(target, "受け取る札1枚")) t.count--;
            } else if (t.skill) this.use(p, "追加で札を1枚捨てる！");
            if (t.skill && t.kind === "discard" && p.name === "战虎" && !p.hand.some(c => c.r >= 3 && c.r < 10)) continue;
            if (t.count <= 0) continue;
            this.pending = {
                ...t,
                actor: p.i
            };
            this.phase = "choose";
            return
        }
        this.completePlay()
    }
    choose(cards) {
        const t = this.pending;
        if (this.phase !== "choose" || !t) return false;
        const p = this.players[t.actor];
        if (cards.length !== t.count || new Set(cards).size !== cards.length || !cards.every(c => p.hand.includes(c) && !t.protectedIds?.includes(c.id)) || t.skill && t.kind === "discard" && ((p.name === "战虎" && cards.some(c => c.r < 3 || c.r >= 10)) || (p.name === "黄五" && cards.some(c => c.r === 15)))) return false;
        p.hand = p.hand.filter(c => !cards.includes(c));
        if (t.kind === "send") {
            const q = this.players[t.target];
            for (const x of this.players)
                if (x.intel?.seat === q.i) x.intel = null;
            q.hand.push(...cards);
            q.hand.sort(dfSort);
            this.note(p.name + " が " + q.name + " に " + cards.length + "枚渡しました。")
        } else {
            this.spent.push(...cards);
            this.note(p.name + " が " + cards.length + "枚捨てました。")
        }
        this.processTasks();
        return true
    }
    chooseWeak() {
        const p = this.players[this.pending.actor],
            rev = this.reversed;
        return p.hand.filter(c => !this.pending.protectedIds?.includes(c.id) && !(this.pending.skill && this.pending.kind === "discard" && (p.name === "战虎" && (c.r < 3 || c.r >= 10) || p.name === "黄五" && c.r === 15))).sort((a, b) => (a.r === 15 ? 99 : dfStrength(a.r, rev)) - (b.r === 15 ? 99 : dfStrength(b.r, rev))).slice(0, this.pending.count)
    }
    pass() {
        if (this.phase !== "play" || !this.field) return false;
        const p = this.player;
        const stuck = !this.moves(p).length;
        if (this.mixedSeat === p.i) this.mixedSeat = null;
        p.reservedDF = null;
        if (this.options.skills && p.name === "流星" && stuck) p.starsDF = Math.min(2, p.starsDF + 1);
        if (this.options.skills && p.name === "谢兰兰" && p.uses && stuck) {
            const x = p.hand.find(c => c.r !== 15);
            if (x) {
                p.reservedDF = x.id;
                this.use(p, "予約札 " + dfLabel(x) + " を公開！")
            }
        }
        if (this.demand?.seat === p.i && this.moves().length) return false;
        if (this.demand?.seat === p.i) this.demand = null;
        p.flip = false;
        p.passes++;
        p.bondPassed = true;
        const skill = this.skill(p);
        this.note(p.name + "：パス");
        if (this.options.skills && p.uses > 0 && skill.when === "pass" && skill.check({
                left: p.hand.length,
                passes: p.passes,
                canPlay: this.moves().length > 0
            })) {
            if (skill.effect === "soft") {
                const next = this.nextSeat(p.i, q => q.i !== p.i && q.i !== this.field.player && q.hand.length && !this.passed.has(q.i));
                if (next !== null) {
                    this.use(p, "パスしてもこの場に残る！");
                    this.turn = next;
                    this.player.activeUsed = false;
                    this.player.turnSerial++;
                    return true
                }
            } else {
                this.use(p, "場を流し、自分から出し直す！");
                this.clearField(p.i);
                return true
            }
        }
        this.passed.add(p.i);
        this.advance(p.i);
        return true
    }
    // 追加連携は通常処理と固有能力が終わってから発動。最後の1枚を保護し、場札を捏造しない。
    extraBondPlay(p, a) {
        const g = this.field;
        if (!g || !p.hand.length) return;
        const discard = (id, condition) => {
            if (!condition || p.hand.length < 2 || !bondLeft(p, id)) return;
            const c = p.hand.filter(x => x.r !== 15).sort((x, y) => dfStrength(x.r, this.reversed) - dfStrength(y.r, this.reversed))[0];
            if (!c || !bondSpend(p, id)) return;
            p.hand = p.hand.filter(x => x !== c);
            this.spent.push(c);
            for (const q of this.players)
                if (q.intel?.seat === p.i) q.intel = null;
            this.bondNote(p, dfLabel(c) + " を追加で捨てた！", id)
        };
        discard("cheer", p.passes >= 2);
        discard("yellowBro", g.count === 2 && !g.joker);
        const natural = g.count === 1 && !g.joker;
        if (!a.clear && !this.demand?.global && !a.globalDemand && natural) {
            if (p.suits.has("♥") && p.suits.has("♦") && bondSpend(p, "snakeBloom")) {
                a.clear = true;
                this.bondNote(p, "赤い2マークの連携で場を流す！", "snakeBloom")
            }
            if (!a.clear && p.passes > 0 && p.hand.length <= 4 && [11, 12, 13].includes(g.rank) && bondSpend(p, "tigerRabbit")) {
                a.clear = true;
                this.bondNote(p, "強札で場を流す！", "tigerRabbit")
            }
        }
        if (!a.clear && !a.skipCount && g.count >= 3 && this.active.length > 1 && bondSpend(p, "chaos48")) {
            a.skipCount = 1;
            this.bondNote(p, "次の1体を飛ばす！", "chaos48")
        }
        if (p.suits.size >= 3 && this.active.length >= 3 && bondSpend(p, "primal")) {
            this.direction *= -1;
            this.bondNote(p, "手番方向を反転！", "primal");
            this.note("手番の順番が変わりました。", p.i, null, this.direction < 0 ? "rule-reverse" : "rule-reverse-back")
        }
        if (p.plays >= 2 && bondLeft(p, "watchBird")) {
            const q = this.players[this.nextActive(p.i)];
            if (q && q.hand.length <= 5 && !p.peeked.has(q.i) && bondSpend(p, "watchBird")) {
                p.peeked.add(q.i);
                p.intel = {
                    name: q.name,
                    cards: q.hand.map(dfLabel),
                    seat: q.i
                };
                this.bondNote(p, q.name + " の手札を確認！（内容非公開）", "watchBird")
            }
        }
    }
    completePlay() {
        const a = this.action,
            p = this.players[a.actor];
        this.pending = null;
        this.action = null;
        this.phase = "play";
        if (a.bondDiscard && p.hand.length >= 2) {
            const c = p.hand.filter(c => c.r !== 15).sort((a, b) => dfStrength(a.r, this.reversed) - dfStrength(b.r, this.reversed))[0];
            if (c && bondSpend(p, "brothers")) {
                p.hand = p.hand.filter(x => x !== c);
                this.spent.push(c);
                for (const q of this.players)
                    if (q.intel?.seat === p.i) q.intel = null;
                this.bondNote(p, dfLabel(c) + " を追加で捨てた！", "brothers")
            }
        }
        this.extraBondPlay(p, a);
        if (!p.hand.length) {
            this.finish.push(p.i);
            if (p.uses && this.skill(p).effect === "bonus" && this.finish.length <= Math.min(2, this.players.length - 1) && p.suits.size >= 3) {
                const n = p.suits.size === 4 ? 2 : 1;
                p.points += n;
                p.bonusPoints += n;
                this.use(p, "順位点に加えて+" + n + "点！")
            }
            this.note(p.name + "：" + this.rankNames[this.finish.length - 1] + "で上がり！", p.i, null, "rule-finish");
            // 二局目以降、前局大富豪が最初に上がれなかった瞬間に都落ち。残り札は捨て札ゾーンへ。
            if (this.options.fall && this.finish.length === 1 && this.previousOrder && this.previousOrder[0] !== p.i) {
                const q = this.players[this.previousOrder[0]];
                if (q.uses && this.skill(q).effect === "fallguard") {
                    this.use(q, "都落ちを免れました！")
                } else {
                    this.fallen.push(q.i);
                    this.spent.push(...q.hand);
                    q.hand = [];
                    this.passed.delete(q.i);
                    this.note(q.name + "：都落ち！ 大貧民が確定。", q.i, null, "fall")
                }
            }
        }
        if (this.finish.length + this.fallen.length >= this.size - 1) {
            this.completeRound();
            return
        }
        if (a.skip && !a.clear && p.hand.length > 0 && p.uses > 0) {
            const next = this.nextSeat(p.i, q => q.i !== p.i && q.hand.length && !this.passed.has(q.i));
            if (next !== null) {
                this.use(p, this.players[next].name + " をこの場でパスさせる！");
                const target = this.players[next],
                    guard = this.skill(target);
                if (this.options.skills && target.uses > 0 && !darkPlayer(target) && ["forcedPass", "guard"].includes(guard.when)) {
                    this.use(target, "強制パスを防ぎました！")
                } else if (!this.bondGuard(target, "強制パス")) this.passed.add(next)
            }
        }
        if (a.eightCut && a.clear && this.offerStop8(p.i)) return;
        if (a.clear) {
            this.clearField(p.i);
            if (a.singleLead) this.singleLead = true;
        } else if (a.skipCount > 0) {
            this.advanceSkipping(p.i, a.skipCount)
        } else {
            this.advance(p.i);
            if (a.mixed && this.field && this.turn !== p.i) this.mixedSeat = this.turn;
            if (a.demandRank !== undefined && this.field && this.phase === "play") {
                const q = this.player;
                if (a.globalDemand) {
                    this.demand = {
                        global: true
                    };
                    this.note("場が流れるまで連続数字縛り。", p.i, null, "rule-demand")
                } else if (this.demand?.global) {} else if (q.name === "荔枝" && q.uses && !darkPlayer(q)) this.use(q, "数字指定を防いだ！");
                else if (!this.bondGuard(q, "数字指定")) {
                    this.demand = {
                        seat: q.i,
                        rank: a.demandRank
                    };
                    this.note(q.name + " は " + (DF_LABEL[a.demandRank] || a.demandRank) + " 限定。", p.i, null, "rule-demand")
                }
            }
        }
    }
    // Qボンバー：各神獣の最後の1枚は残す。手番外の上がり・都落ちを生じさせない。
    bombRank(rank, actor) {
        for (const q of this.active) {
            const hits = q.hand.filter(c => c.r === rank).slice(0, Math.max(0, q.hand.length - (q !== actor && q.hand.length <= 2 ? 2 : 1)));
            if (!hits.length) continue;
            q.hand = q.hand.filter(c => !hits.includes(c));
            this.spent.push(...hits);
            for (const x of this.players)
                if (x.intel?.seat === q.i) x.intel = null;
            this.note(q.name + "：Qボンバーで " + hits.length + "枚捨てた。")
        }
        this.note("Qボンバー！ " + (DF_LABEL[rank] || rank) + " を全員から除去（最後の1枚は保護）。", actor.i, null, "rule-bomb")
    }
    offerStop8(actor) {
        if (!this.options.skills) return false;
        const p = this.active.find(q => q.i !== actor && this.skill(q).effect === "stop8" && q.uses > 0 && q.hand.some(c => c.r === 4));
        if (!p) return false;
        this.pendingStop = {
            actor,
            seat: p.i
        };
        this.turn = p.i;
        this.phase = "stop8";
        return true
    }
    canStop8(cards) {
        const e = this.pendingStop,
            p = this.player;
        return !!(this.phase === "stop8" && e && p.i === e.seat && p.uses > 0 && cards.length >= 1 && cards.length <= 2 && new Set(cards).size === cards.length && cards.every(c => c.r === 4 && p.hand.includes(c)))
    }
    decideStop8(cards = null) {
        if (this.phase !== "stop8" || !this.pendingStop) return false;
        const e = this.pendingStop,
            p = this.player;
        if (cards !== null && !this.canStop8(cards)) return false;
        this.pendingStop = null;
        if (cards === null) {
            this.clearField(e.actor);
            return true
        }
        this.passed.clear();
        this.lock = null;
        this.demand = null;
        this.phase = "play";
        p.activeUsed = true;
        this.use(p, "8切りを4の" + cards.length + "枚で止めた！");
        this.note("4止め！ 場札を4の" + cards.length + "枚に変更。", p.i, null, "rule-stop8");
        return this.play(cards, "stop8")
    }
    cpuStop8() {
        const p = this.player,
            fours = p.hand.filter(c => c.r === 4).slice(0, 2),
            actor = this.players[this.pendingStop.actor];
        return this.decideStop8(this.canStop8(fours) && (p.hand.length <= 7 || actor.hand.length <= 4 || fours.length === p.hand.length) ? fours : null)
    }
    advanceSkipping(from, count) {
        const order = [];
        for (let n = 1; n < this.size; n++) {
            const q = this.players[(from + n * this.direction + this.size) % this.size];
            if (q.hand.length && !this.finish.includes(q.i) && !this.passed.has(q.i)) order.push(q)
        }
        let skipped = 0;
        for (const q of order) {
            if (skipped >= count) {
                this.turn = q.i;
                this.player.activeUsed = false;
                this.player.turnSerial++;
                return
            }
            const guard = this.skill(q);
            if (this.options.skills && q.uses > 0 && !darkPlayer(q) && ["forcedPass", "guard"].includes(guard.when)) {
                this.use(q, "5スキップを防ぎました！");
                this.turn = q.i;
                q.activeUsed = false;
                q.turnSerial++;
                return
            }
            if (this.bondGuard(q, "5スキップ")) {
                this.turn = q.i;
                q.activeUsed = false;
                q.turnSerial++;
                return
            }
            skipped++;
            this.note(q.name + " の手番を飛ばしました。", from)
        }
        this.clearField(from)
    }
    // 場の最後の出し手以外に参加できる相手がいなければ場を流す。
    advance(from) {
        const owner = this.field.player;
        const next = this.nextSeat(from, q => q.i !== owner && q.hand.length > 0 && !this.finish.includes(q.i) && !this.passed.has(q.i));
        if (next === null) this.clearField(owner);
        else {
            this.turn = next;
            this.player.activeUsed = false;
            this.player.turnSerial++;
            this.phase = "play"
        }
    }
    clearField(leader) {
        this.field = null;
        this.passed.clear();
        this.back = false;
        this.lock = null;
        this.demand = null;
        this.mixedSeat = null;
        this.singleLead = false;
        this.turn = this.players[leader].hand.length ? leader : this.nextActive(leader);
        this.player.activeUsed = false;
        this.player.turnSerial++;
        this.phase = "play";
        this.note("場が流れました。" + this.player.name + " から出し直し。")
    }
    completeRound() {
        const rest = this.players.filter(p => !this.finish.includes(p.i) && !this.fallen.includes(p.i));
        this.finish.push(...rest.map(p => p.i), ...this.fallen);
        this.finish.forEach((i, r) => this.players[i].points += this.size - 1 - r);
        bondSharedPairs(this.players, (id, a, b) => id === "reunion" && this.finish[0] !== a.i && this.finish[0] !== b.i && Math.max(this.finish.indexOf(a.i), this.finish.indexOf(b.i)) >= this.size - 2 ? 1 : ["judge", "underworld"].includes(id) && a.bondSkillUsed && b.bondSkillUsed ? 1 : id === "harvest" && a.bondDiamond && b.bondDiamond ? 1 : id === "family" && [a.i, b.i].includes(this.finish[0]) ? 1 : id === "hospitality" && a.bondPassed && b.bondPassed && ![a.i, b.i].includes(this.finish.at(-1)) ? 1 : extraBondRankAward(id, a, b, this.finish, this.fallen), (pair, a, b, n) => {
            for (const p of [a, b]) {
                p.points += n;
                p.bonusPoints += n
            }
            this.bondNote(a, a.name + "・" + b.name + " それぞれ+" + n + "点", pair.id)
        });
        this.results.push({
            round: this.round,
            order: this.finish.slice(),
            bonus: this.players.map(p => p.bonusPoints)
        });
        this.phase = "result";
        this.pending = null;
        globalThis.GameStats?.end(this, this.round, this.players, [this.finish[0]], this.finished, {
            order: this.finish.map(i => this.players[i].name).join(" / "),
            fallen: this.fallen.length
        });
        this.note("第" + this.round + "局終了：" + this.finish.map((i, r) => this.rankNames[r] + " " + this.players[i].name).join(" ／ "))
    }
    get finished() {
        return this.phase === "result" && this.round >= this.options.rounds
    }
}