# Phase 7 — セキュリティ監査レポート

| 項目 | 内容 |
| --- | --- |
| 初回監査日 | 2026-12-19 |
| 最終再監査日 | 2026-12-19（Rev.4） |
| 対象 | 家計簿 PWA（`apps/web`、`workers/api`、`packages/shared`） |
| 環境 | ローカル開発想定（D1 local / Vitest）。**本番データ・第三者システムへの攻撃は実施していない** |
| 設計照合 | [phase1/06-security-design.md](./phase1/06-security-design.md)、マスタープロンプト §9・§12 |
| 進捗記録 | [implementation-progress.md](./implementation-progress.md) |

## 総括

### Rev.1 時点（改修前）

認証まわりはおおむね妥当だが、**IDOR（予算・固定費）**、**WebAuthn 複数パスキー**、**ログインレート制限・ヘッダー・カード送信元検証の欠落**などがあった。

### Rev.3 時点（改修後再監査）

**P0（SEC-001/002/008）はコード上 closed**。テナント境界の write 経路（予算・固定費・取引の費目／支払方法）は `ownership.ts` で検証され、セッションは `SESSION_SECRET` による HMAC、CORS は明示オリジン列挙、ingest はスコープ分離＋レート制限が機能している。

**残存リスクは主に次の 3 類型:**

1. **カード ingest の信頼モデル** — `senderEmail` はクライアント申告のため、トークン漏洩時はパターン一致だけではメール真正性を担保できない（**SEC-004: 部分対応**）。金額上限・確認待ち・dedup で影響は緩和。
2. **バックアップ置換 import** — Zod 強化は済むが、**DELETE 後に chunked INSERT** のため途中失敗でデータ空／不整合の余地（**SEC-NEW-001**）。FK／スナップショット内参照の閉包検証も未実装（**SEC-NEW-002**）。
3. **深層防御の穴** — 履歴・分析の JOIN に `c.user_id = t.user_id` がなく、改修前データや細工された import がある場合に他者費目名が表示されうる（**SEC-NEW-003**）。

Rev.2 で「すべて対応済」とした項目のうち、**実装意図は満たすが脅威モデル上まだ Partial とすべきもの**を Rev.3 で再分類した（下記）。

再監査時の自動テスト: `pnpm test`（shared 28 + api 3）成功。**破壊的侵入テストは未実施**（テスト環境・コードレビュー中心）。

## 監査観点での良い点（参考）

- パスワード: PBKDF2-SHA256（210k 回）、ソルト・恒定時間比較（`workers/api/src/crypto.ts`）
- セッション: 平文 Cookie、DB は SHA-256 ハッシュ、HttpOnly / SameSite=Lax / Secure（HTTPS 時）
- 取引 API: `ensureCategory` により**費目**の他ユーザー参照を防止（`transactions.ts`）
- Ingest: トークンは SHA-256 のみ保存、scope により shortcut / card を分離
- XSS: `dangerouslySetInnerHTML` / `eval` の使用なし（アプリコード）
- バックアップ: 端末側 AES-GCM 暗号（パスフレーズはサーバー非送信）

---

## 発見事項一覧

