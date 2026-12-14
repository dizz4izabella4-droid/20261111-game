/* ===== G（対戦）の既定キャラを「ソル風」に作り直す（2026-12-05）=====
   資料：_src/data/sol_game.json（ソル＝Sol Badguy、ゲーム 2.03／バトル 5.03 のコミュニティ表）。build.py が SOL_DATA として埋め込み、ここで技の表に直す。
   見た目（取り込んだキャラ・剣）は今までのまま。対戦とトレーニングだけで効く（GVS()）。ベルトは今までの G のまま。

   フレームの決まり（資料の conventions）：
   - 発生は「押したフレームを1」と数え、最初の持続フレームを含む。全体＝発生−1＋持続＋硬直。全体の次のフレームから動ける。
   - この作品の内部：st＝発生−1（a.f が st になったフレームに当たる）、total＝全体−1（a.f が total に達したフレームで終わり、次のフレームから動ける）。
   - ガード・ヒット硬直は資料の有利不利から逆算：硬直＝有利不利＋全体−その段の発生（＝持続−1＋硬直。元ネタのガード硬直の表と一致する。例 5P：−2＋4＋9＝11＝攻撃レベル1）。
   - 空中技の有利不利は IAD など条件つきなので、攻撃レベルの標準（attack_level_defaults）のガード・のけぞりを使う。
   - ダウン（KD／HKD）は「攻めた側が動けるフレーム＋N」で相手が動ける（起き上がり20Fを含めて合わせる。浮いている間は追撃できる）。
   - ヒットストップは攻撃レベルの標準（11〜15F）。両者とも止まるので有利不利は変わらない。
   - ダメージは元ネタの体力420を100に直す（×100/420）。始動補正（initial）はコンボの1発目だけ、強制補正（forced）は毎回掛かる。
   - R.I.S.C.：ゲージ最大 12800 を 100 に直し、技ごとの gain（ガードさせた）・loss（当てた）をそのまま使う。
   資料にない値（判定の大きさ・移動距離・クリーンヒットの境目・カウンターの追加のけぞりなど）はオリジナルで、コメントに「仮」と書く。 */
const SV = SOL_DATA, SM = SV.moves, SLV = SV.attack_level_defaults.by_level, SMV = SV.movement;
const SOL_HP = 420, sdmg = v => v * 100 / SOL_HP;
const SG_GUARD = { standing_or_crouching: 'mid', crouching: 'low', standing: 'over' };
// カウンターの段（資料の counter_hit_category）→ 追加ののけぞり・ヒットストップ（数値は仮）。None はカウンターにならない
const SOL_CH = { 'None': null, 'Very Small': [0, 0], 'Small': [2, 2], 'Mid': [6, 5], 'Large': [12, 10] };
const chOf = c => c == null ? SOL_CH.Small : SOL_CH[String(c).split(',')[0].trim()] !== undefined ? SOL_CH[String(c).split(',')[0].trim()] : SOL_CH.Small;
// 資料の値（数・{frames}・{min,max}・{base,variant}）から数を取り出す。幅があるときは小さい方（最初の持続で当てたとき）
function sNum(v) { if (v == null) return null; if (typeof v === 'number') return v; if (v.frames != null) return sNum(v.frames); if (v.min != null) return v.min; if (v.base != null) return sNum(v.base); if (v.per_hit != null) return v.per_hit; return null; }
function sList(v, n) { if (v == null) return Array(n).fill(null); if (typeof v === 'number') return Array(n).fill(v); if (v.hits) return v.hits.slice(); if (v.pillars) return v.pillars.slice(); if (v.per_hit != null) return Array(n).fill(v.per_hit); if (v.base != null) return sList(v.base, n); return Array(n).fill(sNum(v)); }
function sKD(v) { if (!v || typeof v !== 'object') return false; return !!(v.knockdown || (v.base && v.base.knockdown)); }
const SJ = (() => { // 移動（資料の movement）。距離の単位は資料の「原表の距離単位」：ジャンプの高さ 340.1 をこの作品の 1.12m（今の G のジャンプの高さ）に合わせて換算（仮の比率）
  const U = 1.12 / SMV.jump_height.value, pre = SMV.prejump.value, air = SMV.jump_duration.value, H = SMV.jump_height.value * U, HH = SMV.high_jump_height.value * U;
  const g = H / (DT * DT * Math.floor(air / 2) * Math.ceil(air / 2) / 2), vy = g * DT * (air + 1) / 2; // 1フレームずつの計算でちょうど air フレームで着地
  const vyH = Math.sqrt(2 * g * HH); // ハイジャンプ（重力は同じ。資料の高さと時間から求めた重力もほぼ同じ値になる）
  const ad = String(SMV.air_dash_duration.value).split('/').map(Number), ab = String(SMV.air_backdash_duration.value).split('/').map(Number);
  return { U, pre, air, g, vy, vyH, vy2: vy * .8, iad: SMV.pre_instant_air_dash.value.normal_jump_f, adF: ad[0], adV: SMV.air_dash_distance.value * U / (ad[0] * DT), abF: ab[0], abV: SMV.air_backdash_distance.value * U / (ab[0] * DT),
    bdT: SMV.backdash_total.value, bdInv: SMV.backdash_invuln.value.end_f, bdAir: SMV.backdash_airborne.value.end_f, bdD: 1.15, bdH: .35 }; // 後ろダッシュの距離・高さは仮
})();

