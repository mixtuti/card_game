"use strict";
(() => {
    const by = id => document.getElementById(id),
        game = by("releaseGame"),
        status = by("releaseStatus"),
        query = by("releaseQuery"),
        root = by("releaseRows");
    const node = (tag, text, cls) => {
        const e = document.createElement(tag);
        if (text !== undefined) e.textContent = text;
        if (cls) e.className = cls;
        return e
    };
    for (const g of ["", ...new Set(RELEASE_ABILITY_DATA.map(r => r.g))]) {
        const el = node("option", g || "全ゲーム");
        el.value = g;
        game.appendChild(el)
    }
    game.value = "ポーカー";

    function render() {
        const q = query.value.trim().toLowerCase(),
            list = RELEASE_ABILITY_DATA.filter(r => (!game.value || r.g === game.value) && (!status.value || r.status === status.value) && (!q || [r.n, r.name, r.currentDesc, r.finalSpec, r.implementation, r.strategy, r.matchupPlan].join(" ").toLowerCase().includes(q)));
        root.replaceChildren();
        by("releaseCount").textContent = list.length + "件 / 全" + RELEASE_ABILITY_DATA.length + "能力";
        if (!list.length) root.appendChild(node("p", "一致する能力はありません。"));
        for (const r of list) {
            const el = node("article", undefined, "release-ability"),
                head = node("div", undefined, "release-ability-head");
            head.append(node("h3", r.n + " · " + r.currentName), node("span", r.status, "release-status " + (r.status === "要追加実装" ? "pending" : r.status === "一部反映" || r.status === "代替採用" ? "partial" : "done")));
            el.append(head, node("small", r.g), node("p", r.currentDesc), node("p", r.implementation, "release-applied"));
            if (r.strategy) {
                el.append(node("h4", "立ち回り"), node("p", r.strategy), node("h4", r.matchup + " と対戦する時"), node("p", r.matchupPlan))
            }
            const d = node("details");
            d.append(node("summary", "最終改修案：" + r.finalStatus));
            d.append(node("p", r.finalSpec), node("p", r.finalReason));
            if (r.finalWarning) d.append(node("p", r.finalWarning, "release-warning"));
            el.append(d);
            root.append(el)
        }
    }
    game.addEventListener("change", render);
    status.addEventListener("change", render);
    query.addEventListener("input", render);
    render()
})();