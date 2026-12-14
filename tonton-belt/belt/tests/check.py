# ベルトスクロール（tonton-belt/belt/）の確認：ライン表示（床の線・足元の丸・輪・行き先）・敵の掴み・空中コンボ・リレー・遊び方の案内・戻るの二度押し・掴みの音と振動・自動で遊んだ結果の再生が一致するか・ページのエラー
# リポジトリ直下で：THREE_DIR=.../node_modules/three/ python3 tonton-belt/belt/tests/check.py
# サーバーは立てず、Playwright がリポジトリのファイルをそのまま返す（CDN に出られない環境用）
import mimetypes, os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
NM = os.environ.get('THREE_DIR', os.path.join(ROOT, 'node_modules/three/'))

JS = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT, W = () => CF_BELT.world;
  function setup(np, kind) { CF_BELT.restart(1); const w = W(); w.quiet = true; BELT.sim.spawn(w, kind || 'thug', 1); const e = w.en.find(x => x.alive), p = w.pl[0];
    w.st.trig = 99; e.entered = true; e.lane = p.lane; e.f.x = p.f.x + .6; e.f.facing = -1; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 999; p.f.facing = 1; return { w, p, e }; }
  const calm = e => { if (!e.grab) { e.ai.st = 'retreat'; e.ai.t = -9999; } };
  const step = (w, e, a, b) => { calm(e); BELT.sim.step(w, w.np === 2 ? [a || 0, b || 0] : [a || 0]); };
  const run = (w, e, n, fn) => { for (let i = 0; i < n; i++) { const r = fn ? fn(i) : [0, 0]; step(w, e, r[0], r[1]); } };
  const grab = (s, e, p) => { e.f.x = p.f.x + .7; e.ai.st = 'attack'; e.ai.t = 5; e.f.startAtk(BELT.MV.e_grab); };
  const doGrab = s => { grab(s, s.e, s.p); for (let i = 0; i < 40 && !s.e.grab; i++) BELT.sim.step(s.w, s.w.np === 2 ? [0, 0] : [0]); return !!s.e.grab; };
  { const s = setup(1); ok('掴みが成立する', doGrab(s) && s.p.f.state === 'thrown'); let t = 0, hp = s.p.f.hp; while (s.e.grab && t < 400) { step(s.w, s.e); t++; } ok('放っておくと投げられる', s.p.f.hp < hp, { frames: t, dmg: hp - s.p.f.hp }); }
  { const s = setup(1); doGrab(s); let t = 0, hp = s.p.f.hp; while (s.e.grab && t < 400) { step(s.w, s.e, t % 8 < 2 ? B.P : 0); t++; } ok('1人：連打で振りほどける', s.p.f.hp === hp && s.p.held === -1, { frames: t, state: s.p.f.state }); }
  { const s = setup(1); doGrab(s); let t = 0, hp = s.p.f.hp; while (s.e.grab && t < 400) { step(s.w, s.e, t % 30 < 2 ? B.P : 0); t++; } ok('1人：連打が遅いと投げられる（少し延びる）', s.p.f.hp < hp && t > 80, { frames: t }); }
  { const s = setup(1); s.e.f.x = s.p.f.x + .7; s.e.ai.st = 'attack'; s.e.ai.t = 5; s.e.f.startAtk(BELT.MV.e_grab); run(s.w, s.e, 1); for (let i = 0; i < 30; i++) BELT.sim.step(s.w, [i < 4 ? B.U : 0]); ok('ジャンプでかわせる', !s.e.grab && s.p.f.state !== 'thrown'); }
  for (const [btn, name, stops] of [['P', '弱(P)', false], ['S', '強(S)', true]]) { const s = setup(1); s.e.f.x = s.p.f.x + .7; s.e.ai.st = 'attack'; s.e.ai.t = 5; s.e.f.startAtk(BELT.MV.e_grab); const h0 = s.e.f.hp; for (let i = 0; i < 12; i++) BELT.sim.step(s.w, [i === 0 ? B[btn] : 0]); ok('掴みの構えに' + name + (stops ? '：止まる' : '：止まらない'), (s.e.f.state === 'hit') === stops && s.e.f.hp < h0, { st: s.e.f.state }); }
  { CF_BELT.restart(1); }
  return out; }"""
JS2 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT, W = () => CF_BELT.world;
  function setup() { CF_BELT.restart(1); const w = W(); w.quiet = true; BELT.sim.spawn(w, 'thug', 1); const e = w.en.find(x => x.alive), p = w.pl[0], q = w.pl[1];
    w.st.trig = 99; e.entered = true; e.lane = p.lane; if (q) { q.lane = p.lane; q.f.x = p.f.x - .1; q.f.facing = 1; } e.f.x = p.f.x + .7; e.ai.st = 'attack'; e.ai.t = 5; e.f.hp = e.hpMax = 999; p.f.facing = 1; e.f.startAtk(BELT.MV.e_grab);
    for (let i = 0; i < 40 && !e.grab; i++) BELT.sim.step(w, [0, 0]); return { w, p, q, e }; }
  { const s = setup(); const hp = s.p.f.hp, got = !!s.e.grab; let t = 0; while (s.e.grab && t < 400) { const a = t % 6 < 2 ? B.P : 0, b = t >= 100 && t % 20 === 0 ? B.S : 0; BELT.sim.step(s.w, [a, b]); t++; } ok('2人：連打で耐えて、相方が殴ると放す', got && s.p.f.hp === hp && s.e.f.state !== 'bgrab', { frames: t, enemy: s.e.f.state }); }
  { const s = setup(); let t = 0; const hp = s.p.f.hp; while (s.e.grab && t < 400) { BELT.sim.step(s.w, [t % 4 < 2 ? B.P : 0, 0]); t++; } ok('2人：相方が来ないと、連打しても最後は投げられる', s.p.f.hp < hp && t <= 270, { frames: t }); }
  return out; }"""
JS3 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT, W = () => CF_BELT.world;
  function setup() { CF_BELT.restart(1); const w = W(); w.quiet = true; BELT.sim.spawn(w, 'thug', 1); const e = w.en.find(x => x.alive), p = w.pl[0];
    w.st.trig = 99; e.entered = true; e.lane = p.lane; e.f.x = p.f.x + .6; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 999; p.f.facing = 1; return { w, p, e }; }
  const step = (s, a) => { s.e.ai.st = 'retreat'; s.e.ai.t = -9999; BELT.sim.step(s.w, [a || 0]); };
  const until = (s, c, a, n) => { for (let i = 0; i < (n || 60); i++) { step(s, a ? a(i) : 0); if (c()) return true; } return false; };
  const name = s => s.p.f.atk ? s.p.f.atk.def.name : '';
  { const s = setup(); step(s, B.D | B.HS); const up = until(s, () => s.e.f.y > .3, i => B.D); ok('2HSで浮く', up);
    let air = 0; until(s, () => s.e.f.state !== 'hit', () => { air++; return 0; }, 200); ok('浮いた敵が落ちるまでの時間', air > 40, { frames: air, after: s.e.f.state }); ok('空中で受け身を取らずダウンする', s.e.f.state === 'down', s.e.f.state); }
  { const s = setup(); step(s, B.D | B.HS); until(s, () => s.p.f.atk && s.p.f.atk.hitConfirm, () => B.D); const j = until(s, () => s.p.f.state === 'jump', () => B.U, 30); ok('当てたら↑でジャンプ', j);
    until(s, () => false, () => 0, 6); step(s, B.K); const hit = until(s, () => s.e.f.combo >= 2, () => 0, 30); ok('空中で追撃が当たる', hit, { combo: s.e.f.combo, y: +s.e.f.y.toFixed(2) }); }
  { const s = setup(); step(s, B.S); until(s, () => s.p.f.atk && s.p.f.atk.hitConfirm, () => 0); until(s, () => false, () => 0, 3); step(s, B.P); const back = until(s, () => name(s) === '5P', () => 0, 25); ok('S（強）から P（弱）へ戻ってつながる', back, name(s)); until(s, () => s.p.f.atk && s.p.f.atk.hitConfirm, () => 0); step(s, B.S); until(s, () => name(s) === '5S' && s.p.f.atk.hitConfirm, () => 0); step(s, B.P); const a0 = s.p.f.atk; const again = until(s, () => s.p.f.atk && s.p.f.atk !== a0 && name(s) === '5P', () => 0, 12); ok('使った弱い技へは2回戻れない（無限にならない）', !again, name(s)); }
  { const s = setup(); s.e.f.state = 'down'; s.e.f.air = true; s.e.f.y = .6; s.e.f.vy = 2; s.e.f.stun = 30; step(s, B.P); const h = until(s, () => s.e.f.state === 'hit', () => 0, 20); ok('吹き飛んで浮いている敵に追い打ちできる', h, s.e.f.state); }
  return out; }"""
JS4 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; ok('始めに遊び方の案内が出る', !!BELT.hud.card && BELT.hud.card.lines.length >= 4);
  BELT.sim.spawn(w, 'thug', 1); const e = w.en.find(x => x.alive), [p, q] = w.pl; w.st.trig = 99; e.entered = true; e.f.hp = e.hpMax = 999;
  q.lane = p.lane = e.lane; p.f.hp = q.f.hp = 50;
  const pts0 = w.score.pts; let relays = [];
  // 敵を浮かせた状態に保ち、2人が交互に当てる
  const hit = (a) => { e.ai.st = 'retreat'; e.ai.t = -9999; e.f.state = 'hit'; e.f.air = true; e.f.y = .9; e.f.vy = 0; e.f.vx = 0; e.f.stun = 40; e.f.inv = 0; e.f.x = a.f.x + .45; e.lane = a.lane;
    a.f.facing = 1; a.f.state = 'idle'; a.f.atk = null; a.chain = []; w.hitstop = 0;
    BELT.sim.step(w, [0, 0]); for (let i = 0; i < 20; i++) { w.ev.length = 0; const P = i === 0 ? BELT.BIT.P : 0; BELT.sim.step(w, a === p ? [P, 0] : [0, P]); for (const v of w.ev) if (v.t === 'relay') relays.push(v); e.f.y = .9; e.f.vy = 0; if (a.f.atk && a.f.atk.contact) break; } };
  const nrun = k => { for (let i = 0; i < k; i++) { const a = i % 2 ? q : p; a.f.x = w.st.cx; (a === p ? q : p).f.x = w.st.cx - 2; hit(a); } };
  nrun(4);
  ok('交互に当てるとリレーになる', relays.length >= 2 && relays[0].n === 1, relays.map(v => [v.n, v.pts, v.heal]));
  ok('リレーで得点と2人の体力回復', w.score.pts - pts0 >= 600 && p.f.hp > 50 && q.f.hp > 50, { pts: w.score.pts - pts0, hp: [p.f.hp, q.f.hp] });
  return out; }"""
JS5 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; let snd = 0, vib = [];
  const g0 = BELT.sound.grab; BELT.sound.grab = x => { snd++; g0(x); }; Object.defineProperty(navigator, 'vibrate', { configurable: true, value: v => (vib.push(v), true) });
  w.ev.push({ t: 'grab', pi: 0 }); BELT.view.frame(0); BELT.sound.grab = g0;
  ok('掴まれると専用の音と振動', snd === 1 && vib.length === 1, { snd, vib });
  const btn = document.getElementById('backBtn');
  btn.click(); ok('戻る：1回目は戻らない', CF_BELT.active && btn.textContent === 'もう一度で戻る', btn.textContent);
  return out; }"""
JS6 = r"""async () => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const btn = document.getElementById('backBtn');
  await new Promise(r => setTimeout(r, 2900)); ok('戻る：時間がたつと元に戻る', CF_BELT.active && btn.textContent === '‹ 戻る', btn.textContent);
  btn.click(); btn.click(); ok('戻る：続けて2回でタイトルへ', !CF_BELT.active && btn.textContent === '‹ 戻る' && !btn.style.background, document.body.className);
  return out; }"""
MUSIC = r"""async () => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const wait = ms => new Promise(r => setTimeout(r, ms)), M = CF_BELT.music, playing = () => !!M.el && !M.el.paused;
  const until = async c => { for (let i = 0; i < 60 && !c(); i++) await wait(250); return c(); };
  CF_BELT.restart(1); CF_CORE.audio(); if (CF_BELT.paused) CF_BELT.pause();
  ok('ベルトでBGMが鳴る', await until(() => playing() && M.el.currentTime > .2), M.el && { t: +M.el.currentTime.toFixed(2), len: Math.round(M.el.duration), loop: M.el.loop });
  CF_BELT.pause(); ok('ポーズでBGMが止まる', await until(() => !playing())); CF_BELT.pause(); ok('再開でまた鳴る', await until(playing));
  localStorage.setItem('crimeFight.bgm', '0'); ok('BGM OFF の設定に従う', await until(() => !playing())); localStorage.removeItem('crimeFight.bgm'); await until(playing);
  CF_BELT.back(); CF_BELT.back(); ok('タイトルへ戻るとBGMが止まる', !CF_BELT.active && !playing());
  return out; }"""
EXTRA2 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  function setup() { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; BELT.sim.spawn(w, 'thug', 1); BELT.sim.spawn(w, 'thug', -1); const es = w.en.filter(x => x.alive); w.st.trig = 99;
    es.forEach((e, i) => { e.entered = true; e.f.x = w.st.cx + (i ? -1.5 : 1.5); e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 100; }); return { w, es }; }
  const go = (w, es, a, b) => { es.forEach(e => { e.ai.st = 'retreat'; e.ai.t = -9999; }); BELT.sim.step(w, [a || 0, b || 0]); };
  { const { w, es } = setup(); const hp = w.pl.map(p => p.f.hp); go(w, es, B.SP, 0); for (let i = 0; i < 10; i++) go(w, es); go(w, es, 0, B.SP); go(w, es);
    ok('2人で必殺→合体技', es.every(e => e.f.hp === 70) && w.pl.every((p, i) => p.f.hp === hp[i] - 12), { en: es.map(e => e.f.hp), pl: w.pl.map(p => p.f.hp) }); }
  { const { w, es } = setup(); go(w, es, B.SP, 0); for (let i = 0; i < 50; i++) go(w, es); go(w, es, 0, B.SP); go(w, es); ok('押すのがずれると出ない', es.every(e => e.f.hp === 100)); }
  return out; }"""