| ID | 脆弱性 | 深刻度 | 対象箇所 | 攻撃シナリオ | 想定被害 | 再現確認 | 推奨対策 | 修正優先度 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SEC-001 | 予算 API で他ユーザーの `categoryId` を指定可能（IDOR / データ整合性破壊） | **High** | `workers/api/src/routes/budgets.ts` `PUT /` | 攻撃者は自分のセッションで、被害者の費目 UUID を推測または入手し `categoryId` に指定して予算を登録する。FK は `categories(id)` のみのため INSERT が通る。 | 攻撃者の予算行に被害者の費目が紐づき、一覧 JOIN で他ユーザー費目名が表示される可能性。分析・予算実績の意味が壊れる。 | **コードで確認**（`categoryId` の `user_id` 検証なし）。ローカルでユーザー A/B を作り他者 `categoryId` で PUT すれば再現可能（手順は下記）。 | `ensureCategory` と同様に `categories WHERE id=? AND user_id=?` を PUT 前に必須化。予算一覧も `c.user_id = b.user_id` を JOIN に明示。 | **P0** |
| SEC-002 | 固定費 API で他ユーザーの `categoryId` / `paymentMethodId` を指定可能 | **High** | `workers/api/src/routes/recurring.ts` POST/PATCH | SEC-001 と同様に他者の ID を指定して固定費を登録。自動計上で被害者の費目名が攻撃者の取引に載る。 | 誤った固定費計上、他者メタデータの漏えい、集計の信頼性低下。 | **コードで確認**（ownership チェックなし）。 | 作成・更新前に category / payment_method の `user_id` 一致を検証。 | **P0** |
| SEC-003 | 取引 API で `paymentMethodId` の所有者検証なし | **Medium** | `workers/api/src/routes/transactions.ts` POST/PATCH | 他ユーザーの支払方法 ID を指定して取引を登録。 | 支払方法名が他者のものと混在、二重計上フラグ等の意味が誤る可能性。 | **コードで確認**（`ensureCategory` はあるが payment は未検証）。 | `payment_methods WHERE id=? AND user_id=?` を追加。 | **P1** |
| SEC-004 | カード ingest に送信元・`notification_sources` 検証がない | **High** | `workers/api/src/routes/ingest.ts`、`packages/shared/src/parsers/*`、DB `notification_sources`（UI 未実装） | `card_ingest` トークンを入手した第三者（またはトークン漏洩時）が、SMBC 等のフォーマットを模した `rawBody` を POST する。 | 偽のカード利用として仮登録取引が混入。金額・店舗のインフレ攻撃。 | **コードで確認**（パースのみ）。トークンがあればローカル curl で再現可能。 | ユーザー設定の送信元パターン照合、異常金額・頻度の閾値、確認待ちステータス強制。`notification_sources` の管理 API/UI。 | **P0**（一般公開時） / **P1**（単独利用・トークン厳重管理時） |
| SEC-005 | ログイン・登録にレート制限なし | **Medium** | `workers/api/src/routes/auth.ts`、`webauthn.ts` | 同一 IP からパスワード総当たり、または登録 flooding。 | アカウント乗っ取り、DB・メール枠の浪費、サービス妨害。 | **コードで確認**（ingest のみレート制限）。設計書とは不一致。 | Cloudflare WAF / Turnstile、または D1・KV で IP+メール単位のスロットル。 | **P1** |
| SEC-006 | CORS が任意の `*.pages.dev` を許可（credentials あり） | **Medium** | `workers/api/src/index.ts` | 攻撃者が悪意ある Pages プロジェクトを `evil.pages.dev` にデプロイし、被害者を誘導。同一サイト種別のため将来設定ミスと組み合わせたリスク。 | セッション Cookie 付きのクロスオリジン API 呼び出し（ブラウザが許可した場合のデータ窃取・操作）。 | **コードで確認**（`origin.endsWith('.pages.dev')`）。 | 本番は環境変数で許可オリジンを明示列挙（例: `https://<your-project>.pages.dev` のみ）。 | **P1** |
| SEC-007 | セキュリティヘッダー（HSTS・CSP・X-Content-Type-Options 等）未設定 | **Medium** | Worker 全体、Pages 静的配信 | XSS が別経路で入った場合の影響拡大、MIME スニッフィング。 | セッション窃取、フィッシング補助。 | **リポジトリ内に `_headers` / middleware なし**で確認。 | Pages `public/_headers` + Worker で `secureHeaders`（CSP は Vite ビルドに合わせ調整）。 | **P1** |
| SEC-008 | WebAuthn ログイン verify が複数パスキー時に誤った credential を参照 | **High** | `workers/api/src/routes/webauthn.ts` `login/verify` | ユーザーがパスキーを 2 本以上登録しているとき、DB の `.first()` が `response.id` と一致しない行を使い検証失敗、または理論上誤検証リスク。 | 正規ユーザーがログイン不能。実装バグによる認証迂回の余地を調査すべき。 | **コードで確認**（159–163 行付近で `user_id` のみで 1 件取得）。 | `credential_id = response.id` で行を特定してから `verifyAuthenticationResponse`。 | **P0** |
| SEC-009 | WebAuthn / パスキー登録前ログインでメール列挙 | **Low** | `webauthn.ts` `login/options` | 存在するメールと存在しないメールで 404 / 400 が分かれる。 | 登録ユーザーのメールアドレスが漏える。 | **コードで確認**（パスワードログインは統一 401）。 | 存在有無に関わらず同じ応答時間・メッセージ、または常にダミーオプション返却。 | **P2** |
| SEC-010 | ingest トークン発行で `scopes` に任意文字列を許可 | **Low** | `ingestionTokens.ts` POST | クライアントが存在しない scope のみのトークンを発行し混乱させる、または将来 scope 追加時の互換問題。 | 運用混乱、将来の権限モデル破綻。 | **コードで確認**（Zod なし）。 | 許可リスト `['shortcut','card_ingest']` で検証。 | **P2** |
| SEC-011 | ingest レート制限が非原子的で突発的に上限超過しうる | **Low** | `middleware/ingestAuth.ts` | 並列リクエストで分あたり 60 回を超える。 | スパム登録の余地がわずかに拡大。 | **コードで確認**（INSERT 後 SELECT）。 | D1 で条件付き UPDATE または Workers 側 KV カウンタ。 | **P3** |
| SEC-012 | バックアップ import のスナップショット行検証が弱い | **Medium** | `packages/shared/src/schemas/backup.ts`、`backupImport.ts` | 細工した JSON で型外フィールド・巨大配列を送り、サーバー負荷や意図しないデータ混入。 | DoS 気味の負荷、データ破壊（置換 import の性質上深刻）。 | **スキーマは `z.record(z.unknown())` レベル**で確認。 | 行ごとの厳格 Zod、件数上限、トランザクション。 | **P2** |
| SEC-013 | バックアップ export API が平文 JSON を返す | **Low** | `routes/backup.ts` GET `/export` | HTTPS 截関連のリスク下でスナップショットが平文。UI は暗号化ダウンロードを推奨。 | 中間者による家計データ窃取（HTTPS 前提では低め）。 | **仕様として確認**（`BackupPage` でクライアント暗号化）。 | ドキュメントで「必ず暗号化保存」を強調。任意でサーバー側は export を廃止しクライアント組み立てのみ。 | **P3** |
| SEC-014 | 公開登録無制限 | **Low** | `auth.ts` `/register` | ボットによる大量アカウント作成。 | D1 容量・Worker 制限の消費。 | **コードで確認**。 | 招待制フラグ、Turnstile、管理者承認。 | **P2**（一般公開時 **P1**） |
| SEC-015 | `SESSION_SECRET` 環境変数が未使用 | **Low** | `env.ts`、README | 運用者が秘密を設定したがアプリが使わず、偽の安心感。 | 設定ミス・将来の署名実装との齟齬。 | **参照なし**で確認。 | 削除するか、セッション署名/HMAC に実際に使用。 | **P3** |
| SEC-016 | `ingestion_tokens.token_hash` に UNIQUE 制約なし | **Low** | `migrations/d1/0001_init.sql` | 理論上はハッシュ衝突で別トークンが同一行に—実質は極めて低確率。 | 認証混乱。 | **スキーマで確認**。 | UNIQUE インデックス追加。 | **P3** |
| SEC-017 | 設計（Argon2）と実装（PBKDF2）の差 | **Low** | `crypto.ts`、設計書 | オフライン総当たりに対する耐性が設計より弱い可能性。 | パスワードハッシュ漏洩時のリスク増。 | **実装確認**。 | Argon2id へ移行（Workers 対応ライブラリ選定）または設計書を PBKDF2 に更新。 | **P3** |

