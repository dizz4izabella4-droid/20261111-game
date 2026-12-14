# S の基本の攻防（2026-12-08）：インパクト返し・弾をインパクトで抜ける・スーパーアーツはアーマーを割る・止まる時間（弱9・中11・強13）、
# CPU（つよい）の対空・インパクト返し・確定反撃・コンボ、難易度の差、レッスン9課題が決まった入力でクリアできるか。
# CPU の確認は乱数を使うので回数で見る（何回中何回か）。
# 使い方：リポジトリ直下で python3 -m http.server 8765 を立ててから THREE_DIR=... python3 tonton-fight/_src/tests/basics.py
import asyncio, os
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
JS = r"""
(() => {
const D = CF_DEBUG, I = D.IN, B = D.BODY;
const clear = () => { for (const k in I.buf) I.buf[k] = 0; for (const k of ['l','r','u','d']) { I.touch[k] = 0; I.touch.hold[k] = 0; } I.touch.PR = 0; I.touch.bh = {}; };
const NM = () => D.P1.normals();
const free = p => p.free() || p.state === 'crouch';
function setup(dist, dummy) {
  for (let i = 0; i < 300 && (D.superT > 0 || D.hitstop > 0); i++) D.step();
  D.setDummy(dummy); clear(); const P1 = D.P1, P2 = D.P2, d = dist;
  for (let i = 0; i < 40; i++) { if (i < 30) for (const p of [P1, P2]) { p.state = 'idle'; p.atk = null; p.stun = 0; p.sf = 0; p.inv = 0; p.burnout = false; p.pst = 0; p.crumple = false; } P1.x = -d / 2; P2.x = d / 2; P1.vx = P2.vx = 0; P1.hp = P2.hp = 100; P1.drive = P2.drive = 6; P1.sa = P2.sa = 0; D.step(); }
  P1.combo = P2.combo = 0; P1.comboMul = P2.comboMul = 1; D.game.lastHit = null; D.game.ai = { t: 0, hold: {}, q: [] }; P1.st = Object.assign({}, P1.st, { diBack: 0, pc: 0 });
}
const hold = (k, on) => { const f = D.P1.facing > 0; const key = k === 'b' ? (f ? 'l' : 'r') : k === 'f' ? (f ? 'r' : 'l') : k; I.touch[key] = on ? 1 : 0; };
function until(fn, n) { for (let i = 0; i < (n || 200); i++) { if (fn()) return i; D.step(); } return -1; }
window.__B = { setup, clear, hold, until, NM, free };
})();
"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.add_init_script("try{localStorage.setItem('crimeFight.hideHello','1')}catch(e){}")
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
    await pg.goto('http://localhost:8765/tonton-fight/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=180000)
    await pg.evaluate("document.querySelectorAll('#diff button')[2].click();document.getElementById('train').click()")
    await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"', timeout=90000); await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{window.CF_FREEZE=true}"); await pg.evaluate(JS)
    ok = ng = 0
    def chk(label, cond, info=''):
      nonlocal ok, ng
      if cond: ok += 1
      else: ng += 1
      print(('PASS ' if cond else 'FAIL ') + label + (' ' + str(info) if info is not None and info != '' else ''), flush=True)
    E = pg.evaluate

    print('== インパクト・アーマー（元ネタの決まり）')
    r = await E("""(()=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(1.8,'stand');P2.startAtk(S.NM().di);for(let i=0;i<14;i++)D.step();D.IN.buf.RC=8;D.step();S.clear();
      const t=S.until(()=>P2.crumple||(P1.state==='hit'&&!P1.crumple)||P1.state==='down',90);return{t,p2crumple:!!P2.crumple,p1:P1.state,back:P1.st.diBack||0,white:+(P1.white||0).toFixed(2)}})()""")
    chk('相手のインパクトを見てからインパクト：受け止めて勝つ（相手が崩れる）', r['p2crumple'] and r['back'] == 1 and r['p1'] not in ('down',), r)
    r = await E("""(()=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(2.0,'stand');D.IN.buf.RC=8;D.step();S.clear();D.step();
      P2.startAtk(D.SP().sbM);let absorbed=false,hit=false;for(let i=0;i<70;i++){D.step();if(P1.atk&&P1.atk.armorHits)absorbed=true;if(P1.state==='hit'||P1.state==='down')hit=true;if(P2.crumple)break}
      return{absorbed,hit,p2crumple:!!P2.crumple,white:+(P1.white||0).toFixed(2)}})()""")
    chk('飛び道具をインパクトのアーマーで受けて、そのまま当てる', r['absorbed'] and not r['hit'] and r['p2crumple'], r)
    r = await E("""(()=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(1.1,'stand');D.IN.buf.RC=8;D.step();S.clear();for(let i=0;i<6;i++)D.step();P2.facing=-P1.facing;P2.startAtk(S.NM().sa2,{super:true});
      const t=S.until(()=>P1.state==='hit'||P1.state==='down'||!P1.atk,60);return{t,st:P1.state,armor:P1.atk?P1.atk.armorHits||0:-1}})()""")
    chk('スーパーアーツはアーマーを割る', r['st'] in ('hit', 'down'), r)
    print('== 止まる時間（技の強さ：弱9・中11・強13、ガードでも同じ）')
    for btn, want, dummy in [('P', 9, 'stand'), ('HP', 11, 'stand'), ('LK', 13, 'stand'), ('LK', 13, 'guard'), ('P', 9, 'guard')]:
      r = await E("""([btn,dummy])=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.95,dummy);D.IN.buf[btn]=5;let hs=-1;for(let i=0;i<30;i++){const b=P2.state;D.step();if(i===0)S.clear();if(D.hitstop>0&&(P2.state==='hit'||P2.state==='block')){hs=D.hitstop;break}}return{hs,st:P2.state,name:P1.atk?P1.atk.def.name:''}}""", [btn, dummy])
      chk(f"{r['name']}（{'ガード' if dummy == 'guard' else 'ヒット'}）→ {want}F", r['hs'] == want, r)

    print('== CPU（つよい）')
    AA = """(n)=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2;let aa=0,land=0;for(let k=0;k<n;k++){S.setup(2.3,'stand');D.setDummy('cpu');S.hold('u',1);S.hold('f',1);D.step();D.step();S.hold('u',0);let pressed=false,hitAir=false;
      for(let i=0;i<80;i++){if(!pressed&&P1.state==='jump'&&P1.vy<0&&Math.abs(P1.x-P2.x)<1.25&&P1.y<1.2){D.IN.buf.LK=3;pressed=true}D.step();if((P1.state==='hit'||P1.state==='down')&&P1.y>.05&&P2.atk)hitAir=true;if(P1.grounded&&i>10)break}
      S.hold('f',0);S.clear();if(hitAir)aa++;}return aa}"""
    r = await E(AA, 10); chk('跳び込みを対空で落とす（10回中6回以上）', r >= 6, r)
    r = await E("""(n)=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2;let c=0;for(let k=0;k<n;k++){S.setup(1.7,'guard');D.IN.buf.RC=8;D.step();S.clear();D.step();D.setDummy('cpu');const t=S.until(()=>P1.crumple||P2.state==='hit'||P2.state==='block'||P2.state==='down',80);if(P1.crumple)c++;}return c}""", 10)
    chk('インパクトを見てから返す（ガードの構えから。10回中6回以上）', r >= 6, r)
    r = await E("""(n)=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2;let c=0,dm=0;for(let k=0;k<n;k++){S.setup(.85,'guard');P1.startAtk(D.SP().upL);S.until(()=>P2.state==='block',20);D.setDummy('cpu');D.game.ai={t:0,hold:{},q:[]};
      let mx=0;for(let i=0;i<120;i++){D.step();mx=Math.max(mx,P1.combo);if(P1.state==='down'&&mx)break}if(mx>0)c++;dm+=100-P1.hp;}return{c,avg:+(dm/n).toFixed(1)}}""", 10)
    chk('ガードした弱アッパー（−27）に反撃する（10回中8回以上・平均12ダメージ以上）', r['c'] >= 8 and r['avg'] >= 12, r)
    r = await E("""(n)=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2;let c=0,mx=0;for(let k=0;k<n;k++){S.setup(1.4,'cpu');P2.facing=-P1.facing;P2.startAtk(S.NM()['2MK']);let m=0;for(let i=0;i<150;i++){D.step();m=Math.max(m,P1.combo);}if(m>=3)c++;mx=Math.max(mx,m);}return{c,mx}}""", 10)
    chk('2中K が当たったら見てからコンボ（3ヒット以上が10回中6回以上）', r['c'] >= 6, r)
    print('== 難易度の差（対空の回数）')
    easy = await E("""(n)=>{document.querySelectorAll('#diff button')[0].click();return 0}""", 0)
    r0 = await E(AA, 12)
    await E("()=>document.querySelectorAll('#diff button')[2].click()")
    r2 = await E(AA, 12)
    chk('やさしい ＜ つよい（12回ずつ）', r0 < r2, {'やさしい': r0, 'つよい': r2})

    print('== レッスン（決まった入力でクリアできる）')
    for i, name in enumerate(['ガード', '対空', 'インパクト返し', 'パリィ', 'ドライブラッシュ', 'パニッシュカウンター', '投げ', '投げ抜け', 'スーパーアーツ']):
      r = await E("""(i)=>{const S=__B,D=CF_DEBUG,P1=D.P1,P2=D.P2,L=D.lesson,I=D.IN;D.setDummy('stand');L.open(i);L.go();const id=L.LS[i].id;let t=0,cleared=false,ph=0;
        for(;t<2400;t++){S.clear();const dx=Math.abs(P1.x-P2.x),f=P1.facing>0,FW=f?'r':'l',BK=f?'l':'r';
          if(id==='guard'){I.touch[BK]=1;I.touch.d=1}
          if(id==='aa'&&(P2.state==='jump'||(P2.atk&&P2.atk.def.air))&&P2.vy<0&&dx<1.3&&P2.y<1.5&&P1.free()){I.buf.LK=3;I.touch.d=1}
          if(id==='di'&&P2.atk&&P2.atk.def.id==='di'&&P2.atk.f===12)I.buf.RC=5;
          if(id==='parry'&&D.projs.some(q=>q.owner===P2&&Math.abs(q.x-P1.x)<1.6)){I.touch.PR=1;if(P1.state!=='parry')I.buf.PRe=5}
          if(id==='dr'){if(P1.free()&&P2.combo===0&&ph===0){I.buf.HP=5;I.touch.d=1;ph=1}else if(P1.atk&&P1.atk.def.id==='2MK'&&P1.atk.contact){I.buf.PRe=5;ph=2}else if(P1.state==='drush'){I.buf.LK=5}else if(P1.atk&&P1.atk.def.id==='5HP'&&P1.atk.contact){I.buf.K=5}else if(P1.free()&&P2.combo===0&&P2.state!=='down'&&P2.state!=='getup')ph=0;}
          if(id==='pc'){if(P2.atk&&P2.atk.def.id==='upL'&&P2.atk.f>=16&&P1.free()){I.buf.LK=5}else if(P1.atk&&P1.atk.def.id==='5HP'&&P1.atk.contact){I.buf.K=5}else{I.touch[BK]=1;I.touch.d=1}}
          if(id==='throw'){if(dx>.85)I.touch[FW]=1;else I.buf.T=5}
          if(id==='tech'&&P1.state==='thrown'&&P1.sf===2)I.buf.T=5;
          if(id==='sa'&&P1.free()){I.buf.K=5;I.buf.LK=5}
          D.step();if(L.L&&L.L.clear>0){cleared=true;break}}
        S.clear();const n=L.L?L.L.n:-1;for(let k=0;k<300&&!(document.getElementById('lsCard').classList.contains('on'));k++)D.step();return{cleared,t,n}}""", i)
      chk(f'レッスン{i + 1}「{name}」', r['cleared'], r)
    r = await E("()=>({card:document.getElementById('lsCard').classList.contains('on'),title:document.getElementById('lcTitle').textContent})")
    chk('最後の課題のあとは「おわり」のカード', r['card'] and 'おつかれ' in r['title'], r)
    print(f'結果: PASS {ok} / FAIL {ng}', 'エラー:', errs[:5] or 'なし')
    await b.close()
asyncio.run(main())
