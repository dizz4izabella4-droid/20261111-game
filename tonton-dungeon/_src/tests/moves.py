"""投げ・投げ抜け・ダッシュ攻撃・バースト・2人対戦の確認（ヘッドレスChrome）。
リポジトリ直下で python3 -m http.server 8765 を立ててから：
THREE_DIR=.../node_modules/three/ python3 tonton-dungeon/_src/tests/moves.py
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
 return { seen, p1: { x: +P1.x.toFixed(2), hp: Math.round(P1.hp), burst: Math.round(P1.burst) }, p2: { x: +P2.x.toFixed(2), hp: Math.round(P2.hp), burst: Math.round(P2.burst) }, pop: document.getElementById('pop').textContent };
}'''
CASES = [
  ('T', '投げ', 0, .7, [[1, '', 'T'], [60, '']], ''),
  ('T', '後ろ投げ（左右が入れ替わる）', 0, .7, [[1, 'l', 'T'], [60, '']], ''),
  ('T', '投げ抜け', 0, .7, [[1, '', 'T'], [8, ''], [1, '', '', '', 'T'], [40, '']], ''),
  ('T', '間合いの外は空振り', 0, 1.6, [[1, '', 'T'], [40, '']], ''),
  ('T', 'ダッシュ→スライディング', -1.5, .5, [[2, 'r'], [2, ''], [6, 'r'], [1, 'r', 'K'], [50, '']], ''),
  ('G', 'ダッシュ→ダッシュP', -1.5, .5, [[2, 'r'], [2, ''], [8, 'r'], [1, 'r', 'P'], [40, '']], ''),
  ('G', 'Kで浮かせてバースト', 0, .7, [[1, '', 'K'], [14, ''], [1, '', '', '', 'RC'], [60, '']], ''),
  ('G', 'ゲージ不足ならバーストは出ない', 0, .7, [[1, '', 'K'], [14, ''], [1, '', '', '', 'RC'], [40, '']], 'P2.burst=40'),
]
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = await b.new_context(viewport={'width': 1280, 'height': 720}); pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.route('**/three.min.js', lambda r: r.fulfill(body=THREE, content_type='application/javascript'))
    await pg.route('**/GLTFLoader.js', lambda r: r.fulfill(body=GL, content_type='application/javascript'))
    await pg.add_init_script("localStorage.setItem('crimeFight.vs','2')")
    await pg.goto('http://localhost:8765/tonton-dungeon/'); await pg.wait_for_function("document.getElementById('c2card').textContent.indexOf('読み込み中')<0", timeout=90000)
    print('タイトル 2P表示:', await pg.inner_text('#p2lbl'))
    ok = 0
    for mode in ('T', 'G'):
      await pg.click('#modes button[data-m=' + mode + ']'); await pg.click('#start')
      await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"', timeout=90000)
      for m, name, x1, x2, seq, prep in CASES:
        if m != mode: continue
        r = await pg.evaluate(RUN, ['fight', x1, x2, seq, prep])
        print('==', mode, name); print('  ', ' → '.join(r['seen'])); print('   1P', r['p1'], '2P', r['p2'], '表示:', r['pop'])
      # 実キー（描画ループが実時間で進める）：1Pの F→G を約30ms差で押すと投げ／2Pが矢印で前進・Jでパンチ
      await pg.evaluate("()=>{const D=CF_DEBUG;D.game.mode='fight';D.P1.reset(0);D.P2.reset(.7)}")
      r = await pg.evaluate('''()=>{const D=CF_DEBUG,k=(t,c)=>dispatchEvent(new KeyboardEvent(t,{code:c,bubbles:true})),out=[];
        for(const gap of [2,4,6]){D.P1.reset(0);D.P2.reset(.7);k('keydown','KeyF');for(let i=0;i<gap;i++)D.step();k('keydown','KeyG');D.step();D.step();out.push(gap+'F差→'+D.P1.state);k('keyup','KeyF');k('keyup','KeyG');for(let i=0;i<80;i++)D.step()}return out.join(' / ')}''')
      print('==', mode, '実キー F→G:', r)
      await pg.wait_for_timeout(1500)
      await pg.evaluate("()=>{const D=CF_DEBUG;D.P1.reset(-1);D.P2.reset(1)}")
      await pg.keyboard.down('ArrowRight'); await pg.wait_for_timeout(300); await pg.keyboard.up('ArrowRight')
      await pg.keyboard.down('KeyJ'); await pg.wait_for_timeout(40)
      print('==', mode, '実キー 2P →で前進・Jでパンチ:', await pg.evaluate('[CF_DEBUG.P2.x.toFixed(2), CF_DEBUG.P2.state, CF_DEBUG.P2.atk&&CF_DEBUG.P2.atk.def.name]'))
      await pg.keyboard.up('KeyJ')
      await pg.evaluate("()=>{CF_DEBUG.game.mode='fight'}")
      await pg.click('#quit'); await pg.click('#pzQuit')
    # CPU対戦の通し（2人モードを切って、Gで1000F）
    await pg.click('#vs button[data-v="1"]'); await pg.click('#modes button[data-m=G]'); await pg.click('#start')
    await pg.wait_for_function('CF_DEBUG.P1 && CF_DEBUG.game.mode=="intro"', timeout=90000)
    st = await pg.evaluate("()=>{const D=CF_DEBUG,c={};D.game.mode='fight';for(let i=0;i<3000;i++){D.step();const s=D.P2.state+(D.P2.atk?':'+D.P2.atk.def.name:'');c[s]=(c[s]||0)+1;if(D.game.mode!=='fight')break}return c}")
    print("== CPU（G）の行動:", {k: v for k, v in st.items() if any(w in k for w in ("throw", "ダッシュ", "スライ", "burst", "dash"))}, "全体", sum(st.values()), list(st)[:8])
    await pg.screenshot(path='/home/claude/tw/shot.png')
    print('エラー:', errs[:10] or 'なし'); await b.close()
asyncio.run(main())
