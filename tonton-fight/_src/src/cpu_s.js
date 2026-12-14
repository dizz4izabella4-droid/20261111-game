/* ===== S の CPU（2026-12-08 作り直し）：スト6の基本の戦い方をする相手 =====
   以前は T・G と共通の大ざっぱな頭脳（P／K を振り分けるだけ）で、ほとんどガードせず殴り合いになっていた
   （CPU 同士6ラウンドで ガード約1回／ラウンド・被弾約7回、コンボは1〜2発、ドライブラッシュ2回）。
   ここではルークの技の届く距離（判定の箱）を見て、次の順に考える。
   1. 投げられた・ダウン：投げ抜け／後ろ起き上がり
   2. 相手のドライブインパクト：見てから返す（インパクト返し）
   3. 跳んできた相手：着地点を先読みして 2強P／弱ライジングアッパーで落とす。落とさないなら立ちガード
   4. 相手の技の硬直：間に合う いちばん痛い技で返す（ガードした技は見てすぐ、空振りは見てから）
   5. 自分の技が当たった：見てからルークの実戦コンボへ（ガードされたら止める・ラッシュで攻め続ける）
   6. ドライブラッシュ中：届いたら強P・投げ
   7. 有利なとき：投げ／シミー／暴れ潰し（reads.js の読み）。起き攻めも同じ
   8. 相手の技の出だし・飛び道具：届くならガード（中段は見てから立つ）・パリィ・インパクトで抜ける
   9. 差し合い：相手の技が届かない距離で歩いて間合いを測り、届く距離で 2中K・5中P・5強P を置く
   難易度は「反応の速さ・確率」と「使う仕組みの幅」で分ける（CPU_S）。
   入力はモダンの4ボタン（P＝弱・HP＝中・LK＝強）と方向。必殺技は名前（inp.SP＝'fkH' など。コマンドと同じ扱い＝等倍）、
   スーパーアーツは inp.X（1〜3）、パリィ PR／PRe、ドライブインパクト RC、投げ T */
const CPU_S = [
  // react：見てから動くまで（F）／guard：届く距離でガードを選ぶ割合／stand：中段・跳びを見て立つ／aa：対空／pun：ガードした技への確定反撃／whiff：空振りへの差し返し
  // diBack：インパクト返し／diProj：弾をインパクトで抜ける／diWall：バーンアウトの相手を壁で潰す／dr：コンボ・固めでラッシュ／drRaw：パリィからのラッシュ（1Fあたり）
  // parry：飛び道具・固めをパリィ／pp：パーフェクトパリィを狙う／confirm：当たったのを見てコンボ／sa：スーパーアーツを使う／tech：投げ抜け
  // poke：差し合いで技を置く／think：差し合いで考える間（F）／fb：サンドブラスト／jump：跳び込み
  { name: 'やさしい', react: 24, guard: .35, stand: .3, aa: .2, pun: .25, whiff: .08, diBack: .06, diProj: 0, diWall: .15, dr: 0, drRaw: 0, parry: .06, pp: 0, confirm: .5, sa: .35, tech: .12, poke: .45, think: [12, 24], fb: .25, jump: .09, mash: .25, od: .1 },
  { name: 'ふつう', react: 17, guard: .72, stand: .62, aa: .55, pun: .7, whiff: .35, diBack: .45, diProj: .12, diWall: .6, dr: .55, drRaw: .004, parry: .28, pp: .04, confirm: .85, sa: .8, tech: .35, poke: .5, think: [12, 26], fb: .35, jump: .13, mash: .12, od: .45 },
  { name: 'つよい', react: 12, guard: .9, stand: .85, aa: .88, pun: .95, whiff: .65, diBack: .85, diProj: .3, diWall: .95, dr: .85, drRaw: .007, parry: .38, pp: .12, confirm: 1, sa: 1, tech: .5, poke: .6, think: [8, 16], fb: .35, jump: .1, mash: .05, od: .75 },
];
/* 技の届く距離（体の中心どうし・m）。相手の体の前の端（0.15）まで */
const sReach = id => { const d = SK.N[id] || SK.S[id]; let r = 0; if (!d) return 0; for (const h of d.hits) if (h.box) r = Math.max(r, h.box[1]); return (r + .15) * BODY; };
/* 判定の箱が「いまの相手の食らい判定」に届くか（相手の伸びた手足も含む。lead：自分が前へ進む分 m） */
function sCanHit(me, def, op, lead) {
  const hb = hurtBoxes(op), f = me.facing, L = lead || 0;
  for (const h of def.hits) {
    if (!h.box) continue; const b = h.box, base = def.boxAbs ? 0 : me.y;
    const x0 = me.x + f * (b[0] * BODY), x1 = me.x + f * (b[1] * BODY + L), ax0 = Math.min(x0, x1), ax1 = Math.max(x0, x1), ay0 = base + b[2] * BODY, ay1 = base + b[3] * BODY;
    if (hb.some(q => ax0 <= q[1] && ax1 >= q[0] && ay0 <= q[3] && ay1 >= q[2])) return true;
  }
  return false;
}
/* 反撃・つなぎの候補（ダメージの大きい順）。F＝発生、in＝出す入力、route＝当たったあとの続き（sRoute） */
const S_PUN = [
  { id: 'sa2', F: 5, sa: 2, inp: { X: 2 } },
  { id: '5HP', F: 10, inp: { LK: 1 } },
  { id: '2HP', F: 7, inp: { LK: 1, d: 1 } },
  { id: '5MP', F: 9, inp: { HP: 1 } },
  { id: '2MP', F: 6, inp: { HP: 1, d: 1, bk: 1 } },
  { id: '5LP', F: 7, inp: { P: 1 } },
  { id: '2LP', F: 4, inp: { P: 1, d: 1 } },
];
/* ガードされた中・強の通常技からドライブラッシュで攻め続ける（ガードさせて有利＋4F）。ドライブ3本で出せ、相手のドライブが少ない・バーンアウト中ほど多い。
   ラッシュのあとは 投げ／2弱P（暴れ潰し・投げ抜け待ちに）／5強P（固め）。自分のドライブが減るので、CPU もバーンアウトすることがある（2026-12-12） */
