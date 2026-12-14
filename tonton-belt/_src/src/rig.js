/* ===== 体の動き：見えない人形（リグ）→ GLB の骨、モーションキャプチャー → GLB の骨 =====
 * ゲームの判定と通常技の動きは、骨の長さだけを持つ見えない人形で計算する。
 * 表示は取り込んだ GLB をそのまま使い、人形の向き（または撮った動き）を骨に写す。 */
const BASE_PROP = { hipY: .892, hipW: .2002, shY: 1.335, shW: .2502, neckY: 1.42, headY: 1.481, headW: .151, headH: .191, headD: .15,
  uArm: .2656, fArm: .2707, thigh: .3826, shin: .3933, ankleY: .1165, footL: .21 };

/* GLB の骨の位置から体の寸法を読む */
function propFromJSON(json) {
  const { W } = GLB.nodeWorlds(json), pos = {};
  (json.nodes || []).forEach((n, i) => { if (n.name && !(n.name in pos)) pos[n.name] = new THREE.Vector3().setFromMatrixPosition(W[i]); });
  const need = ['hips', 'neck', 'head', 'upperarm_l', 'forearm_l', 'hand_l', 'thigh_l', 'shin_l', 'foot_l'];
  for (const k of need) if (!pos[k]) throw new Error('骨「' + k + '」が見つかりません（スペアボディ系のGLBを選んでください）');
  const d = (a, b) => pos[a] && pos[b] ? pos[a].distanceTo(pos[b]) : null, P = Object.assign({}, BASE_PROP);
  Object.assign(P, { hipY: pos.hips.y, hipW: Math.abs(pos.thigh_l.x - (pos.thigh_r ? pos.thigh_r.x : -pos.thigh_l.x)), shY: pos.upperarm_l.y, shW: Math.abs(pos.upperarm_l.x) * 2,
    neckY: pos.neck.y, headY: pos.head.y, uArm: d('upperarm_l', 'forearm_l'), fArm: d('forearm_l', 'hand_l'), thigh: d('thigh_l', 'shin_l'), shin: d('shin_l', 'foot_l'), ankleY: pos.foot_l.y });
  let params = {}; (json.scenes || []).forEach(s => { if (s.extras && s.extras.params) params = s.extras.params; });
  if (params.footLength) P.footL = params.footLength;
  P.height = Math.max(...Object.values(pos).map(v => v.y)) + (params.headHeight || .2) * .6;
  return P;
}

/* 見えない人形：関節の Group だけ（表示はしない） */
function buildRig(P) {
  const G = () => new THREE.Group(), root = G(), pelvis = G(); root.add(pelvis);
  const spine = G(); spine.position.y = .03; pelvis.add(spine);
  const tl = P.shY - P.hipY;
  const neck = G(); neck.position.set(0, P.neckY - P.hipY - .03, -.02); spine.add(neck);
  const head = G(); head.position.y = P.headY - P.neckY; neck.add(head);
  const sh = [], el = [], wr = [], hp = [], kn = [], an = [];
  [1, -1].forEach((s, i) => {
    const a = G(); a.position.set(s * P.shW / 2 * .95, tl - .045, -.015); spine.add(a); sh[i] = a;
    const e = G(); e.position.y = -P.uArm; a.add(e); el[i] = e;
    const w = G(); w.position.y = -P.fArm; e.add(w); wr[i] = w;
    const h = G(); h.position.set(s * P.hipW / 2, 0, 0); pelvis.add(h); hp[i] = h;
    const k = G(); k.position.y = -P.thigh; h.add(k); kn[i] = k;
    const n = G(); n.position.y = -P.shin; k.add(n); an[i] = n;
  });
  return { root, pelvis, spine, neck, head, sh, el, wr, hp, kn, an, P };
}

