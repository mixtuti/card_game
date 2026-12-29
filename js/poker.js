"use strict";
// 共通カード基盤：52枚＋任意のジョーカー1枚の山札を生成し、Fisher–Yates法でシャッフルする。
const SUITS = ["♠", "♥", "♦", "♣"],
    RANKS = {
        11: "J",
        12: "Q",
        13: "K",
        14: "A",
        15: "JOKER"
    };
const ROLE = ["ハイカード", "ワンペア", "ツーペア", "スリーカード", "ストレート", "フラッシュ", "フルハウス", "フォーカード", "ストレートフラッシュ", "ファイブカード"];
const JOKER = {
    r: 15,
    s: "★"
};
const isJoker = c => c.r === 15;

function deck(joker = true) {
    const d = SUITS.flatMap(s => Array.from({
        length: 13
    }, (_, i) => ({
        r: i + 2,
        s
    })));
    if (joker) d.push({
        ...JOKER
    });
    for (let i = d.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [d[i], d[j]] = [d[j], d[i]]
    }
    return d
}
// 役の評価：カテゴリと同役比較用の数値列を返す。A-2-3-4-5もストレートとする。
function evaluateNatural(h) {
    const rs = h.map(c => c.r).sort((a, b) => b - a),
        counts = new Map();
    rs.forEach(r => counts.set(r, (counts.get(r) || 0) + 1));
    const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    const flush = h.every(c => c.s === h[0].s);
    const u = [...counts.keys()];
    const straight = u.length === 5 ? (rs[0] - rs[4] === 4 ? rs[0] : rs.join(",") === "14,5,4,3,2" ? 5 : 0) : 0;
    let score;
    if (groups[0][1] === 5) score = [9, groups[0][0]];
    else if (flush && straight) score = [8, straight];
    else if (groups[0][1] === 4) score = [7, groups[0][0], groups[1][0]];
    else if (groups[0][1] === 3 && groups[1][1] === 2) score = [6, groups[0][0], groups[1][0]];
    else if (flush) score = [5, ...rs];
    else if (straight) score = [4, straight];
    else if (groups[0][1] === 3) score = [3, groups[0][0], ...groups.slice(1).map(g => g[0])];
    else if (groups[0][1] === 2 && groups[1][1] === 2) score = [2, groups[0][0], groups[1][0], groups[2][0]];
    else if (groups[0][1] === 2) score = [1, groups[0][0], ...groups.slice(1).map(g => g[0])];
    else score = [0, ...rs];
    return {
        score,
        name: score[0] === 8 && score[1] === 14 ? "ロイヤルストレートフラッシュ" : ROLE[score[0]]
    }
}
// ジョーカーは唯一の物理カード。手札内の同一札への置換を避けて全52候補を比較する。
// 同じランク4枚＋ジョーカーだけは例外としてファイブカードを成立させる。
// filter は核桃などの上がり条件。条件を満たす候補の中で最強の役を返す。
function evaluate(h, filter = null, compareEvaluations = (a, b) => compare(a.score, b.score)) {
    if (h.length !== 5) return null;
    const j = h.findIndex(isJoker);
    if (j < 0) {
        const e = evaluateNatural(h);
        return !filter || filter(h, e) ? e : null
    }
    let best = null;
    const rest = h.filter(c => !isJoker(c));

    function consider(card) {
        const resolved = h.slice();
        resolved[j] = card;
        const e = evaluateNatural(resolved);
        if ((!filter || filter(resolved, e)) && (!best || compareEvaluations(e, best) > 0)) best = {
            ...e,
            wild: card
        }
    }
    if (rest.every(c => c.r === rest[0].r)) consider({
        r: rest[0].r,
        s: rest[0].s
    });
    for (const s of SUITS)
        for (let r = 2; r <= 14; r++) {
            if (!rest.some(c => c.r === r && c.s === s)) consider({
                r,
                s
            })
        }
    return best
}

