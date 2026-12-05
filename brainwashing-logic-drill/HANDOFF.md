# 洗脳教育 — 論理判断ドリル

## 公開と登録

- 公開先：`brainwashing-logic-drill/`。
- 台帳：`data/works.json`。categoryは`game`、stickerは「ゆっくり開発中」。
- 日付は自動集計。`data/history.json`は編集しない。
- 初版の制作元：Codexの添付仕様に基づくローカル成果物。18問を収録。

## 改修してよい範囲・つなぎ目

- 問題と解説：`data.js`。正解の判定は選択肢の表示番号でなくIDで行う。
- 採点・期限・進行：`engine.js`。`active`・`feedback`・`results`を分離。
- 表示・入力：`app.js`。外部通信なし。記録はセッション内メモリのみ。
- 見た目：`styles.css`。動きを減らす設定に対応。
- 入口：`index.html`。標準の表示設定は`shared/game-base.js`を既存ツールで埋め込み済み。
- 単一ファイル版：`python3 brainwashing-logic-drill/build.py`で`play.html`を生成。
- `tools/apply_game_base.py`のTARGETSにindex.htmlとplay.htmlを登録。
- 共有部品のAPIや既存作品は変更していない。

## 確認

- 自動チェック：`node --test brainwashing-logic-drill/verify.cjs`、12件成功。
- 制作時に混合9問、各単独6問、390pxの縦画面、数字キー、Enter、結果、解説、30秒時間切れをCodex内蔵ブラウザで確認済み。
- 公開準備時：ローカルHTTPでゲームカテゴリの札、ゲームへの遷移、混合訓練の開始と数字キー採点を再確認。
- iPhone実機・Safariは未確認。厳密な期限境界・連打は制御した時計によるエンジンテストで確認。
- 詳細は`検証結果.md`。
