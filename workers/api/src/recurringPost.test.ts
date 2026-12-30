import { describe, expect, it, vi } from 'vitest';
import { postDueRecurringExpenses } from './services/recurringPost';

describe('postDueRecurringExpenses', () => {
  it('skips when occurrence already exists for month', async () => {
    const batch = vi.fn().mockResolvedValue(undefined);
    const db = {
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn().mockReturnValue({
          all: vi.fn().mockImplementation(async () => {
            if (sql.includes('recurring_expenses')) {
              return {
                results: [
                  {
                    id: 'r1',
                    name: '家賃',
                    amount_yen: 10000,
                    category_id: 'c1',
                    payment_method_id: null,
                    billing_day: 1,
                    interval_unit: 'month',
                    interval_count: 1,
                    start_date: '2020-01-01',
                    end_date: null,
                  },
                ],
              };
            }
            return { results: [] };
          }),
          first: vi.fn().mockImplementation(async () => {
            if (sql.includes('recurring_expense_occurrences')) return { id: 'occ' };
            return null;
          }),
        }),
      })),
      batch,
    } as unknown as D1Database;

    const posted = await postDueRecurringExpenses(db, 'u1', '2026-12-15');
    expect(posted).toBe(0);
    expect(batch).not.toHaveBeenCalled();
  });
});