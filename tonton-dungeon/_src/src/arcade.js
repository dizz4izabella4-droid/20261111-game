/* ===== ゲーセン：デモ・アーケード（勝ち抜き）・得点・コンティニュー・乱入・ランキング・ブラウン管 ===== */
var ARCADE = null; // { stage, score, cont, diff, list, prevVS2, challenge }
const LADDER = [
  { name: '見張りの巡査', tint: 0x2050d0, diff: 0 },
  { name: '野次馬', tint: 0xd07a20, diff: 0 },
  { name: '鑑識官', tint: 0x30a070, diff: 1 },
  { name: '敏腕記者', tint: 0xc03030, diff: 1 },
  { name: '刑事', tint: 0x8a6a30, diff: 2 },
  { name: '真犯人', tint: 0x200808, diff: 2, boss: true },
];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad7 = n => String(Math.max(0, n | 0)).padStart(7, '0');

/* ---------- ランキング（localStorage：crimeFight.ranking） ---------- */
function ranking() { try { const r = JSON.parse(localStorage.getItem('crimeFight.ranking') || '[]'); if (Array.isArray(r)) return r.slice(0, 5); } catch (e) { } return []; }
function saveRanking(r) { try { localStorage.setItem('crimeFight.ranking', JSON.stringify(r.slice(0, 5))); } catch (e) { } }
const hiScore = () => Math.max(50000, ...ranking().map(x => x.s));

/* ---------- ブラウン管（localStorage：crimeFight.crt） ---------- */
let CRT = true; try { CRT = localStorage.getItem('crimeFight.crt') !== '0'; } catch (e) { }
function drawCrt() { PIX.crt = CRT; // 走査線・四隅の暗さは描画（prelude.js の PIX）でかける
  $('cabBtn').innerHTML = optHtml('筐体', CAB); $('cabBtn').classList.toggle('sel', CAB); $('crtBtn').innerHTML = optHtml('ブラウン管', CRT); $('crtBtn').classList.toggle('sel', CRT); }
$('crtBtn').onclick = () => { CRT = !CRT; try { localStorage.setItem('crimeFight.crt', CRT ? '1' : '0'); } catch (e) { } drawCrt(); };
$('cabBtn').onclick = () => { CAB = !CAB; try { localStorage.setItem('crimeFight.cab', CAB ? '1' : '0'); } catch (e) { } drawCrt(); resize(); };
drawCrt();

/* ---------- タイトルの表示（ハイスコア） ---------- */
const _drawTitle = drawTitle;
drawTitle = function () { _drawTitle(); $('tHi').textContent = 'HI-SCORE ' + pad7(hiScore()); };
const _title = SCREENS.title;
SCREENS.title = async function () { endArcade(); document.body.classList.remove('demo'); lastInput = performance.now(); return _title(); };
function endArcade() { if (ARCADE) { VS2 = ARCADE.prevVS2; ARCADE = null; } document.body.classList.remove('arcade'); ['vs', 'cont', 'rank', 'clear', 'chal'].forEach(n => $('ov-' + n).classList.remove('on')); clearInterval(contTimer); $('tally').className = ''; }

