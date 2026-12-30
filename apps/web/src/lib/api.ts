import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser';

const API_BASE = '/api/v1';

export type ApiUser = {
  id: string;
  email: string;
  displayName: string | null;
};

export type Category = {
  id: string;
  name: string;
  kind: 'expense' | 'income';
  sortOrder: number;
};

export type PaymentMethod = {
  id: string;
  name: string;
  kind: string;
  sortOrder: number;
  excludesDoubleCount?: boolean;
};

export type Transaction = {
  id: string;
  type: string;
  amountYen: number;
  transactionDate: string;
  merchant: string | null;
  memo: string | null;
  source: string;
  confirmationStatus: string;
  categoryId: string | null;
  categoryName: string | null;
  paymentMethodId: string | null;
  paymentMethodName: string | null;
};

export type MonthSummary = {
  yearMonth: string;
  incomeYen: number;
  expenseYen: number;
  balanceYen: number;
  savingsRatePercent: number | null;
  budgetTotalYen: number;
  budgetUsedPercent: number | null;
  prevMonthExpenseYen: number;
  expenseDiffYen: number;
  topExpenseCategories: { name: string; total: number }[];
  weeklyPace?: {
    monthRemainingYen: number;
    weeksRemaining: number;
    weekAllowanceYen: number | null;
  };
  lastWeekSummary?: {
    from: string;
    to: string;
    incomeYen: number;
    expenseYen: number;
    balanceYen: number;
  };
};

export type EntryHints = {
  categories: { id: string; name: string; sortOrder: number; usageCount: number }[];
  recentMerchants: string[];
  merchantCategoryRules: { pattern: string; categoryId: string }[];
};

export type Budget = {
  id: string;
  categoryId: string;
  categoryName: string;
  yearMonth: string;
  amountYen: number;
};

export type IngestionTokenMeta = {
  id: string;
  name: string;
  scopes: string;
  lastUsedAt: string | null;
  createdAt: string;
  revokedAt: string | null;
};

export type RecurringExpense = {
  id: string;
  name: string;
  amountYen: number;
  categoryId: string;
  paymentMethodId: string | null;
  billingDay: number;
  intervalUnit: string;
  intervalCount: number;
  startDate: string;
  endDate: string | null;
  isActive: number;
};

type ApiError = {
  error: { code: string; message: string; details?: unknown };
};

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: T | ApiError;
  try {
    data = JSON.parse(text) as T | ApiError;
  } catch {
    const snippet = text.trim().slice(0, 80);
    if (!res.ok) {
      throw new Error(
        snippet.startsWith('Internal')
          ? 'API がエラーを返しました。ターミナルで pnpm dev:api が動いているか、D1 マイグレーション済みか確認してください。'
          : `サーバー応答を読み取れませんでした（HTTP ${res.status}）。`,
      );
    }
    throw new Error('サーバー応答の形式が不正です。');
  }
  if (!res.ok) {
    const err = data as ApiError;
    const msg = err.error?.message;
    if (msg) throw new Error(msg);
    if (typeof (data as { error?: unknown }).error === 'string') {
      throw new Error((data as { error: string }).error);
    }
    throw new Error(`リクエストに失敗しました。（HTTP ${res.status}）`);
  }
  return data as T;
}

export async function apiRegister(body: {
  email: string;
  password: string;
  displayName?: string;
}): Promise<{ user: ApiUser }> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export async function apiLogin(body: { email: string; password: string }): Promise<{ user: ApiUser }> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseJson(res);
}

export async function apiLogout(): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, { method: 'POST', credentials: 'include' });
}

export async function apiMe(): Promise<{ user: ApiUser }> {
  const res = await fetch(`${API_BASE}/auth/me`, { credentials: 'include' });
  return parseJson(res);
}

export async function apiPasskeyRegisterOptions(): Promise<PublicKeyCredentialCreationOptionsJSON> {
  const res = await fetch(`${API_BASE}/auth/webauthn/register/options`, {
    method: 'POST',
    credentials: 'include',
  });
  return parseJson(res);
}

