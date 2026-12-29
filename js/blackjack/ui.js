"use strict";
const $bj = id => document.getElementById(id);
let bjGame = null,
    bjChosen = rosterOne(NAMES[0]),
    bjPreview = bjChosen,
    bjSeats = [],
    bjWatch = false,
    bjPaused = false,
    bjTimer = null,
    bjCutTimer = null,
    bjQueue = [],
    bjCutTotal = 0,
    bjCutActive = false;
const bjRoleName = (g, p) => g.role(p) === "dealer" ? "ディーラー" : "プレイヤー";
const bjSigned = n => (n > 0 ? "+" : "") + n;
const BJ_SKILL_TYPE = {
    lookHit: "先読み・HIT",
    orderHit: "山札操作・HIT",
    colorHit: "色の先読み",
    dealerLook: "先読み・判断",
    invertCard: "計算値変化",
    sevenHit: "7・比較点",
    truthGuard: "通常21対策",
    singleBoost: "単独ハンド補正",
    tieWin: "同点判定",
    lossGuard: "損失軽減",
    bustGuard: "BUST・損失軽減",
    wideGuard: "2点差以上・軽減",
    smallGuard: "17点・損失軽減",
    forceDealerLate: "ディーラー・条件付き強制HIT",
    shield: "妨害防御・敗北救済",
    anchor: "全体妨害防御",
    bjGuard: "初手BJ・損失半減",
    bjParry: "初手BJ・引き分け",
    judge: "2点差・敗北救済",
    refresh2: "初手2枚引き直し",
    safeDraw: "2枚から厳選",
    press: "妨害・相手HIT",
    forceDealer: "ディーラー・強制HIT",
    upswap: "ディーラー・公開札交換",
    chaos: "大博打・全札シャッフル",
    pact: "代償・A/絵札引き寄せ",
    swap: "札選択・引き直し",
    steal: "妨害・札交換",
    veil: "妨害・伏せ札交換",
    scramble: "妨害・シャッフル",
    reset: "妨害・全札再配牌",
    risk: "ハイリスク",
    retry: "引き直し・救済",
    rescue: "バースト回避",
    push: "敗北救済",
    peek: "情報",
    boost: "比較点補正",
    boost2: "比較点補正",
    stand16: "特別ステイ",
    hit17: "追加ヒット"
};
const BJ_SKILL_COLOR = {
    lookHit: "info",
    orderHit: "exchange",
    colorHit: "info",
    dealerLook: "info",
    invertCard: "boost",
    sevenHit: "boost",
    truthGuard: "rescue",
    singleBoost: "boost",
    tieWin: "control",
    lossGuard: "rescue",
    bustGuard: "rescue",
    wideGuard: "rescue",
    smallGuard: "rescue",
    forceDealerLate: "attack",
    shield: "rescue",
    anchor: "rescue",
    bjGuard: "rescue",
    bjParry: "rescue",
    judge: "rescue",
    refresh2: "exchange",
    safeDraw: "exchange",
    press: "attack",
    forceDealer: "attack",
    upswap: "attack",
    chaos: "chaos",
    pact: "risk",
    swap: "exchange",
    steal: "attack",
    veil: "attack",
    scramble: "attack",
    reset: "attack",
    risk: "risk",
    retry: "rescue",
    rescue: "rescue",
    push: "rescue",
    peek: "info",
    boost: "boost",
    boost2: "boost",
    stand16: "control",
    hit17: "control"
};
const bjPolicyTag = p => p === "first" ? "先頭札" : p === "last" ? "末尾札" : "任意札";

function bjSkillTags(sk) {
    const auto = ["lossGuard", "bustGuard", "wideGuard", "smallGuard", "retry", "rescue", "push", "shield", "anchor", "bjGuard", "bjParry", "judge", "sevenHit", "truthGuard", "singleBoost", "tieWin"].includes(sk.effect),
        pick = ["swap", "steal", "veil", "upswap", "invertCard"].includes(sk.effect);
    const tag = (cls, label) => '<span class="bj-skill-tag bj-tag-' + cls + '">' + label + '</span>';
    const position = pick ? tag("position", sk.effect === "steal" ? "自分:" + bjPolicyTag(sk.ownPolicy) + " / 相手:" + bjPolicyTag(sk.targetPolicy) : bjPolicyTag(sk.ownPolicy)) : "";
    const type = sk.effect === "swap" && sk.ownPolicy !== "any" ? "引き直し" : BJ_SKILL_TYPE[sk.effect] || "特殊";
    return '<span class="bj-skill-tags">' + tag(auto ? "auto" : "active", auto ? "自動発動" : "任意発動") + tag(BJ_SKILL_COLOR[sk.effect] || "position", type) + position + tag("limit", sk.matchLimit ? "試合" + sk.matchLimit + "回・局1回" : "各局1回") + '</span>'
}

