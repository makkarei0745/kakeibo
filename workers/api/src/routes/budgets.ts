import { upsertBudgetSchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { randomId } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';
import { categoryOwnedByUser } from '../ownership';

export const budgetRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

budgetRoutes.use('*', requireSession);

budgetRoutes.get('/', async (c) => {
  const ym = c.req.query('ym');
  let sql = `
    SELECT b.id, b.category_id AS categoryId, c.name AS categoryName,
           b.year_month AS yearMonth, b.amount_yen AS amountYen
    FROM budgets b
    JOIN categories c ON c.id = b.category_id AND c.user_id = b.user_id
    WHERE b.user_id = ? AND c.deleted_at IS NULL`;
  const binds: string[] = [c.get('userId')];
  if (ym) {
    sql += ` AND b.year_month = ?`;
    binds.push(ym);
  }
  sql += ` ORDER BY b.year_month DESC, c.sort_order`;
  const { results } = await c.env.DB.prepare(sql).bind(...binds).all();
  return c.json({ budgets: results ?? [] });
});

budgetRoutes.put('/', async (c) => {
  const parsed = upsertBudgetSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const d = parsed.data;
  if (!(await categoryOwnedByUser(c.env.DB, userId, d.categoryId, 'expense'))) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '費目が無効です。' } }, 400);
  }
  const existing = await c.env.DB.prepare(
    `SELECT id FROM budgets WHERE user_id = ? AND category_id = ? AND year_month = ?`,
  )
    .bind(userId, d.categoryId, d.yearMonth)
    .first<{ id: string }>();
  const now = new Date().toISOString();
  if (existing) {
    await c.env.DB.prepare(
      `UPDATE budgets SET amount_yen = ?, updated_at = ? WHERE id = ?`,
    )
      .bind(d.amountYen, now, existing.id)
      .run();
    return c.json({ id: existing.id });
  }
  const id = randomId();
  await c.env.DB.prepare(
    `INSERT INTO budgets (id, user_id, category_id, year_month, amount_yen, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, userId, d.categoryId, d.yearMonth, d.amountYen, now, now)
    .run();
  return c.json({ id }, 201);
});

budgetRoutes.delete('/:id', async (c) => {
  const res = await c.env.DB.prepare(`DELETE FROM budgets WHERE id = ? AND user_id = ?`)
    .bind(c.req.param('id'), c.get('userId'))
    .run();
  if (!res.meta.changes) {
    return c.json({ error: { code: 'NOT_FOUND', message: '予算が見つかりません。' } }, 404);
  }
  return c.json({ ok: true });
});