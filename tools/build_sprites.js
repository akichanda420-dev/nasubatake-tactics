'use strict';
// 増産キャラと敵のドット絵を描き、素材集(nasubatake-asset)の6人ぶんのポーズと一緒に img/ へ書き出す。
// 使い方: node tools/build_sprites.js [nasubatake-asset のフォルダ]
const path = require('path'), fs = require('fs');
const ASSET = path.resolve(process.argv[2] || path.join(__dirname, '../../nasubatake-asset'));
const OUT = path.join(__dirname, '../img');
const { writePng, readPng } = require(path.join(ASSET, 'tools/png.js'));
const POSES = ['idle', 'run', 'slash', 'cast', 'hurt', 'up'];
const INK = '#0d0a18';
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const dk = (c, k = .68) => hex(rgb(c).map((v, i) => v * k + (i === 2 ? 8 : 0)));
const lt = (c, k = .35) => hex(rgb(c).map(v => v + (255 - v) * k));

// --- 図形(中に入っていれば true を返す関数) ---
const ell = (cx, cy, rx, ry = rx, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot); return (x, y) => { const a = x - cx, b = y - cy; return ((a * c + b * s) / (rx + .3)) ** 2 + ((-a * s + b * c) / (ry + .3)) ** 2 <= 1; }; };
const box = (x0, y0, w, h) => (x, y) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
const cap = (x0, y0, x1, y1, r0, r1 = r0) => { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1; return (x, y) => { const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L)); return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) <= r0 + (r1 - r0) * t + .3; }; };
const poly = p => (x, y) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [e, f] = p[j]; if ((b > y) !== (f > y) && x < (e - a) * (y - b) / (f - b) + a) k = !k; } return k; };
const or = (...f) => (x, y) => f.some(g => g(x, y));
const and = (a, b) => (x, y) => a(x, y) && b(x, y);
const not = a => (x, y) => !a(x, y);

class Cv {
  constructor() { this.d = new Array(4096).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < 64 && y < 64) this.d[y * 64 + x] = c; return this; }
  get(x, y) { return x < 0 || y < 0 || x > 63 || y > 63 ? null : this.d[y * 64 + x]; }
  // 輪郭線つきの部品。左下を暗く、右上を明るくする
  part(f, c, o = {}) {
    const s = o.shade ?? 2, D = o.dark || dk(c), H = o.light || lt(c, .22), ink = o.ink || INK;
    for (let y = -1; y < 65; y++) for (let x = -1; x < 65; x++) {
      if (f(x, y)) this.set(x, y, s && !(f(x - s, y) && f(x, y + s) && f(x - s + 1, y + s - 1)) ? D : s && o.hi !== 0 && !(f(x + 2, y - 1) && f(x, y - 2)) ? H : c);
      else if (!o.noline && (f(x + 1, y) || f(x - 1, y) || f(x, y + 1) || f(x, y - 1))) this.set(x, y, ink);
    } return this;
  }
  fill(f, c, on) { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (f(x, y) && (!on || on(x, y))) this.set(x, y, c); return this; }
  line(x0, y0, x1, y1, c, t = 1) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) this.set(x0 + (x1 - x0) * i / n + a, y0 + (y1 - y0) * i / n + b, c); return this; }
  art(x, y, rows, pal) { x = Math.round(x); y = Math.round(y); rows.forEach((r, j) => [...r].forEach((k, i) => pal[k] && this.set(x + i, y + j, pal[k]))); return this; }
  save(n) { const px = Buffer.alloc(16384); this.d.forEach((v, i) => { if (v) { const q = rgb(v); px.set([...q, 255], i * 4); } }); writePng(path.join(OUT, n + '.png'), { w: 64, h: 64, px }); }
}

// --- 骨組み: 頭H 首T 腰P 後ろ手B 前手F 後ろ足b 前足f ---
const RIG = {
  idle:  { H: [31, 18], T: [30, 32], P: [30, 45], B: [18, 45], F: [42, 45], b: [24, 60], f: [36, 60], face: 'n' },
  run:   { H: [35, 19], T: [32, 33], P: [29, 45], B: [17, 40], F: [46, 38], b: [15, 56], f: [42, 60], face: 'n' },
  slash: { H: [36, 23], T: [32, 36], P: [28, 47], B: [14, 33], F: [52, 47], b: [12, 60], f: [44, 60], face: 'a' },
  cast:  { H: [30, 18], T: [30, 32], P: [29, 45], B: [18, 44], F: [52, 32], b: [22, 60], f: [37, 60], face: 'a' },
  hurt:  { H: [25, 21], T: [29, 34], P: [33, 46], B: [14, 30], F: [44, 28], b: [28, 60], f: [44, 58], face: 'x' },
  up:    { H: [31, 20], T: [31, 34], P: [31, 46], B: [14, 16], F: [49, 22], b: [24, 60], f: [38, 60], face: 'h' },
};
function face(c, x, y, k, o = {}) { // x,y は顔の中心。右向き
  const [ex, gap, ey] = [x - 1 + (o.dx || 0), o.gap || 8, y + (o.dy || 0)], ink = o.eye || INK;
  for (const i of [0, 1]) {
    const a = ex + i * gap;
    if (k === 'x') { c.set(a, ey - 1, ink).set(a + 2, ey - 1, ink).set(a + 1, ey, ink).set(a, ey + 1, ink).set(a + 2, ey + 1, ink); continue; }
    if (k === 'h') { c.set(a, ey, ink).set(a + 1, ey - 1, ink).set(a + 2, ey, ink); continue; }
    if (o.sleepy) { c.line(a - 1, ey - 1, a + 2, ey - 1, ink).set(a + 1, ey, ink).set(a + 2, ey, ink).line(a, ey + 2, a + 2, ey + 2, o.bag || '#b98a8a'); continue; }
    if (o.dot) { c.line(a + 1, ey - 1, a + 1, ey + 1, ink).line(a + 2, ey - 1, a + 2, ey + 1, ink).set(a + 1, ey - 1, '#ffffff'); }
    else { c.fill(box(Math.round(a) - 1, Math.round(ey) - 1, 4, 3), '#ffffff'); c.line(a + 1, ey - 1, a + 1, ey + 1, o.iris || ink).line(a + 2, ey - 1, a + 2, ey + 1, ink); c.line(a - 1, ey - 2, a + 2, ey - 2, ink); }
    if (k === 'a' || o.angry) i ? c.line(a - 1, ey - 2, a + 2, ey - 4, ink) : c.line(a - 1, ey - 4, a + 2, ey - 2, ink);
  }
  if ((o.my || 0) > 20) return;
  const mx = x + 4 + (o.dx || 0), my = y + (o.my || 5);
  if (k === 'a') c.fill(box(Math.round(mx) - 2, Math.round(my) - 1, 5, 4), '#7a1420').fill(box(Math.round(mx) - 2, Math.round(my) - 1, 5, 1), '#ffffff').fill(box(Math.round(mx) - 1, Math.round(my) + 2, 3, 1), '#ff6b6b');
  else if (k === 'x') c.line(mx - 2, my + 1, mx - 1, my, ink).line(mx, my + 1, mx + 1, my, ink).set(mx + 2, my + 1, ink);
  else if (k === 'h') c.fill(box(Math.round(mx) - 2, Math.round(my) - 1, 5, 2), '#c3303c').line(mx - 1, my + 1, mx + 1, my + 1, '#ff8d8d');
  else if (o.smile !== 0) c.line(mx - 2, my, mx + 1, my, ink).set(mx + 2, my - 1, ink);
  if (o.cheek) c.fill(box(ex - 2, ey + 3, 2, 1), o.cheek).fill(box(ex + gap + 3, ey + 3, 2, 1), o.cheek);
}
const bend = (a, b, k) => [(a[0] + b[0]) / 2 + k * (b[1] - a[1]) * .22, (a[1] + b[1]) / 2 - k * (b[0] - a[0]) * .22];
function limb(a, b, r, k) { const m = bend(a, b, k); return or(cap(...a, ...m, r), cap(...m, ...b, r)); }