function bjSkillText(n) {
    const x = BJ_SKILLS[n];
    return '<p class="bj-role-desc"><b>プレイヤー · ' + x.player.name + '</b>' + bjSkillTags(x.player) + x.player.desc + '</p><p class="bj-role-desc"><b>ディーラー · ' + x.dealer.name + '</b>' + bjSkillTags(x.dealer) + x.dealer.desc + '</p>'
}

function bjSetup() {
    setGamePortraitPlayers();
    bjChosen = rosterOne(bjChosen);
    bjPreview = rosterOne(bjPreview);
    bjSeats = rosterSeats(bjSeats).slice(0, 5);
    const q = $bj("bjSearch").value.trim().toLowerCase();
    $bj("bjHuman").classList.toggle("mode-active", !bjWatch);
    $bj("bjWatch").classList.toggle("mode-active", bjWatch);
    $bj("bjRandomLabel").hidden = bjWatch;
    $bj("bjRandomPlayer").disabled = bjWatch;
    $bj("bjSelection").textContent = bjWatch ? "観戦する神獣 " + bjSeats.length + "/5組（空席は解放済みから抽選）" : "使用する神獣を1組選んでください。";
    $bj("bjStart").textContent = bjWatch ? "CPU対戦を観戦する ♥" : "ブラックジャックで遊ぶ ♥";
    if (typeof takeSelectionPreview === "function") takeSelectionPreview("bjRoster", "bjSelected");
    $bj("bjRoster").innerHTML = rosterCharacters().filter(c => c.name.toLowerCase().includes(q) || c.icon.toLowerCase().includes(q)).map(c => {
        if (!rosterAllowed(c.name)) return rosterLockedButton(c.name);
        const seat = bjSeats.indexOf(c.name),
            on = bjWatch ? seat >= 0 : bjChosen === c.name;
        return '<button type="button" class="character-option' + (on ? ' selected' : '') + '" data-name="' + c.name + '" aria-pressed="' + on + '" style="--accent:' + c.color + '">' + (bjWatch && on ? '<span class="seat-number">' + (seat + 1) + '</span>' : '') + '<img src="' + gamePortraitPath(c.name) + '" alt="" draggable="false"><span>' + c.name + '</span></button>'
    }).join("");
    $bj("bjRoster").classList.toggle("random-player-active", !bjWatch && $bj("bjRandomPlayer").checked);
    $bj("bjSelected").innerHTML = '<strong>' + bjPreview + ' · 役割別能力</strong>' + ($bj("bjSkills").checked ? bjSkillText(bjPreview) : '<p>固有スキル無効</p>');
    if (typeof placeSelectionPreview === "function") placeSelectionPreview("bjRoster", "bjSelected", bjPreview, "blackjack");
}

function bjStart(fixed = null) {
    const names = rosterMatchSeats(Array.isArray(fixed) ? fixed : bjWatch ? bjSeats : [randomPlayerChoice("bjRandomPlayer", bjChosen)], 5);
    if (names.length !== 5) {
        alert("5体以上の神獣が必要です。");
        return
    }
    bjCancel();
    bjPaused = false;
    bjGame = new BlackjackGame(names, {
        rounds: +$bj("bjRounds").value,
        firstDealer: +$bj("bjRole").value,
        skills: $bj("bjSkills").checked,
        surrender: $bj("bjSurrender").checked,
        insurance: $bj("bjInsurance").checked,
        double: $bj("bjDouble").checked,
        split: $bj("bjSplit").checked
    });
    globalThis.DeerProgress?.begin(bjGame, "blackjack", !bjWatch);
    $bj("bjSetup").classList.add("hidden");
    $bj("bjGame").classList.remove("hidden");
    bjUpdate();
    window.scrollTo({
        top: 0,
        behavior: "instant"
    })
}

