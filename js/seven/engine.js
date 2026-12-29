"use strict";
// 7並べ：A(1)〜K(13)、4マーク、ジョーカーは任意で1枚。UIに依存しない。
const S7_SUITS = ["♠", "♥", "♦", "♣"],
    S7_RANK = {
        1: "A",
        11: "J",
        12: "Q",
        13: "K"
    };
const s7Id = (s, n) => s + n,
    s7Label = c => c.joker ? "JOKER" : (S7_RANK[c.n] || c.n) + c.s;
const s7Sort = (a, b) => (a.joker ? 4 : S7_SUITS.indexOf(a.s)) - (b.joker ? 4 : S7_SUITS.indexOf(b.s)) || a.n - b.n;

function s7Deck(rng = Math.random, joker = false) {
    const a = S7_SUITS.flatMap(s => Array.from({
        length: 13
    }, (_, i) => ({
        s,
        n: i + 1,
        id: s7Id(s, i + 1)
    })));
    if (joker) a.push({
        id: "joker",
        n: 0,
        s: "★",
        joker: true
    });
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]
    }
    return a
}
class SevenGame {
    constructor(names, options = {}, rng = Math.random) {
        if (![4, 5].includes(names.length) || new Set(names).size !== names.length || names.some(n => !S7_SKILLS[n])) throw Error("4 or 5 distinct characters required");
        this.players = names.map((name, i) => ({
            name,
            i,
            points: 0,
            hand: []
        }));
        this.size = names.length;
        this.options = {
            rounds: 3,
            passes: 3,
            skills: true,
            tunnel: false,
            ...options
        };
        this.baseTunnel = !!this.options.tunnel;
        setupBonds(this.players, this.options.skills && this.options.bonds, "seven");
        this.rng = rng;
        this.round = 0;
        this.results = [];
        this.log = [];
        this.events = [];
        globalThis.GameStats?.start(this, "seven", this.players, this.options.rounds, this.options);
        this.nextRound()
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
    get player() {
        return this.players[this.turn]
    }
    get active() {
        return this.players.filter(p => !this.finish.includes(p.i) && !this.eliminated.includes(p.i))
    }
    get finished() {
        return this.phase === "result" && this.round >= this.options.rounds
    }
    nextSeat(from) {
        for (let j = 1; j <= this.size; j++) {
            const i = (from + j * this.direction + this.size) % this.size;
            if (this.active.some(p => p.i === i)) return i
        }
        return null
    }
    nextRound() {
        if (this.round && this.phase !== "result" || this.round >= this.options.rounds) return false;
        this.options.tunnel = this.baseTunnel;
        this.round++;
        this.finish = [];
        this.eliminated = [];
        this.board = new Map();
        this.jokerSpent = [];
        this.events = [];
        this.phase = "play";
        this.bonus = false;
        this.lastPlaced = null;
        this.lastActor = null;
        this.direction = 1;
        this.locks = new Map();
        this.hardLocks = new Map();
        this.turnLocks = new Map();
        for (const p of this.players) Object.assign(p, {
            hand: [],
            passes: 0,
            uses: skillRoundUses(S7_SKILLS[p.name], p, this.round, this.options.skills),
            activeUsed: false,
            played: 0,
            suits: new Set(),
            last: null,
            intel: null,
            peeked: new Set(),
            turnSerial: 0,
            darkUntilTurn: 0,
            secondaryUsed: 0,
            chainUsed: false,
            gems: 0,
            s7Heal: false,
            s7Reserved: null,
            s7Free: false,
            s7LastPass: false,
            s7BridgeCredit: false
        });
        for (const p of this.players) {
            p.bondSkillUsed = false;
            p.bondDiamond = false;
            p.bondPassed = false;
            p.bondRoundBonus = 0;
            const id = bondBoost(p, "seven", this.round);
            if (id) this.bondNote(p, "固有スキル+1回", id)
        }
        globalThis.GameStats?.begin(this, this.round, this.players);
        for (const p of this.players)
            if (skillReportRecovery(this, p, S7_SKILLS[p.name])) this.note(p.name + " · " + S7_SKILLS[p.name].name + " が1回復");
        s7Deck(this.rng, this.options.joker).forEach((c, j) => this.players[(j + this.round - 1) % this.size].hand.push(c));
        this.turn = this.players.find(p => p.hand.some(c => c.id === "♦7")).i;
        for (const p of this.players) {
            for (const c of p.hand.filter(c => c.n === 7)) this.board.set(c.id, c);
            p.hand = p.hand.filter(c => c.n !== 7).sort(s7Sort)
        }
        this.player.turnSerial++;
        this.note("第" + this.round + "局：4枚の7を場に並べました。" + this.player.name + " からスタート！");
        const rotation = siblingRotation("seven", this.round),
            siblings = this.players.find(p => p.name === "金角 & 银角");
        if (this.options.skills && rotation && siblings) this.note(siblings.name + "：" + rotation.message, siblings.i, rotation.title, "sibling-rotation");
        return true
    }
    // トンネルON時は A(1) と K(13) も同じ列の隣接札。
    neighbors(n, step = 1) {
        return [n - step, n + step].map(x => this.options.tunnel ? ((x - 1 + 13) % 13) + 1 : x).filter(x => x >= 1 && x <= 13)
    }
    distance(a, b) {
        const d = Math.abs(a - b);
        return this.options.tunnel ? Math.min(d, 13 - d) : d
    }
    adjacent(c) {
        return !!c && c.n !== 7 && !this.board.has(c.id) && this.neighbors(c.n).some(n => this.board.has(s7Id(c.s, n)))
    }
    tunnelPlacement(c) {
        return !!(this.options.tunnel && !this.board.has(c.id) && [1, 13].includes(c.n) && this.board.has(s7Id(c.s, c.n === 1 ? 13 : 1)) && !this.board.has(s7Id(c.s, c.n === 1 ? 2 : 12)))
    }
    announceTunnel(p, c) {
        if (this.tunnelPlacement(c)) this.note(p.name + "： " + s7Label(c) + " をA↔Kトンネルで配置！", p.i, null, "rule-tunnel")
    }
    unlocked(c, p) {
        const restriction = this.turnLocks.get(p.i);
        return !this.hardLocks.has(c.s) && (!restriction || (restriction.only ? c.s === restriction.only : !restriction.block.includes(c.s))) && (!this.locks.has(c.s) || this.locks.get(c.s) === p.i)
    }
    jokerTargets(p = this.player, ignoreLocks = false) {
        return S7_SUITS.flatMap(s => Array.from({
            length: 13
        }, (_, i) => ({
            s,
            n: i + 1,
            id: s7Id(s, i + 1)
        }))).filter(c => this.adjacent(c) && (ignoreLocks || this.unlocked(c, p)))
    }
    isLegal(c, p = this.player) {
        if (this.bonus && this.bonusOtherSuit && p === this.player && (c?.joker || c?.s === this.bonusOtherSuit)) return false;
        return !!c && (c.joker ? this.jokerTargets(p).length > 0 : (this.adjacent(c) || this.board.get(c.id)?.joker) && this.unlocked(c, p))
    }
    moves(p = this.player) {
        return p.hand.filter(c => this.isLegal(c, p))
    }
    bridgeLegal(c, p = this.player) {
        return !!c && !c.joker && c.n !== 7 && !this.board.has(c.id) && !this.adjacent(c) && this.unlocked(c, p) && (this.neighbors(c.n, 2).some(n => this.board.has(s7Id(c.s, n))) || S7_SKILLS[p.name].jump === 3 && this.neighbors(c.n, 3).some(n => this.board.has(s7Id(c.s, n))))
    }
    nextOther(p) {
        return this.active.length > 1 ? this.players[this.nextSeat(p.i)] : null
    }
    // 強制配置は自分の未配置札を開ける場合だけ。相手を上がらせず、物理カードを移動する。
    openCandidate(p) {
        for (let i = 1; i < this.size; i++) {
            const q = this.players[(p.i + i * this.direction + this.size) % this.size];
            if (!this.active.includes(q) || q.hand.length < 2 || S7_SKILLS[p.name].more && q.hand.length <= p.hand.length) continue;
            const c = q.hand.find(c => !c.joker && this.isLegal(c, q) && p.hand.some(x => x.s === c.s && this.distance(x.n, c.n) === 1 && !this.isLegal(x, p) && this.unlocked(x, p)));
            if (c) return {
                q,
                c
            }
        }
        return null
    }
    peekTargets(p = this.player) {
        return this.active.filter(q => q !== p && q.hand.length >= 2 && !p.peeked.has(q.i))
    }
    canActivate(c = null, target = null) {
        const p = this.player,
            g = S7_SKILLS[p.name],
            q = this.nextOther(p);
        if (this.phase !== "play" || !p.uses || p.activeUsed || g.when !== "active" || this.bonus || g.limit && p.hand.length > g.limit || g.minPlayed && p.played < g.minPlayed || g.minSuits && p.suits.size < g.minSuits) return false;
        if (g.effect === "bridge") return p.hand.includes(c) && (this.bridgeLegal(c, p) || p.name === "帝江" && !c.joker && this.adjacent(c) && !this.unlocked(c, p));
        if (g.effect === "lock") return p.hand.length > 1 && this.active.length > 1 && !!c && !c.joker && c.s === "♠" && (this.canPlay(c) || this.adjacent(c) && this.locks.has(c.s) && !this.turnLocks.get(p.i)?.block?.includes(c.s) && (!this.turnLocks.get(p.i)?.only || this.turnLocks.get(p.i).only === c.s)) && (!this.locks.has(c.s) || p.name === "巴赫");
        if (g.effect === "swap") return p.hand.includes(c) && !c.joker && q && q.hand.length >= (g.targetMin || 1);
        if (g.effect === "trick") return !this.moves(p).length && p.hand.includes(c) && q && q.hand.length >= g.targetMin && q.hand.some(x => this.isLegal(x, p) && this.isLegal(x, q));
        if (g.effect === "peek") return target === null ? this.peekTargets(p).length > 0 : this.peekTargets(p).some(q => q.i === target);
        if (g.effect === "open") return (!g.stuck || !this.moves(p).length) && !!this.openCandidate(p);
        if (g.effect === "undo") {
            const last = this.players[this.lastActor];
            return !!(last && last !== p && this.active.includes(last) && this.board.has(this.lastPlaced) && !this.board.get(this.lastPlaced).joker && this.board.get(this.lastPlaced).n !== 7)
        }
        return false
    }
    placeCard(p, c) {
        for (const q of this.players)
            if (q.intel?.seat === p.i) q.intel = null;
        this.announceTunnel(p, c);
        p.hand = p.hand.filter(x => x !== c);
        if (this.board.get(c.id)?.joker) {
            this.jokerSpent.push(this.board.get(c.id));
            this.note("代用中のジョーカーを実物札で置き換えた。")
        }
        this.board.set(c.id, c);
        this.lastPlaced = c.id;
        this.lastActor = p.i;
        p.played++;
        p.suits.add(c.s);
        if (c.s === "♦") p.bondDiamond = true;
        p.last = c;
        this.note(p.name + "： " + s7Label(c) + " を置いた。")
    }
    activate(c = null, target = null) {
        if (!this.canActivate(c, target)) return false;
        const p = this.player,
            g = S7_SKILLS[p.name],
            e = g.effect;
        if (e === "peek" && target === null) return false;
        const q = e === "peek" ? this.players[target] : this.nextOther(p);
        p.activeUsed = true;
        if (e === "lock") {
            if (p.name === "巴赫" && this.locks.size) {
                const first = this.locks.has(c.s) ? c.s : this.locks.keys().next().value;
                this.locks.delete(first);
                this.hardLocks.delete(first);
                this.note(first + "列の封鎖を解除！", p.i, g.name)
            }
            this.locks.set(c.s, p.i);
            this.use(p, c.s + "列を一時封鎖！");
            this.note(c.s + "列は次の自分の手番まで封鎖。", p.i, null, "rule-lock");
            return this.play(c)
        }
        if (e === "bridge") {
            this.use(p, "空白を飛び越えて " + s7Label(c) + " を配置！");
            this.note(s7Label(c) + " を飛び越し配置！", p.i, null, "rule-bridge");
            return this.play(c, true)
        }
        if (e === "swap" || e === "trick") {
            const pool = e === "trick" ? q.hand.filter(x => this.isLegal(x, p) && this.isLegal(x, q)) : q.hand,
                x = p.name === "黄四" ? pool.map(c => ({
                    c,
                    k: this.rng()
                })).sort((a, b) => a.k - b.k).slice(0, 2).map(x => x.c).sort((a, b) => Number(this.isLegal(b, p)) - Number(this.isLegal(a, p)))[0] : pool[Math.floor(this.rng() * pool.length)];
            for (const a of this.players)
                if ([p.i, q.i].includes(a.intel?.seat)) a.intel = null;
            p.hand = p.hand.filter(a => a !== c).concat(x).sort(s7Sort);
            q.hand = q.hand.filter(a => a !== x).concat(c).sort(s7Sort);
            this.use(p, q.name + " と1枚交換！" + (["四不像", "黄四"].includes(p.name) ? " 提示：" + s7Label(c) : ""))
        }
        if (e === "peek") {
            p.peeked.add(q.i);
            const seen = p.name === "谛听" ? q.hand.filter(c => c.s === q.hand[0].s) : q.hand.map(c => ({
                c,
                k: this.rng()
            })).sort((a, b) => a.k - b.k).slice(0, 4).map(x => x.c);
            p.intel = {
                seat: q.i,
                name: q.name,
                cards: seen.map(s7Label)
            };
            this.use(p, q.name + " の手札を確認！")
        }
        if (e === "open") {
            const a = this.openCandidate(p);
            this.placeCard(a.q, a.c);
            if (p.name === "花椒") a.q.s7Free = true;
            this.use(p, a.q.name + " の " + s7Label(a.c) + " を場に導いた！")
        }
        if (e === "undo") {
            const owner = this.players[this.lastActor],
                x = this.board.get(this.lastPlaced);
            for (const a of this.players)
                if (a.intel?.seat === owner.i) a.intel = null;
            this.board.delete(x.id);
            owner.hand.push(x);
            owner.hand.sort(s7Sort);
            owner.played = Math.max(0, owner.played - 1);
            this.lastPlaced = null;
            this.lastActor = null;
            this.use(p, s7Label(x) + " を " + owner.name + " の手札に戻した！");
            const alt = owner.hand.find(c => c !== x && !c.joker && this.isLegal(c, owner));
            if (alt) {
                this.placeCard(owner, alt);
                this.note(owner.name + " は代替札を配置。")
            }
        }
        return true
    }
    // 環蛇の道：ルールの切替・パス回復を選ぶ共有枠（毎局1回）。
    secondaryChoices() {
        return this.player.name === "巴陵君" ? [{
            id: "tunnel",
            label: "A↔K トンネルを" + (this.options.tunnel ? "無効" : "有効") + "（この局）"
        }, {
            id: "restore",
            label: "消費済みパスを1回回復"
        }] : []
    }
    canSecondary(id) {
        const p = this.player;
        return this.phase === "play" && !this.bonus && this.options.skills && p.name === "巴陵君" && !p.chainUsed && !p.secondaryUsed && (id === "tunnel" || id === "restore" && p.passes > 0)
    }
    activateSecondary(id) {
        if (!this.canSecondary(id)) return false;
        const p = this.player;
        p.secondaryUsed = 1;
        p.bondSkillUsed = true;
        if (id === "restore") {
            p.passes--;
            this.note(p.name + " · 環蛇の道：パスを1回回復！", p.i, "環蛇の道")
        } else {
            this.options.tunnel = !this.options.tunnel;
            this.note(p.name + " · 環蛇の道：A↔Kトンネルを" + (this.options.tunnel ? "有効" : "無効") + "に変更（この局終了まで）！", p.i, "環蛇の道", "rule-change")
        }
        return true
    }
    tryCpuSkill() {
        const p = this.player,
            g = S7_SKILLS[p.name],
            moves = this.moves();
        if (this.canSecondary("tunnel")) {
            const before = moves.length;
            this.options.tunnel = !this.options.tunnel;
            const after = this.moves().length;
            this.options.tunnel = !this.options.tunnel;
            if ((after > before || this.options.tunnel && after === before && this.active.some(q => q !== p && q.hand.length <= 2) && S7_SUITS.some(s => this.board.has(s7Id(s, 1)) !== this.board.has(s7Id(s, 13)))) && this.activateSecondary("tunnel")) return true
        }
        if (!moves.length && p.passes >= Math.max(1, this.options.passes - 1) && this.canSecondary("restore") && this.activateSecondary("restore")) return true;
        if (g.when !== "active" || !p.uses || p.activeUsed) return false;
        if (g.scope === "match" && p.uses === 1 && this.round < this.options.rounds && p.hand.length > 5 && moves.length) return false;
        if (g.effect === "lock") {
            const cs = moves.filter(c => this.canActivate(c));
            // 封鎖後に相手が置けると推測できる境界を、公開盤面と自分の札から数える。
            const pressure = c => Array.from({
                length: 13
            }, (_, i) => ({
                s: "♠",
                n: i + 1,
                id: s7Id("♠", i + 1)
            })).filter(x => x.id !== c.id && !this.board.has(x.id) && !p.hand.some(y => y.id === x.id) && this.neighbors(x.n).some(n => this.board.has(s7Id(x.s, n)) || s7Id(x.s, n) === c.id)).length;
            const choice = cs.sort((a, b) => pressure(b) - pressure(a))[0];
            return !!choice && pressure(choice) > 0 && this.activate(choice)
        }
        if (g.effect === "bridge") {
            const cs = p.hand.filter(c => this.canActivate(c));
            return cs.length > 0 && (!moves.length || p.hand.length <= 3) && this.activate(cs[0])
        }
        if (g.effect === "swap" || g.effect === "trick") return !moves.length && this.activate(p.hand[0]);
        if (g.effect === "open") return this.activate();
        if (g.effect === "undo") {
            const owner = this.players[this.lastActor],
                x = this.board.get(this.lastPlaced);
            return !!(owner && x && owner.hand.length <= 4 && moves.some(c => c.s !== x.s) && this.activate())
        }
        if (g.effect === "peek") {
            const q = this.peekTargets(p).sort((a, b) => a.hand.length - b.hand.length)[0];
            return !!q && (q.hand.length <= 6 || p.hand.length <= 5) && this.activate(null, q.i)
        }
        return false
    }
    canPlay(c) {
        return this.phase === "play" && this.player.hand.includes(c) && this.isLegal(c)
    }
    // CPUは公開情報と自身の手札だけを使用。自分の連続札を開く候補を優先。
    chooseMove() {
        const p = this.player,
            score = c => {
                if (p.hand.length === 1) return 100;
                if (c.joker) return -3;
                const opens = p.hand.filter(x => x !== c && x.s === c.s && this.distance(x.n, c.n) === 1 && !this.isLegal(x)).length;
                const edge = c.n === 1 || c.n === 13 ? 2 : 0;
                const others = this.neighbors(c.n).filter(n => !this.board.has(s7Id(c.s, n)) && !p.hand.some(x => x.id === s7Id(c.s, n))).length;
                const known = p.intel?.cards || [],
                    opensKnown = known.filter(x => this.neighbors(c.n).some(n => (S7_RANK[n] || n) + c.s === x)).length;
                return opens * 5 + edge - others - opensKnown * 3
            };
        return this.moves().sort((a, b) => score(b) - score(a) || s7Sort(a, b))[0] || null
    }
    // 余裕のあるときだけ、相手の上がりを遅らせるために出せる札を温存する。
    chooseCpuMove() {
        const p = this.player,
            legal = this.moves(),
            c = this.chooseMove();
        if (!this.bonus && legal.length === 1 && p.hand.length >= 3 && this.options.passes - p.passes >= 2 && this.active.length > 2 && this.active.some(q => q !== p && q.hand.length <= 3) && !p.hand.some(x => x !== c && x.s === c.s && this.distance(x.n, c.n) === 1) && this.rng() < 0.35) return null;
        return c
    }
    use(p, detail) {
        p.bondSkillUsed = true;
        if (p.name === "荔枝") {
            const cool = hasBond(p, "knight") ? 1 : 2;
            p.darkUntilTurn = p.turnSerial + cool + 1;
            detail += " 黒化（次の" + cool + "自手番）"
        }
        spendSkillUse(p);
        this.note(p.name + " · " + S7_SKILLS[p.name].name + "：" + detail, p.i, S7_SKILLS[p.name].name)
    }
    bondNote(p, msg, id = p.bondId) {
        this.note(p.name + " · " + getBond(p, id).title + "：" + msg, p.i, getBond(p, id).title)
    }
    rank(p) {
        if (this.eliminated.includes(p.i)) return this.size - this.eliminated.indexOf(p.i);
        const i = this.finish.indexOf(p.i);
        return i < 0 ? null : i + 1
    }
    extraBondPlace(p, c) {
        if (!p.hand.length) return;
        const heal = (id, condition) => {
            if (condition && p.passes > 0 && bondSpend(p, id)) {
                p.passes--;
                this.bondNote(p, "消費パス1回回復！", id)
            }
        };
        heal("cheer", p.passes >= 2);
        heal("snakeDragon", ["♠", "♣"].includes(c.s));
        heal("fruit", [...p.suits].some(s => s === "♥" || s === "♦") && [...p.suits].some(s => s === "♠" || s === "♣"));
        const place = (id, test) => {
            if (!p.hand.length || !bondLeft(p, id)) return;
            const next = this.moves(p).find(x => !x.joker && test(x));
            if (next && bondSpend(p, id)) {
                this.placeCard(p, next);
                this.bondNote(p, s7Label(next) + " を連携で追加配置！", id)
            }
        };
        if (["♥", "♦"].includes(c.s)) place("snakeBloom", x => x.s === c.s && this.distance(x.n, c.n) === 1);
        place("yellowBro", x => x.n === c.n && x.s !== c.s);
        if ([1, 13].includes(c.n)) place("tigerRabbit", () => true);
        if (!p.hand.length) return;
        if (p.suits.size >= 3 && this.active.length >= 3 && bondSpend(p, "primal")) {
            this.direction *= -1;
            this.bondNote(p, "手番方向を反転！", "primal");
            this.note(this.direction < 0 ? "反時計回りに進行。" : "時計回りに戻ります。", p.i, null, this.direction < 0 ? "rule-reverse" : "rule-reverse-back")
        }
        if (p.played >= 2 && bondLeft(p, "watchBird")) {
            const q = this.nextOther(p);
            if (q && q.hand.length <= 5 && !p.peeked.has(q.i) && bondSpend(p, "watchBird")) {
                p.peeked.add(q.i);
                p.intel = {
                    seat: q.i,
                    name: q.name,
                    cards: q.hand.map(s7Label)
                };
                this.bondNote(p, q.name + " の手札を確認！（内容非公開）", "watchBird")
            }
        }
    }
    play(c, bridge = false, target = null) {
        if (!(bridge ? this.player.hand.includes(c) && (this.bridgeLegal(c) || this.player.name === "帝江" && !c.joker && this.adjacent(c)) : this.canPlay(c))) return false;
        const p = this.player,
            g = S7_SKILLS[p.name],
            wasBonus = this.bonus;
        this.bonus = false;
        this.bonusOtherSuit = null;
        if (c.joker) {
            const targets = this.jokerTargets(p),
                slot = target ? targets.find(x => x.id === target) : targets.sort((a, b) => p.hand.filter(x => x.s === b.s && this.distance(x.n, b.n) === 1).length - p.hand.filter(x => x.s === a.s && this.distance(x.n, a.n) === 1).length)[0];
            if (!slot) {
                this.bonus = wasBonus;
                return false
            }
            p.s7LastPass = false;
            this.turnLocks.delete(p.i);
            for (const q of this.players)
                if (q.intel?.seat === p.i) q.intel = null;
            p.hand = p.hand.filter(x => x !== c);
            this.announceTunnel(p, slot);
            this.board.set(slot.id, {
                ...c,
                s: slot.s,
                n: slot.n
            });
            this.lastPlaced = slot.id;
            this.lastActor = p.i;
            p.played++;
            this.note(p.name + "：JOKER を " + s7Label(slot) + " の代わりに配置。");
            if (!p.hand.length) this.finishPlayer(p);
            else this.advance(p.i);
            return true
        }
        p.s7LastPass = false;
        this.turnLocks.delete(p.i);
        const oldLast = p.last;
        this.placeCard(p, c);
        if (hasBond(p, "brothers") && [1, 13].includes(c.n) && p.passes > 0 && bondSpend(p, "brothers")) {
            p.passes--;
            this.bondNote(p, "消費パス1回回復！", "brothers")
        }
        this.extraBondPlace(p, c);
        const ctx = {
            n: c.n,
            s: c.s,
            left: p.hand.length,
            passes: p.passes,
            passLimit: this.options.passes,
            played: p.played,
            round: this.round,
            last: oldLast,
            allSuits: p.suits.size === 4,
            redBlack: [...p.suits].some(s => s === "♥" || s === "♦") && [...p.suits].some(s => s === "♠" || s === "♣"),
            most: this.active.every(q => q.hand.length <= p.hand.length),
            opponentNear: this.active.some(q => q !== p && q.hand.length <= 3 && q.hand.length > 0)
        };
        if (!p.hand.length) {
            this.finishPlayer(p);
            return true
        }
        if (!wasBonus && this.options.skills && p.uses && g.check && g.effect !== "guard" && g.effect !== "freepass" && g.check(ctx) && !(p.name === "巴陵君" && p.secondaryUsed)) {
            if (g.effect === "opposite") {
                const x = this.moves(p).find(x => !x.joker && x.s === c.s && x.n === 14 - c.n);
                if (x) {
                    this.use(p, s7Label(x) + " を追加配置！");
                    this.placeCard(p, x);
                    if (!p.hand.length) {
                        this.finishPlayer(p);
                        return true
                    }
                }
            }
            if (g.effect === "extra" && this.moves(p).some(x => p.name !== "天禄" || !x.joker && x.s !== c.s)) {
                this.use(p, "追加で1枚出せる！");
                this.bonusOtherSuit = p.name === "天禄" ? c.s : null;
                this.bonus = true;
                return true
            }
            if (g.effect === "restore" && p.name === "吐宝鼠" && !p.passes && !p.gems) {
                p.gems = 1;
                this.use(p, "宝珠を1個蓄えた！")
            }
            if (g.effect === "restore" && p.name === "混沌" && !p.passes) {
                const x = p.hand.find(x => x.s === c.s && x.n === (c.n === 1 ? 13 : 1));
                if (x) {
                    p.s7Reserved = x.id;
                    this.use(p, s7Label(x) + " を次手番に予約！")
                }
            }
            if (g.effect === "restore" && p.passes > 0) {
                const n = Math.min(p.passes, g.amount || 1);
                p.passes -= n;
                this.use(p, "パスを" + n + "回回復！")
            }
            if (g.effect === "pair" || g.effect === "chain") {
                let next = this.moves(p).find(x => !x.joker && (g.effect === "pair" ? x.n === c.n && x.s !== c.s && (!g.red || ["♥", "♦"].includes(x.s)) : x.s === c.s && this.distance(x.n, c.n) === 1));
                if (!next && p.name === "黄五") next = p.hand.find(x => !x.joker && x.n === c.n && x.s !== c.s);
                if (!next && p.name === "核桃" && c.n === 2 && p.hand.length <= 6) next = p.hand.find(x => x.n === 2 && this.unlocked(x, p));
                if (next) {
                    if (p.name === "黄五") {
                        p.s7Reserved = next.id;
                        this.use(p, s7Label(next) + " を次手番に予約！");
                        this.advance(p.i);
                        return true
                    }
                    if (p.name === "巴陵君") p.chainUsed = true;
                    this.use(p, s7Label(next) + " も一緒に配置！");
                    this.placeCard(p, next);
                    if (p.name === "桃桃" && p.passes && !p.s7Heal) {
                        p.s7Heal = true;
                        p.passes--;
                        this.note(p.name + "：パス1回復", p.i, g.name)
                    }
                    if (p.name === "翔太") {
                        const q = this.nextOther(p);
                        if (q) this.turnLocks.set(q.i, {
                            block: ["♠", "♣"]
                        })
                    }
                    if (!p.hand.length) {
                        this.finishPlayer(p);
                        return true
                    }
                }
            }
            if (g.effect === "lock" && this.active.length > 1 && !this.locks.has(c.s)) {
                this.locks.set(c.s, p.i);
                if (p.name === "大发") this.hardLocks.set(c.s, p.i);
                this.use(p, c.s + "列を一時封鎖！");
                this.note(c.s + "列は次の自分の手番まで封鎖。", p.i, null, "rule-lock")
            }
            if (g.effect === "lockall" && this.active.length > 1) {
                const suits = S7_SUITS.filter(s => s !== c.s && !this.locks.has(s)).slice(0, 2);
                if (suits.length) {
                    for (const s of suits) this.locks.set(s, p.i);
                    this.use(p, suits.join(" ") + "列を一時封鎖！");
                    this.note(suits.join(" ") + " の列を一時封鎖！", p.i, null, "rule-lock")
                }
            }
            if (g.effect === "share") {
                const q = this.active.filter(x => x !== p && x.passes > 0).sort((a, b) => b.hand.length - a.hand.length)[0];
                if (p.passes || q) {
                    if (p.passes) p.passes--;
                    if (q) q.passes--;
                    this.use(p, "消費したパスを回復！" + (q ? " " + q.name + " にもおすそ分け。" : ""))
                }
            }
            if (g.effect === "restrictOnly" || g.effect === "restrictBlock") {
                const q = this.nextOther(p);
                if (q) {
                    const suit = g.effect === "restrictOnly" ? c.s : S7_SUITS.find(s => s !== c.s && !this.locks.has(s)) || c.s;
                    this.turnLocks.set(q.i, g.effect === "restrictOnly" ? {
                        only: suit
                    } : {
                        block: [suit]
                    });
                    this.use(p, q.name + " の次手番を " + suit + (g.effect === "restrictOnly" ? " のみ" : " 以外") + " に制限");
                    if (p.name === "永夜") p.suits.clear()
                }
            }
            if (g.effect === "pressure") {
                const q = this.nextOther(p);
                if (q && q.passes < this.options.passes) {
                    if (q.name === "壮壮" && q.uses) {
                        this.use(p, q.name + " のパスを減らそうとした！");
                        this.use(q, "騎士の盾でパス減少を防いだ！");
                        this.advance(p.i);
                        return true
                    }
                    q.passes++;
                    this.use(p, q.name + " の残りパスを1回減らした！");
                    if (p.name === "永夜") p.suits.clear();
                    this.note(q.name + " のパス残り " + (this.options.passes - q.passes) + "回", p.i, null, "rule-pressure")
                }
            }
            if (g.effect === "reverse" && this.active.length > 2) {
                this.direction *= -1;
                this.use(p, this.direction === -1 ? "手番の順番が逆回りに！" : "手番の順番が通常に！");
                this.note(this.direction === -1 ? "反時計回りに進行。" : "時計回りに戻ります。", p.i, null, this.direction === -1 ? "rule-reverse" : "rule-reverse-back")
            }
            if (g.effect === "skip" && this.active.length > 1) {
                const target = this.nextSeat(p.i);
                this.use(p, this.players[target].name + " の手番を1回飛ばす！");
                this.releaseLocks(target);
                this.advance(target);
                return true
            }
        }
        if (bondLeft(p, "friends") && p.hand.length <= 4) {
            const extra = this.moves(p).find(x => !x.joker);
            if (extra && bondSpend(p, "friends")) {
                this.placeCard(p, extra);
                this.bondNote(p, s7Label(extra) + " を連携で追加配置！", "friends");
                if (!p.hand.length) {
                    this.finishPlayer(p);
                    return true
                }
            }
        }
        if ([1, 13].includes(c.n) && this.active.length >= 3 && bondSpend(p, "chaos48")) {
            const target = this.nextSeat(p.i);
            this.bondNote(p, this.players[target].name + " の手番を飛ばす！", "chaos48");
            this.releaseLocks(target);
            this.advance(target);
            return true
        }
        this.advance(p.i);
        return true
    }
    finishPlayer(p) {
        this.finish.push(p.i);
        this.releaseLocks(p.i);
        this.note(p.name + "： " + this.finish.length + "位で上がり！", p.i, null, "rule-finish");
        this.advance(p.i)
    }
    releaseLocks(i) {
        for (const [s, owner] of this.locks)
            if (owner === i) this.locks.delete(s);
        for (const [s, owner] of this.hardLocks)
            if (owner === i) this.hardLocks.delete(s)
    }
    pass() {
        if (this.phase !== "play") return false;
        const p = this.player,
            g = S7_SKILLS[p.name];
        if (this.bonus) {
            this.bonus = false;
            this.note(p.name + "：追加手番を終了。");
            this.advance(p.i);
            return true
        }
        // 封鎖が原因で合法札を1枚も出せなくなった場合は強制脱落させない。
        if (!this.moves().length && p.hand.some(c => c.joker ? this.jokerTargets(p, true).length > 0 : (this.adjacent(c) || this.board.get(c.id)?.joker) && !this.unlocked(c, p))) {
            this.note(p.name + "：列封鎖のため無料パス");
            this.advance(p.i);
            return true
        }
        if (p.s7Free) {
            p.s7Free = false;
            this.note(p.name + "：道案内のお礼で無料パス");
            this.advance(p.i);
            return true
        }
        if (this.options.skills && p.name === "吐宝鼠" && p.gems) {
            p.gems = 0;
            this.use(p, "宝珠を消費して無料パス！");
            this.advance(p.i);
            return true
        }
        if (this.options.skills && p.uses && g.effect === "freepass" && (p.name !== "谢兰兰" || p.s7LastPass)) {
            this.use(p, "パスを消費せず手番を渡す！");
            this.advance(p.i);
            return true
        }
        if (p.passes < this.options.passes) {
            p.passes++;
            if (this.options.skills && this.active.length === 2 && p.passes === this.options.passes) {
                const skull = this.active.find(q => q !== p && q.name === "骷髅猫" && q.uses && q.passes);
                if (skull) {
                    skull.passes--;
                    this.use(skull, "最後の2人：相手の最終パスでパス1回復！")
                }
            }
            p.s7LastPass = true;
            p.bondPassed = true;
            this.note(p.name + "：パス（残り" + (this.options.passes - p.passes) + "回）");
            this.advance(p.i);
            return true
        }
        if (this.options.skills && p.uses && g.effect === "guard" && (!g.check || g.check({
                left: p.hand.length
            }))) {
            p.passes = p.name === "夹竹桃" ? Math.max(0, p.passes - 1) : 0;
            if (p.name === "夹竹桃") p.s7BridgeCredit = true;
            this.use(p, p.name === "夹竹桃" ? "パス1回復・次手番に飛び越え予約！" : "脱落を防ぎ、パスをすべて回復！");
            this.note("残りパス " + this.options.passes + "回に復活。", p.i, null, "rule-revive");
            this.advance(p.i);
            return true
        }
        if (this.options.skills && p.uses && g.effect === "revive" && !darkPlayer(p)) {
            p.passes = Math.max(0, p.passes - 1);
            this.use(p, "厄を払いパスを1回回復！");
            this.advance(p.i);
            return true
        }
        for (const id of ["dragons", "justice", "justice48"])
            if (bondSpend(p, id)) {
                this.bondNote(p, "上限超過を一度防いだ！", id);
                this.advance(p.i);
                return true
            }
        this.eliminated.push(p.i);
        this.releaseLocks(p.i);
        for (const q of this.players)
            if (q.intel?.seat === p.i) q.intel = null;
        for (const c of p.hand) {
            if (c.joker) this.jokerSpent.push(c);
            else {
                if (this.board.get(c.id)?.joker) this.jokerSpent.push(this.board.get(c.id));
                this.board.set(c.id, c)
            }
        }
        this.note(p.name + "：パス上限超過で脱落。残り" + p.hand.length + "枚を公開。", p.i, null, "out");
        p.hand = [];
        for (const q of this.active)
            if (q.uses && S7_SKILLS[q.name].effect === "outrestore" && q.passes > 0) {
                q.passes--;
                this.use(q, "他の神獣の脱落でパスを1回回復！")
            } this.advance(p.i);
        return true
    }
    advance(from) {
        this.turnLocks.delete(from);
        if (this.active.length <= 1) {
            this.endRound();
            return
        }
        this.turn = this.nextSeat(from);
        const p = this.player;
        p.activeUsed = false;
        p.turnSerial++;
        this.releaseLocks(this.turn);
        if (p.s7Reserved) {
            const c = p.hand.find(x => x.id === p.s7Reserved);
            p.s7Reserved = null;
            if (c && this.isLegal(c, p)) {
                this.placeCard(p, c);
                this.note(p.name + "：予約札を追加配置！", p.i, S7_SKILLS[p.name].name);
                if (!p.hand.length) {
                    this.finishPlayer(p);
                    return
                }
            }
        }
        if (p.s7BridgeCredit) {
            p.s7BridgeCredit = false;
            const c = p.hand.find(x => this.bridgeLegal(x, p));
            if (c) {
                this.placeCard(p, c);
                this.note(p.name + "：予約した飛び越え配置！", p.i, S7_SKILLS[p.name].name);
                if (!p.hand.length) this.finishPlayer(p)
            }
        }
    }
    endRound() {
        const order = [...this.finish, ...this.active.map(p => p.i), ...this.eliminated.slice().reverse()];
        this.finish = order.filter(i => !this.eliminated.includes(i));
        this.results.push({
            round: this.round,
            order
        });
        order.forEach((i, r) => this.players[i].points += this.size - 1 - r);
        bondSharedPairs(this.players, (id, a, b) => id === "reunion" && order[0] !== a.i && order[0] !== b.i && Math.max(order.indexOf(a.i), order.indexOf(b.i)) >= this.size - 2 ? 1 : ["judge", "underworld"].includes(id) && a.bondSkillUsed && b.bondSkillUsed ? 1 : id === "harvest" && a.bondDiamond && b.bondDiamond ? 1 : id === "family" && [a.i, b.i].includes(order[0]) ? 1 : id === "hospitality" && a.bondPassed && b.bondPassed && !this.eliminated.includes(a.i) && !this.eliminated.includes(b.i) ? 1 : extraBondRankAward(id, a, b, order, this.eliminated), (pair, a, b, n) => {
            a.points += n;
            b.points += n;
            a.bondRoundBonus += n;
            b.bondRoundBonus += n;
            this.bondNote(a, a.name + "・" + b.name + " それぞれ+" + n + "点", pair.id)
        });
        this.phase = "result";
        this.bonus = false;
        this.locks.clear();
        globalThis.GameStats?.end(this, this.round, this.players, [order[0]], this.finished, {
            order: order.map(i => this.players[i].name).join(" / "),
            eliminated: this.eliminated.length
        });
        this.note("第" + this.round + "局終了：" + order.map((i, r) => (r + 1) + "位 " + this.players[i].name).join(" ／ "))
    }
}