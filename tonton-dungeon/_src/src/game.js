/* ===== 試合の進行・入力・CPU・演出・カメラ ===== */
const $ = id => document.getElementById(id);

/* ---------- 効果音 ---------- */
let AC = null;
/* 打撃音は録音素材（2026-12-04、利用者提供）。弱・中＝sharp、強・投げ・壁＝heavy、必殺・超必殺・カウンター＝critical。[ファイル, 音量]。
   ベルト・ダンジョンも CF_CORE.sfx でここを使う。読み込みが終わる前・読めなかったときは下の合成音で鳴らす */
// 打撃音は assets/se の「段の名前_1・_2」（_src/make_se.py で作る）。2通りを交互に鳴らし、高さも少しずつ変えて連打が同じ音に聞こえないようにする
const SE_HIT = ['hit0', 'hit1', 'hit', 'hit2', 'hit3', 'hit4', 'hitC', 'heavy'], SE_RATE = [1, .97, 1.03];
const SE_BUF = {}, SE_N = {};
function loadSe(a) { for (const k of SE_HIT) for (const i of [0, 1]) fetch('assets/se/' + k + '_' + (i + 1) + '.wav').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(ab => a.decodeAudioData(ab, b => { (SE_BUF[k] = SE_BUF[k] || [])[i] = b; }, () => { })).catch(() => { }); }
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); loadSe(AC); loadVo(AC); } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
/* ---------- 英語アナウンサーの声（2026-12-05。Kokoro am_adam、../assets/voice/<名前>.mp3。作り方は tonton-dungeon/_src/make_voice.py。3本で共用） ----------
   対戦の ROUND・FIGHT!・K.O.・結果と、試合中の COUNTER などの文字に合わせて鳴らす。デモ・アトラクトでは鳴らさない。
   大事な声（ラウンドの区切り）は前の声を止めて鳴らす。試合中の声は、ほかの声が鳴っている間は鳴らさない。ON/OFF は設定の「実況」（localStorage crimeFight.voice） */
const VO_NAMES = ['round_1', 'round_2', 'round_3', 'round_4', 'round_5', 'final_round', 'fight', 'ko', 'double_ko', 'time_up', 'perfect', 'draw', 'you_win', 'you_lose', 'p1_wins', 'p2_wins', 'counter', 'punish_counter', 'first_attack', 'crush', 'wall_splat'];
const VO_BANNER = { 'COUNTER': 'counter', 'COUNTER HIT': 'counter', 'R.I.S.C. COUNTER': 'counter', 'PUNISH COUNTER': 'punish_counter', 'FIRST ATTACK': 'first_attack', 'CRUSH': 'crush', 'WALL SPLAT': 'wall_splat' };
const VO_BUF = {}, VO = { on: true, src: [], end: 0 };
try { VO.on = localStorage.getItem('crimeFight.voice') !== '0'; } catch (e) { }
function loadVo(a) { for (const k of VO_NAMES) fetch('assets/voice/' + k + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(ab => a.decodeAudioData(ab, b => { VO_BUF[k] = b; }, () => { })).catch(() => { }); }
function voice(keys, minor) { // keys：名前1つ、または続けて読む名前の配列
  const a = AC; if (!VO.on || !a || a.state !== 'running') return;
  if (typeof game === 'undefined' || !game || game.demo || document.body.classList.contains('attract')) return;
  const now = a.currentTime; if (minor && now < VO.end) return;
  if (!minor) { VO.src.forEach(s => { try { s.stop(); } catch (e) { } }); VO.src = []; }
  let t = now; for (const k of [].concat(keys)) { const b = VO_BUF[k]; if (!b) continue; const s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start(t); VO.src.push(s); t += b.duration + .12; }
  VO.end = t;
}

function sfx(kind) {
  const a = AC; if (!a || a.state !== 'running') return;
  const se = SE_BUF[kind];
  if (se) { const n = SE_N[kind] = (SE_N[kind] || 0) + 1, buf = se[n % 2] || se[(n + 1) % 2]; const src = a.createBufferSource(); src.buffer = buf; src.playbackRate.value = SE_RATE[n % 3]; src.connect(a.destination); src.start(); return; }
  const t = a.currentTime, g = a.createGain(); g.gain.value = .5; g.connect(a.destination);
  const noise = (dur, f, q, vol) => { const b = a.createBuffer(1, a.sampleRate * dur | 0, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const gg = a.createGain(); gg.gain.value = vol; s.connect(fl); fl.connect(gg); gg.connect(g); s.start(t); };
  const tone = (f1, f2, dur, vol, type) => { const o = a.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); const gg = a.createGain(); gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(gg); gg.connect(g); o.start(t); o.stop(t + dur); };
  // 打撃音の段は hit0＝弱 … hit4＝超必殺。カウンター・パニッシュは hitC。打撃の合成音は録音素材が読めないときの代わり
  if (kind === 'hit0') { noise(.06, 2600, 1, .7); tone(240, 120, .07, .45); }
  else if (kind === 'hit1') { noise(.1, 1400, .9, .9); tone(170, 70, .14, .8); }
  else if (kind === 'hit2') { noise(.18, 800, .7, 1.1); tone(120, 38, .28, 1.1); tone(70, 30, .35, .8); }
  else if (kind === 'hit3') { noise(.2, 700, .6, 1.1); tone(130, 40, .3, 1); tone(400, 120, .2, .3, 'triangle'); }
  else if (kind === 'hit4') { noise(.4, 500, .5, 1.2); tone(100, 28, .55, 1.2); tone(60, 25, .6, .9); }
  else if (kind === 'hitC') { noise(.18, 800, .7, 1.1); tone(120, 38, .28, 1.1); tone(1900, 1300, .12, .22, 'square'); noise(.08, 4200, 2, .4); }
  else if (kind === 'hit') { noise(.12, 900, .8, .9); tone(160, 50, .16, .8); }
  else if (kind === 'heavy') { noise(.18, 600, .7, 1); tone(120, 35, .25, 1); }
  else if (kind === 'block') { noise(.06, 2600, 2, .5); tone(700, 400, .05, .15, 'square'); }
  else if (kind === 'swing') noise(.1, 1800, 1.2, .12);
  else if (kind === 'ko') { tone(90, 30, .7, 1); noise(.4, 400, .6, .6); }
  else if (kind === 'land') noise(.05, 300, 1, .15);
  else if (kind === 'rc') { tone(300, 1200, .25, .4, 'triangle'); noise(.3, 3000, 1, .3); }
  else if (kind === 'super') { tone(200, 900, .6, .5, 'sawtooth'); tone(100, 400, .6, .4); }
  else if (kind === 'beep') tone(880, 880, .08, .2, 'square');
  else if (kind === 'stamp') { tone(140, 60, .3, .9); noise(.15, 500, .8, .7); }
}

/* ---------- 入力（キーボード・タッチ・ゲームパッド。2回押しでダッシュ。P＋K同時押しで投げ） ---------- */
let VS2 = false, FACE = false, FACE_ON = false; try { const v = localStorage.getItem('crimeFight.vs'); VS2 = v === '2' || v === 'f'; FACE = v === 'f'; } catch (e) { } // 同じ端末で2人対戦（FACE＝対面：1台をテーブルに置き、向かい合って遊ぶ。FACE_ON＝いま対面の画面）
const KMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', KeyJ: 'P', KeyZ: 'P', KeyI: 'HP', KeyK: 'LK', KeyX: 'LK', KeyO: 'K', KeyC: 'K', KeyL: 'D', KeyP: 'Q', KeyU: 'T', KeyB: 'T', Space: 'RC', Semicolon: 'RC', KeyV: 'RC', KeyH: 'PR', ShiftLeft: 'AS', ShiftRight: 'AS' };
// 4ボタン（2026-12-01）：J/Z＝弱P、I＝強P、K/X＝弱K、O/C＝強K。必殺技・技・スーパーアーツ・アシストのキーは BASIC_ONLY のあいだ外している
// 2人対戦のとき：1P＝WASD、F＝弱P V＝強P G＝弱K B＝強K、T＝投げ、R＝RC、E＝パリィ ／ 2P＝矢印、J＝弱P M＝強P K＝弱K ,＝強K、I＝投げ、O＝RC、U＝パリィ
// 必殺技ボタン：A＝裂空弾（hadou）、B＝天衝拳（dp）、C＝旋風二段脚（tatsu）
const KMAP2 = { KeyA: [0, 'l'], KeyD: [0, 'r'], KeyW: [0, 'u'], KeyS: [0, 'd'], KeyF: [0, 'P'], KeyV: [0, 'HP'], KeyG: [0, 'LK'], KeyB: [0, 'K'], KeyT: [0, 'T'], KeyR: [0, 'RC'], KeyE: [0, 'PR'],
  ArrowLeft: [1, 'l'], ArrowRight: [1, 'r'], ArrowUp: [1, 'u'], ArrowDown: [1, 'd'], KeyJ: [1, 'P'], KeyM: [1, 'HP'], KeyK: [1, 'LK'], Comma: [1, 'K'], KeyI: [1, 'T'], KeyO: [1, 'RC'], KeyU: [1, 'PR'] };
const T_STEP_KEYS = { KeyH: [0, 'ZAway'], KeyL: [0, 'ZNear'] };
const T_STEP_KEYS_VS = { KeyE: [0, 'ZAway'], KeyQ: [0, 'ZNear'], KeyU: [1, 'ZAway'], Period: [1, 'ZNear'] };
function keyOf(code) {
  const side = MODE === 'T' && (VS2 ? T_STEP_KEYS_VS : T_STEP_KEYS)[code];
  if (side) return side;
  if (VS2) return KMAP2[code] || null; const k = KMAP[code]; return k ? [0, k] : null; }
// S：PR＝ドライブパリィ（押している間）、X＝スーパーアーツ
const BTN = ['P', 'HP', 'LK', 'K', 'D', 'Q', 'S', 'RC', 'T', 'A', 'B', 'C', 'X', 'PRe', 'BU', 'DS', 'ZAway', 'ZNear'], SPB = { A: 'hadou', B: 'dp', C: 'tatsu' };
function mkIN() { return { keys: {}, touch: { l: 0, r: 0, u: 0, d: 0, hold: {} }, buf: { P: 0, HP: 0, LK: 0, K: 0, D: 0, Q: 0, S: 0, RC: 0, T: 0, A: 0, B: 0, C: 0, X: 0, PRe: 0, BU: 0, DS: 0, ZAway: 0, ZNear: 0 }, prev: { l: 0, r: 0, u: 0, PR: 0 }, tap: { l: -99, r: -99 }, last: { P: -99, K: -99 }, frame: 0, padPrev: {} }; }
const INS = [mkIN(), mkIN()], IN = INS[0];
// 同時押し（4F以内）。元ネタどおり：S＝弱＋中で投げ／T＝左P＋左K・右P＋右Kで投げ／G＝P＋K＋S で RC（投げは 前・後ろ＋D）
const COMBO_PRESS = { S: [[['P', 'HP'], 'T']], T: [[['P', 'LK'], 'T'], [['HP', 'K'], 'T']], G: [[['P', 'HP', 'LK'], 'RC']] };
const BUF_F = () => MODE === 'S' ? 5 : 8; // 先行入力の長さ。S は元ネタどおり 5F（T・G は今まで どおり 8F）
// 対戦の G（gg.js）：RC＝P・K・S・HS のどれか3つ、バースト＝D＋S／D＋HS、デフレクトシールド＝（後ろ＋）D＋P／D＋K。ベルトの間は今までの G のまま
const COMBO_GV = [[['P', 'HP', 'LK'], 'RC'], [['P', 'HP', 'K'], 'RC'], [['P', 'LK', 'K'], 'RC'], [['HP', 'LK', 'K'], 'RC'], [['LK', 'D'], 'BU'], [['K', 'D'], 'BU'], [['P', 'D'], 'DS'], [['HP', 'D'], 'DS']];
function press(I, k) { I.buf[k] = BUF_F(); I.last[k] = I.frame; if (k === 'T') I.tk = 1; /* 投げボタン（U）は左投げ */ for (const [keys, out] of (MODE === 'G' && GVS() ? COMBO_GV : COMBO_PRESS[MODE]) || []) if (keys.includes(k) && keys.every(b => I.frame - (I.last[b] ?? -99) <= 4)) { I.buf[out] = BUF_F(); if (MODE === 'T' && out === 'T') I.tk = keys.includes('P') ? 1 : 2; for (const b of keys) I.buf[b] = 0; } }
function typing(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'); }
addEventListener('keydown', e => { if (typing(e)) return; const m = keyOf(e.code); if (!m) return; e.preventDefault(); audio(); const I = INS[m[0]], k = m[1]; if (!I.keys[e.code] && (BTN.includes(k) || k === 'PR')) press(I, k === 'PR' ? 'PRe' : k); I.keys[e.code] = 1; });
addEventListener('keyup', e => { INS[0].keys[e.code] = 0; INS[1].keys[e.code] = 0; });
addEventListener('blur', () => { for (const I of INS) for (const k in I.keys) I.keys[k] = 0; });
// ゲームパッド（標準配列）：十字キー／左スティック、□(X)=弱P △(Y)=強P ×(A)=弱K ○(B)=強K、L1=投げ R1=RC
const PADB = { 2: 'P', 3: 'HP', 0: 'LK', 1: 'K', 7: 'D', 6: 'Q', 4: 'T', 5: 'RC' }; // L2＝必殺（T・G） // S：SELECT(8)＝ドライブパリィ（押している間）、R3(11)＝スーパーアーツ
function readPad(i, h, noPress) {
  let gp = null; try { const l = navigator.getGamepads ? navigator.getGamepads() : []; gp = [...l].filter(Boolean)[i] || null; } catch (e) { }
  const I = INS[i]; if (!gp) return;
  const b = n => gp.buttons[n] && gp.buttons[n].pressed, ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  if (MODE === 'T' && !noPress) {
    for (const [button, key] of [[10, 'ZAway'], [11, 'ZNear']]) {
      const on = b(button);
      if (on && !I.padPrev[button]) press(I, key);
      I.padPrev[button] = on;
    }
  } else if (b(10)) h.AS = 1; // L3＝アシスト（押している間）
  if (b(8)) { h.PR = 1; if (!noPress && !I.padPrev[8]) press(I, 'PRe'); } if (!noPress) I.padPrev[8] = b(8);
  if (b(14) || ax < -.5) h.l = 1; if (b(15) || ax > .5) h.r = 1; if (b(12) || ay < -.6) h.u = 1; if (b(13) || ay > .6) h.d = 1;
  if (!noPress) for (const n in PADB) { const on = b(+n); if (on && !I.padPrev[n]) press(I, PADB[n]); I.padPrev[n] = on; }
}
let INPUT_HOOK = null; // 拳（fps/）が入れる。null なら今までどおり
function readHuman(facing, pi) {
  const I = INS[pi || 0], tch = !pi || FACE_ON, h = !tch ? { l: 0, r: 0, u: 0, d: 0, PR: 0, AS: 0 } : Object.assign(touchDirs(I.touch), { PR: I.touch.PR || 0, AS: I.touch.AS || 0 });
  if (tch) touchTick(I.touch);
  for (const c in I.keys) if (I.keys[c]) { const m = keyOf(c); if (m && m[0] === (pi || 0) && (m[1] === 'PR' || m[1] === 'AS' || 'lrud'.includes(m[1]))) h[m[1]] = 1; }
  readPad(pi || 0, h);
  if (INPUT_HOOK) INPUT_HOOK(h, pi || 0, I, false); // 拳（fps/）：方向の読み替え（前後＝↑↓、横移動＝←→）
  I.frame++;
  h.uE = h.u && !I.prev.u;
  const dash = { l: 0, r: 0 };
  for (const d of ['l', 'r']) if (h[d] && !I.prev[d]) { if (I.frame - I.tap[d] < 14) dash[d] = 1; I.tap[d] = I.frame; }
  h.dashF = facing > 0 ? dash.r : dash.l; h.dashB = facing > 0 ? dash.l : dash.r;
  if (h.PR && !I.prev.PR) I.buf.PRe = Math.max(I.buf.PRe, 8); // 押し始め（キー・画面ボタン・パッドの取りこぼし対策）
  I.prev = { l: h.l, r: h.r, u: h.u, PR: h.PR };
  for (const b of BTN) h[b] = I.buf[b] > 0 ? 1 : 0;
  h.SP = h.A ? SPB.A : h.B ? SPB.B : h.C ? SPB.C : 0; h._sp = h.SP; h.SPbtn = h.SP ? 1 : 0; // 必殺技ボタン（ボタン1つで出る）
  if (h.T) h.TK = I.tk || 1; // T：どちらの投げか（1＝左投げ 1＋3、2＝右投げ 2＋4）
  h._hum = 1; // 人の入力（Fighter.update が先行入力の後始末をする）
  return h;
}
/* ヒットストップ中も方向だけは記録する（コマンドのキャンセル用） */
function readDirs(pi) { const I = INS[pi], h = pi && !FACE_ON ? { l: 0, r: 0, u: 0, d: 0 } : touchDirs(I.touch);
  for (const c in I.keys) if (I.keys[c]) { const m = keyOf(c); if (m && m[0] === pi && 'lrud'.includes(m[1])) h[m[1]] = 1; } readPad(pi, h, true); if (INPUT_HOOK) INPUT_HOOK(h, pi, I, true); return h; }
function holdStep() { if (!P1 || !P1.update || game.demo) return; P1.recordDir(readDirs(0)); if (VS2 && game.mode !== 'training' && P2 && P2.update) P2.recordDir(readDirs(1)); }
function afterHuman(h, pi) { const I = INS[pi || 0]; if (h._sp && !h.SP) h.A = h.B = h.C = 0; for (const b of BTN) { if (I.buf[b] > 0 && !h[b]) I.buf[b] = 0; else if (I.buf[b] > 0) I.buf[b]--; } }
/* スティックを短くタップしても方向キーとして届くよう、入った方向は最低 TAP_HOLD フレーム保つ（ちょこちょこ歩き・→→のダッシュ用） */
const TAP_HOLD = 4;
function touchDirs(T) { const H = T.hold || (T.hold = {}); return { l: T.l || H.l > 0 ? 1 : 0, r: T.r || H.r > 0 ? 1 : 0, u: T.u || H.u > 0 ? 1 : 0, d: T.d || H.d > 0 ? 1 : 0 }; }
function touchTick(T) { const H = T.hold || (T.hold = {}); for (const k in H) if (H[k] > 0) H[k]--; }
/* 画面ボタン。root の中の #pad・#btns・#spBtns を I（INS[0] か INS[1]）につなぐ。
   flip＝対面の2P側（180度回した箱の中）。2Pの画面は左右を反転して映すので（自分が左に見える）、
   2Pから見た右＝世界の左。上下は2Pから見たままでよい */
function bindTouch(root, I, flip) {
  const q = id => root.querySelector('#' + id), pad = q('pad'), knob = q('knob'); let pid = null;
  function set(e) { const r = pad.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); if (flip) { dx = -dx; dy = -dy; } // 2P から見た向き
    const R = r.width / 2, len = Math.hypot(dx, dy), nx = dx / Math.max(len, 1), ny = dy / Math.max(len, 1), on = len > R * .18, T = I.touch;
    const L = on && nx < -.38 ? 1 : 0, Rt = on && nx > .38 ? 1 : 0;
    const nd = { l: flip ? Rt : L, r: flip ? L : Rt, u: on && ny < -.42 ? 1 : 0, d: on && ny > .42 ? 1 : 0 };
    for (const k in nd) { if (nd[k] && !T[k]) T.hold[k] = TAP_HOLD; T[k] = nd[k]; }
    const m = Math.min(len, R * .55); knob.style.transform = `translate(${nx * m}px,${ny * m}px)`; }
  function clear() { const T = I.touch; T.l = T.r = T.u = T.d = 0; knob.style.transform = ''; pid = null; }
  pad.addEventListener('pointerdown', e => { e.preventDefault(); audio(); pid = e.pointerId; try { pad.setPointerCapture(pid); } catch (_) { } set(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === pid) set(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => pad.addEventListener(n, e => { if (e.pointerId === pid) clear(); }));
  { const b = q('bAS'); b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); I.touch.AS = 1; b.classList.add('on'); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, () => { I.touch.AS = 0; b.classList.remove('on'); })); }
  [['bP', 'P'], ['bHP', 'HP'], ['bLK', 'LK'], ['bK', 'K'], ['bD', 'D'], ['bQ', 'Q'], ['bT', 'T'], ['bRC', 'RC'], ['bZAway', 'ZAway'], ['bZNear', 'ZNear']].forEach(([id, k]) => { const b = q(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); press(I, k); b.classList.add('on'); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, () => b.classList.remove('on'))); });
  { const b = q('bPR'); b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); I.touch.PR = 1; press(I, 'PRe'); b.classList.add('on'); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, () => { I.touch.PR = 0; b.classList.remove('on'); })); }
}
bindTouch(document, IN, false);
addEventListener('touchstart', () => document.body.classList.add('touch'), { passive: true, once: true });
if (MOBILE) document.body.classList.add('touch');
/* 対面（2P側）：操作パネル・ラウンドの文字を複製し、180度回した箱（#faceTop）に入れる。
   配置は上下対称なので、同じ CSS（同じ id）のままで2Pの手元に来る。id の重複は意図的（$() は先にある1P側を返す） */
