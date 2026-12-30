import {
  generateAnalysisComments,
  listMonthsEndingAt,
  monthRange,
  prevYm,
  savingsRatePercent,
  shiftYm,
  weekdayLabelJa,
  yearRange,
} from '@kakeibo/shared';

/** 単一テーブル `transactions` 用 */
const TX_FILTER = `deleted_at IS NULL AND confirmation_status != 'cancelled'`;
/** `transactions t` と JOIN するとき用（categories にも deleted_at があるため） */
const TX_FILTER_T = `t.deleted_at IS NULL AND t.confirmation_status != 'cancelled'`;

/** SQLite strftime('%w'): 0=日 … 6=土 */
const WEEKDAY_JA_FROM_SQLITE: Record<number, string> = {
  0: '日',
  1: '月',
  2: '火',
  3: '水',
  4: '木',
  5: '金',
  6: '土',
};

type MonthTotals = { ym: string; incomeYen: number; expenseYen: number };

async function fetchMonthlyTotals(
  db: D1Database,
  userId: string,
  fromDate: string,
  toDate: string,
  ymsInOrder: string[],
): Promise<MonthTotals[]> {
  const { results } = await db
    .prepare(
      `SELECT substr(transaction_date, 1, 7) AS ym, type, COALESCE(SUM(amount_yen), 0) AS total
       FROM transactions
       WHERE user_id = ? AND ${TX_FILTER}
         AND transaction_date >= ? AND transaction_date <= ?
       GROUP BY ym, type`,
    )
    .bind(userId, fromDate, toDate)
    .all<{ ym: string; type: string; total: number }>();

  const map = new Map<string, { incomeYen: number; expenseYen: number }>();
  for (const ym of ymsInOrder) {
    map.set(ym, { incomeYen: 0, expenseYen: 0 });
  }
  for (const row of results ?? []) {
    if (!map.has(row.ym)) continue;
    const cur = map.get(row.ym)!;
    if (row.type === 'income') cur.incomeYen = row.total;
    if (row.type === 'expense') cur.expenseYen = row.total;
  }
  return ymsInOrder.map((ym) => {
    const t = map.get(ym)!;
    return { ym, incomeYen: t.incomeYen, expenseYen: t.expenseYen };
  });
}

async function fetchYearlyTotals(
  db: D1Database,
  userId: string,
  years: number[],
  anchorYm: string,
): Promise<{ year: number; expenseYen: number; incomeYen: number; savingsYen: number }[]> {
  if (years.length === 0) return [];
  const { from } = yearRange(years[0]);
  const { to } = monthRange(anchorYm);
  const { results } = await db
    .prepare(
      `SELECT substr(transaction_date, 1, 4) AS year, type, COALESCE(SUM(amount_yen), 0) AS total
       FROM transactions
       WHERE user_id = ? AND ${TX_FILTER}
         AND transaction_date >= ? AND transaction_date <= ?
       GROUP BY year, type`,
    )
    .bind(userId, from, to)
    .all<{ year: string; type: string; total: number }>();

  const byYear = new Map<number, { incomeYen: number; expenseYen: number }>();
  for (const y of years) {
    byYear.set(y, { incomeYen: 0, expenseYen: 0 });
  }
  for (const row of results ?? []) {
    const y = Number(row.year);
    if (!byYear.has(y)) continue;
    const cur = byYear.get(y)!;
    if (row.type === 'income') cur.incomeYen = row.total;
    if (row.type === 'expense') cur.expenseYen = row.total;
  }
  return years.map((year) => {
    const t = byYear.get(year)!;
    return {
      year,
      incomeYen: t.incomeYen,
      expenseYen: t.expenseYen,
      savingsYen: t.incomeYen - t.expenseYen,
    };
  });
}

async function fetchCategoryExpenseByMonth(
  db: D1Database,
  userId: string,
  fromDate: string,
  toDate: string,
): Promise<{ ym: string; name: string; totalYen: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT substr(t.transaction_date, 1, 7) AS ym, c.name, COALESCE(SUM(t.amount_yen), 0) AS totalYen
       FROM transactions t
       JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
       WHERE t.user_id = ? AND t.type = 'expense' AND ${TX_FILTER_T}
         AND t.transaction_date >= ? AND t.transaction_date <= ?
       GROUP BY ym, c.id
       ORDER BY ym ASC, totalYen DESC`,
    )
    .bind(userId, fromDate, toDate)
    .all<{ ym: string; name: string; totalYen: number }>();
  return results ?? [];
}

async function categoryTotalsForRange(
  db: D1Database,
  userId: string,
  from: string,
  to: string,
): Promise<{ categoryId: string; name: string; totalYen: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT c.id AS categoryId, c.name, COALESCE(SUM(t.amount_yen), 0) AS totalYen
       FROM transactions t
       JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
       WHERE t.user_id = ? AND t.type = 'expense' AND ${TX_FILTER_T}
         AND t.transaction_date >= ? AND t.transaction_date <= ?
       GROUP BY c.id ORDER BY totalYen DESC`,
    )
    .bind(userId, from, to)
    .all<{ categoryId: string; name: string; totalYen: number }>();
  return results ?? [];
}

