"use strict";
const sn$ = id => document.getElementById(id),
    snIcon = n => gamePortraitPath(n);
let snGame = null,
    snChosen = NAMES[0],
    snWatch = false,
    snSeatsChosen = [],
    snPaused = false,
    snSelected = null,
    snTimer = null,
    snCutTimer = null,
    snCutQueue = [],
    snCutActive = false,
    snCutTotal = 0;

function snRoster() {
    setGamePortraitPlayers();
    takeSelectionPreview("snChars", "snPreview");
    snWatch = sn$(" snMode".trim()).value === "watch";
    const randomLabel = sn$("snRandomPlayer")?.closest?.("label");
    if (randomLabel) randomLabel.hidden = snWatch;
    const max = +sn$(" snSize".trim()).value;
    snChosen = rosterOne(snChosen);
    snSeatsChosen = rosterSeats(snSeatsChosen).slice(0, max);
    sn$("snPickLabel").textContent = "神獣を選ぶ";
    if (sn$("snRosterNote")) sn$("snRosterNote").textContent = snWatch ? "観戦する神獣 " + snSeatsChosen.length + "/" + max + "組（空席はランダム）" : "使用する神獣を1組選んでください。";
    sn$("snHumanMode")?.classList.toggle("mode-active", !snWatch);
    sn$("snWatchMode")?.classList.toggle("mode-active", snWatch);
    const query = sn$("snSearch")?.value?.trim().toLowerCase() || "";
    sn$("snChars").innerHTML = rosterCharacters().filter(c => c.name.toLowerCase().includes(query) || c.icon.toLowerCase().includes(query)).map(c => {
        const n = c.name;
        if (!rosterAllowed(n)) return rosterLockedButton(n);
        const i = snSeatsChosen.indexOf(n),
            selected = snWatch ? i >= 0 : n === snChosen;
        return '<button type="button" class="character-option' + (selected ? " selected" : "") + '" data-name="' + n + '" aria-pressed="' + selected + '" style="--accent:' + c.color + '">' + (snWatch && selected ? '<span class="seat-number">' + (i + 1) + '</span>' : '') + '<img src="' + snIcon(n) + '" alt=""><span>' + n + '</span></button>'
    }).join("");
    sn$("snChars").querySelectorAll("button").forEach(b => b.onclick = () => {
        if (!rosterAllowed(b.dataset.name)) return;
        snChosen = b.dataset.name;
        if (snWatch) {
            if (snSeatsChosen.includes(snChosen)) snSeatsChosen = snSeatsChosen.filter(n => n !== snChosen);
            else if (snSeatsChosen.length < max) snSeatsChosen.push(snChosen)
        }
        snRoster()
    });
    const sk = SN_SKILLS[snChosen];
    sn$("snPreview").innerHTML = "<div><strong>" + snChosen + " · " + sk.name + "</strong><small>" + sk.desc + "　" + skillLimitLabel(sk) + "</small></div>" + bondPreview(snChosen, "snack");
    placeSelectionPreview("snChars", "snPreview", snChosen, 4);
    renderBondSetup(sn$("snBondSetup"), snWatch ? snSeatsChosen : sn$("snRandomPlayer").checked ? [] : [snChosen], max, sn$("snSkills").checked && sn$("snBonds").checked, sn$("snPartner").checked)
}

function snCard(c, inter = false, legal = true) {
    const r = SN_RANK[c.n] || c.n,
        cls = "df-card" + ("♥♦".includes(c.s) ? " red" : "") + (inter && snSelected === c.id ? " selected" : "") + (inter && !legal ? " unavailable" : ""),
        face = {
            11: "j",
            12: "q",
            13: "k"
        } [c.n];
    return '<' + (inter ? 'button type="button" data-id="' + c.id + '" aria-pressed="' + (snSelected === c.id) + '" ' + (!legal ? 'disabled' : '') : 'div') + ' class="' + cls + '"><span class="corner">' + r + '<br>' + c.s + '</span>' + (face ? '<img src="' + cardArtPath(face) + '" alt="">' : '<span class="middle"><b>' + r + '</b>' + c.s + '</span>') + '</' + (inter ? 'button' : 'div') + '>'
}

function snCancel() {
    gameClearTimeout(snTimer);
    gameClearTimeout(snCutTimer);
    snCutQueue = [];
    snCutActive = false;
    closeGameCutin(sn$("snCutin"))
}

