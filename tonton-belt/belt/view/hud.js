/* 見た目の層：画面の文字と図（体力・コンボ・TOSS・GO→・案内・開発表示・判定の箱・フレーム表示）
   1枚の画面ぶんを裏の canvas に1回だけ描き、モニターごとに写す（2P 側は180度回して写す＝対戦台方式） */
window.BELT = window.BELT || {};
BELT.hud = (function () {
  let hinted = {}, cv = null, cx = null, off = null, ox = null, rects = [], w = null, msgs = [], pops = [], praise = 0, card = null, dev = false, boxes = false, fps = 60, fpsN = 0, fpsT = 0, dpr = 1;
  const T = () => BELT.TUNING;
  function init() {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'beltHud'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4'; document.body.appendChild(cv); cx = cv.getContext('2d'); off = document.createElement('canvas'); ox = off.getContext('2d'); }
    cv.style.display = 'block'; msgs = [];
    try { dev = localStorage.getItem('crimeFight.beltDev') === '1'; boxes = localStorage.getItem('crimeFight.beltBox') === '1'; } catch (e) { }
  }
  function start(world) { w = world; msgs = []; pops = []; praise = 0; card = null; hinted = {}; }
  // 始めに数秒だけ出す遊び方。lines：[見出し, 説明] の並び。ポーズ中は時間が進まない
  function howto(lines) { card = { lines, t: 0, life: 7 }; }
  function paintCard(g, W, H, u, dt) {
    card.t += dt; if (card.t > card.life) { card = null; return; }
    const a = Math.min(1, (card.life - card.t) / .4, card.t / .15), bw = W * .88, lh = 17 * u, bh = lh * card.lines.length + 8 * u, x = (W - bw) / 2, y = H - bh - 12 * u;
    g.globalAlpha = a * .78; g.fillStyle = '#0a0806'; g.fillRect(x, y, bw, bh); g.globalAlpha = a;
    g.textBaseline = 'middle'; g.textAlign = 'left';
    card.lines.forEach((l, i) => { const cy = y + 4 * u + lh * (i + .5);
      g.font = 'bold ' + Math.round(8 * u) + 'px system-ui,sans-serif'; g.fillStyle = '#ffd400'; g.fillText(l[0], x + 8 * u, cy, bw * .22);
      g.font = Math.round(8 * u) + 'px system-ui,sans-serif'; g.fillStyle = '#fff'; g.fillText(l[1], x + bw * .27, cy, bw * .71); });
    g.globalAlpha = 1; g.textBaseline = 'top';
  }
  function stop() { if (cv) cv.style.display = 'none'; w = null; }
  // モニターの位置（CSS px）。rot：180度回して写す
  function layout(list) { rects = list; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); const r = list[0]; off.width = Math.round(r.w * dpr); off.height = Math.round(r.h * dpr); }
  function toggleDev() { dev = !dev; try { localStorage.setItem('crimeFight.beltDev', dev ? '1' : '0'); } catch (e) { } }
  function toggleBoxes() { boxes = !boxes; try { localStorage.setItem('crimeFight.beltBox', boxes ? '1' : '0'); } catch (e) { } }
  function say(text, o) { o = o || {}; msgs.push(Object.assign({ text, t: -(o.delay || 0), life: o.life || 1.4, size: o.size || 1, col: o.col || '#fff', y: o.y == null ? .38 : o.y }, o)); if (msgs.length > 8) msgs.shift(); }
  // 画面全体を一瞬染める（RC・一撃必殺・WALL BREAK）
  let fl = null; function flash(col, life) { fl = { col, t: 0, life: life || .3 }; }
  // カットイン：斜めの帯に技の名前（覚醒必殺技・一撃必殺・合体技・ボスの覚醒）
  let ci = null; function cutin(text, sub, col, life) { ci = { text, sub, col: col || '#ffd400', t: 0, life: life || 1.0 }; }
  const qe = () => BELT.view.qualityEff; // 画質（低は今までの見た目なので、新しい演出は標準以上だけ）
  const tlast = [0, 0];
  function onEvent(e) {
    switch (e.t) {
      case 'lock': say('敵が来る！', { col: '#ffd400' }); break;
      case 'boss': say('BOSS', { size: 1.8, col: '#ff4040', life: 2 }); break;
      case 'go': break; // GO→ は状態（goT）から描く
      case 'sp': say(e.name, { y: .2, life: .8, size: .75, col: '#ffb24a' }); if (e.k === 'tr' && qe() >= 1) { cutin('タイランレイブ', 'TYRANT RAVE', '#ff5a4a', .6); flash('255,90,74', .3); } break; // 必殺技の名前（5連打の大技はカットインも）
      case 'toss': say(e.cross ? 'ライン越しTOSS！' : 'TOSS！', { col: '#5ad8ff', y: .55, life: .9 }); break;
      case 'grabEnd': say(e.how === 'help' ? '助けた！' : '振りほどいた！', { col: '#7f7', y: .5, life: .9 }); break;
      case 'relay': msgs = msgs.filter(m => !m.relay); say('リレー ×' + e.n + '　+' + e.pts + (e.heal ? '　体力回復' : ''), { col: e.heal ? '#7fffb0' : '#5ad8ff', y: .46, life: 1, size: .8, relay: true }); break;
      case 'syncWait': say((e.pi + 1) + 'P が合体技の構え！ もう1人も必殺', { col: '#ffe06a', y: .3, life: .6, size: .75 }); break;
      case 'rage': cutin((BELT.ENEMIES[(w.en.find(x => x.id === e.id) || {}).kind] || {}).name || 'ボス', '覚醒', '#ff3a3a'); say('ボスが怒った！ 地ならしは跳んでよけろ', { col: '#ff5a4a', y: .24, life: 2.4, size: .85 }); break;
      case 'dmg': pops.push({ x: e.x, y: e.y, z: e.z, v: e.v, pl: e.pl, t: 0 }); if (pops.length > 24) pops.shift(); break;
      case 'comboEnd': say(e.n + ' HIT ボーナス +' + e.pts, { col: '#ffd400', y: .5, life: 1.2, size: .8 }); break;
      case 'secBonus': say('区切りクリア　タイム +' + e.time + (e.nohit ? '　ノーダメージ +' + e.nohit : ''), { col: '#7fffb0', y: .52, life: 2, size: .7 }); break;
      case 'cont': msgs = []; say('CONTINUE（' + e.n + '回目）', { col: '#ffd400', size: 1.3, life: 1.6 }); break;
      case 'spawn': { const D = BELT.ENEMIES[e.kind]; if (D.boss) say(D.title || D.name, { col: '#ff8a7a', y: .3, life: 2.4, size: 1 }); else if (D.hint && !hinted[e.kind]) { hinted[e.kind] = Object.keys(hinted).length + 1; say(D.hint, { col: '#9fe6ff', y: .6 + .07 * (hinted[e.kind] - 1), life: 2.6, size: .7 }); } break; }
      case 'blastHit': if (e.chain >= 2) { msgs = msgs.filter(m => !m.chain); say('連鎖 ×' + e.chain, { col: '#ff8a2a', y: .56, life: 1, size: .8, chain: true }); } if (e.n >= 2 || e.ko) say('BLAST ×' + e.n + (e.ko ? '　K.O. +' + e.ko * BELT.TUNING.haz.bonusKO : ''), { col: '#ffb02a', y: .46, life: 1.3, size: .9 }); break;
      case 'guardBreak': say('GUARD BREAK', { col: '#9fe6ff', y: .5, life: .9, size: .8 }); break;
      case 'riderWarn': if (e.hint && !hinted['r:' + e.hint]) { hinted['r:' + e.hint] = Object.keys(hinted).length + 1; say(e.hint, { col: '#ffd400', y: .6 + .07 * (hinted['r:' + e.hint] - 1), life: 2.4, size: .75 }); } break;
      case 'revive': say('復活！', { col: '#7f7', y: .5 }); break;
      case 'down': say('仲間を起こせ：近くでしゃがむ', { col: '#fc6', y: .62, life: 2.4, size: .7 }); break;
      case 'clear': if (e.perfect) say('PERFECT', { size: 1.6, col: '#7fffb0', life: 1.6, y: .45, delay: .4 }); say('SLASH!', { size: 2.2, col: '#ff3a3a', life: 1.6, y: .3 }); say('STAGE CLEAR', { size: 1.6, col: '#ffd400', life: 99, delay: 1 }); break;
      case 'rc': say('ROMAN CANCEL', { col: '#ff6ad5', y: .22, life: .7, size: .9 }); flash('255,60,120', .25); break;
      case 'counter': say(e.mortal ? 'MORTAL COUNTER' : 'COUNTER', { col: '#ff3a3a', y: .19, life: e.mortal ? 1.2 : .7, size: e.mortal ? 1.5 : 1.2 }); if (e.mortal) flash('255,40,40', .3); break;
      case 'wallStick': say('WALL STICK', { col: '#fff', y: .23, life: .8, size: .8 }); break;
      case 'wallBreak': msgs = msgs.filter(m => m.life > 50); say('WALL BREAK!!', { col: '#fff', y: .28, life: 1.6, size: 1.8 }); say('POSITIVE BONUS　攻撃力アップ', { col: '#7fffb0', y: .42, life: 2, size: .7, delay: .6 }); flash('255,255,255', .35); break;
      case 'ikStart': cutin('一撃必殺', 'INSTANT KILL', '#ff3a3a'); flash('0,0,0', .7); break;
      case 'super': if (e.team === 0) cutin(e.text, '覚醒必殺技', '#ffd400'); flash('255,220,80', .3); break;
      case 'team': cutin('合体技', 'TAG TEAM SUPER', '#ffe06a'); break;
      case 'deadAngle': say('DEAD ANGLE ATTACK', { col: '#fff', y: .24, life: .8, size: .9 }); break;
      case 'fd': break;
      case 'danger': say('DANGER TIME', { col: '#ff2020', y: .3, life: 2, size: 1.8 }); say('お互いのダメージが上がる・カウンターが MORTAL COUNTER に', { col: '#ffb0a0', y: .42, life: 2.2, size: .6, delay: .4 }); flash('255,0,0', .5); break;
      case 'negative': say('NEGATIVE PENALTY', { col: '#7a8aff', y: .24, life: 1.2, size: .9 }); break;
      case 'allRange': say('PSYCH BURST', { col: '#5ad8ff', y: .25, life: .7, size: 1.1 }); flash('90,216,255', .25); break;
      case 'ik': if (e.hit) { say(e.kill ? 'DESTROYED' : '一撃！', { col: '#ff2020', y: .34, life: 2, size: 2.2 }); flash('255,0,0', .45); } else say('外れ…', { col: '#aaa', y: .34, life: 1, size: 1 }); break;
      case 'over': say('GAME OVER', { size: 1.6, col: '#f44', life: 99 }); break;
      case 'banner': if (e.cls === 'ct') break; if (e.cls === 'rc' || /投げ|抜け|カウンター/.test(e.text)) say(e.text, { y: .2, life: .7, size: .7, col: e.cls === 'rc' ? '#ff6ad5' : '#fff' }); break;
      case 'pick': { const D = BELT.ITEMS[e.kind]; if (D.kind === 'heavy') say(D.name + '！ 攻撃を続けて3段・必殺で大回転・↓＋攻撃で投げる', { col: '#ffd400', y: .62, life: 2.6, size: .6 }); if (e.heal) say('+' + e.heal + ' ' + D.name, { col: '#7f7', y: .5, life: .8, size: .7 }); else if (e.pts) say('+' + e.pts + ' ' + D.name, { col: '#ffd400', y: .5, life: .8, size: .7 }); break; }
    }
  }
  /* ---------- 1枚の画面を描く ---------- */
  function paint(dt) {
    const W = off.width, H = off.height, g = ox, u = H / 216; // u：内部 384×216 の 1 ドットぶん
    g.clearRect(0, 0, W, H); g.textBaseline = 'top'; g.lineJoin = 'round';
    const font = (px, b) => g.font = (b ? 'bold ' : '') + Math.round(px * u) + 'px system-ui,sans-serif';
    const text = (s, x, y, col, al) => { g.textAlign = al || 'left'; g.lineWidth = 3 * u; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(s, x, y); g.fillStyle = col || '#fff'; g.fillText(s, x, y); };
    // 体力（細い）
    w.pl.forEach((p, i) => {
      const bw = W * .36, x = i === 0 ? 6 * u : W - 6 * u - bw, y = 5 * u, k = Math.max(0, p.f.hp) / 100;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x - u, y - u, bw + 2 * u, 5 * u);
      g.fillStyle = p.down ? '#844' : k < .3 ? '#f44' : i === 0 ? '#ffd400' : '#5ad8ff'; g.fillRect(i === 0 ? x : x + bw * (1 - k), y, bw * k, 3 * u);
      font(7, true); text((i === 0 ? '1P' : w.cpu ? 'CPU' : '2P') + (p.hold ? '　' + BELT.ITEMS[p.hold.kind].name + (BELT.ITEMS[p.hold.kind].dur > 1 && !BELT.ITEMS[p.hold.kind].unbreak ? '×' + p.hold.dur : '') + (p.hold.ammo ? ' 弾' + p.hold.ammo : '') : ''), i === 0 ? x : x + bw, y + 5 * u, '#ddd', i === 0 ? 'left' : 'right');
      { const tn = Math.max(0, Math.min(100, p.f.tension)), tw = bw * .62, tx = i === 0 ? x : x + bw - tw, ty = y + 14 * u; // テンションゲージ
        g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(tx - u, ty - u, tw + 2 * u, 4 * u);
        g.fillStyle = tn >= 100 ? ((w.frame >> 3) & 1 ? '#ffd400' : '#ff6a3a') : tn >= 50 ? '#ff6ad5' : '#7a6a9a'; g.fillRect(i === 0 ? tx : tx + tw * (1 - tn / 100), ty, tw * tn / 100, 2 * u);
        g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(tx + tw / 2 - u * .3, ty - u, u * .6, 4 * u);
        font(5, true); text(tn >= 100 ? 'TENSION MAX　必殺＋RC＝一撃必殺' : tn >= 50 ? 'TENSION ' + Math.floor(tn) + '　RC OK' : 'TENSION ' + Math.floor(tn), i === 0 ? tx : tx + tw, ty + 3 * u, tn >= 50 ? '#ffb0e0' : '#aaa', i === 0 ? 'left' : 'right'); }
      if (p.down) { const k2 = p.revive / T().reviveF; g.fillStyle = '#333'; g.fillRect(x, y + 15 * u, bw * .5, 2 * u); g.fillStyle = '#7f7'; g.fillRect(x, y + 15 * u, bw * .5 * k2, 2 * u); }
    });
    // 敵の体力（ボス、または最後に殴った敵）
    const tg = w.st.boss && w.st.boss.alive ? w.st.boss : w.en.find(e => e.id === w.coop.ent && e.alive);
    if (tg) { const bw = W * .36, x = 6 * u, y = 24 * u, k = Math.max(0, tg.f.hp) / tg.hpMax; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x - u, y - u, bw + 2 * u, 4 * u); g.fillStyle = tg.boss ? '#f44' : '#e0e0e0'; g.fillRect(x, y, bw * k, 2 * u); font(6, true); text(BELT.ENEMIES[tg.kind].name, x, y + 3 * u, '#ccc'); }
    // コンボ（2人で1つ）
    const ce = w.en.find(e => e.id === w.coop.ent), combo = ce && ce.alive && ce.f.combo > 1 ? ce.f.combo : 0;
    { const th = [10, 20, 30, 50].filter(x => combo >= x).pop() || 0; // コンボのほめ言葉
      if (th > praise && qe() >= 1) flash(th >= 30 ? '255,106,213' : '255,214,0', .12 + th / 250); // コンボの節目：画面が一瞬光る
      if (th > praise) say({ 10: 'GOOD!', 20: 'GREAT!!', 30: 'EXCELLENT!!', 50: 'UNBELIEVABLE!!!' }[th], { col: th >= 30 ? '#ff6ad5' : '#ffd400', y: .16, life: 1, size: .9 }); praise = combo ? Math.max(praise, th) : 0; }
    if (combo) { font(16, true); text(combo + ' HIT', W - 8 * u, 26 * u, '#ffd400', 'right'); font(7, true); text(Math.round(ce.f.comboDmg || 0) + ' DMG', W - 8 * u, 43 * u, '#fff', 'right'); if (w.coop.tossT > 0) { font(9, true); text('TOSS', W - 8 * u, 52 * u, (w.coop.tossT >> 2) & 1 ? '#5ad8ff' : '#fff', 'right'); } }
    // 掴まれている：残り時間と、することの案内
    w.pl.forEach((p, i) => {
      const e = p.held >= 0 && w.en.find(x => x.id === p.held); if (!e || !e.grab) return;
      const G = T().grab, y = H * (.2 + i * .14), bw = W * .4, alone = !w.pl.some(q => q !== p && q.alive && !q.down);
      font(11, true); text((i === 1 && w.cpu ? 'CPU' : (i + 1) + 'P') + ' 掴まれた！' + (i === 1 && w.cpu ? '' : ' 連打！'), W / 2, y, (w.frame >> 3) & 1 ? '#ff5a5a' : '#fff', 'center');
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect((W - bw) / 2 - u, y + 14 * u, bw + 2 * u, 5 * u);
      g.fillStyle = '#ff8a3a'; g.fillRect((W - bw) / 2, y + 15 * u, bw * Math.max(0, Math.min(1, e.grab.t / G.holdF)), 3 * u);
      font(7, true); text(alone ? '振りほどくまで あと' + Math.max(0, G.escapePresses - e.grab.presses) + '回' : '相方：掴んだ敵を殴れ！', W / 2, y + 21 * u, '#ffd400', 'center');
    });
    // ダメージの数字（敵は白、味方は赤）
    for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.t += dt; if (q.t > .8) { pops.splice(i, 1); continue; }
      const pp = BELT.view.project(q.x, q.y + q.t * .6, q.z); g.globalAlpha = Math.min(1, (.8 - q.t) / .25); font(q.v >= 15 ? 11 : 8, true); text(String(q.v), pp[0] * W, pp[1] * H, q.pl ? '#ff6a5a' : '#fff', 'center'); g.globalAlpha = 1; }
    // ピンチ：画面の縁が赤く脈打つ
    if (w.pl.some(p => p.alive && !p.down && p.f.hp > 0 && p.f.hp <= T().pinch.hp)) { const k = .25 + .2 * Math.sin(w.frame * .2), gr = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .7);
      gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, 'rgba(255,20,20,' + k.toFixed(2) + ')'); g.fillStyle = gr; g.fillRect(0, 0, W, H); font(7, true); text('ピンチ！ 攻撃力アップ', W / 2, 14 * u, '#ff8a7a', 'center'); }
    if (w.posT > 0) { font(6, true); text('POSITIVE BONUS ' + Math.ceil(w.posT / 60), W / 2, 12 * u, (w.frame >> 3) & 1 ? '#7fffb0' : '#fff', 'center'); }
    // DANGER TIME：赤い縁と残り時間
    if (w.dangerT > 0) { const k = .3 + .2 * Math.sin(w.frame * .3), gr = g.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .7); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, 'rgba(200,0,0,' + k.toFixed(2) + ')'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      font(9, true); text('DANGER TIME ' + Math.ceil(w.dangerT / 60), W / 2, H - 16 * u, (w.frame >> 3) & 1 ? '#ff3a3a' : '#fff', 'center'); }
    // テンションが50・100に届いた知らせ
    w.pl.forEach((p, i) => { const tn = p.f.tension, lt = tlast[i] || 0; if (lt < 50 && tn >= 50 && tn < 100) say((i ? '2P' : '1P') + ' TENSION 50%', { col: '#ff6ad5', y: .66, life: .8, size: .55 }); if (lt < 100 && tn >= 100) say((i ? '2P' : '1P') + ' TENSION MAX!', { col: '#ffd400', y: .66, life: 1, size: .65 }); tlast[i] = tn; });
    // カットイン
    if (ci) { ci.t += dt; if (ci.t > ci.life) ci = null; else { const k = Math.min(1, ci.t / .12, (ci.life - ci.t) / .2), bh = H * .2, cy = H * .45;
      g.globalAlpha = .55 * k; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalAlpha = k;
      g.save(); g.translate(W / 2, cy); g.rotate(-.12); g.fillStyle = ci.col; g.fillRect(-W, -bh / 2, W * 2, bh); g.fillStyle = '#111'; g.fillRect(-W, -bh / 2 + 3 * u, W * 2, bh - 6 * u);
      g.fillStyle = ci.col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold ' + Math.round(22 * u) + 'px system-ui,sans-serif'; g.fillText(ci.text, (1 - k) * W * .3, -2 * u, W * .9);
      g.font = 'bold ' + Math.round(7 * u) + 'px system-ui,sans-serif'; g.fillStyle = '#fff'; g.fillText(ci.sub, (1 - k) * -W * .3, bh / 2 - 7 * u); g.restore(); g.globalAlpha = 1; g.textBaseline = 'top'; } }
    if (fl) { fl.t += dt; if (fl.t > fl.life) fl = null; else { g.fillStyle = 'rgba(' + fl.col + ',' + (.55 * (1 - fl.t / fl.life)).toFixed(2) + ')'; g.fillRect(0, 0, W, H); } }
    // 点数
    font(7, true); text(String(w.score.pts).padStart(7, '0'), W / 2, 4 * u, '#fff', 'center');
    if (w.st.bonusMax > 0) { const sec = Math.ceil(w.st.bonusT / 60), pc = w.st.bonusPct; font(10, true); text('BONUS ' + sec, W / 2, 14 * u, sec <= 5 && !w.st.clear ? '#ff5a4a' : '#ffd400', 'center'); // ボーナスステージ：残り時間と破壊率
      g.fillStyle = '#222'; g.fillRect(W * .3, 29 * u, W * .4, 5 * u); g.fillStyle = '#ff7a2a'; g.fillRect(W * .3, 29 * u, W * .4 * pc / 100, 5 * u); font(5, true); text('破壊率 ' + pc + '%', W / 2, 35 * u, '#fff', 'center'); }
    // GO→
    if (w.st.goT > 0 && (w.st.goT >> 4) & 1) { font(20, true); text('GO →', W - 10 * u, H * .42, '#ffd400', 'right'); }
    // 案内
    for (let i = msgs.length - 1; i >= 0; i--) { const m = msgs[i]; m.t += dt; if (m.t > m.life) { msgs.splice(i, 1); continue; } if (m.t < 0) continue; const a = Math.min(1, (m.life - m.t) / .25, m.t / .08); g.globalAlpha = a; font(14 * m.size, true); text(m.text, W / 2, H * m.y, m.col, 'center'); g.globalAlpha = 1; }
    if (card) paintCard(g, W, H, u, dt);
    // 判定の箱
    if (boxes) drawBoxes(g, W, H, u);
    // フレーム表示（1P の技：発生・持続・硬直）
    if (boxes || dev) frameMeter(g, W, H, u);
    if (dev) { font(6); g.textAlign = 'left'; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, H - 34 * u, 120 * u, 20 * u);
      g.fillStyle = '#9f9'; g.fillText(fps.toFixed(0) + 'fps  敵 ' + w.en.filter(e => e.alive).length + '  破片 ' + BELT.shards.count + '  音 ' + BELT.sound.voices, 3 * u, H - 33 * u);
      g.fillText('F' + w.frame + '  x ' + w.st.cx.toFixed(1) + '  区画 ' + (w.st.sec + 1) + (w.st.lock ? ' ロック' : '') + '  hash ' + (w.hashes[w.hashes.length - 1] || '-'), 3 * u, H - 25 * u); }
  }
  function drawBoxes(g, W, H, u) {
    const P = (x, y, z) => { const p = BELT.view.project(x, y, z); return [p[0] * W, p[1] * H]; };
    const rect = (b, z, col, fill) => { if (!b) return; const a = P(b[0], b[2], z), c = P(b[1], b[3], z); g.strokeStyle = col; g.lineWidth = Math.max(1, u * .6); g.strokeRect(a[0], c[1], c[0] - a[0], a[1] - c[1]); if (fill) { g.fillStyle = fill; g.fillRect(a[0], c[1], c[0] - a[0], a[1] - c[1]); } };
    for (const e of w.pl.concat(w.en)) { if (!e.alive || e.gone) continue; const z = w.M.z(e);
      rect(BELT.geom.hurt(e), z, e.team === 0 ? '#4af' : '#6f6');
      const a = e.f.atk; if (a && a.def.hits) for (const h of a.def.hits) if (a.f > h.st && a.f <= h.st + h.act) rect(BELT.geom.atk(e, h), z, '#f33', 'rgba(255,40,40,.25)'); }
    for (const p of w.props) if (!p.broken) rect(BELT.geom.propBox(p), w.M.z(p), '#fd0');
  }
  function frameMeter(g, W, H, u) {
    const p = w.pl[0], a = p && p.f.atk; if (!a) return; const d = a.def, n = Math.min(60, d.total || 0); if (!n) return;
    const cw = Math.min(4 * u, (W * .7) / n), x0 = (W - cw * n) / 2, y = H - 8 * u;
    for (let i = 0; i < n; i++) { const fr = i + 1; let col = '#2f6dd8'; for (const h of d.hits) { if (fr <= h.st) { col = '#2fbf5a'; break; } if (fr <= h.st + h.act) { col = '#e83434'; break; } }
      g.fillStyle = col; g.fillRect(x0 + i * cw, y, cw - Math.max(1, u * .3), 4 * u); if (fr === a.f) { g.fillStyle = '#fff'; g.fillRect(x0 + i * cw, y - 2 * u, cw, 1.5 * u); } }
    const h0 = d.hits[0] || d.anim; g.font = Math.round(5 * u) + 'px monospace'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(d.name + (h0 ? ' ' + (h0.st + 1) + 'F/' + h0.act + '/' + (d.total - h0.st - h0.act) : ''), x0, y - 8 * u);
  }
  function draw(dt) {
    if (!w || !cv) return; fpsN++; fpsT += dt; if (fpsT >= .5) { fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
    paint(dt);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
    for (const r of rects) { const x = r.x * dpr, y = r.y * dpr, ww = r.w * dpr, hh = r.h * dpr;
      if (r.rot) { cx.setTransform(-1, 0, 0, -1, x + ww, y + hh); cx.drawImage(off, 0, 0, ww, hh); cx.setTransform(1, 0, 0, 1, 0, 0); } else cx.drawImage(off, x, y, ww, hh); }
  }
  return { init, start, stop, layout, draw, onEvent, say, howto, cutin, get cutinText() { return ci ? ci.text : null; }, get card() { return card; }, toggleDev, toggleBoxes, get dev() { return dev; }, get boxes() { return boxes; }, get fps() { return fps; } };
})();
