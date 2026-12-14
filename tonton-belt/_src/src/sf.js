/* ===== S（ストリート風）：ドライブゲージ・ドライブインパクト・ドライブパリィ・ドライブラッシュ・オーバードライブ・ドライブリバーサル・バーンアウト・スーパーアーツ ===== */
const SF_DRIVE = 6, SF_SA = 3;
/* ===== S の技：プリセット「赤（標準型）」（DESIGN.md 6-7 の表 v0.2）=====
   表の数値をそのまま入れる。換算だけ行う：
   - ダメージ：表の値÷100（体力100の作りのため。表は体力10000）
   - 発生F → st＝発生−1（st は0から数える）。のけぞり hs＝ヒット時有利＋持続＋硬直、ガード硬直 bs＝ガード時有利＋持続＋硬直
   - 判定の箱（box）・手足の食らい判定（limb）・押し戻し（pushH／pushB）は体格比（1.0＝BODY）のまま持ち、game.js の boxHit で m にする
   - box：[x0, x1, y0, y1]（x は自分の体の中心から前、y は足元から上）。段：上＝high、下＝low、中段＝over */
const SF_HP_SCALE = 100;
function RN(pose, F, act, rec, advH, advB, dmg, h, box, limb, pushH, pushB, o) {
  const hit = Object.assign({ dmg: dmg / SF_HP_SCALE, h, box, hs: advH === 'down' ? 30 : advH + act + rec, bs: advB + act + rec, pushH, pushB: pushB, push: .15 }, advH === 'down' ? { down: true } : {}, (o && o.hit) || {});
  return Object.assign({ pose, total: (F - 1) + act + rec, hits: [Object.assign({ st: F - 1, act }, hit)], limb }, o || {}, { hit: undefined });
}
NORMALS.S = {
  //            ポーズ      発生 持続 硬直 ヒット ガード ダメージ 段      攻撃判定 x0,x1,y0,y1        手足の食らい  押し戻し
  L:   RN('jab',    4, 3, 8,  4,  -1, 300, 'high', [.15, .55, .62, .85], [.15, .45], .10, .12, { name: '5弱', rapid: true }), // y の下端は表の 0.70 → 0.62（元ネタ準拠：しゃがみ y0.65 に当たる。2中の y0.60 はくぐれる）
  dL:  RN('cpunch', 5, 2, 10, 2,  -2, 200, 'low',  [.15, .55, .00, .20], [.15, .45], .10, .12, { name: '2弱', crouch: true, rapid: true }),
  M:   RN('cross',  6, 3, 13, 6,  -1, 600, 'high', [.15, .70, .60, .85], [.15, .60], .14, .16, { name: '5中' }),
  dM:  RN('ckick',  7, 3, 17, 2,  -5, 500, 'low',  [.15, .85, .00, .20], [.15, .75], .16, .20, { name: '2中', crouch: true, lowBody: .60, startPr: .8 }),
  H:   RN('fkick', 10, 4, 18, 3,  -2, 800, 'high', [.20, 1.00, .65, .95], [.15, .90], .20, .25, { name: '5強' }),
  dH:  RN('sweep',  9, 3, 23, 'down', -12, 900, 'low', [.15, .95, .00, .15], [.15, .85], .20, .20, { name: '2強（足払い）', crouch: true, nocancel: true }),
  fM:  RN('hkick', 20, 3, 19, 2,  -3, 600, 'over', [.15, .60, .60, 1.00], [.15, .50], .14, .16, { name: '6中（中段）', nocancel: true }),
  // ジャンプ攻撃：表にヒット・ガードの値がないので hs・bs は仮（18/14・20/16・22/18）。着地の隙3Fは共通の着地硬直で代用
  jL:  RN('jpunch', 4, 8, 4, 10, 6, 300, 'over', [.05, .45, -.05, .25], null, .10, .12, { name: 'j弱', air: true, nocancel: true }),
  jM:  RN('jkick',  7, 4, 4, 12, 8, 600, 'over', [-.10, .40, -.20, .10], null, .12, .14, { name: 'j中（めくり可）', air: true, nocancel: true }),
  jH:  RN('jkick',  9, 4, 4, 14, 10, 800, 'over', [.10, .55, -.25, .05], null, .14, .16, { name: 'j強', air: true, nocancel: true }),
  // 超必殺技（SP＋強・ゲージ3本）：発生7・1〜10F 無敵・持続5・硬直40・ダウン・ガード-30・4000
  sa3: RN('cross',  7, 5, 40, 'down', -30, 4000, 'high', [.15, .75, .30, 1.20], null, .30, .30, { name: '超必殺技 紅蓮', sp: true, sa: 3, invuln: 10, lunge: 1.2 }),
  // ドライブインパクト（元ネタの共通値）：発生26(27)・持続2・硬直35・ガード−3・800・当たるとダウン。アーマー2発は出だし〜持続だけ。画面端はヒット・ガードとも壁やられ（クラッシュ）
  di: N('cross', 26, 2, 35, { name: 'ドライブインパクト', armor: 2, lunge: 2.4, slide: true, drive: true, hit: { dmg: 8, reach: .85, h: 'mid', hs: 26, bs: -3 + 2 + 35, push: .9, di: true, ddmg: .5, down: true } }),
  // ドライブリバーサル（元ネタの共通値）：発生20・持続3・硬直26・ガード−8・500（白いダメージ＝回復できる）・ダウン・K.O. しない
  rev: N('hkick', 19, 3, 26, { name: 'ドライブリバーサル', invuln: 22, drive: true, hit: { dmg: 5, reach: .95, h: 'mid', hs: 26, bs: -8 + 3 + 26, push: .9, down: true, nokill: true, white: true } }),
};
NORMALS.S.ca = NORMALS.S.sa3; // クリティカルアーツは今は超必殺技と同じ
/* アシスト（モダン）：Shift を押しながら P／K を連打すると、この順に自動でつなぐ。威力は8割 */
// 赤の基本コンボ（6-7）に合わせた順：2弱→5弱→SP／5中→5弱→4SP／5強→4SP
const AS_ROUTE = { L: ['L', 'L', 'hadou'], dL: ['dL', 'L', 'hadou'], M: ['M', 'L', 'tatsu'], dM: ['dM', 'tatsu'], H: ['H', 'tatsu'], dH: ['dH'] };
/* 必殺技（6-7）：SP＝飛び道具、6＋SP＝対空無敵技、4＋SP＝突進技（SP ボタンは×0.8、コマンドは等倍）。キーは既存の hadou・dp・tatsu を流用 */
SPECIALS.S = {
  // 飛び道具：発生14・全体46・ヒット+1・ガード-4（密着）・600。弾は出現 0.50・大きさ 0.25×0.25・速さ 0.06/F・高さ 0.65〜0.90
  hadou: { name: '裂空弾', pose: 'cross', sp: true, key: 'hadou', total: 46, hits: [], anim: { st: 13, act: 6 }, limb: [.15, .45], limbY: [.45, .70],
    proj: { at: 13, speed: .06 * BODY * 60, life: 110, name: '裂空弾', dmg: 6, h: 'high', hs: 1 + 33, bs: -4 + 33, pushH: .20, pushB: .20, box: { spawn: .50, w: .25, y0: .45, y1: .70 } } }, // 高さは元ネタ準拠でしゃがみ（y0.65 まで）にも当たるよう 0.45〜0.70（表は 0.65〜0.90）
  // 対空無敵技：発生6（1〜8F 無敵）・持続12・硬直30・ダウン・ガード-30・1200。判定 y 0.40〜1.80（上昇しながら）
  dp: RN('upper', 6, 12, 30, 'down', -30, 1200, 'high', [.10, .45, .40, 1.80], null, .15, .15, { name: '天衝拳', sp: true, key: 'dp', invuln: 8, boxAbs: true }),
  // 突進技：発生12・多段・硬直20・ダウン・ガード-6・900。全体で前へ1.60移動。判定 x 0.15〜0.60・y 0.50〜0.90
  tatsu: { name: '旋風突', pose: 'hkick', sp: true, key: 'tatsu', total: 16 + 3 + 20, travel: 1.60 * BODY / (19 / 60), travelEnd: 19, limb: null,
    hits: [{ st: 11, act: 3, dmg: 4, h: 'high', box: [.15, .60, .50, .90], hs: 14, bs: 14, pushH: 0, pushB: 0, push: .05 },
           { st: 16, act: 3, dmg: 5, h: 'high', box: [.15, .60, .50, .90], down: true, hs: 30, bs: -6 + 3 + 20, pushH: .30, pushB: .30, push: .3 }] },
};
// オーバードライブ（ドライブ2本）：表にないので、今は威力だけ少し上げた版（仮）
SPECIALS.S.hadouEX = Object.assign({}, SPECIALS.S.hadou, { name: '強化・裂空弾', ex: true, proj: Object.assign({}, SPECIALS.S.hadou.proj, { name: '強化・裂空弾', dmg: 8 }) });
SPECIALS.S.dpEX = Object.assign({}, SPECIALS.S.dp, { name: '強化・天衝拳', ex: true, hits: SPECIALS.S.dp.hits.map(h => Object.assign({}, h, { dmg: 14 })) });
SPECIALS.S.tatsuEX = Object.assign({}, SPECIALS.S.tatsu, { name: '強化・旋風突', ex: true, hits: SPECIALS.S.tatsu.hits.map(h => Object.assign({}, h, { dmg: h.dmg + 1 })) });

