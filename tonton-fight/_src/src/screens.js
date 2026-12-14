/* ===== 画面：タイトル・計量・入場・トレーニング・結果 ===== */
const LIMIT_KG = 15, MB = 1e6, kg = b => (b / MB).toFixed(1);
const SAMPLE_GLB = 'assets/spare-body-sample.glb', MALE_GLB = 'assets/male-body-sample.glb'; // 見本：首なしの体／男性素体（スペアボディの「男性」を肌つきで書き出したもの。四角い頭に顔写真を貼れる）
/* キャラ選び（1P・2P）：kind＝'file'（取り込んだキャラ）／'nohead'（首なしの見本）／'male'（男性素体）、style＝動きの系統（赤青緑）。顔写真は男性素体だけ */
const PICK = { p1: { kind: 'nohead', style: 'red', face: null, kit: 'luke' }, p2: { kind: 'nohead', style: 'red', face: null, kit: 'luke' } };
try { for (const k of ['p1', 'p2']) { const j = JSON.parse(localStorage.getItem('crimeFight.pick.' + k) || 'null'); if (j) Object.assign(PICK[k], { kind: j.kind, style: STYLES[j.style] ? j.style : 'red', kit: KITS[j.kit] || j.kit === 'random' ? j.kit : 'luke' }); PICK[k].face = localStorage.getItem('crimeFight.face.' + k) || null; } } catch (e) { }
const savePick = k => { try { localStorage.setItem('crimeFight.pick.' + k, JSON.stringify({ kind: PICK[k].kind, style: PICK[k].style, kit: PICK[k].kit })); } catch (e) { } };
const SAMPLE_MOVES = [['seiken', '正拳突き'], ['mawashi', '回し蹴り'], ['shoryu', '突き上げアッパー'], ['kugutsu-thrust', '傀儡・蟷螂突き']];
let ENT = { p1: null, p2: null }; // いま選んでいる 1P / 2P
MODE = 'S'; // この作品は S だけ（2026-12-05 に3本へ分けた。戦い方の選択欄は隠してある）

/* ---------- 保存（IndexedDB：crimeFight / glb） ---------- */
function idb() { return new Promise((res, rej) => { const q = indexedDB.open('crimeFight', 1); q.onupgradeneeded = () => q.result.createObjectStore('glb'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbGet(k) { try { const d = await idb(); return await new Promise(r => { const q = d.transaction('glb').objectStore('glb').get(k); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }); } catch (e) { return null; } }
async function idbSet(k, v) { try { const d = await idb(); await new Promise(r => { const t = d.transaction('glb', 'readwrite'); v == null ? t.objectStore('glb').delete(k) : t.objectStore('glb').put(v, k); t.oncomplete = r; t.onerror = r; }); } catch (e) { } }

/* ---------- キャラの読み込み ---------- */
const parseScene = ab => new Promise((res, rej) => new THREE.GLTFLoader().parse(ab.slice(0), '', g => res(g.scene), e => rej(new Error('GLBを表示用に読めませんでした'))));
async function entryFromAB(ab, fallbackName) {
  const g = GLB.parse(ab), fd = GLB.getFighter(g), P = propFromJSON(g.json), scene = await parseScene(ab);
  return { name: fd ? fd.name : fallbackName, P, scene, moves: fd ? (fd.moves || []).concat([null, null, null]).slice(0, 3) : [null, null, null], specials: fd ? (fd.specials || []).concat([null, null, null]).slice(0, 3) : [null, null, null], fighter: fd, ab, weight: ab.byteLength };
}
const AVATAR = { p1: 'assets/avatar-a.glb', p2: 'assets/avatar-i.glb' }; // 1P・2P の見本キャラ（VRoid のアバター）。敵・雑魚はスペアボディのまま
const avatarAB = {};
let sampleAB = null, maleAB = null, sampleMoveJSON = {};
async function loadSampleMoves() { for (const [id] of SAMPLE_MOVES) if (!sampleMoveJSON[id]) sampleMoveJSON[id] = await (await fetch('assets/moves/' + id + '.json')).json(); }
async function sampleEntry(name, kind, face, slot) {
  const male = kind === 'male';
  if (male) { if (!maleAB) maleAB = await (await fetch(MALE_GLB)).arrayBuffer(); }
  else if (slot) { if (!avatarAB[slot]) avatarAB[slot] = await (await fetch(AVATAR[slot])).arrayBuffer(); }
  else if (!sampleAB) sampleAB = await (await fetch(SAMPLE_GLB)).arrayBuffer();
  await loadSampleMoves();
  const e = await entryFromAB(male ? maleAB : slot ? avatarAB[slot] : sampleAB, name || (male ? '男性素体' : 'スペアボディ')); e.sample = true; e.slot = slot; e.kind = male ? 'male' : 'nohead'; e.face = male ? face || null : null; e.specials = [null, null, null];
  if (male) addFacePlate(e.scene, e.face);
  e.moves = SAMPLE_MOVES.slice(0, 3).map(([id, n]) => ({ name: n, speed: 1, clip: sampleMoveJSON[id] }));
  return e;
}
// キャラの「おまかせ」（S）：試合のたびに4人から1人を選ぶ。見本の体なら名前もそのキャラにする
function rndKit(n) { if (n.kit !== 'random') return n; const ks = ['luke', 'bold', 'hayate', 'souma'].filter(k => KITS[k]); n.kit = ks[Math.random() * ks.length | 0]; if (n.sample !== false && /^おまかせ/.test(n.name || '')) n.name = n.name.replace(/^おまかせ/, KITS[n.kit].name); return n; }
async function freshEntry(e) { // 同じキャラを別の場面でも使えるよう、表示用の scene を作り直す
  if (e.sample) { const n = await sampleEntry(e.name, e.kind, e.face, e.slot); n.moves = e.moves; n.specials = e.specials; n.style = e.style; n.kit = e.kit; n.name = e.name; return rndKit(n); }
  const n = await entryFromAB(e.ab, e.name); n.moves = e.moves; n.specials = e.specials; n.name = e.name; n.fighter = e.fighter; n.style = e.style; n.kit = e.kit; return rndKit(n);
}
/* 顔の板：男性素体の四角い頭の正面に、顔写真を貼る板を付ける（頭の骨の子。layer 2＝高解像度の重ね描きだけに出る）。
   大きさ・位置は、頭の骨に強くついている頂点の範囲（立ち姿）から決める */
function headFront(scene) {
  scene.updateMatrixWorld(true); let mesh = null; scene.traverse(o => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) return null; const bones = mesh.skeleton.bones, hb = bones.find(b => b.name === 'head'); if (!hb) return null;
  const hi = bones.indexOf(hb), g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, v = new THREE.Vector3(), box = new THREE.Box3();
  for (let i = 0; i < P.count; i++) { let w = 0; const si = [SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i)], sw = [SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)]; for (let k = 0; k < 4; k++) if (si[k] === hi) w += sw[k]; if (w > .9) box.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld)); }
  return box.isEmpty() ? null : { hb, box };
}
const FACE_TEX = {}; // dataURL ごとに1枚
function faceTexture(url) {
  if (FACE_TEX[url]) return FACE_TEX[url];
  const img = new Image(), t = new THREE.Texture(img); // 板のシェーダーは色を変換せずそのまま出す t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  img.onload = () => { t.needsUpdate = true; }; img.src = url; return (FACE_TEX[url] = t);
}
function addFacePlate(scene, face) {
  if (!face) return; const hf = headFront(scene); if (!hf) return;
  const { hb, box } = hf, w = (box.max.x - box.min.x) * .94, h = (box.max.y - box.min.y) * .78;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), PIX.faceMat(faceTexture(face)));
  m.userData.facePlate = true; m.userData.miss = 0; m.layers.set(2); m.frustumCulled = false;
  const at = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y + (box.max.y - box.min.y) * .46, (box.min.z + box.max.z) / 2); // 頭の中心（ここからカメラ側へ出す。prelude.js の PIX.hiFaces）
  m.userData.c = at.applyMatrix4(new THREE.Matrix4().copy(hb.matrixWorld).invert()); m.userData.r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 + .006;
  hb.add(m); PIX.faces.push(m);
}
const FACE_ASPECT = .7; // 顔写真を切り抜く縦横比（板の幅÷高さに近い値）
function download(ab, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ab], { type: 'model/gltf-binary' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
const safeName = s => (s || 'fighter').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40);

/* ---------- 画面の切り替え ---------- */
const SCREENS = {};
function screen(name) { document.body.className = document.body.className.replace(/\bscr-\w+/g, '').trim() + ' scr-' + name; document.querySelectorAll('.ov').forEach(o => o.classList.toggle('on', o.id === 'ov-' + name));  bgmUpdate(name); }
/* ---------- BGM（2026-12-02。2026-12-04 から対戦中も流す） ----------
   メニュー（タイトル・入場・計量・ランキング）と対戦中でループ。VS・結果・トレーニングなどでは0.6秒で小さくして止める。
   ブラウザは触るまで音を出せないので、最初のタップ・キーで鳴らし始める。ON/OFF は localStorage crimeFight.bgm。
   音量は効果音と同じ AudioContext の gain で変える（iPhone の audio.volume は効かないため）。 */
/* 曲の割り当て（2026-12-04 利用者の指示）：メニュー＝Crown Of Cinders、対戦中は S＝Concrete Ground・G＝Piston Heart（ベルトと同じ曲）・T＝Titan's Wake（ダンジョンと同じ曲）。
   対戦中は ROUND の表示から K.O. まで流す（トレーニング・デモ・VS・結果では鳴らさない）。ベルトはベルト側（belt/main.js）が自分で流す */
