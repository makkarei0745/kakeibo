# API 設計

ベース URL: `https://{host}/api/v1`  
認証: セッション Cookie（`HttpOnly`, `Secure`, `SameSite=Lax`）— ショートカットは Bearer トークン。

エラーフォーマット:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "ユーザー向け日本語",
    "details": []
  }
}
```

## 認証

| Method | Path | 説明 |
| --- | --- | --- |
| POST | `/auth/register` | 初回ユーザー登録（単一ユーザー期は要確認で無効化可） |
| POST | `/auth/login` | メール + パスワード |
| POST | `/auth/logout` | セッション破棄 |
| GET | `/auth/me` | 現在ユーザー |
| POST | `/auth/webauthn/*` | パスキー採用時（登録・認証） |

## 取引

| Method | Path | 説明 |
| --- | --- | --- |
| GET | `/transactions` | クエリ: `from`, `to`, `categoryId`, `merchant`, `minAmount`, `maxAmount`, `source`, `confirmationStatus`, `page`, `limit` |
| GET | `/transactions/:id` | |
| POST | `/transactions` | 手動登録 |
| PATCH | `/transactions/:id` | |
| DELETE | `/transactions/:id` | 論理削除 |

**POST body 例**

```json
{
  "type": "expense",
  "amountYen": 1280,
  "transactionDate": "2026-12-16",
  "categoryId": "...",
  "merchant": "コンビニ",
  "paymentMethodId": "...",
  "memo": ""
}
```

## 集計（ホーム・分析用）

| Method | Path | 説明 |
| --- | --- | --- |
| GET | `/summary/month?ym=2026-12` | 収入/支出/収支/貯蓄率/予算消化/前月比 |
| GET | `/analytics/*` | 各分析エンドポイント（Phase 5 で細分化） |

## マスタ

| Method | Path |
| --- | --- |
| CRUD | `/categories` |
| CRUD | `/payment-methods` |
| CRUD | `/budgets` |
| CRUD | `/recurring-expenses` |
| GET | `/recurring-expenses/:id/occurrences` |

## ショートカット取り込み（§4-1）

**認証**: `Authorization: Bearer {plaintext_token}`（クエリにトークンを載せない）

| Method | Path | 説明 |
| --- | --- | --- |
| POST | `/ingest/transaction` | 支出登録 |
| POST | `/ingest/card-notification` | メール本文または構造化フィールド |

### POST `/ingest/transaction`

```json
{
  "amountYen": 1500,
  "transactionDate": "2026-12-16",
  "categoryName": "食費",
  "merchant": "店舗名",
  "paymentMethodName": "三井住友カード",
  "memo": "",
  "clientRequestId": "uuid"
}
```

- `clientRequestId` + `user_id` で `dedup_key` 生成（リプレイ防止）
- レート制限: ユーザーあたり 60 req/分（KV または D1 カウンタ）

### POST `/ingest/card-notification`

```json
{
  "provider": "smbc",
  "rawBody": "メール本文全文",
  "receivedAt": "2026-12-16T12:34:00+09:00"
}
```

またはショートカット側で正規表現済みの場合:

```json
{
  "provider": "jal",
  "parsed": {
    "amountYen": 3200,
    "merchant": "ABC",
    "usedAt": "2026-12-15T18:00:00+09:00"
  }
}
```

レスポンス: 作成された取引 ID、`confirmationStatus: pending` 等。

## トークン管理（要ログイン）

| Method | Path |
| --- | --- |
| GET | `/ingestion-tokens` |
| POST | `/ingestion-tokens` | 平文は一度だけ返却 |
| POST | `/ingestion-tokens/:id/revoke` |

## バックアップ（要ログイン）

| Method | Path | 説明 |
| --- | --- | --- |
| POST | `/backup/export` | 暗号化バックアップ生成（方針確定後） |
| POST | `/backup/import` | 復元（管理者 or 本人のみ） |

## CORS

- 本番: PWA オリジンのみ
- ショートカット: 同一 API ドメインへ POST のため CORS 影響小（iOS URL セッション）

## OpenAPI

Phase 2 着手時に `docs/openapi.yaml` を自動生成 or 手維持。