/* 技を作る。id＝資料の技ID。o：pose・box・limb・wpn など（この作品の見た目・判定）、over：資料の値の上書き（資料が条件つきのとき） */
function solDef(id, o) {
  const m = SM[id], fr = m.frame, ov = o.over || {};
  const startup = ov.startup != null ? ov.startup : fr.startup_f && fr.startup_f.pre_flash_f != null ? fr.startup_f.pre_flash_f + fr.startup_f.post_flash_f : sNum(fr.startup_f); // 暗転のある技は 暗転前＋暗転後
  const acts = ov.acts || (fr.active_f && fr.active_f.hits ? fr.active_f.hits.slice() : [sNum(fr.active_f)]), gaps = ov.gaps || (fr.active_f && fr.active_f.inactive_gap_f ? [fr.active_f.inactive_gap_f] : []);
  const R = fr.recovery_f, rec = ov.rec != null ? ov.rec : R && R.source_parts_f ? R.source_parts_f.reduce((p, q) => p + q, 0) : R && R.until_event ? 60 : sNum(R); // 「着地まで」は着地で終わる（硬直は landRec）
  const n = acts.length, sts = []; let t = startup - 1; for (let i = 0; i < n; i++) { sts.push(t); t += acts[i] + (gaps[i] || 0); }
  const dt = t + rec; // 資料の全体
  const dmg = ov.dmg || sList(m.damage, n), lv = ov.lvl || sList(m.attack_level, n), rg = sList(m.risc && m.risc.gain, n), rl = sNum(m.risc && m.risc.loss);
  const adv = m.advantage || {}, aB = ov.onBlock !== undefined ? ov.onBlock : sNum(adv.on_block), aH = ov.onHit !== undefined ? ov.onHit : sNum(adv.on_hit), kd = ov.kd !== undefined ? ov.kd : (sKD(adv.on_hit) ? aH : null);
  const pr = m.proration || null, gd = SG_GUARD[m.guard] || 'mid';
  const hits = acts.map((act, i) => {
    const last = i === n - 1, L = SLV[String(lv[i] != null ? lv[i] : 2)] || SLV['2'], st = sts[i];
    let bs = L.ground_blockstun_f, hs = L.standing_hitstun_f;
    if (last && !o.lvlStun) { if (aB != null) bs = aB + dt - (st + 1); if (aH != null && !kd) hs = aH + dt - (st + 1); }
    if (!last) { const gap = sts[i + 1] - st + 2; bs = Math.max(bs, gap); hs = Math.max(hs, gap + (o.hold1 || 0)); } // 次の段までつながる（仮）
    return Object.assign({ st, act, h: gd, dmg: sdmg(dmg[i] || 0), hs, bs, push: .15, sol: id, alv: lv[i], stop: L.hitstop_f, ch: chOf(m.counter_hit_category), chName: m.counter_hit_category,
      riscG: (rg[i] || 0) / 128, riscL: (rl || 0) / 128, ipr: pr && pr.type === 'initial' ? pr.percent / 100 : null, fpr: pr && pr.type === 'forced' ? pr.percent / 100 : null,
      kd: last ? kd : null, kdAir: o.kdAir }, (o.hit && o.hit[i]) || {});
  });
  const d = { name: m.name_ja, sol: id, pose: o.pose || 'cross', total: dt - 1, dt, startup, hits, lunge: o.lunge, slide: o.slide, crouch: o.crouch, air: o.air };
  if (o.box) hits.forEach((h, i) => { h.box = Array.isArray(o.box[0]) ? o.box[i] || o.box[0] : o.box; h.reach = h.box[1] * BODY + .06; });
  if (o.push) hits.forEach((h, i) => { h.push = Array.isArray(o.push) ? o.push[i] : o.push; });
  const LOWT = { low_profile: .40, below_crouching_hurtbox: .55, gradually_lowered_hurtbox: .62 }; // 資料の states_by_frame → 体の食らい判定の高さ（体格比。値は仮）
  for (const w of m.states_by_frame || []) for (const st of w.states) { if (LOWT[st]) (d.lowF || (d.lowF = [])).push([w.start_f, w.end_f != null ? w.end_f : startup - 1, LOWT[st]]); if (st === 'full_invulnerability' && w.start_f === 1 && w.end_f) d.invuln = w.end_f; }
  if (o.vfx) d.vfx = o.vfx;
  if (o.limb) d.limb = o.limb; if (o.wpn) { d.wpn = true; d.pose = o.wpn; }
  if (R && R.until_event === 'landing') d.landRec = R.additional_f;
  return Object.assign(d, o.extra || {});
}
// ガトリング・キャンセル（資料の cancels）を内部の鍵に直す
const SOL_KEY = { '5P': 'P', '5K': 'K', 'c.S': 'cS', 'f.S': 'fS', '5H': 'H', '2P': 'dP', '2K': 'dK', '2S': 'dS', '2H': 'dH', '6P': '6P', '6S': '6S', '6H': '6H', '5D': 'D', '2D': 'dD', '5[D]': 'cD', 'j.P': 'jP', 'j.K': 'jK', 'j.S': 'jS', 'j.H': 'jH', 'j.D': 'jD' };
function solCancels(d) {
  const c = SM[d.sol].cancels, ty = c && c.types || [];
  d.gat = c ? (c.gatling_to || []).map(x => SOL_KEY[x]).filter(Boolean) : []; d.selfMax = 99; // 同じ技への連打は資料のガトリングどおり（回数の上限なし）
  d.cSp = ty.includes('special'); d.cOD = ty.includes('overdrive'); d.jc = ty.includes('jump'); d.dc = ty.includes('forward_dash'); d.adc = ty.includes('forward_air_dash');
  return d;
}
/* 通常技。判定の箱は体格比 [前の端, 先の端, 下, 上]。2026-12-05：利用者がくれた参考図（Dustloop の判定図の画像。他者の画像なのでリポジトリには入れていない）と見比べ、
   剣を使うのは 近S・6H・jH だけ（遠S・5H・6S・2H は拳、2S・jS は足）にし、5K・遠S・5H・2S・2H・6H の箱の高さ・長さを図に寄せた（数値は図からの目分量で仮） */
