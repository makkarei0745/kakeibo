import { describe, expect, it } from 'vitest';
import { generateAnalysisComments } from './comments';
import { savingsRatePercent } from './compute';

describe('savingsRatePercent', () => {
  it('computes rate with one decimal', () => {
    expect(savingsRatePercent(100_000, 70_000)).toBe(30);
  });

  it('returns null when no income', () => {
    expect(savingsRatePercent(0, 10_000)).toBeNull();
  });
});

describe('generateAnalysisComments', () => {
  it('returns guidance when no data', () => {
    const lines = generateAnalysisComments({
      anchorYm: '2026-12',
      monthlyTotals: [],
      yearlyExpenseTotals: [],
      categoryBreakdown: [],
      categoryTrend: [],
      budgetRows: [],
      fixedVariable: { fixedYen: 0, variableYen: 0 },
      topSpendingDays: [],
      topMerchants: [],
      dataMonthCount: 0,
    });
    expect(lines.length).toBeGreaterThan(0);
    expect(lines[0]).toContain('十分な取引データ');
  });

  it('mentions month-over-month expense change', () => {
    const lines = generateAnalysisComments({
      anchorYm: '2026-12',
      monthlyTotals: [
        { ym: '2026-11', incomeYen: 300_000, expenseYen: 200_000 },
        { ym: '2026-12', incomeYen: 300_000, expenseYen: 208_000 },
      ],
      yearlyExpenseTotals: [],
      categoryBreakdown: [{ categoryId: '1', name: '食費', totalYen: 80_000 }],
      categoryTrend: [],
      budgetRows: [],
      fixedVariable: { fixedYen: 50_000, variableYen: 158_000 },
      topSpendingDays: [],
      topMerchants: [],
      dataMonthCount: 2,
    });
    expect(lines.some((l) => l.includes('前月より'))).toBe(true);
  });
});