function bjCancel() {
    gameClearTimeout(bjTimer);
    gameClearTimeout(bjCutTimer);
    bjTimer = bjCutTimer = null;
    bjQueue = [];
    bjCutActive = false;
    closeGameCutin($bj("bjCutin"));
    hideRuleFlash($bj, "bj")
}

function bjExit() {
    bjCancel();
    bjGame = null;
    bjPaused = false;
    $bj("bjGame").classList.add("hidden");
    $bj("bjSetup").classList.remove("hidden");
    setGamePortraitPlayers();
    bjSetup()
}

function bjCard(c, hide = false) {
    if (hide) return '<span class="bj-card bj-back" aria-label="伏せ札">✦</span>';
    const f = {
        11: "j",
        12: "q",
        13: "k"
    }[c.r],
        art = f ? '<img src="' + cardArtPath(f) + '" alt="" data-card-face="' + f + '">' : '<span>' + (BJ_RANK[c.r] || c.r) + '</span><span>' + c.s + '</span>';
    return '<span class="bj-card' + ("♥♦".includes(c.s) ? " red" : "") + '" data-bj-card-id="' + c.id + '" aria-label="' + bjLabel(c) + '"><small class="bj-corner">' + (BJ_RANK[c.r] || c.r) + c.s + '</small>' + art + '</span>'
}
// 伏せ札の公開前には役・点数・色から非公開情報が漏れないようにする。
function bjHandState(g, p, h) {
    if (!p.active || !h.hand.length || p.i === g.dealerIndex && !g.revealed) return "";
    if (h.status === "surrender") return "surrender";
    if (h.status === "failed") return "failed";
    if (h.status === "bust" || g.value(h) > 21) return "bust";
    if (bjNatural(h)) return "natural";
    if (g.value(h) === 21) return "twentyone";
    return ""
}

function bjHandBadge(status) {
    const badge = {
        bust: ["×", "BUST", "バースト"],
        natural: ["✦", "BLACK JACK", "ブラックジャック"],
        twentyone: ["✓", "21", "通常の21"],
        surrender: ["–", "SURRENDER", "サレンダー"],
        failed: ["×", "契約失敗", "契約失敗"]
    }[status];
    return badge ? '<div class="bj-state-banner bj-state-' + status + '" aria-label="' + badge[2] + '"><span aria-hidden="true">' + badge[0] + '</span> <strong>' + badge[1] + '</strong></div>' : ""
}

function bjTotal(g, p, h = p.hands[p.handIndex]) {
    if (!h.hand.length) return "―";
    if (p.i === g.dealerIndex && !g.revealed) return "公開 " + bjValue([h.hand[0]]).total + " ＋ ？";
    return String(g.value(h)) + "点"
}

function bjHands(g, p) {
    return p.hands.map((h, i) => {
        const active = g.phase === "player" && g.turn === p.i && p.handIndex === i,
            split = p.hands.length > 1,
            state = bjHandState(g, p, h),
            done = h.outcome || (!state && h.status === "stand" ? "STAY" : "");
        return '<div class="bj-hand-group' + (active ? ' bj-active-hand' : '') + (state ? ' bj-hand-' + state : '') + '">' + (split ? '<div class="bj-hand-label">ハンド ' + (i + 1) + (active ? ' · 操作中' : '') + '</div>' : '') + bjHandBadge(state) + '<div class="bj-cards">' + (h.hand.length ? h.hand.map((c, j) => bjCard(c, p.i === g.dealerIndex && !g.revealed && j > 0)).join("") : '<span class="small">' + (p.active ? '配牌前' : '今局は休み') + '</span>') + '</div><div class="bj-seat-foot">' + (p.active ? bjTotal(g, p, h) + (h.bet ? ' · 賭け ' + h.bet + '点' : '') + (h.multiplier > 1 ? ' <span class="bj-risk-tag">' + (h.pactWinOnly ? "勝利×" : "収支×") + h.multiplier + '</span>' : '') + (h.bonus ? ' <span class="bj-score-tag">比較点+' + h.bonus + '</span>' : '') + (h.riskRun && active ? ' · 17点まで強制HIT' : '') + (h.interference ? ' <span class="bj-change-tag' + (h.interference === 'BUSTから復活' ? ' bj-revive-tag' : h.interference === 'BJ消滅' ? ' bj-broken-tag' : h.interference === '妨害防御' ? ' bj-revive-tag' : '') + '">' + h.interference + '</span>' : '') + (done ? ' · ' + done : '') : 'おやつ不足による休み') + (g.phase === "result" && p.i !== g.dealerIndex ? ' · ' + bjSigned(h.delta) + '点' : '') + '</div></div>'
    }).join("")
}

