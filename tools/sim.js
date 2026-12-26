'use strict';
// 画面なしで試合を回し、進行が止まらないこと・強さの偏りを確かめる。 node tools/sim.js [試合数]
const { Battle, Game } = require('../engine.js');
const N = +process.argv[2] || 20, rank = {}, st = {}; let rounds = 0, T = 0, long = 0, fights = 0, t0 = Date.now(), end = 0;
for (let g = 0; g < N; g++) {
  const G = new Game(), me = G.me; me.plan = AI_PLAN_PICK(g);
  let guard = 0;
  while (!me.rank && guard++ < 80) {
    G.autoPick(me);
    if (G.draft) { while (G.turn) G.draftAuto(); if (new Set(G.draft.list.map(o => o.by).filter(b => b != null)).size !== G.alive.length) throw Error('争奪戦で取れていない人がいる'); G.next(); continue; }
    G.ai(me);
    for (const p of G.alive) for (const u of G.board(p)) if (G.board(p).length > G.cap(p)) throw Error('人数超過');
    G.start(); const m = G.match(0), b = new Battle(m.A, m.B, m.seed); b.run(); fights++; T += b.t; if (b.t > 49) long++;
    if (G.stage > 2) for (const u of b.u) if (!u.d.creep) { const s = st[u.id] ||= { n: 0, w: 0, d: 0 }; s.n++; s.d += u.dmgOut / u.max; if (b.over.win === u.team) s.w++; }
    if (b.over.left.flat().some(u => !(u.hp > 0) || Number.isNaN(u.x))) throw Error('数値異常 ' + b.over.left.flat().map(u => u.id + u.hp));
    G.finish(); rounds++;
    if (Object.values(G.pool).some(n => n < 0)) throw Error('在庫がマイナス');
    if (G.players.some(p => p.gold < 0)) throw Error('お金がマイナス');
  }
  if (!me.rank) throw Error('試合が終わらない'); rank[me.rank] = (rank[me.rank] || 0) + 1; end += G.stage + G.round / 10;
}
function AI_PLAN_PICK(g) { const a = Object.keys(TRAITS).filter(t => TRAITS[t].bp.length === 3); return [a[g % a.length], a[(g * 5 + 3) % a.length]]; }
console.log(`${N}試合 / 平均${(rounds / N).toFixed(1)}戦 / 平均終了ステージ${(end / N).toFixed(1)} / 1戦平均${(T / fights).toFixed(1)}秒 / 時間切れ${long} / ${((Date.now() - t0) / N).toFixed(0)}ms毎試合`); console.log('順位', JSON.stringify(rank));
console.log(Object.entries(st).map(([k, s]) => [k, UNIT[k].cost, s.n, (s.w / s.n * 100).toFixed(0) + '%', (s.d / s.n).toFixed(2)]).sort((a, b) => parseInt(b[3]) - parseInt(a[3])).map(r => r.join('\t')).join('\n'));
