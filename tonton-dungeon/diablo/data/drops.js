/* 拾う物とドロップ表。武器は己の拳＋メリケンサックだけ（利用者の指定 2026-12-03）
   メリケンサックは段（tier）ごとに「攻撃＋%」の幅があり、落ちたときに種つき乱数で決まる。拳の技（DIA.FIST_POSES）だけに乗る
   回復は踏むと拾う（体力が満タンなら拾わない） */
window.DIA = window.DIA || {};
DIA.KNUCKLES = [
  { name: '鉄のメリケンサック', color: 0x8c8c90, atk: [8, 15] },
  { name: '真鍮のメリケンサック', color: 0xd8b040, atk: [15, 25] },
  { name: 'トゲ付きメリケンサック', color: 0x5a5a64, atk: [24, 36], spike: true },
  { name: '証拠品のメリケンサック', color: 0xe8e8ff, atk: [35, 50], rare: true },
];
DIA.HEALS = {
  donut: { name: 'ドーナツ', heal: 15, color: 0xe8a060 },
  medkit: { name: '救急箱', heal: 45, color: 0xf2f2f2 },
};
// 敵を倒したときの表。w は重み。knuckles の tier は「階の深さ＋この値」を上限に選ぶ
DIA.DROPS = { // gear：装備（値はレア度の上乗せ。0＝普通の運）。2つ書けば2つ落ちる
  thug:   [{ w: 50, none: true }, { w: 20, heal: 'donut' }, { w: 30, gear: 0 }],
  kicker: [{ w: 45, none: true }, { w: 22, heal: 'donut' }, { w: 33, gear: 0 }],
  brute:  [{ w: 30, none: true }, { w: 22, heal: 'donut' }, { w: 10, heal: 'medkit' }, { w: 38, gear: .05 }],
  boxer:  [{ w: 45, none: true }, { w: 20, heal: 'donut' }, { w: 35, gear: 0 }],
  rusher: [{ w: 45, none: true }, { w: 20, heal: 'donut' }, { w: 35, gear: 0 }],
  grappler: [{ w: 35, none: true }, { w: 25, heal: 'donut' }, { w: 10, heal: 'medkit' }, { w: 30, gear: .05 }],
  monster: [{ w: 45, none: true }, { w: 20, heal: 'donut' }, { w: 35, gear: .05 }],
  boss:   [{ w: 100, gear: 1, gear2: .3, heal2: 'medkit' }], // ボス：1つは必ずレア以上
  boss2:  [{ w: 100, gear: 1, gear2: .3, heal2: 'medkit' }],
  boss3:  [{ w: 100, gear: 1.2, gear2: .5, heal2: 'medkit' }],
  chest:  [{ w: 60, gear: .05 }, { w: 40, heal: 'medkit' }],
  glass:  [{ w: 20, none: true }, { w: 25, heal: 'donut' }, { w: 10, heal: 'medkit' }, { w: 45, gear: .1 }],
  reward: [{ w: 100, gear: .6, gear2: .2, heal2: 'medkit' }], // 挑戦部屋・闘技場のごほうび
  perfect: [{ w: 55, heal: 'donut' }, { w: 30, heal: 'medkit' }, { w: 15, gear: .1 }], // パーフェクト（無傷で部屋を片付けた）
};
/* メリケンサックの特殊効果（拳の技が当たったとき）。出る割合は tuning.fxRate（段ごと） */
DIA.KNUCKLE_FX = {
  bleed: { name: '出血', desc: '殴った相手の体力を少しずつ削る', color: 0xff5050 },
  shock: { name: 'しびれ', desc: '殴った相手が長くひるむ', color: 0xffe066 },
  heavy: { name: '重撃', desc: '大きく押し出す（壁に叩きつけやすい）', color: 0xc8a0ff },
  drain: { name: '吸収', desc: '殴るたび体力が戻る', color: 0x7fff7f },
};
DIA.FX_KEYS = Object.keys(DIA.KNUCKLE_FX);
/* 階ごとの強化：階段を下りたら3つから1つ選ぶ（左P・右P・左K）。once は1回だけ（2回目は全回復になる） */
DIA.PERKS = {
  hp:    { name: '鍛えた体', desc: '体力の上限 +20・全回復' },
  fist:  { name: '拳を磨く', desc: 'パンチ +15%' },
  kick:  { name: '脚を磨く', desc: 'キック +20%' },
  iron:  { name: '鉄の体', desc: '受けるダメージ −15%' },
  drain: { name: '気合い', desc: '当てるたび体力 +1' },
  all:   { name: '全方位の心得', desc: '全方位の体力の消費が半分', once: true },
  upper: { name: 'アッパー習得', desc: '右P→右P でアッパー（浮かせる）', once: true },
  tatsu: { name: '旋風脚習得', desc: '右K→右K で旋風二段脚', once: true },
  spd:   { name: '速足', desc: '歩き・走り +15%' },
  luck:  { name: '鼻が利く', desc: '敵や箱が物を落としやすい' },
  heal:  { name: '差し入れ', desc: '体力を全回復' },
};
DIA.PERK_KEYS = Object.keys(DIA.PERKS);
/* ---------- ハクスラ：装備（2026-12-04）。武器は拳＋メリケンサックだけ。ほかは靴・上着・お守り ----------
   1つの装備 = { slot, base（段）, rar（0 普通・1 魔法・2 レア・3 伝説）, ilvl（落ちた階）, aff: [[能力, 値]…], fx（メリケンサックの特殊効果）, uq（伝説の名前の番号） }
   能力の値は ilvl で大きくなる（tuning.affScale）。重ねた合計には上限（AFFIX の cap） */
