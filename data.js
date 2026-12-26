'use strict';
// キャラ・ロール(シナジー)・道具・オーグメントの定義。性格とロールは本人たちの話とサーバーのロールがもと。性能はこのゲームだけの創作
// v はスターごとの値 [★1, ★2, ★3]。S(…)で説明文に埋め込む
const ARCH = { // 体力, 攻撃, 攻撃速度, 防御, 射程
  tank: [650, 45, .6, 40, 1], brute: [670, 57, .78, 34, 1], shot: [460, 48, .75, 18, 4], mage: [460, 34, .7, 18, 4], help: [500, 36, .7, 22, 3],
};
const COST_HP = [0, 1, 1.12, 1.28, 1.5, 1.8], COST_AD = [0, 1, 1.08, 1.18, 1.32, 1.5];
const U = (id, name, cost, arch, traits, mana, ab, v, desc, flavor, cast) => ({ id, name, cost, arch, traits, mana, ab, v, desc, flavor, cast });
const UNITS = [
  U('kozaru', '子猿', 1, 'brute', ['oji', 'uma'], [20, 70], 'バナナの皮', [210, 315, 490], '目の前の敵に{v}の物理ダメージを与え、すべらせて1秒気絶させる。', 'さるにきの別の姿。騒ぎ方だけは、もう一人前。',
    (b, u, t, v) => { b.dmg(u, t, v * u.adr, 'p', 1); b.stun(t, 1); b.fx('hit', t); }),
  U('tsunamayo', 'TKG', 1, 'tank', ['oji', 'kazuya'], [30, 80], '不幸体質', [290, 400, 600], '周囲1マスの敵の狙いを自分に向け、4秒間、{v}のシールドを張る。', '騒いだのは先輩たちなのに、なぜか寮を出ることになった。',
    (b, u, t, v) => { b.near(u, 1, 1 - u.team).forEach(e => e.tgt = u); b.shield(u, v * u.ap, 4); b.fx('guard', u); }),
  U('jakenne', 'じゃけんね', 1, 'shot', ['yaju', 'uma'], [0, 70], 'じゃんけんポン', [125, 190, 300], 'グー:{v}の魔法ダメージと1.5秒気絶。チョキ:2倍のダメージ。パー:2倍のシールド。何が出るかは運。', '三すくみを両手で表現している。足りない1つは心の中。',
    (b, u, t, v) => { const k = b.r() * 3 | 0; b.say(u, ['グー!', 'チョキ!', 'パー!'][k]); if (k === 2) return b.shield(u, v * 2 * u.ap, 4); b.dmg(u, t, v * (k + 1) * u.ap, 'm', 1); if (!k) b.stun(t, 1.5); b.fx('hit', t); }),
  U('rokupc', 'ろくよんご', 1, 'mage', ['yaju', 'shocho', 'yama'], [0, 60], '強制終了', [170, 255, 400], '羽を飛ばして対象に{v}の魔法ダメージを与え、1.2秒フリーズさせる。', '歴代所長の一人で、中本野菜抜きの注文主。目を覚ますのに6分かかるが、起きれば頼れる。',
    (b, u, t, v) => b.shot(u, t, 'feather', () => { b.dmg(u, t, v * u.ap, 'm', 1); b.stun(t, 1.2); })),
  U('saboten', 'オジテン', 1, 'tank', ['shadow', 'ika', 'ryunen'], [30, 80], 'つぶれるまで飲む', [255, 375, 630], '体力を{v}回復し、1.5秒寝る。寝ているあいだは、受けるダメージが60%減る。', '酒は好きだが弱い。毎年つぶれて、みんなで運ぶ。大きいので人手がいる。',
    (b, u, t, v) => { b.say(u, 'もう一杯…'); b.heal(u, v * u.ap); b.buff(u, 'dr', .6, 2); b.stun(u, 1.5); b.fx('heal', u); }),
  U('unago', 'カジリガメ', 1, 'tank', ['toran', 'oji'], [30, 80], 'トウモロコシ収穫', [170, 255, 400], '対象にかじりついて{v}の魔法ダメージを与え、その分だけ体力を回復する。', '遠い国の畑で、トウモロコシを育てるのが好き。',
    (b, u, t, v) => { b.heal(u, b.dmg(u, t, v * u.ap, 'm', 1) + 60 * u.star); b.fx('hit', t); }),
  U('kagirepu', 'ゆーりんちー', 1, 'help', ['yaju', 'shadow'], [20, 70], '安全運転', [170, 250, 390], '傷ついた味方2体を車に乗せ、4秒間、{v}のシールドを張る。', 'だらしない先生の別の姿。先輩を乗せて、今日も安全運転。',
    (b, u, t, v) => b.hurt(u, 2).forEach(a => { b.shield(a, v * u.ap, 4); b.fx('guard', a); })),

  U('nakamoto', '中本野菜抜き', 2, 'mage', ['yaju', 'shocho'], [20, 70], '辛味噌スープ', [160, 240, 380], '対象と隣の敵に{v}の魔法ダメージを与え、5秒間やけどさせる。', '「何もないですよ・・・?」と聞き返された、世界で一番寂しいラーメン。',
    (b, u, t, v) => b.shot(u, t, 'soup', () => { b.near(t, 1, 1 - u.team).forEach(e => { b.dmg(u, e, v * u.ap, 'm', 1); b.burn(u, e, 5); }); b.fx('boom', t, 1, '#ff7a2f'); })),
  U('baachau', 'ばあちゃう', 2, 'brute', ['oji', 'shadow'], [20, 70], 'おすそわけ', [170, 260, 420], '傷ついた味方2体を{v}回復する。', 'さるにきの別の姿。後輩への面倒見のよさが、おかわりの形で出ている。',
    (b, u, t, v) => b.hurt(u, 2).forEach(a => { b.heal(a, v * u.ap, u); b.fx('heal', a); })),
  U('urupc', 'uru-PC', 2, 'shot', ['momo', 'chain'], [0, 60], 'オーバークロック', [70, 90, 130], '4秒間、攻撃速度が{v}%上がる。', 'Ururunの別の姿。背中のPCのほうが本体という説がある。',
    (b, u, t, v) => { b.buff(u, 'as', v / 100 * u.ap, 4); b.fx('guard', u, 0, '#56f0d0'); }),
  U('pakaan', 'ぱかあん', 2, 'mage', ['kyojin', 'train'], [10, 70], 'まるかじり', [200, 300, 470], '対象に{v}の魔法ダメージを与え、その分だけ体力を回復する。', 'いこあんの別の姿。殻から首を出すと、話が長くなる。',
    (b, u, t, v) => b.shot(u, t, 'orb', () => { b.heal(u, b.dmg(u, t, v * u.ap, 'm', 1) + 60 * u.star); b.fx('hit', t); })),
  U('amaryllis', 'ぴじゅう先輩', 2, 'mage', ['momo', 'hunter'], [10, 70], '便乗', [260, 390, 610], 'いちばん活躍している味方の獲物に乗っかり、{v}の魔法ダメージ。隣の敵にも半分。', '研究と便乗が好き。ポケモンのサークルにいるが、ポケモンはしない。',
    (b, u, t, v) => { const a = b.allies(u).filter(a => a !== u).sort((x, y) => y.dmgOut - x.dmgOut)[0], e = a && a.tgt && a.tgt.hp > 0 && a.tgt.team !== u.team ? a.tgt : t; b.shot(u, e, 'orb', () => { b.near(e, 1, e.team).forEach(q => b.dmg(u, q, v * u.ap * (q === e ? 1 : .5), 'm', 1)); b.fx('petal', e, 1, '#f2505c'); }); }),
  U('jun3', 'jun3', 2, 'shot', ['hunter', 'train'], [0, 60], '三点バースト', [125, 188, 295], '対象に{v}の物理ダメージを3発。最後の1発は0.8秒気絶させる。', '花火師の弟。FPSとAIが好き。なぜか、よその畑から通ってくる。',
    (b, u, t, v) => { for (let i = 0; i < 3; i++) b.later(i * .14, () => { if (u.hp <= 0) return; const e = t.hp > 0 ? t : b.nearest(u, 1)[0]; e && b.shot(u, e, 'dot', () => { b.dmg(u, e, v * u.adr, 'p', 1); i === 2 && b.stun(e, .8); }); }); }),

  U('sutomo', '#すとも', 3, 'mage', ['ika', 'oji'], [10, 70], '新作リリース', [210, 315, 520], 'できたてのゲームを投げ、直線上のすべての敵に{v}の魔法ダメージと0.8秒の気絶を与える。', '天才ゲームクリエイター。ごちそうは、ゆでただけのパスタ1kg。',
    (b, u, t, v) => { b.line(u, t).forEach(e => { b.dmg(u, e, v * u.ap, 'm', 1); b.stun(e, .8); }); b.fx('beam', u, 0, '#ffd23a', t); }),
  U('ikoan', 'いこあん', 3, 'mage', ['kyojin', 'shadow', 'ryunen'], [0, 70], '1.5倍速トーク', [62, 93, 150], '早口で8連射。1発ごとに{v}の魔法ダメージ。対象が倒れると次の敵へ続ける。', '好きな話題になると、息継ぎの場所がわからない。',
    (b, u, t, v) => { for (let i = 0; i < 8; i++) b.later(i * .1, () => { if (u.hp <= 0) return; const e = t.hp > 0 ? t : b.nearest(u, 1)[0]; e && b.shot(u, e, 'text', () => b.dmg(u, e, v * u.ap, 'm', 1)); }); }),
  U('tamori', 'タモリくらぶ', 3, 'brute', ['toran', 'kazuya', 'kyojin'], [20, 80], 'コントローラー投げ', [330, 495, 800], '対象に{v}の物理ダメージ。隣の敵にも半分。倒すとマナを40取り戻す。', 'ふだんは心が広い。運負けしたときだけ別。',
    (b, u, t, v) => b.shot(u, t, 'pad', () => { b.near(t, 1, t.team).forEach(e => b.dmg(u, e, v * u.adr * (e === t ? 1 : .5), 'p', 1)); if (t.hp <= 0) u.mana += 40; b.fx('boom', t, 1, '#e8e8f0'); })),
  U('darashinai', 'だらしない先生', 3, 'help', ['yaju', 'ika', 'yama'], [30, 80], '今日は自習', [30, 45, 80], '味方全員の攻撃速度を4秒間{v}%上げ、マナを10配る。', 'よく車を出してくれる、しっかり者の後輩。だらしないのは名前だけ。',
    (b, u, t, v) => b.allies(u).forEach(a => { b.buff(a, 'as', v / 100 * u.ap, 4); a !== u && (a.mana += 10); b.fx('heal', a, 0, '#ffe08a'); })),
  U('akujiking', '料理するアクジキング', 3, 'tank', ['shocho', 'kyojin'], [40, 100], '本日のおすすめ', [50, 75, 130], '5秒間、周囲2マスの敵に毎秒{v}の魔法ダメージを与え、毎秒体力の5%を回復する。', 'まじめそうに見える。見えるだけ。推しはもちろんアクジキング。',
    (b, u, t, v) => { for (let i = 0; i < 5; i++) b.later(i, () => { if (u.hp <= 0) return; b.near(u, 2, 1 - u.team).forEach(e => b.dmg(u, e, v * u.ap, 'm', 1)); b.heal(u, u.max * .05 * u.ap); b.fx('petal', u, 2, '#a05fe0'); }); }),
  U('unchiking', 'うんちキング', 3, 'brute', ['toran', 'chain'], [40, 100], '王の香り', [130, 195, 320], '周囲2マスの敵を1.2秒気絶させ、{v}の魔法ダメージとやけど。敵1体につき体力を6%回復。', '畑にいちばん貢献しているのは、この王である。',
    (b, u, t, v) => { const q = b.near(u, 2, 1 - u.team); b.fx('petal', u, 2, '#b8d24a'); b.fx('boom', u, 2, '#b87a40'); q.forEach(e => { b.stun(e, 1.2); b.dmg(u, e, v * u.ap, 'm', 1); b.burn(u, e, 5); b.heal(u, u.max * .06); }); }),

  U('aripoke', 'ありぽけ', 4, 'shot', ['kyojin', 'hunter', 'shadow'], [0, 70], '鍵リプ', [130, 195, 600], '鍵アカウントから6連投し、ばらばらの敵にそれぞれ{v}の物理ダメージ。当たった敵のマナを15奪う。', 'カードの腕は世界大会級。性格のほうは、よく煮詰まっている。',
    (b, u, t, v) => { for (let i = 0; i < 6; i++) b.later(i * .12, () => { const q = b.foes(u), e = q[b.r() * q.length | 0]; e && b.shot(u, e, 'key', () => { b.dmg(u, e, v * u.adr, 'p', 1); e.mana = Math.max(0, e.mana - 15); }); }); }),
  U('madara', 'Ururun', 4, 'shot', ['momo', 'uma', 'shadow', 'yama'], [0, 80], '大連鎖', [125, 188, 560], '5〜9連鎖。1連鎖ごとに、近い敵3体の誰かに{v}の物理ダメージ。何連鎖するかは運。', '歴史とカードとパズルの話なら、いつまでも続けられる。',
    (b, u, t, v) => { const n = 5 + (b.r() * 5 | 0); b.say(u, n + '連鎖!'); for (let i = 0; i < n; i++) b.later(i * .1, () => { if (u.hp <= 0) return; const q = b.nearest(u, 3), e = q[b.r() * q.length | 0]; e && b.shot(u, e, 'orb', () => b.dmg(u, e, v * u.adr, 'p', 1)); }); }),
  U('hanabishi', '花火師', 4, 'brute', ['kyojin', 'hunter', 'yama'], [30, 100], '四尺玉', [330, 500, 1300], '大きな花火を打ち上げ、周囲2マスの敵に{v}の魔法ダメージとやけど。中心は1.5秒気絶。', '共用スペースでは、もうやらない。',
    (b, u, t, v) => { b.fx('rise', u, 0, '#ffd23b', t); const c = { x: t.x, y: t.y, c: t.c, r: t.r }; b.later(.6, () => { b.fx('firework', c, 2); b.near(c, 2, 1 - u.team).forEach(e => { b.dmg(u, e, v * u.ap, 'm', 1); b.burn(u, e, 5); }); b.stun(t, 1.5); }); }),
  U('saruniki', 'さるにき', 4, 'brute', ['oji', 'shadow', 'ryunen'], [20, 80], 'わかってるよな?', [300, 450, 1300], '運ゲー。半々で「周囲の敵に{v}の物理ダメージと1.5秒気絶」か「6秒間、攻撃速度+100%で大暴れ」。', '勝っても負けても騒ぐ。後輩の同期なら俺の後輩。',
    (b, u, t, v) => { if (b.r() < .5) { b.say(u, 'ウキャー!'); b.near(u, 1, 1 - u.team).concat(b.hexd(u, t) > 1 ? [t] : []).forEach(e => { b.dmg(u, e, v * u.adr, 'p', 1); b.stun(e, 1.5); }); b.fx('boom', u, 1, '#ff5a3a'); } else { b.say(u, 'キレた!'); b.buff(u, 'as', 1, 6); b.heal(u, v * .6); } }),
  U('tsuwa', '通話1500時間', 4, 'brute', ['train', 'kazuya'], [20, 80], 'のめり込み', [110, 160, 340], '6秒間、攻撃速度が{v}%上がり、最大体力の35%を回復する。', 'ゲームも筋トレも手を抜かない。何かにはまると、生活のほうが止まる。',
    (b, u, t, v) => { b.say(u, 'あと1戦'); b.buff(u, 'as', v / 100 * u.ap, 6); b.heal(u, u.max * .35); b.fx('guard', u, 0, '#8ea2ff'); }),

  U('aminsuke', '所長', 5, 'tank', ['shocho', 'ryunen', 'yama', 'momo'], [50, 110], '八年目の貫禄', [200, 300, 2200], '周囲2マスの敵に{v}の魔法ダメージと1.5秒の気絶。味方全員に、それぞれの最大体力の15%のシールドを4秒間張る。', 'この畑を作った人。背は低いが、筋肉と在籍年数では誰にも負けない。',
    (b, u, t, v) => { b.say(u, '八年目だ'); b.near(u, 2, 1 - u.team).forEach(e => { b.dmg(u, e, v * u.ap, 'm', 1); b.stun(e, 1.5); }); b.allies(u).forEach(a => { b.shield(a, a.max * .15 * u.ap, 4); b.fx('guard', a); }); b.fx('boom', u, 2, '#ffcf30'); }),
  U('dorapa', 'ドラパイシヘンジン', 5, 'shot', ['yaju', 'uma', 'train'], [20, 80], 'ダイホロウ', [380, 570, 3000], '直線上の敵を貫いて{v}の物理ダメージを与え、5秒間防御を半減。続けて石が対象の周囲に半分のダメージ。', '最高のコンビ。先手必勝。追い風だけは苦手。',
    (b, u, t, v) => { const L = b.line(u, t); b.fx('beam', u, 1, '#7b5cff', t); L.forEach(e => { b.buff(e, 'shred', .5, 5); b.dmg(u, e, v * u.adr, 'p', 1); }); b.later(.5, () => { b.fx('boom', t, 1, '#a09a90'); b.near(t, 1, 1 - u.team).forEach(e => b.dmg(u, e, v * .5 * u.adr, 'p', 1)); }); }),
  U('chinzaburo', 'ちんざぶろう', 5, 'brute', ['toran', 'chain', 'kazuya'], [20, 80], '鉄球フルスイング', [380, 570, 3000], '鉄球を振り回し、周囲2マスの敵に{v}の物理ダメージ。体力が15%を切った敵はそのまま退場。', '囚人番号036。ロールは自分で付けた。',
    (b, u, t, v) => { b.fx('spin', u, 2, '#c9cfe0'); b.near(u, 2, 1 - u.team).forEach(e => { b.dmg(u, e, v * u.adr, 'p', 1); if (e.hp > 0 && e.hp < e.max * .15 && !e.boss) b.dmg(u, e, 99999, 't', 1); }); }),
];
const CREEPS = { // 体力, 攻撃, 攻撃速度, 防御, 射程
  c_nasu: ['野良ナス', 260, 26, .6, 5, 1], c_karasu: ['畑荒らしのカラス', 330, 34, .8, 5, 3], c_mogura: ['現場モグラ', 850, 52, .65, 30, 1],
  c_inoshishi: ['イノシシ', 2600, 105, .7, 45, 1], c_oonasu: ['皇帝ナス', 6200, 190, .8, 60, 2],
};
const UNIT = Object.fromEntries(UNITS.map(u => [u.id, u]));
for (const [id, [name, hp, ad, as, res, range]] of Object.entries(CREEPS)) UNIT[id] = { id, name, creep: 1, cost: 1, traits: [], mana: [0, 0], raw: [hp, ad, as, res, range], boss: hp > 2000 };

