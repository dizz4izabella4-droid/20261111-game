/* ベルトスクロールで足す技（トス・全方位技・武器・敵の技）。形は格闘の技データと同じ（DESIGN 3-1）
   st＝発生−1、act＝持続、total＝全体、hits[].reach（m）か box（体格比 [x0,x1,y0,y1]）
   ベルト用の欄：allLanes（全ラインに当たる）、laneKnock（隣のラインへ飛ばす）、toss、blow（吹き飛ばしの速さ）、
   prop（壊せる物への威力）、swing（'vert' 縦／'horz' 横）・arc（左右の振り幅・度）は案2用で今は空 */
window.BELT = window.BELT || {};
BELT.makeMoves = function (C) {
  const G = C.NORMALS.G;
  const H = (o) => Object.assign({ h: 'mid', hs: 18, bs: 12, push: .2, swing: null, arc: null }, o);
  const M = (name, pose, st, act, rec, hit, o) => { const d = Object.assign({ name, pose, total: st + act + rec, hits: [H(Object.assign({ st, act }, hit))] }, o || {}); if (!d.hits.length) d.anim = { st, act }; return d; }; // 当たりのない技（撃つ・投げる）も構えの時間は anim で持つ（格闘の姿勢の計算が使う）
  const lv = (d, lvl) => Object.assign(d, { lvl }); // ガトリングの段
  const o = {
    // トス：2HS（対空・浮かせ）の向き違い。浮いた敵を相方の方へ打ち上げる。↓＋必殺
    toss: Object.assign({}, G.dH, { name: 'トス', sp: true, hits: [Object.assign({}, G.dH.hits[0], { dmg: 6, launch: true, toss: true, reach: .85 })] }),
    // 必殺技（2026-12-08。通常技を P・S の2つに絞った代わりに、必殺ボタン＋方向で出す。対戦の G のソルの技をベルト向けに作り直した。数値はオリジナル）
    // ヴォルカニックヴァイパー（↓＋必殺）：出だし11F 無敵で跳び上がる対空。2段で浮かせる（G の 2HS の役目）
    sp_vv: Object.assign(M('ヴォルカニックヴァイパー', 'upper', 5, 5, 38, { box: [0, .8, .3, 1.5], dmg: 9, launch: true, hs: 30, bs: 16, push: .1, prop: 3 }, { sp: true, key: 'vv', lvl: 3, invuln: 11, hop: 4.0 }), {
      hits: [H({ st: 5, act: 5, box: [0, .8, .3, 1.5], dmg: 9, launch: true, hs: 30, bs: 16, push: .1, prop: 3 }), H({ st: 11, act: 6, box: [0, .7, .6, 1.9], dmg: 8, launch: true, hs: 30, bs: 16, push: .05, prop: 3 })] }),
    // バンディットリヴォルヴァー（前＋必殺）：踏み込んで蹴り、2発目で吹き飛ばす
    sp_rv: Object.assign(M('バンディットリヴォルヴァー', 'hkick', 9, 4, 27, { box: [.1, .85, .35, 1.1], dmg: 7, hs: 18, bs: 12, push: .05, prop: 2 }, { sp: true, key: 'rv', lvl: 3, travel: 2.0, travelEnd: 24 }), {
      hits: [H({ st: 9, act: 4, box: [.1, .85, .35, 1.1], dmg: 7, hs: 18, bs: 12, push: .05, prop: 2 }), H({ st: 19, act: 5, box: [.1, .95, .2, 1.05], dmg: 11, down: true, blow: 3.0, hs: 22, bs: 14, push: .4, prop: 3 })] }),
    // バンディットブリンガー（空中で必殺）：斜め下へ急降下して叩きつける。着地までずっと当たりが出る
    sp_bb: Object.assign(M('バンディットブリンガー', 'jkick', 5, 26, 8, { box: [.1, .95, -.55, .45], dmg: 12, down: true, blow: 1.6, hs: 24, bs: 14, push: .3, prop: 3 }, { sp: true, key: 'bb', air: true, landRec: 12 }), {}),
    // タイランレイブ（P＋S を押しながら必殺。テンション50を使う）：踏み込みながら5連続で殴り、最後に大きく吹き飛ばす。出だし無敵・長い硬直
    sp_tr: Object.assign(M('タイランレイブ', 'cross', 12, 3, 30, { box: [.1, 1.0, .3, 1.4], dmg: 4, hs: 16, bs: 12, push: .12, prop: 1 }, { sp: true, key: 'tr', lvl: 3, invuln: 8, travel: 1.3, travelEnd: 44 }), {
      hits: [0, 1, 2, 3, 4].map(k => H({ st: 12 + k * 6, act: 3, box: [.1, 1.0, .3, 1.4], dmg: 4, hs: 16, bs: 12, push: .12, prop: 1 })).concat([H({ st: 44, act: 4, box: [.1, 1.15, .2, 1.5], dmg: 11, down: true, blow: 3.6, hs: 24, bs: 16, push: .5, prop: 3 })]) }),
    // ナイトレイドヴォルテックス（S を押しながら ↓＋必殺）：前も後ろも巻き込む渦。3段で敵を引き寄せ、最後に倒す。囲まれたときの技
    sp_nrv: Object.assign(M('ナイトレイドヴォルテックス', 'burst', 10, 3, 30, { box: [-.95, .95, -.1, 1.3], dmg: 4, hs: 14, bs: 10, push: -.35, prop: 1 }, { sp: true, key: 'nrv', lvl: 3 }), {
      hits: [H({ st: 10, act: 3, box: [-.95, .95, -.1, 1.3], dmg: 4, hs: 14, bs: 10, push: -.35, prop: 1 }), H({ st: 16, act: 3, box: [-.95, .95, -.1, 1.3], dmg: 4, hs: 14, bs: 10, push: -.35, prop: 1 }), H({ st: 22, act: 4, box: [-1.0, 1.0, -.1, 1.4], dmg: 8, down: true, blow: 1.4, hs: 22, bs: 14, push: .2, prop: 2 })] }),
    // ぶっきらぼうに投げる（S を押しながら 前＋必殺）：踏み込んで掴むコマンド投げ（ガード中の敵は掴めない＝核の仕様）。当たれば大ダメージ、外すと隙だらけ。奥・手前を押していればライン飛ばし
    sp_ct: { name: 'ぶっきらぼうに投げる', key: 'ct', sp: true, pose: 'cross', total: 30, hits: [], cthrow: { name: 'ぶっきらぼうに投げる', key: 'ct', w: [7, 9], end: 26, range: 1.15, lunge: 2.0, dmg: 26, noTech: true, hold: [22, 38] } },
    // ファフニール（S を押しながら必殺）：遅いが長く届く突き。当たれば大きく吹き飛ばす
    sp_fa: Object.assign(M('ファフニール', 'cross', 20, 4, 34, { box: [.3, 1.55, .35, 1.35], dmg: 17, down: true, blow: 3.6, hs: 26, bs: 16, push: .5, prop: 3 }, { sp: true, key: 'fa', lvl: 3 }), {}),
    // 全方位技：体力を払って周りを吹き飛ばす。全ラインに当たる
    allRange: M('全方位', 'burst', 5, 6, 24, { box: [-1.05, 1.05, -.2, 1.4], dmg: 8, launch: true, blow: 3.4, allLanes: true, hs: 30, bs: 20, prop: 2 }, { invuln: 22, allRange: true }),

    // 覚醒必殺技（テンション100で RC）：踏み込んで5連撃、最後に打ち上げて吹き飛ばす。全ラインに当たる
    over: Object.assign(M('覚醒必殺・紅蓮五連', 'cross', 6, 4, 30, { reach: 1, dmg: 6 }, { lunge: 2.2, slide: true }), { total: 64,
      hits: [6, 14, 22, 30, 40].map((st, i) => H({ st, act: 4, box: [-.2, 1.35, 0, 1.4], dmg: i < 4 ? 7 : 16, allLanes: true, crush: true, hs: i < 4 ? 12 : 30, bs: 10, push: .15, prop: 3, launch: i === 4, blow: i === 4 ? 4.6 : 0, down: i === 4 })) }),
    // デッドアングルアタック：ガードから割り込む。前の敵を吹き飛ばす
    dead: M('デッドアングルアタック', 'hkick', 6, 6, 24, { box: [-.2, 1.25, 0, 1.3], dmg: 10, blow: 3.6, down: true, crush: true, hs: 22, bs: 14, push: .8, prop: 2 }),
    // 一撃必殺の構え（当たりは sim.js の afterUpdate が直接出す）
    ik: M('一撃必殺', 'cross', 40, 4, 40, { reach: 0, dmg: 0 }, { hits: [] }),
    // 2人の合体技の構え（当たりは sim.js の teamStep が直接出す）
    team: M('合体技', 'upper', 10, 1, 34, { reach: 0, dmg: 0 }, { hits: [] }),

    // 武器：殴る（持っている間の攻撃）
    w_pipe: lv(M('鉄パイプ', 'cross', 9, 4, 16, { reach: 1.05, dmg: 11, push: .4, prop: 2 }), 3),
    w_bat: lv(M('バット', 'hkick', 11, 4, 20, { reach: 1.1, dmg: 14, blow: 3.0, down: true, prop: 3 }), 4),
    w_baton: lv(M('警棒', 'jab', 6, 3, 11, { reach: .85, dmg: 7, push: .2, prop: 1 }), 2),
    w_chair: lv(M('椅子', 'upper', 12, 5, 20, { reach: 1.0, dmg: 13, launch: true, prop: 3 }), 4),
    w_pan: lv(M('フライパン', 'cross', 8, 4, 15, { reach: .9, dmg: 10, push: .35, prop: 2 }), 3),
    w_mop: lv(M('モップ', 'sweep', 10, 6, 18, { reach: 1.3, dmg: 8, h: 'low', down: true, prop: 1 }), 3),
    w_shard: lv(M('ガラス片', 'jab', 5, 3, 10, { reach: .8, dmg: 15, push: .2, prop: 1 }), 2),
    w_sign: lv(M('看板', 'hkick', 14, 7, 24, { box: [-.1, 1.5, 0, 1.2], dmg: 12, blow: 4.2, down: true, laneKnock: 0, prop: 3 }), 5), // 大振りで横一列（そのライン）
    w_gun: M('拳銃', 'cross', 5, 1, 14, { reach: 0, dmg: 0 }, { gun: true, hits: [] }),

    w_golf: lv(M('ゴルフクラブ', 'upper', 10, 4, 18, { reach: 1.05, dmg: 11, launch: true, prop: 2 }), 3),
    w_umbrella: lv(M('傘', 'jab', 5, 4, 10, { reach: 1.15, dmg: 6, push: .25, prop: 1 }), 2),
    w_chain: lv(M('鎖', 'hkick', 11, 6, 18, { reach: 1.5, dmg: 10, push: .5, prop: 2 }), 3),
    w_wrench: lv(M('レンチ', 'cross', 8, 4, 15, { reach: .95, dmg: 12, push: .3, prop: 2 }), 3), // ステージ3（廃工場）

    // でかい物：攻撃を続けて ぶん回し → 振り戻し（隣のラインへ飛ばす）→ 叩きつけ（衝撃が全ラインに走る）。必殺で大回転
    h_swing: lv(M('ぶん回し', 'hkick', 13, 7, 22, { box: [-.3, 1.25, 0, 1.3], crush: true, dmg: 14, blow: 3.4, down: true, hs: 24, bs: 16, push: .7, prop: 4 }, { lunge: .4 }), 5),
    h_back: lv(M('振り戻し', 'hkick', 11, 6, 22, { box: [-.3, 1.25, 0, 1.3], crush: true, dmg: 12, launch: true, laneKnock: 1, hs: 22, bs: 16, push: .5, prop: 4 }), 5),
    h_slam: Object.assign(lv(M('叩きつけ', 'upper', 17, 5, 28, { box: [-.2, 1.15, -.1, 1.1], crush: true, dmg: 18, launch: true, hs: 28, bs: 18, prop: 6 }), 5),
      { hits: [H({ st: 17, act: 5, box: [-.2, 1.15, -.1, 1.1], crush: true, dmg: 18, launch: true, hs: 28, bs: 18, prop: 6 }), H({ st: 19, act: 5, box: [-.6, 1.9, -.1, .35], crush: true, dmg: 8, down: true, allLanes: true, hs: 16, bs: 12, prop: 3 })] }),
    h_spin: Object.assign(M('大回転', 'burst', 8, 5, 22, { box: [-1.05, 1.05, 0, 1.3], dmg: 7 }, { lunge: .9, slide: true }), { total: 58,
      hits: [8, 16, 24, 32].map((st, i) => H({ st, act: 5, box: [-1.05, 1.05, 0, 1.3], crush: true, dmg: i < 3 ? 7 : 12, allLanes: true, hs: i < 3 ? 10 : 26, bs: 10, push: .3, prop: 3, launch: i === 1, blow: i === 3 ? 4.4 : 0, down: i === 3 })) }),

    // 投げる（↓＋攻撃、または投げる物を持って攻撃）
    t_throw: M('投げる', 'cross', 7, 1, 14, { reach: 0, dmg: 0 }, { throwItem: true, hits: [] }),

    // 敵の技（小技）：たまに混ぜるパンチの連携（出る割合は enemies.js の smallRate）
    e_jab: Object.assign({}, G.P, { name: 'パンチ', hits: [Object.assign({}, G.P.hits[0], { dmg: 4 })] }),
    e_hook: Object.assign({}, G.S, { name: 'フック', hits: [Object.assign({}, G.S.hits[0], { dmg: 7 })] }),
    // 敵の技（主力）：大振り。長く振りかぶってから1発。振りかぶりの間に殴れば止められる
    // windup＝振りかぶりの姿勢、strike＝振り抜きの姿勢（BELT.POSES。見た目だけで、当たりは reach で決まる）
    e_swing: M('大振りフック', 'cross', 30, 4, 30, { reach: .85, dmg: 11, hs: 24, bs: 16, push: .6 }, { windup: 'hook', lunge: .5 }),
    e_heavy: M('力持ちの叩きつけ', 'cross', 38, 5, 34, { reach: 1.0, dmg: 15, hs: 20, bs: 14, push: .4, blow: 2.6, down: true }, { windup: 'over', strike: 'smash', lunge: .3 }),
    // 掴み：両手を広げて構える。当たり判定はなく、st のフレームで目の前の相手をつかむ（sim.js grabStep）
    e_grab: M('掴み', 'cross', 18, 4, 34, { reach: 0, dmg: 0 }, { hits: [], grab: true, windup: 'reach', strike: 'hold' }),
    e_stab: M('ナイフ突き', 'jab', 14, 3, 22, { reach: .8, dmg: 9, push: .3, hs: 20, bs: 12 }, { windup: 'hook', lunge: 1.4 }),
    e_charge: M('突進', 'cross', 20, 10, 30, { reach: .85, dmg: 12, blow: 3.2, down: true, prop: 3, hs: 22, bs: 14 }, { windup: 'reach', lunge: 4.2, slide: true }),
    e_bottle: M('ビンを投げる', 'cross', 13, 1, 22, { reach: 0, dmg: 0 }, { hits: [], proj: { at: 13, item: 'bottle' } }),
    // ステージ3の敵：溶接工のバーナー（短い間隔で3回あぶる）／とび職の足払い（下段。低い当たりなので跳べばよける）
    e_torch: Object.assign(M('溶接バーナー', 'jab', 18, 4, 30, { reach: 1.15, dmg: 4 }, { windup: 'reach', lunge: .5 }), { total: 60,
      hits: [18, 25, 32].map(st => H({ st, act: 4, reach: 1.15, dmg: 4, push: .1, hs: 14, bs: 10 })) }),
    // ステージ2・3の敵：盾持ちのシールドバッシュ（押し出す）／爆弾魔の爆弾（投げる。着地か当たると爆発）
    e_bash: M('シールドバッシュ', 'cross', 20, 4, 28, { reach: 1.0, dmg: 8, push: .8, hs: 20, bs: 14 }, { windup: 'reach', lunge: .5 }),
    e_bomb: M('爆弾を投げる', 'cross', 13, 1, 22, { reach: 0, dmg: 0 }, { hits: [], proj: { at: 13, item: 'bomb' } }),
    e_sweep: M('足払い', 'sweep', 26, 5, 30, { box: [-.1, 1.05, 0, .3], dmg: 9, h: 'low', down: true, hs: 22, bs: 14, push: .4 }, { windup: 'hook', lunge: .3 }),
    b_rush: M('ボスの突進', 'cross', 16, 10, 26, { reach: .9, dmg: 16, blow: 3.8, down: true, allLanes: true, prop: 4 }, { lunge: 5.2, slide: true }),
    b_slam: M('ボスの叩きつけ', 'upper', 36, 5, 34, { reach: 1.1, dmg: 18, launch: true, allLanes: true, prop: 4 }, { windup: 'over', strike: 'smash' }),
    // 怒ったボスの地ならし：長く振りかぶって、周りの床を全ライン叩く。当たりは低いので跳べばよける
    b_quake: M('ボスの地ならし', 'upper', 46, 6, 42, { box: [-2.2, 2.2, 0, .3], dmg: 16, blow: 2.4, down: true, h: 'mid', allLanes: true, prop: 2 }, { windup: 'over', strike: 'smash' }),
    // 工場長の蒸気噴射：長く構えてから、前の全ラインを横になぎ払う（持続が長い）
    b_steam: M('ボスの蒸気噴射', 'cross', 32, 14, 32, { box: [-.1, 2.0, 0, 1.3], dmg: 11, blow: 3.0, down: true, allLanes: true, hs: 22, bs: 14, push: .6, prop: 3 }, { windup: 'reach', strike: 'smash' }),
    b_hurl: M('ボスが物を投げる', 'upper', 20, 1, 26, { reach: 0, dmg: 0 }, { hits: [], proj: { at: 20, item: 'drum' } }),
  };
  // 剣を持っているときの S・HS（しゃがみ・空中も）：対戦の G と同じ考え方で、判定が体から離れて長く届く（体格比の箱 [前の端, 先の端, 下, 上]）
  // 名前・段（lvl）・ジャンプキャンセルは元の技のまま（ガトリングとコンボの手伝いがそのまま効く）。sim.js が技の出だしで差し替える
  const SWB = { S: [[.10, .95, .40, 1.35], 'cross'], dS: [[.25, 1.05, .05, .40], 'cpunch'], H: [[.25, 1.20, .35, 1.25], 'cross'], dH: [[.00, .80, .55, 1.80], 'upper'], jS: [[.05, .95, -.20, .55], 'jpunch'], jH: [[.00, 1.00, -.45, .50], 'jpunch'] };
  o.swordMap = new Map();
  for (const k in SWB) { const d0 = G[k]; if (!d0) continue; const [b, pose] = SWB[k];
    const d = Object.assign({}, d0, { pose, wpn: true, swordOf: d0, hits: d0.hits.map((h, i) => i ? Object.assign({}, h) : Object.assign({}, h, { box: b, reach: b[1] * C.BODY + .06, dmg: Math.round(h.dmg * 1.15) + 1, prop: Math.max(2, h.prop || 0) })) });
    o.swordMap.set(d0, d); }
  // 武器の2段目：当たったあと、もう一度攻撃で振り上げ（浮く）。sim.js の playerStep がつなぐ
  for (const k of Object.keys(o)) if (/^w_/.test(k) && k !== 'w_gun' && !/_2$/.test(k)) {
    const d = o[k], h = d.hits[0]; o[k + '_2'] = Object.assign({}, d, { name: d.name + '・振り上げ', pose: 'upper', hits: [Object.assign({}, h, { st: Math.max(4, h.st - 2), dmg: Math.round(h.dmg * 1.1), launch: true, blow: 0, down: false, push: .2 })] });
  }
  // 敵が武器を使うとき：同じ技を長く振りかぶってから（見てよけられるように）。名前は 〇〇_e
  for (const k of Object.keys(o)) if (/^[wh]_/.test(k) && k !== 'w_gun' && !/_(2|e)$/.test(k)) {
    const d = o[k], add = /^h_/.test(k) ? 16 : 12; o[k + '_e'] = Object.assign({}, d, { total: d.total + add, windup: /^h_/.test(k) ? 'over' : 'hook', strike: /^h_/.test(k) ? 'smash' : null, hits: d.hits.map(h => Object.assign({}, h, { st: h.st + add, crush: false })) });
  }
  return o;
};
// 敵の大振りの姿勢（構え stance からの差分。欄の意味は格闘の rig.js の PK）
BELT.POSES = {
  reach: { sp: .15, lS: 1.4, lSo: .9, lE: .25, rS: 1.4, rSo: .9, rE: .25 },
  hold: { sp: -.12, lS: 1.7, lSo: .1, lE: .7, rS: 1.7, rSo: .1, rE: .7 },
  hook: { sp: -.2, tw: -1.25, rS: -.9, rSo: 1.0, rE: .5, lS: 1.5, lE: 1.2 },
  over: { sp: -.45, tw: 0, hd: -.2, lS: 2.9, lSo: .3, lE: .7, rS: 2.9, rSo: .3, rE: .7 },
  smash: { sp: .7, tw: .1, hd: -.3, lS: 1.0, lSo: .1, lE: .15, rS: 1.0, rSo: .1, rE: .15, lK: .8, rK: .7 },
};
// 投げた物・弾・飛んできた敵の当たり（技データの形）
BELT.PROJ_HITS = {
  bottle: { name: 'ビン', dmg: 9, h: 'mid', hs: 20, bs: 12, push: .3 },
  brick: { name: 'レンガ', dmg: 12, h: 'mid', hs: 22, bs: 14, push: .4, down: true },
  tire: { name: 'タイヤ', dmg: 10, h: 'mid', hs: 20, bs: 12, push: .5, down: true },
  drum: { name: 'ドラム缶', dmg: 14, h: 'low', hs: 22, bs: 14, push: .5, down: true },
  lumber: { name: '角材', dmg: 12, h: 'mid', hs: 22, bs: 14, push: .5, down: true },
  box: { name: '証拠品の箱', dmg: 9, h: 'mid', hs: 20, bs: 12, push: .35 },
  ext: { name: '消火器', dmg: 8, h: 'mid', hs: 20, bs: 12, push: .3 },
  bullet: { name: '弾', dmg: 14, h: 'mid', hs: 22, bs: 12, push: .3, down: true },
  pipe: { name: '鉄パイプ', dmg: 11, h: 'mid', hs: 20, bs: 12, push: .4 },
  bat: { name: 'バット', dmg: 12, h: 'mid', hs: 20, bs: 12, push: .4 },
  baton: { name: '警棒', dmg: 8, h: 'mid', hs: 18, bs: 10, push: .3 },
  chair: { name: '椅子', dmg: 13, h: 'mid', hs: 22, bs: 14, push: .5, down: true },
  pan: { name: 'フライパン', dmg: 10, h: 'mid', hs: 20, bs: 12, push: .4 },
  mop: { name: 'モップ', dmg: 7, h: 'mid', hs: 18, bs: 10, push: .3 },
  shard: { name: 'ガラス片', dmg: 12, h: 'mid', hs: 20, bs: 12, push: .3 },
  sign: { name: '看板', dmg: 14, h: 'mid', hs: 22, bs: 14, push: .6, down: true },
  gun: { name: '拳銃', dmg: 8, h: 'mid', hs: 18, bs: 10, push: .3 },
  sword: { name: '剣', dmg: 14, h: 'mid', hs: 22, bs: 14, push: .5, down: true },
  golf: { name: 'ゴルフクラブ', dmg: 10, h: 'mid', hs: 20, bs: 12, push: .4 },
  umbrella: { name: '傘', dmg: 7, h: 'mid', hs: 18, bs: 10, push: .3 },
  chain: { name: '鎖', dmg: 10, h: 'mid', hs: 20, bs: 12, push: .4 },
  bomb: { name: '爆弾', dmg: 6, h: 'mid', hs: 20, bs: 12, push: .3 }, // 当たった分。本体は爆発（BELT.BLASTS.bomb）
  wrench: { name: 'レンチ', dmg: 12, h: 'mid', hs: 20, bs: 12, push: .4 },
  cylinder: { crush: true, name: 'ガスボンベ', dmg: 17, h: 'low', hs: 24, bs: 14, push: .6, down: true },
  pot: { name: '植木鉢', dmg: 11, h: 'mid', hs: 20, bs: 12, push: .3 },
  bigChair: { crush: true, name: 'でかい椅子', dmg: 18, h: 'mid', hs: 24, bs: 14, push: .7, down: true },
  pillar: { crush: true, name: '石の柱', dmg: 16, h: 'low', hs: 24, bs: 14, push: .6, down: true },
  bench: { crush: true, name: 'ベンチ', dmg: 16, h: 'mid', hs: 24, bs: 14, push: .7, down: true },
  roadSign: { crush: true, name: '道路標識', dmg: 15, h: 'mid', hs: 22, bs: 14, push: .6, down: true },
  locker: { crush: true, name: 'ロッカー', dmg: 20, h: 'mid', hs: 26, bs: 16, push: .8, down: true },
  fly: { name: '飛んできた敵', dmg: 6, h: 'mid', hs: 22, bs: 14, push: .6, down: true },
};