const sLow = op => op.burnout || op.drive < 2; // 相手のドライブが少ない：攻めどき
function sBlkDR(me, op, C, at) {
  const d = at.def; if (me.burnout || me.drive < 3 || d.cancel !== 'C' || d.sp || !/^[256](MP|MK|HP|HK)$/.test(d.id)) return null;
  const rnd = Math.random, k = (d.id === '2MK' ? .6 : .4) * (sLow(op) ? 1.8 : 1) * (me.drive < 4 ? .6 : 1);
  if (rnd() >= C.dr * k) return null; const x = rnd();
  return { PRe: 1, drPlan: x < .4 ? 'throw' : x < .7 ? '2LP' : '5HP' };
}
let SK = null; // いま考えている CPU のキット（cpuS の最初に決める）
/* 投げの代わりにつかみ（ボルド）。つかみがないキャラは投げ */
const sThrow = dx => !SK.S.gbM || Math.random() > .5 ? { T: 1 } : { SP: dx < sReach('gbH') - .05 ? 'gbH' : 'gbL' };
const sThrowX = () => SK.S.gbL ? sReach('gbL') - .1 : SFM.throwX[1];
const sNew = () => ({ T: 0, mv: null, mvT: 0, seenAtk: null, atkRoll: null, seenJump: null, jumpRoll: null, seenProj: null, projRoll: null, route: null, routeT: 0, lastRouted: null, plan: null, blocked: 0, drPlan: null, tech: null, parryT: 0, backRise: null, okiPlan: null, aaPress: 0 });
function cpuS(me, op, ai, dv) {
  const C = CPU_S[dv] || CPU_S[1], a = ai.s || (ai.s = sNew()), rnd = Math.random; a.T++; SK = me.kit || KITS.luke;
  const inp = { l: 0, r: 0, u: 0, d: 0, P: 0, HP: 0, LK: 0, K: 0, S: 0, RC: 0, T: 0, SP: 0, X: 0, PR: 0, PRe: 0, OD: 0, uE: 0, dashF: 0, dashB: 0 };
  const f = me.facing, FW = f > 0 ? 'r' : 'l', BK = f > 0 ? 'l' : 'r', dx = Math.abs(op.x - me.x), NM = SK.N;
  const put = o => { if (!o) return inp; for (const k in o) { if (k === 'bk') inp[BK] = 1; else if (k === 'fw') inp[FW] = 1; else inp[k] = o[k]; } return inp; };
  const guard = (stand) => { inp[BK] = 1; if (!stand) inp.d = 1; return inp; };
  const free = me.free() && me.grounded;
  const opAtk = op.state === 'attack' && op.atk ? op.atk : null, oDef = opAtk ? opAtk.def : null;
  const oHits = oDef ? (oDef.hits.length ? oDef.hits : oDef.anim ? [oDef.anim] : []) : [], oEnd = oHits.length ? Math.max(...oHits.map(h => h.st + h.act)) : 0;
  const oRemain = opAtk ? (opAtk.endAt || oDef.total) - opAtk.f : 0;
  // 相手の新しい技・跳び・弾を「見た」フレームを覚える（反応は見てから react フレーム後）
  if (opAtk !== a.seenAtk) { a.seenAtk = opAtk; a.atkT = a.T; a.atkRoll = rnd(); a.punRoll = rnd(); a.diRoll = rnd(); a.prRoll = rnd(); }
  const atkSeen = opAtk ? a.T - a.atkT : 0;
  if (op.state !== 'block') a.prDone = false;
  const jumping = (op.state === 'prejump' && op.pj !== 0) || (op.state === 'jump') || (op.state === 'attack' && oDef && oDef.air);
  if (jumping && !a.jumpOn) { a.jumpOn = true; a.jumpT = a.T; a.jumpRoll = rnd(); a.aaRoll = rnd(); } else if (!jumping) a.jumpOn = false;

  // ---- 1. 投げられた・ダウン・起き上がり ----
  if (me.state === 'thrown') { if (me.sf <= 1) a.tech = rnd() < C.tech; if (a.tech && me.sf === 3 + (dv === 0 ? 3 : 0)) inp.T = 1; return inp; }
  if (me.state === 'down') { if (me.sf <= 1) a.backRise = rnd() < [.2, .35, .45][dv]; if (a.backRise) inp[BK] = 1; return inp; }
  if (me.state === 'getup') { a.wake = 'getup'; return guard(); } // 起き上がり：基本はガード（起きた最初のフレームで、読みの投げ抜け・無敵技を決める）
  if (me.state === 'hit') return inp;
  // ---- ブロック中：基本はガードを続ける。終わり際にリバーサル・暴れ・投げ抜け ----
  if (me.state === 'block') {
    guard(!me.crouchBlock); a.wake = 'block';
    if (me.drive >= 3 && op.combo === 0 && opAtk && dv >= 1 && rnd() < .004 * dv && nearWall(me.x, -f, 1.0)) { inp.RC = 1; } // 壁際で固められたらドライブリバーサル（まれ）
    return inp;
  }
  // ---- パリィの構え：決めたフレームだけ押し続ける。ラッシュの予定があれば前ステップ ----
  if (me.state === 'parry') { if (a.plan && a.plan.k === 'rawDR' && me.sf >= 1) { inp.PR = 1; inp.dashF = 1; a.drPlan = a.plan.after; a.plan = null; return inp; } if (a.parryT > 0) { a.parryT--; inp.PR = 1; }
    // パリィで受けたあと：相手がまだ硬直中ならドライブラッシュで攻めに転じる（パリィラッシュ）
    if (me.st.parry !== a.parN) { a.parN = me.st.parry; a.parDR = rnd() < C.dr * .6; }
    if (a.parDR && me.pst <= 0 && me.drive >= 2 && !me.burnout && dx < 2.4 && (op.state === 'attack' || op.state === 'block')) { inp.PR = 1; inp.dashF = 1; a.drPlan = rnd() < .3 ? 'throw' : '5HP'; a.parDR = false; a.parryT = 0; }
    return inp; }

  // ---- 2. 相手のドライブインパクト：見てから返す ----
  if (oDef && oDef.id === 'di' && free && opAtk.f < oEnd) {
    if (atkSeen >= C.react && a.diRoll < C.diBack && me.drive >= 1 && !me.burnout && opAtk.f <= 30) { inp.RC = 1; return inp; }
    return guard();
  }
  // ---- 5. 自分の技が当たった・ガードされた：コンボ／止める ----
  if (me.state === 'attack' && me.atk) {
    const at = me.atk;
    // 走る技（ハヤテの影走り）：近づいたら上（中段）か下（下段）の派生。決めるのは走り出したとき
    if (at.def.run && at.def.follow && at.def.follow.P && SK.S[at.def.follow.P]) {
      const F = at.def.follow; if (a.runAt !== at) { a.runAt = at; a.runPick = rnd() < .5 ? F.P : F.D; }
      if (at.f >= F.from && (dx < sReach(a.runPick) + .5 || at.f >= F.to - 1)) put(a.runPick === F.D ? { P: 1, d: 1 } : { P: 1 });
      return inp;
    }
    if (at.contact && a.lastRouted !== at) {
      if (a.route !== at) { a.route = at; a.routeT = 0; } a.routeT++;
      const wait = Math.min(3, Math.max(0, C.react - 10)); // 当たったのを見てから（止まっている間も見ている。止まり明けの数フレーム）
      if (a.routeT > wait) { a.lastRouted = at; const nx = sRoute(me, op, C, a, dv, dx); if (nx) { put(nx); if (nx.PRe) a.drPlan = nx.drPlan; } }
    }
    // 跳び込み：降りてきたら当てる
    if (at.def.air) { }
    return inp;
  }
  if (me.state === 'jump' && !me.airAtkUsed) { // 跳び込みの空中技：相手が届くところで出す
    if (me.vy < 0 && dx < 1.2 && me.y < 1.3) { inp.LK = 1; if (rnd() < .5) inp.d = 1; }
    return inp;
  }
  // ---- 6. ドライブラッシュ中 ----
  if (me.state === 'drush') {
    const plan = a.drPlan || '5HP';
    if (plan === 'throw') { if (dx <= SFM.throwX[1] * .95) { put(sThrow(dx)); a.drPlan = null; } }
    else if (plan === '2LP') { if (dx <= sReach('2LP') * .95 || me.sf >= 14) { put({ P: 1, d: 1 }); a.drPlan = null; } }
    else if (plan === '2MK') { if (dx <= sReach('2MK') * .95 || me.sf >= 14) { put({ HP: 1, d: 1 }); a.drPlan = null; } }
    else { if (dx <= sReach('5HP') * .9 || me.sf >= 14) { put({ LK: 1 }); a.drPlan = null; } }
    return inp;
  }
  if (!free) return inp;
  const wake = a.wake; a.wake = null; // ガード・起き上がりが終わった最初のフレームか

  // ここから下は自分が動けるとき
  // ---- 3. 跳んできた相手：対空 ----
  if (jumping && (op.x - me.x) * (op.vx || (op.pj || 0) * op.facing) < 0 || (jumping && dx < .9 * BODY)) {
    const seen = a.T - a.jumpT;
    if (a.aaRoll < C.aa) { if (seen >= C.react) { const k = sAntiAir(me, op, dv); if (k) return put(k); } return inp; } // 落とすと決めたら、新しい技は出さずにその場で待つ（後ろに入れると下がってしまう）
    if (seen >= C.react && a.jumpRoll < C.stand + .1) { a.lastStand = true; return guard(true); }
    if (op.state === 'jump' && op.vy < 0 && op.y < 1.4) { a.lastStand = a.jumpRoll < C.stand; return guard(a.lastStand); }
    return seen >= C.react ? guard(true) : inp; // 跳んで近づいてくる相手には、新しい技（弾・置き技）を出さない
  }
  // ---- 4. 相手の技の硬直：確定反撃・差し返し ----
  if (opAtk && opAtk.f >= oEnd && oRemain > 0 && !(oDef.air && op.y > .1)) {
    const big = oRemain >= 20 ? Math.min(.45, C.whiff) : 0; // 大きな空振り（つかみ・昇龍など）は見てから返しやすい
    const blockedByMe = opAtk.contact, ok = blockedByMe ? a.punRoll < C.pun : (a.punRoll < C.whiff + big && opAtk.f - oEnd >= Math.max(0, C.react - 8));
    if (ok) { const k = sPunish(me, op, oRemain); if (k) return put(k); }
  }
  if (op.state === 'throw' && op.thr && !op.thr.tgt && op.thr.f > 7) { const k = sPunish(me, op, 32 - op.thr.f); if (k && a.punRoll < C.whiff + .2) return put(k); } // 投げの空振り
  // 相手がのけぞっている（自分の技が当たったあと・パーフェクトパリィのあと）：つなぐ
  if ((op.state === 'hit' && op.grounded && !op.air && op.stun > 0) || (op.state === 'block' && me.ppT > 0 && op.stun >= 8)) {
    if (a.linkFor !== op.combo + ':' + op.state) { a.linkFor = op.combo + ':' + op.state; a.linkRoll = rnd(); }
    const k = sPunish(me, op, op.stun); if (k && a.linkRoll < C.confirm + .1) return put(k);
  }
  // ガード・起き上がりが終わった最初のフレーム：基本はガード。読みで投げ抜け（投げを入れる）・暴れ・無敵技
  if (wake) { const w = wake, r = rnd();
    if (w === 'getup' && op.kit && op.kit.S.gbM && dx < 1.6 && dv >= 1) { const g = rnd(); // つかみの相手の起き攻め：読みでバックステップ・無敵技・跳ぶ（しゃがみガードのままだとつかまれる）
      if (g < .18 + .08 * dv) return put({ dashB: 1 }); if (g < .26 + .1 * dv && me.drive >= 2) return put({ SP: 'upL', OD: 1 }); if (g < .3 + .12 * dv) return put({ u: 1, [BK]: 1 }); }
    if (dx < 1.0 && !(op.state === 'block')) { if (r < C.tech * (w === 'getup' ? .5 : .35)) return put({ T: 1 }); if (r < C.tech * .5 + C.mash * .5) return put({ P: 1, d: 1 }); }
    if (w === 'getup' && dv >= 1 && r > 1 - [0, .04, .08][dv] && me.drive >= 2 && dx < 1.4) return put({ SP: 'upL', OD: 1 });
  }
  // ---- 壁際でバーンアウトの相手：インパクトで潰す ----
  if (op.burnout && me.drive >= 1 && !me.burnout && dx < 2.0 && nearWall(op.x, Math.sign(op.x - me.x), 1.2) && op.state !== 'hit' && op.state !== 'down' && rnd() < C.diWall * .08) { inp.RC = 1; return inp; }
  // ---- 7. 有利なとき（相手がガード硬直中）：投げ／シミー／暴れ潰し ----
  if (op.state === 'block' && op.stun > 0 && dx < 1.6 && !op.crumple) { const k = sPressure(me, op, a, C, dv, dx); if (k) return put(k); }
  if (a.plan && a.plan.until > a.T) { const k = sPlanStep(me, op, a, C, dx); if (k) return put(k); } else a.plan = null;
  // 起き攻め
  if (op.state === 'down' || op.state === 'getup') { const k = sOki(me, op, a, C, dv, dx); return put(k); } else a.okiPlan = null;
  // 相手のパリィ構え・前ステップ・ラッシュ：投げ・暴れ
  if (op.state === 'parry' && dx < 1.2 && op.sf >= Math.max(1, C.react - 10) && rnd() < C.whiff + .2) return put(SK.S.gbM && dx < sThrowX() ? sThrow(0) : { T: 1 });
  if ((op.state === 'drush' || op.state === 'sdash') && dx < 1.7 && rnd() < C.mash + C.whiff * .5) return put({ P: 1, d: 1 });
  // ---- 8. 相手の技の出だし・飛び道具 ----
  const proj = typeof PROJ !== 'undefined' ? PROJ.find(q => q.owner === op && Math.sign(me.x - q.x) === q.dir) : null;
  if (proj) {
    if (proj !== a.seenProj) { a.seenProj = proj; a.projT = a.T; a.projRoll = rnd(); }
    const pd = Math.abs(me.x - proj.x), seen = a.T - a.projT;
    if (seen <= 2 && a.projRoll < C.diProj && dx < 2.1 && me.drive >= 2 && !me.burnout) { inp.RC = 1; return inp; } // 出た瞬間にインパクト（読み）
    if (pd < 1.6 && seen >= C.react - 6 && a.projRoll < C.diProj + C.parry && me.drive >= 1 && !me.burnout) { inp.PR = 1; inp.PRe = 1; a.parryT = 10; return inp; } // パリィで受ける（ドライブが増える）
    if (pd < 2.2) return guard(true);
  }
  if (opAtk && opAtk.f < oEnd) {
    const reach = Math.max(...oHits.map(h => h.box ? h.box[1] : .6)) * BODY + .15 * BODY + (oDef.lunge ? oDef.lunge * (oHits[0].st + 2) * DT : 0) + (oDef.travel ? 1.2 : 0) + .25;
    if (dx < reach) {
      const over = oHits.some(h => h.h === 'over'), low = oHits.some(h => h.h === 'low'), noticed = atkSeen >= C.react;
      if (dv >= 1 && noticed && a.atkRoll < C.pp && oHits[0] && oHits[0].st - opAtk.f >= 1 && oHits[0].st - opAtk.f <= 2 && me.drive >= 1 && !me.burnout) { inp.PR = 1; inp.PRe = 1; a.parryT = 4; return inp; } // パーフェクトパリィ（狙う）
      if (dv >= 1 && a.prRoll < C.parry * (noticed ? 1 : .5) && !oDef.air && !opAtk.contact && me.drive >= 1.5 && !me.burnout && op.state !== 'drush') { inp.PR = 1; inp.PRe = 1; a.parryT = Math.min(20, oEnd - opAtk.f + 2); return inp; } // ドライブパリィで受ける（ドライブが増える）
      if (a.mv === 'guard' || (noticed && a.atkRoll < C.guard) || a.atkRoll < C.guard * .6) { a.lastStand = over && (noticed ? a.atkRoll < C.stand : a.atkRoll < C.stand * .3); return guard(a.lastStand && !low); }
    }
  }
  // 相手が近くて自分が不利・五分：ガードか暴れ
  // ---- 9. 差し合い ----
  return put(sNeutral(me, op, a, C, dv, dx));
}
/* 当たったあと・ガードされたあとの続き（ルークの実戦コンボ） */
function sRoute(me, op, C, a, dv, dx) {
  if (SK.S.gbM) return sRouteBold(me, op, C, a, dv, dx);
  if (SK.S.kgS) return sRouteHayate(me, op, C, a, dv, dx);
  if (SK.S.swM) return sRouteSouma(me, op, C, a, dv, dx);
  const at = me.atk, id = at.def.id, hit = at.hitConfirm, n = op.combo, rnd = Math.random, sp = s => ({ SP: s });
  if (hit) {
    if (rnd() > C.confirm) return null; // 見逃し（やさしいほど多い）
    const lethal = op.hp <= 32, sa3 = me.sa >= 3 && (lethal || dv === 2 || rnd() < C.sa * .5) && rnd() < C.sa;
    if (['fkH', 'fkM', 'fkL', 'nc', 'sbM', 'sbL', 'sbH', 'fkHh', 'fkMh'].includes(id) && sa3 && n <= 4) return { X: 3 };
    switch (id) {
      case '2LP': return n < 3 ? { P: 1, d: 1 } : sp('fkL');
      case '5LP': return { P: 1 };
      case '5LP~MP': return { LK: 1 };
      case '2MP': if (me.drive >= 4 && !me.burnout && n <= 1 && rnd() < C.dr * .5) return { PRe: 1, drPlan: '5HP' }; return sp('fkL');
      case '2MK': if (me.drive >= 4 && !me.burnout && rnd() < C.dr) return { PRe: 1, drPlan: '5HP' }; return sp(dx < 1.45 ? 'fkL' : 'sbL');
      case '5HP': case '4HP': if (dx < 1.9 && me.drive >= 3 && !me.burnout && n <= 3 && rnd() < C.od) return { SP: 'fkH', OD: 1 }; return sp(dx < 1.9 ? 'fkH' : 'sbM');
      case 'fkOD': return me.drive >= 1 && !me.burnout && rnd() < C.od + .3 ? sp('fkH') : null; // 2段目のあと DDT
      case 'upOD': return me.drive >= 1 && !me.burnout ? sp('upL') : null; // スラムダンク
      case 'sbOD': return me.drive >= 1 && !me.burnout && rnd() < C.od ? sp('sbM') : null; // フェイタルショット
      case '2HP': return op.air ? null : sp('fkM');
      case '5MP': if (me.sa >= 1 && (lethal || (me.sa >= 2 && rnd() < .35)) && rnd() < C.sa) return { X: me.sa >= 2 && dx < sReach('sa2') - .05 ? 2 : 1 }; return { HP: 1 }; // SA2 は届くときだけ（SA1 は遠くまで）
      case '5MP~MP': case '5MP~MP~MP': return { HP: 1 };
      case '6HP': return { LK: 1 };
      case 'j.HP': case 'j.HK': case 'j.MP': return null; // 着地してからつなぐ（cpuS の「のけぞっている」）
    }
    return null;
  }
  // ガードされた：弱は2回まで刻む、2中K はラッシュで攻め続ける（ドライブ3本）か弱サンドブラスト、ほかは止める
  a.blocked++;
  if (id === '2LP' && n === 0 && (at.def === SK.N['2LP']) && rnd() < .55) return { P: 1, d: 1 };
  { const b = sBlkDR(me, op, C, at); if (b) return b; }
  if (id === '2MK' && rnd() < .25) return sp('sbL');
  return null;
}
/* ボルドの実戦コンボ：2弱P×2→弱ショルダー、中P→強（ダブルハンマー）→強ショルダー、2中K→ラッシュ→強P→強ショルダー（OD）。とどめは SA1 */
/* ハヤテ：弱の刻みから疾風脚、中→疾風脚、2中K→ラッシュ、強→（OD）疾風脚。疾風脚が当たったら倒せるとき SA3。
   ガードされたら：2中K→ラッシュか影走り（上下の二択）、立ち中P→ときどき影走り */
