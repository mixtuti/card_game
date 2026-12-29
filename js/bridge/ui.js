"use strict";
const br$ = id => document.getElementById(id),
    brIcon = n => gamePortraitPath(n);
let brGame = null,
    brChosen = NAMES[0],
    brWatch = false,
    brSelected = new Set(),
    brTimer = null,
    brPaused = false,
    brCutTimer = null,
    brCutQueue = [],
    brCutActive = false,
    brSeatsChosen = [];

function brRoster() {
    setGamePortraitPlayers();
    takeSelectionPreview("brChars", "brPreview");
    brWatch = br$(" brMode".trim()).value === "watch";
    const randomLabel = br$("brRandomPlayer")?.closest?.("label");
    if (randomLabel) randomLabel.hidden = brWatch;
    const max = +br$(" brSize".trim()).value;
    brChosen = rosterOne(brChosen);
    brSeatsChosen = rosterSeats(brSeatsChosen).slice(0, max);
    br$("brPickLabel").textContent = "神獣を選ぶ";
    if (br$("brRosterNote")) br$("brRosterNote").textContent = brWatch ? "観戦する神獣 " + brSeatsChosen.length + "/" + max + "組（空席はランダム）" : "使用する神獣を1組選んでください。";
    br$("brHumanMode")?.classList.toggle("mode-active", !brWatch);
    br$("brWatchMode")?.classList.toggle("mode-active", brWatch);
    const query = br$("brSearch")?.value?.trim().toLowerCase() || "";
    br$("brChars").innerHTML = rosterCharacters().filter(c => c.name.toLowerCase().includes(query) || c.icon.toLowerCase().includes(query)).map(c => {
        const n = c.name;
        if (!rosterAllowed(n)) return rosterLockedButton(n);
        const i = brSeatsChosen.indexOf(n),
            selected = brWatch ? i >= 0 : n === brChosen;
        return '<button type="button" class="character-option' + (selected ? " selected" : "") + '" data-name="' + n + '" aria-pressed="' + selected + '" style="--accent:' + c.color + '">' + (brWatch && selected ? '<span class="seat-number">' + (i + 1) + '</span>' : '') + '<img src="' + brIcon(n) + '" alt=""><span>' + n + '</span></button>'
    }).join("");
    br$("brChars").querySelectorAll("button").forEach(b => b.onclick = () => {
        if (!rosterAllowed(b.dataset.name)) return;
        brChosen = b.dataset.name;
        if (brWatch) {
            if (brSeatsChosen.includes(brChosen)) brSeatsChosen = brSeatsChosen.filter(n => n !== brChosen);
            else if (brSeatsChosen.length < max) brSeatsChosen.push(brChosen)
        }
        brRoster()
    });
    const sk = BRIDGE_SKILLS[brChosen];
    br$("brPreview").innerHTML = "<div><strong>" + brChosen + " · " + sk.name + "</strong><small>" + sk.desc + "　" + skillLimitLabel(sk) + "</small></div>" + bondPreview(brChosen, "bridge");
    placeSelectionPreview("brChars", "brPreview", brChosen, 3);
    renderBondSetup(br$("brBondSetup"), brWatch ? brSeatsChosen : br$("brRandomPlayer").checked ? [] : [brChosen], max, br$("brSkills").checked && br$("brBonds").checked, br$("brPartner").checked)
}

function brCard(c, inter = false) {
    const r = c.j ? "★" : BR_LABEL[c.n] || c.n,
        cls = "df-card" + ("♥♦".includes(c.s) ? " red" : "") + (c.j ? " joker" : "") + (inter && brSelected.has(c.id) ? " selected" : ""),
        face = c.j ? "joker" : {
            11: "j",
            12: "q",
            13: "k"
        } [c.n];
    return '<' + (inter ? 'button data-id="' + c.id + '"' : 'div') + ' class="' + cls + '"><span class="corner">' + r + '<br>' + c.s + '</span>' + (face ? '<img src="' + cardArtPath(face) + '" alt="">' : '<span class="middle"><b>' + r + '</b>' + c.s + '</span>') + '</' + (inter ? 'button' : 'div') + '>'
}

function brStart(fixed = null) {
    gameClearTimeout(brTimer);
    brWatch = br$("brMode").value === "watch";
    const n = Array.isArray(fixed) ? fixed.length : +br$("brSize").value,
        seats = rosterSeats(Array.isArray(fixed) ? fixed.slice() : brWatch ? brSeatsChosen.slice(0, n) : [randomPlayerChoice("brRandomPlayer", brChosen)]);
    if (!Array.isArray(fixed) && br$("brPartner").checked && br$("brSkills").checked && br$("brBonds").checked) includeBondPartner(seats, n);
    const names = rosterMatchSeats(seats, n);
    brGame = new BridgeGame(names, Math.random, {
        skills: br$("brSkills").checked,
        bonds: br$("brBonds").checked
    });
    globalThis.DeerProgress?.begin(brGame, "bridge", !brWatch);
    brCutQueue = [];
    brCutActive = false;
    closeGameCutin(br$("brCutin"));
    gameClearTimeout(brCutTimer);
    brSelected.clear();
    brPaused = false;
    br$("brSetup").classList.add("hidden");
    br$("brGame").classList.remove("hidden");
    brUpdate()
}

