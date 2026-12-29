"use strict";
const ct$ = id => document.getElementById(id),
    ctEsc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    } [c]));
let ctGame = null,
    ctPicked = [rosterPool()[0]],
    ctPreviewName = rosterPool()[0],
    ctMode = "human",
    ctViewer = null,
    ctSelected = [],
    ctColorChoice = "berry",
    ctTarget = null,
    ctDeclared = false,
    ctTimer = null,
    ctCutTimer = null,
    ctQueue = [],
    ctTotal = 0,
    ctCutOpen = false,
    ctFlashText = "";
const ctSize = () => +ct$("ctSize").value,
    ctLimit = () => ct$("ctMode").value === "human" ? 1 : ctSize();

function ctRoster() {
    setGamePortraitPlayers();
    if (typeof takeSelectionPreview === "function") takeSelectionPreview("ctCharacters", "ctPreview");
    ctPicked = rosterSeats(ctPicked).slice(0, ctLimit());
    const mode = ct$("ctMode").value;
    const randomLabel = ct$("ctRandomPlayer")?.closest?.("label");
    if (randomLabel) randomLabel.hidden = mode !== "human";
    ctPreviewName = rosterOne(ctPreviewName);
    if (mode === "human" && !ctPicked.length) ctPicked = [ctPreviewName];
    ct$("ctPickLabel").textContent = "神獣を選ぶ";
    ct$("ctRosterNote").textContent = mode === "human" ? "使用する神獣を1組選んでください。" : ctPicked.length + "/" + ctLimit() + "組 · 空席はランダム";
    for (const [id, m] of [
            ["ctHumanMode", "human"],
            ["ctWatchMode", "watch"],
            ["ctLocalMode", "local"]
        ]) ct$(id)?.classList.toggle("mode-active", mode === m);
    const query = ct$("ctSearch").value.trim().toLowerCase();
    ct$("ctCharacters").innerHTML = rosterCharacters().filter(c => c.name.toLowerCase().includes(query) || c.icon.toLowerCase().includes(query)).map(c => !rosterAllowed(c.name) ? rosterLockedButton(c.name) : '<button type="button" class="character-option ' + (ctPicked.includes(c.name) ? "selected" : "") + '" data-name="' + ctEsc(c.name) + '" aria-pressed="' + ctPicked.includes(c.name) + '" style="--accent:' + c.color + '">' + (mode !== "human" && ctPicked.includes(c.name) ? '<span class="seat-number">' + (ctPicked.indexOf(c.name) + 1) + '</span>' : '') + '<img src="' + gamePortraitPath(c.name) + '" alt=""><span>' + ctEsc(c.name) + '</span></button>').join("");
    const n = ctPreviewName;
    ct$("ctPreview").innerHTML = '<div><strong>' + ctEsc(n) + ' · ' + ctEsc(CT_SKILLS[n].name) + '</strong><small>' + ctEsc(CT_SKILLS[n].desc) + '　' + skillLimitLabel(CT_SKILLS[n]) + '</small></div>' + bondPreview(n, "sweets");
    if (typeof placeSelectionPreview === "function") placeSelectionPreview("ctCharacters", "ctPreview", n, 5);
    renderBondSetup(ct$("ctBondSetup"), mode === "human" && ct$("ctRandomPlayer")?.checked ? [] : ctPicked, ctSize(), ct$("ctSkills").checked && ct$("ctBonds").checked, ct$("ctPriority").checked)
}

function ctStart() {
    const n = ctSize();
    ctMode = ct$("ctMode").value;
    const picked = ctMode === "human" ? [randomPlayerChoice("ctRandomPlayer", ctPicked[0] || ctPreviewName)] : ctPicked;
    const names = rosterMatchSeats(picked, n, ct$("ctSkills").checked && ct$("ctBonds").checked && ct$("ctPriority").checked);
    const rules = Object.fromEntries([...document.querySelectorAll("[data-rule]")].map(el => [el.dataset.rule, el.checked]));
    ctGame = new SweetsGame(names, {
        humans: ctMode === "watch" ? 0 : ctMode === "human" ? 1 : n,
        rounds: +ct$("ctRoundCount").value,
        skills: ct$("ctSkills").checked,
        bonds: ct$("ctBonds").checked,
        rules
    });
    globalThis.DeerProgress?.begin(ctGame, "sweets", ctMode !== "watch");
    ctViewer = null;
    ctFlashText = "";
    ct$("ctSetup").classList.add("hidden");
    ct$("ctGame").classList.remove("hidden");
    gameSetPaused("ct-manual", false);
    ct$("ctPause").textContent = "一時停止";
    ctResetChoice();
    ctAfter()
}

