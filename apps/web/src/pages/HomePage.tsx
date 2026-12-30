import { formatYen } from '@kakeibo/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BentoCard } from '../components/BentoCard';
import {
  fetchAnalysisComments,
  fetchMonthSummary,
  fetchTransactions,
  type MonthSummary,
  type Transaction,
} from '../lib/api';

export function HomePage() {
  const [summary, setSummary] = useState<MonthSummary | null>(null);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [comments, setComments] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [s, tx, c] = await Promise.all([
          fetchMonthSummary(),
          fetchTransactions({ limit: '5' }),
          fetchAnalysisComments(),
        ]);
        setSummary(s);
        setRecent(tx);
        setComments(c.comments);
      } catch (e) {
        setError(e instanceof Error ? e.message : '読み込みに失敗しました。');
      }
    })();
  }, []);

  if (error) {
    return <p className="px-4 py-6 text-sm text-red-600">{error}</p>;
  }

  if (!summary) {
    return <p className="px-4 py-6 text-sm text-neutral-500">読み込み中…</p>;
  }

  const diffLabel =
    summary.expenseDiffYen === 0
      ? '前月と同じ'
      : summary.expenseDiffYen > 0
        ? `前月比 +${formatYen(summary.expenseDiffYen)}`
        : `前月比 ${formatYen(summary.expenseDiffYen)}`;

  return (
    <div className="space-y-4 px-4 py-6">
      <header>
        <p className="text-sm text-neutral-500">
          {summary.yearMonth.replace('-', '年')}月
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">ホーム</h1>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <BentoCard className="col-span-2">
          <p className="text-sm text-neutral-500">今月の収支</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{formatYen(summary.balanceYen)}</p>
          <div className="mt-3 flex gap-4 text-sm">
            <span className="text-neutral-600 dark:text-neutral-300">
              収入 {formatYen(summary.incomeYen)}
            </span>
            <span className="text-neutral-600 dark:text-neutral-300">
              支出 {formatYen(summary.expenseYen)}
            </span>
          </div>
        </BentoCard>

        <BentoCard title="貯蓄率">
          <p className="text-2xl font-semibold tabular-nums">
            {summary.savingsRatePercent != null ? `${summary.savingsRatePercent}%` : '—'}
          </p>
        </BentoCard>

        <BentoCard title="予算消化">
          <p className="text-2xl font-semibold tabular-nums">
            {summary.budgetUsedPercent != null ? `${summary.budgetUsedPercent}%` : '—'}
          </p>
          {summary.budgetTotalYen > 0 ? (
            <p className="mt-1 text-xs text-neutral-500">
              予算 {formatYen(summary.budgetTotalYen)}
            </p>
          ) : (
            <Link to="/settings/budgets" className="mt-1 inline-block text-xs underline">
              予算を設定
            </Link>
          )}
          {summary.weeklyPace?.weekAllowanceYen != null ? (
            <p className="mt-2 text-xs leading-snug text-neutral-600 dark:text-neutral-400">
              今週の目安 {formatYen(summary.weeklyPace.weekAllowanceYen)}
              <span className="text-neutral-500">
                （残り{formatYen(summary.weeklyPace.monthRemainingYen)} / {summary.weeklyPace.weeksRemaining}週）
              </span>
            </p>
          ) : null}
        </BentoCard>

        {summary.lastWeekSummary ? (
          <BentoCard className="col-span-2" title="先週のサマリ">
            <p className="text-xs text-neutral-500">
              {summary.lastWeekSummary.from} 〜 {summary.lastWeekSummary.to}
            </p>
            <div className="mt-2 flex flex-wrap gap-4 text-sm">
              <span>支出 {formatYen(summary.lastWeekSummary.expenseYen)}</span>
              <span>収入 {formatYen(summary.lastWeekSummary.incomeYen)}</span>
              <span className="font-medium tabular-nums">
                収支 {formatYen(summary.lastWeekSummary.balanceYen)}
              </span>
            </div>
          </BentoCard>
        ) : null}

        <BentoCard title="支出の推移">
          <p className="text-sm leading-snug text-neutral-700 dark:text-neutral-300">{diffLabel}</p>
        </BentoCard>

        <BentoCard className="col-span-2" title="今月の分析">
          {comments.length === 0 ? (
            <p className="text-sm text-neutral-500">分析コメントを読み込めませんでした。</p>
          ) : (
            <ul className="space-y-2 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
              {comments.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          <Link to="/analytics" className="mt-3 inline-block text-xs underline">
            分析画面へ
          </Link>
        </BentoCard>

        <BentoCard className="col-span-2" title="費目トップ">
          {summary.topExpenseCategories.length === 0 ? (
            <p className="text-sm text-neutral-500">まだ支出がありません。</p>
          ) : (
            <ul className="space-y-2">
              {summary.topExpenseCategories.map((row) => (
                <li key={row.name} className="flex justify-between text-sm">
                  <span>{row.name}</span>
                  <span className="tabular-nums">{formatYen(row.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </BentoCard>

        <BentoCard className="col-span-2" title="直近の取引">
          {recent.length === 0 ? (
            <p className="text-sm text-neutral-500">
              取引がありません。
              <Link to="/entry" className="ml-1 underline">
                入力する
              </Link>
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {recent.map((t) => (
                <li key={t.id} className="flex justify-between py-2 text-sm">
                  <div>
                    <p className="font-medium">{t.merchant ?? t.categoryName ?? '—'}</p>
                    <p className="text-xs text-neutral-500">{t.transactionDate}</p>
                  </div>
                  <span className="tabular-nums">{formatYen(t.amountYen)}</span>
                </li>
              ))}
            </ul>
          )}
        </BentoCard>
      </div>
    </div>
  );
}