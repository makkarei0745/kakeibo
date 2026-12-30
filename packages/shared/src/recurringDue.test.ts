import { describe, expect, it } from 'vitest';
import { isRecurringDueInMonth } from './recurringDue';

const monthly = {
  startDate: '2026-01-15',
  endDate: null as string | null,
  intervalUnit: 'month' as const,
  intervalCount: 1,
};

describe('isRecurringDueInMonth', () => {
  it('is due every month from start', () => {
    expect(isRecurringDueInMonth(monthly, '2026-01')).toBe(true);
    expect(isRecurringDueInMonth(monthly, '2026-02')).toBe(true);
  });

  it('is not due before start month', () => {
    expect(isRecurringDueInMonth(monthly, '2025-12')).toBe(false);
  });

  it('respects end month', () => {
    expect(
      isRecurringDueInMonth({ ...monthly, endDate: '2026-03-31' }, '2026-04'),
    ).toBe(false);
  });

  it('supports yearly interval', () => {
    const yearly = {
      startDate: '2024-06-01',
      endDate: null,
      intervalUnit: 'year' as const,
      intervalCount: 1,
    };
    expect(isRecurringDueInMonth(yearly, '2025-06')).toBe(true);
    expect(isRecurringDueInMonth(yearly, '2025-07')).toBe(false);
  });

  it('supports bi-monthly interval', () => {
    const bi = { ...monthly, intervalCount: 2 };
    expect(isRecurringDueInMonth(bi, '2026-01')).toBe(true);
    expect(isRecurringDueInMonth(bi, '2026-02')).toBe(false);
    expect(isRecurringDueInMonth(bi, '2026-03')).toBe(true);
  });
});