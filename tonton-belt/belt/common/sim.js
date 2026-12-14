/* ベルト共通：1フレーム進める。step(w, bits) の結果は「前の状態」と「入力のビット」だけで決まる
   戦闘は格闘の芯（Fighter.update・landHit）を CF_CORE から呼ぶ（コピーしない）。当たる条件は方式（w.M.canHit）に任せる
   見た目（火花・音・破片・揺れ）は w.ev にイベントとして出すだけ。view が読んで消す */
window.BELT = window.BELT || {};
BELT.sim = (function () {
  const T = () => BELT.TUNING, C = () => window.CF_CORE, R = BELT.rnd;
  let W = null, MV = null; // いま進めている world（FX・HIT_OUT から使う）
  const ev = (o) => { if (W && !W.quiet) { o.f = W.frame; W.ev.push(o); if (W.ev.length > 600) W.ev.splice(0, 200); } };
  const zOf = e => W.M.z(e);
  const entOf = f => f && f.B;
  const isBlade = e => !!(e && e.hold && BELT.ITEMS[e.hold.kind].kind === 'blade');
  const isHeavy = e => !!(e && e.hold && BELT.ITEMS[e.hold.kind].kind === 'heavy');

  /* ---------- 格闘の芯へ差し込む出口（状態の変更は landHit の中。ここは記録と見た目のイベント） ---------- */
  const HIT = {
    sfx: k => ev({ t: 'sfx', k }),
    spark: (x, y, blocked, big, col, flip, scale) => ev({ t: 'spark', x, y, z: W.curZ || 0, blocked: !!blocked, big: !!big, col: col || 0, scale: scale || 1 }),
    banner: (f, text, cls) => ev({ t: 'banner', who: entOf(f) ? entOf(f).id : 0, text, cls: cls || '' }),
    fx: (k, x, y, o) => ev({ t: 'fxs', k, x, y, z: W.curZ || 0, o }), // 絵のエフェクト（2026-12-04。見た目だけ）
    ko: (a, d) => { const e = entOf(d); if (e) { e.koBy = entOf(a) ? entOf(a).id : 0; ev({ t: 'ko', id: e.id, x: d.x, z: zOf(e) }); } },
    score: (a, dmg) => { const e = entOf(a); if (e && e.team === 0) W.score.pts += dmg * 10; },
    read: () => { },
  };
  // 格闘の FX（Fighter が呼ぶ）。進行に関わるもの（投げ・投げ抜け・飛び道具・RC）はここで決まった形に、ほかはイベント
  const FXB = {
    sfx: k => ev({ t: 'sfx', k }), spark: HIT.spark,
    pop: (f, t) => HIT.banner(f, t), moveName: (f, name) => { const e = entOf(f); if (e && e.team === 0 && (f.atk || f.thr)) ev({ t: 'sp', id: e.id, name, k: f.atk ? (f.atk.def.key || '') : (f.thr.cfg && f.thr.cfg.key) || '', x: f.x, z: zOf(e) }); }, // 必殺技の名前（見た目だけ） rage: () => { }, di: () => { }, cost: () => { }, rush: () => { },
    superFlash: (f, label) => { W.hitstop = Math.max(W.hitstop, 30); ev({ t: 'super', id: entOf(f).id, text: label || (f.atk ? f.atk.def.name : '覚醒必殺技'), team: entOf(f).team }); }, // 覚醒必殺技：止めてカットイン
    rc: f => { W.rcT = 24; W.rcWho = entOf(f).team; ev({ t: 'rc', id: entOf(f).id }); ev({ t: 'sfx', k: 'rc' }); }, // ロマンキャンセル：相手側が24F 半分の速さ
    burst: () => { }, burstHit: () => { },
    land: f => { const e = entOf(f); if (e) ev({ t: 'fxs', k: W.frame & 1 ? 'dust_1' : 'dust_2', x: f.x, y: .3, z: zOf(e), o: { s: 1.2 * (e.scale || 1) } }); }, // 倒れて床に落ちた：土煙（絵）
    tech: (a, d) => { for (const p of [a, d]) { const t = p.thr && p.thr.tgt; p.thr = null; p.thrownBy = null; p.state = 'block'; p.stun = 16; p.crouchBlock = false; p.atk = null; p.y = 0; p.vy = 0; if (t && t.state === 'thrown') t.state = 'idle'; }
      const s = Math.sign(d.x - a.x) || a.facing; a.vx = -s * 2.6; d.vx = s * 2.6; W.hitstop = Math.max(W.hitstop, 4); ev({ t: 'sfx', k: 'block' }); HIT.banner(d, '投げ抜け'); },
    throwHit: (a, d, back) => { // G の投げ（14）。ベルトでは、投げた人が奥・手前を押していれば隣のラインへ飛ばす（ライン飛ばし）
      const ea = entOf(a), ed = entOf(d), dmg = Math.round(((a.thr && a.thr.cfg && a.thr.cfg.dmg) || 14) * a.ST.atk * d.ST.def * (ea.team === 1 ? T().diff.dmg[W.diff] : 1)), dir = back ? -a.facing : a.facing;
      if (ed.team === 0) W.st.hurt = true; ev({ t: 'dmg', x: d.x, y: d.y + 1.3, z: zOf(ed), v: dmg, pl: ed.team === 0 });
      d.hp = Math.max(0, d.hp - dmg); d.combo = 1; d.comboDmg = dmg; a.tension = Math.min(100, a.tension + 10); HIT.score(a, dmg);
      W.hitstop = Math.max(W.hitstop, 8); W.curZ = zOf(ed); ev({ t: 'sfx', k: 'heavy' }); HIT.spark(d.x, d.y + .6, false, true); ev({ t: 'shake', v: .09 });
      d.state = d.hp <= 0 ? 'ko' : 'down'; d.sf = 0; d.stun = 34; d.air = true; d.vx = dir * 3.0; d.vy = 2.6; d.y = Math.max(d.y, .01);
      if (d.hp <= 0) HIT.ko(a, d);
      ed.fly = { by: ea.id, t: 40, hit: [] };
      const ln = ea.throwLane || (ea.team === 1 && R(W) < .5 ? (R(W) < .5 ? -1 : 1) : 0);
      if (ln) W.M.knock(W, ed, ln);
      HIT.banner(a, back ? '後ろ投げ' : '投げ');
      if (a.thr && a.thr.cfg && a.thr.cfg.key && ea.team === 0) ev({ t: 'spHit', k: a.thr.cfg.key, x: d.x, y: d.y, z: zOf(ed), fin: true }); // 必殺の投げ（演出用）
    },
    fire: (f, p) => { const e = entOf(f); if (p.item) throwItem(e, { kind: p.item, dur: 1, ammo: 0, id: W.nextId++ }, true); else spawnProj(e, { kind: 'flame', hit: Object.assign({}, p, { dmg: (p.dmg || 7) * (T().flameMul || 1) }), x: f.x + f.facing * .55, y: .3, vx: f.facing * p.speed, vy: 0, life: p.life || 95, mode: 'flame' }); },
    hasProj: f => W.proj.some(q => q.owner === entOf(f).id && q.kind === 'flame'),
  };

  /* ---------- 準備・後片付け（格闘の全体の変数を借りる間だけ差し替える） ---------- */
  function enter(w) {
    W = w; MV = BELT.MV; const c = C(); c.setFX(FXB); Object.assign(c.hitOut, HIT); c.hitstop = 0; c.shake = 0;
  }
  function leave() { const c = C(); c.setFX(c.FX0); Object.assign(c.hitOut, c.hitOut0); c.setArena(c.arena0[0], c.arena0[1]); W = null; }

  /* ---------- 画面・ステージの範囲 ---------- */
  const screenL = w => w.st.cx - T().screenHalf + T().screenMargin, screenR = w => w.st.cx + T().screenHalf - T().screenMargin;
  function arenaFor(w, e) {
    const c = C();
    if (e.team === 0 || e.entered) c.setArena(screenL(w), screenR(w));
    else c.setArena(w.st.cx - T().screenHalf - 6, w.st.cx + T().screenHalf + 6);
  }
  const liveEn = w => w.en.filter(e => e.alive && e.f.state !== 'ko');
  const livePl = w => w.pl.filter(p => p.alive && !p.down);

  /* ---------- 1フレーム ---------- */
  function step(w, bits) {
    if (bits[0] === -1) { w.frame++; w.log.push([-1]); cont(w); return tick(w); } // コンティニュー（入力の記録に残すので、再生しても同じになる）
    w.frame++; w.log.push(bits.slice());
    for (const p of w.pl) {
      if (p.held >= 0) { let on = (bits[p.pi] || 0) & ~p.I.pb & MASH(); for (; on; on &= on - 1) p.mash++; } // 掴まれている間の連打（ヒットストップ中も数える）
      let bb = bits[p.pi] || 0; if (TWO()) bb &= ~(BELT.BIT.K | BELT.BIT.HS | BELT.BIT.DU); // 通常技は P・S の2つだけ（K・HS・D は無効）
      if (w.np === 2 && (bb & ~p.I.pb & BELT.BIT.SP) && !(bb & (TWO() ? (BELT.BIT.D | BELT.BIT.L | BELT.BIT.R | BELT.BIT.S | BELT.BIT.P) : BELT.BIT.D)) && !isHeavy(p)) syncPress(w, p); // 合体技の待ち：必殺ボタンだけを押したとき（方向・S・P つきの必殺では始めない）
      { const B = BELT.BIT, on = bb & ~p.I.pb; if (((on & B.SP) && (bb & B.RC)) || ((on & B.RC) && (bb & B.SP))) p.ikReq = 4; } // 必殺＋RC：一撃必殺
      let eb = bb; { const B = BELT.BIT, f = p.f, back = f.facing > 0 ? B.L : B.R, X = TWO() ? B.S : B.K; // フォルトレスディフェンス：後ろ＋P＋K（2つのときは P＋S）を押している間は攻撃せずに構える
        p.fd = !!((bb & B.P) && (bb & X) && (bb & back) && f.tension > 0 && (f.free() || f.state === 'block'));
        if (p.fd) { eb = bb & ~(B.P | X); if (f.state === 'block') f.tension = Math.max(0, f.tension - T().fd.drain); }
        else if (isBlade(p) && (bb & B.P) && (bb & X) && (TWO() || !(bb & B.S)) && !(bb & back) && ((bb & ~p.I.pb) & (B.P | X))) { p.throwReq = 8; eb = bb & ~(B.P | X); } } // 剣：P＋K（2つのときは P＋S）で投げる
      { const B = BELT.BIT, fw = p.f.facing > 0 ? B.R : B.L; if ((eb & ~p.I.pb & (TWO() ? B.S : B.HS)) && (eb & fw) && p.f.state === 'block') p.daReq = 12; } // デッドアングル（ヒットストップをまたいで覚える）
      BELT.inEdges(p.I, eb);
      if (p.ikReq > 0 && p.f.tension >= 100) { p.I.buf.RC = 0; p.I.buf.Q = 0; }
    }
    if (w.hitstop > 0) { // ヒットストップ：止まる。方向だけ記録（コマンド用。格闘の holdStep と同じ）
      w.hitstop--; for (const p of w.pl) { const b = bits[p.pi] || 0, B = BELT.BIT; p.f.recordDir({ l: b & B.L ? 1 : 0, r: b & B.R ? 1 : 0, u: b & B.U ? 1 : 0, d: b & B.D ? 1 : 0 }); }
      return tick(w);
    }
    if (w.st.clear || w.st.over) { w.st.endT++; for (const e of w.en) if (e.grab) release(w, e, ''); for (const p of w.pl) if (p.alive) { arenaFor(w, p); p.f.update(BELT.ai.blank(), null, false); } for (const e of w.en) if (e.alive && e.f.state === 'ko') { arenaFor(w, e); e.f.update(BELT.ai.blank(), null, false); } return tick(w); }
    w.score.frames++;
    stageStep(w);
    for (const p of w.pl) playerStep(w, p, bits[p.pi] || 0);
    teamStep(w);
    const half = w.rcT > 0 && (w.frame & 1); if (w.rcT > 0) w.rcT--;
    for (const e of w.en) if (e.alive) { if (half && w.rcWho === 0) { e.f.sf++; continue; } preJuggle(e); enemyStep(w, e); postJuggle(e); }
    afterUpdate(w);
    resolveHits(w);
    projStep(w);
    flyStep(w);
    grabStep(w);
    pushStep(w);
    hazardStep(w);
    wallStep(w);
    if (w.posT > 0) w.posT--;
    if (w.dangerWait > 0 && !--w.dangerWait) { w.dangerT = T().danger.len; ev({ t: 'danger' }); } else if (w.dangerT > 0) w.dangerT--;
    deaths(w);
    comboBonus(w);
    if (w.coop.tossT > 0) w.coop.tossT--;
    if (w.st.goT > 0) w.st.goT--;
    collectStop(w);
    return tick(w);
  }
  function tick(w) { if (w.frame % T().hashEvery === 0) w.hashes.push(BELT.world.hash(w)); return w; }
  function collectStop(w) { const c = C(); if (c.hitstop > 0) { w.hitstop = Math.max(w.hitstop, c.hitstop); c.hitstop = 0; } if (c.shake > 0) { ev({ t: 'shake', v: c.shake }); c.shake = 0; } }

  /* ---------- ステージ：スクロール・画面ロック・敵の出方 ---------- */
  function stageStep(w) {
    const S = w.st, t = T(), pl = livePl(w), half = t.screenHalf, end = w.stage.sections[w.stage.sections.length - 1].x1;
    if (pl.length) {
      const mean = pl.reduce((s, p) => s + p.f.x, 0) / pl.length, minX = Math.min(...pl.map(p => p.f.x));
      let cap = Math.min(end - half, minX + half - t.screenMargin - .05); // 後ろの人が画面の左端より外へ出ない（2人が離れすぎない）
      if (S.lock) cap = Math.min(cap, S.lock.x);
      S.cx = Math.max(S.cx, Math.min(mean + 1.0, cap)); // 前へだけスクロール
      // 次の仕掛け
      if (!S.act && S.trig < w.trigs.length && Math.max(...pl.map(p => p.f.x)) >= w.trigs[S.trig].at - 1.0) {
        const tr = w.trigs[S.trig++]; S.act = { tr, wave: 0, started: false };
        if (tr.lock) { S.lock = { x: S.cx, f: w.frame }; S.hurt = false; if (!tr.boss && R(w) < T().danger.chance) w.dangerWait = T().danger.wait; }
        ev({ t: tr.boss ? 'boss' : tr.lock ? 'lock' : 'wave' });
      }
    }
    S.sec = Math.max(0, w.stage.sections.findIndex(s => S.cx < s.x1));
    // 波
    const A = S.act;
    if (A && A.tr.bonus) bonusStep(w, A);
    else if (A) {
      const waves = A.tr.waves, alive = liveEn(w).length;
      while (A.wave < waves.length) {
        const wv = waves[A.wave];
        const ok = !A.started || (alive + S.queue.length <= (wv.after ?? 0) && (!wv.bossHp || (S.boss && S.boss.f.hp <= S.boss.hpMax * wv.bossHp)));
        if (!ok) break;
        const n = wv.solo ? wv.n : Math.max(wv.n, Math.floor(wv.n * (w.np === 2 ? t.coopCount : 1)));
        for (let i = 0; i < n; i++) S.queue.push({ e: wv.e, from: wv.from === 'L' ? -1 : wv.from === 'R' ? 1 : (i & 1 ? -1 : 1) });
        A.wave++; A.started = true;
      }
      if (S.queue.length && w.frame % 18 === 0 && alive < t.enemyMax) { const q = S.queue.shift(); if (!spawn(w, q.e, q.from)) S.queue.unshift(q); }
      if (A.wave >= waves.length && !S.queue.length && liveEn(w).length === 0) { // 全滅
        if (A.tr.boss) { secBonus(w); S.clear = true; ev({ t: 'clear', perfect: !S.hurt }); }
        else if (S.lock) {
          const last = w.en.filter(e => e.alive && e.f.state === 'ko').sort((a, b) => a.koT - b.koT)[0]; if (last) finish(last, false); // とどめの演出（区切りの最後の1体）
          secBonus(w); S.lock = null; S.goT = 150; w.dangerT = 0; w.dangerWait = 0; ev({ t: 'go' });
        }
        S.act = null;
      }
    }
  }
  // ボーナスステージ：制限時間のあいだに的（車）を壊す。壊し切るか時間切れでクリア。点＝破壊率×pctPts＋（壊し切ったら）残り秒×secPts
  function bonusStep(w, A) {
    const S = w.st, bn = A.tr.bonus, cars = w.props.filter(p => BELT.PROPS[p.kind].bonus);
    if (!S.bonusMax) { S.bonusMax = cars.reduce((s, p) => s + BELT.PROPS[p.kind].hp, 0); S.bonusT = bn.time * 60; }
    const left = cars.reduce((s, p) => s + Math.max(0, p.hp), 0); S.bonusPct = Math.min(100, Math.round((1 - left / S.bonusMax) * 100));
    if (S.bonusT > 0) S.bonusT--;
    if (left > 0 && S.bonusT > 0) return;
    const full = left <= 0, sec = Math.ceil(S.bonusT / 60); S.bonusPts = S.bonusPct * bn.pctPts + (full ? sec * bn.secPts : 0); w.score.pts += S.bonusPts;
    if (full) for (const c of cars) ev({ t: 'blast', x: c.x, z: T().laneZ[c.lane], r: 2.2, gen: 0 }); // 壊し切った爆発の演出（ダメージなし）
    ev({ t: 'bonusEnd', pct: S.bonusPct, pts: S.bonusPts, sec, full }); ev({ t: 'clear', perfect: false }); S.clear = true; S.act = null;
  }
  // 区切りをクリアしたごほうび：速さと、被弾なし
  function secBonus(w) {
    const S = w.st, B2 = T().bonus; if (!S.lock) return;
    const time = Math.max(0, Math.round((B2.parF - (w.frame - (S.lock.f || w.frame))) / 60)) * B2.secPts, nohit = S.hurt ? 0 : B2.noHitPts;
    w.score.pts += time + nohit; ev({ t: 'secBonus', time, nohit });
  }
  // コンボの締め：コンボが終わった（または倒した）ときに、長さに応じて点
  function comboBonus(w) {
    const B2 = T().bonus;
    for (const e of w.en) {
      if (!e.alive || !e.cmax) continue; const f = e.f;
      if (f.state !== 'ko' && f.combo >= e.cmax) continue;
      const n = e.cmax; e.cmax = 0; if (n < B2.comboMin) continue;
      const pts = n * n * B2.comboPts; w.score.pts += pts; ev({ t: 'comboEnd', n, pts });
    }
  }
  // コンティニュー：倒れた人をみんな起こす（点はそのまま。回数はランクに響く）
  function cont(w) {
    if (!w.st.over) return; w.st.over = false; w.st.endT = 0; w.score.cont++;
    for (const p of w.pl) { if (!p.alive) continue; const f = p.f; p.down = false; p.revive = 0; p.held = -1; f.state = 'getup'; f.stun = 20; f.inv = 150; f.hp = 100; f.atk = null; f.endCombo(); }
    ev({ t: 'cont', n: w.score.cont });
  }
  const finish = (e, boss) => ev({ t: 'finish', x: e.f.x, y: e.f.y, z: zOf(e), boss });
  function spawn(w, kind, from) {
    const D = BELT.ENEMIES[kind], e = w.en.find(x => !x.alive && x.gone && (D.boss ? x.boss : !x.boss));
    if (!e) return false;
    const t = T(), x = w.st.cx + from * (t.screenHalf + 1.0 + R(w) * .8);
    const counts = [0, 1, 2].map(l => w.en.filter(o => o.alive && o.lane === l).length), min = Math.min(...counts), lanes = [0, 1, 2].filter(l => counts[l] === min);
    BELT.world.resetFighter(e.f, x, -from);
    e.kind = kind; e.alive = true; e.gone = false; e.lane = lanes[BELT.rndInt(w, lanes.length)]; e.lm = null; e.koT = 0; e.stopT = 0; e.fly = null; e.launches = 0; e.relay = 0; e.lastBy = -1; e.entered = false; e.grab = null; e.rec = 0; e.rage = false; e.cmax = 0; e.hold = null;
    e.scale = D.scale || 1; e.big = !!D.big; e.hpMax = Math.round(D.hp * (D.boss ? 1 : t.juggle.hpMul) * t.diff.hp[w.diff] * (w.np === 2 ? t.coopHp : 1)); e.f.hp = e.hpMax;
    e.f.ST = Object.assign({}, C().STYLES[D.style] || C().STYLES.red); e.f.ST.spd *= D.speed;
    e.ai = { st: 'enter', t: 0, cool: 0, k: 0, laneT: 0, guard: false, hurlT: 0, plan: null, tgt: -1 };
    if (D.boss) w.st.boss = e;
    ev({ t: 'spawn', id: e.id, kind });
    return true;
  }

  /* ---------- 空中コンボ（ボス以外の敵） ---------- */
  const juggler = e => e.team === 1 && !e.boss;
  const floating = e => juggler(e) && e.f.state === 'hit' && !e.f.grounded && e.f.combo <= T().juggle.maxHits;
  function preJuggle(e) { if (floating(e) && e.f.stun <= 1) e.f.stun = 2; } // 空中で受け身を取らせない（着地すればダウン）
  function postJuggle(e) { // 格闘の G の重力（15×(1+0.05×ヒット数)）との差だけ速さを戻して、ゆっくり落とす
    if (!floating(e)) return; const J = T().juggle, n = e.f.combo;
    e.f.vy += 15 * ((1 + .05 * n) - J.gravity * (1 + J.gravityPerHit * n)) * C().DT;
  }
  // 当てたあとのキャンセルを広げる：どの通常技からでも、まだ使っていない通常技へ。浮いた敵に当てたら、どの通常技からでも↑でジャンプ
  function comboAssist(p, h) {
    const f = p.f, a = f.atk;
    if (f.grounded) p.airRefill = false;
    if (f.state !== 'attack' || !a) { if (p.chain.length) p.chain = []; return; }
    const d = a.def, NM = C().NORMALS.G;
    if (!p.chain.includes(d.name)) p.chain.push(d.name);
    if (!a.hitConfirm || !d.hits[0] || a.f < d.hits[0].st || !(Object.values(NM).includes(d) || d.swordOf)) return;
    if (a.onAir && h.u && !d.jc && (f.grounded || f.jumps > 0)) { // jc の付いた技は格闘の芯がそのまま処理する
      const g = f.grounded; f.jumps = g ? 1 : f.jumps - 1; f.jump(f.facing > 0 ? h.r : h.l, f.facing > 0 ? h.l : h.r, g ? 5.8 : 5.0); return;
    }
    const b = h.P ? 'P' : h.HP ? 'K' : h.LK ? 'S' : h.K ? 'H' : h.D ? 'D' : ''; if (!b) return;
    const c = NM[(f.grounded ? (h.d ? 'd' : '') : 'j') + b] || NM[b]; if (!c) return;
    const core = c.lvl > (d.lvl || 0) || (c === d && d.self && a.self < 1); // 格闘のガトリングで出せるものは任せる
    if (!core && !p.chain.includes(c.name)) { f.startAtk(c); clearAtk(h); h.D = 0; }
  }

  /* ---------- 敵の掴み：つかむ → 連打で耐える → 相方が殴れば放す／時間切れで投げる ---------- */
  const MASH = () => { const B = BELT.BIT; return B.P | B.K | B.S | B.HS | B.DU | B.SP | B.RC | B.ALL; };
  function grabStep(w) {
    const G = T().grab;
    for (const e of w.en) {
      if (!e.alive) continue;
      const f = e.f, a = f.atk;
      if (!e.grab) { // つかむ瞬間
        if (f.state !== 'attack' || !a || !a.def.grab || a.f !== a.def.anim.st) continue;
        const p = w.pl.find(q => { const dx = (q.f.x - f.x) * f.facing; return q.alive && !q.down && q.held < 0 && q.lane === e.lane && dx > -.15 && dx < .95 * e.scale && q.f.y < .08 && C().hittable(q.f) && !(q.f.thrInv > 0); });
        if (!p) continue; // 空振り（隙は技の残り）
        const v = p.f; v.state = 'thrown'; v.sf = 0; v.atk = null; v.thr = null; v.thrownBy = null; v.vx = 0; v.vy = 0; v.y = .12; v.facing = -f.facing; v.endCombo();
        p.held = e.id; p.mash = 0; p.lm = null;
        f.state = 'bgrab'; f.sf = 0; f.atk = null; f.vx = 0; e.grab = { id: p.id, t: G.holdF, age: 0, presses: 0 };
        hold(w, e, p); ev({ t: 'grab', pi: p.pi }); ev({ t: 'sfx', k: 'block' });
        continue;
      }
      const g = e.grab, p = w.pl.find(q => q.id === g.id);
      if (f.state !== 'bgrab') { release(w, e, 'help'); continue; } // 殴られた・倒れた
      g.presses = Math.min(999, g.presses + p.mash); g.t = Math.min(g.t + p.mash * G.perPress, G.holdF * 2); p.mash = 0; g.t--; g.age++;
      const alone = !w.pl.some(q => q !== p && q.alive && !q.down);
      if (alone && g.presses >= G.escapePresses) { release(w, e, 'mash'); f.state = 'hit'; f.sf = 0; f.stun = 36; f.vx = -f.facing * 1.6; continue; }
      if (g.t <= 0 || g.age >= G.maxF) { // 投げる
        release(w, e, 'throw'); W.curZ = zOf(p); FXB.throwHit(f, p.f, false); e.rec = 34; continue;
      }
      hold(w, e, p);
    }
  }
  function hold(w, e, p) { p.lane = e.lane; p.f.x = Math.max(screenL(w), Math.min(screenR(w), e.f.x + e.f.facing * .5 * e.scale)); }
  function release(w, e, how) {
    const p = w.pl.find(q => q.id === e.grab.id), v = p.f; e.grab = null; p.held = -1; p.mash = 0;
    if (v.state === 'thrown') { v.state = 'idle'; v.sf = 0; v.y = 0; v.vy = 0; if (how !== 'throw') v.inv = T().grab.safeF; }
    if (how === 'help' || how === 'mash') ev({ t: 'grabEnd', how, pi: p.pi });
  }

  /* ---------- 2人の合体技 ---------- */
  const T2 = () => T().team;
  const canTeam = (w, p) => p.alive && !p.down && p.held < 0 && !p.lm && p.f.grounded && !['hit', 'block', 'thrown', 'down', 'ko', 'getup'].includes(p.f.state) && p.f.hp > T2().cost + T2().minHp;
  const teamFoes = w => w.en.filter(e => e.alive && e.entered && e.f.state !== 'ko' && !(e.f.inv > 0));
  function syncPress(w, p) { // 必殺を押した：しばらく「待ち」になる
    if (w.superCd > 0 || w.st.clear || w.st.over || !canTeam(w, p) || !teamFoes(w).length) return;
    const first = !w.pl.some(q => q.sync > 0); p.sync = T2().windowF;
    if (first) ev({ t: 'syncWait', pi: p.pi });
  }
  function teamStep(w) {
    if (w.superCd > 0) w.superCd--;
    const both = w.np === 2 && w.pl.every(p => p.sync > 0 && canTeam(w, p));
    if (!both) { for (const p of w.pl) if (p.sync > 0) p.sync--; return; }
    const G = T2(), foes = teamFoes(w), mid = w.pl.reduce((s, p) => s + p.f.x, 0) / w.pl.length;
    for (const p of w.pl) { const f = p.f; p.sync = 0; f.hp -= G.cost; f.atk = null; f.state = 'idle'; f.stun = 0; f.vx = 0; f.startAtk(MV.team); f.inv = G.inv; p.I.buf.Q = 0; }
    w.superCd = G.cdF; w.score.teams++;
    for (const e of foes) {
      const d = e.f, a = w.pl[0].f, dir = d.x >= mid ? 1 : -1, dmg = e.boss ? G.bossDmg : G.dmg;
      d.hp = Math.max(0, d.hp - dmg); d.combo = 1; d.comboDmg = dmg; HIT.score(a, dmg); d.atk = null; d.thr = null;
      d.state = d.hp <= 0 ? 'ko' : 'down'; d.sf = 0; d.stun = 40; d.air = true; d.vx = dir * 3.4; d.vy = 4.2; d.y = Math.max(d.y, .02);
      if (d.hp <= 0) HIT.ko(a, d);
      e.fly = { by: w.pl[0].id, t: 40, hit: [] }; e.lastBy = -1;
      HIT.spark(d.x, d.y + .8, false, true); ev({ t: 'dmg', x: d.x, y: d.y + 1.3 * e.scale, z: zOf(e), v: dmg, pl: false });
    }
    w.hitstop = Math.max(w.hitstop, 18);
    ev({ t: 'team', x: mid, n: foes.length });
  }

  /* ---------- 壁張り付きと WALL BREAK（画面ロック中だけ。画面の端が壁） ---------- */
  function wallStep(w) {
    const t = T();
    for (const e of w.en) {
      if (!e.alive) continue; const D = e.f;
      if (e.wallT > 0) {
        if (D.state === 'ko') { e.wallT = 0; continue; }
        e.wallT--; D.x = e.wallX; D.y = e.wallY; D.vx = 0; D.vy = 0; D.air = true; D.state = 'hit'; D.stun = Math.max(D.stun, 2);
        if (!e.wallT) { D.state = 'down'; D.stun = 30; D.vy = -1; } // 張り付きが終わって落ちる
        continue;
      }
      if (e.boss || !w.st.lock || !e.fly || !e.entered || Math.abs(D.vx) < t.flyHitSpeed || !['hit', 'down'].includes(D.state)) continue;
      const L = screenL(w), Rr = screenR(w);
      if ((D.x <= L + .02 && D.vx < 0) || (D.x >= Rr - .02 && D.vx > 0)) { /* 端に当たってもまだ外へ飛んでいる */ e.wallT = t.wall.stickF; e.wallX = D.x; e.wallY = Math.max(.15, Math.min(.5, D.y)); e.fly = null; ev({ t: 'wallStick', x: D.x, z: zOf(e) }); }
    }
  }
  function wallBreak(w, a, d) {
    const t = T(), D = d.f, side = D.x > w.st.cx ? 1 : -1;
    d.wallT = 0; D.state = 'down'; D.stun = 50; D.vx = -side * 5.2; D.vy = 4.2; D.air = true; d.fly = { by: a.id, t: 60, hit: [] };
    w.score.pts += t.wall.pts; w.posT = t.wall.posF; for (const p of w.pl) if (p.alive && !p.down) p.f.tension = Math.min(100, p.f.tension + t.wall.tension);
    w.hitstop = Math.max(w.hitstop, 20); ev({ t: 'wallBreak', x: D.x, y: D.y, z: zOf(d) });
  }

  /* ---------- 一撃必殺 ---------- */
  function ikStep(w, p, h) {
    if (p.ikReq <= 0) return false; p.ikReq--; const f = p.f;
    if (f.tension < 100 || !(f.free() && f.grounded) || p.held >= 0) return false;
    p.ikReq = 0; f.tension = 0; f.startAtk(MV.ik); f.inv = 90; h.RC = 0; h.Q = 0; clearAtk(h); ev({ t: 'ikStart', id: p.id, x: f.x, z: zOf(p) }); return true;
  }
  function ikHit(w, p) {
    const t = T(), f = p.f; let best = null, bd = t.ik.range;
    for (const e of w.en) { if (!e.alive || !e.entered || e.f.state === 'ko') continue; const dx = (e.f.x - f.x) * f.facing; if (dx < -.2 || dx > bd) continue; bd = dx; best = e; }
    if (!best) { ev({ t: 'ik', hit: false, x: f.x }); return; }
    const D = best.f, dmg = best.boss ? Math.round(best.hpMax * t.ik.ikBoss) : D.hp;
    D.hp = Math.max(0, D.hp - dmg); D.atk = null; D.thr = null; D.combo = 1; D.comboDmg = dmg; HIT.score(f, dmg);
    D.state = D.hp <= 0 ? 'ko' : 'down'; D.sf = 0; D.stun = 50; D.air = true; D.vx = f.facing * 5.5; D.vy = 5; D.y = Math.max(D.y, .05); best.wallT = 0;
    if (D.hp <= 0) { HIT.ko(f, D); w.score.pts += t.ik.pts; }
    best.fly = { by: p.id, t: 60, hit: [] }; w.hitstop = Math.max(w.hitstop, 30);
    ev({ t: 'ik', hit: true, kill: D.hp <= 0, x: D.x, y: D.y, z: zOf(best) });
  }

  /* ---------- ボスの怒り ---------- */
  function rageStep(w, e) {
    const G = T().rage, f = e.f;
    if (!e.boss || e.rage || !e.entered || f.hp <= 0 || f.hp > e.hpMax * G.at || !f.grounded || f.state === 'bgrab' || f.state === 'down') return;
    e.rage = true; f.atk = null; f.state = 'idle'; f.sf = 0; f.stun = 0; f.vx = 0; f.endCombo(); f.inv = G.inv; f.ST.spd *= G.spd;
    e.ai.st = 'retreat'; e.ai.t = 0; e.ai.cool = G.inv; e.ai.plan = null;
    G.call.forEach((k, i) => w.st.queue.push({ e: k, from: i & 1 ? -1 : 1 }));
    ev({ t: 'rage', id: e.id });
  }

  /* ---------- プレイヤー ---------- */
  function nearestEnemy(w, p, maxD) {
    let best = null, bd = maxD;
    for (const e of w.en) { if (!e.alive || e.f.state === 'ko' || e.lane !== p.lane) continue; const d = Math.abs(e.f.x - p.f.x); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  const TWO = () => T().normals === 'two'; // 通常技を P・S の2つに絞る（tuning.js normals）
  const atkPressed = h => h.P || h.HP || h.LK || h.K;
  const clearAtk = h => { h.P = h.HP = h.LK = h.K = 0; };
  function playerStep(w, p, b) {
    const f = p.f, B = BELT.BIT;
    if (!p.alive) return;
    w.M.stepMove(p);
    arenaFor(w, p);
    if (p.down) { f.update(BELT.ai.blank(), null, false); return; }
    if (p.held >= 0) { for (const k in p.I.buf) p.I.buf[k] = 0; p.I.laneT = 0; p.I.all = 0; f.update(BELT.ai.blank(), null, false); return; } // 掴まれている：連打だけ数える
    const opp = nearestEnemy(w, p, 3.2);
    if (!opp && f.free() && f.grounded) { const l = b & B.L, r = b & B.R; if (r && !l) f.facing = 1; else if (l && !r) f.facing = -1; } // 近くに敵がいなければ進む向きを向く
    const h = BELT.inRead(p.I, b, f.facing);
    if (p.daReq > 0) p.daReq--;
    // 回復・点のアイテムは触れれば取る（剣を持っていても）
    { const it = w.items.find(i => i.lane === p.lane && Math.abs(i.x - f.x) < T().pickR && ['heal', 'score'].includes(BELT.ITEMS[i.kind].kind)); if (it) pick(w, p, it); }
    if (f.state === 'block' && p.daReq > 0 && f.tension >= T().dead.cost) { p.daReq = 0; // デッドアングルアタック：ガード中に 前＋HS
      f.tension -= T().dead.cost; f.state = 'idle'; f.stun = 0; f.atk = null; f.startAtk(MV.dead); f.inv = 18; clearAtk(h); ev({ t: 'deadAngle', id: p.id, x: f.x, z: zOf(p) });
    }
    if (f.state === 'hit' || f.state === 'block') h.RC = 0; // バーストは使わない（全方位技に置き換え）
    const free = f.free() && f.grounded;
    if (p.lm) { const n = BELT.ai.blank(); f.update(n, null, true); BELT.inAfter(p.I, h); return; } // ライン移動中は無防備
    // ライン移動
    if (h.lane && free) { if (w.M.move(w, p, h.lane)) { h.laneUsed = 1; ev({ t: 'sfx', k: 'swing' }); f.state = 'idle'; f.vx = 0; f.update(BELT.ai.blank(), null, true); BELT.inAfter(p.I, h); return; } }
    // 全方位技：体力を払う。立っているとき・食らっている・ガードしているときに出せる
    if (h.all && f.hp > T().allRangeCost + T().allRangeMinHp && (free || ['hit', 'block', 'attack', 'land', 'walk', 'walkB', 'crouch', 'dash'].includes(f.state)) && f.state !== 'thrown') {
      f.hp -= T().allRangeCost; f.atk = null; f.state = 'idle'; f.stun = 0; f.vx = 0; f.combo = 0; f.startAtk(MV.allRange); f.inv = MV.allRange.invuln; h.allUsed = 1;
      ev({ t: 'allRange', id: p.id, x: f.x, z: zOf(p) }); clearAtk(h);
    }
    if (p.throwReq > 0) { p.throwReq--; if (isBlade(p) && (free || (f.state === 'attack' && f.atk && f.atk.contact))) { p.throwReq = 0; f.atk = null; f.state = 'idle'; f.startAtk(MV.t_throw); clearAtk(h); } }
    // トス：↓＋必殺。通常技が当たったあとならキャンセルして出せる
    const contact = f.state === 'attack' && f.atk && f.atk.contact && f.atk.def.hits[0] && f.atk.f >= f.atk.def.hits[0].st;
    if (f.grounded) p.airSp = false;
    if (TWO() && h.Q && !f.grounded && f.y > .5 && !p.airSp && !isHeavy(p) && (f.state === 'jump' || (f.state === 'attack' && f.atk && f.atk.contact))) { // 空中で必殺：バンディットブリンガー（急降下の叩きつけ。1回のジャンプで1回）
      f.atk = null; f.startAtk(MV.sp_bb); f.vy = -T().spBb.vy; f.vx = f.facing * T().spBb.vx; p.airSp = true; h.Q = 0; clearAtk(h);
    }
    if (h.Q && (free || contact)) {
      const fwd = f.facing > 0 ? h.r : h.l, back = f.facing > 0 ? h.l : h.r;
      if (!TWO() || isHeavy(p)) { if (h.d) { f.startAtk(MV.toss); h.Q = 0; } } // 5ボタンのとき（とでかい物を持っているとき）は今までどおり ↓＋必殺＝トス
      else if ((b & B.P) && (b & B.S) && f.tension >= T().spTr.cost) { f.tension -= T().spTr.cost; f.startAtk(MV.sp_tr); h.Q = 0; clearAtk(h); } // P＋S を押しながら必殺：タイランレイブ（テンション50）
      else if ((b & B.S) && fwd && !back && !h.d) { f.startAtk(MV.sp_ct); p.throwLane = h.laneHeld || 0; h.Q = 0; clearAtk(h); } // S を押しながら 前＋必殺：ぶっきらぼうに投げる（コマンド投げ）
      else if ((b & B.S) && h.d) { f.startAtk(MV.sp_nrv); h.Q = 0; clearAtk(h); } // S を押しながら ↓＋必殺：ナイトレイドヴォルテックス（前後を巻き込む渦）
      else if (b & B.S) { f.startAtk(MV.sp_fa); h.Q = 0; clearAtk(h); } // S を押しながら必殺：ファフニール（長く届く突き）
      else if (h.d) { f.startAtk(MV.sp_vv); h.Q = 0; clearAtk(h); } // ↓＋必殺：ヴォルカニックヴァイパー（出だし無敵・2段で浮かせる）
      else if (fwd && !back) { f.startAtk(MV.sp_rv); h.Q = 0; clearAtk(h); } // 前＋必殺：バンディットリヴォルヴァー（踏み込む2段蹴り）
      else if (back && !fwd) { f.startAtk(MV.toss); h.Q = 0; } // 後ろ＋必殺：トス（浮いた敵を相方の方へ）
    }
    // でかい物：必殺（↓なし）で大回転。耐久を2つ使う
    if (isHeavy(p) && h.Q && !h.d && (free || contact)) { if (p.hold.dur > 1) p.hold.dur--; f.startAtk(MV.h_spin); f.inv = T().heavy.spinInv; h.Q = 0; clearAtk(h); ev({ t: 'spin', id: p.id }); }
    if (h.RC && !h.Q && f.tension >= 100 && free && p.ikReq <= 0) { // 覚醒必殺技（格闘の芯の覚醒必殺はベルトでは使わない）
      f.tension = 0; f.startAtk(MV.over, { super: true }); if (f.atk) f.atk.super = true; f.inv = 20; h.RC = 0; clearAtk(h); FXB.superFlash(f);
    }
    if (ikStep(w, p, h)) { f.update(h, opp ? opp.f : null, true); BELT.inAfter(p.I, h); return; }
    // 持っている物の連続技：当てたあと、もう一度攻撃（↓なし）で次の段
    if (p.hold && f.state === 'attack' && f.atk && f.atk.contact && atkPressed(h) && !h.d) {
      const D = BELT.ITEMS[p.hold.kind], ch = D.kind === 'heavy' ? T().heavy.chain : D.kind === 'melee' ? [D.move, D.move + '_2'] : null, a = f.atk, i = ch ? ch.findIndex(n => MV[n] === a.def) : -1, hl = a.def.hits[0];
      if (i >= 0 && i < ch.length - 1 && MV[ch[i + 1]] && a.f >= hl.st + hl.act - 1) { f.startAtk(MV[ch[i + 1]]); clearAtk(h); }
    }
    // アイテム：上で攻撃＝拾う、持っている間の攻撃＝使う、↓＋攻撃＝投げる
    if (free && atkPressed(h)) {
      if (isBlade(p)) { // 剣：↓＋P で足元の武器と持ち替え（剣はその場に置く）。ほかの攻撃は素手・剣の通常技（格闘の芯に任せる）
        const it = h.d && h.P && w.items.find(i => i.lane === p.lane && Math.abs(i.x - f.x) < T().pickR && !['heal', 'score'].includes(BELT.ITEMS[i.kind].kind));
        if (it) { const sw = p.hold; sw.x = f.x; sw.lane = p.lane; p.hold = null; pick(w, p, it); w.items.push(sw); clearAtk(h); ev({ t: 'swap', id: p.id }); }
      } else if (p.hold) {
        const D = BELT.ITEMS[p.hold.kind];
        if (h.d || D.kind === 'throw') f.startAtk(MV.t_throw);
        else if (D.kind === 'shoot') f.startAtk(MV.w_gun);
        else f.startAtk(MV[D.move]);
        clearAtk(h);
      } else {
        const it = w.items.find(i => i.lane === p.lane && Math.abs(i.x - f.x) < T().pickR);
        if (it) { pick(w, p, it); clearAtk(h); }
        else if (opp && (f.facing > 0 ? h.r : h.l) && (opp.f.x - f.x) * f.facing > -.05 && (opp.f.x - f.x) * f.facing < .6 && C().hittable(opp.f) && opp.f.grounded) { h.T = 1; clearAtk(h); } // つかみ：密着して前＋攻撃
      }
    }
    if (h.T) p.throwLane = h.laneHeld || 0;
    if (h.T && p.hold) h.T = 0;
    comboAssist(p, h);
    const x0 = f.x;
    f.update(h, opp ? opp.f : null, true);
    const ne = w.en.find(e => e.alive && e.entered && e.f.state !== 'ko' && Math.abs(e.f.x - f.x) < 4); // 近くの敵から離れる向きに歩き続けると
    if (ne && w.st.lock && f.grounded && f.state !== 'attack' && Math.abs(f.x - x0) > .004 && Math.sign(f.x - x0) === Math.sign(f.x - ne.f.x)) { if (++p.negF >= T().neg.negF) { p.negF = 0; if (f.tension > 0) { f.tension = 0; ev({ t: 'negative', id: p.id }); } } } else if (p.negF > 0) p.negF = Math.max(0, p.negF - 2); // ネガティブペナルティ
    if (isBlade(p) && f.state === 'attack' && f.atk && MV.swordMap.has(f.atk.def)) f.atk.def = MV.swordMap.get(f.atk.def); // 剣を持っていると S・HS は剣の技
    if (isHeavy(p) && f.grounded && ['walk', 'walkB', 'dash'].includes(f.state)) f.x = x0 + (f.x - x0) * T().heavy.walk; // でかい物を持つと遅い
    BELT.inAfter(p.I, h);
  }
  function pick(w, p, it) {
    const D = BELT.ITEMS[it.kind]; w.items.splice(w.items.indexOf(it), 1);
    if (D.kind === 'heal') { p.f.hp = Math.min(100, p.f.hp + D.heal); ev({ t: 'pick', id: p.id, kind: it.kind, heal: D.heal }); return; }
    if (D.kind === 'score') { w.score.pts += D.pts; ev({ t: 'pick', id: p.id, kind: it.kind, pts: D.pts }); return; }
    p.hold = it; ev({ t: 'pick', id: p.id, kind: it.kind });
  }

  /* ---------- 敵 ---------- */
  function enemyStep(w, e) {
    const f = e.f; w.M.stepMove(e);
    if (!e.entered && f.x > screenL(w) - .2 && f.x < screenR(w) + .2) e.entered = true;
    arenaFor(w, e);
    rageStep(w, e);
    if (f.state === 'ko') { f.update(BELT.ai.blank(), null, false); return; }
    if (f.state === 'bgrab') { // 掴んでいる／投げたあとの隙
      if (!e.grab && --e.rec <= 0) { f.state = 'idle'; f.sf = 0; e.ai.st = 'retreat'; e.ai.t = 0; e.ai.cool = BELT.ENEMIES[e.kind].cool[0]; }
      f.update(BELT.ai.blank(), null, false); return;
    }
    if (e.stopT > 0) { e.stopT--; f.update(BELT.ai.blank(), null, false); return; } // 消火器の煙で止まる
    const inp = BELT.ai.think(w, e, MV);
    if (inp.pickId && f.free() && f.grounded) { const it = w.items.find(i => i.id === inp.pickId); if (it) { w.items.splice(w.items.indexOf(it), 1); e.hold = it; ev({ t: 'epick', id: e.id, kind: it.kind }); } } // 落ちている物を拾う
    const tg = w.pl.find(p => p.id === e.ai.tgt);
    if (e.lm) { f.update(BELT.ai.blank(), null, true); return; }
    if (inp.lane && f.free() && f.grounded) { if (w.M.move(w, e, inp.lane)) { f.update(BELT.ai.blank(), null, true); return; } }
    if (inp.move && tg) {
      const canCancel = f.state === 'attack' && f.atk && f.atk.contact;
      if ((f.free() && f.grounded) || canCancel) { f.facing = Math.sign(tg.f.x - f.x) || f.facing; f.startAtk(inp.move); }
    }
    f.update(inp, tg && tg.lane === e.lane ? tg.f : null, true);
  }

  /* ---------- 技の途中で出すもの（投げる・撃つ） ---------- */
  function afterUpdate(w) {
    for (const p of w.pl) { const a = p.f.atk; if (p.alive && p.f.state === 'attack' && a && a.def === MV.ik && a.f === a.def.anim.st) ikHit(w, p); }
    for (const e of w.en) { const a = e.f.atk; if (e.alive && e.f.state === 'attack' && a && a.def === MV.b_quake && a.f === a.def.hits[0].st) ev({ t: 'quake', x: e.f.x }); }
    for (const p of w.pl) {
      const f = p.f, a = f.atk; if (!p.alive || f.state !== 'attack' || !a) continue;
      if (a.def === MV.t_throw && a.f === 7 && p.hold) { const it = p.hold; p.hold = null; throwItem(p, it, false); }
      if (a.def === MV.w_gun && a.f === 5 && p.hold) {
        spawnProj(p, { kind: 'bullet', item: 'gun', hit: BELT.PROJ_HITS.bullet, x: f.x + f.facing * .5, y: 1.15, vx: f.facing * 16, vy: 0, life: 30, mode: 'bullet' });
        ev({ t: 'sfx2', k: 'gun', x: f.x, z: zOf(p) }); p.hold.ammo--; p.hold.dur = p.hold.ammo;
        if (p.hold.ammo <= 0) { breakItem(w, p.hold, f.x, 1.1, zOf(p)); p.hold = null; }
      }
    }
  }
  function throwItem(e, it, enemy) {
    const D = BELT.ITEMS[it.kind], f = e.f, wt = D.weight || 1, sp = Math.max(4.5, 10 / Math.sqrt(wt));
    const mode = D.throwAs || 'arc';
    spawnProj(e, { kind: 'item', item: it.kind, dur: it.dur, ammo: it.ammo, hit: BELT.PROJ_HITS[D.hit] || BELT.PROJ_HITS.box, x: f.x + f.facing * .45, y: mode === 'roll' ? .35 : 1.2,
      vx: f.facing * (mode === 'roll' ? sp * .8 : enemy ? sp * .7 : sp), vy: mode === 'arc' ? (enemy ? 3.8 : 2.6) : mode === 'roll' ? 0 : .8, life: 160, mode, pierce: !!D.pierce });
    ev({ t: 'sfx', k: 'swing' });
  }
  function spawnProj(e, q) { q.id = W.nextId++; q.owner = e.id; q.team = e.team; q.lane = e.lane; q.hitIds = []; W.proj.push(q); return q; }

  /* ---------- 当たり ---------- */
  function opponents(w, a) { return a.team === 0 ? w.en : w.pl; } // 味方には当たらない（team が違う相手だけ）
  function resolveHits(w) {
    const c = C(); c.setArena(screenL(w), screenR(w));
    for (const a of w.pl.concat(w.en)) {
      const f = a.f, at = f.atk; if (!a.alive || a.down || f.state !== 'attack' || !at) continue;
      const def = at.def; at.bh = at.bh || [];
      def.hits.forEach((h, k) => {
        if (at.f < h.st || at.f >= h.st + h.act) return;
        for (const d of opponents(w, a)) {
          if (!d.alive || d.down || !(c.hittable(d.f) || BELT.geom.juggleDown(d))) continue;
          const key = d.id * 8 + k; if (at.bh.includes(key)) continue;
          if (!w.M.canHit(a, h, d) || !c.heightOk(h.h, d.f, f.y)) continue;
          at.bh.push(key);
          hitOne(w, a, d, h, def.name, f.facing, { sp: !!def.sp }, false);
        }
        for (const pr of w.props) { // 壊せる物
          if (pr.broken) continue; const key = 1e6 + pr.id * 8 + k; if (at.bh.includes(key)) continue;
          if (!w.M.canHitProp(a, h, pr)) continue; at.bh.push(key); damageProp(w, pr, h.prop || 1, a.f.x);
          if (a.hold && def !== MV.t_throw) useDur(w, a);
        }
      });
    }
  }
  // 1発当てる：2人協力の補正・浮かせ回数の補正 → 格闘の landHit → ベルトの属性（吹き飛ばし・ライン飛ばし・トス）
  function hitOne(w, a, d, h, name, dir, o, proj) {
    const t = T(), D = d.f, inCombo = D.state === 'hit' || D.state === 'down' || (D.air && D.state !== 'jump');
    let hh = h;
    if (d.team === 1) {
      if (!inCombo) { d.launches = 0; d.hitters = 0; d.relay = 0; }
      if (h.launch && ++d.launches > t.launchCap) hh = Object.assign({}, hh, { launch: false }); // 浮かせ回数の補正
      d.hitters = (d.hitters || 0) | (1 << (a.pi || 0));
      if (w.np === 2 && inCombo && d.hitters === 3) hh = Object.assign({}, hh, { dmg: hh.dmg * Math.max(t.coopProrationMin, 1 - t.coopProration * D.combo) }); // 2人でお手玉するときの補正
    }
    if (a.team === 1 && d.team === 0) hh = Object.assign({}, hh, { dmg: hh.dmg * t.diff.dmg[w.diff] }); // 難しさ
    if (w.dangerT > 0) hh = Object.assign({}, hh, { dmg: hh.dmg * t.danger.dmg }); // DANGER TIME
    if (a.team === 0 && w.posT > 0) hh = Object.assign({}, hh, { dmg: hh.dmg * t.wall.posMul }); // ポジティブボーナス
    if (a.team === 0 && a.f.hp > 0 && a.f.hp <= t.pinch.hp) hh = Object.assign({}, hh, { dmg: hh.dmg * t.pinch.mul }); // ピンチで強くなる
    if (t.gOverride && t.gOverride.dmgMul) hh = Object.assign({}, hh, { dmg: hh.dmg * t.gOverride.dmgMul });
    if (BELT.geom.juggleDown(d)) { D.state = 'hit'; D.air = true; } // 吹き飛んでいる敵への追い打ち
    W.curZ = zOf(d);
    const g = D.state === 'attack' && D.atk && D.atk.def.grab;
    if (g && !proj && hh.dmg < t.grab.armorDmg) { // 掴みの構え：弱い打撃はダメージだけで、止まらない（当てた側はキャンセルできる）
      const dmg = Math.max(1, Math.round(hh.dmg * a.f.ST.atk * D.ST.def));
      if (D.hp > dmg) { D.hp -= dmg; if (a.f.atk) a.f.atk.contact = true; w.hitstop = Math.max(w.hitstop, 4); ev({ t: 'sfx', k: 'block' }); HIT.spark(D.x - dir * .15, D.y + .9, true, false); return 'armor'; }
    }
    const dx = Math.abs(D.x - a.f.x), hx = a.f.x + dir * Math.min(Math.max(dx, .2), (h.reach || .8) * .9);
    const shieldUp = d.team === 1 && a.team === 0 && !!(BELT.ENEMIES[d.kind] || {}).shield && D.back; // ガードを上げている盾持ち（当てて通ったら「ガード崩し」）
    if (d.team === 1 && hh.crush && D.back) { D.back = false; if (D.state === 'block') D.state = 'idle'; } // でかい物はガードを崩す
    const counter = d.team === 1 && D.state === 'attack' && D.atk && D.atk.f < ((D.atk.def.hits[0] || D.atk.def.anim || { st: 0 }).st);
    if (counter && w.dangerT > 0 && a.team === 0) hh = Object.assign({}, hh, { dmg: hh.dmg * t.danger.mortal, launch: true });
    const hp0 = D.hp, heavyAtk = a.team === 0 && !proj && isHeavy(a);
    const r = C().landHit(a.f, D, hh, name, dir, proj ? D.x - dir * .15 : hx, Object.assign({ proj: !!proj }, o));
    collectStop(w);
    if (r !== 'miss' && !proj && a.f.atk) { a.f.atk.contact = true; if (r === 'hit') a.f.atk.hitConfirm = true; }
    if (r !== 'miss' && !proj && a.hold) useDur(w, a);
    if (r === 'block' && d.team === 0 && d.fd) { a.f.vx = dir * T().fd.push; D.vx = 0; ev({ t: 'fd', x: D.x, z: zOf(d) }); } // フォルトレス：押し返す
    if (D.hp < hp0) ev({ t: 'dmg', x: D.x, y: D.y + 1.3 * d.scale, z: zOf(d), v: Math.round(hp0 - D.hp), pl: d.team === 0 });
    if (r !== 'hit') return r;
    if (shieldUp) { w.score.gbreak++; w.score.pts += T().haz.bonusGB; w.hitstop = Math.max(w.hitstop, 6); ev({ t: 'guardBreak', x: D.x, y: D.y + 1.3 * d.scale, z: zOf(d) }); } // 盾持ちのガードを崩した
    if (d.team === 0) w.st.hurt = true;
    if (a.team === 0 && !proj && a.f.atk && a.f.atk.def.sp && a.f.atk.def.key) { const fin = !!(hh.down || hh.blow || hh.launch); if (fin) w.hitstop = Math.max(w.hitstop, T().spFx.stopFin); ev({ t: 'spHit', k: a.f.atk.def.key, x: D.x, y: D.y, z: zOf(d), fin }); } // 必殺が当たった（演出用。締めの一撃は少し長く止める）
    if (counter && a.team === 0) { w.hitstop = Math.max(w.hitstop, w.dangerT > 0 ? 28 : 14); ev({ t: 'counter', x: D.x, z: zOf(d), mortal: w.dangerT > 0 }); }
    if (d.team === 1 && d.wallT > 0 && D.state !== 'ko') { wallBreak(w, a, d); return r; }
    if (heavyAtk) { ev({ t: 'shake', v: .06 }); ev({ t: 'heavyHit', x: D.x, kind: (a.hold || {}).kind || 'bench' }); }
    if (isHeavy(d) && (D.state === 'down' || D.state === 'ko' || hh.down || hh.blow || hh.launch)) dropHeld(w, d); /* 倒されると落とす */
    const J = t.juggle;
    if (juggler(d) && D.state !== 'ko') {
      if (D.state === 'hit' && D.air && D.combo <= J.maxHits) {
        if (hh.launch) D.vy = Math.min(D.vy, J.launchVy);
        else if (inCombo && d.lastBy >= 0 && d.lastBy !== a.pi) D.vy = Math.max(D.vy, J.relayVy); // 相方からのリレー
        D.stun = Math.max(D.stun, J.minStun);
      } else if (D.state === 'hit' && !D.air) D.stun += J.groundStun;
    }
    if (a.team === 0 && !proj && D.air) { // 浮いた敵に当てた側：ジャンプキャンセルでき、空中なら少し浮いてジャンプがもう1回
      if (a.f.atk) a.f.atk.onAir = true;
      if (!a.f.grounded) { a.f.vy = Math.max(a.f.vy, J.followVy); if (!a.airRefill && a.f.jumps < 1) { a.f.jumps = 1; a.airRefill = true; } }
    }
    if (h.blow) { D.vx = dir * h.blow; D.vy = Math.max(D.vy, 3.0); D.y = Math.max(D.y, .02); D.air = true; if (D.state === 'hit' || D.state === 'idle') D.state = 'down', D.stun = Math.max(D.stun, 30); }
    if (h.blow || h.down || hh.launch) d.fly = { by: a.id, t: 45, hit: [] };
    if (h.laneKnock) w.M.knock(w, d, h.laneKnock);
    if (d.team === 1) {
      if (h.toss) toss(w, a, d);
      if (d.lastBy >= 0 && d.lastBy !== a.pi && D.combo > 1) { w.coop.tossT = 50; ev({ t: 'toss', id: d.id }); }
      if (w.np === 2 && inCombo && D.air && d.lastBy >= 0 && d.lastBy !== a.pi) relay(w, d);
      d.lastBy = a.pi; w.coop.combo = D.combo; w.coop.ent = d.id; w.coop.by = a.pi;
      if (D.combo > w.score.maxCombo) w.score.maxCombo = D.combo;
      if (D.combo > d.cmax) d.cmax = D.combo;
    }
    return r;
  }
  // リレー：浮いた敵を2人が交互に叩くごほうび（点と、2人の体力の回復）。1つのコンボで maxN 回まで
  function relay(w, d) {
    const R2 = T().relay, n = ++d.relay; if (n > R2.maxN) return;
    w.score.pts += R2.pts * n; w.score.relayMax = Math.max(w.score.relayMax, n);
    let heal = 0;
    if (n >= 2) for (const p of w.pl) if (p.alive && !p.down && p.f.hp > 0 && p.f.hp < 100) { const v = Math.min(R2.heal, 100 - p.f.hp); p.f.hp += v; heal = Math.max(heal, v); }
    ev({ t: 'relay', n, pts: R2.pts * n, heal });
  }
  // トス：浮いた敵を相方の方へ打ち上げる。相方が別のラインならライン越し
  function toss(w, a, d) {
    const mate = w.pl.find(p => p !== a && p.alive && !p.down), t = T(), D = d.f;
    if (!mate) return;
    const dx = mate.f.x - D.x; D.vy = t.tossVy; D.vx = Math.max(-t.tossVxMax, Math.min(t.tossVxMax, dx * .9)); D.air = true; D.y = Math.max(D.y, .05);
    D.stun = Math.max(D.stun, 46);
    if (mate.lane !== d.lane) w.M.knock(w, d, mate.lane > d.lane ? 1 : -1);
    w.coop.tossT = 60; ev({ t: 'toss', id: d.id, cross: mate.lane !== d.lane });
  }
  function dropHeld(w, p) {
    const it = BELT.world.newItem(w, p.hold.kind, Math.max(screenL(w), Math.min(screenR(w), p.f.x)), p.lane); it.dur = p.hold.dur; w.items.push(it); p.hold = null; ev({ t: 'drop', id: p.id });
  }
  function useDur(w, a) {
    const it = a.hold; if (!it) return; const D = BELT.ITEMS[it.kind]; if (D.kind === 'shoot' || D.unbreak) return;
    if (a.f.atk) { if (a.f.atk.durUsed) return; a.f.atk.durUsed = true; }
    it.dur--; if (it.dur <= 0) { breakItem(w, it, a.f.x + a.f.facing * .5, 1.0, zOf(a)); a.hold = null; }
  }
  function breakItem(w, it, x, y, z) { const D = BELT.ITEMS[it.kind]; ev({ t: 'itemBreak', kind: it.kind, how: D.onBreak || 'crumble', x, y, z, size: (D.weight || 1) * .6 }); }

  /* ---------- 壊せる物 ---------- */
  function damageProp(w, pr, n, x, gen) {
    const P = BELT.PROPS[pr.kind]; pr.hp -= n; if (P.bonus) w.score.pts += 10 * n; // ボーナスの的は殴るたびに点
    if (pr.hp > 0) { ev({ t: 'crack', id: pr.id, kind: pr.kind, x, z: w.M.z(pr), size: P.size }); return; }
    pr.broken = true; if (P.glass) w.score.glass++;
    if (P.explode) w.blasts.push({ x: pr.x, lane: pr.lane, kind: pr.kind, gen: gen || 0, t: gen ? T().haz.chainDelay : T().haz.blastDelay }); // 爆発樽：少し遅れて爆発（巻き込まれた樽は gen が増えて連鎖）
    w.hitstop = Math.max(w.hitstop, P.size >= 1.3 ? T().glassStopBig : T().glassStopSmall); // 大きなガラスはヒットストップ（状態の中）
    ev({ t: 'break', id: pr.id, kind: pr.kind, x: pr.x, hx: x, y: (P.y0 + P.y1) / 2, z: w.M.z(pr), size: P.size, glass: !!P.glass });
    if (pr.drop) w.items.push(BELT.world.newItem(w, pr.drop, pr.x, pr.lane === 0 ? 1 : pr.lane));
    w.score.pts += P.glass ? 300 : 100;
  }

  /* ---------- 投げた物・弾・地走り炎 ---------- */
  function projStep(w) {
    const t = T(), c = C(), G = t.itemGrav, DT = c.DT;
    for (let i = w.proj.length - 1; i >= 0; i--) {
      const q = w.proj[i]; q.life--;
      if (q.mode === 'arc' || q.mode === 'straight') { q.vy -= G * (q.mode === 'straight' ? .25 : 1) * DT; q.y += q.vy * DT; }
      if (q.mode === 'roll') { if (q.y > 0) { q.vy -= G * DT; q.y = Math.max(0, q.y + q.vy * DT); } q.vx *= .996; }
      q.x += q.vx * DT;
      let gone = q.life <= 0 || q.x < w.st.cx - t.screenHalf - 2 || q.x > w.st.cx + t.screenHalf + 2;
      const box = [q.x - .2, q.x + .2, q.y - .25, q.y + .25];
      // 人に当たる（同じライン・相手チームだけ）
      for (const d of q.team === 0 ? w.en : w.pl) {
        if (gone || !d.alive || d.down || !c.hittable(d.f) || !w.M.projHits(q, d) || q.hitIds.includes(d.id)) continue;
        if (!BELT.geom.overlap(box, BELT.geom.hurt(d))) continue;
        q.hitIds.push(d.id);
        const own = w.pl.concat(w.en).find(e => e.id === q.owner);
        const r = hitOne(w, own, d, q.hit, q.hit.name, Math.sign(q.vx) || 1, { sp: q.kind === 'flame' }, true);
        if (r === 'miss') continue;
        if (q.kind === 'item') { q.dur--; const D = BELT.ITEMS[q.item]; if (D.breakOnHit || q.dur <= 0) { endItem(w, q, true); gone = true; } else if (!q.pierce) { q.vx *= -.25; q.vy = 2; q.mode = 'arc'; } }
        else if (q.kind !== 'flame' || r) gone = true;
      }
      // 壊せる物
      for (const pr of w.props) { if (gone || pr.broken || q.hitIds.includes(-pr.id)) continue; const P = BELT.PROPS[pr.kind]; if (!(P.hitAll ? true : pr.lane === q.lane)) continue;
        if (BELT.geom.overlap(box, BELT.geom.propBox(pr))) { q.hitIds.push(-pr.id); damageProp(w, pr, q.kind === 'bullet' ? 1 : 2, q.x); if (q.kind === 'item' && BELT.ITEMS[q.item].breakOnHit) { endItem(w, q, true); gone = true; } } }
      // 床
      if (!gone && q.kind === 'item' && q.mode !== 'roll' && q.y <= 0) { endItem(w, q, BELT.ITEMS[q.item].breakOnHit); gone = true; }
      if (!gone && q.kind === 'item' && q.mode === 'roll' && Math.abs(q.vx) < .7) { endItem(w, q, false); gone = true; }
      if (gone && q.kind === 'item' && BELT.ITEMS[q.item].unbreak && !q.ended) endItem(w, q, false); // 剣などは画面の外へ飛んでも、端に落ちて残る
      if (gone) w.proj.splice(w.proj.indexOf(q), 1);
    }
    for (const s of w.smoke) s.t--; w.smoke = w.smoke.filter(s => s.t > 0);
  }
  // 投げた物の終わり：割れる・煙・床に落ちて（耐久が残れば）また拾える
  function endItem(w, q, broke) {
    q.ended = true; const D = BELT.ITEMS[q.item], z = w.M.z(q);
    if (broke || q.dur <= 0) {
      ev({ t: 'itemBreak', kind: q.item, how: D.onBreak || 'crumble', x: q.x, y: Math.max(.2, q.y), z, size: (D.weight || 1) * .7 });
      if (D.blast) w.blasts.push({ x: q.x, lane: q.lane, kind: D.blast, gen: 0, t: T().haz.blastDelay }); // 爆弾：着地か当たった所で爆発
      if (D.onBreak === 'smoke' && D.smoke) { w.smoke.push({ x: q.x, lane: q.lane, r: D.smoke.r, t: 90 }); for (const e of w.en) if (e.alive && Math.abs(e.lane - q.lane) <= 1 && Math.abs(e.f.x - q.x) < D.smoke.r) e.stopT = Math.max(e.stopT, D.smoke.stopF); ev({ t: 'smoke', x: q.x, z, r: D.smoke.r }); }
      if (D.drop) w.items.push(BELT.world.newItem(w, D.drop, q.x, q.lane));
      return;
    }
    const it = BELT.world.newItem(w, q.item, Math.max(w.st.cx - T().screenHalf + .3, Math.min(w.st.cx + T().screenHalf - .3, q.x)), q.lane); it.dur = q.dur; it.ammo = q.ammo || 0; w.items.push(it);
    ev({ t: 'sfx', k: 'land' });
  }

  /* ---------- 吹き飛んだ敵が、ほかの敵・ガラスにぶつかる ---------- */
  function flyStep(w) {
    const t = T();
    for (const e of w.en.concat(w.pl)) {
      if (!e.alive || !e.fly) continue; const f = e.fly; f.t--; if (f.t <= 0) { e.fly = null; continue; }
      const D = e.f; if (Math.abs(D.vx) < t.flyHitSpeed || !['hit', 'down', 'ko'].includes(D.state)) continue;
      const box = [D.x - .3 * e.scale, D.x + .3 * e.scale, D.y, D.y + 1.0 * e.scale];
      if (e.team === 1) for (const o of w.en) {
        if (o === e || !o.alive || o.lane !== e.lane || f.hit.includes(o.id) || !C().hittable(o.f)) continue;
        if (!BELT.geom.overlap(box, BELT.geom.hurt(o))) continue; f.hit.push(o.id);
        const by = w.pl.find(p => p.id === f.by) || w.pl[0];
        hitOne(w, by, o, Object.assign({}, BELT.PROJ_HITS.fly, { dmg: t.flyHitDmg }), '飛んできた敵', Math.sign(D.vx), {}, true);
      }
      for (const pr of w.props) { if (pr.broken || f.hit.includes(-pr.id)) continue; const P = BELT.PROPS[pr.kind]; if (P.hitAll || pr.lane !== e.lane) continue;
        if (BELT.geom.overlap(box, BELT.geom.propBox(pr))) { f.hit.push(-pr.id); damageProp(w, pr, P.big ? 3 : 2, D.x); if (P.big) { D.vx *= .3; } } }
    }
  }

  /* ---------- ステージの仕掛け（DESIGN 27章）：爆発樽・炎の柱・ベルトコンベア ----------
     状態は w.blasts（爆発の予約）と w.score だけ。炎とコンベアは位置・周期・w.score.frames から決まる（乱数なし）。
     ダメージは攻撃者のいない直接のダメージ（envHit。掴みの投げ throwHit と同じ作り）で、敵にも味方にも当たる */
  function envHit(w, d, dmg, dir, o) {
    const D = d.f, t = T(); o = o || {};
    if (!d.alive || d.gone || d.down || d.held >= 0 || !C().hittable(D)) return false;
    dmg = dmg * (d.team === 0 ? t.diff.dmg[w.diff] : 1) * D.ST.def; if (d.boss) dmg *= o.boss != null ? o.boss : .5;
    dmg = Math.max(1, Math.round(dmg)); W.curZ = zOf(d);
    D.hp = Math.max(0, D.hp - dmg); ev({ t: 'dmg', x: D.x, y: D.y + 1.3 * d.scale, z: zOf(d), v: dmg, pl: d.team === 0 });
    if (d.team === 0) { w.st.hurt = true; if (isHeavy(d)) dropHeld(w, d); }
    if (d.boss && D.hp > 0) { ev({ t: 'spark', x: D.x, y: D.y + 1.1, z: zOf(d), blocked: false, big: true, col: 0xff8a2a, scale: 1 }); return true; } // ボスはのけぞらない（ダメージだけ）
    D.atk = null; D.endCombo(); const ko = D.hp <= 0;
    D.state = ko ? 'ko' : 'down'; D.sf = 0; D.stun = 34; D.air = true; D.vx = dir * (o.blast ? 3.4 : 1.8); D.vy = o.blast ? 3.6 : 3.0; D.y = Math.max(D.y, .01);
    d.fly = { by: -1, t: 40, hit: [] };
    if (ko) { HIT.ko(null, D); if (d.team === 1) { w.score.haz++; w.score.pts += t.haz.bonusKO; } }
    return true;
  }
  function explode(w, b) {
    const X = (BELT.PROPS[b.kind] || {}).explode || BELT.BLASTS[b.kind], L = T().laneZ; let n = 0, ko = 0;
    ev({ t: 'blast', x: b.x, z: L[b.lane], r: X.r, gen: b.gen });
    w.hitstop = Math.max(w.hitstop, 8); w.chainN = w.chainT > 0 ? w.chainN + 1 : 1; w.chainT = T().haz.chainWin; w.score.chainMax = Math.max(w.score.chainMax, w.chainN); // 続けて爆発した数（連鎖）
    for (const e of w.pl.concat(w.en)) {
      if (!e.alive || e.gone || Math.abs(e.lane - b.lane) > X.lanes || (e.team === 1 && !e.entered)) continue;
      const dx = e.f.x - b.x; if (Math.abs(dx) > X.r) continue;
      const hp0 = e.f.hp; if (envHit(w, e, (e.team === 0 ? X.pl : X.en) * (1 - Math.abs(dx) / X.r * .4), Math.sign(dx) || 1, { blast: true, boss: X.boss })) { if (e.team === 1) n++; if (e.f.hp <= 0 && hp0 > 0) ko++; }
    }
    for (const pr of w.props) { if (pr.broken || Math.abs(pr.x - b.x) > X.r || Math.abs(pr.lane - b.lane) > X.lanes + 1) continue; damageProp(w, pr, 3, b.x, b.gen + 1); } // 近くのガラス・木箱・ほかの樽
    if (n || w.chainN >= 2) ev({ t: 'blastHit', n, ko, chain: w.chainN });
  }
  function hazardStep(w) {
    const t = T().haz, fr = w.score.frames, L = screenL(w), Rr = screenR(w), half = T().screenHalf;
    if (w.chainT > 0) w.chainT--;
    for (let i = w.blasts.length - 1; i >= 0; i--) { const b = w.blasts[i]; if (--b.t > 0) continue; w.blasts.splice(i, 1); explode(w, b); }
    for (const h of w.hz) {
      if (h.kind === 'conveyor') { // ベルトコンベア：同じラインの地面にいる人を流す（敵も味方も）
        for (const e of w.pl.concat(w.en)) {
          if (!e.alive || e.gone || e.lane !== h.lane || e.lm || e.held >= 0 || (e.team === 1 && !e.entered)) continue; const f = e.f;
          if (f.y > t.convEdge || f.state === 'thrown' || f.x < h.x0 || f.x > h.x1) continue;
          f.x = Math.max(L, Math.min(Rr, f.x + h.dir * h.speed * C().DT));
        }
      } else if (h.kind === 'rider') { // 横切る乗り物：warn フレームの予告のあと、画面（カメラ）の端から端まで走り抜け、通り道（同じライン）の足元にいる人を跳ね飛ばす
        if (w.st.sec !== h.sec) continue; const run = BELT.riderRun(h), p = (fr + (h.off || 0)) % h.period, s0 = h.period - run;
        if (p === s0 - h.warn) ev({ t: 'riderWarn', lane: h.lane, dir: h.dir, hint: h.hint, look: h.look });
        if (p < s0) continue; if (p === s0) ev({ t: 'riderGo', x: w.st.cx - h.dir * (half + 2), z: T().laneZ[h.lane] });
        const vx = w.st.cx - h.dir * (half + 2) + h.dir * h.speed * (p - s0) / 60;
        for (const e of w.pl.concat(w.en)) {
          if (!e.alive || e.gone || e.lane !== h.lane || e.lm || (e.team === 1 && !e.entered) || e.f.y > t.riderTop || Math.abs(e.f.x - vx) > t.riderHalf) continue;
          envHit(w, e, h.dmg || (e.team === 0 ? 12 : 18), h.dir, { blast: true, boss: .5 });
        }
      } else if (h.kind === 'drop') { // 落下物：warn フレームかけて落ちてきて（予告の影が濃くなる）、落ちきる瞬間に足元の人に当たる。跳べばよける
        if (Math.abs(h.x - w.st.cx) > T().screenHalf + 1 || (fr + (h.off || 0)) % h.period !== h.period - 1) continue;
        ev({ t: 'impact', x: h.x, z: T().laneZ[h.lane], look: h.look || 'container' });
        for (const e of w.pl.concat(w.en)) {
          if (!e.alive || e.gone || e.lane !== h.lane || e.lm || (e.team === 1 && !e.entered) || e.f.y > t.fireFeet || Math.abs(e.f.x - h.x) > t.dropHalf) continue;
          envHit(w, e, h.dmg || (e.team === 0 ? 11 : 20), Math.sign(e.f.x - h.x) || 1, { blast: true, boss: .5 });
        }
      } else if (h.kind === 'fire') { // 炎の柱：予告（warn）のあと on の間燃える。燃え始めと、燃えている間 fireTick ごとに、同じラインの足元にいる人に当たる（跳べばよける）
        if (Math.abs(h.x - w.st.cx) > T().screenHalf + 1) continue; // 画面の外では動かさない
        const p = (fr + (h.off || 0)) % h.period, on0 = h.period - h.on; if (p < on0 || (p - on0) % t.fireTick !== 0) continue;
        if (p === on0) ev({ t: 'fireOn', x: h.x, z: T().laneZ[h.lane] });
        for (const e of w.pl.concat(w.en)) {
          if (!e.alive || e.gone || e.lane !== h.lane || e.lm || (e.team === 1 && !e.entered) || e.f.y > t.fireFeet || Math.abs(e.f.x - h.x) > t.fireHalf) continue;
          envHit(w, e, h.dmg || (e.team === 0 ? 9 : 14), Math.sign(e.f.x - h.x) || 1, { fire: true, boss: .5 });
        }
      }
    }
  }

  /* ---------- 押し合い（同じラインだけ） ---------- */
  function pushStep(w) {
    const all = w.pl.concat(w.en).filter(e => e.alive && !e.down && (e.team === 0 || e.entered) && !['ko', 'thrown', 'down'].includes(e.f.state)); /* 画面に入る前の敵は押し返さない（端に人がいると入れなくなるため） */
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if (a.team === 0 && b.team === 0) continue; if (!w.M.pushPair(a, b)) continue;
      const dx = b.f.x - a.f.x, minD = .42 * Math.max(a.scale, b.scale);
      if (Math.abs(dx) < minD && Math.abs(a.f.y - b.f.y) < .9) { const o = (minD - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1); a.f.x -= o; b.f.x += o; }
    }
    const L = screenL(w), Rr = screenR(w);
    for (const p of w.pl) if (p.alive) p.f.x = Math.max(L, Math.min(Rr, p.f.x));
    for (const e of w.en) if (e.alive && e.entered && e.f.state !== 'ko') e.f.x = Math.max(L - .2, Math.min(Rr + .2, e.f.x));
  }

  /* ---------- 倒れた・復活・ゲームオーバー ---------- */
  function deaths(w) {
    const t = T();
    for (const e of w.en) {
      if (!e.alive || e.f.state !== 'ko') continue;
      if (e.f.grounded) e.koT++;
      if (e.koT === 1 && e.hold) { const it = BELT.world.newItem(w, e.hold.kind, Math.max(screenL(w), Math.min(screenR(w), e.f.x)), e.lane); it.dur = e.hold.dur; w.items.push(it); e.hold = null; } // 持っていた物を落とす
      if (e.koT === 1) { w.score.kills++; w.score.pts += BELT.ENEMIES[e.kind].score; if (!e.boss && R(w) < .18) w.items.push(BELT.world.newItem(w, R(w) < .5 ? 'donut' : 'coffee', e.f.x, e.lane)); }
      if (e.koT >= t.koRemoveF) { e.alive = false; e.gone = true; e.f.atk = null; ev({ t: 'gone', id: e.id }); }
    }
    for (const p of w.pl) {
      if (!p.alive) continue;
      if (!p.down && p.f.state === 'ko') { p.down = true; w.score.downs++; p.revive = 0; p.f.atk = null; if (p.hold && !isBlade(p)) { p.hold = null; } ev({ t: 'down', id: p.id }); }
      if (p.down && p.f.grounded) {
        const mate = w.pl.find(q => q !== p && q.alive && !q.down);
        if (mate && mate.lane === p.lane && Math.abs(mate.f.x - p.f.x) < t.reviveR && mate.f.state === 'crouch') { p.revive++; if (p.revive >= t.reviveF) { p.down = false; p.revive = 0; const f = p.f; f.state = 'getup'; f.stun = 20; f.inv = 80; f.hp = t.reviveHp; f.endCombo(); ev({ t: 'revive', id: p.id }); } }
        else p.revive = Math.max(0, p.revive - 2);
      }
    }
    if (!w.st.over && w.pl.every(p => !p.alive || p.down)) { w.st.over = true; ev({ t: 'over' }); }
    if (w.st.boss && w.st.boss.f.state === 'ko' && !w.st.bossKO) { w.st.bossKO = true; w.hitstop = Math.max(w.hitstop, 30); ev({ t: 'bossKO' }); finish(w.st.boss, true);
      const b = w.st.boss; if (!b.koT) { b.koT = 1; w.score.kills++; w.score.pts += BELT.ENEMIES[b.kind].score; } /* 浮いて倒れると着地の前にクリアになるので、ここで数える */
      if (w.st.act) w.st.act.wave = w.st.act.tr.waves.length; w.st.queue.length = 0; for (const e of w.en) if (e.alive && e !== w.st.boss && e.f.state !== 'ko') { e.f.hp = 0; e.f.state = 'ko'; e.f.vy = 3; e.f.vx = Math.sign(e.f.x - w.st.boss.f.x) * 3; e.f.y = .02; } }
  }

  return { step, enter, leave, spawn, nearestEnemy, isHeavy, isBlade, arena: w => [screenL(w), screenR(w)] };
})();
