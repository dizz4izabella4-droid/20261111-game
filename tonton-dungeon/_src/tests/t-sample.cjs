const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
// 既存のブラウザテストと同じ three r128 を使用する。レンダラーと効果音は不要。
const threePath = process.env.THREE_LOCAL ||
  path.join(process.env.THREE_DIR || 'node_modules/three', 'build/three.min.js');
const THREE = require(path.resolve(threePath));
const ctx2d = new Proxy({}, {get: (_, k) => String(k).endsWith('Gradient') ? () => ({ addColorStop() {} }) : () => {}});
class Element {
  constructor() {
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.style = {};
    this.children = [];
  }
  getContext() { return ctx2d; }
  querySelector() { return new Element(); }
  querySelectorAll() { return []; }
  cloneNode() { return new Element(); }
  addEventListener() {}
  appendChild() {}
  prepend() {}
}
THREE.TextureLoader.prototype.load = () => new THREE.Texture();
const elements = new Map();
const sandbox = {
  THREE, assert, console, MOBILE: false, performance, setTimeout() {}, optHtml() { return ''; },
  addEventListener() {},
  localStorage: { getItem() { return null; } },
  document: { body: new Element(), querySelector: () => new Element(), createElement: () => new Element(), getElementById(id) {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  } },
};
sandbox.window = sandbox;
const context = vm.createContext(sandbox);
const src = path.resolve(__dirname, '../src');
function run(code, filename = 'test') { return vm.runInContext(code, context, { filename }); }
run('const S = new THREE.Scene();');
for (const file of ['rig', 't-axis', 'fighter', 't-sample', 'sf', 'gg', 'game', 'reads']) {
  run(fs.readFileSync(path.join(src, file + '.js'), 'utf8'), file);
}
run(`
let checks = 0;
const check = (value, message) => { assert.ok(value, message); checks++; };
const mkEntry = sample => ({sample, name: 'Test', scene: new THREE.Group(), P: BASE_PROP});
const setup = (mode = 'stand', dist = .6, sample = true) => {
  MODE = 'T'; hitstop = superT = 0; Object.assign(IN, mkIN());
  startTraining(mkEntry(sample), mkEntry(true)); dummyMode = mode;
  const edge = mode === 'guard' ? STAGE_R : dist / 2; P1.x = edge - dist; P2.x = edge;
};
const sim = () => { if (hitstop > 0) { hitstop--; holdStep(); } else step(); };
const runSteps = n => { for (let i = 0; i < n; i++) sim(); };
const clear = () => { for (const b of BTN) IN.buf[b] = 0; IN.touch = mkIN().touch; };
function measure(btn, dirs, dummy, distance = .6) {
  setup(dummy, distance);
  Object.assign(IN.touch, dirs); IN.buf[btn] = 8;
  let first, free1, free2, def;
  for (let i = 1; i <= 180; i++) {
    sim();
    if (i === 1) { def = P1.atk?.def; clear(); }
    if (game.lastHit && !first) first = { at: i, adv: game.lastHit.adv, blocked: game.lastHit.blocked, target: P2.state };
    if (!P1.atk && free1 == null) free1 = i;
    if (first && P2.free() && free2 == null) free2 = i;
  }
  return { ...first, free1, free2, def };
}
const v = measure('P', {}, 'guard');
check(v.at === 10 && v.adv === 1 && v.free2 - v.free1 === 1, 'standing jab block +1 ' + JSON.stringify(v));
const hit = measure('P', {}, 'stand');
check(hit.at === 10 && hit.adv === 8 && hit.free2 - hit.free1 === 8, 'standing jab hit +8');
const whiff = measure('P', {}, 'stand', 2);
check(whiff.at == null && whiff.free1 === 29, 'jab whiff is two frames slower to recover ' + JSON.stringify(whiff));
for (const [btn, dirs, dummy, cmd, at, adv] of [
  ['HP', {}, 'stand', '2', 10, 9],
  ['P', {r: 1, d: 1}, 'guard', '↘1', 13, -3],
  ['HP', {r: 1, d: 1}, 'stand', '↘2', 16, 6],
  ['HP', {d: 1}, 'cguard', '↓2', 22, -14],
  ['K', {d: 1, l: 1}, 'cguard', '↙4', 20, -13],
  ['K', {u: 1, r: 1}, 'guard', '↗4', 15, -13],
]) {
  const r = measure(btn, dirs, dummy);
  check(r.def.input === cmd && r.at === at && r.adv === adv,
    'frame data ' + cmd + ' ' + JSON.stringify(r));
  check(r.free2 - r.free1 === adv, 'observed advantage ' + cmd + ' ' + JSON.stringify(r));
}
function jabPunish(move) {
  setup('guard', .48);
  P2.startAtk(T_SAMPLE_NORMALS[move]);
  for (let i = 0; i < 100 && P1.state !== 'block'; i++) sim();
  check(P1.state === 'block', 'defender blocks ' + move);
  for (let i = 0; i < 100 && !P1.free(); i++) sim();
  IN.buf.P = 8; runSteps(13);
  return game.lastHit?.by === P1 && !game.lastHit.blocked;
}
check(jabPunish('uf4'), 'a committed -13 mid is open to a 10F punish');
check(!jabPunish('df2'), 'a -9 mid can still block a 10F punish');

setup(); IN.touch.d = 1; sim(); IN.touch.d = 0; IN.buf.HP = 8; sim();
check(P1.atk.def.input === '立ち途中2', 'rising after crouch');
runSteps(13);
check(P2.air, 'rising uppercut launches');
setup(); IN.buf.P = 8; sim(); clear(); runSteps(9);
IN.buf.HP = 8;
let sawTwo = false, sawThird = false;
for (let i = 0; i < 85; i++) {
  sim();
  if (P1.atk?.def.input === '1,2' && !sawTwo) { sawTwo = true; IN.buf.K = 8; }
  if (P1.atk?.def.input === '1,2,4') sawThird = true;
}
check(sawTwo && sawThird, 'mapped three-stage string');
check(game.lastHit.name === 'ワンツー・上段蹴り', 'third stage can hit');
for (const [cmd, frame] of [['jab', 10], ['p12', 10]]) {
  check(T_SAMPLE_NORMALS[cmd].hits[0].st + 1 === frame, 'impact of ' + cmd);
}
const startMove = (keys) => {
  for (const [r, d, btn] of keys) {
    Object.assign(IN.touch, {r, d}); if (btn) IN.buf[btn] = 8; sim();
  }
  return P1.atk?.def;
};
setup('guard');
P1.x = 4.3; P2.x = 4.9;
check(startMove([[1, 0], [0, 0], [0, 1], [1, 1, 'HP']]).key === 'ewgf', 'electric command');
clear(); runSteps(20);
check(game.lastHit?.adv === 5, 'electric uppercut block advantage');
setup();
check(startMove([[1, 0], [0, 0], [1, 1, 'HP']]).key === 'ewgf', 'short electric command');
setup('guard');
check(startMove([[1, 0], [0, 0], [0, 1], [1, 1], [1, 1, 'HP']]).key === 'wgf', 'delayed electric becomes regular');
clear(); runSteps(18);
check(game.lastHit?.adv === -10, 'regular uppercut block advantage');
setup('guard'); IN.buf.Q = 8; sim(); clear(); runSteps(20);
check(game.lastHit?.adv === -10, 'special button fires regular uppercut');
setup();
check(startMove([[1, 0], [0, 0], [0, 1], [1, 1, 'K']]).input === '→ N ↓↘＋4', 'low from crouch dash');
clear(); runSteps(16); IN.buf.HP = 8; runSteps(65);
check(game.lastHit?.name === '踏み込み蹴り・打ち下ろし', 'low extension can hit');
setup();
P2.startAtk(T_SAMPLE_NORMALS.jab); P2.atk.f = 5;
IN.touch.l = 1; IN.buf.Q = 8; sim(); clear();
check(P1.atk?.def.tParry && P1.targetPose().length > 0, 'parry uses guard pose');
runSteps(5);
check(P1.atk?.parried && P1.hp === 100, 'parry intercepts a high strike');
setup();
P2.startAtk(T_SAMPLE_NORMALS.sweep); P2.atk.f = 10;
IN.touch.l = 1; IN.buf.Q = 8; sim(); clear(); runSteps(5);
check(P1.hp < 100 && P1.state === 'hit', 'parry vulnerable to lows');
setup();
P1.startAtk(T_SAMPLE_NORMALS.d2);
P2.startAtk(T_SAMPLE_NORMALS.jab);
runSteps(10);
check(P1.hp === 100 && P1.state === 'attack', 'deep low goes under a high in the crush window');
setup(); P1.startAtk(T_SAMPLE_NORMALS.uf4); P1.atk.f = 7;
P2.startAtk(T_SAMPLE_NORMALS.sweep); P2.atk.f = 11; runSteps(3);
check(P1.hp === 100 && P1.state === 'attack', 'hop kick avoids a low in the crush window');
setup(); P1.startAtk(T_SAMPLE_NORMALS.f4); P1.atk.f = 14;
P2.startAtk(T_SAMPLE_NORMALS.df4); runSteps(2);
check(P2.air && P1.st.ct === 1, 'forward kick launches on counter');
setup(); P1.startAtk(T_SAMPLE_NORMALS.d2); P1.atk.f = 20;
P2.startAtk(T_SAMPLE_NORMALS.df4); runSteps(2);
check(P2.state === 'down' && P1.st.ct === 1, 'deep low counter knocks down');
setup(); P2.startThrow(false, 2);
runSteps(13);
check(P1.state === 'thrown' && P2.thr.back, 'right throw grabs and side-switches');
IN.buf.P = 8; runSteps(8);
check(P1.state === 'block' && P1.st.tech === 1, 'left button can break sample right throw');
setup(); P1.startAtk(T_SAMPLE_NORMALS.hkick); P1.atk.f = 11;
runSteps(5);
check(P2.tGuardOnly && P2.state === 'hit', 'roundhouse grants advantage but allows guard');
setup('stand', .6, false);
check(P1.normals() === NORMALS.T && P2.normals() === T_SAMPLE_NORMALS, 'imports preserve original normals');
check(new Fighter(mkEntry(true), -1).normals() === NORMALS.T, 'dungeon/cutscene constructor preserves original normals');
MODE = 'S';
check(P2.normals() === NORMALS.S, 'S preset unchanged');
MODE = 'G';
check(P2.normals() !== T_SAMPLE_NORMALS, 'G preset unchanged');
function sideVs(move, depthKey) {
  setup('stand', .52);
  P2.startAtk(T_SAMPLE_NORMALS[move]);
  IN.buf[depthKey] = 8; sim();
  check(P1.state === 'sidestep' && P1.inv === 0, 'step begins without invulnerability');
  clear(); runSteps(25);
  return { hp: P1.hp, z: P1.z, tracked: P2.atk?.tAim.z };
}
for (const depthKey of ['ZAway', 'ZNear']) {
  const step = sideVs('f4', depthKey);
  check(step.hp === 100 && Math.abs(step.z - LANE_Z) > T_STRIKE_WIDTH, 'linear kick whiffs after stepping');
  const tracked = sideVs('hkick', depthKey);
  check(tracked.hp < 100 && Math.abs(tracked.tracked ?? 0) > .1, 'homing kick catches step');
}
setup('stand', .52); P2.startAtk(T_SAMPLE_NORMALS.jab); P2.atk.f = 7;
IN.buf.ZAway = 8; sim(); clear(); runSteps(4);
check(P1.hp < 100, 'late step does not avoid a jab');
setup('stand', .52); P2.startThrow(false, 1);
IN.buf.ZAway = 8; sim(); clear(); runSteps(16);
check(P1.hp === 100 && P1.state !== 'thrown', 'throw can miss across the axis');
setup('stand', .48); P2.startAtk(T_SAMPLE_NORMALS.f4);
IN.buf.ZNear = 8; sim(); clear(); runSteps(16);
check(P1.free() && P2.hp === 100, 'step ends before the linear kick recovers');
IN.touch.r = 1; IN.buf.K = 8; sim(); clear(); runSteps(20);
check(game.lastHit?.by === P1 && game.lastHit.whiffPunish, 'realigned long-range strike punishes the missed kick');
setup('stepAway', .55); IN.buf.K = 8; IN.touch.r = 1;
sim(); clear(); runSteps(30);
check(P2.z < LANE_Z && game.lastHit?.by !== P1, 'training dummy can dodge linear attacks');
P1.reset(); P2.reset();
check(P1.z === LANE_Z && P2.z === LANE_Z, 'position reset restores the center lane');
setup('stand', .55, false);
IN.buf.ZNear = 8; sim();
check(P1.tArena && P1.state === 'sidestep', 'imported fighter can use T sidestep');
check(!new Fighter(mkEntry(true), -1).tArena, 'dungeon fighters keep their own depth handling');
setup('stand', 1.35);
P2.startAtk(T_SAMPLE_NORMALS.hkick);
IN.buf.ZNear = 8; sim(); clear(); runSteps(29);
check(P1.hp === 100, 'homing still has finite reach');
check(keyOf('KeyH')[1] === 'ZAway' && keyOf('KeyL')[1] === 'ZNear', 'single-player keyboard step mapping');
VS2 = true;
check(keyOf('KeyE')[0] === 0 && keyOf('Period')[0] === 1 && keyOf('Period')[1] === 'ZNear',
  'two-player keyboard step mapping');
VS2 = false;
setup();
P1.z = LANE_Z + T_DEPTH - .01; IN.buf.ZNear = 8; sim(); clear(); runSteps(18);
check(P1.z === LANE_Z + T_DEPTH && P1.free(), 'sidestep stops at the depth boundary');
console.log(checks + ' combat checks passed');
`);
