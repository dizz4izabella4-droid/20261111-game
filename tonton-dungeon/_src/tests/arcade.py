"""アーケード（VS画面→対戦→得点→次の相手→ALL CLEAR→ランキング）、コンティニュー、乱入、デモの確認（ヘッドレスChrome）。
リポジトリ直下で python3 -m http.server 8765 を立ててから：THREE_DIR=.../node_modules/three/ python3 tonton-dungeon/_src/tests/arcade.py
"""
import asyncio, os
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
WIN = "(w)=>{const D=CF_DEBUG;for(let i=0;i<400&&D.game.mode==='intro';i++)D.step();D.game.time=1;D.P1.hp=w?90:10;D.P2.hp=w?10:90;D.P1.inv=D.P2.inv=999;const r=D.game.round;for(let i=0;i<400&&D.game.round===r&&['fight','ko'].includes(D.game.mode);i++)D.step();}"
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 1280, 'height': 720})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
    await pg.add_init_script("localStorage.clear()")
    await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=90000)
    mode = lambda: pg.evaluate('CF_DEBUG.game.mode')
    async def until(js, t=60000): await pg.wait_for_function(js, timeout=t)
    print('タイトル:', await pg.inner_text('#tHi'), '/ ブラウン管', await pg.evaluate("document.body.classList.contains('crt')"))
    await pg.click('#arcade'); await until("document.getElementById('ov-vs').classList.contains('on')")
    print('VS画面:', (await pg.inner_text('#ov-vs')).replace('\n', ' '))
    await pg.screenshot(path='/home/claude/tw/a_vs.png')
    # 1人目：1R目に負け、2R・3Rで勝つ → FINAL ROUND と得点
    await until("CF_DEBUG.game.mode==='intro'", 90000)
    await pg.evaluate(WIN, False); await until("CF_DEBUG.game.round===2", 20000)
    await pg.evaluate(WIN, True); await until("CF_DEBUG.game.round===3", 20000)
    print('3R目の表示:', await pg.inner_text('#msg'))
    await pg.evaluate("()=>{const D=CF_DEBUG;for(let i=0;i<400&&D.game.mode==='intro';i++)D.step();D.game.time=1;D.P1.hp=100;D.P2.hp=10;D.P1.inv=D.P2.inv=999;for(let i=0;i<90;i++)D.step()}")
    await pg.wait_for_timeout(1400); await pg.evaluate("()=>{const D=CF_DEBUG;for(let i=0;i<300&&['fight','ko'].includes(D.game.mode);i++)D.step()}"); print('ボーナス表示:', (await pg.inner_text('#tally')).replace('\n', ' ')); await pg.screenshot(path='/home/claude/tw/a_tally.png')
    await until("CF_DEBUG.arcade.A.stage===1", 30000)
    print('2人目:', await pg.inner_text('#vsN2'), '得点', await pg.evaluate('CF_DEBUG.arcade.A.score'))
    # 乱入 → 2Pが勝つ → コンティニュー → 続ける
    await until("CF_DEBUG.game.mode==='intro'", 90000)
    await pg.keyboard.press('Digit2'); await until("document.getElementById('ov-chal').classList.contains('on')", 5000); print('乱入画面: OK')
    await until("CF_DEBUG.game.mode==='intro' && !CF_DEBUG.arcade.A.challenge===false", 90000)
    print('乱入対戦の2P:', await pg.evaluate("CF_DEBUG.P2.name"), '/ スコア欄', await pg.inner_text('#score'))
    await pg.evaluate(WIN, False); await until("CF_DEBUG.game.round===2", 20000); await pg.evaluate(WIN, False)
    await until("CF_DEBUG.game.mode==='cont'", 30000); print('コンティニュー画面:', (await pg.inner_text('#ov-cont')).replace('\n', ' ')[:40])
    await pg.wait_for_timeout(1200); await pg.keyboard.press('KeyJ'); await until("document.getElementById('ov-vs').classList.contains('on')", 5000)
    print('続けた後:', (await pg.inner_text('#ov-vs')).replace('\n', ' '), 'コンティニュー', await pg.evaluate('CF_DEBUG.arcade.A.cont'))
    # 残りを全部勝つ
    for k in range(6):
      if await pg.evaluate("['clear','rank'].includes(CF_DEBUG.game.mode)"): break
      await until("CF_DEBUG.game.mode==='intro'", 90000)
      await pg.evaluate(WIN, True); await until("CF_DEBUG.game.round===2", 20000); await pg.evaluate(WIN, True)
      await until("CF_DEBUG.game.mode==='vs'||CF_DEBUG.game.mode==='clear'||CF_DEBUG.game.mode==='rank'", 30000)
      print('  →', await pg.evaluate("CF_DEBUG.game.mode==='vs' ? document.getElementById('vsStage').textContent+' '+document.getElementById('vsN2').textContent : 'ALL CLEAR'"))
    await until("document.getElementById('ov-rank').classList.contains('on')", 15000)
    await pg.fill('#rkIn', 'izz'); await pg.click('#rkOk'); print('ランキング:', (await pg.inner_text('#rkList')).replace('\n', ' '))
    await pg.screenshot(path='/home/claude/tw/a_rank.png')
    await pg.click('#rkTitle'); print('タイトル:', await pg.inner_text('#tHi'), 'VS2戻り', await pg.evaluate("localStorage.getItem('crimeFight.vs')"))
    # デモ
    await pg.evaluate('CF_DEBUG.arcade.demo()'); await until("CF_DEBUG.game.demo===true", 30000); await pg.wait_for_timeout(3000)
    print('デモ中:', await pg.evaluate("[CF_DEBUG.game.mode,CF_DEBUG.P1.state,CF_DEBUG.P2.state,document.body.classList.contains('demo')]"))
    await pg.screenshot(path='/home/claude/tw/a_demo.png')
    await pg.keyboard.press('KeyJ'); await pg.wait_for_timeout(300); print('キーでタイトルへ:', await mode())
    print('エラー:', errs[:10] or 'なし'); await b.close()
asyncio.run(main())