const faceTop = document.createElement('div'); faceTop.id = 'faceTop';
['touch', 'msg', 'sub', 'dev'].forEach(id => faceTop.appendChild($(id).cloneNode(true)));
document.body.appendChild(faceTop); bindTouch(faceTop, INS[1], true);
const FACE_EL = { msg: faceTop.querySelector('#msg'), sub: faceTop.querySelector('#sub'), rc: faceTop.querySelector('#bRC'), dev: faceTop.querySelector('#devFm'), devTx: faceTop.querySelector('#devTx') };
function faceSyncLabels() { faceTop.querySelectorAll('#touch button').forEach(b => { const o = $(b.id); if (o) b.textContent = o.textContent; }); }

/* ---------- 演出 ---------- */
const sparks = [];
const sparkTex = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,240,180,.9)'); r.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(k); })();
/* 演出の絵（assets/ui。ChatGPT 製）。読み込めるまでは丸い光で代用 */
const FXT = {}; { const L = new THREE.TextureLoader(); ['hit', 'ink_green', 'ink_cyan', 'guard'].forEach(k => L.load('assets/ui/fx_' + k + '.png', t => { t.encoding = THREE.sRGBEncoding; FXT[k] = t; })); }
function spark(x, y, blocked, big, col, flip, scale, depth = LANE_Z) {
  const kind = blocked ? 'guard' : col === 0x9cff6a ? 'ink_green' : (col === 0x40ff90 || col === 0x5ad8ff || col === 0x40ffd0) ? 'ink_cyan' : 'hit', tex = FXT[kind];
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex || sparkTex, color: tex ? (kind === 'hit' && col ? col : 0xffffff) : col || (blocked ? 0x9fd8ff : 0xffffff), transparent: true, depthTest: false, blending: kind === 'hit' || !tex ? THREE.AdditiveBlending : THREE.NormalBlending }));
  if (tex && kind !== 'guard') m.material.rotation = Math.random() * Math.PI * 2;
  const s = tex ? (kind === 'guard' ? (big ? .9 : .6) : kind === 'hit' ? (big ? 1.1 : .7) : (big ? 1.3 : .6)) : big ? .8 : blocked ? .35 : .5;
  m.position.set(x, y, depth + .15); m.userData = { t: 0, s: s * (scale || 1), flip: flip ? -1 : 1, life: (big ? .34 : .24) * Math.min(1.6, scale || 1) }; m.renderOrder = 20; S.add(m); sparks.push(m);
}
/* ---------- 絵のエフェクト（assets/ui/fx_*.png、2026-12-04 利用者の持ち込み。対戦・ベルト・ダンジョンで共通） ----------
   fx(種類, x, y, z, o)：板を1枚出して、大きくしながら消す。床に寝かせる物（floor）は向きを変えて貼る。見た目だけで状態は触らない。
   o：s（大きさ m）・life（秒）・grow（終わりの倍率）・start（始めの倍率）・rot（角度。'r' で乱数）・spin（回る速さ）・col（色）・add（光る＝加算）・
      floor（床に寝かせる）・hold（はっきり見えている割合）・vy（上へ昇る速さ）・flip（左右反転）・depth（物の後ろに隠れる）
   絵が読めていなければ何もしない（今までの火花はそのまま） */
const FX_KIND = { // 種類ごとの既定
  hit: { add: 1, s: .9, life: .22, grow: 1.5, rot: 'r' }, guard: { s: .8, life: .22, grow: 1.3 }, counter: { add: 1, s: 1.5, life: .3, grow: 1.6, rot: 'r' },
  ink_green: { s: 1.2, life: .35, grow: 1.4, rot: 'r' }, ink_cyan: { s: 1.2, life: .35, grow: 1.4, rot: 'r' },
  elec_1: { add: 1, s: 1.3, life: .28, grow: 1.25, rot: 'r' }, elec_2: { add: 1, s: 1.3, life: .28, grow: 1.25, rot: 'r' }, elec_3: { add: 1, s: 1.3, life: .28, grow: 1.25, rot: 'r' },
  heat_burst: { add: 1, s: 2.2, life: .5, start: .3, grow: 2.6, floor: 1 }, heat_smash: { add: 1, s: 2.4, life: .55, start: .7, grow: 1.3, hold: .3 },
  heat_flame_1: { add: 1, s: .9, life: .45, start: .8, grow: 1.1, vy: .9 }, heat_flame_2: { add: 1, s: .9, life: .45, start: .8, grow: 1.1, vy: .9 },
  wall_crack: { s: 1.6, life: 1.6, start: .9, grow: 1.05, hold: .6, rot: 'r' }, floor_crack: { s: 1.8, life: 4, start: .95, grow: 1, hold: .7, floor: 1, rot: 'r' },
  screw: { add: 1, s: 1.3, life: .4, start: .8, grow: 1.3, spin: 9 }, armor: { add: 1, s: 1.1, life: .25, start: .9, grow: 1.2, hold: .3 },
  ten_finish: { add: 1, s: 1.8, life: .3, start: .6, grow: 1.4 }, shock_ring: { add: 1, s: 1.6, life: .4, start: .25, grow: 2.2, floor: 1 },
  dust_1: { s: 1.1, life: .5, start: .6, grow: 1.6, vy: .25 }, dust_2: { s: 1.1, life: .5, start: .6, grow: 1.6, vy: .25 },
  swing_punch: { add: 1, s: 1.0, life: .14, start: .8, grow: 1.2 }, swing_kick: { add: 1, s: 1.2, life: .16, start: .85, grow: 1.15 },
  ko_star: { add: 1, s: 3, life: .45, start: .4, grow: 1.4, hold: .15 },
};
const FXTEX = {}; { const L = new THREE.TextureLoader(); Object.keys(FX_KIND).forEach(k => L.load('assets/ui/fx_' + k + '.png', t => { t.encoding = THREE.sRGBEncoding; FXTEX[k] = t; })); }
const fxList = [], fxPool = { s: [], f: [] }; let fxPlane = null;
function fx(kind, x, y, z, o) {
  const K = FX_KIND[kind], tex = FXTEX[kind]; if (!K || !tex) return null; o = Object.assign({}, K, o || {});
  if (fxList.length >= 80) fxEnd(fxList[0], 0);
  const fl = !!o.floor, add = !!o.add;
  let m = (fl ? fxPool.f : fxPool.s).pop();
  if (!m) { const mat = fl ? new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }) : new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
    if (fl) { fxPlane = fxPlane || new THREE.PlaneGeometry(1, 1); m = new THREE.Mesh(fxPlane, mat); m.rotation.x = -Math.PI / 2; } else m = new THREE.Sprite(mat); m.userData.fl = fl; }
  const mt = m.material; mt.map = tex; mt.color.setHex(o.col || 0xffffff); mt.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; mt.depthTest = !!(o.depth || fl); mt.opacity = 1; mt.needsUpdate = true;
  const r = o.rot === 'r' ? Math.random() * Math.PI * 2 : o.rot || 0; if (fl) m.rotation.z = r; else mt.rotation = r;
  m.position.set(x, fl ? Math.max(.02, y) : y, z); m.renderOrder = fl ? 3 : 21; m.visible = true;
  m.userData.o = o; m.userData.t = 0; m.userData.r = r; m.userData.y0 = m.position.y; fxScale(m, 0); S.add(m); fxList.push(m); return m;
}
function fxScale(m, u) { const o = m.userData.o, k = o.s * ((o.start != null ? o.start : .5) + ((o.grow != null ? o.grow : 1.5) - (o.start != null ? o.start : .5)) * (1 - (1 - u) * (1 - u))); m.scale.set(k * (o.flip ? -1 : 1), k, k); }
function fxEnd(m, i) { const k = i != null ? i : fxList.indexOf(m); if (k >= 0) fxList.splice(k, 1); if (m.parent) m.parent.remove(m); m.visible = false; (m.userData.fl ? fxPool.f : fxPool.s).push(m); }
function fxTick(dt) {
  for (let i = fxList.length - 1; i >= 0; i--) { const m = fxList[i], d = m.userData, o = d.o; d.t += dt; const u = d.t / o.life;
    if (u >= 1 || !m.parent) { fxEnd(m, i); continue; }
    fxScale(m, u); const hd = o.hold || 0; m.material.opacity = u < hd ? 1 : 1 - (u - hd) / (1 - hd);
    if (o.spin) { d.r += o.spin * dt; if (d.o.floor) m.rotation.z = d.r; else m.material.rotation = d.r; }
    if (o.vy) m.position.y = d.y0 + o.vy * d.t; }
}
function fxClear() { for (let i = fxList.length - 1; i >= 0; i--) fxEnd(fxList[i], i); }
const fxPick = (...k) => k[Math.random() * k.length | 0];
// 対戦の板の z（奥行き）に出す近道
const fxv = (kind, x, y, o) => fx(kind, x, y, LANE_Z + .2, o);