EXTRA1 = r"""async () => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; BELT.sim.spawn(w, 'boss', 1); const e = w.st.boss, p = w.pl[0]; w.st.trig = 99; e.entered = true; e.f.x = p.f.x + 1.6; e.lane = p.lane; const spd = e.f.ST.spd;
    e.f.hp = e.hpMax * .49; BELT.sim.step(w, [0]); ok('ボス：体力が半分で怒る（速くなり仲間を呼ぶ）', e.rage && e.f.ST.spd > spd && w.st.queue.length === 2, { q: w.st.queue.length });
    const quake = jump => { w.st.queue.length = 0; p.f.state = 'idle'; p.f.y = 0; p.f.vy = 0; p.f.inv = 0; p.f.hp = 100; p.f.atk = null; w.hitstop = 0; e.f.x = p.f.x + 1.4; e.lane = (p.lane + 1) % 3; e.f.atk = null; e.f.state = 'idle'; e.f.inv = 0; e.f.facing = -1; e.f.startAtk(BELT.MV.b_quake); e.ai.st = 'attack'; e.ai.t = 5;
      for (let i = 0; i < 70; i++) BELT.sim.step(w, [jump && i >= 34 && i < 38 ? BELT.BIT.U : 0]); return 100 - p.f.hp; };
    const a = quake(false); const b = quake(true); ok('地ならし：別ラインでも当たる', a > 0, { dmg: a }); ok('地ならし：跳べばよける', b === 0, { dmg: b }); }
  // 浮いたまま倒れる → とどめの演出（ボスと、区切りの最後の1体）
  const kill = (kind) => { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; BELT.sim.spawn(w, kind, 1); const e = w.en.find(x => x.alive); w.st.trig = 99; e.entered = true; e.f.x = w.st.cx + .5;
    w.st.lock = { x: w.st.cx, f: w.frame }; w.st.act = { tr: { lock: true, boss: kind === 'boss', waves: [{}] }, wave: 1, started: true };
    e.f.hp = 0; e.f.state = 'ko'; e.f.air = true; e.f.y = .8; e.f.vy = 2; w.ev.length = 0; BELT.sim.step(w, [0]); const got = w.ev.find(v => v.t === 'finish'); BELT.view.frame(0); return { w, e, got }; };
  { const r = kill('thug'); ok('区切りの最後の1体でとどめの演出', !!r.got && !r.got.boss && BELT.view.slow); }
  { const r = kill('boss'); ok('ボスのとどめで寄ってゆっくりになる', !!r.got && r.got.boss && BELT.view.slow); BELT.view.frame(.5); const z = CF_CORE.cam.zoom; BELT.view.frame(3); ok('演出のあと元の画面に戻る', z > 1.2 && !BELT.view.slow && CF_CORE.cam.zoom === 1, { z: +z.toFixed(2) });
    for (let i = 0; i < 200; i++) BELT.sim.step(r.w, [0]); ok('浮いて倒れたボスも撃破点が入り、床まで落ちる', r.w.st.clear && r.w.score.kills === 1 && r.w.score.pts >= 5000 && r.e.f.y < .01, { kills: r.w.score.kills, pts: r.w.score.pts, y: +r.e.f.y.toFixed(2) }); }
  { localStorage.removeItem('crimeFight.beltBest'); CF_BELT.restart(1); const w = CF_BELT.world; w.st.clear = true; w.score.pts = 12345; w.score.frames = 60 * 150; w.score.maxCombo = 20; CF_BELT.showResult();
    const t = document.getElementById('beltMenu').textContent, best = JSON.parse(localStorage.getItem('crimeFight.beltBest'));
    ok('結果にランクと最高得点が出て残る', /ランクS/.test(t) && /更新/.test(t) && best['1'].pts === 12345 && best['1'].rank === 'S', best);
    CF_BELT.restart(1); const v = CF_BELT.world; v.st.over = true; v.score.pts = 10; CF_BELT.showResult(); ok('低い結果では上書きしない', JSON.parse(localStorage.getItem('crimeFight.beltBest'))['1'].pts === 12345);
    localStorage.removeItem('crimeFight.beltBest'); CF_BELT.restart(1); }
  return out; }"""
EXTRA3 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  function setup() { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; BELT.sim.spawn(w, 'thug', 1); const e = w.en.find(x => x.alive), p = w.pl[0];
    w.st.trig = 99; e.entered = true; e.lane = p.lane; e.f.x = p.f.x + .6; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 999; p.f.facing = 1; return { w, p, e }; }
  const calm = s => { s.e.ai.st = 'retreat'; s.e.ai.t = -9999; };
  { const s = setup(); const p0 = s.w.score.pts; s.e.cmax = 12; s.e.f.combo = 0; calm(s); BELT.sim.step(s.w, [0]); ok('12HITのコンボが終わるとボーナス', s.w.score.pts - p0 === 12 * 12 * 6, s.w.score.pts - p0); }
  { const s = setup(); s.e.alive = false; s.e.gone = true; const w = s.w; w.st.lock = { x: w.st.cx, f: w.frame - 600 }; w.st.hurt = false; w.st.act = { tr: { lock: true, waves: [] }, wave: 0, started: true };
    const p0 = w.score.pts; BELT.sim.step(w, [0]); ok('区切りクリアでタイムとノーダメージのボーナス', w.score.pts - p0 === 20 * 50 + 3000 && !w.st.lock, w.score.pts - p0); }
  const hitWith = hp => { const s = setup(); s.p.f.hp = hp; calm(s); BELT.sim.step(s.w, [B.S]); for (let i = 0; i < 20; i++) { calm(s); BELT.sim.step(s.w, [0]); } return 999 - s.e.f.hp; };
  { const a = hitWith(100), b = hitWith(20); ok('ピンチ（体力25以下）で攻撃力アップ', b > a, { normal: a, pinch: b }); }
  { CF_BELT.restart(3); const w = CF_BELT.world; for (let i = 0; i < 20000 && !w.st.over; i++) BELT.sim.step(w, [i % 240 < 120 ? B.R : 0]); CF_BELT.bot(true); // 歩くだけで、やられるまで
    const over = w.st.over; CF_BELT.cont(); ok('コンティニューで復活（体力満タン）', over && !w.st.over && !w.pl[0].down && w.pl[0].f.hp === 100 && w.score.cont === 1, { over, hp: w.pl[0].f.hp });
    for (let i = 0; i < 600; i++) BELT.sim.step(w, BELT.controls.sample(w)); CF_BELT.bot(false); ok('コンティニューを挟んでも再生が一致', CF_BELT.verify().ok); }
  { localStorage.removeItem('crimeFight.beltMedals'); localStorage.removeItem('crimeFight.beltBest'); CF_BELT.restart(1); const w = CF_BELT.world; w.st.clear = true; w.score.pts = 5000; w.score.maxCombo = 31; w.score.frames = 60 * 200; CF_BELT.showResult();
    const t = document.getElementById('beltMenu').textContent, md = JSON.parse(localStorage.getItem('crimeFight.beltMedals') || '{}'), best = JSON.parse(localStorage.getItem('crimeFight.beltBest'));
    ok('メダルが出て残る', /メダル：/.test(t) && md['30HIT'] && md['ノーダウン'] && !md['スピード'], Object.keys(md)); ok('自己ベストの一覧', best['1'].top.length === 1 && /自己ベスト/.test(t));
    localStorage.removeItem('crimeFight.beltMedals'); localStorage.removeItem('crimeFight.beltBest'); CF_BELT.restart(1); }
  return out; }"""
CPU = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  CF_BELT.restart(2); const w = CF_BELT.world; ok('CPUの相棒：2人で始まり、画面は1つ', CF_BELT.cpu && w.pl.length === 2 && w.cpu && !document.body.classList.contains('belt2'));
  CF_BELT.bot(true); let moved = 0; const x0 = w.pl[1].f.x;
  for (let i = 0; i < 60 * 300 && !w.st.clear && !w.st.over; i++) BELT.sim.step(w, (() => { const b = BELT.controls.sample(w); b[1] = undefined; return b; })().map((v, k) => v === undefined ? 0 : v));
  CF_BELT.bot(false); ok('（参考）自動プレイの結果', true, { clear: w.st.clear, over: w.st.over, kills: w.score.kills });
  CF_BELT.restart(4); const v = CF_BELT.world; v.quiet = true; v.pl[0].f.x += 0; for (let i = 0; i < 1200; i++) { BELT.sim.step(v, [0, 0].map((z, k) => k === 0 ? 0 : 0)); }
  ok('ページ側の入力で CPU が動く（2P の入力が空でない）', (() => { CF_BELT.restart(5); const u = CF_BELT.world; let n = 0; for (let i = 0; i < 400; i++) { const b = CF_BELT.inputs(); if (b[1]) n++; BELT.sim.step(u, b); } return n > 20; })());
  return out; }"""
HEAVY = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  function setup(kind, n) { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; w.st.trig = 99; w.items.length = 0; const p = w.pl[0]; p.f.facing = 1;
    const es = []; for (let i = 0; i < (n || 1); i++) { BELT.sim.spawn(w, 'thug', 1); }
    w.en.filter(x => x.alive).forEach((e, i) => { e.entered = true; e.lane = p.lane; e.f.x = p.f.x + (i === 1 ? -.8 : .8); e.f.facing = i === 1 ? 1 : -1; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 999; es.push(e); });
    if (kind) { const it = BELT.world.newItem(w, kind, p.f.x, p.lane); w.items.push(it); BELT.sim.step(w, [B.P]); BELT.sim.step(w, [0]); }
    return { w, p, es }; }
  const calm = s => s.es.forEach(e => { e.ai.st = 'retreat'; e.ai.t = -9999; });
  const run = (s, n, fn) => { for (let i = 0; i < n; i++) { calm(s); BELT.sim.step(s.w, [fn ? fn(i) : 0]); } };
  const kinds = ['bigChair', 'pillar', 'bench', 'roadSign', 'locker', 'drum', 'lumber'];
  { const got = kinds.map(k => { const s = setup(k); return s.p.hold && s.p.hold.kind === k; }); ok('でかい物を7種類とも拾える', got.every(Boolean), got); }
  for (const k of ['drum', 'lumber']) { const s = setup(k); const e = s.es[0]; run(s, 1, () => B.P); run(s, 70); const hit = 999 - e.f.hp >= 10 && s.p.hold && s.w.proj.length === 0; let n = 0; while (s.p.hold && n < 20) { e.f.x = s.p.f.x + .8; e.lane = s.p.lane; e.f.state = 'idle'; run(s, 1, () => B.P); run(s, 70); n++; } ok(BELT.ITEMS[k].name + '：投げずに殴り、何回か当てると壊れる', hit && !s.p.hold, { swings: n + 1 }); }
  { const s = setup('bench'); const e = s.es[0]; const x0 = e.f.x; run(s, 1, () => B.P); run(s, 70); ok('ぶん回しで敵が吹き飛ぶ（ガードも崩す）', 999 - e.f.hp >= 14 && Math.abs(e.f.x - x0) > .8, { dmg: 999 - e.f.hp, dx: +(e.f.x - x0).toFixed(2) }); }
  { const s = setup('pillar'); const e = s.es[0]; const seen = []; for (let i = 0; i < 120; i++) { calm(s); e.f.x = s.p.f.x + .8; e.f.y = Math.min(e.f.y, .6); BELT.sim.step(s.w, [i % 6 === 0 ? B.P : 0]); const a = s.p.f.atk; if (a && !seen.includes(a.def.name)) seen.push(a.def.name); }
    ok('攻撃を続けて3段（ぶん回し→振り戻し→叩きつけ）', ['ぶん回し', '振り戻し', '叩きつけ'].every(n => seen.includes(n)), seen); }
  { const s = setup('locker', 2); const [a, b] = s.es; const other = (s.p.lane + 1) % 3; a.lane = other; const d0 = s.p.hold.dur; run(s, 1, () => B.SP); run(s, 60);
    ok('必殺で大回転：前・後ろ・別のラインにも当たる', a.f.hp < 999 && b.f.hp < 999, { front: 999 - a.f.hp, back: 999 - b.f.hp }); ok('大回転は耐久を2つ使う', s.p.hold === null || s.p.hold.dur === d0 - 2, s.p.hold && s.p.hold.dur); }
  { const s = setup('roadSign'); const e = s.es[0]; e.f.x = s.p.f.x + 2.5; run(s, 1, () => B.D | B.P); run(s, 90); ok('↓＋攻撃で投げる', !s.p.hold && e.f.hp < 999, { dmg: 999 - e.f.hp }); }
  { const walk = k => { const s = setup(k, 0); const x = s.p.f.x; run(s, 40, () => B.R); return s.p.f.x - x; }; const a = walk(null), b = walk('bench'); ok('でかい物を持つと歩きが遅い', b < a * .85 && b > 0, { empty: +a.toFixed(2), bench: +b.toFixed(2) }); }
  { const s = setup('bigChair'); const e = s.es[0]; e.ai.st = 'attack'; e.ai.t = 5; e.f.facing = -1; e.f.startAtk(BELT.MV.e_heavy); for (let i = 0; i < 60; i++) BELT.sim.step(s.w, [0]); ok('倒されると落とし、また拾える', !s.p.hold && s.w.items.some(x => x.kind === 'bigChair'), { st: s.p.f.state }); }
  { const s = setup('golf'); const e = s.es[0]; const seen = []; for (let i = 0; i < 60; i++) { calm(s); BELT.sim.step(s.w, [i % 5 === 0 ? B.P : 0]); const a = s.p.f.atk; if (a && !seen.includes(a.def.name)) seen.push(a.def.name); }
    ok('武器は当てたあともう一度攻撃で振り上げ（2段目）', seen.includes('ゴルフクラブ・振り上げ'), seen); }
  { const got = ['golf', 'umbrella', 'chain', 'pot'].map(k => { const s = setup(k); return !!s.p.hold; }); ok('新しい武器（ゴルフ・傘・鎖・植木鉢）', got.every(Boolean), got); }
  CF_BELT.restart(1); return out; }"""
STAGE2 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  CF_BELT.restart(1); { const w = CF_BELT.world; w.st.clear = true; w.score.pts = 7777; w.pl[0].f.hp = 33; CF_BELT.next(); const v = CF_BELT.world;
    ok('クリア後に次のステージへ（点と体力を持ち越す）', CF_BELT.stageNo === 1 && v.stage.name === '港の倉庫' && v.score.pts === 7777 && v.pl[0].f.hp === 40, { st: CF_BELT.stageNo, pts: v.score.pts, hp: v.pl[0].f.hp }); }
  const one = (kind) => { CF_BELT.goStage(1, 2); const w = CF_BELT.world; w.quiet = false; w.st.trig = 99; BELT.sim.spawn(w, kind, 1); const e = w.en.find(x => x.alive); e.entered = true; e.lane = w.pl[0].lane; return { w, e, p: w.pl[0] }; };
  { const ks = ['knife', 'charger', 'boss2'].map(k => { const s = one(k); return s.e.kind === k && s.e.alive && (k !== 'boss2' || s.w.st.boss === s.e); }); ok('新しい敵（ナイフ使い・突進男・組長）が出る', ks.every(Boolean), ks); }
  { const s = one('charger'); s.w.items.length = 0; /* 近くの角材を拾いに行かないように */ s.e.f.x = s.p.f.x + 3; s.e.f.facing = -1; let rush = false; for (let i = 0; i < 900 && !rush; i++) { BELT.sim.step(s.w, [0]); if (s.e.f.atk && s.e.f.atk.def.name === '突進') rush = true; } ok('突進男が遠くから突進してくる', rush); }
  { const s = one('thug'); s.e.f.x = s.p.f.x + 3.6; s.p.f.x -= 0; s.w.items.push(BELT.world.newItem(s.w, 'pipe', s.p.f.x + 2.8, s.e.lane)); let got = false;
    for (let i = 0; i < 300 && !got; i++) { BELT.sim.step(s.w, [0]); if (s.e.hold) got = true; } ok('敵が落ちている武器を拾う', got);
    let used = false; for (let i = 0; i < 900 && !used; i++) { BELT.sim.step(s.w, [0]); if (s.e.f.atk && s.e.f.atk.def.name.startsWith('鉄パイプ')) used = true; } ok('拾った武器で殴ってくる', used);
    s.e.f.hp = 1; s.e.f.inv = 0; s.e.f.x = s.p.f.x + .6; s.e.lane = s.p.lane; s.e.ai.st = 'retreat'; s.e.ai.t = -9999; s.p.f.facing = 1; s.p.f.state = 'idle'; s.p.f.atk = null; for (let i = 0; i < 60; i++) { BELT.sim.step(s.w, [i % 8 === 0 ? B.S : 0]); }
    ok('倒すと武器を落とす', !s.e.hold && s.w.items.some(i => i.kind === 'pipe'), { st: s.e.f.state }); }
  { const dm = d => { localStorage.setItem('crimeFight.beltDiff', String(d)); const s = one('thug'); s.e.f.x = s.p.f.x + .7; s.e.f.facing = -1; s.e.ai.st = 'attack'; s.e.ai.t = 5; s.e.f.startAtk(BELT.MV.e_swing); s.p.f.facing = 1;
      for (let i = 0; i < 60; i++) { s.e.ai.st = 'attack'; BELT.sim.step(s.w, [0]); } return 100 - s.p.f.hp; };
    const r = [0, 1, 2].map(dm); localStorage.removeItem('crimeFight.beltDiff'); ok('難しさで受けるダメージが変わる', r[0] < r[1] && r[1] < r[2], r); }
  { CF_BELT.goStage(1, 3); const w = CF_BELT.world; CF_BELT.bot(true); for (let i = 0; i < 60 * 240 && !w.st.clear && !w.st.over; i++) BELT.sim.step(w, CF_BELT.inputs()); CF_BELT.bot(false);
    ok('（参考）ステージ2を自動で遊んだ結果', true, { clear: w.st.clear, over: w.st.over, kills: w.score.kills, x: Math.round(w.st.cx) }); ok('ステージ2も再生が一致', CF_BELT.verify().ok); }
  CF_BELT.restart(1); return out; }"""
