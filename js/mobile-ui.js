"use strict";
// キャラクター選択の説明を選択した列の直後に差し込む。再描画前に退避する。
function takeSelectionPreview(gridId, previewId) {
    const grid = document.getElementById(gridId),
        p = document.getElementById(previewId);
    if (grid && p) {
        grid.dataset.savedScroll = String(grid.scrollTop);
        if (grid.contains(p)) grid.after(p)
    }
}

function placeSelectionPreview(gridId, previewId, name, game) {
    const grid = document.getElementById(gridId),
        p = document.getElementById(previewId),
        c = CHARACTERS[name];
    if (!grid || !p || !c) return;
    const children = [...grid.querySelectorAll("button.character-option")],
        i = children.findIndex(b => (b.dataset.name || b.dataset.character) === name);
    p.querySelector(".preview-guide")?.remove();
    const link = document.createElement("a");
    link.className = "preview-guide";
    link.href = game === "blackjack" ? "blackjack.html#bjSkillList" : "wiki.html?game=" + game + "&character=" + encodeURIComponent(name);
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = game === "blackjack" ? "役割別スキル一覧 →" : "攻略ガイド →";
    p.append(link);
    if (matchMedia("(max-width: 870px)").matches) {
        grid.before(p);
        p.classList.remove("inline-preview");
        p.classList.add("mobile-selection-preview");
        p.dataset.previewName = name;
        p.dataset.previewGame = String(game);
        p.dataset.previewGrid = gridId;
        grid.scrollTop = Number(grid.dataset.savedScroll || 0);
        return
    }
    p.classList.remove("mobile-selection-preview");
    if (i < 0) {
        grid.after(p);
        return
    }
    const cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length),
        index = Math.min(children.length - 1, Math.floor(i / cols + 1) * cols - 1);
    children[index].after(p);
    p.classList.add("inline-preview");
    p.dataset.previewName = name;
    p.dataset.previewGame = String(game);
    p.dataset.previewGrid = gridId;
    requestAnimationFrame(() => {
        if (!p.isConnected || !grid.contains(p) || !matchMedia("(max-width: 870px)").matches) return;
        const over = p.getBoundingClientRect().bottom - grid.getBoundingClientRect().bottom;
        if (over > 0 && grid.scrollHeight > grid.clientHeight) grid.scrollTop += over + 4
    })
}

function turnPortrait(name, label, game = "", round = 0, enabled = false) {
    const c = CHARACTERS[name],
        display = turnSkillName(name, game, round, enabled);
    return c ? '<span class="turn-portrait"><img src="' + gamePortraitPath(name) + '" alt=""><b>' + display + '</b><span>' + label + '</span></span>' : label;
}
// 専用の喜び表情素材がある場合はファイル名をここで差し替え可能。未登録時は既存の立ち絵。
const VICTORY_IMAGES = {};

function victoryPortraits(names, label) {
    return '<div class="victory-portraits">' + names.map(name => {
        const c = CHARACTERS[name];
        return '<div class="victory-person" style="--accent:' + c.color + '"><div class="victory-avatar"><img src="' + (VICTORY_IMAGES[c.icon] || gamePortraitPath(name)) + '" alt="' + name + '"><span>✦</span></div><b>' + name + '</b></div>'
    }).join("") + '<strong>' + label + '</strong></div>'
}