function ctResetChoice() {
    ctSelected = [];
    ctTarget = null;
    ctDeclared = false;
    ctColorChoice = ctGame?.color || "berry"
}
const CT_MARKS = {
    skip: "Ⅱ",
    reverse: "↶",
    draw2: "+2",
    share: "+1",
    wild: "✿",
    burst: "+3"
};
const CT_ART = {
    skip: "dafa",
    reverse: "bajin",
    draw2: "tianlu",
    share: "sibuxiang",
    wild: "panhu",
    burst: "taotao"
};

function ctCardHTML(c, button = false, selected = false, can = false, disabled = false) {
    const mark = c.kind === "number" ? c.num : CT_MARKS[c.kind],
        flavor = c.color ? CT_COLORS[c.color] : {
            name: "自由",
            mark: "◇"
        },
        tag = button ? "button" : "div";
    return '<' + tag + ' class="ct-card ' + (c.color || "wild") + (selected ? " selected" : "") + (can ? " can-play" : "") + '" ' + (button ? 'type="button" data-card="' + c.id + '" aria-pressed="' + selected + '" ' + (disabled ? "disabled" : "") : "") + ' aria-label="' + ctEsc(ctLabel(c)) + '"><small>' + flavor.name + ' ' + flavor.mark + '</small>' + (c.kind === "number" ? '<i class="ct-flavor-art" aria-hidden="true"></i>' : '<img class="ct-action-art" alt="" src="' + (globalThis.DeerProgress?.sweetsArt(c.kind, "assets/icons/" + CT_ART[c.kind] + ".webp") || "assets/icons/" + CT_ART[c.kind] + ".webp") + '">') + '<b>' + mark + '</b><span>' + (c.kind === "number" ? flavor.mark : CT_ACTIONS[c.kind]) + '</span></' + tag + '>'
}

function ctCanAct() {
    return ctGame?.phase === "play" && ctGame.player.human && !ctCutOpen && !gamePaused() && (ctMode !== "local" || ctViewer === ctGame.turn)
}

function ctOtherOpts(p, value) {
    return '<option value="">交換相手を選択</option>' + ctGame.players.filter(q => q !== p).map(q => '<option value="' + q.i + '" ' + (q.i === value ? "selected" : "") + '>' + ctEsc(q.name) + '（' + q.hand.length + '枚）</option>').join("")
}

function ctColorOpts(value) {
    return CT_KEYS.map(c => '<option value="' + c + '" ' + (c === value ? "selected" : "") + '>' + CT_COLORS[c].name + '</option>').join("")
}

function ctPlayOpts() {
    return {
        color: ctColorChoice,
        target: ctTarget,
        declared: ctDeclared
    }
}

