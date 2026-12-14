/* ===== S（ストリート風）：ドライブゲージ・ドライブインパクト・ドライブパリィ・ドライブラッシュ・オーバードライブ・ドライブリバーサル・バーンアウト・スーパーアーツ ===== */
const SF_DRIVE = 6, SF_SA = 3;
/* ===== S の技：ルーク（2026-12-05、利用者の持ち込みデータ sf6_luke_data.json に準拠）=====
   数値はデータの official（公式の技表）を正にする。公式にない値（距離・KD 後の有利・受けの時間・空中技の硬直など）は community（Shoryu）から。
   換算：
   - ダメージ：÷100（体力100の作り。元は体力10000）
   - 発生F → st＝発生−1（st は0から数える）。のけぞり hs＝ヒット時有利＋持続＋硬直、ガード硬直 bs＝ガード時有利＋持続＋硬直
   - リーチ：データの range（Shoryu の距離）× SF_K を体格比にする。SF_K は「ルークの身長 1.78 ＝ 体格比 1.0」から（0.56）
   - ゲージ：ドライブは 10000＝1本、スーパーアーツも 10000＝1本
   - ダウン（KD）：当てた側が動けるようになってから、相手が起き上がって動けるまでの差をデータの値（KD +36 など）にする（game.js の sfHitResult）
   - 攻撃判定の高さ（y）はデータにないので、技の形から決めたオリジナル値 */
const SF_HP_SCALE = 100, SF_K = .56, SF_G = 10000;
function RN(pose, F, act, rec, advH, advB, dmg, h, box, limb, pushH, pushB, o) {
  const hit = Object.assign({ dmg: dmg / SF_HP_SCALE, h, box, hs: advH === 'down' ? 30 : advH + act + rec, bs: advB + act + rec, pushH, pushB: pushB, push: .15 }, advH === 'down' ? { down: true } : {}, (o && o.hit) || {});
  return Object.assign({ pose, total: (F - 1) + act + rec, hits: [Object.assign({ st: F - 1, act }, hit)], limb }, o || {}, { hit: undefined });
}
/* ルークの技を1つ作る。
   F 発生・act 持続・rec 硬直（持続のあと）・hit ヒット時有利（数）か { kd: ダウン後の有利, hkd: ハードダウン }・blk ガード時有利・dmg ダメージ（元の単位）
   g：段（'high'＝立ち・しゃがみガード可／'over'＝中段／'low'＝下段）・r：range（Shoryu の距離）・y：攻撃判定の高さ [下, 上]（体格比）
   ga：[ヒット時のドライブ増加, ガードさせた相手のドライブ減少, パニッシュカウンターの相手のドライブ減少, スーパーアーツ増加]（元の単位）
   j：空中追撃 [開始, 加算, 上限]（Shoryu）・st：始動補正%・cs：コンボ補正%（当たったあとの技に足す）・o：そのほか（def にそのまま） */