/* 横のバナー（その人の側に出る帯）。f が P1 なら左、P2 なら右 */
function banner(f, t, cls) {
  if (VO_BANNER[t] && game && game.mode === 'fight') voice(VO_BANNER[t], true);
  if (f !== P1 && f !== P2) { popText(t, cls); return; }
  const box = $(f === P1 ? 'bn1' : 'bn2'); if (!box) return; const e = document.createElement('div'); e.className = 'bn ' + (cls || ''); e.textContent = t; box.prepend(e);
  while (box.children.length > 3) box.lastChild.remove(); setTimeout(() => e.remove(), 1500);
}
function cutin(f, t) { const e = $('cutin'); e.innerHTML = '<span>' + esc(t) + '</span>'; e.className = ''; void e.offsetWidth; e.className = 'on ' + (f === P2 ? 'r' : 'l'); }
function popText(t, cls) { const e = $('pop'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'on ' + (cls || ''); }
let slowMoT = 0, hitstop = 0, slowT = 0, shake = 0, superT = 0, superWho = null, rcT = 0, rcWho = null;
FX = {
  sfx, spark,
  pop: (f, t) => banner(f, t),
  moveName: (f, n) => { const e = $(f === P1 ? 'mv1' : 'mv2'); if (!e) return; e.textContent = n; e.className = 'mv'; void e.offsetWidth; e.className = 'mv on'; },
  rc: (f, kind, slow) => { const K = { red: ['赤', 'rc'], purple: ['紫', 'rcp'], blue: ['青', 'rcb'], yellow: ['黄', 'rcy'] }[kind] || ['', 'rc']; sfx('rc'); rcT = slow != null ? slow : 24; rcWho = f === P1 ? P2 : P1; banner(f, (K[0] ? K[0] + '・' : '') + 'ロマンキャンセル', 'rc'); const r = $('flash'); r.className = ''; void r.offsetWidth; r.className = K[1]; spark(f.x, 1.0, false, true, kind === 'blue' ? 0x5ad8ff : kind === 'yellow' ? 0xffd23c : kind === 'purple' ? 0xc060ff : 0xff3c64); },
  tech: (a, d) => { const extra = a.thr?.sample && a.thr.tgt === d && a.thr.kind === 2 ? 3 : 0; d.st.tech++; for (const p of [a, d]) { const t = p.thr && p.thr.tgt; p.thr = null; p.thrownBy = null; p.state = 'block'; p.stun = MODE === 'G' && GVS() ? 31 : 16 + (p === a ? extra : 0); p.crouchBlock = false; p.atk = null; p.y = 0; p.vy = 0; if (t && t.state === 'thrown') t.state = 'idle'; }
    const s = Math.sign(d.x - a.x) || a.facing; a.vx = -s * 2.6; d.vx = s * 2.6; hitstop = 4; sfx('block'); spark((a.x + d.x) / 2, 1.1, true, true); banner(d, '投げ抜け'); },
  throwHit: (a, d, back) => {
    const G = MODE === 'G', dmg = Math.round((G ? 14 : MODE === 'S' ? 12 : a.thr?.sample ? tDamage(35) : 18) * (d.punishThrow ? 1.5 : 1) * a.ST.atk * d.ST.def), dir = back ? -a.facing : a.facing, live = game.mode === 'fight' || game.mode === 'training';
    if (live) { d.hp = Math.max(0, d.hp - dmg); d.combo = 1; d.comboDmg = dmg; game.lastHit = { by: a, name: back ? '後ろ投げ' : '投げ', dmg, combo: 1, total: dmg }; onScore(a, dmg); a.st.thr++; a.st.dmg += dmg; readWin(a); if (G) { a.tension = Math.min(100, a.tension + 10); d.burst = Math.min(100, d.burst + dmg * .6); } }
    hitstop = 8; shake = .09; sfx('heavy'); spark(d.x, d.y + .6, false, true); fx('shock_ring', d.x, .02, LANE_Z, { floor: 1, s: 1.4 });
    if (d.hp <= 0 && game.mode === 'fight') { game.finish = 'V'; d.state = 'ko'; d.sf = 0; d.vx = dir * 2.6; d.vy = 2.4; d.y = Math.max(d.y, .01); hitstop = 16; endRound(a, 'ko'); return; }
    if (d.hp <= 0) d.hp = 1;
    d.state = 'down'; d.sf = 0; d.stun = G ? 34 : MODE === 'S' ? (back ? THROW_S.stunB : THROW_S.stunF) : 50; d.air = true; d.vx = dir * 2.2; d.vy = MODE === 'S' ? THROW_S.vy : 2.4; d.y = Math.max(d.y, .01); if ((DEV || game.mode === 'training') && game.lastHit) game.lastHit.adv = 'ダウン（起き上がりまで +' + (MODE === 'S' ? (back ? 11 : 18) : d.stun + 20 - 16) + 'F）'; banner(a, d.punishThrow ? 'PUNISH COUNTER' : back ? '後ろ投げ' : '投げ', d.punishThrow ? 'ct' : ''); d.punishThrow = false;
  },
  burst: (f, gold) => { sfx('rc'); const r = $('flash'); r.className = ''; void r.offsetWidth; r.className = gold ? 'rcy' : 'burst'; banner(f, gold ? '金バースト' : 'バースト', 'bs'); spark(f.x, f.y + 1, false, true, 0x5ad8ff); fx('shock_ring', f.x, .02, LANE_Z, { floor: 1, s: 2.4, col: gold ? 0xffd23c : 0x9fe8ff }); fxv('ink_cyan', f.x, f.y + 1, { s: 1.8 }); hitstop = 6; },
  burstHit: (f, o) => {
    if (o.inv > 0 || ['ko', 'down', 'getup'].includes(o.state) || Math.abs(o.x - f.x) > 1.7 || Math.abs(o.y - f.y) > 1.8) return;
    if (o.thr) { const t = o.thr.tgt; if (t && t.state === 'thrown') t.state = 'idle'; o.thr = null; }
    const s = Math.sign(o.x - f.x) || -f.facing; o.state = 'hit'; o.air = true; o.atk = null; o.sf = 0; o.vy = 5.2; o.vx = s * 3.2; o.y = Math.max(o.y, .02); o.stun = 34; o.combo = 1; o.comboDmg = 0;
    hitstop = 10; shake = .1; sfx('heavy'); spark((f.x + o.x) / 2, f.y + 1, false, true, f.gold ? 0xffd23c : 0x5ad8ff);
    if (f.gold) { f.pbT = GG.pbF; banner(f, 'POSITIVE BONUS', 'rc'); } // 金バーストが当たるとポジティブボーナス
  },
  superFlash: (f, label) => { sfx('super'); superT = 40; superWho = f; hitstop = 0; const r = $('flash'); r.className = ''; void r.offsetWidth; r.className = 'super'; cutin(f, label || '覚醒'); fxv('ko_star', f.x, f.y + 1.2, { s: 2.2, col: 0xffe08a }); fxv(fxPick('heat_flame_1', 'heat_flame_2'), f.x, f.y + .6, { s: 1.5, life: .6 }); },
  fire: fireProj, hasProj: f => PROJ.some(q => q.owner === f),
  di: f => { banner(f, 'ドライブインパクト', 'di'); spark(f.x, 1.0, false, true, 0x9cff6a); fxv('ink_green', f.x + f.facing * .3, 1.0, { s: 1.3 }); sfx('rc'); },
  land: f => fxv(fxPick('dust_1', 'dust_2'), f.x, .3, { s: 1.3 }), // 倒れた体が床に落ちた（fighter.js の land）
  cost: (f, n) => { const v = $(f === P1 ? 'v1' : 'v2'); if (!v) return; const e = document.createElement('b'); e.className = 'cost'; e.textContent = '−' + n; v.parentNode.appendChild(e); setTimeout(() => e.remove(), 900); },
  rush: f => { spark(f.x - f.facing * .3, .4, false, false, 0x9cff6a); },
  rage: f => { banner(f, 'RAGE', 'rg'); spark(f.x, 1.0, false, true, 0xff3030); },
};

/* ---------- 得点（アーケード。arcade.js が ARCADE を持つ） ---------- */
function onScore(a, dmg) {
  if (game.mode !== 'fight') return;
  if (!game.firstBy) { game.firstBy = a; banner(a, 'FIRST ATTACK', 'fa'); }
  if (typeof ARCADE !== 'undefined' && ARCADE && !ARCADE.challenge && a === P1) ARCADE.score += dmg * 100;
}

/* ---------- 当たり判定 ---------- */
function hittable(d) { return !(d.inv > 0 || d.state === 'down' || d.state === 'ko' || d.state === 'getup' || d.state === 'thrown'); }
function heightOk(ht, d, ay) {
  const dAir = d.y > .08;
  if (MODE === 'T') {
    if (ht === 'high' && !dAir && (d.crouch || tTimedWindow(d.atk, 'tHighCrush'))) return false;
    if (ht === 'low' && tTimedWindow(d.atk, 'tLowCrush')) return false;
  }
  if (ht === 'low' && dAir) return false;
  return Math.abs(ay - d.y) <= 1.25;
}
/* S：判定の箱（DESIGN.md 6-0・6-7）。体格比 1.0＝BODY（1.60m）。食らい判定は 体（立ち／しゃがみ）＋技を出している間の手足 */
const BR = BODY; // 体格比 1.0 の長さ（fighter.js）
function hurtBoxes(d) {
  const dl = d.state === 'attack' && d.atk ? d.atk.def : null, cr = d.crouch || (dl && dl.crouch);
  const top = dl && dl.lowBody ? dl.lowBody : cr ? .65 : 1.0, bx = cr ? [-.15, .18] : [-.15, .15];
  const W = (x0, x1, y0, y1) => { const a = d.x + d.facing * x0 * BR, b = d.x + d.facing * x1 * BR; return [Math.min(a, b), Math.max(a, b), d.y + y0 * BR, d.y + y1 * BR]; };
  const out = [W(bx[0], bx[1], 0, top)];
  if (dl && dl.limb) { const h0 = dl.hits[0], st = h0 ? h0.st : (dl.anim ? dl.anim.st : 0), act = h0 ? h0.act : 1, rec = dl.total - st - act, f = d.atk.f;
    if (f >= st && f < st + act + Math.floor(rec / 2)) { const y = h0 && h0.box ? h0.box : [0, 0, (dl.limbY || [.6, .9])[0], (dl.limbY || [.6, .9])[1]]; out.push(W(dl.limb[0], dl.limb[1], y[2], y[3])); } }
  return out;
}
function boxHit(a, h, d) {
  const b = h.box, x0 = a.x + a.facing * b[0] * BR, x1 = a.x + a.facing * b[1] * BR, base = a.atk && a.atk.def.boxAbs ? 0 : a.y;
  const ax0 = Math.min(x0, x1), ax1 = Math.max(x0, x1), ay0 = base + b[2] * BR, ay1 = base + b[3] * BR;
  return hurtBoxes(d).some(q => ax0 <= q[1] && ax1 >= q[0] && ay0 <= q[3] && ay1 >= q[2]);
}
/* 開発段階なので、対戦中もフレームメーター・発生・有利不利を出す（DEV）。完成時に false にする */
const DEV = true;
/* ---------- 判定の箱の表示（対戦中・トレーニング。タイトルとトレーニングの「判定」ボタンで切り替え）（DESIGN.md 6-0・4-1。3D とは別の板に端末の解像度で描く。勝ち負けの計算には関わらない） ----------
   青＝体の食らい判定／水色＝手足の食らい判定（技を出している間）／赤＝攻撃判定（持続中）・飛び道具／黄＝投げ（判定のフレーム）／灰＝押し合いの幅
   S は判定データそのもの。T・G は箱を持っていないので、リーチと段から作った目安（点線） */
let SHOW_BOX = true; try { SHOW_BOX = localStorage.getItem('crimeFight.boxes') !== '0'; } catch (e) { } // テスト段階なので初期値は表示（対戦中も）
const boxCv = document.createElement('canvas'); boxCv.id = 'boxCv'; document.body.appendChild(boxCv); const boxG = boxCv.getContext('2d');
const BOX_Y = { high: [1.2, 1.65], mid: [.75, 1.3], low: [0, .45], over: [.9, 1.5] };
function drawBoxes() {
  const on = SHOW_BOX && P1 && P1.update && ['intro', 'fight', 'ko', 'training'].includes(game.mode); boxCv.style.display = on ? 'block' : 'none'; if (!on) return;
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (boxCv.width !== W || boxCv.height !== H) { boxCv.width = W; boxCv.height = H; }
  boxG.clearRect(0, 0, W, H);
  // 対面：キャンバスは 上＝2Pのモニター（上下反転）／帯／下＝1Pのモニター。同じ箱を両方に描く
  const Hm = FACE_ON ? H / (2 + PIX.face) : H; // 全体＝モニター2つ＋帯（帯の高さ＝モニター×PIX.face）
  for (const fv of FACE_ON ? [0, 1] : [0]) { const y0 = FACE_ON && !fv ? H - Hm : 0;
  const v = new THREE.Vector3(), P = (x, y, z = LANE_Z) => { v.set(x, y, z).project(cam); const sy = (1 - v.y) / 2 * Hm; return [(v.x + 1) / 2 * W, fv ? Hm - sy : y0 + sy]; };
  const rect = (x0, x1, y0, y1, stroke, fill, dash, z = LANE_Z) => { const a = P(Math.min(x0, x1), Math.max(y0, y1), z), b = P(Math.max(x0, x1), Math.min(y0, y1), z); boxG.setLineDash(dash ? [5 * dpr, 4 * dpr] : []); if (fill) { boxG.fillStyle = fill; boxG.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); } boxG.strokeStyle = stroke; boxG.lineWidth = 1.5 * dpr; boxG.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); };
  const strip = (p, aim, start, end, bottom, top, halfWidth, color) => {
    const point = (f, h, lateral) => P(p.x + aim.x * f - aim.z * lateral, h, p.z + aim.z * f + aim.x * lateral);
    const face = (points, fill) => {
      boxG.beginPath(); boxG.moveTo(...points[0]);
      for (const pt of points.slice(1)) boxG.lineTo(...pt);
      boxG.closePath(); boxG.fillStyle = fill; boxG.fill(); boxG.stroke();
    };
    boxG.setLineDash([5 * dpr, 4 * dpr]); boxG.lineWidth = 1.5 * dpr; boxG.strokeStyle = color;
    face([point(start, bottom, 0), point(end, bottom, 0), point(end, top, 0), point(start, top, 0)], color + '30');
    face([point(start, bottom, -halfWidth), point(end, bottom, -halfWidth), point(end, bottom, halfWidth), point(start, bottom, halfWidth)], color + '22');
  };
  const S = MODE === 'S';
  for (const p of [P1, P2]) {
    // 押し合いの幅
    const pw = (S ? SFM.push : .42) / 2; rect(p.x - pw, p.x + pw, p.y, p.y + .08, 'rgba(200,200,200,.8)', null, false, p.z);
    // 食らい判定
    if (!['down', 'ko', 'getup'].includes(p.state)) { const hb = hurtBoxes(p); hb.forEach((q, i) => rect(q[0], q[1], q[2], q[3], i ? 'rgba(80,220,255,.95)' : 'rgba(60,140,255,.95)', i ? 'rgba(80,220,255,.15)' : 'rgba(60,140,255,.12)', !S && !GVS(), p.z)); }
    // 攻撃判定（持続中だけ）
    const a = p.atk; if (p.state === 'attack' && a) a.def.hits.forEach(h => { if (a.f < h.st || a.f >= h.st + h.act) return;
      if (h.box) { const b = h.box, base = a.def.boxAbs ? 0 : p.y; rect(p.x + p.facing * b[0] * BR, p.x + p.facing * b[1] * BR, base + b[2] * BR, base + b[3] * BR, 'rgba(255,60,60,1)', 'rgba(255,60,60,.3)'); }
      else if (p.tArena) {
        const y = BOX_Y[h.h] || BOX_Y.mid;
        strip(p, a.tAim, 0, h.reach + .18, p.y + y[0], p.y + y[1], T_STRIKE_WIDTH, a.def.tHoming ? '#f2ad46' : '#ff3c3c');
      }
      else { const y = BOX_Y[h.h] || BOX_Y.mid; rect(p.x, p.x + p.facing * (h.reach + .18), p.y + y[0], p.y + y[1], 'rgba(255,60,60,1)', 'rgba(255,60,60,.25)', true); } });
    // 投げ（判定のフレーム 5〜7）
    if (p.tArena && p.state === 'throw' && p.thr && !p.thr.tgt && p.thr.f >= TFM.throwI - 1 && p.thr.f <= TFM.throwI + (p.thr.sample ? 1 : 0)) {
      strip(p, p.thr.tAim, -.05, .78, 0, 1.4, T_THROW_WIDTH, '#dece52');
    } else if (!p.tArena && p.state === 'throw' && p.thr && !p.thr.tgt && p.thr.f >= 5 && p.thr.f <= 7) { const x0 = S ? SFM.throwX[0] - .2 : -.05, x1 = S ? SFM.throwX[1] : .78; rect(p.x + p.facing * x0, p.x + p.facing * x1, 0, 1.4, 'rgba(255,210,40,1)', 'rgba(255,210,40,.25)'); }
  }
  for (const q of PROJ) { if (q.p.box) { const b = q.p.box, hw = b.w / 2 * BR; rect(q.x - hw, q.x + hw, b.y0 * BR, b.y1 * BR, 'rgba(255,60,60,1)', 'rgba(255,60,60,.3)'); } else rect(q.x - .38 + .27, q.x + .38 - .27, q.y - .2, q.y + .2, 'rgba(255,60,60,1)', 'rgba(255,60,60,.25)', true); }
  }
}
const CHIP_R = .25; // S の削りの割合
const PUSH_K = 1 / (DT * (1 / (1 - .82))); // 食らい・ガード中は毎フレーム速さが0.82倍になる → 押し戻しの距離（m）を初速に直す係数
/* ---------- 手ごたえ：技の強さの段（0 弱・1 中・2 強・3 必殺・4 超必殺）で、止まる時間・揺れ・カメラ・火花・音・のけぞりを変える ----------
   止まる時間は両者とも止まるので、有利不利（フレーム）は変わらない */