function human(o, p) {
  const c = new Cv(), r = JSON.parse(JSON.stringify(RIG[p])), s = o.small || 0, w = o.w || 7, sk = o.skin || '#f7bd8c';
  if (s) for (const k of ['H', 'T', 'P', 'B', 'F']) r[k][1] = 60 - (60 - r[k][1]) * (1 - s);
  const S = { c, r, p, sk, x: r.H[0], y: r.H[1] };
  const sB = [r.T[0] - w + 1, r.T[1] + 2], sF = [r.T[0] + w - 1, r.T[1] + 2];
  o.behind && o.behind(S);
  c.part(limb(sB, r.B, o.arm || 2.6, -1), o.sleeve || o.top); c.part(ell(...r.B, o.fist || 2.6), o.glove || sk); o.back && o.back(S, ...r.B);
  if (!o.robe) for (const [h, f, dx] of [[r.P, r.b, -3], [r.P, r.f, 3]]) {
    c.part(limb([h[0] + dx, h[1]], [f[0], f[1] - 2], 3.2, dx > 0 ? .8 : .3), o.pants);
    c.part(and(ell(f[0] + 1.5, f[1] - .5, 4.6, 3), (x, y) => y <= f[1] + 1), o.shoes || '#e8e4ea');
  }
  const bot = o.robe ? 59 : r.P[1] + 1, bw = o.bw || w;
  const torso = poly([[r.T[0] - w + 1, r.T[1] - 2], [r.T[0] + w, r.T[1] - 2], [r.T[0] + w + 1, r.T[1] + 5], [r.P[0] + bw + (o.robe || 1), bot], [r.P[0] - bw + 1 - (o.robe || 0), bot], [r.T[0] - w, r.T[1] + 5]]);
  c.part(o.belly ? or(torso, ell((r.T[0] + r.P[0]) / 2 + 1, r.P[1] - 4, o.belly, o.belly * .8)) : torso, o.top); S.torso = torso; o.body && o.body(S);
  const hr = o.hr || [11.5, 10.5];
  c.part(or(ell(S.x, S.y, ...hr), ell(S.x - hr[0] + 2, S.y + 2, 2.5)), sk);
  o.under && o.under(S);
  face(c, S.x, S.y + 2, r.face, o.face); o.hair && o.hair(S);
  o.mid && o.mid(S, ...r.F);
  c.part(limb(sF, r.F, o.arm || 2.6, .7), o.sleeve || o.top); c.part(ell(...r.F, o.fist || 2.8), o.glove || sk);
  o.hand && o.hand(S, ...r.F);
  return c;
}
// 歴代所長の腕章。腕 a→b の k の位置に、赤地に黄色の印で巻く
function band(c, a, b, r, k = .55) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; c.part((x, y) => { const p = (x - m[0]) * u[0] + (y - m[1]) * u[1], q = (y - m[1]) * u[0] - (x - m[0]) * u[1]; return Math.abs(p) <= 2.2 && Math.abs(q) <= r; }, '#e2342c', { shade: 0 }); c.fill(box(Math.round(m[0]) - 1, Math.round(m[1]) - 1, 2, 2), '#ffcf30'); }
// 顔と手足のついた「もの」。shape(S) が胴体を描く
function thing(o, p) {
  const c = new Cv(), r = RIG[p], q = { idle: [31, 38], run: [33, 37], slash: [34, 40], cast: [30, 38], hurt: [28, 39], up: [31, 38] }[p], tilt = { idle: 0, run: .08, slash: .2, cast: 0, hurt: -.2, up: 0 }[p];
  const S = { c, r, p, x: q[0], y: q[1] + (o.dy || 0), tilt }, hw = o.hw || 15, L = o.limb || '#231d2e';
  const F = [r.F[0] + (o.reach ?? 3), Math.min(56, r.F[1] + 6)], B = [r.B[0] - (o.reach ?? 3), Math.min(56, r.B[1] + 6)];
  o.behind && o.behind(S);
  c.line(S.x - hw + 2, S.y + 4, ...B, L, 2); c.part(ell(...B, 2.8), o.glove || '#ffffff'); o.back && o.back(S, ...B);
  for (const f of [r.b, r.f]) { c.line(S.x + (f === r.b ? -5 : 4), S.y + 10, f[0], f[1] - 2, L, 3); c.part(and(ell(f[0] + 1.5, f[1] - .5, 4.6, 3), (x, y) => y <= f[1] + 1), o.shoes || '#e2342c'); }
  o.shape(S); face(c, S.x + (o.fx || 0), S.y + (o.fy || 0), r.face, { dot: 1, ...o.face }); o.front && o.front(S);
  c.line(S.x + hw - 2, S.y + 4, F[0] - 1, F[1], L, 2); c.part(ell(...F, 2.8), o.glove || '#ffffff'); o.hand && o.hand(S, ...F);
  return c;
}
// 髪: 頭の上半分+房
const cut = (S, dy = 0) => (x, y) => y < S.y + dy - Math.max(0, (x - S.x) * .12) + (x < S.x - 6 ? 6 : 0);
function mop(S, col, { top = 0, line = -1, spikes = [], r = 12.8 } = {}) {
  const f = or(and(ell(S.x - .5, S.y - 1.5 - top / 2, r, 11.5 + top), cut(S, line)), ...spikes.map(([a, b, e, g, k]) => poly([[S.x + a - (k || 3), S.y + b], [S.x + a + (k || 3), S.y + b], [S.x + e, S.y + g]])));
  S.c.part(f, col); return f;
}
const specs = (S, col, gap = 8) => { if (S.p === 'hurt') return; const x = Math.round(S.x), y = Math.round(S.y); for (const a of [x - 3, x - 3 + gap]) S.c.line(a, y - 1, a + 5, y - 1, col).line(a, y + 4, a + 5, y + 4, col).line(a, y - 1, a, y + 4, col).line(a + 5, y - 1, a + 5, y + 4, col); S.c.line(x + 2, y + 1, x - 3 + gap, y + 1, col).line(x - 9, y, x - 3, y + 1, col); };
const ORB = ['#ff5f5f', '#4fa3ff', '#5fd05f', '#ffd23a', '#a050d8', '#ff7fc0'];
const phones = (S, col, lamp) => { const { x, y, c } = S; c.part(and(ell(x - .5, y - 1, 14.5, 14), and(not(ell(x - .5, y - 1, 12.4, 12)), (a, b) => b < y - 5)), col, { shade: 0 }); c.part(ell(x - 11, y + 1, 4, 5.5), col); c.fill(ell(x - 11, y + 1, 1.6, 3), lamp); };
const K = {}; // id -> pose => Cv

// 1コスト
K.kozaru = p => human({ small: .16, skin: '#ffcfa0', top: '#ffd23a', pants: '#a8632c', shoes: '#c98048', sleeve: '#a8632c', glove: '#c98048', hr: [10.5, 9.5], face: { dot: 1, cheek: '#ff8f7a' },
  behind: S => { const [x, y] = S.r.P; S.c.part(or(cap(x - 6, y, x - 15, y + 3, 1.6), cap(x - 15, y + 3, x - 17, y - 6, 1.6), cap(x - 17, y - 6, x - 13, y - 9, 1.5)), '#a8632c'); },
  hair: S => { S.c.part(ell(S.x - 11, S.y + 2, 4, 4.5), '#a8632c'); S.c.fill(ell(S.x - 11, S.y + 2, 2, 2.5), '#ffb58a'); const f = and(ell(S.x - .5, S.y - 1, 12, 11), (x, y) => y < S.y - 3 - Math.abs(Math.abs(x - S.x - 4) - 4) * -.4 || x < S.x - 6); S.c.part(or(f, poly([[S.x - 4, S.y - 10], [S.x + 4, S.y - 10], [S.x + 3, S.y - 16]])), '#a8632c'); },
  body: S => S.c.fill(box(S.r.T[0] - 3, S.r.T[1] + 4, 7, 2), '#e8452e', S.torso),
  hand: (S, x, y) => S.c.part(and(ell(x + 3, y - 4, 7, 7), not(ell(x + 1, y - 8, 7, 7))), '#ffe14a') }, p);
K.tsunamayo = p => human({ skin: '#fbe9d2', glove: '#f3cfae', top: '#34303f', sleeve: '#34303f', pants: '#4a4a5e', shoes: '#8a8398', w: 6, face: { sleepy: 1, bag: '#c99aa0', smile: 0, my: 6 }, // TKG: 顔が丼の卵かけごはん。不幸な堕天使
  behind: S => { const [x, y] = S.r.T; for (const [a, k] of [[-1, 1], [1, .8]]) S.c.part(poly([[x + a * 5, y + 1], [x + a * 14, y - 9 * k], [x + a * 27, y - 9 * k], [x + a * 24, y - 2], [x + a * 26, y + 3], [x + a * 20, y + 5], [x + a * 21, y + 10], [x + a * 13, y + 9]]), '#4a3f5e'); },
  body: S => { const [x, y] = S.r.T; S.c.line(x, y + 1, x - 1, y + 6, '#ffffff').line(x + 5, y + 1, x + 5, y + 6, '#ffffff'); },
  under: S => { const { x, y, c } = S; c.part(or(ell(x - 8, y - 5, 4.5, 4), ell(x - 3, y - 8, 5, 4.5), ell(x + 4, y - 8, 5, 4.5), ell(x + 9, y - 5, 4, 4), box(x - 11, y - 5, 23, 4)), '#fffdf5', { dark: '#d9d6de' }); for (const [a, b] of [[-9, -6], [-5, -9], [9, -7], [-2, -5], [6, -4]]) c.set(x + a, y + b, '#c9c4d0').set(x + a + 1, y + b, '#c9c4d0'); c.part(ell(x + 1, y - 11, 6, 4), '#ffae22'); c.fill(ell(x + 3, y - 13, 1.4, .8), '#fff3c0'); c.line(x + 5, y - 8, x + 6, y - 4, '#ffae22', 2);
    c.part(and(ell(x + .5, y - 3, 14.5, 14), (a, b) => b > y - 3), '#fbe9d2'); c.part(box(x - 14, y - 4, 30, 3), '#3f6fb8', { shade: 0 }); },
  hair: S => { const { x, y, c } = S; c.part(ell(x - 12, y + 3, 3.6, 5), '#d8262c'); c.fill(ell(x - 12, y + 3, 1.4, 2.8), '#f6f3ea'); c.line(x - 13, y - 3, x - 11, y - 10, '#d8262c', 2); },
  hand: (S, x, y) => { S.c.part(or(ell(x + 2, y - 5, 4, 5), box(x, y - 13, 5, 5)), '#5a2a1c'); S.c.part(box(x - 1, y - 15, 7, 3), '#e2342c', { shade: 0 }); S.c.fill(box(x, y - 6, 5, 4), '#fff4d8'); } }, p);