NORMALS.GV = (() => {
  const T = {}, W = 'wpn';
  const add = (id, k, o) => { const d = solCancels(solDef(id, o)); d.k = k; T[k] = d; return d; };
  add('5P', 'P', { pose: 'jab', box: [.15, .50, .70, .90], limb: [.15, .45], lunge: .3, push: .1 });
  add('5K', 'K', { pose: 'fkick', box: [.15, .62, .45, .95], limb: [.15, .58], lunge: .4, push: [.05, .15] });
  add('c.S', 'cS', { wpn: 'upper', box: [.10, .80, .40, 1.45], limb: [.15, .40], lunge: .3, push: .12 });
  add('f.S', 'fS', { pose: 'cross', box: [.30, .98, .50, .85], limb: [.15, .85], lunge: .3, push: .2 });
  add('5H', 'H', { pose: 'cross', box: [.30, 1.05, .35, .85], limb: [.15, .95], lunge: .4, push: .4, vfx: [{ at: 'act', k: 'flame', n: 2 }] });
  add('2P', 'dP', { pose: 'cpunch', box: [.15, .48, .35, .60], limb: [.15, .45], crouch: true, push: .1 });
  add('2K', 'dK', { pose: 'ckick', box: [.15, .62, .00, .20], limb: [.15, .58], crouch: true, push: .15 });
  add('2S', 'dS', { pose: 'ckick', box: [.25, 1.05, .15, .50], limb: [.15, 1.0], crouch: true, push: .2 });
  add('2H', 'dH', { pose: 'upper', box: [.05, .65, .55, 1.55], limb: [.10, .55], crouch: true, push: .1 });
  add('6P', '6P', { pose: 'upper', box: [.05, .55, .55, 1.55], limb: [.10, .40], lunge: .4, push: .15 });
  add('6S', '6S', { pose: 'cross', box: [.30, 1.30, .45, 1.00], limb: [.15, .70], lunge: 1.2, vfx: [{ at: 'act', k: 'flame', n: 3, s: 1.3 }], push: .3, extra: { kara: 3 } });
  add('6H', '6H', { wpn: 'cpunch', vfx: [{ at: 'hit0', k: 'burst', y: 0 }], box: [.25, 1.10, .00, .50], limb: [.15, .40], lunge: .5, push: .3, kdAir: 24 });
  add('2D', 'dD', { pose: 'sweep', box: [.15, .85, .00, .15], limb: [.15, .80], crouch: true, push: .3, kdAir: 20 });
  add('5D', 'D', { pose: 'upper', box: [.15, .60, .55, 1.00], limb: [.15, .55], push: .1, extra: { charge: { at: 18, to: 'cD', btn: 'D' } } });
  add('5[D]', 'cD', { pose: 'upper', box: [.15, .66, .55, 1.10], limb: [.15, .60], push: .1, kdAir: 60, extra: { homing: true } });
  add('j.P', 'jP', { pose: 'jpunch', box: [.05, .45, -.05, .30], air: true, lvlStun: true, push: .12 });
  add('j.K', 'jK', { pose: 'jkick', box: [.05, .55, -.25, .15], air: true, lvlStun: true, push: .2 });
  add('j.S', 'jS', { pose: 'jkick', box: [.05, .85, -.40, .40], air: true, lvlStun: true, push: .2 });
  add('j.H', 'jH', { wpn: 'jpunch', box: [.00, 1.00, -.45, .50], air: true, lvlStun: true, push: [.05, .25] });
  add('j.D', 'jD', { pose: 'jkick', box: [.05, .60, -.30, .10], air: true, lvlStun: true, push: .3, kdAir: 26 });
  T.sP = NORMALS.G.sP; // 覚醒（BASIC_ONLY のあいだは使わない）
  return T;
})();

