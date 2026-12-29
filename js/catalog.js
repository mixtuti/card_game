"use strict";
const GAMES = [{
    id: "poker",
    name: "ポーカー",
    symbol: "♠",
    skills: SKILLS
}, {
    id: "df",
    name: "大富豪",
    symbol: "♣",
    skills: DF_SKILLS
}, {
    id: "seven",
    name: "7並べ",
    symbol: "♥",
    skills: S7_SKILLS
}, {
    id: "bridge",
    name: "セブンブリッジ",
    symbol: "♦",
    skills: BRIDGE_SKILLS
}, {
    id: "snack",
    name: "おやつ取り合い",
    symbol: "🍪",
    skills: SN_SKILLS
}, {
    id: "sweets",
    name: "彩菓つなぎ",
    symbol: "✿",
    skills: CT_SKILLS
}];
const types = {
    opposite: "追加配置",
    contrast: "距離操作",
    reclaimChoice: "捨て札回収",
    highRisk: "特殊条件",
    stop8: "防御・救済",
    skip5: "手番操作",
    sandstorm: "場の操作",
    bomb: "妨害",
    win: "得点",
    collisionBonus: "得点",
    rescue: "衝突救済",
    steal: "得点移動",
    service: "得点",
    evenRisk: "特殊条件",
    loss2: "逆転・救済",
    harvest: "得点",
    peekNext: "情報戦",
    darkRescue: "防御・救済",
    siblings: "得点",
    heart: "距離操作",
    speed: "距離操作",
    roar: "妨害",
    rebirth: "逆転・救済",
    stars: "蓄積",
    rankOrder: "数字指定",
    suitOrder: "マーク縛り",
    suits: "得点",
    colorRisk: "特殊条件",
    exchange: "交換",
    seven: "距離操作",
    mirror: "距離操作",
    retaliate: "得点移動",
    carry: "逆転・救済",
    streak: "連勝",
    suitBonus: "得点",
    sealSkill: "スキル封印",
    rankMeld: "数字縛り",
    earlyAttach: "特殊配置・変化",
    drawChoose: "選択ドロー",
    redraw: "交換",
    reclaim: "捨て札回収",
    forceDiscard: "数字指定",
    suitLock: "マーク縛り",
    short: "特殊公開",
    shortRisk: "特殊条件",
    risk: "特殊条件",
    intel: "情報戦",
    protect: "防御・救済",
    direction: "革命・反転",
    demand: "数字指定",
    discard: "手札軽減",
    send: "手札移動",
    swap: "交換",
    trick: "交換",
    split: "同時出し",
    outrestore: "パス操作",
    tribute: "階級交換・交換",
    recycle: "捨て札回収",
    peek: "情報戦",
    wild: "特殊配置・変化",
    counter: "特殊配置・変化",
    pair: "同時出し",
    step: "特殊配置・変化",
    bridge: "特殊配置・変化",
    chain: "同時出し",
    extra: "追加手番",
    lead: "場を流す",
    clear: "場を流す",
    lock: "封鎖・縛り",
    lockall: "封鎖・縛り",
    skip: "妨害",
    pressure: "妨害",
    undo: "妨害",
    open: "強制配置",
    revolt: "革命・反転",
    reverse: "革命・反転",
    flip: "革命・反転",
    guard: "防御・救済",
    fallguard: "防御・救済",
    revive: "防御・救済",
    soft: "パス操作",
    freepass: "パス操作",
    restore: "パス操作",
    share: "パス操作",
    bonus: "得点"
};
const $c = id => document.getElementById(id);
let gameFilter = "all";

function skillType(game, sk) {
    if (game.id === "sweets") return CT_TYPES[sk.effect] || "その他";
    if (game.id !== "poker") return types[sk.effect] || "その他";
    if (sk.tactic === "recycle") return "捨て札回収";
    if (sk.tactic) return sk.tactic === "rank" || sk.tactic === "role" ? "革命・反転" : sk.tactic === "shuffle" ? "妨害" : "手札交換";
    if (sk.drawLimit) return "特殊条件";
    if (sk.canExtraDraw || sk.onExtraDraw || sk.canAttract) return "手札交換";
    if (/確認|見る|覗|公開/.test(sk.desc)) return "情報戦";
    if (/上がり|ジョーカー/.test(sk.desc)) return "特殊条件";
    return "得点・効果"
}

function skillScope(game, sk) {
    return game.id === "poker" ? pokerSkillScope(sk) : sk.scope
}

