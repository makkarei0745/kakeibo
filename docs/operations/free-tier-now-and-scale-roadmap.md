# 無料運用（いま）と、有料・大人数化のロードマップ

設計上の「無料」とは **Cloudflare の無料プラン（Pages / Workers / D1）で運用する** ことです。  
**ドメイン名（`○○.com`）の年間登録料** は別で、なくても家計簿は動かせます（`*.pages.dev` から開始）。

---

## いま（無料・個人〜少人数）やること

### 1. すでにできている／進行中の前提

| 項目 | 状態の目安 |
| --- | --- |
| GitHub `kakeibo` | コード管理 |
| D1 `kakeibo` | 作成・マイグレーション済み |
| Worker `kakeibo-api` | デプロイ済み |
| Pages | `apps/web/dist` をビルド・公開、`https://<project>.pages.dev` |

### 2. Pages ビルド設定（再確認）

| 項目 | 値 |
| --- | --- |
| Build command | `pnpm install && pnpm --filter @kakeibo/web build` |
| Build output directory | **`apps/web/dist`**（空欄にしない） |
| Deploy command | 空、または `exit 0`（`npx wrangler deploy` は Worker 用なので **NG**） |
| `PNPM_VERSION` | `12.29.0`（推奨） |

### 3. Worker の環境（無料のまま）

```bash
cd workers/api
pnpm exec wrangler secret put SESSION_SECRET   # 未設定なら
```

ダッシュボードまたは `wrangler.toml` の `[vars]`:

- `ALLOWED_ORIGINS` = `https://<あなたの-project>.pages.dev`
- `REGISTRATION_DISABLED` = `true`（知らない人の新規登録を止める）

パスキー本番用（**ホストは Pages のホスト名**）:

```bash
pnpm exec wrangler secret put WEBAUTHN_RP_ID     # <project>.pages.dev（https なし）
pnpm exec wrangler secret put WEBAUTHN_ORIGIN    # https://<project>.pages.dev
pnpm exec wrangler deploy
```

### 4. 同じ `pages.dev` で `/api` を通す（ログインに必須・ドメイン不要）

アプリは `https://<project>.pages.dev/api/v1/...` にアクセスします。  
**`kakeibo-api.*.workers.dev` だけ**では Cookie が別オリジンになり、ログインが壊れます。

`/api/*` は **`apps/web/public/_worker.js`**（ビルド後 `dist/_worker.js`）または **`functions/`** で Worker `kakeibo-api` に転送します。

**Pages プロジェクト名: `Kakeibo`**（URL は多くの場合 `https://kakeibo.pages.dev`）

1. GitHub に `functions/`・`wrangler.toml`（ルート）・`apps/web/public/_routes.json` を **push**
2. **Settings → Builds** の **Root directory** は **空**（リポジトリルート）。`apps/web` だけの場合は `apps/web/functions/` も参照される
3. **Workers & Pages** → **Kakeibo** → **Settings** → **Bindings**
3. **Add** → **Service binding**
   - **Variable name**: `KAKEIBO_API`（コードと一致させる）
   - **Service**: `kakeibo-api`
   - Production / Preview 両方に付ける
4. **Deployments** → 最新を **Retry**（バインディングは再デプロイ後に有効）

確認（**ダッシュボードの Production URL** に置き換え。`kakeibo.pages.dev` と違うことがあります）:

- `https://<Production>/api/health` → `{"ok":true}`（HTML や 404 なら API 未到達）
- `https://<Production>/` でログイン

ログインが「リクエストに失敗しました」だけのとき:

1. `/api/health` が JSON の `ok` か確認（SPA の HTML なら `_routes.json` で `/api` を exclude していないか確認 — **`include` は `/api/*` のみ**が正しい）
2. **Bindings** の Variable が **`KAKEIBO_API`** か（`API` など別名は NG）
3. Worker の **`ALLOWED_ORIGINS`** = `https://<Production>`（末尾スラッシュなし）
4. 本番 D1 にユーザーが無い → 先に **新規登録**（`REGISTRATION_DISABLED` が `true` なら Worker 変数を外す）
5. **`SESSION_SECRET`** が Worker に設定済みか

カスタムドメインがなくても、**Pages ホスト + Service binding** で無料運用できます。

### 5. 無料枠のざっくり上限（個人利用向け）

出典: [phase1/02-system-architecture.md](../phase1/02-system-architecture.md)

| リソース | Free の目安 |
| --- | --- |
| Workers | 10 万リクエスト/日（アカウント） |
| Cron | アカウントあたり 5 本まで |
| D1 | 読 500 万行/日、書 10 万行/日、DB 合計 5GB |

家族・個人の家計簿なら十分なことが多いです。分析の全表スキャンは避ける設計です。

### 6. 確認チェックリスト

- [ ] `https://<project>.pages.dev/` で「家計簿」UI
- [ ] `https://<project>.pages.dev/api/health` が OK（中継設定後）
- [ ] 登録・ログイン（WebAuthn シークレットとオリジン一致）
- [ ] `REGISTRATION_DISABLED=true` で第三者の勝手な登録ができない

---

## 将来：お金を払って大人数が使えるようにするステップ

**順番の目安**です。人数・トラフィックに応じて途中からでも構いません。

### ステップ 0 — 現状の整理（無料のまま）