function ctRender() {
    globalThis.PlaySupport?.schedule("sweets", () => ctGame, () => !!(ctCanAct()), () => ctSelected.slice());
    const g = ctGame;
    if (!g) return;
    setGamePortraitPlayers(g.players, g.round);
    ct$("ctTable").classList.toggle("ct-reversed", g.direction === -1);
    const p = g.player,
        can = ctCanAct(),
        reveal = ctMode !== "local" || ctViewer === g.turn,
        handOwner = ctMode === "human" ? g.players[0] : ctMode === "watch" ? p : reveal ? p : null;
    ct$("ctRound").textContent = "第" + g.round + " / " + g.rounds + "局 · " + (ctMode === "watch" ? "CPU観戦" : ctMode === "local" ? "端末交代" : "CPU対戦");
    ct$("ctSeats").innerHTML = g.players.map(q => '<button type="button" class="ct-seat ' + (q === p && g.phase === "play" ? "active " : "") + (q.hand.length === 1 ? "one" : "") + '" data-seat="' + q.i + '"><img src="' + gamePortraitPath(q.name, q) + '" alt=""><b>' + ctEsc(q.name) + '</b><strong>' + q.hand.length + '<small>枚</small></strong><small>' + (q.hand.length === 1 ? "あと1枚！" : q === p && g.phase === "play" ? "手番" : q.human ? "人間" : "CPU") + '</small></button>').join("");
    ct$("ctState").innerHTML = '<span class="field-badge">' + (g.direction === 1 ? "時計回り ↻" : "逆回り ↺") + '</span>' + (g.debt ? '<span class="field-badge on">累積 +' + g.debt + '枚</span>' : "") + (g.lock !== null ? '<span class="field-badge on">数字 ' + g.lock + ' 縛り</span>' : "") + (g.silence !== null ? '<span class="field-badge">記号封印：' + ctEsc(g.players[g.silence].name) + '</span>' : "") + (g.rules.exchange ? '<span class="field-badge">7交換・0回覧</span>' : "") + (g.rules.noFinish ? '<span class="field-badge">数字上がりのみ</span>' : "") + (g.skills && g.players.some(q => q.name === "金角 & 银角") ? '<span class="field-badge">' + (g.round % 2 ? "金角：自由出し" : "银角：交換") + '</span>' : "");
    ct$("ctDeckCount").textContent = g.deck.length + "枚";
    ct$("ctTop").innerHTML = ctCardHTML(g.top);
    ct$("ctTurn").innerHTML = g.phase === "play" ? turnPortrait(p.name, "の番") : "局終了";
    ct$("ctColor").textContent = CT_COLORS[g.color].mark + " " + CT_COLORS[g.color].name;
    ct$("ctColor").className = g.color;
    if (ct$("ctFlash").textContent !== ctFlashText) {
        ct$("ctFlash").textContent = ctFlashText;
        ct$("ctFlash").classList.remove("ct-flash");
        void ct$("ctFlash").offsetWidth;
        ct$("ctFlash").classList.add("ct-flash")
    }
    ct$("ctScores").innerHTML = gameRanking(g.players, q => "残り " + q.hand.length + "枚");
    // 既存のポーカー風ランキング・能力欄を使い、特殊進捗だけ別に表示。
    ct$("ctSkillList").innerHTML = g.skills ? g.players.map(q => {
        const s = CT_SKILLS[q.name];
        return '<div class="skill-row">' + gameAvatar(q.name) + '<div><b>' + ctEsc(q.name) + ' · ' + ctEsc(s.name) + ' <span class="skill-count">' + skillRemainingLabel(s, q) + '</span></b><span class="skill-desc">' + ctEsc(s.desc) + '</span></div></div>'
    }).join("") : "固有スキルなし";
    ct$("ctBondList").innerHTML = g.pairs.length ? '<h3>成立中の連携</h3>' + g.pairs.map(b => '<div class="ct-bond">' + b.names.map(n => gameAvatar(n)).join("") + '<b>' + ctEsc(b.title) + '</b><p>' + ctEsc(BOND_RULES.sweets[b.id]) + '</p><small>' + (b.id === "knight" ? "常時適用" : EXTRA_BOND_IDS.has(b.id) && extraBondMode("sweets", b.id) === "individual" ? b.names.map(n => ctEsc(n) + " 残り" + b.remaining[n] + "回").join(" / ") : b.used ? "発動済" : "条件待ち") + '</small></div>').join("") : "";
    ct$("ctLog").innerHTML = g.logs.slice(-22).reverse().map(e => '<li>' + ctEsc(e.text) + '</li>').join("");
    ct$("ctResult").innerHTML = "";
    ct$("ctHandZone").classList.toggle("hidden", g.phase === "result");
    ct$("ctPrivate").classList.add("hidden");
    ct$("ctPrivate").innerHTML = "";
    if (g.phase === "result") {
        const rank = g.players.slice().sort((a, b) => b.points - a.points),
            w = rank.filter(x => x.points === rank[0].points);
        ct$("ctResult").innerHTML = '<div class="ct-final">' + victoryPortraits(g.finished ? w.map(x => x.name) : [g.players[g.winner].name], g.finished ? "総合優勝！" : "第" + g.round + "局 勝利！") + compactRoundRanking(g.players) + '<div class="ct-status">局勝者：' + ctEsc(g.players[g.winner].name) + '</div><button class="primary" data-act="nextRound">' + (g.finished ? "もう一度遊ぶ" : "次の局へ") + '</button></div>';
        return
    }
    if (!handOwner) {
        ct$("ctHandTitle").innerHTML = "";
        ct$("ctHand").innerHTML = "";
        ct$("ctControls").innerHTML = '<div class="ct-cover">' + gameAvatar(p.name) + '<p>' + ctEsc(p.name) + ' の担当者に端末を渡してください。</p><button class="primary" data-act="reveal">自分の手札を表示</button></div>';
        return
    }
    const own = handOwner === p && can;
    ct$("ctHandTitle").innerHTML = '<div class="df-my-header">' + turnPortrait(handOwner.name, ctMode === "watch" ? "手札（観戦）" : "の手札") + '<b>' + handOwner.hand.length + '枚</b></div>';
    const scroll = ct$("ctHand").scrollLeft;
    ct$("ctHand").innerHTML = handOwner.hand.map(c => ctCardHTML(c, true, own && ctSelected.includes(c.id), own && g.legal([c.id]), !own)).join("");
    ct$("ctHand").scrollLeft = scroll || 0;
    if (!own) {
        ct$("ctControls").innerHTML = '<p class="ct-control-note">' + (ctCutOpen ? "演出中" : gamePaused() ? "一時停止中" : p.name + " が考えています…") + '</p>';
        return
    }
    const sel = ctSelected.map(id => p.hand.find(c => c.id === id)).filter(Boolean),
        last = sel.at(-1),
        needsTarget = g.rules.exchange && last?.num === 7 && p.hand.length > sel.length,
        needsColor = last && !last.color;
    const legal = g.legal(ctSelected) && (!needsTarget || ctTarget !== null);
    let prompt = g.debt ? "累積 " + g.debt + "枚。重ねるか、引いて手番終了。" : g.drawn !== null ? "引いた札を出すか手番を渡す。" : "カードを選んで出す。出せない時は山札から引く。";
    if (sel.length > 1) prompt = "選択順に " + sel.map(ctLabel).join(" → ");
    if (sel.length && !g.legal(ctSelected)) prompt += "（この組み合わせは通常出札不可）";
    const declare = p.hand.length - sel.length === 1 && sel.length > 0;
    ct$("ctControls").innerHTML = '<div class="ct-control-note">' + ctEsc(prompt) + '</div><div class="ct-controls">' + (needsColor ? '<label>次の味<select id="ctColorSelect">' + ctColorOpts(ctColorChoice) + '</select></label>' : "") + (needsTarget ? '<label>7の交換<select id="ctExchangeTarget">' + ctOtherOpts(p, ctTarget) + '</select></label>' : "") + (declare ? '<label><input type="checkbox" id="ctDeclare" ' + (ctDeclared ? "checked" : "") + '> あと1枚！</label>' : "") + '<button class="primary" data-act="play" ' + (!legal ? "disabled" : "") + '>選んだ札を出す</button><button class="ghost" data-act="draw" ' + (g.drawn !== null ? "disabled" : "") + '>' + (g.debt ? g.debt + "枚引く" : "1枚引く") + '</button>' + (g.drawn !== null ? '<button class="ghost" data-act="pass">手番を渡す</button>' : "") + (sel.length ? '<button class="ghost" data-act="clear">選択解除</button>' : "") + '</div>' + (g.skills ? '<div class="ct-skill"><b>✦ ' + ctEsc(CT_SKILLS[p.name].name) + ' · ' + (p.uses ? skillRemainingLabel(CT_SKILLS[p.name], p) : "使用済") + '</b><small>' + ctEsc(CT_SKILLS[p.name].desc) + '</small>' + (g.skillAvailable() ? '<button class="ghost" data-act="skill">固有能力を使う</button>' : "") + (g.canPreviewDraw() ? '<button class="ghost" data-act="previewDraw">次の札を見る</button>' : "") + ((p.intelCards.length || p.intel) ? '<button class="ghost" data-act="intel">自分だけの調査結果を見る</button>' : "") + '</div>' : "");
    if (ct$("ctColorSelect")) ct$("ctColorSelect").onchange = e => {
        ctColorChoice = e.target.value
    };
    if (ct$("ctExchangeTarget")) ct$("ctExchangeTarget").onchange = e => {
        ctTarget = e.target.value === "" ? null : +e.target.value;
        ctRender()
    };
    if (ct$("ctDeclare")) ct$("ctDeclare").onchange = e => {
        ctDeclared = e.target.checked
    };
}