function brHuman() {
    return brGame && !brWatch && !brPaused && !brCutActive && brGame.turn === 0 && brGame.phase !== "result"
}

function brRender() {
    globalThis.PlaySupport?.schedule("bridge", () => brGame, () => !!(brHuman()), () => [...brSelected]);
    const g = brGame;
    if (!g) return;
    setGamePortraitPlayers(g.players);
    renderTableSkillStates(br$("brSkillStatus"), g.players, "bridge", 0, g.options.skills);
    const p = g.player,
        can = brHuman(),
        play = can && g.phase === "play",
        sel = p.hand.filter(c => brSelected.has(c.id));
    br$("brPause").textContent = brPaused ? "再開" : "一時停止";
    br$("brStatus").textContent = g.players.length + "人 · " + (brWatch ? "CPU観戦" : "自分で遊ぶ") + " · 簡易ルール";
    br$("brSeats").style.gridTemplateColumns = "repeat(" + g.players.length + ",minmax(0,1fr))";
    br$("brSeats").innerHTML = g.players.map(q => '<div class="df-seat' + (g.turn === q.i && g.phase !== "result" ? " active" : "") + '"><div class="personrow"><img src="' + brIcon(q.name) + '" alt="">' + q.name + '</div><div class="df-seat-count">' + q.hand.length + '枚</div><div class="seattitle">' + q.melds.length + '組公開</div></div>').join("");
    br$("brStock").textContent = g.deck.length + "枚";
    br$("brDraw").disabled = !can || g.phase !== "draw";
    br$("brDiscard").innerHTML = g.discard.length ? brCard(g.discard.at(-1)) : '<span class="df-nocard">なし</span>';
    br$("brTurn").innerHTML = g.phase === "result" ? "対戦結果" : turnPortrait(p.name, g.phase === "draw" ? "山札を引く" : "公開・捨て札");
    br$("brMelds").innerHTML = g.players.flatMap(q => q.melds.map((m, i) => '<div class="br-meld"><div class="personrow"><img src="' + brIcon(q.name) + '" alt="">' + q.name + '<small>' + (m.kind === "set" ? "同数字" : m.kind === "run" ? "連番" : m.kind === "chaos" ? "特殊組" : "7") + '</small></div><div class="df-hand">' + m.cards.map(c => brCard(c)).join("") + '</div>' + (play && sel.length === 1 && g.canAttach(sel[0], q.i, i) ? '<button class="ghost br-attach" data-owner="' + q.i + '" data-meld="' + i + '">ここに付ける</button>' : '') + '</div>')).join("") || '<div class="df-nocard">まだ組は公開されていません</div>';
    br$("brMelds").querySelectorAll(".br-attach").forEach(b => b.onclick = () => {
        if (g.attach(sel[0].id, +b.dataset.owner, +b.dataset.meld)) brUpdate()
    });
    const hand = brWatch ? p.hand : g.players[0].hand;
    br$("brMe").textContent = (brWatch ? p.name : g.players[0].name) + " の手札";
    br$("brHand").innerHTML = hand.map(c => brCard(c, play)).join("") || '<span class="df-nocard">手札なし</span>';
    br$("brHand").querySelectorAll("button").forEach(b => b.onclick = () => {
        const id = b.dataset.id;
        brSelected.has(id) ? brSelected.delete(id) : brSelected.add(id);
        brRender()
    });
    br$("brResult").classList.toggle("hidden", g.phase !== "result");
    br$("brControls").innerHTML = g.phase === "result" ? '<button id="brReplay" class="primary">もう一度遊ぶ</button>' : !can ? '<span class="small">CPU進行中…</span>' : g.phase === "draw" ? '<button id="brDrawBtn" class="primary">山札を引く</button>' : '<button id="brMeldBtn" class="primary" ' + (g.meldFor(sel) ? "" : "disabled") + '>組を公開する</button><button id="brDropBtn" class="ghost" ' + (sel.length === 1 && g.canDrop(sel[0]) ? "" : "disabled") + '>1枚捨てる</button><button id="brClear" class="ghost">選択解除</button>';
    const r = g.restrictions.get(p.i),
        sk = g.skill();
    br$("brRule").innerHTML = "<strong>" + (g.direction < 0 ? "↶ 逆回り" : "↻ 時計回り") + "</strong>" + (r ? '<b class="rule-lock-pill">' + (r.kind === "seal" ? "任意スキル封印" : r.kind === "suit" ? r.value + " マーク縛り" : (BR_LABEL[r.value] || r.value) + (r.kind === "meldRank" ? " 公開数字縛り" : " 捨て札指定")) + '</b>' : "");
    br$("brSkillList").innerHTML = gameSkillList(g.players, BRIDGE_SKILLS, g.options.skills) + gameBondSummary(g.players, "bridge");
    renderBondTable(br$("brBondStatus"), g.players, "bridge", g.options.skills && g.options.bonds);
    const intel = (brWatch ? p : g.players[0]).intel;
    br$("brIntel").textContent = intel ? intel.name + "： " + intel.cards.join("　") : "";
    br$("brIntel").classList.toggle("hidden", !intel);
    if (can && sk?.when === "active" && p.uses) {
        br$("brControls").insertAdjacentHTML("beforeend", '<button id="brSkill" class="ghost skill-action" ' + (g.canSkill(sel) ? "" : "disabled") + '>✦ ' + sk.name + '</button>');
        br$("brSkill").onclick = () => brActivate(g, sel)
    }
    const bid = g.activeBondId();
    if (can && bid) {
        br$("brControls").insertAdjacentHTML("beforeend", '<button id="brBond" class="ghost skill-action" ' + (g.canBond(sel, null, bid) ? "" : "disabled") + '>✧ ' + getBond(p, bid).title + '</button>');
        br$("brBond").onclick = () => brBond(g, sel, bid)
    }
    br$("brPrompt").textContent = g.phase === "result" ? "対戦終了" : play ? "組にしたい札を選択（複数可）。付け札か1枚捨ててもOK。" : g.phase === "draw" ? "山札を引く" : p.name + " の手番";
    if (g.phase === "result") br$("brResult").innerHTML = g.winner === null ? "流局" : victoryPortraits([g.players[g.winner].name], "勝利！");
    const bind = (id, fn) => {
        const e = br$(id);
        if (e) e.onclick = fn
    };
    bind("brReplay", () => brStart(g.players.map(q => q.name)));
    bind("brDrawBtn", () => {
        g.draw();
        brUpdate()
    });
    bind("brMeldBtn", () => {
        if (g.meld([...brSelected])) brUpdate()
    });
    bind("brDropBtn", () => {
        if (g.drop(sel[0]?.id)) brUpdate()
    });
    bind("brClear", () => {
        brSelected.clear();
        brRender()
    });
    br$("brLog").innerHTML = g.log.slice(-50).reverse().map(t => "<li>" + t + "</li>").join("")
}