DIA.SLOTS = ['fist', 'shoes', 'coat', 'charm'];
DIA.SLOT_NAMES = { fist: 'メリケンサック', shoes: '靴', coat: '上着', charm: 'お守り' };
DIA.BASES = { // 段ごとの土台。stat：その装備がもとから持つ能力。v：値の幅（ilvl では伸びない）。from：出始める階
  fist: [{ name: '鉄のメリケンサック', stat: 'atk', v: [8, 15], from: 1 }, { name: '真鍮のメリケンサック', stat: 'atk', v: [15, 25], from: 3 }, { name: 'トゲ付きメリケンサック', stat: 'atk', v: [24, 36], from: 6 }, { name: '証拠のメリケンサック', stat: 'atk', v: [35, 50], from: 10 }],
  shoes: [{ name: 'スニーカー', stat: 'kick', v: [6, 12], from: 1 }, { name: '安全靴', stat: 'kick', v: [12, 20], from: 3 }, { name: '革のブーツ', stat: 'kick', v: [18, 28], from: 6 }, { name: '鉄板入りの靴', stat: 'kick', v: [26, 38], from: 10 }],
  coat: [{ name: 'ジャンパー', stat: 'def', v: [3, 6], from: 1 }, { name: '革ジャン', stat: 'def', v: [6, 10], from: 3 }, { name: '防刃ベスト', stat: 'def', v: [9, 14], from: 6 }, { name: '防弾コート', stat: 'def', v: [13, 18], from: 10 }],
  charm: [{ name: 'お守り', stat: 'hp', v: [8, 14], from: 1 }, { name: '数珠', stat: 'hp', v: [14, 22], from: 3 }, { name: '警察バッジ', stat: 'hp', v: [20, 30], from: 6 }, { name: '勲章', stat: 'hp', v: [28, 40], from: 10 }],
};
DIA.AFFIX = { // name：表示。v：1階の値の幅。pre：魔法の装備の名前の頭。cap：重ねた合計の上限
  atk:   { name: 'パンチ', unit: '%', v: [4, 9], pre: '鋭い' },
  kick:  { name: 'キック', unit: '%', v: [5, 11], pre: '軽い' },
  hp:    { name: '体力', unit: '', v: [6, 12], pre: '頑丈な' },
  def:   { name: '受けるダメージ−', unit: '%', v: [2, 5], pre: '分厚い', cap: 60 },
  spd:   { name: '速さ', unit: '%', v: [3, 7], pre: '速い', cap: 50 },
  drain: { name: '当てて回復', unit: '', v: [1, 1], pre: '飢えた', cap: 8, slow: true },
  crit:  { name: '会心', unit: '%', v: [2, 5], pre: '冴えた', cap: 50 },
  xp:    { name: '経験値', unit: '%', v: [5, 10], pre: '物知りの' },
  find:  { name: '掘り出し', unit: '%', v: [6, 14], pre: '目ざとい' },
  allc:  { name: '全方位の消費−', unit: '%', v: [6, 12], pre: '静かな', cap: 75 },
};
DIA.AFFIX_KEYS = Object.keys(DIA.AFFIX);
DIA.RARITY = [{ name: '普通', col: '#e8e8e8', hex: 0xe8e8e8 }, { name: '魔法', col: '#6aa8ff', hex: 0x6aa8ff }, { name: 'レア', col: '#ffe050', hex: 0xffe050 }, { name: '伝説', col: '#ff9a3c', hex: 0xff9a3c }];
DIA.RARE_WORDS = ['夜霧', '血染め', '路地裏', '黒鉄', '雷鳴', '月影', '赤錆', '烈火', '氷雨', '野良犬', '鬼灯', '摩天楼'];
DIA.UNIQUES = [ // 伝説：決まった能力（ilvl で少し伸びる）＋特別な力（sp）
  { name: '鉄拳の誓い', slot: 'fist', base: 2, aff: [['atk', 40], ['crit', 12]], fx: 'heavy', sp: 'boom', desc: '倒した敵がはじけて周りを吹き飛ばす' },
  { name: '証拠のメリケンサック・真', slot: 'fist', base: 3, aff: [['atk', 30], ['xp', 25]], fx: 'bleed', sp: 'boom', desc: '倒した敵がはじけて周りを吹き飛ばす' },
  { name: '刑事の靴', slot: 'shoes', base: 2, aff: [['spd', 25], ['kick', 25], ['find', 25]] },
  { name: '防刃コート「不撓」', slot: 'coat', base: 2, aff: [['def', 18], ['hp', 25]], sp: 'thorns', desc: '殴ってきた敵にダメージを返す' },
  { name: '母のお守り', slot: 'charm', base: 1, aff: [['drain', 3], ['hp', 35]], sp: 'second', desc: '倒れるはずの一撃を1階に1回こらえる' },
  { name: '静寂の数珠', slot: 'charm', base: 1, aff: [['allc', 45], ['crit', 10], ['xp', 15]] },
];
DIA.SPECIAL_NAMES2 = { boom: '連鎖爆発', thorns: 'トゲ返し', second: '踏ん張り' };
// 敵の強敵の性質（2階から。名前は「強敵（素早い）」のように出る）
DIA.ELITE_MODS = { fast: '素早い', tough: '頑丈', strong: '怪力', vamp: '吸血' };
DIA.ELITE_KEYS = Object.keys(DIA.ELITE_MODS);
/* 装備の名前・説明（画面用） */
DIA.gearName = it => {
  if (it.uq != null) return DIA.UNIQUES[it.uq].name;
  const b = DIA.BASES[it.slot][it.base].name;
  if (it.rar === 1 && it.aff.length) return DIA.AFFIX[it.aff[0][0]].pre + b;
  if (it.rar === 2) return '「' + DIA.RARE_WORDS[it.word || 0] + '」' + b;
  return b;
};
DIA.gearLines = it => {
  const B = DIA.BASES[it.slot][it.base], A = DIA.AFFIX[B.stat], L = [A.name + ' +' + it.bv + A.unit + '（' + DIA.SLOT_NAMES[it.slot] + 'の土台）'].concat(it.aff.map(([k, v]) => DIA.AFFIX[k].name + ' +' + v + DIA.AFFIX[k].unit));
  if (it.fx) L.push('特殊：' + DIA.KNUCKLE_FX[it.fx].name + '（' + DIA.KNUCKLE_FX[it.fx].desc + '）');
  const U = it.uq != null && DIA.UNIQUES[it.uq]; if (U && U.sp) L.push('伝説：' + U.desc);
  return L;
};
// 比べるための点（自動で装備するか決める）
DIA.gearScore = it => { if (!it) return 0; const W = { atk: 1, kick: .8, hp: .6, def: 1.6, spd: .7, drain: 7, crit: 1.1, xp: .25, find: .25, allc: .3 }; let s = (W[DIA.BASES[it.slot][it.base].stat] || 0) * it.bv; for (const [k, v] of it.aff) s += (W[k] || 0) * v; if (it.fx) s += 8; if (it.uq != null) s += 25; return s; };
