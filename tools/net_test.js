'use strict';
// サーバーを立てて、人間役3人が HTTP 越しに最後まで対戦する。不正な操作・切断・途中退出も試す。 node tools/net_test.js
const { spawn } = require('child_process'), http = require('http'), path = require('path'), PORT = +(process.argv[2] || 8799), CODE = 'testcode', assert = require('assert');
const srv = spawn(process.execPath, [path.join(__dirname, '../server.js'), '--port', PORT], { env: { ...process.env, NASU_FAST: '2500', NASU_CODE: CODE }, stdio: ['ignore', 'pipe', 'inherit'] });
const H = { Cookie: 'nasu=' + CODE }, wait = ms => new Promise(r => setTimeout(r, ms)), url = p => `http://127.0.0.1:${PORT}${p}`;
const post = async (o, h = H) => (await fetch(url('/api/act'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(o) })).json();
class Bot {
  constructor(n) { this.n = n; this.rounds = new Set(); this.fights = 0; }
  async join() { const r = await post({ t: 'join', name: this.n }); assert(r.ok, r.why); this.token = r.token; this.listen(); }
  listen() { this.req = http.get(url('/api/events?t=' + this.token), { headers: H }, res => { let b = ''; res.setEncoding('utf8'); res.on('data', d => { b += d; let i; while ((i = b.indexOf('\n\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 2); if (l.startsWith('data: ')) { this.st = JSON.parse(l.slice(6)); this.step().catch(e => { console.error(e); process.exit(1); }); } } }); res.on('error', () => { }); }); this.req.on('error', () => { }); }
  act(t, a) { return post({ t, a, token: this.token }); }
  get me() { return this.st.G.players[this.st.G.mi]; }
  async step() {
    const s = this.st; if (!s.G || this.busy || this.me.hp <= 0) return; this.busy = true;
    for (const p of s.G.players) if (p.i !== s.G.mi) assert(!p.shop.length && !p.gold && !p.items.length && p.units.every(u => u.r != null) && !p.offer, '他人の情報が漏れている');
    if (s.phase === 'gift') { const d = s.G.draft, mine = d.q[d.n] === s.G.mi, i = d.list.findIndex(o => o.by == null); if (mine) { const n = this.me.items.length, taken = d.list.findIndex(o => o.by != null); if (taken >= 0) assert.equal((await this.act('pick', { i: taken })).ok, false, '取られた品は選べない'); const r = await this.act('pick', { i }); if (r.ok) { assert.equal(r.st.G.players[s.G.mi].items.length, n + 1); this.drafts = (this.drafts || 0) + 1; } } else if (d.n < d.q.length) { const r = await this.act('pick', { i }); if (this.st === s) assert.equal(r.ok, false, '順番を待たずに取れてしまう'); } }
    else if (this.me.offer) await this.act('pick', { i: 0 });
    else if (s.phase === 'plan' && !s.ready) { this.rounds.add(s.G.stage + '-' + s.G.round); for (let i = 0; i < 5; i++) await this.act('buy', { i }); if (this.me.gold > 14) await this.act('xp'); for (const u of this.me.units) if (this.me.items.length && u.r != null) { await this.act('equip', { i: 0, uid: u.uid }); break; } await this.act('ready', { on: true }); }
    else if (s.phase === 'fight' && !s.done) { this.fights++; await this.act('done', { no: s.match.no }); }
    this.busy = false;
  }
}
(async () => {
  await wait(600);
  assert.equal((await fetch(url('/'))).status, 403); assert.equal((await fetch(url('/img/juke.png'))).status, 403); assert.equal((await fetch(url('/?room=wrong'))).status, 403);
  assert.equal((await fetch(url('/?room=' + CODE))).status, 200); for (const p of ['/server.js', '/README.md', '/img/..%2fserver.js', '/..%2f..%2f', '/tools/sim.js']) assert.equal((await fetch(url(p), { headers: H })).status, 404, p);
  const B = ['ナスA', 'ナスB', '<b>ナスC</b>途中退出'].map(n => new Bot(n)); for (const b of B) { await b.join(); await wait(120); }
  assert.equal((await B[1].act('start')).ok, false, '主催者以外は開始できない'); assert((await B[0].act('start')).ok); await wait(150);
  for (const [t, a] of [['buy', { i: 9 }], ['buy', { i: '__proto__' }], ['sell', { uid: 99999 }], ['place', { uid: 1, c: 99, r: -1 }], ['pick', { i: 0 }], ['toString', {}], ['lobby', {}]]) assert.equal((await B[0].act(t, a)).ok, false, t);
  assert.equal((await post({ t: 'buy', a: { i: 0 }, token: 'x' })).ok, false);
  const foeUnit = B[1].me.units[0].uid; assert.equal((await B[0].act('sell', { uid: foeUnit })).ok, false, '他人のキャラは売れない');
  let cut = 0, left = 0; const t0 = Date.now();
  while (Date.now() - t0 < 110000) {
    await wait(50); const s = B[0].st; if (s.phase === 'end') break;
    if (!cut && B[1].rounds.has('2-2')) { cut = 1; B[1].req.destroy(); await wait(700); assert.equal(s.G.players[1].on !== undefined, true); const r = await post({ t: 'join', token: B[1].token, resume: 1 }); assert(r.ok, '復帰できる'); B[1].busy = false; B[1].listen(); }
    if (!left && B[2].rounds.has('2-5')) { left = 1; await B[2].act('leave'); await wait(100); assert(B[0].st.G.players[2].ai && /CPU/.test(B[0].st.G.players[2].name)); }
  }
  const e = B[0].st; assert.equal(e.phase, 'end', '最後まで進まない ' + e.phase + e.G?.stage); assert(cut && left); assert(B[0].drafts > 0, '争奪戦に参加できていない'); const ranks = e.G.players.map(p => p.rank);
  console.log('順位', ranks.join(' '), '/ ラウンド', B[0].rounds.size, '/ 秒', ((Date.now() - t0) / 1000).toFixed(1)); assert((await B[0].act('lobby')).ok); await wait(100); assert.equal(B[0].st.phase, 'lobby'); assert.equal(B[1].st.phase, 'lobby');
  // 全員がいなくなった試合は、後から来た人のために畳まれる
  assert((await B[0].act('start')).ok); await wait(100); B[0].req.destroy(); B[1].req.destroy(); await wait(100);
  const D = new Bot('後から来た人'); await D.join(); await wait(100); assert.equal(D.st.phase, 'busy'); for (let i = 0; i < 80 && D.st.phase !== 'lobby'; i++) await wait(50);
  assert.equal(D.st.phase, 'lobby'); assert.equal(D.st.people.length, 1); assert(D.st.host);
  console.log('すべて合格'); srv.kill(); process.exit(0);
})().catch(e => { console.error('失敗', e); srv.kill(); process.exit(1); });