function brBond(g, sel, bid) {
    if (bid === "friends") {
        const d = br$("brChoice"),
            list = br$("brChoices");
        br$("brChoiceTitle").textContent = "連携：引くカードを選択";
        list.innerHTML = g.deck.slice(-2).reverse().map((c, i) => '<button class="ghost" data-choice="' + i + '">' + brLabel(c) + '</button>').join("");
        list.querySelectorAll("button").forEach(b => b.onclick = () => {
            if (brGame === g && g.activateBond([], +b.dataset.choice, bid)) {
                d.close();
                brUpdate()
            }
        });
        br$("brChoiceCancel").onclick = () => d.close();
        d.showModal();
        return
    }
    if (g.activateBond(sel, null, bid)) brUpdate()
}

function brActivate(g, sel) {
    const e = g.skill().effect;
    if (e === "drawChoose" || e === "intel" || e === "reclaimChoice" || e === "publicRank" || e === "peek" && g.player.name === "美美" || e === "swap" && g.player.name === "黄四") {
        const d = br$("brChoice"),
            list = br$("brChoices");
        br$("brChoiceTitle").textContent = e === "intel" ? "確認する相手" : e === "reclaimChoice" ? "回収する捨て札" : "引くカードを選択";
        list.innerHTML = e === "publicRank" ? g.publicRanks().map(n => '<button class="ghost" data-choice="' + n + '">' + n + '</button>').join("") : e === "peek" ? [0, 1].map(i => '<button class="ghost" data-choice="' + i + '">' + (i ? "入替" : "維持") + "：" + g.deck.slice(-2).reverse().map(brLabel).join(" / ") + '</button>').join("") : e === "swap" ? g.players.filter(q => q !== g.player && q.hand.some(c => !c.j)).map(q => '<button class="ghost" data-choice="' + q.i + '">' + q.name + '</button>').join("") : e === "intel" ? g.targets().map(q => '<button class="ghost" data-choice="' + q.i + '">' + q.name + '</button>').join("") : (e === "reclaimChoice" ? g.discard.slice(-3) : g.deck.slice(-g.skill().amount)).reverse().map((c, i) => '<button class="ghost" data-choice="' + i + '">' + (g.player.name === "翔太" && e === "drawChoose" && i === 1 ? "最初の札を底へ送り次を引く" : brLabel(c)) + '</button>').join("");
        list.querySelectorAll("button").forEach(b => b.onclick = () => {
            if (brGame === g && g.activate(sel, +b.dataset.choice)) {
                d.close();
                brUpdate()
            }
        });
        br$("brChoiceCancel").onclick = () => d.close();
        d.showModal();
        return
    }
    if (g.activate(sel)) brUpdate()
}

