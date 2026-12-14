/* アイテムの表（1つの表で全部）。ここに1行足せばアイテムが増える
   kind: melee（殴る）/ throw（投げる）/ shoot（撃つ）/ heal（回復）/ score（得点）
   look: 見た目の形・色・大きさ（m）。move: 持って攻撃したときの技（moves.js）。
   throwAs: 投げたときの挙動（arc＝放物線、straight＝まっすぐ、roll＝転がる）。hit: 当たり（moves.js の PROJ_HITS）
   dur: 耐久（殴った・当てた回数。0 で壊れる）。onBreak: 壊れたときの演出（shatter＝割れる、crumble＝砕ける、smoke＝煙）
   weight: 重さ（投げる速さが変わる）。snd: 音の種類（view/sound.js）
   heavy（でかい物）：両手でぶん回す（ドラム缶・角材もここ。投げずに殴る。dur 回当てると壊れる）。攻撃を続けて3段（tuning.js の heavy.chain）、必殺（↓なし）で大回転、↓＋攻撃で投げる。持つと歩きが遅い。倒されると落とす
   melee は、当てたあともう一度攻撃で2段目（振り上げ。moves.js が自動で作る w_〇〇_2） */
window.BELT = window.BELT || {};
BELT.ITEMS = {
  // 武器（殴る）
  pipe:   { name: '鉄パイプ', kind: 'melee', move: 'w_pipe', dur: 8, weight: 1.2, throwAs: 'straight', hit: 'pipe', onBreak: 'crumble', snd: 'metal', look: { shape: 'rod', w: .07, h: 1.0, color: 0x8a9098 } },
  bat:    { name: '野球バット', kind: 'melee', move: 'w_bat', dur: 6, weight: 1.0, throwAs: 'straight', hit: 'bat', onBreak: 'crumble', snd: 'wood', look: { shape: 'rod', w: .08, h: .9, color: 0xb98a4e } },
  baton:  { name: '警棒', kind: 'melee', move: 'w_baton', dur: 12, weight: .6, throwAs: 'straight', hit: 'baton', onBreak: 'crumble', snd: 'metal', look: { shape: 'rod', w: .05, h: .6, color: 0x222428 } },
  chair:  { name: '椅子', kind: 'melee', move: 'w_chair', dur: 3, weight: 1.6, throwAs: 'arc', hit: 'chair', onBreak: 'crumble', snd: 'wood', look: { shape: 'box', w: .45, h: .8, d: .45, color: 0x6b4a2e } },
  pan:    { name: 'フライパン', kind: 'melee', move: 'w_pan', dur: 7, weight: .9, throwAs: 'straight', hit: 'pan', onBreak: 'crumble', snd: 'metal', look: { shape: 'disc', w: .3, h: .05, color: 0x2e2e30 } },
  mop:    { name: 'モップ', kind: 'melee', move: 'w_mop', dur: 6, weight: .8, throwAs: 'straight', hit: 'mop', onBreak: 'crumble', snd: 'wood', look: { shape: 'rod', w: .05, h: 1.3, color: 0xc8c2a0 } },
  golf:   { name: 'ゴルフクラブ', kind: 'melee', move: 'w_golf', dur: 6, weight: .7, throwAs: 'straight', hit: 'golf', onBreak: 'crumble', snd: 'metal', look: { shape: 'rod', w: .04, h: 1.0, color: 0xb0b6c0 } },
  umbrella: { name: '傘', kind: 'melee', move: 'w_umbrella', dur: 10, weight: .5, throwAs: 'straight', hit: 'umbrella', onBreak: 'crumble', snd: 'wood', look: { shape: 'rod', w: .06, h: .95, color: 0x1a2a5a } },
  chain:  { name: '鎖', kind: 'melee', move: 'w_chain', dur: 8, weight: .9, throwAs: 'arc', hit: 'chain', onBreak: 'crumble', snd: 'metal', look: { shape: 'rod', w: .05, h: 1.3, color: 0x6a6a70 } },
  wrench: { name: 'レンチ', kind: 'melee', move: 'w_wrench', dur: 8, weight: 1.3, throwAs: 'straight', hit: 'wrench', onBreak: 'crumble', snd: 'metal', look: { shape: 'rod', w: .06, h: .55, color: 0x9aa0a8 } },
  // 剣（kind: 'blade'）：始めから持っている。S・HS が剣の攻撃（moves.js の sword）、P・K・D は素手のまま。壊れない。P＋K で投げる、↓＋P で足元の武器と持ち替え。敵は拾わない
  sword:  { name: '剣', kind: 'blade', unbreak: true, dur: 999, weight: .8, throwAs: 'straight', hit: 'sword', pierce: true, onBreak: 'crumble', snd: 'metal', look: { shape: 'rod', w: .06, h: 1.05, color: 0xc9d6e8 } },
  // でかい物（両手でぶん回す）
  bigChair: { name: 'でかい椅子', kind: 'heavy', move: 'h_swing', dur: 6, weight: 2.6, throwAs: 'arc', hit: 'bigChair', onBreak: 'crumble', snd: 'wood', look: { shape: 'box', w: .8, h: 1.15, d: .7, color: 0x8a2a2a } },
  pillar: { name: '石の柱', kind: 'heavy', move: 'h_swing', dur: 8, weight: 3.2, throwAs: 'roll', hit: 'pillar', pierce: true, onBreak: 'crumble', snd: 'stone', look: { shape: 'cyl', w: .3, h: 1.9, color: 0xd2cabb, lay: true } },
  bench:  { name: 'ベンチ', kind: 'heavy', move: 'h_swing', dur: 6, weight: 2.8, throwAs: 'straight', hit: 'bench', pierce: true, onBreak: 'crumble', snd: 'wood', look: { shape: 'box', w: 1.6, h: .45, d: .42, color: 0x8a5a32 } },
  roadSign: { name: '道路標識', kind: 'heavy', move: 'h_swing', dur: 7, weight: 2.2, throwAs: 'straight', hit: 'roadSign', pierce: true, onBreak: 'crumble', snd: 'metalBig', look: { shape: 'rod', w: .07, h: 2.1, color: 0xd8d8d8 } },
  drum:   { name: 'ドラム缶', kind: 'heavy', move: 'h_swing', dur: 5, weight: 2.2, throwAs: 'roll', hit: 'drum', pierce: true, onBreak: 'crumble', snd: 'metalBig', look: { shape: 'cyl', w: .58, h: .88, color: 0x2f5aa0 } },
  lumber: { name: '角材', kind: 'heavy', move: 'h_swing', dur: 5, weight: 1.8, throwAs: 'straight', hit: 'lumber', pierce: true, onBreak: 'crumble', snd: 'wood', look: { shape: 'box', w: .11, h: 1.6, d: .11, color: 0xc89a5a, lay: true } },
  locker: { name: 'ロッカー', kind: 'heavy', move: 'h_swing', dur: 6, weight: 3.0, throwAs: 'arc', hit: 'locker', onBreak: 'crumble', snd: 'metalBig', look: { shape: 'box', w: .6, h: 1.75, d: .5, color: 0x5a6a7a, lay: true } },
  cylinder: { name: 'ガスボンベ', kind: 'heavy', move: 'h_swing', dur: 5, weight: 2.4, throwAs: 'roll', hit: 'cylinder', pierce: true, onBreak: 'crumble', snd: 'metalBig', look: { shape: 'cyl', w: .22, h: 1.2, color: 0x3a8a5a, lay: true } },
  // 武器（投げる）
  bomb:   { name: '爆弾', kind: 'throw', dur: 1, weight: 1.0, throwAs: 'arc', hit: 'bomb', onBreak: 'blast', blast: 'bomb', breakOnHit: true, snd: 'burst', look: { shape: 'cyl', w: .26, h: .26, color: 0x2a2a2e } }, // 投げると、着地か当たった所で爆発（敵も味方も巻き込む）
  bottle: { name: 'ビン', kind: 'throw', dur: 1, weight: .5, throwAs: 'arc', hit: 'bottle', onBreak: 'shatter', breakOnHit: true, snd: 'glassS', look: { shape: 'bottle', w: .09, h: .3, color: 0x2f7a3a } },
  brick:  { name: 'レンガ', kind: 'throw', dur: 2, weight: 1.4, throwAs: 'arc', hit: 'brick', onBreak: 'crumble', snd: 'stone', look: { shape: 'box', w: .22, h: .08, d: .1, color: 0xa0462e } },
  tire:   { name: 'タイヤ', kind: 'throw', dur: 3, weight: 1.6, throwAs: 'roll', hit: 'tire', onBreak: 'crumble', snd: 'rubber', look: { shape: 'ring', w: .6, h: .2, color: 0x1a1a1a } },
  pot:    { name: '植木鉢', kind: 'throw', dur: 1, weight: .9, throwAs: 'arc', hit: 'pot', onBreak: 'shatter', breakOnHit: true, snd: 'stone', look: { shape: 'cyl', w: .3, h: .3, color: 0xb0603a } },
  box:    { name: '証拠品の箱', kind: 'throw', dur: 1, weight: 1.0, throwAs: 'arc', hit: 'box', onBreak: 'crumble', drop: 'badge', snd: 'wood', look: { shape: 'box', w: .45, h: .35, d: .35, color: 0xb8925a } },
  ext:    { name: '消火器', kind: 'throw', dur: 1, weight: 1.3, throwAs: 'arc', hit: 'ext', onBreak: 'smoke', breakOnHit: true, smoke: { r: 1.6, stopF: 45 }, snd: 'burst', look: { shape: 'cyl', w: .18, h: .5, color: 0xd0201a } },
  // 特殊
  gun:    { name: '拳銃', kind: 'shoot', move: 'w_gun', ammo: 3, dur: 3, weight: .6, throwAs: 'straight', hit: 'gun', onBreak: 'crumble', snd: 'metal', look: { shape: 'box', w: .2, h: .12, d: .04, color: 0x1c1c1c } },
  shard:  { name: 'ガラス片', kind: 'melee', move: 'w_shard', dur: 3, weight: .4, throwAs: 'straight', hit: 'shard', onBreak: 'shatter', snd: 'glassS', look: { shape: 'shard', w: .25, h: .45, color: 0xbfe6ff } },
  sign:   { name: '看板', kind: 'melee', move: 'w_sign', dur: 4, weight: 2.0, throwAs: 'arc', hit: 'sign', onBreak: 'crumble', snd: 'metalBig', look: { shape: 'box', w: .9, h: .6, d: .05, color: 0xe8c020 } },
  // 回復（拾ったらすぐ）
  donut:  { name: 'ドーナツ', kind: 'heal', heal: 10, look: { shape: 'ring', w: .16, h: .06, color: 0xe07ab0 } },
  coffee: { name: 'コーヒー', kind: 'heal', heal: 12, look: { shape: 'cyl', w: .09, h: .14, color: 0xf2efe6 } },
  burger: { name: 'ハンバーガー', kind: 'heal', heal: 30, look: { shape: 'disc', w: .2, h: .12, color: 0xc07a2c } },
  bento:  { name: '工場の弁当', kind: 'heal', heal: 40, look: { shape: 'box', w: .28, h: .1, d: .2, color: 0xd8a850 } },
  medkit: { name: '救急箱', kind: 'heal', heal: 60, look: { shape: 'box', w: .4, h: .25, d: .25, color: 0xf4f4f4 } },
  // 得点
  badge:  { name: '証拠品バッジ', kind: 'score', pts: 500, look: { shape: 'disc', w: .14, h: .02, color: 0xe8c040 } },
  shell:  { name: '薬莢', kind: 'score', pts: 100, look: { shape: 'cyl', w: .03, h: .06, color: 0xd8a040 } },
  print:  { name: '指紋カード', kind: 'score', pts: 300, look: { shape: 'box', w: .18, h: .01, d: .12, color: 0xf4f4f4 } },
};
// 壊せる物（ガラスなど）。size は音・破片・ヒットストップの大きさ（0.5 小〜1.5 大）
BELT.PROPS = {
  policeWindow: { name: 'パトカーの窓', hp: 1, glass: true, size: 1.0, w: 1.2, y0: .8, y1: 1.3, look: 'police' },
  streetLight:  { name: '街灯', hp: 1, glass: true, size: .7, w: .4, y0: 2.2, y1: 2.6, look: 'streetLight', hitAll: true },
  trashCan:     { name: 'ゴミ箱', hp: 2, glass: false, size: .8, w: .5, y0: 0, y1: .9, look: 'trash', mat: 'metal' },
  window:       { name: '窓ガラス', hp: 1, glass: true, size: 1.1, w: 1.4, y0: .9, y1: 2.1, look: 'window' },
  showcase:     { name: 'ショーケース', hp: 2, glass: true, size: 1.3, w: 1.2, y0: 0, y1: 1.2, look: 'showcase' },
  mirror:       { name: '鏡', hp: 1, glass: true, size: 1.2, w: .8, y0: .6, y1: 1.9, look: 'mirror' },
  aquarium:     { name: '水槽', hp: 2, glass: true, size: 1.1, w: 1.0, y0: .6, y1: 1.3, look: 'aquarium' },
  fluorescent:  { name: '蛍光灯', hp: 1, glass: true, size: .6, w: 1.2, y0: 2.3, y1: 2.5, look: 'fluorescent', hitAll: true },
  crate:        { name: '木箱', hp: 2, glass: false, size: .9, w: .7, y0: 0, y1: .75, look: 'crate', mat: 'wood' },
  // 爆発樽：壊すと少し遅れて爆発（explode）。r＝横に届く距離（m）、lanes＝何ライン先まで、en／pl＝敵／味方に与えるダメージ、boss＝ボスへの倍率。近くの壊せる物と樽も巻き込む（連鎖）
  barrel:       { name: '爆発樽', hp: 2, glass: false, size: 1.1, w: .6, y0: 0, y1: .95, look: 'barrel', mat: 'metal', explode: { r: 2.2, lanes: 1, en: 24, pl: 8, boss: .5 } },
  // 車：ボーナスステージの的。どのラインからでも壊せる（hitAll）。bonus＝ステージの破壊率に数える
  car:          { name: '車', hp: 120, glass: false, size: 1.5, w: 2.4, y0: 0, y1: 1.2, look: 'car', mat: 'metal', hitAll: true, bonus: true },
  monitor:      { name: 'モニター', hp: 1, glass: true, size: .8, w: .9, y0: .8, y1: 1.6, look: 'monitor' },
  bigWindow:    { name: '大きなガラス窓', hp: 3, glass: true, size: 1.5, w: 3.0, y0: .3, y1: 2.6, look: 'bigWindow', big: true },
};
// 樽以外の爆発（投げた爆弾など）。r＝横の範囲(m)、lanes＝何ライン先まで（0＝同じラインだけ。ラインを変えればよけられる）、en／pl＝敵／味方へのダメージ、boss＝ボスへの倍率
BELT.BLASTS = { bomb: { r: 1.7, lanes: 0, en: 22, pl: 10, boss: .5 } };
