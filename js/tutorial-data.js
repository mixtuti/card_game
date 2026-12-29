"use strict";
// 固定配牌・固定山札（上から順）・実際のゲームエンジンへの操作列。
// steps.action はプレイヤーが行う操作、after はその後のCPU・進行役の操作。
// cards は実物の札の表記。番号や選択肢ではなくカード自体を指定する。
const LIVE_TUTORIALS = {
    format: "deer-shop-live-tutorial",
    schema: 2,
    games: [{
        id: "poker",
        seed: 28101,
        title: "5枚ポーカー",
        intro: "5枚の固定配牌で、賭け・交換・公開・配当まで1局を遊びます。",
        initial: {
            hands: [
                ["♠A", "♥A", "♣A", "♦4", "♣9"],
                ["♠2", "♥2", "♣5", "♦6", "♣J"],
                ["♠3", "♥3", "♠8", "♦8", "♦Q"],
                ["♥4", "♥5", "♥6", "♥9", "♥Q"]
            ],
            stock: ["♦K", "♣K", "♦7"]
        },
        steps: [{
            prompt: "まず、参加料を1点にして勝負を始めましょう。",
            action: {
                op: "bet",
                amount: 1
            },
            feedback: "よくできました！全員から1点ずつ集まり、場のおやつは4点になりました。"
        }, {
            prompt: "同じ数字のAが3枚。♦4と♣9を選び、「交換して公開準備」を押してください。",
            action: {
                op: "exchange",
                cards: ["♦4", "♣9"]
            },
            feedback: "よくできました！山札のKを2枚引きました。A3枚とK2枚でフルハウスです。",
            after: [{
                seat: 1,
                op: "exchange",
                cards: ["♣5"]
            }, {
                op: "pokerReady"
            }]
        }, {
            prompt: "全員の交換が終わりました。カードを公開して、役を比べましょう。",
            action: {
                op: "reveal"
            },
            feedback: "おめでとう！フルハウスはフラッシュより強い役です。実際の役判定と配当で勝利しました。"
        }]
    }, {
        id: "df",
        seed: 28102,
        title: "大富豪",
        intro: "終盤の固定手札から、ペア・8切り・革命・上がりまで進めます。",
        initial: {
            hands: [
                ["♣6", "♦6", "♥8", "♠4", "♥4", "♦4", "♣4", "♦9", "♦10", "♦J", "♠3"],
                ["♠9", "♣10"],
                ["♥9", "♣J"],
                ["♠5", "♥5", "♣K", "♦Q"]
            ],
            opening: [{
                seat: 3,
                op: "play",
                cards: ["♠5", "♥5"]
            }]
        },
        steps: [{
            prompt: "相手が5を2枚出しました。6を2枚選んで出しましょう。",
            action: {
                op: "play",
                cards: ["♣6", "♦6"]
            },
            feedback: "よくできました！場札と同じ枚数で、より強い数字を出せます。",
            after: [{
                seat: 1,
                op: "pass"
            }, {
                seat: 2,
                op: "pass"
            }, {
                seat: 3,
                op: "pass"
            }]
        }, {
            prompt: "全員がパスし、場が流れました。♥8を出して8切りを体験しましょう。",
            action: {
                op: "play",
                cards: ["♥8"]
            },
            feedback: "8切り！場がすぐに流れ、続けて自分から出せます。"
        }, {
            prompt: "次は数字の4を4枚まとめて出しましょう。",
            action: {
                op: "play",
                cards: ["♠4", "♥4", "♦4", "♣4"]
            },
            feedback: "革命！数字の強さが逆になりました。盤面の色も変わります。",
            after: [{
                seat: 1,
                op: "pass"
            }, {
                seat: 2,
                op: "pass"
            }, {
                seat: 3,
                op: "pass"
            }]
        }, {
            prompt: "場が空きました。同じマークの♦9・♦10・♦Jを選んで階段出ししましょう。",
            action: {
                op: "play",
                cards: ["♦9", "♦10", "♦J"]
            },
            feedback: "階段出し成功！同じマークで連続する3枚以上をまとめて出せます。",
            after: [{
                seat: 1,
                op: "pass"
            }, {
                seat: 2,
                op: "pass"
            }, {
                seat: 3,
                op: "pass"
            }]
        }, {
            prompt: "最後に♠3を出して上がりましょう。",
            action: {
                op: "play",
                cards: ["♠3"]
            },
            feedback: "おめでとう！手札を使い切って1位になりました。残りの対戦者も最後まで進行します。",
            after: [{
                op: "finishCPU"
            }]
        }]
    }, {
        id: "seven",
        seed: 28103,
        title: "7並べ",
        intro: "終盤の固定盤面から、隣接する札とA↔Kトンネルを体験します。",
        initial: {
            hands: [
                ["♠6", "♥K", "♠5"],
                ["♥8", "♥J", "♣A", "♦A"],
                ["♥9", "♥Q", "♣2", "♦2"],
                ["♥10", "♣3", "♣4", "♦3"]
            ],
            tunnel: true
        },
        steps: [{
            prompt: "♠7の隣に♠6を置きましょう。",
            action: {
                op: "play",
                cards: ["♠6"]
            },
            feedback: "よくできました！同じマークの場札の隣に、数字を1つずつつなぎます。",
            after: [{
                seat: 1,
                op: "play",
                cards: ["♥8"]
            }, {
                seat: 2,
                op: "play",
                cards: ["♥9"]
            }, {
                seat: 3,
                op: "play",
                cards: ["♥10"]
            }]
        }, {
            prompt: "♥Qはまだありませんが、♥Aが置かれています。A↔Kトンネルで♥Kを置いてください。",
            action: {
                op: "play",
                cards: ["♥K"]
            },
            feedback: "トンネル成功！このルールではAとKも隣り合います。",
            after: [{
                seat: 1,
                op: "play",
                cards: ["♥J"]
            }, {
                seat: 2,
                op: "play",
                cards: ["♥Q"]
            }, {
                seat: 3,
                op: "play",
                cards: ["♣4"]
            }]
        }, {
            prompt: "まだ出せる札がありますが、パスの操作も一度練習しましょう。「パス」を押してください。",
            action: {
                op: "pass"
            },
            feedback: "パスを1回消費して手番を渡しました。回数を使い切ると脱落するため、使いどころが大切です。",
            after: [{
                seat: 1,
                op: "play",
                cards: ["♦A"]
            }, {
                seat: 2,
                op: "play",
                cards: ["♦2"]
            }, {
                seat: 3,
                op: "play",
                cards: ["♦3"]
            }]
        }, {
            prompt: "最後の♠5を置いて上がりましょう。",
            action: {
                op: "play",
                cards: ["♠5"]
            },
            feedback: "おめでとう！手札が0枚になり、1位で上がりました。パス回数を意識しながら置いていきましょう。",
            after: [{
                seat: 1,
                op: "play",
                cards: ["♣A"]
            }, {
                seat: 2,
                op: "play",
                cards: ["♣2"]
            }]
        }]
    }, {
        id: "bridge",
        seed: 28104,
        title: "セブンブリッジ",
        intro: "7枚の固定手札から2手番を遊びます。引く、組の公開、捨て札、付け札を順に練習します。",
        initial: {
            hands: [
                ["♠7", "♥4", "♦4", "♣4", "♠8", "♠9", "♥K"],
                ["♠A", "♠3", "♠4", "♠5", "♠6", "♥A", "♥3"],
                ["♥5", "♥6", "♥7", "♥8", "♥9", "♥10", "♥J"],
                ["♣A", "♣3", "♣5", "♣6", "♣7", "♣8", "♣9"]
            ],
            stock: ["♠10", "♠2", "♥2", "♦2", "♠J"]
        },
        steps: [{
            prompt: "自分の手番が始まりました。山札から1枚引きましょう。",
            action: {
                op: "draw"
            },
            feedback: "よくできました！♠10を引き、8枚になりました。山札を引いてから組を作れます。"
        }, {
            prompt: "単独で公開できる♠7を選んで公開しましょう。",
            action: {
                op: "meld",
                cards: ["♠7"]
            },
            feedback: "7は1枚でも公開できる特別な数字です。"
        }, {
            prompt: "♠8・♠9・♠10を選んで公開しましょう。",
            action: {
                op: "meld",
                cards: ["♠8", "♠9", "♠10"]
            },
            feedback: "同じマークの連番3枚が階段の組になります。"
        }, {
            prompt: "組にしづらい♥Kを選んで捨てましょう。",
            action: {
                op: "drop",
                cards: ["♥K"]
            },
            feedback: "よくできました！捨て札で手番を終え、順番にCPUが引いて捨てます。",
            after: [{
                seat: 1,
                op: "draw"
            }, {
                seat: 1,
                op: "drop",
                cards: ["♠2"]
            }, {
                seat: 2,
                op: "draw"
            }, {
                seat: 2,
                op: "drop",
                cards: ["♥2"]
            }, {
                seat: 3,
                op: "draw"
            }, {
                seat: 3,
                op: "drop",
                cards: ["♦2"]
            }]
        }, {
            prompt: "再び自分の手番。山札から引いてください。",
            action: {
                op: "draw"
            },
            feedback: "♠Jを引きました。先ほどの公開組につなげられそうです。"
        }, {
            prompt: "♠Jを選び、公開している♠8・9・10の組に付けましょう。",
            action: {
                op: "attach",
                cards: ["♠J"],
                owner: 0,
                index: 1
            },
            feedback: "付け札成功！公開済みの組に札を追加できます。"
        }, {
            prompt: "残りの♥4・♦4・♣4をまとめて公開しましょう。",
            action: {
                op: "meld",
                cards: ["♥4", "♦4", "♣4"]
            },
            feedback: "おめでとう！同じ数字3枚の組で手札がなくなり、上がりました。"
        }]
    }, {
        id: "snack",
        seed: 28105,
        title: "おやつ取り合い",
        intro: "7局すべて固定配牌。距離、同じマーク、取り合い、配当の持ち越しを実際に体験します。",
        initial: {
            hands: [
                ["♥7", "♦5", "♣10", "♥4", "♠K", "♣2", "♥A"],
                ["♣9", "♣5", "♠10", "♥2", "♦Q", "♣3", "♦A"],
                ["♦3", "♥6", "♥10", "♦8", "♥J", "♠4", "♠2"]
            ],
            targets: ["♥8", "♠5", "♦10", "♣4", "♥K", "♦2", "♠A"],
            rewards: [3, 2, 4, 5, 1, 2, 4]
        },
        steps: [{
            prompt: "目標は♥8。同じマークで距離1の♥7を選びましょう。",
            action: {
                op: "choose",
                cards: ["♥7"]
            },
            after: [{
                seat: 1,
                op: "choose",
                cards: ["♣9"]
            }, {
                seat: 2,
                op: "choose",
                cards: ["♦3"]
            }],
            feedback: "距離が同じなら目標と同じマークが優先され、勝てば追加1点です。"
        }, {
            prompt: "目標は♠5。♦5でぴったりを狙ってみましょう。",
            action: {
                op: "choose",
                cards: ["♦5"]
            },
            after: [{
                seat: 1,
                op: "choose",
                cards: ["♣5"]
            }, {
                seat: 2,
                op: "choose",
                cards: ["♥6"]
            }],
            feedback: "同じ数字が重なると取り合いになり、5を出した2人は勝利候補から外れます。"
        }, {
            prompt: "目標は♦10。♣10を出して、全員が同じ数字になった場合を見てみましょう。",
            action: {
                op: "choose",
                cards: ["♣10"]
            },
            after: [{
                seat: 1,
                op: "choose",
                cards: ["♠10"]
            }, {
                seat: 2,
                op: "choose",
                cards: ["♥10"]
            }],
            feedback: "全員が取り合い！勝者なしなのでおやつは次局に持ち越されます。"
        }, {
            prompt: "目標は♣4。♥4を選び、持ち越しのおやつを狙いましょう。",
            action: {
                op: "choose",
                cards: ["♥4"]
            },
            after: [{
                seat: 1,
                op: "choose",
                cards: ["♥2"]
            }, {
                seat: 2,
                op: "choose",
                cards: ["♦8"]
            }],
            feedback: "ぴったりの4で勝ちました。持ち越し分と基本配当をまとめて獲得します。"
        }, {
            prompt: "目標は♥K。♠Kを出してみましょう。",
            action: {
                op: "choose",
                cards: ["♠K"]
            },
            after: [{
                seat: 1,
                op: "choose",
                cards: ["♦Q"]
            }, {
                seat: 2,
                op: "choose",
                cards: ["♥J"]
            }],
            feedback: "数字が一致すれば、違うマークでも距離0で有利です。"
        }, {
            prompt: "目標は♦2。♣2を選びましょう。",
            action: {
                op: "choose",
                cards: ["♣2"]
            },
            after: [{
                seat: 1,
                op: "choose",
                cards: ["♣3"]
            }, {
                seat: 2,
                op: "choose",
                cards: ["♠4"]
            }],
            feedback: "残り1局です。手持ちの札は使うたびに減っていきます。"
        }, {
            prompt: "最後の♥Aを出して最終局を終えましょう。",
            action: {
                op: "choose",
                cards: ["♥A"]
            },
            after: [{
                seat: 1,
                op: "choose",
                cards: ["♦A"]
            }, {
                seat: 2,
                op: "choose",
                cards: ["♠2"]
            }],
            feedback: "全7局終了！合計のおやつ点で総合順位が決まります。"
        }]
    }, {
        id: "sweets",
        seed: 28106,
        title: "彩菓つなぎ",
        intro: "終盤の固定手札から、味・数字合わせ、お休み、あと1枚宣言、上がりを体験します。",
        initial: {
            hands: [
                ["柚子5", "柚子お休み", "抹茶2"],
                ["柚子3", "苺6", "苺1", "葡萄5"],
                ["柚子4", "彩替え", "葡萄3", "苺5"]
            ],
            top: "葡萄6",
            stock: ["葡萄5"]
        },
        steps: [{
            prompt: "場札は葡萄6。出せる札がないので、山札から1枚引いてみましょう。",
            action: {
                op: "draw"
            },
            feedback: "葡萄5を引きました。今引いた札は味が同じなので、そのまま出せます。"
        }, {
            prompt: "引いた葡萄5を選び、場に出しましょう。",
            action: {
                op: "play",
                cards: ["葡萄5"]
            },
            feedback: "よくできました！山札から引いた札を出して手番を渡しました。",
            after: [{
                seat: 1,
                op: "play",
                cards: ["葡萄5"]
            }, {
                seat: 2,
                op: "play",
                cards: ["苺5"]
            }]
        }, {
            prompt: "場札は苺5。数字5が同じ柚子5を出して、味を変えましょう。",
            action: {
                op: "play",
                cards: ["柚子5"]
            },
            feedback: "数字が同じなら別の味でも出せます。次は柚子の札をつなげられます。",
            after: [{
                seat: 1,
                op: "play",
                cards: ["柚子3"]
            }, {
                seat: 2,
                op: "play",
                cards: ["柚子4"]
            }]
        }, {
            prompt: "柚子のお休みを選び、残り1枚になるので「あと1枚！」にもチェックして出しましょう。",
            action: {
                op: "play",
                cards: ["柚子お休み"],
                declared: true
            },
            feedback: "お休みで次の相手の番が飛びました。宣言したので追加ドローもありません。",
            after: [{
                seat: 2,
                op: "play",
                cards: ["彩替え"],
                color: "matcha",
                declared: true
            }]
        }, {
            prompt: "相手が彩替えで抹茶を指定しました。最後の抹茶2を出しましょう。",
            action: {
                op: "play",
                cards: ["抹茶2"]
            },
            feedback: "おめでとう！手札が0枚になり、局勝利です。"
        }]
    }]
};
// 基本操作はそのまま残し、固有能力だけを重点的に学ぶ固定シナリオを追加。
LIVE_TUTORIALS.skillGames = [{
    id: "poker",
    seed: 29001,
    title: "5枚ポーカー",
    intro: "山札の先読みで役を作り、相手の敗北時ボーナスまで確認。1局完走。",
    skillName: "幻術・先読み",
    skillIcon: "meimei",
    skillType: "任意発動",
    skills: true,
    names: ["美美", "吐宝鼠", "四不像", "兔爷"],
    initial: {
        hands: [
            ["♠A", "♥A", "♣A", "♦4", "♣9"],
            ["♠2", "♥2", "♣5", "♦6", "♣J"],
            ["♠3", "♥3", "♠8", "♦8", "♦Q"],
            ["♥4", "♥5", "♥6", "♥9", "♥Q"]
        ],
        stock: ["♦K", "♣K", "♦7"]
    },
    steps: [{
        prompt: "美美の能力を練習します。参加料1点で勝負を始めましょう。",
        action: {
            op: "bet",
            amount: 1
        },
        feedback: "交換前にだけ山札を先読みできます。"
    }, {
        prompt: "「幻術で山札を見る」を押しましょう。",
        action: {
            op: "skill"
        },
        feedback: "先読み成功！ 次に引く3枚（♦K、♣K、♦7）が実際に表示されました。必要な2枚が分かったので、交換に活かせます。"
    }, {
        prompt: "♦4と♣9を選び、交換しましょう。",
        action: {
            op: "exchange",
            cards: ["♦4", "♣9"]
        },
        feedback: "予測どおりKが2枚！ フルハウスができました。",
        after: [{
            seat: 1,
            op: "exchange",
            cards: ["♣5"]
        }, {
            op: "pokerReady"
        }]
    }, {
        prompt: "カードを公開し、役の結果を確かめましょう。",
        action: {
            op: "reveal"
        },
        feedback: "先読みを利用した交換で勝利できました。無闇に交換せず、必要な枚数だけを選ぶのがポイントです。相手の吐宝鼠は「摩尼宝珠」で敗北してもおやつ+1点。勝者以外の得点も固有能力で変わります。"
    }]
}, {
    id: "df",
    seed: 29002,
    title: "大富豪",
    intro: "自分の強弱反転と相手のペア割り込みを体験し、全員の順位を確定。",
    skillName: "月宮の抜け道",
    skillIcon: "tuye",
    skillType: "任意発動",
    skills: true,
    names: ["兔爷", "核桃", "福仔", "四不像"],
    initial: {
        hands: [
            ["♠3", "♠A", "♦A"],
            ["♥5", "♦5", "♥6"],
            ["♠5", "♠6"],
            ["♣9", "♣10", "♦Q"]
        ],
        opening: [{
            seat: 3,
            op: "play",
            cards: ["♣9"]
        }]
    },
    steps: [{
        prompt: "場は9です。3は通常なら出せません。兔爷の「月宮の抜け道」を押しましょう。",
        action: {
            op: "skill"
        },
        feedback: "能力発動！ 自分の次の出札だけカードの強さが逆になります。場全体の革命とは違い、他の相手には影響しません。"
    }, {
        prompt: "強弱が逆転している間に♠3を選び、出しましょう。",
        action: {
            op: "play",
            cards: ["♠3"]
        },
        feedback: "3で9を突破しました！ 出札・パスで効果が解除されるので、苦しい場面で使うのが効果的です。",
        after: [{
            seat: 1,
            op: "skill",
            cards: ["♥5", "♦5"]
        }, {
            seat: 2,
            op: "pass"
        }, {
            seat: 3,
            op: "pass"
        }],
        opponentFeedback: "核桃が「双尾の連携」を発動！ 本来は単体の場にペアを出せませんが、強い5のペアで対抗しました。場が2枚になったので、こちらもペアで応戦しましょう。"
    }, {
        prompt: "核桃を上回るAが2枚あります。♠Aと♦Aを出しましょう。",
        action: {
            op: "play",
            cards: ["♠A", "♦A"]
        },
        feedback: "1位で上がりました！ 相手の能力で場札が変わっても、残したペアで対抗できました。残りの神獣も最後まで対戦します。",
        after: [{
            op: "finishCPU"
        }],
        opponentFeedback: "全員の順位が確定しました。能力を発動するだけではなく、その後に出す札まで考えておくと上がりやすくなります。"
    }]
}, {
    id: "seven",
    seed: 29003,
    title: "7並べ",
    intro: "飛び越し配置と相手の同数字の追加配置を体験。全員の順位まで進みます。",
    skillName: "邪祟の吞噬",
    skillIcon: "bixie",
    skillType: "任意発動",
    skills: true,
    bonds: true,
    names: ["辟邪", "核桃", "美美", "福仔"],
    initial: {
        hands: [
            ["♠5", "♠6", "♠4"],
            ["♥8", "♦8", "♥J", "♦J", "♣K", "♦K"],
            ["♥9", "♥Q", "♣A", "♣2", "♠K", "♦A"],
            ["♥10", "♦3", "♣3", "♣4"]
        ]
    },
    steps: [{
        prompt: "♠5は両隣（4・6）が空白なので、通常は置けません。♠5を選び「邪祟の吞噬」を押してください。",
        action: {
            op: "skill",
            cards: ["♠5"]
        },
        feedback: "飛び越し配置成功！ 6の空白を残し、5を置くことができました。ここから4側にもつなげられます。",
        after: [{
            seat: 1,
            op: "play",
            cards: ["♥8"]
        }, {
            seat: 2,
            op: "play",
            cards: ["♥9"]
        }, {
            seat: 3,
            op: "play",
            cards: ["♥10"]
        }],
        opponentFeedback: "核桃の「双尾の同調」が自動発動！ ♥8を置いた直後、置ける別マークの♦8も同時に配置しました。さらに核桃と美美の連携「双尾と幻狐」が発動し、合法札をもう1枚追加配置しました。固有能力と連携能力は別々に発動します。"
    }, {
        prompt: "今度は♠4を普通に置きましょう。",
        action: {
            op: "play",
            cards: ["♠4"]
        },
        feedback: "成功！ 飛び越しで作った新しい起点を利用できました。任意の行動なので、詰まりを崩すために温存しましょう。",
        after: [{
            seat: 1,
            op: "play",
            cards: ["♥J"]
        }, {
            seat: 2,
            op: "play",
            cards: ["♥Q"]
        }, {
            seat: 3,
            op: "play",
            cards: ["♦3"]
        }]
    }, {
        prompt: "最後の♠6は、5と7の隣にあります。置いて上がりましょう。",
        action: {
            op: "play",
            cards: ["♠6"]
        },
        feedback: "手札を使い切りました！ 辟邪が詰まりを解消して1位で上がりました！残りの対戦も進めます。",
        after: [{
            op: "finishCPU"
        }],
        opponentFeedback: "全員の順位が確定しました。飛び越し配置は自分の手札のつながりを作るために使うと効果的です。"
    }]
}, {
    id: "bridge",
    seed: 29004,
    title: "セブンブリッジ",
    intro: "山札から選ぶ能力と相手の交換能力を見て、手札をすべて公開して上がる。",
    skillName: "招財の引き寄せ",
    skillIcon: "tianlu",
    skillType: "任意発動・選択",
    skills: true,
    names: ["天禄", "福仔", "四不像", "兔爷"],
    initial: {
        hands: [
            ["♠7", "♥4", "♦4", "♣4", "♠8", "♠9", "♥K"],
            ["♠A", "♠3", "♠4", "♠5", "♠6", "♥A", "♥3"],
            ["♥5", "♥6", "♥7", "♥8", "♥9", "♥10", "♥J"],
            ["♣A", "♣3", "♣5", "♣6", "♣7", "♣8", "♣9"]
        ],
        stock: ["♠2", "♠10", "♦2", "♠J", "♦3", "♦5", "♦7"]
    },
    steps: [{
        prompt: "山札を普通に引かず「招財の引き寄せ」を押し、候補の♠10を選びましょう。",
        action: {
            op: "skill",
            choice: 1
        },
        feedback: "選んだ♠10を手札に加えました！ 選ばなかった札は山札の底へ。必要な札を判断して選ぶのがポイントです。"
    }, {
        prompt: "♠8・♠9・♠10で連番の組を公開しましょう。",
        action: {
            op: "meld",
            cards: ["♠8", "♠9", "♠10"]
        },
        feedback: "能力で引いた札をそのまま組の完成に活かせました。"
    }, {
        prompt: "残りの札は次の手番で公開するため、不要な♥Kを捨てましょう。",
        action: {
            op: "drop",
            cards: ["♥K"]
        },
        feedback: "手番終了です。次は相手が札を引いて、手札を整えます。",
        after: [{
            seat: 1,
            op: "draw"
        }, {
            seat: 1,
            op: "skill",
            cards: ["♥3"]
        }, {
            seat: 1,
            op: "drop",
            cards: ["♦2"]
        }, {
            seat: 2,
            op: "draw"
        }, {
            seat: 2,
            op: "drop",
            cards: ["♦3"]
        }, {
            seat: 3,
            op: "draw"
        }, {
            seat: 3,
            op: "drop",
            cards: ["♦5"]
        }],
        opponentFeedback: "福仔の「豊穣の種」発動！ 手札6枚以上のため、引いた後で不要な札を1枚捨てて山札から1枚引き直しました。相手も札を交換して組を作りやすくできます。"
    }, {
        prompt: "自分の手番です。山札から1枚引きましょう。",
        action: {
            op: "draw"
        },
        feedback: "♦7を引きました。7は単独で公開できるので、この手番で上がれそうです。"
    }, {
        prompt: "♠7を選んで公開しましょう。",
        action: {
            op: "meld",
            cards: ["♠7"]
        },
        feedback: "7は1枚でも公開できます。"
    }, {
        prompt: "引いた♦7も単独で公開しましょう。",
        action: {
            op: "meld",
            cards: ["♦7"]
        },
        feedback: "残りは数字4の3枚だけです。"
    }, {
        prompt: "♥4・♦4・♣4を公開して上がりましょう。",
        action: {
            op: "meld",
            cards: ["♥4", "♦4", "♣4"]
        },
        feedback: "おめでとう！ 手札をすべて組にして勝利しました。山札選択で完成した連番が、勝利につながりました。"
    }]
}, {
    id: "snack",
    seed: 29005,
    title: "おやつ取り合い",
    intro: "全7局で自分の勝敗ボーナス、兔爷の連敗救済、四不像のサービスを体験。",
    skillName: "招財のひとくち",
    skillIcon: "tianlu",
    skillType: "条件・自動発動",
    skills: true,
    names: ["天禄", "兔爷", "四不像"],
    initial: {
        hands: [
            ["♥7", "♦5", "♣10", "♥4", "♠K", "♣2", "♥A"],
            ["♣9", "♣5", "♠10", "♥2", "♦Q", "♣3", "♦A"],
            ["♦3", "♥6", "♥10", "♦8", "♥J", "♠4", "♠2"]
        ],
        targets: ["♥8", "♠5", "♦10", "♣4", "♥K", "♦2", "♠A"],
        rewards: [3, 2, 4, 5, 1, 2, 4]
    },
    steps: [{
        prompt: "天禄には勝つとボーナスが発生する能力があります。目標♥8に♥7を出しましょう。",
        action: {
            op: "choose",
            cards: ["♥7"]
        },
        after: [{
            seat: 1,
            op: "choose",
            cards: ["♣9"]
        }, {
            seat: 2,
            op: "choose",
            cards: ["♦3"]
        }],
        feedback: "勝利！ 基本配当3点、同じマークの追加1点に、3人戦の固有能力+3点が加わりました。ボタンを押さなくても自動発動します。"
    }, {
        prompt: "次は取り合いで負ける場合を体験します。目標♠5に♦5を出しましょう。",
        action: {
            op: "choose",
            cards: ["♦5"]
        },
        after: [{
            seat: 1,
            op: "choose",
            cards: ["♣5"]
        }, {
            seat: 2,
            op: "choose",
            cards: ["♥6"]
        }],
        feedback: "取り合いで敗北しましたが、連敗1回目なのでおやつは減りません。2連敗目から1点ずつ消費するので、勝負どころが重要です。兔爷は2連敗になり「月からの差し入れ」で+3点。負けが続く相手も能力で追いついてきます。"
    }]
}, {
    id: "sweets",
    seed: 29006,
    title: "彩菓つなぎ",
    intro: "不要な数字札を食べ、相手のお休み無効化を見て上がりまで進む。",
    skillName: "食いしん坊のひと口",
    skillIcon: "tianlu",
    skillType: "任意・各自手番",
    skills: true,
    names: ["天禄", "福仔", "兔爷"],
    initial: {
        hands: [
            ["柚子5", "柚子お休み", "抹茶2", "苺1", "葡萄3"],
            ["柚子3", "苺6", "苺4", "柚子6"],
            ["柚子4", "彩替え", "葡萄6", "苺2"]
        ],
        top: "苺5"
    },
    steps: [{
        prompt: "手札が5枚ある天禄は、数字0〜2を1枚食べられます。抹茶2を選択して「固有能力を使う」を押し、発動を確定しましょう。",
        action: {
            op: "skill",
            cards: ["抹茶2"]
        },
        feedback: "抹茶2は山札の底へ移動し、手札が4枚になりました。場札には出していないので、自分の手番はまだ続きます。"
    }, {
        prompt: "場札の苺5と同じ数字、柚子5を通常通り出しましょう。",
        action: {
            op: "play",
            cards: ["柚子5"]
        },
        feedback: "1回の手番で固有能力と通常出札を使い、2枚減らせました。手札が5枚以上という発動条件にも注意しましょう。",
        after: [{
            seat: 1,
            op: "play",
            cards: ["柚子3"]
        }, {
            seat: 2,
            op: "play",
            cards: ["柚子4"]
        }]
    }, {
        prompt: "次は柚子のお休みを出して、福仔の手番を飛ばそうとしてみましょう。",
        action: {
            op: "play",
            cards: ["柚子お休み"]
        },
        feedback: "福仔が「豊穣のお守り」を自動発動！ お休みを無効にしたため、福仔はそのまま自分の手番で行動できます。",
        after: [{
            seat: 1,
            op: "play",
            cards: ["柚子6"]
        }, {
            seat: 2,
            op: "play",
            cards: ["彩替え"],
            color: "berry"
        }],
        opponentFeedback: "福仔が実際に柚子6を出し、兔爷の彩替えで場の味が苺になりました。妨害を防ぐ能力を持つ相手には、通常の数字合わせも活用しましょう。"
    }, {
        prompt: "苺1を選び、残り1枚になるため「あと1枚！」にチェックして出しましょう。",
        action: {
            op: "play",
            cards: ["苺1"],
            declared: true
        },
        feedback: "あと1枚！ 宣言済みなのでペナルティはありません。",
        after: [{
            seat: 1,
            op: "play",
            cards: ["苺6"],
            declared: true
        }, {
            seat: 2,
            op: "play",
            cards: ["葡萄6"],
            declared: true
        }]
    }, {
        prompt: "兔爷が葡萄6を出しました。最後の葡萄3を出して上がりましょう。",
        action: {
            op: "play",
            cards: ["葡萄3"]
        },
        feedback: "おめでとう！ 手札が0枚になりました。能力による手札軽減と相手の妨害耐性の両方を体験し、局勝利です。"
    }]
}];
// おやつ取り合いは本番と同じ全7局。後半でも自動能力を確認する。
{
    const basic = LIVE_TUTORIALS.games.find(g => g.id === "snack"),
        lesson = LIVE_TUTORIALS.skillGames.find(g => g.id === "snack");
    const feedback = ["全員が取り合い、配当は持ち越しです。第3局終了時に四不像の「鹿人店のサービス」が発動し、本人+2点・最下位の他1体にも+1点。", "持ち越しも含む配当に天禄の勝利ボーナス+3点が加わりました。能力は序盤だけではなく条件を満たすたびに発動します。", "数字が一致して勝利！ 天禄の勝利ボーナスも再び加わりました。", "第6局終了時にも四不像のサービスが発動！ 後半も本人+2点、最下位の他1体+1点を獲得します。", "全7局終了！ 最後の取り合いでは連敗状況によって敗北時の能力が発動します。総合順位で勝負が決まります。"];
    lesson.steps.push(...basic.steps.slice(2).map((s, i) => ({
        ...s,
        feedback: feedback[i]
    })));
}
// 既存の本番連携を固定シナリオで体験する。
{
    const get = id => LIVE_TUTORIALS.skillGames.find(g => g.id === id);
    for (const g of LIVE_TUTORIALS.skillGames) g.bonds = true;
    const p = get('poker');
    p.steps.at(-1).feedback += ' 四不像と兔爷の「鹿人店のおもてなし」も発動。双方が敗北したため各1点を獲得します。';
    const d = get('df');
    d.names[3] = '美美';
    d.steps[1].opponentFeedback += ' 核桃と美美の「双尾と幻狐」により第1局の固有能力回数も増えています。';
    const b = get('bridge');
    b.names[3] = '吐宝鼠';
    b.initial.hands[0].push('♣2');
    b.steps.at(-1).feedback += ' 連携による追加捨て札も上がりにつながりました。';
    // 最後の組の公開前に連携を発動させるため、連番に♦を使用する。
    b.initial.hands[0] = ['♠7', '♥4', '♦4', '♣4', '♦8', '♦9', '♥K', '♣2'];
    b.initial.stock[1] = '♦10';
    b.steps[0].prompt = b.steps[0].prompt.replace('♠10', '♦10');
    b.steps[0].feedback = b.steps[0].feedback.replace('♠10', '♦10');
    b.steps[1].prompt = b.steps[1].prompt.replace('♠8・♠9・♠10', '♦8・♦9・♦10');
    b.steps[1].action.cards = ['♦8', '♦9', '♦10'];
    b.steps[1].feedback += ' 招財宝珠で不要札を追加で捨てました。';
    b.steps[2].prompt = b.steps[2].prompt.replace('♥K', '♣2');
    b.steps[2].action.cards = ['♣2'];
    const n = get('snack');
    n.steps[0].feedback += ' 兔爷と四不像が取り合いなしで双方敗北すると「鹿人店のおもてなし」で各1点を獲得します。';
    const c = get('sweets');
    c.names[2] = '核桃';
    c.steps.at(-1).feedback += ' 福仔と核桃の「小さな友の絆」が発動。同じ数字を出していたため双方に1点が加わります。';
    c.steps[2].opponentFeedback = c.steps[2].opponentFeedback.replace('兔爷', '核桃');
    c.steps.at(-1).prompt = c.steps.at(-1).prompt.replace('兔爷', '核桃');
}