// シナジー。名前はナス畑サーバーのロールから。bp は必要人数、t は段階ごとの説明
const TRAITS = {
  oji:    { name: 'オジモンユナイト', col: '#e8553a', bp: [2, 4, 6], d: '運ゲー集団。スキルも急所に当たるようになる。', t: ['急所率+20% 急所ダメージ+15%', '急所率+40% 急所ダメージ+40%', '急所率+70% 急所ダメージ+100%'] },
  train:  { name: '無限列車', col: '#5fa8ff', bp: [2, 3, 4], d: '寝ない。3秒ごとに攻撃速度が上がり続ける。', t: ['+10%ずつ', '+19%ずつ', '+30%ずつ'] },
  uma:    { name: '究極島馬', col: '#c98a4a', bp: [2, 3, 4], d: '獣の勢い。攻撃速度と移動が速くなる。', t: ['攻撃速度+22%', '+45%', '+80%'] },
  kyojin: { name: '狂人', col: '#ff4d8d', bp: [2, 4, 6], d: '攻撃力とスキル威力が上がる。体力が半分を切ると一度だけ回復。', t: ['+15% / 回復15%', '+35% / 回復30%', '+75% / 回復50%'] },
  toran:  { name: '囚人', col: '#ff9a2f', bp: [2, 3, 4], d: 'もう失うものがない。囚人は気絶せず、受けるダメージが減る。', t: ['-10%', '-20%', '-32%'] },
  momo:   { name: '桃鉄 世界レベル', col: '#ffcf30', bp: [2, 3], d: '対人戦のあと、お金が入る。勝つと+1。', t: ['1コイン', '3コイン'] },
  chain:  { name: 'チェーン付きの服', col: '#9aa6c0', bp: [2, 3], d: 'じゃらじゃらして硬い。防御と魔防が上がる。ほかの味方にも+10。', t: ['+35', '+85'] },
  kazuya: { name: 'カズヤミシマ', col: '#d8262c', bp: [2, 3, 4], d: '与えたダメージで回復し、殴るほど攻撃力が上がる(10回まで)。', t: ['吸収10% / 1回+2%', '吸収16% / 1回+4%', '吸収26% / 1回+8%'] },
  hunter: { name: '狩人', col: '#6fc25a', bp: [2, 3, 4], d: '与えるダメージが増える。3人から射程+1。', t: ['+12%', '+24%', '+45%'] },
  shadow: { name: 'シャドウバース', col: '#7b6cff', bp: [2, 4, 6], d: 'スキル威力と、その半分だけ攻撃力も上がる。ほかの味方はスキル威力が3分の1だけ上がる。', t: ['+20%', '+50%', '+110%'] },
  yaju:   { name: '野獣', col: '#b5651d', bp: [2, 4, 6], d: '敵が倒れるたびに、野獣全員が最大体力の一部を回復し、攻撃速度が上がる。', t: ['回復5% / 攻撃速度+8%', '回復9% / +18%', '回復16% / +40%'] },
  shocho: { name: '歴代所長', col: '#a266e0', bp: [2, 3, 4], d: '畑を守ってきた人たち。味方全員が3秒ごとに体力を回復する。', t: ['最大体力の3%', '5%', '8%'] },
  ryunen: { name: '留年', col: '#4fc3a1', bp: [2, 3, 4], d: 'もう一年。倒れても、一度だけ復活する。', t: ['体力25%で復活', '45%', '80%'] },
  yama:   { name: '山本大介', col: '#f0a03a', bp: [2, 3, 5], d: '誰か1人がスキルを使うと、ほかの山本大介もマナをもらう。', t: ['+8', '+14', '+26'] },
  ika:    { name: 'イカロス・ムッヒ海賊団', col: '#3fb6b0', bp: [2, 3], d: '一斉砲撃。味方全員の与えるダメージが増える。海賊団は2倍。', t: ['+6%', '+13%'] },
};