STAGE3 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  // 全ステージのデータの整合：置いてある物・出てくる敵・敵の技・アイテムの技と当たりがそろっている
  { const bad = [];
    for (const st of BELT.STAGES) for (const sec of st.sections) {
      for (const pr of sec.props) { if (!BELT.PROPS[pr.kind]) bad.push(st.name + ' 壊せる物 ' + pr.kind); if (pr.drop && !BELT.ITEMS[pr.drop]) bad.push(st.name + ' 落とす物 ' + pr.drop); }
      for (const it of sec.items) if (!BELT.ITEMS[it.kind]) bad.push(st.name + ' アイテム ' + it.kind);
      for (const tr of sec.triggers) for (const wv of tr.waves) if (!BELT.ENEMIES[wv.e]) bad.push(st.name + ' 敵 ' + wv.e);
    }
    for (const k in BELT.ENEMIES) { const D = BELT.ENEMIES[k]; for (const m of D.moves.concat(D.small || [], D.hurl ? [D.hurl] : [])) if (!BELT.MV[m]) bad.push('敵 ' + k + ' の技 ' + m); }
    for (const k in BELT.ITEMS) { const I = BELT.ITEMS[k]; if (I.move && !BELT.MV[I.move]) bad.push('アイテム ' + k + ' の技'); if (I.hit && !BELT.PROJ_HITS[I.hit]) bad.push('アイテム ' + k + ' の当たり'); }
    ok('全ステージのデータがそろっている（敵・技・アイテム・壊せる物）', bad.length === 0, bad); }
  CF_BELT.goStage(2, 5); { const w = CF_BELT.world; ok('ステージ3「廃工場」が始まる（区画3つ）', BELT.STAGES.length === 4 && CF_BELT.stageNo === 2 && w.stage.name === '廃工場' && w.stage.sections.length === 3, { n: BELT.STAGES.length, name: w.stage.name }); }
  const one = (kind) => { CF_BELT.goStage(2, 2); const w = CF_BELT.world; w.quiet = false; w.st.trig = 99; w.items.length = 0; BELT.sim.spawn(w, kind, 1); const e = w.en.find(x => x.alive); e.entered = true; e.lane = w.pl[0].lane; return { w, e, p: w.pl[0] }; };
  { const ks = ['welder', 'rigger', 'boss3'].map(k => { const s = one(k); return s.e.kind === k && s.e.alive && (k !== 'boss3' || s.w.st.boss === s.e); }); ok('新しい敵（溶接工・とび職・工場長）が出る', ks.every(Boolean), ks); }
  { const s = one('welder'); s.e.f.x = s.p.f.x + .7; s.e.f.facing = -1; s.p.f.facing = 1; s.p.f.hp = 100; s.e.ai.st = 'attack'; s.e.ai.t = 5; s.e.f.startAtk(BELT.MV.e_torch);
    let last = s.p.f.hp, hits = 0; for (let i = 0; i < 90; i++) { s.e.ai.st = 'attack'; BELT.sim.step(s.w, [0]); if (s.p.f.hp < last - .01) hits++; last = s.p.f.hp; }
    ok('溶接工のバーナーは複数回あぶる（2ヒット以上）', hits >= 2 && s.p.f.hp < 100, { hits, dmg: +(100 - s.p.f.hp).toFixed(1) }); }
  { const run = (jump) => { const s = one('rigger'); s.e.f.x = s.p.f.x + .8; s.e.f.facing = -1; s.p.f.facing = 1; s.p.f.hp = 100; s.e.ai.st = 'attack'; s.e.ai.t = 5; s.e.f.startAtk(BELT.MV.e_sweep);
      for (let i = 0; i < 70; i++) { s.e.ai.st = 'attack'; BELT.sim.step(s.w, [jump && i >= 8 && i < 12 ? B.U : 0]); } return 100 - s.p.f.hp; };
    const a = run(false), b = run(true); ok('とび職の足払い：立っていると当たり、跳べばよけられる', a > 0 && b === 0, { stand: +a.toFixed(1), jump: +b.toFixed(1) }); }
  { const s = one('boss3'); const e = s.e, q = s.p, seen = new Set(); q.f.hp = 99999;
    for (let t = 0; t < 40; t++) { // 近くに置いて、近接の技を何回か出させる（遠いと突進が多く、近接の技が出る前に飛ばされるため）
      e.f.atk = null; e.f.state = 'idle'; e.f.stun = 0; e.f.x = q.f.x + .9; e.f.facing = -1; e.lane = q.lane; e.ai.st = 'approach'; e.ai.cool = 0; e.ai.t = 0; e.ai.plan = null; q.f.state = 'idle'; q.f.atk = null; q.f.stun = 0; q.f.x = Math.min(q.f.x, 6); q.f.hp = 99999; s.w.hitstop = 0;
      for (let i = 0; i < 20; i++) { BELT.sim.step(s.w, [0]); if (e.f.atk) { seen.add(e.f.atk.def.name); break; } } }
    ok('工場長が近くで蒸気噴射と叩きつけを使う', seen.has('ボスの蒸気噴射') && seen.has('ボスの叩きつけ'), [...seen]); }
  { const s = one('boss3'); const e = s.e, q = s.p; q.f.hp = 100; q.lane = 2; e.lane = 0; e.f.x = q.f.x + .9; e.f.facing = -1; q.f.facing = 1; e.ai.st = 'attack'; e.ai.t = 5; e.f.startAtk(BELT.MV.b_steam);
    for (let i = 0; i < 80; i++) { e.ai.st = 'attack'; BELT.sim.step(s.w, [0]); }
    ok('蒸気噴射は別のラインにも届く（全ライン）', q.f.hp < 100, { hp: +q.f.hp.toFixed(1) }); }
  { CF_BELT.goStage(2, 2); const w = CF_BELT.world; w.st.trig = 99; w.items.length = 0; const p = w.pl[0];
    const pick = kind => { p.hold = null; p.f.state = 'idle'; p.f.atk = null; w.items.length = 0; w.items.push(BELT.world.newItem(w, kind, p.f.x, p.lane)); for (let i = 0; i < 30 && !p.hold; i++) BELT.sim.step(w, [i === 0 ? BELT.BIT.P : 0]); for (let i = 0; i < 3; i++) BELT.sim.step(w, [0]); return p.hold && p.hold.kind; };
    ok('レンチを拾える', pick('wrench') === 'wrench');
    { let name = ''; for (let i = 0; i < 40; i++) { BELT.sim.step(w, [i === 0 ? B.P : 0]); if (p.f.atk) name = p.f.atk.def.name; } ok('レンチで殴る（技はレンチ）', name.startsWith('レンチ'), name); }
    ok('ガスボンベはでかい物として持てる', pick('cylinder') === 'cylinder' && BELT.sim.isHeavy(p)); }
  { CF_BELT.goStage(2, 2); const w = CF_BELT.world; w.st.clear = true; CF_BELT.showResult(); const t = document.body.innerText; ok('ステージ3クリアでメダル「廃工場」', /メダル：.*廃工場/.test(t) && /ステージ3 クリア/.test(t), (t.match(/メダル：.*/) || [''])[0]); }
  { localStorage.setItem('crimeFight.beltStage', '2'); if (CF_BELT.paused) CF_BELT.pause(); CF_BELT.restart(1); CF_BELT.pause(); const t = document.body.innerText; CF_BELT.pause(); ok('ステージ3をクリアするとポーズに「ステージ3から」が出る', t.includes('ステージ3から') && t.includes('ステージ2から'));
    localStorage.removeItem('crimeFight.beltStage'); }
  { CF_BELT.goStage(2, 3); const w = CF_BELT.world; CF_BELT.bot(true); for (let i = 0; i < 60 * 300 && !w.st.clear && !w.st.over; i++) BELT.sim.step(w, CF_BELT.inputs()); CF_BELT.bot(false);
    ok('（参考）ステージ3を自動で遊んだ結果', true, { clear: w.st.clear, over: w.st.over, kills: w.score.kills, x: Math.round(w.st.cx), monitors: w.props.filter(p => p.broken && p.kind === 'monitor').length }); ok('ステージ3も再生が一致', CF_BELT.verify().ok); }
  CF_BELT.restart(1); return out; }"""
HAZ = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT, calm = e => { e.ai.st = 'retreat'; e.ai.t = -9999; };
  const stage = n => { CF_BELT.goStage(n, 2); const w = CF_BELT.world; w.quiet = false; w.st.trig = 99; w.items.length = 0; return w; };
  const mk = (w, kind, x, lane) => { const before = new Set(w.en.filter(q => q.alive)); BELT.sim.spawn(w, kind, 1); const e = w.en.find(q => q.alive && !before.has(q)); e.entered = true; e.lane = lane; e.f.x = x; e.f.facing = -1; e.f.hp = e.hpMax = 300; calm(e); return e; };
  // 樽を殴って壊す：プレイヤーを樽の左に置き、壊れるまで弱攻撃。壊れたあとは pins を外して爆発（とその余波）を進める
  const smash = (w, b, pins, after) => { const p = w.pl[0]; p.lane = b.lane; p.f.x = b.x - .6; p.f.facing = 1; w.st.cx = b.x + 1;
    let i = 0; for (; i < 120 && !b.broken; i++) { for (const [e, x] of pins) { calm(e); e.f.x = x; } BELT.sim.step(w, [i % 6 === 0 ? B.P : 0]); }
    for (let k = 0; k < (after || 50); k++) { for (const [e] of pins) calm(e); BELT.sim.step(w, [0]); } return i; };
  // データの確認：仕掛けの形
  { const bad = []; for (const st of BELT.STAGES) for (const sec of st.sections) for (const h of sec.hazards || []) {
      if (h.kind === 'conveyor') { if (!(h.x0 < h.x1 && (h.dir === 1 || h.dir === -1) && h.speed > 0 && h.lane >= 0 && h.lane <= 2)) bad.push(st.name + ' conveyor'); }
      else if (h.kind === 'fire') { if (!(h.period > h.warn + h.on && h.on > 0 && h.lane >= 0 && h.lane <= 2 && h.x > sec.x0 && h.x < sec.x1)) bad.push(st.name + ' fire ' + h.x); }
      else if (h.kind === 'rider') { if (!(h.speed > 0 && (h.dir === 1 || h.dir === -1) && h.lane >= 0 && h.lane <= 2 && h.period > h.warn + BELT.riderRun(h) && h.warn > 0)) bad.push(st.name + ' rider ' + h.lane); }
      else if (h.kind === 'drop') { if (!(h.period > h.warn && h.warn > 0 && h.lane >= 0 && h.lane <= 2 && h.x > sec.x0 && h.x < sec.x1)) bad.push(st.name + ' drop ' + h.x); }
      else bad.push(st.name + ' 不明 ' + h.kind); }
    for (const st of BELT.STAGES) for (const sec of st.sections) for (const pr of sec.props) if (pr.kind === 'barrel' && (pr.x <= sec.x0 || pr.x >= sec.x1)) bad.push(st.name + ' 樽の位置 ' + pr.x);
    ok('仕掛けのデータの形（コンベア・炎の柱・樽の位置）', bad.length === 0, bad); }
  // 爆発樽：近い敵と殴った本人に当たり、遠い敵・離れたラインの敵には当たらない。近くの窓（モニター）も割れる
  { const w = stage(2), b = w.props.find(q => q.kind === 'barrel' && q.x === 21.0), mon = w.props.find(q => q.kind === 'monitor' && q.x === 22.0), p = w.pl[0];
    const near = mk(w, 'thug', 22.0, 2), far = mk(w, 'thug', 24.4, 2), lane0 = mk(w, 'thug', 21.5, 0);
    const hp = [near, far, lane0].map(e => e.f.hp), php = p.f.hp;
    smash(w, b, [[near, 22.0], [far, 24.4], [lane0, 21.5]], 50);
    ok('爆発樽：近い敵に当たる／遠い敵・別ラインの敵は無事', b.broken && near.f.hp < hp[0] && far.f.hp === hp[1] && lane0.f.hp === hp[2], { near: hp[0] - near.f.hp, far: hp[1] - far.f.hp, lane0: hp[2] - lane0.f.hp });
    ok('爆発は殴った本人にも当たる（巻き込み）', p.f.hp < php, { dmg: +(php - p.f.hp).toFixed(1) });
    ok('爆発で近くのモニターが割れる', mon.broken && w.score.glass >= 1);
    ok('爆発の予約は消える（連鎖なし）', w.blasts.length === 0 && w.score.chainMax === 1, { chain: w.score.chainMax }); }
  // 連鎖：3つ並んだ樽（ステージ3）を1つ壊すと全部爆発する
  { const w = stage(2), bs = w.props.filter(q => q.kind === 'barrel' && q.x >= 13 && q.x <= 15), p = w.pl[0]; smash(w, bs.find(q => q.x === 13.0), [], 70);
    ok('樽が連鎖して3つとも爆発する', bs.length === 3 && bs.every(q => q.broken) && w.score.chainMax === 3 && w.blasts.length === 0, { n: bs.length, chain: w.score.chainMax }); }
  // 敵を爆発で倒す：K.O. ボーナスとカウント
  { const w = stage(2), b = w.props.find(q => q.kind === 'barrel' && q.x === 21.0), e = mk(w, 'thug', 22.0, 2); e.f.hp = e.hpMax = 5; const pts0 = w.score.pts;
    smash(w, b, [[e, 22.0]], 80); ok('爆発で敵を倒すと数えられてボーナスが入る', e.f.state === 'ko' && w.score.haz === 1 && w.score.pts - pts0 >= BELT.TUNING.haz.bonusKO, { st: e.f.state, haz: w.score.haz, pts: w.score.pts - pts0 }); }
  // ボスは爆発でひるまない（ダメージだけ）
  { const w = stage(2), b = w.props.find(q => q.kind === 'barrel' && q.x === 21.0), e = mk(w, 'boss3', 22.0, 2); const hp0 = e.f.hp; e.f.facing = -1;
    smash(w, b, [[e, 22.0]], 4); ok('ボスは爆発でのけぞらず、ダメージは半分', e.f.hp < hp0 && e.f.state !== 'down' && hp0 - e.f.hp < 24, { dmg: +(hp0 - e.f.hp).toFixed(1), st: e.f.state }); }
  // 炎の柱：燃え始めに同じラインの足元にいる人だけに当たる。跳んでいれば当たらない
  { const run = (jump) => { const w = stage(2), h = w.hz.find(q => q.kind === 'fire' && q.x === 57.5), p = w.pl[0]; w.st.cx = 60; p.lane = 0; p.f.x = 59.0;
      const e1 = mk(w, 'thug', 57.5, 2), e2 = mk(w, 'thug', 59.0, 2), e3 = mk(w, 'thug', 57.5, 1), e4 = mk(w, 'thug', 57.5, 2); e4.f.y = jump ? .9 : 0; e4.f.air = !!jump; e4.f.vy = 0; if (jump) e4.f.state = 'jump';
      const hp = [e1, e2, e3, e4].map(e => e.f.hp); w.score.frames = h.period - h.on - 1; for (let i = 0; i < 2; i++) { for (const e of [e1, e2, e3, e4]) calm(e); BELT.sim.step(w, [0]); }
      return { e1: hp[0] - e1.f.hp, e2: hp[1] - e2.f.hp, e3: hp[2] - e3.f.hp, e4: hp[3] - e4.f.hp, st: e1.f.state }; };
    const a = run(false), j = run(true); ok('炎の柱：足元の敵に当たり、離れた敵・別ラインの敵は無事', a.e1 > 0 && a.e2 === 0 && a.e3 === 0 && (a.st === 'down' || a.st === 'ko'), a);
    ok('炎の柱：燃え始める前は当たらない／跳んでいれば当たらない', run(false) && (() => { const w = stage(2), h = w.hz.find(q => q.kind === 'fire' && q.x === 57.5); w.st.cx = 60; const e = mk(w, 'thug', 57.5, 2), hp = e.f.hp; w.score.frames = h.period - h.on - 40; for (let i = 0; i < 30; i++) { calm(e); BELT.sim.step(w, [0]); } return e.f.hp === hp; })() && j.e4 === 0 && j.e1 > 0, { jumping: j.e4 }); }
  // 落下物（クレーンの箱・プレス機）：落ちきる瞬間（12歩目）に、同じラインの足元にいる人だけに当たる。落ちきる前（11歩目まで）は当たらない
  { const run = (steps) => { const w = stage(1), h = w.hz.find(q => q.kind === 'drop' && q.x === 8.5), p = w.pl[0]; w.st.cx = 9; p.lane = 0; p.f.x = 6.5;
      const a = mk(w, 'thug', 8.5, 2), b = mk(w, 'thug', 10.0, 2), c = mk(w, 'thug', 8.5, 1), d = mk(w, 'thug', 8.5, 2); d.f.y = 3; d.f.air = true; d.f.vy = 0; d.f.state = 'jump'; const hp = [a, b, c, d].map(e => e.f.hp);
      w.score.frames = h.period - 1 - (h.off || 0) - 12; for (let i = 0; i < steps; i++) { for (const e of [a, b, c, d]) calm(e); BELT.sim.step(w, [0]); }
      return { a: hp[0] - a.f.hp, b: hp[1] - b.f.hp, c: hp[2] - c.f.hp, d: hp[3] - d.f.hp, st: a.f.state }; };
    const before = run(11), hit = run(12);
    ok('落下物：落ちきる前は当たらない', before.a === 0 && before.b === 0 && before.c === 0, before);
    ok('落下物：落ちきる瞬間に真下の敵に当たる（離れた敵・別ライン・跳んでいる敵は無事）', hit.a > 0 && hit.b === 0 && hit.c === 0 && hit.d === 0 && (hit.st === 'down' || hit.st === 'ko'), hit); }
  // ベルトコンベア：同じラインの地面にいる人だけ流れる
  { const run = (lane, air) => { const w = stage(2), p = w.pl[0]; w.st.cx = 32; p.lane = lane; p.f.x = 32.0; p.f.facing = 1; if (air) { p.f.y = 30; p.f.air = true; } const x0 = p.f.x; for (let i = 0; i < 40; i++) BELT.sim.step(w, [0]); return +(p.f.x - x0).toFixed(2); };
    const a = run(2, false), b = run(1, false), c = run(2, true); ok('ベルトコンベア：同じラインの地面で流される（左へ約1.1m／秒。40Fで約0.73m）', a < -.65 && a > -.8, a); ok('別のライン・空中の人は流されない', Math.abs(b) < .05 && Math.abs(c) < .05, { otherLane: b, air: c }); }
  // 仕掛けを入れた世界を最初から再生しても同じ結果（炎・コンベアに乱数を使っていない）
  { const savedHz = BELT.STAGE3.sections[0].hazards; BELT.STAGE3.sections[0].hazards = [{ kind: 'conveyor', x0: 0, x1: 6, lane: 1, dir: 1, speed: 1.0 }, { kind: 'fire', x: 4.0, lane: 1, period: 200, warn: 30, on: 60, off: 0 }];
    try { CF_BELT.goStage(2, 7); const w = CF_BELT.world; const hp0 = w.pl[0].f.hp; for (let i = 0; i < 700; i++) BELT.sim.step(w, [i % 90 < 6 ? BELT.BIT.P : 0]);
      ok('炎・コンベアのある世界で、プレイヤーが炎を受ける', w.pl[0].f.hp < hp0, { hp: +w.pl[0].f.hp.toFixed(1), x: +w.pl[0].f.x.toFixed(2) }); ok('炎・コンベアのある世界も再生が一致', CF_BELT.verify().ok);
    } finally { if (savedHz) BELT.STAGE3.sections[0].hazards = savedHz; else delete BELT.STAGE3.sections[0].hazards; } }
  // 横切る乗り物（バイク）：予告 → 画面の端から走り抜け、通り道（同じライン）にいる人だけを跳ね飛ばす
  { const startRun = (w, h, ahead) => { w.score.frames = h.period - BELT.riderRun(h) - (h.off || 0) - 1 - (ahead || 0); };
    const run = (setup) => { const w = stage(0), h = w.hz.find(q => q.kind === 'rider'), half = BELT.TUNING.screenHalf; w.st.cx = 12; const cx = 12; w.pl[0].lane = 0; w.pl[0].f.x = cx - 3; startRun(w, h);
      const hit = mk(w, 'thug', cx, h.lane), other = mk(w, 'thug', cx, 1), late = mk(w, 'thug', cx - 2.6, h.lane); const hp = [hit, other, late].map(e => e.f.hp), lane = [h.lane, 1, h.lane], xs = [cx, cx, cx - 2.6]; const es = [hit, other, late]; const hx = [hp[0]];
      let stAtHit = '', xAtHit = null; for (let i = 0; i < 110; i++) { es.forEach((e, k) => { e.ai.st = 'retreat'; e.ai.t = -9999; e.ai.laneT = 0; e.lane = lane[k]; if (e.f.hp === hp[k]) e.f.x = xs[k]; }); BELT.sim.step(w, [0]); if (!stAtHit && hit.f.hp < hp[0]) { stAtHit = hit.f.state; xAtHit = hit.f.x; } }
      return { w, h, d: es.map((e, k) => hp[k] - e.f.hp), state: stAtHit, x: hit.f.x, xAtHit }; }; // state は当たった直後の状態（110F後には起き上がっている）
    const r = run(); ok('バイク：通り道の敵に当たり、別ラインの敵は無事。進行方向（左）へ飛ぶ', r.d[0] > 0 && r.d[1] === 0 && r.d[2] > 0 && (r.state === 'down' || r.state === 'ko') && r.x < 12, { hit: r.d[0], other: r.d[1], late: r.d[2], st: r.state, x: +r.x.toFixed(1) });
    { const w = stage(0), h = w.hz.find(q => q.kind === 'rider'); w.st.cx = 12; const p = w.pl[0]; p.lane = h.lane; p.f.x = 12; p.f.hp = 100; startRun(w, h); for (let i = 0; i < 100; i++) BELT.sim.step(w, [0]);
      ok('バイク：味方も同じラインにいれば当たる', p.f.hp < 100, { dmg: +(100 - p.f.hp).toFixed(1) }); }
    { const w = stage(0), h = w.hz.find(q => q.kind === 'rider'); w.st.cx = 12; w.pl[0].lane = 0; w.pl[0].f.x = 9; startRun(w, h, 130); w.ev.length = 0; let warn = 0, go = 0; for (let i = 0; i < 300; i++) { BELT.sim.step(w, [0]); } for (const e of w.ev) { if (e.t === 'riderWarn') warn++; if (e.t === 'riderGo') go++; }
      ok('バイク：走る前に予告が1回、走り出しが1回', warn === 1 && go === 1, { warn, go }); }
    { const w = stage(2), h = w.hz.find(q => q.kind === 'rider'); w.st.cx = 30; const e = mk(w, 'thug', 30, h.lane), hp = e.f.hp; startRun(w, h); for (let i = 0; i < 120; i++) { e.ai.st = 'retreat'; e.ai.t = -9999; e.ai.laneT = 0; e.lane = h.lane; e.f.x = 30; BELT.sim.step(w, [0]); }
      ok('バイク：別の区画（画面が先へ進んだあと）では走らない', w.st.sec !== h.sec && e.f.hp === hp, { sec: w.st.sec, hsec: h.sec }); } }
  // 乗り物の入った世界を最初から再生しても一致する（バイクの道をプレイヤーの前に変えて、実際に当たる）
  { const hz = BELT.STAGE1.sections[0].hazards[0], lane0 = hz.lane; hz.lane = 1;
    try { CF_BELT.goStage(0, 5); const w = CF_BELT.world, hp0 = w.pl[0].f.hp; for (let i = 0; i < 900; i++) BELT.sim.step(w, [i % 70 < 4 ? B.P : 0]);
      ok('走るバイクがプレイヤーに当たる（実際の配置の周期で）', w.pl[0].f.hp < hp0 || w.score.downs > 0, { hp: +w.pl[0].f.hp.toFixed(1), downs: w.score.downs }); ok('バイクのある世界も再生が一致', CF_BELT.verify().ok);
    } finally { hz.lane = lane0; } }
  // メダル
  { CF_BELT.goStage(2, 2); const w = CF_BELT.world; w.st.clear = true; w.score.haz = 5; w.score.chainMax = 3; w.score.gbreak = 5; CF_BELT.showResult(); const t = document.body.innerText; ok('メダル「ボンバー」「連鎖爆発」「ガード崩し」', /メダル：.*ボンバー/.test(t) && /メダル：.*連鎖爆発/.test(t) && /メダル：.*ガード崩し/.test(t), (t.match(/メダル：.*/) || [''])[0]); }
  CF_BELT.restart(1); return out; }"""
