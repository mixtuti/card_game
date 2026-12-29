"use strict";
// サーバーなしの2端末対戦。ホストだけがゲームエンジンを保持し、ゲストには自分の手札と公開情報のみ送る。
const lan$ = id => document.getElementById(id);
const LAN_PROTOCOL = 7; // 回復型能力の回数表示とルールを同期
// 自分の手札と取得済みの情報スキルの結果だけを公開する。
const lanSnapshot = (g, seat, seq) => {
    const p = g.players[seat],
        ownTurn = g.phase === "play" && g.turn === seat,
        sk = S7_SKILLS[p.name],
        active = ownTurn && g.options.skills && sk.when === "active";
    const cardSkill = active && ["bridge", "swap", "trick"].includes(sk.effect) ? p.hand.filter(c => g.canActivate(c)).map(c => c.id) : [];
    const targets = active && sk.effect === "peek" && g.canActivate() ? g.peekTargets(p).map(q => ({
        i: q.i,
        name: q.name,
        count: q.hand.length
    })) : [];
    return {
        type: "state",
        protocol: LAN_PROTOCOL,
        matchId: g.progressId || null,
        seq,
        seat,
        turn: g.turn,
        phase: g.phase,
        round: g.round,
        rounds: g.options.rounds,
        finished: g.finished,
        skills: g.options.skills,
        bonds: !!g.options.bonds,
        joker: !!g.options.joker,
        tunnel: !!g.options.tunnel,
        direction: g.direction,
        bonus: g.bonus,
        players: g.players.map(q => ({
            name: q.name,
            i: q.i,
            count: q.hand.length,
            points: q.points,
            passes: Math.max(0, g.options.passes - q.passes),
            rank: g.rank(q),
            out: g.eliminated.includes(q.i),
            dark: darkPlayer(q),
            turnSerial: q.turnSerial,
            darkUntilTurn: q.darkUntilTurn,
            skillRecoverAt: q.skillRecoverAt || null,
            suits: [...q.suits],
            secondaryUsed: q.secondaryUsed,
            uses: Number.isFinite(q.uses) ? q.uses : "∞",
            bonds: q.bonds
        })),
        hand: p.hand.map(c => ({
            id: c.id,
            s: c.s,
            n: c.n,
            joker: !!c.joker
        })),
        board: [...g.board.keys()],
        jokerSlots: [...g.board].filter(([, c]) => c.joker).map(([id]) => id),
        locks: [...g.locks.keys()],
        last: g.lastPlaced,
        legal: ownTurn ? g.moves(p).map(c => c.id) : [],
        jokerTargets: ownTurn && p.hand.some(c => c.joker) ? g.jokerTargets(p).map(c => ({
            id: c.id,
            label: s7Label(c)
        })) : [],
        skill: {
            name: sk.name,
            desc: sk.desc,
            effect: sk.effect,
            cards: cardSkill,
            withoutCard: active && sk.effect !== "peek" && g.canActivate(),
            targets,
            active,
            uses: Number.isFinite(p.uses) ? p.uses : "∞"
        },
        secondary: ownTurn && g.options.skills ? g.secondaryChoices().map(x => ({
            ...x,
            enabled: g.canSecondary(x.id)
        })) : [],
        intel: p.intel ? {
            name: p.intel.name,
            cards: [...p.intel.cards]
        } : null,
        events: g.events.filter(e => e.skill || e.kind).map(e => ({
            actor: e.actor,
            skill: e.skill,
            kind: e.kind,
            message: e.message
        })),
        log: g.log.slice(-40).map(e => e.message)
    };
};

