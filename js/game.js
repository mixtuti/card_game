"use strict";
const $ = id => globalThis.POKER_BATCH ? globalThis.POKER_BATCH.node(id) : document.getElementById(id);
const PAW = '<span class="paw" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></span>';
const FACE = {
    11: "j",
    12: "q",
    13: "k",
    15: "joker"
};
let selectedCharacter = NAMES[0],
    spectatorSeats = [],
    spectatorPreview = NAMES[0];
let state = null;
// 画面演出用のキューは対戦データから独立して持つ。
let cutinQueue = [],
    cutinTimer = null,
    cutinTotal = 0,
    cutinIndex = 0,
    phaseTimer = null;
// 自動進行は現在の対戦とフェーズに紐付け、タイトル復帰・再戦時に無効化。
function clearPhaseTimer() {
    if (phaseTimer !== null) {
        gameClearTimeout(phaseTimer);
        phaseTimer = null
    }
}

function schedulePhase(expected, delay, next, minDelay = 100) {
    if (globalThis.TutorialMode?.active) return;
    clearPhaseTimer();
    const match = state;

    function run() {
        phaseTimer = null;
        if (state !== match || state.phase !== expected) return;
        if ((state.spectator && state.paused) || $("cutinDialog").open || $("confirmExit").open || $("rules").open) {
            phaseTimer = gameTimeout(run, 200);
            return
        }
        next()
    }
    phaseTimer = globalThis.POKER_BATCH ? {
        fn: run,
        id: null,
        cancelled: false
    } : gameTimeout(run, Math.max(minDelay, delay / (state.spectator ? state.speed : 1)))
}
// 荔枝の状態に応じて通常・黒化アイコンを切り替える。
function isBlackened(p) {
    return !!(state?.skillsEnabled && p?.name === "荔枝" && state.round < p.readyRound)
}

function iconPath(name) {
    const p = state?.players.find(q => q.name === name);
    return "assets/icons/" + CHARACTERS[name].icon + (isBlackened(p) ? "-dark" : "") + ".webp"
}

function blackStatus(p) {
    if (!isBlackened(p)) return "";
    return "黒化中 · 第" + p.readyRound + "局に回復"
}

function avatar(name, extra = "") {
    return '<span class="avatar portrait-avatar ' + extra + '" style="--accent:' + CHARACTERS[name].color + '"><img src="' + iconPath(name) + '" alt="" draggable="false"></span>'
}
// 観戦では最大4枠を選択し、空席は重複なしでランダム補充する。
function isSpectatorSetup() {
    return $("playMode").value === "spectate"
}

function toggleSpectatorSeat(name) {
    spectatorPreview = name;
    const i = spectatorSeats.indexOf(name);
    if (i >= 0) spectatorSeats.splice(i, 1);
    else if (spectatorSeats.length < 4) spectatorSeats.push(name)
}

function updateSelection() {
    setGamePortraitPlayers();
    selectedCharacter = rosterOne(selectedCharacter);
    spectatorPreview = rosterOne(spectatorPreview);
    spectatorSeats = rosterSeats(spectatorSeats);
    const mode = $("skillMode").value === "on",
        spectator = isSpectatorSetup();
    const randomLabel = $("pokerRandomPlayer")?.closest?.("label");
    if (randomLabel) randomLabel.hidden = spectator;
    for (const [id, active] of [
            ["pokerHumanMode", !spectator],
            ["pokerWatchMode", spectator]
        ]) {
        const b = $(id);
        if (b) {
            b.classList.toggle("mode-active", active);
            b.setAttribute?.("aria-pressed", String(active))
        }
    }
    $("selectionLabel").textContent = spectator ? "観戦する神獣 " + spectatorSeats.length + "/4組（空席は設定に従って抽選）" : "使用する神獣を1組選んでください。";
    const filter = $("pokerSearch")?.value?.trim().toLowerCase() || "";
    $("startBtn").innerHTML = spectator ? "CPU対戦を観戦する <span>♠</span>" : "ポーカーで遊ぶ <span>♠</span>";
    if (typeof takeSelectionPreview === "function") takeSelectionPreview("characterGrid", "selectionSkill");
    $("characterGrid").innerHTML = rosterCharacters().filter(c => c.name.toLowerCase().includes(filter) || c.icon.toLowerCase().includes(filter)).map(c => {
        if (!rosterAllowed(c.name)) return rosterLockedButton(c.name, "character");
        const seat = spectatorSeats.indexOf(c.name),
            selected = spectator ? seat >= 0 : c.name === selectedCharacter,
            disabled = spectator && seat < 0 && spectatorSeats.length >= 4;
        return '<button type="button" class="character-option' + (selected ? ' selected' : '') + '" data-character="' + c.name + '" aria-pressed="' + selected + '" ' + (disabled ? 'disabled' : '') + ' style="--accent:' + c.color + '">' + (spectator && selected ? '<span class="seat-number">' + (seat + 1) + '</span>' : '') + '<img src="' + iconPath(c.name) + '" alt=""><span>' + c.name + '</span></button>'
    }).join("");
    $("characterGrid").querySelectorAll("[data-character]").forEach(b => b.onclick = () => {
        if (!rosterAllowed(b.dataset.character)) return;
        if (spectator) toggleSpectatorSeat(b.dataset.character);
        else selectedCharacter = b.dataset.character;
        updateSelection();
        $("characterGrid").querySelector('[data-character="' + b.dataset.character + '"]')?.focus({
            preventScroll: true
        })
    });
    const preview = spectator ? spectatorPreview : selectedCharacter,
        skill = SKILLS[preview];
    $("selectionSkill").className = "selection-skill" + (mode ? "" : " off");
    $("selectionSkill").innerHTML = '<div><strong>' + preview + ' · ' + skill.name + (mode ? "" : "（無効）") + '</strong><small>' + skill.desc + '</small></div>' + bondPreview(preview, "poker");
    if (typeof placeSelectionPreview === "function") placeSelectionPreview("characterGrid", "selectionSkill", preview, 0);
    renderBondSetup($("pokerBondSetup"), spectator ? spectatorSeats : $("pokerRandomPlayer").checked ? [] : [selectedCharacter], 4, mode && $("pokerBonds").checked, $("pokerPartner").checked);
}
// 試合開始時に初期スコア、スキル残り回数、対戦相手を決定する。
function newGame(fixedNames = null) {
    clearPhaseTimer();
    clearCutins();
    const spectator = isSpectatorSetup(),
        chosen = randomPlayerChoice("pokerRandomPlayer", selectedCharacter),
        skillsEnabled = $("skillMode").value === "on",
        cutinEnabled = $("cutinEnabled").checked !== false,
        jokerEnabled = $("jokerEnabled").checked !== false,
        sortMode = $("sortMode").value || "rank";
    // 練習専用の固定配役。通常の選出・解放状態は変更しない。
    const assigned = globalThis.TutorialMode?.active && Array.isArray(fixedNames) && fixedNames.length === 4 && new Set(fixedNames).size === 4 && fixedNames.every(n => NAMES.includes(n)) ? fixedNames.slice() : rosterSeats(spectator ? (Array.isArray(fixedNames) ? fixedNames.slice(0, 4) : spectatorSeats.slice()) : [chosen]);
    if (!Array.isArray(fixedNames) && skillsEnabled && $("pokerBonds")?.checked && $("pokerPartner")?.checked) includeBondPartner(assigned, 4);
    const rest = rosterPool().filter(n => !assigned.includes(n));
    for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]]
    }
    const names = [...assigned, ...rest.slice(0, 4 - assigned.length)];
    state = {
        spectator,
        raiseEnabled: !!$("pokerRaiseEnabled")?.checked,
        multiplierEnabled: !!$("pokerMultiplierEnabled")?.checked,
        bonds: !!$("pokerBonds")?.checked,
        paused: false,
        speed: 1,
        skillsEnabled,
        cutinEnabled,
        jokerEnabled,
        sortMode,
        players: names.map((name, i) => ({
            name,
            i,
            points: GAME_CONFIG.initialPoints,
            hand: [],
            active: true,
            uses: SKILLS[name].charges || 0,
            drawCount: 0,
            didExtra: false,
            didPeek: false,
            readSeen: new Set(),
            readyRound: 1,
            initialRole: 0,
            stars: 0,
            lossStreak: 0,
            winStreak: 0,
            wasBehind: false,
            wasLast: false
        })),
        round: 1,
        phase: "bet",
        stake: 1,
        bettor: null,
        pot: 0,
        lastPot: 0,
        selected: new Set(),
        pile: [],
        peekCards: [],
        history: [],
        winners: [],
        winningRole: null,
        winningCategory: null,
        disqualified: [],
        skillEvents: [],
        shownSkillEvents: 0,
        skillDelta: 0,
        message: "今回のおやつの参加料を選ぼう。"
    };
    globalThis.DeerProgress?.begin(state, "poker", !spectator);
    globalThis.GameStats?.start(state, "poker", state.players, GAME_CONFIG.rounds, {
        skills: state.skillsEnabled,
        bonds: state.bonds,
        joker: state.jokerEnabled,
        raise: state.raiseEnabled,
        multiplier: state.multiplierEnabled,
        mode: state.spectator ? "cpu" : "human"
    });
    setupBonds(state.players, state.skillsEnabled && state.bonds, "poker");
    for (const p of state.players) bondBoost(p, "poker");
    $("spectatorSpeed").value = "1";
    $("titleScreen").classList.add("hidden");
    $("gameScreen").classList.remove("hidden");
    dealRound()
}

function activePlayers() {
    return state.players.filter(p => p.points > 0)
}

function maxStake() {
    return Math.min(GAME_CONFIG.maxStake, ...activePlayers().map(p => p.points))
}

function canExtra(p) {
    return state.skillsEnabled && !!SKILLS[p.name].canExtraDraw?.(p)
}

function canPeek(p) {
    return state.skillsEnabled && !!SKILLS[p.name].canPeek?.(p)
}

