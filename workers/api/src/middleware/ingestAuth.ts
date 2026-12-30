import type { Context, Next } from 'hono';
import { sha256Hex } from '../crypto';
import type { Env } from '../env';
import { consumeMinuteRateLimit, currentMinuteBucket } from './rateLimitBucket';

export type IngestVariables = {
  ingestUserId: string;
  ingestTokenHash: string;
};

function maxIngestPerMinute(env: Env): number {
  const n = Number(env.INGEST_MAX_PER_MINUTE);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 60;
}

export async function requireIngestToken(
  c: Context<{ Bindings: Env; Variables: IngestVariables }>,
  next: Next,
) {
  const header = c.req.header('Authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: 'トークンが必要です。' } }, 401);
  }
  const tokenHash = await sha256Hex(token);
  const row = await c.env.DB.prepare(
    `SELECT user_id, scopes FROM ingestion_tokens
     WHERE token_hash = ? AND revoked_at IS NULL`,
  )
    .bind(tokenHash)
    .first<{ user_id: string; scopes: string }>();
  if (!row) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: 'トークンが無効です。' } }, 401);
  }

  const allowed = await consumeMinuteRateLimit(
    c.env.DB,
    'ingest',
    tokenHash,
    currentMinuteBucket(),
    maxIngestPerMinute(c.env),
  );
  if (!allowed) {
    return c.json({ error: { code: 'RATE_LIMIT', message: 'リクエストが多すぎます。' } }, 429);
  }

  await c.env.DB.prepare(`UPDATE ingestion_tokens SET last_used_at = ? WHERE token_hash = ?`)
    .bind(new Date().toISOString(), tokenHash)
    .run();

  c.set('ingestUserId', row.user_id);
  c.set('ingestTokenHash', tokenHash);
  await next();
}

export function tokenAllowsScope(scopesJson: string, scope: string): boolean {
  try {
    const scopes = JSON.parse(scopesJson) as string[];
    return scopes.includes(scope);
  } catch {
    return false;
  }
}