/* ---------- ポーズ（角度の並び） ---------- */
const PK = ['sp', 'tw', 'hd', 'lS', 'lSo', 'lE', 'rS', 'rSo', 'rE', 'lH', 'lHo', 'lK', 'rH', 'rHo', 'rK', 'lA', 'rA', 'pit'];
const PI_ = k => PK.indexOf(k);
function pose(o, base) { const a = base ? base.slice() : new Float32Array(PK.length); for (const k in o) a[PI_(k)] = o[k]; return a; }
const STANCE = pose({ sp: .12, tw: -.35, hd: -.08, lS: .95, lSo: .15, lE: 2.0, rS: .55, rSo: .25, rE: 2.35, lH: .36, lHo: .05, lK: .42, rH: -.3, rHo: .05, rK: .32 });
const LEGS_C = { lH: 1.25, lHo: .18, lK: 2.15, rH: .45, rHo: .15, rK: 2.05, sp: .45, hd: -.3 };
const POSES = {
  stance: STANCE,
  guard: pose({ sp: .18, tw: -.2, lS: 1.3, lSo: .32, lE: 2.5, rS: 1.2, rSo: .32, rE: 2.55 }, STANCE),
  crouch: pose(Object.assign({ tw: -.3 }, LEGS_C), STANCE),
  jump: pose({ sp: .1, lH: 1.0, lK: 1.6, rH: .5, rK: 1.8, lA: .3, rA: .3 }, STANCE),
  run: pose({ sp: .55, tw: -.15, hd: -.45, lS: -.4, lSo: .2, lE: 1.2, rS: -.6, rSo: .2, rE: 1.2 }, STANCE),
  airdash: pose({ sp: .45, hd: -.35, lS: -.6, lSo: .3, lE: .8, rS: -.7, rSo: .3, rE: .8, lH: .9, lK: 1.5, rH: .1, rK: .6, lA: .4, rA: .5 }, STANCE),
  backdash: pose({ sp: -.15, lH: .2, lK: .9, rH: -.2, rK: 1.1, lS: 1.2, lE: 2.4, rS: 1.1, rE: 2.4 }, STANCE),
  jab: pose({ tw: -.6, sp: .2, lS: 1.58, lSo: .02, lE: .05 }, STANCE),
  cross: pose({ tw: .5, sp: .25, rS: 1.58, rSo: 0, rE: .05, lS: .9, lE: 2.2, rH: -.45, lK: .5 }, STANCE),
  fkick: pose({ sp: -.3, tw: -.1, rH: 1.55, rHo: 0, rK: .12, rA: .6, lH: .05, lK: .12, lS: .7, lE: 2.2 }, STANCE),
  hkick: pose({ sp: -.55, tw: .25, rH: 2.15, rHo: .1, rK: 0, rA: .6, lH: -.05, lK: .05, lS: .5, lSo: .4, lE: 1.6, rS: .2, rSo: .5, rE: 1.2 }, STANCE),
  upper: pose({ sp: -.25, tw: .45, rS: 2.6, rSo: .1, rE: .6, lS: .8, lE: 2.2, lH: .3, lK: .2, rH: -.2, rK: .2, rA: .5 }, STANCE),
  cpunch: pose(Object.assign({ tw: -.55, lS: 1.45, lSo: .02, lE: .08 }, LEGS_C), STANCE),
  sweep: pose({ sp: .55, tw: .2, hd: -.4, lH: 1.25, lHo: .18, lK: 2.2, rH: 1.5, rHo: .35, rK: 0, rA: .3, lS: .35, lSo: .3, lE: .6, rS: .9, rE: 1.6 }, STANCE),
  ckick: pose(Object.assign({ tw: .1, rH: 1.3, rHo: .2, rK: .1, rA: .5, lS: 1.0, lE: 2.2 }, LEGS_C, { rH: 1.3, rK: .1 }), STANCE),
  jkick: pose({ sp: -.15, lH: 1.35, lK: .1, lA: .6, rH: .6, rK: 1.8 }, STANCE),
  jpunch: pose({ tw: -.5, lS: 1.45, lE: .1, lH: .9, lK: 1.5, rH: .5, rK: 1.8 }, STANCE),
  jdive: pose({ sp: .3, tw: .2, rH: 1.1, rK: .1, rA: .7, lH: .3, lK: 1.6, lS: .2, lSo: .6, lE: 1, rS: .2, rSo: .6, rE: 1 }, STANCE),
  hit: pose({ sp: -.45, tw: .15, hd: -.45, lS: .3, lSo: .55, lE: .7, rS: .2, rSo: .5, rE: .6, lK: .55 }, STANCE),
  hitlow: pose({ sp: .5, hd: .25, lK: .8, rK: .6, lS: .5, rS: .4 }, STANCE),
  airhit: pose({ sp: -.6, hd: -.5, lS: .1, lSo: .9, lE: .4, rS: 0, rSo: .9, rE: .3, lH: .6, lK: .9, rH: .3, rK: .5, lA: .5, rA: .5 }, STANCE),
  down: pose({ pit: -1.5, sp: -.05, hd: -.1, lS: .4, lSo: 1.1, lE: .4, rS: .3, rSo: 1.2, rE: .3, lH: .15, lHo: .1, lK: .25, rH: .05, rHo: .1, rK: .1, lA: .6, rA: .6 }),
  grab: pose({ sp: .3, tw: 0, lS: 1.5, lSo: .18, lE: .5, rS: 1.5, rSo: .18, rE: .5, lK: .3, rK: .35 }, STANCE),
  burst: pose({ sp: -.25, hd: -.3, lS: .4, lSo: 1.5, lE: .1, rS: .4, rSo: 1.5, rE: .1, lK: .25, rK: .25 }, STANCE),
  win: pose({ sp: -.08, tw: -.1, rS: 2.9, rSo: .1, rE: .2, lS: .5, lE: 1.8, lH: .15, lK: .15, rH: -.15, rK: .1 }),
  walkin: pose({ sp: .02, tw: 0, hd: 0, lS: .1, lSo: .12, lE: .3, rS: .1, rSo: .12, rE: .3, lH: 0, lK: .1, rH: 0, rK: .1 }),
};
POSES.cguard = pose(LEGS_C, POSES.guard);
const lerpA = (o, a, b, t) => { for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

function applyPose(F, p, airY) {
  const v = k => p[PI_(k)], P = F.P;
  F.pelvis.rotation.x = v('pit'); F.spine.rotation.x = v('sp'); F.spine.rotation.y = v('tw'); F.head.rotation.x = v('hd');
  F.sh[0].rotation.set(-v('lS'), 0, v('lSo')); F.el[0].rotation.x = -v('lE');
  F.sh[1].rotation.set(-v('rS'), 0, -v('rSo')); F.el[1].rotation.x = -v('rE');
  const leg = (i, H, O, K, A) => { F.hp[i].rotation.set(-H, 0, (i ? -1 : 1) * O); F.kn[i].rotation.x = K; F.an[i].rotation.x = H - K - v('pit') + A;
    return P.thigh * Math.cos(H) * Math.cos(O) + P.shin * Math.cos(H - K) * Math.cos(O) + P.ankleY * .85; };
  const h = Math.max(leg(0, v('lH'), v('lHo'), v('lK'), v('lA')), leg(1, v('rH'), v('rHo'), v('rK'), v('rA')));
  const pit = v('pit'); F.pelvis.position.y = h * Math.cos(pit) + Math.abs(Math.sin(pit)) * .13 + airY;
}

/* 人形の関節位置を「モーション」と同じ 33 点で返す（見本の技を作るときに使う） */
const JN = ['nose', 'l_eye_in', 'l_eye', 'l_eye_out', 'r_eye_in', 'r_eye', 'r_eye_out', 'l_ear', 'r_ear', 'mouth_l', 'mouth_r', 'l_shoulder', 'r_shoulder', 'l_elbow', 'r_elbow', 'l_wrist', 'r_wrist', 'l_pinky', 'r_pinky', 'l_index', 'r_index', 'l_thumb', 'r_thumb', 'l_hip', 'r_hip', 'l_knee', 'r_knee', 'l_ankle', 'r_ankle', 'l_heel', 'r_heel', 'l_foot', 'r_foot'];
const JI = Object.fromEntries(JN.map((n, i) => [n, i]));
function rigJoints(F, out) {
  out = out || new Float32Array(99); F.root.updateMatrixWorld(true);
  const P = F.P, v = new THREE.Vector3(), put = (n, o, x, y, z) => { v.set(x, y, z); o.localToWorld(v); out.set([v.x, v.y, v.z], JI[n] * 3); };
  const hw = P.headW / 2, hh = P.headH;
  put('nose', F.head, 0, hh * .42, P.headD / 2 + .01); put('mouth_l', F.head, .02, hh * .3, P.headD / 2); put('mouth_r', F.head, -.02, hh * .3, P.headD / 2);
  [['l', 1], ['r', -1]].forEach(([s, x]) => {
    put(s + '_eye_in', F.head, x * .015, hh * .5, P.headD / 2); put(s + '_eye', F.head, x * .03, hh * .5, P.headD / 2); put(s + '_eye_out', F.head, x * .045, hh * .5, P.headD / 2 - .01);
    put(s + '_ear', F.head, x * hw, hh * .45, -.01);
  });
  [['l', 0, 1], ['r', 1, -1]].forEach(([s, i, x]) => {
    put(s + '_shoulder', F.sh[i], 0, 0, 0); put(s + '_elbow', F.el[i], 0, 0, 0); put(s + '_wrist', F.wr[i], 0, 0, 0);
    put(s + '_pinky', F.wr[i], -x * .03, -.08, 0); put(s + '_index', F.wr[i], x * .03, -.085, .01); put(s + '_thumb', F.wr[i], x * .025, -.05, .03);
    put(s + '_hip', F.hp[i], 0, 0, 0); put(s + '_knee', F.kn[i], 0, 0, 0); put(s + '_ankle', F.an[i], 0, 0, 0);
    put(s + '_heel', F.an[i], 0, -P.ankleY + .02, -.05); put(s + '_foot', F.an[i], 0, -P.ankleY + .02, P.footL * .72);
  });
  return out;
}

/* ---------- 取り込んだ GLB の骨へ写す ---------- */
const BONE_MAP = [['hips', 'pelvis'], ['spine', 'spine'], ['chest', 'spine'], ['neck', 'neck'], ['head', 'head'],
  ['upperarm_l', 'sh', 0, 'forearm_l'], ['forearm_l', 'el', 0, 'hand_l'], ['hand_l', 'el', 0, 'middle_tip_l'], ['thigh_l', 'hp', 0, 'shin_l'], ['shin_l', 'kn', 0, 'foot_l'], ['foot_l', 'an', 0, 'toe_l'],
  ['upperarm_r', 'sh', 1, 'forearm_r'], ['forearm_r', 'el', 1, 'hand_r'], ['hand_r', 'el', 1, 'middle_tip_r'], ['thigh_r', 'hp', 1, 'shin_r'], ['shin_r', 'kn', 1, 'foot_r'], ['foot_r', 'an', 1, 'toe_r']];
const DOWN = new THREE.Vector3(0, -1, 0);
function storeRest(sc) { const rest = []; sc.traverse(o => rest.push([o, o.position.clone(), o.quaternion.clone()])); sc.userData.rest = rest; }
function prepareFull(sc) {
  if (!sc.userData.rest) storeRest(sc);
  sc.userData.rest.forEach(([o, p, q]) => { o.position.copy(p); o.quaternion.copy(q); });
  sc.position.set(0, 0, 0); sc.quaternion.identity(); sc.updateMatrixWorld(true);
  const byName = {}; sc.traverse(o => { if (o.name && (!(o.name in byName) || (o.isBone && !byName[o.name].isBone))) byName[o.name] = o; });
  const wp = o => o.getWorldPosition(new THREE.Vector3()), list = [];
  for (const [bn, g, i, child] of BONE_MAP) {
    const b = byName[bn]; if (!b) continue;
    const U = new THREE.Quaternion(), d0 = new THREE.Vector3(0, -1, 0);
    if (child && byName[child]) { d0.copy(wp(byName[child]).sub(wp(b)).normalize()); if (g !== 'an') U.setFromUnitVectors(d0, DOWN); }
    list.push({ name: bn, bone: b, g, i, U, d0, Q0: b.getWorldQuaternion(new THREE.Quaternion()), Qb: new THREE.Quaternion() });
  }
  // 指を握り拳に（休みの姿勢の手のひらは下向きとみなし、手のひら側へ曲げる）
  const CURL = { mcp: 1.45, pip: 1.7, dip: 1.1, cmc: .3, ip: .7 }, THUMB = { mcp: .55, ip: .7, cmc: .3 };
  sc.traverse(o => {
    const m = /^(thumb|index|middle|ring|pinky)_(cmc|mcp|pip|dip|ip)_[lr]$/.exec(o.name || ''); if (!m) return;
    const ch = o.children.find(c => /_(pip|dip|tip|mcp|ip)_/.test(c.name || '')); if (!ch) return;
    const d = wp(ch).sub(wp(o)).normalize(), ax = new THREE.Vector3().crossVectors(d, DOWN); if (ax.lengthSq() < 1e-6) return; ax.normalize();
    o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ax, (m[1] === 'thumb' ? THUMB : CURL)[m[2]] || 0));
  });
  return { list, by: Object.fromEntries(list.map(e => [e.name, e])), hips: byName.hips, sc };
}
/* 人形 → 骨の目標の向き（体の root から見た向き）を e.Qb に入れる */
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();
function rigTargets(full, F) {
  F.root.updateMatrixWorld(true); const rq = F.root.getWorldQuaternion(_q2).invert();
  for (const e of full.list) { const grp = e.i == null ? F[e.g] : F[e.g][e.i]; e.Qb.copy(rq).multiply(grp.getWorldQuaternion(_q)).multiply(e.U).multiply(e.Q0); }
  full.hipsLocal = F.pelvis.position.clone();
}
/* e.Qb を骨のローカル回転へ（親から順に） */
function applyTargets(full, F, hipsLocal) {
  const rootQ = F.root.getWorldQuaternion(new THREE.Quaternion()), rqInv = rootQ.clone().invert(), done = new Map();
  for (const e of full.list) {
    const par = e.bone.parent, pq = done.get(par) || rqInv.clone().multiply(par.getWorldQuaternion(_q));
    e.bone.quaternion.copy(pq.clone().invert().multiply(e.Qb)); done.set(e.bone, e.Qb);
  }
  if (full.hips) { F.root.updateMatrixWorld(true); _v.copy(hipsLocal); F.root.localToWorld(_v); full.hips.parent.updateMatrixWorld(true); full.hips.position.copy(full.hips.parent.worldToLocal(_v)); }
}

