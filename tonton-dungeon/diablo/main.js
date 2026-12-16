/* ダンジョン（見下ろし・T モード基準）の入口（window.CF_DIABLO）。格闘の frame()・resize()・戻るボタンは、active の間これに任せる
   進行は 60 回/秒の固定（DT）。1回ごとに controls のビットを sim.step に渡す。描画は毎フレーム1回（ベルトと同じ作り） */
(function () {
  const C = window.CF_CORE, T = () => DIA.TUNING;
  let w = null, cast = null, acc = 0, paused = false, prevMode = 'T', ending = false, seed = 1, loading = false, np = 1, split = null;
  const menu = document.createElement('div'); menu.id = 'diaMenu'; document.body.appendChild(menu);
  const coarse = () => !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);

  /* ---------- 登場人物（プレイヤー＋敵の入れ物）。最初の1回だけ作り、やり直し・次の階では使い回す ---------- */
  async function makeCast() {
    const pl = [new C.Fighter(await C.freshEntry(C.ENT.p1), 0)], pool = [];
    if (np > 1) pl.push(new C.Fighter(await C.freshEntry(C.ENT.p2), 0));
    for (let i = 0; i < T().enemyMax; i++) pool.push({ f: new C.Fighter(C.tint(await C.sampleEntry('敵' + (i + 1)), 0xf2f2f2), 1) });
    pool.push({ f: new C.Fighter(C.tint(await C.sampleEntry('ボス'), DIA.ENEMIES.boss.color), 1), boss: true });
    for (const s of pl.concat(pool.map(p => p.f))) s.R.root.visible = false;
    return { pl, pool };
  }
  const newWorld = (sd, quiet, init) => { DIA.caseMap = init.daily ? DIA.ARCADE_MAP : null; const x = DIA.world.create({ seed: sd, players: cast.pl, pool: cast.pool, method: DIA.METHODS.top, quiet, heroes: init.heroes, depth: init.depth }); x.init = init; x.daily = init.daily || null; return x; };
  function begin(sd, depth, daily) {
    seed = sd >>> 0; DIA.view.stop(); const init = daily ? { heroes: [hero0(), hero0()].slice(0, np), depth: 1, daily } : { heroes: JSON.parse(JSON.stringify(save.hero.slice(0, np))), depth: depth || 1 }; // 今日のダンジョン：新品の主人公で1階から（持ち越しなし）
    w = newWorld(seed, false, init); acc = 0; paused = false; ending = false; runDone = false; lastDepth = w.depth; menu.classList.remove('on');
    DIA.sim.enter(w); DIA.view.start(w, C); DIA.hud.start(w); DIA.hud.floorIntro(w.depth);
  }

  /* ---------- 今日のダンジョン：日付（この端末の日付）から種を決める。同じ日は誰でも同じダンジョン。新品の主人公・持ち越しなし・保存もしない ---------- */
  const dailyId = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
  const dailySeed = id => parseInt((id || dailyId()).replace(/-/g, ''), 10);
  const dailyKey = (id, n) => 'crimeFight.diabloDaily.' + id + (n > 1 ? '2' : '');
  function dailyBestOf(id) { try { return JSON.parse(localStorage.getItem(dailyKey(id, np)) || 'null'); } catch (e) { return null; } }
  /* ---------- ハクスラの持ち越し：レベル・装備・倉庫・行けた一番深い階。この端末のブラウザに保存（crimeFight.diabloSave） ---------- */
  const SAVE_KEY = 'crimeFight.diabloSave', hero0 = () => ({ lv: 1, xp: 0, gear: {} });
  function loadSave() { let s = null; try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { } if (!s || s.v !== 1) s = { v: 1, hero: [], stash: [], best: 1 }; while (s.hero.length < 2) s.hero.push(hero0()); return s; }
  let save = loadSave(), runDone = false, lastDepth = 1;
  const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };
  // 今の挑戦を保存。final（倒れた・やめた）なら持ち物を倉庫へ（入りきらない分は消える）
  function syncSave(final) {
    if (!w || w.verified) return; if (w.daily) return 0; // 今日のダンジョンは保存しない for (const p of w.pl) save.hero[p.pi] = { lv: p.lv, xp: p.xp, gear: JSON.parse(JSON.stringify(p.gear)) };
    save.best = Math.max(save.best, w.depth);
    let lost = 0; if (final && !runDone) { runDone = true; for (const p of w.pl) for (const it of p.bag) { if (save.stash.length < T().stashMax) save.stash.push(it); else lost++; } }
    writeSave(); return lost;
  }
  const checkpoints = () => { const L = []; for (let d = 1; d <= save.best; d += T().checkEvery) L.push(d); return L.slice(-3); };
  const RC = it => DIA.RARITY[it.rar].col, esc = s => String(s).replace(/[<&>]/g, c => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' })[c]);
  const itemTag = it => it ? '<span style="color:' + RC(it) + '">' + esc(DIA.gearName(it)) + '</span>' : '<span style="color:#666">なし</span>';
  // 出発の前：どの階から始めるか・倉庫
  function preRun() {
    ending = true; paused = true; const cps = checkpoints();
    const heroes = save.hero.slice(0, np).map((h, i) => '<div>' + (np > 1 ? (i + 1) + 'P ' : '') + 'Lv' + h.lv + '　' + DIA.SLOTS.map(s => itemTag(h.gear[s])).join('・') + '</div>').join('');
    const acts = { st: () => stashMenu(0), ti: quit }; cps.forEach(d => acts['d' + d] = () => begin(Date.now() & 0x7fffffff, d)); const did = dailyId(), db = dailyBestOf(did); acts.dy = () => begin(dailySeed(did), 1, did);
    showMenu('<h3>出発</h3><div class="det">' + heroes + '<div>倉庫 ' + save.stash.length + ' / ' + T().stashMax + '</div></div><div class="row"><button data-a="dy" style="border-color:#ffd400">今日のダンジョン ' + did + '</button></div><small>毎日同じダンジョン・新品の主人公・持ち越しなし' + (db ? '　今日のベスト ' + db.pts + '点（地下' + db.depth + '階）' : '') + '</small><div class="row">' + cps.map(d => '<button data-a="d' + d + '">地下' + d + '階から</button>').join('') + '<button data-a="st">倉庫・装備</button><button data-a="ti">タイトルへ</button></div>' + (cps.length < 2 ? '<small>地下' + (1 + T().checkEvery) + '階まで行くと、次からそこから始められます</small>' : ''), acts);
  }
  /* ---------- 装備の画面（挑戦中＝持ち物、出発の前＝倉庫）。行をタップ → 下に詳しく・比べ・ボタン ---------- */
  function gearMenu(o) {
    const { title, gear, list, listName, cap, lv, xp, onEq, onUn, onDel, back, tabs, sel } = o;
    const it = sel && (sel.slot ? gear[sel.slot] : list.find(x => x.id === sel.id)), acts = { bk: back };
    let h = '<h3>' + title + '</h3>' + (tabs || '') + '<div class="det">Lv' + lv + (xp != null ? '　経験値 ' + xp + ' / ' + DIA.world.xpNeed(lv) : '') + '</div>';
    if (it) { h += '<div class="det sel"><b style="color:' + RC(it) + '">' + esc(DIA.gearName(it)) + '</b>（' + DIA.RARITY[it.rar].name + '・' + DIA.SLOT_NAMES[it.slot] + '・地下' + it.ilvl + '階）<br>' + DIA.gearLines(it).map(esc).join('<br>');
      const cur = !sel.slot && gear[it.slot]; if (cur) h += '<br><span style="color:#888">今：' + esc(DIA.gearName(cur)) + '　' + DIA.gearLines(cur).map(esc).join('・') + '</span>'; h += '</div><div class="row">';
      if (sel.slot) { if (onUn) { h += '<button data-a="un">外す</button>'; acts.un = () => { onUn(sel.slot); gearMenu(Object.assign({}, o, { sel: null })); }; } }
      else { h += '<button data-a="eq">装備する</button><button data-a="del">捨てる</button>'; acts.eq = () => { onEq(it.id); gearMenu(Object.assign({}, o, { sel: null })); }; acts.del = () => { onDel(it.id); gearMenu(Object.assign({}, o, { sel: null })); }; }
      h += '</div>'; }
    h += '<div class="inv">';
    DIA.SLOTS.forEach(s => { acts['g' + s] = () => gearMenu(Object.assign({}, o, { sel: { slot: s } })); h += '<button class="it' + (sel && sel.slot === s ? ' sel' : '') + '" data-a="g' + s + '"><b>' + DIA.SLOT_NAMES[s] + '</b>　' + itemTag(gear[s]) + '</button>'; });
    h += '<div class="det">' + listName + ' ' + list.length + ' / ' + cap + '</div>';
    list.forEach(x => { const d = Math.round(DIA.gearScore(x) - DIA.gearScore(gear[x.slot])); acts['b' + x.id] = () => gearMenu(Object.assign({}, o, { sel: { id: x.id } }));
      h += '<button class="it' + (sel && sel.id === x.id ? ' sel' : '') + '" data-a="b' + x.id + '">' + itemTag(x) + ' <small style="display:inline;color:' + (d > 0 ? '#7f7' : '#888') + '">' + DIA.SLOT_NAMES[x.slot] + (d > 0 ? ' ▲' + d : d < 0 ? ' ▼' + -d : '') + '</small></button>'; });
    h += '</div>';
    h += '<div class="row"><button data-a="bk">戻る</button></div>';
    showMenu(h, Object.assign(acts, o.tabActs || {}));
  }
  const tabsHtml = (cur, n) => n > 1 ? '<div class="row">' + [0, 1].map(i => '<button data-a="tab' + i + '"' + (i === cur ? ' style="border-color:#ffd400"' : '') + '>' + (i + 1) + 'P</button>').join('') + '</div>' : '';
  function invMenu(pi) { // 挑戦中：持ち物（操作は sim の act。再生できるように記録される）
    const p = w.pl[pi], A = c => { DIA.sim.act(w, Object.assign({ pi }, c)); };
    gearMenu({ title: '持ち物', gear: p.gear, list: p.bag, listName: '持ち物', cap: T().bagMax, lv: p.lv, xp: p.xp, tabs: tabsHtml(pi, w.np), tabActs: { tab0: () => invMenu(0), tab1: () => invMenu(1) },
      onEq: id => A({ c: 'eq', id }), onUn: s => A({ c: 'un', slot: s }), onDel: id => A({ c: 'del', id }), back: () => { paused = false; pause(); } });
  }
  function stashMenu(pi) { // 出発の前：倉庫と装備を入れ替える
    const h = save.hero[pi], S = save.stash, mx = T().stashMax;
    gearMenu({ title: '倉庫・装備', gear: h.gear, list: S, listName: '倉庫', cap: mx, lv: h.lv, xp: h.xp, tabs: tabsHtml(pi, np), tabActs: { tab0: () => stashMenu(0), tab1: () => stashMenu(1) },
      onEq: id => { const i = S.findIndex(x => x.id === id); const it = S.splice(i, 1)[0], old = h.gear[it.slot]; h.gear[it.slot] = it; if (old) S.push(old); writeSave(); },
      onUn: s => { if (S.length >= mx) return; S.push(h.gear[s]); delete h.gear[s]; writeSave(); },
      onDel: id => { const i = S.findIndex(x => x.id === id); if (i >= 0) S.splice(i, 1); writeSave(); }, back: preRun });
  }
  async function start(o) {
    if (loading) return; loading = true; np = o && o.players === 2 ? 2 : 1;
    try {
      prevMode = C.MODE; C.setMode('T'); DIA.MV = DIA.makeMoves(C);
      C.setGame('diablo'); C.screen('belt'); document.body.classList.add('diablo');
      if (!cast) cast = await makeCast();
      const q = /[?&]seed=(\d+)/.exec(location.search);
      CF_DIABLO.active = true; document.body.classList.remove('demo'); DIA.hud.init(); DIA.controls.start(np); resize();
      if (/[?&]daily=1/.test(location.search)) { const did = dailyId(); begin(dailySeed(did), 1, did); } else if (q) begin(+q[1]); else preRun(); // URL で種を決めたとき（確かめ用）はすぐ始める
    } finally { loading = false; }
  }
  function stop() {
    if (!CF_DIABLO.active) return;
    DIA.sim.leave(); DIA.view.stop(); DIA.hud.stop(); DIA.controls.stop();
    if (cast) { for (const f of cast.pl.concat(cast.pool.map(p => p.f))) f.dispose(); cast = null; }
    menu.classList.remove('on'); document.body.classList.remove('diablo'); C.setMode(prevMode);
    CF_DIABLO.active = false; w = null; split = null; C.setGame('title'); C.PIX.setLevel(C.PIX.lvl); C.resizeMain();
  }
  function quit() { syncSave(true); stop(); C.title(); }
  // 戻るボタン：まずポーズ（誤タップで抜けないように）。抜けるのはポーズの「タイトルへ」
  function back() { if (w && !ending) pause(); else if (!w) quit(); }

  /* ---------- 毎フレーム ---------- */
  function frame(dt) {
    if (!w) { if (!split) C.PIX.render(); return; }
    if (w.depth !== lastDepth) { lastDepth = w.depth; syncSave(false); } // 階を下りたら保存
    if (!paused) {
      acc += dt; let n = 0;
      while (acc >= C.DT && n < 5) { acc -= C.DT; n++; DIA.sim.step(w, DIA.controls.sample(w)); }
      if (n >= 5) acc = 0;
      if ((w.st.over || w.st.clear) && w.st.endT > 120 && !ending) { ending = true; result(); }
    }
    DIA.controls.update(w); DIA.view.frame(paused ? 0 : dt); if (split) DIA.view.renderSplit(split); else DIA.view.render(); DIA.hud.draw(paused ? 0 : dt);
  }

  /* ---------- 画面の割り付け（縦画面：上がモニター、下が操作） ---------- */
  function resize() {
    const W = innerWidth, H = innerHeight, b = document.body, ds = document.documentElement.style, px = v => Math.round(v) + 'px', touch = coarse();
    b.classList.remove('vlay', 'cab', 'portrait', 'face'); b.classList.toggle('turn', touch && W > H && Math.min(W, H) < 600);
    if (np > 1) return resizeSplit(W, H, ds, px);
    split = null; ds.setProperty('--dsafe', '0px');
    const head = 44, ctl0 = touch || H > W ? 255 : 0, avail = H - ctl0 - head;
    let mw = W; const mh = Math.max(140, Math.min(avail, Math.round(W * 1.05))); if (mw / mh > 2.0) mw = Math.round(mh * 2.0);
    const ctl = ctl0 ? Math.min(400, H - head - mh) : 0;
    C.PIX.rot = false; C.PIX.setLayout(mw / mh, 0);
    ds.setProperty('--dx', px((W - mw) / 2)); ds.setProperty('--dw', px(mw)); ds.setProperty('--dTop', px(head)); ds.setProperty('--dH', px(mh)); ds.setProperty('--dctl', px(ctl));
    const asp = mw / mh, cam = C.cam; cam.aspect = asp; cam.fov = asp >= 1 ? T().camFov : 2 * Math.atan(Math.tan(T().camFov / 2 * Math.PI / 180) / asp * 1.0) * 180 / Math.PI; cam.updateProjectionMatrix(); // 縦長でも横の見える範囲は正方形のときと同じ
    ds.setProperty('--dback', px(head + mh + 2)); C.PIX.setLevel(C.PIX.lvl);
    DIA.hud.layout({ x: (W - mw) / 2, y: head, w: mw, h: mh }); DIA.controls.place([{ x: (W - mw) / 2, y: head, w: mw, h: mh }]);
  }
  /* 2人：上下に分ける。下半分が1P の持ち場で、上半分は同じ割り付けを180度回したもの
     持ち場の中：真ん中寄りに「遊ぶ画面＋右に状態の欄」、手前の端に操作の欄。状態の欄は回すと左右が入れ替わって噛み合う */
  function safeInset() { const d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)'; document.body.appendChild(d); const s = getComputedStyle(d), v = Math.max(parseFloat(s.paddingTop) || 0, parseFloat(s.paddingBottom) || 0); d.remove(); return v; }
  function resizeSplit(W0, H, ds, px) {
    const W = W0, safe = Math.min(40, safeInset()), half = H / 2, ctl = Math.round(Math.max(128, Math.min(200, half * .43))), gap = 3;
    const sw = Math.round(Math.max(76, Math.min(120, W * .22))), vh = Math.max(120, half - safe - ctl - gap * 2), vw = Math.min(W - sw, Math.round(vh * 1.7)), x0 = Math.round((W - vw - sw) / 2);
    split = { W, H, k: Math.min(2, window.devicePixelRatio || 1), view: { x: x0, y: half + gap, w: vw, h: vh }, side: { x: x0 + vw, y: half + 14, w: sw, h: vh - 11 } };
    ds.setProperty('--dx', '0px'); ds.setProperty('--dTop', '0px'); ds.setProperty('--dw', px(W)); ds.setProperty('--dH', px(H)); ds.setProperty('--dctl', px(ctl)); ds.setProperty('--dsafe', px(safe)); ds.setProperty('--dback', px(half));
    C.PIX.rot = false; const asp = vw / vh; C.PIX.setLayout(asp, 0); const cam = C.cam; cam.aspect = asp; cam.fov = asp >= 1 ? T().camFov : 2 * Math.atan(Math.tan(T().camFov / 2 * Math.PI / 180) / asp) * 180 / Math.PI; cam.updateProjectionMatrix();
    DIA.hud.layout({ x: 0, y: 0, w: W, h: H }, split); const v = split.view; DIA.controls.place([v, { x: W - v.x - v.w, y: H - v.y - v.h, w: v.w, h: v.h, rot: true }]);
  }

  /* ---------- ポーズ・結果 ---------- */
  const fmtT = f => { const s = Math.floor(f / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function showMenu(html, acts) { menu.innerHTML = '<div>' + html + '</div>'; menu.classList.add('on'); menu.querySelectorAll('button[data-a]').forEach(b => b.onclick = () => { C.audio(); acts[b.dataset.a](); }); }
  function pause() {
    if (!w || ending) return;
    if (paused) { paused = false; menu.classList.remove('on'); return; }
    paused = true;
    showMenu('<h3>ポーズ</h3><div class="row"><button data-a="go">続ける</button><button data-a="inv">持ち物</button><button data-a="re">最初から</button><button data-a="box">判定 ' + (DIA.hud.boxes ? 'ON' : 'OFF') + '</button><button data-a="dev">開発表示 ' + (DIA.hud.dev ? 'ON' : 'OFF') + '</button><button data-a="ti">タイトルへ</button></div>' +
      '<small>近くの敵の方を自動で向きます（黄色い輪）。レバー：前＝近づく・後ろ＝下がる（ガード）・横＝回り込む。敵がいなければ自由に歩く。レバーを円の外まで押し切る（または→→）と走る。2人のときは、倒れた相方のそばにいると起こせる。浮いた敵を相方が拾うとトス、回復は近くの相方にも届く、相方をつかんだ敵を叩くと救出、近くにいると背中合わせで強くなる。合体ゲージ満タンでそばにいて2人が全方位＝合体技。要らないメリケンサックは「渡す」（Y）。<br>装備は靴・上着・お守りとメリケンサック。良い物は拾うと自動で装備し、ほかは持ち物へ（ポーズの「持ち物」で入れ替え）。倒れたら持ち物は倉庫へ。レベルと装備は次の挑戦に持ち越し、5階ごとにそこから始められる。<br>全方位は、当てる・食らうと溜まるゲージで出す（体力は減らない）。足元が赤く光った敵はこれから殴ってくる。<br>吹き飛んだ敵は壁に叩きつけたり、ほかの敵を巻き込んだりできる（とどめ・上段回し蹴りで吹き飛ぶ）。階段を下りるたびに強化を1つ選ぶ（左P・右P・左K）。各階のガラスケースに証拠が1つ：ボスの前に拾うとボスが弱る。5階の黒幕を倒すと事件解決。<br' +
      '<b>鉄拳の技</b>：ヒート（全方位の上のボタン／左P＋右P）＝ゲージ満タンで周りを弾いて10秒強くなる。倒すと延びる。ヒート中にもう一度でヒートスマッシュ。敵の足元が赤い間に当てると COUNTER HIT（膝から崩れる）。壁に飛ばした敵は貼りつく（WALL SPLAT）ので追撃。浮かせた敵は拾い続けられ、空中に上段回し蹴りでスクリュー。当たった瞬間に必殺で雷神拳。左K＋右K でパワークラッシュ（殴られても止まらない）。10連：左P 右P 左P 右P 左K 右K 左K 右K 左P 右P。<br>' +
      'ガード：上ガードは上段・中段、下ガードは下段を防ぎ上段をかわす。<br><b>パリィ</b>：敵の攻撃が当たる直前に、上ガード・下ガード・後ろ入力を押した瞬間だけ成立（立っているだけの自動ガードとは別）。弾いた敵は金色に点滅し、その間はダメージ2倍。連続で決めると得点倍率。敵の足元の輪の色：赤＝パリィできる・橙＝大振り（パリィしやすい）・紫＝ガード不能（パリィも自動ガードも効かない。横へかわす）。<br>左K→左Kで足払い。必殺・全方位は画面の左下・右下、起死回生は使えるとき画面の下をタップ。<br>キー：移動 矢印/WASD　左P＝U 右P＝I 左K＝J 右K＝K　上ガード＝G 下ガード＝L ジャンプ＝Space 必殺＝O 起死回生＝P 全方位＝H ヒート＝E　投げ＝左P＋左K（右P＋右K）　（F3 開発表示・F4 判定）</small>',
      { go: pause, inv: () => invMenu(0), re: () => { syncSave(true); preRun(); }, ti: quit, box: () => { DIA.hud.toggleBoxes(); paused = false; pause(); }, dev: () => { DIA.hud.toggleDev(); paused = false; pause(); } });
  }
  // 自己ベスト（得点・階）。この端末のブラウザに保存
  function best() {
    const K = w.daily ? dailyKey(w.daily, w.np) : 'crimeFight.diabloBest' + (w.np > 1 ? '2' : ''); let b = null; try { b = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { }
    const s = w.score, nw = !b || s.pts > b.pts; if (nw && !w.verified) try { localStorage.setItem(K, JSON.stringify({ pts: s.pts, depth: w.depth })); } catch (e) { }
    return '<tr><td>' + (w.daily ? '今日のベスト' : '自己ベスト') + '</td><td>' + (nw ? '新記録！' : b.pts + '（地下' + b.depth + '階）') + '</td></tr>';
  }
  // 新しい要素の記録と称号（0のものは出さない）
  function recordRows(s) {
    const L = [['パリィ', s.parries], ['最大パリィ連鎖', s.maxChain], ['最大連続撃破', s.maxStreak], ['パーフェクト', s.perfects], ['樽の爆発', s.blasts], ['ミミックを暴いた', s.mimics], ['祭壇に捧げた', s.altars]].filter(([, v]) => v > 0).map(([k, v]) => k + ' ' + v).join('　'), tt = DIA.titleOf(s);
    return (L ? '<tr><td>記録</td><td>' + L + '</td></tr>' : '') + (tt ? '<tr><td>称号</td><td style="color:#ffd400">' + tt + '</td></tr>' : '');
  }
  const mmss = sec => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  const rankOf = (pts, daily) => { for (const [r, n] of (daily ? T().ranksDaily : T().ranks)) if (pts >= n) return r; return 'C'; };
  const RANK_COL = { S: '#ff6ad5', A: '#ffd400', B: '#9cf', C: '#ccc' };
  function shareResult() { // 今日のダンジョンの結果を文章にしてコピー（友達に貼って競う）
    const s = w.score, txt = 'とんとんダンジョン　今日のダンジョン ' + w.daily + '\n' + (w.st.clear ? 'CLEAR ' + mmss(s.clearSec) + '　' : '') + 'RANK ' + rankOf(s.pts, w.daily) + '　' + s.pts + '点　地下' + w.depth + '階\nパリィ ' + s.parries + '　最大連鎖 ' + s.maxChain + '\n' + location.origin + location.pathname + '?mode=diablo&daily=1', b = menu.querySelector('[data-a=sh]');
    const done = ok => { if (b) b.textContent = ok ? 'コピーしました' : '下の文章をコピーしてください';
      if (!ok && !menu.querySelector('textarea')) { const t = document.createElement('textarea'); t.readOnly = true; t.value = txt; t.rows = 4; t.style.cssText = 'width:100%;margin-top:8px;font-size:12px'; t.onfocus = () => t.select(); menu.firstChild.appendChild(t); } }; // コピーできない環境では、文章をその場に出す
    try { navigator.clipboard.writeText(txt).then(() => done(true), () => done(false)); } catch (e) { done(false); }
  }
  function result(note) {
    const s = w.score, lost = syncSave(true), rk = rankOf(s.pts, w.daily);
    showMenu('<h3>' + (w.daily ? '今日のダンジョン ' + w.daily + (w.st.clear ? ' CLEAR!' : '') : 'ゲームオーバー') + '　<span style="color:' + RANK_COL[rk] + ';font-size:1.6em">RANK ' + rk + '</span></h3><table><tr><td>たどり着いた階</td><td>地下 ' + w.depth + ' 階</td></tr>' + (s.clearSec ? '<tr><td>クリアタイム</td><td>' + mmss(s.clearSec) + '（タイムボーナス +' + s.timePts + '）</td></tr>' : '') + '<tr><td>倒した敵</td><td>' + s.kills + '</td></tr><tr><td>最大コンボ</td><td>' + s.maxCombo + '</td></tr>' +
      '<tr><td>証拠</td><td>' + s.clues + ' / ' + w.depth + (w.st.solved ? '（事件解決）' : '') + '</td></tr>' + best() +
      recordRows(s) + w.pl.map((p, i) => '<tr><td>レベル' + (w.np > 1 ? ' ' + (i + 1) + 'P' : '') + '</td><td>Lv' + p.lv + '</td></tr>').join('') + (w.daily ? '' : '<tr><td>持ち物は倉庫へ</td><td>' + save.stash.length + ' / ' + T().stashMax + (lost ? '（' + lost + '個入りきらず）' : '') + '</td></tr>') + '<tr><td>時間</td><td>' + fmtT(s.frames) + '</td></tr><tr><td>得点</td><td>' + s.pts + '</td></tr></table>' + (note ? '<small>' + note + '</small>' : '') +
      '<div class="row"><button data-a="re">' + (w.daily ? 'もう一度（同じダンジョン）' : 'もう一度') + '</button>' + (w.daily ? '<button data-a="sh">結果をコピー</button>' : '<button data-a="st">倉庫・装備</button>') + '<button data-a="vf">同じ入力で再生して確かめる</button><button data-a="ti">タイトルへ</button></div>',
      { re: w.daily ? (() => { const did = w.daily; begin(dailySeed(did), 1, did); }) : preRun, st: () => stashMenu(0), ti: quit, sh: () => shareResult(), vf: () => { const r = verify(); result(r.ok ? '再生の結果が一致しました（' + r.n + ' 回の比べ合わせ）' : '一致しませんでした：' + r.at + ' 回目（' + r.frame + 'F）'); } });
  }
  /* ---------- 同じ種・同じ入力で最初から進め直し、途中の状態のハッシュが全部同じか確かめる ---------- */
  function verify() {
    const log = w.log.slice(), hs = w.hashes.slice(); DIA.view.stop(); const w2 = newWorld(seed, true, w.init); w2.verified = true;
    DIA.sim.enter(w2); for (const b of log) DIA.sim.step(w2, b);
    let at = -1; for (let i = 0; i < hs.length; i++) if (hs[i] !== w2.hashes[i]) { at = i; break; }
    if (hs.length !== w2.hashes.length && at < 0) at = Math.min(hs.length, w2.hashes.length);
    w2.quiet = false; w = w2; DIA.view.start(w, C); DIA.hud.start(w);
    return { ok: at < 0, n: hs.length, at, frame: at < 0 ? 0 : (at + 1) * T().hashEvery };
  }

  /* ---------- 確かめ用：自動で遊ぶ（テストから CF_DIABLO.bot(true)）。マスの上を幅優先で道を探す ---------- */
  let path = null, pathT = 0, goalKey = '';
  function bfs(w, sx, sz, gx, gz) {
    const D = w.dg, t = T().tile, W = D.W, s = Math.floor(sz / t) * W + Math.floor(sx / t), g = Math.floor(gz / t) * W + Math.floor(gx / t);
    const prev = new Int32Array(W * D.H).fill(-1), q = [s]; prev[s] = s;
    for (let i = 0; i < q.length; i++) { const k = q[i]; if (k === g) break; const x = k % W, y = (k / W) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, n = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= D.H || D.tiles[n] || prev[n] >= 0) continue; prev[n] = k; q.push(n); } }
    if (prev[g] < 0) return null; const out = []; for (let k = g; k !== s; k = prev[k]) out.push([(k % W + .5) * t, (((k / W) | 0) + .5) * t]); return out.reverse();
  }
  function botFn(w, pi) {
    const B = DIA.BIT, p = w.pl[pi || 0]; if (w.st.choose) return w.st.choose.pick[pi || 0] < 0 && w.frame % 8 === 0 ? [B.LP, B.RP, B.LK][(w.frame >> 3) % 3] : 0; // 強化は順に
    if (!p.alive || p.down) return 0; const f = p.f, k = w.frame;
    const stick = (dx, dz) => { const a = Math.atan2(dz, dx), c = Math.cos(a), s = Math.sin(a); return (c > .38 ? B.R : 0) | (c < -.38 ? B.L : 0) | (s > .38 ? B.D : 0) | (s < -.38 ? B.U : 0); };
    const tg = w.en.find(e => e.id === p.lock && e.alive && e.f.state !== 'ko');
    if (tg) { const d = Math.hypot(tg.px - p.px, tg.pz - p.pz);
      if (w.en.filter(e => e.alive && e.f.state !== 'ko' && Math.hypot(e.px - p.px, e.pz - p.pz) < 1.3).length >= 3 && f.hp > 30 && k % 120 === 0) return B.ALL;
      const th = w.en.find(e => e.alive && e.f.state === 'attack' && e.f.atk && e.f.atk.def.hits[0] && e.f.atk.f < e.f.atk.def.hits[0].st && Math.hypot(e.px - p.px, e.pz - p.pz) < 1.7);
      if (th && f.free() && (k >> 3) % 4) return stick(p.px - tg.px, p.pz - tg.pz) | (th.f.atk.def.hits[0].h === 'low' ? B.CR : 0); // 攻撃が来たらガード（後ろ＋低い技はしゃがみ）
      if (d > .85) return stick(tg.px - p.px, tg.pz - p.pz);
      if (k % 6) return 0; const c = (k / 6 | 0) % 8; return [B.LP, B.RP, B.RK, 0, B.LP, B.RP, B.LK, B.CR | B.RK][c]; } // 6F おき（同時押しの投げにならないよう）
    // 次の目的地：見えている敵 → 片付いていない部屋 → 開いた階段
    let goal = null; const en = w.en.find(e => e.alive && e.f.state !== 'ko' && e.ai && e.ai.seen);
    if (en) goal = [en.px, en.pz];
    else if (w.dg.stairs && w.dg.stairs.open) goal = [w.dg.stairs.px, w.dg.stairs.pz];
    else { const r = w.dg.rooms.find(r => !r.cleared), t = T().tile; if (r) { let bd = 1e9; for (let j = r.y0; j < r.y0 + r.h; j++) for (let i = r.x0; i < r.x0 + r.w; i++) if (!w.dg.tiles[j * w.dg.W + i]) { const d = Math.abs(i - r.cx) + Math.abs(j - r.cy); if (d < bd) { bd = d; goal = [(i + .5) * t, (j + .5) * t]; } } } } // 部屋の真ん中に近い床（真ん中が柱の部屋がある）
    const it = w.items.find(i => Math.hypot(i.px - p.px, i.pz - p.pz) < 4 && (i.kind === 'heal' ? f.hp < 80 : i.kind === 'clue' || (i.kind === 'gear' && (p.bag.length < T().bagMax || DIA.gearScore(i) > DIA.gearScore(p.gear[i.slot])))));
    if (it && !en) goal = [it.px, it.pz];
    if (!goal) return 0;
    if (pi) { const q = w.pl[0]; if (Math.hypot(q.px - p.px, q.pz - p.pz) > 1.6) goal = [q.px, q.pz]; }
    const key = goal.map(v => Math.round(v)).join();
    if (!path || key !== goalKey || k - pathT > 30) { path = bfs(w, p.px, p.pz, goal[0], goal[1]); pathT = k; goalKey = key; }
    if (!path || !path.length) return stick(goal[0] - p.px, goal[1] - p.pz);
    while (path.length > 1 && Math.hypot(path[0][0] - p.px, path[0][1] - p.pz) < .6) path.shift();
    return stick(path[0][0] - p.px, path[0][1] - p.pz) | B.RUN;
  }

  window.CF_DIABLO = {
    active: false, start, stop, back, frame, resize, pause, verify,
    get world() { return w; }, get seed() { return seed; }, get split() { return split; }, get paused() { return paused; },
    bot: on => { DIA.controls.bot = on ? botFn : null; path = null; },
    restart: (sd, depth, daily) => begin(sd == null ? Date.now() & 0x7fffffff : sd, depth, daily), dailyId, dailySeed, syncSave, preRun, result, get save() { return save; }, resetSave: () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } save = loadSave(); },
  };
  DIA.app = window.CF_DIABLO;
})();
