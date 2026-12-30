# バックアップ・テスト（Phase 6）

## バックアップ方針（Q10）

| 手段 | 対象 | 費用 |
| --- | --- | --- |
| D1 Time Travel | 運用者による DB 全体の巻き戻し（最大 7 日） | 無料枠内 |
| 暗号化 JSON | ユーザーが端末に保存 | 無料 |

CSV によるインポート・エクスポートは実装しません。

### ユーザー向けフロー

1. **設定 > バックアップ** を開く。
2. **エクスポート**: 10 文字以上のパスフレーズを設定し「暗号化してダウンロード」。ブラウザ上で PBKDF2 + AES-GCM 暗号化した `.kakeibo.json` を保存する。**平文のスナップショットを端末に残さないこと**（API は HTTPS 上で一時的に平文 JSON を返すが、保存ファイルは必ず暗号化版のみ）。
3. **インポート**: パスフレーズと確認文「上書き復元」のあとファイルを選択。ログイン中アカウントの家計データをバックアップ内容で置き換える（アカウント・セッション・パスキーは維持。ingest トークンは再発行）。

### 運用者向け（D1 Time Travel）

本番 D1 で障害が起きた場合、Cloudflare ダッシュボードまたは API から Time Travel で復元する。手順は [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) を参照。

## 自動テスト

### Vitest

| 領域 | 内容 |
| --- | --- |
| `packages/shared` | JST 日付、閏年、`isRecurringDueInMonth`、ingest dedup、バックアップ暗号 |
| `workers/api` | パスワードハッシュ |
| 既存 | 分析エンジン、カードメールパーサ |

```bash
pnpm test
```

API HTTP 結合（`pnpm dev:api` 起動中、`.dev.vars` に `INGEST_MAX_PER_MINUTE=5` 推奨）:

```bash
pnpm test:api:integration
```

### Playwright（主要フロー）

```bash
# 初回
pnpm exec playwright install chromium

# API + Web を起動した状態、または CI と同様に webServer で自動起動
pnpm test:e2e
```

シナリオ（`e2e/`）:

- 新規登録 → ホーム → 支出入力 → 履歴（`kakeibo-flow.spec.ts`）
- 異常系・分析空状態（`final-regression.spec.ts`）
- iPhone 相当ビューポート・タブ（`iphone-viewport.spec.ts`）

最終テスト記録: [test-evidence-sheet.md](./test-evidence-sheet.md)

## パフォーマンス

`migrations/d1/0004_perf_indexes.sql` で取引の種別・費目・登録元インデックスを追加。デプロイ前に本番 D1 へマイグレーションを適用すること。