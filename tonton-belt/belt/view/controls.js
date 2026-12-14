/* 操作：タッチ・キーボード・ゲームパッドを、1人分 16bit の入力（BELT.BIT）にまとめる。進行はこのビットだけを見る
   短く押して離したボタンも次のフレームで1回は押されたことにする（取りこぼし防止）
   タッチの欄：左にレバー、その右に「奥へ／手前へ」（縦に並べる）、右に G のボタン（通常技が2つのときは P・S・必殺・RC・全方位。5ボタンのときは 上 P・K・S、下 HS・D・必殺）。
   2P の欄は画面の上に置き、180度回す（2P の手元から見て同じ並び） */
window.BELT = window.BELT || {};
BELT.controls = (function () {
  const B = BELT.BIT;
  const held = [0, 0], latch = [0, 0], padBits = [0, 0], keys = {};
  // 通常技が2つのときは K・HS のキー/ボタンを近道に使う（K＝S＋必殺、HS＝P＋S＋必殺）。D のキーは使わない
  const bitOf = n => n === 'SS' ? (B.S | B.SP) : n === 'TR' ? (B.P | B.S | B.SP) : B[n];
  const remap = n => BELT.TUNING.normals === 'two' ? (n === 'K' ? 'SS' : n === 'HS' ? 'TR' : n) : n;
  let panels = [], np = 1, on = false, bot = null;
  // キーボード：1人なら 矢印/WASD と J K L I O P ほか。2人なら 1P＝WASD 側、2P＝矢印＋テンキー
  const K1 = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D',
    KeyJ: 'P', KeyK: 'K', KeyL: 'S', KeyI: 'HS', KeyO: 'DU', KeyP: 'SP', Space: 'RC', KeyQ: 'LB', KeyE: 'LF', KeyU: 'ALL' };
  const K2 = { KeyA: [0, 'L'], KeyD: [0, 'R'], KeyW: [0, 'U'], KeyS: [0, 'D'], KeyF: [0, 'P'], KeyG: [0, 'K'], KeyH: [0, 'S'], KeyT: [0, 'HS'], KeyY: [0, 'DU'], KeyR: [0, 'SP'], KeyV: [0, 'RC'], KeyQ: [0, 'LB'], KeyE: [0, 'LF'], KeyC: [0, 'ALL'],
    ArrowLeft: [1, 'L'], ArrowRight: [1, 'R'], ArrowUp: [1, 'U'], ArrowDown: [1, 'D'], Numpad4: [1, 'P'], Numpad5: [1, 'K'], Numpad6: [1, 'S'], Numpad8: [1, 'HS'], Numpad9: [1, 'DU'], Numpad7: [1, 'SP'], Numpad0: [1, 'RC'], Numpad1: [1, 'LB'], Numpad3: [1, 'LF'], Numpad2: [1, 'ALL'] };
  const keyOf = c => { const m = np === 2 ? K2[c] || null : K1[c] ? [0, K1[c]] : null; return m ? [m[0], remap(m[1])] : null; };
  function onKey(e, down) {
    if (!on) return; if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'F2') return; // フレームレート表示は今のまま
    e.stopImmediatePropagation(); // 対戦の入力・ポーズへは渡さない
    if (down && e.code === 'Escape') { e.preventDefault(); BELT.app.pause(); return; }
    if (down && e.code === 'F3') { e.preventDefault(); BELT.hud.toggleDev(); return; }
    if (down && e.code === 'F4') { e.preventDefault(); BELT.hud.toggleBoxes(); return; }
    const m = keyOf(e.code); if (!m) return; e.preventDefault(); window.CF_CORE.audio();
    keys[e.code] = down ? m : null; if (down) latch[m[0]] |= bitOf(m[1]);
  }
  addEventListener('keydown', e => onKey(e, true), true); addEventListener('keyup', e => onKey(e, false), true);
  addEventListener('blur', () => { for (const k in keys) keys[k] = null; held[0] = held[1] = 0; });
  // ゲームパッド（標準配列）：十字/左スティック、□＝P △＝K ×＝S ○＝HS R1＝D R2＝必殺 L1＝奥 L2＝手前 SELECT＝全方位 R3＝RC
  const PAD = { 2: 'P', 3: 'K', 0: 'S', 1: 'HS', 5: 'DU', 7: 'SP', 4: 'LB', 6: 'LF', 8: 'ALL', 11: 'RC' };
  function readPads() {
    let l = []; try { l = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean); } catch (e) { }
    for (let i = 0; i < 2; i++) { const gp = l[i]; let b = 0; if (gp) { const p = n => gp.buttons[n] && gp.buttons[n].pressed, ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      if (p(14) || ax < -.5) b |= B.L; if (p(15) || ax > .5) b |= B.R; if (p(12) || ay < -.6) b |= B.U; if (p(13) || ay > .6) b |= B.D;
      for (const n in PAD) if (p(+n)) b |= bitOf(remap(PAD[n])); if (p(9)) BELT.app.pause(); }
      padBits[i] = b; }
  }
  /* ---------- タッチの欄 ---------- */
  // SS・TR は通常技が2つのときだけの近道ボタン（1回の押しで2つ・3つのボタンを同時に押したことになる＝S＋必殺・P＋S＋必殺。スティックの向きと合わせて ↓＝渦、前＝投げ）
  const BTNS = [['P', 'P'], ['K', 'K'], ['S', 'S'], ['HS', 'HS'], ['DU', 'D'], ['SP', '必殺'], ['SS', 'S<br>必殺'], ['RC', 'RC'], ['ALL', '全方位'], ['TR', 'PS<br>必殺']];
  const TWO_ONLY = ['SS', 'TR'], FIVE_ONLY = ['K', 'HS', 'DU'];
  function makePanel(pi, top) {
    const el = document.createElement('div'); el.className = 'bctl' + (top ? ' top' : ''); el.dataset.p = pi;
    el.innerHTML = '<div class="bpad"><i></i></div><div class="blane"><button data-b="LB">奥へ</button><button data-b="LF">手前へ</button></div><div class="bbtn">' +
      BTNS.filter(([k]) => BELT.TUNING.normals === 'two' ? !FIVE_ONLY.includes(k) : !TWO_ONLY.includes(k)).map(([k, n]) => '<button data-b="' + k + '" class="b' + k + '">' + n + '</button>').join('') + '</div>';
    document.body.appendChild(el);
    const st = { el, pi, pad: el.querySelector('.bpad'), knob: el.querySelector('.bpad i'), padId: null, dir: 0, btn: new Map() };
    // レバー：触った位置から中心までの向き（8方向）
    const padMove = e => { const r = st.pad.getBoundingClientRect(); let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2); if (top) { x = -x; y = -y; }
      const d = Math.hypot(x, y), dz = r.width * .14; let b = 0; if (d > dz) { const a = Math.atan2(y, x); if (Math.cos(a) < -.38) b |= B.L; if (Math.cos(a) > .38) b |= B.R; if (Math.sin(a) < -.38) b |= B.U; if (Math.sin(a) > .38) b |= B.D; }
      st.dir = b; latch[pi] |= b; const k = Math.min(1, d / (r.width * .4)), s = k * r.width * .3 / (d || 1); st.knob.style.transform = 'translate(' + (x * s) + 'px,' + (y * s) + 'px)'; };
    st.pad.addEventListener('pointerdown', e => { e.preventDefault(); window.CF_CORE.audio(); st.padId = e.pointerId; try { st.pad.setPointerCapture(e.pointerId); } catch (x) { } padMove(e); });
    st.pad.addEventListener('pointermove', e => { if (e.pointerId === st.padId) padMove(e); });
    const padUp = e => { if (e.pointerId !== st.padId) return; st.padId = null; st.dir = 0; st.knob.style.transform = ''; };
    st.pad.addEventListener('pointerup', padUp); st.pad.addEventListener('pointercancel', padUp);
    el.querySelectorAll('button[data-b]').forEach(b => {
      const bit = b.dataset.b === 'SS' ? (B.S | B.SP) : b.dataset.b === 'TR' ? (B.P | B.S | B.SP) : B[b.dataset.b];
      b.addEventListener('pointerdown', e => { e.preventDefault(); window.CF_CORE.audio(); st.btn.set(e.pointerId + ':' + bit, bit); latch[pi] |= bit; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { } });
      const up = e => { st.btn.delete(e.pointerId + ':' + bit); b.classList.remove('on'); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    return st;
  }
  const CSS = `
.bctl{position:fixed;left:0;right:0;bottom:0;height:var(--bctl);display:none;z-index:5;background:#0b0b0d;border-top:1px solid #333;touch-action:none;user-select:none;-webkit-user-select:none;box-sizing:border-box;padding:6px 8px calc(6px + env(safe-area-inset-bottom,0px))}
.bctl.top{top:0;bottom:auto;transform:rotate(180deg);border-top:none;border-bottom:1px solid #333}
body.belt .bctl{display:flex;align-items:flex-end;gap:8px;padding-bottom:calc(14px + env(safe-area-inset-bottom,0px))}
body.belt #fps{bottom:auto!important;top:calc(var(--bTop) + var(--bH) + 4px)!important;left:4px!important;font-size:10px!important}
.bpad{position:relative;flex:0 0 auto;width:min(36vw,calc(var(--bctl) - 20px));aspect-ratio:1;border-radius:50%;background:radial-gradient(#222,#151518);border:1px solid #333;touch-action:none}
.bpad i{position:absolute;left:35%;top:35%;width:30%;height:30%;border-radius:50%;background:#555;box-shadow:0 2px 4px #000;pointer-events:none}
.blane{display:flex;flex-direction:column;gap:6px;flex:0 0 auto}
.blane button{width:min(15vw,64px);height:calc((var(--bctl) - 40px) / 2);max-height:58px;font-size:12px}
.bbtn{flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;align-content:center}
.bbtn button{height:min(calc((var(--bctl) - 40px) / 2),58px);font-size:13px}
.bbtn button.bSS,.bbtn button.bTR{line-height:1.15;font-size:12px}
.bctl button{border-radius:12px;border:1px solid #444;background:#1c1c22;color:#ddd;font-weight:bold;touch-action:none;padding:0}
.bctl button.on{background:#ffd400;color:#000}
.bctl .bTR.rdy{border-color:#ff9a3a;box-shadow:0 0 10px #ff9a3a;background:#3a2410}.bctl .bSP{color:#ff8a8a}.bctl .bSS{color:#ffb86b}.bctl .bTR{color:#ff9a3a}.bctl .bRC{color:#ff6ad5}.bctl .bALL{color:#5ad8ff}.blane button{color:#bde}
body.belt #c{left:var(--mx)!important;top:var(--bTop)!important;width:var(--mw)!important;height:var(--bH)!important;border-radius:0!important}
body.belt #touch,body.belt #hud,body.belt #dev,body.belt #trPanel,body.belt #cabDeco,body.belt #bez,body.belt #fmid,body.belt #faceTop,body.belt #rot,body.belt #boxCv{display:none!important}
#beltMenu{position:fixed;inset:0;display:none;z-index:30;align-items:center;justify-content:center;background:rgba(0,0,0,.55)}
#beltMenu.on{display:flex}
#beltMenu>div{background:#141418;border:1px solid #444;border-radius:14px;padding:16px 18px;min-width:240px;max-width:90vw;color:#eee;font:14px/1.6 system-ui,sans-serif}
#beltMenu h3{margin:0 0 8px;font-size:18px}#beltMenu table{border-collapse:collapse;margin:4px 0 10px}#beltMenu td{padding:1px 10px 1px 0}#beltMenu td+td{text-align:right;color:#ffd400}
#beltMenu .row{display:flex;flex-wrap:wrap;gap:8px}#beltMenu button{padding:8px 12px;border-radius:10px;border:1px solid #555;background:#22222a;color:#eee;font-weight:bold}
#beltMenu small{color:#aaa;display:block;margin-top:6px}`;
  let styled = false;
  function start(n) {
    np = n; on = true; held[0] = held[1] = latch[0] = latch[1] = 0; for (const k in keys) keys[k] = null;
    if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); styled = true; }
    panels.forEach(p => p.el.remove()); panels = [makePanel(0, false)]; if (np === 2) panels.push(makePanel(1, true));
  }
  function stop() { on = false; panels.forEach(p => p.el.remove()); panels = []; bot = null; }
  // 1フレーム分のビット（押している＋その間に押して離したもの）
  function sample(w) {
    readPads();
    const out = [0, 0];
    for (const k in keys) if (keys[k]) out[keys[k][0]] |= bitOf(keys[k][1]);
    for (const p of panels) { const tb = p.el.querySelector('.bTR'), pl = w && w.pl && w.pl[p.pi]; if (tb && pl) tb.classList.toggle('rdy', pl.f.tension >= BELT.TUNING.spTr.cost); } // PS必殺：テンションが足りているときは光らせる
    for (const p of panels) { out[p.pi] |= p.dir; for (const b of p.btn.values()) out[p.pi] |= b; }
    for (let i = 0; i < 2; i++) { out[i] |= padBits[i] | latch[i]; latch[i] = 0; }
    if (bot) for (let i = 0; i < np; i++) if (bot[i]) out[i] = bot[i](w, i);
    return out.slice(0, np);
  }
  return { start, stop, sample, set bot(b) { bot = b; }, get bot() { return bot; } };
})();
