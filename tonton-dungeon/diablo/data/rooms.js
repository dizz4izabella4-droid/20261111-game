/* 手作りの部屋（種で選んで並べる。DESIGN 4 章の 3）。1文字＝1マス（tuning.tile m 四方）
   . 床  # 柱・壁  e 敵が出る所  c 壊せる箱（中に物）  g ガラスケース（中に物。飛んできた敵でも割れる）  b 爆発樽（殴る・敵をぶつけると爆発。DESIGN 16章）  t トゲ床（周期で飛び出す。2階から。DESIGN 17章）  p 毒の沼（乗ると少しずつ傷つく。3階から。DESIGN 19章）  a 血の祭壇（殴ると体力を捧げて装備）  h 回復  s 階段（ボスを倒すと開く）
   special：特殊な部屋（vault 保管庫・challenge 挑戦・arena 闘技場・rest 休憩室）
   部屋は升目（tuning.cell マス）の真ん中に置く。通路は部屋の真ん中の行・列から出るので、そこは床にしておく
   enemies：この部屋に入ったときに出る敵（[種類, 数]。深い階では数が増える）。look：床と壁の見た目 */
window.DIA = window.DIA || {};
DIA.ROOMS = {
  start: { look: 'office', enemies: [], map: [
    '.....',
    '.....',
    '..h..',
    '.....',
    '.....'] },
  hall: { look: 'office', enemies: [['thug', 3]], map: [
    '.b...b.',
    '.#.e.#.',
    '...e...',
    '.#.e.#.',
    '.......'] },
  pillars: { look: 'office', enemies: [['thug', 2], ['kicker', 1]], map: [
    '.......',
    '.#...#.',
    '..e.e..',
    '...c...',
    '..e....',
    '.#...#.',
    '.t...t.'] },
  storage: { look: 'storage', enemies: [['kicker', 2], ['brute', 1]], map: [
    'b.....b',
    '.c.e.c.',
    '.......',
    '..e.e..',
    '.......',
    '.##.##.',
    '.......'] },
  alley: { look: 'storage', enemies: [['thug', 2], ['brute', 1]], map: [
    '.....',
    '.e.e.',
    '.....',
    '..c..',
    '.t.t.',
    '.e...',
    '.....'] },
  lounge: { look: 'office', enemies: [['thug', 2], ['kicker', 2]], map: [
    '.p...p.',
    '.e...e.',
    '...#...',
    '..###..',
    '...#...',
    '.e..he.',
    '.t...t.'] },
  boss: { look: 'boss', boss: true, enemies: [['boss', 1], ['thug', 2]], map: [
    '.......',
    '.#...#.',
    '...e...',
    '..es.e.',
    '.b...b.',
    '.#...#.',
    '.......'] },
};
DIA.ROOM_POOL = ['hall', 'pillars', 'storage', 'alley', 'lounge']; // 普通の部屋の候補
Object.assign(DIA.ROOMS, {
  vault: { look: 'storage', special: 'vault', enemies: [['brute', 1]], map: [
    '.......',
    '.g.g.g.',
    '.......',
    '.g.e.g.',
    '.......'] },
  challenge: { look: 'hall', special: 'challenge', enemies: [['thug', 2], ['kicker', 2]], map: [
    '.......',
    '.e...e.',
    '..#.#..',
    '.......',
    '..#.#..',
    '.e...e.',
    '.p...p.'] },
  arena: { look: 'hall', special: 'arena', enemies: [['thug', 2], ['kicker', 1]], map: [
    '.t...t.',
    '.#.e.#.',
    '.......',
    '.e...e.',
    '.b...b.',
    '.#.e.#.',
    '.......'] },
  rest: { look: 'office', special: 'rest', enemies: [], map: [
    '.....',
    '.h.h.',
    '.....',
    '..g..',
    '.....'] },
});
DIA.ROOMS.nest = { look: 'storage', special: 'nest', enemies: [['monster', 3]], map: [
    '.......',
    '.e...e.',
    '...#...',
    '.e.c.e.',
    '...#...',
    '.p...p.'] };
