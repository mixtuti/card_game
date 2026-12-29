"use strict";
const games = [
    ["ポーカー", SKILLS, "poker.html"],
    ["大富豪", DF_SKILLS, "daifugo.html"],
    ["7並べ", S7_SKILLS, "seven.html"],
    ["セブンブリッジ", BRIDGE_SKILLS, "bridge.html"],
    ["おやつ取り合い", SN_SKILLS, "snack.html"],
    ["彩菓つなぎ", CT_SKILLS, "sweets.html"],
];
const query = new URLSearchParams(location.search);
let filter = /^[012345]$/.test(query.get("game") || "")
    ? +query.get("game")
    : -1;
let exact =
    CHARACTER_CONFIG.find((c) => c.name === query.get("character"))?.name || "";
const $ = (id) => document.getElementById(id);
const esc = (s) =>
    String(s).replace(
        /[&<>"']/g,
        (c) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[c],
    );
const tips = (j, i, sk) => wikiDetail(j, NAMES[i], sk).tip;
const wikiBonds = (n, j) =>
    bondInfos(n, ["poker", "df", "seven", "bridge", "snack", "sweets"][j]);
function render() {
    const q = $("search").value.trim().toLowerCase();
    let n = 0;
    const scope = $("wikiScope").value;
    $("list").innerHTML =
        CHARACTER_CONFIG.map((c, i) => {
            if (exact && exact !== c.name) return "";
            const entries = games
                .map(([name, skills, url], j) => ({
                    name,
                    sk: skills[c.name],
                    url,
                    j,
                }))
                .filter(
                    ({ name, sk, j }) =>
                        (filter === -1 || filter === j) &&
                        (scope === "all" ||
                            (scope === "comeback"
                                ? comebackSkill(WIKI_IDS[j], c.name)
                                : abilityScope(WIKI_IDS[j], sk) === scope)) &&
                        [
                            c.name,
                            c.icon,
                            name,
                            sk.name,
                            sk.desc,
                            tips(j, i, sk),
                            wikiMatchup(j, c.name)?.opponent,
                            wikiMatchup(j, c.name)?.plan,
                            abilityScopeName(WIKI_IDS[j], sk),
                            ...wikiBonds(c.name, j).flatMap((b) => [
                                b.pair.title,
                                ...b.pair.names,
                                b.desc,
                            ]),
                        ]
                            .join(" ")
                            .toLowerCase()
                            .includes(q),
                );
            if (!entries.length) return "";
            n += entries.length;
            return `<article id="${c.icon}" style="--accent:${c.color}"><div class="character"><img loading="lazy" src="assets/icons/${c.icon}.webp" alt=""><h2>${esc(c.name)}</h2></div><div class="entries">${entries
                .map(
                    ({ name, sk, url, j }) =>
                        `<section><div class="game">${name} · ${j === 0 ? pokerSkillLimit(sk) : skillLimitLabel(sk)}</div><h3>${esc(sk.name)}</h3><div class="wiki-tags"><span>${abilityScopeName(WIKI_IDS[j], sk)}</span>${comebackSkill(WIKI_IDS[j], c.name) ? "<span>大逆転型</span>" : ""}</div><p class="effect">${esc(sk.desc)}</p><p class="advice"><strong>おすすめの立ち回り</strong><br>${esc(tips(j, i, sk))}</p><p class="advice wiki-matchup"><strong>${esc(wikiMatchup(j, c.name).opponent)} と同卓したとき</strong><br>${esc(wikiMatchup(j, c.name).plan)}</p>${wikiObservation(j, c.name)}${wikiBonds(
                            c.name,
                            j,
                        )
                            .map(
                                (b) =>
                                    '<p class="advice"><strong>連携：' +
                                    esc(
                                        b.pair.names.find((n) => n !== c.name),
                                    ) +
                                    "</strong><br>" +
                                    esc(b.desc) +
                                    (WIKI_BOND_TIPS[b.pair.id]?.[j]
                                        ? "<br><strong>コツ：</strong>" +
                                        esc(WIKI_BOND_TIPS[b.pair.id][j])
                                        : "") +
                                    "</p>",
                            )
                            .join(
                                "",
                            )}<a href="${url}">ゲームで試す →</a></section>`,
                )
                .join("")}</div></article>`;
        }).join("") || "該当する攻略情報はありません。";
    $("count").textContent = n + " / " + NAMES.length * games.length + " 件";
}
["全ゲーム", ...games.map((g) => g[0])].forEach((name, i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.setAttribute("aria-pressed", i === filter + 1);
    b.onclick = () => {
        filter = i - 1;
        for (const x of $("tabs").children)
            x.setAttribute("aria-pressed", x === b);
        render();
    };
    $("tabs").append(b);
});
$("search").value = exact;
$("search").oninput = () => {
    exact = "";
    render();
};
$("wikiScope").onchange = render;
render();
