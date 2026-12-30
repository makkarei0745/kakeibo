import { startAuthentication } from '@simplewebauthn/browser';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  apiLogin,
  apiPasskeyLoginOptions,
  apiPasskeyLoginVerify,
  apiRegister,
} from '../lib/api';

export function LoginPage() {
  const { user, loading, setUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { user: u } = await apiLogin({ email, password });
      setUser(u);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ログインに失敗しました。');
    } finally {
      setBusy(false);
    }
  }

  async function onPasskeyLogin() {
    if (!email) {
      setError('パスキーログインにはメールアドレスが必要です。');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { options } = await apiPasskeyLoginOptions(email);
      const response = await startAuthentication({ optionsJSON: options });
      const { user: u } = await apiPasskeyLoginVerify(response);
      setUser(u);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'パスキー認証に失敗しました。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">ログイン</h1>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        家計簿にサインイン
      </p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <label className="block">
          <span className="text-sm text-neutral-600 dark:text-neutral-400">メール</span>
          <input
            type="email"
            autoComplete="email"
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base dark:border-neutral-700 dark:bg-neutral-900"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block">
          <span className="text-sm text-neutral-600 dark:text-neutral-400">パスワード</span>
          <input
            type="password"
            autoComplete="current-password"
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base dark:border-neutral-700 dark:bg-neutral-900"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-neutral-900 py-3 text-base font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
        >
          ログイン
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onPasskeyLogin()}
          className="w-full rounded-lg border border-neutral-300 py-3 text-base dark:border-neutral-600"
        >
          パスキーでログイン
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-600 dark:text-neutral-400">
        アカウントをお持ちでない方は{' '}
        <Link to="/register" className="underline">
          新規登録
        </Link>
      </p>
    </div>
  );
}

export function RegisterPage() {
  const { user, loading, setUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { user: u } = await apiRegister({
        email,
        password,
        displayName: displayName || undefined,
      });
      setUser(u);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : '登録に失敗しました。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">新規登録</h1>
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <label className="block">
          <span className="text-sm text-neutral-600 dark:text-neutral-400">表示名（任意）</span>
          <input
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 dark:border-neutral-700 dark:bg-neutral-900"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="text-sm text-neutral-600 dark:text-neutral-400">メール</span>
          <input
            type="email"
            autoComplete="email"
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 dark:border-neutral-700 dark:bg-neutral-900"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block">
          <span className="text-sm text-neutral-600 dark:text-neutral-400">
            パスワード（10文字以上）
          </span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={10}
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 dark:border-neutral-700 dark:bg-neutral-900"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-neutral-900 py-3 font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
        >
          登録する
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-neutral-500">
        登録後に設定からパスキーを追加できます。
      </p>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="underline">
          ログインへ
        </Link>
      </p>
    </div>
  );
}