function LK(name, pose, F, act, rec, hit, blk, dmg, g, r, y, ga, o) {
  o = o || {}; const kd = typeof hit === 'object' ? hit : null, x1 = r * SF_K, x0 = o.x0 != null ? o.x0 : .15;
  const lv = dmg >= 800 ? 2 : dmg >= 500 ? 1 : 0, pu = [[.10, .12], [.14, .16], [.20, .25]][lv];
  const h = { st: F - 1, act, dmg: dmg / SF_HP_SCALE, h: g, box: [x0, x1, y[0], y[1]], hs: kd ? 30 : hit + act + rec, bs: blk + act + rec, pushH: pu[0], pushB: pu[1], push: .15 };
  if (kd) { h.down = true; h.kd = kd.kd; if (kd.hkd) h.hkd = true; if (kd.air) h.airF = kd.air; }
  if (ga) { h.dg = ga[0] / SF_G; h.ddmg = ga[1] / SF_G; h.pcd = ga[2] / SF_G; h.sag = ga[3] / SF_G; }
  if (o.j) { h.js = o.j[0]; h.ja = o.j[1]; h.jl = o.j[2]; }
  if (o.st) h.starter = o.st / 100; if (o.cs) h.comboSc = o.cs / 100;
  for (const k of ['airKD', 'kdCH', 'pcKD', 'pcAdv', 'pcParentHs', 'late', 'pcKD2']) if (o[k] != null) h[k] = o[k];
  const d = Object.assign({ name, pose, total: (F - 1) + act + rec, hits: [h], limb: o.noLimb ? null : [Math.min(.15, x0), Math.max(.2, x1 - .1)] }, o);
  for (const k of ['j', 'st', 'cs', 'x0', 'airKD', 'kdCH', 'pcKD', 'pcAdv', 'pcParentHs', 'late', 'pcKD2', 'noLimb']) delete d[k];
  d.nocancel = !d.cancel; return d;
}
/* ジャンプ攻撃：空中技の有利は当たった高さで変わるので、のけぞり・ガード硬直はデータの値（hitstun_f・blockstun_f）をそのまま使う */
function LJ(name, pose, F, act, hs, bs, dmg, r, y, ga, o) {
  const d = LK(name, pose, F, act, 8, 0, 0, dmg, 'over', r, y, ga, Object.assign({ air: true, noLimb: true }, o)); d.hits[0].hs = hs; d.hits[0].bs = bs; d.landRec = 3; return d;
}
const Y = { p: [.55, .88], cp: [.30, .64], k: [.40, .82], lo: [0, .20], aa: [.40, 1.35], oh: [.55, 1.02], jp: [-.05, .30], jk: [-.20, .12] };
NORMALS.S = {
  /* ---- 通常技 ---- */
  '5LP': LK('立ち弱P', 'jab', 7, 2, 11, 2, -3, 300, 'high', 1.38, [.55, .85], [250, 500, 2000, 300], { cancel: 'C', st: 20, whiffRec: 3, tc: { L: '5LP~MP', M: '5LP~MP', MP: '5LP~MP' } }),
  '5LK': LK('立ち弱K', 'fkick', 5, 2, 12, 3, -2, 300, 'high', 1.26, Y.k, [250, 500, 2000, 300], { cancel: 'C', st: 20 }),
  '5MP': LK('立ち中P', 'cross', 9, 4, 16, 2, -3, 600, 'high', 1.673, Y.p, [1500, 3000, 4000, 500], { cancel: 'SA', tc: { M: '5MP~MP', MP: '5MP~MP' } }),
  '5MK': LK('立ち中K', 'fkick', 8, 3, 16, 1, -3, 700, 'high', 1.53, Y.k, [2000, 4000, 6000, 700], { whiffRec: 3 }),
  '5HP': LK('立ち強P', 'cross', 10, 3, 23, 1, -4, 800, 'high', 1.687, Y.p, [2000, 5000, 8000, 1000], { cancel: 'C' }),
  '5HK': LK('立ち強K（キャノンボール）', 'hkick', 10, 7, 16, 2, -5, 900, 'high', 1.663, [.45, 1.0], [4000, 6000, 10000, 1000], { footInv: [8, 15], airKD: 1, pcKD: { kd: 49 }, j: [1, 1, 0] }),
  '2LP': LK('しゃがみ弱P', 'cpunch', 4, 2, 10, 4, -2, 300, 'high', 1.11, Y.cp, [250, 500, 2000, 300], { cancel: 'C', st: 20, rapid: true, crouch: true }),
  '2LK': LK('しゃがみ弱K', 'ckick', 5, 3, 11, 0, -3, 200, 'low', 1.05, Y.lo, [250, 500, 2000, 300], { st: 20, rapid: true, crouch: true }),
  '2MP': LK('しゃがみ中P', 'cpunch', 6, 3, 13, 5, 1, 600, 'high', 1.24, Y.cp, [1500, 3000, 4000, 500], { cancel: 'C', st: 15, whiffRec: 3, crouch: true }),
  '2MK': LK('しゃがみ中K', 'ckick', 8, 3, 19, -2, -6, 500, 'low', 1.482, Y.lo, [1000, 2000, 4000, 600], { cancel: 'C', st: 20, crouch: true, tc: { '2M': '2MK~2HP', '2H': '2MK~2HP', '2HP': '2MK~2HP' } }),
  '2HP': LK('しゃがみ強P（対空）', 'upper', 7, 5, 24, 1, -13, 800, 'high', .93, Y.aa, [2000, 5000, 8000, 1000], { cancel: 'C', cancelFirstOnly: true, cs: 15, crouch: true }),
  '2HK': LK('しゃがみ強K（足払い）', 'sweep', 10, 3, 24, { kd: 40, air: 12 }, -9, 900, 'low', 1.761, [0, .16], [3000, 4000, 10000, 1000], { crouch: true, pcKD: { kd: 47, hkd: true, air: 12 }, j: [1, 1, 2] }),
  /* ---- 特殊技・ターゲットコンボ ---- */
  '6MP': LK('ローハイド（中段）', 'hkick', 21, 2, 21, 2, -3, 600, 'over', 1.373, Y.oh, [1500, 2500, 5000, 500], { airKD: 1, j: [1, 1, 4] }),
  '4HP': LK('サプレッサー', 'cross', 16, 3, 20, 3, -3, 800, 'high', 1.08, Y.p, [3000, 6000, 10000, 1000], { cancel: 'C' }),
  '4HK': LK('アウトローキック', 'hkick', 12, 4, 24, 4, -3, 1000, 'high', 1.487, [.55, 1.10], [3000, 6000, 10000, 1000], { airKD: 1, pcAdv: 17, j: [1, 1, 0] }),
  '6HP': LK('ダブルインパクト', 'cross', 16, 3, 15, 3, -3, 800, 'high', 1.9, Y.p, [2000, 4000, 7000, 500], { whiffRec: 4, tc: { H: '6HP~HP', HP: '6HP~HP' } }),
  '6HP~HP': LK('ダブルインパクト（2段目）', 'upper', 11, 2, 34, { kd: 20 }, -19, 600, 'high', 1.313, [.5, 1.0], [1000, 2000, 7000, 500], { cancel: 'C', cs: 20, pcParentHs: 38, j: [1, 1, 1] }),
  '5LP~MP': LK('トリプルインパクト（2段目）', 'cross', 8, 4, 20, -2, -9, 400, 'high', 1.553, Y.p, [500, 1000, 4000, 400], { tc: { L: '5LP~MP~HP', H: '5LP~MP~HP', HP: '5LP~MP~HP' } }),
  '5LP~MP~HP': LK('トリプルインパクト（3段目）', 'upper', 10, 3, 27, { kd: 27 }, -14, 800, 'high', 1.747, [.5, 1.0], [500, 1500, 4000, 400], { cancel: 'C', j: [1, 1, 0] }),
  '5MP~MP': LK('スナップバックコンボ（2段目）', 'jab', 12, 2, 23, 0, -8, 300, 'high', 1.503, Y.p, [400, 1000, 4000, 300], { cancel: 'SA', tc: { M: '5MP~MP~MP', MP: '5MP~MP~MP' } }),
  '5MP~MP~MP': LK('スナップバックコンボ（3段目）', 'jab', 11, 2, 29, -6, -14, 300, 'high', .86, Y.p, [1000, 1000, 4000, 300], { tc: { M: '5MP~MP~MP~MP', MP: '5MP~MP~MP~MP' } }),
  '5MP~MP~MP~MP': LK('スナップバックコンボ（4段目）', 'upper', 11, 2, 27, { kd: 34 }, -12, 500, 'high', 1.134, [.5, 1.0], [2000, 1500, 4000, 500], { hitRecAdj: -3, pcKD2: { kd: 42, air: 30 }, j: [1, 1, 0] }),
  '2MK~2HP': LK('ノーズブレイカー', 'upper', 9, 3, 25, 2, -8, 600, 'high', 1.766, [.5, 1.0], [1000, 3000, 4000, 600]),
  /* ---- ジャンプ攻撃（着地の隙3F） ---- */
  'j.LP': LJ('ジャンプ弱P', 'jpunch', 5, 9, 13, 9, 300, 1.01, Y.jp, [500, 1500, 2000, 300]),
  'j.LK': LJ('ジャンプ弱K（めくり可）', 'jkick', 6, 6, 14, 10, 300, .55, Y.jk, [500, 1500, 2000, 300], { x0: -.15 }),
  'j.MP': LJ('ジャンプ中P', 'jpunch', 8, 5, 15, 11, 700, 1.01, Y.jp, [1000, 3000, 4000, 500], { cancel: 'C', airKD: 1, j: [1, 10, 4] }),
  'j.MK': LJ('ジャンプ中K（めくり可）', 'jkick', 7, 6, 17, 13, 500, 1.09, Y.jk, [1000, 2500, 4000, 500], { x0: -.15 }),
  'j.HP': LJ('ジャンプ強P', 'jpunch', 9, 6, 19, 15, 800, .92, Y.jp, [2000, 4000, 5000, 1000], { j: [1, 0, 0] }),
  'j.HK': LJ('ジャンプ強K', 'jkick', 10, 6, 19, 15, 800, 1.13, Y.jk, [2000, 4000, 5000, 1000], { j: [1, 0, 0] }),
  /* ---- スーパーアーツ（SP＋強／コマンド） ---- */
  // SA1 バルカンブラスト：発生6・5ヒット（300×4＋800）・1〜6F 打撃と投げに無敵・全体108・ガード−29・KD +17。はじめの4段は画面の約65%まで、最終段は画面全体
  sa1: { name: 'SA1 バルカンブラスト', pose: 'cross', sa: 1, total: 108, minDmg: .3, sInv: [1, 6], limb: null, proj: true,
    hits: [[5, 6, 3, 14], [12, 6, 3, 14], [19, 6, 3, 16], [28, 6, 3, 36], [58, 5, 8]].map(([st, act, dmg, k], i) => i < 4 ? { st, act, dmg, h: 'high', box: [.15, 2.0, .35, .95], hs: k, bs: k, pushH: 0, pushB: 0, push: .02, ddmg: .05, js: 0, ja: 0, jl: 99 }
      : { st, act, dmg, h: 'high', box: [.15, 3.75, .3, 1.0], hs: 30, down: true, kd: 17, bs: -29 + (108 - st), pushH: .3, pushB: .3, push: .3, ddmg: .05, pcd: .5, js: 99, ja: 0, jl: 99 }) },
  // SA2 イレイザー：発生5・持続3・硬直51・1〜7F 完全無敵・ガード−29・3000・KD +4
  sa2: LK('SA2 イレイザー', 'upper', 5, 3, 51, { kd: 4 }, -29, 3000, 'high', 1.16, [.3, 1.3], [0, 5000, 10000, 0], { sa: 2, invuln: 7, minDmg: .4, j: [99, 0, 99] }),
  // SA3 ペイルライダー：発生10（密着）〜27（いちばん遠い）・持続4・硬直92・1〜13F 完全無敵・ガード−42・4000・HKD +18
  sa3: LK('SA3 ペイルライダー', 'fkick', 10, 4, 92, { kd: 18, hkd: true }, -42, 4000, 'high', 1.684, [.2, 1.0], [0, 7500, 15000, 0], { sa: 3, invuln: 13, minDmg: .5, j: [99, 0, 99], rush: { until: 27, dist: (3.799 - 1.684) * SF_K } }),
  ca: LK('CA ペイルライダー', 'fkick', 10, 4, 92, { kd: 18, hkd: true }, -42, 4500, 'high', 1.684, [.2, 1.0], [0, 10000, 20000, 0], { sa: 3, ca: true, invuln: 13, minDmg: .5, j: [99, 0, 99], rush: { until: 27, dist: (3.799 - 1.684) * SF_K } }),
  // ドライブインパクト（公式）：発生26・持続26〜27・硬直35・ガード−3・800・ダウン（KD +35）。アーマー2発は出だし〜持続だけ。画面端はヒット・ガードとも壁やられ（クラッシュ）
  di: N('cross', 26, 2, 35, { name: 'ドライブインパクト', armor: 2, lunge: 2.4, slide: true, drive: true, hit: { dmg: 8, reach: .85, h: 'mid', hs: 26, bs: -3 + 2 + 35, push: .9, di: true, ddmg: .5, down: true, kd: 35 } }),
  // ドライブリバーサル（公式）：発生20・持続3・硬直26・ガード−6・500（白いダメージ）・KD +23・K.O. しない
  rev: N('hkick', 19, 3, 26, { name: 'ドライブリバーサル', invuln: 22, drive: true, hit: { dmg: 5, reach: .95, h: 'mid', hs: 26, bs: -6 + 3 + 26, push: .9, down: true, kd: 23, nokill: true, white: true } }),
};
for (const k of ['sa3', 'ca']) { const d = NORMALS.S[k], h = d.hits[0]; h.act = 27 - 10 + 4; h.bs = -42 + 3 + 92; d.total = h.st + h.act + 92; d.contactEnd = 3 + 92; } // 遠いほど発生が遅い（10〜27F）：届くまで走り、当たったらそこから持続の残り3F＋硬直92
Object.assign(NORMALS.S, { L: NORMALS.S['5LP'], dL: NORMALS.S['2LP'], M: NORMALS.S['5MP'], dM: NORMALS.S['2MK'], H: NORMALS.S['5HP'], dH: NORMALS.S['2HK'], fM: NORMALS.S['6MP'], jL: NORMALS.S['j.LK'], jM: NORMALS.S['j.MP'], jH: NORMALS.S['j.HP'] }); // 前の名前（ほかの処理・テストが使う）
for (const k in NORMALS.S) { const d = NORMALS.S[k]; if (!d.id) d.id = k; }
/* モダン操作（4ボタン 弱・中・強・SP）での通常技の割り当て。方向はテンキー（自分の向き基準）。ゲームの都合で、元ネタのモダンにない技も入れている */
const SF_PICK = {
  L: { 5: '5LP', 6: '5LP', 4: '5LK', 2: '2LP', 1: '2LP', 3: '2LK' },
  M: { 5: '5MP', 6: '6MP', 4: '5MK', 2: '2MK', 1: '2MP', 3: '2MP' },
  H: { 5: '5HP', 6: '6HP', 4: '4HP', 2: '2HP', 3: '2HK', 1: '4HK' },
  jL: { 5: 'j.LK', 2: 'j.LP' }, jM: { 5: 'j.MK', 2: 'j.MP' }, jH: { 5: 'j.HP', 2: 'j.HK' },
};
/* アシスト（モダン）：アシストを押しながら弱・中・強を連打すると、この順に自動でつなぐ。威力は8割 */
const AS_ROUTE = { L: ['2LP', '2LP', '2LP', 'fkL'], dL: ['2LP', '2LP', '2LP', 'fkL'], M: ['5MP', '5MP~MP', '5MP~MP~MP', '5MP~MP~MP~MP'], dM: ['2MK', 'sbM'], H: ['5HP', 'fkH'], dH: ['2HP', 'fkH'] };

