/* 敵の表。見た目は見本の「首なし」に色を付けたもの（色で見分ける）
   style：動きの系統（格闘の赤・青・緑）。moves：使う技（moves.js の名前）。連携は順に出す（当たったら次へ）
   雑魚は体力少なめ・ガードしない（なぎ倒す相手）。強敵になるとガードする（tuning.eliteGuard）。from：この階から混ざり始める（tuning.mixRate）。rush：離れた所から突っ込む技。range：攻撃を始める距離（m）。cool：攻撃のあと離れるフレーム [最小, 最大]。guard：相手の攻撃を見てガードする割合 */
window.DIA = window.DIA || {};
DIA.ENEMIES = {
  thug:   { name: 'チンピラ', color: 0x4a6a9a, hp: 16, style: 'blue', moves: [['e_jab', 'e_cross'], ['e_jab', 'e_fkick']], range: .7, cool: [40, 80], guard: 0, score: 100, depth: 0 },
  kicker: { name: '蹴り屋', color: 0xd07a20, hp: 20, style: 'red', moves: [['e_fkick'], ['e_sweep'], ['e_hkick']], range: .95, cool: [50, 90], guard: 0, score: 150, depth: 0 },
  brute:  { name: '力持ち', color: 0x1e1e22, hp: 40, style: 'green', moves: [['e_heavy']], range: .85, cool: [60, 100], guard: 0, throwRate: .35, score: 250, depth: 1 },
  boxer:  { name: 'ボクサー', color: 0x2a8a5a, hp: 18, style: 'blue', moves: [['e_jab', 'e_jab', 'e_cross'], ['e_jab', 'e_cross', 'e_hkick']], range: .7, cool: [24, 50], guard: 0, score: 200, from: 2 },
  rusher: { name: '突進屋', color: 0xb02a2a, hp: 22, style: 'red', moves: [['e_rush'], ['e_fkick']], rush: 'e_rush', range: .9, cool: [60, 100], guard: 0, score: 200, from: 2 },
  grappler: { name: 'つかみ屋', color: 0x7a4a9a, hp: 30, style: 'green', moves: [['e_jab'], ['e_fkick']], range: .7, cool: [40, 70], guard: 0, throwRate: .7, score: 250, from: 3 },
  monster: { name: 'モンスター', color: 0x3a5a2a, hp: 26, style: 'green', scale: 1.15, monster: true, moves: [['e_heavy'], ['e_fkick'], ['e_rush']], rush: 'e_rush', range: .85, cool: [40, 80], guard: 0, score: 180, from: 1 },
  thrower: { name: '瓶投げ', color: 0x30a8c8, hp: 14, style: 'blue', moves: [['e_jab']], range: .7, cool: [40, 80], guard: 0, score: 160, from: 2, thrower: true }, // 離れて瓶を投げてくる（DESIGN 27章）。近づかれると逃げる
  bomber: { name: '爆弾魔', color: 0xe8d840, hp: 18, style: 'red', moves: [['e_jab'], ['e_fkick']], range: .7, cool: [40, 80], guard: 0, score: 180, from: 3, bomb: true }, // 倒すと少しあとで自爆する（DESIGN 26章）。生きている間は赤く点滅
  boss2:  { name: '用心棒', color: 0x4a4a14, hp: 220, style: 'green', scale: 1.4, boss: true, moves: [['e_heavy'], ['e_heavy', 'e_heavy'], ['b_rush'], ['e_sweep']], range: 1.05, cool: [40, 70], guard: .2, throwRate: .45, score: 4000 },
  boss3:  { name: '黒幕', color: 0x30104a, hp: 200, style: 'red', scale: 1.2, boss: true, moves: [['e_jab', 'e_cross', 'e_hkick'], ['b_wgf'], ['b_rush'], ['e_sweep', 'e_hkick']], range: 1.0, cool: [20, 45], guard: .5, throwRate: .2, score: 6000 },
  boss:   { name: '真犯人', color: 0x6a0c0c, hp: 160, style: 'green', scale: 1.25, boss: true, moves: [['e_jab', 'e_cross', 'e_hkick'], ['b_rush'], ['b_wgf'], ['e_sweep']], range: 1.0, cool: [30, 60], guard: .35, throwRate: .25, score: 3000 },
};

/* モンスターの巣（monster-smith/）で作ったモンスター。見た目だけ差し替え、動きと当たりは上の monster を使う。
   アプリの URL の末尾 #s=シード&g=タイプ&t=強さ をそのまま書けば、その個体が出る（g：beast 獣・insect 虫・drake 竜・biped 二足） */
DIA.MONSTERS = [
  { name: '洞窟の獣', seed: 101, genre: 'beast', tier: 1 },
  { name: '大顎虫', seed: 202, genre: 'insect', tier: 1 },
  { name: '二足の怪物', seed: 303, genre: 'biped', tier: 2 },
  { name: '小竜', seed: 404, genre: 'drake', tier: 2 },
  { name: '牙の獣', seed: 515, genre: 'beast', tier: 2 },
  { name: '甲殻虫', seed: 626, genre: 'insect', tier: 2 },
];
