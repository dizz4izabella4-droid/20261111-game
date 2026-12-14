"""S の空中コンボ制限・空中リセット・回復できる体力・パーフェクトパリィ後の補正・決まり手、画面（バナー・カットイン・ポーズ・技表）の確認（ヘッドレスChrome）。
リポジトリ直下で python3 -m http.server 8765 を立ててから：
THREE_DIR=.../node_modules/three/ python3 tonton-dungeon/_src/tests/ui.py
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
 return { seen, p1: { x: +P1.x.toFixed(2), hp: Math.round(P1.hp), burst: Math.round(P1.burst) }, p2: { x: +P2.x.toFixed(2), hp: Math.round(P2.hp), burst: Math.round(P2.burst) }, pop: document.getElementById('pop').textContent, p1x: { drive: +P1.drive.toFixed(2), out: P1.burnout, sa: +(P1.sa||0).toFixed(2) }, p2x: { drive: +P2.drive.toFixed(2), out: P2.burnout, stun: P2.stun, crumple: P2.crumple, jug: P2.jug, white: +(P2.white||0).toFixed(1) }, p1w: +(P1.white||0).toFixed(1), bn: [...document.querySelectorAll('.bn')].map(e => e.textContent) };
}'''
CASES = [
  ('空中の相手に通常技→空中で立て直して着地（ダウンしない）', 0, .55, [[1, '', 'P'], [40, '']], 'P2.state="hit";P2.air=true;P2.y=.5;P2.vy=1;P2.stun=20'),
  ('空中コンボ3発を超えると当たらない（必殺技）', 0, .9, [[1, '', 'C'], [40, '']], 'P2.state="hit";P2.air=true;P2.y=.4;P2.vy=1.5;P2.stun=30;P2.jug=3'),
  ('空中コンボ3発までなら当たる', 0, .9, [[1, '', 'C'], [40, '']], 'P2.state="hit";P2.air=true;P2.y=.4;P2.vy=1.5;P2.stun=30;P2.jug=0'),
  ('ドライブインパクトのアーマーで受けた分は白く残る', 0, .7, [[1, '', 'RC'], [6, ''], [1, '', '', '', 'P'], [10, '']], ''),
  ('白い分は1.5秒ほどで戻る', 0, 2.5, [[1, '', 'RC'], [6, ''], [130, '']], 'P1.hp=80;P1.white=10'),
  ('通常の大K（比べる用）', 0, .7, [[1, '', 'K'], [30, '']], ''),
  ('パーフェクトパリィのあとの反撃は半分', 0, .7, [[1, '', '', '', 'K'], [8, ''], [1, '', '', '', ''], [1, '', 'K'], [30, '']], 'P1.ppT=60'),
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
      r = await pg.evaluate(RUN, ['fight', x1, x2, seq, prep])
      print('==', name); print('  ', ' → '.join(r['seen'])); print('   1P', r['p1'], '白', r['p1w'], '／2P', r['p2'], r['p2x'])
    # バナー・カットイン
    r = await pg.evaluate(RUN, ['fight', 0, .75, [[1, '', 'P'], [5, '']], 'P2.startAtk(P2.normals().dK);P2.atk.f=17'])
    print('== 横のバナー（1P側）:', await pg.evaluate("[...document.querySelectorAll('#bn1 .bn')].map(e=>e.textContent)"))
    r = await pg.evaluate(RUN, ['fight', 0, .9, [[1, 'd', 'X'], [5, '']], 'P1.sa=3'])
    print('== スーパーアーツのカットイン:', await pg.evaluate("document.getElementById('cutin').className+' '+document.getElementById('cutin').textContent"))
    # 決まり手（スーパーアーツでKO）
    await pg.evaluate("()=>{const D=CF_DEBUG;for(let i=0;i<60;i++)D.step();D.P1.reset(0);D.P2.reset(.9);D.P2.hp=5;D.P1.hp=50;D.P1.sa=1;D.INS[0].buf.X=8;for(let i=0;i<120;i++)D.step()}")
    print('== 決まり手:', await pg.evaluate("[CF_DEBUG.game.winTypes, document.getElementById('w1').textContent]"))
    await pg.screenshot(path='/home/claude/tw/ui_ko.png')
    # ポーズと技表
    await pg.evaluate("()=>{const D=CF_DEBUG;for(let i=0;i<400&&D.game.mode!=='intro';i++)D.step();for(let i=0;i<200&&D.game.mode==='intro';i++)D.step()}")
    await pg.keyboard.press('Escape'); print('== Escでポーズ:', await pg.evaluate("[CF_DEBUG.game.mode, document.getElementById('ov-pause').classList.contains('on')]"))
    await pg.click('#pzMoves'); txt = await pg.inner_text('#mvBody'); print('== 技表:', txt.split('\n')[0], '/', 'ドライブインパクト' in txt, 'ドライブパリィ' in txt, '大K' in txt)
    await pg.screenshot(path='/home/claude/tw/ui_moves.png')
    await pg.click('#mvClose'); await pg.click('#pzResume'); print('== 再開:', await pg.evaluate("CF_DEBUG.game.mode"))
    print('エラー:', errs[:10] or 'なし'); await b.close()
asyncio.run(main())
