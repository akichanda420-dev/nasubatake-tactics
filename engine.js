'use strict';
// 画面に依存しない部分: 戦闘(Battle)と試合の進行(Game)。Node からも読める(tools/sim.js)
if (typeof module !== 'undefined') Object.assign(globalThis, require('./data.js'));
const COLS = 7, ROWS = 8, DT = 1 / 30;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HIT = [0, 1, 3, 5, 8, 11, 15, 20], streakGold = n => n >= 6 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0; // 負けたときのダメージの基本値(ステージごと)と、連勝・連敗のコイン。ルール一覧もここから作る
const cube = (c, r) => { const q = c - (r - (r & 1)) / 2; return [q, r, -q - r]; };
const hexd = (a, b) => { const [q, r, s] = cube(a.c, a.r), [e, f, g] = cube(b.c, b.r); return Math.max(Math.abs(q - e), Math.abs(r - f), Math.abs(s - g)); };
const NB = [[[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]], [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]]];
const pos = (c, r) => ({ x: c + (r & 1 ? .5 : 0), y: r }); // 見た目の座標(マス単位)

function countTraits(units) {
  const n = {}; for (const id of new Set(units.map(u => u.id))) for (const t of UNIT[id].traits) n[t] = (n[t] || 0) + 1;
  const lv = {}; for (const t in n) lv[t] = TRAITS[t].bp.filter(b => n[t] >= b).length;
  return { n, lv };
}
function baseStats(id, star) {
  const d = UNIT[id], k = [0, 1, 1.8, 3.24][star], a = [0, 1, 1.5, 2.25][star];
  const [hp, ad, as, res, range] = d.raw || ARCH[d.arch];
  return { hp: Math.round(hp * k * (d.raw ? 1 : COST_HP[d.cost])), ad: Math.round(ad * a * (d.raw ? 1 : COST_AD[d.cost])), as, res: res + (d.raw ? 0 : (d.cost - 1) * 4), range, ad1: ad * (d.raw ? 1 : COST_AD[d.cost]) };
}

