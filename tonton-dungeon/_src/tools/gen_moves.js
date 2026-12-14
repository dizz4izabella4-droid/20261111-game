// 見本の技（dizz-mocap-v1）を作る：node tools/gen_moves.js <three.js のパス>
// 見えない人形を keyframe で動かし、「モーション」と同じ33点の関節位置を30fpsで書き出す。
const fs = require('fs'), path = require('path');
global.THREE = require(process.argv[2] || 'three');
const R = require('../src/rig.js');
const { BASE_PROP, buildRig, pose, POSES, STANCE, lerpA, ease, applyPose, rigJoints, analyzeMove, moveSummary, parseMotion, trimClip, clipToJSON } = R;
const LC = { lH: 1.1, lK: 1.9, rH: .4, rK: 1.8, sp: .35, hd: -.25 };
const MOVES = {
  seiken: { name: '正拳突き', keys: [
    [0, STANCE, 0, 0], [.22, pose({ tw: -.7, rS: .3, rE: 2.5, lS: 1.2, lE: 2.2, lK: .6, rK: .5 }, STANCE), 0, 0],
    [.4, pose({ tw: .75, sp: .3, rS: 1.62, rSo: 0, rE: 0, lS: .7, lE: 2.4, rH: -.55, lH: .55, lK: .55 }, STANCE), .28, 0],
    [.55, pose({ tw: .75, sp: .3, rS: 1.62, rSo: 0, rE: 0, lS: .7, lE: 2.4, rH: -.55, lH: .55, lK: .55 }, STANCE), .3, 0], [1.0, STANCE, .3, 0]] },
  mawashi: { name: '回し蹴り', keys: [
    [0, STANCE, 0, 0], [.28, pose({ sp: -.15, rH: 1.3, rHo: .5, rK: 2.0, lK: .25, tw: .2 }, STANCE), .05, 0],
    [.46, pose({ sp: -.55, tw: .35, rH: 2.05, rHo: .25, rK: .05, rA: .6, lH: -.05, lK: .05, lS: .5, lSo: .5, lE: 1.4, rS: .2, rSo: .6, rE: 1.0 }, STANCE), .12, 0],
    [.6, pose({ sp: -.5, tw: .3, rH: 1.9, rHo: .25, rK: .3, rA: .5, lS: .5, lSo: .5, lE: 1.4, rS: .2, rSo: .6, rE: 1.0 }, STANCE), .12, 0], [1.1, STANCE, .12, 0]] },
  shoryu: { name: '突き上げアッパー', keys: [
    [0, STANCE, 0, 0], [.24, pose(Object.assign({ tw: -.5, rS: -.2, rE: 1.6, lS: 1.0, lE: 2.2 }, LC), STANCE), .05, 0],
    [.42, pose({ sp: -.2, tw: .5, rS: 2.0, rSo: .05, rE: .45, lS: .6, lE: 2.0, lH: .2, lK: .1, rH: -.1, rK: .15, lA: .5, rA: .5 }, STANCE), .22, .22],
    [.58, pose({ sp: -.3, tw: .45, rS: 2.7, rSo: .05, rE: .3, lS: .5, lE: 2.0, lH: .5, lK: .9, rH: .1, rK: 1.0, lA: .4, rA: .4 }, STANCE), .3, .38],
    [.85, pose({ lH: .5, lK: .8, rH: 0, rK: .7 }, STANCE), .32, 0], [1.1, STANCE, .32, 0]] },
};
const P = BASE_PROP, F = buildRig(P), fps = 30, out = path.join(__dirname, '../../assets/moves');
for (const [id, m] of Object.entries(MOVES)) {
  const T = m.keys[m.keys.length - 1][0], frames = [], cur = STANCE.slice();
  for (let i = 0; i <= Math.round(T * fps); i++) {
    const t = i / fps; let k = 0; while (k < m.keys.length - 2 && m.keys[k + 1][0] <= t) k++;
    const [t0, p0, z0, y0] = m.keys[k], [t1, p1, z1, y1] = m.keys[k + 1], u = ease((t - t0) / (t1 - t0));
    lerpA(cur, p0, p1, u); applyPose(F, cur, y0 + (y1 - y0) * u); F.root.position.z = z0 + (z1 - z0) * u;
    frames.push(Array.from(rigJoints(F), x => Math.round(x * 1000) / 1000));
  }
  const j = { format: 'dizz-mocap-v1', creator: 'crime-fight gen_moves.js', name: m.name, fps, joints: R.JN, frames };
  fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify(j));
  console.log(id, m.name, frames.length, moveSummary(analyzeMove(parseMotion(j), P, 1)));
}
// 傀儡の見本「上からの突き刺し」から、いちばん技らしい区間を切り出す
const src = path.join(__dirname, '../../../kugutsu/samples/sample_motion_thrust.json');
if (fs.existsSync(src)) {
  const c = parseMotion(JSON.parse(fs.readFileSync(src, 'utf8'))); let best = null;
  for (let t = 0; t <= c.frames.length / c.fps - 1.2; t += .1) for (const len of [1.2, 1.6, 2.0]) {
    const a = analyzeMove(trimClip(c, t, len), P, 1); if (!a.hits.length) continue;
    const sc = a.hits.reduce((s, h) => s + h.dmg, 0) - a.total * .05; if (!best || sc > best.sc) best = { t, len, sc, a };
  }
  if (best) { const j = clipToJSON(trimClip(c, best.t, best.len)); j.creator = 'kugutsu sample_motion_thrust.json を切り出し'; j.name = '傀儡・蟷螂突き';
    fs.writeFileSync(path.join(out, 'kugutsu-thrust.json'), JSON.stringify(j)); console.log('kugutsu', best.t.toFixed(1), best.len, moveSummary(best.a)); }
  else console.log('kugutsu: 当たりなし');
}
