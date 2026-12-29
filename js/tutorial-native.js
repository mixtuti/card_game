"use strict";
// 本番UIへの練習データ注入。札の描画・選択・ルール判定は既存のものを利用する。
(function() {
    if (!globalThis.TutorialMode?.active) return;
    const id = ({
        "poker.html": "poker",
        "daifugo.html": "df",
        "seven.html": "seven",
        "bridge.html": "bridge",
        "snack.html": "snack",
        "sweets.html": "sweets"
    })[location.pathname.split("/").pop()];
    if (!id) return;
    const q = x => document.getElementById(x),
        url = LT_URLS[id],
        skillMode = new URLSearchParams(location.search).get("lesson") === "skill",
        KEY = "deer-shop.tutorial.v2";
    const adapters = {
        poker: {
            setup: "titleScreen",
            screen: "gameScreen",
            exit: ["backBtn", "exitBtn", "homeBtn"],
            pause: ["pauseBtn"],
            controls: "#controls",
            bind: g => {
                state = g
            },
            render: () => render(),
            present: () => {
                render();
                if (!q("cutinDialog").open) playPendingCutins()
            },
            busy: () => q("cutinDialog").open,
            selection: () => [...state.selected].map(i => state.players[0].hand[i]).filter(Boolean),
            clear: () => state.selected.clear(),
            action: b => ({
                dealBtn: {
                    op: "bet",
                    amount: state.stake
                },
                revealBtn: {
                    op: "exchange"
                },
                peekBtn: {
                    op: "skill"
                },
                nextBtn: {
                    op: "next"
                },
                againBtn: {
                    op: "replay"
                }
            } [b.id])
        },
        df: {
            setup: "dfSetup",
            screen: "dfGame",
            exit: ["returnDf", "dfToTitle"],
            pause: ["pauseDf"],
            controls: "#dfControls",
            bind: g => {
                cancelTimers();
                dfGame = g;
                watch = local = paused = cutActive = false;
                selected.clear()
            },
            render: () => renderDF(),
            present: () => updateDF(),
            busy: () => cutActive,
            selection: () => currentSelection(),
            clear: () => selected.clear(),
            action: b => ({
                dfActivate: {
                    op: "skill"
                },
                dfPlay: {
                    op: "play"
                },
                dfPass: {
                    op: "pass"
                },
                dfNext: {
                    op: "next"
                },
                dfReplay: {
                    op: "replay"
                }
            } [b.id])
        },
        seven: {
            setup: "s7Setup",
            screen: "s7Game",
            exit: ["s7Exit", "s7Back"],
            pause: ["s7Pause"],
            controls: "#s7Controls",
            bind: g => {
                sCancel();
                sg = g;
                sWatch = sLocal = sPaused = sCutActive = false;
                sSelected = null
            },
            render: () => sRender(),
            present: () => sUpdate(),
            busy: () => sCutActive,
            selection: () => sg.players[0].hand.filter(c => c.id === sSelected),
            clear: () => {
                sSelected = null
            },
            action: b => ({
                s7Activate: {
                    op: "skill"
                },
                s7Play: {
                    op: "play"
                },
                s7Pass: {
                    op: "pass"
                },
                s7Next: {
                    op: "next"
                },
                s7Replay: {
                    op: "replay"
                }
            } [b.id])
        },
        bridge: {
            setup: "brSetup",
            screen: "brGame",
            exit: ["brQuit"],
            pause: ["brPause"],
            controls: "#brControls,#brMelds,#brDraw",
            bind: g => {
                brGame = g;
                brWatch = brPaused = brCutActive = false;
                brSelected.clear()
            },
            render: () => brRender(),
            present: () => brUpdate(),
            busy: () => brCutActive,
            selection: () => brGame.players[0].hand.filter(c => brSelected.has(c.id)),
            clear: () => brSelected.clear(),
            action: b => b.classList.contains("br-attach") ? {
                op: "attach",
                owner: +b.dataset.owner,
                index: +b.dataset.meld
            } : ({
                brDraw: {
                    op: "draw"
                },
                brDrawBtn: {
                    op: "draw"
                },
                brSkill: {
                    op: "skillOpen"
                },
                brMeldBtn: {
                    op: "meld"
                },
                brDropBtn: {
                    op: "drop"
                },
                brReplay: {
                    op: "replay"
                }
            } [b.id])
        },
        snack: {
            setup: "snSetup",
            screen: "snGame",
            exit: ["snQuit"],
            pause: ["snPause"],
            controls: "#snControls",
            bind: g => {
                snCancel();
                snGame = g;
                snWatch = snPaused = snCutActive = false;
                snSelected = null
            },
            render: () => snRender(),
            present: () => snUpdate(),
            busy: () => snCutActive,
            selection: () => snGame.players[0].hand.filter(c => c.id === snSelected),
            clear: () => {
                snSelected = null
            },
            action: b => ({
                snConfirm: {
                    op: "choose"
                },
                snActivate: {
                    op: "skill"
                },
                snNext: {
                    op: "next"
                }
            } [b.id])
        },
        sweets: {
            setup: "ctSetup",
            screen: "ctGame",
            exit: ["ctQuit"],
            pause: ["ctPause"],
            controls: "#ctControls,#ctResult",
            bind: g => {
                ctGame = g;
                ctMode = "human";
                ctViewer = null;
                ctCutOpen = false;
                ctFlashText = "";
                ctResetChoice()
            },
            render: () => ctRender(),
            present: () => ctAfter(),
            busy: () => ctCutOpen,
            selection: () => ctSelected.map(cid => ctGame.players[0].hand.find(c => c.id === cid)).filter(Boolean),
            clear: () => ctResetChoice(),
            action: b => ["play", "draw", "pass", "nextRound", "skill"].includes(b.dataset.act) ? {
                op: b.dataset.act === "nextRound" ? "next" : b.dataset.act === "skill" ? "skillOpen" : b.dataset.act,
                declared: ctDeclared,
                color: ctColorChoice,
                target: ctTarget
            } : null
        }
    };
    const a = adapters[id],
        screen = q(a.screen);
    let data = LIVE_TUTORIALS,
        session, stage = "input",
        generation = 0;
    const withSkillLessons = d => ({
        ...d,
        skillGames: d.skillGames || LIVE_TUTORIALS.skillGames
    });
    try {
        const raw = sessionStorage.getItem(KEY);
        if (raw) data = withSkillLessons(ltValidate(JSON.parse(raw)))
    } catch (e) {
        data = LIVE_TUTORIALS
    }
    const el = (tag, cls, txt) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (txt !== undefined) e.textContent = txt;
        return e
    };
    const guide = el("section", "panel native-tutorial-guide"),
        top = el("div", "native-tutorial-top"),
        counter = el("b"),
        title = el("span", "small", "固定配牌・練習中（報酬なし）"),
        message = el("p", "native-tutorial-message"),
        error = el("p", "native-tutorial-error"),
        actions = el("div", "native-tutorial-actions"),
        next = el("button", "primary"),
        restart = el("button", "ghost", "最初から"),
        normal = el("a", "ghost", "本番へ"),
        menu = el("a", "ghost", "練習一覧"),
        otherMode = el("a", "primary", skillMode ? "基本操作へ" : "能力練習へ"),
        custom = el("details", "native-tutorial-custom"),
        summary = el("summary", "", "練習データ（開発用）"),
        download = el("button", "ghost", "JSON出力"),
        load = el("input"),
        label = el("label", "small", "固定配牌JSONを読み込む "),
        resetData = el("button", "ghost", "標準データに戻す");
    guide.setAttribute("aria-label", "チュートリアルの進行ガイド");
    message.setAttribute("aria-live", "polite");
    error.setAttribute("role", "alert");
    normal.href = url;
    menu.href = "tutorial.html";
    otherMode.href = url + "?tutorial=1" + (skillMode ? "" : "&lesson=skill");
    otherMode.hidden = true;
    load.type = "file";
    load.accept = ".json,application/json";
    label.append(load);
    top.append(counter, title);
    actions.append(next, restart, normal, menu, otherMode);
    custom.append(summary, download, resetData, label);
    guide.append(top, message, error, actions, custom);
    screen.querySelector(({
        poker: "#controls",
        df: "#dfControls",
        seven: "#s7Controls",
        bridge: "#brControls",
        snack: "#snControls",
        sweets: "#ctHandZone"
    })[id]).before(guide);
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const lesson = () => skillMode ? (data.skillGames || LIVE_TUTORIALS.skillGames).find(g => g.id === id) : data.games.find(g => g.id === id);
    const nativeRender = () => {
        a.clear();
        a.render()
    };
    async function nativePresent(token) {
        a.clear();
        (a.present || a.render)();
        while (a.busy?.() && token === generation) await wait(100);
        return token === generation
    }

    function show(msg = "") {
        if (!session) return;
        const step = session.step;
        counter.textContent = (skillMode ? "能力練習 · " : "基本操作 · ") + Math.min(session.index + 1, session.lesson.steps.length) + " / " + session.lesson.steps.length;
        guide.dataset.stage = stage;
        error.textContent = msg;
        message.textContent = stage === "done" ? (["result", "finish"].includes(session.phase) ? "練習完了！ 対戦終了までのすべての操作を体験しました。" : "練習完了！ 指定されたすべての操作を体験しました。") : stage === "feedback" ? step.feedback : stage === "opponent" ? step.opponentFeedback : stage === "cpu" ? "対戦・能力の結果を確認しています…" : step.prompt;
        otherMode.hidden = stage !== "done";
        next.hidden = stage !== "feedback" && stage !== "opponent";
        next.textContent = stage === "feedback" && step.after?.length && id !== "snack" ? "相手の手番へ" : session.index === session.lesson.steps.length - 1 ? (id === "poker" && session.phase === "result" ? "最終結果へ" : "練習を終える") : "次へ";
        if (stage === "input" && step.action.op === "reveal") {
            next.hidden = false;
            next.textContent = "カード公開へ"
        }
    }

    function launch() {
        generation++;
        stage = "input";
        error.textContent = "";
        next.hidden = true;
        const l = lesson();
        // 能力のカットインは設定画面の保存状態にかかわらず必ず観察できるようにする。
        const cutId = ({
            df: "optCutin",
            seven: "s7Cutins",
            bridge: "brCutins",
            snack: "snCutins",
            sweets: "ctCutins"
        })[id];
        if (cutId && q(cutId)) q(cutId).checked = !!l.skills;
        session = new LiveTutorial(l);
        a.bind(session.g);
        title.textContent = skillMode ? session.human.name + " · " + (l.skillName || "固有能力") + (l.bonds ? " ＋ 連携能力" : "") + "（報酬なし）" : "固定配牌・練習中（報酬なし）";
        q(a.setup).classList.add("hidden");
        screen.classList.remove("hidden");
        // 通常の進行速度・一時停止は練習の固定スクリプトとは分離する。
        for (const v of a.pause) {
            const b = q(v);
            if (b) b.hidden = true
        }
        const speed = screen.querySelector(".df-game-tools select,#spectatorSpeed");
        if (speed) {
            speed.hidden = true;
            if (speed.parentElement?.tagName === "LABEL") speed.parentElement.hidden = true;
            else if (speed.previousElementSibling?.tagName === "LABEL") speed.previousElementSibling.hidden = true
        }
        nativeRender();
        show();
        if (l.bonds && id === "df") {
            const token = generation;
            stage = "cpu";
            show();
            nativePresent(token).then(ok => {
                if (ok) {
                    stage = "input";
                    show()
                }
            })
        }
    }
    async function scripted(list, token) {
        for (const op of list || []) {
            if (token !== generation) return false;
            await wait(420);
            if (token !== generation) return false;
            if (op.op === "finishCPU") {
                let n = 0;
                while (session.g.phase !== "result" && n++ < 100) {
                    if (token !== generation) return false;
                    session.finishCpuStep();
                    if (!await nativePresent(token)) return false;
                    await wait(160)
                }
                ltAssert(session.g.phase === "result", "CPU対戦が終了しませんでした。");
            } else {
                session.apply(op);
                if (!await nativePresent(token)) return false
            }
        }
        return token === generation
    }
    async function submit(actual) {
        if (stage !== "input") return;
        const want = session.step.action,
            cards = actual.cards || a.selection().map(c => ltCode(c, id));
        if (actual.op !== want.op || !session.matches(want.cards ? cards : [], want, !!actual.declared, actual.amount) || want.op === "attach" && (actual.owner !== want.owner || actual.index !== want.index) || want.color && actual.color !== want.color || want.choice !== undefined && actual.choice !== want.choice) {
            show("今はガイドの操作を練習します。指示された札・操作を確認してください。");
            return
        }
        const token = generation;
        stage = "cpu";
        show();
        try {
            if (actual.dialog && q(actual.dialog)?.open) q(actual.dialog).close();
            session.apply(want);
            if (!await nativePresent(token)) return;
            // おやつ取り合いは全員の選択結果が分かってから解説する。
            if (id === "snack" && !await scripted(session.step.after, token)) return;
            if (token !== generation) return;
            stage = "feedback";
            show();
        } catch (e) {
            if (token === generation) {
                stage = "input";
                show("練習データを実行できませんでした：" + e.message)
            }
        }
    }
    async function advance() {
        if (stage === "input" && session.step.action.op === "reveal") {
            await submit({
                op: "reveal"
            });
            return
        }
        if (stage !== "feedback" && stage !== "opponent") return;
        const readOpponent = stage === "opponent",
            token = generation;
        stage = "cpu";
        show();
        try {
            if (!readOpponent && id !== "snack" && !await scripted(session.step.after, token)) return;
            if (token !== generation) return;
            if (!readOpponent && session.step.opponentFeedback) {
                stage = "opponent";
                show();
                return
            }
            session.next();
            if (session.complete && id === "poker" && session.phase === "result" && shouldFinish()) nextRound();
            nativeRender();
            stage = session.complete ? "done" : "input";
            show();
        } catch (e) {
            if (token === generation) {
                stage = "feedback";
                show("進行データを確認してください：" + e.message)
            }
        }
    }
    next.onclick = advance;
    restart.onclick = () => {
        try {
            launch()
        } catch (e) {
            error.textContent = e.message
        }
    };
    download.onclick = () => {
        const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {
                type: "application/json"
            })),
            link = el("a");
        link.href = u;
        link.download = "鹿人店_固定配牌チュートリアル.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(u), 1000)
    };
    resetData.onclick = () => {
        data = LIVE_TUTORIALS;
        try {
            sessionStorage.removeItem(KEY)
        } catch (e) {}
        launch()
    };
    load.onchange = async () => {
        const file = load.files[0];
        if (!file) return;
        const old = data;
        try {
            data = withSkillLessons(ltValidate(JSON.parse(await file.text())));
            launch();
            try {
                sessionStorage.setItem(KEY, JSON.stringify(data))
            } catch (e) {}
        } catch (e) {
            data = old;
            try {
                launch()
            } catch (_) {}
            error.textContent = "読込失敗：" + e.message
        } finally {
            load.value = ""
        }
    };
    // 実際のゲームボタンを押した場合にだけ操作を受け付ける。手札選択やヒント、解除は本番のハンドラーのまま。
    document.addEventListener("click", e => {
        const b = e.target.closest("button");
        if (!b || guide.contains(b)) return;
        const brChoice = id === "bridge" && b.dataset.choice !== undefined && q("brChoice")?.open;
        const ctChoice = id === "sweets" && b.id === "ctSkillConfirm" && q("ctInfo")?.open;
        if (brChoice || ctChoice) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (stage !== "input" || session.step.action.op !== "skill") return;
            if (brChoice) {
                if (+b.dataset.choice !== session.step.action.choice) {
                    show("指定の札を選び直してください。");
                    q("brChoiceTitle").textContent = "指示された札を選び直してください";
                    return
                }
                submit({
                    op: "skill",
                    choice: +b.dataset.choice,
                    dialog: "brChoice"
                });
                return
            }
            const all = ctGame.skillChoices(),
                matching = ctSelected.length ? all.filter(x => x.ids?.join(",") === ctSelected.join(",")) : [],
                choices = matching.length ? matching : all;
            const choice = choices[+q("ctSkillChoice").value || 0],
                cs = (choice?.ids || []).map(cid => ctGame.player.hand.find(c => c.id === cid)).filter(Boolean).map(c => ltCode(c, id));
            if (!choice || !session.matches(cs, session.step.action)) {
                b.textContent = "指定の札を選び直してください";
                return
            }
            submit({
                op: "skill",
                cards: cs,
                dialog: "ctInfo"
            });
            return
        }
        if (!screen.contains(b) && !a.exit.includes(b.id)) return;
        if (a.exit.includes(b.id)) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (stage === "done" || confirm("練習を終了して通常の対戦設定へ戻りますか？")) location.href = url;
            return
        }
        const op = a.action(b);
        if (!op) return;
        if (op.op === "skillOpen" && stage === "input" && session.step.action.op === "skill") {
            // 本番の選択ダイアログを開く処理はそのまま実行し、確定ボタンだけを検証する。
            if (id === "bridge" && session.step.action.choice !== undefined || id === "sweets") return
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (op.op === "next" || op.op === "replay") {
            if (stage === "feedback" || stage === "opponent") advance();
            else if (stage === "done") location.href = url;
            return
        }
        if (stage === "input") submit(op.op === "skillOpen" ? {
            op: "skill"
        } : op);
        else if (stage === "feedback" || stage === "opponent") show("解説を読んだら「次へ」を押してください。")
    }, true);
    globalThis.TutorialMode.getSession = () => session;
    globalThis.TutorialMode.getStage = () => stage;
    try {
        launch()
    } catch (e) {
        screen.classList.remove("hidden");
        q(a.setup).classList.add("hidden");
        error.textContent = "練習を開始できません：" + e.message
    }
})();