"use strict";
// 通常の BlackjackGame と bjRender に固定の配牌・行動列だけを渡す。
// 指定外の操作は進行させず、CPUも一手ずつ実際のエンジンで動かす。
const BJ_LESSONS = (() => {
    const a = (seat, phase, label, method, args, msg, ok) => ({
        seat,
        phase,
        label,
        method,
        args,
        msg,
        ok
    });
    const bet = (dealer) => Array.from({
        length: 4
    }, (_, i) => a((dealer + i + 1) % 5, "bet", "4点を賭ける", "bet", [4], "全員が4点ずつ賭けます。配牌前に賭け点を決めます。", "賭け点を予約しました。"));
    const stay = (i, msg = "ここで札を確定します。") => a(i, i === 0 ? "player" : "player", "STAY　ステイ", "stand", [], msg, "ステイすると、そのハンドの追加ドローは終了します。");
    const hit = (i, msg, ok) => a(i, "player", "HIT　ヒット", "hit", [], msg, ok);
    const dealerStay = i => a(i, "dealer", "STAY　ステイ", "stand", [], "全員の手番が終了しました。ディーラーは17以上なのでステイします。", "伏せ札を公開し、各ハンドと比較して精算しました。");
    const names = ["天禄", "核桃", "福仔", "兔爷", "四不像"];
    return {
        basic: {
            title: "基本操作・勝敗",
            names,
            skills: false,
            dealer: 4,
            draw: ["♠10", "♥14", "♣9", "♦10", "♥10", "♠6", "♣13", "♣8", "♦6", "♥7", "♠3", "♣10"],
            steps: [...bet(4), hit(0, "あなたの手札は16。HITを押して1枚追加してください。", "19になりました！21を超えないように判断します。"), stay(0, "19なら十分強いのでSTAYを選びましょう。"), stay(2, "福仔は17でステイ。核桃は初手BJなので既に確定しています。"), hit(3, "兔爷は16からHITします。", "26でBUST。灰色になり、賭け点を失います。"), dealerStay(4)],
            end: "あなたは19対17で+4点。核桃はBLACK JACKで+6点、兔爷はBUSTで−4点です。"
        },
        split: {
            title: "スプリット・ダブルダウン",
            names,
            skills: false,
            dealer: 4,
            draw: ["♠8", "♥10", "♣9", "♦10", "♠10", "♥8", "♣8", "♦8", "♣7", "♥7", "♠3", "♣10", "♦13"],
            steps: [...bet(4), a(0, "player", "SPLIT　スプリット", "split", [], "同じ8が2枚です。SPLITを選ぶと、同額を追加して2つに分かれます。", "1組目は11、2組目は18です。"), a(0, "player", "DOUBLE DOWN", "double", [4], "1組目が11です。追加点を4点にしてDOUBLE DOWNを押しましょう。", "1枚だけ追加して21、1組目は終了。初手BJではありません。"), stay(0, "2組目は18。STAYして独立した勝負を確定します。"), stay(1), stay(2), stay(3), dealerStay(4)],
            end: "2つのハンドを別々に精算します。1組目の勝利で+8、2組目で+4点（合計+12点）。"
        },
        insurance: {
            title: "インシュランス・初手BJ",
            names,
            skills: false,
            dealer: 4,
            draw: ["♠10", "♥10", "♣9", "♦10", "♠14", "♠6", "♣8", "♦8", "♣7", "♥13"],
            steps: [...bet(4), ...Array.from({
                length: 4
            }, (_, i) => a(i, "insurance", i === 0 ? "保険 2点" : "保険なし", "insure", [i === 0 ? 2 : 0], i === 0 ? "公開札がAです。賭け点の半分、保険2点を選んでください。" : "他の神獣は保険を見送ります。", "保険と本来の勝負は別々に精算します。"))],
            end: "ディーラーが初手BJ。通常の賭け−4点、保険の利益+4点で差し引き0点です。保険は常に得になるわけではありません。"
        },
        surrender: {
            title: "サレンダー",
            names,
            skills: false,
            dealer: 4,
            draw: ["♠10", "♥10", "♣9", "♦10", "♠13", "♠6", "♣8", "♦8", "♣7", "♥12"],
            steps: [...bet(4), a(0, "player", "SURRENDER", "surrender", [], "16対ディーラーの10。初手2枚の時点でSURRENDERを選んでみましょう。", "半分の2点を失い、残りの2点は守られました。"), stay(1), stay(2), stay(3), dealerStay(4)],
            end: "サレンダーで損失を−2点に抑えました。初手からのみ選べ、スプリット後は使えません。"
        },
        skill: {
            title: "固有能力・妨害",
            names: ["辟邪", "猫猫泪", "福仔", "兔爷", "四不像"],
            skills: true,
            dealer: 4,
            draw: ["♠10", "♥10", "♣9", "♦10", "♣10", "♠6", "♥6", "♣8", "♦8", "♥7", "♠13", "♠2", "♦12"],
            steps: [...bet(4), a(0, "player", "✦ 邪祟の追撃", "activate", [], "ハード16、公開札は10。辟邪の固有能力を押して、ディーラーに強制HITを予約しましょう。", "自分はステイ。ディーラーが通常止まる点数で追加HITします。"), hit(1, "猫猫泪は16からHITします。", "バーストしましたが、転生の引き直しが自動発動！最後の札を2に引き直して18です。"), stay(1), stay(2), stay(3), a(4, "dealer", "強制HIT　追加1枚", "hit", [], "ディーラーは17。辟邪の能力により通常のステイができません。", "追加札で27、BUST！ 他の生存ハンドも勝利します。")],
            end: "自分の能力と相手の自動能力の両方を確認しました。ブラックジャックでは役割によって能力が異なります。"
        },
        dealer: {
            title: "ディーラーの能力",
            names: ["七十七", "天禄", "核桃", "福仔", "兔爷"],
            skills: true,
            dealer: 0,
            draw: ["♠10", "♥10", "♣9", "♦10", "♣10", "♠8", "♥7", "♣8", "♦8", "♥6", "♠13", "♠4"],
            steps: [...bet(0), stay(1), stay(2), stay(3), stay(4), a(0, "dealer", "✦ 七の厳選", "activate", [], "あなたはディーラー。16なので通常はHIT必須ですが、七の厳選を使ってみましょう。", "2枚から安全な方を採用し20点になりました。"), dealerStay(0)],
            end: "ディーラーも固有能力を使えます。通常は16以下HIT、17以上STAY。全プレイヤーを相手に精算します。"
        }
    };
})();

