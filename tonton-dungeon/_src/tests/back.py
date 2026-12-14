# 戻るボタン（左上に固定）の確認：各画面で見えていて押せるか、押すとひとつ前へ戻るか。スマホ縦（Safariの枠 390×664）と PC
# サーバーなしで動く（Playwright がリポジトリのファイルをそのまま返す）。スクリーンショットは OUT に back_<幅>_<画面>.png
import asyncio, os, mimetypes
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/'); OUT = os.environ.get('OUT', '/tmp'); CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
async def serve(route):
  p = route.request.url.split('?')[0].replace('http://localhost:8765', ''); p += 'index.html' if p.endswith('/') else ''; f = ROOT + p
  if f.endswith('three.min.js'): return await route.fulfill(body=THREE, content_type='application/javascript')
  if f.endswith('GLTFLoader.js'): return await route.fulfill(body=GL, content_type='application/javascript')
  await (route.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream') if os.path.isfile(f) else route.fulfill(status=404, body=''))
BACK = """()=>{const b=document.getElementById('backBtn'),r=b.getBoundingClientRect();if(!b.classList.contains('on'))return '出ていない';
 const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e===b?'押せる':'隠れている('+(e&&(e.id||e.className))+')'}"""
WHERE = "(()=>{const o=[...document.querySelectorAll('.ov.on')].map(x=>x.id);return (document.body.className.match(/scr-\\w+/)||[''])[0]+(document.body.classList.contains('training')?'+training':'')+(o.length?' '+o.join(','):'')})()"
ok = ng = 0
async def run(b, W, H):
  global ok, ng
  ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=W < 500, has_touch=W < 500); await ctx.route('**/three.min.js', serve); await ctx.route('**/GLTFLoader.js', serve); await ctx.route('http://localhost:8765/**', serve)
  pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
  await pg.add_init_script("localStorage.setItem('crimeFight.hideHello','1');localStorage.setItem('crimeFight.vs','1')")
  await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=120000)
  async def step(name, go, expect):
    global ok, ng
    await go(); await pg.wait_for_timeout(1500); st = await pg.evaluate(BACK); await pg.screenshot(path=f'{OUT}/back_{W}_{name}.png')
    before = await pg.evaluate(WHERE); await pg.evaluate("document.getElementById('backBtn').click()"); await pg.wait_for_timeout(1500); after = await pg.evaluate(WHERE)
    good = st == '押せる' and expect in after; ok += good; ng += not good
    print(('PASS' if good else 'FAIL'), W, name, st, before, '→', after, flush=True)
  ev = lambda js: (lambda: pg.evaluate(js))
  await step('計量', lambda: pg.set_input_files('#f1', ROOT + '/tonton-dungeon/assets/spare-body-sample.glb'), 'scr-title')
  await step('トレーニング', ev("document.getElementById('train').click()"), 'ov-exit')
  await step('トレーニング終了', ev("0"), 'scr-title')
  await step('ランキング', ev("document.getElementById('tRank').click()"), 'scr-title')
  await pg.evaluate("document.getElementById('start').click()"); await pg.wait_for_timeout(3000)
  await step('ポーズ', ev("document.getElementById('quit').click()"), 'scr-play')
  await pg.evaluate("document.getElementById('quit').click()"); await pg.wait_for_timeout(500)
  await step('技表', ev("document.getElementById('pzMoves').click()"), 'ov-pause')
  print('エラー:', errs[:3] or 'なし'); await ctx.close()
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    await run(b, 390, 664); await run(b, 1280, 720); await b.close()
  print(f'結果: PASS {ok} / FAIL {ng}')
asyncio.run(main())
