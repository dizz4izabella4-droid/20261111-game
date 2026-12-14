/* 敵の行動：状態だけで決まる関数（乱数は world.rng だけ）。近づく→攻撃→離れる の単純な状態遷移
   返すのは格闘の入力と同じ形（l r u d P HP LK K D T …）＋ move（直接出す技）・lane（ライン移動の向き） */
window.BELT = window.BELT || {};
BELT.ai = (function () {
  const R = BELT.rnd, T = () => BELT.TUNING;
  const blank = () => ({ l: 0, r: 0, u: 0, d: 0, uE: 0, dashF: 0, dashB: 0, P: 0, HP: 0, LK: 0, K: 0, D: 0, T: 0, Q: 0, RC: 0, S: 0, X: 0, A: 0, B: 0, C: 0, PRe: 0, SP: 0, PR: 0, AS: 0, move: null, lane: 0 });
  const tokN = w => T().attackTokens + T().diff.tok[w.diff == null ? 1 : w.diff];
  const attackers = w => w.en.filter(e => e.alive && e.ai && e.ai.st === 'attack').length;
  function target(w, e) { // 生きているプレイヤーのうち近い方（同じラインを少し優先）
    let best = null, bd = 1e9;
    for (const p of w.pl) { if (!p.alive || p.down) continue; const d = Math.abs(p.f.x - e.f.x) + (p.lane === e.lane ? 0 : 1.2); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  function think(w, e, MV) {
    const inp = blank(), D = BELT.ENEMIES[e.kind], f = e.f, ai = e.ai, tg = target(w, e); ai.t++;
    if (!tg) { ai.st = 'idle'; return inp; }
    ai.tgt = tg.id;
    const tf = tg.f, dx = tf.x - f.x, adx = Math.abs(dx), dir = dx >= 0 ? 1 : -1, fw = dir > 0 ? 'r' : 'l', bk = dir > 0 ? 'l' : 'r';
    const busy = !f.free() || !f.grounded;
    if (ai.cool > 0) ai.cool--;
    // ラインを合わせる（攻撃中は動かない）。少し待ってから回り込む
    if (tg.lane !== e.lane && !e.lm && ai.st !== 'attack' && !busy) { ai.laneT = (ai.laneT || 0) + 1; if (ai.laneT > 18 + (e.slot % 3) * 6 && adx < 4.5) { inp.lane = tg.lane > e.lane ? 1 : -1; ai.laneT = 0; } }
    else ai.laneT = 0;
    const same = tg.lane === e.lane;
    // 相手の攻撃が近いときはガード（攻撃を見るたびに一度だけ決める）
    const sp = tf.state === 'attack' && tf.atk && tf.atk.def && tf.atk.def.sp, A = T().ai; // 必殺には身構えが固くなる
    if (tf.state === 'attack' && tf.atk && tf.atk.f === 1) ai.guard = R(w) < (D.guardRate != null ? D.guardRate : D.ai === 'boss' ? .25 : .35) * (sp ? A.spGuardMul : 1); // guardRate：盾持ちなどガードが固い敵
    // 必殺を外して硬直しているところへは反撃する（硬直に入った瞬間に一度だけ決める）
    if (sp && !tf.atk.contact && same && adx < 1.7 && ai.st !== 'attack' && !(!f.free() || !f.grounded) && ai.cool <= A.punishCool && tf.atk.f === Math.max(...tf.atk.def.hits.map(h => h.st + h.act)) + 2 && R(w) < A.punishP && attackers(w) < tokN(w)) { ai.guard = false; ai.st = 'attack'; ai.k = 0; ai.t = 0; ai.plan = null; }
    if (tf.state !== 'attack') ai.guard = false;
    if (ai.guard && adx < 1.4 && same && ai.st !== 'attack') { inp[bk] = 1; return inp; }
    switch (ai.st) {
      case 'enter': inp[fw] = 1; if (e.entered) { ai.st = 'approach'; ai.cool = 20 + BELT.rndInt(w, 30); } break;
      case 'idle': ai.st = 'approach'; break;
      case 'approach': {
        if (D.ai === 'thrower') {
          const corner = dir > 0 ? f.x < BELT.sim.arena(w)[0] + .2 : f.x > BELT.sim.arena(w)[1] - .2; // 下がれない（画面の端）
          if (same && adx < 1.0 && (corner || ai.t > 90) && ai.cool <= 0 && attackers(w) < tokN(w)) { ai.st = 'attack'; ai.k = 0; ai.t = 0; ai.plan = 'jab'; break; } // 詰められたら大振りで追い払って離れる
          if (adx < D.keep[0]) inp[bk] = 1; else if (adx > D.keep[1]) inp[fw] = 1;
          if (same && adx >= D.keep[0] - .4 && adx <= D.range && ai.cool <= 0 && attackers(w) < tokN(w)) { ai.st = 'attack'; ai.k = 0; ai.t = 0; ai.plan = null; }
          break;
        }
        // 落ちている武器を拾いに行く（相手が近くにいないとき）
        if (D.pick && !e.hold && !busy && adx > 1.4 && e.slot % 2 === 0) { /* 拾うのは半分の敵だけ */ const it = w.items.find(i => i.lane === e.lane && D.pick.includes(BELT.ITEMS[i.kind].kind) && Math.abs(i.x - f.x) < 1.4);
          if (it) { const d2 = it.x - f.x; if (Math.abs(d2) < .35) inp.pickId = it.id; else inp[d2 > 0 ? 'r' : 'l'] = 1; break; } }
        const tok = attackers(w) < tokN(w);
        const rng = e.hold ? Math.max(D.range, .95) : D.range, want = tok ? rng : 1.7; // 武器を持つと少し遠くから // 攻撃の順番待ちは少し離れて待つ
        if (adx > want + .1) inp[fw] = 1; else if (!tok && adx < want - .3) inp[bk] = 1;
        if (D.ai === 'charger' && same && adx > 1.6 && adx < 4.5 && ai.cool <= 0 && tok && R(w) < .04) { ai.st = 'attack'; ai.k = 0; ai.t = 0; ai.plan = 'rush'; break; }
        if (D.ai === 'boss' && same && adx > 1.8 && adx < 4.2 && ai.cool <= 0 && tok && R(w) < .03) { ai.st = 'attack'; ai.k = 0; ai.t = 0; ai.plan = 'rush'; break; }
        if (D.ai === 'boss' && e.f.hp < e.hpMax * .5 && ai.cool <= 0 && tok && adx > 2.2 && (ai.hurlT || 0) <= 0) { ai.st = 'attack'; ai.k = 0; ai.t = 0; ai.plan = 'hurl'; break; }
        if (e.rage && adx < T().rage.quakeRange && ai.cool <= 0 && tok && R(w) < T().rage.quakeP) { ai.st = 'attack'; ai.k = 0; ai.t = 0; ai.plan = 'quake'; break; }
        if (same && adx <= rng + (e.hold ? .12 : .05) && ai.cool <= 0 && tok) { ai.st = 'attack'; ai.k = 0; ai.t = 0; ai.plan = null; }
        break;
      }
      case 'attack': {
        if (ai.t === 1) {
          if (e.hold && BELT.ITEMS[e.hold.kind].move && (!ai.plan || ai.plan === 'small')) inp.move = MV[BELT.ITEMS[e.hold.kind].move + '_e']; // 拾った武器で殴る（長く振りかぶる）
          else if (D.grabRate && !ai.plan && adx < .95 * e.scale && !w.en.some(o => o !== e && o.alive && (o.grab || (o.f.atk && o.f.atk.def.grab))) && R(w) < D.grabRate) inp.move = MV.e_grab; // 掴み（同時に掴むのは1体だけ）
          else if (D.small && (D.ai === 'thrower' ? ai.plan === 'jab' : !ai.plan) && R(w) < D.smallRate) { ai.plan = 'small'; inp.move = MV[D.small[0]]; } // たまに小技
          else if (ai.plan === 'jab') inp.move = MV.e_swing;
          else if (D.ai === 'thrower') inp.move = MV[D.moves[0]];
          else if (ai.plan === 'rush') inp.move = D.ai === 'charger' ? MV.e_charge : MV.b_rush;
          else if (ai.plan === 'quake') inp.move = MV.b_quake;
          else if (ai.plan === 'hurl') { inp.move = MV[D.hurl]; ai.hurlT = 240; }
          else inp.move = MV[D.moves[D.ai === 'boss' ? BELT.rndInt(w, 2) + 1 : 0]];
        } else if (f.state === 'attack' && f.atk && f.atk.contact && D.ai === 'brawler' && ai.plan === 'small' && ai.k < D.small.length - 1 && f.atk.f >= f.atk.def.hits[0].st + f.atk.def.hits[0].act) {
          ai.k++; inp.move = MV[D.small[ai.k]]; // 当たったら続けて（チンピラの連携）
        } else if (ai.t > 6 && !busy) { ai.st = 'retreat'; ai.t = 0; ai.cool = D.cool[0] + BELT.rndInt(w, D.cool[1] - D.cool[0]); if (e.rage) ai.cool = Math.round(ai.cool * T().rage.cool); }
        break;
      }
      case 'retreat': if (ai.t < 18 + (e.slot % 2) * 10) inp[bk] = 1; else ai.st = 'approach'; break;
    }
    if (ai.hurlT > 0) ai.hurlT--;
    // 下がる入力はそのままだとガードになる（格闘の芯）。ガードすると決めたとき以外、相手の攻撃中は下がらない
    if (!ai.guard && tf.state === 'attack' && adx < 1.8) inp[bk] = 0;
    return inp;
  }
  return { think, blank, target };
})();
