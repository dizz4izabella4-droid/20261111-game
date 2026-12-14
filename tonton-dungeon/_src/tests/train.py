"""トレーニング：必殺技の枠への登録・フレームメーター・入力表示・ゲージ満タン・相手の動き（ヘッドレスChrome）（ヘッドレスChrome）。
リポジトリ直下で python3 -m http.server 8765 を立ててから：
THREE_DIR=.../node_modules/three/ python3 tonton-dungeon/_src/tests/train.py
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
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 1280, 'height': 720})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
    await pg.add_init_script("localStorage.setItem('crimeFight.vs','1')")
    await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=90000)
    await pg.click('#modes button[data-m=S]'); await pg.click('#train'); await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"', timeout=90000)
    # 必殺技の枠（裂空）に見本の「正拳突き」を登録
    await pg.evaluate("document.getElementById('trPanel').classList.add('open')")
    print('枠の見出し:', await pg.inner_text('.sph'))
    await pg.click('#slots2 .slot:nth-child(1) button[data-a=sample]'); await pg.click('#smpl button[data-id=seiken]'); await pg.click('#rOk')
    print('登録後:', await pg.inner_text('#trInfo'))
    r = await pg.evaluate(RUN, ['training', 0, .8, [[1, '', 'A'], [3, '']], ''])
    print('裂空ボタンで出た技:', r['seen'])
    r = await pg.evaluate(RUN, ['training', 0, .8, [[2, 'd'], [2, 'dr'], [1, 'r', 'P'], [3, '']], ''])
    print('↓↘→Pで出た技:', r['seen'])
    r = await pg.evaluate(RUN, ['training', 0, .8, [[1, '', 'A'], [2, ''], [1, '', 'A'], [3, '']], ''])
    print('2回押しで強化:', r['seen'], 'ドライブ', r['p1x']['drive'])
    r = await pg.evaluate(RUN, ['training', 0, 2.4, [[1, '', 'B'], [3, '']], ''])
    print('天衝（空き）は組み込み:', r['seen'])
    # フレームメーター・入力表示
    await pg.evaluate("()=>CF_DEBUG.setDummy('stand')")
    await pg.evaluate(RUN, ['training', 0, .7, [[3, 'd'], [1, '', 'K'], [30, '']], ''])
    await pg.wait_for_timeout(400)
    print('メーター:', await pg.inner_text('#fmInfo'))
    print('入力表示:', (await pg.inner_text('#inLog')).replace('\n', ' ')[:80])
    # ゲージ満タン
    await pg.click('#trGauge'); await pg.evaluate("()=>{const D=CF_DEBUG;D.P1.drive=1;D.P1.sa=0;D.step();D.step()}")
    print('ゲージ満タン:', await pg.inner_text('#trGauge'), await pg.evaluate("[CF_DEBUG.P1.drive,CF_DEBUG.P1.sa]"))
    # 相手：ドライブパリィ・ランダムガード
    await pg.evaluate("()=>CF_DEBUG.setDummy('parry')")
    r = await pg.evaluate(RUN, ['training', 0, .7, [[3, ''], [1, '', 'K'], [25, '']], ''])
    print('相手＝ドライブパリィ:', r['seen'])
    await pg.evaluate("()=>CF_DEBUG.setDummy('rguard')")
    r = await pg.evaluate(RUN, ['training', 0, .7, [[1, '', 'K'], [30, ''], [1, '', 'dK'], [40, '']], ''])
    print('相手＝ランダムガード:', r['seen'])
    await pg.screenshot(path='/home/claude/tw/train.png')
    print('エラー:', errs[:10] or 'なし'); await b.close()
asyncio.run(main())