function lanApply(g, seat, msg, seq) {
    if (!msg || msg.type !== "action" || msg.seq !== seq || g.phase !== "play" || g.turn !== seat) return false;
    const p = g.players[seat];
    if (msg.action === "secondary") return g.activateSecondary(msg.id);
    if (msg.action === "pass") return g.pass();
    if (msg.action === "play") {
        const c = p.hand.find(c => c.id === msg.id);
        if (!c) return false;
        if (c.joker && (!msg.target || !g.jokerTargets(p).some(t => t.id === msg.target))) return false;
        return g.play(c, false, c.joker ? msg.target : null)
    }
    if (msg.action === "skill") {
        if (!g.options.skills) return false;
        const sk = S7_SKILLS[p.name];
        if (sk.effect === "peek") return Number.isInteger(msg.target) && g.peekTargets(p).some(q => q.i === msg.target) && g.activate(null, msg.target);
        if (["bridge", "swap", "trick"].includes(sk.effect)) {
            const c = p.hand.find(c => c.id === msg.id);
            return !!c && g.activate(c)
        }
        if (["open", "undo"].includes(sk.effect)) return g.activate();
    }
    return false;
}
let peer = null,
    channel = null,
    role = null,
    remoteName = null,
    remotePool = NAMES.slice(),
    ownName = null,
    game = null,
    stateView = null,
    seq = 0,
    selected = null,
    choiceType = null,
    timer = null,
    awaiting = false,
    connected = false;
const status = t => lan$("lanStatus").textContent = t;
const show = (id, on) => lan$(id).classList.toggle("hidden", !on);

function signalEncode(d) {
    return btoa(unescape(encodeURIComponent(JSON.stringify({
        type: d.type,
        sdp: d.sdp
    }))))
}

function signalDecode(s, type) {
    const d = JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
    if (d.type !== type || typeof d.sdp !== "string" || d.sdp.length > 100000) throw Error("コードが正しくありません");
    return d
}

function waitIce(p) {
    return new Promise((resolve, reject) => {
        if (p.iceGatheringState === "complete") {
            resolve();
            return
        }
        const timeout = setTimeout(() => {
            p.removeEventListener("icegatheringstatechange", change);
            reject(Error("接続情報の準備がタイムアウトしました。もう一度お試しください。"))
        }, 18000);

        function change() {
            if (p.iceGatheringState === "complete") {
                clearTimeout(timeout);
                p.removeEventListener("icegatheringstatechange", change);
                resolve()
            }
        }
        p.addEventListener("icegatheringstatechange", change)
    })
}

function send(m) {
    if (channel?.readyState === "open") {
        channel.send(JSON.stringify(m));
        return true
    }
    return false
}

function fail(t) {
    gameClearTimeout(timer);
    connected = false;
    awaiting = false;
    gameSetPaused("peer", false);
    status(t);
    lan$("lanGameStatus").textContent = t;
    lan$("lanPlay").disabled = lan$("lanPass").disabled = lan$("lanSkill").disabled = lan$("lanNext").disabled = true;
    show("lanChoices", false);
    show("lanStart", false)
}

function attach(c) {
    channel = c;
    c.onopen = () => {
        connected = true;
        status("接続成功！");
        if (role === "guest") send({
            type: "hello",
            name: ownName,
            available: rosterPool(),
            protocol: LAN_PROTOCOL
        });
        else status("接続成功！参加者を確認中…")
    };
    c.onclose = () => fail("接続が終了しました。再接続してください。");
    c.onerror = () => fail("通信エラー。接続をやり直してください。");
    c.onmessage = e => {
        let m;
        try {
            m = JSON.parse(e.data)
        } catch {
            return
        }
        if (m.type === "pause" && typeof m.paused === "boolean") {
            gameSetPaused("peer", m.paused);
            return
        }
        if (role === "host") {
            if (m.type === "hello" && !game && m.protocol !== LAN_PROTOCOL) {
                send({
                    type: "notice",
                    message: "バージョンが異なります。双方を最新版に更新してください。"
                });
                status("相手のバージョンが異なります。");
                return
            }
            if (m.type === "hello" && !game && NAMES.includes(m.name)) {
                remotePool = globalThis.DeerProgress ? [...new Set((Array.isArray(m.available) ? m.available : []).filter(n => NAMES.includes(n)))] : NAMES.slice();
                if (globalThis.DeerProgress && (!DeerProgress.INITIAL.every(n => remotePool.includes(n)) || !remotePool.includes(m.name))) {
                    send({
                        type: "notice",
                        message: "解放データが確認できません。"
                    });
                    return
                }
                remoteName = m.name;
                if (remoteName === ownName) {
                    const pool = remotePool.filter(n => n !== ownName);
                    remoteName = pool[Math.floor(Math.random() * pool.length)];
                    send({
                        type: "notice",
                        message: "同じ神獣が選ばれたため、参加者は " + remoteName + " になります。"
                    })
                }
                status("接続成功！ " + remoteName + " が参加しました。");
                show("lanStart", true);
                lanBondSetup()
            } else if (m.type === "action" && game) {
                if (!gamePaused() && lanApply(game, 1, m, seq)) publish();
                else send(lanSnapshot(game, 1, seq))
            }
        } else if (m.type === "state" && m.seat === 1) {
            if (m.protocol !== LAN_PROTOCOL) {
                fail("バージョンが異なります。双方を最新版に更新してください。");
                return
            }
            if (stateView && m.seq !== stateView.seq) globalThis.GameAudio?.se(m.phase === "result" ? "win" : "card");
            stateView = m;
            awaiting = false;
            selected = null;
            choiceType = null;
            renderGame()
        } else if (m.type === "notice") {
            status(m.message)
        }
    }
}