const BGM_MENU = ['title', 'entry', 'weigh', 'rank'];
const BGM_TR = { menu: ['assets/bgm/crown_of_cinders.mp3', .35], S: ['assets/bgm/menu_concrete_ground.mp3', .35], G: ['assets/bgm/piston_heart.mp3', .3], T: ['assets/bgm/dungeon_titans_wake.mp3', .3] };
const bgmDun = () => !!game && game.mode === 'diablo';
const BGM = { el: null, gain: null, on: true, scr: 'title', k: '' };
try { BGM.on = localStorage.getItem('crimeFight.bgm') !== '0'; } catch (e) { }
function bgmTrack() {
  if (bgmDun()) return BGM_TR.T; // ダンジョン
  if (window.CF_BELT && CF_BELT.active) return null;
  // 2026-12-12（30回目）：どの画面でも曲を流す。遊んでいる画面（対戦・トレーニング・レッスン・コンボ練習、ポーズ中も）は戦いの曲1曲、それ以外（タイトル・選択・VS・結果・デモなど）はメニューの曲
  const b = document.body, onRes = ['ov-result', 'ov-cont', 'ov-clear', 'ov-rank'].some(id => { const e = $(id); return e && e.classList.contains('on'); });
  if (b.classList.contains('scr-play') && game && !game.demo && !b.classList.contains('attract') && !onRes) return BGM_TR[MODE] || BGM_TR.S;
  return BGM_TR.menu;
}
function bgmWant() { return BGM.on && !!bgmTrack() && !document.hidden; }
function bgmTick() { const t = bgmTrack(), k = (t ? t[0] : '') + (BGM.on ? 1 : 0); if (k !== BGM.k) { BGM.k = k; bgmUpdate(); } } // 毎フレーム：曲が変わる場面になったときだけ切り替える
function bgmUpdate(name) {
  if (name) BGM.scr = name;
  const a = AC; if (!a || a.state !== 'running') return; // 触る前は何もしない（下の bgmKick で始める）
  if (!BGM.el) { try { const el = new Audio(BGM_TR.menu[0]); el.loop = true; el.preload = 'auto'; const g = a.createGain(); g.gain.value = 0; a.createMediaElementSource(el).connect(g); g.connect(a.destination); BGM.el = el; BGM.gain = g; } catch (e) { return; } }
  const g = BGM.gain.gain, t = a.currentTime, want = bgmWant(), tr = bgmTrack() || BGM_TR.menu, src = tr[0], vol = tr[1];
  if (want && BGM.el.getAttribute('src') !== src) { BGM.el.src = src; g.cancelScheduledValues(t); g.setValueAtTime(0, t); } // 曲の切り替え（頭から、小さい音から）
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
  if (want) { g.linearRampToValueAtTime(vol, t + 1.2); if (BGM.el.paused) BGM.el.play().catch(() => { }); clearTimeout(BGM.stop); }
  else { g.linearRampToValueAtTime(0, t + .6); clearTimeout(BGM.stop); BGM.stop = setTimeout(() => { if (!bgmWant() && BGM.el) BGM.el.pause(); }, 700); }
}
function bgmKick() { if (!bgmWant() || (BGM.el && !BGM.el.paused)) return; audio(); if (AC && AC.state !== 'running') AC.resume().then(() => bgmUpdate()).catch(() => { }); else bgmUpdate(); }
['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, bgmKick, true));
document.addEventListener('visibilitychange', () => bgmUpdate());
function drawBgm() { const b = $('bgmBtn'); if (b) { b.innerHTML = optHtml('BGM', BGM.on); b.classList.toggle('sel', BGM.on); } }
$('bgmBtn').onclick = () => { BGM.on = !BGM.on; try { localStorage.setItem('crimeFight.bgm', BGM.on ? '1' : '0'); } catch (e) { } drawBgm(); if (BGM.on) bgmKick(); else bgmUpdate(); };
drawBgm();
function drawVo() { const b = $('voBtn'); if (b) { b.innerHTML = optHtml('実況', VO.on); b.classList.toggle('sel', VO.on); } }
$('voBtn').onclick = () => { VO.on = !VO.on; try { localStorage.setItem('crimeFight.voice', VO.on ? '1' : '0'); } catch (e) { } drawVo(); if (!VO.on) { VO.src.forEach(s => { try { s.stop(); } catch (e) { } }); VO.src = []; } };
drawVo();
function drawSe() { const b = $('seBtn'); if (b) { b.innerHTML = '効果音<b class="st ' + (seLv ? 'on' : 'off') + '">' + ['OFF', '小', '中', '大'][seLv] + '</b>'; b.classList.toggle('sel', seLv > 0); } }
$('seBtn').onclick = () => { setSeLv((seLv + 3) % 4); drawSe(); audio(); setTimeout(() => sfx('hit2', 2), 60); }; // 大→中→小→OFF→大。押すたびに今の大きさで打撃音を鳴らす
drawSe();
function drawTime() { const b = $('timeBtn'); if (b) b.innerHTML = '時間<b class="st on">' + ['99秒', '60秒', '無制限'][rtLv] + '</b>'; }
$('timeBtn').onclick = () => { rtLv = (rtLv + 1) % 3; try { localStorage.setItem('crimeFightS.time', String(rtLv)); } catch (e) { } drawTime(); };
drawTime();
function drawRw() { const b = $('rwBtn'); if (b) b.innerHTML = '先取<b class="st on">' + RWIN[rwLv] + '本</b>'; }
$('rwBtn').onclick = () => { rwLv = (rwLv + 1) % 3; try { localStorage.setItem('crimeFightS.rounds', String(rwLv)); } catch (e) { } drawRw(); };
drawRw();
/* ---------- ボタン設定の画面（キーボード・1人用・S） ---------- */
const KEY_ACT = { modern: [['P', '弱'], ['HP', '中'], ['LK', '強'], ['K', 'SP（必殺技）'], ['T', '投げ'], ['PR', 'ドライブパリィ'], ['RC', 'ドライブインパクト'], ['AS', 'アシスト']],
  classic: [['c1', '弱パンチ'], ['c2', '中パンチ'], ['c3', '強パンチ'], ['c4', '弱キック'], ['c5', '中キック'], ['c6', '強キック'], ['T', '投げ'], ['PR', 'ドライブパリィ'], ['RC', 'ドライブインパクト']] };
const KY = { wait: null };
function keyName(c) { const N = { Space: 'Space', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', ShiftLeft: '左Shift', ShiftRight: '右Shift', ControlLeft: '左Ctrl', ControlRight: '右Ctrl', AltLeft: '左Alt', AltRight: '右Alt', Enter: 'Enter', Backspace: 'BS' };
  return N[c] || c.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'テンキー'); }
function keysFor(m, act) { const C = KEYC[m]; if (C.act[act]) return [C.act[act]]; const M = m === 'classic' ? KMAP_C : KMAP; return Object.keys(M).filter(c => M[c] === act && !C.code[c]); }
function drawKeys() {
  const m = CTRL === 'classic' ? 'classic' : 'modern', C = KEYC[m];
  $('kyMode').textContent = (m === 'classic' ? 'クラシック操作' : 'モダン操作') + 'のキーボード（1人用）。押したいボタンを選んでから、キーを押してください。方向キー（←↑→↓・WASD）は変えられません。';
  $('kyList').innerHTML = KEY_ACT[m].map(([a, l]) => '<div class="kr"><span>' + l + '</span><button data-a="' + a + '" class="' + (KY.wait === a ? 'wait' : C.act[a] ? 'cus' : '') + '">' + (KY.wait === a ? 'キーを押す…' : keysFor(m, a).map(keyName).join(' / ') || '（なし）') + '</button></div>').join('');
  $('kyList').querySelectorAll('button').forEach(b => { b.onclick = () => { KY.wait = KY.wait === b.dataset.a ? null : b.dataset.a; $('kyMsg').textContent = KY.wait ? 'Esc でやめる' : ''; drawKeys(); }; });
}
function openKeys() { KY.wait = null; $('kyMsg').textContent = ''; drawKeys(); $('ov-keys').classList.add('on'); }
function closeKeys() { KY.wait = null; $('ov-keys').classList.remove('on'); }
$('keyBtn').onclick = openKeys; $('pzKeys').onclick = openKeys; $('kyClose').onclick = closeKeys;
$('kyReset').onclick = () => { const m = CTRL === 'classic' ? 'classic' : 'modern'; KEYC[m] = { act: {}, code: {} }; saveKeys(); KY.wait = null; $('kyMsg').textContent = '初期設定に戻しました'; drawKeys(); };
addEventListener('keydown', e => { // 設定画面が開いている間は、ここでキーを受け取って試合の操作に流さない
  if (!$('ov-keys').classList.contains('on')) return; e.preventDefault(); e.stopImmediatePropagation();
  if (!KY.wait) { if (e.code === 'Escape') closeKeys(); return; }
  if (e.code === 'Escape') { KY.wait = null; $('kyMsg').textContent = ''; drawKeys(); return; }
  const m = CTRL === 'classic' ? 'classic' : 'modern', C = KEYC[m], D = m === 'classic' ? KMAP_C : KMAP;
  if ('lrud'.includes(D[e.code] || '-') || e.code === 'Tab' || /^(Meta|OS|F\d)/.test(e.code)) { $('kyMsg').textContent = keyName(e.code) + ' は使えません。別のキーを押してください'; return; }
  const a = KY.wait, old = C.code[e.code]; if (old && old !== a) { delete C.act[old]; } // そのキーを使っていた別の技は初期のキーに戻す
  if (C.act[a]) delete C.code[C.act[a]]; C.act[a] = e.code; C.code[e.code] = a; saveKeys(); sfx('decide');
  $('kyMsg').textContent = keyName(e.code) + ' にしました' + (old && old !== a ? '（' + KEY_ACT[m].find(r => r[0] === old)[1] + ' は初期のキーに戻しました）' : ''); KY.wait = null; drawKeys();
}, true);
let viewObj = null; // 計量・入場で表示する GLB
function showView(scene) { if (viewObj) S.remove(viewObj); viewObj = scene; if (scene) { scene.position.set(0, .12, LANE_Z); scene.rotation.y = 0; scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); S.add(scene); } }
const platform = new THREE.Group(); {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.9, .12, .7), new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: .4, metalness: .6 })); m.position.y = .06; m.castShadow = m.receiveShadow = true; platform.add(m);
  const t = new THREE.Mesh(new THREE.BoxGeometry(.82, .012, .62), new THREE.MeshStandardMaterial({ color: 0x8a939e, roughness: .3, metalness: .8 })); t.position.y = .125; platform.add(t);
  platform.position.set(0, 0, LANE_Z); platform.visible = false; S.add(platform);
}
function clearPlay() { clearProj(); if (P1) { P1.dispose(); P2.dispose(); P1 = P2 = null; } camOverride = null; hideMsg(); }

