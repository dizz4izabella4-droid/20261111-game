/* ダンジョンを種から作る：手作りの部屋（data/rooms.js）を升目に並べ、通路でつなぐ。乱数は world の rng だけ（状態だけで決まる）
   結果：dg = { W, H, tiles（1＝壁 0＝床）, roomAt（マスごとの部屋の番号、−1 は通路・壁）, rooms[], spawns, props, items, stairs } */
window.DIA = window.DIA || {};
DIA.dungeon = (function () {
  const T = () => DIA.TUNING, R = BELT.rnd, RI = BELT.rndInt;
  function generate(w, depth) {
    const t = T(), GW = t.gridW, GH = t.gridH, CE = t.cell, W = GW * CE, H = GH * CE;
    const n = Math.min(GW * GH, t.roomsMin + RI(w, t.roomsMax - t.roomsMin + 1));
    // 1本道（ランダムな歩き）。行き止まりなら最初からやり直す
    let path = null;
    for (let tries = 0; tries < 60 && !path; tries++) {
      const p = [[RI(w, GW), RI(w, GH)]], used = new Set([p[0].join()]);
      while (p.length < n) {
        const [cx, cy] = p[p.length - 1], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [cx + a, cy + b]).filter(([x, y]) => x >= 0 && y >= 0 && x < GW && y < GH && !used.has(x + ',' + y));
        if (!nb.length) break; const c = nb[RI(w, nb.length)]; p.push(c); used.add(c.join());
      }
      if (p.length >= Math.min(n, 4)) path = p;
    }
    // 脇の部屋（1本道の途中から1〜2つ）
    const cells = path.map((c, i) => ({ c, kind: i === 0 ? 'start' : i === path.length - 1 ? 'boss' : null, from: i ? i - 1 : -1 }));
    const used = new Set(path.map(c => c.join()));
    const side = 1 + RI(w, 2);
    for (let k = 0; k < side; k++) {
      const cand = []; cells.forEach((r, i) => { if (r.kind === 'boss') return; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = r.c[0] + a, y = r.c[1] + b; if (x >= 0 && y >= 0 && x < GW && y < GH && !used.has(x + ',' + y)) cand.push([[x, y], i]); } });
      if (!cand.length) break; const [c, i] = cand[RI(w, cand.length)]; used.add(c.join()); cells.push({ c, kind: null, from: i, side: true });
    }
    const pool = DIA.ROOM_POOL, sp = DIA.SPECIAL_POOL;
    for (const r of cells) if (!r.kind) r.kind = r.side && R(w) < t.specialRate ? sp[RI(w, sp.length)] : depth > 1 && R(w) < t.pathSpecial ? ['challenge', 'arena'][RI(w, 2)] : pool[RI(w, pool.length)];
    // 升目にマスを敷く
    const tiles = new Uint8Array(W * H).fill(1), roomAt = new Int16Array(W * H).fill(-1);
    const rooms = [], spawns = [], props = [], items = []; let stairs = null;
    cells.forEach((r, ri) => {
      const D = DIA.ROOMS[r.kind], m = D.map, rh = m.length, rw = m[0].length;
      const x0 = r.c[0] * CE + Math.floor((CE - rw) / 2), y0 = r.c[1] * CE + Math.floor((CE - rh) / 2);
      const room = { id: ri, kind: r.kind, look: D.look, boss: !!D.boss, special: D.special || null, x0, y0, w: rw, h: rh, cx: x0 + (rw >> 1), cy: y0 + (rh >> 1), active: false, cleared: false, from: r.from };
      rooms.push(room);
      for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) {
        const ch = m[j][i], k = (y0 + j) * W + x0 + i; tiles[k] = ch === '#' ? 1 : 0; roomAt[k] = ri;
        const px = (x0 + i + .5) * t.tile, pz = (y0 + j + .5) * t.tile;
        if (ch === 'e') spawns.push({ room: ri, px, pz });
        if (ch === 'c') props.push({ room: ri, kind: 'crate', px, pz, mimic: depth >= t.mimicMinDepth && ((x0 + i) * 31 + (y0 + j) * 17 + depth * 5) % 100 < t.mimicRate }); // 2階から、一部の箱はミミック（乱数は使わない）
        if (ch === 'g') props.push({ room: ri, kind: 'glass', px, pz });
        if (ch === 'b') props.push({ room: ri, kind: 'barrel', px, pz }); // 爆発樽（ソフィア 2026-12-05）
        if (ch === 'p' && depth >= t.poisonMinDepth) props.push({ room: ri, kind: 'poison', px, pz }); // 毒の沼（3階から）
        if (ch === 'a') props.push({ room: ri, kind: 'altar', px, pz }); // 血の祭壇
        if (ch === 't' && depth >= t.trapMinDepth) props.push({ room: ri, kind: 'spike', px, pz, ph: ((x0 + i) * 7 + (y0 + j) * 13) % t.trapCycle }); // トゲ床（乱数は使わない。位相はマスの位置から）
        if (ch === 'h') items.push({ room: ri, kind: 'heal', heal: 'donut', px, pz });
        if (ch === 's') stairs = { room: ri, px, pz, open: false };
      }
    });
    // 通路：つながる2部屋の真ん中の行・列を、部屋の外だけ掘る
    for (const r of rooms) {
      if (r.from < 0) continue; const a = r, b = rooms[r.from];
      if (a.cy === b.cy || Math.abs(cells[a.id].c[1] - cells[b.id].c[1]) === 0) { // 横どうし
        const y = Math.round((a.cy + b.cy) / 2), xa = Math.min(a.cx, b.cx), xb = Math.max(a.cx, b.cx);
        for (let x = xa; x <= xb; x++) dig(x, y);
        for (const q of [a, b]) for (let yy = Math.min(y, q.cy); yy <= Math.max(y, q.cy); yy++) dig(q.cx, yy);
      } else { // 縦どうし
        const x = Math.round((a.cx + b.cx) / 2), ya = Math.min(a.cy, b.cy), yb = Math.max(a.cy, b.cy);
        for (let y = ya; y <= yb; y++) dig(x, y);
        for (const q of [a, b]) for (let xx = Math.min(x, q.cx); xx <= Math.max(x, q.cx); xx++) dig(xx, q.cy);
      }
    }
    function dig(x, y) { const k = y * W + x; if (roomAt[k] < 0) tiles[k] = 0; }
    // 証拠：1本道の途中の部屋（スタート・ボス以外）の空いた床に、ガラスケースを1つ
    const mids = rooms.filter(r => !r.boss && r.id !== 0);
    if (mids.length) { const r = mids[RI(w, mids.length)], m = DIA.ROOMS[r.kind].map, free = [];
      for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) if (m[j][i] === '.' && j !== (r.h >> 1) && i !== (r.w >> 1)) free.push([i, j]);
      if (free.length) { const [i, j] = free[RI(w, free.length)]; props.push({ room: r.id, kind: 'glass', clue: 1, px: (r.x0 + i + .5) * t.tile, pz: (r.y0 + j + .5) * t.tile }); } }
    const st = rooms[0];
    return { W, H, tiles, roomAt, rooms, spawns, props, items, stairs, depth, start: { px: (st.cx + .5) * t.tile, pz: (st.cy + 1.5) * t.tile } };
  }
  const roomOf = (w, x, z) => { const t = T().tile, i = Math.floor(x / t), j = Math.floor(z / t), D = w.dg; if (i < 0 || j < 0 || i >= D.W || j >= D.H) return -1; return D.roomAt[j * D.W + i]; };
  return { generate, roomOf };
})();