FOE = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  const stage = n => { CF_BELT.goStage(n, 2); const w = CF_BELT.world; w.quiet = false; w.st.trig = 99; w.items.length = 0; for (const pr of w.props) if (pr.kind === 'barrel') { pr.hp = 0; pr.broken = true; } w.hz.length = 0; return w; }; // 樽・落下物の誘爆が混ざらないよう、このテストでは無効にする
  const mk = (w, kind, x, lane) => { const before = new Set(w.en.filter(q => q.alive)); BELT.sim.spawn(w, kind, 1); const e = w.en.find(q => q.alive && !before.has(q)); e.entered = true; e.lane = lane; e.f.x = x; e.f.facing = -1; e.f.hp = e.hpMax = 300; e.ai.st = 'retreat'; e.ai.t = -9999; return e; };
  { const bad = []; for (const k in BELT.ITEMS) { const I = BELT.ITEMS[k]; if (I.blast && !BELT.BLASTS[I.blast]) bad.push(k); } for (const k in BELT.BLASTS) { const X = BELT.BLASTS[k]; if (!(X.r > 0 && X.lanes >= 0 && X.en > 0 && X.pl >= 0)) bad.push('BLASTS.' + k); }
    ok('爆発の仕様がそろっている（爆弾など）', bad.length === 0 && !!BELT.ITEMS.bomb, bad); }
  // 盾持ち：ガードの割合（攻撃を見たときにガードを決める確率）
  { const rate = kind => { const w = stage(1), p = w.pl[0]; p.f.x = 10; p.lane = 1; const e = mk(w, kind, 10.8, 1); let n = 0, g = 0;
      for (let i = 0; i < 300; i++) { p.f.state = 'attack'; p.f.atk = { f: 1 }; e.ai.st = 'approach'; e.ai.t = 0; BELT.ai.think(w, e, BELT.MV); n++; if (e.ai.guard) g++; p.f.state = 'idle'; p.f.atk = null; BELT.ai.think(w, e, BELT.MV); } return +(g / n).toFixed(2); };
    const r = rate('riot'), t = rate('thug'), b = rate('boss2'); ok('盾持ちはガードが固い（約85%）。チンピラ約35%・ボス約25%は今までどおり', r > .75 && t > .25 && t < .45 && b > .15 && b < .35, { riot: r, thug: t, boss2: b }); }
  // 盾持ち：立ち攻撃はガードされ、しゃがみ K（下段）は通る
  { const hit = bits => { const w = stage(1), p = w.pl[0]; w.st.cx = 12; p.lane = 1; p.f.x = 10.0; p.f.facing = 1; const e = mk(w, 'riot', 10.8, 1); const hp0 = e.f.hp; const st = new Set();
      for (let i = 0; i < 60; i++) { e.f.x = 10.8; e.ai.st = 'retreat'; e.ai.t = -9999; BELT.sim.step(w, [i === 2 ? bits : 0]); st.add(e.f.state); } return { dmg: +(hp0 - e.f.hp).toFixed(1), block: st.has('block'), gb: w.score.gbreak }; };
    const stand = [B.P, B.K, B.HS].map(hit), low = hit(B.D | B.K);
    ok('盾持ち：立ち攻撃（P・K・HS）はガードされる（ガード崩しにならない）', stand.every(h => h.dmg === 0 && h.block && h.gb === 0), stand);
    ok('盾持ち：しゃがみ K（下段）はガードを崩して当たり、ガード崩しに数える', low.dmg > 0 && !low.block && low.gb === 1, low); }
  // 爆弾：プレイヤーが投げると、着地か当たった所で爆発する。同じラインの近くにだけ当たる（敵は画面の中に置き、ライン移動は止める）
  { const w = stage(1), p = w.pl[0]; w.st.cx = 14; p.lane = 1; p.f.x = 11; p.f.facing = 1; p.hold = BELT.world.newItem(w, 'bomb', 11, 1); const ar = BELT.sim.arena(w);
    const pins = [[mk(w, 'thug', 15.0, 1), 15.0], [mk(w, 'thug', 15.0, 2), 15.0], [mk(w, 'thug', Math.min(ar[1] - .1, 17.4), 1), Math.min(ar[1] - .1, 17.4)]]; const [near, otherLane, far] = pins.map(q => q[0]); const hp = [near, otherLane, far].map(e => e.f.hp), php = p.f.hp, lane0 = [near.lane, otherLane.lane, far.lane];
    for (let i = 0; i < 3; i++) BELT.sim.step(w, [0]); BELT.sim.step(w, [B.P]);
    for (let i = 0; i < 100; i++) { pins.forEach(([e, x], k) => { e.ai.st = 'retreat'; e.ai.t = -9999; e.ai.laneT = 0; e.lane = lane0[k]; if (!w.score.chainMax) e.f.x = x; }); BELT.sim.step(w, [0]); }
    ok('爆弾を投げると爆発して、同じラインの近くの敵に当たる（別ライン・遠い敵・投げた本人は無事）', w.score.chainMax >= 1 && near.f.hp < hp[0] && otherLane.f.hp === hp[1] && far.f.hp === hp[2] && p.f.hp === php, { near: hp[0] - near.f.hp, otherLane: hp[1] - otherLane.f.hp, far: hp[2] - far.f.hp, me: php - p.f.hp }); }
  // 爆弾魔：爆弾を投げてくる（爆風は敵も巻き込む）
  { const w = stage(1), p = w.pl[0]; w.st.cx = 12; p.lane = 1; p.f.x = 10; p.f.facing = 1; p.f.hp = 100; const e = mk(w, 'bomber', 13.6, 1); const mate = mk(w, 'thug', 10.4, 1); const mhp = mate.f.hp;
    e.f.facing = -1; e.ai.st = 'attack'; e.ai.t = 5; e.f.startAtk(BELT.MV.e_bomb); let blasted = false;
    for (let i = 0; i < 100; i++) { e.ai.st = 'attack'; mate.ai.st = 'retreat'; mate.ai.t = -9999; if (!blasted) mate.f.x = 10.4; BELT.sim.step(w, [0]); if (w.score.chainMax) blasted = true; }
    ok('爆弾魔が爆弾を投げ、爆発する', w.score.chainMax >= 1, { me: +(100 - p.f.hp).toFixed(1), mate: +(mhp - mate.f.hp).toFixed(1) }); }
  // 新しい敵が出るステージの波を、最初から再生しても一致する
  { const tr = BELT.STAGE2.sections[0].triggers[0], saved = tr.waves; tr.waves = [{ e: 'riot', n: 1, from: 'R' }, { e: 'bomber', n: 1, from: 'R' }, { e: 'thug', n: 1, from: 'L', after: 1 }];
    try { CF_BELT.goStage(1, 9); const w = CF_BELT.world; CF_BELT.bot(true); for (let i = 0; i < 1500 && !w.st.over && !w.st.clear; i++) BELT.sim.step(w, CF_BELT.inputs()); CF_BELT.bot(false);
      ok('（参考）盾持ち・爆弾魔の波を自動で遊んだ結果', true, { over: w.st.over, kills: w.score.kills, blasts: w.score.chainMax, haz: w.score.haz }); ok('盾持ち・爆弾魔の波も再生が一致', CF_BELT.verify().ok);
    } finally { tr.waves = saved; } }
  CF_BELT.restart(1); return out; }"""
BONUS = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  const play = (lane, f, frames, setup) => { CF_BELT.goStage(3, 3); const w = CF_BELT.world, p = w.pl[0], car = w.props.find(q => q.kind === 'car'); p.lane = lane; p.f.x = 4.2; p.f.facing = 1; w.st.cx = 4.7; if (setup) setup(w, car);
    let i = 0; for (; i < (frames || 2200) && !w.st.clear; i++) BELT.sim.step(w, [f(i)]); return { w, car, frames: i }; };
  { const w = (CF_BELT.goStage(3, 3), CF_BELT.world); ok('ステージ4はボーナスステージ（敵なし・車が1台）', BELT.STAGES.length === 4 && BELT.STAGES[3].bonus === true && w.stage.name.startsWith('ボーナス') && w.props.filter(q => q.kind === 'car').length === 1 && w.en.filter(e => e.alive).length === 0); }
  { const r = play(1, () => 0); ok('何もしなくても、30秒たつとクリアで終わる（破壊率0%・ボーナス点0）', r.w.st.clear && r.frames >= 1799 && r.frames <= 1802 && r.w.st.bonusPct === 0 && r.w.st.bonusPts === 0 && r.w.score.pts === 0, { frames: r.frames, pct: r.w.st.bonusPct }); }
  { const front = play(1, i => i % 8 === 0 ? B.P : 0), back = play(0, i => i % 8 === 0 ? B.P : 0);
    ok('車は殴るほど壊れる。どのラインからでも壊せる', front.w.st.bonusPct >= 50 && back.w.st.bonusPct >= 50 && front.car.hp < 120, { front: front.w.st.bonusPct, back: back.w.st.bonusPct });
    ok('殴るたびに点が入り、終わると 破壊率×30 点が加わる', front.w.score.pts > front.w.st.bonusPts && front.w.st.bonusPts === front.w.st.bonusPct * 30, { pts: front.w.score.pts, bonus: front.w.st.bonusPts, pct: front.w.st.bonusPct }); }
  { const r = play(1, i => i % 8 === 0 ? B.P : 0, 2200, (w, car) => { car.hp = 6; });
    ok('壊し切ると時間を余らせてクリア（破壊率100%・残り秒×100点が加わる）', r.car.broken && r.w.st.bonusPct === 100 && r.frames < 600 && r.w.st.bonusPts > 3000, { frames: r.frames, pct: r.w.st.bonusPct, bonus: r.w.st.bonusPts }); }
  // 結果とメダル：ボーナスのクリアは「破壊王」だけ。通常のクリア系メダル・ランクは付かない
  { const r = play(1, i => i % 8 === 0 ? B.P : 0, 2200, (w, car) => { car.hp = 6; }); CF_BELT.showResult(); const t = document.body.innerText, medal = (t.match(/メダル：.*/) || [''])[0];
    ok('ボーナスの結果：破壊率を表示し、ランクなし。メダルは「破壊王」だけ', /破壊率/.test(t) && /完全破壊/.test(t) && !/(^|\n)ランク\t/.test(t) && /破壊王/.test(medal) && !/廃工場|港の倉庫|ノーダウン|スピード/.test(medal), medal); }
  { localStorage.setItem('crimeFight.beltStage', '3'); if (CF_BELT.paused) CF_BELT.pause(); CF_BELT.restart(1); CF_BELT.pause(); const t = document.body.innerText; CF_BELT.pause(); localStorage.removeItem('crimeFight.beltStage'); ok('ステージ3をクリアすると、ポーズに「ボーナスから」が出る', t.includes('ボーナスから') && t.includes('ステージ3から')); }
  // 同じ入力で最初から再生しても一致する
  { CF_BELT.goStage(3, 3); const w = CF_BELT.world; for (let i = 0; i < 2200 && !w.st.clear; i++) BELT.sim.step(w, [i < 70 ? B.R : i % 9 === 0 ? B.P : i % 31 === 0 ? B.HS : 0]); ok('ボーナスステージも再生が一致（車の前まで歩いて殴る）', w.st.bonusPct > 0 && CF_BELT.verify().ok, { pct: w.st.bonusPct }); }
  CF_BELT.restart(1); return out; }"""
