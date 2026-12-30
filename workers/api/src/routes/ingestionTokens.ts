import { createIngestionTokenSchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { randomId, sha256Hex } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';

function generatePlainToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const ingestionTokenRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

ingestionTokenRoutes.use('*', requireSession);

ingestionTokenRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, name, scopes, last_used_at AS lastUsedAt, created_at AS createdAt, revoked_at AS revokedAt
     FROM ingestion_tokens WHERE user_id = ? ORDER BY created_at DESC`,
  )
    .bind(c.get('userId'))
    .all();
  return c.json({ tokens: results ?? [] });
});

ingestionTokenRoutes.post('/', async (c) => {
  const parsed = createIngestionTokenSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力を確認してください。' } }, 400);
  }
  const name = parsed.data.name?.trim() || 'iPhoneショートカット';
  const scopes = parsed.data.scopes?.length ? parsed.data.scopes : ['shortcut', 'card_ingest'];
  const plain = generatePlainToken();
  const tokenHash = await sha256Hex(plain);
  const id = randomId();
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO ingestion_tokens (id, user_id, name, token_hash, scopes, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, c.get('userId'), name, tokenHash, JSON.stringify(scopes), now)
    .run();
  return c.json({ token: { id, name, scopes, plainToken: plain } }, 201);
});

ingestionTokenRoutes.post('/:id/revoke', async (c) => {
  const now = new Date().toISOString();
  const res = await c.env.DB.prepare(
    `UPDATE ingestion_tokens SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL`,
  )
    .bind(now, c.req.param('id'), c.get('userId'))
    .run();
  if (!res.meta.changes) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'トークンが見つかりません。' } }, 404);
  }
  return c.json({ ok: true });
});