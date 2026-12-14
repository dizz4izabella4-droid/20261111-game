/* ===== 格闘家（T・G 共通） ===== */
// 体格比 1.0 の長さ（m）。方針書の例は 1.8m だが、利用者の判断で見本の体（標準の体格）の身長 1.60m に合わせた（2026-12-01）。全キャラ共通（キャラごとには変えない）
const BODY = 1.6;
const LANE_Z = .75, DT = 1 / 60;
let STAGE_L = -(7.5 / 2 - .15) * BODY, STAGE_R = (7.5 / 2 - .15) * BODY; // ステージ幅 7.50（体格比・全モード共通）。ベルトスクロールは画面の端に合わせて毎フレーム置き換える（CF_CORE.setArena）
const nearWall = (x, dir, m) => dir > 0 ? x > STAGE_R - m : dir < 0 ? x < STAGE_L + m : (x > STAGE_R - m || x < STAGE_L + m); // 壁の近く（dir＝向き。0 ならどちらの壁でも）
/* S：体格・移動。ルーク（sf6_luke_data.json）の値。距離は Shoryu の単位 × SF_K（0.56＝ルークの身長を体格比 1.0 に）。体格比 1.0＝BODY（m）、1F＝1/60秒
   歩き 前0.047・後ろ0.032（/F）、前ダッシュ 19F・1.47、バックステップ 23F・0.75（1〜15F 投げ無敵）、ジャンプ 跳び出し4F・空中38F・着地3F、最高点2.12、横 前1.90・後ろ1.52、投げ間合い 0.8（相手の体の半分 0.15 を足した中心間の距離） */
const SFK = .56;
const CH_F = 40; // 溜めに要る長さ（F）
const SFM = { walkF: .047 * SFK * BODY * 60, walkB: .032 * SFK * BODY * 60, dashF: 19, dashD: 1.47 * SFK * BODY, backF: 23, backD: .75 * SFK * BODY, backThrowInv: 15, jumpF: 42, preJ: 4, jumpH: 2.12 * SFK * BODY, jumpX: 1.90 * SFK * BODY, jumpXB: 1.52 * SFK * BODY, start: 1.60 * BODY, push: .30 * BODY, throwX: [.15 * BODY, (.8 * SFK + .15) * BODY] };
// ジャンプは1フレームずつの計算（速さ→位置の順）で、ちょうど air フレームで着地・最高点 jumpH になる重力と初速
SFM.air = SFM.jumpF - SFM.preJ; SFM.g = SFM.jumpH / (DT * DT * Math.floor(SFM.air / 2) * Math.ceil(SFM.air / 2) / 2); SFM.vy = SFM.g * DT * (SFM.air + 1) / 2; { let y = 0, v = SFM.vy, n = 0; do { v -= SFM.g * DT; y += v * DT; n++; } while (y > 0 && n < 200); SFM.mvF = n - 1; } // 横に動くフレーム数（着地のフレームは動かない）を物理と同じ計算で数える
SFM.vx = SFM.jumpX / (SFM.mvF * DT); SFM.vxB = SFM.jumpXB / (SFM.mvF * DT); // 着地のフレームは横に動かないので air−1 フレームで進む
/* T：バックダッシュ（←←）。元ネタの傾向に合わせたオリジナル値 */
const TFM = { backF: 20, backD: .50 * BODY, wsF: 12, throwI: 12, throwEnd: 40, techF: 20 };
let MODE = 'T'; // 'T' 鉄拳風 / 'G' ギルティ風 / 'S' ストリート風（sf.js）

/* 通常技。hits の st=発生 act=持続（フレーム）、h=段、hs/bs=ヒット／ガード硬直。lvl はガトリングの段階 */
/* 基本攻撃だけで遊ぶ（2026-12-01）：必殺技・スーパーアーツ・アシスト・自分の技（技1〜3・必殺技の枠）・G の覚醒必殺技を止める。
   コードと保存データ（.fighter.glb の moves・specials）は残してあるので、false に戻せば元どおり。作った技をセットできる仕組みも残っている */
const BASIC_ONLY = true; // T・G だけに効く。S は方針書（DESIGN.md 6-7）の赤の技一式で遊ぶ
const basicOnly = () => BASIC_ONLY && MODE !== 'S';
// 4ボタン：P＝弱P、HP＝強P、LK＝弱K、K＝強K。その強さの技がないモード（T・G）は P／K の技を出す
function nmPick(NM, pre, inp) {
  if (MODE === 'G') { const b = inp.btn || (inp.P ? 'P' : 'K'); if (NM.cS && pre === '' && b === 'S') return NM[inp._near ? 'cS' : 'fS']; return NM[pre + b] || NM[b] || NM.P; } // 対戦の G：S は距離で近S／遠S
  if (MODE === 'S') { const b = inp.btn || 'L'; if (pre === '' && b === 'M' && inp.fwd && NM.fM) return NM.fM; return NM[pre + b] || NM[b]; } // S：弱・中・強（6中は前＋中）
  const k = inp.btn && NM[pre + inp.btn] ? inp.btn : (inp.P ? 'P' : 'K'); return NM[pre + k];
}
const TK = (pose, i, act, rec, blk, hit, o) => N(pose, i - 1, act, rec, Object.assign({}, o, { hit: Object.assign({ hs: hit + act + rec, bs: blk + act + rec }, o.hit) })); // T：元ネタの表記（発生・ガード時・ヒット時）から作る
const N = (pose, st, act, rec, o) => Object.assign({ pose, total: st + act + rec, hits: [Object.assign({ st, act, h: 'mid', hs: 16, bs: 10, push: .15 }, o.hit)] }, o, { hit: undefined });
const NORMALS = {
  /* T（2026-12-04 元ネタ準拠に作り直し）：TK(ポーズ, 発生, 持続, 硬直, ガード時, ヒット時, 情報)。発生は元ネタどおり「押したフレームを1」で数えた値。
     最速は10F（ジャブ）。ガード時 -10 以下は 10F の技で確定反撃。ダメージは元ネタの体力180を100に直した目安。ch＝カウンターヒット時だけ変わる性質 */
  T: {
    jab: TK('jab', 10, 2, 9, 1, 8, { name: 'ジャブ（1）', lunge: .5, chain: { HP: 'p12' }, hit: { dmg: 3, reach: .6, h: 'high', push: .12 } }),
    p12: TK('cross', 9, 2, 13, -1, 6, { name: '1,2（2発目）', lunge: .5, hit: { dmg: 4, reach: .68, h: 'high', push: .22 } }),
    cross: TK('cross', 10, 2, 10, 0, 7, { name: 'ストレート（2）', lunge: .6, hit: { dmg: 4, reach: .66, h: 'high', push: .2 } }),
    fkick: TK('fkick', 13, 3, 16, -3, 6, { name: '前蹴り（3）', lunge: .4, hit: { dmg: 7, reach: .86, h: 'mid', push: .35 } }),
    hkick: TK('hkick', 12, 3, 20, -9, 5, { name: '上段回し蹴り（4）', lunge: .3, hit: { dmg: 9, reach: .9, h: 'high', push: .45, ch: { down: true } } }),
    cpunch: TK('cpunch', 10, 2, 9, -5, 6, { name: 'しゃがみジャブ（↓1）', crouch: true, hit: { dmg: 3, reach: .56, h: 'smid', push: .1 } }),
    d4: TK('ckick', 12, 2, 18, -13, -2, { name: 'ローキック（↓4）', crouch: true, hit: { dmg: 4, reach: .9, h: 'low', push: .15 } }),
    sweep: TK('sweep', 16, 3, 24, -15, 3, { name: '足払い（↓3）', crouch: true, hit: { dmg: 6, reach: .98, h: 'low', push: .3, ch: { down: true } } }),
    df1: TK('jab', 13, 2, 15, 1, 8, { name: 'ミドルパンチ（↘1）', lunge: .6, hit: { dmg: 6, reach: .7, h: 'mid', push: .2 } }),
    df2: TK('upper', 15, 3, 22, -13, 0, { name: 'アッパー（↘2・浮かせ）', lunge: .4, hit: { dmg: 8, reach: .66, h: 'mid', push: .1, launch: true } }),
    ws1: TK('cross', 11, 2, 14, -2, 5, { name: '立ち途中ジャブ（立ち途中1）', lunge: .5, hit: { dmg: 6, reach: .68, h: 'mid', push: .2 } }),
    ws2: TK('upper', 15, 3, 23, -13, 0, { name: '立ち途中アッパー（立ち途中2・浮かせ）', lunge: .4, hit: { dmg: 10, reach: .68, h: 'mid', push: .1, launch: true } }),
    ws4: TK('fkick', 11, 3, 16, -5, 6, { name: '立ち途中キック（立ち途中3・4）', lunge: .3, hit: { dmg: 8, reach: .86, h: 'mid', push: .35 } }),
    jkick: N('jkick', 6, 10, 4, { name: '飛び蹴り', air: true, hit: { dmg: 7, reach: .72, h: 'mid', hs: 20, bs: 12, push: .35 } }),
    jpunch: N('jpunch', 5, 8, 4, { name: '飛びパンチ', air: true, hit: { dmg: 5, reach: .6, h: 'mid', hs: 16, bs: 10, push: .2 } }),
    dashP: N('cross', 10, 4, 18, { name: 'ダッシュストレート', slide: true, lunge: 2.6, hit: { dmg: 9, reach: .72, h: 'mid', hs: 20, bs: 12, push: .45 } }),
    dashK: N('sweep', 11, 5, 26, { name: 'スライディング', slide: true, crouch: true, lunge: 3.2, hit: { dmg: 8, reach: .98, h: 'low', bs: 16, push: .4, down: true } }),
  },
  G: { // 5ボタン P・K・S・HS・D（元ネタ準拠。数値はオリジナル）。最速 5F（DESIGN.md 6-6）。lvl の小さい順にガトリング（P→K→S→HS→D）
    P: N('jab', 4, 3, 8, { name: '5P', lvl: 1, self: true, lunge: .3, hit: { dmg: 3, reach: .6, hs: 13, bs: 9, push: .1 } }),
    K: N('fkick', 5, 3, 11, { name: '5K', lvl: 2, lunge: .4, hit: { dmg: 5, reach: .8, hs: 15, bs: 10, push: .15 } }),
    S: N('cross', 7, 3, 14, { name: '5S', lvl: 3, jc: true, lunge: .4, hit: { dmg: 8, reach: .9, hs: 17, bs: 12, push: .2 } }),
    H: N('hkick', 10, 4, 19, { name: '5HS', lvl: 4, lunge: .3, hit: { dmg: 12, reach: 1.0, hs: 20, bs: 14, push: .4 } }),
    D: N('upper', 19, 3, 21, { name: '5D（中段・浮かせ）', lvl: 5, jc: true, hit: { dmg: 9, reach: .8, h: 'over', hs: 20, bs: 12, push: .1, launch: true } }),
    dP: N('cpunch', 4, 3, 8, { name: '2P', lvl: 1, self: true, crouch: true, hit: { dmg: 3, reach: .56, hs: 13, bs: 9, push: .1 } }),
    dK: N('ckick', 5, 3, 11, { name: '2K', lvl: 2, crouch: true, hit: { dmg: 4, reach: .9, h: 'low', hs: 14, bs: 10, push: .15 } }),
    dS: N('cpunch', 7, 4, 13, { name: '2S', lvl: 3, crouch: true, hit: { dmg: 7, reach: .85, hs: 16, bs: 11, push: .2 } }),
    dH: N('upper', 9, 5, 20, { name: '2HS（対空・浮かせ）', lvl: 4, jc: true, hit: { dmg: 11, reach: .75, hs: 20, bs: 14, push: .1, launch: true } }),
    dD: N('sweep', 9, 3, 21, { name: '2D（足払い）', lvl: 5, crouch: true, hit: { dmg: 8, reach: 1.0, h: 'low', bs: 14, push: .3, down: true } }),
    jP: N('jpunch', 4, 6, 8, { name: 'jP', lvl: 1, self: true, air: true, hit: { dmg: 4, reach: .62, h: 'over', hs: 15, bs: 9, push: .12 } }),
    jK: N('jkick', 6, 8, 10, { name: 'jK', lvl: 2, jc: true, air: true, hit: { dmg: 6, reach: .78, h: 'over', hs: 16, bs: 10, push: .2 } }),
    jS: N('jpunch', 7, 6, 10, { name: 'jS', lvl: 3, air: true, hit: { dmg: 8, reach: .8, h: 'over', hs: 17, bs: 11, push: .2 } }),
    jH: N('jkick', 9, 6, 12, { name: 'jHS', lvl: 4, air: true, hit: { dmg: 11, reach: .85, h: 'over', hs: 19, bs: 12, push: .25 } }),
    jD: N('jkick', 9, 6, 12, { name: 'jD', lvl: 5, air: true, hit: { dmg: 9, reach: .8, h: 'over', hs: 18, bs: 12, push: .3, down: true } }),
    dashP: N('cross', 7, 4, 14, { name: 'ダッシュP', lvl: 2, slide: true, lunge: 3.4, hit: { dmg: 9, reach: .74, hs: 18, bs: 10, push: .3 } }),
    dashK: N('sweep', 9, 5, 20, { name: 'スライディング', lvl: 2, slide: true, crouch: true, lunge: 3.6, hit: { dmg: 10, reach: .98, h: 'low', bs: 12, push: .3, down: true } }),
    sP: N('upper', 9, 5, 16, { name: '覚醒・昇天拳', lvl: 4, hit: { dmg: 30, reach: .8, h: 'mid', hs: 40, bs: 20, push: .2, launch: true } }),
  }
};