// 素材6種と完成品21種。キーは素材の頭文字2つ(BASE の順)
const BASE = {
  k: { name: 'クワ', d: '攻撃力+12%', s: { ad: .12 } }, t: { name: 'トウガラシ', d: 'スキル威力+12%', s: { ap: .12 } }, e: { name: 'エナジードリンク', d: '攻撃速度+12%', s: { as: .12 } },
  f: { name: '鍋のフタ', d: '防御・魔防+18', s: { res: 18 } }, b: { name: 'おべんとう', d: '体力+150', s: { hp: 150 } }, m: { name: '麦茶', d: '開始マナ+15', s: { mana: 15 } },
};
const MADE = {
  kk: ['親方のクワ', '攻撃力+60%', { ad: .6 }], kt: ['焼きナスソード', '攻撃力とスキル威力+22%。与えたダメージの20%を回復', { ad: .22, ap: .22, vamp: .2 }],
  ke: ['千本クワ', '攻撃力+20% 攻撃速度+20%。攻撃のたびに25の魔法ダメージを追加', { ad: .2, as: .2, onhit: 25 }], kf: ['しぶとい野良着', '攻撃力+25% 防御+25。体力が40%を切ると一度だけ大きなシールド', { ad: .25, res: 25, last: 1 }],
  kb: ['大物殺し', '攻撃力+25% 体力+150。体力の多い敵に+25%ダメージ', { ad: .25, hp: 150, giant: .25 }], km: ['ナスの槍', '攻撃力とスキル威力+20%。攻撃で得るマナ+5', { ad: .2, ap: .2, amana: 5 }],
  tt: ['激辛ずきん', 'スキル威力+80%。攻撃で得るマナ+2', { ap: .8, amana: 2 }], te: ['やみつき七味', 'スキル威力+15% 攻撃速度+15%。攻撃のたび攻撃速度+5%', { ap: .15, as: .15, ramp: .05 }],
  tf: ['ビリビリ網', 'スキル威力+25% 防御・魔防+25。傷つけた敵の守りを30%下げる', { ap: .25, res: 25, shred: .3 }], tb: ['地獄鍋', 'スキル威力+60% 体力+250。スキルがやけどを付ける', { ap: .6, hp: 250, scald: 1 }],
  tm: ['じっくりコンロ', 'スキル威力+30% 開始マナ+30。5秒ごとに威力+25%', { ap: .3, mana: 30, brew: .25 }], ee: ['徹夜ドリンク箱', '攻撃速度+55% 射程+1', { as: .55, range: 1 }],
  ef: ['電気柵', '攻撃速度+20% 防御+25。3回に1回、敵4体に45の魔法ダメージ', { as: .2, res: 25, fence: 45 }], eb: ['部活のタスキ', '攻撃速度+25% 体力+250。スキル後4秒間、攻撃速度+45%', { as: .25, hp: 250, dash: .45 }],
  em: ['キンキン麦茶', '攻撃速度+20% 必要マナ-20%', { as: .2, cheap: .2 }], ff: ['鉄鍋よろい', '防御・魔防+70。殴られると40の魔法ダメージを返す', { res: 70, thorn: 40 }],
  fb: ['不沈の釜', '体力+350 防御・魔防+30。受けるダメージ-10%', { hp: 350, res: 30, dr: .1 }], fm: ['おばあちゃんの魔法瓶', '防御・魔防+25。開始時、自分と隣の味方に250のシールド', { res: 25, mana: 15, ward: 250 }],
  bb: ['メガ盛り弁当', '体力+900', { hp: 900 }], bm: ['回復茶漬け', '体力+300 開始マナ+15。2秒ごとに体力を4%回復', { hp: 300, mana: 15, regen: .04 }], mm: ['無限麦茶', '開始マナ+30。スキル後、マナを25取り戻す', { mana: 30, refund: 25 }],
};
const ORDER = 'ktefbm';
const combine = (a, b) => ORDER.indexOf(a) <= ORDER.indexOf(b) ? a + b : b + a;
const USE = { x: { name: 'くぎ抜き', d: 'キャラに使うと、付けている道具を全部外して手元に戻す。1回使うとなくなる。', s: {} } }; // 使い切りの道具
const itemInfo = i => USE[i] || (i.length === 1 ? BASE[i] : { name: MADE[i][0], d: MADE[i][1], s: MADE[i][2] });

