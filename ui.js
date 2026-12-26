'use strict';
const $ = s => document.querySelector(s), W = 1440, H = 810, HX = 84, HY = 50, BX = 447, BY = 146, BENCHY = 596, BENCHX = i => 408 + i * 78;
const cv = $('#cv'), g = cv.getContext('2d'), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SAVE = 'nasu-tactics-1', store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } }, del: k => { try { localStorage.removeItem(k); } catch { } } };
let G = null, B = null, S = 1, D = 1, phase = 'title', speed = +store.get('nasu-speed') || 1, mute = store.get('nasu-mute') === '1', see = null, sel = null, drag = null, hover = null, fxs = [], nums = [], acc = 0, last = 0, clock = 0, ending = 0, shake = 0, foe = null, flip = false, myT = 0, pop = new Map();
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---- 絵 ----
const IMG = {}, FLIP = {}, POSES = ['idle', 'run', 'slash', 'cast', 'hurt', 'up'];
const src = (id, p = 'idle') => `img/${id}_${p}.png`;
for (const id in UNIT) for (const p of POSES) { // 先に4倍へ引き伸ばしておくと、半端な倍率でもドットが崩れない
  const im = new Image(); im.onload = () => { for (const [o, s] of [[IMG, 1], [FLIP, -1]]) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; if (s < 0) { x.translate(256, 0); x.scale(-1, 1); } x.drawImage(im, 0, 0, 256, 256); o[id + p] = c; } }; im.src = src(id, p);
}
const ICON = {};
{
  const P = { k: '#22172e', w: '#ffffff', b: '#a86a34', s: '#c3cbdc', d: '#7d879e', r: '#e0392f', o: '#ff8066', g: '#4c9a4a', y: '#ffcf30', c: '#4fd0e8', n: '#2b3040', t: '#c98a3a', u: '#e9d3a0', p: '#7a45b0' };
  const A = {
    k: ['..........kk', '.kkkk....kbk', 'kssssk..kbk.', 'ksddsskkbk..', 'ksddssdbk...', '.ksddsbk....', '..kssbsk....', '...kbkssk...', '..kbk.kk....', '.kbk........', 'kbk.........', 'kk..........'],
    t: ['.......kk...', '......kggk..', '.....kggk...', '...kkkggkk..', '..krrrrrrrk.', '..krorrrrrk.', '..kroorrrrk.', '...kroorrrk.', '...kkrrrrk..', '.kkrrrrrk...', 'krrrrrkk....', '.kkkkk......'],
    e: ['...kkkkkk...', '..kssssssk..', '..kddddddk..', '..kccccnnk..', '..kcccynnk..', '..kccyynnk..', '..kcyyyynk..', '..kccyynnk..', '..kccynnnk..', '..kddddddk..', '..kssssssk..', '...kkkkkk...'],
    f: ['....kkkk....', '....kbbk....', '...kkkkkk...', '..kssssssk..', '.kswwssssdk.', '.kwwssssddk.', 'ksssssssdddk', 'kssssssddddk', 'kkkkkkkkkkkk', '.kddddddddk.', '..kkkkkkkk..', '............'],
    b: ['............', '.kkkkkkkkkk.', 'krrrrrrrrrrk', 'krkkkkkkkkrk', 'krkwwwkttkrk', 'krkwrwktukrk', 'krkwwwkttkrk', 'krkwwwkkkkrk', 'krkwwwkggkrk', 'krkkkkkkkkrk', 'krrrrrrrrrrk', '.kkkkkkkkkk.'],
    r: ['............', '.kkkkkkkkk..', 'kssssssssk..', 'kswsssssdkk.', 'kssssssddkbk', '.kkkkkkkkkbk', '.....kbk.kk.', '..y..kbk....', '.yoy.kbk.y..', '..y..kbk....', '.....kbk....', '.....kkk....'],
    x: ['..kk....kk..', '.krrk..krrk.', '.krrk..krrk.', '.krrrkkrrrk.', '..krrrrrrk..', '...krrrrk...', '....krrk....', '....krrk....', '....krrk....', '....krrk....', '....koork...', '.....kkk....'],
    m: ['..kkkkkkk...', '.kwwwwwwwk..', '.kwttttttk..', '.kwttttttkk.', '.kwtwtttt.k.', '.kwtwttttkkk', '.kwttttttk.k', '.kwtttwttkkk', '.kwttttttkk.', '.kwttttttk..', '..kttttttk..', '...kkkkkk...'],
  };
  const put = (x, a, ox, oy) => A[a].forEach((r, j) => [...r].forEach((q, i) => { if (P[q]) { x.fillStyle = P[q]; x.fillRect(ox + i, oy + j, 1, 1); } }));
  const make = (k) => { const c = document.createElement('canvas'); c.width = c.height = 20; const x = c.getContext('2d'); x.fillStyle = '#22172e'; x.fillRect(0, 0, 20, 20); x.fillStyle = k.length > 1 ? '#ffcf30' : USE[k] ? '#4fd0e8' : '#8b74a3'; x.fillRect(1, 1, 18, 18); x.fillStyle = k.length > 1 ? '#8a3f2a' : USE[k] ? '#d9f6fb' : '#e9dcf2'; x.fillRect(2, 2, 16, 16); if (k.length > 1) { x.fillStyle = '#b8603a'; for (let i = 0; i < 16; i++) x.fillRect(2, 2 + i, 16 - i, 1); put(x, k[0], 1, 1); put(x, k[1], 7, 7); } else put(x, k, 4, 4); return c; };
  for (const k of [...ORDER, ...Object.keys(USE), ...Object.keys(MADE)]) { const c = make(k); ICON[k] = { c, u: c.toDataURL() }; }
}
const bg = document.createElement('canvas'); bg.width = 360; bg.height = 203;
{
  const x = bg.getContext('2d'), r = rng(19), R = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a | 0, b | 0, w, h); };
  R('#6c9a4c', 0, 0, 360, 203); for (let i = 0; i < 1500; i++) R(r() < .5 ? '#7cab57' : '#5d8942', r() * 360, r() * 203, r() < .3 ? 2 : 1, 1);
  const soil = (a, b, w, h, c1, c2, c3) => { R('#3e2a22', a - 2, b - 2, w + 4, h + 5); R(c1, a, b, w, h); for (let y = b; y < b + h; y += 7) { R(c2, a, y, w, 3); R(c3, a, y, w, 1); } for (let i = 0; i < w * h / 60; i++) R(r() < .5 ? c3 : '#4e3428', a + r() * w, b + r() * h, 1, 1); };
  soil(92, 15, 176, 65, '#5d4338', '#684b3e', '#745546'); soil(92, 83, 176, 53, '#775039', '#855b40', '#94694b');
  R('#8a6a42', 88, 79, 184, 4); R('#b08a56', 88, 79, 184, 1); for (let i = 0; i < 9; i++) { R('#6b4e30', 92 + i * 22, 76, 3, 9); R('#b08a56', 92 + i * 22, 76, 3, 1); } // 境の柵
  R('#4a3a2a', 90, 139, 180, 20); for (let i = 0; i < 9; i++) { R('#a87d4c', 92.5 + i * 19.5, 141, 18, 15); R('#c49a63', 92.5 + i * 19.5, 141, 18, 2); R('#8b6438', 92.5 + i * 19.5, 148, 18, 1); } // 控えの板
  const leaf = (c, a, b, w, h) => { for (let j = 0; j < h; j++) { const q = Math.round(w / 2 * Math.sqrt(1 - ((j + .5 - h / 2) / (h / 2)) ** 2)); R(c, a - q, b - h / 2 + j, q * 2, 1); } };
  const plant = (a, b) => {
    leaf('#4d7538', a, b + 1, 26, 6); R('#3f6b30', a, b - 14, 2, 15);
    for (const [i, j, w, h] of [[-7, -8, 13, 7], [7, -9, 13, 7], [-5, -15, 13, 8], [6, -16, 12, 8], [0, -20, 11, 7]]) { leaf('#245a30', a + i, b + j + 1, w, h); leaf('#3d8a45', a + i, b + j, w - 1, h - 1); R('#6cb560', a + i - 2, b + j - 1, 4, 1); }
    for (const [i, j] of [[-7, -5], [6, -6], [0, -9]]) { leaf('#2f1743', a + i, b + j + 4, 6, 10); leaf('#7440ab', a + i, b + j + 4, 4, 8); R('#c39be8', a + i + 1, b + j + 2, 1, 3); R('#5aa04f', a + i - 2, b + j - 1, 4, 2); }
  };
  for (let y = 36; y < 140; y += 25) for (const a of [75, 286]) plant(a + (y % 2) * 3, y);
  for (let i = 0; i < 26; i++) { const a = r() < .5 ? r() * 60 : 305 + r() * 52, b = 100 + r() * 55; R('#ffffff', a, b, 2, 2); R('#ffcf30', a, b, 1, 1); }
}

// ---- 音 ----
let ac; const beep = (f, d = .08, type = 'square', v = .035, to) => { if (mute) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); to && o.frequency.exponentialRampToValueAtTime(to, t + d); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a).connect(ac.destination); o.start(); o.stop(t + d); } catch { } };
const SND = { buy: () => { beep(660); setTimeout(() => beep(880), 60); }, sell: () => beep(520, .12, 'square', .03, 220), roll: () => beep(300, .1, 'triangle', .07, 620), up: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .14), i * 75)), no: () => beep(150, .12, 'sawtooth', .03), cast: () => beep(420, .16, 'triangle', .05, 900), win: () => [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, .2, 'triangle', .08), i * 110)), lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, .24, 'triangle', .07), i * 140)), put: () => beep(240, .05, 'triangle', .06), go: () => beep(200, .3, 'sawtooth', .04, 500) };
let lastHit = 0; const thud = () => { if (performance.now() - lastHit > 70) { lastHit = performance.now(); beep(130 + Math.random() * 50, .05, 'triangle', .035, 70); } };

