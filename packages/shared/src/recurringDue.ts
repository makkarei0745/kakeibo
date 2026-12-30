export type RecurringScheduleInput = {
  startDate: string;
  endDate: string | null;
  intervalUnit: 'month' | 'year';
  intervalCount: number;
};

function parseYm(dateStr: string): { y: number; m: number } {
  const [ys, ms] = dateStr.split('-');
  return { y: Number(ys), m: Number(ms) };
}

function monthsBetween(startYm: string, targetYm: string): number {
  const a = parseYm(startYm);
  const b = parseYm(targetYm);
  return (b.y - a.y) * 12 + (b.m - a.m);
}

/** 指定の計上月（YYYY-MM）に固定費が発生するか */
export function isRecurringDueInMonth(row: RecurringScheduleInput, targetYm: string): boolean {
  const startYm = row.startDate.slice(0, 7);
  if (targetYm < startYm) return false;
  if (row.endDate && targetYm > row.endDate.slice(0, 7)) return false;
  const diff = monthsBetween(startYm, targetYm);
  if (row.intervalUnit === 'month') {
    return diff >= 0 && diff % row.intervalCount === 0;
  }
  return diff >= 0 && diff % (12 * row.intervalCount) === 0;
}