const HIT_STOP = [7, 10, 13, 12, 20], GUARD_STOP = [5, 7, 9, 9, 12], SHAKE = [.012, .03, .065, .055, .12], SPARK_S = [.7, 1, 1.4, 1.25, 1.7];
let camKick = 0; // カメラを一瞬寄せる量（updateCamera で減っていく）
function hitTier(a, h, o) {
  if (o && o.super) return 4; const d = a.atk && a.state === 'attack' ? a.atk.def : null; if ((d && (d.sa)) ) return 4; if ((o && (o.sp || o.proj)) || (d && d.sp)) return 3;
  const th = MODE === 'T' ? [5, 8] : MODE === 'G' ? [5, 9] : [5, 8], dm = h.dmg || 0; return dm >= th[1] ? 2 : dm >= th[0] ? 1 : 0;
}
/* 当たり判定は「両者の当たりを先に調べてから、まとめて当てる」（2026-12-04）。
   以前は 1P を先に当てると 2P の技が消え、同じフレームの相打ちが起きず 1P が必ず勝っていた。元ネタどおり相打ちにする */
function pendHits(a, d) {
  const at = a.atk; if (!at || a.state !== 'attack' || !hittable(d)) return null;
  if (a.tArena && at.def.tHoming) at.tAim = tAimAt(a, d);
  const line = a.tArena ? tProject(a, d, at.tAim) : null, ks = [];
  at.def.hits.forEach((h, k) => {
    if (at.done[k] || at.f < h.st || at.f >= h.st + h.act) return;
    if (line && line.across > T_STRIKE_WIDTH) return;
    const dx = line ? line.forward : (d.x - a.x) * a.facing;
    if (h.box) { if (!boxHit(a, h, d)) return; }
    else { if (dx < -.1 || dx - .18 > h.reach) return; if (!heightOk(h.h, d, a.y)) return; }
    ks.push(k);
  });
  return ks.length ? { at, ks } : null;
}
function applyHits(a, d, P) {
  const at = P.at, def = at.def;
  for (const k of P.ks) {
    const h = def.hits[k]; if (at.done[k] || !hittable(d)) continue;
    at.done[k] = true;
    const axis = a.tArena ? at.tAim : null;
    const dx = axis ? tProject(a, d, axis).forward : (d.x - a.x) * a.facing;
    const hx = a.x + (axis?.x ?? a.facing) * Math.min(Math.max(dx, .2), h.box ? h.box[1] * BR * .9 : h.reach * .9);
    const fin = NORMALS.S && def === NORMALS.S.ca ? 'CA' : def.sa || at.super ? 'SA' : def.ex ? 'EX' : def.sp ? 'SP' : '';
    const r = landHit(a, d, h, def.name, a.facing, hx, { super: at.super, sp: !!def.sp, fin, assist: at.assist, late: at.f - h.st });
    if (r !== 'miss') at.contact = true; if (r === 'hit') at.hitConfirm = true;
  }
}
function checkHit(a, d) { const P = pendHits(a, d); if (P) applyHits(a, d, P); }
function checkHits(both) { const p1 = pendHits(P1, P2), p2 = both ? pendHits(P2, P1) : null; if (p1) applyHits(P1, P2, p1); if (p2 && (game.mode === 'fight' || game.mode === 'training')) applyHits(P2, P1, p2); }
/* 当たったときの「見た目・試合の進行」の出口。対戦はそのまま、ベルトスクロールは差し替える（CF_CORE.hitOut。状態の変更は landHit の中だけ） */
const HIT_OUT = { sfx: k => sfx(k), spark: (...a) => spark(...a), fx: (k, x, y, o) => fxv(k, x, y, o), /* 絵のエフェクト（x・y は対戦の線の上。ベルト・ダンジョンは自分の座標に直す） */ banner: (...a) => banner(...a), ko: (a, d) => endRound(a, 'ko'), score: (a, dmg) => onScore(a, dmg), read: a => readWin(a) };
const HIT_OUT0 = Object.assign({}, HIT_OUT);
/* 当たった・ガードされた（近接技と飛び道具の共通）。dir＝押す向き */
let NO_GUARD = false; // 拳（fps/）：ガードなし
function landHit(a, d, h, name, dir, hx, o) {
  const G = MODE === 'G', SF = MODE === 'S', dAir = d.y > .08, ht = h.h, proj = o && o.proj, GV = G && GVS();
  if (GV && d.state === 'shield') return ggShield(a, d, h, dir, hx, proj); // デフレクトシールド
  const hitSpark = (x, y, blocked, big, col, flip, scale) => HIT_OUT.spark(x, y, blocked, big, col, flip, scale, d.tArena ? d.z : undefined);
  const remain0 = a.atk && a.state === 'attack' ? a.atk.def.total - a.atk.f : 0;
  if (SF && d.state === 'parry') { // ドライブパリィ（押した直後2Fはパーフェクトパリィ）
    const perfect = d.sf <= 2; d.st.parry++; if (perfect) d.st.jparry++; d.drive = Math.min(SF_DRIVE, d.drive + (perfect ? .5 : .25)); d.vx = h.pushB != null ? dir * h.pushB * BR * PUSH_K : dir * .5; d.pushBy = proj ? null : a; HIT_OUT.sfx('block'); hitSpark(hx, d.y + 1, true, true, 0x40ff90);
    if (perfect) { d.ppT = 60; d.pst = 0; const r = $('flash'); r.className = ''; void r.offsetWidth; r.className = 'parry'; HIT_OUT.banner(d, 'パーフェクトパリィ', 'jg'); d.state = 'idle'; d.sf = 0;
      if (!proj) { hitstop = 16; slowMoT = 45; if (a.atk) { a.atk = null; a.state = 'block'; a.stun = 22; a.crouchBlock = false; } } else hitstop = 6; } // 飛び道具のパーフェクトパリィはスローにならない（元ネタどおり）
    else { hitstop = 4; d.pst = (h.bs || 10) + (d.burnout ? 4 : 0) + (a.atk && a.atk.dr ? a.atk.dr : 0); } // ふつうのパリィはガードと同じ硬直（パリィの構えのまま。抜けられない）
    if (DEV || game.mode === 'training') game.lastHit = { by: a, name, blocked: true, parry: perfect ? 'パーフェクトパリィ' : 'ドライブパリィ', adv: perfect ? '' : d.pst - remain0 };
    return 'block';
  }
  if (SF && dAir && d.air && d.state === 'hit' && (d.jug || 0) >= 3 && !(o && o.super)) return 'miss'; // 空中コンボは3発まで（スーパーアーツは別）
  if (SF && !proj && !h.di && d.state === 'attack' && d.atk && d.atk.def.armor && (d.atk.armorHits || 0) < d.atk.def.armor && d.atk.f < d.atk.def.hits[0].st + d.atk.def.hits[0].act) { // アーマーは出だし〜持続だけ（硬直中はない） // ドライブインパクトのアーマー
    d.atk.armorHits = (d.atk.armorHits || 0) + 1; const ab = Math.min(d.hp - 1, Math.round(h.dmg * .5)); d.hp -= ab; d.white = (d.white || 0) + ab; d.whiteT = 0; HIT_OUT.fx('armor', d.x + d.facing * .2, d.y + 1.1, { s: 1 }); /* 受けたダメージは白い回復分 */ hitstop = 6; hitSpark(hx, d.y + 1, false, false, 0x9cff6a); HIT_OUT.sfx('block'); return 'hit';
  }
  const guarding = !NO_GUARD && (d.back || (MODE === 'T' && d.ng)) && (d.free() || d.state === 'block' || (d.state === 'hit' && d.tGuardOnly) || (G && (d.state === 'jump' || d.state === 'airdash')));
  let blocked = false;
  if (guarding) { if (dAir) blocked = G; else if (ht === 'low') blocked = d.crouch; else if (ht === 'smid') blocked = true; /* T：特殊中段（しゃがみジャブ）は立ちでもしゃがみでもガードできる */ else if (ht === 'over' || (!G && !SF && (ht === 'mid' || ht === 'high'))) blocked = !d.crouch; else blocked = true; }
  const hy = ht === 'low' ? .3 + d.y : ht === 'mid' ? 1.0 + d.y : 1.35 + d.y;
  const attack = a.state === 'attack' ? a.atk : null;
  const sample = attack?.def.tSample && !proj;
  if (MODE === 'T' && !proj && (ht === 'high' || ht === 'mid')) {
    if (!o?.super && tTimedWindow(d.atk, 'tParry') && !d.atk.parried) {
      d.atk.parried = true; d.atk.end = d.atk.f + 14;
      hitstop = 4; HIT_OUT.sfx('block'); hitSpark(hx, hy, true, true);
      HIT_OUT.banner(d, '受け流し'); return 'miss';
    }
    if (tTimedWindow(d.atk, 'tArmor') && d.hp > h.dmg) {
      d.hp -= h.dmg; hitstop = 6; HIT_OUT.fx('armor', hx, hy);
      hitSpark(hx, hy, false, false); return 'hit';
    }
  }
  const contactRecovery = sample && attack.def.tRecovery[blocked ? 'block' : 'hit'];
  if (Number.isInteger(contactRecovery)) attack.end = h.st + h.act + contactRecovery - 1;
  const remain = attack ? (attack.end ?? attack.def.total) - attack.f : 0;
  if (blocked) {
    const just = !sample && d.jgT > 0; d.jgT = 0; d.tGuardOnly = false; const fd = GV && d.fd;
    const tierB = hitTier(a, h, o); d.hitTier = tierB; d.state = 'block'; d.stun = just && !GV ? Math.max(1, Math.round(h.bs * .4)) : h.bs; d.crouchBlock = d.crouch; d.vx = h.pushB != null ? dir * h.pushB * BR * PUSH_K * (just ? .5 : 1) : dir * (h.push * (just ? 1.6 : 3.2) + .6);
    if (GV) { // 対戦の G：直前ガード＝押し戻しなし・削りなし・テンション2倍（硬直はそのまま）／フォルトレスディフェンス＝押し返し大・削りなし・テンション消費・R.I.S.C. が増えない／空中ガードは着地まで
      if (just) d.vx = 0; else if (fd) { d.vx *= 1.8; d.tension = Math.max(0, d.tension - [2.5, 3, 3.5, 4, 4.5][Math.min(4, tierB)]); }
      if (!just && !fd) d.risc = Math.min(100, (d.risc || 0) + (GG.riscBlock + h.dmg * GG.riscDmg) * (dAir ? 1.5 : 1));
      if (dAir) { d.airBlk = true; d.airIB = just; }
      if (fd) HIT_OUT.banner(d, 'FD', 'jg');
    } hitstop = GUARD_STOP[tierB]; shake = Math.max(shake, SHAKE[tierB] * .35); HIT_OUT.sfx('block'); hitSpark(hx, hy, true, just, just ? 0xffffff : 0, dir > 0, SPARK_S[tierB] * .9);
    if (just) { HIT_OUT.banner(d, GV ? 'INSTANT BLOCK' : 'JUST GUARD', 'jg'); if (G) d.tension = Math.min(100, d.tension + 6); }
    else if (GV && fd) { }
    else if (SF) { // 削り（元ネタ準拠）：スーパーアーツはいつも、必殺技（飛び道具・ドライブインパクトを含む）はバーンアウト中だけ、ダメージの25%。通常技は削らない。削りで K.O. もある
      const isSA = !!(o && (o.super || o.fin === 'SA' || o.fin === 'CA')), isSp = isSA || !!(o && (o.sp || o.proj)) || !!h.di, chip = isSA || (d.burnout && isSp) ? Math.max(1, Math.round(h.dmg * CHIP_R)) : 0;
      if (chip) { d.hp = Math.max(0, d.hp - chip); if (d.hp <= 0 && game.mode === 'fight') { game.finish = 'C'; d.state = 'ko'; d.sf = 0; d.vx = dir * 2.6; d.vy = 2.4; d.y = .01; hitstop = 16; HIT_OUT.ko(a, d); return 'block'; } d.hp = Math.max(1, d.hp); } }
    else if (h.chip && d.hp > 1) d.hp = Math.max(1, d.hp - h.chip);
    if (SF) {
      if (d.burnout) d.stun += 4; // バーンアウト中はガードが苦しい
      if (o && o.late > 0) d.stun += Math.min(o.late, 6); // 重ね（攻撃判定の後半で当てる）ほど有利
      if (!just) d.hurtDrive(h.ddmg || (a.atk && a.atk.def.sp ? .15 : .08)); a.addSA(.03);
      if (a.atk && a.atk.dr) d.stun += a.atk.dr;
      if (h.di && (d.burnout || (nearWall(d.x, dir, .6)))) { d.state = 'hit'; d.crumple = true; d.stun = 50; d.vx = 0; HIT_OUT.banner(a, 'CRUSH', 'ct'); shake = .08; }
    }
    if (G) a.tension = Math.min(100, a.tension + 3);
    if (DEV || game.mode === 'training') game.lastHit = { by: a, name, blocked: true, just, adv: d.stun - remain, kaku: MODE === 'T' && d.stun - remain <= -10 }; // T：ガード時 -10 以下は確定反撃あり
    if (SF) d.pushBy = proj ? null : a; // 画面端の押し戻しは攻めた側へ（Fighter.update）
    else if (!proj && (d.x >= STAGE_R - .01 || d.x <= STAGE_L + .01)) a.vx = -dir * 1.2; return 'block';
  }
  const sup = o && o.super;
  // カウンター：S は元ネタどおり「出だし〜持続」に当てる＝COUNTER、「硬直」に当てる＝PUNISH COUNTER（飛び道具の技は弾を出す構えの区間で数える）。T・G は今までどおり出だしだけ
  const dHs = d.state === 'attack' && d.atk ? (d.atk.def.hits.length ? d.atk.def.hits : d.atk.def.anim ? [d.atk.def.anim] : []) : [], dEnd = dHs.length ? Math.max(...dHs.map(q => q.st + q.act)) : 0;
  const riscCt = GV && !proj && (d.risc || 0) >= 100; // R.I.S.C. 最大：必ずカウンター（＋20%）
  const counter = (d.state === 'attack' && d.atk && (SF || MODE === 'T' ? dHs.length && d.atk.f < dEnd : d.atk.f < (d.atk.def.hits[0] ? d.atk.def.hits[0].st : 99))) || (SF && d.state === 'throw' && d.thr && !d.thr.tgt && d.thr.f < 5)
    || (GV && (riscCt || d.state === 'shieldR' || (d.state === 'throw' && d.thr && !d.thr.tgt && d.thr.f > 4))); // 対戦の G：空振りした投げ・シールドの戻りもカウンター
  const whiffPunish = d.tArena && dEnd > 0 && d.atk.f >= dEnd && !d.atk.contact;
  const punish = SF && !counter && ((d.state === 'attack' && d.atk && dHs.length && d.atk.f >= dEnd) || (d.state === 'throw' && d.thr && !d.thr.tgt && d.thr.f > 7)); // 空振りした投げも PUNISH
  if (MODE === 'T' && counter && h.ch) h = Object.assign({}, h, h.ch); // T：カウンターヒットだけで変わる性質（上段回し蹴り・足払いはダウン など）
  const inCombo = d.state === 'hit' || d.state === 'down' || (d.air && d.state !== 'jump') || (SF && d.recF > 0);
  d.combo = inCombo ? d.combo + 1 : 1;
  let pr = G ? Math.max(.3, 1 - .09 * (d.combo - 1)) : SF ? (d.combo <= 2 ? 1 : Math.max(.1, 1 - .1 * (d.combo - 1))) : Math.max(.5, 1 - .12 * (d.combo - 1));
  if (SF && sup) pr = Math.max(pr, .5);
  if (SF && !inCombo) { d.comboMul = (a.ppT > 0 ? .5 : 1) * (a.atk && a.atk.def.startPr && !proj ? a.atk.def.startPr : 1); a.ppT = 0; } // 2中などの始動補正 // パーフェクトパリィからの反撃は半分
  if (SF && inCombo && a.atk && a.atk.dr && !a.atk.drScaled) { a.atk.drScaled = true; d.comboMul = (d.comboMul || 1) * .85; } // コンボの途中でドライブラッシュを使うと、そのあとずっと85%（ラッシュから始めたコンボは下がらない）
  if (GV && !inCombo) { d.comboMul = a.rcMul || 1; a.rcMul = 1; } // 紫・黄 RC のあとに始めたコンボの補正
  if (SF || GV) pr *= d.comboMul || 1;
  d.lastPr = pr;
  const rage = !G && a.rage ? 1.15 : 1;
  const ggMul = GV ? (1 + Math.min(100, d.risc || 0) * .002) * (a.pbT > 0 ? GG.pbAtk : 1) : 1; // 対戦の G：R.I.S.C. が高いほど痛い（仮・最大+20%）、ポジティブボーナス中は攻撃力アップ（仮 1.1倍）
  const dmg = Math.max(1, Math.round(h.dmg * pr * ggMul * (counter ? (SF || MODE === 'T' ? 1.2 : GV ? (riscCt ? 1.2 : 1.1) : 1.3) : punish ? 1.2 : 1) * rage * (o && o.assist ? .8 : 1) * a.ST.atk * d.ST.def)); // 系統（赤青緑）の攻撃力・受けるダメージ。ボタン1つで出した必殺技は8割（S の SP・T と G の「必殺」ボタン。コマンドなら等倍）
  d.hp = Math.max(0, d.hp - dmg); d.comboDmg = (inCombo ? d.comboDmg : 0) + dmg; d.crouchBlock = h.forceCrouch || d.crouch; d.tGuardOnly = false; d.atk = null;
  if (GV) d.risc = Math.max(0, (d.risc || 0) - GG.riscHit);
  if (G) { a.tension = Math.min(100, a.tension + (sup ? 0 : 5)); d.tension = Math.min(100, d.tension + 2); d.burst = Math.min(100, d.burst + dmg * .6); }
  game.lastHit = { by: a, name, dmg, combo: d.combo, total: d.comboDmg, whiffPunish }; HIT_OUT.score(a, dmg);
  a.st.dmg += dmg; a.st.hits++; if (d.combo > a.st.maxCombo) a.st.maxCombo = d.combo; if (counter) a.st.ct++; if (punish) a.st.pc++; if (h.di) a.st.diHit++; if (counter || punish || dAir) HIT_OUT.read(a);
  if (SF) { d.white = h.white ? (d.white || 0) + dmg : 0; d.whiteT = 0; a.addSA(dmg * .02); d.addSA(dmg * .008); if (!a.burnout) a.drive = Math.min(SF_DRIVE, a.drive + .1); if (punish) d.hurtDrive(.5); }
  if (h.nokill && d.hp <= 0) d.hp = 1;
  if (d.hp <= 0 && game.mode !== 'training') {
    game.finish = h.di ? 'D' : (o && o.fin) || 'V';
    d.state = 'ko'; d.sf = 0; d.vx = dir * 2.6; d.vy = dAir ? 1.2 : 2.4; d.y = Math.max(d.y, .01); hitstop = 16; shake = .12; hitSpark(hx, hy, false, true); HIT_OUT.fx('ko_star', hx, hy, { s: 2.6 }); HIT_OUT.fx('shock_ring', d.x, .02, { floor: 1, s: 1.8 }); HIT_OUT.ko(a, d); return 'hit';
  }
  if (d.hp <= 0) d.hp = 1;
  d.sf = 0;
  const atWall = nearWall(d.x, dir, .6);
  if (sample && atWall && h.wallGuardAdv != null) h = { ...h, hs: remain + h.wallGuardAdv, guardOnly: true };
  if (SF && h.di && !dAir && (atWall || counter || punish || d.burnout)) { // バーンアウトの相手に当てても // ドライブインパクトのクラッシュ
    d.state = 'hit'; d.air = false; d.crumple = true; d.stun = 56; d.vx = atWall ? 0 : dir * .6; hitstop = 12; shake = .1; HIT_OUT.sfx('heavy'); if (atWall) HIT_OUT.fx('wall_crack', d.x + dir * .35, d.y + 1.1, { s: 1.6 }); HIT_OUT.fx('ink_green', hx, hy, { s: 1.6 }); HIT_OUT.banner(a, punish || counter ? 'PUNISH COUNTER' : 'CRUSH', 'ct');
  } else if (MODE === 'T' && atWall && !d.wallSplat && !dAir && (sample ? h.wallSplat : (h.down || dmg >= 8))) { // 壁やられ（T）
    d.wallSplat = true; d.state = 'hit'; d.air = false; d.stun = 40; d.vx = 0; hitstop = 10; shake = .08; HIT_OUT.sfx('heavy'); HIT_OUT.fx('wall_crack', d.x + dir * .35, d.y + 1.1, { s: 1.7 }); HIT_OUT.banner(a, 'WALL SPLAT', 'ct');
  } else if (h.down && !dAir) { d.state = 'down'; d.stun = sample ? Math.max(8, h.hs - 20) : G ? 34 : 50; d.air = true; d.vx = dir * (h.push * 4 + 1); d.vy = 2.0; d.y = .01; hitstop = 8; shake = .07; }
  else if (SF && dAir && !h.launch && !(o && (o.sp || o.super || proj))) { // 通常技で空中の相手を叩くと空中で立て直す
    d.jug = (d.jug || 0) + 1; d.state = 'hit'; d.air = true; d.airReset = true; d.vy = 2.6; d.vx = dir * 1.2; d.stun = 12; hitstop = 5;
  }
  else if (h.launch || dAir) {
    if (SF && dAir) d.jug = (d.jug || 0) + 1;
    d.state = 'hit'; d.air = true; d.vy = h.launch ? (G ? 6.6 : 5.4) : Math.max(d.vy, (G ? 3.4 : 2.4) - d.combo * .05); d.y = Math.max(d.y, .02);
    d.vx = dir * (h.launch ? .3 : h.push * 1.5 + .3); d.stun = h.launch ? (h.airStun ?? Math.max(20, 40 - d.combo * 2)) : Math.max(12, (h.hs || 18) + 4 - d.combo * 1.5);
    if (G && !GV && (dmg >= 9 || sup) && nearWall(d.x, 0, .6) && !d.wallBounced) { d.wallBounced = true; d.vx = -dir * 2.2; d.vy = 4.6; HIT_OUT.banner(a, 'WALL BOUNCE'); HIT_OUT.fx('wall_crack', d.x + dir * .35, d.y + 1, { s: 1.5 }); }
    hitstop = h.launch ? 9 : 6; shake = .04;
  } else {
    d.state = 'hit'; d.air = false; d.tGuardOnly = !!h.guardOnly; d.stun = Math.max(8, (h.hs || 16) + (counter ? (SF ? 2 : GV ? [2, 6, 12, 12, 12][hitTier(a, h, o)] : MODE === 'T' ? 0 : 6) : 0) + (punish ? 4 : 0) + (a.atk && a.atk.dr ? a.atk.dr : 0) + (SF && o && o.late > 0 ? Math.min(o.late, 6) : 0) - (G ? d.combo : 0)); d.vx = h.pushH != null ? dir * h.pushH * BR * PUSH_K : dir * (h.push * 3.2 + .5); hitstop = counter ? 8 : 5; shake = .03;
  }
  if (GV && ggWall(a, d, dmg, dir, atWall && !proj)) { } // 壁貼りつき・壁割り
  if (GV && counter && hitTier(a, h, o) >= 2 && !slowMoT) slowMoT = 20; // 重い技のカウンターはスロー
  if (DEV || game.mode === 'training') game.lastHit.adv = d.state === 'down' ? 'ダウン（起き上がりまで ' + (d.stun + 20 - remain >= 0 ? '+' : '') + (d.stun + 20 - remain) + 'F）' : d.air ? '浮き' : d.tGuardOnly ? '+' + (d.stun - remain) + 'F（ガード可）' : d.stun - remain;
  { // 手ごたえ（強さの段）。ドライブインパクトのクラッシュなど、もっと長い値が入っていればそちらを使う
    const tier = hitTier(a, h, o); d.hitTier = tier;
    hitstop = Math.max(hitstop, HIT_STOP[tier] + (counter ? 3 : 0) + (punish ? 6 : 0));
    shake = Math.max(shake, SHAKE[tier] * (counter || punish ? 1.6 : 1));
    if (tier >= 2 || counter || punish) camKick = Math.max(camKick, punish && tier >= 2 ? .16 : counter || punish ? .09 : tier >= 4 ? .14 : .06);
    if (punish && tier >= 2 && !slowMoT) slowMoT = 16; // 強攻撃のパニッシュカウンターは短いスロー
    HIT_OUT.sfx(counter || punish ? 'hitC' : 'hit' + tier);
    hitSpark(hx, hy, false, counter || tier >= 2, 0, dir < 0, SPARK_S[tier] * (counter || punish ? 1.2 : 1));
    if (tier >= 2) hitSpark(hx, hy, false, true, 0xfff2c0, dir > 0, SPARK_S[tier] * 1.6); // 強い技は衝撃の輪を重ねる
    { // 絵のエフェクト：振りの軌跡（中以上）・カウンター・雷神拳
      const pose = a.atk && a.atk.def.pose || '', kick = /kick|sweep/.test(pose);
      if (tier >= 1 && !proj && pose) HIT_OUT.fx(kick ? 'swing_kick' : 'swing_punch', hx - dir * .25, hy, { flip: dir < 0, s: kick ? 1 + tier * .12 : .8 + tier * .1 });
      if (counter || punish) HIT_OUT.fx('counter', hx, hy, { s: 1.1 + tier * .15 });
      if (attack?.def.key === 'ewgf') HIT_OUT.fx(fxPick('elec_1', 'elec_2', 'elec_3'), hx, hy, { s: 1.6 });
      if (tier >= 3 && !dAir) HIT_OUT.fx('shock_ring', d.x, .02, { floor: 1, s: 1.2 + tier * .2 });
    }
  }
  if (whiffPunish) HIT_OUT.banner(a, '差し返し', 'ct');
  if (counter) HIT_OUT.banner(a, riscCt ? 'R.I.S.C. COUNTER' : MODE === 'T' ? 'COUNTER HIT' : 'COUNTER', 'ct'); else if (punish && !d.crumple) HIT_OUT.banner(a, 'PUNISH COUNTER', 'ct');
  if (SF) d.pushBy = proj || dAir ? null : a;
  else if (!proj && (d.x >= STAGE_R - .01 || d.x <= STAGE_L + .01) && !dAir) a.vx = -dir * 1.4;
  return 'hit';
}

