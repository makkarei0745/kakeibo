# データベース設計（Cloudflare D1）

## 共通規約

- 金額: **整数円**（`INTEGER NOT NULL`）
- 日付（取引日）: `TEXT NOT NULL` 形式 `YYYY-MM-DD`（**暦日は JST 基準**でアプリ層が決定）
- 日時: `TEXT NOT NULL` ISO 8601 UTC（`created_at`, `updated_at`）
- 全業務テーブルに `user_id` + クエリは必ず `user_id` 条件
- ID: `TEXT PRIMARY KEY`（UUID v4 または nanoid）
- 論理削除: `deleted_at TEXT`（取引は履歴保持のため推奨）

## ER（概要）

```mermaid
erDiagram
  users ||--o{ transactions : owns
  users ||--o{ categories : owns
  users ||--o{ budgets : owns
  users ||--o{ recurring_expenses : owns
  recurring_expenses ||--o{ recurring_expense_occurrences : generates
  users ||--o{ payment_methods : owns
  users ||--o{ ingestion_tokens : owns
  users ||--o{ user_settings : has
  users ||--o{ merchant_category_rules : owns
  transactions }o--|| categories : category
  transactions }o--o| payment_methods : payment
```

## テーブル定義

### users

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| email | TEXT | NOT NULL, UNIQUE |
| password_hash | TEXT | NULL（パスキーのみの将来用） |
| display_name | TEXT | |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |

### sessions

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK → users, NOT NULL |
| token_hash | TEXT | NOT NULL, UNIQUE |
| expires_at | TEXT | NOT NULL |
| created_at | TEXT | NOT NULL |

INDEX: `(user_id)`, `(expires_at)`

### categories

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| name | TEXT | NOT NULL |
| kind | TEXT | NOT NULL CHECK(kind IN ('expense','income')) |
| icon | TEXT | Lucide 名（任意） |
| sort_order | INTEGER | NOT NULL DEFAULT 0 |
| is_fixed_cost_candidate | INTEGER | 0/1 分析ヒント用 |
| deleted_at | TEXT | |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |

UNIQUE: `(user_id, name, kind)` where deleted_at IS NULL（部分 UNIQUE はアプリで担保でも可）

### payment_methods

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| name | TEXT | NOT NULL |
| kind | TEXT | NOT NULL CHECK(kind IN ('cash','card','bank_transfer','e_money','other')) |
| excludes_double_count | INTEGER | 1 = 口座引落とペア時に支出カウント除外 |
| sort_order | INTEGER | DEFAULT 0 |
| deleted_at | TEXT | |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |

### transactions

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| type | TEXT | CHECK IN ('expense','income','transfer') |
| amount_yen | INTEGER | NOT NULL, CHECK(amount_yen > 0) |
| transaction_date | TEXT | NOT NULL |
| category_id | TEXT | FK NULL（transfer は NULL 可） |
| merchant | TEXT | |
| payment_method_id | TEXT | FK NULL |
| memo | TEXT | |
| source | TEXT | manual, shortcut, card_notification, ocr, recurring |
| confirmation_status | TEXT | pending, confirmed, amended, cancelled |
| dedup_key | TEXT | ショートカット/カード重複防止 |
| card_provider | TEXT | smbc, jal, paypay NULL |
| notification_received_at | TEXT | カード通知受信時刻 |
| linked_transaction_id | TEXT | 資金移動・二重計上回避用 |
| recurring_expense_id | TEXT | FK NULL |
| deleted_at | TEXT | |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |

INDEX:

- `(user_id, transaction_date DESC)`
- `(user_id, category_id, transaction_date)`
- `(user_id, dedup_key)` UNIQUE where dedup_key IS NOT NULL
- `(user_id, merchant)` — 店舗検索用（LIKE は 50 バイト制限に注意、前方一致推奨）

### budgets

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| category_id | TEXT | FK NOT NULL |
| year_month | TEXT | `YYYY-MM` NOT NULL |
| amount_yen | INTEGER | NOT NULL |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |

UNIQUE: `(user_id, category_id, year_month)`

### recurring_expenses

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| name | TEXT | NOT NULL |
| amount_yen | INTEGER | NOT NULL |
| category_id | TEXT | FK NOT NULL |
| payment_method_id | TEXT | FK NULL |
| billing_day | INTEGER | 1-31, 月末は 31=月末扱いルールをアプリ定義 |
| interval_unit | TEXT | month, year |
| interval_count | INTEGER | DEFAULT 1 |
| start_date | TEXT | NOT NULL |
| end_date | TEXT | NULL |
| is_active | INTEGER | 1/0 |
| created_at | TEXT | NOT NULL |
| updated_at | TEXT | NOT NULL |

金額変更は **将来分のみ**新レコード or `effective_from` 子テーブル（要確認）。案: `recurring_expense_amount_history` を Phase 3 で追加。

### recurring_expense_occurrences

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| recurring_expense_id | TEXT | FK, NOT NULL |
| accrual_month | TEXT | `YYYY-MM` NOT NULL |
| scheduled_date | TEXT | NOT NULL |
| transaction_id | TEXT | FK → transactions |
| amount_yen | INTEGER | 計上時点のスナップショット |
| status | TEXT | posted, skipped, failed |
| created_at | TEXT | NOT NULL |

UNIQUE: `(user_id, recurring_expense_id, accrual_month)` — **同月重複計上防止**

### ingestion_tokens

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| name | TEXT | 例「iPhoneショートカット」 |
| token_hash | TEXT | NOT NULL |
| scopes | TEXT | JSON 配列 `shortcut`,`card_ingest` |
| last_used_at | TEXT | |
| revoked_at | TEXT | |
| created_at | TEXT | NOT NULL |

### notification_sources

カードメール取り込みの送信元ホワイトリスト（ユーザーごと）。

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| provider | TEXT | smbc, jal, paypay |
| sender_pattern | TEXT | 例メールアドレス部分一致 |
| enabled | INTEGER | 1/0 |
| created_at | TEXT | NOT NULL |

### merchant_category_rules

店舗名 → 費目推定（ユーザー学習）。

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| merchant_pattern | TEXT | NOT NULL |
| category_id | TEXT | FK NOT NULL |
| hit_count | INTEGER | DEFAULT 1 |
| updated_at | TEXT | NOT NULL |

UNIQUE: `(user_id, merchant_pattern)`

### user_settings

| カラム | 型 | 制約 |
| --- | --- | --- |
| user_id | TEXT | PK, FK |
| timezone | TEXT | DEFAULT 'Asia/Tokyo' |
| week_start | INTEGER | 0=日曜 |
| default_payment_method_id | TEXT | |
| analysis_prefs | TEXT | JSON |
| updated_at | TEXT | NOT NULL |

### webauthn_credentials（パスキー採用時）

| カラム | 型 | 制約 |
| --- | --- | --- |
| id | TEXT | PK |
| user_id | TEXT | FK, NOT NULL |
| credential_id | TEXT | NOT NULL, UNIQUE |
| public_key | TEXT | NOT NULL |
| counter | INTEGER | NOT NULL |
| created_at | TEXT | NOT NULL |

## マイグレーション

- `migrations/d1/0001_init.sql` から連番
- `wrangler d1 migrations apply`
- ロールバックは forward-only、down は手順書に記載

## バックアップ（§7）

- D1 **Time Travel**（Free: 7 日）を第一手段
- 追加: Worker 経由で週次エクスポートを **R2**（Free 枠）へ暗号化 JSON — 実装可否はストレージ方針の確認後（§07）