const cv = document.getElementById('c');
const MOBILE = matchMedia('(pointer:coarse)').matches;
// 方針書 4-1：3D は小さな内部解像度（384×216）に描き、ドットのまま拡大する。アンチエイリアス・影・映り込みは使わない
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
R.setPixelRatio(1); R.outputEncoding = THREE.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; // 影を落とす光があるのはベルトだけ
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.info.autoReset = false;
const S = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 60);
const TX = {}; ['floor', 'wallpaper', 'wainscot', 'plaster', 'wood', 'cloth', 'burlap', 'metal'].forEach(n => TX[n] = 'tex/' + n + '.jpg');
/* ---------- 低解像度の描画＋拡大（ブラウン管処理と拡大を1回にまとめる） ----------
   1. シーンを内部解像度のレンダーターゲットへ（NearestFilter）
   2. 板1枚で画面へ。出力は内部解像度の3倍まで。残りの拡大は CSS（image-rendering: pixelated）
   動的解像度：PIX.setLevel(0〜2)＝384×216／320×180／256×144（screens.js の PERF が切り替える） */
const PIX = {
  levels: [[640, 360], [512, 288], [384, 216], [320, 180], [256, 144]], lvl: 0, crt: true,
  rt: new THREE.WebGLRenderTarget(384, 216, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false }),
  scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
};
PIX.rt.texture.encoding = THREE.sRGBEncoding; // トーンマッピング・sRGB 変換までレンダーターゲットに書く。板は写すだけ
/* 主人公だけ高解像度：背景と敵は低解像度（PIX.rt）、主人公は画面の実寸（3倍）で別の絵（PIX.hrt）に描いて、合成のときに重ねる。
   前後関係は、顔の重ね方と同じく低解像度側の奥行き（PIX.rt.depthTexture）で判定する。主人公のメッシュは layer 3 にも入れ、
   低解像度の描きでは色も奥行きも書かない（影だけ落とす）。2P対面（PIX.face）のときは使わず、今まで通り低解像度で描く。 */
PIX.hrt = new THREE.WebGLRenderTarget(1152, 648, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false });
PIX.hrt.texture.encoding = THREE.sRGBEncoding; PIX.heroList = []; PIX.heroMats = new Set(); PIX._ln = null; PIX._lt = 0;
PIX.heroU = { hdep: { value: null }, hvp: { value: new THREE.Vector4(0, 0, 1, 1) }, hnear: { value: 0.1 }, hfar: { value: 60 }, hp: { value: 0 } };
PIX.heroSet = on => { for (const m of PIX.heroMats) { m.colorWrite = on; m.depthWrite = on; } PIX.heroU.hp.value = on ? 1 : 0; };
PIX.heroPatch = m => { if (m.userData.hp) return; m.userData.hp = true; const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); Object.assign(sh.uniforms, PIX.heroU);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform sampler2D hdep; uniform vec4 hvp; uniform float hnear, hfar, hp;\nfloat hvz(float d){ return (hnear * hfar) / ((hfar - hnear) * d - hfar); }\nvoid main() { if (hp > .5) { float sz = hvz(texture2D(hdep, (gl_FragCoord.xy - hvp.xy) / hvp.zw).x), fz = hvz(gl_FragCoord.z); if (sz > fz + .03) discard; }'); };
  m.customProgramCacheKey = () => (key ? key.call(m) : '') + 'h'; m.needsUpdate = true; PIX.heroMats.add(m); };
PIX.heroAdd = sc => { if (!sc || sc.userData.hero) return; sc.userData.hero = true; PIX.heroList.push(sc);
  sc.traverse(o => { if (o.userData.facePlate || (o.layers.mask & 4)) return; o.layers.enable(3); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(PIX.heroPatch); }); };
PIX.heroActive = () => { if (PIX.face) return false; PIX.heroList = PIX.heroList.filter(o => { let p = o; while (p.parent) p = p.parent; return p === S; }); return PIX.heroList.some(o => o.visible); };
PIX.mat = new THREE.ShaderMaterial({
  uniforms: { t: { value: PIX.rt.texture }, res: { value: new THREE.Vector2(384, 216) }, crt: { value: 1 }, flip: { value: 0 }, hero: { value: null }, hon: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'uniform sampler2D t; uniform vec2 res; uniform float crt; uniform float flip; uniform sampler2D hero; uniform float hon; varying vec2 vUv;\n' +
    'void main(){ vec2 uv = flip > 1.5 ? 1. - vUv : flip > .5 ? vec2(vUv.x, 1. - vUv.y) : vUv; vec3 c = texture2D(t, uv).rgb;\n' + // flip＝対面の2P側（1：上下だけ反転＝180度回して左右反転。2：180度回転だけ＝ベルトスクロールの対戦台方式、2人とも同じ絵）
    ' vec2 px = 1. / res; vec3 gl = vec3(0.); for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 o = vec2(cos(a), sin(a)); gl += max(texture2D(t, uv + o * px * 2.5).rgb - .8, 0.) + max(texture2D(t, uv + o * px * 6.).rgb - .8, 0.); }\n' + // 明るいところのにじみ（発光）
    ' if (crt > .5) { float y = fract(uv.y * res.y); c *= .72 + .28 * sin(y * 3.14159);\n' + // 走査線（ドット1段ごとの上下を暗く）
    '  vec2 d = vUv - .5; c *= 1.12 - dot(d, d) * 1.1; }\n' + // 四隅を暗く
    ' if (hon > .5) { vec4 hc = texture2D(hero, uv); c = mix(c, hc.rgb, hc.a); }\n' + // 主人公（高解像度の別描き）を重ねる
    ' c += gl * .2; gl_FragColor = vec4(c, 1.); }',
  depthTest: false, depthWrite: false,
});
PIX.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), PIX.mat));
/* 対面（PIX.face＝真ん中の帯の高さ÷モニターの高さ。0 なら通常）：3D は1回だけ描き、板を2回貼る。
   キャンバスは 下＝1P のモニター／すき間（帯）／上＝2P のモニター（上下反転）。uniforms は共有し flip だけ別 */
