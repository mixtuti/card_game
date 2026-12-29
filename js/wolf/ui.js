"use strict";
const w$ = id => document.getElementById(id),
    wEscape = x => String(x ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    } [c]));
const portrait = name => {
        const p = wg?.players.find(x => x.name === name);
        return gamePortraitPath(name, p && p.darkDay === wg?.day ? {
            name,
            dark: true
        } : null)
    },
    face = name => '<img src="' + portrait(name) + '" alt="">';
// 会話の表示はゲーム進行とは別管理。1発言ずつ読み終えるまで次のCPU・選択肢を進めない。
let wSceneCursor = 0,
    wSceneQueue = [],
    wSceneCurrent = null,
    wSceneWaiting = false,
    wAutoRead = true,
    wShowEffects = false;
let wg = null,
    wMode = "human",
    wPicked = [],
    wViewer = null,
    wCard = null,
    wTarget = null,
    wValue = null,
    wClock = null,
    wPaused = false,
    wSkillTarget = null,
    wCutQueue = [],
    wCutOpen = false,
    wCutTimer = null,
    wCutTotal = 0;
const phaseNames = {
    night: "夜",
    dawn: "朝",
    discussion: "昼・議論",
    vote: "投票",
    dusk: "夕暮れ",
    finish: "決着"
};
// 役職の絵柄はキャラクターの正体とは別の共通カード。拡大時に個人情報は表示しない。
const W_ROLE_ART = new Set(["seer", "guard", "medium", "villager", "wolf", "mad"]);

function wRoleImage(role) {
    const r = W_ROLES[role];
    return W_ROLE_ART.has(role) ? "assets/roles/" + role + ".webp" : gamePortraitPath(r.icon)
}

function wRoleCard(role, extra = "") {
    const r = W_ROLES[role];
    return '<div class="wolf-private-card ' + (r.side === "wolf" ? "wolf" : "") + '"><button type="button" class="wolf-role-art role-illustration" data-role-card="' + role + '" aria-label="' + r.name + 'のカードを拡大"><img src="' + wRoleImage(role) + '" alt="' + r.name + '"><span>' + r.mark + '</span></button><div><h3>' + r.name + ' <small>· ' + (r.side === "wolf" ? "人狼陣営" : "村人陣営") + '</small></h3><p>' + r.desc + '</p>' + extra + '</div></div>'
}

function wComp(roles) {
    return Object.entries(W_ROLES).filter(([k]) => roles.includes(k)).map(([k, r]) => '<button type="button" class="wolf-role-pill" data-role-card="' + k + '" aria-label="' + r.name + 'のカードを見る"><img src="' + wRoleImage(k) + '" alt=""><span>' + r.name + ' ×' + roles.filter(x => x === k).length + '</span></button>').join("")
}

function wRoleOpen(role) {
    if (!Object.hasOwn(W_ROLES, role)) return;
    const r = W_ROLES[role];
    w$("wRoleDetailTitle").textContent = r.name + " · " + (r.side === "wolf" ? "人狼陣営" : "村人陣営");
    w$("wRoleDetailImg").src = wRoleImage(role);
    w$("wRoleDetailImg").alt = r.name;
    w$("wRoleDetailDesc").textContent = r.desc;
    wDialog("wRoleDetail", "wolf-role-card")
}

function wNum() {
    return +w$("wSize").value
}

function wHum() {
    return wMode === "watch" ? 0 : wMode === "human" ? 1 : +w$("wHumans").value
}

function wLimit() {
    return wMode === "watch" ? wNum() : wHum()
}