DIA.ROOMS.shrine = { look: 'office', special: 'shrine', enemies: [], map: [ // 血の祭壇の間（敵なし。殴ると体力を捧げて、レア以上の装備）
    '.....',
    '.....',
    '..a..',
    '.....',
    '.....'] };
DIA.SPECIAL_POOL = ['vault', 'challenge', 'arena', 'rest', 'nest', 'shrine']; // 脇の部屋の候補（tuning.specialRate）
DIA.SPECIAL_NAMES = { vault: '証拠保管庫', challenge: '挑戦部屋', arena: '闘技場', rest: '休憩室', nest: 'モンスターの巣', shrine: '血の祭壇' };
/* 事件の筋書き：階ごとの名前・ボス・証拠。5階の黒幕を倒すと事件解決。6階からは「残党のアジト」が続く */
DIA.CASE = {
  title: '雑居ビル地下 連続暴行事件',
  floors: [
    { name: '雑居ビルの倉庫', boss: 'boss', bossName: '実行犯', intro: '被害者の足取りは、この地下で途切れている', clue: '血のついたレシート：犯人はこのビルの常連らしい' },
    { name: '違法賭場', boss: 'boss2', bossName: '賭場の用心棒', intro: '奥から怒鳴り声と札を切る音が聞こえる', clue: '賭場の帳簿：大金が毎晩「下」へ運ばれている' },
    { name: '密輸倉庫', boss: 'boss', bossName: '密輸屋', intro: '木箱の山。中身は帳簿に載っていない', clue: '積荷の伝票：受取人の名前が黒く塗られている' },
    { name: '用心棒の詰め所', boss: 'boss2', bossName: '用心棒の頭', intro: '見張りが増えた。黒幕は近い', clue: '無線の記録：「客」を黙らせろという指示' },
    { name: '黒幕の部屋', boss: 'boss3', bossName: '黒幕', intro: 'この扉の向こうに、すべてを命じた者がいる', clue: '黒幕の手帳：被害者との取引の記録', final: true },
  ],
  after: { name: '残党のアジト', bossName: '残党の頭', intro: '事件は解決した。だが、逃げた者たちがまだいる', clue: '残党の連絡メモ' },
  solved: '事件解決！ 黒幕を確保した',
};
// 今日のダンジョン（アーケード）は3階建て：実行犯 → 賭場の用心棒 → 黒幕。5階まで潜ると1プレイが10分を超えるため。caseMap は世界を作るとき main.js が入れる
DIA.ARCADE_MAP = [0, 1, 4];
DIA.caseMap = null;
DIA.caseFloor = d => DIA.CASE.floors[DIA.caseMap ? DIA.caseMap[d - 1] : d - 1];
DIA.floorInfo = d => DIA.caseFloor(d) || DIA.CASE.after;
DIA.floorName = d => '地下' + d + '階 ' + DIA.floorInfo(d).name;
// 階の特色（DESIGN 22章）。w.fm の番号（0＝なし）
DIA.FLOOR_MODS = [null,
  { name: '疾風の階', tag: '疾風', desc: '敵が速い' },
  { name: '宝の階', tag: '宝', desc: '物が落ちやすい' },
  { name: 'もろい階', tag: 'もろい', desc: '敵は打たれ弱いが、一撃が重い' },
  { name: '大群の階', tag: '大群', desc: '敵が多い。倒すと得点が増える' }];
// 称号（DESIGN 23章）：結果画面に、遊び方でいちばん目立った1つを出す。値／しきい値が最大で、1以上のもの
DIA.TITLES = [['爆破魔', s => s.blasts / 5], ['完璧主義者', s => s.perfects / 3], ['殲滅屋', s => s.maxStreak / 8], ['ミミック殺し', s => s.mimics / 2], ['血の契約者', s => s.altars / 2], ['受け流しの達人', s => (s.maxChain || 0) / 4]];
DIA.titleOf = s => { let best = '', bv = 1; for (const [n, f] of DIA.TITLES) { const v = f(s); if (v >= bv) { bv = v; best = n; } } return best; };