/* ---------- 相手キャラ（見本に色を付けて別人に） ---------- */
function tint(e, col) {
  const c = new THREE.Color(col);
  e.scene.traverse(o => { if (!o.isMesh || o.userData.facePlate) return; const one = m => { const n = m.clone(); if (n.color) n.color.copy(c).multiplyScalar(.6); return n; }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
  return e;
}
async function stageEntry(st) {
  if (st.own) { const e = await freshEntry(ENT.p2); return e; }
  const e = await sampleEntry(st.name); if (st.boss) { await loadSampleMoves(); e.moves = [['seiken', '正拳突き'], ['kugutsu-thrust', '傀儡・蟷螂突き'], ['shoryu', '突き上げアッパー']].map(([id, n]) => ({ name: n, speed: 1.25, clip: sampleMoveJSON[id] })); }
  return tint(e, st.tint);
}

/* ---------- アーケード ---------- */
async function startArcade() {
  audio(); if (!ENT.p1 || !ENT.p2) return;
  const list = LADDER.slice();
  if (!ENT.p2.sample) list.splice(3, 0, { name: ENT.p2.name, own: true, diff: 1 }); // 取り込んだ相手はライバルとして途中に出る
  ARCADE = { stage: 0, score: 0, cont: 0, diff: 0, list, prevVS2: VS2, challenge: null };
  VS2 = false; document.body.classList.add('arcade'); nextStage();
}
$('arcade').onclick = startArcade;

async function nextStage() {
  const A = ARCADE; if (!A) return; const st = A.list[A.stage], last = A.stage === A.list.length - 1;
  A.diff = st.diff; clearPlay(); showView(null); game = { mode: 'vs' };
  $('vsStage').textContent = last ? 'FINAL STAGE' : 'STAGE ' + (A.stage + 1); $('vsN1').textContent = ENT.p1.name; $('vsN2').textContent = st.name;
  $('vsSub').textContent = last ? '事件の黒幕が現れた' : (A.stage + 1) + ' / ' + A.list.length;
  screen('vs'); sfx('stamp');
  const [e1, e2] = await Promise.all([freshEntry(ENT.p1), stageEntry(st), sleep(2600)]);
  if (ARCADE !== A || game.mode !== 'vs') return;
  screen('play'); startMatch(e1, e2);
  if (A.hab) P1.hab = A.hab; else A.hab = P1.hab = newHab(); // CPU は勝ち抜きのあいだ 1P のくせを覚えている
}

const ARC = {
  roundEnd(winner, why) {
    const A = ARCADE; if (!A || A.challenge || game.demo || winner !== P1) return;
    const time = Math.max(0, game.time | 0) * 100, vital = Math.round(P1.hp) * 100, perfect = P1.hp >= 100 ? 30000 : 0, first = game.firstBy === P1 ? 2000 : 0;
    A.score += time + vital + perfect + first;
    const L = [['TIME BONUS', time], ['VITALITY', vital]]; if (first) L.push(['FIRST ATTACK', first]); if (perfect) L.push(['PERFECT', perfect]);
    $('tally').innerHTML = (perfect ? '<h3>PERFECT!!</h3>' : '') + L.map(([k, v]) => '<p><span>' + k + '</span><b>' + v + '</b></p>').join('') + '<p class="tot"><span>SCORE</span><b>' + pad7(A.score) + '</b></p>';
    setTimeout(() => { if (ARCADE === A) $('tally').className = 'on'; }, 1200); setTimeout(() => $('tally').className = '', 3300);
  },
  matchEnd(w) { // true を返すと通常の結果画面を出さない
    if (game.demo) { SCREENS.title(); if (ATTRACT) startDemo(); return true; } // アトラクト中は次のデモへ
    const A = ARCADE; if (!A) return false;
    if (A.challenge) {
      A.challenge = null; VS2 = false;
      if (w === P2) { show('2P WIN', '挑戦者の勝ち', 'ko'); setTimeout(() => ARCADE === A && continueScreen(), 1800); }
      else { show('1P WIN', 'アーケードに戻ります', 'fight'); setTimeout(() => ARCADE === A && nextStage(), 1800); }
      return true;
    }
    if (w === P1) { A.stage++; if (A.stage >= A.list.length) allClear(); else nextStage(); }
    else continueScreen();
    return true;
  },
};

/* ---------- コンティニュー ---------- */
let contTimer = 0, contN = 0;
function continueScreen() {
  const A = ARCADE; if (!A) return; clearPlay(); game = { mode: 'cont' }; contN = 10; $('cN').textContent = contN; $('cScore').textContent = 'SCORE ' + pad7(A.score);
  screen('cont'); clearInterval(contTimer);
  contTimer = setInterval(() => { contN--; if (contN < 0) { clearInterval(contTimer); gameOver(); return; } $('cN').textContent = contN; sfx('beep'); }, 1000);
}
function doContinue() { const A = ARCADE; if (!A || game.mode !== 'cont') return; clearInterval(contTimer); A.cont++; A.score = 0; sfx('stamp'); nextStage(); }
$('ov-cont').addEventListener('pointerdown', e => { if (e.target.id === 'cQuit') return; doContinue(); });
$('cQuit').onclick = () => { clearInterval(contTimer); gameOver(); };
async function gameOver() { game = { mode: 'over' }; $('cN').textContent = ''; $('cTitle').textContent = 'GAME OVER'; await sleep(1800); $('cTitle').textContent = 'CONTINUE?'; rankScreen('GAME OVER'); }
async function allClear() {
  const A = ARCADE; clearPlay(); game = { mode: 'clear' }; const bonus = A.cont === 0 ? 100000 : 0; A.score += bonus;
  $('clSub').innerHTML = '事件は解決した。<br>' + esc(ENT.p1.name) + ' の名は、事件現場の伝説になった。' + (bonus ? '<br><b>NO CONTINUE BONUS ' + bonus + '</b>' : '<br>コンティニュー ' + A.cont + '回');
  screen('clear'); sfx('super'); await sleep(4200); if (ARCADE === A) rankScreen('ALL CLEAR');
}

/* ---------- ランキング（3文字のイニシャル） ---------- */
function rankScreen(head) {
  const A = ARCADE, score = A ? A.score : 0, r = ranking(), inRank = score > 0 && (r.length < 5 || score > r[r.length - 1].s);
  game = { mode: 'rank' }; $('rkHead').textContent = head; $('rkScore').textContent = 'YOUR SCORE ' + pad7(score);
  const draw = (mark) => { $('rkList').innerHTML = ranking().map((x, i) => '<li class="' + (i === mark ? 'me' : '') + '"><span>' + (i + 1) + '</span><b>' + esc(x.n) + '</b><em>' + pad7(x.s) + '</em></li>').join('') || '<li><i>まだ記録がありません</i></li>'; };
  draw(-1); $('rkEntry').style.display = inRank ? '' : 'none'; $('rkIn').value = ''; screen('rank'); if (inRank) setTimeout(() => $('rkIn').focus(), 100);
  $('rkOk').onclick = () => { const n = ($('rkIn').value || 'YOU').toUpperCase().slice(0, 3); const L = ranking().concat({ n, s: score }).sort((a, b) => b.s - a.s).slice(0, 5); saveRanking(L); draw(L.findIndex(x => x.n === n && x.s === score)); $('rkEntry').style.display = 'none'; };
}
$('rkIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('rkOk').onclick(); });
$('rkTitle').onclick = () => SCREENS.title();
$('tRank').onclick = () => { ARCADE = null; rankScreen('RANKING'); };

/* ---------- 乱入（アーケード中に 2 キー／2台目のゲームパッドのSTART） ---------- */
function challenge() {
  const A = ARCADE; if (!A || A.challenge || !['intro', 'fight'].includes(game.mode) || game.demo) return;
  A.challenge = { stage: A.stage }; game.mode = 'paused'; hideMsg(); screen('chal'); sfx('super');
  setTimeout(async () => { if (ARCADE !== A) return; const [e1, e2] = await Promise.all([freshEntry(ENT.p1), freshEntry(ENT.p2)]); if (ARCADE !== A) return; VS2 = true; clearPlay(); screen('play'); startMatch(e1, e2); }, 3200);
}

/* ---------- デモ（タイトルで25秒なにもしないと CPU 同士の対戦） ---------- */
let lastInput = performance.now(), demoLoading = false;
/* 起動直後はデモを流し続ける（アトラクト）。ボタンを押したらタイトルへ。音（BGM）はこの1押しから（2026-12-02） */
let ATTRACT = document.body.classList.contains('attract'), attractEndT = 0;
const helloOpen = () => { const h = $('hello'); return !!(h && h.classList.contains('on')); };
function endAttract() { ATTRACT = false; attractEndT = performance.now(); document.body.classList.remove('attract'); SCREENS.title(); bgmKick(); }
addEventListener('click', e => { if (performance.now() - attractEndT < 450) { e.preventDefault(); e.stopPropagation(); } }, true); // 押した指の下のボタンを誤って押さない
async function startDemo() {
  if (!ENT.p1 || !ENT.p2 || demoLoading) return; demoLoading = true; const tok = lastInput = performance.now();
  const [e1, e2] = await Promise.all([freshEntry(ENT.p1), stageEntry(LADDER[(Math.random() * 5) | 0])]).finally(() => demoLoading = false);
  if (game.mode !== 'title' || (!ATTRACT && lastInput !== tok)) return; // 読み込み中に触られたら中止
  screen('play'); startMatch(e1, e2); game.demo = true; game.ai1 = { t: 20, hold: {}, q: [] }; document.body.classList.add('demo');
}
function anyInput(e) {
  lastInput = performance.now();
  if (ATTRACT) { if (helloOpen()) return; e.preventDefault(); e.stopPropagation(); endAttract(); return; }
  if (game.demo) { e.preventDefault(); e.stopPropagation(); SCREENS.title(); return; }
  if (e.type === 'keydown') {
    if (game.mode === 'cont' && !e.repeat) { e.preventDefault(); doContinue(); }
    else if (ARCADE && (e.code === 'Digit2' || e.code === 'Numpad2')) challenge();
  }
}
addEventListener('keydown', anyInput, true); addEventListener('pointerdown', anyInput, true);
addEventListener('pointermove', () => lastInput = performance.now(), { passive: true });
let padStart = false, padStart0 = false;
setInterval(() => {
  if (ATTRACT ? game.mode === 'title' : game.mode === 'title' && !document.querySelector('.ov.on:not(#ov-title)') && performance.now() - lastInput > 25000) startDemo();
  let pads = []; try { pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean); } catch (e) { }
  const st = pads[1] && pads[1].buttons[9] && pads[1].buttons[9].pressed, any = pads.some(p => p.buttons.some(b => b.pressed));
  if (any) { lastInput = performance.now(); if (ATTRACT) { if (!helloOpen()) endAttract(); } else if (game.demo) SCREENS.title(); else if (game.mode === 'cont') doContinue(); }
  if (st && !padStart) challenge(); padStart = st;
  const st0 = pads[0] && pads[0].buttons[9] && pads[0].buttons[9].pressed; if (st0 && !padStart0) { if (pauseOpen()) closePause(); else openPause(); } padStart0 = st0; // 1台目の START でポーズ
  $('score').innerHTML = ARCADE && !ARCADE.challenge ? '<span>1P</span> ' + pad7(ARCADE.score) + '　<span>HI</span> ' + pad7(Math.max(hiScore(), ARCADE.score)) + '<small>CREDIT ' + (ARCADE.cont + 1) + '</small>' : ARCADE ? '<span>CHALLENGER</span>' : '';
}, 100);
window.CF_DEBUG.arcade = { get A() { return ARCADE; }, demo: () => { lastInput = 0; }, challenge }; // テスト用

/* ---------- ベルトスクロール（crime-fight/belt/）へのつなぎ ----------
   ベルトの JS は選んだときだけ読み込む（対戦だけ遊ぶときは重さが増えない）。戦闘の芯は CF_CORE から呼ぶ（コピーしない） */
const FX0 = FX;
window.CF_CORE = {
  THREE, S, R, cam, PIX, ROOM, BODY, DT, LANE_Z, NORMALS, SPECIALS, STYLES, POSES, Fighter, landHit, hittable, heightOk, newStats,
  get MODE() { return MODE; }, setMode: m => { MODE = m; },
  arena0: [STAGE_L, STAGE_R], setArena: (l, r) => { STAGE_L = l; STAGE_R = r; },
  hitOut: HIT_OUT, hitOut0: HIT_OUT0, FX0, setFX: f => { FX = f; },
  get hitstop() { return hitstop; }, set hitstop(v) { hitstop = v; },
  get shake() { return shake; }, set shake(v) { shake = v; },
  setGame: m => { game = { mode: m }; }, get game() { return game; },
  audio, sfx, sampleEntry, freshEntry, tint, get ENT() { return ENT; }, screen, title: () => SCREENS.title(), resizeMain: () => resize(),
  bgmUpdate, get boxesOn() { return SHOW_BOX; },
  fx, fxTick, fxClear, fxPick, // 絵のエフェクト（assets/ui/fx_*.png）。ベルト・ダンジョンも使う。fx(種類, x, y, z, o)
  // 拳（fps/）のためのつなぎ（2026-12-14）
  get P1() { return P1; }, get P2() { return P2; }, press, INS, get FACE_ON() { return FACE_ON; }, get VS2() { return VS2; }, get FACE() { return FACE; },
  setVs: (v2, face) => { VS2 = v2; FACE = face; }, setInputHook: f => { INPUT_HOOK = f; }, setNoGuard: v => { NO_GUARD = !!v; }, setCam: f => { camOverride = f; },
  startMatch: async () => { const e1 = await freshEntry(ENT.p1), e2 = await freshEntry(ENT.p2); clearPlay(); screen('play'); startMatch(e1, e2); },
  endAttract: () => { if (ATTRACT) { ATTRACT = false; attractEndT = performance.now(); document.body.classList.remove('attract'); } },
};
/* ---------- ダンジョン（crime-fight/diablo/。T モード基準・見下ろし）へのつなぎ ----------
   ベルトと同じく、選んだときだけ読み込む。ガラスの音・破片・乱数は、分けたときにベルトから複製した diablo/lib/ を読む */
let diabloLoading = null;
function loadDiablo() {
  if (window.CF_DIABLO) return Promise.resolve();
  if (diabloLoading) return diabloLoading;
  const files = ['diablo/lib/belt-tuning.js', 'diablo/lib/rng.js', 'diablo/lib/sound.js', 'diablo/lib/shards.js',
    'diablo/data/tuning.js', 'diablo/data/moves.js', 'diablo/data/enemies.js', 'diablo/data/drops.js', 'diablo/data/rooms.js',
    'diablo/common/input.js', 'diablo/method/top.js', 'diablo/common/dungeon.js', 'diablo/common/world.js', 'diablo/common/ai.js', 'diablo/common/sim.js',
    'diablo/view/render.js', 'diablo/view/hud.js', 'diablo/view/controls.js', 'diablo/main.js'];
  diabloLoading = files.reduce((p, f) => p.then(() => new Promise((res, rej) => { const s = document.createElement('script'); s.src = f; s.onload = res; s.onerror = () => rej(new Error(f + ' を読めませんでした')); document.head.appendChild(s); })), Promise.resolve());
  return diabloLoading;
}
async function startDiablo(np) {
  audio(); if (!ENT.p1 || !ENT.p2) return;
  try { await loadDiablo(); } catch (e) { $('st').textContent = e.message; return; }
  CF_DIABLO.start({ players: np || 1 });
}
$('diablo1').onclick = () => startDiablo(1);
$('diablo2').onclick = () => startDiablo(2);
if (/[?&]mode=diablo\b/.test(location.search)) { // URL から直接（?mode=diablo、&seed=数字 で種を固定、2人は &p=2）
  const np = /[?&]p=2\b/.test(location.search) ? 2 : 1, t = setInterval(() => { if (!ENT.p1 || !ENT.p2) return; clearInterval(t); CF_CORE.endAttract(); startDiablo(np); }, 100);
}
/* ---------- 拳（tonton-dungeon/fps/。T の対戦を一人称で）へのつなぎ（2026-12-14） ----------
   戦う仕組みは T の対戦そのもの（コピーしない）。fps/main.js はカメラ・描画・方向の読み替え・ガードなしだけを差し込む */
let fpsLoading = null;
function loadFps() {
  if (window.CF_FPS) return Promise.resolve();
  return fpsLoading || (fpsLoading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'fps/main.js'; s.onload = res; s.onerror = () => { fpsLoading = null; rej(new Error('fps/main.js を読めませんでした')); }; document.head.appendChild(s); }));
}
async function startFps(np) {
  audio(); if (!ENT.p1 || !ENT.p2) return;
  try { await loadFps(); } catch (e) { $('st').textContent = e.message; return; }
  CF_FPS.start({ players: np || 1 });
}
$('fps1').onclick = () => startFps(1);
$('fps2').onclick = () => { audio(); faceScreen(); };
if (/[?&]mode=fps\b/.test(location.search)) { // URL から直接（?mode=fps、2人の対戦台は &p=2。顔写真の画面は通らない）
  const np = /[?&]p=2\b/.test(location.search) ? 2 : 1, t = setInterval(async () => { if (!ENT.p1 || !ENT.p2) return; clearInterval(t); CF_CORE.endAttract(); if (np > 1) await fpsMale(); startFps(np); }, 100);
}
/* ---------- ガチとんとんの2人対戦：顔写真を入れて戦う（2026-12-16 利用者） ----------
   2人対戦は男性素体が既定。「2人対戦」を押したら顔写真の画面（下半分＝1P、上半分＝2P で180度回す。対戦台と同じ向き）で交互に撮ってから戦う。
   ほかの遊び方のキャラ選び（PICK の体・ENT）は変えない：入る前を覚えておき、タイトルへ戻ったら戻す（撮った顔写真は残す） */
