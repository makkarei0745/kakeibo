import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createPaymentMethod,
  deletePaymentMethod,
  fetchPaymentMethods,
  updatePaymentMethod,
  type PaymentMethod,
} from '../lib/api';

const KIND_LABEL: Record<string, string> = {
  cash: '現金',
  card: 'カード',
  bank_transfer: '銀行',
  e_money: '電子マネー',
  other: 'その他',
};

const KIND_OPTIONS = [
  { value: 'cash', label: '現金' },
  { value: 'card', label: 'カード' },
  { value: 'bank_transfer', label: '銀行振込' },
  { value: 'e_money', label: '電子マネー' },
  { value: 'other', label: 'その他' },
] as const;

export function PaymentMethodsPage() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<(typeof KIND_OPTIONS)[number]['value']>('card');
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setMethods(await fetchPaymentMethods());
  }

  useEffect(() => {
    void reload();
  }, []);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createPaymentMethod({ name: name.trim(), kind });
      setName('');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : '追加に失敗しました。');
    }
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold">支払方法</h1>
      <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
        入力画面やカード連携で選べる支払手段を管理します。カードは「引き落としと二重にしない」にすると、
        <Link to="/settings/duplication-guard" className="underline">
          二重計上防止
        </Link>
        の対象になります。
      </p>

      <form onSubmit={onAdd} className="mt-4 space-y-2">
        <div className="flex gap-2">
          <input
            className="min-w-0 flex-1 rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-900"
            placeholder="名称（例: 楽天カード）"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={64}
            required
          />
          <select
            className="rounded-xl border border-neutral-200 px-2 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
          >
            {KIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900"
        >
          追加
        </button>
      </form>
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}

      <ul className="mt-6 divide-y divide-neutral-100 dark:divide-neutral-800">
        {methods.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-2 py-3">
            <div className="min-w-0 flex-1">
              <span className="font-medium">{m.name}</span>
              <span className="ml-2 text-xs text-neutral-500">
                {KIND_LABEL[m.kind] ?? m.kind}
              </span>
              {m.kind === 'card' ? (
                <label className="mt-2 flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={Boolean(m.excludesDoubleCount)}
                    onChange={(e) =>
                      void updatePaymentMethod(m.id, {
                        excludesDoubleCount: e.target.checked,
                      }).then(reload)
                    }
                  />
                  引き落としと二重にしない
                </label>
              ) : null}
            </div>
            <button
              type="button"
              className="shrink-0 text-sm text-red-600"
              onClick={() => {
                if (!confirm(`「${m.name}」を削除しますか？`)) return;
                void deletePaymentMethod(m.id).then(reload);
              }}
            >
              削除
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}