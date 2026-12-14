/* ベルトスクロールの入口（window.CF_BELT）。格闘の frame()・resize()・戻るボタンは、active の間これに任せる
   進行は 60 回/秒の固定（DT）。1回ごとに controls のビットを sim.step に渡す。描画は毎フレーム1回 */
(function () {
  const C = window.CF_CORE, T = () => BELT.TUNING;
  let w = null, cast = null, np = 1, cpu = false, stageNo = 0, carry = null, diff = 1, acc = 0, paused = false, prevMode = 'G', ending = false, seed = 1, loading = false;
  const menu = document.createElement('div'); menu.id = 'beltMenu'; document.body.appendChild(menu);
  const coarse = () => !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);

  /* ---------- BGM（ベルトの間だけ。ループ） ----------
     ON/OFF はタイトルの BGM ボタン（localStorage crimeFight.bgm）に従う。ポーズ・画面を隠した・タイトルへ戻ったら止める。
     クリア・ゲームオーバーでは小さくする。音量は効果音と同じ AudioContext の gain で変える（iPhone の audio.volume は効かないため） */
  const MUSIC = { src: 'assets/bgm/piston_heart.mp3', vol: .3, lowVol: .12, el: null, gain: null, level: -1, busy: false };
  function music() {
    let on = true; try { on = localStorage.getItem('crimeFight.bgm') !== '0'; } catch (e) { }
    const el = MUSIC.el;
    if (!(CF_BELT.active && w && on && !paused && !document.hidden)) { if (el && !el.paused) el.pause(); return; }
    const a = C.audio(); if (!a || a.state !== 'running') return; // 画面に触るまで音は出せない
    if (!el) { try { const n = new Audio(MUSIC.src); n.loop = true; n.preload = 'auto'; const g = a.createGain(); g.gain.value = 0; a.createMediaElementSource(n).connect(g); g.connect(a.destination); MUSIC.el = n; MUSIC.gain = g; MUSIC.level = -1; } catch (e) { } return; }
    const lv = ending ? MUSIC.lowVol : MUSIC.vol;
    if (lv !== MUSIC.level) { MUSIC.level = lv; MUSIC.gain.gain.setTargetAtTime(lv, a.currentTime, .3); }
    if (el.paused && !MUSIC.busy) { MUSIC.busy = true; el.play().then(() => { MUSIC.busy = false; }, () => { setTimeout(() => { MUSIC.busy = false; }, 1000); }); }
  }
  function rewind() { if (MUSIC.el) { try { MUSIC.el.currentTime = 0; } catch (e) { } } } // 始め直しは曲の頭から
  document.addEventListener('visibilitychange', () => { if (window.CF_BELT && CF_BELT.active) music(); });

  /* ---------- 敵の大振りの見た目：振りかぶる→ためる→振り抜く→しばらく隙。windup のある技だけ差し替える（状態は変えない） ---------- */
  const PK = ['sp', 'tw', 'hd', 'lS', 'lSo', 'lE', 'rS', 'rSo', 'rE', 'lH', 'lHo', 'lK', 'rH', 'rHo', 'rK', 'lA', 'rA', 'pit']; // rig.js と同じ並び
  const poseOf = name => { const o = BELT.POSES[name]; if (!o) return C.POSES[name]; const a = C.POSES.stance.slice(); for (const k in o) a[PK.indexOf(k)] = o[k]; return a; };
  const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  function bigSwing(f) {
    const base = f.targetPose;
    f.targetPose = function () {
      const a = this.atk, d = a && a.def;
      if (this.state === 'bgrab') return poseOf(this.B && this.B.grab ? 'hold' : 'smash'); // 掴んでいる／投げ終わり
      if (this.state !== 'attack' || !d || !d.windup) return base.call(this);
      const h = d.hits[0] || d.anim, st = h.st, end = st + h.act, rest = C.POSES.stance, wind = poseOf(d.windup), strike = poseOf(d.strike || d.pose);
      let from = wind, to = wind, k = 1;
      if (a.f < st * .45) { from = rest; k = smooth(a.f / (st * .45)); }                       // 振りかぶる
      else if (a.f >= st - 4 && a.f < st) { to = strike; k = smooth((a.f - st + 4) / 4); }      // 振り抜く
      else if (a.f >= st) { from = strike; to = rest; k = smooth((a.f - end - (d.total - end) * .4) / ((d.total - end) * .6)); } // 振り切ったまま→戻る
      const T = this.tmp; for (let i = 0; i < T.length; i++) T[i] = from[i] + (to[i] - from[i]) * k;
      return T;
    };
    return f;
  }

  /* ---------- 登場人物（プレイヤー＋敵の入れ物）。最初の1回だけ作り、やり直しでは使い回す ---------- */
  async function makeCast(n) {
    const pl = [new C.Fighter(await C.freshEntry(C.ENT.p1), 0)];
    if (n === 2) pl.push(new C.Fighter(await C.freshEntry(C.ENT.p2), 1));
    const pool = [];
    for (let i = 0; i < T().enemyMax; i++) pool.push({ f: bigSwing(new C.Fighter(C.tint(await C.sampleEntry('敵' + (i + 1)), 0xf2f2f2), 1)) });
    pool.push({ f: bigSwing(new C.Fighter(C.tint(await C.sampleEntry('ボス'), BELT.ENEMIES.boss.color), 1)), boss: true });
    for (const s of pl.concat(pool.map(p => p.f))) s.R.root.visible = false;
    return { pl, pool, np: n };
  }
  function newWorld(sd, quiet) {
    const nw = BELT.world.create({ seed: sd, np, players: cast.pl, pool: cast.pool, stage: BELT.STAGES[stageNo], stageNo, carry, diff, method: BELT.METHODS.lane3, quiet }); nw.cpu = cpu; return nw;
  }
  // 難しさ（localStorage crimeFight.beltDiff）。始めるときに読む
  const DIFF = 'crimeFight.beltDiff', UNLOCK = 'crimeFight.beltStage';
  const loadDiff = () => { try { const v = +localStorage.getItem(DIFF); return v >= 0 && v <= 2 && localStorage.getItem(DIFF) !== null ? v : 1; } catch (e) { return 1; } };
  const unlocked = () => { try { return +localStorage.getItem(UNLOCK) || 0; } catch (e) { return 0; } };
  function begin(sd, o) {
    stageNo = o && o.stage != null ? Math.max(0, Math.min(BELT.STAGES.length - 1, o.stage)) : 0; carry = (o && o.carry) || null; diff = loadDiff();
    seed = sd >>> 0; w = newWorld(seed, false); acc = 0; paused = false; ending = false; record = null; menu.classList.remove('on');
    BELT.sim.enter(w); BELT.view.start(w, C); BELT.hud.start(w); if (!stageNo) BELT.hud.howto(howtoLines()); rewind();
    BELT.hud.say(w.stage.bonus ? 'BONUS STAGE　車を壊せ！' : 'DUEL ' + (stageNo + 1) + '　' + w.stage.name, { col: w.stage.bonus ? '#ffd400' : '#fff', y: .42, life: 1.6, size: .9 });
    BELT.hud.say('HEAVEN or HELL', { col: '#fff', y: .36, life: 1.3, size: 1.3, delay: 1.2 });
    BELT.hud.say("LET'S ROCK", { col: '#ff3a3a', y: .36, life: 1.4, size: 1.8, delay: 2.5 });
  }
  function howtoLines() {
    const t = coarse();
    return [
      ...(T().normals === 'two' ? [
        ['必殺', '必殺ボタン＋方向　なし＝炎　前＝蹴り　↓＝対空（浮かせる）　後ろ＝トス'],
        ['S必殺', 'S＋必殺＝突き（↓＝渦　前＝投げ）　空中＝急降下　（技表はポーズ）'],
        ['剣', 'S は剣。P＋S で投げる（素手になる）。↓＋P で足元の武器と持ち替え'],
      ] : [
        ['浮かせる', (t ? '↓を押しながら HS' : 'S＋I（下＋HS）') + ' → 当たったら ↑ で追いかける'],
        ['剣', 'S・HS は剣。P＋K で投げる（素手になる）。↓＋P で足元の武器と持ち替え'],
      ]),
      ['掴まれたら', 'ボタンを連打して耐える'],
      ['テンション', T().normals === 'two' ? '50でRC・PS必殺　100で 必殺＋RC＝一撃必殺' : '50でRC（P＋K＋S）　100で 必殺＋RC＝一撃必殺'],
      cpu ? ['相棒', 'CPUが一緒に戦う。掴まれたら助けてくれる'] : np === 2 ? ['協力', '掴んだ敵は相方が殴る。浮いた敵を交互に叩くと得点と回復'] : ['つなぐ', '当てたら別のボタンへ。浮いた敵は何度も叩ける'],
      ...(np === 2 ? [['合体技', cpu ? '必殺（↓なし）を押すと、CPUが合わせて合体技' : '2人で同時に必殺（体力を少し使う）']] : []),
    ];
  }
  async function start(o) {
    if (loading) return; loading = true;
    try {
      cpu = !!(o && o.cpu); np = cpu || (o && o.players === 2) ? 2 : 1;
      prevMode = C.MODE; C.setMode('G'); BELT.MV = BELT.makeMoves(C);
      C.setGame('belt'); C.screen('belt'); document.body.classList.add('belt');
      if (!cast || cast.np !== np) { disposeCast(); cast = await makeCast(np); }
      const q = /[?&]seed=(\d+)/.exec(location.search);
      CF_BELT.active = true; BELT.hud.init(); BELT.controls.start(cpu ? 1 : np); resize();
      const qs = /[?&]stage=(\d+)/.exec(location.search);
      begin(q ? +q[1] : (Date.now() & 0x7fffffff), qs ? { stage: +qs[1] - 1 } : null);
    } finally { loading = false; }
  }
  function disposeCast() { if (!cast) return; for (const f of cast.pl.concat(cast.pool.map(p => p.f))) f.dispose(); cast = null; }
  function stop() {
    if (!CF_BELT.active) return;
    disarm(); BELT.sim.leave(); BELT.view.stop(); BELT.hud.stop(); BELT.controls.stop(); disposeCast();
    menu.classList.remove('on'); document.body.classList.remove('belt', 'belt2'); C.setMode(prevMode);
    C.PIX.rot = false; CF_BELT.active = false; w = null; music(); C.setGame('title'); C.resizeMain();
  }
  function quit() { stop(); C.title(); }
  // 画面の戻るボタン：遊んでいる途中の押し間違いを防ぐため、2.5 秒以内にもう一度押すと戻る
  let armed = 0;
  function disarm() {
    if (!armed) return; clearTimeout(armed); armed = 0;
    const b = document.getElementById('backBtn'); b.textContent = '‹ 戻る'; b.style.background = b.style.color = b.style.opacity = '';
  }
  function back() {
    if (armed) { disarm(); quit(); return; }
    const b = document.getElementById('backBtn'); b.textContent = 'もう一度で戻る'; b.style.background = '#c8261e'; b.style.color = '#fff'; b.style.opacity = '1';
    armed = setTimeout(disarm, 2500);
  }

  /* ---------- 毎フレーム ---------- */
  function frame(dt) {
    music();
    if (!w) { C.PIX.render(); return; }
    if (!paused) {
      acc += BELT.view.slow ? dt * .3 : dt; let n = 0; // とどめの間はゆっくり（進む回数が減るだけで、状態は同じ）
      while (acc >= C.DT && n < 5) { acc -= C.DT; n++; BELT.sim.step(w, inputs()); }
      if (n >= 5) acc = 0;
      if ((w.st.clear || w.st.over) && w.st.endT > 120 && !ending) { ending = true; result(); }
    }
    BELT.view.frame(paused ? 0 : dt); C.PIX.render(); BELT.hud.draw(paused ? 0 : dt);
  }

  // 入力：CPU の相棒は 2P の入力を自動で作る（状態だけで決まるので、記録して再生しても同じ）
  function inputs() { const b = BELT.controls.sample(w); if (cpu) b[1] = cpuFn(w); return b; }
  function cpuFn(w) { const p = w.pl[0], q = w.pl[1]; if (p.sync > 0 && !(q.sync > 0) && q.f.hp > T().team.cost + 10) return BELT.BIT.SP; return botFn(w, 1); }

  /* ---------- 画面の割り付け（縦画面。2人協力は向かい合う：上が 2P で180度回す） ---------- */
  function resize() {
    const W = innerWidth, H = innerHeight, b = document.body, ds = document.documentElement.style, px = v => Math.round(v) + 'px', touch = coarse();
    b.classList.remove('vlay', 'cab', 'portrait', 'face'); b.classList.toggle('turn', touch && W > H && Math.min(W, H) < 600); b.classList.toggle('belt2', np === 2 && !cpu);
    let mw = W, mh, top, bh, ctl, list;
    if (np === 1 || cpu) {
      const head = 44, ctl0 = touch || H > W ? 170 : 0, avail = H - ctl0 - head; // モニターは上（戻るボタンの下）に寄せ、残りを操作の欄にする
      mh = Math.max(120, Math.min(avail, Math.round(W * 3 / 4))); if (mw / mh > 2.4) mw = Math.round(mh * 2.4);
      top = head; bh = mh; ctl = ctl0 ? Math.min(360, H - head - mh) : 0;
      list = [{ x: (W - mw) / 2, y: top, w: mw, h: mh, rot: false }];
      C.PIX.rot = false; C.PIX.setLayout(mw / mh, 0);
    } else {
      const MID = 11; ctl = Math.round(Math.max(150, Math.min(230, H * .24)));
      const avail = (H - 2 * ctl - MID) / 2;
      mh = Math.max(90, Math.min(Math.floor(avail), Math.round(W * 3 / 4))); if (mw / mh > 2.4) mw = Math.round(mh * 2.4);
      bh = mh * 2 + MID; top = Math.round((H - bh) / 2);
      list = [{ x: (W - mw) / 2, y: top + mh + MID, w: mw, h: mh, rot: false }, { x: (W - mw) / 2, y: top, w: mw, h: mh, rot: true }];
      C.PIX.rot = true; C.PIX.setLayout(mw / mh, MID / mh);
    }
    ds.setProperty('--mx', px((W - mw) / 2)); ds.setProperty('--mw', px(mw)); ds.setProperty('--bTop', px(top)); ds.setProperty('--bH', px(bh)); ds.setProperty('--bctl', px(ctl));
    const asp = mw / mh, cam = C.cam; cam.aspect = asp; cam.fov = 2 * Math.atan(Math.tan(T().camFov / 2 * Math.PI / 180) * (16 / 9) / asp) * 180 / Math.PI; cam.updateProjectionMatrix(); // 横の見える範囲は 16:9 のときと同じ
    BELT.hud.layout(list);
  }

  /* ---------- ポーズ・結果 ---------- */
  const fmtT = f => { const s = Math.floor(f / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function showMenu(html, acts) { menu.innerHTML = '<div>' + html + '</div>'; menu.classList.add('on'); menu.querySelectorAll('button[data-a]').forEach(b => b.onclick = () => { C.audio(); acts[b.dataset.a](); }); }
  // 技表（通常技が2つのとき。技の名前は技データから取る＝名前を変えても表がずれない）
  function movesHtml() {
    const M = BELT.MV, row = (k, n, d) => '<div style="margin:0 0 7px;line-height:1.35"><span style="color:#ffd400;font-weight:bold">' + k + '</span>　<b>' + n + '</b><br><span style="font-size:11px;opacity:.8">' + d + '</span></div>';
    const rows = [
      ['P', '弱攻撃', '連打でつながる。当たったら S へ'], ['S', '強攻撃', '剣を持っていれば剣（長く届く）'],
      ['必殺', '地走り炎', '飛び道具'], ['前＋必殺', M.sp_rv.name, '踏み込む2段蹴り'], ['↓＋必殺', M.sp_vv.name, '出だし無敵の対空。浮かせる'], ['後ろ＋必殺', M.toss.name, '浮いた敵を相方の方へ'],
      ['S＋必殺', M.sp_fa.name, '遅いが長く届く突き'], ['S＋↓＋必殺', M.sp_nrv.name, '前後を巻き込んで引き寄せる'], ['S＋前＋必殺', M.sp_ct.name, '大ダメージの投げ（ガード中は掴めない）'],
      ['空中で必殺', M.sp_bb.name, '急降下して叩きつける（1ジャンプ1回）'], ['P＋S＋必殺', M.sp_tr.name, 'テンション50。5連打'],
      ['後ろ＋P＋S', 'フォルトレスディフェンス', '押し返すガード（テンションを使う）'], ['ガード中に 前＋S', 'デッドアングルアタック', 'テンション50'],
      ['RC', 'ロマンキャンセル', 'テンション50。100で覚醒、必殺＋RC で一撃必殺'],
      ['近道', 'S必殺・PS必殺', '1回押すだけで S＋必殺・P＋S＋必殺（スマホのボタン／キー K・I／パッド △・○）。↓＝渦、前＝投げ'],
    ];
    return '<h3>技表</h3><div style="max-height:62vh;overflow:auto;text-align:left;font-size:13px">' + rows.map(r => row(r[0], r[1], r[2])).join('') + '</div><div class="row" style="margin-top:8px"><button data-a="back">戻る</button></div>';
  }
  function pause() {
    if (!w || ending) return;
    if (paused) { paused = false; menu.classList.remove('on'); return; }
    paused = true;
    const mc = Object.keys(loadMedals()).length; showMenu('<h3>ポーズ</h3><p style="margin:0 0 6px">メダル ' + mc + ' / ' + MEDAL_LIST.length + '</p><div class="row"><button data-a="go">続ける</button><button data-a="re">最初から</button><button data-a="df">難しさ ' + T().diff.names[loadDiff()] + '</button>' + (unlocked() > 0 ? '<button data-a="s2">ステージ2から</button>' : '') + (unlocked() > 1 ? '<button data-a="s3">ステージ3から</button>' : '') + (unlocked() > 2 ? '<button data-a="s4">ボーナスから</button>' : '') + (T().normals === 'two' ? '<button data-a="moves">技表</button>' : '') + '<button data-a="qual">画質 ' + BELT.view.qualityName + '</button><button data-a="lane">ライン表示 ' + (BELT.view.lane ? 'ON' : 'OFF') + '</button><button data-a="box">判定の箱 ' + (BELT.hud.boxes ? 'ON' : 'OFF') + '</button><button data-a="dev">開発表示 ' + (BELT.hud.dev ? 'ON' : 'OFF') + '</button><button data-a="ti">タイトルへ</button></div>' +
      '<small>' + (T().normals === 'two' ? '通常技は P（弱）と S（強）の2つ。必殺ボタン：そのまま＝地走り炎、前＝バンディットリヴォルヴァー、↓＝ヴォルカニックヴァイパー（出だし無敵の対空・浮かせ）、後ろ＝トス、S を押しながら＝ファフニール（長い突き）、S＋↓＝ナイトレイドヴォルテックス（前後を巻き込む渦）、S＋前＝ぶっきらぼうに投げる（大ダメージの投げ）、空中＝バンディットブリンガー（急降下）、P＋S を押しながら＝タイランレイブ（テンション50を使う5連打）。<br>' : '') + '始めは剣を持っている：' + (T().normals === 'two' ? 'S（しゃがみ・空中も）は剣の攻撃で長く届く。P＋S で剣を投げて素手に' : 'S・HS（しゃがみ・空中も）は剣の攻撃で長く届く。P＋K で剣を投げて素手に') + '、落ちた剣は攻撃で拾える。剣を持ったまま ↓＋P で足元の武器と持ち替え。回復と点の物は触れれば取れる。<br>赤い樽は壊すと爆発（敵も自分も巻き込む。3つ並べて連鎖）。ステージ3は、床のコンベアが同じラインの人を流し、炎の柱は足元の赤い輪が光ったあとに燃える（ラインを変えるか跳べばよける）。<br>' + (T().normals === 'two' ? '後ろ＋P＋S でフォルトレスディフェンス' : '後ろ＋P＋K でフォルトレスディフェンス') + '（ガードした相手を押し返す。テンションを使う）、' + (T().normals === 'two' ? 'ガード中に 前＋S でデッドアングルアタック' : 'ガード中に 前＋HS でデッドアングルアタック') + '（テンション50）。下がり続けると NEGATIVE PENALTY。<br>テンション50でロマンキャンセル（RC）、100でRC＝覚醒必殺技、必殺＋RC＝一撃必殺。画面ロック中に吹き飛ばした敵は端に張り付き、叩くと WALL BREAK（ポジティブボーナス）。<br>難しさは「最初から」で変わります。武器は当てたあともう一度攻撃で2段目。でかい物（椅子・柱・ベンチ・標識・ロッカー）は攻撃を続けて3段、必殺で大回転、↓＋攻撃で投げる。<br>2人：同時に必殺で合体技。浮いた敵に当てたら↑でジャンプして追撃。掴まれたらボタン連打（2人なら相方が掴んだ敵を殴る）<br>' + (T().normals === 'two' ? 'キー：移動 矢印/WASD　P＝J S＝L 必殺＝P S必殺＝K PS必殺＝I' : 'キー：移動 矢印/WASD　P＝J K＝K S＝L HS＝I D＝O 必殺＝P') + ' RC＝Space 奥へ＝Q 手前へ＝E 全方位＝U　（F3 開発表示・F4 判定の箱）</small>',
      { go: pause, re: () => begin(Date.now() & 0x7fffffff), s2: () => begin(Date.now() & 0x7fffffff, { stage: 1 }), s3: () => begin(Date.now() & 0x7fffffff, { stage: 2 }), s4: () => begin(Date.now() & 0x7fffffff, { stage: 3 }), df: () => { try { localStorage.setItem(DIFF, String((loadDiff() + 1) % 3)); } catch (e) { } paused = false; pause(); }, ti: quit, moves: () => showMenu(movesHtml(), { back: () => { paused = false; pause(); } }), lane: () => { BELT.view.setLane(!BELT.view.lane); paused = false; pause(); }, qual: () => { BELT.view.setQuality((BELT.view.quality + 1) % 3); paused = false; pause(); }, box: () => { BELT.hud.toggleBoxes(); paused = false; pause(); }, dev: () => { BELT.hud.toggleDev(); paused = false; pause(); } });
  }
  /* ---------- ランクと最高記録（1人と2人で別。localStorage crimeFight.beltBest） ----------
     ランク：クリアしたときだけ。時間（3分以内3・4分以内2・5分半以内1）＋最大コンボ（15以上2・8以上1）
     ＋残り体力の平均（60以上3・30以上2・1以上1）− ダウンした回数 − コンティニュー×3。7以上S・5以上A・3以上B・ほかC */
  function rankOf(w) {
    if (!w.st.clear || w.stage.bonus) return null; // ボーナスステージにランクはない
    const s = w.score, sec = s.frames / 60, hp = w.pl.reduce((a, p) => a + (p.down ? 0 : Math.max(0, p.f.hp)), 0) / w.pl.length;
    const n = (sec <= 180 ? 3 : sec <= 240 ? 2 : sec <= 330 ? 1 : 0) + (s.maxCombo >= 15 ? 2 : s.maxCombo >= 8 ? 1 : 0) + (hp >= 60 ? 3 : hp >= 30 ? 2 : hp > 0 ? 1 : 0) - s.downs - 3 * s.cont + (w.diff - 1);
    return n >= 7 ? 'S' : n >= 5 ? 'A' : n >= 3 ? 'B' : 'C';
  }
  const BEST = 'crimeFight.beltBest', ORDER = 'CBAS';
  function loadBest() { try { return JSON.parse(localStorage.getItem(BEST)) || {}; } catch (e) { return {}; } }
  let record = null; // この回の結果（1回だけ記録する。再生して確かめた後の表示では書き直さない）
  const KEY = () => cpu ? 'cpu' : String(np), MEDALS = 'crimeFight.beltMedals';
  // メダル（実績）：結果の画面で判定し、端末に残す
  const clr = w => w.st.clear && !w.stage.bonus; // ボーナスステージのクリアは、通常のクリア系メダルに数えない
  const MEDAL_LIST = [
    ['破壊王', 'ボーナスステージで車を壊し切る', (w, s) => w.st.clear && w.stage.bonus && w.st.bonusPct >= 100],
    ['ノーダウン', '一度も倒れずにクリア', (w, s) => clr(w) && !s.downs],
    ['ノーコンティニュー', 'コンティニューせずにクリア', (w, s) => clr(w) && !s.cont],
    ['スピード', '2分30秒以内にクリア', (w, s) => clr(w) && s.frames <= 150 * 60],
    ['30HIT', '30ヒット以上のコンボ', (w, s) => s.maxCombo >= 30],
    ['ガラス職人', 'ガラスを全部割る', (w, s) => s.glass >= w.props.filter(p => BELT.PROPS[p.kind].glass).length],
    ['合体技', '2人の合体技を決める', (w, s) => s.teams > 0],
    ['リレー名人', 'リレーを5回つなぐ', (w, s) => s.relayMax >= 5],
    ['ハイスコア', '1回で10万点', (w, s) => s.pts >= 100000],
    ['港の倉庫', 'ステージ2をクリア', (w, s) => clr(w) && w.stageNo >= 1],
    ['むずかしいで制覇', 'むずかしいでステージ2をクリア', (w, s) => clr(w) && w.stageNo >= 1 && w.diff === 2],
    ['木箱割り', '木箱を5つ壊す', (w, s) => w.props.filter(p => p.broken && p.kind === 'crate').length >= 5],
    ['廃工場', 'ステージ3をクリア', (w, s) => clr(w) && w.stageNo >= 2],
    ['鉄人超え', 'むずかしいでステージ3をクリア', (w, s) => clr(w) && w.stageNo >= 2 && w.diff === 2],
    ['ボンバー', '爆発と炎で敵を5体倒す', (w, s) => s.haz >= 5],
    ['連鎖爆発', '爆発樽を3つ連鎖させる', (w, s) => s.chainMax >= 3],
    ['ガード崩し', '盾持ちのガードを5回崩す', (w, s) => s.gbreak >= 5],
    ['モニター破壊', 'モニターを5つ壊す', (w, s) => w.props.filter(p => p.broken && p.kind === 'monitor').length >= 5],
  ];
  function loadMedals() { try { return JSON.parse(localStorage.getItem(MEDALS)) || {}; } catch (e) { return {}; } }
  function keepBest() {
    const all = loadBest(), old = all[KEY()] || { pts: 0, rank: '' }, rank = rankOf(w), s = w.score;
    const day = new Date(), top = (old.top || []).concat([{ pts: s.pts, rank: rank || '-', d: (day.getMonth() + 1) + '/' + day.getDate(), cur: 1 }]).sort((a, b) => b.pts - a.pts).slice(0, 5);
    const have = loadMedals(), got = MEDAL_LIST.filter(x => x[2](w, s)).map(x => x[0]);
    record = { rank, isNew: s.pts > old.pts, pts: Math.max(s.pts, old.pts), best: ORDER.indexOf(rank || ' ') > ORDER.indexOf(old.rank || ' ') ? rank : old.rank, top, got, fresh: got.filter(n => !have[n]) };
    if (BELT.controls.bot) return; // 自動で遊んだ結果は残さない
    all[KEY()] = { pts: record.pts, rank: record.best, top: top.map(x => ({ pts: x.pts, rank: x.rank, d: x.d })) };
    for (const n of got) have[n] = 1;
    try { localStorage.setItem(BEST, JSON.stringify(all)); localStorage.setItem(MEDALS, JSON.stringify(have)); } catch (e) { }
  }
  function result(note) {
    if (!record) keepBest();
    const s = w.score, clear = w.st.clear;
    const last = stageNo >= BELT.STAGES.length - 1;
    if (clear && !BELT.controls.bot) try { localStorage.setItem(UNLOCK, String(Math.max(unlocked(), Math.min(BELT.STAGES.length - 1, stageNo + 1)))); } catch (e) { }
    showMenu('<h3>' + (clear ? (w.stage.bonus ? 'ボーナスステージ終了！' : last ? '全ステージクリア！' : 'ステージ' + (stageNo + 1) + ' クリア') : 'ゲームオーバー') + '</h3><table>' +
      '<tr><td>ステージ</td><td>' + (stageNo + 1) + '　' + w.stage.name + '</td></tr><tr><td>難しさ</td><td>' + T().diff.names[w.diff] + '</td></tr>' +
      (w.stage.bonus ? '<tr><td>破壊率</td><td>' + w.st.bonusPct + '%' + (w.st.bonusPct >= 100 ? '　<b style="color:#ffd400">完全破壊！</b>' : '') + '</td></tr><tr><td>ボーナス点</td><td>' + w.st.bonusPts + '</td></tr>' : '') +
      (record.rank ? '<tr><td>ランク</td><td style="font-size:1.8em;font-weight:900;color:#ffd400">' + record.rank + '</td></tr>' : '') +
      '<tr><td>最高得点' + '（' + (cpu ? 'CPUと' : np === 2 ? '2人' : '1人') + '）' + '</td><td>' + record.pts + (record.isNew ? '　<b style="color:#ff5a4a">更新！</b>' : '') + '</td></tr>' +
      (record.best ? '<tr><td>最高ランク</td><td>' + record.best + '</td></tr>' : '') +
      '<tr><td>倒した敵</td><td>' + s.kills + '</td></tr><tr><td>最大コンボ</td><td>' + s.maxCombo + '</td></tr><tr><td>割ったガラス</td><td>' + s.glass + '</td></tr>' +
      '<tr><td>時間</td><td>' + fmtT(s.frames) + '</td></tr>' + (s.cont ? '<tr><td>コンティニュー</td><td>' + s.cont + '回</td></tr>' : '') + '<tr><td>得点</td><td>' + s.pts + '</td></tr></table>' +
      (record.got.length ? '<p style="margin:6px 0 2px">メダル：' + record.got.map(n => n + (record.fresh.includes(n) ? '<b style="color:#ff5a4a">★</b>' : '')).join('・') + '</p>' : '') +
      '<details><summary>自己ベスト</summary><ol style="margin:4px 0;padding-left:1.6em">' + record.top.map(x => '<li' + (x.cur ? ' style="color:#ffd400"' : '') + '>' + x.pts + '　' + x.rank + '　' + x.d + '</li>').join('') + '</ol></details>' +
      (note ? '<small>' + note + '</small>' : '') +
      '<div class="row">' + (clear && !last ? '<button data-a="nx">次のステージへ</button>' : '') + (w.st.over ? '<button data-a="co">コンティニュー</button>' : '') + '<button data-a="re">もう一度</button><button data-a="vf">同じ入力で再生して確かめる</button><button data-a="ti">タイトルへ</button></div>',
      { nx: nextStage, co: cont, re: () => begin(Date.now() & 0x7fffffff, { stage: stageNo, carry }), ti: quit, vf: () => { const r = verify(); result(r.ok ? '再生の結果が一致しました（' + r.n + ' 回の比べ合わせ）' : '一致しませんでした：' + r.at + ' 回目（' + r.frame + 'F）'); } });
  }
  // 次のステージへ：点と体力（倒れていた人は50）を持ち越す
  function nextStage() { if (!w || !w.st.clear) return; begin(Date.now() & 0x7fffffff, { stage: stageNo + 1, carry: { pts: w.score.pts, hp: w.pl.map(p => p.down ? 50 : Math.max(40, Math.round(p.f.hp))) } }); }
  function cont() { if (!w || !w.st.over) return; BELT.sim.step(w, [-1]); ending = false; record = null; paused = false; menu.classList.remove('on'); }
  /* ---------- 同じ種・同じ入力で最初から進め直し、途中の状態のハッシュが全部同じか確かめる ---------- */
  function verify() {
    const log = w.log.slice(), hs = w.hashes.slice(), w2 = newWorld(seed, true);
    BELT.sim.enter(w2); for (const b of log) BELT.sim.step(w2, b);
    let at = -1; for (let i = 0; i < hs.length; i++) if (hs[i] !== w2.hashes[i]) { at = i; break; }
    if (hs.length !== w2.hashes.length && at < 0) at = Math.min(hs.length, w2.hashes.length);
    w2.quiet = false; w = w2; BELT.view.start(w, C); BELT.hud.start(w); // 人形は同じものを使っているので、進め直した側に切り替える
    return { ok: at < 0, n: hs.length, at, frame: at < 0 ? 0 : (at + 1) * T().hashEvery };
  }

  /* ---------- 確かめ用：自動で遊ぶ（テストスクリプトから CF_BELT.bot(true)） ---------- */
  function botFn(w, i) {
    const B = BELT.BIT, p = w.pl[i]; if (!p || !p.alive || p.down) return 0; const f = p.f, k = w.frame;
    if (p.held >= 0) return (k % 8) < 2 ? B.P : 0; // 掴まれたら連打（1秒に約7回）
    const mate = w.pl.find(q => q !== p && q.down);
    if (mate) { const dx = mate.f.x - f.x; if (mate.lane !== p.lane) return k & 4 ? (mate.lane < p.lane ? B.LB : B.LF) : 0; if (Math.abs(dx) > .6) return dx > 0 ? B.R : B.L; return B.D; }
    let tg = null, bd = 1e9; for (const e of w.en) { if (!e.alive || e.f.state === 'ko' || !e.entered) continue; const d = e.grab ? 0 : Math.abs(e.f.x - f.x) + (e.lane === p.lane ? 0 : 1.5); /* 相方を掴んだ敵を先に */ if (d < bd) { bd = d; tg = e; } }
    const it = w.items.find(t => t.lane === p.lane && Math.abs(t.x - f.x) < .4);
    if (it && !p.hold && !(k & 1)) return B.P;
    if (!tg) { const pr = w.props.find(q => !q.broken && !BELT.PROPS[q.kind].hitAll && q.lane === p.lane && Math.abs(q.x - f.x) < 1.0); if (pr && (k % 12) < 2) return (pr.x > f.x ? B.R : B.L) | B.P; return B.R; }
    const dx = tg.f.x - f.x, adx = Math.abs(dx), tw = dx > 0 ? B.R : B.L;
    if (tg.lane !== p.lane && adx < 3) return (k % 10) < 2 ? (tg.lane < p.lane ? B.LB : B.LF) : 0;
    if (adx > .75) return tw;
    if (w.en.filter(e => e.alive && e.entered && Math.abs(e.f.x - f.x) < 1.2).length >= 3 && f.hp > 30 && (k % 90) === 0) return B.ALL;
    if (BELT.sim.isHeavy(p) && w.en.filter(e => e.alive && e.entered && e.f.state !== 'ko' && Math.abs(e.f.x - f.x) < 1.6).length >= 2 && (k % 30) === 0) return B.SP; // でかい物で囲まれたら大回転
    const c = (k >> 1) % 8; if (k & 1) return 0;
    if (T().normals === 'two') return c < 3 ? B.P : c < 5 ? B.S : c < 6 ? B.P : c < 7 ? B.S : [B.D | B.SP, tw | B.SP, B.SP, B.D | B.SP][(k >> 4) & 3]; // 2つの通常技＋必殺（↓・前・そのまま）
    return c < 3 ? B.P : c < 5 ? B.K : c < 6 ? B.S : c < 7 ? B.HS : (B.D | B.SP);
  }

  window.CF_BELT = {
    active: false, start, stop, back, frame, resize, pause, verify,
    get world() { return w; }, get seed() { return seed; }, get paused() { return paused; }, get music() { return MUSIC; }, showResult: () => result(), cont: () => cont(), get cpu() { return cpu; }, inputs: () => inputs(),
    bot: on => { BELT.controls.bot = on ? [botFn, botFn] : null; },
    restart: sd => begin(sd == null ? Date.now() & 0x7fffffff : sd),
    goStage: (n, sd, c) => begin(sd == null ? 1 : sd, { stage: n, carry: c || null }), next: () => nextStage(), get stageNo() { return stageNo; },
  };
  BELT.app = window.CF_BELT;
})();