function ctInfo(html) {
    ct$("ctInfoBody").innerHTML = html;
    gameSetPaused("ct-info", true);
    ct$("ctInfo").showModal()
}

function ctSeatInfo(i) {
    const p = ctGame.players[i],
        s = CT_SKILLS[p.name];
    ctInfo('<h2>' + gameAvatar(p.name) + ' ' + ctEsc(p.name) + '</h2><p>手札 ' + p.hand.length + '枚 · ' + p.points + '点</p>' + (ctGame.skills ? '<h3>' + ctEsc(s.name) + '</h3><p>' + ctEsc(s.desc) + '</p><p>' + skillRemainingLabel(s, p) + '</p>' : ""))
}

function ctSkillDialog() {
    const g = ctGame,
        p = g.player,
        all = g.skillChoices();
    if (!all.length) return;
    const matching = ctSelected.length ? all.filter(x => x.ids?.join(",") === ctSelected.join(",")) : [],
        choices = matching.length ? matching : all;
    const describe = x => [(x.ids || []).map(id => ctLabel(p.hand.find(c => c.id === id))).join("・"), x.target != null ? g.players[x.target].name : "", x.color ? CT_COLORS[x.color].name : "", x.reclaim != null ? "回収 " + ctLabel(g.discard.find(c => c.id === x.reclaim)) : "", x.target2 != null ? g.players[x.target2].name : "", x.peek != null ? (p.name === "帝江" ? (x.peek ? "順序反転" : "順序維持") + "：" + g.deck.slice(-2).reverse().map(ctLabel).join(" / ") : "底へ " + ctLabel(g.deck.find(c => c.id === x.peek))) : "", p.name === "吐宝鼠" && g.deck.length ? "交換先 " + ctLabel(g.deck.at(-1)) : ""].filter(Boolean).join(" / ") || "発動する";
    ctInfo('<h2>' + ctEsc(CT_SKILLS[p.name].name) + '</h2><p>' + ctEsc(CT_SKILLS[p.name].desc) + '</p><label>発動内容<select id="ctSkillChoice" class="character-choice">' + choices.map((x, i) => '<option value="' + i + '">' + ctEsc(describe(x)) + '</option>').join("") + '</select></label><div id="ctSkillExtra"></div><button class="primary" id="ctSkillConfirm">発動</button>');
    const drawExtra = () => {
        const c = choices[+ct$("ctSkillChoice").value],
            last = p.hand.find(x => x.id === c.ids?.at(-1)),
            s = CT_SKILLS[p.name],
            plays = ["freeRank", "stars", "streak", "sequence"].includes(s.effect) || s.effect === "twins" && g.round % 2,
            exchange = plays && g.rules.exchange && last?.num === 7 && p.hand.length > c.ids.length,
            declare = plays && p.hand.length - c.ids.length === 1;
        ct$("ctSkillExtra").innerHTML = (exchange ? '<label>7の交換相手<select id="ctSkillTarget" class="character-choice">' + ctOtherOpts(p, null) + '</select></label>' : "") + (declare ? '<label><input id="ctSkillDeclare" type="checkbox"> あと1枚！</label>' : "")
    };
    ct$("ctSkillChoice").onchange = drawExtra;
    drawExtra();
    ct$("ctSkillConfirm").onclick = () => {
        if (g !== ctGame || g.player !== p) return;
        const target = ct$("ctSkillTarget"),
            opts = {
                target: target && target.value !== "" ? +target.value : null,
                declared: !!ct$("ctSkillDeclare")?.checked
            };
        if (g.activate(choices[+ct$("ctSkillChoice").value], opts)) {
            ct$("ctInfo").close();
            ctAfter()
        } else {
            ct$("ctSkillConfirm").textContent = "対象を選択してください"
        }
    }
}