/* ---- 必殺技 ---- */
const SB = (key, name, F, life, frac, adv, blk, kdc, o) => ({ name, pose: 'cross', sp: true, key, total: 47, hits: [], anim: { st: F - 1, act: life }, limb: [.15, .45], limbY: [.45, .75], cancel: 'SA3', odKey: 'sbOD',
  proj: Object.assign({ at: F - 1, speed: frac * 3.1 * BODY / life * 60, life, name, dmg: 6, h: 'high', hs: adv + 47 - (F - 1), bs: blk + 47 - (F - 1), pushH: .20, pushB: .20, box: { spawn: .35, w: .30, y0: .45, y1: .75 },
    dg: .1, ddmg: .3, pcd: .2, sag: .06, kdCH: { kd: kdc, air: 28 }, js: 1, ja: 1, jl: 5 }, o || {}) });
// 飛び道具の距離：データの「画面の約何割まで届くか」×画面の幅（体格比で約3.1＝2人が離れられる5.0m）。速さ＝距離÷弾の持続
const FK = (key, name, F, act, rec, hit, blk, dmgs, r, ga, o) => { // フラッシュナックル。dmgs が2つなら2段（2F・2F）
  const d = LK(name, 'cross', F, act, rec, hit, blk, dmgs[0], 'high', r, [.50, .95], ga, Object.assign({ sp: true, cancel: 'SA3', j: [1, 1, 4] }, o));
  if (dmgs.length > 1) { const h0 = d.hits[0], h1 = Object.assign({}, h0, { st: h0.st + 2, act: 2, dmg: dmgs[1] / SF_HP_SCALE, bs: h0.bs - 2, js: 1, ja: 0, jl: 2 }); h0.act = 2; h0.dmg = dmgs[0] / SF_HP_SCALE;
    h0.hs = 20; h0.bs = h1.bs + 2; delete h0.down; delete h0.kd; h0.pushH = h0.pushB = 0; d.hits.push(h1); }
  d.key = key; return d;
};
SPECIALS.S = {
  sbL: SB('sbL', '弱 サンドブラスト', 14, 5, .5, -3, -8, 32),
  sbM: SB('sbM', '中 サンドブラスト', 17, 7, .66, 0, -5, 35),
  sbH: SB('sbH', '強 サンドブラスト', 20, 10, .91, 3, -2, 38),
  // OD サンドブラスト：発生16・2ヒット（400×2）・全体40・ガード−2（2発目）・KD +41。当たってもガードされても、そのあと SP でフェイタルショット
  sbOD: { name: 'OD サンドブラスト', pose: 'cross', sp: true, ex: true, key: 'sbOD', total: 40, hits: [], anim: { st: 15, act: 6 }, limb: [.15, .45], limbY: [.45, .75], cancel: 'SA2', st: .2, follow: { key: 'fatal', from: 16 },
    projs: [{ at: 15, speed: .45 * BODY * 60, life: 8, name: 'OD サンドブラスト', dmg: 4, h: 'high', hs: 22, bs: 12, pushH: 0, pushB: .05, box: { spawn: .35, w: .40, y0: .40, y1: .80 }, ddmg: .15, pcd: .25, sag: .03, starter: .2, js: 1, ja: 1, jl: 8 },
            { at: 17, speed: .45 * BODY * 60, life: 8, name: 'OD サンドブラスト', dmg: 4, h: 'high', hs: 30, down: true, kd: 41, bs: -2 + 40 - 17, pushH: .2, pushB: .2, box: { spawn: .35, w: .40, y0: .40, y1: .80 }, ddmg: .15, pcd: .25, sag: .03, comboSc: .2, js: 1, ja: 3, jl: 8, airF: 30 }] },
  // フェイタルショット（OD サンドブラストの派生・ドライブ1本）：発生8・1000・全体50・ガード−21・KD +46
  fatal: { name: 'フェイタルショット', pose: 'cross', sp: true, ex: true, key: 'fatal', total: 50, hits: [], anim: { st: 7, act: 8 }, limb: [.15, .5], limbY: [.4, .85], cancel: 'SA2', cost: 1,
    proj: { at: 7, speed: .4 * BODY * 60, life: 8, name: 'フェイタルショット', dmg: 10, big: true, h: 'high', hs: 30, down: true, kd: 46, bs: -21 + 50 - 7, pushH: .3, pushB: .3, box: { spawn: .40, w: .7, y0: .30, y1: 1.0 }, ddmg: .1, pcd: .7, sag: .1, js: 1, ja: 0, jl: 11, airF: 32 } },
  // フラッシュナックル：押しっぱなしで溜め版、溜め版を 18〜20F で離すとジャスト版（発生と持続は溜め版と同じ）
  fkL: FK('fkL', '弱 フラッシュナックル', 13, 3, 27, { kd: 36 }, -12, [700], 1.77, [2000, 3000, 5000, 500], { hold: 'fkLh', hitCancelF: 40 }),
  fkLh: FK('fkLh', '弱 フラッシュナックル（溜め）', 26, 4, 25, { kd: 54, air: 30 }, -8, [600, 200], 1.669, [2250, 4000, 6000, 600], { pf: 'fkLp', pclash: true }),
  fkLp: FK('fkLp', '弱 フラッシュナックル（ジャスト）', 26, 4, 25, { kd: 56, air: 30 }, -8, [700, 200], 1.669, [2250, 4000, 6000, 700], { pclash: true }),
  fkM: FK('fkM', '中 フラッシュナックル', 19, 3, 27, 3, -8, [900], 2.184, [2000, 5000, 7000, 700], { hold: 'fkMh', j: [1, 1, 7] }),
  fkMh: FK('fkMh', '中 フラッシュナックル（溜め）', 29, 4, 26, { kd: 54, air: 58 }, -3, [800, 200], 2.006, [2000, 6000, 8000, 800], { pf: 'fkMp', pclash: true, j: [1, 1, 7] }),
  fkMp: FK('fkMp', '中 フラッシュナックル（ジャスト）', 29, 4, 26, { kd: 53, air: 58 }, -3, [850, 250], 2.006, [2000, 6000, 8000, 900], { pclash: true, j: [1, 1, 7] }),
  fkH: FK('fkH', '強 フラッシュナックル', 22, 3, 21, { kd: 42 }, -4, [1000], 2.422, [2500, 6000, 8000, 800], { hold: 'fkHh', j: [1, 1, 10] }),
  fkHh: FK('fkHh', '強 フラッシュナックル（溜め）', 33, 4, 24, { kd: 64, air: 34 }, 4, [1000, 300], 2.422, [3000, 7000, 9000, 1100], { pf: 'fkHp', pclash: true, j: [1, 1, 10] }),
  fkHp: FK('fkHp', '強 フラッシュナックル（ジャスト）', 33, 4, 24, { kd: 64, air: 34 }, 4, [1200, 400], 2.422, [3000, 7000, 9000, 1200], { pclash: true, j: [1, 1, 10] }),
  // OD フラッシュナックル：発生15・1段目が当たると自動で2段目（33〜36F・KD +62）。1段目が当たったあと SP でDDT（ドライブ1本）
  fkOD: (() => { const d = FK('fkOD', 'OD フラッシュナックル', 15, 1, 39, -0, -22, [400], 1.907, [0, 4000, 3000, 500], { ex: true, cancel: 'SA2', j: [0, 0, 4], follow: { key: 'ddt', from: 15, to: 31, needHit: true } });
    d.hits[0].hs = 25; d.hits[0].pushH = 0; d.hits.push({ st: 32, act: 4, dmg: 4, h: 'high', box: [.10, 1.2, .3, 1.2], hs: 30, down: true, kd: 62, bs: 0, pushH: .2, pushB: 0, push: .15, needHit: 0, js: 1, ja: 4, jl: 99, pcd: .3, sag: .035, airF: 30 }); return d; })(),
  // DDT（OD フラッシュナックルの派生・ドライブ1本）：2500・HKD +12（元ネタは長い演出。ここでは全体を短くして、有利は同じにした）
  ddt: { name: 'DDT', pose: 'grab', sp: true, ex: true, key: 'ddt', total: 70, cost: 1, limb: null, hits: [{ st: 0, act: 2, dmg: 25, h: 'high', box: [-.2, 1.4, -.2, 2.0], ub: true, needStun: true, hs: 30, down: true, kd: 12, hkd: true, bs: 0, pushH: 0, pushB: 0, push: .1, sag: .3, js: 99, ja: 0, jl: 99, airF: 40 }] },
  // アベンジャー：走る。13〜31F に攻撃でノーチェイサー、↓＋攻撃でインパラー
  av: { name: 'アベンジャー', pose: 'run', sp: true, key: 'av', total: 45, hits: [], run: true, travel: 1.4 * BODY / (28 / 60), travelFrom: 3, travelEnd: 31, follow: { from: 12, to: 30, P: 'nc', D: 'im' }, odKey: 'avOD' },
  avOD: { name: 'OD アベンジャー', pose: 'run', sp: true, ex: true, key: 'avOD', total: 45, hits: [], run: true, travel: 1.4 * BODY / (28 / 60), travelFrom: 3, travelEnd: 31, armorW: [3, 35], armor: 1, follow: { from: 11, to: 30, P: 'ncOD', D: 'imOD' } },
  nc: LK('ノーチェイサー', 'cross', 12, 10, 16, { kd: 32 }, -6, 900, 'high', 1.5, [.40, .95], [2000, 5000, 5000, 1000], { sp: true, key: 'nc', cancel: 'SA3', lunge: 2.4, j: [1, 20, 10] }),
  ncOD: LK('OD ノーチェイサー', 'cross', 12, 10, 16, { kd: 32 }, -6, 1300, 'high', 1.5, [.40, .95], [0, 5000, 5000, 1250], { sp: true, ex: true, key: 'ncOD', cancel: 'SA2', st: 50, lunge: 2.4, j: [1, 20, 10] }),
  im: LK('インパラー（中段）', 'hkick', 13, 1, 22, { kd: 30 }, -8, 1200, 'over', 1.9, [.40, 1.10], [2200, 4000, 5000, 1200], { sp: true, key: 'im', whiffRec: 5, lunge: 3.6, j: [1, 1, 10] }),
  imOD: LK('OD インパラー（中段）', 'hkick', 13, 1, 19, { kd: 38, air: 34 }, -3, 1200, 'high', 1.9, [.40, 1.10], [0, 4000, 5000, 1250], { sp: true, ex: true, key: 'imOD', st: 50, lunge: 3.6, j: [1, 1, 10] }),
  // ライジングアッパー：持続の後半（弱・中は3F目、強は2F目から）は800。出だしは空中の打撃・空中の飛び道具に無敵。空中にいる間は投げ・下段が当たらない
  upL: LK('弱 ライジングアッパー', 'upper', 5, 10, 34, { kd: 28 }, -27, 1000, 'high', .86, [.40, 1.80], [2000, 4000, 5000, 800], { sp: true, key: 'upL', cancel: 'SA3', boxAbs: true, airInv: [1, 14], airborne: [8, 36], late: { i: 3, dmg: 8 }, j: [1, 1, 15], odKey: 'upOD' }),
  upM: LK('中 ライジングアッパー', 'upper', 6, 10, 36, { kd: 28 }, -29, 1100, 'high', 1.174, [.40, 1.80], [2000, 4000, 5000, 800], { sp: true, key: 'upM', cancel: 'SA3', boxAbs: true, airInv: [1, 8], airborne: [9, 39], late: { i: 3, dmg: 8 }, j: [1, 1, 5], odKey: 'upOD' }),
  upH: LK('強 ライジングアッパー', 'upper', 9, 10, 40, { kd: 29 }, -33, 1300, 'high', 1.094, [.40, 1.80], [2000, 4000, 5000, 800], { sp: true, key: 'upH', cancel: 'SA3', boxAbs: true, airInv: [1, 9], airborne: [11, 43], late: { i: 2, dmg: 8 }, j: [1, 1, 5], odKey: 'upOD' }),
  // OD ライジングアッパー：発生6・2段（800＋600）・1〜10F 完全無敵・ガード−40・KD +25。当たったら SP でスラムダンク（ドライブ1本）
  upOD: (() => { const d = LK('OD ライジングアッパー', 'upper', 6, 10, 50, { kd: 25 }, -40, 800, 'high', 1.261, [.40, 1.80], [0, 2000, 0, 1000], { sp: true, ex: true, key: 'upOD', invuln: 10, boxAbs: true, airborne: [8, 50], j: [1, 1, 10], follow: { key: 'slam', from: 8, to: 40, needHit: true } });
    const h0 = d.hits[0], h1 = Object.assign({}, h0, { st: 8, act: 7, dmg: 6, bs: h0.bs - 3, js: 1, ja: 1, jl: 11 }); h0.act = 3; delete h0.down; delete h0.kd; h0.hs = 24; h0.bs = h1.bs + 3; d.hits.push(h1); return d; })(),
  slam: LK('スラムダンク', 'jdive', 16, 3, 30, { kd: 14 }, 0, 600, 'over', 1.2, [-.2, 2.2], [0, 4000, 0, 700], { sp: true, ex: true, key: 'slam', cost: 1, boxAbs: true, j: [10, 10, 50], noLimb: true }),
  // エアフラッシュナックル（垂直・前ジャンプ中）：発生14・着地の隙13（溜め 23・15、OD 14・15）
  afk: LK('エアフラッシュナックル', 'jdive', 14, 5, 8, { kd: 30 }, 0, 700, 'high', 1.185, [-.35, .25], [2000, 6000, 8000, 800], { sp: true, air: true, key: 'afk', landRec: 13, hold: 'afkH', noLimb: true, j: [1, 1, 15], odKey: 'afkOD' }),
  afkH: LK('エアフラッシュナックル（溜め）', 'jdive', 23, 6, 8, { kd: 30 }, 0, 1000, 'high', 1.82, [-.35, .25], [2000, 7000, 9000, 800], { sp: true, air: true, key: 'afkH', landRec: 15, noLimb: true, j: [1, 1, 15] }),
  afkOD: LK('OD エアフラッシュナックル', 'jdive', 14, 6, 8, { kd: 30 }, 0, 1300, 'high', 1.77, [-.35, .25], [0, 7000, 5000, 800], { sp: true, ex: true, air: true, key: 'afkOD', landRec: 15, noLimb: true, j: [1, 1, 2] }),
};
// ジャンプ中の技は、空中で当てたときの有利が高さで変わるので、ガード硬直はデータ（blockstun_f）の値
SPECIALS.S.afk.hits[0].bs = 18; SPECIALS.S.afkH.hits[0].bs = 18; SPECIALS.S.afkOD.hits[0].bs = 18;
/* ---- 攻撃判定の高さを判定図に寄せる（2026-12-05。利用者の zip「sf6_luke_hitbox_reference_images」59枚：supercombo の図）----
   図の立ち姿の高さを 1.0 として、いちばん大きい攻撃判定の箱の上下を読み取った（図は1枚＝持続の代表の1コマ。撮影のビルドは不明）。
   前後の距離はいままでどおりデータの range（図の縮尺は図ごとに違うので距離には使わない）。地上で立ち・しゃがみの相手に当たるかどうかが変わらないよう、必要なところだけ少し広げてある（5LP の下の端は図では 0.67。しゃがみの頭 0.65 に当たるよう 0.60） */
