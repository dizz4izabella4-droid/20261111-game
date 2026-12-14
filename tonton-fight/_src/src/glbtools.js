/* ===== GLB の直接読み書きと「計量」（軽量化） =====
 * GLTFExporter で書き出し直すと画像の再圧縮や情報の欠けが起きるので、glTF の JSON と
 * バイナリを直接組み直す。骨・スキン・材質・拡張・画像はそのまま残し、メッシュだけを削る。 */
const GLB = (() => {
  const MAGIC = 0x46546C67, JSON_T = 0x4E4F534A, BIN_T = 0x004E4942;
  const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const GET = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

  function parse(ab) {
    const dv = new DataView(ab);
    if (ab.byteLength < 20 || dv.getUint32(0, true) !== MAGIC) throw new Error('GLBファイルではありません');
    let off = 12, json = null, bin = new Uint8Array(0);
    while (off + 8 <= ab.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      if (type === JSON_T) json = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, off + 8, len)));
      else if (type === BIN_T) bin = new Uint8Array(ab, off + 8, len);
      off += 8 + len;
    }
    if (!json) throw new Error('GLBの中身（JSON）が見つかりません');
    if ((json.buffers || []).some(b => b.uri)) throw new Error('外部ファイルを参照するglTFには対応していません');
    return { json, bin };
  }

  function write(json, bin) {
    const enc = new TextEncoder().encode(JSON.stringify(json));
    const jl = (enc.length + 3) & ~3, bl = (bin.length + 3) & ~3;
    const total = 12 + 8 + jl + (bin.length ? 8 + bl : 0);
    const out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, MAGIC, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, jl, true); dv.setUint32(16, JSON_T, true); out.set(enc, 20);
    for (let i = 20 + enc.length; i < 20 + jl; i++) out[i] = 0x20;
    if (bin.length) { const o = 20 + jl; dv.setUint32(o, bl, true); dv.setUint32(o + 4, BIN_T, true); out.set(bin, o + 8); }
    return out.buffer;
  }

  /* 密な配列として読む（stride・sparse・位置ずれに対応） */
  function readAcc(g, i) {
    const a = g.json.accessors[i], n = NC[a.type], T = CT[a.componentType], cs = T.BYTES_PER_ELEMENT;
    const out = new T(a.count * n);
    if (a.bufferView != null) {
      const bv = g.json.bufferViews[a.bufferView], st = bv.byteStride || cs * n;
      const base = g.bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
      if (st === cs * n && base % cs === 0) out.set(new T(g.bin.buffer, base, a.count * n));
      else {
        const dv = new DataView(g.bin.buffer), get = GET[a.componentType];
        for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[get](base + k * st + c * cs, true);
      }
    }
    if (a.sparse) {
      const s = a.sparse, iv = g.json.bufferViews[s.indices.bufferView], vv = g.json.bufferViews[s.values.bufferView];
      const IT = CT[s.indices.componentType];
      const idx = new IT(g.bin.buffer.slice(g.bin.byteOffset + (iv.byteOffset || 0) + (s.indices.byteOffset || 0), g.bin.byteOffset + (iv.byteOffset || 0) + (s.indices.byteOffset || 0) + s.count * IT.BYTES_PER_ELEMENT));
      const vb = g.bin.byteOffset + (vv.byteOffset || 0) + (s.values.byteOffset || 0);
      const vals = new T(g.bin.buffer.slice(vb, vb + s.count * n * cs));
      for (let k = 0; k < s.count; k++) for (let c = 0; c < n; c++) out[idx[k] * n + c] = vals[k * n + c];
    }
    return { arr: out, n, type: a.type, ct: a.componentType, normalized: !!a.normalized, count: a.count };
  }

  /* ノードのワールド行列（休みの姿勢） */
  function nodeWorlds(json) {
    const N = json.nodes || [], par = new Array(N.length).fill(-1), W = [];
    N.forEach((n, i) => (n.children || []).forEach(c => par[c] = i));
    const loc = i => { const n = N[i], m = new THREE.Matrix4(); if (n.matrix) m.fromArray(n.matrix); else m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1]))); return m; };
    const get = i => { if (W[i]) return W[i]; const m = loc(i); if (par[i] >= 0) m.premultiply(get(par[i])); return (W[i] = m); };
    N.forEach((_, i) => get(i));
    return { W, par };
  }

  const tex = m => m && (m.pbrMetallicRoughness?.baseColorTexture || m.normalTexture || m.emissiveTexture || m.occlusionTexture || m.pbrMetallicRoughness?.metallicRoughnessTexture);

  /* 部品の一覧：種類（髪・輪郭線・服・顔・体）、重複、重さ */
  function analyze(g) {
    const J = g.json, { W } = nodeWorlds(J), prims = [], byMesh = {};
    (J.nodes || []).forEach((n, ni) => { if (n.mesh != null) (byMesh[n.mesh] = byMesh[n.mesh] || []).push(ni); });
    const accBytes = i => { if (i == null) return 0; const a = J.accessors[i]; return a.count * NC[a.type] * CT[a.componentType].BYTES_PER_ELEMENT; };
    (J.meshes || []).forEach((m, mi) => (m.primitives || []).forEach((p, pi) => {
      const nodes = byMesh[mi] || [], node = J.nodes[nodes[0]] || {}, mat = (J.materials || [])[p.material] || {};
      const label = [node.name, m.name, mat.name].filter(Boolean).join(' ');
      const L = label.toLowerCase();
      let cat = 'other';
      if (/outline/.test(L)) cat = 'outline';
      else if (/hair/.test(L)) cat = 'hair';
      else if (/cloth|shoe|cape|vest|pants|skirt|coat|shirt|sleeve/.test(L)) cat = 'cloth';
      else if (/face|paste|eye|mouth/.test(L)) cat = 'face';
      else if (/body|skin/.test(L)) cat = 'body';
      let bytes = (p.indices != null ? accBytes(p.indices) : 0);
      for (const k in p.attributes) bytes += accBytes(p.attributes[k]);
      (p.targets || []).forEach(t => { for (const k in t) bytes += accBytes(t[k]); });
      const pa = J.accessors[p.attributes.POSITION] || {};
      const w = nodes.length ? W[nodes[0]].elements.map(v => v.toFixed(4)).join(',') : '';
      const sig = [pa.count, (pa.min || []).map(v => v.toFixed(4)), (pa.max || []).map(v => v.toFixed(4)), p.indices != null ? J.accessors[p.indices].count : 0, node.skin != null ? 's' + node.skin : w].join('|');
      prims.push({ key: mi + ':' + pi, mi, pi, nodes, label, cat, bytes, sig, mode: p.mode == null ? 4 : p.mode, doubleSided: !!mat.doubleSided, skinned: node.skin != null, hasTex: !!tex(mat) });
    }));
    // 重複：同じ形・同じ位置の部品。両面表示のものを残す
    const groups = {};
    prims.forEach(p => (groups[p.sig] = groups[p.sig] || []).push(p));
    Object.values(groups).forEach(gr => { if (gr.length < 2) return; gr.sort((a, b) => (b.doubleSided - a.doubleSided)); gr.slice(1).forEach(p => p.dupOf = gr[0].key); });
    const images = (J.images || []).map((im, i) => ({ i, bytes: im.bufferView != null ? J.bufferViews[im.bufferView].byteLength : 0, mime: im.mimeType }));
    return { prims, images, total: g.bin.byteLength + 2000 };
  }

  /* 休みの姿勢でのワールド座標（スキンは逆バインド行列で変形して求める） */
  function worldPositions(g, prim, worlds) {
    const J = g.json, p = J.meshes[prim.mi].primitives[prim.pi], node = J.nodes[prim.nodes[0]];
    const pos = readAcc(g, p.attributes.POSITION).arr, n = pos.length / 3, out = new Float32Array(pos.length);
    const v = new THREE.Vector3();
    if (node && node.skin != null && p.attributes.JOINTS_0 != null) {
      const sk = J.skins[node.skin], ibm = sk.inverseBindMatrices != null ? readAcc(g, sk.inverseBindMatrices).arr : null;
      const mats = sk.joints.map((j, k) => { const m = worlds.W[j].clone(); if (ibm) m.multiply(new THREE.Matrix4().fromArray(ibm, k * 16)); return m; });
      const jt = readAcc(g, p.attributes.JOINTS_0).arr, wr = readAcc(g, p.attributes.WEIGHTS_0);
      const wt = wr.arr, wn = wr.normalized ? (wr.ct === 5121 ? 255 : 65535) : 1;
      const acc = new THREE.Vector3(), tmp = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        acc.set(0, 0, 0); let ws = 0;
        for (let k = 0; k < 4; k++) { const w = wt[i * 4 + k] / wn; if (!w) continue; tmp.fromArray(pos, i * 3).applyMatrix4(mats[jt[i * 4 + k]]); acc.addScaledVector(tmp, w); ws += w; }
        if (ws < 1e-6) acc.fromArray(pos, i * 3); else acc.multiplyScalar(1 / ws);
        out[i * 3] = acc.x; out[i * 3 + 1] = acc.y; out[i * 3 + 2] = acc.z;
      }
    } else {
      const m = node ? worlds.W[prim.nodes[0]] : new THREE.Matrix4();
      for (let i = 0; i < n; i++) { v.fromArray(pos, i * 3).applyMatrix4(m); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
    }
    return out;
  }
  function indicesOf(g, prim) {
    const p = g.json.meshes[prim.mi].primitives[prim.pi];
    if (p.indices != null) return readAcc(g, p.indices).arr;
    const n = g.json.accessors[p.attributes.POSITION].count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; return a;
  }

  /* 見えない面：いろいろな向きから三角形ごとに色（番号）を付けて描き、一度も映らなかった面を見えないとみなす。
   * 全身と頭まわり（髪・顔）を別々に拡大して調べる。映った面に隣り合う面も残して、穴を防ぐ。 */
  async function visibility(g, info, renderer, onProgress) {
    const worlds = nodeWorlds(g.json), test = info.prims.filter(p => p.mode === 4 && !p.dupOf);
    const scene = new THREE.Scene(), meshes = [], ranges = [];
    let base = 1; const headBox = new THREE.Box3(), allBox = new THREE.Box3();
    for (const p of test) {
      const pos = worldPositions(g, p, worlds), idx = indicesOf(g, p), nt = idx.length / 3;
      const P = new Float32Array(nt * 9), C = new Uint8Array(nt * 9);
      for (let t = 0; t < nt; t++) {
        const id = base + t, r = id & 255, gg = (id >> 8) & 255, b = (id >> 16) & 255;
        for (let k = 0; k < 3; k++) { const vi = idx[t * 3 + k]; P[t * 9 + k * 3] = pos[vi * 3]; P[t * 9 + k * 3 + 1] = pos[vi * 3 + 1]; P[t * 9 + k * 3 + 2] = pos[vi * 3 + 2]; C[t * 9 + k * 3] = r; C[t * 9 + k * 3 + 1] = gg; C[t * 9 + k * 3 + 2] = b; }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3, true));
      geo.computeBoundingBox(); allBox.union(geo.boundingBox); if (p.cat === 'hair' || p.cat === 'face') headBox.union(geo.boundingBox);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: p.doubleSided ? THREE.DoubleSide : THREE.FrontSide }));
      m.frustumCulled = false; scene.add(m); meshes.push(m);
      ranges.push({ p, base, nt, idx, nv: pos.length / 3 }); base += nt;
    }
    const seen = new Uint8Array(base + 1);
    const regions = [{ box: allBox, size: 1024 }];
    if (!headBox.isEmpty()) regions.push({ box: headBox.expandByScalar(.02), size: 1536 });
    const dirs = [], ND = 48;
    for (let i = 0; i < ND; i++) { const y = 1 - (i + .5) / ND * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
    const old = { t: renderer.getRenderTarget(), tm: renderer.toneMapping, enc: renderer.outputEncoding, cc: renderer.getClearColor(new THREE.Color()), ca: renderer.getClearAlpha(), sh: renderer.shadowMap.enabled };
    renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = false;
    let done = 0; const total = regions.length * dirs.length;
    for (const reg of regions) {
      const rt = new THREE.WebGLRenderTarget(reg.size, reg.size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
      rt.texture.encoding = THREE.LinearEncoding;
      const px = new Uint8Array(reg.size * reg.size * 4), c = reg.box.getCenter(new THREE.Vector3()), rad = reg.box.getSize(new THREE.Vector3()).length() / 2;
      const cam = new THREE.OrthographicCamera(-rad, rad, rad, -rad, .01, rad * 4);
      for (const d of dirs) {
        cam.position.copy(c).addScaledVector(d, rad * 2); cam.up.set(Math.abs(d.y) > .95 ? 1 : 0, Math.abs(d.y) > .95 ? 0 : 1, 0); cam.lookAt(c); cam.updateProjectionMatrix();
        renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, cam);
        renderer.readRenderTargetPixels(rt, 0, 0, reg.size, reg.size, px);
        for (let i = 0; i < px.length; i += 4) { const id = px[i] | (px[i + 1] << 8) | (px[i + 2] << 16); if (id) seen[id] = 1; }
        done++; if (onProgress && done % 4 === 0) { onProgress(done / total); await new Promise(r => setTimeout(r, 0)); }
      }
      rt.dispose();
    }
    renderer.setRenderTarget(old.t); renderer.toneMapping = old.tm; renderer.setClearColor(old.cc, old.ca); renderer.shadowMap.enabled = old.sh;
    meshes.forEach(m => { m.geometry.dispose(); m.material.dispose(); });
    // 三角形ごとの残す・削る（映った面＋その頂点を共有する面）
    const vis = {};
    for (const r of ranges) {
      const vmark = new Uint8Array(r.nv), keep = new Uint8Array(r.nt);
      for (let t = 0; t < r.nt; t++) if (seen[r.base + t]) { keep[t] = 1; vmark[r.idx[t * 3]] = vmark[r.idx[t * 3 + 1]] = vmark[r.idx[t * 3 + 2]] = 1; }
      let kept = 0;
      for (let t = 0; t < r.nt; t++) { if (!keep[t] && (vmark[r.idx[t * 3]] || vmark[r.idx[t * 3 + 1]] || vmark[r.idx[t * 3 + 2]])) keep[t] = 2; if (keep[t]) kept++; }
      vis[r.p.key] = { keep, kept, nt: r.nt };
    }
    return vis;
  }

  /* 髪を粗くする：細かい格子で近い頂点をまとめる（毛先が減る） */
  function cluster(pos, idx, cell) {
    const map = new Map(), rep = new Int32Array(pos.length / 3);
    for (let i = 0; i < rep.length; i++) {
      const k = Math.round(pos[i * 3] / cell) + ',' + Math.round(pos[i * 3 + 1] / cell) + ',' + Math.round(pos[i * 3 + 2] / cell);
      let r = map.get(k); if (r === undefined) { r = i; map.set(k, i); } rep[i] = r;
    }
    const out = [];
    for (let t = 0; t < idx.length; t += 3) { const a = rep[idx[t]], b = rep[idx[t + 1]], c = rep[idx[t + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
    return Uint32Array.from(out);
  }

  /* 軽くした GLB を組み立てる
   * opt: { dedupe, hidden, strip, outline, coarse, images }  vis: visibility() の結果  imgs: 差し替える画像 {index: Uint8Array} */
  function build(g, info, opt, vis, imgs) {
    const J = JSON.parse(JSON.stringify(g.json)), src = g.json;
    const chunks = []; let len = 0; const views = [], accs = [];
    const push = u8 => { const pad = (4 - (len % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); len += pad; } const o = len; chunks.push(u8); len += u8.length; return o; };
    const view = (u8, target) => { const v = { buffer: 0, byteOffset: push(u8), byteLength: u8.length }; if (target) v.target = target; views.push(v); return views.length - 1; };
    const ctOf = a => a instanceof Float32Array ? 5126 : a instanceof Uint32Array ? 5125 : a instanceof Uint16Array ? 5123 : a instanceof Uint8Array ? 5121 : a instanceof Int16Array ? 5122 : 5120;
    const acc = (arr, type, normalized, target, mm) => {
      const n = NC[type], a = { bufferView: view(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), target), componentType: ctOf(arr), count: arr.length / n, type };
      if (normalized) a.normalized = true;
      if (mm) { const mn = new Array(n).fill(Infinity), mx = new Array(n).fill(-Infinity); for (let i = 0; i < arr.length; i++) { const c = i % n; if (arr[i] < mn[c]) mn[c] = arr[i]; if (arr[i] > mx[c]) mx[c] = arr[i]; } a.min = mn; a.max = mx; }
      accs.push(a); return accs.length - 1;
    };
    const copied = {};
    const copyAcc = i => { if (i == null) return i; if (copied[i] != null) return copied[i]; const r = readAcc(g, i), sa = src.accessors[i]; return (copied[i] = acc(r.arr, sa.type, sa.normalized, null, !!sa.min)); };
    // メッシュ
    const removed = p => (opt.dedupe && p.dupOf) || (opt.outline && p.cat === 'outline');
    const meshMap = {}, newMeshes = [];
    (src.meshes || []).forEach((m, mi) => {
      const prims = [];
      m.primitives.forEach((p, pi) => {
        const info_p = info.prims.find(q => q.key === mi + ':' + pi);
        if (removed(info_p)) return;
        let idx = indicesOf(g, info_p);
        const v = opt.hidden && vis && vis[info_p.key];
        if (v && info_p.mode === 4) { const o = []; for (let t = 0; t < v.nt; t++) if (v.keep[t]) o.push(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]); idx = Uint32Array.from(o); }
        if (opt.coarse && info_p.cat === 'hair' && info_p.mode === 4) idx = cluster(readAcc(g, p.attributes.POSITION).arr, idx, .004);
        if (!idx.length) return;
        // 使う頂点だけに詰める
        const nv = src.accessors[p.attributes.POSITION].count, remap = new Int32Array(nv).fill(-1), order = [];
        for (let i = 0; i < idx.length; i++) { const o = idx[i]; if (remap[o] < 0) { remap[o] = order.length; order.push(o); } }
        const nn = order.length, IA = nn < 65536 ? Uint16Array : Uint32Array, ni = new IA(idx.length);
        for (let i = 0; i < idx.length; i++) ni[i] = remap[idx[i]];
        const take = (r) => { const T = r.arr.constructor, o = new T(nn * r.n); for (let k = 0; k < nn; k++) for (let c = 0; c < r.n; c++) o[k * r.n + c] = r.arr[order[k] * r.n + c]; return o; };
        const np = { attributes: {} };
        for (const name in p.attributes) {
          if (opt.strip && (name[0] === '_' || name === 'COLOR_1' || (/^TEXCOORD_[1-9]/.test(name)))) continue;
          if (opt.strip && /^TEXCOORD_0$/.test(name) && !info_p.hasTex) continue;
          const r = readAcc(g, p.attributes[name]); let arr = take(r), norm = r.normalized;
          if (opt.strip && /^COLOR_/.test(name) && r.ct === 5126) { const u = new Uint8Array(arr.length); for (let i = 0; i < arr.length; i++) u[i] = Math.max(0, Math.min(255, Math.round(arr[i] * 255))); arr = u; norm = true; }
          np.attributes[name] = acc(arr, r.type, norm, 34962, name === 'POSITION');
        }
        np.indices = acc(ni, 'SCALAR', false, 34963, false);
        if (p.material != null) np.material = p.material;
        if (p.mode != null) np.mode = p.mode;
        if (p.targets && !(info_p.cat === 'hair')) np.targets = p.targets.map(t => { const o = {}; for (const k in t) { const r = readAcc(g, t[k]); o[k] = acc(take(r), r.type, r.normalized, 34962, k === 'POSITION'); } return o; });
        if (p.extras) np.extras = p.extras;
        prims.push(np);
      });
      if (prims.length) { meshMap[mi] = newMeshes.length; const nm = Object.assign({}, m, { primitives: prims }); if (!prims.some(q => q.targets)) { delete nm.weights; } newMeshes.push(nm); }
    });
    J.meshes = newMeshes;
    (J.nodes || []).forEach(n => { if (n.mesh == null) return; if (meshMap[n.mesh] == null) { delete n.mesh; delete n.skin; delete n.weights; } else n.mesh = meshMap[n.mesh]; });
    // スキン・アニメーション
    (J.skins || []).forEach(s => { if (s.inverseBindMatrices != null) s.inverseBindMatrices = copyAcc(s.inverseBindMatrices); });
    (J.animations || []).forEach(a => a.samplers.forEach(s => { s.input = copyAcc(s.input); s.output = copyAcc(s.output); }));
    // 画像（元のバイト列のまま。縮小を選んだものだけ差し替え）
    (J.images || []).forEach((im, i) => {
      if (im.bufferView == null) return;
      let u8 = imgs && imgs[i];
      if (u8) im.mimeType = imgs.mime[i];
      else { const bv = src.bufferViews[im.bufferView]; u8 = new Uint8Array(g.bin.buffer, g.bin.byteOffset + (bv.byteOffset || 0), bv.byteLength); }
      im.bufferView = view(u8.slice ? u8.slice() : u8);
    });
    J.accessors = accs; J.bufferViews = views; J.buffers = [{ byteLength: len }];
    const bin = new Uint8Array(len); let o = 0; for (const c of chunks) { bin.set(c, o); o += c.length; }
    if (!(J.meshes || []).length) throw new Error('すべての部品が削られました');
    return write(J, bin);
  }

  /* 画像を半分の大きさにする（透明を使わない画像は JPEG） */
  async function shrinkImages(g) {
    const out = { mime: {} };
    for (const [i, im] of (g.json.images || []).entries()) {
      if (im.bufferView == null) continue;
      const bv = g.json.bufferViews[im.bufferView], bytes = new Uint8Array(g.bin.buffer, g.bin.byteOffset + (bv.byteOffset || 0), bv.byteLength).slice();
      try {
        const bmp = await createImageBitmap(new Blob([bytes], { type: im.mimeType || 'image/png' }));
        if (bmp.width <= 256) continue;
        const c = document.createElement('canvas'); c.width = bmp.width >> 1; c.height = bmp.height >> 1;
        const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height).data; let alpha = false; for (let k = 3; k < d.length; k += 16) if (d[k] < 250) { alpha = true; break; }
        const mime = alpha ? 'image/png' : 'image/jpeg';
        const blob = await new Promise(r => c.toBlob(r, mime, .9));
        const u8 = new Uint8Array(await blob.arrayBuffer());
        if (u8.length < bytes.length) { out[i] = u8; out.mime[i] = mime; }
      } catch (e) { }
    }
    return out;
  }

  /* ファイター情報（キャラ名・技）を asset.extras に書き込む。メッシュはそのまま */
  function getFighter(g) { const x = g.json.asset && g.json.asset.extras && g.json.asset.extras.crimeFight; return x && x.format === 'crime-fight-fighter-v1' ? x : null; }
  function setFighter(ab, data) {
    const g = parse(ab), J = g.json; J.asset = J.asset || { version: '2.0' };
    J.asset.extras = Object.assign({}, J.asset.extras || {}, { crimeFight: data });
    return write(J, new Uint8Array(g.bin));
  }
  return { parse, write, readAcc, nodeWorlds, analyze, visibility, build, shrinkImages, getFighter, setFighter, NC };
})();
