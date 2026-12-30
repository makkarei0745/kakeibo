# 家計簿 PWA — 実装進捗・作業記録

**このファイルが、今後の実装内容・フェーズ完了記録の主たる出力先です。**  
マスタープロンプト（`.cursor/skills/kakeibo-master-prompt/SKILL.md`）および [phase1 設計書](./phase1/README.md) に準拠します。

| 項目 | 値 |
| --- | --- |
| 最終更新 | 2026-12-19（Phase 8 完了） |
| リポジトリ | モノレポ（`apps/web` + `workers/api` + `packages/shared`） |
| インフラ想定 | Cloudflare Pages / Workers / D1 |
| CSV | **未実装・実装禁止**（要件どおり） |

---

## フェーズ一覧（サマリ）

| Phase | 名称 | 状態 | 主な成果物 |
| --- | --- | --- | --- |
| 1 | 要件定義・基本設計 | 完了（文書） | [docs/phase1/](./phase1/) |
| 2 | 基礎実装 | 完了 | 認証・PWA骨格・D1・CI |
| 3 | 家計簿コア | 完了 | 取引・固定費・予算・入力UX |
| 4 | 自動化 | 完了 | ingest・カードパーサ・OCR |
| 5 | 分析 | 完了 | 分析API・Recharts・ルールコメント |
| 6 | テスト・品質 | 完了 | Vitest・Playwright・バックアップ・索引 |
| 7 | セキュリティ監査 | **完了（2026-12-19）** | [phase7-security-audit-report.md](./phase7-security-audit-report.md) **Rev.4** |
| 8 | 本番リリース準備・完成仕上げ | **完了** | [phase8-release-and-completion.md](./phase8-release-and-completion.md)、[deploy-production.md](./deploy-production.md) |

詳細な着手順序は [phase1/08-implementation-phases.md](./phase1/08-implementation-phases.md) を参照。

---

## Phase 1 — 要件定義・基本設計

- 要件・スコープ: [01-requirements-summary.md](./phase1/01-requirements-summary.md)
- 構成・技術: [02-system-architecture.md](./phase1/02-system-architecture.md)
- 画面: [03-screen-design.md](./phase1/03-screen-design.md)
- DB: [04-database-design.md](./phase1/04-database-design.md)
- API: [05-api-design.md](./phase1/05-api-design.md)
- セキュリティ設計: [06-security-design.md](./phase1/06-security-design.md)
- リスク・無料枠: [07-feasibility-and-risks.md](./phase1/07-feasibility-and-risks.md)
- UI・運用決定: [09-ui-and-ops-decisions.md](./phase1/09-ui-and-ops-decisions.md)

**方針**: 設計承認後に Phase 2 着手。CSV 機能はスコープ外。

---

## Phase 2 — 基礎実装

| 項目 | 実装内容 |
| --- | --- |
| モノレポ | `pnpm` workspace（`apps/web`, `workers/api`, `packages/shared`） |
| API | Hono Worker、`GET /api/health`、D1 Repository 骨格 |
| DB | `migrations/d1/0001_init.sql`、`0002_webauthn_challenges.sql` |
| 認証 | メール＋パスワード登録／ログイン、セッション Cookie（HttpOnly / SameSite=Lax） |
| WebAuthn | パスキー登録・ログイン API、設定 UI |
| フロント | Vite + React + Tailwind、タブナビ、ダークモード、ログイン画面 |
| PWA | マニフェスト・サービスワーカー骨格 |
| CI | GitHub Actions（`pnpm test`、web build、Playwright 前提のセットアップ） |
| ドキュメント | ルート [README.md](../README.md)、`.env.example`、`.dev.vars.example` |

**完了条件**: ログイン後ホーム表示、D1 にユーザー作成可能 → 達成。

---

## Phase 3 — 家計簿コア

| 機能 | 実装 |
| --- | --- |
| 費目 | CRUD（設定 > 費目）、収入／支出区分 |
| 支払方法 | シード＋一覧（`payment-methods` GET） |
| 取引 | 作成・一覧・詳細・更新・削除、履歴フィルタ（月・費目・店舗等） |
| 入力 UX | 金額優先、`EntryPage`、下書き（sessionStorage）、連続入力 |
| 固定費 | `RecurringPage`、occurrence、起動時計上 + Cron（`scheduled.ts`） |
| 収入 | `IncomePage`（設定内一覧） |
| 予算 | `BudgetsPage`、月次予算 CRUD |
| ホーム | 月次サマリ（Bento）、直近取引、編集導線 |
| その他 | `EditTransactionPage`、メタ API（よく使う費目等） |