function snStart(fixed = null) {
    snCancel();
    snWatch = sn$("snMode").value === "watch";
    const count = Array.isArray(fixed) ? fixed.length : +sn$("snSize").value;
    let names = rosterSeats(Array.isArray(fixed) ? fixed.slice() : snWatch ? snSeatsChosen.slice(0, count) : [randomPlayerChoice("snRandomPlayer", snChosen)]);
    if (!Array.isArray(fixed) && sn$("snPartner").checked && sn$("snBonds").checked && sn$("snSkills").checked) includeBondPartner(names, count);
    names = rosterMatchSeats(names, count);
    snGame = new SnackGame(names, Math.random, {
        skills: sn$("snSkills").checked,
        bonds: sn$("snBonds").checked
    });
    globalThis.DeerProgress?.begin(snGame, "snack", !snWatch);
    snPaused = false;
    snSelected = null;
    sn$("snSetup").classList.add("hidden");
    sn$("snGame").classList.remove("hidden");
    snUpdate()
}

function snResolve() {
    if (!snGame || snGame.phase !== "choose") return;
    for (const p of snGame.players)
        if (!p.choice) snGame.chooseCpu(p.i);
    snSelected = null;
    globalThis.GameAudio?.se("card");
    if (snGame.last.winner !== null) globalThis.GameAudio?.se("win");
    snUpdate()
}