function handEvaluation(p) {
    const cmp = (a, b) => compare(pokerRuleScore(a, state.rankReverse, state.roleReverse), pokerRuleScore(b, state.rankReverse, state.roleReverse));
    return state.skillsEnabled && SKILLS[p.name].evaluateHand ? evaluateHetao(p.hand, cmp) : evaluate(p.hand, null, cmp)
}

function canWin(p) {
    return !!handEvaluation(p)
}
// 役カテゴリは常に通常ルールの強さ順。同じ役の中だけ核桃の優先補正を先に比較。
// ロイヤルは普通のストレートフラッシュより上位のまま。
function competitionScore(p, e) {
    const [category, ...ranks] = pokerRuleScore(e, state.rankReverse, state.roleReverse);
    return [category, state.skillsEnabled ? (SKILLS[p.name].sameRolePriority || 0) : 0, ...ranks]
}

function ranking(players) {
    const ordered = [...players].sort((a, b) => b.points - a.points || a.i - b.i);
    return ordered.map((p, i) => ({
        p,
        rank: i > 0 && ordered[i - 1].points === p.points ? ordered.findIndex(q => q.points === p.points) + 1 : i + 1
    }))
}

function handLabel(p) {
    if (!p.hand.length) return "";
    const qualified = handEvaluation(p),
        e = qualified || evaluate(p.hand);
    const wild = e.wild ? " · JOKER→" + (RANKS[e.wild.r] || e.wild.r) + (e.score[0] === 9 ? "" : e.wild.s) : "";
    const restriction = state.skillsEnabled && SKILLS[p.name].evaluateHand ? (qualified ? " · 上がり可能・同役優先" : " · 上がり条件未達") : "";
    return e.name + wild + restriction
}
// 山札の先頭3枚は配らずに確認するだけ。順番を変更せず、使用回数を即座に消費。
function peekUpcoming(p) {
    if (!canPeek(p)) return [];
    p.didPeek = true;
    const upcoming = state.pile.slice(-3).reverse();
    SKILLS[p.name].onPeek?.(skillContext(p));
    return upcoming
}

function usePeek() {
    if (state.phase !== "draw" || !canPeek(state.players[0])) return;
    state.peekCards = peekUpcoming(state.players[0]);
    render();
    playPendingCutins()
}

function canAttract(p) {
    return state.skillsEnabled && state.jokerEnabled && !!SKILLS[p.name].canAttract?.(p, state.pile)
}

function drawLimitFor(p, extra = state.phase === "extraDraw") {
    if (extra && state.skillsEnabled) return SKILLS[p.name].extraLimit || GAME_CONFIG.drawLimit;
    return state.skillsEnabled ? (SKILLS[p.name].drawLimit || GAME_CONFIG.drawLimit) : GAME_CONFIG.drawLimit
}

function cpuDrawIndices(p) {
    const skill = SKILLS[p.name];
    if (canPeek(p) && skill.shouldCpuPeek?.(p)) {
        let upcoming = peekUpcoming(p);
        if (p.name === "美美") {
            const order = upcoming.slice().sort((a, b) => p.hand.filter(c => c.r === b.r).length - p.hand.filter(c => c.r === a.r).length || b.r - a.r);
            state.pile.splice(-order.length, order.length, ...order.slice().reverse());
            upcoming = order
        }
        return bestKnownDiscard(p.hand, upcoming, GAME_CONFIG.drawLimit);
    }
    if (state.skillsEnabled && skill.cpuDiscard) return skill.cpuDiscard(p);
    return cpuDiscard(p.hand, GAME_CONFIG.drawLimit)
}

function recordSkill(actor, title, message, delta = 0) {
    state.skillEvents.push({
        actor: actor.name,
        title,
        message,
        delta
    });
    globalThis.GameStats?.event(state, actor.name, title, title === "星のかけら" && delta === 0 ? "progress" : undefined, delta)
}
// 点数変更は必ずここを通す。減点は所持点を下限0に丸め、効果は発動者に紐付ける。
function skillContext(p, extra = {}) {
    const changeFor = (target, delta, title) => {
        const actual = Math.max(0, target.points + delta) - target.points;
        if (!actual) return;
        target.points += actual;
        state.skillDelta += actual;
        recordSkill(p, title, (target === p ? "おやつ" : target.name + "のおやつ") + " " + (actual > 0 ? "+" : "") + actual + "点", actual)
    };
    return {
        p,
        bonds: state.bonds,
        jokerEnabled: state.jokerEnabled,
        ...extra,
        use() {
            pokerSpend(p, state.round)
        },
        event(title, msg) {
            recordSkill(p, title, msg)
        },
        change(delta, title) {
            changeFor(p, delta, title)
        },
        changeFor
    }
}

function resetRoundEvents() {
    state.skillEvents = [];
    state.shownSkillEvents = 0
}
// 先に配牌し、点数を動かさずに手札を表示する。賭け点の確定時だけ徴収。
function dealRound() {
    globalThis.GameAudio?.se("draw");
    state.stake = 1;
    state.raiseAmount = 0;
    state.rankReverse = false;
    state.roleReverse = false;
    state.tacticsDone = false;
    state.roleBonus = 0;
    state.basePot = 0;
    state.multiplier = 1;
    state.foldWin = false;
    state.roleFlash = null;
    state.roleFlashIndex = 0;
    state.roleFlashShown = -1;
    state.roleFlashClosed = false;
    state.pile = deck(state.jokerEnabled);
    state.discards = [];
    state.selected.clear();
    state.pot = 0;
    state.lastPot = 0;
    state.winners = [];
    state.winningRole = null;
    state.winningCategory = null;
    state.disqualified = [];
    state.peekCards = [];
    state.readIntel = null;
    resetRoundEvents();
    // 配牌時の順位を記録し、ラウンド中の得点変化に惑わされないようにする。
    const balances = state.players.filter(p => p.points > 0).map(p => p.points);
    const top = Math.max(...balances),
        bottom = Math.min(...balances);
    state.players.forEach(p => {
        p.active = p.points > 0;
        p.paid = 0;
        p.folded = false;
        p.tacticUsed = false;
        p.roundStart = p.points;
        p.hand = [];
        p.drawCount = 0;
        p.didExtra = false;
        p.didPeek = false;
        p.declaredTwo = false;
        p.riskDeclared = false;
        p.startGap = top - p.points;
        p.wasBehind = p.points < top;
        p.wasLast = p.active && p.points === bottom && p.points < top;
        if (p.active) {
            p.hand = Array.from({
                length: 5
            }, () => state.pile.pop());
            sortHand(p.hand, state.sortMode);
            p.initialRole = evaluate(p.hand).score[0]
        }
    });
    const recovered = [];
    if (state.skillsEnabled)
        for (const p of state.players)
            if (p.active && pokerRecharge(p, state.round)) recovered.push(p);
    globalThis.GameStats?.begin(state, state.round, state.players);
    for (const p of recovered) {
        const sk = SKILLS[p.name];
        state.history.unshift("第" + state.round + "局：" + p.name + " · " + sk.name + " 回数1回復");
        globalThis.GameStats?.event(state, p.name, sk.name + " 回復", "recovery")
    }
    if (state.round === 1) {
        for (const p of state.players)
            if (p.name === "壮壮" && hasBond(p, "knight") && !bondLeft(p, "knight")) recordSkill(p, getBond(p, "knight").title, "再交換+1回・荔枝の黒化期間短縮")
    }
    state.phase = "bet";
    const rotation = siblingRotation("poker", state.round),
        siblings = state.players.find(p => p.active && p.name === "金角 & 银角");
    if (state.skillsEnabled && rotation && siblings) recordSkill(siblings, rotation.title, rotation.message);
    if (state.spectator) {
        const active = state.players.filter(p => p.active);
        // 席順に賭け役を交代。自身の配牌だけで賭け点を選ぶ。他者の手札は参照しない。
        const start = (state.round - 1) % 4;
        const bettor = active.slice().sort((a, b) => ((a.i - start + 4) % 4) - ((b.i - start + 4) % 4))[0];
        state.bettor = bettor.i;
        const ev = handEvaluation(bettor);
        const target = readTargets(bettor)[0];
        if (target) readHand(bettor, target);
        state.stake = Math.min(maxStake(), ev ? ev.score[0] >= 2 ? 3 : ev.score[0] === 1 ? 2 : 1 : 1);
        if (target && bettor.name === "谛听" && evaluate(target.hand).score[0] > ev.score[0]) state.stake = 1;
        state.message = bettor.name + " が今回の参加料を決めます。";
        render();
        if (rotation && siblings && state.skillsEnabled) playPendingCutins();
        schedulePhase("bet", GAME_CONFIG.spectatorBetMs, startRound)
    } else {
        state.message = "手札を見て、今回のおやつの参加料を決めよう。";
        render();
        if (rotation && siblings && state.skillsEnabled) playPendingCutins()
    }
}

function readTargets(p) {
    return state.skillsEnabled && SKILLS[p.name].canRead && p.uses > 0 && state.phase === "bet" && !state.readIntel ? state.players.filter(q => q !== p && q.active && (p.name === "谛听" ? state.round - (p.readRounds?.[q.i] ?? -99) >= 3 : !p.readSeen.has(q.i))) : []
}

function readHand(p, target) {
    if (!readTargets(p).includes(target)) return false;
    p.readSeen.add(target.i);
    (p.readRounds ??= {})[target.i] = state.round;
    pokerSpend(p, state.round);
    state.readIntel = {
        name: target.name,
        cards: p.name === "谛听" ? [] : (() => {
            const a = target.hand.slice();
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]]
            }
            return a.slice(0, 3)
        })(),
        role: p.name === "谛听" ? evaluate(target.hand).name : ""
    };
    recordSkill(p, SKILLS[p.name].name, target.name + " の配牌を確認！");
    return true
}