function sortHand(h, mode) {
    if (mode === "rank") h.sort((a, b) => a.r - b.r || SUITS.indexOf(a.s) - SUITS.indexOf(b.s));
    else if (mode === "suit") h.sort((a, b) => ((isJoker(a) ? 4 : SUITS.indexOf(a.s)) - (isJoker(b) ? 4 : SUITS.indexOf(b.s))) || a.r - b.r);
    return h
}
// 表示専用の順序。実カード配列や選択インデックスは変更しない。
// ジョーカーは現在の役判定で代用している数字として扱う。
function pokerDisplayOrder(hand, mode, evaluation = null) {
    const items = hand.map((c, i) => ({
        c,
        i,
        rank: c.r,
        suit: c.s,
        group: 0
    }));
    if (!["role-left", "role-right"].includes(mode) || hand.length !== 5) return items;
    const e = evaluation || evaluate(hand);
    if (!e) return items;
    const [role, major, minor] = e.score;
    for (const x of items) {
        if (isJoker(x.c) && e.wild) {
            x.rank = e.wild.r;
            x.suit = e.wild.s
        }
        if (role === 2 || role === 6) x.group = x.rank === major ? 2 : x.rank === minor ? 1 : 0;
        else if ([1, 3, 7].includes(role)) x.group = x.rank === major ? 1 : 0;
        else if ([4, 5, 8, 9].includes(role)) x.group = 1;
        if ([4, 8].includes(role) && major === 5 && x.rank === 14) x.rank = 1;
    }
    return items.sort((a, b) => (mode === "role-left" ? Number(b.group > 0) - Number(a.group > 0) : Number(a.group > 0) - Number(b.group > 0)) || b.group - a.group || a.rank - b.rank || SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || a.i - b.i);
}

function compare(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const n = (a[i] || 0) - (b[i] || 0);
        if (n) return Math.sign(n)
    }
    return 0
}
// CPU：完成役を維持し、ペア・フラッシュ候補を優先して交換する。
function cpuDiscard(h, limit = 3) {
    const ev = evaluate(h).score;
    if (h.some(isJoker)) {
        // ジョーカーは必ず保持。完成したストレート以上なら交換せず、ペア等は自然札の重複を残す。
        if (ev[0] >= 4) return [];
        const counts = {};
        for (const card of h)
            if (!isJoker(card)) counts[card.r] = (counts[card.r] || 0) + 1;
        const ranks = Object.keys(counts).map(Number).sort((a, b) => counts[b] - counts[a] || b - a);
        const keep = new Set([h.findIndex(isJoker), ...h.map((c, i) => c.r === ranks[0] ? i : -1).filter(i => i >= 0)]);
        return h.map((_, i) => i).filter(i => !keep.has(i)).slice(0, limit)
    }
    if (ev[0] >= 4) return [];
    const counts = h.reduce((m, c) => (m[c.r] = (m[c.r] || 0) + 1, m), {});
    let keep = h.map((c, i) => counts[c.r] > 1 ? i : -1).filter(i => i >= 0);
    if (!keep.length) {
        const suit = SUITS.find(s => h.filter(c => c.s === s).length === 4);
        keep = suit ? h.map((c, i) => c.s === suit ? i : -1).filter(i => i >= 0) : h.map((c, i) => ({
            i,
            r: c.r
        })).sort((a, b) => b.r - a.r).slice(0, limit === 4 ? 1 : 2).map(c => c.i)
    }
    return h.map((_, i) => i).filter(i => !keep.includes(i)).slice(0, limit)
}
// 核桃の上がり条件：ツーペア、または2が役に直接使用される組み合わせ。
// キッカー（役を作っていない余り札）やハイカードの2は対象外。
function heTaoFilter(hand, e) {
    const [role, major, minor] = e.score;
    if (role === 2) return true;
    if (role === 1 || role === 3 || role === 7 || role === 9) return major === 2;
    if (role === 6) return major === 2 || minor === 2;
    if (role === 4 || role === 5 || role === 8) return hand.some(c => c.r === 2);
    return false
}

function evaluateHetao(hand, compareEvaluations) {
    return evaluate(hand, heTaoFilter, compareEvaluations)
}