/* ---------- モーションキャプチャー（dizz-mocap-v1）---------- */
const MOVE_MAX_SEC = 3;
function parseMotion(j) {
  if (!j || j.format !== 'dizz-mocap-v1') throw new Error('「モーション」で保存したJSON（dizz-mocap-v1）ではありません');
  if (!(j.fps > 0) || !Array.isArray(j.frames) || !j.frames.length) throw new Error('フレームがありません');
  if (!j.frames.every(f => Array.isArray(f) && f.length === 99)) throw new Error('フレームの形式が違います（33関節×3）');
  const root = Array.isArray(j.root) && j.root.length === j.frames.length ? j.root : null;
  return { fps: j.fps, frames: j.frames.map(f => Float32Array.from(f)), root: root ? root.map(r => [r[0], r[1], r[2]]) : null };
}
function trimClip(c, t0, len) {
  const a = Math.max(0, Math.floor(t0 * c.fps)), b = Math.min(c.frames.length, a + Math.max(2, Math.round(Math.min(len, MOVE_MAX_SEC) * c.fps)));
  return { fps: c.fps, frames: c.frames.slice(a, b), root: c.root ? c.root.slice(a, b) : null };
}
function clipToJSON(c) {
  const r = x => Math.round(x * 1000) / 1000;
  return { format: 'dizz-mocap-v1', fps: c.fps, frames: c.frames.map(f => Array.from(f, r)), root: c.root ? c.root.map(x => x.map(r)) : undefined };
}
/* 時刻 t の関節（root を足したワールド位置） */
function sampleClip(c, t, out) {
  out = out || new Float32Array(99); const n = c.frames.length; let f = Math.min(Math.max(t * c.fps, 0), n - 1);
  const i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1), u = f - i0, A = c.frames[i0], B = c.frames[i1];
  const ra = c.root ? c.root[i0] : null, rb = c.root ? c.root[i1] : null, r0 = c.root ? c.root[0] : [0, 0, 0];
  for (let k = 0; k < 99; k++) { let v = A[k] + (B[k] - A[k]) * u; if (ra) { const c3 = k % 3; v += ra[c3] + (rb[c3] - ra[c3]) * u - r0[c3]; } out[k] = v; }
  return out;
}
const jv = (J, n, v) => (v || new THREE.Vector3()).fromArray(J, JI[n] * 3);
function clipFrame0(c) {
  const J = sampleClip(c, 0), H = jv(J, 'l_hip').add(jv(J, 'r_hip')).multiplyScalar(.5);
  let ground = Infinity; for (const n of ['l_heel', 'r_heel', 'l_foot', 'r_foot', 'l_ankle', 'r_ankle']) ground = Math.min(ground, J[JI[n] * 3 + 1]);
  return { H, ground };
}
const _b = new THREE.Matrix4();
function basisQ(xv, up, q) { const x = xv.clone().normalize(), z = new THREE.Vector3().crossVectors(x, up).normalize(), y = new THREE.Vector3().crossVectors(z, x); _b.makeBasis(x, y, z); return (q || new THREE.Quaternion()).setFromRotationMatrix(_b); }
/* 撮った関節位置 → 各骨の向き（e.Qb）と腰の位置。fwd0 は最初の腰の前後位置（前進分は別に扱う） */
function mocapTargets(full, J, P, c0) {
  const L = n => jv(J, n), mid = (a, b) => L(a).add(L(b)).multiplyScalar(.5);
  const H = mid('l_hip', 'r_hip'), Sh = mid('l_shoulder', 'r_shoulder'), up = Sh.clone().sub(H).normalize();
  const Dh = basisQ(L('l_hip').sub(L('r_hip')), up), Dc = basisQ(L('l_shoulder').sub(L('r_shoulder')), up);
  const chestUp = new THREE.Vector3(0, 1, 0).applyQuaternion(Dc), Dhead = basisQ(L('l_ear').sub(L('r_ear')), chestUp);
  const D = {}; D.hips = Dh; D.chest = Dc; D.spine = Dh.clone().slerp(Dc, .5); D.head = Dhead; D.neck = Dc.clone().slerp(Dhead, .5);
  const limb = (bone, parent, a, b) => { const e = full.by[bone]; if (!e) { D[bone] = D[parent]; return; } const pd = D[parent], from = e.d0.clone().applyQuaternion(pd), to = (Array.isArray(b) ? mid(b[0], b[1]) : L(b)).sub(L(a)).normalize(); D[bone] = new THREE.Quaternion().setFromUnitVectors(from, to).multiply(pd); };
  for (const s of ['l', 'r']) {
    limb('upperarm_' + s, 'chest', s + '_shoulder', s + '_elbow'); limb('forearm_' + s, 'upperarm_' + s, s + '_elbow', s + '_wrist'); limb('hand_' + s, 'forearm_' + s, s + '_wrist', [s + '_index', s + '_pinky']);
    limb('thigh_' + s, 'hips', s + '_hip', s + '_knee'); limb('shin_' + s, 'thigh_' + s, s + '_knee', s + '_ankle'); limb('foot_' + s, 'shin_' + s, s + '_ankle', s + '_foot');
  }
  for (const e of full.list) e.Qb.copy(D[e.name] || D.hips).multiply(e.Q0);
  const s = P.hipY / Math.max(.3, c0.H.y - c0.ground);
  return { hips: new THREE.Vector3((H.x - c0.H.x) * s * .3, (H.y - c0.ground) * s, 0), fwd: (H.z - c0.H.z) * s };
}

