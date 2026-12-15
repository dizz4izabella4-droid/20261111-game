/* ダンジョン共通：ゲームの状態。入力と前の状態だけで次が決まる（ベルトと同じ。DESIGN 1 章）
   人・敵の床の上の位置は px・pz・ang（向き、ラジアン。0＝+x）。格闘家（Fighter）の x は、芯を呼ぶ間だけ使う局所の座標 */
window.DIA = window.DIA || {};
DIA.world = (function () {
  const T = () => DIA.TUNING, C = () => window.CF_CORE;
  function resetFighter(f) {
    f.reset(0); f.facing = 1; f.hist.length = 0; f.burst = 0; f.tension = 0; f.sa = 0; f.st = C().newStats();
    f.recF = 0; f.thrInv = 0; f.endComboNext = false; f.lastSpBtn = false; f.airAtkUsed = false; f.punishThrow = false; f.crouchBlock = false;
    f.pj = 0; f.hitTier = 0; f.lastPr = 1; f.readT = 0; f.cpu = false; f.zView = null; f.walkPh = 0;
    // 格闘の芯に新しい項目が増えても前の挑戦の値が残らないように：1回目に整えたときの値（数・真偽・文字・null）に全部戻し、あとから増えた項目は消す（再生が一致するため）
    let b = BASE.get(f); const prim = v => v === null || (typeof v !== 'object' && typeof v !== 'function');
    f.pushBy = null; // 押している相手（別の挑戦の敵を指したまま残らないように）
    if (!b) { b = { v: {}, keys: new Set(Object.keys(f)) }; for (const k of b.keys) if (prim(f[k])) b.v[k] = f[k]; BASE.set(f, b); }
    else { for (const k of Object.keys(f)) if (!b.keys.has(k)) delete f[k]; Object.assign(f, b.v); }
  }
  const BASE = new WeakMap();
  function create(o) {
    const w = {
      frame: 0, seed: o.seed >>> 0, rng: (o.seed >>> 0) || 1, hitstop: 0, np: o.players.length, team: 0, together: false, M: o.method, depth: 1, nextId: 1,
      pl: [], en: [], items: [], props: [], dg: null,
      st: { over: false, clear: false, endT: 0, boss: null, bossKO: false, descendT: 0, room: -1, msgRoom: -1, choose: null, clue: false, solved: false, bossKind: 'boss' },
      score: { kills: 0, maxCombo: 0, pts: 0, frames: 0, floors: 0, best: null, clues: 0, maxStreak: 0, perfects: 0, blasts: 0, mimics: 0, altars: 0, maxChain: 0, parries: 0, clearSec: 0, timePts: 0 }, // 後ろの5つは結果画面の記録・称号用（DESIGN 23章）
      combo: { ent: -1 }, streak: 0, streakT: 0, chain: 0, chainT: 0, fm: 0, proj: [], ev: [], quiet: !!o.quiet, hashes: [], log: [], pend: [],
    };
    o.players.forEach((f, i) => {
      resetFighter(f);
      const p = { id: w.nextId++, team: 0, pi: i, f, px: 0, pz: 0, ang: -Math.PI / 2, scale: 1, alive: true, down: false, lock: -1, equip: null, I: DIA.newInState(), gone: false, sideT: 0, rv: 0, room: -1, spare: null, uw: 0, giveP: 0, hurtBy: -1, rescueCd: 0, hpMax: T().hpMax, pk: {}, lv: 1, xp: 0, gear: {}, bag: [], S: {}, secUsed: false, rage: 0, wasHit: false, heat: 0, heatT: 0, ten: 0, jfA: -99, jfB: -99 };
      const h = o.heroes && o.heroes[i]; if (h) { p.lv = h.lv || 1; p.xp = h.xp || 0; for (const s of DIA.SLOTS) if (h.gear && h.gear[s]) p.gear[s] = Object.assign({}, h.gear[s]); }
      recalc(p); f.hp = p.hpMax;
      f.B = p; w.pl.push(p);
    });
    o.pool.forEach((slot, i) => {
      const e = { id: w.nextId++, team: 1, slot: i, f: slot.f, bossSlot: !!slot.boss, px: -99, pz: -99, ang: 0, scale: 1, alive: false, gone: true, kind: null, hpMax: 0, ai: null, koT: 0, room: -1, dmgMul: 1 };
      slot.f.B = e; resetFighter(slot.f); w.en.push(e);
    });
    newFloor(w, o.depth || 1);
    return w;
  }
  // 階を作る（最初の階・階段を下りたとき）。敵の入れ物は空に戻す
  function newFloor(w, depth) {
    w.depth = depth; w.proj = []; const dg = DIA.dungeon.generate(w, depth); w.dg = dg;
    { const h = (Math.imul(w.seed >>> 0, 2654435761) + Math.imul(depth, 40503)) >>> 0; w.fm = depth >= 2 && h % 100 < T().fmodRate ? 1 + ((h >>> 8) % 4) : 0; } // 階の特色（乱数を使わない＝種と階で決まる）
    w.items = dg.items.map(it => Object.assign({ id: w.nextId++ }, it));
    w.props = dg.props.map(p => Object.assign({ id: w.nextId++, hp: p.kind === 'glass' || p.kind === 'barrel' || p.kind === 'altar' ? 1 : p.kind === 'spike' || p.kind === 'poison' ? 9999 : 2, broken: false }, p));
    for (const e of w.en) { e.alive = false; e.gone = true; e.f.atk = null; e.px = e.pz = -99; }
    for (const p of w.pl) { p.secUsed = false; if (p.down) { resetFighter(p.f); p.f.hp = Math.min(p.hpMax, T().reviveHp); p.down = false; } p.rv = 0; p.room = -1; p.uw = 0; p.heatT = 0; p.hurtBy = -1; p.px = dg.start.px + (w.np > 1 ? (p.pi ? .6 : -.6) : 0); p.pz = dg.start.pz; p.ang = -Math.PI / 2; p.lock = -1; const f = p.f; f.state = 'idle'; f.atk = null; f.vx = 0; f.vy = 0; f.y = 0; f.x = 0; f.stun = 0; f.endCombo(); }
    w.st.boss = null; w.st.bossKO = false; w.st.room = -1; w.st.descendT = 0; w.st.clue = false;
    const B = DIA.caseFloor(depth); w.st.bossKind = B ? B.boss : ['boss', 'boss2', 'boss3'][BELT.rndInt(w, 3)];
  }
  /* ---------- ハクスラ：装備を1つ作る（種つき乱数）。ilvl＝落ちた階、bonus＝レア度の上乗せ、min＝最低のレア度 ---------- */
  const R = w => BELT.rnd(w), RI = (w, n) => BELT.rndInt(w, n);
  function gear(w, ilvl, bonus, px, pz, min) {
    const t = T(), find = Math.max(0, ...w.pl.map(p => p.S.find || 0)), m = 1 + find / 100, b = bonus || 0, r = R(w);
    const pl = t.rarLegend * m + b * .08, pr = t.rarRare * m + b * .6, pm = t.rarMagic * m + b;
    let rar = r < pl ? 3 : r < pl + pr ? 2 : r < pl + pr + pm ? 1 : 0; if (min) rar = Math.max(rar, min);
    let it;
    if (rar === 3) { const k = RI(w, DIA.UNIQUES.length), U = DIA.UNIQUES[k], B = DIA.BASES[U.slot][U.base], g = 1 + ilvl * t.affScale * .5;
      it = { slot: U.slot, base: U.base, rar, ilvl, uq: k, bv: B.v[1], aff: U.aff.map(([a, v]) => [a, a === 'drain' ? v : Math.round(v * g)]), fx: U.fx || null }; }
    else {
      const slot = DIA.SLOTS[RI(w, DIA.SLOTS.length)], L = DIA.BASES[slot].filter(q => q.from <= ilvl), base = Math.max(RI(w, L.length), RI(w, L.length)), B = DIA.BASES[slot][base];
      it = { slot, base, rar, ilvl, bv: B.v[0] + RI(w, B.v[1] - B.v[0] + 1), aff: [], fx: null };
      const n = rar === 1 ? 1 + RI(w, 2) : rar === 2 ? 3 + RI(w, 2) : 0, keys = DIA.AFFIX_KEYS.slice();
      for (let i = 0; i < n; i++) { const k = keys.splice(RI(w, keys.length), 1)[0], A = DIA.AFFIX[k];
        const v = A.slow ? 1 + RI(w, 1 + Math.floor(ilvl / 6)) : Math.round((A.v[0] + R(w) * (A.v[1] - A.v[0])) * (1 + ilvl * t.affScale)); it.aff.push([k, v]); }
      if (slot === 'fist' && R(w) < [.08, .3, .5][rar]) it.fx = DIA.FX_KEYS[RI(w, DIA.FX_KEYS.length)];
      if (rar === 2) it.word = RI(w, DIA.RARE_WORDS.length);
    }
    if (it.slot === 'fist') { it.tier = it.base; it.atk = it.bv; } // メリケンサックは前の形（tier・atk）も持つ（見た目・表示用）
    return Object.assign(it, { id: w.nextId++, kind: 'gear', px, pz });
  }
  // 装備から能力の合計を出す（上限つき）。体力の上限も決め直す
  function stats(p) {
    const S = {}; for (const k of DIA.AFFIX_KEYS) S[k] = 0; S.fx = null; S.sp = {};
    for (const s of DIA.SLOTS) { const it = p.gear[s]; if (!it) continue; S[DIA.BASES[s][it.base].stat] += it.bv; for (const [k, v] of it.aff) S[k] += v;
      if (it.fx && s === 'fist') S.fx = it.fx; if (it.uq != null && DIA.UNIQUES[it.uq].sp) S.sp[DIA.UNIQUES[it.uq].sp] = 1; }
    for (const k of DIA.AFFIX_KEYS) if (DIA.AFFIX[k].cap) S[k] = Math.min(S[k], DIA.AFFIX[k].cap);
    return S;
  }
  function recalc(p) {
    const t = T(), old = p.hpMax; p.S = stats(p); p.equip = p.gear.fist || null;
    p.hpMax = t.hpMax + (p.pk.hp || 0) * t.perkHp + p.S.hp + (p.lv - 1) * t.lvHp;
    if (p.f) { if (p.hpMax > old) p.f.hp += p.hpMax - old; p.f.hp = Math.min(p.f.hp, p.hpMax); }
  }
  const xpNeed = lv => Math.round(T().xpBase * Math.pow(lv, T().xpPow));
  // メリケンサックを1つ作る（段 tier・攻撃＋% は種つき乱数）
  function knuckles(w, tierMax, px, pz) {
    const K = DIA.KNUCKLES; let tier = Math.min(K.length - 1, BELT.rndInt(w, tierMax + 1));
    if (tier === K.length - 2 && BELT.rnd(w) < .08) tier = K.length - 1; // まれに証拠品
    const D = K[tier], atk = D.atk[0] + BELT.rndInt(w, D.atk[1] - D.atk[0] + 1);
    const fx = BELT.rnd(w) < T().fxRate[tier] ? DIA.FX_KEYS[BELT.rndInt(w, DIA.FX_KEYS.length)] : null; // 特殊効果
    return { id: w.nextId++, kind: 'knuckles', tier, atk, fx, px, pz };
  }
  // 状態のハッシュ（同じ種・同じ入力なら同じ値になるはず）
  const FF = ['x', 'y', 'vx', 'vy', 'hp', 'sf', 'stun', 'inv', 'combo', 'comboDmg', 'facing', 'jumps', 'recF', 'thrInv', 'jgT', 'lastFwd', 'jug'];
  const FB = ['air', 'airAtkUsed', 'airReset', 'back', 'crouch', 'crouchBlock', 'wallBounced', 'endComboNext', 'prevBack', 'rage', 'rageUsed', 'crumple', 'wallSplat'];
  function hash(w) {
    const H = new BELT.Hash();
    H.n(w.frame).n(w.rng).n(w.hitstop).n(w.depth).n(w.st.over).n(w.st.clear).n(w.st.room).n(w.st.descendT).n(w.st.clue).n(w.st.solved).s(w.st.bossKind).s(w.st.choose ? w.st.choose.opts.join() + w.st.choose.pick.join() : '');
    for (const r of w.dg.rooms) H.n(r.active).n(r.cleared).n(r.timer || 0).n(r.wave || 0).n(r.failed ? 1 : 0);
    for (const e of w.pl.concat(w.en)) {
      const f = e.f; H.n(e.down ? 1 : 0).n(e.rv || 0).n(e.uw || 0).s(e.gear ? JSON.stringify([e.gear, e.bag.map(i => i.id), e.lv, e.xp, e.hpMax, e.secUsed]) : '').s(e.mod || '').n(e.mon == null ? -1 : e.mon).n(e.rage || 0).n(e.wasHit ? 1 : 0).n(e.heat || 0).n(e.heatT || 0).n(e.ten || 0).n(e.screwed || 0).n(e.screwT || 0).n(e.lastBy == null ? -1 : e.lastBy).n(e.tossN || 0).n(e.alive).n(e.px).n(e.pz).n(e.ang).n(e.koT || 0).n(e.lock == null ? -2 : e.lock).n(e.equip ? e.equip.atk : -1).s(e.equip && e.equip.fx || '').n(e.hpMax || 0).n(e.elite ? 1 : 0).n(e.bleed || 0).n(e.slam || 0).s(e.pk ? JSON.stringify(e.pk) : '');
      if (!e.alive) continue;
      H.s(f.state); for (const k of FF) H.n(f[k]); for (const k of FB) H.n(f[k]);
      if (f.atk) H.s(f.atk.def.name).n(f.atk.f).n(f.atk.contact).n((f.atk.bh || []).length);
      if (f.thr) H.n(f.thr.f).n(f.thr.hold).n(f.thr.tgt ? f.thr.tgt.B.id : -1);
      H.s(f.hist.join(''));
      if (e.ai) H.s(e.ai.st).n(e.ai.t).n(e.ai.cool).n(e.ai.k).n(e.ai.c);
    }
    for (const it of w.items) H.n(it.id).n(it.px).n(it.pz);
    for (const p of w.props) H.n(p.hp).n(p.broken ? 1 : 0);
    H.n(w.streak).n(w.streakT).n(w.fm).n(w.proj.length).n(w.proj.reduce((s, q) => s + q.x + q.z * 3, 0)).n(w.team).n(w.score.clues).n(w.score.kills).n(w.score.pts).n(w.score.maxCombo);
    return H.hex;
  }
  return { create, newFloor, resetFighter, knuckles, gear, stats, recalc, xpNeed, hash };
})();