const fist = (S, x, y, col) => { S.c.part(or(ell(x, y, 7, 6.5), ell(x + 1, y - 3, 6, 4)), col); for (const i of [-3, 0, 3]) S.c.line(x + i + 1, y - 6, x + i + 1, y - 1, dk(col, .5)); S.c.line(x - 3, y, x + 5, y, dk(col, .5)); };
K.jakenne = p => human({ small: .16, skin: '#f7b92f', top: '#f7b92f', sleeve: '#f7b92f', pants: '#f7b92f', shoes: '#e09a20', w: 8, belly: 10, hr: [13, 11], face: { dot: 1, my: 6 }, // じゃけんね: 電気ネズミ風。グーとチョキの手袋
  behind: S => { const [x, y] = S.r.P, c = S.c; const t = [[x - 6, y + 2], [x - 15, y + 5], [x - 19, y - 3], [x - 24, y - 8]]; for (let i = 0; i < 3; i++) c.part(cap(...t[i], ...t[i + 1], 1.1), '#3a3038', { shade: 0 }); c.part(poly([[x - 28, y - 16], [x - 20, y - 14], [x - 22, y - 7], [x - 28, y - 7]]), '#3a3038'); c.part(ell(S.x - 10, S.y - 9, 8, 7.5), '#6b4430'); c.fill(ell(S.x - 10, S.y - 8.5, 4.5, 4.2), '#e8893a'); c.part(ell(S.x + 9, S.y - 11, 6.5, 6.5), '#6b4430'); c.fill(ell(S.x + 9.5, S.y - 11, 3.4, 3.4), '#e8893a'); },
  body: S => { const [x, y] = S.r.P; S.c.fill(ell(x + 3, y - 4, 6.5, 6), '#fff0c4', (a, b) => S.c.get(a, b) !== INK); },
  hair: S => { const { x, y, c } = S; c.fill(ell(x - 4, y + 5, 3, 2.4), '#f2762e').fill(ell(x + 10, y + 5, 1.8, 2.2), '#f2762e'); c.set(x + 4, y + 5, INK).set(x + 5, y + 5, INK);
    for (const [s, k] of [[1, 0], [-1, 0]]) { const X = x + (s > 0 ? 12 : -7), Y = y + 5; c.line(X, Y, X + s * 4, Y - 3, INK).line(X + s * 4, Y - 3, X + s * 5, Y + 1, INK).line(X + s * 5, Y + 1, X + s * 9, Y - 3, INK); } },
  back: (S, x, y) => S.c.part(or(ell(x - 1, y, 6, 5.5), cap(x - 3, y - 3, x - 6, y - 12, 2), cap(x + 2, y - 3, x + 3, y - 12, 2)), '#4fa3e8'), hand: (S, x, y) => fist(S, x + 3, y, '#e84a3f') }, p);
K.rokupc = p => { // ろくよんご: フクロウのひな風。葉っぱの蝶ネクタイ、光るヘッドセット、起動待ちの砂時計
  const c = new Cv(), [ox, oy] = { idle: [0, 0], run: [2, -4], slash: [5, 3], cast: [-1, 0], hurt: [-4, 2], up: [0, -3] }[p], x = 30 + ox, y = 37 + oy, T = '#c79a62', W = '#f8efd9', B = '#7d5434', S = { c, p, x, y };
  for (const [f, g] of [[RIG[p].b, -6], [RIG[p].f, 6]]) { const X = p === 'run' ? f[0] : x + g; c.line(x + g * .8, y + 14, X, 58, '#e8862e', 3); c.part(or(cap(X - 2, 59, X + 5, 59, 1.4), cap(X + 1, 58, X + 1, 59, 1.6)), '#f29a3a', { shade: 0 }); }
  c.part(poly([[x - 12, y + 6], [x - 23, y + 14], [x - 20, y + 17], [x - 8, y + 15]]), B);
  const w = { idle: [-19, 9], run: [-25, -4], slash: [-24, -6], cast: [-20, 9], hurt: [-24, -8], up: [-24, -14] }[p]; c.part(poly([[x - 10, y - 3], [x + w[0], y + w[1] - 5], [x + w[0] - 1, y + w[1] + 3], [x + w[0] + 5, y + w[1] + 6], [x - 9, y + 9]]), B);
  c.part(or(ell(x, y + 2, 16.5, 16), ell(x + 1, y - 10, 15.5, 13)), T);
  c.fill(ell(x + 3, y + 10, 10, 8.5), W, (a, b) => c.get(a, b) !== INK); for (const [a, b] of [[-2, 11], [5, 11], [1, 14], [7, 14]]) c.set(x + a, y + b, T).set(x + a + 1, y + b + 1, T).set(x + a + 2, y + b, T);
  c.fill(or(ell(x - 3, y - 8, 7, 7.5), ell(x + 8, y - 8, 6.5, 7.5)), W, (a, b) => c.get(a, b) !== INK);
  const k = RIG[p].face; face(c, x + 1, y - 9, k, { gap: 11, dx: -4, my: 40, sleepy: p === 'idle', bag: '#c9a88a', dot: 0, iris: '#5a3a22' }); // 寝起き
  c.part(k === 'a' ? or(poly([[x + 1, y - 7], [x + 6, y - 7], [x + 3.5, y - 4]]), poly([[x + 1, y - 2], [x + 6, y - 2], [x + 3.5, y + 1]])) : poly([[x + 1, y - 7], [x + 6, y - 7], [x + 3.5, y - 1]]), '#f29a3a', { shade: 0 });
  const by = y + 5; c.part(or(poly([[x + 3, by], [x - 7, by - 4], [x - 9, by + 2], [x - 5, by + 5]]), poly([[x + 4, by], [x + 14, by - 4], [x + 16, by + 2], [x + 12, by + 5]])), '#4fa84a'); c.line(x - 6, by, x + 1, by + 1, '#2f7a38').line(x + 6, by + 1, x + 13, by, '#2f7a38'); c.part(ell(x + 3.5, by + 1, 1.6), '#8fd06a', { shade: 0 });
  c.part(and(ell(x + .5, y - 11, 17.5, 16), and(not(ell(x + .5, y - 11, 15.2, 13.8)), (a, b) => b < y - 15)), '#d8343c', { shade: 0 }); c.part(ell(x - 14, y - 9, 4, 5.8), '#d8343c'); c.fill(ell(x - 14, y - 9, 1.6, 3), p === 'hurt' ? '#ff6b5a' : '#7dff6b');
  const F = { idle: [x + 19, y + 10], run: [x + 20, y + 2], slash: [x + 21, y + 9], cast: [x + 22, y - 2], hurt: [x + 15, y - 6], up: [x + 20, y - 8] }[p]; c.part(poly([[x + 9, y - 1], [F[0] - 2, F[1] - 5], [F[0] + 2, F[1] - 1], [F[0] - 1, F[1] + 4], [x + 10, y + 9]]), B); band(c, [x + 9, y + 3], F, 5);
  const hx = Math.min(56, Math.round(F[0])), hy = Math.round(F[1]); c.part(poly([[hx - 3, hy - 12], [hx + 6, hy - 12], [hx + 2, hy - 6], [hx + 6, hy], [hx - 3, hy], [hx + 1, hy - 6]]), '#dff3f6', { shade: 0 }); c.fill(poly([[hx - 1, hy - 10], [hx + 5, hy - 10], [hx + 2, hy - 7]]), '#ffcf30').fill(poly([[hx + 1.5, hy - 4], [hx + 5, hy], [hx - 1, hy]]), '#ffcf30'); c.part(box(hx - 4, hy - 14, 11, 2), '#8a5a3a', { shade: 0 }).part(box(hx - 4, hy, 11, 2), '#8a5a3a', { shade: 0 });
  return c; };
K.saboten = p => human({ skin: '#ffc49a', top: '#c8443c', sleeve: '#c8443c', pants: '#4a5a86', shoes: '#f0f0f6', w: 11, belly: 15, bw: 10, arm: 3.4, hr: [13, 11], face: { dot: 1, my: 6 }, // オジテン: 大柄・赤ら顔・ジョッキ
  behind: S => { const [x, y] = S.r.T; S.c.part(box(x - 20, y - 1, 12, 19), '#3a4152'); S.c.part(cap(x - 17, y - 2, x - 19, y - 11, 1.6), '#ffcf30').part(cap(x - 13, y - 2, x - 13, y - 9, 1.6), '#5fa8ff'); },
  body: S => { const f = (a, b) => S.c.get(a, b) !== INK && (S.torso(a, b) || ell((S.r.T[0] + S.r.P[0]) / 2 + 1, S.r.P[1] - 4, 14, 11)(a, b)), [x, y] = S.r.T; for (let i = -20; i < 24; i += 5) S.c.fill(box(x + i, y - 2, 1, 26), '#7d2430', f); for (let i = 1; i < 24; i += 5) S.c.fill(box(x - 20, y + i, 44, 1), '#f0a070', f); S.c.fill(box(x + 1, y - 2, 4, 25), '#f6f3ea', f); },
  under: S => S.c.fill(ell(S.x - 3, S.y + 6, 3, 2), '#ff7f6e').fill(ell(S.x + 9, S.y + 6, 2, 2), '#ff7f6e').fill(box(S.x + 3, S.y + 4, 3, 2), '#ff7f6e'),
  hair: S => { mop(S, '#2b2633', { line: -4, r: 13.6, spikes: [[-6, -5, -8, 1], [0, -6, 0, -1], [6, -6, 7, -2]] }); specs(S, '#3a3646'); },
  hand: (S, x, y) => { x = Math.min(48, Math.round(x)); y = Math.round(y); S.c.part(and(ell(x + 9, y - 5, 4, 4.5), not(ell(x + 9, y - 5, 1.8, 2.4))), '#dfeaf2', { shade: 0 }); S.c.part(box(x - 2, y - 11, 10, 13), '#ffc02e'); S.c.line(x, y - 7, x, y, '#ffe9a0').line(x + 4, y - 7, x + 4, y, '#ffe9a0'); S.c.part(or(ell(x, y - 12, 3), ell(x + 4, y - 13, 3.2), ell(x + 7, y - 11, 2.4)), '#ffffff'); } }, p);
K.aripoke = p => human({ small: .08, skin: '#4b3140', top: '#e8553a', sleeve: '#4b3140', pants: '#4b3140', shoes: '#2c1d2a', glove: '#4b3140', w: 6, hr: [12, 10], face: { my: 6, iris: '#6b3d5a' },
  behind: S => S.c.part(ell(S.r.P[0] - 11, S.r.P[1] - 1, 9, 7, .5), '#5d3d4f'),
  hair: S => { for (const d of [0, 9]) { S.c.line(S.x - 2 + d, S.y - 9, S.x + d, S.y - 15, INK, 2).line(S.x + d, S.y - 15, S.x + 5 + d, S.y - 17, INK, 2); S.c.part(ell(S.x + 6 + d, S.y - 17, 1.8), '#ffb02e'); } S.c.line(S.x - 7, S.y - 5, S.x - 4, S.y - 7, '#a07890'); },
  body: S => { const [x, y] = S.r.P; S.c.part(and(ell(x + 1, y - 5, 6.5, 6), (a, b) => b > y - 7), '#ffd23a'); S.c.line(x - 1, y - 4, x + 3, y - 4, '#a8690f'); },
  hand: (S, x, y) => { S.c.part(ell(x + 3, y - 5, 5.5), '#f3eee6'); S.c.fill(and(ell(x + 3, y - 5, 5.5), (a, b) => b < y - 6), '#7b4fd0'); S.c.line(x - 2, y - 5, x + 8, y - 5, INK); S.c.fill(box(x + 2, y - 6, 3, 3), '#ffffff'); } }, p);
