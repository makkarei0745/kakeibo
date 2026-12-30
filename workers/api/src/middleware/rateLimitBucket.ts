const TABLE_AUTH = 'auth_rate_buckets';
const TABLE_INGEST = 'ingest_rate_buckets';
const KEY_COL = { auth: 'bucket_key', ingest: 'token_hash' } as const;

type RateTable = 'auth' | 'ingest';

/**
 * 分単位スロットルを原子的に消費。上限に達していると false。
 */
export async function consumeMinuteRateLimit(
  db: D1Database,
  table: RateTable,
  key: string,
  minuteBucket: string,
  maxPerMinute: number,
): Promise<boolean> {
  const col = KEY_COL[table];
  const tableName = table === 'auth' ? TABLE_AUTH : TABLE_INGEST;

  const updated = await db
    .prepare(
      `UPDATE ${tableName} SET request_count = request_count + 1
       WHERE ${col} = ? AND minute_bucket = ? AND request_count < ?`,
    )
    .bind(key, minuteBucket, maxPerMinute)
    .run();
  if ((updated.meta.changes ?? 0) > 0) {
    const afterFirst = await db
      .prepare(`SELECT request_count FROM ${tableName} WHERE ${col} = ? AND minute_bucket = ?`)
      .bind(key, minuteBucket)
      .first<{ request_count: number }>();
    return (afterFirst?.request_count ?? 0) <= maxPerMinute;
  }

  const existing = await db
    .prepare(`SELECT request_count FROM ${tableName} WHERE ${col} = ? AND minute_bucket = ?`)
    .bind(key, minuteBucket)
    .first<{ request_count: number }>();
  if (existing && existing.request_count >= maxPerMinute) return false;

  await db
    .prepare(
      `INSERT INTO ${tableName} (${col}, minute_bucket, request_count) VALUES (?, ?, 1)
       ON CONFLICT(${col}, minute_bucket) DO NOTHING`,
    )
    .bind(key, minuteBucket)
    .run();

  const retry = await db
    .prepare(
      `UPDATE ${tableName} SET request_count = request_count + 1
       WHERE ${col} = ? AND minute_bucket = ? AND request_count < ?`,
    )
    .bind(key, minuteBucket, maxPerMinute)
    .run();
  if ((retry.meta.changes ?? 0) === 0) return false;

  const after = await db
    .prepare(`SELECT request_count FROM ${tableName} WHERE ${col} = ? AND minute_bucket = ?`)
    .bind(key, minuteBucket)
    .first<{ request_count: number }>();
  return (after?.request_count ?? 0) <= maxPerMinute;
}

export function currentMinuteBucket(): string {
  return new Date().toISOString().slice(0, 16);
}