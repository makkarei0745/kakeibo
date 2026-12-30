import { putNotificationSourcesSchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { randomId } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';
import { ensureNotificationSourcesSeeded } from '../services/notificationSources';

export const notificationSourceRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

notificationSourceRoutes.use('*', requireSession);

notificationSourceRoutes.get('/', async (c) => {
  const userId = c.get('userId');
  await ensureNotificationSourcesSeeded(c.env.DB, userId);
  const { results } = await c.env.DB.prepare(
    `SELECT id, provider, sender_pattern AS senderPattern, enabled, created_at AS createdAt
     FROM notification_sources WHERE user_id = ? ORDER BY provider, created_at`,
  )
    .bind(userId)
    .all();
  return c.json({ sources: results ?? [] });
});

notificationSourceRoutes.put('/', async (c) => {
  const parsed = putNotificationSourcesSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const userId = c.get('userId');
  const now = new Date().toISOString();
  await c.env.DB.prepare(`DELETE FROM notification_sources WHERE user_id = ?`).bind(userId).run();
  for (const s of parsed.data.sources) {
    await c.env.DB.prepare(
      `INSERT INTO notification_sources (id, user_id, provider, sender_pattern, enabled, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        s.id ?? randomId(),
        userId,
        s.provider,
        s.senderPattern,
        s.enabled ? 1 : 0,
        now,
      )
      .run();
  }
  return c.json({ ok: true });
});