# T（重撃）の芯を元ネタ準拠にした改修（2026-12-04）の確認。modes.py の open_mode と frames.py の道具（__F）を使う
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.async_api import async_playwright
import modes
# 技, ボタン, 方向, 発生, ヒット時, ガード時, ガードする相手
EXPECT = [('ジャブ（1）', 'P', '', 10, 8, 1, 'guard'), ('ストレート（2）', 'HP', '', 10, 7, 0, 'guard'), ('前蹴り（3）', 'LK', '', 13, 6, -3, 'guard'),
  ('上段回し蹴り（4）', 'K', '', 12, 5, -9, 'guard'), ('しゃがみジャブ（↓1）', 'P', 'd', 10, 6, -5, 'guard'), ('ローキック（↓4）', 'K', 'd', 12, -2, -13, 'cguard'),
  ('足払い（↓3）', 'LK', 'd', 16, 3, -15, 'cguard')]
JS = r"""(() => {
const D = CF_DEBUG, I = D.IN, F = window.__F;
const fw = () => D.P1.facing > 0 ? 'r' : 'l', bk = () => D.P1.facing > 0 ? 'l' : 'r';
const name = () => D.P1.state === 'attack' && D.P1.atk ? D.P1.atk.def.name : '';
window.__T = {
  // ↘＋ボタン
  df(btn, dummy) { F.setup(.6, dummy); I.touch.d = 1; I.touch[fw()] = 1; I.buf[btn] = 8; let n = '', st = 0;
    for (let i = 0; i < 60; i++) { D.step(); if (i === 1) F.clear(); n = n || name(); if (D.P2.state !== 'idle' && !st) { st = i + 1; break; } } F.clear(); return { n, st, p2: D.P2.state, air: D.P2.y > .05 }; },
  // しゃがみ→↓を離した直後にボタン（立ち途中）
  ws(btn, gap) { F.setup(.6, 'stand'); I.touch.d = 1; for (let i = 0; i < 10; i++) D.step(); I.touch.d = 0; I.touch.hold = {}; for (let i = 0; i < gap; i++) D.step(); I.buf[btn] = 8;
    let n = '', air = false; for (let i = 0; i < 40; i++) { D.step(); n = n || name(); if (D.P2.y > .1) air = true; } F.clear(); return { n, air }; },
  // 1,2：当てる・ガードさせる
  str(dummy) { F.setup(.6, dummy); I.buf.P = 8; const n = []; let mc = 0, blk = 0, prev = '';
    for (let i = 0; i < 60; i++) { D.step(); if (i === 0) F.clear(); if (i === 12) I.buf.HP = 8; const m = name(); if (m && n[n.length - 1] !== m) n.push(m); mc = Math.max(mc, D.P2.combo); if (D.P2.state === 'block' && prev !== 'block') blk++; prev = D.P2.state; }
    F.clear(); return { n, mc, blk }; },
  // 2P の技を 1P が何も入れずに受ける（立っているだけでガード）。d＝1P がしゃがむ
  recv(key, d) { F.setup(.6, 'stand'); const P1 = D.P1, P2 = D.P2, NM = P1.normals(); if (d) I.touch.d = 1; for (let i = 0; i < 4; i++) D.step(); P2.facing = -P1.facing; P2.startAtk(NM[key]);
    let r = 'miss'; for (let i = 0; i < 50; i++) { D.step(); if (P1.state === 'block') { r = 'block'; break; } if (P1.state === 'hit' || P1.state === 'down') { r = 'hit'; break; } } F.clear(); return r; },
  // 2P の投げ（kind 1＝左投げ 2＝右投げ）を 1P が btn で抜けられるか。d＝しゃがんで待つ
  thr(kind, btns, d) { F.setup(.5, 'stand'); const P1 = D.P1, P2 = D.P2; if (d) I.touch.d = 1; for (let i = 0; i < 4; i++) D.step(); P2.facing = -P1.facing; P2.startThrow(false, kind);
    let grabbed = false, out = ''; for (let i = 0; i < 80; i++) { D.step(); if (P1.state === 'thrown' && !grabbed) { grabbed = true; for (let j = 0; j < 4; j++) D.step(); for (const b of btns) window.__press(I, b); }
      if (grabbed && P1.state !== 'thrown') { out = P1.state; break; } } F.clear(); return { grabbed, out }; },
  // カウンターヒット：2P が key を出した瞬間に 1P が btn
  ch(key, btn) { F.setup(.6, 'stand'); const P1 = D.P1, P2 = D.P2, NM = P1.normals(); P2.facing = -P1.facing; P2.startAtk(NM[key]); I.buf[btn] = 8;
    let st = '', dmg = 0; for (let i = 0; i < 40; i++) { D.step(); if (i === 0) F.clear(); if (P2.state === 'hit' || P2.state === 'down') { st = st || P2.state; dmg = 100 - P2.hp; } } F.clear(); return { st, dmg: +dmg.toFixed(2), last: D.game.lastHit && D.game.lastHit.dmg }; },
  back() { F.setup(1.2, 'stand'); const x0 = D.P1.x; I.touch[bk()] = 1; D.step(); I.touch[bk()] = 0; I.touch.hold = {}; D.step(); D.step(); I.touch[bk()] = 1; D.step(); const s = D.P1.state; I.touch[bk()] = 0; I.touch.hold = {};
    for (let i = 0; i < 30; i++) D.step(); F.clear(); return { s, moved: +Math.abs(D.P1.x - x0).toFixed(2) }; },
};
})()"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=modes.CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader']); errs = []
    ok = ng = 0
    def chk(label, cond, info=''):
      nonlocal ok, ng
      if cond: ok += 1
      else: ng += 1
      print(('PASS ' if cond else 'FAIL ') + label + (' ' + str(info) if info else ''), flush=True)
    pg = await modes.open_mode(b, 'T', errs, legacy_t=True); await pg.evaluate(JS)
    print('== 技表（発生・ヒット時・ガード時）')
    for nm, btn, d, st, hit, blk, gd in EXPECT:
      r = await pg.evaluate("([b,d])=>__F.measure(b,d,.6,'stand')", [btn, d]); chk(f'{nm} 発生{st}・ヒット{hit:+d}', r['name'] == nm and r['startup'] == st and r['adv'] == hit and r['res'] == 'hit', r)
      r = await pg.evaluate("([b,d,g])=>__F.measure(b,d,.6,g)", [btn, d, gd]); chk(f'{nm} ガード{blk:+d}', r['adv'] == blk and r['res'] == 'block', r)
    r = await pg.evaluate("__T.df('P','stand')"); chk('↘1 → ミドルパンチ・発生13', r['n'] == 'ミドルパンチ（↘1）' and r['st'] == 13, r)
    r = await pg.evaluate("__T.df('HP','stand')"); chk('↘2 → アッパー・浮かせ', r['n'] == 'アッパー（↘2・浮かせ）', r)
    print('== 立ち途中')
    r = await pg.evaluate("__T.ws('HP',2)"); chk('しゃがみから↓を離して2 → 立ち途中アッパー（浮く）', r['n'].startswith('立ち途中アッパー') and r['air'], r)
    r = await pg.evaluate("__T.ws('LK',2)"); chk('立ち途中3 → 立ち途中キック', r['n'].startswith('立ち途中キック'), r)
    r = await pg.evaluate("__T.ws('HP',20)"); chk('離して時間がたつと ふつうのストレート', r['n'] == 'ストレート（2）', r)
    print('== 1,2（連携）')
    r = await pg.evaluate("__T.str('stand')"); chk('1,2 が当たって2HIT', r['n'] == ['ジャブ（1）', '1,2（2発目）'] and r['mc'] >= 2, r)
    r = await pg.evaluate("__T.str('guard')"); chk('1,2 はガードされても2発目が出る', r['n'] == ['ジャブ（1）', '1,2（2発目）'], r)
    print('== ガード（立っているだけ）・しゃがみ・特殊中段')
    for key, d, want, lab in [('fkick', 0, 'block', '中段を何もせずにガード'), ('jab', 0, 'block', '上段を何もせずにガード'), ('d4', 0, 'hit', '下段は立ちガードできない'),
                              ('d4', 1, 'block', '下段は↓だけでガード'), ('jab', 1, 'miss', '上段はしゃがみですかる'), ('fkick', 1, 'hit', '中段はしゃがみガードできない'), ('cpunch', 0, 'block', '特殊中段は立ちでガード'), ('cpunch', 1, 'block', '特殊中段はしゃがみでもガード')]:
      r = await pg.evaluate("([k,d])=>__T.recv(k,d)", [key, d]); chk(lab, r == want, r)
    print('== 確定反撃（10F）')
    for key, d, want, lab in [('d4', '', True, 'ローキック（-13）をガード→ジャブが確定'), ('hkick', '', False, '上段回し蹴り（-9）はジャブが間に合わない'), ('df2', '', True, 'アッパー（-13）をガード→ジャブが確定')]:
      r = await pg.evaluate("([k])=>__F.punish(k,'','P','',.6)", [key]); chk(lab, r == want, r)
    print('== 投げ（1＋3／2＋4）・投げ抜け')
    r = await pg.evaluate("__T.thr(1,['P'],0)"); chk('左投げは1で抜ける', r['grabbed'] and r['out'] == 'block', r)
    r = await pg.evaluate("__T.thr(1,['HP'],0)"); chk('左投げは2では抜けない', r['grabbed'] and r['out'] == 'down', r)
    r = await pg.evaluate("__T.thr(2,['HP'],0)"); chk('右投げは2で抜ける', r['grabbed'] and r['out'] == 'block', r)
    r = await pg.evaluate("__T.thr(2,['P','HP'],0)"); chk('1＋2 ならどちらでも抜ける', r['grabbed'] and r['out'] == 'block', r)
    r = await pg.evaluate("__T.thr(1,[],1)"); chk('しゃがむと投げをかわせる', not r['grabbed'], r)
    print('== カウンターヒット・バックダッシュ')
    r = await pg.evaluate("__T.ch('hkick','P')"); chk('出だしにジャブ → カウンター（ダメージ1.2倍）', r['st'] == 'hit' and r['last'] == 4, r)
    r = await pg.evaluate("__T.ch('fkick','K')"); chk('上段回し蹴りのカウンターヒットはダウン', r['st'] == 'down', r)
    r = await pg.evaluate("__T.back()"); chk('←← でバックダッシュ', r['s'] == 'sback' and r['moved'] > .5, r)
    print(f'結果: PASS {ok} / FAIL {ng}', 'エラー:', errs[:5] or 'なし'); await b.close()
asyncio.run(main())