- [ ] 本番 URL を `pages.dev` かカスタムドメインか決める
- [ ] `docs/phase7-security-audit-report.md` の P0 項目が直っているか確認
- [ ] GitHub Actions CI が緑（`pnpm test` / build / E2E）
- [ ] 運用者だけが登録できる状態（`REGISTRATION_DISABLED`）

### ステップ 1 — カスタムドメイン（**ホスティングは無料のまま**）

| 内容 | 費用 |
| --- | --- |
| `○○.com` などをレジストラで取得 | **年 1,000〜2,000 円前後**（TLD による） |
| Cloudflare DNS / Pages Custom domain / HTTPS | **0 円**（Free プラン） |
| Worker Route `kakeibo.example.com/api/*` | **0 円**（Zone が必要） |

やること:

1. ドメイン取得 → Cloudflare にゾーン追加（ネームサーバー変更）
2. Pages に Custom domain（例: `kakeibo.example.com`）
3. Worker **Domains & Routes** で Route: `kakeibo.example.com/api/*` → `kakeibo-api`
4. `ALLOWED_ORIGINS` / `WEBAUTHN_*` を新 URL に更新して `wrangler deploy`

ショートカットやブックマーク URL を固定したいタイミングで十分です。

### ステップ 2 — 一般公開の「門」の設計（無料〜低コスト）

大人数が **自己登録** できるようにする前:

| 対策 | 目的 | 費用感 |
| --- | --- | --- |
| `REGISTRATION_DISABLED=false` にするか招待制にする | 荒らし登録防止 | 0 円 |
| 既存の認証レート制限の見直し | ブルートフォース対策 | 0 円（実装済みを強化） |
| Cloudflare **Turnstile** | ボット登録対策 | 無料枠あり |
| **WAF** ルール（Pro プラン） | 攻撃トラフィック削減 | 有料プラン |

やること:

- [ ] 公開方針（完全公開 / 招待のみ / 家族限定）を決める
- [ ] 登録 API に Turnstile を載せるか検討
- [ ] ingest トークン・カード通知の abuse 監視

### ステップ 3 — Cloudflare **Workers Paid**（トラフィックが増えたら）

| きっかけ | 例 |
| --- | --- |
| 10 万 req/日 を超える | ユーザー数・ショートカット連携の増加 |
| Cron / CPU 10ms 制限に当たる | 固定費バッチや分析が重い |

やること:

- [ ] ダッシュボードで **Workers Paid**（Usage ベース、最低課金あり）を検討
- [ ] Observability・ログ保持の強化
- [ ] 重い処理の分割（分析はサマリテーブル・キャッシュ）

公式の料金は [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) を都度確認してください。

### ステップ 4 — D1 **有料スケール**

| きっかけ | 例 |
| --- | --- |
| 書き込み 10 万行/日に近づく | 多数ユーザーの取引・ingest |
| DB サイズが 500MB/DB に近い | 長期運用 |

やること:

- [ ] D1 Paid へ移行（読み書き・ストレージの上限緩和）
- [ ] インデックス・月次サマリで読取行数を抑える
- [ ] Time Travel（Free: 7 日）に加え、定期の暗号化バックアップ運用（アプリ内エクスポート）

### ステップ 5 — 信頼性・運用（人数に比例）

| 項目 | 内容 |
| --- | --- |
| ステージング | `wrangler.toml` の `[env.staging]` で本番前確認 |
| 監視 | Workers のエラー率・D1 レイテンシ（ダッシュボード / 有料 Observability） |
| インシデント | `SESSION_SECRET` ローテーション手順、障害時の連絡 |
| データ | アカウント削除（実装済み）とバックアップ復元手順のドキュメント化 |
| 法務・運用 | プライバシーポリシー、利用規約（公開サービス化する場合） |

### ステップ 6 — アーキテクチャの見直し（かなり大規模になったら）

無料〜小規模の **Pages + Worker API** から、必要に応じて:

- Worker に静的アセットを統合（単一オリジン・デプロイ簡素化）
- 読み取り専用レプリカやキャッシュ層
- メール送信・通知の外部サービス（別課金）

まで検討します。現時点のコードベースは **個人〜中小規模の PWA** 向けです。

---

## 費用のイメージ（まとめ）

| 段階 | Cloudflare 月額 | ドメイン | 想定ユーザー |
| --- | --- | --- | --- |
| **いま** | 0 円（Free） | 不要（`pages.dev`） | 自分・家族 |
| **URL をきれいに** | 0 円 | 年数千円 | 同左 |
| **一般公開・中規模** | Workers/D1 従量の可能性 | あれば年更新 | 数十〜数百 |
| **本格サービス** | Paid + WAF 等 | 同上 | 数百以上 |

**実装は最初から無料プラン前提**です。お金がかかるのは主に **(1) ドメイン年額 (2) 無料枠を超えたあとの Cloudflare 従量・有料プラン (3) ボット対策等のオプション** です。

---

## 関連ドキュメント

- [deploy-production.md](../deploy-production.md) — 本番デプロイ手順
- [staging-and-device-checklist.md](../staging-and-device-checklist.md) — 実機確認
- [backup-and-testing.md](../backup-and-testing.md) — バックアップ・テスト
- [phase8-release-and-completion.md](../phase8-release-and-completion.md) — リリース完了観点