/* ---------- タイトル ---------- */
SCREENS.title = async () => {
  document.body.classList.remove('training', 'modeG', 'modeS');
  clearPlay(); showView(null); platform.visible = false; game = { mode: 'title' }; screen('title'); drawTitle();
};
function drawTitle() {
  document.querySelectorAll('#modes button').forEach(b => b.classList.toggle('sel', b.dataset.m === MODE));
  document.querySelectorAll('#diff button').forEach((b, i) => b.classList.toggle('sel', i === diff));
  document.querySelectorAll('#ctrlSel button').forEach(b => b.classList.toggle('sel', b.dataset.c === CTRL)); document.querySelectorAll('#moveSel button').forEach(b => b.classList.toggle('sel', b.dataset.mv === MOVE));
  document.querySelectorAll('#vs button').forEach(b => b.classList.toggle('sel', b.dataset.v === (FACE && VS2 ? 'f' : VS2 ? '2' : '1')));
  $('diff').style.visibility = VS2 ? 'hidden' : ''; $('p2lbl').textContent = VS2 ? '2P（人）' : '2P（CPU）'; $('how2').style.display = VS2 ? '' : 'none';
  const card = (e, el) => { if (!e) { el.innerHTML = '<span class="nm">読み込み中…</span>'; return; }
    el.innerHTML = '<span class="nm">' + esc(e.name).replace(/（[^）]*）$/, m => '<span class="pn">' + m + '</span>') + '</span><span class="wt">' + (e.sample ? '見本' : kg(e.weight) + ' kg') + '　技：' + kitOf(e).name + '　動き：' + STYLES[e.style || 'red'].label + '（' + STYLES[e.style || 'red'].sub + '）' + '</span>' +
      '<ol class="mvs">' + e.moves.map((m, i) => '<li><em>' + ['技', '前＋技', '下＋技'][i] + '</em><span>' + (m ? esc(m.name) : '<i>空き</i>') + '</span></li>').join('') + ((e.specials || []).some(Boolean) ? '<li><em>必殺技</em><span>' + (e.specials || []).map((m, i) => m ? SP_SLOT_NAMES[i] + '＝' + esc(m.name) : '').filter(Boolean).join('、') + '</span></li>' : '') + '</ol>'; };
  $('save1').style.display = ENT.p1 && !ENT.p1.sample ? '' : 'none';
  for (const k of ['p1', 'p2']) { const pk = PICK[k], e = ENT[k]; if (e) { e.style = pk.style; e.kit = pk.kit; if (e.sample) e.name = (KITS[pk.kit] ? KITS[pk.kit].name : 'おまかせ') + (e.kind === 'male' ? '（男性素体）' : ''); } const kind = e ? (e.sample ? e.kind : 'file') : pk.kind;
    document.querySelectorAll('.pk[data-p="' + k + '"] button[data-k]').forEach(b => b.classList.toggle('sel', b.dataset.k === kind));
    document.querySelectorAll('.pk[data-p="' + k + '"] button[data-s]').forEach(b => b.classList.toggle('sel', b.dataset.s === pk.style));
    document.querySelectorAll('.pk[data-p="' + k + '"] button[data-kit]').forEach(b => b.classList.toggle('sel', b.dataset.kit === pk.kit));
    const fr = document.querySelector('.pkf[data-p="' + k + '"]'); fr.style.display = kind === 'male' ? '' : 'none';
    fr.querySelector('img').src = pk.face || ''; fr.querySelector('img').style.display = pk.face ? '' : 'none'; fr.querySelector('[data-f="del"]').style.display = pk.face ? '' : 'none'; }
  card(ENT.p1, $('c1card')); card(ENT.p2, $('c2card'));
  $('howT').style.display = MODE === 'T' ? '' : 'none'; $('howG').style.display = MODE === 'G' ? '' : 'none'; $('howS').style.display = MODE === 'S' ? '' : 'none';
  drawStep();
}
/* ---------- タイトルの段階表示（2026-12-04）。'top' はモード選び、ほかはそのモードの設定（'set' は設定・操作） ---------- */
let tStep = 'top';
const STEP_NAME = { arcade: 'アーケード', free: 'フリー対戦', train: 'トレーニング', belt: 'ベルト', diablo: 'ダンジョン', set: '設定・操作' };
function drawStep() {
  const card = document.querySelector('.tcard'); card.dataset.step = tStep; $('tHead').textContent = STEP_NAME[tStep] || '';
  let n = 0; ['secModes', 'secVs', 'secCtrl', 'secChar'].forEach(id => { const s = $(id); if (getComputedStyle(s).display !== 'none') s.querySelector('.sh i').textContent = ++n; });
  $('p2lbl').textContent = tStep === 'free' ? (VS2 ? '2P（人）' : '2P（CPU）') : tStep === 'arcade' ? '相手（読み込むと途中で登場）' : tStep === 'train' ? '相手' : '2P（2人協力のとき）';
  $('how2').style.display = VS2 ? '' : 'none';
  const line = (label, e) => '<span><b>' + label + '</b>　' + (e ? esc(e.name) + '・' + STYLES[e.style || 'red'].label : '読み込み中…') + '</span>';
  $('charSum').innerHTML = line('1P', ENT.p1) + line(tStep === 'belt' || tStep === 'diablo' ? '2P' : '相手', ENT.p2);
}
function setStep(s) { tStep = s; $('charBtn').setAttribute('aria-expanded', 'false'); drawTitle(); $('ov-title').scrollTop = 0; }
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => setStep(b.dataset.go));
$('charBtn').onclick = () => $('charBtn').setAttribute('aria-expanded', String($('charBtn').getAttribute('aria-expanded') !== 'true'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
document.querySelectorAll('#modes button').forEach(b => b.onclick = () => { MODE = b.dataset.m; try { localStorage.setItem('crimeFight.mode', MODE); } catch (e) { } drawTitle(); });
document.querySelectorAll('#vs button').forEach(b => b.onclick = () => { VS2 = b.dataset.v !== '1'; FACE = b.dataset.v === 'f'; try { localStorage.setItem('crimeFight.vs', b.dataset.v); } catch (e) { } drawTitle(); });
document.querySelectorAll('#ctrlSel button').forEach(b => b.onclick = () => { CTRL = b.dataset.c; try { localStorage.setItem('crimeFight.ctrl', CTRL); } catch (e) { } setCtrlClass(); drawTitle(); });
document.querySelectorAll('#moveSel button').forEach(b => b.onclick = () => { MOVE = b.dataset.mv; try { localStorage.setItem('crimeFight.move', MOVE); } catch (e) { } setCtrlClass(); drawTitle(); });
document.querySelectorAll('#diff button').forEach((b, i) => b.onclick = () => { diff = i; try { localStorage.setItem('crimeFight.diff', i); } catch (e) { } drawTitle(); });
$('start').onclick = async () => { audio(); if (!ENT.p1 || !ENT.p2) return; screen('play'); startMatch(await freshEntry(ENT.p1), await freshEntry(ENT.p2)); };
$('train').onclick = async () => { audio(); if (!ENT.p1) return; SCREENS.training(); };
/* キャラ選び：作ったキャラを読み込む／見本（首なし・男性素体）／動きの系統（赤青緑）／男性素体の顔写真 */
const SAMPLE_NAME = { p1: { nohead: 'ルーク', male: 'ルーク（男性素体）' }, p2: { nohead: 'ルーク', male: 'ルーク（男性素体）' } }; // S の見本キャラはルーク（見た目はそのまま。2026-12-05）
async function pickSample(k) { const pk = PICK[k]; ENT[k] = await sampleEntry(SAMPLE_NAME[k][pk.kind === 'male' ? 'male' : 'nohead'], pk.kind, pk.face, k); ENT[k].style = pk.style; ENT[k].kit = pk.kit; }
document.querySelectorAll('.pk button').forEach(b => b.onclick = async () => {
  audio(); const k = b.closest('.pk').dataset.p, pk = PICK[k];
  if (b.dataset.k === 'file') { $(k === 'p1' ? 'f1' : 'f2').click(); return; }
  if (b.dataset.k) { pk.kind = b.dataset.k; savePick(k); await pickSample(k); }
  else if (b.dataset.s) { pk.style = b.dataset.s; savePick(k); }
  else if (b.dataset.kit) { pk.kit = KITS[b.dataset.kit] || b.dataset.kit === 'random' ? b.dataset.kit : 'luke'; savePick(k); }
  else if (b.dataset.f === 'pick') { $(k === 'p1' ? 'ff1' : 'ff2').click(); return; }
  else if (b.dataset.f === 'del') { pk.face = null; try { localStorage.removeItem('crimeFight.face.' + k); } catch (e) { } await pickSample(k); }
  drawTitle();
});
/* 顔写真の切り抜き：写真の上に縦長の枠（顔の板と同じ縦横比）を出し、ドラッグで動かす・右下の角で大きさを変える。
   決定で { x, y, w, h }（元画像の座標）、やめる・戻るで null */
function cropFace(img) {
  return new Promise(done => {
    const ov = $('crop'), cv = $('cropCv'), box = $('cropBox'), A = FACE_ASPECT;
    ov.classList.add('on');
    const maxW = Math.min(innerWidth - 24, 560), maxH = innerHeight - 200, k = Math.min(maxW / img.width, maxH / img.height), W = Math.round(img.width * k), H = Math.round(img.height * k);
    cv.width = W; cv.height = H; cv.getContext('2d').drawImage(img, 0, 0, W, H);
    let h = Math.min(H, W / A) * .7, w = h * A, x = (W - w) / 2, y = (H - h) / 2;
    const draw = () => { box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.width = w + 'px'; box.style.height = h + 'px'; };
    const fit = () => { h = Math.max(30, Math.min(h, H, W / A)); w = h * A; x = Math.max(0, Math.min(x, W - w)); y = Math.max(0, Math.min(y, H - h)); draw(); };
    let drag = null;
    box.onpointerdown = e => { e.preventDefault(); box.setPointerCapture(e.pointerId); drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x, y, w, h, size: e.target.id === 'cropHandle' }; };
    box.onpointermove = e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (drag.size) { h = Math.max(drag.h + dy, (drag.w + dx) / A); } else { x = drag.x + dx; y = drag.y + dy; } fit(); };
    box.onpointerup = box.onpointercancel = () => { drag = null; };
    const end = r => { ov.classList.remove('on'); $('cropOk').onclick = $('cropNo').onclick = null; done(r); };
    $('cropOk').onclick = () => end({ x: x / k, y: y / k, w: w / k, h: h / k });
    $('cropNo').onclick = () => end(null);
    fit();
  });
}
/* 顔写真：枠で切り抜き、高さ 320px の JPEG にして保存（localStorage crimeFight.face.p1 / p2） */
['1', '2'].forEach(n => { const inp = $('ff' + n), k = 'p' + n; inp.onchange = () => { const f = inp.files[0]; inp.value = ''; if (!f) return;
  const img = new Image(), u = URL.createObjectURL(f);
  img.onload = async () => { URL.revokeObjectURL(u); const sel = await cropFace(img); if (!sel) return; // 切り抜く範囲（元画像の座標）。やめたら何もしない
    const H = 320, Wd = Math.round(H * FACE_ASPECT), c = document.createElement('canvas'); c.width = Wd; c.height = H;
    c.getContext('2d').drawImage(img, sel.x, sel.y, sel.w, sel.h, 0, 0, Wd, H);
    const url = c.toDataURL('image/jpeg', .85); PICK[k].face = url; try { localStorage.setItem('crimeFight.face.' + k, url); } catch (e) { $('st').textContent = '顔写真を保存できませんでした（このあいだだけ使えます）'; }
    PICK[k].kind = 'male'; savePick(k); await pickSample(k); drawTitle(); };
  img.onerror = () => { URL.revokeObjectURL(u); $('st').textContent = '画像を読めませんでした'; }; img.src = u; }; });
