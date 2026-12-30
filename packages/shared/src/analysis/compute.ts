import { prevYm, shiftYm } from '../date';
import { formatYen } from '../money';
import type { AnalysisInput, CategoryComparisonRow, MonthTotals } from './types';

export function savingsRatePercent(incomeYen: number, expenseYen: number): number | null {
  if (incomeYen <= 0) return null;
  const balance = incomeYen - expenseYen;
  return Math.round((balance / incomeYen) * 1000) / 10;
}

export function totalsForYm(monthlyTotals: MonthTotals[], ym: string): MonthTotals | undefined {
  return monthlyTotals.find((m) => m.ym === ym);
}

export function categoryComparisons(
  breakdownCurrent: { name: string; totalYen: number }[],
  breakdownPrevMonth: { name: string; totalYen: number }[],
  breakdownPrevYear: { name: string; totalYen: number }[],
): CategoryComparisonRow[] {
  const names = new Set<string>();
  for (const list of [breakdownCurrent, breakdownPrevMonth, breakdownPrevYear]) {
    for (const row of list) names.add(row.name);
  }
  const map = (list: { name: string; totalYen: number }[]) =>
    new Map(list.map((r) => [r.name, r.totalYen]));
  const cur = map(breakdownCurrent);
  const pm = map(breakdownPrevMonth);
  const py = map(breakdownPrevYear);
  const rows: CategoryComparisonRow[] = [];
  for (const name of names) {
    const currentYen = cur.get(name) ?? 0;
    const prevMonthYen = pm.get(name) ?? 0;
    const prevYearYen = py.get(name) ?? 0;
    rows.push({
      name,
      currentYen,
      prevMonthYen,
      prevYearYen,
      diffPrevMonthYen: currentYen - prevMonthYen,
      diffPrevYearYen: currentYen - prevYearYen,
    });
  }
  return rows.sort((a, b) => b.currentYen - a.currentYen);
}

export function formatDiffYen(diff: number): string {
  if (diff === 0) return '±0円';
  return diff > 0 ? `+${formatYen(diff)}` : formatYen(diff);
}

export function annualExpenseForecastYen(monthlyTotals: MonthTotals[], anchorYm: string): number | null {
  const year = Number(anchorYm.slice(0, 4));
  const monthsInYear = monthlyTotals.filter((m) => m.ym.startsWith(`${year}-`) && m.ym <= anchorYm);
  if (monthsInYear.length === 0) return null;
  const sum = monthsInYear.reduce((s, m) => s + m.expenseYen, 0);
  const avg = sum / monthsInYear.length;
  return Math.round(avg * 12);
}

export function anchorContext(input: AnalysisInput) {
  const { anchorYm, monthlyTotals } = input;
  const current = totalsForYm(monthlyTotals, anchorYm);
  const prevMonth = totalsForYm(monthlyTotals, prevYm(anchorYm));
  const prevYear = totalsForYm(monthlyTotals, shiftYm(anchorYm, -12));
  return { current, prevMonth, prevYear };
}