class Battle {
  // side = { units: [{uid,id,star,items,c,r}], augs: [] }。r は 0 が最前列
  constructor(A, B, seed) {
    this.r = rng(seed); this.t = 0; this.ev = []; this.q = []; this.u = []; this.over = null; this.hexd = hexd;
    [A, B].forEach((s, team) => s.units.forEach(x => this.u.push(this.make(x, team, team ? COLS - 1 - x.c : x.c, team ? 3 - x.r : 4 + x.r))));
    this.sides = [A, B].map((s, i) => ({ ...countTraits(s.units), augs: s.augs || [] }));
    this.setup();
  }
  make(x, team, c, r) {
    const d = UNIT[x.id], s = baseStats(x.id, x.star), p = pos(c, r);
    const u = { uid: x.uid, id: x.id, d, star: x.star, items: x.items || [], team, c, r, ...p, fx0: p.x, fy0: p.y, mv: 1, max: s.hp, hp: s.hp, ad: s.ad, ad0: s.ad, base: s.ad1, as: s.as, res: s.res, range: s.range, ap: 1, asb: 0, adb: 0, crit: .25, critd: 1.4, vamp: 0, amp: 0, dr: 0,
      sh: [], buffs: [], burnT: 0, stunT: 0, mana: d.mana[0], maxMana: d.mana[1], lock: 0, atk: .2 + this.r() * .3, busy: 0, hits: 0, it: {}, spd: 2.2, face: team ? -1 : 1, dmgOut: 0, dealt: 0, taken: 0, healed: 0, boss: d.boss };
    for (const i of u.items) { const f = itemInfo(i).s; for (const k in f) u.it[k] = (u.it[k] || 0) + f[k]; }
    const f = u.it; u.max += f.hp || 0; u.adb += f.ad || 0; u.ap += f.ap || 0; u.asb += f.as || 0; u.res += f.res || 0; u.mana += f.mana || 0; u.vamp += f.vamp || 0; u.dr += f.dr || 0; u.range += u.range > 1 ? f.range || 0 : 0;
    if (f.cheap) u.maxMana = Math.round(u.maxMana * (1 - Math.min(.4, f.cheap)));
    return u;
  }
  setup() {
    const V = (s, t, a) => s.lv[t] ? a[s.lv[t] - 1] : 0;
    this.sides.forEach((s, team) => {
      const me = this.u.filter(u => u.team === team), foe = this.u.filter(u => u.team !== team), aug = i => s.augs.includes(i);
      for (const u of me) {
        const T = t => u.d.traits.includes(t);
        u.max += aug('hp') ? 180 : 0; if (aug('mana')) u.mana += 20;
        u.res += V(s, 'chain', [35, 85]) * (T('chain') ? 1 : 0) + (s.lv.chain && !T('chain') ? 10 : 0) + (aug('res') ? 22 : 0);
        const ap = V(s, 'shadow', [.2, .5, 1.1]); u.ap += T('shadow') ? ap : ap / 3; if (T('shadow')) u.adb += ap / 2;
        if (T('oji')) { u.crit += V(s, 'oji', [.2, .4, .7]); u.critd += V(s, 'oji', [.15, .4, 1]); u.critAb = s.lv.oji > 0; }
        if (T('uma')) { u.asb += V(s, 'uma', [.22, .45, .8]); if (s.lv.uma) u.spd = 3.4; }
        if (T('kyojin')) { const k = V(s, 'kyojin', [.15, .35, .75]); u.adb += k; u.ap += k; u.mad = V(s, 'kyojin', [.15, .3, .5]); }
        if (T('kazuya')) { u.vamp += V(s, 'kazuya', [.1, .16, .26]); u.punch = V(s, 'kazuya', [.02, .04, .08]); }
        if (T('hunter')) { u.amp += V(s, 'hunter', [.12, .24, .45]); if (s.lv.hunter > 1) u.range++; }
        if (T('train')) u.train = V(s, 'train', [.1, .19, .3]);
        if (T('toran') && s.lv.toran) { u.free = 1; u.dr += V(s, 'toran', [.1, .2, .32]); }
        if (T('yaju') && s.lv.yaju) u.yaju = [V(s, 'yaju', [.05, .09, .16]), V(s, 'yaju', [.08, .18, .4])];
        if (T('ryunen')) u.again = V(s, 'ryunen', [.25, .45, .8]);
        if (T('yama')) u.yama = V(s, 'yama', [8, 14, 26]);
        u.amp += V(s, 'ika', [.06, .13]) * (T('ika') ? 2 : 1);
        if (aug('as')) u.asb += .15; if (aug('pow')) { u.adb += .15; u.ap += .15; } if (aug('vamp')) u.vamp += .12;
        u.farm = V(s, 'shocho', [.03, .05, .08]);
      }
      for (const u of me) if (u.it.ward) this.near(u, 1, team).forEach(a => this.shield(a, u.it.ward, 10));
    });
    for (const u of this.u) { u.max = Math.round(u.max); u.hp = u.max; this.refresh(u); }
  }
  refresh(u) { u.ad = u.ad0 * (1 + u.adb); u.adr = (1 + u.adb); }
  sum(u, s) { let v = 0; for (const b of u.buffs) if (b.s === s) v += b.v; return v; }
  // ---- スキルから使う部品 ----
  live(team) { return this.u.filter(u => u.hp > 0 && u.team === team); }
  foes(u) { return this.live(1 - u.team); }
  allies(u) { return this.live(u.team); }
  near(o, n, team) { return this.live(team).filter(e => hexd(o, e) <= n); }
  nearest(u, n, team = 1 - u.team) { return this.live(team).sort((a, b) => hexd(u, a) - hexd(u, b)).slice(0, n); }
  hurt(u, n) { return this.allies(u).sort((a, b) => a.hp / a.max - b.hp / b.max).slice(0, n); }
  line(u, t) { // u から t の方向へまっすぐ。幅は約1マス
    const dx = t.x - u.x, dy = (t.y - u.y) * .87, L = Math.sqrt(dx * dx + dy * dy) || 1;
    return this.foes(u).filter(e => { if (e === t) return true; const a = e.x - u.x, b = (e.y - u.y) * .87; return (a * dx + b * dy) / L > 0 && Math.abs(a * dy - b * dx) / L < .6; });
  }
  fx(k, o, n, col, to) { this.ev.push({ k, x: o.x, y: o.y, n, col, to: to && { x: to.x, y: to.y }, uid: o.uid }); }
  say(u, s) { this.ev.push({ k: 'say', uid: u.uid, team: u.team, x: u.x, y: u.y, s }); }
  later(dt, f) { this.q.push({ t: this.t + dt, f }); }
  shot(u, t, k, f) { const d = .08 + Math.sqrt((u.x - t.x) * (u.x - t.x) + (u.y - t.y) * (u.y - t.y)) * .055; this.ev.push({ k: 'shot', s: k, from: u, to: t, d }); this.later(d, () => t.hp > 0 && f()); }
  buff(u, s, v, d) { u.buffs.push({ s, v, t: this.t + d }); }
  shield(u, v, d) { u.sh.push({ v, t: this.t + d }); }
  heal(u, v, by = u) { // by = 回復させた人(集計用)
    if (u.hp <= 0) return; if (u.burnT > this.t) v *= .67; const h = Math.min(v, u.max - u.hp); u.hp += h; by.healed += h; if (h > 25) this.ev.push({ k: 'num', uid: u.uid, x: u.x, y: u.y, v: Math.round(h), c: 'h' }); }
  stun(u, d) { if (u.free || u.hp <= 0) return; u.stunT = Math.max(u.stunT, this.t + d * (u.boss ? .4 : 1)); }
  burn(s, u, d) { u.burnT = Math.max(u.burnT, this.t + d); u.burnBy = s; }
  dmg(s, t, v, type, ability) {
    if (t.hp <= 0) return 0;
    let crit = false;
    if (type !== 't') {
      if ((!ability || s.critAb) && this.r() < s.crit) { v *= s.critd + Math.max(0, s.crit - 1); crit = true; }
      v *= 1 + s.amp + (s.it.giant && t.max > 1500 ? s.it.giant : 0) + (this.t > 30 ? (this.t - 30) * .15 : 0);
      const res = (t.res + this.sum(t, 'res')) * (1 - Math.min(.7, this.sum(t, 'shred')));
      v *= 100 / (100 + Math.max(0, res)) * (1 - Math.min(.75, t.dr + this.sum(t, 'dr')));
    }
    const full = v;
    for (const h of t.sh) { const k = Math.min(h.v, v); h.v -= k; v -= k; if (!v) break; }
    const real = Math.min(v, t.hp); t.hp -= v; s.dmgOut += Math.min(full, 9999); const eff = full - v + real; s.dealt += eff; t.taken += eff; // シールドで防いだ分も含み、倒したあとの余りは含まない
    if (t.maxMana && t.lock < this.t) t.mana += Math.min(14, full / t.max * 45);
    if (s.vamp && s.hp > 0) this.heal(s, full * s.vamp);
    if (s.it.shred && s !== t) { const b = t.buffs.find(b => b.k === 'net'); b ? b.t = this.t + 4 : t.buffs.push({ s: 'shred', v: s.it.shred, t: this.t + 4, k: 'net' }); }
    if (ability && s.it.scald) this.burn(s, t, 4);
    if (full > 1) this.ev.push({ k: 'num', uid: t.uid, x: t.x, y: t.y, v: Math.round(Math.min(full, 9999)), c: type, crit });
    if (t.hp <= 0 && t.again) { t.hp = t.max * t.again; t.again = 0; t.burnT = 0; this.say(t, 'もう一年!'); this.fx('guard', t); return real; }
    if (t.hp <= 0) { t.hp = 0; this.ev.push({ k: 'die', u: t }); for (const a of this.foes(t)) if (a.yaju) { this.heal(a, a.max * a.yaju[0]); a.asb += a.yaju[1]; } return real; }
    if (t.mad && t.hp < t.max / 2) { const m = t.mad; t.mad = 0; this.heal(t, t.max * m); this.say(t, '狂'); }
    if (t.it.last && t.hp < t.max * .4) { t.it.last = 0; this.shield(t, t.max * .3, 5); this.fx('guard', t); }
    return real;
  }
  // ---- 1コマ進める ----
  step() {
    if (this.over) return; this.t += DT;
    if (this.q.length) { const now = this.q.filter(e => e.t <= this.t); if (now.length) { this.q = this.q.filter(e => e.t > this.t); now.forEach(e => e.f()); } }
    const tick = (n) => Math.floor(this.t / n) !== Math.floor((this.t - DT) / n);
    const s1 = tick(1), s2 = tick(2), s3 = tick(3), s5 = tick(5);
    for (const u of this.u) {
      if (u.hp <= 0) continue;
      if (u.buffs.length) u.buffs = u.buffs.filter(b => b.t > this.t);
      if (u.sh.length) u.sh = u.sh.filter(b => b.t > this.t && b.v > .5);
      if (s1 && u.burnT > this.t) { this.dmg(u.burnBy, u, u.max * (u.boss ? .005 : .015), 't'); if (u.hp <= 0) continue; }
      if (s2 && u.it.regen) this.heal(u, u.max * u.it.regen);
      if (s3) { if (u.farm) this.heal(u, u.max * u.farm); if (u.train) u.asb += u.train; }
      if (s5 && u.it.brew) u.ap += u.it.brew;
      if (u.mv < 1) { u.mv = Math.min(1, u.mv + DT * u.spd); const p = pos(u.c, u.r); u.x = u.fx0 + (p.x - u.fx0) * u.mv; u.y = u.fy0 + (p.y - u.fy0) * u.mv; if (u.mv < 1) continue; }
      if (u.stunT > this.t) continue;
      if (u.busy > this.t) continue;
      u.atk -= DT;
      this.act(u);
    }
    const a = this.live(0).length, b = this.live(1).length;
    if (!a || !b || this.t > 50) this.over = { win: a && !b ? 0 : b && !a ? 1 : -1, left: [this.live(0), this.live(1)] };
  }
  act(u) {
    let t = u.tgt;
    if (!t || t.hp <= 0 || hexd(u, t) > u.range) { t = this.nearest(u, 1)[0]; if (!t) return; u.tgt = t; }
    if (Math.abs(t.x - u.x) > .1) u.face = t.x > u.x ? 1 : -1;
    if (hexd(u, t) > u.range) return this.walk(u);
    if (u.maxMana && u.mana >= u.maxMana && u.lock < this.t) {
      u.mana = Math.min(u.mana - u.maxMana, 20) + (u.it.refund || 0); u.busy = this.t + .55; u.lock = this.t + 1; u.pose = ['cast', this.t + .6];
      this.ev.push({ k: 'cast', u, s: u.d.ab });
      this.later(.25, () => { if (u.hp <= 0) return; const e = t.hp > 0 ? t : this.nearest(u, 1)[0]; if (e) u.d.cast(this, u, e, u.d.v[u.star - 1]); if (u.yama) for (const a of this.allies(u)) if (a.yama && a !== u) a.mana += u.yama; if (u.it.dash) this.buff(u, 'as', u.it.dash, 4); });
      return;
    }
    if (u.atk > 0) return;
    const as = Math.min(5, u.as * (1 + u.asb + this.sum(u, 'as')));
    u.atk = 1 / as; u.pose = ['slash', this.t + Math.min(.3, .6 / as)]; u.lunge = this.t;
    const land = () => {
      this.refresh(u); this.dmg(u, t, u.ad, 'p'); u.hits++;
      if (u.maxMana && u.lock < this.t) u.mana += 10 + (u.it.amana || 0);
      if (u.punch && u.hits <= 10) u.adb += u.punch;
      if (u.it.ramp) u.asb += u.it.ramp;
      if (u.it.onhit) this.dmg(u, t, u.it.onhit * u.ap, 'm');
      if (u.it.fence && u.hits % 3 === 0) { let p = t; this.nearest(t, 4, t.team).forEach(e => { this.fx('zap', p, 0, '#ffe14a', e); this.dmg(u, e, u.it.fence, 'm'); p = e; }); }
      const th = this.sum(t, 'thorn') + (t.it.thorn || 0); if (th && u.range < 2) this.dmg(t, u, th, 'm');
    };
    if (u.range > 1) this.shot(u, t, 'dot', land); else { this.fx('hit', t); land(); }
  }
  walk(u) { // 幅優先探索で、誰かを殴れる場所までの最初の一歩を探す
    const key = (c, r) => r * COLS + c, busy = new Set(this.u.filter(e => e.hp > 0 && e !== u).map(e => key(e.c, e.r))), foe = this.foes(u), seen = new Map([[key(u.c, u.r), null]]), q = [[u.c, u.r]];
    while (q.length) {
      const [c, r] = q.shift();
      if ((c !== u.c || r !== u.r) && foe.some(e => hexd({ c, r }, e) <= u.range)) { let k = key(c, r); while (seen.get(k) !== key(u.c, u.r)) k = seen.get(k); return this.move(u, k % COLS, k / COLS | 0); }
      const nb = NB[r & 1].map(([a, b]) => [c + a, r + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < COLS && b < ROWS && !busy.has(key(a, b)) && !seen.has(key(a, b)));
      nb.sort((a, b) => Math.min(...foe.map(e => hexd({ c: a[0], r: a[1] }, e))) - Math.min(...foe.map(e => hexd({ c: b[0], r: b[1] }, e))));
      for (const [a, b] of nb) { seen.set(key(a, b), key(c, r)); q.push([a, b]); }
    }
  }
  move(u, c, r) { u.fx0 = u.x; u.fy0 = u.y; u.c = c; u.r = r; u.mv = 0; }
  run() { while (!this.over) { this.step(); this.ev.length = 0; } return this.over; }
}

// ===== 試合の進行 =====
const RIVALS = ['畑の主', '夜勤明け', '出荷待ち', '無言の指揮官', 'かかし3号', '収穫祭実行委員', '用水路の番人'];
const AI_PLAN = [['oji', 'shadow'], ['yaju', 'uma'], ['kyojin', 'hunter'], ['toran', 'chain'], ['momo', 'yama'], ['kazuya', 'train'], ['train', 'kyojin'], ['ika', 'ryunen'], ['shocho', 'kyojin'], ['yaju', 'yama'], ['oji', 'kazuya'], ['toran', 'hunter']];
class Game {
  // humans = 人が操作するプレイヤーの名前。残りの席は CPU。mi は「この画面の持ち主」の席番号(サーバーでは使わない)
  constructor(save, humans = ['あなた']) {
    if (save) {
      Object.assign(this, save); this.mi ||= 0;
      if (this.players[0].ai === undefined) { this.players.forEach(p => { p.ai = p.i > 0; p.easy = p.i > 0 && p.i < 4; }); this.players[0].lock = this.lock; if (this.kind() === 'gift' || (this.isAug() && this.me.augs.length < Math.max(1, this.stage - 1))) this.offers(); } // 旧形式の保存データ
      return;
    }
    this.mi = 0; this.stage = 1; this.round = 1; this.uid = 1; this.pool = Object.fromEntries(UNITS.map(u => [u.id, POOL[u.cost]]));
    const plans = AI_PLAN.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(p => p[1]), H = humans.length;
    this.players = Array.from({ length: 8 }, (_, i) => ({ i, name: i < H ? humans[i] : RIVALS[i - H], ai: i >= H, easy: i >= H && i < H + 3, hp: 100, gold: 3, xp: 0, lv: 1, units: [], items: [], augs: [], shop: [], streak: 0, last: -1, plan: plans[i] }));
    for (const p of this.players) { this.giveRandom(p, 1); p.ai ? this.ai(p) : this.roll(p); }
  }
  get me() { return this.players[this.mi]; }
  get alive() { return this.players.filter(p => p.hp > 0); }
  kind(s = this.stage, r = this.round) { return s === 1 || r === 7 ? 'pve' : r === 4 ? 'gift' : 'pvp'; }
  isAug(s = this.stage, r = this.round) { return (s === 2 && r === 1) || ((s === 3 || s === 4) && r === 2); } // 本家のオーグメントと同じ 2-1・3-2・4-2
  reforge(k) { const q = (k.length > 1 ? Object.keys(MADE) : [...ORDER]).filter(x => x !== k); return q[Math.random() * q.length | 0]; } // 同じ格の別の道具
  randBase() { return ORDER[Math.random() * 6 | 0]; }
  cap(p) { return p.lv + (p.augs.includes('team') ? 1 : 0); }
  board(p) { return p.units.filter(u => u.r != null); }
  bench(p) { return p.units.filter(u => u.r == null); }
  freeBench(p) { const s = new Set(this.bench(p).map(u => u.b)); for (let i = 0; i < 9; i++) if (!s.has(i)) return i; return -1; }
  addXp(p, n) { if (p.lv >= 9) return; p.xp += n; while (p.lv < 9 && p.xp >= XPREQ[p.lv]) { p.xp -= XPREQ[p.lv]; p.lv++; } if (p.lv >= 9) p.xp = 0; }
  buyXp(p) { if (p.gold < 4 || p.lv >= 9) return false; p.gold -= 4; this.addXp(p, 4); return true; }
  unshop(p) { for (const id of p.shop) if (id) this.pool[id]++; p.shop = []; }
  roll(p) {
    this.unshop(p);
    for (let i = 0; i < 5; i++) {
      let x = Math.random() * 100, c = 0; const o = ODDS[p.lv]; while (c < 4 && (x -= o[c]) >= 0) c++;
      const q = UNITS.filter(u => u.cost === c + 1 && this.pool[u.id] > 0), n = q.reduce((a, u) => a + this.pool[u.id], 0); let k = Math.random() * n, id = null;
      for (const u of q) if ((k -= this.pool[u.id]) < 0) { id = u.id; break; }
      if (id) this.pool[id]--; p.shop.push(id);
    }
  }
  reroll(p) { if (p.free > 0) p.free--; else if (p.gold >= 2) p.gold -= 2; else return false; this.roll(p); return true; }
  canTake(p, id) { return this.freeBench(p) >= 0 || p.units.filter(u => u.id === id && u.star === 1).length >= 2; }
  buy(p, i) { const id = p.shop[i]; if (!id || p.gold < UNIT[id].cost || !this.canTake(p, id)) return null; p.gold -= UNIT[id].cost; p.shop[i] = null; return this.give(p, id); }
  give(p, id) { const u = { uid: this.uid++, id, star: 1, items: [], b: this.freeBench(p) }; p.units.push(u); return this.merge(p, id, 1) || u; }
  giveRandom(p, cost) { const q = UNITS.filter(u => u.cost === cost && this.pool[u.id] > 0), d = q[Math.random() * q.length | 0]; if (!d) return; if (!this.canTake(p, d.id)) { p.gold += cost; return; } this.pool[d.id]--; return this.give(p, d.id); }
  merge(p, id, star) {
    const q = p.units.filter(u => u.id === id && u.star === star); if (star > 2 || q.length < 3) return null;
    q.sort((a, b) => (b.r != null) - (a.r != null) || b.items.length - a.items.length || a.uid - b.uid); const [k, ...x] = q.slice(0, 3);
    for (const o of x) { for (const i of o.items) k.items.length < 3 ? k.items.push(i) : p.items.push(i); p.units.splice(p.units.indexOf(o), 1); }
    k.star++; this.merged = k; if (k.r == null && k.b < 0) k.b = this.freeBench(p); return this.merge(p, id, star + 1) || k;
  }
  worth(u) { const c = UNIT[u.id].cost, n = 3 ** (u.star - 1); return c * n - (u.star > 1 && c > 1 ? 1 : 0); }
  sell(p, u) { p.gold += this.worth(u); p.items.push(...u.items); this.pool[u.id] += 3 ** (u.star - 1); p.units.splice(p.units.indexOf(u), 1); }
  place(p, u, to) { // to = {c,r} か {b}。相手がいれば入れ替え。出せる人数を超えるなら false
    const o = p.units.find(x => x !== u && (to.r != null ? x.c === to.c && x.r === to.r : x.r == null && x.b === to.b));
    if (to.r != null && u.r == null && !o && this.board(p).length >= this.cap(p)) return false;
    const from = u.r != null ? { c: u.c, r: u.r, b: undefined } : { c: undefined, r: undefined, b: u.b };
    if (o) Object.assign(o, from); Object.assign(u, { c: to.c, r: to.r, b: to.b }); return true;
  }
  equip(p, idx, u) {
    const it = p.items[idx]; if (USE[it]) { if (!u.items.length) return false; p.items.splice(idx, 1); p.items.push(...(it === 'r' ? u.items.map(x => this.reforge(x)) : u.items)); u.items = []; return true; }
    const j = it.length === 1 ? u.items.findIndex(x => x.length === 1) : -1;
    if (j >= 0) u.items[j] = combine(u.items[j], it); else if (u.items.length < 3) u.items.push(it); else return false;
    p.items.splice(idx, 1); return true;
  }
  autoFill(p) { // 空きがあればベンチの強い順に出す
    const q = this.bench(p).sort((a, b) => b.star * 10 + UNIT[b.id].cost - a.star * 10 - UNIT[a.id].cost), used = new Set(this.board(p).map(u => u.id));
    for (const u of [...q.filter(u => !used.has(u.id)), ...q.filter(u => used.has(u.id))]) { if (this.board(p).length >= this.cap(p)) break; if (u.r == null) this.spot(p, u); }
  }
  spot(p, u) { const far = baseStats(u.id, 1).range, row = far > 3 ? [3, 2, 1, 0] : far > 1 ? [2, 3, 1, 0] : [0, 1, 2, 3]; for (const r of row) for (const c of far > 1 ? [0, 6, 1, 5, 2, 4, 3] : [3, 2, 4, 1, 5, 0, 6]) if (!p.units.some(x => x.c === c && x.r === r)) { this.place(p, u, { c, r }); return; } }
  // ---- 相手の思考 ----
  ai(p) {
    const T = (this.stage - 1) * 7 + this.round, val = u => { const d = UNIT[u.id]; return d.cost * 3 ** (u.star - 1) * 2 + d.traits.filter(t => p.plan.includes(t)).length * (3 + d.cost) + u.items.length * 6; };
    const goal = T <= 3 ? 3 : T <= 8 ? 4 : T <= 11 ? 5 : T <= 16 ? 6 : T <= 23 ? 7 : T <= 32 ? 8 : 9;
    while (p.lv < goal && p.gold >= 8 && this.buyXp(p));
    const shop = () => { for (let i = 0; i < 5; i++) { const id = p.shop[i]; if (!id) continue; const n = p.units.filter(u => u.id === id && u.star < 3).length, d = UNIT[id], fit = d.traits.some(t => p.plan.includes(t)); if (n || fit || this.board(p).length < this.cap(p) || d.cost >= 4) { if (this.freeBench(p) < 0) { const w = this.bench(p).sort((a, b) => val(a) - val(b))[0]; if (val(w) < d.cost * 2 + (fit ? 3 + d.cost : 0) + n * 3) this.sell(p, w); } this.buy(p, i); } } };
    this.roll(p); shop();
    const keep = p.hp < 40 ? 6 : T < 10 ? 12 : p.skill > 1 ? 50 : 32; let k = 0; while (p.gold >= keep + 2 && k++ < (p.easy ? 4 : 14)) { this.reroll(p); shop(); }
    // 盤面: 点の高い順に、同じキャラは1体まで
    p.units.forEach(u => { u.c = u.r = undefined; }); const seen = new Set(), q = [...p.units].sort((a, b) => val(b) - val(a)); let n = 0, b = 0; const main = [], rest = [];
    for (const u of q) n < this.cap(p) && !seen.has(u.id) ? (main.push(u), seen.add(u.id), n++) : rest.push(u);
    while (main.length < this.cap(p) && rest.length) main.push(rest.shift());
    p.units.forEach(u => u.b = 99); main.forEach(u => this.spot(p, u)); rest.forEach(u => { if (b < 9) u.b = b++; else this.sell(p, u); });
    const by = [...main].sort((a, b) => val(b) - val(a));
    for (let i = p.items.length - 1; i >= 0; i--) { const it = p.items[i]; if (USE[it]) continue; const tank = 'fb'.includes(it[0]); const t = by.find(u => (UNIT[u.id].arch === 'tank') === tank && (u.items.length < 3 || (it.length === 1 && u.items.some(x => x.length === 1)))) || by.find(u => u.items.length < 3); if (t) this.equip(p, i, t); }
  }
  // ---- ラウンド ----
  creeps() {
    const [s, r] = [this.stage, this.round], q = []; const add = (id, c, r, star = 1) => q.push({ uid: 'c' + q.length, id, star, items: [], c, r });
    if (s === 1) { if (r === 1) { add('c_nasu', 2, 1); add('c_nasu', 4, 1); } else if (r === 2) { add('c_nasu', 2, 0); add('c_nasu', 4, 0); add('c_karasu', 3, 2); } else { add('c_nasu', 1, 0); add('c_mogura', 3, 0); add('c_karasu', 5, 2); } }
    else if (s === 2) { add('c_mogura', 2, 0); add('c_mogura', 4, 0); add('c_karasu', 1, 3); add('c_karasu', 5, 3); add('c_nasu', 3, 1, 2); }
    else if (s === 3) { for (let i = 0; i < 5; i++) add('c_karasu', i + 1, i % 2 + 1, 2); add('c_mogura', 3, 0, 2); }
    else if (s === 4) { add('c_inoshishi', 2, 0); add('c_inoshishi', 4, 0); add('c_karasu', 3, 3, 2); }
    else { add('c_oonasu', 3, 1); add('c_nasu', 1, 0, 3); add('c_nasu', 5, 0, 3); if (s > 5) { add('c_inoshishi', 0, 1, 2); add('c_inoshishi', 6, 1, 2); } }
    return { units: q, augs: [], name: UNIT[q[0].id].name, creep: 1 };
  }
  side(p) { return { units: this.board(p).map(u => ({ ...u, items: [...u.items] })), augs: p.augs, name: p.name, i: p.i }; }
  pair() { // 対戦の組み合わせ。直前と同じ相手はなるべく避け、奇数なら1人は誰かの分身と戦う
    const q = this.alive.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(p => p[1]), all = [...q], res = [];
    while (q.length > 1) { const a = q.shift(); let k = q.findIndex(p => p.i !== a.last && a.i !== p.last); if (k < 0) k = 0; const b = q.splice(k, 1)[0]; res.push([a, b]); a.last = b.i; b.last = a.i; }
    if (q.length) { const g = all.filter(p => p !== q[0]), b = g.find(p => p.i !== q[0].last) || g[0]; res.push([q[0], b, true]); q[0].last = b.i; }
    return res;
  }
  start() { // 戦闘開始。盤面の写しと乱数の種を this.matches に並べる(同じ種なら誰が計算しても同じ戦いになる)
    const seed = () => Math.random() * 1e9 | 0; this.alive.forEach(p => p.ai || this.autoFill(p));
    return this.matches = this.kind() === 'pve' ? this.alive.filter(p => !p.ai).map(p => ({ a: p.i, b: -1, A: this.side(p), B: this.creeps(), seed: seed() }))
      : this.pair().map(([a, b, ghost]) => ({ a: a.i, b: b.i, ghost: !!ghost, A: this.side(a), B: this.side(b), seed: seed() }));
  }
  match(i) { return this.matches.find(m => m.a === i || (m.b === i && !m.ghost)); }
  hit(over, loser) { return HIT[Math.min(7, this.stage)] + over.left[1 - loser].filter(u => !u.creep).length; }
  settle(p, won, dmg) { if (won) p.streak = p.streak > 0 ? p.streak + 1 : 1; else { p.streak = p.streak < 0 ? p.streak - 1 : -1; p.hp -= dmg; } p.won = won; }
  finish() { // 全試合を計算して精算し、次のラウンドへ。戻り値はプレイヤーごとの結果
    const pve = this.kind() === 'pve', before = this.alive.length, out = [];
    for (const m of this.matches) {
      const o = new Battle(m.A, m.B, m.seed).run(), a = this.players[m.a], b = this.players[m.b], mk = (win, foe) => ({ win, dmg: 0, foe, drops: [], pve });
      if (pve) { const r = out[a.i] = mk(o.win === 0, m.B.name); if (!r.win) a.hp -= r.dmg = Math.min(10, o.left[1].length + this.stage); continue; }
      for (const [p, t, S] of m.ghost ? [[a, 0, m.A]] : [[a, 0, m.A], [b, 1, m.B]]) {
        const w = o.win === t, r = out[p.i] = mk(w, t ? a.name : b.name); r.dmg = w ? 0 : this.hit(o, t); this.settle(p, w, r.dmg);
        const k = countTraits(S.units).lv.momo; if (k) p.gold += r.momo = [1, 3][k - 1] + (w ? 1 : 0); if (w) p.gold++;
      }
    }
    if (pve) for (const p of this.alive) { for (let i = 0; i < (this.stage === 1 ? 1 : 2) + (this.stage > 3 ? 1 : 0); i++) { const it = this.randBase(); p.items.push(it); out[p.i]?.drops.push(it); } if (!p.ai && (this.stage > 1 || this.round === 3)) { for (const it of this.stage > 1 ? ['x', 'r'] : ['x']) { p.items.push(it); out[p.i]?.drops.push(it); } } p.gold += this.stage === 1 ? 1 : 3; }
    this.players.filter(p => p.hp <= 0 && !p.rank).sort((a, b) => b.hp - a.hp).reverse().forEach((p, i) => { p.rank = before - i; p.hp = 0; p.offer = null; this.unshop(p); for (const u of p.units) this.pool[u.id] += 3 ** (u.star - 1); if (p.ai) p.units = []; });
    const live = this.alive; if (live.length === 1) live[0].rank = 1;
    this.over = live.length < 2 || !live.some(p => !p.ai); if (!this.over) this.next(out); return out;
  }
  income(p) { const base = this.stage === 1 ? 1 + this.round : 5, i = Math.min(p.augs.includes('bank') ? 8 : 5, Math.floor(p.gold / 10)), s = streakGold(Math.abs(p.streak)); return { base, i, s, sum: base + i + s }; }
  next(out = []) {
    if (++this.round > (this.stage === 1 ? 3 : 7)) { this.round = 1; this.stage++; }
    for (const p of this.alive) { const g = this.income(p); p.gold += g.sum; if (out[p.i]) out[p.i].income = g; this.addXp(p, p.augs.includes('study') ? 4 : 2); if (p.augs.includes('roll')) p.free = 1; if (!p.ai && !p.lock) this.roll(p); p.lock = false; }
    this.offers();
    for (const p of this.alive) if (p.ai) { this.autoPick(p); this.ai(p); }
  }
  offers() { // じゅけテールナーの選択肢を用意する
    this.draft = this.kind() === 'gift' ? this.newDraft() : null;
    for (const p of this.alive) {
      p.offer = null; if (this.isAug()) p.offer = { k: 'aug', list: this.augChoices(p).map(a => a.id) };
    }
  }
  // ---- 道具の争奪戦 ---- 全員で1つの品ぞろえを、体力の少ない順に1つずつ取る。道具を持ったキャラごともらえる
  newDraft() {
    const q = this.alive.map(p => [p.hp + Math.random() * .5, p.i]).sort((a, b) => a[0] - b[0]).map(x => x[1]), n = q.length + 1, made = Math.ceil(n / 2) + (this.stage > 3 ? 1 : 0);
    const mix = a => a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), cost = Math.min(5, this.stage), base = mix([...ORDER]);
    const it = [...mix(Object.keys(MADE)).slice(0, Math.min(n, made)), ...Array.from({ length: Math.max(0, n - made) }, (_, i) => base[i % 6])], un = mix(UNITS.filter(u => (u.cost === cost || u.cost === cost - 1) && this.pool[u.id] > 0));
    return { q, n: 0, list: mix(it.map((k, i) => ({ k, u: un[i] ? un[i].id : null, by: null }))) };
  }
  get turn() { const d = this.draft; return d && d.n < d.q.length ? this.players[d.q[d.n]] : null; }
  take(p, i) { // 控えに置けないキャラはコインに替わる
    const d = this.draft, o = d.list[i], res = { item: o.k }; o.by = p.i; d.n++; p.items.push(o.k); if (!o.u) return res;
    if (this.pool[o.u] > 0 && this.canTake(p, o.u)) { this.pool[o.u]--; this.give(p, o.u); res.unit = o.u; } else p.gold += res.coin = UNIT[o.u].cost; return res;
  }
  draftAuto() { // いまの順番の人の代わりに選ぶ(CPU・切断中・時間切れ)
    const p = this.turn; if (!p) return; const v = o => { const d = UNIT[o.u]; return (o.k.length > 1 ? 5 : 0) + (d ? d.cost * .6 + (p.ai && d.traits.some(t => p.plan.includes(t)) ? 1.5 : 0) + p.units.filter(u => u.id === o.u && u.star === 1).length * 1.5 : 0) + Math.random(); };
    let b = -1, bv = -1; this.draft.list.forEach((o, i) => { if (o.by == null && v(o) > bv) { bv = v(o); b = i; } }); this.take(p, b); this.merged = null;
  }
  autoPick(p) { if (p.offer) this.act(p, 'pick', { i: 0 }); }
  // プレイヤーの操作はすべてここを通す。1人用の画面と対戦サーバーの両方が使うので、中身は必ず検査する
  act(p, t, a = {}, fight = false) {
    const no = why => ({ ok: false, why }), int = (v, n) => Number.isInteger(v) && v >= 0 && v < n; if (p.hp <= 0) return no('dead'); if (p.offer && t !== 'pick') return no('offer');
    const u = a.uid != null ? p.units.find(x => x.uid === a.uid) : null, res = { ok: true }; this.merged = null;
    if (t === 'buy') { const id = int(a.i, 5) && p.shop[a.i]; if (!id) return no('none'); if (!this.canTake(p, id)) return no('full'); if (!this.buy(p, a.i)) return no('gold'); }
    else if (t === 'roll') { if (!this.reroll(p)) return no('gold'); p.lock = false; }
    else if (t === 'xp') { const l = p.lv; if (!this.buyXp(p)) return no('gold'); res.lv = p.lv > l; }
    else if (t === 'lock') p.lock = !p.lock;
    else if (t === 'pick' && this.draft && !p.offer) { if (this.turn !== p) return no('turn'); if (!int(a.i, this.draft.list.length) || this.draft.list[a.i].by != null) return no('taken'); Object.assign(res, this.take(p, a.i)); }
    else if (t === 'pick') { const o = p.offer, id = o && int(a.i, o.list.length) && o.list[a.i]; if (!id) return no('none'); p.offer = null; o.k === 'aug' ? this.takeAug(p, id) : p.items.push(id); }
    else if (t === 'forge') { const j = a.j; if (!int(a.i, p.items.length) || !int(j, p.items.length) || p.items[a.i] !== 'r' || USE[p.items[j]]) return no('none'); res.got = [p.items[j] = this.reforge(p.items[j])]; p.items.splice(a.i, 1); }
    else if (!u) return no('none');
    else if (fight && u.r != null) return no('fight');
    else if (t === 'sell') { res.gold = this.worth(u); this.sell(p, u); }
    else if (t === 'equip') { if (!int(a.i, p.items.length)) return no('none'); const tool = p.items[a.i], off = USE[tool] && u.items.length; if (!this.equip(p, a.i, u)) return no(off === 0 ? 'bare' : 'items'); if (off) { res.off = off; if (tool === 'r') res.got = p.items.slice(-off); } }
    else if (t === 'place') { const b = int(a.b, 9); if (!b && (fight || !int(a.c, 7) || !int(a.r, 4))) return no('none'); if (!this.place(p, u, b ? { b: a.b } : { c: a.c, r: a.r })) return no('cap'); }
    else return no('none');
    if (this.merged) { res.merged = this.merged.uid; this.merged = null; } return res;
  }
  augOk(p, a) { return !p.augs.includes(a.id) && (a.tier || 1) <= (this.stage > 3 ? 2 : 1) && !(p.ai && a.id === 'forge') && !(a.id === 'heal' && p.hp > 85); }
  augChoices(p) { // 3つのうち2つは試合中ずっと効くもの、残り1つはその場でもらえるもの
    const mix = q => q.map(a => [Math.random() - (a.tier === 2 ? .25 : 0), a]).sort((a, b) => a[0] - b[0]).map(a => a[1]), q = AUGS.filter(a => this.augOk(p, a));
    return [...mix(q.filter(a => !a.f)).slice(0, 2), ...mix(q.filter(a => a.f)).slice(0, 1)].map(a => [Math.random(), a]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
  }
  takeAug(p, id) { p.augs.push(id); const a = AUGS.find(a => a.id === id); a.f && a.f(p, this); }
}
if (typeof module !== 'undefined') module.exports = { HIT, streakGold, Battle, Game, countTraits, baseStats, hexd, pos, rng };