let fpsKeep = null;
async function fpsMale() {
  if (!fpsKeep) fpsKeep = { p1: Object.assign({}, PICK.p1), p2: Object.assign({}, PICK.p2), e1: ENT.p1, e2: ENT.p2 };
  for (const k of ['p1', 'p2']) { const e = ENT[k]; if (e && e.sample && e.kind === 'male' && e.face === (PICK[k].face || null) && e.style === PICK[k].style) continue; PICK[k].kind = 'male'; await pickSample(k); }
}
function fpsRestore() {
  const K = fpsKeep; if (!K) return; fpsKeep = null;
  for (const k of ['p1', 'p2']) { PICK[k].kind = K[k].kind; savePick(k); }
  ENT.p1 = K.e1; ENT.p2 = K.e2;
  for (const k of ['p1', 'p2']) { const e = ENT[k]; if (!e || (e.sample && e.kind !== PICK[k].kind) || (e.sample && e.kind === 'male' && e.face !== (PICK[k].face || null))) pickSample(k).then(drawTitle); } // 入る前が男性素体で、顔写真を撮り直したときは作り直す
}
{ const t0 = SCREENS.title; SCREENS.title = async function () { fpsRestore(); return t0(); }; }
function drawFace2() {
  const need = !PICK.p1.face ? 'p1' : !PICK.p2.face ? 'p2' : '';
  for (const k of ['p1', 'p2']) { const el = $('f2' + k), f = PICK[k].face, img = el.querySelector('img');
    img.src = f || ''; img.style.display = f ? '' : 'none'; el.querySelector('.nof').style.display = f ? 'none' : '';
    el.classList.toggle('turn', need === k); el.querySelector('.st').textContent = need === k ? 'あなたの番です' : f ? '準備OK（撮り直せます）' : 'このあと撮ります'; }
  $('f2msg').innerHTML = need === 'p1' ? '<b>交互に写真を撮ってください</b><small>まず 1P（手前の人）から。顔が枠に入るように撮ります</small>' : need === 'p2' ? '<b>次は 2P の番です</b><small>端末を向こうの人に渡すか、向きを変えて撮ってください</small>' : '<b>ふたりとも準備OK！</b><small>この顔で殴り合います</small>';
  $('f2go').disabled = !!need || !ENT.p1 || !ENT.p2; $('f2skip').style.display = need ? '' : 'none';
}
function faceScreen() { screen('face2'); drawFace2(); fpsMale().then(drawFace2); }
['p1', 'p2'].forEach(k => {
  const el = $('f2' + k), [cam, pick] = el.querySelectorAll('input'); // カメラ（スマホは内側のカメラが開く）／写真を選ぶ
  el.querySelector('[data-a="cam"]').onclick = () => cam.click(); el.querySelector('[data-a="pick"]').onclick = () => pick.click();
  for (const i of [cam, pick]) i.onchange = async () => { const f = i.files[0]; i.value = ''; if (f && await faceFromFile(k, f)) { await fpsMale(); drawFace2(); } };
});
$('f2go').onclick = async () => { audio(); await fpsMale(); startFps(2); };
$('f2skip').onclick = async () => { audio(); await fpsMale(); startFps(2); };
$('f2back').onclick = () => { audio(); SCREENS.title(); };
