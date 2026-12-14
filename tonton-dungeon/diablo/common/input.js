/* 入力：1人分をボタンごとのビットにまとめる（16bit。GIVE＝装備を渡す。GRD＝上ガード、CR＝下ガード（しゃがんで防ぐ）。RUN＝レバーを外側まで押し切った）。レバーは床の上の8方向（画面の上＝奥）
   T の4ボタン（左P・右P・左K・右K）はそのまま。しゃがみ・ジャンプはレバーが移動に使われるのでボタンにする
   押した瞬間・同時押し（T の投げ）・先行入力（8F）は、このビットの並びから sim の中で作る（状態の中） */
window.DIA = window.DIA || {};
DIA.BIT = { L: 1, R: 2, U: 4, D: 8, LP: 16, RP: 32, LK: 64, RK: 128, CR: 256, JP: 512, SP: 1024, RC: 2048, ALL: 4096, RUN: 8192, GRD: 16384, GIVE: 32768, HEAT: 65536 }; // HEAT（2026-12-04）＝ヒート。左P＋右P の同時押しでも出る
DIA.BIT_NAMES = ['←', '→', '↑', '↓', '左P', '右P', '左K', '右K', '下ガード', 'ジャンプ', '必殺', '起死回生', '全方位', '走る', '上ガード', '渡す', 'ヒート'];
// ボタン → 格闘の入力名（T：P＝左P、HP＝右P、LK＝左K、K＝右K。Q＝必殺ボタン、RC＝起死回生）
DIA.BTN_MAP = [['LP', 'P'], ['RP', 'HP'], ['LK', 'LK'], ['RK', 'K'], ['SP', 'Q'], ['RC', 'RC']];
DIA.BUF_KEYS = ['P', 'HP', 'LK', 'K', 'D', 'Q', 'S', 'RC', 'T', 'A', 'B', 'C', 'X', 'PRe', 'PC']; // PC＝パワークラッシュ（左K＋右K）
DIA.newInState = () => ({ pb: 0, frame: 0, fwdPrev: 0, tapF: -99, last: { P: -99, HP: -99, LK: -99, K: -99 }, buf: Object.fromEntries(DIA.BUF_KEYS.map(k => [k, 0])), all: 0, heat: 0, qF: -99, jpPrev: 0 });
// 押した瞬間を先行入力へ。T の同時押し（左P＋左K・右P＋右K を4F以内）＝投げ
DIA.inEdges = function (I, bits) {
  const B = DIA.BIT, on = bits & ~I.pb; I.pb = bits; I.frame++;
  for (const [b, k] of DIA.BTN_MAP) if (on & B[b]) {
    I.buf[k] = 8; if (I.last[k] != null) I.last[k] = I.frame;
    if (k === 'Q') I.qF = I.frame; // 雷神拳（当たった瞬間に必殺ボタン）を見るため、押したフレームを覚える
    for (const [x, y] of [['P', 'LK'], ['HP', 'K']]) if ((k === x || k === y) && I.frame - I.last[x] <= 4 && I.frame - I.last[y] <= 4) { I.buf.T = 8; I.buf[x] = I.buf[y] = 0; }
    if ((k === 'LK' || k === 'K') && I.frame - I.last.LK <= 2 && I.frame - I.last.K <= 2 && !I.buf.T) { I.buf.PC = 8; I.buf.LK = I.buf.K = 0; } // 左K＋右K（2F以内）＝パワークラッシュ
    if ((k === 'P' || k === 'HP') && I.frame - I.last.P <= 2 && I.frame - I.last.HP <= 2 && !I.buf.T) { I.heat = 6; I.buf.P = I.buf.HP = 0; } // 左P＋右P（2F以内。1,2 と取り違えないよう短め）＝ヒート
  }
  if (on & B.ALL) I.all = 6;
  if (on & B.HEAT) I.heat = 6;
};
// 1フレーム分の入力（格闘の readHuman と同じ形）。fwd・back は sim がレバーの向きと敵の方向から決める（自分の向き基準）
DIA.inRead = function (I, bits, fwd, back) {
  const B = DIA.BIT, h = { l: back ? 1 : 0, r: fwd ? 1 : 0, u: bits & B.JP ? 1 : 0, d: bits & B.CR ? 1 : 0, PR: 0, AS: 0 };
  h.uE = h.u && !I.jpPrev; I.jpPrev = h.u;
  h.dashF = 0; h.dashB = 0;
  if (fwd && !I.fwdPrev) { if (I.frame - I.tapF < 14) h.dashF = 1; I.tapF = I.frame; } // 前を2回はじく＝ダッシュ
  I.fwdPrev = fwd ? 1 : 0;
  for (const b of DIA.BUF_KEYS) h[b] = I.buf[b] > 0 ? 1 : 0;
  h.SP = 0; h._sp = 0; h.SPbtn = 0; h.all = I.all > 0 ? 1 : 0; h.heat = I.heat > 0 ? 1 : 0;
  return h;
};
// 使われた入力は捨て、残りは1フレームずつ減らす（格闘の afterHuman と同じ）
DIA.inAfter = function (I, h) {
  for (const b of DIA.BUF_KEYS) { if (I.buf[b] > 0 && !h[b]) I.buf[b] = 0; else if (I.buf[b] > 0) I.buf[b]--; }
  if (I.all > 0) { if (h.allUsed) I.all = 0; else I.all--; }
  if (I.heat > 0) { if (h.heatUsed) I.heat = 0; else I.heat--; }
};
// レバーのビット → 床の上の向き（単位ベクトル。画面の上＝奥＝ −z）。離していれば null
DIA.stickDir = function (bits) {
  const B = DIA.BIT; let x = (bits & B.R ? 1 : 0) - (bits & B.L ? 1 : 0), z = (bits & B.D ? 1 : 0) - (bits & B.U ? 1 : 0);
  if (!x && !z) return null; const n = Math.hypot(x, z); return [x / n, z / n];
};