K.aminsuke = p => human({ small: .2, skin: '#e0a06c', top: '#f6f3ea', sleeve: '#e0a06c', pants: '#2b2f45', shoes: '#8a5a3a', w: 12, bw: 8, arm: 4.4, fist: 3.8, hr: [10.5, 9.5], face: { angry: 1, my: 6 }, // 所長: 低身長・筋肉質・畑のくわ
  behind: S => { const [x, y] = S.r.T; S.c.part(poly([[x - 11, y - 4], [x + 12, y - 4], [S.r.P[0] + 11, 57], [S.r.P[0] + 2, 53], [S.r.P[0] - 8, 58], [S.r.P[0] - 21, 56]]), '#6b35a0'); },
  body: S => { const [x, y] = S.r.T, q = S.r.P; S.c.fill(or(ell(x - 9, y, 3.4, 5), ell(x + 11, y, 3.4, 5), poly([[x - 3, y - 3], [x + 6, y - 3], [x + 1.5, y + 3]])), S.sk, (a, b) => S.torso(a, b) && S.c.get(a, b) !== INK); S.c.line(x - 4, y + 7, x, y + 8, '#c9c2b4').line(x + 3, y + 8, x + 7, y + 7, '#c9c2b4'); S.c.part(box(q[0] - 9, q[1] - 4, 19, 4), '#4a2a6b', { shade: 0 }); S.c.fill(box(Math.round(q[0]) - 1, q[1] - 5, 5, 6), '#ffcf30'); },
  under: S => { S.c.fill(and(ell(S.x, S.y, 10, 9), (a, b) => b > S.y + 6 && (a < S.x || b > S.y + 8)), '#8a6250', (a, b) => S.c.get(a, b) !== INK); },
  hair: S => { mop(S, '#231d2e', { line: -4, r: 11, spikes: [[-6, -7, -8, -13], [-1, -8, -1, -15], [4, -8, 6, -14], [8, -7, 11, -11]] }); if (S.p !== 'hurt') { S.c.line(S.x - 3, S.y - 3, S.x + 2, S.y - 1, INK, 2).line(S.x + 5, S.y - 1, S.x + 9, S.y - 3, INK, 2); } S.c.line(S.x + 2, S.y + 6, S.x + 6, S.y + 6, '#231d2e'); },
  hand: (S, x, y) => { const sh = [S.r.T[0] + 11, S.r.T[1] + 2]; band(S.c, sh, bend(sh, [x, y], .7), 5.2, .75); const a = { slash: .5, cast: -1.45, up: -1.75, run: -1.2 }[S.p] ?? -1.35, u = [Math.cos(a), Math.sin(a)], at = (d, e) => [x + u[0] * d - u[1] * e, y + u[1] * d + u[0] * e], L = S.p === 'slash' ? 9 : S.p === 'up' ? 13 : 16; S.c.part(cap(...at(-9, 0), ...at(L, 0), 1.1), '#b98a52', { shade: 1 }); S.c.part(poly([at(L - 3, 0), at(L + 2, 0), at(L, 11), at(L - 5, 10)]), '#c3cad8'); S.c.part(ell(x, y, 3.6), S.sk); } }, p);

// 2コスト
K.baachau = p => human({ small: .1, skin: '#f6cba4', top: '#fdf9f0', sleeve: '#fdf9f0', robe: 1, w: 7, bw: 8, pants: '#fff', face: { dx: 0, cheek: '#ff9a8a' },
  behind: S => S.c.part(ell(S.x - 10, S.y - 9, 5.5), '#c9c4d6'),
  body: S => { S.c.fill(box(0, 53, 64, 8), '#7a4aa8', S.torso); S.c.line(S.r.T[0] - 2, S.r.T[1] - 2, S.r.T[0] + 2, S.r.T[1] + 4, '#7a4aa8', 2).line(S.r.T[0] + 6, S.r.T[1] - 2, S.r.T[0] + 3, S.r.T[1] + 4, '#7a4aa8', 2); },
  hair: S => { mop(S, '#d9d5e4', { line: -5 }); S.c.line(S.x - 14, S.y - 13, S.x - 7, S.y - 6, '#e84a3f', 2); if (S.p !== 'hurt') for (const a of [-1, 7]) { for (let i = 0; i < 5; i++) S.c.set(S.x + a - 1 + i, S.y, '#c28a2a').set(S.x + a - 1 + i, S.y + 5, '#c28a2a').set(S.x + a - 2, S.y + 1 + i * .8, '#c28a2a').set(S.x + a + 4, S.y + 1 + i * .8, '#c28a2a'); } },
  hand: (S, x, y) => { S.c.line(x, y + 2, x + 4, y - 11, '#b98a52', 2); S.c.part(and(ell(x + 6, y - 14, 5.5, 5), (a, b) => b > y - 15), '#d3d9e4'); S.c.fill(box(x + 2, y - 15, 9, 1), '#e58a2f'); } }, p);
K.unago = p => human({ small: .1, skin: '#8fb45a', top: '#e8d79a', sleeve: '#8fb45a', pants: '#8fb45a', shoes: '#6f9446', w: 8, belly: 10, arm: 3, hr: [11.5, 9.5], face: { dot: 1, dy: -1, my: 60 }, // カジリガメ: トウモロコシ農家のカメ
  behind: S => { const x = (S.r.T[0] + S.r.P[0]) / 2 - 6, y = (S.r.T[1] + S.r.P[1]) / 2 + 1; S.c.part(poly([[S.r.P[0] - 6, S.r.P[1] - 1], [S.r.P[0] - 24, S.r.P[1] + 7], [S.r.P[0] - 6, S.r.P[1] + 6]]), '#8fb45a'); S.c.part(or(ell(x, y, 14, 15), ...[2.3, 2.8, 3.3, 3.8].map(a => poly([[x + Math.cos(a - .22) * 13, y + Math.sin(a - .22) * 14], [x + Math.cos(a) * 20, y + Math.sin(a) * 20], [x + Math.cos(a + .22) * 13, y + Math.sin(a + .22) * 14]]))), '#7a5a34'); for (const [a, b] of [[-9, -6], [-10, 4]]) S.c.part(ell(x + a, y + b, 3, 3.6), '#a8803f', { shade: 1 }); },
  body: S => { const [x, y] = S.r.T; for (const i of [5, 10]) S.c.line(x - 5, y + i, x + 8, y + i, '#c0a860'); },
  under: S => { S.c.part(or(ell(S.x + 7, S.y + 6, 8, 3.6), poly([[S.x + 11, S.y + 2], [S.x + 17, S.y + 5], [S.x + 15, S.y + 11], [S.x + 11, S.y + 8]])), '#a9c874'); const o = S.r.face === 'a' ? 3 : 0; if (o) S.c.part(poly([[S.x + 1, S.y + 6], [S.x + 14, S.y + 6], [S.x + 11, S.y + 11], [S.x + 3, S.y + 11]]), '#c3303c', { shade: 0 }); else S.c.line(S.x + 1, S.y + 7, S.x + 12, S.y + 7, INK); S.c.set(S.x + 13, S.y + 3, INK); },
  hair: S => { S.c.part(ell(S.x - 1, S.y - 10, 8.5, 6), '#f0d070'); S.c.part(ell(S.x - 1, S.y - 7, 15, 2.6), '#f0d070'); S.c.fill(and(ell(S.x - 1, S.y - 10, 8.5, 6), (a, b) => b > S.y - 12 && b < S.y - 9), '#c0392b', (a, b) => S.c.get(a, b) !== INK); },
  hand: (S, x, y) => { const a = { slash: .1, cast: -.7, up: -1.2 }[S.p] ?? -1.1, u = [Math.cos(a), Math.sin(a)], at = (d, e) => [x + u[0] * d - u[1] * e, y + u[1] * d + u[0] * e], L = S.p === 'slash' || S.p === 'cast' ? 8 : 13, f = cap(...at(2, 0), ...at(L, 0), 4, 2.8); S.c.part(f, '#ffd23a'); S.c.fill(f, '#e0982a', (i, j) => S.c.get(i, j) !== INK && ((i + j) % 3 === 0 && (i - j + 90) % 3 === 0)); S.c.part(or(poly([at(-4, 0), at(1, -6), at(8, -5), at(3, -1)]), poly([at(-4, 0), at(1, 6), at(8, 5), at(3, 1)])), '#4c9a4a'); } }, p);
K.urupc = p => human({ skin: '#ffe6c8', top: '#3a4152', sleeve: '#3a4152', pants: '#4a5a4a', shoes: '#e6e3b0', face: { iris: '#7fa03a', sleepy: 1, bag: '#d8a890' }, // uru-PC: 淡い金髪の眠い目・背中のPCが本体(兜つき)
  behind: S => { const [x, y] = S.r.T, c = S.c; const X = x - 24, Y = y - 12; c.part(box(X, Y, 19, 32), '#23283a'); c.part(box(X + 2, Y + 2, 13, 28), '#111522', { shade: 0 }); ['#ff5f8f', '#56f0d0', '#ffd23a'].forEach((q, i) => { c.fill(and(ell(X + 8, Y + 6 + i * 9, 4), not(ell(X + 8, Y + 6 + i * 9, 1.8))), q); }); for (const d of [-1, 1]) c.part(poly([[X + 9, Y - 1], [X + 9 + d * 6, Y - 3], [X + 9 + d * 9, Y - 10], [X + 9 + d * 4, Y - 6], [X + 9, Y - 5]]), '#ffcf30'); c.part(ell(X + 9, Y - 2, 2), '#ff5f5f', { shade: 0 }); },
  body: S => { const [x, y] = S.r.T; S.c.line(x - 5, y - 2, x - 4, y + 12, '#56f0d0', 2).line(x + 6, y - 2, x + 6, y + 12, '#56f0d0', 1); },
  hair: S => { mop(S, '#e6e3a8', { line: -2, spikes: [[-10, 1, -15, 9], [-1, -4, -3, 1], [5, -4, 3, 3], [10, -4, 12, 4]] }); phones(S, '#2b3040', '#56f0d0'); },
  hand: (S, x, y) => { S.c.line(x, y, x - 8, y + 6, '#111522'); S.c.part(ell(x + 3, y - 2, 4.5, 6, .4), '#f6f8ff'); S.c.line(x + 4, y - 7, x + 4, y - 3, '#56f0d0'); } }, p);
