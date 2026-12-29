"use strict";
const $7 = id => document.getElementById(id),
    s7Icon = n => gamePortraitPath(n);
const s7Face = {
        11: "j",
        12: "q",
        13: "k"
    },
    s7Red = s => s === "♥" || s === "♦",
    s7Number = n => S7_RANK[n] || n;
let sg = null,
    sWatch = false,
    sChosen = NAMES[0],
    sPreview = NAMES[0],
    sSeats = [],
    sSelected = null,
    sPaused = false,
    sTimer = null,
    sCutTimer = null,
    sQueue = [],
    sCutActive = false,
    sCutTotal = 0;
let sLocal = false,
    sLocalSeats = rosterPool().slice(0, 2),
    sLocalCount = 2,
    sViewer = null;
const sIsHuman = i => !sWatch && (sLocal ? i < sLocalCount : i === 0);
const sPortrait = n => '<img src="' + s7Icon(n) + '" alt="" draggable="false">';

function sSize() {
    return +$7("s7Size").value === 4 ? 4 : 5
}

function sShuffle(names) {
    const a = [...names];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

function sSetup() {
    setGamePortraitPlayers();
    sChosen = rosterOne(sChosen);
    sPreview = rosterOne(sPreview);
    sSeats = rosterSeats(sSeats);
    sLocalSeats = rosterSeats(sLocalSeats);
    $7("s7Human").classList.toggle("mode-active", !sWatch && !sLocal);
    $7("s7Watch").classList.toggle("mode-active", sWatch);
    $7("s7Local").classList.toggle("mode-active", sLocal);
    const multi = sWatch || sLocal,
        seats = sLocal ? sLocalSeats : sSeats;
    const randomLabel = $7("s7RandomPlayer")?.closest?.("label");
    if (randomLabel) randomLabel.hidden = sWatch || sLocal;
    $7("s7Start").textContent = sLocal ? "ローカル対戦を始める" : sWatch ? "CPU対戦を観戦する ♥" : "7並べで遊ぶ ♥";
    $7("s7Start").disabled = sLocal && sLocalSeats.length < 2;
    $7("s7Selection").textContent = sLocal ? "2〜" + sSize() + "組のプレイヤーを選択（" + sLocalSeats.length + "組選択中・空席CPU）" : sWatch ? "観戦する神獣 " + sSeats.length + "/" + sSize() + "組（空席は設定に従って抽選）" : "使用する神獣を1組選んでください。";
    const filter = $7("s7Search").value.trim().toLowerCase();
    if (typeof takeSelectionPreview === "function") takeSelectionPreview("s7Characters", "s7Preview");
    $7("s7Characters").innerHTML = rosterCharacters().filter(c => c.name.toLowerCase().includes(filter) || c.icon.toLowerCase().includes(filter)).map(c => {
        if (!rosterAllowed(c.name)) return rosterLockedButton(c.name);
        const seat = seats.indexOf(c.name),
            active = multi ? seat >= 0 : sChosen === c.name;
        return '<button type="button" class="character-option' + (active ? ' selected' : '') + '" aria-pressed="' + active + '" data-name="' + c.name + '" style="--accent:' + c.color + '">' + (multi && active ? '<span class="seat-number">' + (seat + 1) + '</span>' : '') + sPortrait(c.name) + '<span>' + c.name + '</span></button>'
    }).join("");
    $7("s7Characters").querySelectorAll("button").forEach(b => b.onclick = () => {
        const n = b.dataset.name;
        if (!rosterAllowed(n)) return;
        sPreview = n;
        if (sLocal) {
            if (sLocalSeats.includes(n)) sLocalSeats = sLocalSeats.filter(x => x !== n);
            else if (sLocalSeats.length < sSize()) sLocalSeats.push(n)
        } else if (sWatch) {
            if (sSeats.includes(n)) sSeats = sSeats.filter(x => x !== n);
            else if (sSeats.length < sSize()) sSeats.push(n)
        } else sChosen = n;
        sSetup()
    });
    const sk = S7_SKILLS[sPreview];
    $7("s7Preview").innerHTML = '<div><strong>' + sPreview + ' · ' + sk.name + (!$7("s7Skills").checked ? '（無効）' : '') + '</strong><small>' + sk.desc + '　' + skillLimitLabel(sk) + '。</small></div>' + bondPreview(sPreview, "seven");
    if (typeof placeSelectionPreview === "function") placeSelectionPreview("s7Characters", "s7Preview", sPreview, 2);
    renderBondSetup($7("s7BondSetup"), multi ? seats : $7("s7RandomPlayer").checked ? [] : [sChosen], sSize(), $7("s7Skills").checked && $7("s7Bonds").checked, $7("s7Partner").checked)
}

function sCancel() {
    sViewer = null;
    gameClearTimeout(sTimer);
    gameClearTimeout(sCutTimer);
    sTimer = sCutTimer = null;
    sQueue = [];
    sCutActive = false;
    closeGameCutin($7("s7Cutin"));
    hideRuleFlash($7, "s7")
}

function sStart(fixed = null) {
    sLocalSeats = rosterSeats(sLocalSeats);
    sSeats = rosterSeats(sSeats);
    if (sLocal && !fixed && sLocalSeats.length < 2) return;
    sCancel();
    if (sLocal && !fixed) sLocalCount = sLocalSeats.length;
    const n = fixed ? fixed.length : sSize(),
        seats = fixed || (sLocal ? sLocalSeats.slice(0, n) : sWatch ? sSeats.slice(0, n) : [randomPlayerChoice("s7RandomPlayer", sChosen)]);
    if (!fixed && $7("s7Skills").checked && $7("s7Bonds")?.checked && $7("s7Partner")?.checked) includeBondPartner(seats, n);
    const names = rosterMatchSeats(seats, n);
    sg = new SevenGame(names, {
        rounds: +$7("s7Rounds").value || 3,
        passes: +$7("s7Passes").value || 3,
        skills: $7("s7Skills").checked,
        joker: !!$7("s7Joker")?.checked,
        tunnel: !!$7("s7Tunnel")?.checked,
        bonds: !!$7("s7Bonds")?.checked
    });
    globalThis.DeerProgress?.begin(sg, "seven", !sWatch);
    sSelected = null;
    sPaused = false;
    $7("s7Speed").value = "1";
    $7("s7Setup").classList.add("hidden");
    $7("s7Game").classList.remove("hidden");
    sUpdate()
}

function sClose() {
    sCancel();
    sg = null;
    sSelected = null;
    $7("s7Setup").classList.remove("hidden");
    $7("s7Game").classList.add("hidden");
    sSetup()
}

function sHumanTurn() {
    return sg && sIsHuman(sg.turn) && (!sLocal || sViewer === sg.turn) && sg.phase === "play" && !sPaused && !sCutActive
}

function sCard(c, interactive = false) {
    const face = c.joker ? "joker" : s7Face[c.n],
        r = c.joker ? "★" : s7Number(c.n),
        legal = interactive && sg.isLegal(c),
        special = interactive && S7_SKILLS[sg.player.name].effect === "bridge" && sg.canActivate(c),
        sel = interactive && c.id === sSelected;
    const cl = "df-card s7-card" + (s7Red(c.s) ? " red" : "") + (c.joker ? " joker" : "") + (interactive ? (legal ? " legal" : " unavailable") : "") + (sel ? " selected" : "") + (special ? " skill-legal" : "");
    const body = face ? '<img src="' + cardArtPath(face) + '" alt="" draggable="false">' : '<span class="middle"><b>' + r + '</b>' + c.s + '</span>';
    return '<' + (interactive ? 'button type="button" data-card="' + c.id + '" aria-pressed="' + sel + '"' : 'div') + ' class="' + cl + '" aria-label="' + s7Label(c) + '"><span class="corner">' + r + '<br>' + c.s + '</span>' + body + '<span class="corner lower">' + r + '<br>' + c.s + '</span></' + (interactive ? 'button' : 'div') + '>'
}

function sBoard() {
    const axis = '<span></span>' + Array.from({
        length: 13
    }, (_, i) => '<span class="s7-axis' + (sg.options.tunnel && (i === 0 || i === 12) ? " tunnel-edge" : "") + '">' + s7Number(i + 1) + '</span>').join("");
    return axis + S7_SUITS.map(s => '<span class="s7-suit' + (s7Red(s) ? ' red' : '') + (sg.locks.has(s) ? ' locked' : '') + '">' + s + (sg.locks.has(s) ? ' 🔒' : '') + '</span>' + Array.from({
        length: 13
    }, (_, i) => {
        const n = i + 1,
            id = s7Id(s, n),
            c = sg.board.get(id),
            face = s7Face[n];
        if (c?.joker) return gameJokerSlot(s7Number(n) + s, sg.lastPlaced === id);
        if (!c) return '<div class="s7-slot empty' + (sSelected === id ? ' selected-target' : '') + '" aria-label="' + s7Number(n) + s + ' 未配置">' + s7Number(n) + '</div>';
        return '<div class="s7-slot open' + (s7Red(s) ? ' red' : '') + (n === 7 ? ' seven' : '') + (sg.lastPlaced === id ? ' last' : '') + (face ? ' face' : '') + '" aria-label="' + s7Label(c) + ' 配置済み"><span class="s7-num">' + s7Number(n) + '</span>' + (face ? '<img src="' + cardArtPath(face) + '" alt="">' : '') + '<span class="s7-mark">' + s + '</span></div>'
    }).join("")).join("")
}

function sStatus(p) {
    const rank = sg.rank(p);
    return sg.eliminated.includes(p.i) ? '脱落 · ' + rank + '位' : rank !== null ? rank + '位' : sg.phase === "play" && sg.turn === p.i ? "手番" : "待機"
}

function sPassRemaining(p) {
    return Math.max(0, sg.options.passes - p.passes)
}

function sSeat(p) {
    return '<div class="df-seat' + (sg.phase === "play" && sg.turn === p.i ? ' active' : '') + '"><div class="personrow">' + sPortrait(p.name) + p.name + '</div><div class="seattitle">' + sStatus(p) + '</div><div class="df-seat-count">' + p.hand.length + '<small style="font-size:11px">枚</small></div><div class="s7-status">パス残り ' + sPassRemaining(p) + '回</div></div>'
}

function sRender() {
    globalThis.PlaySupport?.schedule("seven", () => sg, () => !!(sHumanTurn()), () => sSelected == null ? [] : [sSelected]);
    if (!sg) return;
    const g = sg;
    setGamePortraitPlayers(g.players, g.round);
    renderTableSkillStates($7("s7SkillStatus"), g.players, "seven", g.round, g.options.skills);
    if (sLocal && (sViewer !== g.turn || g.phase === "result" || !sIsHuman(g.turn))) {
        sViewer = null;
        sSelected = null
    }
    $7("s7Board").classList.remove("board-just-placed");
    $7("s7Game").classList.toggle("watch-mode", sWatch);
    $7("s7RoundText").textContent = '第' + g.round + '/' + g.options.rounds + '局 · ' + g.size + '人 · ' + (sLocal ? "ローカル対戦" : sWatch ? "CPU観戦" : "自分で遊ぶ") + ' · ' + (g.options.skills ? "神獣バトル" : "クラシック");
    $7("s7Progress").style.width = g.round / g.options.rounds * 100 + "%";
    $7("s7Pause").textContent = sPaused ? "再開" : "一時停止";
    $7("s7Pause").setAttribute("aria-pressed", sPaused);
    const others = sWatch || sLocal ? g.players : g.players.slice(1);
    $7("s7Opponents").style.gridTemplateColumns = "repeat(" + others.length + ",minmax(0,1fr))";
    $7("s7Opponents").innerHTML = others.map(sSeat).join("");
    $7("s7Turn").textContent = g.phase === "result" ? "第" + g.round + "局 結果" : g.player.name + " の番" + (g.direction === -1 ? " · 逆回り" : "") + (g.bonus ? " · 追加手番！" : "");
    if (g.phase !== "result" && typeof turnPortrait === "function") $7("s7Turn").innerHTML = turnPortrait(g.player.name, g.bonus ? "追加手番" : "の番", "seven", g.round, g.options.skills);
    $7("s7Placed").textContent = "配置済み " + g.board.size + " / 52枚";
    $7("s7Table").classList.toggle("reverse-mode", g.direction === -1);
    $7("s7RuleState").className = "rule-state " + (g.direction === -1 ? "state-back" : "state-normal");
    $7("s7RuleState").innerHTML = "<strong>" + (g.direction === -1 ? "↶ 逆回り" : "↻ 時計回り") + "</strong><span>" + (g.direction === -1 ? "反時計回りに進行" : "時計回りに進行") + "</span>" + '<b class="round-rule-pill' + (g.options.tunnel !== g.baseTunnel ? " changed" : "") + '">A↔K ' + (g.options.tunnel ? "ON" : "OFF") + '</b>' + (g.locks.size ? '<b class="rule-lock-pill">封鎖中 ' + [...g.locks.keys()].join(" ") + "</b>" : "");
    $7("s7Board").innerHTML = sBoard();
    $7("s7CpuHands").classList.toggle("hidden", !sWatch);
    $7("s7MyZone").classList.toggle("hidden", sWatch);
    if (sWatch) $7("s7CpuHands").innerHTML = g.players.map(p => '<div class="df-watch-hand' + (g.phase === "play" && g.turn === p.i ? ' active' : '') + '"><div class="personrow">' + sPortrait(p.name) + '<span>' + p.name + '<small>' + sStatus(p) + ' · ' + p.hand.length + '枚</small></span></div><div class="df-hand">' + (p.hand.length ? p.hand.map(c => sCard(c)).join("") : '<span class="df-nocard">' + sStatus(p) + '</span>') + '</div></div>').join("");
    else if (sLocal && sViewer === null) {
        $7("s7MyHeader").textContent = g.phase === "result" ? "勝負終了" : sIsHuman(g.turn) ? g.player.name + " の手番" : "CPUの手番";
        $7("s7Hand").innerHTML = '<div class="handoff-cover">🔒 手札は非公開です</div>'
    } else {
        const p = g.players[sLocal ? sViewer : 0];
        $7("s7MyHeader").innerHTML = '<div class="personrow">' + sPortrait(p.name) + p.name + '</div><span class="s7-status">' + sStatus(p) + ' · 手札 ' + p.hand.length + '枚 · パス残り ' + sPassRemaining(p) + '回</span>';
        $7("s7Hand").innerHTML = p.hand.length ? p.hand.map(c => sCard(c, sHumanTurn())).join("") : '<div class="df-nocard">' + sStatus(p) + '</div>';
        $7("s7Hand").querySelectorAll("button").forEach(b => b.onclick = () => {
            sSelected = sSelected === b.dataset.card ? null : b.dataset.card;
            sRender();
            $7("s7Hand").querySelector('[data-card="' + b.dataset.card + '"]')?.focus()
        })
    }
    $7("s7Scores").innerHTML = gameRanking(g.players, p => sStatus(p) + " · パス残り " + sPassRemaining(p) + "回");
    $7("s7SkillList").innerHTML = gameSkillList(g.players, S7_SKILLS, g.options.skills) + gameBondSummary(g.players, "seven");
    renderBondTable($7("s7BondStatus"), g.players, "seven", g.options.skills && g.options.bonds);
    $7("s7SkillListEvents").innerHTML = gameSkillEvents(g.log, g.round);
    const intel = (sLocal ? (sViewer === null ? null : g.players[sViewer]) : sWatch ? g.player : g.players[0])?.intel;
    $7("s7PromptIntel").classList.toggle("hidden", !intel);
    $7("s7PromptIntel").textContent = intel ? "看破 · " + intel.name + "： " + intel.cards.join("　") : "";
    $7("s7Log").innerHTML = g.log.slice(-70).reverse().map(e => '<li>第' + e.round + '局：' + e.message + '</li>').join("");
    $7("s7Result").classList.toggle("hidden", g.phase !== "result");
    if (g.phase === "result") {
        const order = g.results.at(-1).order,
            max = Math.max(...g.players.map(p => p.points));
        $7("s7Result").innerHTML = (g.finished ? '<div class="df-champion">優勝：' + g.players.filter(p => p.points === max).map(p => p.name).join("・") + '</div>' : '') + order.map((i, r) => '<div class="df-result-row"><span class="class-name">' + (r + 1) + '位</span>' + sPortrait(g.players[i].name) + g.players[i].name + (g.eliminated.includes(i) ? "（脱落）" : "") + '<b>+' + (g.size - 1 - r + (g.players[i].bondRoundBonus || 0)) + '点</b></div>').join("")
    }
    if (g.phase === "result" && typeof compactRoundRanking === "function") {
        const order = g.results.at(-1).order;
        $7("s7Result").innerHTML = (g.finished ? victoryPortraits(g.players.filter(p => p.points === Math.max(...g.players.map(q => q.points))).map(p => p.name), "総合優勝！") + '<div class="round-result-label">最終局1位：' + g.players[order[0]].name + '</div>' : victoryPortraits([g.players[order[0]].name], "第" + g.round + "局 勝利！")) + $7("s7Result").innerHTML + compactRoundRanking(g.players)
    }
    sControls()
}

function sControls() {
    const g = sg,
        c = $7("s7Controls"),
        p = $7("s7Prompt");
    if (g.phase === "result") {
        c.innerHTML = g.finished ? '<button id="s7Replay" class="primary">同じメンバーで再戦</button><button id="s7Back" class="ghost">タイトルへ</button>' : '<button id="s7Next" class="primary">次の局へ</button>';
        p.textContent = g.finished ? "すべての局が終了しました。" : sWatch ? "次の局へ自動進行します。" : "次の局へ進めます。";
        if ($7("s7Replay")) $7("s7Replay").onclick = () => sStart(g.players.map(q => q.name));
        if ($7("s7Back")) $7("s7Back").onclick = sClose;
        if ($7("s7Next")) $7("s7Next").onclick = () => {
            sCancel();
            sSelected = null;
            g.nextRound();
            sUpdate()
        };
        return
    }
    if (sLocal && sIsHuman(g.turn) && sViewer !== g.turn && !sPaused && !sCutActive) {
        c.innerHTML = '<button id="s7Reveal" class="primary">手札を表示する</button>';
        p.textContent = g.player.name + " の担当者に端末を渡してください。";
        $7("s7Reveal").onclick = () => {
            sViewer = g.turn;
            sSelected = null;
            sRender()
        };
        return
    }
    if (!sHumanTurn()) {
        c.innerHTML = '<span class="small" style="color:#e7e8ce">' + (sPaused ? '一時停止中' : sCutActive ? '演出中…' : 'CPUの手番を自動進行中…') + '</span>';
        p.textContent = g.player.name + ' の番です。';
        return
    }
    const card = g.player.hand.find(c => c.id === sSelected),
        legal = g.canPlay(card),
        sk = S7_SKILLS[g.player.name],
        active = g.player.uses && sk.when === "active";
    c.innerHTML = '<button id="s7Play" class="primary" ' + (legal ? '' : 'disabled') + '>カードを出す</button><button id="s7Pass" class="ghost">' + (g.bonus ? '追加手番を終了' : sPassRemaining(g.player) ? 'パス（残り' + sPassRemaining(g.player) + '）' : 'パス（脱落の可能性）') + '</button><button id="s7Hint" class="ghost" ' + (g.moves().length ? '' : 'disabled') + '>出せる札</button><button id="s7Reset" class="ghost">選択解除</button>';
    if (active) c.innerHTML += '<button id="s7Activate" class="ghost skill-action" ' + (g.canActivate(card) ? '' : 'disabled') + '>✦ ' + sk.name + (g.player.activeUsed ? '（手番内使用済）' : '') + '</button>';
    if (g.options.skills && g.secondaryChoices().length) {
        c.innerHTML += '<div class="secondary-actions"><strong>環蛇の道 残り ' + (1 - g.player.secondaryUsed) + '回</strong>' + g.secondaryChoices().map(x => '<button class="ghost skill-action" id="s7Secondary-' + x.id + '" ' + (g.canSecondary(x.id) ? '' : 'disabled') + '>' + x.label + '</button>').join("") + '</div>';
        for (const x of g.secondaryChoices()) $7("s7Secondary-" + x.id).onclick = () => {
            if (g.activateSecondary(x.id)) {
                sSelected = null;
                sUpdate()
            }
        };
    }
    if (active) $7("s7Activate").onclick = () => {
        if (sk.effect === "peek") {
            sChoosePeek(g);
            return
        }
        if (g.activate(g.player.hand.find(c => c.id === sSelected))) {
            sSelected = null;
            sUpdate()
        }
    };
    p.textContent = g.bonus ? "追加手番です。出すか終了してください。" : card ? (legal ? "この札を置けます。" : "同マークの開いている札に隣接する数字を選んでください。") : g.moves().length ? "金色の枠がある札を選べます。" : "出せる札がありません。パスしてください。";
    if (active) {
        if (!g.moves().length && !card) p.textContent = "通常の出せる札がありません。";
        p.textContent += "　任意発動：" + sk.desc;
    }
    $7("s7Play").onclick = () => {
        const card = g.player.hand.find(c => c.id === sSelected);
        if (card?.joker) {
            sChooseJoker(g, card);
            return
        }
        if (g.play(card)) {
            sSelected = null;
            sUpdate()
        }
    };
    $7("s7Pass").onclick = () => {
        if (!g.bonus && !sPassRemaining(g.player) && !confirm("パス回数が上限です。能力による救済がなければ脱落します。続けますか？")) return;
        if (g.pass()) {
            sSelected = null;
            sUpdate()
        }
    };
    $7("s7Hint").onclick = () => {
        sSelected = g.chooseMove()?.id || null;
        sRender()
    };
    $7("s7Reset").onclick = () => {
        sSelected = null;
        sRender()
    };
    if (sLocal) {
        c.insertAdjacentHTML("beforeend", '<button class="ghost" id="s7Hide">手札を隠す</button>');
        $7("s7Hide").onclick = () => {
            sViewer = null;
            sSelected = null;
            sRender()
        }
    }
}

function sChooseJoker(g, card) {
    const d = $7("s7JokerDialog"),
        list = $7("s7JokerTargets");
    list.innerHTML = g.jokerTargets().map(c => '<button class="ghost" data-slot="' + c.id + '">' + s7Number(c.n) + c.s + '</button>').join("");
    list.querySelectorAll("button").forEach(b => b.onclick = () => {
        if (sg === g && sHumanTurn() && g.play(card, false, b.dataset.slot)) {
            d.close();
            sSelected = null;
            sUpdate()
        }
    });
    $7("s7JokerCancel").onclick = () => d.close();
    d.showModal()
}

function sChoosePeek(g) {
    const d = $7("s7PeekDialog"),
        list = $7("s7PeekTargets");
    if (!sHumanTurn() || !g.canActivate()) return;
    list.innerHTML = g.peekTargets().map(q => '<button type="button" class="ghost peek-target" data-seat="' + q.i + '">' + sPortrait(q.name) + '<span>' + q.name + ' · 手札 ' + q.hand.length + '枚</span></button>').join("");
    list.querySelectorAll("button").forEach(b => b.onclick = () => {
        if (sg === g && sHumanTurn() && g.activate(null, +b.dataset.seat)) {
            d.close();
            sSelected = null;
            sUpdate()
        } else d.close()
    });
    $7("s7PeekCancel").onclick = () => d.close();
    d.showModal();
}

function sSchedule() {
    if (globalThis.TutorialMode?.active) return;
    gameClearTimeout(sTimer);
    sTimer = null;
    const g = sg;
    if (!g || sPaused || sCutActive || $7("s7Rules").open) return;
    if (g.phase === "result") {
        if (sWatch && !g.finished) sTimer = gameTimeout(() => {
            if (sg === g && !sPaused) {
                g.nextRound();
                sSelected = null;
                sUpdate()
            }
        }, 2200 / +$7("s7Speed").value);
        return
    }
    if (sIsHuman(g.turn)) return;
    sTimer = gameTimeout(() => {
        if (sg !== g || sPaused || sCutActive) return;
        if (!g.tryCpuSkill()) {
            const c = g.chooseCpuMove();
            if (c) g.play(c);
            else g.pass();
        }
        sSelected = null;
        sUpdate()
    }, 700 / +$7("s7Speed").value)
}

function sNextCut() {
    gameClearTimeout(sCutTimer);
    sCutTimer = null;
    hideRuleFlash($7, "s7");
    if (!sg || !sQueue.length) {
        sCutActive = false;
        closeGameCutin($7("s7Cutin"));
        sRender();
        sSchedule();
        return
    }
    sCutActive = true;
    const e = sQueue.shift(),
        p = sg.players[e.actor];
    globalThis.GameAudio?.se(isRuleEvent(e) ? "special" : "skill");
    if (isRuleEvent(e)) {
        closeGameCutin($7("s7Cutin"));
        sRender();
        const ms = showRuleFlash($7, "s7", e, p);
        sCutTimer = gameTimeout(sNextCut, Math.max(450, ms / +$7("s7Speed").value));
        return
    }
    gameCutin($7("s7Cutin"), {
        portrait: $7("s7CutImg"),
        character: $7("s7CutCharacter"),
        title: $7("s7CutName"),
        messages: $7("s7CutMessage"),
        label: $7("s7CutLabel"),
        count: $7("s7CutCount"),
        next: $7("s7CutNext")
    }, p.name, e.skill || "パス上限", e.message.split("：").slice(1).join("："), e.kind === "sibling-rotation" ? "担当交代" : e.kind === "out" ? "脱落" : BOND_PAIRS.some(b => b.title === e.skill) ? "連携能力発動" : "固有スキル発動", sCutTotal - sQueue.length, sCutTotal);
    sRender();
    sCutTimer = gameTimeout(sNextCut, Math.max(1400, 2800 / +$7("s7Speed").value))
}

function sUpdate() {
    if (!sg) return;
    const events = sg.events.splice(0);
    if (events.some(e => e.kind === "rule-finish")) globalThis.GameAudio?.se("win");
    else if (events.some(e => e.message.includes("を置いた。") || e.message.includes("の代わりに配置。"))) globalThis.GameAudio?.se("card");
    else if (events.some(e => e.message.includes("パス"))) globalThis.GameAudio?.se("pass");
    sQueue.push(...events.filter(e => isRuleEvent(e) ? $7("s7Effects").checked : $7("s7Cutins").checked && (e.skill || e.kind === "out")));
    if (!sCutActive && sQueue.length) {
        gameClearTimeout(sTimer);
        sCutTotal = sQueue.length;
        sNextCut()
    } else {
        sRender();
        sSchedule()
    }
    if (events.some(e => e.message.includes("を置いた。") || e.message.includes("の代わりに配置。"))) $7("s7Board").classList.add("board-just-placed")
}
$7("s7Human").onclick = () => {
    sWatch = false;
    sLocal = false;
    sPreview = sChosen;
    sSetup()
};
$7("s7Watch").onclick = () => {
    sWatch = true;
    sLocal = false;
    sPreview = sSeats.at(-1) || sChosen;
    sSetup()
};
$7("s7Local").onclick = () => {
    sLocal = true;
    sWatch = false;
    sPreview = sLocalSeats.at(-1) || sChosen;
    sSetup()
};
$7("s7Random").onclick = () => {
    if (sLocal) {
        sLocalSeats = sShuffle(rosterPool()).slice(0, 2);
        sPreview = sLocalSeats[0]
    } else if (sWatch) {
        sSeats = [];
        sPreview = sChosen
    } else {
        sChosen = sShuffle(rosterPool())[0];
        sPreview = sChosen
    }
    $7("s7Search").value = "";
    sSetup()
};
$7("s7Size").onchange = () => {
    sSeats = sSeats.slice(0, sSize());
    sLocalSeats = sLocalSeats.slice(0, sSize());
    sSetup()
};
$7("s7Search").oninput = sSetup;
$7("s7Skills").onchange = sSetup;
$7("s7Partner").onchange = sSetup;
$7("s7Bonds").onchange = sSetup;
$7("s7Start").onclick = () => sStart();
$7("s7FlashSkip").onclick = sNextCut;
$7("s7CutNext").onclick = sNextCut;
$7("s7SkipAll").onclick = () => {
    sQueue = [];
    sNextCut()
};
$7("s7Cutin").addEventListener("cancel", e => {
    e.preventDefault();
    sQueue = [];
    sNextCut()
});
$7("s7Speed").onchange = sSchedule;
$7("s7Pause").onclick = () => {
    sPaused = !sPaused;
    sRender();
    sSchedule()
};
$7("s7Exit").onclick = () => {
    if (!sg || sg.finished || confirm("対戦を終了してタイトルへ戻りますか？")) sClose()
};
$7("s7RulesBtn").onclick = () => {
    gameSetPaused("rules", true);
    $7("s7Rules").showModal()
};
$7("s7CloseRules").onclick = () => $7("s7Rules").close();
$7("s7Rules").addEventListener("close", () => gameSetPaused("rules", false));
sSetup();
// キャラ解放ページから戻った時と別タブで進行を更新した時に選択画面を再描画。
if (globalThis.DeerProgress && globalThis.addEventListener) {
    const refreshRoster = () => {
        if (!$7("s7Setup").classList.contains("hidden")) sSetup()
    };
    globalThis.addEventListener("pageshow", refreshRoster);
    globalThis.addEventListener("storage", refreshRoster)
}