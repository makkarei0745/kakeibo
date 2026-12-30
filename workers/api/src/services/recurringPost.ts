import { accrualMonthFromDate, isRecurringDueInMonth, scheduledDateForMonth } from '@kakeibo/shared';
import { randomId } from '../crypto';

type RecurringRow = {
  id: string;
  name: string;
  amount_yen: number;
  category_id: string;
  payment_method_id: string | null;
  billing_day: number;
  interval_unit: string;
  interval_count: number;
  start_date: string;
  end_date: string | null;
};

function parseYm(dateStr: string): { y: number; m: number } {
  const [ys, ms] = dateStr.split('-');
  return { y: Number(ys), m: Number(ms) };
}

/** ログイン時などに呼び、未計上の固定費を取引化する */
export async function postDueRecurringExpenses(
  db: D1Database,
  userId: string,
  todayJst: string,
): Promise<number> {
  const targetYm = accrualMonthFromDate(todayJst);
  const { y, m } = parseYm(`${targetYm}-01`);

  const { results } = await db
    .prepare(
      `SELECT id, name, amount_yen, category_id, payment_method_id, billing_day,
              interval_unit, interval_count, start_date, end_date
       FROM recurring_expenses
       WHERE user_id = ? AND is_active = 1`,
    )
    .bind(userId)
    .all<RecurringRow>();

  let posted = 0;
  const now = new Date().toISOString();

  for (const row of results ?? []) {
    if (
      !isRecurringDueInMonth(
        {
          startDate: row.start_date,
          endDate: row.end_date,
          intervalUnit: row.interval_unit === 'year' ? 'year' : 'month',
          intervalCount: row.interval_count,
        },
        targetYm,
      )
    ) {
      continue;
    }
    const scheduled = scheduledDateForMonth(y, m, row.billing_day);
    if (scheduled > todayJst) continue;

    const exists = await db
      .prepare(
        `SELECT id FROM recurring_expense_occurrences
         WHERE user_id = ? AND recurring_expense_id = ? AND accrual_month = ?`,
      )
      .bind(userId, row.id, targetYm)
      .first();
    if (exists) continue;

    const txId = randomId();
    const occId = randomId();

    await db.batch([
      db
        .prepare(
          `INSERT INTO transactions (
            id, user_id, type, amount_yen, transaction_date, category_id,
            merchant, payment_method_id, memo, source, confirmation_status,
            recurring_expense_id, created_at, updated_at
          ) VALUES (?, ?, 'expense', ?, ?, ?, ?, ?, ?, 'recurring', 'confirmed', ?, ?, ?)`,
        )
        .bind(
          txId,
          userId,
          row.amount_yen,
          scheduled,
          row.category_id,
          row.name,
          row.payment_method_id,
          '固定費の自動計上',
          row.id,
          now,
          now,
        ),
      db
        .prepare(
          `INSERT INTO recurring_expense_occurrences (
            id, user_id, recurring_expense_id, accrual_month, scheduled_date,
            transaction_id, amount_yen, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'posted', ?)`,
        )
        .bind(occId, userId, row.id, targetYm, scheduled, txId, row.amount_yen, now),
    ]);
    posted++;
  }
  return posted;
}