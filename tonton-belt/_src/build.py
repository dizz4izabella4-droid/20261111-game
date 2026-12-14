#!/usr/bin/env python3
"""crime-fight/index.html を src/ から組み立てる（1ファイル完結）。python3 build.py
組み立てたあと、リポジトリ直下で python3 tools/apply_game_base.py を実行して基本設計ブロックを入れる。"""
import os, re
D = os.path.dirname(os.path.abspath(__file__))
src = lambda n: open(os.path.join(D, 'src', n), encoding='utf-8').read()
JS = ['prelude.js', 'stage.js', 'glbtools.js', 'rig.js', 'fighter.js', 'sf.js', 'gg.js', 'sol.js', 'game.js', 'reads.js', 'screens.js', 'arcade.js']
import json
SD = json.load(open(os.path.join(D, 'data', 'sol_game.json'), encoding='utf-8'))  # ソルの資料（フレームデータ）。sol.js が SOL_DATA として読む
SOL = {k: SD[k] for k in ('versions', 'conventions', 'movement', 'moves', 'attack_level_defaults')}
body = 'const SOL_DATA = ' + json.dumps(SOL, ensure_ascii=False, separators=(',', ':')) + ';\n' + '\n'.join('/* ---- ' + n + ' ---- */\n' + src(n) for n in JS)
body = body.replace("if (typeof module !== 'undefined') module.exports", "if (false) module.exports")
html = src('head.html').replace('/*__SCRIPT__*/', "(function(){\n'use strict';\n" + body + "\n})();")
out = os.path.join(D, '..', 'index.html')
old = open(out, encoding='utf-8').read() if os.path.exists(out) else ''
m = re.search(r'<!--IZ-GAME-BASE:START-->.*?<!--IZ-GAME-BASE:END-->\n?', old, re.S)
if m: html = html.replace('</head>', m.group(0) + '</head>', 1)  # 既存の基本設計ブロックを引き継ぐ
open(out, 'w', encoding='utf-8').write(html)
print('index.html', len(html))
