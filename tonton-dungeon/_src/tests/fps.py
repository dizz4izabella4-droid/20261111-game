# 拳（一人称、tonton-dungeon/fps/）の確認。?mode=fps（1人）と &p=2（対戦台方式）を開き、読み替え・ガードなし・描画を確かめる
# 使い方：リポジトリ直下で python3 -m http.server 8765 を立て、THREE_DIR=... python3 tonton-dungeon/_src/tests/fps.py [画像の出力先]
import asyncio, os, sys
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
async def open_fps(b, q, errs):
  pg = await (await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)).new_page()
  pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
  await pg.add_init_script("try{localStorage.setItem('crimeFight.hideHello','1')}catch(e){}")
  await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
  await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
  await pg.goto('http://localhost:8765/tonton-dungeon/?mode=fps' + q)
  await pg.wait_for_function("window.CF_FPS && CF_FPS.on && CF_DEBUG.P1 && CF_DEBUG.game.mode=='fight'", timeout=180000)
  await pg.wait_for_timeout(800)
  return pg
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader']); errs = []
    ok = ng = 0
    def chk(label, cond, info=''):
      nonlocal ok, ng
      ok += bool(cond); ng += (not cond)
      print(('PASS ' if cond else 'FAIL ') + label + (' ' + str(info) if info else ''), flush=True)
    pg = await open_fps(b, '', errs)
    if OUT: await pg.screenshot(path=OUT + '/fps1.png')
    chk('1人：一人称になっている（カメラが1Pの頭の近く）', await pg.evaluate("(()=>{const D=CF_DEBUG,c=CF_CORE.cam,P=D.P1;return Math.hypot(c.position.x-P.x,c.position.z-P.z)<.5&&c.position.y>1.1})()"))
    chk('1人：自分の頭は描かない（描いたあとは戻す）', await pg.evaluate("CF_DEBUG.P1.full.by.head.bone.scale.x===1"))
    R = """(dir)=>{window.CF_FREEZE=1;const D=CF_DEBUG,I=D.IN,P1=D.P1,P2=D.P2;P1.reset();P2.reset();P1.x=-.9;P2.x=.9;P1.z=P2.z=CF_CORE.LANE_Z;
      const d0=Math.hypot(P2.x-P1.x,P2.z-P1.z),z0=P1.z;I.touch[dir]=1;const st=[];for(let i=0;i<30;i++){D.step();st.push(P1.state)}I.touch[dir]=0;I.touch.hold={};for(let i=0;i<20;i++)D.step();
      return{d:+(Math.hypot(P2.x-P1.x,P2.z-P1.z)-d0).toFixed(2),dz:+(P1.z-z0).toFixed(2),side:st.includes('sidestep'),jump:st.includes('jump'),crouch:st.includes('crouch')}}"""
    await pg.evaluate("CF_DEBUG.game.ai={t:9999,hold:{},q:[]};0")
    await pg.evaluate("(()=>{const g=CF_DEBUG.game;Object.defineProperty(g,'ai',{get(){return{t:9999,hold:{},q:[]}},set(v){}})})()")
    r = await pg.evaluate(R, 'u'); chk('↑で前へ（近づく）', r['d'] < -.1 and not r['jump'], r)
    r = await pg.evaluate(R, 'd'); chk('↓で後ろへ（離れる）。しゃがまない', r['d'] > .1 and not r['crouch'], r)
    r = await pg.evaluate(R, 'r'); chk('→で横移動', r['side'] and abs(r['dz']) > .1 and not r['jump'], r)
    r2 = await pg.evaluate(R, 'l'); chk('←は→と逆向き', r2['side'] and r2['dz'] * r['dz'] < 0, r2)
    r = await pg.evaluate("""(()=>{const D=CF_DEBUG;D.P1.reset();document.querySelector('#touch #bZNear').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));const s=[];for(let i=0;i<10;i++){D.step();s.push(D.P1.state)}document.querySelector('#touch #bZNear').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));for(let i=0;i<10;i++)D.step();return{s:s.includes('crouch'),after:D.P1.state,label:document.querySelector('#touch #bZNear').textContent}})()""")
    chk('「しゃがみ」ボタンを押している間しゃがむ', r['s'] and r['after'] != 'crouch' and r['label'] == 'しゃがみ', r)
    r = await pg.evaluate("""(()=>{const D=CF_DEBUG;D.P1.reset();document.querySelector('#touch #bZAway').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));const s=[];for(let i=0;i<20;i++){D.step();s.push(D.P1.state)}return{j:s.includes('jump'),label:document.querySelector('#touch #bZAway').textContent}})()""")
    chk('「ジャンプ」ボタンでジャンプ', r['j'] and r['label'] == 'ジャンプ', r)
    r = await pg.evaluate("""(()=>{const D=CF_DEBUG,P1=D.P1,P2=D.P2;for(let i=0;i<40;i++)D.step();P1.reset();P2.reset();P1.x=-.35;P2.x=.35;P1.z=P2.z=CF_CORE.LANE_Z;P1.hp=P2.hp=100;
      for(let i=0;i<3;i++)D.step();P2.facing=-P1.facing;P2.startAtk(P1.normals().jab||Object.values(P1.normals())[0]);let r='miss';for(let i=0;i<40;i++){D.step();if(P1.state==='block'){r='block';break}if(P1.state==='hit'||P1.state==='down'){r='hit';break}}return r})()""")
    chk('ガードなし：何も入れずに立っていても当たる（T ではふだんガードになる）', r == 'hit', r)
    await pg.evaluate("window.CF_FREEZE=0");
    await pg.wait_for_timeout(300)
    # 技を出した瞬間の見え方
    await pg.evaluate("(()=>{const D=CF_DEBUG;D.P1.reset();D.P2.reset();D.P1.x=-.8;D.P2.x=.8;D.IN.buf.K=8})()"); await pg.wait_for_timeout(250)
    if OUT: await pg.screenshot(path=OUT + '/fps1_kick.png')
    await pg.evaluate("(()=>{const D=CF_DEBUG;D.IN.buf.HP=8})()"); await pg.wait_for_timeout(180)
    if OUT: await pg.screenshot(path=OUT + '/fps1_punch.png')
    # タイトルへ戻ると元どおり
    r = await pg.evaluate("(()=>{CF_CORE.title();return new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res({on:CF_FPS.on,near:CF_CORE.cam.near,fps:document.body.classList.contains('fps'),label:document.querySelector('#touch #bZAway').textContent}))))})()")
    chk('タイトルへ戻ると拳を抜ける（カメラ・ボタンも元どおり）', not r['on'] and r['near'] == .1 and not r['fps'] and r['label'] == '奥', r)
    await pg.close()
    pg = await open_fps(b, '&p=2', errs)
    if OUT: await pg.screenshot(path=OUT + '/fps2.png')
    chk('2人：対戦台方式（対面の画面）になっている', await pg.evaluate("document.body.classList.contains('face')&&CF_DEBUG.PIX.face>0"))
    r = await pg.evaluate("""(()=>{const D=CF_DEBUG,I=D.INS[1],P1=D.P1,P2=D.P2;window.CF_FREEZE=1;P1.reset();P2.reset();P1.x=-.9;P2.x=.9;const d0=P2.x-P1.x;I.touch.u=1;for(let i=0;i<30;i++)D.step();I.touch.u=0;I.touch.hold={};return +(P2.x-P1.x-d0).toFixed(2)})()""")
    chk('2人：2Pの↑で前へ', r < -.1, r)
    await pg.evaluate("window.CF_FREEZE=0"); await pg.wait_for_timeout(500)
    if OUT: await pg.screenshot(path=OUT + '/fps2b.png')
    fps = await pg.evaluate("new Promise(res=>{let n=0,t0=performance.now();const f=()=>{if(++n<60)requestAnimationFrame(f);else res(+(60000/(performance.now()-t0)).toFixed(1))};requestAnimationFrame(f)})")
    print('参考：2人の描画（ヘッドレス・ソフトウェア描画）', fps, 'fps')
    await pg.close()
    for e in errs: print(e)
    chk('ページのエラーなし', not errs, len(errs))
    print(f'PASS {ok} / FAIL {ng}'); await b.close()
asyncio.run(main())
