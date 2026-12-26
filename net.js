'use strict';
// オンライン対戦の画面側。server.js から開いたときだけ動く。盤面 G はサーバーから届くたびに丸ごと置き換わる
const NET = {
  on: false, ok: false, token: null, st: null, v: -1, key: '', no: 0, end: 0, err: '',
  async post(t, a) { const r = await fetch('api/act', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t, a, token: this.token, ...(t === 'join' ? a : {}) }) }); return r.json(); },
  async hello() { // サーバーから開かれているか。前の席が残っていれば戻る
    if (!location.protocol.startsWith('http') || location.hostname.endsWith('.github.io')) return; try { const r = await fetch('api/hello'); this.ok = r.ok && (await r.json()).nasu === 1; } catch { } if (!this.ok) return;
    let t; try { t = sessionStorage.getItem('nasu-token'); } catch { } const old = store.get('nasu-last');
    if (t && (await this.post('join', { token: t, resume: 1 })).ok) return this.open(t);
    if (old && old !== t && (await this.post('join', { token: old, resume: 1, idle: 1 })).ok) return this.open(old); // タブを閉じて開き直したとき。別のタブで遊んでいる最中なら奪わない
    if (phase === 'title' && !G) title();
  },
  async join(name) { store.set('nasu-name', name); try { const r = await this.post('join', { name }); if (!r.ok) { this.err = r.why || '入れませんでした'; return title(); } this.err = ''; this.open(r.token); } catch { this.err = 'サーバーにつながりません'; title(); } },
  open(t) { this.token = t; this.on = true; this.v = -1; this.key = ''; this.no = 0; try { sessionStorage.setItem('nasu-token', t); } catch { } store.set('nasu-last', t); this.es?.close(); this.es = new EventSource('api/events?t=' + encodeURIComponent(t));
    this.es.onmessage = e => { this.lost = false; this.apply(JSON.parse(e.data)); }; this.es.onerror = () => { this.lost = true; draw(); if (this.es.readyState === 2) this.retry(); }; },
  // ページを閉じる瞬間にもここへ来るので、席の控えはサーバーが「席がない」と答えるまで消さない
  retry() { const t = this.token; clearTimeout(this.rt); this.rt = setTimeout(async () => {
    if (!this.on || this.token !== t) return; let r; try { const h = await fetch('api/hello'); r = h.status === 403 ? { ok: false } : await this.post('join', { token: t, resume: 1 }); } catch { return this.retry(); }
    if (this.token !== t) return; if (r.ok) return this.open(t); this.quit(); this.err = '席がなくなりました。招待リンクからもう一度参加してください'; title(); }, 1500); },
  quit() { clearTimeout(this.rt); if (store.get('nasu-last') === this.token) store.del('nasu-last'); this.es?.close(); this.on = false; this.token = this.st = null; try { sessionStorage.removeItem('nasu-token'); } catch { } G = B = M = null; flip = false; myT = 0; meter(); },
  async leave() { try { await this.post('leave'); } catch { } this.quit(); title(); },
  async act(t, a) { try { const r = await this.post(t, a); if (r.st) this.apply(r.st); return r; } catch { banner('通信できません', '', '', 1000); return { ok: false, why: 'net' }; } },
  apply(st) {
    if (!this.on || st.v < this.v) return; this.v = st.v; this.st = st; this.end = Date.now() + st.left;
    if (!st.G) { G = B = M = null; meter(); this.key = ''; phase = st.phase; return this.lobby(); }
    const first = !G, keep = [drag && drag.u, sel, hover].map(u => u && u.uid), seen = see && see.i, wasRank = !first && G.me.rank;
    G = Object.assign(Object.create(Game.prototype), st.G); const find = id => id == null ? null : G.me.units.find(u => u.uid === id) || null;
    if (!B) { sel = find(keep[1]); hover = find(keep[2]); } if (drag && drag.u && !(drag.u = find(keep[0]))) { drag = null; $('#sellbox').className = ''; } if (seen != null) see = G.players[seen].hp > 0 ? G.players[seen] : null;
    const key = [st.phase, G.stage, G.round, st.phase === 'end' && st.host].join('-'); // 結果画面は、主催が引き継がれたら再戦ボタンを出し直す
    if (key !== this.key) {
      this.key = key; if (first) modal();
      if (st.phase === 'fight') this.fight(st.match);
      else if (st.phase === 'end') { B = null; phase = 'end'; this.final(); }
      else { B = null; flip = false; myT = 0; phase = 'plan'; see = sel = hover = null; fxs = []; nums = []; info(null); if (!$('#modal').hidden && $('#modal .pick')) modal(); const r = st.res; if (r && !first) result(r); if (G.me.rank && !wasRank) this.dead(); }
    }
    if (G.draft && G.me.hp > 0) { const o = JSON.stringify([G.draft, G.players.map(p => p.name)]); if (this.offer !== o || $('#modal').hidden) { this.offer = o; draftBox(); } }
    else if (G.me.offer && st.phase !== 'end') { const o = JSON.stringify(G.me.offer); if (this.offer !== o || $('#modal').hidden) { this.offer = o; offerBox(G.me.offer); } } else if (this.offer) { this.offer = null; if ($('#modal .pick')) modal(); }
    draw();
  },
  fight(m) {
    see = sel = hover = null; info(null); if ($('#modal .pick')) modal(); fxs = []; nums = []; foe = m.foe; myT = m.team; flip = m.team === 1; B = new Battle(m.A, m.B, m.seed); phase = 'fight'; acc = 0; ending = 1.3; this.no = m.no; this.sent = false;
    for (let n = Math.floor(m.ago / 1000 / DT) - 20; n > 0 && !B.over; n--) { B.step(); B.ev.length = 0; } // 途中から戻ったときは追いつく
    SND.go(); banner(G.me.hp > 0 ? foe.name : `${m.who} 対 ${foe.name}`, G.me.hp > 0 ? foe.creep ? '倒すと道具を落とす' : '対戦開始' : '観戦中', '', 1100);
  },
  over() { if (!this.sent) { this.sent = true; if (G.me.hp > 0) this.act('done', { no: this.no }); draw(); } },
  dead() { SND.lose(); modal(`<div class="box"><h1>${G.me.rank}位</h1><p>${G.me.rank <= 4 ? '上位入賞。畑の誇り。' : 'いい土になった。次はもっと育つ。'}残っている人の試合をこのまま観戦できます。</p><div class="row"><button class="big" data-do="close">観戦する</button><button class="big sub" data-do="leave">部屋を出る</button></div></div>`); },
  final() { const q = [...G.players].sort((a, b) => (a.rank || 0) - (b.rank || 0) || b.hp - a.hp), h = this.st.host; G.me.rank === 1 ? SND.up() : SND.lose(); modal(`<div class="box"><h1>${G.me.rank === 1 ? '優勝!' : `${G.me.rank}位`}</h1><p>${G.stage}-${G.round}で決着。${q[0].rank ? '' : '人が全員敗退したので、残りはCPUどうし。'}</p><ol class="rank">${q.map((p, i) => `<li class="${p.i === G.mi ? 'me' : ''}"><b>${p.rank || i + 1}位</b><span>${esc(p.name)}</span><small>${p.ai ? 'CPU' : ''}</small></li>`).join('')}</ol><div class="row">${h ? '<button class="big" data-do="relobby">ロビーに戻って再戦</button>' : '<p>主催者がロビーに戻すと、もう一度遊べます。</p>'}<button class="big sub" data-do="leave">部屋を出る</button></div></div>`); },
  lobby() {
    const s = this.st, n = s.people.filter(p => p.on).length, sig = JSON.stringify([s.phase, s.people, s.host, s.secs]); if (this.sig === sig && $('#modal .lobby')) return; this.sig = sig; info(null);
    modal(`<div class="box lobby"><h2>${s.phase === 'busy' ? '試合が終わるのを待っています' : 'オンライン対戦のロビー'}</h2><p>${s.phase === 'busy' ? '次の試合から参加できます。' : `空いた席にはCPUが入ります(いま ${n}人)。`}</p><ol class="seats">${Array.from({ length: 8 }, (_, i) => { const p = s.people[i]; return `<li class="${p ? 'in' : ''} ${p && p.me ? 'me' : ''}">${p ? `<b>${esc(p.name)}</b><small>${p.host ? '主催' : p.on ? '参加中' : '切断中'}</small>` : 'CPU'}</li>`; }).join('')}</ol>`
      + (s.host ? `<h3>友達を呼ぶ</h3><p>同じLANかHamachiにつながっている人に、このリンクを送ってください。</p>${s.urls.map((u, i) => `<div class="url"><input readonly value="${esc(u.url)}" aria-label="招待リンク"><button class="big sub" data-copy="${i}">コピー</button><small>${esc(u.name)}</small></div>`).join('') || '<p>ネットワークが見つかりません。</p>'}<h3>準備時間</h3><div class="row secs">${[30, 45, 60, 90].map(x => `<button class="${x === s.secs ? 'on' : ''}" data-secs="${x}">${x}秒</button>`).join('')}</div>` : s.phase === 'lobby' ? `<p class="hostwait">準備時間は${s.secs}秒。主催者が始めるのを待っています。</p>` : '')
      + `<div class="row">${s.host && s.phase === 'lobby' ? '<button class="big" data-do="start">対戦をはじめる</button>' : ''}<button class="big sub" data-do="leave">部屋を出る</button></div></div>`);
  },
  status() { // 上の帯に出す文
    const s = this.st, left = Math.max(0, Math.ceil((this.end - Date.now()) / 1000)); if (this.lost) return '再接続しています…'; if (!s || !s.G) return '';
    if (s.phase === 'plan') return `準備 残り${left}秒(${s.wait.filter(w => w[0]).length}/${s.wait.length}人 完了)`; if (s.phase === 'gift') return `道具の争奪戦 残り${left}秒`;
    if (s.phase === 'fight') return B && B.over && this.sent ? 'ほかの対戦を待っています' : (G.me.hp > 0 ? '対戦相手: ' : '観戦中: ') + (foe ? foe.name : ''); return '';
  },
};
setInterval(() => { if (NET.on && G && !see) { $('#phase').textContent = NET.status(); const e = $('#dleft'); if (e) e.textContent = `残り${Math.max(0, Math.ceil((NET.end - Date.now()) / 1000))}秒`; } }, 250);
