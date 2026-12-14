import asyncio,sys,json
from playwright.async_api import async_playwright
import os
NM=os.environ.get('THREE_DIR','node_modules/three/')
THREE=open(NM+'build/three.min.js','rb').read();GL=open(NM+'examples/js/loaders/GLTFLoader.js','rb').read()
SIM='''(seq)=>{const D=CF_DEBUG,P1=D.P1,P2=D.P2,log=[];D.game.mode='training';
 const KM={r:'ArrowRight',l:'ArrowLeft',u:'ArrowUp',d:'ArrowDown'};
 for(const [n,hold,press] of seq){for(let i=0;i<n;i++){for(const k in KM)D.IN.keys[KM[k]]=hold.includes(k)?1:0;if(i===0&&press)for(const b of press.split(','))D.IN.buf[b]=8;D.step();}
  log.push([hold,press||'',P1.state,P1.atk?P1.atk.def.name:'',+P1.x.toFixed(2),+P1.y.toFixed(2),'|',P2.state,+P2.x.toFixed(2),+P2.y.toFixed(2),Math.round(P2.hp),P2.combo,P2.comboDmg,Math.round(P1.tension)])}
 for(const k in KM)D.IN.keys[KM[k]]=0;return log}'''
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=await (await b.new_context(viewport={'width':1280,'height':720})).new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append('PE '+str(e)))
    await pg.route('**/three.min.js',lambda r:r.fulfill(body=THREE,content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js',lambda r:r.fulfill(body=GL,content_type='application/javascript'))
    await pg.goto('http://localhost:8765/tonton-dungeon/');await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0",timeout=60000)
    await pg.click('#modes button[data-m='+sys.argv[1]+']');await pg.click('#train');await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"',timeout=60000)
    await pg.evaluate("()=>{const D=CF_DEBUG;D.game.mode='paused';D.P1.x=0;D.P2.x=.7}")
    for name,seq in json.loads(open(sys.argv[2]).read()):
      await pg.evaluate("()=>{const D=CF_DEBUG;D.P1.reset(0);D.P2.reset(.7);D.P1.tension=D.P2.tension=100}")
      print('==',name)
      for row in await pg.evaluate(SIM,seq):print(row)
      await pg.evaluate("()=>{CF_DEBUG.game.mode='paused'}")
    print('\n'.join(errs[:10]));await b.close()
asyncio.run(main())
