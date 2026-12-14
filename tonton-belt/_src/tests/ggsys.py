# 対戦の G（gg.js）が元ネタの決まりどおりかの確認（2026-12-04）
# ボタン：P＝P、HP＝K、LK＝S、K＝HS、D＝D
import asyncio, os
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
JS = r"""
(() => {
const D = CF_DEBUG, I = D.IN, B = D.BODY;
const clear = () => { for (const k in I.buf) I.buf[k] = 0; for (const k of ['l','r','u','d']) { I.touch[k] = 0; I.touch.hold[k] = 0; } I.touch.PR = 0; };
const NM = () => D.P1.normals();
const free = p => p.free() || p.state === 'crouch';
function setup(dist, dummy, cx) {
  D.setDummy(dummy); clear(); const P1 = D.P1, P2 = D.P2;
  const c = cx === 'wall' ? D.STAGE[1] - dist / 2 : (cx || 0);
  for (let i = 0; i < 40; i++) { if (i < 30) for (const p of [P1, P2]) { p.state = 'idle'; p.atk = null; p.stun = 0; p.sf = 0; p.inv = 0; p.ggReset(); p.tension = 100; p.burst = 100; p.y = 0; p.vy = 0; } P1.x = c - dist / 2; P2.x = c + dist / 2; P1.vx = P2.vx = 0; P1.hp = P2.hp = 100; D.step(); }
  for (const p of [P1, P2]) { p.combo = 0; p.comboMul = 1; p.tension = 100; p.burst = 100; p.risc = 0; p.negT = 0; p.tenPen = 0; p.retreat = 0; } D.game.lastHit = null;
}
const hold = (k, on) => { const f = D.P1.facing > 0; const key = k === 'b' ? (f ? 'l' : 'r') : k === 'f' ? (f ? 'r' : 'l') : k; I.touch[key] = on ? 1 : 0; };
const pressB = b => D.press(I, b);
function until(fn, n) { for (let i = 0; i < (n || 200); i++) { if (fn()) return i; D.step(); } return -1; }
const noStop = () => { for (let i = 0; i < 40 && D.hitstop > 0; i++) D.step(); };
function adv(n) { let f1 = 0, f2 = 0; const P1 = D.P1, P2 = D.P2; for (let t = 1; t < (n || 300); t++) { D.step(); if (!f1 && free(P1)) f1 = t; if (!f2 && free(P2)) f2 = t; if (f1 && f2) return f2 - f1; } return null; }
window.__G = { setup, clear, hold, pressB, until, adv, NM, free, noStop };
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
    await pg.goto('http://localhost:8765/tonton-belt/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=180000)
    await pg.evaluate("document.querySelector('#modes button[data-m=G]').click();document.getElementById('train').click()")
    await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"', timeout=90000); await pg.wait_for_timeout(500)
    await pg.evaluate(JS)
    ok = ng = 0
    def chk(label, cond, info=''):
      nonlocal ok, ng
      if cond: ok += 1
      else: ng += 1
      print(('PASS ' if cond else 'FAIL ') + label + (' ' + str(info) if info is not None and info != '' else ''), flush=True)
    E = pg.evaluate
    print('== 近S／遠S（距離で切り替わる）')
    for dist, want in [(.6, '近距離立ちS'), (1.4, '遠距離立ちS')]:  # 技の名前はソルの資料（2026-12-05）
      r = await E("""(d)=>{const S=__G,D=CF_DEBUG;S.setup(d,'stand');S.pressB('LK');D.step();S.clear();return D.P1.atk?D.P1.atk.def.name:''}""", dist)
      chk(f'{dist}m で S → {want}', r == want, r)
    print('== ガトリング（技ごとのつながる先）')
    seq = """(seq)=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');const names=[];let k=0,mc=0;S.pressB(seq[0]);
      for(let i=0;i<160&&k<seq.length;i++){D.step();const a=P1.atk;if(a&&P1.state==='attack'&&names[names.length-1]!==a.def.name+'#'+a.self)names.push(a.def.name+'#'+a.self);if(a&&a.contact&&names.length===k+1&&D.hitstop===0){k++;if(k<seq.length)D.IN.buf[seq[k]]=8}mc=Math.max(mc,P2.combo)}
      S.clear();return{names:names.map(n=>n.split('#')[0]),combo:mc}}"""
    r = await E(seq, ['P', 'P', 'P', 'P']); chk('5P は自分に何度でもつながる（ソルの資料のガトリング）', r['names'] == ['立ちP'] * 4, r)
    r = await E(seq, ['LK', 'K']); chk('近S → 5HS', r['names'] == ['近距離立ちS', '立ちHS'] and r['combo'] >= 2, r)
    r = await E(seq, ['K', 'LK']); chk('5HS → S はつながらない', r['names'] == ['立ちHS'], r)
    print('== ロマンキャンセル（4種類・テンション50%）')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');S.pressB('HP');S.until(()=>P2.state==='hit',20);S.noStop();D.IN.buf.RC=8;D.step();S.clear();return{st:P1.state,ten:Math.round(P1.tension),mul:P2.comboMul,pen:P1.tenPen}})()""")
    chk('赤：当ててから RC → 技が消え、相手の補正80%（5K の始動補正60% と掛け合わせ）', r['st'] != 'attack' and 49 <= r['ten'] <= 52 and abs(r['mul'] - .8 * .6) < 1e-6 and r['pen'] > 0, r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(3,'stand');S.pressB('K');D.step();D.step();D.IN.buf.RC=8;D.step();S.clear();return{st:P1.state,ten:Math.round(P1.tension),rcMul:P1.rcMul}})()""")
    chk('紫：空振りの途中で RC → 次のコンボ80%', r['st'] != 'attack' and 49 <= r['ten'] <= 52 and abs(r['rcMul'] - .8) < 1e-6, r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(1.2,'stand');D.IN.buf.RC=8;D.step();S.clear();const ten=Math.round(P1.tension);let f0=P2.sf;for(let i=0;i<20;i++)D.step();return{ten,p2frames:P2.sf-f0}})()""")
    chk('青：何もしていないとき RC → 近くの相手がスロー（20F で 10F 分しか進まない）', 49 <= r['ten'] <= 52 and r['p2frames'] <= 11, r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');P2.facing=-P1.facing;P2.startAtk(S.NM().H);S.hold('b',1);S.until(()=>P1.state==='block',30);S.noStop();S.hold('b',0);D.IN.buf.RC=8;D.step();S.clear();return{p1:P1.state,p2:P2.state,ten:Math.round(P1.tension)}})()""")
    chk('黄：ガード中に RC → 相手を押し返してガードクラッシュ', r['p1'] == 'idle' and r['p2'] == 'block' and 49 <= r['ten'] <= 52, r)
    print('== R.I.S.C.')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'guard','wall');S.pressB('K');S.until(()=>P2.state==='block',30);return Math.round(P2.risc)})()""")
    chk('ガードすると R.I.S.C. がたまる', r > 0, r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');P2.risc=100;S.pressB('P');S.until(()=>P2.state==='hit',20);return{dmg:D.game.lastHit.dmg,risc:Math.round(P2.risc),ct:P1.st.ct}})()""")
    chk('最大なら必ずカウンター・ダメージ増（5P 3 → 4 以上）・そのあと減る', r['dmg'] >= 4 and r['risc'] < 100, r)
    print('== フォルトレスディフェンス・直前ガード')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;const out={};for(const dm of ['guard','parry']){S.setup(.6,dm);for(let i=0;i<3;i++)D.step();const x0=P2.x,t0=P2.tension;S.pressB('K');S.until(()=>P2.state==='block',30);S.until(()=>P2.state!=='block',60);out[dm]={dx:+Math.abs(P2.x-x0).toFixed(3),ten:+(t0-P2.tension).toFixed(2),risc:Math.round(P2.risc),hp:P2.hp}}return out})()""")
    chk('FD は押し返しが大きく・テンションを使い・R.I.S.C. が増えない', r['parry']['dx'] > r['guard']['dx'] and r['parry']['ten'] > 0 and r['parry']['risc'] == 0, r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');S.pressB('K');S.until(()=>P1.atk&&P1.atk.f>=P1.atk.def.hits[0].st-1,30);D.setDummy('guard');P2.prevBack=false;D.step();const l=D.game.lastHit;return{just:l&&l.just,vx:P2.vx,st:P2.state}})()""")
    chk('直前ガード（当たる直前に後ろ）：押し戻しなし', r['just'] and r['vx'] == 0, r)
    print('== 空中ガードは着地の硬直 19F')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.7,'guard');P2.state='jump';P2.y=.9;P2.vy=0;P2.sf=10;S.pressB('K');S.until(()=>P2.state==='block',30);S.until(()=>P2.grounded,80);const t=S.until(()=>S.free(P2),60);return{t}})()""")
    chk('着地してから 19F 前後で動ける', r['t'] >= 18 and r['t'] <= 21, r)
    print('== 投げ')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.55,'stand');S.hold('f',1);S.pressB('D');let t=0;for(;t<10;t++){D.step();if(P2.state==='thrown')break}S.clear();return t+1})()""")
    chk('前＋D の投げは発生2F前後（3F 以内につかむ）', r <= 3, r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.55,'stand');P2.tinv=5;S.hold('f',1);S.pressB('D');let s='';for(let i=0;i<8;i++){D.step();if(P2.state==='thrown')s='thrown'}S.clear();return s})()""")
    chk('食らい・ガード・起き上がりのあと5Fは投げられない', r == '', r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.55,'stand');P2.facing=-P1.facing;P2.startThrow(false);S.until(()=>P1.state==='thrown',10);S.until(()=>P1.sf>=8,20);D.IN.buf.T=8;D.step();S.clear();let t=false;for(let i=0;i<3;i++){if(P1.state==='block'&&P2.state==='block')t=true;D.step()}return t})()""")
    chk('投げ抜けは10F（9F目でも抜けられる）', r, r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.9,'stand');S.hold('f',1);S.pressB('D');D.step();S.clear();S.until(()=>P1.thr&&P1.thr.f>=6,10);const c0=P2.st.ct;P2.facing=-P1.facing;P2.startAtk(S.NM().K);S.until(()=>P1.state==='hit',20);return{ct:P2.st.ct-c0,st:P1.state}})()""")
    chk('空振りした投げはカウンターになる', r['ct'] == 1, r)
    print('== バースト・デフレクトシールド')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,I=D.IN,P1=D.P1,P2=D.P2;S.setup(.6,'stand');P2.facing=-P1.facing;P2.startAtk(S.NM().H);S.until(()=>P1.state==='hit',30);S.noStop();D.press(I,'K');D.press(I,'D');D.step();S.clear();return{st:P1.state,b:Math.round(P1.burst)}})()""")
    chk('食らい中に D＋HS で青バースト', r['st'] == 'burst' and r['b'] == 0, r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,I=D.IN,P1=D.P1,P2=D.P2;S.setup(.6,'stand');D.press(I,'LK');D.press(I,'D');D.step();S.clear();const st=P1.state,g=P1.gold;S.until(()=>P2.state==='hit'||P1.free(),60);return{st,g,pb:P1.pbT>0}})()""")
    chk('何もしていないとき D＋S で金バースト・当たるとポジティブボーナス', r['st'] == 'burst' and r['g'] and r['pb'], r)
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,I=D.IN,P1=D.P1,P2=D.P2;S.setup(.6,'stand');S.hold('b',1);D.press(I,'P');D.press(I,'D');D.step();S.clear();const st=P1.state,b=Math.round(P1.burst);P2.facing=-P1.facing;P2.startAtk(S.NM().H);let pv=0;for(let i=0;i<20;i++){D.step();pv=Math.max(pv,Math.abs(P2.vx))}return{st,b,p1:P1.state,hp:P1.hp,pv,p2:P2.state,f:P2.atk&&P2.atk.f,d:+Math.abs(P2.x-P1.x).toFixed(2)}})()""")
    chk('←＋D＋P でデフレクトシールド（バースト50%）・受けると相手が大きく下がる', r['st'] == 'shield' and r['b'] == 50 and r['hp'] == 100 and r['pv'] > 5, r)
    print('== ダスト（ガード −15）')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'guard','wall');S.pressB('D');D.step();S.clear();S.until(()=>P2.state==='block',40);return S.adv()})()""")
    chk('5D をガードされて −15', r == -15, r)
    print('== 壁貼りつき → 壁割り → ポジティブボーナス')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand','wall');P2.wallDmg=19;S.pressB('K');S.until(()=>P2.state==='hit',20);const stuck=P2.wallStuck;S.until(()=>S.free(P1),60);S.pressB('P');S.until(()=>!P2.wallStuck,30);for(let i=0;i<30;i++)D.step();return{stuck,pb:P1.pbT>0,x2:+P2.x.toFixed(2),st:P2.state}})()""")
    chk('壁際でダメージがたまると貼りつき、次の一撃で壁が割れて中央へ', r['stuck'] and r['pb'] and abs(r['x2']) < 3, r)
    print('== ネガティブペナルティ')
    r = await E("""(()=>{const S=__G,D=CF_DEBUG,P1=D.P1;S.setup(2,'stand');S.hold('b',1);for(let i=0;i<170;i++)D.step();S.hold('b',0);return P1.negT>0})()""")
    chk('下がり続けるとネガティブペナルティ', r, r)
    print('== 武器（S・HS）：持続中、剣先が判定の箱の中／武器は食らい判定にならない（腕だけ）')
    for key in ['cS', '6H', 'jH']:  # 剣はソルの参考図どおり 近S・6H・jH だけ（2026-12-05）
      r = await E("""(key)=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(3,'stand');const d=P1.normals()[key];if(d.air){P1.y=1.0;}P1.startAtk(d);P1.atk.f=d.hits[0].st;P1.render();P1.render();
        const W=P1.wpn,v=new THREE.Vector3(0,1,0);W.bl.updateWorldMatrix(true,false);W.bl.localToWorld(v);const b=d.hits[0].box,base=d.boxAbs?0:P1.y,fx=(v.x-P1.x)*P1.facing/D.BODY,fy=(v.y-base)/D.BODY;
        const hb=D.hurt(P1),far=Math.max(...hb.map(q=>Math.max(Math.abs(q[0]-P1.x),Math.abs(q[1]-P1.x))))/D.BODY;P1.atk=null;P1.state='idle';P1.y=0;
        return{name:d.name,tip:[+fx.toFixed(2),+fy.toFixed(2)],box:b,inside:fx>=b[0]-.05&&fx<=b[1]+.05&&fy>=b[2]-.05&&fy<=b[3]+.05,hurtFar:+far.toFixed(2)}}""", key)
      chk(f"{r['name']}：剣先が箱の中・食らい判定は 0.45 まで（箱の先は {r['box'][1]}）", r['inside'] and r['hurtFar'] <= .46, r)
    print('== 素手（P・K・D）は手足の先が判定の箱の中')
    for key in ['P', 'K', 'dK', 'dD', 'D', 'fS', 'H', 'dS', 'dH', '6S', '6P']:
      r = await E("""(key)=>{const S=__G,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');const d=P1.normals()[key];P1.startAtk(d);P1.atk.f=d.hits[0].st;P1.render();const t=P1.tipInBox();P1.atk=null;P1.state='idle';return t}""", key)
      chk(f"{r and r['name']}：手足の先が箱の中", r is not None and r['inside'], r)
    print('== 同じ入力で同じ結果')
    js = """(()=>{const S=__G,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.8,'stand');const seq=['P','HP','LK','K','D','P'];for(let k=0;k<seq.length;k++){S.pressB(seq[k]);for(let i=0;i<22;i++)D.step()}S.clear();return [P1.x,P1.state,P2.x,P2.hp,P2.state].map(v=>typeof v==='number'?v.toFixed(5):v).join(',')})()"""
    a1 = await E(js); a2 = await E(js); chk('2回とも同じ', a1 == a2, a1 + ' / ' + a2)
    print(f'結果: PASS {ok} / FAIL {ng}', 'エラー:', errs[:5] or 'なし')
    await b.close()
asyncio.run(main())
