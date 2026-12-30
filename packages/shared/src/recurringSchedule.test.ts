import { describe, expect, it } from 'vitest';
import { scheduledDateForMonth } from './recurringSchedule';

describe('scheduledDateForMonth', () => {
  it('clamps billing day to month end', () => {
    expect(scheduledDateForMonth(2026, 2, 31)).toBe('2026-02-28');
  });

  it('uses billing day when valid', () => {
    expect(scheduledDateForMonth(2026, 12, 15)).toBe('2026-12-15');
  });

  it('handles leap year February end', () => {
    expect(scheduledDateForMonth(2024, 2, 31)).toBe('2024-02-29');
  });
});