/* 必殺技・覚醒必殺技・コマンド投げ（資料の special／overdrive）。コマンドは Fighter.special（GVS のとき solSpecial）で読む */
const SOL_THR = { // 投げ（内部の t.f は「押したフレーム−1」。w＝つかめるフレーム、end＝空振りの終わり、range＝届く距離 m（仮）、hold＝つかんでから投げ終わるまで（演出・仮））
  air: (() => { const m = SM['j.6D / j.4D'], s = m.frame.startup_f, a = m.frame.active_f, R = m.frame.recovery_f.alternatives, dt = s - 1 + a + R[0]; return { name: '空中投げ', air: true, w: [s - 1, s - 1 + a - 1], end: dt - 1, landRec: R[1].additional_f, range: .85, dmg: sdmg(m.damage), kd: sNum(m.advantage.on_hit), pr: m.proration.percent / 100, riscL: m.risc.loss / 128, hold: [16, 30], kdAir: 18 }; })(), // 空中投げ（資料 j.6D / j.4D：発生2F・空振りは全体42F か着地＋10F・HKD+50）。届く高さ・演出の長さは仮
  throw: (() => { const m = SM['6D / 4D'], s = m.frame.startup_f, a = m.frame.active_f, dt = s - 1 + a + m.frame.recovery_f; return { name: '投げ', w: [s - 1, s - 1 + a - 1], end: dt - 1, range: .78, dmg: sdmg(m.damage), kd: sNum(m.advantage.on_hit), pr: m.proration.percent / 100, riscL: m.risc.loss / 128, hold: [22, 38], kdAir: 20 }; })(),
};
const SOL_SP = (() => {
  const S = {};
  const sp = (k, id, o) => { const d = solDef(id, o); d.sp = true; d.key = k; d.k = k; S[k] = d; return d; };
  // ガンフレイム：地面を走る火柱（5本）。当たった火柱でダメージが変わる。密着でガード −12
  { const m = SM['236P'], dt = m.frame.recovery_f.total_move_f, st = m.frame.startup_f - 1, P = m.damage.pillars, L = SLV[String(m.attack_level)];
    S.gunflame = { name: m.name_ja, sol: '236P', key: 'gunflame', k: 'gunflame', sp: true, pose: 'cpunch', vfx: [{ at: st + 1, k: 'burst', y: 0, dx: .5, s: 1.6 }], lvl: 3, total: dt - 1, dt, startup: st + 1, hits: [], anim: { st, act: 6 },
      proj: { at: st, speed: 7.5, life: P.length * 7, name: m.name_ja, dmg: sdmg(P[0]), dmgSeq: P.map(sdmg), step: 7, h: 'mid', hs: L.standing_hitstun_f, bs: sNum(m.advantage.on_block) + dt - (st + 1), push: .25, ground: true,
        box: { spawn: .45, w: .45, y0: 0, y1: 1.0 }, pillar: 4, sol: '236P', alv: m.attack_level, stop: L.hitstop_f, ch: chOf(m.counter_hit_category), riscG: m.risc.gain / 128, riscL: m.risc.loss / 128, ipr: m.proration.percent / 100, kd: sNum(m.advantage.on_hit), kdAir: 26 } }; } // 火柱の速さ・間隔は仮
  { const m = SM['214P'], dt = m.frame.recovery_f.total_move_f; S.feint = { name: m.name_ja, sol: '214P', key: 'feint', k: 'feint', sp: true, pose: 'cpunch', vfx: [{ at: 10, k: 'flame', dx: .45, y: .15, s: .9 }], total: dt - 1, dt, hits: [], anim: { st: 10, act: 4 }, move: [.5, 8, 14] }; } // 途中で少し前進（距離は仮）
  // ヴォルカニックヴァイパー（S）：1〜11F 完全無敵、12〜40F 空中。着地硬直22F（公式）。RC 不可・カウンターの効果なし
  sp('vvS', '623S', { wpn: 'upper', vfx: [{ at: 'hit0', k: 'smash', s: 1.6 }, { at: [9, 30], k: 'flame', every: 2, s: 1.2 }], box: [.00, .70, .30, 1.70], limb: [.15, .40], kdAir: 36, extra: { arc: { s: 12, e: 40, h: 1.05 }, noRC: true } });
  // ヴォルカニックヴァイパー（HS）：2段。15〜47F 空中。19F 以降に 6H でサイドワインダー
  sp('vvH', '623H', { wpn: 'upper', vfx: [{ at: 'hit0', k: 'smash', s: 1.6 }, { at: [14, 40], k: 'flame', every: 2, s: 1.4 }], box: [[.05, .75, .30, 1.40], [.00, .70, .60, 1.90]], limb: [.15, .40], kdAir: 40, hit: [{ launch: true }], extra: { arc: { s: 15, e: 47, h: 1.25 }, fu: { k: 'sw', btn: 'H', fwd: true, from: 19, to: 44 } } });
  // サイドワインダー・イグナイテッド：急降下の蹴り。資料は「着地まで＋8」。最低の高さでガード −10 になるよう、着地を32F目・全体40Fにした（ガード硬直は攻撃レベル4の標準 18）
  { const m = SM['623H~6H'], L = SLV['4'], st = m.frame.startup_f - 1, act = m.frame.active_f, dt = 32 + m.frame.recovery_f.additional_f;
    S.sw = { name: m.name_ja, sol: '623H~6H', key: 'sw', k: 'sw', sp: true, pose: 'jkick', vfx: [{ at: [1, 32], k: 'flame', every: 2, s: 1.3, y: .3 }, { at: 'hit0', k: 'smash', s: 2.4 }, { at: 33, k: 'burst', y: 0, s: 2.2 }], total: dt - 1, dt, startup: st + 1, arc: { s: 1, e: 32, h: .12, fromY: true }, move: [1.6, 1, 30],
      hits: [{ st, act, h: 'mid', dmg: sdmg(m.damage.base), hs: L.standing_hitstun_f, bs: sNum(m.advantage.on_block) + dt - (st + 1), push: .3, box: [.05, .80, -.20, .55], reach: .9, sol: '623H~6H', alv: 4, stop: L.hitstop_f, ch: chOf(m.counter_hit_category),
        kd: sNum(m.advantage.on_hit.base), kdAir: 30, clean: { dmg: sdmg(m.damage.variant.value), kd: sNum(m.advantage.on_hit.variant.value), wallBounce: true }, cleanTip: .45 }] }; }
  // バンディットリヴォルヴァー：6〜26F 空中（着地硬直13F＝公式と合う）。12〜24F に K で2段目
  sp('br1', '236K', { pose: 'hkick', vfx: [{ at: 'act', k: 'flame', n: 2 }], box: [.10, .75, .35, 1.10], limb: [.15, .70], extra: { arc: { s: 6, e: 26, h: .55 }, move: [1.9, 4, 24], fu: { k: 'br2', btn: 'K', from: 12, to: 24 } } });
  sp('br2', '236KK', { pose: 'jkick', vfx: [{ at: 'act', k: 'flame', n: 2, s: 1.3 }, { at: 'hit0', k: 'screw' }], box: [.05, .80, -.05, .75], limb: null, kdAir: 26, extra: { arc: { s: 1, e: 14, h: .30, fromY: true }, move: [.6, 1, 12] } });
  // バンディットブリンガー：跳び上がって叩きつける中段（立ちガードのみ）
  sp('bb', '214K', { wpn: 'upper', vfx: [{ at: [24, 36], k: 'flame', every: 2, s: 1.3 }, { at: 'hit0', k: 'burst', y: 0, s: 2.6 }], box: [.10, .95, -.10, .90], limb: [.15, .40], kdAir: 30, extra: { arc: { s: 8, e: 36, h: 1.0 }, move: [1.4, 6, 34] } });
  // ぶっきらぼうに投げる：コマンド投げ（投げ抜け不可・左右入れ替え）
  { const m = SM['623K'], s = m.frame.startup_f, a = m.frame.active_f, dt = s - 1 + a + m.frame.recovery_f;
    S.wild = { name: m.name_ja, sol: '623K', key: 'wild', k: 'wild', sp: true, pose: 'grab', total: dt - 1, dt, hits: [], cthrow: { name: m.name_ja, w: [s - 1, s - 1 + a - 1], end: dt - 1, range: .80, dmg: sdmg(m.damage), kd: sNum(m.advantage.on_hit), pr: m.proration.percent / 100, riscL: m.risc.loss / 128, noTech: true, swap: true, hold: [22, 38], kdAir: 20, vfx: 'dust' } }; }
  // ナイトレイドヴォルテックス：S を押し続けると発生が遅れ（15〜29F）、30F で最大溜め。出だしで姿勢が下がる（3〜6F 段階的、7F〜発生の前のフレーム 低姿勢）
  const nrvO = { pose: 'hkick', vfx: [{ at: [6, 14], k: 'dust', every: 3, y: 0 }, { at: 'act', k: 'flame', n: 3, s: 1.3 }], box: [.10, .95, .00, 1.10], limb: [.15, .40], crouch: true, kdAir: 44, extra: { move: [1.8, 6, 16], charge: { at: 13, max: 15, to: 'nrvM', btn: 'LK', pause: true } } };
  sp('nrv', '214S', nrvO);
  { const m = SM['214S'], d = sp('nrvM', '214S', Object.assign({}, nrvO, { kdAir: 50, extra: Object.assign({}, nrvO.extra, { charge: null }), over: { onBlock: sNum(m.advantage.on_block.variant.value), onHit: sNum(m.advantage.on_hit.variant.value), kd: sNum(m.advantage.on_hit.variant.value), dmg: [m.damage.variant.value], lvl: [m.attack_level.variant.value] } }));
    d.name = m.name_ja + '（最大溜め）'; d.hits[0].riscG = m.risc.gain.variant.value / 128; }
  // ファフニール：先端で当てるとクリーンヒット（転がりやられ）。境目は仮（箱の先 45%）
  { const m = SM['41236H']; sp('faf', '41236H', { pose: 'cross', vfx: [{ at: [14, 19], k: 'flame', every: 2 }, { at: 'hit0', k: 'smash', s: 1.8 }], box: [.15, .95, .45, 1.05], limb: [.15, .70], lunge: 1.6, kdAir: 26, hit: [{ clean: { dmg: sdmg(m.damage.variant.value), tumble: 44 }, cleanTip: .45 }] }); }
  // タイランレイブ（テンション50%）：7F 目に暗転、1〜11F 完全無敵。2段。コンボの途中で当てるとクリーンヒット（始動では不可）。RC 不可・最後までカウンターを食らう
  { const m = SM['632146H'], dv = m.damage.variant.value.hits;
    const d = sp('tr', '632146H', { wpn: 'upper', vfx: [{ at: 'hit0', k: 'flame', n: 3, s: 1.4 }, { at: [31, 50], k: 'smash', every: 4, s: 2.6, hit: 1 }, { at: 32, k: 'burst', y: 0, s: 3.2 }], box: [[.10, .80, .40, 1.40], [.10, 1.30, .00, 1.80]], limb: [.15, .45], lunge: 1.2, kdAir: 44, hold1: 6,
      hit: [{ launch: true, clean: { dmg: sdmg(dv[0]) } }, { clean: { dmg: sdmg(dv[1]), kd: sNum(m.advantage.on_hit.variant.value) } }],
      extra: { flash: m.frame.startup_f.pre_flash_f, cost: 50, od: true, noRC: true, chAll: true, cleanInCombo: true } });
    d.move = [1.0, 30, 34]; }
  // ヘヴィモブセメタリー（テンション100%）：13F 目に暗転、遠くまで届くコマンド投げ。14〜35F は投げ無敵・ガードポイント
  { const m = SM['214214H'], fr = m.frame, s = fr.startup_f.pre_flash_f + fr.startup_f.post_flash_f, a = fr.active_f, dt = s - 1 + a + fr.recovery_f, w = m.states_by_frame[0];
    S.hmc = { name: m.name_ja, sol: '214214H', key: 'hmc', k: 'hmc', sp: true, od: true, cost: 100, pose: 'grab', total: dt - 1, dt, hits: [],
      cthrow: { name: m.name_ja, w: [s - 1, s - 1 + a - 1], end: dt - 1, range: 2.0, lunge: 3.2, dmg: sdmg(m.damage.hits.reduce((p, q) => p + q, 0)), kd: sNum(m.advantage.on_hit), pr: 1, noTech: true, flash: fr.startup_f.pre_flash_f, gp: [w.start_f, w.end_f], tinv: [w.start_f, w.end_f], hold: [30, 46], kdAir: 22, vfx: 'big' } }; }
  // フィニッシュブロー（ホーミングジャンプ中の j.D のあと、もう一度 D：資料のコンボの「j.DD」）。発生11F・HKD+23・80 は資料。持続3F・叩きつけの弧・着地の硬直10F は仮
  { const m = SM['j.XX (Homing Jump)'], st = m.frame.startup_f - 1, L = SLV['4'], dt = st + 6 + 10;
    S.fin = { name: m.name_ja, sol: 'j.XX (Homing Jump)', key: 'fin', k: 'fin', sp: true, pose: 'jkick', vfx: [{ at: 'act', k: 'flame', n: 2, s: 1.4 }, { at: 17, k: 'burst', y: 0, s: 2.4 }], total: dt - 1, dt, startup: st + 1, arc: { s: st + 1, e: st + 6, h: .1, fromY: true },
      hits: [{ st, act: 3, h: 'over', dmg: sdmg(m.damage), hs: L.standing_hitstun_f, bs: L.ground_blockstun_f, push: .3, box: [.00, .95, -.60, .60], reach: .95 * BODY + .06, sol: 'j.XX (Homing Jump)', alv: 4, stop: L.hitstop_f, ch: chOf(null),
        riscG: 0, riscL: m.risc.loss / 128, kd: sNum(m.advantage.on_hit), kdAir: 14, kdVx: 1.6 }] }; }
  // カウンターブリッツ（2.00 の共通システム）：カウンターヒットさせた技の最中に →＋D。バーストゲージ50%。全身無敵、3段（20・20・60）、HKD+65。画面端の近くなら壁割り。
  // 公式：P・K のような小技や、キャンセルできない技のカウンターからは出せない。最中は相手がサイクバーストを使えない。発生・持続・硬直は資料にないので仮
  { const m = SM['CH後 6D'], dm = m.damage.hits, L = SLV['3'], sts = [4, 12, 22], dt = 22 + 3 + 22;
    S.blitz = { name: m.name_ja, sol: 'CH後 6D', key: 'blitz', k: 'blitz', sp: true, wpn: true, pose: 'cross', vfx: [{ at: 1, k: 'ring', y: 0 }, { at: 'act', k: 'flame', n: 2 }, { at: 23, k: 'smash', s: 2.2 }], total: dt - 1, dt, startup: 5, invuln: dt + 2, noRC: true, noBurst: true, move: [1.0, 1, 10],
      hits: sts.map((st, i) => ({ st, act: 3, h: 'mid', dmg: sdmg(dm[i]), hs: i < 2 ? 26 : L.standing_hitstun_f, bs: L.ground_blockstun_f, push: i < 2 ? .02 : .4, box: [.10, 1.10, .20, 1.40], reach: 1.1 * BODY + .06, sol: 'CH後 6D', alv: i < 2 ? 3 : 4, stop: L.hitstop_f, ch: null,
        riscG: 0, riscL: 0, kd: i === 2 ? sNum(m.advantage.on_hit) : null, kdAir: 30, wallBreak: i === 2 })) }; }
  // 空中版
  sp('jvvS', 'j.623S', { wpn: 'upper', vfx: [{ at: 'hit0', k: 'smash', s: 1.5 }, { at: [9, 24], k: 'flame', every: 2 }], box: [.00, .70, .30, 1.70], limb: [.15, .40], air: true, kdAir: 30, extra: { hop: 5.2, noRC: true } });
  sp('jvvH', 'j.623H', { wpn: 'upper', vfx: [{ at: 'hit0', k: 'smash', s: 1.5 }, { at: [13, 34], k: 'flame', every: 2 }], box: [[.05, .75, .30, 1.40], [.00, .70, .60, 1.90]], limb: [.15, .40], air: true, kdAir: 36, hit: [{ launch: true }], extra: { hop: 5.6, fu: { k: 'sw', btn: 'H', fwd: true, from: 18, to: 40 } } });
  sp('jbr1', 'j.236K', { pose: 'hkick', vfx: [{ at: 'act', k: 'flame', n: 2 }], box: [.10, .75, .35, 1.10], limb: [.15, .70], air: true, extra: { fu: { k: 'jbr2', btn: 'K', from: 10, to: 22 } } });
  sp('jbr2', 'j.236KK', { pose: 'jkick', vfx: [{ at: 'act', k: 'flame', n: 2, s: 1.3 }], box: [.05, .80, -.05, .75], air: true, kdAir: 24 });
  sp('jbb', 'j.214K', { wpn: 'upper', vfx: [{ at: [22, 60], k: 'flame', every: 2, s: 1.3 }], box: [.10, .95, -.40, .70], limb: [.15, .40], air: true, kdAir: 30, over: { acts: [60], rec: 0 }, extra: { landRec: 16, slam: -7.5 } }); // 持続は「着地まで」
  return S;
})();
// 必殺技のキャンセル先（通常技 → 必殺技は資料の types に special があるときだけ。覚醒必殺技は overdrive）
function solSpecial(f, inp) {
  const b = inp.btn, air = !f.grounded, M = s => f.motion(s);
  let k = null;
  f.lastSpBtn = !!(typeof inp.SP === 'string' && inp.SPbtn); // ボタン1つで出した（必殺ボタン）＝0.8倍
  if (typeof inp.SP === 'string') k = { dp: 'vvS', hadou: 'gunflame', tatsu: 'br1', gunflame: 'gunflame' }[inp.SP] || 'gunflame'; // CPU・必殺ボタン
  else if (b) {
    if (b === 'H' && !air && f.tension >= 100 && M([2, 1, 4, 2, 1, 4])) k = 'hmc';
    else if (b === 'H' && !air && f.tension >= 50 && M([6, 3, 2, 1, 4, 6])) k = 'tr';
    else if (b === 'H' && !air && M([4, 1, 2, 3, 6])) k = 'faf';
    if (!k && M([6, 2, 3])) k = b === 'S' ? 'vvS' : b === 'H' ? 'vvH' : b === 'K' && !air ? 'wild' : null;
    if (!k && M([2, 1, 4])) k = b === 'P' && !air ? 'feint' : b === 'K' ? 'bb' : b === 'S' && !air ? 'nrv' : null;
    if (!k && M([2, 3, 6])) k = b === 'P' && !air ? 'gunflame' : b === 'K' ? 'br1' : null;
  }
  if (!k) return null;
  if (air) { k = { vvS: 'jvvS', vvH: 'jvvH', br1: 'jbr1', bb: 'jbb' }[k] || null; if (!k) return null; }
  if (k === 'gunflame' && FX && FX.hasProj(f)) return null;
  const d = SOL_SP[k]; if (d.cost && f.tension < d.cost) return null;
  return d;
}

