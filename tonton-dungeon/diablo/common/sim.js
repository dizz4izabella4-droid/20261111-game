/* ダンジョン共通：1フレーム進める。step(w, bits) の結果は「前の状態」と「入力のビット」だけで決まる
   戦闘は格闘の芯（Fighter.update・landHit）を CF_CORE から呼ぶ（コピーしない。ベルトと同じ）
   ★見下ろしの要（DESIGN 3 章）：芯は1次元なので、呼ぶたびに「自分の向き ang の線」を局所の x 軸にする。
     自分は x＝0・向き＋1、相手はその線に映した位置。芯が動かした x・vx を、終わったら床の2次元へ戻す。
     当たったときは受ける側を攻撃した側へ向かせ（ang）、吹き飛びは攻撃の線の向きで2次元へ戻す */
window.DIA = window.DIA || {};
DIA.sim = (function () {
  const T = () => DIA.TUNING, C = () => window.CF_CORE, R = BELT.rnd, M = () => W.M;
  let W = null, MV = null;
  const ev = (o) => { if (W && !W.quiet) { o.f = W.frame; W.ev.push(o); if (W.ev.length > 600) W.ev.splice(0, 200); } };
  const entOf = f => f && f.B;
  const angTo = (a, b) => Math.atan2(b.pz - a.pz, b.px - a.px);
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const dist = (a, b) => Math.hypot(b.px - a.px, b.pz - a.pz);
  // 局所の x（いま芯を呼んでいる線の上）→ 床の位置（火花などの見た目用）
  let FR = { ox: 0, oz: 0, ax: 1, az: 0 };
  const toWorld = x => [FR.ox + FR.ax * x, FR.oz + FR.az * x];

  /* ---------- 格闘の芯へ差し込む出口（状態の変更は landHit の中。ここは記録と見た目のイベント） ---------- */
  const HIT = {
    sfx: k => ev({ t: 'sfx', k }),
    spark: (x, y, blocked, big, col) => { const p = toWorld(x); ev({ t: 'spark', x: p[0], y, z: p[1], blocked: !!blocked, big: !!big, col: col || 0 }); },
    banner: (f, text, cls) => ev({ t: 'banner', who: entOf(f) ? entOf(f).id : 0, text, cls: cls || '' }),
    fx: (k, x, y, o) => { const p = toWorld(x); ev({ t: 'fxs', k, x: p[0], y, z: p[1], o }); }, // 絵のエフェクト（格闘の芯の線 → 床）
    ko: (a, d) => { const e = entOf(d); if (e) ev({ t: 'ko', id: e.id, x: e.px, z: e.pz }); },
    score: (a, dmg) => { const e = entOf(a); if (e && e.team === 0) W.score.pts += dmg * 10; },
    read: () => { },
  };
  const FXB = {
    sfx: k => ev({ t: 'sfx', k }), spark: HIT.spark,
    pop: (f, t) => HIT.banner(f, t), moveName: () => { }, di: () => { }, cost: () => { }, rush: () => { },
    rage: f => HIT.banner(f, 'レイジ', 'rc'),
    superFlash: (f, label) => ev({ t: 'banner', who: entOf(f).id, text: label || '起死回生', cls: 'rc' }),
    rc: () => { }, burst: () => { }, burstHit: () => { }, fire: () => { }, hasProj: () => false,
    land: f => { const e = entOf(f); if (e) ev({ t: 'fxs', k: W.frame & 1 ? 'dust_1' : 'dust_2', x: e.px, y: .3, z: e.pz, o: { s: 1.2 * (e.scale || 1) } }); }, // 倒れて床に落ちた：土煙
    tech: (a, d) => { for (const p of [a, d]) { const t = p.thr && p.thr.tgt; p.thr = null; p.thrownBy = null; p.state = 'block'; p.stun = 16; p.crouchBlock = false; p.atk = null; p.y = 0; p.vy = 0; if (t && t.state === 'thrown') t.state = 'idle'; }
      a.vx = -2.6; d.vx = 2.6; W.hitstop = Math.max(W.hitstop, 4); ev({ t: 'sfx', k: 'block' }); HIT.banner(d, '投げ抜け'); },
    throwHit: (a, d, back) => { // T の投げ（18）。呼ばれるのは投げた側の線の上（d の x・vx もその線の上。sim の local が床へ戻す）
      const dmg = Math.round(18 * a.ST.atk * d.ST.def * dmgMulOf(entOf(a), null)), dir = back ? -1 : 1;
      d.hp = Math.max(0, d.hp - dmg); d.combo = 1; d.comboDmg = dmg; HIT.score(a, dmg);
      W.hitstop = Math.max(W.hitstop, 8); ev({ t: 'sfx', k: 'heavy' }); HIT.spark(d.x, d.y + .6, false, true); ev({ t: 'shake', v: .09 });
      d.state = d.hp <= 0 ? 'ko' : 'down'; d.sf = 0; d.stun = 40; d.air = true; d.vx = dir * 3.0; d.vy = 2.6; d.y = Math.max(d.y, .01);
      if (d.hp <= 0) HIT.ko(a, d);
      HIT.banner(a, back ? '後ろ投げ' : '投げ');
    },
  };
  function enter(w) { W = w; MV = DIA.MV; const c = C(); c.setFX(FXB); Object.assign(c.hitOut, HIT); c.hitstop = 0; c.shake = 0; c.setArena(-1e5, 1e5); }
  function leave() { const c = C(); c.setFX(c.FX0); Object.assign(c.hitOut, c.hitOut0); c.setArena(c.arena0[0], c.arena0[1]); W = null; }

  /* ---------- 局所の1次元で芯を呼ぶ ----------
     e の向きの線：e は x＝0・向き＋1。opp はその線に映す。fn のあと、e の x の動き（mul 倍）を床へ、
     opp が動かされた（投げ）なら opp も線の上へ、opp の vx が変えられたなら opp を e へ向かせて符号を直す */
  function local(e, opp, fn, mul) {
    const f = e.f, ax = Math.cos(e.ang), az = Math.sin(e.ang);
    f.x = 0; f.facing = 1; FR = { ox: e.px, oz: e.pz, ax, az };
    let o = null, fw = 0, vx0 = 0;
    if (opp) { o = opp.f; fw = M().rel(e, opp)[0]; o.x = fw; vx0 = o.vx; }
    fn();
    const dx = f.x * (mul == null ? 1 : mul); f.x = 0;
    M().moveTo(W, e, e.px + ax * dx, e.pz + az * dx);
    if (f.facing < 0) { e.ang = wrap(e.ang + Math.PI); f.facing = 1; f.vx = -f.vx; } // 芯が振り向かせた（相手が後ろ）
    if (o) {
      if (o.x !== fw) M().moveTo(W, opp, FR.ox + ax * o.x, FR.oz + az * o.x); // 投げ：つかんだ相手を線の上へ
      if (o.vx !== vx0) { opp.ang = wrap(e.ang + Math.PI); o.vx = -o.vx; } // 芯が相手を飛ばした：相手は e の方を向き、自分の線で後ろへ
      o.x = 0;
    }
  }

  /* ---------- 1フレーム ---------- */
  // 格闘の芯は投げで Math.random を使う（2026-12-04〜）。ダンジョンは同じ入力で同じ結果にしたいので、1フレームの間だけ種つきの数に置き換える
  function step(w, bits) {
    const mr = Math.random, base = (w.rng ^ Math.imul(w.frame + 1, 2654435761)) >>> 0; let c = 0;
    Math.random = () => { let t = (base + Math.imul(++c, 0x6D2B79F5)) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    try { return stepCore(w, bits); } finally { Math.random = mr; }
  }
  function stepCore(w, bits) {
    w.frame++;
    // 持ち物の操作（ポーズ中の装備など）：画面から act で行ったものは w.pend に入っている。再生のときは bits の後ろに付いてくる
    const b0 = bits.slice(0, w.np), cm = bits.slice(w.np); for (const c of cm) command(w, c); w.log.push(b0.concat(w.pend, cm)); w.pend.length = 0;
    for (const p of w.pl) DIA.inEdges(p.I, bits[p.pi] || 0);
    if (w.st.choose) { chooseStep(w, bits); return tick(w); } // 階ごとの強化を選んでいる間は止まる
    if (w.hitstop > 0) { w.hitstop--; for (const p of w.pl) p.f.recordDir({ l: 0, r: 0, u: 0, d: (bits[p.pi] || 0) & DIA.BIT.CR ? 1 : 0 }); return tick(w); }
    if (w.st.over || w.st.clear) { w.st.endT++; for (const e of w.pl.concat(w.en)) if (e.alive) local(e, null, () => e.f.update(DIA.ai.blank(), null, false)); return tick(w); }
    w.score.frames++; if (w.streakT > 0 && --w.streakT === 0) w.streak = 0; if (w.chainT > 0 && --w.chainT === 0) breakChain(w);
    const pts0 = w.score.pts; // このフレームで増えた得点に、連鎖の倍率をかける
    roomStep(w);
    if (w.np > 1) teamStep(w, bits);
    for (const p of w.pl) playerStep(w, p, bits[p.pi] || 0);
    for (const e of w.en) if (e.alive) enemyStep(w, e);
    trapStep(w); poisonStep(w); projStep(w);
    resolveHits(w); jfWindow(w);
    pushStep(w);
    deaths(w);
    stairsStep(w);
    collectStop(w);
    if (w.chain > 0 && w.score.pts > pts0) w.score.pts += Math.round((w.score.pts - pts0) * (mulOf(w) - 1));
    return tick(w);
  }
  function tick(w) { if (w.frame % T().hashEvery === 0) w.hashes.push(DIA.world.hash(w)); return w; }
  function collectStop(w) { const c = C(); if (c.hitstop > 0) { w.hitstop = Math.max(w.hitstop, c.hitstop); c.hitstop = 0; } if (c.shake > 0) { ev({ t: 'shake', v: c.shake }); c.shake = 0; } }

  /* ---------- 部屋：入ったら敵が出る。全滅で片付いた。ボスを倒すと階段が開く ---------- */
  function roomStep(w) {
    for (const p of w.pl) { if (!p.alive) continue;
    const ri = DIA.dungeon.roomOf(w, p.px, p.pz); p.room = ri; if (p.pi === 0) w.st.room = ri;
    if (ri >= 0 && !p.down) { const r = w.dg.rooms[ri];
      if (!r.active && !r.cleared) { r.active = true; r.queue = [];
        fill(w, r, 0); r.spawnPts = w.dg.spawns.filter(s => s.room === ri); r.spawnI = 0;
        const t = T(), sp = r.special;
        if (sp === 'challenge') { r.timer = t.challengeF; ev({ t: 'challenge', s: t.challengeF / 60 | 0 }); }
        else if (sp === 'arena') { r.wave = 1; ev({ t: 'arena', n: t.arenaWaves }); }
        else if (sp === 'rest') { for (const q of w.pl) if (up(q)) q.f.hp = Math.min(q.hpMax, q.f.hp + t.restHeal); ev({ t: 'rest' }); }
        else if (sp === 'vault') ev({ t: 'vault' });
        else if (sp === 'nest') ev({ t: 'nest' });
        else if (sp === 'shrine') ev({ t: 'shrine' });
        r.total = r.queue.length; r.hurt = false; r.hpLast = w.pl.map(q => q.f.hp); // パーフェクト判定（DESIGN 22章）
        if (r.queue.length) { if (!sp) ev({ t: r.boss ? 'boss' : 'room' }); } else r.cleared = true;
      } } }
    for (const r of w.dg.rooms) {
      if (!r.active || r.cleared) continue;
      if (!r.hurt && r.hpLast) w.pl.forEach((q, i) => { if (q.f.hp < r.hpLast[i] || q.down) r.hurt = true; r.hpLast[i] = q.f.hp; });
      if (r.timer > 0 && !r.failed && --r.timer === 0) { r.failed = true; ev({ t: 'challengeFail' }); }
      if (r.queue.length && (w.frame % 10 === 0)) { const k = r.queue[0], pt = r.spawnPts[r.spawnI % Math.max(1, r.spawnPts.length)] || { px: (r.cx + .5) * T().tile, pz: (r.cy + .5) * T().tile };
        if (spawn(w, k, pt.px + (BELT.rnd(w) - .5) * .6, pt.pz + (BELT.rnd(w) - .5) * .6, r.id)) { r.queue.shift(); r.spawnI++; } }
      if (!r.queue.length && !w.en.some(e => e.alive && e.room === r.id && e.f.state !== 'ko')) {
        if (r.special === 'arena' && r.wave < T().arenaWaves) { r.wave++; fill(w, r, r.wave - 1); ev({ t: 'wave', n: r.wave, of: T().arenaWaves }); continue; }
        r.cleared = true; r.active = false; const cx = (r.cx + .5) * T().tile, cz = (r.cy + .5) * T().tile;
        if (!r.hurt && !r.boss && r.total >= T().perfectMin) { w.score.pts += T().perfectPts; w.score.perfects++; ev({ t: 'perfect' }); drop(w, 'perfect', cx + .5, cz); } // 無傷で片付けた
        if (r.special === 'challenge' && !r.failed) { r.timer = 0; drop(w, 'reward', cx, cz); ev({ t: 'challengeOK' }); }
        else if (r.special === 'arena') { drop(w, 'reward', cx, cz); ev({ t: 'arenaOK' }); }
        else if (!r.boss) ev({ t: 'cleared' });
      }
    }
  }
  // 部屋の敵の並び。深い階では数が増え、新しい敵（from）が混ざる。ボスは階ごとに決まった種類
  function fill(w, r, more) {
    const t = T(), D = DIA.ROOMS[r.kind], extra = Math.floor((w.depth - 1) / 2) + (more || 0) + (w.depth > 1 ? t.packAdd : 0) + (w.fm === 4 ? t.fmHordeAdd : 0); // 1階はやさしく
    const mix = Object.keys(DIA.ENEMIES).filter(k => DIA.ENEMIES[k].from && DIA.ENEMIES[k].from <= w.depth);
    D.enemies.forEach(([kind, n], k) => { const m = kind === 'boss' ? 1 : Math.round((n + (k === 0 ? extra : 0)) * (w.np > 1 ? t.coopCount : 1));
      for (let i = 0; i < m; i++) r.queue.push(kind === 'boss' ? w.st.bossKind : mix.length && R(w) < t.mixRate ? mix[BELT.rndInt(w, mix.length)] : kind); });
  }
  function spawn(w, kind, px, pz, room) {
    const D = DIA.ENEMIES[kind], e = w.en.find(x => !x.alive && x.gone && (D.boss ? x.bossSlot : !x.bossSlot));
    if (!e) return false;
    DIA.world.resetFighter(e.f);
    const p = w.pl.find(q => !q.down) || w.pl[0];
    Object.assign(e, { kind, alive: true, gone: false, px, pz, ang: Math.atan2(p.pz - pz, p.px - px), koT: 0, room, scale: D.scale || 1, dropped: false, lastBy: -1, tossN: 0, elite: false, mimic: false, rage: false, boomed: false, thrCd: 60, thrWind: 0, mod: null, mon: -1, hitBy: -1, bleed: 0, ctrT: 0, ctrPaid: false, slam: 0, screwed: 0, screwT: 0, title: D.boss ? DIA.floorInfo(w.depth).bossName : null });
    e.hpMax = Math.round(D.hp * (1 + T().floorHp * (w.depth - 1)) * (w.np > 1 ? T().coopHp : 1)); e.dmgMul = 1 + T().floorDmg * (w.depth - 1);
    if (D.monster) { e.mon = BELT.rndInt(w, DIA.MONSTERS.length); e.title = DIA.MONSTERS[e.mon].name; } // モンスターの巣の個体
    if (!D.boss && w.depth >= 2 && R(w) < T().eliteRate) { e.elite = true; e.hpMax = Math.round(e.hpMax * T().eliteHp); e.dmgMul *= T().eliteDmg; e.scale *= T().eliteScale; // 強敵。性質を1つ
      e.mod = DIA.ELITE_KEYS[BELT.rndInt(w, DIA.ELITE_KEYS.length)]; const m = T().eliteMod; if (e.mod === 'tough') e.hpMax = Math.round(e.hpMax * m.toughHp); if (e.mod === 'strong') e.dmgMul *= m.strongDmg; }
    if (D.boss && w.st.clue) { e.hpMax = Math.round(e.hpMax * T().clueBoss); ev({ t: 'clueBoss' }); } // 証拠を突きつけた
    if (w.fm === 3 && !D.boss) { e.hpMax = Math.round(e.hpMax * T().fmFrailHp); e.dmgMul *= T().fmFrailDmg; } // もろい階
    e.f.hp = e.hpMax;
    e.f.ST = Object.assign({}, C().STYLES[D.style] || C().STYLES.red); if (w.fm === 1 && !D.boss) e.f.ST.spd *= T().fmRushSpd; // 疾風の階
    if (e.mod === 'fast') e.f.ST.spd *= T().eliteMod.fastSpd;
    e.ai = { st: 'idle', t: 0, cool: 20 + BELT.rndInt(w, 40), k: 0, c: 0, guard: false, seen: false };
    if (D.boss) w.st.boss = e;
    ev({ t: 'spawn', id: e.id, kind, elite: e.elite, mod: e.mod });
    return e;
  }

  /* ---------- 助け合い（2人協力）：背中合わせ・合体技・装備を渡す ---------- */
  const mate = p => w2().pl[1 - p.pi];
  const w2 = () => W;
  const gain = (w, v) => { if (w.np < 2) return; const was = w.team; w.team = Math.min(100, w.team + v); if (was < 100 && w.team >= 100) ev({ t: 'uniteReady' }); };
  const up = p => p.alive && !p.down;
  const uniteReady = w => w.np > 1 && w.team >= 100 && w.pl.every(up) && dist(w.pl[0], w.pl[1]) < T().uniteR;
  // 渡せる物：持ち物の中で、相方の今の装備より良い物（いちばん差が大きい物）
  function giveItem(w, p) { const q = w.pl[1 - p.pi]; let best = null, bs = 0; for (const it of p.bag) { const d = DIA.gearScore(it) - DIA.gearScore(q.gear[it.slot]); if (d > bs) { bs = d; best = it; } } return best; }
  function canGive(w, p) { if (w.np < 2) return false; const q = w.pl[1 - p.pi]; return !!(up(p) && up(q) && dist(p, q) < T().giveR && giveItem(w, p)); }
  function teamStep(w, bits) {
    const t = T(); w.together = w.pl.every(up) && dist(w.pl[0], w.pl[1]) < t.backR;
    const ready = uniteReady(w);
    for (const p of w.pl) {
      if (p.rescueCd > 0) p.rescueCd--;
      if (p.hurtBy >= 0 && p.f.free()) p.hurtBy = -1;
      // 合体技：満タンでそばにいるときの全方位は、少し待って相方を見る。そろわなければ普通の全方位
      if (ready && p.I.all === 6) { p.uw = t.uniteWindow; p.I.all = 0; }
      else if (p.uw > 0 && --p.uw === 0) p.I.all = 6;
      // 渡す
      const g = (bits[p.pi] || 0) & DIA.BIT.GIVE;
      if (g && !p.giveP && canGive(w, p)) { const q = w.pl[1 - p.pi], it = giveItem(w, p); p.bag.splice(p.bag.indexOf(it), 1); const old = q.gear[it.slot]; q.gear[it.slot] = it; DIA.world.recalc(q); if (old) stow(w, q, old); ev({ t: 'give', pi: p.pi, it }); }
      p.giveP = g ? 1 : 0;
    }
    for (const e of w.en) if (e.alive && e.lastBy >= 0 && e.f.free() && e.f.grounded) { e.lastBy = -1; e.tossN = 0; }
    if (ready && w.pl[0].uw > 0 && w.pl[1].uw > 0) unite(w);
  }
  function unite(w) {
    const t = T(), a = w.pl[0], b = w.pl[1], c = { px: (a.px + b.px) / 2, pz: (a.pz + b.pz) / 2 };
    w.team = 0;
    for (const p of w.pl) { p.uw = 0; p.I.all = 0; const f = p.f; f.atk = null; f.state = 'idle'; f.stun = 0; f.vx = 0; local(p, null, () => f.startAtk(MV.allRange)); f.atk.bh = w.en.reduce((l, e) => (l.push(e.id * 8), l), []); f.inv = 60; }
    for (const e of w.en) { if (!liveEnemy(e) || dist(c, e) > t.uniteArea) continue; const f = e.f;
      f.hp = Math.max(0, f.hp - t.uniteDmg); e.ang = angTo(e, c); f.atk = null; f.thr = null; f.state = f.hp <= 0 ? 'ko' : 'down'; f.sf = 0; f.stun = 40; f.air = true; f.vx = -4; f.vy = 3.8; f.y = Math.max(f.y, .02); ev({ t: 'spark', x: e.px, y: 1, z: e.pz, big: true, col: 0xffd400 }); }
    w.hitstop = Math.max(w.hitstop, 24); ev({ t: 'unite', x: c.px, z: c.pz }); ev({ t: 'shake', v: .2 });
  }

  /* ---------- 階ごとの強化：3つから1つ（左P・右P・左K）。2人はそれぞれ選ぶ。選んでいる間は進まない ---------- */
  function offerPerks(w) {
    const pool = DIA.PERK_KEYS.filter(k => !(DIA.PERKS[k].once && w.pl.every(p => p.pk[k]))), opts = [];
    while (opts.length < 3 && pool.length) opts.push(pool.splice(BELT.rndInt(w, pool.length), 1)[0]);
    w.st.choose = { opts, pick: w.pl.map(p => p.alive ? -1 : 9), prev: w.pl.map(() => 0xffff) }; ev({ t: 'choose' });
  }
  function chooseStep(w, bits) {
    const c = w.st.choose, B = DIA.BIT;
    w.pl.forEach((p, i) => { const b = bits[i] || 0, on = b & ~c.prev[i]; c.prev[i] = b; if (c.pick[i] >= 0) return;
      const k = on & B.LP ? 0 : on & B.RP ? 1 : on & B.LK ? 2 : -1; if (k < 0 || k >= c.opts.length) return; c.pick[i] = k; applyPerk(w, p, c.opts[k]); });
    if (c.pick.every(x => x >= 0)) { w.st.choose = null; for (const p of w.pl) { for (const k in p.I.buf) p.I.buf[k] = 0; p.I.all = 0; } ev({ t: 'chosen' }); }
  }
  function applyPerk(w, p, k) {
    const P = DIA.PERKS[k];
    if (k === 'heal' || (P.once && p.pk[k])) p.f.hp = p.hpMax;
    else { p.pk[k] = (p.pk[k] || 0) + 1; if (k === 'hp') { DIA.world.recalc(p); p.f.hp = p.hpMax; } }
    ev({ t: 'perk', pi: p.pi, k });
  }

  /* ---------- ハクスラ：持ち物の操作・経験値 ---------- */
  const strip = it => { const o = Object.assign({}, it); delete o.px; delete o.pz; delete o.kind; delete o.seen; return o; };
  function stow(w, p, it) { if (p.bag.length < T().bagMax) p.bag.push(it); else w.items.push(Object.assign({}, it, { kind: 'gear', px: p.px, pz: p.pz + .5, seen: 1 })); } // 持ち物が一杯なら足元へ
  function command(w, c) {
    const p = w.pl[c.pi]; if (!p) return false; const t = T();
    if (c.c === 'eq') { const i = p.bag.findIndex(x => x.id === c.id); if (i < 0) return false; const it = p.bag.splice(i, 1)[0], old = p.gear[it.slot]; p.gear[it.slot] = it; if (old) p.bag.push(old); DIA.world.recalc(p); ev({ t: 'equip', pi: p.pi, it }); return true; }
    if (c.c === 'un') { const it = p.gear[c.slot]; if (!it || p.bag.length >= t.bagMax) return false; p.bag.push(it); delete p.gear[c.slot]; DIA.world.recalc(p); return true; }
    if (c.c === 'del') { const i = p.bag.findIndex(x => x.id === c.id); if (i < 0) return false; p.bag.splice(i, 1); return true; }
    return false;
  }
  function act(w, c) { if (command(w, c)) { w.pend.push(c); return true; } return false; } // 画面から（ポーズ中も）
  function gainXp(w, p, v) {
    const t = T(); if (p.lv >= t.lvMax) return; p.xp += v;
    while (p.lv < t.lvMax && p.xp >= DIA.world.xpNeed(p.lv)) { p.xp -= DIA.world.xpNeed(p.lv); p.lv++; DIA.world.recalc(p); if (!p.down) p.f.hp = p.hpMax; ev({ t: 'level', pi: p.pi, lv: p.lv }); }
  }
  function equip(p, it) { if (it) p.gear[it.slot] = it; DIA.world.recalc(p); } // テスト用

  /* ---------- 吹き飛んだ敵：壁に叩きつける・ほかの敵を巻き込む・ガラスケースを割る ---------- */
  const mulOf = w => 1 + Math.max(0, Math.min(w.chain, T().chainMax) - 1) * T().chainStep; // パリィ連鎖の得点倍率
  function breakChain(w) { if (w.chain >= 2) ev({ t: 'chainEnd', n: w.chain }); w.chain = 0; w.chainT = 0; }
  function hurtEnv(w, e, dmg) { const f = e.f; if (e.team === 0 && dmg > 0) breakChain(w); f.hp = Math.max(0, f.hp - dmg); if (f.hp <= 0 && f.state !== 'ko') { f.state = 'ko'; ev({ t: 'ko', id: e.id, x: e.px, z: e.pz }); } ev({ t: 'spark', x: e.px, y: .8, z: e.pz, big: true, col: 0xffffff }); }
  function flight(w, e) {
    const f = e.f, t = T();
    if (f.free() && f.grounded) { e.slam = 0; e.screwed = 0; }
    if (e.screwT > 0) e.screwT--;
    if (!((f.state === 'down' || f.state === 'ko') && f.air && Math.abs(f.vx) > t.flyV)) return;
    if (e.wallHit && !e.slam) { e.slam = 1; hurtEnv(w, e, t.slamDmg); w.score.pts += t.slamPts; gain(w, 4); ev({ t: 'wall', x: e.px, z: e.pz }); ev({ t: 'shake', v: .1 });
      if (f.state !== 'ko' && f.hp > 0) { // 壁やられ（鉄拳）：壁に貼りついて、しばらく追撃できる
        f.state = 'hit'; f.air = false; f.y = 0; f.vy = 0; f.vx = 0; f.stun = t.splatF; f.crumple = false; f.wallSplat = true; e.screwT = 0;
        w.hitstop = Math.max(w.hitstop, 10); w.score.pts += t.splatPts; heatGain(w, w.pl[e.hitBy], T().heatHit); ev({ t: 'splat', x: e.px, z: e.pz }); return; }
      f.vx = -f.vx * .35; f.vy = Math.max(f.vy, 1.6); w.hitstop = Math.max(w.hitstop, 5); }
    for (const o of w.en) { const g = o.f;
      if (o === e || !liveEnemy(o) || g.state === 'down' || g.thr || g.inv > 0 || dist(e, o) > t.bodyR * ((e.scale || 1) + (o.scale || 1)) * 1.1) continue;
      hurtEnv(w, o, t.bowlDmg); w.score.pts += t.bowlPts; f.vx *= .6; ev({ t: 'bowl', x: o.px, z: o.pz });
      if (DIA.ENEMIES[o.kind].boss) { o.slam = 1; continue; } // ボスは倒れない
      o.ang = angTo(o, e); g.atk = null; if (g.state !== 'ko') g.state = 'down'; g.sf = 0; g.stun = 30; g.air = true; g.vx = -2.6; g.vy = 2.4; g.y = Math.max(g.y, .02); o.slam = 0;
    }
    for (const pr of w.props) if (!pr.broken && pr.kind === 'glass' && Math.hypot(pr.px - e.px, pr.pz - e.pz) < .6) { breakProp(w, pr); hurtEnv(w, e, t.glassDmg); }
    for (const pr of w.props) if (!pr.broken && pr.kind === 'barrel' && Math.hypot(pr.px - e.px, pr.pz - e.pz) < .6) breakProp(w, pr, e.hitBy); // 飛んだ敵が樽にぶつかって爆発
  }

  /* ---------- トゲ床（DESIGN 17章）：周期で飛び出す。安全→予告（短いトゲ）→飛び出し。敵も自分も傷つく（同じ相手には trapCd の間隔） ---------- */
  function trapStep(w) {
    const t = T(); if (!w.props.some(pr => pr.kind === 'spike')) return;
    for (const pr of w.props) { if (pr.kind !== 'spike' || (w.frame + pr.ph) % t.trapCycle < t.trapSafe + t.trapWarn) continue;
      for (const e of w.pl.concat(w.en)) { if (!e.alive || e.down || e.gone || e.f.state === 'ko' || e.f.y > .35 || (e.trapCd || 0) > w.frame) continue;
        if (e.team === 0 && e.f.inv > 0) continue; if (Math.hypot(pr.px - e.px, pr.pz - e.pz) > t.trapR) continue;
        e.trapCd = w.frame + t.trapCd; hurtEnv(w, e, e.team === 0 ? t.trapDmgP : t.trapDmgE); ev({ t: 'trap', x: e.px, z: e.pz, team: e.team });
        if (e.team === 0) e.f.inv = Math.max(e.f.inv, 30); } }
  }

  /* ---------- 毒の沼（DESIGN 19章）：乗っている間 poisonF フレームごとに少しずつ傷つく。自分は沼では倒れない（体力1は残る）。敵は倒れる。空中は当たらない ---------- */
  function poisonStep(w) {
    const t = T(); if (!w.props.some(pr => pr.kind === 'poison')) return;
    for (const pr of w.props) { if (pr.kind !== 'poison') continue;
      for (const e of w.pl.concat(w.en)) { if (!e.alive || e.down || e.gone || e.f.state === 'ko' || e.f.y > .35 || (e.poiNext || 0) > w.frame) continue;
        if (Math.hypot(pr.px - e.px, pr.pz - e.pz) > t.poisonR) continue; e.poiNext = w.frame + t.poisonF; ev({ t: 'poison', x: e.px, z: e.pz });
        if (e.team === 0) e.f.hp = Math.max(1, e.f.hp - t.poisonDmgP); else if (e.f.hp - t.poisonDmgE <= 0) hurtEnv(w, e, t.poisonDmgE); else e.f.hp -= t.poisonDmgE; } }
  }

  /* ---------- 鉄拳らしさ（DESIGN 15章）：ヒート・10連・雷神拳・パワークラッシュ ---------- */
  function heatGain(w, p, v) { if (!p || p.team !== 0 || p.heatT > 0 || !v) return; const t = T(), was = p.heat; p.heat = Math.min(t.heatMax, p.heat + v); if (was < t.heatMax && p.heat >= t.heatMax) ev({ t: 'heatReady', pi: p.pi }); }
  const freeish = f => f.free() || ['walk', 'walkB', 'dash', 'land', 'block', 'crouch'].includes(f.state);
  function heatBurst(w, p) {
    const t = T(), f = p.f; p.heat = 0; p.heatT = t.heatF; f.atk = null; f.thr = null; f.state = 'idle'; f.stun = 0; f.vx = 0;
    local(p, null, () => f.startAtk(MV.heatBurst)); f.inv = Math.max(f.inv, t.heatBurstInv);
    for (const e of w.en) { if (!liveEnemy(e) || dist(p, e) > t.heatBurstR + (e.scale - 1)) continue; const g = e.f; e.ang = angTo(e, p); e.hitBy = p.pi; g.atk = null; g.thr = null;
      if (g.thrownBy === f) g.thrownBy = null;
      if (DIA.ENEMIES[e.kind].boss) { g.state = 'hit'; g.air = false; g.stun = Math.max(g.stun, 22); g.vx = -1.6; continue; } // ボスはひるむだけ
      hurtEnv(w, e, t.heatBurstDmg); if (g.state !== 'ko') g.state = 'down'; g.sf = 0; g.stun = 34; g.air = true; g.vx = -3.4; g.vy = 3.0; g.y = Math.max(g.y, .02); }
    w.hitstop = Math.max(w.hitstop, 14); ev({ t: 'heatBurst', pi: p.pi, x: p.px, z: p.pz }); ev({ t: 'shake', v: .14 });
  }
  function heatSmash(w, p) { const f = p.f; p.heatT = 0; f.atk = null; f.state = 'idle'; f.stun = 0; f.vx = 0; local(p, null, () => f.startAtk(MV.heatSmash)); f.inv = Math.max(f.inv, MV.heatSmash.invuln); ev({ t: 'heatSmash', pi: p.pi, x: p.px, z: p.pz }); }
  // 10連：いまの技の名前 → 次のボタン・次の技（1・2 は格闘の芯の 1,2 のまま）
  let TENSEQ = null;
  const tenSeq = () => TENSEQ || (TENSEQ = [[TN('p12'), 'P', 'ten3'], ['十連・三', 'HP', 'ten4'], ['十連・四', 'LK', 'ten5'], ['十連・五', 'K', 'ten6'], ['十連・六', 'LK', 'ten7'], ['十連・七', 'K', 'ten8'], ['十連・八', 'P', 'ten9'], ['十連・九', 'HP', 'ten10']]);
  const inTen = def => def && (/^十連/.test(def.name) || def.name === TN('p12'));

  /* ---------- プレイヤー ---------- */
  const liveEnemy = e => e.alive && e.f.state !== 'ko';
  function pickLock(w, p) {
    const t = T(), cur = w.en.find(e => e.id === p.lock);
    if (cur && liveEnemy(cur) && dist(p, cur) < t.lockKeep) return cur;
    let best = null, bd = t.lockR;
    for (const e of w.en) { if (!liveEnemy(e)) continue; const d = dist(p, e) - (e.scale - 1); if (d < bd) { bd = d; best = e; } }
    p.lock = best ? best.id : -1; return best;
  }
  const TN = k => C().NORMALS.T[k].name; // 格闘の芯の技の名前（芯で名前が変わっても追える）
  const turn = (e, to, k) => { e.ang = wrap(e.ang + wrap(to - e.ang) * k); };
  function playerStep(w, p, b) {
    const f = p.f, t = T();
    if (!p.alive) return;
    if (p.down) { p.heatT = 0; local(p, null, () => f.update(DIA.ai.blank(), null, false)); return; }
    if (p.heatT > 0 && --p.heatT === 0) ev({ t: 'heatEnd', pi: p.pi });
    const tg = pickLock(w, p), st = DIA.stickDir(b), free = f.free() && f.grounded;
    let fwd = 0, back = 0, side = 0;
    if (tg) {
      if (free) turn(p, angTo(p, tg), .5);
      if (st) { const a = wrap(Math.atan2(st[1], st[0]) - angTo(p, tg)), dead = t.sideDeadDeg * Math.PI / 180;
        if (Math.abs(a) < Math.PI / 2 - dead) fwd = 1; else if (Math.abs(a) > Math.PI / 2 + dead) back = 1; else side = a > 0 ? 1 : -1; }
    } else if (st && !(b & (DIA.BIT.GRD | DIA.BIT.CR))) { if (free || f.state === 'dash') turn(p, Math.atan2(st[1], st[0]), t.turnRate); fwd = 1; }
    const running = !tg && st && (b & DIA.BIT.RUN) && !(b & (DIA.BIT.GRD | DIA.BIT.CR));
    // パリィの受付：上ガード・下ガード・後ろ入力を押した瞬間から parryWin F。自動ガードで立っているだけでは出ない
    { const gb = (b & (DIA.BIT.GRD | DIA.BIT.CR)) ? 1 : 0; if (p.parryT > 0) p.parryT--; if (p.parryT2 > 0) p.parryT2--; if ((gb && !p.gbPrev) || (back && !p.backPrev)) { p.parryT = t.parryWin; p.parryT2 = t.parryWinHeavy; } p.gbPrev = gb; p.backPrev = back; }
    let h = DIA.inRead(p.I, b, fwd, back);
    // ガードボタン：押している間は立ち止まって防ぐ（下ガードはしゃがむ）。攻撃・ジャンプを押したら攻撃を優先（しゃがみ攻撃は出ない）
    const act = h.P || h.HP || h.LK || h.K || h.Q || h.RC || h.T || h.u || h.all;
    const guard = !act && (b & (DIA.BIT.GRD | DIA.BIT.CR)), low = guard && (b & DIA.BIT.CR) ? 1 : 0;
    h.d = low; if (guard) { h.l = 1; h.r = 0; h.dashF = h.dashB = 0; side = 0; if (f.state === 'block') f.crouchBlock = !!low; }
    // 左K → 左K：前蹴りから足払い
    if (h.LK && f.state === 'attack' && f.atk && f.atk.def.name === TN('fkick')) { const a = f.atk, q = a.def.hits[0]; if (a.contact || a.f >= q.st + q.act) { local(p, null, () => f.startAtk(MV.p_sweep)); h.LK = 0; p.I.buf.LK = 0; } }
    // 強化で覚えた技：右P→右P アッパー、右K→右K 旋風二段脚
    for (const [btn, from, mv, k] of [['HP', TN('cross'), 'p_upper', 'upper'], ['K', TN('hkick'), 'p_tatsu', 'tatsu']]) {
      if (!h[btn] || !p.pk[k] || f.state !== 'attack' || !f.atk || f.atk.def.name !== from) continue; const a = f.atk, q = a.def.hits[0];
      if (a.contact || a.f >= q.st + q.act) { local(p, null, () => f.startAtk(MV[mv])); h[btn] = 0; p.I.buf[btn] = 0; } }
    // ---- 鉄拳らしさ（DESIGN 15章） ----
    const early = f.state === 'attack' && f.atk && f.atk.f <= 3 && !f.atk.contact; // 同時押しの1つ目で出かけた技は取り消せる
    // ヒート：満タンで押すとヒートバースト。ヒート中にもう一度でヒートスマッシュ
    if (h.heat && f.state !== 'thrown' && f.state !== 'down' && f.state !== 'getup' && f.state !== 'ko') {
      if (p.heatT > 0 && (freeish(f) || early || (f.state === 'attack' && f.atk && f.atk.contact))) { heatSmash(w, p); h.heatUsed = 1; }
      else if (!p.heatT && p.heat >= t.heatMax && f.state !== 'hit') { heatBurst(w, p); h.heatUsed = 1; }
      if (h.heatUsed) { h.P = h.HP = h.LK = h.K = h.Q = 0; for (const k of ['P', 'HP', 'LK', 'K', 'Q']) p.I.buf[k] = 0; }
    }
    // パワークラッシュ：左K＋右K
    if (h.PC && (freeish(f) && f.grounded || early)) { f.atk = null; f.state = 'idle'; local(p, null, () => f.startAtk(MV.pcrush)); h.PC = 0; p.I.buf.PC = 0; h.LK = h.K = 0; p.I.buf.LK = p.I.buf.K = 0; ev({ t: 'pcrush', pi: p.pi }); }
    // 雷神拳：自分の技が当たった瞬間（止まっている間＋数F）に必殺ボタン → 雷神拳へつながる
    if (h.Q && f.state === 'attack' && f.atk && f.atk.hitConfirm && f.atk.def.name !== MV.raijin.name && p.I.qF >= p.jfA && p.I.qF <= p.jfB) {
      f.atk = null; f.state = 'idle'; local(p, null, () => f.startAtk(MV.raijin)); h.Q = 0; p.I.buf.Q = 0; ev({ t: 'elecGo', pi: p.pi }); }
    // 10連コンボ：左P 右P 左P 右P 左K 右K 左K 右K 左P 右P
    if (f.state === 'attack' && f.atk) { const i = tenSeq().findIndex(q => q[0] === f.atk.def.name);
      if (i >= 0) { const [, btn, mv] = tenSeq()[i], a = f.atk, q = a.def.hits[0];
        if (h[btn] && (a.contact || a.f >= q.st + q.act)) { local(p, null, () => f.startAtk(MV[mv])); h[btn] = 0; p.I.buf[btn] = 0; p.ten = i + 3; if (p.ten >= 5) ev({ t: 'tenStep', pi: p.pi, n: p.ten }); } } }
    if (!(f.state === 'attack' && inTen(f.atk && f.atk.def))) p.ten = 0;
    // 攻撃を押したら、近くの一番近い敵へすぐ向く（囲まれても狙いやすく）
    if ((h.P || h.HP || h.LK || h.K) && free) { let n = null, nd = t.autoFaceR; for (const e of w.en) { if (!liveEnemy(e)) continue; const d = dist(p, e) - (e.scale - 1); if (d < nd) { nd = d; n = e; } } if (n) { p.lock = n.id; p.ang = angTo(p, n); } }
    // 食らい終わったら少しだけ無敵（袋叩き防止）
    if (p.wasHit && f.state !== 'hit' && f.state !== 'thrown') f.inv = Math.max(f.inv, t.invAfterHit); p.wasHit = f.state === 'hit' || f.state === 'thrown';
    // 全方位技：ゲージで出す（当てる・食らうと溜まる）。立っている・食らっている・ガードしているときに出せる
    const cost = allCost(p);
    if (h.all && p.rage >= cost && (free || ['hit', 'block', 'attack', 'land', 'walk', 'walkB', 'crouch', 'dash'].includes(f.state))) {
      p.rage -= cost; f.atk = null; f.state = 'idle'; f.stun = 0; f.vx = 0; f.combo = 0; f.startAtk(MV.allRange); f.inv = MV.allRange.invuln; h.allUsed = 1;
      ev({ t: 'allRange', x: p.px, z: p.pz }); h.P = h.HP = h.LK = h.K = 0;
    }
    const thrown = f.thr && f.thr.tgt ? entOf(f.thr.tgt) : null, opp = thrown || tg;
    const spd = (1 + (p.pk.spd || 0) * t.perkSpd + (p.S.spd || 0) / 100) * (p.heatT > 0 ? t.heatSpd : 1), mul = !tg && f.state === 'walk' ? (running ? t.freeRun : t.freeWalk) * spd / (1.55 * f.ST.spd) : !tg && f.state === 'dash' ? t.freeRun * spd / 3.3 : 1;
    local(p, opp, () => f.update(h, opp ? opp.f : null, true), guard && (f.free() || f.state === 'dash') ? 0 : mul); // ガードボタンでは後ずさりしない
    // ロック中の横歩き（サイドステップ）：芯は立ち止まっているので、横へだけ動かす
    if (side && tg && f.free() && f.grounded && f.state !== 'crouch') {
      const a = angTo(p, tg) + side * Math.PI / 2, s = t.sideSpd * spd * C().DT;
      M().moveTo(w, p, p.px + Math.cos(a) * s, p.pz + Math.sin(a) * s); f.state = 'walk'; p.sideT = side;
    } else p.sideT = 0;
    DIA.inAfter(p.I, h);
    pickUp(w, p);
  }
  function pickUp(w, p) {
    const t = T();
    for (let i = w.items.length - 1; i >= 0; i--) {
      const it = w.items[i]; if (Math.hypot(it.px - p.px, it.pz - p.pz) > t.pickR) continue;
      if (it.kind === 'heal') { const H = DIA.HEALS[it.heal], q = w.np > 1 ? w.pl[1 - p.pi] : null, share = q && up(q) && dist(p, q) < t.shareR && q.f.hp < q.hpMax; if (p.f.hp >= p.hpMax && !share) continue; p.f.hp = Math.min(p.hpMax, p.f.hp + H.heal);
        if (share) { const v = Math.round(H.heal * t.shareHeal); q.f.hp = Math.min(q.hpMax, q.f.hp + v); ev({ t: 'share', pi: q.pi, heal: v }); } w.items.splice(i, 1); ev({ t: 'pick', pi: p.pi, heal: H.heal, name: H.name }); }
      else if (it.kind === 'clue') { w.items.splice(i, 1); w.st.clue = true; w.score.clues++; w.score.pts += t.cluePts; ev({ t: 'clue', pi: p.pi, text: DIA.floorInfo(w.depth).clue }); }
      else if (it.kind === 'gear') { // 比べて良ければ装備（前のは持ち物へ）、そうでなければ持ち物へ
        const cur = p.gear[it.slot], d = DIA.gearScore(it) - DIA.gearScore(cur);
        if (d <= 0 && p.bag.length >= t.bagMax) { if (!it.seen) { it.seen = 1; ev({ t: 'bagFull', pi: p.pi }); } continue; }
        w.items.splice(i, 1); const g = strip(it);
        if (d > 0) { p.gear[g.slot] = g; DIA.world.recalc(p); if (cur) stow(w, p, cur); ev({ t: 'equip', pi: p.pi, it: g, d: Math.round(d) }); }
        else { p.bag.push(g); ev({ t: 'bag', pi: p.pi, it: g }); }
      }
      else if (it.kind === 'knuckles') {
        if (p.equip && p.equip.atk >= it.atk) { if (w.np > 1 && (!p.spare || p.spare.atk < it.atk)) { p.spare = { tier: it.tier, atk: it.atk, fx: it.fx }; w.items.splice(i, 1); ev({ t: 'spare', pi: p.pi, it }); continue; } // 2人：弱いほうは予備に持つ（相方に渡せる）
          if (!it.seen) { it.seen = 1; ev({ t: 'weaker', pi: p.pi, it }); } continue; } // 今のほうが強い：拾わない
        const old = p.equip; p.equip = { tier: it.tier, atk: it.atk, fx: it.fx }; w.items.splice(i, 1); ev({ t: 'equip', pi: p.pi, it });
        if (old && w.np > 1) { if (!p.spare || p.spare.atk < old.atk) p.spare = old; }
        else if (old) w.items.push({ id: w.nextId++, kind: 'knuckles', tier: old.tier, atk: old.atk, fx: old.fx, px: p.px - Math.cos(p.ang) * .9, pz: p.pz - Math.sin(p.ang) * .9, seen: 1 }); // 前のは足元に置く
      }
    }
  }

  /* ---------- 敵 ---------- */
  /* ---------- 瓶投げ（DESIGN 27章）：離れて瓶を投げる。近づかれると逃げる。遠いときは普通に近づく（true を返したら、このフレームは終わり） ---------- */
  function clearLine(w, a, b) { const n = Math.ceil(dist(a, b) / .4); for (let i = 1; i < n; i++) { const k = i / n; if (M().solid(w, a.px + (b.px - a.px) * k, a.pz + (b.pz - a.pz) * k)) return false; } return true; }
  function throwerStep(w, e) {
    const f = e.f, t = T(); if (!f.free() || !f.grounded) return false;
    let tg = null, bd = 1e9; for (const q of w.pl) { if (!q.alive || q.down || q.f.state === 'ko') continue; const d = dist(e, q); if (d < bd) { bd = d; tg = q; } }
    if (!tg) return false; const hold = () => local(e, tg, () => f.update(DIA.ai.blank(), tg.f, true));
    e.ang = angTo(e, tg); if (e.thrCd > 0) e.thrCd--;
    if (e.thrWind > 0) { if (--e.thrWind === 0) { const a = angTo(e, tg), sp = t.projSpd * C().DT; w.proj.push({ id: w.nextId++, x: e.px + Math.cos(a) * .5, z: e.pz + Math.sin(a) * .5, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, life: t.projLife, dmg: t.projDmg * e.dmgMul }); e.thrCd = t.throwerCd; ev({ t: 'throw', x: e.px, z: e.pz }); } hold(); flight(w, e); return true; }
    if (bd < t.throwerMin) { const a = e.ang + Math.PI, s = 1.2 * C().DT; M().moveTo(w, e, e.px + Math.cos(a) * s, e.pz + Math.sin(a) * s); hold(); f.state = 'walk'; flight(w, e); return true; } // 近づかれたら逃げる
    if (bd <= t.throwerMax && clearLine(w, e, tg)) {
      if (e.thrCd === 0) { e.thrWind = t.throwerWind; ev({ t: 'wind', id: e.id, x: e.px, z: e.pz }); }
      const a = e.ang + Math.PI / 2, s = .5 * C().DT; M().moveTo(w, e, e.px + Math.cos(a) * s, e.pz + Math.sin(a) * s); hold(); flight(w, e); return true; } // 狙える間は横にゆっくり動く
    return false;
  }
  // 瓶：まっすぐ飛ぶ。壁・時間切れで消える。自分に当たると projDmg（空中・無敵中は当たらない）
  function projStep(w) {
    const t = T(); for (let i = w.proj.length - 1; i >= 0; i--) { const q = w.proj[i]; q.x += q.vx; q.z += q.vz; q.life--;
      let hit = 0; for (const p of w.pl) { if (!p.alive || p.down || p.f.state === 'ko' || p.f.y > .5 || p.f.inv > 0 || Math.hypot(p.px - q.x, p.pz - q.z) > t.projR) continue; const f = p.f;
        // ガード：飛んでくる向きに構えていて（後ろ向きは不可）、立ちガード（瓶は中段）なら防げる。防ぐと無傷で、わずかに押される
        const faced = Math.abs(wrap(p.ang - Math.atan2(-q.vz, -q.vx))) < Math.PI * .45, guarding = (f.back || f.ng) && (f.free() || f.state === 'block') && f.grounded && faced && !f.crouch;
        if (guarding) { f.vx -= .5; w.hitstop = Math.max(w.hitstop, 3); hit = 2; }
        else { hurtEnv(w, p, Math.round(q.dmg)); p.f.inv = Math.max(p.f.inv, 24); if (f.state !== 'ko' && f.free()) { f.state = 'hit'; f.stun = Math.max(f.stun, 12); f.atk = null; } hit = 1; }
        break; }
      if (hit || q.life <= 0 || M().solid(w, q.x, q.z)) { ev({ t: 'projHit', x: q.x, z: q.z, hit }); w.proj.splice(i, 1); } }
  }
  function enemyStep(w, e) {
    const f = e.f; e.wallHit = 0; if (e.ctrT > 0) e.ctrT--;
    if (e.bleed > 0) { e.bleed--; if (f.state !== 'ko') f.hp = Math.max(1, f.hp - T().bleedDps / 60); } // 出血
    if (f.state === 'ko') { local(e, null, () => f.update(DIA.ai.blank(), null, false)); flight(w, e); return; }
    if (!e.rage && DIA.ENEMIES[e.kind].boss && f.hp <= e.hpMax * T().rageAt) { // ボスの怒り（DESIGN 19章）：体力が半分を切ると、攻撃力と速さが上がる
      e.rage = true; e.dmgMul *= T().rageDmg; f.ST.spd *= T().rageSpd; w.hitstop = Math.max(w.hitstop, 24); ev({ t: 'rage', id: e.id, x: e.px, z: e.pz }); ev({ t: 'shake', v: .2 }); }
    if (DIA.ENEMIES[e.kind].thrower && throwerStep(w, e)) return;
    const r = DIA.ai.think(w, e, MV), tg = f.thr && f.thr.tgt ? entOf(f.thr.tgt) : r.tgt;
    if (r.turn != null && f.free() && f.grounded) turn(e, r.turn, .3);
    if (r.move && tg && ((f.free() && f.grounded) || (f.state === 'attack' && f.atk && f.atk.contact))) { e.ang = angTo(e, tg); local(e, null, () => { f.startAtk(r.move); }); }
    local(e, tg, () => f.update(r.inp, tg ? tg.f : null, true));
    if (r.strafe && f.free() && f.grounded && tg) { const a = angTo(e, tg) + r.strafe * Math.PI / 2, s = .9 * C().DT; M().moveTo(w, e, e.px + Math.cos(a) * s, e.pz + Math.sin(a) * s); }
    if (r.away && f.free() && f.grounded && tg) { const a = angTo(e, tg) + Math.PI, s = 1.2 * C().DT; M().moveTo(w, e, e.px + Math.cos(a) * s, e.pz + Math.sin(a) * s); f.state = 'walk'; }
    flight(w, e);
  }

  /* ---------- 当たり ---------- */
  function dmgMulOf(a, def) {
    if (!a) return 1;
    if (a.team === 1) return T().enemyDmg * (a.dmgMul || 1);
    const t = T(), pk = a.pk || {}, S = a.S || {}; let k = t.playerDmg * (1 + ((a.lv || 1) - 1) * t.lvDmg) * (a.heatT > 0 ? t.heatDmg : 1) * (def && def.name === MV.raijin.name ? t.elecDmg : 1); // ダンジョンの倍率・レベル・ヒート・雷神拳
    if (def && DIA.FIST_POSES.includes(def.pose)) k *= (1 + (S.atk || 0) / 100) * (1 + (pk.fist || 0) * t.perkFist); // メリケンサック・パンチの能力：拳の技だけ
    else if (def && def.name !== '全方位') k *= (1 + (S.kick || 0) / 100) * (1 + (pk.kick || 0) * t.perkKick);
    return k;
  }
  function resolveHits(w) {
    for (const a of w.pl.concat(w.en)) {
      const f = a.f, at = f.atk; if (!a.alive || a.down || f.state !== 'attack' || !at) continue;
      const def = at.def; at.bh = at.bh || [];
      def.hits.forEach((h, k) => {
        if (at.f < h.st || at.f >= h.st + h.act) return;
        for (const d of a.team === 0 ? w.en : w.pl) {
          if (!d.alive || d.down || !C().hittable(d.f)) continue;
          const key = d.id * 8 + k; if (at.bh.includes(key)) continue;
          if (!M().canHit(a, h, d)) continue;
          at.bh.push(key); hitOne(w, a, d, h, def);
        }
        if (a.team === 0) for (const pr of w.props) { // 壊せる箱
          if (pr.broken || pr.kind === 'spike' || pr.kind === 'poison') continue; const key = 1e6 + pr.id * 8 + k; if (at.bh.includes(key) || !M().canHitProp(a, h, pr)) continue;
          at.bh.push(key); if (--pr.hp <= 0) breakProp(w, pr, a.pi); else ev({ t: 'crack', x: pr.px, z: pr.pz });
        }
      });
    }
  }
  // 雷神拳の受付：当たったフレームから、止まっている間＋elecWin まで
  function jfWindow(w) { for (const p of w.pl) if (p.jfA === p.I.frame) p.jfB = p.I.frame + w.hitstop + T().elecWin; }
  // パリィ成立：攻撃した敵 a を弾く（ひるみ＋崩れ）、受けた側 d は無敵で無傷。a にカウンターの窓（ctrT）を開ける
  function parryHit(w, a, d) {
    const t = T(), A = a.f, D = d.f, boss = DIA.ENEMIES[a.kind].boss;
    d.parryT = 0; d.parryT2 = 0; D.inv = Math.max(D.inv, t.parryInv);
    A.atk = null; A.state = 'hit'; A.stun = Math.max(A.stun, boss ? t.parryStunBoss : t.parryStun); if (!boss) A.crumple = true;
    a.ctrT = t.parryCtrWin; a.ctrPaid = false;
    w.chain++; w.chainT = t.chainF; w.score.parries++; w.score.maxChain = Math.max(w.score.maxChain, w.chain);
    w.score.pts += t.parryPts; heatGain(w, d, t.heatParry); w.hitstop = Math.max(w.hitstop, t.parryStop);
    ev({ t: 'parry', pi: d.pi, x: a.px, z: a.pz, id: a.id, pts: Math.round(t.parryPts * mulOf(w)), n: w.chain, mul: mulOf(w) }); ev({ t: 'shake', v: .08 });
    return 'parry';
  }
  // 1発当てる：受ける側を攻撃した側へ向かせ、攻撃の線の上で格闘の landHit を呼ぶ
  function hitOne(w, a, d, h, def) {
    const D = d.f, A = a.f, sc = a.scale || 1, t = T();
    // パワークラッシュ：出だし〜持続は止まらない（ダメージは減らして受ける。倒れはしない）
    if (d.team === 0 && D.state === 'attack' && D.atk && D.atk.def.armor && D.atk.def.hits[0] && D.atk.f < D.atk.def.hits[0].st + D.atk.def.hits[0].act) {
      const v = Math.max(1, Math.round(h.dmg * dmgMulOf(a, def) * t.armorTaken)); D.hp = Math.max(1, D.hp - v);
      w.hitstop = Math.max(w.hitstop, 4); ev({ t: 'armor', pi: d.pi, x: d.px, z: d.pz }); ev({ t: 'dmg', x: d.px, z: d.pz, v, crit: false, team: 0 }); return 'armor'; }
    // パリィ：敵の攻撃が当たる直前にガード入力を押していたら、ダメージなしで弾く（敵は崩れ、カウンターの窓が開く）
    if (a.team === 1 && d.team === 0 && !h.unb && (h.pw ? d.parryT2 : d.parryT) > 0 && D.grounded && (D.free() || D.state === 'block') && Math.abs(wrap(d.ang - angTo(d, a))) < Math.PI / 2) return parryHit(w, a, d);
    const ctr = a.team === 0 && d.team === 1 && D.state === 'attack' && D.atk && D.atk.def.hits.length && D.atk.f < Math.max(...D.atk.def.hits.map(q => q.st + q.act)); // 敵の出だし〜持続を潰した
    const wasAir = D.air && D.y > .05 && D.state === 'hit';
    const faced = Math.abs(wrap(d.ang - angTo(d, a))) < Math.PI / 2; // 後ろからはガードできない
    const V = [Math.cos(d.ang) * D.vx, Math.sin(d.ang) * D.vx];
    d.ang = angTo(d, a); const vxD = V[0] * Math.cos(d.ang) + V[1] * Math.sin(d.ang);
    if (!faced) D.back = false;
    if (d.team === 1 && !d.elite && !DIA.ENEMIES[d.kind].boss) { D.ng = false; D.back = false; } // 雑魚は立っているだけではガードしない（格闘の芯の「立ちガード」を切る）
    const co = w.np > 1, mine = co && a.team === 0;
    const toss = mine && d.lastBy >= 0 && d.lastBy !== a.pi && D.y > .08;
    let victim = null; if (mine && a.rescueCd <= 0) { const q = w.pl[1 - a.pi]; if (up(q) && ((D.thr && D.thr.tgt === q.f) || (q.hurtBy === d.id && q.f.state === 'hit'))) victim = q; }
    const pctr = a.team === 0 && d.team === 1 && d.ctrT > 0; // パリィ後のカウンター窓
    let hh = h; let k = dmgMulOf(a, def); if (pctr) k *= t.parryCtrMul; if (toss) k *= T().tossDmg; if (co && w.together) k *= a.team === 0 ? T().backDmg : T().backTaken; if (d.team === 0) k *= Math.max(.3, (1 - (d.S.def || 0) / 100) * (1 - (d.pk.iron || 0) * T().perkIron));
    const crit = a.team === 0 && a.S.crit > 0 && R(w) * 100 < a.S.crit; if (crit) k *= T().critMul; if (k !== 1) hh = Object.assign({}, h, { dmg: h.dmg * k });
    const fw = M().rel(a, d)[0];
    A.x = 0; A.facing = 1; D.x = Math.max(.05, fw); D.facing = -1; D.vx = -vxD;
    FR = { ox: a.px, oz: a.pz, ax: Math.cos(a.ang), az: Math.sin(a.ang) };
    const hx = Math.min(Math.max(fw, .2), (h.reach || .8) * sc * .9);
    const ng0 = D.ng, bk0 = D.back; if (h.unb) { D.ng = false; D.back = false; } // ガード不能：自動ガードも後ろ入力も効かない
    const hp0 = D.hp, r = C().landHit(A, D, hh, def.name, 1, hx, { sp: !!def.sp });
    if (h.unb) { D.ng = ng0; D.back = bk0; }
    if (D.hp < hp0) ev({ t: 'dmg', x: d.px, z: d.pz, v: Math.round(hp0 - D.hp), crit, team: d.team });
    if (r === 'hit' && d.team === 0 && D.hp <= 0 && d.S.sp.second && !d.secUsed) { d.secUsed = true; D.hp = 1; if (D.state === 'ko') D.state = 'down'; ev({ t: 'second', pi: d.pi }); } // 踏ん張り
    collectStop(w);
    const fx = a.team === 0 && a.equip && DIA.FIST_POSES.includes(def.pose) ? a.equip.fx : null;
    // スクリュー：空中の敵に上段回し蹴り・旋風脚（1コンボ1回）。きりもみで低く跳ね、拾い直せる
    const screw = r === 'hit' && a.team === 0 && d.team === 1 && wasAir && D.hp > 0 && !d.screwed && (def.name === TN('hkick') || def.name === MV.p_tatsu.name);
    const bl = screw ? 0 : h.blow || (r === 'hit' && a.team === 0 ? (D.hp <= 0 ? T().koBlow : def.name === TN('hkick') ? T().kickBlow : 0) : 0); // とどめ・上段回し蹴りは吹き飛ばす
    if (r === 'hit' && fx === 'heavy') D.vx *= T().heavyPush;
    if (r === 'hit' && bl) { D.vx = bl * (fx === 'heavy' ? T().heavyPush : 1); D.vy = Math.max(D.vy, 3.0); D.y = Math.max(D.y, .02); D.air = true; if (D.state === 'hit' || D.state === 'idle') { D.state = 'down'; D.stun = Math.max(D.stun, 30); } }
    if (screw) { d.screwed = 1; d.screwT = t.screwF; D.state = 'hit'; D.air = true; D.vy = t.screwVy; D.y = Math.max(D.y, .05); D.vx = 1.2; D.stun = Math.max(D.stun, 34); w.score.pts += t.screwPts; w.hitstop = Math.max(w.hitstop, 8); ev({ t: 'screw', x: d.px, z: d.pz }); }
    // カウンターヒット：膝から崩れる（ボスは長めにひるむだけ）
    if (r === 'hit' && ctr && D.hp > 0 && !wasAir && D.state === 'hit' && !D.air) { const boss = DIA.ENEMIES[d.kind].boss;
      D.stun = Math.max(D.stun, boss ? 30 : t.counterStun); if (!boss) { D.crumple = true; D.vx = Math.min(D.vx, .4); } w.hitstop = Math.max(w.hitstop, t.counterStop); w.score.pts += t.counterPts; ev({ t: 'counter', x: d.px, z: d.pz }); ev({ t: 'shake', v: .09 }); }
    // 空中コンボの上限：超えたら落ちる
    if (r === 'hit' && d.team === 1 && wasAir && D.hp > 0 && D.state === 'hit' && D.combo >= (DIA.ENEMIES[d.kind].boss ? t.jugBoss : t.jugMax)) { D.state = 'down'; D.stun = Math.max(D.stun, 30); }
    // ヒート中はガードの上からも削る
    if (r === 'block' && a.team === 0 && a.heatT > 0 && d.team === 1) { const v = Math.max(1, Math.round(h.dmg * k * t.heatChip)); D.hp = Math.max(1, D.hp - v); ev({ t: 'dmg', x: d.px, z: d.pz, v, crit: false, team: 1 }); }
    D.vx = -D.vx; D.x = 0; D.facing = 1; A.x = 0; // 攻撃の線 → 受ける側の線（向かい合っているので符号だけ）
    if (r !== 'miss' && A.atk) { A.atk.contact = true; if (r === 'hit') A.atk.hitConfirm = true; }
    if (r === 'hit' && a.team === 0) { a.lock = d.id; w.combo.ent = d.id; if (D.combo > w.score.maxCombo) w.score.maxCombo = D.combo; }
    if (r === 'hit' && pctr && !d.ctrPaid) { d.ctrPaid = true; w.score.pts += t.parryCtrPts; ev({ t: 'pctr', x: d.px, z: d.pz, pts: Math.round(t.parryCtrPts * mulOf(w)) }); ev({ t: 'shake', v: .1 }); w.hitstop = Math.max(w.hitstop, t.counterStop); }
    if (r === 'hit' && d.team === 0) { breakChain(w); ev({ t: 'hurt' }); d.hurtBy = a.id; d.rage = Math.min(T().gaugeMax, d.rage + (hp0 - D.hp) * T().gaugeHurt); heatGain(w, d, (hp0 - D.hp) * T().heatHurt); }
    if (r === 'hit' && a.team === 0) { const t = T(); a.rage = Math.min(t.gaugeMax, a.rage + t.gaugeHitP); const boss = DIA.ENEMIES[d.kind].boss;
      if (!boss && !d.elite && !bl && !wasAir && !inTen(def) && !D.crumple) D.vx *= t.mobPush; // 空中・10連・崩れには押しを足さない（つながるように）
      a.jfA = a.I.frame; heatGain(w, a, t.heatHit + (ctr ? t.heatCounter : 0));
      if (def.name === MV.raijin.name) { w.score.pts += t.elecPts; w.hitstop = Math.max(w.hitstop, 10); ev({ t: 'elec', x: d.px, z: d.pz }); }
      if (def.name === MV.ten10.name) { w.score.pts += t.tenPts; ev({ t: 'ten', pi: a.pi }); } w.hitstop = Math.max(w.hitstop, D.hp <= 0 ? t.hitStopKO : t.hitStopP); if (D.hp <= 0) ev({ t: 'shake', v: t.shakeKO }); }
    if (r === 'hit' && a.team === 0) {
      if (fx === 'bleed') d.bleed = T().bleedF;
      if (fx === 'shock' && D.state === 'hit') D.stun += T().shockStun;
      const heal = (fx === 'drain' ? T().drainHp : 0) + (a.pk.drain || 0) * T().perkDrain + (a.S.drain || 0); if (heal) a.f.hp = Math.min(a.hpMax, a.f.hp + heal);
      d.hitBy = a.pi;
    }
    if (r === 'hit' && d.team === 0) {
      if (d.S.sp.thorns && a.f.state !== 'ko') hurtEnv(w, a, T().thornsDmg); // トゲ返し
      if (a.mod === 'vamp') a.f.hp = Math.min(a.hpMax, a.f.hp + (hp0 - D.hp) * T().eliteMod.vampHeal);
    }
    if (r === 'hit' && mine) {
      gain(w, T().gaugeHit);
      if (toss) { if (d.tossN < T().tossMax) { D.vy = Math.max(D.vy, T().tossVy); D.y = Math.max(D.y, .09); } d.tossN++; w.score.pts += T().tossPts; gain(w, T().gaugeToss); ev({ t: 'toss', pi: a.pi, n: d.tossN }); }
      d.lastBy = a.pi;
      if (victim) { const q = victim; q.hurtBy = -1; a.rescueCd = 90; q.f.inv = Math.max(q.f.inv, T().rescueInv); if (q.f.state === 'thrown') { q.f.state = 'idle'; q.f.thrownBy = null; q.f.y = 0; q.f.vy = 0; D.thr = null; } q.f.hp = Math.min(q.hpMax, q.f.hp + T().rescueHp); w.score.pts += T().rescuePts; gain(w, T().gaugeRescue); ev({ t: 'rescue', pi: a.pi }); }
    }
    return r;
  }
  // 爆発樽（DESIGN 16章・ソフィア 2026-12-05）：半径 barrelR の敵にダメージ＋吹き飛ばし（ボスはひるむだけ）。近くの樽・箱・ガラスケースも連鎖で壊す。味方には当たらない
  function blast(w, pr, by) {
    const t = T(), src = { px: pr.px, pz: pr.pz }; let n = 0;
    ev({ t: 'blast', x: pr.px, z: pr.pz }); w.score.blasts++; w.score.pts += t.barrelPts; w.hitstop = Math.max(w.hitstop, 9); ev({ t: 'shake', v: .18 });
    for (const e of w.en) { if (!liveEnemy(e) || dist(e, src) > t.barrelR + (e.scale - 1)) continue; const g = e.f;
      if (by >= 0) e.hitBy = by; hurtEnv(w, e, t.barrelDmg); n++; if (g.state === 'ko') continue;
      e.ang = angTo(e, src); g.atk = null; g.thr = null;
      if (DIA.ENEMIES[e.kind].boss) { g.state = 'hit'; g.air = false; g.stun = Math.max(g.stun, t.barrelStun); g.vx = -1.6; continue; }
      g.state = 'down'; g.sf = 0; g.stun = 34; g.air = true; g.vx = -3.4; g.vy = 3.0; g.y = Math.max(g.y, .02); e.slam = 0; }
    if (n >= 2) w.score.pts += 150 * n; // 巻き込みボーナス
    for (const o of w.props) if (!o.broken && o !== pr && o.kind !== 'spike' && o.kind !== 'poison' && o.kind !== 'altar' && dist(o, src) <= t.barrelR * .85) breakProp(w, o, by); // 連鎖
  }
  function breakProp(w, pr, by) {
    pr.broken = true;
    if (pr.kind === 'altar') { // 血の祭壇（DESIGN 17章）：殴った人の体力を捧げる（1は残る）。レア以上の装備が出る
      const q = by != null && by >= 0 ? w.pl[by] : null, pay = q && q.alive && !q.down ? Math.min(T().altarHp, Math.max(0, q.f.hp - 1)) : 0; if (pay) q.f.hp -= pay;
      w.score.pts += 100; w.score.altars++; ev({ t: 'altar', x: pr.px, z: pr.pz, pay, pi: pay ? by : -1 }); ev({ t: 'shake', v: .12 });
      w.items.push(DIA.world.gear(w, w.depth, T().altarBonus, pr.px, pr.pz + .5, T().altarMin)); return; }
    if (pr.kind === 'barrel') { w.score.pts += 100; blast(w, pr, by == null ? -1 : by); return; }
    if (pr.mimic && !pr.clue && mimicWake(w, pr)) return; // ミミック（DESIGN 18章）：箱が強敵に化けていた
    ev({ t: 'break', x: pr.px, z: pr.pz, kind: pr.kind }); w.score.pts += 100;
    if (pr.clue) w.items.push({ id: w.nextId++, kind: 'clue', px: pr.px, pz: pr.pz }); // 証拠
    else drop(w, pr.kind === 'glass' ? 'glass' : 'chest', pr.px, pr.pz);
  }
  // ミミック：箱を壊すと、中から強敵（金色・「強い」の性質）の「力持ち」が飛び出す。倒すと「ごほうび」と同じ中身。敵の入れ物が空いていなければ、ふつうの箱として開ける
  function mimicWake(w, pr) {
    const t = T(), e = spawn(w, 'brute', pr.px, pr.pz, pr.room); if (!e) return false;
    if (!e.elite) { e.elite = true; e.hpMax = Math.round(e.hpMax * t.eliteHp); e.dmgMul *= t.eliteDmg * t.eliteMod.strongDmg; e.scale *= t.eliteScale; e.mod = 'strong'; e.f.hp = e.hpMax; }
    e.mimic = true; w.score.mimics++; e.ai.seen = true; e.ai.cool = 12; w.score.pts += 100; w.hitstop = Math.max(w.hitstop, 8);
    ev({ t: 'mimic', x: pr.px, z: pr.pz }); ev({ t: 'shake', v: .14 }); return true;
  }
  function drop(w, table, px, pz, bonus) {
    const L = DIA.DROPS[table]; if (!L) return; let s = 0; for (const o of L) s += o.w; let o = L[0];
    const roll = () => { let r = R(w) * s; for (const q of L) { r -= q.w; if (r < 0) return q; } return L[0]; };
    o = roll(); const luck = Math.max(0, ...w.pl.map(p => p.pk.luck || 0)); if (o.none && luck && R(w) < .35 * luck) o = roll(); // 鼻が利く：外れたらもう一度
    if (o.none && w.fm === 2 && R(w) < T().fmRichRe) o = roll(); // 宝の階：外れを引き直しやすい
    if (o.heal) w.items.push({ id: w.nextId++, kind: 'heal', heal: o.heal, px, pz });
    const b = bonus || 0, boss = /^boss/.test(table);
    if (o.gear != null) w.items.push(DIA.world.gear(w, w.depth, o.gear + b, px + .4, pz, boss ? 2 : 0));
    if (o.gear2 != null) w.items.push(DIA.world.gear(w, w.depth, o.gear2 + b, px, pz + .45));
    if (o.heal2) w.items.push({ id: w.nextId++, kind: 'heal', heal: o.heal2, px: px - .4, pz });
  }

  /* ---------- 押し合い（円どうし） ---------- */
  function pushStep(w) {
    const all = w.pl.concat(w.en).filter(e => e.alive && !e.down && !['ko', 'thrown', 'down'].includes(e.f.state));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], o = M().pushPair(a, b); if (!o) continue;
      M().moveTo(w, a, a.px - o[0], a.pz - o[1]); M().moveTo(w, b, b.px + o[0], b.pz + o[1]);
    }
  }

  /* ---------- 倒れた・ゲームオーバー ---------- */
  // 爆弾魔の自爆：半径 bombR の自分（空中・無敵中は除く）と敵にダメージ、近くの箱・樽・ガラスケースを壊す。ほかの爆弾魔が巻き込まれて倒れれば、そちらも少しあとで爆発する
  function bombBlast(w, e) {
    const t = T(), src = { px: e.px, pz: e.pz }; ev({ t: 'bomb', x: e.px, z: e.pz }); w.hitstop = Math.max(w.hitstop, 6); ev({ t: 'shake', v: .16 });
    for (const q of w.pl) { if (!q.alive || q.down || q.f.state === 'ko' || q.f.y > .6 || q.f.inv > 0 || dist(q, src) > t.bombR) continue; hurtEnv(w, q, Math.round(t.bombDmg * e.dmgMul)); q.f.inv = Math.max(q.f.inv, 30); }
    for (const o of w.en) { if (o === e || !liveEnemy(o) || dist(o, src) > t.bombR) continue; o.hitBy = e.hitBy; hurtEnv(w, o, t.bombDmgE);
      if (!DIA.ENEMIES[o.kind].boss && o.f.state !== 'ko') { const g = o.f; o.ang = angTo(o, src); g.atk = null; g.state = 'down'; g.sf = 0; g.stun = 30; g.air = true; g.vx = -3; g.vy = 2.6; g.y = Math.max(g.y, .02); } }
    for (const pr of w.props) if (!pr.broken && pr.kind !== 'spike' && pr.kind !== 'poison' && pr.kind !== 'altar' && dist(pr, src) <= t.bombR * .85) breakProp(w, pr, e.hitBy);
  }
  function deaths(w) {
    const t = T();
    for (const e of w.en) {
      if (!e.alive || e.f.state !== 'ko') continue;
      if (e.f.grounded) e.koT++;
      if (DIA.ENEMIES[e.kind].bomb && !e.boomed && e.koT >= 1 && !w.st.bossKO) { // 爆弾魔：倒れてから少しあとで自爆（導火線の合図を出す）
        if (e.koT === 1 || e.koT % 10 === 0) ev({ t: 'fuse', x: e.px, z: e.pz, n: Math.floor(e.koT / 10) });
        if (e.koT >= t.bombFuse) { e.boomed = true; bombBlast(w, e); } }
      if (e.koT === 1) { w.score.kills++;
        w.streak = w.streakT > 0 ? w.streak + 1 : 1; w.streakT = t.streakF; w.score.maxStreak = Math.max(w.score.maxStreak, w.streak); // 連続撃破（DESIGN 17章）
        if (w.streak >= t.streakMin) { w.score.pts += t.streakPts * (w.streak - t.streakMin + 1); ev({ t: 'streak', n: w.streak }); heatGain(w, w.pl[e.hitBy], t.streakHeat); } w.score.pts += Math.round(DIA.ENEMIES[e.kind].score * (e.elite ? 2 : 1) * (w.fm === 4 ? t.fmHordePts : 1)); if (e.mimic) drop(w, 'reward', e.px - .3, e.pz - .3); drop(w, e.kind, e.px, e.pz, e.elite ? .25 : 0); if (e.elite) drop(w, e.kind, e.px + .3, e.pz + .3, .25);
        const xp0 = DIA.ENEMIES[e.kind].score / 10 * (1 + t.xpDepth * (w.depth - 1)) * (e.elite ? t.xpElite : 1); for (const q of w.pl) if (q.alive) gainXp(w, q, Math.round(xp0 * (1 + (q.S.xp || 0) / 100)));
        const kh = w.pl[e.hitBy]; if (kh && kh.alive && !kh.down) { if (kh.heatT > 0) kh.heatT = Math.min(t.heatCapF, kh.heatT + t.heatKillF); else heatGain(w, kh, t.heatKill); } // ヒート中に倒すと延びる
        const k = w.pl[e.hitBy]; if (k && k.S.sp.boom) { ev({ t: 'boom', x: e.px, z: e.pz }); for (const o of w.en) { if (o === e || !liveEnemy(o) || dist(e, o) > t.boomR) continue; o.hitBy = e.hitBy; hurtEnv(w, o, t.boomDmg); if (!DIA.ENEMIES[o.kind].boss) { const g = o.f; o.ang = angTo(o, e); g.atk = null; if (g.state !== 'ko') g.state = 'down'; g.sf = 0; g.stun = 30; g.air = true; g.vx = -3; g.vy = 2.6; g.y = Math.max(g.y, .02); } } } // 連鎖爆発
        for (const q of w.pl) if (q.lock === e.id) q.lock = -1; }
      if (e.koT >= t.koRemoveF) { e.alive = false; e.gone = true; e.f.atk = null; ev({ t: 'gone', id: e.id }); }
    }
    for (const p of w.pl) if (p.alive && !p.down && p.f.state === 'ko') { p.down = true; p.rv = 0; ev({ t: 'down', pi: p.pi, id: p.id }); }
    // 倒れた相方のそばにいると起こせる
    for (const p of w.pl) { if (!p.down || w.st.over) continue;
      if (w.pl.some(q => q !== p && !q.down && dist(p, q) < t.reviveR)) { if (++p.rv >= t.reviveF) { DIA.world.resetFighter(p.f); p.f.hp = t.reviveHp; p.f.inv = 60; p.down = false; p.rv = 0; gain(w, t.gaugeRevive); ev({ t: 'revive', pi: p.pi }); } }
      else if (p.rv > 0) p.rv--; }
    if (!w.st.over && w.pl.every(q => !q.alive || q.down)) { w.st.over = true; ev({ t: 'over' }); }
    if (w.st.boss && w.st.boss.f.state === 'ko' && !w.st.bossKO) {
      w.st.bossKO = true; w.hitstop = Math.max(w.hitstop, 30); ev({ t: 'bossKO', name: w.st.boss.title || DIA.ENEMIES[w.st.boss.kind].name });
      if (DIA.floorInfo(w.depth).final && !w.st.solved) { w.st.solved = true; const all = w.score.clues >= w.depth; w.score.pts += t.solvePts + (all ? t.solveAll : 0); ev({ t: 'solved', all }); }
      const br = w.dg.rooms[w.st.boss.room]; if (br) br.queue = [];
      for (const e of w.en) if (e.alive && e !== w.st.boss && e.f.state !== 'ko') { e.f.hp = 0; e.f.state = 'ko'; e.f.vy = 3; e.f.vx = -3; e.f.y = .02; }
      if (w.dg.stairs) { w.dg.stairs.open = true; ev({ t: 'stairs' }); }
      if (w.daily && DIA.floorInfo(w.depth).final) arcadeClear(w);
    }
  }
  // 今日のダンジョン：黒幕を倒したら CLEAR。クリアボーナス＋タイムボーナス（早いほど多い）。st.clear で世界が止まり、少しして結果画面
  function arcadeClear(w) { const t = T(), sec = Math.round(w.frame / 60), tb = Math.max(0, t.arcadeParSec - sec) * t.arcadeTimePts; w.st.clear = true; w.score.clearSec = sec; w.score.timePts = tb; w.score.pts += t.arcadeClearPts + tb; ev({ t: 'clear', sec, tb }); }
  function stairsStep(w) {
    const s = w.dg.stairs; if (!s || !s.open || w.st.over) return;
    if (w.st.descendT > 0) { if (--w.st.descendT === 0) { w.score.floors++; DIA.world.newFloor(w, w.depth + 1); ev({ t: 'floor', depth: w.depth }); offerPerks(w); } return; }
    if (w.pl.some(p => p.alive && !p.down && Math.hypot(s.px - p.px, s.pz - p.pz) < .8 && p.f.free())) { w.st.descendT = 40; ev({ t: 'descend' }); }
  }

  function allCost(p) { return Math.round(T().allGauge * (p.pk && p.pk.all ? .5 : 1) * (1 - ((p.S && p.S.allc) || 0) / 100)); }
  return { step, enter, leave, local, angTo, dist, wrap, spawn, canGive, uniteReady, offerPerks, allCost, command, act, equip, gainXp }; // spawn はテスト用にも出す
})();
