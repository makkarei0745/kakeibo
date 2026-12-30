import { createTransactionSchema, todayInJst, updateTransactionSchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { randomId } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';
import { paymentMethodOwnedByUser } from '../ownership';
import { upsertMerchantCategoryRule } from '../services/merchantRules';
import { postDueRecurringExpenses } from '../services/recurringPost';

export const transactionRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

transactionRoutes.use('*', requireSession);

async function ensureCategory(
  db: D1Database,
  userId: string,
  categoryId: string | undefined,
  type: string,
): Promise<string | null> {
  if (!categoryId) return type === 'transfer' ? null : 'category required';
  const cat = await db
    .prepare(
      `SELECT kind FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    )
    .bind(categoryId, userId)
    .first<{ kind: string }>();
  if (!cat) return 'invalid category';
  const expected = type === 'income' ? 'income' : 'expense';
  if (type !== 'transfer' && cat.kind !== expected) return 'category kind mismatch';
  return null;
}

transactionRoutes.get('/duplication-candidates', async (c) => {
  const userId = c.get('userId');
  const { results } = await c.env.DB.prepare(
    `SELECT t.id, t.amount_yen AS amountYen, t.transaction_date AS transactionDate,
            t.merchant, t.linked_transaction_id AS linkedTransactionId,
            p.name AS paymentMethodName, p.excludes_double_count AS excludesDoubleCount
     FROM transactions t
     JOIN payment_methods p ON p.id = t.payment_method_id AND p.user_id = t.user_id
     WHERE t.user_id = ? AND t.deleted_at IS NULL AND t.type = 'expense'
       AND t.confirmation_status != 'cancelled'
       AND p.excludes_double_count = 1
       AND (t.linked_transaction_id IS NULL OR t.linked_transaction_id = '')
     ORDER BY t.transaction_date DESC LIMIT 30`,
  )
    .bind(userId)
    .all();
  return c.json({ candidates: results ?? [] });
});

transactionRoutes.get('/:id', async (c) => {
  const userId = c.get('userId');
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(
    `SELECT t.id, t.type, t.amount_yen AS amountYen, t.transaction_date AS transactionDate,
            t.merchant, t.memo, t.category_id AS categoryId, t.payment_method_id AS paymentMethodId,
            t.linked_transaction_id AS linkedTransactionId
     FROM transactions t
     WHERE t.id = ? AND t.user_id = ? AND t.deleted_at IS NULL`,
  )
    .bind(id, userId)
    .first();
  if (!row) return c.json({ error: { code: 'NOT_FOUND', message: '取引が見つかりません。' } }, 404);
  return c.json({ transaction: row });
});

transactionRoutes.get('/', async (c) => {
  const userId = c.get('userId');
  await postDueRecurringExpenses(c.env.DB, userId, todayInJst());

  const from = c.req.query('from');
  const to = c.req.query('to');
  const type = c.req.query('type');
  const categoryId = c.req.query('categoryId');
  const merchant = c.req.query('merchant');
  const limit = Math.min(Number(c.req.query('limit') ?? 50), 100);

  let sql = `
    SELECT t.id, t.type, t.amount_yen AS amountYen, t.transaction_date AS transactionDate,
           t.merchant, t.memo, t.source, t.confirmation_status AS confirmationStatus,
           t.category_id AS categoryId, c.name AS categoryName,
           t.payment_method_id AS paymentMethodId, p.name AS paymentMethodName
    FROM transactions t
    LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
    LEFT JOIN payment_methods p ON p.id = t.payment_method_id AND p.user_id = t.user_id
    WHERE t.user_id = ? AND t.deleted_at IS NULL
      AND t.confirmation_status != 'cancelled'`;
  const binds: (string | number)[] = [userId];
  if (from) {
    sql += ` AND t.transaction_date >= ?`;
    binds.push(from);
  }
  if (to) {
    sql += ` AND t.transaction_date <= ?`;
    binds.push(to);
  }
  if (type === 'expense' || type === 'income') {
    sql += ` AND t.type = ?`;
    binds.push(type);
  }
  if (categoryId) {
    sql += ` AND t.category_id = ?`;
    binds.push(categoryId);
  }
  if (merchant) {
    sql += ` AND t.merchant LIKE ?`;
    binds.push(`${merchant}%`);
  }
  sql += ` ORDER BY t.transaction_date DESC, t.created_at DESC LIMIT ?`;
  binds.push(limit);

  const { results } = await c.env.DB.prepare(sql).bind(...binds).all();
  return c.json({ transactions: results ?? [] });
});

transactionRoutes.post('/', async (c) => {
  const parsed = createTransactionSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  if (parsed.data.type !== 'transfer' && !parsed.data.categoryId) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '費目を選択してください。' } }, 400);
  }
  const err = await ensureCategory(c.env.DB, userId, parsed.data.categoryId, parsed.data.type);
  if (err) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '費目を確認してください。' } }, 400);
  }
  if (
    parsed.data.paymentMethodId &&
    !(await paymentMethodOwnedByUser(c.env.DB, userId, parsed.data.paymentMethodId))
  ) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '支払方法を確認してください。' } }, 400);
  }
  const now = new Date().toISOString();
  const id = randomId();
  await c.env.DB.prepare(
    `INSERT INTO transactions (
      id, user_id, type, amount_yen, transaction_date, category_id, merchant,
      payment_method_id, memo, source, confirmation_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', 'confirmed', ?, ?)`,
  )
    .bind(
      id,
      userId,
      parsed.data.type,
      parsed.data.amountYen,
      parsed.data.transactionDate,
      parsed.data.categoryId ?? null,
      parsed.data.merchant ?? null,
      parsed.data.paymentMethodId ?? null,
      parsed.data.memo ?? null,
      now,
      now,
    )
    .run();

  if (parsed.data.merchant && parsed.data.categoryId) {
    await upsertMerchantCategoryRule(
      c.env.DB,
      userId,
      parsed.data.merchant,
      parsed.data.categoryId,
    );
  }

  return c.json({ transaction: { id, ...parsed.data } }, 201);
});

transactionRoutes.patch('/:id', async (c) => {
  const parsed = updateTransactionSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT type FROM transactions WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  )
    .bind(id, userId)
    .first<{ type: string }>();
  if (!existing) return c.json({ error: { code: 'NOT_FOUND', message: '取引が見つかりません。' } }, 404);

  const type = parsed.data.type ?? existing.type;
  const err = await ensureCategory(c.env.DB, userId, parsed.data.categoryId, type);
  if (err) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '費目を確認してください。' } }, 400);
  }
  if (
    parsed.data.paymentMethodId !== undefined &&
    parsed.data.paymentMethodId !== null &&
    !(await paymentMethodOwnedByUser(c.env.DB, userId, parsed.data.paymentMethodId))
  ) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '支払方法を確認してください。' } }, 400);
  }

  const fields: string[] = [];
  const binds: (string | number | null)[] = [];
  const map: Record<string, string | number | null | undefined> = {
    type: parsed.data.type,
    amount_yen: parsed.data.amountYen,
    transaction_date: parsed.data.transactionDate,
    category_id: parsed.data.categoryId ?? undefined,
    merchant: parsed.data.merchant,
    payment_method_id: parsed.data.paymentMethodId,
    memo: parsed.data.memo,
    confirmation_status: parsed.data.confirmationStatus,
    linked_transaction_id: parsed.data.linkedTransactionId,
  };
  for (const [col, val] of Object.entries(map)) {
    if (val !== undefined) {
      fields.push(`${col} = ?`);
      binds.push(val as string | number | null);
    }
  }
  if (!fields.length) return c.json({ ok: true });
  fields.push('updated_at = ?');
  binds.push(new Date().toISOString());
  binds.push(id, userId);
  await c.env.DB.prepare(
    `UPDATE transactions SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
  )
    .bind(...binds)
    .run();

  const after = await c.env.DB.prepare(
    `SELECT merchant, category_id AS categoryId FROM transactions WHERE id = ? AND user_id = ?`,
  )
    .bind(id, userId)
    .first<{ merchant: string | null; categoryId: string | null }>();
  if (after?.merchant && after.categoryId) {
    await upsertMerchantCategoryRule(c.env.DB, userId, after.merchant, after.categoryId);
  }
  if (
    parsed.data.linkedTransactionId !== undefined &&
    parsed.data.linkedTransactionId !== null
  ) {
    const otherId = parsed.data.linkedTransactionId;
    const other = await c.env.DB.prepare(
      `SELECT id FROM transactions WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    )
      .bind(otherId, userId)
      .first();
    if (other) {
      await c.env.DB.prepare(
        `UPDATE transactions SET linked_transaction_id = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      )
        .bind(id, new Date().toISOString(), otherId, userId)
        .run();
    }
  }
  return c.json({ ok: true });
});

transactionRoutes.delete('/:id', async (c) => {
  const userId = c.get('userId');
  const id = c.req.param('id');
  const now = new Date().toISOString();
  const res = await c.env.DB.prepare(
    `UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  )
    .bind(now, now, id, userId)
    .run();
  if (!res.meta.changes) {
    return c.json({ error: { code: 'NOT_FOUND', message: '取引が見つかりません。' } }, 404);
  }
  return c.json({ ok: true });
});