function sRouteHayate(me, op, C, a, dv, dx) {
  const at = me.atk, id = at.def.id, n = op.combo, rnd = Math.random, sp = s => ({ SP: s }), dr = me.drive >= 4 && !me.burnout;
  if (at.hitConfirm) {
    if (rnd() > C.confirm) return null;
    const lethal = op.hp <= 30, sa1 = me.sa >= 1 && op.hp <= 18 && rnd() < C.sa, sa3 = me.sa >= 3 && (lethal || rnd() < C.sa * .4) && rnd() < C.sa;
    if (/^(sk|kg[OL])/.test(id) && sa3 && n <= 4) return { X: 3 };
    switch (id) {
      case '2LP': case '5LP': case '2LK': return n < 2 ? { P: 1, d: 1 } : sp('skL'); // 3発目は押されて届かない
      case '2MP': if (dr && n <= 1 && rnd() < C.dr * .5) return { PRe: 1, drPlan: '5HP' }; return sp('skM');
      case '2MK': if (dr && rnd() < C.dr) return { PRe: 1, drPlan: '5HP' }; return sp('skL');
      case '5MP': if (sa1) return { X: 1 }; return sp('skM');
      case '5MK': return { LK: 1 };
      case '5MK~HK': return sp('skH');
      case '5HP': case '6HP': if (sa1) return { X: 1 }; if (me.drive >= 3 && !me.burnout && n <= 3 && rnd() < C.od) return { SP: 'skH', OD: 1 }; return sp('skH');
      case '2HP': return op.air ? null : sp('skL');
    }
    return null;
  }
  a.blocked++;
  if (id === '2LP' && n === 0 && rnd() < .55) return { P: 1, d: 1 };
  { const b = sBlkDR(me, op, C, at); if (b) return b; }
  if ((id === '2MK' || id === '5MP') && rnd() < .2 + .05 * dv) return sp('kgS');
  return null;
}
/* ソウマ：弱の刻み→弱 月輪蹴り、2中K→中 衝波（またはラッシュ→強P）、立ち中P→旋風二連（→SA1）、しゃがみ強P→弱 月輪蹴り。
   CPU は溜めなしで出す（alias と同じ。人の溜めの手間のぶん、CPU のコンボは少し短め）。ガードされたら 2中K のあとに弱 衝波で間合いを離す */
