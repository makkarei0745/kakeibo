import { guessMerchantFromReceiptOcr, parseJapaneseDate, parseYenAmount, todayInJst } from '@kakeibo/shared';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

export function ReceiptScanPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | null) {
    if (!file) return;
    setBusy(true);
    setStatus('読み取り中…（初回はデータをダウンロードします）');
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('jpn');
      const {
        data: { text: ocrText },
      } = await worker.recognize(file);
      await worker.terminate();
      setText(ocrText);
      setStatus('読み取り完了。内容を確認してください。');
    } catch {
      setStatus('OCR に失敗しました。手入力してください。');
    } finally {
      setBusy(false);
    }
  }

  function applyToEntry() {
    const amount = parseYenAmount(text);
    const date = parseJapaneseDate(text) ?? todayInJst();
    const merchant = guessMerchantFromReceiptOcr(text) ?? '';
    const draft = {
      type: 'expense' as const,
      amount: amount ? String(amount) : '',
      date,
      categoryId: '',
      merchant,
      paymentMethodId: '',
      memo: text.slice(0, 200),
    };
    sessionStorage.setItem('kakeibo-entry-draft', JSON.stringify(draft));
    navigate('/entry');
  }

  return (
    <div className="space-y-4 px-4 py-6">
      <Link to="/entry" className="text-sm underline">
        入力へ戻る
      </Link>
      <h1 className="text-xl font-semibold">レシート読取</h1>
      <p className="text-sm text-neutral-500">
        画像は端末内でのみ処理し、サーバーには送信しません。
      </p>
      <input
        type="file"
        accept="image/*"
        capture="environment"
        disabled={busy}
        onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
      />
      {status ? <p className="text-sm">{status}</p> : null}
      {text ? (
        <>
          <textarea
            className="h-40 w-full rounded-xl border border-neutral-200 p-3 text-sm dark:border-neutral-800"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="button"
            onClick={applyToEntry}
            className="w-full rounded-xl bg-neutral-900 py-3 text-white dark:bg-neutral-100 dark:text-neutral-900"
          >
            入力画面へ反映
          </button>
        </>
      ) : null}
    </div>
  );
}