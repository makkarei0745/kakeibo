import { describe, expect, it, vi } from 'vitest';
import { consumeMinuteRateLimit } from './middleware/rateLimitBucket';

describe('consumeMinuteRateLimit', () => {
  it('allows first request via insert path', async () => {
    const state = { count: 0 };
    const db = {
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn().mockReturnValue({
          run: vi.fn().mockImplementation(async () => {
            if (sql.includes('UPDATE') && sql.includes('request_count + 1')) {
              if (state.count === 0) return { meta: { changes: 0 } };
              state.count += 1;
              return { meta: { changes: 1 } };
            }
            if (sql.includes('INSERT')) {
              state.count = 1;
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 1 } };
          }),
          first: vi.fn().mockImplementation(async () => ({ request_count: state.count })),
        }),
      })),
    } as unknown as D1Database;

    const ok = await consumeMinuteRateLimit(db, 'ingest', 'token-hash', '2026-12-20T01:00', 5);
    expect(ok).toBe(true);
  });
});