/* 方式：見下ろし・自由移動（DESIGN の「案2」）。床は x・z の2次元、格闘の芯は1次元（x と向き ±1）
   芯を呼ぶときは、自分の向き（ang）の線の上で「局所的な1次元」に直す（common/sim.js の local）。ここは2次元の決まりだけ：
   当たる条件（帯・扇形）、押し合い（円どうし）、壁（マスの升目）、カメラ（見た目） */
window.DIA = window.DIA || {};
DIA.METHODS = DIA.METHODS || {};
DIA.METHODS.top = (function () {
  const T = () => DIA.TUNING, C = () => window.CF_CORE;
  const axis = e => [Math.cos(e.ang), Math.sin(e.ang)];
  // b から見た a の位置を、b の向きの線に直す：[前, 横]
  function rel(a, b) { const dx = b.px - a.px, dz = b.pz - a.pz, c = Math.cos(a.ang), s = Math.sin(a.ang); return [dx * c + dz * s, -dx * s + dz * c]; }
  // 攻撃が床の上で届くか（高さは格闘の heightOk と、空中の差で別に見る）
  function reachOk(att, h, px, pz, r) {
    const t = T(), sc = att.scale || 1, dx = px - att.px, dz = pz - att.pz, c = Math.cos(att.ang), s = Math.sin(att.ang), fw = dx * c + dz * s, sd = -dx * s + dz * c;
    const pl = att.team === 0, reach = ((h.reach != null ? h.reach : (h.box ? h.box[1] * C().BODY : .8)) + .18 + t.reachAdj + (pl ? t.playerReach : 0)) * sc;
    if (h.arc) { const d = Math.hypot(dx, dz) - r; if (d > reach) return false; if (h.arc >= 360) return true; return Math.abs(Math.atan2(sd, fw)) <= h.arc / 2 * Math.PI / 180 + Math.atan2(r, Math.max(.1, Math.hypot(dx, dz))); }
    return fw >= -.1 && fw - r * .5 <= reach && Math.abs(sd) <= (pl ? t.playerWidth : t.defaultWidth) * sc + r;
  }
  function canHit(att, h, def) {
    if (!reachOk(att, h, def.px, def.pz, T().hurtR * (def.scale || 1))) return false;
    return C().heightOk(h.h, def.f, att.f.y);
  }
  const canHitProp = (att, h, p) => reachOk(att, h, p.px, p.pz, .45);

  /* ---------- 壁（マスの升目。1＝壁） ---------- */
  function solid(w, x, z) { const D = w.dg, t = T().tile, i = Math.floor(x / t), j = Math.floor(z / t); if (i < 0 || j < 0 || i >= D.W || j >= D.H) return true; return D.tiles[j * D.W + i] === 1; }
  function blocked(w, x, z, r) { return solid(w, x - r, z - r) || solid(w, x + r, z - r) || solid(w, x - r, z + r) || solid(w, x + r, z + r); }
  // 動く：x と z を別々に試して、壁に沿って滑る
  function moveTo(w, e, nx, nz) {
    const r = T().bodyR * (e.scale || 1);
    if (!blocked(w, nx, e.pz, r)) e.px = nx; else e.wallHit = 1;
    if (!blocked(w, e.px, nz, r)) e.pz = nz; else e.wallHit = 1;
  }
  // 押し合い（円どうし）
  function pushPair(a, b) {
    const dx = b.px - a.px, dz = b.pz - a.pz, d = Math.hypot(dx, dz), minD = T().bodyR * ((a.scale || 1) + (b.scale || 1)) * .95;
    if (d >= minD || Math.abs(a.f.y - b.f.y) > .9) return null;
    const k = (minD - d) / 2, ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0; return [ux * k, uz * k];
  }
  // カメラ：斜め見下ろしで追う（見た目だけ）
  function camera(cam, w, view, pi) {
    const t = T(), p = w.pl[pi || 0], pt = t.camPitch * Math.PI / 180, d = t.camDist;
    const tx = p.px + Math.cos(p.ang) * t.camAhead, tz = p.pz + Math.sin(p.ang) * t.camAhead;
    if (view.cx == null) { view.cx = tx; view.cz = tz; } else { view.cx += (tx - view.cx) * t.camFollow; view.cz += (tz - view.cz) * t.camFollow; }
    cam.position.set(view.cx, .9 + Math.sin(pt) * d, view.cz + Math.cos(pt) * d);
    cam.lookAt(view.cx, .9, view.cz);
  }
  return { id: 'top', axis, rel, reachOk, canHit, canHitProp, solid, blocked, moveTo, pushPair, camera };
})();
