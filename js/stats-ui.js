"use strict";
(function() {
    const el = id => document.getElementById(id),
        esc = x => String(x ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        } [c])),
        pct = (a, b) => b ? (100 * a / b).toFixed(1) + "%" : "—",
        num = x => Number(x).toLocaleString("ja-JP"),
        signed = x => x == null ? "—" : (x > 0 ? "+" : "") + x.toFixed(2);
    const opts = xs => xs.map(([v, l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join("");
    const icon = n => '<img class="stats-small-icon" src="assets/icons/' + CHARACTERS[n].icon + '.webp" alt="' + esc(n) + '">';
    const nameIcon = n => '<span class="stats-char">' + icon(n) + esc(n) + '</span>';
    const empty = msg => '<p class="stats-empty">' + esc(msg) + '</p>';
    const stageNames = {
        early: "序盤",
        middle: "中盤",
        late: "終盤",
        single: "単局ゲーム"
    };
    let tab = "overview",
        page = 0,
        picked = [],
        running = false,
        stop = false,
        filtered = [],
        lastData = [];
    const pageSize = 15,
        db = GameStats,
        debugInputs = ["debugGame", "debugSize", "debugRounds", "debugTrials", "debugSeed", "debugRandomSeed", "debugSkills", "debugBonds", "debugJoker", "debugRaise", "debugMultiplier", "debugTunnel", "debugRun", "debugExchange", "debugFall", "debugStack", "debugMulti", "debugBjSurrender", "debugBjInsurance", "debugBjDouble", "debugBjSplit", "debugSearch", "debugClearRoster", "oneDebug"];
    el("gameFilter").innerHTML += opts(Object.entries(db.GAMES));
    el("debugGame").innerHTML = opts(Object.entries(db.GAMES));

    function status() {
        const s = db.status();
        el("storeStatus").textContent = num(s.count) + "試合 · 未出力の確定局 " + num(s.dirty) + "件" + (db.due() ? " · JSON出力の目安に達しました" : "") + (s.storageOK ? "" : " · 一時保存不可。JSON出力が必要です。") + (s.lastError ? " · " + s.lastError : "");
        el("exportJson").disabled = !s.count;
        el("clearStats").disabled = running || !s.count
    }

    function switchTab(target) {
        tab = target;
        el("statsOverview").hidden = target !== "overview";
        el("statsDebug").hidden = target !== "debug";
        document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tab === target)));
        if (target === "overview") render()
    }

    function filter() {
        lastData = db.getRecords();
        const old = el("versionFilter").value;
        el("versionFilter").innerHTML = '<option value="all">すべて</option>' + opts([...new Set(lastData.map(m => m.build))].sort().reverse().map(v => [v, v]));
        el("versionFilter").value = [...el("versionFilter").options].some(o => o.value === old) ? old : "all";
        const game = el("gameFilter").value,
            source = el("sourceFilter").value,
            skill = el("skillFilter").value,
            version = el("versionFilter").value;
        filtered = lastData.filter(m => (game === "all" || m.game === game) && (source === "all" || m.source === source) && (skill === "all" || (m.settings.skills !== false) === (skill === "on")) && (version === "all" || m.build === version));
        return filtered
    }

    function renderCharacters(s) {
        const sort = el("charSort").value,
            search = el("charFilter").value.trim().toLowerCase(),
            ratio = (a, b) => b ? a / b : -Infinity,
            key = c => ({
                matchWins: ratio(c.matchWins, c.complete),
                roundWins: ratio(c.roundWins, c.rounds),
                skill: ratio(c.skillRounds, c.skillEligible),
                empty: ratio(c.emptyRounds, c.capRounds),
                rank: c.rankCount ? -c.rankSum / c.rankCount : -Infinity,
                entries: c.entries,
                delta: ratio(c.delta, c.deltaCount)
            })[sort];
        const chars = Object.values(s.byCharacter).filter(c => c.name.toLowerCase().includes(search)).sort((a, b) => key(b) - key(a) || b.entries - a.entries || NAMES.indexOf(a.name) - NAMES.indexOf(b.name));
        el("charRows").innerHTML = chars.length ? chars.map(c => '<tr><td>' + nameIcon(c.name) + '</td><td>' + c.complete + ' / ' + c.entries + '</td><td>' + pct(c.matchWins, c.complete) + '</td><td>' + (c.rankCount ? (c.rankSum / c.rankCount).toFixed(2) : "—") + '</td><td>' + pct(c.roundWins, c.rounds) + '</td><td>' + pct(c.skillRounds, c.skillEligible) + '</td><td>' + pct(c.bondRounds, c.bondEligible) + '</td><td>' + pct(c.emptyRounds, c.capRounds) + '</td><td>' + signed(c.deltaCount ? c.delta / c.deltaCount : null) + '</td></tr>').join("") : '<tr><td colspan="9" class="stats-empty">該当する記録がありません</td></tr>'
    }

    function renderHistory() {
        const rows = filtered.slice().sort((a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id)),
            pages = Math.max(1, Math.ceil(rows.length / pageSize));
        page = Math.max(0, Math.min(page, pages - 1));
        el("historyPage").textContent = (page + 1) + " / " + pages;
        el("prevHistory").disabled = page === 0;
        el("nextHistory").disabled = page === pages - 1;
        el("historyRows").innerHTML = rows.length ? rows.slice(page * pageSize, (page + 1) * pageSize).map(m => {
            const ranks = db.rankNames(m),
                w = m.players.filter(n => ranks[n] === 1);
            return '<div class="stats-history-row"><div class="history-info"><b>' + esc(db.GAMES[m.game]) + ' · ' + (m.source === "debug" ? "CPUテスト" : "通常") + ' · ' + (m.completed ? "完了" : "途中") + '</b><small>' + esc(new Date(m.created).toLocaleString("ja-JP")) + ' · ' + m.rounds.length + ' / ' + m.plannedRounds + '局 · v' + esc(m.build) + (m.seed !== null ? ' · seed ' + m.seed : '') + '</small><div class="stats-pics">' + m.players.map(icon).join("") + ' <small>' + (w.length ? "総合1位：" + esc(w.join("・")) : m.completed ? "流局" : "未確定") + '</small></div></div><button class="ghost" data-match="' + esc(m.id) + '">詳細</button></div>'
        }).join("") : empty("まだ試合の記録がありません。対戦またはCPUデバッグを実行してください。")
    }

    function render() {
        status();
        if (tab !== "overview") return;
        const s = db.summary(filter());
        el("kMatches").textContent = num(s.matches);
        el("kComplete").textContent = num(s.completed);
        el("kRounds").textContent = num(s.rounds);
        const stages = Object.values(s.stages);
        el("kSkills").textContent = pct(stages.reduce((a, x) => a + x.skill, 0), stages.reduce((a, x) => a + x.active, 0));
        el("stageBars").innerHTML = Object.entries(s.stages).map(([k, v]) => '<div class="stat-stage"><div class="stat-stage-label"><b>' + stageNames[k] + '</b><span class="stats-muted">' + num(v.rounds) + '局</span></div><div class="stats-legend"><span>固有発動</span><span>' + pct(v.skill, v.active) + '</span></div><div class="stat-bar"><i style="width:' + (v.active ? 100 * v.skill / v.active : 0) + '%"></i></div><div class="stats-legend"><span>残量0で開始</span><span>' + pct(v.empty, v.capped) + '</span></div><div class="stat-bar empty"><i style="width:' + (v.capped ? 100 * v.empty / v.capped : 0) + '%"></i></div></div>').join("");
        el("gameCounts").innerHTML = Object.entries(db.GAMES).map(([id, label]) => {
            const g = s.byGame[id] || {
                matches: 0,
                rounds: 0,
                completed: 0
            };
            return '<div class="stats-list-row"><div><b>' + esc(label) + '</b><small>完了 ' + num(g.completed) + '試合 · ' + num(g.rounds) + '局</small></div><strong>' + num(g.matches) + '試合</strong></div>'
        }).join("");
        renderCharacters(s);
        for (const [id, list] of [
                ["skillRows", s.abilities],
                ["bondRows", s.bonds]
            ]) {
            const rs = Object.values(list).sort((a, b) => b.rounds - a.rounds || a.title.localeCompare(b.title));
            el(id).innerHTML = rs.length ? rs.map(x => '<div class="stats-list-row"><div><b>' + esc(x.title) + '</b><small>' + esc(db.GAMES[x.game]) + (x.name ? ' · ' + esc(x.name) : '') + '</small></div><strong>' + num(x.rounds) + '局</strong></div>').join("") : empty("発動記録なし")
        }
        renderHistory();
    }

    function showMatch(id) {
        const m = lastData.find(x => x.id === id);
        if (!m) return;
        const rank = db.rankNames(m),
            w = m.players.filter(n => rank[n] === 1),
            budget = n => n === null ? "—" : String(n);
        let content = '<p>' + esc(db.GAMES[m.game]) + ' · ' + esc(m.build) + ' · ' + (m.completed ? "完了" : "途中") + (m.seed !== null ? ' · シード ' + m.seed : '') + '</p><p>' + m.players.map(n => nameIcon(n)).join(" ") + '</p><p><b>総合結果：</b>' + esc(w.length ? w.join("・") : m.completed ? "流局" : "未確定") + '</p><details><summary>ルール・再現用設定</summary><p class="stats-muted">' + Object.entries(m.settings).map(([k, v]) => esc(k) + ": " + esc(v)).join(" / ") + '</p></details>';
        if (m.source === "debug" && m.seed !== null) content += (m.build !== db.BUILD ? '<p class="stats-muted">記録のバージョンが異なります。同じ設定でも結果は再現されない場合があります。</p>' : '') + '<button class="ghost" id="replaySettings">この設定をデバッグにセット</button>';
        for (const r of m.rounds) {
            content += '<details class="stats-round" ' + (r.round === m.rounds.length ? "open" : "") + '><summary>第' + r.round + '局 · ' + esc(r.winners.length ? r.winners.join("・") + " 勝利" : "勝者なし") + (r.detail.role ? " · " + esc(r.detail.role) : "") + '</summary><div class="stats-scroll"><table class="stats-table"><thead><tr><th>神獣</th><th>開始点</th><th>終了点</th><th>増減</th><th>残り回数（開始→終了）</th></tr></thead><tbody>' + r.players.map(p => '<tr><td>' + esc(p.name) + (p.active ? "" : "（不参加）") + '</td><td>' + budget(p.startPoints) + '</td><td>' + budget(p.endPoints) + '</td><td>' + (p.startPoints === null || p.endPoints === null ? "—" : (p.endPoints - p.startPoints > 0 ? "+" : "") + (p.endPoints - p.startPoints)) + '</td><td>' + budget(p.startUses) + ' → ' + budget(p.endUses) + '</td></tr>').join("") + '</tbody></table></div><h4>能力・連携・回復</h4>' + (r.events.length ? r.events.map(e => '<div class="stats-list-row"><div><b>' + esc(e.name) + ' · ' + esc(e.title) + '</b><small>' + ({
                skill: "固有",
                bond: "連携",
                progress: "進捗",
                recovery: "回復"
            } [e.kind]) + (e.delta ? " · 点数変化 " + (e.delta > 0 ? "+" : "") + e.delta : "") + '</small></div><strong>' + e.count + '通知</strong></div>').join("") : empty("記録なし")) + '</details>'
        }
        el("matchDetail").innerHTML = content;
        el("matchDialog").showModal();
        const btn = el("replaySettings");
        if (btn) btn.onclick = () => {
            if (running) return;
            el("matchDialog").close();
            el("debugGame").value = m.game;
            setDebugGame();
            el("debugSize").value = String(m.players.length);
            el("debugRounds").value = String(m.plannedRounds);
            el("debugSeed").value = String(m.seed);
            el("debugTrials").value = "1";
            picked = String(m.settings.debugFixed || "").split(" / ").filter(n => NAMES.includes(n));
            for (const [key, id] of Object.entries({
                    skills: "debugSkills",
                    bonds: "debugBonds",
                    joker: "debugJoker",
                    raise: "debugRaise",
                    multiplier: "debugMultiplier",
                    tunnel: "debugTunnel",
                    run: "debugRun",
                    exchange: "debugExchange",
                    fall: "debugFall",
                    stack: "debugStack",
                    multi: "debugMulti",
                    surrender: "debugBjSurrender",
                    insurance: "debugBjInsurance",
                    double: "debugBjDouble",
                    split: "debugBjSplit"
                }))
                if (typeof m.settings[key] === "boolean") el(id).checked = m.settings[key];
            renderRoster();
            switchTab("debug")
        }
    }

    function setDebugGame() {
        const game = el("debugGame").value,
            size = game === "poker" ? [4] : game === "blackjack" ? [5] : ["df", "seven"].includes(game) ? [4, 5] : game === "sweets" ? [2, 3, 4, 5, 6, 7, 8] : [2, 3, 4, 5],
            oldSize = +el("debugSize").value;
        el("debugSize").innerHTML = opts(size.map(n => [n, n + "体"]));
        el("debugSize").value = String(size.includes(oldSize) ? oldSize : game === "poker" ? 4 : 5);
        const ns = game === "poker" ? [3, 5, 8, 12] : game === "blackjack" ? [5, 10, 15] : game === "bridge" ? [1] : game === "snack" ? [7] : [1, 3, 5, 8, 9];
        el("debugRounds").innerHTML = opts(ns.map(n => [n, n + "局"]));
        el("debugRounds").value = String(game === "poker" ? 8 : game === "blackjack" ? 5 : game === "bridge" ? 1 : game === "snack" ? 7 : 3);
        document.querySelectorAll("[data-games]").forEach(l => l.hidden = !l.dataset.games.split(" ").includes(game));
        el("debugExchangeLabel").textContent = game === "sweets" ? "7交換・0回覧" : "階級交換";
        renderRoster()
    }

    function renderRoster() {
        const cap = +el("debugSize").value;
        picked = picked.slice(0, cap);
        const q = el("debugSearch").value.trim().toLowerCase();
        el("debugRosterCount").textContent = picked.length + " / " + cap + "体";
        el("debugSelected").textContent = picked.length ? ("固定順：" + picked.join(" → ")) : "全員ランダム";
        el("debugRoster").innerHTML = CHARACTER_CONFIG.filter(c => c.name.toLowerCase().includes(q)).map(c => '<button type="button" data-name="' + esc(c.name) + '" data-order="' + (picked.indexOf(c.name) + 1) + '" aria-pressed="' + picked.includes(c.name) + '" ' + (running || picked.length >= cap && !picked.includes(c.name) ? "disabled" : "") + '><img src="assets/icons/' + c.icon + '.webp" alt=""><span>' + esc(c.name) + '</span></button>').join("")
    }

    function cfg(forceOne) {
        const int = (id, min, max) => {
                const n = Number(el(id).value);
                if (!Number.isInteger(n) || n < min || n > max || el(id).value === "") throw Error("入力値を確認してください：" + id);
                return n
            },
            game = el("debugGame").value,
            size = int("debugSize", 2, 8),
            trials = forceOne ? 1 : int("debugTrials", 1, 1000),
            seed = int("debugSeed", 0, 4294967295);
        if (db.status().count + trials > 10000) throw Error("記録上限を超えます。JSONを出力し、一時記録を消去してください。");
        return {
            trials,
            game,
            size,
            rounds: int("debugRounds", 1, game === "blackjack" ? 15 : 12),
            seed,
            roster: picked.slice(),
            skills: el("debugSkills").checked,
            bonds: game !== "blackjack" && el("debugBonds").checked,
            joker: el("debugJoker").checked,
            raise: el("debugRaise").checked,
            multiplier: el("debugMultiplier").checked,
            tunnel: el("debugTunnel").checked,
            run: !!el("debugRun")?.checked,
            exchange: el("debugExchange").checked,
            fall: el("debugFall").checked,
            stack: el("debugStack").checked,
            multi: el("debugMulti").checked,
            bjSurrender: el("debugBjSurrender").checked,
            bjInsurance: el("debugBjInsurance").checked,
            bjDouble: el("debugBjDouble").checked,
            bjSplit: el("debugBjSplit").checked
        }
    }
    async function run(forceOne = false) {
        if (running) return;
        let config;
        try {
            config = cfg(forceOne)
        } catch (e) {
            el("debugStatus").textContent = e.message;
            return
        }
        running = true;
        stop = false;
        debugInputs.forEach(id => el(id).disabled = true);
        el("runDebug").disabled = true;
        el("stopDebug").disabled = false;
        renderRoster();
        el("debugErrors").hidden = true;
        el("debugErrors").textContent = "";
        el("debugLast").textContent = "";
        el("debugProgress").max = config.trials;
        el("debugProgress").value = 0;
        el("debugStatus").textContent = "テスト準備中…";
        let done = 0,
            actions = 0,
            error = null,
            started = Date.now(),
            last = null;
        db.setBatch(true);
        try {
            for (let i = 0; i < config.trials && !stop; i++) {
                const seed = (config.seed + i) >>> 0;
                try {
                    last = debugMatch({
                        ...config,
                        seed
                    });
                    done++;
                    actions += last.actions
                } catch (e) {
                    error = {
                        seed,
                        message: e.message
                    };
                    break
                }
                el("debugProgress").value = done;
                el("debugStatus").textContent = done + " / " + config.trials + "試合 · " + num(actions) + "手 / 工程 · seed " + seed;
                if (done % 10 === 0) db.flush();
                await new Promise(r => setTimeout(r, 0))
            }
        } finally {
            running = false;
            db.setBatch(false);
            debugInputs.forEach(id => el(id).disabled = false);
            el("runDebug").disabled = false;
            el("stopDebug").disabled = true;
            renderRoster();
            status();
            el("debugStatus").textContent = (error ? "エラーで停止" : stop ? "停止しました" : "完了") + "：" + done + " / " + config.trials + "試合 · " + num(actions) + "手 / 工程 · " + ((Date.now() - started) / 1000).toFixed(1) + "秒";
            if (error) {
                el("debugErrors").hidden = false;
                el("debugErrors").textContent = "再現用シード: " + error.seed + "\n" + error.message + "\n" + JSON.stringify({
                    ...config,
                    seed: error.seed
                }, null, 2)
            }
            if (last) el("debugLast").textContent = "最後の試合：seed " + last.seed + " · " + last.names.join(" / ") + " · " + (last.winners.length ? "勝者 " + last.winners.join("・") : "流局") + "。詳細は試合履歴で確認できます。";
        }
    }
    // 保存・取り込みはデバッグ実行中の配列変更を避ける。
    const pref = db.status().prefs;
    el("backupInterval").value = String(pref.interval);
    el("autoExport").checked = pref.auto;
    const savePrefs = () => db.setPrefs({
        interval: +el("backupInterval").value,
        auto: el("autoExport").checked
    });
    el("backupInterval").onchange = savePrefs;
    el("autoExport").onchange = savePrefs;
    el("exportJson").onclick = () => {
        if (db.download()) el("backupMessage").textContent = "JSONのダウンロードを開始しました。保存先を確認してください。"
    };
    el("importJson").onchange = async e => {
        if (running) {
            el("backupMessage").textContent = "テスト停止後に読み込んでください。";
            e.target.value = "";
            return
        }
        const results = [];
        for (const file of e.target.files) {
            try {
                if (file.size > 100 * 1024 * 1024) throw Error("100MBを超えるファイルは読み込みできません");
                const o = db.merge(JSON.parse(await file.text()));
                results.push(file.name + "：追加" + o.added + "、更新" + o.updated + "、重複" + o.skipped + "試合")
            } catch (err) {
                results.push(file.name + "：" + err.message)
            }
        }
        el("backupMessage").textContent = results.join(" ／ ");
        e.target.value = "";
        render()
    };
    el("clearStats").onclick = () => {
        if (running) return;
        if (confirm("一時記録を消去します。必要なJSONは保存しましたか？（ダウンロード済みファイルは消えません）")) {
            db.clear();
            el("backupMessage").textContent = "一時記録を消去しました。"
        }
    };
    document.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
    el("goOverview").onclick = () => switchTab("overview");
    for (const id of ["gameFilter", "sourceFilter", "skillFilter", "versionFilter"]) el(id).onchange = () => {
        page = 0;
        render()
    };
    el("charFilter").oninput = () => renderCharacters(db.summary(filtered));
    el("charSort").onchange = () => renderCharacters(db.summary(filtered));
    el("prevHistory").onclick = () => {
        page--;
        renderHistory()
    };
    el("nextHistory").onclick = () => {
        page++;
        renderHistory()
    };
    el("historyRows").onclick = e => {
        const b = e.target.closest("[data-match]");
        if (b) showMatch(b.dataset.match)
    };
    el("closeMatch").onclick = () => el("matchDialog").close();
    el("debugGame").onchange = setDebugGame;
    el("debugSize").onchange = renderRoster;
    el("debugSearch").oninput = renderRoster;
    el("debugClearRoster").onclick = () => {
        picked = [];
        renderRoster()
    };
    el("debugRoster").onclick = e => {
        const b = e.target.closest("[data-name]");
        if (!b || running) return;
        const n = b.dataset.name;
        if (picked.includes(n)) picked = picked.filter(x => x !== n);
        else if (picked.length < +el("debugSize").value) picked.push(n);
        renderRoster()
    };
    el("debugRandomSeed").onclick = () => el("debugSeed").value = String(Math.floor(Math.random() * 4294967296));
    el("runDebug").onclick = () => run();
    el("oneDebug").onclick = () => run(true);
    el("stopDebug").onclick = () => {
        stop = true;
        el("stopDebug").disabled = true
    };
    db.listen(() => {
        status();
        if (!running) render()
    });
    setDebugGame();
    render();
})();