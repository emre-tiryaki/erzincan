import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { toneClass, type Tone } from '../format.ts';

export const Icon = ({ name, className = '', fill = false }: { name: string; className?: string; fill?: boolean }) => (
  <span className={`icon ${fill ? 'icon-fill' : ''} ${className}`} aria-hidden="true">
    {name}
  </span>
);

export const Badge = ({ tone = 'neutral', children }: { tone?: Tone | 'neutral'; children: ReactNode }) => (
  <span
    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-label-sm whitespace-nowrap ${
      tone === 'neutral'
        ? 'border border-outline-variant bg-surface-variant text-on-surface-variant'
        : toneClass[tone].tint
    }`}
  >
    {children}
  </span>
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' };

export const Button = ({ variant = 'primary', className = '', ...rest }: ButtonProps) => (
  <button
    type="button"
    className={`pressable inline-flex min-h-[44px] items-center justify-center gap-2 rounded px-6 py-2 text-label-lg focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:outline-none ${
      variant === 'primary'
        ? 'bg-primary text-white shadow-primary hover:opacity-90'
        : 'border border-outline bg-surface text-on-surface shadow-control hover:bg-surface-variant'
    } ${className}`}
    {...rest}
  />
);

export const IconButton = ({ icon, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string }) => (
  <button
    type="button"
    aria-label={label}
    className="pressable inline-flex h-9 w-9 items-center justify-center rounded-sm border border-outline-variant bg-surface text-on-surface shadow-control hover:bg-surface-variant focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-40"
    {...rest}
  >
    <Icon name={icon} className="text-[18px]" />
  </button>
);

export const Card = ({ className = '', children, ...rest }: { className?: string; children: ReactNode } & Record<string, unknown>) => (
  <section className={`rounded-lg border border-outline-variant bg-surface shadow-card ${className}`} {...rest}>
    {children}
  </section>
);

export function StatCard({
  label,
  icon,
  iconClass = 'text-on-surface-variant',
  value,
  valueClass = 'text-on-surface',
  aside,
}: {
  label: string;
  icon: string;
  iconClass?: string;
  value: ReactNode;
  valueClass?: string;
  aside?: ReactNode;
}) {
  return (
    <article className="flex h-full flex-col justify-between gap-2 rounded-lg border border-outline-variant bg-surface p-6 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
      <div className="flex items-center justify-between gap-2">
        <span className="text-body-sm text-on-surface-variant">{label}</span>
        <Icon name={icon} className={`text-[18px] ${iconClass}`} />
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className={`text-headline-lg tabular-nums ${valueClass}`}>{value}</p>
        {aside}
      </div>
    </article>
  );
}

export type StreetPick = { value: string; options: { id: string; name: string }[]; onChange: (streetId: string) => void };

export function PageHeader({ crumb, title, street, children }: { crumb: string; title: string; street?: StreetPick; children?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-label-sm">
          {street ? (
            <select
              aria-label="Sokak"
              value={street.value}
              onChange={(e) => street.onChange(e.target.value)}
              className="rounded bg-transparent text-accent-text"
            >
              <option value="">Tüm sokaklar</option>
              {street.options.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-accent-text">Örnek Sokak</span>
          )}
          <span className="text-outline" aria-hidden="true">
            /
          </span>
          <span className="text-on-surface-variant">{crumb}</span>
        </div>
        <h1 className="text-headline-lg">{title}</h1>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </header>
  );
}
