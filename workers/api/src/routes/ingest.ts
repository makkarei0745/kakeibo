import {
  cardNotificationDedupPayload,
  ingestCardSchema,
  ingestTransactionSchema,
  MAX_CARD_INGEST_AMOUNT_YEN,
  parseCardMailBody,
  shortcutDedupPayload,
  todayInJst,
} from '@kakeibo/shared';
import { categoryOwnedByUser } from '../ownership';
import { senderAllowedForProvider } from '../services/notificationSources';
import { Hono } from 'hono';
import { randomId, sha256Hex } from '../crypto';
import type { Env } from '../env';
import type { IngestVariables } from '../middleware/ingestAuth';
import { requireIngestToken, tokenAllowsScope } from '../middleware/ingestAuth';

export const ingestRoutes = new Hono<{ Bindings: Env; Variables: IngestVariables }>();

async function resolveCategoryId(
  db: D1Database,
  userId: string,
  categoryName: string | undefined,
): Promise<string | null> {
  if (!categoryName) return null;
  const row = await db
    .prepare(
      `SELECT id FROM categories WHERE user_id = ? AND kind = 'expense' AND name = ? AND deleted_at IS NULL`,
    )
    .bind(userId, categoryName)
    .first<{ id: string }>();
  return row?.id ?? null;
}

async function resolvePaymentMethodId(
  db: D1Database,
  userId: string,
  name: string | undefined,
): Promise<string | null> {
  if (!name) return null;
  const row = await db
    .prepare(
      `SELECT id FROM payment_methods WHERE user_id = ? AND name = ? AND deleted_at IS NULL`,
    )
    .bind(userId, name)
    .first<{ id: string }>();
  return row?.id ?? null;
}

ingestRoutes.post('/transaction', requireIngestToken, async (c) => {
  const scopesRow = await c.env.DB.prepare(
    `SELECT scopes FROM ingestion_tokens WHERE token_hash = ?`,
  )
    .bind(c.get('ingestTokenHash'))
    .first<{ scopes: string }>();
  if (!scopesRow || !tokenAllowsScope(scopesRow.scopes, 'shortcut')) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'スコープが不足しています。' } }, 403);
  }

  const parsed = ingestTransactionSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('ingestUserId');
  const d = parsed.data;
  const transactionDate = d.transactionDate ?? todayInJst();
  const dedupKey = d.clientRequestId
    ? await sha256Hex(shortcutDedupPayload(userId, d.clientRequestId))
    : null;

  if (dedupKey) {
    const dup = await c.env.DB.prepare(
      `SELECT id FROM transactions WHERE user_id = ? AND dedup_key = ?`,
    )
      .bind(userId, dedupKey)
      .first();
    if (dup) return c.json({ transactionId: dup.id, deduplicated: true });
  }

  let categoryId = await resolveCategoryId(c.env.DB, userId, d.categoryName);
  if (!categoryId) {
    const fallback = await c.env.DB.prepare(
      `SELECT id FROM categories WHERE user_id = ? AND kind = 'expense' AND deleted_at IS NULL ORDER BY sort_order LIMIT 1`,
    )
      .bind(userId)
      .first<{ id: string }>();
    categoryId = fallback?.id ?? null;
  }
  if (!categoryId) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '費目がありません。' } }, 400);
  }

  const paymentMethodId = await resolvePaymentMethodId(c.env.DB, userId, d.paymentMethodName);
  const now = new Date().toISOString();
  const id = randomId();
  await c.env.DB.prepare(
    `INSERT INTO transactions (
      id, user_id, type, amount_yen, transaction_date, category_id, merchant,
      payment_method_id, memo, source, confirmation_status, dedup_key, created_at, updated_at
    ) VALUES (?, ?, 'expense', ?, ?, ?, ?, ?, ?, 'shortcut', 'confirmed', ?, ?, ?)`,
  )
    .bind(
      id,
      userId,
      d.amountYen,
      transactionDate,
      categoryId,
      d.merchant ?? null,
      paymentMethodId,
      d.memo ?? null,
      dedupKey,
      now,
      now,
    )
    .run();

  return c.json({ transactionId: id, deduplicated: false }, 201);
});

