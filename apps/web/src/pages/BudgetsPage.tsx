import { formatYen, todayInJst } from '@kakeibo/shared';
import { useEffect, useState } from 'react';
import { fetchBudgets, fetchCategories, upsertBudget } from '../lib/api';

export function BudgetsPage() {
  const ym = todayInJst().slice(0, 7);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState(false);

  async function reload() {
    const [cats, list] = await Promise.all([fetchCategories('expense'), fetchBudgets(ym)]);
    setCategories(cats);
    const map: Record<string, number> = {};
    for (const b of list) map[b.categoryId] = b.amountYen;
    setBudgets(map);
  }

  useEffect(() => {
    void reload();
  }, []);

  async function onSave(categoryId: string, value: string) {
    const amountYen = Number(value.replace(/,/g, ''));
    if (!Number.isFinite(amountYen) || amountYen < 0) return;
    await upsertBudget({ categoryId, yearMonth: ym, amountYen });
    setBudgets((prev) => ({ ...prev, [categoryId]: amountYen }));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const total = Object.values(budgets).reduce((a, b) => a + b, 0);

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold">予算</h1>
      <p className="mt-1 text-sm text-neutral-500">{ym.replace('-', '年')}月 · 合計 {formatYen(total)}</p>
      {saved ? <p className="mt-2 text-sm text-neutral-600">保存しました</p> : null}

      <ul className="mt-6 space-y-3">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-3">
            <span className="w-24 shrink-0 text-sm">{c.name}</span>
            <input
              inputMode="numeric"
              className="flex-1 rounded-xl border border-neutral-200 px-3 py-2 text-right tabular-nums dark:border-neutral-800"
              placeholder="0"
              defaultValue={budgets[c.id] ?? ''}
              onBlur={(e) => void onSave(c.id, e.target.value)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}