GG = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  function setup(kind) { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; w.st.trig = 99; w.items.length = 0; BELT.sim.spawn(w, kind || 'thug', 1); const e = w.en.find(x => x.alive), p = w.pl[0];
    e.entered = true; e.lane = p.lane; e.f.x = p.f.x + .6; e.f.facing = -1; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 999; p.f.facing = 1; return { w, p, e }; }
  const calm = s => { if (s.e.ai.st !== 'attack') { s.e.ai.st = 'retreat'; s.e.ai.t = -9999; } };
  const evs = (s, n, fn) => { const got = []; for (let i = 0; i < n; i++) { calm(s); s.w.ev.length = 0; BELT.sim.step(s.w, [fn ? fn(i) : 0]); got.push(...s.w.ev.map(v => v.t)); } return got; };
  { const s = setup(); s.e.ai.st = 'attack'; s.e.ai.t = 5; s.e.f.startAtk(BELT.MV.e_swing); const got = evs(s, 30, i => i === 0 ? B.P : 0); ok('振りかぶり中の敵を殴ると COUNTER', got.includes('counter')); }
  { const s = setup(); s.w.st.lock = { x: s.w.st.cx, f: s.w.frame }; const R = BELT.sim.arena(s.w)[1]; s.e.f.x = R - .3; s.p.f.x = R - 1.2; s.e.f.state = 'down'; s.e.f.air = true; s.e.f.y = .6; s.e.f.vx = 5; s.e.f.vy = 1; s.e.fly = { by: s.p.id, t: 40, hit: [] };
    const got = evs(s, 12); ok('吹き飛んだ敵が画面の端に張り付く（WALL STICK）', got.includes('wallStick') && s.e.wallT > 0, { wallT: s.e.wallT });
    const pts = s.w.score.pts; s.p.f.x = s.e.f.x - .7; s.p.f.state = 'idle'; s.p.f.atk = null; s.p.f.facing = 1; const got2 = evs(s, 30, i => i === 0 ? B.S : 0);
    ok('張り付いた敵を叩くと WALL BREAK（点・ポジティブボーナス）', got2.includes('wallBreak') && s.w.posT > 0 && s.w.score.pts - pts >= 2000, { posT: s.w.posT, pts: s.w.score.pts - pts }); }
  { const s = setup(); s.e.f.hp = s.e.hpMax = 60; s.p.f.tension = 100; const got = evs(s, 70, i => i === 0 ? (B.SP | B.RC) : 0);
    ok('テンション100で 必殺＋RC＝一撃必殺（DESTROYED）', got.includes('ik') && s.e.f.state === 'ko' && s.p.f.tension === 0, { st: s.e.f.state, t: s.p.f.tension }); }
  { const s = setup(); s.e.f.hp = s.e.hpMax = 60; s.p.f.tension = 60; const got = evs(s, 70, i => i === 0 ? (B.SP | B.RC) : 0); ok('テンションが足りないと一撃必殺は出ない', !got.includes('ikStart') && s.e.f.hp > 0); }
  { const s = setup('boss'); s.p.f.tension = 100; const hp = s.e.f.hp; evs(s, 70, i => i === 0 ? (B.SP | B.RC) : 0); ok('ボスには一撃必殺で体力の25%', hp - s.e.f.hp === Math.round(s.e.hpMax * .25), { dmg: hp - s.e.f.hp }); }
  { const s = setup(); s.p.f.tension = 60; const got = evs(s, 40, i => i === 0 ? B.S : i === 6 ? B.RC : 0); ok('当てたあと RC でロマンキャンセル（テンション50使う）', got.includes('rc') && s.p.f.tension < 20, { t: s.p.f.tension }); }
  CF_BELT.restart(1); return out; }"""
GG2 = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  function setup() { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; w.st.trig = 99; w.items.length = 0; BELT.sim.spawn(w, 'thug', 1); const e = w.en.find(x => x.alive), p = w.pl[0];
    e.entered = true; e.lane = p.lane; e.f.x = p.f.x + .6; e.f.facing = -1; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 999; p.f.facing = 1; return { w, p, e }; }
  const calm = s => { if (s.e.ai.st !== 'attack') { s.e.ai.st = 'retreat'; s.e.ai.t = -9999; } };
  const evs = (s, n, fn) => { const got = []; for (let i = 0; i < n; i++) { calm(s); s.w.ev.length = 0; BELT.sim.step(s.w, [fn ? fn(i) : 0]); got.push(...s.w.ev.map(v => v.t + (v.mortal ? ':m' : ''))); } return got; };
  const swing = s => { s.p.f.x = BELT.sim.arena(s.w)[0]; s.e.f.x = s.p.f.x + .7; s.e.ai.st = 'attack'; s.e.ai.t = 5; s.e.f.startAtk(BELT.MV.e_swing); };
  { const s = setup(); s.p.f.tension = 100; const got = evs(s, 10, i => i === 0 ? B.RC : 0); ok('テンション100で RC＝覚醒必殺技（止まってカットイン）', got.includes('super') && s.p.f.tension === 0, got.filter(x => x === 'super')); }
  { const s = setup(); s.w.dangerWait = 1; const got = evs(s, 2); ok('DANGER TIME が始まる', got.includes('danger') && s.w.dangerT > 0);
    swing(s); const got2 = evs(s, 30, i => i === 0 ? B.P : 0); ok('DANGER TIME 中のカウンターは MORTAL COUNTER', got2.includes('counter:m'), got2.filter(x => x.startsWith('counter'))); }
  { const s = setup(); swing(s); s.p.f.tension = 50; const got = evs(s, 45, i => B.L | (i > 20 ? B.P | B.K : 0)); ok('ガード中に P＋K でフォルトレスディフェンス（押し返す・テンションを使う）', got.includes('fd') && s.p.f.tension < 50, { t: +s.p.f.tension.toFixed(1) }); }
  { const s = setup(); swing(s); s.p.f.tension = 60; let st = ''; const got = evs(s, 50, i => { if (s.p.f.state === 'block' && !st) { st = 'b'; return B.R | B.HS; } return st ? 0 : B.L; });
    ok('ガード中に 前＋HS でデッドアングルアタック（テンション50）', got.includes('deadAngle') && s.p.f.tension <= 20, { t: +s.p.f.tension.toFixed(1) }); }
  { const s = setup(); s.w.st.lock = { x: s.w.st.cx, f: s.w.frame }; s.p.f.x = BELT.sim.arena(s.w)[1] - 1; s.p.f.tension = 40; const got = evs(s, 230, () => { s.e.f.x = s.p.f.x + 1.5; return B.L; }); ok('下がり続けると NEGATIVE PENALTY（テンション0）', got.includes('negative') && s.p.f.tension === 0); }
  CF_BELT.restart(1); return out; }"""