function snRender() {
    globalThis.PlaySupport?.schedule("snack", () => snGame, () => !!(!snWatch && !snPaused && !snCutActive && snGame.phase === "choose" && !snGame.players[0].choice), () => snSelected == null ? [] : [snSelected]);
    const g = snGame;
    if (!g) return;
    setGamePortraitPlayers(g.players, g.round);
    renderTableSkillStates(sn$("snSkillStatus"), g.players, "snack", g.round, g.options.skills);
    const result = g.phase === "result",
        p = g.players[0],
        can = !snPaused && !result && !snWatch && !snCutActive && !p.choice,
        legal = g.candidates(p),
        sk = g.skill(p),
        r = p.restriction;
    sn$("snRound").textContent = "第" + g.round + "/7局 · " + g.players.length + "人 · " + (snWatch ? "CPU観戦" : "自分で遊ぶ") + " · " + (g.options.skills ? "神獣バトル" : "クラシック");
    sn$("snPause").textContent = snPaused ? "再開" : "一時停止";
    sn$("snSeats").style.gridTemplateColumns = "repeat(" + g.players.length + ",minmax(0,1fr))";
    sn$("snSeats").innerHTML = g.players.map(q => '<div class="df-seat"><div class="personrow"><img src="' + snIcon(q.name) + '" alt="">' + q.name + '</div><div class="df-seat-count">' + q.points + '点</div><div class="seattitle">残り ' + q.hand.length + '枚' + (q.bondId ? ' · 絆' : '') + '</div></div>').join("");
    sn$("snTarget").innerHTML = snCard(g.target);
    sn$("snPot").textContent = g.pot + "点";
    sn$("snCarry").textContent = g.carryIn > 0 ? "基本 " + g.basePot + "点 ＋ 持ち越し " + g.carryIn + "点" : "";
    sn$("snPot").classList.toggle("sn-pot-high", g.pot >= 5);
    for (const id of ["snShown", "snWinner", "snRanking"]) sn$(id).classList.toggle("hidden", !result);
    if (result) {
        const l = g.last;
        sn$("snShown").style.gridTemplateColumns = "repeat(" + g.players.length + ",minmax(0,1fr))";
        sn$("snShown").innerHTML = l.choices.map(x => '<div class="sn-reveal' + (x.collision && !x.rescued ? " collide" : "") + (x.i === l.winner ? " winner" : "") + '">' + turnPortrait(g.players[x.i].name, "") + snCard(x.card) + '<small>' + (x.i === l.winner ? "獲得！ " : x.collision && !x.rescued ? "取り合い" : !x.eligible ? "上がり条件未達" : x.rescued ? "救済！ " : "") + (x.eligible ? "距離 " + x.distance + (x.distance !== Math.abs(x.card.n - l.target.n) ? "（元" + Math.abs(x.card.n - l.target.n) + "）" : "") : "") + '</small></div>').join("");
        const leaders = g.players.filter(q => q.points === Math.max(...g.players.map(x => x.points))).map(q => q.name);
        sn$("snWinner").innerHTML = g.finished ? victoryPortraits(leaders, "総合優勝！") + '<div class="round-result-label">最終局：' + (l.winner === null ? "上がりなし" : g.players[l.winner].name + " 獲得 " + l.award + "点") + '</div>' : l.winner === null ? '<div class="victory-portraits"><strong>勝利候補なし · 次局へ持ち越し</strong></div>' : victoryPortraits([g.players[l.winner].name], "おやつ +" + l.award + "点");
        sn$("snRanking").innerHTML = compactRoundRanking(g.players)
    }
    sn$("snHandZone").classList.toggle("hidden", result || snWatch);
    sn$("snMe").innerHTML = turnPortrait(p.name, "の手番", "snack", g.round, g.options.skills);
    sn$("snHand").innerHTML = p.hand.map(c => snCard(c, can, legal.includes(c))).join("");
    sn$("snHand").querySelectorAll("button").forEach(b => b.onclick = () => {
        snSelected = b.dataset.id;
        snRender()
    });
    let buttons = result ? '<button id="snNext" class="primary" ' + (snCutActive ? 'disabled' : '') + '>' + (g.finished ? "同じメンバーで再戦" : "次の局へ") + '</button>' : snWatch ? '<span>CPUたちが札を選択中…</span>' : '<button class="primary" id="snConfirm" ' + (can && legal.some(c => c.id === snSelected) ? "" : "disabled") + '>この札で勝負！</button>';
    if (can && sk?.when === "active" && p.uses) buttons += '<button id="snActivate" class="ghost skill-action" ' + (g.canActivate(0, snSelected) ? "" : "disabled") + '>✦ ' + sk.name + (sk.effect === "recycle" && g.recycleCard() ? "（回収 " + snLabel(g.recycleCard()) + "）" : "") + '</button>';
    sn$("snControls").innerHTML = buttons;
    const c = p.hand.find(x => x.id === snSelected);
    sn$("snPrompt").textContent = snPaused ? "一時停止中" : snCutActive ? "演出中…" : result ? (g.finished ? "全7局終了" : "全員のカードを公開しました。") : snWatch ? "同時にカードを選択中。" : (r ? "指定：" + (r.kind === "rank" ? SN_RANK[r.value] || r.value : r.kind === "range" ? r.value === 0 ? "A〜6" : "8〜K" : r.kind === "banSuit" ? r.value + "以外" : r.value) + "（持っていれば優先）　" : "") + (c ? "選択：" + snLabel(c) + " · 判定距離 " + g.previewDistance(p, c) + (g.eligible(p, c) ? "" : " · 勝利条件未達") : "目標に近く、他の神獣と数字がかぶりにくい札を選ぼう。");
    if (p.armed && !result) sn$("snPrompt").textContent += "　能力予約済み";
    const intel = snWatch ? null : p.intel;
    sn$("snIntel").textContent = intel ? intel.name + "：" + intel.cards.join("　") : "";
    sn$("snIntel").classList.toggle("hidden", !intel || result);
    if (sn$("snNext")) sn$("snNext").onclick = () => {
        if (snCutActive) return;
        if (g.finished) snStart(g.players.map(q => q.name));
        else {
            g.next();
            snSelected = null;
            snUpdate()
        }
    };
    if (sn$("snConfirm")) sn$("snConfirm").onclick = () => {
        if (can && g.choose(0, snSelected)) snResolve()
    };
    if (sn$("snActivate")) sn$("snActivate").onclick = () => snActivate(g);
    sn$("snScores").innerHTML = gameRanking(g.players, q => "残り " + q.hand.length + "枚");
    sn$("snSkillList").innerHTML = gameSkillList(g.players, SN_SKILLS, g.options.skills) + gameBondSummary(g.players, "snack");
    renderBondTable(sn$("snBondStatus"), g.players, "snack", g.options.skills && g.options.bonds);
    sn$("snLog").innerHTML = g.history.slice().reverse().map(l => '<li>第' + l.round + '局（配当 ' + l.pot + '点）：' + (l.winner === null ? "勝利候補なし" : g.players[l.winner].name + " +" + l.award + "点") + (l.events || []).map(e => '<small>' + e.name + ' · ' + e.skill + '：' + e.message + '</small>').join("") + '</li>').join("")
}

