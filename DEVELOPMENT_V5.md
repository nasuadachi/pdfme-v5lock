# pdfme v5lock 開発ガイド

`nasu/v5.5` は upstream の `pdfme@5.5.10` を基に、必要な v6 系の修正と、subkarte などの利用アプリ向けの独自機能を保守するブランチです。このガイドは **`5.5.11-v5lock.18`（2026年12月5日公開）** に対応します。7つの `@pdfme/*` パッケージを同じ版で配布します。[v5lock.18 のリリースと配布物](https://github.com/nasuadachi/pdfme-v5lock/releases/tag/5.5.11-v5lock.18)

## v5lock.16 から .18 までの変更

| 版 | 開発・組み込み時に確認する変更 |
| --- | --- |
| `.16` | Form で `textFlow.crossPage` と `textFlow.overflow` を個別に指定できます。文書全体への分配と `'truncate'` を組み合わせると、複数ページにわたる音声入力で収まった本文を確定し、超過分をアプリで受け取れます。 |
| `.17` | `crossPage: true` では、欄をまたぐ入力・矢印キー・Backspace・Undo/Redo で実際にカーソルが移ったページを Preview が表示します。ページボタンと同じ経路で `onPageChange` を通知します。 |
| `.18` | Designer で `multiVariableText` から Text などに型を変更すると画面が白くなる問題を修正しました。切り替え直後に古いプロパティパネルが呼ばれても、新しい欄の `content` を変数データとして JSON 解析する前に処理を終了します。 |

## セットアップとビルド

初回は保守ブランチを指定してクローンします。

```sh
git clone --branch nasu/v5.5 https://github.com/nasuadachi/pdfme-v5lock.git
cd pdfme-v5lock
```

[.nvmrc](.nvmrc) と CI は **Node.js 22.17.0** を使います。ルートの `engines.node` は `>=22.17.0 <23` です。macOS で `canvas` をソースからビルドする場合は、先に `brew install pkg-config cairo pango libpng jpeg giflib librsvg` を実行します。Node のメジャーを変更したときは、その版でネイティブ依存も再インストールしてください。

```sh
nvm install
nvm use
npm install
npm run build
```

ルートの `postinstall` がワークスペースをリンクします。`build` は各 `dist` を消去し、`pdf-lib` → `common` → `converter` → `schemas` の順にビルドしてから、`generator`・`ui`・`manipulator` を並列にビルドします。初回ビルド後は `npm run build:schemas` などで個別に再ビルドできます。継続開発では、変更するワークスペースごとに別のターミナルで `npm run -w packages/common dev` や `npm run -w packages/ui dev` を実行します。[ルートのスクリプト](package.json)

| パッケージ | 主な役割 |
| --- | --- |
| `@pdfme/pdf-lib` | PDF の読み書きと埋め込みリソースの管理 |
| `@pdfme/common` | 共通型、テンプレート処理、本文の分配計算 |
| `@pdfme/converter` | PDF の画像化、ページサイズ取得、画像からの PDF 生成 |
| `@pdfme/schemas` | Text・表などの組み込みスキーマ、入力 UI、Designer のプロパティパネル |
| `@pdfme/generator` | テンプレートと入力値からの PDF 生成 |
| `@pdfme/ui` | Designer・Form・Viewer |
| `@pdfme/manipulator` | 既存 PDF のページ操作 |

## テストとブラウザでの確認

ルートでビルド後、`npm test` で7ワークスペースのテスト、`npm run lint` で静的検査を実行します。`npm run prettier` は各パッケージのソースを整形して書き換えます。以下はフォーク固有の変更を確認するための個別テストです。`common` と `schemas` の通常のテストは Jest と Vitest の両方を起動するため、Jest のファイルを絞る場合は `npm exec` を使います。

```sh
# 本文の分配・文書容量・旧データの移行
npm exec -w packages/common -- jest --runInBand --runTestsByPath \
  __tests__/textFlow.test.ts __tests__/textFlowDocument.test.ts

# Text の入力イベント、Designer のフィールド型変更と初期描画順
npm exec -w packages/schemas -- jest --runInBand --runTestsByPath \
  __tests__/textFlowEditor.test.ts __tests__/multiVariableTextPropPanel.test.ts

# Form の保存・取消、カーソル、ページ追従、Safari の再描画
npm test -w packages/ui -- --runInBand --runTestsByPath \
  __tests__/textFlow.test.ts __tests__/documentTextFlow.test.ts __tests__/FormTextFlow.test.tsx \
  __tests__/components/PreviewCaretNavigation.test.tsx __tests__/components/Renderer.test.tsx \
  __tests__/hooks.test.tsx

# PDF 生成前の旧入力キー補完
npm test -w packages/generator -- --runTestsByPath __tests__/textFlow.test.ts
```

描画のバックポートでは、`npm run compare:images:v6-reference` で generator と manipulator の v5.5 基準画像を v6 の参照画像と比較できます。[比較対象と差分の出力先](image-references/5f70376d/README.md)

**Playground の起動制約**　Playground はワークスペース外にあり、ルートのビルド後に `playground/` で `npm install`、`npm run dev` を実行する構成です。`.18` の `dev` と `build` はサムネイル生成時に旧 `@pdfme/converter/cjs/src/index.node.js` を読み込みます。現行 Converter は ESM のみを出力するため、クリーンビルドではこの参照を解決できません。[Playground の起動スクリプト](playground/package.json)・[サムネイル生成](playground/scripts/generate-templates-thumbnail.mjs)

本文入力とページ追従は上の Form・Preview の結合テストで確認できます。Safari の行頭 Backspace は macOS と iPadOS シミュレーターで確認されています。iPad の日本語変換・音声入力の継続・キーボード保持は、利用アプリを実機で確認してください。

## Form の本文を次の入力欄へ送る

本文フロー（`V5LOCK-CUSTOM-20261005-TEXT-FLOW`）は `.10` で導入したフォーク独自の機能です。Form に `options.textFlow.enabled: true` を指定すると、編集可能な `type: 'text'` のうち `text1`、`text02-8` などの欄を、行番号の数値順に使います。欠番は許容し、ゼロ埋めされた名前を保持します。日付・担当者などの欄は分配の対象外です。詳しい入力例と保存フックの実装例は [TEXT_FLOW.md](TEXT_FLOW.md) にあります。

| Form の設定 | 動作 |
| --- | --- |
| `textFlow: { enabled: true }` | 表の伸縮による改ページ後も、現在の表示ページの本文欄に分配します。新規入力が収まらなければ、その操作全体を取り消します。 |
| `crossPage: true` を追加 | 同じ入力レコードの全表示ページで本文欄を集め、行番号順に分配します。本文欄がない中間ページも扱えます。`text1` と `text01` のように行番号が重複すると、対象範囲（既定ではページ、ここでは文書）の分配を無効にして通知します。 |
| `overflow: 'truncate'` を追加 | 収まる新規入力を確定し、超過分を `onNotice` の `type: 'truncated'` と `overflowText` で渡します。既定値は `'reject'` です。 |

たとえば `textFlow: { enabled: true, crossPage: true, overflow: 'truncate' }` で、空の3ページに各1,000文字の容量があれば、先頭からの全角4,000文字の音声入力のうち3,000文字を保持します。アプリは残り1,000文字を `overflowText` から取り出して表示・コピーできます。

### 編集とカーソル

- 各欄の上限は名前末尾の正の整数（`text02-8` は8）、省略時は20です。ASCII・半角カナは0.5、全角文字・絵文字は1として数え、書記素の途中で切りません。日本語変換中は編集 DOM を維持し、確定後に分配します（`.10–.11`）。
- 自動折返しでつながった本文は挿入・削除のたびに再分配します。明示改行は段落の境界です。行末の Enter は次の空段へカーソルを送り、既存の続きはその下へ送ります。空段や貼り付け中の連続改行は保持し、貼り付け末尾の改行だけは新しい空段を追加しません（`.12–.14`）。
- 次段の行頭で Backspace を押すと、前段が上限未満の独立した段落なら境界だけを削除して連結します（`.15` 以降）。前段が満杯、または自動折返しの続きなら、前段末尾の1書記素を削除して連結します。現在の段が空なら、前段末尾の1書記素を削除してそこへカーソルを戻し、空段を保持します。Safari の行頭 Backspace は `keydown` だけが届く場合も処理します。
- ページ内分配では上下キーで同じページの前後の欄へ移動できます（`.14`）。文書全体では、左右キーは欄の先頭・末尾、上下キーは先頭・最終の表示行から隣の欄へ移動し、上下移動では横位置を保持します。IME 変換中・範囲選択中・修飾キー付きの矢印操作はブラウザに任せます。
- `crossPage: true` の `onProgress({ inputIndex, pageIndex, totalPages })` は確定した入力先を通知します（`pageIndex` は0始まり）。`.17` の Preview は実際のカーソル移動に合わせてページを表示するため、矢印キーだけでも追従し、遅れて完了した保存が新しいフォーカスや表示ページを巻き戻しません。

### 保存・互換性・PDF 出力

- 既存の末尾本文が押し出される場合は、`overflow` の設定にかかわらず、利用アプリが `onBeforeDiscard` で操作前の `beforeInputs` を復元用の履歴とともに永続化します。フックがない場合、`false` を返した場合、または例外時は保留中の本文操作を取り消し、対象外の欄で行った編集は保持します。保存待ちの間、`getInputs()` で読める本文は直前の確定値です。確定後にまとめて `onChangeInput` を通知し、Undo/Redo も複数欄を一つの操作として扱います。
- 通常の保存・PDF 出力・画面離脱では、`await form.whenInputsSettled()` の後で `form.getInputs()` を読みます。`onBeforeDiscard` 自身はこの待機の完了条件なので、フック内では引数の `beforeInputs` を直接保存します。
- 自動折返しの境界は入力値の `__pdfme_text_flow_soft_after` に保存します。メタデータがない旧データは各行を独立した段落として扱い、文書全体への切り替え時には対応する旧ページ単位の境界を引き継ぎます。読み込み時に上限超過または改行入りだった本文は、編集後も1欄に保持します。この扱いは本文と一緒に移り、空になると解除されます。
- Form・Viewer と Generator は、完全な名前（例 `text02-8`）が存在しない場合に旧キー（`text02`）から値を補います。完全な名前にある空文字も優先し、旧キー・対象外の値も保持します。保存データを PDF にする際は Generator にも `options.textFlow.enabled: true` を指定し、必須項目の検査前に補完を適用します。

本文フローを変更するときは、[Common の型と分配計算](packages/common/src/textFlow.ts)、[Text の入力処理](packages/schemas/src/text/textFlowEditor.ts)、[UI の履歴とカーソル制御](packages/ui/src/textFlow.ts)、[Form の確定処理](packages/ui/src/Form.tsx)、[Preview のページ切替](packages/ui/src/components/Preview.tsx)、[Generator の入力補完](packages/generator/src/generate.ts) を合わせて確認してください。

## upstream を取り込む際の確認事項

`rg 'V5LOCK-BACKPORT' packages DEVELOPMENT_V5.md` でバックポートの識別名を探せます。本文フローと次の Designer の型変更ガードは、対象ファイルと回帰テストも照合してください。

### V5LOCK-BACKPORT-20260824-MVT-PROP-PANEL-ORDER

Designer の変数付きテキストには、発生条件の異なる2つの修正があります。`.8` ではテンプレートの新規作成時に変数入力用の行がまだ描画されていない場合、同じフォーム内のプレースホルダーを現在の描画の後に1回だけ探し直します。`.18` では型変更後に古いウィジェットが呼ばれた場合、`activeSchema.type` を最初に確認し、別の型なら新しい値や DOM に触れる前に終了します。[プロパティパネルの実装](packages/schemas/src/multiVariableText/propPanel.ts)・[両方の回帰テスト](packages/schemas/__tests__/multiVariableTextPropPanel.test.ts)

### V5LOCK-BACKPORT-20260810-PAGE-CURSOR

Designer が画面上部以外に配置されても、ページ送りが1回で反映されるよう、`useScrollPageCursor` は `scrollTop` とページ境界をスクロールコンテナ内の座標で比較します。v6 の可視面積方式（`getMostVisiblePageIndex`）を採用するときは、この配置条件の回帰テストを通してから旧計算を置き換えます。[ページ判定](packages/ui/src/hooks.ts)・[回帰テスト](packages/ui/__tests__/hooks.test.tsx)

### V5LOCK-BACKPORT-20260823-SAFARI-PINCH-STABILITY

旧型 iPad での PDF 前処理では、`pdf2size` の完了後に `pdf2img` を開始し、同時に開く PDF.js 文書を減らします（`.6`）。ピンチ中は ResizeObserver のレイアウト寸法を使い、サイズだけが変わった場合は保持済みのページ寸法から倍率を計算します（`.7`）。Form・Viewer の Fabric などのプラグインには `uninterruptedEditMode: true` を指定すると、倍率だけの変化では既存 DOM を保持し、値・schema・options が変わった場合は再描画します。[前処理](packages/ui/src/hooks.ts)・[Renderer の回帰テスト](packages/ui/__tests__/components/Renderer.test.tsx)

Safari で生成済み PDF を繰り返しプレビューした際のメモリ増加は別途調査しています。Safari 本体とシミュレーターでの計測手順・当時の結果は [WebKit メモリ調査記録](CODEX_WEBKIT_MEMORY_LEAK_REPORT.md) を参照してください。

### V5LOCK-BACKPORT-20260825-PDFJS-WORKER-ASSET

ブラウザ版 Converter の `pdf2img` / `pdf2size` は、`document.baseURI` 基準の `assets/pdfjs/pdf.worker.min.js` から PDF.js Worker を読み込みます（`.9`）。利用アプリのビルドで対応する Worker をその場所へ配置し、本番環境の SPA 書き換えを経ても同じ URL が Worker の JavaScript を返すことを確認します。独立したアセットとして配信するため、低メモリ端末でも必要なときに読み込めます。[ブラウザ版 Converter](packages/converter/src/index.browser.ts)

## 配布と利用アプリでの確認

ルートで `npm run build` の後に `npm run pack:local` を実行すると、同一版の7個の `.tgz` が `dist-tarballs/pdfme/` に生成されます。検証用に出力先を変えるには `PACK_DEST` を指定します。subkarte などの実 Form で検証する場合は、利用する `@pdfme/*` を同じ版の tarball にそろえます。

v5lock の配布先は GitHub Release です。バージョンをルート・7ワークスペース・ロックファイルでそろえ、`5.5.11-v5lock.18` のようなタグを push すると、配布ワークフローがビルドとパッケージテストを実行します。その後、該当版の tarball が7個あることを確認し、SHA-256 チェックサムとともに同じタグの Release に添付します。このフォークでは npm publish はスキップされます。[配布ワークフロー](.github/workflows/publish.yml)

利用アプリは該当 Release のアセット URL を参照します。手動で検証する場合は、7個の tarball と同じ Release のチェックサムを同じディレクトリにダウンロードし、macOS ではそのディレクトリで `shasum -a 256 -c SHA256SUMS-v5lock.18.txt` を実行します。