function activeSkill(game, sk) {
    return game.id === "poker" ? !!(sk.canExtraDraw || sk.onExtraDraw || sk.canPeek || sk.canAttract || sk.canRead || sk.tactic) : ["active", "reaction"].includes(sk.when)
}

function allowedGames() {
    return GAMES.filter(g => gameFilter === "all" || g.id === gameFilter)
}

function setKinds() {
    const sel = $c("catalogKind"),
        old = sel.value,
        kinds = [...new Set(allowedGames().flatMap(g => Object.values(g.skills).map(s => skillType(g, s))))].sort((a, b) => a.localeCompare(b, "ja"));
    sel.innerHTML = '<option value="all">すべて</option>' + kinds.map(t => '<option value="' + t + '">' + t + '</option>').join("");
    sel.value = kinds.includes(old) ? old : "all"
}

function renderCatalog() {
    const games = allowedGames(),
        q = $c("catalogSearch").value.trim().toLowerCase(),
        kind = $c("catalogKind").value,
        timing = $c("catalogTiming").value,
        scope = $c("catalogScope").value;
    let charCount = 0,
        skillCount = 0;
    $c("catalogList").classList.toggle("single", gameFilter !== "all");
    $c("catalogList").innerHTML = CHARACTER_CONFIG.map(c => {
        const entries = games.map(g => ({
            g,
            s: g.skills[c.name]
        })).filter(({
            g,
            s
        }) => s && (scope === "all" || (scope === "comeback" ? comebackSkill(g.id, c.name) : scope === skillScope(g, s))) && (kind === "all" || kind === skillType(g, s)) && (timing === "all" || (timing === "active") === activeSkill(g, s)) && (!q || [c.name, c.icon, s.name, s.desc, skillType(g, s), g.name].some(x => x.toLowerCase().includes(q))));
        if (!entries.length) return "";
        charCount++;
        skillCount += entries.length;
        return '<article class="catalog-card" style="--accent:' + c.color + '"><header class="catalog-character"><img src="assets/icons/' + c.icon + '.webp" alt=""><h2>' + c.name + '</h2></header><div class="catalog-skills" style="--columns:' + entries.length + '">' + entries.map(({
            g,
            s
        }) => '<section class="catalog-skill ' + g.id + '"><div class="catalog-game">' + g.symbol + ' ' + g.name + '</div><h3>' + s.name + '</h3><div class="catalog-badges"><span>' + skillType(g, s) + '</span><span>' + (activeSkill(g, s) ? (s.effect === "tribute" ? "任意・自動発動" : "任意発動") : "自動発動") + '</span><span>' + (g.id === "poker" ? pokerSkillLimit(s) : skillLimitLabel(s)) + '</span>' + (comebackSkill(g.id, c.name) ? '<span>大逆転型</span>' : '') + '</div><p>' + s.desc + '</p></section>').join("") + '</div></article>'
    }).join("") || '<div class="panel catalog-empty">該当するスキルはありません。検索条件を変えてください。</div>';
    const list = $c("bondCatalog");
    if (list) list.innerHTML = BOND_PAIRS.map(b => {
        const gs = games.filter(g => !q || [...b.names, b.title, g.name, BOND_RULES[g.id][b.id]].some(x => x.toLowerCase().includes(q)));
        if (!gs.length) return "";
        return '<article class="catalog-card"><header class="catalog-character">' + b.names.map(n => '<img src="assets/icons/' + CHARACTERS[n].icon + '.webp" alt="">').join("") + '<div><h2>' + b.title + '</h2><small>' + b.names.join(" × ") + '</small></div></header><div class="catalog-skills" style="--columns:' + gs.length + '">' + gs.map(g => '<section class="catalog-skill"><h3>' + g.symbol + ' ' + g.name + '</h3><p>' + BOND_RULES[g.id][b.id] + '</p></section>').join("") + '</div></article>'
    }).join("") || '<p>該当する連携はありません。</p>';
    $c("catalogCount").textContent = charCount + " / " + NAMES.length + "組 · " + skillCount + "件のスキル";
}
document.querySelectorAll(".catalog-tabs button").forEach(b => b.onclick = () => {
    gameFilter = b.dataset.game;
    document.querySelectorAll(".catalog-tabs button").forEach(x => x.setAttribute("aria-pressed", x === b));
    setKinds();
    renderCatalog()
});
$c("catalogSearch").oninput = renderCatalog;
$c("catalogKind").onchange = renderCatalog;
$c("catalogTiming").onchange = renderCatalog;
$c("catalogScope").onchange = renderCatalog;
setKinds();
renderCatalog();