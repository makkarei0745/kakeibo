import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { AppShell } from './components/AppShell';
import { BackupPage } from './pages/BackupPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { EditTransactionPage } from './pages/EditTransactionPage';
import { EntryPage } from './pages/EntryPage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { IncomePage } from './pages/IncomePage';
import {
  CardMailIntegrationPage,
  ShortcutIntegrationPage,
} from './pages/IntegrationsPage';
import { LoginPage, RegisterPage } from './pages/LoginPage';
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const ReceiptScanPage = lazy(() =>
  import('./pages/ReceiptScanPage').then((m) => ({ default: m.ReceiptScanPage })),
);
import { RecurringPage } from './pages/RecurringPage';
import { SettingsPage } from './pages/SettingsPage';
import { PaymentMethodsPage } from './pages/PaymentMethodsPage';
import { AccountDangerPage } from './pages/AccountDangerPage';
import { DuplicationGuardPage } from './pages/DuplicationGuardPage';

function PageLoading() {
  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12 text-sm text-neutral-500">
      読み込み中…
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center text-sm text-neutral-500">
        読み込み中…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="entry" element={<EntryPage />} />
            <Route
              path="entry/receipt"
              element={
                <Suspense fallback={<PageLoading />}>
                  <ReceiptScanPage />
                </Suspense>
              }
            />
            <Route path="history" element={<HistoryPage />} />
            <Route path="transactions/:id/edit" element={<EditTransactionPage />} />
            <Route
              path="analytics"
              element={
                <Suspense fallback={<PageLoading />}>
                  <AnalyticsPage />
                </Suspense>
              }
            />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="settings/budgets" element={<BudgetsPage />} />
            <Route path="settings/categories" element={<CategoriesPage />} />
            <Route path="settings/payment-methods" element={<PaymentMethodsPage />} />
            <Route path="settings/duplication-guard" element={<DuplicationGuardPage />} />
            <Route path="settings/account-delete" element={<AccountDangerPage />} />
            <Route path="settings/recurring" element={<RecurringPage />} />
            <Route path="settings/income" element={<IncomePage />} />
            <Route path="settings/shortcut" element={<ShortcutIntegrationPage />} />
            <Route path="settings/card-mail" element={<CardMailIntegrationPage />} />
            <Route path="settings/backup" element={<BackupPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}