$('save1').onclick = () => { if (ENT.p1 && !ENT.p1.sample) download(ENT.p1.ab, safeName(ENT.p1.name) + '.fighter.glb'); };
['1', '2'].forEach(n => { const inp = $('f' + n); inp.onchange = async () => { const f = inp.files[0]; inp.value = ''; if (!f) return; audio(); await importFile(f, 'p' + n); }; });
async function importFile(f, slot) {
  const st = $('st'); st.textContent = '読み込み中…（大きいファイルは時間がかかります）';
  try {
    const ab = await f.arrayBuffer(), g = GLB.parse(ab), fd = GLB.getFighter(g); propFromJSON(g.json);
    if (fd && ab.byteLength <= LIMIT_KG * MB) { // 計量済みのファイル：そのまま入場
      const e = await entryFromAB(ab, fd.name); ENT[slot] = e; PICK[slot].kind = 'file'; savePick(slot); await idbSet(slot, { blob: new Blob([ab]), name: e.name }); st.textContent = '';
      if (slot === 'p1') SCREENS.entry(e); else drawTitle();
    } else { st.textContent = ''; SCREENS.weigh(ab, f.name.replace(/\.glb$/i, '').replace(/\.fighter$/i, ''), slot, fd); }
  } catch (e) { st.textContent = '読み込めませんでした：' + e.message; }
}

/* ---------- 計量 ---------- */
const OPTS = [
  ['dedupe', '重なった部品の複製を外す', '見た目は変わりません'],
  ['strip', 'ゲームで使わない情報を外す（揺れの設定・予備の色）', '見た目は変わりません'],
  ['hidden', '見えない面を削る（服の下の体・髪の内側）', 'ほぼ変わりません'],
  ['outline', '髪の輪郭線を外す', '線が消えます'],
  ['images', '画像を半分の大きさにする', '少しぼやけます'],
  ['coarse', '髪を粗くする', '毛先が減ります'],
];
let W = null; // 計量中の状態
SCREENS.weigh = async (ab, name, slot, fd) => {
  clearPlay(); screen('weigh'); platform.visible = true; game = { mode: 'weigh' };
  const g = GLB.parse(ab), info = GLB.analyze(g);
  W = { g, info, ab, name: fd ? fd.name : name, slot, fd, opt: {}, vis: null, imgs: null, built: null, weight: ab.byteLength, busy: false, src: name };
  // 見込み（重さの減り方）
  const by = c => info.prims.filter(c).reduce((s, p) => s + p.bytes, 0);
  W.est = { dedupe: by(p => p.dupOf), outline: by(p => p.cat === 'outline' && !p.dupOf), coarse: by(p => p.cat === 'hair' && !p.dupOf) * .4, images: info.images.reduce((s, i) => s + i.bytes, 0) * .55, strip: null, hidden: null };
  $('wName').value = W.name; $('wPass').classList.remove('on'); $('wStatus').textContent = '';
  camOverride = () => { const t = performance.now() / 1000; camPos.lerp(new THREE.Vector3(Math.sin(t * .25) * .9, 1.15, LANE_Z + 2.7), .05); camLook.lerp(new THREE.Vector3(0, .95, LANE_Z), .08); cam.position.copy(camPos); cam.lookAt(camLook); };
  drawWeigh(); readout(ab.byteLength, true);
  try { showView(await parseScene(ab)); } catch (e) { $('wStatus').textContent = e.message; }
};
function drawWeigh() {
  $('wOpts').innerHTML = OPTS.map(([k, label, note]) => { const e = W.est[k]; return '<label class="opt' + (W.opt[k] ? ' on' : '') + '"><input type="checkbox" data-k="' + k + '"' + (W.opt[k] ? ' checked' : '') + '><span><b>' + label + '</b><small>' + note + '</small></span><em>' + (e == null ? (k === 'hidden' ? '調べます' : '') : '−' + kg(e) + ' kg') + '</em></label>'; }).join('');
  $('wOpts').querySelectorAll('input').forEach(i => i.onchange = () => toggleOpt(i.dataset.k, i.checked));
}
let rollT = null;
function readout(bytes, instant) {
  const el = $('wKg'), to = bytes / MB, from = parseFloat(el.textContent) || to;
  clearInterval(rollT); let k = 0; const N = instant ? 1 : 24;
  rollT = setInterval(() => { k++; const v = from + (to - from) * ease(k / N) + (k < N ? (Math.random() - .5) * .3 : 0); el.textContent = Math.max(0, v).toFixed(1); if (k % 3 === 0 && k < N) sfx('beep'); if (k >= N) { clearInterval(rollT); el.textContent = to.toFixed(1); judge(bytes); } }, 40);
  $('wBar').style.width = Math.min(100, to / (LIMIT_KG * 2) * 100) + '%'; $('wBar').classList.toggle('over', to > LIMIT_KG);
}
function judge(bytes) {
  const over = bytes / MB - LIMIT_KG, pass = over <= 0, was = $('wPass').classList.contains('on');
  $('wJudge').textContent = pass ? '計量パス' : '計量オーバー　あと ' + over.toFixed(1) + ' kg';
  $('wJudge').className = pass ? 'pass' : 'over';
  $('wPass').classList.toggle('on', pass); if (pass && !was) sfx('stamp');
}
async function toggleOpt(k, on) {
  if (W.busy) { drawWeigh(); return; }
  W.busy = true; W.opt[k] = on; const st = $('wStatus');
  try {
    if (on && k === 'hidden' && !W.vis) { st.textContent = '見えない面を調べています… 0%'; W.vis = await GLB.visibility(W.g, W.info, R, p => st.textContent = '見えない面を調べています… ' + Math.round(p * 100) + '%');
      W.est.hidden = W.info.prims.reduce((s, p) => { const v = W.vis[p.key]; return s + (v ? p.bytes * (1 - v.kept / v.nt) : 0); }, 0); }
    if (on && k === 'images' && !W.imgs) { st.textContent = '画像を縮小しています…'; W.imgs = await GLB.shrinkImages(W.g); }
    st.textContent = '計量しています…'; await new Promise(r => setTimeout(r, 30));
    W.built = GLB.build(W.g, W.info, W.opt, W.vis, W.opt.images ? W.imgs : null);
    if (W.est.strip == null && W.opt.strip) { const o = Object.assign({}, W.opt, { strip: false }); W.est.strip = GLB.build(W.g, W.info, o, W.vis, W.opt.images ? W.imgs : null).byteLength - W.built.byteLength; }
    W.weight = W.built.byteLength; readout(W.weight); st.textContent = '';
    showView(await parseScene(W.built));
  } catch (e) { st.textContent = 'うまく削れませんでした：' + e.message; W.opt[k] = !on; }
  W.busy = false; drawWeigh();
}
$('wCancel').onclick = () => { showView(null); SCREENS.title(); };
$('wGo').onclick = async () => {
  if (W.weight > LIMIT_KG * MB) return;
  const name = ($('wName').value || '').trim().slice(0, 16) || W.name;
  const now = new Date().toISOString(), base = W.built || W.ab;
  const data = Object.assign({}, W.fd || {}, { format: 'crime-fight-fighter-v1', name, weightKg: +(base.byteLength / MB).toFixed(2), limitKg: LIMIT_KG, source: W.src, created: (W.fd && W.fd.created) || now, updated: now, moves: (W.fd && W.fd.moves) || [null, null, null] });
  const ab = GLB.setFighter(base, data), e = await entryFromAB(ab, name);
  ENT[W.slot] = e; PICK[W.slot].kind = 'file'; savePick(W.slot); await idbSet(W.slot, { blob: new Blob([ab]), name }); showView(null); platform.visible = false;
  if (W.slot === 'p1') SCREENS.entry(e); else SCREENS.title();
};

/* ---------- 入場 ---------- */
SCREENS.entry = async (e) => {
  clearPlay(); screen('entry'); game = { mode: 'entry' }; showView(null); platform.visible = false;
  const f = new Fighter(await freshEntry(e), -1); f.reset(-3.2); f.state = 'walkin'; f.facing = 1; P1 = f;
  P2 = { render() { }, dispose() { }, x: 0, y: 0, tension: 0, hp: 100, combo: 0, state: 'idle' }; // 入場は1人
  $('eName').textContent = e.name; $('eKg').textContent = kg(e.weight) + ' kg　計量パス'; $('eBtns').classList.remove('on'); $('eTitle').classList.remove('on');
  const t0 = performance.now(); sfx('super');
  camOverride = () => { const t = (performance.now() - t0) / 1000; const x = Math.min(0, -3.2 + t * 1.25);
    if (P1 && P1.state === 'walkin') { P1.x = x; if (x >= 0) { P1.state = 'idle'; P1.sf = 0; $('eTitle').classList.add('on'); sfx('stamp'); setTimeout(() => $('eBtns').classList.add('on'), 600); } }
    if (P1 && P1.state !== 'walkin') P1.R.root.rotation.y += (.5 - P1.R.root.rotation.y) * .08;
    camPos.lerp(new THREE.Vector3(x * .6, 1.25, LANE_Z + 2.6), .06); camLook.lerp(new THREE.Vector3(x * .9, 1.0, LANE_Z), .08); cam.position.copy(camPos); cam.lookAt(camLook); };
};
$('eFight').onclick = async () => { const e1 = await freshEntry(ENT.p1), e2 = await freshEntry(ENT.p2); clearPlay(); screen('play'); startMatch(e1, e2); };
$('eTrain').onclick = () => SCREENS.training();

