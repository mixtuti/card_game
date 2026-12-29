"use strict";
// 統計記録はゲームのロジックから分離。確定局のみ集計し、対戦中の手札・山札は保存しない。
// JSONを正本とし、sessionStorageは同じタブでページを移動する間だけの作業領域。
(function(root) {
    const SCHEMA = 1,
        BUILD = "2.17.0",
        KEY = "deer-shop.stats.v1",
        PREF = "deer-shop.stats.prefs.v1";
    const GAMES = {
        poker: "5枚ポーカー",
        df: "大富豪",
        seven: "7並べ",
        bridge: "セブンブリッジ",
        snack: "おやつ取り合い",
        sweets: "彩菓つなぎ",
        blackjack: "ブラックジャック"
    };
    const records = new Map(),
        trackers = new WeakMap(),
        listeners = new Set();
    let context = null,
        sequence = 0,
        dirty = 0,
        storageOK = true,
        lastError = "",
        prefs = {
            interval: 10,
            auto: false
        },
        batch = false;
    const own = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
    const safeInt = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
    const safeText = (x, max = 160) => typeof x === "string" && x.length <= max;
    const getStore = () => {
        try {
            return root.sessionStorage || null
        } catch {
            return null
        }
    };
    const uid = () => root.crypto?.randomUUID?.() || ("match-" + Date.now().toString(36) + "-" + (++sequence).toString(36) + "-" + (root.performance?.now?.() || 0).toString(36).replace(".", ""));
    const copy = x => JSON.parse(JSON.stringify(x));
    const points = p => Number.isFinite(p.points) ? p.points : null;
    const budget = (game, p, enabled) => !enabled ? null : game === "poker" && !SKILLS[p.name].charges ? null : Number.isFinite(p.uses) ? p.uses : null;
    const settingsOf = (x) => Object.fromEntries(Object.entries(x || {}).filter(([k, v]) => /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(k) && ["number", "boolean", "string"].includes(typeof v) && safeText(String(v), 120) && !(typeof v === "number" && !Number.isFinite(v))).sort(([a], [b]) => a.localeCompare(b)));

    function start(engine, game, players, plannedRounds, settings = {}) {
        if (globalThis.TutorialMode?.active) return;
        if (!own(GAMES, game)) return;
        if (records.size >= 10000) {
            lastError = "10,000試合に達しました。JSON出力後に記録を消去してください。";
            notify();
            return;
        }
        const meta = {
            ...settings,
            ...context?.settings
        };
        const record = {
            id: uid(),
            build: BUILD,
            game,
            source: context?.source || (globalThis.DeerProgress?.devUnlock ? "debug" : "play"),
            seed: context?.seed ?? null,
            created: new Date().toISOString(),
            plannedRounds,
            settings: settingsOf(meta),
            players: players.map(p => p.name),
            rounds: [],
            completed: false
        };
        trackers.set(engine, {
            record,
            current: null,
            pending: []
        });
        return record.id;
    }

    function classify(title, kind) {
        if (kind === "rule" || kind === "info" || kind === "recovery" || kind === "progress") return kind;
        if (title.endsWith("に交代")) return "progress";
        if (BOND_PAIRS.some(b => b.title === title)) return "bond";
        return kind || "skill";
    }

    function event(engine, name, title, kind, delta = 0) {
        const t = trackers.get(engine);
        if (!t || !t.record.players.includes(name) || !safeText(title)) return;
        kind = classify(title, kind);
        if (kind === "rule" || kind === "info") return;
        const target = t.current?.events || t.pending,
            found = target.find(e => e.name === name && e.title === title && e.kind === kind);
        if (found) {
            found.count++;
            found.delta += Number.isFinite(delta) ? delta : 0
        } else target.push({
            name,
            title,
            kind,
            count: 1,
            delta: Number.isFinite(delta) ? delta : 0
        });
    }

    function begin(engine, round, players) {
        const t = trackers.get(engine);
        if (!t) return;
        t.current = {
            round,
            players: players.map(p => ({
                name: p.name,
                active: p.active !== false,
                startPoints: points(p),
                startUses: budget(t.record.game, p, t.record.settings.skills !== false)
            })),
            events: t.pending.splice(0)
        };
    }

    function end(engine, round, players, winners, completed, detail = {}) {
        if (globalThis.TutorialMode?.active) return;
        globalThis.DeerProgress?.finish(engine, players, winners, completed);
        const t = trackers.get(engine);
        if (!t || t.record.rounds.some(r => r.round === round)) return;
        if (!t.current || t.current.round !== round) begin(engine, round, players);
        const r = t.current;
        const winNames = (winners || []).map(i => players[i]?.name).filter(Boolean);
        r.winners = winNames;
        r.detail = settingsOf(detail);
        for (const p of players) {
            const row = r.players.find(x => x.name === p.name);
            row.endPoints = points(p);
            row.endUses = budget(t.record.game, p, t.record.settings.skills !== false)
        }
        t.record.rounds.push(r);
        t.record.completed = !!completed;
        t.current = null;
        records.set(t.record.id, t.record);
        dirty++;
        if (!batch) {
            persist();
            notify();
            if (completed && prefs.auto && due()) download()
        }
    }

    function rankNames(m) {
        if (!m.completed || !m.rounds.length) return {};
        const last = m.rounds.at(-1);
        if (m.game === "bridge") {
            if (!last.winners.length) return {};
            return Object.fromEntries(m.players.map(n => [n, last.winners.includes(n) ? 1 : 2]))
        }
        const list = last.players.filter(p => p.endPoints !== null).sort((a, b) => b.endPoints - a.endPoints);
        return Object.fromEntries(list.map(p => [p.name, 1 + list.filter(x => x.endPoints > p.endPoints).length]));
    }

    function exportData() {
        return {
            format: "deer-shop-stats",
            schema: SCHEMA,
            exportedAt: new Date().toISOString(),
            records: [...records.values()].map(copy)
        }
    }

    function validate(input) {
        if (!input || input.format !== "deer-shop-stats" || input.schema !== SCHEMA || !Array.isArray(input.records) || input.records.length > 10000) throw Error("対応していない統計JSONです（schema 1）");
        return input.records.map(m => {
            if (!m || !safeText(m.id, 128) || !m.id || !safeText(m.build, 32) || !own(GAMES, m.game) || !["play", "debug"].includes(m.source) || !(m.seed === null || safeInt(m.seed, 0, 4294967295)) || !safeText(m.created, 60) || !Number.isFinite(Date.parse(m.created)) || !safeInt(m.plannedRounds, 1, 30) || typeof m.completed !== "boolean" || !Array.isArray(m.players) || m.players.length < 2 || m.players.length > 8 || new Set(m.players).size !== m.players.length || m.players.some(n => !NAMES.includes(n)) || !Array.isArray(m.rounds) || m.rounds.length < 1 || m.rounds.length > m.plannedRounds) throw Error("試合データが不正です");
            if (!m.settings || typeof m.settings !== "object" || Array.isArray(m.settings)) throw Error("設定データが不正です");
            const rows = m.rounds.map((r, j) => {
                if (!r || r.round !== j + 1 || !Array.isArray(r.players) || r.players.length !== m.players.length || !Array.isArray(r.winners) || new Set(r.winners).size !== r.winners.length || r.winners.some(n => !m.players.includes(n)) || !Array.isArray(r.events) || r.events.length > 1000) throw Error("局データが不正です");
                const p = r.players.map((x, i) => {
                    if (!x || x.name !== m.players[i] || typeof x.active !== "boolean" || ["startPoints", "endPoints"].some(k => x[k] !== null && !safeInt(x[k], 0, 1000000)) || ["startUses", "endUses"].some(k => x[k] !== null && !safeInt(x[k], 0, 1000))) throw Error("プレイヤーデータが不正です");
                    return {
                        name: x.name,
                        active: x.active,
                        startPoints: x.startPoints,
                        startUses: x.startUses,
                        endPoints: x.endPoints,
                        endUses: x.endUses
                    };
                });
                const events = r.events.map(e => {
                    if (!e || !m.players.includes(e.name) || !safeText(e.title) || !["skill", "bond", "progress", "recovery"].includes(e.kind) || !safeInt(e.count, 1, 1000000) || !safeInt(e.delta, -1000000, 1000000)) throw Error("発動記録が不正です");
                    return {
                        name: e.name,
                        title: e.title,
                        kind: e.kind,
                        count: e.count,
                        delta: e.delta
                    }
                });
                return {
                    round: r.round,
                    players: p,
                    events,
                    winners: [...r.winners],
                    detail: settingsOf(r.detail)
                };
            });
            return {
                id: m.id,
                build: m.build,
                game: m.game,
                source: m.source,
                seed: m.seed,
                created: m.created,
                plannedRounds: m.plannedRounds,
                settings: settingsOf(m.settings),
                players: [...m.players],
                rounds: rows,
                completed: m.completed
            };
        })
    }

    function merge(input, {
        save = true
    } = {}) {
        const incoming = validate(input),
            next = new Map(records);
        let added = 0,
            updated = 0,
            skipped = 0;
        const canon = x => JSON.stringify(x, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
        for (const m of incoming) {
            const old = next.get(m.id);
            if (!old) {
                next.set(m.id, m);
                added++;
                continue
            }
            const meta = ({
                rounds,
                completed,
                ...rest
            }) => rest;
            if (canon(meta(old)) !== canon(meta(m)) || old.rounds.slice(0, Math.min(old.rounds.length, m.rounds.length)).some((r, i) => canon(r) !== canon(m.rounds[i])) || (old.completed && m.rounds.length > old.rounds.length) || (m.completed && old.rounds.length > m.rounds.length)) throw Error("同じ試合IDの内容が異なります。読み込みを中止しました。");
            if (m.rounds.length > old.rounds.length || m.completed && !old.completed) {
                next.set(m.id, m);
                updated++
            } else skipped++;
        }
        if (next.size > 10000) throw Error("最大10,000試合です。JSONへ出力して作業領域をクリアしてください。");
        records.clear();
        for (const [id, r] of next) records.set(id, r);
        if (save) {
            persist();
            notify()
        }
        return {
            added,
            updated,
            skipped
        };
    }

    function persist() {
        try {
            const s = getStore();
            if (!s) {
                storageOK = false;
                return false
            }
            s.setItem(KEY, JSON.stringify({
                format: "deer-shop-stats",
                schema: SCHEMA,
                records: [...records.values()]
            }));
            s.setItem(PREF, JSON.stringify({
                ...prefs,
                dirty
            }));
            storageOK = true;
            lastError = "";
            return true
        } catch (e) {
            storageOK = false;
            lastError = "一時保存領域を利用できません。JSONを出力してください。";
            return false
        }
    }

    function load() {
        try {
            const s = getStore();
            if (!s) {
                storageOK = false;
                return
            }
            const raw = s.getItem(KEY);
            if (raw) merge(JSON.parse(raw), {
                save: false
            });
            const p = JSON.parse(s.getItem(PREF) || "{}");
            if (safeInt(p.interval, 1, 100)) prefs.interval = p.interval;
            if (typeof p.auto === "boolean") prefs.auto = p.auto;
            if (safeInt(p.dirty, 0, 1000000)) dirty = p.dirty
        } catch (e) {
            storageOK = false;
            lastError = "一時データを読み込めません。保存済みJSONを読み込んでください。"
        }
    }

    function download() {
        if (!root.document || !root.URL?.createObjectURL) return false;
        const blob = new Blob([JSON.stringify(exportData())], {
                type: "application/json"
            }),
            url = URL.createObjectURL(blob),
            a = document.createElement("a");
        a.href = url;
        a.download = "鹿人店_統計_" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        dirty = 0;
        persist();
        notify();
        return true
    }

    function due() {
        return dirty >= prefs.interval
    }

    function notify() {
        for (const listener of listeners) try {
            listener()
        } catch (e) {
            console.error(e)
        }
    }

    function getRecords() {
        return [...records.values()].map(copy)
    }

    function summary(matches) {
        const byGame = {},
            byCharacter = {},
            stages = {
                early: {
                    rounds: 0,
                    active: 0,
                    skill: 0,
                    empty: 0,
                    capped: 0
                },
                middle: {
                    rounds: 0,
                    active: 0,
                    skill: 0,
                    empty: 0,
                    capped: 0
                },
                late: {
                    rounds: 0,
                    active: 0,
                    skill: 0,
                    empty: 0,
                    capped: 0
                },
                single: {
                    rounds: 0,
                    active: 0,
                    skill: 0,
                    empty: 0,
                    capped: 0
                }
            },
            abilities = {},
            bonds = {};
        let completed = 0,
            rounds = 0,
            draws = 0;
        for (const m of matches) {
            const g = byGame[m.game] ??= {
                matches: 0,
                completed: 0,
                rounds: 0
            };
            g.matches++;
            if (m.completed) {
                completed++;
                g.completed++
            }
            const ranks = rankNames(m);
            const chars = n => byCharacter[n] ??= {
                name: n,
                entries: 0,
                complete: 0,
                matchWins: 0,
                rankSum: 0,
                rankCount: 0,
                rounds: 0,
                roundWins: 0,
                skillRounds: 0,
                skillEligible: 0,
                bondRounds: 0,
                bondEligible: 0,
                capRounds: 0,
                emptyRounds: 0,
                delta: 0,
                deltaCount: 0
            };
            for (const n of m.players) {
                const c = chars(n);
                c.entries++;
                if (m.completed) c.complete++;
                if (ranks[n] != null) {
                    c.rankCount++;
                    c.rankSum += ranks[n];
                    if (ranks[n] === 1) c.matchWins++
                }
            }
            for (const r of m.rounds) {
                rounds++;
                g.rounds++;
                if (!r.winners.length) draws++;
                const stage = stages[m.plannedRounds === 1 ? "single" : ["early", "middle", "late"][Math.min(2, Math.floor((r.round - 1) * 3 / m.plannedRounds))]];
                if (m.settings.skills !== false) stage.rounds++;
                const skillNames = new Set(r.events.filter(e => e.kind === "skill").map(e => e.name)),
                    bondNames = new Set(r.events.filter(e => e.kind === "bond").flatMap(e => BOND_PAIRS.find(b => b.title === e.title)?.names || [e.name]));
                for (const p of r.players) {
                    const c = chars(p.name);
                    if (!p.active) continue;
                    c.rounds++;
                    if (r.winners.includes(p.name)) c.roundWins++;
                    if (m.settings.skills !== false) {
                        stage.active++;
                        c.skillEligible++;
                        if (skillNames.has(p.name)) {
                            c.skillRounds++;
                            stage.skill++
                        }
                        if (m.settings.bonds && BOND_PAIRS.some(b => b.names.includes(p.name) && b.names.every(n => m.players.includes(n)))) {
                            c.bondEligible++;
                            if (bondNames.has(p.name)) c.bondRounds++
                        }
                    }
                    if (p.startUses !== null && m.settings.skills !== false) {
                        c.capRounds++;
                        stage.capped++;
                        if (p.startUses === 0) {
                            c.emptyRounds++;
                            stage.empty++
                        }
                    }
                    if (p.startPoints !== null && p.endPoints !== null) {
                        c.delta += p.endPoints - p.startPoints;
                        c.deltaCount++
                    }
                }
                // 同じ能力から複数相手への通知が出る場合も、発動のあった局は1局として扱う。
                for (const kind of ["skill", "bond"]) {
                    const seen = new Set();
                    for (const e of r.events.filter(e => e.kind === kind)) {
                        const key = kind === "skill" ? m.game + "|" + e.name + "|" + e.title : m.game + "|" + e.title;
                        if (seen.has(key)) continue;
                        seen.add(key);
                        const table = kind === "skill" ? abilities : bonds;
                        const row = table[key] ??= {
                            game: m.game,
                            name: kind === "skill" ? e.name : "",
                            title: e.title,
                            rounds: 0
                        };
                        row.rounds++
                    }
                }
            }
        }
        return {
            matches: matches.length,
            completed,
            rounds,
            draws,
            byGame,
            byCharacter,
            stages,
            abilities,
            bonds
        };
    }
    load();
    root.GameStats = {
        GAMES,
        BUILD,
        start,
        begin,
        event,
        end,
        summary,
        rankNames,
        exportData,
        merge,
        download,
        getRecords,
        flush: persist,
        due,
        status: () => ({
            storageOK,
            lastError,
            dirty,
            prefs: {
                ...prefs
            },
            count: records.size
        }),
        setPrefs(p) {
            if (safeInt(p.interval, 1, 100)) prefs.interval = p.interval;
            prefs.auto = !!p.auto;
            persist();
            notify()
        },
        clear() {
            records.clear();
            dirty = 0;
            persist();
            notify()
        },
        listen(fn) {
            listeners.add(fn);
            return () => listeners.delete(fn)
        },
        withContext(meta, fn) {
            const old = context;
            context = meta;
            try {
                return fn()
            } finally {
                context = old
            }
        },
        setBatch(v) {
            batch = !!v;
            if (!batch) {
                persist();
                notify()
            }
        }
    };
})(globalThis);