function fit() { S = Math.min(innerWidth / W, innerHeight / H); $('#stage').style.transform = `scale(${S}) translate(-50%,-50%)`; D = Math.min(3, S * (devicePixelRatio || 1)); cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
addEventListener('resize', fit); fit();
const at = e => { const r = $('#stage').getBoundingClientRect(); return [(e.clientX - r.left) / S, (e.clientY - r.top) / S]; };
// 対戦相手側の席で戦うときは、盤面を180度回して自分を手前にする(flip)
const sx = x => BX + (flip ? 6.5 - x : x) * HX, sy = y => { if (flip) y = 7 - y; return BY + y * HY + Math.max(0, Math.min(1, y - 3)) * 8; };
const cell = (c, r) => [BX + pos(c, r).x * HX, BY + r * HY + (r > 3 ? 8 : 0)];

// ---- 画面(DOM) ----
// シナジーの一覧。room(px)に全部入るよう、多いときは行を低くして1行にする
function traitRows(n, lv, room, f = '') {
  const q = Object.keys(n).sort((a, b) => lv[b] / TRAITS[b].bp.length - lv[a] / TRAITS[a].bp.length || (lv[b] > 0) - (lv[a] > 0) || n[b] - n[a]); if (!q.length) return '';
  const fit = g => Math.floor((room + g) / q.length) - g, slim = fit(4) < 30, h = slim ? Math.min(28, fit(3)) : Math.min(35, fit(4));
  return `<div class="trs ${slim ? 'slim' : ''}" style="--h:${h}px">${q.map(t => `<div class="tr ${lv[t] ? 'on' : ''}" data-t="${t}" data-f="${f}" style="--c:${TRAITS[t].col}"><span class="n">${n[t]}</span><span><b>${TRAITS[t].name}</b><small>${TRAITS[t].bp.map((b, i) => i + 1 === lv[t] ? `<i>${b}</i>` : b).join(slim ? '/' : ' / ')}</small></span></div>`).join('')}</div>`;
}
function draw() {
  if (!G) return; $('#stage').classList.toggle('sand', !!G.sand); if (G.sand) return SB.draw(); $('#items').inert = false; const me = G.me, plan = phase === 'plan';
  const st = G.story; $('#rnd').textContent = st ? st.tut ? '練習' : `${st.ch + 1}章${st.hard ? '★' : ''}` : `${G.stage}-${G.round}`;
  $('#dots').innerHTML = st ? G.players.slice(1).map((p, i, q) => `<li class="${i === st.n ? 'now' : i < st.n ? 'past' : ''}" title="${p.name}">${i === q.length - 1 ? '主' : i + 1}</li>`).join('') : Array.from({ length: G.stage === 1 ? 3 : 7 }, (_, i) => `<li class="${i + 1 === G.round ? 'now' : i + 1 < G.round ? 'past' : ''} ${G.isAug(G.stage, i + 1) ? 'aug' : ''}" title="${{ pve: '野良ナスたち', gift: '道具の争奪戦', pvp: '対人戦' }[G.kind(G.stage, i + 1)]}${G.isAug(G.stage, i + 1) ? '(始まる前に、じゅけテールナーの贈り物)' : ''}">${{ pve: '敵', gift: '取', pvp: '戦' }[G.kind(G.stage, i + 1)]}</li>`).join('');
  $('#phase').textContent = see ? `${see.name}の盤面を偵察中` : NET.on ? NET.status() : st && plan ? `次の相手: ${(G.players[st.n + 1] || {}).name || ''}(負けられるのは、あと${Math.ceil(me.hp / LOSE) - 1}回)` : plan ? (G.kind() === 'pve' ? '準備中(次は野良ナスたち)' : '準備中(時間制限なし)') : B ? `対戦相手: ${foe.name}` : '';
  const who = see || me, bo = G.board(who), { n, lv } = countTraits(bo);
  $('#traits').innerHTML = traitRows(n, lv, 459) || '<div class="tr">キャラを盤面に置くとロールがつながる</div>';
  $('#items').innerHTML = me.items.slice(0, 18).map((i, k) => `<button class="it" data-i="${k}" aria-label="${itemInfo(i).name}"><img src="${ICON[i].u}" alt=""></button>`).join('');
  $('#players').innerHTML = [...G.players].sort((a, b) => st ? a.i - b.i : b.hp - a.hp || (a.rank || 0) - (b.rank || 0)).map(p => `<button class="pl ${p.i === G.mi ? 'me' : ''} ${NET.on && !p.ai ? 'hum' : ''} ${p.hp <= 0 ? 'dead' : ''} ${see === p ? 'see' : ''} ${B && foe && foe.i === p.i && G.me.hp > 0 ? 'foe' : ''}" data-p="${p.i}"><small>L${p.lv}</small><b>${esc(p.name)}${NET.on && !p.ai && p.hp > 0 ? (p.i === G.mi ? NET.st.ready : p.ready) && phase === 'plan' ? ' ✓' : p.on === false ? ' (切断)' : '' : ''}</b><em>${st && p.i ? (p.hp > 0 ? '' : '済') : Math.max(0, p.hp)}</em><span></span><span class="bar"><i style="width:${Math.max(0, p.hp)}%${p.hp < 30 ? ';background:var(--red)' : ''}"></i></span></button>`).join('');
  const req = XPREQ[me.lv]; $('#lv').textContent = `Lv ${me.lv}`; $('#xpb').style.width = me.lv >= 9 ? '100%' : me.xp / req * 100 + '%'; $('#xpt').textContent = me.lv >= 9 ? '最大' : `${me.xp}/${req}`;
  $('#lv').title = ''; $('#bXp').disabled = me.gold < 4 || me.lv >= 9; $('#bRoll').disabled = !me.free && me.gold < 2; $('#rollc').innerHTML = (me.free ? '無料' : '2コイン') + ' <kbd>D</kbd>';
  $('#gold').textContent = `${me.gold}コイン`; const inc = G.income(me); $('#inc').textContent = `次の収入 ${inc.sum}(利子${inc.i}・連続${inc.s})`; $('#streak').textContent = me.streak > 1 ? `${me.streak}連勝中` : me.streak < -1 ? `${-me.streak}連敗中` : 'ためるほど利子がつく';
  $('#bLock').textContent = me.lock ? '品ぞろえを固定中' : '品ぞろえを固定'; $('#bLock').className = me.lock ? 'on' : '';
  $('#cards').innerHTML = me.shop.map((id, i) => { if (!id) return '<div class="sold"></div>'; const d = UNIT[id], h = me.units.filter(u => u.id === id && u.star === 1).length, h2 = me.units.filter(u => u.id === id && u.star === 2).length, any = h + h2; return `<button class="card ${me.gold < d.cost ? 'poor' : ''} ${any ? 'have' : ''} ${h === 2 ? 'up' : ''}" data-c="${i}" data-h="${h === 2 ? (h2 === 2 ? '★3になる' : '★2になる') : '所持中'}" style="--c:var(--c${d.cost})"><span class="bd"><span>${d.name}</span><span>${d.cost}</span></span><img src="${src(id)}" alt="">${roleTag(d)}<ul>${d.traits.map(t => `<li style="--t:${TRAITS[t].col}">${TRAITS[t].name}</li>`).join('')}</ul></button>`; }).join('');
  $('#cap').innerHTML = `${G.board(me).length} / ${G.cap(me)}<small>出せる人数</small>`; $('#bGo').hidden = !plan || !!see || (NET.on && (NET.st.phase !== 'plan' || me.hp <= 0)); $('#bGo').textContent = !NET.on ? '戦闘開始' : NET.st.ready ? '準備を取り消す' : '準備完了'; $('#bGo').className = NET.on && NET.st.ready ? 'off' : ''; $('#bSpeed').textContent = speed + '倍速'; $('#bMute').textContent = mute ? '音 切' : '音 入';
  meter(); if (st && st.tut) setTimeout(() => TUT.tick()); else $('#tut').hidden = true; $('#shop').inert = phase === 'end' || me.hp <= 0; $('#bQuit').hidden = false;
}
function unitStats(u) { // 説明用の簡易計算(ロール効果は含めない)
  const s = baseStats(u.id, u.star), f = {}; for (const i of u.items || []) for (const [k, v] of Object.entries(itemInfo(i).s)) f[k] = (f[k] || 0) + v;
  return { hp: s.hp + (f.hp || 0), ad: Math.round(s.ad * (1 + (f.ad || 0))), as: s.as * (1 + (f.as || 0)), res: s.res + (f.res || 0), ap: 100 + Math.round((f.ap || 0) * 100), range: s.range };
}
const ROLE = { tank: ['盾', 'タンク', '敵の攻撃を受け止める'], brute: ['拳', '近接', '隣の敵を殴る'], shot: ['弓', '射撃', '遠くから撃つ'], mage: ['魔', '魔法', '遠くからスキルで攻める'], help: ['援', '支援', '後ろから味方を助ける'] };
const isFront = d => ARCH[d.arch][4] < 2, roleTag = d => d.creep ? '' : `<span class="role ${isFront(d) ? 'f' : 'r'}"><b>${isFront(d) ? '前衛' : '後衛'}</b>${ROLE[d.arch][1]}</span>`;
function info(u) {
  const el = $('#info'); if (!u) { el.hidden = true; return; } const d = UNIT[u.id], live = u.max != null, s = live ? { hp: `${Math.ceil(u.hp)}/${u.max}`, ad: Math.round(u.ad0 * (1 + u.adb)), as: u.as * (1 + u.asb + B_sum(u, 'as')), res: Math.round(u.res + B_sum(u, 'res')), ap: Math.round(u.ap * 100), range: u.range } : unitStats(u);
  el.style.setProperty('--c', d.creep ? '#6b5a78' : `var(--c${d.cost})`); el.hidden = false;
  el.innerHTML = `<div class="hd"><img src="${src(u.id)}" alt=""><div><h3>${d.name}</h3><div>${'★'.repeat(u.star)}</div>${roleTag(d)}<div class="tg">${d.traits.map(t => TRAITS[t].name).join('・') || '敵'}</div></div></div><dl><dt>体力</dt><dd>${s.hp}</dd><dt>攻撃力</dt><dd>${s.ad}</dd><dt>攻撃速度</dt><dd>${s.as.toFixed(2)}</dd><dt>威力</dt><dd>${s.ap}%</dd><dt>防御</dt><dd>${s.res}</dd><dt>射程</dt><dd>${s.range}</dd></dl>`
    + (d.creep ? '' : `<p>${isFront(d) ? '前の列' : '後ろの列'}向き。${ROLE[d.arch][2]}。</p><p><b>${d.ab}</b>(マナ ${live ? u.maxMana : d.mana[1]})<br>${d.desc.replace('{v}', d.v.map((v, i) => i + 1 === u.star ? `<b>${v}</b>` : v).join('/'))}</p><p class="fl">${d.flavor}</p>`) + (u.items && u.items.length ? `<div class="eq">${u.items.map(i => `<img src="${ICON[i].u}" alt="${itemInfo(i).name}">`).join('')}</div>${[...new Set(u.items)].length > 3 ? '' : `<p>${[...new Set(u.items)].map(i => { const n = u.items.filter(x => x === i).length; return `<b>${itemInfo(i).name}${n > 1 ? ` ×${n}` : ''}</b> ${itemInfo(i).d}`; }).join('<br>')}</p>`}` : '');
}
const B_sum = (u, k) => u.buffs ? u.buffs.reduce((a, b) => a + (b.s === k ? b.v : 0), 0) : 0;
let bt; function banner(t, sub = '', cls = '', ms = 1500) { const b = $('#banner'); b.innerHTML = esc(t) + (sub ? `<small>${sub}</small>` : ''); b.className = 'on ' + cls; clearTimeout(bt); bt = setTimeout(() => b.className = '', ms); }
function modal(html) { const m = $('#modal'); m.hidden = !html; m.innerHTML = html || ''; m.scrollTop = 0; if (html) { $('#tip').hidden = true; m.querySelector('button')?.focus({ preventScroll: true }); } }

// ---- 集計: キャラごとの与ダメージ・被ダメージ・回復。戦闘が終わっても次の戦闘まで残す ----
let M = null, mSort = 'dealt', mFoe = false, mNext = 0;
const kilo = v => v >= 99950 ? Math.round(v / 1000) + 'k' : Math.round(v).toLocaleString('en');
function meter() {
  if (B && (!M || M.b !== B)) M = { b: B, t: myT, foe: foe.name }; if (!B && M && !M.b.over) M.b.run(); /* 裏のタブなどで再生が追いつかなかった分 */ const el = $('#meter'); el.hidden = !M || !G || !['plan', 'pick', 'fight'].includes(phase); if (el.hidden) return;
  $('#mt').textContent = B ? '集計' : '前の戦闘'; el.querySelectorAll('[data-s]').forEach(b => { b.className = b.dataset.s === mSort ? 'on' : ''; }); el.querySelectorAll('[data-f]').forEach(b => { b.className = (b.dataset.f === '1') === mFoe ? 'on' : ''; });
  const q = M.b.u.filter(u => (u.team !== M.t) === mFoe).sort((a, b) => b[mSort] - a[mSort]), K = ['dealt', 'taken', 'healed'], top = K.map(k => Math.max(1, ...q.map(u => u[k])));
  $('#mb').style.setProperty('--h', Math.max(15, Math.min(22, 166 / q.length)) + 'px'); $('#mb').innerHTML = q.map(u => `<div class="mr ${u.hp <= 0 ? 'ko' : ''}" title="${u.d.name} ${'★'.repeat(u.star)}"><span class="fc"><img src="${src(u.id)}" alt=""></span><em>${u.d.name}</em>${K.map((k, i) => `<span class="${k}"><i style="width:${u[k] / top[i] * 100}%"></i><b>${kilo(u[k])}</b></span>`).join('')}</div>`).join('');
}
$('#meter').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) mSort = b.dataset.s; else mFoe = b.dataset.f === '1'; meter(); };

