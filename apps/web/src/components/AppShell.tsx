import { BarChart3, Home, List, PlusCircle, Settings } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';

const tabs = [
  { to: '/', label: 'ホーム', icon: Home },
  { to: '/entry', label: '入力', icon: PlusCircle },
  { to: '/history', label: '履歴', icon: List },
  { to: '/analytics', label: '分析', icon: BarChart3 },
  { to: '/settings', label: '設定', icon: Settings },
] as const;

export function AppShell() {
  return (
    <div className="flex h-full flex-col">
      <main className="flex-1 overflow-y-auto pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>
      <nav
        className="fixed bottom-0 left-0 right-0 border-t border-neutral-200 bg-neutral-50/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="mx-auto flex max-w-lg justify-around">
          {tabs.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-w-[4.5rem] flex-col items-center gap-0.5 px-2 py-2 text-xs ${
                    isActive
                      ? 'text-neutral-900 dark:text-neutral-100'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`
                }
                end={to === '/'}
              >
                <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}