SWORD = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  function setup(dx) { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = false; w.st.trig = 99; w.items.length = 0; BELT.sim.spawn(w, 'thug', 1); const e = w.en.find(x => x.alive), p = w.pl[0];
    e.entered = true; e.lane = p.lane; e.f.x = p.f.x + (dx || 1.3); e.f.facing = -1; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 999; p.f.facing = 1; return { w, p, e }; }
  const calm = s => { s.e.ai.st = 'retreat'; s.e.ai.t = -9999; };
  const run = (s, n, fn) => { const names = []; for (let i = 0; i < n; i++) { calm(s); BELT.sim.step(s.w, [fn ? fn(i) : 0]); const a = s.p.f.atk; if (a && !names.includes(a.def.name + (a.def.wpn ? '(剣)' : ''))) names.push(a.def.name + (a.def.wpn ? '(剣)' : '')); } return names; };
  { const s = setup(); ok('始めから剣を持っている', s.p.hold && s.p.hold.kind === 'sword'); }
  { const s = setup(1.3); const n = run(s, 25, i => i === 0 ? B.S : 0); const d1 = 999 - s.e.f.hp;
    const t = setup(1.3); t.p.hold = null; run(t, 25, i => i === 0 ? B.S : 0); const d0 = 999 - t.e.f.hp; ok('剣の S は素手より遠くまで届く', d1 > 0 && d0 === 0 && n.some(x => x.includes('(剣)')), { sword: d1, bare: d0, n }); }
  { const s = setup(.6); const n = run(s, 20, i => i === 0 ? B.P : 0); ok('P は素手のまま', n.length && !n.some(x => x.includes('(剣)')), n); }
  { const s = setup(.7); run(s, 1, () => B.D | B.HS); let up = false; for (let i = 0; i < 40; i++) { calm(s); BELT.sim.step(s.w, [B.D]); if (s.e.f.y > .3) up = true; } ok('剣の 2HS で浮かせられる', up); }
  { const s = setup(.7); const n = run(s, 40, i => i === 0 ? B.S : i === 10 ? B.HS : 0); ok('剣の技どうしもつながる（S→HS）', n.filter(x => x.includes('(剣)')).length >= 2, n); }
  { const s = setup(3); s.e.stopT = 9999; run(s, 1, () => B.P | B.K); run(s, 60); ok('P＋K で剣を投げて素手になる（当たる）', !s.p.hold && s.e.f.hp < 999, { dmg: 999 - s.e.f.hp });
    run(s, 120); const it = s.w.items.find(i => i.kind === 'sword'); ok('投げた剣は床に落ちて残る', !!it);
    if (it) { s.p.f.x = it.x; s.p.lane = it.lane; s.p.f.state = 'idle'; s.p.f.atk = null; run(s, 3, i => i === 0 ? B.P : 0); } ok('落ちた剣は攻撃で拾える', s.p.hold && s.p.hold.kind === 'sword'); }
  { const s = setup(3); s.w.items.push(BELT.world.newItem(s.w, 'pipe', s.p.f.x, s.p.lane)); run(s, 3, i => i === 0 ? (B.D | B.P) : 0);
    ok('↓＋P で足元の武器と持ち替え（剣はその場に置く）', s.p.hold && s.p.hold.kind === 'pipe' && s.w.items.some(i => i.kind === 'sword')); }
  { const s = setup(3); s.p.f.hp = 50; s.w.items.push(BELT.world.newItem(s.w, 'donut', s.p.f.x + .2, s.p.lane)); run(s, 5); ok('剣を持っていても回復は触れれば取れる', s.p.f.hp > 50 && s.p.hold.kind === 'sword', s.p.f.hp); }
  { const s = setup(.9); for (let i = 0; i < 60; i++) { calm(s); BELT.sim.step(s.w, [i % 6 === 0 ? B.S : 0]); } ok('剣は何度当てても壊れない', s.p.hold && s.p.hold.kind === 'sword'); }
  CF_BELT.restart(1); return out; }"""
LANEVIEW = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const V = BELT.view, G = BELT.TUNING.laneGuide, L = BELT.TUNING.laneZ;
  function setup() { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = true; BELT.sim.spawn(w, 'thug', 1); BELT.sim.spawn(w, 'thug', 1); const p = w.pl[0], es = w.en.filter(x => x.alive);
    w.st.trig = 99; es.forEach((e, i) => { e.entered = true; e.f.x = p.f.x + 1 + i; e.f.facing = -1; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 99; });
    es[0].lane = p.lane; es[1].lane = p.lane === 0 ? 1 : 0; return { w, p, es }; }
  const step = (s, n) => { for (let i = 0; i < (n || 1); i++) { s.es.forEach(e => { if (!e.lm) { e.ai.st = 'retreat'; e.ai.t = -9999; } }); BELT.sim.step(s.w, [0]); } };
  const was = V.lane; V.setLane(true);
  { const s = setup(); step(s); V.frame(0);
    ok('ライン表示：床の線が3本（縁取りと線）', V.laneStrips.length === 3);
    const mi = V.laneStrips.map(m => m.material.opacity);
    ok('ライン表示：味方のいるラインだけ線が濃い', mi[s.p.lane] === G.mineA && mi.filter((o, i) => i !== s.p.lane).every(o => o === G.lineA), mi);
    const m0 = V.laneMarks.get(s.es[0].id), m1 = V.laneMarks.get(s.es[1].id), mp = V.laneMarks.get(s.p.id);
    ok('ライン表示：足元の丸が全員に出る', [m0, m1, mp].every(m => m && m.sh.visible));
    ok('ライン表示：味方と同じラインの敵だけ赤い輪', m0.rg.visible && m0.rg.material.color.getHex() === G.threat && !m1.rg.visible);
    ok('ライン表示：味方には自分の色の輪', mp.rg.visible && mp.rg.material.color.getHex() === G.col[0]);
    ok('ライン表示：丸は敵の足元（x）と、そのラインの z に出る', Math.abs(m0.sh.position.x - s.es[0].f.x) < 1e-6 && m0.sh.position.z === L[s.es[0].lane] && m1.sh.position.z === L[s.es[1].lane]);
    ok('ライン表示：移動していなければ行き先の輪は出ない', ![m0, m1, mp].some(m => m.ds.visible));
    const sc0 = mp.sh.scale.x, op0 = mp.sh.material.opacity; s.p.f.y = 1.2; V.frame(0);
    ok('ライン表示：ジャンプ中も丸は床に残り、小さく薄くなる', mp.sh.position.y < .05 && mp.sh.scale.x < sc0 && mp.sh.material.opacity < op0, { y: mp.sh.position.y, sc: [sc0, mp.sh.scale.x], op: [op0, mp.sh.material.opacity] }); s.p.f.y = 0;
    // 敵が味方のラインへ移る：行き先に赤い輪、着いたら赤い輪に変わる
    const e = s.es[1], to = s.p.lane; BELT.METHODS.lane3.move(s.w, e, to > e.lane ? 1 : -1, 30); step(s, 3); V.frame(0);
    ok('ライン表示：ライン移動中は行き先に輪（味方のラインなら赤）', !!e.lm && m1.ds.visible && m1.ds.position.z === L[to] && m1.ds.material.color.getHex() === G.threat, { z: m1.ds.position.z, to: L[to] });
    step(s, 40); V.frame(0);
    ok('ライン表示：着いたら行き先の輪が消え、赤い輪に変わる', !e.lm && e.lane === to && !m1.ds.visible && m1.rg.visible && m1.rg.material.color.getHex() === G.threat);
    // 倒れた敵：丸も輪も出さない（消えるまで薄くなる）
    e.alive = false; V.frame(0);
    ok('ライン表示：いなくなった敵の丸は隠れる', !m1.sh.visible && !m1.rg.visible && !m1.ds.visible);
    // 切り替え
    V.setLane(false); V.frame(0);
    ok('ライン表示：OFF で全部隠れる（保存される）', V.lane === false && !V.laneStrips[0].parent.visible && localStorage.getItem('crimeFightG.beltLane') === '0');
    V.setLane(true); V.frame(0);
    ok('ライン表示：ON に戻る（保存される）', V.lane === true && V.laneStrips[0].parent.visible && localStorage.getItem('crimeFightG.beltLane') === '1');
  }
  { const s = setup(); step(s, 5); const h0 = BELT.world.hash(s.w);
    V.setLane(false); V.frame(0); V.frame(0); const h1 = BELT.world.hash(s.w);
    V.setLane(true); V.frame(0); const h2 = BELT.world.hash(s.w);
    ok('ライン表示：描画しても進行の状態は変わらない', h0 === h1 && h1 === h2); }
  V.setLane(was); CF_BELT.restart(1); return out; }"""
