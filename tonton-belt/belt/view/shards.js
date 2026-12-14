/* 見た目の層：破片・火花・煙。作っては捨てるのをやめ、板を使い回す（破片は InstancedMesh 1つ＝描画1回）
   物理演算は使わない：放物線＋床で1回跳ねて消える。当たり判定はない。上限 shardMax */
window.BELT = window.BELT || {};
BELT.shards = (function () {
  let THREE, mesh, N = 0, parts = [], free = [], live = 0, sparkPool = [], smokePool = [], scene;
  const m4 = () => new THREE.Matrix4(), q = () => new THREE.Quaternion();
  let M, Q, E, V, S1, C1;
  function init(C) {
    THREE = C.THREE; scene = C.S; N = BELT.TUNING.shardMax;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.4, 0, .5, -.3, 0, 0, .55, 0], 3)); g.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: .85, depthWrite: false });
    mesh = new THREE.InstancedMesh(g, mat, N); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 5;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    scene.add(mesh); parts = []; free = []; for (let i = 0; i < N; i++) { parts.push({ on: false }); free.push(i); }
    M = m4(); Q = q(); E = new THREE.Euler(); V = new THREE.Vector3(); S1 = new THREE.Vector3(); C1 = new THREE.Color();
    // 火花（スプライト12枚を使い回す）・煙（8枚）
    const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,240,180,.9)'); r.addColorStop(1, 'rgba(255,160,40,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    const tx = new THREE.CanvasTexture(k);
    for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, blending: THREE.AdditiveBlending })); s.visible = false; s.renderOrder = 20; scene.add(s); sparkPool.push({ s, t: 0, life: 0 }); }
    const k2 = document.createElement('canvas'); k2.width = k2.height = 64; const y = k2.getContext('2d'), r2 = y.createRadialGradient(32, 32, 0, 32, 32, 32);
    r2.addColorStop(0, 'rgba(240,240,240,.9)'); r2.addColorStop(1, 'rgba(240,240,240,0)'); y.fillStyle = r2; y.fillRect(0, 0, 64, 64); const tx2 = new THREE.CanvasTexture(k2);
    for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx2, transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 6; scene.add(s); smokePool.push({ s, t: 0, life: 0 }); }
  }
  function dispose() { if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); } sparkPool.forEach(p => scene.remove(p.s)); smokePool.forEach(p => scene.remove(p.s)); sparkPool = []; smokePool = []; mesh = null; }
  // 破片を n 枚（足りなければ古いものから使う）
  function burst(x, y, z, n, o) {
    o = o || {}; const col = o.color != null ? o.color : 0xbfe6ff, sz = o.size || 1;
    for (let i = 0; i < n; i++) {
      let id = free.pop(); if (id == null) { let oldest = 0, a = -1; for (let j = 0; j < N; j++) if (parts[j].t > a) { a = parts[j].t; oldest = j; } id = oldest; } else live++;
      const p = parts[id], ang = Math.random() * Math.PI * 2, sp = (1 + Math.random() * 3) * (o.power || 1);
      Object.assign(p, { on: true, x: x + (Math.random() - .5) * (o.w || .3), y: y + (Math.random() - .5) * (o.h || .3), z: z + (Math.random() - .5) * .3,
        vx: Math.cos(ang) * sp + (o.dir || 0) * 2, vy: Math.abs(Math.sin(ang)) * sp * .9 + 1.2, vz: (Math.random() - .2) * 1.8, rx: Math.random() * 6, ry: Math.random() * 6, vr: (Math.random() - .5) * 18,
        s: (.04 + Math.random() * .1) * sz, t: 0, life: .9 + Math.random() * .7, bounced: false, c: col });
      C1.setHex(col).multiplyScalar(.85 + Math.random() * .3); mesh.instanceColor.setXYZ(id, C1.r, C1.g, C1.b);
    }
    mesh.instanceColor.needsUpdate = true;
  }
  function spark(x, y, z, big, col, blocked) {
    const p = sparkPool.find(q => q.t >= q.life) || sparkPool[0]; p.t = 0; p.life = big ? .22 : .14; p.big = big;
    p.s.visible = true; p.s.position.set(x, y, z + .2); p.s.material.color.setHex(col || (blocked ? 0x9fd8ff : 0xffffff)); p.s.material.rotation = Math.random() * 6;
  }
  function smoke(x, z, r) { for (let i = 0; i < 4; i++) { const p = smokePool.find(q => q.t >= q.life) || smokePool[i]; p.t = 0; p.life = 1.4 + Math.random() * .6; p.r = r; p.s.visible = true; p.s.position.set(x + (Math.random() - .5) * r, .5 + Math.random() * .6, z + (Math.random() - .5) * .5); } }
  function update(dt) {
    if (!mesh) return; let n = 0;
    for (let i = 0; i < N; i++) {
      const p = parts[i]; if (!p.on) continue; p.t += dt;
      if (p.t >= p.life) { p.on = false; free.push(i); live--; continue; }
      p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.vr * dt; p.ry += p.vr * .7 * dt;
      if (p.y < .01) { if (!p.bounced) { p.bounced = true; p.y = .01; p.vy = -p.vy * .35; p.vx *= .5; p.vz *= .5; p.vr *= .4; } else { p.y = .01; p.vy = 0; p.vx *= .8; p.vz *= .8; } }
      const k = Math.min(1, (p.life - p.t) / .3), s = p.s * k;
      E.set(p.rx, p.ry, 0); Q.setFromEuler(E); V.set(p.x, p.y, p.z); S1.set(s, s, s); M.compose(V, Q, S1); mesh.setMatrixAt(n, M);
      n++;
    }
    // 使っている破片を前から詰めて描くので、色も同じ順に書き直す
    let j = 0; for (let i = 0; i < N; i++) { const p = parts[i]; if (!p.on) continue; C1.setHex(p.c); mesh.instanceColor.setXYZ(j++, C1.r, C1.g, C1.b); }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    for (const p of sparkPool) { if (p.t >= p.life) { p.s.visible = false; continue; } p.t += dt; const k = p.t / p.life, sc = (p.big ? .9 : .5) * (.5 + k); p.s.scale.set(sc, sc, 1); p.s.material.opacity = 1 - k; }
    for (const p of smokePool) { if (p.t >= p.life) { p.s.visible = false; continue; } p.t += dt; const k = p.t / p.life, sc = .8 + p.r * k; p.s.scale.set(sc, sc, 1); p.s.material.opacity = .7 * (1 - k); p.s.position.y += dt * .3; }
  }
  return { init, dispose, burst, spark, smoke, update, get count() { return mesh ? mesh.count : 0; } };
})();