function prepare(which) {
    if (!window.RTCPeerConnection) {
        status("このブラウザはWebRTCに対応していません。");
        return false
    }
    role = which;
    show("lanOptions", which === "host");
    ownName = lan$("lanCharacter").value === "__random__" ? rosterPool()[Math.floor(Math.random() * rosterPool().length)] : rosterOne(lan$("lanCharacter").value);
    lanBondSetup();
    peer = new RTCPeerConnection({
        iceServers: []
    });
    peer.onconnectionstatechange = () => {
        if (["failed", "closed"].includes(peer.connectionState)) fail("接続できませんでした。Wi-Fi設定とコードを確認してください。");
        else if (peer.connectionState === "disconnected") fail("接続が切れました。")
    };
    lan$("lanHost").disabled = lan$("lanGuest").disabled = lan$("lanCharacter").disabled = true;
    show("lanReset", true);
    show("lanExchange", true);
    lan$("lanAccept").disabled = true;
    lan$("lanCopy").disabled = true;
    return true;
}
lan$("lanHost").onclick = async () => {
    try {
        if (!prepare("host")) return;
        attach(peer.createDataChannel("sevens"));
        status("招待コードを作成中…");
        await peer.setLocalDescription(await peer.createOffer());
        await waitIce(peer);
        lan$("lanOutput").value = signalEncode(peer.localDescription);
        lan$("lanOutputLabel").textContent = "1. 招待コードを相手に送る";
        lan$("lanInputLabel").textContent = "2. 相手から届いた応答コード";
        lan$("lanAccept").textContent = "応答コードを受け取る";
        lan$("lanAccept").disabled = false;
        lan$("lanCopy").disabled = false;
        status("招待コードを送って、応答を待ってください。")
    } catch (e) {
        fail(e.message)
    }
};
lan$("lanGuest").onclick = () => {
    try {
        if (!prepare("guest")) return;
        peer.ondatachannel = e => attach(e.channel);
        lan$("lanInputLabel").textContent = "1. 部屋を作った人の招待コード";
        lan$("lanOutputLabel").textContent = "2. 応答コードを相手に送る";
        lan$("lanAccept").textContent = "応答コードを作る";
        lan$("lanAccept").disabled = false;
        status("招待コードを貼り付けてください。")
    } catch (e) {
        fail(e.message)
    }
};
lan$("lanAccept").onclick = async () => {
    try {
        lan$("lanAccept").disabled = true;
        const d = signalDecode(lan$("lanInput").value, role === "host" ? "answer" : "offer");
        await peer.setRemoteDescription(d);
        if (role === "guest") {
            status("応答コードを作成中…");
            await peer.setLocalDescription(await peer.createAnswer());
            await waitIce(peer);
            lan$("lanOutput").value = signalEncode(peer.localDescription);
            lan$("lanCopy").disabled = false;
            status("応答コードを部屋を作った人に送ってください。")
        } else status("接続中…")
    } catch (e) {
        status("コードまたは接続のエラー： " + e.message);
        lan$("lanAccept").disabled = false
    }
};
lan$("lanCopy").onclick = async () => {
    const el = lan$("lanOutput");
    el.select();
    try {
        await navigator.clipboard.writeText(el.value);
        status("コードをコピーしました。")
    } catch {
        status("コードを選択しました。長押ししてコピーしてください。")
    }
};
lan$("lanReset").onclick = () => location.reload();
lan$("lanLeave").onclick = () => {
    if (confirm("通信対戦を終了しますか？")) location.reload()
};
lan$("lanCharacter").replaceChildren(...rosterPool().map(n => {
    const o = document.createElement("option");
    o.value = o.textContent = n;
    return o
}));
{
    const o = document.createElement("option");
    o.value = "__random__";
    o.textContent = "ランダム（接続時）";
    lan$("lanCharacter").append?.(o)
}