SPECIALS = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  function setup(dx, sword) { BELT.TUNING.startSword = !!sword; CF_BELT.restart(1); BELT.TUNING.startSword = false; const w = CF_BELT.world; w.quiet = true; BELT.sim.spawn(w, 'thug', 1); const p = w.pl[0], e = w.en.find(x => x.alive);
    w.st.trig = 99; e.entered = true; e.lane = p.lane; p.f.facing = 1; e.f.x = p.f.x + dx; e.f.facing = -1; e.ai.st = 'retreat'; e.ai.t = -9999; e.f.hp = e.hpMax = 999; return { w, p, e }; }
  const step = (s, bits) => { s.e.ai.st = 'retreat'; s.e.ai.t = -9999; BELT.sim.step(s.w, [bits || 0]); };
  const nm = s => s.p.f.atk ? s.p.f.atk.def.name : '';
  const run = (s, n, fn) => { const seen = []; for (let i = 0; i < n; i++) { step(s, fn ? fn(i) : 0); const x = nm(s); if (x && !seen.includes(x)) seen.push(x); } return seen; };
  ok('設定：通常技は2つ（normals = two）', BELT.TUNING.normals === 'two');
  const AIT = BELT.TUNING.ai, aiWas = Object.assign({}, AIT); AIT.spGuardMul = 0; AIT.punishP = 0; // 技の確かめは、敵のガード・反撃の乱数に左右されないようにする
  { const s = setup(.7); const a = run(s, 24, i => i === 0 ? B.K : i === 8 ? B.HS : i === 16 ? B.DU : 0); ok('2つ：K・HS・D を押しても技が出ない', a.length === 0 && s.e.f.hp === 999, a); }
  { const s = setup(.6); const a = run(s, 20, i => i === 0 ? B.P : 0); ok('2つ：P（弱）は出る', a.length > 0 && a[0].includes('5P'), a); }
  { const s = setup(.7); const a = run(s, 24, i => i === 0 ? B.S : 0); ok('2つ：S（強）は出る', a.length > 0 && a[0].includes('5S'), a); }
  { const s = setup(.7); const a = run(s, 40, i => i === 0 ? B.P : i === 8 ? B.S : 0); ok('2つ：P→S とつながる', a.some(x => x.includes('5P')) && a.some(x => x.includes('5S')), a); }
  { const s = setup(.7); step(s, B.D | B.SP); const n0 = nm(s), inv = s.p.f.inv; let up = false; for (let i = 0; i < 45; i++) { step(s); if (s.e.f.y > .3) up = true; }
    ok('↓＋必殺：ヴォルカニックヴァイパー（出だし無敵・敵が浮く・ダメージ）', n0 === 'ヴォルカニックヴァイパー' && inv > 0 && up && s.e.f.hp < 999, { n0, inv, up, dmg: 999 - s.e.f.hp }); }
  { const s = setup(.7); step(s, B.D | B.SP); let hop = false; for (let i = 0; i < 20; i++) { step(s); if (s.p.f.y > .3) hop = true; } for (let i = 0; i < 80; i++) step(s);
    ok('ヴァイパー：跳び上がって、着地して戻る', hop && s.p.f.grounded && s.p.f.state !== 'attack', { hop, st: s.p.f.state }); }
  { const s = setup(.7); step(s, B.R | B.SP); const n0 = nm(s); run(s, 50); ok('前＋必殺：バンディットリヴォルヴァー（2発当たる）', n0 === 'バンディットリヴォルヴァー' && 999 - s.e.f.hp >= 14, { n0, dmg: 999 - s.e.f.hp }); }
  { const s = setup(.7); step(s, B.L | B.SP); ok('後ろ＋必殺：トス', nm(s) === 'トス', nm(s)); }
  { const s = setup(3.2); step(s, B.SP); const n0 = nm(s); let fl = false; for (let i = 0; i < 40; i++) { step(s); if (s.w.proj.some(q => q.kind === 'flame')) fl = true; } for (let i = 0; i < 60; i++) step(s);
    ok('必殺だけ：地走り炎（飛び道具が出て当たる）', n0 === '地走り炎' && fl && s.e.f.hp < 999, { n0, fl, dmg: 999 - s.e.f.hp }); }
  { const s = setup(.6); const a = run(s, 40, i => i === 0 ? B.P : i >= 5 && i <= 20 ? (B.D | (i === 6 ? B.SP : 0)) : 0); ok('通常技が当たったあと必殺でキャンセルできる（↓を押し続けたまま）', a.some(x => x.includes('5P')) && a.includes('ヴォルカニックヴァイパー'), a); }
  { const s = setup(.7); step(s, B.D | B.SP); let hud = false; const w = s.w; w.quiet = false; w.ev.length = 0; const s2 = setup(.7); s2.w.quiet = false; step(s2, B.D | B.SP); hud = s2.w.ev.some(e => e.t === 'sp' && e.name === 'ヴォルカニックヴァイパー' && e.k === 'vv'); ok('必殺技の名前の合図（HUD に出る）', hud); }
  { const s = setup(3, true); ok('剣を持って始まる', !!s.p.hold && s.p.hold.kind === 'sword'); run(s, 2, i => i === 0 ? (B.P | B.S) : 0); run(s, 30); ok('2つ：剣を持って P＋S で剣を投げる（素手になる）', !s.p.hold, s.p.hold); }
  { const s = setup(3); s.p.f.tension = 50; step(s, B.P | B.S | B.L); ok('2つ：後ろ＋P＋S でフォルトレスディフェンス', s.p.fd === true && nm(s) === '', { fd: s.p.fd, n: nm(s) }); }
  { const s = setup(.7); const hp0 = s.p.f.hp; run(s, 20, i => i === 0 ? B.K : 0); ok('2つ：K を押している間もやられ方は同じ（入力が無視されるだけ）', s.p.f.hp === hp0); }
  { const s = setup(1.1); step(s, B.U); for (let i = 0; i < 14; i++) step(s); const y0 = s.p.f.y; step(s, B.SP); const n0 = nm(s), vy = s.p.f.vy; let hit = false; for (let i = 0; i < 40; i++) { step(s); if (s.e.f.hp < 999) hit = true; } for (let i = 0; i < 60; i++) step(s);
    ok('空中で必殺：バンディットブリンガー（急降下して当たり、着地して戻る）', y0 > .5 && n0 === 'バンディットブリンガー' && vy < 0 && hit && s.p.f.grounded && s.p.f.state !== 'attack', { y0, n0, vy, hit, st: s.p.f.state }); }
  { const s = setup(1.1); step(s, B.U); for (let i = 0; i < 14; i++) step(s); step(s, B.SP); for (let i = 0; i < 6; i++) step(s); const a = nm(s); step(s, B.SP);
    ok('空中の必殺は1回のジャンプで1回だけ', a === 'バンディットブリンガー' && nm(s) === a && !s.p.fd); }
  { const s = setup(1.4); step(s, B.S | B.SP); const n0 = nm(s); for (let i = 0; i < 60; i++) step(s);
    ok('S＋必殺：ファフニール（長く届き、大きく当たる）', n0 === 'ファフニール' && 999 - s.e.f.hp >= 14, { n0, dmg: 999 - s.e.f.hp }); }
  { const s = setup(.9); s.p.f.tension = 60; step(s, B.P | B.S | B.SP); const n0 = nm(s), t0 = s.p.f.tension, inv = s.p.f.inv; for (let i = 0; i < 200; i++) step(s); // ヒットストップで長引くので多めに待つ
    ok('P＋S＋必殺：タイランレイブ（テンション50を使い、連続で当たって吹き飛ばす）', n0 === 'タイランレイブ' && t0 <= 10 + 1e-6 && inv > 0 && 999 - s.e.f.hp >= 25, { n0, t0, inv, dmg: 999 - s.e.f.hp }); }
  { const s = setup(.9); s.p.f.tension = 40; step(s, B.P | B.S | B.SP); ok('テンションが足りないとタイランレイブは出ない', nm(s) !== 'タイランレイブ', nm(s)); }
  { const A = BELT.TUNING.ai, was = A.punishP; const trial = P => { A.punishP = P; let n = 0;
      for (let sd = 1; sd <= 12; sd++) { CF_BELT.restart(sd); const w = CF_BELT.world; w.quiet = true; BELT.sim.spawn(w, 'thug', 1); const p = w.pl[0], e = w.en.find(x => x.alive); w.st.trig = 99; e.entered = true; e.lane = p.lane; p.f.facing = 1; e.f.x = p.f.x + 2.3; e.f.facing = -1; e.f.hp = e.hpMax = 999; e.ai.st = 'approach'; e.ai.cool = 0;
        let hit = false; for (let i = 0; i < 90; i++) { BELT.sim.step(w, [i === 0 ? (B.D | B.SP) : 0]); if (i > 12 && e.ai.st === 'attack' && p.f.state === 'attack') hit = true; } if (hit) n++; } return n; };
    const off = trial(0), on = trial(1); A.punishP = was;
    ok('敵：必殺を外した硬直に反撃してくる（反撃あり > 反撃なし）', on > off && on >= 3, { off, on }); A.punishP = 0; }
  { const evs = (bits, dx, tension) => { const s = setup(dx); s.w.quiet = false; s.p.f.tension = tension || 0; s.w.ev.length = 0; step(s, bits); const got = []; for (let i = 0; i < 200; i++) { step(s); s.w.ev.forEach(e => { if (e.t === 'spHit') got.push(e); }); s.w.ev.length = 0; } return got; };
    const vv = evs(B.D | B.SP, .7), fa = evs(B.S | B.SP, 1.4), tr = evs(B.P | B.S | B.SP, .9, 60);
    ok('必殺の当たり演出：ヴァイパー・ファフニール・タイランレイブの合図が出る', vv.length >= 1 && vv.every(e => e.k === 'vv') && fa.length === 1 && fa[0].k === 'fa' && fa[0].fin && tr.length >= 5 && tr.filter(e => e.fin).length === 1 && tr[tr.length - 1].fin, { vv: vv.length, fa: fa.length, tr: tr.length }); }
  { const s = setup(1.4); s.w.quiet = false; step(s, B.S | B.SP); let stop = 0; for (let i = 0; i < 120; i++) { step(s); stop = Math.max(stop, s.w.hitstop); }
    ok('締めの一撃は少し長くヒットストップする', stop >= BELT.TUNING.spFx.stopFin, { stop }); }
  { const s = setup(.7); BELT.sim.spawn(s.w, 'thug', 1); const e2 = s.w.en.filter(x => x.alive && x !== s.e)[0]; e2.entered = true; e2.lane = s.p.lane; e2.f.x = s.p.f.x - .7; e2.f.facing = 1; e2.f.hp = e2.hpMax = 999;
    const calm2 = () => { [s.e, e2].forEach(e => { e.ai.st = 'retreat'; e.ai.t = -9999; }); }; calm2(); BELT.sim.step(s.w, [B.S | B.D | B.SP]); const n0 = nm(s); for (let i = 0; i < 160; i++) { calm2(); BELT.sim.step(s.w, [0]); }
    ok('S＋↓＋必殺：ナイトレイドヴォルテックス（前も後ろも当たる）', n0 === 'ナイトレイドヴォルテックス' && 999 - s.e.f.hp >= 8 && 999 - e2.f.hp >= 8, { n0, front: 999 - s.e.f.hp, back: 999 - e2.f.hp }); }
  { const s = setup(.8); s.w.quiet = false; s.w.ev.length = 0; step(s, B.S | B.R | B.SP); const st0 = s.p.f.state; let ev = false; for (let i = 0; i < 160; i++) { step(s); if (s.w.ev.some(e => e.t === 'spHit' && e.k === 'ct')) ev = true; s.w.ev.length = 0; }
    ok('S＋前＋必殺：ぶっきらぼうに投げる（掴んで大ダメージ・演出の合図）', st0 === 'throw' && 999 - s.e.f.hp >= 24 && ev, { st0, dmg: 999 - s.e.f.hp, ev }); }
  { const s = setup(3.2); step(s, B.S | B.R | B.SP); let t = 0; while (s.p.f.state === 'throw' && t < 80) { step(s); t++; }
    ok('ぶっきらぼうに投げる：外すと隙だらけ（ダメージなし・20F以上）', s.e.f.hp === 999 && t >= 20 && s.p.f.state !== 'throw', { t }); }
  { CF_BELT.restart(1); CF_BELT.pause(); const m = document.getElementById('beltMenu'), b0 = m.querySelector('button[data-a="moves"]'); b0 && b0.click(); const txt = m.innerText;
    const names = ['ヴォルカニックヴァイパー', 'バンディットリヴォルヴァー', 'ファフニール', 'ナイトレイドヴォルテックス', 'ぶっきらぼうに投げる', 'バンディットブリンガー', 'タイランレイブ', 'トス'];
    ok('ポーズに技表（全部の必殺の名前が載る）', !!b0 && names.every(n => txt.includes(n)), { len: txt.length });
    const bk = m.querySelector('button[data-a="back"]'); bk && bk.click(); ok('技表から戻るとポーズ画面', !!bk && !!m.querySelector('button[data-a="go"]')); CF_BELT.pause(); }
  { CF_BELT.restart(1); const ss = document.querySelector('.bctl button[data-b="SS"]'), tr = document.querySelector('.bctl button[data-b="TR"]'), hs = document.querySelector('.bctl button[data-b="HS"]');
    const press = (b, id) => b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, bubbles: true })), rel = (b, id) => b.dispatchEvent(new PointerEvent('pointerup', { pointerId: id, bubbles: true }));
    let a = null, c = null; if (ss && tr) { press(ss, 41); a = BELT.controls.sample(CF_BELT.world)[0]; rel(ss, 41); BELT.controls.sample(CF_BELT.world); press(tr, 42); c = BELT.controls.sample(CF_BELT.world)[0]; rel(tr, 42); BELT.controls.sample(CF_BELT.world); }
    ok('タッチ：S+必殺・PS+必殺の近道ボタンがあり、K・HS・D のボタンは無い', !!ss && !!tr && !hs, { ss: !!ss, tr: !!tr, hs: !!hs });
    ok('タッチ：近道ボタンは1回の押しで S＋必殺 / P＋S＋必殺 の入力になる', a !== null && (a & (B.S | B.SP)) === (B.S | B.SP) && !(a & B.P) && (c & (B.P | B.S | B.SP)) === (B.P | B.S | B.SP), { a, c }); }
  { const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
    CF_BELT.restart(1); key('KeyK', true); const a = BELT.controls.sample(CF_BELT.world)[0]; key('KeyK', false); BELT.controls.sample(CF_BELT.world);
    key('KeyI', true); const c = BELT.controls.sample(CF_BELT.world)[0]; key('KeyI', false); BELT.controls.sample(CF_BELT.world);
    key('KeyL', true); const d = BELT.controls.sample(CF_BELT.world)[0]; key('KeyL', false); BELT.controls.sample(CF_BELT.world);
    ok('キー：K＝S＋必殺、I＝P＋S＋必殺、L＝S だけ（2つのとき）', (a & (B.S | B.SP)) === (B.S | B.SP) && !(a & B.K) && (c & (B.P | B.S | B.SP)) === (B.P | B.S | B.SP) && (d & B.S) && !(d & B.SP), { a, c, d }); }
  { CF_BELT.restart(1); const w = CF_BELT.world, tb = document.querySelector('.bctl button[data-b="TR"]'); w.pl[0].f.tension = 20; BELT.controls.sample(w); const off = tb.classList.contains('rdy'); w.pl[0].f.tension = BELT.TUNING.spTr.cost; BELT.controls.sample(w); const on = tb.classList.contains('rdy');
    ok('PS必殺ボタンは、テンションが足りているときだけ光る', off === false && on === true, { off, on }); }
  { const s = setup(3.2); step(s, B.SP); let d = 0; for (let i = 0; i < 40; i++) { step(s); const q = s.w.proj.find(x => x.kind === 'flame'); if (q && !d) d = q.hit.dmg; }
    ok('地走り炎は強め（威力に flameMul が掛かる）', d >= 7 * BELT.TUNING.flameMul - .01 && d > 7, { d }); }
  Object.assign(AIT, aiWas); CF_BELT.restart(1); return out; }"""
TEAMSYNC = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const B = BELT.BIT;
  const trial = b0 => { CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = true; BELT.sim.spawn(w, 'thug', 1); const e = w.en.find(x => x.alive); w.st.trig = 99; e.entered = true; e.lane = w.pl[0].lane; e.f.x = w.pl[0].f.x + 3; e.f.hp = e.hpMax = 999;
    BELT.sim.step(w, [b0, 0]); return w.pl.map(p => p.sync > 0); };
  const plain = trial(B.SP), fwd = trial(B.R | B.SP), sMod = trial(B.S | B.SP), down = trial(B.D | B.SP);
  ok('2人：必殺ボタンだけなら合体技の待ちに入る', plain[0] === true && plain.length === 2, plain);
  ok('2人：前＋必殺・S＋必殺・↓＋必殺では合体技の待ちに入らない（相棒が割り込まない）', !fwd[0] && !sMod[0] && !down[0], { fwd, sMod, down });
  CF_BELT.restart(1); return out; }"""
