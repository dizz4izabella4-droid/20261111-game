/* 敵の行動：状態だけで決まる関数（乱数は world.rng だけ）。気づく→近づく→攻撃（連携）→離れる
   返すもの：inp（格闘の入力。自分の向き基準：r＝前・l＝後ろ＝ガード）、move（直接出す技）、turn（向きたい角度）、strafe（横へ回る ±1）、away（ガードせずに下がる）、tgt
   1対多：同時に攻撃してくるのは attackTokens 体まで。順番待ちの敵は少し離れて回り込む */
window.DIA = window.DIA || {};
DIA.ai = (function () {
  const R = BELT.rnd, T = () => DIA.TUNING;
  const blank = () => ({ l: 0, r: 0, u: 0, d: 0, uE: 0, dashF: 0, dashB: 0, P: 0, HP: 0, LK: 0, K: 0, D: 0, T: 0, Q: 0, RC: 0, S: 0, X: 0, A: 0, B: 0, C: 0, PRe: 0, SP: 0, PR: 0, AS: 0 });
  const attackers = w => w.en.filter(e => e.alive && e.ai && e.ai.st === 'attack' && !['ko', 'down', 'hit', 'getup'].includes(e.f.state)).length; // 倒れた・食らっている敵は数えない
  function think(w, e, MV) {
    const out = { inp: blank(), move: null, turn: null, strafe: 0, away: 0, tgt: null }, inp = out.inp;
    const D = DIA.ENEMIES[e.kind], f = e.f, ai = e.ai; ai.t++;
    let p = null, near = 1e9; for (const q of w.pl) { if (!q.alive || q.down) continue; const v = Math.hypot(q.px - e.px, q.pz - e.pz); if (v < near) { near = v; p = q; } } // 近いほうのプレイヤーを狙う
    if (!p || !p.alive || p.down) { ai.st = 'idle'; return out; }
    const dx = p.px - e.px, dz = p.pz - e.pz, d = Math.hypot(dx, dz) - T().bodyR * ((e.scale || 1) - 1), toP = Math.atan2(dz, dx);
    if (!ai.seen) { if (d < T().aggroR || w.pl.some(q => q.room === e.room)) ai.seen = true; else return out; }
    out.tgt = p; out.turn = toP;
    const busy = !f.free() || !f.grounded, tf = p.f;
    if (ai.cool > 0) ai.cool--;
    // 相手の攻撃を見たら、一度だけガードするか決める
    if (tf.state === 'attack' && tf.atk && tf.atk.f === 1) ai.guard = R(w) < (e.elite ? Math.max(D.guard, T().eliteGuard) : D.guard) && d < 1.8;
    if (tf.state !== 'attack') ai.guard = false;
    if (ai.guard && ai.st !== 'attack') { inp.l = 1; if (tf.atk && tf.atk.def.hits[0] && tf.atk.def.hits[0].h === 'low') inp.d = 1; return out; }
    switch (ai.st) {
      case 'idle': ai.st = 'approach'; break;
      case 'approach': {
        const piled = (tf.state === 'hit' || tf.state === 'down' || tf.state === 'getup' || tf.inv > 0) && p.hurtBy !== e.id; // ほかの敵に殴られている相手には重ねない
        const tok = !piled && attackers(w) < (w.np > 1 ? T().coopTokens : T().attackTokens), want = tok ? D.range : 1.8;
        const rush = D.rush || (D.boss ? 'b_rush' : null), ri = rush ? D.moves.findIndex(m => m[0] === rush) : -1; // 離れた所から突っ込む技
        if (d > want + .1) { inp.r = 1; if (d > 4 && D.boss && (ai.t & 31) === 0) inp.dashF = 1; }
        else if (!tok && d < want - .4) out.away = 1; // 順番待ちはガードせずに下がる（殴れば当たる）
        if (!tok && d < 2.6) out.strafe = e.slot % 2 ? 1 : -1; // 順番待ちは回り込む
        if (d <= D.range + .05 && ai.cool <= 0 && tok && !busy) {
          ai.st = 'attack'; ai.t = 0; ai.k = 0; ai.c = BELT.rndInt(w, D.moves.length);
          if (ri >= 0 && d > 1.6) ai.c = ri;
        } else if (ri >= 0 && tok && ai.cool <= 0 && d > 1.8 && d < 3.6 && R(w) < (D.boss ? .02 : .03)) { ai.st = 'attack'; ai.t = 0; ai.k = 0; ai.c = ri; }
        break;
      }
      case 'attack': {
        const combo = D.moves[ai.c] || D.moves[0];
        if (ai.t === 1) {
          if (D.throwRate && d < .75 && R(w) < D.throwRate) { inp.r = 1; inp.T = 1; }
          else out.move = MV[combo[0]];
        } else if (f.state === 'attack' && f.atk && f.atk.contact && ai.k < combo.length - 1 && f.atk.f >= f.atk.def.hits[0].st + f.atk.def.hits[0].act) {
          ai.k++; out.move = MV[combo[ai.k]]; // 当たったら連携の続き
        } else if (ai.t > 6 && !busy) { ai.st = 'retreat'; ai.t = 0; ai.cool = D.cool[0] + BELT.rndInt(w, D.cool[1] - D.cool[0]); }
        break;
      }
      case 'retreat': if (ai.t < 16 + (e.slot % 2) * 10) out.away = 1; else ai.st = 'approach'; break; // 格闘の芯で後ろへ歩くとガードになるので、床の上で下がるだけ
    }
    // 下がる入力はそのままだとガードになる（格闘の芯）。ガードと決めたとき以外、相手の攻撃中は下がらない
    if (!ai.guard && tf.state === 'attack' && d < 1.8) inp.l = 0;
    return out;
  }
  return { think, blank };
})();
