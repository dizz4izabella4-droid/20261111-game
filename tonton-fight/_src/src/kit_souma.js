/* ===== S の4人目：ソウマ（2026-12-12、オリジナル）=====
   「溜め」で必殺技を出す、待ち・守りのキャラ。歩きはルークの 0.95 倍、中・強の通常技が長い。
   名前・技・数値はこの作品のオリジナル（元ネタのキャラの名前・技は使わない）。仕組み（ドライブ・OD・SA）はルークと同じ。
   - 溜め：後ろ（または↓）を 40F 押し続けてから離すと、10F の間「溜まった」まま（fighter.js の recordDir・charged）
   - 衝波（←溜め→＋P）：飛び道具。弱は遅く、強は速い。出たあとの隙が小さい
   - 月輪蹴り（↓溜め↑＋K）：対空。弱は出だしが空中の技に無敵、OD は出だしが完全無敵。ジャンプの出だし（4F）から出せる
   - モダンは溜めなし（SP＝中衝波、→＋SP＝弱月輪蹴り、↓＋SP＝弱衝波、←＋SP＝強衝波）
   技の作り方（LK・LJ）は sf.js と同じ。kit の項目は kit_bold.js の説明を見る */
const SOUMA = (() => {
  const N = {
    /* ---- 通常技（中・強が長い）---- */
    '5LP': LK('立ち弱P', 'jab', 4, 3, 10, 3, -1, 300, 'high', 1.3, Y.p, [250, 500, 2000, 300], { cancel: 'C', st: 20, rapid: true }),
    '5LK': LK('立ち弱K', 'fkick', 5, 3, 12, 2, -3, 300, 'high', 1.5, Y.k, [250, 500, 2000, 300], { cancel: 'C', st: 20 }),
    '5MP': LK('立ち中P', 'cross', 6, 3, 15, 5, -1, 600, 'high', 1.55, Y.p, [1500, 3000, 4000, 500], { cancel: 'C', tc: { H: '5MP~HK', HK: '5MP~HK' } }),
    '5MK': LK('立ち中K', 'fkick', 9, 3, 18, 2, -3, 700, 'high', 1.95, Y.k, [2000, 4000, 6000, 600], {}),
    '5HP': LK('立ち強P', 'cross', 10, 4, 21, 3, -4, 900, 'high', 1.7, Y.p, [2000, 5000, 8000, 1000], { cancel: 'C' }),
    '5HK': LK('立ち強K（足刀）', 'hkick', 12, 3, 21, 2, -5, 1000, 'high', 2.05, [.5, 1.0], [3000, 6000, 10000, 1000], { airKD: 1, pcKD: { kd: 40 }, j: [1, 1, 0] }),
    '2LP': LK('しゃがみ弱P', 'cpunch', 4, 2, 9, 3, -1, 250, 'high', 1.1, Y.cp, [250, 500, 2000, 300], { cancel: 'C', st: 20, rapid: true, crouch: true }),
    '2LK': LK('しゃがみ弱K', 'ckick', 5, 2, 11, 1, -2, 250, 'low', 1.25, Y.lo, [250, 500, 2000, 300], { cancel: 'C', st: 20, crouch: true }),
    '2MP': LK('しゃがみ中P', 'cpunch', 6, 3, 13, 4, -1, 600, 'high', 1.3, Y.cp, [1500, 3000, 4000, 500], { cancel: 'C', st: 15, crouch: true }),
    '2MK': LK('しゃがみ中K', 'ckick', 8, 3, 18, -1, -6, 550, 'low', 1.7, Y.lo, [1000, 2000, 4000, 600], { cancel: 'C', st: 20, crouch: true }),
    '2HP': LK('しゃがみ強P（対空）', 'upper', 8, 5, 24, 1, -13, 900, 'high', 1.0, Y.aa, [2000, 5000, 8000, 1000], { cancel: 'C', cancelFirstOnly: true, cs: 15, crouch: true }),
    '2HK': LK('しゃがみ強K（足払い）', 'sweep', 10, 3, 25, { kd: 34, air: 12 }, -12, 900, 'low', 1.95, [0, .16], [3000, 4000, 10000, 1000], { crouch: true, pcKD: { kd: 42, hkd: true, air: 12 }, j: [1, 1, 2] }),
    /* ---- 特殊技・ターゲットコンボ ---- */
    '6MK': LK('踵落とし（中段）', 'hkick', 18, 3, 17, 1, -3, 650, 'over', 1.4, Y.oh, [1500, 2500, 5000, 500], { airKD: 1, j: [1, 1, 4] }),
    '5MP~HK': LK('旋風二連（2段目）', 'hkick', 11, 3, 23, { kd: 26 }, -10, 800, 'high', 1.8, [.5, 1.05], [1000, 2000, 6000, 600], { cancel: 'C', cs: 20, j: [1, 1, 0] }),
    /* ---- ジャンプ攻撃 ---- */
    'j.LP': LJ('ジャンプ弱P', 'jpunch', 4, 6, 12, 8, 300, 1.0, Y.jp, [500, 1500, 2000, 300]),
    'j.LK': LJ('ジャンプ弱K', 'jkick', 5, 7, 13, 9, 300, .75, Y.jk, [500, 1500, 2000, 300], { x0: -.1 }),
    'j.MP': LJ('ジャンプ中P', 'jpunch', 7, 5, 15, 11, 650, 1.05, Y.jp, [1000, 3000, 4000, 500], { cancel: 'C', airKD: 1, j: [1, 10, 4] }),
    'j.MK': LJ('ジャンプ中K', 'jkick', 7, 6, 16, 12, 650, 1.2, Y.jk, [1000, 2500, 4000, 500]),
    'j.HP': LJ('ジャンプ強P', 'jpunch', 9, 5, 19, 15, 850, 1.0, Y.jp, [2000, 4000, 5000, 1000], { j: [1, 0, 0] }),
    'j.HK': LJ('ジャンプ強K', 'jkick', 8, 6, 18, 14, 850, 1.15, [-.2, .2], [2000, 4000, 5000, 1000], { x0: -.1, j: [1, 0, 0] }),
    /* ---- スーパーアーツ ---- */
    // SA1 衝波烈閃：前へ長く届く気の一撃。1〜9F 打撃と投げに無敵
    sa1: LK('SA1 衝波烈閃', 'cross', 10, 6, 42, { kd: 24 }, -18, 2000, 'high', 3.0, [.45, .9], [0, 5000, 10000, 0], { sa: 1, sInv: [1, 9], minDmg: .3, j: [99, 0, 99] }),
    // SA2 満月蹴り：大きな宙返り蹴り。1〜8F 完全無敵（対空・切り返し）
    sa2: LK('SA2 満月蹴り', 'upper', 6, 7, 52, { kd: 12 }, -34, 2800, 'high', 1.15, [.3, 1.6], [0, 5000, 10000, 0], { sa: 2, invuln: 8, minDmg: .4, j: [99, 0, 99] }),
    // SA3 天衝ノ型：遠くから踏み込む連撃。1〜12F 完全無敵
    sa3: LK('SA3 天衝ノ型', 'fkick', 9, 4, 86, { kd: 18, hkd: true }, -40, 4000, 'high', 1.7, [.2, 1.0], [0, 7500, 15000, 0], { sa: 3, invuln: 12, minDmg: .5, j: [99, 0, 99], rush: { until: 24, dist: 2.1 * SF_K } }),
    ca: LK('CA 天衝ノ型', 'fkick', 9, 4, 86, { kd: 18, hkd: true }, -40, 4500, 'high', 1.7, [.2, 1.0], [0, 10000, 20000, 0], { sa: 3, ca: true, invuln: 12, minDmg: .5, j: [99, 0, 99], rush: { until: 24, dist: 2.1 * SF_K } }),
    di: NORMALS.S.di, rev: NORMALS.S.rev,
  };
  Object.assign(N, { L: N['5LP'], dL: N['2LP'], M: N['5MP'], dM: N['2MK'], H: N['5HP'], dH: N['2HK'], fM: N['6MK'], jL: N['j.LK'], jM: N['j.MP'], jH: N['j.HP'] });
  // 衝波：全体 44F（ルークのサンドブラストより3F短い）。adv・blk は当たった・ガードされたときの硬直差
  const T = 44;
  const SW = (key, name, F, life, frac, adv, blk, o, po) => Object.assign({ name, pose: 'cross', sp: true, key, total: T, hits: [], anim: { st: F - 1, act: life }, limb: [.15, .45], limbY: [.45, .75], cancel: 'SA3', odKey: 'swOD',
    proj: Object.assign({ at: F - 1, speed: frac * 3.1 * BODY / life * 60, life, name, dmg: 6, h: 'high', hs: adv + T - (F - 1), bs: blk + T - (F - 1), pushH: .20, pushB: .20, box: { spawn: .35, w: .30, y0: .50, y1: .82 },
      dg: .1, ddmg: .3, pcd: .2, sag: .06, kdCH: { kd: 30, air: 28 }, js: 1, ja: 1, jl: 5 }, po || {}) }, o || {});
  const GR = (key, name, F, act, rec, kd, blk, dmg, o) => LK(name, 'upper', F, act, rec, { kd }, blk, dmg, 'high', 1.2, [.40, 1.8], [2000, 4000, 5000, 800], Object.assign({ sp: true, key, cancel: 'SA3', boxAbs: true, odKey: 'grOD', j: [1, 1, 5] }, o || {}));
  const S = {
    // 衝波（←溜め→＋P）：弱は遅い弾（後ろを歩いてついていける）、強は速い弾
    swL: SW('swL', '弱 衝波', 12, 14, .95, 1, -5),
    swM: SW('swM', '中 衝波', 12, 10, .95, 1, -5),
    swH: SW('swH', '強 衝波', 12, 7, .95, 1, -5),
    swOD: SW('swOD', 'OD 衝波', 10, 6, 1.0, 4, 0, { ex: true, odKey: null, cancel: 'SA2' }, { dmg: 9, hs: 30, down: true, kd: 34, airF: 30 }),
    // 月輪蹴り（↓溜め↑＋K）：対空
    grL: GR('grL', '弱 月輪蹴り', 5, 8, 31, 26, -27, 1000, { airInv: [1, 10], airborne: [8, 32] }),
    grM: GR('grM', '中 月輪蹴り', 6, 8, 33, 28, -29, 1200, { airborne: [8, 35] }),
    grH: GR('grH', '強 月輪蹴り', 8, 9, 35, 29, -31, 1400, { airborne: [9, 38] }),
    grOD: GR('grOD', 'OD 月輪蹴り', 5, 9, 42, 31, -35, 1400, { ex: true, invuln: 9, airborne: [7, 42], odKey: null, cancel: 'SA2' }),
  };
  for (const Tb of [N, S]) for (const k in Tb) { const d = Tb[k]; if (!d.id) d.id = k; }
  for (const k of ['swL', 'swM', 'swH']) S[k].vfx = 'blast'; S.swOD.vfx = 'fire';
  for (const k of ['grL', 'grM', 'grH']) S[k].vfx = 'rise'; S.grOD.vfx = 'pillar';
  Object.assign(N.sa1, { vfx: 'blast', vfxHit: 'smash' }); Object.assign(N.sa2, { vfx: 'pillar' }); Object.assign(N.sa3, { vfx: 'fire' }); Object.assign(N.ca, { vfx: 'fireBig' });
  const fwdNow = f => { const v = f.hist[f.hist.length - 1]; return v === 6 || v === 3 || v === 9; };
  const upNow = f => { const v = f.hist[f.hist.length - 1]; return v === 7 || v === 8 || v === 9; };
  return {
    id: 'souma', name: 'ソウマ', sub: '溜め・守り', N, S, walk: .95, upCharge: true,
    // CPU・トレーニングの相手・レッスンが使うルークの技の名前を、ソウマの技に読み替える（CPU は溜めなしで出す）
    alias: { fkL: 'grL', fkM: 'grM', fkH: 'grH', sbL: 'swL', sbM: 'swM', sbH: 'swH', upL: 'grL', upM: 'grM', upH: 'grH', av: 'swM' },
    // モダンの通常技（方向＋ボタン）：→＋中＝踵落とし（中段）、→・←＋強＝立ち強K（足刀）
    pick: { M: { 5: '5MP', 6: '6MK', 4: '5MK', 2: '2MK', 1: '2MP', 3: '2MP' }, H: { 5: '5HP', 6: '5HK', 4: '5HK', 2: '2HP', 3: '2HK', 1: '2HK' } },
    // アシスト（モダン）：連打でつなぐ順
    assist: { L: ['2LP', '2LP', 'swL'], dL: ['2LP', '2LP', 'swL'], M: ['5MP', '5MP~HK'], dM: ['2MK', 'swM'], H: ['5HP', 'grH'], dH: ['2HP', 'grM'] },
    // モダン：SP＝中衝波、→＋SP＝弱月輪蹴り、↓＋SP＝弱衝波、←＋SP＝強衝波（溜めはいらない）
    spDir(f, nd) { return nd === 6 ? 'grL' : nd === 4 ? 'swH' : nd <= 3 ? 'swL' : 'swM'; },
    // クラシック：溜め（後ろ→前＋P＝衝波、↓→↑＋K＝月輪蹴り）
    cmd(f, inp) {
      if (!inp.btn) return null; const s = inp.btn;
      if (inp.kind === 'K' && f.charged('D') && upNow(f)) { f.chD = f.chDk = 0; return 'gr' + s; }
      if (inp.kind !== 'K' && f.charged('B') && fwdNow(f)) { f.chB = f.chBk = 0; return 'sw' + s; }
      return null;
    },
    air() { return null; }, // 空中の必殺技はない
    cmdC: { '5LP': '弱P', '5LK': '弱K', '5MP': '中P', '5MK': '中K', '5HP': '強P', '5HK': '強K', '2LP': '↓弱P', '2LK': '↓弱K', '2MP': '↓中P', '2MK': '↓中K', '2HP': '↓強P', '2HK': '↓強K', '6MK': '→中K', '5MP~HK': '中P→強K',
      'j.LP': 'ジャンプ中に弱P', 'j.LK': 'ジャンプ中に弱K', 'j.MP': 'ジャンプ中に中P', 'j.MK': 'ジャンプ中に中K', 'j.HP': 'ジャンプ中に強P', 'j.HK': 'ジャンプ中に強K',
      swL: '←溜め→＋P', swOD: '←溜め→＋PP', grL: '↓溜め↑＋K', grOD: '↓溜め↑＋KK',
      sa1: '↓↘→↓↘→＋P（ゲージ1）', sa2: '↓↙←↓↙←＋P（ゲージ2）', sa3: '↓↘→↓↘→＋K（ゲージ3）', ca: '体力25%以下で SA3' },
    list: {
      normal: [['5LP', '弱'], ['5LK', '←＋弱'], ['2LP', '↓＋弱'], ['2LK', '↘＋弱（下段）'], ['5MP', '中'], ['5MK', '←＋中'], ['2MP', '↘・↙＋中'], ['2MK', '↓＋中（下段）'], ['5HP', '強'], ['5HK', '→・←＋強'], ['2HP', '↓＋強（対空）'], ['2HK', '↘＋強（下段）'],
        ['6MK', '→＋中（中段）'], ['j.LK', 'ジャンプ中に弱'], ['j.LP', 'ジャンプ中に↓＋弱'], ['j.MK', 'ジャンプ中に中'], ['j.MP', 'ジャンプ中に↓＋中'], ['j.HP', 'ジャンプ中に強'], ['j.HK', 'ジャンプ中に↓＋強']],
      tc: [['5MP~HK', '中→強']],
      sp: [['swL', '↓＋SP（弱）・SP（中）・←＋SP（強）／←溜め→＋P'], ['swM', ''], ['swH', ''], ['swOD', 'SP＋中（ドライブ2・倒す）'],
        ['grL', '→＋SP（弱）／↓溜め↑＋K'], ['grM', ''], ['grH', ''], ['grOD', '→＋SP＋中（ドライブ2・出だし無敵）']],
      sa: [['sa1', 'SP＋強 ／ ↓↘→↓↘→＋攻撃（ゲージ1・遠くまで届く）'], ['sa2', '←＋SP＋強 ／ ↓↙←↓↙←＋攻撃（ゲージ2・出だし無敵）'], ['sa3', '↓＋SP＋強 ／ ↓↘→↓↘→＋SP（ゲージ3・出だし無敵）'], ['ca', '体力25%以下で SA3']],
    },
  };
})();
KITS.souma = SOUMA;