function wSetupRender() {
    const n = wNum(),
        old = +w$("wHumans").value || 2;
    w$("wHumans").innerHTML = Array.from({
        length: n - 1
    }, (_, i) => '<option value="' + (i + 2) + '">' + (i + 2) + '人</option>').join("");
    w$("wHumans").value = Math.min(n, old);
    wPicked = wPicked.slice(0, wLimit());
    w$("wLocalSettings").hidden = wMode !== "local";
    document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === wMode)));
    w$("wComposition").innerHTML = wComp(W_COUNTS(n));
    w$("wSkillPreview").innerHTML = wPicked.length ? wPicked.slice(-1).map(n => {
        const s = W_SKILLS[n];
        return "<div><b>" + wEscape(n) + " · " + wEscape(s.name) + "</b><p>" + wEscape(s.desc) + "</p><small>" + W_SKILL_PHASE[s.phase] + " · " + wolfSkillLimit(s) + "</small></div>"
    }).join("") : "キャラクターを選ぶと固有能力を確認できます。";
    w$("wSelection").textContent = (wMode === "watch" ? "観戦メンバー" : "手動プレイヤー") + " " + wPicked.length + "/" + wLimit() + " · 空き席はランダム";
    const search = w$("wSearch").value.trim().toLowerCase();
    w$("wCharacters").innerHTML = Object.keys(CHARACTERS).filter(n => n.toLowerCase().includes(search)).map(n => '<button class="character-option" type="button" data-name="' + wEscape(n) + '" aria-pressed="' + wPicked.includes(n) + '">' + face(n) + '<span>' + wEscape(n) + (wPicked.includes(n) ? " · " + (wPicked.indexOf(n) + 1) : "") + '</span></button>').join("");
}

function wResetScenes() {
    wSceneCursor = wg?.publicLog.length || 0;
    wSceneQueue = [];
    wSceneCurrent = null;
    wSceneWaiting = false;
    wAutoRead = true;
    wShowEffects = false
}

function wCollectScenes() {
    const log = wg.publicLog;
    for (let i = wSceneCursor; i < log.length; i++) {
        const e = log[i];
        if (["speech", "answer", "reaction"].includes(e.kind) && e.actor != null) wSceneQueue.push({
            ...e,
            index: i
        })
    }
    wSceneCursor = log.length;
    if (!wSceneWaiting && wSceneQueue.length) {
        wSceneCurrent = wSceneQueue.shift();
        wSceneWaiting = true
    }
}

function wAdvanceScene() {
    if (!wg || wCutOpen || !wSceneWaiting || gamePaused()) return;
    if (wSceneQueue.length) wSceneCurrent = wSceneQueue.shift();
    else wSceneWaiting = false;
    wRender();
    wSchedule()
}

function wSceneHTML(v, p) {
    const e = wSceneCurrent?.day === v.day ? wSceneCurrent : null,
        actor = e?.actor ?? p?.i,
        listener = e?.target != null && e.target !== actor ? e.target : null;
    const name = e && actor != null ? wg.label(actor) : "鹿人店";
    const speech = e ? (e.spoken || e.text.replace(/^[^：]+：\s*/, "")) : "話し合いが始まった。誰が何を知っているのだろう？";
    const shown = e?.changes?.length ? '<div class="wolf-vn-changes">' + e.changes.map(x => '<span class="' + (x.delta > 0 ? 'bad' : 'good') + '">' + wEscape(wg.label(x.i)) + '　疑い ' + (x.delta > 0 ? "+" : "") + x.delta + '</span>').join("") + '</div>' : "";
    const figure = (i, quiet = false) => i == null ? "" : '<div class="wolf-vn-person ' + (quiet ? "listening" : "speaking") + '">' + face(wg.label(i)) + '<b>' + wEscape(wg.label(i)) + '</b></div>';
    return '<div class="wolf-vn-visual">' + figure(actor) + figure(listener, true) + '</div><div class="wolf-vn-box"><div class="wolf-vn-name">' + wEscape(name || "鹿人店") + (listener != null ? '<small> → ' + wEscape(wg.label(listener)) + '</small>' : "") + '</div><div class="wolf-vn-line" role="status" aria-live="polite">' + wEscape(speech) + '</div>' + shown + '<div class="wolf-vn-controls"><button type="button" class="wolf-vn-toggle" data-vn="auto" aria-pressed="' + wAutoRead + '">自動送り ' + (wAutoRead ? "ON" : "OFF") + '</button><button type="button" class="wolf-vn-toggle" data-vn="effects" aria-pressed="' + wShowEffects + '">効果予告 ' + (wShowEffects ? "ON" : "OFF") + '</button><span class="wolf-vn-spacer"></span>' + (wSceneWaiting ? '<button type="button" class="wolf-vn-next" data-vn="next">次へ ▸</button>' : "") + '</div></div>'
}

