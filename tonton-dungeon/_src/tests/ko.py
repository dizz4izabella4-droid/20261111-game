import asyncio
from playwright.async_api import async_playwright
import os
NM=os.environ.get('THREE_DIR','node_modules/three/')
THREE=open(NM+'build/three.min.js','rb').read();GL=open(NM+'examples/js/loaders/GLTFLoader.js','rb').read()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=await (await b.new_context(viewport={'width':1280,'height':720})).new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append('PE '+str(e)))
    await pg.route('**/three.min.js',lambda r:r.fulfill(body=THREE,content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js',lambda r:r.fulfill(body=GL,content_type='application/javascript'))
    await pg.goto('http://localhost:8765/tonton-dungeon/');await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0",timeout=90000)
    for mode in ['T','G']:
      await pg.click(f'#modes button[data-m={mode}]');await pg.click('#start');await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"',timeout=90000)
      r=await pg.evaluate("""()=>{const D=CF_DEBUG,log=[];for(let round=0;round<2;round++){let n=0;while(D.game.mode!=='fight'&&n++<400)D.step();
        n=0;while(D.game.mode==='fight'&&n++<1500){if(n%30===1){D.P1.x=D.P2.x-.6;D.P2.hp=Math.min(D.P2.hp,3);D.P1.hp=100;D.IN.buf.P=8}D.step()}log.push(D.game.mode+' '+D.game.wins);n=0;while((D.game.mode==='ko')&&n++<400)D.step();log.push('->'+D.game.mode)}return log}""")
      await pg.wait_for_timeout(1500);print(mode,r,await pg.evaluate("document.getElementById('ov-result').classList.contains('on')+' '+document.getElementById('rTitle').textContent"))
      await pg.screenshot(path=f'./out_ko_{mode}.png');await pg.click('#toTitle');await pg.wait_for_timeout(1000)
    print(errs);await b.close()
asyncio.run(main())