// じゅけテールナーがくれるオーグメント。tier: 1=いつでも 2=中盤以降
const AUGS = [
  { id: 'gold', name: '落とし物の財布', d: '今すぐ12コインもらう。', f: p => p.gold += 12 },
  { id: 'xp', name: '夜通し勉強会', d: '今すぐ経験値を12もらう。', f: (p, G) => G.addXp(p, 12) },
  { id: 'hp', name: '大盛り無料', d: '味方全員の体力+180。' },
  { id: 'as', name: '朝活', d: '味方全員の攻撃速度+15%。' },
  { id: 'pow', name: '気合い入れ', d: '味方全員の攻撃力とスキル威力+15%。' },
  { id: 'res', name: '重ね着', d: '味方全員の防御・魔防+22。' },
  { id: 'roll', name: '常連割引', d: '毎ラウンド、リロールが1回無料。' },
  { id: 'bank', name: '貯金箱', d: '利子の上限が5から8になる。' },
  { id: 'tools', name: '物置の片づけ', d: '素材を3つもらう。', f: (p, G) => { for (let i = 0; i < 3; i++) p.items.push(G.randBase()); } },
  { id: 'made', name: '職人の一品', d: '完成品の道具を1つもらう。', f: (p, G) => p.items.push(combine(G.randBase(), G.randBase())) },
  { id: 'vamp', name: 'スープ完飲', d: '味方全員、与えたダメージの12%を回復。' },
  { id: 'heal', name: '湯治', d: '自分の体力が15回復する。', f: p => p.hp = Math.min(100, p.hp + 15) },
  { id: 'team', name: 'もう一人呼ぶ', d: '出せる人数が1人増える。', tier: 2 },
  { id: 'star4', name: '大物ゲスト', d: '4コストのキャラを2体もらう。', tier: 2, f: (p, G) => { G.giveRandom(p, 4); G.giveRandom(p, 4); } },
];