const SF_YREF = {
  '5LP': [.60, .84], '5LK': [.26, .50], '5MP': [.62, .82], '5MK': [.50, .70], '5HP': [.58, .93], '5HK': [.22, .60], '2LP': [.44, .64], '2LK': [0, .23], '2MP': [.46, .68], '2MK': [.02, .26],
  '2HP': [.62, 1.30], '6MP': [.48, .84], '4HP': [.56, .86], '4HK': [.52, 1.0], '6HP': [.47, .80], '6HP~HP': [.39, .72], '5LP~MP': [.63, .84], '5LP~MP~HP': [.62, .90], '5MP~MP': [.54, .82], '5MP~MP~MP': [.39, .66],
  '5MP~MP~MP~MP': [.45, .90], '2MK~2HP': [.58, .94], 'j.LP': [0, .26], 'j.LK': [-.19, .11], 'j.MP': [.20, .62], 'j.MK': [-.31, .02], 'j.HP': [-.27, .05], 'j.HK': [-.33, .07],
  sa1: [.37, .60], sa2: [.40, 1.12], sa3: [0, 1.10], ca: [0, 1.10],
};
const SF_YREF_SP = { fkL: [.60, .88], fkM: [.52, .78], fkH: [.34, .90], fkOD: [.52, .80], nc: [.50, .90], ncOD: [.50, .90] };
const SF_YREF_HOLD = { fkLh: [[.60, .88], [.62, 1.12]], fkLp: [[.60, .88], [.62, 1.12]], fkMh: [[.52, .80], [.55, 1.05]], fkMp: [[.52, .80], [.55, 1.05]], fkHh: [[.34, .90], [.40, 1.05]], fkHp: [[.34, .90], [.40, 1.05]] };
for (const k in SF_YREF) { const d = NORMALS.S[k]; if (!d) continue; const hs = k === 'sa1' ? d.hits.slice(0, 4) : d.hits; for (const h of hs) if (h.box) { h.box[2] = SF_YREF[k][0]; h.box[3] = SF_YREF[k][1]; } }
for (const k in SF_YREF_SP) { const h = SPECIALS.S[k].hits[0]; h.box[2] = SF_YREF_SP[k][0]; h.box[3] = SF_YREF_SP[k][1]; }
for (const k in SF_YREF_HOLD) SPECIALS.S[k].hits.forEach((h, i) => { h.box[2] = SF_YREF_HOLD[k][i][0]; h.box[3] = SF_YREF_HOLD[k][i][1]; });
SPECIALS.S.fkOD.hits[1].box = [.10, 1.2, .55, 1.15];                               // OD フラッシュナックル2段目：上へ突き上げる（図）
for (const k of ['sbL', 'sbM', 'sbH']) Object.assign(SPECIALS.S[k].proj.box, { y0: .54, y1: .82 }); // サンドブラスト：胸から頭の高さ（しゃがみの頭 0.65 にも届く）
for (const p of SPECIALS.S.sbOD.projs) Object.assign(p.box, { y0: .54, y1: .82 });
Object.assign(SPECIALS.S.fatal.proj.box, { y0: .48, y1: .93 });
for (const k of ['im', 'imOD']) SPECIALS.S[k].hits[0].box = [.10, SPECIALS.S[k].hits[0].box[1], .35, 1.25]; // インパラー：跳び上がって振り下ろす（図。持続の出だしは上の相手向け）
NORMALS.S['5HK'].pose = 'fkick'; NORMALS.S.sa3.pose = NORMALS.S.ca.pose = 'cross'; // ペイルライダーは拳を前に体ごと突っ込む（図） // キャノンボールは腰の高さへの蹴り（図）。上段の回し蹴りではない
/* ---- やられ判定の特徴（データの collision_observations。公式・Shoryu に書かれているものだけ）。game.js の hurtBoxes が使う。fr はフレーム番号（出したフレームを1） ----
   headless：頭のやられ判定が消える（体の上の端を 0.80 に）／retract：体の前の端が後ろへ下がる／extra：技の前に手足が出る（食らい判定の箱を足す） */