function ctAfter() {
    const g = ctGame;
    if (!g) return;
    ctResetChoice();
    if (ctMode === "local" && g.turn !== ctViewer) ctViewer = null;
    const events = g.events.splice(0),
        rule = events.filter(e => e.kind === "rule").at(-1);
    if (rule) {
        ctFlashText = rule.title + " · " + rule.message;
        globalThis.GameAudio?.se(g.phase === "result" ? "win" : "special")
    } else ctFlashText = g.logs.at(-1)?.text || "";
    if (ct$("ctCutins").checked) ctQueue.push(...events.filter(e => e.kind === "skill"));
    if (ctQueue.length && !ctCutOpen) {
        ctTotal = ctQueue.length;
        ctNextCut()
    } else {
        ctRender();
        ctSchedule()
    }
}

function ctNextCut() {
    gameClearTimeout(ctCutTimer);
    ctCutTimer = null;
    closeGameCutin(ct$("ctCutin"));
    if (!ctQueue.length) {
        ctCutOpen = false;
        ctRender();
        ctSchedule();
        return
    }
    gameClearTimeout(ctTimer);
    ctTimer = null;
    ctCutOpen = true;
    const e = ctQueue.shift();
    setGamePortraitPlayers(ctGame.players, ctGame.round);
    gameCutin(ct$("ctCutin"), {
        portrait: ct$("ctCutImg"),
        character: ct$("ctCutCharacter"),
        title: ct$("ctCutName"),
        messages: ct$("ctCutMessage"),
        label: ct$("ctCutLabel"),
        count: ct$("ctCutCount"),
        next: ct$("ctCutNext")
    }, e.name, e.title, e.message, e.title.endsWith("に交代") ? "担当交代" : "固有スキル発動", ctTotal - ctQueue.length, ctTotal);
    globalThis.GameAudio?.se("skill");
    ctRender();
    ctCutTimer = gameTimeout(ctNextCut, 1700 / +ct$("ctSpeed").value)
}

