import { useEffect, useState } from 'react';
import {
  createIngestionToken,
  fetchIngestionTokens,
  fetchNotificationSources,
  fetchShortcutDefaults,
  type ShortcutDefaults,
  revokeIngestionToken,
  saveNotificationSources,
  type IngestionTokenMeta,
  type NotificationSource,
} from '../lib/api';

const PROVIDER_LABEL: Record<NotificationSource['provider'], string> = {
  smbc: '三井住友',
  jal: 'JAL',
  paypay: 'PayPay',
};

export function ShortcutIntegrationPage() {
  const [tokens, setTokens] = useState<IngestionTokenMeta[]>([]);
  const [plain, setPlain] = useState<string | null>(null);
  const [baseUrl, setBaseUrl] = useState('https://YOUR-PROJECT.pages.dev');
  const [defaults, setDefaults] = useState<ShortcutDefaults | null>(null);

  useEffect(() => {
    void fetchIngestionTokens().then(setTokens);
    void fetchShortcutDefaults().then(setDefaults);
    setBaseUrl(window.location.origin);
  }, []);

  async function onCreate() {
    const t = await createIngestionToken();
    setPlain(t.plainToken);
    setTokens(await fetchIngestionTokens());
  }

  return (
    <div className="space-y-4 px-4 py-6 text-sm leading-relaxed">
      <h1 className="text-xl font-semibold">ショートカット連携</h1>
      <p className="text-neutral-600 dark:text-neutral-400">
        登録用トークンを発行し、ショートカットの「URLの内容を取得」ではなく
        <strong>「URLの内容を送信」</strong>で POST してください。トークンはヘッダーにのみ載せます。
      </p>

      <button
        type="button"
        onClick={() => void onCreate()}
        className="w-full rounded-xl bg-neutral-900 py-3 text-white dark:bg-neutral-100 dark:text-neutral-900"
      >
        新しいトークンを発行
      </button>

      {plain ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950">
          <p className="font-medium">このトークンは一度だけ表示されます</p>
          <code className="mt-2 block break-all text-xs">{plain}</code>
        </div>
      ) : null}

      <section className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="font-medium">支出を送る</h2>
        <p className="mt-2 text-xs text-neutral-500">メソッド: POST</p>
        <code className="mt-1 block break-all text-xs">{baseUrl}/api/v1/ingest/transaction</code>
        <p className="mt-3 text-xs">ヘッダー: Authorization: Bearer （トークン）</p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-neutral-100 p-2 text-xs dark:bg-neutral-900">
          {defaults
            ? JSON.stringify(
                {
                  amountYen: defaults.amountYen,
                  categoryName: defaults.categoryName ?? '食費',
                  merchant: defaults.merchant,
                  paymentMethodName: defaults.paymentMethodName,
                  clientRequestId: '（毎回新しい UUID）',
                },
                null,
                2,
              )
            : `{
  "amountYen": 1500,
  "categoryName": "食費",
  "merchant": "店舗名",
  "paymentMethodName": "三井住友カード",
  "clientRequestId": "uuid"
}`}
        </pre>
        <p className="mt-2 text-xs text-neutral-500">
          直近の支出から金額・費目名などを自動反映しています。ショートカットで変数に前回値を入れても構いません。
        </p>
      </section>

      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {tokens.map((t) => (
          <li key={t.id} className="flex items-center justify-between py-3">
            <div>
              <p>{t.name}</p>
              <p className="text-xs text-neutral-500">
                {t.revokedAt ? '失効済み' : '有効'} · 最終利用 {t.lastUsedAt ?? '—'}
              </p>
            </div>
            {!t.revokedAt ? (
              <button
                type="button"
                className="text-red-600"
                onClick={() => void revokeIngestionToken(t.id).then(() => fetchIngestionTokens().then(setTokens))}
              >
                失効
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CardMailIntegrationPage() {
  const [baseUrl, setBaseUrl] = useState('');
  const [sources, setSources] = useState<NotificationSource[]>([]);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    setBaseUrl(window.location.origin);
    void fetchNotificationSources().then(setSources);
  }, []);

  async function onSaveSources() {
    setSaveMessage(null);
    try {
      await saveNotificationSources(
        sources.map((s) => ({
          id: s.id || undefined,
          provider: s.provider,
          senderPattern: s.senderPattern.trim(),
          enabled: s.enabled,
        })),
      );
      setSources(await fetchNotificationSources());
      setSaveMessage('許可差出人を保存しました。');
    } catch {
      setSaveMessage('保存に失敗しました。パターン形式を確認してください。');
    }
  }

  function updateSource(index: number, patch: Partial<NotificationSource>) {
    setSources((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function addSource() {
    setSources((prev) => [
      ...prev,
      { id: '', provider: 'smbc', senderPattern: '*@example.com', enabled: true },
    ]);
  }

  return (
    <div className="space-y-4 px-4 py-6 text-sm leading-relaxed">
      <h1 className="text-xl font-semibold">カード通知（Apple Mail）</h1>
      <p>
        三井住友・JAL・PayPay カードの利用通知メールを、ショートカットの
        <strong>「メールを受信したとき」</strong>
        で処理します。Shortcut Input の種類を「内容」に設定してください。
      </p>

      <ol className="list-decimal space-y-2 pl-5">
        <li>設定 → ショートカット連携でトークンを発行（card_ingest スコープ付き）</li>
        <li>自動化 → 個人用自動化 → メールを受信したとき</li>
        <li>差出人にカード会社の通知アドレスを含める条件を追加</li>
        <li>ショートカットで本文を変数に取り、下記 API に POST</li>
      </ol>

      <section className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="font-medium">許可する差出人パターン</h2>
        <p className="mt-1 text-xs text-neutral-500">
          ワイルドカード（*）可。実際の通知メールの差出人に合わせて編集してください。
        </p>
        <ul className="mt-3 space-y-3">
          {sources.map((s, i) => (
            <li key={`${s.id}-${i}`} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                className="rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                value={s.provider}
                onChange={(e) =>
                  updateSource(i, { provider: e.target.value as NotificationSource['provider'] })
                }
              >
                {(Object.keys(PROVIDER_LABEL) as NotificationSource['provider'][]).map((p) => (
                  <option key={p} value={p}>
                    {PROVIDER_LABEL[p]}
                  </option>
                ))}
              </select>
              <input
                className="min-w-0 flex-1 rounded-lg border border-neutral-200 px-2 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                value={s.senderPattern}
                onChange={(e) => updateSource(i, { senderPattern: e.target.value })}
              />
              <label className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => updateSource(i, { enabled: e.target.checked })}
                />
                有効
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={addSource}
            className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs dark:border-neutral-700"
          >
            行を追加
          </button>
          <button
            type="button"
            onClick={() => void onSaveSources()}
            className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs text-white dark:bg-neutral-100 dark:text-neutral-900"
          >
            保存
          </button>
        </div>
        {saveMessage ? <p className="mt-2 text-xs text-neutral-500">{saveMessage}</p> : null}
      </section>

      <section className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <code className="block break-all text-xs">{baseUrl}/api/v1/ingest/card-notification</code>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-neutral-100 p-2 text-xs dark:bg-neutral-900">{`{
  "provider": "smbc",
  "senderEmail": "通知メールの差出人アドレス",
  "rawBody": "メール本文全体",
  "receivedAt": "2026-12-16T12:00:00+09:00"
}`}</pre>
        <p className="mt-2 text-xs text-neutral-500">
          provider は smbc / jal / paypay。senderEmail は登録時に設定される許可差出人パターンと照合されます（実際の通知に合わせて設定で編集可能）。取り込みは仮登録（確認待ち）になります。
        </p>
      </section>

      <p className="text-neutral-500">
        自動化で本文が取れない場合は、メールを開いて共有 → 同じショートカットを実行してください。
      </p>
    </div>
  );
}