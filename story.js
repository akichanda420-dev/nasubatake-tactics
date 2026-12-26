'use strict';
// ストーリーモードの中身(章・会話・敵の編成・解放されるもの)と進行。画面は story_ui.js
if (typeof module !== 'undefined') { Object.assign(globalThis, require('./data.js'), require('./engine.js')); }

// 最初から仲間の10人。残り17人は章クリアで加わる(通常モードとオンラインは、いつでも全員使える)
const STORY_START = ['kozaru', 'tsunamayo', 'jakenne', 'rokupc', 'saboten', 'unago', 'kagirepu', 'baachau', 'urupc', 'jun3'];
const CHARMS = {
  coin: { name: 'おこづかい袋', d: '章の始めに8コイン多く持つ' },
  pow: { name: '花火の火の粉', d: '味方全員の攻撃力とスキル威力+15%' },
  life: { name: 'おかわり券', d: '負けられる回数が1回増える' },
};
const THEMES = {
  day: { name: '昼の畑' }, dusk: { name: '夕焼けの畑', f: [['multiply', '#ffb48a']] }, snow: { name: '雪の畑', f: [['multiply', '#b9d4f2'], ['screen', '#4a5a70']] },
  night: { name: '夜の畑', f: [['multiply', '#6672b8']] }, gold: { name: '金色の畑', f: [['multiply', '#ffe08a'], ['screen', '#3a2a00']] },
};
// 敵は「id*★数:道具,道具」。並びは型を見て自動で決まる。t = 会話 [誰, ポーズ, せりふ]。誰が空なら地の文
const CHAPTERS = [
  { name: '畑当番、はじめました', boss: 'akujiking', join: ['nakamoto', 'darashinai', 'akujiking'], theme: 'dusk', rank: '見習い当番', d: '荒れた畑を片づけて、最初の仲間を集める。',
    intro: [['', '', '収穫祭まで、あと少し。ところが畑では、野良ナスが好き勝手に歩き回っていた。'], ['juke', '', '新しい畑当番だね。屋台はここに出しておくから、道具がいるときは寄っていって。'], ['kozaru', 'up', 'ウキャッ! 人手が足りないなら、とりあえず10人集まったよ!'], ['juke', '', 'まずは畑を片づけよう。住人を並べて、あとは見守るだけでいい。']],
    pre: [['akujiking', 'idle', '片づけ、おつかれさま。お腹がすいただろう。本日のおすすめを用意したよ。'], ['nakamoto', 'cast', '野菜は抜いてあります。'], ['akujiking', 'cast', '……食べきれたら、の話だけれどね。']],
    end: [['akujiking', 'up', '完食とは恐れ入った。祭りの台所は、こちらで引き受けよう。'], ['darashinai', 'idle', '買い出しの車なら出しますよ。人数が多いので、2往復ですね。']],
    fights: [['野良ナスの群れ', 'まだ寝ぼけている', ['c_nasu', 'c_nasu', 'c_nasu']], ['ナスとカラス', '上からも来る', ['c_nasu', 'c_nasu', 'c_karasu', 'c_karasu']], ['通りすがりの先輩', '後輩のほうが先に着いていた', ['baachau', 'kozaru*2', 'kagirepu']], ['モグラの巣', '足元に注意', ['c_mogura', 'c_mogura', 'c_mogura', 'c_karasu*2']], ['厨房の主', '食べきるまで帰れない', ['akujiking', 'nakamoto', 'darashinai', 'unago']]] },
  { name: '終わらない雑談', boss: 'ikoan', join: ['pakaan', 'ikoan', 'tamori'], charm: 'coin', rank: '聞き役', d: '畑の休憩所から、話し声が止まらない。',
    intro: [['', '', '休憩所をのぞくと、話し声がもれていた。昨日から、ずっと。'], ['ikoan', 'cast', 'それでね、ここからが本題なんだけど、その前に前提を3つ話してもいい?'], ['tsunamayo', 'hurt', 'まずい、目が合った。もう帰れないやつだ。'], ['juke', '', '祭りの準備に戻ってもらわないとね。ひと区切りつけてきて。']],
    pre: [['tamori', 'slash', '今の負けは運だよね? 運だよね? もう一回!'], ['ikoan', 'cast', 'ちょうどいい、その話もしたかったんだ。1.5倍速でいくね。']],
    end: [['ikoan', 'up', 'こんなに最後まで聞いてくれた人、久しぶりだよ。続きは畑でやろう。'], ['pakaan', 'idle', '首を長くして待ってた。最初から長いけど。'], ['tamori', 'up', 'おもしろかった。コントローラーは……拾ってくる。']],
    fights: [['休憩所の番カラス', '話を聞きすぎて寝不足', ['c_karasu*2', 'c_karasu*2', 'c_nasu*2']], ['長い前置き', '本題はまだ先', ['pakaan*2', 'rokupc*2', 'tsunamayo*2']], ['運負けの夜', '壁ぎわに立たないこと', ['tamori', 'jakenne*2', 'saboten*2', 'kagirepu']], ['相づち係', 'うんうん', ['pakaan*2', 'baachau*2', 'unago*2', 'jun3']], ['1.5倍速の語り手', '息継ぎの場所がわからない', ['ikoan*2:tm', 'tamori*2', 'pakaan*2', 'akujiking*2', 'kagirepu*2']]] },
  { name: '吹雪の合宿', boss: 'sutomo', join: ['amaryllis', 'sutomo', 'unchiking'], theme: 'snow', rank: '雪かき名人', field: 'snow', d: '祭りの出し物を探して、雪の畑へ。',
    intro: [['', '', '祭りの出し物が足りない。雪の畑に、とびきりの作り手がいるらしい。'], ['saboten', 'up', '雪見で一杯、いいですねえ。'], ['kagirepu', 'idle', '先に言っておきますけど、つぶれたら運ぶの大変なので、ほどほどに。'], ['unchiking', 'cast', '待て。寒い日の畑は、余の肥えた土がいちばん温かいのだ。']],
    pre: [['sutomo', 'cast', 'ちょうど新作ができたところ。テストプレイ、していくよね?'], ['amaryllis', 'idle', 'じゃあ、うまくいったほうに便乗します。']],
    end: [['sutomo', 'up', 'いいデータが取れた! 祭りの出し物、まかせて。お礼はゆでたパスタ1kgでいいよ。'], ['unchiking', 'up', '余も行こう。祭りの畑には、王がいるものだ。']],
    fights: [['雪だまりのモグラ', '白くて見えない', ['c_mogura*2', 'c_mogura*2', 'c_karasu*2']], ['雪見酒の会', 'もう一杯…', ['saboten*2:bb', 'darashinai', 'baachau*2', 'jakenne*2']], ['肥えた土の王', '近づくと、わかる', ['unchiking*2', 'unago*2', 'urupc*2', 'tsunamayo*2']], ['便乗の達人', '勝っているほうの味方', ['amaryllis*2:tt', 'jun3*2', 'akujiking', 'nakamoto*2', 'kozaru*2']], ['新作テストプレイ', 'バグではなく仕様', ['sutomo*2:tm', 'unchiking*2', 'amaryllis*2', 'saboten*2:ff', 'darashinai', 'urupc*2']]] },
  { name: '四尺玉の夜', boss: 'hanabishi', join: ['hanabishi', 'saruniki', 'tsuwa'], theme: 'night', charm: 'pow', rank: '火の用心', field: 'night', d: '祭りの花火を、共用スペース以外で上げてもらう。',
    intro: [['', '', '日が落ちた畑の向こうで、何かが赤く光った。'], ['jun3', 'idle', 'あ、兄ですね。たぶん試し打ちです。'], ['juke', '', '祭りに花火はほしい。ただし、共用スペースはだめ。そこだけ約束してもらおう。'], ['saruniki', 'up', 'お、後輩が集まってるな! わかってるよな?']],
    pre: [['hanabishi', 'idle', '共用スペースでは、もうやらない。……ここは畑だから、いいよな。'], ['tsuwa', 'cast', 'あと1戦だけ付き合うよ。あと1戦だけ。']],
    end: [['hanabishi', 'up', 'いい場所だ。祭りの夜は、ここから四尺玉を上げる。'], ['saruniki', 'up', '勝っても負けても騒ぐぞ! 今日は負けたけど騒ぐ!']],
    fights: [['夜道のイノシシ', 'まっすぐ来る', ['c_inoshishi', 'c_inoshishi', 'c_karasu*2']], ['あと1戦の人', '1戦では終わらない', ['tsuwa', 'ikoan*2', 'pakaan*2', 'tsunamayo*2']], ['先輩のお通り', '後輩の同期も後輩', ['saruniki*2', 'kozaru*2', 'baachau*2', 'unago*2', 'sutomo*2']], ['火薬庫の番', '火気厳禁', ['jun3*3:kk', 'amaryllis*2', 'unchiking*2', 'akujiking*2', 'jakenne*2']], ['四尺玉の打ち上げ師', 'たまやー', ['hanabishi*2:tt,fb', 'tsuwa', 'saruniki', 'tamori*2', 'jun3*2', 'darashinai*2']]] },
  { name: '世界大会、畑予選', boss: 'dorapa', join: ['aripoke', 'madara', 'dorapa'], charm: 'life', rank: '畑予選の覇者', field: 'dusk', d: '祭りの目玉は対戦大会。まずは予選を勝ち抜く。',
    intro: [['', '', '祭りの目玉、対戦大会。申し込み用紙には、見覚えのある強者の名前が並んでいた。'], ['urupc', 'cast', '本体のほうも出るって。……本体はこっちだけど。'], ['aripoke', 'idle', '世界の卓を見てきた。畑の予選も、手は抜かないよ。'], ['juke', '', '道具はよく選んで。ここからは、並べ方で差がつく。']],
    pre: [['dorapa', 'cast', '(先に動いたほうが勝つ。追い風が来ていなければ、の話だが)'], ['madara', 'idle', 'この決勝、歴史に残る組み合わせだね。くわしく話すと長くなるよ。']],
    end: [['madara', 'up', 'みごとな連鎖だった。祭りの本戦でもう一度やろう。'], ['aripoke', 'up', '負けは負け。……あとで鍵アカウントに書いておく。']],
    fights: [['予選1組', '初戦から重い', ['nakamoto*2', 'rokupc*2', 'amaryllis*2', 'akujiking', 'tsunamayo']], ['大連鎖の使い手', '何連鎖するかは運', ['madara:kk', 'urupc*2', 'jakenne*2', 'saboten*2', 'unchiking']], ['鍵の向こう側', '見えないところから来る', ['aripoke:ke', 'ikoan', 'jun3*2', 'akujiking*2', 'tamori', 'kagirepu*2']], ['野良の乱入', '申し込みはしていない', ['c_oonasu', 'c_inoshishi*2', 'c_inoshishi*2', 'c_karasu*3']], ['先手必勝の名コンビ', '追い風だけは苦手', ['dorapa:kk,ke', 'madara', 'aripoke*2', 'saruniki', 'saboten*2:ff', 'tsunamayo*2', 'darashinai*2']]] },
  { name: '収穫祭', boss: 'aminsuke', join: ['aminsuke', 'chinzaburo'], theme: 'gold', rank: '収穫祭の主役', hard: 1, field: 'gold', d: '祭り当日。最後に待つのは、この畑を作った人。',
    intro: [['', '', '収穫祭の朝。畑はすっかり片づき、屋台が並び、住人がそろった。'], ['aminsuke', 'idle', 'よくここまで集めたな。八年前は、ここには何もなかった。'], ['chinzaburo', 'up', '番号036、ただいま出場。鉄球は自前です。'], ['aminsuke', 'cast', '祭りのしめくくりは力くらべだ。手加減はしない。']],
    pre: [['aminsuke', 'idle', '在籍年数なら負けないつもりだ。だが今日は、おまえが集めた畑の力を見せてくれ。'], ['juke', '', '最後の戦いだ。いい畑になったね。']],
    end: [['aminsuke', 'up', '見事だ。……この畑は、もう安心だな。'], ['hanabishi', 'cast', 'よし、上げるぞ! ここは共用スペースじゃない!'], ['', '', '夜空に四尺玉が開いた。騒ぐ人、語る人、もう一杯飲む人、歌う人。ナス畑は、今日もにぎやかだ。'], ['juke', '', 'おつかれさま、畑当番。来年もよろしく。']],
    fights: [['最後の大ナス', '誰も収穫しなかった', ['c_oonasu', 'c_nasu*2', 'c_nasu*2', 'c_karasu*2']], ['のど自慢と大食い', '両方いっぺんに来た', ['sutomo*2', 'nakamoto*2', 'akujiking*2:fb', 'tsuwa', 'amaryllis*2', 'saboten*2']], ['祭りの夜の打ち上げ', 'たまやー!', ['hanabishi*2:tt', 'saruniki:kf', 'tamori*2', 'jun3*2', 'aripoke', 'unago*2']], ['番号036', '鉄球は自前', ['chinzaburo:kk,fb', 'unchiking*2', 'tsuwa*2', 'madara*2', 'urupc*2', 'tsunamayo*2', 'darashinai*2']], ['八年目の所長', 'この畑を作った人', ['aminsuke*2:fb,mm', 'chinzaburo:kf', 'dorapa:ke', 'hanabishi*2', 'madara', 'darashinai*2', 'amaryllis*2', 'akujiking*2']]] },
];
const storyMembers = clear => [...STORY_START, ...CHAPTERS.flatMap((c, i) => clear[i] ? c.join : [])];
const LOSE = 34; // 1敗で減る体力。3敗で終わり