function wPrivateActor() {
    if (!wg || wg.ended) return null;
    if (wMode === "human") return 0;
    if (wMode === "local" && wg.player?.human && wViewer === wg.turn) return wViewer;
    return null
}

function wPrivateSummary(i) {
    const pv = wg.privateView(i),
        r = W_ROLES[pv.role],
        sk = W_SKILLS[wg.label(i)];
    return '<button class="wolf-private-summary wolf-private-card ' + (r.side === "wolf" ? "wolf" : "") + '" type="button" data-private="own"><img src="' + wRoleImage(pv.role) + '" alt=""><span><b>' + wEscape(wg.label(i)) + ' · ' + r.name + '</b><small>' + (wg.skillsEnabled ? wEscape(sk.name) + " / " : "") + '役職・能力・調査結果を見る</small></span><span class="wolf-private-arrow">›</span></button>'
}

function wOpenPrivate() {
    const i = wPrivateActor();
    if (i == null) return;
    w$("wPrivateDetailBody").innerHTML = wPrivateHTML(i);
    wDialog("wPrivateDetail", "wolf-private");
    w$("wPrivateDetail").addEventListener("close", () => {
        w$("wPrivateDetailBody").innerHTML = ""
    }, {
        once: true
    })
}

function wStart() {
    const n = wNum(),
        h = wHum(),
        names = [...wPicked];
    for (const x of wShuffle(Object.keys(CHARACTERS).filter(x => !names.includes(x)), Math.random)) {
        if (names.length >= n) break;
        names.push(x)
    }
    wg = new WolfGame(names, {
        humans: h,
        discussion: +w$("wDiscussion").value,
        skills: w$("wSkills").checked
    });
    wResetScenes();
    wViewer = null;
    wSkillTarget = null;
    wCard = wTarget = wValue = null;
    wCloseCut(false);
    wPaused = false;
    gameSetPaused("wolf-manual", false);
    w$("wPause").textContent = "一時停止";
    w$("wFxToggle").textContent = w$("wSkillCutins").checked ? "演出 ON" : "演出 OFF";
    w$("wReveal").checked = false;
    w$("wSetup").hidden = true;
    w$("wGame").hidden = false;
    w$("wRevealLabel").hidden = wMode !== "watch";
    wRender();
    wSchedule()
}

function wActor() {
    return wg?.player
}

function wPublicLog(log) {
    return log.map(e => '<div class="wolf-log-entry ' + e.kind + '"><span class="day-label">第' + e.day + '日 · ' + (phaseNames[e.phase] || "") + '</span><div class="wolf-dialogue">' + (e.actor != null ? face(wg.label(e.actor)) : '') + '<span>' + wEscape(e.text) + '</span></div></div>').join("")
}

function wHistoryHTML() {
    return wPublicLog(wg.publicLog) + wg.voteHistory.map(v => '<div class="wolf-log-entry tally">第' + v.day + '日 ' + (v.runoff ? "決選" : "投票") + '<div>' + v.ballots.map(b => wEscape(wg.label(b.from)) + ' → ' + wEscape(wg.label(b.to)) + (b.weight > 1 ? "（" + b.weight + "票）" : "")).join(" ／ ") + '</div></div>').join("")
}

function wOptions(targets) {
    return '<option value="">相手を選択</option>' + targets.map(q => '<option value="' + q.i + '" ' + (q.i === wTarget ? "selected" : "") + '>' + wEscape(q.name) + (q.alive ? "" : "（脱落）") + '</option>').join("")
}

function wPrivateHTML(i) {
    const pv = wg.privateView(i),
        p = wg.players[i],
        allies = pv.allies.length ? '<div>仲間：' + pv.allies.map(j => wEscape(wg.label(j))).join("、") + '</div>' : "",
        intel = pv.intel.map(x => '<div>第' + x.day + '夜 ' + wEscape(wg.label(x.target)) + '：' + (x.result === "wolf" ? "人狼" : "人間") + '</div>').join("");
    const s = W_SKILLS[p.name],
        ownSkill = wg.skillsEnabled ? '<div class="wolf-own-skill"><b>固有能力：' + wEscape(s.name) + '</b><span>' + wEscape(s.desc) + '</span><small>' + W_SKILL_PHASE[s.phase] + ' · ' + (s.scope === "repeat" ? "各日1回" : "残り" + pv.skillUses + "回") + (pv.skillUsedDay === wg.day ? " · 本日使用済" : "") + (p.name === "盘湖" ? " · 使用した議論札 " + Math.min(5, pv.regularUsed) + "/5種" : "") + '</small>' + pv.skillIntel.map(x => '<div class="wolf-intel">第' + x.day + '日 ' + wEscape(x.text) + '</div>').join("") + '</div>' : "";
    return wRoleCard(pv.role, '<div class="wolf-intel">' + allies + intel + '</div>') + ownSkill
}