function lanBondSetup() {
    const names = ownName ? [ownName, ...(remoteName ? [remoteName] : [])] : [lan$("lanCharacter").value].filter(n => NAMES.includes(n));
    renderBondSetup(lan$("lanBondSetup"), names, 5, lan$("lanSkills").checked && lan$("lanBonds").checked, lan$("lanPartner").checked)
}
for (const id of ["lanSkills", "lanBonds", "lanPartner", "lanCharacter"]) lan$(id).onchange = lanBondSetup;
lanBondSetup();
lan$("lanStart").onclick = () => {
    if (role !== "host" || !connected || !remoteName) return;
    const common = rosterPool().filter(n => remotePool.includes(n));
    let pool = common.filter(n => n !== ownName && n !== remoteName);
    for (let i = pool.length - 1; i > 0; i--) {
        let j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]]
    }
    const names = [ownName, remoteName],
        skills = lan$("lanSkills").checked,
        bonds = skills && lan$("lanBonds").checked;
    if (bonds && lan$("lanPartner").checked) includeBondPartner(names, 5, Math.random, common);
    names.push(...pool.filter(n => !names.includes(n)).slice(0, 5 - names.length));
    game = new SevenGame(names, {
        rounds: +lan$("lanRounds").value,
        passes: 3,
        skills,
        bonds,
        joker: lan$("lanJoker").checked,
        tunnel: !!lan$("lanTunnel")?.checked
    });
    game.progressId = globalThis.DeerProgress?.uid();
    globalThis.DeerProgress?.showResult(null);
    publish()
};

function publish() {
    if (seq > 0) globalThis.GameAudio?.se(game.phase === "result" ? "win" : "card");
    gameClearTimeout(timer);
    seq++;
    selected = null;
    choiceType = null;
    stateView = lanSnapshot(game, 0, seq);
    renderGame();
    send(lanSnapshot(game, 1, seq));
    game.events.length = 0;
    if (game.phase === "play" && game.turn >= 2 && connected) timer = gameTimeout(() => {
        if (!connected || game.phase !== "play" || game.turn < 2) return;
        if (!game.tryCpuSkill()) {
            const c = game.chooseCpuMove();
            if (c) game.play(c);
            else game.pass()
        }
        publish()
    }, 650)
}