function startRound() {
    if (state.phase !== "bet") return;
    state.stake = Math.max(1, Math.min(state.stake, maxStake()));
    for (const p of state.players.filter(p => p.active)) {
        p.points -= state.stake;
        p.paid = state.stake;
        state.pot += state.stake
    }
    if (state.skillsEnabled)
        for (const p of state.players.filter(p => p.active && (state.spectator || p.i !== 0))) {
            if (p.name === "大发") {
                p.declaredTwo = true;
                recordSkill(p, SKILLS[p.name].name, "2枚交換を宣言！")
            }
            if (p.name === "战虎" && p.paid >= 3 && p.uses && evaluate(p.hand).score[0] >= 1) {
                p.riskDeclared = true;
                pokerSpend(p, state.round);
                recordSkill(p, SKILLS[p.name].name, "勝負を宣言！")
            }
        }
    if (state.skillsEnabled && !state.spectator) {
        const p = state.players[0];
        if (p.name === "战虎" && p.riskDeclared) {
            if (p.paid >= 3 && p.uses) {
                pokerSpend(p, state.round);
                recordSkill(p, SKILLS[p.name].name, "勝負を宣言！")
            } else p.riskDeclared = false
        }
    }
    state.phase = "draw";
    state.readIntel = null;
    for (const p of state.players.filter(p => state.spectator || p.i !== 0))
        if (SKILLS[p.name].pre) cpuTactic(p);
    state.message = state.spectator ? state.players[state.bettor].name + " が " + state.stake + "点を選択。みんなで交換します。" : "交換するカードを選んでね。";
    render();
    if (state.spectator) schedulePhase("draw", GAME_CONFIG.spectatorDrawMs, spectatorDraw)
}
// 交換処理: 初回も再交換も上限3枚。二重実行や不正な添字は除外する。
function topTwoEligible(p) {
    return state.skillsEnabled && state.pile.length >= 2 && !p.didPeek && (p.name === "穷奇" && !state.jokerEnabled && p.uses > 0 || p.name === "永夜" && ["♥♦", "♠♣"].every(s => p.hand.filter(c => s.includes(c.s)).length >= 2))
}

function applyDraw(p, indices, extra = false, attract = false, topChoice = null) {
    const valid = [...new Set(indices)].filter(i => Number.isInteger(i) && i >= 0 && i < p.hand.length).slice(0, Math.min(drawLimitFor(p, extra), state.pile.length));
    if (extra && (!canExtra(p) || valid.length === 0 || p.name === "翔太" && valid.some(i => PK_RED_PAIR(p.hand).includes(p.hand[i])))) return false;
    const chooseTop = !extra && valid.length && topChoice !== null && topTwoEligible(p) && state.pile.length >= valid.length + 1;
    // 穷奇の能力は未配布のジョーカーだけを引き寄せる。他者の手札には触れない。
    if (valid.length && attract && canAttract(p)) {
        const index = state.pile.findIndex(isJoker);
        const i = valid.shift();
        (state.discards ??= []).push(p.hand[i]);
        p.hand[i] = state.pile.splice(index, 1)[0];
        p.drawCount++;
        SKILLS[p.name].onAttract(skillContext(p))
    }
    for (const [k, i] of valid.entries()) {
        (state.discards ??= []).push(p.hand[i]);
        if (chooseTop && k === valid.length - 1) {
            const a = state.pile.pop(),
                b = state.pile.pop(),
                value = c => evaluate(p.hand.map((x, j) => i === j ? c : x)).score;
            const first = topChoice === "auto" ? compare(value(a), value(b)) >= 0 : topChoice === 0;
            p.hand[i] = first ? a : b;
            state.pile.unshift(first ? b : a);
            p.didPeek = true;
            if (p.name === "穷奇") pokerSpend(p, state.round);
            recordSkill(p, SKILLS[p.name].name, "山札上2枚から交換札を選択！")
        } else p.hand[i] = state.pile.pop()
    }
    p.drawCount += valid.length;
    sortHand(p.hand, state.sortMode);
    if (extra) {
        p.didExtra = true;
        SKILLS[p.name].onExtraDraw?.(skillContext(p, {
            count: valid.length
        }))
    }
    return true
}
// 初回の交換後は、壮壮だけ手札を確認するための選択フェーズに遷移できる。
// 役の公開は全員が交換を終えた後に行う。
function drawAndReveal(attract = false, topChoice = null) {
    if (state.phase !== "draw") return;
    const p = state.players[0];
    applyDraw(p, state.selected, false, attract, topChoice);
    state.selected.clear();
    state.peekCards = [];
    for (const cpu of state.players.slice(1).filter(p => p.active)) performCpuDraw(cpu);
    if (canExtra(p)) {
        state.phase = "extraOffer";
        state.message = SKILLS[p.name].name + "を使って、もう一度交換する？";
        render();
        playPendingCutins()
    } else prepareShowdown()
}
// 人間対戦と観戦で同じCPU交換処理を共有。追加交換・先読み・ジョーカーも共通。
function performCpuDraw(cpu) {
    if (SKILLS[cpu.name].pre && tacticEligible(cpu)) cpuTactic(cpu);
    const indices = cpu.name === "大发" && cpu.declaredTwo ? cpuDiscard(cpu.hand, 2).concat([0, 1, 2, 3, 4]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2) : cpuDrawIndices(cpu),
        attract = canAttract(cpu) && evaluate(cpu.hand).score[0] <= 2 && indices.length > 0;
    applyDraw(cpu, indices, false, attract, topTwoEligible(cpu) ? "auto" : null);
    if (canExtra(cpu) && SKILLS[cpu.name].shouldCpuExtraDraw?.(cpu)) {
        const second = cpu.name === "翔太" ? cpuDiscard(cpu.hand, 3).filter(i => !PK_RED_PAIR(cpu.hand).includes(cpu.hand[i])).slice(0, 1) : cpuDiscard(cpu.hand, drawLimitFor(cpu, true));
        if (second.length) applyDraw(cpu, second, true)
    }
}

function spectatorDraw() {
    if (!state.spectator || state.phase !== "draw") return;
    // 賭け役から順に交換。人間席0は存在しない。
    const order = state.players.filter(p => p.active).sort((a, b) => ((a.i - state.bettor + 4) % 4) - ((b.i - state.bettor + 4) % 4));
    for (const p of order) performCpuDraw(p);
    prepareShowdown()
}

function beginExtra() {
    if (state.phase !== "extraOffer" || !canExtra(state.players[0])) return;
    state.selected.clear();
    state.phase = "extraDraw";
    state.message = "もう一度、交換するカードを選んでね。";
    render()
}

function cancelExtra() {
    if (state.phase !== "extraDraw") return;
    state.selected.clear();
    state.phase = "extraOffer";
    state.message = "騎士の一手を使って、もう一度交換する？";
    render()
}

function finishExtra() {
    if (state.phase !== "extraDraw" || !state.selected.size) return;
    if (state.players[0].name === "翔太" && [...state.selected].some(i => PK_RED_PAIR(state.players[0].hand).includes(state.players[0].hand[i]))) {
        state.message = "赤いペア以外の札を選んでね。";
        render();
        return
    }
    if (applyDraw(state.players[0], state.selected, true)) {
        state.selected.clear();
        prepareShowdown()
    }
}

function declineExtra() {
    if (state.phase === "extraOffer") prepareShowdown()
}
// 交換後は「全員準備 → カード公開 → 勝者・分配 → スキル精算」の順に進める。
// 公開・勝者発表までに、勝利に依存するスキルや点数増減は絶対に処理しない。
// 交換後の任意発動。カードは物理的に移動させ、未使用の山札と手札の重複を防ぐ。
function tacticAvailable(p) {
    return state.skillsEnabled && p.active && p.uses > 0 && SKILLS[p.name].tactic && !p.tacticUsed
}

function pokerReclaimCards() {
    return (state.discards || []).filter(c => !isJoker(c)).slice(-3).reverse()
}

function tacticEligible(p) {
    const t = SKILLS[p.name].tactic;
    return tacticAvailable(p) && (!SKILLS[p.name].pre || state.phase === "draw") && !(t === "rank" && state.rankReverse) && !(t === "role" && state.roleReverse) && !(t === "recycle" && !pokerReclaimCards().length)
}

function activateTactic(p, target = null, index = null) {
    if (!tacticEligible(p)) return false;
    const t = SKILLS[p.name].tactic,
        others = state.players.filter(q => q !== p && q.active),
        title = SKILLS[p.name].name;
    let msg = "";
    if (t === "shuffle") {
        if (!others.length) return false;
        const rows = p.name === "穷大长" ? [p, ...others] : others,
            keep = p.name === "八斤" ? rows.map(q => q.hand.slice().sort((a, b) => Number(isJoker(b)) - Number(isJoker(a)) || b.r - a.r)[0]) : [];
        const pool = state.pile.concat(...rows.map((q, i) => q.hand.filter(c => c !== keep[i])));
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]]
        }
        for (const [i, q] of rows.entries()) q.hand = sortHand(pool.splice(0, keep.length ? 4 : 5).concat(keep[i] ? [keep[i]] : []), state.sortMode);
        state.pile = pool;
        msg = (p.name === "穷大长" ? "自分を含む全員" : "相手全員・1枚を残して") + "再配牌！";
    } else if (t === "recycle") {
        const x = pokerReclaimCards()[target];
        if (!x || !Number.isInteger(index) || index < 0 || index >= p.hand.length) return false;
        const d = state.discards.indexOf(x);
        state.discards[d] = p.hand[index];
        p.hand[index] = x;
        sortHand(p.hand, state.sortMode);
        msg = (RANKS[x.r] || x.r) + x.s + " を捨て札から回収！";
    } else if (t === "rank") {
        state.rankReverse = true;
        msg = "今局の数字の強さが逆転！"
    } else if (t === "role") {
        state.roleReverse = true;
        msg = "今局の役順が逆転！ ワンペア最強・ハイカード最弱"
    } else if (t === "trade") {
        if (!others.includes(target) || !Number.isInteger(index) || index < 0 || index >= 5) return false;
        const j = Math.floor(Math.random() * target.hand.length);
        [p.hand[index], target.hand[j]] = [target.hand[j], p.hand[index]];
        sortHand(p.hand, state.sortMode);
        sortHand(target.hand, state.sortMode);
        msg = target.name + " と1枚交換！";
    } else return false;
    pokerSpend(p, state.round);
    p.tacticUsed = true;
    recordSkill(p, title, msg);
    return true
}

