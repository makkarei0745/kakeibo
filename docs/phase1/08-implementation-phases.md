# 実装フェーズと優先順位

マスタープロンプト §12 に沿った順序。各フェーズ完了時に動作デモ可能な単位にする。

## Phase 1（現在地）— 設計承認

- [x] 要件・構成・画面・DB・API・セキュリティ・リスク文書
- [ ] 開発者承認
- [ ] 未確定事項（Q1–Q12）の確定

## Phase 2 — 基礎実装（目安 1–2 週）

1. [x] モノレポ scaffold（pnpm workspace）、Prettier/Vitest
2. [x] Wrangler + D1 ローカル、`0001_init.sql` + `0002_webauthn_challenges.sql`
3. [x] Worker: Hono、`/api/health`、Repository 骨格
4. [x] 認証: 登録・ログイン・セッション Cookie、パスキー API + 設定 UI
5. [x] PWA 骨格: タブナビ、ダークモード、ログイン/登録、プレースホルダ各タブ
6. [x] GitHub Actions: test + web build
7. [x] README、`.env.example`、`.dev.vars.example`

**完了条件**: ログイン後空のホームが iPhone で表示、D1 にユーザー作成可能。→ **ローカルで達成可能な状態**

## Phase 3 — 家計簿コア（進行中）

- [x] 費目 CRUD（設定）
- [x] 取引 CRUD・履歴・月次サマリ（ホーム Bento）
- [x] 入力 UI（金額優先・下書き・連続入力）
- [x] 固定費登録 + 取得時自動計上
- [x] 収入一覧（設定内）
- [x] 予算・編集画面・利用頻度ソート

## Phase 4 — 自動化（完了）

- [x] ingest API・トークン・Apple Mail 手順・OCR

## Phase 5 — 分析（完了）

- [x] `packages/shared/analysis` ルールエンジン + ホームコメント
- [x] `/api/v1/analytics/dashboard`・`/comments`
- [x] 分析タブ（Recharts・13 種分析）

## Phase 3 — 家計簿コア（目安 2–3 週）

1. 費目・支払方法 CRUD + シード
2. 取引 CRUD + 履歴フィルタ
3. 入力 UX（金額優先、候補、下書き）
4. 固定費 CRUD + occurrence + Cron/起動時計上
5. 予算・ホーム月次サマリ（簡易）

**完了条件**: 手動で月次の収支が見える、固定費が重複しない。

## Phase 4 — 自動化（目安 2–3 週）

1. ingestion トークン UI + `/ingest/transaction`
2. README のショートカット手順（日本語）
3. カードパーサ 3 社（サンプル本文ベース — **実メールサンプル要提供**）
4. OCR PoC 画面（確認 UI 付き）

**完了条件**: ショートカットから登録できる。カードは方式がドキュメント化されている。

## Phase 5 — 分析（目安 2 週）

1. 13 分析の API + Recharts 画面
2. `packages/shared/analysis` ルールエンジン + ホームコメント

## Phase 6 — テスト・品質（完了）

1. [x] Vitest（日付 JST、閏年、dedup、固定費、バックアップ暗号）
2. [x] Playwright 主要フロー（登録・支出・履歴）
3. [x] バックアップ（暗号化 JSON + D1 Time Travel 手順）— [backup-and-testing.md](../backup-and-testing.md)
4. [x] パフォーマンス（`0004_perf_indexes.sql`）

## Phase 7 — セキュリティ監査（完了）

- [x] テスト環境でのみ検証（ソースレビュー + ローカル `pnpm test`）
- [x] レポート: [phase7-security-audit-report.md](../phase7-security-audit-report.md) Rev.4
- [x] 進捗・今後の記録先: [implementation-progress.md](../implementation-progress.md)
- [x] 指摘事項の修正（ロードマップ準拠・2026-12-19）

## Phase 8 — 本番リリース準備・完成仕上げ（完了）

1. [x] 支払方法 CRUD + 設定 UI
2. [x] カード通知差出人（`notification_sources`）編集 UI
3. [x] アカウント・全データ削除 API
4. [x] PWA ホーム画面メタ、本番デプロイ手順書
5. [x] 完成条件チェック: [phase8-release-and-completion.md](../phase8-release-and-completion.md)

## 承認後の最初のコミット単位（案）

1. `chore: monorepo and tooling`
2. `feat(api): d1 schema and auth`
3. `feat(web): pwa shell and navigation`

（コミットはご指示があるまで作成しません。）