function sRouteSouma(me, op, C, a, dv, dx) {
  const at = me.atk, id = at.def.id, n = op.combo, rnd = Math.random, sp = s => ({ SP: s }), dr = me.drive >= 4 && !me.burnout;
  if (at.hitConfirm) {
    if (rnd() > C.confirm) return null;
    const lethal = op.hp <= 30, sa1 = me.sa >= 1 && (lethal || op.hp <= 18 || rnd() < C.sa * .25) && rnd() < C.sa, sa3 = me.sa >= 3 && (lethal || rnd() < C.sa * .4) && rnd() < C.sa;
    if (/^(gr|sw)[LMH]$/.test(id) && sa3 && n <= 4) return { X: 3 };
    switch (id) {
      case '2LP': case '5LP': case '2LK': return n < 2 ? { P: 1, d: 1 } : sp('grL');
      case '2MP': if (dr && n <= 1 && rnd() < C.dr * .5) return { PRe: 1, drPlan: '5HP' }; return sp('grL');
      case '2MK': if (dr && rnd() < C.dr) return { PRe: 1, drPlan: '5HP' }; return sp('swM');
      case '5MP': return { LK: 1 }; // 旋風二連
      case '5MP~HK': return sa1 ? { X: 1 } : null;
      case '5HP': if (dx < 1.6 && me.drive >= 3 && !me.burnout && n <= 3 && rnd() < C.od) return { SP: 'grL', OD: 1 }; return sp(dx < 1.6 ? 'grH' : 'swH');
      case '2HP': return op.air ? null : sp('grL');
    }
    return null;
  }
  a.blocked++;
  if (id === '2LP' && n === 0 && rnd() < .55) return { P: 1, d: 1 };
  { const b = sBlkDR(me, op, C, at); if (b) return b; }
  if (id === '2MK' && rnd() < .35) return sp('swL');
  return null;
}
function sRouteBold(me, op, C, a, dv, dx) {
  const at = me.atk, id = at.def.id, n = op.combo, rnd = Math.random, sp = s => ({ SP: s }), dr = me.drive >= 4 && !me.burnout;
  if (at.hitConfirm) {
    if (rnd() > C.confirm) return null;
    const lethal = op.hp <= 22, sa1 = me.sa >= 1 && lethal && rnd() < C.sa;
    switch (id) {
      case '2LP': return n < 2 ? { P: 1, d: 1 } : sp('shL');
      case '5LP': return sp('shL');
      case '2MP': if (dr && n <= 1 && rnd() < C.dr * .5) return { PRe: 1, drPlan: '5HP' }; return sp('shL');
      case '2MK': if (dr && rnd() < C.dr) return { PRe: 1, drPlan: '5HP' }; return sp('shL');
      case '5MP': return { LK: 1 };
      case '5MP~HP': return sa1 ? { X: 1 } : null;
      case '6HP': case '5HP': if (sa1) return { X: 1 }; if (me.drive >= 3 && !me.burnout && n <= 3 && rnd() < C.od) return { SP: 'shH', OD: 1 }; return sp(dx < 1.6 ? 'shM' : 'shH');
      case '2HP': return op.air ? null : sp('shL');
    }
    return null;
  }
  a.blocked++;
  { const b = sBlkDR(me, op, C, at); if (b) return b; }
  if (id === '2LP' && n === 0 && rnd() < .5) return { P: 1, d: 1 };
  return null;
}
/* 反撃・つなぎ：残り win フレームに間に合い、届く技でいちばん痛いもの */
function sPunish(me, op, win) {
  for (const c of S_PUN) {
    if (c.sa && (me.sa || 0) < c.sa) continue; if (c.F > win) continue;
    const def = c.id === 'sa2' ? SK.N.sa2 : SK.N[c.id]; if (!sCanHit(me, def, op, c.id === 'sa2' ? 0 : .02)) continue;
    if (c.sa && op.hp > 40 && Math.random() < .5) continue; // スーパーアーツはとどめ寄りに
    return c.inp;
  }
  return null;
}
/* 対空：相手の着地までの動きを先読みし、技の持続が体に重なるなら今押す */
function sAntiAir(me, op, dv) {
  const g = SFM.g, B = BODY, f = me.facing;
  let x = op.x, y = op.y, vx = op.vx, vy = op.vy;
  if (op.state === 'prejump') { const left = Math.max(0, SFM.preJ - op.sf); vy = SFM.vy; vx = op.pj * (op.pj < 0 ? SFM.vxB : SFM.vx) * op.facing; y = 0; /* 跳ぶまでの残り left フレームは動かない */ x = op.x; return null; }
  const at = n => { let yy = y, vv = vy; for (let i = 0; i < n; i++) { vv -= g * DT; yy += vv * DT; } return [x + vx * n * DT, yy]; };
  const opts = dv >= 1 && Math.random() < [0, .35, .6][dv] ? ['upL', '2HP'] : ['2HP', 'upL'];
  for (const id of opts) {
    const def = id === 'upL' ? SK.S[(SK.alias && SK.alias.upL) || 'upL'] : SK.N['2HP'], h = def.hits[0], b = h.box;
    for (let k = h.st; k < h.st + Math.min(h.act, 4); k++) {
      const [px, py] = at(k); if (py <= .05) break;
      const ax0 = Math.min(me.x + f * b[0] * B, me.x + f * b[1] * B), ax1 = Math.max(me.x + f * b[0] * B, me.x + f * b[1] * B), ay0 = b[2] * B, ay1 = b[3] * B;
      if (ax0 <= px + .15 * B && ax1 >= px - .15 * B && ay0 <= py + 1.0 * B && ay1 >= py + .15 * B) return id === 'upL' ? { SP: 'upL' } : { LK: 1, d: 1 };
    }
  }
  return null;
}
/* 有利な間合い（相手がガード硬直中）：読みで投げ・シミー・暴れ潰し・続けて刻む */
function sPressure(me, op, a, C, dv, dx) {
  if (!a.prDone) { a.prDone = true; const PL = readPlan(op, 'block', dv); a.plan = { k: PL, until: a.T + 40, t0: a.T }; me.readT = 50; }
  return sPlanStep(me, op, a, C, dx);
}
function sPlanStep(me, op, a, C, dx) {
  const P = a.plan; if (!P) return null; const FW = me.facing > 0 ? 'r' : 'l', BK = me.facing > 0 ? 'l' : 'r';
  switch (P.k) {
    case 'throw': if (dx > sThrowX() * .9) return { [FW]: 1 }; if (op.state !== 'block' || op.stun <= 1) { a.plan = null; return dx < SFM.throwX[1] ? sThrow(dx) : { SP: 'gbL' }; } return {};
    case 'shimmy': if (a.T - P.t0 < 14) return { [BK]: 1 }; if (op.state === 'throw' && op.thr && !op.thr.tgt) return { LK: 1 }; return a.T - P.t0 < 30 ? { [BK]: 1, d: 1 } : (a.plan = null, {});
    case 'meaty': if (op.state === 'block' && op.stun > 2) return { d: 1 }; a.plan = null; return dx < sReach('2MP') ? { HP: 1, d: 1, [BK]: 1 } : { LK: 1 };
    case 'anti': if (a.T - P.t0 < 26) return { [BK]: 1, d: 1 }; a.plan = null; return {};
    case 'dash': a.plan = null; return dx > 1.2 ? { dashF: 1 } : { P: 1, d: 1 };
    case 'rawDR': return null;
  }
  a.plan = null; return null;
}
/* 起き攻め：相手のくせ（reads.js）を読んで 重ね／投げ／シミー／対空待ち／前ステップ */
function sOki(me, op, a, C, dv, dx) {
  const FW = me.facing > 0 ? 'r' : 'l', BK = me.facing > 0 ? 'l' : 'r';
  if (op.state === 'down') { if (dx > 1.0 * BODY) return { [FW]: 1 }; return {}; }
  if (a.okiPlan == null) { a.okiPlan = readPlan(op, 'wake', dv); a.okiT = a.T; me.readT = 50; }
  const PL = a.okiPlan, s = op.stun;
  if (dx > 1.1 * BODY && s > 8) return { [FW]: 1 };
  if (PL === 'meaty') return s === 6 ? { HP: 1, d: 1, [BK]: 1 } : {};
  if (PL === 'throw') return s === 3 ? (dx < SFM.throwX[1] ? sThrow(dx) : SK.S.gbL ? { SP: 'gbL' } : { T: 1 }) : dx > sThrowX() * .9 ? { [FW]: 1 } : {};
  if (PL === 'shimmy') { if (s <= 2) { a.plan = { k: 'shimmy', until: a.T + 40, t0: a.T - (2 - s) }; } return {}; }
  if (PL === 'anti') { if (s <= 1) a.plan = { k: 'anti', until: a.T + 30, t0: a.T }; return { [BK]: 1, d: 1 }; }
  if (PL === 'dash') return s === 1 && dx > 1.0 ? { dashF: 1 } : {};
  return {};
}
/* 差し合い：相手の技が届く距離（約1.75m）の外で歩いて間合いを測り、届いたら技を置く */
function sNeutral(me, op, a, C, dv, dx) {
  const rnd = Math.random, FW = me.facing > 0 ? 'r' : 'l', BK = me.facing > 0 ? 'l' : 'r', R2MK = sReach('2MK'), R5HP = sReach('5HP'), RFAR = sReach(SK.N['6HP'] ? '6HP' : '5HK'); // 遠い突き（→＋強）。6HP がないキャラ（ソウマ）は →＋強 が立ち強K
  // 続けている動き
  if (a.mvT > 0) { a.mvT--; return a.mvHold; }
  const T = () => C.think[0] + (rnd() * (C.think[1] - C.think[0]) | 0), set = (mv, hold, t) => { a.mv = mv; a.mvHold = hold; a.mvT = t; return hold; };
  const once = (mv, press, wait, hold) => { a.mv = mv; a.mvHold = hold || {}; a.mvT = wait; return press; }; // 1回だけ押して、そのあと wait フレームは hold
  const noProj = !(typeof PROJ !== 'undefined' && PROJ.some(q => q.owner === me));
  const r = rnd();
  // 遠い：近づく・弾・ラッシュ
  const RUN = !!SK.S.kgS; // ハヤテ：弾がない。遠くからは走って（影走り）・ダッシュで詰める
  // ソウマ：弾と対空で待つ。遠くでは弾を多く撃ち、自分からは近づきすぎない。弾のあるキャラは、つかみの相手（ボルド）にも同じく近づかせない
  const FB = SK.S.swM ? 'sw' : 'sb', ZONE = !!SK.S.swM || (!RUN && !SK.S.gbM && !!(op.kit && op.kit.S.gbM));
  if (dx > 2.7) {
    if (RUN) { if (dx < 3.6 && r < C.fb * .25) return once('run', { SP: 'kgS' }, 8); if (r < .1) return set('dash', { dashF: 1 }, 16); } // ダッシュしすぎると置き技・弾に当たる
    if (ZONE && noProj && r < C.fb * 1.3) return once('fb', me.drive >= 4 && !me.burnout && rnd() < C.od * .2 ? { SP: FB + 'M', OD: 1 } : { SP: FB + (rnd() < .5 ? 'H' : rnd() < .5 ? 'M' : 'L') }, 8);
    if (ZONE && r < .5) return set('guard', { [BK]: 1, d: 1 }, T());
    if (!RUN && noProj && r < C.fb * .5) return once('fb', me.drive >= 4 && !me.burnout && rnd() < C.od * .25 ? { SP: 'sbM', OD: 1 } : { SP: rnd() < .6 ? 'sbM' : 'sbL' }, 8);
    if (me.drive >= (sLow(op) ? 3 : 4) && !me.burnout && rnd() < C.drRaw * 25 * (sLow(op) ? 2.5 : 1)) { a.plan = { k: 'rawDR', until: a.T + 30, after: rnd() < .5 ? '2MK' : 'throw' }; return { PR: 1, PRe: 1 }; }
    if (r < .2) return set('dash', { dashF: 1 }, 16);
    return set('walkF', { [FW]: 1 }, 8 + (rnd() * 12 | 0));
  }
  // 外側：相手の技がぎりぎり届かない距離。前後に歩いて誘う・弾・跳び込み・ラッシュ
  if (dx > R5HP + .08) {
    if (noProj && r < C.fb * (ZONE ? .9 : .2)) return once('fb', { SP: RUN && rnd() < .5 ? 'skH' : 'sbM' }, 8);
    if (ZONE && r < .55) return rnd() < .4 ? set('walkB', { [BK]: 1 }, 8 + (rnd() * 10 | 0)) : set('guard', { [BK]: 1, d: 1 }, T());
    if (r < C.fb * .2 + C.jump * (RUN ? .5 : 1) && dx < 2.55) return once('jump', { u: 1, [FW]: 1 }, 4); // ハヤテは跳ぶより走る
    if (me.drive >= (sLow(op) ? 3 : 4) && !me.burnout && rnd() < C.drRaw * 15 * (sLow(op) ? 2.5 : 1) && dx < 2.6) { a.plan = { k: 'rawDR', until: a.T + 30, after: rnd() < .4 ? 'throw' : rnd() < .5 ? '2MK' : '5HP' }; return { PR: 1, PRe: 1 }; }
    if (r < .62) return set('walkF', { [FW]: 1 }, 5 + (rnd() * 10 | 0));
    if (r < .8) return set('walkB', { [BK]: 1 }, 6 + (rnd() * 10 | 0));
    return set('guard', { [BK]: 1, d: 1 }, T());
  }
  // 差し合いの距離：置く・下がる・ガード
  if (dx > 1.35) {
    if (r < C.poke) {
      a.mvT = 0; a.mv = 'poke';
      if (dx <= R2MK && rnd() < .55) return { HP: 1, d: 1 };
      if (dx <= R5HP) return rnd() < .5 ? { LK: 1 } : { HP: 1 };
      if (dx <= RFAR && rnd() < (ZONE ? .7 : .3)) return { LK: 1, [FW]: 1 };
      return set('walkF', { [FW]: 1 }, 4);
    }
    if (r < C.poke + .2) return set('walkB', { [BK]: 1 }, 6 + (rnd() * 10 | 0));
    if (r < C.poke + .3 && me.drive >= 3 && dx < 2.0 && rnd() < [.02, .08, .12][dv]) return { RC: 1 }; // 置きのインパクト（まれ）
    return set('guard', { [BK]: 1, d: 1 }, T());
  }
  // 近い：弱で刻む・投げ・ガード・下がる
  if (op.kit && op.kit.S.gbM && dx < 1.2 * BODY && r < [.04, .1, .16][dv]) return rnd() < .7 ? once('bdash', { dashB: 1 }, 14) : once('jump', { u: 1, [rnd() < .5 ? BK : 'x']: 1 }, 4); // つかみの相手：近いときはバックステップ（ときどき跳ぶ）で逃げる。跳びすぎると対空を食らう
  if (r < .3) return set('guard', { [BK]: 1, d: 1 }, T() >> 1);
  if (r < .5) return { P: 1, d: 1 };
  if (r < .62 && dx <= SFM.throwX[1] * .95) { me.readT = 30; return sThrow(dx); }
  if (r < .7 && SK.S.gbL && dx <= sThrowX()) { me.readT = 30; return { SP: 'gbL' }; } // ボルド：投げの外からつかむ
  if (r < .72) return { HP: 1, d: 1, [BK]: 1 }; // 2中P
  if (r < .82) return set('walkB', { [BK]: 1 }, 10);
  return set('guard', { [BK]: 1, d: 1 }, T());
}