function isHetaoEligible(hand) {
    return !!evaluateHetao(hand)
}
// 核桃CPU：通常CPUと違い、完成されたツーペアを壊さず、2やペアを優先する。
function heTaoDiscard(hand) {
    const ev = evaluate(hand).score;
    if (hand.some(isJoker)) {
        const qualified = evaluateHetao(hand);
        if (qualified && qualified.score[0] >= 2) return [];
        const j = hand.findIndex(isJoker),
            two = hand.findIndex(c => c.r === 2);
        const keep = new Set([j]);
        if (two >= 0) keep.add(two);
        if (keep.size === 1) {
            const best = hand.map((c, i) => ({
                i,
                r: c.r
            })).filter(c => c.i !== j).sort((a, b) => b.r - a.r)[0];
            keep.add(best.i)
        }
        return hand.map((_, i) => i).filter(i => !keep.has(i)).slice(0, 3);
    }
    if (isHetaoEligible(hand)) {
        if (ev[0] >= 4) return [];
        // 2を含まないツーペアからフルハウスを作ると上がれなくなるため温存。
        if (ev[0] === 2 && ev[1] !== 2 && ev[2] !== 2) return [];
        return cpuDiscard(hand, 3)
    }
    // 2を含むフラッシュ候補・ストレート候補を優先する。
    const two = hand.findIndex(c => c.r === 2);
    if (two >= 0) {
        const suit = hand[two].s;
        const suited = hand.map((c, i) => c.s === suit ? i : -1).filter(i => i >= 0);
        if (suited.length === 4) return hand.map((_, i) => i).filter(i => !suited.includes(i));
        for (const ranks of [
                [14, 2, 3, 4, 5],
                [2, 3, 4, 5, 6]
            ]) {
            const seen = new Set();
            const keep = [];
            hand.forEach((c, i) => {
                if (ranks.includes(c.r) && !seen.has(c.r)) {
                    seen.add(c.r);
                    keep.push(i)
                }
            });
            if (keep.length === 4) return hand.map((_, i) => i).filter(i => !keep.includes(i))
        }
    }
    const counts = {};
    for (const c of hand) counts[c.r] = (counts[c.r] || 0) + 1;
    const paired = Object.keys(counts).map(Number).filter(r => counts[r] >= 2).sort((a, b) => b - a);
    const keep = [];
    if (paired.length) {
        const rank = paired[0];
        keep.push(...hand.map((c, i) => c.r === rank ? i : -1).filter(i => i >= 0).slice(0, 2));
        // ペアの他に2があれば維持して、2のペアまたはツーペアを狙う。
        if (two >= 0 && !keep.includes(two)) keep.push(two)
    } else if (two >= 0) {
        keep.push(two, ...hand.map((c, i) => ({
            i,
            r: c.r
        })).filter(c => c.i !== two).sort((a, b) => b.r - a.r).slice(0, 1).map(c => c.i))
    } else {
        // 上がれない完成役をそのまま保持しない。異なる高い2枚を残してツーペアを狙う。
        keep.push(...hand.map((c, i) => ({
            i,
            r: c.r
        })).sort((a, b) => b.r - a.r).slice(0, 2).map(c => c.i))
    }
    return hand.map((_, i) => i).filter(i => !keep.includes(i)).slice(0, 3)
}
// 美美CPU：スキルで確認した3枚だけを情報として、可能な0〜3枚交換を全探索。
// 未公開の4枚目以降や他者の手札は参照しない。
function bestKnownDiscard(hand, upcoming, limit = 3) {
    let best = [],
        bestScore = evaluate(hand).score;
    for (let mask = 1; mask < (1 << hand.length); mask++) {
        const indices = hand.map((_, i) => i).filter(i => mask & (1 << i));
        if (indices.length > Math.min(limit, upcoming.length)) continue;
        const next = hand.slice();
        indices.forEach((i, j) => next[i] = upcoming[j]);
        const score = evaluate(next).score;
        if (compare(score, bestScore) > 0) {
            bestScore = score;
            best = indices
        }
    }
    return best
}
// 小山雀CPU：完成役を無理に崩さず、2枚以上あるハートを保持して花のごほうびを狙う。
function flowerDiscard(hand) {
    const ev = evaluate(hand).score[0];
    const hearts = hand.map((c, i) => c.s === "♥" ? i : -1).filter(i => i >= 0);
    if (ev >= 2) return hearts.length >= 3 ? [] : cpuDiscard(hand, 3);
    if (hand.some(isJoker)) return cpuDiscard(hand, 3);
    if (hearts.length >= 2) return hand.map((_, i) => i).filter(i => !hearts.includes(i)).slice(0, 3);
    return cpuDiscard(hand, 3)
}
// 盘湖CPU：自然札4種のマークを狙う。完成役は崩さない。
function panhuDiscard(hand) {
    if (evaluate(hand).score[0] >= 2) return cpuDiscard(hand, 3);
    const keep = new Set();
    const suits = new Set();
    for (const [i, c] of hand.entries())
        if (isJoker(c) || !suits.has(c.s)) {
            keep.add(i);
            if (!isJoker(c)) suits.add(c.s)
        }
    if (suits.size >= 3) return hand.map((_, i) => i).filter(i => !keep.has(i)).slice(0, 3);
    return cpuDiscard(hand, 3)
}
// 七十七CPU：ストレート以上・完成ツーペアなどを維持し、弱い手では7を確保する。
function sevenDiscard(hand) {
    const role = evaluate(hand).score[0];
    if (role >= 2 || hand.some(isJoker) || !hand.some(c => c.r === 7)) return cpuDiscard(hand, 3);
    const counts = {};
    for (const c of hand) counts[c.r] = (counts[c.r] || 0) + 1;
    const keep = new Set(hand.map((c, i) => c.r === 7 || counts[c.r] >= 2 ? i : -1).filter(i => i >= 0));
    if (keep.size < 2) {
        const extra = hand.map((c, i) => ({
            i,
            r: c.r
        })).filter(c => !keep.has(c.i)).sort((a, b) => b.r - a.r)[0];
        if (extra) keep.add(extra.i)
    }
    return hand.map((_, i) => i).filter(i => !keep.has(i)).slice(0, 3)
}
// 巴陵君：実物の数字だけを確認。Aは1または14として扱い、K-A-2のような循環は認めない。
function longestRankRun(hand) {
    const ranks = new Set(hand.filter(c => !isJoker(c)).map(c => c.r));
    if (ranks.has(14)) ranks.add(1);
    let best = [],
        run = [];
    for (const r of [...ranks].sort((a, b) => a - b)) {
        run = run.length && r === run[run.length - 1] + 1 ? [...run, r] : [r];
        if (run.length > best.length) best = run.slice()
    }
    return best.map(r => r === 1 ? 14 : r)
}

