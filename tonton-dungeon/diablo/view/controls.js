/* 操作：タッチ・キーボード・ゲームパッドを、1人分の入力ビット（DIA.BIT）にまとめる。進行はこのビットだけを見る
   タッチ：左にレバー（床の上の8方向）、右に T の4ボタン（左P・右P／左K・右K）と、上下のガード・ジャンプ。必殺・起死回生・全方位は遊ぶ画面の中
   短く押して離したボタンも次のフレームで1回は押されたことにする（取りこぼし防止） */
window.DIA = window.DIA || {};
DIA.controls = (function () {
  const B = DIA.BIT, keys = {};
  let latch = [0, 0], padBits = [0, 0], panels = [], overs = [], places = [], on = false, bot = null, np = 1;
  // キー：移動 矢印/WASD、左P＝U 右P＝I 左K＝J 右K＝K、下ガード＝L、上ガード＝G、ジャンプ＝Space、必殺＝O、起死回生＝P、全方位＝H、ヒート＝E
  // パッドのヒートは □＋△（左P＋右P）の同時押し、パワークラッシュは ×＋○（左K＋右K）
  const K1 = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D',
    KeyU: 'LP', KeyI: 'RP', KeyJ: 'LK', KeyK: 'RK', KeyL: 'CR', KeyG: 'GRD', Space: 'JP', KeyO: 'SP', KeyP: 'RC', KeyH: 'ALL', KeyY: 'GIVE', KeyE: 'HEAT' }; // ヒート＝E（左P＋右P の同時押しでも出る）
  function onKey(e, down) {
    if (!on) return; if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'F2') return;
    e.stopImmediatePropagation();
    if (down && e.code === 'Escape') { e.preventDefault(); DIA.app.pause(); return; }
    if (down && e.code === 'F3') { e.preventDefault(); DIA.hud.toggleDev(); return; }
    if (down && e.code === 'F4') { e.preventDefault(); DIA.hud.toggleBoxes(); return; }
    const m = K1[e.code]; if (!m) return; e.preventDefault(); window.CF_CORE.audio();
    keys[e.code] = down ? m : null; if (down) latch[0] |= B[m];
  }
  addEventListener('keydown', e => onKey(e, true), true); addEventListener('keyup', e => onKey(e, false), true);
  addEventListener('blur', () => { for (const k in keys) keys[k] = null; });
  // ゲームパッド（標準配列）：十字/左スティック、□＝左P △＝右P ×＝左K ○＝右K L1＝下ガード R1＝ジャンプ R2＝上ガード 右スティック押し込み＝必殺 L2＝起死回生 SELECT＝全方位
  const PAD = { 2: 'LP', 3: 'RP', 0: 'LK', 1: 'RK', 4: 'CR', 5: 'JP', 7: 'GRD', 6: 'RC', 8: 'ALL', 11: 'SP', 10: 'GIVE' };
  function readPad() {
    let l = []; try { l = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean); } catch (e) { }
    padBits = [0, 1].map(n => {
      const gp = l[n]; let b = 0; if (!gp) return 0;
      const p = k => gp.buttons[k] && gp.buttons[k].pressed, ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      if (p(14) || ax < -.45) b |= B.L; if (p(15) || ax > .45) b |= B.R; if (p(12) || ay < -.45) b |= B.U; if (p(13) || ay > .45) b |= B.D;
      if (Math.hypot(ax, ay) > .93) b |= B.RUN; // スティックを倒し切る
      for (const k in PAD) if (p(+k)) b |= B[PAD[k]]; if (p(9) && !padStart[n]) DIA.app.pause(); padStart[n] = !!p(9); return b;
    });
  }
  const padStart = [false, false];
  /* ---------- タッチの欄 ---------- */
  const BTNS = [['GRD', '上ガード'], ['LP', '左P'], ['RP', '右P'], ['JP', 'ジャンプ'], ['CR', '下ガード'], ['LK', '左K'], ['RK', '右K']];
  const OVER = [['SP', '必殺'], ['RC', '起死回生<small>TAP</small>'], ['ALL', '全方位'], ['GIVE', '渡す'], ['HEAT', 'ヒート']]; // ヒートは全方位の上 // 遊ぶ画面の中：左下・下中央・右下
  function makePanel(pi) {
    const el = document.createElement('div'); el.className = 'dctl' + (np > 1 ? ' two p' + (pi + 1) : ''); const flip = pi ? -1 : 1;
    el.innerHTML = '<div class="dpad"><i></i></div><div class="dbtn">' + BTNS.map(([k, n]) => '<button data-b="' + k + '" class="d' + k + '">' + n + '</button>').join('') + '</div>';
    document.body.appendChild(el);
    const st = { el, pad: el.querySelector('.dpad'), knob: el.querySelector('.dpad i'), padId: null, dir: 0, btn: new Map() };
    const padMove = e => { const r = st.pad.getBoundingClientRect(); const x = (e.clientX - (r.left + r.width / 2)) * flip, y = (e.clientY - (r.top + r.height / 2)) * flip; // 2P の欄は180度回してある
      const d = Math.hypot(x, y), dz = r.width * .12; let b = 0; if (d > dz) { const a = Math.atan2(y, x); if (Math.cos(a) < -.38) b |= B.L; if (Math.cos(a) > .38) b |= B.R; if (Math.sin(a) < -.38) b |= B.U; if (Math.sin(a) > .38) b |= B.D; }
      if (b && d > r.width * .5) b |= B.RUN; st.pad.classList.toggle('run', !!(b & B.RUN)); // 円の外まで押し切る＝走る
      st.dir = b; latch[pi] |= b & ~B.RUN; const k = Math.min(1, d / (r.width * .4)), s = k * r.width * .3 / (d || 1); st.knob.style.transform = 'translate(' + (x * s) + 'px,' + (y * s) + 'px)'; };
    st.pad.addEventListener('pointerdown', e => { e.preventDefault(); window.CF_CORE.audio(); st.padId = e.pointerId; try { st.pad.setPointerCapture(e.pointerId); } catch (x) { } padMove(e); });
    st.pad.addEventListener('pointermove', e => { if (e.pointerId === st.padId) padMove(e); });
    const padUp = e => { if (e.pointerId !== st.padId) return; st.padId = null; st.dir = 0; st.knob.style.transform = ''; st.pad.classList.remove('run'); };
    st.pad.addEventListener('pointerup', padUp); st.pad.addEventListener('pointercancel', padUp);
    const ov = document.createElement('div'); ov.className = 'dover'; ov.innerHTML = OVER.map(([k, n]) => '<button data-b="' + k + '" class="o' + k + '">' + n + '</button>').join(''); document.body.appendChild(ov); st.ov = ov;
    // ガードは指を滑らせて上下を切り替えられる
    el.querySelectorAll('.dGRD,.dCR').forEach(g => g.addEventListener('pointermove', e => { if (!st.btn.has(e.pointerId)) return; const t = document.elementFromPoint(e.clientX, e.clientY), n = t && t.closest && t.closest('.dGRD,.dCR'); if (!n || n.parentNode !== g.parentNode) return; const bit = B[n.dataset.b]; if (st.btn.get(e.pointerId) === bit) return; st.btn.set(e.pointerId, bit); el.querySelectorAll('.dGRD,.dCR').forEach(x => x.classList.toggle('on', x === n)); }));
    [...el.querySelectorAll('button[data-b]'), ...ov.querySelectorAll('button[data-b]')].forEach(b => {
      const bit = B[b.dataset.b];
      b.addEventListener('pointerdown', e => { e.preventDefault(); window.CF_CORE.audio(); st.btn.set(e.pointerId, bit); latch[pi] |= bit; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { } });
      const up = e => { st.btn.delete(e.pointerId); b.classList.remove('on'); if (/GRD|CR/.test(b.dataset.b)) el.querySelectorAll('.dGRD,.dCR').forEach(x => x.classList.remove('on')); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    return st;
  }
  const CSS = `
.dctl{position:fixed;left:0;right:0;bottom:0;height:var(--dctl);display:none;z-index:5;background:#0b0b0d;border-top:1px solid #333;touch-action:none;user-select:none;-webkit-user-select:none;box-sizing:border-box;padding:6px 8px calc(14px + env(safe-area-inset-bottom,0px))}
body.diablo .dctl{display:flex;align-items:center;gap:10px}
body.diablo #fps{bottom:auto!important;top:calc(var(--dTop) + var(--dH) + 4px)!important;left:4px!important;font-size:10px!important}
.dpad{position:relative;flex:0 0 auto;width:min(38vw,calc(var(--dctl) - 24px));aspect-ratio:1;border-radius:50%;background:radial-gradient(#222,#151518);border:1px solid #333;touch-action:none}
.dpad i{position:absolute;left:35%;top:35%;width:30%;height:30%;border-radius:50%;background:#555;box-shadow:0 2px 4px #000;pointer-events:none}
.dpad.run{border-color:#ffd400}
.dctl.two{height:var(--dctl);gap:6px;padding:4px 6px;display:none}
body.diablo .dctl.two{display:flex}
.dctl.two.p1{bottom:var(--dsafe)}
.dctl.two.p2{top:var(--dsafe);bottom:auto;transform:rotate(180deg)}
.dctl.two .dpad{width:min(34vw,calc(var(--dctl) - 22px));margin:0 4px}
.dctl.two .dbtn{gap:4px}.dctl.two .dbtn button{height:min(calc((var(--dctl) - 20px) / 2),62px);font-size:11px}
body.diablo #backBtn{display:block!important;left:50%!important;top:var(--dback)!important;transform:translate(-50%,-50%);padding:2px 10px!important;font-size:11px!important;opacity:.6}
.dbtn{flex:1;min-width:0;display:grid;grid-template-columns:1.15fr 1fr 1fr 1fr;gap:6px;align-content:center}
.dbtn button{height:min(calc((var(--dctl) - 44px) / 2),78px);font-size:12px}
.dctl button{white-space:nowrap;letter-spacing:-.04em;border-radius:12px;border:1px solid #444;background:#1c1c22;color:#ddd;font-weight:bold;touch-action:none;padding:0}
.dctl button.on{background:#ffd400;color:#000}
.dctl .dLP,.dctl .dRP{color:#ffe08a}.dctl .dLK,.dctl .dRK{color:#9fd8ff}.dctl .dSP{color:#ff8a8a}.dctl .dRC{color:#ff6ad5;font-size:10px}.dctl .dALL{color:#5ad8ff}.dctl .dCR,.dctl .dJP{color:#bbb}
.dctl .dbtn button.dJP{grid-column:4;grid-row:1 / span 2;height:auto!important;align-self:stretch}
.dctl .dGRD,.dctl .dCR{color:#9f9!important;background:#16241a;border-color:#3a6a46}.dctl .dGRD.on,.dctl .dCR.on{background:#9f9;color:#000!important}
.dctl:not(.two){justify-content:space-between;gap:clamp(14px,4vw,32px);padding:8px max(12px,env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px))}
.dctl:not(.two) .dpad{width:min(36vw,180px,calc(var(--dctl) - 24px))}
.dctl:not(.two) .dbtn{max-width:420px;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.dctl:not(.two) .dbtn button{height:clamp(52px,calc((var(--dctl) - 36px - env(safe-area-inset-bottom,0px)) / 3),72px)}
.dctl:not(.two) .dbtn button.dJP{grid-column:1 / -1;grid-row:3;min-height:44px}
.dover{position:fixed;z-index:6;pointer-events:none;display:flex;align-items:flex-end;justify-content:space-between;padding:6px;box-sizing:border-box;user-select:none;-webkit-user-select:none}
.dover button{pointer-events:auto;touch-action:none;width:56px;height:56px;border-radius:50%;border:2px solid;background:rgba(10,10,14,.5);font-weight:bold;font-size:13px;padding:0;white-space:nowrap}
.dover .oSP{color:#ff8a8a}.dover .oALL{color:#5ad8ff;background:linear-gradient(to top,rgba(90,216,255,.35) var(--g,0%),rgba(0,0,0,.35) var(--g,0%))}.dover button.dim{opacity:.35}.dover button.on{background:#ffd400;color:#000}
.dover .oRC{width:104px;height:46px;border-radius:23px;color:#fff;background:rgba(190,30,130,.75);visibility:hidden}.dover .oRC small{display:block;font-size:9px}
.dover .oALL.unite{background:rgba(255,212,0,.85);color:#000;border-color:#fff;animation:uglow .35s infinite alternate}@keyframes uglow{to{box-shadow:0 0 16px #ffd400}}
.dover .oHEAT{position:absolute;right:6px;bottom:70px;width:64px;height:36px;border-radius:18px;font-size:12px;color:#ff9a3c;background:linear-gradient(to right,rgba(255,120,40,.45) var(--h,0%),rgba(0,0,0,.35) var(--h,0%))}.dover .oHEAT.full{color:#fff;border-color:#ffb060;animation:hglow .3s infinite alternate}.dover .oHEAT.act{color:#000;background:rgba(255,140,40,.9);border-color:#fff;animation:hglow .2s infinite alternate}@keyframes hglow{to{box-shadow:0 0 14px #ff7a20}}
.dover .oGIVE{position:absolute;left:6px;bottom:70px;width:56px;height:34px;border-radius:17px;color:#ffd400;visibility:hidden}.dover .oGIVE.ready{visibility:visible}
.dover .oRC.ready{visibility:visible;animation:dglow .45s infinite alternate}@keyframes dglow{to{background:rgba(255,106,213,.95);box-shadow:0 0 16px #ff6ad5}}
body.diablo #c{left:var(--dx)!important;top:var(--dTop)!important;width:var(--dw)!important;height:var(--dH)!important;border-radius:0!important}
body.diablo #touch,body.diablo #hud,body.diablo #dev,body.diablo #trPanel,body.diablo #cabDeco,body.diablo #bez,body.diablo #fmid,body.diablo #faceTop,body.diablo #rot,body.diablo #boxCv{display:none!important}
#diaMenu{position:fixed;inset:0;display:none;z-index:30;align-items:center;justify-content:center;background:rgba(0,0,0,.55)}
#diaMenu.on{display:flex}
#diaMenu>div{background:#141418;border:1px solid #444;border-radius:14px;padding:16px 18px;min-width:240px;max-width:90vw;color:#eee;font:14px/1.6 system-ui,sans-serif}
#diaMenu h3{margin:0 0 8px;font-size:18px}#diaMenu table{border-collapse:collapse;margin:4px 0 10px}#diaMenu td{padding:1px 10px 1px 0}#diaMenu td+td{text-align:right;color:#ffd400}
#diaMenu .row{display:flex;flex-wrap:wrap;gap:8px}#diaMenu button{padding:8px 12px;border-radius:10px;border:1px solid #555;background:#22222a;color:#eee;font-weight:bold}
#diaMenu small{color:#aaa;display:block;margin-top:6px}
#diaMenu>div{max-height:88vh;overflow:auto;box-sizing:border-box}#diaMenu .inv{margin:6px 0}#diaMenu .it{display:block;width:100%;text-align:left;margin:3px 0;padding:6px 8px;font-weight:normal;font-size:13px}#diaMenu .it.sel{border-color:#ffd400;background:#2c2a1c}#diaMenu .det{font-size:12px;color:#ccc;margin:4px 0}#diaMenu .det.sel{background:#1e1e26;border:1px solid #444;border-radius:8px;padding:6px 8px}`;
  let styled = false;
  function start(n) {
    np = n || 1; on = true; latch = [0, 0]; for (const k in keys) keys[k] = null;
    if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); styled = true; }
    panels.forEach(p => { p.el.remove(); p.ov.remove(); }); panels = Array.from({ length: np }, (_, i) => makePanel(i)); place(places);
  }
  function stop() { on = false; panels.forEach(p => { p.el.remove(); p.ov.remove(); }); panels = []; places = []; bot = null; }
  // 遊ぶ画面の中のボタンを置く（list＝人ごとの { x, y, w, h, rot }）
  function place(list) { places = list || []; panels.forEach((p, i) => { const r = places[i]; if (!r) return; Object.assign(p.ov.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', transform: r.rot ? 'rotate(180deg)' : '' }); }); }
  // 使える・使えないの表示
  function update(w) { const t = DIA.TUNING; panels.forEach((p, i) => { const q = w.pl[i]; if (!q) return; const f = q.f;
    p.ov.querySelector('.oRC').classList.toggle('ready', !!(f.rage && !f.rageUsed && !q.down)); p.ov.style.visibility = w.st.choose ? 'hidden' : ''; // 強化を選んでいる間は隠す
    const u = DIA.sim.uniteReady(w), a = p.ov.querySelector('.oALL'); a.classList.toggle('unite', u); if (a.textContent !== (u ? '合体' : '全方位')) a.textContent = u ? '合体' : '全方位';
    a.classList.toggle('dim', !u && (q.down || q.rage < DIA.sim.allCost(q))); a.style.setProperty('--g', Math.min(100, q.rage / DIA.sim.allCost(q) * 100) + '%'); p.ov.querySelector('.oGIVE').classList.toggle('ready', DIA.sim.canGive(w, q)); p.ov.querySelector('.oSP').classList.toggle('dim', q.down);
    const hb = p.ov.querySelector('.oHEAT'), hf = q.heatT > 0 ? q.heatT / t.heatF : q.heat / t.heatMax, ht = q.heatT > 0 ? 'スマッシュ' : 'ヒート'; hb.style.setProperty('--h', Math.min(100, hf * 100) + '%'); hb.classList.toggle('act', q.heatT > 0); hb.classList.toggle('full', !q.heatT && q.heat >= t.heatMax); hb.classList.toggle('dim', q.down || (!q.heatT && q.heat < t.heatMax)); if (hb.textContent !== ht) hb.textContent = ht; }); }
  function sample(w) {
    readPad(); const out = [];
    for (let i = 0; i < np; i++) {
      let b = padBits[i] | latch[i]; latch[i] = 0;
      if (!i) for (const k in keys) if (keys[k]) b |= B[keys[k]];
      const p = panels[i]; if (p) { b |= p.dir; for (const v of p.btn.values()) b |= v; }
      out.push(bot ? bot(w, i) : b);
    }
    return out;
  }
  return { start, stop, sample, place, update, set bot(b) { bot = b; }, get bot() { return bot; } };
})();
