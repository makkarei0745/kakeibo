export type MonthTotals = {
  ym: string;
  incomeYen: number;
  expenseYen: number;
};

export type CategoryTotal = {
  categoryId: string;
  name: string;
  totalYen: number;
};

export type BudgetActualRow = {
  categoryId: string;
  categoryName: string;
  budgetYen: number;
  actualYen: number;
};

export type SpendingDayRow = {
  date: string;
  totalYen: number;
  weekday: string;
};

export type MerchantTotal = {
  merchant: string;
  totalYen: number;
  count: number;
};

export type FixedVariableTotals = {
  fixedYen: number;
  variableYen: number;
};

export type AnalysisInput = {
  anchorYm: string;
  monthlyTotals: MonthTotals[];
  yearlyExpenseTotals: { year: number; expenseYen: number; incomeYen: number }[];
  categoryBreakdown: CategoryTotal[];
  categoryTrend: {
    ym: string;
    categories: { name: string; totalYen: number }[];
  }[];
  budgetRows: BudgetActualRow[];
  fixedVariable: FixedVariableTotals;
  topSpendingDays: SpendingDayRow[];
  topMerchants: MerchantTotal[];
  dataMonthCount: number;
};

export type CategoryComparisonRow = {
  name: string;
  currentYen: number;
  prevMonthYen: number;
  prevYearYen: number;
  diffPrevMonthYen: number;
  diffPrevYearYen: number;
};