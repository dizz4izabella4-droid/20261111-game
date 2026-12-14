/* ===== 読み合い：プレイヤーの癖を数える・CPU が読む・成績・トレーニングの録画と相手の行動 ===== */

/* ---------- 癖を数える（ガードのあと・起き上がりのあと、12F のうちに何をしたか） ---------- */
const HAB_OPTS = ['block', 'tech', 'attack', 'jump', 'parry', 'back'];
const HAB_NAMES = { block: 'ガード', tech: '投げ抜け', attack: '暴れ', jump: 'ジャンプ', parry: 'ドライブパリィ', back: 'バックステップ' };
function newHab() { const o = {}; for (const k of ['wake', 'block']) { o[k] = {}; HAB_OPTS.forEach(x => o[k][x] = 0); } return o; }
function watchHabit(p, op) {
  if (!p.hab) p.hab = newHab();
  const prev = p._ps; p._ps = p.state;
  if ((prev === 'getup' || prev === 'block') && p.state !== prev && Math.abs(op.x - p.x) < 1.3) p._hw = { kind: prev === 'getup' ? 'wake' : 'block', t: 0 };
  const w = p._hw; if (!w) return;
  const s = p.state, pick = s === 'throw' ? 'tech' : s === 'jump' ? 'jump' : s === 'parry' ? 'parry' : s === 'attack' ? 'attack' : s === 'backdash' ? 'back' : null;
  if (pick) { p.hab[w.kind][pick]++; p._hw = null; }
  else if (++w.t >= 12 || s === 'hit' || s === 'block') { p.hab[w.kind].block++; p._hw = null; }
}

/* ---------- CPU の読み（S）：癖から次の行動を予想して、それに勝つ行動を選ぶ ---------- */
const BEATS = { block: 'throw', tech: 'shimmy', attack: 'meaty', jump: 'anti', parry: 'throw', back: 'dash' };
function readPlan(op, kind, dv) {
  const h = (op.hab || newHab())[kind], readP = [.1, .3, .55][dv];
  let guess;
  if (Math.random() < readP) { let tot = 0; HAB_OPTS.forEach(k => tot += h[k] + .5); let r = Math.random() * tot; guess = HAB_OPTS.find(k => (r -= h[k] + .5) < 0) || 'block'; }
  else guess = HAB_OPTS[(Math.random() * HAB_OPTS.length) | 0];
  return BEATS[guess];
}
/* 読みが当たった（狙いどおりの技が当たった）ときの帯 */
function readWin(a) { if (a.readT > 0 && a.cpu) { banner(a, '読み勝ち', 'ct'); a.readT = 0; } }

/* ---------- 成績 ---------- */
function newStats() { return { dmg: 0, hits: 0, maxCombo: 0, ct: 0, pc: 0, thr: 0, tech: 0, parry: 0, jparry: 0, di: 0, diHit: 0, dr: 0, ex: 0, sa: 0, drive: 0, out: 0 }; }
function statsHtml() {
  if (!P1 || !P1.st) return '';
  const S = MODE === 'S', rows = [['与えたダメージ', 'dmg'], ['ヒット数', 'hits'], ['最大コンボ', 'maxCombo'], ['COUNTER', 'ct']]
    .concat(S ? [['PUNISH COUNTER', 'pc']] : []).concat([['投げ', 'thr'], ['投げ抜け', 'tech']])
    .concat(S ? [['ドライブパリィ（うちパーフェクトパリィ）', 'parry', 'jparry'], ['ドライブインパクト（当たった）', 'di', 'diHit'], ['ドライブラッシュ', 'dr'], ['オーバードライブ', 'ex'], ['スーパーアーツ', 'sa'], ['ドライブの使用量', 'drive'], ['バーンアウト', 'out']] : []);
  const v = (p, r) => { const a = Math.round(p.st[r[1]] * 10) / 10; return r[2] ? a + '（' + p.st[r[2]] + '）' : a; };
  let h = '<table><tr><th></th><th>' + esc(P1.name) + '</th><th>' + esc(P2.name) + '</th></tr>' + rows.map(r => '<tr><td>' + r[0] + '</td><td>' + v(P1, r) + '</td><td>' + v(P2, r) + '</td></tr>').join('') + '</table>';
  const hb = P1.hab; if (hb) { const line = k => HAB_OPTS.filter(x => hb[k][x]).map(x => HAB_NAMES[x] + ' ' + hb[k][x]).join('・') || 'なし';
    h += '<p class="habit"><b>' + esc(P1.name) + ' のくせ</b><br>起き上がり：' + line('wake') + '<br>ガードのあと：' + line('block') + '</p>'; }
  return h;
}

/* ---------- トレーニング：録画・再生と、相手のガード後・起き上がりの行動 ---------- */
const REC = { on: false, buf: [], i: 0 }, REC_MAX = 600;
let dummyRev = 'none';
const DUMMY_REV = { none: 'なし', tech: '投げ抜け', dp: '天衝拳', parry: 'ドライブパリィ（S）', mash: '暴れ（小P）' };
function recFrame(h) {
  if (!REC.on) return; const f = P1.facing;
  REC.buf.push({ f: f > 0 ? h.r : h.l, b: f > 0 ? h.l : h.r, u: h.u, d: h.d, uE: h.uE, dashF: h.dashF, dashB: h.dashB, P: h.P, K: h.K, S: h.S, T: h.T, RC: h.RC, SP: h.SP, X: h.X, PR: h.PR, PRe: h.PRe, AS: h.AS, ZAway: h.ZAway, ZNear: h.ZNear });
  if (REC.buf.length >= REC_MAX) recStop();
  drawRec();
}
function recStart() { REC.on = true; REC.buf = []; REC.i = 0; drawRec(); }
function recStop() { REC.on = false; drawRec(); }
function drawRec() { const b = $('trRec'); if (!b) return; b.textContent = REC.on ? '録画中 ' + (REC.buf.length / 60).toFixed(1) + '秒（止める）' : REC.buf.length ? '録り直す（' + (REC.buf.length / 60).toFixed(1) + '秒）' : '録画'; b.classList.toggle('sel', REC.on); }
$('trRec').onclick = () => { if (REC.on) recStop(); else recStart(); };
function replayInput(me) {
  const inp = { l: 0, r: 0, u: 0, d: 0 }; if (!REC.buf.length || REC.on) return inp;
  const e = REC.buf[REC.i++ % REC.buf.length], FW = me.facing > 0 ? 'r' : 'l', BK = me.facing > 0 ? 'l' : 'r';
  inp[FW] = e.f; inp[BK] = e.b; for (const k of ['u', 'd', 'uE', 'dashF', 'dashB', 'P', 'K', 'S', 'T', 'RC', 'SP', 'X', 'PR', 'PRe', 'AS', 'ZAway', 'ZNear']) inp[k] = e[k]; return inp;
}
/* ガードの終わり・起き上がりの終わりに、決めた行動をする */
function revInput(me, inp) {
  if (dummyRev === 'none' || !((me.state === 'block' || me.state === 'getup') && me.stun === 1)) return inp;
  if (dummyRev === 'tech') inp.T = 1; else if (dummyRev === 'dp') inp.SP = 'dp'; else if (dummyRev === 'mash') inp.P = 1;
  else if (dummyRev === 'parry' && MODE === 'S') { inp.PR = 1; inp.PRe = 1; }
  return inp;
}
