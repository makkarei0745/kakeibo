import { describe, expect, it } from 'vitest';
import {
  formatDateInJst,
  listMonthsEndingAt,
  monthRange,
  prevYm,
  shiftYm,
  weekdayLabelJa,
  yearRange,
} from './date';

describe('formatDateInJst', () => {
  it('uses Asia/Tokyo calendar date', () => {
    const utc = new Date('2026-12-31T15:00:00.000Z');
    expect(formatDateInJst(utc)).toBe('2027-01-01');
  });
});

describe('monthRange', () => {
  it('returns correct last day for leap year February', () => {
    expect(monthRange('2024-02')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
  });

  it('returns correct last day for non-leap February', () => {
    expect(monthRange('2025-02')).toEqual({ from: '2025-02-01', to: '2025-02-28' });
  });
});

describe('shiftYm', () => {
  it('steps across year boundary', () => {
    expect(shiftYm('2025-12', 1)).toBe('2026-01');
    expect(prevYm('2026-01')).toBe('2025-12');
  });
});

describe('listMonthsEndingAt', () => {
  it('returns count months ending at anchor', () => {
    expect(listMonthsEndingAt('2026-03', 3)).toEqual(['2026-01', '2026-02', '2026-03']);
  });
});

describe('yearRange', () => {
  it('covers full calendar year', () => {
    expect(yearRange(2026)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });
});

describe('weekdayLabelJa', () => {
  it('labels weekday in Japanese', () => {
    expect(weekdayLabelJa('2026-12-17')).toMatch(/木/);
  });
});