export async function apiPasskeyRegisterVerify(body: RegistrationResponseJSON): Promise<void> {
  const res = await fetch(`${API_BASE}/auth/webauthn/register/verify`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function apiPasskeyLoginOptions(
  email: string,
): Promise<{ options: PublicKeyCredentialRequestOptionsJSON }> {
  const res = await fetch(`${API_BASE}/auth/webauthn/login/options`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return parseJson(res);
}

export async function apiPasskeyLoginVerify(
  response: AuthenticationResponseJSON,
): Promise<{ user: ApiUser }> {
  const res = await fetch(`${API_BASE}/auth/webauthn/login/verify`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ response }),
  });
  return parseJson(res);
}

export async function fetchCategories(kind?: 'expense' | 'income'): Promise<Category[]> {
  const q = kind ? `?kind=${kind}` : '';
  const res = await fetch(`${API_BASE}/categories${q}`, { credentials: 'include' });
  const data = await parseJson<{ categories: Category[] }>(res);
  return data.categories;
}

export async function createCategory(body: {
  name: string;
  kind: 'expense' | 'income';
}): Promise<void> {
  const res = await fetch(`${API_BASE}/categories`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function deleteCategory(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/categories/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJson(res);
}

export async function fetchPaymentMethods(): Promise<PaymentMethod[]> {
  const res = await fetch(`${API_BASE}/payment-methods`, { credentials: 'include' });
  const data = await parseJson<{ paymentMethods: PaymentMethod[] }>(res);
  return data.paymentMethods.map((p) => ({
    ...p,
    excludesDoubleCount: Boolean(p.excludesDoubleCount),
  }));
}

export async function createPaymentMethod(body: {
  name: string;
  kind: 'cash' | 'card' | 'bank_transfer' | 'e_money' | 'other';
  excludesDoubleCount?: boolean;
}): Promise<void> {
  const res = await fetch(`${API_BASE}/payment-methods`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function deletePaymentMethod(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/payment-methods/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJson(res);
}

export async function updatePaymentMethod(
  id: string,
  body: {
    excludesDoubleCount?: boolean;
    name?: string;
    kind?: 'cash' | 'card' | 'bank_transfer' | 'e_money' | 'other';
  },
): Promise<void> {
  const res = await fetch(`${API_BASE}/payment-methods/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export type NotificationSource = {
  id: string;
  provider: 'smbc' | 'jal' | 'paypay';
  senderPattern: string;
  enabled: boolean;
  createdAt?: string;
};

export async function fetchNotificationSources(): Promise<NotificationSource[]> {
  const res = await fetch(`${API_BASE}/notification-sources`, { credentials: 'include' });
  const data = await parseJson<{ sources: NotificationSource[] }>(res);
  return data.sources.map((s) => ({
    ...s,
    enabled: Boolean(s.enabled),
  }));
}

export async function saveNotificationSources(
  sources: {
    id?: string;
    provider: 'smbc' | 'jal' | 'paypay';
    senderPattern: string;
    enabled: boolean;
  }[],
): Promise<void> {
  const res = await fetch(`${API_BASE}/notification-sources`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sources }),
  });
  await parseJson(res);
}

export async function apiDeleteAccount(body: {
  password?: string;
  confirmEmail?: string;
}): Promise<void> {
  const res = await fetch(`${API_BASE}/account`, {
    method: 'DELETE',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function fetchTransactions(params: Record<string, string> = {}): Promise<Transaction[]> {
  const q = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/transactions?${q}`, { credentials: 'include' });
  const data = await parseJson<{ transactions: Transaction[] }>(res);
  return data.transactions;
}

export type ShortcutDefaults = {
  amountYen: number;
  categoryName?: string;
  merchant?: string;
  paymentMethodName?: string;
};

export async function fetchShortcutDefaults(): Promise<ShortcutDefaults | null> {
  const res = await fetch(`${API_BASE}/meta/shortcut-defaults`, { credentials: 'include' });
  const data = await parseJson<{ defaults: ShortcutDefaults | null }>(res);
  return data.defaults;
}

export async function fetchDuplicationCandidates(): Promise<
  {
    id: string;
    amountYen: number;
    transactionDate: string;
    merchant: string | null;
    paymentMethodName: string;
  }[]
> {
  const res = await fetch(`${API_BASE}/transactions/duplication-candidates`, {
    credentials: 'include',
  });
  const data = await parseJson<{ candidates: Record<string, unknown>[] }>(res);
  return data.candidates as Awaited<ReturnType<typeof fetchDuplicationCandidates>>;
}

export async function createTransaction(body: {
  type: 'expense' | 'income' | 'transfer';
  amountYen: number;
  transactionDate: string;
  categoryId?: string;
  merchant?: string;
  paymentMethodId?: string;
  memo?: string;
}): Promise<void> {
  const res = await fetch(`${API_BASE}/transactions`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function deleteTransaction(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/transactions/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJson(res);
}

export async function fetchMonthSummary(ym?: string): Promise<MonthSummary> {
  const q = ym ? `?ym=${ym}` : '';
  const res = await fetch(`${API_BASE}/summary/month${q}`, { credentials: 'include' });
  return parseJson(res);
}

export type AnalyticsDashboard = {
  anchorYm: string;
  comments: string[];
  monthlyExpenseTrend: {
    ym: string;
    expenseYen: number;
    incomeYen: number;
    balanceYen: number;
  }[];
  yearlyTotals: { year: number; expenseYen: number; incomeYen: number; savingsYen: number }[];
  categoryBreakdown: {
    categoryId: string;
    name: string;
    totalYen: number;
    sharePercent: number;
  }[];
  categoryTrend: { ym: string; categories: { name: string; totalYen: number }[] }[];
  categoryComparisons: {
    name: string;
    currentYen: number;
    prevMonthYen: number;
    prevYearYen: number;
    diffPrevMonthYen: number;
    diffPrevYearYen: number;
  }[];
  periodComparison: {
    current: { ym: string; incomeYen: number; expenseYen: number };
    prevMonth: { ym: string; incomeYen: number; expenseYen: number };
    prevYearSameMonth: { ym: string; incomeYen: number; expenseYen: number };
    expenseDiffPrevMonthYen: number;
    expenseDiffPrevYearYen: number;
  };
  incomeVsExpense: { ym: string; incomeYen: number; expenseYen: number }[];
  budgetComparison: {
    categoryId: string;
    categoryName: string;
    budgetYen: number;
    actualYen: number;
    diffYen: number;
  }[];
  fixedVsVariable: { fixedYen: number; variableYen: number; fixedSharePercent: number };
  savingsRateTrend: { ym: string; ratePercent: number | null }[];
  annualSavings: { year: number; savingsYen: number }[];
  topSpendingDays: { date: string; totalYen: number; weekday: string }[];
  topMerchants: { merchant: string; totalYen: number; count: number }[];
  spendingByWeekday: { weekday: string; totalYen: number }[];
  dataMonthCount: number;
};

export async function fetchAnalyticsDashboard(
  ym?: string,
  months?: number,
): Promise<AnalyticsDashboard> {
  const params = new URLSearchParams();
  if (ym) params.set('ym', ym);
  if (months) params.set('months', String(months));
  const q = params.toString() ? `?${params}` : '';
  const res = await fetch(`${API_BASE}/analytics/dashboard${q}`, { credentials: 'include' });
  return parseJson(res);
}

export async function fetchAnalysisComments(ym?: string): Promise<{ yearMonth: string; comments: string[] }> {
  const q = ym ? `?ym=${ym}` : '';
  const res = await fetch(`${API_BASE}/analytics/comments${q}`, { credentials: 'include' });
  return parseJson(res);
}

export async function fetchRecurring(): Promise<RecurringExpense[]> {
  const res = await fetch(`${API_BASE}/recurring-expenses`, { credentials: 'include' });
  const data = await parseJson<{ recurringExpenses: RecurringExpense[] }>(res);
  return data.recurringExpenses;
}

export async function createRecurring(body: {
  name: string;
  amountYen: number;
  categoryId: string;
  billingDay: number;
  intervalUnit: 'month' | 'year';
  startDate: string;
  paymentMethodId?: string;
}): Promise<void> {
  const res = await fetch(`${API_BASE}/recurring-expenses`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function deleteRecurring(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/recurring-expenses/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseJson(res);
}

export async function fetchTransaction(id: string): Promise<Transaction> {
  const res = await fetch(`${API_BASE}/transactions/${id}`, { credentials: 'include' });
  const data = await parseJson<{ transaction: Transaction }>(res);
  return data.transaction;
}

export async function updateTransaction(
  id: string,
  body: Partial<{
    type: 'expense' | 'income' | 'transfer';
    amountYen: number;
    transactionDate: string;
    categoryId: string;
    merchant: string;
    paymentMethodId: string;
    memo: string;
    confirmationStatus: 'pending' | 'confirmed' | 'amended' | 'cancelled';
    linkedTransactionId: string | null;
  }>,
): Promise<void> {
  const res = await fetch(`${API_BASE}/transactions/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function fetchEntryHints(kind: 'expense' | 'income'): Promise<EntryHints> {
  const res = await fetch(`${API_BASE}/meta/entry-hints?kind=${kind}`, { credentials: 'include' });
  return parseJson(res);
}

export async function fetchBudgets(ym: string): Promise<Budget[]> {
  const res = await fetch(`${API_BASE}/budgets?ym=${ym}`, { credentials: 'include' });
  const data = await parseJson<{ budgets: Budget[] }>(res);
  return data.budgets;
}

export async function upsertBudget(body: {
  categoryId: string;
  yearMonth: string;
  amountYen: number;
}): Promise<void> {
  const res = await fetch(`${API_BASE}/budgets`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  await parseJson(res);
}

export async function fetchIngestionTokens(): Promise<IngestionTokenMeta[]> {
  const res = await fetch(`${API_BASE}/ingestion-tokens`, { credentials: 'include' });
  const data = await parseJson<{ tokens: IngestionTokenMeta[] }>(res);
  return data.tokens;
}

export async function createIngestionToken(name?: string): Promise<{
  id: string;
  name: string;
  scopes: string[];
  plainToken: string;
}> {
  const res = await fetch(`${API_BASE}/ingestion-tokens`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const data = await parseJson<{ token: { id: string; name: string; scopes: string[]; plainToken: string } }>(res);
  return data.token;
}

export async function revokeIngestionToken(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/ingestion-tokens/${id}/revoke`, {
    method: 'POST',
    credentials: 'include',
  });
  await parseJson(res);
}

export type BackupSnapshot = {
  format: 'kakeibo-backup';
  version: 1;
  exportedAt: string;
  userEmail?: string;
  categories: Record<string, unknown>[];
  paymentMethods: Record<string, unknown>[];
  transactions: Record<string, unknown>[];
  budgets: Record<string, unknown>[];
  recurringExpenses: Record<string, unknown>[];
  recurringExpenseOccurrences: Record<string, unknown>[];
  merchantCategoryRules: Record<string, unknown>[];
  notificationSources: Record<string, unknown>[];
  userSettings: Record<string, unknown> | null;
};

export async function fetchBackupSnapshot(): Promise<BackupSnapshot> {
  const res = await fetch(`${API_BASE}/backup/export`, { credentials: 'include' });
  const data = await parseJson<{ snapshot: BackupSnapshot }>(res);
  return data.snapshot;
}

export async function importBackupSnapshot(snapshot: BackupSnapshot): Promise<{ importedTransactions: number }> {
  const res = await fetch(`${API_BASE}/backup/import`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ snapshot, mode: 'replace' }),
  });
  return parseJson(res);
}