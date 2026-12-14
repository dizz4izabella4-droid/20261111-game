/* T の対戦用見本キャラ。発生・持続・硬直・段・硬直差の参考は
   Wavu Wiki の風間仁の技表（oldid=62015）。リーチ・踏み込み・押し戻しはこのゲームの調整値。 */
const T_HP_SCALE = 100 / 180;
const tDamage = base => Math.round(base * T_HP_SCALE);

function tMove(name, input, pose, i, active, recovery, block, hit, power, options = {}) {
  const { reach, level = 'mid', push = .20, counter, launch, down, guardOnly,
    contactRecovery, forceCrouch, wallSplat, wallGuardAdv, airStun, ...rest } = options;
  const tRecovery = contactRecovery || {};
  const blockRecovery = tRecovery.block ?? recovery;
  const hitRecovery = tRecovery.hit ?? recovery;
  // f=0 が入力した最初のフレーム。硬直の最終フレームで待機へ戻す。
  const hs = hit + active + hitRecovery - 1;
  const ch = counter && { ...counter, hs: (counter.adv ?? hit) + active + hitRecovery - 1 };
  return N(pose, i - 1, active, recovery, {
    name, input, total: i + active + recovery - 2, tSample: true, ...rest,
    tRecovery, hit: { dmg: tDamage(power), h: level, reach, push, launch, down, guardOnly, forceCrouch, wallSplat, wallGuardAdv, airStun,
      bs: block + active + blockRecovery - 1, hs, ch },
  });
}