/* コマンド必殺技（T・G共通。G は少し軽い）。hits が空の飛び道具は anim で構えを動かす */
function mkSpecials(G) {
  const k = G ? .78 : 1, r = v => Math.round(v * k);
  return {
    hadou: { name: '裂空弾', pose: 'cross', sp: true, lvl: 3, total: G ? 40 : 46, hits: [], anim: { st: 12, act: 6 },
      proj: { at: 12, speed: G ? 5.2 : 4.4, life: 110, name: '裂空弾', dmg: r(12), h: 'mid', hs: 18, bs: 14, push: .3, chip: 2 } },
    dp: N('upper', 4, 9, 30, { name: '天衝拳', sp: true, lvl: 3, invuln: 9, hop: 3.4, hit: { dmg: r(15), reach: .72, h: 'mid', hs: 30, bs: 16, push: .1, launch: true } }),
    tatsu: { name: '旋風二段脚', pose: 'hkick', sp: true, lvl: 3, total: 44, travel: 1.9, travelEnd: 26,
      hits: [{ st: 10, act: 4, dmg: r(7), reach: .8, h: 'mid', hs: 18, bs: 10, push: .05 }, { st: 19, act: 5, dmg: r(8), reach: .85, h: 'mid', hs: 22, bs: 12, push: .4, down: true }] },
    rageArt: N('upper', 14, 5, 34, { name: '起死回生', sp: true, invuln: 16, lunge: 2.4, slide: true, hit: { dmg: 30, reach: .95, h: 'mid', hs: 40, bs: 22, push: .3, down: true } }),
  };
}
const SPECIALS = { T: mkSpecials(false), G: mkSpecials(true) };
/* キャンセルの実験用に、各モード1つだけ必殺技を入れる（2026-12-01）。挙動は元ネタ準拠、数値はオリジナル。ほかの必殺技は止めている（コードは残す） */
const SP_SAMPLE = { S: null, T: ['wgf', 'ewgf'], G: ['gunflame'] };
// T：風神拳（→ N ↓↘＋右P）。上段・浮かせ・ガードされると -10。通常技からはキャンセルできない（鉄拳どおり）
SPECIALS.T.wgf = N('upper', 14, 2, 30, { name: '風神拳', sp: true, key: 'wgf', hit: { dmg: 14, reach: .78, h: 'high', hs: 30, bs: -10 + 2 + 30, push: .1, launch: true } });
// T：雷神拳（↘と右Pを同じフレーム＝最速入力）。発生が早く、ガードされても +5
SPECIALS.T.ewgf = N('upper', 10, 2, 25, { name: '雷神拳', sp: true, key: 'ewgf', hit: { dmg: 13, reach: .78, h: 'high', hs: 30, bs: 5 + 2 + 25, push: .1, launch: true } });
// G：地走り炎（↓↘→＋P）。地面を走る炎の飛び道具。通常技から必殺技キャンセルできる
SPECIALS.G.gunflame = { name: '地走り炎', pose: 'cpunch', sp: true, key: 'gunflame', lvl: 3, total: 46, hits: [], anim: { st: 13, act: 8 },
  proj: { at: 13, speed: 4.2, life: 95, name: '地走り炎', dmg: 7, h: 'mid', hs: 22, bs: 16, push: .25, chip: 1, ground: true } };
const CMD = { dp: [6, 2, 3], hadou: [2, 3, 6], tatsu: [2, 1, 4] };

/* 必殺技の枠に入れた自分の技（i：0＝裂空弾の枠 1＝天衝拳の枠 2＝旋風二段脚の枠）。強化版はダメージ1.3倍・出だし6F無敵 */
const SP_KEYS = ['hadou', 'dp', 'tatsu'], SP_SLOT_NAMES = ['裂空', '天衝', '旋風'];
function makeSpDef(m, P, i) {
  const d = Object.assign(makeMoveDef(m, P), { sp: true, key: SP_KEYS[i], own: true });
  d.exDef = Object.assign({}, d, { name: '強化・' + d.name, ex: true, invuln: 6, exDef: null, hits: d.hits.map(h => Object.assign({}, h, { dmg: Math.round(h.dmg * 1.3) })) });
  return d;
}