function renderGame() {
    const v = stateView;
    if (!v) return;
    show("lanSetup", false);
    show("lanGame", true);
    setGamePortraitPlayers(v.players, v.round);
    renderTableSkillStates(lan$("lanSkillStatus"), v.players, "seven", v.round, v.skills);
    const me = v.players[v.seat];
    if (v.finished && v.phase === "result" && v.matchId && globalThis.DeerProgress) {
        const r = DeerProgress.claim(v.matchId, 1 + v.players.filter(p => p.points > me.points).length, v.players.length);
        if (r) DeerProgress.showResult(r)
    }
    const myTurn = v.phase === "play" && v.turn === v.seat && connected && !awaiting && !gamePaused();
    lan$("lanGameStatus").textContent = connected ? "第" + v.round + "/" + v.rounds + "局 · " + (v.skills ? "神獣バトル" : "クラシック") + " · " + me.name + " で対戦中" : "接続が切れました";
    lan$("lanSeats").innerHTML = v.players.map(p => '<div class="df-seat' + (v.phase === "play" && p.i === v.turn ? ' active' : '') + '"><div class="personrow"><img src="' + gamePortraitPath(p.name, p) + '" alt="">' + p.name + '</div><div class="df-seat-count">' + p.count + '枚</div><div class="s7-status">' + (p.rank !== null ? p.rank + "位" : "パス " + p.passes) + '</div></div>').join("");
    lan$("lanTurn").innerHTML = v.phase === "result" ? "対戦結果" : turnPortrait(v.players[v.turn].name, v.bonus ? "追加手番" : "の番", "seven", v.round, v.skills);
    lan$("lanRule").textContent = (v.direction === -1 ? "↶ 逆回り" : "↻ 時計回り") + (v.tunnel ? " · A↔K ON" : " · A↔K OFF") + (v.locks.length ? " · 封鎖 " + v.locks.join(" ") : "");
    lan$("lanBoard").innerHTML = '<span></span>' + Array.from({
        length: 13
    }, (_, i) => '<span class="s7-axis' + (v.tunnel && (i === 0 || i === 12) ? " tunnel-edge" : "") + '">' + (S7_RANK[i + 1] || i + 1) + '</span>').join("") + S7_SUITS.map(s => '<span class="s7-suit' + ("♥♦".includes(s) ? " red" : "") + (v.locks.includes(s) ? " locked" : "") + '">' + s + '</span>' + Array.from({
        length: 13
    }, (_, i) => {
        const n = i + 1,
            id = s7Id(s, n),
            r = S7_RANK[n] || n;
        return v.jokerSlots.includes(id) ? gameJokerSlot(r + s, id === v.last) : v.board.includes(id) ? '<div class="s7-slot open' + ("♥♦".includes(s) ? " red" : "") + (n === 7 ? " seven" : "") + (id === v.last ? " last" : "") + '"><span class="s7-num">' + r + '</span><span class="s7-mark">' + s + '</span></div>' : '<div class="s7-slot empty">' + r + '</div>'
    }).join("")).join("");
    lan$("lanMe").textContent = me.name + " の手札 · パス残り " + me.passes + "回";
    lan$("lanHand").innerHTML = v.hand.map(c => '<button class="df-card s7-card' + ("♥♦".includes(c.s) ? " red" : "") + (c.joker ? " joker" : "") + (v.skill.cards.includes(c.id) ? " skill-legal" : "") + (v.legal.includes(c.id) ? " legal" : " unavailable") + (c.id === selected ? " selected" : "") + '" data-card="' + c.id + '" ' + (myTurn ? "" : "disabled") + '>' + (c.joker ? '<span class="corner">★</span><img src="assets/cards/joker.webp" alt="穷奇・ジョーカー" draggable="false"><span class="corner lower">★</span>' : ([11, 12, 13].includes(c.n) ? '<span class="corner">' + S7_RANK[c.n] + '<br>' + c.s + '</span><img src="' + cardArtPath({
        11: "j",
        12: "q",
        13: "k"
    } [c.n]) + '" alt=""><span class="corner lower">' + S7_RANK[c.n] + '<br>' + c.s + '</span>' : '<span class="middle"><b>' + (S7_RANK[c.n] || c.n) + '</b>' + c.s + '</span>')) + '</button>').join("");
    lan$("lanHand").querySelectorAll("button").forEach(b => b.onclick = () => {
        selected = selected === b.dataset.card ? null : b.dataset.card;
        choiceType = null;
        renderGame()
    });
    lan$("lanPrompt").textContent = v.phase === "result" ? "対戦終了" : myTurn ? "出せる札を選択するかパスしてください。" : awaiting ? "通信中…" : gamePaused() ? "情報閲覧中 · 一時停止" : "相手の手番です。";
    lan$("lanPlay").disabled = !myTurn || !v.legal.includes(selected);
    lan$("lanPass").disabled = !myTurn;
    const sk = v.skill;
    show("lanSkill", v.skills && sk.active);
    lan$("lanSkill").textContent = "✦ " + sk.name + "（" + sk.uses + "）";
    lan$("lanSkill").disabled = !myTurn || !(sk.withoutCard || sk.targets.length || sk.cards.includes(selected));
    const sub = lan$("lanSecondary");
    if (sub) {
        sub.replaceChildren(...(v.secondary || []).map(x => {
            const b = document.createElement("button");
            b.className = "ghost skill-action";
            b.textContent = x.label;
            b.disabled = !myTurn || !x.enabled;
            b.onclick = () => action("secondary", x.id);
            return b
        }));
        sub.hidden = !(v.secondary || []).length
    }
    lan$("lanSkillDesc").textContent = v.skills ? sk.desc : "";
    show("lanIntel", !!v.intel);
    lan$("lanIntel").textContent = v.intel ? "自分だけの情報 · " + v.intel.name + "：" + v.intel.cards.join("　") : "";
    lan$("lanEvent").textContent = v.events.map(e => e.message).join(" ／ ");
    show("lanEvent", v.events.length > 0);
    lan$("lanScores").innerHTML = gameRanking(v.players, p => p.rank !== null ? p.rank + "位" : "残り " + p.count + "枚");
    renderBondTable(lan$("lanBondStatus"), v.players, "seven", v.skills && v.bonds);
    lan$("lanSkillsList").innerHTML = v.skills ? v.players.map(p => '<div class="skill-row"><div class="avatar"><img src="' + gamePortraitPath(p.name, p) + '" alt=""></div><div><b>' + p.name + ' · ' + S7_SKILLS[p.name].name + '（' + skillRemainingLabel(S7_SKILLS[p.name], p) + '）</b><span class="skill-desc">' + S7_SKILLS[p.name].desc + '</span></div></div>').join("") + gameBondSummary(v.players, "seven") : "クラシック";
    const options = choiceType === "joker" ? v.jokerTargets : choiceType === "peek" ? sk.targets.map(q => ({
        id: q.i,
        label: q.name + "（" + q.count + "枚）"
    })) : [];
    show("lanChoices", myTurn && options.length > 0);
    lan$("lanChoices").replaceChildren(...options.map(o => {
        const b = document.createElement("button");
        b.className = "ghost";
        b.textContent = o.label;
        b.onclick = () => action(choiceType === "joker" ? "play" : "skill", selected, o.id);
        return b
    }));
    show("lanNext", role === "host" && v.phase === "result" && !v.finished);
    lan$("lanNext").disabled = gamePaused() || !connected;
    lan$("lanLog").replaceChildren(...v.log.slice().reverse().map(t => {
        const li = document.createElement("li");
        li.textContent = t;
        return li
    }));
    show("lanResult", v.phase === "result");
    if (v.phase === "result") lan$("lanResult").innerHTML = victoryPortraits(v.players.filter(p => v.finished ? p.points === Math.max(...v.players.map(q => q.points)) : p.rank === 1).map(p => p.name), v.finished ? "総合優勝！" : "第" + v.round + "局 勝利！") + (v.finished ? '<div class="round-result-label">最終局1位：' + v.players.find(p => p.rank === 1).name + '</div>' : "") + compactRoundRanking(v.players) + v.players.slice().sort((a, b) => a.rank - b.rank).map(p => '<div class="df-result-row"><b>' + p.rank + '位</b> ' + p.name + (p.out ? "（脱落）" : "") + '</div>').join("");
}

