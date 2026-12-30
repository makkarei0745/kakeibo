import { formatYen, todayInJst } from '@kakeibo/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteTransaction, fetchTransactions, updateTransaction, type Transaction } from '../lib/api';

export function HistoryPage() {
  const ym = todayInJst().slice(0, 7);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [merchant, setMerchant] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const [y, m] = ym.split('-').map(Number);
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const from = `${ym}-01`;
      const to = `${ym}-${String(last).padStart(2, '0')}`;
      const tx = await fetchTransactions({
        from,
        to,
        limit: '100',
        ...(merchant ? { merchant } : {}),
      });
      setTransactions(tx);
    } catch (e) {
      setError(e instanceof Error ? e.message : '読み込みに失敗しました。');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold">履歴</h1>
      <p className="mt-1 text-sm text-neutral-500">{ym.replace('-', '年')}月</p>

      <div className="mt-4 flex gap-2">
        <input
          placeholder="店舗で検索"
          className="flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
        />
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-xl border border-neutral-200 px-4 text-sm dark:border-neutral-800"
        >
          検索
        </button>
      </div>

      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

      <ul className="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800">
        {transactions.map((t) => (
          <li key={t.id} className="flex items-start justify-between gap-2 py-3">
            <div>
              <p className="font-medium">{t.merchant ?? t.categoryName ?? '—'}</p>
              <p className="text-xs text-neutral-500">
                {t.transactionDate} · {t.categoryName} · {t.paymentMethodName ?? '—'}
                {t.confirmationStatus === 'pending' ? ' · 確認待ち' : ''}
              </p>
              {t.confirmationStatus === 'pending' ? (
                <button
                  type="button"
                  className="mt-1 text-xs text-neutral-700 underline dark:text-neutral-300"
                  onClick={() => void updateTransaction(t.id, { confirmationStatus: 'confirmed' }).then(load)}
                >
                  確認済みにする
                </button>
              ) : null}
            </div>
            <div className="text-right">
              <p className="tabular-nums font-medium">{formatYen(t.amountYen)}</p>
              <Link to={`/transactions/${t.id}/edit`} className="mt-1 block text-xs underline">
                編集
              </Link>
              <button
                type="button"
                className="mt-1 text-xs text-red-600"
                onClick={() => {
                  if (!confirm('削除しますか？')) return;
                  void deleteTransaction(t.id).then(load);
                }}
              >
                削除
              </button>
            </div>
          </li>
        ))}
      </ul>
      {transactions.length === 0 ? (
        <p className="mt-8 text-center text-sm text-neutral-500">取引がありません。</p>
      ) : null}
    </div>
  );
}