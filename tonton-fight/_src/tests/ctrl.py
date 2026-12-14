# S のクラシック操作（6ボタン）と、画面の移動（十字キー・ヒットボックス）の確認（2026-12-05）。
# 元：luke.py の測り方。
# トレーニングで 1P が技を出し、相手（立つ／立ちガード／しゃがみガード）に当てて、発生・ヒット時とガード時の有利・ダウン後の有利を実測する。
# 使い方：リポジトリ直下で python3 -m http.server 8765 を立ててから THREE_DIR=... python3 tonton-fight/_src/tests/luke.py
import asyncio, os
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
JS = r"""
(() => {
const D = CF_DEBUG, I = D.IN;
const clear = () => { for (const k in I.buf) I.buf[k] = 0; for (const k of ['l','r','u','d']) { I.touch[k] = 0; I.touch.hold[k] = 0; } I.touch.AS = 0; I.touch.bh = {}; };
const free = p => p.free() || p.state === 'crouch';
function setup(dist, dummy) {
  D.setDummy(dummy); clear(); const P1 = D.P1, P2 = D.P2;
  const wall = /guard/.test(dummy), cx = wall ? D.STAGE[1] - dist / 2 - .01 : 0;
  for (let i = 0; i < 60; i++) { if (i < 50) for (const p of [P1, P2]) { p.state = 'idle'; p.atk = null; p.stun = 0; p.sf = 0; p.kdLeft = 0; p.jugOn = false; } P1.x = cx - dist / 2; P2.x = cx + dist / 2; P1.vx = P2.vx = 0; P1.hp = P2.hp = 100; P1.drive = P2.drive = 6; P1.burnout = P2.burnout = false; P1.sa = 3; D.step(); }
  P1.combo = P2.combo = 0; P1.hist.length = 0;
}
// 方向（テンキー・1P の向き基準）を入れる
function dirs(nd) { const f = D.P1.facing > 0, F = f ? 'r' : 'l', B = f ? 'l' : 'r'; for (const k of ['l','r','u','d']) I.touch[k] = 0;
  if ([1,2,3].includes(nd)) I.touch.d = 1; if ([3,6,9].includes(nd)) I.touch[F] = 1; if ([1,4,7].includes(nd)) I.touch[B] = 1; }
// 技を出す：btns（P＝弱 HP＝中 LK＝強 K＝SP。配列で同時押し）、nd：方向、cmd：コマンド（テンキーの並び。履歴に入れる）、hold：押したままにするボタン
function go(btns, nd, cmd, hold) { clear(); if (cmd) for (const c of cmd) D.P1.hist.push(c); dirs(nd || 5); for (const b of btns) I.buf[b] = 5; if (hold) I.touch.bh[hold] = 1; }
function measure(btns, nd, cmd, dist, dummy, opt) {
  opt = opt || {}; setup(dist, dummy); const P1 = D.P1, P2 = D.P2; go(btns, nd, cmd, opt.hold);
  let t = 0, hitAt = 0, res = '', f1 = 0, f2 = 0, name = '', kd = false, md = 0;
  let fz = 0;
  for (; t < 400; t++) {
    const before = P2.state; if (D.superT > 0) fz++; D.step();
    if (t === 0) { for (const k in I.buf) I.buf[k] = 0; dirs(nd || 5); if (!/guard/.test(dummy)) dirs(5); }
    if (opt.release != null && t + 1 === opt.release) I.touch.bh = {};
    if (opt.follow && t + 1 === opt.follow[0]) { dirs(opt.follow[2] || 5); I.buf[opt.follow[1]] = 5; }
    if (P1.atk) name = P1.atk.def.name; md = Math.max(md, P2.comboDmg || 0);
    if (!hitAt && (P2.state === 'hit' || P2.state === 'block' || P2.state === 'down') && before !== P2.state) { hitAt = t + 1; res = P2.state; }
    if (hitAt && (P2.state === 'down' || P2.jugOn)) kd = true;
    if (hitAt) { if (!f1 && free(P1) && t > hitAt) f1 = t + 1; if (!f2 && free(P2) && P2.state !== 'getup' && t > hitAt) f2 = t + 1; if (f1 && f2) break; }
  }
  clear();
  return { name, startup: hitAt ? hitAt - fz : 0, res: kd && res === 'hit' ? 'kd' : res, adv: hitAt && f1 && f2 ? f2 - f1 : null, hp: +md.toFixed(2) };
}
// コンボ：手順を順に流して、最大ヒット数とダメージ。手順は { w: 'cN'（相手のコンボ数が N 以上）・'free'（自分が動ける）・'fN'（いまの技の N フレーム目）・数（フレーム）, b: ボタン, d: 方向, c: コマンド, h: 押したまま }
function combo(seq, dist, frames) {
  setup(dist || .6, 'stand'); const P1 = D.P1, P2 = D.P2; let mc = 0, md = 0, names = [];
  const q = seq.slice();
  const ready = w => typeof w === 'number' ? true : w === 'free' ? P1.free() || P1.state === 'crouch' : w[0] === 'c' ? P2.combo >= +w.slice(1) : w[0] === 'f' ? P1.atk && P1.atk.f + 1 >= +w.slice(1) : false;
  let t0 = 0;
  for (let t = 0; t < (frames || 240); t++) {
    if (q.length && !(D.hitstop > 0) && !(D.superT > 0) && (typeof q[0].w === 'number' ? t >= q[0].w : ready(q[0].w))) { const s = q.shift(); for (const k in I.buf) I.buf[k] = 0; if (s.c) for (const c of s.c) P1.hist.push(c); dirs(s.d || 5); for (const b of [].concat(s.b)) I.buf[b] = 5; if (s.h) I.touch.bh[s.h] = 1; }
    D.step();
    mc = Math.max(mc, P2.combo); md = Math.max(md, P2.comboDmg || 0); if (P1.atk && names[names.length - 1] !== P1.atk.def.name) names.push(P1.atk.def.name);
  }
  clear(); return { combo: mc, dmg: +md.toFixed(2), names };
}
window.__L = { measure, combo, setup, clear, go };
})();
"""

