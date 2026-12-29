(() => {
    'use strict';
    const ids = ['poker', 'df', 'seven', 'bridge', 'snack', 'sweets'],
        labels = ['扱いやすさ', '安定性', '固有能力の貢献度', '発動しやすさ'],
        weights = [
            [40, 25, 15, 20],
            [15, 25, 45, 15]
        ],
        el = id => document.getElementById(id),
        clamp = x => Math.max(0, Math.min(1, x)),
        pct = x => (100 * x).toFixed(1) + '%',
        tier = x => x >= 90 ? 'S' : x >= 80 ? 'A' : x >= 70 ? 'B' : x >= 60 ? 'C' : 'D';
    const win = a => a.wins / a.n,
        rank = a => a.rank / a.n,
        quality = (a, m) => 1 - (rank(a) - 1) / (m - 1),
        gain = (a, b, m) => (win(a) - win(b) + quality(a, m) - quality(b, m)) / 2,
        contribution = g => clamp(.5 + g),
        fmt = x => x.toFixed(1),
        pp = x => fmt(x * 100) + 'pt';
    el('tier-game').innerHTML = games.map((g, i) => `<option value="${i}">${g[0]}</option>`).join('');

    function ease(sk) {
        const s = sk.desc;
        return /リスク|失敗|失う|敗北時|減点/.test(s) ? 4 : /選択|選ぶ|指定/.test(s) ? 6 : /任意/.test(s) ? 8 : 10
    }

    function render() {
        const j = +el('tier-game').value,
            id = ids[j],
            d = WIKI_TIER_DATA[id],
            mode = +el('tier-mode').value,
            bond = mode === 2,
            m = d.max;
        const rows = bond ? BOND_PAIRS.map(p => {
            const q = d.pairs[p.id],
                a = q.on,
                b = q.off,
                gs = a.members.map((v, i) => gain(v, b.members[i], m)),
                g = (gs[0] + gs[1]) / 2,
                values = [50 * contribution(g), 30 * a.hit / a.n, 20 * contribution(Math.min(...gs))];
            return {
                name: p.names.join(' × '),
                names: p.names,
                title: p.title,
                desc: BOND_RULES[id][p.id],
                values,
                score: values.reduce((x, y) => x + y, 0),
                w: a.members.reduce((s, v) => s + win(v), 0) / 2,
                off: b.members.reduce((s, v) => s + win(v), 0) / 2,
                rank: a.members.reduce((s, v) => s + rank(v), 0) / 2,
                hit: a.hit / a.n,
                n: a.n,
                offn: b.n,
                reasons: [`平均成績改善 ${pp(g)}`, `発動 ${a.hit}/${a.n} 試合`, `各人の成績改善 ${gs.map(pp).join(' / ')}（小さい方を採用）`]
            }
        }) : CHARACTER_CONFIG.map(c => {
            const a = d.on[c.name],
                b = d.off[c.name],
                sk = games[j][1][c.name],
                g = gain(a, b, m),
                e = ease(sk),
                st = .7 * quality(a, m) + .3 * (1 - a.last / a.n),
                v = [e / 10, st, contribution(g), a.hit / a.n],
                values = v.map((x, i) => x * weights[mode][i]);
            return {
                name: c.name,
                names: [c.name],
                title: sk.name,
                desc: sk.desc,
                values,
                score: values.reduce((x, y) => x + y, 0),
                w: win(a),
                off: win(b),
                rank: rank(a),
                hit: a.hit / a.n,
                n: a.n,
                offn: b.n,
                reasons: [`説明文の語句による推定 ${e}/10（実操作の評価ではない）`, `平均順位 ${fmt(rank(a))}、最下位率 ${pct(a.last/a.n)}`, `首位率差 ${pp(win(a)-win(b))}、正規化順位改善 ${pp(quality(a,m)-quality(b,m))}`, `発動 ${a.hit}/${a.n} 試合`]
            };
        });
        const sort = el('tier-sort').value;
        rows.sort((a, b) => sort === 'win' ? b.w - a.w : sort === 'rank' ? a.rank - b.rank : sort === 'delta' ? (b.w - b.off) - (a.w - a.off) : b.score - a.score);
        const icon = (r, i) => `<button class="tier-icon" data-row="${i}" title="${esc(r.name)} ${fmt(r.score)}点">${r.names.map(n=>`<img src="assets/icons/${esc(CHARACTER_CONFIG.find(c=>c.name===n).icon)}.webp" alt="">`).join('')}<span>${esc(r.name)}</span></button>`;
        el('tier-bands').innerHTML = ['S', 'A', 'B', 'C', 'D'].map(t => `<div class="tier-band"><strong class="tier-${t}">${t}</strong><div>${rows.map((r,i)=>tier(r.score)===t?icon(r,i):'').join('')||'該当なし'}</div></div>`).join('');
        el('tier-table').innerHTML = '<table><thead><tr><th>対象</th><th>点数</th><th>Tier</th><th>首位率ON</th><th>OFF</th><th>平均順位</th><th>発動試合率</th><th>試合数 ON/OFF</th></tr></thead><tbody>' + rows.map((r, i) => `<tr><td>${icon(r,i)}</td><td>${fmt(r.score)}</td><td>${tier(r.score)}</td><td>${pct(r.w)}</td><td>${pct(r.off)}</td><td>${fmt(r.rank)}</td><td>${pct(r.hit)}</td><td>${r.n}/${r.offn}</td></tr>`).join('') + '</tbody></table>';
        const ls = bond ? ['連携効果の貢献度', '発動しやすさ', '双方への恩恵'] : labels,
            ws = bond ? [50, 30, 20] : weights[mode];

        function detail(r) {
            el('tier-detail').innerHTML = `<h3>${esc(r.name)} — ${tier(r.score)} / ${fmt(r.score)}点</h3><p>${esc(r.title)}：${esc(r.desc)}</p><table>${ls.map((l,i)=>`<tr><th>${l}</th><td>${fmt(r.values[i])} / ${ws[i]}</td><td>${esc(r.reasons[i])}</td></tr>`).join('')}</table>${bond?'':`<p>${esc(wikiDetail(j,r.name,games[j][1][r.name]).tip)}</p>`}`;
        }
        for (const b of document.querySelectorAll('#tier-panel button[data-row]')) b.onclick = () => {
            detail(rows[+b.dataset.row]);
            el('tier-detail').scrollIntoView({
                block: 'nearest'
            })
        };
        detail(rows[0]);
        el('tier-method').innerHTML = '<p>全項目を固定配点で100点換算。S≥90、A≥80、B≥70、C≥60、その他D。丸め前で判定。単体と連携は合算しない。</p><p>順位品質 Q=1−(平均順位−1)/(最大順位−1)。ブリッジは勝者1・その他2。安定性=0.7Q+0.3(1−最下位率)。成績改善 G=(首位率差+Qの差)/2。貢献度=配点×clip(0.5+G,0,1)。変化なしは配点の半分。双方への恩恵は各人のGの小さい方を使用。発動率=発動試合数/試合数。</p><p>扱いやすさは説明文の語句による暫定推定：リスク・失敗・失う・敗北時・減点=4、選択・選ぶ・指定=6、任意=8、その他=10。上から優先。CPU観測値は人間の強さを保証しない。</p><p>固定シード、座席を順次移動。単体は全員の固有能力ON/OFF、連携OFF。連携は固有能力ON、対象ペアのみON/OFF。他の連携を除外。少数標本のため順位は暫定。</p>';
    }
    for (const id of ['tier-game', 'tier-mode', 'tier-sort']) el(id).onchange = render;
    render();
})();