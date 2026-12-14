# フレームレートの確認：T・G・S で対戦を始め、描画回数・三角形数・1フレームの時間を出す。
# ソフト描画（ヘッドレス）の ms は実機より何倍も遅いので「前後の比べ」に使う。描画回数・三角形数は機械によらない。
# 目安（HANDOFF.md「軽さのための決まり」）：描画回数 40 以下、舞台だけで三角形 5k 以下。
import asyncio, os
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
MEASURE = """()=>new Promise(res=>{let n=0,ts=[],l=performance.now();const P=CF_DEBUG.PERF;P.show=true;
 function f(t){ts.push(t-l);l=t;if(++n<60)requestAnimationFrame(f);else{ts.sort((a,b)=>a-b);
 const m=(document.getElementById('fps').textContent.match(/描画 (\\d+)回 (\\d+)k/)||[]);res({medianMs:+ts[30].toFixed(1),calls:+m[1],triK:+m[2],quality:P.lvl})}}requestAnimationFrame(f)})"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    errs = []
    for mode in ['T', 'G', 'S']:
      pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page()
      pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
      await pg.add_init_script("try{localStorage.setItem('crimeFight.hideHello','1')}catch(e){}")
      await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
      await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
      await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=180000)
      await pg.click(f'#modes button[data-m={mode}]'); await pg.click('#start'); await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"', timeout=90000)
      await pg.wait_for_timeout(2500)
      print(mode, await pg.evaluate(MEASURE), flush=True); await pg.close()
    print('エラー:', errs[:10] or 'なし'); await b.close()
asyncio.run(main())