/* 技の動き（Fighter.stepAttack から毎フレーム）：空中の弧・前進・暗転・溜め・派生・ホーミングジャンプ。true を返すとそのフレームの残りの処理をしない */
const inWin = (f, w) => w && f >= w[0] && f <= w[1];
function solArcY(f, d, a) { const r = d.arc, df = a.f + 1; if (df < r.s) return a.y0 || 0; if (df > r.e) return 0; const t = (df - r.s + 1) / (r.e - r.s + 2), y0 = r.fromY ? a.y0 || 0 : 0; return Math.max(0, y0 * (1 - t) + 4 * r.h * t * (1 - t)); }
Object.assign(Fighter.prototype, {
  solStart(def) { // startAtk の中から（GV のとき）
    const a = this.atk; a.y0 = this.y; if (def.cost) this.tension = Math.max(0, this.tension - def.cost);
    if (def.hop) { this.vy = def.hop; this.y = Math.max(this.y, .01); }
    if (def.arc) this.vy = 0;
  },
  solStep(inp, canAct) { // a.f を進める前に呼ぶ。溜めで止めるときは true
    const a = this.atk, d = a.def, c = d.charge;
    if (c && a.f === c.at && canAct) {
      const held = !!(inp.hold && inp.hold[c.btn]);
      if (c.pause) { if (held && (a.held || 0) < c.max) { a.held = (a.held || 0) + 1; if (a.held >= c.max) { a.def = SOL_SP[c.to]; if (FX) FX.moveName(this, a.def.name); } return true; } } // 押している間は発生の前で止まる。止まった分だけ発生が遅れ、最大で最大溜めに
      else if (held) { a.def = NORMALS.GV[c.to]; if (FX) FX.moveName(this, a.def.name); }
    }
    return false;
  },
  solMove(inp, canAct) { // a.f を進めたあと。前進・弧・暗転・派生
    const a = this.atk, d = a.def, f = this.facing, df = a.f + 1;
    if (d.flash && df === d.flash && FX) FX.superFlash(this, d.name);
    if (d.vfx && FX && FX.solFx) solVfx(this, d, a, df);
    if (d.arc) { this.y = solArcY(this, d, a); this.vy = 0; }
    if (d.slam && df === d.hits[0].st + 1) this.vy = d.slam;
    if (d.move) { const [dist, s, e] = d.move; if (df >= s && df <= e) this.vx = dist / ((e - s + 1) * DT) * f; else if (df > e && this.grounded) this.vx *= .6; } // 決まった距離だけ進む（距離は仮）
    if (!canAct) return false;
    const fw = f > 0 ? inp.r : inp.l;
    if (d.kara && df <= d.kara && (inp.P || inp.K)) { const sp = this.special(inp); if (sp) { this.startAtk(sp); inp.P = inp.K = 0; return true; } } // 6S の出だしを必殺技で空キャンセル（資料の kara_cancel_to_special。受付は仮）
    if (d.fu && df >= d.fu.from && df <= d.fu.to && inp.btn === d.fu.btn && (!d.fu.fwd || fw)) { const y = this.y; this.startAtk(SOL_SP[d.fu.k]); this.atk.y0 = y; inp.P = inp.K = 0; return true; }
    if (this.homing && d.k === 'jD' && a.contact && inp.btn === 'D') { const y = this.y; this.startAtk(SOL_SP.fin); this.atk.y0 = y; this.homing = false; return true; } // フィニッシュブロー（j.DD）
    if (a.ch && a.contact && inp.btn === 'D' && fw && this.grounded && this.burst >= 50 && !d.sp && !['P', 'dP', 'K', 'dK'].includes(d.k) && (d.cSp || d.cOD || (d.gat && d.gat.length))) { // カウンターブリッツ
      this.burst -= 50; this.startAtk(SOL_SP.blitz); FX && FX.pop(this, 'COUNTER BLITZ'); return true; }
    if (d.homing && a.hitConfirm && inp.u) { const o = this._opp; this.atk = null; this.jump(0, 0, SJ.vyH * 1.05); this.vx = o ? Math.max(-6, Math.min(6, (o.x - this.x) / .55)) : 2 * f; this.jumps = 1; this.homing = true; FX && FX.pop(this, 'HOMING JUMP'); return true; }
    if (d.dc && a.contact && inp.dashF && this.grounded) { this.atk = null; this.state = 'dash'; this.sf = 0; return true; } // ダッシュキャンセル（資料の forward_dash）
    if (d.adc && a.contact && inp.dashF && !this.grounded && this.airDash > 0) { this.atk = null; this.airDash--; this.state = 'airdash'; this.sf = 0; this.vy = 0; this.adB = false; this.vx = SJ.adV * f; return true; }
    return false;
  },
});
/* 当たったときの特別な処理（landHit から）。ダウン（KD／HKD）：相手を浮かせ、攻めた側が動けるフレーム＋N で相手が動けるようにする */
function solKD(a, d, h, dir, remain, N, airCap) {
  d.state = 'hit'; d.air = true; d.crumple = false; d.kdLeft = remain + 1 + N; d.kdC = 0;
  const A = Math.max(6, Math.min(airCap || 26, d.kdLeft - 24)), g = 15 * (1 + .05 * d.combo), y = Math.max(d.y, .02);
  d.y = y; d.vy = (g * DT * DT * A * (A + 1) / 2 - y) / (A * DT); d.vx = dir * (h.kdVx != null ? h.kdVx : .9); d.stun = 999;
}
// クリーンヒット：ファフニール・サイドワインダーは箱の先の方（cleanTip の割合）で当てたとき（仮）。タイランレイブはコンボの途中のとき（資料：始動では不可）
function solClean(a, d, h, inCombo) {
  if (!h.clean) return false; const def = a.atk && a.atk.def;
  if (def && def.cleanInCombo) { if (a.atk.cl == null) a.atk.cl = inCombo; return a.atk.cl; } // 1段目の時点で決まる
  if (h.cleanTip && h.box) { const dx = (d.x - a.x) * a.facing / BODY - .15, b = h.box; return dx >= b[1] - (b[1] - b[0]) * h.cleanTip; }
  return false;
}
// ガードポイント（ヘヴィモブセメタリー）：打撃を受け止めて技を続ける
function solGuardPoint(a, d, hx) {
  const t = d.state === 'throw' && d.thr && d.thr.cfg; if (!t || !t.gp || !inWin(d.thr.f + 1, t.gp)) return false;
  if (a.atk) a.atk.contact = true; hitstop = 10; HIT_OUT.sfx('block'); HIT_OUT.spark(hx, d.y + 1.1, true, true, 0xffb040); HIT_OUT.banner(d, 'GUARD POINT', 'jg'); return true;
}