K.pakaan = p => thing({ hw: 17, glove: '#f1ede2', limb: '#cfc6b4', shoes: '#f1ede2', dy: 3, face: { my: 40 }, // ぱかあん: 穴のあいた壺の殻から、白くて長い首がのびる
  shape: S => 0,
  front: S => { const { x, y, c } = S, op = { idle: 0, run: 1, slash: 0, cast: 3, hurt: -8, up: 4 }[S.p], t = { idle: 3, run: 7, slash: 13, cast: 10, hurt: -4, up: 3 }[S.p], hx = x + t, hy = y - 27 - op + (S.p === 'slash' ? 8 : 0), W = '#f1ede2', big = S.p === 'slash' || S.p === 'cast';
    c.part(or(cap(x, y - 4, x + t * .25, y - 15, 4.6, 3.8), cap(x + t * .25, y - 15, hx, hy, 3.8)), W);
    if (big) { c.part(poly([[hx + 1, hy], [hx + 13, hy - 5], [hx + 12, hy + 7], [hx + 2, hy + 6]]), '#8a1f3a', { shade: 0 }); c.part(or(ell(hx + 1, hy - 3, 8, 5), ell(hx + 8, hy - 5, 5.5, 3)), W); c.part(cap(hx + 1, hy + 6, hx + 10, hy + 7, 2.2), W); face(c, hx, hy - 4, 'a', { dot: 1, gap: 5, my: 40 }); }
    else { c.part(or(ell(hx + 2, hy, 8.5, 6.3), ell(hx + 7, hy + 1.5, 5.5, 4)), W); face(c, hx + 1, hy, S.r.face, { dot: 1, gap: 6, my: 4, cheek: '#ffb0a0' }); }
    const sh = or(and(ell(x, y + 3, 19, 14), (a, b) => b < y + 15), box(x - 14, y + 8, 29, 7)); c.part(sh, '#7b3fa8'); c.fill(and(sh, (a, b) => b > y + 8 && b < y + 11), '#5a2a82', (a, b) => c.get(a, b) !== INK);
    for (const [a, b, r] of [[-10, 1, 4], [1, 3, 4.6], [12, 1, 4]]) { c.part(ell(x + a, y + b, r), W, { shade: 1 }); c.fill(ell(x + a, y + b, r - 2.4), '#5a2a82'); } c.part(ell(x + .5, y - 9, 8, 2.8), '#9a5fd0', { shade: 1 }); c.part(cap(x, y - 9, x + t * .1, y - 13, 4.2, 4), W, { noline: 1 }); } }, p);
const hash = (S, x, y, s, c = '#ffd23a') => S.c.part(or(cap(x - s * .35, y - s, x - s * .55, y + s, 1.3), cap(x + s * .55, y - s, x + s * .35, y + s, 1.3), cap(x - s, y - s * .4, x + s, y - s * .4, 1.3), cap(x - s, y + s * .45, x + s, y + s * .45, 1.3)), c);
K.sutomo = p => human({ skin: '#5fa3dc', glove: '#f7dcb8', top: '#ffd84a', sleeve: '#ffd84a', pants: '#5b6a8a', shoes: '#ff9a3a', w: 5, bw: 4, arm: 2, hr: [13, 11.5], face: { my: 60 }, // #すとも: まんまるアザラシ顔のやせたゲーム作者。頭に水色の殻
  body: S => { const [x, y] = S.r.T; S.c.art(x - 2, y + 5, ['.a.a.', 'aaaaa', '.a.a.', 'aaaaa', '.a.a.'], { a: '#3a7fc0' }); },
  under: S => { const { x, y, c } = S; c.part(ell(x - 11, y - 7, 3.6, 3.6), '#5fa3dc'); c.part(ell(x, y, 13, 11.5), '#5fa3dc'); },
  hair: S => { const { x, y, c } = S, k = S.r.face; c.fill(ell(x, y, 12, 10.5), '#5fa3dc', (a, b) => ['#ffffff', INK].includes(c.get(a, b)) && a > x - 5 && b > y - 5); for (const [a, b] of [[-8, 2], [-6, 5], [-9, 5]]) c.fill(ell(x + a, y + b, 1), '#3f7fb8');
    c.part(ell(x + 5, y + 6, 8, 4.5), '#f8ecd2'); if (k === 'a') c.part(ell(x + 5, y + 7, 3.6, 2.6), '#c3303c', { shade: 0 }); else c.line(x + 1, y + 6, x + 5, y + 7, INK).line(x + 5, y + 7, x + 9, y + 6, INK); for (const a of [1, 8]) c.fill(box(Math.round(x) + a, Math.round(y) + 7, 2, 3), '#ffffff'); c.part(ell(x + 5, y + 3, 1.6, 1), '#2b2633', { shade: 0, noline: 1 }); face(c, x - 1, y - 1, k, { dot: 1, gap: 9, my: 60 });
    c.part(and(ell(x - .5, y - 2, 13.5, 13), (a, b) => b < y - 10 + Math.abs(((a - x + 30) % 6) - 3)), '#c5ecfb'); c.part(ell(x + 5, y - 13, 1), '#ffd84a', { shade: 0, noline: 1 }); },
  hand: (S, x, y) => { if (S.p === 'idle' || S.p === 'run' || S.p === 'hurt') { S.c.line(x, y + 5, x + 3, y - 7, '#c3cad8', 2); S.c.part(or(ell(x + 4, y - 11, 5.5, 4.5), cap(x + 3, y - 8, x + 6, y - 1, 1.6, 1)), '#ffe08a'); for (const i of [-3, 0, 3]) S.c.line(x + i + 1, y - 13, x + i + 5, y - 9, '#d89a3a'); return; } x = Math.min(51, Math.round(x)); y = Math.round(y); S.c.part(poly([[x - 2, y - 15], [x + 10, y - 15], [x + 10, y - 2], [x - 2, y - 2]]), '#8a92a8'); S.c.fill(box(x, y - 12, 9, 7), '#ffd23a'); S.c.art(x + 2, y - 11, ['.a.a.', 'aaaaa', '.a.a.', 'aaaaa', '.a.a.'], { a: '#e2342c' }); } }, p);

// 3コスト
K.amaryllis = p => { // ぴじゅう先輩: 白衣の研究者が、だれかの背中に便乗している
  const m = human({ small: .4, skin: '#9aa2b8', top: '#7d86a0', pants: '#5b6480', shoes: '#4a5270', w: 6, hr: [8, 7.5], face: { dot: 1, gap: 6, my: 40 } }, p), c = new Cv(), r = RIG[p];
  const hx = r.H[0], hy = 60 - (60 - r.H[1]) * .6, x = hx - 7, y = hy - 18, W = '#fbfaf6', k = r.face;
  c.part(poly([[x - 6, y + 7], [x + 7, y + 7], [x + 9, y + 26], [x - 4, y + 29], [x - 15, y + 30 + (p === 'run' ? -5 : 0)]]), W);
  c.part(limb([x - 4, y + 11], p === 'up' ? [x - 15, y + 1] : [x + 2, y + 20], 2.4, -1), W);
  m.d.forEach((v, i) => { if (v) c.d[i] = v; });
  c.part(cap(x + 1, y + 27, x + 14, y + 30, 2.6), '#3b4560'); c.part(ell(x + 17, y + 31, 3.4, 2.6), '#8a5a3a');
  c.part(or(ell(x, y, 10, 9), ell(x - 8, y + 2, 2.5)), '#ffdcbc');
  face(c, x, y + 2, k, { dot: 1, gap: 7, cheek: '#ff9fae' });
  mop({ c, x, y }, '#7a3b4e', { line: -2, r: 10.8, spikes: [[-8, 0, -13, 5], [-3, -8, -8, -14], [3, -8, 3, -14], [8, -6, 12, -10], [3, -4, 1, 1], [7, -4, 9, 1]] });
  if (k !== 'x') specs({ c, x, y }, '#3a3646', 7);
  const F = { idle: [x + 20, y + 13], run: [x + 20, y + 9], slash: [x + 19, y + 17], cast: [x + 21, y + 9], hurt: [x + 20, y + 4], up: [x + 19, y] }[p];
  c.part(limb([x + 5, y + 11], F, 2.5, .6), W); c.part(ell(...F, 2.6), '#ffdcbc');
  const [a, b] = F; c.part(or(box(Math.round(a) + 1, Math.round(b) - 12, 4, 7), ell(a + 3, b - 4, 5.5, 5)), '#dff3f6', { shade: 1 }); c.fill(and(ell(a + 3, b - 4, 4.6, 4.2), (i, j) => j > b - 5), '#f25c9a'); c.set(a + 2, b - 3, '#ffffff').set(a + 5, b - 2, '#ffffff');
  if (p === 'cast' || p === 'up') for (const [i, j] of [[1, -15], [5, -17], [2, -20]]) c.part(ell(a + i, b + j, 1), '#ff9fc4', { shade: 0 });
  return c; };
