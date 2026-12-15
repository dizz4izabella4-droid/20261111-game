/* ダンジョンで足す技。形は格闘の技データと同じ（st＝発生−1、act＝持続、total＝全体、hits[].reach（m）か box）
   見下ろし用の欄：arc（左右の振り幅・度。あれば扇形、なければ幅 tuning.defaultWidth の帯）
   プレイヤーは T の技（NORMALS.T・風神拳）をそのまま使う。敵も T の技を土台にする */
window.DIA = window.DIA || {};
DIA.makeMoves = function (C) {
  const T = C.NORMALS.T, SP = C.SPECIALS.T;
  const H = (o) => Object.assign({ h: 'mid', hs: 18, bs: 12, push: .2 }, o);
  const M = (name, pose, st, act, rec, hit, o) => Object.assign({ name, pose, total: st + act + rec, hits: [H(Object.assign({ st, act }, hit))] }, o || {});
  const re = (d, name, o) => Object.assign({}, d, { name, hits: d.hits.map(h => Object.assign({}, h, o || {})) });
  return {
    // 全方位技：体力を払って周りを吹き飛ばす（囲まれたとき用）。円で当たる
    allRange: M('全方位', 'burst', 5, 6, 24, { reach: 1.2, arc: 360, h: 'mid', dmg: 8, launch: true, blow: 3.4, hs: 30, bs: 20 }, { invuln: 22 }),
    // プレイヤーの足払い：左K（前蹴り）→左K の2発目（しゃがみ攻撃のボタンは無いので、下段は連携で出す）
    p_sweep: re(T.sweep, '足払い'),
    // 強化で覚える技：右P→右P アッパー（浮かせる）、右K→右K 旋風二段脚
    p_upper: M('アッパー', 'upper', 8, 4, 20, { reach: .72, dmg: 10, h: 'mid', hs: 22, bs: 12, push: .1, launch: true }),
    p_tatsu: re(SP.tatsu, '旋風二段脚'),
    // ---- 鉄拳らしさ（DESIGN 15章） ----
    // ヒートスマッシュ：ヒート中にもう一度ヒート。前の広い範囲を打ち上げて締める（出だしは無敵）
    heatSmash: M('ヒートスマッシュ', 'upper', 9, 6, 30, { reach: 1.7, arc: 150, dmg: 26, h: 'mid', hs: 34, bs: 20, push: .2, launch: true, blow: 4.8 }, { invuln: 40 }),
    // ヒートバースト：周りを弾く構え（当たりは sim が円で直接やる。ここは姿勢と長さだけ）
    heatBurst: { name: 'ヒートバースト', pose: 'burst', total: 26, hits: [], anim: { st: 4, act: 10 } },
    // 雷神拳（最速）：当たった瞬間に必殺ボタン。発生が早く、浮かせる
    raijin: Object.assign({}, SP.ewgf, { name: '雷神拳', hits: SP.ewgf.hits.map(h => Object.assign({}, h, { reach: .95, arc: 70, hs: 34 })) }),
    // パワークラッシュ：左K＋右K。出だし〜持続は殴られても止まらない（armor）。重い中段で吹き飛ばす
    pcrush: M('パワークラッシュ', 'cross', 13, 5, 26, { reach: 1.0, arc: 90, dmg: 15, h: 'mid', hs: 26, bs: 4, push: .5, blow: 3.4, down: true }, { armor: 1 }),
    // 10連コンボ：左P 右P 左P 右P 左K 右K 左K 右K 左P 右P（1・2 は普通のジャブ・ストレート。3発目から）
    ten3: re(T.jab, '十連・三', { hs: 24, arc: 100 }), ten4: re(T.cross, '十連・四', { hs: 24, arc: 100 }),
    ten5: re(T.fkick, '十連・五', { hs: 24, arc: 100, down: false }), ten6: re(T.hkick, '十連・六', { hs: 26, arc: 110, down: false, launch: false }),
    ten7: re(T.fkick, '十連・七', { hs: 24, arc: 100, down: false }), ten8: re(T.hkick, '十連・八', { hs: 26, arc: 110, down: false, launch: false }),
    ten9: re(T.jab, '十連・九', { hs: 26, arc: 110 }),
    ten10: M('十連・締め', 'cross', 11, 5, 30, { reach: 1.0, arc: 140, dmg: 16, h: 'mid', hs: 30, bs: 8, push: .4, blow: 4.6, down: true }),
    e_rush: re(T.dashP, '突進', { dmg: 11, blow: 2.6, down: true, unb: 1 }), // unb＝ガード不能・パリィ不能（紫の予告。横へかわす）
    // 敵の技（T の通常技を土台に。数値は T のまま、ダメージは tuning.enemyDmg 倍）
    e_jab: re(T.jab, 'ジャブ'),
    e_cross: re(T.cross, 'ストレート'),
    e_fkick: re(T.fkick, '前蹴り'),
    e_sweep: re(T.sweep, '足払い'),
    e_hkick: re(T.hkick, '上段回し蹴り'),
    e_heavy: M('力持ちの張り手', 'cross', 15, 5, 24, { reach: .95, arc: 70, dmg: 16, h: 'mid', push: .6, blow: 2.8, down: true, pw: 1 }), // pw＝大振り：パリィの受付が広い（橙の予告）
    b_rush: re(T.dashP, 'ボスの突進', { dmg: 15, blow: 3.6, down: true, unb: 1 }),
    b_wgf: re(SP.wgf, 'ボスの風神拳'),
  };
};
// 拳で殴る技（メリケンサックの攻撃力が乗る）。姿勢の名前で見分ける
DIA.FIST_POSES = ['jab', 'cross', 'cpunch', 'jpunch', 'upper'];
