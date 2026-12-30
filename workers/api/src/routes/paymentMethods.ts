import { createPaymentMethodSchema, updatePaymentMethodSchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { randomId } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';

export const paymentMethodRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

paymentMethodRoutes.use('*', requireSession);

paymentMethodRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, name, kind, sort_order AS sortOrder, excludes_double_count AS excludesDoubleCount
     FROM payment_methods WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY sort_order ASC`,
  )
    .bind(c.get('userId'))
    .all();
  return c.json({ paymentMethods: results ?? [] });
});

paymentMethodRoutes.post('/', async (c) => {
  const parsed = createPaymentMethodSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const dup = await c.env.DB.prepare(
    `SELECT id FROM payment_methods WHERE user_id = ? AND name = ? AND deleted_at IS NULL`,
  )
    .bind(userId, parsed.data.name)
    .first();
  if (dup) {
    return c.json({ error: { code: 'CONFLICT', message: '同じ名前の支払方法があります。' } }, 409);
  }
  const max = await c.env.DB.prepare(
    `SELECT MAX(sort_order) AS m FROM payment_methods WHERE user_id = ?`,
  )
    .bind(userId)
    .first<{ m: number | null }>();
  const now = new Date().toISOString();
  const id = randomId();
  const sortOrder = (max?.m ?? -1) + 1;
  await c.env.DB.prepare(
    `INSERT INTO payment_methods (
      id, user_id, name, kind, excludes_double_count, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      userId,
      parsed.data.name,
      parsed.data.kind,
      parsed.data.excludesDoubleCount ? 1 : 0,
      sortOrder,
      now,
      now,
    )
    .run();
  return c.json(
    {
      paymentMethod: {
        id,
        name: parsed.data.name,
        kind: parsed.data.kind,
        sortOrder,
        excludesDoubleCount: parsed.data.excludesDoubleCount ?? false,
      },
    },
    201,
  );
});

paymentMethodRoutes.patch('/:id', async (c) => {
  const parsed = updatePaymentMethodSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(
    `SELECT id FROM payment_methods WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  )
    .bind(id, userId)
    .first();
  if (!row) {
    return c.json({ error: { code: 'NOT_FOUND', message: '支払方法が見つかりません。' } }, 404);
  }
  const now = new Date().toISOString();
  if (parsed.data.name) {
    await c.env.DB.prepare(`UPDATE payment_methods SET name = ?, updated_at = ? WHERE id = ?`)
      .bind(parsed.data.name, now, id)
      .run();
  }
  if (parsed.data.kind) {
    await c.env.DB.prepare(`UPDATE payment_methods SET kind = ?, updated_at = ? WHERE id = ?`)
      .bind(parsed.data.kind, now, id)
      .run();
  }
  if (parsed.data.sortOrder !== undefined) {
    await c.env.DB.prepare(`UPDATE payment_methods SET sort_order = ?, updated_at = ? WHERE id = ?`)
      .bind(parsed.data.sortOrder, now, id)
      .run();
  }
  if (parsed.data.excludesDoubleCount !== undefined) {
    await c.env.DB.prepare(
      `UPDATE payment_methods SET excludes_double_count = ?, updated_at = ? WHERE id = ?`,
    )
      .bind(parsed.data.excludesDoubleCount ? 1 : 0, now, id)
      .run();
  }
  return c.json({ ok: true });
});

paymentMethodRoutes.delete('/:id', async (c) => {
  const userId = c.get('userId');
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(
    `SELECT id FROM payment_methods WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  )
    .bind(id, userId)
    .first();
  if (!row) {
    return c.json({ error: { code: 'NOT_FOUND', message: '支払方法が見つかりません。' } }, 404);
  }
  const now = new Date().toISOString();
  await c.env.DB.prepare(`UPDATE payment_methods SET deleted_at = ?, updated_at = ? WHERE id = ?`)
    .bind(now, now, id)
    .run();
  return c.json({ ok: true });
});