// ---- 進行 ----
function save() { if (NET.on || (G.story && G.story.tut)) return; store.set(G.story ? SRUN : SAVE, JSON.stringify({ ...G, matches: null, merged: null })); }
function offerBox(o) { modal(`<div class="box juke"><img src="img/juke.png" alt="じゅけテールナー"><div><h2>じゅけテールナーの${o.k === 'aug' ? '贈り物' : '屋台'}</h2><p>${o.k === 'aug' ? '1つ選べる。「ずっと」は試合の最後まで効き、「今すぐ」はその場で1回だけもらえる。' : '好きな道具を1つ持っていっていい。金の枠は完成品。'}</p><div class="pick">${o.list.map((id, i) => { if (o.k === 'aug') { const a = AUGS.find(a => a.id === id); return `<button data-pick="${i}"><i class="ag ${a.f ? 'now' : ''}">${a.f ? '今すぐ' : 'ずっと'}</i><span><b>${a.name}</b>${a.d}</span></button>`; } return `<button data-pick="${i}"><img src="${ICON[id].u}" alt=""><span><b>${itemInfo(id).name}</b>${itemInfo(id).d}</span></button>`; }).join('')}</div></div></div>`); }
// 道具の争奪戦。体力の少ない人から1つずつ。CPU の番は少し待ってから進める
let draftT = 0;
function draftBox() {
  const d = G.draft, t = G.turn, mine = t && t.i === G.mi, end = !t, got = d.list.find(o => o.by === G.mi);
  modal(`<div class="box dbox"><div class="dhd"><img src="img/juke.png" alt="じゅけテールナー"><div><h2>道具の争奪戦</h2><p>体力の少ない人から順に、1つずつ早い者勝ち。道具を持っているキャラも一緒に仲間になる。</p><p class="dst ${mine ? 'me' : ''}" role="status">${mine ? 'あなたの番! 1つ選ぼう' : end ? '全員が選び終わった' : `${esc(t.name)}が選んでいる…`}${NET.on && !end ? ' <span id="dleft"></span>' : ''}</p></div></div>
<ol class="dq">${d.q.map((i, n) => `<li class="${n < d.n ? 'past' : n === d.n ? 'now' : ''} ${i === G.mi ? 'me' : ''}">${esc(G.players[i].name)}<small>体力${G.players[i].hp}</small></li>`).join('')}</ol>
<div class="pick draft">${d.list.map((o, i) => { const u = UNIT[o.u], n = itemInfo(o.k); return `<button data-pick="${i}" class="${o.by != null ? 'gone' : ''} ${o.by === G.mi ? 'mine' : ''} ${o.k.length > 1 ? 'gold' : ''}" style="--c:${u ? `var(--c${u.cost})` : 'var(--line)'}" ${mine && o.by == null ? '' : 'disabled'}>${u ? `<img class="un" src="${src(o.u)}" alt="">` : '<i></i>'}<span><b><img src="${ICON[o.k].u}" alt="">${n.name}</b><small>${n.d}</small>${u ? `<em>${u.name}(${u.cost}コスト)</em>` : ''}</span>${o.by != null ? `<u>${esc(G.players[o.by].name)}</u>` : ''}</button>`; }).join('')}</div>
${end && !NET.on ? `<div class="row"><button class="big" data-do="drafted">準備へ進む</button></div>` : end ? '<p class="dnx">まもなく次の準備へ進みます。</p>' : got ? '<p class="dnx">ほかの人が選び終わるのを待っています。</p>' : ''}</div>`);
}
function drafting() { // 1人用の進行
  clearTimeout(draftT); draftBox(); const g = G; if (g.turn && g.turn.ai) draftT = setTimeout(() => { if (G !== g || phase !== 'pick' || !g.draft) return; g.draftAuto(); SND.put(); save(); drafting(); }, 650);
}
function tookOne(r) { SND.up(); banner(`${itemInfo(r.item).name}を取った`, r.unit ? `${UNIT[r.unit].name}が仲間になった` : r.coin ? `控えがいっぱいなので、キャラは${r.coin}コインに替わった` : '', 'win', 1400); }
function plan() { // 準備フェーズに入る(1人用)
  B = null; phase = 'plan'; see = sel = null; fxs = []; nums = []; info(null); save(); if (G.me.offer) { phase = 'pick'; offerBox(G.me.offer); } else if (G.draft) { phase = 'pick'; drafting(); } draw(); G.story && ST.onPlan();
}
function go() {
  if (G.sand) return SB.go();
  if (G.story && G.story.tut && phase === 'plan' && !TUT.allow('go')) return;
  if (phase !== 'plan') return; if (NET.on) { if (NET.st.phase === 'plan' && G.me.hp > 0) { NET.st.ready ? SND.put() : SND.go(); NET.act('ready', { on: !NET.st.ready }); } return; }
  see = null; const n = G.board(G.me).length; G.autoFill(G.me); if (!G.board(G.me).length) { SND.no(); banner('キャラがいない', '下の札を買って、盤面に置こう'); return; }
  G.start(); const m = G.match(0); myT = m.a === 0 ? 0 : 1; flip = myT === 1; foe = myT ? { name: m.A.name, i: m.a } : { name: m.B.name, i: m.b, creep: m.B.creep }; B = new Battle(m.A, m.B, m.seed);
  phase = 'fight'; sel = null; info(null); acc = 0; ending = 1.3; SND.go(); draw(); banner(foe.name, n < G.board(G.me).length ? '空きがあったので、控えを自動で出した' : foe.creep ? '倒すと道具を落とす' : m.B.line || '対戦開始', '', 1100);
}
function result(r) { const sub = []; if (r.drops.length) sub.push('拾った道具: ' + r.drops.map(i => itemInfo(i).name).join('、')); if (r.momo) sub.push(`桃鉄 +${r.momo}コイン`); if (r.bonus) sub.push(`ほうび +${r.bonus}コイン`); if (r.dmg) sub.push(`体力 -${r.dmg}`); if (r.income) sub.push(`収入 +${r.income.sum}`); r.win ? SND.win() : SND.lose(); banner(r.win ? '勝ち!' : '負け…', sub.join(' / '), r.win ? 'win' : '', 2000); }
function done() {
  if (G.sand) return SB.end();
  if (NET.on) return NET.over(); const r = G.finish()[0]; flip = false; myT = 0;
  if (G.story && G.over) { B = null; return ST.end(); }
  if (G.over) { phase = 'end'; store.del(SAVE); G.me.rank === 1 ? SND.up() : SND.lose(); finale(G.me.rank); draw(); return; }
  plan(); result(r);
}
function finale(rank) { const q = G.board(G.me); modal(`<div class="box"><h1>${rank}位</h1><p>${rank === 1 ? 'ナス畑の頂点に立った。収穫祭の主役はあなた。' : rank <= 4 ? '上位入賞。畑の誇り。' : 'いい土になった。次はもっと育つ。'}(${G.stage}-${G.round}まで)</p><div class="row">${q.map(u => `<img src="${src(u.id, rank <= 4 ? 'up' : 'hurt')}" width="96" height="96" alt="${UNIT[u.id].name}">`).join('')}</div><div class="row"><button class="big" data-do="new">もう一度</button><button class="big sub" data-do="title">タイトルへ</button></div></div>`); }
function title() { phase = 'title'; $('#stage').classList.remove('sand'); $('#tut').hidden = true; const s = store.get(SAVE); modal(`<div class="box title"><div class="crowd">${UNITS.slice(0, 24).map(u => `<img src="${src(u.id, u.cost % 2 ? 'idle' : 'up')}" alt="">`).join('')}</div><div><h1>ナス畑<br>タクティクス</h1><p style="margin-top:10px">住人を集めて並べ、ロールをつなげて8人の頂点を目指すオートバトル。</p>${NET.ok ? `<form id="join"><label>名前 <input id="nm" maxlength="10" value="${esc(store.get('nasu-name') || '')}" placeholder="10文字まで" autocomplete="off"></label><button class="big">オンライン対戦に参加</button></form>${NET.err ? `<p class="err">${esc(NET.err)}</p>` : ''}<h3>1人で遊ぶ</h3>` : NET.err ? `<p class="err">${esc(NET.err)}</p>` : ''}<div class="row">${s ? '<button class="big ' + (NET.ok ? 'sub' : '') + '" data-do="load">続きから</button>' : ''}<button class="big ${s || NET.ok ? 'sub' : ''}" data-do="new">はじめる</button><button class="big sub" data-do="story">ストーリー</button><button class="big sub" data-do="tut">チュートリアル</button><button class="big sub" data-do="sand">構築シミュレータ</button><button class="big sub" data-do="help">遊び方</button><button class="big sub" data-do="news">パッチノート</button>${NET.ok ? '' : '<button class="big sub" data-do="online">友達と対戦</button>'}</div></div></div></div>`); }
const helpTabs = k => `<div class="secs tabs">${[['help', '遊び方'], ['rules', '数字のルール'], ['news', 'パッチノート']].map(([d, n], i) => `<button data-do="${d}" class="${i === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
// 数字は engine.js / data.js の値から作る(強さを変えても、ここは直さなくてよい)
const rules = () => {
  const P = Game.prototype, st = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], T = (h, b, c = '') => `<table class="${c}"><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>${b.map(r => `<tr>${r.map((x, i) => i ? `<td>${x}</td>` : `<th>${x}</th>`).join('')}</tr>`).join('')}</table>`;
  const flow = s => [1, 2, 3, 4, 5, 6, 7].map(r => ({ pve: '野良', gift: '争奪戦', pvp: '対人' }[P.kind(s, r)]) + (P.isAug(s, r) ? '<em>贈り物</em>' : ''));
  modal(`<div class="box rules"><button class="close" data-do="close">閉じる</button><h2>遊び方</h2>${helpTabs(1)}<div class="rg">
<section class="wide"><h3>試合の流れ</h3>${T(['', '1戦目', '2戦目', '3戦目', '4戦目', '5戦目', '6戦目', '7戦目'], [['ステージ1', '野良', '野良', '野良', '', '', '', ''], ['ステージ2', ...flow(2)], ['ステージ3', ...flow(3)], ['ステージ4', ...flow(4)], ['ステージ5から', ...flow(5)]], 'flow')}<p>「贈り物」は、その戦いの準備のときにじゅけテールナーが来て、3つから1つ選べる。</p></section>
<section><h3>負けたときのダメージ</h3>${T(['ステージ', ...HIT.slice(2).map((_, i) => i + 2 + (i + 3 === HIT.length ? 'から' : ''))], [['基本', ...HIT.slice(2)]])}<p>対人戦で負けると<b>「基本」+ 残った敵の数</b>だけ体力が減る。引き分け(50秒で決着なし)は両方の負けになり、どちらも減る。30秒を過ぎると、全員の与えるダメージがどんどん上がる。</p><p>野良に負けたときは「残った敵の数 + ステージ」で、多くても10。</p></section>
<section><h3>連勝・連敗ボーナス</h3>${T(['続いた回数', '1', '2〜3', '4〜5', '6から'], [['毎ラウンド', ...[1, 2, 4, 6].map(n => streakGold(n) ? `+${streakGold(n)}コイン` : 'なし')]])}<p>連勝でも連敗でも同じだけもらえる。勝ち負けが入れ替わると1から数え直し。数えるのは対人戦だけで、野良戦では途切れない。</p></section>
<section><h3>毎ラウンドの収入</h3>${T(['内わけ', 'コイン'], [['基本', '5(ステージ1は3〜4)'], ['利子', '持っている10コインごとに+1、最大+5'], ['連勝・連敗', '最大+3'], ['対人戦に勝つ', '+1'], ['野良戦のあと', '+3(ステージ1は+1)']])}<p>利子は、戦いが終わって次のラウンドに入るときの持ち金で決まる。争奪戦のあとにも、同じように収入が入る。</p></section>
<section><h3>経験値とレベル</h3>${T(['次のレベル', ...st.slice(1, 9)], [['必要な量', ...XPREQ.slice(1, 9)]])}<p>毎ラウンド2もらえる。4コインで4買える。出せる人数はレベルと同じ。</p></section>
<section class="wide"><h3>品ぞろえに出る割合</h3>${T(['レベル', ...st.slice(0, 9)], [1, 2, 3, 4, 5].map((c, i) => [`<i style="--c:var(--c${c})"></i>${c}コスト`, ...st.slice(0, 9).map(l => ODDS[l][i] ? ODDS[l][i] + '%' : '-')]))}</section>
<section class="wide"><h3>キャラの枚数(全員で同じ山から引く)</h3>${T(['コスト', ...[1, 2, 3, 4, 5].map(c => `<i style="--c:var(--c${c})"></i>${c}コスト`), '全部で'], (n => [['1人あたり', ...n.map((_, i) => POOL[i + 1] + '枚'), ''], ['住人の数', ...n.map(x => x + '人'), n.reduce((a, b) => a + b) + '人'], ['合計', ...n.map((x, i) => x * POOL[i + 1] + '枚'), n.reduce((a, x, i) => a + x * POOL[i + 1], 0) + '枚']])([1, 2, 3, 4, 5].map(c => UNITS.filter(u => u.cost === c).length)))}<p>誰かの品ぞろえに並ぶか、争奪戦で取られると減る。買わずに更新する、売る、持ち主が敗退すると山に戻る(★2は3枚、★3は9枚分)。同じコストの中では、残りが多いキャラほど出やすく、なくなると出ない。</p><p>★3には9枚いる。5コストは9枚しかないので、ほかの人が1枚でも持っていると★3は作れない。</p></section>
<p>ストーリーは別のルールで、負けると体力が決まった量だけ減る(3回負けると章の始めから)。</p></div></div>`);
};
const help = () => modal(`<div class="box"><button class="close" data-do="close">閉じる</button><h2>遊び方</h2>${helpTabs(0)}<div class="help">
<section><h3>目的</h3><p>7人のライバルと1対1で戦い続け、最後まで体力を残す。負けると、ステージごとの基本値と残った敵の数だけ体力が減る(くわしくは上の「数字のルール」)。</p></section>
<section><h3>買う・置く</h3><p>下の札を押すと控えに入る。ドラッグで盤面へ。戦闘は自動。置ける人数はレベルと同じ。</p></section>
<section><h3>前衛と後衛</h3><p>赤い「前」は前の列、青い「後」は後ろの列向き。前衛は 盾=タンク・拳=近接、後衛は 弓=射撃・魔=魔法・援=支援。</p></section>
<section><h3>育てる</h3><p>同じキャラが3体そろうと★2、★2が3体で★3になる。</p></section>
<section><h3>ロール</h3><p>左の一覧がシナジー。同じロールの別キャラを人数ぶん並べると発動する。</p></section>
<section><h3>お金</h3><p>10コインためるごとに利子が1(最大5)。2連勝か2連敗から、続くほどボーナスがつく。</p></section>
<section><h3>道具</h3><p>左下の道具をキャラへドラッグ。素材が2つそろうと完成品になる。1人3つまで。何を持たせるか迷ったら、図鑑の「おすすめ道具」へ。水色の枠は使い切り。「くぎ抜き」は付けた道具を全部外す(1-3と各ステージの最後にもらえる)。「リフォージャー」は外したうえで別の道具に作り直す。左下の道具に重ねて1つだけ作り直すこともできる(ステージ2からの最後にもらえる)。</p></section>
<section><h3>じゅけテールナーの贈り物</h3><p>2-1・3-2・4-2 の準備のときに来て、3つから1つ選べる。試合中ずっと効くものが中心で、道具やコインがその場でもらえるものも混ざる。</p></section>
<section><h3>道具の争奪戦</h3><p>各ステージの4戦目は、じゅけテールナーの品ぞろえを全員で取り合う。体力の少ない人から順に選べるので、負けている人ほど良い品を取りやすい。</p></section>
<section><h3>ストーリー</h3><p>全6章。決まった相手と5戦し、3回負けると章の始めから。右の一覧で相手を押すと、並びを先に見られる。クリアすると仲間・お守り・畑の模様替え・称号が増える。</p></section>
<section><h3>構築シミュレータ</h3><p>自分と相手の盤面を、人数・★・道具の制限なしで組んで戦わせる。「勝率を調べる」で100回分の結果も見られる。</p></section>
<section><h3>集計</h3><p>右下の表で、キャラごとの与えたダメージ・受けたダメージ・回復量が見られる。見出しを押すと、その順に並ぶ。</p></section>
<section><h3>売る・偵察</h3><p>キャラを下の棚へドラッグすると売れる。右の名前を押すと相手の盤面を見られる。</p></section>
<section><h3>キー</h3><p>D 品ぞろえ更新 / F 経験値 / E 選んだキャラを売る / Space 戦闘開始</p></section></div></div>`);
// GitHub の画面(https)からは対戦サーバーと直接通信できないので、招待リンクのページへ移動して参加する
const ghZip = () => { const m = /^([\w-]+)\.github\.io$/.exec(location.hostname), r = location.pathname.split('/')[1]; return m && r ? `https://github.com/${m[1]}/${r}/archive/refs/heads/main.zip` : ''; };
const inviteUrl = s => { try { const u = new URL(s.trim()); return u.protocol === 'http:' && !u.username && /^(\d{1,3}(\.\d{1,3}){3}|localhost)$/.test(u.hostname) && /^[a-z0-9]+$/.test(u.searchParams.get('room') || '') ? `http://${u.host}/?room=${u.searchParams.get('room')}` : ''; } catch { return ''; } };
const howto = () => modal(`<div class="box howto"><button class="close" data-do="close">閉じる</button><h2>友達と対戦(Hamachi)</h2><p>2〜8人で遊べます。全員が Hamachi で同じネットワークに入ってから始めてください(同じ LAN でも遊べます)。</p>
<h3>招待された人</h3><p>もらった招待リンクを貼ってください。「保護されていない」という警告が出たら、友達のリンクだと確かめてから進んでください。</p><form id="invite"><input id="inv" placeholder="http://25.…:8740/?room=…" autocomplete="off" aria-label="招待リンク"><button class="big">参加する</button></form><p class="err" id="inverr" role="status"></p>
<h3>部屋を立てる人(1人だけ)</h3><ol><li><a href="https://nodejs.org/ja" target="_blank" rel="noopener">Node.js</a> を入れる(最初の1回だけ)</li><li>${ghZip() ? `<a href="${ghZip()}">ゲーム一式(ZIP)</a> をダウンロードして「すべて展開」する` : 'ゲームのフォルダを開く'}</li><li>「オンライン対戦を始める.bat」を開く。Windows に通信の許可を聞かれたら許可する</li><li>開いた画面で参加し、「Hamachi」と書かれた招待リンクを友達に送る</li></ol></div>`);
const bookTabs = k => `<div class="secs tabs">${[['book', '住人'], ['items', '道具'], ['rec', 'おすすめ道具'], ['gifts', '贈り物']].map(([d, n], i) => `<button data-do="${d}" class="${i === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const book = () => modal(`<div class="box"><button class="close" data-do="close">閉じる</button><h2>図鑑</h2>${bookTabs(0)}<p>性格とロールは本人たちの話とサーバーのロールをもとに、性能はこのゲーム用に考えたものです。</p><div class="book">${UNITS.map(u => `<div style="--c:var(--c${u.cost})"><img src="${src(u.id)}" alt=""><p style="color:inherit"><b>${u.name}</b>${roleTag(u)}<span>${u.cost}コスト・${u.traits.map(t => TRAITS[t].name).join('・')}</span><br>${u.flavor}</p></div>`).join('')}</div></div>`);
// 道具の合成表(左)と、選んだ道具のくわしい説明(右)
let itSel = 'tt';
const STAT = { ad: ['攻撃力', 1], ap: ['スキル威力', 1], as: ['攻撃速度', 1], res: ['防御・魔防'], hp: ['体力'], mana: ['開始マナ'] };
const itemPic = (k, c = '') => `<button data-item="${k}" class="${c}" title="${itemInfo(k).name}"><img src="${ICON[k].u}" alt="${itemInfo(k).name}"></button>`;
function itemPane(k) {
  const n = itemInfo(k), made = MADE[k], st = Object.entries(n.s).filter(([a]) => STAT[a]).map(([a, v]) => `<li>${STAT[a][0]}<b>+${STAT[a][1] ? Math.round(v * 100) + '%' : v}</b></li>`).join('');
  const hd = `<div class="ihd"><img src="${ICON[k].u}" alt=""><div><h3>${n.name}</h3>${made ? `<div class="mix">${itemPic(k[0])}${BASE[k[0]].name}<i>+</i>${itemPic(k[1])}${BASE[k[1]].name}</div>` : `<small>${BASE[k] ? '素材' : '使い切りの道具'}</small>`}</div></div>${st ? `<ul class="ist">${st}</ul>` : ''}`;
  if (USE[k]) return hd + `<p>${n.d}</p>`;
  if (!made) return hd + `<h4>この素材で作れるもの</h4><div class="mk">${[...ORDER].map(o => { const m = combine(k, o); return `<div>${itemPic(o)}<i>→</i>${itemPic(m)}<span><b>${itemInfo(m).name}</b>${itemInfo(m).d}</span></div>`; }).join('')}</div>`;
  const role = Object.keys(REC.role).filter(a => REC.role[a].split(' ').includes(k)), who = UNITS.filter(u => REC.unit[u.id].split(' ').includes(k));
  return hd + (NOTE[k][0] ? `<p>${NOTE[k][0]}</p>` : '') + `<p class="hint"><b>コツ</b>${NOTE[k][1]}</p><h4>おすすめの型</h4><div class="rl">${role.map(a => roleTag({ arch: a })).join('') || '<small>どの型でも、おすすめ5つには入っていない</small>'}</div>
<h4>おすすめの住人</h4><div class="wh">${who.map(u => `<figure style="--c:var(--c${u.cost})"><img src="${src(u.id)}" alt=""><figcaption>${u.name}</figcaption></figure>`).join('') || '<small>おすすめ3つに入れている住人はいない</small>'}</div>`;
}
const itemMark = () => { $('#ipane').innerHTML = itemPane(itSel); $('#ipane').scrollTop = 0; document.querySelectorAll('.igrid [data-item]').forEach(b => b.classList.toggle('on', b.dataset.item === itSel)); };
const itemBook = () => {
  const cell = (k, c) => `<button data-item="${k}" class="${c}" title="${itemInfo(k).name}" ${c === 'dup' ? 'tabindex="-1"' : ''}><img src="${ICON[k].u}" alt=""><span>${itemInfo(k).name}</span></button>`, O = [...ORDER];
  modal(`<div class="box"><button class="close" data-do="close">閉じる</button><h2>図鑑</h2>${bookTabs(1)}<p>縦と横の素材を合わせると、交わるところの道具になる。押すとくわしい説明が出る。</p>
<div class="items"><div><div class="igrid"><i></i>${O.map(o => cell(o, 'raw')).join('')}${O.map((a, i) => cell(a, 'raw') + O.map((b, j) => cell(combine(a, b), j < i ? 'dup' : '')).join('')).join('')}</div><div class="igrid use">${Object.keys(USE).map(k => cell(k, '')).join('')}<small>使い切りの道具</small></div></div><div id="ipane" aria-live="polite"></div></div></div>`); itemMark();
};
// じゅけテールナーの贈り物の一覧
const giftBook = () => {
  const when = a => a.tier === 2 ? '4-2だけ' : a.id === 'heal' ? '体力が85以下のとき' : '', list = f => `<div class="gb">${AUGS.filter(a => !!a.f === f).map(a => `<div><i class="ag ${f ? 'now' : ''}">${f ? '今すぐ' : 'ずっと'}</i><p><b>${a.name}${when(a) ? `<small>${when(a)}</small>` : ''}</b>${a.d}</p></div>`).join('')}</div>`;
  modal(`<div class="box gbox"><button class="close" data-do="close">閉じる</button><h2>図鑑</h2>${bookTabs(3)}<div class="dhd"><img src="img/juke.png" alt="じゅけテールナー"><div><h3>じゅけテールナーの贈り物</h3><p>2-1・3-2・4-2 の準備のときに来て、3つから1つ選べる。3つのうち2つは「ずっと」、1つは「今すぐ」。同じ贈り物は1試合に1回だけ。</p></div></div>
<h3>ずっと(試合の最後まで効く)</h3>${list(false)}<h3>今すぐ(その場で1回もらえる)</h3>${list(true)}</div>`);
};
const recBook = () => { const ic = k => `<img src="${ICON[k].u}" alt="">`; modal(`<div class="box"><button class="close" data-do="close">閉じる</button><h2>図鑑</h2>${bookTabs(2)}<p>道具だけを変えて何度も戦わせ、勝ちやすかったもの。上ほどおすすめ。</p>
<div class="rec">${Object.entries(REC.role).map(([a, q]) => `<section><h3>${roleTag({ arch: a })}</h3>${q.split(' ').map(k => `<div title="${itemInfo(k).d}">${ic(k)}<p><b>${itemInfo(k).name}</b><span>${[...k].map(o => `<u>${ic(o)}${BASE[o].name}</u>`).join('')}</span></p></div>`).join('')}</section>`).join('')}</div>
<h3>キャラごとのおすすめ3つ</h3><div class="book recu">${UNITS.map(u => `<div style="--c:var(--c${u.cost})"><img src="${src(u.id)}" alt=""><p style="color:inherit"><b>${u.name}</b>${roleTag(u)}<i>${REC.unit[u.id].split(' ').map(k => `<em title="${itemInfo(k).d}">${ic(k)}${itemInfo(k).name}</em>`).join('')}</i></p></div>`).join('')}</div></div>`); };