NORMALS.S['5LP'].hurtW = { extra: [{ fr: [4, 6], x: [.15, .62], y: [.55, .85] }] };   // 5LP：発生の3F前から腕が前へ張り出す（Shoryu）
NORMALS.S['5MP'].hurtW = { retract: [3, 8] };                                        // 5MP：3〜8F は後ろへ縮む（公式 2026-08-03）
NORMALS.S['4HK'].hurtW = { headless: [12, 15] };                                     // 4HK：持続中は頭が消える（Shoryu。全身の無敵ではない）
NORMALS.S.sa1.hurtW = { extra: [{ fr: [2, 5], x: [.15, .55], y: [.40, .90] }] };     // SA1：発生前の2〜5Fに前へ張り出す（Shoryu）
SPECIALS.S.fkL.hurtW = { headless: [6, 17] };                                         // 214LP：6〜17F は頭が消える（Shoryu）
SPECIALS.S.fkLh.hurtW = SPECIALS.S.fkLp.hurtW = { headless: [6, 29] };                // 214[LP]・ジャスト：6〜29F（Shoryu）
/* ---- 演出（参考図：OD・CA は橙の炎、サンドブラストは青白い衝撃、ジャストパリィは青紫のしぶき）。vfx＝出たとき（持続の1F目・弾が出たとき）、vfxHit＝当たったとき。game.js の FX.luke ---- */
for (const k of ['sbL', 'sbM', 'sbH']) SPECIALS.S[k].vfx = 'blast';
Object.assign(SPECIALS.S.sbOD, { vfx: 'fire' }); Object.assign(SPECIALS.S.fatal, { vfx: 'fireBig', vfxHit: 'fireBig' });
for (const k of ['fkL', 'fkM', 'fkH']) SPECIALS.S[k].vfx = 'flare';
for (const k of ['fkLh', 'fkMh', 'fkHh']) Object.assign(SPECIALS.S[k], { vfx: 'fire', vfxCharge: 1 });
for (const k of ['fkLp', 'fkMp', 'fkHp']) Object.assign(SPECIALS.S[k], { vfx: 'perfect', vfxHit: 'fire' });
Object.assign(SPECIALS.S.fkOD, { vfx: 'fire' }); Object.assign(SPECIALS.S.ddt, { vfxHit: 'slam' });
for (const k of ['upL', 'upM', 'upH']) SPECIALS.S[k].vfx = 'rise';
Object.assign(SPECIALS.S.upOD, { vfx: 'pillar' }); Object.assign(SPECIALS.S.slam, { vfxHit: 'slam' });
Object.assign(SPECIALS.S.av, { vfxRun: 1 }); Object.assign(SPECIALS.S.avOD, { vfxRun: 1, vfx: 'charge' });
Object.assign(SPECIALS.S.nc, { vfx: 'flare' }); Object.assign(SPECIALS.S.im, { vfxHit: 'smash' }); Object.assign(SPECIALS.S.ncOD, { vfx: 'fire' }); Object.assign(SPECIALS.S.imOD, { vfx: 'fire', vfxHit: 'slam' });
Object.assign(SPECIALS.S.afk, { vfx: 'flare' }); Object.assign(SPECIALS.S.afkH, { vfx: 'fire' }); Object.assign(SPECIALS.S.afkOD, { vfx: 'fire', vfxTrail: 1 }); // OD エアフラッシュナックル：炎をまとって急降下（参考図）
Object.assign(NORMALS.S.sa1, { vfx: 'blast', vfxEach: 1, vfxHit: 'smash' }); Object.assign(NORMALS.S.sa2, { vfx: 'blast', vfxHit: 'smash' });
Object.assign(NORMALS.S.sa3, { vfx: 'fire', vfxTrail: 1, vfxHit: 'fireBig' }); Object.assign(NORMALS.S.ca, { vfx: 'fireBig', vfxTrail: 1, vfxHit: 'fireBig' }); // CA：拳に炎（参考図）
// 強度ごとの OD（SP＋中）
for (const k of ['sbL', 'sbM', 'sbH']) SPECIALS.S[k].odKey = 'sbOD';
for (const k of ['fkL', 'fkM', 'fkH']) SPECIALS.S[k].odKey = 'fkOD';
SPECIALS.S.hadou = SPECIALS.S.sbM; SPECIALS.S.dp = SPECIALS.S.upL; SPECIALS.S.tatsu = SPECIALS.S.av; // 前の名前（CPU・トレーニングの相手が使う）
for (const T of [SPECIALS.S]) for (const k in T) { const d = T[k]; if (!d.id) d.id = k; if (d.proj && !d.proj.box) d.proj.box = { spawn: .5, w: .3, y0: .45, y1: .75 }; }
/* キャラごとの技一式（キット）。ファイターは this.kit（entry.kit で選ぶ。なければルーク）。sf.js の処理・CPU（cpu_s.js）はキットの N（通常技）・S（必殺技）を見る */
const KITS = { luke: { id: 'luke', name: 'ルーク', N: NORMALS.S, S: SPECIALS.S } };
const kitOf = e => KITS[(e && e.kit) || 'luke'] || KITS.luke;
const SF_SP_ALIAS = { hadou: 'sbM', dp: 'upL', tatsu: 'av', gunflame: 'sbM' };
/* クラシックの入力（技表の表示） */
const SF_CMD_C = { '5LP': '弱P', '5LK': '弱K', '5MP': '中P', '5MK': '中K', '5HP': '強P', '5HK': '強K', '2LP': '↓弱P', '2LK': '↓弱K', '2MP': '↓中P', '2MK': '↓中K', '2HP': '↓強P', '2HK': '↓強K',
  '6MP': '→中P', '4HP': '←強P', '4HK': '←強K', '6HP': '→強P', 'j.LP': 'ジャンプ中に弱P', 'j.LK': 'ジャンプ中に弱K', 'j.MP': 'ジャンプ中に中P', 'j.MK': 'ジャンプ中に中K', 'j.HP': 'ジャンプ中に強P', 'j.HK': 'ジャンプ中に強K',
  '5LP~MP': '弱P→中P', '5LP~MP~HP': '→強P', '5MP~MP': '中P→中P', '5MP~MP~MP': '→中P', '5MP~MP~MP~MP': '→中P', '2MK~2HP': '↓中K→↓強P', '6HP~HP': '→強P→強P',
  sbL: '↓↘→＋P', fkL: '↓↙←＋P', fkLh: 'P を押したまま', fkLp: '溜めて 18〜20F で離す', upL: '→↓↘＋P', av: '↓↘→＋K', nc: 'アベンジャー中に P', im: 'アベンジャー中に K', avOD: '↓↘→＋KK',
  sbOD: '↓↘→＋PP', fatal: 'OD サンドブラストのあと P', fkOD: '↓↙←＋PP', ddt: 'OD フラッシュナックルが当たったら P', upOD: '→↓↘＋PP', slam: 'OD アッパーが当たったら P', afk: '垂直・前ジャンプ中に ↓↙←＋P', afkOD: 'ジャンプ中に ↓↙←＋PP',
  sa1: '↓↘→↓↘→＋P（ゲージ1）', sa2: '↓↙←↓↙←＋P（ゲージ2）', sa3: '↓↘→↓↘→＋K（ゲージ3）', ca: '体力25%以下で SA3' };