/* ---------- 飛び道具 ---------- */
const PROJ = [];
function fireProj(f, p) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: FXT.hit || sparkTex, color: p.ground ? 0xff5a1e : f === P1 ? 0x6ac8ff : 0xff8a3c, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
  m.scale.setScalar(.55); m.renderOrder = 19; S.add(m);
  PROJ.push({ assist: !!(f.atk && f.atk.assist), fin: f.atk && f.atk.def.sa ? 'SA' : f.atk && f.atk.def.ex ? 'EX' : 'SP', big: !!p.big, owner: f, x: f.x + f.facing * (p.box ? p.box.spawn * BR : .55), y: p.box ? (p.box.y0 + p.box.y1) / 2 * BR : p.ground ? .3 : f.y + 1.05, dir: f.facing, life: p.life || 100, p, m }); sfx('swing');
}
function projBoxHit(q, d) { const b = q.p.box, hw = b.w / 2 * BR, y0 = b.y0 * BR, y1 = b.y1 * BR; return hurtBoxes(d).some(h => q.x - hw <= h[1] && q.x + hw >= h[0] && y0 <= h[3] && y1 >= h[2]); }
function clearProj() { while (PROJ.length) { const q = PROJ.pop(); S.remove(q.m); q.m.material.dispose(); } }
function stepProj() {
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const q = PROJ[i]; q.x += q.dir * q.p.speed * DT; q.life--;
    const d = q.owner === P1 ? P2 : P1; let gone = q.life <= 0 || q.x < STAGE_L - .3 || q.x > STAGE_R + .3;
    const other = PROJ.find(r => r !== q && r.owner !== q.owner && Math.abs(r.x - q.x) < .35);
    if (other) { spark((q.x + other.x) / 2, q.y, true, true); other.life = 0; gone = true; }
    else if (!gone && d && hittable(d) && (q.p.box ? projBoxHit(q, d) : Math.abs(d.x - q.x) < .38 && d.y < .75 && q.p.h !== 'low' && heightOk(q.p.h, d, d.y))) { if (landHit(q.owner, d, q.p, q.p.name, q.dir, q.x, { proj: true, fin: q.fin, assist: q.assist }) !== 'miss') gone = true; }
    if (gone) { S.remove(q.m); q.m.material.dispose(); PROJ.splice(i, 1); }
  }
}
function renderProj(t) { for (const q of PROJ) { q.m.position.set(q.x, q.y, LANE_Z + .1); q.m.material.rotation = q.p.ground ? 0 : t * 8; if (q.p.ground) q.m.scale.set(.55 + .1 * Math.sin(t * 40 + q.x * 9), .75 + .25 * Math.abs(Math.sin(t * 23 + q.x * 7)), 1); else q.m.scale.setScalar((q.big ? 1.1 : .5) + .08 * Math.sin(t * 30)); } } // 地走り炎は地面で揺れる炎