function bjSeat(g, p) {
    const active = g.turn === p.i && g.phase !== "result",
        tag = p.i === g.dealerIndex ? "ディーラー" : p.i === 0 && !bjWatch ? "あなた" : "プレイヤー";
    const states = p.hands.map(h => bjHandState(g, p, h)),
        seat = states.every(s => s === "bust") ? " bj-seat-bust" : states.includes("natural") ? " bj-seat-natural" : "";
    return '<div class="bj-seat' + (p.i === g.dealerIndex ? ' bj-dealer' : '') + (active ? ' bj-current' : '') + seat + '"><div class="bj-seat-header">' + gameAvatar(p.name) + '<strong>' + p.name + '</strong><span class="bj-tag">' + tag + '</span>' + (active ? '<span class="bj-tag">手番</span>' : '') + (p.i === g.dealerIndex && g.forcedDealerHit ? '<span class="bj-forced-tag">強制HIT予約 ' + g.forcedDealerMin + '点〜</span>' : '') + '<span>' + p.points + '点</span></div><div class="bj-hand-groups">' + bjHands(g, p) + '</div>' + (p.insurance ? '<div class="bj-seat-foot">保険 ' + p.insurance + '点' + (g.phase === "result" ? ' · ' + bjSigned(p.insuranceDelta) + '点' : g.insuranceClosed ? " · 不成立" : "") + '</div>' : '') + '</div>'
}

function bjCanAct() {
    return !!bjGame && !bjWatch && !bjPaused && !bjCutActive && !gamePaused() && bjGame.turn === 0 && bjGame.phase !== "result"
}