**完了条件**: 手動で月次収支が見える、固定費の重複計上防止ロジック → 達成（Vitest でスケジュール・due 判定をカバー）。

---

## Phase 4 — 自動化

| 機能 | 実装 |
| --- | --- |
| Ingest トークン | 発行・一覧・失効（ハッシュ保存）、設定 > 連携 |
| ショートカット | `POST /api/v1/ingest/transaction`（Bearer、scope `shortcut`） |
| カード通知 | `POST /api/v1/ingest/card-notification`、パーサ 3 社（SMBC / JAL / PayPay） |
| 重複防止 | `dedup_key`、クライアント requestId / 本文ハッシュ |
| レート制限 | ingest のみ（トークン単位・分あたり 60 回、`0003_ingest_rate.sql`） |
| OCR | `ReceiptScanPage`（Tesseract.js、確認後に手動登録想定） |
| 手順書 | [shortcuts-apple-mail.md](./shortcuts-apple-mail.md) |

**完了条件**: ショートカットから登録可能、カード取り込み方式がドキュメント化 → 達成。

---

## Phase 5 — 分析

| 機能 | 実装 |
| --- | --- |
| ルールエンジン | `packages/shared/src/analysis`（外部 AI なし） |
| API | `/api/v1/analytics/dashboard`、`/comments` 等 |
| UI | `AnalyticsPage`（Recharts、期間切替、13 種分析の要件対応） |
| ホーム | 自動分析コメント表示 |

**完了条件**: 月次・年次・費目別・予算・貯蓄率等が画面で確認可能 → 達成。

---

## Phase 6 — テスト・品質改善

| 項目 | 内容 |
| --- | --- |
| Vitest | JST・閏年、固定費 due、ingest dedup、分析、パーサ、バックアップ暗号、パスワード KDF |
| Playwright | 登録 → ホーム → 支出 → 履歴（`e2e/kakeibo-flow.spec.ts`） |
| バックアップ | 暗号化 JSON（クライアント PBKDF2 + AES-GCM）、D1 Time Travel 手順 — [backup-and-testing.md](./backup-and-testing.md) |
| パフォーマンス | `migrations/d1/0004_perf_indexes.sql` |

**2026-12-19 時点**: `pnpm test` — shared 25 / api 1 テストすべて成功。

---

## Phase 7 — セキュリティ監査（完了）

| 項目 | 内容 |
| --- | --- |
| 実施日 | 2026-12-19（初回監査〜 Rev.4 フォローアップ改修まで同日完了） |
| 方法 | ソースコードレビュー、設計書との差分照合、ローカル `pnpm test`（破壊的攻撃・本番データへのアクセスは行わない） |
| レポート | **[phase7-security-audit-report.md](./phase7-security-audit-report.md)** Rev.4 |
| 改修 | P0 IDOR・WebAuthn・ingest・CORS・レート・バックアップ検証・JOIN ガード・HSTS 等（下記メモ） |
| 完了判定 | 監査レポート提出済。残存 Partial（カード ingest 信頼モデル・CORS 列挙方針）は脅威モデル上の文書化済み。開発者承認後の追加修正は Phase 7 以降メモに追記 |

### Phase 7 監査で実施した主な改修（サマリ）

| 区分 | 内容 |
| --- | --- |
| 認証・セッション | `SESSION_SECRET` HMAC、ログイン/登録レート制限、Registration フラグ |
| 認可 | 予算・固定費・取引の ownership、ingest スコープ |
| ingest / カード | 差出人パターン照合、金額上限・dedup、原子レート、`0005_security_hardening.sql` |
| ヘッダー / CORS | `secureHeaders`、許可オリジン列挙 |
| バックアップ | Zod 強化、import 検証・ロールバック方針 |
| ドキュメント | 監査レポート Rev.1 → Rev.4 |

### Phase 7 以降の修正メモ（開発者指示後に追記）

