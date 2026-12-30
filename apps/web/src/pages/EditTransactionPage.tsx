import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  fetchCategories,
  fetchPaymentMethods,
  fetchTransaction,
  updateTransaction,
} from '../lib/api';

export function EditTransactionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [merchant, setMerchant] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [memo, setMemo] = useState('');
  const [type, setType] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [linkedTransactionId, setLinkedTransactionId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void (async () => {
      const t = await fetchTransaction(id);
      setAmount(String(t.amountYen));
      setDate(t.transactionDate);
      setCategoryId(t.categoryId ?? '');
      setMerchant(t.merchant ?? '');
      setPaymentMethodId(t.paymentMethodId ?? '');
      setMemo(t.memo ?? '');
      setType(
        t.type === 'income' ? 'income' : t.type === 'transfer' ? 'transfer' : 'expense',
      );
      setLinkedTransactionId(
        'linkedTransactionId' in t && t.linkedTransactionId ? String(t.linkedTransactionId) : '',
      );
    })();
  }, [id]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    setError(null);
    try {
      await updateTransaction(id, {
        type,
        amountYen: Number(amount),
        transactionDate: date,
        categoryId,
        merchant,
        paymentMethodId: paymentMethodId || undefined,
        memo,
        linkedTransactionId: linkedTransactionId.trim() || null,
      });
      navigate('/history');
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存に失敗しました。');
    }
  }

  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    void (async () => {
      const [cats, pms] = await Promise.all([
        fetchCategories(type),
        fetchPaymentMethods(),
      ]);
      setCategories(cats);
      setPaymentMethods(pms);
    })();
  }, [type]);

  return (
    <form onSubmit={onSave} className="space-y-4 px-4 py-6">
      <Link to="/history" className="text-sm text-neutral-500 underline">
        履歴へ戻る
      </Link>
      <h1 className="text-xl font-semibold">取引を編集</h1>

      <input
        inputMode="numeric"
        className="w-full text-3xl font-semibold tabular-nums outline-none"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        required
      />
      <input
        type="date"
        className="w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <select
        className="w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800"
        value={categoryId}
        onChange={(e) => setCategoryId(e.target.value)}
      >
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <input
        className="w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800"
        placeholder="店舗"
        value={merchant}
        onChange={(e) => setMerchant(e.target.value)}
      />
      <select
        className="w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800"
        value={paymentMethodId}
        onChange={(e) => setPaymentMethodId(e.target.value)}
      >
        <option value="">未選択</option>
        {paymentMethods.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <label className="block text-sm">
        <span className="text-neutral-500">紐付け先取引 ID（二重計上防止）</span>
        <input
          className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-3 font-mono text-xs dark:border-neutral-800"
          placeholder="引き落とし側の取引 ID"
          value={linkedTransactionId}
          onChange={(e) => setLinkedTransactionId(e.target.value)}
        />
      </label>
      <input
        className="w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800"
        placeholder="メモ"
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
      />
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button
        type="submit"
        className="w-full rounded-xl bg-neutral-900 py-3 text-white dark:bg-neutral-100 dark:text-neutral-900"
      >
        保存
      </button>
    </form>
  );
}