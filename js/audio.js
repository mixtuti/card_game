"use strict";
// ブラウザの再生制限に合わせ、初回のユーザー操作で音を有効化。外部サービス不要。
(() => {
    const defaults = {
        master: 0.8,
        bgm: 0.55,
        se: 0.7,
        mute: false
    };
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem("ludentime.audio.v1") || "{}") || {}
    } catch {}
    const settings = {
        ...defaults,
        ...saved
    };
    for (const k of ["master", "bgm", "se"]) settings[k] = Math.max(0, Math.min(1, Number.isFinite(+settings[k]) ? +settings[k] : defaults[k]));
    let unlocked = false,
        current = null,
        music = null,
        active = new Set(),
        failed = new Set(),
        localFiles = new Map();
    const page = location.pathname.split("/").pop().replace(".html", "") || "index";
    const screens = {
        sweets: "ctGame",
        wolf: "wGame",
        poker: "gameScreen",
        daifugo: "dfGame",
        seven: "s7Game",
        bridge: "brGame",
        snack: "snGame",
        lan: "lanGame"
    };
    const effective = (kind) => settings.mute ? 0 : settings.master * settings[kind];

    function persist() {
        try {
            localStorage.setItem("ludentime.audio.v1", JSON.stringify(settings))
        } catch {}
    }

    function path(kind, key) {
        return localFiles.get(kind + ":" + key) || AUDIO_FILES[kind]?.[key]
    }

    function volume() {
        if (music) music.volume = effective("bgm");
        for (const a of active) a.volume = effective("se")
    }

    function unavailable(url) {
        failed.add(url);
        const status = document.getElementById("audioStatus");
        if (status) status.textContent = "音源がないか再生できません。assets/audio の配置を確認してください。"
    }

    function bgm(key, force = false) {
        const url = path("bgm", key);
        if (current === url && !force) return;
        current = url;
        if (music) {
            music.pause();
            music.src = "";
            music = null
        }
        if (!unlocked || !url || failed.has(url)) return;
        music = new Audio(url);
        music.loop = true;
        music.volume = effective("bgm");
        music.addEventListener("error", () => unavailable(url), {
            once: true
        });
        music.play().catch(() => {
            /* 操作制限は次の操作で再試行 */ })
    }

    function currentMode() {
        const el = document.getElementById(screens[page]);
        return el && !el.hidden && !el.classList.contains("hidden") ? page : "menu"
    }

    function sync(force = false) {
        if (unlocked) bgm(currentMode(), force)
    }

    function se(key) {
        if (!unlocked || settings.mute || effective("se") === 0) return;
        const url = path("se", key);
        if (!url || failed.has(url)) return;
        if (active.size >= 5) {
            const old = active.values().next().value;
            old.pause();
            active.delete(old)
        }
        const a = new Audio(url);
        a.volume = effective("se");
        active.add(a);
        const done = () => active.delete(a);
        a.addEventListener("ended", done, {
            once: true
        });
        a.addEventListener("error", () => {
            unavailable(url);
            done()
        }, {
            once: true
        });
        a.play().catch(done);
    }

    function unlock() {
        if (!unlocked) {
            unlocked = true;
            sync(true)
        } else if (music?.paused && !music?.error) music.play().catch(() => {})
    }
    globalThis.GameAudio = {
        se,
        bgm,
        sync,
        settings
    };
    document.addEventListener("pointerdown", unlock, {
        passive: true
    });
    document.addEventListener("keydown", unlock);
    document.addEventListener("click", e => {
        const b = e.target.closest?.("button.character-option,button[data-card],button[data-id]");
        if (b) se("select")
    });
    document.addEventListener("DOMContentLoaded", () => {
        const header = document.querySelector(".topbar");
        if (!header) return;
        const btn = document.createElement("button");
        btn.className = "ghost audio-settings-btn";
        btn.textContent = "音設定";
        btn.type = "button";
        header.append(btn);
        const d = document.createElement("dialog");
        d.id = "audioOptions";
        d.innerHTML = '<h2>サウンド設定</h2><p class="small">設定はこのブラウザに保存されます。</p><div class="audio-sliders">' + [
            ["master", "全体音量"],
            ["bgm", "BGM"],
            ["se", "効果音"]
        ].map(([k, n]) => '<label><span>' + n + ' <b id="audioValue-' + k + '"></b></span><input type="range" min="0" max="100" id="audio-' + k + '" value="' + Math.round(settings[k] * 100) + '"></label>').join("") + '</div><label class="audio-mute"><input type="checkbox" id="audioMute" ' + (settings.mute ? "checked" : "") + '> すべてミュート</label><div class="audio-actions"><button class="ghost" id="audioTestBgm">BGM試聴</button><button class="ghost" id="audioTestSe">SE試聴</button></div><details><summary>手持ちの音源を試す（このページのみ）</summary><label>現在のBGM <input type="file" id="audioLocalBgm" accept="audio/*"></label><label>カードSE <input type="file" id="audioLocalSe" accept="audio/*"></label><p class="small">常設する音源は README_AUDIO.txt の名前で保存してください。</p></details><p class="small" id="audioStatus" role="status">音源ファイルを配置すると再生できます。</p><button class="primary" id="audioClose">閉じる</button>';
        document.body.append(d);
        const $ = id => document.getElementById(id);
        for (const k of ["master", "bgm", "se"]) {
            $("audioValue-" + k).textContent = Math.round(settings[k] * 100) + "%";
            $("audio-" + k).oninput = e => {
                settings[k] = +e.target.value / 100;
                $("audioValue-" + k).textContent = e.target.value + "%";
                volume();
                persist()
            }
        }
        $("audioMute").onchange = e => {
            settings.mute = e.target.checked;
            volume();
            persist()
        };
        $("audioTestBgm").onclick = () => {
            unlock();
            sync(true)
        };
        $("audioTestSe").onclick = () => {
            unlock();
            se("card")
        };

        function pick(input, kind, key) {
            const f = input.files?.[0];
            if (!f) return;
            const old = localFiles.get(kind + ":" + key);
            if (old) URL.revokeObjectURL(old);
            const url = URL.createObjectURL(f);
            localFiles.set(kind + ":" + key, url);
            $("audioStatus").textContent = f.name + " を試聴できます。";
            unlock();
            if (kind === "bgm") sync(true);
            else se(key)
        }
        $("audioLocalBgm").onchange = e => pick(e.target, "bgm", currentMode());
        $("audioLocalSe").onchange = e => pick(e.target, "se", "card");
        btn.onclick = () => {
            unlock();
            if (typeof gameSetPaused === "function") gameSetPaused("audio", true);
            d.showModal()
        };
        $("audioClose").onclick = () => d.close();
        d.addEventListener("close", () => {
            if (typeof gameSetPaused === "function") gameSetPaused("audio", false)
        });
        const screen = document.getElementById(screens[page]);
        if (screen) new MutationObserver(() => sync()).observe(screen, {
            attributes: true,
            attributeFilter: ["class", "hidden"]
        });
    });
    addEventListener("pagehide", () => {
        music?.pause();
        for (const a of active) a.pause()
    });
})();