import { anySenderMatches } from '@kakeibo/shared';
import { randomId } from '../crypto';

export const DEFAULT_SENDER_PATTERNS: { provider: 'smbc' | 'jal' | 'paypay'; senderPattern: string }[] =
  [
    { provider: 'smbc', senderPattern: '*@smbc-card.com' },
    { provider: 'smbc', senderPattern: '*@mail3.smbc-card.com' },
    { provider: 'jal', senderPattern: '*@jal.co.jp' },
    { provider: 'jal', senderPattern: '*@jmb.jal.com' },
    { provider: 'paypay', senderPattern: '*@paypay-card.co.jp' },
  ];

export async function seedNotificationSourcesForUser(
  db: D1Database,
  userId: string,
  now: string,
): Promise<void> {
  for (const row of DEFAULT_SENDER_PATTERNS) {
    await db
      .prepare(
        `INSERT INTO notification_sources (id, user_id, provider, sender_pattern, enabled, created_at)
         VALUES (?, ?, ?, ?, 1, ?)`,
      )
      .bind(randomId(), userId, row.provider, row.senderPattern, now)
      .run();
  }
}

export async function ensureNotificationSourcesSeeded(
  db: D1Database,
  userId: string,
): Promise<void> {
  const row = await db
    .prepare(`SELECT 1 FROM notification_sources WHERE user_id = ? LIMIT 1`)
    .bind(userId)
    .first();
  if (!row) {
    await seedNotificationSourcesForUser(db, userId, new Date().toISOString());
  }
}

export async function senderAllowedForProvider(
  db: D1Database,
  userId: string,
  provider: string,
  senderEmail: string,
): Promise<boolean> {
  await ensureNotificationSourcesSeeded(db, userId);
  const { results } = await db
    .prepare(
      `SELECT sender_pattern AS senderPattern FROM notification_sources
       WHERE user_id = ? AND provider = ? AND enabled = 1`,
    )
    .bind(userId, provider)
    .all<{ senderPattern: string }>();
  const patterns = (results ?? []).map((r) => r.senderPattern);
  if (!patterns.length) return false;
  return anySenderMatches(patterns, senderEmail);
}