function snActivate(g) {
    const p = g.players[0];
    if (g.skill(p).effect === "intel") {
        const d = sn$("snPeek"),
            list = sn$("snPeekTargets");
        list.innerHTML = g.targets(p).map(q => '<button class="ghost" data-seat="' + q.i + '">' + q.name + '</button>').join("");
        list.querySelectorAll("button").forEach(b => b.onclick = () => {
            if (g === snGame && g.activate(0, null, +b.dataset.seat)) {
                d.close();
                snUpdate()
            }
        });
        sn$("snPeekCancel").onclick = () => d.close();
        d.showModal();
        return
    }
    if (g.activate(0, snSelected)) {
        if (!p.armed) snSelected = null;
        snUpdate()
    }
}

function snNextCut() {
    gameClearTimeout(snCutTimer);
    closeGameCutin(sn$("snCutin"));
    if (!snGame || !snCutQueue.length) {
        snCutActive = false;
        snRender();
        snSchedule();
        return
    }
    const e = snCutQueue.shift();
    snCutActive = true;
    setGamePortraitPlayers(snGame.players, snGame.round);
    globalThis.GameAudio?.se("skill");
    gameCutin(sn$("snCutin"), {
        portrait: sn$("snCutImg"),
        character: sn$("snCutCharacter"),
        title: sn$("snCutName"),
        messages: sn$("snCutMessage"),
        label: sn$("snCutLabel"),
        count: sn$("snCutCount"),
        next: sn$("snCutNext")
    }, e.name, e.skill, e.message, e.skill.endsWith("に交代") ? "担当交代" : BOND_PAIRS.some(b => b.title === e.skill && b.names.includes(e.name)) ? "連携スキル発動" : "固有スキル発動", snCutTotal - snCutQueue.length, snCutTotal);
    snRender();
    snCutTimer = gameTimeout(snNextCut, 2100)
}

function snUpdate() {
    const g = snGame;
    if (!g) return;
    const events = g.events.splice(0);
    if (sn$("snCutins").checked) snCutQueue.push(...events.filter(e => e.cutin));
    if (snCutQueue.length && !snCutActive) {
        gameClearTimeout(snTimer);
        snCutTotal = snCutQueue.length;
        snNextCut()
    } else {
        snRender();
        snSchedule()
    }
}

function snSchedule() {
    if (globalThis.TutorialMode?.active) return;
    gameClearTimeout(snTimer);
    if (!snGame || !snWatch || snPaused || snCutActive || snGame.finished) return;
    const g = snGame;
    snTimer = gameTimeout(() => {
        if (snGame !== g || snPaused || snCutActive) return;
        if (g.phase === "result") {
            g.next();
            snUpdate()
        } else snResolve()
    }, g.phase === "result" ? 1800 : 850)
}
sn$("snStart").onclick = () => snStart();
sn$("snMode").onchange = snRoster;
sn$("snSize").onchange = snRoster;
sn$("snPartner").onchange = snRoster;
sn$("snBonds").onchange = snRoster;
sn$("snSkills").onchange = snRoster;
sn$("snPause").onclick = () => {
    snPaused = !snPaused;
    snRender();
    snSchedule()
};
sn$("snQuit").onclick = () => {
    if (!confirm("対戦を終了しますか？")) return;
    snCancel();
    snGame = null;
    sn$("snGame").classList.add("hidden");
    sn$("snSetup").classList.remove("hidden");
    snRoster()
};
sn$("snCutNext").onclick = snNextCut;
sn$("snSkipAll").onclick = () => {
    snCutQueue = [];
    snNextCut()
};
sn$("snCutin").addEventListener("cancel", e => {
    e.preventDefault();
    snCutQueue = [];
    snNextCut()
});
snRoster();
for (const [id, mode] of [
        ["snHumanMode", "human"],
        ["snWatchMode", "watch"]
    ]) {
    const b = sn$(id);
    if (b) b.onclick = () => {
        sn$("snMode").value = mode;
        snRoster()
    }
}
if (sn$("snSearch")) sn$("snSearch").oninput = snRoster;
if (sn$("snRandomPlayer")) sn$("snRandomPlayer").onchange = snRoster;
if (sn$("snRandom")) sn$("snRandom").onclick = () => {
    if (snWatch) snSeatsChosen = [];
    else snChosen = rosterPool()[Math.floor(Math.random() * rosterPool().length)];
    sn$("snSearch").value = "";
    snRoster()
};
// キャラ解放ページから戻った時と別タブで進行を更新した時に選択画面を再描画。
if (globalThis.DeerProgress && globalThis.addEventListener) {
    const refreshRoster = () => {
        if (!sn$("snSetup").classList.contains("hidden")) snRoster()
    };
    globalThis.addEventListener("pageshow", refreshRoster);
    globalThis.addEventListener("storage", refreshRoster)
}