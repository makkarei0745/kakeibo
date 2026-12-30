import { createRecurringSchema, updateRecurringSchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { randomId } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';
import { categoryOwnedByUser, paymentMethodOwnedByUser } from '../ownership';

export const recurringRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

recurringRoutes.use('*', requireSession);

recurringRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, name, amount_yen AS amountYen, category_id AS categoryId,
            payment_method_id AS paymentMethodId, billing_day AS billingDay,
            interval_unit AS intervalUnit, interval_count AS intervalCount,
            start_date AS startDate, end_date AS endDate, is_active AS isActive
     FROM recurring_expenses WHERE user_id = ? ORDER BY name`,
  )
    .bind(c.get('userId'))
    .all();
  return c.json({ recurringExpenses: results ?? [] });
});

recurringRoutes.post('/', async (c) => {
  const parsed = createRecurringSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const now = new Date().toISOString();
  const id = randomId();
  const d = parsed.data;
  if (!(await categoryOwnedByUser(c.env.DB, userId, d.categoryId, 'expense'))) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '費目が無効です。' } }, 400);
  }
  if (d.paymentMethodId && !(await paymentMethodOwnedByUser(c.env.DB, userId, d.paymentMethodId))) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '支払方法が無効です。' } }, 400);
  }
  await c.env.DB.prepare(
    `INSERT INTO recurring_expenses (
      id, user_id, name, amount_yen, category_id, payment_method_id, billing_day,
      interval_unit, interval_count, start_date, end_date, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      userId,
      d.name,
      d.amountYen,
      d.categoryId,
      d.paymentMethodId ?? null,
      d.billingDay,
      d.intervalUnit,
      d.intervalCount ?? 1,
      d.startDate,
      d.endDate ?? null,
      d.isActive === false ? 0 : 1,
      now,
      now,
    )
    .run();
  return c.json({ recurringExpense: { id, ...d } }, 201);
});

recurringRoutes.patch('/:id', async (c) => {
  const parsed = updateRecurringSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const id = c.req.param('id');
  const d = parsed.data;
  if (d.categoryId !== undefined && !(await categoryOwnedByUser(c.env.DB, userId, d.categoryId, 'expense'))) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '費目が無効です。' } }, 400);
  }
  if (
    d.paymentMethodId !== undefined &&
    d.paymentMethodId !== null &&
    !(await paymentMethodOwnedByUser(c.env.DB, userId, d.paymentMethodId))
  ) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '支払方法が無効です。' } }, 400);
  }
  const fields: string[] = [];
  const binds: (string | number | null)[] = [];
  const map: Record<string, unknown> = {
    name: d.name,
    amount_yen: d.amountYen,
    category_id: d.categoryId,
    payment_method_id: d.paymentMethodId,
    billing_day: d.billingDay,
    interval_unit: d.intervalUnit,
    interval_count: d.intervalCount,
    start_date: d.startDate,
    end_date: d.endDate,
    is_active: d.isActive === undefined ? undefined : d.isActive ? 1 : 0,
  };
  for (const [col, val] of Object.entries(map)) {
    if (val !== undefined) {
      fields.push(`${col} = ?`);
      binds.push(val as string | number | null);
    }
  }
  if (!fields.length) return c.json({ ok: true });
  fields.push('updated_at = ?');
  binds.push(new Date().toISOString(), id, userId);
  const res = await c.env.DB.prepare(
    `UPDATE recurring_expenses SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
  )
    .bind(...binds)
    .run();
  if (!res.meta.changes) {
    return c.json({ error: { code: 'NOT_FOUND', message: '固定費が見つかりません。' } }, 404);
  }
  return c.json({ ok: true });
});

recurringRoutes.delete('/:id', async (c) => {
  const userId = c.get('userId');
  const id = c.req.param('id');
  const res = await c.env.DB.prepare(`DELETE FROM recurring_expenses WHERE id = ? AND user_id = ?`)
    .bind(id, userId)
    .run();
  if (!res.meta.changes) {
    return c.json({ error: { code: 'NOT_FOUND', message: '固定費が見つかりません。' } }, 404);
  }
  return c.json({ ok: true });
});