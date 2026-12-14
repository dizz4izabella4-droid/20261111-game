# S（赤）のフレームの確認：DESIGN.md 6-7 の表と 9-5 の必須テスト。
# トレーニングで 1P が技を出し、相手（立つ／立ちガード／しゃがみガード）に当てて、発生・ヒット時とガード時の有利を実測する。
import asyncio, os, json
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
JS = r"""
(() => {
const D = CF_DEBUG, I = D.IN;
const clear = () => { for (const k in I.buf) I.buf[k] = 0; for (const k of ['l','r','u','d']) { I.touch[k] = 0; I.touch.hold[k] = 0; } I.touch.AS = 0; };
const free = p => p.free() || p.state === 'crouch';
// 位置をそろえて、両者を待機に
function setup(dist, dummy) {
  D.setDummy(dummy); clear(); const P1 = D.P1, P2 = D.P2;
  const wall = /guard/.test(dummy), cx = wall ? CF_DEBUG.STAGE[1] - dist / 2 : 0; // ガードの相手は下がるので画面端で測る
  for (let i = 0; i < 60; i++) { if (i < 50) for (const p of [P1, P2]) { p.state = 'idle'; p.atk = null; p.stun = 0; p.sf = 0; } P1.x = cx - dist / 2; P2.x = cx + dist / 2; P1.vx = P2.vx = 0; P1.hp = P2.hp = 100; P1.drive = P2.drive = 6; P1.sa = 3; D.step(); }
  P1.combo = P2.combo = 0;
}
// 技を1つ出す。btn：P＝弱 HP＝中 LK＝強 K＝SP。dir：'d'・'f'（前）・'b'（後ろ）
function press(btn, dir) { clear(); const f = D.P1.facing > 0; if (dir === 'd') I.touch.d = 1; if (dir === 'f') I.touch[f ? 'r' : 'l'] = 1; if (dir === 'b') I.touch[f ? 'l' : 'r'] = 1; I.buf[btn] = 8; }
// 実測：発生（押したフレームを1として当たったフレーム）、当たったか／ガードされたか、有利（相手が動けるようになったフレーム − 自分が動けるようになったフレーム）
function measure(btn, dir, dist, dummy) {
  setup(dist, dummy); const P1 = D.P1, P2 = D.P2; press(btn, dir);
  let t = 0, hitAt = 0, res = '', f1 = 0, f2 = 0, name = '';
  for (; t < 200; t++) {
    const before = P2.state; D.step(); if (t === 0) { clear(); if (dir === 'd') I.touch.d = 1; }
    if (P1.atk) name = P1.atk.def.name;
    if (!hitAt && (P2.state === 'hit' || P2.state === 'block' || P2.state === 'down') && before !== P2.state) { hitAt = t + 1; res = P2.state; }
    if (hitAt) { if (!f1 && free(P1) && t > hitAt) f1 = t + 1; if (!f2 && (free(P2) || P2.state === 'getup') && t > hitAt) f2 = t + 1; if (f1 && f2) break; }
  }
  clear();
  return { name, startup: hitAt, res, adv: hitAt && f1 && f2 ? f2 - f1 : null };
}
// つながるか：最初の技が当たったあと、相手がのけぞっている間に次の技が当たるか（コンボ数が2以上）
function link(b1, d1, b2, d2, dist, gapAfterFree) {
  setup(dist, 'stand'); const P1 = D.P1, P2 = D.P2; press(b1, d1); let t = 0;
  for (; t < 60; t++) { D.step(); if (t === 0) { clear(); if (d1 === 'd') I.touch.d = 1; } if (P2.state === 'hit') break; }
  for (; t < 120; t++) { D.step(); if (free(P1)) break; }
  for (let i = 0; i < (gapAfterFree || 0); i++) D.step();
  press(b2, d2); let combo = 0;
  for (let i = 0; i < 60; i++) { D.step(); if (i === 0) { clear(); if (d2 === 'd') I.touch.d = 1; } combo = Math.max(combo, P2.combo); }
  clear(); return combo;
}
// 確定反撃：1P の技を相手にガードさせ、相手（CPU 役は使わず、2P を直接動かす）……ここでは「ガード後に 1P が技を出し、相手の反撃が間に合うか」を、立場を入れ替えて 2P に技を出させて測る
function punish(bBlocked, dBlocked, bPun, dPun, dist) {
  // 2P が技を出し、1P がガード → 1P がすぐ反撃 → 当たれば確反
  setup(dist, 'stand'); const P1 = D.P1, P2 = D.P2, f = P1.facing > 0;
  // 2P の入力は相手の操作（dummy）を使えないので、2P の攻撃を直接始める
  const NM = NORMALS_S(); P2.facing = -P1.facing; P2.startAtk(NM[bBlocked]);
  // 1P はガード（後ろ。下段ならしゃがみガード）
  clear(); I.touch[f ? 'l' : 'r'] = 1; if (NM[bBlocked].hits[0].h === 'low') I.touch.d = 1;
  let t = 0; for (; t < 80; t++) { D.step(); if (P1.state === 'block') break; }
  for (; t < 120; t++) { D.step(); if (P1.state !== 'block') break; }
  // ガード硬直が解けた最初のフレームで反撃
  press(bPun, dPun); let hit = false;
  for (let i = 0; i < 40; i++) { D.step(); if (i === 0) { clear(); if (dPun === 'd') I.touch.d = 1; } if (P2.state === 'hit' || P2.state === 'down') { hit = true; break; } if (P2.state === 'block') break; }
  clear(); return hit;
}
window.__F = { measure, link, punish, setup, press, clear };
})();
"""
EXPECT = [  # 技, ボタン, 方向, 表の発生, 表のヒット時有利（'down' はダウン）, 表のガード時有利, 当てる相手のガード
  ('5弱', 'P', '', 4, 4, -1, 'guard'), ('2弱', 'P', 'd', 5, 2, -2, 'cguard'), ('5中', 'HP', '', 6, 6, -1, 'guard'),
  ('2中', 'HP', 'd', 7, 2, -5, 'cguard'), ('5強', 'LK', '', 10, 3, -2, 'guard'), ('2強', 'LK', 'd', 9, 'down', -12, 'cguard'),
  ('6中', 'HP', 'f', 20, 2, -3, 'guard'),
]
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.add_init_script("try{localStorage.setItem('crimeFight.hideHello','1')}catch(e){}")
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
    await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=180000)
    await pg.evaluate("document.querySelector('#modes button[data-m=S]').click();document.getElementById('train').click()")
    await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"', timeout=90000); await pg.wait_for_timeout(500)
    await pg.evaluate("window.NORMALS_S = () => CF_DEBUG.P1.normals(); 0")
    await pg.evaluate("window.SFMx = CF_DEBUG.SFM; window.STAGE_R_x = CF_DEBUG.STAGE[1]; window.STAGE_L_x = CF_DEBUG.STAGE[0]; window.__press = CF_DEBUG.press; window.BODY_x = CF_DEBUG.BODY; 0")
    BODY = await pg.evaluate("CF_DEBUG.BODY")
    await pg.evaluate(JS)
    ok = ng = 0
    def chk(label, cond, info=''):
      nonlocal ok, ng
      if cond: ok += 1
      else: ng += 1
      print(('PASS ' if cond else 'FAIL ') + label + (' ' + str(info) if info else ''), flush=True)
    print('== 表（6-7）どおりか：発生・ヒット時有利・ガード時有利（距離0.6m）')
    for name, btn, d, st, ah, ab, guard in EXPECT:
      h = await pg.evaluate(f"__F.measure('{btn}','{d}',.6,'stand')"); g = await pg.evaluate(f"__F.measure('{btn}','{d}',.6,'{guard}')")
      hitok = (h['res'] == 'down') if ah == 'down' else (h['res'] == 'hit' and h['adv'] == ah)
      chk(f"{name} 発生{st}", h['startup'] == st, h); chk(f"{name} ヒット{ah}", hitok, h); chk(f"{name} ガード{ab}", g['res'] == 'block' and g['adv'] == ab, g)
    print('== 9-5 つながる／つながらない')
    chk('5中(+6)→5弱(4F) がつながる', await pg.evaluate("__F.link('HP','', 'P','', .6, 0)") >= 2)
    chk('5弱(+4)→5弱(4F) がつながる', await pg.evaluate("__F.link('P','', 'P','', .6, 0)") >= 2)
    chk('5弱(+4)→5中(6F) はつながらない', await pg.evaluate("__F.link('P','', 'HP','', .6, 0)") < 2)
    print('== 9-5 確定反撃（距離込み）')
    chk('2強(-12)を密着でガード → 5強(10F)で確反', await pg.evaluate("__F.punish('dH','', 'LK','', .55)"))
    chk('2中(-5)を近くでガード → 5弱(4F)で確反', await pg.evaluate("__F.punish('dM','', 'P','', .55)"))
    chk('2中(-5)を先端でガード → 5弱は届かない', not await pg.evaluate("__F.punish('dM','', 'P','', 1.75)"))
    print('== 9-5 届かない距離なら当たらない')
    far = await pg.evaluate("__F.measure('P','',1.6,'stand')"); chk('5弱は1.6m先に当たらない', far['startup'] == 0, far)
    print('== 2中は5弱の上をくぐる（体が y0.60 まで低くなる）')
    r = await pg.evaluate("""(()=>{__F.setup(.6,'stand');const D=CF_DEBUG,P1=D.P1,P2=D.P2;P2.startAtk(P1.normals().L);for(let i=0;i<2;i++)D.step();__F.press('HP','d');let hit=0;for(let i=0;i<20;i++){D.step();if(i===0){__F.clear();D.IN.touch.d=1}if(P1.state==='hit'){hit=1;break}}__F.clear();return hit})()""")
    chk('2中の出だしに相手の5弱が当たらない', r == 0)
    print('== 9-5 長いコンボほどダメージが下がる')
    r = await pg.evaluate("""(()=>{__F.setup(.6,'stand');const D=CF_DEBUG,P2=D.P2;const ds=[];let last=100;for(let k=0;k<4;k++){__F.press('P','');for(let i=0;i<9;i++){D.step();if(i===0)__F.clear()}ds.push(+(last-P2.hp).toFixed(2));last=P2.hp}__F.clear();return {ds,combo:P2.combo}})()""")
    chk('5弱の連打：後ろの段ほど減る', r['ds'][-1] < r['ds'][0], r)
    print('== 9-5 同じ入力を2回流すと同じ状態')
    js = """(()=>{__F.setup(.8,'stand');const D=CF_DEBUG,out=[];const seq=['P','HP','LK','P','K'];for(let k=0;k<seq.length;k++){__F.press(seq[k],'');for(let i=0;i<20;i++){D.step();if(i===0)__F.clear()}}const P1=D.P1,P2=D.P2;return [P1.x,P1.state,P2.x,P2.hp,P2.state].map(v=>typeof v==='number'?v.toFixed(5):v).join(',')})()"""
    a1 = await pg.evaluate(js); a2 = await pg.evaluate(js); chk('2回とも同じ', a1 == a2, a1 + ' / ' + a2)
    print('== 投げ')
    r = await pg.evaluate("""(()=>{__F.setup(.6,'guard');const D=CF_DEBUG;D.IN.buf.T=8;let s='';for(let i=0;i<40;i++){D.step();if(i===0)__F.clear();if(D.P2.state==='thrown'){s='thrown';break}}__F.clear();return s})()""")
    chk('投げがガードに勝つ', r == 'thrown')
    print('== 必殺技（SP＋方向）・超必殺技（SP＋強）')
    # いまはキャンセルの実験用に、S の必殺技は飛び道具1つだけ（SP はどの方向でも、SP＋強も飛び道具）
    for lab, btns, d, want in [('SP', ['K'], '', '裂空弾'), ('→＋SP', ['K'], 'f', '裂空弾'), ('←＋SP', ['K'], 'b', '裂空弾'), ('SP＋強', ['K', 'LK'], '', '裂空弾')]:
      r = await pg.evaluate("""([btns,d])=>{__F.setup(1.2,'stand');const D=CF_DEBUG;__F.press(btns[0],d);btns.slice(1).forEach(b=>D.IN.buf[b]=8);let n='';for(let i=0;i<6;i++){D.step();if(D.P1.state==='attack'&&D.P1.atk)n=D.P1.atk.def.name}__F.clear();return n}""", [btns, d])
      chk(f'{lab} → {want}', r == want, r)
    r = await pg.evaluate("""(()=>{__F.setup(.6,'stand');const D=CF_DEBUG,P2=D.P2;__F.press('HP','d');let n='',mc=0;for(let i=0;i<70;i++){D.step();if(i===0){__F.clear();D.IN.touch.d=1}if(i===8){D.IN.touch.d=0;D.IN.buf.K=8}if(D.P1.state==='attack'&&D.P1.atk)n=D.P1.atk.def.name;mc=Math.max(mc,P2.combo)}__F.clear();return [n,mc]})()""")
    chk('2中→SP（飛び道具）がキャンセルでつながる', r[0] == '裂空弾' and r[1] >= 2, r)
    r = await pg.evaluate("""(()=>{__F.setup(.6,'stand');const D=CF_DEBUG,P2=D.P2;__F.press('LK','d');let n='';for(let i=0;i<40;i++){D.step();if(i===0){__F.clear();D.IN.touch.d=1}if(i===10){D.IN.touch.d=0;D.IN.buf.K=8}if(D.P1.state==='attack'&&D.P1.atk)n=D.P1.atk.def.name}__F.clear();return n})()""")
    chk('2強（C×）からはキャンセルできない', r != '裂空弾', r)
    print('== 体格・移動（6-7。体格比→m は ×BODY）')
    mv = await pg.evaluate("""(()=>{const D=CF_DEBUG,I=D.IN,P1=D.P1,out={};
      for (const [key, sgn] of [['walkF', 1], ['walkB', -1]]) { __F.setup(3,'stand'); const f=P1.facing>0; I.touch[(f===(sgn>0))?'r':'l']=1; for(let i=0;i<5;i++)D.step(); const x0=P1.x; for(let i=0;i<20;i++)D.step(); out[key]=+(sgn*(P1.x-x0)/20*P1.facing/window.BODY_x).toFixed(4); __F.clear(); }
      return out})()""")
    chk('前歩き 0.030/F', abs(mv['walkF'] - .030) < .0015, mv['walkF']); chk('後ろ歩き 0.024/F', abs(mv['walkB'] - .024) < .0015, mv['walkB'])
    for lab, fwd, total, dist in [('前ダッシュ（→→）全体19F・0.90', True, 19, .90), ('バックステップ（←←）全体23F・0.80', False, 23, -.80)]:
      r = await pg.evaluate("""(fwd)=>{__F.setup(3,'stand');const D=CF_DEBUG,I=D.IN,P1=D.P1,f=P1.facing>0,k=(f===fwd)?'r':'l';
        I.touch[k]=1;D.step();I.touch[k]=0;I.touch.hold[k]=0;D.step();D.step();const x0=P1.x;I.touch[k]=1;let t=0,st='';for(;t<60;t++){D.step();if(t===0){I.touch[k]=0;I.touch.hold[k]=0;st=P1.state}if(t>0&&P1.free())break}
        return{state:st,t,d:+((P1.x-x0)*P1.facing/window.BODY_x).toFixed(3)}}""", fwd)
      chk(lab, r['state'] in ('sdash', 'sback') and r['t'] == total and abs(r['d'] - dist) < .03, r)
    r = await pg.evaluate("""(()=>{__F.setup(3,'stand');const D=CF_DEBUG,I=D.IN,P1=D.P1,f=P1.facing>0;const x0=P1.x;I.touch.u=1;I.touch[f?'r':'l']=1;let y=0,t=0,lift=-1,land=-1;for(;t<80;t++){D.step();if(t===0)__F.clear();if(lift<0&&P1.y>0)lift=t+1;if(lift>0&&land<0&&P1.state==='land')land=t+1;y=Math.max(y,P1.y);if(t>5&&P1.free())break}return{lift,air:land-lift,t:t+1,apex:+(y/window.BODY_x).toFixed(3),dx:+((P1.x-x0)*P1.facing/window.BODY_x).toFixed(3)}})()""")
    chk('前ジャンプ 跳び出し4F・全体45F（跳んでから着地まで41F）・最高点1.00・横1.40（着地の隙3Fは別）', r['lift'] == 5 and r['air'] == 40 and abs(r['apex'] - 1.0) < .01 and abs(r['dx'] - 1.4) < .02, r)
    r = await pg.evaluate("(()=>{CF_DEBUG.P1.reset();CF_DEBUG.P2.reset();return +((CF_DEBUG.P2.x-CF_DEBUG.P1.x)/window.BODY_x).toFixed(3)})()")
    chk('ラウンド開始の距離 1.60', abs(r - 1.6) < .01, r)
    r = await pg.evaluate("+((STAGE_R_x - STAGE_L_x + .3 * window.BODY_x) / window.BODY_x).toFixed(3)")
    chk('ステージ幅 7.50', abs(r - 7.5) < .01, r)
    for lab, dist, want in [('投げ間合いの内（0.65）', .65 * BODY, True), ('投げ間合いの外（0.80）', .80 * BODY, False)]:
      r = await pg.evaluate("""(d)=>{__F.setup(d,'stand');const D=CF_DEBUG;D.IN.buf.T=8;let s=false;for(let i=0;i<30;i++){D.step();if(i===0)__F.clear();if(D.P2.state==='thrown'){s=true;break}}__F.clear();return s}""", dist)
      chk(lab, r == want, r)
    r = await pg.evaluate("""(()=>{__F.setup(.6*window.BODY_x,'stand');const D=CF_DEBUG,P2=D.P2;P2.state='sback';P2.sf=0;P2.thrInv=15;D.IN.buf.T=8;let s=false;for(let i=0;i<12;i++){D.step();if(i===0)__F.clear();if(P2.state==='thrown'){s=true;break}}__F.clear();return s})()""")
    chk('バックステップ（1〜15F 投げ無敵）は投げを避ける', r is False, r)
    r = await pg.evaluate("""(()=>{__F.setup(.6*window.BODY_x,'stand');const D=CF_DEBUG,I=D.IN;I.last.P=I.frame;I.buf.P=8;D.step();__F.clear();window.__press(I,'P');window.__press(I,'HP');let s=false;for(let i=0;i<30;i++){D.step();if(i===0)__F.clear();if(D.P2.state==='thrown'){s=true;break}}__F.clear();return s})()""")
    chk('弱＋中の同時押しで投げ（モダン）', r is True, r)
    print('== 動きと判定（6-0）：持続中に、殴る手首・蹴る足先が攻撃判定の箱の中にあるか')
    for name, btn, d in [('5弱', 'P', ''), ('2弱', 'P', 'd'), ('5中', 'HP', ''), ('2中', 'HP', 'd'), ('5強', 'LK', ''), ('2強', 'LK', 'd'), ('6中', 'HP', 'f')]:
      r = await pg.evaluate("""([btn,d])=>{__F.setup(2.4,'stand');const D=CF_DEBUG,P1=D.P1;__F.press(btn,d);let res=null;for(let i=0;i<40;i++){D.step();if(i===0){__F.clear();if(d==='d')D.IN.touch.d=1}const a=P1.atk;if(P1.state==='attack'&&a&&a.def.hits[0]&&a.f>=a.def.hits[0].st){P1.render();res=P1.tipInBox();break}}__F.clear();return res}""", [btn, d])
      chk(f'{name} の持続1F目', r is not None and r['inside'], r)
    print(f'結果: PASS {ok} / FAIL {ng}', 'エラー:', errs[:5] or 'なし')
    await b.close()
asyncio.run(main())