function bjRender() {
    const g = bjGame;
    if (!g) return;
    setGamePortraitPlayers(g.players, g.round);
    $bj("bjRoundText").textContent = "第 " + g.round + " / " + g.options.rounds + " 局 · " + (bjWatch ? "CPU観戦" : "自分で遊ぶ") + " · " + (g.options.skills ? "神獣バトル" : "クラシック");
    $bj("bjProgress").style.width = (g.round / g.options.rounds * 100) + "%";
    $bj("bjPause").textContent = bjPaused ? "再開" : "一時停止";
    $bj("bjPhase").textContent = g.phase === "result" ? (g.finished ? "試合終了" : "局終了 · 精算") : (g.player.name + " の手番 · " + bjRoleName(g, g.player) + " / " + ({
        bet: "賭け点選択",
        insurance: "保険の選択",
        player: "ヒット・ステイ",
        dealer: "公開・ディーラーの判断"
    }[g.phase]) + (g.player.hands.length > 1 ? " · ハンド" + (g.player.handIndex + 1) : ""));
    $bj("bjDealer").innerHTML = bjSeat(g, g.dealer);
    $bj("bjPlayers").innerHTML = g.players.filter(p => p !== g.dealer).map(p => bjSeat(g, p)).join("");
    const p = bjWatch ? g.player : g.players[0];
    $bj("bjHeader").innerHTML = gameAvatar(p.name) + '<strong>' + p.name + " · " + bjRoleName(g, p) + '</strong><span>' + (!bjWatch && p.i !== g.dealerIndex && p.active && g.phase !== "result" ? "予約 " + g.committed(p) + "点 / 残り " + Math.max(0, p.points - g.committed(p)) + "点" : "合計 " + bjTotal(g, p)) + '</span>';
    $bj("bjHand").innerHTML = '<div class="bj-hand-groups">' + bjHands(g, p) + '</div>';
    $bj("bjPrivate").textContent = !bjWatch && p.i === 0 && p.peek && ["player", "dealer"].includes(g.phase) && g.turn === 0 ? "能力で確認した次の札：" + bjLabel(p.peek) + (p.peek.second ? "・" + bjLabel(p.peek.second) : "") : "";
    $bj("bjScores").innerHTML = gameRanking(g.players, q => bjRoleName(g, q));
    $bj("bjCurrentSkills").innerHTML = g.options.skills ? g.players.map(q => {
        const sk = g.skill(q);
        return '<div class="skill-row">' + gameAvatar(q.name) + '<div><b>' + q.name + ' · ' + bjRoleName(g, q) + '</b><span class="skill-desc">' + sk.name + ' · 残り' + q.uses + '回' + (sk.matchLimit ? '（試合残り' + Math.max(0, sk.matchLimit - (q.matchSkillUses?.[g.role(q)] || 0)) + '）' : q.name === "黄五" && g.role(q) === "player" ? " · 修練 " + q.training + "/2" : q.name === "流星" && g.role(q) === "dealer" ? " · 星 " + q.stars + "/2" : "") + bjSkillTags(sk) + sk.desc + '</span></div></div>'
    }).join("") : '<p>固有スキルなし</p>';
    $bj("bjLog").innerHTML = g.log.slice(-20).reverse().map(s => '<li>' + s + '</li>').join("");
    const result = $bj("bjResult");
    result.classList.toggle("hidden", g.phase !== "result");
    if (g.phase === "result") {
        const winners = g.players.filter(q => q.points === Math.max(...g.players.map(x => x.points))).map(q => q.name),
            leaders = g.players.filter(q => q.active && q.delta === Math.max(...g.players.filter(x => x.active).map(x => x.delta))).map(q => q.name);
        const title = g.finished ? "総合優勝！" : g.players.some(q => q.delta > 0) ? "第" + g.round + "局 最多獲得！" : "第" + g.round + "局 引き分け";
        result.innerHTML = (typeof victoryPortraits === "function" ? victoryPortraits(g.finished ? winners : leaders, title) : '<h2>' + (g.finished ? "優勝：" + winners.join("・") : title) + '</h2>') + '<div class="bj-result-summary">ディーラー ' + g.dealer.name + ' · ' + g.last.dealerTotal + '点</div>' + g.players.filter(q => q.active).map(q => '<div class="bj-result-row"><div>' + gameAvatar(q.name) + ' <b>' + q.name + '</b><small>' + q.outcome + '</small></div><b class="' + (q.delta > 0 ? 'bj-positive' : q.delta < 0 ? 'bj-negative' : '') + '">' + bjSigned(q.delta) + '点</b></div>' + (q !== g.dealer ? q.hands.map((h, i) => '<div class="bj-result-detail">' + (q.hands.length > 1 ? "ハンド" + (i + 1) + " · " : "") + g.value(h) + '点 · ' + h.outcome + ' · ' + bjSigned(h.delta) + '点</div>').join("") + (q.insurance ? '<div class="bj-result-detail">保険 ' + bjSigned(q.insuranceDelta) + '点</div>' : '') : "")).join("") + (typeof compactRoundRanking === "function" ? compactRoundRanking(g.players) : "");
    } else result.innerHTML = "";
    const ctl = $bj("bjControls");
    ctl.innerHTML = "";
    const button = (label, fn, style = "secondary", disabled = false) => {
        const b = document.createElement("button");
        b.className = style;
        b.textContent = label;
        b.disabled = disabled;
        b.onclick = () => {
            if (b.disabled || bjCutActive || globalThis.BJTutorial?.active && !BJTutorial.permit(label)) return;
            if (fn()) {
                globalThis.BJTutorial?.accepted();
                bjUpdate()
            }
        };
        ctl.append(b);
        return b
    };
    if (g.phase === "result") {
        button(g.finished ? "タイトルへ" : "次の局へ", () => {
            if (g.finished) {
                bjExit();
                return false
            }
            return g.nextRound()
        }, "primary", bjCutActive);
        if (g.finished) button("同じメンバーで再戦", () => {
            bjStart(g.players.map(q => q.name));
            return false
        }, "secondary", bjCutActive);
    } else if (bjCanAct()) {
        if (g.phase === "bet")
            for (const n of [2, 4, 6]) button(n + "点を賭ける", () => g.bet(n), "primary", !g.betOptions().includes(n));
        else if (g.phase === "insurance") {
            button("保険なし", () => g.insure(0), "primary");
            for (const n of g.insuranceOptions().filter(n => n > 0)) button("保険 " + n + "点", () => g.insure(n));
        } else {
            button(g.phase === "dealer" && g.mustDealerHit() ? "強制HIT　追加1枚" : "HIT　ヒット", () => g.hit(), "primary", !g.canHit());
            button("STAY　ステイ", () => g.stand(), "secondary", !g.canStand());
            if (g.phase === "player") {
                if (g.options.double) {
                    const ns = g.doubleOptions();
                    if (ns.length) {
                        const label = document.createElement("label"),
                            select = document.createElement("select");
                        label.className = "bj-double-choice";
                        label.textContent = "追加点 ";
                        select.setAttribute?.("aria-label", "ダブルダウンの追加額");
                        select.innerHTML = ns.map(n => '<option value="' + n + '"' + (n === ns.at(-1) ? " selected" : "") + '>' + n + '点</option>').join("");
                        label.append(select);
                        ctl.append(label);
                        button("DOUBLE DOWN", () => g.double(+select.value || ns.at(-1)))
                    } else button("DOUBLE DOWN", () => false, "secondary", true)
                }
                if (g.options.split) button("SPLIT　スプリット", () => g.split(), "secondary", !g.canSplit());
                if (g.options.surrender) button("SURRENDER", () => g.surrender(), "secondary", !g.canSurrender())
            }
            if (g.options.skills && p.uses) {
                const sk = g.skill(p),
                    available = g.canSkill(),
                    own = available ? g.skillOwnCards() : [],
                    chooseTarget = available && !(globalThis.BJTutorial?.active && p.name === "七十七" && sk.effect === "safeDraw") && (g.specialTargets()?.length > 0 || g.skillTargetOptions().length > 0);
                const makeSelect = (labelText, placeholder, cls, options) => {
                    const label = document.createElement("label"),
                        select = document.createElement("select");
                    label.className = cls;
                    label.textContent = labelText;
                    select.setAttribute?.("aria-label", labelText);
                    select.innerHTML = '<option value="">' + placeholder + '</option>' + options.map(t => '<option value="' + t.id + '">' + t.label + '</option>').join("");
                    label.append(select);
                    ctl.append(label);
                    return select
                };
                const fixedOwn = own.length === 1 && sk.ownPolicy !== "any";
                const ownSelect = own.length ? makeSelect(fixedOwn ? "固定交換札（" + bjPolicyTag(sk.ownPolicy) + "）" : "自分の交換札", "交換する札を選択", "bj-own-choice", own) : null;
                if (ownSelect && fixedOwn) {
                    ownSelect.value = own[0].id;
                    ownSelect.disabled = true;
                    ownSelect.className = "bj-fixed-card"
                }
                let targets = chooseTarget && !ownSelect ? g.skillTargetOptions() : [];
                const targetSelect = chooseTarget ? makeSelect(sk.effect === "steal" ? "相手の交換札" : "能力の対象", "相手の札・ハンドを選択", "bj-target-choice", targets) : null;
                if (targetSelect && ownSelect) targetSelect.disabled = true;
                const use = button("✦ " + sk.name, () => g.activate(targetSelect?.value || null, ownSelect?.value || null), "ghost skill-action", !available || !!ownSelect || !!targetSelect);
                // スマホでは卓上の公開札を直接タップしても選択できる。実行は確認ボタンのみ。
                const markCards = () => {
                    if (!ownSelect) return;
                    for (const zone of ["bjHand", "bjDealer", "bjPlayers"])
                        for (const card of $bj(zone)?.querySelectorAll?.("[data-bj-card-id]") || []) {
                            const id = card.dataset.bjCardId,
                                isOwn = own.some(c => c.id === id),
                                target = targetSelect && ownSelect.value ? targets.find(t => t.id.endsWith(":" + id)) : null;
                            const selectable = isOwn && !fixedOwn || !!target,
                                selected = isOwn && ownSelect.value === id || !!target && targetSelect.value === target.id;
                            card.classList.toggle("bj-exchange-selectable", selectable);
                            card.classList.toggle("bj-exchange-selected", selected);
                            if (selectable) {
                                card.setAttribute("role", "button");
                                card.setAttribute("tabindex", "0");
                                card.setAttribute("aria-pressed", String(selected));
                                card.onclick = () => {
                                    if (isOwn) {
                                        ownSelect.value = id;
                                        refresh()
                                    } else {
                                        targetSelect.value = target.id;
                                        targetSelect.onchange()
                                    }
                                };
                                card.onkeydown = ev => {
                                    if (ev.key === "Enter" || ev.key === " ") {
                                        ev.preventDefault();
                                        card.onclick()
                                    }
                                }
                            } else {
                                card.removeAttribute?.("role");
                                card.removeAttribute?.("tabindex");
                                card.removeAttribute?.("aria-pressed");
                                card.onclick = null;
                                card.onkeydown = null
                            }
                        }
                };
                const refresh = () => {
                    if (ownSelect && targetSelect) {
                        targets = ownSelect.value ? g.skillTargetOptions(ownSelect.value) : [];
                        targetSelect.innerHTML = '<option value="">相手の札を選択</option>' + targets.map(t => '<option value="' + t.id + '">' + t.label + '</option>').join("");
                        targetSelect.value = "";
                        targetSelect.disabled = !targets.length
                    }
                    use.disabled = !available || !!ownSelect && !own.some(c => c.id === ownSelect.value) || !!targetSelect && !targets.some(t => t.id === targetSelect.value);
                    markCards()
                };
                if (ownSelect) ownSelect.onchange = refresh;
                if (targetSelect) targetSelect.onchange = () => {
                    use.disabled = !available || !!ownSelect && !own.some(c => c.id === ownSelect.value) || !targets.some(t => t.id === targetSelect.value);
                    markCards()
                };
                if (fixedOwn) refresh();
                else markCards()
            }
        }
    } else ctl.textContent = bjPaused ? "一時停止中" : bjCutActive ? "演出中…" : g.player.name + " の操作を待っています。";
    if (globalThis.BJTutorial?.active) BJTutorial.render();
    else globalThis.PlaySupport?.schedule("blackjack", () => bjGame, bjCanAct)
}

