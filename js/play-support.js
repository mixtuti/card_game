"use strict";
// プレイサポート：自分の札・公開盤面・公開のルールだけを使う。操作は実行しない。
(() => {
    const configs = {
        poker: ["titleScreen", "hand"],
        daifugo: ["dfSetup", "dfHand"],
        seven: ["s7Setup", "s7Hand"],
        bridge: ["brSetup", "brHand"],
        snack: ["snSetup", "snHand"],
        sweets: ["ctSetup", "ctHand"],
        blackjack: ["bjSetup", "bjHand"]
    };
    const levels = new WeakMap(),
        pending = new Map();
    let preference = 2;
    try {
        const v = localStorage.getItem("deer.playSupport");
        if (v !== null && /^[0-3]$/.test(v)) preference = +v
    } catch {}

    function init() {
        const entry = Object.entries(configs).find(([, v]) => document.getElementById(v[0]));
        if (!entry) return;
        const setup = document.getElementById(entry[1][0]),
            box = document.createElement("div");
        box.className = "ps-config";
        box.innerHTML = '<label>プレイサポート <select aria-label="プレイサポート"><option value="0">Lv.0 自力で挑戦</option><option value="1">Lv.1 ルールガイド</option><option value="2">Lv.2 ワンポイント助言</option><option value="3">Lv.3 鹿人店の戦術相談</option></select></label><small>対局開始後は変更不可。Lv.3は報酬の10%（練習無料）。</small>';
        const select = box.querySelector("select");
        select.value = preference;
        select.onchange = () => {
            preference = +select.value;
            try {
                localStorage.setItem("deer.playSupport", String(preference))
            } catch {}
        };
        const settings = setup.querySelector(".df-settings") || setup,
            start = settings.querySelector(".df-start");
        if (start) start.before(box);
        else settings.append(box)
    }
    if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", init);

    function begin(g, eligible) {
        const lv = eligible ? preference : 0;
        levels.set(g, lv);
        return lv
    }
    const action = (cards, label, reason, kind = "cards") => ({
        ids: cards.map(c => String(c.id ?? c)),
        label,
        reason,
        kind
    });
    const unique = (a, game) => {
        const keys = new Set();
        return a.filter(x => {
            const k = x.kind + "|" + (game === "sweets" ? x.ids : x.ids.slice().sort()).join(",") + "|" + (x.kind === "attach" ? x.label : "");
            if (keys.has(k)) return false;
            keys.add(k);
            return true
        })
    };

    function advice(game, g, selected = []) {
        const p = game === "poker" || game === "snack" ? g.players[0] : g.player,
            h = p?.hand || [];
        let a = [];
        const add = (cs, l, r, k) => a.push(action(cs, l, r, k)),
            labels = (cs, fn) => cs.map(fn).join("・");
        if (game === "daifugo") {
            if (g.phase === "exchange" || g.phase === "choose") {
                const weak = g.phase === "exchange" ? g.chooseExchangeWeak() : g.chooseWeak(),
                    need = weak.length,
                    chosen = h.filter(c => selected.includes(String(c.id)));
                const cs = chosen.length && chosen.length <= need ? [...chosen, ...weak.filter(c => !chosen.includes(c))].slice(0, need) : weak;
                add(cs, labels(cs, dfLabel), g.phase === "exchange" ? "選択を残し、足りない分を弱い札から補って階級交換します。" : "選択を残し、足りない分を弱い札から補います。");
                return a
            }
            if (g.phase === "stop8") {
                const fours = h.filter(c => c.r === 4);
                for (let i = 0; i < fours.length; i++) {
                    const c = fours[i];
                    if (g.canStop8([c])) add([c], dfLabel(c) + " で4止め", "場を流されるのを防ぎ、自分で出札できます。");
                    for (let j = i + 1; j < fours.length; j++) {
                        const cs = [c, fours[j]];
                        if (g.canStop8(cs)) add(cs, labels(cs, dfLabel) + " で4止め", "2枚を処理して場を流されるのを防ぎます。")
                    }
                }
                add([], "見送る", "4を温存します。", "pass");
                return a
            }
            if (g.phase !== "play") return a;
            // CPUの手札読み・能力AIを呼ばず、通常出札候補のみを自分の札と場で評価。
            const score = cs => {
                const e = dfGroup(cs, g.options.run || g.field?.kind === "run");
                if (cs.length === h.length) return -10000;
                const strength = e?.jokerSingle ? 40 : dfStrength(e?.rank ?? 3, g.effective()) + (g.effective() ? 16 : 0);
                return strength - (g.field ? 0 : cs.length * 5) + (e?.joker ? 9 : 0) - (e?.kind !== "run" && e?.rank === 8 && g.options.eight ? 4 : 0)
            };
            for (const cs of g.moves().slice().sort((x, y) => score(x) - score(y) || y.length - x.length)) add(cs, labels(cs, dfLabel), cs.length === h.length ? "手札を使い切れる候補です。上がり条件を確認しましょう。" : "場の枚数・強さを満たす出札です。弱い札や組を優先します。");
            if (g.field && (!g.demand || g.demand.seat !== p.i || !a.length)) add([], "パス", "強い札を温存して場が流れるのを待つ選択です。", "pass");
            if (!a.length && g.field) add([], "パス", "通常出札がありません。能力の発動条件も確認しましょう。", "pass")
        } else if (game === "seven") {
            if (g.phase !== "play") return a;
            const score = c => c.joker ? -5 : h.filter(x => x !== c && x.s === c.s && g.distance(x.n, c.n) === 1 && !g.isLegal(x, p)).length * 5 + ([1, 13].includes(c.n) ? 2 : 0);
            if (p.name === "巴赫" && g.options.skills) {
                for (const c of g.moves(p).filter(c => g.canActivate(c))) add([c], s7Label(c) + " ＋ 黒龍の封印", "序盤の♠6・8でも、次の自分の手番まで相手のスペード配置を止められます。通常配置で温存も可能。", "skill")
            }
            for (const c of g.moves(p).slice().sort((x, y) => score(y) - score(x))) add([c], s7Label(c), c.joker ? "ジョーカーの置き場所も選びましょう。" : "自分の連続札や端の札をつなぐ候補です。");
            if (!a.length) add([], "パス", "通常配置がありません。残りパス回数に注意。", "pass");
        } else if (game === "bridge") {
            if (g.phase === "draw") {
                add([], "山札を引く", "通常の手番開始。山札の中身は予測しません。", "draw");
                return a
            }
            if (g.phase !== "play") return a;
            const picked = h.filter(c => selected.includes(String(c.id)));
            if (picked.length && g.meldFor(picked)) add(picked, "組を公開：" + labels(picked, brLabel), "選択中の札で組を作れます。", "meld");
            const m = h.length <= 14 ? brBestMeld(h, c => g.meldFor(c)) : null;
            if (m) add(m.cards, "組を公開：" + labels(m.cards, brLabel), "公開して手札をまとめて減らせます。", "meld");
            for (const c of h)
                for (const q of g.players)
                    for (let j = 0; j < q.melds.length; j++)
                        if (g.canAttach(c, q.i, j)) add([c], brLabel(c) + " を " + q.name + " の公開組に付ける", "公開情報だけで合法な付け札を確認しました。", "attach");
            const weight = c => c.j ? 99 : h.filter(x => x !== c && (x.j || x.n === c.n || x.s === c.s && Math.abs(x.n - c.n) <= 2)).length;
            for (const c of h.filter(c => g.canDrop(c)).sort((x, y) => weight(x) - weight(y))) add([c], brLabel(c) + " を捨てる", "組につながりにくい札から処理します。", "discard");
        } else if (game === "snack") {
            if (g.phase !== "choose" || p.choice) return a;
            const score = c => g.previewDistance(p, c) * 2 - (c.s === g.target.s ? 1.5 : 0) + (!g.eligible(p, c) ? 40 : 0);
            for (const c of g.candidates(p).slice().sort((x, y) => score(x) - score(y))) add([c], (SN_RANK[c.n] || c.n) + c.s, "判定距離 " + g.previewDistance(p, c) + (g.eligible(p, c) ? "。同数字の取り合いは予測できません。" : "。固有能力の勝利条件を満たさない札です。"));
        } else if (game === "sweets") {
            if (g.phase !== "play") return a;
            const card = id => h.find(c => String(c.id) === String(id)),
                score = ids => ids.length === h.length ? 1000 : ids.length * 5 + (card(ids.at(-1))?.color ? h.filter(x => x.color === card(ids.at(-1)).color).length * .4 : 0);
            const candidates = g.candidates().slice();
            if (selected.length) {
                const ids = selected.map(id => card(id)?.id);
                if (ids.every(x => x !== undefined) && g.legal(ids)) candidates.push(ids)
            }
            for (const ids of candidates.sort((x, y) => score(y) - score(x))) {
                const cs = ids.map(card),
                    last = cs.at(-1),
                    left = h.length - ids.length,
                    colors = last?.color ? "" : "。味は残り手札の多いものを選択",
                    target = g.rules.exchange && last?.kind === "number" && last.num === 7 && left > 0 ? "。交換相手の指定が必要" : "",
                    declare = left === 1 ? "。「あと1枚！」を宣言" : "";
                add(ids, labels(cs, ctLabel), "手札を" + ids.length + "枚減らせます" + colors + target + declare + "。")
            }
            if (g.drawn !== null) add([], "パス", "引いた札を出さずに手番を終えます。", "pass");
            else add([], g.debt ? "追加ドロー " + g.debt + "枚" : "山札を引く", "引く札の内容は予測しません。", "draw");
        } else if (game === "poker") {
            if (!p.active || p.folded || h.length !== 5) return a;
            if (["draw", "extraDraw"].includes(g.phase)) {
                const sk = SKILLS[p.name],
                    limit = g.skillsEnabled ? (sk.drawLimit || GAME_CONFIG.drawLimit) : GAME_CONFIG.drawLimit,
                    ev = evaluate(h),
                    ids = (g.roleReverse && ev.score[0] === 1 ? [] : g.rankReverse && ev.score[0] === 0 ? h.map((c, i) => ({
                        c,
                        i
                    })).filter(x => !isJoker(x.c)).sort((a, b) => b.c.r - a.c.r).slice(0, limit).map(x => x.i) : g.skillsEnabled && sk.cpuDiscard ? sk.cpuDiscard(p) : cpuDiscard(h, limit)).slice(0, limit),
                    label = i => ((RANKS[h[i].r] || h[i].r) + h[i].s);
                add(ids, ids.length ? "交換：" + ids.map(label).join("・") : "交換なし", g.roleReverse ? "役順反転中。ワンペアが最強です。交換後の札は予測しません。" : g.rankReverse ? "数字反転中。完成役と低い数字を意識します。交換後の札は予測しません。" : "現在の完成役や役候補を残します。交換後の札は予測しません。", "exchange");
                if (selected.length && selected.length <= limit && selected.every(i => h[+i])) add(selected, "選択中：" + selected.map(i => label(+i)).join("・"), "交換できる枚数です。おすすめと比較して判断しましょう。", "selection");
                if (ids.length) add([], "交換せず公開", "現在の役を維持します。", "hold");
            } else if (g.phase === "bet") add([], "控えめな参加料", "配牌だけでは交換後の役は確定しません。", "bet");
            else if (g.phase === "raise") {
                const cmp = (a, b) => compare(pokerRuleScore(a, g.rankReverse, g.roleReverse), pokerRuleScore(b, g.rankReverse, g.roleReverse));
                const e = g.skillsEnabled && SKILLS[p.name].evaluateHand ? evaluateHetao(h, cmp) : evaluate(h, null, cmp);
                add([], e && pokerRuleScore(e, g.rankReverse, g.roleReverse)[0] >= 2 ? "レイズを検討" : "レイズなしを検討", "現在の役の強さを基準にします。", "raise")
            } else if (g.phase === "extraOffer") add([], "再交換を検討", "完成役と残りの交換機会を確認しましょう。", "extra");
        } else if (game === "blackjack") {
            const v = g.publicAdvice();
            for (const x of v) add([], x.label, x.reason, x.kind)
        }
        return unique(a, game)
    }
    // 選択済みの札を含む候補だけを優先。彩菓は出す順番も判定する。
    function relevant(game, a, selected) {
        if (!selected.length || game === "poker" || a.every(x => !x.ids.length)) return a;
        const cs = a.filter(x => x.ids.length && (game === "sweets" ? selected.every((id, i) => x.ids[i] === id) : selected.every(id => x.ids.includes(id))));
        return cs.length ? cs : null
    }

    function paint(game, g, can, selection) {
        const hand = document.getElementById(configs[game][1]);
        if (!hand) return;
        let panel = document.getElementById("ps-panel");
        if (!panel) {
            panel = document.createElement("div");
            panel.id = "ps-panel";
            panel.className = "ps-panel";
            panel.setAttribute("aria-live", "polite");
            hand.after(panel)
        }
        hand.querySelectorAll(".ps-legal,.ps-best").forEach(b => b.classList.remove("ps-legal", "ps-best"));
        panel.hidden = true;
        panel.replaceChildren();
        const lv = levels.get(g) ?? (globalThis.TutorialMode?.active ? preference : 0);
        if (!g || !can || !lv) return;
        const selected = (selection || []).map(x => String(x?.id ?? x)),
            all = advice(game, g, selected);
        if (!all.length) return;
        const filtered = relevant(game, all, selected),
            a = filtered || [],
            buttons = [...hand.querySelectorAll("button[data-card],button[data-id]")],
            id = b => String(b.dataset.card ?? b.dataset.id);
        panel.hidden = false;
        const line = (tag, t) => {
            const e = document.createElement(tag);
            e.textContent = t;
            panel.append(e)
        };
        line("strong", "Lv." + lv + " プレイサポート");
        if (!filtered) {
            line("p", "選択中の組み合わせは通常の出札候補にありません。選択を解除するか、能力の条件を確認してください。");
            return
        }
        const legal = new Set(a.flatMap(x => x.ids));
        if (game === "poker" && ["draw", "extraDraw"].includes(g.phase))
            for (const b of buttons)
                if (selected.length < drawLimitFor(g.players[0]) || selected.includes(id(b))) legal.add(id(b));
        for (const b of buttons)
            if (legal.has(id(b))) b.classList.add("ps-legal");
        if (lv === 1) {
            line("p", game === "blackjack" ? all.map(x => x.label).join(" ／ ") + " が選択できます。" : legal.size ? "緑枠：現在の選択と組み合わせられる操作候補（すべての能力・組み合わせを網羅するものではありません）。" : a[0]?.label || "画面の案内を確認してください。");
            return
        }
        if (a[0]) {
            for (const b of buttons)
                if (a[0].ids.includes(id(b))) b.classList.add("ps-best");
            for (const [i, x] of a.slice(0, lv === 3 ? 3 : 1).entries()) line("p", (i === 0 ? "おすすめ：" : "別候補：") + x.label + " — " + x.reason)
        }
    }

    function schedule(game, get, can, selection = () => []) {
        const exists = pending.has(game);
        pending.set(game, {
            get,
            can,
            selection
        });
        if (exists) return;
        queueMicrotask(() => {
            const entry = pending.get(game);
            pending.delete(game);
            try {
                const g = entry.get();
                paint(game, g, g && entry.can(), g && entry.can() ? entry.selection() : [])
            } catch (e) {
                const p = document.getElementById("ps-panel");
                if (p) p.hidden = true;
                console.warn("PlaySupport", e)
            }
        })
    }
    globalThis.PlaySupport = {
        begin,
        schedule,
        advice,
        relevant,
        level: g => levels.get(g) ?? 0
    };
})();