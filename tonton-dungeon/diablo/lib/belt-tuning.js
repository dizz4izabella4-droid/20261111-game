/* ベルトスクロール：調整値（数値だけ。ここを変えてもコードは触らない）
   長さは m、時間はフレーム（60F＝1秒）。判定の箱は「体格比」（1.0＝1.60m、格闘と同じ BODY） */
window.BELT = window.BELT || {};
BELT.TUNING = {
  // カメラ（見た目だけ。進行には関係しない）
  camPitch: 13,          // 見下ろす角度（度）。3本のラインの足元が重ならない角度
  camDist: 7.2,          // カメラから中のラインまでの距離
  camH: 1.25,            // 注視点の高さ
  camFov: 40,            // 縦の画角（16:9 のとき）
  camFollow: .12,        // 追う速さ

  // ライン（案1）
  laneZ: [-1.0, 0, 1.0], // 奥・中・手前の z（m）
  laneMoveF: 7,          // ライン移動にかかるフレーム（移動中は無防備）
  laneCap: 3,            // 1ラインに同時に入れる敵の数
  screenHalf: 3.9,       // 画面の半分の幅（m）。プレイヤーはこの内側（端から margin）
  screenMargin: .45,
  maxSep: 6.6,           // 2人が離れられる幅

  // 敵
  enemyMax: 6,           // 画面内の敵の上限
  attackTokens: 2,       // 同時に攻撃してくる敵の数
  enemySpeed: 1.6,       // 敵の歩く速さ（m/秒。G の前歩きは 2.1）
  koRemoveF: 70,         // 倒れてから消えるまで

  // 2人協力
  coopCount: 1.5,        // 2人のときの敵の数の倍率（切り捨て）
  coopHp: 1.3,           // 2人のときの敵の体力の倍率
  coopProration: .02,    // 2人でお手玉するとき、1発ごとに追加で下がる補正
  coopProrationMin: .5,
  launchCap: 8,          // 浮かせがこの回数を超えると、浮かせが弱くなる（G の補正を共有コンボにも）
  relay: { pts: 200, heal: 2, maxN: 8 }, // 2人で交互に浮いた敵を叩く「リレー」：点は pts×回数、2回目から2人の体力が heal 回復（maxN 回まで）
  // ごほうび：コンボの締め（comboMin ヒット以上で 回数×回数×comboPts 点）、区切りのクリア（parF より早いほど1秒 secPts 点、被弾なしで noHitPts 点）
  bonus: { comboMin: 10, comboPts: 6, parF: 1800, secPts: 50, noHitPts: 3000 },
  // 難しさ（0 やさしい・1 ふつう・2 むずかしい）：敵から受けるダメージ・敵の体力・同時に攻撃してくる数
  diff: { names: ['やさしい', 'ふつう', 'むずかしい'], dmg: [.65, 1, 1.3], hp: [.85, 1, 1.2], tok: [-1, 0, 1] },
  // ギルティらしさ：壁張り付き（画面ロック中に吹き飛んだ敵が画面の端に張り付く）→ 次の1発で WALL BREAK
  wall: { stickF: 55, pts: 2000, tension: 25, posF: 600, posMul: 1.1 },
  // 一撃必殺：テンション100で 必殺＋RC。目の前（全ライン）の一番近い敵を倒す（ボスは体力の ikBoss 割）
  ik: { range: 2.4, ikBoss: .25, pts: 5000 },
  // DANGER TIME：画面ロックが始まると chance の確率で、wait 後に len のあいだ。お互いのダメージ dmg 倍、カウンターは MORTAL COUNTER（mortal 倍）
  danger: { chance: .3, wait: 240, len: 600, dmg: 1.3, mortal: 1.5 },
  // フォルトレスディフェンス（ガード中に P＋K）：テンションを毎フレーム drain 使い、ガードした相手を push で押し返す
  fd: { drain: .35, push: 3.2 },
  // デッドアングルアタック（ガード中に 前＋HS）：テンション cost
  dead: { cost: 50 },
  // ネガティブペナルティ：敵がいるのに下がり続けると（negF フレーム）テンション0
  neg: { negF: 200 },
  startSword: true,      // 始めから剣を持つ（確かめ用に切れる）
  // でかい物：続けて出す段・歩きの遅さ（倍率）・大回転の出だしの無敵
  heavy: { chain: ['h_swing', 'h_back', 'h_slam'], walk: .72, spinInv: 12 },
  // ピンチ：体力が hp 以下のあいだ、与えるダメージが mul 倍
  pinch: { hp: 25, mul: 1.25 },
  // 2人の合体技：2人が windowF フレーム以内に必殺（↓なし）を押すと、画面の敵すべてを吹き飛ばす
  team: { windowF: 30, cost: 12, minHp: 5, cdF: 600, dmg: 30, bossDmg: 28, inv: 50 },
  // ボスの怒り：体力が at 以下で1回。速さ・休みの短さが変わり、地ならし（跳んでよける）を使い、仲間を呼ぶ
  rage: { at: .5, spd: 1.25, cool: .6, inv: 45, quakeP: .045, quakeRange: 2.6, call: ['thug', 'thug'] },
  tossVy: 7.2,           // トスの打ち上げ
  tossVxMax: 3.2,
  reviveR: .9, reviveF: 90, reviveHp: 30, // 倒れた相方の近くでしゃがみ続けると復活

  // 空中コンボ（ボス以外の敵に効く。格闘の本体は変えず、ベルトの進行で足し引きする）
  juggle: {
    gravity: .72,          // 浮いた敵の重力（G の何倍か）
    gravityPerHit: .012,   // ヒット数が増えるほど少しずつ重くなる
    maxHits: 30,           // これを超えると手伝いが切れて、G のとおりに落ちる
    minStun: 28,           // 浮いた敵ののけぞりの下限（空中で受け身を取らない）
    groundStun: 4,         // 地上の敵ののけぞりに足す
    launchVy: 5.6,         // 打ち上げの速さの上限（地上の技が届く高さ）
    relayVy: 4.8,          // 相方が直前に当てた浮いた敵を叩くと、高く浮き直す
    followVy: 1.8,         // 空中の技を当てた側も少し浮く（追いかけやすく）
    hpMul: 1.3,            // コンボの途中で倒れないように、敵の体力を増やす（ボスは変えない）
  },

  // 敵の掴み
  grab: {
    holdF: 75,             // 投げられるまでのフレーム
    perPress: 7,           // ボタンを1回押すごとに延びるフレーム
    maxF: 270,             // どれだけ連打してもここで投げられる
    escapePresses: 14,     // 相方がいないとき（1人・相方が倒れている）は、この回数で振りほどける
    safeF: 45,             // 放されたあとの無敵
    armorDmg: 8,           // 掴みの構え中は、威力がこれ未満の打撃ではひるまない（S 以上・投げた物で止まる）
  },

  // 全方位技
  allRangeCost: 8,       // 払う体力
  allRangeMinHp: 1,

  // ライン飛ばし・吹き飛ばし
  laneKnockF: 10,        // 隣のラインへ飛ぶフレーム
  flyHitSpeed: 2.4,      // この速さ以上で飛んでいる敵は、ほかの敵・ガラスにぶつかる
  flyHitDmg: 6,

  // アイテム
  pickR: .45,            // 拾える距離
  itemGrav: 15,

  // ガラス・演出
  glassStopBig: 6,       // 大きなガラスが割れた瞬間のヒットストップ（状態の中）
  glassStopSmall: 0,
  shardMax: 150,         // 破片の上限（見た目）
  voiceMax: 8,           // 同時に鳴る音の上限（見た目）

  // やられ判定（体格比の箱 [x0, x1, y0, y1]。モデルの形は使わない。大型は bigScale 倍）
  hurt: {
    stand: [-.14, .14, 0, 1.0],
    crouch: [-.15, .17, 0, .65],
    air: [-.2, .2, -.05, .55],
    lane: [-.14, .14, 0, 1.0],
  },
  bigScale: 1.25,
  // 攻撃判定の高さ（体格比）。G の技は横がリーチ、高さは段で決める（DESIGN 3-1）
  reachAdj: -.2,          // G のリーチ（相手の中心まで）を箱どうしの重なりに直すときの補正（m）
  atkY: { high: [.72, 1.05], mid: [.42, .85], low: [0, .3], over: [.5, .95] },

  // G の数値をベルトだけで上書きする値（空なら G のまま）
  gOverride: {},

  // 入力（記録・再生の確認）
  hashEvery: 60,
};
