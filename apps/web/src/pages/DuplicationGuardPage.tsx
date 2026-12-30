import { formatYen } from '@kakeibo/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchDuplicationCandidates, fetchTransactions, type Transaction } from '../lib/api';

export function DuplicationGuardPage() {
  const [candidates, setCandidates] = useState<
    {
      id: string;
      amountYen: number;
      transactionDate: string;
      merchant: string | null;
      paymentMethodName: string;
    }[]
  >([]);
  const [bankTx, setBankTx] = useState<Transaction[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetchDuplicationCandidates().then((rows) => setCandidates(rows));
    void fetchTransactions({ type: 'expense', limit: '50' }).then(setBankTx);
  }, []);

  return (
    <div className="space-y-4 px-4 py-6 text-sm leading-relaxed">
      <h1 className="text-xl font-semibold">二重計上の防止</h1>
      <p className="text-neutral-600 dark:text-neutral-400">
        クレジットカードでの利用記録と、口座からの引き落としを両方「支出」にすると二重計上になります。
        支払方法の「引き落としと二重にしない」にチェックを入れたカードの取引は、ここに表示されます。
        引き落とし側の取引を選び、編集画面で紐付けてください。
      </p>
      <Link to="/settings/payment-methods" className="underline">
        支払方法の設定へ
      </Link>

      {message ? <p className="text-neutral-500">{message}</p> : null}

      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {candidates.length === 0 ? (
          <li className="py-4 text-neutral-500">未紐付けのカード取引はありません。</li>
        ) : (
          candidates.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 py-4">
              <div className="flex justify-between">
                <span>{c.merchant ?? c.paymentMethodName}</span>
                <span className="tabular-nums">{formatYen(c.amountYen)}</span>
              </div>
              <p className="text-xs text-neutral-500">
                {c.transactionDate} · {c.paymentMethodName}
              </p>
              <Link
                to={`/transactions/${c.id}/edit`}
                className="text-xs underline"
                onClick={() => setMessage('編集画面の「紐付け先取引 ID」に引き落とし取引の ID を入力してください。')}
              >
                紐付けを編集
              </Link>
            </li>
          ))
        )}
      </ul>

      <section className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="font-medium">引き落とし候補（直近の支出）</h2>
        <p className="mt-1 text-xs text-neutral-500">紐付け先 ID の参考用一覧です。</p>
        <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs">
          {bankTx.map((t) => (
            <li key={t.id} className="flex justify-between gap-2">
              <span className="truncate">{t.merchant ?? t.paymentMethodName ?? t.id.slice(0, 8)}</span>
              <span className="shrink-0 tabular-nums">{formatYen(t.amountYen)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}