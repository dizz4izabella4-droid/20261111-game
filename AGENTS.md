# このリポジトリについて（ゲーム）

「izのおもちゃ箱」のゲームカテゴリの作品置き場です。2026-12-05 に `dizz4izabella4-droid/20261111` から分けました。

- 公開URL：`https://dizz4izabella4-droid.github.io/20261111-game/<作品フォルダ>/`
- 作品一覧・BRAIN・ARCHIVE・作品台帳（`data/works.json`）・自動集計（`data/history.json`）は、ハブの `dizz4izabella4-droid/20261111` にあります。
  - **新作の登録や台帳の修正は、ハブの `data/works.json` を直す**（このリポジトリに台帳はありません）。作品には `"site": "20261111-game"` を書く。
  - 公開日・更新日は、ハブの GitHub Actions がこのリポジトリの履歴も合わせて自動集計します（1時間ごと）。
- 4つのサイトは同じドメインなので、ブラウザの保存データ（localStorage・IndexedDB）は全作品で共有です。保存名を作品ごとに分けるルールはそのまま守ってください。
- 作品の外を指すリンク（`../` や `../lab-3d/` など）は、このリポジトリの根に置いた転送ページがハブへ送ります。

---

以下はハブと共通の作業ルールです（ハブの AGENTS.md の写し。2026-12-05 時点）。

# このリポジトリで作業するAIへ（最初に読む）

自作Webゲーム・ツール集です。作業を始める前に、このファイルを最後まで読んでください。

## 1. 作業の前に

- 改修する作品のフォルダに `HANDOFF.md` があれば、先にそれを読む。コード全体を読み直す前に、そこに書かれた「改修してよい範囲」「つなぎ目」「凍結しているファイル」を守る。
  - ３Dキャラクター制作（頭・体・合体）：`chara-studio/HANDOFF.md`
- `data/history.json` は自動集計なので**手で編集しない**（push後に GitHub Actions が更新する）。
- 頼まれていないファイルは変えない。整形だけの変更もしない（差分が読めなくなるため）。

## 1.5 利用者への声かけ（利用者が手順を覚えていなくても回るように）

利用者は複数のAIに依頼を振り分けていて、手順を毎回は覚えていません。次の声かけは**AIの側から必ず行ってください**。

- **作業の前**：依頼に「作品（フォルダ）」と「やること」がはっきりしなければ、作業に入る前に1回だけまとめて聞く。あわせて「この作品を、ほかのAIでも同時に作業していませんか」と一言たずねる（同時に直すと競合するため）。
- **納品の最後**：毎回、次の案内を短く添える。
  - push できない場合：「このzipを、push できる担当（Claude）にそのまま渡してください。中身の展開や並べ替えは不要です。」
  - push できる場合：「公開してよければ『公開』と送ってください。」（公開済みなら、公開した旨とコミットを書く）
- **受け取る側（push できる担当）**：渡されたzipの `改修報告.md` の基準コミットと、いまの `main` を比べ、その間に同じファイルを触ったコミットがあれば、反映する前に利用者に知らせる。

## 2. 守ること（全作品共通）

### 統合済み・凍結の作品は直さない
- `data/works.json` で `"status": "merged"` の作品は、ほかの作品に統合済み。**原則として直さない**。
- 例外は、統合版の部品として今も使われているもの。統合版の `HANDOFF.md` に「更新する部品」として書かれている（例：３Dキャラクター制作の `head-studio/`・`spare-body/`・`parts-studio/`）。
- 迷ったら直さずに、改修報告の「残っている問題」に書いて確認を求める。

### 共有部品の形を変えない
ほかの作品からも読み込まれているファイルは、関数名・引数・戻り値の形を変えない。変える必要があれば、使っている側も一緒に直し、改修報告の「凍結・共有部品への変更」に書く。主なもの：
- `common/`（サイト全体の部品）、`shared/`
- `hair-studio/anime-gen.js`、`elena-head/hairgen.js`、`elena-head/pasteface.js`、`elena-head/prompt.txt`、`elena-head/faces/`（３Dキャラクター制作の「頭」が使用）
- 一覧にないファイルでも、`grep -rn "<ファイル名>" --include=*.html --include=*.js .` でほかのフォルダから参照されていれば共有部品として扱う。

### ブラウザに保存する名前は作品ごとに分ける
全作品が同じサイト（同じオリジン）で動くので、`localStorage`・`IndexedDB` の名前がかぶると別作品のデータを上書きする。新しく保存するときは **`<作品のid>.<項目>`**（例：`headStudio.keep`、`chara-studio` の IndexedDB は `charaStudio`）の形にする。既存の名前は変えない（利用者の保存データが消えるため）。

### 画面の見た目を直すときは shotcheck（任意）
- 3D作品の見た目を直すときは `shotcheck/`（`shotcheck/README.md`）で固定視点を撮れる。ゲームに `?shot=1` 用のフックを入れた作品だけが対象。
- 画像を何枚も読むとコストがかさむので、`--only` で視点を絞り、まず `diff` の数字を見て、動いた視点の画像だけ読む。
- 報告には `sheet.png` を添えてよい。「良くなった」と言い切らず、判断は利用者に任せる。

### 大きいファイルは事前に相談
- 1ファイル **25MB を超えそう**なら、作る前に相談する（GitHub の上限は100MB。表示も重くなる）。
- 画像は使う大きさまで縮小、3Dモデルは不要な頂点・テクスチャを減らしてから入れる。
- Git LFS は使えない。

### 確認は「何で確かめたか」を正直に書く
- 実機・実ブラウザで触っていないものは「未確認」と書く。ヘッドレスブラウザやテストだけで確かめた場合はそう書く。
- 作品に確認用スクリプト（`<作品>/tests/`）があれば、公開前に走らせて結果を報告する。

