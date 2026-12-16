// ダンジョン（tonton-dungeon/diablo/）の確認。リポジトリ直下で：node tonton-dungeon/diablo/tests/check.js
// サーバーは立てず、リポジトリのファイルをそのまま返す。three.js は THREE_DIR（既定 node_modules/three/）から読む（CDN に出られない環境用）
// 確かめること：1 ダンジョンの形（全部の部屋に歩いて行ける） 2 技が当たる（T の4ボタン） 3 ボス→階段→次の階
//               4 自動で遊ばせて、同じ種・同じ入力で再生したら途中のハッシュが全部同じ 5 ページのエラーがない
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..'), NM = process.env.THREE_DIR || path.join(ROOT, 'node_modules/three/');
const TYPES = { html: 'text/html', js: 'application/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', glb: 'model/gltf-binary', wav: 'audio/wav', mp3: 'audio/mpeg' };
const TEST = async () => {
  const FIST = (atk, fx) => ({ id: 900000 + atk, slot: 'fist', base: 1, tier: 1, rar: 0, ilvl: 1, bv: atk, atk, aff: [], fx: fx || null });
  const w = ms => new Promise(r => setTimeout(r, ms)), R = [], ok = (name, pass, info) => R.push([pass ? 'PASS' : 'FAIL', name, info || '']);
  for (let i = 0; i < 300 && !(window.CF_DIABLO && CF_DIABLO.active && CF_DIABLO.world); i++) await w(200);
  document.getElementById('hello')?.classList.remove('on');
  // 1 形：スタートから全部の部屋と階段へ歩いて行けるか（いくつかの種で）
  for (const sd of [1, 7, 11, 42, 99]) {
    CF_DIABLO.restart(sd); const W = CF_DIABLO.world, D = W.dg, t = DIA.TUNING.tile, seen = new Uint8Array(D.W * D.H), s0 = Math.floor(D.start.pz / t) * D.W + Math.floor(D.start.px / t), q = [s0]; seen[s0] = 1;
    for (let i = 0; i < q.length; i++) { const k = q[i], x = k % D.W, y = (k / D.W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (y + b) * D.W + x + a; if (x + a >= 0 && x + a < D.W && y + b >= 0 && y + b < D.H && !D.tiles[n] && !seen[n]) { seen[n] = 1; q.push(n); } } }
    const miss = D.rooms.filter(r => { for (let j = r.y0; j < r.y0 + r.h; j++) for (let i = r.x0; i < r.x0 + r.w; i++) if (seen[j * D.W + i]) return false; return true; }).length;
    const st = D.stairs && seen[Math.floor(D.stairs.pz / t) * D.W + Math.floor(D.stairs.px / t)];
    ok('ダンジョンの形 種' + sd, miss === 0 && D.rooms.some(r => r.boss) && st, D.rooms.length + '部屋 ' + D.rooms.map(r => r.kind).join(','));
  }
  // 2 技が当たる：目の前に敵を1体置いて、ボタンを1回
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT; W.quiet = true;
    for (const [btn, d, want] of [['LP', .7, 'jab'], ['RP', .7, 'cross'], ['LK', .9, 'fkick'], ['RK', .9, 'hkick']].map(([a, b, c]) => [a, b, CF_CORE.NORMALS.T[c].name])) {
      DIA.sim.spawn(W, 'thug', p.px + d, p.pz, 99); const e = W.en.find(x => x.alive && x.room === 99); e.ai.seen = true; e.ai.cool = 9999; e.ai.st = 'idle'; DIA.ENEMIES.thug.guard0 = DIA.ENEMIES.thug.guard; DIA.ENEMIES.thug.guard = 0;
      p.ang = 0; p.lock = -1; const hp0 = e.f.hp; let name = '';
      for (let i = 0; i < 40; i++) { DIA.sim.step(W, [i === 1 ? B[btn] : 0]); if (p.f.atk) name = p.f.atk.def.name; }
      DIA.ENEMIES.thug.guard = DIA.ENEMIES.thug.guard0; ok('技が当たる ' + btn, name === want && e.f.hp < hp0, name + ' ' + (hp0 - e.f.hp) + 'ダメージ');
      e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; p.f.state = 'idle'; p.f.atk = null; p.f.stun = 0;
    }
    // メリケンサック：拳の技（ジャブ）だけ強くなり、蹴りは変わらない
    const dmgOf = (btn, d) => { DIA.sim.spawn(W, 'thug', p.px + d, p.pz, 99); const e = W.en.find(x => x.alive && x.room === 99); e.ai.seen = true; e.ai.cool = 9999; DIA.ENEMIES.thug.guard = 0; p.ang = 0; p.lock = -1; const hp0 = e.f.hp;
      for (let i = 0; i < 40; i++) DIA.sim.step(W, [i === 1 ? B[btn] : 0]); DIA.ENEMIES.thug.guard = DIA.ENEMIES.thug.guard0; e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; p.f.state = 'idle'; p.f.atk = null; return hp0 - e.f.hp; };
    DIA.sim.equip(p, FIST(50)); const jab = dmgOf('LP', .7), kick = dmgOf('LK', .9); p.gear = {}; DIA.sim.equip(p, null);
    const jab0 = dmgOf('LP', .7), kick0 = dmgOf('LK', .9); ok('メリケンサックは拳だけ（+50%）', jab > jab0 * 1.4 && kick === kick0, 'ジャブ ' + jab0 + '→' + jab + '・前蹴り ' + kick0 + '→' + kick);
    // 後ろからはガードできない（敵が後ろ、プレイヤーは前を向いて後ろを押している）
    DIA.sim.spawn(W, 'thug', p.px - .7, p.pz, 99); const e = W.en.find(x => x.alive && x.room === 99); e.ai.seen = true; e.ai.cool = 9999; e.ang = 0; p.ang = 0;
    e.f.startAtk(DIA.MV.e_jab); let r = ''; for (let i = 0; i < 20; i++) { p.ang = 0; DIA.sim.step(W, [B.L]); if (p.f.state === 'hit' || p.f.state === 'block') { r = p.f.state; break; } }
    ok('後ろからはガードできない', r === 'hit', r); e.alive = false; e.gone = true; e.room = -1;
  }
  // ガードボタンと足払い
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT; W.quiet = true;
    const put = d => { DIA.sim.spawn(W, 'thug', p.px + d, p.pz, 99); const e = W.en.find(x => x.alive && x.room === 99); e.ai.seen = true; e.ai.cool = 9999; e.ang = Math.PI; p.ang = 0; p.lock = -1; p.f.state = 'idle'; p.f.atk = null; p.f.stun = 0; p.f.hp = 100; return e; };
    const kill = e => { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; for (let i = 0; i < 60; i++) DIA.sim.step(W, [0]); };
    for (const [bit, mv, want] of [['GRD', 'e_fkick', 'block'], ['CR', 'e_sweep', 'block'], ['GRD', 'e_sweep', 'hit'], ['CR', 'e_jab', 'miss']]) {
      const e = put(.7), x = p.px; DIA.sim.step(W, [B[bit]]); const still = Math.abs(p.px - x) < .01; e.f.startAtk(DIA.MV[mv]); let r = 'miss';
      for (let i = 0; i < 30; i++) { DIA.sim.step(W, [B[bit]]); if (r === 'miss' && p.f.state === 'block') r = 'block'; if (r === 'miss' && p.f.hp < 100) r = 'hit'; }
      ok((bit === 'GRD' ? '上ガード' : '下ガード') + ' 対 ' + DIA.MV[mv].name, r === want && still, r); kill(e); }
    const e = put(.9), seen = []; for (let i = 0; i < 70; i++) { DIA.sim.step(W, [i === 1 || i === 14 ? B.LK : 0]); const n = p.f.atk && p.f.atk.def.name; if (n && seen[seen.length - 1] !== n) seen.push(n); }
    ok('左K→左K で足払い', seen.join('>') === CF_CORE.NORMALS.T.fkick.name + '>足払い', seen.join('>')); kill(e);
    const seen2 = []; for (let i = 0; i < 20; i++) { DIA.sim.step(W, [B.CR | (i === 3 ? B.LK : 0)]); const n = p.f.atk && p.f.atk.def.name; if (n && !seen2.includes(n)) seen2.push(n); }
    ok('下ガード中の攻撃はしゃがみ技にならない', seen2.length >= 1 && !Object.values(CF_CORE.NORMALS.T).some(m => m.crouch && seen2.includes(m.name)), seen2.join()); }
  // 追加要素：叩きつけ・巻き込み・強化・覚える技・特殊効果・証拠・特殊な部屋・新しい敵・事件解決
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT, t = DIA.TUNING.tile, D = W.dg; W.quiet = true;
    const put = (x, z, kind) => { DIA.sim.spawn(W, kind || 'thug', x, z, 99); const e = W.en.find(v => v.alive && v.room === 99 && !v.used); e.used = 1; e.ai.seen = true; e.ai.cool = 9999; e.ai.st = 'idle'; return e; };
    const clear = () => { W.en.forEach(e => { if (e.room === 99) { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; } e.used = 0; }); p.f.state = 'idle'; p.f.atk = null; p.f.stun = 0; p.lock = -1; };
    const fly = (e, ang) => { e.ang = ang; const f = e.f; f.state = 'down'; f.air = true; f.y = .6; f.vy = 2; f.vx = -4; f.stun = 40; };
    const g0 = DIA.ENEMIES.thug.guard; DIA.ENEMIES.thug.guard = 0;
    const r0 = D.rooms[0]; let row = -1; for (let j = r0.y0; j < r0.y0 + r0.h; j++) if (D.tiles[j * D.W + r0.x0 - 1] === 1) { row = j; break; }
    p.px = (r0.x0 + 4.5) * t; p.pz = (r0.y0 + .5) * t;
    let e = put((r0.x0 + .6) * t, (row + .5) * t), hp0 = e.f.hp; fly(e, 0); for (let i = 0; i < 30; i++) DIA.sim.step(W, [0]);
    ok('吹き飛んだ敵を壁に叩きつける', e.slam === 1 && e.f.hp < hp0, (hp0 - e.f.hp) + 'ダメージ'); clear();
    e = put((r0.cx + .5) * t, (r0.cy + .5) * t); const e2 = put((r0.cx + .5) * t - .55, (r0.cy + .5) * t); fly(e, 0); for (let i = 0; i < 6; i++) DIA.sim.step(W, [0]);
    ok('飛んだ敵がほかの敵を巻き込む', ['down', 'ko'].includes(e2.f.state), e2.f.state); clear(); for (let i = 0; i < 60; i++) DIA.sim.step(W, [0]);
    // 強化
    DIA.sim.offerPerks(W); const op = W.st.choose.opts.slice(); DIA.sim.step(W, [0]); DIA.sim.step(W, [B.LP]);
    ok('階ごとの強化：3つから選ぶ', op.length === 3 && !W.st.choose && (p.pk[op[0]] || op[0] === 'heal'), op.join(',') + ' → ' + JSON.stringify(p.pk));
    p.pk = {}; p.px = (r0.cx + .5) * t; p.pz = (r0.cy + .5) * t; p.hpMax = 100; p.f.hp = 100;
    const names = (btns, d) => { const e = put(p.px + d, p.pz); p.ang = 0; const seen = []; for (let i = 0; i < 60; i++) { DIA.sim.step(W, [btns[i] || 0]); const n = p.f.atk && p.f.atk.def.name; if (n && seen[seen.length - 1] !== n) seen.push(n); } clear(); for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]); return seen.join('>'); };
    ok('強化なしでは右P→右P は出ない', names({ 1: B.RP, 10: B.RP }, .7) === CF_CORE.NORMALS.T.cross.name);
    p.pk.upper = 1; p.pk.tatsu = 1;
    let s1 = names({ 1: B.RP, 10: B.RP }, .7); ok('アッパー習得：右P→右P', s1 === CF_CORE.NORMALS.T.cross.name + '>アッパー', s1);
    s1 = names({ 1: B.RK, 15: B.RK }, .9); ok('旋風脚習得：右K→右K', s1 === CF_CORE.NORMALS.T.hkick.name + '>旋風二段脚', s1); p.pk = {};
    // メリケンサックの特殊効果（出血）
    DIA.sim.equip(p, FIST(10, 'bleed')); e = put(p.px + .7, p.pz); p.ang = 0; for (let i = 0; i < 14; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0]);
    const b1 = e.bleed, h1 = e.f.hp; for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]); ok('特殊効果：出血で体力が減り続ける', b1 > 0 && e.f.hp < h1, h1.toFixed(1) + '→' + e.f.hp.toFixed(1)); clear(); p.gear = {}; DIA.sim.equip(p, null);
    for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]);
    // 証拠：ガラスケースを割る → 拾う → ボスが弱る
    const cp = W.props.filter(q => q.clue); ok('証拠のガラスケースが1階に1つ', cp.length === 1);
    const pr = cp[0]; p.px = pr.px - .7; p.pz = pr.pz; p.ang = 0; p.lock = -1; for (let i = 0; i < 20; i++) { p.ang = 0; p.lock = -1; DIA.sim.step(W, [i === 1 ? B.LP : 0]); }
    const ci = W.items.find(i => i.kind === 'clue'); if (ci) { p.px = ci.px; p.pz = ci.pz; DIA.sim.step(W, [0]); }
    ok('証拠を拾う', W.score.clues === 1 && W.st.clue && !W.items.some(i => i.kind === 'clue'), 'clues ' + W.score.clues);
    const bs = put(p.px + 3, p.pz, 'boss'); ok('証拠があるとボスの体力が減る', bs.hpMax === Math.round(DIA.ENEMIES.boss.hp * DIA.TUNING.clueBoss), '' + bs.hpMax); clear();
    // 新しい敵とボス（出して少し動かす）
    for (const k of ['boxer', 'rusher', 'grappler', 'boss2']) { const x = put(p.px + 1.5, p.pz, k); x.ai.cool = 0; }
    for (let i = 0; i < 120; i++) DIA.sim.step(W, [0]); ok('新しい敵・ボスが動く', W.en.filter(e => e.room === 99 && e.alive).length >= 4); clear(); p.f.hp = 100; p.down = false;
    const er = DIA.TUNING.eliteRate; DIA.TUNING.eliteRate = 1; W.depth = 2; e = put(p.px + 2, p.pz); DIA.TUNING.eliteRate = er; W.depth = 1;
    ok('強敵（2階から）', e.elite && e.hpMax > DIA.ENEMIES.thug.hp * 1.5, '' + e.hpMax); clear();
    DIA.ENEMIES.thug.guard = g0; }
  // 特殊な部屋：いろいろな種で出てくるか。挑戦部屋のごほうび・闘技場の波
  { const kinds = new Set(); let chSeed = 0, arSeed = 0; for (let sd = 1; sd < 60; sd++) { const D = DIA.dungeon.generate({ rng: sd }, 1); D.rooms.forEach(r => { kinds.add(r.kind); if (r.special === 'challenge' && !chSeed) chSeed = sd; if (r.special === 'arena' && !arSeed) arSeed = sd; }); }
    ok('特殊な部屋が出る', ['vault', 'challenge', 'arena', 'rest'].every(k => kinds.has(k)), [...kinds].join(','));
    CF_DIABLO.restart(7); await w(100); let W = CF_DIABLO.world; W.quiet = true;
    let r = W.dg.rooms.find(r => r.special === 'challenge') || Object.assign(W.dg.rooms[1], { special: 'challenge' }); r.active = true; r.queue = []; r.timer = 100; const n0 = W.items.length; DIA.sim.step(W, [0]);
    ok('挑戦部屋：時間内に全滅でごほうび', r.cleared && W.items.length > n0);
    r = W.dg.rooms.find(q => q !== r && !q.boss && q.id) || W.dg.rooms[2]; Object.assign(r, { special: 'arena', active: true, cleared: false, queue: [], wave: 1 }); DIA.sim.step(W, [0]);
    ok('闘技場：倒すと次の波', r.wave === 2 && r.queue.length > 0, 'wave ' + r.wave); }
  // 事件解決：5階の黒幕
  { const W = CF_DIABLO.world, p = W.pl[0], t = DIA.TUNING.tile; W.quiet = true; DIA.world.newFloor(W, 5); const br = W.dg.rooms.find(r => r.boss); p.px = (br.cx + .5) * t; p.pz = (br.cy + 2.5) * t;
    for (let i = 0; i < 30; i++) DIA.sim.step(W, [0]); const b = W.st.boss; ok('5階のボスは黒幕', !!b && b.kind === 'boss3', b && b.kind);
    if (b) { b.f.hp = 0; b.f.state = 'ko'; } for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]); ok('黒幕を倒すと事件解決', W.st.solved && W.dg.stairs.open); }
  // 爽快感：袋叩きしない・まとめて当たる・自動で向く・雑魚はもろい・全方位はゲージ
  CF_DIABLO.restart(17); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT, t = DIA.TUNING.tile; W.quiet = true; const r0 = W.dg.rooms[0]; p.px = (r0.cx + .5) * t; p.pz = (r0.cy + .5) * t; p.f.hp = 999; p.hpMax = 999;
    const put = (x, z, k) => { DIA.sim.spawn(W, k || 'thug', x, z, 99); const e = W.en.find(v => v.alive && v.room === 99 && !v.used); e.used = 1; e.ai.seen = true; return e; };
    const clear = () => { W.en.forEach(e => { if (e.room === 99) { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; } e.used = 0; }); p.f.state = 'idle'; p.f.atk = null; p.f.stun = 0; p.lock = -1; };
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; put(p.px + Math.cos(a) * 1.4, p.pz + Math.sin(a) * 1.4); }
    let most = 0; for (let i = 0; i < 600; i++) { DIA.sim.step(W, [0]); const n = W.en.filter(e => e.alive && e.room === 99 && e.f.state === 'attack').length; most = Math.max(most, n); }
    ok('囲まれても殴ってくるのは1体ずつ', most <= 1, '最大' + most + '体'); clear(); for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]);
    const es = [-.5, 0, .5].map(z => { const e = put(p.px + .75, p.pz + z); e.ai.cool = 9999; e.ai.st = 'idle'; return e; }); const hs = es.map(e => e.f.hp); p.ang = 0;
    for (let i = 0; i < 20; i++) DIA.sim.step(W, [i === 1 ? B.RK : 0]); const n = es.filter((e, i) => e.f.hp < hs[i]).length;
    ok('キックは前の数体にまとめて当たる', n >= 2, n + '体'); clear(); for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]);
    let e = put(p.px - .8, p.pz); e.ai.cool = 9999; e.ai.st = 'idle'; p.ang = 0; p.lock = -1; const h1 = e.f.hp; for (let i = 0; i < 20; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0]);
    ok('攻撃を押すと後ろの敵へ向く', e.f.hp < h1); clear(); for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]);
    e = put(p.px + .75, p.pz); e.ai.cool = 9999; e.ai.st = 'idle'; let k = 0; for (let j = 0; j < 8 && e.f.hp > 0; j++) { k++; for (let i = 0; i < 24; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0]); p.px = e.px - .75; p.pz = e.pz; p.ang = 0; }
    ok('チンピラはジャブ3〜4発で倒れる', e.f.hp <= 0 && k <= 4, k + '発'); clear(); for (let i = 0; i < 60; i++) DIA.sim.step(W, [0]);
    e = put(p.px + .75, p.pz); e.ai.cool = 0; p.rage = 0; let inv = 0; for (let i = 0; i < 200; i++) { DIA.sim.step(W, [B.R]); if (p.f.state !== 'hit' && p.f.inv > 0 && i > 5) inv = 1; }
    ok('食らったあと少し無敵', inv === 1); ok('食らうと全方位のゲージが溜まる', p.rage > 0, '' + p.rage.toFixed(1)); clear(); for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]);
    const hpA = p.f.hp; p.rage = 0; for (let i = 0; i < 10; i++) DIA.sim.step(W, [i === 1 ? B.ALL : 0]); ok('ゲージが空なら全方位は出ない', !(p.f.atk && p.f.atk.def.name === '全方位'));
    p.rage = 100; for (let i = 0; i < 10; i++) DIA.sim.step(W, [i === 1 ? B.ALL : 0]); ok('ゲージ満タンで全方位（体力は減らない）', p.rage === 0 && p.f.hp === hpA); }
  // モンスターの巣のモンスター：出て、見た目が差し替わる（読み込みは画面側で、遊びは人の形と同じ動き）
  CF_DIABLO.restart(19); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0]; W.quiet = true; DIA.sim.spawn(W, 'monster', p.px + 2, p.pz, 99); const e = W.en.find(v => v.alive && v.room === 99);
    ok('モンスターが出る（名前つき）', e && e.kind === 'monster' && DIA.MONSTERS[e.mon] && e.title === DIA.MONSTERS[e.mon].name, e && e.title);
    let n = 0; for (let i = 0; i < 60 && !n; i++) { await w(250); n = DIA.view.monLoaded(); }
    ok('モンスターの巣の見た目に差し替わる', n >= 1, n + '体'); e.alive = false; e.gone = true; e.room = -1;
    const kinds = new Set(); for (let sd = 1; sd < 80; sd++) DIA.dungeon.generate({ rng: sd }, 1).rooms.forEach(r => kinds.add(r.kind)); ok('モンスターの巣の部屋が出る', kinds.has('nest')); }
  // ハクスラ：装備の生成・拾う・レベル・持ち物の操作の再生
  CF_DIABLO.restart(11); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT; W.quiet = true;
    const L = []; for (let i = 0; i < 400; i++) L.push(DIA.world.gear(W, 8, 0, 0, 0)); const by = [0, 1, 2, 3].map(r => L.filter(x => x.rar === r).length);
    ok('装備：レア度が散らばる（普通・魔法・レア・伝説）', by[0] > by[1] && by[1] > by[2] && by[2] > 0 && by[3] >= 0, by.join('/'));
    ok('装備：4つの部位が出る', DIA.SLOTS.every(sl => L.some(x => x.slot === sl)));
    ok('装備：レアは能力が3〜4つ', L.filter(x => x.rar === 2).every(x => x.aff.length >= 3 && x.aff.length <= 4 && new Set(x.aff.map(a => a[0])).size === x.aff.length));
    ok('装備：名前と説明が出せる', L.every(x => DIA.gearName(x) && DIA.gearLines(x).length >= 1), DIA.gearName(L.find(x => x.rar === 2) || L[0]));
    const shoe = DIA.world.gear(W, 3, 0, p.px, p.pz); shoe.slot = 'shoes'; shoe.base = 0; shoe.bv = 10; shoe.aff = []; shoe.rar = 0; W.items.push(shoe); DIA.sim.step(W, [0]);
    ok('拾う：何もない部位は自動で装備', p.gear.shoes && p.gear.shoes.id === shoe.id && p.S.kick === 10);
    const worse = Object.assign({}, shoe, { id: W.nextId++, bv: 5, px: p.px, pz: p.pz }); W.items.push(worse); DIA.sim.step(W, [0]);
    ok('拾う：弱い物は持ち物へ', p.bag.length === 1 && p.gear.shoes.id === shoe.id);
    const hp0 = p.hpMax, ch = { id: W.nextId++, kind: 'gear', slot: 'charm', base: 0, rar: 1, ilvl: 1, bv: 10, aff: [['hp', 10]], fx: null, px: p.px, pz: p.pz }; W.items.push(ch); DIA.sim.step(W, [0]);
    ok('お守りの体力で上限が上がる', p.hpMax === hp0 + 20, hp0 + '→' + p.hpMax);
    const lv0 = p.lv; DIA.sim.gainXp(W, p, DIA.world.xpNeed(p.lv) + 1); ok('経験値でレベルが上がる', p.lv === lv0 + 1 && p.hpMax === hp0 + 20 + DIA.TUNING.lvHp);
    DIA.sim.act(W, { pi: 0, c: 'eq', id: worse.id }); ok('持ち物から装備を入れ替える', p.gear.shoes.id === worse.id && p.bag[0].id === shoe.id && p.S.kick === 5);
    // 持ち越し：保存の装備で始まり、遊んでいる途中の付け外しも再生で一致する
    CF_DIABLO.save.hero[0] = { lv: 3, xp: 0, gear: { shoes: Object.assign({}, shoe, { id: 777001 }) } }; CF_DIABLO.restart(13); const W4 = CF_DIABLO.world;
    ok('保存のレベル・装備で始まる', W4.pl[0].lv === 3 && W4.pl[0].gear.shoes && W4.pl[0].S.kick === 10);
    CF_DIABLO.bot(true); await w(3000); DIA.sim.act(W4, { pi: 0, c: 'un', slot: 'shoes' }); await w(2000); DIA.sim.act(W4, { pi: 0, c: 'eq', id: 777001 }); await w(2000); DIA.sim.act(W4, { pi: 0, c: 'un', slot: 'shoes' }); await w(1500); CF_DIABLO.bot(false);
    const S4 = JSON.stringify(W4.pl[0].gear), v = CF_DIABLO.verify(); ok('持ち物の操作も再生で一致', v.ok && v.n >= 2, v.n + '回');
    ok('再生後も装備が同じ', JSON.stringify(CF_DIABLO.world.pl[0].gear) === S4 && !CF_DIABLO.world.pl[0].gear.shoes);
    CF_DIABLO.restart(3); const W3 = CF_DIABLO.world; W3.quiet = true; const er = DIA.TUNING.eliteRate; DIA.TUNING.eliteRate = 1; W3.depth = 3; DIA.sim.spawn(W3, 'thug', W3.pl[0].px + 3, W3.pl[0].pz, 99); DIA.TUNING.eliteRate = er;
    const el = W3.en.find(e => e.alive && e.room === 99); ok('強敵には性質が付く', el && el.elite && DIA.ELITE_KEYS.includes(el.mod), el && el.mod);
    CF_DIABLO.resetSave(); }
  // 助け合い（2人の状態を作って確かめる）
  await CF_DIABLO.stop(); await CF_DIABLO.start({ players: 2 }); await w(500);
  { const fresh = () => { CF_DIABLO.restart(7); const W = CF_DIABLO.world; W.quiet = true; return W; }, B = DIA.BIT;
    const put = (W, x, z) => { DIA.sim.spawn(W, 'thug', x, z, 99); const e = W.en.find(v => v.alive && v.room === 99 && !v.used); e.used = 1; e.ai.seen = true; e.ai.cool = 9999; DIA.ENEMIES.thug.guard = 0; return e; };
    const done = W => W.en.forEach(e => { e.used = 0; });
    let W = fresh(), [a, b] = W.pl; let e = put(W, a.px + .7, a.pz); b.px = a.px - 3; a.ang = 0; e.lastBy = 1; e.f.y = .5; e.f.state = 'hit'; e.f.air = true; e.f.stun = 30;
    for (let i = 0; i < 30; i++) DIA.sim.step(W, [i === 1 ? B.RP : 0, 0]); ok('トス', e.tossN >= 1 && W.score.pts >= 300, 'toss ' + e.tossN); done(W);
    W = fresh(); [a, b] = W.pl; a.f.hp = 50; b.f.hp = 50; W.items.push({ id: 9999, kind: 'heal', heal: 'donut', px: a.px, pz: a.pz }); b.px = a.px - 2; DIA.sim.step(W, [0, 0]); ok('回復を分ける', a.f.hp > 50 && b.f.hp > 50, a.f.hp + ' / ' + b.f.hp);
    W = fresh(); [a, b] = W.pl; e = put(W, a.px + .7, a.pz); b.px = a.px + 1.5; b.pz = a.pz; a.ang = 0; b.hurtBy = e.id; b.f.state = 'hit'; b.f.stun = 60;
    for (let i = 0; i < 20; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0, 0]); ok('救出', W.score.pts >= 500, '' + W.score.pts); done(W);
    W = fresh(); [a, b] = W.pl; DIA.sim.step(W, [0, 0]); ok('背中合わせ', W.together === true);
    W = fresh(); [a, b] = W.pl; e = put(W, a.px + 2.5, a.pz); e.f.hp = 90; W.team = 100; const hp = e.f.hp, ha = a.f.hp; for (let i = 0; i < 5; i++) DIA.sim.step(W, [i === 1 ? B.ALL : 0, i === 3 ? B.ALL : 0]); ok('合体技', W.team === 0 && e.f.hp <= hp - 40 && a.f.hp === ha, hp + '→' + e.f.hp); done(W);
    W = fresh(); [a, b] = W.pl; W.team = 100; const h0 = a.f.hp; a.rage = 100; for (let i = 0; i < 40; i++) DIA.sim.step(W, [i === 1 ? B.ALL : 0, 0]); ok('相方がそろわなければ普通の全方位', W.team === 100 && a.rage === 0, '' + a.rage);
    W = fresh(); [a, b] = W.pl; a.bag = [FIST(15)]; b.gear = {}; DIA.sim.equip(b, null); DIA.sim.step(W, [B.GIVE, 0]); ok('装備を渡す（持ち物から）', b.gear.fist && b.gear.fist.bv === 15 && !a.bag.length);
    CF_DIABLO.restart(5); CF_DIABLO.bot(true); await w(12000); CF_DIABLO.bot(false); const v = CF_DIABLO.verify(); ok('2人：同じ入力で再生して一致', v.ok && v.n >= 3, v.n + '回'); }
  await CF_DIABLO.stop(); await CF_DIABLO.start({ players: 1 }); await w(500);
  // 3 ボスを倒す → 階段が開く → 踏むと次の階
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], t = DIA.TUNING.tile; W.quiet = true; const br = W.dg.rooms.find(r => r.boss); p.px = (br.cx + .5) * t; p.pz = (br.cy + 2.5) * t;
    for (let i = 0; i < 30; i++) DIA.sim.step(W, [0]);
    const b = W.st.boss; ok('ボスが出る', !!b && b.kind === 'boss'); if (b) { b.f.hp = 0; b.f.state = 'ko'; } for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]);
    ok('ボスを倒すと階段が開き、メリケンサックが落ちる', W.dg.stairs.open && W.items.some(i => i.kind === 'gear' && i.rar >= 2));
    p.px = W.dg.stairs.px; p.pz = W.dg.stairs.pz; p.f.state = 'idle'; for (let i = 0; i < 60; i++) DIA.sim.step(W, [0]);
    ok('階段で次の階へ', W.depth === 2, '地下' + W.depth + '階'); }
  // 4 自動で遊ばせて、再生の一致
  // 鉄拳らしさ（DESIGN 15章）：10連・ヒート・カウンター・壁やられ・スクリュー・雷神拳・パワークラッシュ
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT, t = DIA.TUNING.tile, D = W.dg; W.quiet = true;
    const put = (x, z, hp) => { DIA.sim.spawn(W, 'thug', x, z, 99); const e = W.en.find(v => v.alive && v.room === 99 && !v.used); e.used = 1; e.ai.seen = true; e.ai.cool = 9999; e.ai.st = 'idle'; if (hp) { e.hpMax = hp; e.f.hp = hp; } return e; };
    const clear = () => { W.en.forEach(e => { if (e.room === 99) { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; } e.used = 0; }); const f = p.f; f.state = 'idle'; f.atk = null; f.stun = 0; f.inv = 0; f.hp = 100; p.lock = -1; p.heat = 0; p.heatT = 0; for (let i = 0; i < 30; i++) DIA.sim.step(W, [0]); };
    const r0 = D.rooms[0], cx = (r0.cx + .5) * t, cz = (r0.cy + .5) * t; p.px = cx; p.pz = cz; p.ang = 0;
    // 10連
    let e = put(cx + .7, cz, 999); const seq = ['LP', 'RP', 'LP', 'RP', 'LK', 'RK', 'LK', 'RK', 'LP', 'RP'], seen = [];
    let si = 0, lastA = null; for (let i = 0; i < 260; i++) { const a = p.f.atk; let k = 0; if (i === 1) { k = B[seq[0]]; si = 1; } else if (a && a.contact && a !== lastA && si < 10) { k = B[seq[si++]]; lastA = a; } // 当たったら次のボタン
      DIA.sim.step(W, [k]); const n = p.f.atk && p.f.atk.def.name; if (n && seen[seen.length - 1] !== n) seen.push(n); }
    ok('10連コンボを最後まで出せる', seen.length === 10 && seen[9] === '十連・締め' && e.f.hp < 999, seen.length + '発 ' + (999 - e.f.hp) + 'ダメージ'); clear();
    // ヒート：満タンで押すとバースト（周りの雑魚が倒れる）→ もう一度でスマッシュ
    const a1 = put(cx + 1, cz), a2 = put(cx - 1.2, cz + .4); p.heat = DIA.TUNING.heatMax; DIA.sim.step(W, [B.HEAT]); DIA.sim.step(W, [0]);
    const burst = p.heatT > 0 && ['down', 'ko'].includes(a1.f.state) && ['down', 'ko'].includes(a2.f.state);
    for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]); const hp0 = put(cx + .9, cz, 50).f.hp, dmgJab = (() => { const q = W.en.find(v => v.used && v.f.hp === hp0); return q; })();
    let sm = ''; for (let i = 0; i < 30; i++) { DIA.sim.step(W, [i === 1 ? B.HEAT : 0]); if (p.f.atk && !sm) sm = p.f.atk.def.name; }
    ok('ヒート：バースト→スマッシュ', burst && sm === 'ヒートスマッシュ' && p.heatT === 0 && dmgJab.f.hp < hp0, sm + ' 残り' + dmgJab.f.hp); clear();
    ok('ヒート：左P＋右P の同時押しでも出る', (() => { p.heat = DIA.TUNING.heatMax; DIA.sim.step(W, [B.LP | B.RP]); DIA.sim.step(W, [0]); const r = p.heatT > 0; clear(); return r; })());
    ok('ヒート：当てると溜まる', (() => { put(cx + .7, cz, 999); for (let i = 0; i < 30; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0]); const r = p.heat > 0; clear(); return r; })());
    // カウンターヒット：敵の出だしに当てると崩れる
    e = put(cx + .7, cz, 200); e.ang = Math.PI; e.f.startAtk(DIA.MV.e_hkick); let cr = false; for (let i = 0; i < 30; i++) { DIA.sim.step(W, [i === 0 ? B.LP : 0]); if (e.f.crumple) cr = true; }
    ok('カウンターヒットで膝から崩れる', cr, e.f.state); clear();
    // 壁やられ：吹き飛んで壁に当たった敵は貼りつき、殴れる
    let row = -1; for (let j = r0.y0; j < r0.y0 + r0.h; j++) if (D.tiles[j * D.W + r0.x0 - 1] === 1) { row = j; break; }
    p.px = (r0.x0 + 4.5) * t; p.pz = (r0.y0 + .5) * t; e = put((r0.x0 + .6) * t, (row + .5) * t, 200); e.ang = 0; Object.assign(e.f, { state: 'down', air: true, y: .6, vy: 2, vx: -4, stun: 40 });
    let sp = false; for (let i = 0; i < 30; i++) { DIA.sim.step(W, [0]); if (e.f.wallSplat && e.f.state === 'hit') sp = true; }
    ok('壁やられ（WALL SPLAT）で貼りつく', sp && CF_CORE.hittable(e.f) !== false, e.f.state); clear(); p.px = cx; p.pz = cz; p.ang = 0;
    // スクリュー：空中の敵に上段回し蹴り
    e = put(cx + .8, cz, 200); Object.assign(e.f, { state: 'hit', air: true, y: .7, vy: 1.5, stun: 40 }); e.ang = Math.PI;
    for (let i = 0; i < 30; i++) DIA.sim.step(W, [i === 0 ? B.RK : 0]);
    ok('空中に上段回し蹴りでスクリュー', e.screwed === 1, 'screwed ' + e.screwed); clear();
    // 雷神拳：ジャブが当たった瞬間に必殺ボタン
    e = put(cx + .7, cz, 200); let hitF = -1, rj = '';
    for (let i = 0; i < 50; i++) { const b = i === 1 ? B.LP : hitF >= 0 && i === hitF + 1 ? B.SP : 0; DIA.sim.step(W, [b]); if (hitF < 0 && p.f.atk && p.f.atk.hitConfirm) hitF = i; if (p.f.atk && p.f.atk.def.name === '雷神拳') rj = '雷神拳'; }
    ok('当たった瞬間に必殺で雷神拳', rj === '雷神拳', 'hit@' + hitF); clear();
    e = put(cx + .7, cz, 200); rj = ''; for (let i = 0; i < 60; i++) { DIA.sim.step(W, [i === 1 ? B.LP : i === 30 ? B.SP : 0]); if (p.f.atk && p.f.atk.def.name === '雷神拳') rj = '雷神拳'; }
    ok('遅れたら雷神拳にならない', rj === '', rj); clear();
    // パワークラッシュ：殴られても止まらない
    e = put(cx + .7, cz, 200); e.ang = Math.PI; DIA.sim.step(W, [B.LK | B.RK]); const pc = p.f.atk && p.f.atk.def.name; e.f.startAtk(DIA.MV.e_jab); let kept = true, hurt = false;
    for (let i = 0; i < 12; i++) { DIA.sim.step(W, [0]); if (!(p.f.atk && p.f.atk.def.name === 'パワークラッシュ')) kept = false; if (p.f.hp < 100) hurt = true; }
    ok('パワークラッシュは殴られても止まらない', pc === 'パワークラッシュ' && kept && hurt, pc + ' hp' + p.f.hp); clear();
    // パリィ（2026-12-15）：当たる直前にガード入力を押すと無傷で弾く。自動ガードだけではパリィにならない。パリィ後の窓の中はダメージ2倍
    { const run = press => { const q = put(cx + .7, cz, 999); q.ang = Math.PI; p.ang = 0; q.f.startAtk(DIA.MV.e_jab); const st0 = q.f.atk.def.hits[0].st, pts0 = W.score.pts; let hitSeen = false;
        for (let i = 0; i < 40; i++) { const a = q.f.atk; DIA.sim.step(W, [press && a && a.f === st0 - 3 ? B.GRD : 0]); if (q.f.state === 'hit') hitSeen = true; }
        return { q, hitSeen, hp: p.f.hp, pts: W.score.pts - pts0, ctr: q.ctrT > 0 }; };
      const pr = run(true); ok('パリィ：当たる直前にガード入力を押すと、無傷で敵が崩れてカウンターの窓が開く', pr.hp === 100 && pr.hitSeen && pr.ctr && pr.pts >= DIA.TUNING.parryPts, 'hp ' + pr.hp + '・点 ' + pr.pts + '・窓 ' + pr.ctr);
      // 同じ敵で、窓を切った場合と開けた場合のダメージを比べる（窓の中は約2倍）
      const q = pr.q, hit1 = win => { q.f.hp = 999; q.f.state = 'idle'; q.f.stun = 0; q.f.crumple = false; q.f.combo = 0; q.ctrT = win ? 60 : 0; q.ctrPaid = false; for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]); q.f.hp = 999; q.f.combo = 0; q.ctrT = win ? 60 : 0; q.ctrPaid = false; DIA.sim.step(W, [B.LP]); for (let i = 0; i < 30; i++) DIA.sim.step(W, [0]); return 999 - q.f.hp; };
      const dOut = hit1(false), dIn = hit1(true); clear();
      ok('パリィ後のカウンター：窓の中はダメージが約2倍', dOut > 0 && dIn >= dOut * 1.6, '窓の中 ' + dIn + '・外 ' + dOut);
      ok('パリィ連鎖：1発目は等倍で連鎖1', pr.pts === DIA.TUNING.parryPts && W.chain === 1, '点 ' + pr.pts + '・連鎖 ' + W.chain);
      clear(); const p2 = run(true); ok('パリィ連鎖：2連鎖目から倍率がかかる（×' + (1 + DIA.TUNING.chainStep) + '）', W.chain === 2 && p2.pts >= Math.round(DIA.TUNING.parryPts * (1 + DIA.TUNING.chainStep)), '連鎖 ' + W.chain + '・点 ' + p2.pts + '・最大連鎖 ' + W.score.maxChain);
      clear(); const np = run(false); ok('自動ガードで立っているだけではパリィにならない', !np.ctr && !np.hitSeen, '窓 ' + np.ctr + '・ひるみ ' + np.hitSeen); clear();
      // 技ごとの違い：突進＝ガード不能（紫）。張り手＝大振りでパリィの受付が広い（橙）
      const runM = (mv, press, lead) => { clear(); p.px = cx; p.pz = cz; p.ang = 0; p.f.vx = 0; for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]); p.px = cx; p.pz = cz; p.f.inv = 0; p.f.hp = p.hpMax; const q = put(cx + .7, cz, 999); q.ang = Math.PI; p.ang = 0; q.f.startAtk(DIA.MV[mv]); const st0 = q.f.atk.def.hits[0].st; let ctr = false;
        for (let i = 0; i < 70; i++) { const a = q.f.atk; DIA.sim.step(W, [press && a && a.f === st0 - lead ? B.GRD : 0]); if (q.ctrT > 0) ctr = true; } const r = { hurt: p.hpMax - p.f.hp, ctr }; clear(); return r; };
      runM('e_rush', false, 0); // 助走：直前のテスト（ガードで押し戻された状態）の影響を流す
      const u0 = runM('e_rush', false, 0), u1 = runM('e_rush', true, 3), u2 = runM('e_rush', false, 0);
      ok('ガード不能（突進）：自動ガードでは防げない', u0.hurt > 0 && u2.hurt > 0, '受けたダメージ ' + u0.hurt + ' / ' + u2.hurt);
      ok('ガード不能（突進）：パリィもできない', u1.hurt > 0 && !u1.ctr, '受けたダメージ ' + u1.hurt + '・窓 ' + u1.ctr);
      const hv = runM('e_heavy', true, 11), jb = runM('e_jab', true, 11);
      ok('大振り（張り手）：早めに押してもパリィできる（ジャブでは間に合わない）', hv.ctr && hv.hurt === 0 && !jb.ctr, '張り手 窓 ' + hv.ctr + '・ダメージ ' + hv.hurt + ' ／ ジャブ 窓 ' + jb.ctr); }
  }
  // 爆発樽（DESIGN 16章）
  { let n = 0; for (const sd of [1, 7, 11]) { CF_DIABLO.restart(sd); if (CF_DIABLO.world.props.some(q => q.kind === 'barrel')) n++; }
    ok('爆発樽が各階に置かれる', n === 3, n + '/3 の種で樽あり'); }
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT, T = DIA.TUNING; W.quiet = true;
    const barrel = (x, z) => { const q = { id: W.nextId++, hp: 1, broken: false, kind: 'barrel', px: x, pz: z, room: 99 }; W.props.push(q); return q; };
    const mob = (x, z) => { DIA.sim.spawn(W, 'thug', x, z, 99); const e = W.en.filter(q => q.alive && q.room === 99).pop(); e.ai.seen = true; e.ai.cool = 9999; e.ai.st = 'idle'; return e; };
    const clear = () => { for (const e of W.en) { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; } p.f.state = 'idle'; p.f.atk = null; p.f.stun = 0; p.f.hp = p.hpMax; };
    p.ang = 0; p.lock = -1; const hp0 = p.f.hp;
    const q1 = barrel(p.px + .7, p.pz), near = mob(q1.px + 1.6, p.pz), far = mob(q1.px + 4.2, p.pz), n0 = near.f.hp, f0 = far.f.hp;
    for (let i = 0; i < 40; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0]);
    ok('樽を殴ると爆発して近くの敵にダメージ', q1.broken && near.f.hp < n0 && p.f.hp >= hp0, '近 ' + n0 + '→' + near.f.hp + ' 自分 ' + p.f.hp);
    ok('爆発の外の敵は無傷・樽は味方に当たらない', far.f.hp === f0 && p.f.hp === hp0, '遠 ' + f0 + '→' + far.f.hp); clear();
    // 連鎖：2つ目の樽とガラスケースも壊れる
    p.ang = 0; const a = barrel(p.px + .7, p.pz), b = barrel(a.px + 1.4, p.pz), g = { id: W.nextId++, hp: 1, broken: false, kind: 'glass', px: a.px, pz: p.pz + 1.4, room: 99 }; W.props.push(g);
    for (let i = 0; i < 40; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0]);
    ok('記録：樽の爆発が数えられる', W.score.blasts >= 3, '爆発 ' + W.score.blasts);
    ok('爆発が近くの樽・ガラスケースに連鎖する', a.broken && b.broken && g.broken, [a, b, g].map(q => q.broken ? '壊' : '無').join('・')); clear();
    // 飛んだ敵がぶつかっても爆発（吹き飛ばしの経路）
    const c = barrel(p.px + 3, p.pz), t2 = mob(c.px - .3, p.pz); t2.f.state = 'down'; t2.f.air = true; t2.f.vx = 3; t2.f.vy = 2; t2.hitBy = 0; t2.ang = Math.PI;
    for (let i = 0; i < 30 && !c.broken; i++) DIA.sim.step(W, [0]);
    ok('飛んだ敵が樽にぶつかると爆発する', c.broken, c.broken ? '' : '壊れなかった'); clear(); }
  // トゲ床・血の祭壇・連続撃破（DESIGN 17章）
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, T = DIA.TUNING; let sp1 = 0, sp2 = 0, shr = 0, shrOk = true;
    for (let sd = 1; sd <= 40; sd++) { W.rng = sd; const g1 = DIA.dungeon.generate(W, 1); sp1 += g1.props.filter(q => q.kind === 'spike').length;
      for (const r of g1.rooms) if (r.special === 'shrine') { shr++; if (!g1.props.some(q => q.room === r.id && q.kind === 'altar')) shrOk = false; }
      W.rng = sd; sp2 += DIA.dungeon.generate(W, 2).props.filter(q => q.kind === 'spike').length; }
    ok('トゲ床は1階に無く、2階から出る', sp1 === 0 && sp2 > 0, '1階 ' + sp1 + '個・2階 ' + sp2 + '個（40の種）');
    ok('血の祭壇の間が出て、中に祭壇がある', shr > 0 && shrOk, shr + '部屋'); }
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT, T = DIA.TUNING; W.quiet = true;
    const mob = (x, z) => { DIA.sim.spawn(W, 'thug', x, z, 99); const e = W.en.filter(q => q.alive && q.room === 99).pop(); e.ai.seen = true; e.ai.cool = 9999; e.ai.st = 'idle'; return e; };
    const clear = () => { for (const e of W.en) { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; } p.f.state = 'idle'; p.f.atk = null; p.f.stun = 0; p.f.inv = 0; p.f.hp = p.hpMax; };
    const spike = (x, z, tgt) => { const q = { id: W.nextId++, hp: 9999, broken: false, kind: 'spike', px: x, pz: z, room: 99, ph: ((tgt - (W.frame + 1)) % T.trapCycle + T.trapCycle) % T.trapCycle }; W.props.push(q); return q; };
    // 血の祭壇：殴ると体力を捧げて、レア以上の装備が出る
    p.ang = 0; p.lock = -1; p.f.hp = p.hpMax; const hp0 = p.f.hp, n0 = W.items.length, al = { id: W.nextId++, hp: 1, broken: false, kind: 'altar', px: p.px + .7, pz: p.pz, room: 99 }; W.props.push(al);
    for (let i = 0; i < 40; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0]);
    const got = W.items.slice(n0).find(q => q.kind === 'gear');
    ok('祭壇を殴ると体力を捧げてレア以上の装備', al.broken && p.f.hp === hp0 - T.altarHp && got && got.rar >= 2, '体力 ' + hp0 + '→' + p.f.hp + '・レア度 ' + (got ? got.rar : '無し')); clear();
    // 体力1の人は死なない（1は残る）
    p.f.hp = 1; p.ang = 0; const al2 = { id: W.nextId++, hp: 1, broken: false, kind: 'altar', px: p.px + .7, pz: p.pz, room: 99 }; W.props.push(al2);
    for (let i = 0; i < 40; i++) DIA.sim.step(W, [i === 1 ? B.LP : 0]);
    ok('体力が1のときは捧げても倒れない', al2.broken && p.f.hp === 1 && p.f.state !== 'ko', 'hp ' + p.f.hp); clear();
    // トゲ床：飛び出している間に乗ると敵も自分も傷つく。安全の間は無傷
    const act = T.trapSafe + T.trapWarn + 1;
    const e1 = mob(p.px + 3, p.pz); spike(e1.px, e1.pz, act); const e0 = e1.f.hp; for (let i = 0; i < 6; i++) DIA.sim.step(W, [0]);
    ok('トゲ床は敵を傷つける', e1.f.hp < e0, '敵 ' + e0 + '→' + e1.f.hp); clear();
    const hpA = p.f.hp; spike(p.px, p.pz, act); for (let i = 0; i < 6; i++) DIA.sim.step(W, [0]);
    ok('トゲ床は自分も傷つける（少しだけ・1回だけ）', p.f.hp === hpA - T.trapDmgP, '体力 ' + hpA + '→' + p.f.hp); clear();
    const e3 = mob(p.px + 3, p.pz); spike(e3.px, e3.pz, 10); const e30 = e3.f.hp; for (let i = 0; i < 20; i++) DIA.sim.step(W, [0]);
    ok('トゲ床は安全の間は傷つけない', e3.f.hp === e30, '敵 ' + e30 + '→' + e3.f.hp); clear();
    // 連続撃破：3体目から始まり、時間が空くと途切れる
    W.streak = 0; W.streakT = 0; const pts0 = W.score.pts, ms = [0, 1, 2, 3].map(i => mob(p.px + 1 + i * .8, p.pz + 1.5));
    for (const e of ms.slice(0, 3)) { e.f.hp = 0; e.f.state = 'ko'; } for (let i = 0; i < 6; i++) DIA.sim.step(W, [0]);
    ok('3体続けて倒すと連続撃破', W.streak === 3 && W.score.pts >= pts0 + T.streakPts, '連続 ' + W.streak + '・' + (W.score.pts - pts0) + '点');
    ok('記録：最大連続撃破が残る', W.score.maxStreak === 3, '最大 ' + W.score.maxStreak);
    for (let i = 0; i < T.streakF + 10; i++) DIA.sim.step(W, [0]);
    ok('時間が空くと連続撃破は途切れる', W.streak === 0, '連続 ' + W.streak); clear();
    // 描画：トゲ床（周期で3段階）と祭壇・樽を画面に出して、数百ms描かせる（エラーはあとの「ページのエラー」で見る）
    W.quiet = false; for (const [k, dx] of [['spike', 1], ['altar', 2], ['barrel', 3]]) W.props.push({ id: W.nextId++, hp: k === 'spike' ? 9999 : 1, broken: false, kind: k, px: p.px + dx * .8, pz: p.pz - 1.2, room: 99, ph: 0 });
    for (let i = 0; i < 200; i++) DIA.sim.step(W, [0]); await w(700); ok('トゲ床・祭壇・樽を描いても止まらない', true, 'props ' + W.props.filter(q => !q.broken).length); }
  // ミミック（DESIGN 18章）
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], B = DIA.BIT; let m1 = 0, m2 = 0, n2 = 0;
    for (let sd = 1; sd <= 40; sd++) { W.rng = sd; m1 += DIA.dungeon.generate(W, 1).props.filter(q => q.kind === 'crate' && q.mimic).length;
      W.rng = sd; const c = DIA.dungeon.generate(W, 2).props.filter(q => q.kind === 'crate'); n2 += c.length; m2 += c.filter(q => q.mimic).length; }
    ok('ミミックは1階に無く、2階から一部の箱だけ', m1 === 0 && m2 > 0 && m2 < n2, '1階 ' + m1 + '・2階 ' + m2 + '/' + n2 + ' 箱');
    W.quiet = true; p.ang = 0; p.lock = -1; p.f.hp = p.hpMax;
    const live = () => W.en.filter(q => q.alive && q.f.state !== 'ko').length, e0 = live(), it0 = W.items.length;
    const cr = { id: W.nextId++, hp: 2, broken: false, kind: 'crate', mimic: true, px: p.px + .7, pz: p.pz, room: 99 }; W.props.push(cr);
    for (let i = 0; i < 90 && !cr.broken; i++) DIA.sim.step(W, [i % 20 === 1 ? B.LP : 0]); // 箱は体力2なので何度か殴る
    const mm = W.en.find(q => q.alive && q.mimic);
    ok('ミミックの箱を壊すと強敵（力持ち）が飛び出す', cr.broken && mm && mm.kind === 'brute' && mm.elite && live() === e0 + 1 && W.items.length === it0, mm ? mm.kind + (mm.elite ? '・強敵' : '') : '出なかった');
    if (mm) { mm.f.hp = 0; mm.f.state = 'ko'; for (let i = 0; i < 30; i++) DIA.sim.step(W, [0]); }
    ok('ミミックを倒すと「ごほうび」が落ちる', mm && W.items.length > it0, '落ち物 +' + (W.items.length - it0));
    for (const e of W.en) { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; } p.f.state = 'idle'; p.f.atk = null; p.f.stun = 0; p.f.hp = p.hpMax; }
  // 毒の沼・ボスの怒り（DESIGN 19章）
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], T = DIA.TUNING; let c1 = 0, c2 = 0, c3 = 0;
    for (let sd = 1; sd <= 40; sd++) for (const d of [1, 2, 3]) { W.rng = sd; const n = DIA.dungeon.generate(W, d).props.filter(q => q.kind === 'poison').length; if (d === 1) c1 += n; else if (d === 2) c2 += n; else c3 += n; }
    ok('毒の沼は3階から出る', c1 === 0 && c2 === 0 && c3 > 0, '1階 ' + c1 + '・2階 ' + c2 + '・3階 ' + c3 + '個');
    W.quiet = true; p.f.hp = p.hpMax; p.f.inv = 0; const mob = (x, z) => { DIA.sim.spawn(W, 'thug', x, z, 99); const e = W.en.filter(q => q.alive && q.room === 99).pop(); e.ai.seen = true; e.ai.cool = 9999; e.ai.st = 'idle'; return e; };
    const pool = (x, z) => { const q = { id: W.nextId++, hp: 9999, broken: false, kind: 'poison', px: x, pz: z, room: 99 }; W.props.push(q); return q; };
    const hp0 = p.f.hp; pool(p.px, p.pz); for (let i = 0; i < 70; i++) DIA.sim.step(W, [0]);
    const lost = hp0 - p.f.hp; ok('毒の沼に乗ると少しずつ傷つく', lost >= T.poisonDmgP * 2 && lost <= T.poisonDmgP * 4, '体力 ' + hp0 + '→' + p.f.hp);
    p.f.hp = 1; for (let i = 0; i < 70; i++) DIA.sim.step(W, [0]); ok('毒の沼では倒れない（体力1は残る）', p.f.hp === 1 && p.f.state !== 'ko', 'hp ' + p.f.hp);
    const e1 = mob(p.px + 3, p.pz); pool(e1.px, e1.pz); e1.f.hp = 2; for (let i = 0; i < 10; i++) DIA.sim.step(W, [0]); ok('毒の沼で敵は倒れる', e1.f.state === 'ko' || !e1.alive, '敵 hp ' + e1.f.hp);
    for (const e of W.en) { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; } p.f.state = 'idle'; p.f.hp = p.hpMax;
    // ボスの怒り：体力が半分を切ると攻撃力と速さが上がる（1回だけ）
    DIA.sim.spawn(W, 'boss', p.px + 4, p.pz, 99); const b = W.en.find(q => q.alive && q.kind === 'boss'), dm = b.dmgMul, sp = b.f.ST.spd; b.f.hp = Math.floor(b.hpMax * T.rageAt) - 1;
    for (let i = 0; i < 4; i++) DIA.sim.step(W, [0]); const dm1 = b.dmgMul; for (let i = 0; i < 20; i++) DIA.sim.step(W, [0]);
    ok('ボスは体力が半分を切ると怒る（1回だけ）', b.rage && Math.abs(dm1 - dm * T.rageDmg) < 1e-6 && Math.abs(b.dmgMul - dm1) < 1e-6 && Math.abs(b.f.ST.spd - sp * T.rageSpd) < 1e-6, '攻撃×' + (b.dmgMul / dm).toFixed(2) + '・速さ×' + (b.f.ST.spd / sp).toFixed(2));
    for (const e of W.en) { e.alive = false; e.gone = true; e.f.atk = null; e.room = -1; } W.st.boss = null; p.f.state = 'idle'; p.f.hp = p.hpMax; }
  // 称号（DESIGN 23章）
  { const z = { maxStreak: 0, perfects: 0, blasts: 0, mimics: 0, altars: 0 };
    ok('称号：何も無ければ出ない／しきい値で出る／いちばん目立つもの', DIA.titleOf(z) === '' && DIA.titleOf(Object.assign({}, z, { blasts: 5 })) === '爆破魔' && DIA.titleOf(Object.assign({}, z, { blasts: 4 })) === '' && DIA.titleOf(Object.assign({}, z, { blasts: 5, perfects: 9 })) === '完璧主義者', DIA.titleOf(Object.assign({}, z, { blasts: 5, perfects: 9 }))); }
  // 階の特色・パーフェクト（DESIGN 22章）
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], T = DIA.TUNING; const seen = {}; let f1 = 0, none = 0, tot = 0;
    for (let sd = 1; sd <= 40; sd++) { W.seed = sd; DIA.world.newFloor(W, 1); f1 += W.fm; for (let d = 2; d <= 6; d++) { DIA.world.newFloor(W, d); tot++; if (W.fm) seen[W.fm] = 1; else none++; } }
    ok('階の特色：1階は無し、2階から付き、4種類とも出る', f1 === 0 && Object.keys(seen).length === 4 && none > 0 && none < tot, '1階 ' + f1 + '・特色なし ' + none + '/' + tot + '・種類 ' + Object.keys(seen).length);
    W.seed = 7; W.fm = 0; DIA.world.newFloor(W, 1); W.quiet = true; p.f.hp = p.hpMax; p.f.inv = 0;
    const er = T.eliteRate; T.eliteRate = 0; const mk = fm => { W.fm = fm; DIA.sim.spawn(W, 'thug', p.px + 3, p.pz, 99); const e = W.en.filter(q => q.alive && q.room === 99).pop(); e.ai.cool = 9999; e.elite = false; const o = { hp: e.hpMax, dm: e.dmgMul, sp: e.f.ST.spd }; e.alive = false; e.gone = true; e.room = -1; return o; };
    const base = mk(0), rush = mk(1), frail = mk(3);
    ok('疾風の階：敵が速い', Math.abs(rush.sp / base.sp - T.fmRushSpd) < 1e-6, '速さ ×' + (rush.sp / base.sp).toFixed(2));
    ok('もろい階：敵は体力×0.75・攻撃×1.25（精鋭を除く）', frail.hp === Math.round(base.hp * T.fmFrailHp) && Math.abs(frail.dm / base.dm - T.fmFrailDmg) < 1e-6, '体力 ' + base.hp + '→' + frail.hp + '・攻撃 ×' + (frail.dm / base.dm).toFixed(2));
    T.eliteRate = er; W.fm = 0; }
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], T = DIA.TUNING; W.quiet = false; W.fm = 0;
    const tryRoom = async (hurt) => { // 敵が3体以上の部屋に入り、出てきた敵を出るそばから倒す。hurt が真なら、途中で体力を減らす
      for (const r of W.dg.rooms) { if (r.cleared || r.active || r.boss || r.special) continue; p.px = (r.cx + .5) * T.tile; p.pz = (r.cy + .5) * T.tile; p.f.hp = p.hpMax; W.ev.length = 0; const pts0 = W.score.pts; let done = false, i = 0;
        for (; i < 900 && !r.cleared; i++) { DIA.sim.step(W, [0]); if (r.active && r.total < T.perfectMin) break; for (const e of W.en) if (e.alive && e.room === r.id && e.f.state !== 'ko') { e.f.hp = 0; e.f.state = 'ko'; } if (hurt && r.active && i === 5) p.f.hp -= 4; }
        if (r.cleared && r.total >= T.perfectMin) return { perfect: W.ev.some(q => q.t === 'perfect'), pts: W.score.pts - pts0, total: r.total }; }
      return null; };
    const a = await tryRoom(false), b = await tryRoom(true);
    ok('無傷で部屋を片付けるとパーフェクト', a && a.perfect && a.pts >= T.perfectPts, a ? '敵 ' + a.total + '体・+' + a.pts + '点' : '部屋なし');
    ok('途中で傷つくとパーフェクトにならない', b && !b.perfect, b ? '敵 ' + b.total + '体' : '部屋なし');
    W.quiet = true; for (const e of W.en) { e.alive = false; e.gone = true; e.room = -1; } p.f.state = 'idle'; p.f.hp = p.hpMax; }
  // 手応えの演出（DESIGN 25章）：被弾フラッシュが終わったら体の色が元に戻る（色が残らない）
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0]; W.quiet = false; DIA.sim.spawn(W, 'thug', p.px + 3, p.pz, 99); const e = W.en.filter(q => q.alive && q.room === 99).pop(); e.ai.cool = 9999; e.ai.seen = true; await w(400);
    const mats = []; e.f.entry.scene.traverse(o => { if (!o.isMesh || o.userData.facePlate) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m && m.color && mats.push([m, m.color.getHex()])); });
    for (let k = 0; k < 4; k++) { W.ev.push({ t: 'dmg', x: e.px, z: e.pz, v: 5, crit: k === 3, team: 1 }); await w(50); } W.ev.push({ t: 'dmg', x: p.px, z: p.pz, v: 3, team: 0 }); await w(1200);
    const bad = mats.filter(([m, c]) => m.color.getHex() !== c).length;
    ok('被弾フラッシュのあと、体の色が元に戻る', mats.length > 0 && bad === 0, mats.length + '個の材質・ずれ ' + bad);
    for (const ev of [{ t: 'perfect' }, { t: 'perk', pi: 0, k: Object.keys(DIA.PERKS)[0] }, { t: 'rest' }, { t: 'rescue', pi: 0 }, { t: 'pcrush', pi: 0 }, { t: 'ko', id: p.id, x: p.px, z: p.pz }]) W.ev.push(ev); await w(500); // 完璧・強化・休憩・救出・パワークラッシュ・自分のKO：描いても止まらない（エラーはあとの「ページのエラー」で見る）
    ok('新しい演出（完璧・強化・休憩・救出・パワークラッシュ）を出しても止まらない', true, '6イベント');
    W.quiet = true; for (const q of W.en) { q.alive = false; q.gone = true; q.room = -1; } p.f.state = 'idle'; p.f.hp = p.hpMax; }
  // 爆弾魔（DESIGN 26章）：倒すと少しあとで自爆。範囲の中の自分と敵に当たり、外には当たらない
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], T = DIA.TUNING; W.quiet = true; p.f.hp = p.hpMax; p.f.inv = 0; p.f.state = 'idle';
    const mob = (kind, x, z) => { DIA.sim.spawn(W, kind, x, z, 99); const e = W.en.filter(q => q.alive && q.room === 99 && q.kind === kind).pop(); e.ai.seen = true; e.ai.cool = 9999; e.ai.st = 'idle'; e.elite = false; return e; };
    const b = mob('bomber', p.px + 1.2, p.pz), near = mob('thug', b.px + 1.2, p.pz), far = mob('thug', b.px + 5, p.pz), n0 = near.f.hp, f0 = far.f.hp, hp0 = p.f.hp;
    b.f.hp = 0; b.f.state = 'ko'; for (let i = 0; i < 26; i++) DIA.sim.step(W, [0]);
    const early = p.f.hp === hp0 && !b.boomed;
    for (let i = 0; i < 60; i++) DIA.sim.step(W, [0]);
    ok('爆弾魔は倒してすぐは爆発せず、少しあとで爆発する', early && b.boomed, 'すぐ：' + (early ? '無事' : '被害') + '・あと：' + (b.boomed ? '爆発' : '爆発せず'));
    ok('爆発は範囲の中の自分と敵に当たり、外には当たらない', p.f.hp < hp0 && near.f.hp < n0 && far.f.hp === f0, '自分 ' + hp0 + '→' + p.f.hp + '・近い敵 ' + n0 + '→' + near.f.hp + '・遠い敵 ' + f0 + '→' + far.f.hp);
    for (const e of W.en) { e.alive = false; e.gone = true; e.room = -1; } p.f.state = 'idle'; p.f.hp = p.hpMax; p.f.inv = 0; }
  // 瓶投げ（DESIGN 27章）：離れて瓶を投げる・近づかれると逃げる・瓶は当たると自分が傷つく
  CF_DIABLO.restart(7); await w(100);
  { const W = CF_DIABLO.world, p = W.pl[0], T = DIA.TUNING; W.quiet = true; p.f.hp = p.hpMax; p.f.inv = 0; p.f.state = 'idle'; p.ang = 0;
    const mob = (x, z) => { DIA.sim.spawn(W, 'thrower', x, z, 99); const e = W.en.filter(q => q.alive && q.room === 99 && q.kind === 'thrower').pop(); e.ai.seen = true; e.elite = false; e.thrCd = 0; return e; };
    p.ang = Math.PI / 2; // 横向き（飛んでくる向きに構えていない＝防げない）
    const e = mob(p.px + 4, p.pz), hp0 = p.f.hp; let shot = 0, maxProj = 0;
    for (let i = 0; i < 220; i++) { DIA.sim.step(W, [0]); p.ang = Math.PI / 2; maxProj = Math.max(maxProj, W.proj.length); if (p.f.hp < hp0 && !shot) shot = i; }
    ok('瓶投げは離れた所から瓶を投げ、当たると自分が傷つく', maxProj > 0 && p.f.hp < hp0, '瓶 ' + maxProj + '本・体力 ' + hp0 + '→' + p.f.hp);
    for (const q of W.en) { q.alive = false; q.gone = true; q.room = -1; } W.proj.length = 0; p.f.hp = p.hpMax; p.f.inv = 0; p.f.state = 'idle'; p.ang = 0; // 正面を向いて立っている＝ガード
    const e3 = mob(p.px + 4, p.pz); let blk = 0; const hp3 = p.f.hp; W.quiet = false;
    for (let i = 0; i < 200; i++) { DIA.sim.step(W, [0]); p.ang = 0; if (W.ev.some(q => q.t === 'projHit' && q.hit === 2)) blk++; W.ev.length = 0; }
    ok('飛んでくる向きに立って構えていると、瓶を防げる（無傷）', blk > 0 && p.f.hp === hp3, '防いだ ' + blk + '回・体力 ' + hp3 + '→' + p.f.hp); W.quiet = true;
    for (const q of W.en) { q.alive = false; q.gone = true; q.room = -1; } W.proj.length = 0; p.f.hp = p.hpMax; p.f.inv = 0; p.f.state = 'idle';
    const e2 = mob(p.px + 1.0, p.pz); e2.thrCd = 9999; const d0 = Math.hypot(e2.px - p.px, e2.pz - p.pz); for (let i = 0; i < 40; i++) DIA.sim.step(W, [0]); const d1 = Math.hypot(e2.px - p.px, e2.pz - p.pz);
    ok('瓶投げは近づかれると逃げる', d1 > d0 + .3, '距離 ' + d0.toFixed(2) + '→' + d1.toFixed(2));
    for (const q of W.en) { q.alive = false; q.gone = true; q.room = -1; } W.proj.length = 0; p.f.hp = p.hpMax; p.f.inv = 0; p.f.state = 'idle';
    W.proj.push({ id: W.nextId++, x: p.px - 1, z: p.pz, vx: .08, vz: 0, life: 100, dmg: 5 }); p.f.y = .9; p.f.inv = 0; const hp1 = p.f.hp; for (let i = 0; i < 25; i++) { p.f.y = .9; DIA.sim.step(W, [0]); }
    ok('空中にいると瓶に当たらない', p.f.hp === hp1, '体力 ' + hp1 + '→' + p.f.hp); p.f.y = 0; W.proj.length = 0; }
  { // 今日のダンジョン（日替わり）：日付で種が決まる・新品の主人公で1階から・保存しない
    const sv = CF_DIABLO.save; sv.hero[0] = { lv: 7, xp: 0, gear: {} }; const id = CF_DIABLO.dailyId(), sd = CF_DIABLO.dailySeed(id);
    CF_DIABLO.restart(sd, 3, id); await w(100); const W = CF_DIABLO.world, a = JSON.stringify([W.dg.start, W.dg.stairs]);
    ok('今日のダンジョン：日付から決まる種・新品の主人公・1階から', /^\d{4}-\d{2}-\d{2}$/.test(id) && sd === +id.replace(/-/g, '') && W.daily === id && W.seed === sd && W.depth === 1 && W.pl[0].lv === 1 && !Object.keys(W.pl[0].gear).length, id + '・種 ' + W.seed + '・Lv' + W.pl[0].lv + '・階 ' + W.depth);
    W.pl[0].lv = 9; CF_DIABLO.syncSave(true); ok('今日のダンジョン：持ち越し・保存はしない', CF_DIABLO.save.hero[0].lv === 7, '保存の Lv' + CF_DIABLO.save.hero[0].lv);
    CF_DIABLO.restart(sd, 1, id); await w(100); ok('今日のダンジョン：同じ日は同じ間取り', JSON.stringify([CF_DIABLO.world.dg.start, CF_DIABLO.world.dg.stairs]) === a, id);
    // 3階建て：実行犯→賭場の用心棒→黒幕（最終）。黒幕を倒すと CLEAR（クリアボーナス＋タイムボーナス）
    { const W2 = CF_DIABLO.world, p = W2.pl[0], t = DIA.TUNING.tile; W2.quiet = true;
      ok('今日のダンジョン：3階建て（実行犯→賭場の用心棒→黒幕）', DIA.floorInfo(1).bossName === '実行犯' && DIA.floorInfo(2).bossName === '賭場の用心棒' && DIA.floorInfo(3).final === true, DIA.floorInfo(1).bossName + '/' + DIA.floorInfo(2).bossName + '/' + DIA.floorInfo(3).bossName);
      DIA.world.newFloor(W2, 3); const br = W2.dg.rooms.find(r => r.boss); p.px = (br.cx + .5) * t; p.pz = (br.cy + 2.5) * t;
      for (let i = 0; i < 30; i++) DIA.sim.step(W2, [0]); const b = W2.st.boss, pts0 = W2.score.pts; if (b) { b.f.hp = 0; b.f.state = 'ko'; } for (let i = 0; i < 40; i++) DIA.sim.step(W2, [0]);
      ok('3階の黒幕を倒すと CLEAR（クリア＋タイムボーナス）', !!b && b.kind === 'boss3' && W2.st.clear && W2.score.clearSec > 0 && W2.score.timePts > 0 && W2.score.pts - pts0 >= DIA.TUNING.arcadeClearPts + W2.score.timePts, (b && b.kind) + '・clear ' + W2.st.clear + '・' + W2.score.clearSec + '秒・ボーナス ' + W2.score.timePts); }
    // 画面：出発画面に「今日のダンジョン」→押すと始まる→結果画面（日付・今日のベスト・倉庫なし・コピー）
    const mn = () => document.getElementById('diaMenu'); CF_DIABLO.preRun(); const dyb = mn().querySelector('button[data-a=dy]');
    ok('出発画面に「今日のダンジョン」ボタンがある', !!dyb && dyb.textContent.includes(id) && mn().textContent.includes('持ち越しなし'), dyb ? dyb.textContent : 'なし');
    if (dyb) dyb.click(); await w(100); const dw = CF_DIABLO.world; ok('ボタンを押すと今日のダンジョンが始まる', dw.daily === id && dw.depth === 1 && !mn().classList.contains('on'), String(dw.daily));
    dw.score.pts = 95000; dw.score.parries = 5; dw.score.maxChain = 3; CF_DIABLO.result(); const rt = mn().textContent;
    ok('結果画面：日付・ランク・今日のベスト・コピーボタン／倉庫の行なし', rt.includes('今日のダンジョン ' + id) && rt.includes('RANK B') && rt.includes('今日のベスト') && !rt.includes('持ち物は倉庫へ') && !!mn().querySelector('button[data-a=sh]') && !mn().querySelector('button[data-a=st]'), rt.slice(0, 60));
    const shb = mn().querySelector('button[data-a=sh]'); if (shb) shb.click(); await w(200); ok('結果をコピー：できない環境でも、共有文がその場に出る', !!mn().querySelector('textarea') ? mn().querySelector('textarea').value.includes('RANK B') && mn().querySelector('textarea').value.includes('daily=1') : (shb && shb.textContent === 'コピーしました'), shb ? shb.textContent : '');
    mn().querySelector('button[data-a=re]').click(); await w(100); ok('もう一度（同じダンジョン）で同じ日の1階から', CF_DIABLO.world.daily === id && CF_DIABLO.world.seed === sd && CF_DIABLO.world.depth === 1, String(CF_DIABLO.world.daily));
    CF_DIABLO.restart(sd); await w(100); ok('ふつうの挑戦は日替わりにならない（筋書きも5階建てのまま）', !CF_DIABLO.world.daily && DIA.floorInfo(3).bossName === '密輸屋' && DIA.floorInfo(5).final === true, String(CF_DIABLO.world.daily) + '・3階 ' + DIA.floorInfo(3).bossName); CF_DIABLO.resetSave(); }
  CF_DIABLO.restart(5); CF_DIABLO.bot(true); await w(20000); CF_DIABLO.bot(false);
  const W = CF_DIABLO.world, v = CF_DIABLO.verify(); ok('同じ入力で再生して一致', v.ok && v.n >= 5, v.n + '回の比べ合わせ（' + W.frame + 'F・倒した敵 ' + W.score.kills + '）');
  return R;
};
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e)));
  await pg.route('**/three.min.js', r => r.fulfill({ body: fs.readFileSync(NM + 'build/three.min.js'), contentType: TYPES.js }));
  await pg.route('**/GLTFLoader.js', r => r.fulfill({ body: fs.readFileSync(NM + 'examples/js/loaders/GLTFLoader.js'), contentType: TYPES.js }));
  // モンスターの巣：three r160（jsDelivr の +esm）。CDN に出られない環境では THREE160_DIR から返す
  const N160 = process.env.THREE160_DIR || path.join(ROOT, 'node_modules/three160/');
  await pg.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => { const u = new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', ''); try {
    let f = u === '+esm' ? 'build/three.module.js' : u.replace(/\/\+esm$/, ''), src = fs.readFileSync(N160 + f, 'utf8');
    src = src.replace(/from\s*['"]three['"]/g, "from 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm'").replace(/from\s*['"](\.\.?\/[^'"]+)['"]/g, (m, q) => "from '" + new URL(q, 'https://cdn.jsdelivr.net/npm/three@0.160.0/' + f).href + "/+esm'"); // +esm と同じく相対の読み込みも絶対に
    r.fulfill({ body: src, contentType: TYPES.js }); } catch (e) { r.fulfill({ status: 404, body: '' }); } });
  await pg.route('http://repo.test/**', r => { let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' }); r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[p.split('.').pop()] || 'application/octet-stream' }); });
  await pg.goto('http://repo.test/tonton-dungeon/?mode=diablo&seed=7');
  let res = []; try { res = await pg.evaluate(TEST); } catch (e) { res = [['FAIL', '実行', e.message]]; }
  res.push([errs.length ? 'FAIL' : 'PASS', 'ページのエラー', errs.slice(0, 3).join(' / ')]);
  for (const r of res) console.log(r.join('  '));
  const fail = res.filter(r => r[0] === 'FAIL').length; console.log('PASS ' + (res.length - fail) + ' / FAIL ' + fail); await b.close(); process.exit(fail ? 1 : 0);
})();