/* 技表（説明書・技の一覧）に並べる順 */
const SF_LIST = {
  normalC: [['5HK', '強K（クラシックだけ）']],
  normal: [['5LP', '弱'], ['5LK', '←＋弱'], ['2LP', '↓＋弱'], ['2LK', '↘＋弱（下段）'], ['5MP', '中'], ['5MK', '←＋中'], ['2MP', '↘・↙＋中'], ['2MK', '↓＋中（下段）'], ['5HP', '強'], ['2HP', '↓＋強（対空）'], ['2HK', '↘＋強（下段・ダウン）'],
    ['6MP', '→＋中（中段）'], ['4HP', '←＋強'], ['4HK', '↙＋強'], ['6HP', '→＋強'], ['j.LK', 'ジャンプ中に弱'], ['j.LP', 'ジャンプ中に↓＋弱'], ['j.MK', 'ジャンプ中に中'], ['j.MP', 'ジャンプ中に↓＋中'], ['j.HP', 'ジャンプ中に強'], ['j.HK', 'ジャンプ中に↓＋強']],
  tc: [['5LP~MP', '弱→弱（または中）'], ['5LP~MP~HP', 'さらに弱（または強）'], ['5MP~MP', '中→中'], ['5MP~MP~MP', '→中'], ['5MP~MP~MP~MP', '→中'], ['2MK~2HP', '↓＋中→↓＋中（または↓＋強）'], ['6HP~HP', '→＋強→強']],
  sp: [['sbL', 'SP（中）／↓↘→＋弱・中・強'], ['sbM', ''], ['sbH', ''], ['sbOD', 'SP＋中（ドライブ2）'], ['fatal', 'OD サンドブラストのあと SP（ドライブ1）'],
    ['fkL', '←＋SP（中）／↓↙←＋弱・中・強'], ['fkM', ''], ['fkH', ''], ['fkLh', 'ボタンを押したまま'], ['fkMh', ''], ['fkHh', ''], ['fkLp', '溜めて 18〜20F で離す'], ['fkMp', ''], ['fkHp', ''], ['fkOD', '←＋SP＋中（ドライブ2）'], ['ddt', 'OD フラッシュナックルが当たったら SP（ドライブ1）'],
    ['upL', '→＋SP（弱）／→↓↘＋弱・中・強'], ['upM', ''], ['upH', ''], ['upOD', '→＋SP＋中（ドライブ2）'], ['slam', 'OD アッパーが当たったら SP（ドライブ1）'],
    ['av', '↓＋SP ／ ↓↘→＋SP'], ['nc', 'アベンジャー中に攻撃'], ['im', 'アベンジャー中に↓＋攻撃'], ['avOD', '↓＋SP＋中（ドライブ2・アーマー1発）'], ['ncOD', ''], ['imOD', ''], ['afk', '垂直・前ジャンプ中に SP（押したままで溜め）'], ['afkOD', 'ジャンプ中に SP＋中']],
  sa: [['sa1', 'SP＋強 ／ ↓↘→↓↘→＋攻撃（ゲージ1）'], ['sa2', '←＋SP＋強 ／ ↓↙←↓↙←＋攻撃（ゲージ2）'], ['sa3', '↓＋SP＋強 ／ ↓↘→↓↘→＋SP（ゲージ3）'], ['ca', '体力25%以下で SA3']],
};

