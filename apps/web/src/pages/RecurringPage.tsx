import { formatYen, todayInJst } from '@kakeibo/shared';
import { useEffect, useState } from 'react';
import {
  createRecurring,
  deleteRecurring,
  fetchCategories,
  fetchRecurring,
  type RecurringExpense,
} from '../lib/api';

export function RecurringPage() {
  const [items, setItems] = useState<RecurringExpense[]>([]);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [billingDay, setBillingDay] = useState('1');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);

  async function reload() {
    setItems(await fetchRecurring());
  }

  useEffect(() => {
    void (async () => {
      const cats = await fetchCategories('expense');
      setCategories(cats);
      if (cats[0]) setCategoryId(cats[0].id);
      await reload();
    })();
  }, []);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    const amountYen = Number(amount);
    if (!name || !categoryId || amountYen <= 0) return;
    await createRecurring({
      name,
      amountYen,
      categoryId,
      billingDay: Number(billingDay),
      intervalUnit: 'month',
      startDate: todayInJst(),
    });
    setName('');
    setAmount('');
    await reload();
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold">固定費</h1>
      <p className="mt-1 text-sm text-neutral-500">計上日を過ぎると自動で支出に登録されます。</p>

      <form onSubmit={onAdd} className="mt-6 space-y-3 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
        <input
          className="w-full rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
          placeholder="名称（家賃など）"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          inputMode="numeric"
          className="w-full rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
          placeholder="金額（円）"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
        <select
          className="w-full rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="block text-sm">
          毎月の計上日
          <input
            type="number"
            min={1}
            max={31}
            className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900"
            value={billingDay}
            onChange={(e) => setBillingDay(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className="w-full rounded-xl bg-neutral-900 py-3 text-white dark:bg-neutral-100 dark:text-neutral-900"
        >
          追加
        </button>
      </form>

      <ul className="mt-6 space-y-3">
        {items.map((r) => (
          <li
            key={r.id}
            className="flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3 dark:border-neutral-800"
          >
            <div>
              <p className="font-medium">{r.name}</p>
              <p className="text-xs text-neutral-500">毎月{r.billingDay}日</p>
            </div>
            <div className="text-right">
              <p className="tabular-nums">{formatYen(r.amountYen)}</p>
              <button
                type="button"
                className="text-xs text-red-600"
                onClick={() => {
                  if (!confirm('削除しますか？')) return;
                  void deleteRecurring(r.id).then(reload);
                }}
              >
                削除
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}