ingestRoutes.post('/card-notification', requireIngestToken, async (c) => {
  const scopesRow = await c.env.DB.prepare(
    `SELECT scopes FROM ingestion_tokens WHERE token_hash = ?`,
  )
    .bind(c.get('ingestTokenHash'))
    .first<{ scopes: string }>();
  if (!scopesRow || !tokenAllowsScope(scopesRow.scopes, 'card_ingest')) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'スコープが不足しています。' } }, 403);
  }

  const parsed = ingestCardSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '本文を確認してください。' } }, 400);
  }

  const userId = c.get('ingestUserId');
  const { provider, rawBody, receivedAt, senderEmail } = parsed.data;
  const allowedSender = await senderAllowedForProvider(c.env.DB, userId, provider, senderEmail);
  if (!allowedSender) {
    return c.json(
      { error: { code: 'FORBIDDEN', message: '差出人が許可リストと一致しません。' } },
      403,
    );
  }
  const notification = parseCardMailBody(provider, rawBody);
  if (!notification) {
    return c.json(
      { error: { code: 'PARSE_FAILED', message: 'メールから金額を読み取れませんでした。' } },
      422,
    );
  }

  if (notification.amountYen > MAX_CARD_INGEST_AMOUNT_YEN) {
    return c.json(
      { error: { code: 'VALIDATION_ERROR', message: '金額が上限を超えています。' } },
      400,
    );
  }
  const transactionDate = notification.transactionDate ?? todayInJst();
  const merchant = notification.merchant;
  const status = 'pending';

  const dedupKey = await sha256Hex(
    cardNotificationDedupPayload(provider, transactionDate, notification.amountYen, merchant),
  );
  const dup = await c.env.DB.prepare(
    `SELECT id FROM transactions WHERE user_id = ? AND dedup_key = ?`,
  )
    .bind(userId, dedupKey)
    .first();
  if (dup) return c.json({ transactionId: dup.id, deduplicated: true, confirmationStatus: status });

  const paymentNames: Record<string, string> = {
    smbc: '三井住友カード',
    jal: 'JALカード',
    paypay: 'PayPayカード',
  };
  const paymentMethodId = await resolvePaymentMethodId(
    c.env.DB,
    userId,
    paymentNames[provider],
  );

  let categoryId: string | null = null;
  if (merchant) {
    const rule = await c.env.DB.prepare(
      `SELECT category_id FROM merchant_category_rules
       WHERE user_id = ? AND merchant_pattern = ?`,
    )
      .bind(userId, merchant)
      .first<{ category_id: string }>();
    const fromRule = rule?.category_id ?? null;
    if (fromRule && (await categoryOwnedByUser(c.env.DB, userId, fromRule, 'expense'))) {
      categoryId = fromRule;
    }
  }
  if (!categoryId) {
    const fallback = await c.env.DB.prepare(
      `SELECT id FROM categories WHERE user_id = ? AND name = 'その他' AND kind = 'expense' AND deleted_at IS NULL`,
    )
      .bind(userId)
      .first<{ id: string }>();
    categoryId = fallback?.id ?? null;
  }
  if (!categoryId) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '費目を設定してください。' } }, 400);
  }

  const now = new Date().toISOString();
  const id = randomId();
  await c.env.DB.prepare(
    `INSERT INTO transactions (
      id, user_id, type, amount_yen, transaction_date, category_id, merchant,
      payment_method_id, memo, source, confirmation_status, dedup_key,
      card_provider, notification_received_at, created_at, updated_at
    ) VALUES (?, ?, 'expense', ?, ?, ?, ?, ?, ?, 'card_notification', ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      userId,
      notification.amountYen,
      transactionDate,
      categoryId,
      merchant,
      paymentMethodId,
      'カード利用通知',
      status,
      dedupKey,
      provider,
      receivedAt ?? now,
      now,
      now,
    )
    .run();

  return c.json({
    transactionId: id,
    deduplicated: false,
    confirmationStatus: status,
    parsed: notification,
  }, 201);
});