K.jun3 = p => human({ skin: '#fbe3d0', top: '#2b2f3d', sleeve: '#dfe3ec', pants: '#3a3f52', shoes: '#20232e', glove: '#20232e', face: { iris: '#6fe02a', angry: 1 }, // jun3: 黒髪に緑の目・FPSの装備
  body: S => { const [x, y] = S.r.T; S.c.line(x - 5, y + 2, x + 6, y + 2, '#8dff3a').line(x + 1, y + 3, x + 1, y + 12, '#8dff3a'); for (const a of [-5, 3]) S.c.part(box(Math.round(x) + a, Math.round(y) + 7, 4, 5), '#5a6178', { shade: 1 }); },
  hair: S => { const { x, y, c } = S; mop(S, '#2a2836', { line: -2, spikes: [[-10, 1, -17, 8], [-7, -7, -15, -11], [0, -9, -3, -16], [6, -8, 10, -14], [1, -4, -1, 3], [6, -4, 5, 2], [10, -4, 13, 5]] }); c.line(x + 3, y - 10, x + 5, y - 2, '#e8ecf4', 2).line(x - 6, y - 9, x - 9, y + 2, '#e8ecf4', 1); phones(S, '#e8ecf4', '#8dff3a'); c.line(x - 9, y + 6, x, y + 9, INK, 2); c.set(x + 1, y + 9, '#8dff3a').set(x + 2, y + 9, '#8dff3a'); },
  hand: (S, x, y) => { const a = { slash: .1, cast: 0, up: -1.1, hurt: -.6, run: -.3 }[S.p] ?? -.15, u = [Math.cos(a), Math.sin(a)], X = Math.min(x, 46), at = (d, e) => [X + u[0] * d - u[1] * e, y + u[1] * d + u[0] * e], q = (...v) => poly(v.map(z => at(...z))); S.c.part(q([-9, -5], [8, -5], [8, 0], [-9, 1]), '#e8ecf4'); S.c.part(q([8, -4], [15, -4], [15, -1.5], [8, -1.5]), '#3a3f52', { shade: 1 }); S.c.part(q([-3, -8], [4, -8], [4, -5], [-3, -5]), '#3a3f52', { shade: 0 }); S.c.part(q([3, 0], [6, 0], [7, 7], [4, 7]), '#3a3f52', { shade: 1 }); S.c.line(...at(-6, -2), ...at(6, -2), '#6fe02a'); S.c.part(ell(X, y + 1, 2.8), '#20232e'); if (S.p === 'cast') S.c.part(q([15, -8], [17, -4], [18, -3], [17, -1], [15, 3]), '#c8ff6a', { shade: 0 }); } }, p);
K.madara = p => human({ skin: '#f7c79a', top: '#24314f', sleeve: '#24314f', pants: '#5b5a6b', shoes: '#8a2b2b', w: 7, face: { iris: '#7b3fb0', my: 6 }, // Ururun: 兜(歴史)・カード・パズルの玉
  behind: S => { ORB.forEach((q, i) => { const a = 2.2 + i * .62 + (S.p === 'cast' ? .3 : 0), R = S.p === 'cast' || S.p === 'up' ? 25 : 23, x = S.r.T[0] - 1 + Math.cos(a) * R, y = S.r.T[1] - 1 + Math.sin(a) * R; if (x > 4 && x < 60 && y > 4) { S.c.part(ell(x, y, 3.4), q); S.c.set(x + 1, y - 2, '#ffffff').set(x, y - 2, '#ffffff'); } }); },
  body: S => { const [x, y] = S.r.T, q = S.r.P; S.c.part(poly([[x - 7, y - 2], [x - 2, y - 2], [q[0] - 1, q[1] + 6], [q[0] - 9, q[1] + 6]]), '#b3203a'); S.c.part(poly([[x + 5, y - 2], [x + 8, y - 2], [q[0] + 9, q[1] + 6], [q[0] + 4, q[1] + 6]]), '#b3203a'); S.c.line(q[0] - 7, q[1] + 4, q[0] - 2, q[1] + 4, '#ffcf30').line(q[0] + 5, q[1] + 4, q[0] + 8, q[1] + 4, '#ffcf30'); },
  hair: S => { const { x, y, c } = S; c.part(poly([[x - 11, y - 5], [x - 4, y - 5], [x - 7, y + 9], [x - 17, y + 8]]), '#3a4468'); for (const i of [0, 4, 8]) c.line(x - 12 - i * .4, y - 1 + i, x - 6, y - 1 + i, '#b3203a'); c.part(and(ell(x - .5, y - 3, 13, 10), (a, b) => b < y - 4), '#3a4468'); c.part(poly([[x - 11, y - 6], [x + 13, y - 6], [x + 16, y - 2], [x - 10, y - 3]]), '#2b3350', { shade: 0 }); for (const d of [-1, 1]) c.part(poly([[x + 5, y - 6], [x + 5 + d * 7, y - 9], [x + 5 + d * 10, y - 17], [x + 5 + d * 4, y - 12], [x + 5, y - 10]]), '#ffcf30'); c.part(ell(x + 5, y - 8, 2.2), '#ff5f5f', { shade: 0 }); },
  hand: (S, x, y) => { const f = (d, k) => poly([[x + 1 + d, y - 1], [x + 8 + d, y - 1 + k], [x + 8 + d + k, y - 12 + k], [x + 1 + d + k, y - 13]]); S.c.part(f(-3, -1), '#7b6cff'); S.c.part(f(1, 1), '#f6f0dc'); S.c.fill(box(x + 4, y - 10, 5, 5), '#7b3fb0'); S.c.set(x + 6, y - 8, '#ffcf30').set(x + 5, y - 7, '#ffcf30').set(x + 7, y - 7, '#ffcf30').line(x + 4, y - 3, x + 7, y - 3, '#a89a78'); } }, p);
K.darashinai = p => human({ skin: '#f0bd92', top: '#f4f3ee', sleeve: '#f4f3ee', pants: '#5b5a6b', shoes: '#8a5a3a', face: { sleepy: 1, bag: '#b07a72', smile: 1 },
  body: S => { const [x, y] = S.r.T, q = S.r.P; S.c.fill(poly([[x - 2, y - 2], [x + 6, y - 2], [q[0] + 5, q[1] + 2], [q[0] - 1, q[1] + 2]]), '#f0c93c', S.torso); S.c.line(x + 2, y, x + 4, y + 9, '#b3323c', 2); S.c.line(x - 2, y - 2, q[0] - 1, q[1], '#a9a7a0'); },
  under: S => { for (let i = 0; i < 7; i++) S.c.set(S.x + 1 + i * 1.4, S.y + 9 - Math.abs(i - 3) * .3, '#a87a5c'); },
  hair: S => mop(S, '#6b4a34', { line: -3, spikes: [[-9, 2, -16, 6], [-8, -6, -16, -9], [-3, -9, -8, -19], [3, -9, 6, -18], [9, -7, 15, -12], [4, -4, 1, 2], [9, -4, 11, 2]] }),
  hand: (S, x, y) => { S.c.part(box(Math.round(x), Math.round(y) - 7, 8, 8), '#ffffff'); S.c.part(and(ell(x + 9, y - 3, 3, 3), not(ell(x + 9, y - 3, 1.2, 1.2))), '#ffffff', { shade: 0 }); S.c.fill(box(Math.round(x) + 1, Math.round(y) - 7, 6, 2), '#5b3420'); if (S.p !== 'hurt') S.c.set(x + 2, y - 10, '#ffffff').set(x + 3, y - 12, '#ffffff').set(x + 5, y - 11, '#ffffff').set(x + 4, y - 13, '#ffffff'); } }, p);

// 4コスト
K.kagirepu = p => { // ゆーりんちー: 先輩を後ろに乗せて安全運転
  const c = new Cv(), k = RIG[p].face, q = { idle: [0, 0, 0], run: [1, -1, 0], slash: [2, 0, .1], cast: [1, 0, 0], hurt: [0, 0, -.12], up: [0, -5, -.1] }[p], R = '#2f8f7a', P = '#9aa2b8';
  const at = (x, y) => { const a = (x - 32) * .93, b = y - 50; return [31 + q[0] + a * Math.cos(q[2]) - b * Math.sin(q[2]), 50 + q[1] + a * Math.sin(q[2]) + b * Math.cos(q[2])]; }, pl = z => poly(z.map(v => at(...v))), el = (x, y, a, b = a) => ell(...at(x, y), a, b);
  c.part(pl([[6, 34], [20, 34], [21, 46], [5, 46]]), '#7d86a0'); c.part(el(13, 27, 7.5, 7), P); { const [x, y] = at(12, 28); face(c, x, y, k === 'a' ? 'h' : k, { dot: 1, gap: 5, my: 40 }); }
  if (p === 'up' || p === 'cast') c.part(limb(at(9, 37), at(4, 22), 2, -1), '#7d86a0').part(el(4, 21, 2.4), P);
  c.part(pl([[25, 31], [38, 31], [40, 46], [24, 46]]), R); c.fill(pl([[30, 31], [37, 31], [34, 37]]), '#ffffff'); c.line(...at(34, 31), ...at(34, 37), '#d8262c', 2);
  const [hx, hy] = at(32, 20); c.part(or(ell(hx, hy, 10.5, 9.7), ell(hx - 8.5, hy + 2, 2.5)), '#f0bd92'); face(c, hx, hy + 2, k, { iris: '#7a4a2a' });
  mop({ c, x: hx, y: hy }, '#6b4a34', { line: -3, r: 11.6, spikes: [[-9, 0, -12, 6], [2, -5, -1, 0], [7, -5, 10, 0]] });
  c.part(pl([[46, 41], [51, 41], [47, 27], [44, 27]]), '#bfe6f2', { shade: 1 });
  c.part(pl([[2, 41], [22, 41], [24, 44], [42, 44], [44, 40], [56, 42], [61, 46], [61, 55], [1, 55]]), '#e8b52a'); c.fill(pl([[2, 51], [60, 51], [60, 53], [2, 53]]), '#fbf3da');
  c.line(...at(24, 45), ...at(24, 53), '#8a6410').line(...at(42, 45), ...at(42, 53), '#8a6410').line(...at(37, 47), ...at(40, 47), '#8a6410');
  c.part(el(59, 47, 2.4, 2.6), p === 'cast' || p === 'slash' ? '#ffffff' : '#fff0a0', { shade: 0 }); c.fill(pl([[1, 44], [4, 44], [4, 48], [1, 48]]), '#e2342c');
  c.part(limb(at(28, 37), at(42, 37), 2.2, .5), '#f6f3ea'); c.line(...at(41, 42), ...at(45, 33), INK, 2); c.part(el(42.5, 37, 2.4), '#4a3428');
  for (const x of [14, 49]) { const [a, b] = at(x, 55); c.part(ell(a, Math.min(b, 56), 5.6), '#2b2633'); c.part(ell(a, Math.min(b, 56), 2.2), '#c3cad8', { shade: 0 }); }
  if (p === 'run' || p === 'slash') for (const [x, y] of [[1, 59], [5, 61]]) c.part(ell(x + q[0], y, 1.6), '#e6dcc4', { shade: 0 });
  return c; };