/* ---------- トレーニング ---------- */
let REG = null;
SCREENS.training = async () => {
  const e1 = await freshEntry(ENT.p1), e2 = await sampleEntry('練習相手', 'nohead', null, 'p2'); e2.moves = [null, null, null].map((_, i) => ENT.p2 ? ENT.p2.moves[i] : null);
  clearPlay(); screen('play'); startTraining(e1, e2); document.body.classList.add('training'); drawDummy(); drawSlots(); $('trInfo').textContent = '技を当てると、ここにダメージが出ます';
};
function drawRev() { $('dummyRev').innerHTML = 'ガード後・起き上がりに：' + Object.entries(DUMMY_REV).filter(([k]) => k !== 'parry' || MODE === 'S').map(([k, v]) => '<button data-k="' + k + '" class="' + (k === dummyRev ? 'sel' : '') + '">' + v + '</button>').join(''); $('dummyRev').querySelectorAll('button').forEach(b => b.onclick = () => { dummyRev = b.dataset.k; drawRev(); }); }
function drawDummy() { drawRev(); drawRec(); $('dummy').innerHTML = '相手：' + Object.entries(DUMMY).filter(([k]) => k !== 'parry' || MODE === 'S').map(([k, v]) => '<button data-k="' + k + '" class="' + (k === dummyMode ? 'sel' : '') + '">' + v + '</button>').join(''); $('dummy').querySelectorAll('button').forEach(b => b.onclick = () => { dummyMode = b.dataset.k; drawDummy(); }); }
function drawSlots() {
  const e = ENT.p1;
  $('slots').innerHTML = [0, 1, 2, 3, 4, 5].map(i => { const m = slotMove(e, i), d = P1 && (i < 3 ? P1.moves[i] : P1.spMoves[i - 3]);
    return (i === 3 ? '<b class="sph">必殺技の枠（入れた技がボタン・コマンドで出る。空きなら組み込みの技）</b><div id="slots2">' : '') + '<div class="slot' + (i >= 3 ? ' sp' : '') + '"><b>' + SLOT_LABELS[i] + '</b><span class="nm">' + (m ? esc(m.name) : '<i>空き</i>') + '</span><small>' + (d ? d.summary : '') + '</small>' +
      '<div class="row"><button data-a="file" data-i="' + i + '">動きを読み込む</button><button data-a="sample" data-i="' + i + '">見本</button>' + (m ? '<button data-a="del" data-i="' + i + '">外す</button>' : '') + '</div></div>'; }).join('');
  $('slots').querySelectorAll('button').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (b.dataset.a === 'file') { REG = { slot: i }; $('fm').click(); } else if (b.dataset.a === 'sample') sampleMenu(i); else { setSlot(e, i, null); e.dirty = true; drawSlots(); } });
}
const SLOT_LABELS = ['技1（技）', '技2（前＋技）', '技3（下＋技）', '裂空の枠（I／↓↘→P）', '天衝の枠（O／→↓↘P）', '旋風の枠（P／↓↙←K）'];
const SLOT_HOW = ['技', '前＋技', '下＋技', '裂空のボタン（↓↘→P）', '天衝のボタン（→↓↘P）', '旋風のボタン（↓↙←K）'];
function slotMove(e, i) { return i < 3 ? e.moves[i] : (e.specials || [])[i - 3]; }
function setSlot(e, i, m) {
  if (i < 3) { e.moves[i] = m; if (P1) P1.moves[i] = m ? makeMoveDef(m, P1.P) : null; }
  else { if (!e.specials) e.specials = [null, null, null]; e.specials[i - 3] = m; if (P1) P1.spMoves[i - 3] = m ? makeSpDef(m, P1.P, i - 3) : null; }
}
function sampleMenu(i) {
  $('smpl').innerHTML = '<b>見本の動き</b>' + SAMPLE_MOVES.map(([id, n]) => '<button data-id="' + id + '">' + n + '</button>').join('') + '<button data-id="">閉じる</button>'; $('smpl').classList.add('on');
  $('smpl').querySelectorAll('button').forEach(b => b.onclick = async () => { $('smpl').classList.remove('on'); if (!b.dataset.id) return; await loadSampleMoves(); openReg(i, sampleMoveJSON[b.dataset.id], SAMPLE_MOVES.find(x => x[0] === b.dataset.id)[1]); });
}
$('fm').onchange = async () => { const f = $('fm').files[0]; $('fm').value = ''; if (!f || !REG) return; try { openReg(REG.slot, JSON.parse(await f.text()), f.name.replace(/\.json$/i, '')); } catch (e) { $('trInfo').textContent = '読み込めませんでした：' + e.message; } };
function openReg(slot, json, name) {
  let clip; try { clip = parseMotion(json); } catch (e) { $('trInfo').textContent = e.message; return; }
  const sec = clip.frames.length / clip.fps;
  REG = { slot, clip, sec, name: json.name || name };
  $('rLen').max = Math.min(MOVE_MAX_SEC, sec).toFixed(1); $('rLen').value = Math.min(MOVE_MAX_SEC, sec).toFixed(1); $('rStart').max = Math.max(0, sec - .3).toFixed(1); $('rStart').value = 0;
  $('rSpeed').value = '1'; $('rName').value = REG.name.slice(0, 16); $('rSec').textContent = '動きの長さ ' + sec.toFixed(1) + '秒' + (sec > MOVE_MAX_SEC ? '（技は3秒まで。使う区間を選んでください）' : '');
  $('reg').classList.add('on'); $('trPanel').classList.remove('open'); updReg();
}
function updReg() {
  const st = +$('rStart').value, len = Math.min(+$('rLen').value, REG.sec - st), sp = +$('rSpeed').value;
  REG.trim = trimClip(REG.clip, st, len); REG.speed = sp;
  REG.def = makeMoveDef({ name: $('rName').value || REG.name, speed: sp, clip: REG.trim }, P1.P);
  $('rInfo').textContent = '区間 ' + st.toFixed(1) + '〜' + (st + len).toFixed(1) + '秒（' + len.toFixed(1) + '秒）　' + REG.def.summary;
  REG.previewT = 0;
}
['rStart', 'rLen', 'rSpeed', 'rName'].forEach(id => $(id).oninput = updReg);
$('rTry').onclick = () => { if (REG && REG.def && P1 && P1.free()) P1.startAtk(REG.def); };
$('rCancel').onclick = () => { $('reg').classList.remove('on'); REG = null; };
$('rOk').onclick = () => {
  const e = ENT.p1, i = REG.slot, name = ($('rName').value || REG.name).trim().slice(0, 16);
  setSlot(e, i, { name, speed: REG.speed, clip: clipToJSON(REG.trim) }); e.dirty = true;
  $('reg').classList.remove('on'); REG = null; drawSlots(); $('trPanel').classList.add('open'); $('trInfo').textContent = '「' + name + '」を登録しました。' + SLOT_HOW[i] + 'で出ます';
};
$('trExit').onclick = async () => {
  const e = ENT.p1;
  if (e.sample) { $('xMsg').textContent = '見本のキャラは保存されません（このあいだだけ使えます）。自分のキャラを取り込むと、技も一緒に保存できます。'; $('xSave').style.display = 'none'; }
  else {
    const data = Object.assign({}, e.fighter || {}, { format: 'crime-fight-fighter-v1', name: e.name, moves: e.moves, specials: e.specials || [null, null, null], updated: new Date().toISOString() });
    e.ab = GLB.setFighter(e.ab, data); e.fighter = data; e.weight = e.ab.byteLength; await idbSet('p1', { blob: new Blob([e.ab]), name: e.name }); e.dirty = false;
    $('xMsg').textContent = '技を記録しました（この端末のデータを上書き）。ほかの端末で遊ぶときは、ファイルに書き出して持っていけます。'; $('xSave').style.display = '';
  }
  $('ov-exit').classList.add('on');
};
$('xSave').onclick = () => download(ENT.p1.ab, safeName(ENT.p1.name) + '.fighter.glb');
$('xFight').onclick = async () => { $('ov-exit').classList.remove('on'); const e1 = await freshEntry(ENT.p1), e2 = await freshEntry(ENT.p2); clearPlay(); screen('play'); startMatch(e1, e2); };
$('xTitle').onclick = () => { $('ov-exit').classList.remove('on'); SCREENS.title(); };

