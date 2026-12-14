# S（ルーク）の基本の攻防が元ネタ（SF6）の決まりどおりかの確認（2026-12-04）
# 先行入力・相打ち・カウンターの範囲・投げ抜け9F・投げのあとの有利・ドライブインパクト・ドライブリバーサル・削り・
# ドライブラッシュキャンセルの補正・パーフェクトパリィ（飛び道具）・パリィの硬直・起き上がり・近接ガード・画面端の押し戻し・5弱がしゃがみに当たる
import asyncio, os
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
JS = r"""
(() => {
const D = CF_DEBUG, I = D.IN, B = D.BODY;
const clear = () => { for (const k in I.buf) I.buf[k] = 0; for (const k of ['l','r','u','d']) { I.touch[k] = 0; I.touch.hold[k] = 0; } I.touch.AS = 0; I.touch.PR = 0; };
const NM = () => D.P1.normals();
const free = p => p.free() || p.state === 'crouch';
// 位置（体格比）と中心をそろえ、両者を待機に。cx：'wall'＝右の壁際（2P が壁を背負う）
function setup(dist, dummy, cx) {
  D.setDummy(dummy); clear(); const P1 = D.P1, P2 = D.P2, d = dist * B;
  const c = cx === 'wall' ? D.STAGE[1] - d / 2 : (cx || 0);
  for (let i = 0; i < 60; i++) { if (i < 50) for (const p of [P1, P2]) { p.state = 'idle'; p.atk = null; p.stun = 0; p.sf = 0; p.inv = 0; p.burnout = false; p.pst = 0; } P1.x = c - d / 2; P2.x = c + d / 2; P1.vx = P2.vx = 0; P1.hp = P2.hp = 100; P1.drive = P2.drive = 6; P1.sa = 3; D.step(); }
  P1.combo = P2.combo = 0; P1.comboMul = P2.comboMul = 1; D.game.lastHit = null;
}
const noStop = () => { for (let i = 0; i < 40 && D.hitstop > 0; i++) D.step(); };
const hold = (k, on) => { const f = D.P1.facing > 0; const key = k === 'b' ? (f ? 'l' : 'r') : k === 'f' ? (f ? 'r' : 'l') : k; I.touch[key] = on ? 1 : 0; };
const pressB = b => D.press(I, b);
function until(fn, n) { for (let i = 0; i < (n || 200); i++) { if (fn()) return i; D.step(); } return -1; }
// 有利：両者が動けるようになったフレームの差（2P − 1P）
function adv(n) { let f1 = 0, f2 = 0; const P1 = D.P1, P2 = D.P2; for (let t = 1; t < (n || 300); t++) { D.step(); if (!f1 && free(P1)) f1 = t; if (!f2 && free(P2)) f2 = t; if (f1 && f2) return f2 - f1; } return null; }
window.__S = { setup, clear, hold, pressB, until, adv, NM, free, noStop };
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
    await pg.evaluate("document.querySelector('#modes button[data-m=S]').click();document.getElementById('train').click()")
    await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"', timeout=90000); await pg.wait_for_timeout(500)
    await pg.evaluate(JS)
    ok = ng = 0
    def chk(label, cond, info=''):
      nonlocal ok, ng
      if cond: ok += 1
      else: ng += 1
      print(('PASS ' if cond else 'FAIL ') + label + (' ' + str(info) if info is not None and info != '' else ''), flush=True)
    E = pg.evaluate

    print('== 先行入力（5F）：ガード硬直中に押したボタンが、動けるようになった最初のフレームに出る')
    for btn, name in [('P', '立ち弱K'), ('HP', '立ち中K'), ('LK', 'サプレッサー')]:  # ガード中（後ろ）に押すので ←＋ボタンの技
      for early, want in [(3, True), (4, True), (6, False)]:
        r = await E("""([btn,early])=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.55,'stand');P2.facing=-P1.facing;P2.startAtk(S.NM().H);S.hold('b',1);
          S.until(()=>P1.state==='block',40);S.until(()=>P1.stun<=early,40);S.pressB(btn);let seq=[];for(let i=0;i<early+6;i++){D.step();seq.push(P1.state);if(P1.state==='attack')break}S.hold('b',0);S.clear();
          const k=seq.indexOf('attack');return {name:P1.atk?P1.atk.def.name:'',gap:k<0?-1:seq.slice(0,k).filter(s=>s!=='block').length,seq:seq.join(',')}}""", [btn, early])
        good = (r['gap'] == 1 and r['name'] == name) if want else (r['gap'] != 1)  # 'idle' は硬直が解けたフレーム（その次が最初に動けるフレーム）
        chk(f'{name}：硬直が解ける{early}F前に押す → ' + ('すぐ出る' if want else '出ない（先行入力の外）'), good, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.55,'stand');S.pressB('LK');let n=0;for(let i=0;i<60;i++){const was=P1.state==='attack'&&P1.atk&&P1.atk.f===1;D.step();if(P1.state==='attack'&&P1.atk.f===1)n++}S.clear();return n})()""")
    chk('1回押しで技は1回だけ', r == 1, r)

    print('== 相打ち・カウンター（出だし＋持続）')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');P2.facing=-P1.facing;P1.startAtk(S.NM().L);P2.startAtk(S.NM().L);let h1=0,h2=0;for(let i=0;i<12;i++){D.step();if(P1.state==='hit')h1=1;if(P2.state==='hit')h2=1}return{h1,h2,hp1:P1.hp,hp2:P2.hp}})()""")
    chk('同じフレームの5弱どうしは相打ち（1P も 2P も食らう）', r['h1'] == 1 and r['h2'] == 1, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');P2.facing=-P1.facing;P2.startAtk(S.NM().H);S.until(()=>P2.atk&&P2.atk.f>=7,20);P1.inv=99;P1.startAtk(S.NM().L);let f=-1;for(let i=0;i<10;i++){D.step();if(P2.state==='hit'){f=1;break}}const l=D.game.lastHit;P1.inv=0;return{dmg:l&&l.dmg,f2:P2.atk?P2.atk.f:null}})()""")
    chk('持続中に当てるとカウンター（5弱P 3→3.6）', abs(r['dmg'] - 3.6) < .01, r)

    print('== 投げ抜けは9F（つかまれたフレームを含む）')
    for k, want in [(8, True), (9, False)]:
      r = await E("""(k)=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.5,'stand');P2.facing=-P1.facing;P2.startThrow(false);S.until(()=>P1.state==='thrown',20);S.until(()=>P1.sf>=k-1,30);D.IN.buf.T=8;D.step();S.clear();let t=false;for(let i=0;i<3;i++){if(P1.state==='block'&&P2.state==='block')t=true;D.step()}return {t,sf:P1.sf}}""", k)
      chk(f'つかまれて{k}F目の投げ抜け → ' + ('成功' if want else '間に合わない'), r['t'] == want, r)

    print('== 投げのあとの有利（ルーク：前投げ +19／後ろ投げ +14）')
    for back, lo, hi in [(False, 19, 19), (True, 14, 14)]:
      r = await E("""(back)=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.5,'stand');if(back)S.hold('b',1);D.IN.buf.T=8;D.step();S.clear();S.hold('b',0);S.until(()=>P2.state==='thrown',20);return S.adv()}""", back)
      chk(('後ろ' if back else '前') + f'投げ 有利 {lo}〜{hi}', r is not None and lo <= r <= hi, r)

    print('== ドライブインパクト（発生26・ガード−3・当たるとダウン・アーマーは持続まで）')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.9,'guard',0);D.IN.buf.RC=8;D.step();S.clear();const t=S.until(()=>P2.state==='block'||P2.state==='hit',60);const st=P2.state;return{t,st,adv:st==='block'?S.adv():null}})()""")
    chk('ガードされて −3', r['st'] == 'block' and r['adv'] == -3, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.9,'stand',0);D.IN.buf.RC=8;D.step();S.clear();S.until(()=>P2.state==='hit'||P2.state==='down',60);return{st:P2.state,crumple:!!P2.crumple,kd:!!P2.jugOn}})()""")
    chk('立っている相手に当たるとダウン', r['st'] == 'down' or r['kd'], r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(3,'stand',0);D.IN.buf.RC=8;D.step();S.clear();S.until(()=>P1.atk&&P1.atk.f>=30,60);P2.x=P1.x+P1.facing*.6*D.BODY;P2.facing=-P1.facing;P2.startAtk(S.NM().L);let st='';for(let i=0;i<8;i++){D.step();if(P1.state==='hit'){st='hit';break}}return st})()""")
    chk('硬直中はアーマーがない（5弱で止まる）', r == 'hit', r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.9,'stand',0);P2.burnout=true;P2.drive=0;D.IN.buf.RC=8;D.step();S.clear();S.until(()=>P2.state==='hit'||P2.state==='down',60);return{st:P2.state,crumple:!!P2.crumple}})()""")
    chk('バーンアウトの相手に当てるとクラッシュ（よろけ）', r['st'] == 'hit' and r['crumple'], r)

    print('== ドライブリバーサル（ガード−6・白いダメージ）')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.55,'guard',0);P2.facing=-P1.facing;P2.startAtk(S.NM().L);S.hold('b',1);S.until(()=>P1.state==='block',30);S.noStop();S.hold('b',0);D.IN.buf.RC=8;D.step();S.clear();const ok=P1.state==='attack'&&P1.atk.def.name==='ドライブリバーサル';S.until(()=>P2.state==='block'||P2.state==='hit',60);return{ok,st:P2.state,adv:P2.state==='block'?S.adv():null}})()""")
    chk('ガードされて −6', r['ok'] and r['st'] == 'block' and r['adv'] == -6, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.55,'stand',0);P2.facing=-P1.facing;P2.startAtk(S.NM().L);S.hold('b',1);S.until(()=>P1.state==='block',30);S.noStop();S.hold('b',0);D.IN.buf.RC=8;D.step();S.clear();S.until(()=>P2.state==='down',60);return{hp:P2.hp,white:P2.white}})()""")
    chk('当てたダメージは白い（回復できる）', r['white'] > 0 and abs(r['hp'] + r['white'] - 100) < .01, r)

    print('== 削り（SA は常に・バーンアウト中は必殺技も 25%。通常技は削らない）')
    for burn, want in [(False, 0), (True, 1.5)]:
      r = await E("""(burn)=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(1.4,'guard',0);P2.burnout=burn;if(burn)P2.drive=0;D.IN.buf.K=8;D.step();S.clear();S.until(()=>P2.state==='block',80);return 100-P2.hp}""", burn)
      chk(('バーンアウト中' if burn else 'ふつう') + f'の飛び道具ガード → 削り {want}', abs(r - want) < .01, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'guard',0);P2.burnout=true;P2.drive=0;D.IN.buf.LK=8;D.step();S.clear();S.until(()=>P2.state==='block',30);return 100-P2.hp})()""")
    chk('バーンアウト中でも通常技（5強）は削らない', abs(r) < .01, r)

    print('== ドライブラッシュキャンセルをコンボの途中で使うと、そのあと 85%')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,I=D.IN,P1=D.P1,P2=D.P2;S.setup(.6,'stand',0);S.pressB('LK');S.until(()=>P2.state==='hit',20);const h1=100-P2.hp;S.noStop();I.buf.PRe=8;D.step();S.clear();const rush=P1.state==='drush';D.step();S.pressB('LK');S.until(()=>P2.combo>=2,30);S.clear();return{rush,h1,h2:+(100-P2.hp-h1).toFixed(2),combo:P2.combo}})()""")
    chk('5強P → ラッシュ → 5強P の2発目は 8×0.85＝6.8', r['rush'] and r['combo'] >= 2 and abs(r['h2'] - 6.8) < .01, r)

    print('== パリィ')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(1.0,'stand',0);D.IN.buf.K=8;D.step();S.clear();S.until(()=>D.projs&&D.projs.length,80);P2.state='parry';P2.sf=0;let pp=false,slow=0;for(let i=0;i<10;i++){D.step();const l=D.game.lastHit;if(l&&l.parry==='パーフェクトパリィ')pp=true;slow=Math.max(slow,D.slowMo)}return{pp,slow}})()""")
    chk('飛び道具のパーフェクトパリィはスローにならない', r['pp'] and r['slow'] == 0, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'parry',0);for(let i=0;i<10;i++)D.step();S.pressB('LK');S.until(()=>D.game.lastHit&&D.game.lastHit.parry,30);D.setDummy('stand');return S.adv()})()""")
    chk('ふつうのパリィはガードと同じ有利（5強P −4）', r == -4, r)

    print('== 起き上がり（その場／後ろ は同じタイミング。後ろは離れる）')
    out = {}
    for dm in ['stand', 'guard']:
      out[dm] = await E("""(dm)=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,dm,0);D.IN.touch.d=1;S.hold('f',1);S.pressB('LK');S.until(()=>P2.state==='down',60);D.IN.touch.d=0;S.hold('f',0);S.clear();const x0=P2.x;let t=0;for(;t<200;t++){D.step();if(P2.state==='idle'||P2.state==='walkB')break}return{t,dx:+(Math.abs(P2.x-x0)/D.BODY).toFixed(2)}}""", dm)
    chk('後ろ起き上がりも同じフレーム数', out['stand']['t'] == out['guard']['t'], out)
    chk('後ろ起き上がりは 0.5 以上離れる', out['guard']['dx'] - out['stand']['dx'] >= .5, out)

    print('== 近接ガード：攻撃が近いと、後ろを入れても下がらずに構える')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(1.2,'guard',0);for(let i=0;i<5;i++)D.step();const x0=P2.x;S.pressB('LK');D.step();S.clear();for(let i=0;i<11;i++)D.step();const pg=Math.abs(P2.x-x0);S.until(()=>S.free(P1),40);for(let i=0;i<20;i++)D.step();return{during:+(pg/D.BODY).toFixed(3),after:+(Math.abs(P2.x-x0)/D.BODY).toFixed(3)}})()""")
    chk('5強の出だし〜持続のあいだ 2P は下がらない', r['during'] < .01 and r['after'] > .1, r)

    print('== 画面端：押し戻しの残りは攻めた側が下がる')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.5,'guard','wall');for(let i=0;i<5;i++)D.step();const x0=P1.x;S.pressB('HP');S.until(()=>P2.state==='block',20);S.clear();S.until(()=>S.free(P1),60);return +(Math.abs(P1.x-x0)/D.BODY).toFixed(3)})()""")
    chk('5中を壁際でガードさせると 1P が 0.16 前後下がる', .12 <= r <= .2, r)

    print('== 5弱はしゃがみの相手にも届く（2中の低い姿勢はくぐる）')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'cguard','wall');S.pressB('P');const t=S.until(()=>P2.state==='block'||P2.state==='hit',12);S.clear();return P2.state})()""")
    chk('5弱 → しゃがみガード', r == 'block', r)

    print('== 同じ入力で同じ結果')
    js = """(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.8,'stand',0);const seq=['P','HP','LK','P','K','HP'];for(let k=0;k<seq.length;k++){S.pressB(seq[k]);for(let i=0;i<24;i++)D.step()}S.clear();return [P1.x,P1.state,P1.hp,P2.x,P2.hp,P2.state].map(v=>typeof v==='number'?v.toFixed(5):v).join(',')})()"""
    a1 = await E(js); a2 = await E(js); chk('2回とも同じ', a1 == a2, a1 + ' / ' + a2)
    print(f'結果: PASS {ok} / FAIL {ng}', 'エラー:', errs[:5] or 'なし')
    await b.close()
asyncio.run(main())
