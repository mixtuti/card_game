"use strict";
// オリジナルゲーム。物理カードは52枚。選択・能力発動・公開/判定を分離する。
const SN_SUITS = ["♠", "♥", "♦", "♣"],
    SN_RANK = {
        1: "A",
        11: "J",
        12: "Q",
        13: "K"
    };
const snLabel = c => (SN_RANK[c.n] || c.n) + c.s;
// 基本配当の合計は従来と同じ21点。試合ごとに順序だけを変える。
const SN_REWARDS = [1, 2, 2, 3, 4, 4, 5];

function snRewards(rng) {
    const a = SN_REWARDS.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]
    }
    return a
}
const snColor = c => ["♥", "♦"].includes(c.s) ? 1 : 0;

function snDeck(rng) {
    const cards = SN_SUITS.flatMap(s => Array.from({
        length: 13
    }, (_, i) => ({
        id: s + (i + 1),
        s,
        n: i + 1
    })));
    for (let i = cards.length - 1; i > 0; i--) {
        let j = Math.floor(rng() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]]
    }
    return cards
}
class SnackGame {
    constructor(names, rng = Math.random, options = {}) {
        if (names.length < 2 || names.length > 5 || new Set(names).size !== names.length) throw Error("2–5 distinct players");
        this.rng = rng;
        this.options = {
            skills: false,
            bonds: false,
            ...options
        };
        this.players = names.map((name, i) => ({
            name,
            i,
            points: 0,
            hand: [],
            choice: null,
            uses: 0,
            lossStreak: 0,
            winStreak: 0,
            stars: 0,
            suits: new Set(),
            peeked: new Set(),
            readyRound: 1,
            previous: null,
            restriction: null,
            nextRestriction: null
        }));
        this.deck = snDeck(rng);
        this.round = 0;
        this.history = [];
        this.used = [];
        this.events = [];
        this.carry = 0;
        this.rewardDeck = snRewards(rng);
        globalThis.GameStats?.start(this, "snack", this.players, 7, this.options);
        if (this.options.skills) {
            for (const p of this.players) p.uses = this.skill(p) ? skillRoundUses(this.skill(p), p, 1, true) : 0;
            setupBonds(this.players, this.options.bonds, "snack");
            for (const p of this.players)
                if (bondBoost(p, "snack")) this.event(p, getBond(p).title, "連携で固有能力+1回", false)
        }
        for (let i = 0; i < 7; i++)
            for (const p of this.players) p.hand.push(this.deck.pop());
        this.players.forEach(p => this.sort(p));
        this.next();
        this.roundEvents.push(...this.events.map(({
            name,
            skill,
            message
        }) => ({
            name,
            skill,
            message
        })))
    }
    skill(p) {
        return this.options.skills && typeof SN_SKILLS !== "undefined" ? SN_SKILLS[p.name] : null
    }
    sort(p) {
        p.hand.sort((a, b) => a.n - b.n || SN_SUITS.indexOf(a.s) - SN_SUITS.indexOf(b.s))
    }
    event(p, skill, message, cutin = true) {
        this.events.push({
            name: p.name,
            skill,
            message,
            cutin
        });
        if (this.roundEvents) this.roundEvents.push({
            name: p.name,
            skill,
            message
        });
        globalThis.GameStats?.event(this, p.name, skill, cutin ? undefined : BOND_PAIRS.some(b => b.title === skill) ? undefined : "progress")
    }
    use(p, message) {
        spendSkillUse(p);
        this.event(p, this.skill(p).name, message)
    }
    bondEvent(p, message) {
        this.event(p, getBond(p).title, message)
    }
    change(p, delta, skill) {
        const actual = Math.max(0, p.points + delta) - p.points;
        if (actual) {
            p.points += actual;
            this.event(p, skill, (actual > 0 ? "+" : "") + actual + "点")
        }
        return actual
    }
    next() {
        if (this.round >= 7 || this.round && this.phase !== "result") return false;
        this.round++;
        this.target = this.deck.pop();
        this.basePot = this.rewardDeck.pop();
        this.carryIn = this.carry;
        this.pot = this.basePot + this.carryIn;
        this.phase = "choose";
        this.roundEvents = [];
        for (const p of this.players) {
            if (this.round > 1 && this.skill(p)) p.uses = skillRoundUses(this.skill(p), p, this.round, true);
            p.choice = null;
            p.activeUsed = false;
            p.armed = null;
            p.intel = null;
            p.restriction = p.nextRestriction;
            p.nextRestriction = null
        }
        globalThis.GameStats?.begin(this, this.round, this.players);
        if (this.options.skills)
            for (const p of this.players)
                if (skillReportRecovery(this, p, this.skill(p))) this.roundEvents.push({
                    name: p.name,
                    skill: this.skill(p).name,
                    message: "1回復"
                });
        const rotation = this.options.skills && typeof siblingRotation === "function" ? siblingRotation("snack", this.round) : null,
            siblings = this.players.find(p => p.name === "金角 & 银角");
        if (this.options.skills && rotation && siblings) this.event(siblings, rotation.title, rotation.message);
        return true
    }
    candidates(p) {
        if (!p) return [];
        let cards = p.hand.slice();
        const r = p.restriction,
            sk = this.skill(p);
        if (r) {
            const xs = cards.filter(c => r.kind === "rank" ? c.n === r.value : r.kind === "banSuit" ? c.s !== r.value : r.kind === "range" ? (r.value === 0 ? c.n <= 6 : c.n >= 8) : c.s === r.value);
            if (xs.length) cards = xs
        }
        if (sk?.effect === "colorRisk") {
            const xs = cards.filter(c => snColor(c) === snColor(this.target));
            if (xs.length) cards = xs
        }
        if (p.armed) cards = cards.filter(c => c.id === p.armed.id);
        return cards
    }
    recycleCard() {
        return this.used.filter(c => !this.history.some(h => h.target.id === c.id)).sort((a, b) => this.rawDistance(a) - this.rawDistance(b) || Number(b.s === this.target.s) - Number(a.s === this.target.s))[0]
    }
    targets(p) {
        return this.players.filter(q => q !== p && q.hand.length && (p.name === "葡萄" || !p.peeked.has(q.i)))
    }
    canActivate(i, id = null, target = null) {
        const p = this.players[i],
            s = p && this.skill(p);
        if (this.phase !== "choose" || !s || s.when !== "active" || !p.uses || p.choice || p.activeUsed) return false;
        if (s.effect === "peekNext") return this.round < (p.name === "帝江" ? 6 : 7) && this.deck.length > 0;
        if (s.effect === "intel" && p.name === "葡萄" && (this.round < 2 || this.round > 6)) return false;
        if (s.effect === "intel") return target === null ? this.targets(p).length > 0 : this.targets(p).some(q => q.i === target);
        const c = p.hand.find(c => c.id === id);
        if (!c) return false;
        if (s.effect === "recycle") return !!this.recycleCard();
        if (s.effect === "exchange") return this.deck.length > 7 - this.round;
        return ["wild", "mirror", "reverse"].includes(s.effect) && this.candidates(p).includes(c)
    }
    activate(i, id = null, target = null) {
        if (!this.canActivate(i, id, target)) return false;
        const p = this.players[i],
            s = this.skill(p),
            e = s.effect,
            c = p.hand.find(c => c.id === id);
        if (e === "intel" && target === null) return false;
        p.activeUsed = true;
        if (e === "peekNext" && p.name === "帝江") {
            p.intel = {
                name: "次の2局",
                cards: this.rewardDeck.slice(-2).reverse().map((n, j) => "第" + (this.round + j + 1) + "局 基本配当 " + n + "点")
            };
            this.use(p, "次の2局の配当を確認！")
        } else if (e === "peekNext") {
            p.intel = {
                name: "次の目標",
                cards: [snLabel(this.deck.at(-1)), "基本配当 " + this.rewardDeck.at(-1) + "点"]
            };
            p.futureTarget = this.deck.at(-1).n;
            this.use(p, "次の目標カードと基本配当を確認！")
        } else if (e === "intel") {
            const q = this.players[target];
            p.peeked.add(target);
            const seen = p.name === "葡萄" ? q.hand.map(c => ({
                c,
                k: this.rng()
            })).sort((a, b) => a.k - b.k).slice(0, 2).map(x => x.c) : q.hand;
            p.intel = {
                name: q.name,
                cards: seen.map(snLabel),
                seat: q.i,
                ranks: seen.map(c => c.n)
            };
            this.use(p, q.name + " の残り手札を確認！")
        } else if (e === "recycle") {
            const x = this.recycleCard();
            this.used = this.used.filter(a => a !== x).concat(c);
            p.hand = p.hand.filter(a => a !== c).concat(x);
            this.sort(p);
            for (const q of this.players)
                if (q.intel?.seat === p.i) q.intel = null;
            this.use(p, snLabel(x) + " を使用済み札から回収！")
        } else if (e === "exchange") {
            const x = this.deck.shift();
            this.deck.unshift(c);
            p.hand = p.hand.filter(a => a !== c).concat(x);
            this.sort(p);
            for (const q of this.players)
                if (q.intel?.seat === p.i) q.intel = null;
            this.use(p, "控え札と1枚交換！")
        } else {
            p.armed = {
                id: c.id,
                effect: e
            };
            this.use(p, snLabel(c) + " の特殊判定を予約！")
        }
        return true
    }
    choose(i, id) {
        if (this.phase !== "choose") return false;
        const p = this.players[i],
            card = this.candidates(p).find(c => c.id === id);
        if (!card || p.choice) return false;
        p.choice = card;
        if (this.players.every(q => q.choice)) this.resolve();
        return true
    }
    rawDistance(c) {
        return Math.abs(c.n - this.target.n)
    }
    virtualDistance(c, e) {
        const d = this.rawDistance(c);
        return e === "wild" ? (d === 0 ? 0 : Math.max(1, Math.floor(d / 2))) : e === "mirror" ? Math.abs(14 - c.n - this.target.n) : e === "reverse" ? Math.max(this.target.n - 1, 13 - this.target.n) - d : d
    }
    previewDistance(p, c) {
        const sk = this.skill(p),
            e = sk?.effect,
            d = this.virtualDistance(c, p.armed?.id === c.id ? p.armed.effect : null);
        let n = d;
        if (e === "heart" && c.s === "♥") n--;
        if (e === "contrast" && snColor(c) !== snColor(this.target)) n--;
        if (e === "speed" && p.uses && [2, 3].includes(d)) n = d - 2;
        if (e === "seven" && c.n === 7) n = 0;
        if (e === "chain" && p.previous !== null && Math.abs(p.previous - c.n) === 1) n -= 2;
        if (p.bonds && bondLeft(p, "dragons") && d >= 2) n--;
        return Math.max(0, n)
    }
    eligible(p, c) {
        const e = this.skill(p)?.effect;
        return e === "evenRisk" ? c.n % 2 === 0 || c.n === this.target.n : e === "highRisk" ? c.n >= 8 || c.n === this.target.n : true
    }
    chooseCpu(i) {
        const p = this.players[i];
        if (!p || p.choice || this.phase !== "choose") return false;
        const sk = this.skill(p),
            e = sk?.effect,
            weight = this.pot >= 5 ? 2.6 : this.pot <= 2 ? 1.4 : 2,
            base = c => this.previewDistance(p, c) * weight - (c.s === this.target.s ? 1.5 : 0) + (!this.eligible(p, c) ? 40 : 0);
        let legal = this.candidates(p);
        if (sk?.when === "active" && p.uses && !p.activeUsed) {
            const best = Math.min(...legal.map(base));
            if (e === "peekNext" && this.round <= 6 && this.round >= 2) this.activate(i);
            else if (e === "intel") {
                const q = this.targets(p).find(q => q.hand.length <= 5);
                if (q) this.activate(i, null, q.i)
            } else if (e === "recycle" && this.recycleCard() && base(this.recycleCard()) < best && p.hand.length) {
                const worst = p.hand.slice().sort((a, b) => base(b) - base(a))[0];
                this.activate(i, worst.id)
            } else if (e === "exchange" && best >= 5 && p.hand.length >= 2) {
                const worst = p.hand.slice().sort((a, b) => base(b) - base(a))[0];
                this.activate(i, worst.id)
            } else if (["wild", "mirror", "reverse"].includes(e)) {
                const card = legal.filter(c => this.eligible(p, c)).sort((a, b) => this.virtualDistance(a, e) - this.virtualDistance(b, e) || Number(b.s === this.target.s) - Number(a.s === this.target.s))[0];
                if (card && (this.pot >= 3 || this.round >= 6) && best - this.virtualDistance(card, e) * weight >= 3) this.activate(i, card.id)
            }
        }
        legal = this.candidates(p);
        const score = c => base(c) + (p.intel?.ranks?.includes(c.n) ? 1.1 : 0) + (p.intel?.name === "次の目標" && p.futureTarget === c.n && p.hand.length >= 2 ? 2.5 : 0) + (this.players.length - 1) * Math.max(0, 2 - this.rawDistance(c)) * .16 + (p.hand.length > 1 && this.pot <= 2 ? (6 - Math.abs(c.n - 7)) * .24 : 0) + this.rng() * (this.pot >= 5 ? 1.7 : 2.8);
        const best = legal.map(c => ({
            c,
            v: score(c)
        })).sort((a, b) => a.v - b.v)[0];
        return !!best && this.choose(i, best.c.id)
    }
    guard(p, reason) {
        if (this.skill(p)?.effect === "guard" && p.uses) {
            this.use(p, reason + " を防いだ！");
            return true
        }
        return false
    }
    impose(actor, target, kind, value) {
        if (this.round >= 7 || target.nextRestriction || this.guard(target, "出札指定")) return false;
        target.nextRestriction = {
            kind,
            value
        };
        this.use(actor, target.name + " の次局を " + (kind === "rank" ? (SN_RANK[value] || value) : kind === "banSuit" ? value + "以外" : kind === "range" ? (value === 0 ? "A〜6" : "8〜K") : value) + " に指定！（持っている場合）");
        return true
    }
    resolve() {
        if (this.phase !== "choose" || this.players.some(p => !p.choice)) return false;
        const count = new Map();
        for (const p of this.players) count.set(p.choice.n, (count.get(p.choice.n) || 0) + 1);
        const rows = this.players.map(p => ({
            i: p.i,
            card: p.choice,
            collision: count.get(p.choice.n) > 1,
            rescued: false,
            eligible: this.eligible(p, p.choice),
            distance: this.rawDistance(p.choice)
        }));
        // 第1段階：物理札の取り合いを確定し、個人の特殊判定を適用。
        for (const row of rows) {
            const p = this.players[row.i],
                s = this.skill(p),
                e = s?.effect,
                c = row.card,
                d = row.distance;
            if (row.collision && e === "rescue" && p.uses) {
                row.rescued = true;
                this.use(p, "取り合いから復帰！")
            }
            if (row.collision && !row.rescued || !row.eligible) {
                row.eligible = false;
                continue
            }
            row.distance = this.virtualDistance(c, p.armed?.effect);
            if (e === "contrast" && snColor(c) !== snColor(this.target) && row.distance > 0) {
                row.distance--;
                this.use(p, "異色で距離−1！")
            }
            if (e === "heart" && c.s === "♥") {
                row.distance = Math.max(0, row.distance - 1);
                if (d > 0) this.use(p, "ハートで距離を短縮！")
            }
            if (e === "speed" && [2, 3].includes(d) && p.uses) {
                row.distance = d - 2;
                this.use(p, "距離" + d + "を" + row.distance + "に！")
            }
            if (e === "seven" && c.n === 7 && d > 0) {
                row.distance = 0;
                this.event(p, s.name, "7の距離を0に！")
            }
            if (e === "chain" && p.previous !== null && Math.abs(p.previous - c.n) === 1 && row.distance > 0) {
                row.distance = Math.max(0, row.distance - 2);
                this.use(p, "連番で距離短縮！")
            }
            if (p.bonds && bondLeft(p, "dragons") && d >= 2 && row.distance > 0 && bondSpend(p, "dragons")) {
                row.distance--;
                this.bondEvent(p, "兄弟の加速：距離−1")
            }
        }
        // 第2段階：公開後の妨害。候補を決めてから勝者を決める。
        for (const row of rows) {
            const p = this.players[row.i];
            if (row.eligible && this.skill(p)?.effect === "roar" && p.uses && row.card.n >= 8) {
                const rival = rows.filter(x => x !== row && x.eligible).sort((a, b) => a.distance - b.distance || a.i - b.i)[0];
                if (rival) {
                    const q = this.players[rival.i];
                    const n = p.name === "八斤" ? 2 : 1;
                    this.use(p, q.name + " の距離+" + n + "を狙う！");
                    if (!this.guard(q, "龍吼")) rival.distance += n
                }
            }
        }
        const unique = rows.filter(x => x.eligible).sort((a, b) => a.distance - b.distance || Number(b.card.s === this.target.s) - Number(a.card.s === this.target.s) || b.card.n - a.card.n || a.i - b.i);
        const win = unique.length ? this.players[unique[0].i] : null,
            award = win ? this.pot + Number(win.choice.s === this.target.s) : 0;
        this.carry = win ? 0 : this.pot;
        if (win) win.points += award;
        // 第3段階：報酬・次局条件。勝敗は変更しない。
        for (const row of rows) {
            const p = this.players[row.i],
                s = this.skill(p),
                e = s?.effect,
                w = p === win,
                c = row.card,
                d = this.rawDistance(c),
                previousLoss = p.lossStreak;
            p.lossStreak = w ? 0 : p.lossStreak + 1;
            p.winStreak = w ? p.winStreak + 1 : 0;
            p.suits.add(c.s);
            const gain = (n, msg) => {
                if (!p.uses) return;
                spendSkillUse(p);
                const actual = Math.max(0, p.points + n) - p.points;
                p.points += actual;
                if (actual) this.event(p, s.name, msg + " " + (actual >= 0 ? "+" : "") + actual + "点")
            };
            if (!s) continue;
            if (e === "win" && (w || p.lossStreak >= 2)) gain(w ? (s.winBonusBySize?.[this.players.length] ?? 2) : -1, w ? "招財" : "食いしん坊");
            if (e === "collisionBonus") {
                if (!w && row.collision) {
                    p.gems = Math.min(2, (p.gems || 0) + 1);
                    this.event(p, s.name, "宝珠 " + p.gems + "/2", false)
                } else if (w && !row.collision && p.gems) {
                    const n = p.gems;
                    p.gems = 0;
                    gain(n * 2, "宝珠を解放！")
                }
            }
            if (e === "steal" && w && p.uses) {
                const q = this.players.filter(q => q !== p && q.points > 0).sort((a, b) => b.points - a.points || a.i - b.i)[0];
                if (q) {
                    const n = Math.min(2, q.points);
                    q.points -= n;
                    gain(n, q.name + " から奪った！")
                }
            }
            if (e === "service" && this.round % 3 === 0) {
                gain(2, "店主のサービス");
                const q = this.players.filter(q => q !== p).sort((a, b) => a.points - b.points || a.i - b.i)[0];
                this.change(q, 1, s.name)
            }
            if (e === "evenRisk" && w) gain(c.n % 2 === 0 ? 3 : 5, c.n % 2 === 0 ? "偶数札で勝利！" : "奇数一致で勝利！");
            if (e === "highRisk" && w) gain(c.n >= 8 ? 3 : 5, "猛虎の挑戦に勝利！");
            if (e === "loss2" && p.name !== "谢兰兰" && p.lossStreak >= 2 && p.uses) {
                p.lossStreak = 0;
                gain(3, "連敗救済")
            }
            if (e === "harvest" && p.name === "黄五") {
                if (!row.collision && d === 1) {
                    p.training = (p.training || 0) + 1;
                    if (p.training >= 3) {
                        p.training = 0;
                        gain(4, "修練達成！")
                    } else this.event(p, s.name, "修練 " + p.training + "/3", false)
                }
                if (this.round === 7 && p.training) {
                    gain(p.training, "修練の残りを精算");
                    p.training = 0
                }
            } else if (e === "harvest" && !row.collision && d === 1) gain(1, "豊穣");
            if (e === "darkRescue" && !w && row.collision && this.round >= p.readyRound) {
                const cool = hasBond(p, "knight") ? 0 : 1;
                p.readyRound = this.round + cool + 1;
                gain(2, "厄払い・次の" + cool + "局黒化")
            }
            if (e === "siblings" && (this.round % 2 === 1 && w || this.round % 2 === 0 && !w && row.collision)) gain(this.round % 2 === 1 ? 2 : 1, "兄弟の応援");
            if (e === "rebirth" && p.name === "夹竹桃" && w && !row.collision && previousLoss >= 2 && p.uses) gain(previousLoss >= 3 ? 6 : 4, "連敗から勝利！");
            if (e === "rebirth" && p.name !== "夹竹桃" && p.lossStreak >= 3 && p.uses) {
                p.lossStreak = 0;
                gain(5, "3連敗から復帰！")
            }
            if (e === "stars") {
                if (w && p.stars >= 2) {
                    const n = p.stars;
                    p.stars = 0;
                    gain(n === 3 ? 6 : 3, "星" + n + "個を解放！")
                } else if (!w && p.stars < 3) {
                    p.stars++;
                    this.event(p, s.name, "星 " + p.stars + "/3", false)
                }
            }
            if (e === "rankOrder" && win && !w && row.eligible && !row.collision && d <= 1 && p.uses) {
                if (p.name === "獬豸") {
                    this.change(p, 1, s.name);
                    this.impose(p, win, "rank", c.n)
                } else if (p.name === "黄四") {
                    const range = c.n <= 7 ? 0 : 1;
                    this.change(p, 1, s.name);
                    this.impose(p, win, "range", range)
                }
            }
            if (e === "suitOrder" && win && !w && row.eligible && !row.collision && c.s === this.target.s && p.uses) {
                if (this.round === 7) gain(1, "最終局の惜敗");
                else if (p.name === "永夜") this.impose(p, win, "banSuit", c.s);
                else if (!win.hand.some(x => x !== win.choice && x.s === c.s)) gain(1, "指定不能の救済");
                else this.impose(p, win, "suit", c.s)
            }
            if (e === "seven" && c.n === 7 && row.collision && !w && p.uses) gain(2, "取り合い救済");
            if (e === "guard" && this.round === 7 && p.uses === 2 && !row.collision && !w) gain(1, "未使用のお守り");
            if (p.name === "谢兰兰" && w && !row.collision && previousLoss > 0 && p.previous !== null && c.n < p.previous && p.uses) gain(3, "小さな歌声");
            if (e === "suits" && p.suits.size === 4) gain(4, "4マーク達成！");
            if (e === "colorRisk" && w) gain(snColor(c) === snColor(this.target) ? 3 : 1, "香煙の縛りを克服！");
            if (e === "retaliate" && !w && row.collision && win?.points > 0 && p.uses) {
                const n = Math.min(2, win.points);
                win.points -= n;
                gain(n, win.name + " から受け取った！")
            }
            if (e === "carry" && w && (this.pot >= 6 || this.pot === 5 && c.n === this.target.n)) gain(this.pot >= 6 ? 4 : 2, "大逆転！");
            if (e === "streak" && p.winStreak >= 2) gain(Math.min(6, (p.winStreak - 1) * 2), p.winStreak + "連勝！");
            if (e === "suitBonus") {
                if (w && p.snLastSuit === c.s) gain(2, "前局からの同マーク勝利");
                p.snLastSuit = null;
                if (!w && !row.collision && c.s === this.target.s) {
                    gain(1, "同マーク！");
                    p.snLastSuit = c.s
                }
            }
        }
        if (this.options.skills && this.options.bonds) bondSharedPairs(this.players, (id, a, b) => {
            const x = rows[a.i],
                y = rows[b.i];
            if (id === "brothers" && (win === a || win === b)) return 1;
            if (id === "reunion" && win !== a && win !== b && Math.max(a.lossStreak, b.lossStreak) >= 2) return 2;
            if (id === "friends" && !x.collision && !y.collision && this.rawDistance(x.card) <= 2 && this.rawDistance(y.card) <= 2) return 1;
            if (id === "judge" && (x.collision || y.collision)) return 1;
            if (id === "harvest" && [x, y].every(z => "♥♦".includes(z.card.s)) && (win === a || win === b)) return 1;
            if (id === "hospitality" && win !== a && win !== b && !x.collision && !y.collision) return 1;
            if (id === "family" && [x, y].every(z => z.card.n % 2 === 0 && !z.collision)) return 1;
            if (id === "justice" && [x, y].every(z => !z.collision && this.rawDistance(z.card) <= 1)) return 2;
            if (id === "underworld" && win !== a && win !== b && (x.collision || y.collision)) return 1;
            if (EXTRA_BOND_IDS.has(id)) {
                const clean = !x.collision && !y.collision,
                    ds = [this.rawDistance(x.card), this.rawDistance(y.card)],
                    min = Math.min(...ds),
                    max = Math.max(...ds),
                    winEither = win === a || win === b,
                    red = [x, y].every(z => "♥♦".includes(z.card.s)),
                    black = [x, y].every(z => "♠♣".includes(z.card.s));
                switch (id) {
                    case "cheer":
                        return clean && max <= 3 ? 1 : 0;
                    case "snakeBloom":
                        return red && min <= 1 ? 2 : 0;
                    case "snakeDragon":
                        return black && clean ? 1 : 0;
                    case "yellowBro":
                        return clean && ds[0] === ds[1] && x.card.n !== y.card.n ? 2 : 0;
                    case "chaos48":
                        return x.collision !== y.collision ? 1 : 0;
                    case "justice48":
                        return clean && max <= 2 ? 1 : 0;
                    case "watchBird":
                        return clean && [x, y].every(z => z.card.s === this.target.s) ? 2 : 0;
                    case "uncle":
                        return !winEither && (!x.collision && ds[0] <= 2 || !y.collision && ds[1] <= 2) ? 1 : 0;
                    case "primal":
                        return clean && (x.card.n - this.target.n) * (y.card.n - this.target.n) < 0 ? 1 : 0;
                    case "tigerRabbit":
                        return win === a && ds[1] >= 2 || win === b && ds[0] >= 2 ? 1 : 0;
                    case "fruit":
                        return red && winEither ? 1 : 0;
                    case "gem":
                        return !clean ? 0 : x.card.s === "♦" && y.card.s === "♦" ? 2 : x.card.s === "♦" && ds[1] <= 1 || y.card.s === "♦" && ds[0] <= 1 ? 1 : 0;
                }
            }
            return 0
        }, (pair, a, b, n) => {
            a.points += n;
            b.points += n;
            this.event(a, pair.title, a.name + "・" + b.name + " それぞれ+" + n + "点")
        });
        this.last = {
            round: this.round,
            target: this.target,
            winner: win?.i ?? null,
            award,
            pot: this.pot,
            basePot: this.basePot,
            carryIn: this.carryIn,
            choices: rows,
            carry: this.carry,
            events: this.roundEvents.slice()
        };
        this.history.push(this.last);
        for (const p of this.players) {
            p.previous = p.choice.n;
            p.hand = p.hand.filter(c => c !== p.choice);
            this.used.push(p.choice)
        }
        this.used.push(this.target);
        this.phase = "result";
        globalThis.GameStats?.end(this, this.round, this.players, win ? [win.i] : [], this.finished, {
            pot: this.last.pot,
            carry: this.carry
        });
        return true
    }
    get finished() {
        return this.round === 7 && this.phase === "result"
    }
}