/* 撮った動きから作る技（3枠） */
function makeMoveDef(m, P) {
  const clip = m.clip.frames ? m.clip : parseMotion(m.clip), speed = m.speed || 1, a = analyzeMove(clip, P, speed);
  return { name: m.name, mocap: true, clip, speed, c0: clipFrame0(clip), total: a.total, hits: a.hits, lvl: 3, summary: moveSummary(a) };
}

/* S の投げ：投げたあとの有利がデータ（前投げ +19・後ろ投げ +14）になるよう、相手のダウンの長さと浮き、後ろ投げの戻りを決める（元ネタの傾向。数値はオリジナル） */
const THROW_S = { stunF: 13, stunB: 18, vy: 1.6, fwdEnd: 38, backEnd: 45 }; // ルーク：前投げ KD +19・後ろ投げ KD +14
const GETUP_BACK = .60 * BODY, SF_GETUP = 20; // SF_GETUP：S の起き上がり（動けない）フレーム // S の後ろ起き上がりで下がる距離（体格比 0.60。オリジナル値）
/* T：方向とボタンで技を選ぶ（元ネタの表記：1＝左P 2＝右P 3＝左K 4＝右K）。ws＝立ち途中（しゃがみから立ち上がる途中） */
function tkPick(NM, inp, fw, ws) {
  const b = inp.btn || (inp.P ? 'P' : 'LK');
  const T = ws && !inp.d ? { P: 'ws1', HP: 'ws2', LK: 'ws4', K: 'ws4' } : inp.d && fw ? { P: 'df1', HP: 'df2', LK: 'fkick', K: 'hkick' } : inp.d ? { P: 'cpunch', HP: 'cpunch', LK: 'sweep', K: 'd4' } : { P: 'jab', HP: 'cross', LK: 'fkick', K: 'hkick' };
  return NM[T[b]] || NM.jab;
}
const RAWK = ['P', 'HP', 'LK', 'K', 'D']; // 攻撃ボタン（先行入力の後始末）
let FX = null; // 演出（game.js が設定）：spark, pop, sfx, flash, slowmo, superFlash
/* ---------- 技の動きを判定の箱に合わせる（DESIGN.md 6-0「データが先、動きはあと」） ----------
   キャラの体格（P）ごとに、S の技のポーズの角度を少しずつ動かして、持続中に「殴る手首・蹴る足先」が攻撃判定の箱の中に来るようにする。
   動かすのはその技で使う腕（肩・肩の開き・肘）か脚（股・股の開き・膝）と、背中の曲げ・ひねりだけ。元のポーズから離れすぎないよう小さな重みで引き戻す */
