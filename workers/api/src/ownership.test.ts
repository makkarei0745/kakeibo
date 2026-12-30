import { describe, expect, it, vi } from 'vitest';
import { categoryOwnedByUser } from './ownership';

describe('categoryOwnedByUser', () => {
  it('returns false when category belongs to another user', async () => {
    const db = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(null),
        }),
      }),
    } as unknown as D1Database;

    const ok = await categoryOwnedByUser(db, 'user-b', 'cat-a', 'expense');
    expect(ok).toBe(false);
  });

  it('returns true for matching expense category', async () => {
    const db = {
      prepare: vi.fn().mockReturnValue({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue({ kind: 'expense' }),
        }),
      }),
    } as unknown as D1Database;

    const ok = await categoryOwnedByUser(db, 'user-a', 'cat-a', 'expense');
    expect(ok).toBe(true);
  });
});