"use strict";
// 開発者用スイッチは進行JSONと別キー。未解放状態・コイン・装備は一切上書きしない。
(function() {
    const box = document.getElementById("devUnlockToggle"),
        status = document.getElementById("devUnlockStatus");
    if (!box || !status) return;
    const key = "deer-shop.dev-unlock.v1",
        theme = "deer-shop.dev-theme.v1";

    function update() {
        let on = false;
        try {
            on = globalThis.DeerProgress?.devUnlock ?? localStorage.getItem(key) === "1"
        } catch (e) {}
        box.checked = on;
        status.textContent = on ? "開発者モード ON：全神獣・全絵柄が使用可能。対戦のコイン報酬とガチャは無効です。" : "通常モード：保存済みの解放状況に戻っています。";
    }
    box.onchange = () => {
        try {
            if (globalThis.DeerProgress) DeerProgress.setDevUnlock(box.checked);
            else {
                localStorage.setItem(key, box.checked ? "1" : "0");
                localStorage.setItem(theme, "")
            }
            if (typeof renderCollection === "function") renderCollection();
            update()
        } catch (e) {
            status.textContent = "ブラウザの保存制限により切り替えられません。";
            box.checked = !box.checked
        }
    };
    window.addEventListener("storage", update);
    window.addEventListener("pageshow", update);
    update()
})();