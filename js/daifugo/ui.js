"use strict";
// 大富豪の画面操作と演出キュー。ゲームエンジンとは独立。
const $df = id => document.getElementById(id),
    iconDF = n => gamePortraitPath(n);
let dfGame = null,
    watch = false,
    chosen = NAMES[0],
    watchSeats = [],
    preview = NAMES[0],
    selected = new Set(),
    dfTimer = null,
    cutTimer = null,
    paused = false,
    cutQueue = [],
    cutActive = false,
    cutTotal = 0;
let local = false,
    localSeats = rosterPool().slice(0, 2),
    localCount = 2,
    localViewer = null;
const isDFHuman = i => !watch && (local ? i < localCount : i === 0);
const rankText = r => DF_LABEL[r] || r;
const faceDF = {
    11: "j",
    12: "q",
    13: "k",
    15: "joker"
};
const isRed = c => c.s === "♥" || c.s === "♦";

function namesShuffle(names) {
    const a = [...names];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

function portrait(name) {
    return '<img src="' + iconDF(name) + '" alt="" draggable="false">'
}

function dfSize() {
    return +$df("playerCount").value === 4 ? 4 : 5
}

function drawSetup() {
    setGamePortraitPlayers();
    chosen = rosterOne(chosen);
    preview = rosterOne(preview);
    watchSeats = rosterSeats(watchSeats);
    localSeats = rosterSeats(localSeats);
    $df("humanMode").classList.toggle("mode-active", !watch && !local);
    $df("watchMode").classList.toggle("mode-active", watch);
    $df("localMode").classList.toggle("mode-active", local);
    const multi = watch || local,
        seats = local ? localSeats : watchSeats;
    const randomLabel = $df("dfRandomPlayer")?.closest?.("label");
    if (randomLabel) randomLabel.hidden = watch || local;
    $df("selectionText").textContent = local ? "2〜" + dfSize() + "組のプレイヤーを選択（" + localSeats.length + "組選択中・空席CPU）" : watch ? "観戦する神獣 " + watchSeats.length + "/" + dfSize() + "組（空席は設定に従って抽選）" : "使用する神獣を1組選んでください。";
    $df("startDf").textContent = local ? "ローカル対戦を始める" : watch ? "CPU対戦を観戦する ♣" : "大富豪で遊ぶ ♠";
    $df("startDf").disabled = local && localSeats.length < 2;
    const filter = $df("characterSearch").value.trim().toLowerCase();
    if (typeof takeSelectionPreview === "function") takeSelectionPreview("dfCharacters", "dfPreview");
    $df("dfCharacters").innerHTML = rosterCharacters().filter(c => c.name.toLowerCase().includes(filter) || c.icon.toLowerCase().includes(filter)).map(c => {
        if (!rosterAllowed(c.name)) return rosterLockedButton(c.name);
        const seat = seats.indexOf(c.name),
            active = multi ? seat >= 0 : chosen === c.name;
        return '<button type="button" class="character-option' + (active ? ' selected' : '') + '" aria-pressed="' + active + '" data-name="' + c.name + '" style="--accent:' + c.color + '">' + (multi && active ? '<span class="seat-number">' + (seat + 1) + '</span>' : '') + portrait(c.name) + '<span>' + c.name + '</span></button>'
    }).join("");
    $df("dfCharacters").querySelectorAll("button").forEach(b => b.onclick = () => {
        const n = b.dataset.name;
        if (!rosterAllowed(n)) return;
        preview = n;
        if (local) {
            if (localSeats.includes(n)) localSeats = localSeats.filter(x => x !== n);
            else if (localSeats.length < dfSize()) localSeats.push(n)
        } else if (watch) {
            if (watchSeats.includes(n)) watchSeats = watchSeats.filter(x => x !== n);
            else if (watchSeats.length < dfSize()) watchSeats.push(n)
        } else chosen = n;
        drawSetup()
    });
    const skill = DF_SKILLS[preview];
    $df("dfPreview").innerHTML = '<div><strong>' + preview + ' · ' + skill.name + (!$df("optSkills").checked ? '（無効）' : '') + '</strong><small>' + skill.desc + '　' + skillLimitLabel(skill) + '。</small></div>' + bondPreview(preview, "df");
    if (typeof placeSelectionPreview === "function") placeSelectionPreview("dfCharacters", "dfPreview", preview, 1);
    renderBondSetup($df("dfBondSetup"), multi ? seats : $df("dfRandomPlayer").checked ? [] : [chosen], dfSize(), $df("optSkills").checked && $df("optBonds").checked, $df("dfPartner").checked)
}

function dfOptions() {
    return {
        rounds: +$df("roundCount").value,
        run: !!$df("optRun")?.checked,
        joker: $df("optJoker").checked,
        eight: $df("optEight").checked,
        revolution: $df("optRevolution").checked,
        seven: $df("optSeven").checked,
        ten: $df("optTen").checked,
        back: $df("optBack").checked,
        spade: $df("optSpade").checked,
        exchange: $df("optExchange").checked,
        fall: $df("optFall").checked,
        skills: $df("optSkills").checked,
        bonds: !!$df("optBonds")?.checked
    }
}

function cancelTimers() {
    localViewer = null;
    gameClearTimeout(dfTimer);
    gameClearTimeout(cutTimer);
    dfTimer = cutTimer = null;
    cutQueue = [];
    cutActive = false;
    closeGameCutin($df("dfCutin"));
    hideRuleFlash($df, "df")
}

function startDF(fixed = null) {
    localSeats = rosterSeats(localSeats);
    watchSeats = rosterSeats(watchSeats);
    if (local && !fixed && localSeats.length < 2) return;
    cancelTimers();
    if (local && !fixed) localCount = localSeats.length;
    const size = fixed ? fixed.length : dfSize(),
        seats = fixed || (local ? localSeats.slice(0, size) : watch ? watchSeats.slice(0, size) : [randomPlayerChoice("dfRandomPlayer", chosen)]);
    if (!fixed && $df("optSkills").checked && $df("optBonds")?.checked && $df("dfPartner")?.checked) includeBondPartner(seats, size);
    const names = rosterMatchSeats(seats, size);
    dfGame = new Daifugo(names, dfOptions());
    globalThis.DeerProgress?.begin(dfGame, "df", !watch);
    paused = false;
    selected.clear();
    $df("dfSetup").classList.add("hidden");
    $df("dfGame").classList.remove("hidden");
    $df("dfSpeed").value = "1";
    updateDF()
}

function closeDF() {
    cancelTimers();
    dfGame = null;
    selected.clear();
    $df("dfGame").classList.add("hidden");
    $df("dfSetup").classList.remove("hidden");
    drawSetup()
}

function cardHtmlDF(card, interactive = false) {
    const isJ = card.r === 15,
        r = rankText(card.r),
        face = faceDF[card.r],
        cls = "df-card" + (selected.has(card.id) && interactive ? " selected" : "") + (isRed(card) ? " red" : "") + (isJ ? " joker" : "");
    const body = face ? '<img src="' + cardArtPath(face) + '" alt="" draggable="false">' : '<span class="middle"><b>' + r + '</b>' + card.s + '</span>';
    const corner = isJ ? "★<br>JOKER" : r + "<br>" + card.s;
    return '<' + (interactive ? 'button type="button"' : 'div') + ' class="' + cls + '"' + (interactive ? ' data-card="' + card.id + '" aria-pressed="' + selected.has(card.id) + '"' : '') + ' aria-label="' + dfLabel(card) + '"><span class="corner">' + corner + '</span>' + body + '<span class="corner lower">' + corner + '</span></' + (interactive ? 'button' : 'div') + '>'
}

function pRank(p) {
    return dfGame.rankName(p.i)
}

function previousRank(p) {
    const i = dfGame.previousOrder?.indexOf(p.i);
    return i >= 0 ? dfGame.rankNames[i] : null
}

function seatHtml(p) {
    const g = dfGame;
    const status = pRank(p) || (g.phase !== "result" && g.turn === p.i ? "手番" : g.passed.has(p.i) ? "パス" : previousRank(p) || "待機");
    const backs = Array.from({
        length: Math.min(9, p.hand.length)
    }, () => '<span class="deer-back-wrap"><img class="df-back" src="assets/cards/back.webp" alt=""></span>').join("");
    return '<div class="df-seat' + (g.turn === p.i && g.phase !== "result" ? ' active' : '') + (g.passed.has(p.i) ? ' passed' : '') + '"><div class="personrow">' + portrait(p.name) + p.name + '</div><div class="seattitle">' + status + '</div><div class="df-seat-count">' + p.hand.length + '<small style="font-size:11px"> 枚</small></div><div class="df-back-row">' + backs + '</div></div>'
}

function currentSelection() {
    return dfGame.player.hand.filter(c => selected.has(c.id))
}

function humanTurn() {
    return dfGame && isDFHuman(dfGame.turn) && (!local || localViewer === dfGame.turn) && !paused && !cutActive && (["play", "choose", "exchange", "stop8"].includes(dfGame.phase))
}

function setControls() {
    const g = dfGame;
    if (!g) return;
    setGamePortraitPlayers(g.players);
    const c = $df("dfControls"),
        prompt = $df("dfPrompt");
    if (g.phase === "result") {
        c.innerHTML = g.finished ? '<button class="primary" id="dfReplay">同じメンバーで再戦</button><button class="ghost" id="dfToTitle">タイトルへ</button>' : watch ? '<button class="primary" id="dfNext">次の局へ</button>' : '<button class="primary" id="dfNext">次の局へ</button>';
        prompt.textContent = g.finished ? "すべての局が終了しました。" : watch ? "次の局へ自動で進みます。" : "次局では設定に応じて階級交換を行います。";
        if ($df("dfNext")) $df("dfNext").onclick = () => {
            cancelTimers();
            selected.clear();
            g.nextRound();
            updateDF()
        };
        if ($df("dfReplay")) $df("dfReplay").onclick = () => startDF(g.players.map(p => p.name));
        if ($df("dfToTitle")) $df("dfToTitle").onclick = closeDF;
        return
    }
    if (local && isDFHuman(g.turn) && localViewer !== g.turn && !paused && !cutActive) {
        c.innerHTML = '<button class="primary" id="dfReveal">手札を表示する</button>';
        prompt.textContent = g.player.name + " の担当者に端末を渡してください。";
        $df("dfReveal").onclick = () => {
            localViewer = g.turn;
            selected.clear();
            renderDF()
        };
        return
    }
    if (!humanTurn()) {
        c.innerHTML = '<span class="small" style="color:#e7e8ce">' + (paused ? "一時停止中" : cutActive ? "演出中…" : "CPUの手番を自動進行中…") + '</span>';
        prompt.textContent = g.phase === "stop8" ? "8切りへの反応確認中" : g.phase === "exchange" ? g.player.name + " が交換する札を選んでいます。" : g.phase === "choose" ? g.player.name + " が札を選んでいます。" : g.player.name + " の番です。";
        return
    }
    const cs = currentSelection();
    if (g.phase === "exchange") {
        const e = g.exchangePending;
        c.innerHTML = '<button class="primary" id="dfExchange" ' + (cs.length === e.count ? '' : 'disabled') + '>交換する（' + cs.length + '/' + e.count + '枚）</button><button class="ghost" id="dfReset">選択解除</button>';
        prompt.textContent = g.players[e.low].name + ' に渡す札を' + e.count + '枚選んでください。相手からは原則最強札を受け取ります。';
        $df("dfExchange").onclick = () => {
            if (g.chooseExchange(currentSelection())) {
                selected.clear();
                updateDF()
            }
        }
    } else if (g.phase === "stop8") {
        c.innerHTML = '<button class="primary" id="dfStop8" ' + (g.canStop8(cs) ? '' : 'disabled') + '>4止めを発動（' + cs.length + '枚）</button><button class="ghost" id="dfDecline8">8切りを通す</button><button class="ghost" id="dfReset">選択解除</button>';
        prompt.textContent = g.player.hand.some(c => c.r === 4) ? "8切りへの反応。実物の4を1〜2枚選択して止める、または使わずに進む。" : "実物の4がないため4止めは使えません。8切りを通してください。";
        $df("dfStop8").onclick = () => {
            if (g.decideStop8(currentSelection())) {
                selected.clear();
                updateDF()
            }
        };
        $df("dfDecline8").onclick = () => {
            if (g.decideStop8()) {
                selected.clear();
                updateDF()
            }
        };
    } else if (g.phase === "choose") {
        c.innerHTML = '<button id="dfConfirm" class="primary" ' + (cs.length === g.pending.count ? '' : 'disabled') + '>' + (g.pending.kind === "send" ? "渡す" : "捨てる") + '（' + cs.length + '/' + g.pending.count + '）</button><button id="dfReset" class="ghost">選択解除</button>';
        prompt.textContent = (g.pending.skill ? "固有スキル：" : g.pending.kind === "send" ? "7渡し：" : "10捨て：") + (g.pending.kind === "send" ? g.players[g.pending.target].name + " に渡す" : "捨てる") + "札を " + g.pending.count + "枚 選んでください。";
        $df("dfConfirm").onclick = () => {
            if (g.choose(currentSelection())) {
                selected.clear();
                updateDF()
            }
        }
    } else {
        const legal = g.canPlay(cs),
            moves = g.moves(),
            sk = g.skill(g.player),
            active = g.player.uses && sk.when === "active";
        c.innerHTML = '<button class="primary" id="dfPlay" ' + (legal ? '' : 'disabled') + '>カードを出す' + (cs.length ? '（' + cs.length + '枚）' : '') + '</button><button class="ghost" id="dfPass" ' + (g.field && !(g.demand?.seat === g.turn && moves.length) ? '' : 'disabled') + '>パス</button><button class="ghost" id="dfHint" ' + (moves.length ? '' : 'disabled') + '>出せる札</button><button class="ghost" id="dfReset">選択解除</button>';
        if (active) c.innerHTML += '<button class="ghost skill-action" id="dfActivate" ' + (g.canActivate(cs) ? '' : 'disabled') + '>✦ ' + sk.name + (sk.effect === "recycle" && g.recycleCards().length ? "（回収 " + dfLabel(g.recycleCards()[0]) + "）" : "") + (g.player.activeUsed ? '（手番内使用済）' : '') + '</button>';
        if (g.options.skills && g.secondaryChoices().length) {
            const p = g.player,
                label = p.name === "吐宝鼠" ? "宝珠 " + p.gems + "/3" : p.name === "壮壮" ? "4切り残り " + (p.secondaryBudget - p.secondaryUsed) + "回" : "規則改定 残り " + (p.secondaryBudget - p.secondaryUsed) + "回";
            const choices = g.secondaryChoices();
            if (p.name === "大发") {
                c.innerHTML += '<div class="secondary-actions"><strong>' + label + '</strong><select id="dfSecondaryChoice" aria-label="変更するローカルルール">' + choices.map(x => '<option value="' + x.id + '" ' + (g.canSecondary(x.id, cs) ? '' : 'disabled') + '>' + x.label + '</option>').join("") + '</select><button class="ghost skill-action" id="dfSecondaryApply">規則改定</button></div>';
                const input = $df("dfSecondaryChoice"),
                    btn = $df("dfSecondaryApply");
                const sync = () => {
                    btn.disabled = !g.canSecondary(input.value, currentSelection())
                };
                input.onchange = sync;
                sync();
                btn.onclick = () => {
                    if (g.activateSecondary(input.value, currentSelection())) {
                        selected.clear();
                        updateDF()
                    }
                };
            } else {
                c.innerHTML += '<div class="secondary-actions"><strong>' + label + '</strong>' + choices.map(x => '<button class="ghost skill-action" id="dfSecondary-' + x.id + '" ' + (g.canSecondary(x.id, cs) ? '' : 'disabled') + '>' + x.label + '</button>').join("") + '</div>';
                for (const x of choices) $df("dfSecondary-" + x.id).onclick = () => {
                    if (g.activateSecondary(x.id, currentSelection())) {
                        selected.clear();
                        updateDF()
                    }
                };
            }
        }
        if (active) $df("dfActivate").onclick = () => {
            if (sk.effect === "peek" && typeof dfChoosePeek === "function") {
                dfChoosePeek(g);
                return
            }
            if (sk.effect === "bomb") {
                dfChooseBomb(g);
                return
            }
            if (g.player.name === "黄四" && sk.effect === "trick") {
                dfChooseTrade(g);
                return
            }
            if (g.activate(currentSelection())) {
                selected.clear();
                updateDF()
            }
        };
        prompt.textContent = cs.length ? (legal ? "この組み合わせを出せます。" : "場と同じ種類・枚数で、より強い札を選んでください。") : moves.length ? "カードを選んで出してください。" : "出せる札がありません。パスしてください。";
        if (active) {
            if (!moves.length && !cs.length) prompt.textContent = "通常の出せる札がありません。";
            prompt.textContent += "　任意発動：" + sk.desc;
        }
        $df("dfPlay").onclick = () => {
            if (g.play(currentSelection())) {
                selected.clear();
                updateDF()
            }
        };
        $df("dfPass").onclick = () => {
            if (g.pass()) {
                selected.clear();
                updateDF()
            }
        };
        $df("dfHint").onclick = () => {
            selected = new Set((g.chooseMove() || []).map(c => c.id));
            renderDF()
        }
    }
    $df("dfReset").onclick = () => {
        selected.clear();
        renderDF()
    };
    if (local) {
        c.insertAdjacentHTML("beforeend", '<button class="ghost" id="dfHide">手札を隠す</button>');
        $df("dfHide").onclick = () => {
            localViewer = null;
            selected.clear();
            renderDF()
        }
    }
}

function renderDF() {
    globalThis.PlaySupport?.schedule("daifugo", () => dfGame, () => !!(humanTurn()), () => [...selected]);
    const g = dfGame;
    if (!g) return;
    setGamePortraitPlayers(g.players, g.round);
    renderTableSkillStates($df("dfSkillStatus"), g.players, "df", g.round, g.options.skills);
    if (local && (localViewer !== g.turn || g.phase === "result" || !isDFHuman(g.turn))) {
        localViewer = null;
        selected.clear()
    }
    $df("dfFieldCards").classList.remove("cards-just-played");
    $df("dfGame").classList.toggle("watch-mode", watch);
    $df("roundText").textContent = "第" + g.round + " / " + g.options.rounds + "局 · " + g.size + "人 · " + (local ? "ローカル対戦" : watch ? "CPU観戦" : "自分で遊ぶ") + " · " + (g.options.skills ? "神獣バトル" : "クラシック");
    $df("dfProgress").style.width = 100 * g.round / g.options.rounds + "%";
    $df("pauseDf").textContent = paused ? "再開" : "一時停止";
    $df("pauseDf").setAttribute("aria-pressed", paused);
    const table = $df("dfTable");
    table.classList.toggle("revolution-mode", g.revolution);
    table.classList.toggle("back-mode", g.back);
    table.classList.toggle("reversed-mode", g.reversed);
    const ruleState = $df("dfRuleState"),
        status = g.revolution && g.back ? "革命 ＋ 11バック（相殺）" : g.revolution ? "革命中" : g.back ? "11バック中" : "通常ルール";
    ruleState.className = "rule-state " + (g.revolution ? "state-revolution" : g.back ? "state-back" : "state-normal");
    ruleState.innerHTML = '<strong>' + status + '</strong><span>' + (g.reversed ? "逆順：2 → A → K → … → 3" : "通常：3 → 4 → … → K → A → 2") + '</span>' + (g.lock ? '<b class="rule-lock-pill">' + g.lock + ' 縛り中</b>' : '') + (g.direction < 0 ? '<b class="rule-lock-pill">↶ 逆回り</b>' : '<b class="rule-lock-pill">↻ 時計回り</b>') + (g.demand ? '<b class="rule-lock-pill">数字指定：' + (g.demand.global ? "連続数字・次は " + (g.demandRank() === null ? "パス" : DF_LABEL[g.demandRank()] || g.demandRank()) + "（8切り無効）" : DF_LABEL[g.demand.rank] || g.demand.rank) + '</b>' : '') + Object.keys(g.baseRules).map(k => '<b class="round-rule-pill' + (g.options[k] !== g.baseRules[k] ? ' changed' : '') + '">' + DF_RULE_LABEL[k] + ' ' + (g.options[k] ? 'ON' : 'OFF') + '</b>').join("") + (g.player.flip ? '<b class="rule-lock-pill">手番者のみ強弱反転</b>' : '');
    const others = watch || local ? g.players : g.players.slice(1);
    $df("dfOpponents").style.gridTemplateColumns = "repeat(" + others.length + ",minmax(0,1fr))";
    $df("dfOpponents").innerHTML = others.map(seatHtml).join("");
    $df("turnText").textContent = g.phase === "result" ? (g.finished ? "最終結果" : "第" + g.round + "局の結果") : g.phase === "stop8" ? "8切り · 反応を確認中" : g.phase === "exchange" ? "第" + g.round + "局 · 階級交換" : g.player.name + " の番" + (g.phase === "choose" ? " · 追加操作" : "");
    if (g.phase !== "result" && typeof turnPortrait === "function") $df("turnText").innerHTML = turnPortrait(g.player.name, g.phase === "stop8" ? "4止めを確認" : g.phase === "exchange" ? "階級交換" : g.phase === "choose" ? "追加操作" : "の番");
    if (g.phase === "result") {
        const max = Math.max(...g.players.map(p => p.points)),
            winners = g.players.filter(p => p.points === max).map(p => p.name);
        $df("dfFieldCards").innerHTML = '<div class="df-result">' + (g.finished ? '<div class="df-champion">優勝：' + winners.join("・") + '</div>' : '') + g.finish.map((i, r) => {
            const p = g.players[i];
            return '<div class="df-result-row"><span class="class-name">' + g.rankNames[r] + '</span>' + portrait(p.name) + p.name + '<b>+' + (g.size - 1 - r + p.bonusPoints) + '点</b></div>'
        }).join("") + '</div>';
        if (typeof compactRoundRanking === "function") $df("dfFieldCards").innerHTML = (g.finished ? victoryPortraits(g.players.filter(p => p.points === Math.max(...g.players.map(q => q.points))).map(p => p.name), "総合優勝！") + '<div class="round-result-label">最終局1位：' + g.players[g.finish[0]].name + '</div>' : victoryPortraits([g.players[g.finish[0]].name], "第" + g.round + "局 勝利！")) + $df("dfFieldCards").innerHTML + compactRoundRanking(g.players);
        $df("fieldNote").textContent = g.finished ? "合計得点で順位を決定しました。" : "上がり順に階級が決まりました。"
    } else if (g.phase === "exchange") {
        const e = g.exchangePending,
            a = g.players[e.high],
            b = g.players[e.low];
        $df("dfFieldCards").innerHTML = '<div class="df-exchange-panel"><div>' + portrait(a.name) + '<b>' + a.name + '</b><small>' + previousRank(a) + '</small></div><div class="df-exchange-arrow">⇄<small>' + e.count + '枚交換</small></div><div>' + portrait(b.name) + '<b>' + b.name + '</b><small>' + previousRank(b) + '</small></div></div>';
        $df("fieldNote").textContent = "上位が渡す札を選択 ⇄ 下位は原則最強札を渡す。"
    } else {
        $df("dfFieldCards").innerHTML = g.field ? g.field.cards.map(c => cardHtmlDF(c)).join("") : '<div class="field-empty">場にカードがありません</div>';
        $df("fieldNote").textContent = g.field ? g.players[g.field.player].name + " が出した " + g.field.count + "枚" + (g.field.kind === "run" ? "（階段）" : "") + (g.field.jokerSingle ? "（ジョーカー扱い）" : g.field.joker ? "（JOKER → " + rankText(g.field.jokerRank ?? g.field.rank) + "）" : "") : "好きな数字・枚数で出せます。";
        if (g.lock) $df("fieldNote").textContent += " · " + g.lock + " 縛り中"
    }
    $df("dfCpus").classList.toggle("hidden", !watch);
    $df("dfMyZone").classList.toggle("hidden", watch);
    if (watch) $df("dfCpus").innerHTML = g.players.map(p => '<div class="df-watch-hand' + (p.i === g.turn && g.phase !== "result" ? ' active' : '') + '"><div class="personrow">' + portrait(p.name) + '<span>' + p.name + '<small>' + (pRank(p) || previousRank(p) || '残り') + ' · ' + p.hand.length + '枚</small></span></div><div class="df-hand">' + (p.hand.length ? p.hand.map(c => cardHtmlDF(c)).join("") : '<span class="df-nocard">' + (pRank(p) || '上がり') + '</span>') + '</div></div>').join("");
    else if (local && localViewer === null) {
        $df("myHeader").textContent = g.phase === "result" ? "勝負終了" : isDFHuman(g.turn) ? g.player.name + " の手番" : "CPUの手番";
        $df("dfHand").innerHTML = '<div class="handoff-cover">🔒 手札は非公開です</div>'
    } else {
        const p = g.players[local ? localViewer : 0];
        $df("myHeader").innerHTML = '<div class="personrow">' + portrait(p.name) + p.name + '</div><span class="small" style="color:#f3dfae">' + (pRank(p) || "手札 " + p.hand.length + "枚") + '</span>';
        $df("dfHand").innerHTML = p.hand.length ? p.hand.map(c => cardHtmlDF(c, humanTurn())).join("") : '<div class="df-nocard">上がりました！</div>';
        $df("dfHand").querySelectorAll("button").forEach(b => b.onclick = () => {
            const id = b.dataset.card;
            if (g.phase === "choose" && g.pending.protectedIds?.includes(id)) return;
            if (g.phase === "stop8" && !g.player.hand.some(c => c.id === id && c.r === 4)) return;
            if (selected.has(id)) selected.delete(id);
            else if (selected.size < (g.phase === "stop8" ? 2 : g.phase === "choose" ? g.pending.count : g.phase === "exchange" ? g.exchangePending.count : (g.options.run || g.field?.kind === "run" ? 13 : 4))) selected.add(id);
            renderDF();
            $df("dfHand").querySelector('[data-card="' + id + '"]')?.focus()
        })
    }
    $df("dfScores").innerHTML = gameRanking(g.players, p => pRank(p) || "残り " + p.hand.length + "枚");
    $df("dfSkillList").innerHTML = gameSkillList(g.players, DF_SKILLS, g.options.skills) + gameBondSummary(g.players, "df");
    renderBondTable($df("dfBondStatus"), g.players, "df", g.options.skills && g.options.bonds);
    $df("dfSkillListEvents").innerHTML = gameSkillEvents(g.log, g.round);
    const intel = (local ? (localViewer === null ? null : g.players[localViewer]) : watch ? g.player : g.players[0])?.intel;
    $df("dfPromptIntel").classList.toggle("hidden", !intel);
    $df("dfPromptIntel").textContent = intel ? "看破 · " + intel.name + "： " + intel.cards.join("　") : "";
    $df("dfLog").innerHTML = g.log.slice(-70).reverse().map(e => '<li>第' + e.round + '局：' + e.message + '</li>').join("");
    const ranks = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
    if (g.reversed) ranks.reverse();
    if (g.options.joker) ranks.push("JOKER");
    $df("strengthList").textContent = ranks.join(" › ");
    setControls()
}
// Qボンバーの指定数字は公開情報のみ。札の選択は維持し、キャンセルで通常操作に戻る。
function dfChooseBomb(g) {
    if (!humanTurn() || !g.canActivate(currentSelection())) return;
    const c = $df("dfControls"),
        prompt = $df("dfPrompt");
    prompt.textContent = "Qボンバー：全員から捨てさせる数字を指定（各自の最後の1枚を保護）";
    c.innerHTML = '<div class="df-bomb-ranks">' + [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 2].map(n => '<button class="ghost" data-bomb-rank="' + n + '">' + (DF_LABEL[n] || n) + '</button>').join("") + '</div><button class="ghost" id="dfBombCancel">戻る</button>';
    c.querySelectorAll("[data-bomb-rank]").forEach(b => b.onclick = () => {
        if (dfGame === g && humanTurn() && g.activate(currentSelection(), +b.dataset.bombRank)) {
            selected.clear();
            updateDF()
        }
    });
    $df("dfBombCancel").onclick = renderDF;
}

function dfChooseTrade(g) {
    const d = $df("dfPeekDialog"),
        list = $df("dfPeekTargets"),
        cs = currentSelection();
    if (!humanTurn() || !g.canActivate(cs)) return;
    list.innerHTML = g.active.filter(q => q !== g.player && g.canActivate(cs, q.i)).map(q => '<button class="ghost" data-seat="' + q.i + '">' + portrait(q.name) + q.name + '</button>').join("");
    list.querySelectorAll("button").forEach(b => b.onclick = () => {
        if (dfGame === g && g.activate(cs, +b.dataset.seat)) {
            d.close();
            selected.clear();
            updateDF()
        }
    });
    $df("dfPeekCancel").onclick = () => d.close();
    d.showModal()
}

function dfChoosePeek(g) {
    const d = $df("dfPeekDialog"),
        list = $df("dfPeekTargets");
    if (!humanTurn() || !g.canActivate()) return;
    list.innerHTML = g.peekTargets().map(q => '<button type="button" class="ghost peek-target" data-seat="' + q.i + '">' + portrait(q.name) + '<span>' + q.name + ' · 手札 ' + q.hand.length + '枚</span></button>').join("");
    list.querySelectorAll("button").forEach(b => b.onclick = () => {
        if (dfGame === g && humanTurn() && g.activate([], +b.dataset.seat)) {
            d.close();
            selected.clear();
            updateDF()
        } else d.close()
    });
    $df("dfPeekCancel").onclick = () => d.close();
    d.showModal();
}

function scheduleDF() {
    if (globalThis.TutorialMode?.active) return;
    gameClearTimeout(dfTimer);
    dfTimer = null;
    const g = dfGame;
    if (!g || paused || cutActive || $df("dfRules").open) return;
    if (g.phase === "result") {
        if (watch && !g.finished) dfTimer = gameTimeout(() => {
            if (dfGame === g && !paused) {
                g.nextRound();
                selected.clear();
                updateDF()
            }
        }, 2200 / +$df("dfSpeed").value);
        return
    }
    if (isDFHuman(g.turn)) return;
    dfTimer = gameTimeout(() => {
        if (dfGame !== g || paused || cutActive) return;
        if (g.phase === "exchange") g.chooseExchange(g.chooseExchangeWeak());
        else if (g.phase === "stop8") g.cpuStop8();
        else if (g.phase === "choose") g.choose(g.chooseWeak());
        else if (g.phase === "play") {
            if (!g.tryCpuSkill()) {
                const cs = g.chooseMove();
                if (cs) g.play(cs);
                else g.pass()
            }
        }
        selected.clear();
        updateDF()
    }, (g.phase === "exchange" ? 1800 : 750) / +$df("dfSpeed").value)
}

function showNextCutin() {
    gameClearTimeout(cutTimer);
    cutTimer = null;
    hideRuleFlash($df, "df");
    if (!dfGame || !cutQueue.length) {
        cutActive = false;
        closeGameCutin($df("dfCutin"));
        renderDF();
        scheduleDF();
        return
    }
    cutActive = true;
    const e = cutQueue.shift(),
        p = dfGame.players[e.actor];
    globalThis.GameAudio?.se(isRuleEvent(e) ? "special" : "skill");
    if (isRuleEvent(e)) {
        closeGameCutin($df("dfCutin"));
        renderDF();
        const ms = showRuleFlash($df, "df", e, p);
        cutTimer = gameTimeout(showNextCutin, Math.max(450, ms / +$df("dfSpeed").value));
        return
    }
    gameCutin($df("dfCutin"), {
        portrait: $df("cutinImg"),
        character: $df("cutinCharacterDF"),
        title: $df("cutinName"),
        messages: $df("cutinMessage"),
        label: $df("cutinLabel"),
        count: $df("dfCutinCount"),
        next: $df("skipCutin")
    }, p.name, e.skill || "大貧民", e.message.split("：").slice(1).join("："), e.kind === "fall" ? "都落ち！" : "固有スキル発動", cutTotal - cutQueue.length, cutTotal);
    renderDF();
    cutTimer = gameTimeout(showNextCutin, Math.max(1400, 2800 / +$df("dfSpeed").value))
}

function updateDF() {
    if (!dfGame) return;
    const events = dfGame.events.splice(0);
    if (events.some(e => e.kind === "rule-finish")) globalThis.GameAudio?.se("win");
    else if (events.some(e => e.message.includes("パス"))) globalThis.GameAudio?.se("pass");
    else if (events.some(e => e.message.includes("： "))) globalThis.GameAudio?.se("card");
    const played = events.some(e => e.message.includes("： ") && !e.skill);
    cutQueue.push(...events.filter(e => isRuleEvent(e) ? $df("optEffects").checked : $df("optCutin").checked && (e.skill || e.kind === "fall")));
    if (!cutActive && cutQueue.length) {
        gameClearTimeout(dfTimer);
        cutTotal = cutQueue.length;
        showNextCutin()
    } else {
        renderDF();
        scheduleDF()
    }
    if (played) $df("dfFieldCards").classList.add("cards-just-played");
}
$df("humanMode").onclick = () => {
    watch = false;
    local = false;
    preview = chosen;
    drawSetup()
};
$df("watchMode").onclick = () => {
    watch = true;
    local = false;
    preview = watchSeats.at(-1) || chosen;
    drawSetup()
};
$df("localMode").onclick = () => {
    local = true;
    watch = false;
    preview = localSeats.at(-1) || chosen;
    drawSetup()
};
$df("randomBtn").onclick = () => {
    if (local) {
        localSeats = namesShuffle(rosterPool()).slice(0, 2);
        preview = localSeats[0]
    } else if (watch) {
        watchSeats = [];
        preview = chosen
    } else {
        chosen = namesShuffle(rosterPool())[0];
        preview = chosen
    }
    $df("characterSearch").value = "";
    drawSetup()
};
$df("playerCount").onchange = () => {
    watchSeats = watchSeats.slice(0, dfSize());
    localSeats = localSeats.slice(0, dfSize());
    drawSetup()
};
$df("characterSearch").oninput = drawSetup;
$df("optSkills").onchange = drawSetup;
$df("dfPartner").onchange = drawSetup;
$df("optBonds").onchange = drawSetup;
$df("startDf").onclick = () => startDF();
$df("dfFlashSkip").onclick = showNextCutin;
$df("skipCutin").onclick = showNextCutin;
$df("dfSkipAll").onclick = () => {
    cutQueue = [];
    showNextCutin()
};
$df("dfCutin").addEventListener("cancel", e => {
    e.preventDefault();
    cutQueue = [];
    showNextCutin()
});
$df("dfSpeed").onchange = () => scheduleDF();
$df("pauseDf").onclick = () => {
    paused = !paused;
    renderDF();
    scheduleDF()
};
$df("returnDf").onclick = () => {
    if (!dfGame || dfGame.finished || confirm("対戦を終了してタイトルへ戻りますか？")) closeDF()
};
$df("rulesBtn").onclick = () => {
    gameSetPaused("rules", true);
    $df("dfRules").showModal()
};
$df("closeDfRules").onclick = () => $df("dfRules").close();
$df("dfRules").addEventListener("close", () => gameSetPaused("rules", false));
drawSetup();
// キャラ解放ページから戻った時と別タブで進行を更新した時に選択画面を再描画。
if (globalThis.DeerProgress && globalThis.addEventListener) {
    const refreshRoster = () => {
        if (!$df("dfSetup").classList.contains("hidden")) drawSetup()
    };
    globalThis.addEventListener("pageshow", refreshRoster);
    globalThis.addEventListener("storage", refreshRoster)
}