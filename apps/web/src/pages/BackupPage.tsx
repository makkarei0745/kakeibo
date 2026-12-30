import { decryptBackupSnapshot, encryptBackupSnapshot } from '@kakeibo/shared';
import { Download, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { fetchBackupSnapshot, importBackupSnapshot, type BackupSnapshot } from '../lib/api';

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function BackupPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [passphrase, setPassphrase] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onExport() {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const snapshot = await fetchBackupSnapshot();
      const encrypted = await encryptBackupSnapshot(snapshot as BackupSnapshot, passphrase);
      const stamp = snapshot.exportedAt.slice(0, 10);
      downloadJson(`kakeibo-backup-${stamp}.kakeibo.json`, encrypted);
      setMessage('暗号化したバックアップをダウンロードしました。');
      setPassphrase('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'エクスポートに失敗しました。');
    } finally {
      setBusy(false);
    }
  }

  async function onImportFile(file: File) {
    setError(null);
    setMessage(null);
    if (confirmText !== '上書き復元') {
      setError('復元するには確認欄に「上書き復元」と入力してください。');
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const snapshot = await decryptBackupSnapshot(parsed as Parameters<typeof decryptBackupSnapshot>[0], importPassphrase);
      const result = await importBackupSnapshot(snapshot as BackupSnapshot);
      setMessage(`復元しました（取引 ${result.importedTransactions} 件）。`);
      setConfirmText('');
      setImportPassphrase('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'インポートに失敗しました。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold">バックアップ</h1>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        端末に暗号化 JSON を保存します。パスフレーズを忘れると復元できません。CSV 形式は使用しません。
      </p>

      <section className="mt-8 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="flex items-center gap-2 font-medium">
          <Download className="h-5 w-5" strokeWidth={1.75} />
          エクスポート
        </h2>
        <p className="mt-2 text-xs text-neutral-500">
          サーバーからデータを取得し、ブラウザ上で AES-GCM 暗号化してから保存します。
        </p>
        <label className="mt-4 block">
          <span className="text-sm text-neutral-500">パスフレーズ（10文字以上）</span>
          <input
            type="password"
            autoComplete="new-password"
            className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800 dark:bg-neutral-900"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={busy || passphrase.length < 10}
          onClick={() => void onExport()}
          className="mt-4 w-full rounded-xl bg-neutral-900 py-3 font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
        >
          暗号化してダウンロード
        </button>
      </section>

      <section className="mt-6 rounded-xl border border-red-200 p-4 dark:border-red-900/50">
        <h2 className="flex items-center gap-2 font-medium text-red-800 dark:text-red-300">
          <Upload className="h-5 w-5" strokeWidth={1.75} />
          インポート（上書き）
        </h2>
        <p className="mt-2 text-xs text-neutral-500">
          現在の家計データをすべて置き換えます。アカウントとログイン状態は維持されます。連携トークンは再発行が必要です。
        </p>
        <label className="mt-4 block">
          <span className="text-sm text-neutral-500">パスフレーズ</span>
          <input
            type="password"
            className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800 dark:bg-neutral-900"
            value={importPassphrase}
            onChange={(e) => setImportPassphrase(e.target.value)}
          />
        </label>
        <label className="mt-4 block">
          <span className="text-sm text-neutral-500">確認（「上書き復元」と入力）</span>
          <input
            className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-3 dark:border-neutral-800 dark:bg-neutral-900"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />
        </label>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.kakeibo.json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onImportFile(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={busy || !importPassphrase || confirmText !== '上書き復元'}
          onClick={() => fileRef.current?.click()}
          className="mt-4 w-full rounded-xl border border-red-300 py-3 font-medium text-red-800 dark:border-red-800 dark:text-red-300"
        >
          ファイルを選んで復元
        </button>
      </section>

      <section className="mt-6 rounded-xl bg-neutral-100 p-4 text-sm dark:bg-neutral-900">
        <p className="font-medium">運用者向け（Cloudflare D1）</p>
        <p className="mt-2 text-neutral-600 dark:text-neutral-400">
          無料プランの Time Travel で最大 7 日分のポイントインタイム復元が可能です。詳細は{' '}
          <a
            href="https://developers.cloudflare.com/d1/reference/time-travel/"
            className="underline"
            target="_blank"
            rel="noreferrer"
          >
            D1 Time Travel
          </a>
          を参照してください。
        </p>
      </section>

      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400">{message}</p> : null}
    </div>
  );
}