function compactRoundRanking(players) {
    const order = players.slice().sort((a, b) => b.points - a.points || a.i - b.i);
    return '<div class="round-ranking" aria-label="局終了時点の総合順位"><b>総合順位</b><div class="round-rank-list">' + order.map(p => '<div class="round-rank"><span>' + (order.findIndex(q => q.points === p.points) + 1) + '位</span><img src="' + gamePortraitPath(p.name, p) + '" alt=""><strong>' + p.name + '</strong><b>' + p.points + '点</b></div>').join("") + '</div></div>'
}
// スマホは右欄を引き出し化。PCでは既存の欄をそのまま表示する。
document.addEventListener("DOMContentLoaded", () => {
    window.addEventListener("resize", () => {
        document.querySelectorAll("[data-preview-name][data-preview-grid]").forEach(p => placeSelectionPreview(p.dataset.previewGrid, p.id, p.dataset.previewName, p.dataset.previewGame === "blackjack" ? "blackjack" : +p.dataset.previewGame))
    });
    const grid = document.querySelector(".gamegrid"),
        sidebar = grid?.querySelector(".side"),
        head = document.querySelector(".gamehead");
    if (!grid || !sidebar || !head) return;
    const open = document.createElement("button");
    open.className = "ghost mobile-info-button";
    open.textContent = "情報";
    open.setAttribute("aria-label", "ランキング・スキル・記録を表示");
    open.setAttribute("aria-expanded", "false");
    const tools = head.querySelector(".df-game-tools,.gamehead-actions");
    (tools || head).append(open);
    const close = document.createElement("button");
    close.className = "ghost mobile-info-close";
    close.textContent = "対戦を再開して閉じる ×";
    sidebar.prepend(close);
    const toggle = on => {
        grid.classList.toggle("mobile-info-open", on);
        open.setAttribute("aria-expanded", String(on));
        gameSetPaused("info", on);
        if (on) close.focus();
        else open.focus()
    };
    open.onclick = () => toggle(true);
    close.onclick = () => toggle(false);
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && grid.classList.contains("mobile-info-open")) toggle(false)
    });
    const fit = () => {
        if (!grid.getClientRects().length) return;
        const top = grid.getBoundingClientRect().top + window.scrollY;
        const h = (window.visualViewport?.height || window.innerHeight) - top - 8;
        grid.style.setProperty("--table-available", Math.max(240, h) + "px")
    };
    const ro = new ResizeObserver(fit);
    ro.observe(head);
    ro.observe(document.querySelector(".topbar") || head);
    const observer = new MutationObserver(() => {
        fit();
        if (!grid.getClientRects().length && grid.classList.contains("mobile-info-open")) {
            grid.classList.remove("mobile-info-open");
            gameSetPaused("info", false)
        }
    });
    observer.observe(grid.parentElement, {
        attributes: true,
        attributeFilter: ["class"]
    });
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    fit();
    const mq = matchMedia("(max-width: 870px)");
    mq.addEventListener?.("change", () => {
        grid.classList.remove("mobile-info-open");
        open.setAttribute("aria-expanded", "false");
        gameSetPaused("info", false)
    });
});
// ランダム選択を明示し、手動で選び直した場合は解除する。
document.addEventListener("DOMContentLoaded", () => {
    const setups = [
        ["pokerRandomPlayer", "characterGrid", "selectionSkill", () => document.getElementById("playMode").value === "play"],
        ["dfRandomPlayer", "dfCharacters", "dfPreview", () => document.getElementById("humanMode").classList.contains("mode-active")],
        ["s7RandomPlayer", "s7Characters", "s7Preview", () => document.getElementById("s7Human").classList.contains("mode-active")],
        ["brRandomPlayer", "brChars", "brPreview", () => document.getElementById("brMode").value !== "watch"],
        ["snRandomPlayer", "snChars", "snPreview", () => document.getElementById("snMode").value !== "watch"]
    ];
    for (const [id, gridId, previewId, isHuman] of setups) {
        const input = document.getElementById(id),
            grid = document.getElementById(gridId),
            preview = document.getElementById(previewId);
        if (!input || !grid || !preview) continue;
        const refresh = () => {
            const enabled = isHuman();
            input.disabled = !enabled;
            input.closest("label").hidden = !enabled;
            grid.classList.toggle("random-player-active", enabled && input.checked);
            preview.classList.toggle("random-preview-active", enabled && input.checked)
        };
        input.addEventListener("change", () => {
            const setup = {
                pokerRandomPlayer: typeof updateSelection === "function" ? updateSelection : null,
                dfRandomPlayer: typeof drawSetup === "function" ? drawSetup : null,
                s7RandomPlayer: typeof sSetup === "function" ? sSetup : null,
                brRandomPlayer: typeof brRoster === "function" ? brRoster : null,
                snRandomPlayer: typeof snRoster === "function" ? snRoster : null
            } [id];
            setup?.();
            refresh()
        });
        grid.addEventListener("click", e => {
            if (e.target.closest(".character-option") && isHuman()) {
                input.checked = false;
                refresh()
            }
        }, true);
        new MutationObserver(refresh).observe(grid, {
            childList: true
        });
        refresh();
    }
});