QUALITY = r"""() => {
  const out = [], ok = (n, c, i) => out.push((c ? 'PASS ' : 'FAIL ') + n + (i === undefined ? '' : '  ' + JSON.stringify(i)));
  const V = BELT.view, P = CF_CORE.PIX, lvl0 = P.lvl, q0 = V.quality, B = BELT.BIT;
  P.setLevel(0); CF_BELT.restart(1); const w = CF_BELT.world; w.quiet = true;
  V.setQuality(0); V.frame(0); const a = V.qualityInfo, e0 = V.qualityEff;
  V.setQuality(1); V.frame(0); const b = V.qualityInfo, e1 = V.qualityEff;
  V.setQuality(2); V.frame(0); const c = V.qualityInfo, e2 = V.qualityEff;
  ok('画質：低は何も足さない（霧・ほこり・光の筋なし）', e0 === 0 && !a.fog && a.dust === 0 && a.shafts === 0, a);
  ok('画質：標準は霧とほこり（光の筋はなし）', e1 === 1 && b.fog && b.dust > 0 && b.shafts === 0, b);
  ok('画質：高は霧・多めのほこり・光の筋3枚', e2 === 2 && c.fog && c.dust > b.dust && c.shafts === 3, c);
  ok('画質：壁の根元の影は標準・高にある（低にはない）', a.ao === false && b.ao === true && c.ao === true, { low: a.ao, std: b.ao, high: c.ao });
  P.lvl = 1; V.frame(0); const m1 = V.qualityEff; P.lvl = 2; V.frame(0); const m2 = V.qualityEff, d2 = V.qualityInfo; P.lvl = 0; V.frame(0);
  ok('画質：端末が重くて内部解像度が下がったら画質も自動で下がる（高→標準→低）', m1 === 1 && m2 === 0 && !d2.fog && d2.dust === 0 && V.qualityEff === 2, { m1, m2 });
  V.setQuality(1); ok('画質：選んだ値が保存される（0〜2）', localStorage.getItem('crimeFightG.beltQuality') === '1' && V.qualityName === '標準');
  const s = { w }; const h0 = BELT.world.hash(w); V.setQuality(2); V.frame(0); V.frame(0); V.setQuality(0); V.frame(0); const h1 = BELT.world.hash(w);
  ok('画質：描画しても進行の状態は変わらない', h0 === h1);
  CF_BELT.pause(); const bt = document.querySelector('#beltMenu button[data-a="qual"]'), before = V.quality; bt && bt.click(); const after = V.quality; const bt2 = document.querySelector('#beltMenu button[data-a="qual"]');
  ok('ポーズの「画質」ボタンで 低→標準→高 と切り替わる', !!bt && after === (before + 1) % 3 && !!bt2 && bt2.textContent.includes(V.qualityName), { before, after, label: bt2 && bt2.textContent }); CF_BELT.pause();
  { V.setQuality(2); CF_BELT.restart(1); const w2 = CF_BELT.world; w2.quiet = false; BELT.sim.spawn(w2, 'thug', 1); const p = w2.pl[0], e = w2.en.find(x => x.alive); w2.st.trig = 99; e.entered = true; e.lane = p.lane; p.f.facing = 1; e.f.x = p.f.x + .7; e.f.facing = -1; e.f.hp = e.hpMax = 999; V.frame(0); const g0 = V.qualityGlow;
    BELT.sim.step(w2, [B.D | B.SP]); V.frame(0); const g1 = V.qualityGlow; for (let i = 0; i < 6; i++) V.frame(0); const g2 = V.qualityGlow;
    ok('画質：必殺を出すとその位置から光がふわっと広がり、だんだん消える', g0 === 0 && g1 > .5 && g2 < g1 && g2 > 0, { g0, g1, g2 });
    V.setQuality(0); CF_BELT.restart(1); const w3 = CF_BELT.world; w3.quiet = false; BELT.sim.spawn(w3, 'thug', 1); const p3 = w3.pl[0]; V.frame(0); BELT.sim.step(w3, [B.D | B.SP]); V.frame(0);
    ok('画質：低では必殺の光は出ない', V.qualityGlow === 0, V.qualityGlow);
    V.setQuality(1); CF_BELT.goStage(0, 1); V.frame(0); const ga0 = V.qualityGrade; CF_BELT.goStage(1, 1); V.frame(0); const ga1 = V.qualityGrade;
    ok('画質：ステージごとに色調が違う（1面は暖色・2面は寒色寄り）', ga0 && ga1 && ga0[2] !== ga1[2] && ga1[2] > ga0[2], { ga0, ga1 }); }
  { V.setQuality(2); CF_BELT.restart(1); const real = performance.now.bind(performance); let off = 0; performance.now = () => real() + off;
    // 揺れは時間で動く（周期は約14秒）ので、1周期ぶんの時刻を取って、いちばん大きい差で比べる（実行した時刻の位相で結果が変わらないように）
    const swing = rm => { V.setReducedMotion(rm); const xs = [0, 3.5, 7, 10.5].map(s => { off = s * 1000; V.frame(0); return CF_CORE.cam.position.x; }); off = 0; return Math.max(...xs) - Math.min(...xs); };
    const sN = swing(false), sR = swing(true); performance.now = real;
    const glowOf = rm => { V.setReducedMotion(rm); CF_BELT.restart(1); const w4 = CF_BELT.world; w4.quiet = false; BELT.sim.spawn(w4, 'thug', 1); const p4 = w4.pl[0], e4 = w4.en.find(x => x.alive); w4.st.trig = 99; e4.entered = true; e4.lane = p4.lane; p4.f.facing = 1; e4.f.x = p4.f.x + .7; e4.f.facing = -1; V.frame(0); BELT.sim.step(w4, [B.D | B.SP]); V.frame(0); return V.qualityGlow; };
    const gN = glowOf(false), gR = glowOf(true); V.setReducedMotion(false);
    ok('視覚効果を減らす設定：高のカメラの揺れが止まる（通常は動く）', sN > .02 && sR < 1e-6, { normal: sN, reduced: sR });
    ok('視覚効果を減らす設定：必殺の光が弱まる', gR > 0 && gR < gN, { gN, gR }); }
  { V.setReducedMotion(false); V.setQuality(0); V.frame(0); BELT.hud.onEvent({ t: 'sp', k: 'tr', name: 'タイランレイブ' }); const lowCut = BELT.hud.cutinText;
    V.setQuality(1); CF_BELT.restart(1); V.frame(0); BELT.hud.onEvent({ t: 'sp', k: 'tr', name: 'タイランレイブ' }); const stdCut = BELT.hud.cutinText;
    ok('演出：タイランレイブのカットインは標準以上だけ（低は出ない）', lowCut === null && stdCut === 'タイランレイブ', { lowCut, stdCut }); }
  { V.setQuality(1); CF_BELT.restart(1); const w5 = CF_BELT.world; w5.quiet = false; BELT.sim.spawn(w5, 'thug', 1); const p5 = w5.pl[0], e5 = w5.en.find(x => x.alive); w5.st.trig = 99; e5.entered = true; e5.lane = p5.lane; p5.f.facing = 1; e5.f.x = p5.f.x + .7; e5.f.facing = -1; e5.f.hp = e5.hpMax = 999;
    let thrown = null; const l0 = V.landCount; V.frame(0); w5.ev.length = 0; BELT.sim.step(w5, [B.D | B.SP]); for (let i = 0; i < 200; i++) { e5.ai.st = 'retreat'; e5.ai.t = -9999; BELT.sim.step(w5, [0]); V.frame(0); w5.ev.length = 0; }
    const land = V.landCount - l0; try { w5.ev.push({ t: 'ko', x: 0, z: 0 }); V.frame(0); } catch (err) { thrown = String(err); }
    ok('演出：倒れて床に落ちた瞬間を見つけて衝撃の演出（1回）・倒した演出が例外なく動く', land === 1 && thrown === null, { land, thrown }); }
  V.setQuality(q0); P.lvl = lvl0; CF_BELT.restart(1); return out; }"""
REPLAY = """() => { CF_BELT.restart(2); const w = CF_BELT.world; CF_BELT.bot(true);
  for (let i = 0; i < 3600 && !w.st.clear && !w.st.over; i++) BELT.sim.step(w, BELT.controls.sample(w));
  CF_BELT.bot(false); return [(CF_BELT.verify().ok ? 'PASS ' : 'FAIL ') + '同じ入力で再生して一致']; }"""

TWO_JS = (SPECIALS, LANEVIEW, QUALITY, TEAMSYNC, REPLAY, CPU, STAGE2) # 本番の設定（通常技は P・S の2つ）で確かめるもの

def serve(route):
    path = route.request.url.split('?')[0].replace('http://localhost:8765', '')
    f = ROOT + path + ('index.html' if path.endswith('/') else '')
    if f.endswith('three.min.js'): return route.fulfill(path=NM + 'build/three.min.js', content_type='application/javascript')
    if f.endswith('GLTFLoader.js'): return route.fulfill(path=NM + 'examples/js/loaders/GLTFLoader.js', content_type='application/javascript')
    if os.path.isfile(f): return route.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    return route.fulfill(status=404, body='')

results, errors = [], []
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    for players, scripts in (('p=1', [JS, JS3, EXTRA1, EXTRA3, HEAVY, GG, GG2, SWORD, SPECIALS, LANEVIEW, QUALITY, REPLAY, JS5, JS6]), ('p=2', [JS2, JS4, EXTRA2, TEAMSYNC, REPLAY, MUSIC]), ('cpu=1', [CPU, REPLAY]), ('p=1', [STAGE2, STAGE3, HAZ, FOE, BONUS])):
        ctx = browser.new_context(viewport={'width': 390, 'height': 780})
        for pattern in ('**/three.min.js', '**/GLTFLoader.js', 'http://localhost:8765/**'): ctx.route(pattern, serve)
        page = ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: errors.append('console: ' + m.text[:200]) if m.type == 'error' and ('shader' in m.text.lower() or 'WebGLProgram' in m.text) else None) # シェーダーのコンパイルエラーも拾う（画面が壊れるため）
        page.goto(f'http://localhost:8765/tonton-belt/index.html?mode=belt&seed=1&{players}')
        page.wait_for_function('window.CF_BELT && CF_BELT.world', timeout=120000); page.evaluate('() => CF_BELT.pause()')
        for js in scripts:
            page.evaluate('(o) => { BELT.TUNING.startSword = o[0]; BELT.TUNING.normals = o[1]; }', [js in (SWORD, REPLAY), 'two' if js in TWO_JS else 'all']) # 剣：前からの確かめは素手で。通常技：前からの確かめは5ボタン（all）、新しい確かめと自動プレイは2つ（two＝本番）
            for line in page.evaluate(js): print(line, flush=True); results.append(line)
        ctx.close()
    browser.close()
results.append(('FAIL ' if errors else 'PASS ') + 'ページのエラー'); print(results[-1], errors[:3] or '')
ng = sum(r.startswith('FAIL') for r in results)
print(f'PASS {len(results) - ng} / FAIL {ng}'); sys.exit(1 if ng else 0)
