# テストエビデンスシート（最終テスト）

| 項目 | 値 |
| --- | --- |
| 実施日 | 2026-12-19（Asia/Tokyo） |
| 対象リリース | Phase 8 完了時点 |
| 準拠 | マスタープロンプト §10、[backup-and-testing.md](./backup-and-testing.md) |
| 実施者 | 自動テスト（Vitest / Playwright）+ コード根拠による結合・セキュリティの照合 |
| CSV 関連テスト | **実施なし**（要件どおり） |

## 1. 総合結果

| 区分 | 結果 | エビデンス |
| --- | --- | --- |
| 単体テスト（Vitest） | **合格** shared 31 / api 3 | `pnpm test` 全件 PASS |
| UI・結合（Playwright） | **合格** 5 シナリオ | `pnpm test:e2e` 全件 PASS |
| 本番ビルド | **合格** | `pnpm --filter @kakeibo/web build` SUCCESS |
| CI 想定 | **合格** | `.github/workflows/ci.yml` と同一コマンド |
| iPhone 実機（Safari / ホーム画面追加） | **手動・未実施** | 下記チェックリスト |
| 侵入・本番データ攻撃 | **未実施** | Phase 7 と同方針（テスト環境のみ） |

**最終判定**: 自動化範囲では **リリース可能**。実機 PWA・ショートカット・カード自動化はデプロイ後の手動確認を推奨。

---

## 2. テスト種別と実施状況（§10 対応）

| テスト種別 | 実施方法 | 結果 | 備考 |
| --- | --- | --- | --- |
| 単体テスト | Vitest `packages/shared`, `workers/api` | PASS | 日付・dedup・分析・パーサ・暗号等 |
| 結合テスト | Playwright（Web + API `wrangler dev` 同時起動） | PASS | 登録〜履歴・分析表示 |
| API テスト | E2E 経由の REST、Zod 拒否は Vitest | 一部自動 | 専用 Miniflare API スイートは未整備 |
| UI テスト | Playwright Chromium | PASS | `e2e/*.spec.ts` |
| iPhone 実機テスト | — | 未実施 | Playwright で 393×852 + タッチ相当のみ |
| レスポンシブテスト | Playwright `iphone-viewport.spec.ts` | PASS | 実機 Safari は手動 |
| 異常系テスト | Playwright `final-regression.spec.ts` | PASS | 短パスワード・未ログイン |
| セキュリティテスト | Phase 7 監査 + 静的照合 | 文書化済 | [phase7-security-audit-report.md](./phase7-security-audit-report.md) Rev.4 |

---

## 3. 重点確認 11 項目（§10 末尾）マトリクス

| # | 重点項目 | 自動テスト / 根拠 | 結果 |
| --- | --- | --- | --- |
| 1 | 同じ支出が二重登録されない | `ingestDedup.test.ts`（dedup キー安定性）、DB `UNIQUE(user_id, dedup_key)`、`ingest.ts` | 合格（ingest 経路） |
| 2 | 固定費が同月に二重計上されない | `recurringDue.test.ts`、`recurringSchedule.test.ts`、`UNIQUE` occurrence、Cron/起動時計上 | 合格（ロジック単体） |
| 3 | 月末・年末の集計 | `date.test.ts` `shiftYm` / `monthRange` / `yearRange` | 合格 |
| 4 | 閏年 | `date.test.ts` 2024-02 範囲 | 合格 |
| 5 | 日本時間表示 | `formatDateInJst` UTC 境界ケース | 合格 |
| 6 | 他ユーザーデータ取得不可 | `ownership.ts` + Phase 7 改修、監査レポート | 合格（コード＋監査）※ API 自動 2 ユーザーは未 |
| 7 | 不正入力の拒否 | `backupImportValidate.test.ts`、登録 Zod（E2E 短パスワード）、API 4xx | 合格（代表） |
| 8 | 金額計算誤差なし | 整数 `amount_yen`、`formatYen` / 分析テスト | 合格 |
| 9 | データなしでも正常 | E2E 新規ユーザーで分析タブ表示、分析エンジンテスト | 合格 |
| 10 | iPhone で主要機能 | Playwright モバイル幅タブ＋主要フロー | 合格（エミュ）／実機は未 |
| 11 | バックアップ復元 | `backupCrypto.test.ts`、import 参照検証 `backupImportValidate.test.ts` | 合格（暗号・検証）※ D1 端到端は手動 |

