#!/usr/bin/env python3
"""クリア動画（clear.mp4）の確認。python3 final-stop/_test/clearmov.test.py
   逮捕（ARREST）→ 動画 → ARRESTED 画面 の流れ、音を出せないときの TAP TO PLAY、動画が読めないときの素通りを確かめる。
   「音を出せない」は play() を断る細工で再現する（iPhone 実機の Safari の代わりにはならない）。"""
import os, sys
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
URL = 'file://' + os.path.abspath(os.path.join(HERE, '..', 'index.html')) + '?debug=1&nomic=1'
bad = 0
def check(name, cond):
    global bad
    print(('PASS' if cond else 'FAIL') + ': ' + name)
    bad += 0 if cond else 1
def to_end(pg):
    pg.wait_for_selector('#dbgb', timeout=20000); pg.wait_for_timeout(800)
    pg.click('#dbgb'); pg.get_by_role('button', name='Arrest', exact=True).click()
    pg.wait_for_function("document.getElementById('clearmov').classList.contains('hide')===false || document.getElementById('end').classList.contains('hide')===false", timeout=15000)
state = "()=>({mov:!document.getElementById('clearmov').classList.contains('hide'),end:!document.getElementById('end').classList.contains('hide'),btn:!document.getElementById('clearplay').classList.contains('hide'),paused:document.getElementById('clearvid').paused,muted:document.getElementById('clearvid').muted,t:document.getElementById('clearvid').currentTime})"
with sync_playwright() as p:
    for label, args in (('自動再生できる', ['--autoplay-policy=no-user-gesture-required']), ('自動再生を止められる', ['--autoplay-policy=document-user-activation-required'])):
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'] + args)
        pg = b.new_page(viewport={'width': 390, 'height': 844}); errs = []
        if label == '自動再生を止められる':   # iPhone の Safari のように、タップの外での音つき再生を断る動きを再現する
            pg.add_init_script("window.__allow=false;const o=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){return window.__allow?o.call(this):Promise.reject(new DOMException('blocked','NotAllowedError'))}")
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL); to_end(pg); pg.wait_for_timeout(600); s = pg.evaluate(state)
        if label == '自動再生できる':
            check(label + '：動画が全画面で出て、ARRESTED はまだ出ない', s['mov'] and not s['end'])
            check(label + '：音ありで再生中', (not s['paused']) and (not s['muted']) and s['t'] > 0)
            pg.evaluate("()=>{const v=document.getElementById('clearvid');v.currentTime=v.duration-0.4}"); pg.wait_for_timeout(1500); s = pg.evaluate(state)
            check(label + '：終わったら ARRESTED 画面（REPLAY）に進む', (not s['mov']) and s['end'])
        else:
            check(label + '：音なしでは流さず、TAP TO PLAY で止まる', s['mov'] and s['paused'] and s['btn'] and not s['end'])
            pg.evaluate('window.__allow=true'); pg.click('#clearplay'); pg.wait_for_timeout(800); s = pg.evaluate(state)
            check(label + '：タップしたら音ありで再生', (not s['paused']) and (not s['muted']) and (not s['btn']))
            pg.evaluate("()=>{const v=document.getElementById('clearvid');v.currentTime=v.duration-0.4}"); pg.wait_for_timeout(1500); s = pg.evaluate(state)
            check(label + '：終わったら ARRESTED 画面に進む', (not s['mov']) and s['end'])
        pg.click('#end button'); pg.wait_for_timeout(500)
        check(label + '：REPLAY でタイトルへ戻り、動画は消える', pg.evaluate("document.getElementById('clearmov').classList.contains('hide')") and not pg.evaluate(state)['end'])
        check(label + '：エラーなし', not errs); b.close()
    # 動画が読めないときは素通り
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.route('**/clear.mp4', lambda r: r.abort())
    pg.goto(URL); to_end(pg); pg.wait_for_timeout(1200); s = pg.evaluate(state)
    check('動画が読めないとき：止まらず ARRESTED 画面へ', (not s['mov']) and s['end']); b.close()
    # 撮影用（?shot=END）では流さず、ARRESTED 画面をそのまま撮れる
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.goto(URL.replace('?debug=1&nomic=1', '?shot=END&t=0&debug=1')); pg.wait_for_function('window.__ready===true', timeout=20000); s = pg.evaluate(state)
    check('?shot=END では動画を流さず ARRESTED 画面を出す', (not s['mov']) and s['end']); b.close()
print('不一致 %d' % bad); sys.exit(1 if bad else 0)
