import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { apiDeleteAccount } from '../lib/api';

export function AccountDangerPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [ack, setAck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!ack) {
      setError('削除の影響を理解した上でチェックを入れてください。');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const body =
        password.trim().length > 0
          ? { password: password.trim() }
          : { confirmEmail: confirmEmail.trim() };
      await apiDeleteAccount(body);
      setUser(null);
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '削除に失敗しました。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold text-red-700 dark:text-red-400">アカウント削除</h1>
      <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
        取引・費目・固定費・バックアップ用データを含む<strong>すべての家計データ</strong>
        が完全に削除されます。復元できません。事前に設定のバックアップで暗号化ファイルを保存してください。
      </p>

      <form onSubmit={onDelete} className="mt-6 space-y-4">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={ack}
            onChange={(e) => setAck(e.target.checked)}
            className="mt-1"
          />
          <span>上記を理解し、データを永久に削除します。</span>
        </label>

        <motionField
          label="パスワード（パスワードログインを設定している場合）"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        <motionField
          label={`登録メールの確認（パスキーのみの場合: ${user?.email ?? ''} を入力）`}
          type="email"
          value={confirmEmail}
          onChange={setConfirmEmail}
          autoComplete="email"
        />

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-red-600 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? '削除中…' : 'アカウントを削除する'}
        </button>
      </form>
    </div>
  );
}

function motionField(props: {
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  return (
    <div>
      <label className="block text-xs text-neutral-500">{props.label}</label>
      <input
        type={props.type}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        autoComplete={props.autoComplete}
        className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-900"
      />
    </div>
  );
}