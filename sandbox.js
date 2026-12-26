'use strict';
// 構築シミュレータ。自分と相手の盤面を、人数・★・道具の制限なしで組んで戦わせる。試合の進行(お金やラウンド)は使わない
const SB = {
  KEY: 'nasu-sand', star: 1, side: 0, hist: [], job: 0, uid: 1,
  PAL: [...ORDER, ...Object.keys(MADE)], // 道具の一覧。いくつ使っても減らない
  start() {
    const mk = (i, name) => ({ i, name, hp: 100, lv: 9, xp: 0, gold: 0, streak: 0, units: [], items: [], shop: [], augs: [] });
    M = B = null; see = sel = hover = drag = null; fxs = []; nums = []; flip = false; myT = 0; this.hist = []; this.star = 1; this.side = 0;
    G = Object.assign(Object.create(Game.prototype), { sand: 1, mi: 0, stage: 1, round: 1, players: [mk(0, '自分'), mk(1, '相手')] }); G.me.items = this.PAL;
    try { this.load(JSON.parse(store.get(this.KEY))); } catch { } phase = 'plan'; info(null); modal(); draw();
  },
  // ---- 盤面の出し入れ ----
  dump() { return G.players.map(p => p.units.map(({ id, star, items, c, r }) => ({ id, star, items: [...items], c, r }))); },
  load(q) { q.forEach((us, i) => { if (i < 2) G.players[i].units = us.filter(u => UNIT[u.id] && !UNIT[u.id].creep && u.c >= 0 && u.c < 7 && u.r >= 0 && u.r < 4).map(u => ({ id: u.id, star: Math.min(3, Math.max(1, u.star | 0)), items: u.items.filter(k => this.PAL.includes(k)), c: u.c, r: u.r, uid: this.uid++ })); }); },
  change(f) { this.hist.push(JSON.stringify(this.dump())); if (this.hist.length > 60) this.hist.shift(); f(); store.set(this.KEY, JSON.stringify(this.dump())); if (sel && !this.owner(sel)) sel = null; hover = null; info(sel); draw(); },
  undo() { if (!this.hist.length) return; this.load(JSON.parse(this.hist.pop())); store.set(this.KEY, JSON.stringify(this.dump())); sel = hover = null; info(null); draw(); },
  owner(u) { return G.players.find(p => p.units.includes(u)); },
  at(i, u) { return i ? [6 - u.c, 3 - u.r] : [u.c, 4 + u.r]; }, // 画面のマス。相手は180度回して置く
  slot(x, y) { let best = null, bd = 44; for (let R = 0; R < 8; R++) for (let C = 0; C < 7; C++) { const [a, b] = cell(C, R), q = Math.hypot(x - a, (y - b) * 1.2); if (q < bd) { bd = q; best = R > 3 ? { R, C, side: 0, c: C, r: R - 4 } : { R, C, side: 1, c: 6 - C, r: 3 - R }; } } return best; },
  pick(ok) { const q = []; G.players.forEach((p, i) => p.units.forEach(u => { const [x, y] = cell(...this.at(i, u)); if (ok(x, y)) q.push([y, u]); })); q.sort((a, b) => b[0] - a[0]); return q[0] ? { u: q[0][1], own: true } : null; },
  put(id, s) { // s のマスへ新しく置く。すでにいれば入れ替わり
    this.change(() => { const p = G.players[s.side], u = { uid: this.uid++, id, star: this.star, items: [], c: s.c, r: s.r }; p.units = p.units.filter(x => x.c !== s.c || x.r !== s.r); p.units.push(u); sel = u; pop.set(u.uid, clock); }); SND.buy();
  },
  add(id) { const p = G.players[this.side], n = p.units.length; if (n >= 28) { SND.no(); return banner('もう置く場所がない', '', '', 900); } const far = baseStats(id, 1).range, C = far > 1 ? [0, 6, 1, 5, 2, 4, 3] : [3, 2, 4, 1, 5, 0, 6];
    for (const r of far > 3 ? [3, 2, 1, 0] : far > 1 ? [2, 3, 1, 0] : [0, 1, 2, 3]) for (const c of C) if (!p.units.some(u => u.c === c && u.r === r)) return this.put(id, { side: this.side, c, r }); }, // 並べ方は Game.spot と同じ。人数の上限だけがない
  move(u, s) {
    const a = this.owner(u), b = G.players[s.side], o = b.units.find(x => x !== u && x.c === s.c && x.r === s.r); if (!o && a === b && u.c === s.c && u.r === s.r) return;
    this.change(() => { if (o) { b.units.splice(b.units.indexOf(o), 1); a.units.push(o); o.c = u.c; o.r = u.r; } a.units.splice(a.units.indexOf(u), 1); b.units.push(u); u.c = s.c; u.r = s.r; pop.set(u.uid, clock); }); SND.put();
  },
  equip(u, k) { this.change(() => { const j = k.length === 1 ? u.items.findIndex(x => x.length === 1) : -1; if (j >= 0) u.items[j] = combine(u.items[j], k); else u.items.push(k); sel = u; pop.set(u.uid, clock); }); SND.up(); },
  remove(u) { this.change(() => { const p = this.owner(u); p.units.splice(p.units.indexOf(u), 1); }); SND.sell(); },
  drop(d, cancel) {
    if (cancel || phase !== 'plan') return draw();
    if (d.id) { if (!d.on) this.add(d.id); else { const s = this.slot(d.x, d.y); s && this.put(d.id, s); } }
    else if (d.u) { if (d.on) { if (d.y > 652) return this.remove(d.u); const s = this.slot(d.x, d.y); s && this.move(d.u, s); } }
    else { const h = d.on ? pick(d.x, d.y) : sel && { u: sel }; if (h) this.equip(h.u, this.PAL[d.it]); else if (!d.on) banner('先にキャラを選ぼう', '道具はキャラへドラッグしても付けられる', '', 1200); }
    draw();
  },
  // ---- 戦闘 ----
  sides() { return G.players.map(p => ({ ...G.side(p), i: p.i })); },
  ready() { if (G.players.every(p => p.units.length)) return true; SND.no(); banner(G.players[0].units.length ? '相手がいない' : '自分のキャラがいない', '下の一覧から置こう', '', 1300); return false; },
  go() {
    if (B) { M = null; B = null; phase = 'plan'; fxs = []; nums = []; sel = hover = null; info(null); return draw(); } if (!this.ready()) return;
    const [a, b] = this.sides(); foe = { name: '相手', i: 1 }; B = new Battle(a, b, Math.random() * 1e9 | 0); phase = 'fight'; sel = hover = null; info(null); acc = 0; ending = 1.3; SND.go(); draw(); banner('対戦開始', '', '', 900);
  },
  end() { const w = B.over.win, n = B.over.left[w === 1 ? 1 : 0].length, t = B.t; B = null; phase = 'plan'; sel = hover = null; info(null); draw(); w ? SND.lose() : SND.win(); banner(w < 0 ? '引き分け' : w ? '相手の勝ち' : '自分の勝ち', w < 0 ? `${t.toFixed(1)}秒` : `残り${n}人 / ${t.toFixed(1)}秒`, w ? '' : 'win', 2200); },
  rate() { // 乱数を変えて100回戦わせる。画面が固まらないように少しずつ進める
    if (!this.ready()) return; const [a, b] = this.sides(), N = 100, job = ++this.job, r = [0, 0, 0]; let k = 0, T = 0;
    const show = () => { const q = [['自分', r[0]], ['引き分け', r[2]], ['相手', r[1]]], end = k === N; modal(`<div class="box srate"><h2>${end ? `${N}回戦わせた結果` : `計算中 ${k}/${N}`}</h2><p>今の盤面のまま、運の要素だけを変えて戦わせた勝ち数。</p><div class="sbar">${q.map(([, v], i) => `<i class="w${i}" style="flex:${v}"></i>`).join('')}</div><dl>${q.map(([n, v], i) => `<dt class="w${i}">${n}</dt><dd>${v}<small>${i === 1 ? '回' : '勝'}</small></dd>`).join('')}</dl><p>${k ? `1戦の長さは平均${(T / k).toFixed(1)}秒。` : ''}</p><div class="row"><button class="big" data-sb="${end ? 'shut' : 'stop'}">${end ? '編成に戻る' : '中止'}</button></div></div>`); };
    const tick = () => { if (job !== this.job || !G || !G.sand) return; const t0 = performance.now(); while (k < N && performance.now() - t0 < 30) { const o = new Battle(a, b, Math.random() * 1e9 | 0), w = o.run().win; r[w < 0 ? 2 : w]++; T += o.t; k++; } show(); if (k < N) setTimeout(tick, 10); }; show(); setTimeout(tick, 20);
  },
  click(k, v) {
    if (k === 'stop' || k === 'shut') { this.job++; return modal(); } if (phase !== 'plan') return; const [a, b] = G.players;
    if (k === 'side') { this.side = +v; draw(); } else if (k === 'star') { this.star = +v; if (sel && this.owner(sel) && sel.star !== +v) { const u = sel; this.change(() => { u.star = +v; pop.set(u.uid, clock); }); SND.up(); } else draw(); }
    else if (k === 'undo') this.undo(); else if (k === 'rate') this.rate();
    else if (k === 'swap') this.change(() => { [a.units, b.units] = [b.units, a.units]; }); else if (k === 'copy') this.change(() => { b.units = a.units.map(u => ({ ...u, items: [...u.items], uid: this.uid++ })); });
    else if (k === 'clear') this.change(() => { G.players[+v].units = []; }); else if (k === 'bare' && sel) { const u = sel; this.change(() => { u.items = []; }); SND.sell(); } else if (k === 'out' && sel) this.remove(sel);
  },
  // ---- 画面 ----
  traits(p, max) { const { n, lv } = countTraits(p.units), q = Object.keys(n).sort((a, b) => lv[b] / TRAITS[b].bp.length - lv[a] / TRAITS[a].bp.length || n[b] - n[a]); return `<b class="sh s${p.i}">${p.name}<small>${p.units.length}人</small></b>` + q.slice(0, max).map(t => `<div class="tr ${lv[t] ? 'on' : ''}" data-t="${t}" data-f="${p.i}" style="--c:${TRAITS[t].col}"><span class="n">${n[t]}</span><span><b>${TRAITS[t].name}</b><small>${TRAITS[t].bp.map((b, i) => i + 1 === lv[t] ? `<i>${b}</i>` : b).join(' / ')}</small></span></div>`).join(''); },
  draw() {
    const plan = phase === 'plan', has = sel && this.owner(sel), st = has ? sel.star : this.star, B2 = (k, t, v = '', off = false, c = '') => `<button data-sb="${k}" data-v="${v}" class="${c}" ${off ? 'disabled' : ''}>${t}</button>`;
    $('#rnd').textContent = '構築シミュレータ'; $('#dots').innerHTML = ''; $('#phase').textContent = plan ? '人数・★・道具の制限なし。戦った結果は記録に残らない' : '対戦中'; $('#traits').innerHTML = this.traits(G.players[0], 9); $('#players').innerHTML = this.traits(G.players[1], 8);
    $('#items').innerHTML = this.PAL.map((k, i) => `<button class="it" data-i="${i}" aria-label="${itemInfo(k).name}"><img src="${ICON[k].u}" alt=""></button>`).join(''); $('#items').inert = !plan; $('#cap').innerHTML = '';
    $('#sand').inert = !plan; $('#sand').innerHTML = `<div class="sl"><p>押したキャラの置き先</p><div class="s2">${B2('side', '自分', 0, false, this.side ? '' : 'on')}${B2('side', '相手', 1, false, this.side ? 'on' : '')}</div><div class="s2">${B2('swap', '自分と相手を交換')}${B2('copy', '自分を相手に写す', '', !G.players[0].units.length)}${B2('clear', '自分を空に', 0, !G.players[0].units.length)}${B2('clear', '相手を空に', 1, !G.players[1].units.length)}</div></div>
<div class="sp">${[...UNITS].filter(u => !u.creep).sort((a, b) => a.cost - b.cost).map(u => `<button class="su" data-u="${u.id}" style="--c:var(--c${u.cost})" aria-label="${u.name}"><img src="${src(u.id)}" alt=""><span>${u.name}</span></button>`).join('')}</div>
<div class="sr"><p>${has ? `<b>${UNIT[sel.id].name}</b>` : 'これから置くキャラの★'}</p><div class="s3">${[1, 2, 3].map(n => B2('star', '★' + n, n, false, st === n ? 'on' : '')).join('')}</div><div class="s2">${B2('bare', '道具を外す', '', !has || !sel.items.length)}${B2('out', '盤面から外す', '', !has)}${B2('undo', '1つ戻す', '', !this.hist.length)}${B2('rate', '勝率を調べる', '', false, 'go')}</div></div>`;
    $('#bGo').hidden = false; $('#bGo').textContent = plan ? '戦闘開始' : '編成に戻る'; $('#bGo').className = plan ? '' : 'off'; $('#bSpeed').textContent = speed + '倍速'; $('#bMute').textContent = mute ? '音 切' : '音 入'; $('#bQuit').hidden = false; $('#tut').hidden = true; $('#shop').inert = false; meter();
  },
};
SB.box = $('#sand');
SB.box.onclick = e => { const b = e.target.closest('[data-sb]'); if (b) SB.click(b.dataset.sb, b.dataset.v); else if (e.detail === 0) { const u = e.target.closest('.su'); u && SB.add(u.dataset.u); } }; // detail 0 はキーボードからの操作
SB.box.addEventListener('pointerdown', e => { const b = e.target.closest('.su'); if (!b || phase !== 'plan' || e.button) return; e.preventDefault(); $('#ghost')?.remove(); const [x, y] = at(e), im = new Image(); im.id = 'ghost'; im.className = 'gu'; im.src = src(b.dataset.u); im.style.left = x + 'px'; im.style.top = y + 'px'; $('#stage').append(im); drag = { id: b.dataset.u, el: im, x, y, x0: x, y0: y }; });
SB.box.addEventListener('pointerover', e => { const b = e.target.closest('.su'); if (b && !drag) { $('#tip').hidden = true; info({ id: b.dataset.u, star: SB.star, items: [] }); } });
$('#modal').addEventListener('click', e => { const b = e.target.closest('[data-sb]'); b && SB.click(b.dataset.sb); });