function cpuTactic(p) {
    if (!tacticEligible(p)) return;
    const e = handEvaluation(p);
    if (!e) return;
    const [role, major] = e.score, t = SKILLS[p.name].tactic;
    if (t === "shuffle" && role >= 2) activateTactic(p);
    if (t === "rank" && role >= 1 && major <= 7) activateTactic(p);
    if (t === "role" && role === 1) activateTactic(p);
    if (t === "recycle") {
        const cards = pokerReclaimCards(),
            start = pokerRuleScore(e, state.rankReverse, state.roleReverse);
        let best = start,
            choice = null;
        for (let i = 0; i < p.hand.length; i++)
            for (let j = 0; j < cards.length; j++) {
                const h = p.hand.slice();
                h[i] = cards[j];
                const v = evaluate(h);
                if (v && compare(pokerRuleScore(v, state.rankReverse, state.roleReverse), best) > 0) {
                    best = pokerRuleScore(v, state.rankReverse, state.roleReverse);
                    choice = [j, i]
                }
            }
        if (choice) activateTactic(p, choice[0], choice[1]);
    }
    if (t === "trade" && role <= 1) {
        const candidates = cpuDiscard(p.hand, 3),
            others = state.players.filter(q => q !== p && q.active);
        if (candidates.length && others.length) activateTactic(p, others[Math.floor(Math.random() * others.length)], candidates[0]);
    }
}

function prepareShowdown() {
    if (!["draw", "extraOffer", "extraDraw"].includes(state.phase)) return;
    // CPU は自分のカードだけを参照。人間は公開前に選択。
    if (!state.tacticsDone) {
        state.tacticsDone = true;
        for (const q of state.players.filter(q => (state.spectator || q.i !== 0) && !SKILLS[q.name].pre)) cpuTactic(q);
        if (!state.spectator && !SKILLS[state.players[0].name].pre && tacticEligible(state.players[0])) {
            state.phase = "tactic";
            state.selected.clear();
            state.message = "任意スキルを使いますか？";
            render();
            playPendingCutins();
            return
        }
    }
    prepareRaise()
}

function finishTactic(use, target = null) {
    if (state.phase !== "tactic") return;
    const p = state.players[0];
    if (use && !activateTactic(p, target, [...state.selected][0])) return;
    state.selected.clear();
    prepareRaise()
}

function raiseLimit(p) {
    return canWin(p) ? Math.max(0, Math.min(3, p.points, Math.max(0, ...state.players.filter(q => q !== p && q.active).map(q => q.points)))) : 0
}

function prepareRaise() {
    const p = state.players[state.spectator ? state.bettor : 0];
    if (!state.raiseEnabled || !raiseLimit(p)) {
        enterShowdown();
        return
    }
    state.phase = "raise";
    state.message = "交換後の手札で追加のおやつを賭ける？";
    render();
    playPendingCutins();
    if (state.spectator) schedulePhase("raise", GAME_CONFIG.spectatorBetMs, () => {
        const e = handEvaluation(p);
        resolveRaise(e && pokerRuleScore(e, state.rankReverse, state.roleReverse)[0] >= 2 ? Math.min(raiseLimit(p), pokerRuleScore(e, state.rankReverse, state.roleReverse)[0] >= 4 ? 3 : 2) : 0)
    })
}

function resolveRaise(amount) {
    if (state.phase !== "raise") return;
    const actor = state.players[state.spectator ? state.bettor : 0],
        extra = Math.max(0, Math.min(raiseLimit(actor), Math.floor(Number(amount) || 0)));
    state.raiseAmount = extra;
    if (extra) {
        actor.points -= extra;
        actor.paid += extra;
        state.pot += extra;
        let callers = 0;
        for (const q of state.players.filter(q => q !== actor && q.active)) {
            const e = handEvaluation(q),
                strength = e ? pokerRuleScore(e, state.rankReverse, state.roleReverse)[0] : 0;
            // コールは自分の役・追加額だけで判断。相手の手札を見ない。
            if (q.points >= extra && e && (strength >= 2 || (strength === 1 && extra === 1) || (strength === 1 && extra === 2 && Math.random() < 0.35))) {
                q.points -= extra;
                q.paid += extra;
                state.pot += extra;
                callers++
            } else q.folded = true;
        }
        if (!callers) {
            actor.points += extra;
            actor.paid -= extra;
            state.pot -= extra;
            state.foldWin = true
        }
        state.history.unshift("第" + state.round + "局：" + actor.name + " レイズ +" + extra + "点・コール " + callers + "組" + (!callers ? "（未コール分返却）" : ""));
    }
    enterShowdown()
}

function enterShowdown() {
    globalThis.GameAudio?.se("card");
    state.phase = "showdown";
    state.message = "みんなの交換が終わりました。いっせーの！";
    render();
    playPendingCutins();
    schedulePhase("showdown", GAME_CONFIG.prepareMs, revealShowdown)
}

function revealShowdown() {
    if (state.phase !== "showdown") return;
    state.phase = "revealed";
    state.message = "全員のカードが出そろいました。";
    // 公開札の表示と同じ役判定を使う。上がり条件未達・フォールド決着でも役の出現自体は祝う。
    const rows = !$("pokerEffects")?.checked ? [] : state.players.filter(p => p.active && !p.folded && p.hand.length === 5).map(p => {
        const qualified = handEvaluation(p);
        return {
            p,
            e: qualified || evaluate(p.hand),
            qualified: !!qualified
        }
    }).filter(x => x.e?.score[0] >= 4);
    // 自分の大役を優先し、それ以外は役の強い順。全員を個別に表示する。
    rows.sort((a, b) => (state.spectator ? 0 : Number(b.p.i === 0) - Number(a.p.i === 0)) || compare(b.e.score, a.e.score));
    state.roleFlash = rows.length ? rows : null;
    state.roleFlashIndex = 0;
    state.roleFlashShown = -1;
    state.roleFlashClosed = false;
    if (state.roleFlash) globalThis.GameAudio?.se("special");
    render();
    if (state.roleFlash && !globalThis.POKER_BATCH) schedulePhase("revealed", Math.max(GAME_CONFIG.revealMs, 2600), advancePokerRoleFlash, 2000);
    else schedulePhase("revealed", GAME_CONFIG.revealMs, awardRound)
}
// 役ごとに充分な表示時間を確保する。観戦速度を上げても演出は最低2秒。
function advancePokerRoleFlash(manual = false) {
    if (state.phase !== "revealed" || state.roleFlashClosed) return;
    if (state.roleFlashIndex + 1 < state.roleFlash.length) {
        state.roleFlashIndex++;
        globalThis.GameAudio?.se("special");
        render();
        schedulePhase("revealed", Math.max(GAME_CONFIG.revealMs, 2600), advancePokerRoleFlash, 2000)
    } else {
        state.roleFlashClosed = true;
        render();
        if (manual) schedulePhase("revealed", 500, awardRound);
        else awardRound()
    }
}

function awardRound() {
    if (state.phase !== "revealed") return;
    const active = state.players.filter(p => p.active),
        eligible = active.filter(p => !p.folded && canWin(p));
    state.disqualified = active.filter(p => !p.folded && !canWin(p)).map(p => p.i);
    const evaluations = eligible.map(p => {
        const e = handEvaluation(p);
        return {
            p,
            e,
            score: competitionScore(p, e)
        }
    });
    let top = null;
    for (const row of evaluations)
        if (!top || compare(row.score, top.score) > 0) top = row;
    const best = top?.e || null,
        wins = top ? evaluations.filter(row => compare(row.score, top.score) === 0).map(row => row.p) : [];
    state.basePot = state.pot;
    state.multiplier = wins.length && state.multiplierEnabled && !state.foldWin ? pokerPayoutMultiplier(best) : 1;
    state.roleBonus = Math.floor(state.pot * (state.multiplier - 1));
    const prize = state.pot + state.roleBonus;
    // この段階は通常の勝負結果と分配だけ。能力は次の段階で確定。
    if (wins.length) {
        const share = Math.floor(prize / wins.length),
            extra = prize % wins.length;
        wins.forEach((p, i) => p.points += share + (i < extra ? 1 : 0))
    } else
        for (const p of active) p.points += p.paid;
    state.winners = wins.map(p => p.i);
    state.winningRole = state.foldWin ? "フォールド勝利" : best?.name || null;
    state.winningCategory = best?.score[0] ?? null;
    state.pot = 0;
    state.lastPot = prize;
    const priorityDecided = top && top.score[1] > 0 && evaluations.some(row => row.score[0] === top.score[0] && row.score[1] < top.score[1] && compare(row.e.score, best.score) >= 0);
    state.phase = "award";
    if (wins.length) globalThis.GameAudio?.se("win");
    state.message = best ? wins.map(p => p.name).join("・") + " の勝ち（" + (state.foldWin ? "全員フォールド" : best.name) + "）！" + (priorityDecided ? " 核桃の同役優先！" : "") : "上がれる神獣がいないため、おやつを返却しました。";
    render();
    if (state.skillsEnabled) schedulePhase("award", GAME_CONFIG.awardMs, settleRound);
    else settleRound()
}

