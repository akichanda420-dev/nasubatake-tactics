'use strict';
// オンライン対戦サーバー。追加のインストールは不要(Node.js だけ)
//   node server.js [--port 8740] [--open]
// 画面のファイルも配るので、友達は招待リンクをブラウザで開くだけでよい。
// 判定はすべてここで行い、ブラウザからは「何をしたいか」だけを受け取る。
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { Battle, Game } = require('./engine.js');
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const PORT = +(arg('--port') || 8740), FAST = +(process.env.NASU_FAST || 0); // FAST はテスト用(待ち時間を短くする)
const CODE = process.env.NASU_CODE || Array.from(crypto.randomBytes(8), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const SECS = [30, 45, 60, 90];

// ===== 部屋(1サーバーに1つ) =====
const room = { players: [], phase: 'lobby', secs: 45, v: 0, G: null, timer: null, end: 0, matchNo: 0, res: [], started: 0 };
const online = p => p.streams.size > 0, seated = () => room.players.filter(p => p.seat != null), G = () => room.G;
const gp = p => p.seat == null || !G() ? null : G().players[p.seat];
const active = () => seated().filter(p => online(p) && gp(p).hp > 0);
const host = () => room.players.find(online) || room.players[0];

function setTimer(ms, f) { clearTimeout(room.timer); if (FAST) ms = Math.min(ms, FAST); room.end = Date.now() + ms; room.next = f; room.timer = setTimeout(() => { // 全員切断中は、誰かが戻るまで止めておく
  if (seated().some(online)) f(); else if (room.players.some(online)) toLobby(); else room.paused = true; }, ms); } // 待っている人だけがいるなら試合を畳む

function start() {
  const q = room.players.filter(online).slice(0, 8); room.players.forEach(p => p.seat = null); q.forEach((p, i) => p.seat = i);
  room.G = new Game(null, q.map(p => p.name)); room.res = []; room.paused = false; begin();
}
function begin() { // ラウンドの準備
  room.phase = G().draft ? 'gift' : 'plan'; room.match = null;
  for (const p of room.players) p.ready = p.done = false;
  for (const p of seated()) { const g = gp(p); if (g.hp > 0 && !g.ai && !online(p)) { G().autoPick(g); G().ai(g); } } // 切断中の人は CPU が代打
  if (room.phase === 'gift') return draftTurn();
  const offer = seated().some(p => gp(p).offer);
  setTimer(room.secs * 1000 + (offer ? 20000 : 0), close); push(); check();
}
function draftTurn() { // 道具の争奪戦。体力の少ない順に1人ずつ。時間切れは代わりに選ぶ
  const g = G().turn, p = g && seated().find(p => p.seat === g.i);
  if (g) setTimer(g.ai || !p ? 900 : online(p) ? 12000 : 4000, () => { G().draftAuto(); draftTurn(); }); else setTimer(3000, () => { G().next(); begin(); }); push();
}
function close() { // 準備の締め切り
  G().players.forEach(p => p.hp > 0 && G().autoPick(p));
  room.phase = 'fight'; room.matchNo++; G().start(); room.started = Date.now(); room.players.forEach(p => p.done = false);
  const T = G().matches.filter(m => [m.a, m.ghost ? -1 : m.b].some(i => i >= 0 && !G().players[i].ai)).map(m => { const b = new Battle(m.A, m.B, m.seed); b.run(); return b.t; });
  setTimer(Math.max(0, ...T) * 1000 + 5000, finish); push();
}
function finish() {
  room.res = G().finish(); if (!G().over) return begin();
  room.phase = 'end'; clearTimeout(room.timer); room.end = 0; push();
}
function check() { // 全員そろったら待たずに進む
  const q = active(); if (!q.length) return;
  if (room.phase === 'plan' && q.every(p => p.ready && !gp(p).offer)) close();
  else if (room.phase === 'fight' && q.every(p => p.done)) finish();
}
function toLobby() { clearTimeout(room.timer); room.paused = false; room.phase = 'lobby'; room.G = null; room.players = room.players.filter(online); room.players.forEach(p => { p.seat = null; p.ready = false; }); push(); }
function leave(p) {
  const g = gp(p), mine = room.phase === 'gift' && g && G().turn === g; if (g && g.hp > 0 && !g.ai) { g.ai = true; g.name += '(CPU)'; if (g.offer) G().autoPick(g); }
  for (const s of p.streams) s.end(); p.streams.clear(); room.players = room.players.filter(x => x !== p); p.seat = null;
  if (room.phase !== 'lobby' && !seated().length) toLobby(); else { mine ? draftTurn() : push(); room.phase !== 'lobby' && check(); }
}

// ---- 画面へ送る情報。ほかの人の所持金・控え・道具・品ぞろえは渡さない ----
function view(p) {
  const base = { v: room.v, phase: room.phase, left: Math.max(0, room.end - Date.now()), host: host() === p, secs: room.secs, code: CODE, urls: host() === p ? urls() : [], people: room.players.map(x => ({ name: x.name, on: online(x), host: host() === x, me: x === p })) };
  if (room.phase === 'lobby' || p.seat == null || !G()) return { ...base, phase: room.phase === 'lobby' ? 'lobby' : 'busy' };
  const g = G(), by = Object.fromEntries(seated().map(x => [x.seat, x]));
  let match = null;
  if (room.phase === 'fight') {
    const s = gp(p).hp > 0 ? p.seat : (active()[0] || {}).seat ?? g.alive[0].i, m = g.match(s) || g.matches[0], t = m.a === s ? 0 : 1; // 敗退した人には、残っている人の試合を見せる
    match = { no: room.matchNo, A: m.A, B: m.B, seed: m.seed, team: t, foe: t ? { name: m.A.name, i: m.a } : { name: m.B.name, i: m.b, creep: m.B.creep }, who: g.players[s].name, ago: Date.now() - room.started };
  }
  return { ...base, ready: p.ready, done: p.done, wait: active().map(x => [x.ready, x.done]), res: room.res[p.seat] || null, match,
    G: { stage: g.stage, round: g.round, mi: p.seat, over: !!g.over, draft: room.phase === 'gift' ? g.draft : null, players: g.players.map(x => x.i === p.seat ? { ...x, plan: undefined } : { i: x.i, name: x.name, ai: x.ai, hp: x.hp, lv: x.lv, rank: x.rank, augs: x.augs, items: [], shop: [], streak: x.streak, gold: 0, xp: 0, units: x.units.filter(u => u.r != null), on: by[x.i] ? online(by[x.i]) : null, ready: by[x.i] ? by[x.i].ready : null }) } };
}
let pend = null;
function push() { room.v++; clearTimeout(pend); pend = setTimeout(() => { for (const p of room.players) if (online(p)) { const d = `data: ${JSON.stringify(view(p))}\n\n`; for (const s of p.streams) s.write(d); } }, 25); }

// ===== 通信 =====
const ACTS = new Set(['buy', 'roll', 'xp', 'lock', 'pick', 'sell', 'equip', 'place', 'forge']);
function handle(p, t, a) {
  if (t === 'leave') { leave(p); return { ok: true, bye: true }; }
  if (t === 'start') { if (host() !== p || room.phase !== 'lobby') return { ok: false, why: 'host' }; start(); return { ok: true }; }
  if (t === 'secs') { if (host() !== p || room.phase !== 'lobby' || !SECS.includes(a.s)) return { ok: false }; room.secs = a.s; push(); return { ok: true }; }
  if (t === 'lobby') { if (host() !== p || room.phase !== 'end') return { ok: false, why: 'host' }; toLobby(); return { ok: true }; }
  const g = gp(p); if (!g || g.ai) return { ok: false, why: 'none' };
  if (t === 'ready') { if (room.phase !== 'plan' || g.offer || g.hp <= 0) return { ok: false }; p.ready = !!a.on; push(); check(); return { ok: true }; }
  if (t === 'done') { if (room.phase === 'fight' && a.no === room.matchNo && g.hp > 0) { p.done = true; check(); } return { ok: true }; }
  if (!ACTS.has(t) || !['plan', 'gift', 'fight'].includes(room.phase)) return { ok: false, why: 'none' };
  const r = G().act(g, t, a, room.phase === 'fight'); if (r.ok) { if (t === 'pick' && r.item) draftTurn(); else { push(); if (t === 'pick') check(); } } return r;
}
function urls() {
  const q = []; for (const [n, l] of Object.entries(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) q.push({ name: n, url: `http://${a.address}:${PORT}/?room=${CODE}` });
  const ham = x => /hamachi/i.test(x.name) || x.url.startsWith('http://25.'); q.forEach(x => { if (ham(x)) x.name = 'Hamachi'; }); return q.sort((a, b) => ham(b) - ham(a));
}
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };
const FILES = new Map([['/', 'index.html'], ...['index.html', 'style.css', 'data.js', 'engine.js', 'story.js', 'net.js', 'story_ui.js', 'tutorial.js', 'sandbox.js', 'notes.js', 'ui.js'].map(f => ['/' + f, f]), ...fs.readdirSync(path.join(__dirname, 'img')).filter(f => f.endsWith('.png')).map(f => ['/img/' + f, 'img/' + f])]);
const same = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(b).digest(); return crypto.timingSafeEqual(x, y); };
const GATE = '<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ナス畑タクティクス</title><body style="font:16px sans-serif;background:#2b1d3b;color:#fff;padding:3em"><h1>招待リンクから開いてください</h1><p>部屋を立てた人に、合言葉つきのリンクをもらってください。</p>';
const json = (res, c, o) => { res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };

