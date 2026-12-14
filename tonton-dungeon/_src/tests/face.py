# 対面（2人・1台を向かい合って）の確認：割り付け・2Pの画面ボタン（向きの読み替え）・ラウンドの文字の複製・描画回数と1フレームの時間（通常の2人対戦との比べ）
# スマホ縦（390×844・タッチ）で S・G・T。スクリーンショットは OUT（既定 /tmp）に face_<モード>_*.png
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
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
MEASURE = """()=>new Promise(res=>{let n=0,ts=[],l=performance.now();
 function f(t){ts.push(t-l);l=t;if(++n<60)requestAnimationFrame(f);else{ts.sort((a,b)=>a-b);res({medianMs:+ts[30].toFixed(1),calls:CF_DEBUG.PIX.calls})}}requestAnimationFrame(f)})"""
LAYOUT = """()=>{const q=s=>[...document.querySelectorAll(s)].map(x=>{const b=x.getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom),Math.round(b.left),Math.round(b.right)]});
 const c=document.getElementById('c');return {canvas:q('#c')[0],cpx:[c.width,c.height],pads:q('#pad'),btnP:q('#bP'),mid:q('#fmid')[0],msg:[...document.querySelectorAll('#msg')].map(m=>m.textContent),rt:CF_DEBUG.PIX.dims(CF_DEBUG.PIX.lvl)}}"""
async def run(b, mode, vs, W=390, H=844):
  ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=True, has_touch=True, device_scale_factor=2)
  await serve(ctx); pg = await ctx.new_page(); errs = []
  pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
  await pg.add_init_script("try{localStorage.setItem('crimeFight.hideHello','1');localStorage.setItem('crimeFight.vs','%s')}catch(e){}" % vs)
  await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
  await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
  await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=180000)
  await pg.evaluate(f"document.querySelector('#modes button[data-m={mode}]').click()"); await pg.evaluate("document.getElementById('start').click()")
  await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"', timeout=90000)
  await pg.wait_for_timeout(600)
  r = {'mode': mode, 'vs': vs, 'size': [W, H]}
  r['face'] = await pg.evaluate("document.body.classList.contains('face')")
  if vs == 'f':
    await pg.screenshot(path=f'{OUT}/face_{mode}_{H}_intro.png')
    r['layout'] = await pg.evaluate(LAYOUT)
    await pg.wait_for_function('CF_DEBUG.game.mode=="fight"', timeout=30000)
    # 2P のスティック：2P から見て右（画面上では左）へ倒す → 世界の左（相手へ前進）になるはず
    x0 = await pg.evaluate("CF_DEBUG.P2.x")
    cx, cy, w = await pg.evaluate("(()=>{const b=document.querySelectorAll('#pad')[1].getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2,b.width]})()")
    await pg.dispatch_event('#faceTop #pad', 'pointerdown', {'pointerId': 7, 'clientX': cx - w * .4, 'clientY': cy, 'bubbles': True})
    await pg.wait_for_timeout(500)
    r['p2_dirs'] = await pg.evaluate("(({l,r,u,d})=>({l,r,u,d}))(CF_DEBUG.INS[1].touch)")
    r['p2_moved'] = round(await pg.evaluate("CF_DEBUG.P2.x") - x0, 3)
    await pg.dispatch_event('#faceTop #pad', 'pointerup', {'pointerId': 7, 'clientX': cx, 'clientY': cy, 'bubbles': True})
    await pg.dispatch_event('#faceTop #bP', 'pointerdown', {'pointerId': 8, 'bubbles': True}); await pg.wait_for_timeout(50)
    r['p2_attack'] = await pg.evaluate("CF_DEBUG.P2.state")
    await pg.dispatch_event('#faceTop #bP', 'pointerup', {'pointerId': 8, 'bubbles': True})
    await pg.wait_for_timeout(700); await pg.screenshot(path=f'{OUT}/face_{mode}_{H}_fight.png')
  else:
    await pg.wait_for_function('CF_DEBUG.game.mode=="fight"', timeout=30000)
  r['perf'] = await pg.evaluate(MEASURE)
  r['errors'] = errs[:5] or 'なし'
  await ctx.close(); return r
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for mode in ['S', 'G', 'T']: print(await run(b, mode, 'f'), flush=True)
    print('通常の2人', await run(b, 'S', '2'), flush=True)
    print('Safariの枠', await run(b, 'S', 'f', 390, 664), flush=True)
    await b.close()
asyncio.run(main())