function ctSchedule() {
    if (globalThis.TutorialMode?.active) return;
    gameClearTimeout(ctTimer);
    ctTimer = null;
    if (!ctGame || ctCutOpen || gamePaused() || ctGame.finished) return;
    const g = ctGame,
        autoRound = g.phase === "result" && ctMode === "watch";
    if (g.phase === "play" && !g.player.human || autoRound) ctTimer = gameTimeout(() => {
        if (g !== ctGame || ctCutOpen) return;
        if (autoRound) g.nextRound();
        else g.cpu();
        ctAfter()
    }, (autoRound ? 2200 : 850) / +ct$("ctSpeed").value)
}
ct$("ctCharacters").onclick = e => {
    const b = e.target.closest("[data-name]");
    if (!b || !rosterAllowed(b.dataset.name)) return;
    const n = b.dataset.name;
    ctPreviewName = n;
    if (ctPicked.includes(n)) ctPicked = ctPicked.filter(x => x !== n);
    else if (ctLimit() === 1) ctPicked = [n];
    else if (ctPicked.length < ctLimit()) ctPicked.push(n);
    ctRoster()
};
ct$("ctRandom").onclick = () => {
    ctPreviewName = rosterPool()[Math.floor(Math.random() * rosterPool().length)];
    ctPicked = ct$("ctMode").value === "human" ? [ctPreviewName] : [];
    ct$("ctSearch").value = "";
    ctRoster()
};
ct$("ctSearch").oninput = ctRoster;
for (const id of ["ctSize", "ctMode", "ctSkills", "ctBonds", "ctPriority"]) ct$(id).onchange = ctRoster;
ct$("ctStart").onclick = ctStart;
ct$("ctSeats").onclick = e => {
    const b = e.target.closest("[data-seat]");
    if (b && ctGame && !ctCutOpen) ctSeatInfo(+b.dataset.seat)
};
ct$("ctHand").onclick = e => {
    const b = e.target.closest("[data-card]");
    if (!b || !ctCanAct()) return;
    const id = +b.dataset.card;
    if (ctSelected.includes(id)) ctSelected = ctSelected.filter(x => x !== id);
    else if (ctGame.drawn !== null || ctSelected.length >= 4) ctSelected = [id];
    else if (!ctGame.rules.multi && !ctGame.rules.run && !ctGame.rules.five && CT_SKILLS[ctGame.player.name].effect !== "sequence" && CT_SKILLS[ctGame.player.name].effect !== "comeback" && CT_SKILLS[ctGame.player.name].effect !== "stealTrade") ctSelected = [id];
    else ctSelected.push(id);
    ctDeclared = false;
    ctRender()
};

