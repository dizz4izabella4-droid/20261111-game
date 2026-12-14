/* ===== S の2人目：ボルド（2026-12-12、オリジナル）=====
   大きな体でじりじり前に出て、つかみ技（コマンド投げ）で崩す「投げキャラ」。歩きは遅い（ルークの 0.85 倍）。
   名前・技・数値はこの作品のオリジナル（元ネタのキャラの名前・技は使わない）。仕組み（ドライブ・OD・SA）はルークと同じ。
   - ベアクラッシュ（つかみ）：ガードできない。食らい中・ガード中・空中・ジャンプの出だし・起き上がりの無敵はつかめない。投げ抜けもできない。
     パリィの構えをつかむと PUNISH COUNTER（1.5倍）。空振りの隙は大きい
   - ショルダーチャージ：前へ踏み込む体当たり。強は1発だけ受け止める（アーマー）、OD は2発
   - クレーンアッパー：対空。弱は出だしが空中の技に無敵、OD は出だしが完全無敵
   技の作り方（LK・LJ）は sf.js と同じ。つかみは hits に grab: true（game.js の pendHits／applyHits → sfGrab）。adv＝つかんで倒したあとの有利 */
const BOLD = (() => {
  const G = (key, name, F, reach, dmg, adv, rec, o) => Object.assign({ name, pose: 'grab', sp: true, key, total: F - 1 + 2 + rec, limb: null, cancel: 'SA3', nocancel: true,
    hits: [{ st: F - 1, act: 2, grab: true, ub: true, dmg: dmg / SF_HP_SCALE, h: 'high', box: [-.1, reach, 0, 1.6], hs: 0, bs: 0, adv, pushH: 0, pushB: 0, push: 0, sag: .1 }] }, o || {});
  const N = {
    /* ---- 通常技 ---- */
    '5LP': LK('立ち弱P', 'jab', 5, 2, 11, 3, -1, 300, 'high', 1.25, [.55, .88], [250, 500, 2000, 300], { cancel: 'C', st: 20, rapid: true }),
    '5LK': LK('立ち弱K', 'fkick', 6, 3, 12, 2, -3, 300, 'high', 1.35, Y.k, [250, 500, 2000, 300], { cancel: 'C', st: 20 }),
    '5MP': LK('立ち中P', 'cross', 8, 3, 17, 3, -2, 650, 'high', 1.55, Y.p, [1500, 3000, 4000, 500], { cancel: 'C', tc: { H: '5MP~HP', HP: '5MP~HP' } }),
    '5MK': LK('立ち中K（前蹴り）', 'fkick', 10, 3, 18, 1, -4, 800, 'high', 1.78, Y.k, [2000, 4000, 6000, 700], { whiffRec: 3 }),
    '5HP': LK('立ち強P', 'cross', 12, 4, 22, 2, -5, 900, 'high', 1.75, Y.p, [2000, 5000, 8000, 1000], { cancel: 'C' }),
    '5HK': LK('立ち強K（回し蹴り）', 'hkick', 14, 4, 20, 3, -4, 1000, 'high', 1.82, [.5, 1.05], [3000, 6000, 10000, 1000], { airKD: 1, pcKD: { kd: 44 }, j: [1, 1, 0] }),
    '2LP': LK('しゃがみ弱P', 'cpunch', 5, 2, 10, 3, -1, 250, 'high', 1.05, Y.cp, [250, 500, 2000, 300], { cancel: 'C', st: 20, rapid: true, crouch: true }),
    '2LK': LK('しゃがみ弱K', 'ckick', 6, 2, 12, 1, -2, 250, 'low', 1.1, Y.lo, [250, 500, 2000, 300], { st: 20, crouch: true }),
    '2MP': LK('しゃがみ中P', 'cpunch', 8, 3, 14, 4, -1, 600, 'high', 1.25, Y.cp, [1500, 3000, 4000, 500], { cancel: 'C', st: 15, crouch: true }),
    '2MK': LK('しゃがみ中K', 'ckick', 9, 3, 19, -1, -6, 550, 'low', 1.55, Y.lo, [1000, 2000, 4000, 600], { cancel: 'C', st: 20, crouch: true }),
    '2HP': LK('しゃがみ強P（対空）', 'upper', 9, 5, 25, 1, -14, 900, 'high', 1.0, Y.aa, [2000, 5000, 8000, 1000], { cancel: 'C', cancelFirstOnly: true, cs: 15, crouch: true }),
    '2HK': LK('しゃがみ強K（足払い）', 'sweep', 12, 3, 26, { kd: 36, air: 12 }, -12, 1000, 'low', 1.75, [0, .16], [3000, 4000, 10000, 1000], { crouch: true, pcKD: { kd: 44, hkd: true, air: 12 }, j: [1, 1, 2] }),
    /* ---- 特殊技・ターゲットコンボ ---- */
    '6MP': LK('ハンマーフィスト（中段）', 'cross', 20, 3, 20, 1, -4, 700, 'over', 1.3, Y.oh, [1500, 2500, 5000, 500], { airKD: 1, j: [1, 1, 4] }),
    '6HP': LK('ヘッドバット', 'cross', 14, 3, 18, 4, -2, 800, 'high', 1.2, [.7, 1.1], [3000, 6000, 10000, 1000], { cancel: 'C' }),
    '5MP~HP': LK('ダブルハンマー（2段目）', 'upper', 12, 3, 26, { kd: 28 }, -12, 800, 'high', 1.5, [.5, 1.0], [1000, 2000, 6000, 600], { cancel: 'C', cs: 20, j: [1, 1, 0] }),
    /* ---- ジャンプ攻撃 ---- */
    'j.LP': LJ('ジャンプ弱P', 'jpunch', 5, 6, 12, 8, 300, 1.0, Y.jp, [500, 1500, 2000, 300]),
    'j.LK': LJ('ジャンプ弱K', 'jkick', 6, 6, 13, 9, 300, .7, Y.jk, [500, 1500, 2000, 300], { x0: -.1 }),
    'j.MP': LJ('ジャンプ中P', 'jpunch', 8, 5, 15, 11, 700, 1.05, Y.jp, [1000, 3000, 4000, 500], { cancel: 'C', airKD: 1, j: [1, 10, 4] }),
    'j.MK': LJ('ジャンプ中K', 'jkick', 8, 6, 16, 12, 700, 1.1, Y.jk, [1000, 2500, 4000, 500]),
    'j.HP': LJ('ジャンプ強P（ハンマー）', 'jpunch', 10, 5, 19, 15, 900, 1.0, Y.jp, [2000, 4000, 5000, 1000], { j: [1, 0, 0] }),
    'j.HK': LJ('ジャンプ強K（ボディプレス）', 'jkick', 9, 8, 18, 14, 900, 1.0, [-.3, .2], [2000, 4000, 5000, 1000], { x0: -.2, j: [1, 0, 0] }),
    /* ---- スーパーアーツ ---- */
    // SA1 グラウンドクエイク：地面を殴って、画面の端まで地をはう衝撃。下段（立ってガードできない）・空中の相手には当たらない。1〜8F 打撃と投げに無敵
    sa1: LK('SA1 グラウンドクエイク', 'cpunch', 9, 6, 50, { kd: 22 }, -20, 2000, 'low', 6.4, [0, .32], [0, 5000, 10000, 0], { sa: 1, sInv: [1, 8], minDmg: .3, j: [99, 0, 99] }),
    // SA2 アイアンハグ：つかみ（暗転のあとすぐ）。1〜6F 打撃と投げに無敵
    sa2: G('sa2', 'SA2 アイアンハグ', 2, 1.0, 2800, 14, 46, { sa: 2, sp: false, sInv: [1, 6], cancel: null }),
    // SA3 ギガントボム：つかみ（暗転のあとすぐ）。1〜8F 完全無敵
    sa3: G('sa3', 'SA3 ギガントボム', 2, 1.05, 4000, 18, 50, { sa: 3, sp: false, invuln: 8, cancel: null }),
    ca: G('ca', 'CA ギガントボム', 2, 1.05, 4500, 18, 50, { sa: 3, ca: true, sp: false, invuln: 8, cancel: null }),
    di: NORMALS.S.di, rev: NORMALS.S.rev,
  };
  for (const k of ['sa2', 'sa3', 'ca']) N[k].hits[0].sag = 0;
  Object.assign(N, { L: N['5LP'], dL: N['2LP'], M: N['5MP'], dM: N['2MK'], H: N['5HP'], dH: N['2HK'], fM: N['6MP'], jL: N['j.LK'], jM: N['j.MP'], jH: N['j.HP'] });
  const SH = (key, name, F, act, rec, kd, blk, dmg, r, lunge, o) => LK(name, 'cross', F, act, rec, { kd }, blk, dmg, 'high', r, [.45, 1.0], [2000, 5000, 7000, 700], Object.assign({ sp: true, key, cancel: 'SA3', lunge, odKey: 'shOD', j: [1, 1, 6] }, o));
  const CU = (key, name, F, act, rec, kd, blk, dmg, o) => LK(name, 'upper', F, act, rec, { kd }, blk, dmg, 'high', .95, [.40, 1.75], [2000, 4000, 5000, 800], Object.assign({ sp: true, key, cancel: 'SA3', boxAbs: true, odKey: 'cuOD', j: [1, 1, 12] }, o));
  const S = {
    // ショルダーチャージ（↓↘→＋P）：踏み込む距離は弱＜中＜強。強は 6〜17F に1発受け止める
    shL: SH('shL', '弱 ショルダーチャージ', 12, 3, 22, 26, -8, 900, 1.6, 2.2),
    shM: SH('shM', '中 ショルダーチャージ', 15, 3, 22, 30, -6, 1000, 1.7, 3.2),
    shH: SH('shH', '強 ショルダーチャージ', 18, 4, 22, 34, -5, 1100, 1.8, 4.0, { armor: 1, armorW: [6, 17] }),
    shOD: SH('shOD', 'OD ショルダーチャージ', 12, 4, 20, 40, 1, 1200, 1.8, 3.8, { ex: true, armor: 2, armorW: [3, 15], odKey: null, cancel: 'SA2' }),
    // クレーンアッパー（→↓↘＋P）：対空
    cuL: CU('cuL', '弱 クレーンアッパー', 6, 6, 30, 26, -26, 1000, { airInv: [1, 9], airborne: [9, 30] }),
    cuM: CU('cuM', '中 クレーンアッパー', 8, 6, 32, 27, -28, 1200, { airborne: [10, 34] }),
    cuH: CU('cuH', '強 クレーンアッパー', 10, 7, 34, 28, -30, 1400, { airborne: [11, 38] }),
    cuOD: CU('cuOD', 'OD クレーンアッパー', 5, 7, 40, 30, -34, 1400, { ex: true, invuln: 8, airborne: [8, 42], odKey: null, cancel: 'SA2' }),
    // ベアクラッシュ（→↘↓↙←＋P）：つかみ。弱ほど遠くまで届き、強ほど痛い
    gbL: G('gbL', '弱 ベアクラッシュ', 5, .80, 1300, 12, 44, { odKey: 'gbOD' }),
    gbM: G('gbM', '中 ベアクラッシュ', 5, .72, 1600, 12, 44, { odKey: 'gbOD' }),
    gbH: G('gbH', '強 ベアクラッシュ', 5, .65, 1900, 12, 44, { odKey: 'gbOD' }),
    gbOD: G('gbOD', 'OD ベアクラッシュ', 3, .80, 2000, 16, 42, { ex: true, sInv: [1, 4], cancel: 'SA2' }),
  };
  for (const T of [N, S]) for (const k in T) { const d = T[k]; if (!d.id) d.id = k; }
  Object.assign(S.shL, { vfx: 'flare' }); Object.assign(S.shM, { vfx: 'flare' }); Object.assign(S.shH, { vfx: 'charge' }); Object.assign(S.shOD, { vfx: 'fire' });
  Object.assign(S.cuL, { vfx: 'rise' }); Object.assign(S.cuM, { vfx: 'rise' }); Object.assign(S.cuH, { vfx: 'rise' }); Object.assign(S.cuOD, { vfx: 'pillar' });
  Object.assign(N.sa1, { vfx: 'blast', vfxHit: 'smash' }); Object.assign(N.sa3, { vfx: 'fire' }); Object.assign(N.ca, { vfx: 'fireBig' });
  return {
    id: 'bold', name: 'ボルド', sub: 'つかみ・パワー', N, S, walk: .85,
    // CPU・トレーニングの相手・レッスンが使うルークの技の名前を、ボルドの技に読み替える
    alias: { fkL: 'shL', fkM: 'shM', fkH: 'shH', sbL: 'shL', sbM: 'shM', sbH: 'shH', upL: 'cuL', upM: 'cuM', upH: 'cuH', av: 'shM' },
    // モダン：SP＝中ショルダー、→＋SP＝弱アッパー、←＋SP＝中ベアクラッシュ、↓＋SP＝弱ショルダー。コマンドで出しても同じ
    spDir(f, nd) { if (f.motion([6, 3, 2, 1, 4])) return 'gbM'; if (f.motion([6, 2, 3])) return 'cuM'; if (f.motion([2, 3, 6])) return 'shM'; return nd === 6 ? 'cuL' : nd === 4 ? 'gbM' : nd <= 3 ? 'shL' : 'shM'; },
    // コマンド（P のみ）：63214＝ベアクラッシュ、623＝アッパー、236＝ショルダー
    cmd(f, inp) { if (!inp.btn || inp.kind === 'K') return null; const s = inp.btn; if (f.motion([6, 3, 2, 1, 4])) return 'gb' + s; if (f.motion([6, 2, 3])) return 'cu' + s; if (f.motion([2, 3, 6])) return 'sh' + s; return null; },
    // モダンの通常技：←＋強＝立ち強K、↙＋強＝しゃがみ強K（ルークの 4HP・4HK はない）
    pick: { H: { 5: '5HP', 6: '6HP', 4: '5HK', 2: '2HP', 3: '2HK', 1: '2HK' } },
    // アシスト（モダン）：連打でつなぐ順
    assist: { L: ['2LP', '2LP', 'shL'], dL: ['2LP', '2LP', 'shL'], M: ['5MP', '5MP~HP', 'shM'], dM: ['2MK', 'shL'], H: ['5HP', 'shH'], dH: ['2HP', 'cuM'] },
    air() { return null; }, // 空中の必殺技はない
    cmdC: { '5LP': '弱P', '5LK': '弱K', '5MP': '中P', '5MK': '中K', '5HP': '強P', '5HK': '強K', '2LP': '↓弱P', '2LK': '↓弱K', '2MP': '↓中P', '2MK': '↓中K', '2HP': '↓強P', '2HK': '↓強K', '6MP': '→中P', '6HP': '→強P', '5MP~HP': '中P→強P',
      'j.LP': 'ジャンプ中に弱P', 'j.LK': 'ジャンプ中に弱K', 'j.MP': 'ジャンプ中に中P', 'j.MK': 'ジャンプ中に中K', 'j.HP': 'ジャンプ中に強P', 'j.HK': 'ジャンプ中に強K',
      shL: '↓↘→＋P', shOD: '↓↘→＋PP', cuL: '→↓↘＋P', cuOD: '→↓↘＋PP', gbL: '→↘↓↙←＋P', gbOD: '→↘↓↙←＋PP',
      sa1: '↓↘→↓↘→＋P（ゲージ1）', sa2: '↓↙←↓↙←＋P（ゲージ2）', sa3: '↓↘→↓↘→＋K（ゲージ3）', ca: '体力25%以下で SA3' },
    list: {
      normal: [['5LP', '弱'], ['5LK', '←＋弱'], ['2LP', '↓＋弱'], ['2LK', '↘＋弱（下段）'], ['5MP', '中'], ['5MK', '←＋中'], ['2MP', '↘・↙＋中'], ['2MK', '↓＋中（下段）'], ['5HP', '強'], ['5HK', '←＋強'], ['2HP', '↓＋強（対空）'], ['2HK', '↘＋強（下段・ダウン）'],
        ['6MP', '→＋中（中段）'], ['6HP', '→＋強'], ['j.LK', 'ジャンプ中に弱'], ['j.LP', 'ジャンプ中に↓＋弱'], ['j.MK', 'ジャンプ中に中'], ['j.MP', 'ジャンプ中に↓＋中'], ['j.HP', 'ジャンプ中に強'], ['j.HK', 'ジャンプ中に↓＋強']],
      tc: [['5MP~HP', '中→強']],
      sp: [['shL', '↓＋SP（弱）・SP（中）／↓↘→＋弱・中・強'], ['shM', ''], ['shH', '（強は1発受け止める）'], ['shOD', 'SP＋中（ドライブ2・2発受け止める）'],
        ['cuL', '→＋SP（弱）／→↓↘＋弱・中・強'], ['cuM', ''], ['cuH', ''], ['cuOD', '→＋SP＋中（ドライブ2・出だし無敵）'],
        ['gbL', '←＋SP（中）／→↘↓↙←＋弱・中・強（ガード不可）'], ['gbM', ''], ['gbH', ''], ['gbOD', '←＋SP＋中（ドライブ2）']],
      sa: [['sa1', 'SP＋強 ／ ↓↘→↓↘→＋攻撃（ゲージ1・下段）'], ['sa2', '←＋SP＋強 ／ ↓↙←↓↙←＋攻撃（ゲージ2・つかみ）'], ['sa3', '↓＋SP＋強 ／ ↓↘→↓↘→＋SP（ゲージ3・つかみ）'], ['ca', '体力25%以下で SA3']],
    },
  };
})();
KITS.bold = BOLD;
