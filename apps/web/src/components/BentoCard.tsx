import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  className?: string;
  title?: string;
};

export function BentoCard({ children, className = '', title }: Props) {
  return (
    <section
      className={`rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 ${className}`}
    >
      {title ? (
        <h2 className="mb-2 text-xs font-medium tracking-wide text-neutral-500 uppercase">{title}</h2>
      ) : null}
      {children}
    </section>
  );
}