import { formatYen, todayInJst } from '@kakeibo/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchTransactions, type Transaction } from '../lib/api';

export function IncomePage() {
  const ym = todayInJst().slice(0, 7);
  const [items, setItems] = useState<Transaction[]>([]);

  useEffect(() => {
    const [y, m] = ym.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    void fetchTransactions({
      type: 'income',
      from: `${ym}-01`,
      to: `${ym}-${String(last).padStart(2, '0')}`,
      limit: '100',
    }).then(setItems);
  }, [ym]);

  const total = items.reduce((s, t) => s + t.amountYen, 0);

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold">収入</h1>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{formatYen(total)}</p>
      <Link to="/entry" className="mt-2 inline-block text-sm underline">
        収入を入力
      </Link>

      <ul className="mt-6 divide-y divide-neutral-100 dark:divide-neutral-800">
        {items.map((t) => (
          <li key={t.id} className="flex justify-between py-3 text-sm">
            <div>
              <p className="font-medium">{t.categoryName ?? '—'}</p>
              <p className="text-xs text-neutral-500">{t.transactionDate}</p>
            </div>
            <span className="tabular-nums">{formatYen(t.amountYen)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}