function settleRound() {
    if (state.phase !== "award") return;
    clearPhaseTimer();
    const active = state.players.filter(p => p.active),
        wins = active.filter(p => state.winners.includes(p.i));
    // 勝者が見える状態になってから、決定済みの勝敗に対して能力を処理。
    if (state.skillsEnabled) {
        for (const p of active) SKILLS[p.name].onSettlement?.(skillContext(p, {
            won: wins.includes(p),
            round: state.round,
            active,
            stake: p.paid,
            winners: wins,
            winningCategory: state.winningCategory
        }));
        const endOrder = [...active].sort((a, b) => (SKILLS[a.name].endPriority || 0) - (SKILLS[b.name].endPriority || 0) || a.i - b.i);
        for (const p of endOrder) SKILLS[p.name].onRoundEnd?.(skillContext(p, {
            won: wins.includes(p),
            round: state.round,
            active,
            stake: p.paid,
            winners: wins,
            winningCategory: state.winningCategory
        }));
        for (const p of active) p.bondLossStreak = wins.includes(p) ? 0 : (p.bondLossStreak || 0) + 1;
        if (state.bonds) bondSharedPairs(active, (id, a, b) => {
            if (id === "brothers" && (wins.includes(a) || wins.includes(b))) return 1;
            if (id === "dragons" && a.drawCount && b.drawCount && [a, b].some(p => evaluate(p.hand).score[0] > p.initialRole)) return 1;
            if (id === "reunion" && !wins.includes(a) && !wins.includes(b) && (Math.max(a.bondLossStreak, b.bondLossStreak) >= 2 || Math.min(a.points, b.points) <= 12)) return 2;
            if (id === "friends" && isHetaoEligible(a.hand) && evaluate(b.hand).score[0] >= 1) return 1;
            if (id === "judge" && wins.length && [a, b].some(p => !wins.includes(p) && evaluate(p.hand).score[0] === state.winningCategory)) return 1;
            if (id === "harvest" && [a, b].every(p => p.hand.filter(c => "♥♦".includes(c.s)).length >= 2)) return 1;
            if (id === "hospitality" && !wins.includes(a) && !wins.includes(b)) return 1;
            if (id === "family" && evaluate(a.hand).score[0] >= 1 && isHetaoEligible(b.hand)) return 1;
            if (id === "justice" && [a, b].some(p => wins.includes(p) && evaluate(p.hand).score[0] >= 2)) return 1;
            if (id === "underworld" && !wins.includes(a) && !wins.includes(b) && Math.min(a.points, b.points) <= 12) return 2;
            if (EXTRA_BOND_IDS.has(id) && !a.folded && !b.folded) {
                const ps = [a, b],
                    role = p => evaluate(p.hand).score[0],
                    count = (p, suits) => p.hand.filter(c => suits.includes(c.s)).length,
                    won = p => wins.includes(p),
                    noWins = !won(a) && !won(b),
                    anyWin = ps.some(won),
                    both = fn => ps.every(fn);
                switch (id) {
                    case "cheer":
                        return a.drawCount > 0 && b.drawCount > 0 && anyWin ? 1 : 0;
                    case "snakeBloom":
                        return both(p => count(p, "♥♦") > 0 && count(p, "♠♣") > 0) && ps.some(p => role(p) >= 4) ? 1 : 0;
                    case "snakeDragon":
                        return both(p => Math.max(count(p, "♥♦"), count(p, "♠♣")) >= 4) ? 2 : 0;
                    case "yellowBro":
                        return both(p => role(p) >= 1) && ps.some(p => role(p) > p.initialRole) ? 1 : 0;
                    case "chaos48":
                        return ps.some(p => won(p) && role(p) >= 3) ? 2 : 0;
                    case "justice48":
                        return noWins && wins.length && ps.some(p => role(p) === state.winningCategory) ? 1 : 0;
                    case "watchBird": {
                        const four = p => new Set(p.hand.filter(c => "♥♦♠♣".includes(c.s)).map(c => c.s)).size === 4;
                        return four(a) && role(b) >= 1 || four(b) && role(a) >= 1 ? 2 : 0
                    }
                    case "uncle":
                        return both(p => p.drawCount >= 2) && ps.some(p => role(p) >= 1) ? 1 : 0;
                    case "primal":
                        return noWins && both(p => role(p) === 0) ? 2 : 0;
                    case "tigerRabbit":
                        return ps.some(won) && ps.some(p => !won(p) && role(p) >= 1) ? 1 : 0;
                    case "fruit":
                        return both(p => count(p, "♥") > 0) && ps.some(p => !won(p)) ? 1 : 0;
                    case "gem":
                        return both(p => count(p, "♦") > 0) && ps.some(p => count(p, "♦") >= 3) ? 3 : 0;
                }
            }
            return 0;
        }, (pair, a, b, n) => {
            a.points += n;
            b.points += n;
            state.skillDelta += n * 2;
            recordSkill(a, pair.title, a.name + "・" + b.name + " それぞれ+" + n + "点", n * 2)
        });
    }
    state.phase = "result";
    globalThis.GameStats?.end(state, state.round, state.players, state.winners, shouldFinish(), {
        role: state.winningRole,
        draw: !state.winners.length
    });
    for (const e of [...state.skillEvents].reverse()) state.history.unshift("第" + state.round + "局：" + e.actor + " · " + e.title + "：" + e.message);
    for (const p of active.filter(p => state.disqualified.includes(p.i))) state.history.unshift("第" + state.round + "局：" + p.name + " · 上がり条件未達（" + evaluate(p.hand).name + "）");
    state.history.unshift("第" + state.round + "局： " + (state.winningRole ? wins.map(p => p.name).join("・") + " / " + state.winningRole + " / " + state.lastPot + "点" : "上がりなし / おやつ返却"));
    render();
    playPendingCutins();
    if (state.spectator) schedulePhase("result", GAME_CONFIG.spectatorResultMs, nextRound)
}

function shouldFinish() {
    return state.round >= GAME_CONFIG.rounds || (!state.spectator && state.players[0].points === 0) || activePlayers().length <= 1
}

function nextRound() {
    if (state.phase !== "result") return;
    clearPhaseTimer();
    clearCutins();
    if (shouldFinish()) {
        state.phase = "finish";
        state.paused = false;
        const top = Math.max(...state.players.map(p => p.points));
        state.message = "おつかれさま！ " + state.players.filter(p => p.points === top).map(p => p.name).join("・") + " が一番おやつを集めました。";
        render();
        return
    }
    state.round++;
    dealRound()
}

function red(c) {
    return c.s === "♥" || c.s === "♦" ? "red" : ""
}
// 絵札はほかのゲームと同じ実画像として表示する。HTMLを基準に画像URLを解決するため、CSSファイルの場所に依存しない。
function facePicture(c) {
    const face = FACE[c.r];
    return face ? '<img class="king-art" src="' + cardArtPath(face) + '" data-card-face="' + face + '" alt="" aria-hidden="true" draggable="false">' : ""
}

function cardMini(c, show) {
    if (show && isJoker(c)) return '<div class="mini-card joker-mini" aria-label="ジョーカー・穷奇"><span class="joker-top">★</span>' + facePicture(c) + '<span class="joker-bottom">JOKER</span></div>';
    return show ? '<div class="mini-card ' + red(c) + (FACE[c.r] ? ' king-mini' : '') + '" aria-label="' + (RANKS[c.r] || c.r) + c.s + '"><span class="mini-rank">' + (RANKS[c.r] || c.r) + '</span>' + (FACE[c.r] ? facePicture(c) : '') + '<span class="mini-suit">' + c.s + '</span></div>' : '<div class="mini-card back" aria-label="伏せたカード">' + PAW + '</div>'
}

function isSelecting() {
    return !state.spectator && (["draw", "extraDraw"].includes(state.phase) || (state.phase === "tactic" && ["trade", "recycle"].includes(SKILLS[state.players[0].name].tactic)))
}

function cardLarge(c, i) {
    const select = isSelecting(),
        active = state.selected.has(i);
    if (isJoker(c)) return '<button class="playing joker-card' + (active ? " selected" : "") + (select ? "" : " static") + '" ' + (select ? 'data-card="' + i + '" aria-pressed="' + active + '"' : 'disabled') + ' aria-label="ジョーカー・穷奇"><span class="joker-top">★ JOKER</span>' + facePicture(c) + '<span class="joker-bottom">穷奇</span></button>';
    return '<button class="playing ' + red(c) + (FACE[c.r] ? ' king-card' : '') + (active ? " selected" : "") + (select ? "" : " static") + '" ' + (select ? 'data-card="' + i + '" aria-pressed="' + active + '"' : 'disabled') + ' aria-label="' + (RANKS[c.r] || c.r) + c.s + '"><span class="corner">' + (RANKS[c.r] || c.r) + '<br>' + c.s + '</span>' + (FACE[c.r] ? facePicture(c) : '<span class="rank">' + (RANKS[c.r] || c.r) + '</span><span class="suit">' + c.s + '</span>') + '<span class="corner bottom-corner">' + (RANKS[c.r] || c.r) + '<br>' + c.s + '</span></button>'
}
// スキルの発動をまとめて表示。四不像のおすそ分け等、同じ発動者・スキルは1枚に集約。
function groupCutins(events) {
    const result = [];
    for (const e of events) {
        let g = result.find(x => x.actor === e.actor && x.title === e.title);
        if (!g) {
            g = {
                actor: e.actor,
                title: e.title,
                messages: []
            };
            result.push(g)
        }
        g.messages.push(e.message)
    }
    return result
}

function playPendingCutins() {
    const events = state.skillEvents.slice(state.shownSkillEvents);
    state.shownSkillEvents = state.skillEvents.length;
    if (!state.cutinEnabled || !events.length) return;
    const groups = groupCutins(events);
    cutinQueue.push(...groups);
    cutinTotal = groups.length;
    cutinIndex = 0;
    advanceCutin()
}

function clearCutins() {
    if (cutinTimer !== null) {
        gameClearTimeout(cutinTimer);
        cutinTimer = null
    }
    cutinQueue = [];
    cutinTotal = 0;
    cutinIndex = 0;
    if ($("cutinDialog").open) $("cutinDialog").close()
}