function wRender() {
    if (!wg) return;
    const p = wActor(),
        v = wg.publicView(),
        phase = v.phase,
        reading = wSceneWaiting,
        novel = phase === "discussion" || reading,
        shownActor = reading ? wSceneCurrent?.actor : v.turn,
        show = wMode === "watch" && w$("wReveal").checked;
    w$("wBoard").className = "wolf-board " + (phase === "night" ? "night" : phase === "finish" ? "finish" : novel ? "discussion" : "");
    w$("wDay").textContent = "第" + v.day + "日 · " + phaseNames[phase] + " · 生存 " + wg.alive.length + "/" + v.players.length;
    w$("wBanner").innerHTML = (reading && wSceneCurrent ? face(wg.label(wSceneCurrent.actor)) + " " + wEscape(wg.label(wSceneCurrent.actor)) + " の発言" : p ? face(p.name) + " " + wEscape(p.name) + " の番" : phase === "finish" ? "✦ " + (v.winner === "wolf" ? "人狼陣営" : "村人陣営") + " 勝利" : phase === "dawn" ? "☀ 朝が来た" : "☾ 日が暮れる");
    w$("wSeats").innerHTML = v.players.map(q => {
        const role = q.role || (show ? wg.players[q.i].role : null);
        return '<div class="wolf-seat ' + (q.i === shownActor ? "current " : "") + (q.alive ? "" : "dead") + '">' + face(q.name) + '<b>' + wEscape(q.name) + '</b><small>' + (q.alive ? (q.human ? "人間" : "CPU") : "脱落") + '</small>' + (role ? '<button type="button" class="wolf-revealed-role" data-role-card="' + role + '"><img src="' + wRoleImage(role) + '" alt="">' + W_ROLES[role].name + '</button>' : "") + (q.claim ? '<small>CO：' + W_ROLES[q.claim].name + '</small>' : "") + (q.alive && phase !== "night" ? '<div class="wolf-suspicion">疑い ' + (q.suspicion > 0 ? "+" : "") + q.suspicion + (q.questions.length ? " · 質問 " + q.questions.length : "") + '</div>' : "") + '</div>'
    }).join("");
    w$("wNotice").textContent = wg.pendingQuestion ? wg.label(wg.pendingQuestion.from) + " → " + wg.label(wg.pendingQuestion.to) + "：" + W_CARDS[wg.pendingQuestion.card].name : v.notice;
    w$("wNotice").hidden = novel;
    w$("wLatestDialogue").innerHTML = novel ? wSceneHTML(v, p) : "";
    w$("wLatestDialogue").hidden = !novel;
    w$("wSkillList").innerHTML = wg.skillsEnabled ? wSkillList(false) : "固有能力なし";
    w$("wPublicComposition").innerHTML = wComp(v.composition);
    const visibleLog = reading && wSceneCurrent ? v.log.slice(0, wSceneCurrent.index + 1) : v.log;
    w$("wLog").innerHTML = wPublicLog(visibleLog.slice(-18));
    w$("wLog").scrollTop = w$("wLog").scrollHeight;
    let privateHTML = "",
        actionHTML = "",
        resultHTML = "";
    const own = wPrivateActor();
    if (own != null && !reading) privateHTML = wPrivateSummary(own);
    if (reading) {
        actionHTML = "";
    } else if (wg.ended) {
        resultHTML = '<div class="wolf-result"><h2>' + wEscape(v.notice) + '</h2><p>' + v.players.filter(q => q.side === v.winner).map(q => wEscape(q.name)).join("、") + '</p><button data-act="restart" class="primary">もう一度遊ぶ</button></div>'
    } else if (phase === "dawn" || phase === "dusk") {
        if (wMode !== "watch") actionHTML = '<div class="wolf-actions"><button class="primary" data-act="advance">' + (phase === "dawn" ? "昼の議論へ" : "次の夜へ") + '</button></div>';
        else actionHTML = '<div class="wolf-description">次の場面へ進みます…</div>'
    } else if (p?.human) {
        if (wMode === "local" && wViewer !== p.i) actionHTML = '<div class="wolf-private-cover"><p>ほかの人に画面を見せないよう、' + wEscape(p.name) + ' の担当者に端末を渡してください。</p><button class="primary" data-act="reveal">自分の役職・行動を表示</button></div>';
        else if (phase === "night") {
            const targets = wg.nightTargets();
            const label = p.role === "seer" ? "占う相手" : p.role === "guard" ? "護衛する相手" : "襲撃する相手";
            actionHTML = '<div class="wolf-actions"><h3>' + (targets.length ? label : "今夜の行動") + '</h3><div class="wolf-command">' + (targets.length ? '<select id="wTarget" aria-label="' + label + '">' + wOptions(targets) + '</select>' : "") + '<button class="primary" data-act="night" ' + (targets.length && wTarget === null ? "disabled" : "") + '>' + (targets.length ? "決定" : "夜を過ごす") + '</button></div></div>'
        } else if (phase === "discussion" && wg.pendingQuestion) {
            const options = wg.answerOptions(),
                effects = wg.answerEffects();
            actionHTML = '<div class="wolf-actions wolf-answer-panel"><h3>' + wEscape(p.name) + ' は何と答える？</h3><div class="wolf-answer-grid">' + Object.entries(options).map(([k, line]) => '<button type="button" class="wolf-card wolf-answer" data-act="answer" data-answer="' + k + '"><span>「' + wEscape(line) + '」</span>' + ((wShowEffects || k === "rebut") ? '<small class="' + (effects[k].self < 0 ? "good" : effects[k].self > 0 ? "bad" : "") + '">' + wEscape(effects[k].hint) + '</small>' : "") + '</button>').join('') + '</div></div>'
        } else if (phase === "discussion") {
            const cards = wg.cards(),
                selected = cards.includes(wCard) ? wCard : null;
            let fields = "",
                valid = false;
            if (selected) {
                if (W_CARDS[selected].target || selected === "report") fields += '<select id="wTarget" aria-label="発言の対象">' + wOptions(wg.targets(p.i, selected)) + '</select>';
                if (selected === "claim") fields += '<select id="wValue" aria-label="名乗る役職"><option value="">役職を選択</option>' + W_CLAIMS.map(r => '<option value="' + r + '" ' + (wValue === r ? "selected" : "") + '>' + W_ROLES[r].name + '</option>').join("") + '</select>';
                if (selected === "report") fields += '<select id="wValue" aria-label="報告結果"><option value="">結果を選択</option><option value="wolf" ' + (wValue === "wolf" ? "selected" : "") + '>人狼</option><option value="human" ' + (wValue === "human" ? "selected" : "") + '>人間</option></select>';
                valid = (!(W_CARDS[selected].target || selected === "report") || wTarget !== null) && (!["claim", "report"].includes(selected) || wValue !== null)
            }
            const preview = valid ? wg.dialogue(p.i, selected, wTarget, "", wValue) : "";
            actionHTML = '<div class="wolf-actions"><h3>' + wEscape(p.name) + ' の発言 · ' + (wg.spoke + 1) + '/' + wg.discussion + '回目</h3><div class="wolf-cards">' + cards.map(c => '<button class="wolf-card ' + (selected === c ? "selected" : "") + '" data-card="' + c + '" ' + ((W_CARDS[c].target || c === "report") && !wg.targets(p.i, c).length ? "disabled" : "") + '><span class="wolf-mark">' + W_CARDS[c].mark + '</span>' + W_CARDS[c].name + '</button>').join("") + '</div><div class="wolf-description">' + (selected ? W_CARDS[selected].desc : "話したい内容を選んでください。") + '</div><div class="wolf-command">' + fields + '</div>' + (preview ? '<div class="wolf-speech-preview">「' + wEscape(preview) + '」</div>' : "") + '<button class="primary wolf-speak-button" data-act="speak" ' + (!valid ? "disabled" : "") + '>このセリフを話す</button></div>'
        } else if (phase === "vote") actionHTML = '<div class="wolf-actions"><h3>' + (wg.runoff ? "決選投票" : "追放投票") + '</h3><p class="wolf-description">投票先は全員が投票するまで非公開。</p><div class="wolf-command"><select id="wTarget" aria-label="投票先">' + wOptions(wg.voteTargets()) + '</select><button class="primary" data-act="vote" ' + (wTarget === null ? "disabled" : "") + '>投票する</button></div></div>'
    } else actionHTML = '<div class="wolf-description">CPUが行動を考えています…</div>';
    let skillHTML = "";
    if (!reading && wg.skillsEnabled && p?.human && (wMode !== "local" || wViewer === p.i) && wg.skillAvailable(p.i)) {
        const sk = wg.skill(p),
            ts = wg.skillTargets(p.i),
            needs = wg.skillNeedsTarget(sk);
        skillHTML = '<div class="wolf-active-skill"><b>✦ ' + wEscape(sk.name) + '</b><div class="wolf-command">' + (needs ? '<select id="wSkillTarget" aria-label="固有能力の対象"><option value="">相手を選択</option>' + ts.map(q => '<option value="' + q.i + '" ' + (q.i === wSkillTarget ? "selected" : "") + '>' + wEscape(q.name) + '</option>').join("") + '</select>' : "") + '<button id="wUseSkill" class="primary" ' + (needs && wSkillTarget === null ? "disabled" : "") + '>固有能力を使う</button></div></div>'
    }
    w$("wSkillActions").innerHTML = skillHTML;
    w$("wPrivate").innerHTML = privateHTML;
    w$("wActions").innerHTML = actionHTML;
    w$("wResult").innerHTML = resultHTML;
}