const FIT_LIMB = { jab: ['l', 'arm'], cpunch: ['l', 'arm'], jpunch: ['l', 'arm'], cross: ['r', 'arm'], upper: ['r', 'arm'], fkick: ['r', 'leg'], hkick: ['r', 'leg'], ckick: ['r', 'leg'], sweep: ['r', 'leg'], jkick: ['l', 'leg'] };
const FIT_CACHE = new WeakMap();
function fitAttackPoses(P) {
  if (FIT_CACHE.has(P)) return FIT_CACHE.get(P);
  const R = buildRig(P), map = new Map(), v = new THREE.Vector3(), defs = [];
  for (const T of [...(typeof KITS !== 'undefined' ? Object.values(KITS).flatMap(k => [k.N, k.S]) : [NORMALS.S || {}, SPECIALS.S || {}]), NORMALS.GV || {}]) for (const k in T) { const d = T[k]; if (d && d.hits && d.hits[0] && d.hits[0].box && !d.wpn && FIT_LIMB[d.pose] && !defs.includes(d)) defs.push(d); } // 対戦の G の素手の技も（武器の技は剣で合わせる）
  for (const d of defs) {
    const [s, kind] = FIT_LIMB[d.pose], i = s === 'l' ? 0 : 1, b = d.hits[0].box, M = .15;
    // 箱（前 z・上 y、m）を少し内側に縮めた範囲
    const bx0 = Math.min(b[0], b[1]) * BODY, bx1 = Math.max(b[0], b[1]) * BODY, by0 = b[2] * BODY, by1 = b[3] * BODY, mx = (bx1 - bx0) * M, my = (by1 - by0) * M;
    const lo = [bx0 + mx, by0 + my], hi = [bx1 - mx, by1 - my], aim = [bx0 + (bx1 - bx0) * .75, (by0 + by1) / 2];
    const keys = kind === 'arm' ? [s + 'S', s + 'So', s + 'E', 'sp', 'tw'] : [s + 'H', s + 'Ho', s + 'K', 'sp'];
    const orig = POSES[d.pose], p = orig.slice();
    const tip = q => { applyPose(R, q, 0); R.root.updateMatrixWorld(true); if (kind === 'arm') { v.set(0, -.08, 0); R.wr[i].localToWorld(v); } else { v.set(0, -P.ankleY + .02, P.footL * .72); R.an[i].localToWorld(v); } return [v.z, v.y]; };
    const cost = q => { const t = tip(q); let c = 0; for (let j = 0; j < 2; j++) { const o = t[j] < lo[j] ? lo[j] - t[j] : t[j] > hi[j] ? t[j] - hi[j] : 0; c += o * o * 40; c += (t[j] - aim[j]) * (t[j] - aim[j]) * .5; }
      for (const k of keys) { const di = q[PI_(k)] - orig[PI_(k)]; c += di * di * .01; } return c; };
    let best = cost(p);
    for (let step = .4; step > .005; step /= 2) for (let it = 0; it < 30; it++) { let moved = false;
      for (const k of keys) for (const sg of [1, -1]) { const j = PI_(k), old = p[j]; p[j] = old + sg * step; const c = cost(p); if (c < best - 1e-9) { best = c; moved = true; } else p[j] = old; }
      if (!moved) break; }
    const t = tip(p); d.fitInBox = t[0] >= bx0 && t[0] <= bx1 && t[1] >= by0 && t[1] <= by1; // 確認用：箱の中に入ったか
    map.set(d, p);
  }
  FIT_CACHE.set(P, map); return map;
}
/* 系統（DESIGN.md 6-2）。いまは赤の技一式を共用し、速さ・攻撃力・受けるダメージだけ変えた仮の版（青・緑の技はまだない） */
const STYLES = { red: { label: '赤', sub: '標準', spd: 1, atk: 1, def: 1 }, blue: { label: '青', sub: '速い', spd: 1.15, atk: .95, def: 1.12 }, green: { label: '緑', sub: '重い', spd: .85, atk: 1.15, def: .85 } };
class Fighter {
  constructor(entry, side) {
    this.entry = entry; this.side = side; this.name = entry.name; this.P = entry.P; this.ST = STYLES[entry.style] || STYLES.red;
    this.kit = MODE === 'S' ? kitOf(entry) : null; this.R = buildRig(entry.P); S.add(this.R.root); this.fit = fitAttackPoses(entry.P);
    this.full = prepareFull(entry.scene); this.R.root.add(entry.scene);
    entry.scene.traverse(o => { if (o.isMesh && !o.userData.facePlate) { o.castShadow = true; o.frustumCulled = false; } });
    this.moves = (entry.moves || []).map(m => m ? makeMoveDef(m, entry.P) : null);
    this.spMoves = (entry.specials || [null, null, null]).map((m, i) => m ? makeSpDef(m, entry.P, i) : null);
    this.cur = STANCE.slice(); this.tmp = STANCE.slice(); this.burst = 100; this.sa = 0; this.hist = []; this.st = newStats(); this.hab = null; this.reset();
  }
  dispose() { this.R.root.remove(this.entry.scene); S.remove(this.R.root); if (this.wpn) { S.remove(this.wpn.sl); this.wpn = null; } }
  reset(x) {
    this.x = x != null ? x : (this.side < 0 ? -1 : 1) * (MODE === 'S' ? SFM.start / 2 : 1.1); this.y = 0; this.vx = 0; this.vy = 0; this.facing = this.side < 0 ? 1 : -1;
    this.hp = 100; this.shownHp = 100; this.state = 'idle'; this.sf = 0; this.atk = null; this.stun = 0; this.inv = 0; this.combo = 0; this.comboDmg = 0;
    this.back = false; this.crouch = false; this.walkPh = 0; this.jumps = 1; this.airDash = 1; this.tension = 0; this.wallBounced = false; this.air = false; this.lastFwd = 0; this.thr = null; this.thrownBy = null; this.rage = false; this.rageUsed = false; this.jgT = 0; this.prevBack = false; this.wallSplat = false; this.drive = 6; this.burnout = false; this.drBonus = 0; this.crumple = false; this.white = 0; this.whiteT = 0; this.ppT = 0; this.jug = 0; this.airReset = false; this.comboMul = 1; this.backRise = false; this.pg = false; this.pushBy = null; this.pst = 0; this.wsT = 0; this.ng = false; this.ggReset();
    this.R.root.rotation.y = this.facing > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  get grounded() { return this.y <= 0 && this.vy <= 0; }
  free() { return ['idle', 'walk', 'walkB', 'crouch', 'dash', 'land'].includes(this.state) && !(this.state === 'land' && this.sf < (MODE === 'S' ? (this.landRec || 3) : 4)); } // S は着地の隙3F（エアフラッシュナックルなどは技の値）
  normals() { if (MODE === 'S' && this.kit) return this.kit.N; return NORMALS[MODE === 'G' && GVS() ? 'GV' : MODE]; }
  startAtk(def, opts) {
    this._ub = true; // ボタンを使った（先行入力を消す。update の最後）
    this.atk = { def, f: 0, done: [], contact: false, hitConfirm: false, self: 0, super: !!(opts && opts.super), assist: !!(opts && opts.assist) };
    if (MODE === 'S' && this.fromStun != null && this.fromStun <= 2) this.atk.rev = true; // 動けるようになった最初の数Fで出した技＝リバーサル
    this.state = 'attack'; this.lastFwd = 0; if (!def.air && this.grounded) this.vx = 0;
    if (this.drBonus) { this.atk.dr = this.drBonus; this.drBonus = 0; }
    if (MODE === 'S') { this.atk.holdKey = this._holdKey || 'K'; this.atk.byBtn = this._byBtn || ''; this.atk.byKind = this._byKind || ''; this._holdKey = this._byBtn = this._byKind = null; }
    if (def.invuln) this.inv = Math.max(this.inv, def.invuln); if (def.hop && this.grounded) { this.vy = def.hop; this.y = .01; }
    if (def.sp) { this.hist.length = 0; if (FX && !(opts && opts.super)) FX.moveName(this, def.name); }
    if (def.mocap && FX) FX.moveName(this, def.name); FX && FX.sfx('swing', def.sp || def.sa ? 2 : def.total < 22 ? 0 : def.total < 34 ? 1 : 2);
  }
  recordDir(inp) { const f = this.facing, fwd = f > 0 ? inp.r : inp.l, back = f > 0 ? inp.l : inp.r; this.hist.push(inp.d ? (fwd ? 3 : back ? 1 : 2) : inp.u ? (fwd ? 9 : back ? 7 : 8) : fwd ? 6 : back ? 4 : 5); if (this.hist.length > 40) this.hist.shift();
    // 溜め（ソウマ）：後ろ・↓を押している長さ。CH_F 以上押してから離すと、10F の間は溜まったまま（chBk・chDk）
    const v = this.hist[this.hist.length - 1];
    if (v === 4 || v === 1 || v === 7) this.chB = (this.chB || 0) + 1; else { this.chBk = (this.chB || 0) >= CH_F ? 10 : Math.max(0, (this.chBk || 0) - 1); this.chB = 0; }
    if (v === 1 || v === 2 || v === 3) this.chD = (this.chD || 0) + 1; else { this.chDk = (this.chD || 0) >= CH_F ? 10 : Math.max(0, (this.chDk || 0) - 1); this.chD = 0; } }
  charged(w) { return w === 'B' ? (this.chB || 0) >= CH_F || this.chBk > 0 : (this.chD || 0) >= CH_F || this.chDk > 0; }
  motion(seq, win) { // 入力の履歴（テンキー表記・自分の向き基準）からコマンドを探す。最後の方向は8F以内、全体は20F以内（ヒットストップ中の入力も含む。win で全体の長さを変える）
    const H = this.hist, n = H.length; let pos = n - 1;
    for (let k = seq.length - 1; k >= 0; k--) { const lim = k === seq.length - 1 ? n - 8 : n - (win || 20); let f = -1; for (let i = pos; i >= Math.max(0, lim); i--) if (H[i] === seq[k]) { f = i; break; } if (f < 0) return false; pos = f - 1; }
    return true;
  }
  special(inp) {
    if (MODE === 'S') return this.sfSpecial(inp); // S：ルーク（sf.js）
    const SP = SPECIALS[MODE], allow = SP_SAMPLE[MODE]; let k = typeof inp.SP === 'string' ? inp.SP : null; this.lastSpBtn = !!(k && inp.SPbtn); // ボタン1つで出した（モダン）
    if (k && allow && !allow.includes(k)) k = allow[0]; // ボタンで出すときは、そのモードのサンプルの技
    if (!k && MODE === 'T') { // 風神拳：→ N ↓↘＋右P。↘が入ったのと同じフレームに右Pなら雷神拳
      if (inp.btn === 'HP' && this.motion([6, 5, 2, 3])) { const H = this.hist, n = H.length; k = H[n - 1] === 3 && H[n - 2] !== 3 ? 'ewgf' : 'wgf'; }
      if (!k) return null;
    }
    if (!k && MODE === 'G') { if (inp.btn === 'P' && this.motion(CMD.hadou)) k = 'gunflame'; else return null; }
    if (!k) { if (inp.P && this.motion(CMD.dp)) k = 'dp'; else if (inp.P && this.motion(CMD.hadou)) k = 'hadou'; else if ((MODE === 'S' ? inp.P : inp.K) && this.motion(CMD.tatsu)) k = 'tatsu'; }
    if (!k || (k === 'dp' && !this.grounded) || (allow && !allow.includes(k))) return null;
    const own = !BASIC_ONLY && this.spMoves && this.spMoves[SP_KEYS.indexOf(k)]; if (own) return own; // 自分の技が入っていればそちら
    if ((k === 'hadou' || k === 'gunflame') && FX && FX.hasProj(this)) return null;
    return SP[k];
  }
  /* 近接ガードの範囲：相手の攻撃（出だし〜持続）が届きそうな距離か、向かってくる飛び道具が近い */
  pgNear(opp) {
    if (!opp) return false; const a = opp.atk;
    if (opp.state === 'attack' && a) { const hs = a.def.hits.length ? a.def.hits : a.def.anim ? [a.def.anim] : []; const end = Math.max(0, ...hs.map(h => h.st + h.act)); const reach = Math.max(.6, ...hs.map(h => h.box ? h.box[1] : (h.reach || .6) / BODY)) + .5;
      if (a.f < end && Math.abs(opp.x - this.x) < reach * BODY) return true; }
    return typeof PROJ !== 'undefined' && PROJ.some(q => q.owner === opp && Math.sign(this.x - q.x) === q.dir && Math.abs(this.x - q.x) < 1.2 * BODY);
  }
  slotFor(inp) { const i = inp.d ? 2 : (this.facing > 0 ? inp.r : inp.l) ? 1 : 0; return this.moves[i] ? i : this.moves.findIndex(Boolean); }
  update(inp, opp, canAct) {
    const G = MODE === 'G', SF = MODE === 'S', TK = MODE === 'T', f = this.facing, fwd = f > 0 ? inp.r : inp.l, back = f > 0 ? inp.l : inp.r, NM = this.normals();
    if (SF) { if (['block', 'hit', 'getup', 'down'].includes(this.state)) this.fromStun = 0; else if (this.fromStun != null) this.fromStun++; } // リバーサル判定用：ガード・やられ・起き上がりから何F目か
    // 先行入力（2026-12-04）：下の読み替えで 中・強・SP などの印が消え、押したボタンの先行入力が1Fで捨てられていた。人の入力（_hum）は押した印を覚えておき、update の最後に「使った→全部消す／使っていない→戻す」
    const raw = inp._hum ? RAWK.map(k => inp[k]) : null; this._ub = false;
    const tb = TK ? { P: inp.P, HP: inp.HP, T: inp.T, TK: inp.TK } : null; // T：投げ抜けは、つかまれた投げに合うボタン（左投げ＝1、右投げ＝2）
    const GV = G && GVS(); if (GV) inp._near = !!opp && Math.abs(opp.x - this.x) < .95; // 対戦の G（gg.js）
    if (SF) { // S（モダン）：4つのボタン＝弱・中・強・SP（sf.js の sfInput）
      inp.rawBtn = inp.P ? 'P' : inp.HP ? 'HP' : inp.LK ? 'LK' : ''; this.sfInput(inp, fwd, back);
    } else if (G) { // G：P・K・S・HS・D（画面のボタン順）。前／後ろ＋D＝投げ
      inp.btn = inp.P ? 'P' : inp.HP ? 'K' : inp.LK ? 'S' : inp.K ? 'H' : inp.D ? 'D' : ''; inp.fwd = !!fwd;
      if (inp.btn === 'D' && (fwd || back) && this.grounded && this.free()) { inp.T = 1; inp.btn = ''; }
      inp.P = inp.btn === 'P' ? 1 : 0; inp.K = inp.btn && inp.btn !== 'P' ? 1 : 0; inp.HP = inp.LK = inp.D = 0;
    } else { inp.btn = inp.P ? 'P' : inp.HP ? 'HP' : inp.LK ? 'LK' : inp.K ? 'K' : ''; inp.P = inp.P || inp.HP ? 1 : 0; inp.K = inp.K || inp.LK ? 1 : 0; } // 強弱をまとめて、どの強さかは inp.btn に
    if (basicOnly()) inp.S = inp.X = inp.AS = 0;
    if (SF && SP_SAMPLE.S && inp.X) { inp.X = 0; inp.SP = 'hadou'; inp.SPbtn = 1; } // S：いまは超必殺技も止めている（SP＋強も飛び道具）
    if (!SF && inp.Q) { inp.SP = SP_SAMPLE[MODE][0]; inp.SPbtn = 1; inp.Q = 0; } // T・G の「必殺」ボタン（威力0.8倍）
    if (this.recF) this.recF--; if (this.thrInv > 0) this.thrInv--;
    if (this.endComboNext && !this.recF) { this.endComboNext = false; if (this.state !== 'hit' && this.state !== 'down') this.endCombo(); }
    this.back = !!back; this.sf++; if (this.inv > 0) this.inv--;
    this.recordDir(inp);
    if (back && !this.prevBack) this.jgT = GV ? 2 : 5; else if (this.jgT > 0) this.jgT--; this.prevBack = !!back; // ジャストガードの受付（後ろを入れた直後5F）
    if (TK && !this.rage && this.hp > 0 && this.hp <= 25 && canAct) { this.rage = true; FX && FX.rage(this); }
    if (this.thr && this.state !== 'throw') { const t = this.thr.tgt; if (t && t.state === 'thrown') { t.state = 'idle'; t.thrownBy = null; } this.thr = null; }
    if (G && this.state !== 'ko' && this.burst < 100 && canAct) this.burst = Math.min(100, this.burst + .05);
    if (G && canAct && (GV ? (inp.BU || (this.state === 'hit' && inp.RC)) : inp.RC) && this.burst >= 100 && (this.state === 'hit' || this.state === 'block') && !this.wallStuck && this.hp > 0) { // 対戦の G は D＋S／D＋HS（食らい中は RC ボタンでも） // バースト（食らい中・ガード中だけ）
      this.burst = 0; this.state = 'burst'; this.sf = 0; this.inv = 40; this.atk = null; inp.BU = 0; this.vx = 0; this.vy = Math.max(this.vy, 0); this.endCombo(); inp.RC = 0; FX && FX.burst(this);
    }
    if (!canAct && this.free()) { this.state = 'idle'; this.vx = 0; }
    if (TK) { if (this.crouch && !inp.d && this.grounded) this.wsT = TFM.wsF; else if (this.wsT > 0) this.wsT--; } // 立ち途中：しゃがみ（しゃがみ技・しゃがみガードを含む）から↓を離して12Fの間
    const skip = (SF && this.sfPre(inp, opp, canAct)) || (GV && this.ggPre(inp, opp, canAct));
    if (skip) { }
    else if (SF && canAct && this.state === 'prejump' && this.kit && this.kit.upCharge && (inp.P || inp.K) && (this._psp = this.special(inp))) { this.state = 'idle'; this.startAtk(this._psp, { assist: this.lastSpBtn }); inp.P = inp.K = inp.SP = 0; } // ソウマ：ジャンプの出だしから月輪蹴り（↓溜め↑＋K）
    else if (canAct && this.free() && this.grounded) {
      if (opp && opp.state !== 'ko') this.facing = Math.sign(opp.x - this.x) || this.facing;
      const F2 = this.facing, fw = F2 > 0 ? inp.r : inp.l, bk = F2 > 0 ? inp.l : inp.r;
      let sp = null; this.pg = false;
      if (inp.T) { this.startThrow(!!bk, inp.TK); inp.T = inp.P = inp.K = 0; }
      else if (TK && inp.RC && this.rage && !this.rageUsed) { this.rageUsed = true; this.startAtk(SPECIALS.T.rageArt, { super: true }); FX && FX.superFlash(this, '起死回生'); inp.RC = 0; }
      else if ((inp.P || inp.K || inp.SP) && (sp = this.special(inp))) { this.startAtk(sp, { assist: this.lastSpBtn }); inp.P = inp.K = inp.SP = 0; }
      else if (this.state === 'dash' && NM.dashP && (inp.P || inp.K)) { this.startAtk(NM[inp.P ? 'dashP' : 'dashK']); inp.P = inp.K = 0; }
      else if (G && !basicOnly() && inp.RC && this.tension >= 100) { this.tension = 0; const d = this.moves[0] ? Object.assign({}, this.moves[0], { hits: this.moves[0].hits.map(h => Object.assign({}, h, { dmg: Math.round(h.dmg * 2.2), launch: true })), name: '覚醒・' + this.moves[0].name }) : NM.sP; this.startAtk(d, { super: true }); this.inv = 20; FX && FX.superFlash(this); inp.RC = 0; }
      else if (inp.S && this.slotFor(inp) >= 0) { this.startAtk(this.moves[this.slotFor(inp)]); inp.S = 0; }
      else if (inp.P || inp.K) { this.startAtk(SF ? this.sfPick(inp, false) : !TK ? nmPick(NM, inp.d ? 'd' : '', inp) : tkPick(NM, inp, fw, this.wsT > 0)); this.wsT = 0; inp.P = inp.K = 0; }
      else if (inp.u && SF) { this.state = 'prejump'; this.sf = 0; this.vx = 0; this.pj = fw ? 1 : bk ? -1 : 0; }
      else if (inp.u) this.jump(fw, bk, G ? 5.8 : 4.4);
      else if (TK && inp.dashB) { this.state = 'sback'; this.sf = 0; this.vx = -TFM.backD / (TFM.backF / 60) * F2; } // T：バックダッシュ
      else if (SF && inp.dashB) { this.state = 'sback'; this.sf = 0; this.vx = -SFM.backD / (SFM.backF / 60) * F2; this.thrInv = SFM.backThrowInv; }
      else if (SF && inp.dashF) { this.state = 'sdash'; this.sf = 0; const kd = (this.kit && this.kit.dash) || null; this.dashN = kd ? kd.f : SFM.dashF; this.vx = SFM.dashD * (kd ? kd.d : 1) / (this.dashN / 60) * F2; FX && FX.luke && FX.luke('dust', this.x - this.facing * .3, 0, .9, this.facing); } // 前ステップ：低く踏み込む（参考図）。足元に土煙
      else if ((G || SF) && inp.dashB) { this.state = 'backdash'; this.sf = 0; this.vx = -(G ? 4.6 : 3.8) * F2; this.vy = 2.4; this.y = .01; this.inv = G ? 10 : 0; }
      else if (inp.dashF) { this.state = 'dash'; this.sf = 0; }
      else if (inp.d) { if (this.state !== 'crouch') this.sf = 0; this.state = 'crouch'; this.vx = 0; }
      else if (this.state === 'dash' && fw) { this.vx = (G ? 4.4 : SF ? 4 : 3.3) * F2; this.tension = Math.min(100, this.tension + .35); }
      else if (fw) { this.state = 'walk'; this.vx = (G ? 2.1 : SF ? SFM.walkF * ((this.kit && this.kit.walk) || 1) : 1.55) * F2 * this.ST.spd; if (G) this.tension = Math.min(100, this.tension + .12); }
      else if (bk && SF && this.pgNear(opp)) { this.state = 'idle'; this.vx = 0; this.pg = true; } // 近接ガード（元ネタ準拠）：相手の攻撃が近いと、後ろを入れても下がらずに構える
      else if (bk) { this.state = 'walkB'; this.vx = -(G ? 1.6 : SF ? SFM.walkB * ((this.kit && this.kit.walk) || 1) : 1.2) * F2 * this.ST.spd; }
      else { this.state = 'idle'; this.vx = 0; }
    } else if (this.state === 'jump' && canAct) {
      if (G && inp.uE && this.jumps > 0 && this.sf > 5) { this.jumps--; this.jump(fwd, back, 5.0); }
      else if (G && (inp.dashF || inp.dashB) && this.airDash > 0 && this.y > .35) { this.airDash--; this.state = 'airdash'; this.sf = 0; this.vy = 0; this.vx = (inp.dashF ? 5.4 : -4.2) * f; }
      else if (inp.S && this.slotFor(inp) >= 0) { this.startAtk(this.moves[this.slotFor(inp)]); inp.S = 0; }
      else if (SF && (inp.P || inp.SP) && !this.airSpUsed && (this._sp2 = this.sfSpecial(Object.assign(inp, { SP: inp.SP ? 'afk' : 0 })))) { this.startAtk(this._sp2, { assist: this.lastSpBtn }); this.airSpUsed = true; this.airAtkUsed = true; inp.P = inp.K = inp.SP = 0; } // S：エアフラッシュナックル
      else if ((inp.P || inp.K) && !this.airAtkUsed) { this.startAtk(SF ? this.sfPick(inp, true) : !TK ? nmPick(NM, 'j', inp) : NM[inp.P ? 'jpunch' : 'jkick']); if (!G) this.airAtkUsed = true; inp.P = inp.K = 0; }
    } else if (this.state === 'prejump') { if (this.sf >= SFM.preJ) { this.state = 'jump'; this.sf = 0; FX && FX.sfx('jump'); this.vy = SFM.vy; this.y = 0; this.vx = this.pj * (this.pj < 0 ? SFM.vxB : SFM.vx) * this.facing; this.airAtkUsed = false; this.airSpUsed = false; this.atk = null; } }
    else if (this.state === 'sdash') { if (this.sf >= (this.dashN || SFM.dashF)) { this.state = 'idle'; this.vx = 0; } }
    else if (this.state === 'sback') { if (this.sf >= (TK ? TFM.backF : SFM.backF)) { this.state = 'idle'; this.vx = 0; } }
    else if (this.state === 'airdash') { if (this.sf >= 16) { this.state = 'jump'; this.vx *= .7; } }
    else if (this.state === 'attack') { const a = this.atk; if (canAct && inp.T && a.f <= 4 && !a.def.air && !a.def.mocap && this.grounded && (a.def === NM.jab || a.def === NM.fkick || a.def === NM.P || a.def === NM.K || a.def === NM.cpunch || a.def === NM.sweep || a.def === NM.dP || a.def === NM.dK || (MODE === 'S' && [NM.L, NM.M, NM.dL, NM.dM].includes(a.def)))) { this.startThrow(!!back, inp.TK); inp.T = inp.P = inp.K = 0; } else if (!(SF && canAct && this.sfAttack(inp))) this.stepAttack(inp, canAct); }
    else if (this.state === 'throw') this.stepThrow(opp);
    else if (this.state === 'thrown') { if (canAct && (TK ? this.tkBreak(tb) : inp.T) && this.sf <= (SF ? 8 : GV ? 9 : TFM.techF - 1) && this.thrownBy && !(this.thrownBy.thr && this.thrownBy.thr.cmd)) { const t = this.thrownBy; inp.T = 0; FX && FX.tech(t, this); } }
    else if (this.state === 'burst') { if (this.sf === 7 && opp && FX) FX.burstHit(this, opp); if (this.sf >= 34) { this.gold = false; if (this.grounded) this.state = 'idle'; else { this.state = 'jump'; this.airAtkUsed = true; this.jumps = 0; this.airDash = 0; } this.sf = 0; } }
    else if (this.state === 'hit' || this.state === 'block') {
      if (GV && this.airBlk) { if (!this.grounded) this.stun = Math.max(this.stun, 2); else { this.stun = this.airIB ? 5 : 19; this.airBlk = false; } } // 空中ガード：着地まで続き、着地の硬直19F（直前ガードなら5F）
      if (GV && this.wallStuck && this.state === 'hit') { this.vx = 0; this.vy = 0; } // 壁貼りつき
      this.stun--; if (this.grounded) this.vx *= .82;
      // 対戦の G：食らい・ガードのあと5Fは投げられない
      if (this.stun <= 0) { if (GV) { this.tinv = 5; this.wallStuck = false; } this.recF = this.state === 'hit' ? 1 : 0; // のけぞりが解けたフレーム。このフレームに当たればまだコンボの続き（+4 に 4F がつながる）
        if (!this.grounded && this.state === 'block') { this.state = 'jump'; this.sf = 10; }
        else if (!this.grounded) { if (G) { this.state = 'jump'; this.inv = 10; this.vy = Math.max(this.vy, 2.2); this.vx = -this.facing * 1.4; this.airAtkUsed = true; this.jumps = 0; this.airDash = 0; this.endCombo(); FX && FX.pop(this, '受け身'); } else this.stun = 1; }
        else { this.state = this.crouch && inp.d ? 'crouch' : 'idle'; if (SF && this.recF) this.endComboNext = true; else this.endCombo(); } // S：コンボの区切りは1フレーム後（のけぞりが解けたフレームに当たればつながる）
      }
    } else if (this.state === 'down' && TK && canAct && this.grounded && this.sf > 6 && this.stun > 8 && this.hp > 0 && (inp.P || inp.K)) { this.state = 'getup'; this.stun = 10; this.inv = 14; this.vx = -this.facing * 1.6; inp.P = inp.K = 0; FX && FX.pop(this, '受け身'); }
    else if (this.state === 'down') { this.stun--; if (this.grounded) this.vx *= .85; if (SF && back && this.hp > 0 && !this.hkd) this.backRise = true; /* ハードダウンは後ろ起き上がりできない */ // S：ダウン中に後ろ＝後ろ起き上がり（元ネタどおり、その場と同じタイミングで、離れた位置に起きる）
      if (this.stun <= 0 && this.hp > 0 && this.grounded) { this.state = 'getup'; this.stun = 20; this.inv = SF ? 20 : 26; /* S は起き上がった瞬間から当たる（起き攻め） */ if (SF && this.backRise) { this.vx = -this.facing * GETUP_BACK / (20 * DT); FX && FX.pop(this, '後ろ起き上がり'); } else if (SF) this.vx = 0; } }
    else if (this.state === 'getup') { this.stun--; if (this.stun <= 0) { this.state = 'idle'; this.vx = 0; this.backRise = false; this.hkd = false; this.kdLeft = 0; if (GV) this.tinv = 5; this.endCombo(); } }
    else if (this.state === 'ko') this.vx *= .92;
    // 物理
    const airborne = this.state !== 'thrown' && (this.y > 0 || this.vy > 0);
    if (airborne) {
      let g = G ? 15 : 13; if (SF && (this.state === 'jump' || (this.state === 'attack' && this.atk && this.atk.def.air))) g = SFM.g;
      if (this.state === 'airdash' || (this.state === 'burst' && this.sf < 24) || (this.wallStuck && this.state === 'hit')) { g = 0; this.vy = 0; }
      else if (this.state === 'attack' && this.atk.def.mocap) g *= .35;
      else if ((this.state === 'hit' || this.state === 'down') && !SF) g *= 1 + .05 * this.combo; // S：ダウンの浮きは決まった時間（sfHitResult）
      this.vy -= g * DT; this.y += this.vy * DT;
      if (this.y <= 0) this.land();
    }
    if (this.state !== 'thrown') this.x += this.vx * DT;
    const want = this.x;
    if (this.x < STAGE_L || this.x > STAGE_R) { this.x = Math.max(STAGE_L, Math.min(STAGE_R, this.x)); }
    // S：画面端で押し戻しきれない分は、攻めた側が下がる（元ネタ準拠。landHit が pushBy を入れる）
    if (SF && this.pushBy && (this.state === 'hit' || this.state === 'block' || this.state === 'parry') && this.grounded) { const lost = want - this.x, a = this.pushBy; if (lost && a.grounded) a.x = Math.max(STAGE_L, Math.min(STAGE_R, a.x - lost)); }
    else this.pushBy = null;
    this.ng = TK && !inp.noNG && !(this.facing > 0 ? inp.r : inp.l) && this.grounded && ['idle', 'crouch', 'walkB', 'block'].includes(this.state); // T：前に入れていなければガード（立ち＝上段・中段、しゃがみ＝下段）
    this.crouch = this.state === 'crouch' || (this.state === 'attack' && this.atk.def.crouch) || ((this.state === 'block' || this.state === 'hit') && this.crouchBlock);
    if (raw) { if (this._ub) for (const k of RAWK) inp[k] = 0; else RAWK.forEach((k, i) => { inp[k] = raw[i]; }); }
  }
  jump(fw, bk, vy) { const dash = this.state === 'dash'; FX && FX.sfx('jump'); this.state = 'jump'; this.sf = 0; this.vy = vy; this.y = Math.max(this.y, .01); this.vx = fw ? (dash ? 2.8 : 1.8) * this.facing : bk ? -1.5 * this.facing : 0; this.airAtkUsed = false; this.atk = null; }
  land() {
    this.y = 0; this.vy = 0; const s = this.state; FX && FX.sfx('land'); if ((s === 'down' || s === 'ko') && FX) { FX.sfx('fall'); if (FX.land) FX.land(this); } // 倒れて床に落ちた：土煙（絵のエフェクト）
    if (s === 'burst') { this.vx = 0; }
    else if (s === 'jump' || s === 'airdash' || s === 'backdash') { this.state = 'land'; this.sf = 0; this.vx = 0; this.landRec = 3; }
    else if (s === 'attack' && !this.atk.def.mocap) { this.landRec = this.atk.def.landRec || 3; this.state = 'land'; this.sf = 0; this.atk = null; this.vx = 0; }
    else if (s === 'hit' && this.airReset) { this.state = 'land'; this.sf = 0; this.vx = 0; this.airReset = false; this.endCombo(); }
    else if (s === 'hit') { if (this.air) { this.state = 'down'; this.stun = MODE === 'S' && this.kdLeft > 0 ? Math.max(1, this.kdLeft - SF_GETUP) : MODE === 'G' ? 30 : 40; this.sf = 0; } this.vx *= .4; } // S：起き上がって動けるまでがダウンの有利（KD）どおり
    else if (s === 'down' || s === 'ko') this.vx *= .4;
    this.jumps = 1; this.airDash = 1; this.air = false; this.airAtkUsed = false;
  }
  /* 投げ：発生5〜7F・間合い0.75m。つかんだら14F以内に相手が投げを入れると投げ抜け */
  startThrow(back, kind) { this._ub = true; this.state = 'throw'; this.sf = 0; this.vx = 0; this.atk = null; this.thr = { f: 0, back, tgt: null, hold: 0, kind: kind || (Math.random() < .5 ? 1 : 2) }; FX && FX.sfx('swing'); }
  /* T の投げ抜け：左投げ（1＋3）は 1、右投げ（2＋4）は 2 で抜ける。1＋2 はどちらでも抜ける。同じ投げの同時押しでも抜ける。CPU は当てずっぽう（半分） */
  tkBreak(tb) {
    const t = this.thrownBy, k = t && t.thr ? t.thr.kind : 1; if (!tb) return false;
    if (tb.T) return tb.TK ? tb.TK === k : Math.random() < .5;
    return !!((tb.P && tb.HP) || (k === 1 ? tb.P : tb.HP));
  }
  stepThrow(opp) {
    const t = this.thr; if (!t) { this.state = 'idle'; return; } t.f++; const f = this.facing;
    if (!t.tgt) {
      const GV = MODE === 'G' && GVS(), tw = GV ? [2, 4] : MODE === 'T' ? [TFM.throwI - 1, TFM.throwI] : [5, 7]; // 対戦の G：投げは発生2F（元ネタ）。T は発生12F
      if (t.f >= tw[0] && t.f <= tw[1] && opp) {
        const dx = (opp.x - this.x) * f, ok = dx > (MODE === 'S' ? SFM.throwX[0] - .2 : -.05) && dx < (MODE === 'S' ? SFM.throwX[1] : .78) && opp.y < .05 && opp.inv <= 0 && !(opp.thrInv > 0) && !sfInv(opp, 'throw') && !(GV && opp.tinv > 0) && !['hit', 'block', 'down', 'getup', 'ko', 'thrown', 'burst'].includes(opp.state) && !(MODE === 'T' && opp.crouch); // T：投げは上段なので、しゃがみでかわせる
        if (ok && opp.state === 'throw' && opp.thr && !opp.thr.tgt && opp.thr.f <= tw[1]) { FX && FX.tech(this, opp); return; } // 投げ同士は相殺
        if (ok) { opp.punishThrow = opp.state === 'parry'; t.tgt = opp; opp.state = 'thrown'; opp.sf = 0; opp.atk = null; opp.thr = null; opp.vx = 0; opp.vy = 0; opp.thrownBy = this; opp.endCombo(); FX && FX.sfx('grab'); }
      }
      if (!t.tgt && t.f >= (MODE === 'T' ? TFM.throwEnd : 32)) { this.thr = null; this.state = 'idle'; this.sf = 0; }
      return;
    }
    const o = t.tgt;
    if (t.done) { t.hold++; if (t.hold >= (t.cmd ? THROW_S.fwdEnd + 19 - t.cmd.adv : t.back ? THROW_S.backEnd : THROW_S.fwdEnd)) { this.thr = null; this.state = 'idle'; this.sf = 0; } return; } // S：投げ終わりの戻り（投げたあとの有利を元ネタの傾向に）
    if (o.state !== 'thrown') { this.thr = null; this.state = 'idle'; return; }
    t.hold++; const k = Math.min(1, t.hold / 22);
    if (t.back) { const a = Math.PI * k; o.x = this.x + f * .55 * Math.cos(a); o.y = .95 * Math.sin(a); }
    else { o.x = this.x + f * (.55 + .25 * k); o.y = .45 * Math.sin(Math.PI * k); }
    o.x = Math.max(STAGE_L, Math.min(STAGE_R, o.x));
    if (t.hold === 22) { o.thrownBy = null; FX && FX.throwHit(this, o, t.back); if (MODE === 'S') t.done = true; }
    if (t.hold >= 38) { this.thr = null; this.state = 'idle'; this.sf = 0; }
  }
  endCombo() { this.jugOn = false; this.scStart = 0; this.scAdd = 0; this.combo = 0; this.comboDmg = 0; this.wallBounced = false; this.wallSplat = false; this.crumple = false; this.air = false; this.jug = 0; this.comboMul = 1; this.wallDmg = 0; this.wallStuck = false; }
  stepAttack(inp, canAct) {
    const a = this.atk, d = a.def, G = MODE === 'G', NM = this.normals(), f = this.facing;
    if (a.armFrz > 0) { a.armFrz--; if (this.grounded) this.vx = 0; return; } // S：飛び道具をアーマーで受けた（ドライブインパクトだけ止まる）
    a.f++;
    if (d.proj && a.f === d.proj.at && FX) FX.fire(this, d.proj);
    if (d.projs && FX) for (const p of d.projs) if (a.f === p.at) FX.fire(this, p);
    if (d.rush) { const st = d.hits[0].st; this.vx = !a.contact && a.f >= st && a.f < d.rush.until && this.grounded ? d.rush.dist * BODY / ((d.rush.until - st) * DT) * f : 0; } // SA3：相手に届くまで走る
    else if (d.travel) { if (a.f >= (d.travelFrom || 4) && a.f < d.travelEnd && this.grounded) this.vx = d.travel * f; else if (this.grounded) this.vx *= .7; }
    else if (d.mocap) { // 撮った動きの前進分だけ体を進める
      const t = a.f / 60 * d.speed, J = sampleClip(d.clip, Math.min(t, d.clip.frames.length / d.clip.fps)), H = (J[JI.l_hip * 3 + 2] + J[JI.r_hip * 3 + 2]) / 2;
      const fw = (H - d.c0.H.z) * this.P.hipY / Math.max(.3, d.c0.H.y - d.c0.ground);
      this.x += (fw - this.lastFwd) * f; this.lastFwd = fw; if (this.grounded) this.vx = 0;
    } else if (d.lunge && a.f < d.hits[0].st + (d.slide ? d.hits[0].act : 0) && this.grounded) this.vx = d.lunge * f; else if (this.grounded) this.vx *= .7;
    if (canAct && d.hits.length && a.f >= d.hits[0].st) {
      if (G && !GVS() && inp.RC && this.tension >= 50 && !a.super) { this.tension -= 50; this.atk = null; this.state = this.grounded ? 'idle' : 'jump'; this.vx = 0; FX && FX.rc(this); inp.RC = 0; return; }
      let next = null;
      if (MODE !== 'T' && MODE !== 'S' && a.contact && !d.sp && !d.mocap && !a.super && !d.nocancel && (inp.P || inp.K || inp.SP)) next = this.special(inp);
      if (!next && MODE === 'T' && d.chain && (a.contact || a.f >= d.hits[0].st + d.hits[0].act)) { if (d.chain[inp.btn]) next = NM[d.chain[inp.btn]]; } // T：連携はボタンごと（1,2 など）。当たっても・ガードされても・空振りでも続く
      else if (!next && !G && d.chain && (a.contact || a.f >= d.hits[0].st + d.hits[0].act)) { if (inp.P && d.chain.P && (MODE !== 'S' || inp.btn === 'P')) next = NM[d.chain.P]; else if (inp.K && d.chain.K && (MODE !== 'S' || inp.btn === 'K')) next = NM[d.chain.K]; }
      if (!next && G && a.contact) {
        if (inp.S && this.slotFor(inp) >= 0 && (d.lvl || 0) < 3) next = this.moves[this.slotFor(inp)];
        else if (inp.P || inp.K) { const c = this.grounded ? nmPick(NM, inp.d ? 'd' : '', inp) : nmPick(NM, 'j', inp); if (c && (d.gat ? d.gat.includes(c.k) && (c !== d || a.self < (d.selfMax || 0)) : (c.lvl > (d.lvl || 0) || (c === d && d.self && a.self < 1)))) { next = c; if (c === d) a.self++; } } // 対戦の G は技ごとのつながる先（gat）
        else if (d.jc && a.hitConfirm && inp.u) { this.jumps = this.grounded ? 1 : Math.max(0, this.jumps - 1); this.jump(f > 0 ? inp.r : inp.l, f > 0 ? inp.l : inp.r, this.grounded ? 5.8 : 5.0); return; }
      }
      if (next) { const self = a.self; this.startAtk(next, { assist: !!(next.sp && this.lastSpBtn) }); if (next === d) this.atk.self = self; inp.P = inp.K = inp.S = inp.SP = 0; return; }
    }
    if (MODE === 'S' && d.whiffRec && !a.contact && d.hits[0] && a.f === d.hits[0].st + d.hits[0].act) a.endAt = d.total + d.whiffRec; // 空振りは硬直が長い（公式の備考）
    if (a.f >= (a.endAt || d.total)) { this.atk = null; this.state = this.grounded ? (d.crouch && inp.d ? 'crouch' : 'idle') : 'jump'; this.sf = 0; }
  }
  /* 表示 */
  targetPose() {
    let s = this.state; const T = this.tmp; if (s === 'sdash') s = 'dash'; if (s === 'attack' && this.atk && this.atk.def.run) s = 'dash'; if (s === 'sback') s = 'backdash'; if (s === 'prejump') s = 'crouch'; // アベンジャーは走る（2026-12-05 直し：前の版で後ろの2つがコメントに入っていた）
    const k = i => PK.indexOf(i);
    if (s === 'idle' && this.pg) return lerpA(T, POSES.guard, POSES.guard, 0); // 近接ガードの構え
    if (s === 'idle' || s === 'getup' || s === 'land') { lerpA(T, STANCE, STANCE, 0); const b = Math.sin(this.sf * .09) * .06; T[k('lK')] += b; T[k('rK')] += b; if (s === 'getup') lerpA(T, POSES.crouch, STANCE, ease(1 - this.stun / 20)); if (s === 'land') lerpA(T, POSES.crouch, STANCE, ease(this.sf / 5)); return T; }
    if (s === 'walk' || s === 'walkB') { this.walkPh += s === 'walk' ? .2 : -.17; const ph = this.walkPh; lerpA(T, STANCE, s === 'walkB' ? POSES.guard : STANCE, 1); T[9] += .22 * Math.sin(ph); T[11] += .25 * Math.max(0, Math.sin(ph + 1.2)); T[12] += .22 * Math.sin(ph + Math.PI); T[14] += .25 * Math.max(0, Math.sin(ph + Math.PI + 1.2)); return T; }
    if (s === 'dash') { this.walkPh += .38; const ph = this.walkPh; lerpA(T, POSES.run, POSES.run, 0); T[9] = .5 + .7 * Math.sin(ph); T[11] = .6 + .7 * Math.max(0, Math.sin(ph + 1.4)); T[12] = .5 + .7 * Math.sin(ph + Math.PI); T[14] = .6 + .7 * Math.max(0, Math.sin(ph + Math.PI + 1.4)); T[3] = -.4 - .5 * Math.sin(ph); T[6] = -.4 + .5 * Math.sin(ph); return T; }
    if (s === 'parry') return lerpA(T, POSES.guard, POSES.cguard, .25);
    if (s === 'shield' || s === 'shieldR') return lerpA(T, POSES.guard, POSES.cguard, .45); // デフレクトシールド
    if (s === 'drush') return lerpA(T, POSES.run, POSES.airdash, .3);
    if (s === 'hit' && this.crumple) return lerpA(T, POSES.hitlow, POSES.down, Math.min(.55, ease(Math.max(0, 1 - this.stun / 56))));
    if (s === 'backdash') return lerpA(T, POSES.backdash, POSES.backdash, 0);
    if (s === 'airdash') return lerpA(T, POSES.airdash, POSES.airdash, 0);
    if (s === 'crouch') return lerpA(T, POSES.crouch, this.back ? POSES.cguard : POSES.crouch, 1);
    if (s === 'jump') return lerpA(T, STANCE, POSES.jump, ease(Math.min(1, this.sf / 6)));
    if (s === 'attack') { const a = this.atk, d = a.def; if (d.mocap) return lerpA(T, STANCE, STANCE, 0);
      const h = d.hits[0] || d.anim, base = d.air ? POSES.jump : d.crouch ? POSES.crouch : STANCE, rec = d.total - h.st - h.act; let t;
      if (a.f < h.st) t = ease(a.f / h.st); else if (a.f < h.st + h.act) t = 1; else t = 1 - ease((a.f - h.st - h.act) / Math.max(1, rec));
      return lerpA(T, base, (this.fit && this.fit.get(d)) || POSES[d.pose], t); }
    if (s === 'throw') { const t = this.thr, k = t && t.tgt ? 1 : t ? (t.f < 6 ? ease(t.f / 6) : t.f < 10 ? 1 : 1 - ease((t.f - 10) / 22)) : 0; if (t && t.tgt && t.hold > 18) return lerpA(T, POSES.grab, POSES.upper, ease(Math.min(1, (t.hold - 18) / 6))); return lerpA(T, STANCE, POSES.grab, k); }
    if (s === 'thrown') return lerpA(T, POSES.hit, POSES.airhit, ease(Math.min(1, this.sf / 20)));
    if (s === 'burst') return lerpA(T, POSES.crouch, POSES.burst, ease(Math.min(1, this.sf / 7)));
    if (s === 'hit') return lerpA(T, STANCE, this.air ? POSES.airhit : this.crouchBlock ? POSES.hitlow : POSES.hit, Math.min(1, (this.air ? 1 : this.stun / 8)) * (this.air ? 1 : [.45, .7, 1.15, 1, 1.25][this.hitTier || 0])); // 強い技ほど深くのけぞる
    if (s === 'block') return lerpA(T, this.crouchBlock ? POSES.cguard : POSES.guard, POSES.guard, 0);
    if (s === 'down' || s === 'ko') return lerpA(T, POSES.airhit, POSES.down, ease(Math.min(1, this.sf / 20)));
    if (s === 'win') return lerpA(T, STANCE, POSES.win, ease(Math.min(1, this.sf / 25)));
    if (s === 'walkin') { this.walkPh += .14; const ph = this.walkPh; lerpA(T, POSES.walkin, POSES.walkin, 0); T[9] = .35 * Math.sin(ph); T[11] = .2 + .4 * Math.max(0, Math.sin(ph + 1.2)); T[12] = .35 * Math.sin(ph + Math.PI); T[14] = .2 + .4 * Math.max(0, Math.sin(ph + Math.PI + 1.2)); T[3] = -.35 * Math.sin(ph); T[6] = .35 * Math.sin(ph); return T; }
    return lerpA(T, STANCE, STANCE, 0);
  }
  // 確認用：いまの姿勢で、殴る手首・蹴る足先が攻撃判定の箱の中にあるか（render のあとに呼ぶ）
  tipInBox() {
    const a = this.atk; if (this.state !== 'attack' || !a || !a.def.hits[0] || !a.def.hits[0].box) return null;
    const d = a.def, L = FIT_LIMB[d.pose]; if (!L) return null; const i = L[0] === 'l' ? 0 : 1, v = new THREE.Vector3();
    this.R.root.updateMatrixWorld(true);
    if (L[1] === 'arm') { v.set(0, -.08, 0); this.R.wr[i].localToWorld(v); } else { v.set(0, -this.P.ankleY + .02, this.P.footL * .72); this.R.an[i].localToWorld(v); }
    const b = d.hits[0].box, base = d.boxAbs ? 0 : this.y, fx = (v.x - this.x) * this.facing / BODY, fy = (v.y - base) / BODY;
    return { name: d.name, x: +fx.toFixed(3), y: +fy.toFixed(3), box: b, inside: fx >= Math.min(b[0], b[1]) && fx <= Math.max(b[0], b[1]) && fy >= b[2] && fy <= b[3] };
  }
  render() {
    const T = this.targetPose(), k = this.state === 'attack' ? (this.fit && this.atk && this.fit.has(this.atk.def) ? 1 : .55) : .3; lerpA(this.cur, this.cur, T, k); // 箱に合わせた技は遅れなしで（持続の瞬間に手足が箱の中）
    applyPose(this.R, this.cur, this.y);
    const r = this.R.root; r.position.set(this.x, 0, this.zView != null ? this.zView : LANE_Z); // zView：ベルトスクロールのライン（見た目だけ）
    const ty = this.facing > 0 ? Math.PI / 2 : -Math.PI / 2; r.rotation.y += (ty - r.rotation.y) * .35;
    if (hitstop > 0 && (this.state === 'hit' || this.state === 'block' || this.crumple)) r.position.x += (Math.random() - .5) * (.03 + .03 * (this.hitTier || 0)); // 当たった瞬間の揺れ（強いほど大きい）
    const full = this.full; rigTargets(full, this.R); let hips = full.hipsLocal;
    const a = this.atk;
    if (this.state === 'attack' && a && a.def.mocap) {
      const d = a.def, t = a.f / 60 * d.speed, w = Math.min(1, a.f / 4, (d.total - a.f) / 6);
      for (const e of full.list) (e.Qp || (e.Qp = new THREE.Quaternion())).copy(e.Qb);
      const J = sampleClip(d.clip, Math.min(t, d.clip.frames.length / d.clip.fps)), m = mocapTargets(full, J, this.P, d.c0);
      for (const e of full.list) e.Qb.copy(e.Qp.slerp(e.Qb, w));
      hips = hips.clone().lerp(m.hips.add(new THREE.Vector3(0, this.y, 0)), w);
    }
    applyTargets(full, this.R, hips);
    if (typeof ggWeapon !== 'undefined') ggWeapon(this); // 対戦の G：武器（gg.js）
  }
}
