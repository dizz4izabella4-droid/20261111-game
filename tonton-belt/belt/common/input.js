/* 入力：1人分をボタンごとのビットにまとめる（16bit のうち 14bit を使う）。DESIGN 4-2
   押した瞬間・ダッシュ（2回はじく）・同時押し・先行入力（8F）は、このビットの並びから sim の中で作る（状態の中） */
window.BELT = window.BELT || {};
BELT.BIT = { L: 1, R: 2, U: 4, D: 8, P: 16, K: 32, S: 64, HS: 128, DU: 256, SP: 512, RC: 1024, LB: 2048, LF: 4096, ALL: 8192 };
BELT.BIT_NAMES = ['←', '→', '↑', '↓', 'P', 'K', 'S', 'HS', 'D', '必殺', 'RC', '奥へ', '手前へ', '全方位'];
// ボタン → 格闘の入力名（G は 画面の P・HP・LK・K・D を P・K・S・HS・D に読み替える。Fighter.update と同じ）
BELT.BTN_MAP = [['P', 'P'], ['K', 'HP'], ['S', 'LK'], ['HS', 'K'], ['DU', 'D'], ['SP', 'Q'], ['RC', 'RC']];
BELT.BUF_KEYS = ['P', 'HP', 'LK', 'K', 'D', 'Q', 'S', 'RC', 'T', 'A', 'B', 'C', 'X', 'PRe']; // 格闘の BTN と同じ
BELT.newInState = () => ({ pb: 0, prev: { l: 0, r: 0, u: 0 }, tap: { l: -99, r: -99 }, last: { P: -99, HP: -99, LK: -99 }, frame: 0, buf: Object.fromEntries(BELT.BUF_KEYS.map(k => [k, 0])), lane: 0, laneT: 0, all: 0 });
// 押した瞬間を先行入力へ（格闘の press と同じ。G：P＋K＋S を4F以内で RC）
BELT.inEdges = function (I, bits) {
  const B = BELT.BIT, on = bits & ~I.pb; I.pb = bits;
  for (const [b, k] of BELT.BTN_MAP) if (on & B[b]) {
    I.buf[k] = 8; I.last[k] = I.frame;
    if (k === 'P' || k === 'HP' || k === 'LK') { const ks = ['P', 'HP', 'LK']; if (ks.every(x => I.frame - (I.last[x] ?? -99) <= 4)) { I.buf.RC = 8; for (const x of ks) I.buf[x] = 0; } }
  }
  if (on & B.LB) { I.lane = -1; I.laneT = 6; } if (on & B.LF) { I.lane = 1; I.laneT = 6; }
  if (on & B.ALL) I.all = 6;
};
// 1フレーム分の入力（格闘の readHuman と同じ形）。facing は格闘家の向き
BELT.inRead = function (I, bits, facing) {
  const B = BELT.BIT, h = { l: bits & B.L ? 1 : 0, r: bits & B.R ? 1 : 0, u: bits & B.U ? 1 : 0, d: bits & B.D ? 1 : 0, PR: 0, AS: 0 };
  I.frame++;
  h.uE = h.u && !I.prev.u;
  const dash = { l: 0, r: 0 };
  for (const d of ['l', 'r']) if (h[d] && !I.prev[d]) { if (I.frame - I.tap[d] < 14) dash[d] = 1; I.tap[d] = I.frame; }
  h.dashF = facing > 0 ? dash.r : dash.l; h.dashB = facing > 0 ? dash.l : dash.r;
  I.prev = { l: h.l, r: h.r, u: h.u };
  for (const b of BELT.BUF_KEYS) h[b] = I.buf[b] > 0 ? 1 : 0;
  h.SP = 0; h._sp = 0; h.SPbtn = 0;
  // ベルトの入力（ライン移動・全方位技）
  h.lane = I.laneT > 0 ? I.lane : 0; h.all = I.all > 0 ? 1 : 0;
  h.laneHeld = bits & B.LB ? -1 : bits & B.LF ? 1 : 0;
  return h;
};
// 格闘の afterHuman と同じ：使われた入力は捨て、残りは1フレームずつ減らす
BELT.inAfter = function (I, h) {
  for (const b of BELT.BUF_KEYS) { if (I.buf[b] > 0 && !h[b]) I.buf[b] = 0; else if (I.buf[b] > 0) I.buf[b]--; }
  if (I.laneT > 0) { if (h.laneUsed) I.laneT = 0; else I.laneT--; }
  if (I.all > 0) { if (h.allUsed) I.all = 0; else I.all--; }
};