### 新作の登録
- 作品フォルダを作り、`data/works.json` の `works` に1件足す（項目の意味は `docs/site-guide.md`）。
- 公開日・更新日は自動集計なので書かない。
- 既存の作品を別の作品にまとめたら、元の作品を `"status": "merged"`・`"updateBadge": false` にし、統合先の `historyPaths` に元のフォルダを足す。

### 素材（音・画像・3Dモデル）を納品するとき
- 置き場所は、使う作品のフォルダの中（例：`<作品>/assets/`、`<作品>/voice/`）。サイト全体で使うものだけ `assets/`。
- ファイル名は英数字・ハイフン・アンダーバーで、中身が分かる名前にする（日本語名は使わない）。
- 形式・大きさ・条件は、その作品の `HANDOFF.md` に従う。書かれていなければ、改修報告に「形式・大きさ・作った道具」を書く。
- 生成AIで作った素材は、改修報告に生成元（道具の名前）を書く。

## 3. push できない環境での納品のしかた（重要）

あなたが `git push` できない場合、成果物は利用者がダウンロードして、push できる別の担当に渡します。そのため**次の形で1つの zip にまとめて**出力してください。ファイル全体を会話に貼り出す必要はありません。

### zip の名前

```
<作品フォルダ名>_<YYYYMMDD>_<短い説明>.zip
```

例：`head-studio_20261201_髪色プリセット追加.zip`

### zip の中身

```
改修報告.md                      ← zip の一番上に置く（下のひな形）
changes.patch                   ← 作れる環境なら（git diff の出力）
files/                          ← 追加・変更したファイルだけ
  head-studio/index.html        ← リポジトリ直下からのパスのまま
  elena-head/faces/new.glb
```

- `files/` には**追加・変更したファイルだけ**を、リポジトリ直下からの相対パスのまま入れる。変更していないファイル、`node_modules/`、キャッシュ、テストの出力は入れない。
- 削除したファイルは zip に入れず、改修報告の「削除」に書く。
- `changes.patch` は、pull した時点のコミットからの差分（`git diff <基準コミット> > changes.patch`。新規ファイルは事前に `git add -N` するか `git diff --cached`）。作れなければ省略してよい。
- Vite でビルドする作品（`spare-body/`・`parts-studio/` など `_src/` があるもの）は、`_src/` の変更と、ビルド結果（作品フォルダ直下の `index.html` と `assets/` の新しいファイル）の両方を入れる。古い `assets/` のファイル名は改修報告の「削除」に書く。

### 改修報告.md のひな形

```
【改修報告】
- 基準コミット: <pull した時点の main のハッシュ>（git rev-parse HEAD）
- 作品・タブ: <例：３Dキャラクター制作 / 頭>
- 追加・変更: <パス>（1行で何をしたか）
- 削除: <パス> / なし
- つなぎ目の変更: なし / あり（HANDOFF.md のどの項目を、どう変えたか）
- 凍結・共有部品への変更: なし / あり（理由）
- 確認: <何で確かめたか。例：smoke.py PASS 7 / FAIL 0、または単体でブラウザ確認のみ>
- 残っている問題・未確認: <あれば>
- 依頼者への説明: <利用者向けに2〜3行で>
```

基準コミットは必ず書いてください。受け取った側は、その時点からほかの変更が入っていないか（競合）をこれで確かめます。

## 4. push できる環境の場合

- 上の「改修報告」の内容をコミットメッセージか返答に書き、`main` に push する。
- push が拒否されたら（自動集計のコミットが先に入ることがある）、`git pull --rebase` してから push し直す。
- 公開（push）は利用者が「公開」と言ってから。

## 利用条件 / Rights and reuse

[RIGHTS.md](RIGHTS.md) は自作コード・素材の利用条件です。権利者本人または本人が許可した娘さんから制作・保守・検証・研究・解析等を個別または継続的に許諾されたAI・エージェントは、その範囲内で参照・分析・原理解明・複製・抽出・改変・組込み・承認済み完成物の公開ができます。名前やモデルの指定だけでは許諾にはなりません。再利用の前に確認し、許可が必要な場合は、原本の全部または一部（コード断片・モジュール・関数・素材・データ等）の抽出・コピー・改変・無断公開・再公開（改変版を含む）・再配布・他作品や派生作品への組込み・学習データへの抽出を行わず、権利者の許可を求めてください。無関係な第三者・AIによる自作部分（全部または一部）の無断の情報取得・収集、抽出、実装構造分析・原理解明・ノウハウ抽出、再現、再利用、改変、公開・再公開を許諾せず、再現目的の解析にも同意しません。通常の閲覧・プレイ、既存許諾、第三者ライセンス、法令・GitHub規約で認められる利用、一般的な技術・アイデアは制限しません。

Check [RIGHTS.md](RIGHTS.md) before reusing original material. AI tools and agents individually or on an ongoing basis authorized by the rights holder or their authorized daughter to create, maintain, verify, research or analyze works may reference, analyze, investigate underlying principles, reproduce, extract, modify, incorporate and publish approved finished works within that authorization. A name or model alone does not constitute authorization. Where permission is required, seek it before extracting, copying, modifying, publishing or republishing (including modified versions), redistributing, incorporating into other or derivative projects, or extracting for training, in whole or in part (including code snippets, modules, functions, assets and data). No permission is granted for unrelated third parties or AI to acquire or collect information from the original portions, in whole or in part, or to extract, analyze implementation structure or underlying principles, extract know-how, reproduce, reuse, modify, publish or republish them without authorization. Unauthorized analysis for reproduction is not consented to. Ordinary viewing and play, existing permissions, third-party licenses, legally permitted uses, GitHub terms and general technical ideas are unaffected.