const server = http.createServer((req, res) => {
  let u; try { u = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end(); }
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  const ck = /(?:^|;\s*)nasu=([a-z0-9]+)/.exec(req.headers.cookie || ''), q = u.searchParams.get('room');
  if (q && same(q, CODE)) res.setHeader('Set-Cookie', `nasu=${CODE}; Path=/; HttpOnly; SameSite=Lax`);
  else if (!ck || !same(ck[1], CODE)) { res.writeHead(403, { 'Content-Type': TYPE['.html'] }); return res.end(GATE); } // 合言葉がなければ絵も渡さない
  if (req.method === 'GET') {
    if (u.pathname === '/api/hello') return json(res, 200, { nasu: 1, phase: room.phase });
    if (u.pathname === '/api/events') {
      const p = room.players.find(p => p.token === u.searchParams.get('t')); if (!p) return json(res, 404, {});
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive' }); p.streams.add(res);
      if (room.paused) { room.paused = false; p.seat != null ? setTimer(15000, room.next) : toLobby(); }
      if (room.phase === 'end' && !seated().some(online)) toLobby();
      push(); req.on('close', () => { if (!p.streams.delete(res)) return; if (room.phase === 'end' && !seated().some(online) && room.players.some(online)) toLobby(); push(); room.phase === 'lobby' ? setTimeout(() => { if (!online(p) && room.phase === 'lobby') leave(p); }, 8000) : check(); });
      return;
    }
    const f = FILES.get(u.pathname); if (!f) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPE[path.extname(f)], 'Cache-Control': 'no-cache' }); return fs.createReadStream(path.join(__dirname, f)).pipe(res);
  }
  if (req.method !== 'POST' || u.pathname !== '/api/act' || !/^application\/json/.test(req.headers['content-type'] || '')) { res.writeHead(405); return res.end(); }
  let body = ''; req.setEncoding('utf8'); req.on('data', d => { body += d; if (body.length > 4000) req.destroy(); });
  req.on('end', () => {
    let m; try { m = JSON.parse(body); } catch { return json(res, 400, {}); } if (!m || typeof m !== 'object') return json(res, 400, {});
    try {
      if (m.t === 'join') {
        const old = m.token && room.players.find(p => p.token === m.token); if (old) return json(res, 200, m.idle && online(old) ? { ok: false } : { ok: true, token: old.token });
        if (m.resume) return json(res, 200, { ok: false });
        if (room.players.length >= 8) return json(res, 200, { ok: false, why: '満員です(8人まで)' });
        let name = String(m.name || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim(); name = [...name].slice(0, 10).join('') || '名無しのナス';
        for (let i = 2, b = name; room.players.some(p => p.name === name); i++) name = b + i;
        const p = { token: crypto.randomBytes(18).toString('base64url'), name, streams: new Set(), seat: null, ready: false, done: false }; room.players.push(p);
        setTimeout(() => { if (!online(p) && p.seat == null) leave(p); }, 15000); return json(res, 200, { ok: true, token: p.token });
      }
      const p = room.players.find(p => p.token === m.token); if (!p) return json(res, 200, { ok: false, why: 'gone' });
      const r = handle(p, m.t, m.a && typeof m.a === 'object' ? m.a : {}); json(res, 200, r.bye ? r : { ...r, st: view(p) });
    } catch (e) { console.error(e); json(res, 500, { ok: false }); }
  });
});
setInterval(() => { for (const p of room.players) for (const s of p.streams) s.write(': \n\n'); }, 15000).unref();
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `ポート ${PORT} は使用中です。すでに起動していないか確かめてください。` : e); process.exit(1); });
server.listen(PORT, () => {
  const local = `http://localhost:${PORT}/?room=${CODE}`;
  console.log(`\n  ナス畑タクティクス 対戦サーバー\n\n  自分はここ:   ${local}\n\n  友達に送る招待リンク(同じ LAN か Hamachi につながっている人だけ):`);
  urls().forEach(q => console.log(`    ${q.url}   (${q.name})`)); console.log('\n  この窓を閉じると対戦が終わります。\n');
  if (process.argv.includes('--open')) require('child_process').spawn('cmd', ['/c', 'start', '', local], { detached: true, stdio: 'ignore' }).unref();
});