const T_SAMPLE_NORMALS = {
  ...NORMALS.T,
  jab: tMove('ジャブ', '1', 'jab', 10, 1, 19, 1, 8, 5, {
    reach: .57, level: 'high', push: .08, contactRecovery: { block: 17, hit: 17 },
    tString: { HP: ['p12', 4], LK: ['p13', 4] },
  }),
  p12: tMove('ワンツー', '1,2', 'cross', 10, 1, 21, -3, 6, 12, {
    reach: .69, level: 'high', push: .12, tString: { P: ['p121', 9], LK: ['p123', 9], K: ['p124', 9] },
  }),
  p121: tMove('ワンツー・打ち下ろし', '1,2,1', 'upper', 20, 3, 37, -16, 21, 20, {
    reach: .78, down: true,
  }),
  p123: tMove('ワンツー・かかと落とし', '1,2,3', 'fkick', 24, 3, 21, 0, 31, 20, {
    reach: .87, down: true,
  }),
  p124: tMove('ワンツー・上段蹴り', '1,2,4', 'hkick', 20, 3, 25, -4, 14, 26, {
    reach: .90, level: 'high', down: true,
  }),
  p13: tMove('ジャブ・ロー', '1,3', 'ckick', 16, 2, 30, -12, -1, 9, {
    reach: .78, level: 'low', push: .10,
  }),
  cross: tMove('ストレート', '2', 'cross', 10, 1, 19, 0, 9, 9, {
    reach: .66, level: 'high', push: .09, tString: { P: ['p21', 2], K: ['p24', 2] },
  }),
  p21: tMove('二連突き', '2,1', 'jab', 16, 2, 20, -3, 6, 9, {
    reach: .71, push: .12, tString: { K: ['p214', 10] },
  }),
  p214: tMove('二連突き・中段蹴り', '2,1,4', 'fkick', 18, 3, 26, -10, 3, 18, {
    reach: .86, counter: { adv: 7, down: true },
  }),
  p24: tMove('ストレート・上段蹴り', '2,4', 'hkick', 24, 4, 33, -13, 7, 20, {
    reach: .87, level: 'high', wallSplat: true,
  }),
  fkick: tMove('上段前蹴り', '3', 'fkick', 14, 1, 26, -7, 4, 17, {
    reach: .85, level: 'high', tString: { P: ['p31', 3] },
  }),
  p31: tMove('前蹴り・追い突き', '3,1', 'jab', 20, 1, 20, -1, 7, 7, {
    reach: .73, level: 'high',
  }),
  hkick: tMove('上段回し蹴り', '4', 'hkick', 13, 2, 32, -9, 10, 15, {
    reach: .90, level: 'high', tHoming: true, guardOnly: true, counter: { adv: 13, guardOnly: false, forceCrouch: true },
  }),
  f4: tMove('前押し蹴り', '→4', 'fkick', 16, 2, 32, -8, 4, 21, {
    reach: 1.12, push: .23, counter: { launch: true, airStun: 42 },
  }),
  b2: tMove('引き突き', '←2', 'cross', 15, 2, 29, -11, 0, 12, {
    reach: .79, push: .12, tString: { P: ['b21', 13] },
  }),
  b21: tMove('引き突き・追撃', '←2,1', 'jab', 14, 2, 27, -9, 2, 10, {
    reach: .80, push: .16,
  }),
  b3: tMove('左ひざ', '←3', 'fkick', 16, 1, 25, -6, 5, 17, {
    reach: .76, push: .12, tString: { HP: ['b32', 9] },
  }),
  b32: tMove('左ひざ・中段突き', '←3,2', 'cross', 19, 2, 30, -9, 9, 20, {
    reach: .83, guardOnly: true, wallGuardAdv: 21,
  }),
  df1: tMove('ミドルパンチ', '↘1', 'jab', 13, 2, 20, -3, 4, 10, {
    reach: .72, push: .12, counter: { adv: 6 }, tString: { K: ['df14', 8] },
  }),
  df14: tMove('ミドルパンチ・回し蹴り', '↘1,4', 'hkick', 18, 4, 30, -9, 10, 18, {
    reach: .86, level: 'high', guardOnly: true, counter: { adv: 8, down: true, guardOnly: false },
  }),
  df2: tMove('踏み込み中段突き', '↘2', 'cross', 16, 2, 30, -9, 6, 12, {
    reach: .86, lunge: .65, tString: { K: ['df24', 1] },
  }),
  df24: tMove('踏み込み中段突き・追い蹴り', '↘2,4', 'fkick', 26, 2, 33, -12, 9, 19, {
    reach: .95, tLowCrush: [17, 39],
  }),
  df3: tMove('左ミドルキック', '↘3', 'fkick', 12, 1, 27, -8, 3, 16, { reach: .78 }),
  df4: tMove('踏み下ろし', '↘4', 'fkick', 20, 2, 21, 0, 8, 22, {
    reach: .97, forceCrouch: true,
  }),
  cpunch: tMove('しゃがみジャブ', '↙1 ／ ↓1', 'cpunch', 10, 1, 24, -5, 6, 5, {
    reach: .55, level: 'smid', push: .08, tHighCrush: [4, 34], endCrouch: true,
  }),
  d2: tMove('深い下段突き', '↓2', 'cpunch', 22, 2, 32, -14, 4, 22, {
    reach: .91, level: 'low', tHighCrush: [8, 55], endCrouch: true,
    forceCrouch: true, counter: { adv: 25, down: true, forceCrouch: false },
  }),
  sweep: tMove('下段の左蹴り', '↓3', 'ckick', 15, 2, 32, -14, -3, 7, {
    reach: .78, level: 'low', push: .10,
  }),
  d4: tMove('ローキック', '↓4', 'sweep', 16, 2, 30, -12, -1, 11, {
    reach: .91, level: 'low', push: .12, tHighCrush: [6, 31],
  }),
  db4: tMove('下段回し蹴り', '↙4', 'ckick', 20, 2, 31, -13, 3, 18, {
    reach: .99, level: 'low', push: .14, counter: { adv: 13, guardOnly: true },
  }),
  ws1: tMove('立ち途中の突き', '立ち途中1', 'cross', 13, 2, 24, -6, 5, 7, {
    reach: .74, push: .12, tString: { HP: ['ws12', 5] },
  }),
  ws12: tMove('立ち途中の二連突き', '立ち途中1,2', 'jab', 19, 2, 26, -8, 3, 19, {
    reach: .85, forceCrouch: true,
  }),
  ws2: tMove('立ち途中アッパー', '立ち途中2', 'upper', 14, 2, 20, -12, 29, 14, {
    reach: .72, push: .09, launch: true, airStun: 39,
  }),
  ws3: tMove('立ち途中の回し蹴り', '立ち途中3', 'hkick', 16, 3, 31, -9, 10, 20, {
    reach: .89, tHoming: true, guardOnly: true, counter: { launch: true, guardOnly: false, airStun: 30 },
  }),
  ws4: tMove('立ち途中キック', '立ち途中4', 'fkick', 11, 2, 21, -3, 8, 13, {
    reach: .79, push: .09, tString: { K: ['ws44', 5] },
  }),
  ws44: tMove('立ち途中の二段蹴り', '立ち途中4,4', 'hkick', 19, 2, 30, -7, 4, 15, {
    reach: .89, level: 'high',
  }),
  uf4: tMove('跳び蹴り上げ', '↗4', 'jkick', 15, 3, 29, -13, 23, 13, {
    reach: .79, launch: true, tLowCrush: [9, 20], airStun: 33,
  }),
  dashP: tMove('踏み込みの掌打', '→→2（Pでも可）', 'cross', 14, 2, 29, -8, 6, 22, {
    reach: .93, lunge: 2.25, slide: true, down: true,
  }),
  dashK: tMove('踏み込みかかと蹴り', '→→3 ／ 4', 'fkick', 23, 3, 24, -4, 24, 20, {
    reach: 1.05, lunge: 1.20, slide: true, launch: true,
  }),
  stepLow: tMove('低い踏み込み蹴り', '→ N ↓↘＋4', 'sweep', 20, 2, 28, -31, 8, 12, {
    reach: .92, level: 'low', forceCrouch: true, sp: true,
    tString: { HP: ['stepLow2', 5] },
  }),
  stepLow2: tMove('踏み込み蹴り・打ち下ろし', '→ N ↓↘＋4,2', 'fkick', 31, 2, 28, -16, 21, 28, {
    reach: .98, down: true, tLowCrush: [8, 28],
  }),
};

