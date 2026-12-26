'use strict';
// ストーリーモードの画面側。章えらび・会話・解放の記録。中身は story.js
const SRUN = 'nasu-story-run', SPROG = 'nasu-story';
const ST = {
  p: null, bgs: {}, t: null, ch: null,
  load() { // 記録が壊れていても遊べるように、知っている形だけ拾う
    let s = {}; try { s = JSON.parse(store.get(SPROG)) || {}; } catch { } const o = v => v && typeof v === 'object' ? v : {};
    this.p = { clear: o(s.clear), hard: o(s.hard), fail: o(s.fail), charm: s.charm, theme: s.theme }; if (!this.charms().includes(this.p.charm)) this.p.charm = null; if (!this.themes().includes(this.p.theme)) this.p.theme = 'day';
  },
  keep() { store.set(SPROG, JSON.stringify(this.p)); },
  got(k) { return CHAPTERS.filter((c, i) => this.p.clear[i] && c[k]).map(c => c[k]); },
  charms() { return this.got('charm'); }, themes() { return ['day', ...this.got('theme')]; },
  open(i) { return i === 0 || !!this.p.clear[i - 1]; }, get hardOpen() { return !!this.p.clear[CHAPTERS.length - 1]; },
  rank() { return CHAPTERS.every((_, i) => this.p.hard[i]) ? '大豊作の主' : this.got('rank').pop() || ''; },
  bg() { // 畑の模様替え。ストーリー中はその章の景色になる
    const k = G && G.story ? CHAPTERS[G.story.ch].field || 'day' : this.p.theme, f = THEMES[k].f; if (!f) return bg;
    if (!this.bgs[k]) { const c = document.createElement('canvas'); c.width = bg.width; c.height = bg.height; const x = c.getContext('2d'); x.drawImage(bg, 0, 0); for (const [m, col] of f) { x.globalCompositeOperation = m; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); } this.bgs[k] = c; } return this.bgs[k];
  },
  run() { try { const s = JSON.parse(store.get(SRUN)); return s && s.story && CHAPTERS[s.story.ch] ? s : null; } catch { return null; } },
  // ---- 章えらび ----
  menu() {
    phase = 'title'; const p = this.p, r = this.run(), n = storyMembers(p.clear).length, one = (k, on, name, d) => `<button data-st="${k}" class="${on ? 'on' : ''}"${d ? ` title="${d}"` : ''}>${name}</button>`, lock = (name, i) => `<span class="lk">${name}<small>${i + 1}章クリアで解放</small></span>`;
    modal(`<div class="box story"><button class="close" data-do="title">戻る</button><h2>ストーリー</h2><p>仲間 ${n} / ${UNITS.length}人${this.rank() ? `・称号「${this.rank()}」` : ''}。各章5戦、3回負けると章の始めから。${r ? '' : '章をクリアすると仲間が増える。'}</p>
      ${r ? `<div class="cont"><span>${r.story.ch + 1}章「${CHAPTERS[r.story.ch].name}」${r.story.hard ? '(大豊作)' : ''}の${r.story.n + 1}戦目まで進んでいる</span><button class="big" data-st="cont">続きから</button></div>` : ''}
      <ol class="chs">${CHAPTERS.map((c, i) => { const op = this.open(i), done = p.clear[i]; return `<li class="${op ? '' : 'lock'}"><img src="${src(c.boss, done ? 'up' : 'idle')}" alt=""><div><small>${i + 1}章${done ? '・クリア' : ''}${p.hard[i] ? '・★大豊作' : ''}</small><b>${op ? c.name : '???'}</b><p>${op ? c.d : `${i}章をクリアすると進める`}</p>${op ? `<div class="row"><button class="big${done ? ' sub' : ''}" data-st="go" data-ch="${i}">${done ? 'もう一度' : 'はじめる'}</button>${this.hardOpen ? `<button class="big sub" data-st="hard" data-ch="${i}">大豊作</button>` : ''}</div>` : ''}</div></li>`; }).join('')}</ol>
      <h3>お守り<small>ストーリー中だけ効く。1つ選べる</small></h3><div class="row secs">${one('charm:', !p.charm, 'なし')}${CHAPTERS.map((c, i) => !c.charm ? '' : p.clear[i] ? one('charm:' + c.charm, p.charm === c.charm, `${CHARMS[c.charm].name}<small>${CHARMS[c.charm].d}</small>`) : lock('お守り', i)).join('')}</div>
      <h3>畑の模様替え<small>通常モードとオンラインの、自分の画面に効く</small></h3><div class="row secs">${one('theme:day', p.theme === 'day', THEMES.day.name)}${CHAPTERS.map((c, i) => !c.theme ? '' : p.clear[i] ? one('theme:' + c.theme, p.theme === c.theme, THEMES[c.theme].name) : lock(THEMES[c.theme].name, i)).join('')}</div></div>`);
  },
  begin(ch, hard) { M = null; this.no = null; G = new Story(null, { ch, hard, charm: this.p.charm, clear: this.p.clear, fail: this.p.fail[ch] }); modal(); plan(); },
  // ---- 会話 ----
  talk(lines, then) { this.t = { lines, i: 0, then }; this.line(); },
  line() {
    const t = this.t; if (t.i >= t.lines.length) { this.t = null; modal(); return t.then && t.then(); } const [w, pose, s] = t.lines[t.i], last = t.i === t.lines.length - 1;
    modal(`<div class="box talk"><div class="who">${w === 'juke' ? '<img class="jk" src="img/juke.png" alt="">' : w ? `<img src="${src(w, pose || 'idle')}" alt="">` : ''}</div><div><b>${w === 'juke' ? 'じゅけテールナー' : w ? UNIT[w].name : ''}</b><p>${s}</p><div class="row"><button class="big" data-st="next">${last ? 'とじる' : '次へ'}</button>${last ? '' : '<button class="big sub" data-st="skip">とばす</button>'}<small>${t.i + 1} / ${t.lines.length}</small></div></div></div>`); $('#modal [data-st=next]').focus();
  },
  onPlan() { const s = G.story, c = CHAPTERS[s.ch]; if (s.tut || s.seen >= s.n) return; const t = s.n === 0 ? c.intro : s.n === G.players.length - 2 ? c.pre : null; s.seen = s.n; save(); if (t) this.talk(t, draw); },
  // ---- 章の終わり ----
  end() {
    if (G.story.tut) return TUT.end(); const s = G.story, c = CHAPTERS[s.ch], win = G.win, first = win && !this.p.clear[s.ch], hard1 = win && s.hard && !this.p.hard[s.ch], q = G.board(G.me); phase = 'end'; store.del(SRUN); this.ch = [s.ch, s.hard];
    if (win) { this.p.clear[s.ch] = 1; if (s.hard) this.p.hard[s.ch] = 1; delete this.p.fail[s.ch]; } else this.p.fail[s.ch] = Math.min(3, (this.p.fail[s.ch] || 0) + 1); this.keep(); win ? SND.up() : SND.lose(); draw();
    const nx = s.ch + 1 < CHAPTERS.length, team = `<div class="row">${q.map(u => `<img src="${src(u.id, win ? 'up' : 'hurt')}" width="80" height="80" alt="${UNIT[u.id].name}">`).join('')}</div>`;
    if (!win) return modal(`<div class="box"><h1>章のやり直し</h1><p>「${G.players[s.n + 1].name}」に届かなかった。次は差し入れで、${this.p.fail[s.ch] * 4}コイン多く持って始められる。</p>${team}<div class="row"><button class="big" data-st="retry">もう一度挑む</button><button class="big sub" data-st="menu">章えらびへ</button></div></div>`);
    const L = []; if (first) { if (c.charm) L.push(`お守り「${CHARMS[c.charm].name}」: ${CHARMS[c.charm].d}`); if (c.theme) L.push(`畑の模様替え「${THEMES[c.theme].name}」`); L.push(`称号「${c.rank}」`); if (nx) L.push(`${s.ch + 2}章「${CHAPTERS[s.ch + 1].name}」`); if (c.hard) L.push('高難度「大豊作」: 全部の章に、手ごわい敵で挑める'); } if (hard1) L.push('★大豊作クリアの印'); if (hard1 && this.rank() === '大豊作の主') L.push('称号「大豊作の主」');
    this.talk(c.end, () => modal(`<div class="box"><h1>${s.ch + 1}章 クリア</h1>${first ? `<h3>仲間が増えた</h3><div class="row join">${c.join.map(id => `<figure><img src="${src(id, 'up')}" width="112" height="112" alt=""><figcaption>${UNIT[id].name}</figcaption></figure>`).join('')}</div>` : team}${L.length ? `<h3>解放</h3><ul class="got">${L.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}<div class="row">${nx ? `<button class="big" data-st="go" data-ch="${s.ch + 1}">次の章へ</button>` : ''}<button class="big ${nx ? 'sub' : ''}" data-st="menu">章えらびへ</button></div></div>`));
  },
  click(d) { // ボタンを処理したら true
    const k = d.st; if (!k) return d.do === 'story' ? (G = B = M = null, meter(), this.menu(), true) : false;
    if (k === 'next') { this.t.i++; SND.put(); this.line(); } else if (k === 'skip') { this.t.i = this.t.lines.length; this.line(); }
    else if (k === 'menu') { G = B = M = null; meter(); this.menu(); } else if (k === 'retry') this.begin(...this.ch);
    else if (k === 'go' || k === 'hard') { const i = +d.ch; if (!this.open(i) || (k === 'hard' && !this.hardOpen)) return true; if (this.run() && !this.sure(i, k)) return true; this.begin(i, k === 'hard'); }
    else if (k === 'force') this.begin(+d.ch, d.h === '1');
    else if (k === 'cont') { const r = this.run(); if (r) { M = null; G = new Story(r); modal(); plan(); } }
    else if (k.startsWith('charm:')) { this.p.charm = k.slice(6) || null; this.keep(); this.menu(); } else if (k.startsWith('theme:')) { this.p.theme = k.slice(6); this.keep(); this.menu(); } return true;
  },
  sure(i, k) { modal(`<div class="box"><h2>途中の章をやめて始める?</h2><p>進んでいる章の続きは消えます。クリア済みの記録はそのまま残ります。</p><div class="row"><button class="big" data-st="force" data-ch="${i}" data-h="${k === 'hard' ? 1 : 0}">始める</button><button class="big sub" data-st="menu">戻る</button></div></div>`); return false; },
};
ST.load();
