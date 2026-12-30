import { createCategorySchema, updateCategorySchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { randomId } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';

export const categoryRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

categoryRoutes.use('*', requireSession);

categoryRoutes.get('/', async (c) => {
  const kind = c.req.query('kind');
  let sql = `SELECT id, name, kind, sort_order AS sortOrder
             FROM categories WHERE user_id = ? AND deleted_at IS NULL`;
  const binds: string[] = [c.get('userId')];
  if (kind === 'expense' || kind === 'income') {
    sql += ` AND kind = ?`;
    binds.push(kind);
  }
  sql += ` ORDER BY sort_order ASC, name ASC`;
  const { results } = await c.env.DB.prepare(sql).bind(...binds).all();
  return c.json({ categories: results ?? [] });
});

categoryRoutes.post('/', async (c) => {
  const parsed = createCategorySchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const dup = await c.env.DB.prepare(
    `SELECT id FROM categories WHERE user_id = ? AND kind = ? AND name = ? AND deleted_at IS NULL`,
  )
    .bind(userId, parsed.data.kind, parsed.data.name)
    .first();
  if (dup) {
    return c.json({ error: { code: 'CONFLICT', message: '同じ名前の費目があります。' } }, 409);
  }
  const max = await c.env.DB.prepare(
    `SELECT MAX(sort_order) AS m FROM categories WHERE user_id = ? AND kind = ?`,
  )
    .bind(userId, parsed.data.kind)
    .first<{ m: number | null }>();
  const now = new Date().toISOString();
  const id = randomId();
  await c.env.DB.prepare(
    `INSERT INTO categories (id, user_id, name, kind, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, userId, parsed.data.name, parsed.data.kind, (max?.m ?? -1) + 1, now, now)
    .run();
  return c.json({ category: { id, ...parsed.data, sortOrder: (max?.m ?? -1) + 1 } }, 201);
});

categoryRoutes.patch('/:id', async (c) => {
  const parsed = updateCategorySchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const id = c.req.param('id');
  const row = await c.env.DB.prepare(
    `SELECT id FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  )
    .bind(id, userId)
    .first();
  if (!row) return c.json({ error: { code: 'NOT_FOUND', message: '費目が見つかりません。' } }, 404);

  if (parsed.data.name) {
    await c.env.DB.prepare(`UPDATE categories SET name = ?, updated_at = ? WHERE id = ?`)
      .bind(parsed.data.name, new Date().toISOString(), id)
      .run();
  }
  if (parsed.data.sortOrder !== undefined) {
    await c.env.DB.prepare(`UPDATE categories SET sort_order = ?, updated_at = ? WHERE id = ?`)
      .bind(parsed.data.sortOrder, new Date().toISOString(), id)
      .run();
  }
  return c.json({ ok: true });
});

categoryRoutes.delete('/:id', async (c) => {
  const userId = c.get('userId');
  const id = c.req.param('id');
  const now = new Date().toISOString();
  const res = await c.env.DB.prepare(
    `UPDATE categories SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  )
    .bind(now, now, id, userId)
    .run();
  if (!res.meta.changes) {
    return c.json({ error: { code: 'NOT_FOUND', message: '費目が見つかりません。' } }, 404);
  }
  return c.json({ ok: true });
});