K.akujiking = p => { // 料理するアクジキング: 体のほとんどが口の黒い怪獣。口から伸びる腕でフライパンとナスを持つ
  const c = new Cv(), [ox, oy] = { idle: [0, 0], run: [1, -2], slash: [5, 3], cast: [-2, 0], hurt: [-4, 2], up: [0, -1] }[p], x = 28 + ox, y = 41 + oy, K0 = '#34303f', Y = '#ffcf30', open = { idle: 8, run: 9, slash: 12, cast: 12, hurt: 6, up: 11 }[p], on = (a, b) => c.get(a, b) !== INK;
  c.part(poly([[x - 10, y + 2], [x - 26, y - 4], [x - 24, y + 4], [x - 27, y + 9], [x - 10, y + 13]]), K0); c.fill(box(x - 22, y - 3, 3, 14), Y, (a, b) => on(a, b) && c.get(a, b) != null && a < x - 14);
  for (const f of [RIG[p].b, RIG[p].f]) { c.part(cap(f[0] < 30 ? x - 9 : x + 9, y + 10, f[0], 56, 4.6), K0); c.part(and(ell(f[0] + 1, 59, 5.6, 3.4), (a, b) => b <= 60), dk(K0, .8)); for (const i of [0, 3]) c.set(f[0] + 1 + i, 59, Y).set(f[0] + 2 + i, 59, Y); }
  const A = { idle: [x - 20, y + 7], run: [x - 22, y + 3], slash: [x - 22, y - 9], cast: [x - 21, y + 5], hurt: [x - 20, y - 12], up: [x - 22, y - 18] }[p].map((v, i) => i ? v : Math.max(8, v)), F = { idle: [x + 21, y + 6], run: [x + 22, y - 1], slash: [x + 22, y + 8], cast: [x + 22, y - 7], hurt: [x + 20, y - 11], up: [x + 20, y - 15] }[p];
  const body = or(ell(x, y, 18.5, 16.5), ell(x, y - 7, 15, 13)); c.part(body, K0); for (const a of [-15, 12]) c.fill(poly([[x + a, y - 12], [x + a + 4, y - 14], [x + a + 5, y + 14], [x + a + 1, y + 12]]), Y, (u, v) => on(u, v) && body(u, v));
  c.part(ell(x + 1, y + 3, 13.5, open), '#6b1f4a', { shade: 0 }); c.fill(ell(x + 1, y + 4, 9.5, open - 4), '#2a0c22'); const lip = d => Math.sqrt(Math.max(0, 1 - (d / 14) ** 2)) * open;
  for (const d of [-9, -4, 1, 6, 11]) { const t = lip(d - 1); c.fill(poly([[x + d - 2.4, y + 3 - t], [x + d + 2.4, y + 3 - t], [x + d, y + 7.4 - t]]), '#fff8e8').fill(poly([[x + d - 2.4, y + 3 + t], [x + d + 2.4, y + 3 + t], [x + d, y - .6 + t + .8]]), '#fff8e8'); }
  c.part(ell(x + 2, y - 17, 9, 6.5), K0); face(c, x, y - 16, RIG[p].face, { iris: '#ff4a4a', eye: 'xh'.includes(RIG[p].face) ? '#ff6a5a' : INK, angry: RIG[p].face === 'n', gap: 6, my: 40 }); // 小さい頭
  c.part(or(ell(x - 4, y - 29, 5, 4.4), ell(x + 2, y - 31, 6, 5), ell(x + 8, y - 29, 5, 4.4), box(x - 6, y - 28, 17, 6)), '#ffffff', { dark: '#c9c6d8' }); c.part(box(x - 7, y - 23, 19, 2), Y, { shade: 0 });
  for (const [e, q] of [[A, -1], [F, 1]]) { const m = [x + 1 + q * 5, y + 5], arm = limb(m, e, 2.6, q * -.8); c.part(arm, '#8a5fc0'); c.part(or(cap(e[0], e[1], e[0] + q * 4, e[1] - 4, 1.7), cap(e[0], e[1], e[0] + q * 5, e[1] + 2, 1.7)), '#8a5fc0'); if (q > 0) band(c, m, e, 3.4, .62); }
  c.part(ell(A[0] - 3, A[1] + 1, 4, 5.6), '#7440ab'); c.part(or(box(A[0] - 6, A[1] - 6, 6, 2), box(A[0] - 4, A[1] - 9, 2, 3)), '#4c9a4a', { shade: 0 }); c.set(A[0] - 2, A[1] - 1, '#c39be8').set(A[0] - 2, A[1], '#c39be8');
  const f = [Math.min(50, F[0]), F[1]]; c.line(f[0] + 1, f[1], f[0] + 5, f[1] - 3, '#2b2633', 3); c.part(ell(f[0] + 6, f[1] - 6, 7, 3.6, -.12), '#6a6f82'); c.fill(ell(f[0] + 6, f[1] - 6.6, 5, 2), '#3a3646'); c.part(or(ell(f[0] + 4, f[1] - 9, 3.4, 2.6), ell(f[0] + 8, f[1] - 9, 3, 2.4)), '#e8a03a');
  return c; };
K.tsuwa = p => human({ skin: '#f6cfae', top: '#c0343c', sleeve: '#f6cfae', pants: '#34303f', shoes: '#f0f0f6', w: 10, bw: 7, arm: 3.8, fist: 3.4, face: { iris: '#8a5a3a', sleepy: 1, bag: '#8a6aa0', smile: 1 }, // 通話1500時間: 灰紫の髪・赤い上着・筋トレとゲーム
  behind: S => { const [x, y] = S.r.T; S.c.part(poly([[x - 3, y - 3], [x - 17, y + 4], [x - 22, y + 14], [x - 14, y + 12], [x - 4, y + 5]]), '#8f1f2c'); },
  back: (S, x, y) => { S.c.part(box(Math.round(x) - 9, Math.round(y) - 1, 14, 6), '#3a3f52'); S.c.part(ell(x - 6, y - 4, 2.2), '#e2342c', { shade: 0 }); for (const i of [0, 3]) S.c.fill(box(Math.round(x) - 1 + i, Math.round(y), 2, 2), ['#ffd23a', '#56f0d0'][i / 3]); },
  body: S => { const [x, y] = S.r.T; S.c.part(or(ell(x + 1, y - 1, 9.5, 3.4)), '#8f1f2c'); S.c.line(x - 5, y + 8, x, y + 9, '#8f1f2c').line(x + 3, y + 9, x + 8, y + 8, '#8f1f2c'); },
  hair: S => { mop(S, '#9a8fae', { line: -2, spikes: [[-10, 1, -15, 8], [-6, -8, -10, -14], [0, -4, -2, 2], [5, -4, 4, 2], [10, -4, 13, 4]] }); phones(S, '#3a3f52', '#5865c8'); S.c.line(S.x - 9, S.y + 7, S.x, S.y + 9, INK, 2); S.c.part(ell(S.x + 1, S.y + 9, 1.6), '#3adf7a', { shade: 0 }); },
  mid: (S, x, y) => { x = Math.min(x, 52); S.c.part(cap(x - 7, y, x + 7, y, 1.3), '#c3cad8'); for (const d of [-7, 7]) S.c.part(or(box(Math.round(x + d) - 1.5, y - 6, 4, 13)), '#4a4f66'); } }, p);

// 5コスト
K.unchiking = p => thing({ hw: 18, limb: '#5a3318', glove: '#fff4d8', shoes: '#d8262c', fy: 3, fx: -3, face: { cheek: '#ff9a6a', dot: 0 },
  behind: S => S.c.part(poly([[S.x - 12, S.y - 6], [S.x + 12, S.y - 6], [S.x + 20, S.y + 19], [S.x + 8, S.y + 16], [S.x - 4, S.y + 20], [S.x - 14, S.y + 16], [S.x - 25, S.y + 20]]), '#b3203a'),
  shape: S => { const { x, y, c } = S, t = S.tilt * 30, C = '#9a5f2c'; c.part(ell(x, y + 9, 20, 7.5), C); c.part(ell(x + t * .3, y - 0, 16, 7.5), C); c.part(ell(x + t * .7, y - 9, 11.5, 6.5), C); c.part(or(ell(x + t, y - 16, 6.5, 5), poly([[x - 4 + t, y - 18], [x + 5 + t, y - 17], [x + 5 + t, y - 25]])), C); c.fill(ell(x - 1, y + 4, 13, 6), '#b87a40'); c.line(x + 7 + t * .7, y - 12, x + 9 + t * .7, y - 9, '#e0ac70', 2); c.part(poly([[x - 9 + t, y - 17], [x - 11 + t, y - 27], [x - 5 + t, y - 22], [x + t, y - 31], [x + 5 + t, y - 22], [x + 11 + t, y - 27], [x + 9 + t, y - 17]]), '#ffcf30'); c.fill(box(Math.round(x + t) - 1, y - 22, 3, 3), '#e2342c').fill(box(Math.round(x + t) - 7, y - 20, 2, 2), '#4fa3e8').fill(box(Math.round(x + t) + 6, y - 20, 2, 2), '#4fa3e8'); },
  hand: (S, x, y) => { S.c.line(x - 1, y + 7, x + 4, y - 14, '#ffcf30', 2); S.c.part(ell(x + 5, y - 17, 4.4), '#5fd0c0'); S.c.set(x + 6, y - 19, '#ffffff'); } }, p);
