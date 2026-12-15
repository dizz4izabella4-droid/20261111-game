/* 見た目の層：画面の文字と図（体力・階・メリケンサック・ロック中の敵の体力・コンボ・案内・地図・開発表示・判定）
   裏の canvas に1回描いてモニターの位置へ写す（ベルトの hud と同じ作り） */
window.DIA = window.DIA || {};
DIA.hud = (function () {
  let cv = null, cx = null, off = null, ox = null, rect = null, w = null, msgs = [], dev = false, boxes = false, fps = 60, fpsN = 0, fpsT = 0, dpr = 1, seen = null, seenDepth = -1, split = null;
  const T = () => DIA.TUNING;
  function init() {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'diaHud'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4'; document.body.appendChild(cv); cx = cv.getContext('2d'); off = document.createElement('canvas'); ox = off.getContext('2d'); }
    cv.style.display = 'block'; msgs = [];
    try { dev = localStorage.getItem('crimeFight.diabloDev') === '1'; boxes = localStorage.getItem('crimeFight.diabloBox') === '1'; } catch (e) { }
  }
  function start(world) { w = world; msgs = []; seen = null; seenDepth = -1; }
  function stop() { if (cv) cv.style.display = 'none'; w = null; }
  function layout(r, sp) { rect = r; split = sp || null; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); off.width = Math.round(r.w * dpr); off.height = Math.round(r.h * dpr); }
  function toggleDev() { dev = !dev; try { localStorage.setItem('crimeFight.diabloDev', dev ? '1' : '0'); } catch (e) { } }
  function toggleBoxes() { boxes = !boxes; try { localStorage.setItem('crimeFight.diabloBox', boxes ? '1' : '0'); } catch (e) { } }
  function say(text, o) { o = o || {}; msgs.push(Object.assign({ text, t: 0, life: o.life || 1.4, size: o.size || 1, col: o.col || '#fff', y: o.y == null ? .36 : o.y }, o)); if (msgs.length > 10) msgs.shift(); }
  const fxName = it => it && it.fx ? DIA.KNUCKLE_FX[it.fx].name : '';
  const kName = it => it.slot ? DIA.gearName(it) : DIA.KNUCKLES[it.tier].name + ' 攻撃+' + it.atk + '%' + (it.fx ? '・' + fxName(it) : '');
  const rc = it => it && it.rar != null ? DIA.RARITY[it.rar].col : '#ffd400';
  let nums = []; // ダメージの数字（床の位置に出して上へ流す）
  // 階に着いたとき：階の名前と、事件の一言
  function floorIntro(d) { say(DIA.floorName(d), { size: 1.05, col: '#fff', life: 2.4, y: .3 }); say(DIA.floorInfo(d).intro, { size: .55, col: '#ccc', life: 3, y: .42 }); const m = w && DIA.FLOOR_MODS[w.fm]; if (m) say(m.name + '：' + m.desc, { size: .7, col: '#ffd400', life: 3, y: .52 }); }
  const fmTag = () => w && w.fm ? '・' + DIA.FLOOR_MODS[w.fm].tag : '';
  function onEvent(e) {
    switch (e.t) {
      case 'room': say('敵だ！', { col: '#ffd400', life: .9 }); break;
      case 'fuse': if (e.n === 0) say('離れろ！ 爆発する', { col: '#ff6040', size: .7, life: .9, y: .42 }); break;
      case 'perfect': say('パーフェクト！ 無傷で片付けた', { col: '#ff6ad5', size: .85, life: 1.5, y: .3 }); break;
      case 'cleared': say('部屋を片付けた', { col: '#9f9', size: .7, life: 1.1 }); break;
      case 'boss': say('BOSS：' + DIA.floorInfo(w.depth).bossName, { size: 1.3, col: '#ff4040', life: 2 }); break;
      case 'bossKO': say(e.name + 'を倒した', { size: 1.1, col: '#ffd400', life: 2.4 }); break;
      case 'solved': say(DIA.CASE.solved, { size: 1.1, col: '#ffd400', life: 4, y: .22 }); say(e.all ? '証拠を全部そろえた！ ボーナス' : 'まだ下がある…', { size: .6, col: '#fff', life: 4, y: .34 }); break;
      case 'clue': say('証拠を見つけた', { col: '#ff9ad5', size: .9, life: 2, y: .3 }); say(e.text, { col: '#fff', size: .55, life: 4, y: .4 }); break;
      case 'clueBoss': say('証拠を突きつけた！ ボスがひるんでいる', { col: '#ff9ad5', size: .6, life: 2.5, y: .48 }); break;
      case 'wall': say('壁！', { col: '#fff', size: .8, life: .5, y: .45 }); break;
      case 'bowl': say('巻き込み！', { col: '#ffb060', size: .75, life: .6, y: .5 }); break;
      case 'challenge': say('挑戦部屋：' + e.s + '秒で全滅させろ', { col: '#ff9a3c', size: .7, life: 2 }); break;
      case 'challengeOK': say('挑戦成功！ ごほうび', { col: '#ffd400', size: .9, life: 2 }); break;
      case 'challengeFail': say('時間切れ…', { col: '#aaa', size: .8, life: 1.6 }); break;
      case 'arena': say('闘技場：' + e.n + '波を勝ち抜け', { col: '#ff9a3c', size: .7, life: 2 }); break;
      case 'wave': say('第' + e.n + '波！', { col: '#ff9a3c', size: 1, life: 1.2 }); break;
      case 'arenaOK': say('闘技場を制した！ ごほうび', { col: '#ffd400', size: .9, life: 2 }); break;
      case 'rest': say('休憩室：体力が戻った', { col: '#7f7', size: .7, life: 1.8 }); break;
      case 'nest': say('モンスターの巣だ！', { col: '#9f6', size: .8, life: 1.8 }); break;
      case 'shrine': say('血の祭壇：殴ると体力を捧げて装備が出る', { col: '#e66', size: .7, life: 2.4 }); break;
      case 'altar': say(e.pay ? '体力 -' + e.pay + ' を捧げた…レア以上の装備が出た！' : '祭壇が崩れた…装備が出た', { col: '#ff6a6a', size: .75, life: 2.2, y: .4 }); break;
      case 'rage': say('ボスが怒った！ 攻撃が激しくなる', { col: '#ff4040', size: 1, life: 1.8, y: .4 }); break;
      case 'mimic': say('ミミックだ！ 箱が襲ってきた', { col: '#ffc040', size: .85, life: 1.6, y: .4 }); break;
      case 'trap': if (e.team === 0) say('トゲ！', { col: '#f66', size: .7, life: .6, y: .5 }); break;
      case 'streak': say(e.n + '連続撃破！', { col: e.n >= 8 ? '#ff6ad5' : e.n >= 5 ? '#ffd400' : '#9f9', size: .7 + Math.min(.5, e.n * .04), life: .9, y: .36 }); break;
      case 'vault': say('証拠保管庫：ガラスケースを割れ', { col: '#5ad8ff', size: .7, life: 1.8 }); break;
      case 'spawn': if (e.elite) say('強敵（' + DIA.ELITE_MODS[e.mod] + '）！', { col: '#ffd060', size: .7, life: .9, y: .2 }); break;
      case 'dmg': nums.push({ x: e.x, z: e.z, v: e.v, crit: e.crit, team: e.team, t: 0, dx: (Math.random() - .5) * .4 }); if (nums.length > 40) nums.shift(); break;
      case 'bag': say('拾った：' + kName(e.it), { pi: e.pi, col: rc(e.it), y: .58, size: .55, life: 1.4 }); break;
      case 'bagFull': say('持ち物が一杯（ポーズ→持ち物）', { pi: e.pi, col: '#f99', y: .58, size: .55, life: 1.6 }); break;
      case 'level': say('LEVEL UP!  Lv' + e.lv, { pi: e.pi, col: '#9cf', y: .22, size: 1.1, life: 1.6 }); break;
      case 'boom': say('連鎖！', { col: '#ff9a3c', y: .46, size: .7, life: .5 }); break;
      case 'second': say('踏ん張った！', { pi: e.pi, col: '#ff9a3c', y: .3, size: .9, life: 1.2 }); break;
      case 'perk': say('強化：' + DIA.PERKS[e.k].name, { pi: e.pi, col: '#ffd400', size: .8, life: 1.6, y: .5 }); break;
      case 'stairs': say('階段が開いた（ボス部屋の真ん中）', { col: '#5ad8ff', y: .5, size: .7, life: 3 }); break;
      case 'descend': say('下の階へ…', { col: '#5ad8ff', size: .9, life: .8 }); break;
      case 'floor': floorIntro(e.depth); break;
      case 'over': say('GAME OVER', { size: 1.6, col: '#f44', life: 99 }); break;
      case 'pick': say('+' + e.heal + ' ' + e.name, { pi: e.pi, col: '#7f7', y: .5, size: .7, life: .9 }); break;
      case 'equip': say('装備：' + kName(e.it) + (e.d ? '  ▲' + e.d : ''), { pi: e.pi, col: rc(e.it), y: .52, size: .65, life: 1.8 }); break;
      case 'weaker': say(kName(e.it) + '（今のほうが強い）', { pi: e.pi, col: '#aaa', y: .56, size: .55, life: 1.4 }); break;
      case 'down': if (w.np > 1) { say('倒れた！ 相方がそばに来ると起きる', { pi: e.pi, col: '#f66', size: .6, life: 3, y: .6 }); say('相方が倒れた！ そばへ', { pi: 1 - e.pi, col: '#f66', size: .7, life: 2.5, y: .6 }); } break;
      case 'toss': say('TOSS!' + (e.n > 1 ? ' ×' + e.n : ''), { col: '#9f9', y: .45, life: .7, size: .9 }); break;
      case 'rescue': say('救出！', { pi: e.pi, col: '#9f9', y: .3, life: 1 }); say('助けてもらった', { pi: 1 - e.pi, col: '#9f9', y: .3, life: 1 }); break;
      case 'share': say('おすそわけ +' + e.heal, { pi: e.pi, col: '#7f7', y: .56, size: .65, life: 1.1 }); break;
      case 'spare': say('予備に持った：' + kName(e.it), { pi: e.pi, col: '#ccc', y: .56, size: .55, life: 1.4 }); break;
      case 'give': say('渡した', { pi: e.pi, col: '#ffd400', y: .52, size: .7, life: 1 }); say('受け取った：' + kName(e.it), { pi: 1 - e.pi, col: rc(e.it), y: .52, size: .65, life: 1.6 }); break;
      case 'uniteReady': say('合体ゲージ満タン：そばで2人とも全方位', { col: '#ffd400', y: .15, size: .55, life: 2.2 }); break;
      case 'unite': say('合体技！！', { col: '#ffd400', y: .3, size: 1.7, life: 1.2 }); break;
      case 'revive': say('復活！', { pi: e.pi, col: '#9f9', life: 1.2 }); break;
      case 'banner': if (e.cls === 'rc' || /投げ|抜け|カウンター/.test(e.text)) say(e.text, { y: .2, life: .7, size: .7, col: e.cls === 'rc' ? '#ff6ad5' : '#fff' }); break;
      case 'allRange': say('全方位！', { col: '#5ad8ff', y: .25, life: .6, size: .8 }); break;
      // 鉄拳らしさ（DESIGN 15章）
      case 'heatReady': say('ヒート OK（ヒート／左P＋右P）', { pi: e.pi, col: '#ff9a3c', y: .16, size: .55, life: 1.6 }); break;
      case 'heatBurst': say('HEAT BURST', { pi: e.pi, col: '#ff7a20', y: .24, size: 1.4, life: 1.1 }); break;
      case 'heatSmash': say('HEAT SMASH', { pi: e.pi, col: '#ffd400', y: .24, size: 1.4, life: 1.1 }); break;
      case 'heatEnd': say('ヒート終了', { pi: e.pi, col: '#aaa', y: .2, size: .55, life: .8 }); break;
      case 'parry': say('PARRY! +' + e.pts + (e.n >= 2 ? '　' + e.n + '連鎖 ×' + e.mul.toFixed(1) : ''), { pi: e.pi, col: '#ffd400', y: .3, size: 1.2 + Math.min(.4, e.n * .06), life: .9 }); break;
      case 'pctr': say('COUNTER ×2 +' + e.pts, { col: '#ff7a20', y: .38, size: 1.1, life: .9 }); break;
      case 'clear': say('CLEAR!', { size: 1.7, col: '#ffd400', life: 3, y: .26 }); say(Math.floor(e.sec / 60) + ':' + String(e.sec % 60).padStart(2, '0') + '　タイムボーナス +' + e.tb, { size: .6, col: '#fff', life: 3, y: .4 }); break;
      case 'chainEnd': say('連鎖おわり（' + e.n + '）', { col: '#aaa', y: .22, size: .55, life: .8 }); break;
      case 'counter': say('COUNTER HIT', { col: '#ff4040', y: .3, size: 1.1, life: .8 }); break;
      case 'splat': say('WALL SPLAT', { col: '#fff', y: .36, size: 1.1, life: .9 }); break;
      case 'screw': say('SCREW!', { col: '#9cf', y: .36, size: 1, life: .7 }); break;
      case 'elec': say('雷神拳', { col: '#7ad8ff', y: .28, size: 1.3, life: .9 }); break;
      case 'pcrush': say('パワークラッシュ', { pi: e.pi, col: '#ffb060', y: .3, size: .7, life: .6 }); break;
      case 'armor': say('ARMOR', { pi: e.pi, col: '#ffb060', y: .4, size: .6, life: .4 }); break;
      case 'tenStep': say(e.n + '連', { pi: e.pi, col: '#ffd400', y: .4, size: .6 + e.n * .05, life: .45 }); break;
      case 'ten': say('10連コンボ！', { pi: e.pi, col: '#ffd400', y: .3, size: 1.4, life: 1.4 }); break;
    }
  }
  /* ---------- 1枚の画面 ---------- */
  let g = null, u = 1;
  const font = (px, b) => g.font = (b ? 'bold ' : '') + Math.round(px * u) + 'px system-ui,sans-serif';
  const text = (s, x, y, col, al) => { g.textAlign = al || 'left'; g.lineWidth = 3 * u; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(s, x, y); g.fillStyle = col || '#fff'; g.fillText(s, x, y); };
  const bar = (x, y, bw, h, k, col) => { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x - u, y - u, bw + 2 * u, h + 2 * u); g.fillStyle = col; g.fillRect(x, y, bw * Math.max(0, Math.min(1, k)), h); };
  const target = p => w.en.find(e => e.id === p.lock && e.alive) || (w.st.boss && w.st.boss.alive && w.st.boss.f.state !== 'ko' ? w.st.boss : null);
  const hpCol = p => p.f.hp / p.hpMax < .3 ? '#f44' : p.f.rage ? '#ff6ad5' : '#ffd400';
  // ダメージの数字と、近くに落ちている装備の名前（遊ぶ画面の上。カメラはその人に合わせてある）
  function drawFloat(p, W, H) {
    for (const n of nums) { const q = DIA.view.project(n.x + n.dx, 1.3 + n.t * 1.4, n.z); if (q[2] > 1) continue; g.globalAlpha = Math.max(0, 1 - n.t / .8);
      font(n.crit ? 11 : n.team === 0 ? 8 : 8, true); text(String(n.v), q[0] * W, q[1] * H, n.crit ? '#ffd400' : n.team === 0 ? '#ff5a5a' : '#fff', 'center'); }
    g.globalAlpha = 1; let k = 0;
    const put = []; font(6, true); const lh = 8 * u; // 重なる名前は上へずらす
    for (const it of w.items) { if (it.kind !== 'gear' || Math.hypot(it.px - p.px, it.pz - p.pz) > 4.5 || k++ > 8) continue; const q = DIA.view.project(it.px, .55, it.pz), nm = DIA.gearName(it), tw = g.measureText(nm).width + 4 * u;
      let x = q[0] * W, y = q[1] * H; for (let n = 0; n < 8 && put.some(r => Math.abs(r[0] - x) < (r[2] + tw) / 2 && Math.abs(r[1] - y) < lh); n++) y -= lh;
      put.push([x, y, tw]); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x - tw / 2, y - u, tw, lh - u); text(nm, x, y, rc(it), 'center'); }
  }
  function tickMsgs(dt) { for (let i = nums.length - 1; i >= 0; i--) { nums[i].t += dt; if (nums[i].t > .8) nums.splice(i, 1); } for (let i = msgs.length - 1; i >= 0; i--) { msgs[i].t += dt; if (msgs[i].t > msgs[i].life) msgs.splice(i, 1); } }
  function drawMsgs(pi, W, H) { for (const m of msgs) { if (m.pi != null && m.pi !== pi) continue; g.globalAlpha = Math.max(0, Math.min(1, (m.life - m.t) / .25, m.t / .08)); font(14 * m.size, true); const tw = g.measureText(m.text).width; if (tw > W * .96) font(14 * m.size * W * .96 / tw, true); text(m.text, W / 2, H * m.y, m.col, 'center'); g.globalAlpha = 1; } }
  function drawEnemy(p, x, y, bw) { const tg = target(p); if (!tg) return; bar(x, y, bw, 2 * u, tg.f.hp / tg.hpMax, DIA.ENEMIES[tg.kind].boss ? '#f44' : tg.elite ? '#ffd060' : '#e0e0e0'); font(6, true); text((tg.elite ? '強敵（' + DIA.ELITE_MODS[tg.mod] + '） ' : '') + (tg.title || DIA.ENEMIES[tg.kind].name) + (tg.bleed > 0 ? '（出血）' : ''), x, y + 3 * u, tg.elite ? '#ffd060' : '#ccc'); }
  // 挑戦部屋の残り時間・闘技場の波
  function drawRoom(p, W, H) { const r = p.room >= 0 && w.dg.rooms[p.room]; if (!r || !r.active) return; font(10, true);
    if (r.special === 'challenge' && r.timer > 0) text('残り ' + Math.ceil(r.timer / 60) + '秒', W / 2, H * .1, r.timer < 600 ? '#f55' : '#ff9a3c', 'center');
    if (r.special === 'arena') text('第' + r.wave + '波 / ' + T().arenaWaves, W / 2, H * .1, '#ff9a3c', 'center'); }
  // 日本語を幅で折り返す
  function wrapText(s, x, y, mw, lh, col) { let line = ''; for (const ch of s) { if (g.measureText(line + ch).width > mw && line) { text(line, x, y, col, 'center'); y += lh; line = ch; } else line += ch; } if (line) text(line, x, y, col, 'center'); }
  // 階ごとの強化を選ぶ画面
  function drawChoose(pi, W, H) {
    const c = w.st.choose; if (!c) return; const p = w.pl[pi], mine = c.pick[pi];
    g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, 0, W, H);
    font(12, true); text(mine >= 0 ? '相方が選ぶのを待っています' : '強化をひとつ選ぶ', W / 2, H * .06, '#ffd400', 'center');
    const n = c.opts.length, gap = W * .025, cw = (W * .94 - gap * (n - 1)) / n, x0 = W * .03, y0 = H * .2, ch = H * .66;
    c.opts.forEach((k, j) => { const P = DIA.PERKS[k], x = x0 + j * (cw + gap), sel = mine === j;
      g.fillStyle = sel ? 'rgba(255,212,0,.35)' : 'rgba(36,36,46,.95)'; g.fillRect(x, y0, cw, ch); g.strokeStyle = sel ? '#ffd400' : '#777'; g.lineWidth = 1.5 * u; g.strokeRect(x, y0, cw, ch);
      font(10, true); text(['左P', '右P', '左K'][j], x + cw / 2, y0 + 5 * u, '#ffe08a', 'center');
      font(11, true); wrapText(P.name, x + cw / 2, y0 + 24 * u, cw - 6 * u, 13 * u, '#fff');
      font(8); wrapText(P.desc, x + cw / 2, y0 + 58 * u, cw - 6 * u, 11 * u, '#ccc');
      if (p.pk[k]) { font(8, true); text(P.once ? '習得済み（全回復）' : '所持 ×' + p.pk[k], x + cw / 2, y0 + ch - 14 * u, '#9f9', 'center'); } });
  }
  function drawCombo(p, W, H) { const ce = w.en.find(e => e.id === (w.np > 1 ? p.lock : w.combo.ent)); if (ce && ce.alive && ce.f.combo > 1) { font(16, true); text(ce.f.combo + ' HIT', W - 6 * u, H * .3, '#ffd400', 'right'); } }
  function paint(dt) {
    const W = off.width, H = off.height, p = w.pl[0]; g = ox; u = H / 216;
    g.clearRect(0, 0, W, H); g.textBaseline = 'top'; g.lineJoin = 'round';
    const bw = W * .4, x = 6 * u, y = 5 * u;
    bar(x, y, bw * Math.min(1.5, p.hpMax / T().hpMax), 3 * u, p.f.hp / p.hpMax, hpCol(p));
    bar(x, y + 3.6 * u, bw, 1 * u, p.xp / DIA.world.xpNeed(p.lv), '#6aa8ff'); bar(x + bw * .62, y + 5.2 * u, bw * .38, 1.4 * u, p.rage / DIA.sim.allCost(p), p.rage >= DIA.sim.allCost(p) ? '#5ad8ff' : '#2a7a96');
    bar(x + bw * .62, y + 7 * u, bw * .38, 1.4 * u, p.heatT > 0 ? p.heatT / T().heatF : p.heat / T().heatMax, p.heatT > 0 ? ((w.frame >> 2) & 1 ? '#fff' : '#ff7a20') : p.heat >= T().heatMax ? '#ff9a3c' : '#7a4a20'); // ヒート
    font(7, true); text('Lv' + p.lv + '　地下' + w.depth + '階' + fmTag() + (w.score.clues ? '　証拠' + w.score.clues : ''), x, y + 5 * u, '#ddd');
    drawEnemy(p, x, 25 * u, bw); drawCombo(p, W, H);
    font(7, true); text(String(w.score.pts).padStart(7, '0'), W / 2, 4 * u, '#fff', 'center');
    if (w.chain > 0) { const m = 1 + Math.max(0, Math.min(w.chain, T().chainMax) - 1) * T().chainStep; font(6, true); text('PARRY ×' + m.toFixed(1) + '　' + w.chain + '連鎖', W / 2, 11.5 * u, (w.frame >> 3) & 1 && w.chainT < 180 ? '#f66' : '#ffd400', 'center'); } // 連鎖中の倍率（残り3秒で赤く点滅）
    mapMark(); const s = mapScale(54 * u); minimap(g, W - w.dg.W * s - 5 * u, 14 * u, s, 0);
    drawFloat(p, W, H); drawRoom(p, W, H); tickMsgs(dt); drawMsgs(0, W, H); drawChoose(0, W, H);
    if (boxes) drawBoxes(g, W, H, u, 0);
    if (boxes || dev) frameMeter(g, W, H, u, p);
    if (dev) devText(H);
  }
  function devText(H) { const p = w.pl[0]; font(6); g.textAlign = 'left'; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, H * .2, 140 * u, 20 * u);
    g.fillStyle = '#9f9'; g.fillText(fps.toFixed(0) + 'fps  敵 ' + w.en.filter(e => e.alive).length + '  破片 ' + BELT.shards.count + '  音 ' + BELT.sound.voices, 3 * u, H * .2 + u);
    g.fillText('F' + w.frame + '  部屋 ' + w.st.room + '  ' + p.f.state + '  hash ' + (w.hashes[w.hashes.length - 1] || '-'), 3 * u, H * .2 + 9 * u); }
  /* ---------- 2人：1P の持ち場（下半分）の座標で描き、2P は画面ごと180度回して同じ座標に描く ---------- */
  function paintSplit(dt) {
    const L = split, v = L.view, sd = L.side;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); g = cx; mapMark(); tickMsgs(dt);
    w.pl.forEach((p, i) => {
      g.setTransform(i ? -dpr : dpr, 0, 0, i ? -dpr : dpr, i ? L.W * dpr : 0, i ? L.H * dpr : 0); g.textBaseline = 'top'; g.lineJoin = 'round';
      // 遊ぶ画面の上
      g.save(); g.translate(v.x, v.y); g.beginPath(); g.rect(0, 0, v.w, v.h); g.clip(); u = v.h / 216;
      DIA.view.aim(i); if (boxes) drawBoxes(g, v.w, v.h, u, i); if (boxes || dev) frameMeter(g, v.w, v.h, u, p);
      drawEnemy(p, 6 * u, 6 * u, v.w * .42); drawCombo(p, v.w, v.h); drawFloat(p, v.w, v.h); drawRoom(p, v.w, v.h); drawMsgs(i, v.w, v.h); drawChoose(i, v.w, v.h); if (dev && !i) devText(v.h);
      g.restore();
      g.strokeStyle = i ? '#5ad8ff' : '#ffd400'; g.lineWidth = 1.5; g.strokeRect(v.x + .5, v.y + .5, v.w - 1, v.h - 1);
      // 横の欄：体力・装備・階・得点・地図・相方
      g.save(); g.translate(sd.x, sd.y); u = 1; const sw = sd.w - 8; let y = 6;
      font(11, true); text((i ? '2P' : '1P') + '  ' + Math.max(0, Math.ceil(p.f.hp)), 4, y, i ? '#5ad8ff' : '#ffd400'); y += 15;
      bar(4, y, sw, 8, p.f.hp / p.hpMax, hpCol(p)); y += 15;
      font(10, true); text('Lv' + p.lv, 4, y, '#9cf'); bar(4, y + 12, sw, 3, p.xp / DIA.world.xpNeed(p.lv), '#6aa8ff'); y += 18; text('全方位', 4, y, p.rage >= DIA.sim.allCost(p) ? '#5ad8ff' : '#777'); bar(4, y + 12, sw, 4, p.rage / DIA.sim.allCost(p), p.rage >= DIA.sim.allCost(p) ? '#5ad8ff' : '#2a7a96'); y += 19;
      text(p.heatT > 0 ? 'ヒート中' : 'ヒート', 4, y, p.heatT > 0 || p.heat >= T().heatMax ? '#ff9a3c' : '#777'); bar(4, y + 12, sw, 4, p.heatT > 0 ? p.heatT / T().heatF : p.heat / T().heatMax, p.heatT > 0 ? '#ff7a20' : p.heat >= T().heatMax ? '#ff9a3c' : '#7a4a20'); y += 19;
      text(p.equip ? DIA.gearName(p.equip).slice(0, 8) : '素手', 4, y, rc(p.equip)); y += 13; text('持ち物 ' + p.bag.length + '/' + T().bagMax, 4, y, p.bag.length >= T().bagMax ? '#f99' : '#999'); y += 15;
      text('合体' + (w.team >= 100 ? ' OK!' : ''), 4, y, w.team >= 100 ? '#ffd400' : '#ccc'); bar(4, y + 12, sw, 5, w.team / 100, w.team >= 100 && (w.frame >> 3 & 1) ? '#fff' : '#ff9a3c'); y += 21;
      if (w.together) { text('背中合わせ', 4, y, '#9f9'); } y += 12;
      text('地下' + w.depth + '階' + fmTag() + (w.score.clues ? ' 証拠' + w.score.clues : ''), 4, y, '#ccc'); y += 13; text(String(w.score.pts).padStart(7, '0') + (w.chain > 0 ? '　×' + (1 + Math.max(0, Math.min(w.chain, T().chainMax) - 1) * T().chainStep).toFixed(1) : ''), 4, y, w.chain > 0 ? '#ffd400' : '#fff'); y += 17;
      const s = mapScale(Math.max(36, Math.min(sw, sd.h - y - 28))); minimap(g, 4, y, s, i); y += w.dg.H * s + 6;
      const q = w.pl[1 - i]; font(9, true); text(q.down ? '相方ダウン ' + Math.round(q.rv / T().reviveF * 100) + '%' : '相方', 4, y, q.down ? '#f66' : '#999'); bar(4, y + 12, sw, 4, q.f.hp / q.hpMax, i ? '#ffd400' : '#5ad8ff');
      g.restore();
    });
    DIA.view.aim(0); g.setTransform(1, 0, 0, 1, 0, 0);
  }
  // 地図：近くを通ったマスだけ（2人で通った所を共有）
  function mapMark() {
    const D = w.dg, t = T().tile;
    if (!seen || seenDepth !== w.depth) { seen = new Uint8Array(D.W * D.H); seenDepth = w.depth; }
    for (const p of w.pl) { const pi = Math.floor(p.px / t), pj = Math.floor(p.pz / t), ri = D.roomAt[pj * D.W + pi];
      for (let j = pj - 3; j <= pj + 3; j++) for (let i = pi - 3; i <= pi + 3; i++) if (i >= 0 && j >= 0 && i < D.W && j < D.H) seen[j * D.W + i] = 1;
      if (ri >= 0) { const r = D.rooms[ri]; for (let j = r.y0 - 1; j <= r.y0 + r.h; j++) for (let i = r.x0 - 1; i <= r.x0 + r.w; i++) if (i >= 0 && j >= 0 && i < D.W && j < D.H) seen[j * D.W + i] = 1; } }
  }
  const mapScale = size => Math.max(1, Math.floor(size / Math.max(w.dg.W, w.dg.H) * 2) / 2);
  function minimap(g, x0, y0, s, me) {
    const D = w.dg, t = T().tile;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x0 - 2, y0 - 2, D.W * s + 4, D.H * s + 4);
    for (let j = 0; j < D.H; j++) for (let i = 0; i < D.W; i++) { const k = j * D.W + i; if (!seen[k] || D.tiles[k]) continue; const r = D.roomAt[k]; g.fillStyle = r >= 0 && D.rooms[r].boss ? 'rgba(220,80,80,.75)' : 'rgba(200,200,190,.6)'; g.fillRect(x0 + i * s, y0 + j * s, s, s); }
    if (D.stairs && D.stairs.open) { g.fillStyle = '#5ad8ff'; g.fillRect(x0 + D.stairs.px / t * s - s, y0 + D.stairs.pz / t * s - s, s * 2, s * 2); }
    for (const e of w.en) if (e.alive && e.f.state !== 'ko' && seen[Math.floor(e.pz / t) * D.W + Math.floor(e.px / t)]) { g.fillStyle = '#f55'; g.fillRect(x0 + e.px / t * s - 1, y0 + e.pz / t * s - 1, 2, 2); }
    for (const p of w.pl) { const r = p.pi === me ? 2.5 : 1.5; g.fillStyle = p.pi ? '#5ad8ff' : '#ffd400'; g.fillRect(x0 + p.px / t * s - r, y0 + p.pz / t * s - r, r * 2, r * 2); }
  }
  // 判定：やられ判定の円と、出ている攻撃の届く範囲（床の上）
  function drawBoxes(g, W, H, u, pi) {
    const P = (x, z) => { const q = DIA.view.project(x, .05, z); return [q[0] * W, q[1] * H]; };
    const poly = (pts, col, fill) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.strokeStyle = col; g.lineWidth = Math.max(1, u * .6); g.stroke(); if (fill) { g.fillStyle = fill; g.fill(); } };
    const circ = (x, z, r) => Array.from({ length: 16 }, (_, i) => [x + Math.cos(i / 16 * 6.283) * r, z + Math.sin(i / 16 * 6.283) * r]);
    for (const e of w.pl.concat(w.en)) { if (!e.alive || e.gone) continue; poly(circ(e.px, e.pz, T().hurtR * (e.scale || 1)), e.team === 0 ? '#4af' : '#6f6');
      const a = e.f.atk; if (!a || !a.def.hits) continue;
      for (const h of a.def.hits) { if (!(a.f >= h.st && a.f < h.st + h.act)) continue; const sc = e.scale || 1, reach = ((h.reach != null ? h.reach : .8) + .18 + T().reachAdj) * sc, c = Math.cos(e.ang), s = Math.sin(e.ang);
        const L = (f, sd) => [e.px + c * f - s * sd, e.pz + s * f + c * sd];
        if (h.arc) { const n = 12, half = Math.min(Math.PI, h.arc / 2 * Math.PI / 180), pts = h.arc >= 360 ? [] : [[e.px, e.pz]]; for (let i = 0; i <= n; i++) { const t = -half + 2 * half * i / n; pts.push([e.px + Math.cos(e.ang + t) * reach, e.pz + Math.sin(e.ang + t) * reach]); } poly(pts, '#f33', 'rgba(255,40,40,.25)'); }
        else { const wd = T().defaultWidth * sc; poly([L(-.1, -wd), L(reach, -wd), L(reach, wd), L(-.1, wd)], '#f33', 'rgba(255,40,40,.25)'); } } }
  }
  function frameMeter(g, W, H, u, p) {
    const a = p && p.f.atk; if (!a) return; const d = a.def, n = Math.min(60, d.total || 0); if (!n) return;
    const cw = Math.min(4 * u, (W * .7) / n), x0 = (W - cw * n) / 2, y = H - 40 * u;
    for (let i = 0; i < n; i++) { const fr = i + 1; let col = '#2f6dd8'; for (const h of d.hits) { if (fr <= h.st) { col = '#2fbf5a'; break; } if (fr <= h.st + h.act) { col = '#e83434'; break; } }
      g.fillStyle = col; g.fillRect(x0 + i * cw, y, cw - Math.max(1, u * .3), 4 * u); if (fr === a.f) { g.fillStyle = '#fff'; g.fillRect(x0 + i * cw, y - 2 * u, cw, 1.5 * u); } }
    const h0 = d.hits[0]; g.font = Math.round(5 * u) + 'px monospace'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(d.name + (h0 ? ' ' + (h0.st + 1) + 'F/' + h0.act + '/' + (d.total - h0.st - h0.act) : ''), x0, y - 8 * u);
  }
  function draw(dt) {
    if (!w || !cv || !rect) return; fpsN++; fpsT += dt; if (fpsT >= .5) { fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
    if (split) { paintSplit(dt); return; }
    paint(dt); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
    cx.drawImage(off, rect.x * dpr, rect.y * dpr, rect.w * dpr, rect.h * dpr);
  }
  return { init, start, stop, layout, draw, onEvent, say, floorIntro, toggleDev, toggleBoxes, get dev() { return dev; }, get boxes() { return boxes; }, get fps() { return fps; } };
})();
