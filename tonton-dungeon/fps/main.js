/* 拳（一人称）— T の対戦を、自分の目の高さから見る（window.CF_FPS）。2026-12-14
   戦う仕組み（技・フレーム・当たり・CPU・ラウンド）は T の対戦をそのまま使う（コピーしない）。T を直せばこちらも変わる。
   ここで差し込むのは次の4つだけ：
   1. カメラ：自分の頭の少し後ろから、体の向き（相手の方）を見る。カメラは固定（自分では回さない）
   2. 描画：自分の頭は描かない（手足は見える）。2人の対戦台方式は、上下それぞれをその人の目で描く
   3. 方向の読み替え：↑前・↓後ろ・←→横移動（押し続けると回り込む）。ジャンプ・しゃがみはボタン（画面の「奥」「手前」を付け替える）
   4. ガードなし（T の「前に入れていなければガード」を切る。CPU も同じ） */
(function () {
  const C = window.CF_CORE, THREE = C.THREE, PIX = C.PIX, R = C.R, S = C.S, cam = C.cam;
  const TUNE = {
    back: -.04, up: .03,    // 頭の中心からカメラをずらす量（m）。back はマイナスで少し前（後ろにすると自分の肩・背中が映り込む）
    pitch: 14,              // 見下ろす角度（度）。拳と蹴りが画面の下に入る
    hfov: 94,               // 横の画角（度）。縦画面のモニターは 16:9 なので縦 約64度
    near: .05,              // 近くの切り口（m）
    follow: .45,            // カメラが頭の位置に付いていく速さ（1＝そのまま）
    stepRepeat: true,       // ←→を押し続けると横移動を繰り返す（回り込み）
  };
  const st = { on: false, np: 1, keep: null, crouch: [0, 0], jump: [0, 0], key: { crouch: 0, jump: 0 }, side: [0, 0], stepBuf: [0, 0], stepDir: ['', ''], eye: [null, null] };
  const V = () => new THREE.Vector3(), _v = V(), _f = V(), _t = V();
  const titleOn = () => { const e = document.getElementById('ov-title'); return !!(e && e.classList.contains('on')); };

  /* ---------- 3. 方向の読み替え（T の readHuman・readDirs から毎フレーム呼ばれる） ---------- */
  function hook(h, pi, I, dirsOnly) {
    const P = pi ? C.P2 : C.P1; if (!P) return;
    let up = h.u, dn = h.d, lt = h.l, rt = h.r;
    if (pi === 1 && C.FACE_ON) { const x = lt; lt = rt; rt = x; } // 対面の 2P 側は左右を反転して受け取っている（鏡の画面用）。拳の 2P 画面は鏡にしないので戻す
    const f = P.facing > 0 ? 1 : -1;
    h.r = f > 0 ? up : dn; h.l = f > 0 ? dn : up;
    h.u = st.jump[pi] > 0 || (!pi && st.key.jump) ? 1 : 0;
    h.d = st.crouch[pi] || (!pi && st.key.crouch) ? 1 : 0;
    if (dirsOnly) return;
    if (st.jump[pi] > 0) st.jump[pi]--;
    // 横移動：←→だけ（↑↓と一緒のときは前後を優先）。押した瞬間に1回、押し続けると終わるたびにもう1回
    const side = !up && !dn ? (rt ? 1 : lt ? -1 : 0) : 0;
    I.buf.ZAway = I.buf.ZNear = 0; // 画面の「奥」「手前」はジャンプ・しゃがみに付け替えたので、元の横移動は使わない
    if (P.state === 'sidestep') st.stepBuf[pi] = 0;
    else if (side && (side !== st.side[pi] || (TUNE.stepRepeat && st.stepBuf[pi] === 0 && P.free()))) {
      // 自分の右＝カメラの右。向き (ax, az) の右は (-az, ax)。T の手前（ZNear）は +z
      const ax = P.tAim ? P.tAim.x : f;
      st.stepDir[pi] = side * (ax >= 0 ? 1 : -1) > 0 ? 'ZNear' : 'ZAway'; st.stepBuf[pi] = 6;
    }
    st.side[pi] = side;
    if (st.stepBuf[pi] > 0) { I.buf[st.stepDir[pi]] = 1; st.stepBuf[pi]--; }
  }

  /* ---------- ボタン：「奥」→ジャンプ、「手前」→しゃがみ（押している間） ---------- */
  const relabel = [];
  function bindBtns() {
    [[document.getElementById('touch'), 0], [document.querySelector('#faceTop #touch'), 1]].forEach(([root, pi]) => {
      if (!root) return;
      const j = root.querySelector('#bZAway'), c = root.querySelector('#bZNear');
      if (j && !j._fps) { j._fps = 1; j.addEventListener('pointerdown', () => { if (st.on) st.jump[pi] = 4; }); }
      if (c && !c._fps) { c._fps = 1; c.addEventListener('pointerdown', () => { if (st.on) st.crouch[pi] = 1; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => c.addEventListener(n, () => { st.crouch[pi] = 0; })); }
      for (const [b, t] of [[j, 'ジャンプ'], [c, 'しゃがみ']]) if (b) { relabel.push([b, b.textContent, b.getAttribute('aria-label')]); b.textContent = t; b.setAttribute('aria-label', t); }
    });
  }
  function unlabel() { for (const [b, t, a] of relabel) { b.textContent = t; if (a != null) b.setAttribute('aria-label', a); } relabel.length = 0; }
  // キー（1人のとき）：E ジャンプ、Q しゃがみ（押している間）。移動は 矢印・WASD（↑W 前、↓S 後ろ、←A →D 横移動）
  addEventListener('keydown', e => { if (!st.on) return; if (e.code === 'KeyE') st.key.jump = 1; if (e.code === 'KeyQ') st.key.crouch = 1; });
  addEventListener('keyup', e => { if (e.code === 'KeyE') st.key.jump = 0; if (e.code === 'KeyQ') st.key.crouch = 0; });

  /* ---------- 1・2. カメラと描画 ---------- */
  const headBone = P => P && P.full && P.full.by && P.full.by.head && P.full.by.head.bone;
  // 自分の頭（と顔写真の板）を描かない／戻す
  function hideOwn(P, hide) {
    const b = headBone(P); if (b) b.scale.setScalar(hide ? .001 : 1);
    for (const f of PIX.faces) { let o = f; while (o.parent && o !== P.R.root) o = o.parent; if (o === P.R.root) f.visible = !hide; }
  }
  function aimCam(P, i, asp) {
    const b = headBone(P);
    if (b) { b.updateWorldMatrix(true, false); b.getWorldPosition(_v); _v.y += .07; } else _v.set(P.x, P.y + 1.5, P.z);
    const yaw = P.R.root.rotation.y; _f.set(Math.sin(yaw), 0, Math.cos(yaw));
    _v.addScaledVector(_f, -TUNE.back); _v.y += TUNE.up;
    const e = st.eye[i] || (st.eye[i] = _v.clone()); e.lerp(_v, TUNE.follow);
    cam.position.copy(e);
    const sh = C.shake; if (sh > 0) { cam.position.x += (Math.random() - .5) * sh; cam.position.y += (Math.random() - .5) * sh; }
    _t.copy(e).addScaledVector(_f, 3); _t.y -= 3 * Math.tan(TUNE.pitch * Math.PI / 180);
    cam.up.set(0, 1, 0); cam.lookAt(_t);
    const fov = 2 * Math.atan(Math.tan(TUNE.hfov * Math.PI / 360) / asp) * 180 / Math.PI;
    if (cam.fov !== fov || cam.aspect !== asp || cam.near !== TUNE.near) { cam.fov = fov; cam.aspect = asp; cam.near = TUNE.near; cam.updateProjectionMatrix(); PIX.faceU.near.value = TUNE.near; }
  }
  // 内部解像度に1人分を描く（R.info.reset で骨の更新が1回分進む＝2人分を続けて描いても、それぞれの頭の隠し方が効く）
  function view(P, i, asp) { R.info.reset(); aimCam(P, i, asp); hideOwn(P, true); R.setRenderTarget(PIX.rt); R.render(S, cam); R.setRenderTarget(null); }
  const render0 = PIX.render;
  function render() {
    if (!active()) return render0();
    const P1 = C.P1, P2 = C.P2; if (!P1 || !P2 || !P1.R || !P2.R) return render0();
    PIX.mat.uniforms.crt.value = PIX.crt ? 1 : 0;
    const [w, h] = PIX.dims(PIX.lvl), W3 = w * 3, H3 = h * 3, asp = PIX.aspect;
    if (!PIX.face) {
      view(P1, 0, asp); PIX.calls = R.info.render.calls; PIX.tris = R.info.render.triangles;
      R.render(PIX.scene, PIX.cam); PIX.hiFaces([[0, false]], W3, H3); hideOwn(P1, false); return;
    }
    // 対戦台方式：下＝1P の目、上＝2P の目（180度回すだけ。鏡にはしない）
    const all = H3 * 2 + PIX.gap; PIX.rot = true;
    R.autoClear = false; R.setViewport(0, 0, W3, all); R.clear(); R.autoClear = true;
    view(P1, 0, asp); let calls = R.info.render.calls, tris = R.info.render.triangles;
    R.autoClear = false; R.setViewport(0, 0, W3, H3); R.render(PIX.scene, PIX.cam); R.setViewport(0, 0, W3, all); R.autoClear = true;
    PIX.hiFaces([[0, false]], W3, H3); hideOwn(P1, false);
    view(P2, 1, asp); calls += R.info.render.calls; tris += R.info.render.triangles;
    R.autoClear = false; PIX.mat2.uniforms.flip.value = 2; R.setViewport(0, H3 + PIX.gap, W3, H3); R.render(PIX.scene2, PIX.cam); R.setViewport(0, 0, W3, all); R.autoClear = true;
    PIX.hiFaces([[H3 + PIX.gap, true]], W3, H3); hideOwn(P2, false);
    PIX.calls = calls; PIX.tris = tris;
  }
  // 試合が始まった（タイトルが消えた）あとにタイトルへ戻ったら抜ける。始まる前（読み込み中）はふつうに描くだけ
  function active() {
    if (!st.on) return false;
    if (titleOn() || (C.game && C.game.demo)) { if (st.live) stop(); return false; }
    if (document.body.classList.contains('scr-play')) st.live = true;
    return st.live;
  }

  /* ---------- はじめる・やめる ---------- */
  function start(o) {
    st.np = o && o.players === 2 ? 2 : 1;
    if (!st.on) st.keep = { vs2: C.VS2, face: C.FACE, mode: C.MODE };
    st.on = true; st.live = false; st.eye = [null, null]; st.crouch = [0, 0]; st.jump = [0, 0]; st.side = [0, 0]; st.stepBuf = [0, 0];
    C.setMode('T'); C.setVs(st.np > 1, st.np > 1); C.setInputHook(hook); C.setNoGuard(true);
    unlabel(); bindBtns(); document.body.classList.add('fps'); document.body.classList.remove('demo'); // URL から入ったとき、読み込み中に始まったデモの印が残らないように
    PIX.render = render;
    C.startMatch().then(() => document.body.classList.remove('demo'));
  }
  function stop() {
    if (!st.on) return; st.on = false;
    C.setInputHook(null); C.setNoGuard(false); PIX.render = render0; PIX.rot = false;
    for (const P of [C.P1, C.P2]) if (P && P.R) hideOwn(P, false);
    if (st.keep) { C.setVs(st.keep.vs2, st.keep.face); C.setMode(st.keep.mode); }
    unlabel(); document.body.classList.remove('fps');
    cam.near = .1; PIX.faceU.near.value = .1; C.resizeMain();
  }
  window.CF_FPS = { start, stop, TUNE, get on() { return st.on; }, get np() { return st.np; } };
})();