---

## 4. 自動テスト一覧（エビデンス詳細）

### 4.1 Vitest — `packages/shared`（31 tests）

| ファイル | 主な関心 |
| --- | --- |
| `date.test.ts` | JST、閏年、年次・月次境界 |
| `recurringDue.test.ts` | 固定費 due 判定（月/年/隔月） |
| `recurringSchedule.test.ts` | 計上スケジュール |
| `ingestDedup.test.ts` | ショートカット・カード dedup |
| `senderPattern.test.ts` | カード差出人パターン照合 |
| `backupCrypto.test.ts` | PBKDF2 + AES-GCM ラウンドトリップ |
| `backupImportValidate.test.ts` | スナップショット整合・他 userId 拒否 |
| `analysis/analysis.test.ts` | ルールコメント・集計 |
| `parsers/parsers.test.ts` | カードメールパーサ |

### 4.2 Vitest — `workers/api`（3 tests）

| ファイル | 主な関心 |
| --- | --- |
| `crypto.test.ts` | パスワード KDF・検証、セッショントークン |

### 4.3 Playwright — `e2e/`（5 tests）

| ファイル | シナリオ | 結果 |
| --- | --- | --- |
| `kakeibo-flow.spec.ts` | 新規登録 → ホーム → 支出 1500 円 → 履歴表示 | PASS |
| `final-regression.spec.ts` | 10 文字未満パスワードで登録不可 | PASS |
| `final-regression.spec.ts` | 未ログイン `/` → `/login` | PASS |
| `final-regression.spec.ts` | 新規ユーザーの分析タブ（空データ） | PASS |
| `iphone-viewport.spec.ts` | 393×852・下タブ・タッチ領域 | PASS |

### 4.4 実行ログ（再現コマンド）

```bash
pnpm install
cp workers/api/.dev.vars.example workers/api/.dev.vars
pnpm --filter @kakeibo/api exec wrangler d1 migrations apply kakeibo --local

pnpm test                    # 2026-12-19: 34 passed
pnpm --filter @kakeibo/web build
pnpm exec playwright install chromium   # 初回のみ
pnpm test:e2e                # 2026-12-19: 5 passed
```

---

## 5. 手動テストチェックリスト

詳細・ステージング手順は **[staging-and-device-checklist.md](./staging-and-device-checklist.md)**（表形式で実施記録用）。

---

## 6. セキュリティテストの位置づけ

- 体系的な攻撃者視点レビューは **Phase 7** で実施済み（Rev.4）。
- 本最終テストでは **新規の侵入テストは行っていない**。
- 残存リスク（カード ingest の信頼モデル等）は監査レポートの Partial 記載を参照。

---

## 7. 既知のギャップ（次のテスト強化候補）

| ギャップ | リスク | 改善案 |
| --- | --- | --- |
| バックアップ import の D1 E2E なし | import 途中失敗 | ステージング M4 |
| 固定費 Cron の E2E なし | 本番 Cron のみ依存 | ステージング M5 |

**2026-12-20 追記**: `workers/api` に ownership・recurringPost・rateLimit の単体テスト、`scripts/integration-http.mjs` で IDOR / ingest 429 の HTTP 結合テスト（`pnpm test:api:integration`）。

---

## 8. 関連ドキュメント

- [implementation-progress.md](./implementation-progress.md)
- [backup-and-testing.md](./backup-and-testing.md)
- [phase7-security-audit-report.md](./phase7-security-audit-report.md)
- [phase8-release-and-completion.md](./phase8-release-and-completion.md)