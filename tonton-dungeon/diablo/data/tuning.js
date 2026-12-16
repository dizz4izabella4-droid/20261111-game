/* ダンジョン（見下ろし・T モード基準）：調整値（数値だけ。ここを変えてもコードは触らない）
   長さは m、時間はフレーム（60F＝1秒）。床は x（右）と z（手前）の2次元。高さ y は格闘の芯のまま */
window.DIA = window.DIA || {};
DIA.TUNING = {
  // カメラ（見た目だけ）。斜め見下ろし
  camPitch: 56,          // 見下ろす角度（度）
  camDist: 11.5,          // 注視点からの距離
  camFov: 40,            // 縦の画角（16:9 のとき。縦画面では横の見える範囲を合わせる）
  camFollow: .14,        // 追う速さ
  camAhead: .6,          // 向いている方へ少し先を見る（m）

  // 床・ダンジョン
  tile: 2,               // 1マスの大きさ（m）
  wallH: 1.1,            // 壁の高さ（見た目。見下ろしでキャラが隠れないよう低め）
  roomsMin: 6, roomsMax: 8, // 1階の部屋の数（ボス部屋を含む）
  gridW: 4, gridH: 4,    // 部屋を置く升目（升目1つ＝ cell マス）
  cell: 9,               // 升目1つのマス数（部屋はこの中に収まる）

  // 移動（格闘の芯の歩き・ダッシュはそのまま。ここは見下ろしで足すもの）
  bodyR: .3,             // 体の半径（押し合い・壁）
  lockR: 3.6,            // この距離に敵がいれば、その敵の方を向いて戦う（ロック）
  lockKeep: 4.6,         // ロック中の敵がこの距離を超えたら外す
  freeWalk: 3.0,         // ロックしていないときの歩く速さ（m/秒）
  freeRun: 6.0,          // ロックしていないときの走る速さ（→→、またはレバーを外側まで押し切る）
  sideSpd: 1.9,          // ロック中の横歩き（サイドステップ）の速さ
  turnRate: .35,         // 向きを変える速さ（1F あたりの割合）
  sideDeadDeg: 30,       // レバーの向きが、敵へ向かう線からこの角度より横なら横歩き

  // 当たり（2次元に広げる。DESIGN 3 章）
  hurtR: .26,            // やられ判定の円の半径（床の上）
  defaultWidth: .30,     // 技の左右の幅（m、片側）。技データに arc（度）があれば扇形
  playerWidth: .62, playerReach: .12, // プレイヤーの技は横に広く・少し遠くまで（近くの数体にまとめて当たる）
  reachAdj: .0,          // 技のリーチ（相手の中心まで）への足し引き

  // 敵
  enemyMax: 8,           // 同時に出ている敵の上限（入れ物の数）
  attackTokens: 1,       // 同時に攻撃してくる敵の数（ほかは周りで構えて待つ）
  aggroR: 7.5,           // プレイヤーに気づく距離
  koRemoveF: 80,         // 倒れてから消えるまで
  enemyDmg: .65,         // 敵の技のダメージ倍率（多対1 なので弱める）
  floorHp: .2,           // 1階深くなるごとの敵の体力の上がり方
  floorDmg: .1,          // 1階深くなるごとの敵の攻撃の上がり方

  // 2人協力（画面を上下に分けた対戦台方式）
  coopCount: 1.5,        // 部屋の敵の数の倍率
  coopHp: 1.15,          // 敵の体力の倍率
  coopTokens: 2,         // 同時に攻撃してくる敵の数
  reviveR: 1.5, reviveF: 120, reviveHp: 40, // 倒れた相方のそばにいると起こせる（距離・時間・戻る体力）

  // 助け合い（2人協力だけ）
  tossDmg: 1.3, tossPts: 300, tossVy: 3.2, tossMax: 6,  // トス：浮いた敵を相方が拾う。打ち上げ直すのは tossMax 回まで
  shareR: 4.5, shareHeal: .5,                           // 回復を分ける：近くの相方も（この割合）
  rescuePts: 500, rescueHp: 5, rescueInv: 30,           // 救出：相方をつかんでいる・殴り続けている敵を叩く
  backR: 2.0, backDmg: 1.15, backTaken: .85,            // 背中合わせ：近くにいると与える・受けるダメージが変わる
  uniteR: 2.5, uniteWindow: 24, uniteArea: 4.5, uniteDmg: 40, // 合体技：ゲージ満タン＋そばで2人が全方位
  gaugeHit: 3, gaugeToss: 8, gaugeRescue: 20, gaugeRevive: 20,
  giveR: 1.5,                                           // 装備を渡せる距離

  // 叩きつけ・巻き込み（吹き飛んだ敵）
  flyV: 1.6,             // この速さ（m/秒）より速く横へ飛んでいる敵は「吹き飛び中」
  slamDmg: 8, slamPts: 200,  // 壁に叩きつける
  bowlDmg: 6, bowlPts: 150,  // 飛んだ敵がほかの敵を巻き込む
  glassDmg: 10,              // 飛んだ敵がガラスケースを割る
  trapCycle: 180, trapSafe: 110, trapWarn: 30, trapR: .5, trapDmgE: 10, trapDmgP: 6, trapCd: 50, trapMinDepth: 2, // トゲ床（DESIGN 17章）：周期・安全・予告のフレーム・当たる半径・敵／自分へのダメージ・同じ相手に当たる間隔・出る階
  altarHp: 20, altarBonus: 1.2, altarMin: 2, // 血の祭壇：捧げる体力（1は残る）・装備のレア度の上乗せ・最低レア度（2＝レア）
  streakF: 150, streakMin: 3, streakPts: 100, streakHeat: 4, // 連続撃破：つながる間のフレーム・始まる数・得点（超えた数×）・ヒートゲージ
  mimicRate: 18, mimicMinDepth: 2, // ミミック（DESIGN 18章）：箱が化けた強敵になる割合（％。位置から決める）・出る階
  poisonF: 30, poisonDmgP: 2, poisonDmgE: 3, poisonR: .62, poisonMinDepth: 3, // 毒の沼（DESIGN 19章）：ダメージの間隔・自分／敵へのダメージ・当たる半径・出る階（自分は沼では倒れない＝体力1は残る）
  rageAt: .5, rageDmg: 1.3, rageSpd: 1.2, // ボスの怒り：体力がこの割合を切ると攻撃力と速さが上がる
  fmodRate: 60, fmRushSpd: 1.15, fmFrailHp: .75, fmFrailDmg: 1.25, fmHordeAdd: 1, fmHordePts: 1.3, fmRichRe: .6, // 階の特色（DESIGN 22章）：2階から約6割の階に付く。疾風＝敵が速い／宝＝外れを引き直す／もろい＝敵の体力×、攻撃×／大群＝1部屋の先頭の敵が＋1、得点×
  perfectMin: 3, perfectPts: 200, // パーフェクト：敵が3体以上の部屋を無傷で片付けると得点
  bombFuse: 36, bombR: 1.9, bombDmg: 14, bombDmgE: 20, // 爆弾魔（DESIGN 26章）：倒してから爆発までのフレーム（接地してから数える）・爆発の半径・自分／敵へのダメージ
  throwerMin: 2.2, throwerMax: 6.5, throwerCd: 110, throwerWind: 26, projSpd: 5.2, projDmg: 7, projR: .38, projLife: 150, // 瓶投げ（DESIGN 27章）：逃げ始める近さ・投げる最大の距離・投げる間隔・振りかぶり(F)・瓶の速さ(m/秒)・ダメージ・当たる半径・飛ぶ長さ(F)
  barrelR: 2.3, barrelDmg: 28, barrelPts: 300, barrelStun: 26, // 爆発樽（DESIGN 16章）：爆発の半径・敵へのダメージ・得点・ボスのひるみ
  koBlow: 4.4,               // とどめの1発は吹き飛ばす
  kickBlow: 3.2,             // 上段回し蹴りも吹き飛ばす

  // 特殊な部屋
  specialRate: .7,       // 脇の部屋が特殊な部屋（保管庫・挑戦・闘技場・休憩室）になる割合
  pathSpecial: .15,      // 1本道の部屋が挑戦・闘技場になる割合
  challengeF: 1800,      // 挑戦部屋の制限時間（30秒）
  arenaWaves: 3,         // 闘技場の波の数
  restHeal: 25,          // 休憩室に入ると回復

  // 敵が増える
  mixRate: .35,          // 2階から、新しい敵（enemies.js の from）が混ざる割合
  eliteGuard: .35, eliteRate: .12, eliteHp: 1.7, eliteDmg: 1.25, eliteScale: 1.12, // 強敵（金色）。2階から

  // 事件（rooms.js の CASE）
  cluePts: 1000, clueBoss: .75, // 証拠：1階に1つ（ガラスケースの中）。ボスの前に拾うとボスの体力がこの倍率
  solvePts: 10000, solveAll: 5000, // 黒幕を倒すと事件解決（証拠を全部集めていれば上乗せ）

  // 階ごとの強化（drops.js の PERKS。階段を下りたときに3つから1つ）
  perkHp: 20, perkFist: .15, perkKick: .2, perkIron: .15, perkDrain: 1, perkSpd: .15,

  // メリケンサックの特殊効果（drops.js の KNUCKLE_FX）
  fxRate: [.25, .45, .6, 1], // 段ごとの、特殊効果つきで出る割合
  bleedF: 120, bleedDps: 3.6, shockStun: 8, heavyPush: 1.6, drainHp: 1.5,

  // ハクスラ（装備・レベル・倉庫）
  bagMax: 12, stashMax: 40,         // 持ち物（1回の挑戦の中）・倉庫（持ち越す）
  affScale: .12,                    // 能力の値が1階ごとに伸びる割合
  rarMagic: .32, rarRare: .09, rarLegend: .012, // レア度の出やすさ（掘り出し% で増える）
  lvMax: 60, lvHp: 4, lvDmg: .02,   // レベル1つで体力+4・与えるダメージ+2%
  xpBase: 60, xpPow: 1.6, xpDepth: .25, xpElite: 3, // 次のレベルまで xpBase×Lv^xpPow。経験値は敵の得点÷10×（1＋深さ×xpDepth）
  checkEvery: 5,                    // 5階ごとに、次からそこから始められる（1・6・11…）
  packAdd: 2,                       // 部屋の敵を増やす（1階は1体）
  critMul: 1.6,
  boomDmg: 14, boomR: 1.8, thornsDmg: 4,
  eliteMod: { fastSpd: 1.35, toughHp: 1.4, strongDmg: 1.3, vampHeal: .5 },

  // 爽快感（2026-12-04 利用者「囲まれてボコボコにされる」）
  playerDmg: 1.8,        // プレイヤーの技のダメージ倍率（格闘の芯の数値は対戦用。ダンジョンはこれで合わせる）
  invAfterHit: 24,       // 食らい終わったあとの無敵（袋叩きを防ぐ）
  mobPush: 1.35,         // 雑魚は当てると大きく下がる
  hitStopP: 3, hitStopKO: 7, shakeKO: .07, // 当てたとき・倒したときの止まりと揺れ
  gaugeMax: 100, gaugeHitP: 9, gaugeHurt: 1.2, allGauge: 100, // 全方位はゲージで出す（当てると・食らうと溜まる）
  autoFaceR: 2.6,        // 攻撃を押したら、この距離までの一番近い敵へ向く

  // 鉄拳らしさ（2026-12-04 利用者「T のダンジョンにさらに鉄拳要素を。爽快感につながるところを強化」。DESIGN 15章）
  heatMax: 100, heatHit: 5, heatKill: 10, heatCounter: 15, heatHurt: .6, // ヒートのゲージ：当てる・倒す・カウンター・食らうで溜まる
  heatF: 600, heatKillF: 60, heatCapF: 900,  // ヒートの長さ（10秒）。ヒート中に倒すと延びる（上限 15秒）
  heatDmg: 1.2, heatSpd: 1.2, heatChip: .25, // ヒート中：与えるダメージ・速さ・ガードの上から削る割合
  heatBurstR: 2.6, heatBurstDmg: 6, heatBurstInv: 30, // ヒートバースト：周りを弾き飛ばす（ボスはひるむだけ）
  splatF: 46, splatPts: 300,                 // 壁やられ：吹き飛んだ敵が壁に貼りついて、追撃できる
  counterStun: 48, counterStop: 12, counterPts: 100,
  // パリィ（2026-12-15 アーケード化）：敵の攻撃が当たる直前（parryWin F 以内）にガード入力（上ガード・下ガード・後ろ入力）を押した瞬間だけ成立。自動ガードとは別
  parryWin: 8, parryWinHeavy: 14, parryInv: 24, parryStun: 54, parryStunBoss: 30, parryStop: 10, parryPts: 150, heatParry: 12,
  // パリィ後のカウンター：parryCtrWin F のあいだ、その敵へのダメージが parryCtrMul 倍（得点は最初の1発だけ）
  parryCtrWin: 66, parryCtrMul: 2, parryCtrPts: 250,
  // パリィ連鎖（アーケード化 ④）：パリィが決まるたびに連鎖+1。得点が (1 + (連鎖-1)×chainStep) 倍（1発目は等倍。最大 chainMax 連鎖）。被弾か chainF F（約10秒）パリィなしで途切れる
  chainStep: .5, chainMax: 7, chainF: 600,
  // 今日のダンジョン（3階建て）：黒幕を倒すと CLEAR。クリアボーナス＋ arcadeParSec（秒）より早いぶんだけ1秒ごとに arcadeTimePts 点
  arcadeClearPts: 10000, arcadeParSec: 600, arcadeTimePts: 80, // 10分より早いぶん1秒80点（6分クリアで +19200）
  // 結果画面のランク（得点のしきい値。仮の数字：遊んでみて調整）
  ranks: [['S', 30000], ['A', 15000], ['B', 6000], ['C', 0]],
  // 今日のダンジョン（3階クリア）用。ボットの実測（パリィなし・クリア時で約13万点）を B の目安にした。パリィを使いこなす人が A〜S になる想定。遊んで調整
  ranksDaily: [['S', 200000], ['A', 150000], ['B', 90000], ['C', 0]],
  // カウンターヒット：敵の出だし〜持続を潰すと膝から崩れる
  jugMax: 14, jugBoss: 7,                    // 空中コンボの上限（超えたら落ちる。ボスは短い）
  screwVy: 2.5, screwF: 26, screwPts: 200,   // スクリュー：空中の敵に回し蹴り・旋風脚で、きりもみさせて拾い直す（1コンボ1回）
  tenPts: 2000,                              // 10連コンボを最後まで出し切った
  elecWin: 3, elecDmg: 1.35, elecPts: 300,  // 雷神拳：当たった瞬間（止まっている間＋3F）に必殺ボタン
  armorTaken: .5,                            // パワークラッシュ：出だし〜持続は殴られても止まらない（受けるダメージはこの割合）

  // 全方位技（囲まれたとき）
  allRangeCost: 8, allRangeMinHp: 1,

  // 拾う物
  pickR: .7,             // 拾える距離
  hpMax: 100,

  // 演出
  shardMax: 150, voiceMax: 8,

  hashEvery: 60,
};