function bjSchedule() {
    gameClearTimeout(bjTimer);
    bjTimer = null;
    const g = bjGame;
    if (globalThis.BJTutorial?.active || !g || bjPaused || bjCutActive || g.phase === "result" && (!bjWatch || g.finished) || g.phase !== "result" && !bjWatch && g.turn === 0) return;
    bjTimer = gameTimeout(() => {
        bjTimer = null;
        if (!bjGame) return;
        const ok = g.phase === "result" ? g.nextRound() : g.cpu();
        if (ok) bjUpdate();
        else {
            $bj("bjPhase").textContent = "進行できません。タイトルへ戻ってください。";
            bjPaused = true
        }
    }, (g.phase === "result" ? 2200 : 750) / +$bj("bjSpeed").value)
}

function bjNextCut() {
    gameClearTimeout(bjCutTimer);
    bjCutTimer = null;
    hideRuleFlash($bj, "bj");
    if (!bjQueue.length) {
        bjCutActive = false;
        closeGameCutin($bj("bjCutin"));
        bjRender();
        bjSchedule();
        return
    }
    const e = bjQueue.shift();
    if (isRuleEvent(e)) {
        closeGameCutin($bj("bjCutin"));
        bjRender();
        const ms = showRuleFlash($bj, "bj", e, bjGame.players[e.actor]);
        bjCutTimer = gameTimeout(bjNextCut, Math.max(450, ms / +$bj("bjSpeed").value));
        return
    }
    gameCutin($bj("bjCutin"), {
        portrait: $bj("bjCutImg"),
        character: $bj("bjCutCharacter"),
        title: $bj("bjCutName"),
        messages: $bj("bjCutMessage"),
        label: $bj("bjCutLabel"),
        count: $bj("bjCutCount"),
        next: $bj("bjCutNext")
    }, e.name, e.skill, e.message, "固有スキル発動", bjCutTotal - bjQueue.length, bjCutTotal);
    globalThis.GameAudio?.se("skill");
    bjCutTimer = gameTimeout(bjNextCut, 1500 / +$bj("bjSpeed").value)
}