PIX.aspect = 16 / 9; PIX.face = 0; PIX.gap = 0; PIX.rot = false; // rot＝2P 側を180度回すだけ（ベルトスクロール）
PIX.mat2 = new THREE.ShaderMaterial({ uniforms: { t: PIX.mat.uniforms.t, res: PIX.mat.uniforms.res, crt: PIX.mat.uniforms.crt, flip: { value: 1 }, hero: PIX.mat.uniforms.hero, hon: PIX.mat.uniforms.hon }, vertexShader: PIX.mat.vertexShader, fragmentShader: PIX.mat.fragmentShader, depthTest: false, depthWrite: false });
PIX.scene2 = new THREE.Scene(); PIX.scene2.add(new THREE.Mesh(PIX.scene.children[0].geometry, PIX.mat2));
PIX.dims = i => { const w = PIX.levels[i][0]; return [w, Math.round(w / PIX.aspect)]; }; // 横幅はそのまま、縦はモニターの縦横比に合わせる（16:9 なら表のとおり）
PIX.setLevel = i => { PIX.lvl = i; const [w, h] = PIX.dims(i); PIX.rt.setSize(w, h); PIX.hrt.setSize(w * 3, h * 3); PIX.mat.uniforms.res.value.set(w, h); PIX.gap = PIX.face ? Math.round(h * 3 * PIX.face) : 0; R.setSize(w * 3, PIX.face ? h * 6 + PIX.gap : h * 3, false); };
PIX.setLayout = (aspect, face) => { if (PIX.aspect === aspect && PIX.face === face) return; PIX.aspect = aspect; PIX.face = face; PIX.setLevel(PIX.lvl); };
PIX.render = () => { R.info.reset(); PIX.mat.uniforms.crt.value = PIX.crt ? 1 : 0; const H = PIX.heroActive(); PIX.heroSet(!H); PIX.heroU.hdep.value = null; PIX.mat.uniforms.hon.value = H ? 1 : 0; // 低解像度の描き中は奥行きを読まない（描き先と同じ絵を読むのは不可）
  R.setRenderTarget(PIX.rt); R.render(S, cam); PIX.calls = R.info.render.calls; PIX.tris = R.info.render.triangles;
  if (H) { // 主人公だけ実寸で別に描く（影の更新は省く）
    if (!PIX._ln || ++PIX._lt % 30 === 0) { PIX._ln = []; S.traverse(o => { if (o.isLight) PIX._ln.push(o); }); } for (const l of PIX._ln) l.layers.enable(3);
    const bg = S.background, cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(), sz = PIX.hrt.width;
    PIX.heroU.hdep.value = PIX.rt.depthTexture; PIX.heroU.hvp.value.set(0, 0, PIX.hrt.width, PIX.hrt.height); PIX.heroU.hnear.value = cam.near; PIX.heroU.hfar.value = cam.far; PIX.mat.uniforms.hero.value = PIX.hrt.texture;
    S.background = null; R.setClearColor(0x000000, 0); R.shadowMap.autoUpdate = false; cam.layers.set(3); PIX.heroSet(true);
    R.setRenderTarget(PIX.hrt); R.clear(); R.render(S, cam); PIX.heroSet(false); PIX.heroU.hdep.value = null;
    cam.layers.set(0); R.shadowMap.autoUpdate = true; R.setClearColor(cc, ca); S.background = bg; }
  R.setRenderTarget(null);
  const [w, h] = PIX.dims(PIX.lvl), W3 = w * 3, H3 = h * 3;
  if (!PIX.face) { R.render(PIX.scene, PIX.cam); PIX.hiFaces([[0, false]], W3, H3); return; }
  const all = H3 * 2 + PIX.gap;
  R.autoClear = false; R.setViewport(0, 0, W3, all); R.clear();
  R.setViewport(0, 0, W3, H3); R.render(PIX.scene, PIX.cam);
  PIX.mat2.uniforms.flip.value = PIX.rot ? 2 : 1; R.setViewport(0, H3 + PIX.gap, W3, H3); R.render(PIX.scene2, PIX.cam);
  R.setViewport(0, 0, W3, all); R.autoClear = true; PIX.hiFaces([[0, false], [H3 + PIX.gap, true]], W3, H3); };
