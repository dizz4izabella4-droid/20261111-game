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
    hfov: 94,               // 横の画角（度）。縦画面のモニターは 16:9 なので縦 約64度（2026-12-16 に一度 66 にしたが「近すぎて相手の顔が見えない」で戻した）
    headTop: .22,           // 相手の頭の骨から頭のてっぺんまで（m）
    headIn: .86,            // 相手の頭のてっぺんを、画面の中心から上端までの何割に収めるか（1＝上端ぎりぎり）
    pitchMin: -30, pitchMax: 32, // 相手の頭を追って上下できる範囲（度。マイナスは見上げる）。跳んだ相手・倒れた相手のため
    pitchFollow: .25,       // 上下の角度が相手の頭に付いていく速さ（1＝そのまま）
    near: .05,              // 近くの切り口（m）
    follow: .45,            // カメラが頭の位置に付いていく速さ（1＝そのまま）
    stepRepeat: true,       // ←→を押し続けると横移動を繰り返す（回り込み）
    charMul: 3,             // 人（2人の体と武器）の解像度：内部解像度の何倍か。3＝仕上がりの画面と同じ細かさ（2026-12-16 利用者「キャラだけ上げる」）
    bgDiv: 2,               // 背景の解像度：内部解像度の何分の1か（2026-12-16 利用者「背景はさらに下げていい」）。整数にすると拡大のドットがそろう
  };
  const st = { on: false, np: 1, keep: null, crouch: [0, 0], jump: [0, 0], key: { crouch: 0, jump: 0 }, side: [0, 0], stepBuf: [0, 0], stepDir: ['', ''], eye: [null, null], pitch: [null, null] };
  const V = () => new THREE.Vector3(), _v = V(), _f = V(), _t = V(), _o = V();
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
  /* 見下ろす角度（度）：ふだんは TUNE.pitch。相手の頭が画面の上から切れそうなら起こし、下から切れそうなら（倒れたとき）伏せる（2026-12-17）
     密着すると全身は入らないので、足もとより顔を優先する */
  const D2R = Math.PI / 180;
  function wantPitch(P, e, asp) {
    const b = headBone(P === C.P1 ? C.P2 : C.P1); if (!b) return TUNE.pitch;
    b.updateWorldMatrix(true, false); b.getWorldPosition(_o);
    const d = Math.max(.3, (_o.x - e.x) * _f.x + (_o.z - e.z) * _f.z), up = (_o.y + TUNE.headTop - e.y) / d, lo = (_o.y - e.y) / d;
    const t = Math.atan(TUNE.headIn * Math.tan(TUNE.hfov * D2R / 2) / asp) / D2R;
    const p = Math.max(Math.min(TUNE.pitch, t - Math.atan(up) / D2R), -Math.atan(lo) / D2R - t);
    return Math.max(TUNE.pitchMin, Math.min(TUNE.pitchMax, p));
  }
  function aimCam(P, i, asp) {
    const b = headBone(P);
    if (b) { b.updateWorldMatrix(true, false); b.getWorldPosition(_v); _v.y += .07; } else _v.set(P.x, P.y + 1.5, P.z);
    const yaw = P.R.root.rotation.y; _f.set(Math.sin(yaw), 0, Math.cos(yaw));
    _v.addScaledVector(_f, -TUNE.back); _v.y += TUNE.up;
    const e = st.eye[i] || (st.eye[i] = _v.clone()); e.lerp(_v, TUNE.follow);
    cam.position.copy(e);
    const wp = wantPitch(P, e, asp), pt = st.pitch[i] = st.pitch[i] == null ? wp : st.pitch[i] + (wp - st.pitch[i]) * TUNE.pitchFollow;
    const sh = C.shake; if (sh > 0) { cam.position.x += (Math.random() - .5) * sh; cam.position.y += (Math.random() - .5) * sh; }
    _t.copy(e).addScaledVector(_f, 3); _t.y -= 3 * Math.tan(pt * D2R);
    cam.up.set(0, 1, 0); cam.lookAt(_t);
    const fov = 2 * Math.atan(Math.tan(TUNE.hfov * Math.PI / 360) / asp) * 180 / Math.PI;
    if (cam.fov !== fov || cam.aspect !== asp || cam.near !== TUNE.near) { cam.fov = fov; cam.aspect = asp; cam.near = TUNE.near; cam.updateProjectionMatrix(); PIX.faceU.near.value = TUNE.near; }
  }
  /* 人だけ細かく、背景は粗く（2026-12-16）：1人分を2回に分けて描き、板1枚で重ねる
     1. 背景：人を隠して、内部解像度の 1/bgDiv に描く
     2. 人：2人の体と武器（layer HI.L に入れる）だけを、内部解像度の charMul 倍に、透明の上に描く
     3. 重ねる：背景（走査線つき）の上に人を置く。人は背景より手前に出る（拳の場面は柵や柱の陰に入らないので、奥行きは比べない）
     顔写真の板は今までどおり最後に重ねる。腕で隠れる判定には、人を描いたときの奥行きを使う */
  const HI = { L: 3, c: new THREE.Color() };
  const rtOpt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false };
  HI.bg = new THREE.WebGLRenderTarget(4, 4, rtOpt); HI.bg.texture.encoding = THREE.sRGBEncoding;
  HI.ch = new THREE.WebGLRenderTarget(4, 4, rtOpt); HI.ch.texture.encoding = THREE.sRGBEncoding;
  HI.ch.depthTexture = new THREE.DepthTexture(4, 4); HI.ch.depthTexture.type = THREE.UnsignedIntType;
  HI.mat = new THREE.ShaderMaterial({
    uniforms: { bg: { value: HI.bg.texture }, ch: { value: HI.ch.texture }, res: PIX.mat.uniforms.res, crt: PIX.mat.uniforms.crt, flip: { value: 0 } },
    vertexShader: PIX.mat.vertexShader,
    fragmentShader: 'uniform sampler2D bg, ch; uniform vec2 res; uniform float crt, flip; varying vec2 vUv;\n' +
      'void main(){ vec2 uv = flip > 1.5 ? 1. - vUv : flip > .5 ? vec2(vUv.x, 1. - vUv.y) : vUv; vec3 c = texture2D(bg, uv).rgb;\n' +
      ' if (crt > .5) { float y = fract(uv.y * res.y); c *= .72 + .28 * sin(y * 3.14159); }\n' + // 走査線は背景だけ（今までと同じ細かさ）
      ' vec4 k = texture2D(ch, uv); c = mix(c, k.rgb, k.a);\n' +
      ' if (crt > .5) { vec2 d = vUv - .5; c *= 1.12 - dot(d, d) * 1.1; }\n' + // 四隅を暗くするのは全体
      ' gl_FragColor = vec4(c, 1.); }',
    depthTest: false, depthWrite: false,
  });
  HI.scene = new THREE.Scene(); HI.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), HI.mat));
  function hiSize(w, h) {
    const bw = Math.max(1, Math.round(w / TUNE.bgDiv)), bh = Math.max(1, Math.round(h / TUNE.bgDiv)), cw = Math.round(w * TUNE.charMul), ch = Math.round(h * TUNE.charMul);
    if (HI.bg.width !== bw || HI.bg.height !== bh) HI.bg.setSize(bw, bh);
    if (HI.ch.width !== cw || HI.ch.height !== ch) HI.ch.setSize(cw, ch);
  }
  // 人として描くもの：2人の体（顔写真の板は除く）と、手に持った武器
  const people = () => { const a = []; for (const P of [C.P1, C.P2]) if (P && P.R) { a.push(P.R.root); if (P.wpn && P.wpn.sl) a.push(P.wpn.sl); } return a; };
  function markPeople(list) {
    for (const o of S.children) if (o.isLight) o.layers.enable(HI.L); // 光も同じ layer に入れないと、人だけ描くとき真っ暗になる
    for (const r of list) r.traverse(o => { if (!(o.userData && o.userData.facePlate)) o.layers.enable(HI.L); });
  }
  function unmarkAll() { S.traverse(o => o.layers.disable(HI.L)); }
  // 1人分を描く（R.info.reset で骨の更新が1回分進む＝2人分を続けて描いても、それぞれの頭の隠し方が効く）
  function view(P, i, asp) {
    R.info.reset(); aimCam(P, i, asp); hideOwn(P, true);
    const list = people(), vis = list.map(o => o.visible);
    list.forEach(o => { o.visible = false; }); R.setRenderTarget(HI.bg); R.render(S, cam); list.forEach((o, k) => { o.visible = vis[k]; });
    markPeople(list); const bgc = S.background, ca = R.getClearAlpha(); R.getClearColor(HI.c);
    S.background = null; R.setClearColor(0x000000, 0); cam.layers.set(HI.L);
    R.setRenderTarget(HI.ch); R.render(S, cam);
    cam.layers.set(0); S.background = bgc; R.setClearColor(HI.c, ca); R.setRenderTarget(null);
    HI.calls = R.info.render.calls; HI.tris = R.info.render.triangles; // info は自動で戻さない設定なので、背景と人の2回分が足し上がっている
  }
  // 重ねて画面（いまのビューポート）へ
  function compose(flip) { HI.mat.uniforms.flip.value = flip; R.render(HI.scene, PIX.cam); }
  const render0 = PIX.render;
  function render() {
    if (!active()) return render0();
    const P1 = C.P1, P2 = C.P2; if (!P1 || !P2 || !P1.R || !P2.R) return render0();
    PIX.mat.uniforms.crt.value = PIX.crt ? 1 : 0;
    const [w, h] = PIX.dims(PIX.lvl), W3 = w * 3, H3 = h * 3, asp = PIX.aspect;
    hiSize(w, h); PIX.faceU.dep.value = HI.ch.depthTexture;
    if (!PIX.face) {
      view(P1, 0, asp); PIX.calls = HI.calls; PIX.tris = HI.tris;
      compose(0); PIX.hiFaces([[0, false]], W3, H3); hideOwn(P1, false); return;
    }
    // 対戦台方式：下＝1P の目、上＝2P の目（180度回すだけ。鏡にはしない）
    const all = H3 * 2 + PIX.gap; PIX.rot = true;
    R.autoClear = false; R.setViewport(0, 0, W3, all); R.clear(); R.autoClear = true;
    view(P1, 0, asp); let calls = HI.calls, tris = HI.tris;
    R.autoClear = false; R.setViewport(0, 0, W3, H3); compose(0); R.setViewport(0, 0, W3, all); R.autoClear = true;
    PIX.hiFaces([[0, false]], W3, H3); hideOwn(P1, false);
    view(P2, 1, asp); calls += HI.calls; tris += HI.tris;
    R.autoClear = false; R.setViewport(0, H3 + PIX.gap, W3, H3); compose(2); R.setViewport(0, 0, W3, all); R.autoClear = true;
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
    st.on = true; st.live = false; st.eye = [null, null]; st.pitch = [null, null]; st.crouch = [0, 0]; st.jump = [0, 0]; st.side = [0, 0]; st.stepBuf = [0, 0];
    C.setMode('T'); C.setVs(st.np > 1, st.np > 1); C.setInputHook(hook); C.setNoGuard(true);
    unlabel(); bindBtns(); document.body.classList.add('fps'); document.body.classList.remove('demo'); // URL から入ったとき、読み込み中に始まったデモの印が残らないように
    PIX.render = render;
    C.startMatch().then(() => document.body.classList.remove('demo'));
  }
  function stop() {
    if (!st.on) return; st.on = false;
    C.setInputHook(null); C.setNoGuard(false); PIX.render = render0; PIX.rot = false; PIX.faceU.dep.value = PIX.rt.depthTexture; unmarkAll();
    for (const P of [C.P1, C.P2]) if (P && P.R) hideOwn(P, false);
    if (st.keep) { C.setVs(st.keep.vs2, st.keep.face); C.setMode(st.keep.mode); }
    unlabel(); document.body.classList.remove('fps');
    cam.near = .1; PIX.faceU.near.value = .1; C.resizeMain();
  }
  window.CF_FPS = { start, stop, TUNE, HI, get on() { return st.on; }, get np() { return st.np; } };
})();
