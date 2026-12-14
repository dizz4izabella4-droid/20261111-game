/* 試合ごとの種から作る乱数（mulberry32）。状態は 32bit の整数1つ（world.rng）。Math.random は進行に使わない */
window.BELT = window.BELT || {};
BELT.rnd = function (w) { // 0 以上 1 未満
  let t = (w.rng = (w.rng + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
BELT.rndInt = (w, n) => Math.floor(BELT.rnd(w) * n);
BELT.rndRange = (w, a, b) => a + (b - a) * BELT.rnd(w);
/* 状態のハッシュ（FNV-1a）。数値は 64bit のまま、文字はそのまま */
BELT.Hash = class {
  constructor() { this.h = 0x811c9dc5 | 0; this.f = new Float64Array(1); this.u = new Uint32Array(this.f.buffer); }
  n(v) { if (typeof v === 'boolean') v = v ? 1 : 0; if (typeof v !== 'number') v = v == null ? -7777 : NaN; this.f[0] = v; this.u32(this.u[0]); this.u32(this.u[1]); return this; }
  s(v) { v = String(v); for (let i = 0; i < v.length; i++) this.u32(v.charCodeAt(i)); this.u32(0xffff); return this; }
  u32(x) { for (let k = 0; k < 4; k++) { this.h ^= (x >>> (k * 8)) & 255; this.h = Math.imul(this.h, 16777619); } }
  get hex() { return (this.h >>> 0).toString(16).padStart(8, '0'); }
};
