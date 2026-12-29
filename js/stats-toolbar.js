"use strict";
// 対戦中にもJSON出力できるよう、各卓に小さな共通記録欄を追加。
(function() {
    const main = document.querySelector("main");
    if (!main || !globalThis.GameStats) return;
    const box = document.createElement("section");
    box.className = "stats-toolbar";
    box.style.cssText = "display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;padding:12px 0;font-size:12px";
    const link = document.createElement("a");
    link.className = "ghost";
    link.href = "stats.html";
    link.textContent = "統計・デバッグ";
    const exportBtn = document.createElement("button");
    exportBtn.className = "ghost";
    exportBtn.textContent = "統計JSONを出力";
    exportBtn.type = "button";
    exportBtn.onclick = () => GameStats.download();
    const hint = document.createElement("small");
    hint.style.cssText = "color:var(--sub);flex-basis:100%;text-align:center";
    box.append(link, exportBtn, hint);
    const footer = main.querySelector(".footer");
    if (footer) footer.before(box);
    else main.append(box);

    function refresh() {
        const s = GameStats.status();
        hint.textContent = s.count + "試合の確定局を記録 · " + (s.storageOK ? (GameStats.due() ? "JSON出力の目安に達しました" : "未出力の確定局 " + s.dirty + "件") : "一時保存不可：移動前にJSONを出力してください");
        exportBtn.disabled = !s.count
    }
    GameStats.listen(refresh);
    refresh();
})();