---

## 再現手順例（ローカルのみ・SEC-001）

1. `pnpm dev:api` / `pnpm dev:web`、D1 マイグレーション適用済みであること。
2. ユーザー B でログインし、費目一覧 API から任意の `categoryId` を控える。
3. ユーザー A でログインし、`PUT /api/v1/budgets` に B の `categoryId` を含む body を送信する。
4. A の予算一覧に B の費目名が JOIN 表示されうる（意図しないテナント境界越え）。

**注意**: 上記は自分のテスト環境でのみ実施すること。

---

## 推奨対応ロードマップ（案）

| 優先度 | ID | 概要 |
| --- | --- | --- |
| P0 | SEC-001, SEC-002, SEC-008 | テナント境界・認証の正確性 |
| P0/P1 | SEC-004 | カード偽装（公開範囲に応じて） |
| P1 | SEC-003, SEC-005, SEC-006, SEC-007 | 防御の層・運用前提 |
| P2 | SEC-009–010, SEC-012, SEC-014 | ハードニング |
| P3 | SEC-011, SEC-013, SEC-015–017 | 改善・文書整合 |

---

## 修正後のフォローアップ

1. 開発者承認のうえ修正を実施したら、[implementation-progress.md](./implementation-progress.md) の「Phase 7 以降の修正メモ」に記録する。
2. 重要な修正後は本レポートを **Rev.2** として再監査し、「対応済」列を追加することを推奨する。