function action(action, id, target) {
    if (!stateView || awaiting || !connected || gamePaused()) return;
    const msg = {
        type: "action",
        action,
        id,
        target,
        seq: stateView.seq
    };
    if (role === "host") {
        if (lanApply(game, 0, msg, seq)) publish()
    } else {
        awaiting = send(msg);
        choiceType = null;
        renderGame()
    }
}
lan$("lanPlay").onclick = () => {
    if (stateView.hand.find(c => c.id === selected)?.joker) {
        choiceType = "joker";
        renderGame()
    } else action("play", selected)
};
lan$("lanSkill").onclick = () => {
    if (stateView.skill.effect === "peek") {
        choiceType = "peek";
        renderGame()
    } else action("skill", selected)
};
lan$("lanNext").onclick = () => {
    if (role === "host" && connected && !gamePaused() && game.nextRound()) publish()
};
lan$("lanPass").onclick = () => {
    if (stateView.bonus || stateView.players[stateView.seat].passes || confirm("残りパスがありません。脱落してもよろしいですか？")) action("pass")
};
gameOnPause((reason) => {
    if (reason !== "peer" && connected) send({
        type: "pause",
        paused: [...GAME_PAUSE_REASONS].some(x => x !== "peer")
    });
    if (stateView && connected) renderGame()
});