| 日付 | 対象（監査 ID） | 対応内容 | PR / コミット |
| --- | --- | --- | --- |
| 2026-12-19 | SEC-001〜017（ロードマップ準拠） | IDOR 検証、WebAuthn 修正、カード差出人照合、認証レート制限、CORS 列挙、secureHeaders、バックアップ Zod 強化、ingest scope、registration フラグ、SESSION_SECRET HMAC、ingest 原子レート、UNIQUE token_hash、`0005_security_hardening.sql` | （ローカル改修） |
| 2026-12-19 | 再監査 Rev.3 | レポート追記 | `phase7-security-audit-report.md` Rev.3 |
| 2026-12-19 | フォローアップ Rev.4 | バックアップ検証・ロールバック、JOIN ガード、WebAuthn/レート/列挙、ingest 上限・ルール検証、HSTS、ドキュメント | 同上 Rev.4 |

**Phase 7 完了条件（マスタープロンプト §12）**: テスト環境での監査・レポート提出 → **達成**。

---

## Phase 8 — 本番リリース準備・完成仕上げ

| 項目 | 実装 |
| --- | --- |
| 支払方法 CRUD | API + `PaymentMethodsPage`（設定導線） |
| カード差出人 UI | `CardMailIntegrationPage` + `PUT /notification-sources` |
| アカウント削除 | `DELETE /api/v1/account`、`AccountDangerPage`、`userDeletion` サービス |
| PWA 仕上げ | Apple ホーム画面用メタ、`vite-plugin-pwa` 既存 manifest |
| 本番手順 | [deploy-production.md](./deploy-production.md) |
| 完成条件整理 | [phase8-release-and-completion.md](./phase8-release-and-completion.md) |

**完了条件**: §13 の未充足だった「支払方法管理」「データ削除」「差出人管理 UI」「公開手順」→ **達成**（Push 通知はスコープ外として文書化）。

**2026-12-19**: Phase 8 実装完了。`README` に本番デプロイ doc へのリンクを追加。

**2026-12-19（最終テスト）**: Vitest 34 + Playwright 5 合格。[test-evidence-sheet.md](./test-evidence-sheet.md) 提出。

---

## リポジトリ構成（参照用）

```
apps/web/          # React PWA
workers/api/       # Cloudflare Worker (Hono)
packages/shared/   # Zod スキーマ、分析、パーサ、backupCrypto
migrations/d1/     # D1 マイグレーション 0001–0005
e2e/               # Playwright
docs/              # 設計・運用・本進捗ファイル
```

### 主要画面（`apps/web/src/pages/`）

`HomePage`, `EntryPage`, `HistoryPage`, `AnalyticsPage`, `LoginPage`, `SettingsPage`, `CategoriesPage`, `BudgetsPage`, `RecurringPage`, `IncomePage`, `IntegrationsPage`, `BackupPage`, `ReceiptScanPage`, `EditTransactionPage`, `PaymentMethodsPage`, `AccountDangerPage`

### D1 マイグレーション

| ファイル | 内容 |
| --- | --- |
| `0001_init.sql` | コアスキーマ |
| `0002_webauthn_challenges.sql` | WebAuthn チャレンジ |
| `0003_ingest_rate.sql` | ingest レートバケット |
| `0004_perf_indexes.sql` | 取引まわり索引 |
| `0005_security_hardening.sql` | ingest トークン UNIQUE 等（Phase 7） |

---

## 今後の更新ルール（エージェント／開発者向け）

1. フェーズ完了・機能追加は **本ファイル** に日付付きで追記する。
2. Phase 7 で指摘された脆弱性の修正は、承認後 **「Phase 7 以降の修正メモ」** に記録し、必要なら監査レポートへ「対応済」注記を追加する。
3. 設計の正本は引き続き `docs/phase1/`。実装と食い違った場合は本ファイルに一言メモし、設計書更新は別途判断。
4. セキュリティ監査の再実施時は `phase7-security-audit-report.md` を版を上げて更新する（例: ファイル末尾に「Rev.2」）。

---

## 関連ドキュメント

- [README.md](../README.md) — 開発・デプロイ手順
- [backup-and-testing.md](./backup-and-testing.md)
- [shortcuts-apple-mail.md](./shortcuts-apple-mail.md)
- [phase1/06-security-design.md](./phase1/06-security-design.md)
- [phase8-release-and-completion.md](./phase8-release-and-completion.md)
- [deploy-production.md](./deploy-production.md)