/* ---------- 勝ちゼリフ（S のみ。勝った側の「使う技」で選ぶ。vs は相手ごとの一言。すべてこの作品のオリジナル） ---------- */
const WIN_QUOTES = {
  luke: { any: ['基本を積み重ねた分だけ、拳は応えてくれる。', 'いい勝負だった。次はもっと速く来い。', '迷ったら前へ。それだけのことだ。', '守りも攻めも、まずは一歩目からだ。'],
    vs: { bold: 'つかまれる前に下がる。わかっていても怖い相手だな。', hayate: '速さには、待つ拳で答える。', souma: '弾をくぐるのにも、もう慣れた。' } },
  bold: { any: ['捕まえた。それで終わりだ。', '逃げ足には自信があったか？　俺の腕のほうが長かったな。', '重い一撃は、重い覚悟で受け止めろ。', 'ガードの上からでも、つかめるものはつかむ。'],
    vs: { luke: '弾も拳も、近づいてしまえば関係ない。', hayate: '走り回っても、最後は俺の腕の中だ。', souma: '遠くから撃つなら、もっと遠くへ行くんだったな。' } },
  hayate: { any: ['遅い遅い！　一歩目で勝負はついてた。', '蹴りの数なら誰にも負けない。', '止まったら負け。だから止まらない。', '上か下か、迷った時点で俺の勝ち。'],
    vs: { luke: '弾が来る前に、もう目の前にいたろ？', bold: 'つかまる距離にいなけりゃ、怖くない。', souma: '溜めてる間に、三回は蹴れるんだ。' } },
  souma: { any: ['焦りは隙。隙は負け。', '待つことも、戦うことだ。', '来るとわかっていれば、落とすのはたやすい。', '溜めた分だけ、一撃は重くなる。'],
    vs: { luke: '同じ飛び道具なら、撃つ間が短いほうが勝つ。', bold: '近づかせなければ、その腕も届かない。', hayate: '速い足ほど、跳ぶ瞬間が読みやすい。' } },
};
function winQuote(w) {
  if (MODE !== 'S' || !w || !w.kit) return '';
  const Q = WIN_QUOTES[w.kit.id]; if (!Q) return '';
  const o = w === P1 ? P2 : P1, vs = o && o.kit && Q.vs[o.kit.id];
  return vs && Math.random() < .5 ? vs : Q.any[(Math.random() * Q.any.length) | 0];
}
/* ---------- 結果 ---------- */
SCREENS.result = (w) => {
  $('rTitle').textContent = VS2 ? (w === P1 ? '1P WIN' : w === P2 ? '2P WIN' : 'DRAW') : w === P1 ? 'YOU WIN' : w === P2 ? 'YOU LOSE' : 'DRAW';
  voice(VS2 ? (w === P1 ? 'p1_wins' : w === P2 ? 'p2_wins' : 'draw') : w === P1 ? 'you_win' : w === P2 ? 'you_lose' : 'draw');
  $('rSub').textContent = (w ? w.name + ' の勝利' : '引き分け') + '（' + game.wins[0] + ' - ' + game.wins[1] + '）';
  if (MODE === 'S' && !VS2 && !game.demo) { // CPU 戦の連勝数（S のみ。負け・引き分けで0に戻る。最高記録も覚える）。localStorage crimeFightS.streak / crimeFightS.best
    let st = 0, best = 0; try { st = +localStorage.getItem('crimeFightS.streak') || 0; best = +localStorage.getItem('crimeFightS.best') || 0; } catch (e) { }
    st = w === P1 ? st + 1 : 0; best = Math.max(best, st); try { localStorage.setItem('crimeFightS.streak', String(st)); localStorage.setItem('crimeFightS.best', String(best)); } catch (e) { }
    if (st > 0) $('rSub').textContent += '　' + st + '連勝中' + (st < best ? '（最高 ' + best + '連勝）' : st > 1 ? '（最高記録）' : '');
  }
  const wq = winQuote(w); $('rQuote').textContent = wq ? '「' + wq + '」' : ''; $('rQuote').style.display = wq ? '' : 'none';
  $('rStats').innerHTML = statsHtml();
  $('ov-result').classList.add('on');
};
$('again').onclick = async () => { $('ov-result').classList.remove('on'); const e1 = await freshEntry(ENT.p1), e2 = await freshEntry(ENT.p2); clearPlay(); screen('play'); startMatch(e1, e2); };
$('toTrain').onclick = () => { $('ov-result').classList.remove('on'); SCREENS.training(); };
$('toTitle').onclick = () => { $('ov-result').classList.remove('on'); SCREENS.title(); };
/* ---------- ポーズ・技表 ---------- */
const pauseOpen = () => $('ov-pause').classList.contains('on');
function openPause() {
  if (!P1 || !P1.update || game.demo || !['intro', 'fight', 'training'].includes(game.mode)) return;
  game.pauseFrom = game.mode; game.mode = 'paused'; const tr = game.pauseFrom === 'training';
  $('pzReset').style.display = tr ? '' : 'none'; $('pzQuit').textContent = tr ? 'トレーニングを出る' : 'タイトルへ'; $('ov-pause').classList.add('on');
}
function closePause() { if (!pauseOpen()) return; $('ov-pause').classList.remove('on'); $('ov-moves').classList.remove('on'); if (game.mode === 'paused' && game.pauseFrom) game.mode = game.pauseFrom; game.pauseFrom = null; }
function resetPos() { if (!P1 || !P1.update) return; clearProj(); P1.reset(); P2.reset(); if (game.mode === 'training' || game.pauseFrom === 'training') { game.lastHit = null; $('trInfo').textContent = '位置をリセットしました'; } }
$('quit').onclick = openPause; $('fpause').onclick = openPause;
$('pzResume').onclick = closePause;
$('pzReset').onclick = () => { resetPos(); closePause(); };
$('pzMoves').onclick = () => openMoves();
$('pzQuit').onclick = () => { const tr = game.pauseFrom === 'training'; $('ov-pause').classList.remove('on'); if (tr) { game.mode = 'training'; game.pauseFrom = null; $('trExit').onclick(); } else SCREENS.title(); };
$('trReset').onclick = resetPos;
addEventListener('keydown', e => {
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.code === 'Escape') { e.preventDefault(); if ($('ov-moves').classList.contains('on')) $('ov-moves').classList.remove('on'); else if (pauseOpen()) closePause(); else openPause(); }
  else if (e.code === 'Backspace' && game.mode === 'training') { e.preventDefault(); resetPos(); }
});
const LV = { high: '上段', mid: '中段', low: '下段', over: '中段（立ちガード）', smid: '特殊中段（立ち・しゃがみどちらでもガード）' };
// T：元ネタの表記（1＝左P 2＝右P 3＝左K 4＝右K、↘＝斜め前下、立ち途中＝しゃがみから↓を離した直後）
const NM_KEY_T = { jab: '1', p12: '1,2', cross: '2', fkick: '3', hkick: '4', cpunch: '↓1（↓2）', d4: '↓4', sweep: '↓3', df1: '↘1', df2: '↘2', ws1: '立ち途中1', ws2: '立ち途中2', ws4: '立ち途中3（4）', jpunch: '空中でP', jkick: '空中でK', dashP: '→→ P', dashK: '→→ K' };
const NM_KEY = { jab: '弱P', cross: '強P（弱P→Pでも）', fkick: '弱K（弱P→Kでも）', hkick: '強K（弱P→弱P→Kでも）', cpunch: '↓弱P', sweep: '↓強K', jpunch: '空中で弱P', jkick: '空中で強K', dashP: '→→ P', dashK: '→→ K',
  P: '弱P', HP: '強P', LK: '弱K', K: '強K', dP: '↓弱P', dHP: '↓強P', dLK: '↓弱K', dK: '↓強K', jP: '空中で弱P', jHP: '空中で強P', jLK: '空中で弱K', jK: '空中で強K' };
const SYS = {
  T: [['レイジ', '体力25%以下', '攻撃力アップ'], ['起死回生', 'レイジ中に Space（1回）', '無敵の大技'], ['壁やられ', '壁際で強い攻撃', '壁に張り付いてよろける'], ['受け身', 'ダウン中に J／K', 'すぐ起き上がる']],
  G: [['ガトリング', 'J→K→L の順', '当たったら次の技につながる'], ['ジャンプキャンセル', 'K・↓Kが当たったら ↑', '追いかけて空中コンボ'], ['ロマンキャンセル', 'テンション50%で Space', '技の隙を消す'], ['覚醒必殺技', 'テンション100%で Space', '技1を強化して出す'], ['バースト', '食らい中・ガード中に Space（青ゲージ満タン）', '相手を吹き飛ばす'], ['空中ダッシュ・二段ジャンプ', '空中で →→ ／ ↑', '']],
  S: [['ドライブインパクト', 'Space（ドライブ1）', '2発まで耐えて突っ込む。壁際・カウンターでクラッシュ'], ['ドライブパリィ', 'H 長押し（ドライブ0.5＋α）', '攻撃をさばく。押した直後はパーフェクトパリィ（反撃は半分）'], ['ドライブラッシュ', 'ドライブパリィ中に →→（ドライブ1）／技が当たったら H（ドライブ3）', '一気に詰める。次の技が有利に'], ['オーバードライブ', '必殺技をすばやく2回（ドライブ2）', '強い版の必殺技'], ['ドライブリバーサル', 'ガード中に Space（ドライブ2）', '相手を押し返す'], ['バーンアウト', 'ドライブ0', 'ドライブの行動ができず、ガードでも削られる'], ['スーパーアーツ', 'Y／→＋Y／↓＋Y（SA1〜3）', 'SA1・SA2・SA3。体力25%以下のSA3はクリティカルアーツ'], ['起き上がり', 'ダウン中に J／K ／ ←', 'その場／後ろ受け身。起き上がった瞬間から当たる'], ['モダン操作', '必殺技ボタン（I・O・P）', 'ボタン1つで出すと威力8割、コマンドなら満額'], ['アシスト', 'Shift を押しながら J／K／↓J を連打', '小P→小P→旋風二段脚→SA2（ゲージがあれば）／大K→天衝拳／しゃがみ小P→しゃがみ小P→裂空弾。威力8割'], ['投げ抜け', 'つかまれた直後7F以内に投げ', '見てからは間に合わない。先に入れて空振りすると PUNISH COUNTER'], ['重ね', '起き上がりに攻撃判定の後半を当てる', '後半ほど有利が増える（最大+6F）']],
};
// S（ルーク・モダン）の技表：発生・ヒット／ガード時の有利・ダメージ（sf6_luke_data.json の値）
function sMoveList(row, K) {
  K = K || KITS.luke; const LK_ = K === KITS.luke, NMk = K.N, SPk = K.S, LIST = K.list || SF_LIST, CMDC = K.cmdC || SF_CMD_C;
  const LVJ = { high: '', low: '下段', over: '中段' }, adv = v => (v >= 0 ? '+' : '') + v;
  const fr = d => { if (!d) return ''; const hs = d.hits.length ? d.hits : d.proj ? [d.proj] : d.projs || [], h = hs[0]; if (!h) return '全体' + d.total + 'F';
    const st = d.proj || d.projs ? h.at : h.st, last = hs[hs.length - 1], lst = d.proj || d.projs ? last.at : last.st, rem = d.total - lst, rem0 = d.contactEnd || rem;
    if (h.grab) return '発生' + (h.st + 1) + '・つかみ（ガード不可）・ダウン+' + h.adv + '・' + Math.round(h.dmg * SF_HP_SCALE) + '・空振り全体' + d.total + 'F';
    const dmg = Math.round(hs.reduce((t, x) => t + (x.dmg || 0), 0) * SF_HP_SCALE);
    return '発生' + (st + 1) + '・' + (last.down ? 'ダウン+' + last.kd : d.air ? 'ヒット時のけぞり' + last.hs + 'F' : 'ヒット' + adv(last.hs - rem0)) + (last.ub ? '・ガード不可' : '・ガード' + (d.air ? '硬直' + last.bs + 'F' : adv(last.bs - rem0))) + '・' + dmg + (LVJ[last.h] ? '・' + LVJ[last.h] : '') + (d.cancel ? '・キャンセル ' + d.cancel : ''); };
  const C = typeof CLS === 'function' && CLS(); // クラシックなら入力をクラシックの表記に
  const T = (title, list, src) => '<h3>' + title + '</h3><table>' + list.map(([k, key]) => { const d = src[k]; return d ? row(d.name, C ? (CMDC[k] || (/^(sb|fk|up)[MH]$|^(fk[MH][hp])$|^(ncOD|imOD)$/.test(k) ? '' : key)) : key, fr(d)) : ''; }).join('') + '</table>';
  let h = T('通常技・特殊技（' + K.name + '・' + (C ? 'クラシック' : 'モダン') + '）', C ? LIST.normal.concat(LIST.normalC || []) : LIST.normal, NMk) + T('ターゲットコンボ（当たるかガードされたら続けて押す）', LIST.tc, NMk);
  h += '<table>' + row(LK_ ? '投げ（スウィーパー）' : '投げ', (C ? '弱P＋弱K' : '弱＋中') + ' ／ 投げボタン', '発生5・1200・ダウン+19') + row(LK_ ? '後ろ投げ（スクラッパー）' : '後ろ投げ', C ? '←＋弱P＋弱K' : '←＋弱＋中', '発生5・1200・ダウン+14・入れ替わる') + (C ? row('ドライブパリィ', '中P＋中K（押している間）', '') + row('ドライブインパクト', '強P＋強K', '') : '') + '</table>';
  h += T(C ? '必殺技（OD は同じ種類のボタン2つ）' : '必殺技（SP ボタンは威力0.8倍、コマンドは等倍）', LIST.sp, SPk) + T('スーパーアーツ', LIST.sa, NMk);
  h += '<p class="how">キャンセル：C＝必殺技・スーパーアーツ・ドライブラッシュ、SA＝スーパーアーツだけ、SA3＝SA3だけ、SA2＝SA2・SA3。' + (LK_ ? '数値は公式の技表（2026-10-13 の調整まで）を元にしている。' : K.name + 'はこの作品のオリジナルのキャラ。') + '</p>';
  return h;
}
function openMoves() {
  const NMs = NORMALS[MODE === 'G' && GVS() ? 'GV' : MODE], SP = SPECIALS[MODE], e = ENT.p1 || {}, row = (a, b, c) => '<tr><th>' + esc(a) + '</th><td>' + esc(b) + '</td><td>' + esc(c || '') + '</td></tr>';
  let h = '<h2>' + { T: 'T 重撃', G: 'G 空中', S: 'S ドライブ' }[MODE] + '</h2>';
  if (MODE === 'T') h += '<h3>基本</h3><table>' + row('ガード', '前に入れない（立ち・←）', '立っているだけで上段・中段をガード。↓（↙）で下段をガード、上段はしゃがみでかわす') + row('ダッシュ・バックダッシュ', '→→ ／ ←←', '') + row('投げ', '1＋3 ／ 2＋4（U）', '←を押しながらで後ろ投げ。しゃがみでかわせる') + row('投げ抜け', '1＋3の投げは1、2＋4の投げは2', 'つかまれてから20F以内。1＋2ならどちらでも抜ける') + row('確定反撃', 'ガード時 -10F 以下', '10Fのジャブが確定で入る（トレーニングに表示）') + row('カウンターヒット', '相手の技の出だし〜持続に当てる', 'ダメージ1.2倍。上段回し蹴り・足払いはダウン') + '</table>';
  else h += '<h3>基本</h3><table>' + row('移動・ジャンプ・しゃがみ', '←→ ↑ ↓（WASD）', '下がるとガード、↙でしゃがみガード') + row('ダッシュ', '→→', MODE === 'T' ? '' : '←←でバックステップ') + row('投げ', 'P＋K同時（U）', '←を押しながらで後ろ投げ。つかまれたら投げで投げ抜け') + row('ジャストガード', '当たる直前に ←', 'ガードの硬直が短くなる') + '</table>';
  const NK = MODE === 'T' ? NM_KEY_T : NM_KEY, fa = v => (v > 0 ? '+' : '') + v;
  if (MODE !== 'S') h += '<h3>通常技</h3><table>' + Object.keys(NK).filter(k => NMs[k] && NMs[k].hits[0]).map(k => { const d = NMs[k], h0 = d.hits[0], rr = d.total - h0.st; return row(d.name, NK[k], '発生' + (h0.st + 1) + 'F・' + (LV[h0.h] || '') + (MODE === 'T' && !d.air && !d.slide ? '・ガード' + fa(h0.bs - rr) + (h0.launch ? '' : '・ヒット' + fa(h0.hs - rr)) + (h0.ch && h0.ch.down ? '・カウンターでダウン' : '') : '') + (h0.down ? '・ダウン' : h0.launch ? '・浮かせ' : '')); }).join('') + '</table>';
  if (MODE === 'S') h += sMoveList(row, kitOf(ENT.p1 || PICK.p1));
  else if (MODE === 'T') h += '<h3>必殺技（サンプル）</h3><table>' + row('風神拳', '→ N ↓↘＋右P ／ 必殺ボタン（0.8倍）', '発生15・上段・浮かせ・ガード-10') + row('雷神拳', '↘と右Pを同じフレームに', '発生11・ガード+5（最速入力）') + '</table><p class="how">鉄拳と同じく、通常技から必殺技へのキャンセルはできない。</p>';
  else if (MODE === 'G') h += '<h3>必殺技（サンプル）</h3><table>' + row('地走り炎', '↓↘→＋P ／ 必殺ボタン（0.8倍）', '地面を走る炎・発生14。通常技から必殺技キャンセルできる') + '</table>';
  else if (!basicOnly()) h += '<h3>必殺技</h3><table>' + SP_KEYS.map((k, i) => { const own = (e.specials || [])[i]; return row(own ? own.name + '（自分の技）' : SP[k].name, ['I ／ ↓↘→J', 'O ／ →↓↘J', 'P ／ ↓↙←K'][i], own ? SP_SLOT_NAMES[i] + 'の枠' : ['飛び道具', '出だし無敵の対空', '前進2段・ダウン'][i]); }).join('') + '</table>';
  if (!BASIC_ONLY) h += '<h3>技1〜3（自分の技）</h3><table>' + [0, 1, 2].map(i => row((e.moves || [])[i] ? e.moves[i].name : '空き', ['L', '→＋L', '↓＋L'][i], '')).join('') + '</table>';
  h += '<h3>キー</h3><table>' + row('弱P・強P', 'J ／ I', 'スマホは右上の2つ') + row('弱K・強K', 'K ／ O', 'スマホは右下の2つ') + '</table>';
  h += '<h3>システム</h3><table>' + SYS[MODE].filter(r => !basicOnly() || !/技|必殺|スーパーアーツ|オーバードライブ/.test(r[0])).map(r => row(...r)).join('') + '</table>';
  h += '<p class="how">スマホは画面のボタン、2人対戦とゲームパッドのボタンはタイトルの説明を見てください。</p>';
  $('mvBody').innerHTML = h; $('ov-moves').classList.add('on');
}
$('mvClose').onclick = () => $('ov-moves').classList.remove('on');
$('tMoves').onclick = openMoves;