function advanceCutin() {
    if (cutinTimer !== null) {
        gameClearTimeout(cutinTimer);
        cutinTimer = null
    }
    const g = cutinQueue.shift();
    if (!g) {
        clearCutins();
        return
    }
    cutinIndex++;
    globalThis.GameAudio?.se("skill");
    const dialog = $("cutinDialog");
    dialog.style.setProperty("--accent", g.title === "银角に交代" ? "#93acc1" : CHARACTERS[g.actor].color);
    const duo = BOND_PAIRS.find(b => b.title === g.title && b.names.includes(g.actor));
    $("cutinPortrait").classList.toggle("bond-duo", !!duo);
    $("cutinPortrait").innerHTML = (duo ? duo.names : [g.actor]).map(n => '<img src="' + iconPath(n) + '" alt="' + n + '">').join("");
    $("cutinLabel").textContent = g.title.endsWith("に交代") ? "担当交代" : duo ? "連携スキル発動" : "固有スキル発動";
    $("cutinCharacter").textContent = duo ? duo.names.join(" × ") : g.actor;
    $("cutinSkill").textContent = g.title;
    $("cutinMessages").innerHTML = g.messages.map(msg => '<div>' + msg + '</div>').join("");
    $("cutinCount").textContent = cutinIndex + " / " + cutinTotal;
    $("cutinNext").textContent = cutinQueue.length ? "次へ" : "閉じる";
    if (dialog.open && globalThis.TutorialMode?.active) dialog.close();
    if (!dialog.open) dialog.showModal();
    // 演出を更新する度にアニメーションをリスタートする。
    const content = dialog.querySelector(".cutin-content");
    if (content) {
        content.classList.remove("cutin-play");
        void content.offsetWidth;
        content.classList.add("cutin-play")
    }
    cutinTimer = gameTimeout(advanceCutin, Math.max(300, GAME_CONFIG.cutinMs / (state.spectator ? state.speed : 1)))
}

function isShowdown() {
    return ["showdown", "revealed", "award", "result", "finish"].includes(state.phase)
}

function isPublic() {
    return ["revealed", "award", "result", "finish"].includes(state.phase)
}

function hasAward() {
    return ["award", "result", "finish"].includes(state.phase)
}
// 中央の4人分の手札。カード公開前は役・勝者とも表示しない。
function renderShowdown() {
    const panel = $("showdownPanel"),
        stage = isShowdown() || state.spectator;
    panel.classList.toggle("hidden", !stage);
    if (!stage) {
        panel.innerHTML = "";
        return
    }
    const spectator = state.spectator,
        initial = spectator && ["bet", "draw", "tactic", "raise"].includes(state.phase),
        revealed = isPublic() || initial,
        awarded = hasAward();
    const normalSteps = state.skillsEnabled ? ["交換完了", "カード公開", "勝者発表", "能力発動"] : ["交換完了", "カード公開", "勝者発表"];
    const steps = spectator ? ["配牌", "賭け・交換", ...normalSteps] : normalSteps;
    const base = state.phase === "showdown" ? 0 : state.phase === "revealed" ? 1 : state.phase === "award" ? 2 : normalSteps.length - 1;
    const current = state.phase === "bet" ? 0 : state.phase === "draw" ? 1 : base + (spectator ? 2 : 0);
    const status = state.phase === "bet" ? "配牌された手札" : state.phase === "draw" ? "賭け点 " + state.stake + "点 · 交換前の手札" : state.phase === "raise" ? "交換後 · レイズ選択中" : state.phase === "showdown" ? "全員の手札を卓へ" : state.phase === "revealed" ? "カードを公開しました" : state.phase === "award" ? "勝者が決まりました" : state.phase === "finish" ? "最終局の手札・勝者：" + (state.winners.length ? state.winners.map(i => state.players[i].name).join("・") : "上がりなし") + "（分配 " + state.lastPot + "点）" : "ラウンド終了";
    panel.className = "showdown-panel phase-" + state.phase + (spectator ? " spectator-board" : "");
    panel.innerHTML = '<div class="showdown-steps">' + steps.map((v, i) => '<span class="' + (i === current ? 'step-current' : i < current ? 'step-done' : '') + '">' + v + '</span>').join("") + '</div><div class="showdown-heading">' + status + '</div><div class="showdown-grid">' + state.players.map(p => {
        const winner = awarded && state.winners.includes(p.i);
        const label = !p.active ? "参加なし" : p.folded ? "フォールド" : revealed ? handLabel(p) : "公開待ち";
        return '<div class="showdown-seat ' + (winner ? 'seat-winner' : '') + (!p.active ? ' seat-out' : '') + '"><div class="seat-head">' + avatar(p.name) + "<strong>" + p.name + '</strong>' + (winner ? '<span class="seat-badge">' + (state.phase === "finish" ? "最終局勝利" : "局勝利") + '</span>' : spectator && p.i === state.bettor && initial ? '<span class="seat-badge bettor-badge">賭け役</span>' : "") + '<span class="seat-points">' + p.points + '点' + (awarded ? ' <small class="' + (p.points >= p.roundStart ? 'delta-up' : 'delta-down') + '">' + (p.points - p.roundStart >= 0 ? '+' : '') + (p.points - p.roundStart) + '</small>' : '') + '</span></div><div class="seat-cards">' + pokerDisplayOrder(p.hand, revealed && (!p.folded || state.spectator) ? state.sortMode : "none", revealed && (!p.folded || state.spectator) ? handEvaluation(p) : null).map(({
            c
        }) => cardMini(c, revealed && (!p.folded || state.spectator))).join("") + '</div><div class="seat-role' + (revealed && p.active && !canWin(p) ? ' role-restricted' : '') + '">' + label + '</div>' + (spectator && !initial && p.active ? '<div class="seat-draw-count">交換 ' + p.drawCount + '枚</div>' : '') + '</div>'
    }).join("") + '</div>'
}

