/* ===== ステージ：事件現場（軽量版） =====
   以前は crime-scene の部屋づくり（本棚の本・家具・法線マップ・埃・影つきの灯り数個）をそのまま流用していたが、重いので作り直した。
   描画は十数個の箱と板だけ。材質は Lambert（光の計算が軽い）、影を落とすのは格闘家だけ、影を出す灯りは1つ。 */
const ROOM = new THREE.Group(); S.add(ROOM); // 対戦の部屋。ベルトスクロールのときは隠す（明かりは共用）
const L = c => new THREE.MeshLambertMaterial({ color: c });
function box(w, h, d, mat, x, y, z, p) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); (p || ROOM).add(m); return m; }
function tex(n, rx, ry) { const t = new THREE.TextureLoader().load(TX[n]); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy()); return t; }
const LT = (n, rx, ry, c) => new THREE.MeshLambertMaterial({ map: tex(n, rx, ry), color: c });

// 床・壁（テクスチャ1枚ずつ。法線マップなし）
const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 12), LT('floor', 10, 7.7, 0xb59a82)); // 幅15m（ステージ幅 13.5m＋端） // 縦画面でカメラが引いても床が切れないよう手前に長く
floor.rotation.x = -Math.PI / 2; floor.position.z = 2.5; ROOM.add(floor);
const wallM = LT('wallpaper', 6.25, 1.3, 0x9aa08e), wallS = LT('wallpaper', 2.9, 1.3, 0x9aa08e);
// 横の壁はキャラが止まる位置（画面端）に置く：内側の面が中心から 6.0m（ステージ幅 7.50×1.60m の半分）。以前は 7.5m で、端に追い詰めても壁が見えなかった（2026-12-04）
const WALL_X = 6.0;
box(15, 3.2, .2, wallM, 0, 1.6, -3.5); box(.2, 3.2, 7, wallS, WALL_X + .1, 1.6, 0); box(.2, 3.2, 7, wallS, -WALL_X - .1, 1.6, 0);
box(15, .2, 7, L(0x6a6a68), 0, 3.2, 0);                       // 天井
const wn = LT('wainscot', 12.5, .7, 0xb0a090), wnS = LT('wainscot', 5.8, .7, 0xb0a090);                                       // 腰板
box(15, .85, .04, wn, 0, .425, -3.38); box(.04, .85, 7, wnS, WALL_X - .02, .425, 0); box(.04, .85, 7, wnS, -WALL_X + .02, .425, 0);
// 窓（光る板1枚）
box(.06, 1.5, 1.8, new THREE.MeshBasicMaterial({ color: 0x9fb8e8 }), -WALL_X + .04, 1.7, -.2);
// 机・本棚（色の箱だけ）
box(2.2, .06, .9, L(0x24160c), 1.2, .8, -2.75); box(2.2, .5, .85, L(0x1a1008), 1.2, .45, -2.75);
{ const k = document.createElement('canvas'); k.width = 256; k.height = 256; const g = k.getContext('2d'); g.fillStyle = '#4a3a2c'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) { let x = 6; while (x < 250) { const w = 6 + Math.random() * 8, h = 34 + Math.random() * 18; g.fillStyle = `hsl(${Math.random() * 360},30%,${22 + Math.random() * 14}%)`; g.fillRect(x, r * 64 + 60 - h, w, h); x += w + 1; } g.fillStyle = '#2a1e14'; g.fillRect(0, r * 64 + 60, 256, 4); }
  const t = new THREE.CanvasTexture(k); t.encoding = THREE.sRGBEncoding;
  box(2.6, 2.4, .35, [L(0x4a3a2c), L(0x4a3a2c), L(0x4a3a2c), L(0x4a3a2c), new THREE.MeshLambertMaterial({ map: t }), L(0x4a3a2c)], -2.6, 1.2, -3.3); }
// 遺体の位置を示すチョーク線
{ const chalk = new THREE.LineBasicMaterial({ color: 0xe8e6df }), BX = -.2, BZ = .6, BR = -.25, c = Math.cos(BR), s = Math.sin(BR);
  const part = (pts, dx, dz) => { const ox = BX + dx * c - dz * s, oz = BZ + dx * s + dz * c; ROOM.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(ox + p[0] * c - p[1] * s, .014, oz + p[0] * s + p[1] * c))), chalk)); };
  const rect = (l, w) => [[0, -w / 2], [l, -w / 2], [l, w / 2], [0, w / 2]], circ = r => Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * 6.283) * r, Math.sin(i / 16 * 6.283) * r]);
  part(circ(.12), -.15, 0); part(rect(.62, .44), 0, 0); part(rect(.95, .15), .62, -.12); part(rect(.98, .15), .62, .14);
  part([[0, 0], [.45, -.1], [.55, -.28], [.45, -.3], [.28, -.18], [0, -.12]], .05, -.2); part(rect(.6, .12), .05, .34); }
// 床の染み（暗い円2つ）
{ const m = new THREE.MeshBasicMaterial({ color: 0x1a0406, transparent: true, opacity: .75, depthWrite: false });
  [[-.55, .78, .3, 1.3, .9], [-.9, .6, .12, 1, 1]].forEach(([x, z, r, sx, sz]) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 20), m); o.rotation.x = -Math.PI / 2; o.scale.set(sx, sz, 1); o.position.set(x, .016, z); ROOM.add(o); }); }

/* ---------- 明かり ---------- */
S.fog = null; S.background = new THREE.Color(0x2a241e);
// 映り込み（環境マップ）・影は使わない（方針書 4-1）。その分、半球光を強めにする
S.add(new THREE.HemisphereLight(0xfff3e4, 0x5c4838, 1.9));
S.add(new THREE.AmbientLight(0xffffff, .35));
{ const fill = new THREE.DirectionalLight(0xfff0e0, .9); fill.position.set(-2, 2.5, 8); S.add(fill); } // 正面からの補助光（影なし）。以前の灯り数個の代わり
const key = new THREE.DirectionalLight(0xfff8f0, 1.4); key.position.set(1.2, 4.6, .75 + 4.2); key.target.position.set(0, 0, .75 - .4);
key.castShadow = false; S.add(key, key.target);
