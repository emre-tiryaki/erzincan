import { motion } from 'motion/react';
import type { Route } from '../route.ts';
import { Badge, Icon } from './ui.tsx';

const items: { route: Route; label: string; icon: string }[] = [
  { route: 'harita', label: 'Harita', icon: 'map' },
  { route: 'plan', label: 'Plan', icon: 'calendar_month' },
  { route: 'gecikme', label: 'Gecikme', icon: 'schedule' },
  { route: 'secenekler', label: 'Seçenekler', icon: 'tune' },
];

export function Sidebar({ route }: { route: Route }) {
  return (
    <aside className="glass sticky top-0 z-20 flex h-screen w-64 shrink-0 flex-col justify-between rounded-r-3xl border border-l-0 border-outline-variant bg-surface/80 shadow-[1px_0_12px_rgba(0,0,0,0.04)] p-4 backdrop-blur-md backdrop-saturate-150">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2 px-2 pt-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary text-white">
              <Icon name="layers" className="text-[18px]" />
            </div>
            <span className="text-title-md tracking-tight">Kazı Orkestratörü</span>
          </div>
          <div>
            <Badge>Sentetik veri</Badge>
          </div>
        </div>

        <nav aria-label="Ana menü" className="flex flex-col gap-1">
          {items.map((it) => {
            const active = it.route === route;
            return (
              <a
                key={it.route}
                href={`#${it.route}`}
                aria-current={active ? 'page' : undefined}
                className={`pressable relative flex items-center gap-2 rounded px-2 py-2.5 text-label-lg ${
                  active ? 'text-accent-text' : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded bg-accent-tint"
                    transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
                  />
                )}
                <Icon name={it.icon} fill={active} className="relative text-[20px]" />
                <span className="relative">{it.label}</span>
              </a>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center justify-between border-t border-outline-variant px-2 pt-4">
        <span className="text-body-sm text-on-surface-variant">Bölge: Merkez</span>
        <span className="text-label-sm text-on-surface-variant tabular-nums">v1.0</span>
      </div>
    </aside>
  );
}