function render() {
    globalThis.PlaySupport?.schedule("poker", () => state, () => !!(!state.spectator && !state.paused && !gamePaused() && !$("cutinDialog").open), () => [...state.selected]);
    if (globalThis.POKER_BATCH) return;
    setGamePortraitPlayers(state.players, state.round);
    renderTableSkillStates($("pokerSkillStatus"), state.players, "poker", state.round, state.skillsEnabled);
    const fx = $("pokerRoleFlash");
    if (fx) {
        const big = state.phase === "revealed" && !state.roleFlashClosed && state.roleFlash;
        if (big) {
            const lead = big[state.roleFlashIndex],
                index = state.roleFlashIndex;
            if (state.roleFlashShown !== index) {
                state.roleFlashShown = index;
                fx.className = "rule-flash poker-role-flash theme-" + (lead.e.score[0] >= 7 ? "gold" : lead.e.score[0] >= 6 ? "violet" : "green");
                $("pokerRoleActor").textContent = lead.p.name + (big.length > 1 ? " （" + (index + 1) + "/" + big.length + "）" : "");
                $("pokerRoleTitle").textContent = lead.e.name + "！";
                $("pokerRoleDetail").textContent = !lead.qualified ? "上がり条件未達・役の出現をお知らせ" : state.foldWin ? "フォールド決着・役倍率なし" : state.roleReverse ? "役順反転中・勝敗は別判定" : state.multiplierEnabled ? "勝利時の役倍率 ×" + pokerPayoutMultiplier(lead.e) : "大役出現！";
                const cards = $("pokerRoleCards");
                if (cards) cards.innerHTML = pokerDisplayOrder(lead.p.hand, "role-left", lead.e).map(({
                    c
                }) => cardMini(c, true)).join("");
                $("pokerRoleClose").textContent = index + 1 < big.length ? "次の役へ" : "閉じる";
                $("pokerRoleClose").onclick = () => advancePokerRoleFlash(true);
                // 同じ種類の役が続く場合にも演出を再生する。
                void fx.offsetWidth;
                fx.classList.add("flash-play")
            }
        } else fx.classList.add("hidden")
    }
    const p = state.players[0],
        stage = isShowdown() || state.spectator,
        awarded = hasAward();
    $("playerName").textContent = p.name;
    $("playerAvatar").className = "avatar portrait-avatar";
    $("playerAvatar").innerHTML = '<img src="' + iconPath(p.name) + '" alt="" draggable="false">';
    $("roundLabel").textContent = "第 " + state.round + " / " + GAME_CONFIG.rounds + " ラウンド";
    $("modeLabel").textContent = (state.spectator ? "CPU観戦 · " : "") + (state.skillsEnabled ? "神獣バトル" : "クラシック") + (state.jokerEnabled ? " · ジョーカーあり" : " · 52枚");
    $("spectatorControls").classList.toggle("hidden", !state.spectator || state.phase === "finish");
    $("pauseBtn").textContent = state.paused ? "再開" : "一時停止";
    $("pauseBtn").setAttribute?.("aria-pressed", String(state.paused));
    $("playerInfo").classList.toggle("hidden", state.spectator);
    const roles = [
        [0, ROLE[0], 1],
        [1, ROLE[1], 1],
        [2, ROLE[2], 1.25],
        [3, ROLE[3], 1.5],
        [4, ROLE[4], 1.75],
        [5, ROLE[5], 2],
        [6, ROLE[6], 2.25],
        [7, ROLE[7], 2.5],
        [8, ROLE[8], 3],
        [8.5, "ロイヤルストレートフラッシュ", 4],
        [9, ROLE[9], 5]
    ].filter(row => row[0] !== 9 || state.jokerEnabled);
    roles.sort((a, b) => (state.roleReverse ? (b[0] > 0 ? 10 - b[0] : 0) - (a[0] > 0 ? 10 - a[0] : 0) : b[0] - a[0]));
    $("pokerRoleRanks").innerHTML = roles.map(row => '<li>' + row[1] + (state.multiplierEnabled ? ' ×' + row[2] : '') + '</li>').join("");
    $("roundProgress").style.width = (state.round / GAME_CONFIG.rounds * 100) + "%";
    $("potLabel").textContent = (state.phase === "finish" ? Math.max(...state.players.map(q => q.points)) : awarded ? state.lastPot : state.phase === "bet" ? state.stake * state.players.filter(p => p.active).length : state.pot) + "点";
    $("potCaption").textContent = state.phase === "finish" ? "総合優勝者のおやつ" : awarded ? "分配されたおやつ" : state.phase === "bet" ? "予定の場のおやつ" : "場のおやつ";
    $("pokerSnacks").innerHTML = '<span class="snack-tokens" aria-hidden="true">' + Array.from({
        length: Math.min(6, Math.max(0, awarded ? state.lastPot : state.phase === "bet" ? state.stake * state.players.filter(q => q.active).length : state.pot))
    }, () => '🍪').join("") + '</span>' + (state.phase === "finish" ? '<small>最終局の分配：' + state.lastPot + '点</small>' : "") + (awarded && state.roleBonus ? '<small>元の場 ' + state.basePot + '点 ×' + state.multiplier + '（ボーナス +' + state.roleBonus + '点）</small>' : state.raiseAmount ? '<small>レイズ +' + state.raiseAmount + '点</small>' : "");
    // 反転効果は局が終了するまで継続し、次の配牌時に通常色へ戻す。
    const reversed = state.rankReverse || state.roleReverse,
        table = $("gameTable"),
        ruleStatus = $("pokerRuleStatus");
    table.classList.toggle("revolution-mode", !!reversed);
    ruleStatus.className = reversed ? "rule-state state-revolution" : "hidden";
    const reverseTitle = state.rankReverse && state.roleReverse ? "数字・役順ダブル反転" : state.rankReverse ? "数字反転中" : "役順反転中";
    ruleStatus.innerHTML = reversed ? '<strong>⇄ ' + reverseTitle + '</strong>' + (state.rankReverse ? '<span>同じ役：2 → … → A（強い順）</span>' : "") + (state.roleReverse ? '<span>ワンペア最強・ハイカード最弱</span>' : "") : "";
    $("statusText").textContent = state.message;
    if (typeof turnPortrait === "function" && ["bet", "draw", "extraOffer", "extraDraw"].includes(state.phase)) {
        $("statusText").innerHTML = turnPortrait(state.players[state.spectator ? state.bettor : 0]?.name || p.name, state.phase === "bet" ? "賭け点を選択" : "カードを交換", "poker", state.round, state.skillsEnabled);
    }
    $("statusText").classList.toggle("winner-status", awarded);
    $("gameTable").classList.toggle("is-showdown", stage);
    $("gameTable").classList.toggle("award-celebration", state.phase === "award" && state.winners.length > 0);
    $("playerBalance").textContent = "おやつ " + p.points + "点";
    $("opponents").innerHTML = state.players.slice(1).map(q => '<div class="opponent ' + (!q.active ? "out" : "") + '"><div class="personrow">' + avatar(q.name, "c" + q.i) + '<span>' + q.name + '</span></div><div class="balance">' + q.points + '点</div><div class="mini-hand' + (stage ? ' hidden' : '') + '">' + q.hand.map(c => cardMini(c, false)).join("") + '</div><div class="cpu-role">' + (!q.active ? "おやつなし" : stage ? "" : "") + '</div></div>').join("");
    $("hand").innerHTML = stage ? "" : pokerDisplayOrder(p.hand, state.sortMode, handEvaluation(p)).map(({
        c,
        i
    }) => cardLarge(c, i)).join("");
    $("hand").classList.toggle("hidden", stage);
    $("helper").classList.toggle("hidden", stage);
    renderShowdown();
    if (typeof compactRoundRanking === "function") {
        const result = $("pokerRoundRanking");
        result.innerHTML = ["result", "finish"].includes(state.phase) ? compactRoundRanking(state.players) : "";
        result.classList.toggle("hidden", !["result", "finish"].includes(state.phase));
        const victory = $("pokerVictory");
        const champions = state.phase === "finish" ? state.players.filter(q => q.points === Math.max(...state.players.map(x => x.points))).map(q => q.name) : state.winners.map(i => state.players[i].name);
        victory.innerHTML = awarded && champions.length ? victoryPortraits(champions, state.phase === "finish" ? "総合優勝！" : "第" + state.round + "局 勝利！") : "";
        victory.classList.toggle("hidden", !(awarded && champions.length));
    }
    $("helper").textContent = state.phase === "tactic" ? handLabel(p) + (["trade", "recycle"].includes(SKILLS[p.name].tactic) ? " · 交換する1枚を選択" : "") : isSelecting() ? handLabel(p) + " · " + (state.phase === "extraDraw" ? "再交換 " : "交換 ") + state.selected.size + "/" + drawLimitFor(p) + "枚" : handLabel(p);
    $("helper").className = "helper" + (stage ? " hidden" : "") + (p.hand.length && !canWin(p) ? " restricted-hand" : "");
    $("peekPanel").classList.toggle("hidden", !((state.phase === "draw" && state.peekCards.length) || (state.phase === "bet" && state.readIntel)));
    $("peekPanel").innerHTML = state.phase === "bet" && state.readIntel ? '<div><b>看破：' + state.readIntel.name + ' の配牌</b><small>この賭け点決定中のみ表示</small></div><div class="peek-cards">' + (state.readIntel.role || state.readIntel.cards.map(c => cardMini(c, true)).join("")) + '</div>' : state.peekCards.length ? '<div><b>幻術で見通した山札</b><small>1 → 3 の順に交換札として配られる</small></div><div class="peek-cards">' + state.peekCards.map((c, i) => '<div><span>' + (i + 1) + '</span>' + cardMini(c, true) + '</div>').join("") + '</div>' : "";
    $("skillList").innerHTML = state.skillsEnabled ? state.players.map(q => '<div class="skill-row">' + avatar(q.name) + '<div><b>' + q.name + ' · ' + SKILLS[q.name].name + (SKILLS[q.name].charges ? '<span class="skill-count">' + pokerSkillRemaining(q, state.round) + '</span>' : '') + (q.name === '兔爷' && q.uses ? '<span class="skill-count">連敗 ' + q.lossStreak + '/2</span>' : '') + (q.name === '梼杌' ? '<span class="skill-count">連勝 ' + q.winStreak + ' · 次勝利 +' + Math.min(4, q.winStreak * 2) + '点</span>' : '') + (q.name === '骷髅猫' && q.uses && q.wasLast ? '<span class="skill-count">おまもり対象</span>' : '') + (q.name === '吐宝鼠' ? '<span class="skill-count">宝珠 ' + (q.gems || 0) + '/2</span>' : q.name === '流星' ? '<span class="skill-count star-counter">星 ' + q.stars + '/3</span>' : '') + (q.name === '金角 & 银角' ? '<span class="skill-count">' + (state.round % 2 ? '金角' : '银角') + 'の番</span>' : '') + '</b><span class="skill-desc">' + SKILLS[q.name].desc + (isBlackened(q) ? '<span class="black-status">' + blackStatus(q) + '</span>' : "") + '</span></div></div>').join("") : '<div class="skill-off">クラシック：全員の固有スキルは無効です。</div>';
    if (typeof gameBondSummary === "function") $("skillList").innerHTML += gameBondSummary(state.players, "poker");
    if (typeof renderBondTable === "function") renderBondTable($("pokerBondStatus"), state.players, "poker", state.skillsEnabled && state.bonds);
    $("skillEvents").innerHTML = state.skillEvents.map(e => '<div class="skill-event">' + e.actor + ' · ' + e.title + '：' + e.message + '</div>').join("");
    $("scores").innerHTML = ranking(state.players).map(({
        p: q,
        rank
    }) => '<div class="score-row"><span class="rank-badge rank-' + rank + '">' + rank + '位</span><span class="score-person">' + avatar(q.name) + q.name + (q.points === 0 ? "（おやつなし）" : "") + (isBlackened(q) ? '<span class="black-mark" title="' + blackStatus(q) + '">黒化</span>' : "") + '</span><b>' + q.points + '点</b></div>').join("");
    $("log").innerHTML = state.history.length ? state.history.map(s => '<li>' + s + '</li>').join("") : "<li>まだ勝負していません。</li>";
    const controls = $("controls");
    if (state.spectator && state.phase !== "finish") {
        controls.innerHTML = '<div class="auto-progress" role="status">' + (state.paused ? "" : "<i></i>") + (state.paused ? "観戦一時停止中" : state.phase === "result" ? "次のラウンドへ…" : "CPU対戦を自動進行中…") + '</div>'
    } else if (state.phase === "bet") {
        controls.innerHTML = '<div class="stake" aria-label="参加料">' + [1, 2, 3].map(n => '<button data-stake="' + n + '" class="' + (n === state.stake ? "active" : "") + '" ' + (n > maxStake() ? "disabled" : "") + '>' + n + '点</button>').join("") + '</div><button class="primary" id="dealBtn">おやつを賭ける</button>';
        controls.querySelectorAll("[data-stake]").forEach(b => b.onclick = () => {
            state.stake = +b.dataset.stake;
            render()
        });
        $("dealBtn").onclick = startRound;
        if (state.skillsEnabled && p.name === "战虎" && p.uses && state.stake >= 3) {
            controls.insertAdjacentHTML("beforeend", '<label><input type="checkbox" id="riskDeclare" ' + (p.riskDeclared ? "checked" : "") + '> 闘志の賭けを宣言</label>');
            $("riskDeclare").onchange = e => {
                p.riskDeclared = e.target.checked
            }
        }
        const targets = readTargets(p);
        if (targets.length) {
            controls.insertAdjacentHTML?.("beforeend", targets.map(q => '<button class="ghost ability-button" data-read="' + q.i + '">看破：' + q.name + '</button>').join(""));
            controls.querySelectorAll("[data-read]").forEach(b => b.onclick = () => {
                if (readHand(p, state.players[+b.dataset.read])) render()
            })
        }
    } else if (state.phase === "draw") {
        controls.innerHTML = '<button class="primary" id="revealBtn">' + (state.selected.size ? (state.skillsEnabled && SKILLS[p.name].canExtraDraw && p.uses > 0 ? "交換する" : "交換して公開準備") : "交換せず公開準備") + '</button><button class="ghost" id="resetSelect">選択解除</button>' + (canPeek(p) ? '<button class="ghost ability-button" id="peekBtn">幻術で山札を見る（残り' + p.uses + '回）</button>' : "");
        if (state.skillsEnabled && p.name === "大发") controls.innerHTML += '<label><input id="declareTwo" type="checkbox" ' + (p.declaredTwo ? "checked" : "") + '> 2枚交換を宣言</label>';
        if (state.skillsEnabled && SKILLS[p.name].pre && tacticEligible(p)) controls.innerHTML += '<button id="preTactic" class="ghost">' + SKILLS[p.name].name + 'を宣言</button>';
        if (p.name === "美美" && state.peekCards.length === 3) controls.innerHTML += ["012", "021", "102", "120", "201", "210"].map(k => '<button class="ghost" data-order="' + k + '">順：' + [...k].map(n => (RANKS[state.peekCards[n].r] || state.peekCards[n].r) + state.peekCards[n].s).join(" → ") + '</button>').join("");
        if (topTwoEligible(p) && state.selected.size && state.pile.length >= state.selected.size + 1) {
            const a = state.pile.slice(-state.selected.size - 1).slice(0, 2).reverse();
            controls.innerHTML += a.map((c, i) => '<button class="ghost" data-topchoice="' + i + '">最後の交換：' + (RANKS[c.r] || c.r) + c.s + '</button>').join("")
        }
        if (canAttract(p)) controls.innerHTML += '<button class="ghost ability-button" id="attractBtn" ' + (!state.selected.size ? "disabled" : "") + '>混沌の切り札で交換（残り' + p.uses + '回）</button>';
        $("revealBtn").onclick = () => drawAndReveal(false);
        if ($("declareTwo")) $("declareTwo").onchange = e => {
            p.declaredTwo = e.target.checked
        };
        if ($("preTactic")) $("preTactic").onclick = () => {
            if (activateTactic(p)) {
                render();
                playPendingCutins()
            }
        };
        controls.querySelectorAll("[data-order]").forEach(b => b.onclick = () => {
            const a = [...b.dataset.order].map(i => state.peekCards[i]);
            state.pile.splice(-3, 3, ...a.slice().reverse());
            state.peekCards = a;
            render()
        });
        controls.querySelectorAll("[data-topchoice]").forEach(b => b.onclick = () => drawAndReveal(false, +b.dataset.topchoice));
        if (canAttract(p)) $("attractBtn").onclick = () => drawAndReveal(true);
        $("resetSelect").onclick = () => {
            state.selected.clear();
            render()
        };
        if (canPeek(p)) $("peekBtn").onclick = usePeek
    } else if (state.phase === "extraOffer") {
        controls.innerHTML = '<button class="primary" id="extraBtn">もう一度交換（残り' + p.uses + '回）</button><button class="ghost" id="declineBtn">この手札で公開準備</button>';
        $("extraBtn").onclick = beginExtra;
        $("declineBtn").onclick = declineExtra
    } else if (state.phase === "extraDraw") {
        controls.innerHTML = '<button class="primary" id="extraConfirm" ' + (!state.selected.size ? "disabled" : "") + '>再交換して公開準備</button><button class="ghost" id="extraCancel">戻る</button>';
        $("extraConfirm").onclick = finishExtra;
        $("extraCancel").onclick = cancelExtra
    } else if (state.phase === "tactic") {
        const trade = SKILLS[p.name].tactic === "trade",
            recycle = SKILLS[p.name].tactic === "recycle";
        controls.innerHTML = '<button class="ghost" id="skipTactic">使わず進む</button>' + (trade ? state.players.filter(q => q !== p && q.active).map(q => '<button class="primary" data-trade="' + q.i + '" ' + (!state.selected.size ? 'disabled' : '') + '>' + q.name + ' と交換</button>').join("") : recycle ? pokerReclaimCards().map((c, i) => '<button class="ghost" data-reclaim="' + i + '" ' + (!state.selected.size ? "disabled" : "") + '>回収 ' + (RANKS[c.r] || c.r) + c.s + '</button>').join("") : '<button class="primary" id="useTactic">' + SKILLS[p.name].name + '（残り' + p.uses + '回）</button>');
        $("skipTactic").onclick = () => finishTactic(false);
        if (!trade && !recycle) $("useTactic").onclick = () => finishTactic(true);
        controls.querySelectorAll("[data-trade]").forEach(b => b.onclick = () => finishTactic(true, state.players[+b.dataset.trade]));
        controls.querySelectorAll("[data-reclaim]").forEach(b => b.onclick = () => finishTactic(true, +b.dataset.reclaim))
    } else if (state.phase === "raise") {
        controls.innerHTML = '<button class="ghost" id="checkRaise">追加なし</button>' + [1, 2, 3].map(n => '<button class="primary" data-raise="' + n + '" ' + (n > raiseLimit(p) ? 'disabled' : '') + '>レイズ +' + n + '点</button>').join("");
        $("checkRaise").onclick = () => resolveRaise(0);
        controls.querySelectorAll("[data-raise]").forEach(b => b.onclick = () => resolveRaise(+b.dataset.raise))
    } else if (["showdown", "revealed", "award"].includes(state.phase)) {
        const label = state.phase === "showdown" ? "カードを出しています…" : state.phase === "revealed" ? "勝者を判定しています…" : "固有スキルの処理を準備しています…";
        controls.innerHTML = '<div class="auto-progress" role="status"><i></i>' + label + '</div>'
    } else if (state.phase === "result") {
        controls.innerHTML = '<button class="primary" id="nextBtn">' + (shouldFinish() ? "最終結果を見る" : "次のラウンドへ") + '</button>';
        $("nextBtn").onclick = nextRound
    } else {
        controls.innerHTML = '<button class="primary" id="againBtn">もう一度遊ぶ</button><button class="ghost" id="homeBtn">タイトルへ</button>';
        $("againBtn").onclick = () => newGame(state.spectator ? state.players.map(p => p.name) : null);
        $("homeBtn").onclick = goHome
    }
    if (isSelecting()) $("hand").querySelectorAll("[data-card]").forEach(b => b.onclick = () => {
        const i = +b.dataset.card;
        if (state.selected.has(i)) state.selected.delete(i);
        else if (state.phase === "tactic") {
            state.selected.clear();
            state.selected.add(i)
        } else if (state.selected.size < drawLimitFor(p)) state.selected.add(i);
        render();
        $("hand").querySelector('[data-card="' + i + '"]')?.focus()
    })
}