/* 技表（タイトル・トレーニングの「技表」）：資料の値をそのまま出す */
function solMoveList(row) {
  const L = (id, key) => { const m = SM[id], a = m.advantage || {}, fr = m.frame || {}, su = fr.startup_f, s = su == null ? '' : typeof su === 'number' ? su : su.as_listed || (su.pre_flash_f != null ? su.pre_flash_f + '+' + su.post_flash_f : sNum(su));
    const v = x => x == null ? '' : typeof x === 'number' ? (x >= 0 ? '+' : '') + x : x.as_listed || (sNum(x) >= 0 ? '+' : '') + sNum(x);
    return row(m.name_ja, key, (s !== '' ? '発生' + s + 'F' : '全体' + (fr.recovery_f && fr.recovery_f.total_move_f) + 'F') + (a.on_block != null ? '・ガード' + v(a.on_block) : '') + (a.on_hit != null ? '・ヒット' + v(a.on_hit) : '') + (m.damage != null ? '・' + (typeof m.damage === 'number' ? m.damage : m.damage.as_listed) : '')); };
  const N = [['5P', 'P'], ['5K', 'K'], ['c.S', 'S（近い）'], ['f.S', 'S（遠い）'], ['5H', 'HS'], ['6P', '→P'], ['6S', '→S'], ['6H', '→HS'], ['5D', 'D'], ['5[D]', 'D 押し続け'], ['2P', '↓P'], ['2K', '↓K'], ['2S', '↓S'], ['2H', '↓HS'], ['2D', '↓D'], ['j.P', '空中P'], ['j.K', '空中K'], ['j.S', '空中S'], ['j.H', '空中HS'], ['j.D', '空中D'], ['6D / 4D', '→D／←D（投げ）']];
  const X = [['j.XX (Homing Jump)', 'ホーミングジャンプ中 jD のあと D'], ['CH後 6D', 'カウンターヒットさせた技の最中に →D（バースト50%）']];
  const S = [['236P', '↓↘→P（必殺ボタンは0.8倍）'], ['214P', '↓↙←P'], ['623S', '→↓↘S（空中でも）'], ['623H', '→↓↘HS（空中でも）'], ['623H~6H', 'HSヴァイパー中に →HS'], ['236K', '↓↘→K（空中でも）'], ['236KK', 'そのあと K'], ['214K', '↓↙←K（空中でも）'], ['623K', '→↓↘K'], ['214S', '↓↙←S（押し続けると溜め）'], ['41236H', '←↙↓↘→HS'], ['632146H', '→↘↓↙←→HS（テンション50%）'], ['214214H', '↓↙←↓↙←HS（テンション100%）']];
  return '<h3>通常技（ソル。数値は元ネタの表：ダメージは体力420のとき）</h3><table>' + N.map(([i, k]) => L(i, k)).join('') + '</table><h3>必殺技・覚醒必殺技</h3><table>' + S.map(([i, k]) => L(i, k)).join('') + '</table><h3>共通の技</h3><table>' + X.map(([i, k]) => L(i, k)).join('') + '</table>';
}