function wSkillList(details) {
    return wg.publicView().players.map(p => {
        const s = W_SKILLS[p.name];
        return '<div class="wolf-skill-row">' + face(p.name) + '<div><b>' + wEscape(p.name) + ' · ' + wEscape(s.name) + '</b><small>' + W_SKILL_PHASE[s.phase] + ' · ' + (p.skillUses === null ? "回数非公開" : s.scope === "repeat" ? "各日1回" : "残り" + p.skillUses + "回") + '</small>' + (details ? '<p>' + wEscape(s.desc) + '</p>' : "") + '</div></div>'
    }).join("")
}

function wVisibleEvents(viewer) {
    return wg.drainCutins().filter(e => (e.kind === "speech" ? false : w$("wSkillCutins").checked) && (e.privateTo === null || e.privateTo === viewer || wMode === "watch" && w$("wReveal").checked)).map(e => ({
        ...e,
        detail: e.privateDetail && (e.actor === viewer || wMode === "watch" && w$("wReveal").checked) ? e.detail + "： " + e.privateDetail : e.detail
    }))
}

function wOpenEvents(events) {
    if (!events.length) {
        wSchedule();
        return
    }
    wCutQueue = events;
    wCutTotal = events.length;
    wShowCut()
}

function wShowCut() {
    clearTimeout(wCutTimer);
    wCutTimer = null;
    if (!wCutQueue.length) {
        wCloseCut(true);
        return
    }
    const e = wCutQueue[0],
        p = wg.players[e.actor],
        d = w$("wCutin");
    gameClearTimeout(wClock);
    wClock = null;
    wCutOpen = true;
    w$("wCutImg").src = portrait(p.name);
    w$("wCutCharacter").textContent = p.name;
    w$("wCutLabel").textContent = e.kind === "skill" ? "固有スキル発動" : "議論カード発言";
    w$("wCutName").textContent = e.title;
    w$("wCutMessage").textContent = e.detail;
    w$("wCutCount").textContent = (wCutTotal - wCutQueue.length + 1) + " / " + wCutTotal;
    w$("wCutContent").style?.setProperty("--accent", CHARACTERS[p.name].color);
    if (!d.open) d.showModal();
    globalThis.GameAudio?.se(e.kind === "skill" ? "skill" : "card");
    wCutTimer = setTimeout(() => {
        wCutQueue.shift();
        wShowCut()
    }, Math.max(450, (e.kind === "skill" ? 1600 : 1200) / +w$("wSpeed").value))
}

