import { describe, expect, it } from 'vitest';
import { computeWeeklyBudgetPace, priorWeekRange, startOfWeekJst } from './weeklyBudget';

describe('weeklyBudget', () => {
  it('starts week on Monday when weekStart=1', () => {
    expect(startOfWeekJst('2026-12-17', 1)).toBe('2026-12-14');
  });

  it('computes week allowance from remaining budget', () => {
    const pace = computeWeeklyBudgetPace({
      budgetTotalYen: 100_000,
      expenseYen: 40_000,
      todayJst: '2026-12-17',
      weekStart: 0,
    });
    expect(pace.monthRemainingYen).toBe(60_000);
    expect(pace.weekAllowanceYen).toBeGreaterThan(0);
  });

  it('returns prior week range', () => {
    const r = priorWeekRange('2026-12-17', 1);
    expect(r.from <= r.to).toBe(true);
    expect(r.to < '2026-12-14').toBe(true);
  });
});