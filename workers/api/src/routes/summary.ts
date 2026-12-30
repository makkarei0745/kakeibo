import {
  computeWeeklyBudgetPace,
  monthRange,
  priorWeekRange,
  prevYm,
  todayInJst,
} from '@kakeibo/shared';
import { Hono } from 'hono';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';
import { postDueRecurringExpenses } from '../services/recurringPost';

async function sumByType(
  db: D1Database,
  userId: string,
  from: string,
  to: string,
  type: string,
): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COALESCE(SUM(amount_yen), 0) AS total FROM transactions
       WHERE user_id = ? AND deleted_at IS NULL AND confirmation_status != 'cancelled'
         AND type = ? AND transaction_date >= ? AND transaction_date <= ?`,
    )
    .bind(userId, type, from, to)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

export const summaryRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

summaryRoutes.get('/month', requireSession, async (c) => {
  const userId = c.get('userId');
  const ym = c.req.query('ym') ?? todayInJst().slice(0, 7);
  await postDueRecurringExpenses(c.env.DB, userId, todayInJst());

  const { from, to } = monthRange(ym);
  const prev = monthRange(prevYm(ym));

  const [income, expense, prevExpense] = await Promise.all([
    sumByType(c.env.DB, userId, from, to, 'income'),
    sumByType(c.env.DB, userId, from, to, 'expense'),
    sumByType(c.env.DB, userId, prev.from, prev.to, 'expense'),
  ]);

  const balance = income - expense;
  const savingsRate = income > 0 ? Math.round((balance / income) * 1000) / 10 : null;
  const expenseDiff = expense - prevExpense;

  const topCategories = await c.env.DB.prepare(
    `SELECT c.name, SUM(t.amount_yen) AS total
     FROM transactions t
     JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
     WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
       AND t.confirmation_status != 'cancelled'
       AND t.transaction_date >= ? AND t.transaction_date <= ?
     GROUP BY c.id ORDER BY total DESC LIMIT 5`,
  )
    .bind(userId, from, to)
    .all<{ name: string; total: number }>();

  const budgetRow = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(amount_yen), 0) AS total FROM budgets WHERE user_id = ? AND year_month = ?`,
  )
    .bind(userId, ym)
    .first<{ total: number }>();
  const budgetTotalYen = budgetRow?.total ?? 0;
  const budgetUsedPercent =
    budgetTotalYen > 0 ? Math.round((expense / budgetTotalYen) * 1000) / 10 : null;

  const settings = await c.env.DB.prepare(
    `SELECT week_start AS weekStart FROM user_settings WHERE user_id = ?`,
  )
    .bind(userId)
    .first<{ weekStart: number }>();
  const weekStart = settings?.weekStart ?? 0;
  const weeklyPace = computeWeeklyBudgetPace({
    budgetTotalYen,
    expenseYen: expense,
    todayJst: todayInJst(),
    weekStart,
  });

  const priorWeek = priorWeekRange(todayInJst(), weekStart);
  const [lastWeekIncome, lastWeekExpense] = await Promise.all([
    sumByType(c.env.DB, userId, priorWeek.from, priorWeek.to, 'income'),
    sumByType(c.env.DB, userId, priorWeek.from, priorWeek.to, 'expense'),
  ]);

  return c.json({
    yearMonth: ym,
    incomeYen: income,
    expenseYen: expense,
    balanceYen: balance,
    savingsRatePercent: savingsRate,
    budgetTotalYen,
    budgetUsedPercent,
    prevMonthExpenseYen: prevExpense,
    expenseDiffYen: expenseDiff,
    topExpenseCategories: topCategories.results ?? [],
    weeklyPace,
    lastWeekSummary: {
      from: priorWeek.from,
      to: priorWeek.to,
      incomeYen: lastWeekIncome,
      expenseYen: lastWeekExpense,
      balanceYen: lastWeekIncome - lastWeekExpense,
    },
  });
});