function wCloseCut(resume) {
    clearTimeout(wCutTimer);
    wCutTimer = null;
    wCutQueue = [];
    wCutOpen = false;
    if (w$("wCutin").open) w$("wCutin").close();
    if (resume) wSchedule()
}

function wAfter() {
    const viewer = wMode === "human" ? 0 : wMode === "local" ? wViewer : null,
        events = wVisibleEvents(viewer);
    globalThis.GameAudio?.se(wg.ended ? "win" : wg.phase === "dawn" || wg.phase === "dusk" ? "special" : "card");
    wViewer = null;
    wSkillTarget = null;
    wCard = wTarget = wValue = null;
    wCollectScenes();
    wRender();
    wOpenEvents(events)
}

function wSkillAfter() {
    const viewer = wMode === "human" ? 0 : wMode === "local" ? wViewer : null,
        events = wVisibleEvents(viewer);
    wSkillTarget = null;
    wCard = wTarget = wValue = null;
    wCollectScenes();
    wRender();
    wOpenEvents(events)
}

function wSchedule() {
    gameClearTimeout(wClock);
    wClock = null;
    if (!wg || wCutOpen) return;
    const speed = +w$("wSpeed").value || 1;
    if (wSceneWaiting) {
        if (wAutoRead) {
            const chars = (wSceneCurrent?.spoken || wSceneCurrent?.text || "").length,
                ms = Math.max(350, Math.min(3900, 950 + chars * 60) / speed);
            wClock = gameTimeout(() => {
                wClock = null;
                wAdvanceScene()
            }, ms)
        }
        return
    }
    if (wg.ended) return;
    const auto = wg.player && !wg.player.human || wMode === "watch" && ["dawn", "dusk"].includes(wg.phase);
    if (!auto) return;
    const ms = (wg.phase === "discussion" ? 360 : wg.phase === "night" ? 400 : wg.phase === "vote" ? 550 : 1500) / speed;
    wClock = gameTimeout(() => {
        wClock = null;
        if (!wg || wg.ended || wSceneWaiting) return;
        const ok = wg.player ? wg.cpu() : wg.advance();
        if (ok) wAfter()
    }, ms)
}

