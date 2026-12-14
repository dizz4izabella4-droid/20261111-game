import asyncio,sys
from playwright.async_api import async_playwright
import os
NM=os.environ.get('THREE_DIR','node_modules/three/')
THREE=open(NM+'build/three.min.js','rb').read();GL=open(NM+'examples/js/loaders/GLTFLoader.js','rb').read()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=await b.new_context(viewport={'width':1280,'height':720},accept_downloads=True);pg=await ctx.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append('PE '+str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    await pg.route('**/three.min.js',lambda r:r.fulfill(body=THREE,content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js',lambda r:r.fulfill(body=GL,content_type='application/javascript'))
    await pg.goto('http://localhost:8765/tonton-dungeon/');await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0",timeout=90000)
    await pg.set_input_files('#f1',os.environ.get('CHARA_GLB','chara.glb'))
    await pg.wait_for_function("document.body.className.includes('scr-weigh')",timeout=120000);await pg.wait_for_timeout(4000)
    await pg.screenshot(path='./out_w1.png')
    for k in ['dedupe','strip','hidden']:
      await pg.click(f'#wOpts input[data-k={k}]');await pg.wait_for_function("!document.getElementById('wStatus').textContent",timeout=300000);await pg.wait_for_timeout(8000)
      print(k,await pg.text_content('#wKg'),await pg.text_content('#wJudge'))
    await pg.screenshot(path='./out_w2.png')
    await pg.fill('#wName','旅の剣士');await pg.click('#wGo')
    await pg.wait_for_function("document.getElementById('eBtns').classList.contains('on')",timeout=120000);await pg.screenshot(path='./out_w3_entry.png')
    await pg.click('#eTrain');await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"',timeout=120000);await pg.wait_for_timeout(1000)
    await pg.click('#trTop >> text=技の登録')
    await pg.click('#slots button[data-a=sample][data-i="0"]');await pg.click('#smpl button[data-id=shoryu]');await pg.wait_for_timeout(500)
    print('reg',await pg.text_content('#rInfo'))
    await pg.click('#rTry');await pg.wait_for_timeout(900);await pg.screenshot(path='./out_w4_try.png')
    await pg.fill('#rName','剣士アッパー');await pg.click('#rOk');await pg.wait_for_timeout(300);print('slots',await pg.text_content('#slots'))
    await pg.click('#trExit');await pg.wait_for_function("document.getElementById('ov-exit').classList.contains('on')",timeout=60000);print('exit',await pg.text_content('#xMsg'))
    async with pg.expect_download() as dl:
      await pg.click('#xSave')
    d=await dl.value;path='./out_out_fighter.glb';await d.save_as(path);print('download',d.suggested_filename)
    await pg.click('#xTitle');await pg.wait_for_timeout(1500);print('title1',await pg.text_content('#c1card'))
    await pg.reload();await pg.wait_for_function("document.getElementById('c1card').textContent.indexOf('読み込み中')<0",timeout=120000);print('after reload',await pg.text_content('#c1card'))
    print('\n'.join(errs[:10]));await b.close()
asyncio.run(main())