/* ---------- CPU ---------- */
const DIFF = [{ react: .15, think: [24, 40] }, { react: .4, think: [12, 26] }, { react: .7, think: [6, 14] }];
// G・S は技が速く CPU の反応が強く出すぎるので、反応を下げ、考える間を長くする（T はそのまま）
const DIFF_GS = [{ react: .08, think: [32, 52] }, { react: .22, think: [18, 34] }, { react: .42, think: [10, 20] }];
let diff = 1; try { const v = localStorage.getItem('crimeFight.diff'); if (v != null && +v >= 0 && +v <= 2) diff = +v; } catch (e) { }
// CPU：基本攻撃だけのとき（BASIC_ONLY）は、必殺技・技・スーパーアーツの代わりに通常技を出し、P／K を強弱に振り分ける
function cpuInput(me, op, ai) {
  const inp = cpuInputRaw(me, op, ai);
  if (inp.tPlanned) return inp;
  if (MODE === 'S') { const rnd = Math.random; if (inp.P) { if (rnd() < .45) { inp.P = 0; inp.HP = 1; } } if (inp.K) { inp.K = 0; inp.LK = 1; } return inp; } // P→弱／中、K→強
  if (MODE === 'G') { const rnd = Math.random; if (inp.K) { const r = rnd(); inp.K = 0; if (r < .3) inp.HP = 1; else if (r < .65) inp.LK = 1; else if (r < .9) inp.K = 1; else inp.D = 1; } }
  if (!basicOnly()) return inp;
  const rnd = Math.random;
  if (inp.SP) inp.SP = SP_SAMPLE[MODE][0]; // 必殺技はサンプルの1つだけ（コマンド扱い＝等倍）
  if (inp.S) { inp.HP = 1; inp.S = 0; } inp.X = 0;
  if (inp.P && !inp.HP && rnd() < .35) { inp.P = 0; inp.HP = 1; }
  if (inp.K && !inp.LK && rnd() < .4) { inp.K = 0; inp.LK = 1; }
  return inp;
}
function cpuInputRaw(me, op, ai) {
  const dv = typeof ARCADE !== 'undefined' && ARCADE && !ARCADE.challenge ? ARCADE.diff : game.demo ? 1 : diff;
  const a = ai || game.ai, inp = { l: 0, r: 0, u: 0, d: 0, P: 0, K: 0, S: 0, RC: 0, T: 0, SP: 0, X: 0, PR: 0, PRe: 0, uE: 0, dashF: 0, dashB: 0 }, D = (MODE === 'T' ? DIFF : DIFF_GS)[dv], G = MODE === 'G';
  const dist = Math.hypot(op.x - me.x, me.tArena ? op.z - me.z : 0), f = me.facing, FW = f > 0 ? 'r' : 'l', BK = f > 0 ? 'l' : 'r', rnd = Math.random;
  // 投げ抜け・バースト
  if (me.state === 'thrown') { if (me.sf === (dv === 2 ? 6 : 9) && rnd() < [.12, .3, .55][dv] * (MODE === 'S' ? .3 : 1)) inp.T = 1; return inp; }
  if (MODE === 'S' && me.state === 'down') { if (me.sf <= 1) me._brPick = rnd() < [.2, .35, .5][dv]; if (me._brPick) inp[BK] = 1; return inp; } // S：ダウンのたびに、その場か後ろ起き上がりかを決める
  if (!G && me.state === 'down' && me.grounded && me.stun > 8 && rnd() < [.01, .03, .07][dv]) { inp.P = 1; return inp; } // 受け身
  if (me.free() && me.grounded && op.y > .3 && op.vy < 0 && dist < 1.4 && dist > .3 && rnd() < D.react * .35) { inp.SP = 'dp'; a.t = 0; a.q = []; return inp; } // 対空
  if (!G && me.free() && me.rage && !me.rageUsed && dist < 1 && rnd() < .02) { inp.RC = 1; return inp; }
  if (MODE === 'S') { // S：ドライブパリィ・ドライブインパクト・ドライブリバーサル・スーパーアーツ・起き攻め・投げ抜け・投げ抜け狩り
    if (a.shimmy > 0) { a.shimmy--; if (op.state === 'throw' && op.thr && !op.thr.tgt && op.thr.f > 7) { a.shimmy = 0; a.t = 0; a.hold = {}; inp.K = 1; return inp; } }
    if (op.state === 'down' && dist > .85 && me.free()) { inp[FW] = 1; a.okiPlan = null; return inp; }
    if (a.antiT > 0) { a.antiT--; if (op.y > .3 && op.vy < 0 && dist < 1.4 && me.free()) { inp.SP = 'dp'; a.antiT = 0; me.readT = 40; return inp; } }
    if (op.state === 'getup' && me.free()) { // 起き攻め：相手のくせを読んで、重ね／投げ／投げ抜け狩り／対空待ち／ダッシュ
      if (a.okiPlan == null) a.okiPlan = readPlan(op, 'wake', dv);
      const PL = a.okiPlan;
      if (dist > 1 && op.stun > 10) { inp[FW] = 1; return inp; }
      if (PL === 'meaty' && op.stun === 9) { inp.K = 1; me.readT = 40; }
      else if (PL === 'throw' && op.stun === 4) { inp.T = 1; me.readT = 40; }
      else if (PL === 'shimmy' && op.stun === 2) { a.hold = { [BK]: 1 }; a.t = 10; a.shimmy = 26; me.readT = 50; }
      else if (PL === 'anti' && op.stun === 2) { a.antiT = 30; a.t = 0; }
      else if (PL === 'dash' && op.stun === 1) { inp.dashF = 1; a.hold = { [FW]: 1 }; a.t = 10; a.q = [{ t: 8, b: 'K' }]; me.readT = 50; }
      return inp;
    } else if (op.state !== 'down') a.okiPlan = null;
    if (((me.state === 'block' && me.stun === 1) || (me.state === 'getup' && me.stun === 1)) && dist < .8 && rnd() < [.05, .12, .25][dv]) { inp.T = 1; return inp; } // 投げ抜けを先に入れる（外れると空振り）
    if (op.state === 'block' && op.stun === 2 && dist < .9 && me.free() && rnd() < .12 + dv * .12) { // ガードさせたあと：相手のくせを読む
      const PL = readPlan(op, 'block', dv); me.readT = 50;
      if (PL === 'throw') { a.q = [{ t: 2, b: 'T' }]; a.t = 6; }
      else if (PL === 'shimmy') { a.hold = { [BK]: 1 }; a.t = 10; a.shimmy = 24; }
      else if (PL === 'meaty') { a.q = [{ t: 2, b: 'P' }]; a.t = 8; }
      else if (PL === 'anti') { a.antiT = 30; a.hold = {}; a.t = 12; }
      else { a.q = [{ t: 3, b: 'K' }]; a.hold = { [FW]: 1 }; a.t = 8; }
      return inp;
    }
    if (me.state === 'parry') { if (dist > 1.1 && me.drive >= 2 && rnd() < .08) { inp.PR = 1; inp.dashF = 1; a.pt = 0; a.q = [{ t: 8, b: 'P' }, { t: 14, b: 'P' }]; return inp; } if (a.pt-- > 0) { inp.PR = 1; return inp; } }
    if (me.state === 'attack' && me.atk && me.atk.hitConfirm && !me.atk.def.sp && me.drive >= 4 && rnd() < .03 * dv) { inp.PR = inp.PRe = 1; a.q = [{ t: 12, b: 'K' }]; return inp; } // ドライブラッシュキャンセル

    if (me.free() && op.state === 'attack' && op.atk && op.atk.f === 2 && dist < 1.4 && !me.burnout && rnd() < D.react * .3) { inp.PR = inp.PRe = 1; a.pt = 14; a.t = 0; a.q = []; return inp; }
    if (me.state === 'block' && me.drive >= 4 && rnd() < .01 * (dv + 1)) { inp.RC = 1; return inp; }
    if (me.free() && me.drive >= 3 && dist > .9 && dist < 1.8 && rnd() < .006 * (dv + 1)) { inp.RC = 1; return inp; }
    if (me.state === 'attack' && me.atk && me.atk.hitConfirm && me.sa >= 1 && rnd() < .03 + dv * .025) { inp.X = 1; if (me.sa >= 3 && rnd() < .5) inp.d = 1; return inp; }
  }
  if (G && me.state === 'hit' && me.burst >= 100 && me.combo >= 3 && rnd() < [.005, .015, .04][dv]) { inp.RC = 1; return inp; }
  if (me.tArena && me.free()) {
    const attack = op.atk, current = attack?.def.hits[0];
    if (current && attack.f === 1 && !attack.def.tHoming && dist < 1.35 && rnd() < D.react * .35) {
      inp[me.z > LANE_Z ? 'ZAway' : 'ZNear'] = 1;
      a.q = []; a.t = 0;
      return inp;
    }
    if (op.state === 'sidestep' && !me.wsT && dist < 1 && rnd() < D.react * .08) {
      inp.K = 1; inp.tPlanned = true; return inp;
    }
    if (current && !attack.contact && dist < .7 && attack.f >= current.st + current.act &&
        (attack.end ?? attack.def.total) - attack.f > 10 && rnd() < D.react * .14) {
      inp.P = 1; a.q = []; a.t = 0; return inp;
    }
  }
  // 相手の出だしに反応
  if (op.state === 'attack' && op.atk && op.atk.f === 1 && op.atk.def.hits[0] && dist < op.atk.def.hits[0].reach + .6 && rnd() < D.react) {
    const h = op.atk.def.hits[0].h; a.hold = h === 'low' ? { d: 1, [BK]: 1 } : (!G && h === 'high' && rnd() < .5) ? { d: 1 } : { [BK]: 1 }; a.t = op.atk.def.hits[0].st + op.atk.def.hits[0].act + 3; a.q = [];
  }
  // コンボの続き（当たったら押し続ける）
  if (me.state === 'attack' && me.atk && me.atk.hitConfirm && rnd() < .5 + D.react * .5) {
    const d = me.atk.def;
    if (MODE === 'T' && me.tSample && d.tString && !me.atk.branch) {
      const choices = Object.keys(d.tString);
      inp[choices[Math.floor(rnd() * choices.length)]] = 1;
      inp.tPlanned = true;
      return inp;
    }
    if (G) { if ((d.lvl || 0) < 2) inp.K = 1; else if ((d.lvl || 0) < 3 && me.moves.some(Boolean) && rnd() < .5) inp.S = 1; else if (d.jc && op.air) { inp.u = 1; inp.uE = 1; a.q = [{ t: 8, b: 'P' }, { t: 16, b: 'K' }]; } }
    else if (!d.sp && rnd() < .25) inp.SP = rnd() < .5 ? 'hadou' : 'tatsu';
    else if (d.chain) inp[d.chain.P && rnd() < .6 ? 'P' : 'K'] = 1;
    if (G && me.tension >= 50 && d.lvl >= 2 && rnd() < .05) inp.RC = 1;
  }
  if (a.q.length) { const q = a.q[0]; if (--q.t <= 0) { inp[q.b] = q.v || 1; if (q.b2) inp[q.b2] = 1; if (q.d) inp.d = 1; if (q.fw) inp[FW] = 1; a.q.shift(); } }
  if (a.t > 0) { a.t--; Object.assign(inp, a.hold); return inp; }
  const r = rnd(), T = () => D.think[0] + rnd() * (D.think[1] - D.think[0]) | 0; a.hold = {};
  if (G && !GVS() && me.tension >= 100 && dist < 1 && rnd() < .3) { inp.RC = 1; a.t = 30; return inp; } // 対戦の G では RC が青になるので使わない
  if (dist > 1.3) {
    if (r < (G ? .35 : .15)) { inp.dashF = 1; a.hold = { [FW]: 1 }; a.t = 12 + rnd() * 12 | 0; if (rnd() < .45) a.q = [{ t: 8 + rnd() * 6 | 0, b: rnd() < .5 ? 'P' : 'K' }]; }
    else if (r < .75) { a.hold = { [FW]: 1 }; a.t = 10 + rnd() * 14 | 0; }
    else if (r < .82) { a.hold = { u: 1, [FW]: 1 }; inp.uE = 1; a.t = 4; if (G) a.q = [{ t: 14, b: 'K' }]; }
    else if (r < .94) { a.q = [{ t: 1, b: 'SP', v: 'hadou' }]; a.t = T() + 20; }
    else a.t = T();
  } else if (dist > .95) {
    if (r < .35) { a.hold = { [FW]: 1 }; a.t = 6 + rnd() * 6 | 0; }
    else if (r < .55) {
      if (MODE === 'T' && me.tSample) { inp[FW] = inp.K = 1; inp.tPlanned = true; }
      else a.q = [{ t: 1, b: 'K' }];
      a.t = T();
    }
    else if (r < .67 && me.moves.some(Boolean)) { a.q = [{ t: 1, b: 'S' }]; a.t = T(); }
    else if (r < .78) { a.hold = { d: 1 }; a.q = [{ t: 2, b: 'K', d: 1 }]; a.t = 8; }
    else if (r < .86) { a.hold = { [BK]: 1 }; a.t = T(); }
    else if (r < .93) { a.q = [{ t: 1, b: 'SP', v: 'tatsu' }]; a.t = T() + 10; }
    else { a.hold = { u: 1, [FW]: 1 }; inp.uE = 1; a.t = 4; a.q = [{ t: 12, b: 'K' }]; }
  } else {
    if (r < .3) { a.q = [{ t: 1, b: 'P' }]; if (rnd() < .6) a.q.push({ t: 8, b: rnd() < .5 ? 'P' : 'K' }); a.t = T(); }
    else if (r < .45) { a.q = [{ t: 1, b: 'K' }]; a.t = T(); }
    else if (r < .55 && me.moves.some(Boolean)) { a.q = [{ t: 1, b: 'S' }]; a.t = T(); }
    else if (r < .63) { a.hold = { d: 1 }; a.q = [{ t: 2, b: 'P', d: 1 }]; a.t = 10; }
    else if (r < .7) { a.hold = { d: 1 }; a.q = [{ t: 2, b: 'K', d: 1 }]; a.t = 12; }
    else if (r < .78 && op.grounded && op.state !== 'block') { a.q = [{ t: 1, b: 'T' }]; a.t = T(); }
    else if (r < .9) { a.hold = rnd() < .6 ? { [BK]: 1 } : { d: 1, [BK]: 1 }; a.t = T(); }
    else if (G && r < .94) { inp.dashB = 1; a.t = 20; }
    else { a.hold = { [BK]: 1 }; a.t = 8; }
  }
  Object.assign(inp, a.hold); return inp;
}
/* トレーニングの相手 */
const DUMMY = { stand: '立つ', guard: 'ガード', cguard: 'しゃがみガード', rguard: 'ランダムガード', jump: 'ジャンプ', parry: 'パリィ（S）／FD（G）', stepAway: '横移動・奥', stepNear: '横移動・手前', replay: '録画を再生', cpu: 'CPU' };
let dummyMode = 'stand';
function dummyInput(me, op) {
  if (dummyMode === 'cpu') return cpuInput(me, op);
  if (dummyMode === 'replay') return revInput(me, replayInput(me));
  const inp = { l: 0, r: 0, u: 0, d: 0 }, BK = me.facing > 0 ? 'l' : 'r';
  if (MODE === 'T' && (dummyMode === 'stand' || dummyMode === 'jump')) inp.noNG = 1; // T：トレーニングの「立ち」の相手はガードしない（立っているだけでガードになるため）
  if (dummyMode === 'guard') inp[BK] = 1; else if (dummyMode === 'cguard') { inp[BK] = 1; inp.d = 1; } else if (dummyMode === 'jump') inp.u = 1;
  else if (dummyMode === 'rguard') { if (game.t % 40 === 0) game.rg = Math.random() < .5; inp[BK] = 1; inp.d = game.rg ? 1 : 0; }
  else if (dummyMode === 'parry' && MODE === 'S') { inp.PR = 1; inp.PRe = me.state !== 'parry' ? 1 : 0; me.drive = SF_DRIVE; }
  else if (dummyMode === 'parry' && MODE === 'G') { inp[BK] = 1; inp.PR = 1; } // G：フォルトレスディフェンスで守る
  else if (me.tArena && (dummyMode === 'stepAway' || dummyMode === 'stepNear')) {
    inp.noNG = 1;
    if (op.atk?.f === 1 && op.atk.def.hits.length && me.free()) {
      if (dummyMode === 'stepAway') inp.ZAway = 1;
      else inp.ZNear = 1;
    }
  }
  return revInput(me, inp);
}

