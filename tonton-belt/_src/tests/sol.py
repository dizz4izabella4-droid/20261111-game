# 対戦の G の既定キャラ「ソル風」が資料（_src/data/sol_game.json）のフレームどおりかの確認（2026-12-05）
# 発生＝押したフレームを1として当たったフレーム。有利不利＝両者が動けるようになったフレームの差（攻めた側から見て）。
# ボタン：P＝P、HP＝K、LK＝S、K＝HS、D＝D
import asyncio, os, json
from playwright.async_api import async_playwright
NM = os.environ.get('THREE_DIR', 'node_modules/three/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
THREE = open(NM + 'build/three.min.js', 'rb').read(); GL = open(NM + 'examples/js/loaders/GLTFLoader.js', 'rb').read()
DATA = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'sol_game.json'), encoding='utf-8'))
M = DATA['moves']
def num(v):
  if v is None: return None
  if isinstance(v, (int, float)): return v
  if 'frames' in v: return num(v['frames'])
  if 'min' in v: return v['min']
  if 'base' in v: return num(v['base'])
  return None
JS = r"""
(() => {
const D = CF_DEBUG, I = D.IN;
const clear = () => { for (const k in I.buf) I.buf[k] = 0; for (const k of ['l','r','u','d']) { I.touch[k] = 0; I.touch.hold[k] = 0; } I.touch.PR = 0; I.touch.btn = {}; };
const free = p => p.free() || p.state === 'crouch';
function setup(dist, dummy, cx) {
  D.setDummy(dummy); clear(); const P1 = D.P1, P2 = D.P2;
  const c = cx === 'wall' ? D.STAGE[1] - dist / 2 : (cx || 0);
  for (let i = 0; i < 40; i++) { if (i < 30) for (const p of [P1, P2]) { p.state = 'idle'; p.atk = null; p.thr = null; p.stun = 0; p.sf = 0; p.inv = 0; p.ggReset(); p.tension = 100; p.burst = 100; p.y = 0; p.vy = 0; p.kdLeft = null; p.landRec = null; } P1.x = c - dist / 2; P2.x = c + dist / 2; P1.vx = P2.vx = 0; P1.hp = P2.hp = 100; D.step(); }
  for (const p of [P1, P2]) { p.combo = 0; p.comboMul = 1; p.tension = 100; p.burst = 100; p.risc = 0; p.negT = 0; p.tenPen = 0; p.retreat = 0; p.hist.length = 0; } D.game.lastHit = null;
}
const dir = (k, on) => { const f = D.P1.facing > 0; const key = k === 'b' ? (f ? 'l' : 'r') : k === 'f' ? (f ? 'r' : 'l') : k; I.touch[key] = on ? 1 : 0; I.touch.hold[key] = 0; };
function until(fn, n) { for (let i = 0; i < (n || 200); i++) { if (fn()) return i; D.step(); } return -1; }
function adv(n) { let f1 = 0, f2 = 0; const P1 = D.P1, P2 = D.P2; for (let t = 1; t < (n || 400); t++) { D.step(); if (!f1 && free(P1)) f1 = t; if (!f2 && free(P2)) f2 = t; if (f1 && f2) return f2 - f1; } return null; }
// テンキーの並び（自分の向き基準）を1フレームずつ入れて、最後のフレームでボタン
function cmd(seq, btn) { for (let i = 0; i < seq.length; i++) { for (const k of ['l','r','u','d']) { I.touch[k] = 0; I.touch.hold[k] = 0; } const n = seq[i]; if ([1,2,3].includes(n)) dir('d', 1); if ([7,8,9].includes(n)) dir('u', 1); if ([3,6,9].includes(n)) dir('f', 1); if ([1,4,7].includes(n)) dir('b', 1); if (i === seq.length - 1 && btn) D.press(I, btn); D.step(); } for (const k of ['l','r','u','d']) { I.touch[k] = 0; I.touch.hold[k] = 0; } }
// 技を出して、当たる（ガード・ヒット）までのフレームと有利不利。press＝入力で出す関数
function meas(press, wantBlock) {
  const P1 = D.P1, P2 = D.P2; let t = 0, st = null;
  press(); t = 1; // press の中で1フレーム進めている
  for (let n = 0; n < 240 && t < 120; n++) { if (P2.state === 'hit' || P2.state === 'block' || P2.state === 'thrown') { st = P2.state; break; } const fr = D.superT > 0; D.step(); if (!fr) t++; } // 暗転で止まっている間は数えない
  if (!st) return { startup: null, name: P1.atk ? P1.atk.def.name : P1.state };
  const a = adv(); return { startup: t, st, adv: a, name: D.game.lastHit && D.game.lastHit.name };
}
window.__S = { setup, clear, dir, until, adv, cmd, meas, free };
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
    # 入力で出す：[資料ID, 押し方（JS）, 距離, ガードの仕方（ガード時）]
    G = lambda btn, d='': f"()=>{{const S=__S,D=CF_DEBUG;{'S.dir(\"'+d+'\",1);' if d else ''}D.press(D.IN,'{btn}');D.step();S.clear();}}"
    CMDF = lambda seq, btn: f"()=>{{__S.cmd({seq},'{btn}');}}"
    NORMALS = [('5P', G('P'), .6, 'guard'), ('5K', G('HP'), .6, 'guard'), ('c.S', G('LK'), .6, 'guard'), ('f.S', G('LK'), 1.3, 'guard'), ('5H', G('K'), .7, 'guard'),
      ('2P', G('P', 'd'), .6, 'cguard'), ('2K', G('HP', 'd'), .6, 'cguard'), ('2S', G('LK', 'd'), .8, 'cguard'), ('2H', G('K', 'd'), .6, 'cguard'),
      ('6P', G('P', 'f'), .6, 'guard'), ('6S', G('LK', 'f'), .9, 'guard'), ('6H', G('K', 'f'), .8, 'guard'), ('2D', G('D', 'd'), .7, 'cguard'), ('5D', G('D'), .6, 'guard')]
    SPECIALS = [('236P', CMDF([2, 3, 6], 'P'), .6, 'guard'), ('623S', CMDF([6, 2, 3], 'LK'), .6, 'guard'), ('623H', CMDF([6, 2, 3], 'K'), .6, 'guard'),
      ('236K', CMDF([2, 3, 6], 'HP'), .9, 'guard'), ('214K', CMDF([2, 1, 4], 'HP'), 1.1, 'guard'), ('214S', CMDF([2, 1, 4], 'LK'), 1.4, 'cguard'), ('41236H', CMDF([4, 1, 2, 3, 6], 'K'), .7, 'guard'),
      ('632146H', CMDF([6, 3, 2, 1, 4, 6], 'K'), .7, 'guard')]
    print('== 発生・ガード時・ヒット時（資料どおり）')
    for mid, press, dist, gd in NORMALS + SPECIALS:
      m = M[mid]; su = m['frame']['startup_f']; su = su['pre_flash_f'] + su['post_flash_f'] if isinstance(su, dict) and 'pre_flash_f' in su else num(su)
      ob, oh = num(m['advantage']['on_block']), num(m['advantage']['on_hit'])
      rb = await E(f"(()=>{{__S.setup({dist},'{gd}');return __S.meas({press})}})()")
      rh = await E(f"(()=>{{__S.setup({dist},'stand');return __S.meas({press})}})()")
      chk(f'{mid} 発生 {su}F', rb['startup'] == su and rh['startup'] == su, (rb, rh))
      if ob is not None: chk(f'{mid} ガード時 {ob:+d}', rb.get('st') == 'block' and rb.get('adv') == ob, rb)
      if oh is not None:
        kd = isinstance(m['advantage']['on_hit'], dict) and ('knockdown' in m['advantage']['on_hit'] or 'knockdown' in m['advantage']['on_hit'].get('base', {}))
        chk(f"{mid} ヒット時 {'ダウン ' if kd else ''}{oh:+d}", rh.get('st') == 'hit' and rh.get('adv') == oh, rh)
    print('== 溜め：5[D]（D を押し続ける）・最大溜めヴォルテックス（S を押し続ける）')
    for mid, js, dist, gd in [('5[D]', "()=>{const D=CF_DEBUG;D.IN.touch.btn={D:1};D.press(D.IN,'D');D.step();}", .6, 'guard'),  # ガードは画面端（下がって離れないように）
                              ('214S', "()=>{const D=CF_DEBUG;__S.cmd([2,1,4],'LK');D.IN.touch.btn={LK:1};}", 1.4, 'cguard')]:
      m = M[mid]; mx = mid == '214S'
      su = 30 if mx else num(m['frame']['startup_f'])
      ob = num(m['advantage']['on_block']['variant']['value']) if mx else num(m['advantage']['on_block'])
      oh = num(m['advantage']['on_hit']['variant']['value']) if mx else num(m['advantage']['on_hit'])
      rb = await E(f"(()=>{{__S.setup({dist},'{gd}','wall');return __S.meas({js})}})()")
      rh = await E(f"(()=>{{__S.setup({dist},'stand');return __S.meas({js})}})()")
      chk(f"{mid}{'（最大）' if mx else ''} 発生 {su}F・ガード {ob:+d}・ヒット ダウン {oh:+d}", rb['startup'] == su and rh['startup'] == su and rb.get('adv') == ob and rh.get('adv') == oh, (rb, rh))
    r = await E("(()=>{__S.setup(1.4,'stand');const D=CF_DEBUG;return __S.meas(()=>{__S.cmd([2,1,4],'LK');D.IN.touch.btn={LK:1};for(let i=0;i<20;i++)D.step();D.IN.touch.btn={};})})()")
    chk('214S を21F 目で離すと発生 22F（押していた分だけ遅れる）', r['startup'] is not None and r['startup'] + 20 == 22, r)
    print('== 派生：236K→K（236KK）')
    m = M['236KK']; ob = num(m['advantage']['on_block']); oh = num(m['advantage']['on_hit'])
    for gd, want in [('guard', ob), ('stand', oh)]:
      r = await E(f"""(()=>{{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(3,'{gd}');S.cmd([2,3,6],'HP');S.until(()=>P1.atk&&P1.atk.f>=13,30);P2.x=P1.x+P1.facing*.75;D.press(D.IN,'HP');D.step();S.clear();const nm=P1.atk&&P1.atk.def.name;let t=1;for(;t<40;t++){{if(P2.state==='hit'||P2.state==='block')break;D.step()}}return{{nm,t,adv:S.adv()}}}})()""")
      chk(f'236KK（{gd}）発生 6F・{want:+d}', r['nm'] == M['236KK']['name_ja'] and r['t'] == 6 and r['adv'] == want, r)
    print('== 投げ・コマンド投げ')
    for name, js, kd, dist in [('6D 投げ', "()=>{const S=__S,D=CF_DEBUG;S.dir('f',1);D.press(D.IN,'D');D.step();S.clear();}", num(M['6D / 4D']['advantage']['on_hit']), .55),
                               ('623K ぶっきらぼうに投げる', "()=>{__S.cmd([6,2,3],'HP');}", num(M['623K']['advantage']['on_hit']), .55),
                               ('214214H ヘヴィモブセメタリー', "()=>{__S.cmd([2,1,4,2,1,4],'K');}", num(M['214214H']['advantage']['on_hit']), 1.6)]:
      r = await E(f"(()=>{{__S.setup({dist},'stand');return __S.meas({js})}})()")
      su = {'6D 投げ': 2, '623K ぶっきらぼうに投げる': 6, '214214H ヘヴィモブセメタリー': 14}[name]
      chk(f'{name}：発生 {su}F・HKD {kd:+d}', r['startup'] == su and r['st'] == 'thrown' and r['adv'] == kd, r)
    r = await E("(()=>{const S=__S,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');S.dir('f',1);D.press(D.IN,'D');D.step();S.clear();return 1+S.until(()=>S.free(P1),80)})()")
    m = M['6D / 4D']['frame']; chk(f"投げの空振り：全体 {m['startup_f']-1+m['active_f']+m['recovery_f']}F", r == m['startup_f'] - 1 + m['active_f'] + m['recovery_f'], r)
    r = await E("(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.55,'stand');P2.facing=-P1.facing;P2.startThrow(false,1,null);P2.thr.cfg=null;S.until(()=>P1.state==='thrown',10);P1.state='idle';P1.thrownBy=null;P2.thr=null;P2.state='idle';S.setup(.55,'stand');__S.cmd([6,2,3],'HP');S.until(()=>P2.state==='thrown',10);D.IN.buf.T=8;D.step();S.clear();for(let i=0;i<4;i++)D.step();return P2.state})()")
    chk('623K は投げ抜けできない', r != 'block', r)
    print('== 移動（資料の movement）')
    r = await E("(()=>{const S=__S,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');S.dir('u',1);let first=0,land=0;for(let t=1;t<80;t++){D.step();if(t===2)S.clear();if(!first&&P1.y>0)first=t;if(first&&!land&&P1.y<=0){land=t;break}}return{first,air:land-first}})()")
    chk(f"跳び出し {DATA['movement']['prejump']['value']}F（{DATA['movement']['prejump']['value']+1}F 目から空中）・空中 {DATA['movement']['jump_duration']['value']}F", r['first'] == DATA['movement']['prejump']['value'] + 1 and abs(r['air'] - DATA['movement']['jump_duration']['value']) <= 1, r)
    r = await E("(()=>{const S=__S,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');S.dir('u',1);let t=1;D.step();S.clear();for(;t<20;t++){D.IN.buf.P=0;D.IN.tap.r=D.IN.tap.l=D.IN.frame;S.dir('f',1);D.step();S.dir('f',0);if(P1.state==='airdash')break;D.step();t++;if(P1.state==='airdash')break}return t+1})()")
    chk(f"最速の空中ダッシュは {DATA['movement']['pre_instant_air_dash']['value']['normal_jump_f']}F 目前後", abs(r - DATA['movement']['pre_instant_air_dash']['value']['normal_jump_f']) <= 1, r)
    r = await E("(()=>{const S=__S,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');const I=D.IN,F=P1.facing>0?'l':'r';I.touch[F]=1;D.step();I.touch[F]=0;I.touch.hold={};D.step();I.touch[F]=1;D.step();I.touch[F]=0;I.touch.hold={};const inv=[],air=[];let t=1;for(;t<40;t++){inv.push(P1.inv>0?1:0);air.push(P1.y>0?1:0);if(S.free(P1))break;D.step()}return{st:P1.state,total:t,inv:inv.indexOf(0),air:air.indexOf(0)}})()")
    mv = DATA['movement']
    chk(f"後ろダッシュ：全体 {mv['backdash_total']['value']}F・無敵 1〜{mv['backdash_invuln']['value']['end_f']}F・空中 1〜{mv['backdash_airborne']['value']['end_f']}F", r['total'] == mv['backdash_total']['value'] and r['inv'] == mv['backdash_invuln']['value']['end_f'] and r['air'] == mv['backdash_airborne']['value']['end_f'], r)
    print('== ガトリング・キャンセル（資料の cancels）')
    seq = """(seq)=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');const names=[];let k=0;const pr=s=>{const [b,d]=s.split(':');S.clear();if(d)S.dir(d,1);D.press(D.IN,b)};pr(seq[0]);
      for(let i=0;i<200&&k<seq.length;i++){D.step();const a=P1.atk;if(a&&P1.state==='attack'&&names[names.length-1]!==a.def.name+'#'+a.f0)names.push(a.def.name+'#'+(a.f0=Math.random()));if(a&&a.contact&&names.length===k+1&&D.hitstop===0){k++;if(k<seq.length)pr(seq[k])}}
      S.clear();return names.map(n=>n.split('#')[0])}"""
    nm = lambda i: M[i]['name_ja']
    r = await E(seq, ['P', 'P', 'P', 'P']); chk('5P → 5P → 5P → 5P（資料のコンボ C001）', r == [nm('5P')] * 4, r)
    r = await E(seq, ['LK', 'LK:', 'K']); chk('近S → 遠S → 5H', r[:1] == [nm('c.S')] and nm('5H') in r, r)
    r = await E(seq, ['HP', 'LK:f']); chk('5K → 6S', r == [nm('5K'), nm('6S')], r)
    r = await E(seq, ['P', 'HP']); chk('5P → 5K はつながらない（資料のガトリングにない）', r == [nm('5P')], r)
    r = await E(seq, ['K', 'K:d']); chk('5H から通常技へはつながらない', r == [nm('5H')], r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.7,'stand');const n=[];let c=0;const w=k=>{for(let i=0;i<k;i++){const a=P1.atk;if(a&&n[n.length-1]!==a.def.name)n.push(a.def.name);c=Math.max(c,P2.combo);D.step()}};S.dir('d',1);D.press(D.IN,'HP');w(1);S.until(()=>P1.atk&&P1.atk.contact&&D.hitstop===0,30);D.press(D.IN,'D');w(1);S.clear();S.until(()=>{const a=P1.atk;if(a&&n[n.length-1]!==a.def.name)n.push(a.def.name);return a&&a.contact&&D.hitstop===0},30);S.cmd([2,3,6],'HP');w(40);return{n,c}})()""")
    chk('2K → 2D → 236K（資料のコンボ C023）', nm('236K') in r['n'] and r['c'] >= 3, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.7,'stand');S.dir('f',1);D.press(D.IN,'K');D.step();S.clear();S.until(()=>P1.atk&&P1.atk.contact&&D.hitstop===0,30);S.cmd([2,3,6],'P');for(let i=0;i<5;i++)D.step();return P1.atk&&P1.atk.def.name})()""")
    chk('6H は必殺技でキャンセルできない', r == nm('6H'), r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(2.5,'stand');S.cmd([2,3,6],'LK');const a=P1.atk&&P1.atk.def.name;D.press(D.IN,'HP');D.step();S.clear();return [a,P1.atk&&P1.atk.def.name]})()""")
    chk('6S は出だしを必殺技で空キャンセルできる（236＋6S → K）', r == [nm('6S'), nm('236K')], r)
    print('== 資料のコンボがつながる（route の入力。ヒット数を数える）')
    CJS = """(sq)=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');let mc=0;const names=[];
      const look=()=>{const a=P1.atk;if(a&&names[names.length-1]!==a.def.name)names.push(a.def.name);mc=Math.max(mc,P2.combo)};
      for(const st of sq){const [wait,pre,dirs,btn,hold]=st;
        if(wait==='c')S.until(()=>{look();return P1.atk&&P1.atk.contact&&D.hitstop===0},60);else if(wait==='h')S.until(()=>{look();return P1.atk&&P1.atk.contact},60);else if(typeof wait==='string'&&wait[0]==='a')S.until(()=>{look();return P1.atk&&P1.atk.f>=+wait.slice(1)},90);else if(wait==='f')S.until(()=>{look();return S.free(P1)},120);else for(let i=0;i<wait;i++){look();D.step()}
        if(hold)D.IN.touch.btn=hold; S.cmd(dirs.length?dirs:[5],btn); if(pre.length){S.until(()=>{look();return D.hitstop===0},30);for(const n of pre){look();S.cmd([n],'')}}}
      for(let i=0;i<120;i++){look();D.step()}return{mc,names}}"""
    COMBOS = [('C025 近S > ディレイ遠S > 5H > 214S', [[0, [], [], 'LK'], ['c', [], [], 'LK'], ['c', [], [], 'K'], ['c', [], [2, 1, 4], 'LK']], 4),
      ('C018 5K > 6S > 214S', [[0, [], [], 'HP'], ['c', [], [], ''], [2, [], [], ''], ['c', [], [6], 'LK'], ['c', [], [2, 1, 4], 'LK']], 4),
      ('C023 2K > 2D > 236KK', [[0, [], [2], 'HP'], ['c', [], [2], 'D'], ['c', [], [2, 3, 6], 'HP'], [14, [], [], 'HP']], 4),
      ('C056 2H > 214S, 近S > 2H > 214K', [[0, [], [2], 'K'], ['c', [], [2, 1, 4], 'LK'], ['f', [], [], 'LK'], ['c', [], [2], 'K'], ['c', [], [2, 1, 4], 'HP']], 5),
      ('C053 5H > 214S, 5K > 6S > 214[S]', [[0, [], [], 'K'], ['c', [], [2, 1, 4], 'LK'], ['f', [], [], 'HP'], ['c', [], [], ''], [2, [], [], ''], ['c', [], [6], 'LK'], ['c', [], [2, 1, 4], 'LK', {'LK': 1}], ['a13', [], [], ''], [2, [], [], '', {}]], 6),  # 214[S]：押し続けて離す（溜めの長さは資料にないので短め）
      ('C064 2D > 623HH', [[0, [], [2], 'D'], ['c', [], [6, 2, 3], 'K'], ['a22', [], [6], 'K']], 4),
      ('C031 2S > 5H > 214S', [[0, [], [2], 'LK'], ['c', [], [], 'K'], ['c', [], [2, 1, 4], 'LK']], 3),
      ('C027 近S > 遠S > 5H > 41236H（コマンドはヒットストップの間に）', [[0, [], [], 'LK'], ['c', [], [], 'LK'], ['c', [], [], 'K'], ['h', [], [4, 1, 2, 3] + [6] * 12, 'K']], 4)]
    for label, sq, want in COMBOS:
      r = await E(CJS, sq); chk(f'{label}：{want} ヒット', r['mc'] >= want, r)
    print('== 追加の技：フィニッシュブロー・カウンターブリッツ')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');D.IN.touch.btn={D:1};D.press(D.IN,'D');D.step();S.until(()=>P1.atk&&P1.atk.contact&&D.hitstop===0,60);D.IN.touch.btn={};S.dir('u',1);D.step();S.clear();const hj=P1.homing;
      const n=[];let mc=0;const look=()=>{const a=P1.atk;if(a&&n[n.length-1]!==a.def.name)n.push(a.def.name);mc=Math.max(mc,P2.combo)};
      for(let i=0;i<40&&!(P1.atk&&P1.atk.def.k==='jD'&&P1.atk.contact);i++){if(!P1.atk&&Math.abs(P2.y-P1.y)<.9){D.press(D.IN,'D')}look();D.step()}
      S.until(()=>{look();return D.hitstop===0},30);D.press(D.IN,'D');for(let i=0;i<120;i++){look();D.step()}return{hj,n,mc,p2:P2.state}})()""")
    chk(f"5[D] → ↑ホーミングジャンプ → jD → D でフィニッシュブロー（{nm('j.XX (Homing Jump)')}）", r['hj'] and nm('j.XX (Homing Jump)') in r['n'] and r['mc'] >= 3, r)
    BL = """(o)=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.7,'stand');P1.burst=o.burst;P2.facing=-P1.facing;P2.startAtk(P2.normals().H);D.step();D.press(D.IN,o.btn);D.step();S.clear();
      S.until(()=>P1.atk&&P1.atk.contact&&D.hitstop===0,40);const ch=!!(P1.atk&&P1.atk.ch);S.dir('f',1);D.press(D.IN,'D');D.step();S.clear();const b0=P1.burst;const n=[];let mc=0;
      for(let i=0;i<160;i++){const a=P1.atk;if(a&&n[n.length-1]!==a.def.name)n.push(a.def.name);mc=Math.max(mc,P2.combo);D.step()}return{ch,n,mc,burst:Math.round(b0),p2:P2.state}}"""
    r = await E(BL, {'burst': 100, 'btn': 'LK'})
    chk(f"近S をカウンターで当てて →D でカウンターブリッツ（3段・バースト50%）", r['ch'] and nm('CH後 6D') in r['n'] and r['mc'] >= 4 and r['burst'] <= 52, r)
    r = await E(BL, {'burst': 100, 'btn': 'P'})
    chk('5P のカウンターからはカウンターブリッツが出ない（公式：小技からは不可）', nm('CH後 6D') not in r['n'], r)
    r = await E(BL, {'burst': 40, 'btn': 'LK'})
    chk('バーストが50%ないと出ない', nm('CH後 6D') not in r['n'], r)
    print('== ギルティで当然の動き')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');S.cmd([2,3,6,9],'');const I=D.IN;S.dir('u',1);S.dir('f',1);D.step();D.press(I,'HP');for(let i=0;i<8&&!(P1.atk);i++)D.step();S.clear();return{nm:P1.atk&&P1.atk.def.name,y:+P1.y.toFixed(2)}})()""")
    chk(f"タイガーニー：2369 のあと跳び出し中に K → 低い {nm('j.236K')}", r['nm'] == nm('j.236K') and r['y'] < .4, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');S.cmd([2,3,6,9],'HP');return P1.atk&&P1.atk.def.name})()""")
    chk(f"2369 と同時に K なら地上の {nm('236K')}", r == nm('236K'), r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');S.cmd([2,1,4,7],'');S.dir('u',1);S.dir('b',1);D.step();D.press(D.IN,'HP');for(let i=0;i<8&&!(P1.atk);i++)D.step();S.clear();return P1.atk&&P1.atk.def.name})()""")
    chk(f"タイガーニー：2147 → K で {nm('j.214K')}", r == nm('j.214K'), r)
    AT = """(o)=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.6,'stand');for(const p of [P1,P2]){p.state='jump';p.sf=10;p.y=1.0;p.vy=0;p.vx=0;p.jumps=1;p.airDash=1}P2.x=P1.x+P1.facing*o.dx;S.dir('f',1);D.press(D.IN,'D');D.step();S.clear();
      let st='';for(let i=0;i<6;i++){if(P2.state==='thrown'){st='thrown';break}D.step()}const nm1=P1.thr&&P1.thr.cfg&&P1.thr.cfg.name;let lr=null,hp=100;for(let i=0;i<120;i++){D.step();hp=Math.min(hp,P2.hp);if(P1.state==='land'&&lr==null)lr=P1.landRec}return{st,nm1,lr,hp:+hp.toFixed(1),p2:P2.state}}"""
    r = await E(AT, {'dx': .6})
    chk(f"空中投げ（空中で →＋D）：ダメージ {round(M['j.6D / j.4D']['damage']*100/420,1)}", r['st'] == 'thrown' and r['nm1'] == '空中投げ' and abs(100 - r['hp'] - M['j.6D / j.4D']['damage'] * 100 / 420) < 1.2, r)
    r = await E(AT, {'dx': 2.5})
    chk(f"空中投げの空振り：着地の硬直 {M['j.6D / j.4D']['frame']['recovery_f']['alternatives'][1]['additional_f']}F", r['st'] == '' and r['lr'] == M['j.6D / j.4D']['frame']['recovery_f']['alternatives'][1]['additional_f'], r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,I=D.IN;S.setup(4,'stand');const F=P1.facing>0?'r':'l';I.touch[F]=1;D.step();I.touch[F]=0;I.touch.hold={};D.step();I.touch[F]=1;for(let i=0;i<10;i++)D.step();const st0=P1.state;I.touch.PR=1;D.step();I.touch.PR=0;S.clear();return{st0,st:P1.state,vx:P1.vx}})()""")
    chk('FD ブレーキ：ダッシュ中に FD でその場に止まる', r['st0'] == 'dash' and r['st'] == 'idle' and r['vx'] == 0, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,I=D.IN;const go=dash=>{S.setup(5,'stand');const F=P1.facing>0?'r':'l';if(dash){I.touch[F]=1;D.step();I.touch[F]=0;I.touch.hold={};D.step();I.touch[F]=1;for(let i=0;i<10;i++)D.step();I.touch[F]=0;I.touch.hold={}}const x0=P1.x;D.press(I,'HP');for(let i=0;i<20;i++)D.step();return Math.abs(P1.x-x0)};return{walk:go(false),dash:go(true)}})()""")
    chk('ダッシュの勢いが技に乗る（ダッシュ 5K は立ち 5K より前へ滑る）', r['dash'] > r['walk'] + .15, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(1.2,'guard');const x0=P2.x;D.press(D.IN,'K');for(let i=0;i<8;i++)D.step();return{st:P2.state,dx:+Math.abs(P2.x-x0).toFixed(3)}})()""")
    chk('近接ガード：相手の攻撃が近いと、後ろを入れても下がらずに構える', r['dx'] < .01, r)
    print('== 無敵・低姿勢・ガードポイント')
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.7,'stand');P2.facing=-P1.facing;P2.startAtk(P2.normals().H);S.cmd([6,2,3],'LK');const inv=[1];for(let i=0;i<60&&inv.length<15;i++){const hs=D.hitstop>0;D.step();if(!hs)inv.push(P1.inv>0?1:0)}for(let i=0;i<40;i++)D.step();return{inv:inv.indexOf(0),hp:P1.hp,p2:P2.hp}})()""")
    chk('S ヴォルカニックヴァイパー：1〜11F 完全無敵（5H の出だしに勝つ）', r['inv'] == 11 and r['hp'] == 100 and r['p2'] < 100, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1;S.setup(3,'stand');S.dir('d',1);D.press(D.IN,'D');D.step();S.clear();const t=[];for(let i=0;i<30;i++){const h=D.hurt(P1)[0];t.push(+((h[3]-P1.y)/D.BODY).toFixed(2));D.step()}return t})()""")
    chk('2D：5〜24F は低姿勢・25〜27F はしゃがみより低い', r[5] < .5 and r[23] < .5 and r[25] <= .6, r)
    r = await E("""(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(4.5,'stand');S.cmd([2,1,4,2,1,4],'K');for(let i=0;i<120&&!(P1.thr&&P1.thr.f>=29);i++)D.step();const nm=P1.thr&&P1.thr.cfg&&P1.thr.cfg.name;P2.facing=-P1.facing;P2.x=P1.x+P1.facing*.7;P2.startAtk(P2.normals().P);let gp='';for(let i=0;i<12;i++){D.step();if(D.game.lastHit&&D.game.lastHit.by===P2)break}return{nm,st:P1.state,hp:P1.hp,c:P2.atk&&P2.atk.contact}})()""")
    chk('ヘヴィモブセメタリー：14〜35F はガードポイント（打撃を受けても止まらない）', r['st'] == 'throw' and r['hp'] == 100 and r['c'], r)
    print('== ダメージ（体力420→100）・補正')
    r = await E("(()=>{__S.setup(.6,'stand');const D=CF_DEBUG;D.press(D.IN,'P');D.step();__S.until(()=>D.P2.hp<100,20);return +(100-D.P2.hp).toFixed(2)})()")
    chk(f"5P のダメージ {M['5P']['damage']}/420×100", abs(r - round(M['5P']['damage'] * 100 / 420)) <= 1, r)
    print('== 同じ入力で同じ結果')
    js = """(()=>{const S=__S,D=CF_DEBUG,P1=D.P1,P2=D.P2;S.setup(.8,'stand');S.cmd([2,3,6],'P');for(let i=0;i<60;i++)D.step();S.cmd([6,2,3],'K');for(let i=0;i<80;i++)D.step();return [P1.x,P1.state,P2.x,P2.hp,P2.state].map(v=>typeof v==='number'?v.toFixed(5):v).join(',')})()"""
    a1 = await E(js); a2 = await E(js); chk('2回とも同じ', a1 == a2, a1 + ' / ' + a2)
    print(f'結果: PASS {ok} / FAIL {ng}', 'エラー:', errs[:5] or 'なし')
    await b.close()
asyncio.run(main())
