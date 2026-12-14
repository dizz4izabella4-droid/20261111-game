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
    for (const k in FILES) { bufs[k] = []; for (let i = 0; i < FILES[k]; i++) fetch('belt/assets/snd/glass_' + k + i + '.wav').then(r => r.arrayBuffer()).then(ab => AC.decodeAudioData(ab, b => { bufs[k][i] = b; }, () => { })).catch(() => { }); }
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
  return { init, glass, crack, thud, gun, grab, beat, combo, get voices() { return active.length; } };
})();
