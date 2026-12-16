# とんとんダンジョンぷらす — 引き継ぎメモ

## 独立した作品になった（2026-12-14）— まずここを読む

もとの「とんとん格ゲー T（重撃）」。**ダンジョン（見下ろし）がメイン**。格闘（T の対戦）と「ガチとんとん」（一人称で殴り合う。コード上の名前は fps・`fps/`）は**おまけ**。タイトルの一番上がダンジョン、その下に「おまけ」として並べた。 利用者の方針：「3本はこれから独自進化をしていく」。ゲームのリポジトリ（`20261111-game/tonton-dungeon/`）へ移し、サイトの「ゲーム」カテゴリに出している（台帳の id は前のまま）。

- 公開URL：`https://dizz4izabella4-droid.github.io/20261111-game/tonton-dungeon/`
- **この作品のフォルダの外は読まない・直さない**。ほかの2本（`tonton-fight/`・`tonton-dungeon/`・`tonton-belt/` のうちこの作品以外）とはコードも素材も別。下の古い記録にある「直さない（共有・凍結）」の決まりは、この作品の中の `assets/`・`tex/` には当てはまらない。
- **素材は作品の中**：`assets/`（効果音・エフェクトの絵・BGM・見本の体・見本の技・実況の声）と `tex/` は、移したときに3本それぞれへ複製した。ほかの2本と共有していないので、この作品の中で自由に直してよい。効果音・声を作り直す道具も `_src/make_se.py`・`_src/make_voice.py`（出力はこの作品の `assets/`）。
- **ブラウザの保存はまだ3本で共通**：キャラ（IndexedDB `crimeFight`、localStorage `crimeFight.pick.*`・`crimeFight.face.*`）、ランキング・設定（`crimeFight.ranking` など）。キャラの名前は変えない（作ったキャラが3本で使えるように）。この作品だけの保存にしたいときは新しい名前（`tontonDungeon.<項目>`）を使い、古い名前は消さない。
- 旧URL（`20261111-lab/crime-fight/…`）は、-lab に置いた転送ページでここへ送っている。
- 分ける前の記録：`docs/HANDOFF-before-split.md`・`docs/DESIGN.md`（-lab の crime-fight/ にあったもの）。
- 確認のしかた：下の「組み立てと確認」のパスは、リポジトリ（20261111-game）直下から `tonton-dungeon/...`。ブラウザのテストは `python3 -m http.server 8765` をリポジトリ直下で立てる。

以下は独立する前の記録。

# とんとん格ゲー T（重撃）— 引き継ぎメモ

2026-12-05 に `crime-fight/` から分けた3本のうちの1本。**格闘ゲーム（T の対戦）が基本で、ダンジョン（見下ろし）はそこから派生した遊び方**。面白くするための独自進化はしてよい（ほかの2本に合わせる必要はない）。

- 公開URL：`tonton-dungeon/`（ダンジョンに直接入る：`tonton-dungeon/?mode=diablo`、`&p=2`・`&seed=数字`）
- 台帳の id：`crime-fight-t`
- 分ける前の記録（2026-12-04 まで）：`docs/HANDOFF-before-split.md`・`docs/DESIGN.md`。ダンジョンは `diablo/DESIGN.md`。分けた時点の中身はここに書いてあるとおり。以後はこの作品のメモを正にする

## 担当の範囲（ここだけ直す）

| 直してよい | 中身 |
|---|---|
| `tonton-dungeon/_src/` | 戦う仕組み（fighter.js・game.js ほか）、タイトル（head.html・screens.js・arcade.js）。組み立てると `tonton-dungeon/index.html` |
| `tonton-dungeon/diablo/` | ダンジョン一式（data・common・method・view・lib・assets・tests） |
| `tonton-dungeon/manual.html` | この作品の説明書。遊び方・数値を変えたら同じコミットで直し、更新履歴の先頭に1行足す |
| `tonton-dungeon/HANDOFF.md` | このメモ |