class Story extends Game {
  constructor(save, o = {}) { // o = { ch, hard, charm, clear, fail }
    super(save); if (save) return;
    const C = CHAPTERS[o.ch], open = new Set(storyMembers(o.clear || {})); this.story = { ch: o.ch, n: 0, hard: !!o.hard, charm: o.charm || null, seen: -1 };
    this.stage = o.ch + 2; this.round = 1; this.pool = Object.fromEntries(UNITS.map(u => [u.id, open.has(u.id) ? POOL[u.cost] : 0]));
    const me = { ...this.players[0], ai: false, hp: 100 + (o.charm === 'life' ? LOSE : 0), gold: [10, 14, 24, 38, 60, 75][o.ch] + (o.charm === 'coin' ? 8 : 0) + Math.min(3, o.fail || 0) * 4, xp: 0, lv: [3, 4, 5, 6, 7, 7][o.ch], units: [], items: [this.randBase(), this.randBase()], augs: o.charm === 'pow' ? ['pow'] : [], shop: [], streak: 0, offer: null };
    this.players = [me, ...C.fights.map((f, i) => this.enemy(f, i + 1, o.hard))]; for (let i = 0; i < [2, 3, 4, 5, 6, 7][o.ch]; i++) this.giveRandom(me, i > 4 ? 3 : i > 1 ? 2 : 1); this.autoFill(me); this.roll(me);
  }
  enemy([name, line, list], i, hard) {
    const p = { i, name, line, ai: true, hp: 100, gold: 0, xp: 0, lv: list.length, units: [], items: [], augs: hard ? ['hp', 'pow'] : [], shop: [], streak: 0, plan: [] };
    list.forEach((s, k) => { const [, id, star, it] = /^(\w+)(?:\*(\d))?(?::(.+))?$/.exec(s); const u = { uid: `e${i}_${k}`, id, star: Math.min(UNIT[id].cost > 4 ? 2 : 3, (+star || 1) + (hard && k < 1 ? 1 : 0)), items: it ? it.split(',') : [], b: 90 + k }; p.units.push(u); this.spot(p, u); }); return p;
  }
  kind() { return 'pvp'; }
  roll(p) { // まだ仲間になっていないコストの枠は、下のコストから出す
    if (!this.story && !this.players?.[0]) return super.roll(p); this.unshop(p);
    for (let i = 0; i < 5; i++) { let x = Math.random() * 100, c = 0; const o = ODDS[p.lv]; while (c < 4 && (x -= o[c]) >= 0) c++; let q = []; for (; c >= 0 && !q.length; c--) q = UNITS.filter(u => u.cost === c + 1 && this.pool[u.id] > 0); let k = Math.random() * q.reduce((a, u) => a + this.pool[u.id], 0), id = null; for (const u of q) if ((k -= this.pool[u.id]) < 0) { id = u.id; break; } if (id) this.pool[id]--; p.shop.push(id); }
  }
  augChoices(p) { const big = UNITS.some(u => u.cost === 4 && this.pool[u.id] > 0); const q = AUGS.filter(a => !p.augs.includes(a.id) && a.id !== 'heal' && (a.id !== 'star4' || big) && (a.tier || 1) <= (this.stage > 3 ? 2 : 1)); return q.map(a => [Math.random(), a]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(a => a[1]); }
  start() { this.autoFill(this.me); const e = this.players[this.story.n + 1]; return this.matches = [{ a: 0, b: e.i, A: this.side(this.me), B: { ...this.side(e), line: e.line }, seed: Math.random() * 1e9 | 0 }]; }
  finish() {
    const m = this.matches[0], o = new Battle(m.A, m.B, m.seed).run(), p = this.me, s = this.story, win = o.win === 0, r = { win, dmg: 0, foe: m.B.name, drops: [] };
    const k = countTraits(m.A.units).lv.momo; if (k) p.gold += r.momo = [1, 3][k - 1] + (win ? 1 : 0);
    if (win) { this.players[s.n + 1].hp = 0; s.n++; p.streak = Math.max(1, p.streak + 1); r.bonus = 8 + s.ch * 3; p.gold += r.bonus; for (let i = 0; i < (s.ch > 1 ? 2 : 1); i++) r.drops.push(this.randBase()); if (s.n === 2) r.drops.push('x'); if (s.n === 4) r.drops.push('r'); p.items.push(...r.drops); }
    else { r.dmg = Math.min(p.hp, LOSE); p.hp = p.hp > LOSE ? p.hp - LOSE : 0; p.streak = Math.min(-1, p.streak - 1); }
    this.win = s.n >= this.players.length - 1; this.over = this.win || p.hp <= 0; if (!this.over) this.next(r); return [r];
  }
  next(r) {
    const p = this.me, s = this.story, g = this.income(p); this.round = s.n + 1; p.gold += g.sum; r.income = g; this.addXp(p, 6 + s.ch * 3); if (p.augs.includes('roll')) p.free = 1; if (!p.lock) this.roll(p); p.lock = false; p.offer = null;
    if (r.win && s.n === 1) p.offer = { k: 'aug', list: this.augChoices(p).map(a => a.id) };
    else if (r.win && s.n === 3) { const q = new Set(); while (q.size < 4) q.add(q.size < 2 ? combine(this.randBase(), this.randBase()) : this.randBase()); p.offer = { k: 'gift', list: [...q] }; }
  }
}
if (typeof module !== 'undefined') module.exports = { Story, CHAPTERS, CHARMS, THEMES, STORY_START, storyMembers };