function bjResultEvent(g) {
    const p = bjWatch ? (g.finished ? g.players.reduce((a, b) => a.points >= b.points ? a : b) : g.players.filter(q => q.active).reduce((a, b) => a.delta >= b.delta ? a : b)) : g.players[0];
    if (g.finished && p.points === Math.max(...g.players.map(q => q.points))) return {
        kind: "rule-bj-champion",
        actor: p.i,
        message: "総合 " + p.points + "点！"
    };
    return {
        kind: bjWatch ? (p.delta > 0 ? "rule-bj-win" : "rule-bj-draw") : !p.active ? "rule-bj-result" : p.delta > 0 ? "rule-bj-win" : p.delta < 0 ? "rule-bj-loss" : "rule-bj-draw",
        actor: p.i,
        message: !p.active ? "今局は休み。" : (bjWatch ? "今局の最多獲得：" : "今局の収支：") + bjSigned(p.delta) + "点"
    }
}

function bjUpdate() {
    if (!bjGame) return;
    const es = bjGame.events.splice(0);
    for (const e of es) {
        const v = e.kind === "bj-round" ? bjResultEvent(bjGame) : e;
        if (isRuleEvent(v) ? $bj("bjEffects").checked : $bj("bjCutins").checked && v.skill) bjQueue.push(v);
        if (e.kind === "bj-round" && bjGame.finished && v.kind !== "rule-bj-champion" && $bj("bjEffects").checked) {
            const best = bjGame.players.filter(q => q.points === Math.max(...bjGame.players.map(p => p.points)));
            bjQueue.push({
                kind: "rule-bj-champion",
                actor: best[0].i,
                message: best.map(q => q.name).join("・") + " · " + best[0].points + "点！"
            })
        }
    }
    if (bjQueue.length && !bjCutActive) {
        bjCutTotal = bjQueue.length;
        bjCutActive = true;
        gameClearTimeout(bjTimer);
        bjRender();
        bjNextCut()
    } else {
        bjRender();
        bjSchedule()
    }
}
$bj("bjRoster").onclick = e => {
    const b = e.target.closest("[data-name]");
    if (b && !b.disabled && rosterAllowed(b.dataset.name)) {
        const n = b.dataset.name;
        bjPreview = n;
        if (bjWatch) {
            if (bjSeats.includes(n)) bjSeats = bjSeats.filter(x => x !== n);
            else if (bjSeats.length < 5) bjSeats.push(n)
        } else {
            bjChosen = n;
            $bj("bjRandomPlayer").checked = false
        }
        bjSetup()
    }
};
$bj("bjRandom").onclick = () => {
    if (bjWatch) {
        bjSeats = [];
        bjPreview = bjChosen
    } else {
        const a = rosterPool();
        bjChosen = a[Math.floor(Math.random() * a.length)];
        bjPreview = bjChosen;
        $bj("bjRandomPlayer").checked = false
    }
    $bj("bjSearch").value = "";
    bjSetup()
};
$bj("bjHuman").onclick = () => {
    bjWatch = false;
    bjPreview = bjChosen;
    bjSetup()
};
$bj("bjWatch").onclick = () => {
    bjWatch = true;
    bjSetup()
};
$bj("bjRandomPlayer").onchange = bjSetup;
$bj("bjSearch").oninput = bjSetup;
$bj("bjSkills").onchange = bjSetup;
$bj("bjStart").onclick = () => bjStart();
$bj("bjExit").onclick = () => {
    if (!bjGame || bjGame.finished || confirm("対戦を中断しますか？")) bjExit()
};
$bj("bjPause").onclick = () => {
    bjPaused = !bjPaused;
    bjRender();
    bjSchedule()
};
$bj("bjSpeed").onchange = bjSchedule;
$bj("bjRulesBtn").onclick = () => {
    gameSetPaused("bjRules", true);
    $bj("bjRules").showModal()
};
$bj("bjCloseRules").onclick = () => $bj("bjRules").close();
$bj("bjRules").addEventListener("close", () => {
    gameSetPaused("bjRules", false);
    bjRender()
});
$bj("bjCutNext").onclick = bjNextCut;
$bj("bjFlashSkip").onclick = bjNextCut;
$bj("bjSkipAll").onclick = () => {
    bjQueue = [];
    bjNextCut()
};
$bj("bjCutin").addEventListener("cancel", e => {
    e.preventDefault();
    bjQueue = [];
    bjNextCut()
});
$bj("bjCatalog").innerHTML = rosterCharacters().map(c => '<div class="bj-catalog-item">' + gameAvatar(c.name) + '<b>' + c.name + '</b>' + bjSkillText(c.name) + '</div>').join("");
bjSetup();
gameOnPause(() => {
    if (bjGame) bjRender()
});
if (location.hash === "#bjSkillList") $bj("bjSkillList").open = true;