const ODDS = [0, [100, 0, 0, 0, 0], [100, 0, 0, 0, 0], [75, 25, 0, 0, 0], [55, 30, 15, 0, 0], [45, 33, 20, 2, 0], [30, 40, 25, 5, 0], [19, 30, 40, 10, 1], [17, 24, 32, 24, 3], [15, 18, 25, 30, 12]];
const POOL = [0, 26, 22, 18, 11, 9];
const XPREQ = [0, 2, 2, 6, 10, 20, 36, 54, 76, 0]; // XPREQ[lv] で次のレベルへ
// おすすめ道具。同じ編成どうしで道具だけ変えて戦わせ、勝ちやすかったもの(2026-12-26 測定。強さを変えたら測り直す)
const REC = {
  role: { tank: 'ff fb tb kf tf', brute: 'kf ff fb bm ef', shot: 'ee ke eb te ef', mage: 'te ee eb ef mm', help: 'mm tm tt ee km' },
  unit: { kozaru: 'ff kf bb', tsunamayo: 'ff kf fb', jakenne: 'te ef ee', rokupc: 'mm ee eb', saboten: 'ff bb kf', unago: 'ff kf bb', kagirepu: 'ee tt tm', nakamoto: 'ee ke tt', baachau: 'ff kf fb', urupc: 'ef ke ee', pakaan: 'te eb ef', amaryllis: 'te ef tb', jun3: 'ee eb km', sutomo: 'te ee tt', ikoan: 'ee te eb', tamori: 'kf fb eb', darashinai: 'mm tt ee', akujiking: 'tb ff tm', unchiking: 'bm kf ff', aripoke: 'ee mm km', madara: 'ee kk kf', hanabishi: 'kf bm ff', saruniki: 'ff kf ef', tsuwa: 'ff kf tf', aminsuke: 'tt tb em', dorapa: 'kk ee km', chinzaburo: 'kf ff kt' },
};
if (typeof module !== 'undefined') module.exports = { ARCH, COST_HP, COST_AD, UNITS, UNIT, TRAITS, BASE, MADE, USE, ORDER, combine, itemInfo, AUGS, ODDS, POOL, XPREQ, CREEPS, REC };