/* ---------- 試合 ---------- */
let P1 = null, P2 = null, game = { mode: 'title' };
function show(text, sub, cls) { $('msg').textContent = text; $('msg').className = 'on ' + (cls || ''); $('sub').textContent = sub || ''; }
function hideMsg() { $('msg').className = ''; $('sub').textContent = ''; }
function setFighters(e1, e2) {
  clearProj();
  if (P1) P1.dispose(); if (P2) P2.dispose();
  P1 = new Fighter(e1, -1, true); P2 = new Fighter(e2, 1, true);
  $('n1').textContent = e1.name; $('n2').textContent = e2.name;
}
function startMatch(e1, e2) {
  setFighters(e1, e2); setModeClass(); document.body.classList.remove('training');
  game = { mode: 'intro', round: 1, wins: [0, 0], winTypes: [[], []], t: 0, time: 60, ai: { t: 0, hold: {}, q: [] } }; startRound();
}
const BTN_LABELS = { S: ['弱', '中', '強', 'SP'], T: ['左P', '右P', '左K', '右K'], G: ['P', 'K', 'S', 'HS'] };
function setModeClass() { document.body.classList.toggle('basic', basicOnly()); ['bP', 'bHP', 'bLK', 'bK'].forEach((id, i) => $(id).textContent = BTN_LABELS[MODE][i]); document.body.classList.toggle('modeG', MODE === 'G'); document.body.classList.toggle('modeT', MODE === 'T'); document.body.classList.toggle('modeS', MODE === 'S'); $('bRC').textContent = MODE === 'S' ? 'インパクト' : 'RC'; $('bPR').textContent = MODE === 'G' ? 'FD' : 'パリィ'; }
function startRound() { clearProj(); fxClear(); P1.reset(); P2.reset(); game.mode = 'intro'; game.t = 0; game.time = MODE === 'T' ? 60 : 99; game.ai = { t: 20, hold: {}, q: [] }; drawWins(); game.firstBy = null; game.finish = ''; const fin = game.wins[0] === 1 && game.wins[1] === 1; show(fin ? 'FINAL ROUND' : 'ROUND ' + game.round, fin ? '最終ラウンド' : '第' + game.round + 'ラウンド'); }
function drawWins() { [$('w1'), $('w2')].forEach((w, i) => w.innerHTML = [0, 1].map(k => '<i class="' + (game.wins[i] > k ? 'on' : '') + '">' + ((game.winTypes && game.winTypes[i][k]) || '') + '</i>').join('')); }
function endRound(winner, why) {
  game.mode = 'ko'; game.t = 0; game.winner = winner; if (winner) { const k = winner === P1 ? 0 : 1; game.wins[k]++; if (game.winTypes) game.winTypes[k].push(why === 'time' ? 'T' : winner.hp >= 100 ? 'P' : game.finish || 'V'); drawWins(); }
  if (why !== 'time') { const r = $('flash'); r.className = ''; void r.offsetWidth; r.className = 'koflash'; }
  show(why === 'time' ? 'TIME UP' : 'K.O.', winner ? winner.name + ' の勝ち' : '引き分け', why === 'time' ? '' : 'ko');
  voice(why === 'time' ? 'time_up' : !winner ? 'double_ko' : winner.hp >= 100 ? ['ko', 'perfect'] : 'ko');
  if (why !== 'time') { slowT = 50; sfx('ko'); }
  if (typeof ARC !== 'undefined') ARC.roundEnd(winner, why);
}
function afterRound() {
  if (game.wins[0] >= 2 || game.wins[1] >= 2 || game.round >= 5) { game.mode = 'result'; hideMsg(); const w = game.wins[0] > game.wins[1] ? P1 : game.wins[1] > game.wins[0] ? P2 : null; if (typeof ARC !== 'undefined' && ARC.matchEnd(w)) return; SCREENS.result(game.wins[0] > game.wins[1] ? P1 : game.wins[1] > game.wins[0] ? P2 : null); return; }
  game.round++; startRound();
}
function startTraining(e1, e2) {
  setFighters(e1, e2); setModeClass(); document.body.classList.add('training');
  game = { mode: 'training', t: 0, time: 0, wins: [0, 0], ai: { t: 0, hold: {}, q: [] } }; hideMsg(); P1.tension = P2.tension = MODE === 'G' ? 100 : 0;
}
function step() {
  if (!P1 || !P2 || !P1.update || !P2.update) return; // 画面の切り替えで外れた直後
  const H = game.demo ? cpuInput(P1, P2, game.ai1) : readHuman(P1.facing, 0), inpH = Object.assign({}, H);
  const tr = game.mode === 'training', canAct = game.mode === 'fight' || tr, human2 = VS2 && !tr && !game.demo;
  const inpC = tr ? dummyInput(P2, P1) : human2 ? Object.assign({}, readHuman(P2.facing, 1)) : cpuInput(P2, P1);
  if (superT > 0) { superT--; afterHuman(inpH, 0); if (human2) afterHuman(inpC, 1); return; }
  const half = rcT > 0 && (game.t & 1); if (rcT > 0) rcT--; // ロマンキャンセルの間は相手だけ半分の速さ
  // 両者が動く前の位置を使い、1P と 2P で向きの更新順に差が出ないようにする。
  if (P1.tArena) {
    for (const [p, op] of [[P1, P2], [P2, P1]]) {
      if (p.free() || p.state === 'sidestep') p.tAim = tAimAt(p, op);
    }
  }
  if (!(half && rcWho === P1)) P1.update(inpH, P2, canAct); afterHuman(inpH, 0);
  if (!(half && rcWho === P2)) P2.update(inpC, P1, canAct); if (human2) afterHuman(inpC, 1);
  if (canAct) checkHits(game.mode === 'fight' || tr);
  stepProj();
  if (canAct) { watchHabit(P1, P2); watchHabit(P2, P1); } P1.cpu = !!game.demo; P2.cpu = !human2; for (const p of [P1, P2]) if (p.readT > 0) p.readT--;
  // 2人の離れは画面に収まる幅まで（元ネタどおり、画面の端より先へは下がれない）
  { const MAXSEP = 5.0, sep = P2.x - P1.x; if (Math.abs(sep) > MAXSEP) { const over = (Math.abs(sep) - MAXSEP) / 2 * Math.sign(sep); P1.x += over; P2.x -= over; } }
  // 押し合い
  const dx = P2.x - P1.x, pushWidth = MODE === 'S' ? SFM.push : .42;
  const dz = P1.tArena ? P2.z - P1.z : 0;
  const minD = Math.sqrt(Math.max(0, pushWidth * pushWidth - dz * dz));
  if (Math.abs(dx) < minD && Math.abs(P1.y - P2.y) < .9 && P1.state !== 'ko' && P2.state !== 'ko' && P1.state !== 'thrown' && P2.state !== 'thrown') {
    const o = (minD - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1); P1.x -= o; P2.x += o;
    [P1, P2].forEach(p => p.x = Math.max(STAGE_L, Math.min(STAGE_R, p.x)));
    if (Math.abs(P2.x - P1.x) < minD - .01) { const l = P1.x < P2.x ? P1 : P2, r = l === P1 ? P2 : P1; if (l.x <= STAGE_L + .01) r.x = l.x + minD; else l.x = r.x - minD; }
  }
  game.t++; if (slowMoT > 0) slowMoT--;
  if (tr || DEV) trainRecord(H); if (tr) recFrame(H);
  if (tr) { [P1, P2].forEach(p => { if (p.free() && p.combo === 0 && p.hp < 100) p.hp = Math.min(100, p.hp + 1.5); if (MODE === 'G' && p.free()) { p.tension = Math.min(100, p.tension + .5); p.burst = Math.min(100, p.burst + .5); } if (trGaugeMax) { p.tension = 100; p.burst = 100; p.drive = SF_DRIVE; p.burnout = false; p.sa = SF_SA; }
    if (MODE === 'S' && p.free() && p.combo === 0) { p.drive = Math.min(SF_DRIVE, p.drive + .05); if (p.drive >= SF_DRIVE) p.burnout = false; p.sa = Math.min(SF_SA, (p.sa || 0) + .01); } }); }
  else if (game.mode === 'intro') { if (game.t === 1) voice(game.wins[0] === 1 && game.wins[1] === 1 ? 'final_round' : 'round_' + Math.min(5, game.round)); /* デモの印（game.demo）が付いてから鳴らす */ if (game.t === 70) { show('FIGHT!', '', 'fight'); voice('fight'); } if (game.t >= 110) { hideMsg(); game.mode = 'fight'; game.t = 0; } }
  else if (game.mode === 'fight') { if (game.t % 60 === 0) { game.time--; if (game.time <= 0) endRound(P1.hp > P2.hp ? P1 : P2.hp > P1.hp ? P2 : null, 'time'); } }
  else if (game.mode === 'ko') { if (game.t === 80) { const w = game.winner; if (w && w.state !== 'ko') { w.state = 'win'; w.sf = 0; w.atk = null; w.vx = 0; } } if (game.t >= 200) afterRound(); }
}

