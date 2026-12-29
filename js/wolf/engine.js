"use strict";
// 鹿人店の夜：役職とキャラクターは独立。ゲーム状態はUIに依存しない。
const W_ROLES = {
    villager: {
        name: "村人",
        side: "village",
        icon: "四不像",
        mark: "☀",
        desc: "公開された発言・投票を手掛かりに人狼を追放する。"
    },
    seer: {
        name: "占い師",
        side: "village",
        icon: "令狐紫",
        mark: "🔮",
        desc: "毎夜、生存者1人を占い、人狼か人間かを知る。狂人は人間と判定。"
    },
    medium: {
        name: "霊媒師",
        side: "village",
        icon: "谛听",
        mark: "✦",
        desc: "直前の追放者が人狼か人間か、夜に知る。"
    },
    guard: {
        name: "騎士",
        side: "village",
        icon: "壮壮",
        mark: "🛡",
        desc: "2日目以降の夜に自分以外の生存者を護衛。同じ相手は連続で選べない。"
    },
    wolf: {
        name: "人狼",
        side: "wolf",
        icon: "穷奇",
        mark: "☾",
        desc: "仲間の人狼を知る。2日目以降の夜、仲間と襲撃先を投票で決める。"
    },
    mad: {
        name: "狂人",
        side: "wolf",
        icon: "黄四",
        mark: "◇",
        desc: "人狼陣営だが仲間は知らない。占いでは人間。偽の役職や報告で議論をかき乱す。"
    }
};
const W_CARDS = {
    suspect: {
        name: "疑い",
        mark: "!",
        desc: "相手への疑いを1増やす。",
        target: true
    },
    defend: {
        name: "擁護",
        mark: "♡",
        desc: "相手への疑いを1減らす。",
        target: true
    },
    question: {
        name: "質問",
        mark: "?",
        desc: "相手にその場で回答を求める。",
        target: true
    },
    rebut: {
        name: "反論",
        mark: "↶",
        desc: "自分の疑いを1減らす。"
    },
    agree: {
        name: "同意",
        mark: "＝",
        desc: "今日、他者が疑った相手への疑いをさらに1増やす。",
        target: true
    },
    claim: {
        name: "役職CO",
        mark: "✦",
        desc: "自分の役職を名乗る。真実とは限らない。1試合1回。"
    },
    report: {
        name: "結果報告",
        mark: "◉",
        desc: "占い師・霊媒師を名乗った者が判定を公表する。虚偽の報告も可能。"
    },
    pass: {
        name: "様子を見る",
        mark: "…",
        desc: "発言せず手番を渡す。"
    }
};
const W_EXTRA = {
    'evidence': {
        'name': '根拠の要求',
        'mark': '?',
        'desc': 'その場で回答を求める。',
        'target': true,
        'delta': 1,
        'ask': true
    },
    'alibi': {
        'name': '行動の確認',
        'mark': '?',
        'desc': 'その場で回答を求める。',
        'target': true,
        'delta': 1,
        'ask': true
    },
    'voteReason': {
        'name': '投票理由の確認',
        'mark': '?',
        'desc': 'その場で回答を求める。',
        'target': true,
        'delta': 1,
        'ask': true
    },
    'opinion': {
        'name': '意見の確認',
        'mark': '?',
        'desc': 'その場で回答を求める。',
        'target': true,
        'delta': 1,
        'ask': true
    },
    'contradiction': {
        'name': '矛盾の指摘',
        'mark': '!',
        'desc': '疑い +2。',
        'target': true,
        'delta': 2,
        'ask': false
    },
    'trust': {
        'name': '信頼の表明',
        'mark': '♡',
        'desc': '疑い -2。',
        'target': true,
        'delta': -2,
        'ask': false
    },
    'mediate': {
        'name': '仲裁',
        'mark': '♡',
        'desc': '疑い -1。',
        'target': true,
        'delta': -1,
        'ask': false
    },
    'clarify': {
        'name': '説明の補足',
        'mark': '↶',
        'desc': '疑い -1。',
        'target': false,
        'delta': -1,
        'ask': false
    },
    'withdraw': {
        'name': '意見の撤回',
        'mark': '↶',
        'desc': '疑い -1。',
        'target': false,
        'delta': -1,
        'ask': false
    },
    'redirect': {
        'name': '話題の転換',
        'mark': '!',
        'desc': '疑い +1。',
        'target': true,
        'delta': 1,
        'ask': false
    }
};
Object.assign(W_CARDS, W_EXTRA);
const W_ANSWERS = {
    detail: {
        name: "具体的に説明",
        delta: -1
    },
    brief: {
        name: "簡潔に回答",
        delta: 0
    },
    counter: {
        name: "質問の意図を確認",
        delta: 1
    },
    vague: {
        name: "曖昧に答える",
        delta: 1
    },
    refuse: {
        name: "回答を拒否",
        delta: 2
    },
    rebut: {
        name: "反論札を使う",
        delta: -2
    }
};
const W_COUNTS = n => {
    const wolves = n >= 9 ? 2 : 1,
        roles = Array(wolves).fill("wolf").concat("seer");
    if (n >= 6) roles.push("guard");
    if (n >= 6) roles.push("mad");
    if (n >= 8) roles.push("medium");
    return roles.concat(Array(n - roles.length).fill("villager"))
};
const wShuffle = (a, rng) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]
    }
    return a
};
const W_CLAIMS = ["villager", "seer", "medium", "guard"];
const W_DECK = ["suspect", "suspect", "defend", "defend", "question", "question", "rebut", "agree", ...Object.keys(W_EXTRA)];
// 性格はCPUの判断にのみ反映。役職・勝利条件やカード枚数を変えない。
const W_PERSONALITY = {
    "大发": {
        aggression: .7,
        claim: .75
    },
    "黄四": {
        aggression: .9,
        claim: .95
    },
    "黄五": {
        aggression: .45,
        claim: .7
    },
    "穷大长": {
        aggression: .98,
        claim: .5
    },
    "谢兰兰": {
        aggression: .15,
        claim: .3
    },
    "葡萄": {
        aggression: .65,
        claim: .8
    },
    "夹竹桃": {
        aggression: .25,
        claim: .4
    },
    "帝江": {
        aggression: .18,
        claim: .5
    },
    "混沌": {
        aggression: .32,
        claim: .55
    },
    "战虎": {
        aggression: .95,
        claim: .65
    },
    "天禄": {
        aggression: .6,
        claim: .55
    },
    "辟邪": {
        aggression: .85,
        claim: .65
    },
    "壮壮": {
        aggression: .35,
        claim: .65
    },
    "令狐紫": {
        aggression: .6,
        claim: .8
    },
    "谛听": {
        aggression: .45,
        claim: .7
    },
    "核桃": {
        aggression: .35,
        claim: .5
    }
};
class WolfGame {
    constructor(names, {
        humans = 1,
        rng = Math.random,
        discussion = 2,
        skills = true
    } = {}) {
        if (names.length < 4 || names.length > 12 || new Set(names).size !== names.length || names.some(n => !CHARACTERS[n])) throw Error("4〜12体の異なる神獣が必要");
        this.rng = rng;
        this.skillsEnabled = skills !== false;
        this.cutinEvents = [];
        this.nightTrace = new Map();
        this.nightTraceTarget = new Map();
        this.nightProtections = new Set();
        this.discussion = discussion === 1 ? 1 : 2;
        this.humans = Math.max(0, Math.min(names.length, humans));
        this.composition = W_COUNTS(names.length);
        const roles = wShuffle(this.composition, rng);
        this.players = names.map((name, i) => ({
            i,
            name,
            role: roles[i],
            alive: true,
            human: i < this.humans,
            claim: null,
            reports: [],
            intel: [],
            lastGuard: null,
            suspicion: 0,
            impressions: {},
            questions: [],
            hand: [],
            death: null,
            skillUses: W_SKILLS[name].scope === "repeat" ? Infinity : W_SKILLS[name].charges,
            skillUsedDay: 0,
            skillSeen: [],
            regularUsed: new Set(),
            skillIntel: [],
            skillShield: 0,
            sealedSpeech: false,
            sealedAll: false,
            voteWeight: 1,
            voteShield: 0,
            darkDay: 0,
            lastRegularCard: null,
            previousSuspect: null
        }));
        this.day = 1;
        this.phase = "night";
        this.winner = null;
        this.publicLog = [];
        this.evidence = [];
        this.votes = [];
        this.voteHistory = [];
        this.lastExile = null;
        this.lastAttack = null;
        this.nightActions = new Map();
        this.notice = "最初の夜。人狼の襲撃はありません。";
        this.order = this.alive.map(p => p.i);
        this.pos = 0;
        this.turn = this.order[0];
        this.log("第1夜。最初の夜は襲撃なし。");
    }
    get alive() {
        return this.players.filter(p => p.alive)
    }
    get player() {
        return this.players[this.turn]
    }
    get ended() {
        return this.phase === "finish"
    }
    log(text, kind = "info", data = {}) {
        this.publicLog.push({
            day: this.day,
            phase: this.phase,
            text,
            kind,
            ...data
        })
    }
    label(i) {
        return this.players[i]?.name || "不明"
    }
    side(p) {
        return W_ROLES[p.role].side
    }
    checkWin() {
        const w = this.alive.filter(p => p.role === "wolf").length,
            others = this.alive.length - w;
        if (!w || w >= others) {
            this.winner = !w ? "village" : "wolf";
            this.phase = "finish";
            this.turn = null;
            this.notice = this.winner === "village" ? "村人陣営の勝利！" : "人狼陣営の勝利！";
            this.log(this.notice, "finish");
            return true
        }
        return false
    }
    privateView(i) {
        const p = this.players[i];
        if (!p) return null;
        return {
            role: p.role,
            side: this.side(p),
            intel: p.intel.map(x => ({
                ...x
            })),
            allies: p.role === "wolf" ? this.players.filter(q => q.role === "wolf" && q.i !== i).map(q => q.i) : [],
            hand: p.hand.slice(),
            lastGuard: p.lastGuard,
            skillUses: p.skillUses,
            skillIntel: p.skillIntel.map(x => ({
                ...x,
                ...(x.cards ? {
                    cards: x.cards.slice()
                } : {})
            })),
            skillUsedDay: p.skillUsedDay,
            regularUsed: p.regularUsed.size
        }
    }
    publicView() {
        return {
            day: this.day,
            phase: this.phase,
            turn: this.turn,
            notice: this.notice,
            winner: this.winner,
            composition: this.composition.slice(),
            players: this.players.map(p => ({
                i: p.i,
                name: p.name,
                alive: p.alive,
                claim: p.claim,
                suspicion: p.suspicion,
                questions: p.questions.slice(),
                death: p.death,
                human: p.human,
                skillUses: W_SKILLS[p.name].phase === "night" && !this.ended ? null : p.skillUses,
                skillShield: p.skillShield,
                sealedSpeech: p.sealedSpeech || p.sealedAll,
                dark: p.darkDay === this.day,
                ...(this.ended ? {
                    role: p.role,
                    side: this.side(p)
                } : {})
            })),
            log: this.publicLog.slice(),
            votes: this.voteHistory.map(v => ({
                ...v,
                ballots: v.ballots.map(x => ({
                    ...x
                }))
            }))
        }
    }
    nightTargets(i = this.turn) {
        const p = this.players[i];
        if (this.phase !== "night" || !p?.alive || i !== this.turn) return [];
        const other = this.alive.filter(q => q.i !== i);
        if (p.role === "seer") return other;
        if (p.role === "guard" && this.day > 1) return other.filter(q => q.i !== p.lastGuard);
        if (p.role === "wolf" && this.day > 1) return other.filter(q => q.role !== "wolf");
        return []
    }
    night(i, target = null) {
        if (this.phase !== "night" || i !== this.turn || !this.player?.alive) return false;
        const p = this.player,
            targets = this.nightTargets(i);
        if (targets.length ? !targets.some(q => q.i === target) : target !== null) return false;
        this.nightActions.set(i, target);
        if (p.role === "seer" && target !== null) p.intel.push({
            day: this.day,
            target,
            result: this.players[target].role === "wolf" ? "wolf" : "human",
            kind: "seer"
        });
        if (p.role === "medium" && this.lastExile !== null && !p.intel.some(x => x.kind === "medium" && x.target === this.lastExile)) p.intel.push({
            day: this.day,
            target: this.lastExile,
            result: this.players[this.lastExile].role === "wolf" ? "wolf" : "human",
            kind: "medium"
        });
        if (p.role === "guard" && this.day > 1) p.lastGuard = target;
        if (++this.pos < this.order.length) this.turn = this.order[this.pos];
        else this.resolveNight();
        return true
    }
    resolveNight() {
        const votes = this.alive.filter(p => p.role === "wolf").map(p => this.nightActions.get(p.i)).filter(x => x !== null && x !== undefined),
            guards = this.alive.filter(p => p.role === "guard").map(p => this.nightActions.get(p.i));
        let victim = null;
        if (this.day > 1 && votes.length) {
            const tally = this.tally(votes),
                target = tally.top[Math.floor(this.rng() * tally.top.length)];
            if (!guards.includes(target) && !this.nightProtections.has(target)) victim = target
        }
        this.nightTrace = new Map(this.alive.map(p => [p.i, this.nightActions.get(p.i) != null]));
        this.nightTraceTarget = new Map(this.nightActions);
        this.nightProtections.clear();
        this.lastAttack = victim;
        this.phase = "dawn";
        this.turn = null;
        if (victim !== null) {
            this.eliminate(victim, "night");
            this.notice = this.label(victim) + " が夜の襲撃で脱落しました。"
        } else this.notice = this.day === 1 ? "穏やかな朝が来ました。" : "今夜の犠牲者はいません。";
        this.log(this.notice, "dawn");
        this.nightActions.clear();
        this.checkWin()
    }
    eliminate(i, reason) {
        const p = this.players[i];
        p.alive = false;
        p.death = {
            day: this.day,
            reason
        }
    }
    advance() {
        if (this.phase === "dawn") {
            this.startDiscussion();
            return true
        }
        if (this.phase === "dusk") {
            this.day++;
            this.phase = "night";
            this.order = this.alive.map(p => p.i);
            this.pos = 0;
            this.turn = this.order[0];
            this.nightActions.clear();
            this.notice = "第" + this.day + "夜。夜の行動を決めましょう。";
            this.log(this.notice);
            return true
        }
        return false
    }
    startDiscussion() {
        this.phase = "discussion";
        this.notice = "議論カードで推理を進めましょう。";
        this.spoke = 0;
        this.todaySuspects = new Set();
        this.order = this.alive.map(p => p.i);
        if (this.rng() < .5) this.order.reverse();
        const start = Math.floor(this.rng() * this.order.length);
        this.order = this.order.slice(start).concat(this.order.slice(0, start));
        this.pendingQuestion = null;
        this.pos = 0;
        this.turn = this.order[0];
        for (const p of this.alive) {
            p.questions = [];
            p.questionedToday = false;
            p.skillShield = 0;
            p.sealedSpeech = false;
            p.sealedAll = false;
            p.lastRegularCard = null;
            p.previousSuspect = null;
            p.hand = wShuffle(W_DECK, this.rng).slice(0, 6)
        }
        this.log("第" + this.day + "日：議論開始。各神獣" + this.discussion + "回発言できます。", "day")
    }
    cards(i = this.turn) {
        const p = this.players[i];
        if (this.pendingQuestion || this.phase !== "discussion" || i !== this.turn || !p?.alive) return [];
        const list = [...new Set(p.hand), "pass"];
        if (!p.claim) list.push("claim");
        if (["seer", "medium"].includes(p.claim) && this.reportTargets(p).length) list.push("report");
        return list
    }
    reportTargets(p) {
        const candidates = p.claim === "medium" ? this.players.filter(q => q.death?.reason === "vote") : this.players.filter(q => q.i !== p.i);
        return candidates.filter(q => !p.reports.some(r => r.target === q.i))
    }
    targets(i, card) {
        const p = this.players[i];
        if (!p) return [];
        if (card === "report") return this.reportTargets(p);
        if (card === "agree") return this.alive.filter(q => q.i !== i && this.todaySuspects.has(q.i));
        return this.alive.filter(q => q.i !== i)
    }
    adjust(i, delta, {
        bypassShield = false
    } = {}) {
        const p = this.players[i];
        if (delta > 0 && !bypassShield && p.skillShield) {
            const blocked = Math.min(delta, p.skillShield);
            p.skillShield -= blocked;
            delta -= blocked
        }
        const before = p.suspicion;
        p.suspicion = Math.max(-5, Math.min(8, p.suspicion + delta));
        if (p.suspicion !== before) this.evidence.push({
            day: this.day,
            target: i,
            actor: this.turn,
            delta: p.suspicion - before
        });
        if (this.skillsEnabled && this.phase === "discussion") this.rescue(p)
    }
    // 公開された会話・投票を参照して文章化する。プレビューと確定時に同じ文を返す（乱数を消費しない）。
    recentStatement(i) {
        const e = this.publicLog.findLast(e => e.actor === i && !e.blocked && (e.kind === "speech" && e.target != null && ["suspect", "agree", "defend", "trust", "report", "contradiction", "redirect"].includes(e.card) || e.kind === "answer" && e.opinionTarget != null));
        return e?.kind === "answer" ? {
            ...e,
            target: e.opinionTarget
        } : e
    }
    talk(i, soft, firm, gentle = soft) {
        const name = this.label(i),
            a = W_PERSONALITY[name]?.aggression ?? .5;
        return a >= .68 ? firm : a <= .3 ? gentle : soft
    }
    dialogue(i, card, target, line = "", value = null) {
        const n = this.label(target),
            prior = this.recentStatement(target),
            own = this.recentStatement(i),
            vote = this.voteHistory.at(-1)?.ballots.find(b => b.from === target),
            p = this.players[i];
        const lead = this.publicLog.findLast(e => e.actor !== i && !e.blocked && (e.kind === "speech" && e.target === target && ["suspect", "agree", "contradiction", "report"].includes(e.card) || e.kind === "answer" && e.opinionTarget === target));
        const recent = prior ? this.label(prior.target) : null,
            claim = this.players[target]?.claim;
        const t = (a, b, c) => this.talk(i, a, b, c);
        switch (card) {
            case "suspect":
                return vote ? t(`${n}、前の投票で${this.label(vote.to)}を選んでいたよね。あれが少し引っかかっているんだ。`, `${n}、${this.label(vote.to)}への投票、まだ納得できないぞ。`) : prior ? t(`${n}、さっき${recent}について話していたよね。ちょっと気になってるんだ。`, `${n}、${recent}の話は本当にそれでいいのか？`) : t(`${n}のこと、まだよく分からないんだ。もう少し様子を見たいな。`, `${n}、どうも怪しいな。何か隠してないか？`, `う、うーん……${n}のことが少しだけ気になる。`);
            case "defend":
                return t(`${n}を疑うのはまだ早いよ。話を最後まで聞いてみよう？`, `${n}を犯人と決めつけるな。根拠がまだ足りないだろ。`);
            case "agree":
                return lead ? t(`${this.label(lead.actor)}の意見、分かる気がする。私も${n}が気になっていたんだ。`, `${this.label(lead.actor)}に賛成だ。やっぱり${n}が引っかかる。`) : t(`私も${n}が少し気になる。`, `${n}について、もう一度考えよう。`);
            case "trust":
                return t(`${n}の話は筋が通っていたと思う。今は信じていいんじゃないかな。`, `${n}の説明には納得した。ひとまず味方と考える。`);
            case "mediate":
                return t(`ちょっと待って。${n}ばかり責めても、何も分からないよ。`, `そこまでだ。${n}にも意見を言う機会をやれ。`);
            case "question":
                return t(`${n}、今のところ誰が気になっている？`, `${n}、誰が怪しいと思う？ はっきり聞かせてくれ。`);
            case "opinion":
                return t(`${n}は誰の話なら信じられそう？ みんなのこと、どう思う？`, `${n}、ここで一度、自分の考えを聞かせてくれ。`);
            case "evidence":
                return recent ? t(`${n}、${recent}についてそう考えた理由を聞いてもいい？`, `${n}、${recent}を挙げた根拠は何だ？`) : t(`${n}、どうしてそう考えているの？ 何か手掛かりがある？`, `${n}、判断の理由を説明してくれ。`);
            case "alibi":
                return vote ? t(`${n}、前の話し合いが終わったとき、どんなことを考えていたの？`, `${n}、前の議論での判断を説明してくれ。`) : t(`${n}、ここまで話を聞いて何か気付いたことはある？`, `${n}、今までの話で気になったことは何だ？`);
            case "voteReason":
                return vote ? t(`${n}、前の投票で${this.label(vote.to)}を選んだのはどうして？`, `${n}、${this.label(vote.to)}に投票した理由を頼む。`) : t(`${n}、まだ早いけど、今なら誰に投票しそう？`, `${n}、今の投票先の候補を聞かせてくれ。`);
            case "contradiction":
                return recent ? t(`${n}、${recent}についての考え、前と変わっていない？ 少し整理してほしいな。`, `${n}、${recent}についての発言をもう一度説明してくれ。納得できない。`) : t(`${n}の話、まだ分からないところがあるよ。`, `${n}、説明が曖昧だぞ。`);
            case "rebut":
                return t("待って、私を疑う理由がまだはっきりしていないよ。もう一度考えてほしいな。", "その疑いには納得できない。もっと確かな証拠を出してくれ。");
            case "clarify":
                return own ? t(`さっきの${this.label(own.target)}についての話、誤解させたならごめんね。まだ決めつけてはいないんだ。`, `${this.label(own.target)}の話はあくまで判断材料だ。そこは誤解しないでくれ。`) : t("ちょっと説明が足りなかったかも。まだ確信はないよ。", "先ほどの話を補足させてくれ。");
            case "withdraw":
                return t("ごめん、少し考え直したい。さっきの意見はいったん取り消すよ。", "先ほどの意見は撤回する。判断を急ぎすぎた。");
            case "redirect":
                return t(`それより、${n}の話も聞いてみない？ まだ聞きたいことがあるんだ。`, `今度は${n}について考えよう。話を先に進めるぞ。`);
            case "claim":
                return W_ROLES[value] ? t(`みんな、先に言っておくね。私は${W_ROLES[value].name}だよ。`, `ここで明かしておく。私は${W_ROLES[value].name}だ。`) : line;
            case "report":
                if (!["wolf", "human"].includes(value)) return line;
                return p.claim === "medium" ? t(`前に追放された${n}の結果が出たよ。${value==="wolf"?"人狼だった。":"人間だった。"}`, `霊媒の結果だ。${n}は${value==="wolf"?"人狼だった。":"人間だった。"}`) : t(`${n}を占った結果が出たよ。${value==="wolf"?"人狼だった。みんな、気をつけて。":"人間だった。ひとまず安心できるね。"}`, `占いの結果を伝える。${n}は${value==="wolf"?"人狼だ。":"人間だ。"}`);
            case "pass":
                return t("……もう少し、みんなの話を聞いてから考えようかな。", "今は様子を見よう。");
            default:
                return line
        }
    }
    // 回答の根拠は公開情報のみ。役職が真実かどうかで自動判定しない。
    answerContext() {
        const q = this.pendingQuestion;
        if (!q) return null;
        const p = this.players[q.to],
            vote = this.voteHistory.at(-1)?.ballots.find(b => b.from === q.to);
        const prior = this.recentStatement(q.to);
        const basis = q.card === "voteReason" ? !!vote : !!prior || q.card === "alibi" && !!vote;
        const challenged = this.publicLog.some(e => e.kind === "speech" && e.actor === q.from && e.target === q.to && !e.blocked && (["suspect", "agree", "contradiction"].includes(e.card) || e.card === "report" && e.value === "wolf"));
        const conflict = this.publicLog.some(e => e.card === "report" && e.actor !== q.to && e.target === q.to && e.value === "wolf");
        return {
            q,
            p,
            vote,
            prior,
            basis,
            challenged,
            conflict
        }
    }
    // 人物を挙げる選択肢。公開情報を優先し、候補は最大3体に絞る。
    answerCandidates(c = this.answerContext()) {
        if (!c || !["question", "opinion", "voteReason"].includes(c.q.card) || c.q.card === "voteReason" && c.vote) return [];
        return this.alive.filter(x => x.i !== c.q.to).map(x => {
            const evidence = this.publicLog.findLast(e => !e.blocked && (e.kind === "speech" && e.target === x.i && (["suspect", "agree", "contradiction"].includes(e.card) || e.card === "report" && e.value === "wolf") || e.kind === "answer" && e.opinionTarget === x.i));
            return {
                i: x.i,
                evidence,
                score: (evidence ? 5 : 0) + (c.prior?.target === x.i ? 3 : 0) + x.suspicion * .4
            }
        }).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, 3)
    }
    answerOptions() {
        const c = this.answerContext();
        if (!c) return {};
        const {
            q,
            p,
            vote,
            prior,
            basis
        } = c, asker = this.label(q.from);
        const detail = q.card === "voteReason" && vote ? `${this.label(vote.to)}の話が引っかかっていたから投票したんだ。間違っているかもしれないけどね。` : prior ? `${this.label(prior.target)}について前にも話したよね。あのときの考えは、今も変わっていないよ。` : basis && vote ? `前に${this.label(vote.to)}に投票した理由を、もう一度考えていたんだ。` : "まだこれと言える手掛かりはないけど、みんなの話をちゃんと聞いているよ。";
        const choices = {
            detail,
            brief: "うーん、今はまだ一人に絞れないな。もう少し話を聞きたい。",
            counter: `${asker}はどうして私に聞くの？ 先にそっちの考えを教えてよ。`,
            vague: "うーん……うまく説明できないや。",
            refuse: "ごめん。今はその話をしたくない。"
        };
        const t = (a, b, c) => this.talk(p.i, a, b, c);
        choices.brief = t(choices.brief, "まだ結論を出すには早い。もう少し他の話を聞きたい。", "ええと……まだ、誰なのか分からなくて……。");
        choices.counter = t(choices.counter, `${asker}、こちらを問い詰める前に、自分の考えを言ってくれ。`);
        for (const x of this.answerCandidates(c)) {
            const n = this.label(x.i);
            choices["point:" + x.i] = x.evidence ? t(`${n}が気になる。${this.label(x.evidence.actor)}の話を、もう少し確かめたいんだ。`, `${n}だな。${this.label(x.evidence.actor)}の指摘は無視できない。`) : t(`今なら${n}かな。まだ根拠は薄いけど、少し気になるんだ。`, `${n}が気になる。まだ確証はないがな。`)
        }
        if (p.hand.includes("rebut") && !p.sealedAll) choices.rebut = t("待って、その疑いはちょっと違うと思う。もう一度考えてほしいな。", "それは違う。疑うなら確かな根拠を示してくれ。");
        return choices
    }
    answerEffects() {
        const c = this.answerContext();
        if (!c) return {};
        const {
            basis,
            challenged,
            conflict
        } = c, detail = basis && !conflict ? -1 : 1;
        const effects = {
            detail: {
                self: detail,
                hint: detail < 0 ? "公開根拠あり：疑い−1" : "根拠不足・矛盾：疑い+1"
            },
            brief: {
                self: 0,
                hint: "疑い変化なし"
            },
            counter: {
                self: challenged ? 1 : 0,
                asker: challenged ? 0 : 1,
                hint: challenged ? "指摘に根拠あり：自分+1" : "根拠のない追及：質問者+1"
            },
            vague: {
                self: 1,
                hint: "疑い+1"
            },
            refuse: {
                self: 2,
                hint: "疑い+2"
            },
            rebut: {
                self: -2,
                hint: "反論札1枚を消費：疑い−2"
            }
        };
        for (const x of this.answerCandidates(c)) effects["point:" + x.i] = {
            self: x.evidence ? 0 : 1,
            target: x.i,
            targetDelta: 1,
            hint: (x.evidence ? "根拠あり：" : "根拠不足：自分+1・") + this.label(x.i) + " の疑い+1"
        };
        return effects
    }
    // 通常発言の相づち。ただし人間が選んでいない発言は代弁しない。
    react(i, target, card, value) {
        if (!["suspect", "agree", "defend", "trust", "contradiction", "claim", "report", "redirect", "mediate"].includes(card)) return;
        const direct = this.players[target];
        let listener = direct?.alive && !direct.human && target !== i ? direct : null;
        const duplicate = card === "claim" && this.alive.find(x => x.i !== i && !x.human && x.claim === value);
        if (!listener && ["claim", "report"].includes(card)) listener = duplicate || this.alive.find(x => x.i !== i && !x.human);
        if (!listener || !["claim", "report"].includes(card) && this.rng() > .7) return;
        const n = this.label(i),
            t = (a, b, c) => this.talk(listener.i, a, b, c),
            victim = this.label(target);
        let spoken;
        if (card === "claim") spoken = duplicate ? t(`えっ、${W_ROLES[value].name}？ 私もそう名乗ったのに……。`, `待て。私も${W_ROLES[value].name}だ。話が食い違っているぞ。`) : t(`${n}が${W_ROLES[value].name}なんだね。覚えておくよ。`, `${n}のCOは覚えておこう。まだ真偽は分からない。`);
        else if (card === "report") spoken = listener.i === target ? t(value === "wolf" ? `えっ、私が人狼？ ${n}、その結果は信じられないよ。` : `私のことを調べたんだね。ありがとう。`, value === "wolf" ? `私が人狼だと？ ${n}、その結果は違うぞ。` : `そうか。だが他の発言も聞かないとな。`) : t(`${victim}についての結果、みんなで覚えておこう。`, `その結果だけで決めるのはまだ早い。ほかの話も聞こう。`);
        else if (["defend", "trust", "mediate"].includes(card)) spoken = t(`${n}、ありがとう。落ち着いて話を聞いてみるよ。`, `${n}、助かる。だがまだ気は抜けないな。`);
        else if (card === "redirect") spoken = t(`そうだね、${n}。私からも考えていることを伝えたいな。`, `分かった。私の話も聞いてくれ。`);
        else spoken = t(`${n}、そんなふうに思っていたんだ……。何が引っかかったの？`, `${n}、それは決めつけじゃないか？ 理由を聞かせてくれ。`, `えっ、わ、私……？ どうしてそう思うの？`);
        this.log(listener.name + "： " + spoken, "reaction", {
            actor: listener.i,
            target: i,
            spoken
        })
    }
    speak(i, card, target = null, value = null) {
        if (this.phase !== "discussion" || i !== this.turn || !this.cards(i).includes(card)) return false;
        const p = this.player,
            needs = W_CARDS[card].target || card === "report";
        if (needs && !this.targets(i, card).some(q => q.i === target)) return false;
        if (card === "claim" && !W_CLAIMS.includes(value) || card === "report" && !["wolf", "human"].includes(value)) return false;
        const logStart = this.publicLog.length,
            spokenPreview = this.dialogue(i, card, target, "", value),
            beforeSuspicion = this.players.map(x => x.suspicion);
        if (p.hand.includes(card)) {
            p.hand.splice(p.hand.indexOf(card), 1);
            p.lastRegularCard = card;
            p.regularUsed.add(card)
        }
        let line = "";
        const blocked = !!p.sealedAll && W_DECK.includes(card);
        if (blocked) {
            p.sealedAll = false;
            line = W_CARDS[card].name + "（監督で効果なし）"
        } else if (card === "suspect" || card === "agree") {
            const q = this.players[target],
                sealed = p.sealedSpeech;
            if (sealed) {
                p.sealedSpeech = false;
                line = this.label(target) + " への疑い（封印で効果なし）";
            } else {
                this.adjust(target, 1);
                this.todaySuspects.add(target);
                line = (card === "agree" ? "疑いに同意：" : "疑い：") + this.label(target) + " が怪しい。";
                if (this.canAuto(p) && this.skill(p).effect === "chain" && p.previousSuspect === target) {
                    this.adjust(target, 1);
                    this.spend(p, this.label(target) + " の疑い追加+1")
                }
                if (this.canAuto(q) && this.skill(q).effect === "retaliate") {
                    this.adjust(i, 1);
                    this.spend(q, p.name + " の疑い+1")
                }
            }
            p.previousSuspect = target
        } else p.previousSuspect = null;
        if (!blocked && card === "defend") {
            this.adjust(target, -1);
            if (this.canAuto(p) && this.skill(p).effect === "defendBoost") {
                this.adjust(target, -1);
                this.spend(p, this.label(target) + " の疑いを追加で−1")
            }
            line = "擁護：" + this.label(target) + " を信じたい。"
        }
        if (!blocked && (card === "question" || W_EXTRA[card]?.ask)) {
            const q = this.players[target];
            this.pendingQuestion = {
                from: i,
                to: target,
                card
            };
            q.questionedToday = true;
            if (this.canAuto(p) && this.skill(p).effect === "questionBoost") {
                this.adjust(target, 1);
                this.spend(p, q.name + " の疑い+1")
            }
            line = W_CARDS[card].name + "：" + q.name + " に回答を求める。"
        }
        if (!blocked && W_EXTRA[card] && !W_EXTRA[card].ask) {
            const x = W_EXTRA[card];
            this.adjust(x.target ? target : i, x.delta);
            if (x.delta > 0) this.todaySuspects.add(target);
            line = x.name + (x.target ? "：" + this.label(target) : "")
        }
        if (!blocked && card === "rebut") {
            p.questions = [];
            this.adjust(i, -1);
            line = "反論：私は人狼ではない。"
        }
        if (!blocked && card === "claim") {
            p.claim = value;
            line = "CO：私は " + W_ROLES[value].name + " です。"
        }
        if (!blocked && card === "report") {
            p.reports.push({
                day: this.day,
                target,
                result: value,
                claim: p.claim
            });
            this.adjust(target, value === "wolf" ? 2 : -1);
            if (value === "wolf") this.todaySuspects.add(target);
            line = W_ROLES[p.claim].name + "報告：" + this.label(target) + (value === "wolf" ? " は人狼。" : " は人間。")
        }
        if (!blocked && card === "pass") line = "様子を見る。";
        if (!blocked && !line.includes("効果なし")) {
            line = spokenPreview || line;
            if (target != null) {
                const d = ["suspect", "agree", "contradiction", "redirect"].includes(card) ? 1 : ["defend", "trust", "mediate"].includes(card) ? -1 : 0;
                for (const observer of this.alive) {
                    if (observer.i === target) continue;
                    const weight = observer.i === i ? 1 : Math.max(.15, Math.min(1, .5 - (observer.impressions[i] || 0) * .1));
                    observer.impressions[target] = Math.max(-5, Math.min(8, (observer.impressions[target] || 0) + d * weight));
                }
            }
        }
        const changes = this.players.map((x, j) => ({
            i: j,
            delta: x.suspicion - beforeSuspicion[j]
        })).filter(x => x.delta);
        this.log(p.name + "： " + line, "speech", {
            actor: i,
            card,
            target,
            value,
            spoken: line,
            changes,
            blocked: blocked || line.includes("効果なし")
        });
        if (this.publicLog.length > logStart + 1) this.publicLog.splice(logStart, 0, this.publicLog.pop());
        if (this.pendingQuestion) {
            this.turn = target;
            return true
        }
        if (!blocked && !line.includes("効果なし")) this.react(i, target, card, value);
        return this.advanceSpeech()
    }
    answer(i, key) {
        const q = this.pendingQuestion,
            options = this.answerOptions(),
            eff = this.answerEffects()[key];
        if (!q || q.to !== i || i !== this.turn || !Object.hasOwn(options, key) || !eff) return false;
        const p = this.players[i],
            before = p.suspicion,
            askerBefore = this.players[q.from].suspicion,
            allBefore = this.players.map(x => x.suspicion),
            spoken = options[key];
        if (key === "rebut") {
            p.hand.splice(p.hand.indexOf("rebut"), 1);
            p.lastRegularCard = "rebut";
            p.regularUsed.add("rebut")
        }
        this.adjust(i, eff.self);
        if (eff.asker) this.adjust(q.from, eff.asker);
        if (eff.target != null) {
            this.adjust(eff.target, eff.targetDelta);
            this.todaySuspects.add(eff.target)
        }
        const delta = p.suspicion - before,
            other = this.players[q.from].suspicion - askerBefore,
            changes = this.players.map((x, j) => ({
                i: j,
                delta: x.suspicion - allBefore[j]
            })).filter(x => x.delta);
        this.log(this.label(i) + "： " + spoken + (changes.length ? "（" + changes.map(x => this.label(x.i) + " 疑い " + (x.delta > 0 ? "+" : "") + x.delta).join("・") + "）" : ""), "answer", {
            actor: i,
            target: q.from,
            card: q.card,
            choice: key,
            delta,
            askerDelta: other,
            spoken,
            changes,
            opinionTarget: eff.target ?? null
        });
        if (!this.players[q.from].human) {
            const n = this.label(i),
                t = (a, b, c) => this.talk(q.from, a, b, c);
            const reply = eff.target != null ? t(`${this.label(eff.target)}か……。分かったよ、そこも考えてみるね。`, `${this.label(eff.target)}だな。覚えておこう。`) : key === "counter" ? t(`私は他のみんなの意見も聞きたかったんだ。${n}、ありがとう。`, `考えを聞いておきたかっただけだ。`) : delta < 0 ? t(`なるほど、${n}。少し分かったよ。ありがとう。`, `説明は分かった。覚えておこう。`) : delta > 0 ? t(`……うーん、まだ納得できないな。もう少し考えてみるね。`, `それではまだ判断できないな。`) : t("分かった。まだ決めつけないでおくね。", "了解だ。次の話を聞こう。");
            this.log(this.label(q.from) + "： " + reply, "reaction", {
                actor: q.from,
                target: i,
                spoken: reply
            });
        }
        this.pendingQuestion = null;
        return this.advanceSpeech()
    }
    advanceSpeech() {
        if (++this.pos === this.order.length) {
            this.pos = 0;
            this.spoke++;
            if (this.spoke >= this.discussion) {
                for (const q of this.alive)
                    if (q.questions.length) {
                        this.adjust(q.i, 1);
                        this.log(q.name + "：未回答の質問あり（疑い+1）", "question", {
                            target: q.i
                        })
                    } this.startVote();
                return true
            }
        }
        this.turn = this.order[this.pos];
        return true
    }
    startVote(candidates = null) {
        this.phase = "vote";
        this.runoff = !!candidates;
        this.voteCandidates = candidates || this.alive.map(p => p.i);
        for (const p of this.alive) {
            p.voteWeight = 1;
            p.voteShield = 0
        }
        this.votes = [];
        this.order = this.alive.map(p => p.i);
        this.pos = 0;
        this.turn = this.order[0];
        this.notice = this.runoff ? "同票のため決選投票。" : "追放したい相手に投票してください。";
        this.log(this.notice, "vote")
    }
    voteTargets(i = this.turn) {
        return this.phase === "vote" ? this.alive.filter(q => q.i !== i && this.voteCandidates.includes(q.i)) : []
    }
    vote(i, target) {
        if (this.phase !== "vote" || i !== this.turn || !this.voteTargets(i).some(q => q.i === target)) return false;
        this.votes.push({
            from: i,
            to: target,
            weight: this.player.voteWeight || 1
        });
        if (++this.pos < this.order.length) this.turn = this.order[this.pos];
        else this.resolveVote();
        return true
    }
    tally(ids) {
        const counts = {};
        for (const i of ids) counts[i] = (counts[i] || 0) + 1;
        const max = Math.max(...Object.values(counts)),
            top = Object.keys(counts).map(Number).filter(i => counts[i] === max);
        return {
            counts,
            top
        }
    }
    resolveVote() {
        const t = this.tally(this.votes.flatMap(v => Array(v.weight || 1).fill(v.to)));
        for (const [key, n] of Object.entries(t.counts)) t.counts[key] = Math.max(0, n - (this.players[+key].voteShield || 0));
        const max = Math.max(...Object.values(t.counts));
        t.top = Object.keys(t.counts).map(Number).filter(k => t.counts[k] === max);
        this.voteHistory.push({
            day: this.day,
            runoff: this.runoff,
            ballots: this.votes.map(v => ({
                ...v
            })),
            counts: t.counts
        });
        this.log(Object.entries(t.counts).map(([i, n]) => this.label(+i) + " " + n + "票").join(" ／ "), "tally", {
            counts: t.counts
        });
        if (t.top.length > 1 && !this.runoff) {
            this.startVote(t.top);
            return
        }
        const victim = t.top[Math.floor(this.rng() * t.top.length)];
        this.lastExile = victim;
        this.eliminate(victim, "vote");
        this.phase = "dusk";
        this.turn = null;
        this.notice = this.label(victim) + " が追放されました。";
        this.log(this.notice, "exile", {
            target: victim
        });
        this.checkWin()
    }
    // キャラ能力は役職の行動とは別枠。昼・夜に任意発動できる能力は1日1回。
    skill(p = this.player) {
        return p && W_SKILLS[p.name]
    }
    skillAvailable(i = this.turn) {
        const p = this.players[i],
            s = this.skill(p);
        if (this.pendingQuestion || !this.skillsEnabled || !p?.alive || i !== this.turn || !s || s.when !== "active" || s.phase !== this.phase || p.skillUses <= 0 || p.skillUsedDay === this.day) return false;
        if (this.phase === "night" && this.day === 1 || this.phase === "vote" && this.runoff || s.effect === "mind" && this.day === 1) return false;
        if (s.condition === "suspect1" && p.suspicion < 1 || s.condition === "suspect3" && p.suspicion < 3 || s.condition === "lowHand" && p.hand.length > 1 || s.condition === "variety" && p.regularUsed.size < 3 || s.condition === "endgame" && this.alive.length > 5) return false;
        if (s.effect === "shift" && p.suspicion < 2 || s.effect === "swap" && !p.hand.length || s.effect === "recycle" && !p.lastRegularCard || s.effect === "balance" && Math.max(...this.alive.map(q => q.suspicion)) <= 0 || s.effect === "massCleanse" && !this.alive.some(q => q.questionedToday) || s.effect === "reset" && !this.alive.some(q => q.suspicion !== 0)) return false;
        return !this.skillNeedsTarget(s) || this.skillTargets(i).length > 0
    }
    skillNeedsTarget(s) {
        return ["gift", "nightGuard", "pressure", "swap", "shield", "peek", "trace", "shift", "seal", "cleanseOther", "reverse", "steal", "control", "discipline", "mind", "traceFate", "fiveLight"].includes(s?.effect)
    }
    skillTargets(i = this.turn) {
        const p = this.players[i],
            s = this.skill(p);
        if (!p || !s || !this.skillNeedsTarget(s)) return [];
        let targets = this.alive.filter(q => q.i !== i || ["shield", "fiveLight"].includes(s.effect));
        if (["swap", "steal", "peek", "control", "mind"].includes(s.effect)) targets = targets.filter(q => q.hand.length);
        if (s.unique) targets = targets.filter(q => !p.skillSeen.includes(q.i));
        if (s.condition === "questioned") targets = targets.filter(q => q.questionedToday);
        if (s.condition === "highSuspect") targets = targets.filter(q => q.suspicion >= 2);
        if (s.effect === "seal") targets = targets.filter(q => !q.sealedSpeech);
        if (s.effect === "discipline") targets = targets.filter(q => !q.sealedAll);
        if (["trace", "traceFate", "mind"].includes(s.effect)) targets = targets.filter(q => this.nightTrace.has(q.i));
        if (s.effect === "fiveLight") targets = targets.filter(q => q.suspicion > 0 || q.questions.length || p.regularUsed.size >= 5 && (p.suspicion > 0 || p.questions.length));
        if (s.effect === "reverse") targets = targets.filter(q => q.suspicion !== p.suspicion);
        return targets
    }
    spend(p, detail, {
        privateTo = null,
        privateDetail = null
    } = {}) {
        if (Number.isFinite(p.skillUses)) p.skillUses--;
        p.skillUsedDay = this.day;
        const title = this.skill(p).name;
        if (privateTo === null) this.log(p.name + " · " + title + "：" + detail, "skill", {
            actor: p.i
        });
        this.cutinEvents.push({
            actor: p.i,
            title,
            detail,
            privateTo,
            privateDetail,
            kind: "skill"
        });
    }
    canAuto(p) {
        return this.skillsEnabled && p.alive && p.skillUses > 0 && p.skillUsedDay !== this.day && this.skill(p).when === "auto"
    }
    drainCutins() {
        const a = this.cutinEvents.slice();
        this.cutinEvents.length = 0;
        return a
    }
    activateSkill(i, target = null) {
        if (!this.skillAvailable(i)) return false;
        const p = this.players[i],
            s = this.skill(p),
            q = this.players[target];
        if (this.skillNeedsTarget(s) ? !this.skillTargets(i).some(x => x.i === target) : target !== null) return false;
        let detail = "",
            privateTo = null,
            privateDetail = null;
        const label = q?.name,
            add = (a, cards) => a.hand.push(...cards),
            pull = a => a.hand.splice(Math.floor(this.rng() * a.hand.length), 1)[0];
        const spendFirst = () => {
            p.skillUsedDay = this.day
        };
        // 先に日内の再発動を止め、調整中の連鎖を安全に処理する。
        spendFirst();
        switch (s.effect) {
            case "draw":
                add(p, s.cards);
                detail = s.cards.map(c => W_CARDS[c].name).join("・") + "を補充";
                break;
            case "gift":
                add(q, s.cards);
                detail = label + " に議論札を贈った";
                break;
            case "twins": {
                const c = this.day % 2 ? "question" : "rebut";
                add(p, [c]);
                detail = (this.day % 2 ? "金角" : "银角") + " が " + W_CARDS[c].name + " を補充";
                break;
            }
            case "nightGuard":
                this.nightProtections.add(q.i);
                detail = label + " を今夜だけ守る";
                privateTo = i;
                break;
            case "selfGuard":
                this.nightProtections.add(i);
                detail = "自分を今夜だけ守る";
                privateTo = i;
                break;
            case "trace":
            case "traceFate": {
                const did = this.nightTrace.get(q.i);
                detail = label + "：前夜の対象選択 " + (did ? "あり" : "なし");
                if (did && s.effect === "traceFate") detail += "・対象は" + (this.players[this.nightTraceTarget.get(q.i)]?.alive ? "生存" : "脱落");
                p.skillIntel.push({
                    day: this.day,
                    text: detail,
                    target: q.i,
                    kind: "trace",
                    did
                });
                privateTo = i;
                break;
            }
            case "pressure":
                this.adjust(q.i, s.amount);
                detail = label + " の疑い+" + s.amount + "（防御前）";
                break;
            case "balance": {
                const max = Math.max(...this.alive.map(x => x.suspicion));
                const qs = this.alive.filter(x => x.suspicion === max);
                for (const x of qs) this.adjust(x.i, -1);
                detail = qs.map(x => x.name).join("・") + " の疑い−1";
                break;
            }
            case "swap": {
                const a = pull(p),
                    b = pull(q);
                add(p, [b]);
                add(q, [a]);
                detail = label + " と議論札1枚を交換";
                break;
            }
            case "shield":
                q.skillShield += s.amount;
                if (s.cards) add(q, s.cards);
                detail = label + " に疑い軽減" + s.amount + (s.cards ? " と反論札" : "");
                break;
            case "mind": {
                p.skillSeen.push(q.i);
                detail = label + " の情報を調査";
                privateDetail = label + "：昨夜の対象選択 " + (this.nightTrace.get(q.i) ? "あり" : "なし") + "・議論札 " + W_CARDS[q.hand[Math.floor(this.rng() * q.hand.length)]].name;
                p.skillIntel.push({
                    day: this.day,
                    text: privateDetail,
                    target: q.i,
                    kind: "trace",
                    did: this.nightTrace.get(q.i)
                });
                break;
            }
            case "peek": {
                if (s.unique) p.skillSeen.push(q.i);
                detail = label + " の議論札を調査";
                privateDetail = label + "：" + q.hand.map(c => W_CARDS[c].name).join("・");
                p.skillIntel.push({
                    day: this.day,
                    text: privateDetail,
                    target: q.i,
                    kind: "cards",
                    cards: q.hand.slice()
                });
                break;
            }
            case "massPressure":
                for (const x of this.alive)
                    if (x !== p) this.adjust(x.i, 1);
                detail = "自分以外の疑い+1（防御前）";
                break;
            case "shift": {
                const d = Math.min(s.amount, p.suspicion);
                this.adjust(p.i, -d);
                this.adjust(q.i, d);
                detail = "疑い" + d + " を " + label + " に移す（防御前）";
                break;
            }
            case "voteDouble":
                p.voteWeight = s.weight || 2;
                if (s.cost) this.adjust(i, s.cost, {
                    bypassShield: true
                });
                detail = "今回の通常投票を" + p.voteWeight + "票にする" + (s.cost ? "・自分の疑い+" + s.cost : "");
                break;
            case "voteShield":
                p.voteShield = 1;
                detail = "今回の通常投票で自分への票−1";
                break;
            case "shuffle":
            case "rampage":
                for (const x of this.alive) {
                    if (x === p && s.effect === "shuffle") continue;
                    x.hand = Array.from({
                        length: x.hand.length
                    }, () => W_DECK[Math.floor(this.rng() * W_DECK.length)]);
                    if (s.effect === "rampage") this.adjust(x.i, x === p ? 2 : 1)
                }
                detail = s.effect === "shuffle" ? "他全員の議論札を再配布" : "全員の議論札を再配布・自分の疑い+2、他+1（防御前）";
                break;
            case "control":
                q.hand = q.hand.map(() => "suspect");
                detail = label + " の議論札を疑いに変更";
                break;
            case "discipline":
                q.sealedAll = true;
                detail = label + " の次の通常議論札を無効化";
                break;
            case "seal":
                q.sealedSpeech = true;
                detail = label + " の次の疑い・同意を無効化";
                break;
            case "cleanseOther":
                q.questions = [];
                q.questionedToday = false;
                this.adjust(q.i, -1);
                detail = label + " の質問を消し疑い−1";
                break;
            case "recycle":
                add(p, [p.lastRegularCard]);
                detail = W_CARDS[p.lastRegularCard].name + " を回収";
                break;
            case "reverse": {
                const old = p.suspicion;
                p.suspicion = q.suspicion;
                q.suspicion = old;
                this.rescue(p);
                this.rescue(q);
                detail = label + " と疑い値を交換";
                break;
            }
            case "reroll":
                p.hand = Array.from({
                    length: p.hand.length + 1
                }, () => W_DECK[Math.floor(this.rng() * W_DECK.length)]);
                detail = "議論札を引き直し、1枚補充";
                break;
            case "steal":
                add(p, [pull(q)]);
                detail = label + " から議論札を1枚奪った";
                break;
            case "massCleanse":
                for (const x of this.alive) {
                    x.questions = [];
                    if (x.questionedToday) this.adjust(x.i, -1);
                    x.questionedToday = false
                }
                detail = "質問された全員の疑い−1";
                break;
            case "fiveLight": {
                q.suspicion = 0;
                q.questions = [];
                detail = q.name + " の疑いを0・質問を解消";
                if (p.regularUsed.size >= 5 && q !== p) {
                    p.suspicion = 0;
                    p.questions = [];
                    detail += "・五色完成で自分も浄化"
                }
                break;
            }
            case "reset":
                for (const x of this.alive) x.suspicion = 0;
                detail = "全員の疑いを0に戻した";
                break;
            default:
                throw Error("未実装の固有能力 " + s.effect)
        }
        this.spend(p, detail, {
            privateTo,
            privateDetail
        });
        return true
    }
    rescue(p) {
        const s = this.skill(p);
        if (this.canAuto(p) && s.effect === "darkRescue" && p.suspicion >= (s.threshold || 3)) {
            p.suspicion = Math.max(-5, p.suspicion - (s.amount || 3));
            if (p.name === "荔枝") p.darkDay = this.day;
            this.spend(p, "疑い−" + (s.amount || 3) + (p.name === "荔枝" ? "・今日だけ黒化" : ""))
        }
    }
    cpuSkill(p, susp) {
        if (!this.skillAvailable(p.i)) return false;
        const s = this.skill(p),
            wolf = p.role === "wolf",
            mad = p.role === "mad";
        // 人狼は襲撃を受けないので、自己防御を浪費しない。夜の正体情報は参照しない。
        if (wolf && ["nightGuard", "selfGuard"].includes(s.effect)) return false;
        if (s.effect === "selfGuard" && p.claim !== "seer" && this.alive.length > 5) return false;
        if (s.effect === "voteShield" && p.suspicion < 3 || s.effect === "massPressure" && this.alive.length > 7) return false;
        if (s.effect === "nightGuard" && this.alive.length > 7 && !this.alive.some(q => q.claim === "seer")) return false;
        if (s.effect === "reroll" && p.hand.length >= 6 || s.effect === "massCleanse" && this.alive.filter(q => q.questionedToday).length < 2) return false;
        if (this.rng() < .25 && !["voteDouble", "voteShield"].includes(s.effect)) return false;
        if (!this.skillNeedsTarget(s)) return this.activateSkill(p.i);
        const friendly = ["gift", "shield", "nightGuard", "cleanseOther"].includes(s.effect);
        const q = this.chooseRanked(p, this.skillTargets(p.i), x => s.effect === "fiveLight" ? (x.i === p.i ? 4 : 0) + x.suspicion + x.questions.length : friendly ? -susp(x) + (s.effect === "nightGuard" && x.claim === "seer" ? 4 : 0) : s.effect === "reverse" ? p.suspicion - x.suspicion : susp(x), 2);
        if (s.effect === "reverse" && q && q.suspicion >= p.suspicion) return false;
        return !!q && this.activateSkill(p.i, q.i)
    }
    // CPUは自身の役職と私的判定、公開されたCO・報告・投票だけで推理する。他者の非公開役職を参照しない。
    suspicion(p, q) {
        const info = this.privateView(p.i),
            wolf = p.role === "wolf",
            mad = p.role === "mad",
            own = info.intel.filter(x => x.target === q.i).at(-1);
        if (wolf && info.allies.includes(q.i)) return -100;
        if (own && p.role === "seer") return own.result === "wolf" ? 100 : -12;
        let value = q.suspicion * .5 + (p.impressions[q.i] || 0) * .65;
        // 秘密の観察結果は自分だけが使う。占い師・騎士のCOと選択行動の矛盾を弱い手掛かりにする。
        const trace = p.skillIntel.findLast?.(x => x.kind === "trace" && x.target === q.i);
        if (trace && trace.day >= this.day - 1 && ["seer", "guard"].includes(q.claim) && !trace.did) value += 1.1;
        for (const report of this.publicLog.filter(e => e.kind === "speech" && e.card === "report" && e.target === q.i)) {
            if (report.actor === p.i) continue;
            const actor = this.players[report.actor],
                known = info.intel.find(x => x.target === actor.i);
            let trust = known?.result === "wolf" ? -.4 : known?.result === "human" ? 1.4 : 1;
            if (p.role === "seer" && actor.claim === "seer") trust = -.4;
            value += (report.value === "wolf" ? 2 : -1.3) * trust
        }
        if (q.claim && this.alive.some(x => x.i !== q.i && x.claim === q.claim && q.claim !== "villager")) value += 1.1;
        if (!wolf && !mad && q.claim === "seer") {
            const conflicting = this.players.filter(x => x.i !== q.i && x.claim === "seer");
            if (conflicting.length && !q.reports.length) value += 1.4;
            for (const r of q.reports)
                if (r.result === "wolf" && this.players[r.target].death?.reason === "night") value += 5;
        }
        if (wolf || mad) value += (q.claim === "seer" ? 2.8 : q.claim === "medium" ? 1.8 : 0);
        // 狂人には仲間が分からないので、占い師らしき相手を優先して揺さぶる。
        for (const day of this.voteHistory.slice(-2))
            if (day.ballots.some(b => b.from === q.i && info.intel.some(x => x.target === b.to && x.result === "wolf"))) value -= .5;
        return value
    }
    chooseRanked(p, targets, score, noise = 1) {
        return targets.map(q => ({
            q,
            v: score(q) + this.rng() * noise
        })).sort((a, b) => b.v - a.v)[0]?.q
    }
    cpu() {
        const p = this.player;
        if (!p?.alive) return false;
        const personality = W_PERSONALITY[p.name] || {
                aggression: .5,
                claim: .6
            },
            wolf = p.role === "wolf",
            mad = p.role === "mad",
            known = this.privateView(p.i),
            susp = q => this.suspicion(p, q);
        if (this.pendingQuestion) {
            const effects = this.answerEffects(),
                opts = this.answerOptions(),
                r = this.rng(),
                c = personality.aggression;
            if (opts.rebut && p.suspicion >= 2 && r < .8) return this.answer(p.i, "rebut");
            const named = Object.keys(opts).filter(k => k.startsWith("point:") && effects[k].self === 0);
            if (named.length && r < .5) {
                const target = this.chooseRanked(p, named.map(k => this.players[effects[k].target]), susp, 1);
                return this.answer(p.i, "point:" + target.i)
            }
            if (effects.detail.self < 0 && r < .85) return this.answer(p.i, "detail");
            if (effects.counter.asker && c > .6 && r < .75) return this.answer(p.i, "counter");
            return this.answer(p.i, r < .85 ? "brief" : r < .93 ? "vague" : "refuse");
        }
        this.cpuSkill(p, susp);
        if (this.phase === "night") {
            const targets = this.nightTargets();
            let q;
            if (p.role === "seer") {
                q = this.chooseRanked(p, targets, x => (p.intel.some(k => k.target === x.i) ? -1000 : 0) + susp(x) * .2 + (x.claim === "seer" ? 3 : 0), 2)
            } else if (p.role === "guard") {
                q = this.chooseRanked(p, targets, x => (x.claim === "seer" ? 5 : x.claim === "medium" ? 3 : 0) - susp(x) * .2, 2)
            } else if (wolf) {
                q = this.chooseRanked(p, targets, x => (x.claim === "seer" ? 8 : x.claim === "medium" ? 5 : x.claim === "guard" ? 2 : 0) - x.suspicion * .4, 2)
            }
            return this.night(p.i, q?.i ?? null)
        }
        if (this.phase === "vote") {
            const q = this.chooseRanked(p, this.voteTargets(), susp, 2.7);
            return !!q && this.vote(p.i, q.i)
        }
        if (this.phase !== "discussion") return false;
        const cards = this.cards(),
            available = c => cards.includes(c),
            other = this.alive.filter(q => q !== p),
            trueRole = ["seer", "medium"].includes(p.role),
            knownReport = p.intel.find(x => x.kind === p.claim && !p.reports.some(r => r.target === x.target));
        if (available("claim") && trueRole && (p.role === "seer" && this.day >= 1 || p.role === "medium" && this.day >= 2)) return this.speak(p.i, "claim", null, p.role);
        if (available("report") && trueRole && knownReport && this.targets(p.i, "report").some(q => q.i === knownReport.target)) return this.speak(p.i, "report", knownReport.target, knownReport.result);
        if (available("claim") && (wolf || mad) && this.day <= 2 && !this.players.some(q => q !== p && q.claim === "seer" && known.allies.includes(q.i)) && this.rng() < (mad ? .8 : personality.claim * .4)) return this.speak(p.i, "claim", null, "seer");
        if (available("report") && (wolf || mad)) {
            const q = this.chooseRanked(p, this.targets(p.i, "report").filter(x => !known.allies.includes(x.i)), susp, 2);
            if (q && this.rng() < .7) return this.speak(p.i, "report", q.i, "wolf")
        }
        if (available("rebut") && (p.questions.length || p.suspicion >= 2)) return this.speak(p.i, "rebut");
        if (available("defend") && this.rng() > personality.aggression) {
            const q = this.chooseRanked(p, other, x => -susp(x), 2);
            if (q) return this.speak(p.i, "defend", q.i)
        }
        if (available("suspect")) {
            const q = this.chooseRanked(p, other, susp, 2);
            if (q) return this.speak(p.i, "suspect", q.i)
        }
        if (available("agree")) {
            const q = this.chooseRanked(p, this.targets(p.i, "agree"), susp, 2);
            if (q) return this.speak(p.i, "agree", q.i)
        }
        if (available("question")) {
            const q = this.chooseRanked(p, other, susp, 2);
            if (q) return this.speak(p.i, "question", q.i)
        }
        if (available("defend")) {
            const q = this.chooseRanked(p, other, x => -susp(x), 2);
            if (q) return this.speak(p.i, "defend", q.i)
        }
        if (available("rebut")) return this.speak(p.i, "rebut");
        for (const c of cards.filter(c => W_EXTRA[c])) {
            const x = W_EXTRA[c],
                q = this.chooseRanked(p, this.targets(p.i, c), z => x.delta < 0 ? -susp(z) : susp(z), 2);
            if (!x.target || q) return this.speak(p.i, c, q?.i ?? null)
        }
        return this.speak(p.i, "pass")
    }
}