function goHome() {
    clearPhaseTimer();
    clearCutins();
    $("gameScreen").classList.add("hidden");
    $("titleScreen").classList.remove("hidden");
    state = null;
    updateSelection()
}
if (!globalThis.POKER_BATCH) {
    $("skillMode").onchange = updateSelection;
    $("playMode").onchange = updateSelection;
    $("pokerPartner").onchange = updateSelection;
    $("pokerBonds").onchange = updateSelection;
    $("randomSeats").onclick = () => {
        if (isSpectatorSetup()) {
            spectatorSeats = [];
            spectatorPreview = selectedCharacter
        } else {
            const pool = rosterPool();
            selectedCharacter = pool[Math.floor(Math.random() * pool.length)]
        }
        if ($("pokerSearch")) $("pokerSearch").value = "";
        updateSelection()
    };
    if ($("pokerHumanMode")) $("pokerHumanMode").onclick = () => {
        $("playMode").value = "play";
        updateSelection()
    };
    if ($("pokerWatchMode")) $("pokerWatchMode").onclick = () => {
        $("playMode").value = "spectate";
        spectatorPreview = spectatorSeats.at(-1) || selectedCharacter;
        updateSelection()
    };
    if ($("pokerSearch")) $("pokerSearch").oninput = updateSelection;
    if ($("pokerRandomPlayer")) $("pokerRandomPlayer").onchange = updateSelection;
    updateSelection();
    $("pauseBtn").onclick = () => {
        if (!state?.spectator || state.phase === "finish") return;
        state.paused = !state.paused;
        render()
    };
    $("spectatorSpeed").onchange = () => {
        if (state?.spectator) {
            state.speed = [1, 2, 4].includes(+$("spectatorSpeed").value) ? +$("spectatorSpeed").value : 1
        }
    };
    $("cutinNext").onclick = advanceCutin;
    $("cutinSkip").onclick = clearCutins;
    $("cutinDialog").addEventListener("cancel", e => {
        e.preventDefault();
        clearCutins()
    });
    $("rulesBtn").onclick = $("titleRules").onclick = () => {
        gameSetPaused("rules", true);
        $("rules").showModal()
    };
    $("closeRules").onclick = () => $("rules").close();
    $("rules").addEventListener("close", () => gameSetPaused("rules", false));
    $("startBtn").onclick = () => newGame();
    $("backBtn").onclick = () => {
        if (state.phase === "finish") goHome();
        else $("confirmExit").showModal()
    };
    $("cancelExit").onclick = () => $("confirmExit").close();
    $("exitBtn").onclick = () => {
        $("confirmExit").close();
        goHome()
    };
}
// キャラ解放ページから戻った時と別タブで進行を更新した時に選択画面を再描画。
if (globalThis.DeerProgress && globalThis.addEventListener) {
    const refreshRoster = () => {
        if (!$("titleScreen").classList.contains("hidden")) updateSelection()
    };
    globalThis.addEventListener("pageshow", refreshRoster);
    globalThis.addEventListener("storage", refreshRoster)
}