function brNextCut() {
    gameClearTimeout(brCutTimer);
    closeGameCutin(br$("brCutin"));
    if (!brGame || !brCutQueue.length) {
        brCutActive = false;
        brRender();
        brSchedule();
        return
    }
    const e = brCutQueue.shift();
    brCutActive = true;
    setGamePortraitPlayers(brGame.players);
    globalThis.GameAudio?.se("skill");
    gameCutin(br$("brCutin"), {
        portrait: br$("brCutImg"),
        character: br$("brCutCharacter"),
        title: br$("brCutName"),
        messages: br$("brCutMessage"),
        label: br$("brCutLabel"),
        count: br$("brCutCount"),
        next: br$("brCutNext")
    }, e.name, e.skill, e.message, "固有スキル発動", 1, 1 + brCutQueue.length);
    brRender();
    brCutTimer = gameTimeout(brNextCut, 2200)
}
br$("brCutNext").onclick = brNextCut;
br$("brSkipAll").onclick = () => {
    brCutQueue = [];
    brNextCut()
};
br$("brCutin").addEventListener("cancel", e => {
    e.preventDefault();
    brCutQueue = [];
    brNextCut()
});

function brSchedule() {
    if (globalThis.TutorialMode?.active) return;
    gameClearTimeout(brTimer);
    const g = brGame;
    if (!g || brPaused || brCutActive || g.phase === "result" || brHuman()) return;
    brTimer = gameTimeout(() => {
        if (g === brGame && !brPaused) {
            g.cpu();
            brUpdate()
        }
    }, 500)
}

function brUpdate() {
    globalThis.GameAudio?.se(brGame?.phase === "result" ? "win" : brGame?.log.at(-1)?.includes("山札") ? "draw" : "card");
    brSelected.clear();
    const events = brGame.events.splice(0);
    if (br$("brCutins").checked) brCutQueue.push(...events);
    if (brCutQueue.length) {
        gameClearTimeout(brTimer);
        brNextCut()
    } else {
        brRender();
        brSchedule()
    }
}
br$("brDraw").onclick = () => {
    if (brHuman() && brGame.draw()) brUpdate()
};
br$("brStart").onclick = () => brStart();
br$("brMode").onchange = brRoster;
br$("brSize").onchange = brRoster;
br$("brPartner").onchange = brRoster;
br$("brBonds").onchange = brRoster;
br$("brSkills").onchange = brRoster;
br$("brPause").onclick = () => {
    brPaused = !brPaused;
    brRender();
    brSchedule()
};
br$("brQuit").onclick = () => {
    if (!confirm("対戦を終了しますか？")) return;
    gameClearTimeout(brTimer);
    gameClearTimeout(brCutTimer);
    closeGameCutin(br$("brCutin"));
    brCutQueue = [];
    brCutActive = false;
    brGame = null;
    br$("brGame").classList.add("hidden");
    br$("brSetup").classList.remove("hidden");
    brRoster()
};
brRoster();
for (const [id, mode] of [
        ["brHumanMode", "human"],
        ["brWatchMode", "watch"]
    ]) {
    const b = br$(id);
    if (b) b.onclick = () => {
        br$("brMode").value = mode;
        brRoster()
    }
}
if (br$("brSearch")) br$("brSearch").oninput = brRoster;
if (br$("brRandomPlayer")) br$("brRandomPlayer").onchange = brRoster;
if (br$("brRandom")) br$("brRandom").onclick = () => {
    if (brWatch) brSeatsChosen = [];
    else brChosen = rosterPool()[Math.floor(Math.random() * rosterPool().length)];
    br$("brSearch").value = "";
    brRoster()
};
// キャラ解放ページから戻った時と別タブで進行を更新した時に選択画面を再描画。
if (globalThis.DeerProgress && globalThis.addEventListener) {
    const refreshRoster = () => {
        if (!br$("brSetup").classList.contains("hidden")) brRoster()
    };
    globalThis.addEventListener("pageshow", refreshRoster);
    globalThis.addEventListener("storage", refreshRoster)
}