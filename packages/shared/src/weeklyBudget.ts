import { monthRange } from './date';

/** user_settings.week_start: 0=日曜 … 6=土曜 */
export function startOfWeekJst(dateIso: string, weekStart: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = dt.getUTCDay();
  const diff = (weekday - weekStart + 7) % 7;
  dt.setUTCDate(dt.getUTCDate() - diff);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function addDaysJst(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** 今週の開始日から月末までにまたがる週の数（端数週は 1 として数える） */
export function weeksRemainingInMonth(todayJst: string, weekStart: number): number {
  const ym = todayJst.slice(0, 7);
  const { to: monthEnd } = monthRange(ym);
  let cursor = startOfWeekJst(todayJst, weekStart);
  const seen = new Set<string>();
  while (cursor <= monthEnd) {
    seen.add(cursor);
    cursor = addDaysJst(cursor, 7);
  }
  return Math.max(1, seen.size);
}

export function computeWeeklyBudgetPace(params: {
  budgetTotalYen: number;
  expenseYen: number;
  todayJst: string;
  weekStart: number;
}): {
  monthRemainingYen: number;
  weeksRemaining: number;
  weekAllowanceYen: number | null;
} {
  const { budgetTotalYen, expenseYen, todayJst, weekStart } = params;
  if (budgetTotalYen <= 0) {
    return { monthRemainingYen: 0, weeksRemaining: 1, weekAllowanceYen: null };
  }
  const monthRemainingYen = budgetTotalYen - expenseYen;
  const weeksRemaining = weeksRemainingInMonth(todayJst, weekStart);
  const weekAllowanceYen = Math.floor(monthRemainingYen / weeksRemaining);
  return { monthRemainingYen, weeksRemaining, weekAllowanceYen };
}

/** 直前の完了した週（先週）の日付範囲 */
export function priorWeekRange(todayJst: string, weekStart: number): { from: string; to: string } {
  const thisWeekStart = startOfWeekJst(todayJst, weekStart);
  const priorWeekEnd = addDaysJst(thisWeekStart, -1);
  const priorWeekStart = startOfWeekJst(priorWeekEnd, weekStart);
  return { from: priorWeekStart, to: priorWeekEnd };
}