---

## Rev.2 — 改修後（2026-12-19）

ロードマップに従いコード改修を実施。再テスト: `pnpm test`、マイグレーション `0005` 適用後に `pnpm test:e2e`。

| ID | 対応状況 | 概要 |
| --- | --- | --- |
| SEC-001 | 対応済 | 予算 PUT で `categoryOwnedByUser`、一覧 JOIN に `c.user_id = b.user_id` |
| SEC-002 | 対応済 | 固定費 POST/PATCH で費目・支払方法の ownership 検証 |
| SEC-003 | 対応済 | 取引 POST/PATCH で `paymentMethodOwnedByUser` |
| SEC-004 | 対応済 | `senderEmail` 必須、既定 `notification_sources` シード + 照合 API、金額上限 |
| SEC-005 | 対応済 | `auth_rate_buckets`、login/register/webauthn options レート制限 |
| SEC-006 | 対応済 | `ALLOWED_ORIGINS` 列挙（任意 `*.pages.dev` 廃止） |
| SEC-007 | 対応済 | Worker `secureHeaders`、`apps/web/public/_headers` |
| SEC-008 | 対応済 | `login/verify` で `credential_id = response.id` |
| SEC-009 | 対応済 | パスキー options 失敗時は統一 401 |
| SEC-010 | 対応済 | `createIngestionTokenSchema` 許可スコープのみ |
| SEC-011 | 対応済 | `consumeMinuteRateLimit` 原子更新パターン |
| SEC-012 | 対応済 | `backupSnapshotSchema` 行スキーマ + 件数上限 |
| SEC-013 | 対応済 | `backup-and-testing.md` に暗号化保存を明記 |
| SEC-014 | 対応済 | `REGISTRATION_DISABLED=true` で登録拒否 |
| SEC-015 | 対応済 | セッション hash に `SESSION_SECRET` HMAC |
| SEC-016 | 対応済 | `idx_ingestion_tokens_hash` UNIQUE（`0005`） |
| SEC-017 | 対応済 | セキュリティ設計書を PBKDF2 実装に合わせて更新 |

> **注記（Rev.3）**: Rev.2 の「対応済」はロードマップ実装完了を指す。再監査では SEC-004・005・007・009・011・012 を **Partial** と再判定（詳細は Rev.3 表）。

---

## Rev.3 — 改修後再監査（2026-12-19）

**方法**: Rev.2 改修コードの静的レビュー、SEC-001〜017 の実装有無確認、`pnpm test` 実行。本番・他者データへの攻撃は行っていない。

### 再監査サマリ

| 判定 | 件数 |
| --- | --- |
| **Closed（意図どおり修正）** | 11 |
| **Partial（残リスク・仕様上の限界）** | 6（当初 17 件のうち） |
| **Open（当初 17 件で未修正）** | 0 |
| **新規指摘** | 8（SEC-NEW-001〜008） |

### SEC-001〜017 再判定