function bjFixedDeck(g, ids) {
    const all = bjDeck(() => 0.5),
        map = new Map(all.map(c => [c.id, c]));
    if (new Set(ids).size !== ids.length || ids.some(id => !map.has(id))) throw Error("練習用配牌が不正です");
    g.deck = [...all.filter(c => !ids.includes(c.id)), ...ids.map(id => map.get(id)).reverse()];
}
(function () {
    if (!globalThis.TutorialMode?.active) return;
    const params = new URLSearchParams(location.search),
        id = Object.hasOwn(BJ_LESSONS, params.get("lesson")) ? params.get("lesson") : "basic",
        lesson = BJ_LESSONS[id];
    let step = 0,
        feedback = "",
        error = "";
    const guide = $bj("bjTutorialGuide"),
        message = $bj("bjTutorialMessage"),
        status = $bj("bjTutorialStatus"),
        next = $bj("bjTutorialNext"),
        err = $bj("bjTutorialError");

    function action(s) {
        return bjGame[s.method](...s.args)
    }
    const T = globalThis.BJTutorial = {
        active: true,
        permit(label) {
            const s = lesson.steps[step];
            if (s?.method === "double" && label === s.label && Number($bj("bjControls").querySelector("select")?.value) !== s.args[0]) {
                error = "追加点を4点に設定してください。";
                T.render();
                return false
            }
            if (!s || s.seat !== 0 || s.label !== label || s.phase !== bjGame.phase || bjGame.turn !== 0) {
                error = "案内に従って、指定された操作を選んでください。";
                T.render();
                return false
            }
            return true
        },
        accepted() {
            const s = lesson.steps[step++];
            feedback = s.ok;
            error = ""
        },
        render() {
            if (!bjGame) return;
            const s = lesson.steps[step],
                done = bjGame.finished && step === lesson.steps.length;
            status.textContent = lesson.title + " · " + (done ? "練習完了" : Math.min(step + 1, lesson.steps.length) + " / " + lesson.steps.length);
            guide.dataset.stage = done ? "done" : s?.seat !== 0 ? "opponent" : "action";
            message.textContent = (feedback ? "✓ " + feedback + "　" : "") + (done ? lesson.end : s ? s.msg : "進行を確認してください。");
            err.textContent = error;
            next.hidden = done || !s || s.seat === 0;
            next.disabled = bjCutActive || bjPaused || gamePaused();
            next.textContent = "次へ：" + (s ? bjGame.players[s.seat].name : "");
            for (const b of $bj("bjControls").querySelectorAll("button")) {
                if (!done && s?.seat === 0 && b.textContent === s.label && !b.disabled) b.classList.add("bj-tutorial-action");
                else b.classList.remove("bj-tutorial-action");
                if (done) b.hidden = true;
            }
            $bj("bjTutorialDone").hidden = !done;
        }
    };
    next.onclick = () => {
        const s = lesson.steps[step];
        if (!s || s.seat === 0 || bjCutActive || bjPaused || gamePaused()) return;
        if (bjGame.phase !== s.phase || bjGame.turn !== s.seat || !action(s)) {
            error = "練習の進行が一致しません。最初からやり直してください。";
            T.render();
            return
        }
        T.accepted();
        bjUpdate()
    };
    $bj("bjTutorialLessons").value = id;
    $bj("bjTutorialLessons").onchange = () => location.href = "blackjack.html?tutorial=1&lesson=" + $bj("bjTutorialLessons").value;
    $bj("bjTutorialRestart").onclick = () => location.reload();
    bjCancel();
    bjWatch = false;
    bjPaused = false;
    bjGame = new BlackjackGame(lesson.names, {
        rounds: 1,
        skills: lesson.skills,
        firstDealer: lesson.dealer,
        rng: () => 0.5
    });
    bjFixedDeck(bjGame, lesson.draw);
    $bj("bjSetup").classList.add("hidden");
    $bj("bjGame").classList.remove("hidden");
    guide.classList.remove("hidden");
    $bj("bjExit").onclick = () => {
        location.href = "tutorial.html"
    };
    bjUpdate();
})();