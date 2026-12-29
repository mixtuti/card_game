"use strict";
// 本番のページ上でのみ練習を有効にする。通常対戦には影響しない。
globalThis.TutorialMode = {
    active: new URLSearchParams(location.search).get("tutorial") === "1"
};