/* 判定の箱（横から見た平面）。攻撃判定は技データ、やられ判定は状態ごとの表（tuning.hurt）。モデルの形は使わない */
window.BELT = window.BELT || {};
BELT.geom = (function () {
  const C = () => window.CF_CORE, T = () => BELT.TUNING;
  const toW = (e, b, base) => { const f = e.f, s = e.scale || 1, BR = C().BODY; const a = f.x + f.facing * b[0] * BR * s, c = f.x + f.facing * b[1] * BR * s; return [Math.min(a, c), Math.max(a, c), base + b[2] * BR * s, base + b[3] * BR * s]; };
  // 吹き飛んで（ダウン扱いで）浮いている敵：ベルトでは追い打ちできる（ボスは除く）
  const juggleDown = e => e.team === 1 && !e.boss && e.f.state === 'down' && e.f.y > .15 && !(e.f.inv > 0);
  // やられ判定（null なら当たらない）
  function hurt(e) {
    const f = e.f; if ((['down', 'ko', 'getup', 'thrown'].includes(f.state) && !juggleDown(e)) || e.gone) return null;
    const H = T().hurt, b = e.lm ? H.lane : f.y > .08 ? H.air : f.crouch ? H.crouch : H.stand;
    return toW(e, b, f.y);
  }
  // 攻撃判定：box（体格比）があればそれ、なければ G と同じリーチ（足元から −0.1〜reach＋0.18 m）と段の高さ
  function atk(e, h) {
    const f = e.f, BR = C().BODY, s = e.scale || 1;
    if (h.box) return toW(e, h.box, f.y);
    const y = T().atkY[h.h] || T().atkY.mid, x0 = -.1 / BR, x1 = (h.reach + .18 + T().reachAdj) / BR; // やられ判定に幅があるぶん、届く距離を G と同じくらいに戻す
    return toW(e, [x0, x1, y[0], y[1]], f.y);
  }
  const overlap = (a, b) => a && b && a[0] <= b[1] && a[1] >= b[0] && a[2] <= b[3] && a[3] >= b[2];
  const propBox = (p) => { const P = BELT.PROPS[p.kind]; return [p.x - P.w / 2, p.x + P.w / 2, P.y0, P.y1]; };
  return { juggleDown, hurt, atk, overlap, propBox };
})();
