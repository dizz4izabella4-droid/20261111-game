/* 見た目の層：音。ガラスの割れる音は、ガラスブレイカー（glass/index.html）の作り方をそのまま移したもの
   ・録音素材（gl・gh・sh）を少しずつ速さを変えて鳴らす（smp）
   ・合成：パキッ（glassSnap）、チリン（非整数倍の部分音を前もって作る ping）、床で跳ねる（shardBounce）、破片の雨（sTinkle）
   大きさ（size 0.5〜1.5）で高さ・長さを変え、毎回ばらつかせる。同時に鳴る「音」は voiceMax まで（大きな割れを優先）
   乱数は Math.random（見た目の層なので進行に関係しない） */
window.BELT = window.BELT || {};
BELT.sound = (function () {
  let AC = null, master = null, revIn = null, noiseBuf = null, pingBufs = null, nodes = 0; const bufs = {}, active = [];
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const FILES = { gl: 5, gh: 5, sh: 1 };
  function init() {
    if (AC) return; AC = window.CF_CORE.audio(); if (!AC) return;
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .2;
    master = AC.createGain(); master.gain.value = .8; master.connect(comp); comp.connect(AC.destination);
    const len = Math.floor(AC.sampleRate * 1.2), ir = AC.createBuffer(2, len, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    const conv = AC.createConvolver(); conv.buffer = ir; revIn = AC.createGain(); const ro = AC.createGain(); ro.gain.value = .32; revIn.connect(conv); conv.connect(ro); ro.connect(comp);
    const nl = AC.sampleRate * 2; noiseBuf = AC.createBuffer(1, nl, AC.sampleRate); const nd = noiseBuf.getChannelData(0); for (let j = 0; j < nl; j++) nd[j] = Math.random() * 2 - 1;
    makePings();
    for (const k in FILES) { bufs[k] = []; for (let i = 0; i < FILES[k]; i++) fetch('diablo/assets/snd/glass_' + k + i + '.wav').then(r => r.arrayBuffer()).then(ab => AC.decodeAudioData(ab, b => { bufs[k][i] = b; }, () => { })).catch(() => { }); }
  }
  function makePings() {
    pingBufs = []; const sr = AC.sampleRate, Rr = [1, 2.32, 4.25, 6.63, 9.38], A = [1, .55, .32, .18, .09], len = Math.floor(sr * .45);
    for (let b = 0; b < 6; b++) { const f0 = 1500 + b * 520 + Math.random() * 200, buf = AC.createBuffer(1, len, sr), d = buf.getChannelData(0), ph = Rr.map(() => Math.random() * 6.2832);
      for (let i = 0; i < len; i++) { const tt = i / sr; let v = 0; for (let k = 0; k < Rr.length; k++) { const fk = f0 * Rr[k]; if (fk > sr * .45) continue; v += A[k] * Math.sin(6.2832 * fk * tt + ph[k]) * Math.exp(-tt * (9 + k * 7)); } d[i] = v * Math.min(1, tt / .0008) * .35; }
      pingBufs.push({ buf, f0 }); }
  }
  const done = s => { nodes++; s.onended = () => { nodes--; }; };
  function nz(t, dur, o) { if (!AC || nodes > 46) return; const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = o.type || 'lowpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f || 1000, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    const g = AC.createGain(), a = o.a || .002; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, o.g || .4), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 1.5); s.stop(t + dur + .03); done(s); }
  function tn(t, fr, dur, o) { if (!AC || nodes > 46) return; const s = AC.createOscillator(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(fr, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    const g = AC.createGain(), a = o.a || .002; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, o.g || .3), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(g); g.connect(master); s.start(t); s.stop(t + dur + .03); done(s); }
  function ping(t, f, dur, g, pan) { if (!AC || nodes > 46 || !pingBufs) return; const pb = pingBufs[Math.floor(Math.random() * pingBufs.length)], s = AC.createBufferSource(); s.buffer = pb.buf; s.playbackRate.value = clamp(f / pb.f0, .6, 3);
    const e = AC.createGain(); e.gain.setValueAtTime(g * 1.4, t); e.gain.exponentialRampToValueAtTime(.0001, t + dur + .06); let n = e; s.connect(e);
    if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = clamp((pan || 0) + rnd(-.3, .3), -1, 1); e.connect(p); n = p; } n.connect(master); s.start(t); s.stop(t + dur + .08); done(s); }
  function smp(name, o) { if (!AC || nodes > 46) return; const live = (bufs[name] || []).filter(Boolean); if (!live.length) return; const s = AC.createBufferSource(); s.buffer = live[Math.floor(Math.random() * live.length)];
    s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - .5) * (o.jit == null ? .06 : o.jit)); let n = s; const t = o.t || AC.currentTime;
    if (o.hp) { const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; n.connect(f); n = f; }
    if (o.lp) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; n.connect(f); n = f; }
    const g = AC.createGain(); g.gain.value = o.g == null ? 1 : o.g; n.connect(g); n = g;
    if (o.pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = o.pan; n.connect(p); n = p; }
    n.connect(master); if (o.rev) { const rg = AC.createGain(); rg.gain.value = o.rev; n.connect(rg); rg.connect(revIn); }
    if (o.dur) { g.gain.setValueAtTime(o.g == null ? 1 : o.g, t + Math.max(0, o.dur - .07)); g.gain.linearRampToValueAtTime(.0001, t + o.dur); s.start(t, 0, o.dur * (o.rate || 1) + .03); } else s.start(t); done(s); }
  function glassSnap(t, size) { nz(t, .035, { type: 'highpass', f: 5200, f2: 9500, g: .34 * size, a: .001 }); nz(t + .004, .11, { type: 'bandpass', f: 3600, f2: 1300, q: .7, g: .2 * size, a: .002 }); tn(t, 220 * (1.2 - .2 * size), .1, { f2: 70, g: .22 * size, a: .001 });
    for (let i = 0; i < 3; i++) nz(t + .012 + i * rnd(.012, .03), .014, { type: 'highpass', f: rnd(6000, 9000), g: .2 * size, a: .0008 }); }
  function shardBounce(t0, g, pan) { let gap = rnd(.11, .16), t = t0, f = rnd(4200, 6200), gg = g; for (let i = 0; i < 6; i++) { ping(t, f, .1, gg, pan); t += gap; gap *= .62; gg *= .62; f *= rnd(.9, .97); } }
  function sTinkle(t0, n, span, lo, hi, g, pan) { for (let i = 0; i < n; i++) { const u = Math.pow(Math.random(), 1.9); ping(t0 + u * span, rnd(lo, hi) * (1 - .18 * u), rnd(.06, .14), g * rnd(.5, 1) * (1 - .55 * u), pan); } }
  // 同時に鳴る音の上限（優先度の高い音は割り込める）
  function slot(pri, len) { if (!AC) return false; const now = AC.currentTime; for (let i = active.length - 1; i >= 0; i--) if (active[i].end < now) active.splice(i, 1);
    if (active.length >= BELT.TUNING.voiceMax) { const lo = active.reduce((m, a) => a.pri < m.pri ? a : m, active[0]); if (lo.pri >= pri) return false; active.splice(active.indexOf(lo), 1); }
    active.push({ pri, end: now + len }); return true; }
  // ガラスが割れる。size：0.5 小〜1.5 大。pan：−1 左〜1 右
  function glass(size, pan) {
    init(); if (!slot(size >= 1.2 ? 3 : 2, .6 + size * .5)) return; const t = AC.currentTime + .01, p = 1 + (Math.random() - .5) * .14;
    glassSnap(t, size);
    if (size >= .9) smp('sh', { rate: (1.15 - size * .15) * p, g: .55 + size * .3, pan, rev: .25, jit: .05, dur: .5 + size * .5 });
    smp('gh', { rate: (1.25 - size * .3) * p, g: .5 + size * .25, pan, lp: 7000 });
    smp('gl', { rate: (1.4 - size * .3) * p, g: .5, pan, rev: .2 });
    sTinkle(t + .12, Math.round(3 + size * 5), .4 + size * .5, 3200, 8200, .045 + size * .02, pan);
    if (size >= .9) shardBounce(t + rnd(.25, .4), .05, pan);
  }
  function crack(size, pan) { init(); if (!slot(1, .2)) return; const t = AC.currentTime + .005; for (let i = 0; i < 3; i++) nz(t + rnd(0, .1), .02, { type: 'highpass', f: rnd(4000, 7500), g: .2 }); smp('gl', { rate: 1.9, g: .3, hp: 1500, dur: .14, pan }); }
  function thud(kind, size, pan) { init(); if (!slot(1, .3)) return; const t = AC.currentTime + .005;
    if (kind === 'metal' || kind === 'metalBig') { tn(t, kind === 'metalBig' ? 180 : 420, .25, { type: 'triangle', f2: 120, g: .18 }); tn(t, 1260 * rnd(.95, 1.05), .3, { g: .06 }); nz(t, .06, { type: 'bandpass', f: 2500, q: 2, g: .2 }); }
    else if (kind === 'smoke') { nz(t, .9, { type: 'bandpass', f: 1800, f2: 600, q: .6, g: .25, a: .01 }); tn(t, 90, .2, { f2: 50, g: .2 }); }
    else { nz(t, .12, { type: 'lowpass', f: 900 * rnd(.9, 1.1), g: .4 }); tn(t, 140 * (1.3 - size * .3), .12, { f2: 60, g: .2 }); } }
  function gun(pan) { init(); if (!slot(2, .4)) return; const t = AC.currentTime + .005; nz(t, .18, { type: 'lowpass', f: 3000, f2: 300, g: .6, a: .001 }); tn(t, 90, .2, { f2: 40, g: .4 }); }
  // 掴まれた：服をつかむ「ガッ」＋危険を知らせる2回の高い音
  function grab(pan) { init(); if (!slot(3, .4)) return; const t = AC.currentTime + .005; nz(t, .09, { type: 'bandpass', f: 1100, f2: 400, q: .8, g: .5, a: .001 }); tn(t, 110, .16, { f2: 55, g: .35 });
    for (let i = 0; i < 2; i++) tn(t + .09 + i * .13, 880, .09, { type: 'square', f2: 1180, g: .11, a: .004 }); }
  // ピンチの心音（ドクン、ドクン）
  function beat() { init(); if (!slot(1, .4)) return; const t = AC.currentTime + .005; tn(t, 62, .13, { f2: 40, g: .45 }); tn(t + .17, 56, .12, { f2: 36, g: .32 }); }
  // コンボの打撃に重ねる「キン」：ヒット数が増えるほど半音ずつ高くなる（24ヒットで2オクターブ上で止まる）
  function combo(n, pan) { init(); if (!AC || nodes > 40) return; const t = AC.currentTime + .003, f = 520 * Math.pow(2, Math.min(24, Math.max(0, n - 2)) / 12);
    tn(t, f, .07, { type: 'triangle', g: .07, a: .001 }); ping(t, f * 2.1, .06, .03, pan); }
  // ダンジョンの出来事の効果音（合成。ファイルなし）。sim が出す出来事 e を受け取り、音のない出来事に音を付ける
  // 既に C.sfx などで鳴っている出来事（打撃・壁・ガラス・木箱など）は render.js 側で鳴るので、ここでは足さない
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI 番号 → Hz
  function arp(t, notes, step, o) { notes.forEach((n, i) => { tn(t + i * step, NOTE(n), o.len || .16, { type: o.type || 'triangle', g: o.g || .16, a: .003 }); if (o.ping) ping(t + i * step, NOTE(n) * 2, .1, .03, o.pan); }); }
  function dg(e, pan) {
    if (!e) return; const k = e.t;
    switch (k) {
      case 'level': init(); if (!slot(3, .8)) return; arp(AC.currentTime + .01, [72, 76, 79, 84], .09, { g: .17, ping: 1, pan }); break;
      case 'perk': case 'chosen': init(); if (!slot(2, .4)) return; arp(AC.currentTime + .01, k === 'perk' ? [67, 74, 79] : [72, 79], .07, { type: 'sine', g: .14 }); break;
      case 'choose': init(); if (!slot(2, .4)) return; arp(AC.currentTime + .01, [64, 71], .1, { type: 'sine', g: .1, len: .2 }); break;
      case 'pick': case 'share': init(); if (!slot(2, .3)) return; { const t = AC.currentTime + .005; tn(t, 660, .1, { type: 'sine', f2: 880, g: .16 }); tn(t + .08, 990, .14, { type: 'sine', g: .12 }); } break;
      case 'bag': case 'spare': { init(); if (!slot(2, .4)) return; const t = AC.currentTime + .005, r = (e.it && e.it.rar) | 0; ping(t, 3200 + r * 500, .1, .05, pan); tn(t, 1320 + r * 150, .06, { type: 'square', g: .06, a: .001 });
        if (r >= 1) tn(t + .06, 1760 + r * 150, .1, { type: 'triangle', g: .07 }); if (r >= 2) tn(t + .12, 2349, .16, { type: 'triangle', g: .08 }); if (r >= 3) { arp(t + .18, [79, 84, 88, 91], .06, { g: .1, ping: 1, pan }); nz(t + .18, .5, { type: 'highpass', f: 7000, g: .05, a: .05 }); } } break;
      case 'bagFull': case 'weaker': init(); if (!slot(1, .2)) return; { const t = AC.currentTime + .005; tn(t, 220, .09, { type: 'square', f2: 180, g: .09 }); tn(t + .1, 196, .09, { type: 'square', f2: 150, g: .08 }); } break;
      case 'equip': init(); if (!slot(2, .3)) return; { const t = AC.currentTime + .005; nz(t, .06, { type: 'bandpass', f: 2600, f2: 1200, q: 1.2, g: .22, a: .001 }); tn(t + .02, 520, .1, { type: 'triangle', f2: 780, g: .1 }); } break;
      case 'stairs': init(); if (!slot(3, .8)) return; arp(AC.currentTime + .01, [60, 64, 67, 72], .12, { g: .12, len: .3, type: 'sine', ping: 1, pan }); break;
      case 'descend': init(); if (!slot(3, .8)) return; { const t = AC.currentTime + .005; tn(t, 300, .7, { type: 'sine', f2: 70, g: .2 }); nz(t, .7, { type: 'lowpass', f: 1800, f2: 150, g: .22, a: .05 }); } break;
      case 'floor': init(); if (!slot(2, .5)) return; { const t = AC.currentTime + .005; tn(t, 98, .35, { type: 'triangle', f2: 65, g: .22 }); nz(t, .3, { type: 'lowpass', f: 700, g: .2 }); } break;
      case 'arena': case 'wave': init(); if (!slot(3, .6)) return; { const t = AC.currentTime + .005; tn(t, 110, .5, { type: 'sawtooth', f2: 82, g: .1 }); tn(t, 165, .5, { type: 'sawtooth', f2: 124, g: .06 }); nz(t, .25, { type: 'lowpass', f: 600, g: .3 }); tn(t + .24, 220, .22, { type: 'square', g: .07 }); } break;
      case 'cleared': case 'arenaOK': init(); if (!slot(3, .7)) return; arp(AC.currentTime + .01, [67, 71, 74, 79], .08, { g: .15, ping: 1, pan }); break;
      case 'challenge': init(); if (!slot(2, .4)) return; { const t = AC.currentTime + .005; for (let i = 0; i < 2; i++) tn(t + i * .12, 988, .08, { type: 'square', g: .07 }); } break;
      case 'challengeFail': init(); if (!slot(3, .6)) return; { const t = AC.currentTime + .005; tn(t, 262, .25, { type: 'sawtooth', f2: 196, g: .12 }); tn(t + .2, 196, .4, { type: 'sawtooth', f2: 131, g: .12 }); } break;
      case 'heatReady': case 'uniteReady': init(); if (!slot(2, .5)) return; { const t = AC.currentTime + .005; tn(t, 440, .35, { type: 'sine', f2: 880, g: .14 }); ping(t + .2, 3600, .2, .06, pan); tn(t + .25, 1320, .18, { type: 'triangle', g: .08 }); } break;
      case 'heatEnd': init(); if (!slot(1, .4)) return; { const t = AC.currentTime + .005; tn(t, 520, .4, { type: 'sine', f2: 180, g: .12 }); nz(t, .35, { type: 'lowpass', f: 2500, f2: 300, g: .1 }); } break;
      case 'unite': init(); if (!slot(3, 1)) return; { const t = AC.currentTime + .005; tn(t, 90, .6, { type: 'sine', f2: 45, g: .35 }); nz(t, .5, { type: 'lowpass', f: 2200, f2: 200, g: .35, a: .003 }); arp(t + .05, [60, 67, 72, 76, 79], .06, { g: .12, ping: 1, pan }); } break;
      case 'hurt': init(); if (!slot(1, .2)) return; { const t = AC.currentTime + .003; tn(t, 150, .14, { type: 'sine', f2: 55, g: .3 }); nz(t, .07, { type: 'lowpass', f: 1400, f2: 400, g: .22 }); } break;
      case 'second': init(); if (!slot(3, .6)) return; { const t = AC.currentTime + .005; tn(t, 62, .12, { f2: 40, g: .4 }); tn(t + .16, 70, .12, { f2: 44, g: .32 }); tn(t + .3, 523, .3, { type: 'triangle', f2: 784, g: .12 }); } break;
      case 'down': init(); if (!slot(3, .8)) return; { const t = AC.currentTime + .005; tn(t, 392, .5, { type: 'sawtooth', f2: 98, g: .13 }); nz(t, .3, { type: 'lowpass', f: 900, f2: 120, g: .3 }); } break;
      case 'revive': case 'rescue': init(); if (!slot(3, .8)) return; arp(AC.currentTime + .01, [60, 67, 72, 76], .08, { type: 'sine', g: .15, len: .22, ping: 1, pan }); break;
      case 'over': init(); if (!slot(3, 1.4)) return; { const t = AC.currentTime + .005; [[311, 0], [261, .28], [233, .56], [196, .84]].forEach(([f, d]) => tn(t + d, f, .5, { type: 'sawtooth', f2: f * .95, g: .1 })); tn(t + .84, 98, 1, { type: 'sine', f2: 49, g: .25 }); } break;
      case 'rest': init(); if (!slot(2, .8)) return; arp(AC.currentTime + .01, [64, 67, 71], .15, { type: 'sine', g: .1, len: .5 }); break;
      case 'vault': init(); if (!slot(2, .7)) return; { const t = AC.currentTime + .005; nz(t, .15, { type: 'bandpass', f: 800, f2: 300, q: 1.5, g: .3 }); tn(t, 75, .4, { f2: 55, g: .25 }); ping(t + .2, 4000, .15, .05, pan); } break;
      case 'nest': init(); if (!slot(2, .8)) return; { const t = AC.currentTime + .005; tn(t, 70, .7, { type: 'sawtooth', f2: 50, g: .12 }); tn(t + .05, 74, .7, { type: 'sawtooth', f2: 54, g: .1 }); nz(t, .6, { type: 'bandpass', f: 400, f2: 900, q: 2, g: .12, a: .2 }); } break;
      case 'toss': init(); if (!slot(1, .2)) return; { const t = AC.currentTime + .003; nz(t, .12, { type: 'bandpass', f: 500, f2: 2400, q: .8, g: .16, a: .02 }); } break;
      case 'screw': init(); if (!slot(2, .3)) return; { const t = AC.currentTime + .003; tn(t, 300, .22, { type: 'sawtooth', f2: 1500, g: .08 }); nz(t, .2, { type: 'highpass', f: 2500, f2: 6000, g: .12 }); } break;
      case 'boom': init(); if (!slot(2, .6)) return; { const t = AC.currentTime + .003; tn(t, 110, .4, { type: 'sine', f2: 38, g: .4 }); nz(t, .35, { type: 'lowpass', f: 2400, f2: 150, g: .4, a: .002 }); } break;
      case 'bossKO': init(); if (!slot(3, 1.4)) return; { const t = AC.currentTime + .005; tn(t, 80, 1, { type: 'sine', f2: 28, g: .45 }); nz(t, .9, { type: 'lowpass', f: 3000, f2: 100, g: .4, a: .002 }); arp(t + .35, [60, 64, 67, 72, 76, 79], .09, { g: .13, ping: 1, pan }); } break;
      case 'clueBoss': init(); if (!slot(2, .5)) return; { const t = AC.currentTime + .005; tn(t, 130, .5, { type: 'sawtooth', f2: 98, g: .12 }); ping(t + .05, 2600, .3, .06, pan); } break;
      case 'tenStep': init(); if (!slot(1, .15)) return; { const t = AC.currentTime + .003, n = Math.min(10, e.n | 0); tn(t, 600 + n * 80, .06, { type: 'square', g: .06, a: .001 }); } break;
      case 'elecGo': init(); if (!slot(2, .4)) return; { const t = AC.currentTime + .003; nz(t, .25, { type: 'highpass', f: 3000, f2: 9000, g: .18, a: .001 }); tn(t, 900, .2, { type: 'sawtooth', f2: 200, g: .08 }); } break;
      case 'pcrush': init(); if (!slot(2, .4)) return; { const t = AC.currentTime + .003; tn(t, 120, .25, { type: 'sine', f2: 45, g: .3 }); nz(t, .1, { type: 'lowpass', f: 1600, g: .3 }); } break;
    }
  }
  return { init, dg, glass, crack, thud, gun, grab, beat, combo, get voices() { return active.length; } };
})();