// ---- 操作 ----
const myUnits = () => phase === 'plan' || phase === 'pick' ? G.me.units : G ? G.bench(G.me) : [];
const upos = u => u.r != null ? cell(u.c, 4 + u.r) : [BENCHX(u.b), BENCHY];
function pick(x, y) { // 押した場所のキャラ。手前優先
  if (!G) return null; const ok = (a, b) => Math.abs(x - a) < 34 && y > b - 72 && y < b + 18;
  if (B) { const f = B.u.filter(u => u.hp > 0 && ok(sx(u.x), sy(u.y))).sort((a, b) => sy(b.y) - sy(a.y))[0]; if (f) return { u: f, own: false }; }
  if (G.sand) return B ? null : SB.pick(ok);
  if (see) { const f = G.board(see).filter(u => ok(...cell(u.c, 4 + u.r))).sort((a, b) => b.r - a.r)[0]; if (f) return { u: f, own: false }; }
  const q = (see ? G.bench(G.me) : myUnits()).filter(u => ok(...upos(u))).sort((a, b) => upos(b)[1] - upos(a)[1])[0]; return q ? { u: q, own: true } : null;
}
function slot(x, y) { // 置き先
  if (Math.abs(y - BENCHY + 6) < 40) for (let i = 0; i < 9; i++) if (Math.abs(x - BENCHX(i)) < 39) return { b: i };
  let best = null, bd = 44; for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) { const [a, b] = cell(c, r + 4), q = Math.hypot(x - a, (y - b) * 1.2); if (q < bd) { bd = q; best = { c, r }; } } return best;
}
const WHY = { cap: ['これ以上は出せない', 'レベルを上げると1人増える'], full: ['控えがいっぱい', '盤面に出すか、売って空けよう'], gold: ['コインが足りない', ''], items: ['道具は1人3つまで', ''], bare: ['外す道具がない', '使おうとした道具は減っていない'], turn: ['まだ順番じゃない', ''], taken: ['先に取られた', 'ほかの品を選ぼう'] };
// 操作の入り口。1人用はその場で、オンラインはサーバーに頼んで結果を待つ
function act(t, a, ok) {
  if (G.sand) return;
  if (G.story && G.story.tut) { if (!TUT.allow(t, a)) return; const f = ok; ok = r => { if (t === 'roll') TUT.rolled = true; f && f(r); }; }
  const fin = r => { if (!r.ok) { SND.no(); WHY[r.why] && banner(...WHY[r.why], '', 1100); } else { ok && ok(r); if (r.merged) { const m = G.me.units.find(u => u.uid === r.merged); if (m) merged(m); } } draw(); };
  if (NET.on) return NET.act(t, a).then(r => { G && fin(r); }); fin(G.act(G.me, t, a, phase === 'fight')); phase === 'plan' && save();
}
function sell(u) { if (!u || !G.me.units.includes(u) || (B && u.r != null)) return; act('sell', { uid: u.uid }, r => { SND.sell(); if (sel === u || (sel && sel.uid === u.uid)) sel = null; hover = null; info(null); nums.push({ x: 1300, y: 640, s: `+${r.gold}コイン`, t: 0, col: '#ffcf30', big: 1 }); }); }
cv.addEventListener('pointerdown', e => { const [x, y] = at(e), h = pick(x, y); $('#tip').hidden = true; if (!h) { sel = null; info(null); return; } sel = h.u; info(h.u); if (h.own && (phase === 'plan' || (phase === 'fight' && h.u.r == null))) { drag = { u: h.u, x, y, x0: x, y0: y }; cv.setPointerCapture(e.pointerId); } });
$('#items').addEventListener('pointerdown', e => { const b = e.target.closest('.it'); if (!b || !G) return; e.preventDefault(); const k = +b.dataset.i, [x, y] = at(e), im = new Image(); im.id = 'ghost'; im.src = ICON[G.me.items[k]].u; im.style.left = x + 'px'; im.style.top = y + 'px'; $('#stage').append(im); drag = { it: k, el: im, x, y, x0: x, y0: y }; });
addEventListener('pointermove', e => {
  if (!G) return; const [x, y] = at(e);
  if (drag) { drag.x = x; drag.y = y; if (Math.hypot(x - drag.x0, y - drag.y0) > 6) drag.on = true; if (drag.el) { drag.el.style.left = x + 'px'; drag.el.style.top = y + 'px'; $('#tip').hidden = true; } const s = $('#sellbox'); s.className = drag.on && drag.u ? 'on' : ''; if (drag.on && drag.u) s.textContent = G.sand ? 'ここで離すと盤面から外す' : `ここで離すと ${G.worth(drag.u)}コインで売る`; return; }
  if (e.target === cv && e.pointerType === 'mouse') { const h = pick(x, y); if ((h && h.u) !== hover) { hover = h && h.u; info(hover || sel); } cv.style.cursor = h ? h.own ? 'grab' : 'pointer' : ''; }
});
function drop(cancel) {
  if (!drag) return; const d = drag; drag = null; $('#sellbox').className = ''; d.el && d.el.remove(); if (G && G.sand) return SB.drop(d, cancel); if (!d.on || cancel) return;
  if (d.u) { if (!G.me.units.includes(d.u)) return; if (d.y > 652) return sell(d.u); const p = see ? null : slot(d.x, d.y); if (!p || (phase !== 'plan' && p.r != null)) return; const id = d.u.uid; act('place', { uid: id, ...p }, () => { SND.put(); pop.set(id, clock); }); }
  else {
    const s = $('#stage').getBoundingClientRect(), on = [...document.querySelectorAll('#items .it')].find(b => { const q = b.getBoundingClientRect(), x = d.x * S + s.left, y = d.y * S + s.top; return x >= q.left && x <= q.right && y >= q.top && y <= q.bottom; });
    if (on) { const j = +on.dataset.i; if (G.me.items[d.it] === 'r' && j !== d.it && !USE[G.me.items[j]]) act('forge', { i: d.it, j }, forged); return draw(); }
    const h = pick(d.x, d.y); if (h && h.own && !see) { const id = h.u.uid; act('equip', { i: d.it, uid: id }, r => { r.got ? forged(r) : r.off ? (SND.sell(), banner(`道具を${r.off}つ外した`, '左下に戻った', '', 1000)) : SND.up(); pop.set(id, clock); sel = G.me.units.find(u => u.uid === id) || null; info(sel); }); } }
  draw();
}
addEventListener('pointerup', () => drop()); addEventListener('pointercancel', () => drop(true));
const forged = r => { SND.up(); banner('作り直した', r.got.map(i => itemInfo(i).name).join('、'), 'win', 1600); };
function merged(m) { SND.up(); pop.set(m.uid, clock); const p = B && m.r != null ? null : upos(m); p && fxs.push({ k: 'ring', X: p[0], Y: p[1] - 20, t: 0, d: .6, col: '#ffcf30' }); banner(`${UNIT[m.id].name} ★${m.star}`, '', 'win', 1000); }
const can = () => ['plan', 'fight'].includes(phase) && G.me.hp > 0;
const buy = i => can() && G.me.shop[i] && act('buy', { i }, r => r.merged || SND.buy());
const reroll = () => can() && act('roll', {}, SND.roll);
const xp = () => can() && G.me.lv < 9 && act('xp', {}, r => { if (r.lv) { SND.up(); banner(`レベル${G.me.lv}`, '出せる人数が1人増えた', 'win', 1100); } else SND.buy(); });
$('#cards').onclick = e => { const b = e.target.closest('.card'); b && buy(+b.dataset.c); };
$('#bRoll').onclick = reroll; $('#bXp').onclick = xp; $('#bGo').onclick = go; $('#bLock').onclick = () => can() && act('lock', {});
$('#bQuit').onclick = () => { if (!$('#modal').hidden) return; modal(`<div class="box"><h2>${NET.on ? '部屋を出る?' : 'タイトルに戻る?'}</h2><p>${NET.on ? '残りはCPUが代わりに戦い、この試合には戻れません。' : G && G.sand ? '組んだ盤面は残り、次に開いたときに続きから使えます。' : G && G.story && G.story.tut ? '練習は最初からになります。' : 'ラウンドの準備から再開できます。'}</p><div class="row"><button class="big" data-do="${NET.on ? 'leave' : 'title'}">${NET.on ? '出る' : '戻る'}</button><button class="big sub" data-do="close">続ける</button></div></div>`); };
$('#bSpeed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; store.set('nasu-speed', speed); draw(); }; $('#bMute').onclick = () => { mute = !mute; store.set('nasu-mute', mute ? 1 : 0); draw(); };
$('#bHelp').onclick = () => $('#modal').hidden && help(); $('#bBook').onclick = () => $('#modal').hidden && book();
$('#players').onclick = e => { const b = e.target.closest('.pl'); if (!b || phase !== 'plan') return; const p = G.players[+b.dataset.p]; see = p.i === G.mi || see === p || p.hp <= 0 ? null : p; sel = null; info(null); draw(); };
$('#modal').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (ST.click(d)) return; if (d.item) { itSel = d.item; itemMark(); return; }
  if (d.pick && G.draft && !G.me.offer) { if (NET.on) act('pick', { i: +d.pick }, tookOne); else { const r = G.act(G.me, 'pick', { i: +d.pick }); if (r.ok) { tookOne(r); save(); drafting(); draw(); } } return; }
  if (d.do === 'drafted') { modal(); G.next(); return plan(); }
  if (d.pick) { const k = G.me.offer && G.me.offer.k; if (NET.on) { act('pick', { i: +d.pick }, SND.up); return; } G.act(G.me, 'pick', { i: +d.pick }); SND.up(); modal(); if (k === 'gift' && !G.story) G.next(); plan(); }
  else if (d.copy) { const v = b.previousElementSibling; v.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } b.textContent = ok ? 'コピーした' : '選択した'; }
  else if (d.secs) NET.act('secs', { s: +d.secs }); else if (d.do === 'start') NET.act('start'); else if (d.do === 'relobby') NET.act('lobby'); else if (d.do === 'leave') NET.leave(); else if (d.do === 'online') howto();
  else if (d.do === 'new') { M = null; G = new Game(); modal(); plan(); if (!store.get('nasu-seen')) { store.set('nasu-seen', 1); TUT.ask(); } }
  else if (d.do === 'load') { M = null; try { G = new Game(JSON.parse(store.get(SAVE))); modal(); plan(); } catch { store.del(SAVE); title(); } }
  else if (d.do === 'tut') TUT.start(); else if (d.do === 'sand') SB.start(); else if (d.do === 'help') help(); else if (d.do === 'rules') rules(); else if (d.do === 'news') news(); else if (d.do === 'book') book(); else if (d.do === 'rec') recBook(); else if (d.do === 'items') itemBook(); else if (d.do === 'gifts') giftBook(); else if (d.do === 'title') { G = B = M = null; meter(); flip = false; myT = 0; title(); } else if (d.do === 'close') { modal(); if (phase === 'title') title(); }
};
$('#modal').addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'invite') { const u = inviteUrl($('#inv').value); if (u) location.href = u; else $('#inverr').textContent = '招待リンクの形ではないようです。「http://」から最後まで貼ってください。'; return; } NET.join($('#nm').value.trim()); });
addEventListener('keydown', e => { if (!G || e.target.tagName === 'INPUT' || e.repeat || e.ctrlKey || e.metaKey || !$('#modal').hidden) return; const k = e.key.toLowerCase(); if (G.sand && ['d', 'f', 'e', 'delete'].includes(k)) { if ((k === 'e' || k === 'delete') && phase === 'plan') { const u = hover || sel; u && SB.owner(u) && SB.remove(u); } return; } if (k === 'd') reroll(); else if (k === 'f') xp(); else if (k === 'e') sell(hover && G.me.units.includes(hover) ? hover : sel); else if (k === ' ') { e.preventDefault(); go(); } else if (k === 'escape') { see = sel = null; info(null); draw(); } });
// 説明の吹き出し
const tipAt = (html, x, y) => { const t = $('#tip'); t.innerHTML = html; t.hidden = false; const w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.min(W - w - 8, x) + 'px'; t.style.top = Math.max(50, Math.min(H - h - 8, y)) + 'px'; };
$('#stage').addEventListener('pointerover', e => {
  if (drag || !G) return; const t = e.target.closest('.tr[data-t]'), i = e.target.closest('.it'), c = e.target.closest('.card'), a = e.target.closest('.pl'), l = e.target.closest('.lv'), r = el => { const q = el.getBoundingClientRect(), s = $('#stage').getBoundingClientRect(); return [(q.right - s.left) / S + 8, (q.top - s.top) / S]; };
  if (t) { const k = t.dataset.t, T = TRAITS[k], bo = G.board(t.dataset.f ? G.players[+t.dataset.f] : see || G.me), lv = countTraits(bo).lv[k]; tipAt(`<b>${T.name}</b><br>${T.d}${T.bp.map((b, j) => `<div class="${j + 1 === lv ? 'on' : ''}">${b}人: ${T.t[j]}</div>`).join('')}<div class="who">${UNITS.filter(u => u.traits.includes(k)).map(u => `<img src="${src(u.id)}" class="${bo.some(x => x.id === u.id) ? 'has' : ''}" alt="">`).join('')}</div>`, ...(t.dataset.f === '1' ? [920, r(t)[1]] : r(t))); }
  else if (i) { const it = G.me.items[+i.dataset.i]; if (!it) return; const n = itemInfo(it); tipAt(`<b>${n.name}</b><br>${n.d}${BASE[it] ? `<div class="rc">${[...ORDER].map(o => `<img src="${ICON[o].u}" alt=""><img src="${ICON[combine(it, o)].u}" alt=""><span>${itemInfo(combine(it, o)).name}</span>`).join('')}</div>` : ''}`, r(i)[0], r(i)[1] - 170); }
  else if (c) { const id = G.me.shop[+c.dataset.c]; $('#tip').hidden = true; id && info({ id, star: 1, items: [] }); }
  else if (a && G.players[+a.dataset.p].augs.length) { const p = G.players[+a.dataset.p]; tipAt(`<b>${esc(p.name)}の贈り物</b><br>${p.augs.map(x => AUGS.find(q => q.id === x)).map(q => q.name + ': ' + q.d).join('<br>')}`, 910, r(a)[1]); }
  else if (e.target.closest('.purse') && !e.target.closest('#bLock')) { const q = G.income(G.me), n = Math.abs(G.me.streak); tipAt(`<b>次の収入 ${q.sum}コイン</b><br>基本 ${q.base} / 利子 ${q.i} / 連勝・連敗 ${q.s}<div class="rs"><b>連勝・連敗ボーナス</b>${[[2, '2〜3回'], [4, '4〜5回'], [6, '6回から']].map(([k, t]) => `<div class="${streakGold(n) && streakGold(n) === streakGold(k) ? 'on' : ''}">${t}続く: +${streakGold(k)}コイン</div>`).join('')}</div>${G.story ? '' : `<div class="rs"><b>いま負けたときのダメージ</b><div>${HIT[Math.min(7, G.stage)]} + 残った敵の数</div></div>`}`, 1130, 440); }
  else if (l) { const o = ODDS[G.me.lv]; tipAt(`<b>レベル${G.me.lv}の出やすさ</b><br>${o.map((v, j) => `${j + 1}コスト ${v}%`).join('<br>')}`, 226, 640); }
  else { $('#tip').hidden = true; if (e.target !== cv && !e.target.closest('#info')) info(sel); }
  if (a) info(null); // 順位表に説明カードを重ねない
});

