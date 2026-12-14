"""必殺技・キャンセル・ジャストガード・レイジ・壁やられ・受け身・フレーム表示の確認（ヘッドレスChrome）。
リポジトリ直下で python3 -m http.server 8765 を立ててから：
THREE_DIR=.../node_modules/three/ python3 tonton-dungeon/_src/tests/system.py
"""
import asyncio, os
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()

# 1P・2Pとも人の入力で、1フレームずつ進める。seq = [[フレーム数, 1Pの押しっぱなし, 1Pのボタン, 2Pの押しっぱなし, 2Pのボタン], ...]
RUN = '''([mode, x1, x2, seq, prep]) => {
 const D = CF_DEBUG, P1 = D.P1, P2 = D.P2; D.game.mode = mode;
 P1.reset(x1); P2.reset(x2); P1.tension = P2.tension = 0; P1.burst = P2.burst = 100; if (prep) (new Function('P1', 'P2', prep))(P1, P2);
 const KM = [{ r: 'KeyD', l: 'KeyA', u: 'KeyW', d: 'KeyS' }, { r: 'ArrowRight', l: 'ArrowLeft', u: 'ArrowUp', d: 'ArrowDown' }];
 const seen = []; let first = null;
 for (const [n, h1, b1, h2, b2] of seq) for (let i = 0; i < n; i++) {
  [[h1, b1], [h2 || '', b2]].forEach(([h, b], p) => { for (const k in KM[p]) D.INS[p].keys[KM[p][k]] = h.includes(k) ? 1 : 0; if (i === 0 && b) for (const x of b.split(',')) D.INS[p].buf[x] = 8; });
  D.step();
  const s = P1.state + (P1.atk ? ':' + P1.atk.def.name : '') + ' / ' + P2.state + (P2.atk ? ':' + P2.atk.def.name : '');
  if (seen[seen.length - 1] !== s) seen.push(s);
 }
 for (const I of D.INS) for (const k in I.keys) I.keys[k] = 0;
 return { seen, p1: { x: +P1.x.toFixed(2), hp: Math.round(P1.hp), burst: Math.round(P1.burst) }, p2: { x: +P2.x.toFixed(2), hp: Math.round(P2.hp), burst: Math.round(P2.burst) }, pop: document.getElementById('pop').textContent, p1x: { inv: P1.inv, rage: P1.rage, rageUsed: P1.rageUsed }, p2x: { stun: P2.stun, combo: P2.combo } };
}'''
CASES = [
  ('T', '裂空弾（↓↘→＋P）が離れた相手に当たる', 0, 2.4, [[2, 'd'], [2, 'dr'], [1, 'r', 'P'], [70, '']], ''),
  ('T', '天衝拳（→↓↘＋P）は出だし無敵', 0, 1.2, [[2, 'r'], [2, 'd'], [1, 'dr', 'P'], [3, '']], ''),
  ('T', '旋風二段脚（↓↙←＋K）は2回当たる', 0, .95, [[2, 'd'], [2, 'dl'], [1, 'l', 'K'], [50, '']], ''),
  ('T', 'ジャブ→裂空弾のキャンセル', 0, .7, [[1, '', 'P'], [4, ''], [2, 'd'], [2, 'dr'], [1, 'r', 'P'], [70, '']], ''),
  ('T', 'しゃがみ→前歩き→ジャブは裂空弾にならない（30F空ける）', 0, .7, [[3, 'd'], [30, 'r'], [1, '', 'P'], [30, '']], ''),
  ('T', 'ジャストガード（当たる3F前に←）', 0, .7, [[1, '', 'K'], [9, ''], [10, '', '', 'r']], ''),
  ('T', '普通のガード（ずっと←）', 0, .7, [[1, '', 'K', 'r'], [19, '', '', 'r']], ''),
  ('T', 'レイジ→起死回生', 0, .7, [[2, ''], [1, '', 'RC'], [60, '']], 'P1.hp=20'),
  ('T', '壁やられ', 2.7, 3.4, [[1, '', 'K'], [30, '']], ''),
  ('T', '受け身', 0, .7, [[1, 'd', 'K'], [32, ''], [1, '', '', '', 'P'], [20, '']], ''),
  ('T', 'ボタン1つ：A＝裂空弾', 0, 2.4, [[1, '', 'A'], [60, '']], ''),
  ('T', 'ボタン1つ：B＝天衝拳', 0, 1.2, [[1, '', 'B'], [3, '']], ''),
  ('T', 'ボタン1つ：ジャブ→C＝旋風二段脚のキャンセル', 0, .7, [[1, '', 'P'], [8, ''], [1, '', 'C'], [50, '']], ''),
  ('G', '裂空弾（G）', 0, 2.4, [[2, 'd'], [2, 'dr'], [1, 'r', 'P'], [60, '']], ''),
  ('G', 'K→旋風二段脚のキャンセル', 0, .7, [[1, '', 'K'], [8, ''], [2, 'd'], [2, 'dl'], [1, 'l', 'K'], [50, '']], ''),
]
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 1280, 'height': 720})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
    await pg.add_init_script("localStorage.setItem('crimeFight.vs','2')")
    await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=90000)
    for mode in ('T', 'G'):
      await pg.click('#modes button[data-m=' + mode + ']'); await pg.click('#start')
      await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"', timeout=90000)
      for m, name, x1, x2, seq, prep in CASES:
        if m != mode: continue
        r = await pg.evaluate(RUN, ['fight', x1, x2, seq, prep])
        print('==', mode, name); print('  ', ' → '.join(r['seen'])); print('   1P', r['p1'], r['p1x'], '2P', r['p2'], r['p2x'], '表示:', r['pop'])
      await pg.evaluate("()=>{CF_DEBUG.game.mode='fight'}"); await pg.click('#quit'); await pg.click('#pzQuit')
    # 実キーとスマホのボタン（1人モード：I・O・P、画面の「旋風」）
    await pg.click('#vs button[data-v="1"]'); await pg.click('#modes button[data-m=T]'); await pg.click('#start'); await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"', timeout=90000)
    r = await pg.evaluate('''()=>{const D=CF_DEBUG,k=c=>{dispatchEvent(new KeyboardEvent('keydown',{code:c,bubbles:true}));dispatchEvent(new KeyboardEvent('keyup',{code:c,bubbles:true}))},out=[];D.game.mode='fight';
      for(const c of ['KeyI','KeyO','KeyP']){D.P1.reset(0);D.P2.reset(2.4);D.P2.inv=999;k(c);D.step();D.step();out.push(c+'→'+(D.P1.atk&&D.P1.atk.def.name));for(let i=0;i<120;i++)D.step()}
      D.P1.reset(0);D.P2.reset(2.4);document.getElementById('bC').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));D.step();D.step();out.push('画面ボタン旋風→'+(D.P1.atk&&D.P1.atk.def.name));return out.join(' / ')}''')
    print('== 実キー・画面ボタン:', r)
    await pg.evaluate("()=>{CF_DEBUG.game.mode='fight'}"); await pg.click('#quit'); await pg.click('#pzQuit')
    # トレーニングの有利不利表示
    await pg.click('#modes button[data-m=T]'); await pg.click('#train'); await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="training"', timeout=90000)
    for name, dm, seq in [('ガードされたジャブ', 'guard', [[1, '', 'P'], [30, '']]), ('当たったジャブ', 'stand', [[1, '', 'P'], [30, '']]), ('ガードされた裂空弾', 'guard', [[2, 'd'], [2, 'dr'], [1, 'r', 'P'], [70, '']])]:
      await pg.evaluate("(m)=>CF_DEBUG.setDummy(m)", dm); await pg.evaluate(RUN, ['training', 0, .55 if '裂空' not in name else 2.0, seq, ''])
      await pg.wait_for_timeout(300); print('== トレーニング', name, ':', await pg.inner_text('#trInfo'))
    print('エラー:', errs[:10] or 'なし'); await b.close()
asyncio.run(main())
