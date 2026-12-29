"use strict";
// 本番のゲーム選択画面と共通の配色・カード風レイアウトで、2種類の練習を選ぶ。
(function() {
    const urls = {
        poker: "poker.html",
        df: "daifugo.html",
        seven: "seven.html",
        bridge: "bridge.html",
        snack: "snack.html",
        sweets: "sweets.html",
        blackjack: "blackjack.html"
    };
    const params = new URLSearchParams(location.search),
        game = params.get("game");
    if (Object.hasOwn(urls, game)) {
        location.replace(urls[game] + "?tutorial=1" + (params.get("lesson") === "skill" ? "&lesson=skill" : ""));
        return
    }
    const list = document.getElementById("tutorialLinks"),
        art = {
            poker: [
                ["J", "♣"],
                ["Q", "♥"],
                ["K", "♠"]
            ],
            df: [
                ["7", "♥"],
                ["8", "♠"],
                ["10", "♦"]
            ],
            seven: [
                ["6", "♥"],
                ["7", "♥"],
                ["8", "♥"]
            ],
            bridge: [
                ["7", "♥"],
                ["7", "♣"],
                ["7", "♦"]
            ],
            snack: [
                ["5", "♣"],
                ["6", "♥"],
                ["7", "♦"]
            ],
            sweets: [
                ["3", "苺"],
                ["3", "柚子"],
                ["3", "抹茶"]
            ]
        };
    const el = (tag, cls, txt) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (txt !== undefined) e.textContent = txt;
        return e
    };
    for (const lesson of LIVE_TUTORIALS.games) {
        const skill = LIVE_TUTORIALS.skillGames.find(g => g.id === lesson.id),
            card = el("article", "tutorial-game-card"),
            banner = el("div", "tutorial-game-art art-" + lesson.id),
            fan = el("div", "tutorial-card-fan"),
            heading = el("h2", "", lesson.title),
            body = el("div", "tutorial-card-body"),
            base = el("div", "tutorial-learning-row"),
            advanced = el("div", "tutorial-learning-row skill-learning-row");
        for (const [rank, suit] of art[lesson.id]) {
            const tile = el("span", "tutorial-card-tile" + ("♥♦苺".includes(suit) ? " red" : ""), rank);
            tile.append(el("small", "", suit));
            fan.append(tile)
        }
        banner.append(fan, heading);
        const b = el("a", "tutorial-menu-button", "基本操作を練習 →");
        b.href = urls[lesson.id] + "?tutorial=1";
        base.append(el("p", "", lesson.intro), b);
        const person = el("div", "tutorial-skill-person"),
            img = el("img"),
            text = el("div");
        img.src = "assets/icons/" + skill.skillIcon + ".webp";
        img.alt = "";
        text.append(el("strong", "", skill.names[0] + " · " + skill.skillName), el("small", "", skill.skillType));
        person.append(img, text);
        const s = el("a", "tutorial-menu-button secondary", "能力発動を練習 →");
        s.href = urls[lesson.id] + "?tutorial=1&lesson=skill";
        advanced.append(person, el("p", "", skill.intro), s);
        body.append(base, advanced);
        card.append(banner, body);
        list.append(card)
    }
    const card = el("article", "tutorial-game-card"),
        banner = el("div", "tutorial-game-art art-blackjack"),
        fan = el("div", "tutorial-card-fan"),
        body = el("div", "tutorial-card-body");
    for (const [r, s] of [
            ["A", "♠"],
            ["J", "♥"],
            ["21", "♦"]
        ]) {
        const tile = el("span", "tutorial-card-tile" + ("♥♦".includes(s) ? " red" : ""), r);
        tile.append(el("small", "", s));
        fan.append(tile)
    }
    banner.append(fan, el("h2", "", "ブラックジャック"));
    for (const [id, title, desc] of [
            ["basic", "基本操作・勝敗", "HIT・STAY・BUST・BLACK JACKと精算を体験。"],
            ["split", "スプリット・ダブルダウン", "同じ数字の手札を2組に分け、追加ベット。"],
            ["insurance", "インシュランス", "公開Aから初手BJへの保険を体験。"],
            ["surrender", "サレンダー", "半額を残して降りる。"],
            ["skill", "固有能力・妨害", "辟邪の強制HITと猫猫泪の引き直し。"],
            ["dealer", "ディーラーの能力", "七十七の厳選を使い、全員と精算。"]
        ]) {
        const row = el("div", "tutorial-learning-row"),
            link = el("a", "tutorial-menu-button" + (id === "basic" ? "" : " secondary"), title + " →");
        link.href = "blackjack.html?tutorial=1&lesson=" + id;
        row.append(el("p", "", desc), link);
        body.append(row)
    }
    card.append(banner, body);
    list.append(card)
})();