/* ---------- トレーニング：フレームメーター・入力表示・ゲージ満タン ---------- */
let trGaugeMax = false; const FM = { a: [], b: [], startup: null, t0: null }, INLOG = [];
function cellOf(p) {
  const s = p.state;
  if (s === 'attack' && p.atk) { const d = p.atk.def, h0 = d.hits[0] || d.anim, f = p.atk.f; if (d.tParry) return tTimedWindow(p.atk, 'tParry') && !p.atk.parried ? 'p' : 'r'; if (!h0) return 'r'; const end = Math.max(...(d.hits.length ? d.hits : [h0]).map(h => h.st + h.act)); return f < h0.st ? 's' : f < end ? 'a' : 'r'; }
  if (s === 'throw') return p.thr && p.thr.f < 5 ? 's' : p.thr && p.thr.f <= 7 ? 'a' : 'r';
  if (s === 'hit' || s === 'block' || s === 'thrown' || s === 'down' || s === 'getup') return 'h';
  if (s === 'parry' || s === 'shield') return 'p'; if (s === 'shieldR') return 'r';
  if (s === 'drush' || s === 'dash' || s === 'backdash' || s === 'sidestep' || s === 'jump' || s === 'land' || s === 'airdash') return 'm';
  return p.inv > 0 ? 'i' : '';
}
function trainRecord(h) {
  const c1 = cellOf(P1), c2 = cellOf(P2); // 何も起きていない間は止める。間が空いてから動いたら描き直す
  if (!c1 && !c2) FM.idle = (FM.idle || 0) + 1;
  else { if (FM.idle > 20) { FM.a.length = 0; FM.b.length = 0; } FM.idle = 0; }
  if (!FM.idle || FM.idle < 4) for (const [c, arr] of [[c1, FM.a], [c2, FM.b]]) { arr.push(c); if (arr.length > 80) arr.shift(); }
  const c = FM.a[FM.a.length - 1], prev = FM.a[FM.a.length - 2];
  if (c === 's' && prev !== 's') FM.t0 = game.t; if (c === 'a' && prev === 's' && FM.t0 != null) { FM.startup = game.t - FM.t0 + 1; FM.t0 = null; }
  const f = P1.facing, fwd = f > 0 ? h.r : h.l, bk = f > 0 ? h.l : h.r, dir = h.d ? (fwd ? 3 : bk ? 1 : 2) : h.u ? (fwd ? 9 : bk ? 7 : 8) : fwd ? 6 : bk ? 4 : 5;
  const btn = ['P', 'K', 'S', 'T', 'RC', 'A', 'B', 'C', 'X'].filter(b => h[b]).join('') + (h.PR ? '受' : '') + (h.ZAway ? '奥' : h.ZNear ? '手前' : ''), key = dir + btn, top = INLOG[0];
  if (top && top.key === key) top.n++; else { INLOG.unshift({ key, dir, btn, n: 1 }); if (INLOG.length > 14) INLOG.pop(); }
}
const FM_COL = { s: '#3cdc6e', a: '#ff4b4b', r: '#3c8cff', h: '#f2c500', p: '#40ffd0', m: '#8a8a8a', i: '#c88cff', '': '#2a2520' };
const ARROW = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 5: '・', 6: '→', 7: '↖', 8: '↑', 9: '↗' };
// 対戦中の開発表示（#dev）：フレームメーター・発生・最後の技のダメージと有利不利
function lastHitText() { const l = game.lastHit; if (!l) return ''; const adv = l.adv == null ? '' : typeof l.adv === 'string' ? '　' + l.adv : '　' + (l.adv >= 0 ? '+' : '') + l.adv + 'F' + (l.kaku ? '・確定反撃あり' : ''); return (l.by === P1 ? '1P ' : '2P ') + l.name + '　' + (l.blocked ? (l.parry || (l.just ? 'ジャストガード' : 'ガード')) : l.dmg + 'ダメージ' + (l.combo > 1 ? '・' + l.combo + 'HIT ' + l.total : '')) + adv; }
function drawDev() {
  const c = $('devFm'); if (!c) return; const g = c.getContext('2d'), W = c.width, n = 80, cw = W / n;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, c.height);
  [[FM.a, 1], [FM.b, 12]].forEach(([arr, y]) => arr.forEach((v, i) => { g.fillStyle = FM_COL[v] || FM_COL['']; g.fillRect(i * cw + .5, y, cw - 1, 9); }));
  htx($('devTx'), '発生 ' + (FM.startup ? FM.startup + 'F' : '－') + '　' + lastHitText());
  if (FACE_ON) { const d = FACE_EL.dev; d.getContext('2d').drawImage(c, 0, 0); if (d._t !== $('devTx').textContent) d._t = FACE_EL.devTx.textContent = $('devTx').textContent; } // 対面：2P側の複製へ写す
}
function drawTraining() {
  const cv = $('fmeter'); if (!cv) return; const g = cv.getContext('2d'), W = cv.width, n = 80, cw = W / n;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, cv.height);
  [[FM.a, 2], [FM.b, 16]].forEach(([arr, y]) => arr.forEach((c, i) => { g.fillStyle = FM_COL[c] || FM_COL['']; g.fillRect(i * cw + .5, y, cw - 1, 12); }));
  $('fmInfo').textContent = '1P（上）・相手（下）　発生 ' + (FM.startup ? FM.startup + 'F' : '－') + '　緑＝出だし 赤＝攻撃判定 青＝硬直 黄＝食らい・ガード 水色＝ドライブパリィ 紫＝無敵';
  $('inLog').innerHTML = INLOG.map(e => '<div><b>' + ARROW[e.dir] + '</b>' + (e.btn ? '<i>' + esc(e.btn) + '</i>' : '') + '<small>' + Math.min(99, e.n) + '</small></div>').join('');
}
function drawBoxBtn() { $('trBox').textContent = '判定：' + (SHOW_BOX ? 'ON' : 'OFF'); $('trBox').classList.toggle('sel', SHOW_BOX); $('boxBtn').innerHTML = optHtml('判定', SHOW_BOX); $('boxBtn').classList.toggle('sel', SHOW_BOX); }
$('boxBtn').onclick = $('trBox').onclick = () => { SHOW_BOX = !SHOW_BOX; try { localStorage.setItem('crimeFight.boxes', SHOW_BOX ? '1' : '0'); } catch (e) { } drawBoxBtn(); };
drawBoxBtn();
function drawTrGauge() { $('trGauge').textContent = 'ゲージ：' + (trGaugeMax ? '満タン' : '自然'); $('trGauge').classList.toggle('sel', trGaugeMax); }
$('trGauge').onclick = () => { trGaugeMax = !trGaugeMax; drawTrGauge(); };
drawTrGauge();

/* ---------- カメラ・HUD ---------- */
const camPos = new THREE.Vector3(0, 1.2, LANE_Z + 3), camLook = new THREE.Vector3(0, .95, LANE_Z);
let camOverride = null;
function updateCamera() {
  if (camOverride) { camOverride(); return; }
  let mx = P1 ? (P1.x + P2.x) / 2 : 0, sep = P1 ? Math.abs(P1.x - P2.x) : 2, my = P1 ? Math.max(P1.y, P2.y) : 0;
  if (game.mode === 'title') { const t = performance.now() / 1000; mx = Math.sin(t * .15) * 1.2; sep = 2.5; }
  const G = MODE === 'G', asp = cam.aspect;
  let d = Math.max(G ? 3.3 : 2.95, Math.min(G ? 4.8 : 4.4, (G ? 2.6 : 2.2) + sep * .6 + my * .5)); if (asp < 1) d *= Math.min(1.25, 1 / asp); else if (asp < 1.5) d *= Math.min(2, 1.5 / asp); // 縦画面は画角を広げている（resize）ので引きすぎない
  if (superT > 0 && superWho) { mx = superWho.x; d = 2.2; my = superWho.y; }
  if (camKick > .002) { d *= 1 - camKick; camKick *= .88; } else camKick = 0;
  // 画面端＝壁（元ネタどおり）：カメラは、画面の端がちょうど壁（WALL_X）に来るところまで寄る。以前は中心が端から2.4m手前で止まり、壁が見えず、端のキャラが切れることもあった（2026-12-04）
  const tanH = Math.tan(cam.fov * Math.PI / 360) * asp, lim = d => Math.max(0, WALL_X - tanH * d);
  if (game.mode !== 'title') mx = Math.max(-lim(d), Math.min(lim(d), mx));
  const depth = P1?.tArena && game.mode !== 'title' ? (P1.z + P2.z) / 2 : LANE_Z;
  const far = P1?.tArena ? Math.abs(P1.z - P2.z) * .28 : 0;
  camPos.lerp(new THREE.Vector3(mx, 1.2 + d * .07 + my * .5 + far, depth + d + far), superT > 0 ? .2 : .08);
  camLook.lerp(new THREE.Vector3(mx, .88 + my * .6, depth), .1);
  if (game.mode !== 'title') { const L = lim(camPos.z - LANE_Z); camPos.x = Math.max(-L, Math.min(L, camPos.x)); camLook.x = Math.max(-L, Math.min(L, camLook.x)); } // 寄り・引きの途中でも壁の外を映さない
  cam.position.copy(camPos); if (shake > 0) { cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake; shake *= .85; if (shake < .002) shake = 0; }
  cam.lookAt(camLook);
}
// HUD は毎フレーム呼ばれるので、要素は覚えておき、値が変わったときだけ書き換える（軽くするため）
const HUD_EL = {}, $h = id => HUD_EL[id] || (HUD_EL[id] = $(id));
const hw = (e, v) => { v = (Math.round(v * 10) / 10) + '%'; if (e._w !== v) { e._w = v; e.style.width = v; } };
const hc = (e, c, on) => { on = !!on; if (e['_c' + c] !== on) { e['_c' + c] = on; e.classList.toggle(c, on); } };
const htx = (e, s, html) => { s = String(s); if (e._t !== s) { e._t = s; if (html) e.innerHTML = s; else e.textContent = s; } };
function drawHud() {
  if (!P1) return;
  if (FACE_ON) { drawFaceHud(); return; }
  [[P1, 'h1', 'd1', 't1', 'c1', 'b1', 'v1', 's1'], [P2, 'h2', 'd2', 't2', 'c2', 'b2', 'v2', 's2']].forEach(([p, h, d, t, c, bu, dv, sv]) => {
    if (MODE === 'S') { const e = $h(dv); hc(e, 'low', !p.burnout && p.drive < 1.5); hw(e.firstChild, p.drive / SF_DRIVE * 100); hc(e, 'out', p.burnout); const sa = $h(sv); hw(sa.firstChild, (p.sa || 0) / SF_SA * 100); htx(sa.lastChild, 'SA ' + Math.floor(p.sa || 0)); }
    hw($h(bu), p.burst); hc($h(bu), 'full', p.burst >= 100);
    if (MODE === 'G') { const k = $h(bu.replace('b', 'k')); hw(k, p.risc || 0); hc(k, 'full', (p.risc || 0) >= 100); hc($h(h), 'pb', p.pbT > 0); hc($h(h), 'neg', p.negT > 0); } // R.I.S.C.・ポジティブボーナス・ネガティブペナルティ
    hw($h(h), p.hp); if (p.shownHp > p.hp && !(p.state === 'hit' || p.state === 'down')) p.shownHp = Math.max(p.hp, p.shownHp - .6); else if (p.shownHp < p.hp) p.shownHp = p.hp;
    hw($h(h.replace('h', 'r')), Math.min(100, p.hp + (p.white || 0))); hw($h(d), p.shownHp); hc($h(h), 'low', p.hp <= 25); hc($h(h), 'rage', !!p.rage && MODE === 'T');
    hw($h(t), p.tension); hc($h(t), 'full', p.tension >= 100); hc($h(t), 'half', p.tension >= 50);
    const other = p === P1 ? P2 : P1, ce = $h(c);
    if (other.combo >= 2) { htx(ce, '<b>' + other.combo + '</b><em>HITS</em><small>' + other.comboDmg + ' ダメージ' + (other.lastPr != null && other.lastPr < .999 ? '　補正 ' + Math.round(other.lastPr * 100) + '%' : '') + '</small>', true); ce.className = 'combo on'; } else if (ce.className === 'combo on' && other.combo === 0) ce.className = 'combo';
  });
  htx($h('timer'), game.mode === 'training' ? '∞' : Math.max(0, game.time | 0));
  hc($h('bRC'), 'ready', P1.tension >= 50 || (P1.burst >= 100 && (P1.state === 'hit' || P1.state === 'block')) || (MODE === 'T' && P1.rage && !P1.rageUsed));
  hc(document.body, 'p1rage', MODE === 'T' && !!P1.rage && !P1.rageUsed);
  renderProj(performance.now() / 1000);
  if (game.mode === 'training') drawTraining(); else if (DEV) drawDev();
  if (game.mode === 'training' && game.lastHit) { const l = game.lastHit; const adv = l.adv == null ? '' : typeof l.adv === 'string' ? '　' + l.adv : '　' + (l.adv >= 0 ? '+' : '') + l.adv + 'F（' + (l.adv > 0 ? '攻め側が有利' : l.adv < 0 ? '攻め側が不利' : '五分') + '）' + (l.kaku ? '　確定反撃あり（距離と姿勢が合う10F技）' : '');
    $('trInfo').textContent = (l.by === P1 ? '' : '相手：') + l.name + '　' + (l.blocked ? (l.parry || (l.just ? 'ジャストガード' : 'ガード')) : l.dmg + 'ダメージ' + (l.combo > 1 ? '　' + l.combo + 'HIT 合計' + l.total : '')) + adv; }
}

/* ---------- 対面の帯（画面の真ん中。体力2ドット・ゲージ1ドット×2・時間1ドット） ----------
   各自の側から見て：真ん中寄りから 体力 → ゲージ1 → ゲージ2。
   ゲージ1：S＝ドライブ、G＝テンション、T＝レイジ中だけ赤。ゲージ2：S＝SA、G＝バースト */
function drawFaceHud() {
  [[P1, 'fp1'], [P2, 'fp2']].forEach(([p, id]) => {
    const e = $h(id); if (!e._b) e._b = e.querySelectorAll('b'), e._u = e.querySelector('u');
    const [hb, g1, g2] = e._b;
    if (p.shownHp > p.hp && !(p.state === 'hit' || p.state === 'down')) p.shownHp = Math.max(p.hp, p.shownHp - .6); else if (p.shownHp < p.hp) p.shownHp = p.hp;
    hw(hb, p.hp); hw(e._u, p.shownHp); hc(hb, 'low', p.hp <= 25);
    if (MODE === 'S') { hw(g1, p.drive / SF_DRIVE * 100); hc(g1, 'out', p.burnout); hw(g2, (p.sa || 0) / SF_SA * 100); hc(g2, 'full', (p.sa || 0) >= SF_SA); }
    else if (MODE === 'G') { hw(g1, p.tension); hc(g1, 'full', p.tension >= 50); hw(g2, p.burst); hc(g2, 'full', p.burst >= 100); }
    else { hw(g1, p.rage && !p.rageUsed ? 100 : 0); hc(g1, 'out', true); hw(g2, 0); }
  });
  hw($h('ftime').firstChild, game.mode === 'training' ? 100 : Math.max(0, game.time) / (MODE === 'T' ? 60 : 99) * 100);
  hc($h('bRC'), 'ready', P1.tension >= 50 || (P1.burst >= 100 && (P1.state === 'hit' || P1.state === 'block')) || (MODE === 'T' && P1.rage && !P1.rageUsed));
  hc(FACE_EL.rc, 'ready', P2.tension >= 50 || (P2.burst >= 100 && (P2.state === 'hit' || P2.state === 'block')) || (MODE === 'T' && P2.rage && !P2.rageUsed));
  const m = $h('msg'), sb = $h('sub');
  if (FACE_EL.msg._t !== m.innerHTML + m.className) { FACE_EL.msg._t = m.innerHTML + m.className; FACE_EL.msg.innerHTML = m.innerHTML; FACE_EL.msg.className = m.className; }
  if (FACE_EL.sub._t !== sb.innerHTML + sb.className) { FACE_EL.sub._t = sb.innerHTML + sb.className; FACE_EL.sub.innerHTML = sb.innerHTML; FACE_EL.sub.className = sb.className; }
  renderProj(performance.now() / 1000); if (DEV) drawDev();
}