/* 顔の板（layer 2）だけ、仕上がりの画面の解像度（内部の3倍）で上に重ねる。ブラウン管の処理はかからない（顔だけくっきり＝浮いてよい、2026-12-02 利用者）。
   手前に腕などがあれば隠れるよう、低解像度で描いたときの奥行き（PIX.rt.depthTexture）と比べる（体を描き直さないので軽い）。
   対面の上（2P）は上下反転して描く。板が場面になければ何もしない */
PIX.rt.depthTexture = new THREE.DepthTexture(384, 216); PIX.rt.depthTexture.type = THREE.UnsignedIntType;
PIX.faces = []; PIX._v1 = new THREE.Vector3(); PIX._v2 = new THREE.Vector3(); PIX._v3 = new THREE.Vector3(); PIX._q = new THREE.Quaternion(); PIX._q2 = new THREE.Quaternion(); PIX._up = new THREE.Vector3(0, 1, 0); PIX.faceU = { dep: { value: PIX.rt.depthTexture }, vp: { value: new THREE.Vector4(0, 0, 1, 1) }, flip: { value: 0 }, near: { value: cam.near }, far: { value: cam.far } };
PIX.faceMat = map => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: Object.assign({ map: { value: map } }, PIX.faceU),
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: '#include <packing>\nuniform sampler2D map; uniform sampler2D dep; uniform vec4 vp; uniform float flip, near, far; varying vec2 vUv;\n' +
    'void main(){ vec2 s = (gl_FragCoord.xy - vp.xy) / vp.zw; if (flip > 1.5) s = 1. - s; else if (flip > .5) s.y = 1. - s.y;\n' +
    ' float sz = perspectiveDepthToViewZ(texture2D(dep, s).x, near, far), fz = perspectiveDepthToViewZ(gl_FragCoord.z, near, far);\n' +
    ' if (sz > fz + .03) discard;\n' + // 3cm より手前に何かある（腕・相手の体）→ 隠れる
    ' gl_FragColor = vec4(texture2D(map, vUv).rgb * .9, 1.); }' });
PIX.hiFaces = (views, W3, H3) => {
  let any = false;
  for (let i = PIX.faces.length - 1; i >= 0; i--) { let o = PIX.faces[i]; const f = o; while (o.parent) o = o.parent; if (o === S && f.visible) { any = true; f.userData.miss = 0; } else if (++f.userData.miss > 600) PIX.faces.splice(i, 1); }
  if (!any) return;
  // 横から見る場面が多いので、板は頭の中心からカメラ側へ出し、カメラへ向ける（左右の回転だけ。頭の傾きには付いていかない）
  for (const f of PIX.faces) { const u = f.userData, p = f.parent; if (!u.c || !p) continue;
    p.updateWorldMatrix(true, false); const c = PIX._v1.copy(u.c).applyMatrix4(p.matrixWorld), d = PIX._v2.set(cam.position.x - c.x, 0, cam.position.z - c.z).normalize();
    c.addScaledVector(d, u.r); f.position.copy(p.worldToLocal(PIX._v3.copy(c)));
    PIX._q.setFromAxisAngle(PIX._up, Math.atan2(d.x, d.z)); p.getWorldQuaternion(PIX._q2); f.quaternion.copy(PIX._q2.invert().multiply(PIX._q)); f.updateMatrixWorld(); }
  const bg = S.background, pm = cam.projectionMatrix, keep = pm.clone(); S.background = null; R.autoClear = false; R.setScissorTest(true);
  for (const [y, flip] of views) {
    R.setViewport(0, y, W3, H3); R.setScissor(0, y, W3, H3); R.clearDepth(); PIX.faceU.vp.value.set(0, y, W3, H3); PIX.faceU.flip.value = flip ? (PIX.rot ? 2 : 1) : 0;
    if (flip) { const e = pm.elements; e[1] *= -1; e[5] *= -1; e[9] *= -1; e[13] *= -1; if (PIX.rot) { e[0] *= -1; e[4] *= -1; e[8] *= -1; e[12] *= -1; } }
    cam.layers.set(2); R.render(S, cam);
    pm.copy(keep);
  }
  cam.layers.set(0); S.background = bg; R.setScissorTest(false); R.setViewport(0, 0, W3, PIX.face ? H3 * 2 + PIX.gap : H3); R.autoClear = true;
};
PIX.setLevel(2); // 背景と敵は384×216（主人公だけ実寸）

/* タイトルの設定ボタン：名前の下に ON／OFF を出す（2026-12-02） */
function optHtml(name, on) { return name + '<b class="st ' + (on ? 'on' : 'off') + '">' + (on ? 'ON' : 'OFF') + '</b>'; }
