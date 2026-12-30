import { formatYen, shiftYm } from '@kakeibo/shared';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BentoCard } from '../components/BentoCard';
import { fetchAnalyticsDashboard, type AnalyticsDashboard } from '../lib/api';

const CHART_COLORS = [
  '#2563eb',
  '#64748b',
  '#0d9488',
  '#ca8a04',
  '#db2777',
  '#7c3aed',
  '#ea580c',
];

function ymLabel(ym: string): string {
  const [y, m] = ym.split('-');
  return `${y}/${m}`;
}

function yenTick(value: number): string {
  if (value >= 10000) return `${Math.round(value / 10000)}万`;
  return String(value);
}

type SectionProps = {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
};

function AnalysisSection({ title, defaultOpen = false, children }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-2xl border border-neutral-200/80 bg-white dark:border-neutral-800 dark:bg-neutral-900">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-3 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-neutral-500">{open ? '閉じる' : '開く'}</span>
      </button>
      {open ? <div className="border-t border-neutral-100 px-4 py-4 dark:border-neutral-800">{children}</div> : null}
    </section>
  );
}

function EmptyChart({ message }: { message: string }) {
  return <p className="py-8 text-center text-sm text-neutral-500">{message}</p>;
}

export function AnalyticsPage() {
  const [ym, setYm] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [data, setData] = useState<AnalyticsDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    void (async () => {
      try {
        const dash = await fetchAnalyticsDashboard(ym);
        setData(dash);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : '読み込みに失敗しました。');
      } finally {
        setLoading(false);
      }
    })();
  }, [ym]);

  const pieData = useMemo(
    () =>
      (data?.categoryBreakdown ?? []).slice(0, 8).map((row, i) => ({
        name: row.name,
        value: row.totalYen,
        fill: CHART_COLORS[i % CHART_COLORS.length],
      })),
    [data],
  );

  const categoryTrendChart = useMemo(() => {
    if (!data?.categoryTrend.length) return [];
    const names = data.categoryTrend[0]?.categories.map((c) => c.name) ?? [];
    return data.categoryTrend.map((month) => {
      const point: Record<string, string | number> = { ym: ymLabel(month.ym) };
      for (const c of month.categories) {
        point[c.name] = c.totalYen;
      }
      for (const n of names) {
        if (point[n] === undefined) point[n] = 0;
      }
      return point;
    });
  }, [data]);

  const trendLineNames = data?.categoryTrend[0]?.categories.map((c) => c.name) ?? [];

  if (error) {
    return <p className="px-4 py-6 text-sm text-red-600">{error}</p>;
  }

  return (
    <div className="space-y-4 px-4 py-6 pb-24">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">分析</h1>
          <p className="text-sm text-neutral-500">期間を選び、支出の傾向を確認できます。</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-lg border border-neutral-200 px-3 py-2 text-sm dark:border-neutral-700"
            onClick={() => setYm((v) => shiftYm(v, -1))}
            aria-label="前の月"
          >
            前月
          </button>
          <input
            type="month"
            value={ym}
            onChange={(e) => setYm(e.target.value)}
            className="flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          />
          <button
            type="button"
            className="rounded-lg border border-neutral-200 px-3 py-2 text-sm dark:border-neutral-700"
            onClick={() => setYm((v) => shiftYm(v, 1))}
            aria-label="次の月"
          >
            次月
          </button>
        </div>
      </header>

      {loading || !data ? (
        <p className="text-sm text-neutral-500">読み込み中…</p>
      ) : (
        <>
          {data.comments.length > 0 ? (
            <BentoCard title="分析コメント">
              <ul className="space-y-2 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                {data.comments.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </BentoCard>
          ) : null}

          <AnalysisSection title="月別・年別の支出推移" defaultOpen>
            {data.monthlyExpenseTrend.every((m) => m.expenseYen === 0) ? (
              <EmptyChart message="この期間に支出データがありません。" />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.monthlyExpenseTrend.map((m) => ({ ...m, ym: ymLabel(m.ym) }))}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-neutral-200 dark:stroke-neutral-700" />
                    <XAxis dataKey="ym" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={yenTick} width={40} tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(value: number) => formatYen(value)}
                      labelFormatter={(label) => `${label}`}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="expenseYen" name="支出" stroke="#2563eb" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="incomeYen" name="収入" stroke="#64748b" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            <p className="mt-4 mb-2 text-xs font-medium text-neutral-500">年別支出</p>
            {data.yearlyTotals.every((y) => y.expenseYen === 0) ? (
              <EmptyChart message="年別データがありません。" />
            ) : (
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.yearlyTotals}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={yenTick} width={40} />
                    <Tooltip formatter={(v: number) => formatYen(v)} />
                    <Bar dataKey="expenseYen" name="支出" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </AnalysisSection>

          <AnalysisSection title="費目別の支出">
            {pieData.length === 0 ? (
              <EmptyChart message="費目別の支出がありません。" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                      {pieData.map((entry, index) => (
                        <Cell key={entry.name} fill={entry.fill ?? CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatYen(v)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </AnalysisSection>

          <AnalysisSection title="費目別の推移（上位5費目）">
            {categoryTrendChart.length === 0 ? (
              <EmptyChart message="推移を表示するデータがありません。" />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={categoryTrendChart}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="ym" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={yenTick} width={40} />
                    <Tooltip formatter={(v: number) => formatYen(v)} />
                    <Legend />
                    {trendLineNames.map((name, i) => (
                      <Line
                        key={name}
                        type="monotone"
                        dataKey={name}
                        stroke={CHART_COLORS[i % CHART_COLORS.length]}
                        strokeWidth={2}
                        dot={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </AnalysisSection>

          <AnalysisSection title="前月・前年同月との比較">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                <p className="text-xs text-neutral-500">当月支出</p>
                <p className="text-lg font-semibold tabular-nums">
                  {formatYen(data.periodComparison.current.expenseYen)}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                <p className="text-xs text-neutral-500">前月比</p>
                <p className="text-lg font-semibold tabular-nums">
                  {data.periodComparison.expenseDiffPrevMonthYen >= 0 ? '+' : ''}
                  {formatYen(data.periodComparison.expenseDiffPrevMonthYen)}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                <p className="text-xs text-neutral-500">前年同月</p>
                <p className="text-lg font-semibold tabular-nums">
                  {formatYen(data.periodComparison.prevYearSameMonth.expenseYen)}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3 dark:bg-neutral-800/50">
                <p className="text-xs text-neutral-500">前年同月比</p>
                <p className="text-lg font-semibold tabular-nums">
                  {data.periodComparison.expenseDiffPrevYearYen >= 0 ? '+' : ''}
                  {formatYen(data.periodComparison.expenseDiffPrevYearYen)}
                </p>
              </div>
            </div>
            {data.categoryComparisons.length > 0 ? (
              <ul className="mt-4 max-h-48 space-y-2 overflow-y-auto text-sm">
                {data.categoryComparisons.slice(0, 10).map((row) => (
                  <li key={row.name} className="flex justify-between gap-2">
                    <span>{row.name}</span>
                    <span className="shrink-0 text-neutral-500">
                      前月 {row.diffPrevMonthYen >= 0 ? '+' : ''}
                      {formatYen(row.diffPrevMonthYen)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </AnalysisSection>

          <AnalysisSection title="収入と支出">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.incomeVsExpense.map((m) => ({ ...m, ym: ymLabel(m.ym) }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="ym" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis tickFormatter={yenTick} width={40} />
                  <Tooltip formatter={(v: number) => formatYen(v)} />
                  <Legend />
                  <Bar dataKey="incomeYen" name="収入" fill="#64748b" stackId="a" />
                  <Bar dataKey="expenseYen" name="支出" fill="#2563eb" stackId="b" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </AnalysisSection>

          <AnalysisSection title="予算と実績">
            {data.budgetComparison.length === 0 ? (
              <EmptyChart message="予算が設定されていません。設定から予算を登録してください。" />
            ) : (
              <ul className="space-y-3 text-sm">
                {data.budgetComparison.map((row) => {
                  const ratio = row.budgetYen > 0 ? Math.min(100, (row.actualYen / row.budgetYen) * 100) : 0;
                  const over = row.actualYen > row.budgetYen;
                  return (
                    <li key={row.categoryId}>
                      <div className="flex justify-between">
                        <span>{row.categoryName}</span>
                        <span className={over ? 'text-red-600' : 'text-neutral-600'}>
                          {formatYen(row.actualYen)} / {formatYen(row.budgetYen)}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                        <div
                          className={`h-full rounded-full ${over ? 'bg-red-500' : 'bg-blue-600'}`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </AnalysisSection>

          <AnalysisSection title="固定費と変動費">
            {data.fixedVsVariable.fixedYen + data.fixedVsVariable.variableYen === 0 ? (
              <EmptyChart message="支出データがありません。" />
            ) : (
              <>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: '固定費', value: data.fixedVsVariable.fixedYen, fill: '#64748b' },
                          { name: '変動費', value: data.fixedVsVariable.variableYen, fill: '#2563eb' },
                        ]}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={70}
                      />
                      <Tooltip formatter={(v: number) => formatYen(v)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-center text-sm text-neutral-600">
                  固定費 {data.fixedVsVariable.fixedSharePercent}%（固定費は定期計上・固定費候補費目を含む）
                </p>
              </>
            )}
          </AnalysisSection>

          <AnalysisSection title="貯蓄率・年間貯蓄">
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.savingsRateTrend.map((m) => ({ ...m, ym: ymLabel(m.ym) }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="ym" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={(v) => `${v}%`} width={36} domain={[0, 100]} />
                  <Tooltip formatter={(v: number | null) => (v == null ? '—' : `${v}%`)} />
                  <Line type="monotone" dataKey="ratePercent" name="貯蓄率" stroke="#0d9488" strokeWidth={2} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-xs font-medium text-neutral-500">年間貯蓄額（収入−支出）</p>
            <ul className="mt-2 space-y-1 text-sm">
              {data.annualSavings.map((y) => (
                <li key={y.year} className="flex justify-between">
                  <span>{y.year}年</span>
                  <span className="tabular-nums">{formatYen(y.savingsYen)}</span>
                </li>
              ))}
            </ul>
          </AnalysisSection>

          <AnalysisSection title="支出が多い日・店舗">
            <p className="mb-2 text-xs font-medium text-neutral-500">支出が多かった日（当月）</p>
            {data.topSpendingDays.length === 0 ? (
              <EmptyChart message="該当する日がありません。" />
            ) : (
              <ul className="mb-4 space-y-2 text-sm">
                {data.topSpendingDays.slice(0, 5).map((row) => (
                  <li key={row.date} className="flex justify-between">
                    <span>
                      {row.date}（{row.weekday}）
                    </span>
                    <span className="tabular-nums">{formatYen(row.totalYen)}</span>
                  </li>
                ))}
              </ul>
            )}
            {data.spendingByWeekday.length > 0 ? (
              <div className="mb-4 h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.spendingByWeekday}>
                    <XAxis dataKey="weekday" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={yenTick} width={40} />
                    <Tooltip formatter={(v: number) => formatYen(v)} />
                    <Bar dataKey="totalYen" name="支出" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : null}
            <p className="mb-2 text-xs font-medium text-neutral-500">支出が多い店舗（当月）</p>
            {data.topMerchants.length === 0 ? (
              <EmptyChart message="店舗名付きの支出がありません。" />
            ) : (
              <ul className="space-y-2 text-sm">
                {data.topMerchants.slice(0, 10).map((row) => (
                  <li key={row.merchant} className="flex justify-between gap-2">
                    <span className="truncate">{row.merchant}</span>
                    <span className="shrink-0 tabular-nums">
                      {formatYen(row.totalYen)}
                      <span className="ml-1 text-xs text-neutral-500">({row.count}件)</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </AnalysisSection>
        </>
      )}
    </div>
  );
}