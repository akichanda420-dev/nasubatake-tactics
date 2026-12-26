'use strict';
// ストーリーの難易度を自動で確かめる。 node tools/story_sim.js [回数] [章(1〜6)] [大豊作だけなら1、ふつうだけなら0]
const { Story, CHAPTERS, storyMembers } = require('../story.js'), N = +process.argv[2] || 60, assert = require('assert');
const only = +process.argv[3] || 0, mode = process.argv[4];
const all = storyMembers(CHAPTERS.map(() => 1)); assert.equal(new Set(all).size, UNITS.length); assert.equal(all.length, UNITS.length);
const A = Object.keys(TRAITS).filter(t => TRAITS[t].bp.length === 3);
for (const hard of [0, 1]) CHAPTERS.forEach((C, ch) => {
  if ((only && only !== ch + 1) || (mode != null && +mode !== hard)) return;
  for (const t of [C.intro, C.pre, C.end]) for (const [w] of t) assert(!w || w === 'juke' || UNIT[w], w);
  let win = 0, T = 0, F = 0; const w = Array(5).fill(0), n = Array(5).fill(0);
  for (let i = 0; i < N; i++) {
    let G = new Story(null, { ch, hard, clear: hard ? CHAPTERS.map(() => 1) : CHAPTERS.map((_, k) => k < ch) }); const has = new Set(Object.keys(G.pool).filter(k => G.pool[k] > 0).concat(G.me.units.map(u => u.id), G.me.shop)); let guard = 0;
    while (!G.over) {
      assert(guard++ < 20); G.me.plan = [A[i % A.length], A[(i * 5 + 3) % A.length]]; if (i % 5 === 0) G = new Story(JSON.parse(JSON.stringify({ ...G, matches: null, merged: null }))); // 保存して読み直しても続く
      G.autoPick(G.me); G.ai(G.me); assert(G.board(G.me).length <= G.cap(G.me)); for (const u of G.me.units) assert(has.has(u.id) || G.pool[u.id] !== 0 || storyMembers(CHAPTERS.map((_, k) => k < ch || hard)).includes(u.id), u.id);
      const k = G.story.n; G.start(); const b = new Battle(G.matches[0].A, G.matches[0].B, G.matches[0].seed); b.run(); T += b.t; F++; const r = G.finish()[0]; n[k]++; if (r.win) w[k]++; assert(G.me.gold >= 0 && Object.values(G.pool).every(x => x >= 0));
    }
    if (G.win) win++;
  }
  console.log(`${hard ? '大豊作' : 'ふつう'} ${ch + 1}章 クリア率${(win / N * 100).toFixed(0)}% 各戦の勝率 ${w.map((x, i) => (x / Math.max(1, n[i]) * 100).toFixed(0)).join('/')} 平均${(F / N).toFixed(1)}戦 1戦${(T / F).toFixed(0)}秒`);
});