export type AnalyticsDashboard = Awaited<ReturnType<typeof buildAnalyticsDashboard>>;

/** Cloudflare D1 無料枠は 1 リクエストあたり約 50 クエリ上限のため、集計は SQL でまとめる */
export async function buildAnalyticsDashboard(
  db: D1Database,
  userId: string,
  anchorYm: string,
  trendMonths: number,
) {
  const months = listMonthsEndingAt(anchorYm, trendMonths);
  const prevM = prevYm(anchorYm);
  const prevY = shiftYm(anchorYm, -12);
  const ymsForTotals = [...new Set([...months, prevY])].sort();
  const totalsFrom = monthRange(ymsForTotals[0]).from;
  const { from: anchorFrom, to: anchorTo } = monthRange(anchorYm);

  const monthlyTotalsAll = await fetchMonthlyTotals(db, userId, totalsFrom, anchorTo, ymsForTotals);
  const monthlyTotals = months.map((ym) => monthlyTotalsAll.find((m) => m.ym === ym) ?? {
    ym,
    incomeYen: 0,
    expenseYen: 0,
  });

  const dataMonthCount = monthlyTotals.filter((m) => m.incomeYen > 0 || m.expenseYen > 0).length;

  const anchorYear = Number(anchorYm.slice(0, 4));
  const years = [anchorYear - 4, anchorYear - 3, anchorYear - 2, anchorYear - 1, anchorYear].filter(
    (y) => y >= 2000,
  );
  const yearlyExpenseTotals = await fetchYearlyTotals(db, userId, years, anchorYm);

  const categoryBreakdown = await categoryTotalsForRange(db, userId, anchorFrom, anchorTo);
  const totalExpenseAnchor = categoryBreakdown.reduce((s, r) => s + r.totalYen, 0);
  const categoryBreakdownWithShare = categoryBreakdown.map((row) => ({
    ...row,
    sharePercent:
      totalExpenseAnchor > 0 ? Math.round((row.totalYen / totalExpenseAnchor) * 1000) / 10 : 0,
  }));

  const topNames = categoryBreakdown.slice(0, 5).map((r) => r.name);
  const trendSlice = months.slice(-6);
  const categoryFrom = monthRange(shiftYm(anchorYm, -12)).from;
  const categoryByMonth = await fetchCategoryExpenseByMonth(db, userId, categoryFrom, anchorTo);

  const categoryTrend = trendSlice.map((ym) => {
    const rows = categoryByMonth.filter((r) => r.ym === ym);
    const byName = new Map(rows.map((r) => [r.name, r.totalYen]));
    return {
      ym,
      categories: topNames.map((name) => ({
        name,
        totalYen: byName.get(name) ?? 0,
      })),
    };
  });

  const compareYms = [anchorYm, prevM, prevY];
  const nameSet = new Set<string>();
  for (const row of categoryByMonth) {
    if (compareYms.includes(row.ym)) nameSet.add(row.name);
  }
  for (const row of categoryBreakdown) {
    nameSet.add(row.name);
  }
  const amount = (ym: string, name: string) =>
    categoryByMonth.find((r) => r.ym === ym && r.name === name)?.totalYen ?? 0;

  const categoryComparisons = [...nameSet]
    .map((name) => {
      const currentYen = amount(anchorYm, name);
      const prevMonthYen = amount(prevM, name);
      const prevYearYen = amount(prevY, name);
      return {
        name,
        currentYen,
        prevMonthYen,
        prevYearYen,
        diffPrevMonthYen: currentYen - prevMonthYen,
        diffPrevYearYen: currentYen - prevYearYen,
      };
    })
    .sort((a, b) => b.currentYen - a.currentYen);

  const anchorMonth = monthlyTotalsAll.find((m) => m.ym === anchorYm);
  const prevMonthRow = monthlyTotalsAll.find((m) => m.ym === prevM);
  const prevYearRow = monthlyTotalsAll.find((m) => m.ym === prevY);

  const budgetRowsRaw = await db
    .prepare(
      `SELECT b.category_id AS categoryId, c.name AS categoryName, b.amount_yen AS budgetYen
       FROM budgets b
       JOIN categories c ON c.id = b.category_id AND c.user_id = b.user_id
       WHERE b.user_id = ? AND b.year_month = ?`,
    )
    .bind(userId, anchorYm)
    .all<{ categoryId: string; categoryName: string; budgetYen: number }>();

  const actualByCategory = new Map(categoryBreakdown.map((r) => [r.categoryId, r.totalYen]));
  const budgetComparison = (budgetRowsRaw.results ?? []).map((b) => ({
    ...b,
    actualYen: actualByCategory.get(b.categoryId) ?? 0,
    diffYen: (actualByCategory.get(b.categoryId) ?? 0) - b.budgetYen,
  }));

  const fixedRow = await db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE
           WHEN t.recurring_expense_id IS NOT NULL OR c.is_fixed_cost_candidate = 1
           THEN t.amount_yen ELSE 0 END), 0) AS fixedYen,
         COALESCE(SUM(CASE
           WHEN t.recurring_expense_id IS NULL AND (c.is_fixed_cost_candidate IS NULL OR c.is_fixed_cost_candidate = 0)
           THEN t.amount_yen ELSE 0 END), 0) AS variableYen
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
       WHERE t.user_id = ? AND t.type = 'expense' AND ${TX_FILTER_T}
         AND t.transaction_date >= ? AND t.transaction_date <= ?`,
    )
    .bind(userId, anchorFrom, anchorTo)
    .first<{ fixedYen: number; variableYen: number }>();

  const fixedYen = fixedRow?.fixedYen ?? 0;
  const variableYen = fixedRow?.variableYen ?? 0;
  const fvTotal = fixedYen + variableYen;

  const savingsRateTrend = monthlyTotals.map((m) => ({
    ym: m.ym,
    ratePercent: savingsRatePercent(m.incomeYen, m.expenseYen),
  }));

  const { results: dayRows } = await db
    .prepare(
      `SELECT transaction_date AS date, SUM(amount_yen) AS totalYen
       FROM transactions
       WHERE user_id = ? AND type = 'expense' AND ${TX_FILTER}
         AND transaction_date >= ? AND transaction_date <= ?
       GROUP BY transaction_date
       ORDER BY totalYen DESC
       LIMIT 10`,
    )
    .bind(userId, anchorFrom, anchorTo)
    .all<{ date: string; totalYen: number }>();

  const topSpendingDays = (dayRows ?? []).map((r) => ({
    ...r,
    weekday: weekdayLabelJa(r.date),
  }));

  const { results: merchantRows } = await db
    .prepare(
      `SELECT merchant, SUM(amount_yen) AS totalYen, COUNT(*) AS count
       FROM transactions
       WHERE user_id = ? AND type = 'expense' AND ${TX_FILTER}
         AND transaction_date >= ? AND transaction_date <= ?
         AND merchant IS NOT NULL AND TRIM(merchant) != ''
       GROUP BY merchant
       ORDER BY totalYen DESC
       LIMIT 15`,
    )
    .bind(userId, anchorFrom, anchorTo)
    .all<{ merchant: string; totalYen: number; count: number }>();

  const { results: weekdayRows } = await db
    .prepare(
      `SELECT CAST(strftime('%w', transaction_date) AS INTEGER) AS wd, SUM(amount_yen) AS totalYen
       FROM transactions
       WHERE user_id = ? AND type = 'expense' AND ${TX_FILTER}
         AND transaction_date >= ? AND transaction_date <= ?
       GROUP BY wd`,
    )
    .bind(userId, anchorFrom, anchorTo)
    .all<{ wd: number; totalYen: number }>();

  const spendingByWeekday = (weekdayRows ?? [])
    .map((r) => ({
      weekday: WEEKDAY_JA_FROM_SQLITE[r.wd] ?? String(r.wd),
      totalYen: r.totalYen,
    }))
    .sort((a, b) => b.totalYen - a.totalYen);

  const comments = generateAnalysisComments({
    anchorYm,
    monthlyTotals: monthlyTotalsAll,
    yearlyExpenseTotals,
    categoryBreakdown,
    categoryTrend,
    budgetRows: budgetComparison.map((b) => ({
      categoryId: b.categoryId,
      categoryName: b.categoryName,
      budgetYen: b.budgetYen,
      actualYen: b.actualYen,
    })),
    fixedVariable: { fixedYen, variableYen },
    topSpendingDays,
    topMerchants: merchantRows ?? [],
    dataMonthCount,
  });

  return {
    anchorYm,
    comments,
    monthlyExpenseTrend: monthlyTotals.map((m) => ({
      ym: m.ym,
      expenseYen: m.expenseYen,
      incomeYen: m.incomeYen,
      balanceYen: m.incomeYen - m.expenseYen,
    })),
    yearlyTotals: yearlyExpenseTotals,
    categoryBreakdown: categoryBreakdownWithShare,
    categoryTrend,
    categoryComparisons,
    periodComparison: {
      current: anchorMonth ?? { ym: anchorYm, incomeYen: 0, expenseYen: 0 },
      prevMonth: prevMonthRow ?? { ym: prevM, incomeYen: 0, expenseYen: 0 },
      prevYearSameMonth: prevYearRow ?? { ym: prevY, incomeYen: 0, expenseYen: 0 },
      expenseDiffPrevMonthYen: (anchorMonth?.expenseYen ?? 0) - (prevMonthRow?.expenseYen ?? 0),
      expenseDiffPrevYearYen: (anchorMonth?.expenseYen ?? 0) - (prevYearRow?.expenseYen ?? 0),
    },
    incomeVsExpense: monthlyTotals,
    budgetComparison,
    fixedVsVariable: {
      fixedYen,
      variableYen,
      fixedSharePercent: fvTotal > 0 ? Math.round((fixedYen / fvTotal) * 1000) / 10 : 0,
    },
    savingsRateTrend,
    annualSavings: yearlyExpenseTotals.map((y) => ({
      year: y.year,
      savingsYen: y.savingsYen,
    })),
    topSpendingDays,
    topMerchants: merchantRows ?? [],
    spendingByWeekday,
    dataMonthCount,
  };
}