Object.assign(Fighter.prototype, {
  sfReset() { this.drive = SF_DRIVE; this.burnout = false; this.drBonus = 0; },
  spendDrive(n) { if (this.burnout || this.drive < n - 1e-6) return false; this.drive -= n; this.st.drive += n; if (n >= 1 && FX && FX.cost) FX.cost(this, n); if (this.drive <= .001) this.goBurnout(); return true; },
  hurtDrive(n) { if (this.burnout) return; this.drive = Math.max(0, this.drive - n); if (this.drive <= .001) this.goBurnout(); },
  goBurnout() { this.drive = 0; this.burnout = true; this.st.out++; FX && FX.pop(this, 'バーンアウト'); },
  addSA(n) { this.sa = Math.min(SF_SA, (this.sa || 0) + n); },
  /* 入力の読み替え（モダン）：4つのボタン＝弱・中・強・SP。SP＋方向＝必殺技、SP＋中＝OD、SP＋強＝スーパーアーツ（方向で1〜3） */
  sfInput(inp, fwd, back) {
    if (inp._hum && typeof CLS === 'function' && CLS()) return this.sfInputC(inp, fwd, back);
    const sp = inp.K, H = inp.LK, M = inp.HP, nd = inp.d ? (fwd ? 3 : back ? 1 : 2) : fwd ? 6 : back ? 4 : 5; inp.nd = nd;
    inp.btn = inp.P ? 'L' : M ? 'M' : H ? 'H' : ''; inp.fwd = !!fwd; inp.spB = sp ? 1 : 0;
    if (sp && H) { inp.X = nd >= 4 ? (nd === 4 ? 2 : 1) : 3; inp.btn = ''; }
    else if (inp.X && typeof inp.X !== 'number') inp.X = 0;
    else if (inp.X === 1 && !inp.Xlv) inp.X = inp.d ? 3 : 1; // CPU（X＝1）：↓ なら SA3
    if (!(sp && H) && sp && !inp.SP) { inp.SP = this.sfSpDir(nd); inp.SPbtn = 1; if (M) { inp.OD = 1; inp.btn = ''; } }
    inp.held = inp.held || {};
    inp.P = inp.btn ? 1 : 0; inp.K = 0; inp.HP = inp.LK = 0; inp.S = 0;
  },
  /* クラシック（6ボタン：c1〜c3＝弱中強P、c4〜c6＝弱中強K）。同じ種類の2つ押しは OD。技名の入力は元ネタのクラシックどおり（236P・214P・623P・236K、SA は 236236P／214214P／236236K） */
  sfInputC(inp, fwd, back) {
    const nd = inp.d ? (fwd ? 3 : back ? 1 : 2) : inp.u ? (fwd ? 9 : back ? 7 : 8) : fwd ? 6 : back ? 4 : 5, CK = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
    const on = CK.filter(k => inp[k]), ps = on.filter(k => k <= 'c3'), ks = on.filter(k => k >= 'c4');
    inp.nd = nd > 6 ? nd - 3 : nd; inp.cls = 1; inp.fwd = !!fwd; inp.spB = 0; inp.X = 0; inp.SP = 0; inp.SPbtn = 0; inp.held = inp.held || {};
    const use = ps.length >= ks.length ? ps : ks, top = use[use.length - 1];
    inp.kind = top ? (top <= 'c3' ? 'P' : 'K') : ''; inp.btn = top ? 'LMH'[(+top[1] - 1) % 3] : ''; inp.rawBtn = top || ''; inp.OD = use.length >= 2 ? 1 : 0; inp._cl = on;
    inp.P = inp.btn ? 1 : 0; inp.K = 0; inp.HP = inp.LK = 0; inp.S = 0;
  },
  sfSpDir(nd) { if (this.kit.spDir) return this.kit.spDir(this, nd); if (this.motion([2, 3, 6])) return 'av'; if (this.motion([6, 2, 3])) return 'upM'; if (this.motion([2, 1, 4])) return 'fkM'; return nd === 6 ? 'upL' : nd === 4 ? 'fkM' : nd <= 3 ? 'av' : 'sbM'; },
  /* 通常技を選ぶ（方向＋ボタン） */
  sfPick(inp, air) {
    if (inp.cls) { const b = inp.btn || 'L', k = inp.kind || 'P', nd = inp.nd || 5, NM = this.kit.N;
      if (air) return NM['j.' + b + k];
      if (nd <= 3) return NM['2' + b + k];
      const cmd = { '6MP': '6MP', '6HP': '6HP', '6MK': '6MK', '4HP': '4HP', '4HK': '4HK' }[nd + b + k]; return (cmd && NM[cmd]) || NM['5' + b + k]; } // その技がないキャラは同じボタンの立ち技
    const b = inp.btn || 'L', nd = inp.nd || 5, KP = this.kit.pick, T = (KP && KP[(air ? 'j' : '') + b]) || SF_PICK[(air ? 'j' : '') + b] || SF_PICK.L; const k = air ? T[nd <= 3 ? 2 : 5] : T[nd] || T[5]; return this.kit.N[k] || this.kit.N[T[5]]; }, // kit.pick：キャラごとの方向＋ボタン
  /* 必殺技を選ぶ：コマンド（弱・中・強）か SP ボタン（方向）。OD は SP＋中、またはコマンドの技を出した直後3F以内に中を重ねる */
  sfSpecial(inp) {
    const SP = this.kit.S, air = !this.grounded; let k = null, btnSP = false;
    if (typeof inp.SP === 'string') { k = SF_SP_ALIAS[inp.SP] || inp.SP; if (this.kit.alias && this.kit.alias[k]) k = this.kit.alias[k]; btnSP = !!inp.SPbtn; }
    if (this.kit.cmd) { if (!k) k = this.kit.cmd(this, inp); }
    else if (!k && inp.btn && inp.kind === 'K') { if (this.motion([2, 3, 6])) k = 'av'; } // クラシック：236K＝アベンジャー
    else if (!k && inp.btn) { const s = { L: 'L', M: 'M', H: 'H' }[inp.btn];
      if (this.motion([6, 2, 3])) k = 'up' + s; else if (this.motion([2, 3, 6])) k = 'sb' + s; else if (this.motion([2, 1, 4])) k = 'fk' + s; }
    if (!k || !SP[k]) return null;
    if (air && this.kit.air) { k = this.kit.air(this, k); if (!k) return null; }
    else if (air) { const ok = this.state === 'jump' || (this.state === 'attack' && this.atk && this.atk.def.air && !this.atk.def.sp); if (!/^fk|^afk/.test(k) || !ok || this.pj < 0) return null; k = 'afk'; }
    else if (k === 'afk') k = 'fkM';
    if (inp.OD && SP[k].odKey) { k = SP[k].odKey; }
    const d = SP[k]; if (d.ex && !this.spendDrive(d.cost || 2)) return null;
    if (d.proj && FX && FX.hasProj(this)) return null;
    this.lastSpBtn = btnSP; this._holdKey = btnSP ? 'K' : inp.rawBtn || 'P'; this._byBtn = btnSP ? 'SP' : inp.btn; this._byKind = inp.kind || ''; return d;
  },
  /* 毎フレームの S 専用処理。true を返すとこのフレームの残りの処理をしない */
  sfPre(inp, opp, canAct) {
    if (this.kdLeft > 0) this.kdLeft--;
    if (!canAct) return false;
    const NM = this.kit.N, f = this.facing;
    if (this.ppT > 0) this.ppT--;
    if (this.white > 0 && this.state !== 'hit' && this.state !== 'down') { this.whiteT = (this.whiteT || 0) + 1; if (this.whiteT > 90) { const r = Math.min(this.white, .15); this.hp = Math.min(100, this.hp + r); this.white -= r; } } // 白い回復分は1.5秒たつと戻る
    // ドライブの回復（バーンアウト中は約12秒で満タンになって復帰）
    if (this.burnout) { this.drive = Math.min(SF_DRIVE, this.drive + SF_DRIVE / 720); if (this.drive >= SF_DRIVE) { this.burnout = false; FX && FX.pop(this, '復活'); } }
    else if (this.state !== 'parry' && this.state !== 'drush') this.drive = Math.min(SF_DRIVE, this.drive + .004);
    // ドライブパリィ（押している間。押した直後2Fはパーフェクトパリィ）
    if (this.state === 'parry') {
      if (this.pst > 0) { this.pst--; this.vx *= .82; if (this.pst <= 0 && !inp.PR) { this.state = 'idle'; this.sf = 0; } return true; } // パリィの硬直（ガード硬直と同じ。抜けられない・ラッシュも出せない）
      this.vx = 0; this.hurtDrive(.012);
      if (inp.dashF && this.spendDrive(1)) { this.startRush(); return true; }
      if ((!inp.PR && this.sf >= 6) || this.burnout) { this.state = 'idle'; this.sf = 0; }
      return true;
    }
    if (this.state === 'drush') { // ドライブラッシュ：18F 前に滑る。そのあいだに攻撃すると、その技の硬直差が＋4
      this.vx = 5.4 * f; if (this.sf % 3 === 0 && FX) FX.rush(this); if (this.sf >= 18) { this.state = 'idle'; this.vx = 0; }
      if (inp.P || inp.K || inp.SP || inp.T || inp.X) { this.state = 'idle'; this.drBonus = 4; }
      return false;
    }
    // ドライブリバーサル（ガード中にドライブインパクトボタン・ドライブ2本）
    if (this.state === 'block' && this.grounded && inp.RC && this.hp > 0 && this.spendDrive(2)) { inp.RC = 0; this.startAtk(NM.rev); FX && FX.pop(this, 'ドライブリバーサル'); return true; }
    if (this.free() && this.grounded) {
      if (inp.PRe && !this.burnout && this.drive >= .5) { inp.PRe = 0; this.facing = Math.sign(opp.x - this.x) || f; this.spendDrive(.5); this.state = 'parry'; this.sf = 0; this.vx = 0; return true; }
      if (inp.RC && this.spendDrive(1)) { inp.RC = 0; this.st.di++; this.facing = Math.sign(opp.x - this.x) || f; this.startAtk(NM.di); FX && FX.di(this); return true; }
      if (inp.AS && inp.btn && !inp.cls) { const r = (this.kit.assist || AS_ROUTE)[(inp.d ? 'd' : '') + inp.btn]; inp.P = inp.K = 0; this.facing = Math.sign(opp.x - this.x) || f; this.startAtk(NM[r[0]], { assist: true }); this.atk.asR = r; this.atk.asI = 0; return true; }
      const lv = inp.X || this.sfSaCmd(inp); if (lv) { inp.X = 0; this.facing = Math.sign(opp.x - this.x) || f; if (this.trySA(lv)) return true; }
    }
    return false;
  },
  /* スーパーアーツのコマンド（↓↘→↓↘→＋攻撃＝SA1、↓↙←↓↙←＋攻撃＝SA2、↓↘→↓↘→＋SP＝SA3） */
  sfSaCmd(inp) {
    if (!inp.btn && !inp.spB) return 0;
    const k3 = inp.cls ? inp.kind === 'K' : inp.spB; // クラシック：236236K＝SA3、236236P＝SA1、214214P＝SA2
    if (this.motion([2, 3, 6, 2, 3, 6], 30)) return k3 ? 3 : 1;
    if (inp.btn && !(inp.cls && inp.kind === 'K') && this.motion([2, 1, 4, 2, 1, 4], 30)) return 2;
    return 0;
  },
  startRush() { this.st.dr++; this.state = 'drush'; this.sf = 0; this.vx = 5.4 * this.facing; FX && FX.rush(this); },
  trySA(lv) {
    if ((this.sa || 0) < lv) return false; this.sa -= lv; this.st.sa++;
    const NM = this.kit.N, def = lv === 3 ? (this.hp <= 25 ? NM.ca : NM.sa3) : NM['sa' + lv];
    const fromSp = this.state === 'attack' && this.atk && this.atk.def.sp;
    this.startAtk(def, { super: true }); if (fromSp && lv === 3) this.atk.immed = .1; // SA3 を必殺技からキャンセルすると、その一撃に 10% の即時補正
    FX && FX.superFlash(this, def.name); return true;
  },
  /* キャンセルの規則（公式のキャンセル欄）：C＝必殺技・スーパーアーツ／SA＝スーパーアーツだけ／SA3＝SA3（CA）だけ／SA2＝SA2・SA3 */
  sfSaOk(d, lv) { const c = d.cancel; return c === 'C' || c === 'SA' ? true : c === 'SA3' ? lv === 3 : c === 'SA2' ? lv >= 2 : false; },
  /* 攻撃中の S 専用処理（溜め・OD・派生・ターゲットコンボ・キャンセル・アシスト・ドライブラッシュキャンセル） */
  sfAttack(inp) {
    const a = this.atk, d = a.def, SP = this.kit.S, NM = this.kit.N, fr = a.f + 1; // fr：いまのフレーム番号（出したフレームを1）
    this.sfVfx(a, d);
    // 溜め（フラッシュナックル）：決める時点で押したままなら溜め版へ。溜め版を 18〜20F で離すとジャスト版
    if (d.hold && !a.contact) { const held = this.sfHeld(inp, a); const dec = Math.min(d.hits[0].st - 1, 17); if (!held && a.f < dec) a.rel = true; if (a.f === dec && held && !a.rel) { this.sfSwap(SP[d.hold]); FX && FX.pop(this, '溜め'); } }
    else if (d.pf && !a.contact && !a.relDone) { const held = this.sfHeld(inp, a); if (!held) { a.relDone = true; if (fr >= 18 && fr <= 20) { this.sfSwap(SP[d.pf]); FX && FX.pop(this, 'ジャスト'); } } }
    if (inp.AS && a.asR && a.contact && inp.btn) { // アシスト：決まった順に自動でつなぐ
      const k = a.asR[a.asI + 1]; inp.P = inp.K = 0;
      const nd = k && (SP[k] || NM[k]);
      if (nd && (nd.sp ? !d.nocancel : true)) { const r = a.asR, i = a.asI + 1; this.startAtk(nd, { assist: true }); this.atk.asR = r; this.atk.asI = i; return true; }
    }
    // OD：SP ボタン（またはコマンド）で出した直後3F以内に中を重ねる（SP＋中の同時押しのずれ）。経過したフレームはそのまま
    if (d.sp && !d.ex && d.odKey && a.f <= 3 && (inp.cls ? inp.btn && inp.kind === a.byKind && inp.rawBtn !== a.holdKey : inp.OD || (inp.btn === 'M' && a.byBtn !== 'M')) && !a.contact) { // クラシック：同じ種類のボタンを3F以内に重ねる
      const ex = SP[d.odKey]; if (this.spendDrive(ex.cost || 2)) { const f0 = a.f, ab = a.assist; this.startAtk(ex, { assist: ab }); this.atk.f = Math.min(f0, ex.hits[0] ? ex.hits[0].st - 1 : 3); this.st.ex++; FX && FX.pop(this, 'OD'); inp.P = inp.SP = 0; inp.OD = 0; return true; }
    }
    // SP＋強の同時押しのずれ：SP の技を出した直後3F以内に強を重ねたらスーパーアーツ
    if (d.sp && !d.ex && a.byBtn === 'SP' && a.f <= 3 && inp.X && !a.contact) { const lv = inp.X; inp.X = 0; if (this.trySA(lv)) return true; }
    // 派生（フェイタルショット・DDT・スラムダンク・アベンジャーの派生）
    if (d.follow) { const F = d.follow, any = inp.cls ? inp.btn && (F.key ? inp.kind === 'P' : true) : inp.btn || inp.spB || inp.SP; // クラシックの派生：P（フェイタルショット・DDT・スラムダンク）、アベンジャーは P＝ノーチェイサー・K＝インパラー
      if (any && a.f >= F.from && a.f <= (F.to || d.total) && (!F.needHit || a.hitConfirm)) {
        const nk = F.key || (inp.cls ? (inp.kind === 'K' ? F.D : F.P) : inp.d ? F.D : F.P), nd = SP[nk];
        if (nd && (!nd.cost || this.spendDrive(nd.cost))) { const pc = a.pcHit; this.startAtk(nd, { assist: a.assist }); this.atk.parentPC = pc; inp.P = inp.K = inp.SP = 0; return true; }
      } }
    // スーパーアーツでキャンセル
    const lv = inp.X || (a.contact ? this.sfSaCmd(inp) : 0);
    if (a.contact && lv && !d.sa && this.sfSaOk(d, lv)) { inp.X = 0; if (this.trySA(lv)) return true; }
    // 当たったときだけのキャンセル（弱フラッシュナックル：40F から）
    if (d.hitCancelF && a.hitConfirm && fr >= d.hitCancelF && (inp.btn || inp.SP)) { const nx = this.sfSpecial(inp); if (nx) { this.startAtk(nx, { assist: this.lastSpBtn }); return true; } }
    if (a.contact && !d.sp && !d.sa) {
      // ターゲットコンボ（当たった・ガードされたとき）
      if (d.tc && inp.btn) { const k = inp.cls ? d.tc[(inp.nd <= 3 ? '2' : '') + inp.btn + inp.kind] : d.tc[(inp.nd <= 3 ? '2' : '') + inp.btn] || d.tc[inp.btn]; if (k && NM[k]) { const pc = a.pcHit; this.startAtk(NM[k]); this.atk.parentPC = pc; inp.P = 0; return true; } }
      // 必殺技キャンセル（C の技。2強P は持続1F目に当てたときだけ）
      if (d.cancel === 'C' && (!d.cancelFirstOnly || a.contactF === d.hits[0].st) && (inp.btn || inp.SP)) { const nx = this.sfSpecial(inp); if (nx) { this.startAtk(nx, { assist: this.lastSpBtn }); inp.P = inp.K = inp.SP = 0; return true; } }
      // 連打キャンセル（2弱P・2弱K → 弱の技）
      if (d.rapid && inp.btn === 'L') { const nx = this.sfPick(inp, false); if (nx && ['5LP', '5LK', '2LP', '2LK'].includes(nx.id)) { this.startAtk(nx); inp.P = 0; return true; } }
      // ドライブラッシュキャンセル（C の技・ドライブ3本）
      if (d.cancel === 'C' && inp.PRe && this.spendDrive(3)) { this.atk = null; this.startRush(); return true; }
    }
    // ジャンプ中P（C）→ エアフラッシュナックル
    if (d.air && d.cancel === 'C' && a.contact && !this.airSpUsed && (inp.btn || inp.SP)) { const nx = this.sfSpecial(Object.assign(inp, { SP: inp.SP ? 'afk' : 0 })); if (nx && nx.air) { this.startAtk(nx, { assist: this.lastSpBtn }); this.airSpUsed = true; return true; } }
    return false;
  },
  /* 演出（見た目だけ。判定・フレームは変えない） */
  sfVfx(a, d) {
    if (!FX || !FX.luke) return; const f = this.facing, h0 = d.hits[0], p0 = d.proj || (d.projs && d.projs[0]), st = p0 ? p0.at : h0 ? h0.st : -1;
    const reach = h0 && h0.box ? Math.min(h0.box[1], 1.6) * .8 : .5, hy = h0 && h0.box ? (h0.box[2] + h0.box[3]) / 2 : .65, yy = (d.boxAbs ? 0 : this.y) + hy * BODY;
    if (d.vfx && a.f + 1 === st + 1 && a.vfxAt !== d) { a.vfxAt = d; FX.luke(d.vfx, this.x + f * reach * BODY, yy, d.sa ? 1.3 : d.ex ? 1.15 : 1, f); }
    if (d.vfxEach && d.hits.some((h, i) => i > 0 && a.f === h.st)) FX.luke('blast', this.x + f * .9 * BODY, this.y + .65 * BODY, 1, f);
    if (d.vfxCharge && a.f % 6 === 0 && a.f < st) FX.luke('charge', this.x + f * .3 * BODY, this.y + .8 * BODY, .8, f);
    if (d.vfxTrail && a.f % 4 === 0 && a.f >= st - 4 && a.f < st + (h0 ? h0.act : 0) + 2) FX.luke('charge', this.x, this.y + .6 * BODY, 1, f);
    if (d.vfxRun && a.f % 6 === 3 && this.grounded) FX.luke('dust', this.x - f * .2 * BODY, 0, .8, f);
  },
  sfHeld(inp, a) { const h = inp.held; if (!h) return !!this.cpuHold; return !!h[a.holdKey || 'K']; },
  sfSwap(nd) { const a = this.atk; a.def = nd; a.done = []; if (nd.invuln) this.inv = Math.max(this.inv, nd.invuln); FX && FX.moveName(this, nd.name); },
});
/* 部分的な無敵（技のフレーム番号で）：strike＝打撃（SA1）・air＝空中の打撃（ライジングアッパー）・low＝下段（5強Kの足元・アッパーの空中）・throw＝投げ */
function sfInv(d, kind) {
  if (MODE !== 'S' || d.state !== 'attack' || !d.atk) return false; const D = d.atk.def, fr = d.atk.f + 1, inW = w => w && fr >= w[0] && fr <= w[1];
  if (kind === 'strike') return inW(D.sInv);
  if (kind === 'air') return inW(D.airInv);
  if (kind === 'low') return inW(D.footInv) || inW(D.airborne);
  if (kind === 'throw') return inW(D.sInv) || inW(D.airborne);
  return false;
}
/* 当たったあと（S）：ダウン・空中追撃。true を返すと game.js の landHit はこの結果を使う。
   ダウン：相手を浮かせ（air フレームで着地）、起き上がって動けるまでを「当てた側の残り＋KD の値」にする（fighter.js の land で残りを入れる） */