**直さない（共有・凍結）**：`tonton-dungeon/assets/`・`tonton-dungeon/tex/`（素材）、`crime-fight/_src/`・`crime-fight/index.html`（入口）、`crime-fight/s/`・`crime-fight/g/`（ほかの2本。G のベルトも含む）、`data/works.json`、`monster-smith/`（読むだけ）。必要なら改修報告の「残っている問題」に書いて、push できる担当に頼む。

## 分けたときの形

- 戦い方は T に固定（`screens.js` で `MODE = 'T'`）。戦い方の選択欄（`#secModes`）は CSS で隠している。テストが G の切り替えに使うので、ボタンと S・G の処理は**まだ中に残っている**。要らなければこの作品の中で消してよい（消したら `_src/tests/` も合わせる）
- **ベルトの部品はもう借りていない**：分ける前はベルトのフォルダから4つ読んでいた。今は複製した `diablo/lib/`（`belt-tuning.js`・`rng.js`・`sound.js`・`shards.js`）とガラスの音 `diablo/assets/snd/` を読む。中の名前（`window.BELT`・`BELT.rnd`・`BELT.sound`・`BELT.shards`）は分けたときのまま。この作品の中なら名前を変えてもよい
- 素材は1つ上を読む：`assets/`（効果音・エフェクトの絵・BGM・見本の体・見本の技）、`tex/`。モンスターの見た目は `../../monster-smith/monster-core.js`（読むだけ）
- キャラは入口と共通：IndexedDB `crimeFight`、localStorage `crimeFight.pick.*`・`crimeFight.face.*`。**この名前は変えない**（入口・ほかの2本と共有）
- ランキング・設定（`crimeFight.ranking`・`crimeFight.crt` など）も今は3本で同じ名前。この作品だけのものにしたいときは、新しい名前 `crimeFightT.<項目>` を使う（古い名前は消さない）
- `index.html` には基本設計ブロック（IZ-GAME-BASE）が入っている。組み立て直しても引き継がれる

## 組み立てと確認

```
python3 tonton-dungeon/_src/build.py          # tonton-dungeon/index.html を作る
# リポジトリ直下で python3 -m http.server 8765 を立ててから（THREE_DIR は three r128 の node_modules/three/）
THREE_DIR=... python3 tonton-dungeon/_src/tests/tsys.py    # 対戦の T（分けた時点で PASS 40）
THREE_DIR=... python3 tonton-dungeon/_src/tests/modes.py   # G と T の入力（PASS 24）
THREE_DIR=... THREE160_DIR=...(three 0.160) node tonton-dungeon/diablo/tests/check.js   # ダンジョン（PASS 81）
```
- `_src/tests/` のほかのテストは分ける前からの物。動かない物があるのは分ける前から（`docs/HANDOFF-before-split.md` の「基本の攻防の改良」）

## 対戦用の見本キャラ（2026-12-05）

`_src/src/t-sample.js` で見本キャラの対戦・トレーニング用の技を定義する。取り込みキャラとダンジョンは従来の技を使う。見本の立ち・しゃがみ・立ち途中の打撃、連係と踏み込み技は公開技表の発生、持続、硬直、段、硬直差を参照。リーチと押し戻しは本作のフィールドに合わせる。ヒット時・ガード時の硬直短縮がある技は空振りの全体フレームと分けて扱う。

