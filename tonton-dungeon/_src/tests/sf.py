"""S（ストリート風）：ドライブインパクト・ドライブパリィ・パーフェクトパリィ・ドライブラッシュ・オーバードライブ・ドライブリバーサル・バーンアウト・スーパーアーツ・PUNISH COUNTER の確認（ヘッドレスChrome）。
リポジトリ直下で python3 -m http.server 8765 を立ててから：
THREE_DIR=.../node_modules/three/ python3 tonton-dungeon/_src/tests/sf.py
"""
import asyncio, os
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()

# 1P・2Pとも人の入力で、1フレームずつ進める。seq = [[フレーム数, 1Pの押しっぱなし, 1Pのボタン, 2Pの押しっぱなし, 2Pのボタン], ...]
RUN = '''([mode, x1, x2, seq, prep]) => {
 const D = CF_DEBUG, P1 = D.P1, P2 = D.P2; D.game.mode = mode;
 P1.reset(x1); P2.reset(x2); P1.tension = P2.tension = 0; P1.burst = P2.burst = 100; if (prep) (new Function('P1', 'P2', prep))(P1, P2);
 const KM = [{ r: 'KeyD', l: 'KeyA', u: 'KeyW', d: 'KeyS', g: 'KeyE' }, { r: 'ArrowRight', l: 'ArrowLeft', u: 'ArrowUp', d: 'ArrowDown', g: 'KeyU' }];
 const seen = []; let first = null;
 for (const [n, h1, b1, h2, b2] of seq) for (let i = 0; i < n; i++) {
  [[h1, b1], [h2 || '', b2]].forEach(([h, b], p) => { for (const k in KM[p]) D.INS[p].keys[KM[p][k]] = h.includes(k) ? 1 : 0; if (i === 0 && b) for (const x of b.split(',')) D.INS[p].buf[x] = 8; });
  D.step();
  const s = P1.state + (P1.atk ? ':' + P1.atk.def.name : '') + ' / ' + P2.state + (P2.atk ? ':' + P2.atk.def.name : '');
  if (seen[seen.length - 1] !== s) seen.push(s);
 }
 for (const I of D.INS) for (const k in I.keys) I.keys[k] = 0;
 return { seen, p1: { x: +P1.x.toFixed(2), hp: Math.round(P1.hp), burst: Math.round(P1.burst) }, p2: { x: +P2.x.toFixed(2), hp: Math.round(P2.hp), burst: Math.round(P2.burst) }, pop: document.getElementById('pop').textContent, p1x: { drive: +P1.drive.toFixed(2), out: P1.burnout, sa: +(P1.sa||0).toFixed(2) }, p2x: { drive: +P2.drive.toFixed(2), out: P2.burnout, stun: P2.stun, crumple: P2.crumple } };
}'''
CASES = [
  ('ドライブインパクトが当たる（ドライブ−1）', 0, 1.1, [[1, '', 'RC'], [40, '']], ''),
  ('ドライブインパクトはジャブを2発まで耐える', 0, .7, [[1, '', 'RC'], [6, ''], [1, '', '', '', 'P'], [6, ''], [1, '', '', '', 'P'], [30, '']], ''),
  ('ドライブインパクトが壁際で当たるとクラッシュ', 2.5, 3.4, [[1, '', 'RC'], [32, '']], ''),
  ('ドライブパリィ（2Pがずっと押す）でダメージなし', 0, .7, [[1, '', 'K', 'g'], [20, '', '', 'g'], [10, '']], ''),
  ('パーフェクトパリィ（当たる直前に押す）', 0, .7, [[1, '', 'K'], [7, ''], [1, '', '', 'g'], [3, '', '', 'g'], [6, '']], ''),
  ('ドライブパリィ中に→→でドライブラッシュ', 0, 2.5, [[4, 'g'], [1, 'gr'], [1, 'g'], [1, 'gr'], [6, '']], ''),
  ('小Pが当たってからドライブパリィボタンでドライブラッシュキャンセル（3本）', 0, .7, [[1, '', 'P'], [7, ''], [8, 'g'], [5, '']], ''),
  ('必殺技ボタンをすばやく2回でオーバードライブ（2本）', 0, 2.4, [[1, '', 'A'], [2, ''], [1, '', 'A'], [60, '']], ''),
  ('ガード中にドライブインパクトボタンでドライブリバーサル（2本）', 0, .7, [[1, '', 'K', 'r'], [12, '', '', 'r'], [1, '', '', 'r', 'RC'], [30, '']], ''),
  ('ドライブが尽きるとバーンアウト→必殺技のガードで削られる', 0, 2.4, [[1, '', 'A', 'r'], [70, '', '', 'r']], 'P2.drive=.05;P2.hurtDrive(.1)'),
  ('SA3（↓＋スーパーアーツ）', 0, .9, [[1, 'd', 'X'], [80, '']], 'P1.sa=3'),
  ('体力25%以下ならクリティカルアーツ', 0, .9, [[1, 'd', 'X'], [80, '']], 'P1.sa=3;P1.hp=20'),
  ('SA1（飛び道具）', 0, 2.4, [[1, '', 'X'], [80, '']], 'P1.sa=1'),
  ('起き上がり：ダウン中にPでその場', 0, .7, [[1, 'd', 'K'], [30, ''], [1, '', '', '', 'P'], [20, '']], ''),
  ('起き上がり：ダウン中に後ろで後ろ受け身', 0, .7, [[1, 'd', 'K'], [30, ''], [6, '', '', 'r'], [20, '']], ''),
  ('投げ抜け：つかまれてすぐ（7F以内）なら抜けられる', 0, .7, [[1, '', 'T'], [6, ''], [1, '', '', '', 'T'], [30, '']], ''),
  ('投げ抜け：遅い（10F後）と間に合わない', 0, .7, [[1, '', 'T'], [16, ''], [1, '', '', '', 'T'], [40, '']], ''),
  ('投げの空振りを大Kで狩ると PUNISH COUNTER', 0, 1.0, [[1, '', '', '', 'T'], [10, ''], [1, '', 'K'], [30, '']], ''),
  ('投げの出だしを小Pでつぶすと COUNTER', 0, .7, [[1, '', 'P', '', 'T'], [20, '']], ''),
  ('モダン：ボタン1つの裂空弾は8割', 0, 2.4, [[1, '', 'A'], [70, '']], ''),
  ('コマンドの裂空弾は満額', 0, 2.4, [[2, 'd'], [2, 'dr'], [1, 'r', 'P'], [70, '']], ''),
  ('足払いの隙に当てると PUNISH COUNTER', 0, .75, [[1, '', 'P'], [20, '']], 'P2.startAtk(P2.normals().dK);P2.atk.f=17'),
]
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 1280, 'height': 720})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
    await pg.add_init_script("localStorage.setItem('crimeFight.vs','2')")
    await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=90000)
    await pg.click('#modes button[data-m=S]'); await pg.click('#start')
    await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"', timeout=90000)
    for name, x1, x2, seq, prep in CASES:
      r = await pg.evaluate(RUN, ['fight', x1, x2, seq, prep + ';P1.drive=P2.drive>.5||P2.burnout?P1.drive:6;'])
      print('==', name); print('  ', ' → '.join(r['seen'])); print('   1P', r['p1'], r['p1x'], '／2P', r['p2'], r['p2x'], '表示:', r['pop'])
    r = await pg.evaluate(RUN, ['fight', 0, 1.1, [[1, '', 'RC'], [3, '']], ''])
    print('== ドライブの使用量表示:', await pg.evaluate("[...document.querySelectorAll('.cost')].map(e=>e.textContent)"))
    # 重ね・バーンアウト中のガード・ダウンの有利（トレーニングの表示で比べる）
    await pg.evaluate("()=>{CF_DEBUG.game.mode='fight'}"); await pg.click('#quit'); await pg.click('#pzQuit'); await pg.click('#train'); await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"', timeout=90000)
    adv = "CF_DEBUG.game.lastHit && CF_DEBUG.game.lastHit.adv"
    await pg.evaluate("()=>CF_DEBUG.setDummy('stand')")
    await pg.evaluate(RUN, ['training', 0, .7, [[1, '', 'K'], [30, '']], '']); a1 = await pg.evaluate(adv)
    await pg.evaluate(RUN, ['training', 0, .7, [[1, '', 'K'], [30, '']], 'P2.state="getup";P2.stun=12;P2.inv=12']); a2 = await pg.evaluate(adv)
    print('== 重ね：ふつうの大K', a1, '／起き上がりに重ねた大K', a2)
    await pg.evaluate("()=>CF_DEBUG.setDummy('guard')")
    await pg.evaluate(RUN, ['training', 0, .55, [[1, '', 'P'], [30, '']], '']); b1 = await pg.evaluate(adv)
    await pg.evaluate(RUN, ['training', 0, .55, [[1, '', 'P'], [30, '']], 'P2.drive=0;P2.burnout=true']); b2 = await pg.evaluate(adv)
    print('== バーンアウト：ふつうのガード', b1, '／バーンアウト中のガード', b2)
    await pg.evaluate("()=>CF_DEBUG.setDummy('stand')")
    await pg.evaluate(RUN, ['training', 0, .7, [[1, 'd', 'K'], [30, '']], '']); print('== ダウンの有利:', await pg.evaluate(adv))
    await pg.evaluate("()=>{CF_DEBUG.game.mode='training'}"); await pg.click('#quit'); await pg.click('#pzQuit'); await pg.click('#xTitle')
    # CPU 同士（デモ）で S の行動を数える
    await pg.evaluate("()=>CF_DEBUG.arcade.demo()"); await pg.wait_for_function("CF_DEBUG.game.demo===true", timeout=60000)
    cnt = await pg.evaluate('''()=>{const D=CF_DEBUG,c={};const seen=new Set();for(let i=0;i<5000&&D.game.demo&&D.P1&&D.P1.update;i++){D.step();if(!D.P1||!D.P1.update)break;for(const p of [D.P1,D.P2]){const k=p.state==='attack'&&p.atk?p.atk.def.name:p.state;if(['throw','parry','drush','getup'].includes(p.state)||(p.atk&&/ドライブインパクト|ドライブリバーサル|スーパーアーツ|強化/.test(p.atk.def.name))){const key=p.state+':'+(p.atk?p.atk.def.name:'')+':'+(p.sf|0);if(!seen.has(key)){seen.add(key);}c[k]=(c[k]||0)+1}}}
      [...document.querySelectorAll('.bn')].forEach(e=>c['帯:'+e.textContent]=(c['帯:'+e.textContent]||0)+1);return c}''')
    print('== CPU同士の S の行動（フレーム数）:', cnt)
    await pg.evaluate("()=>{}")
    await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=90000)
    await pg.click('#modes button[data-m=S]'); await pg.click('#start'); await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"', timeout=90000)
    r = await pg.evaluate(RUN, ['fight', 0, .7, [[1, '', 'K'], [7, ''], [1, '', '', 'g'], [3, '', '', 'g']], ''])
    print('== パーフェクトパリィでスローモーション:', r['pop'], await pg.evaluate('document.getElementById("flash").className'))
    await pg.evaluate("()=>{CF_DEBUG.game.mode='paused'}")
    print('エラー:', errs[:10] or 'なし'); await b.close()
asyncio.run(main())