const SF_FALL_G = 13; // 食らいの浮きの重力（fighter.js の物理と同じ）
function sfHitResult(a, d, h, o, counter, punish, dir, remain, dAir) {
  const at = a.atk && a.state === 'attack' ? a.atk : null, proj = o && o.proj; let kd = null;
  if (punish && h.pcKD) kd = h.pcKD;
  else if ((counter || punish) && h.kdCH) kd = h.kdCH;
  else if (h.pcKD2 && at && at.parentPC) kd = h.pcKD2;
  else if (h.pcParentHs && at && at.parentPC && !dAir) { d.state = 'hit'; d.air = false; d.stun = h.pcParentHs; d.vx = dir * .5; hitstop = 10; return true; } // ダブルインパクト：1段目がパニッシュカウンターなら2段目は地上のけぞり
  else if (h.down) kd = { kd: h.kd != null ? h.kd : 30, hkd: h.hkd, air: h.airF };
  else if (dAir && (h.airKD || d.jugOn || proj || (o && (o.sp || o.super)))) kd = { kd: h.kd != null ? h.kd : 30, air: 22 };
  if (!kd && punish && h.pcAdv && !dAir) { d.state = 'hit'; d.air = false; d.stun = h.pcAdv + remain; d.vx = dir * .4; hitstop = 10; FX && FX.pop(d, 'よろけ'); return true; } // アウトローキック：パニッシュカウンターで +17
  if (!kd) return false;
  const air = kd.air || h.airF || 22;
  d.state = 'hit'; d.air = true; d.airReset = false; d.y = Math.max(d.y, .02); d.vy = Math.max(dAir ? d.vy : 0, SF_FALL_G * air / 120); d.vx = dir * (h.pushH != null ? Math.max(.8, h.pushH * BODY * 4) : 1.0);
  d.stun = 999; d.kdLeft = remain + (kd.kd || 0); d.kdAdv = kd.kd; d.hkd = !!kd.hkd;
  d.jug = d.jugOn ? (d.jug || 0) + (h.ja || 0) : Math.max(1, h.js || 1); d.jugOn = true;
  hitstop = Math.max(hitstop, 8); shake = Math.max(shake, .06);
  return true;
}

/* 当たったときの演出（見た目だけ） */
function sfHitVfx(a, d, h, o) {
  if (!FX || !FX.luke) return; const D = a.atk && a.state === 'attack' ? a.atk.def : null, last = D && D.hits[D.hits.length - 1] === h;
  if (D && D.vfxHit && (last || !D.vfxEach)) FX.luke(D.vfxHit, d.x, d.y + .6 * BODY, D.sa ? 1.4 : 1.1, a.facing);
  else if (o && o.proj && h.big) FX.luke('fireBig', d.x, d.y + .6 * BODY, 1, a.facing);
}