function ctAction(e) {
    const b = e.target.closest("[data-act]");
    if (!b || !ctGame || ctCutOpen || gamePaused()) return;
    const a = b.dataset.act,
        g = ctGame;
    if (a === "reveal" && ctMode === "local" && g.player.human) {
        ctViewer = g.turn;
        ctRender();
        return
    }
    if (a === "nextRound" && g.phase === "result") {
        ctViewer = null;
        if (g.finished) ctStart();
        else if (g.nextRound()) ctAfter();
        return
    }
    if (!ctCanAct()) return;
    if (a === "previewDraw" && g.canPreviewDraw()) {
        ctInfo('<h2>次の通常ドロー札</h2><div class="ct-hand">' + ctCardHTML(g.deck.at(-1)) + '</div><p>能力回数は消費しません。</p>');
        return
    }
    if (a === "clear") {
        ctResetChoice();
        ctRender();
        return
    }
    if (a === "skill") {
        ctSkillDialog();
        return
    }
    if (a === "intel") {
        const p = g.player;
        ctInfo('<h2>' + ctEsc(p.intel) + '</h2><div class="ct-hand">' + p.intelCards.map(c => ctCardHTML(c)).join("") + '</div><p>能力発動時点の情報です。</p>');
        return
    }
    const ok = a === "play" ? g.play(ctSelected, ctPlayOpts()) : a === "draw" ? g.draw() : a === "pass" ? g.pass() : false;
    if (ok) {
        globalThis.GameAudio?.se(a === "draw" ? "draw" : a === "pass" ? "pass" : "card");
        ctAfter()
    }
}
ct$("ctControls").onclick = ctAction;
ct$("ctResult").onclick = ctAction;
ct$("ctPause").onclick = () => {
    const paused = GAME_PAUSE_REASONS.has("ct-manual");
    gameSetPaused("ct-manual", !paused);
    ct$("ctPause").textContent = paused ? "一時停止" : "再開";
    ctRender();
    ctSchedule()
};
ct$("ctSpeed").onchange = ctSchedule;
ct$("ctQuit").onclick = () => {
    if (!confirm("対戦を終了しますか？")) return;
    gameClearTimeout(ctTimer);
    gameClearTimeout(ctCutTimer);
    ctQueue = [];
    ctCutOpen = false;
    ctGame = null;
    setGamePortraitPlayers();
    gameSetPaused("ct-manual", false);
    ct$("ctGame").classList.add("hidden");
    ct$("ctSetup").classList.remove("hidden");
    ctRoster()
};
ct$("ctCutNext").onclick = ctNextCut;
ct$("ctSkipAll").onclick = () => {
    ctQueue = [];
    ctNextCut()
};
ct$("ctCutin").addEventListener("cancel", e => {
    e.preventDefault();
    ctQueue = [];
    ctNextCut()
});
ct$("ctInfoClose").onclick = () => ct$("ctInfo").close();
ct$("ctInfo").addEventListener("close", () => {
    ct$("ctInfoBody").innerHTML = "";
    gameSetPaused("ct-info", false);
    ctRender();
    ctSchedule()
});
gameOnPause(() => {
    if (ctGame && !ctCutOpen) {
        ctRender();
        ctSchedule()
    }
});
ctRoster();
for (const [id, mode] of [
        ["ctHumanMode", "human"],
        ["ctWatchMode", "watch"],
        ["ctLocalMode", "local"]
    ]) {
    const b = ct$(id);
    if (b) b.onclick = () => {
        ct$("ctMode").value = mode;
        ctRoster()
    }
}
if (ct$("ctRandomPlayer")) ct$("ctRandomPlayer").onchange = ctRoster;
// キャラ解放ページから戻った時と別タブで進行を更新した時に選択画面を再描画。
if (globalThis.DeerProgress && globalThis.addEventListener) {
    const refreshRoster = () => {
        if (!ct$("ctSetup").classList.contains("hidden")) ctRoster()
    };
    globalThis.addEventListener("pageshow", refreshRoster);
    globalThis.addEventListener("storage", refreshRoster)
}