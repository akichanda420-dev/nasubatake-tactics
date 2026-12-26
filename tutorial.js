'use strict';
// チュートリアル。光っている場所を実際に操作すると次へ進む。盤面は練習専用で、保存も記録もしない
class Tutorial extends Story {
  constructor() {
    super(null, { ch: 0 }); this.story = { ch: 0, n: 0, tut: 1, seen: 9 }; const p = this.players[0]; Object.assign(p, { lv: 2, xp: 0, gold: 20, units: [], items: ['k', 'e'], augs: [] });
    for (const id of Object.keys(this.pool)) if (this.pool[id]) this.pool[id] = POOL[UNIT[id].cost]; this.unshop(p); this.give(p, 'kozaru'); p.shop = ['kozaru', 'tsunamayo', 'kozaru', 'jakenne', 'rokupc']; for (const id of ['kozaru', ...p.shop]) this.pool[id]--;
    this.players = [p, this.enemy(['野良ナス2匹', '練習相手', ['c_nasu', 'c_nasu']], 1), this.enemy(['ナスとカラス', '練習相手その2', ['c_nasu', 'c_nasu', 'c_karasu']], 2)];
  }
}
const TUT = {
  i: 0,
  has: (id, f = () => true) => G.me.units.some(u => u.id === id && f(u)),
  // at = 光らせる場所、pos = 吹き出しの左上、ok = 次へ進む条件(なければ「次へ」ボタン)、can = このあいだ許す操作
  steps: [
    { s: 'ようこそ、ナス畑へ。住人を並べて戦わせるゲームだよ。戦いは自動で進むから、大事なのは準備。練習用の畑で、ひととおりやってみよう。', pos: [500, 200] },
    { s: '下の札が、今日来ている住人。コインで仲間にできる。<b>子猿の札を2枚押して</b>。同じ住人が3体そろうと、合体して★2になる。', at: () => TUT.card('kozaru'), pos: [500, 440], can: { buy: ['kozaru'] }, ok: () => TUT.has('kozaru', u => u.star > 1) },
    { s: '★2になった。買った住人は控えにいるだけでは戦わない。<b>子猿をつかんで、いちばん前の列へ</b>。子猿は近くで殴る「前衛」だ。', at: () => TUT.rows(0, 0), pos: [500, 130], can: {}, ok: () => TUT.has('kozaru', u => u.r === 0) },
    { s: '次は<b>TKGを買って、盤面に置いて</b>。TKGは攻撃を受け止めるタンク。2人とも「オジモンユナイト」のロールを持っている。', at: () => TUT.has('tsunamayo') ? TUT.rows(0, 0) : TUT.card('tsunamayo'), pos: [500, 130], can: { buy: ['tsunamayo'] }, ok: () => countTraits(G.board(G.me)).lv.oji > 0 },
    { s: '左の表を見て。<b>同じロールの住人を並べると、シナジーが付く</b>。オジモンユナイトは2人で急所が出やすくなり、4人、6人でもっと強くなる。同じ住人を2体並べても1人分だよ。', at: () => TUT.el('#traits .tr.on'), pos: [240, 60] },
    { s: '左下は道具。<b>クワを子猿の上まで運んで、続けてエナジードリンクも同じ住人へ</b>。素材が2つそろうと、完成品に変わる。', at: () => TUT.el('#items .it'), pos: [500, 130], can: { equip: 1 }, ok: () => G.me.units.some(u => u.items.some(i => i.length > 1)) },
    { s: '「千本クワ」ができた。道具は1人3つまで。付けたあとでも、「くぎ抜き」を使えば外せる。<br>さて、盤面に出せる人数はレベルと同じ。<b>「経験値を買う」を押して</b>、3人出せるようにしよう。', at: () => TUT.el('#bXp'), pos: [240, 400], can: { xp: 1 }, ok: () => G.me.lv > 2 },
    { s: '<b>じゃけんねを買って、後ろの2列のどこかへ</b>。札の左下が青い「後衛」は、遠くから攻撃する。前衛の後ろに置いて守ろう。', at: () => TUT.has('jakenne') ? TUT.rows(2, 3) : TUT.card('jakenne'), pos: [500, 90], can: { buy: ['jakenne'] }, ok: () => TUT.has('jakenne', u => u.r > 1) },
    { s: '準備ができた。<b>「戦闘開始」を押して</b>。', at: () => TUT.el('#bGo'), pos: [560, 130], can: { go: 1 }, ok: () => phase === 'fight' },
    { s: 'あとは見守るだけ。青いゲージがたまると、スキルを使う。右下の表では、誰がどれだけ活躍したか見られる。', at: () => TUT.el('#meter'), pos: [236, 60], w: 210, can: { go: 1 }, ok: () => G.story.n > 0 && phase !== 'fight' },
    { s: '勝った! ときどき、こうして贈り物を選べる。<b>好きなものを1つ選んで</b>。この試合のあいだ、ずっと効く。', pos: [500, 60], over: 1, can: { pick: 1 }, ok: () => !G.me.offer },
    { s: '戦うたびにコインが入る。<b>10コイン残すごとに、次の収入が1増える</b>(利子)。全部使うか、ためるかが悩みどころ。いらない住人は、下の札のところまで運ぶと売れる。', at: () => TUT.el('.purse'), pos: [860, 460] },
    { s: 'ほしい住人がいないときは、<b>「品ぞろえ更新」を押して</b>。いつもは2コイン、今回は無料だ。', at: () => TUT.el('#bRoll'), pos: [240, 440], can: { roll: 1 }, on: () => { G.me.free = 1; }, ok: () => TUT.rolled },
    { s: '戦う前に、相手の並びも見られる。<b>右の一覧で「ナスとカラス」を押して</b>。', at: () => TUT.el('.pl[data-p="2"]'), pos: [500, 130], can: {}, on: () => { sel = hover = null; info(null); }, ok: () => !!see },
    { s: '上のカラスは、遠くから攻撃してくる。相手に合わせて並べ替えるのがコツ。ここからは自由だ。買い足しても、そのままでもいい。<b>一覧の「あなた」を押すと自分の畑に戻る</b>。準備ができたら「戦闘開始」。', at: () => see ? TUT.el('.pl[data-p="0"]') : TUT.el('#bGo'), pos: [236, 60], w: 210, free: 1, ok: () => phase === 'fight' },
    { s: '最後の練習だ。がんばれ、畑当番。', pos: [236, 60], w: 210, free: 1, ok: () => false },
  ],
  start() { M = null; this.i = 0; this.rolled = false; G = new Tutorial(); modal(); plan(); },
  get now() { return G && G.story && G.story.tut ? this.steps[this.i] : null; },
  allow(t, a) { // 今やることと違う操作は止めて、詰まないようにする
    const n = this.now; if (!n || n.free || t === 'place') return true; const c = n.can && n.can[t]; if (!c) return this.no();
    if (t === 'buy' && !c.includes(G.me.shop[a.i])) return this.no();
    if (t === 'equip' && G.me.units.some(u => u.items.length) && !G.me.units.find(u => u.uid === a.uid)?.items.length) return this.no('さっきと同じ住人に付けよう'); return true;
  },
  no(s = '光っているところを試そう') { SND.no(); banner('今はこっち', s, '', 900); return false; },
  el(s) { const e = $(s); if (!e) return null; const r = e.getBoundingClientRect(), o = $('#stage').getBoundingClientRect(); return [(r.left - o.left) / S, (r.top - o.top) / S, r.width / S, r.height / S]; },
  card(id) { const k = G.me.shop.indexOf(id); return k < 0 ? null : this.el(`.card[data-c="${k}"]`); },
  rows(a, b) { const y0 = cell(0, a + 4)[1] - 34, y1 = cell(0, b + 4)[1] + 30; return [BX - 48, y0, HX * 6.5 + 96, y1 - y0]; },
  tick() { // 画面を描き直すたびに呼ばれる
    const el = $('#tut'); let n = this.now; if (!n || phase === 'end') { el.hidden = true; return; }
    while (n.ok && n.ok()) { this.i++; n = this.now; n.on && n.on(); SND.put(); if (n.on) return draw(); }
    const r = n.at && n.at(), html = `${r ? `<div class="ring" style="left:${r[0] - 6}px;top:${r[1] - 6}px;width:${r[2] + 12}px;height:${r[3] + 12}px"></div>` : ''}<div class="say" style="left:${n.pos[0]}px;top:${n.pos[1]}px;width:${n.w || 440}px"><p>${n.s}</p><div><small>${this.i + 1} / ${this.steps.length}</small><button data-tut="quit">やめる</button>${n.ok ? '' : '<button class="go" data-tut="next">次へ</button>'}</div></div>`;
    el.className = n.over ? 'over' : ''; el.hidden = false; if (this.html !== html) { this.html = html; el.innerHTML = html; }
  },
  end() {
    const win = G.win; phase = 'end'; win ? SND.up() : SND.lose(); store.set('nasu-tut', 1); store.set('nasu-seen', 1); draw();
    modal(`<div class="box"><h1>${win ? '練習終了' : '練習はここまで'}</h1><p>${win ? 'これで畑当番の仕事はひととおり。' : '負けても大丈夫。本番では、並べ方を変えて挑み直せる。'}迷ったら、右上の「遊び方」と「住人図鑑」でいつでも確かめられる。</p><div class="row"><button class="big" data-do="story">ストーリーへ</button>${store.get(SAVE) ? '' : '<button class="big sub" data-do="new">8人対戦をはじめる</button>'}<button class="big sub" data-do="${win ? 'title' : 'tut'}">${win ? 'タイトルへ' : 'もう一度練習'}</button></div></div>`);
  },
  ask() { modal(`<div class="box"><h2>はじめてですか?</h2><p>5分ほどの練習で、住人の並べ方と道具の使い方を試せます。</p><div class="row"><button class="big" data-do="tut">チュートリアル</button><button class="big sub" data-do="close">このまま始める</button><button class="big sub" data-do="help">遊び方を読む</button></div></div>`); },
};
$('#tut').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tut === 'next') { TUT.i++; const n = TUT.now; n.on && n.on(); SND.put(); draw(); } else $('#bQuit').click(); };