/* ---------- ループ ---------- */
// 画面の割り付け。スマホ（短い辺600px未満）は縦画面に固定：上から マーキー（筐体）→ 体力などの帯 → モニター（16:9）→ 操作パネル。
// 横にすると「縦にしてください」。PC・タブレットはモニター（16:9）を画面いっぱいに収める。位置は CSS 変数（--mx・--my・--mw・--mh）で渡す
let CAB = true; try { CAB = localStorage.getItem('crimeFight.cab') !== '0'; } catch (e) { }
const safeProbe = document.createElement('div'); safeProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none'; document.body.appendChild(safeProbe);
/* 対面：上から 2Pの操作 → 2Pのモニター（上下反転）→ 帯 → 1Pのモニター → 1Pの操作。上下対称（2P側は #faceTop を180度回して同じ CSS で置く）。
   モニターは横幅いっぱいの 16:9 が基本。操作の欄が 220px を切るなら、モニターを横長（2.4:1 まで）にして欄を空ける。
   それでも足りなければ欄 170px まで詰め、最後はモニターの幅を縮める。横長にした分は上下が切れる（横の見える範囲は同じ） */
const FACE_MID = 11, FACE_AMAX = 2.4, FACE_C1 = 220, FACE_C2 = 170;
const safeProbeB = document.createElement('div'); safeProbeB.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none'; document.body.appendChild(safeProbeB);
function resizeFace() {
  const W = innerWidth, H = innerHeight, b = document.body, phone = MOBILE && Math.min(W, H) < 600;
  b.classList.add('vlay'); b.classList.remove('cab', 'portrait'); b.classList.toggle('turn', phone && W > H);
  // 高さが足りない横画面でも、縦横比を調べる前に正の高さにする。負の高さでは縮小処理を通らず描画が消える。
  let mw = W, mh = Math.max(80, Math.min(Math.round(W * 9 / 16), Math.floor((H - FACE_MID - 2 * FACE_C1) / 2)));
  if (mw / mh > FACE_AMAX) { mh = Math.min(Math.round(W / FACE_AMAX), Math.floor((H - FACE_MID - 2 * FACE_C2) / 2)); mh = Math.max(80, mh); if (mw / mh > FACE_AMAX) mw = Math.round(mh * FACE_AMAX); }
  const ctl = Math.floor((H - FACE_MID - 2 * mh) / 2), mx = Math.round((W - mw) / 2), my = ctl + mh + FACE_MID;
  const k = Math.max(.5, Math.min(1, (ctl - (safeProbeB.offsetHeight || 0) - 52) / 172)); // ボタンの縮小率（上の列 40px を除いた残りに収める）
  const ds = document.documentElement.style, px = n => Math.round(n) + 'px';
  ds.setProperty('--mx', px(mx)); ds.setProperty('--my', px(my)); ds.setProperty('--mw', px(mw)); ds.setProperty('--mh', px(mh)); ds.setProperty('--ctl', px(ctl));
  ds.setProperty('--fy', px(ctl)); ds.setProperty('--fh', px(mh * 2 + FACE_MID)); ds.setProperty('--fmid', px(FACE_MID)); ds.setProperty('--k', k.toFixed(3));
  const asp = mw / mh; PIX.setLayout(asp, FACE_MID / mh);
  cam.aspect = asp; cam.fov = 2 * Math.atan(Math.tan(20 * Math.PI / 180) * (16 / 9) / asp) * 180 / Math.PI; cam.updateProjectionMatrix(); // 横の見える範囲は 16:9・40° と同じ
}
// 後から読み込むモード（ベルト CF_BELT・ダンジョン CF_DIABLO）が動いている間は、frame・resize・戻るボタンをそちらに任せる
const extMode = () => (window.CF_BELT && CF_BELT.active && CF_BELT) || (window.CF_DIABLO && CF_DIABLO.active && CF_DIABLO) || null;
function resize() {
  const XM = extMode(); if (XM) { XM.resize(); return; } // ベルトスクロール（crime-fight/belt/）・ダンジョン（crime-fight/diablo/）は自分で割り付ける
  if (FACE_ON) { resizeFace(); return; }
  PIX.setLayout(16 / 9, 0);
  const W = innerWidth, H = innerHeight, phone = MOBILE && Math.min(W, H) < 600, v = phone && H >= W, cab = v && CAB, b = document.body, st = safeProbe.offsetHeight || 0;
  b.classList.toggle('vlay', v); b.classList.toggle('turn', phone && !v); b.classList.toggle('portrait', H > W && MOBILE && !v); b.classList.toggle('cab', cab);
  let mx, my, mw, mh, hudY = 0, marq = 0;
  if (v) { marq = cab ? Math.round(W * .1) : 0; hudY = st + marq + 4; const pad = cab ? 14 : 4; mw = W - pad * 2; mh = Math.round(mw * 9 / 16); mx = pad; my = hudY + 84 + (cab ? 10 : 2); }
  else { mw = Math.min(W, H * 16 / 9); mh = mw * 9 / 16; mx = (W - mw) / 2; my = (H - mh) / 2; }
  const ds = document.documentElement.style, px = n => Math.round(n) + 'px';
  ds.setProperty('--mx', px(mx)); ds.setProperty('--my', px(my)); ds.setProperty('--mw', px(mw)); ds.setProperty('--mh', px(mh)); ds.setProperty('--hudY', px(hudY)); ds.setProperty('--marq', px(marq + st));
  ds.setProperty('--ctl', px(v ? H - (my + mh + (cab ? 12 : 4)) : 0));
  { const ctl = v ? H - (my + mh + (cab ? 12 : 4)) : 0, room = ctl - 70 - 124 - (st ? 0 : 0); // 1人用のボタンの大きさ：上の 70px（トレーニングの帯・SA ゲージ）と、上の列・すき間 124px を除いた高さに2段が収まる大きさ
    ds.setProperty('--u', px(Math.max(56, Math.min(W * .195, 82, room / 2)))); ds.setProperty('--c', px(Math.max(52, Math.min(W * .17, 72, (W * .56 - 24) / 3, room / 2)))); }
  cam.aspect = 16 / 9; cam.fov = 40; cam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
let acc = 0, last = performance.now();
/* ---------- フレームレート：表示（F2 か URL に ?fps、localStorage crimeFight.fps）と動的解像度 ---------- */
const PERF = { show: false, n: 0, sum: 0, worst: 0, t: 0, slow: 0, good: 0, since: 0 };
PERF.show = true; try { PERF.show = /[?&]fps\b/.test(location.search) || localStorage.getItem('crimeFight.fps') !== '0'; } catch (e) { } // 開発段階なので初期値は表示（F2 で切り替え）
const fpsEl = document.createElement('div'); fpsEl.id = 'fps'; document.body.appendChild(fpsEl);
fpsEl.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:60;font:12px/1.3 monospace;color:#9f9;background:rgba(0,0,0,.6);padding:2px 6px;pointer-events:none;white-space:pre;display:' + (PERF.show ? 'block' : 'none');
addEventListener('keydown', e => { if (e.code !== 'F2') return; e.preventDefault(); PERF.show = !PERF.show; fpsEl.style.display = PERF.show ? 'block' : 'none'; try { localStorage.setItem('crimeFight.fps', PERF.show ? '1' : '0'); } catch (e2) { } });
// 60fps を割りそうなら内部解像度を1段下げ（2秒続いたら）、余裕が戻れば上げる（8秒続いたら）。変更のあとは4秒あける
function perfTick(dt, playing) {
  PERF.n++; PERF.sum += dt; PERF.worst = Math.max(PERF.worst, dt); PERF.t += dt; PERF.since += dt;
  if (PERF.t < 1) return;
  const fps = PERF.n / PERF.sum;
  if (playing && fps < 55) { PERF.slow++; PERF.good = 0; } else if (fps >= 58.5) { PERF.good++; PERF.slow = 0; } else { PERF.slow = 0; PERF.good = 0; }
  if (PERF.since > 4) {
    if (PERF.slow >= 2 && PIX.lvl < PIX.levels.length - 1) { PIX.setLevel(PIX.lvl + 1); PERF.since = 0; PERF.slow = 0; }
    else if (PERF.good >= 8 && PIX.lvl > 0) { PIX.setLevel(PIX.lvl - 1); PERF.since = 0; PERF.good = 0; }
  }
  if (PERF.show) fpsEl.textContent = fps.toFixed(0) + ' fps  最悪 ' + (PERF.worst * 1000).toFixed(0) + 'ms\n内部 ' + PIX.dims(PIX.lvl).join('×') + '  ブラウン管 ' + (PIX.crt ? 'ON' : 'OFF') + '\n描画 ' + PIX.calls + '回 ' + ((PIX.tris || 0) / 1000).toFixed(0) + 'k三角形';
  PERF.n = 0; PERF.sum = 0; PERF.worst = 0; PERF.t = 0;
}
// 対面の画面にするか（2人対戦で対面を選び、対戦中のとき。アーケード・トレーニング・デモは通常の画面）
function faceTick() {
  const b = document.body, f = !!(FACE && VS2 && !ARCADE && !game.demo && P1 && P1.update && b.classList.contains('scr-play') && !b.classList.contains('training'));
  if (f === FACE_ON) return; FACE_ON = f; b.classList.toggle('face', f); if (f) faceSyncLabels(); else { INS[1].touch.l = INS[1].touch.r = INS[1].touch.u = INS[1].touch.d = 0; } resize();
}
/* 戻るボタン：開いている画面のうち、いちばん上のものを閉じる・ひとつ前へ戻る */
function backTarget() {
  const XM = extMode(); if (XM) return () => XM.back();
  const on = id => { const e = $(id); return e && e.classList.contains('on'); }, b = document.body;
  if (on('crop')) return () => $('cropNo').click();
  if (on('ov-keys')) return () => closeKeys();
  if (on('ov-moves')) return () => $('mvClose').click();
  if (on('ov-pause')) return () => $('pzResume').click();
  if (on('smpl')) return () => $('smpl').classList.remove('on');
  if (on('reg')) return () => $('rCancel').click();
  if (on('ov-exit')) return () => $('xTitle').click();
  if (on('ov-result')) return () => $('toTitle').click();
  if (on('ov-rank')) return () => $('rkTitle').click();
  if (on('ov-cont')) return () => $('cQuit').click();
  if (on('ov-weigh')) return () => $('wCancel').click();
  if (on('ov-entry')) return () => SCREENS.title();
  if (b.classList.contains('scr-play') && b.classList.contains('training')) return () => $('trExit').click();
  if (on('ov-title') && tStep !== 'top') return () => setStep('top'); // タイトルの2段目 → モード選びへ
  return null; // タイトルの最初の画面・対戦中（ポーズから戻る）・アーケードの演出中は出さない
}
$('backBtn').onclick = () => { audio(); const f = backTarget(); if (f) f(); };
let backN = 0; function backTick() { if (++backN % 6) return; $('backBtn').classList.toggle('on', !!backTarget()); }
function frame(now) {
  requestAnimationFrame(frame);
  const XM = extMode(); if (XM) { const rawDt = (now - last) / 1000; last = now; backTick(); if (!document.hidden && rawDt < .5) perfTick(rawDt, true); XM.frame(Math.min(.1, rawDt)); return; } // ベルトスクロール・ダンジョンの間は進行・描画を任せる
  faceTick(); backTick(); const rawDt = (now - last) / 1000, dt = Math.min(.1, rawDt); last = now;
  const playing = P1 && P1.update && ['intro', 'fight', 'ko', 'training'].includes(game.mode);
  // setLevel はキャンバスを消去するので、自動画質調整は必ずこのフレームの描画前に行う。
  if (!document.hidden && rawDt < .5) perfTick(rawDt, playing);
  if (playing && !window.CF_FREEZE) { acc += dt * ((game.mode === 'ko' && slowT > 0) || slowMoT > 0 ? .3 : 1); while (acc >= DT) { acc -= DT; if (hitstop > 0) { hitstop--; holdStep(); continue; } if (slowT > 0) slowT--; step(); } }
  else if (P1 && P1.update) { acc += dt; while (acc >= DT) { acc -= DT; P1.sf++; if (P2.update) P2.sf++; } }
  if (P1) { P1.render(); P2.render(); }
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.userData.t += dt; const t = s.userData.t / s.userData.life; s.scale.set(s.userData.s * (.5 + t) * (s.userData.flip || 1), s.userData.s * (.5 + t), 1); s.material.opacity = 1 - t; if (t >= 1) { S.remove(s); s.material.dispose(); sparks.splice(i, 1); } }
  fxTick(dt); // 絵のエフェクト（game.js）
  if (viewObj && game.mode === 'weigh') viewObj.rotation.y += dt * .3;
  updateCamera(); if (P1 && P1.update && game.mode !== 'entry') drawHud(); PIX.render(); drawBoxes(); bgmTick();
}
requestAnimationFrame(frame);

