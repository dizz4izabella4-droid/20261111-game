# ガチとんとん：相手の顔が画面に入っているかを数で確かめる（間合い・体の組み合わせ・実際の殴り合い）
# 使い方：リポジトリ直下で python3 -m http.server 8765 を立て、THREE_DIR=... python3 tonton-dungeon/_src/tests/fps_face.py [画像の出力先]
import asyncio, json, os, sys
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/'); CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
# 描いた直後のカメラで、相手の頭のてっぺん・顔の中心・足もとが画面のどこか（-1＝下端、1＝上端）
Y = """window.faceY=(me,op)=>{const D=CF_DEBUG,T=CF_CORE.THREE,c=CF_CORE.cam,V=new T.Vector3(),b=D[op].full.by.head.bone;c.updateMatrixWorld();b.getWorldPosition(V);const a=V.clone();a.y+=.22;const m=V.clone();m.y+=.1;const f=V.clone();f.y=D[op].y||0;
 const p=m.clone().project(c);return {top:+a.project(c).y.toFixed(2),face:+p.y.toFixed(2),x:+p.x.toFixed(2),feet:+f.project(c).y.toFixed(2),front:p.z<1}};0"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader']); errs = []; ok = ng = 0
    def chk(label, cond, info=''):
      nonlocal ok, ng
      ok += bool(cond); ng += (not cond); print(('PASS ' if cond else 'FAIL ') + label + ' ' + str(info), flush=True)
    for k1, k2 in ((None, 'male'), (None, None), ('male', 'male')):
      pg = await (await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)).new_page()
      pg.on('pageerror', lambda e: errs.append(str(e)))
      js = "localStorage.setItem('crimeFight.hideHello','1');" + ''.join(f"localStorage.setItem('crimeFight.pick.{s}','{json.dumps({'kind': k, 'style': 'blue'})}');" for s, k in (('p1', k1), ('p2', k2)) if k)
      await pg.add_init_script('try{' + js + '}catch(e){}')
      await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
      await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
      await pg.goto('http://localhost:8765/tonton-dungeon/?mode=fps')
      await pg.wait_for_function("window.CF_FPS && CF_FPS.on && CF_DEBUG.P1 && CF_DEBUG.game.mode=='fight'", timeout=180000)
      await pg.wait_for_timeout(800); await pg.evaluate(Y); name = f'{k1 or "アバター"}→{k2 or "アバター"}'
      for d in (.6, .8, 1., 1.3, 1.6, 2.2):
        await pg.evaluate("d=>{window.CF_FREEZE=1;const D=CF_DEBUG;D.P1.reset();D.P2.reset();D.P1.x=-d/2;D.P2.x=d/2;D.P1.z=D.P2.z=CF_CORE.LANE_Z;D.step()}", d)
        await pg.evaluate("new Promise(r=>{let n=0;const f=()=>++n<25?requestAnimationFrame(f):r();f()})")
        r = await pg.evaluate("faceY('P1','P2')"); chk(f'{name} 間合い{d}m 頭のてっぺんまで入る', r['top'] <= 1 and abs(r['x']) < 1, r)
        if OUT and d in (.8, 1.6): await pg.screenshot(path=f'{OUT}/face_{k1}_{k2}_{d}.png')
      # ふつうに殴り合う（1P は前に出て連打、2P は CPU）。描くたびに測る
      r = await pg.evaluate("""new Promise(res=>{window.CF_FREEZE=0;const D=CF_DEBUG;D.P1.reset();D.P2.reset();let n=0,on=0,up=0,upOn=0;const miss={};const f=()=>{n++;D.P1.hp=D.P2.hp=100;if(n%9==0)D.IN.buf[['LP','K','HP','HK'][(n/9)%4|0]]=8;D.IN.touch.u=n%40<20?1:0;
        const y=faceY('P1','P2'),s=D.P2.state,in_=y.front&&Math.abs(y.face)<=1&&Math.abs(y.x)<=1;on+=in_;const g=!/down|fall|air|jump|ko|launch|jug/.test(s)&&!/down|fall|air|ko|launch|jug/.test(D.P1.state);if(g){up++;upOn+=in_}if(!in_)miss[D.P1.state+'/'+s]=(miss[D.P1.state+'/'+s]||0)+1;
        n<360?requestAnimationFrame(f):(D.IN.touch.u=0,res({all:+(on/n*100).toFixed(1),stand:+(upOn/up*100).toFixed(1),miss}))};f()})""")
      chk(f'{name} 殴り合い中、2人とも立っている間は顔が見える（97%以上）', r['stand'] >= 97, r)
      await pg.close()
    for e in errs[:5]: print('PE', e)
    chk('ページのエラーなし', not errs, len(errs)); print(f'PASS {ok} / FAIL {ng}'); await b.close()
asyncio.run(main())
