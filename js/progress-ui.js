"use strict";
const p$ = id => document.getElementById(id),
    P = DeerProgress;
const pEl = (tag, cls, text) => {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (text !== undefined) x.textContent = text;
    return x
};

function themePreview(id) {
    const t = P.THEMES[id],
        row = pEl("div", "theme-preview");
    for (const [face, label] of [
            ["j", "J"],
            ["q", "Q"],
            ["k", "K"]
        ]) {
        const box = pEl("div", "theme-preview-card"),
            img = pEl("img");
        box.style.setProperty("--local-accent", t.color);
        img.src = t.art[face];
        img.alt = "";
        box.append(pEl("b", "", label), img);
        row.append(box)
    }
    return row
}

function renderCollection() {
    const d = P.exportData(),
        left = NAMES.length - d.unlocked.length,
        art = Object.keys(P.THEMES).length - d.themes.length;
    P.refresh();
    p$("draw").disabled = P.devUnlock || (!left && !art) || d.coins < P.COST;
    p$("drawNote").textContent = P.devUnlock ? "開発者全解放中：通常モードに戻すとガチャを利用できます。" : !left && !art ? "すべて収集完了！" : d.pity ? "次回は新規解放確定！" : d.coins < P.COST ? "あと " + (P.COST - d.coins) + " コインで招けます。" : "未解放：神獣 " + left + "組・絵柄 " + art + "種" + (d.misses ? " · 空振り " + d.misses + "/3回" : "");
    p$("saveStats").textContent = "報酬獲得試合 " + d.played + "回 · 累計獲得 " + d.earned + "コイン · 招いた回数 " + d.draws + "回";
    p$("collectionGrid").replaceChildren(...P.ORDER.map(n => {
        const el = pEl("div", "character-option" + (P.allowed(n) ? "" : " locked-character")),
            img = pEl("img"),
            name = pEl("span", "", n),
            status = pEl("small", "", P.INITIAL.includes(n) ? "初期メンバー" : d.unlocked.includes(n) ? "解放済" : P.devUnlock ? "開発用解放" : "🔒 未解放");
        img.src = "assets/icons/" + CHARACTERS[n].icon + ".webp";
        img.alt = "";
        el.append(img, name, status);
        return el
    }));
    p$("themeGrid").replaceChildren(...Object.entries(P.THEMES).map(([id, t]) => {
        const unlocked = P.themeAllowed(id),
            active = P.activeTheme() === id,
            box = pEl("div", "theme-option" + (active ? " active" : "") + (!unlocked ? " locked" : ""));
        box.append(pEl("strong", "", t.name), themePreview(id));
        const b = pEl("button", "ghost", active ? "装備中" : unlocked ? "装備する" : "🔒 未解放");
        b.disabled = !unlocked || active;
        b.onclick = () => {
            if (P.equip(id)) renderCollection()
        };
        box.append(b);
        return box
    }));
}
p$("draw").onclick = () => {
    const r = P.draw(),
        box = p$("drawResult");
    box.replaceChildren();
    if (r.error) {
        box.textContent = r.error;
        return
    }
    const msg = pEl("div"),
        title = pEl("strong"),
        sub = pEl("p");
    if (r.kind === "character") {
        const img = pEl("img");
        img.src = "assets/icons/" + CHARACTERS[r.name].icon + ".webp";
        img.alt = "";
        title.textContent = "✦ 新しい仲間： " + r.name;
        sub.textContent = "すべての対戦で選べるようになりました。";
        box.append(img)
    } else if (r.kind === "theme") {
        box.append(themePreview(r.theme));
        title.textContent = "✦ 新しい絵柄： " + P.THEMES[r.theme].name;
        sub.textContent = "絵柄一覧から装備できます。"
    } else {
        title.textContent = "今回は空振り…";
        sub.textContent = P.exportData().pity ? "次回は新規解放確定です。" : "空振り3連続の次は新規解放確定です。"
    }
    msg.append(title, sub);
    box.append(msg);
    renderCollection()
};
p$("saveExport").onclick = () => P.download();
p$("saveImport").onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
        const raw = await file.text();
        P.validate(JSON.parse(raw));
        if (confirm("現在のコイン・解放状況を読み込んだデータで置き換えますか？")) {
            P.importData(raw);
            renderCollection();
            p$("saveMessage").textContent = "進行データを読み込みました。"
        }
    } catch (err) {
        p$("saveMessage").textContent = "読み込み失敗：" + err.message
    } finally {
        e.target.value = ""
    }
};
window.addEventListener("storage", renderCollection);
window.addEventListener("pageshow", renderCollection);
renderCollection();