| ID | Rev.3 判定 | 確認内容 |
| --- | --- | --- |
| SEC-001 | **Closed** | `budgets.ts` PUT で `categoryOwnedByUser`、GET JOIN `c.user_id = b.user_id` |
| SEC-002 | **Closed** | `recurring.ts` POST/PATCH で費目・支払方法 ownership |
| SEC-003 | **Closed** | `transactions.ts` POST/PATCH で `paymentMethodOwnedByUser` |
| SEC-004 | **Partial** | `senderEmail` + `notification_sources` + 金額上限 + `pending`。**残:** 差出人は API クライアント申告のみ。`card_ingest` トークン + 既定パターン知識で偽本文 POST 可能（メール真正性は iOS ショートカット連携の信頼境界に依存） |
| SEC-005 | **Partial** | login / register / webauthn **options** にレート制限。**残:** `login/verify` 無制限、register は IP のみ（メール単位なし） |
| SEC-006 | **Closed** | `cors.ts` + `ALLOWED_ORIGINS`、任意 `*.pages.dev` 廃止 |
| SEC-007 | **Partial** | Worker `secureHeaders()`、`apps/web/public/_headers`（CSP 等）。**残:** Pages 側 HSTS 未記載（Cloudflare 任せ）、API と別ホスト時は CSP `connect-src` 要調整 |
| SEC-008 | **Closed** | `login/verify` が `credential_id = response.id` で 1 件特定 |
| SEC-009 | **Partial** | 失敗時 `login/options` は統一 401。**残:** 成功時 `userId` 返却、register 409、verify の 404/401 差 |
| SEC-010 | **Closed** | `createIngestionTokenSchema` |
| SEC-011 | **Partial** | `consumeMinuteRateLimit` の UPDATE 先行パターン。**残:** 極小の並列 overshoot 理論値 |
| SEC-012 | **Partial** | 行 Zod + 件数上限。**残:** トランザクション一括置換なし、スナップショット内 FK 閉包・`userId` 一致未検証（SEC-NEW-002） |
| SEC-013 | **Closed**（仕様） | 平文 export 継続、ドキュメントで暗号化保存を義務化 |
| SEC-014 | **Closed**（フラグ） | `REGISTRATION_DISABLED=true` |
| SEC-015 | **Closed** | `hashSessionToken` + `SESSION_SECRET` |
| SEC-016 | **Closed** | `0005` UNIQUE `token_hash` |
| SEC-017 | **Closed** | 設計書 PBKDF2、セッション HMAC 文言を Rev.3 で追記 |

### 新規指摘（改修後）

| ID | 脆弱性 | 深刻度 | 対象箇所 | 攻撃シナリオ | 想定被害 | 再現確認 | 推奨対策 | 修正優先度 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SEC-NEW-001 | バックアップ import が DELETE 後に分割 INSERT（非原子） | **High** | `backupImport.ts` | 巨大／不正スナップショットで INSERT 途中失敗 | 家計データが空または欠損したまま | コードで確認（`batch` DELETE → chunked insert） | 全検証後に `db.batch` 一括、または失敗時ロールバック／事前コピー | **P1** |
| SEC-NEW-002 | import 時の category/payment FK 閉包・テナント検証なし | **Medium** | `backupImport.ts`、`backup.ts` | 他ユーザー `categoryId` を含む JSON を import | JOIN で他者費目名表示など | コードで確認 | スナップショット内 ID 集合の閉包検証、`row.userId` とセッション一致 | **P1** |
| SEC-NEW-003 | 履歴・集計 JOIN に tenant ガードなし | **Low** | `transactions.ts`、`summary.ts`、`analyticsDashboard.ts` | 改修前／import 汚染データで他者費目名が JOIN 表示 | 費目名などの漏えい | コードで確認 | `AND c.user_id = t.user_id`（payment も同様） | **P2** |
| SEC-NEW-004 | WebAuthn `login/verify` レート制限なし | **Low** | `webauthn.ts` | verify エンドポイントへの高頻度 POST | CPU 負荷・細粒度ブルート | コードで確認 | options と同様の bucket | **P2** |
| SEC-NEW-005 | shortcut ingest に金額上限なし | **Low** | `ingest.ts` `/transaction` | 極端な `amountYen` で DB・UI 負荷 | 誤登録・表示異常 | コードで確認 | カード同様の上限定数 | **P3** |
| SEC-NEW-006 | メール／ユーザー列挙の残存 | **Low** | `auth.ts`、`webauthn.ts` | register 409、passkey 成功時 `userId` | アカウント存在の推測 | コードで確認 | 一般公開時は Turnstile／統一レスポンス | **P2** |
| SEC-NEW-007 | merchant ルールの category 未検証 | **Low** | `ingest.ts` | import 汚染ルール経由の誤費目 | 誤仕分け | コードで確認 | ingest 時 `categoryOwnedByUser` | **P3** |
| SEC-NEW-008 | 設計書とセッション実装の記述ずれ | **Info** | `06-security-design.md` | — | 運用誤解 | Rev.3 で HMAC 文言修正 | — | **対応済** |

