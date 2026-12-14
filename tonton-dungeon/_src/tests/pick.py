# キャラ選び（作ったキャラ／見本：首なし・男性素体／動き：赤青緑）と、男性素体の顔写真（高解像度の重ね描き）の確認
# FACE_IMG に顔写真（なければ単色の仮画像を作る）。スクリーンショットは OUT（既定 /tmp）に pick_*.png
import asyncio, os
from playwright.async_api import async_playwright
import mimetypes
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
async def serve(ctx):  # サーバーなしで、リポジトリのファイルをそのまま返す
  async def h(route):
    p = route.request.url.split('?')[0].replace('http://localhost:8765', ''); p += 'index.html' if p.endswith('/') else ''; f = ROOT + p
    await (route.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream') if os.path.isfile(f) else route.fulfill(status=404, body=''))
  await ctx.route('http://localhost:8765/**', h)
NM = os.environ.get('THREE_DIR', 'node_modules/three/'); OUT = os.environ.get('OUT', '/tmp')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome'); FACE = os.environ.get('FACE_IMG')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
MEASURE = """()=>new Promise(res=>{let n=0,ts=[],l=performance.now();
 function f(t){ts.push(t-l);l=t;if(++n<60)requestAnimationFrame(f);else{ts.sort((a,b)=>a-b);res({medianMs:+ts[30].toFixed(1),calls:CF_DEBUG.PIX.calls,faces:CF_DEBUG.PIX.faces.length})}}requestAnimationFrame(f)})"""
async def run(b, vs, W, H, tag):
  ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=W < 500, has_touch=W < 500, device_scale_factor=2 if W < 500 else 1)
  await serve(ctx); pg = await ctx.new_page(); errs = []
  pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
  await pg.add_init_script("try{localStorage.setItem('crimeFight.hideHello','1');localStorage.setItem('crimeFight.vs','%s');localStorage.setItem('crimeFight.mode','S')}catch(e){}" % vs)
  await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
  await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
  await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=180000)
  r = {'tag': tag}
  # 1P：男性素体＋顔写真・青 ／ 2P：男性素体（顔なし）・緑
  await pg.evaluate("document.querySelector('.pk[data-p=p1] [data-k=male]').click()"); await pg.wait_for_function("CF_DEBUG.ENT.p1 && CF_DEBUG.ENT.p1.kind==='male'", timeout=60000)
  if FACE:
    await pg.set_input_files('#ff1', FACE); await pg.wait_for_selector('#crop.on', timeout=30000)
    # 切り抜き：枠を右下へずらし、角で少し大きくしてから決定
    bb = await (await pg.query_selector('#cropBox')).bounding_box(); await pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.mouse.down(); await pg.mouse.move(bb['x'] + bb['width'] / 2 + 20, bb['y'] + bb['height'] / 2 + 15, steps=4); await pg.mouse.up()
    hb = await (await pg.query_selector('#cropHandle')).bounding_box(); await pg.mouse.move(hb['x'] + 10, hb['y'] + 10); await pg.mouse.down(); await pg.mouse.move(hb['x'] + 30, hb['y'] + 40, steps=4); await pg.mouse.up()
    r['crop'] = await pg.evaluate("(()=>{const b=document.getElementById('cropBox');return [b.style.left,b.style.top,b.style.width,b.style.height]})()")
    await pg.screenshot(path=f'{OUT}/pick_{tag}_crop.png'); await pg.click('#cropOk'); await pg.wait_for_function("CF_DEBUG.ENT.p1.face", timeout=30000)
  await pg.evaluate("document.querySelector('.pk[data-p=p1] [data-s=blue]').click()")
  await pg.evaluate("document.querySelector('.pk[data-p=p2] [data-k=male]').click()"); await pg.wait_for_function("CF_DEBUG.ENT.p2 && CF_DEBUG.ENT.p2.kind==='male'", timeout=60000)
  await pg.evaluate("document.querySelector('.pk[data-p=p2] [data-s=green]').click()"); await pg.wait_for_timeout(300)
  r['title'] = await pg.evaluate("[CF_DEBUG.ENT.p1.style, CF_DEBUG.ENT.p2.style, !!CF_DEBUG.ENT.p1.face, document.getElementById('c1card').textContent.slice(0,40)]")
  el = await pg.query_selector('.slots2'); await el.scroll_into_view_if_needed(); await el.screenshot(path=f'{OUT}/pick_{tag}_title.png')
  await pg.evaluate("document.getElementById('start').click()")
  await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="fight"', timeout=90000)
  r['ST'] = await pg.evaluate("[CF_DEBUG.P1.ST.label, CF_DEBUG.P2.ST.label]")
  # 歩く速さ（系統の倍率）
  x0 = await pg.evaluate("CF_DEBUG.P1.x"); await pg.evaluate("CF_DEBUG.INS[0].touch.r=1"); await pg.wait_for_timeout(400); await pg.evaluate("CF_DEBUG.INS[0].touch.r=0")
  r['walk'] = round(await pg.evaluate("CF_DEBUG.P1.x") - x0, 3)
  await pg.wait_for_timeout(600); await pg.screenshot(path=f'{OUT}/pick_{tag}_fight.png')
  r['perf'] = await pg.evaluate(MEASURE)
  r['errors'] = errs[:5] or 'なし'
  await ctx.close(); return r
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    print(await run(b, '1', 390, 844, 'phone'), flush=True)
    print(await run(b, '1', 1280, 800, 'pc'), flush=True)
    print(await run(b, 'f', 390, 844, 'face'), flush=True)
    await b.close()
asyncio.run(main())