// ---- 描画(キャンバス) ----
const hexPath = (x, y, k = 1) => { g.beginPath(); for (const [a, b] of [[0, -33.5], [42, -16.7], [42, 16.7], [0, 33.5], [-42, 16.7], [-42, -16.7]]) g.lineTo(x + a * k, y + b * k); g.closePath(); };
function sprite(id, pose, x, y, size, face, alpha = 1, rot = 0, sq = 1) { const im = (face < 0 ? FLIP : IMG)[id + pose]; if (!im) return; g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.scale(2 - sq, sq); g.drawImage(im, -size / 2, -size * .97, size, size); g.restore(); }
function star(x, y, r, c) { g.fillStyle = c; g.strokeStyle = '#22172e'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.stroke(); g.fill(); }
const SZ = u => (UNIT[u.id].boss ? 142 : UNIT[u.id].creep ? 84 : 84 + (u.star - 1) * 11);
function shadow(x, y, s, col) { g.fillStyle = col || 'rgba(30,16,24,.38)'; g.beginPath(); g.ellipse(x, y + 1, s * .33, s * .12, 0, 0, 7); g.fill(); }
function overhead(u, x, y, live) {
  const s = SZ(u), top = y - s * .97 - 4, w = 58;
  if (live) {
    const sh = u.sh.reduce((a, b) => a + b.v, 0), tot = Math.max(u.max, u.hp + sh); g.fillStyle = '#22172e'; g.fillRect(x - w / 2 - 2, top - 8, w + 4, u.maxMana ? 14 : 10);
    g.fillStyle = u.team !== myT ? '#e5554f' : '#6fce58'; g.fillRect(x - w / 2, top - 6, w * u.hp / tot, 6); g.fillStyle = '#f3f3fa'; g.fillRect(x - w / 2 + w * u.hp / tot, top - 6, w * sh / tot, 6);
    g.fillStyle = 'rgba(34,23,46,.55)'; for (let k = 300; k < tot; k += 300) g.fillRect(x - w / 2 + w * k / tot, top - 6, 1, 6);
    if (u.maxMana) { g.fillStyle = '#58a9ff'; g.fillRect(x - w / 2, top + 1, w * Math.min(1, u.mana / u.maxMana), 3); }
  }
  if (!UNIT[u.id].creep && u.star > 1) for (let i = 0; i < u.star; i++) star(x + (i - (u.star - 1) / 2) * 14, top - (live ? 15 : 4), 7.5, u.star > 2 ? '#ffcf30' : '#dfe6f5');
  if (!live && !UNIT[u.id].creep) { const d = UNIT[u.id], X = x - 42; g.font = '700 12px "BIZ UDPGothic",sans-serif'; g.textAlign = 'center'; [[isFront(d) ? '前' : '後', isFront(d) ? '#d8433c' : '#2f78d0'], [ROLE[d.arch][0], '#3a2a4a']].forEach(([t, col], i) => { const Y = y - 32 + i * 17; g.fillStyle = '#22172e'; g.fillRect(X - 1, Y - 1, 19, 19); g.fillStyle = col; g.fillRect(X + 1, Y + 1, 15, 15); g.fillStyle = '#fff'; g.fillText(t, X + 8.5, Y + 13); }); }
  { const n = (u.items || []).length, w = Math.min(19, 72 / n); for (let i = 0; i < n; i++) g.drawImage(ICON[u.items[i]].c, x + (i - (n - 1) / 2) * w - 9, y + 4, 18, 18); }
}
function idleUnit(u, x, y, face = 1) { const s = SZ(u), p = clock - (pop.get(u.uid) ?? -9), sq = p < .25 ? 1 + Math.sin(p / .25 * Math.PI) * .16 : 1 + (still ? 0 : Math.sin(clock * 2.6 + (u.uid * 1.7 || 0)) * .012); if (sel === u || hover === u) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, s * .36, s * .14, 0, 0, 7); g.stroke(); } shadow(x, y, s, UNIT[u.id].cost ? ['', 'rgba(60,56,54,.6)', 'rgba(40,110,55,.75)', 'rgba(40,90,170,.8)', 'rgba(130,50,170,.8)', 'rgba(225,130,20,.85)'][UNIT[u.id].cost] : null); sprite(u.id, 'idle', x, y, s, face, 1, 0, sq); }
function frame(now) {
  requestAnimationFrame(frame); if (B && now > mNext) { mNext = now + 250; meter(); } const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; clock += dt;
  if (B && phase === 'fight') {
    if (!B.over) { acc += dt * speed; while (acc >= DT && !B.over) { B.step(); acc -= DT; for (const e of B.ev) event(e); B.ev.length = 0; } if (B.over) ending = 1.3; }
    else if ((ending -= dt * Math.min(speed, 2)) <= 0) { done(); }
  }
  const fdt = dt * (B ? speed : 1); fxs = fxs.filter(f => (f.t += fdt) < f.d); nums = nums.filter(n => (n.t += dt * (B ? Math.min(2, speed) : 1)) < .85); shake = Math.max(0, shake - dt * 24);
  g.setTransform(D, 0, 0, D, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(ST.bg(), 0, 0, W, 812); g.imageSmoothingEnabled = true;
  if (!G) return; if (shake && !still) g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  const tgt = drag && drag.on && G.sand ? drag.u || drag.id ? SB.slot(drag.x, drag.y) : null : drag && drag.on ? drag.u ? slot(drag.x, drag.y) : null : null, over = drag && drag.on && !drag.u && !drag.id ? pick(drag.x, drag.y) : null;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const [x, y] = cell(c, r), mine = r > 3, on = tgt && (G.sand ? tgt.R === r && tgt.C === c : mine && tgt.r === r - 4 && tgt.c === c); hexPath(x, y, .95); g.fillStyle = on ? 'rgba(255,214,90,.55)' : mine ? 'rgba(255,226,170,.13)' : 'rgba(40,16,50,.17)'; g.fill(); g.strokeStyle = mine ? drag && drag.u && phase === 'plan' ? 'rgba(255,236,180,.75)' : 'rgba(255,232,185,.3)' : 'rgba(30,12,40,.28)'; g.lineWidth = 2; g.stroke(); }
  if (tgt && tgt.b != null) { g.fillStyle = 'rgba(255,214,90,.5)'; g.fillRect(BENCHX(tgt.b) - 36, BENCHY - 32, 72, 60); }
  if (!B && phase === 'plan') { g.font = '700 13px "BIZ UDPGothic",sans-serif'; g.textAlign = 'center'; for (const [r, t, col] of [[4, '前列', '#ffb3a8'], [7, '後列', '#a9d0ff']]) { const [x, y] = cell(0, r); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#22172e'; g.strokeText(t, x - 62, y - (r > 4 ? 14 : -5)); g.fillStyle = col; g.fillText(t, x - 62, y - (r > 4 ? 14 : -5)); } }
  const L = [];
  if (B) {
    for (const u of B.u) if (u.hp > 0) L.push([flip ? 7 - u.y : u.y, () => fighter(u, dt)]);
  } else for (const u of see ? G.board(see) : phase === 'end' ? [] : G.board(G.me)) if (!(drag && drag.on && drag.u === u)) { const [x, y] = cell(u.c, 4 + u.r); L.push([4 + u.r, () => { idleUnit(u, x, y + 12); overhead(u, x, y + 12); if (over && over.u === u) { hexPath(x, y, .95); g.strokeStyle = '#ffcf30'; g.lineWidth = 4; g.stroke(); } }]); }
  if (G.sand && !B) for (const u of G.players[1].units) if (!(drag && drag.on && drag.u === u)) { const [C, R] = SB.at(1, u), [x, y] = cell(C, R); L.push([R, () => { idleUnit(u, x, y + 12, -1); overhead(u, x, y + 12); if (over && over.u === u) { hexPath(x, y, .95); g.strokeStyle = '#ffcf30'; g.lineWidth = 4; g.stroke(); } }]); }
  for (const u of G.bench(G.me)) if (!(drag && drag.on && drag.u === u)) L.push([20, () => { idleUnit(u, BENCHX(u.b), BENCHY + 12); overhead(u, BENCHX(u.b), BENCHY + 12); }]);
  L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]()); fxs.forEach(paint);
  g.textAlign = 'center'; for (const n of nums) { const k = n.t / .85, s = n.big ? 24 : n.crit ? 21 : 15; g.globalAlpha = Math.min(1, 3 - k * 3); g.font = `700 ${s}px "BIZ UDPGothic",sans-serif`; g.lineWidth = 4; g.strokeStyle = '#22172e'; g.lineJoin = 'round'; const y = n.y - 26 * Math.sqrt(k); g.strokeText(n.s, n.x, y); g.fillStyle = n.col; g.fillText(n.s, n.x, y); } g.globalAlpha = 1;
  if (drag && drag.on && drag.u) { shadow(drag.x, drag.y + 26, 70); sprite(drag.u.id, 'hurt', drag.x, drag.y + 28, SZ(drag.u) * 1.08, 1); }
}
function fighter(u, dt) {
  const x0 = sx(u.x), y0 = sy(u.y) + 12, s = SZ(u), over = B.over; let pose = 'idle', x = x0, y = y0, rot = 0, sq = 1; const st = u.stunT > B.t;
  if (over) { pose = 'up'; y -= still ? 0 : Math.abs(Math.sin(clock * 9 + x)) * 9; }
  else if (st) { pose = 'hurt'; }
  else if (u.pose && u.pose[1] > B.t) { pose = u.pose[0]; if (pose === 'slash' && u.range < 2 && u.tgt) { const k = Math.sin(Math.min(1, (B.t - u.lunge) / .22) * Math.PI) * 15, a = Math.atan2(sy(u.tgt.y) - sy(u.y), sx(u.tgt.x) - x0); x += Math.cos(a) * k; y += Math.sin(a) * k; } else if (pose === 'cast') sq = 1.06; }
  else if (u.mv < 1) { pose = 'run'; y -= Math.abs(Math.sin(u.mv * Math.PI * 2)) * 6; rot = u.face * .04; }
  else sq = 1 + (still ? 0 : Math.sin(clock * 3 + x) * .012);
  if (u.hurtT > clock) x += Math.sin(clock * 70) * 2;
  if (sel === u || hover === u) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.ellipse(x0, y0, s * .36, s * .14, 0, 0, 7); g.stroke(); }
  shadow(x0, y0, s, u.team !== myT ? 'rgba(170,35,50,.55)' : 'rgba(50,100,190,.55)'); sprite(u.id, pose, x, y, s, flip ? -u.face : u.face, 1, flip ? -rot : rot, sq);
  if (u.sh.some(h => h.v > 1)) { g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y - s * .44, s * .46, s * .52, 0, 0, 7); g.stroke(); }
  if (u.burnT > B.t) for (let i = 0; i < 3; i++) { const k = (clock * 1.6 + i / 3) % 1; g.fillStyle = k < .5 ? '#ffd23a' : '#ff6a2f'; g.fillRect(x - 16 + i * 14, y - 12 - k * 34, 6 * (1 - k) + 2, 6 * (1 - k) + 2); }
  if (st) for (let i = 0; i < 3; i++) { const a = clock * 5 + i * 2.1; star(x + Math.cos(a) * 20, y - s * .86 + Math.sin(a) * 6, 5, '#ffe14a'); }
  overhead(u, x, y, true);
}
const COLR = { p: '#ffb25e', m: '#8fd0ff', t: '#ffffff', h: '#8df07a' };
function event(e) {
  if (e.k === 'num') { const u = B.u.find(q => q.uid === e.uid && Math.abs(q.x - e.x) < 1.5); if (u && e.c !== 'h') u.hurtT = clock + .1; if (nums.length < 60 && (e.v > 8 || e.crit)) nums.push({ x: sx(e.x) + (Math.random() - .5) * 34, y: sy(e.y) - 44, s: (e.c === 'h' ? '+' : '') + e.v + (e.crit ? '!' : ''), t: 0, col: COLR[e.c], crit: e.crit }); if (e.c !== 'h') thud(); return; }
  if (e.k === 'say') return nums.push({ x: sx(e.x), y: sy(e.y) - 96, s: e.s, t: -.4, col: '#ffffff', big: 1 });
  if (e.k === 'cast') { SND.cast(); fxs.push({ k: 'ring', X: sx(e.u.x), Y: sy(e.u.y) - 20, t: 0, d: .35, col: '#ffffff' }); if (e.u.d.cost > 2) nums.push({ x: sx(e.u.x), y: sy(e.u.y) - 100, s: e.s, t: -.2, col: '#ffe89a' }); return; }
  if (e.k === 'die') { fxs.push({ k: 'die', id: e.u.id, face: flip ? -e.u.face : e.u.face, s: SZ(e.u), X: sx(e.u.x), Y: sy(e.u.y) + 12, t: 0, d: .5 }); return; }
  if (e.k === 'shot') return fxs.push({ ...e, X: sx(e.from.x), Y: sy(e.from.y) - 32, t: 0 });
  if (e.k === 'boom' || e.k === 'firework' || e.k === 'spin') shake = Math.min(9, shake + 5);
  fxs.push({ ...e, X: sx(e.x), Y: sy(e.y) - (['boom', 'petal', 'spin', 'firework'].includes(e.k) ? 0 : 30), X2: e.to && sx(e.to.x), Y2: e.to && sy(e.to.y) - 30, t: 0, d: { hit: .18, boom: .4, petal: .55, beam: .35, zap: .25, guard: .45, heal: .6, firework: .8, rise: .6, spin: .5 }[e.k] || .3, seed: Math.random() * 99 });
}
function paint(f) {
  const k = f.t / f.d; if (k < 0) return; g.save(); const dot = (x, y, s, c) => { g.fillStyle = c; g.fillRect(x - s / 2, y - s / 2, s, s); };
  if (f.k === 'shot') {
    const X2 = sx(f.to.x), Y2 = sy(f.to.y) - 32, x = f.X + (X2 - f.X) * k, y = f.Y + (Y2 - f.Y) * k - (['soup', 'pad', 'ball'].includes(f.s) ? Math.sin(k * Math.PI) * 46 : 0); g.translate(x, y);
    if (f.s === 'dot') { g.rotate(Math.atan2(Y2 - f.Y, X2 - f.X)); g.fillStyle = '#22172e'; g.fillRect(-9, -4, 18, 8); g.fillStyle = UNIT[f.from.id].arch === 'shot' ? '#ffd87a' : '#b7a2ff'; g.fillRect(-7, -2, 14, 4); }
    else if (f.s === 'text') { g.font = '700 17px "BIZ UDPGothic",sans-serif'; g.lineWidth = 4; g.strokeStyle = '#22172e'; g.textAlign = 'center'; const s = 'つまりだから要するに実質'[Math.floor((f.X * 7 + f.from.dmgOut) % 12)]; g.strokeText(s, 0, 6); g.fillStyle = '#fff'; g.fillText(s, 0, 6); }
    else { if (['pad', 'key', 'feather'].includes(f.s)) g.rotate(k * 14); const [c, h] = { feather: ['#7d5434', '#f8efd9'], ball: ['#7b4fd0', '#ffffff'], orb: ['#86d8cf', '#ffffff'], soup: ['#e2562a', '#ffd23a'], pad: ['#3a3646', '#e84a3f'], key: ['#ffcf30', '#fff3b0'] }[f.s]; g.fillStyle = '#22172e'; g.fillRect(-11, -8, 22, 16); g.fillStyle = c; g.fillRect(-9, -6, 18, 12); g.fillStyle = h; g.fillRect(f.s === 'ball' ? -9 : 1, f.s === 'ball' ? 0 : -4, f.s === 'ball' ? 18 : 5, 6); }
  } else if (f.k === 'hit') for (let i = 0; i < 6; i++) { const a = i * 1.047 + f.seed; dot(f.X + Math.cos(a) * 26 * k, f.Y + Math.sin(a) * 22 * k, 7 * (1 - k) + 1, i % 2 ? '#fff' : '#ffd23a'); }
  else if (f.k === 'boom') { const R = 20 + ((f.n || 1) * HX + 10) * Math.sqrt(k); g.globalAlpha = 1 - k; g.fillStyle = f.col; g.beginPath(); g.ellipse(f.X, f.Y, R, R * .66, 0, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); }
  else if (f.k === 'petal') for (let i = 0; i < 26; i++) { const a = i * 2.4 + f.seed, r = (f.n * HX) * Math.sqrt((i + 1) / 26); g.globalAlpha = 1 - k; dot(f.X + Math.cos(a + k * 1.3) * r, f.Y + Math.sin(a + k * 1.3) * r * .66 - k * 26, 8, i % 3 ? f.col : '#fff'); }
  else if (f.k === 'firework') { const C = ['#ffd23b', '#ff5a4a', '#ffffff', '#7be9ff']; g.globalAlpha = Math.min(1, 2 - k * 2); for (let q = 1; q <= 3; q++) for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + q * .2, r = Math.sqrt(k) * q * 68; dot(f.X + Math.cos(a) * r, f.Y + Math.sin(a) * r * .72 + k * k * 24, 10 - q, C[(q + i) % 4]); } }
  else if (f.k === 'rise') { const y = f.Y - 40 + (f.Y2 - f.Y) * k - Math.sin(k * Math.PI) * 150, x = f.X + (f.X2 - f.X) * k; for (let i = 0; i < 5; i++) dot(x - (f.X2 - f.X) * i * .02, y + i * 9, 11 - i * 2, i ? '#ff8a3a' : '#fff3b0'); }
  else if (f.k === 'beam') { const a = Math.atan2(f.Y2 - f.Y, f.X2 - f.X); g.translate(f.X, f.Y); g.rotate(a); g.globalAlpha = 1 - k; const w = (f.n ? 40 : 20) * (1 - k * .6); g.fillStyle = f.col; g.fillRect(0, -w / 2, 760 * Math.min(1, k * 4), w); g.fillStyle = '#fff'; g.fillRect(0, -w / 6, 760 * Math.min(1, k * 4), w / 3); }
  else if (f.k === 'zap') { g.globalAlpha = 1 - k; for (const [w, c] of [[8, '#22172e'], [4, f.col]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(f.X, f.Y); for (let i = 1; i < 6; i++) g.lineTo(f.X + (f.X2 - f.X) * i / 6 + (i % 2 ? 11 : -11), f.Y + (f.Y2 - f.Y) * i / 6 + (i % 2 ? -9 : 9)); g.lineTo(f.X2, f.Y2); g.stroke(); } }
  else if (f.k === 'guard') { g.globalAlpha = 1 - k; g.lineWidth = 6; g.strokeStyle = f.col || '#fff'; const R = 34 + (f.n || 0) * HX * k + 12 * k; g.beginPath(); g.ellipse(f.X, f.Y, R, R * (f.n ? .7 : 1), 0, 0, 7); g.stroke(); }
  else if (f.k === 'heal') for (let i = 0; i < 6; i++) { const x = f.X - 26 + i * 10, y = f.Y + 26 - k * 56 - (i % 3) * 9; g.globalAlpha = 1 - k; const c = f.col || '#8df07a'; g.fillStyle = c; g.fillRect(x - 5, y - 1.5, 10, 3); g.fillRect(x - 1.5, y - 5, 3, 10); }
  else if (f.k === 'spin') { const R = f.n * HX * .85, a = k * 9; g.lineWidth = 16 * (1 - k); g.strokeStyle = 'rgba(230,235,250,.7)'; g.beginPath(); g.ellipse(f.X, f.Y, R, R * .68, 0, a - 2.4, a); g.stroke(); const x = f.X + Math.cos(a) * R, y = f.Y + Math.sin(a) * R * .68; g.fillStyle = '#22172e'; g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); g.fillStyle = '#5a5a72'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); }
  else if (f.k === 'ring') { g.globalAlpha = 1 - k; g.lineWidth = 6 * (1 - k) + 1; g.strokeStyle = f.col; g.beginPath(); g.arc(f.X, f.Y, 20 + k * 50, 0, 7); g.stroke(); }
  else if (f.k === 'die') sprite(f.id, 'hurt', f.X - f.face * k * 26, f.Y - Math.sin(k * Math.PI) * 26, f.s, f.face, 1 - k, -f.face * k * 1.2);
  g.restore();
}
title(); requestAnimationFrame(frame); NET.hello();