Object.assign(Fighter.prototype, {
  sfReset() { this.drive = SF_DRIVE; this.burnout = false; this.drBonus = 0; },
  spendDrive(n) { if (this.burnout || this.drive < n - 1e-6) return false; this.drive -= n; this.st.drive += n; if (n >= 1 && FX && FX.cost) FX.cost(this, n); if (this.drive <= .001) this.goBurnout(); return true; },
  hurtDrive(n) { if (this.burnout) return; this.drive = Math.max(0, this.drive - n); if (this.drive <= .001) this.goBurnout(); },
  goBurnout() { this.drive = 0; this.burnout = true; this.st.out++; FX && FX.pop(this, 'バーンアウト'); },
  addSA(n) { this.sa = Math.min(SF_SA, (this.sa || 0) + n); },
  /* 毎フレームの S 専用処理。true を返すとこのフレームの残りの処理をしない */
  sfPre(inp, opp, canAct) {
    if (!canAct) return false;
    const NM = NORMALS.S, f = this.facing;
    if (this.ppT > 0) this.ppT--;
    if (this.white > 0 && this.state !== 'hit' && this.state !== 'down') { this.whiteT = (this.whiteT || 0) + 1; if (this.whiteT > 90) { const r = Math.min(this.white, .15); this.hp = Math.min(100, this.hp + r); this.white -= r; } } // 白い回復分は1.5秒たつと戻る
    // ドライブの回復（バーンアウト中は約12秒で満タンになって復帰）
    if (this.burnout) { this.drive = Math.min(SF_DRIVE, this.drive + SF_DRIVE / 720); if (this.drive >= SF_DRIVE) { this.burnout = false; FX && FX.pop(this, '復活'); } }
    else if (this.state !== 'parry' && this.state !== 'drush') this.drive = Math.min(SF_DRIVE, this.drive + .004);
    // ドライブパリィ（押している間。押した直後2Fはパーフェクトパリィ）
    if (this.state === 'parry') {
      if (this.pst > 0) { this.pst--; this.vx *= .82; if (this.pst <= 0 && !inp.PR) { this.state = 'idle'; this.sf = 0; } return true; } // パリィの硬直（ガード硬直と同じ。抜けられない・ラッシュも出せない）
      this.vx = 0; this.hurtDrive(.012);
      if (inp.dashF && this.spendDrive(1)) { this.startRush(); return true; }
      if ((!inp.PR && this.sf >= 6) || this.burnout) { this.state = 'idle'; this.sf = 0; }
      return true;
    }
    if (this.state === 'drush') { // ドライブラッシュ：18F 前に滑る。そのあいだに攻撃すると、その技の硬直差が＋4
      this.vx = 5.4 * f; if (this.sf % 3 === 0 && FX) FX.rush(this); if (this.sf >= 18) { this.state = 'idle'; this.vx = 0; }
      if (inp.P || inp.K || inp.SP || inp.T || inp.X) { this.state = 'idle'; this.drBonus = 4; }
      return false;
    }
    // ドライブリバーサル（ガード中にドライブインパクトボタン・ドライブ2本）
    if (this.state === 'block' && this.grounded && inp.RC && this.hp > 0 && this.spendDrive(2)) { inp.RC = 0; this.startAtk(NM.rev); FX && FX.pop(this, 'ドライブリバーサル'); return true; }
    if (this.free() && this.grounded) {
      if (inp.PRe && !this.burnout && this.drive >= .5) { inp.PRe = 0; this.facing = Math.sign(opp.x - this.x) || f; this.spendDrive(.5); this.state = 'parry'; this.sf = 0; this.vx = 0; return true; }
      if (inp.RC && this.spendDrive(1)) { inp.RC = 0; this.st.di++; this.facing = Math.sign(opp.x - this.x) || f; this.startAtk(NM.di); FX && FX.di(this); return true; }
      if (inp.AS && inp.btn) { const r = AS_ROUTE[(inp.d ? 'd' : '') + inp.btn]; inp.P = inp.K = 0; this.facing = Math.sign(opp.x - this.x) || f; this.startAtk(NM[r[0]], { assist: true }); this.atk.asR = r; this.atk.asI = 0; return true; }
      if (inp.X) { inp.X = 0; if (this.trySA(3)) return true; }
    }
    return false;
  },
  startRush() { this.st.dr++; this.state = 'drush'; this.sf = 0; this.vx = 5.4 * this.facing; FX && FX.rush(this); },
  trySA(lv) {
    if ((this.sa || 0) < lv) return false; this.sa -= lv; this.st.sa++;
    const NM = NORMALS.S, def = lv === 3 ? (this.hp <= 25 ? NM.ca : NM.sa3) : NM['sa' + lv];
    this.startAtk(def, { super: true }); FX && FX.superFlash(this, def.name); return true;
  },
  /* 攻撃中の S 専用処理（オーバードライブ・スーパーアーツキャンセル・ドライブラッシュキャンセル） */
  sfAttack(inp) {
    const a = this.atk, d = a.def;
    if (inp.AS && a.asR && a.contact && inp.btn) { // アシスト：決まった順に自動でつなぐ
      const k = a.asR[a.asI + 1]; inp.P = inp.K = 0;
      if (k && /^sa\d$/.test(k)) return this.trySA(+k[2]);
      const nd = k && (SPECIALS.S[k] ? this.special({ SP: k }) : NORMALS.S[k]);
      if (nd) { const r = a.asR, i = a.asI + 1; this.startAtk(nd, { assist: true }); this.atk.asR = r; this.atk.asI = i; return true; }
    }
    if (d.sp && !d.ex && !d.sa && d.key && a.f <= 6 && (inp.SP === d.key || inp.P) && this.spendDrive(2)) { // オーバードライブ：すぐにもう一度
      const ex = d.exDef || SPECIALS.S[d.key + 'EX']; const ab = !!inp.SPbtn && inp.SP === d.key; inp.SP = inp.P = inp.K = 0; this.startAtk(ex, { assist: ab || a.assist }); this.st.ex++; FX && FX.pop(this, '強化'); return true;
    }
    if (a.contact && inp.X && !d.sa && !d.nocancel) { inp.X = 0; if (this.trySA(3)) return true; }
    if (a.contact && !d.sp && !d.drive && !d.nocancel && inp.PRe && this.spendDrive(3)) { this.atk = null; this.startRush(); return true; } // ドライブラッシュキャンセル
    return false;
  },
});