K.chinzaburo = p => human({ skin: '#e6b08a', top: '#fbfaf6', sleeve: '#e6b08a', pants: '#f07a1e', shoes: '#3a3444', w: 10, bw: 8, arm: 3.5, fist: 3.2, hr: [11.5, 11], face: { my: 6 }, // ちんざぶろう: 坊主頭・白いTシャツ・あごひげ。囚人のズボンと鉄球
  back: S => S.c.part(ell(S.r.T[0] - 9, S.r.T[1] + 3, 4.6), '#fbfaf6'),
  body: S => { const [x, y] = S.r.T, q = S.r.P; S.c.part(cap(x + 1, y - 4, x + 1, y - 1, 5), '#e6b08a', { shade: 1 }); for (let i = 0; i <= 8; i++) S.c.part(ell(x - 7 + i * 2, y + 1 + Math.sin(i / 8 * Math.PI) * 5, 1), '#ffcf30', { shade: 0 }); S.c.fill(box(0, q[1] - 1, 64, 3), '#f07a1e', S.torso); },
  under: S => { S.c.fill(and(ell(S.x + 5, S.y + 9, 3.6, 1.8), ell(S.x, S.y, 11, 10.5)), '#6b5046'); S.c.set(S.x + 1, S.y + 5, '#9a7060').set(S.x + 7, S.y + 5, '#9a7060'); },
  hair: S => { const { x, y, c } = S, f = and(ell(x - .5, y - .5, 12, 11.4), cut(S, -5)); c.part(f, '#4a4044', { light: '#6a5e60' }); for (let i = 0; i < 40; i++) { const a = x - 11 + (i * 7) % 22, b = y - 11 + (i * 5) % 11; if (f(a, b) && f(a + 1, b - 1) && f(a - 1, b)) c.set(a, b, '#352d32'); } c.part(ell(x - 9, y + 2, 2.4, 3.2), '#e6b08a', { shade: 1 }); if (S.p !== 'hurt') c.line(x - 3, y - 3, x + 1, y - 3, '#352d32', 2).line(x + 6, y - 3, x + 9, y - 3, '#352d32', 2); },
  mid: (S, x, y) => { const q = { idle: [54, 55], run: [55, 47], slash: [55, 54], cast: [54, 17], hurt: [54, 44], up: [54, 11] }[S.p]; for (let i = 0; i <= 5; i++) S.c.part(ell(x + (q[0] - x) * i / 5, y + (q[1] - y) * i / 5, 1.2), '#9aa2b8', { shade: 0 }); S.c.part(ell(...q, 7), '#3a3a4e'); S.c.line(q[0] - 6, q[1] + 1, q[0] + 6, q[1] + 1, '#d8262c', 2); S.c.fill(ell(q[0] + 2, q[1] - 3, 1.5), '#c9cfe0'); S.c.line(q[0] + 3, q[1] - 7, q[0] + 5, q[1] - 9, '#d9b98a', 2); S.c.set(q[0] + 6, q[1] - 10, '#ffe14a').set(q[0] + 7, q[1] - 11, '#ff7a2f').set(q[0] + 5, q[1] - 11, '#ff7a2f'); },
  hand: S => { const a = [S.r.T[0] + 8, S.r.T[1] + 2], m = bend(a, S.r.F, .7); S.c.part(cap(...a, a[0] + (m[0] - a[0]) * .55, a[1] + (m[1] - a[1]) * .55, 3.6, 4.2), '#fbfaf6'); S.c.fill(ell(a[0] - 3, a[1] + 1, 2.6, 3), '#fbfaf6', (x, y) => S.torso(x, y) && y > S.r.T[1] && S.c.get(x, y) === INK); } }, p);

// 敵
K.c_nasu = p => thing({ hw: 13, limb: '#3a1f52', glove: '#7a45b0', shoes: '#4a2a6b', reach: -2, fy: 0, fx: -3, face: { cheek: '#d88fff' }, shape: S => { const { x, y, c } = S; c.part(or(ell(x, y + 3, 14.5, 13), ell(x + S.tilt * 20, y - 9, 9, 10)), '#6b35a0'); c.line(x + 8, y - 4, x + 10, y + 2, '#c79bf0', 2); const t = S.tilt * 26; c.part(or(poly([[x - 11 + t, y - 9], [x - 9 + t, y - 18], [x + 9 + t, y - 18], [x + 11 + t, y - 9], [x + 5 + t, y - 13], [x + t, y - 8], [x - 5 + t, y - 13]]), cap(x + t, y - 18, x + 3 + t, y - 25, 1.8)), '#4c9a4a'); } }, p);
K.c_karasu = p => { const c = new Cv(), dy = { idle: 0, run: -4, slash: 4, cast: -2, hurt: 3, up: -6 }[p], x = 30 + (p === 'slash' ? 5 : 0), y = 36 + dy, B = '#353052', wy = { idle: 6, run: -16, slash: -14, cast: -18, hurt: 12, up: -18 }[p]; c.part(poly([[x - 8, y + 4], [x - 26, y + 8], [x - 24, y + 14], [x - 6, y + 12]]), B); for (const d of [-3, 4]) c.line(x + d, y + 12, x + d + 1, y + 20, '#e0a030', 2).line(x + d, y + 20, x + d + 4, y + 20, '#e0a030', 1); c.part(or(ell(x, y + 3, 13, 11), ell(x + 7, y - 10, 9, 8.5)), B); c.part(poly([[x + 13, y - 14], [x + 28, y - 8], [x + 13, y - 5]]), '#f0b030'); c.part(poly([[x - 4, y], [x + 6, y + 2], [x - 12, y + wy + 4], [x - 20, y + wy]]), '#5a5288'); face(c, x + 5, y - 10, RIG[p].face, { gap: 5, my: 40, angry: 1 }); return c; };
K.c_mogura = p => thing({ hw: 13, limb: '#5a4030', glove: '#ffb8a8', shoes: '#ffb8a8', reach: -1, fy: -6, fx: -3, dy: 2, face: { my: 40 }, shape: S => { const { x, y, c } = S; c.part(or(ell(x, y + 2, 16, 13), ell(x + 2, y - 8, 12.5, 11)), '#7a5a48'); c.fill(ell(x + 2, y + 7, 9, 6), '#b08a70'); c.part(ell(x + 4, y - 2, 4.5, 3), '#ff8f9f'); c.part(or(and(ell(x + 1, y - 13, 13, 9), (a, b) => b < y - 12), box(x - 12, y - 14, 28, 3)), '#ffcf30'); c.part(ell(x + 6, y - 17, 3), '#fffbe0'); } }, p);
K.c_inoshishi = p => { const c = new Cv(), l = p === 'slash' || p === 'cast', x = 28 + (l ? 5 : 0), y = 38 + (p === 'run' ? -2 : 0), B = '#7a4a34'; for (const [a, b] of [[-14, 0], [-7, 3], [7, 0], [14, 3]]) c.part(cap(x + a, y + 8, x + a + (p === 'run' ? b * 2 - 3 : 0), 58, 3), dk(B)); c.part(or(ell(x - 3, y, 21, 15), ell(x + 13, y - 1 + (l ? 5 : 0), 14, 12)), B); c.part(poly([-20, -13, -6, 1, 8].flatMap((a, i) => [[x + a - 4, y - 11 + Math.abs(i - 2)], [x + a, y - 21 + Math.abs(i - 2) * 1.5]]).concat([[x + 12, y - 10], [x - 4, y - 7]])), '#3a2430'); const h = y + (l ? 5 : 0); c.part(poly([[x + 6, h - 10], [x + 8, h - 19], [x + 14, h - 11]]), B); c.part(ell(x + 26, h + 3, 5.5, 5), '#e8a090'); c.set(x + 25, h + 3, INK).set(x + 28, h + 3, INK).set(x + 25, h + 4, INK).set(x + 28, h + 4, INK); c.part(poly([[x + 16, h + 9], [x + 21, h + 9], [x + 24, h - 1]]), '#fff6e0'); face(c, x + 11, h - 3, RIG[p].face, { angry: 1, my: 40 }); return c; };
K.c_oonasu = p => { const c = K.c_nasu(p); c.part(poly([[21, 14], [19, 4], [25, 9], [31, 1], [37, 9], [43, 4], [41, 14]]), '#ffcf30'); return c; };

if (require.main === module) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [id, f] of Object.entries(K)) for (const p of POSES) f(p).save(`${id}_${p}`);
  const copy = { hanabishi: 'hanabishi', ikoan: 'ikoan', nakamoto: 'moko-tanmen-yasainuki', saruniki: 'saruniki', tamori: 'tamori-club', dorapa: 'dorapa-ishihenjin' };
  for (const [id, d] of Object.entries(copy)) for (const p of POSES) fs.copyFileSync(path.join(ASSET, 'characters', d, 'dot64_poses', p + '.png'), path.join(OUT, `${id}_${p}.png`));
  const arm = { idle: [45, 49], run: [48, 45], slash: [45, 47], cast: [43, 40], hurt: [46, 42], up: [50, 32] }; // 中本野菜抜きにも歴代所長の腕章を付ける(素材集の絵はそのまま。ゲーム用の写しにだけ描く)
  for (const p of POSES) { const c = new Cv(), { px } = readPng(path.join(OUT, `nakamoto_${p}.png`)); for (let i = 0; i < 4096; i++) if (px[i * 4 + 3] > 127) c.d[i] = hex([...px.subarray(i * 4, i * 4 + 3)]); band(c, [arm[p][0] - 5, arm[p][1]], [arm[p][0] + 5, arm[p][1]], 2.6, .5); c.save('nakamoto_' + p); }
  fs.copyFileSync(path.join(ASSET, 'characters/juke-tailner/illust.png'), path.join(OUT, 'juke.png')); // 作者の使用条件: 無加工で使う
  console.log(Object.keys(K).length + '体を描画');
}
module.exports = { K, POSES };