function wExit() {
    wCloseCut(false);
    gameClearTimeout(wClock);
    wClock = null;
    wg = null;
    wResetScenes();
    wViewer = null;
    gameSetPaused("wolf-manual", false);
    w$("wGame").hidden = true;
    w$("wSetup").hidden = false;
    wSetupRender()
}
w$("wSize").innerHTML = Array.from({
    length: 9
}, (_, i) => '<option value="' + (i + 4) + '" ' + (i === 5 ? "selected" : "") + '>' + (i + 4) + '人</option>').join("");
document.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => {
    wMode = b.dataset.mode;
    wPicked = [];
    wSetupRender()
});
w$("wSize").onchange = w$("wHumans").onchange = w$("wSearch").oninput = wSetupRender;
w$("wRandom").onclick = () => {
    wPicked = [];
    wSetupRender()
};
w$("wCharacters").onclick = e => {
    const b = e.target.closest("[data-name]");
    if (!b) return;
    const n = b.dataset.name;
    if (wPicked.includes(n)) wPicked = wPicked.filter(x => x !== n);
    else if (wLimit() === 1) wPicked = [n];
    else if (wPicked.length < wLimit()) wPicked.push(n);
    wSetupRender()
};
w$("wStart").onclick = wStart;
w$("wExit").onclick = () => {
    if (wg?.ended || confirm("対戦を終了して戻りますか？")) wExit()
};
w$("wPause").onclick = () => {
    wPaused = !wPaused;
    gameSetPaused("wolf-manual", wPaused);
    w$("wPause").textContent = wPaused ? "再開" : "一時停止"
};
w$("wSpeed").onchange = wSchedule;
w$("wReveal").onchange = wRender;
w$("wCatalogLink").onclick = () => {
    if (wg && !wg.ended) {
        wPaused = true;
        gameSetPaused("wolf-manual", true);
        w$("wPause").textContent = "再開"
    }
};
w$("wFxToggle").onclick = () => {
    const on = w$("wSkillCutins").checked;
    w$("wSkillCutins").checked = !on;
    w$("wFxToggle").textContent = on ? "演出 OFF" : "演出 ON"
};
w$("wActions").onchange = e => {
    if (e.target.id === "wTarget") wTarget = e.target.value === "" ? null : +e.target.value;
    if (e.target.id === "wValue") wValue = e.target.value || null;
    wRender()
};
w$("wActions").onclick = e => {
    const b = e.target.closest("button");
    if (!b || b.disabled || !wg || wSceneWaiting) return;
    if (b.dataset.card) {
        wCard = b.dataset.card;
        wTarget = wValue = null;
        wRender();
        return
    }
    const p = wActor();
    switch (b.dataset.act) {
        case "reveal":
            wViewer = p.i;
            wRender();
            return;
        case "advance":
            if (wg.advance()) wAfter();
            return;
        case "night":
            if (p?.human && wg.night(p.i, wTarget)) wAfter();
            return;
        case "answer":
            if (p?.human && wg.answer(p.i, b.dataset.answer)) wAfter();
            return;
        case "speak":
            if (p?.human && wg.speak(p.i, wCard, wTarget, wValue)) wAfter();
            return;
        case "vote":
            if (p?.human && wg.vote(p.i, wTarget)) wAfter();
            return
    }
};
w$("wSkillActions").onchange = e => {
    if (e.target.id === "wSkillTarget") wSkillTarget = e.target.value === "" ? null : +e.target.value;
    wRender()
};
w$("wSkillActions").onclick = e => {
    if (!wSceneWaiting && e.target.id === "wUseSkill" && !e.target.disabled && wg?.player?.human && (wMode !== "local" || wViewer === wg.turn) && wg.activateSkill(wg.turn, wSkillTarget)) wSkillAfter()
};
w$("wCutNext").onclick = () => {
    wCutQueue.shift();
    wShowCut()
};
w$("wCutSkip").onclick = () => wCloseCut(true);
w$("wCutin").oncancel = e => {
    e.preventDefault();
    wCloseCut(true)
};
w$("wResult").onclick = e => {
    if (e.target.dataset.act === "restart") wStart()
};