### 改修後も有効な良い点（更新）

- セッション: 平文 Cookie、DB は **HMAC-SHA256（SESSION_SECRET）**、HttpOnly / SameSite=Lax
- 書き込み API: 予算・固定費・取引で **ownership 検証**
- Ingest: トークンハッシュ UNIQUE、Bearer + scope、分間レート制限（改善後パターン）
- SQL: プリペアドステートメント（ユーザー入力の SQL 連結なし）
- XSS 回避: アプリコードに `dangerouslySetInnerHTML` なし

### 推奨フォローアップ（Rev.3）

| 優先度 | 対象 | 内容 |
| --- | --- | --- |
| P1 | SEC-NEW-001, SEC-NEW-002, SEC-004 運用 | バックアップ原子化・FK 閉包。カード ingest は「トークン厳重管理＋ユーザー確認」運用を README に明記 |
| P2 | SEC-NEW-003, SEC-NEW-004, SEC-NEW-006, SEC-005 残 | JOIN テナントガード、verify レート制限 |
| P3 | SEC-NEW-005, SEC-NEW-007, SEC-011 残 | 金額上限、ルール検証 |

### SEC-001 再現手順（改修後）

上記「再現手順例」の手順 3 で他者 `categoryId` を PUT した場合、**400（費目が無効）** となり再現しない想定。ローカルで確認する場合のみ実施すること。

---

## Rev.4 — フォローアップ改修（2026-12-19）

Rev.3「推奨フォローアップ」に沿って実装。再テスト: `pnpm test`（31+3）、`pnpm test:e2e` 成功。

### 対応一覧

| 対象 | 対応状況 | 実装概要 |
| --- | --- | --- |
| SEC-NEW-001 | **対応済** | import 失敗時に直前スナップショットへロールバック（`buildBackupSnapshot` → `replaceUserBookkeepingData` 再実行） |
| SEC-NEW-002 / SEC-012 | **対応済** | `assertBackupSnapshotImportable`（`packages/shared`）で tenant 一致 + FK 閉包。import 前に必須 |
| SEC-004 運用 | **対応済** | README・`shortcuts-apple-mail.md` にトークン管理・確認待ち確認を明記 |
| SEC-NEW-003 | **対応済** | `transactions` / `summary` / `analyticsDashboard` の JOIN に `user_id` ガード |
| SEC-NEW-004 / SEC-005 残 | **対応済** | `rateLimitWebAuthnVerify`、register を IP + メール単位 |
| SEC-NEW-006 | **対応済** | register 409 メッセージ一般化、passkey `login/options` から `userId` 削除、verify は credential からユーザ特定、失敗は統一 401 |
| SEC-NEW-005 | **対応済** | shortcut ingest に `MAX_SHORTCUT_INGEST_AMOUNT_YEN` |
| SEC-NEW-007 | **対応済** | カード ingest の merchant ルール適用時 `categoryOwnedByUser` |
| SEC-007 残 | **対応済** | Pages `_headers` に HSTS |
| SEC-011 残 | **改善** | レート制限後に `request_count <= max` を再確認 |

### Rev.3 新規指摘の残存

| ID | 状態 | 備考 |
| --- | --- | --- |
| SEC-NEW-001 | Closed（実務上） | D1 の真の単一トランザクションは不可。**削除後 insert 失敗時のロールバック**でデータ空リスクを低減。ロールバック自体が失敗した場合は運用介入（D1 Time Travel） |
| SEC-004 | Partial（設計上） | メール真正性は iOS ショートカット境界に依存。運用ドキュメントで受容 |
| SEC-NEW-006 | Partial | register 409 は存続（メッセージは一般化）。Turnstile 等は将来 |

### 変更ファイル（主要）

- `packages/shared/src/backupImportValidate.ts`
- `workers/api/src/services/backupImport.ts`
- `workers/api/src/routes/webauthn.ts`、`auth.ts`
- `workers/api/src/middleware/authRateLimit.ts`、`rateLimitBucket.ts`
- `apps/web/src/lib/api.ts`、`LoginPage.tsx`

---

*Rev.1 — 初回監査（自動修正なし）*