const T_SAMPLE_SPECIALS = {
  parry: { name: '受け流し', input: '←＋必殺', pose: 'guard', hits: [], total: 29, tParry: [3, 9] },
  wgf: tMove('踏み込みアッパー', '→ N ↓↘＋2 ／ 必殺', 'upper', 11, 2, 28, -10, 60, 20, {
    reach: .78, level: 'high', launch: true, contactRecovery: { hit: 24 },
    sp: true, key: 'wgf', airStun: 48,
  }),
  ewgf: tMove('閃光アッパー', '→ N ↓↘＋2（↘と2を同時）', 'upper', 11, 2, 27, 5, 60, 25, {
    reach: .78, level: 'high', launch: true, contactRecovery: { block: 24, hit: 24 },
    sp: true, key: 'ewgf', airStun: 48,
  }),
  rageArt: tMove('起死回生', 'レイジ中にRC', 'upper', 20, 1, 42, -18, 0, 55, {
    reach: 1.00, lunge: 2.4, slide: true, down: true, sp: true, tArmor: [8, 20],
  }),
};

const T_SAMPLE_DIRECTION = {
  1: { P: 'cpunch', K: 'db4' },
  2: { P: 'cpunch', HP: 'd2', LK: 'sweep', K: 'd4' },
  3: { P: 'df1', HP: 'df2', LK: 'df3', K: 'df4' },
  4: { HP: 'b2', LK: 'b3' },
  6: { K: 'f4' },
  9: { K: 'uf4' },
  ws: { P: 'ws1', HP: 'ws2', LK: 'ws3', K: 'ws4' },
  neutral: { P: 'jab', HP: 'cross', LK: 'fkick', K: 'hkick' },
};

function tSamplePick(inp, forward, back, rising) {
  const dir = inp.d ? (forward ? 3 : back ? 1 : 2) : inp.u && forward ? 9 : back ? 4 : forward ? 6 : 5;
  const b = inp.btn || (inp.P ? 'P' : 'LK');
  const command = (rising && !inp.d ? T_SAMPLE_DIRECTION.ws[b] : T_SAMPLE_DIRECTION[dir]?.[b])
    || (inp.d ? T_SAMPLE_DIRECTION[2][b] : T_SAMPLE_DIRECTION.neutral[b]);
  return T_SAMPLE_NORMALS[command];
}

function tTimedWindow(atk, key) {
  const span = atk?.def[key];
  return !!span && atk.f + 1 >= span[0] && atk.f + 1 <= span[1];
}