/* 技のエフェクト（簡易）：参考図の炎・爆発に寄せる。今ある絵（heat_flame・heat_smash・heat_burst・shock_ring・screw・dust）を色を変えて出す。
   vfx: { at: フレーム | [から, まで] | 'act'（持続の間）| 'hit0'（最初の持続の1F目）, k: 種類, every: 何Fごと, n: 'act' のときの回数, s: 大きさ, dx・y: 体格比の位置（省略で判定の箱の先） } */
function solVfx(f, d, a, df) {
  for (const v of d.vfx) {
    const h = d.hits[v.hit || 0] || d.hits[0], st = h ? h.st + 1 : 1, act = h ? h.act : 1;
    let on = false;
    if (v.at === 'hit0') on = df === st;
    else if (v.at === 'act') { const n = v.n || 1, step = Math.max(1, Math.floor(act / n)); on = df >= st && df < st + act && (df - st) % step === 0; }
    else if (Array.isArray(v.at)) on = df >= v.at[0] && df <= v.at[1] && (df - v.at[0]) % (v.every || 1) === 0;
    else on = df === v.at;
    if (!on) continue;
    const b = h && h.box, x = f.x + f.facing * BODY * (v.dx != null ? v.dx : b ? b[1] * .85 : .5), y = (d.boxAbs ? 0 : f.y) + BODY * (v.y != null ? v.y : b ? (b[2] + b[3]) / 2 : .6);
    FX.solFx(v.k, x, y, v.s || 1, f.facing);
  }
}
