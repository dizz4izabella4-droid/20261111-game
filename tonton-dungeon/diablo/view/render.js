/* 見た目の層：ダンジョンの床と壁、格闘家（床の位置と向き）、拾う物・箱・階段、カメラ、イベント（火花・音・破片）
   状態（world）は読むだけ。姿勢は格闘の Fighter.render をそのまま使い、位置と向きだけ床の2次元に置き直す */
window.DIA = window.DIA || {};
DIA.view = (function () {
  let C, THREE, S, bg0 = null, w = null, root = null, floorDepth = -1, view = { cx: null }, shake = 0, views = [], lockMs = [], feet = [], warns = [], heats = [], shadows = [];
  const itemM = new Map(), propM = new Map(), fistM = new Map();
  let stairsM = null, wallM = null, wallList = [], cutRow = -1;
  const T = () => DIA.TUNING, PCOL = [0xffd400, 0x5ad8ff];
  let jx = 0, jy = 0, punch = 0; // punch：打撃・撃破でカメラが一瞬寄る量（0〜.1。見た目だけ）
  const projM = new Map(); // 瓶（投げ屋の飛び道具）の見た目：id → mesh
  const flashes = new Map(); // 殴られた人の白（自分は赤）フラッシュ：fighter → { t, col, mats }
  const LMB = c => new THREE.MeshLambertMaterial({ color: c }), BSC = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
  const MAT = {};
  const mat = (k, make) => MAT[k] || (MAT[k] = make());
  function tex(n, c, basic) { return mat('t' + n + c + (basic ? 'b' : ''), () => { const t = new THREE.TextureLoader().load('tex/' + n + '.jpg'); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; return new (basic ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial)({ map: t, color: c }); }); }
  const LOOK = { office: { floor: 0xa89480, wall: 0x0e0d0b }, storage: { floor: 0x8a8278, wall: 0x0d0b09 }, boss: { floor: 0x9a6a6a, wall: 0x100a0e }, hall: { floor: 0x6a6660, wall: 0x0c0b0a } }; // 床は明かりを使わない（テクスチャ×色）。壁は明かりで上の面が数倍明るくなるので、とても暗い色にする

  function start(world, core) {
    C = core; THREE = C.THREE; S = C.S; w = world; views = w.pl.map(() => ({ cx: null })); view = views[0]; shake = 0; floorDepth = -1;
    if (bg0 === null) bg0 = S.background; S.background = new THREE.Color(0x0c0b0a); C.ROOM.visible = false;
    BELT.shards.init(C);
    for (const e of w.pl.concat(w.en)) e.f.R.root.visible = false;
  }
  function stop() { C && C.fxClear(); for (const [, m] of monM) m.obj && S.remove(m.obj); monM.clear(); clearFloor(); BELT.shards.dispose(); for (const [, m] of fistM) m.forEach(o => o.parent && o.parent.remove(o)); fistM.clear(); if (C) { C.ROOM.visible = true; if (bg0 !== null) S.background = bg0; bg0 = null; C.PIX.faceU.dep.value = C.PIX.rt.depthTexture; S.traverse(o => o.layers.disable(HI.L)); } w = null; }
  function clearFloor() { wallM = null; wallList = []; if (root) { S.remove(root); root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } root = null; itemM.clear(); propM.clear(); stairsM = null; warns = []; projM.clear(); lockMs = []; feet = []; shadows = []; SHADOW_G = null; heats = []; }

  /* ---------- 階の床と壁（InstancedMesh：床・壁とも、部屋の見た目の種類ごとに1回の描画） ---------- */
  function buildFloor() {
    clearFloor(); root = new THREE.Group(); S.add(root); floorDepth = w.depth;
    const D = w.dg, t = T().tile, hw = T().wallH, fl = [], wl = [];
    const near = (i, j) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < D.W && y < D.H && D.tiles[y * D.W + x] === 0) return true; } return false; };
    for (let j = 0; j < D.H; j++) for (let i = 0; i < D.W; i++) { const k = j * D.W + i; if (D.tiles[k] === 0) fl.push([i, j, D.roomAt[k]]); else if (near(i, j)) wl.push([i, j, D.roomAt[k]]); }
    const m4 = new THREE.Matrix4();
    // 見た目（部屋の look）ごとに1つの InstancedMesh（材質の色で塗り分ける。描画は look の数だけ）
    const lookOf = r => r >= 0 ? D.rooms[r].look : 'hall', groups = (list) => { const g = {}; for (const q of list) (g[lookOf(q[2])] = g[lookOf(q[2])] || []).push(q); return g; };
    const fg = new THREE.PlaneGeometry(t, t); fg.rotateX(-Math.PI / 2);
    for (const [lk, list] of Object.entries(groups(fl))) { const fm = new THREE.InstancedMesh(fg, tex('floor', LOOK[lk].floor, true), list.length); list.forEach(([i, j], n) => { m4.makeTranslation((i + .5) * t, 0, (j + .5) * t); fm.setMatrixAt(n, m4); }); root.add(fm); }
    const wg = new THREE.BoxGeometry(t, hw, t); wallM = []; wallList = [];
    for (const [lk, list] of Object.entries(groups(wl))) { const wm = new THREE.InstancedMesh(wg, tex('plaster', LOOK[lk].wall), list.length); wm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(wm); wallM.push(wm); wallList.push(list); }
    cutRow = -1; wallCur = wallTgt = null; wallAnim = false; wallHold.length = 0;
    // 階段（ボス部屋）
    if (D.stairs) { stairsM = new THREE.Group(); for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.4 - i * .3, .02, 1.4 - i * .3), BSC(i & 1 ? 0x222 : 0x111)); s.position.y = .012 + i * .004; stairsM.add(s); }
      const glow = new THREE.Mesh(new THREE.RingGeometry(.6, .75, 24), BSC(0x5ad8ff, { transparent: true, opacity: .8, side: THREE.DoubleSide })); glow.rotation.x = -Math.PI / 2; glow.position.y = .03; glow.visible = false; stairsM.userData.glow = glow; stairsM.add(glow);
      stairsM.position.set(D.stairs.px, 0, D.stairs.pz); root.add(stairsM);
      const flat = stairsM.children.filter(c => c.geometry && c.geometry.type === 'BoxGeometry'), glowM = stairsM.userData.glow, st = stairsM;
      model('stairs').then(src => { if (!src || stairsM !== st) return; flat.forEach(c => st.remove(c)); st.add(fitModel(src, 1.5)); if (glowM) { glowM.scale.setScalar(1.6); glowM.position.y = .04; } }); // 石の階段（今までの平たい四角と差し替え）
      model('lantern').then(src => { if (!src || stairsM !== st) return; for (const x of [-1.15, 1.15]) { const l = fitModel(src, .42); l.position.x = x; st.add(l); } }); // 階段の両わきのランタン
    }
    // ロックの目印（敵の足元の輪）。2人のときは色を分け、自分の足元にも輪を出す（1P 黄・2P 水色）
    const ring = (a, b, col, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 20), BSC(col, { transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; root.add(m); return m; };
    lockMs = w.pl.map((p, i) => ring(.38 + i * .09, .45 + i * .09, PCOL[i], .7));
    feet = w.np > 1 ? w.pl.map((p, i) => ring(.27, .35, PCOL[i], .95)) : [];
    warns = w.en.map(() => ring(.3, .46, 0xff2a2a, .85)); // 攻撃の予告（出だしの間、足元が赤い）
    heats = w.pl.map(() => { const m = ring(.42, .62, 0xff7a20, .7); m.visible = false; return m; }); // ヒート中の足元の炎の輪
  }
  /* ---------- 3Dモデル（実験室の「オブジェクト生成」で作った GLB）。読めなければ今までの形のまま ---------- */
  const MODEL_URL = n => 'diablo/assets/models/' + n + '.glb', MODELS = {};
  // GLB の材質（Standard）は、このゲームの明るい照明だと白飛びするので、箱や壁と同じ Lambert に置き換える（色・絵・頂点色・発光は引き継ぐ。絵のない部分は、このゲームの明るい照明で白飛びしないよう色を1.4割に落とす）
  function lamb(o) { const cache = new Map(); o.traverse(m => { if (!m.isMesh) return; const f = x => { if (!x.isMeshStandardMaterial) return x; if (!cache.has(x)) { const l = new THREE.MeshLambertMaterial({ color: x.map ? x.color : x.color.clone().multiplyScalar(.14), map: x.map || null, vertexColors: x.vertexColors, emissive: x.emissive, emissiveMap: x.emissiveMap || null, transparent: x.transparent, opacity: x.opacity, side: x.side }); cache.set(x, l); } return cache.get(x); };
      m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material); }); return o; }
  function model(n) { return MODELS[n] || (MODELS[n] = fetch(MODEL_URL(n)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error('no model'))).then(ab => new Promise((ok, ng) => new THREE.GLTFLoader().parse(ab, '', g => ok(lamb(g.scene)), ng))).catch(() => null)); }
  // 読んだ元を複製し、幅（x・z の大きいほう）が wid になる大きさにして、足もとを y=0・中心を原点にそろえる
  function fitModel(src, wid, ry) { const o = src.clone(true), b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), k = wid / Math.max(sz.x, sz.z, .001); o.scale.multiplyScalar(k);
    const b2 = new THREE.Box3().setFromObject(o); o.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2); const g = new THREE.Group(); g.add(o); g.rotation.y = ry || 0; return g; }
  /* ---------- 拾う物・箱 ---------- */
  function itemMesh(it) {
    if (it.kind === 'clue') { const g = new THREE.Group(), f = new THREE.Mesh(new THREE.BoxGeometry(.34, .04, .44), LMB(0xf2e6c4)); g.add(f); const s = new THREE.Mesh(new THREE.BoxGeometry(.2, .05, .06), LMB(0xc03040)); s.position.set(0, .01, -.12); g.add(s);
      const ring = new THREE.Mesh(new THREE.RingGeometry(.34, .42, 20), BSC(0xff6ad5, { transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = -.2; g.add(ring); return g; }
    // 拾う物の形（どれも小さな部品の組み合わせ。足もとの輪・光の柱は lootDeco）。部品は mk(形, 色, x, y, z, 回転)
    const mk = (g, geo, col, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, LMB(col)); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); g.add(o); return o; }, BX = (a, b, c) => new THREE.BoxGeometry(a, b, c), TR = (r, t, s) => new THREE.TorusGeometry(r, t, 8, s || 16);
    if (it.kind === 'heal') {
      const g = new THREE.Group();
      if (it.heal === 'donut') { // ドーナツ：生地の輪＋ピンクのアイシング＋カラースプレー
        mk(g, TR(.13, .06, 20), 0xb97a3c, 0, 0, 0, Math.PI / 2);
        const ic = mk(g, TR(.13, .05, 20), 0xe0508c, 0, .028, 0, Math.PI / 2); ic.scale.z = .55;
        [0xffe050, 0x6ad8ff, 0xffffff, 0x9cff6a, 0xffe050, 0xffffff, 0x6ad8ff].forEach((c, k) => { const a = k / 7 * Math.PI * 2 + .3; mk(g, BX(.035, .012, .012), c, Math.cos(a) * .13, .062, Math.sin(a) * .13, 0, a * 1.7); });
      } else { // 救急箱：白い箱＋赤い十字＋持ち手＋留め金
        mk(g, BX(.36, .2, .25), 0xf2f2f2, 0, 0, 0); mk(g, BX(.37, .014, .26), 0xa8a8b0, 0, .028, 0);
        mk(g, BX(.13, .02, .04), 0xd02828, 0, .102, 0); mk(g, BX(.04, .02, .13), 0xd02828, 0, .102, 0);
        { const h = mk(g, TR(.06, .012, 12), 0x8a8a92, 0, .1, 0, Math.PI / 2); h.scale.set(1.3, 1, .5); } // 持ち手
        for (const x of [-.1, .1]) mk(g, BX(.045, .06, .02), 0xb0b0b8, x, .02, .13);
      }
      return g;
    }
    if (it.kind === 'gear' && it.slot !== 'fist') { // 靴・上着・お守り。床の輪とレアの光の柱はレア度の色
      const g = new THREE.Group(), col = DIA.RARITY[it.rar].hex;
      if (it.slot === 'shoes') for (const x of [-.1, .1]) { const bg = new THREE.Group(); bg.position.x = x; bg.rotation.y = x * 1.2; g.add(bg); // ブーツ：底・足の甲・つま先・筒・折り返し（つま先を少し開く）
        mk(bg, BX(.11, .035, .28), 0x241a12, 0, -.05, 0); mk(bg, BX(.1, .06, .17), 0x6a4a32, 0, -.005, -.04);
        const t = mk(bg, new THREE.SphereGeometry(.052, 10, 8), 0x6a4a32, 0, -.01, -.12); t.scale.set(1, .85, 1.1);
        mk(bg, BX(.1, .13, .1), 0x6a4a32, 0, .04, .07); mk(bg, BX(.108, .022, .108), 0xd8d0c0, 0, .105, .07); mk(bg, BX(.05, .012, .1), 0xe8e0d0, 0, .02, -.03);
      }
      if (it.slot === 'coat') { // 上着：広げた身ごろ・両そで・えり・ファスナー・ボタン
        mk(g, BX(.3, .05, .34), 0x34404a, 0, 0, 0); for (const sx of [-1, 1]) mk(g, BX(.2, .045, .1), 0x2c3640, sx * .23, 0, -.07, 0, sx * .45);
        mk(g, BX(.16, .06, .06), 0x252d34, 0, .005, -.18); mk(g, BX(.016, .056, .32), 0xd8b040, 0, 0, 0);
        for (const z of [-.08, .02, .12]) mk(g, new THREE.CylinderGeometry(.02, .02, .012, 8), 0xd8b040, .07, .03, z);
      }
      if (it.slot === 'charm') { // お守り：赤い袋・口の折り返し・金の帯と札・ひも・房
        mk(g, BX(.13, .19, .035), 0xb82828, 0, 0, 0); mk(g, BX(.13, .035, .044), 0x8a1c1c, 0, .085, 0); mk(g, BX(.136, .014, .042), 0xd8b040, 0, .06, 0);
        mk(g, BX(.05, .07, .04), 0xd8b040, 0, -.02, .003); mk(g, TR(.045, .01, 14), 0xd8b040, 0, .15, 0); mk(g, new THREE.CylinderGeometry(.012, .012, .06, 6), 0xd8b040, 0, -.13, 0); mk(g, new THREE.SphereGeometry(.018, 8, 6), 0xd8b040, 0, -.17, 0);
      }
      return lootDeco(g, it, col); }
    const K = DIA.KNUCKLES[it.tier], g = new THREE.Group();
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.05, .022, 5, 10), LMB(K.color)); r.position.x = (i - 1.5) * .1; g.add(r); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.42, .05, .05), LMB(K.color)); bar.position.y = -.07; g.add(bar);
    if (it.kind === 'gear') return lootDeco(g, it, DIA.RARITY[it.rar].hex);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.32, .38, 20), BSC(it.fx ? DIA.KNUCKLE_FX[it.fx].color : K.rare ? 0xff6ad5 : 0xffd400, { transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = -.2; g.add(ring);
    return g;
  }
  function lootDeco(g, it, col) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .38, 20), BSC(col, { transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = -.2; g.add(ring);
    if (it.rar >= 2) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.4, 6, 1, true), BSC(col, { transparent: true, opacity: it.rar === 3 ? .55 : .35, depthWrite: false })); b.position.y = 1; g.add(b); } // レア・伝説は光の柱
    return g;
  }
  function propMesh(p) { const g = new THREE.Group();
    if (p.kind === 'glass') { // ガラスケース（台＋透けた箱。証拠入りは中に赤い紙）
      const base = new THREE.Mesh(new THREE.BoxGeometry(.7, .3, .55), tex('wood', 0x705030)); base.position.y = .15; g.add(base);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(.66, .5, .5), BSC(0xbfe8ff, { transparent: true, opacity: .32, depthWrite: false })); gl.position.y = .55; g.add(gl);
      const in1 = new THREE.Mesh(new THREE.BoxGeometry(.22, .04, .28), LMB(p.clue ? 0xc03040 : 0xd8b040)); in1.position.y = .33; g.add(in1);
      if (p.clue) { const r = new THREE.Mesh(new THREE.RingGeometry(.5, .58, 20), BSC(0xff6ad5, { transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = .02; g.add(r); }
      return g; }
    if (p.kind === 'spike') { // トゲ床：暗い板＋トゲ5本。周期は spikeAnim（安全→予告で赤く短く→飛び出し）
      const plate = new THREE.Mesh(new THREE.BoxGeometry(.86, .04, .86), BSC(0x333338)); plate.position.y = .02; g.add(plate);
      const sp = [[0, 0], [.25, .25], [-.25, .25], [.25, -.25], [-.25, -.25]].map(([x, z]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(.07, .4, 6), BSC(0xcfd2d8)); c.position.set(x, .02, z); c.scale.y = .001; g.add(c); return c; });
      g.userData.plate = plate; g.userData.spikes = sp; return g; }
    if (p.kind === 'poison') { // 毒の沼：緑の円（ゆらゆら脈打つ）
      const pool = new THREE.Mesh(new THREE.CircleGeometry(.58, 18), BSC(0x3f9a2c, { transparent: true, opacity: .75, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = .015; g.add(pool); g.userData.pool = pool; return g; }
    if (p.kind === 'altar') { // 血の祭壇：石の台＋赤く光る器＋床の赤い輪
      const base = new THREE.Mesh(new THREE.BoxGeometry(.62, .5, .62), BSC(0x57535a)); base.position.y = .25; g.add(base);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.26, .18, .14, 12), BSC(0xc02030)); bowl.position.y = .57; g.add(bowl);
      const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .65, 24), BSC(0xc02030, { transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; g.add(ring);
      return g; }
    if (p.kind === 'barrel') { // 爆発樽（赤い樽＋黒い帯＋黄色い印。ソフィア 2026-12-05）
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .8, 14), BSC(0xa8281e)); body.position.y = .4; g.add(body);
      for (const y of [.18, .62]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(.315, .315, .06, 14), BSC(0x222222)); band.position.y = y; g.add(band); }
      const mark = new THREE.Mesh(new THREE.BoxGeometry(.22, .22, .02), BSC(0xffd400)); mark.position.set(0, .4, .3); g.add(mark);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .03, 14), BSC(0x555555)); lid.position.y = .81; g.add(lid);
      const fb = g.children.slice(); // 読み込みが済んだら、飾りの樽と同じ3Dモデルを赤く塗って入れ替える（茶色＝飾り、赤＋黄色の印＝爆発樽）。読めなければ上の形のまま
      model('barrel').then(src => { if (!src) return; const m = fitModel(src, .66); m.traverse(o => { if (!o.isMesh) return; const one = x => { const n = x.clone(); n.color.setHex(0x3c0a06); n.map = null; return n; }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
        fb.forEach(c => g.remove(c)); g.add(m); const mk = new THREE.Mesh(new THREE.BoxGeometry(.22, .22, .02), BSC(0xffd400)); mk.position.set(0, .42, .34); g.add(mk); });
      return g; }
    // 宝箱：木の胴＋かまぼこ型のふた＋鉄の帯＋金の錠前（正面が +z＝見下ろしのカメラ側）。大きさは今までの箱と同じくらい（幅.7・高さ約.57）
    const wood = tex('wood', 0x6a3c1c), woodLid = tex('wood', 0x93602f), iron = LMB(0x2c2c34), gold = LMB(0xe0b030), add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
    add(new THREE.BoxGeometry(.7, .34, .46), wood, 0, .17, 0); // 胴
    add(new THREE.BoxGeometry(.74, .05, .5), iron, 0, .025, 0); // 足もとの鉄の枠
    const lid = (r, len, mat, x) => { const o = add(new THREE.CylinderGeometry(r, r, len, 18, 1, false, 0, Math.PI), mat, x, .34, 0); o.rotation.z = Math.PI / 2; return o; }; // 半円柱のふた（軸は横向き）
    lid(.23, .7, woodLid, 0);
    add(new THREE.BoxGeometry(.72, .03, .475), iron, 0, .34, 0); // 胴とふたの継ぎ目
    for (const x of [-.22, .22]) { lid(.238, .07, iron, x); add(new THREE.BoxGeometry(.07, .35, .475), iron, x, .175, 0); } // 鉄の帯（ふたと胴）
    for (const x of [-.35, .35]) for (const z of [-.23, .23]) add(new THREE.BoxGeometry(.05, .05, .05), gold, x, .06, z); // 金の鋲
    add(new THREE.BoxGeometry(.12, .15, .04), gold, 0, .31, .235); // 錠前の板
    add(new THREE.BoxGeometry(.03, .06, .045), LMB(0x2a1a08), 0, .3, .237); // 鍵穴
    g.rotation.y = (((p.id | 0) * 37) % 7 - 3) * .05; // 少しずつ向きをずらす
    if ((p.id | 0) % 3 === 1) { const chest = g.children.slice(); model('barrel').then(src => { if (!src) return; chest.forEach(c => g.remove(c)); g.add(fitModel(src, .62)); }); } // 3つに1つは樽（同じ「壊せる箱」。見た目だけ）
    return g; }
  // トゲ床の周期：t = フレーム＋位相。tuning の trapSafe（安全）→ trapWarn（予告）→ 残りが飛び出し
  function spikeAnim(o, t) {
    const T = DIA.TUNING, ph = t % T.trapCycle, warn = ph >= T.trapSafe && ph < T.trapSafe + T.trapWarn, up = ph >= T.trapSafe + T.trapWarn, d = o.userData;
    const k = up ? 1 : warn ? .22 + (ph % 6 < 3 ? .1 : 0) : 0, y = ph >= T.trapCycle - 8 ? (T.trapCycle - ph) / 8 : k; // 引っ込むときは少しなめらかに
    for (const c of d.spikes) { const s = Math.max(.001, up ? y : k); c.scale.y = s; c.position.y = .02 + .2 * s; }
    d.plate.material.color.setHex(up ? 0x703030 : warn ? 0x7a2a2a : 0x333338);
  }
  // 両手のメリケンサック（手首の子）
  function fists(e) {
    const eq = e.equip, have = fistM.get(e.id);
    if (!eq) { if (have) { have.forEach(o => o.parent && o.parent.remove(o)); fistM.delete(e.id); } return; }
    if (have && have.tier === eq.tier) return; if (have) have.forEach(o => o.parent && o.parent.remove(o));
    const K = DIA.KNUCKLES[eq.tier], list = [0, 1].map(i => { const o = new THREE.Mesh(new THREE.TorusGeometry(.045, .02, 5, 10), LMB(K.color)); o.position.set(0, -.09, .02); o.rotation.y = Math.PI / 2; e.f.R.wr[i].add(o); return o; });
    list.tier = eq.tier; fistM.set(e.id, list);
  }

  /* ---------- モンスターの巣（monster-smith/）のモンスター：見た目だけ差し替える ----------
     monster-smith は three r160 の ES モジュール。ここ（r128）とは混ぜられないので、r160 で作って GLB に書き出し、r128 の GLTFLoader で読み直す。
     読み込みに失敗したら、人の形のまま出る（遊びには影響しない） */
  const MCDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/', monM = new Map(), monBuf = new Map(); let monMod = null;
  function monKit() {
    if (monMod) return monMod;
    const fix = s => s.replace(/from\s*'three\/addons\/([^']+)'/g, (m, p) => "from '" + MCDN + 'examples/jsm/' + p + "/+esm'").replace(/from\s*'three'/g, "from '" + MCDN + "+esm'");
    monMod = (async () => { const src = await (await fetch(new URL('diablo/lib/monster-core.js', location.href))).text();
      const core = await import(URL.createObjectURL(new Blob([fix(src)], { type: 'text/javascript' }))), ex = await import(MCDN + 'examples/jsm/exporters/GLTFExporter.js/+esm');
      return { core, ex }; })();
    monMod.catch(e => console.warn('モンスターの巣を読めなかった', e)); return monMod;
  }
  function monGlb(i) {
    if (monBuf.has(i)) return monBuf.get(i); const d = DIA.MONSTERS[i];
    const p = monKit().then(async ({ core, ex }) => { const sp = core.makeSpec(d.seed, d.genre, d.tier, { detail: 'low' }), m = core.buildMonster(sp);
      return new ex.GLTFExporter().parseAsync(m.group, { binary: true, animations: core.buildClips(m) }); });
    monBuf.set(i, p); return p;
  }
  const MCLIP = { attack: 'Attack', hit: 'Hit', block: 'Hit', thrown: 'Hit', ko: 'Die', down: 'Die', getup: 'Idle', walk: 'Walk', walkB: 'Walk', dash: 'Run' };
  function monster(e, f, dt) {
    let m = monM.get(e.id); if (!m || m.mon !== e.mon || (m.boom && f.state !== 'ko')) { if (m && m.obj) S.remove(m.obj); m = { mon: e.mon, obj: null }; monM.set(e.id, m);
      monGlb(e.mon).then(buf => new THREE.GLTFLoader().parse(buf, '', g => { if (monM.get(e.id) !== m) return; const o = g.scene, box = new THREE.Box3().setFromObject(o), sz = box.getSize(new THREE.Vector3());
        m.k = 1.35 / Math.max(.5, sz.z, sz.x * .8); m.obj = o; m.mixer = new THREE.AnimationMixer(o); m.act = {}; o.traverse(q => { if (q.isSkinnedMesh && !m.bones) { m.bones = q.skeleton.bones; m.col = q.material.color ? q.material.color.getHex() : 0x88aa66; } }); for (const c of g.animations) m.act[c.name] = m.mixer.clipAction(c);
        o.traverse(q => { if (!q.isMesh) return; q.frustumCulled = false; const M = q.material; if (M.color) M.color.multiplyScalar(.75); if ('roughness' in M) { M.roughness = 1; M.metalness = 0; } }); /* 少し暗く・つや消し */ S.add(o); }), () => { }).catch(() => { }); }
    if (!m.obj) return; // 読み込み中・失敗：人の形のまま
    f.R.root.visible = false; const o = m.obj;
    if (f.state === 'ko' || m.boom) return monBoom(e, f, m, dt); o.visible = e.alive && !e.gone; o.position.set(e.px, Math.max(0, f.y), e.pz); o.rotation.y = Math.PI / 2 - e.ang; o.scale.setScalar(m.k * (e.scale || 1));
    const want = MCLIP[f.state] || 'Idle'; if (want !== m.cur && m.act[want]) { const a = m.act[want]; a.reset(); if (want === 'Die') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } a.play(); if (m.cur && m.act[m.cur]) m.act[m.cur].crossFadeTo(a, .12, false); m.cur = want; }
    m.mixer.update(dt || 0);
  }

  // 倒したら派手に散る：骨を1本ずつ別の向きへ回しながら飛ばす（頭・脚・尻尾・翼がちぎれて見える）＋体の色の破片と光。見た目だけ（遊びには関係しない）
  function monBoom(e, f, m, dt) {
    const o = m.obj;
    if (!m.boom) { m.boom = { t: 0, v: (m.bones || []).map(() => [(Math.random() - .5) * 6, 2 + Math.random() * 4, (Math.random() - .5) * 6, (Math.random() - .5) * 18, (Math.random() - .5) * 18]) };
      const big = !!e.slam, x = e.px, z = e.pz; m.mixer.stopAllAction();
      BELT.shards.burst(x, .6, z, big ? 26 : 16, { color: m.col, size: 1.4, power: big ? 1.4 : 1 }); BELT.shards.spark(x, .8, z, true, 0xffffff); shake = Math.max(shake, big ? .12 : .06); }
    const B = m.boom, d = Math.min(dt || 0, .05); B.t += d;
    (m.bones || []).forEach((b, i) => { const v = B.v[i]; if (!b.parent || !b.parent.isBone) { b.position.y += v[1] * d * .3; return; } // 根元は少し浮くだけ
      b.position.x += v[0] * d * .25; b.position.y += v[1] * d * .25; b.position.z += v[2] * d * .25; v[1] -= 9 * d; b.rotation.x += v[3] * d; b.rotation.z += v[4] * d; });
    const k = Math.max(0, 1 - Math.max(0, B.t - .35) / .3); o.scale.setScalar(m.k * (e.scale || 1) * k); o.visible = k > 0;
  }

  /* ---------- 1フレームの描画 ---------- */
  let SHADOW_G = null; // 影の形（THREE が決まってから作る。階が変わったら作り直す）
  function frame(dt) {
    if (!w) return; const t = T();
    if (floorDepth !== w.depth) buildFloor();
    C.hitstop = w.hitstop;
    const actors = w.pl.concat(w.en);
    actors.forEach((e, i) => { // 足元の影（DESIGN 20章）：高く跳ぶほど小さく薄くなる。見下ろしでジャンプ・空中コンボの高さが分かる。見た目だけ
      let s = shadows[i]; if (!s) { s = shadows[i] = new THREE.Mesh(SHADOW_G || (SHADOW_G = new THREE.CircleGeometry(.42, 18)), BSC(0x000000, { transparent: true, opacity: .4, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = .012; root.add(s); }
      const vis = e.alive && !e.gone; s.visible = vis; if (!vis) return; const h = Math.min(2.4, Math.max(0, e.f.y || 0));
      s.position.x = e.px; s.position.z = e.pz; s.scale.setScalar((e.scale || 1) * (1 - h * .22)); s.material.opacity = .42 * (1 - h * .28); });
    for (const e of actors) {
      const f = e.f, vis = e.alive && !e.gone; f.R.root.visible = vis; if (!vis) continue;
      if (e.kind && DIA.ENEMIES[e.kind].bomb && f.state !== 'ko' && w.frame % 45 === 0) flashOn(f, 0xff3020);
      if (e.team === 1 && f.state === 'ko' && e.koT > t.koRemoveF - 30) f.R.root.visible = (e.koT >> 2) & 1; // 消える前に点滅
      f.R.root.scale.setScalar(e.scale || 1);
      const x0 = f.x, fc = f.facing; f.x = e.px; f.zView = e.pz; f.facing = 1;
      f.render(); f.x = x0; f.facing = fc; // f.x は進行の局所座標なので戻す
      f.R.root.rotation.y = Math.PI / 2 - e.ang;
      f.R.root.rotation.z = e.screwT > 0 ? (1 - e.screwT / T().screwF) * Math.PI * 2 : 0; // スクリュー（きりもみ）
      if (e.team === 0) fists(e);
      if (e.team === 1 && DIA.ENEMIES[e.kind].monster) monster(e, f, dt);
    }
    for (const [id, m] of monM) if (!w.en.some(e => e.id === id && e.alive && !e.gone && DIA.ENEMIES[e.kind].monster)) m.obj && (m.obj.visible = false);
    C.hitstop = 0;
    w.en.forEach((e, i) => { const m = warns[i]; if (!m) return; const a = e.f.atk, on = e.alive && e.f.state === 'attack' && a && a.def.hits[0] && a.f < a.def.hits[0].st;
      m.visible = !!on; if (on) { const h0 = a.def.hits[0], wc = h0.unb ? 0xb04aff : h0.pw ? 0xff9a20 : 0xff2a2a, k = a.f / h0.st, left = h0.st - a.f; m.position.x = e.px; m.position.z = e.pz; m.scale.setScalar((e.scale || 1) * (2.4 - k * .9)); m.material.opacity = .45 + k * .5; m.material.color.setHex(left <= 4 ? 0xffffff : wc); // 輪は大きく、当たる直前は白
        if (e.f.entry) { if (e._vAtk !== a) { e._vAtk = a; flashOn(e.f, wc); C.fx('ko_star', e.px, 2.1 * (e.scale || 1), e.pz, { s: h0.unb ? 1.3 : .9, col: wc, life: h0.unb ? .5 : .35 }); } // 出だし：赤く光って頭上に星（攻撃が来る合図）
          if (left <= 4 && e._vFl !== a) { e._vFl = a; flashOn(e.f, 0xffffff); } } } // 当たる直前：白くパッと光る（パリィの合図）
      else if (!a) e._vAtk = null;
      if (e.alive && e.ctrT > 0 && e.f.entry && ((e.ctrT >> 2) & 1)) flashOn(e.f, 0xffd400); }); // パリィ後のカウンターの窓：金色に点滅
    w.pl.forEach((p, i) => {
      const lk = w.en.find(e => e.id === p.lock && e.alive), m = lockMs[i];
      if (m) { m.visible = !!lk && !p.down; if (lk) { m.position.x = lk.px; m.position.z = lk.pz; m.scale.setScalar(lk.scale || 1); } }
      if (heats[i]) { const h = heats[i], on = p.heatT > 0 && !p.down; h.visible = on; if (on) { const k = performance.now() / 90; h.position.x = p.px; h.position.z = p.pz; h.scale.setScalar(1 + Math.sin(k) * .12); h.material.opacity = .45 + Math.abs(Math.sin(k * .7)) * .4; } }
      if (feet[i]) { feet[i].position.x = p.px; feet[i].position.z = p.pz; feet[i].scale.setScalar(p.down ? 1.6 + Math.sin(performance.now() / 150) * .3 : 1); }
    });
    // 拾う物
    const seen = new Set(), now = performance.now() / 1000;
    for (const it of w.items) { seen.add(it.id); let o = itemM.get(it.id); if (!o) { o = itemMesh(it); root.add(o); itemM.set(it.id, o); }
      o.position.set(it.px, .22 + Math.abs(Math.sin(now * 2 + it.id)) * .06, it.pz); if (it.kind === 'knuckles' || it.kind === 'gear') o.rotation.y = now * 1.5; }
    for (const [id, o] of itemM) if (!seen.has(id)) { root.remove(o); itemM.delete(id); }
    { const seenP = new Set(); for (const q of w.proj) { seenP.add(q.id); let o = projM.get(q.id); if (!o) { o = new THREE.Mesh(new THREE.CylinderGeometry(.1, .13, .5, 6), BSC(0xb4ffa0)); root.add(o); projM.set(q.id, o); } o.position.set(q.x, .95, q.z); o.rotation.z += .55; o.rotation.x += .35; } // 瓶：回りながら飛ぶ
      for (const [id, o] of projM) if (!seenP.has(id)) { root.remove(o); projM.delete(id); } }
    for (const p of w.props) { let o = propM.get(p.id); if (!o && !p.broken) { o = propMesh(p); o.position.set(p.px, 0, p.pz); root.add(o); propM.set(p.id, o); } if (o && p.broken) { root.remove(o); propM.delete(p.id); } if (o && p.kind === 'spike') spikeAnim(o, w.frame + p.ph); if (o && p.kind === 'poison') o.userData.pool.material.opacity = .62 + Math.sin(performance.now() / 330 + p.id) * .14; if (o && p.mimic) o.scale.y = 1 + Math.sin(performance.now() / 280 + p.id) * .03; }
    cutaway(dt);
    if (stairsM) stairsM.userData.glow.visible = !!(w.dg.stairs && w.dg.stairs.open);
    for (const e of w.ev) onEvent(e); w.ev.length = 0;
    BELT.shards.update(dt);
    // ヒート中：足元から炎が立ちのぼる（絵のエフェクト）
    w.pl.forEach(p => { if (p.heatT > 0 && !p.down && Math.random() < dt * 14) C.fx(C.fxPick('heat_flame_1', 'heat_flame_2'), p.px + (Math.random() - .5) * .4, .45, p.pz + (Math.random() - .5) * .3, { s: .9 + Math.random() * .4 }); });
    C.fxTick(dt); // 絵のエフェクト（格闘の芯の fx。assets/ui/fx_*.png）
    w.pl.forEach((p, i) => { w.M.camera(C.cam, w, views[i], i); }); // 追う位置を1フレームぶん進める
    jx = jy = 0; if (shake > .002) { jx = (Math.random() - .5) * shake; jy = (Math.random() - .5) * shake; shake *= .85; } else shake = 0;
    punch = punch > .002 ? punch * .86 : 0; flashTick(dt);
    aim(0);
  }
  // カメラをその人の位置に合わせる（進めない。2人のときは描く前に呼ぶ）
  function aim(i) { const v = views[i], c = { cx: v.cx, cz: v.cz }; w.M.camera(C.cam, w, c, i); const t = T(), pt = t.camPitch * Math.PI / 180;
    const cd = t.camDist * (1 - punch); C.cam.position.set(v.cx + jx, .9 + Math.sin(pt) * cd + jy, v.cz + Math.cos(pt) * cd); C.cam.lookAt(v.cx + jx, .9 + jy, v.cz); C.cam.updateMatrixWorld(); }
  /* ---------- 人だけ細かく、ほかは粗く（2026-12-16 利用者「キャラクターだけ解像度上げて、その他は下げていい」） ----------
     1. 背景：人（プレイヤー・敵・モンスター）を隠して、内部解像度の 1/HI.bgDiv に描く（奥行きも取る）
     2. 人：人と、いつも手前に出る演出（火花など depthTest なしの絵）だけを layer HI.L に入れ、仕上がりの画面と同じ細かさで透明の上に描く
     3. 重ねる：人の奥行きと背景の奥行きを比べ、壁の陰に入った所は隠す（背景の奥行きは粗いので HI.eps だけ甘くする）。走査線は背景だけ
     顔写真の板は今までどおり最後に重ね、腕で隠れる判定には 2 の奥行きを使う */
  const HI = { L: 3, bgDiv: 2, eps: .25, bg: null };
  function hiInit() {
    if (HI.bg) return; const o = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false };
    const mk = () => { const r = new THREE.WebGLRenderTarget(4, 4, o); r.texture.encoding = THREE.sRGBEncoding; r.depthTexture = new THREE.DepthTexture(4, 4); r.depthTexture.type = THREE.UnsignedIntType; return r; };
    HI.bg = mk(); HI.ch = mk(); HI.c = new THREE.Color();
    HI.mat = new THREE.ShaderMaterial({
      uniforms: { bg: { value: HI.bg.texture }, bgd: { value: HI.bg.depthTexture }, ch: { value: HI.ch.texture }, chd: { value: HI.ch.depthTexture }, res: C.PIX.mat.uniforms.res, crt: C.PIX.mat.uniforms.crt, flip: { value: 0 }, near: { value: .1 }, far: { value: 60 }, eps: { value: HI.eps } },
      vertexShader: C.PIX.mat.vertexShader,
      fragmentShader: '#include <packing>\nuniform sampler2D bg, bgd, ch, chd; uniform vec2 res; uniform float crt, flip, near, far, eps; varying vec2 vUv;\n' +
        'void main(){ vec2 uv = flip > 1.5 ? 1. - vUv : flip > .5 ? vec2(vUv.x, 1. - vUv.y) : vUv; vec3 c = texture2D(bg, uv).rgb;\n' +
        ' if (crt > .5) { float y = fract(uv.y * res.y); c *= .72 + .28 * sin(y * 3.14159); }\n' + // 走査線は背景だけ（今までと同じ細かさ）
        ' vec4 k = texture2D(ch, uv); if (k.a > .001) { float dc = texture2D(chd, uv).x; bool vis = dc > .99999;\n' + // 奥行きのない所＝手前に出る演出だけ
        '  if (!vis) vis = perspectiveDepthToViewZ(dc, near, far) > perspectiveDepthToViewZ(texture2D(bgd, uv).x, near, far) - eps;\n' +
        '  if (vis) c = c * (1. - k.a) + k.rgb; }\n' +
        ' if (crt > .5) { vec2 d = vUv - .5; c *= 1.12 - dot(d, d) * 1.1; }\n' +
        ' gl_FragColor = vec4(c, 1.); }',
      depthTest: false, depthWrite: false });
    HI.scene = new THREE.Scene(); HI.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), HI.mat));
  }
  function hiList() {
    const a = []; if (!w) return a;
    for (const e of w.pl.concat(w.en)) if (e.f.R.root.visible) a.push(e.f.R.root);
    for (const [, m] of monM) if (m.obj && m.obj.visible) a.push(m.obj);
    for (const o of S.children) if (o.visible && o.material && o.material.depthTest === false) a.push(o); // 火花・絵のエフェクト（もとから何より手前に出る）
    return a;
  }
  // 背景を bw×bh の 1/bgDiv、人を cw×ch で描く（カメラは呼ぶ前に合わせておく）
  function hiDraw(bw, bh, cw, ch) {
    hiInit(); const R = C.R, list = hiList(), vis = list.map(o => o.visible), ac = R.autoClear;
    const b0 = Math.max(1, Math.round(bw / HI.bgDiv)), b1 = Math.max(1, Math.round(bh / HI.bgDiv));
    if (HI.bg.width !== b0 || HI.bg.height !== b1) HI.bg.setSize(b0, b1);
    if (HI.ch.width !== cw || HI.ch.height !== ch) HI.ch.setSize(cw, ch);
    R.autoClear = true; list.forEach(o => { o.visible = false; }); R.setRenderTarget(HI.bg); R.render(S, C.cam); list.forEach((o, k) => { o.visible = vis[k]; });
    for (const o of S.children) if (o.isLight) o.layers.enable(HI.L); // 光も同じ layer に入れないと、人だけ描くとき真っ暗になる
    for (const r of list) r.traverse(o => { if (!(o.userData && o.userData.facePlate)) o.layers.enable(HI.L); });
    const sb = S.background, ca = R.getClearAlpha(); R.getClearColor(HI.c); S.background = null; R.setClearColor(0x000000, 0); C.cam.layers.set(HI.L);
    R.setRenderTarget(HI.ch); R.render(S, C.cam);
    C.cam.layers.set(0); S.background = sb; R.setClearColor(HI.c, ca); R.setRenderTarget(null); R.autoClear = ac;
    const u = HI.mat.uniforms; u.near.value = C.cam.near; u.far.value = C.cam.far; u.eps.value = HI.eps; C.PIX.faceU.dep.value = HI.ch.depthTexture;
  }
  function hiCompose(flip) { HI.mat.uniforms.flip.value = flip; C.R.render(HI.scene, C.PIX.cam); }
  // 1人：PIX.render の代わり（画面いっぱいに描く。出力は内部解像度の3倍）
  function render() {
    if (!w) return C.PIX.render(); const R = C.R, P = C.PIX, [bw, bh] = P.dims(P.lvl), W3 = bw * 3, H3 = bh * 3;
    if (P.face) return P.render(); // 対面の1画面はダンジョンでは使わない（念のため今までの描き方）
    R.info.reset(); P.mat.uniforms.crt.value = P.crt ? 1 : 0;
    hiDraw(bw, bh, W3, H3); P.calls = R.info.render.calls; P.tris = R.info.render.triangles;
    hiCompose(0); P.hiFaces([[0, false]], W3, H3);
  }
  /* ---------- 2人：画面を上下に分ける（対戦台方式）。下＝1P、上＝2P（180度回して写す）
     1人ぶんずつ低解像度に描いて、画面の決まった枠へ貼る。L＝{ W, H, k, view:{x,y,w,h}（1P の枠。CSS の座標） } ---------- */
  function renderSplit(L) {
    if (!w) return; const R = C.R, P = C.PIX, cw = Math.round(L.W * L.k), ch = Math.round(L.H * L.k), v = L.view;
    if (R.domElement.width !== cw || R.domElement.height !== ch) R.setSize(cw, ch, false);
    P.mat.uniforms.crt.value = P.crt ? 1 : 0; R.info.reset();
    R.setRenderTarget(null); R.setViewport(0, 0, cw, ch); R.setScissorTest(false); R.clear();
    w.pl.forEach((p, i) => {
      aim(i); const [bw, bh] = P.dims(P.lvl); hiDraw(bw, bh, Math.round(v.w * L.k), Math.round(v.h * L.k));
      const x = i ? L.W - v.x - v.w : v.x, y = i ? L.H - v.y - v.h : v.y;
      R.autoClear = false; R.setViewport(x * L.k, (L.H - y - v.h) * L.k, v.w * L.k, v.h * L.k);
      hiCompose(i ? 2 : 0);
      if (P.faces && P.faces.length) { const rot0 = P.rot; P.rot = true; // 顔写真の板（男性素体）：この人のカメラのまま、枠の中に高解像度で重ねる。上の2Pは180度回す
        P.hiFaces([[Math.round((L.H - y - v.h) * L.k), !!i, Math.round(x * L.k), Math.round(v.w * L.k), Math.round(v.h * L.k)]], cw, ch); P.rot = rot0; R.setViewport(0, 0, cw, ch); R.autoClear = false; }
    });
    P.mat.uniforms.flip.value = 0; R.autoClear = true; R.setViewport(0, 0, cw, ch); P.calls = R.info.render.calls; P.tris = R.info.render.triangles; aim(0);
  }
  // 手前の壁を低くする（見下ろしでキャラが隠れないように。ディアブロ風の切り抜き）。プレイヤーの行が変わったときだけ並べ直す
  const m4c = { m: null };
  // 手前の壁を低くする。切り替わりのとき壁が一瞬で上下して「動く」ように見えたので、
  // ①プレイヤーのいるマスは境目を少し越えるまで変えない（境目をうろうろしても切り替わらない）
  // ②高さはなめらかに近づける（約0.15秒）。階を作り直した直後だけは一瞬で合わせる
  let wallCur = null, wallTgt = null, wallAnim = false; const wallHold = [];
  function cutaway(dt) {
    if (!wallM) return; const t = T().tile, hw = T().wallH;
    const at = w.pl.map((p, i) => { const h = wallHold[i], fx = p.px / t, fz = p.pz / t;
      const c = h && Math.abs(fx - (h[0] + .5)) < .5 + .3 ? h[0] : Math.floor(fx), r = h && Math.abs(fz - (h[1] + .5)) < .5 + .3 ? h[1] : Math.floor(fz); return wallHold[i] = [c, r]; }), key = at.join();
    const m = m4c.m || (m4c.m = new THREE.Matrix4()), set = (wm, n, i, j, h) => { m.makeScale(1, h, 1); m.setPosition((i + .5) * t, hw * h / 2, (j + .5) * t); wm.setMatrixAt(n, m); };
    if (key !== cutRow) {
      const fresh = cutRow === -1; cutRow = key;
      if (!wallCur || fresh) { wallCur = wallM.map((wm, g) => new Float32Array(wallList[g].length).fill(1)); wallTgt = wallM.map((wm, g) => new Float32Array(wallList[g].length).fill(1)); }
      wallM.forEach((wm, g) => wallList[g].forEach(([i, j], n) => { wallTgt[g][n] = at.some(([col, row]) => j > row && Math.abs(i - col) <= 7 && j - row <= 6) ? .12 : 1; }));
      if (fresh) { wallM.forEach((wm, g) => { wallList[g].forEach(([i, j], n) => { wallCur[g][n] = wallTgt[g][n]; set(wm, n, i, j, wallCur[g][n]); }); wm.instanceMatrix.needsUpdate = true; }); wallAnim = false; return; }
      wallAnim = true;
    }
    if (!wallAnim) return; const step = Math.min(dt || .016, .05) * 6; let moving = false;
    wallM.forEach((wm, g) => { let ch = false; const cur = wallCur[g], tg = wallTgt[g];
      for (let n = 0; n < cur.length; n++) { const d = tg[n] - cur[n]; if (d === 0) continue; cur[n] = Math.abs(d) <= step ? tg[n] : cur[n] + Math.sign(d) * step; if (cur[n] !== tg[n]) moving = true; const [i, j] = wallList[g][n]; set(wm, n, i, j, cur[n]); ch = true; }
      if (ch) wm.instanceMatrix.needsUpdate = true; });
    if (!moving) wallAnim = false;
  }
  const pan = x => Math.max(-1, Math.min(1, (x - (view.cx || x)) / 5)) * .7;
  // 簡単なエフェクト（絵・破片の既存の部品だけ。進行には関係しない）。位置は出来事のプレイヤー／階段／生きているプレイヤーの中心
  function dgFx(e) {
    const p = e.pi != null ? w.pl[e.pi] : null, at = p ? [p.px, p.pz] : null;
    const mid = () => { const a = w.pl.filter(q => q.alive && !q.down); if (!a.length) return null; return [a.reduce((m, q) => m + q.px, 0) / a.length, a.reduce((m, q) => m + q.pz, 0) / a.length]; };
    const ring = (x, z, col, s) => C.fx('shock_ring', x, .03, z, { floor: 1, s: s || 2, col });
    switch (e.t) {
      case 'level': if (at) { ring(at[0], at[1], 0xffd400, 3); C.fx('ko_star', at[0], 1.4, at[1], { s: 2, col: 0xffe08a }); BELT.shards.spark(at[0], 1.2, at[1], true, 0xffe08a); } break;
      case 'pick': case 'share': if (at) { C.fx('ink_green', at[0], 1, at[1], { s: 1.3 }); BELT.shards.spark(at[0], 1, at[1], false, 0x8cff9c); } break;
      case 'equip': if (at) { ring(at[0], at[1], 0x9cd8ff, 1.6); BELT.shards.spark(at[0], 1, at[1], false, 0x9cd8ff); } break;
      case 'bag': case 'spare': { const r = (e.it && e.it.rar) | 0; if (at) { const col = [0xffffff, 0x6aa8ff, 0xffd84a, 0xff9a3a][r]; BELT.shards.spark(at[0], 1, at[1], r >= 2, col); if (r >= 2) ring(at[0], at[1], col, 1.4 + r * .4); } break; }
      case 'stairs': { const st = w.dg && w.dg.stairs; if (st) { ring(st.px, st.pz, 0x5ad8ff, 3); C.fx('ink_cyan', st.px, 1, st.pz, { s: 2 }); } break; }
      case 'wave': case 'cleared': case 'arenaOK': { const m = mid(); if (m) ring(m[0], m[1], e.t === 'wave' ? 0xff6a4a : 0x9cff9c, e.t === 'wave' ? 3.2 : 2.6); break; }
      case 'heatReady': if (at) { C.fx(C.fxPick('heat_flame_1', 'heat_flame_2'), at[0], .8, at[1], { s: 1.4, life: .6 }); ring(at[0], at[1], 0xffb060, 1.8); } break;
      case 'revive': if (at) { ring(at[0], at[1], 0x9cff9c, 2.4); C.fx('ink_green', at[0], 1, at[1], { s: 1.6 }); } break;
      case 'down': if (at) { C.fx(C.fxPick('dust_1', 'dust_2'), at[0], .35, at[1], { s: 1.4 }); } break;
      case 'wind': { const en = w.en.find(x => x.id === e.id); if (en) flashOn(en.f, 0xffe060); ring(e.x, e.z, 0xffe060, 1.2); break; } // 瓶投げの振りかぶり：黄色く光って輪が出る（投げる合図）
      case 'throw': C.sfx('block'); break;
      case 'projHit': BELT.shards.burst(e.x, .9, e.z, e.hit ? 12 : 6, { color: 0x9af09a, size: e.hit ? 1 : .7, power: e.hit ? .9 : .5 }); if (e.hit === 2) BELT.shards.spark(e.x, .9, e.z, false, 0xffffff, true); C.sfx(e.hit === 1 ? 'hitC' : 'block'); if (e.hit === 1) punch = Math.max(punch, .02); break; // hit：0＝壁・時間切れ、1＝当たった、2＝ガードで防いだ
      case 'fuse': ring(e.x, e.z, 0xff3020, 1.1 + e.n * .35); if (e.n === 0) C.sfx('rc'); break; // 爆弾魔の導火線：赤い輪が少しずつ大きくなる
      case 'bomb': punch = Math.max(punch, .08); C.fx('heat_burst', e.x, .04, e.z, { s: 2.2 }); ring(e.x, e.z, 0xff9040, 3); C.fx('heat_flame_1', e.x, .8, e.z, { s: 1.8, life: .5 }); C.sfx('heavy'); BELT.shards.burst(e.x, .7, e.z, 22, { color: 0xffb040, size: 1.2, power: 1.1 }); shake = Math.max(shake, .16); break;
      case 'perfect': { const m = mid(); if (m) { ring(m[0], m[1], 0xff6ad5, 3.4); C.fx('ko_star', m[0], 1.5, m[1], { s: 2.2, col: 0xff9ae5 }); BELT.shards.burst(m[0], 1.4, m[1], 20, { color: 0xff6ad5, size: 1, power: 1 }); punch = Math.max(punch, .035); } break; }
      case 'perk': if (at) { ring(at[0], at[1], 0xffd400, 2.4); C.fx('ko_star', at[0], 1.5, at[1], { s: 1.5, col: 0xffe08a }); BELT.shards.burst(at[0], 1.2, at[1], 12, { color: 0xffd400, size: .9, power: .8 }); } break;
      case 'rest': for (const q of w.pl) if (q.alive && !q.down) { ring(q.px, q.pz, 0x9cff9c, 2); C.fx('ink_green', q.px, 1, q.pz, { s: 1.2 }); BELT.shards.burst(q.px, .8, q.pz, 8, { color: 0x9cff9c, size: .8, power: .5 }); } break;
      case 'rescue': for (const q of w.pl) if (q.alive) { ring(q.px, q.pz, 0x9cff9c, 2.6); C.fx('ink_green', q.px, 1, q.pz, { s: 1.4 }); } break;
      case 'pcrush': if (at) { ring(at[0], at[1], 0xffb060, 2.4); BELT.shards.burst(at[0], .5, at[1], 8, { color: 0xffb060, size: .9, power: .8 }); shake = Math.max(shake, .05); punch = Math.max(punch, .03); } break;
      case 'second': if (at) { C.fx('ko_star', at[0], 1.3, at[1], { s: 1.6, col: 0xffe08a }); ring(at[0], at[1], 0xffffff, 2); } break;
    }
  }
  function onEvent(e) {
    switch (e.t) {
      case 'sfx': C.sfx(e.k); break;
      case 'spark': if (e.big && !e.blocked) punch = Math.max(punch, .03); BELT.shards.spark(e.x, e.y, e.z, e.big, e.col, e.blocked); C.fx(e.blocked ? 'guard' : 'hit', e.x, e.y, e.z, { s: e.big ? 1 : .7, col: e.blocked || !e.col ? 0xffffff : e.col }); break;
      case 'fxs': C.fx(e.k, e.x, e.y, e.z, e.o); break; // 格闘の芯から（カウンター・振りの軌跡・KO・雷神拳・土煙 など）
      case 'shake': shake = Math.max(shake, e.v); break;
      case 'crack': BELT.sound.thud('wood', .6, pan(e.x)); BELT.shards.burst(e.x, .5, e.z, 4, { color: 0xa07848, size: .6 }); break;
      case 'break': if (e.kind === 'glass') { BELT.sound.glass(.9, pan(e.x)); BELT.shards.burst(e.x, .6, e.z, 16, { color: 0xbfe8ff, size: 1.1, power: .8 }); } else { BELT.sound.thud('wood', 1.1, pan(e.x)); BELT.shards.burst(e.x, .4, e.z, 12, { color: 0xa07848, size: 1.3, power: .7 }); } break;
      case 'wall': punch = Math.max(punch, .04); C.fx('wall_crack', e.x, 1, e.z, { s: 1.5 }); C.sfx('heavy'); BELT.shards.burst(e.x, .7, e.z, 8, { color: 0x888070, size: .8, power: .6 }); break;
      case 'blast': punch = Math.max(punch, .08); C.fx('heat_burst', e.x, .04, e.z, { s: 2.8 }); C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 3.4, col: 0xff9040 }); C.fx('heat_flame_1', e.x, .8, e.z, { s: 2, life: .5 }); C.sfx('heavy'); C.sfx('rc'); BELT.shards.burst(e.x, .6, e.z, 26, { color: 0xff6a20, size: 1.4, power: 1.1 }); BELT.shards.burst(e.x, .5, e.z, 10, { color: 0x555555, size: 1, power: .8 }); shake = Math.max(shake, .16); break;
      case 'trap': BELT.shards.spark(e.x, .3, e.z, e.team === 0, 0xff4040); BELT.shards.burst(e.x, .2, e.z, 6, { color: 0xcfd2d8, size: .6, power: .6 }); C.sfx(e.team === 0 ? 'heavy' : 'block'); break;
      case 'altar': C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 2.6, col: 0xc02030 }); C.fx('ink_cyan', e.x, 1, e.z, { s: 1.4 }); C.sfx('rc'); BELT.shards.burst(e.x, .6, e.z, 18, { color: 0xc02030, size: 1, power: .9 }); break;
      case 'poison': BELT.shards.burst(e.x, .25, e.z, 4, { color: 0x66cc44, size: .7, power: .3 }); break;
      case 'rage': { punch = Math.max(punch, .08); const en = w.en.find(x => x.id === e.id); if (en) recolor(en.f, 0xc01818); C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 3.2, col: 0xff3020 }); C.fx('heat_burst', e.x, 1, e.z, { s: 2.2 }); C.sfx('heavy'); BELT.shards.burst(e.x, .9, e.z, 18, { color: 0xff3020, size: 1.2, power: 1 }); break; }
      case 'mimic': C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 2.4, col: 0xffc040 }); C.sfx('heavy'); BELT.shards.burst(e.x, .5, e.z, 16, { color: 0xa07848, size: 1.1, power: 1 }); break;
      case 'streak': if (e.n >= 5) { C.sfx('rc'); const p0 = w.pl.find(q => q.alive && !q.down) || w.pl[0]; C.fx('shock_ring', p0.px, .03, p0.pz, { floor: 1, s: 2 + Math.min(e.n, 12) * .15, col: e.n >= 8 ? 0xff6ad5 : 0xffd400 }); BELT.shards.burst(p0.px, 1.2, p0.pz, 10 + Math.min(e.n, 12), { color: e.n >= 8 ? 0xff6ad5 : 0xffd400, size: 1, power: .9 }); if (e.n >= 8) C.fx('ko_star', p0.px, 1.4, p0.pz, { s: 2.2, col: 0xff6ad5 }); punch = Math.max(punch, e.n >= 8 ? .07 : .045); } break;
      case 'bowl': C.fx(C.fxPick('dust_1', 'dust_2'), e.x, .35, e.z, { s: 1.3 }); C.sfx('heavy'); break;
      case 'clue': case 'challengeOK': case 'arenaOK': case 'solved': C.sfx('rc'); break;
      case 'allRange': C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 2.2, col: 0x5ad8ff }); C.fx('ink_cyan', e.x, 1, e.z, { s: 1.8 }); BELT.shards.spark(e.x, 1, e.z, true, 0x5ad8ff); C.sfx('rc'); shake = Math.max(shake, .08); break;
      case 'ko': { // 撃破の決め：星・破片・衝撃。強敵とボスはひと回り大きく
        const en = w.en.find(x => x.id === e.id), boss = en && DIA.ENEMIES[en.kind].boss, big = boss ? 3 : en && en.elite ? 2 : 1;
        C.sfx('heavy'); C.fx('ko_star', e.x, 1.1, e.z, { s: .9 + big * .5, col: 0xffe08a }); BELT.shards.burst(e.x, .9, e.z, 8 + big * 7, { color: 0xfff0b0, size: .9 + big * .2, power: .8 + big * .25 });
        if (big > 1) C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 1.8 + big * .6, col: boss ? 0xff5030 : 0xffd400 });
        shake = Math.max(shake, .04 + big * .03); punch = Math.max(punch, .03 + big * .02); break; }
      case 'dmg': { // 当たった瞬間のフラッシュ。自分が殴られたときは赤く光って、画面も少し寄る
        const list = e.team === 0 ? w.pl : w.en; let best = null, bd = .9; for (const q of list) { if (!q.alive || q.gone) continue; const d = Math.hypot(q.px - e.x, q.pz - e.z); if (d < bd) { bd = d; best = q; } }
        if (best && best.f.entry) flashOn(best.f, e.team === 0 ? 0xff4040 : 0xffffff); if (e.team === 0) punch = Math.max(punch, .025); else if (e.crit) punch = Math.max(punch, .03); break; }
      case 'unite': C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 4, col: 0xffd400 }); C.fx('ko_star', e.x, 1.2, e.z, { s: 3.2, col: 0xffe08a }); break;
      case 'boom': C.fx('heat_burst', e.x, .04, e.z, { s: 1.6 }); break;
      case 'bossKO': { const b = w.st.boss; if (b) { C.fx('ko_star', b.px, 1.2, b.pz, { s: 4 }); C.fx('floor_crack', b.px, .02, b.pz, { s: 2.6 }); C.fx('shock_ring', b.px, .03, b.pz, { floor: 1, s: 3.4 }); } break; }
      // 鉄拳らしさ（DESIGN 15章）
      case 'heatBurst': C.fx('heat_burst', e.x, .04, e.z, { s: 2.6 }); C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 2.8, col: 0xffb060 }); C.fx('heat_flame_1', e.x, .8, e.z, { s: 1.8, life: .6 }); C.sfx('rc'); BELT.shards.burst(e.x, .8, e.z, 22, { color: 0xff7a20, size: 1.2, power: 1 }); BELT.shards.spark(e.x, 1, e.z, true, 0xff9a3c); shake = Math.max(shake, .14); break;
      case 'heatSmash': { const p = w.pl[e.pi], a = p ? p.ang : 0; C.fx('heat_smash', e.x + Math.cos(a) * .9, 1, e.z + Math.sin(a) * .9, { s: 2.8 }); C.fx('floor_crack', e.x + Math.cos(a) * .9, .02, e.z + Math.sin(a) * .9, { s: 2.4 }); } C.sfx('rc'); BELT.shards.spark(e.x, 1.1, e.z, true, 0xffd400); break;
      case 'counter': C.sfx('hitC'); break;
      case 'parry': C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 2.6, col: 0xffd400 }); C.fx('ko_star', e.x, 1.3, e.z, { s: 1.6, col: 0xffe08a }); BELT.shards.spark(e.x, 1.1, e.z, true, 0xffe08a); C.sfx('block'); C.sfx('hitC'); break;
      case 'pctr': C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 2.2, col: 0xff7a20 }); BELT.shards.burst(e.x, 1.1, e.z, 14, { color: 0xffa040, size: 1, power: .9 }); C.sfx('rc'); break;
      case 'splat': C.fx('wall_crack', e.x, 1.1, e.z, { s: 1.9 }); C.sfx('heavy'); BELT.shards.burst(e.x, 1, e.z, 14, { color: 0x888070, size: 1, power: .7 }); shake = Math.max(shake, .1); break;
      case 'screw': C.fx('screw', e.x, 1, e.z, { s: 1.4 }); BELT.shards.spark(e.x, 1, e.z, true, 0x9cf0ff); break;
      case 'elec': C.fx('shock_ring', e.x, .03, e.z, { floor: 1, s: 1.6, col: 0x6ad5ff }); C.sfx('hitC'); for (let i = 0; i < 3; i++) BELT.shards.spark(e.x + (i - 1) * .15, .9 + i * .25, e.z, true, 0x6ad5ff); BELT.shards.burst(e.x, 1.2, e.z, 10, { color: 0x6ad5ff, size: .7, power: .9 }); shake = Math.max(shake, .1); break;
      case 'armor': C.fx('armor', e.x, 1.1, e.z, { s: 1.1 }); C.sfx('block'); BELT.shards.spark(e.x, 1, e.z, false, 0xffb060); break;
      case 'ten': { const p = w.pl[e.pi]; if (p) C.fx('ten_finish', p.px + Math.cos(p.ang) * .8, 1.1, p.pz + Math.sin(p.ang) * .8, { s: 2.2 }); } C.sfx('rc'); shake = Math.max(shake, .1); break;
      case 'pick': case 'equip': C.sfx('land'); break;
      case 'spawn': { const en = w.en.find(x => x.id === e.id); if (en) recolor(en.f, e.elite ? 0xe0b030 : DIA.ENEMIES[e.kind].color); break; }
    }
    dgFx(e); // 絵のなかった出来事に簡単なエフェクトを付ける
    if (BELT.sound.dg) BELT.sound.dg(e, pan(e.x != null ? e.x : (view.cx || 0))); // 音のなかった出来事に効果音を付ける（合成）
    DIA.hud.onEvent(e);
  }
  // 敵の色（入れ物を使い回すので、出てくるたびに塗り直す。tint と同じ 0.6 倍）
  // 殴られた瞬間に体が白く光る（自分は赤）。見た目だけ。色を覚えておいて、約0.1秒で元に戻す
  function flashOn(f, col) {
    let s = flashes.get(f);
    if (!s) { const mats = []; f.entry.scene.traverse(o => { if (!o.isMesh || o.userData.facePlate) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m && m.color && mats.push([m, m.color.clone()])); }); s = { t: 1, col: new THREE.Color(col), mats }; flashes.set(f, s); }
    s.t = 1; s.col.set(col);
  }
  function flashTick(dt) {
    for (const [f, s] of flashes) { s.t -= dt * 9; const k = Math.max(0, s.t) * .85; for (const [m, c0] of s.mats) m.color.copy(c0).lerp(s.col, k); if (s.t <= 0) flashes.delete(f); }
  }
  function recolor(f, col) { flashes.delete(f); const c = new THREE.Color(col).multiplyScalar(.6); f.entry.scene.traverse(o => { if (!o.isMesh || o.userData.facePlate) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.color && m.color.copy(c)); }); }
  let v1 = null;
  function project(x, y, z) { v1 = v1 || new THREE.Vector3(); v1.set(x, y, z).project(C.cam); return [(v1.x + 1) / 2, (1 - v1.y) / 2, v1.z]; }
  const monLoaded = () => [...monM.values()].filter(m => m.obj && m.obj.visible).length; // 確かめ用
  return { monLoaded, start, stop, frame, aim, render, renderSplit, project, HI, get view() { return view; } };
})();
