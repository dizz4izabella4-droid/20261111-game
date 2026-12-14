/* 方式：案1 横視点・3ライン。ベルト共通の層は、この部品の関数だけを呼ぶ（中身は知らない）。DESIGN 5 章
   差し替える部品：camera（見た目）、move（奥行きの動き）、canHit（当たる条件）、ほかにラインに関わるもの */
window.BELT = window.BELT || {};
BELT.METHODS = BELT.METHODS || {};
BELT.METHODS.lane3 = (function () {
  const T = () => BELT.TUNING, G = () => BELT.geom;
  const LANES = 3;
  // 表示の z（ライン移動中は間をつなぐ）。見た目だけ
  function z(e) {
    const L = T().laneZ;
    if (e.lm) { const k = Math.min(1, e.lm.t / e.lm.n); return L[e.lm.from] + (L[e.lm.to] - L[e.lm.from]) * (k * k * (3 - 2 * k)); }
    return L[e.lane];
  }
  const crowd = (w, lane, except) => w.en.filter(e => e.alive && e !== except && (e.lane === lane || (e.lm && e.lm.to === lane))).length;
  // ライン移動を始める（dir：−1 奥・＋1 手前）。端より外へは動かない。敵は1ラインの人数に上限
  function move(w, e, dir, n) {
    if (!dir || e.lm) return false; const to = e.lane + dir; if (to < 0 || to >= LANES) return false;
    if (e.team === 1 && crowd(w, to, e) >= T().laneCap) return false;
    e.lm = { from: e.lane, to, t: 0, n: n || T().laneMoveF }; return true;
  }
  function stepMove(e) { // 半分で所属ラインが移る
    if (!e.lm) return; e.lm.t++; if (e.lm.t * 2 >= e.lm.n) e.lane = e.lm.to; if (e.lm.t >= e.lm.n) e.lm = null;
  }
  // ライン飛ばし：dir があればその向き、なければ外側→中央の順
  function knock(w, e, dir) {
    if (e.lm) return; let to = e.lane + (dir || 0);
    if (!dir) to = e.lane === 1 ? (BELT.rnd(w) < .5 ? 0 : 2) : 1;
    to = Math.max(0, Math.min(LANES - 1, to)); if (to === e.lane) return;
    e.lm = { from: e.lane, to, t: 0, n: T().laneKnockF, knock: true };
  }
  // 当たる条件：同じライン（全ラインの技・大型の技は例外）で、攻撃判定とやられ判定が重なる
  function canHit(att, h, def) {
    if (!(h.allLanes || att.big || att.lane === def.lane)) return false;
    return G().overlap(G().atk(att, h), G().hurt(def));
  }
  function canHitProp(att, h, p) { // 壊せる物：同じライン（天井の物は全ライン）
    const P = BELT.PROPS[p.kind]; if (!(P.hitAll || h.allLanes || att.big || att.lane === p.lane)) return false;
    return G().overlap(G().atk(att, h), G().propBox(p));
  }
  const sameLane = (a, b) => a.lane === b.lane;
  const projHits = (q, e) => q.lane === e.lane; // 投げた物はラインをまっすぐ飛ぶ
  const pushPair = (a, b) => a.lane === b.lane && !a.lm && !b.lm; // 押し合いは同じラインだけ
  // カメラ：横から固定、少し見下ろす。cx はゲームの状態（スクロール位置）、ここは見た目の位置だけ
  function camera(cam, cx, w, view) {
    const t = T(), p = t.camPitch * Math.PI / 180, d = t.camDist, mid = t.laneZ[1];
    const tx = cx, ty = t.camH;
    view.cx = view.cx == null ? tx : view.cx + (tx - view.cx) * Math.min(1, t.camFollow * 2);
    cam.position.set(view.cx, ty + Math.sin(p) * d, mid + Math.cos(p) * d);
    cam.lookAt(view.cx, ty, mid);
  }
  return { id: 'lane3', LANES, z, move, stepMove, knock, canHit, canHitProp, sameLane, projHits, pushPair, camera, crowd };
})();