function hasConsecutiveRanks(hand, length = 3) {
    return longestRankRun(hand).length >= length
}
// 連なりを狙うCPU：ハイカードでは2枚以上の連続数字を優先して残す。完成役は通常AIを使う。
function snakeDiscard(hand) {
    if (evaluate(hand).score[0] !== 0 || hand.some(isJoker)) return cpuDiscard(hand, 3);
    const run = longestRankRun(hand);
    if (run.length < 2) return cpuDiscard(hand, 3);
    const keep = new Set(hand.map((c, i) => run.includes(c.r) ? i : -1).filter(i => i >= 0));
    return hand.map((_, i) => i).filter(i => !keep.has(i)).slice(0, 3)
}
// 翔太：ジョーカーは数えず、同じ数字の実物のハート・ダイヤが揃う場合だけ成立。
function hasRedPair(hand) {
    return hand.some(c => c.s === "♥" && hand.some(d => d.s === "♦" && d.r === c.r && !isJoker(d)))
}
// ロイヤルはストレートフラッシュと別格。反転は役の強さと数字の強さを独立に扱う。
function pokerRuleScore(e, rankReverse = false, roleReverse = false) {
    const [category, ...original] = e.score, royal = category === 8 && original[0] === 14;
    const role = royal ? 8.5 : category;
    let ranks = original.slice();
    if (rankReverse) {
        if (category === 0 || category === 5) ranks.sort((a, b) => a - b);
        if (category === 1 || category === 3) ranks = [ranks[0], ...ranks.slice(1).sort((a, b) => a - b)];
        if (category === 2) ranks = [Math.min(ranks[0], ranks[1]), Math.max(ranks[0], ranks[1]), ranks[2]];
        ranks = ranks.map(r => -r);
    }
    return [roleReverse && role > 0 ? 10 - role : role, ...ranks]
}

function pokerPayoutMultiplier(e) {
    return e ? e.score[0] === 8 && e.score[1] === 14 ? 4 : [1, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3, 5][e.score[0]] : 1
}