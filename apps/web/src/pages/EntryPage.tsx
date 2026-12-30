import { todayInJst } from '@kakeibo/shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createTransaction,
  fetchEntryHints,
  fetchPaymentMethods,
  type PaymentMethod,
} from '../lib/api';

const DRAFT_KEY = 'kakeibo-entry-draft';

type Draft = {
  type: 'expense' | 'income' | 'transfer';
  amount: string;
  date: string;
  categoryId: string;
  merchant: string;
  paymentMethodId: string;
  memo: string;
};

function loadDraft(): Draft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw) as Draft;
  } catch {
    /* ignore */
  }
  return {
    type: 'expense',
    amount: '',
    date: todayInJst(),
    categoryId: '',
    merchant: '',
    paymentMethodId: '',
    memo: '',
  };
}

export function EntryPage() {
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [categories, setCategories] = useState<
    { id: string; name: string; usageCount: number }[]
  >([]);
  const [merchantSuggestions, setMerchantSuggestions] = useState<string[]>([]);
  const [merchantRules, setMerchantRules] = useState<{ pattern: string; categoryId: string }[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [draft]);

  useEffect(() => {
    void (async () => {
      const kind = draft.type === 'transfer' ? 'expense' : draft.type;
      const [hints, pms] = await Promise.all([fetchEntryHints(kind), fetchPaymentMethods()]);
      setCategories(hints.categories);
      setMerchantSuggestions(hints.recentMerchants);
      setMerchantRules(hints.merchantCategoryRules);
      setPaymentMethods(pms);
      setDraft((d) => ({
        ...d,
        categoryId: d.categoryId || hints.categories[0]?.id || '',
      }));
    })();
  }, [draft.type]);

  function onMerchantChange(merchant: string) {
    const exact = merchantRules.find((r) => r.pattern === merchant);
    const lower = merchant.toLowerCase();
    const fuzzy = merchantRules.find((r) => {
      const p = r.pattern.toLowerCase();
      return lower.includes(p) || p.includes(lower);
    });
    const rule = exact ?? fuzzy;
    setDraft((d) => ({
      ...d,
      merchant,
      categoryId: rule?.categoryId ?? d.categoryId,
    }));
  }

  async function save(continueInput: boolean) {
    setError(null);
    setMessage(null);
    const amountYen = Number(draft.amount.replace(/,/g, ''));
    if (!Number.isInteger(amountYen) || amountYen <= 0) {
      setError('金額を入力してください。');
      return;
    }
    if (draft.type !== 'transfer' && !draft.categoryId) {
      setError('費目を選択してください。');
      return;
    }
    setBusy(true);
    try {
      await createTransaction({
        type: draft.type,
        amountYen,
        transactionDate: draft.date,
        categoryId: draft.type === 'transfer' ? undefined : draft.categoryId,
        merchant: draft.merchant || undefined,
        paymentMethodId: draft.paymentMethodId || undefined,
        memo: draft.memo || undefined,
      });
      setMessage('保存しました。');
      if (continueInput) {
        setDraft({
          ...draft,
          amount: '',
          merchant: '',
          memo: '',
        });
      } else {
        setDraft(loadDraft());
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存に失敗しました。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col px-4 pb-8 pt-6">
      <Link to="/entry/receipt" className="mb-2 text-right text-sm text-neutral-500 underline">
        レシート読取
      </Link>
      <div className="mb-4 flex rounded-xl border border-neutral-200 p-1 dark:border-neutral-800">
        {(
          [
            ['expense', '支出'],
            ['income', '収入'],
            ['transfer', '振替'],
          ] as const
        ).map(([t, label]) => (
          <button
            key={t}
            type="button"
            className={`flex-1 rounded-lg py-2 text-sm font-medium ${
              draft.type === t
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                : 'text-neutral-600'
            }`}
            onClick={() => setDraft({ ...loadDraft(), type: t, date: draft.date })}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="block">
        <span className="text-sm text-neutral-500">金額（円）</span>
        <input
          inputMode="numeric"
          autoFocus
          placeholder="0"
          className="mt-1 w-full border-0 bg-transparent text-4xl font-semibold tabular-nums outline-none"
          value={draft.amount}
          onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
        />
      </label>

      <label className="mt-6 block">
        <span className="text-sm text-neutral-500">日付</span>
        <input
          type="date"
          className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800 dark:bg-neutral-900"
          value={draft.date}
          onChange={(e) => setDraft({ ...draft, date: e.target.value })}
        />
      </label>

      {draft.type === 'transfer' ? (
        <p className="mt-4 text-sm text-neutral-500">
          口座間の資金移動です。費目は不要。引き落としとの二重計上防止は設定を参照してください。
        </p>
      ) : null}

      {draft.type !== 'transfer' ? (
        <>
      <h2 className="mt-6 text-sm text-neutral-500">費目</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setDraft({ ...draft, categoryId: c.id })}
            className={`rounded-full px-3 py-2 text-sm ${
              draft.categoryId === c.id
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                : 'border border-neutral-200 dark:border-neutral-700'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
        </>
      ) : null}

      <label className="mt-6 block">
        <span className="text-sm text-neutral-500">
          {draft.type === 'transfer' ? '摘要（任意）' : '店舗・支払先'}
        </span>
        <input
          list="merchant-suggestions"
          className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800 dark:bg-neutral-900"
          value={draft.merchant}
          onChange={(e) => onMerchantChange(e.target.value)}
        />
        <datalist id="merchant-suggestions">
          {merchantSuggestions.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </label>

      <label className="mt-4 block">
        <span className="text-sm text-neutral-500">支払方法</span>
        <select
          className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800 dark:bg-neutral-900"
          value={draft.paymentMethodId}
          onChange={(e) => setDraft({ ...draft, paymentMethodId: e.target.value })}
        >
          <option value="">未選択</option>
          {paymentMethods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-4 block">
        <span className="text-sm text-neutral-500">メモ</span>
        <input
          className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800 dark:bg-neutral-900"
          value={draft.memo}
          onChange={(e) => setDraft({ ...draft, memo: e.target.value })}
        />
      </label>

      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mt-4 text-sm text-neutral-600">{message}</p> : null}

      <div className="mt-auto flex flex-col gap-2 pt-8">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(false)}
          className="rounded-xl bg-neutral-900 py-4 font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
        >
          保存
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(true)}
          className="rounded-xl border border-neutral-300 py-4 font-medium dark:border-neutral-600"
        >
          保存して続ける
        </button>
      </div>
    </div>
  );
}