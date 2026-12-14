/* ベルト共通：ゲームの状態。入力と前の状態だけで次が決まる（DESIGN 4 章）
   格闘家の状態は、格闘の Fighter の数値の欄（x・y・state・atk…）。人形（R・cur など）は見た目で、状態には入れない */
window.BELT = window.BELT || {};
BELT.world = (function () {
  const T = () => BELT.TUNING, C = () => window.CF_CORE;
  // 格闘家を最初の状態に戻す（reset にない欄もここで）
  function resetFighter(f, x, facing) {
    f.reset(x); f.facing = facing; f.hist.length = 0; f.burst = 0; f.tension = 0; f.sa = 0; f.st = C().newStats();
    f.recF = 0; f.thrInv = 0; f.endComboNext = false; f.lastSpBtn = false; f.airAtkUsed = false; f.punishThrow = false; f.crouchBlock = false;
    f.pj = 0; f.hitTier = 0; f.lastPr = 1; f.readT = 0; f.cpu = false; f.zView = null; f.cur = f.cur; f.walkPh = 0;
  }
  function create(o) {
    const St = o.stage, trigs = [];
    St.sections.forEach((s, si) => s.triggers.forEach(t => trigs.push(Object.assign({ sec: si }, t))));
    const w = {
      frame: 0, seed: o.seed >>> 0, rng: (o.seed >>> 0) || 1, hitstop: 0, np: o.np, rcT: 0, rcWho: -1, M: o.method, stage: St, trigs,
      superCd: 0, posT: 0, dangerT: 0, dangerWait: 0, diff: o.diff == null ? 1 : o.diff, stageNo: o.stageNo || 0, carry: o.carry || null, pl: [], en: [], items: [], props: [], proj: [], smoke: [], hz: [], blasts: [], chainT: 0, chainN: 0, nextId: 1,
      st: { cx: St.start + T().screenHalf - 1.2, trig: 0, lock: null, hurt: false, act: null, queue: [], goT: 0, clear: false, over: false, endT: 0, boss: null, bossKO: false, sec: 0, bonusT: 0, bonusMax: 0, bonusPct: 0, bonusPts: 0 },
      coop: { combo: 0, ent: -1, tossT: 0, lastBy: -1 }, score: { kills: 0, maxCombo: 0, glass: 0, pts: 0, frames: 0, downs: 0, cont: 0, teams: 0, relayMax: 0, haz: 0, chainMax: 0, gbreak: 0 },
      ev: [], quiet: !!o.quiet, hashes: [], log: [],
    };
    // プレイヤー
    o.players.forEach((f, i) => {
      const lane = o.np === 2 ? (i === 0 ? 1 : 2) : 1;
      resetFighter(f, St.start + (i === 0 ? 0 : -.6), 1);
      const p = { id: w.nextId++, team: 0, pi: i, f, lane, lm: null, scale: 1, big: false, alive: true, down: false, revive: 0, hold: null, held: -1, mash: 0, chain: [], airRefill: false, sync: 0, ikReq: 0, fd: false, negF: 0, daReq: 0, throwReq: 0, I: BELT.newInState(), gone: false };
      f.B = p; w.pl.push(p);
    });
    if (T().startSword) for (const p of w.pl) p.hold = newItem(w, 'sword', 0, p.lane); // 始めから剣
    if (o.carry) { w.score.pts = o.carry.pts || 0; w.pl.forEach((p, i) => { if (o.carry.hp && o.carry.hp[i] != null) p.f.hp = o.carry.hp[i]; }); } // 前のステージから持ち越す
    // 敵の入れ物（使い回す。alive が false の間は出ていない）
    o.pool.forEach((slot, i) => { const e = { id: w.nextId++, team: 1, slot: i, f: slot.f, boss: !!slot.boss, lane: 1, lm: null, scale: 1, big: false, alive: false, gone: true, kind: null, hpMax: 0, ai: null, koT: 0, stopT: 0, fly: null, launches: 0, relay: 0, lastBy: -1, entered: false, grab: null, rec: 0, rage: false, cmax: 0, wallT: 0, wallX: 0, wallY: 0 };
      slot.f.B = e; resetFighter(slot.f, -50, 1); w.en.push(e); });
    // 壊せる物・置いてあるアイテム
    St.sections.forEach((s, si) => {
      s.props.forEach(pr => w.props.push({ id: w.nextId++, kind: pr.kind, x: pr.x, lane: pr.lane, hp: BELT.PROPS[pr.kind].hp, broken: false, drop: pr.drop || null, sec: si }));
      s.items.forEach(it => w.items.push(newItem(w, it.kind, it.x, it.lane)));
      (s.hazards || []).forEach(h => w.hz.push(Object.assign({ id: w.nextId++, sec: si }, h))); // ステージの仕掛け（炎の柱・ベルトコンベア。位置と周期だけで、状態は持たない）
    });
    return w;
  }
  function newItem(w, kind, x, lane) { const D = BELT.ITEMS[kind]; return { id: w.nextId++, kind, x, lane, dur: D.dur || 1, ammo: D.ammo || 0 }; }
  // 状態のハッシュ（同じ種・同じ入力なら同じ値になるはず）
  const FF = ['x', 'y', 'vx', 'vy', 'hp', 'sf', 'stun', 'inv', 'combo', 'comboDmg', 'facing', 'jumps', 'airDash', 'tension', 'burst', 'recF', 'thrInv', 'jgT', 'lastFwd', 'jug', 'comboMul'];
  const FB = ['air', 'airAtkUsed', 'airReset', 'back', 'crouch', 'crouchBlock', 'wallBounced', 'endComboNext', 'prevBack'];
  function hash(w) {
    const H = new BELT.Hash();
    H.n(w.frame).n(w.rng).n(w.hitstop).n(w.rcT).n(w.st.cx).n(w.st.trig).n(w.st.lock ? w.st.lock.x + w.st.lock.f * 1000 : -1).n(w.st.hurt).n(w.st.queue.length).n(w.st.act ? w.st.act.wave : -1).n(w.st.goT).n(w.st.clear).n(w.st.over);
    for (const e of w.pl.concat(w.en)) {
      const f = e.f; H.n(e.alive).n(e.lane).n(e.lm ? e.lm.t * 10 + e.lm.to : -1).n(e.down).n(e.revive).n(e.koT).n(e.stopT).n(e.launches).n(e.relay || 0).n(e.lastBy).n(e.hold ? e.hold.id * 100 + e.hold.dur : -1);
      if (!e.alive) continue;
      H.n(e.team === 0 ? e.held : e.rec).n(e.team === 0 ? e.mash : e.grab ? e.grab.t * 1000000 + e.grab.age * 1000 + e.grab.presses : -1); if (e.team === 0) H.s(e.chain.join()).n(e.airRefill).n(e.sync).n(e.ikReq).n(e.fd).n(e.negF).n(e.daReq).n(e.throwReq); else H.n(e.rage).n(e.cmax).n(e.wallT).n(e.wallX).n(e.wallY);
      H.s(f.state); for (const k of FF) H.n(f[k]); for (const k of FB) H.n(f[k]);
      if (f.atk) H.s(f.atk.def.name).n(f.atk.f).n(f.atk.contact).n(f.atk.hitConfirm).n(f.atk.self).n((f.atk.bh || []).length);
      if (f.thr) H.n(f.thr.f).n(f.thr.hold).n(f.thr.tgt ? f.thr.tgt.B.id : -1);
      H.s(f.hist.join(''));
      if (e.ai) H.s(e.ai.st).n(e.ai.t).n(e.ai.cool).n(e.ai.k);
    }
    for (const it of w.items) H.n(it.id).n(it.x).n(it.lane).n(it.dur);
    for (const p of w.props) H.n(p.hp);
    for (const b of w.blasts) H.n(b.x).n(b.lane).n(b.t).n(b.gen);
    H.n(w.chainT).n(w.chainN);
    for (const q of w.proj) H.n(q.id).n(q.x).n(q.y).n(q.vx).n(q.vy).n(q.lane).n(q.life);
    H.n(w.score.kills).n(w.score.glass).n(w.score.pts).n(w.score.maxCombo).n(w.score.downs).n(w.superCd).n(w.score.cont).n(w.score.teams).n(w.score.relayMax).n(w.score.haz).n(w.score.chainMax).n(w.score.gbreak).n(w.diff).n(w.stageNo).n(w.posT).n(w.dangerT).n(w.dangerWait).n(w.st.bonusT).n(w.st.bonusPct);
    return H.hex;
  }
  return { create, resetFighter, newItem, hash };
})();