/* ---------- 撮った動きから技の性能を決める ----------
 * 手首・足先が「前へ速く伸びきった瞬間」を当たりとみなす（最大3発）。
 * 発生＝その瞬間まで、威力＝そのときの速さ、段＝高さ、間合い＝伸びた距離。 */
function analyzeMove(c, P, speed) {
  speed = speed || 1; const n = c.frames.length, fps = c.fps, c0 = clipFrame0(c), s = P.hipY / Math.max(.3, c0.H.y - c0.ground);
  const eff = [['l_wrist', '左手'], ['r_wrist', '右手'], ['l_foot', '左足'], ['r_foot', '右足']], cand = [];
  const J = [...Array(n)].map((_, i) => sampleClip(c, i / fps));
  for (const [e, label] of eff) {
    const reach = [], hgt = [], vel = [], vy = [];
    for (let i = 0; i < n; i++) {
      const p = jv(J[i], e), h = jv(J[i], 'l_hip').add(jv(J[i], 'r_hip')).multiplyScalar(.5);
      reach.push((p.z - c0.H.z) * s); hgt.push((p.y - c0.ground) * s);
      if (i) { const q = jv(J[i - 1], e); vel.push(p.distanceTo(q) * fps * s); vy.push((p.y - q.y) * fps * s); } else { vel.push(0); vy.push(0); }
      void h;
    }
    for (let i = 2; i < n - 1; i++) {
      if (reach[i] < .4 || reach[i] < reach[i - 1] || reach[i] < reach[i + 1] || reach[i] < reach[i - 2]) continue;
      let vmax = 0, rmin = Infinity; for (let k = Math.max(0, i - 5); k <= i; k++) vmax = Math.max(vmax, vel[k]);
      for (let k = Math.max(0, i - 12); k <= i; k++) rmin = Math.min(rmin, reach[k]);
      if (vmax < 1.5 || reach[i] - rmin < .15) continue;
      if (/foot/.test(e) && hgt[i] < .3) continue; // 足を踏み出しただけ
      let a = i, b = i; while (a > 0 && i - a < 3 && reach[a - 1] >= reach[i] - .07) a--; while (b < n - 1 && b - i < 3 && reach[b + 1] >= reach[i] - .07) b++;
      let vyMax = 0; for (let k = Math.max(0, i - 4); k <= i; k++) vyMax = Math.max(vyMax, vy[k]);
      cand.push({ i, a, b, reach: reach[i], hgt: hgt[i], v: vmax, vy: vyMax, foot: /foot/.test(e), label, e, R: reach });
    }
  }
  cand.sort((x, y) => y.reach * y.v - x.reach * x.v);
  if (cand.length) { const top = cand[0].v; for (let k = cand.length - 1; k > 0; k--) if (cand[k].v < top * .6) cand.splice(k, 1); }
  // 同じ手足の2発目は、いったん引いてから伸ばし直したときだけ数える
  const apart = (p, q) => { if (Math.abs(p.i - q.i) <= fps * .22) return false; if (p.e !== q.e) return true; let m = Infinity; for (let k = Math.min(p.i, q.i); k <= Math.max(p.i, q.i); k++) m = Math.min(m, p.R[k]); return m < Math.min(p.reach, q.reach) - .15; };
  const pick = []; for (const c1 of cand) { if (pick.length >= 3) break; if (pick.every(p => apart(p, c1))) pick.push(c1); }
  pick.sort((x, y) => x.i - y.i);
  const gf = i => Math.round(i / fps * 60 / speed), multi = pick.length > 1 ? .72 : 1;
  const hits = pick.map(p => {
    const dmg = Math.max(4, Math.min(16, Math.round((3 + p.v * 1.3 + (p.foot ? 2 : 0)) * multi)));
    return { st: Math.max(3, gf(p.a)), act: Math.max(2, gf(p.b + 1) - gf(p.a)), reach: Math.min(1.35, p.reach + (p.foot ? .06 : .04)),
      h: p.hgt > 1.25 ? 'high' : p.hgt > .55 ? 'mid' : 'low', dmg, hs: 16 + dmg, bs: 10 + Math.round(dmg / 2), push: .2 + dmg * .02,
      launch: p.vy > 1.6 && p.hgt > .9, down: p.foot && p.v > 6.5, by: p.label };
  });
  return { hits, total: Math.max(gf(n), (hits.length ? hits[hits.length - 1].st + hits[hits.length - 1].act + 6 : 10)), sec: n / fps };
}
const H_JP = { high: '上段', mid: '中段', low: '下段' };
function moveSummary(a) {
  if (!a.hits.length) return '当たりなし（見せ技）・全体' + a.total + 'F';
  const h = a.hits;
  return '発生' + h[0].st + 'F・全体' + a.total + 'F・威力' + h.reduce((s, x) => s + x.dmg, 0) + (h.length > 1 ? '（' + h.length + '発）' : '') + '・' + [...new Set(h.map(x => H_JP[x.h]))].join('/') + '・間合い' + h[0].reach.toFixed(2) + 'm' + (h.some(x => x.launch) ? '・浮かせ' : '') + (h.some(x => x.down) ? '・ダウン' : '');
}

if (typeof module !== 'undefined') module.exports = { BASE_PROP, buildRig, pose, POSES, STANCE, lerpA, ease, applyPose, rigJoints, JN, JI, parseMotion, trimClip, clipToJSON, sampleClip, analyzeMove, moveSummary, clipFrame0 };