async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 400, 'height': 800}, has_touch=True)).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.add_init_script("try{localStorage.setItem('crimeFight.hideHello','1');localStorage.setItem('crimeFight.ctrl','classic');localStorage.setItem('crimeFight.move','hitbox')}catch(e){}")
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
    await pg.goto('http://localhost:8765/tonton-fight/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=180000)
    await pg.evaluate("document.getElementById('train').click()")
    await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"', timeout=90000); await pg.wait_for_timeout(500)
    await pg.evaluate(JS)
    ok = ng = 0
    def chk(label, cond, info=''):
      nonlocal ok, ng
      if cond: ok += 1
      else: ng += 1
      print(('PASS ' if cond else 'FAIL ') + label + (' ' + str(info) if info else ''), flush=True)
    M = lambda a: pg.evaluate("([b,n,c,d,g,o])=>__L.measure(b,n,c,d,g,o)", a)
    print('== クラシック：通常技（パンチ・キックの弱中強）')
    for lab, btn, nd, st, adv, g in [('立ち弱P', 'c1', 5, 7, 2, 'guard'), ('立ち弱K', 'c4', 5, 5, 3, 'guard'), ('立ち中P', 'c2', 5, 9, 2, 'guard'), ('立ち中K', 'c5', 5, 8, 1, 'guard'), ('立ち強P', 'c3', 5, 10, 1, 'guard'), ('立ち強K（キャノンボール）', 'c6', 5, 10, 2, 'guard'),
                                     ('しゃがみ中P', 'c2', 2, 6, 5, 'guard'), ('しゃがみ強K（足払い）', 'c6', 2, 10, None, 'cguard'), ('ローハイド →中P', 'c2', 6, 21, 2, 'guard'), ('アウトローキック ←強K', 'c6', 4, 12, 4, 'guard')]:
      r = await M([[btn], nd, None, .9 if nd == 6 else .6, 'stand', {}])
      chk(f'{lab}：発生{st}' + ('' if adv is None else f'・ヒット{adv:+d}'), r['startup'] == st and (adv is None and r['res'] == 'kd' or r['adv'] == adv), r)
    print('== クラシック：必殺技（元ネタのコマンド）')
    for lab, btns, cmd, want, dist in [('↓↘→＋弱P＝弱サンドブラスト', ['c1'], [2, 3, 6], '弱 サンドブラスト', .6), ('↓↙←＋強P＝強フラッシュナックル', ['c3'], [2, 1, 4], '強 フラッシュナックル', 1.2),
                                       ('→↓↘＋中P＝中ライジングアッパー', ['c2'], [6, 2, 3], '中 ライジングアッパー', .6), ('↓↘→＋K＝アベンジャー', ['c5'], [2, 3, 6], 'アベンジャー', 1.9),
                                       ('↓↘→＋PP＝OD サンドブラスト', ['c1', 'c2'], [2, 3, 6], 'OD サンドブラスト', .6), ('↓↘→↓↘→＋K＝SA3', ['c4'], [2, 3, 6, 2, 3, 6], 'SA3 ペイルライダー', .6), ('↓↙←↓↙←＋P＝SA2', ['c1'], [2, 1, 4, 2, 1, 4], 'SA2 イレイザー', .6)]:
      r = await M([btns, 5, cmd, dist, 'stand', {}]); chk(lab, r['name'] == want and (r['startup'] > 0 or want == 'アベンジャー'), r)
    r = await M([['c4'], 5, [2, 3, 6], 1.9, 'stand', {'follow': [14, 'c1']}]); chk('アベンジャー中に P＝ノーチェイサー（ダウン+32）', 'ノーチェイサー' in r['name'] and r['adv'] == 32, r)
    r = await M([['c4'], 5, [2, 3, 6], 1.9, 'cguard', {'follow': [14, 'c4']}]); chk('アベンジャー中に K＝インパラー（中段）', 'インパラー' in r['name'] and r['res'] == 'kd', r)
    r = await M([['c1'], 5, [2, 1, 4], 1.0, 'stand', {'hold': 'c1'}]); chk('↓↙←＋弱P 押したまま＝溜め（ダウン+54）', r['startup'] == 26 and r['adv'] == 54, r)
    C = lambda js: pg.evaluate('__L.combo(' + js + ')')
    r = await C("[{w:0,b:'c1'},{w:'c1',b:'c2'},{w:'c2',b:'c3'}]"); chk('弱P→中P→強P＝トリプルインパクト', 'トリプルインパクト（3段目）' in r['names'] and r['combo'] >= 3, r)
    r = await C("[{w:0,b:'c1',d:2},{w:'c1',b:'c1',d:2},{w:'c2',b:'c1',d:2},{w:'c3',b:'c1',c:[2,1,4]}]"); chk('2弱P×3 → 214弱P＝1170', r['combo'] == 4 and abs(r['dmg'] - 11.7) < .01, r)
    print('== クラシック：同時押し')
    r = await pg.evaluate("""(()=>{__L.setup(.5,'stand');const D=CF_DEBUG;D.press(D.IN,'c1');D.press(D.IN,'c4');let s='';for(let i=0;i<10;i++){D.step();if(D.P2.state==='thrown')s='thrown'}__L.clear();return s})()""")
    chk('弱P＋弱K＝投げ', r == 'thrown', r)
    r = await pg.evaluate("""(()=>{__L.setup(1.5,'stand');const D=CF_DEBUG;D.press(D.IN,'c3');D.press(D.IN,'c6');let s='';for(let i=0;i<4;i++){D.step();if(D.P1.atk)s=D.P1.atk.def.name}__L.clear();return s})()""")
    chk('強P＋強K＝ドライブインパクト', r == 'ドライブインパクト', r)
    print('== 画面の移動：ヒットボックス（←→同時はニュートラル、↑↓は↑）・十字キー')
    await pg.evaluate("CF_CORE.endAttract();document.body.classList.add('touch');document.body.classList.remove('demo')")  # 読み込み直後の待ち受け（アトラクト）は最初のタッチで終わるので、先に止めておく
    vis = await pg.evaluate("[getComputedStyle(document.getElementById('hbox')).display, getComputedStyle(document.getElementById('pad')).display, getComputedStyle(document.getElementById('bC6')).display, getComputedStyle(document.getElementById('bP')).display]")
    chk('ヒットボックスとクラシックの6ボタンが出て、スティック・4ボタンは隠れる', vis == ['block', 'none', 'block', 'none'], vis)
    r = await pg.evaluate("""(()=>{const D=CF_DEBUG,T=D.IN.touch,bt=d=>document.querySelector('#hbox [data-d="'+d+'"]'),ev=(el,t)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:Math.random()*1e6|0}));const out=[];
      ev(bt('l'),'pointerdown');out.push([T.l,T.r]);ev(bt('r'),'pointerdown');out.push([T.l,T.r]);ev(bt('l'),'pointerup');out.push([T.l,T.r]);ev(bt('r'),'pointerup');
      ev(bt('d'),'pointerdown');ev(bt('u'),'pointerdown');out.push([T.u,T.d]);ev(bt('u'),'pointerup');out.push([T.u,T.d]);ev(bt('d'),'pointerup');out.push([T.u,T.d]);return out})()""")
    chk('←＝左、←→＝ニュートラル、→だけ＝右、↓↑＝上、↓だけ＝下', r == [[1, 0], [0, 0], [0, 1], [1, 0], [0, 1], [0, 0]], r)
    r = await pg.evaluate("""(()=>{CF_DEBUG.setMove('dpad');const pad=document.getElementById('pad'),rc=pad.getBoundingClientRect(),cx=rc.left+rc.width/2,cy=rc.top+rc.height/2,R=rc.width/2,T=CF_DEBUG.IN.touch,out=[];
      const at=(dx,dy,t)=>pad.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:7,clientX:cx+dx*R,clientY:cy+dy*R}));
      for(const [dx,dy] of [[.8,0],[.6,.6],[0,.8],[.2,.05]]){at(dx,dy,'pointerdown');out.push([T.l,T.r,T.u,T.d].join(''));at(dx,dy,'pointerup')}CF_DEBUG.setMove('hitbox');return out})()""")
    chk('十字キー：→・↘・↓・中心近くの→', r == ['0100', '0101', '0001', '0100'], r)
    print(f'結果: PASS {ok} / FAIL {ng}', 'エラー:', errs[:5] or 'なし')
    await b.close()
asyncio.run(main())
