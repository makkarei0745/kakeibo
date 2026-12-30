import { startRegistration } from '@simplewebauthn/browser';
import {
  ChevronRight,
  KeyRound,
  LogOut,
  Mail,
  PiggyBank,
  Repeat,
  Tags,
  Wallet,
  Zap,
  DatabaseBackup,
  CreditCard,
  UserX,
  Link2,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { apiLogout, apiPasskeyRegisterOptions, apiPasskeyRegisterVerify } from '../lib/api';

const links = [
  {
    to: '/settings/budgets',
    label: '予算',
    icon: PiggyBank,
    desc: '費目ごとの月間予算',
  },
  {
    to: '/settings/categories',
    label: '費目',
    icon: Tags,
    desc: '支出・収入の費目を編集',
  },
  {
    to: '/settings/payment-methods',
    label: '支払方法',
    icon: CreditCard,
    desc: '現金・カードなど',
  },
  {
    to: '/settings/duplication-guard',
    label: '二重計上の防止',
    icon: Link2,
    desc: 'カード利用と引き落としの紐付け',
  },
  {
    to: '/settings/recurring',
    label: '固定費',
    icon: Repeat,
    desc: '毎月の自動計上',
  },
  {
    to: '/settings/income',
    label: '収入',
    icon: Wallet,
    desc: '収入の一覧と管理',
  },
  {
    to: '/settings/shortcut',
    label: 'ショートカット連携',
    icon: Zap,
    desc: 'iPhone から支出を登録',
  },
  {
    to: '/settings/card-mail',
    label: 'カード通知',
    icon: Mail,
    desc: 'Apple Mail 連携',
  },
  {
    to: '/settings/backup',
    label: 'バックアップ',
    icon: DatabaseBackup,
    desc: '暗号化 JSON の保存と復元',
  },
] as const;

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onLogout() {
    await apiLogout();
    setUser(null);
    navigate('/login');
  }

  async function onRegisterPasskey() {
    setMessage(null);
    setBusy(true);
    try {
      const options = await apiPasskeyRegisterOptions();
      const response = await startRegistration({ optionsJSON: options });
      await apiPasskeyRegisterVerify(response);
      setMessage('パスキーを登録しました。');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'パスキー登録に失敗しました。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-xl font-semibold">設定</h1>
      {user ? (
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{user.email}</p>
      ) : null}

      <ul className="mt-6 divide-y divide-neutral-200 rounded-xl border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
        {links.map(({ to, label, icon: Icon, desc }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex items-center gap-3 px-4 py-4 active:bg-neutral-100 dark:active:bg-neutral-900"
            >
              <Icon className="h-5 w-5 text-neutral-500" strokeWidth={1.75} />
              <div className="flex-1">
                <span className="block font-medium">{label}</span>
                <span className="text-xs text-neutral-500">{desc}</span>
              </div>
              <ChevronRight className="h-5 w-5 text-neutral-400" />
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 space-y-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void onRegisterPasskey()}
          className="flex w-full items-center gap-3 rounded-xl border border-neutral-200 px-4 py-4 text-left dark:border-neutral-800"
        >
          <KeyRound className="h-5 w-5" strokeWidth={1.75} />
          <span className="flex-1 font-medium">パスキーを登録</span>
        </button>
        {message ? (
          <p className="px-1 text-sm text-neutral-600 dark:text-neutral-400">{message}</p>
        ) : null}
        <Link
          to="/settings/account-delete"
          className="flex w-full items-center gap-3 rounded-xl border border-red-200 px-4 py-4 text-left text-red-700 dark:border-red-900 dark:text-red-400"
        >
          <UserX className="h-5 w-5" strokeWidth={1.75} />
          <span className="flex-1 font-medium">アカウント削除</span>
          <ChevronRight className="h-5 w-5 text-red-300" />
        </Link>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="flex w-full items-center gap-3 rounded-xl border border-neutral-200 px-4 py-4 text-left text-red-700 dark:border-neutral-800 dark:text-red-400"
        >
          <LogOut className="h-5 w-5" strokeWidth={1.75} />
          <span className="font-medium">ログアウト</span>
        </button>
      </div>
    </div>
  );
}