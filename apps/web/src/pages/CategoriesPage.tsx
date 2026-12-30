import { useEffect, useState } from 'react';
import { createCategory, deleteCategory, fetchCategories, type Category } from '../lib/api';

export function CategoriesPage() {
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setCategories(await fetchCategories(kind));
  }

  useEffect(() => {
    void reload();
  }, [kind]);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createCategory({ name: name.trim(), kind });
      setName('');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : '追加に失敗しました。');
    }
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold">費目</h1>
      <div className="mt-4 flex rounded-xl border border-neutral-200 p-1 dark:border-neutral-800">
        {(['expense', 'income'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`flex-1 rounded-lg py-2 text-sm ${
              kind === k ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900' : ''
            }`}
          >
            {k === 'expense' ? '支出' : '収入'}
          </button>
        ))}
      </div>

      <form onSubmit={onAdd} className="mt-4 flex gap-2">
        <input
          className="flex-1 rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-900"
          placeholder="新しい費目名"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={32}
          required
        />
        <button
          type="submit"
          className="rounded-xl bg-neutral-900 px-4 text-sm text-white dark:bg-neutral-100 dark:text-neutral-900"
        >
          追加
        </button>
      </form>
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}

      <ul className="mt-6 divide-y divide-neutral-100 dark:divide-neutral-800">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center justify-between py-3">
            <span>{c.name}</span>
            <button
              type="button"
              className="text-sm text-red-600"
              onClick={() => {
                if (!confirm(`「${c.name}」を削除しますか？`)) return;
                void deleteCategory(c.id).then(reload);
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