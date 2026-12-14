/* ===== S の3人目：ハヤテ（2026-12-12、オリジナル）=====
   足が速く、蹴りで攻め続ける「ラッシュ型」。歩きはルークの 1.15 倍、通常技は出が早いぶん軽い。
   名前・技・数値はこの作品のオリジナル（元ネタのキャラの名前・技は使わない）。仕組み（ドライブ・OD・SA）はルークと同じ。
   - 疾風脚（↓↘→＋K）：踏み込む蹴り。コンボの締め。強ほど遠くまで
   - 昇り蹴り（→↓↘＋K）：対空。弱は出だしが空中の技に無敵、OD は出だしが完全無敵
   - 影走り（↓↙←＋K）：前へ走る。攻撃で飛燕落とし（中段）、↓＋攻撃で滑り込み（下段）。走ったまま近づいて上下の二択
   技の作り方（LK・LJ）は sf.js と同じ。kit の項目は kit_bold.js の説明を見る */
const HAYATE = (() => {
  const N = {
    /* ---- 通常技（出が早く、軽い）---- */
    '5LP': LK('立ち弱P', 'jab', 4, 2, 9, 4, -1, 250, 'high', 1.3, Y.p, [250, 500, 2000, 300], { cancel: 'C', st: 20, rapid: true }),
    '5LK': LK('立ち弱K', 'fkick', 5, 2, 11, 3, -2, 300, 'high', 1.45, Y.k, [250, 500, 2000, 300], { cancel: 'C', st: 20 }),
    '5MP': LK('立ち中P', 'cross', 6, 3, 13, 5, 0, 600, 'high', 1.45, Y.p, [1500, 3000, 4000, 500], { cancel: 'C' }),
    '5MK': LK('立ち中K', 'fkick', 8, 3, 17, 2, -3, 650, 'high', 1.85, Y.k, [2000, 4000, 6000, 600], { cancel: 'C', tc: { H: '5MK~HK', HK: '5MK~HK' } }),
    '5HP': LK('立ち強P', 'cross', 9, 3, 20, 3, -4, 900, 'high', 1.6, Y.p, [2000, 5000, 8000, 1000], { cancel: 'C' }),
    '5HK': LK('立ち強K（上段回し蹴り）', 'hkick', 11, 3, 19, 3, -4, 900, 'high', 1.95, [.5, 1.05], [3000, 6000, 10000, 1000], { airKD: 1, pcKD: { kd: 40 }, j: [1, 1, 0] }),
    '2LP': LK('しゃがみ弱P', 'cpunch', 4, 2, 8, 3, -1, 250, 'high', 1.15, Y.cp, [250, 500, 2000, 300], { cancel: 'C', st: 20, rapid: true, crouch: true }),
    '2LK': LK('しゃがみ弱K', 'ckick', 5, 2, 10, 1, -2, 250, 'low', 1.2, Y.lo, [250, 500, 2000, 300], { cancel: 'C', st: 20, crouch: true }),
    '2MP': LK('しゃがみ中P', 'cpunch', 6, 3, 12, 4, -1, 550, 'high', 1.3, Y.cp, [1500, 3000, 4000, 500], { cancel: 'C', st: 15, crouch: true }),
    '2MK': LK('しゃがみ中K', 'ckick', 7, 3, 17, -1, -5, 550, 'low', 1.62, Y.lo, [1000, 2000, 4000, 600], { cancel: 'C', st: 20, crouch: true }),
    '2HP': LK('しゃがみ強P（対空）', 'upper', 7, 5, 22, 1, -12, 800, 'high', 1.0, Y.aa, [2000, 5000, 8000, 1000], { cancel: 'C', cancelFirstOnly: true, cs: 15, crouch: true }),
    '2HK': LK('しゃがみ強K（足払い）', 'sweep', 9, 3, 23, { kd: 34, air: 12 }, -11, 900, 'low', 1.9, [0, .16], [3000, 4000, 10000, 1000], { crouch: true, pcKD: { kd: 42, hkd: true, air: 12 }, j: [1, 1, 2] }),
    /* ---- 特殊技・ターゲットコンボ ---- */
    '6MK': LK('つむじ落とし（中段）', 'hkick', 17, 3, 16, 1, -3, 600, 'over', 1.4, Y.oh, [1500, 2500, 5000, 500], { airKD: 1, j: [1, 1, 4] }),
    '6HP': LK('すべり肘', 'cross', 13, 3, 16, 3, -2, 800, 'high', 2.0, Y.p, [2000, 4000, 7000, 500], { cancel: 'C', whiffRec: 4 }),
    '5MK~HK': LK('二段蹴り（2段目）', 'hkick', 10, 3, 24, { kd: 26 }, -10, 700, 'high', 1.9, [.5, 1.05], [1000, 2000, 6000, 600], { cancel: 'C', cs: 20, j: [1, 1, 0] }),
    /* ---- ジャンプ攻撃 ---- */
    'j.LP': LJ('ジャンプ弱P', 'jpunch', 4, 6, 12, 8, 250, 1.0, Y.jp, [500, 1500, 2000, 300]),
    'j.LK': LJ('ジャンプ弱K', 'jkick', 5, 7, 13, 9, 250, .75, Y.jk, [500, 1500, 2000, 300], { x0: -.1 }),
    'j.MP': LJ('ジャンプ中P', 'jpunch', 7, 5, 15, 11, 600, 1.05, Y.jp, [1000, 3000, 4000, 500], { cancel: 'C', airKD: 1, j: [1, 10, 4] }),
    'j.MK': LJ('ジャンプ中K', 'jkick', 7, 6, 16, 12, 600, 1.15, Y.jk, [1000, 2500, 4000, 500]),
    'j.HP': LJ('ジャンプ強P', 'jpunch', 9, 5, 19, 15, 800, 1.0, Y.jp, [2000, 4000, 5000, 1000], { j: [1, 0, 0] }),
    'j.HK': LJ('ジャンプ強K（とび蹴り）', 'jkick', 8, 6, 18, 14, 800, 1.1, [-.2, .2], [2000, 4000, 5000, 1000], { x0: -.1, j: [1, 0, 0] }),
    /* ---- スーパーアーツ ---- */
    // SA1 疾風連脚：前へ滑りながらの蹴り。1〜7F 打撃と投げに無敵
    sa1: LK('SA1 疾風連脚', 'hkick', 8, 4, 40, { kd: 20 }, -24, 1900, 'high', 1.7, [.40, 1.0], [0, 5000, 10000, 0], { sa: 1, sInv: [1, 7], minDmg: .3, j: [99, 0, 99], rush: { until: 20, dist: 2.0 * SF_K } }),
    // SA2 天翔脚：真上への蹴り上げ。1〜8F 完全無敵（対空・切り返し）
    sa2: LK('SA2 天翔脚', 'upper', 6, 6, 50, { kd: 10 }, -32, 2800, 'high', 1.1, [.3, 1.5], [0, 5000, 10000, 0], { sa: 2, invuln: 8, minDmg: .4, j: [99, 0, 99] }),
    // SA3 疾風迅雷：遠くから一気に詰める。1〜12F 完全無敵
    sa3: LK('SA3 疾風迅雷', 'fkick', 9, 4, 88, { kd: 18, hkd: true }, -40, 4000, 'high', 1.7, [.2, 1.0], [0, 7500, 15000, 0], { sa: 3, invuln: 12, minDmg: .5, j: [99, 0, 99], rush: { until: 26, dist: 2.3 * SF_K } }),
    ca: LK('CA 疾風迅雷', 'fkick', 9, 4, 88, { kd: 18, hkd: true }, -40, 4500, 'high', 1.7, [.2, 1.0], [0, 10000, 20000, 0], { sa: 3, ca: true, invuln: 12, minDmg: .5, j: [99, 0, 99], rush: { until: 26, dist: 2.3 * SF_K } }),
    di: NORMALS.S.di, rev: NORMALS.S.rev,
  };
  Object.assign(N, { L: N['5LP'], dL: N['2LP'], M: N['5MP'], dM: N['2MK'], H: N['5HP'], dH: N['2HK'], fM: N['6MK'], jL: N['j.LK'], jM: N['j.MP'], jH: N['j.HP'] });
  const SKK = (key, name, F, act, rec, kd, blk, dmg, r, lunge, o) => LK(name, 'fkick', F, act, rec, { kd }, blk, dmg, 'high', r, [.40, .95], [2000, 4000, 6000, 700], Object.assign({ sp: true, key, cancel: 'SA3', lunge, odKey: 'skOD', j: [1, 1, 6] }, o || {}));
  const NB = (key, name, F, act, rec, kd, blk, dmg, o) => LK(name, 'upper', F, act, rec, { kd }, blk, dmg, 'high', .95, [.40, 1.75], [2000, 4000, 5000, 800], Object.assign({ sp: true, key, cancel: 'SA3', boxAbs: true, odKey: 'nbOD', j: [1, 1, 5] }, o || {}));
  const RUN = 1.6 * BODY / (26 / 60);
  const S = {
    // 疾風脚（↓↘→＋K）：踏み込む距離は弱＜中＜強
    skL: SKK('skL', '弱 疾風脚', 11, 3, 19, 24, -3, 1000, 1.5, 2.0),
    skM: SKK('skM', '中 疾風脚', 14, 3, 21, 28, -6, 1100, 1.6, 2.8),
    skH: SKK('skH', '強 疾風脚', 17, 4, 22, 32, -8, 1200, 1.7, 3.6),
    skOD: SKK('skOD', 'OD 疾風脚', 12, 4, 20, 38, -2, 1300, 1.7, 3.4, { ex: true, odKey: null, cancel: 'SA2' }),
    // 昇り蹴り（→↓↘＋K）：対空
    nbL: NB('nbL', '弱 昇り蹴り', 5, 8, 30, 26, -26, 900, { airInv: [1, 10], airborne: [8, 32] }),
    nbM: NB('nbM', '中 昇り蹴り', 7, 8, 32, 27, -28, 1100, { airborne: [9, 35] }),
    nbH: NB('nbH', '強 昇り蹴り', 9, 9, 34, 28, -30, 1300, { airborne: [10, 38] }),
    nbOD: NB('nbOD', 'OD 昇り蹴り', 5, 9, 42, 30, -34, 1300, { ex: true, invuln: 8, airborne: [7, 42], odKey: null, cancel: 'SA2' }),
    // 影走り（↓↙←＋K）：走る。攻撃＝飛燕落とし（中段）、↓＋攻撃＝滑り込み（下段）。OD は1発受け止める
    kgS: { name: '影走り', pose: 'run', sp: true, key: 'kgS', total: 42, hits: [], run: true, travel: RUN, travelFrom: 3, travelEnd: 29, follow: { from: 9, to: 28, P: 'kgO', D: 'kgL' }, odKey: 'kgOD' },
    kgOD: { name: 'OD 影走り', pose: 'run', sp: true, ex: true, key: 'kgOD', total: 42, hits: [], run: true, travel: RUN * 1.15, travelFrom: 3, travelEnd: 29, armor: 1, armorW: [3, 32], follow: { from: 8, to: 28, P: 'kgO', D: 'kgL' } },
    kgO: LK('飛燕落とし（中段）', 'hkick', 15, 2, 17, { kd: 30 }, -3, 1000, 'over', 1.6, [.40, 1.10], [2000, 4000, 5000, 1000], { sp: true, key: 'kgO', cancel: 'SA3', lunge: 2.4, j: [1, 1, 10] }),
    kgL: LK('滑り込み（下段）', 'sweep', 11, 6, 17, { kd: 30 }, -6, 900, 'low', 1.8, [0, .2], [2000, 4000, 5000, 1000], { sp: true, key: 'kgL', cancel: 'SA3', lunge: 3.0, j: [1, 1, 10] }),
  };
  for (const T of [N, S]) for (const k in T) { const d = T[k]; if (!d.id) d.id = k; }
  for (const k of ['skL', 'skM']) Object.assign(S[k], { vfx: 'flare' }); Object.assign(S.skH, { vfx: 'charge' }); Object.assign(S.skOD, { vfx: 'fire' });
  for (const k of ['nbL', 'nbM', 'nbH']) Object.assign(S[k], { vfx: 'rise' }); Object.assign(S.nbOD, { vfx: 'pillar' });
  Object.assign(N.sa1, { vfx: 'blast' }); Object.assign(N.sa2, { vfx: 'pillar' }); Object.assign(N.sa3, { vfx: 'fire' }); Object.assign(N.ca, { vfx: 'fireBig' });
  return {
    id: 'hayate', name: 'ハヤテ', sub: '速さ・ラッシュ', N, S, walk: 1.15,
    dash: { f: 16, d: 1.1 }, // 前ステップが速くて長い（ふつうは 19F）。fighter.js の sdash
    // CPU・トレーニングの相手・レッスンが使うルークの技の名前を、ハヤテの技に読み替える（弾の代わりに影走り）
    alias: { fkL: 'skL', fkM: 'skM', fkH: 'skH', sbL: 'kgS', sbM: 'kgS', sbH: 'kgS', upL: 'nbL', upM: 'nbM', upH: 'nbH', av: 'kgS' },
    // モダンの通常技（方向＋ボタン）：→＋中＝つむじ落とし（中段）、←＋強＝立ち強K
    pick: { M: { 5: '5MP', 6: '6MK', 4: '5MK', 2: '2MK', 1: '2MP', 3: '2MP' }, H: { 5: '5HP', 6: '6HP', 4: '5HK', 2: '2HP', 3: '2HK', 1: '2HK' } },
    // アシスト（モダン）：連打でつなぐ順
    assist: { L: ['2LP', '2LP', '2LP', 'skL'], dL: ['2LP', '2LP', '2LP', 'skL'], M: ['5MK', '5MK~HK', 'skH'], dM: ['2MK', 'skL'], H: ['5HP', 'skH'], dH: ['2HP', 'nbM'] },
    // モダン：SP＝中疾風脚、→＋SP＝弱昇り蹴り、←＋SP＝影走り、↓＋SP＝弱疾風脚。コマンドで出しても同じ
    spDir(f, nd) { if (f.motion([2, 1, 4])) return 'kgS'; if (f.motion([6, 2, 3])) return 'nbM'; if (f.motion([2, 3, 6])) return 'skM'; return nd === 6 ? 'nbL' : nd === 4 ? 'kgS' : nd <= 3 ? 'skL' : 'skM'; },
    // コマンド（K のみ）：214＝影走り、623＝昇り蹴り、236＝疾風脚
    cmd(f, inp) { if (!inp.btn || inp.kind !== 'K') return null; const s = inp.btn; if (f.motion([2, 1, 4])) return s === 'OD' ? 'kgOD' : 'kgS'; if (f.motion([6, 2, 3])) return 'nb' + s; if (f.motion([2, 3, 6])) return 'sk' + s; return null; },
    air() { return null; }, // 空中の必殺技はない
    cmdC: { '5LP': '弱P', '5LK': '弱K', '5MP': '中P', '5MK': '中K', '5HP': '強P', '5HK': '強K', '2LP': '↓弱P', '2LK': '↓弱K', '2MP': '↓中P', '2MK': '↓中K', '2HP': '↓強P', '2HK': '↓強K', '6MK': '→中K', '6HP': '→強P', '5MK~HK': '中K→強K',
      'j.LP': 'ジャンプ中に弱P', 'j.LK': 'ジャンプ中に弱K', 'j.MP': 'ジャンプ中に中P', 'j.MK': 'ジャンプ中に中K', 'j.HP': 'ジャンプ中に強P', 'j.HK': 'ジャンプ中に強K',
      skL: '↓↘→＋K', skOD: '↓↘→＋KK', nbL: '→↓↘＋K', nbOD: '→↓↘＋KK', kgS: '↓↙←＋K（P＝中段・K＝下段）', kgOD: '↓↙←＋KK', kgO: '影走り中に P', kgL: '影走り中に K',
      sa1: '↓↘→↓↘→＋P（ゲージ1）', sa2: '↓↙←↓↙←＋P（ゲージ2）', sa3: '↓↘→↓↘→＋K（ゲージ3）', ca: '体力25%以下で SA3' },
    list: {
      normal: [['5LP', '弱'], ['5LK', '←＋弱'], ['2LP', '↓＋弱'], ['2LK', '↘＋弱（下段）'], ['5MP', '中'], ['5MK', '←＋中'], ['2MP', '↘・↙＋中'], ['2MK', '↓＋中（下段）'], ['5HP', '強'], ['5HK', '←＋強'], ['2HP', '↓＋強（対空）'], ['2HK', '↘＋強（下段・ダウン）'],
        ['6MK', '→＋中（中段）'], ['6HP', '→＋強'], ['j.LK', 'ジャンプ中に弱'], ['j.LP', 'ジャンプ中に↓＋弱'], ['j.MK', 'ジャンプ中に中'], ['j.MP', 'ジャンプ中に↓＋中'], ['j.HP', 'ジャンプ中に強'], ['j.HK', 'ジャンプ中に↓＋強']],
      tc: [['5MK~HK', '←＋中→強']],
      sp: [['skL', '↓＋SP（弱）・SP（中）／↓↘→＋K'], ['skM', ''], ['skH', ''], ['skOD', 'SP＋中（ドライブ2）'],
        ['nbL', '→＋SP（弱）／→↓↘＋K'], ['nbM', ''], ['nbH', ''], ['nbOD', '→＋SP＋中（ドライブ2・出だし無敵）'],
        ['kgS', '←＋SP／↓↙←＋K'], ['kgO', '走っている間に攻撃'], ['kgL', '走っている間に↓＋攻撃'], ['kgOD', '←＋SP＋中（ドライブ2・1発受け止める）']],
      sa: [['sa1', 'SP＋強 ／ ↓↘→↓↘→＋攻撃（ゲージ1）'], ['sa2', '←＋SP＋強 ／ ↓↙←↓↙←＋攻撃（ゲージ2・出だし無敵）'], ['sa3', '↓＋SP＋強 ／ ↓↘→↓↘→＋SP（ゲージ3・出だし無敵）'], ['ca', '体力25%以下で SA3']],
    },
  };
})();
KITS.hayate = HAYATE;