/* ---------- 起動 ---------- */
(async () => {
  SCREENS.title();
  try {
    const s1 = await idbGet('p1'), s2 = await idbGet('p2');
    const fromSaved = async s => { if (!s) return null; const ab = await s.blob.arrayBuffer(), g = GLB.parse(ab); if (!GLB.getFighter(g)) return null; return entryFromAB(ab, s.name); };
    for (const [k, s] of [['p1', s1], ['p2', s2]]) { const e = PICK[k].kind === 'file' ? await fromSaved(s).catch(() => null) : null; if (e) ENT[k] = e; else { if (PICK[k].kind === 'file') PICK[k].kind = 'nohead'; await pickSample(k); } }
  } catch (e) { $('st').textContent = '見本を読み込めませんでした：' + e.message; }
  if (game.mode === 'title') drawTitle();
})();
// 確認用（テストスクリプトから状態を読む）
window.CF_DEBUG = { BODY, PERF, PIX, SFM, STAGE: [STAGE_L, STAGE_R], press, setMove(m) { MOVE = m; setCtrlClass(); }, get P1() { return P1; }, get P2() { return P2; }, get game() { return game; }, get ENT() { return ENT; }, get slowMo() { return slowMoT; }, get hitstop() { return hitstop; }, get superT() { return superT; }, get projs() { return PROJ; }, hurt: p => hurtBoxes(p), get bgm() { return BGM.el ? (BGM.el.paused ? '' : BGM.el.getAttribute('src')) : null; }, IN, INS, step: () => { if (hitstop > 0) { hitstop--; holdStep(); } else step(); }, setDummy: m => dummyMode = m };

/* ===== 最初の案内：横画面・ホーム画面に追加（全画面）===== */
(function () {
  const h = $('hello'); if (!h) return;
  let off = false; try { off = localStorage.getItem('crimeFight.hideHello') === '1'; } catch (e) { }
  const standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  const rot = () => { $('helloRot').style.display = document.body.classList.contains('turn') ? 'block' : 'none'; };
  addEventListener('resize', rot); rot();
  if (!off && !standalone) h.classList.add('on');
  $('helloOk').onclick = () => { try { if ($('helloOff').checked) localStorage.setItem('crimeFight.hideHello', '1'); } catch (e) { } h.classList.remove('on'); };
})();

/* ===== iOSの標準動作を抑える（ダブルタップ拡大・ピンチ・長押しメニュー）===== */
(function () {
  const ed = e => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '');
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  document.addEventListener('contextmenu', e => { if (!ed(e)) e.preventDefault(); });
  document.addEventListener('dblclick', e => { if (!ed(e)) e.preventDefault(); }, { passive: false });
  let last = 0;
  document.addEventListener('touchend', e => { const n = Date.now(); if (n - last < 350 && !ed(e)) e.preventDefault(); last = n; }, { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
})();
