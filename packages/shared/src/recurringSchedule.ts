/** 指定月の計上予定日（billingDay=31 は月末） */
export function scheduledDateForMonth(year: number, month: number, billingDay: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(billingDay, lastDay);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function accrualMonthFromDate(dateStr: string): string {
  return dateStr.slice(0, 7);
}