[参照した技表](https://wavu.wiki/w/index.php?title=Jin_movelist&oldid=62015)

```
THREE_DIR=... node tonton-dungeon/_src/tests/t-sample.cjs
```

このテストは実際の入力処理・フレーム進行・当たり処理を Node.js で実行する。ブラウザ描画はテストに含まない。


## 横移動と差し返し（2026-12-05）

対戦とトレーニングで奥・手前にステップできる。攻撃は入力時の軸を保持し、追尾技は攻撃中に相手を向く。ステップは無敵ではなく、攻撃の軸と食らい判定の距離で判定する。フレームと移動量は `t-axis.js` の本作向け調整値。相手の空振りに硬直中に当てると差し返しと表示する。


## ゲーム映像が消える不具合（2026-12-05）

- `screens.js`：自動画質調整（`perfTick`）を描画前に実行する。`PIX.setLevel` はキャンバスをリサイズして既存の映像を消すため、描画後に呼ぶとそのフレームが真っ黒になっていた。外部モードへ描画を任せる分岐も同じ順序にした。
- 対面表示の `resizeFace`：縦横比を求める前に高さを既存の下限 80px に収める。高さ 451px 未満の画面では計算が負になり、縮小処理を通らず、レンダーターゲットが負またはゼロの高さになっていた。
- 同じ原因を持つ S・G・T の3本へ適用。入口・共有素材・キャラ保存・技の数値は変更していない。
- 回帰テスト：`crime-fight/tests/render.cjs`。ヘッドレス Chrome・WebKit の実際の WebGL 出力を読み、画質の上下・外部モードへの描画委譲・対面表示の縦横切り替えを確認（各ブラウザとも3本合計 PASS 42 / FAIL 0）。修正前の公開版では同じテストが FAIL 33。外部モードの確認は描画用の代役を使い、ベルト・ダンジョン本体の進行をテストするものではない。実機 Safari・iPhone・Android は未確認。

```
THREE_DIR=... PLAYWRIGHT_MODULE=... CHROME=... node crime-fight/tests/render.cjs
```

`PLAYWRIGHT_MODULE` は Playwright のモジュールパス（通常の `node_modules` に入っていれば省略可）、`CHROME` は Chrome の実行ファイル（Mac の標準位置なら省略可）。サーバーはテストが自動で起動する。

Safari と同系統の WebKit で確認するときは `CF_BROWSER=webkit` を付ける（Playwright の WebKit がインストールされている環境）。


## 16. 1人プレイの操作スペース（2026-12-07）

- 対戦 T：縦画面のタッチ操作で、4つの攻撃ボタンを押し分けやすい間隔に広げ、投げ・必殺・奥／手前移動を上段に均等配置。起死回生ボタンは使えるときに中央へ出す。狭い画面では個別に縮小。
- ダンジョン：1人用の操作欄を少し高く取り、移動パッドと攻撃ボタンの間隔・攻撃ボタンの大きさを拡張。2人協力の上下分割レイアウトは対象外。
- この更新では技データ・戦闘数値・セーブ名は変更していない。鉄拳要素（横移動、差し返し、ヒート、カウンター、壁やられ、スクリュー、10連、雷神拳、パワークラッシュ）は既存実装を維持。
- 確認：生成済み T ページの JavaScript 構文解析。実機タッチ操作と `diablo/tests/check.js` は未実行。

## 17. ダンジョンの効果音（2026-12-07）

- `diablo/lib/sound.js` に `BELT.sound.dg(e, pan)` を追加。sim が出す出来事（level・perk・pick・bag（`it.rar` で音が増える）・equip・stairs・descend・floor・arena／wave・cleared・heatReady・unite・hurt・down・revive・over・bossKO など41種）を、合成音（ファイルなし）で鳴らす。同時発音の上限（`voiceMax`）と優先度は既存の `slot()` に従う。
- `diablo/view/render.js` の `onEvent` の末尾で呼ぶ。もとから `C.sfx`・ガラス・木箱の音がある出来事（打撃・壁・crack・break・counter など）には足していない。音を変えたいときは `dg` の `case` を直す。
- 確認：構文解析と、仮の AudioContext で全41種を鳴らしてエラーなし。実機の聞こえ方（音量・うるささ）と `diablo/tests/check.js` は未確認。

## 18. ダンジョンの簡単なエフェクト（2026-12-07）

- `diablo/view/render.js` に `dgFx(e)` を追加し、`onEvent` の中（音の `dg` の直前）で呼ぶ。既存の絵（`shock_ring`・`ko_star`・`ink_green`・`ink_cyan`・`heat_flame`・`dust`）と `BELT.shards.spark` だけを使い、新しい素材は足していない。進行（sim）には触れていない。
- 付く出来事：level・pick／share・equip・bag／spare（`it.rar` で色と輪）・stairs・wave／cleared／arenaOK（生きているプレイヤーの中心）・heatReady・revive・down・second。もとから絵がある出来事（打撃・壁・heatBurst など）には足していない。
- 確認：構文解析のみ。ブラウザでの表示と `diablo/tests/check.js` は未確認。

## 19. 壁が動いて見える現象（2026-12-07）

- 原因（と考えたもの）：`diablo/view/render.js` の `cutaway()`（手前の壁を低くする切り抜き）が、プレイヤーが別のマスに入るたびに、壁の高さ（1 ⇔ 0.12）を**1フレームで切り替えていた**。歩くたびに壁がパッと上下する。
- 直し方：①プレイヤーのいるマスは、境目を0.3マス越えるまで変えない（境目での行き来で切り替わらない）。②壁ごとの高さを `wallCur` に持ち、目標 `wallTgt` へ約0.15秒で近づける（階を作り直した直後だけ一瞬で合わせる）。動いている間だけ行列を更新する。`cutaway(dt)` の引数に `dt` を足した。
- 切り抜きの範囲（横±7マス・手前6マス）と高さ（0.12）は変えていない。壁の当たり判定は sim 側なので影響なし。
- 確認：構文解析と、仮の部品で切り替え・境目・なめらかな変化の動きを確認。ブラウザでの見た目と `diablo/tests/check.js` は未確認。ほかの「壁が動く」（たとえば対戦の壁やられ・カメラ）が原因だった場合は、再現のしかたを教えてほしい。

## 20. 宝箱の見た目（2026-12-07）

- `diablo/view/render.js` の `propMesh()` の、ガラスケース以外（`kind: 'crate'`、マップの `c`）の見た目を、ただの木の立方体から宝箱に作り直した：木の胴・半円柱のふた（色を少し明るく）・継ぎ目と鉄の帯・足もとの鉄の枠・金の鋲4つ・金の錠前と鍵穴。正面は +z（見下ろしのカメラ側）。箱ごとに ±0.15 rad ほど向きをずらす（`p.id` から決める）。
- 大きさは幅.7・高さ約.57で、今までの箱（.7の立方体）とほぼ同じ。当たり判定・壊れ方・落とすもの（`drops.js` の `chest`）・壊れたときの木の破片は変えていない。素材は既存の `tex/wood.jpg` と色だけ（新しい画像なし）。
- 確認：three r128 でこのモデルだけを描いて見た目を確認（ヘッドレス Chromium、エラーなし）。ゲームの中での見え方（照明・切り抜きの壁との重なり）と `diablo/tests/check.js` は未確認。

## 21. 3Dモデル（実験室「オブジェクト生成」で作成。2026-12-07）

- 作った場所：実験室の `procedural/`（オブジェクト生成アプリ）を、ヘッドレス Chromium から動かして GLB に書き出した。置き場所は `diablo/assets/models/`。
  - `stairs.glb`（約1.5MB）：テンプレート「直線階段」（段数6・幅1.6・段の高さ0.12・奥行き0.32）に、サンプル素材「cracked-stone」を「全体に貼る」。
  - `barrel.glb`（約7KB）：テンプレート「樽」の初期値（種1）。素材なし。
  - `lantern.glb`（約21KB）：テンプレート「ランタン」の初期値（種1）。素材なし。
  - 作り直すときは、アプリで同じテンプレートと値を選び、「GLB書き出し」で上書きする。
- 組み込み：`diablo/view/render.js` の `model(name)`（GLB を読む。1回だけ・読めなければ `null`）、`fitModel(src, 幅, 向き)`（幅をそろえ、足もとを y=0・中心を原点にする）、`lamb(o)`（材質を Lambert に置き換える）。読めなければ**今までの形のまま**（階段は平たい四角、箱は宝箱）。
  - 階段：平たい四角と差し替え（光の輪は大きくして残す）。両わきにランタン。
  - 樽：`crate` の `id % 3 === 1` だけ宝箱の代わりに樽（読み込みが終わったら入れ替わる）。見た目だけで、当たり・壊れ方・出るものは同じ。
- 注意：このゲームの照明は、木のテクスチャで暗くなる前提で明るい。GLB の材質（Standard）のままだと白飛びするので、`lamb()` で Lambert にし、**絵のない部分は色を2割に落とす**（`multiplyScalar(.2)`）。モデルを足すときも `model()` を通せば同じ扱いになる。
- 確認：ヘッドレス Chromium でダンジョンを起動し（`?mode=diablo&seed=7`、three r128）、階段・ランタン・樽・宝箱が出ることを画面で確認。`diablo/tests/check.js` は未確認（`?mode=diablo` の起動は確認済み）。
- 今回は作っていないもの：回復・装備・手がかりなどの拾う物（アプリのテンプレートに合うものがなかった）、柱（壁と同じ当たりなので見た目だけ変えると紛らわしい）。必要なら次に。

## 22. 拾う物の形（2026-12-08）

- `diablo/view/render.js` の `itemMesh()` の、回復（ドーナツ・救急箱）と装備の靴・上着・お守りを、小さな部品の組み合わせで作り直した（部品の足し方は `mk(g, 形, 色, x, y, z, 回転)`）。足もとの輪・光の柱（`lootDeco`）、メリケンサック、手がかりの紙は今までどおり。拾い方・効果・当たりは変えていない。
- これらは「オブジェクト生成」アプリのテンプレートに合うもの（靴・上着・薬など）がなかったため、アプリではなくコードで作っている。アプリで作りたくなったら「回転体(Lathe)」などを試す余地がある。
- 樽（GLB）の絵のない部分の色を、さらに少し暗くした（`lamb()` の `multiplyScalar(.14)`）。
- 確認：拾う物だけを大きく並べた確認用の画面で形を確認。`diablo/tests/check.js` は 80 通過・1 失敗。失敗は「モンスターの巣の見た目に差し替わる」で、この環境から three r160（CDN）が取れないためで、変更前の状態でも同じ結果（変更による悪化なし）。


## 23. 拳（一人称。2026-12-14）

- 何か：T の**対戦**を、自分の目の高さから戦う遊び方。ダンジョンと同じく、この作品の中の別の遊び方として分けた。タイトルの「拳」→「1人」（CPU と1対1）／「2人対戦」（対戦台方式＝1台を上下に分け、それぞれが自分の目で見る）。URL：`?mode=fps`（2人は `&p=2`）
- **戦う仕組みはコピーしていない**：技・フレーム・当たり・CPU・ラウンド・HUD は T の対戦そのもの。T の対戦を直せば拳も変わる。`fps/main.js`（選んだときだけ読み込む）が差し込むのは次の4つだけ：
  1. カメラ：自分の頭の骨の位置から、体の向き（相手の方）を見る。固定（自分では回さない）。調整値は `CF_FPS.TUNE`（`back`・`up`・`pitch`・`hfov`・`near`・`follow`）
  2. 描画：`PIX.render` を差し替え、自分の頭の骨を縮めて描かない（手足は映る）。2人のときは上下それぞれをその人の目で描く（2回描く。2P 側は180度回すだけで鏡にしない）。判定の箱（`#boxCv`）は出さない
  3. 方向の読み替え（`INPUT_HOOK`）：↑前・↓後ろ・←→横移動（押し続けると繰り返す＝回り込み）。ジャンプ・しゃがみは画面の「奥」「手前」ボタンを付け替えて使う（キーは E・Q）。対面の 2P 側の左右反転は戻す
  4. ガードなし（`NO_GUARD`）：`landHit` の `guarding` を切る。両者とも
- T 側に足したつなぎ目（拳が使っていないときは今までどおり）：`game.js` の `INPUT_HOOK`（`readHuman`・`readDirs` から呼ぶ）・`NO_GUARD`、`arcade.js` の `CF_CORE` に `P1`・`P2`・`press`・`INS`・`FACE_ON`・`VS2`・`FACE`・`setVs`・`setInputHook`・`setNoGuard`・`setCam`・`startMatch`、`loadFps`・`startFps`、`head.html` のタイトルのボタン（`data-go="fps"`・`#goFps`）と CSS。
- 1人・2人の切り替えは、入るときに 2人対戦の設定（`VS2`・`FACE`）を一時的に変え、タイトルに戻ったら元に戻す（保存はしない）。保存名は増やしていない。
- 確認：`_src/tests/fps.py`（ヘッドレス Chrome・ソフトウェア描画。読み替え・横移動・ジャンプ・しゃがみ・ガードなし・自分の頭・タイトルへ戻る・2人の対戦台）PASS 13 / FAIL 0。`tsys.py` PASS 40、`t-sample.cjs` 67 通過（変更なし）。実機の操作感・2人の描画の重さは未確認（ヘッドレスのソフトウェア描画で 2人 約23fps、1人 約36fps。参考値）

```
THREE_DIR=... python3 tonton-dungeon/_src/tests/fps.py [画像の出力先]
```

## 24. ガチとんとん（拳）の画質：人だけ細かく、背景は粗く（2026-12-16）

- 利用者「ガチとんとんのキャラクター解像度のみ上げて、背景はさらに下げていい」。`fps/main.js` だけを直した（T の対戦・ダンジョンの描き方は変えていない）。
- 1人分を2回に分けて描く：①背景＝2人の体と武器を隠して内部解像度の 1/`TUNE.bgDiv`（2）に描く ②人＝2人の体と武器（layer 3 に入れる。光も layer 3 に入れる）だけを内部解像度の `TUNE.charMul`（3＝仕上がりの画面と同じ）倍に、透明の上に描く ③板1枚で重ねる（走査線は背景だけ、四隅を暗くするのは全体）。顔写真の板は今までどおり最後に重ね、腕で隠れる判定には②の奥行きを使う（拳を抜けると `PIX.rt` の奥行きに戻す）。
- 人は常に背景より手前に出る（奥行きを比べない）。拳の場面は柱や柵の陰に入らないため。ヒットの火花などの演出は背景側（粗いまま）。
- 確認：`_src/tests/fps.py` PASS 13 / FAIL 0。画面を撮って前後を比べた。ヘッドレス（ソフトウェア描画）での参考値は 2人 約21→約15fps、1人 約47→約32fps と重くなった。実機の速さと見た目は未確認。重ければ `charMul` を 2 にする。
- 同日、視界を狭めた（利用者「相手の姿と自分の手足ぐらいが見えればよい」）：`TUNE.hfov` 94→66、`pitch` 14→16。間合い 1.0〜1.6m で相手の頭から足まで・自分の拳と蹴りが入ることを撮って確認（60 にすると自分の手足がほぼ切れる）。

## 25. ダンジョン：人だけ細かく、ほかは粗く（2026-12-16）

- 利用者「とんとんダンジョンも同様　キャラクターだけ解像度上げて　その他は下げていい」。`diablo/view/render.js` の `HI`・`hiDraw`・`hiCompose`・`render`、`main.js` の1人の描画を `C.PIX.render()` → `DIA.view.render()` に。2人（`renderSplit`）も同じ描き方。
- ①背景＝人（プレイヤー・敵・モンスター）を隠して内部解像度の 1/`HI.bgDiv`（2）に（奥行きも取る）②人＋もとから何より手前に出る演出（`depthTest: false` の火花・絵）＝layer 3 で仕上がりの画面の細かさに、透明の上に ③重ねるとき人の奥行きと背景の奥行きを比べ、壁の陰は隠す（背景の奥行きが粗いので `HI.eps` .25m 甘くする）。走査線は背景だけ。顔写真の板の隠れ判定は②の奥行き。抜けるとき `PIX.rt` の奥行きと layer を戻す。
- 確認：`diablo/tests/check.js` PASS 139 / FAIL 0、1人・2人の画面を撮影。実機の速さ・見た目は未確認。
