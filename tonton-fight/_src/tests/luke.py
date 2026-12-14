# S のルーク：データ（sf6_luke_data.json の公式値）どおりか。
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
L, M, H, SP = 'P', 'HP', 'LK', 'K'
# 技, ボタン, 方向, コマンド, 発生, ヒット（数＝有利、'kdN'＝ダウン後の有利）, ガード, 相手のガード, 距離
EXPECT = [
  ('5LP 立ち弱P', [L], 5, None, 7, 2, -3, 'guard', .6), ('5LK 立ち弱K', [L], 4, None, 5, 3, -2, 'guard', .6),
  ('5MP 立ち中P', [M], 5, None, 9, 2, -3, 'guard', .6), ('5MK 立ち中K', [M], 4, None, 8, 1, -3, 'guard', .6),
  ('5HP 立ち強P', [H], 5, None, 10, 1, -4, 'guard', .6), ('2LP しゃがみ弱P', [L], 2, None, 4, 4, -2, 'guard', .6),
  ('2LK しゃがみ弱K', [L], 3, None, 5, 0, -3, 'cguard', .6), ('2MP しゃがみ中P', [M], 3, None, 6, 5, 1, 'guard', .6),
  ('2MK しゃがみ中K', [M], 2, None, 8, -2, -6, 'cguard', .6), ('2HP しゃがみ強P', [H], 2, None, 7, 1, -13, 'guard', .6),
  ('2HK 足払い', [H], 3, None, 10, 'kd40', -9, 'cguard', .6), ('6MP ローハイド', [M], 6, None, 21, 2, -3, 'guard', .9),
  ('4HP サプレッサー', [H], 4, None, 16, 3, -3, 'guard', .6), ('4HK アウトローキック', [H], 1, None, 12, 4, -3, 'guard', .6),
  ('6HP ダブルインパクト', [H], 6, None, 16, 3, -3, 'guard', 1.0),
  ('236LP 弱サンドブラスト', [L], 5, [2, 3, 6], 14, -3, -8, 'guard', .6), ('236MP 中サンドブラスト', [M], 5, [2, 3, 6], 17, 0, -5, 'guard', .6),
  ('236HP 強サンドブラスト', [H], 5, [2, 3, 6], 20, 3, -2, 'guard', .6),
  ('214LP 弱フラッシュナックル', [L], 5, [2, 1, 4], 13, 'kd36', -12, 'guard', .8), ('214MP 中フラッシュナックル', [M], 5, [2, 1, 4], 19, 3, -8, 'guard', 1.0),
  ('214HP 強フラッシュナックル', [H], 5, [2, 1, 4], 22, 'kd42', -4, 'guard', 1.2),
  ('623LP 弱ライジングアッパー', [L], 5, [6, 2, 3], 5, 'kd28', -27, 'guard', .6), ('623MP 中ライジングアッパー', [M], 5, [6, 2, 3], 6, 'kd28', -29, 'guard', .6),
  ('623HP 強ライジングアッパー', [H], 5, [6, 2, 3], 9, 'kd29', -33, 'guard', .6),
  ('623PP ODライジングアッパー', [SP, M], 6, None, 6, 'kd25', -40, 'guard', .6),
  ('SA1 バルカンブラスト', [SP, H], 5, None, 6, 'kd17', -29, 'guard', .8), ('SA2 イレイザー', [SP, H], 4, None, 5, 'kd4', -29, 'guard', .6),
  ('SA3 ペイルライダー（密着）', [SP, H], 2, None, 10, 'kd18', -42, 'guard', .6),
]
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = await (await b.new_context(viewport={'width': 960, 'height': 540})).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    await pg.add_init_script("try{localStorage.setItem('crimeFight.hideHello','1')}catch(e){}")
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
    print('== データどおりか：発生・ヒット時有利（ダウンは起き上がって動けるまでの差）・ガード時有利')
    for name, btns, nd, cmd, st, ah, ab, guard, dist in EXPECT:
      h = await pg.evaluate("([b,n,c,d])=>__L.measure(b,n,c,d,'stand')", [btns, nd, cmd, dist]); g = await pg.evaluate("([b,n,c,d,gd])=>__L.measure(b,n,c,d,gd)", [btns, nd, cmd, dist, guard])
      if isinstance(ah, str): hitok = h['res'] == 'kd' and h['adv'] == int(ah[2:])
      else: hitok = h['res'] == 'hit' and h['adv'] == ah
      chk(f"{name} 発生{st}", h['startup'] == st, h); chk(f"{name} ヒット{ah}", hitok, h); chk(f"{name} ガード{ab}", g['res'] == 'block' and g['adv'] == ab, g)
    print('== 溜め・ジャスト（フラッシュナックル）')
    r = await pg.evaluate("__L.measure(['P'],5,[2,1,4],1.0,'stand',{hold:'P'})"); chk('214[LP] 溜め：発生26・ダウン+54', r['startup'] == 26 and r['res'] == 'kd' and r['adv'] == 54, r)
    r = await pg.evaluate("__L.measure(['P'],5,[2,1,4],1.0,'stand',{hold:'P',release:19})"); chk('pf.214[LP] ジャスト（19F で離す）：ダメージ9・ダウン+56', r['startup'] == 26 and r['adv'] == 56 and abs(r['hp'] - 9) < .01, r)
    r = await pg.evaluate("__L.measure(['LK'],5,[2,1,4],1.2,'guard',{hold:'LK'})"); chk('214[HP] 溜め：ガード+4', r['startup'] == 33 and r['res'] == 'block' and r['adv'] == 4, r)
    print('== アベンジャーの派生')
    r = await pg.evaluate("__L.measure(['K'],2,null,1.9,'stand',{follow:[14,'P']})"); chk('アベンジャー → ノーチェイサー：ダウン+32', r['res'] == 'kd' and r['adv'] == 32 and 'ノーチェイサー' in r['name'], r)
    r = await pg.evaluate("__L.measure(['K'],2,null,1.9,'guard',{follow:[14,'P']})"); chk('ノーチェイサー：ガード−6', r['res'] == 'block' and r['adv'] == -6, r)
    r = await pg.evaluate("__L.measure(['K'],2,null,1.9,'cguard',{follow:[14,'P',2]})"); chk('インパラーは中段（しゃがみガードに当たる）・ダウン+30', r['res'] == 'kd' and r['adv'] == 30, r)
    print('== ターゲットコンボ・キャンセル・補正（公開されているコンボのダメージ）')
    C = lambda js: pg.evaluate('__L.combo(' + js + ')')
    r = await C("[{w:0,b:'P'},{w:'c1',b:'P'},{w:'c2',b:'P'}]"); chk('弱→弱→弱＝トリプルインパクト（3ヒット）', r['combo'] >= 3 and 'トリプルインパクト（3段目）' in r['names'], r)
    r = await C("[{w:0,b:'HP'},{w:'c1',b:'HP'},{w:'c2',b:'HP'},{w:'c3',b:'HP'}]"); chk('中×4＝スナップバックコンボ', r['combo'] >= 4, r)
    r = await C("[{w:0,b:'P',d:2},{w:'c1',b:'P',d:2},{w:'c2',b:'P',d:2},{w:'c3',b:'P',c:[2,1,4]}]"); chk('2弱P×3 → 弱フラッシュナックル＝1170（公開値）', r['combo'] == 4 and abs(r['dmg'] - 11.7) < .01, r)
    r = await C("[{w:0,b:'LK'},{w:'c1',b:'HP',c:[2,3,6]}]"); chk('5強P → 中サンドブラスト＝1400（公開値）', r['combo'] == 2 and abs(r['dmg'] - 14) < .01, r)
    r = await pg.evaluate("__L.combo([{w:0,b:'LK'},{w:'c1',b:'LK',c:[2,1,4]}],1.0)"); chk('5強P → 強フラッシュナックル＝1800（公開値）', r['combo'] == 2 and abs(r['dmg'] - 18) < .01, r)
    r = await C("[{w:0,b:'LK',d:2},{w:'c1',b:'HP',c:[2,1,4],h:'HP'},{w:'free',b:'K',d:2},{w:'f14',b:'P'}]"); chk('2強P → 中フラッシュナックル（溜め）→ アベンジャー → ノーチェイサー：4ヒット（公開値 2390。アベンジャーを SP ボタンで出すので最後は0.8倍＝2264）', r['combo'] == 4 and abs(r['dmg'] - 22.64) < .02, r)
    r = await C("[{w:0,b:'HP',d:2},{w:'c1',b:['K','HP'],d:4},{w:'c2',b:'K'}]"); chk('2中K → OD フラッシュナックル → DDT', 'DDT' in r['names'] and r['combo'] >= 3, r)
    print('== やられ判定の特徴（データの collision_observations）')
    HB = """([btn,nd,cmd,fr])=>{__L.setup(2.5,'stand');const D=CF_DEBUG,P1=D.P1;__L.go([btn],nd,cmd);let out=null;for(let t=0;t<60;t++){D.step();if(t===0){for(const k in D.IN.buf)D.IN.buf[k]=0}if(P1.atk&&P1.atk.f+1===fr){const B=D.BODY,hb=D.hurt(P1);out={top:+((hb[0][3]-P1.y)/B).toFixed(2),front:+(Math.max(...hb.map(q=>P1.facing>0?q[1]-P1.x:P1.x-q[0]))/B).toFixed(2),body:+((P1.facing>0?hb[0][1]-P1.x:P1.x-hb[0][0])/B).toFixed(2),n:hb.length};break}}__L.clear();return out}"""
    r = await pg.evaluate(HB, ['LK', 1, None, 13]); chk('アウトローキック：持続中は頭が消える（体の上 0.80）', r and r['top'] == .8, r)
    r = await pg.evaluate(HB, ['LK', 1, None, 5]); chk('アウトローキック：出る前は頭がある（1.00）', r and r['top'] == 1.0, r)
    r = await pg.evaluate(HB, ['P', 5, [2, 1, 4], 10]); chk('弱フラッシュナックル：6〜17F は頭が消える', r and r['top'] == .8, r)
    r = await pg.evaluate(HB, ['HP', 5, None, 5]); chk('立ち中P：3〜8F は体の前の端が後ろへ（0.02）', r and r['body'] == .02, r)
    r = await pg.evaluate(HB, ['P', 5, None, 5]); chk('立ち弱P：発生の前（5F）に腕のやられ判定が前へ出る（0.62）', r and r['front'] == .62 and r['n'] >= 2, r)
    print('== 投げ')
    for lab, back, want in [('前投げ（スウィーパー）ダウン+19', False, 19), ('後ろ投げ（スクラッパー）ダウン+14', True, 14)]:
      r = await pg.evaluate("""(back)=>{__L.setup(.6,'stand');const D=CF_DEBUG,P1=D.P1,P2=D.P2;if(back){const f=P1.facing>0;D.IN.touch[f?'l':'r']=1}D.IN.buf.T=5;let f1=0,f2=0;for(let t=0;t<200;t++){D.step();if(t===0)D.IN.buf.T=0;if(t>2){D.IN.touch.l=D.IN.touch.r=0}if(t>10&&!f1&&P1.free())f1=t+1;if(t>10&&!f2&&P2.free())f2=t+1;if(f1&&f2)break}__L.clear();return f2-f1}""", back)
      chk(lab, r == want, r)
    print(f'結果: PASS {ok} / FAIL {ng}', 'エラー:', errs[:5] or 'なし')
    await b.close()
asyncio.run(main())