function wDialog(id, reason) {
    const d = w$(id);
    gameSetPaused(reason, true);
    d.showModal();
    d.addEventListener("close", () => gameSetPaused(reason, false), {
        once: true
    })
}
w$("wRulesBtn").onclick = () => wDialog("wRules", "wolf-rules");
w$("wRulesClose").onclick = () => w$("wRules").close();
w$("wHistoryBtn").onclick = () => {
    if (wg) {
        w$("wHistoryContent").innerHTML = wHistoryHTML();
        wDialog("wHistory", "wolf-history")
    }
};
w$("wHistoryClose").onclick = () => w$("wHistory").close();
w$("wSkillInfoBtn").onclick = () => {
    if (wg) {
        w$("wSkillInfoContent").innerHTML = wg.skillsEnabled ? wSkillList(true) : "固有能力なし";
        wDialog("wSkillInfo", "wolf-skills")
    }
};
w$("wSkillInfoClose").onclick = () => w$("wSkillInfo").close();
w$("wRoleGuide").innerHTML = Object.keys(W_ROLES).map(r => wRoleCard(r)).join("");
for (const id of ["wComposition", "wPublicComposition", "wRoleGuide", "wPrivateDetailBody", "wSeats"]) w$(id).onclick = e => {
    const b = e.target.closest("[data-role-card]");
    if (b) wRoleOpen(b.dataset.roleCard)
};
w$("wRoleDetailClose").onclick = () => w$("wRoleDetail").close();
w$("wPrivate").onclick = e => {
    if (e.target.closest("[data-private]")) wOpenPrivate()
};
w$("wPrivateDetailClose").onclick = () => w$("wPrivateDetail").close();
w$("wLatestDialogue").onclick = e => {
    const b = e.target.closest("[data-vn]");
    if (!b || !wg) return;
    switch (b.dataset.vn) {
        case "next":
            wAdvanceScene();
            break;
        case "auto":
            wAutoRead = !wAutoRead;
            wRender();
            wSchedule();
            break;
        case "effects":
            wShowEffects = !wShowEffects;
            wRender();
            break
    }
};
wSetupRender();