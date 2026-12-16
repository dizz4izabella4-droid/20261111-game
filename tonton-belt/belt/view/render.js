/* 見た目の層：舞台・格闘家・アイテム・壊せる物・投げた物の表示、カメラ、イベント（火花・音・破片）
   状態（world）は読むだけ。モーション（姿勢）は格闘の Fighter.render をそのまま使う（判定に影響しない） */
window.BELT = window.BELT || {};
BELT.view = (function () {
  let C, THREE, S, bg0 = null, w = null, root = null, secs = [], itemM = new Map(), projM = new Map(), propM = new Map(), hazM = new Map(), heldM = new Map(), shM = new Map(), view = { cx: null }, shake = 0, tSec = 0, fin = null, beatT = 0;
  const T = () => BELT.TUNING;
  const LMB = c => new THREE.MeshLambertMaterial({ color: c }), BSC = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
  const MAT = {};
  /* ---------- モンスター（「モンスターの巣」で作った GLB。表示だけ差し替える。判定は見えない人形のまま） ---------- */
  const MON = { buf: {}, free: {}, use: new Map() };
  function monBuf(file) { return MON.buf[file] || (MON.buf[file] = fetch('belt/assets/monsters/' + file).then(r => { if (!r.ok) throw new Error(file); return r.arrayBuffer(); }).catch(() => null)); }
  function monMake(D) { // 1体ぶん作る（同じ種類が同時に何体も出るので、毎回 GLB を読み直して別の骨格にする）
    const M = D.monster; return monBuf(M.file).then(ab => ab && new Promise(res => new THREE.GLTFLoader().parse(ab.slice(0), '', g => {
      const box3 = new THREE.Box3().setFromObject(g.scene), h = Math.max(.01, box3.max.y - box3.min.y), len = box3.max.z - box3.min.z;
      const k = Math.min(M.h / h, 2.6 / Math.max(.01, len)); // 横に長すぎる竜は長さで抑える
      const holder = new THREE.Group(), inner = new THREE.Group(); inner.add(g.scene); inner.scale.setScalar(k); holder.add(inner);
      g.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (m.metalness != null) m.metalness = 0; if (m.roughness != null) m.roughness = 1; }); } });
      const mixer = new THREE.AnimationMixer(g.scene), act = {}; for (const c of g.animations) act[c.name] = mixer.clipAction(c);
      for (const n of ['Attack', 'Hit', 'Die']) if (act[n]) { act[n].setLoop(THREE.LoopOnce); act[n].clampWhenFinished = true; }
      res({ file: M.file, obj: holder, mixer, act, cur: null, key: null });
    }, () => res(null))));
  }
  function monFor(e) { // 敵ごとの見た目。入れ物を使い回すので、種類が変わったら返して取り直す
    const D = BELT.ENEMIES[e.kind]; let u = MON.use.get(e.id);
    if (u && (!D || !D.monster || u.file !== D.monster.file)) { monRelease(e.id); u = null; }
    if (!D || !D.monster) return null;
    if (!u) { const pool = MON.free[D.monster.file] || (MON.free[D.monster.file] = []); u = pool.pop() || { file: D.monster.file, pending: true }; MON.use.set(e.id, u);
      if (u.pending && !u.loading) { u.loading = true; monMake(D).then(m => { if (m) Object.assign(u, m, { pending: false }); else u.failed = true; }); } }
    if (u.obj && !u.obj.parent && root) root.add(u.obj);
    return u;
  }
  function monRelease(id) { const u = MON.use.get(id); if (!u) return; MON.use.delete(id); if (u.obj && u.obj.parent) u.obj.parent.remove(u.obj); if (!u.failed) (MON.free[u.file] || (MON.free[u.file] = [])).push(u); }
  function monPlay(u, name, restart) { const a = u.act[name] || u.act.Idle; if (!a) return; if (u.cur === a && !restart) return; if (u.cur && u.cur !== a) u.cur.fadeOut(.12); a.reset().fadeIn(.12).play(); u.cur = a; }
  function monUpdate(e, u, dt) {
    if (u.obj && u.pk !== e.kind) { u.pk = e.kind; const d = BELT.ENEMIES[e.kind]; if (d) { paint(u.obj, d.colors ? d.colors[Math.abs(e.id | 0) % d.colors.length] : d.color, e.id); outline(u.obj); } } // 魔物も色と輪郭を付ける
    const f = e.f, st = f.state, z = w.M.z(e), sp = u.px == null || dt <= 0 ? 0 : Math.hypot(f.x - u.px, z - u.pz) / dt; u.px = f.x; u.pz = z; // 速さは位置の動きから（奥行きの移動も含める）
    let n = 'Idle', re = false;
    if (st === 'ko' || st === 'down' || e.down) n = 'Die';
    else if (st === 'hit' || st === 'thrown' || st === 'bgrab' || st === 'getup') n = 'Hit';
    else if (st === 'attack' || st === 'throw') { n = 'Attack'; if (f.atk !== u.atkRef) re = true; }
    else if (st === 'dash' || sp > 2.2) n = 'Run';
    else if (st === 'walk' || sp > .2) n = 'Walk';
    if (n === 'Hit' && u.hp != null && f.hp < u.hp) re = true; // 殴られるたびにのけぞりを最初から
    u.atkRef = f.atk; u.hp = f.hp;
    monPlay(u, n, re);
    if (n === 'Attack' && f.atk) { const d = f.atk.def, tot = (d.hits && d.hits[0] ? d.hits[0].st + d.hits[0].act : 10) + (d.rec || 12); u.cur.timeScale = Math.max(.6, Math.min(3, (u.cur.getClip().duration * 60) / Math.max(8, tot))); } else if (u.cur) u.cur.timeScale = 1;
    u.mixer.update(w.hitstop > 0 ? 0 : dt);
    u.obj.position.set(f.x, f.y, w.M.z(e)); u.obj.rotation.y = f.facing > 0 ? Math.PI / 2 : -Math.PI / 2; { const sc = e.scale || 1, bd = (BELT.ENEMIES[e.kind] || {}).body || [1, 1]; u.obj.scale.set(sc * bd[0], sc * bd[1], sc * bd[0]); }
  }
  function mat(key, make) { return MAT[key] || (MAT[key] = make()); }
  function tex(n, rx, ry, c) { return mat('t' + n + rx + ry + c, () => { const t = new THREE.TextureLoader().load('tex/' + n + '.jpg'); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return new THREE.MeshLambertMaterial({ map: t, color: c }); }); }
  function box(w_, h, d, m, x, y, z, p) { const o = new THREE.Mesh(new THREE.BoxGeometry(w_, h, d), m); o.position.set(x, y, z); (p || root).add(o); return o; }

  /* ---------- 効果（見た目だけ。状態は読むだけで書き換えない＝再生・判定に影響しない） ----------
     画面の板：フラッシュ（白・反転）・色ずれ・集中線。人：殴られた瞬間に白く光る。物：衝撃の輪・床のひび・土煙・吹き飛ぶ敵の残像。
     カメラ：強い一撃で少し傾く。音：コンボのヒット数で高くなる「キン」（view/sound.js の combo） */
  const FXS = { fl: 0, inv: 0, ab: 0, ln: 0, roll: 0, rollS: 1, mats: null, hp: new Map(), st: new Map(), glow: new Map(), rings: [], cracks: [], crackTex: null };
  // 仕上げのシェーダー。q＝画質（0 低＝今までの見た目／1 標準／2 高）。小さな画面でぱっと見て綺麗に見える「安い」仕掛け：
  //  にじみ（明るい所だけ周りの8点をぼかして足す）・色調（彩度・S字・影を青緑・明るい所を暖色）・ビネット・粒状感（グラデの段差をごまかす）・高では画面端の色ずれ
  const PLATE_FS = 'uniform sampler2D t; uniform vec2 res; uniform float crt; uniform float flip; uniform float fl; uniform float inv; uniform float ab; uniform float ln; uniform float tm; uniform float gt; uniform float q; uniform vec3 ga; uniform vec3 gb; uniform vec3 gk; uniform vec2 gc; uniform float gr; uniform sampler2D hero; uniform float hon; varying vec2 vUv;\n' +
    'float h1(float n){ return fract(sin(n) * 43758.5453); }\n' +
    'void main(){ vec2 uv = flip > 1.5 ? 1. - vUv : flip > .5 ? vec2(vUv.x, 1. - vUv.y) : vUv; vec3 c; vec2 dd = vUv - .5; float abq = ab + (q > 1.5 ? .7 * dot(dd, dd) : 0.);\n' +
    ' if (abq > .001) { vec2 o = (uv - .5) * abq * .028; c = vec3(texture2D(t, uv + o).r, texture2D(t, uv).g, texture2D(t, uv - o).b); } else c = texture2D(t, uv).rgb;\n' +
    ' if (q > 1.5) { vec2 pe = 1. / res; vec3 lw = vec3(.299, .587, .114); float e = max(abs(dot(texture2D(t, uv + vec2(pe.x, 0.)).rgb - texture2D(t, uv - vec2(pe.x, 0.)).rgb, lw)), abs(dot(texture2D(t, uv + vec2(0., pe.y)).rgb - texture2D(t, uv - vec2(0., pe.y)).rgb, lw))); c *= 1. - smoothstep(.3, .56, e) * .55; }\n' +
    ' if (q > .5) { vec2 px = 1. / res; vec3 a = texture2D(t, uv + px * vec2(1.5, 1.5)).rgb + texture2D(t, uv + px * vec2(-1.5, 1.5)).rgb + texture2D(t, uv + px * vec2(1.5, -1.5)).rgb + texture2D(t, uv + px * vec2(-1.5, -1.5)).rgb; vec3 b = texture2D(t, uv + px * vec2(3.5, 0.)).rgb + texture2D(t, uv + px * vec2(-3.5, 0.)).rgb + texture2D(t, uv + px * vec2(0., 3.5)).rgb + texture2D(t, uv + px * vec2(0., -3.5)).rgb; c += max((a + b) * .125 - .88, 0.) * (q > 1.5 ? 1. : .8); }\n' +
    ' if (crt > .5) { float y = fract(uv.y * res.y); c *= .72 + .28 * sin(y * 3.14159); vec2 d = vUv - .5; c *= 1.12 - dot(d, d) * 1.1; }\n' +
    ' if (hon > .5) { vec4 hc = texture2D(hero, uv); c = mix(c, hc.rgb, hc.a); }\n' + // 主人公（高解像度の別描き）を重ねる
    ' if (q > .5) { vec2 gd = (uv - gc) * vec2(res.x / res.y, 1.); c += gk * exp(-dot(gd, gd) / (gr * gr)); c = clamp(c, 0., 1.); float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, 1.06 + .04 * q); c = mix(c, c * c * (3. - 2. * c), .22); c += ga * (1. - l); c *= mix(vec3(1.), gb, l); c *= 1. - .1 * smoothstep(.6, 1., vUv.y) - .08 * smoothstep(.3, 0., vUv.y); c *= 1. - dot(dd, dd) * (crt > .5 ? .18 : .55); c += (h1(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233)) + floor(gt * 12.) * 17.1) - .5) * (.02 + .012 * q); }\n' +
    ' if (ln > .001) { vec2 d = (vUv - .5) * vec2(res.x / res.y, 1.); float a = atan(d.y, d.x), r = length(d), k = floor(a * 38.); float m = step(.6, h1(k * 7.13 + floor(tm * 18.) * 3.7)) * smoothstep(.28, .62, r - h1(k + 1.7) * .12); c = mix(c, vec3(1.), m * ln * .8); }\n' +
    ' c = inv > .5 ? mix(c, 1. - c, fl) : mix(c, vec3(1.), fl);\n' +
    ' gl_FragColor = vec4(c, 1.); }';
  function fxStart() {
    const P = C.PIX, m1 = P.scene.children[0], m2 = P.scene2 && P.scene2.children[0];
    if (!FXS.mats && m1) {
      const U = { fl: { value: 0 }, inv: { value: 0 }, ab: { value: 0 }, ln: { value: 0 }, tm: { value: 0 }, gt: { value: 0 }, q: { value: 0 }, ga: { value: new THREE.Vector3(-.012, .004, .02) }, gb: { value: new THREE.Vector3(1.015, 1, .975) }, gk: { value: new THREE.Vector3() }, gc: { value: new THREE.Vector2(.5, .5) }, gr: { value: .24 } };
      const mk = base => new THREE.ShaderMaterial({ uniforms: Object.assign({ t: base.uniforms.t, res: base.uniforms.res, crt: base.uniforms.crt, flip: base.uniforms.flip, hero: base.uniforms.hero, hon: base.uniforms.hon }, U), vertexShader: base.vertexShader, fragmentShader: PLATE_FS, depthTest: false, depthWrite: false });
      FXS.mats = { U, old1: m1.material, old2: m2 && m2.material, new1: mk(m1.material), new2: m2 && mk(m2.material) };
    }
    if (FXS.mats) { m1.material = FXS.mats.new1; if (m2 && FXS.mats.new2) m2.material = FXS.mats.new2; }
    FXS.fl = FXS.ab = FXS.ln = FXS.roll = 0; FXS.hp.clear(); FXS.st.clear(); FXS.glow.forEach((v, o) => glowSet(o, 0)); FXS.glow.clear();
    FXS.rings.forEach(r => r.m.parent && r.m.parent.remove(r.m)); FXS.cracks.forEach(r => r.m.parent && r.m.parent.remove(r.m)); FXS.rings = []; FXS.cracks = [];
  }
  function fxStop() {
    const P = C && C.PIX; if (P && FXS.mats) { P.scene.children[0].material = FXS.mats.old1; if (P.scene2 && P.scene2.children[0] && FXS.mats.old2) P.scene2.children[0].material = FXS.mats.old2; }
    FXS.glow.forEach((v, o) => glowSet(o, 0)); FXS.glow.clear();
  }
  // 画面の板への合図。fl：フラッシュの強さ（inv で反転）、ab：色ずれ、ln：集中線、roll：カメラの傾き
  function flash(v, inv) { if (v >= FXS.fl) { FXS.fl = v; FXS.inv = inv ? 1 : 0; } }
  const kick = v => { if (!REDUCED) shake = Math.max(shake, v); }; // 新しい演出の画面の揺れ（視覚効果を減らす設定では揺らさない）
  function chroma(v) { FXS.ab = Math.max(FXS.ab, v); }
  function lines(v) { FXS.ln = Math.max(FXS.ln, v); }
  function tilt(v) { FXS.rollS = -FXS.rollS; FXS.roll = FXS.rollS * Math.max(Math.abs(FXS.roll), v); }
  // 殴られた人を白く光らせる（材質の emissive を一瞬だけ上げて戻す）
  function glowSet(o, k) { o.traverse(n => { if (!n.isMesh || n.userData.facePlate) return; (Array.isArray(n.material) ? n.material : [n.material]).forEach(m => { if (!m.emissive) return; if (!m.userData.em0) m.userData.em0 = m.emissive.clone(); if (k > 0) m.emissive.setRGB(k, k, k); else m.emissive.copy(m.userData.em0); }); }); }
  function glow(o, life) { if (!o) return; FXS.glow.set(o, life); glowSet(o, .85); }
  // 衝撃の輪（床に寝かせた輪が広がって消える。使い回し）
  function ring(x, z, size, col) {
    if (C.fx('shock_ring', x, .03, z, { floor: 1, s: 1.1 * (size || 1), col: col || 0xfff2c0, life: .38 })) return; // 絵があれば絵の輪（2026-12-04）
    let r = FXS.rings.find(q => q.t >= q.life);
    if (!r) { if (FXS.rings.length >= 8) r = FXS.rings[0]; else { const m = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; r = { m }; FXS.rings.push(r); } }
    r.t = 0; r.life = .38; r.size = size || 1; r.m.material.color.setHex(col || 0xfff2c0); r.m.position.set(x, .03, z); if (r.m.parent !== root) root.add(r.m); r.m.visible = true;
  }
  // 床のひび（1枚の絵を向きと大きさを変えて使い回す。数秒で消える）
  function crackTex() {
    if (FXS.crackTex) return FXS.crackTex; const k = document.createElement('canvas'); k.width = k.height = 128; const g = k.getContext('2d'); g.strokeStyle = 'rgba(20,14,10,.9)'; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { let x = 64, y = 64, a = i / 9 * 6.283 + Math.random() * .4; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { a += (Math.random() - .5) * .9; const l = 6 + Math.random() * 9; x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineTo(x, y); g.lineWidth = Math.max(1, 3 - j * .5); } g.stroke(); }
    g.fillStyle = 'rgba(20,14,10,.6)'; g.beginPath(); g.arc(64, 64, 6, 0, 6.283); g.fill();
    return FXS.crackTex = new THREE.CanvasTexture(k);
  }
  function crack(x, z, size) {
    if (C.fx('floor_crack', x, .02, z, { s: 1.4 * (size || 1), life: 5 })) return; // 絵があれば絵のひび（2026-12-04）
    let r = FXS.cracks.find(q => q.t >= q.life);
    if (!r) { if (FXS.cracks.length >= 8) r = FXS.cracks.reduce((a, b) => a.t > b.t ? a : b); else { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; r = { m }; FXS.cracks.push(r); } }
    r.t = 0; r.life = 5; const s = 1.1 * (size || 1); r.m.scale.set(s, s, 1); r.m.rotation.z = Math.random() * 6.283; r.m.position.set(x, .015, z); r.m.material.opacity = 1; if (r.m.parent !== root) root.add(r.m); r.m.visible = true;
  }
  function fxFrame(dt) {
    // 人ごとの変化を見る：体力が減った＝殴られた、倒れた・着地した＝土煙
    for (const e of w.pl.concat(w.en)) {
      if (!e.alive || e.gone) { FXS.hp.delete(e.id); FXS.st.delete(e.id); continue; }
      const f = e.f, z = w.M.z(e), hp0 = FXS.hp.get(e.id), st0 = FXS.st.get(e.id); FXS.hp.set(e.id, f.hp); FXS.st.set(e.id, f.state);
      if (hp0 != null && f.hp < hp0) {
        const v = hp0 - f.hp, mu = MON.use.get(e.id); glow(mu && mu.obj && mu.obj.visible ? mu.obj : f.R.root, e.team === 0 ? .05 : .07);
        if (e.team === 1) { if (f.combo >= 2) BELT.sound.combo(f.combo, pan(f.x)); if (v >= 12) { chroma(Math.min(1, v / 22)); tilt(.025); } }
        else if (v >= 10) chroma(.5);
      }
      if (st0 != null && st0 !== f.state) {
        if (f.state === 'down' && st0 !== 'down') { BELT.shards.smoke(f.x, z, .45 * (e.scale || 1)); if (e.team === 1 && (f.combo || 0) >= 6) ring(f.x, z, .9, 0xe8dcc8); }
        else if (f.state === 'land' && e.team === 0) BELT.shards.smoke(f.x, z, .25);
      }
      // 吹き飛ぶ・浮いている敵の残像
      if (e.team === 1 && f.state === 'hit' && (f.y > .25 || e.fly) && (w.frame % 3 === 0)) BELT.shards.spark(f.x, f.y + .9 * (e.scale || 1), z, false, 0xdfe8ff);
    }
    // 光った人を戻す
    FXS.glow.forEach((v, o) => { v -= dt; if (v <= 0) { glowSet(o, 0); FXS.glow.delete(o); } else FXS.glow.set(o, v); });
    // 輪とひび
    for (const r of FXS.rings) if (r.t < r.life) { r.t += dt; const u = Math.min(1, r.t / r.life), s = (.25 + u * 2.1) * r.size; r.m.scale.set(s, s, s); r.m.material.opacity = (1 - u) * .9; if (u >= 1) r.m.visible = false; }
    for (const r of FXS.cracks) if (r.t < r.life) { r.t += dt; r.m.material.opacity = Math.min(1, (r.life - r.t) / 1.2); if (r.t >= r.life) r.m.visible = false; }
    // 画面の板
    FXS.fl = Math.max(0, FXS.fl - dt * 7); FXS.ab = Math.max(0, FXS.ab - dt * 4); FXS.ln = Math.max(0, FXS.ln - dt * 2.2);
    if (FXS.mats) { const U = FXS.mats.U; U.fl.value = FXS.fl; U.inv.value = FXS.inv; U.ab.value = FXS.ab; U.ln.value = FXS.ln; U.tm.value = performance.now() / 1000; U.q.value = QUAL.eff; }
  }
  function fxCamera() { if (Math.abs(FXS.roll) > .0005) { C.cam.rotateZ(FXS.roll); FXS.roll *= .86; } else FXS.roll = 0; }
  function start(world, core) {
    C = core; THREE = C.THREE; S = C.S; w = world; view = { cx: null }; shake = 0; endFinish();
    if (root) S.remove(root); root = new THREE.Group(); S.add(root); C.ROOM.visible = false;
    secs = w.stage.sections.map(() => null); itemM.clear(); projM.clear(); propM.clear(); hazM.clear(); heldM.forEach(m => m.parent && m.parent.remove(m)); heldM.clear(); shM.forEach(m => m.parent && m.parent.remove(m)); shM.clear();
    BELT.shards.init(C); for (const id of [...MON.use.keys()]) monRelease(id);
    for (const D of Object.values(BELT.ENEMIES)) if (D.monster) monBuf(D.monster.file); // 先に読んでおく
    for (const e of w.pl.concat(w.en)) { e.f.R.root.visible = false; }
    if (bg0 === null) bg0 = S.background; S.background = new THREE.Color(0x1d1a17);
    fxStart(); laneStart(); qualStart();
  }
  // とどめ：少しの間ゆっくりにして（main.js が slow を見る）、倒れる敵へ寄る
  function endFinish() { fin = null; if (C && C.cam.zoom !== 1) { C.cam.zoom = 1; C.cam.updateProjectionMatrix(); } }
  function finishCam(dt) {
    if (!fin) return; fin.t += dt; if (fin.t >= fin.life) { endFinish(); return; }
    const k = Math.min(1, fin.t / .15, (fin.life - fin.t) / .35), dx = Math.max(-2, Math.min(2, fin.x - view.cx));
    C.cam.position.x += dx * .55 * k; C.cam.zoom = 1 + (fin.zoom != null ? fin.zoom : fin.boss ? .45 : .28) * k; C.cam.updateProjectionMatrix();
  }
  function stop() { endFinish(); fxStop(); laneStop(); qualClear(); C && C.fxClear(); for (const id of [...MON.use.keys()]) monRelease(id); if (root) S.remove(root); root = null; BELT.shards.dispose(); heldM.forEach(m => m.parent && m.parent.remove(m)); heldM.clear(); shM.forEach(m => m.parent && m.parent.remove(m)); shM.clear(); if (C) { C.ROOM.visible = true; if (bg0 !== null) S.background = bg0; bg0 = null; } }

  /* ---------- ライン表示（見た目だけ。状態は読むだけ＝再生・判定に影響しない。2026-12-08） ----------
     影は使わない方針（方針書 4-1）なので、平らな板で「どのラインにいるか」を見せる。
     ① 床の3本の線：味方のいるラインは味方の色（1P 水色・2P 橙）で明るく
     ② 足元の丸（影の代わり）：ジャンプ・浮かされ中も床に残り、高いほど小さく薄い。味方には色の輪
        敵は味方と同じラインにいる間だけ赤い輪（＝殴り合えるライン。判定と同じ e.lane を見る）
     ③ ライン移動の行き先の輪（移動中だけ。ライン飛ばしも同じ）
     ポーズの「ライン表示」で切る（localStorage crimeFightG.beltLane。既定は ON） */
  const LGS = { g: null, strips: [], bases: [], marks: new Map(), geo: null, tex: null, on: true };
  const LANE_KEY = 'crimeFightG.beltLane';
  function laneLoad() { try { return localStorage.getItem(LANE_KEY) !== '0'; } catch (e) { return true; } }
  function setLane(on) { LGS.on = !!on; try { localStorage.setItem(LANE_KEY, on ? '1' : '0'); } catch (e) { } if (LGS.g) LGS.g.visible = LGS.on; }
  function laneDashTex(len) { // 1m ごとに「線・すき間」。線は世界に固定（ついてくる板の位置を整数にそろえる）
    if (LGS.tex) return LGS.tex;
    const k = document.createElement('canvas'); k.width = 64; k.height = 4; const g = k.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 44, 4);
    const tx = new THREE.CanvasTexture(k); tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.ClampToEdgeWrapping; tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; tx.repeat.set(len, 1);
    return LGS.tex = tx;
  }
  const flatMat = (col, o) => BSC(col, Object.assign({ transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, o || {}));
  function laneStart() {
    laneStop(); const G = T().laneGuide; LGS.on = laneLoad();
    LGS.g = new THREE.Group(); LGS.g.visible = LGS.on; root.add(LGS.g);
    LGS.geo = { disc: new THREE.CircleGeometry(.5, 20), ring: new THREE.RingGeometry(.3, .5, 24), strip: new THREE.PlaneGeometry(G.len, G.lineW), base: new THREE.PlaneGeometry(G.len, G.lineW * 2) };
    const strip = (geo, col, y, ro, z) => { const m = new THREE.Mesh(geo, flatMat(col, { map: laneDashTex(G.len) })); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.renderOrder = ro; LGS.g.add(m); return m; };
    LGS.bases = T().laneZ.map(z => strip(LGS.geo.base, 0x000000, .018, 1, z)); // 暗い縁取り
    LGS.strips = T().laneZ.map(z => strip(LGS.geo.strip, 0xffffff, .022, 1, z)); // 明るい線
  }
  function laneStop() {
    if (LGS.g && LGS.g.parent) LGS.g.parent.remove(LGS.g);
    if (LGS.geo) for (const k in LGS.geo) LGS.geo[k].dispose();
    if (LGS.tex) LGS.tex.dispose();
    LGS.g = null; LGS.geo = null; LGS.tex = null; LGS.strips = []; LGS.bases = []; LGS.marks = new Map();
  }
  function laneMark(e) {
    let m = LGS.marks.get(e.id); if (m) return m;
    const mk = (geo, col, ro) => { const o = new THREE.Mesh(geo, flatMat(col)); o.rotation.x = -Math.PI / 2; o.renderOrder = ro; o.visible = false; LGS.g.add(o); return o; };
    m = { sh: mk(LGS.geo.disc, 0x000000, 2), rg: mk(LGS.geo.ring, 0xffffff, 3), ds: mk(LGS.geo.ring, 0xffffff, 3) };
    LGS.marks.set(e.id, m); return m;
  }
  function laneFrame() {
    if (!LGS.g) return; const G = T().laneGuide, L = T().laneZ, M = w.M;
    const show = LGS.on && !w.st.over && !w.st.clear; LGS.g.visible = show; if (!show) return;
    // ① 線：味方のいるラインを味方の色で
    const mine = [null, null, null]; w.pl.forEach((p, i) => { if (p.alive && !p.down && !mine[p.lane]) mine[p.lane] = G.col[i % G.col.length]; });
    const cx = Math.round(view.cx == null ? w.st.cx : view.cx);
    LGS.strips.forEach((m, i) => { m.position.x = cx; m.material.color.setHex(mine[i] != null ? mine[i] : 0xffffff); m.material.opacity = mine[i] != null ? G.mineA : G.lineA; });
    LGS.bases.forEach((m, i) => { m.position.x = cx; m.material.opacity = G.baseA * (mine[i] != null ? 1.5 : 1); });
    // ② ③ 足元の丸・輪・行き先
    const here = new Set(w.pl.filter(p => p.alive && !p.down).map(p => p.lane)), pulse = .55 + .45 * Math.sin(w.frame * .5), seen = new Set();
    for (const e of w.pl.concat(w.en)) {
      const f = e.f; if (!e.alive || e.gone) continue; seen.add(e.id);
      const m = laneMark(e), pi = e.team === 0 ? w.pl.indexOf(e) : -1, ko = f.state === 'ko', y = Math.max(0, f.y || 0), k = 1 / (1 + y * .7);
      const fade = e.team === 1 && ko ? Math.max(0, Math.min(1, (T().koRemoveF - e.koT) / 30)) : 1; // 倒れた敵は消えるまでに薄くなる
      const s = G.shadowR * 2 * (e.scale || 1) * k, z = M.z(e);
      m.sh.visible = true; m.sh.position.set(f.x, .025, z); m.sh.scale.set(s, s * .62, 1); m.sh.material.opacity = G.shadowA * k * fade;
      const ringCol = e.team === 0 ? G.col[pi % G.col.length] : here.has(e.lane) ? G.threat : null;
      if (ringCol != null && !ko) { m.rg.visible = true; m.rg.position.set(f.x, .03, z); m.rg.scale.set(s * 1.3, s * .8, 1); m.rg.material.color.setHex(ringCol); m.rg.material.opacity = G.ringA * k * (e.down ? .35 : 1); } else m.rg.visible = false;
      if (e.lm && !ko) { const dc = e.team === 0 ? ringCol : here.has(e.lm.to) ? G.threat : G.calm, ds = G.shadowR * 2 * (e.scale || 1);
        m.ds.visible = true; m.ds.position.set(f.x, .03, L[e.lm.to]); m.ds.scale.set(ds * 1.3, ds * .8, 1); m.ds.material.color.setHex(dc); m.ds.material.opacity = G.destA * pulse; } else m.ds.visible = false;
    }
    for (const [id, m] of LGS.marks) if (!seen.has(id)) { m.sh.visible = m.rg.visible = m.ds.visible = false; }
  }

  /* ---------- 画質（見た目だけ。状態は読むだけ＝再生・判定に影響しない。2026-12-08） ----------
     小さな画面（携帯）で「ぱっと見て綺麗」に見える安い仕掛けを段階で足す。よく見ると手抜き（ほこりは数十個の点、光の筋は透ける板、霧は距離で壁を薄く染めるだけ）。
     0 低：今までの見た目（何も足さない）
     1 標準：仕上げのシェーダー（にじみ・色調・ビネット・粒状感）＋奥の霧＋舞うほこり
     2 高：さらに画面端の色ずれ・強いにじみ＋壁に差す光の筋＋ほこりを増やす
     端末が重くなって核が内部解像度を下げたとき（C.PIX.lvl）は、画質も同じだけ自動で下げる（eff）。ポーズの「画質」で切り替え（localStorage crimeFightG.beltQuality。既定は 標準） */
  const GLOW = { a: 0, x: .5, y: .5, c: [1, .5, .1] }, GRADES = [{ ga: [-.012, .004, .02], gb: [1.015, 1, .975] }, { ga: [-.02, .006, .036], gb: [.985, 1.005, 1.035] }]; // 必殺の光の状態／ステージごとの色調（0 暖色の殺人現場・1 寒色寄りの港）
  const QUAL = { q: 1, eff: 1, built: -1, g: null, dust: null, dustN: 0, shafts: [], tex: null, base: null, fog: false, ao: null, aoTex: null, lands: 0 };
  const QUAL_KEY = 'crimeFightG.beltQuality', QUAL_NAMES = ['低', '標準', '高'];
  // 端末の「視覚効果を減らす」設定（prefers-reduced-motion）がオンのときは、カメラの揺れ・粒のちらつき・光の筋の明滅をやめ、必殺の光を弱める（酔いやすい人への配慮）
  let REDUCED = (() => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } })();
  function qualLoad() { try { const v = localStorage.getItem(QUAL_KEY); return v === null ? 1 : Math.max(0, Math.min(2, +v | 0)); } catch (e) { return 1; } }
  function setQuality(n) { QUAL.q = Math.max(0, Math.min(2, n | 0)); try { localStorage.setItem(QUAL_KEY, String(QUAL.q)); } catch (e) { } }
  const qualEff = () => Math.max(0, Math.min(QUAL.q, 2 - Math.max(0, ((C && C.PIX && C.PIX.lvl) || 0) - 2)));
  function qualClear() {
    if (QUAL.g && QUAL.g.parent) QUAL.g.parent.remove(QUAL.g);
    if (QUAL.dust) { QUAL.dust.geometry.dispose(); QUAL.dust.material.dispose(); }
    QUAL.shafts.forEach(m => m.material.dispose()); if (QUAL.shafts.length) QUAL.shafts[0].geometry.dispose();
    if (QUAL.tex) QUAL.tex.dispose();
    if (QUAL.ao) { QUAL.ao.geometry.dispose(); QUAL.ao.material.dispose(); } if (QUAL.aoTex) QUAL.aoTex.dispose(); QUAL.ao = null; QUAL.aoTex = null;
    QUAL.g = null; QUAL.dust = null; QUAL.dustN = 0; QUAL.shafts = []; QUAL.tex = null; QUAL.base = null; QUAL.built = -1;
    if (QUAL.fog) { S.fog = null; QUAL.fog = false; }
  }
  function qualBuild(eff) {
    qualClear(); QUAL.built = eff; if (eff < 1 || !root) return;
    const Tn = T(), bg = S.background && S.background.isColor ? S.background.clone() : new THREE.Color(0x2a241e);
    S.fog = new THREE.Fog(bg, Tn.camDist + .2, Tn.camDist + (eff > 1 ? 6.5 : 8)); QUAL.fog = true; // 奥の壁だけ少し霞ませる（人・手前の床は霧の外）
    QUAL.g = new THREE.Group(); root.add(QUAL.g);
    // 壁の根元の影：壁と床の境目に細い暗いグラデーションを置く（家具や壁が床に落ち着いて見える）
    const ak = document.createElement('canvas'); ak.width = 4; ak.height = 64; const ag = ak.getContext('2d'), agr = ag.createLinearGradient(0, 0, 0, 64); agr.addColorStop(0, 'rgba(0,0,0,0)'); agr.addColorStop(1, 'rgba(0,0,0,1)'); ag.fillStyle = agr; ag.fillRect(0, 0, 4, 64);
    QUAL.aoTex = new THREE.CanvasTexture(ak); QUAL.ao = new THREE.Mesh(new THREE.PlaneGeometry(16, .95), new THREE.MeshBasicMaterial({ map: QUAL.aoTex, color: 0x000000, transparent: true, opacity: .42, depthWrite: false, fog: false })); QUAL.ao.renderOrder = 0; QUAL.ao.position.set(0, .47, -1.72); QUAL.g.add(QUAL.ao);
    // 舞うほこり：点を数十個、ゆっくり漂わせるだけ（加算で光る）
    const n = eff > 1 ? 80 : 44, pos = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) base.push({ x: Math.random() * 11, y: .15 + Math.random() * 3.1, z: -2.2 + Math.random() * 4.4, a: Math.random() * 6.28, b: Math.random() * 6.28 });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dm = new THREE.PointsMaterial({ color: 0xffe9c0, size: .032, transparent: true, opacity: eff > 1 ? .45 : .38, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    QUAL.dust = new THREE.Points(geo, dm); QUAL.dust.frustumCulled = false; QUAL.dust.renderOrder = 4; QUAL.g.add(QUAL.dust); QUAL.dustN = n; QUAL.base = base;
    if (eff > 1) { // 壁に差す光の筋：縦に薄れるだけの透ける板を斜めに3枚
      const k = document.createElement('canvas'); k.width = 32; k.height = 64; const g = k.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 64);
      g.globalCompositeOperation = 'destination-in'; const gx = g.createLinearGradient(0, 0, 32, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(.5, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gx; g.fillRect(0, 0, 32, 64);
      QUAL.tex = new THREE.CanvasTexture(k); const sg = new THREE.PlaneGeometry(2.1, 6.5);
      [-3.4, .1, 3.5].forEach((x, i) => { const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: QUAL.tex, color: 0xfff0c8, transparent: true, opacity: .1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.rotation.z = -.38; m.userData = { x, i }; m.renderOrder = 0; QUAL.g.add(m); QUAL.shafts.push(m); });
    }
  }
  function glowPulse(x, y, z, hex, amt) { if (QUAL.eff < 1) return; const p = project(x, y, z); GLOW.x = p[0]; GLOW.y = 1 - p[1]; GLOW.c = [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]; GLOW.a = Math.max(GLOW.a, amt * (QUAL.eff > 1 ? 1.25 : 1) * (REDUCED ? .5 : 1)); } // 必殺の発動・当たりで、その位置から色つきの光がふわっと広がる（画面の仕上げで足すだけ）
  // 倒れて床に落ちた瞬間（状態が down に変わったとき）の衝撃の輪と小さな揺れ（標準以上。状態は読むだけ）
  const DST = new Map();
  function downFrame() {
    for (const e of w.pl.concat(w.en)) { const s = e.alive ? e.f.state : null, was = DST.get(e.id); DST.set(e.id, s);
      if (s === 'down' && was && was !== 'down' && was !== 'getup') { QUAL.lands++; if (QUAL.eff >= 1) { const big = e.team === 1 && (e.scale || 1) > 1.2; ring(e.f.x, w.M.z(e), big ? 1.6 : 1.0, 0xcfc0a0); kick(big ? .07 : .03); } } }
  }
  function qualStart() { QUAL.q = qualLoad(); DST.clear(); QUAL.built = -1; GLOW.a = 0; }
  function qualUniforms() {
    if (!FXS.mats) return; const U = FXS.mats.U; U.gt.value = REDUCED ? 0 : performance.now() / 1000; const g = GRADES[Math.min(GRADES.length - 1, w.stageNo | 0)]; U.ga.value.set(g.ga[0], g.ga[1], g.ga[2]); U.gb.value.set(g.gb[0], g.gb[1], g.gb[2]);
    GLOW.a *= .88; if (GLOW.a < .01) GLOW.a = 0; U.gk.value.set(GLOW.c[0], GLOW.c[1], GLOW.c[2]).multiplyScalar(GLOW.a * .35); U.gc.value.set(GLOW.x, GLOW.y); U.gr.value = .16 + .14 * (1 - GLOW.a);
  }
  function qualFrame() {
    QUAL.eff = qualEff(); qualUniforms(); if (!root) return; if (QUAL.built !== QUAL.eff) qualBuild(QUAL.eff);
    if (!QUAL.g) return; const cx = view.cx == null ? w.st.cx : view.cx, tm = performance.now() / 1000;
    if (QUAL.dust) { const a = QUAL.dust.geometry.attributes.position.array; QUAL.base.forEach((b, i) => { const rel = (((b.x - cx * .15) % 11) + 11) % 11 - 5.5; a[i * 3] = cx + rel + Math.sin(tm * .3 + b.a) * .25; a[i * 3 + 1] = (b.y + tm * .035) % 3.3 + Math.sin(tm * .5 + b.b) * .08; a[i * 3 + 2] = b.z; }); QUAL.dust.geometry.attributes.position.needsUpdate = true; }
    if (QUAL.ao) QUAL.ao.position.x = cx;
    QUAL.shafts.forEach(m => { m.position.set(cx * .9 + m.userData.x, 2.4, -1.7); m.material.opacity = .2 + (REDUCED ? 0 : .06) * Math.sin(tm * .35 + m.userData.i * 2.1); });
  }

  /* ---------- 舞台（区画ごとに作り、通り過ぎたら消す） ---------- */
  function buildSection(i) {
    const s = w.stage.sections[i], g = new THREE.Group(), L = T().laneZ, x0 = s.x0, x1 = s.x1, W = x1 - x0, cx = (x0 + x1) / 2, back = L[0] - 1.4;
    root.add(g);
    const PAL = { alley: [0x55524e, 0x6a3a2a], dock: [0x44484c, 0x24405a], inside: [0xb59a82, 0x9aa08e], boss: [0x7a6a5a, 0x6a5868], warehouse: [0x6e6a64, 0x56606a], office: [0x5e5048, 0x4a3c4c], yard: [0x4a4846, 0x34404c], lot: [0x4a4c50, 0x2e3846], factory: [0x5c5852, 0x4c565e], furnace: [0x3c302c, 0x5c2e1e] }[s.look] || [0xb59a82, 0x9aa08e];
    if (s.look === 'alley' || s.look === 'dock' || s.look === 'yard' || s.look === 'lot') {
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, 9), tex('plaster', W / 2, 4.5, PAL[0])); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0, 1); g.add(fl);
      box(W, 4.5, .3, tex('wood', W / 3, 1.5, PAL[1]), cx, 2.25, back, g);
      if (s.look === 'dock') for (let x = x0 + 1.5; x < x1; x += 4.3) { box(1.1, 1.1, 1.1, LMB(0x7a5a3a), x, .55, back + .8, g); if ((x | 0) % 2) box(.9, .9, .9, LMB(0x8a6a44), x + .1, 1.55, back + .8, g); } // 積んだ木箱 // レンガ風の壁
      if (s.look === 'yard') for (let x = x0 + 2; x < x1; x += 3.6) { box(.6, .9, .6, LMB((x | 0) % 2 ? 0x2f5aa0 : 0x8a3a2a), x, .45, back + .8, g); if ((x | 0) % 3 === 0) box(.22, 1.1, .22, LMB(0x3a8a5a), x + .6, .55, back + .8, g); } // 資材置き場：積んだドラム缶とボンベ
      if (s.look === 'lot') for (let x = x0 + 1.0; x < x1; x += 2.6) box(.12, .02, 3.4, BSC(0xe4e4e4), x, .02, 0, g); // 駐車場：白い線
      box(W, .12, .4, LMB(0x3c3a36), cx, .06, L[2] + 1.2, g); // 歩道の縁
      if (s.look === 'alley') {
      for (let x = x0 + 1; x < x1; x += 3.2) box(.06, .9, .06, LMB(0xd8c020), x, .45, L[0] - .8, g);
      const tape = box(W, .08, .02, BSC(0xffd400), cx, .82, L[0] - .78, g); tape.userData.tape = true; // KEEP OUT テープ
      const k = document.createElement('canvas'); k.width = 512; k.height = 32; const x = k.getContext('2d'); x.fillStyle = '#ffd400'; x.fillRect(0, 0, 512, 32); x.fillStyle = '#111'; x.font = 'bold 22px sans-serif'; for (let i = 0; i < 4; i++) x.fillText('KEEP OUT', 6 + i * 128, 24);
      const t = new THREE.CanvasTexture(k); t.wrapS = THREE.RepeatWrapping; t.repeat.set(W / 4, 1); tape.material = new THREE.MeshBasicMaterial({ map: t }); tape.scale.y = 1.6;
      }
    } else {
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, 9), tex('floor', W / 1.5, 6, PAL[0])); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, 0, 1); g.add(fl);
      box(W, 3.4, .25, tex('wallpaper', W / 2.4, 1.3, PAL[1]), cx, 1.7, back, g);
      box(W, .85, .05, tex('wainscot', W / 1.2, .7, 0xb0a090), cx, .425, back + .14, g);
      box(.25, 3.4, 4, tex('plaster', 1, 1, 0x8a8478), x0, 1.7, back + 2, g);
      if (i === w.stage.sections.length - 1) box(.25, 3.4, 4, tex('plaster', 1, 1, 0x8a8478), x1, 1.7, back + 2, g);
      if (s.look === 'warehouse') for (let x = x0 + 2; x < x1; x += 5.5) { box(2.2, .08, .7, LMB(0x3a3a40), x, 1.2, back + .5, g); box(2.2, .08, .7, LMB(0x3a3a40), x, 2.2, back + .5, g); box(.6, .5, .5, LMB(0x8a6a44), x - .5, 1.5, back + .5, g); box(.5, .6, .5, LMB(0x7a5a3a), x + .6, .3, back + .5, g); } // 棚
      if (s.look === 'factory') { box(W, .18, .18, LMB(0x6a6e74), cx, 2.7, back + .3, g); box(W, .12, .12, LMB(0x8a6a2a), cx, 2.3, back + .3, g); box(W, .3, .9, LMB(0x2e2e34), cx, .15, back + .9, g); for (let x = x0 + 3; x < x1; x += 6) box(.25, 2.8, .25, LMB(0x4a4e54), x, 1.4, back + .3, g); } // 工場：天井の配管・ベルトコンベア・支柱
      if (s.look === 'furnace') { box(W * .7, 1.5, .08, BSC(0xff7a20), cx, 1.5, back + .16, g); box(W * .7, .1, .1, LMB(0x2a2022), cx, 2.35, back + .2, g); box(W * .7, .1, .1, LMB(0x2a2022), cx, .7, back + .2, g); } // 溶鉱炉：奥で燃える炉
      // チョーク線（殺人現場）
      if (s.look === 'inside') { const chalk = new THREE.LineBasicMaterial({ color: 0xe8e6df }), pts = [[0, 0], [.6, .1], [1.1, -.2], [1.6, .3], [1.2, .5], [.5, .45], [0, .3]].map(p => new THREE.Vector3(x0 + 9 + p[0], .014, L[1] + p[1] - .2)); g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), chalk)); }
    }
    return g;
  }
  /* ---------- 壊せる物 ---------- */
  function propMesh(pr) {
    const P = BELT.PROPS[pr.kind], g = new THREE.Group(), z = T().laneZ[pr.lane], glassM = mat('glass', () => BSC(0xa8d8ff, { transparent: true, opacity: .45, depthWrite: false })), frame = mat('frame', () => LMB(0x3a332c));
    const backZ = pr.lane === 0 ? T().laneZ[0] - 1.25 : z;
    switch (P.look) {
      case 'police': box(3.2, 1.0, 1.6, LMB(0x2a2d33), pr.x, .65, backZ + .5, g); box(3.0, .5, 1.5, LMB(0x111111), pr.x, .9, backZ + .5, g).scale.set(1, .3, 1); box(1.6, .5, 1.4, LMB(0x07080a), pr.x, 1.35, backZ + .5, g);
        g.userData.glass = box(1.2, .45, .02, glassM, pr.x, 1.35, backZ + 1.22, g); box(.3, .1, .3, BSC(0xff2020), pr.x - .2, 1.65, backZ + .5, g); box(.3, .1, .3, BSC(0x2050ff), pr.x + .2, 1.65, backZ + .5, g); break;
      case 'streetLight': box(.1, 2.6, .1, frame, pr.x, 1.3, backZ + .6, g); g.userData.glass = box(.4, .3, .3, BSC(0xfff2c0), pr.x, 2.4, backZ + .6, g); break;
      case 'trash': g.userData.glass = box(.5, .9, .5, LMB(0x3d4a3a), pr.x, .45, z - .1, g); break;
      case 'window': box(1.6, 1.4, .08, frame, pr.x, 1.5, backZ + .05, g); g.userData.glass = box(1.4, 1.2, .03, glassM, pr.x, 1.5, backZ + .12, g); break;
      case 'showcase': box(1.3, .3, .6, frame, pr.x, .15, backZ + .4, g); g.userData.glass = box(1.2, .9, .55, glassM, pr.x, .75, backZ + .4, g); box(.3, .2, .2, BSC(0xe8c040), pr.x, .45, backZ + .4, g); break;
      case 'mirror': box(.9, 1.4, .06, frame, pr.x, 1.25, backZ + .05, g); g.userData.glass = box(.8, 1.3, .03, BSC(0xdfe8ee), pr.x, 1.25, backZ + .1, g); break;
      case 'aquarium': box(1.1, .6, .6, frame, pr.x, .3, backZ + .4, g); g.userData.glass = box(1.0, .7, .55, BSC(0x2f9ad0, { transparent: true, opacity: .55, depthWrite: false }), pr.x, .95, backZ + .4, g); break;
      case 'crate': g.userData.glass = box(.7, .7, .7, LMB(0x9a6a3a), pr.x, .35, (pr.lane === 0 ? backZ + .3 : z), g); break;
      case 'fluorescent': g.userData.glass = box(1.2, .06, .12, BSC(0xf4fff8), pr.x, 2.45, z, g); break;
      case 'barrel': { const zb = pr.lane === 0 ? backZ + .3 : z, m1 = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .9, 12), mat('barrel', () => LMB(0x8a1810))); m1.position.set(pr.x, .45, zb); g.add(m1); g.userData.glass = m1;
        const m2 = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .12, 12), mat('barrelBand', () => BSC(0xffd400))); m2.position.set(0, .1, 0); m1.add(m2); break; } // 赤い樽に黄色い帯（爆発物）
      case 'car': { const zb = pr.lane === 0 ? backZ + .3 : z, grp = new THREE.Group(); grp.position.set(pr.x, 0, zb);
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, .5, 1.05), LMB(0x2a6aa8)); body.position.y = .5; const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, .42, .9), LMB(0x1c4a78)); cab.position.set(-.1, .95, 0); grp.add(body, cab);
        const wh = mat('carWheel', () => LMB(0x151515)); for (const [dx, dz] of [[-.75, .5], [.75, .5], [-.75, -.5], [.75, -.5]]) { const wm = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .16, 10), wh); wm.rotation.x = Math.PI / 2; wm.position.set(dx, .27, dz); grp.add(wm); }
        g.add(grp); g.userData.glass = grp; g.userData.car = [body, cab]; break; } // ボーナスの車：壊れるほど暗くなり、煙と火花が出る
      case 'monitor': box(1.0, .8, .12, frame, pr.x, 1.2, backZ + .05, g); g.userData.glass = box(.85, .62, .03, BSC(0x7fd0a8, { transparent: true, opacity: .55, depthWrite: false }), pr.x, 1.2, backZ + .13, g); break;
      case 'bigWindow': box(3.2, 2.5, .1, frame, pr.x, 1.45, backZ, g); g.userData.glass = box(3.0, 2.3, .03, BSC(0x88b8e8, { transparent: true, opacity: .4, depthWrite: false }), pr.x, 1.45, backZ + .08, g); break;
    }
    root.add(g); return g;
  }
  function propBroken(pr) { const m = propM.get(pr.id); if (!m || m.userData.done) return; m.userData.done = true; const gl = m.userData.glass; if (gl) { gl.visible = false; if (BELT.PROPS[pr.kind].look === 'trash') { gl.visible = true; gl.scale.y = .5; gl.position.y = .22; gl.rotation.z = .4; } if (BELT.PROPS[pr.kind].look === 'car') { gl.visible = true; gl.scale.y = .5; gl.rotation.z = 0; gl.traverse(o => { if (o.material && o.material.color) o.material.color.setHex(0x141416); }); } } } // 割れた枠だけ残す
  /* ---------- ステージの仕掛け（見た目だけ。位置と周期は状態の hz、時刻は w.score.frames から） ---------- */
  function hazMake(h) {
    const g = new THREE.Group(), z = T().laneZ[h.lane];
    if (h.kind === 'conveyor') { // 床に敷いた帯。矢印が流れる向きへ動く
      const len = h.x1 - h.x0, k = document.createElement('canvas'); k.width = 128; k.height = 64; const c = k.getContext('2d');
      c.fillStyle = '#26262c'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#e8b820'; c.fillRect(0, 0, 128, 4); c.fillRect(0, 60, 128, 4);
      for (let i = 0; i < 2; i++) { const x = i * 64 + 14; c.beginPath(); if (h.dir > 0) { c.moveTo(x, 12); c.lineTo(x + 22, 32); c.lineTo(x, 52); c.lineTo(x + 12, 52); c.lineTo(x + 34, 32); c.lineTo(x + 12, 12); } else { c.moveTo(x + 34, 12); c.lineTo(x + 12, 32); c.lineTo(x + 34, 52); c.lineTo(x + 22, 52); c.lineTo(x, 32); c.lineTo(x + 22, 12); } c.closePath(); c.fill(); }
      const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(len, 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, .86), new THREE.MeshBasicMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -1 })); m.rotation.x = -Math.PI / 2; m.position.set((h.x0 + h.x1) / 2, .02, z); g.add(m); g.userData.tex = t;
    } else if (h.kind === 'rider') { // 横切る乗り物（バイク・フォークリフト）：走っている間だけ見える。予告は進入側の床の赤い光
      const fork = h.look === 'forklift', body = new THREE.Mesh(new THREE.BoxGeometry(fork ? 1.9 : 1.6, fork ? .9 : .55, .8), LMB(fork ? 0xb07810 : 0x20262e)); body.position.y = fork ? .6 : .5;
      const nose = new THREE.Mesh(new THREE.BoxGeometry(.35, fork ? 1.3 : .4, .7), LMB(fork ? 0x44444a : 0xd0d0a8)); nose.position.set(h.dir * (fork ? 1.1 : .9), fork ? .7 : .6, 0); // 進む側の先端（フォーク／ヘッドライト）
      const veh = new THREE.Group(); veh.add(body, nose); veh.position.z = z; veh.visible = false; g.add(veh);
      const mk = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .8), new THREE.MeshBasicMaterial({ color: 0xff2a10, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); mk.rotation.x = -Math.PI / 2; mk.position.set(0, .03, z); g.add(mk);
      g.userData.veh = veh; g.userData.mk = mk;
    } else if (h.kind === 'drop') { // 落下物：床の影が濃くなりながら、箱（コンテナ／プレス機）が落ちてくる
      const sh = new THREE.Mesh(new THREE.CircleGeometry(.7, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); sh.rotation.x = -Math.PI / 2; sh.position.set(h.x, .03, z);
      const press = h.look === 'press', bx = new THREE.Mesh(new THREE.BoxGeometry(press ? 1.2 : 1.1, press ? .5 : .7, press ? .9 : .8), LMB(press ? 0x2c3036 : 0x7a2410)); bx.position.set(h.x, 5, z); bx.visible = false;
      g.add(sh, bx); g.userData.sh = sh; g.userData.bx = bx;
    } else if (h.kind === 'fire') { // 炎の柱：足元の輪が赤く脈打って（予告）、そのあと燃える
      const ring = new THREE.Mesh(new THREE.RingGeometry(.36, .54, 20), new THREE.MeshBasicMaterial({ color: 0x8a3a1a, transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); ring.rotation.x = -Math.PI / 2; ring.position.set(h.x, .03, z);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(.45, 2.2, 10), new THREE.MeshBasicMaterial({ color: 0xff8a20, transparent: true, opacity: .85, depthWrite: false })); fl.position.set(h.x, 1.1, z); fl.visible = false;
      g.add(ring, fl); g.userData.ring = ring; g.userData.fl = fl;
    }
    root.add(g); return g;
  }
  function carFrame() { // ボーナスの車：体力が減るほど暗く・傾き、半分を切ると煙、4分の1を切ると火花
    for (const pr of w.props) { const P = BELT.PROPS[pr.kind]; if (!P.bonus || pr.broken) continue; const m = propM.get(pr.id); if (!m || !m.userData.car) continue;
      const r = pr.hp / P.hp, tone = r > .66 ? [0x2a6aa8, 0x1c4a78] : r > .33 ? [0x4a5a6a, 0x34424e] : [0x1e1e22, 0x141418], z = T().laneZ[pr.lane];
      m.userData.car[0].material.color.setHex(tone[0]); m.userData.car[1].material.color.setHex(tone[1]); m.userData.glass.rotation.z = (1 - r) * .05;
      if (r < .5 && w.frame % 7 === 0) BELT.shards.smoke(pr.x, z, .8); if (r < .25 && w.frame % 5 === 0) BELT.shards.spark(pr.x + (Math.random() - .5) * 1.6, .9, z, false, 0xff7a20); } }
  function hazFrame() {
    if (!hazM.size) return; const fr = w.score.frames, z = T().laneZ;
    for (const h of w.hz) { const g = hazM.get(h.id); if (!g) continue;
      if (h.kind === 'conveyor') g.userData.tex.offset.x = (-h.dir * h.speed * fr / 60) % 1;
      else if (h.kind === 'rider') { const veh = g.userData.veh, mk = g.userData.mk;
        if (w.st.sec !== h.sec) { veh.visible = false; mk.material.opacity = 0; continue; }
        const run = BELT.riderRun(h), p = (fr + (h.off || 0)) % h.period, s0 = h.period - run, half = T().screenHalf;
        if (p >= s0) { veh.visible = true; veh.position.x = w.st.cx - h.dir * (half + 2) + h.dir * h.speed * (p - s0) / 60; mk.material.opacity = 0; }
        else { veh.visible = false; if (p >= s0 - h.warn) { mk.position.x = w.st.cx - h.dir * (half - 1.0); mk.material.opacity = (fr >> 2) & 1 ? .85 : .25; } else mk.material.opacity = 0; } }
      else if (h.kind === 'drop') { const p = (fr + (h.off || 0)) % h.period, f0 = h.period - h.warn, sh = g.userData.sh, bx = g.userData.bx;
        if (p >= f0) { const u = (p - f0) / h.warn; bx.visible = true; bx.position.y = .4 + (1 - u * u) * 4.4; sh.material.opacity = .2 + .55 * u; sh.scale.setScalar(1.4 - .45 * u); } else { bx.visible = false; sh.material.opacity = .12; sh.scale.setScalar(1); } }
      else if (h.kind === 'fire') {
        const p = (fr + (h.off || 0)) % h.period, on0 = h.period - h.on, ring = g.userData.ring, fl = g.userData.fl;
        if (p >= on0) { const u = (p - on0) / h.on, env = Math.min(1, (p - on0) / 6) * (u > .88 ? (1 - u) / .12 : 1), fk = 1 + Math.sin(fr * .9) * .08;
          ring.material.color.setHex(0xffa030); ring.material.opacity = .9; ring.scale.setScalar(1); fl.visible = true; fl.scale.set(fk, Math.max(.01, env), fk); fl.position.y = 1.1 * Math.max(.01, env);
          if (fr % 3 === 0) BELT.shards.spark(h.x + (Math.random() - .5) * .5, .6 + Math.random() * 1.4, z[h.lane], false, 0xffa030); }
        else { fl.visible = false; if (p >= on0 - h.warn) { ring.material.color.setHex((fr >> 2) & 1 ? 0xffe05a : 0xff2a10); ring.material.opacity = .95; ring.scale.setScalar(1 + .14 * Math.abs(Math.sin(fr * .3))); } else { ring.material.color.setHex(0x8a3a1a); ring.material.opacity = .6; ring.scale.setScalar(1); } }
      } } }
  /* ---------- アイテム ---------- */
  function itemMesh(kind) {
    const L = BELT.ITEMS[kind].look, m = LMB(L.color); let geo;
    switch (L.shape) {
      case 'rod': geo = new THREE.CylinderGeometry(L.w / 2, L.w / 2, L.h, 6); break;
      case 'cyl': geo = new THREE.CylinderGeometry(L.w / 2, L.w / 2, L.h, 10); break;
      case 'disc': geo = new THREE.CylinderGeometry(L.w / 2, L.w / 2, L.h, 12); break;
      case 'ring': geo = new THREE.TorusGeometry(L.w / 2 * .7, L.w / 2 * .3, 6, 12); break;
      case 'bottle': geo = new THREE.CylinderGeometry(L.w * .3, L.w / 2, L.h, 8); break;
      case 'shard': geo = new THREE.ConeGeometry(L.w / 2, L.h, 3); break;
      default: geo = new THREE.BoxGeometry(L.w, L.h, L.d || L.w);
    }
    const o = new THREE.Mesh(geo, kind === 'shard' || kind === 'bottle' ? BSC(L.color, { transparent: true, opacity: .8 }) : m); o.userData.L = L; return o;
  }
  function layItem(o, it) { const L = o.userData.L; if (L.lay) { o.position.set(it.x, L.w / 2 + .01, T().laneZ[it.lane]); o.rotation.set(0, 0, Math.PI / 2); return; } o.position.set(it.x, (L.shape === 'rod' || L.shape === 'shard' ? L.w / 2 : L.shape === 'ring' ? L.w * .35 : L.h / 2) + .01, T().laneZ[it.lane]); o.rotation.set(L.shape === 'rod' || L.shape === 'shard' ? Math.PI / 2 : 0, 0, L.shape === 'rod' ? Math.PI / 2 : 0); }

  /* ---------- 1フレームの描画 ---------- */
  // ===== 爽快感の演出（見た目だけ。当たり判定や進行は変えない） =====
  const RAINBOW = [0xff4d6d, 0xffd23f, 0x3ddc84, 0x3a86ff, 0xc05cff, 0xff7a00, 0x00e0ff];
  let cmb = 0, cmbT = -999;
  function victimColor(x) { for (const v of w.en) if (v.alive && Math.abs(v.f.x - x) < 1.3) { const d = BELT.ENEMIES[v.kind]; if (d) return d.colors ? d.colors[Math.abs(v.id | 0) % d.colors.length] : d.color; } return 0xffe9a0; }
  function confetti(x, y, z, n, scale) { const q = QUAL.eff >= 1 ? 1 : .5; for (let i = 0; i < RAINBOW.length; i++) BELT.shards.burst(x, y, z, Math.ceil(n * q / 3), { color: RAINBOW[i], w: 2.6 * scale, h: 3.4 * scale, size: 1.5, power: 1.6 }); }
  function juice(e) { if (e.blocked) return; const big = !!e.big, q = QUAL.eff >= 1, col = victimColor(e.x); // 命中：敵の色の破片と衝撃波
    BELT.shards.burst(e.x, e.y, e.z, q ? (big ? 16 : 7) : 4, { color: col, w: big ? 2.2 : 1.4, h: big ? 2.2 : 1.4, size: big ? 1.3 : .8, power: big ? 1.6 : 1.1 });
    if (big) { ring(e.x, e.z, .9, col); lines(.3); chroma(.2); shake = Math.max(shake, .05); }
    if (w.frame - cmbT > 50) cmb = 0; cmb++; cmbT = w.frame; // 連続ヒットの節目（5・10・15・20…）で派手に
    if (cmb % 5 === 0) { const gold = cmb >= 20 ? 0xff8a2a : 0xffe06a; flash(.25); lines(.6); ring(e.x, e.z, 1.5 + Math.min(cmb, 30) * .03, gold); confetti(e.x, 1.2, e.z, 21, 1); shake = Math.max(shake, .07); C.sfx('rc'); } }
  function juiceKo(e) { ring(e.x, e.z, 2, 0xffffff); lines(.7); flash(.22); confetti(e.x, 1, e.z, 30, 1.2); shake = Math.max(shake, .09); }
  function juiceFin(e) { const k = e.boss ? 1.8 : 1.2; ring(e.x, e.z, 2.6 * k, 0xffe06a); ring(e.x, e.z, 1.6 * k, 0xffffff); confetti(e.x, 1.2, e.z, 63, 1.6 * k); for (let i = 0; i < 3; i++) BELT.shards.spark(e.x, 1 + i * .5, e.z, true, RAINBOW[(i * 2) % 7]); shake = Math.max(shake, e.boss ? .16 : .1); }
  // ライン移動で攻撃をよけた：移り始めに近くの敵が攻撃中で、無傷で移り切ったら知らせる（見た目だけ）
  const dodge = new Map();
  function dodgeCheck() { for (const p of w.pl) { const d = dodge.get(p);
    if (p.lm && !p.lm.knock && d === undefined) { const th = w.en.some(e => e.alive && e.lane === p.lm.from && e.f.state === 'attack' && Math.abs(e.f.x - p.f.x) < 1.8); dodge.set(p, th ? { hp: p.f.hp, z: w.M.z(p) } : null); }
    else if (!p.lm && d !== undefined) { if (d && p.f.hp >= d.hp) { ring(p.f.x, d.z, 1.1, 0x9fe6ff); lines(.35); C.sfx('rc'); BELT.hud.onEvent({ t: 'banner', text: 'すり抜け！', cls: 'rc' }); } dodge.delete(p); } } }
  // 舞台の明るさを抑えて、敵の色を目立たせる（床を一番暗く。素材は使い回すので1回だけ）
  function dim(g) { if (!g) return g; g.traverse(o => { const m = o.material; if (!m || !m.color || Array.isArray(m) || m.userData.dim || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial)) return; m.userData.dim = true; if (o.geometry && o.geometry.type === 'PlaneGeometry' && o.rotation.x < -1) o.receiveShadow = true; m.color.multiplyScalar(o.geometry && o.geometry.type === 'PlaneGeometry' && o.rotation.x < -1 ? .45 : .65); }); return g; }
  // 人物の黒い輪郭線（裏面を少し膨らませて描く）と、床に落ちる影
  function outline(sc) { if (!sc || sc.userData.ol) return; sc.userData.ol = true; const list = []; sc.traverse(o => { if (o.isSkinnedMesh && !o.userData.facePlate && !o.userData.outline) list.push(o); });
    for (const o of list) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.getSize(new THREE.Vector3()), d = (Math.max(b.x, b.y, b.z) * .009).toFixed(6);
      const m = new THREE.MeshBasicMaterial({ color: 0x0a0608, side: THREE.BackSide, skinning: true }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * ' + d + ';'); }; m.customProgramCacheKey = () => 'ol' + d;
      const h = new THREE.SkinnedMesh(o.geometry, m); h.userData.outline = true; h.frustumCulled = false; o.add(h); h.bind(o.skeleton, o.bindMatrix); o.castShadow = true; } }
  let sun = null;
  function sunFollow() { if (!root) return; if (!sun) { sun = new THREE.DirectionalLight(0xfff0dd, .45); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 30 }); }
    if (sun.parent !== root) root.add(sun, sun.target); const x = w.pl[0].f.x + 2; sun.position.set(x - 3, 9, 5); sun.target.position.set(x, 0, 0); }
  function frame(dt) {
    sunFollow();
    dodgeCheck();
    if (!w) return; const M = w.M, t = T();
    // 区画：見える範囲だけ
    w.stage.sections.forEach((s, i) => { const need = s.x1 > w.st.cx - t.screenHalf - 3 && s.x0 < w.st.cx + t.screenHalf + 6;
      if (need && !secs[i]) { secs[i] = buildSection(i); dim(secs[i]); for (const pr of w.props) if (pr.sec === i && !propM.has(pr.id)) { propM.set(pr.id, dim(propMesh(pr))); if (pr.broken) propBroken(pr); } for (const h of w.hz) if (h.sec === i && !hazM.has(h.id)) hazM.set(h.id, hazMake(h)); }
      if (!need && secs[i]) { root.remove(secs[i]); secs[i].traverse(o => o.geometry && o.geometry.dispose()); secs[i] = null; for (const pr of w.props) if (pr.sec === i && propM.has(pr.id)) { root.remove(propM.get(pr.id)); propM.delete(pr.id); } for (const h of w.hz) if (h.sec === i && hazM.has(h.id)) { const m = hazM.get(h.id); root.remove(m); m.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); hazM.delete(h.id); } } });
    for (const pr of w.props) if (pr.broken) propBroken(pr);
    // 格闘家（姿勢は格闘の render。ヒットストップ中の揺れも同じ）
    C.hitstop = w.hitstop;
    for (const e of w.pl.concat(w.en)) {
      const f = e.f, vis = e.alive && !e.gone && !(e.down && false); f.R.root.visible = vis;
      const mu = e.team === 1 && vis ? monFor(e) : null; if (!mu && MON.use.has(e.id)) monRelease(e.id);
      if (!vis) continue;
      if (mu && mu.obj) { f.zView = M.z(e); f.render(); f.R.root.visible = false; mu.obj.visible = !(e.f.state === 'ko' && e.koT > t.koRemoveF - 30) || !!((e.koT >> 2) & 1); monUpdate(e, mu, dt); continue; } // モンスター：人形は隠して、モンスターを同じ場所に
      f.zView = M.z(e); { const sc = e.scale || 1, bd = (BELT.ENEMIES[e.kind] || {}).body || [1, 1]; f.R.root.scale.set(sc * bd[0], sc * bd[1], sc * bd[0]); } if (f.entry) { outline(f.entry.scene); if (e.team === 0) C.PIX.heroAdd(f.entry.scene); }
      if (e.team === 1 && e.f.state === 'ko' && e.koT > t.koRemoveF - 30) f.R.root.visible = (e.koT >> 2) & 1; // 消える前に点滅
      if (e.team === 0 && e.down) f.R.root.visible = true;
      f.render();
      if (e.team === 0 && (f.state === 'dash' || f.state === 'airdash' || (f.state === 'attack' && f.atk && f.atk.super)) && (w.frame % 3 === 0)) BELT.shards.spark(f.x - f.facing * .35, f.y + 1, M.z(e), false, f.atk && f.atk.super ? 0xffd400 : 0x5ad8ff); // 残像
      if (f.state === 'attack' && f.atk && f.atk.def.wpn) { const h = f.atk.def.hits[0]; if (f.atk.f >= h.st && f.atk.f < h.st + h.act) { const b = h.box, B = C.BODY; for (let k = 0; k < 3; k++) { const u = (k + .5) / 3; BELT.shards.spark(f.x + f.facing * (b[0] + (b[1] - b[0]) * u) * B, f.y + (b[2] + (b[3] - b[2]) * (f.atk.f - h.st) / Math.max(1, h.act)) * B, M.z(e), false, 0xbfe6ff); } } } // 剣の光の筋
      if (e.team === 0 && f.state === 'attack' && f.atk && (f.atk.def.key === 'vv' || f.atk.def.key === 'rv' || f.atk.def.key === 'tr') && (w.frame % 2 === 0)) BELT.shards.spark(f.x + f.facing * .25, f.y + (f.atk.def.key === 'vv' ? 1.1 : .5), M.z(e), false, 0xff8a2a); // ヴァイパー・リヴォルヴァーの炎の尾（見た目だけ）
      if (e.team === 0 && e.fd && (w.frame % 4 === 0)) BELT.shards.spark(f.x + f.facing * .3, f.y + 1, M.z(e), false, 0x5aff8a, true); // フォルトレスのバリア
      if (f.state === 'attack' && f.atk && f.atk.def === BELT.MV.h_spin) f.R.root.rotation.y += Math.min(f.atk.f, 40) * .45; // 大回転は体ごと回す（見た目だけ）
      // 持っている物（右手）
      { const want = e.team === 1 && BELT.ENEMIES[e.kind] && BELT.ENEMIES[e.kind].shield, sm = shM.get(e.id); // 盾持ち：左手に大きな盾の板
        if (want && !sm) { const o = new THREE.Mesh(new THREE.BoxGeometry(.06, .8, .5), mat('shield', () => LMB(0x2c4258))); o.position.set(.1, -.15, .2); f.R.wr[0].add(o); shM.set(e.id, o); }
        else if (!want && sm) { sm.parent && sm.parent.remove(sm); shM.delete(e.id); } }
      const hm = heldM.get(e.id);
      if (e.hold) { if (!hm || hm.userData.kind !== e.hold.kind) { if (hm) hm.parent && hm.parent.remove(hm); const o = itemMesh(e.hold.kind); o.userData.kind = e.hold.kind; o.rotation.x = Math.PI / 2; o.position.set(0, -.1, .05); if (BELT.ITEMS[e.hold.kind].kind === 'heavy') { const L = o.userData.L; o.position.set(0, -.05, L.h * .42); } f.R.wr[1].add(o); heldM.set(e.id, o); } }
      else if (hm) { hm.parent && hm.parent.remove(hm); heldM.delete(e.id); }
    }
    C.hitstop = 0;
    // 置いてあるアイテム
    const seen = new Set();
    for (const it of w.items) { seen.add(it.id); let o = itemM.get(it.id); if (!o) { o = itemMesh(it.kind); root.add(o); itemM.set(it.id, o); } layItem(o, it); o.position.y += Math.abs(Math.sin(performance.now() / 300 + it.id)) * .04; }
    for (const [id, o] of itemM) if (!seen.has(id)) { root.remove(o); itemM.delete(id); }
    // 投げた物・弾・炎
    const seenP = new Set();
    for (const q of w.proj) { seenP.add(q.id); let o = projM.get(q.id);
      if (!o) { o = q.kind === 'item' ? itemMesh(q.item) : new THREE.Mesh(new THREE.SphereGeometry(q.kind === 'bullet' ? .04 : .2, 6, 4), BSC(q.kind === 'bullet' ? 0xfff2a0 : 0xff5a1e)); root.add(o); projM.set(q.id, o); }
      o.position.set(q.x, q.y + (q.kind === 'flame' ? 0 : .1), M.z(q)); if (q.kind === 'item') { o.rotation.z += q.vx * dt * (q.mode === 'roll' ? -2 : 1.5); } }
    for (const [id, o] of projM) if (!seenP.has(id)) { root.remove(o); projM.delete(id); }
    hazFrame(); carFrame(); laneFrame(); qualFrame(); downFrame();
    fxFrame(dt);
    // イベント（見た目と音）
    for (const e of w.ev) onEvent(e); w.ev.length = 0;
    BELT.shards.update(dt); C.fxTick(dt); // 絵のエフェクト（格闘の芯の fx。assets/ui/fx_*.png）
    // カメラ（方式の部品）
    M.camera(C.cam, w.st.cx, w, view);
    finishCam(dt); fxCamera();
    // ピンチの心音
    if (w.pl.some(p => p.alive && !p.down && p.f.hp > 0 && p.f.hp <= T().pinch.hp) && !w.st.clear && !w.st.over) { beatT -= dt; if (beatT <= 0) { BELT.sound.beat(); beatT = .8; } } else beatT = 0;
    if (QUAL.eff > 1 && !REDUCED) { const sw = performance.now() / 1000; C.cam.position.x += Math.sin(sw * .45) * .025; C.cam.position.y += Math.sin(sw * .31 + 1.3) * .015; } // 高：息をするようなごくゆるやかな揺れ（見た目だけ）
    if (shake > .002) { C.cam.position.x += (Math.random() - .5) * shake; C.cam.position.y += (Math.random() - .5) * shake; shake *= .85; } else shake = 0;
  }
  const pan = x => Math.max(-1, Math.min(1, (x - w.st.cx) / T().screenHalf)) * .7;
  // 振動（対応している端末だけ。iPhone の Safari は未対応）
  const buzz = v => { try { if (navigator.vibrate) navigator.vibrate(v); } catch (err) { } };
  function onEvent(e) {
    switch (e.t) {
      case 'sfx': C.sfx(e.k); break;
      case 'spark': juice(e); BELT.shards.spark(e.x, e.y, e.z, e.big, e.col, e.blocked); C.fx(e.blocked ? 'guard' : 'hit', e.x, e.y, e.z, { s: (e.big ? 1 : .7) * Math.min(1.6, e.scale || 1), col: e.blocked || !e.col ? 0xffffff : e.col }); break;
      case 'fxs': C.fx(e.k, e.x, e.y, e.z, e.o); break; // 格闘の芯から（カウンター・振りの軌跡・KO・壁・雷神拳・土煙 など）
      case 'shake': shake = Math.max(shake, e.v); break;
      case 'break': { const P = BELT.PROPS[e.kind];
        if (e.glass) { BELT.sound.glass(e.size, pan(e.x)); BELT.shards.burst(e.x, e.y, e.z + (P.look === 'fluorescent' ? 0 : .2), Math.round(14 + e.size * 22), { color: P.look === 'aquarium' ? 0x7fc8f0 : 0xcfeeff, w: P.w, h: P.y1 - P.y0, size: e.size, dir: Math.sign(e.x - e.hx) || 0, power: e.size });
          if (P.look === 'aquarium') BELT.shards.burst(e.x, e.y, e.z, 12, { color: 0x3fa0e0, size: .6, power: .6 }); shake = Math.max(shake, .03 * e.size); }
        else { BELT.sound.thud(P.mat || 'wood', e.size, pan(e.x)); BELT.shards.burst(e.x, e.y, e.z, 10, { color: 0x3d4a3a, size: 1.4 }); }
        break; }
      case 'crack': BELT.sound.crack(e.size, pan(e.x)); BELT.shards.burst(e.x, 1.2, e.z, 4, { size: .6 }); if (BELT.PROPS[e.kind] && BELT.PROPS[e.kind].bonus) { shake = Math.max(shake, .05); BELT.shards.burst(e.x, .9, e.z, 6, { color: 0xc8c8d0, size: .6 }); } break;
      case 'itemBreak': { const L = BELT.ITEMS[e.kind].look;
        if (e.how === 'shatter') { BELT.sound.glass(Math.min(.9, .5 + e.size * .4), pan(e.x)); BELT.shards.burst(e.x, e.y, e.z, 14, { color: L.color, size: .7 }); }
        else if (e.how === 'blast') { /* 爆発の絵と音は blast イベント */ }
        else if (e.how === 'smoke') { BELT.sound.thud('smoke', 1, pan(e.x)); BELT.shards.smoke(e.x, e.z, 1.4); }
        else { BELT.sound.thud(BELT.ITEMS[e.kind].snd || 'wood', e.size, pan(e.x)); BELT.shards.burst(e.x, e.y, e.z, 10, { color: L.color, size: 1.3, power: .7 }); }
        break; }
      case 'smoke': BELT.shards.smoke(e.x, e.z, e.r); break;
      case 'sfx2': if (e.k === 'gun') BELT.sound.gun(pan(e.x)); break;
      case 'allRange': ring(e.x, e.z, 1.6, 0xffe06a); lines(.5); for (const c of [0x5ad8ff, 0xffd400, 0xffffff]) BELT.shards.spark(e.x, 1, e.z, true, c); BELT.shards.burst(e.x, 1, e.z, 30, { color: 0xffe06a, w: 2, h: 2, size: 1, power: 1.3 }); C.sfx('rc'); shake = Math.max(shake, .1); break;
      case 'ko': C.sfx('heavy'); juiceKo(e); if (QUAL.eff >= 1) { BELT.shards.burst(e.x, 1, e.z, 22, { color: 0xffe9a0, w: 1.6, h: 1.6, size: .9, power: 1.2 }); ring(e.x, e.z, 1.4, 0xffe9a0); chroma(.25); kick(.05); } break; // 倒した瞬間の光の爆ぜ（標準以上）
      case 'pick': C.sfx('land'); break;
      case 'grab': { const p = w.pl[e.pi]; BELT.sound.grab(p ? pan(p.f.x) : 0); buzz([70, 40, 110]); break; }
      case 'grabEnd': buzz(30); break;
      case 'finish': { juiceFin(e); flash(.55); lines(1); chroma(.8); ring(e.x, e.z, e.boss ? 1.8 : 1.2); C.fx('ko_star', e.x, (e.y || 0) + 1.1, e.z, { s: e.boss ? 3.4 : 2.6 });
        fin = { x: e.x, t: 0, life: e.boss ? 2.2 : 1.1, boss: e.boss };
        BELT.sound.glass(e.boss ? 1.5 : 1.1, pan(e.x)); BELT.shards.burst(e.x, e.y + 1, e.z, e.boss ? 60 : 28, { color: 0xcfeeff, w: 1.2, h: 1.2, size: e.boss ? 1.5 : 1, power: e.boss ? 1.5 : 1.1 }); shake = Math.max(shake, .06); break; }
      case 'cont': C.sfx('rc'); break;
      case 'super': { flash(.3); lines(.9); const en = w.pl.concat(w.en).find(x => x.id === e.id); C.sfx('super'); shake = Math.max(shake, .08); if (en) { C.fx('ko_star', en.f.x, 1.2, w.M.z(en), { s: 2.2, col: 0xffe08a }); C.fx(C.fxPick('heat_flame_1', 'heat_flame_2'), en.f.x, .6, w.M.z(en), { s: 1.5, life: .6 }); for (const c of [0xffd400, 0xff3a3a, 0xffffff]) BELT.shards.spark(en.f.x, 1.1, w.M.z(en), true, c); fin = { x: en.f.x, t: 0, life: .6, zoom: .35 }; } break; }
      case 'deadAngle': C.fx('ink_cyan', e.x, 1, e.z, { s: 1.5 }); C.sfx('rc'); shake = Math.max(shake, .06); BELT.shards.spark(e.x, 1, e.z, true, 0xffffff); break;
      case 'fd': BELT.shards.spark(e.x, 1, e.z, false, 0x5aff8a, true); C.fx('guard', e.x, 1, e.z, { s: 1, col: 0x9cff9c }); break;
      case 'danger': C.sfx('super'); shake = Math.max(shake, .05); break;
      case 'negative': C.sfx('block'); break;
      case 'rc': { const en = w.pl.concat(w.en).find(x => x.id === e.id); if (en) C.fx('ink_cyan', en.f.x, 1.1, w.M.z(en), { s: 1.8 }); if (en) for (const c of [0xff3a5a, 0xffd400, 0x5ad8ff]) BELT.shards.spark(en.f.x, 1, w.M.z(en), true, c); shake = Math.max(shake, .06); break; }
      case 'counter': if (e.mortal) { flash(.7, true); lines(.7); chroma(1); } else chroma(.4); if (!fin || e.mortal) fin = { x: e.x, t: 0, life: e.mortal ? .8 : .35, zoom: e.mortal ? .4 : .12 }; C.sfx('heavy'); if (e.mortal) { BELT.sound.glass(1.2, pan(e.x)); shake = Math.max(shake, .12); } break;
      case 'wallStick': chroma(.6); tilt(.035); crack(e.x, e.z, .8); C.fx('wall_crack', e.x, 1.2, e.z, { s: 1.7 }); C.sfx('heavy'); shake = Math.max(shake, .07); BELT.shards.burst(e.x, 1.2, e.z, 8, { color: 0xb0a090, size: .8, power: .5 }); break;
      case 'wallBreak': flash(.5); lines(1); chroma(1); tilt(.05); C.fx('ko_star', e.x, (e.y || 0) + 1.1, e.z, { s: 3 }); C.fx('wall_crack', e.x, 1.2, e.z, { s: 2.2 }); BELT.sound.glass(1.5, pan(e.x)); C.sfx('rc'); shake = Math.max(shake, .16); buzz([50, 30, 90]); BELT.shards.burst(e.x, e.y + 1, e.z, 70, { color: 0xcfeeff, w: 2, h: 2.4, size: 1.5, power: 1.6 }); fin = { x: e.x, t: 0, life: 1.1, zoom: .3 }; break;
      case 'ikStart': C.sfx('super'); shake = Math.max(shake, .05); break;
      case 'ik': if (e.hit) { flash(.85, true); lines(1); chroma(1); tilt(.06); ring(e.x, e.z, 2); C.fx('heat_smash', e.x, (e.y || 0) + 1, e.z, { s: 2.8, col: 0xff8080 }); BELT.sound.glass(1.5, pan(e.x)); C.sfx('heavy'); shake = Math.max(shake, .22); buzz([90, 40, 160]); BELT.shards.burst(e.x, e.y + 1, e.z, 80, { color: 0xff3a3a, w: 1.6, h: 2, size: 1.5, power: 1.8 }); fin = { x: e.x, t: 0, life: 1.8, zoom: .5 }; } break;
      case 'heavyHit': chroma(.6); tilt(.03); ring(e.x, T().laneZ[1], 1); crack(e.x, T().laneZ[1], .9); BELT.sound.thud(BELT.ITEMS[e.kind].snd || 'wood', 1.4, pan(e.x)); break;
      case 'sp': { glowPulse(e.x, 1, e.z, e.k === 'nrv' ? 0xb06aff : e.k === 'ct' ? 0xd8c8a0 : 0xff8a2a, e.k === 'vv' || e.k === 'tr' ? .8 : .55); const big = e.k === 'vv' || e.k === 'tr'; ring(e.x, e.z, big || e.k === 'nrv' ? 1.3 : .9, e.k === 'nrv' ? 0xb06aff : 0xff9a3a); BELT.shards.burst(e.x, big ? .3 : .6, e.z, big ? 16 : 10, { color: 0xff8a2a, w: .8, h: big ? 1.6 : .8, size: .9, power: big ? 1.1 : .8 }); if (big) { lines(.25); shake = Math.max(shake, .04); } break; } // 必殺技の出だし（名前は HUD）
      case 'spHit': { // 必殺ごとの当たりの演出（見た目だけ）
        if (e.fin) glowPulse(e.x, e.y + .8, e.z, e.k === 'tr' ? 0xff5a4a : e.k === 'nrv' ? 0xb06aff : e.k === 'fa' ? 0xffe06a : 0xff8a2a, .7);
        const o = 0xff8a2a, y = e.y + .6;
        if (e.k === 'vv') { BELT.shards.burst(e.x, e.y + .2, e.z, e.fin ? 22 : 12, { color: o, w: .9, h: 2.4, size: .9, power: 1.2 }); ring(e.x, e.z, 1.0, o); }
        else if (e.k === 'rv') { BELT.shards.spark(e.x, y, e.z, true, o); if (e.fin) { ring(e.x, e.z, 1.2, o); shake = Math.max(shake, .07); } }
        else if (e.k === 'ct') { ring(e.x, e.z, 1.7, 0xd8c8a0); lines(.35); BELT.shards.burst(e.x, e.y + .1, e.z, 26, { color: 0xd8c8a0, w: 2.4, h: .9, size: 1, power: 1.2 }); shake = Math.max(shake, .15); }
        else if (e.k === 'nrv') { BELT.shards.spark(e.x, y, e.z, !!e.fin, 0xb06aff); if (e.fin) { ring(e.x, e.z, 1.5, 0xb06aff); BELT.shards.burst(e.x, y, e.z, 18, { color: 0xb06aff, w: 1.6, h: 1.6, size: .9, power: 1.1 }); shake = Math.max(shake, .08); } }
        else if (e.k === 'fa') { ring(e.x, e.z, 1.9, 0xffe06a); lines(.45); BELT.shards.burst(e.x, y, e.z, 26, { color: 0xffe06a, w: 2, h: 2, size: 1, power: 1.4 }); C.sfx('heavy'); shake = Math.max(shake, .13); }
        else if (e.k === 'bb') { ring(e.x, e.z, 1.6, o); BELT.shards.burst(e.x, e.y + .1, e.z, 20, { color: o, w: 2.2, h: .8, size: .9, power: 1.1 }); C.sfx('heavy'); shake = Math.max(shake, .1); }
        else if (e.k === 'tr') { BELT.shards.spark(e.x, y, e.z, !!e.fin, o); if (e.fin) { ring(e.x, e.z, 2.0, 0xff5a4a); lines(.5); BELT.shards.burst(e.x, y, e.z, 34, { color: 0xff5a4a, w: 2, h: 2, size: 1.1, power: 1.5 }); C.sfx('heavy'); shake = Math.max(shake, .15); } }
        break; }
      case 'spin': C.sfx('swing'); shake = Math.max(shake, .05); break;
      case 'drop': C.sfx('land'); break;
      case 'swap': C.sfx('land'); break;
      case 'epick': C.sfx('land'); break;
      case 'comboEnd': C.sfx('land'); break;
      case 'team': { flash(.5); lines(1); chroma(.8);
        BELT.sound.glass(1.5, 0); C.sfx('rc'); shake = Math.max(shake, .14); buzz([40, 30, 80]);
        for (let i = -2; i <= 2; i++) BELT.shards.burst(w.st.cx + i * 1.2, 1.6, T().laneZ[1], 12, { color: i & 1 ? 0xffe06a : 0x9fe6ff, w: 1, h: 1.4, size: 1.1, power: 1.2 });
        break; }
      case 'rage': { flash(.5, true); lines(.6); const en = w.en.find(x => x.id === e.id); if (en) { recolor(en.f, 0xc8261e); C.fx('heat_flame_1', en.f.x, .8, w.M.z(en), { s: 1.8, life: .8, col: 0xff6060 }); } C.sfx('rc'); shake = Math.max(shake, .12); break; }
      case 'quake': chroma(.5); tilt(.04); ring(e.x, T().laneZ[1], 2.2, 0xd8c8a8); crack(e.x, T().laneZ[1], 1.6); C.sfx('heavy'); shake = Math.max(shake, .13); for (let i = -2; i <= 2; i++) BELT.shards.burst(e.x + i * .8, .08, T().laneZ[1], 5, { color: 0x8a7a66, size: .8, power: .5 }); break;
      case 'blast': { const k = 1 + Math.min(e.gen, 3) * .12; flash(.55); lines(.5); chroma(.8); tilt(.04); ring(e.x, e.z, e.r * .75 * k, 0xffa030); ring(e.x, e.z, e.r * .45, 0xfff2c0);
        C.fx('heat_burst', e.x, .9, e.z, { s: 2.6 * k }); BELT.shards.burst(e.x, .9, e.z, 44, { color: 0xffa030, w: 2, h: 1.6, size: 1.2, power: 1.4 }); BELT.shards.burst(e.x, .7, e.z, 16, { color: 0x6a6a70, w: 1.4, h: 1, size: 1.4, power: 1 }); BELT.shards.smoke(e.x, e.z, e.r * .9);
        BELT.sound.thud('metalBig', 1.6, pan(e.x)); C.sfx('heavy'); shake = Math.max(shake, .15); buzz([60, 30, 120]); break; }
      case 'impact': ring(e.x, e.z, 1, 0xd8c8a8); crack(e.x, e.z, 1); BELT.sound.thud('metalBig', 1.5, pan(e.x)); C.sfx('heavy'); shake = Math.max(shake, .12); tilt(.03); BELT.shards.burst(e.x, .1, e.z, 14, { color: 0x8a7a66, size: 1, power: .8 }); BELT.shards.smoke(e.x, e.z, 1); break;
      case 'guardBreak': ring(e.x, e.z, .9, 0x9fe6ff); BELT.shards.burst(e.x, e.y, e.z, 12, { color: 0x9ab0c8, size: .8, power: 1.1 }); BELT.sound.glass ? BELT.sound.glass(.7, pan(e.x)) : BELT.sound.thud('metalBig', 1, pan(e.x)); shake = Math.max(shake, .05); chroma(.5); break;
      case 'riderWarn': BELT.sound.thud('metalBig', .7, 0); break;
      case 'riderGo': BELT.sound.thud('smoke', 1.6, pan(e.x)); shake = Math.max(shake, .06); break;
      case 'fireOn': BELT.sound.thud('smoke', 1.2, pan(e.x)); BELT.shards.smoke(e.x, e.z, .8); break;
      case 'spawn': { const en = w.en.find(x => x.id === e.id); if (en) { const d = BELT.ENEMIES[e.kind]; recolor(en.f, d.colors ? d.colors[Math.abs(e.id | 0) % d.colors.length] : d.color, e.id); } break; }
    }
    BELT.hud.onEvent(e);
  }
  // 敵の色（入れ物を使い回すので、出てくるたびに塗り直す。照明で白っぽくならないよう、線形色に直してから 0.7 倍）
  function recolor(f, col, id) { paint(f.entry.scene, col, id); }
  // paint：1体ごとに明るさを少し変える（id から決める）
  function paint(scene, col, id) { const c = new THREE.Color(col).convertSRGBToLinear().multiplyScalar(.7 * (id == null ? 1 : .88 + (Math.abs(id | 0) * 7 % 5) * .06)); scene.traverse(o => { if (!o.isMesh || o.userData.facePlate || o.userData.outline) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.color && m.color.copy(c)); }); }
  // 画面上の位置（判定の箱を描くため）
  const V = () => new THREE.Vector3();
  let v1 = null;
  function project(x, y, z) { v1 = v1 || V(); v1.set(x, y, z).project(C.cam); return [(v1.x + 1) / 2, (1 - v1.y) / 2]; }
  return { start, stop, frame, project, setLane, setQuality, get quality() { return QUAL.q; }, get qualityName() { return QUAL_NAMES[QUAL.q]; }, get qualityEff() { return QUAL.eff; }, get landCount() { return QUAL.lands; }, get reducedMotion() { return REDUCED; }, setReducedMotion(b) { REDUCED = !!b; }, get qualityGlow() { return GLOW.a; }, get qualityGrade() { return FXS.mats ? FXS.mats.U.ga.value.toArray() : null; }, get qualityInfo() { return { fog: !!S.fog, dust: QUAL.dustN, shafts: QUAL.shafts.length, ao: !!QUAL.ao }; }, get lane() { return LGS.on; }, get laneMarks() { return LGS.marks; }, get laneStrips() { return LGS.strips; }, get view() { return view; }, get slow() { return !!fin; } };
})();
